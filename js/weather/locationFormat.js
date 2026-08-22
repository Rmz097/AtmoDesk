// ======================================
// FORMATO DE UBICACIÓN
// ======================================
// Abreviar el nombre del estado (solo México, donde sí hay una
// convención de abreviaturas ampliamente reconocida) y convertir el
// código de país ISO en su bandera emoji, para que el texto de
// ubicación no quede tan largo como
// "Santiago de Querétaro, Estado de Querétaro de Arteaga, México".

// Se compara sin acentos y en minúsculas contra el nombre que devuelve
// la API de geocodificación (admin1), que a veces viene en su forma
// larga/oficial ("Coahuila de Zaragoza", "Estado de Querétaro de
// Arteaga", "Veracruz de Ignacio de la Llave"...). El orden importa:
// los casos más específicos van primero para no confundir, por
// ejemplo, "Ciudad de México" con "México" a secas.
const MEXICAN_STATE_ABBREVIATIONS = [
  ["ciudad de mexico", "CDMX"],
  ["distrito federal", "CDMX"],
  ["baja california sur", "B.C.S."],
  ["baja california", "B.C."],
  ["san luis potosi", "S.L.P."],
  ["quintana roo", "Q. Roo"],
  ["nuevo leon", "N.L."],
  ["coahuila", "Coah."],
  ["aguascalientes", "Ags."],
  ["campeche", "Camp."],
  ["chiapas", "Chis."],
  ["chihuahua", "Chih."],
  ["colima", "Col."],
  ["durango", "Dgo."],
  ["guanajuato", "Gto."],
  ["guerrero", "Gro."],
  ["hidalgo", "Hgo."],
  ["jalisco", "Jal."],
  ["mexico", "Edo. Méx."],
  ["michoacan", "Mich."],
  ["morelos", "Mor."],
  ["nayarit", "Nay."],
  ["oaxaca", "Oax."],
  ["puebla", "Pue."],
  ["queretaro", "Qro."],
  ["sinaloa", "Sin."],
  ["sonora", "Son."],
  ["tabasco", "Tab."],
  ["tamaulipas", "Tamps."],
  ["tlaxcala", "Tlax."],
  ["veracruz", "Ver."],
  ["yucatan", "Yuc."],
  ["zacatecas", "Zac."]
];

function normalize(str) {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, ""); // quita acentos
}

/**
 * Abrevia el nombre de un estado mexicano si lo reconoce. Si no hay
 * coincidencia (estado de otro país, o formato no reconocido), regresa
 * el nombre original sin tocar — nunca oculta información, solo la
 * acorta cuando puede hacerlo con confianza.
 */
export function abbreviateMexicanState(admin1) {
  if (!admin1) return admin1;

  const normalized = normalize(admin1);

  for (const [pattern, abbr] of MEXICAN_STATE_ABBREVIATIONS) {
    if (normalized.includes(pattern)) return abbr;
  }

  return admin1;
}

/**
 * Código de país ISO 3166-1 alpha-2 ("MX", "US"...) → bandera como
 * ícono SVG (librería flag-icons, cargada desde CDN en el HTML).
 *
 * Antes se generaba el emoji de bandera (🇲🇽) combinando "regional
 * indicator symbols" Unicode. Se ve perfecto en Android/iOS/macOS,
 * pero Windows y Linux muchas veces no traen esas fuentes instaladas,
 * así que el navegador cae de respaldo mostrando el código en texto
 * plano ("MX") en vez de la bandera. Un ícono SVG no depende de
 * fuentes del sistema operativo, así que se ve igual en todos lados.
 *
 * Devuelve HTML (no texto plano) — quien lo use debe insertarlo con
 * innerHTML, no con textContent.
 */
export function countryCodeToFlag(countryCode) {
  if (!countryCode || countryCode.length !== 2) return "";

  const code = countryCode.toLowerCase();
  return `<span class="fi fi-${code} location-flag"></span>`;
}