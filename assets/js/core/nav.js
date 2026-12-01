/* =====================================================================
   Aly-Ba Dramé · Habillage commun : nav, horloge, thème, menu (module ES)
   Points d'accroche conservés : #nav (.scrolled), #burger, #menu (.open).

   - Nav : barre transparente en haut de page, pilule de verre au-delà de
     80 px (.scrolled) ; elle prend le thème de la section qu'elle survole
     (main > [data-theme], footer[data-theme]).
   - Horloge : heure de Paris (Europe/Paris), « PAR 18:46 ».
   - Bascule de thème : tous les boutons .nav__theme (nav et menu).
   - Lien d'évitement : focus posé sur <main id="contenu">.
   - Menu : panneau plein écran en thème inversé. Ouverture et fermeture
     par #burger, fermeture par Échap ou par un lien ; focus piégé puis
     rendu au bouton ; aria-expanded tenu à jour ; reste de la page inert ;
     défilement verrouillé (Lenis arrêté, html.menu-open).
   ===================================================================== */
import { lenis } from "./lenis.js";
import { getTheme, toggleTheme, onThemeChange } from "./theme.js";

const root = document.documentElement;
const nav = document.getElementById("nav");
const burger = document.getElementById("burger");
const menu = document.getElementById("menu");

let menuOpen = false;
// Thème de la section survolée : "light", "dark", ou "auto" (la section suit
// le thème global : sections déjà refondues).
let sectionTheme = nav?.classList.contains("dark") ? "dark" : "light";
const inverse = (theme) => (theme === "dark" ? "light" : "dark");
const readTheme = (section) => (["light", "dark"].includes(section.dataset.theme) ? section.dataset.theme : "auto");

function applyTheme(element, theme) {
  element.classList.toggle("dark", theme === "dark");
  element.classList.toggle("light", theme === "light");
}

/** Thème de la nav : celui du menu quand il est ouvert, sinon celui de la section survolée. */
function syncNavTheme() {
  if (!nav) return;
  if (menuOpen) applyTheme(nav, inverse(getTheme()));
  // Section qui suit le thème global : aucune classe, la nav hérite des jetons de
  // <html> (y compris prefers-color-scheme) : pas de flash au chargement.
  else if (sectionTheme === "auto") nav.classList.remove("dark", "light");
  else applyTheme(nav, sectionTheme);
}

/* ------------------------------------------------------------------ */
/*  Barre → pilule au défilement                                       */
/* ------------------------------------------------------------------ */
if (nav) {
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 80);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ------------------------------------------------------------------ */
/*  Thème de la section sous la nav (bande de quelques pixels)         */
/* ------------------------------------------------------------------ */
const themed = [...document.querySelectorAll("main > [data-theme], body > footer[data-theme]")];
// Premier calcul synchrone (l'observateur ne répond qu'à la frame suivante) :
// pas de flash du mauvais thème au chargement ni après un rechargement en milieu de page.
const under = themed.find((section) => {
  const rect = section.getBoundingClientRect();
  return rect.top <= 34 && rect.bottom > 34;
});
if (under) sectionTheme = readTheme(under);
syncNavTheme();
if (nav && themed.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) sectionTheme = readTheme(entry.target);
    }
    syncNavTheme();
  }, { rootMargin: "-30px 0px -95% 0px" });
  themed.forEach((section) => observer.observe(section));
}

/* ------------------------------------------------------------------ */
/*  Horloge de Paris                                                   */
/* ------------------------------------------------------------------ */
const clocks = [...document.querySelectorAll("[data-clock]")];
if (clocks.length) {
  const format = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const tick = () => clocks.forEach((clock) => { clock.textContent = "PAR " + format.format(new Date()); });
  tick();
  window.setTimeout(() => {
    tick();
    window.setInterval(tick, 60000);
  }, 60000 - (Date.now() % 60000));
}

/* ------------------------------------------------------------------ */
/*  Bascule de thème                                                   */
/* ------------------------------------------------------------------ */
const toggles = [...document.querySelectorAll(".nav__theme")];
toggles.forEach((button) => button.addEventListener("click", toggleTheme));
onThemeChange((theme) => {
  toggles.forEach((button) => button.setAttribute("aria-pressed", String(theme === "dark")));
  if (menu) applyTheme(menu, inverse(theme));
  syncNavTheme();
});

/* ------------------------------------------------------------------ */
/*  Menu overlay                                                       */
/* ------------------------------------------------------------------ */
const outside = () => [document.querySelector("main"), document.querySelector("body > footer"), document.getElementById("scroll-top")]
  .filter(Boolean);
const focusables = () => [burger, ...menu.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
  .filter((element) => element && element.getClientRects().length);

export function isMenuOpen() {
  return menuOpen;
}

export function openMenu() {
  if (!menu || !burger || menuOpen) return;
  menuOpen = true;
  menu.classList.add("open");
  root.classList.add("menu-open");
  burger.setAttribute("aria-expanded", "true");
  burger.setAttribute("aria-label", "Fermer le menu");
  outside().forEach((element) => { element.inert = true; });
  lenis?.stop();
  syncNavTheme();
  menu.querySelector(".menu__links a")?.focus({ preventScroll: true });
}

export function closeMenu({ restoreFocus = true } = {}) {
  if (!menu || !burger || !menuOpen) return;
  menuOpen = false;
  menu.classList.remove("open");
  root.classList.remove("menu-open");
  burger.setAttribute("aria-expanded", "false");
  burger.setAttribute("aria-label", "Ouvrir le menu");
  outside().forEach((element) => { element.inert = false; });
  if (!document.body.classList.contains("mt-locked")) lenis?.start();
  syncNavTheme();
  if (restoreFocus) burger.focus({ preventScroll: true });
}

if (menu && burger) {
  burger.addEventListener("click", () => (menuOpen ? closeMenu() : openMenu()));

  // Un lien du menu le ferme (l'ancre est ensuite suivie normalement).
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a[href]")) closeMenu({ restoreFocus: false });
  });

  document.addEventListener("keydown", (event) => {
    if (!menuOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== "Tab") return;
    // Piège à focus, cycle entièrement maîtrisé : bouton Fermer → éléments du
    // menu → bouton Fermer. Sans cela, Tab depuis le bouton partirait vers les
    // autres éléments de la nav (nom, contact), hors du menu.
    const items = focusables();
    if (!items.length) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement);
    const step = event.shiftKey ? -1 : 1;
    const next = index === -1 ? (event.shiftKey ? items.length - 1 : 0) : (index + step + items.length) % items.length;
    items[next].focus();
  });
}

/* Lien d'évitement (.skip-link → #contenu) : le défilement reste celui du lien
   (natif, ou Lenis sur l'accueil) ; le focus passe au contenu principal, pour
   que la tabulation suivante reparte de là. */
const skipLink = document.querySelector(".skip-link");
const content = document.getElementById("contenu");
if (skipLink && content) {
  skipLink.addEventListener("click", () => content.focus({ preventScroll: true }));
}
