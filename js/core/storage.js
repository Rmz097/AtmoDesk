// ======================================
// CAPA ÚNICA DE ACCESO A localStorage
// ======================================
// Antes cada módulo llamaba localStorage.getItem/setItem directamente
// (~30 veces repartidas por todo el archivo). Ahora todo pasa por aquí,
// lo que permite loggear, versionar y testear el acceso a caché en un
// solo lugar.

export const CACHE_VERSION = "v3"; // ⬆️ v2→v3: fuerza limpieza de cachés incompletas de intentos previos

export function getItem(key) {
  return localStorage.getItem(key);
}

export function setItem(key, value) {
  localStorage.setItem(key, value);
}

export function removeItem(key) {
  localStorage.removeItem(key);
}

export function getJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error(`Error parseando localStorage["${key}"]:`, e);
    return null;
  }
}

export function setJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Antes duplicado al inicio de initApp()
export function ensureCacheVersion() {
  const cacheVersion = getItem("weather_cache_version");
  if (cacheVersion !== CACHE_VERSION) {
    removeItem("weather_cache_data");
    setItem("weather_cache_version", CACHE_VERSION);
  }
}

export function isCacheVersionValid() {
  return getItem("weather_cache_version") === CACHE_VERSION;
}