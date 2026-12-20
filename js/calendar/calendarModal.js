// ======================================
// MODAL DE CAMBIO DE FECHA
// ======================================

import { AppState } from "../core/state.js";
import { renderCalendar, getCityToday } from "./calendarRender.js";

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
    // Día 1 primero: si hoy es 31 y se elige febrero, setMonth() saltaría a marzo
    AppState.currentDate.setDate(1);
    AppState.currentDate.setFullYear(newYear);
    AppState.currentDate.setMonth(newMonth);
    renderCalendar(newMonth, newYear);
    closeModal();
  }
}

/** Avanza (+1) o retrocede (-1) un mes. */
export function changeMonth(delta) {
  const d = AppState.currentDate;
  const next = new Date(d.getFullYear(), d.getMonth() + delta, 1);
  AppState.currentDate = next;
  renderCalendar(next.getMonth(), next.getFullYear());

  // Mantiene sincronizado el modal "Seleccionar fecha"
  const sel = document.getElementById("modal-month-select");
  const yr = document.getElementById("modal-year-input");
  if (sel) sel.value = next.getMonth();
  if (yr) yr.value = next.getFullYear();
}

/** Vuelve al mes actual (según la zona horaria de la ciudad mostrada). */
export function goToToday() {
  const today = getCityToday();
  AppState.currentDate = today;
  renderCalendar(today.getMonth(), today.getFullYear());

  const sel = document.getElementById("modal-month-select");
  const yr = document.getElementById("modal-year-input");
  if (sel) sel.value = today.getMonth();
  if (yr) yr.value = today.getFullYear();
}