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

// ======================================
// PUNTAJE DE LLUVIA CONSENSUADO (0-100)
// ======================================
// En vez de reglas sueltas ("si el código A o el código B..."), cada
// fuente da su propia opinión como un número de 0 a 100 ("qué tan
// segura está de que hay/habrá lluvia"), y luego:
//   - Si AMBAS fuentes tienen opinión → se promedian.
//   - Si SOLO UNA tiene opinión (la otra falló, o no tiene dato para
//     ese punto, como los días 4-7 fuera de la ventana gratuita de
//     WeatherAPI.com) → se usa esa sola, sin promediar con nada. Esto
//     es el respaldo automático: en cuanto la fuente caída vuelva a
//     responder (en la siguiente actualización, sin que nadie tenga
//     que hacer nada), automáticamente vuelve a promediarse con la
//     otra.
// El mismo sistema se usa para actual, por hora y por día.

const ACTIVE_PRECIPITATION_MIN_CODE = 51; // Open-Meteo: 51+ = fenómeno activo
const SEVERE_CODE_MIN = 95; // Open-Meteo: 95+ = tormenta

const RAIN_SCORE_THRESHOLD = 50;

// Códigos de WeatherAPI.com que representan un fenómeno YA CONFIRMADO
// ahora mismo (llovizna, lluvia, nieve, chubascos, tormenta) — no una
// posibilidad de pronóstico.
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

// Códigos "posibles"/de baja confianza — el propio WeatherAPI.com los
// usa quiere decir "podría pasar", no "va a pasar". Se les pone un
// tope bajo aunque la probabilidad reportada sea alta, para no tratar
// una posibilidad dispersa como lluvia confirmada (esto fue lo que
// causaba lluvia "toda la semana" con probabilidades de 20-30%).
const WEATHERAPI_POSSIBLE_CODES = new Set([1063, 1066, 1069, 1072, 1087]);

// Dentro de "activo", estos ya son severos de por sí (tormenta fuerte,
// nieve intensa) — se tratan como certeza casi total.
const WEATHERAPI_SEVERE_CODES = new Set([1117, 1192, 1195, 1201, 1225, 1273, 1276, 1279, 1282]);

/**
 * Puntaje de lluvia (0-100) según Open-Meteo, para UN punto (actual,
 * una hora, o un día). `probability` es la probabilidad YA MEZCLADA
 * entre ambas fuentes — es la BASE del puntaje; el weather_code solo
 * la empuja hacia arriba, nunca la reemplaza con un piso fijo. Antes
 * un código de lluvia (51+) forzaba mínimo 65 puntos sin importar que
 * la probabilidad real fuera de solo 18% — así un día con 18% de
 * probabilidad terminaba "más lluvioso" que uno con 25% que no tenía
 * ese código puntual. Eso está corregido aquí.
 */
function omRainScore(code, precipMm, probability) {
  if (code == null) return null; // Open-Meteo no tiene dato aquí

  let score = probability ?? 0;

  if (code >= SEVERE_CODE_MIN) {
    // Tormenta: se trata como riesgo serio aunque el área de cobertura
    // (probabilidad) sea baja — la severidad importa más que qué tan
    // extendida esté.
    score = Math.max(score, 80);
  } else if (code >= ACTIVE_PRECIPITATION_MIN_CODE) {
    score += 15; // empuja el puntaje, no lo reemplaza
  }

  if ((precipMm ?? 0) >= 1) score += 10;

  return Math.min(100, score);
}

/**
 * Puntaje de lluvia (0-100) según WeatherAPI.com, para UN punto. Misma
 * filosofía que omRainScore: la probabilidad manda, el código empuja.
 */
function waRainScore(conditionCode, precipMm, probability) {
  if (conditionCode == null) return null; // WeatherAPI.com falló o no cubre este punto

  let score = probability ?? 0;

  if (WEATHERAPI_SEVERE_CODES.has(conditionCode)) {
    score = Math.max(score, 80);
  } else if (WEATHERAPI_ACTIVE_PRECIP_CODES.has(conditionCode)) {
    score += 15;
  } else if (WEATHERAPI_POSSIBLE_CODES.has(conditionCode)) {
    // "Posible" nunca debe superar un techo bajo, aunque la
    // probabilidad reportada sea alta — "podría pasar" no es
    // "va a pasar".
    score = Math.min(score, 35);
  }

  if ((precipMm ?? 0) >= 1) score += 10;

  return Math.min(100, score);
}

