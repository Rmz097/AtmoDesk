// ======================================
// ESTADO GLOBAL DE LA APLICACIÓN
// ======================================
// Reemplaza las variables sueltas que existían en el script original
// (lastHourlyAnnouncement, rainAnimationRunning, speakingNow, etc.)
// Cada módulo lee/escribe la porción que le corresponde.

export const AppState = {
  currentDate: new Date(),
  nodes: {},      // referencias DOM cacheadas (reloj, luna, etc.)
  weather: null,  // último payload de clima recibido
  city: null,     // ciudad actualmente seleccionada

  // Bloqueos / flags que antes eran variables globales sueltas
  voice: {
    speakingNow: false,
    lastAnnouncementSecond: null,
    lastHourlyAnnouncement: null,
    enabled: false
  },
  rain: {
    running: false
  },
  moon: {
    lastCalcDate: null,
    cachedIndex: null
  },

  // Qué día (0 = hoy, 1 = mañana, ...) y qué pestaña (temp/rain/wind)
  // están seleccionados en el pronóstico por hora. Vive aquí (no en
  // weatherRender.js) para que tanto el click en una tarjeta de día
  // como el click en una pestaña, y también un refresco automático de
  // datos, lean/escriban el mismo estado sin pisarse entre sí.
  forecastView: {
    day: 0,
    tab: "temp"
  }
};