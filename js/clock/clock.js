// ======================================
// RELOJ DINÁMICO POR ZONA HORARIA
// ======================================

import { AppState } from "../core/state.js";
import { getItem } from "../core/storage.js";
import {
  monthNames,
  dayNamesLower,
  dayNamesUpper,
  moonEmojis,
  moonTexts,
  getLocalizedNow,
  getMoonPhaseIndex
} from "../core/dateUtils.js";

export function updateTimeAndDate() {
  const savedTimezone = getItem("current_timezone");
  const now = getLocalizedNow(savedTimezone);

  if (AppState.nodes.mainTime) {
    AppState.nodes.mainTime.textContent = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
    AppState.nodes.seconds.textContent = now.getSeconds().toString().padStart(2, "0");
  }
  if (AppState.nodes.dayName) {
    AppState.nodes.dayName.textContent = dayNamesLower[now.getDay()];
    AppState.nodes.dateNumber.textContent = now.getDate().toString().padStart(2, "0");
    AppState.nodes.monthYear.textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  }

  if (AppState.nodes.weekNumber) AppState.nodes.weekNumber.textContent = now.getWeek();

  if (!AppState.moon.lastCalcDate || now.toDateString() !== AppState.moon.lastCalcDate) {
    const moonIdxCalc = getMoonPhaseIndex(now);
    AppState.moon.cachedIndex = moonIdxCalc;
    AppState.moon.lastCalcDate = now.toDateString();

    const mobileDateEl = document.getElementById("clock-date-mobile");

    if (mobileDateEl) {
      mobileDateEl.textContent = `${dayNamesUpper[now.getDay()]} ${now.getDate()} DE ${monthNames[now.getMonth()]} DEL ${now.getFullYear()}`;
    }
  }

  const moonIdx = AppState.moon.cachedIndex;
  if (AppState.nodes.moonIcon) AppState.nodes.moonIcon.textContent = moonEmojis[moonIdx];
  const moonPhaseTextEl = document.getElementById("moon-phase-text");
  if (moonPhaseTextEl) moonPhaseTextEl.textContent = moonTexts[moonIdx];
}