// ======================================
// CALIDAD DEL AIRE (AQI)
// ======================================

export async function getAirQuality(lat, lon) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi,pm2_5,pm10&timezone=auto`;
  try {
    const response = await fetch(url);
    const data = await response.json();
    return {
      aqi: data.current.european_aqi,
      pm25: data.current.pm2_5,
      desc: getAQIDescription(data.current.european_aqi)
    };
  } catch (e) {
    console.error("Error calidad aire:", e);
    return null;
  }
}

export function getAQIDescription(aqi) {
  if (aqi < 0) return "Desconocida";
  if (aqi <= 20) return "Excelente";
  if (aqi <= 40) return "Buena";
  if (aqi <= 60) return "Moderada";
  if (aqi <= 80) return "Mala";
  if (aqi <= 100) return "Muy Mala";
  return "Extremadamente Mala";
}

/**
 * Antes este bloque (status + advice + iconClass) estaba escrito a mano
 * dentro de getWeatherData(), en paralelo a getAQIDescription() de
 * arriba. Se centraliza aquí para que weatherApi.js solo tenga que
 * llamar a una función.
 */
export function getAQIDetails(aqi) {
  // Servicio caído / sin dato: nunca debe caer en "Extremadamente mala"
  if (aqi === null || aqi === undefined || Number.isNaN(aqi)) {
    return { status: "No disponible", advice: "", iconClass: "fa-solid fa-circle-question" };
  }
  if (aqi < 0) {
    return { status: "Desconocido", advice: "", iconClass: "fa-solid fa-circle-question" };
  }
  if (aqi <= 20) {
    return { status: "Excelente", advice: "Aire óptimo para exteriores.", iconClass: "fa-leaf" };
  }
  if (aqi <= 40) {
    return { status: "Buena", advice: "Sin riesgos relevantes.", iconClass: "fa-solid fa-face-smile-beam" };
  }
  if (aqi <= 60) {
    return { status: "Moderada", advice: "Ligera afectación en personas muy sensibles.", iconClass: "fa-solid fa-face-meh" };
  }
  if (aqi <= 80) {
    return { status: "Mala", advice: "Posibles molestias respiratorias.", iconClass: "fa-solid fa-face-frown" };
  }
  if (aqi <= 100) {
    return { status: "Muy Mala", advice: "Limitar exposición exterior.", iconClass: "fa-solid fa-triangle-exclamation" };
  }
  return {
    status: "Extremadamente mala",
    advice: "Permanecer en interiores y limitar exposición al aire libre.",
    iconClass: "fa-solid fa-skull-crossbones"
  };
}