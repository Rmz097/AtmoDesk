// ======================================
// GESTIÓN DE CIUDADES Y BÚSQUEDA (GEOCODING)
// ======================================

import { setJSON, setItem } from "../core/storage.js";
import { emit } from "../core/events.js";

export const CityManager = {
  baseCities: [
    { lat: 25.8087, lon: -100.3175, name: "Gral. Escobedo" },
    { lat: 25.6866, lon: -100.3161, name: "Monterrey" },
    { lat: 25.7502, lon: -100.2844, name: "San Nicolás" },
    { lat: 22.2852, lon: -97.8778, name: "Tampico" },
    { lat: 21.3509, lon: -97.6866, name: "Naranjos" }
  ],

  getCity(id) {
    return this.baseCities[parseInt(id)];
  }
};

export function updateCitySelector(locationObj) {
  const citySelect = document.getElementById("city-select");
  if (!citySelect) return;
  let customOption = citySelect.querySelector('option[value="custom"]');
  if (!customOption) {
    customOption = document.createElement("option");
    customOption.value = "custom";
    citySelect.appendChild(customOption);
  }
  customOption.textContent = `📍 ${locationObj.name}`;
  citySelect.value = "custom";
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Resalta (sin distinguir acentos ni mayúsculas) la parte del nombre que coincide con lo escrito. */
function highlightMatch(name, query) {
  const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = query.trim();
  const start = norm(name).indexOf(norm(q));
  if (start < 0 || !q.length || norm(name).length !== name.length) return escapeHtml(name);
  return `${escapeHtml(name.slice(0, start))}<mark>${escapeHtml(name.slice(start, start + q.length))}</mark>${escapeHtml(name.slice(start + q.length))}`;
}

/** Estilos de la lista de resultados (inyectados una vez, no se toca style.css). */
function ensureSearchResultsStyle() {
  if (document.getElementById("search-results-style")) return;
  const style = document.createElement("style");
  style.id = "search-results-style";
  style.textContent = `
    .results-list { padding: 6px; max-height: 320px; }
    .results-list .result-item {
      flex-direction: row;
      align-items: center;
      gap: 14px;
      padding: 12px 14px;
      margin-bottom: 4px;
      border-bottom: none;
      border-radius: 10px;
    }
    .results-list .result-item:last-child { margin-bottom: 0; }
    .results-list .result-flag {
      flex: 0 0 auto;
      width: 30px;
      height: 22px;
      border-radius: 4px;
      background-size: cover;
      box-shadow: 0 0 0 1px rgba(255,255,255,0.15);
    }
    .results-list .result-flag-fallback {
      display: inline-flex; align-items: center; justify-content: center;
      box-shadow: none; font-size: 1.2rem;
    }
    .results-list .result-text {
      display: flex; flex-direction: column; gap: 3px; min-width: 0;
    }
    .results-list .result-item .city-name {
      font-size: 1rem; font-weight: 600; line-height: 1.2;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .results-list .result-item .city-name mark {
      background: none; color: #f5a623; font-weight: 700;
    }
    .results-list .result-detail {
      font-size: 0.8rem; color: #aaa; line-height: 1.2;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .results-list .result-item-active .result-detail { color: #e8e8e8; }`;
  document.head.appendChild(style);
}

export async function setupSearch() {
  const input = document.getElementById('city-input');
  const results = document.getElementById('search-results');
  const clearBtn = document.getElementById('clear-search-btn');
  let currentFocus = -1;

  if (!input || !results) return;

  const addActive = (items) => {
    if (!items) return false;
    Array.from(items).forEach(el => el.classList.remove("result-item-active"));
    if (currentFocus >= items.length) currentFocus = 0;
    if (currentFocus < 0) currentFocus = items.length - 1;
    items[currentFocus].classList.add("result-item-active");
    items[currentFocus].scrollIntoView({ block: "nearest" });
  };

  input.addEventListener('input', async (e) => {
    const query = e.target.value;
    currentFocus = -1;

    if (clearBtn) clearBtn.classList.toggle('visible', query.length > 0);

    if (query.length < 3) { results.style.display = 'none'; return; }

    try {
      const resp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=es&format=json`);
      const data = await resp.json();
      if (data.results) {
        ensureSearchResultsStyle();
        results.innerHTML = '';
        results.style.display = 'block';
        data.results.forEach((city) => {
          const item = document.createElement('div');
          item.className = 'result-item';
          const cityName = city.name;
          const adminName = city.admin1 || '';
          const countryName = city.country || '';

          const code = (city.country_code || "").toLowerCase();
          const flag = /^[a-z]{2}$/.test(code)
            ? `<span class="fi fi-${code} result-flag"></span>`
            : `<span class="result-flag result-flag-fallback">🌐</span>`;
          const detail = [adminName, countryName].filter(Boolean).map(escapeHtml).join(" · ");

          item.innerHTML = `
            ${flag}
            <div class="result-text">
              <span class="city-name">${highlightMatch(cityName, query)}</span>
              <span class="result-detail">${detail}</span>
            </div>`;

          const selectThisCity = () => {
            input.value = cityName;
            results.style.display = 'none';
            const fullLoc = {
              lat: city.latitude,
              lon: city.longitude,
              name: cityName,
              admin: adminName,
              country: countryName,
              countryCode: city.country_code || null
            };
            setJSON("last_custom_city", fullLoc);
            setItem("userCity", "custom");
            updateCitySelector(fullLoc);
            emit("city:selected", fullLoc);
          };

          item.onclick = selectThisCity;
          results.appendChild(item);
        });
      }
    } catch (err) { console.error("Error búsqueda:", err); }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      results.innerHTML = '';
      results.style.display = 'none';
      clearBtn.classList.remove('visible');
      currentFocus = -1;
      input.focus();
    });
  }

  input.addEventListener('keydown', (e) => {
    const items = results.getElementsByClassName("result-item");
    if (results.style.display === 'none' || items.length === 0) return;

    if (e.key === "ArrowDown") {
      currentFocus++;
      addActive(items);
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      currentFocus--;
      addActive(items);
      e.preventDefault();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (currentFocus > -1 && items[currentFocus]) {
        items[currentFocus].click();
      }
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target !== input) results.style.display = 'none';
  });
}