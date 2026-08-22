// ======================================
// FONDO DINÁMICO SEGÚN CLIMA + HORA
// ======================================

import { startRain, stopRain } from "./rainEffect.js";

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
  // weatherScoring.js, que ya cruza Open-Meteo + WeatherAPI.com. Si
  // cualquiera de las dos fuentes reporta lluvia real cayendo, se
  // activa el fondo/animación aunque el weather_code puro de
  // Open-Meteo todavía no haya subido a un código de lluvia (51-82).
  const isRain = activePrecipitation || (weatherCode >= 51 && weatherCode <= 82);

  if (isRain) {
    document.body.classList.add("rain-active");
    startRain();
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
  if (weatherCode >= 95) {
    bg = "storm.avif";
  }
  else if (isRain) {
    bg = isNight ? "rainy-night.avif" : "rain.avif";
  }
  else if (weatherCode >= 71 && weatherCode <= 77) {
    bg = "snow.avif";
  }
  else if (weatherCode >= 45 && weatherCode <= 48) {
    bg = "fog.avif";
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