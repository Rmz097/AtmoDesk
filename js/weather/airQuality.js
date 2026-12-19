// ======================================
// CALIDAD DEL AIRE (AQI)
// ======================================

/** Estado, consejo e ícono según el índice europeo de calidad del aire (AQI). */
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