// ======================================
// SCORING Y CLASIFICACIÓN DE CLIMA
// ======================================
// Lógica 100% pura (sin acceso a DOM), extraída tal cual del original.
// Al no tocar el DOM, este módulo se puede probar con tests unitarios
// simplemente pasándole objetos "data" simulados.

import { getWeatherDescription } from "./weatherCodes.js";

export function computeWeatherScore(data) {
  const c = data.current;

  const cloud = c.cloud_cover ?? 0;
  const low = c.cloud_cover_low ?? 0;
  const mid = c.cloud_cover_mid ?? 0;
  const high = c.cloud_cover_high ?? 0;

  const rad = c.shortwave_radiation ?? 0;
  const precip = c.precipitation ?? 0;
  const humidity = c.relative_humidity_2m ?? 0;
  const visibility = c.visibility ?? 10000;

  let score = 100;

  // ☁️ nubes (peso principal)
  score -= cloud * 0.45;
  score -= low * 0.25;
  score -= mid * 0.15;
  score -= high * 0.10;

  // ☀️ radiación solar (clave estilo Google)
  if (rad > 700) score += 12;
  else if (rad > 500) score += 8;
  else if (rad < 200) score -= 10;

  // 🌧️ lluvia real
  if (precip > 0.5) score -= 25;
  if (precip > 2) score -= 40;

  // 🌫️ humedad + bruma invisible
  if (humidity > 85 && precip === 0) score -= 8;

  // 👁️ visibilidad
  if (visibility < 3000) score -= 12;
  if (visibility > 8000) score += 5;

  return Math.max(0, Math.min(100, score));
}

export function computeTrendScore(data) {
  const h = data.hourly;

  if (!h?.cloud_cover) return 0;

  const now = h.cloud_cover[0];
  const next = h.cloud_cover[1];
  const next2 = h.cloud_cover[2];

  let trend = 0;

  // mejora → más soleado
  if (next < now) trend += 5;
  if (next2 < now) trend += 3;

  // empeora → más nublado
  if (next > now) trend -= 5;
  if (next2 > now) trend -= 3;

  return trend;
}

export function classifyWeather(score, isDay) {
  if (score >= 85) {
    return {
      desc: isDay ? "Despejado" : "Noche despejada",
      icon: isDay ? "☀️" : "🌙"
    };
  }

  if (score >= 70) {
    return {
      desc: isDay ? "Mayormente soleado" : "Mayormente despejado",
      icon: isDay ? "🌤️" : "🌙"
    };
  }

  if (score >= 55) {
    return {
      desc: "Nubes y claros",
      icon: isDay ? "⛅" : "⋆｡ﾟ☁︎｡ ﾟ⋆"
    };
  }

  if (score >= 40) {
    return {
      desc: "Parcialmente nublado",
      icon: isDay ? "⛅" : "🌙☁️"
    };
  }

  if (score >= 20) {
    return {
      desc: "Mayormente nublado",
      icon: "☁️"
    };
  }

  return {
    desc: "Cubierto",
    icon: "☁️"
  };
}

// weather_code de Open-Meteo: 51+ ya es un fenómeno activo (llovizna,
// lluvia, nieve, chubascos, tormenta) — no solo "está nublado". Ver la
// tabla completa en weatherCodes.js.
const ACTIVE_PRECIPITATION_MIN_CODE = 51;

// Milímetros mínimos para considerar una lectura de Open-Meteo como
// lluvia real. Solo se usa como RESPALDO cuando WeatherAPI.com no
// tiene dato disponible (falló, o el día está fuera de su ventana
// gratuita de 3 días) — con WeatherAPI.com disponible, se prioriza su
// condition_code (ver más abajo), que es mucho más fiable que cruzar
// milímetros crudos: para llovizna ligera, los mm de AMBOS modelos
// suelen leer ~0 (es una cantidad físicamente muy pequeña de detectar
// en un modelo numérico), así que exigir mm medibles produce falsos
// negativos — el propio código de condición ya resuelve eso.
const MIN_MEASURABLE_MM_INSTANT = 0.1;
const MIN_MEASURABLE_MM_DAILY = 1.0;

// Códigos de condición de WeatherAPI.com (los mismos que usan apps
// como Google Clima/Meteored) que representan un fenómeno de
// precipitación CONFIRMADO ahora mismo — no una posibilidad ("Patchy
// rain possible" = 1063, "Thundery outbreaks possible" = 1087, etc.,
// que se excluyen a propósito: esas son probabilidades de pronóstico,
// no "está lloviendo").
const WEATHERAPI_ACTIVE_PRECIP_CODES = new Set([
  1114, 1117, // nieve con viento / ventisca
  1150, 1153, 1168, 1171, // llovizna (ligera, densa, gélida)
  1180, 1183, 1186, 1189, 1192, 1195, // lluvia (ligera a fuerte)
  1198, 1201, // lluvia gélida
  1204, 1207, // aguanieve
  1210, 1213, 1216, 1219, 1222, 1225, // nieve
  1237, // granizo pequeño
  1240, 1243, 1246, // chubascos de lluvia
  1249, 1252, // chubascos de aguanieve
  1255, 1258, // chubascos de nieve
  1261, 1264, // chubascos de granizo pequeño
  1273, 1276, 1279, 1282 // tormenta con lluvia/nieve
]);

