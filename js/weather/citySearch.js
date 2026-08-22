// ======================================
// GESTIÓN DE CIUDADES Y BÚSQUEDA (GEOCODING)
// ======================================

import { setJSON, setItem } from "../core/storage.js";
import { emit } from "../core/events.js";

export const CityManager = {
  baseCities: [
    { lat: 25.8087, lon: -100.3175, name: "Gral. Escobedo" },
    { lat: 25.6866, lon: -100.3161, name: "Monterrey" },
    { lat: 25.7502, lon: -100.2844, name: "San Nicolás de los Garza" },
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
        results.innerHTML = '';
        results.style.display = 'block';
        data.results.forEach((city) => {
          const item = document.createElement('div');
          item.className = 'result-item';
          const cityName = city.name;
          const adminName = city.admin1 || '';
          const countryName = city.country || '';

          item.innerHTML = `<div class="result-icon">📍</div><div class="location-info"><span class="city-name">${cityName}</span><span class="region-state">${adminName}</span></div><div class="country-info">${countryName}</div>`;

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