// ======================================
// FERIADOS, FECHAS TRADICIONALES Y SANTORAL (MÉXICO)
// ======================================
// Todo se calcula en el navegador: no usa APIs ni red.
//   official    → descanso obligatorio (Ley Federal del Trabajo, art. 74)
//   traditional → fecha conmemorativa / popular (no es descanso oficial)

// Santoral por mes (índice 0 = enero) y día (índice 0 = día 1).
const SANTORAL = [
  ["Sta. María, Madre de Dios","San Basilio Magno","Sta. Genoveva","San Tito","San Telesforo","Santos Reyes","San Raimundo de Peñafort","San Severino","San Julián","San Gonzalo","San Teodosio","Sta. Tatiana","San Hilario","San Félix de Nola","San Pablo ermitaño","San Marcelo","San Antonio abad","Sta. Prisca","San Mario","San Sebastián","Sta. Inés","San Vicente","San Ildefonso","San Francisco de Sales","Conversión de San Pablo","San Timoteo y San Tito","Sta. Ángela de Mérici","Santo Tomás de Aquino","San Valero","Sta. Martina","San Juan Bosco"],
  ["San Ignacio de Antioquía","Presentación del Señor","San Blas","San Andrés Corsini","Sta. Águeda","San Pablo Miki","San Ricardo","San Jerónimo Emiliani","Sta. Apolonia","Sta. Escolástica","Ntra. Sra. de Lourdes","Sta. Eulalia","Sta. Catalina de Ricci","San Valentín","San Claudio","San Onésimo","San Alejo Falconieri","San Simeón","San Conrado","San Eleuterio","San Pedro Damián","Cátedra de San Pedro","San Policarpo","San Matías","San Tarasio","San Alejandro","San Gabriel de la Dolorosa","San Román","San Osvaldo"],
  ["San Rosendo","San Ángel","Sta. Cunegunda","San Casimiro","San Adriano","Sta. Coleta","Sta. Perpetua","San Juan de Dios","Sta. Francisca Romana","San Macario","San Eulogio","San Gregorio","Sta. Eufrasia","Sta. Matilde","Sta. Luisa de Marillac","San Heriberto","San Patricio","San Cirilo de Jerusalén","San José","San Martín de Braga","San Benito","Sta. Lea","San Toribio de Mogrovejo","San Gabriel Arcángel","Anunciación del Señor","San Ludgero","San Ruperto","San Sixto","San Eustasio","San Juan Clímaco","Sta. Balbina"],
  ["San Hugo","San Francisco de Paula","San Sixto I","San Isidoro","San Vicente Ferrer","San Celestino","San Juan Bautista de la Salle","Sta. Dionisia","Sta. Casilda","San Ezequiel","San Estanislao","San Julio","San Martín I","San Tiburcio","Sta. Anastasia","Sta. Bernardita","San Aniceto","San Apolonio","San León IX","Sta. Inés de Montepulciano","San Anselmo","San Sotero","San Jorge","San Fidel de Sigmaringa","San Marcos","San Cleto","Sta. Zita","San Pedro Chanel","Sta. Catalina de Siena","San Pío V"],
  ["San José Obrero","San Atanasio","San Felipe y Santiago","San Florián","San Hilario de Arlés","San Juan ante Portam Latinam","Sta. Flavia","San Miguel Arcángel","San Pacomio","San Antonino","San Francisco de Jerónimo","San Pancracio","Ntra. Sra. de Fátima","San Matías apóstol","San Isidro Labrador","San Juan Nepomuceno","San Pascual Bailón","San Juan I","San Celestino V","San Bernardino de Siena","San Cristóbal Magallanes","Sta. Rita de Casia","San Desiderio","Ntra. Sra. Auxiliadora","San Beda","San Felipe Neri","San Agustín de Canterbury","San Germán","San Maximino","San Fernando","Visitación de la Virgen"],
  ["San Justino","San Marcelino","San Carlos Lwanga","San Quirino","San Bonifacio","San Norberto","San Roberto","San Medardo","San Efrén","Sta. Margarita","San Bernabé","San Onofre","San Antonio de Padua","San Eliseo","San Vito","San Aureliano","San Rainiero","San Gregorio Barbarigo","San Romualdo","San Silverio","San Luis Gonzaga","San Paulino de Nola","San José Cafasso","Natividad de San Juan Bautista","San Guillermo","San Josemaría Escrivá","San Cirilo de Alejandría","San Ireneo","San Pedro y San Pablo","Santos Protomártires"],
  ["San Junípero Serra","San Otón","Santo Tomás apóstol","Sta. Isabel de Portugal","San Antonio M.ª Zaccaria","Sta. María Goretti","San Fermín","San Eugenio III","San Agustín Zhao Rong","Sta. Amelia","San Benito abad","San Juan Gualberto","San Enrique","San Camilo de Lelis","San Buenaventura","Ntra. Sra. del Carmen","San Alejo","San Federico","San Arsenio","San Elías","San Lorenzo de Brindis","Sta. María Magdalena","Sta. Brígida","Sta. Cristina","Santiago apóstol","San Joaquín y Sta. Ana","San Pantaleón","San Nazario","Sta. Marta","San Pedro Crisólogo","San Ignacio de Loyola"],
  ["San Alfonso M.ª de Ligorio","San Eusebio","Sta. Lidia","San Juan M.ª Vianney","Ntra. Sra. de las Nieves","Transfiguración del Señor","San Cayetano","Santo Domingo de Guzmán","Sta. Teresa Benedicta","San Lorenzo","Sta. Clara","Sta. Juana de Chantal","San Hipólito","San Maximiliano Kolbe","Asunción de la Virgen","San Esteban de Hungría","San Jacinto","Sta. Elena","San Juan Eudes","San Bernardo","San Pío X","Sta. María Reina","Sta. Rosa de Lima","San Bartolomé","San Luis Rey","San Ceferino","Sta. Mónica","San Agustín","Martirio de San Juan Bautista","San Félix","San Ramón Nonato"],
  ["San Gil","San Antolín","San Gregorio Magno","Sta. Rosa de Viterbo","Sta. Teresa de Calcuta","San Zacarías","Sta. Regina","Natividad de la Virgen","San Pedro Claver","San Nicolás de Tolentino","San Proto","Dulce Nombre de María","San Juan Crisóstomo","Exaltación de la Santa Cruz","Ntra. Sra. de los Dolores","San Cornelio","San Roberto Belarmino","San José de Cupertino","San Jenaro","San Andrés Kim","San Mateo","San Mauricio","San Pío de Pietrelcina","Ntra. Sra. de la Merced","San Cleofás","San Cosme y San Damián","San Vicente de Paúl","San Wenceslao","Santos Arcángeles","San Jerónimo"],
  ["Sta. Teresa del Niño Jesús","Santos Ángeles Custodios","San Gerardo","San Francisco de Asís","San Plácido","San Bruno","Ntra. Sra. del Rosario","Sta. Brígida","San Dionisio","San Francisco de Borja","San Juan XXIII","Ntra. Sra. del Pilar","San Eduardo","San Calixto","Sta. Teresa de Ávila","Sta. Margarita M.ª Alacoque","San Ignacio de Antioquía","San Lucas","San Pedro de Alcántara","Sta. Irene","Sta. Úrsula","San Juan Pablo II","San Juan de Capistrano","San Antonio M.ª Claret","San Crispín","San Evaristo","San Florencio","San Judas Tadeo","San Narciso","San Alonso Rodríguez","San Wolfgang"],
  ["Todos los Santos","Fieles Difuntos","San Martín de Porres","San Carlos Borromeo","Sta. Isabel","San Leonardo","San Ernesto","San Godofredo","Dedicación de Letrán","San León Magno","San Martín de Tours","San Josafat","San Diego de Alcalá","San Serapio","San Alberto Magno","Sta. Margarita de Escocia","Sta. Isabel de Hungría","Dedicación de las Basílicas","Sta. Matilde","San Félix de Valois","Presentación de la Virgen","Sta. Cecilia","San Clemente","San Andrés Dung-Lac","Sta. Catalina de Alejandría","San Conrado","San Virgilio","San Santiago de la Marca","San Saturnino","San Andrés apóstol"],
  ["San Eloy","Sta. Bibiana","San Francisco Javier","San Juan Damasceno","San Sabas","San Nicolás","San Ambrosio","Inmaculada Concepción","San Juan Diego","Ntra. Sra. de Loreto","San Dámaso","Ntra. Sra. de Guadalupe","Sta. Lucía","San Juan de la Cruz","San Valeriano","Sta. Adelaida","San Lázaro","San Gaciano","San Urbano V","Santo Domingo de Silos","San Pedro Canisio","Sta. Francisca Cabrini","San Juan de Kety","Sta. Irma","Natividad del Señor","San Esteban","San Juan evangelista","Santos Inocentes","Santo Tomás Becket","San Sabino","San Silvestre"]
];

