/* =====================================================================
   Aly-Ba Dramé — Transitions entre pages (module ES)
   1. View Transitions cross-document (CSS : @view-transition, motion.css) :
      le navigateur anime le visuel partagé (.vt-<projet>) d'une page à
      l'autre. Ce module mémorise seulement l'arrivée, pour que la page
      projet n'anime pas une seconde fois son visuel héros.
   2. Repli (navigateurs sans support) : au clic sur un lien
      [data-transition], un calque fixe copie le visuel et s'étend au
      viewport (clip-path inset, 1,2 s power4.inOut), puis on navigue ; la
      page suivante démarre sur ce visuel plein écran et le pose à sa place.
   Toujours de vrais liens : clic molette, Ctrl / Cmd / Maj / Alt, target,
   partage et lecteurs d'écran fonctionnent. Rien en mouvement réduit.
   ===================================================================== */
import { reduced, hasGSAP, DUR, d } from "./motion.js";

const KEY = "aly-transition";
const SLUGS = {
  "portfolio-details.html": "askills",
  "portfolio-details-erp.html": "erp",
  "portfolio-details-borne.html": "borne",
  "portfolio-details-systrack.html": "systrack"
};
// Support des View Transitions entre documents (événement pagereveal).
export const crossDocument = "onpagereveal" in window;

const slugOf = (url) => SLUGS[new URL(url, location.href).pathname.split("/").pop()] || null;

function store(value) {
  try { sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { /* navigation privée : sans effet */ }
}
function take() {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Arrivée sur une page projet par une transition : { slug, mode } ou null. */
export function arrival() {
  const t = take();
  const here = slugOf(location.href);
  if (!t || !here || t.slug !== here || Date.now() - t.at > 10000) return null;
  return t;
}

function cloneLayer(source) {
  const layer = document.createElement("div");
  layer.className = "pt-layer";
  layer.setAttribute("aria-hidden", "true");
  const clone = source.cloneNode(true);
  clone.removeAttribute("data-mask");
  clone.className = clone.className.replace(/\bvt-\w+\b/g, "").trim();
  layer.appendChild(clone);
  document.body.appendChild(layer);
  return layer;
}
const insetOf = (rect) =>
  `inset(${rect.top}px ${window.innerWidth - rect.right}px ${window.innerHeight - rect.bottom}px ${rect.left}px round 16px)`;

/* Départ : liens [data-transition] (cartes projets, « Projet suivant ») */
document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[data-transition]");
  if (!link || event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self")) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin) return;
  const slug = slugOf(url);
  if (!slug || reduced) return;

  store({ slug, mode: crossDocument ? "vt" : "fallback", at: Date.now() });
  if (crossDocument || !hasGSAP()) return;            // navigation native (View Transition CSS)

  const source = link.querySelector(`.vt-${slug}`) || document.querySelector(`.vt-${slug}`);
  if (!source) return;
  event.preventDefault();
  const layer = cloneLayer(source);
  window.gsap.fromTo(layer, { clipPath: insetOf(source.getBoundingClientRect()) }, {
    clipPath: "inset(0px 0px 0px 0px round 0px)",
    duration: d(DUR.image),
    ease: "power4.inOut",
    onComplete: () => { window.location.href = link.href; }
  });
});

/** Repli, page d'arrivée : le visuel part du plein écran et se pose à sa place. */
export function landFallback(target) {
  if (!target || !hasGSAP() || reduced) return;
  const layer = cloneLayer(target);
  window.gsap.fromTo(layer, { clipPath: "inset(0px 0px 0px 0px round 0px)" }, {
    clipPath: insetOf(target.getBoundingClientRect()),
    duration: d(DUR.image),
    ease: "power4.inOut",
    delay: 0.1,
    onComplete: () => layer.remove()
  });
}

// Retour arrière (bfcache) : la page s'affiche dans son état final, sans calque.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) document.querySelectorAll(".pt-layer").forEach((layer) => layer.remove());
});
