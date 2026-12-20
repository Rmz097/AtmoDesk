/**
 * CALENDARIO UNIFICADO, CLIMA Y ESTADÍSTICAS
 * Punto de entrada — reemplaza al script.js monolítico original.
 *
 * Cada dominio vive ahora en su propio módulo (ver /src). Este archivo
 * solo se encarga de: cargar los módulos, inicializar el estado
 * compartido, resolver referencias DOM y registrar los listeners
 * globales (equivalente a la antigua función initApp()).
 */

import { AppState } from "./core/state.js";
import { on } from "./core/events.js";
import { ensureCacheVersion, getJSON, isCacheVersionValid } from "./core/storage.js";
import { monthNames } from "./core/dateUtils.js";

import { setupSearch, updateCitySelector } from "./weather/citySearch.js";
import { getWeatherData, startWeatherAutoUpdate } from "./weather/weatherApi.js";
import { renderHourlyForecast } from "./weather/weatherRender.js";
import { initRainEffect } from "./weather/rainEffect.js";

import { renderCalendar, getCityToday } from "./calendar/calendarRender.js";
import { openModal, closeModal, applyDateChange, changeMonth, goToToday } from "./calendar/calendarModal.js";

import { updateTimeAndDate } from "./clock/clock.js";

import { changeTheme } from "./theme/theme.js";
import { initBurnInWatcher } from "./theme/burnInProtection.js";

import { initVoiceControl } from "./voice/voiceControl.js";

// ======================================
// FUNCIONES QUE EL HTML PUEDE SEGUIR LLAMANDO
// ======================================
// Si tu HTML usa atributos inline como onclick="toggleFullscreen()",
// necesitas que la función exista en window (los módulos ES ya no
// crean globals automáticamente). Se expone aquí explícitamente.
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen();
  else document.exitFullscreen();
}
window.toggleFullscreen = toggleFullscreen;
window.changeTheme = changeTheme; // por si el HTML lo llama inline también

// calendario.html usa onclick="openModal()" / "closeModal()" / "applyDateChange()"
// directamente en el HTML — sin esto, esos clics no hacen nada.
window.openModal = openModal;
window.closeModal = closeModal;
window.applyDateChange = applyDateChange;
window.changeMonth = changeMonth;
window.goToToday = goToToday;

// ======================================
// INICIALIZACIÓN PRINCIPAL
// ======================================
function initApp() {
  ensureCacheVersion();

  AppState.nodes = {
    mainTime: document.getElementById("main-time"),
    seconds: document.getElementById("current-seconds"),
    dayName: document.getElementById("day-name"),
    dateNumber: document.getElementById("date-number"),
    monthYear: document.getElementById("month-year"),
    weekNumber: document.getElementById("week-number"),
    moonIcon: document.getElementById("moon-icon")
  };

  setupSearch();
  initRainEffect();

  const modalMonthSelect = document.getElementById("modal-month-select");
  if (modalMonthSelect) {
    modalMonthSelect.innerHTML = "";
    monthNames.forEach((m, i) => {
      let opt = document.createElement("option");
      opt.value = i; opt.innerText = m;
      modalMonthSelect.appendChild(opt);
    });
    modalMonthSelect.value = AppState.currentDate.getMonth();
  }
  if (document.getElementById("modal-year-input")) document.getElementById("modal-year-input").value = AppState.currentDate.getFullYear();

  document.getElementById("month-display")?.addEventListener("click", openModal);
  document.getElementById("year-display")?.addEventListener("click", openModal);
  document.getElementById("close-modal")?.addEventListener("click", closeModal);
  document.getElementById("apply-date")?.addEventListener("click", applyDateChange);

  const savedTheme = localStorage.getItem("userTheme") || "red-date";
  changeTheme(savedTheme);

  const themeSelect = document.getElementById("theme-select");
  if (themeSelect) {
    themeSelect.value = savedTheme;
    themeSelect.addEventListener("change", (e) => changeTheme(e.target.value));
  }

  const citySelect = document.getElementById("city-select");
  const savedCityId = localStorage.getItem("userCity") || "0";

  if (citySelect) {
    const customData = getJSON("last_custom_city");
    if (savedCityId === "custom" && customData) updateCitySelector(customData);
    else citySelect.value = savedCityId;
    citySelect.addEventListener("change", (e) => {
      localStorage.removeItem("weather_cache_data");
      localStorage.setItem("userCity", e.target.value);
      getWeatherData();
    });
  }

  // El calendario debe abrir en el mes/día de la CIUDAD (si ya hay zona
  // horaria guardada), no en el del dispositivo.
  let lastCityDayKey = getCityToday().toDateString();
  AppState.currentDate = getCityToday();
  renderCalendar(AppState.currentDate.getMonth(), AppState.currentDate.getFullYear());

  // Cuando llega el clima (puede traer una zona horaria nueva), se
  // vuelve a marcar "hoy". Si el día de la ciudad cambió, el calendario
  // salta a ese mes; si no, respeta el mes que el usuario esté viendo.
  on("weather:updated", () => {
    const cityToday = getCityToday();
    const key = cityToday.toDateString();
    if (key !== lastCityDayKey) {
      lastCityDayKey = key;
      AppState.currentDate = cityToday;
    }
    renderCalendar(AppState.currentDate.getMonth(), AppState.currentDate.getFullYear());
  });
  // Flechas del teclado para cambiar de mes (si no se está escribiendo ni hay modal abierto)
  document.addEventListener("keydown", (e) => {
    if (!document.getElementById("calendar-body")) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    const modal = document.getElementById("calendar-modal");
    if (modal && modal.style.display === "block") return;
    if (e.key === "ArrowLeft") changeMonth(-1);
    else if (e.key === "ArrowRight") changeMonth(1);
    else if (e.key === "t" || e.key === "T") goToToday();
  });

  updateTimeAndDate();
  getWeatherData();

  setInterval(updateTimeAndDate, 1000);
  startWeatherAutoUpdate();

  initBurnInWatcher();
  initVoiceControl();
}

// ======================================
// LISTENERS GLOBALES (equivalentes a los del script original)
// ======================================
document.addEventListener("DOMContentLoaded", initApp);

// Tabs del pronóstico horario (temp / lluvia / viento)
document.addEventListener("click", function (e) {
  if (!e.target.classList.contains("tab-btn")) return;

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.remove("active");
  });

  e.target.classList.add("active");

  const type = e.target.dataset.tab;
  AppState.forecastView.tab = type;

  let cachedData = null;
  if (isCacheVersionValid()) {
    cachedData = getJSON("weather_cache_data");
  }

  if (cachedData) {
    renderHourlyForecast(cachedData, type, AppState.forecastView.day);
  }
});