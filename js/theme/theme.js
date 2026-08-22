// ======================================
// TEMAS
// ======================================

import { setItem } from "../core/storage.js";

export function changeTheme(themeName) {
  document.body.className = `theme-${themeName}`;
  setItem("userTheme", themeName);
}
