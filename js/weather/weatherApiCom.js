// ======================================
// WEATHERAPI.COM (vía proxy PHP — la key nunca llega al navegador)
// ======================================
// Nota: el plan gratuito de WeatherAPI.com da solo 3 días de pronóstico,
// así que esta fuente solo puede aportar precisión para "hoy, mañana y
// pasado". Los días 4-7 se quedan con los datos puros de Open-Meteo.

import { WEATHERAPI_PROXY_URL } from "../core/config.js";

export async function fetchWeatherApiCom(lat, lon) {
  const url = `${WEATHERAPI_PROXY_URL}?lat=${lat}&lon=${lon}`;

  try {
    const res = await fetch(url);

    if (!res.ok) {
      console.warn(`Proxy de WeatherAPI.com respondió ${res.status}. Se continúa solo con Open-Meteo.`);
      return null;
    }

    const raw = await res.json();

    if (raw.error) {
      console.warn("WeatherAPI.com (vía proxy) devolvió un error:", raw.error);
      return null;
    }

    return normalizeWeatherApiCom(raw);
  } catch (e) {
    console.warn("WeatherAPI.com no disponible, se continúa solo con Open-Meteo:", e);
    return null;
  }
}

/**
 * Convierte la respuesta cruda de WeatherAPI.com a un objeto con la
 * misma forma (current / hourly / daily) que usa Open-Meteo, para que
 * weatherBlend.js pueda combinarlas campo por campo sin casos
 * especiales.
 */
function normalizeWeatherApiCom(raw) {
  const days = raw.forecast?.forecastday || [];

  // WeatherAPI.com no trae "probabilidad de lluvia" dentro de su
  // bloque "current" (solo existe por hora, dentro del pronóstico).
  // Antes se usaba por error el % de TODO EL DÍA (daily_chance_of_rain)
  // como si fuera "ahora mismo" — mezclar "todo el día" con "esta
  // hora" (de Open-Meteo) daba un número más bajo que la realidad.
  // Aquí se busca la hora de hoy que coincide con la hora local actual
  // y se usa esa probabilidad puntual en su lugar.
  const currentLocalHour = raw.location?.localtime
    ? parseInt(raw.location.localtime.split(" ")[1]?.split(":")[0], 10)
    : null;

  const currentHourEntry = currentLocalHour !== null
    ? (days[0]?.hour || []).find(h => parseInt(h.time.split(" ")[1]?.split(":")[0], 10) === currentLocalHour)
    : null;

  const hourly = {
    time: [],
    temperature_2m: [],
    precipitation_probability: [],
    precipitation_mm: [],
    condition_code: [],
    wind_speed_10m: [],
    relative_humidity_2m: [],
    cloud_cover: []
  };

  const daily = {
    time: [],
    temperature_2m_max: [],
    temperature_2m_min: [],
    precipitation_probability_max: [],
    precipitation_mm: [],
    condition_code: []
  };

  days.forEach(day => {
    daily.time.push(day.date);
    daily.temperature_2m_max.push(day.day.maxtemp_c);
    daily.temperature_2m_min.push(day.day.mintemp_c);
    daily.precipitation_probability_max.push(day.day.daily_chance_of_rain ?? 0);
    daily.precipitation_mm.push(day.day.totalprecip_mm ?? 0);
    daily.condition_code.push(day.day?.condition?.code ?? null);

    (day.hour || []).forEach(h => {
      // WeatherAPI usa "2026-07-15 00:00" (espacio); Open-Meteo usa
      // "2026-07-15T00:00" (T). Se normaliza aquí para que
      // weatherBlend.js pueda emparejar horas entre ambas fuentes.
      hourly.time.push(h.time.replace(" ", "T"));
      hourly.temperature_2m.push(h.temp_c);
      hourly.precipitation_probability.push(h.chance_of_rain ?? 0);
      hourly.precipitation_mm.push(h.precip_mm ?? 0);
      hourly.condition_code.push(h.condition?.code ?? null);
      hourly.wind_speed_10m.push(h.wind_kph);
      hourly.relative_humidity_2m.push(h.humidity);
      hourly.cloud_cover.push(h.cloud);
    });
  });

  return {
    current: {
      temperature_2m: raw.current?.temp_c,
      apparent_temperature: raw.current?.feelslike_c,
      relative_humidity_2m: raw.current?.humidity,
      cloud_cover: raw.current?.cloud,
      surface_pressure: raw.current?.pressure_mb,
      wind_speed_10m: raw.current?.wind_kph,
      visibility: raw.current?.vis_km != null ? raw.current.vis_km * 1000 : null, // km → m, igual que Open-Meteo
      // Probabilidad de la HORA ACTUAL (no del día completo — ver nota
      // arriba). Si por lo que sea no se encuentra la hora exacta, cae
      // de respaldo al % del día completo antes que dejarlo vacío.
      precipitation_probability: currentHourEntry?.chance_of_rain ?? days[0]?.day?.daily_chance_of_rain ?? null,
      // mm de lluvia AHORA MISMO reportados por WeatherAPI.com — dato de
      // apoyo, pero para llovizna ligera suele leer ~0 en ambos modelos,
      // así que NO es la señal principal (ver condition_code abajo).
      precipitation_mm: raw.current?.precip_mm ?? null,
      // El código de condición propio de WeatherAPI.com — la MISMA
      // clasificación que usan apps como Google Clima/Meteored para
      // decidir "llovizna"/"lluvia ligera", ya resuelta por ellos con
      // su propio criterio (observaciones + radar), no solo un número
      // de milímetros de un modelo. Ver isConfirmedRain() en
      // weatherScoring.js — esta es ahora la señal principal.
      condition_code: raw.current?.condition?.code ?? null,
      // Antes solo venían de Open-Meteo sin cruzar con WeatherAPI.com,
      // a diferencia del resto de los campos de "Detalles del clima".
      dew_point_2m: raw.current?.dewpoint_c ?? null,
      uv_index: raw.current?.uv ?? null
    },
    hourly,
    daily
  };
}