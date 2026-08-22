// ======================================
// EVENT BUS MÍNIMO (pub/sub)
// ======================================
// Permite que módulos como weatherApi.js avisen "el clima se actualizó"
// sin tener que importar y llamar directamente a render/background/voz.
// Antes displayWeatherData() llamaba a mano a renderWeeklyForecast,
// renderHourlyForecast y updateWeatherBackground: acoplamiento fuerte.

const listeners = {};

export function on(event, callback) {
  (listeners[event] ||= []).push(callback);
  return () => off(event, callback);
}

export function off(event, callback) {
  if (!listeners[event]) return;
  listeners[event] = listeners[event].filter(cb => cb !== callback);
}

export function emit(event, payload) {
  (listeners[event] || []).forEach(cb => {
    try {
      cb(payload);
    } catch (e) {
      console.error(`Error en listener de "${event}":`, e);
    }
  });
}
