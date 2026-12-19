// ======================================
// CLIMA: FETCH, CACHÉ Y ORQUESTACIÓN
// ======================================

import { getItem, setItem, removeItem, getJSON, setJSON, CACHE_VERSION } from "../core/storage.js";
import { getAQIDetails } from "./airQuality.js";
import { CityManager } from "./citySearch.js";
import { emit, on } from "../core/events.js";
import { displayWeatherData } from "./weatherRender.js";
import { fetchWeatherApiCom } from "./weatherApiCom.js";
import { blendWeatherData } from "./weatherBlend.js";

// Escucha selección de ciudad desde citySearch.js (antes era una llamada directa)
on("city:selected", (locationObj) => {
  loadWeather(locationObj.lat, locationObj.lon, locationObj);
});

/**
 * Calidad del aire de forma AISLADA: si el servicio falla (red, HTTP 4xx/5xx,
 * JSON inválido o respuesta sin "current"), devuelve null en vez de lanzar,
 * para que el clima se pinte igual y solo el bloque de aire quede en "--".
 */
async function fetchAqi(airQualityUrl) {
  try {
    const res = await fetch(airQualityUrl);
    if (!res.ok) return null;
    const json = await res.json();
    const aqi = json?.current?.european_aqi;
    return typeof aqi === "number" ? aqi : null;
  } catch (e) {
    console.warn("Calidad del aire no disponible, se continúa sin ella:", e);
    return null;
  }
}

// Variables que se piden a Open-Meteo (una sola definición para toda la app)
const OM_CURRENT = "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,surface_pressure,wind_speed_10m,wind_gusts_10m,visibility,dew_point_2m,precipitation,precipitation_probability,rain,showers,snowfall,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,shortwave_radiation,direct_radiation,diffuse_radiation,cape,uv_index";
const OM_HOURLY = "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,rain,showers,snowfall,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,weather_code,visibility,wind_speed_10m,wind_gusts_10m,wind_direction_10m,shortwave_radiation,direct_radiation,diffuse_radiation,cape,uv_index,is_day";
const OM_DAILY = "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum,rain_sum,showers_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max";

/**
 * Consulta Open-Meteo + calidad del aire + WeatherAPI.com en paralelo
 * y devuelve el clima ya mezclado junto con el AQI. Usada tanto por la
 * búsqueda de ciudad (loadWeather) como por la carga normal
 * (getWeatherData), que antes duplicaban todo este bloque.
 * Lanza error solo si Open-Meteo viene incompleto (ver blendWeatherData).
 */
async function fetchBlendedWeather(lat, lon) {
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&forecast_days=7&current=${OM_CURRENT}&hourly=${OM_HOURLY}&daily=${OM_DAILY}`;
  const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi&timezone=auto`;

  const [weatherRes, aqi, weatherApiComData] = await Promise.all([
    fetch(weatherUrl),
    fetchAqi(airQualityUrl), // nunca lanza: null si falla
    fetchWeatherApiCom(lat, lon) // nunca lanza: null si falla o no hay key/proxy
  ]);

  const data = blendWeatherData(await weatherRes.json(), weatherApiComData);
  const aqiData = { aqi, ...getAQIDetails(aqi) };
  return { data, aqiData };
}

/** Pinta el bloque de calidad del aire (también se usa al leer desde caché). */
function applyAqiToDom({ status, advice, iconClass }) {
  const statusEl = document.getElementById("aqi-status");
  const adviceEl = document.getElementById("aqi-advice");
  const iconEl = document.getElementById("aqi-icon-dynamic");

  if (statusEl) statusEl.textContent = status;
  if (adviceEl) adviceEl.textContent = advice;
  if (iconEl) iconEl.className = `fas ${iconClass} aqi-icon`;
}

export async function loadWeather(lat, lon, locationObj = null) {
  try {
    const { data, aqiData } = await fetchBlendedWeather(lat, lon);
    applyAqiToDom(aqiData);

    data.cachedAt = Date.now();
    data.aqiData = aqiData;
    setJSON("weather_cache_data", data);
    setItem("weather_cache_city", "custom"); // evita confundir al refresco automático de 15 min

    displayWeatherData(data, -1, locationObj);
    emit("weather:updated", { data, cityId: -1, locationObj });
  } catch (e) {
    console.error("Error clima:", e);
  }
}

