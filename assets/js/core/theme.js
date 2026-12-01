/* =====================================================================
   Aly-Ba Dramé · Thème clair / sombre (module ES)
   Sombre par défaut, prefers-color-scheme comme valeur initiale, choix
   mémorisé (localStorage, dans un try/catch : navigation privée, quota).
   La classe .dark / .light posée sur <html> re-thème les jetons de
   tokens.css. Les sections encore au design d'origine ne les consomment
   pas : elles suivront le thème lors de leur refonte (phases 5 et 6).
   ===================================================================== */

const KEY = "theme";
const root = document.documentElement;
const listeners = new Set();

function stored() {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function initial() {
  const saved = stored();
  if (saved) return saved;
  const prefersLight = typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches;
  return prefersLight ? "light" : "dark";
}

export function getTheme() {
  return root.classList.contains("light") ? "light" : "dark";
}

// Couleur de l'interface du navigateur (barre d'adresse mobile) : suit le thème choisi.
const THEME_COLOR = { dark: "#000000", light: "#ffffff" };

export function setTheme(theme, { persist = true } = {}) {
  const next = theme === "light" ? "light" : "dark";
  root.classList.toggle("light", next === "light");
  root.classList.toggle("dark", next === "dark");
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", THEME_COLOR[next]));
  if (persist) {
    try { window.localStorage.setItem(KEY, next); } catch { /* choix non mémorisé */ }
  }
  listeners.forEach((listener) => listener(next));
}

export function toggleTheme() {
  setTheme(getTheme() === "dark" ? "light" : "dark");
}

/** Appelle listener(theme) à chaque changement, et tout de suite avec le thème courant. */
export function onThemeChange(listener) {
  listeners.add(listener);
  listener(getTheme());
  return () => listeners.delete(listener);
}

setTheme(initial(), { persist: false });
