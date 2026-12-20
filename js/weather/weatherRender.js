// ======================================
// RENDER DE CLIMA (dashboard, semanal, horario)
// ======================================

import { getItem } from "../core/storage.js";
import { AppState } from "../core/state.js";
import { getAccurateWeather, hasActivePrecipitation, getAccurateHourlyWeather, getAccurateDailyWeather, getSkyScore } from "./weatherScoring.js";
import { updateWeatherBackground } from "./weatherBackground.js";
import { CityManager } from "./citySearch.js";
import { abbreviateMexicanState, countryCodeToFlag } from "./locationFormat.js";

/**
 * Formatea un valor numérico de forma segura: si no hay dato (null,
 * undefined, NaN) devuelve "--" en vez de "0°", "NaN%" o "null%", que
 * parecerían datos reales. Así, si ambas APIs fallan en un campo, solo
 * ese campo queda en "--" y el resto se muestra normal.
 */
function fmt(value, formatter = v => Math.round(v), suffix = "") {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "--";
  return `${formatter(Number(value))}${suffix}`;
}

// Spinner de "Actualizando información" (color y duración configurables aquí)
const UPDATE_SPINNER_COLOR = "#f5a623"; // ámbar
const UPDATE_SPINNER_MS = 5000;

/** Inserta una sola vez el CSS del spinner (así no se toca style.css). */
function ensureUpdateSpinnerStyle() {
  if (document.getElementById("update-spinner-style")) return;
  const style = document.createElement("style");
  style.id = "update-spinner-style";
  style.textContent = `
    .update-spinner {
      display: inline-block;
      width: 0.85em;
      height: 0.85em;
      margin-right: 0.45em;
      vertical-align: -0.1em;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: update-spin 0.8s linear infinite;
    }
    @keyframes update-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      .update-spinner { animation-duration: 2.4s; }
    }`;
  document.head.appendChild(style);
}

/** Ejecuta un bloque de render sin que un error en él tumbe a los demás. */
function safeRun(label, fn) {
  try {
    fn();
  } catch (e) {
    console.warn(`Render parcial: falló "${label}", el resto continúa.`, e);
  }
}

/**
 * Arma el HTML de ubicación ("Ciudad, Estado, [bandera]") reutilizado
 * tanto en la caja de clima como en la esquina del reloj, para no
 * duplicar la lógica en dos lugares.
 *
 * Devuelve HTML (por el ícono de bandera SVG) — insertar con
 * innerHTML, no con textContent.
 */
function formatLocationText(locationObj, cityId) {
  if (locationObj) {
    const stateAbbr = abbreviateMexicanState(locationObj.admin);
    const regionPart = stateAbbr ? `${stateAbbr} ` : "";
    // Si no hay countryCode guardado (ciudades elegidas antes de este
    // cambio), se usa el nombre completo del país como respaldo en vez
    // de dejar el texto vacío.
    const countryPart = countryCodeToFlag(locationObj.countryCode) || locationObj.country;
    return `${locationObj.name}, ${regionPart}${countryPart}`;
  }

  return `${CityManager.getCity(cityId)?.name || "Ubicación"} ${countryCodeToFlag("MX")}`;
}

