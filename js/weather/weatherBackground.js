// ======================================
// FONDO DINÁMICO SEGÚN CLIMA + HORA
// ======================================

import { startRain, startHail, startSnow, startFog, stopRain } from "./rainEffect.js";
import { getItem } from "../core/storage.js";
import { getLocalizedNow } from "../core/dateUtils.js";

// Intensidad de la lluvia según el código del clima (garúa/ligera, normal, fuerte)
function rainLevel(code) {
  if ([51, 53, 56, 61, 66, 80].includes(code)) return "light";
  if ([65, 67, 82, 95].includes(code)) return "heavy";
  return "normal";
}

export function updateWeatherBackground(weatherCode, dashboardHour, sunriseTime, sunsetTime, activePrecipitation = false, skyScore = null) {
  lastArgs = [weatherCode, dashboardHour, sunriseTime, sunsetTime, activePrecipitation, skyScore];

  const hour = dashboardHour;

  // Seguridad: fallback amanecer / atardecer
  let sunriseHour = 6;
  let sunsetHour = 18;

  if (sunriseTime && sunriseTime.includes(":")) {
    sunriseHour = parseInt(sunriseTime.split(":")[0]);
  }

  if (sunsetTime && sunsetTime.includes(":")) {
    sunsetHour = parseInt(sunsetTime.split(":")[0]);
  }

  let bg = "clear.avif";

  // =========================
  // 🌧️ ACTIVAR LLUVIA
  // =========================
  // "activePrecipitation" viene de hasActivePrecipitation() en
  // weatherScoring.js (consenso Open-Meteo + WeatherAPI.com). Es la
  // ÚNICA señal que activa lluvia/nieve/tormenta. Antes también se
  // activaba con el weather_code crudo (51-82), lo que producía
  // animación de lluvia con el texto "Cubierto".
  const isPrecip = activePrecipitation;
  const isSnowCode = (weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86;
  const isSnow = isPrecip && isSnowCode;
  const isRain = isPrecip && !isSnow;

  // Códigos 96 y 99 = tormenta eléctrica CON granizo (el 95 es sin granizo)
  const isHail = isRain && (weatherCode === 96 || weatherCode === 99);

  if (isPrecip) {
    // La clase "rain-active" solo muestra el canvas; el efecto lo elige el modo
    document.body.classList.add("rain-active");
    if (isSnow) startSnow();
    else if (isHail) startHail();
    else startRain(rainLevel(weatherCode), weatherCode >= 95); // 95 = tormenta sin granizo: con relámpagos
  } else if (weatherCode >= 45 && weatherCode <= 48) {
    // Niebla: misma condición que el fondo "fog" (código del clima)
    document.body.classList.add("rain-active");
    startFog();
  } else {
    document.body.classList.remove("rain-active");
    stopRain();
  }

  // =========================
  // 🌙 DETECTAR NOCHE
  // =========================
  const isNight = hour >= sunsetHour + 1 || hour < sunriseHour;

  // =========================
  // 🌦️ PRIORIDAD CLIMA
  // =========================
  if (isHail) {
    bg = isNight ? "hail_night.avif" : "hail.avif";
  }
  else if (isPrecip && weatherCode >= 95) {
    bg = isNight ? "storm_night.avif" : "storm.avif";
  }
  else if (isSnow) {
    bg = isNight ? "snow_night.avif" : "snow.avif";
  }
  else if (isRain) {
    bg = isNight ? "rainy-night.avif" : "rain.avif";
  }
  else if (weatherCode >= 45 && weatherCode <= 48) {
    bg = isNight ? "fog_night.avif" : "fog.avif";
  }
  // =========================
  // 🌤️ SIN FENÓMENO ACTIVO: mismo criterio que el TEXTO
  // =========================
  // Antes esta parte miraba el weather_code crudo (0/1/2/3) mientras
  // el texto ("Despejado", "Nubes y claros"...) miraba el score de
  // nubes — dos criterios distintos que a veces se contradecían
  // (texto "Despejado" con fondo de nublado, como reportaste). Ahora
  // el fondo usa el MISMO score, con los mismos cortes que separan
  // los íconos en classifyWeather() (☀️/🌤️ vs ⛅ vs ☁️), así texto y
  // fondo SIEMPRE coinciden.
  else if (hour >= sunriseHour && hour < sunriseHour + 1) {
    bg = "sunrise.avif";
  }
  else if (hour >= sunsetHour && hour < sunsetHour + 1) {
    bg = "sunset.avif";
  }
  else if (skyScore !== null && skyScore < 40) {
    // "Mayormente nublado" / "Cubierto" (mismo corte que el ícono ☁️)
    bg = isNight ? "cloudy-night.avif" : "clouds.avif";
  }
  else if (skyScore !== null && skyScore < 70) {
    // "Nubes y claros" / "Parcialmente nublado" (mismo corte que ⛅)
    bg = isNight ? "partly_cloudy_night.avif" : "partly_cloudy.avif";
  }
  // =========================
  // 🌅 SEGÚN HORA (fallback si no hay skyScore disponible)
  // =========================
  else {
    bg = isNight ? "night.avif" : "clear.avif";
  }

  // =========================
  // 🎨 APLICAR FONDO
  // =========================
  applyBackground(bg, isNight);
}

// ======================================
// CARGA SEGURA DEL FONDO
// ======================================
// Antes el fondo se ponía sin comprobar que la imagen hubiera cargado, y no se
// reintentaba si el tema cambiaba después. Ahora:
//   - hay un color de base oscuro (el texto es blanco: sobre blanco no se lee)
//   - la imagen se precarga y se muestra solo cuando está lista (sin parpadeo
//     blanco; mientras tanto se conserva el fondo anterior)
//   - si falla, reintenta 2 veces y luego usa un fondo genérico (día/noche)
//   - si cambia el tema, o la pestaña vuelve a estar visible, se vuelve a aplicar

const BASE_COLOR = "#1b2330";
let lastArgs = null;
let bgRequest = 0;
let paintedFile = null;
const okUrls = new Map();   // archivo → URL que sí cargó

function isTransparentTheme() {
  return document.body.classList.contains("theme-red-date");
}

function paint(url, file) {
  const b = document.body.style;
  b.backgroundImage = `linear-gradient(rgba(0,0,0,0.40), rgba(0,0,0,0.40)), url('${url}')`;
  b.backgroundSize = "cover";
  b.backgroundPosition = "center";
  b.backgroundAttachment = "fixed";
  paintedFile = file;
}

function tryLoad(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function loadImage(file) {
  if (okUrls.has(file)) return okUrls.get(file);
  for (let attempt = 0; attempt < 3; attempt++) {
    // En los reintentos se evita la copia en caché fallida
    const url = `./img/${file}` + (attempt ? `?r=${Date.now()}` : "");
    if (await tryLoad(url)) {
      okUrls.set(file, url);
      return url;
    }
    await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
  }
  return null;
}

async function applyBackground(file, isNight) {
  const body = document.body;

  if (!isTransparentTheme()) {
    body.style.backgroundImage = "none";
    body.style.backgroundColor = "";
    paintedFile = null;
    return;
  }

  // Color de base: si la imagen tarda o falla, nunca queda blanco
  body.style.backgroundColor = BASE_COLOR;

  if (paintedFile === file && body.style.backgroundImage.includes("url(")) return;

  const id = ++bgRequest;
  let url = await loadImage(file);
  let shown = file;

  if (!url) {
    // Fondo genérico si la imagen específica no carga
    shown = isNight ? "night.avif" : "clear.avif";
    if (shown !== file) url = await loadImage(shown);
  }

  // Si mientras tanto llegó otra petición o se cambió de tema, se descarta esta
  if (id !== bgRequest || !isTransparentTheme()) return;
  if (url) paint(url, shown);
}

// Reaplicar con los últimos datos del clima (cambio de tema, pestaña visible…)
function refreshBackground() {
  if (lastArgs) updateWeatherBackground(...lastArgs);
}

// Hora actual en la zona horaria de la ciudad mostrada
function currentCityHour() {
  return getLocalizedNow(getItem("current_timezone")).getHours();
}

// El fondo dependía solo de la hora en que se renderizaba el clima, y esa
// actualización ocurre a las :59:54 (6 s ANTES de la hora en punto, con la
// hora todavía vieja) y luego a las :15, :30 y :45. Resultado: el paso a
// amanecer, atardecer o noche se retrasaba hasta 15 minutos. Ahora se revisa
// la hora por separado y se re-evalúa en cuanto cambia.
function checkHourChange() {
  if (!lastArgs) return;
  const h = currentCityHour();
  if (h !== lastArgs[1]) {
    updateWeatherBackground(lastArgs[0], h, ...lastArgs.slice(2));
  }
}

let lastTheme = null;
function currentTheme() {
  return (document.body.className.match(/theme-[\w-]+/) || [""])[0];
}

if (typeof document !== "undefined") {
  const start = () => {
    lastTheme = currentTheme();
    // Cambio de tema: changeTheme reemplaza body.className, así que se
    // vuelve a pintar fondo y animación con el último clima conocido.
    new MutationObserver(() => {
      const t = currentTheme();
      if (t !== lastTheme) {
        lastTheme = t;
        refreshBackground();
      }
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    // Al volver a la pestaña o recuperar internet: si el fondo se perdió, se repone
    setInterval(checkHourChange, 5000);

    const recheck = () => {
      checkHourChange();
      if (isTransparentTheme() && !document.body.style.backgroundImage.includes("url(")) {
        refreshBackground();
      }
    };
    document.addEventListener("visibilitychange", () => !document.hidden && recheck());
    window.addEventListener("online", recheck);
    window.addEventListener("pageshow", recheck);
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
}