/**
 * Combina los dos puntajes: promedio si ambos existen, o el que sí
 * exista si el otro es null (fuente caída, o sin cobertura para este
 * punto). Este es EL respaldo automático que pediste.
 */
function combineRainScores(omScore, waScore) {
  if (omScore == null && waScore == null) return 0;
  if (omScore == null) return waScore;
  if (waScore == null) return omScore;
  return (omScore + waScore) / 2;
}

/**
 * ¿Hay lluvia/nieve confirmada, según el puntaje consensuado? Ver el
 * bloque de arriba para la lógica de promedio/respaldo.
 */
export function hasActivePrecipitation(data) {
  const c = data.current;
  const probability = c?.precipitation_probability; // ya mezclada entre ambas fuentes

  const omScore = omRainScore(c?.weather_code, c?.precipitation, probability);
  const waScore = waRainScore(c?.condition_code_secondary, c?.precipitation_secondary, probability);
  const combined = combineRainScores(omScore, waScore);
  const result = combined >= RAIN_SCORE_THRESHOLD;

  return result;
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
  // 1️⃣ Lluvia confirmada por el puntaje consensuado: se muestra el
  // weather_code de Open-Meteo si YA es un código de lluvia (51+); si
  // el consenso confirmó lluvia por otra señal (ej. el código de
  // WeatherAPI.com) pero Open-Meteo todavía no actualizó el suyo
  // (sigue en "Nublado"/3), se usa un código genérico de lluvia
  // ligera en su lugar — igual que ya hacían getAccurateHourlyWeather
  // y getAccurateDailyWeather. Antes esta función era la única que no
  // tenía este resguardo: podía activar la animación de lluvia y al
  // mismo tiempo mostrar "Nublado" como texto, porque ambas cosas
  // usan hasActivePrecipitation() pero solo el texto leía el código
  // crudo sin corregirlo.
  if (hasActivePrecipitation(data)) {
    const code = data.current.weather_code;
    const effectiveCode = (code ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE ? code : 61;
    return getWeatherDescription(effectiveCode, data.current.is_day);
  }

  // 2️⃣ Sin lluvia confirmada: aquí sí tiene sentido el score de
  // nubes/radiación, que distingue mejor los matices de "despejado",
  // "parcialmente nublado" y "cubierto" de lo que daría el weather_code
  // (que solo tiene 4 códigos para todo el rango 0-3).
  return classifyWeather(getSkyScore(data), data.current.is_day);
}

/**
 * Ícono/descripción para UNA hora del pronóstico horario, con el mismo
 * puntaje consensuado (Open-Meteo + WeatherAPI.com, promediados o con
 * respaldo automático si una de las dos no tiene dato para esa hora).
 *
 * @param {object} hourly - data.hourly ya mezclado (blendWeatherData)
 * @param {number} i - índice dentro de los arreglos de 168 horas
 * @param {boolean} isDay - si esa hora es de día (para elegir ícono ☀️/🌙)
 */
export function getAccurateHourlyWeather(hourly, i, isDay) {
  const code = hourly.weather_code?.[i];
  const waConditionCode = hourly.condition_code_secondary?.[i];
  const precipOM = hourly.precipitation?.[i];
  const precipWA = hourly.precipitation_secondary?.[i];
  const probability = hourly.precipitation_probability?.[i]; // ya mezclada

  const omScore = omRainScore(code, precipOM, probability);
  const waScore = waRainScore(waConditionCode, precipWA, probability);
  const confirmed = combineRainScores(omScore, waScore) >= RAIN_SCORE_THRESHOLD;

  if (confirmed) {
    // Si el propio código ya es de lluvia (51+), se respeta tal cual
    // (ligera/moderada/fuerte/nieve/tormenta). Si no, se usa un código
    // genérico de "lluvia ligera" para el ícono/texto, ya que el
    // consenso dice que llueve pero no sabemos la intensidad exacta.
    const effectiveCode = (code ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE ? code : 61;
    return getWeatherDescription(effectiveCode, isDay);
  }

  // Sin confirmar: si el código crudo de Open-Meteo YA era de lluvia
  // pero el consenso no llegó al umbral, no se muestra tal cual (sería
  // el mismo agujero que antes) — se rebaja a "parcialmente nublado".
  if ((code ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE) {
    return getWeatherDescription(2, isDay);
  }

  return getWeatherDescription(code, isDay);
}

/**
 * Promedia la nubosidad REAL de las horas de luz de un día (8am-7pm),
 * usando los datos por hora que ya vienen mezclados entre Open-Meteo y
 * WeatherAPI.com (hourly.cloud_cover ya es un promedio de ambas
 * fuentes — ver blendHourly en weatherBlend.js). Esto reemplaza al
 * "weather_code" único del día, que representa el momento MÁS nublado
 * que haya ocurrido en cualquier hora del día, no cómo se sintió la
 * mayor parte del tiempo — por eso un día soleado 20 de 24 horas podía
 * terminar marcado como "nublado" solo por 2 horas de nubes en la
 * tarde. Al promediar por hora, un día mayormente soleado con un rato
 * nublado ya no se ve arrastrado hacia "nublado" completo.
 *
 * Cubre los 7 días completos (Open-Meteo siempre da hourly de 7 días),
 * no solo los 3 días de WeatherAPI.com — mejor cobertura que promediar
 * por código de día.
 */
function averageDaytimeCloudCover(hourly, dayIndex) {
  if (!hourly?.cloud_cover) return null;

  const startIdx = dayIndex * 24 + 8; // 8:00 de ese día
  const endIdx = dayIndex * 24 + 19;  // 19:00 de ese día

  const values = [];
  for (let i = startIdx; i <= endIdx && i < hourly.cloud_cover.length; i++) {
    if (hourly.cloud_cover[i] != null) values.push(hourly.cloud_cover[i]);
  }

  if (values.length === 0) return null;

  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Convierte un % de nubosidad promedio a la misma escala 0-3 que usa
 * getWeatherDescription() para despejado/mayormente despejado/
 * parcialmente nublado/nublado.
 */
function cloudCoverToTier(avgCloudCover) {
  if (avgCloudCover == null) return null;
  if (avgCloudCover < 15) return 0;
  if (avgCloudCover < 35) return 1;
  if (avgCloudCover < 65) return 2;
  return 3;
}

/**
 * Igual que getAccurateHourlyWeather pero para UN día del pronóstico
 * semanal, con el mismo puntaje consensuado (usando los totales/
 * probabilidad de todo el día en vez de los de una hora puntual).
 *
 * @param {object} daily - data.daily ya mezclado (blendWeatherData)
 * @param {object} hourly - data.hourly ya mezclado (para el promedio
 *   de nubosidad de las horas de luz de este día)
 * @param {number} i - índice de día (0 = hoy)
 * @param {boolean} isDay - normalmente true, para elegir ícono de día
 */
export function getAccurateDailyWeather(daily, hourly, i, isDay = true) {
  const code = daily.weather_code?.[i];
  const waConditionCode = daily.condition_code_secondary?.[i];
  const precipOM = daily.precipitation_sum?.[i];
  const precipWA = daily.precipitation_secondary?.[i];
  const probability = daily.precipitation_probability_max?.[i]; // ya mezclada

  const omScore = omRainScore(code, precipOM, probability);
  const waScore = waRainScore(waConditionCode, precipWA, probability);
  const confirmed = combineRainScores(omScore, waScore) >= RAIN_SCORE_THRESHOLD;

  if (confirmed) {
    const effectiveCode = (code ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE ? code : 61;
    return getWeatherDescription(effectiveCode, isDay);
  }

  // Mismo resguardo que en la hora: si el código crudo del día ya era
  // de lluvia pero el consenso no lo confirma, se rebaja en vez de
  // mostrarlo tal cual.
  if ((code ?? 0) >= ACTIVE_PRECIPITATION_MIN_CODE) {
    return getWeatherDescription(2, isDay);
  }

  // Sin lluvia de por medio: se usa el promedio real de nubosidad de
  // las horas de luz (ver averageDaytimeCloudCover arriba) en vez del
  // código único del día. Si por algún motivo no hay datos por hora
  // disponibles, se cae de respaldo al código del día tal cual.
  const avgCloud = averageDaytimeCloudCover(hourly, i);
  const tier = cloudCoverToTier(avgCloud);

  return getWeatherDescription(tier ?? code, isDay);
}