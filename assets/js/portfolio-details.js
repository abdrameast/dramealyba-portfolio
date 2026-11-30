/* =====================================================================
   Aly-Ba Dramé — Project detail pages (module ES, sans GSAP)
   Reveals · windowed gallery · nav state · scroll progress · scroll-top
   Défilement fluide : instance Lenis partagée (core/lenis.js).
   ===================================================================== */
import { reduced } from "./core/motion.js";
import { lenis } from "./core/lenis.js";
// Habillage commun : nav, horloge, thème, menu overlay (#burger, #menu) et curseur.
import "./core/nav.js";
import "./core/cursor.js";

(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* Year ----------------------------------------------------------- */
  const y = $("#year");
  if (y) y.textContent = new Date().getFullYear();

  /* Scroll progress + scroll-top (état .scrolled de la nav : core/nav.js) */
  const progress = $(".scroll-progress");
  const toTop = $("#scroll-top");

  function onScroll() {
    const sy = window.scrollY || document.documentElement.scrollTop;
    if (toTop) toTop.classList.toggle("show", sy > 600);
    if (progress) {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = "scaleX(" + (docH > 0 ? sy / docH : 0) + ")";
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener("click", (e) => {
      e.preventDefault();
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    });
  }

  /* Scroll reveals ------------------------------------------------- */
  const revealEls = $$("[data-reveal]");
  if (revealEls.length && "IntersectionObserver" in window && !reduced) {
    document.documentElement.classList.add("pd-anim");
    const pending = new Set(revealEls);
    const reveal = (el) => {
      el.classList.add("in");
      pending.delete(el);
      io.unobserve(el);
    };
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) reveal(en.target); }),
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    // Saut (ancre, retour en haut, touche Fin, défilement très rapide) : un bloc
    // passé au-dessus de l'écran sans l'avoir croisé n'est jamais signalé par
    // l'observateur ; il est révélé dès qu'il est dépassé.
    window.addEventListener("scroll", () => {
      pending.forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight * 0.92) reveal(el); });
    }, { passive: true });
    revealEls.forEach((el) => io.observe(el));
  }

  /* Windowed gallery ----------------------------------------------- */
  const gallery = $("[data-gallery]");
  if (gallery) {
    const slides = $$(".pd-window__body img", gallery);
    const thumbs = $$(".pd-thumb", gallery);
    const title = $(".pd-window__title", gallery);
    let idx = 0;
    let timer = null;

    function show(i) {
      idx = (i + slides.length) % slides.length;
      slides.forEach((s, n) => s.classList.toggle("active", n === idx));
      thumbs.forEach((t, n) => t.classList.toggle("active", n === idx));
      const active = thumbs[idx];
      if (title && active) title.textContent = active.dataset.title || title.textContent;
    }

    thumbs.forEach((t, i) =>
      t.addEventListener("click", () => {
        show(i);
        restart();
      })
    );

    function restart() {
      if (reduced || slides.length < 2) return;
      clearInterval(timer);
      timer = setInterval(() => show(idx + 1), 6000);
    }

    show(0);
    restart();
    gallery.addEventListener("mouseenter", () => clearInterval(timer));
    gallery.addEventListener("mouseleave", restart);
  }
})();
