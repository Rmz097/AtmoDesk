// ======================================
// FONDO DINÁMICO SEGÚN CLIMA + HORA
// ======================================

import { startRain, startHail, startSnow, startFog, stopRain } from "./rainEffect.js";

// Intensidad de la lluvia según el código del clima (garúa/ligera, normal, fuerte)
function rainLevel(code) {
  if ([51, 53, 56, 61, 66, 80].includes(code)) return "light";
  if ([65, 67, 82, 95].includes(code)) return "heavy";
  return "normal";
}

export function updateWeatherBackground(weatherCode, dashboardHour, sunriseTime, sunsetTime, activePrecipitation = false, skyScore = null) {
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
  if (document.body.classList.contains("theme-red-date")) {
    document.body.style.backgroundImage =
      `linear-gradient(rgba(0,0,0,0.40), rgba(0,0,0,0.40)), url('./img/${bg}')`;

    document.body.style.backgroundSize = "cover";
    document.body.style.backgroundPosition = "center";
    document.body.style.backgroundAttachment = "fixed";
  } else {
    document.body.style.backgroundImage = "none";
  }
}