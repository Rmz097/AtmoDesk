// ======================================
// TRADUCCIÓN DE CÓDIGOS DE CLIMA (Open-Meteo)
// ======================================

export function getWeatherDescription(code, is_day) {
  const weatherCodes = {
    // DESPEJADO Y NUBES
    0: { desc: "Cielo despejado", icon: is_day ? "☀️" : "🌙" },
    1: { desc: "Principalmente despejado", icon: is_day ? "🌤️" : "🌙" },
    2: { desc: "Parcialmente nublado", icon: is_day ? "⛅" : "☁️" },
    3: { desc: "Nublado", icon: "☁️" },

    // NIEBLA
    45: { desc: "Niebla", icon: "🌫️" },
    48: { desc: "Niebla con escarcha", icon: "🌫️❄️" },

    // LLOVIZNA (DRIZZLE)
    51: { desc: "Llovizna ligera", icon: "🌦️" },
    53: { desc: "Llovizna moderada", icon: "🌦️" },
    55: { desc: "Llovizna densa", icon: "🌧️" },
    56: { desc: "Llovizna gélida ligera", icon: "❄️" },
    57: { desc: "Llovizna gélida densa", icon: "❄️" },

    // LLUVIA (RAIN)
    61: { desc: "Lluvia ligera", icon: "💧" },
    63: { desc: "Lluvia moderada", icon: "🌧️" },
    65: { desc: "Lluvia fuerte", icon: "🌧️" },
    66: { desc: "Lluvia gélida ligera", icon: "🧊" },
    67: { desc: "Lluvia gélida fuerte", icon: "🧊🌧️" },

    // NIEVE (SNOW)
    71: { desc: "Nevada ligera", icon: "❄️" },
    73: { desc: "Nevada moderada", icon: "❄️" },
    75: { desc: "Nevada fuerte", icon: "🌨️" },
    77: { desc: "Granos de nieve", icon: "🌨️" },

    // CHUBASCOS (SHOWERS)
    80: { desc: "Chubascos de lluvia ligeros", icon: "🌦️" },
    81: { desc: "Chubascos de lluvia moderados", icon: "🌦️" },
    82: { desc: "Chubascos de lluvia violentos", icon: "⛈️" },
    85: { desc: "Chubascos de nieve ligeros", icon: "🌨️" },
    86: { desc: "Chubascos de nieve fuertes", icon: "🌨️" },

    // TORMENTAS (THUNDERSTORM)
    95: { desc: "Tormenta eléctrica", icon: "⛈️" },
    96: { desc: "Tormenta con granizo ligero", icon: "⛈️🌨️" },
    99: { desc: "Tormenta con granizo fuerte", icon: "⛈️⚡" }
  };

  return weatherCodes[code] || { desc: "Condiciones desconocidas", icon: "❓" };
}