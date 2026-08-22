// ======================================
// LÓGICA DEL CALENDARIO
// ======================================

import { monthNames } from "../core/dateUtils.js";

export function updateYearStats(year, month) {
  const hoy = new Date();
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
  const today = new Date();
  if (!tbody) return;
  tbody.innerHTML = "";

  if (document.getElementById("month-display")) document.getElementById("month-display").innerText = monthNames[month];
  if (document.getElementById("year-display")) document.getElementById("year-display").innerText = year;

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
        cell.innerHTML = `<span class="day-number">${dateCounter}</span>`;
        dateCounter++;
        rowHasContent = true;
      }
      row.appendChild(cell);
    }
    if (rowHasContent) tbody.appendChild(row);
  }
  updateYearStats(year, month);
}
