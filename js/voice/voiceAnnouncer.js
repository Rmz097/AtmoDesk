// ======================================
// ANUNCIO DE VOZ (RENATA)
// ======================================

import { AppState } from "../core/state.js";
import { getItem, getJSON } from "../core/storage.js";
import { getLocalizedNow } from "../core/dateUtils.js";
import { CityManager } from "../weather/citySearch.js";
import { getWeatherData } from "../weather/weatherApi.js";
import { displayWeatherData } from "../weather/weatherRender.js";

export function getAvailableVoices() {
  return new Promise((resolve) => {
    let voices = speechSynthesis.getVoices();

    if (voices.length) {
      resolve(voices);
      return;
    }

    const onVoicesChanged = () => {
      voices = speechSynthesis.getVoices();
      resolve(voices);
      speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
    };

    speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);

    // fallback por si el evento no dispara
    setTimeout(() => {
      resolve(speechSynthesis.getVoices());
    }, 500);
  });
}

/**
 * Función principal de anuncio.
 * @param {boolean} forceUpdate - Si es true, refresca la API. Si es false, usa datos en pantalla.
 */
export async function announceWeather(forceUpdate = true) {
  // 1️⃣ PREVENCIÓN DE ANUNCIOS SIMULTÁNEOS
  const now = new Date();
  const currentSecondKey = now.getHours() + ":" + now.getMinutes() + ":" + now.getSeconds();

  if (AppState.voice.speakingNow) return;
  if (AppState.voice.lastAnnouncementSecond === currentSecondKey) return;

  AppState.voice.speakingNow = true;
  AppState.voice.lastAnnouncementSecond = currentSecondKey;

  const toggle = document.getElementById("voice-toggle");
  if (!toggle || !toggle.checked) {
    AppState.voice.speakingNow = false;
    return;
  }

  // 2. CONTROL DE CONSULTAS API
  if (forceUpdate && typeof getWeatherData === "function") {
    try {
      await getWeatherData(true);
    } catch (e) {
      console.error("Error API, usando cache:", e);

      const cached = getJSON("weather_cache_data");
      if (cached) {
        displayWeatherData(
          cached,
          getItem("userCity") || "0"
        );
      }
    }
  }

  // 3. OBTENCIÓN Y CORRECCIÓN DE CIUDAD (PARA TABLET)
  const cityId = getItem("userCity") || "0";
  const customData = getJSON("last_custom_city");

  let nombreCiudad = (cityId === "custom" && customData) ? customData.name : (CityManager.getCity(cityId)?.name || "la ciudad");

  // Parche para que la tablet diga "General" y "Nuevo León" correctamente
  const nombreParaVoz = nombreCiudad.replace("Gral.", "General").replace("N.L.", "Nuevo León");

  const savedTimezone = getItem("current_timezone");
  const ahora = getLocalizedNow(savedTimezone);

  const horas = ahora.getHours();
  const minutos = ahora.getMinutes();
  const temp = document.getElementById("current-temp")?.textContent.replace("°", "") || "--";
  const sensacion = document.getElementById("sensation-temp")?.textContent.replace("°", "") || "--";
  const aire = document.getElementById("aqi-status")?.textContent || "";

  // 4. LÓGICA DE SALUDOS DINÁMICOS
  let saludoInicio = "";
  let saludoFinal = "";

  if (horas === 7) {
    saludoInicio = "Buenos días. ";
  }
  if (horas === 21) {
    saludoFinal = ". Buenas noches";
  }

  const mensaje = `${saludoInicio}Son las ${horas} horas, con ${minutos} minutos. Actualmente en ${nombreParaVoz} la calidad del aire es ${aire}. La temperatura es de ${temp} grados, con sensación térmica de ${sensacion}.${saludoFinal}`;

  // 5. CONFIGURACIÓN DE VOZ
  const utterance = new SpeechSynthesisUtterance(mensaje);
  const voices = await getAvailableVoices();
  const renata = voices.find(v => v.name.includes("Renata"))
    || voices.find(v => v.name.includes("Sabina"))
    || voices.find(v => v.lang === "es-MX" && v.name.includes("female"))
    || voices.find(v => v.lang === "es-MX");

  if (renata) {
    utterance.voice = renata;

    // Antes se intentaba adivinar "¿es Android?" mirando el nombre de
    // la voz (si decía "google" o si no era una voz local). Eso está
    // mal: Chrome en LAPTOP también ofrece voces de Google por red, no
    // solo Android — por eso una laptop podía sonar lenta y otra no,
    // según qué voz hubiera elegido el navegador, sin relación real
    // con el dispositivo. Ahora se detecta el dispositivo de verdad.
    const isMobileOrTablet = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobileOrTablet) {
      // 📱 Celular / tablet → más lento (se sentía más natural ahí)
      utterance.rate = 0.5;
      utterance.pitch = 2;
    } else {
      // 💻 Laptop / PC (cualquier voz que haya elegido el navegador)
      utterance.rate = 1;
      utterance.pitch = 1.05;
    }
  }

  // volumen se queda igual
  utterance.volume = 1;

  // 6. LÓGICA DEL TIMBRE Y LIBERACIÓN DE BLOQUEO
  const bell = new Audio('audio/ding-dong.mp3');

  utterance.onend = () => {
    bell.play();
    AppState.voice.speakingNow = false;
    console.log("Voz finalizada. Bloqueo liberado.");
  };

  utterance.onerror = () => {
    AppState.voice.speakingNow = false;
  };

  // 7. EJECUCIÓN CON TIMBRE INICIAL
  bell.play().then(() => {
    setTimeout(() => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }, 500);
  }).catch(() => {
    // Fallback si el navegador bloquea el audio inicial
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}