export async function getWeatherData(forceUpdate = false, roundUpToNextHour = false) {
  const cityId = getItem("userCity") || "0";
  const ahora = Date.now();
  const CACHE_DURATION = 15 * 60 * 1000; // 15 minutos

  let lat, lon, locationObj = null;

  if (cityId === "custom") {
    const custom = getJSON("last_custom_city");
    if (custom) {
      lat = custom.lat;
      lon = custom.lon;
      locationObj = custom;
    }
  } else {
    const city = CityManager.getCity(cityId);
    lat = city.lat;
    lon = city.lon;
  }

  // 🔎 -------- CONTROL DE CACHÉ --------
  let cachedData = getJSON("weather_cache_data");
  const cachedCity = getItem("weather_cache_city");

  // Si por lo que sea quedó guardado un objeto incompleto (p. ej. de un
  // intento previo donde falló a medias la mezcla con WeatherAPI.com),
  // se descarta aquí en vez de usarlo y tronar más abajo en el render.
  if (cachedData && (!cachedData.current || !cachedData.hourly || !cachedData.daily)) {
    console.warn("Caché de clima corrupta/incompleta detectada — se descarta y se pide una nueva.");
    removeItem("weather_cache_data");
    cachedData = null;
  }

  if (
    !forceUpdate &&
    cachedData &&
    cachedCity === cityId &&
    (ahora - cachedData.cachedAt < CACHE_DURATION)
  ) {
    // Mostrar también AQI desde caché si existe
    if (cachedData.aqiData) applyAqiToDom(cachedData.aqiData);

    displayWeatherData(cachedData, cityId, locationObj);
    emit("weather:updated", { data: cachedData, cityId, locationObj });
    return;
  }

  try {
    const { data: weatherData, aqiData } = await fetchBlendedWeather(lat, lon);
    applyAqiToDom(aqiData);

    // -------- GUARDAR CACHÉ --------
    // La actualización "en punto" se dispara 6 segundos antes (ver
    // startWeatherAutoUpdate) para que ya esté lista justo cuando el
    // reloj marque la hora — pero el mensaje "Última actualización"
    // debe mostrar la hora EN PUNTO, no "59:54" ni la hora exacta en
    // que terminó de llegar la respuesta. roundUpToNextHour redondea
    // el timestamp guardado a la próxima hora exacta solo para ese
    // caso; el resto de las actualizaciones (cada 15 min) siguen
    // mostrando el momento real en que se completaron, sin tocar.
    weatherData.cachedAt = roundUpToNextHour ? getNextRoundHourTimestamp(ahora) : ahora;
    weatherData.aqiData = aqiData;

    setJSON("weather_cache_data", weatherData);
    setItem("weather_cache_version", CACHE_VERSION);
    setItem("weather_cache_city", cityId);

    displayWeatherData(weatherData, cityId, locationObj);
    emit("weather:updated", { data: weatherData, cityId, locationObj });

  } catch (e) {
    console.error("Error al obtener datos meteorológicos:", e);

    if (cachedData) {
      displayWeatherData(cachedData, cityId, locationObj);
      emit("weather:updated", { data: cachedData, cityId, locationObj });
    }
  }
}

/**
 * Redondea un timestamp a la PRÓXIMA hora en punto (minutos/segundos
 * en cero). Ej: 14:59:54 → 15:00:00. Se usa solo para la actualización
 * adelantada de startWeatherAutoUpdate, para que el mensaje "Última
 * actualización" muestre la hora exacta en vez del momento real (unos
 * segundos antes) en que terminó de llegar la respuesta.
 */
function getNextRoundHourTimestamp(ts) {
  const d = new Date(ts);
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d.getTime();
}

export function startWeatherAutoUpdate() {
  setInterval(() => {
    const ahora = new Date();
    const minutos = ahora.getMinutes();
    const segundos = ahora.getSeconds();

    // :15, :30 y :45 se quedan exactamente igual que siempre.
    const esCuartoDeHora = (minutos === 15 || minutos === 30 || minutos === 45) && segundos === 0;

    // La actualización "en punto" se adelanta 6 segundos (minuto 59
    // con 54 segundos de la hora anterior), para que ya esté lista
    // justo cuando el reloj marque la hora en punto. El mensaje sigue
    // mostrando la hora en punto gracias a roundUpToNextHour.
    const esProximaHoraEnPunto = minutos === 59 && segundos === 54;

    if (esCuartoDeHora || esProximaHoraEnPunto) {
      removeItem("weather_cache_data");
      getWeatherData(false, esProximaHoraEnPunto);
    }
  }, 1000);
}