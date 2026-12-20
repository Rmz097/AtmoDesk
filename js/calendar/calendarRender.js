// ======================================
// LÓGICA DEL CALENDARIO
// ======================================

import { monthNames } from "../core/dateUtils.js";
import { getYearEvents, getSantoral, isMexico } from "./holidays.js";

const escapeHtml = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/**
 * "Hoy" según la ciudad seleccionada (zona horaria guardada por el
 * clima), no según el reloj del dispositivo. Solo usa año/mes/día —
 * sin hora— para evitar el caso borde de "24:00" que algunos
 * navegadores devuelven a medianoche con hour12:false.
 */
export function getCityToday() {
  let tz = null;
  try { tz = localStorage.getItem("current_timezone"); } catch { /* sin storage */ }

  if (tz) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: tz, year: "numeric", month: "numeric", day: "numeric"
      }).formatToParts(new Date());
      const p = {};
      parts.forEach(part => { p[part.type] = part.value; });
      return new Date(Number(p.year), Number(p.month) - 1, Number(p.day));
    } catch (e) {
      console.warn("Zona horaria inválida para el calendario, se usa la del dispositivo:", e);
    }
  }
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function updateYearStats(year, month) {
  const hoy = getCityToday();
  const inicioAño = new Date(hoy.getFullYear(), 0, 1);
  const finAño = new Date(hoy.getFullYear(), 11, 31);
  const diasTransc = Math.floor((hoy - inicioAño) / 86400000) + 1;
  const diasFaltan = Math.floor((finAño - hoy) / 86400000);

  const transcEl = document.getElementById("transc-days");
  const remainEl = document.getElementById("remain-days");

  if (transcEl && remainEl) {
    if (year === hoy.getFullYear()) {
      transcEl.innerText = diasTransc;
      remainEl.innerText = diasFaltan;
    } else {
      transcEl.innerText = "---";
      remainEl.innerText = "---";
    }
  }
}

export function renderCalendar(month, year) {
  const tbody = document.getElementById("calendar-body");
  const today = getCityToday();
  if (!tbody) return;
  tbody.innerHTML = "";

  if (document.getElementById("month-display")) document.getElementById("month-display").innerText = monthNames[month];
  if (document.getElementById("year-display")) document.getElementById("year-display").innerText = year;

  // Feriados y santoral solo para ciudades de México; en otros países, calendario limpio
  const mx = isMexico();
  const events = mx ? getYearEvents(year) : {};
  const firstDay = new Date(year, month, 1);
  const startingDay = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let dateCounter = 1;

  for (let i = 0; i < 6; i++) {
    let row = document.createElement("tr");
    let rowHasContent = false;
    for (let j = 0; j < 7; j++) {
      let cell = document.createElement('td');
      if ((i === 0 && j >= startingDay) || (i > 0 && dateCounter <= daysInMonth)) {
        if (j === 0) cell.classList.add('is-sunday');
        if (dateCounter === today.getDate() && month === today.getMonth() && year === today.getFullYear()) cell.classList.add("is-today");
        const dayEvents = events[`${month}-${dateCounter}`] || [];
        const main = dayEvents[0];
        const santo = mx ? getSantoral(month, dateCounter) : "";
        if (main) cell.classList.add(main.type === "official" ? "has-official" : "has-traditional");
        cell.title = [...dayEvents.map(e => e.name), santo].filter(Boolean).join(" · ");
        cell.innerHTML =
          `<span class="day-number">${dateCounter}</span>` +
          (main ? `<span class="day-event ev-${main.type}">${escapeHtml(main.name)}</span>` : "") +
          (santo ? `<span class="santoral-text">${escapeHtml(santo)}</span>` : "");
        dateCounter++;
        rowHasContent = true;
      }
      row.appendChild(cell);
    }
    if (rowHasContent) tbody.appendChild(row);
  }
  updateYearStats(year, month);

  // El botón "Hoy" solo aparece cuando se está viendo otro mes
  const todayBtn = document.getElementById("btn-today");
  if (todayBtn) todayBtn.hidden = (month === today.getMonth() && year === today.getFullYear());
}