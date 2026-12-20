/**
 * Inicializador del control de voz con monitoreo de tiempo real.
 */

import { AppState } from "../core/state.js";
import { getItem, setItem } from "../core/storage.js";
import { getLocalizedNow } from "../core/dateUtils.js";
import { announceWeather } from "./voiceAnnouncer.js";

export function initVoiceControl() {
  const voiceToggle = document.getElementById("voice-toggle");

  if (voiceToggle) {
    // Cargar estado persistente
    const savedStatus = getItem("voice_announcement_enabled") === "true";
    voiceToggle.checked = savedStatus;

    voiceToggle.addEventListener("change", (e) => {
      const isChecked = e.target.checked;
      setItem("voice_announcement_enabled", isChecked);

      if (isChecked) {
        window.speechSynthesis.getVoices();
        // Al activar MANUALMENTE: NO actualiza la API (ahorro de datos)
        setTimeout(() => announceWeather(false), 100);
      } else {
        window.speechSynthesis.cancel();
      }
    });
  }

  // RELOJ DE MONITOREO (REVISA CADA SEGUNDO)
  setInterval(() => {
    const savedTimezone = getItem("current_timezone");
    const ahora = getLocalizedNow(savedTimezone);

    const h = ahora.getHours();
    const m = ahora.getMinutes();
    const s = ahora.getSeconds();
    const key = `${h}:${m}`;

    // A. AUTO-ACTIVACIÓN Y ANUNCIO DE LAS 07:00:00 (Fuerza API)
    if (h === 7 && m === 0 && AppState.voice.lastHourlyAnnouncement !== "7:0") {
      AppState.voice.lastHourlyAnnouncement = "7:0";

      // Auto-activación: la voz se apaga sola a las 21:01, así que cada
      // mañana a las 7:00 se vuelve a encender antes de anunciar.
      if (voiceToggle && !voiceToggle.checked) {
        voiceToggle.checked = true;
        setItem("voice_announcement_enabled", "true");
      }

      announceWeather(true);
    }
    // B. ANUNCIO DE CADA HORA EN PUNTO (Fuerza API)
    else if (m === 0 && s === 0 && AppState.voice.lastHourlyAnnouncement !== key) {
      AppState.voice.lastHourlyAnnouncement = key;
      announceWeather(false);
    }
    // C. AUTO-DESACTIVACIÓN A LAS 21:01:00
    else if (h === 21 && m === 1 && s === 0) {
      if (voiceToggle && voiceToggle.checked) {
        voiceToggle.checked = false;
        setItem("voice_announcement_enabled", "false");
        window.speechSynthesis.cancel();
      }
    }
  }, 1000);

  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => {
    speechSynthesis.getVoices();
  };
}