/** n-ésimo día de la semana (0=dom … 6=sáb) de un mes. Devuelve el número de día. */
function nthWeekday(year, month, weekday, n) {
  const first = new Date(year, month, 1).getDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
}

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher). */
function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

const cache = new Map();

/**
 * Eventos del año: { "mes-día": [{ name, type }] } con mes 0-11.
 * Los oficiales van primero para que sean los que se muestren.
 */
export function getYearEvents(year) {
  if (cache.has(year)) return cache.get(year);
  const ev = {};
  const add = (m, d, name, type) => {
    const k = `${m}-${d}`;
    (ev[k] = ev[k] || []).push({ name, type });
  };

  // ── Descanso oficial ──
  add(0, 1, "Año Nuevo", "official");
  add(1, nthWeekday(year, 1, 1, 1), "Día de la Constitución", "official");
  add(2, nthWeekday(year, 2, 1, 3), "Natalicio de Benito Juárez", "official");
  add(4, 1, "Día del Trabajo", "official");
  add(8, 16, "Independencia de México", "official");
  if (year >= 2024 && (year - 2024) % 6 === 0) add(9, 1, "Transmisión del Poder Ejecutivo", "official");
  add(10, nthWeekday(year, 10, 1, 3), "Día de la Revolución", "official");
  add(11, 25, "Navidad", "official");

  // ── Tradicionales / conmemorativas ──
  add(0, 6, "Día de Reyes", "traditional");
  add(1, 2, "Día de la Candelaria", "traditional");
  add(1, 5, "Aniv. de la Constitución", "traditional");
  add(1, 14, "Amor y Amistad", "traditional");
  add(1, 24, "Día de la Bandera", "traditional");
  add(2, 8, "Día de la Mujer", "traditional");
  add(2, 21, "Natalicio de Juárez", "traditional");
  add(3, 30, "Día del Niño", "traditional");
  add(4, 5, "Batalla de Puebla", "traditional");
  add(4, 10, "Día de las Madres", "traditional");
  add(4, 15, "Día del Maestro", "traditional");
  add(5, nthWeekday(year, 5, 0, 3), "Día del Padre", "traditional");
  add(8, 15, "Grito de Independencia", "traditional");
  add(9, 12, "Día de la Raza", "traditional");
  add(10, 1, "Todos los Santos", "traditional");
  add(10, 2, "Día de Muertos", "traditional");
  add(10, 20, "Aniv. de la Revolución", "traditional");
  add(11, 12, "Virgen de Guadalupe", "traditional");
  add(11, 24, "Nochebuena", "traditional");
  add(11, 31, "Fin de Año", "traditional");

  // Semana Santa (cambia cada año)
  const easter = easterSunday(year);
  const rel = (days, name) => {
    const d = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + days);
    add(d.getMonth(), d.getDate(), name, "traditional");
  };
  rel(-46, "Miércoles de Ceniza");
  rel(-7, "Domingo de Ramos");
  rel(-3, "Jueves Santo");
  rel(-2, "Viernes Santo");
  rel(0, "Domingo de Resurrección");

  // Oficial primero
  Object.values(ev).forEach(list => list.sort((a, b) => (a.type === "official" ? 0 : 1) - (b.type === "official" ? 0 : 1)));
  cache.set(year, ev);
  return ev;
}

export function getSantoral(month, day) {
  return (SANTORAL[month] && SANTORAL[month][day - 1]) || "";
}

const MEXICAN_TIMEZONES = /^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)$/;

/**
 * ¿La ciudad que se está mostrando es de México? Solo entonces el calendario
 * muestra feriados, fechas tradicionales y santoral.
 * Orden: país guardado por el clima → zona horaria → México (valor por
 * defecto, porque las ciudades predefinidas son mexicanas).
 */
export function isMexico() {
  try {
    const code = localStorage.getItem("current_country");
    if (code) return code === "MX";
    const tz = localStorage.getItem("current_timezone");
    if (tz) return MEXICAN_TIMEZONES.test(tz);
  } catch { /* sin storage */ }
  return true;
}