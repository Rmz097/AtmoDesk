// ======================================
// UTILIDADES DE FECHA
// ======================================
// Antes el bloque de "formatToParts + reconstruir Date con timezone"
// aparecía copiado y pegado en updateTimeAndDate(), announceWeather()
// e initVoiceControl(). Aquí vive una sola vez.

export const monthNames = [
  "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
  "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"
];

export const dayNamesLower = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const dayNamesUpper = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];

export const moonEmojis = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
export const moonTexts = [
  "Luna Nueva", "Luna Creciente", "Cuarto Creciente", "Gibosa Creciente",
  "Luna Llena", "Gibosa Menguante", "Cuarto Menguante", "Luna Menguante"
];

// Extensión de prototipo — se ejecuta una sola vez al cargar este módulo.
Date.prototype.getWeek = function () {
  const e = new Date(this.valueOf());
  const t = (this.getDay() + 6) % 7;
  e.setDate(e.getDate() - t + 3);
  const n = e.valueOf();
  e.setMonth(0, 1);
  if (e.getDay() !== 4) e.setMonth(0, 1 + ((4 - e.getDay() + 7) % 7));
  return 1 + Math.ceil((n - e) / 6048e5);
};

/**
 * Calcula la edad lunar (0 a 1) para una fecha dada.
 * Algoritmo original conservado tal cual (cálculo astronómico aproximado).
 */
export function moon_day(e) {
  const t = (v) => v - Math.floor(v);
  const dateCopy = new Date(e.getTime());
  dateCopy.setUTCHours(12, 0, 0, 0);
  Date.prototype.getJulian = function () { return this / 864e5 - this.getTimezoneOffset() / 1440 + 2440587.5; };
  let n = dateCopy.getJulian(), r = dateCopy.getFullYear(), i = Math.PI / 180;
  let s = Math.floor((r - 1900) * 12.3685), o = (r - 1899.5) / 100, u = o * o, a = o * o * o;
  let f = 2415020 + 29 * s, l = 1178e-7 * u - 1.55e-7 * a + (0.75933 + 0.53058868 * s) - (837e-6 * o + 335e-6 * u);
  let c = 360 * t(s * 0.08084821133) + 359.2242, h = 360 * t(s * 0.07171366128) + 306.0253, p = 360 * t(s * 0.08519585128) + 21.2964;
  let v = 0, m = 0, d;
  while (m < n) {
    let g = l + 1.530588 * v, y = (c + v * 29.10535608) * i, b = (h + v * 385.81691806) * i, w = (p + v * 390.67050646) * i;
    g -= 0.4068 * Math.sin(b) + (0.1734 - 393e-6 * o) * Math.sin(y);
    g += 0.0161 * Math.sin(2 * b) + 0.0104 * Math.sin(2 * w);
    d = m; m = f + 28 * v + Math.floor(g + 0.5 / 1440); v++;
  }
  return (n - d) / 29.53059;
}

export function getMoonPhaseIndex(date) {
  const age = moon_day(date);
  return Math.floor((age + 0.0625) * 8) % 8;
}

/**
 * Devuelve la hora "ahora" ajustada a un timezone guardado, replicando
 * la lógica de Intl.DateTimeFormat + formatToParts que antes estaba
 * copiada en 3 sitios distintos.
 */
export function getLocalizedNow(timezone) {
  if (!timezone) return new Date();

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
      hour12: false
    });
    const parts = formatter.formatToParts(new Date());
    const p = {};
    parts.forEach(part => p[part.type] = part.value);
    return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  } catch (e) {
    console.error("Error ajustando zona horaria:", e);
    return new Date();
  }
}
