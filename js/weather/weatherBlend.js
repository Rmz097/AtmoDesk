// ======================================
// MEZCLA DE FUENTES: OPEN-METEO + WEATHERAPI.COM
// ======================================
// Estrategia: promedio simple por campo. Si WeatherAPI.com no tiene
// dato para una hora/día concreto (fuera de su ventana gratuita de 3
// días, o falló la llamada), se conserva el valor puro de Open-Meteo
// sin tocar — nunca se inventa un dato.

function avg(a, b) {
  if (a == null || Number.isNaN(a)) return b;
  if (b == null || Number.isNaN(b)) return a;
  return (a + b) / 2;
}

// "2026-07-15T00:00" o "2026-07-15 00:00" → "2026-07-15 0" (clave por hora, ignora minutos)
function hourKey(str) {
  const clean = str.replace("T", " ");
  const [datePart, timePart] = clean.split(" ");
  const hour = String(parseInt(timePart.split(":")[0], 10));
  return `${datePart} ${hour}`;
}

function blendCurrent(om, wa) {
  return {
    ...om,
    temperature_2m: avg(om.temperature_2m, wa.temperature_2m),
    apparent_temperature: avg(om.apparent_temperature, wa.apparent_temperature),
    relative_humidity_2m: round(avg(om.relative_humidity_2m, wa.relative_humidity_2m)),
    cloud_cover: round(avg(om.cloud_cover, wa.cloud_cover)),
    surface_pressure: avg(om.surface_pressure, wa.surface_pressure),
    wind_speed_10m: avg(om.wind_speed_10m, wa.wind_speed_10m),
    visibility: avg(om.visibility, wa.visibility),
    precipitation_probability: round(avg(om.precipitation_probability, wa.precipitation_probability)),
    dew_point_2m: avg(om.dew_point_2m, wa.dew_point_2m),
    uv_index: avg(om.uv_index, wa.uv_index),
    // Segunda opinión de lluvia activa (mm de WeatherAPI.com, AHORA
    // MISMO). No se promedia con om.precipitation — son dos mediciones
    // independientes; lo que importa es si CUALQUIERA de las dos
    // reporta lluvia cayendo, no el promedio de sus milímetros.
    precipitation_secondary: wa.precipitation_mm ?? null,
    // Código de condición de WeatherAPI.com (no se promedia, es una
    // clasificación, no un número) — ver isConfirmedRain() en
    // weatherScoring.js: ahora es la señal principal para confirmar
    // lluvia activa, más confiable que cruzar milímetros crudos.
    condition_code_secondary: wa.condition_code ?? null
  };
}

function blendHourly(om, wa) {
  const waMap = new Map();
  wa.time.forEach((t, i) => {
    waMap.set(hourKey(t), {
      temperature_2m: wa.temperature_2m?.[i],
      precipitation_probability: wa.precipitation_probability?.[i],
      precipitation_mm: wa.precipitation_mm?.[i],
      condition_code: wa.condition_code?.[i],
      wind_speed_10m: wa.wind_speed_10m?.[i],
      relative_humidity_2m: wa.relative_humidity_2m?.[i],
      cloud_cover: wa.cloud_cover?.[i]
    });
  });

  const blended = {
    ...om,
    temperature_2m: [...om.temperature_2m],
    precipitation_probability: [...om.precipitation_probability],
    wind_speed_10m: [...om.wind_speed_10m],
    relative_humidity_2m: [...om.relative_humidity_2m],
    cloud_cover: [...om.cloud_cover],
    // Segunda opinión de lluvia por hora (mm de WeatherAPI.com). No se
    // promedia con la de Open-Meteo — se usa para decidir si CUALQUIERA
    // de las dos fuentes espera lluvia en esa hora concreta (ver
    // getAccurateHourlyWeather en weatherScoring.js).
    precipitation_secondary: new Array(om.time.length).fill(null),
    condition_code_secondary: new Array(om.time.length).fill(null)
  };

  om.time.forEach((t, i) => {
    const match = waMap.get(hourKey(t));
    if (!match) return; // fuera del rango de 3 días de WeatherAPI.com: se deja Open-Meteo puro

    blended.temperature_2m[i] = avg(om.temperature_2m[i], match.temperature_2m);
    blended.precipitation_probability[i] = round(avg(om.precipitation_probability[i], match.precipitation_probability));
    blended.wind_speed_10m[i] = avg(om.wind_speed_10m[i], match.wind_speed_10m);
    blended.relative_humidity_2m[i] = round(avg(om.relative_humidity_2m[i], match.relative_humidity_2m));
    blended.cloud_cover[i] = round(avg(om.cloud_cover[i], match.cloud_cover));
    blended.precipitation_secondary[i] = match.precipitation_mm ?? null;
    blended.condition_code_secondary[i] = match.condition_code ?? null;
  });

  return blended;
}