export function renderWeeklyForecast(data) {
  const container = document.getElementById("weekly-forecast-container");
  if (!container) return;
  container.innerHTML = "";
  const days = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

  data.daily.time.forEach((dateStr, i) => {
    const date = new Date(dateStr + "T00:00:00");
    const dayName = i === 0 ? "Hoy" : days[date.getDay()];
    // Cada tarjeta representa "el día completo" (hoy, mañana...), no
    // el instante exacto en que se consulta el dashboard. Antes se
    // usaba data.current.is_day (si es de día/noche AHORA MISMO), lo
    // que hacía que las 7 tarjetas cambiaran a íconos nocturnos si
    // consultabas de noche, sin importar qué día representaran — por
    // eso se veía distinto entre anoche y ahora. Los íconos de día
    // (☀️/⛅/☁️) son los que usan Google/weather.com/Meteored en su
    // pronóstico extendido sin importar la hora de consulta.
    const weather = getAccurateDailyWeather(data.daily, data.hourly, i, true);
    const dailyRain = fmt(data.daily.precipitation_probability_max?.[i]);

    const card = document.createElement("div");
    card.className = "forecast-day-item";
    card.dataset.dayIndex = i;

    if (i === AppState.forecastView.day) {
      card.classList.add("day-selected");
    }

    card.innerHTML = `
                <span class="day-label">${dayName}</span>
                <div class="day-icon">${weather.icon}</div>
                <div class="day-rain">🌧️${dailyRain === "--" ? "--" : dailyRain + "%"}</div>
                <div class="day-temps">
                    <span class="max">${fmt(data.daily.temperature_2m_max?.[i], Math.round, "°")}</span>
                    <span class="min">${fmt(data.daily.temperature_2m_min?.[i], Math.round, "°")}</span>
                </div>`;

    card.addEventListener("click", () => {
      AppState.forecastView.day = i;

      // Reflejar selección visualmente sin volver a pedir datos
      container.querySelectorAll(".forecast-day-item").forEach(el => el.classList.remove("day-selected"));
      card.classList.add("day-selected");

      renderHourlyForecast(data, AppState.forecastView.tab, i);
    });

    container.appendChild(card);
  });
}

export function renderHourlyForecast(data, type = "temp", dayIndex = 0) {
  if (!data?.hourly?.time || !data?.hourly?.temperature_2m) return;

  const container = document.getElementById("hourly-container");
  if (!container) return;

  container.innerHTML = "";

  const times = data.hourly.time;
  const temps = data.hourly.temperature_2m;
  const rain = data.hourly.precipitation_probability;
  const wind = data.hourly.wind_speed_10m;
  const windDirections = data.hourly.wind_direction_10m || [];

  // Cada día ocupa 24 posiciones consecutivas en los arreglos "hourly"
  // (que traen 7 días seguidos, 168 horas en total). dayIndex=0 → hoy,
  // dayIndex=1 → mañana, etc.
  const startIdx = dayIndex * 24;
  const endIdx = Math.min(startIdx + 24, times.length);

  // Solo tiene sentido marcar/centrar "la hora actual" cuando se está
  // viendo el día de hoy — los demás días no tienen una "hora actual".
  const currentHour = dayIndex === 0 ? getCurrentHourInTimezone(data.timezone) : null;

  for (let i = startIdx; i < endIdx; i++) {
    const hour = new Date(times[i]).getHours();
    const isNow = currentHour !== null && hour === currentHour;
    const nowClass = isNow ? " current-hour" : "";

    // =========================
    // VIENTO
    // =========================
    if (type === "wind") {
      const speed = wind?.[i] ?? 0;
      const directionRaw = windDirections[i];
      const direction = Number(directionRaw ?? 0);
      const rotation = (direction + 180) % 360;

      container.innerHTML += `
                <div class="hourly-item wind-item${nowClass}" data-hour="${hour}">
                    <div class="hour">
                        ${hour}:00
                    </div>
                    
                    <div class="wind-speed">
                        ${Math.round(speed)} km/h
                    </div>

                    <div 
                        class="wind-arrow"
                        style="transform: rotate(${rotation}deg);"
                    >
                        ↑
                    </div>
                </div>
            `;

      continue;
    }

    // =========================
    // TEMP / RAIN / NORMAL
    // =========================
    let value = "";

    if (type === "temp") value = fmt(temps[i], Math.round, "°");
    if (type === "rain") value = fmt(rain?.[i], Math.round, "%");

    const weather = getAccurateHourlyWeather(data.hourly, i, hour >= 6 && hour < 19);

    container.innerHTML += `
            <div class="hourly-item${nowClass}" data-hour="${hour}">

                <div class="hour">${hour}:00</div>

                <div class="hourly-weather-icon">
                    ${weather.icon}
                </div>

                <div class="value">${value}</div>

            </div>
        `;
  }

  // 📍 Posicionar el scroll horizontal en la hora actual, conservando
  // las horas anteriores accesibles deslizando hacia la izquierda.
  if (currentHour !== null) {
    const nowEl = container.querySelector(".current-hour");
    if (nowEl) {
      // "auto" (sin animación) para que un refresco en segundo plano
      // no produzca un salto visual brusco cada 15 minutos.
      nowEl.scrollIntoView({ behavior: "auto", inline: "start", block: "nearest" });
    }
  }
}

