// ======================================
// MODAL DE CAMBIO DE FECHA
// ======================================

import { AppState } from "../core/state.js";
import { renderCalendar } from "./calendarRender.js";

export function openModal() {
  const modal = document.getElementById("calendar-modal");
  if (modal) modal.style.display = "block";
}

export function closeModal() {
  const modal = document.getElementById("calendar-modal");
  if (modal) modal.style.display = "none";
}

export function applyDateChange() {
  const newMonth = parseInt(document.getElementById("modal-month-select").value);
  const newYear = parseInt(document.getElementById("modal-year-input").value);
  if (!isNaN(newMonth) && !isNaN(newYear)) {
    AppState.currentDate.setMonth(newMonth);
    AppState.currentDate.setFullYear(newYear);
    renderCalendar(newMonth, newYear);
    closeModal();
  }
}
