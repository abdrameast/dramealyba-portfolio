/* =====================================================================
   Aly-Ba Dramé · Mouvement partagé (module ES)
   Jetons (EASE, DUR, reduced, isTouch, d) et primitives :
   - revealBlocks() / initMasks() / initSplits() : plus aucune apparition
     au défilement. Le contenu est visible d'emblée ; ces fonctions posent
     seulement l'état final (.is-revealed), lu par les styles et le smoke.
   - maskReveal() : révélation au clip-path, gardée pour l'arrivée sur une
     page projet (visuel héros, après la transition entre pages).

   Règles : toutes les durées passent par d() (quasi nulles en mouvement
   réduit) ; les états cachés n'existent que sous html.anim / html.pd-anim ;
   le texte reste dans le HTML ; chaque élément animé redevient neutre.
   ===================================================================== */

const win = typeof window === "undefined" ? null : window;
const matches = (query) => !!win && typeof win.matchMedia === "function" && win.matchMedia(query).matches;

export const EASE = Object.freeze({ out: "power3.out", inOut: "power3.inOut", dramatic: "power4.inOut" });
export const DUR = Object.freeze({ micro: 0.2, row: 0.4, hover: 0.6, reveal: 0.8, image: 1.2, page: 1.5 });

export const reduced = matches("(prefers-reduced-motion: reduce)");
export const isTouch = matches("(hover: none), (pointer: coarse)");

/** Durée en secondes, quasi nulle en mouvement réduit. */
export const d = (seconds) => (reduced ? 0.0001 : seconds);

/** GSAP et ScrollTrigger sont des scripts classiques (defer) : vrai s'ils sont chargés. */
export const hasGSAP = () => !!win && typeof win.gsap !== "undefined";
export const hasScrollTrigger = () => hasGSAP() && typeof win.ScrollTrigger !== "undefined";

/* ------------------------------------------------------------------ */
/*  Blocs [data-reveal] : visibles d'emblée                            */
/* ------------------------------------------------------------------ */
export function revealBlocks(elements) {
  elements.forEach((el) => el.classList.add("is-revealed"));
}

/* ------------------------------------------------------------------ */
/*  MaskReveal : [data-mask] > .mask__inner                            */
/* ------------------------------------------------------------------ */
const MASK_PRESETS = {
  // Défaut : 0,8 s power3.inOut, intérieur 1.3 → 1 sur 1,12 s.
  default: { duration: DUR.reveal, ease: EASE.inOut, scale: 1.3, scaleDuration: DUR.reveal * 1.4, angled: false },
  // Bord incliné (visuels héros) : --right-y démarre 0,08 s après --left-y.
  angled: { duration: DUR.reveal, ease: EASE.inOut, scale: 1.3, scaleDuration: DUR.reveal * 1.4, angled: true },
  // Image de carte : 1,2 s power3.out, image 1.2 → 1 sur 1,68 s, légendes décalées de 0,2 s.
  card: { duration: DUR.image, ease: EASE.out, scale: 1.2, scaleDuration: DUR.image * 1.4, angled: false }
};
const HOVER_MASKS = new Set(["row", "cross"]);

function neutralize(el, inner) {
  el.classList.add("is-revealed");
  el.style.removeProperty("--left-y");
  el.style.removeProperty("--right-y");
  if (inner && hasGSAP()) win.gsap.set(inner, { clearProps: "transform" });
}

/** Révèle un élément [data-mask] ; renvoie la timeline GSAP (ou null). */
export function maskReveal(el, { delay = 0, variant = el.dataset.mask || "default" } = {}) {
  const inner = el.querySelector(":scope > .mask__inner");
  if (!hasGSAP()) {
    neutralize(el, inner);
    return null;
  }
  const { gsap } = win;
  const preset = MASK_PRESETS[variant] || MASK_PRESETS.default;
  const captions = el.querySelectorAll("[data-mask-caption]");
  const tl = gsap.timeline({ delay: d(delay), onComplete: () => neutralize(el, inner) });
  tl.fromTo(el, { "--left-y": "100%" }, { "--left-y": "0%", duration: d(preset.duration), ease: preset.ease }, 0)
    .fromTo(el, { "--right-y": "100%" }, { "--right-y": "0%", duration: d(preset.duration), ease: preset.ease }, preset.angled ? d(0.08) : 0);
  if (inner) tl.fromTo(inner, { scale: preset.scale }, { scale: 1, duration: d(preset.scaleDuration), ease: EASE.out }, 0);
  if (captions.length) tl.fromTo(captions, { opacity: 0 }, { opacity: 1, duration: d(DUR.hover), ease: EASE.out }, d(0.2));
  return tl;
}

/** Masques des médias : visibles d'emblée (les variantes au survol restent animées). */
export function initMasks(elements) {
  elements.filter((el) => !HOVER_MASKS.has(el.dataset.mask))
    .forEach((el) => neutralize(el, el.querySelector(":scope > .mask__inner")));
}

/** Titres [data-split] : plus de montée ligne par ligne, le HTML reste tel quel. */
export function initSplits() {}