/**
 * Hora actual (0-23) ajustada al timezone del clima mostrado, usando
 * el mismo método que ya se usa en displayWeatherData() para calcular
 * dashboardHour, así ambos quedan siempre consistentes entre sí.
 */
function getCurrentHourInTimezone(timezone) {
  const tz = timezone || "auto";
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: tz }));
  return now.getHours();
}

/**
 * Mini franja de "próximas horas" debajo del reloj grande — aprovecha
 * el espacio que quedaba vacío ahí. Usa datos ya cargados (data.hourly,
 * ya mezclado Open-Meteo + WeatherAPI.com), no dispara ninguna llamada
 * nueva. Muestra las siguientes N horas a partir de "ahora" (no
 * incluye la hora actual, esa ya se ve en el reloj mismo).
 */
function renderMiniHourly(data, hoursToShow = 4) {
  const container = document.getElementById("mini-hourly");
  if (!container) return;
  if (!data?.hourly?.time?.length) return;

  const currentHour = getCurrentHourInTimezone(data.timezone);
  container.innerHTML = "";

  for (let offset = 1; offset <= hoursToShow; offset++) {
    const i = currentHour + offset;
    if (i >= data.hourly.time.length) break;

    const hourLabel = new Date(data.hourly.time[i]).getHours();
    const isDay = hourLabel >= 6 && hourLabel < 19;
    const weather = getAccurateHourlyWeather(data.hourly, i, isDay);
    const temp = fmt(data.hourly.temperature_2m[i], Math.round, "°").replace("°°","°");

    container.innerHTML += `
      <div class="mini-hourly-item">
        <span class="mini-hour">${hourLabel}:00</span>
        <span class="mini-icon">${weather.icon}</span>
        <span class="mini-temp">${temp}</span>
      </div>
    `;
  }
}

