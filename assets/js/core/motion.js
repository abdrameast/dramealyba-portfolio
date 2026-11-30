/* =====================================================================
   Aly-Ba Dramé — Jetons de mouvement partagés (module ES)
   Toutes les durées GSAP passent par d() : en mouvement réduit, elles
   tombent à 0.0001 s et l'état final reste identique.
   Les primitives maskReveal() et textRise() s'ajoutent en phase 3.
   ===================================================================== */

const matches = (query) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;

export const EASE = Object.freeze({ out: "power3.out", inOut: "power3.inOut", dramatic: "power4.inOut" });
export const DUR = Object.freeze({ micro: 0.2, row: 0.4, hover: 0.6, reveal: 0.8, image: 1.2, page: 1.5 });

export const reduced = matches("(prefers-reduced-motion: reduce)");
export const isTouch = matches("(hover: none), (pointer: coarse)");

/** Durée en secondes, quasi nulle en mouvement réduit. */
export const d = (seconds) => (reduced ? 0.0001 : seconds);

/** GSAP et ScrollTrigger sont des scripts classiques (defer) : vrai s'ils sont chargés. */
export const hasGSAP = () => typeof window.gsap !== "undefined";
export const hasScrollTrigger = () => hasGSAP() && typeof window.ScrollTrigger !== "undefined";