/**
 * ¿Confirma alguna fuente que hay lluvia/nieve activa ahora mismo?
 * Prioriza los CÓDIGOS de condición de cada fuente (clasificaciones ya
 * resueltas por cada proveedor con su propio criterio — observaciones,
 * radar, modelo) en vez de comparar milímetros crudos entre sí, que es
 * mucho más ruidoso para intensidades ligeras.
 */
function isConfirmedRain(omCode, waConditionCode, precipOM, minMmFallback) {
  const omCodeConfirms = (omCode ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE;
  if (omCodeConfirms) return true;

  const waCodeConfirms = waConditionCode != null && WEATHERAPI_ACTIVE_PRECIP_CODES.has(waConditionCode);
  if (waCodeConfirms) return true;

  // Sin código de WeatherAPI.com disponible (falló, o fuera de su
  // ventana de 3 días): como respaldo, se confía en los mm que sí
  // reporta Open-Meteo por su cuenta.
  if (waConditionCode == null && (precipOM ?? 0) >= minMmFallback) return true;

  return false;
}

/**
 * ¿Hay lluvia/nieve cayendo AHORA MISMO? Ver isConfirmedRain() arriba.
 */
export function hasActivePrecipitation(data) {
  return isConfirmedRain(
    data.current?.weather_code,
    data.current?.condition_code_secondary,
    data.current?.precipitation,
    MIN_MEASURABLE_MM_INSTANT
  );
}

/**
 * El mismo score (nubes + tendencia) que decide el texto en
 * classifyWeather(). Se expone aparte para que weatherBackground.js
 * pueda elegir el fondo con el MISMO criterio que el texto — antes el
 * fondo miraba el weather_code crudo (0-3) y el texto miraba este
 * score, y podían contradecirse entre sí (texto "Despejado" con fondo
 * de nublado, por ejemplo).
 */
export function getSkyScore(data) {
  return computeWeatherScore(data) + computeTrendScore(data);
}

export function getAccurateWeather(data) {
  // 1️⃣ Fenómeno activo confirmado (código de cualquiera de las dos
  // fuentes): manda el weather_code oficial de Open-Meteo para el
  // ícono/texto, sin pasar por el score de nubes en absoluto.
  if (hasActivePrecipitation(data)) {
    return getWeatherDescription(data.current.weather_code, data.current.is_day);
  }

  // 2️⃣ Sin nada confirmado: aquí sí tiene sentido el score de
  // nubes/radiación, que distingue mejor los matices de "despejado",
  // "parcialmente nublado" y "cubierto" de lo que daría el weather_code
  // (que solo tiene 4 códigos para todo el rango 0-3).
  return classifyWeather(getSkyScore(data), data.current.is_day);
}

/**
 * Ícono/descripción para UNA hora del pronóstico horario, cruzando el
 * weather_code de Open-Meteo con el condition_code de WeatherAPI.com
 * para esa misma hora.
 *
 * @param {object} hourly - data.hourly ya mezclado (blendWeatherData)
 * @param {number} i - índice dentro de los arreglos de 168 horas
 * @param {boolean} isDay - si esa hora es de día (para elegir ícono ☀️/🌙)
 */
export function getAccurateHourlyWeather(hourly, i, isDay) {
  const code = hourly.weather_code?.[i];
  const waConditionCode = hourly.condition_code_secondary?.[i];
  const precipOM = hourly.precipitation?.[i];

  if (isConfirmedRain(code, waConditionCode, precipOM, MIN_MEASURABLE_MM_INSTANT)) {
    // Si el propio código ya es de lluvia (51+), se respeta tal cual
    // (ligera/moderada/fuerte/nieve/tormenta). Si no, se usa un código
    // genérico de "lluvia ligera" para el ícono/texto, ya que no sabemos
    // la intensidad exacta que la otra fuente espera, solo que llueve.
    const effectiveCode = code >= ACTIVE_PRECIPITATION_MIN_CODE ? code : 61;
    return getWeatherDescription(effectiveCode, isDay);
  }

  return getWeatherDescription(code, isDay);
}

/**
 * Igual que getAccurateHourlyWeather pero para UN día del pronóstico
 * semanal (usa el total de mm esperado del día completo como
 * respaldo, con un umbral más alto — ver MIN_MEASURABLE_MM_DAILY).
 *
 * @param {object} daily - data.daily ya mezclado (blendWeatherData)
 * @param {number} i - índice de día (0 = hoy)
 * @param {boolean} isDay - normalmente true, para elegir ícono de día
 */
export function getAccurateDailyWeather(daily, i, isDay = true) {
  const code = daily.weather_code?.[i];
  const waConditionCode = daily.condition_code_secondary?.[i];
  const precipOM = daily.precipitation_sum?.[i];

  if (isConfirmedRain(code, waConditionCode, precipOM, MIN_MEASURABLE_MM_DAILY)) {
    const effectiveCode = code >= ACTIVE_PRECIPITATION_MIN_CODE ? code : 61;
    return getWeatherDescription(effectiveCode, isDay);
  }

  return getWeatherDescription(code, isDay);
}