export function displayWeatherData(data, cityId, locationObj = null) {
  if (data.timezone) localStorage.setItem("current_timezone", data.timezone);

  // País de la ciudad mostrada: el calendario solo muestra feriados y santoral
  // para México. Las ciudades predefinidas son mexicanas; las buscadas traen
  // su código (o, si son antiguas, se infiere por el nombre del país).
  try {
    let code = "MX";
    if (locationObj) {
      code = (locationObj.countryCode || "").toUpperCase() ||
        (/m[eé]xico/i.test(locationObj.country || "") ? "MX" : "");
    }
    if (code) localStorage.setItem("current_country", code);
    else localStorage.removeItem("current_country");
  } catch { /* sin storage */ }

  const weather = getAccurateWeather(data);

  const locationEl = document.querySelector(".location") || document.getElementById("location-name");

  if (locationEl) {
    locationEl.innerHTML = formatLocationText(locationObj, cityId);
  }

  // 📍 CLOCK LOCATION
  const clockLocation = document.getElementById("clock-location");

  if (clockLocation) {
    clockLocation.innerHTML = formatLocationText(locationObj, cityId);
  }

  const updateTimeEl = document.getElementById("weather-update-time");
  if (updateTimeEl) {
    const timeRef = data.cachedAt ? new Date(data.cachedAt) : new Date();
    const ahora = new Date().getTime();
    const timezone = data.timezone || getItem("current_timezone") || "auto";
    const formattedUpdateTime = timeRef.toLocaleTimeString("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone
    });

    // LÓGICA DE MENSAJES CON SPINNER GIRATORIO
    if (ahora - data.cachedAt < 30000) {
      ensureUpdateSpinnerStyle();
      updateTimeEl.style.color = UPDATE_SPINNER_COLOR;
      updateTimeEl.style.fontWeight = "bold";
      updateTimeEl.innerHTML = `<span class="update-spinner" aria-hidden="true"></span>Actualizando información`;

      setTimeout(() => {
        updateTimeEl.style.color = "";
        updateTimeEl.style.fontWeight = "";
        updateTimeEl.textContent = `Última actualización: ${formattedUpdateTime}`;
      }, UPDATE_SPINNER_MS);
    } else {
      updateTimeEl.style.color = "#2ecc71";
      updateTimeEl.style.fontWeight = "bold";
      updateTimeEl.textContent = `Última actualización: ${formattedUpdateTime}`;
      setTimeout(() => {
        updateTimeEl.style.color = "";
        updateTimeEl.style.fontWeight = "";
      }, 1500);
    }
  }

  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const c = data.current || {};
  const d0 = (arr) => data.daily?.[arr]?.[0];

  setText("weather-description", weather.desc);
  setText("current-temp", fmt(c.temperature_2m, Math.round, "°"));

  // 🌡️ MOBILE TEMP
  const mobileTemp = document.getElementById("mobile-temp");

  if (mobileTemp && c.temperature_2m != null) {
    const tempText = mobileTemp.querySelector(".mobile-temp-text");
    const weatherIcon = document.getElementById("mobile-weather-icon");

    if (tempText) {
      tempText.textContent = `${Math.round(c.temperature_2m)}°`;
    }

    if (weatherIcon) {
      weatherIcon.textContent = weather.icon;
    }
  }

  // 🌫️ MOBILE AIR QUALITY
  const mobileAir = document.getElementById("mobile-air");

  if (mobileAir && data.aqiData) {
    const status = data.aqiData.status;

    const airText = mobileAir.querySelector(".mobile-air-text");
    const airIcon = document.getElementById("mobile-air-icon");

    if (airText) {
      airText.textContent = `ICA: ${status}`;
    }

    if (airIcon && data.aqiData?.iconClass) {
      airIcon.className = `mobile-air-icon fas ${data.aqiData.iconClass}`;
    }
  }

  if (document.querySelector(".weather-icon")) document.querySelector(".weather-icon").textContent = weather.icon;

  setText("rain-probability", `${fmt(c.precipitation_probability, Math.round, "%")}`);
  const rp = document.getElementById("rain-probability");
  if (rp) rp.innerHTML = `${fmt(c.precipitation_probability, Math.round, "%")}`;

  setText("temp-day", fmt(d0("temperature_2m_max"), Math.round, "°"));
  setText("temp-night", fmt(d0("temperature_2m_min"), Math.round, "°"));
  setText("max-min-detail", `${fmt(d0("temperature_2m_max"), Math.round, "°")}/${fmt(d0("temperature_2m_min"), Math.round, "°")}`);
  setText("sensation-temp", fmt(c.apparent_temperature, Math.round, "°"));
  setText("humidity", fmt(c.relative_humidity_2m, Math.round, "%"));
  setText("cloud-cover", fmt(c.cloud_cover, Math.round, "%"));
  setText("pressure", fmt(c.surface_pressure, Math.round, " hPa"));
  setText("wind-speed", fmt(c.wind_speed_10m, Math.round, " km/h"));
  setText("uv-index", fmt(c.uv_index, Math.round));
  setText("visibility", fmt(c.visibility, v => (v / 1000).toFixed(1), " km"));
  setText("dew-point", fmt(c.dew_point_2m, Math.round, "°"));
  setText("sunrise", d0("sunrise")?.split("T")[1] ?? "--");
  setText("sunset", d0("sunset")?.split("T")[1] ?? "--");
  setText("rain-max-detail", fmt(d0("precipitation_probability_max"), Math.round, "%"));

  safeRun("pronóstico semanal", () => renderWeeklyForecast(data));
  safeRun("pronóstico por hora", () => renderHourlyForecast(data, AppState.forecastView.tab, AppState.forecastView.day));
  safeRun("mini franja de horas", () => renderMiniHourly(data));

  // 1. Tomar la hora del dashboard
  const tz = data.timezone || "auto";

  const now = new Date(
    new Date().toLocaleString("en-US", { timeZone: tz })
  );

  const dashboardHour = now.getHours();

  // 2. Llamar a la función con todos los parámetros
  safeRun("fondo", () => updateWeatherBackground(
    data.current.weather_code,
    dashboardHour,
    d0("sunrise")?.split("T")[1] ?? "06:30",
    d0("sunset")?.split("T")[1] ?? "19:00",
    hasActivePrecipitation(data),
    getSkyScore(data)
  ));
}