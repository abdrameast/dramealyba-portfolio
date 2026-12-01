/* =====================================================================
   Aly-Ba Dramé · Défilement fluide partagé (module ES)
   Une seule instance Lenis par page, synchronisée avec ScrollTrigger
   quand GSAP est présent. Aucune instance en mouvement réduit, ni si
   Lenis n'est pas chargé : le défilement natif reste alors intact.

   - Toucher : défilement natif (syncTouch: false, l'équivalent dans
     Lenis 1.0.42 de l'ancienne option smoothTouch: false).
   - Les zones [data-lenis-prevent] (#minitrack-app, #menu…) gardent
     leur défilement natif.
   - Plein écran MiniTrack : minitrack.js pose body.mt-locked ; Lenis
     s'arrête puis repart, sans modifier minitrack.js.
   ===================================================================== */
import { reduced, hasGSAP, hasScrollTrigger } from "./motion.js";

function createLenis() {
  if (reduced || typeof window.Lenis !== "function") return null;
  let instance;
  try {
    instance = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
  } catch (error) {
    console.warn("Défilement fluide désactivé :", error);
    return null;
  }

  if (hasScrollTrigger()) instance.on("scroll", window.ScrollTrigger.update);
  if (hasGSAP()) {
    window.gsap.ticker.add((time) => instance.raf(time * 1000));
    window.gsap.ticker.lagSmoothing(0);
  } else {
    const raf = (time) => {
      instance.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  // N'agit que sur le passage de body.mt-locked, pour ne jamais relancer
  // Lenis pendant qu'un autre composant (le menu) l'a arrêté.
  let locked = document.body.classList.contains("mt-locked");
  new MutationObserver(() => {
    const now = document.body.classList.contains("mt-locked");
    if (now === locked) return;
    locked = now;
    if (now) instance.stop();
    else instance.start();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  return instance;
}

export const lenis = createLenis();

/** Défile vers un élément ou une position, par Lenis s'il est actif. */
export function scrollToTarget(target, { offset = 0 } = {}) {
  const element = typeof target === "string" ? document.querySelector(target) : target;
  if (lenis) {
    lenis.scrollTo(element ?? target, { offset });
    return;
  }
  const behavior = reduced ? "auto" : "smooth";
  if (typeof target === "number") window.scrollTo({ top: target, behavior });
  else if (element) element.scrollIntoView({ behavior });
}
