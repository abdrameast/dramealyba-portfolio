/* =====================================================================
   Aly-Ba Dramé · Verre liquide de la nav (liquidGL 3.0.0, WebGPU/WebGL)
   La pilule de la nav (.nav.scrolled) réfracte la page dessous au lieu
   d'un simple flou CSS. La lentille est posée sur un calque décoratif
   vide (.nav__glass, aria-hidden) : liquidGL rend sa cible invisible et
   inerte, le contenu réel de la nav reste donc au-dessus, cliquable.
   - Desktop à pointeur fin, 1024 px et plus, WebGL matériel : sur téléphone
     ou en rendu logiciel, le verre CSS reste (coût trop élevé).
   - Sans reflets animés : liquidGL ne redessine qu'au défilement ou au
     redimensionnement, pas à chaque image.
   - Chargé après la page (et l'intro), à la première interaction, au repos
     du navigateur.
   - CSP : liquidGL crée un worker depuis une URL blob:, que script-src
     'self' refuse. Ce worker ne sert qu'aux éléments « dynamiques »,
     inutilisés ici : Worker est masqué le temps de l'initialisation.
   - L'instantané de la page est refait au changement de thème et quand
     le défilement s'arrête (révélations jouées entre-temps).
   - Pas de syncWith : il appellerait Lenis une seconde fois par image.
   Sans WebGL ou en cas d'échec : le verre CSS reste.
   ===================================================================== */
import { onThemeChange } from "./theme.js";

const root = document.documentElement;
const layer = document.querySelector("#nav .nav__glass");
const wanted = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");

// Teinte du verre par thème (même idée que le verre CSS) : gris clair sur le noir,
// blanc laiteux sur le papier. La pilule reste visible sur un fond uni.
const TINT = { dark: "rgba(185, 185, 185, 0.2)", light: "rgba(255, 255, 255, 0.45)" };

// WebGL rendu par le processeur (SwiftShader, llvmpipe…) : le verre CSS reste plus fluide.
function hardwareGL() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

function loadLibrary() {
  if (window.liquidGL) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("../../vendor/liquidgl-3.0.0/liquidGL.js", import.meta.url).href;
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

// Première interaction (souris, molette, clavier, toucher) : le verre ne sert qu'une
// fois la pilule apparue, au défilement ; une page simplement ouverte n'en paie pas le coût.
const firstInteraction = () => new Promise((resolve) => {
  const events = ["pointermove", "wheel", "keydown", "touchstart", "scroll"];
  const go = () => { events.forEach((type) => window.removeEventListener(type, go)); resolve(); };
  events.forEach((type) => window.addEventListener(type, go, { passive: true }));
});

async function start(waitFor) {
  await waitFor;
  await new Promise((resolve) => (document.readyState === "complete" ? resolve() : window.addEventListener("load", resolve, { once: true })));
  await firstInteraction();
  await new Promise((resolve) => ("requestIdleCallback" in window ? requestIdleCallback(resolve, { timeout: 1500 }) : setTimeout(resolve, 300)));
  if (!hardwareGL()) return;
  await loadLibrary();
  // L'instantané ne garde que la page : les éléments fixes de l'interface (la nav
  // elle-même, la barre de progression, le curseur…) seraient réfractés en doublons.
  for (const el of document.querySelectorAll("#nav, #menu, .scroll-progress, .cursor, #scroll-top, .skip-link, .intro")) {
    el.setAttribute("data-liquid-ignore", "");
  }
  const theme = () => (root.classList.contains("light") ? "light" : "dark");
  const NativeWorker = window.Worker;
  let lens;
  try {
    window.Worker = undefined;
    lens = window.liquidGL({
      target: "#nav .nav__glass",
      snapshot: "body",
      resolution: 1.5,
      // Bord net et réfractant, centre dépoli : le nom et les boutons restent lisibles
      // au-dessus du texte de la page.
      refraction: 0.03,
      bevelDepth: 0.12,
      bevelWidth: 0.14,
      frost: 6,
      specular: false,                                   // reflets animés : rendu à chaque image, même immobile
      shadow: false,
      reveal: "fade",
      tint: TINT[theme()]
    });
  } finally {
    window.Worker = NativeWorker;
  }
  if (!lens || Array.isArray(lens) || !lens.renderer) return;   // repli CSS de liquidGL, ou cible absente
  root.classList.add("liquid-glass");
  const renderer = lens.renderer;
  const recapture = () => renderer.captureSnapshot?.();
  onThemeChange((next) => { lens.setTint?.(TINT[next]); recapture(); });
  let idle = 0;
  window.addEventListener("scroll", () => { clearTimeout(idle); idle = setTimeout(recapture, 700); }, { passive: true });
}

/** Lance le verre liquide (une seule fois) ; waitFor : promesse à attendre (fin de l'intro). */
export function initGlass(waitFor = Promise.resolve()) {
  if (!layer || !wanted.matches || initGlass.started) return;
  initGlass.started = true;
  start(waitFor).catch((error) => console.warn("liquidGL désactivé :", error));
}