function blendDaily(om, wa) {
  const waMap = new Map();
  wa.time.forEach((date, i) => {
    waMap.set(date, {
      temperature_2m_max: wa.temperature_2m_max?.[i],
      temperature_2m_min: wa.temperature_2m_min?.[i],
      precipitation_probability_max: wa.precipitation_probability_max?.[i],
      precipitation_mm: wa.precipitation_mm?.[i],
      condition_code: wa.condition_code?.[i]
    });
  });

  const blended = {
    ...om,
    temperature_2m_max: [...om.temperature_2m_max],
    temperature_2m_min: [...om.temperature_2m_min],
    precipitation_probability_max: [...om.precipitation_probability_max],
    // Segunda opinión de lluvia por día (mm totales y código de
    // condición de WeatherAPI.com, solo disponible para hoy/mañana/
    // pasado — su plan gratuito llega a 3 días). Ver
    // getAccurateDailyWeather en weatherScoring.js.
    precipitation_secondary: new Array(om.time.length).fill(null),
    condition_code_secondary: new Array(om.time.length).fill(null)
  };

  om.time.forEach((date, i) => {
    const match = waMap.get(date);
    if (!match) return; // días 4-7: fuera de cobertura gratuita de WeatherAPI.com

    blended.temperature_2m_max[i] = avg(om.temperature_2m_max[i], match.temperature_2m_max);
    blended.temperature_2m_min[i] = avg(om.temperature_2m_min[i], match.temperature_2m_min);
    blended.precipitation_probability_max[i] = round(avg(om.precipitation_probability_max[i], match.precipitation_probability_max));
    blended.precipitation_secondary[i] = match.precipitation_mm ?? null;
    blended.condition_code_secondary[i] = match.condition_code ?? null;
  });

  return blended;
}

function round(n) {
  return n == null ? n : Math.round(n);
}

/**
 * @param {object} openMeteo - respuesta completa de Open-Meteo (formato original)
 * @param {object|null} weatherApiNormalized - salida de normalizeWeatherApiCom(), o null si falló
 * @returns {object} - mismo shape que openMeteo, con los campos numéricos promediados donde hay match
 */
export function blendWeatherData(openMeteo, weatherApiNormalized) {
  // Guard: si Open-Meteo (la fuente principal) vino incompleto por el
  // motivo que sea (error de red, respuesta parcial, rate limit...),
  // NUNCA seguimos armando un objeto a medias que luego se guardaría
  // en caché y rompería el render. Mejor lanzar aquí para que el
  // try/catch de weatherApi.js decida qué hacer (usar caché anterior
  // válida, o mostrar el error).
  if (!openMeteo || !openMeteo.current || !openMeteo.hourly || !openMeteo.daily) {
    throw new Error("Respuesta de Open-Meteo incompleta: falta current/hourly/daily.");
  }

  if (!weatherApiNormalized) return openMeteo; // sin segunda fuente: se devuelve Open-Meteo sin tocar

  const blended = { ...openMeteo };

  blended.current = blendCurrent(openMeteo.current, weatherApiNormalized.current || {});
  blended.hourly = blendHourly(openMeteo.hourly, weatherApiNormalized.hourly || { time: [] });
  blended.daily = blendDaily(openMeteo.daily, weatherApiNormalized.daily || { time: [] });

  blended.sources = {
    primary: "open-meteo",
    secondary: "weatherapi.com",
    blendedAt: Date.now()
  };

  return blended;
}