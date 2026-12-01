/* =====================================================================
   Aly-Ba Dramé · Pages projets (module ES)
   Révélations · MaskReveal du visuel héros et des médias · titres en
   lignes · galerie fenêtrée · progression · retour en haut ·
   transitions entre pages.
   Défilement fluide : instance Lenis partagée (core/lenis.js). GSAP et
   ScrollTrigger (scripts classiques en defer) sont facultatifs : sans
   eux, tout reste visible.
   ===================================================================== */
import { reduced, hasGSAP, hasScrollTrigger, maskReveal, initSplits } from "./core/motion.js";
import { lenis } from "./core/lenis.js";
// Habillage commun : nav, horloge, thème, menu overlay (#burger, #menu) et curseur.
import "./core/nav.js";
import "./core/cursor.js";
import { arrival, landFallback, crossDocument } from "./core/transition.js";
// Verre liquide de la nav (desktop), au repos du navigateur.
import { initGlass } from "./core/glass.js";
initGlass();

(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const animate = "IntersectionObserver" in window && !reduced;

  /* Arrivée par une transition : le visuel héros (point d'arrivée) est
     affiché d'emblée, avant que les états cachés ne s'appliquent. --- */
  const came = arrival();
  const cover = $(".pd-cover");
  // Toute navigation interne avec View Transition anime déjà le visuel partagé
  // (les noms .vt-* correspondent quel que soit le lien cliqué) : pas de masque.
  let internal = false;
  try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { /* référent illisible */ }
  if (cover && (came || (crossDocument && internal) || !animate || !hasGSAP())) cover.classList.add("is-revealed");
  if (animate) root.classList.add("pd-anim");
  if (came && came.mode === "fallback") landFallback(cover);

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

  $$('#scroll-top, .site-footer__top-link').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    });
  });

  /* Scroll reveals ------------------------------------------------- */
  const revealEls = $$("[data-reveal]");
  if (revealEls.length && animate) {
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

  /* MaskReveal (visuel héros, médias) : une fois, à l'entrée dans l'écran */
  const masks = $$("[data-mask]").filter((el) => !["row", "cross"].includes(el.dataset.mask) && !el.classList.contains("is-revealed"));
  if (animate && hasGSAP()) {
    // On observe le parent : l'IntersectionObserver tient compte du clip-path de
    // la cible, et un élément masqué à 100 % ne serait jamais signalé.
    const targets = new Map(masks.map((el) => [el.parentElement || el, el]));
    const mio = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      mio.unobserve(en.target);
      maskReveal(targets.get(en.target));
    }), { threshold: 0.1 });
    targets.forEach((el, watched) => mio.observe(watched));
  } else {
    masks.forEach((el) => el.classList.add("is-revealed"));
  }

  /* Titres montant ligne par ligne (ScrollTrigger requis) ---------- */
  if (animate && hasScrollTrigger()) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    initSplits($$("[data-split]"));
  }

  /* MiniTrack chargé à l'approche de la démo -------------------------
     minitrack.js se monte dès son import ; il n'est plus chargé avec la
     page mais une hauteur d'écran avant que la démo n'arrive à l'écran
     (tout de suite avec l'ancre #minitrack). Son montage pesait près de la
     moitié du temps de blocage de la page sur mobile. Sa logique n'est pas
     touchée. ---------------------------------------------------------- */
  const demo = $("#minitrack-app");
  if (demo) {
    let requested = false;
    demo.classList.add("is-loading");
    const ready = () => { demo.classList.remove("is-loading"); demo.removeAttribute("aria-busy"); };
    const loadDemo = () => {
      if (requested) return;
      requested = true;
      import("./minitrack.js")
        .then(ready)
        .catch(() => { requested = false; ready(); });
    };
    if ("IntersectionObserver" in window) {
      const watch = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) { watch.disconnect(); loadDemo(); }
      }, { rootMargin: "100% 0px" });
      watch.observe(demo);
    } else {
      loadDemo();
    }
  }

  /* Façade « Lancer la démo » (MiniTrack, téléphones) --------------
     Sur petit écran, la démo en ligne est un îlot défilant dans une page
     défilante. La façade la remplace par un aperçu inerte dont le bouton
     déclenche le plein écran existant ([data-act="full"]) ; la logique de
     minitrack.js n'est pas touchée. Le mode en ligne reste sur tablette et
     desktop. --------------------------------------------------------- */
  const facade = $(".demo-facade");
  const app = $("#minitrack-app");
  if (facade && app) {
    const stage = facade.parentElement;
    const launchBtn = $(".demo-facade__btn", facade);
    const phone = window.matchMedia("(max-width: 767.98px), (pointer: coarse) and (max-height: 540px)");
    const fullBtn = () => app.querySelector('[data-act="full"]');
    const isFull = () => app.classList.contains("is-full");
    let active = false;

    const apply = (want) => {
      active = want;
      facade.hidden = !want;
      stage.classList.toggle("has-facade", want);
      app.inert = want;
    };
    const wanted = () => phone.matches && !!fullBtn();
    const sync = () => {
      if (isFull()) return; // réévalué à la sortie du plein écran
      if (wanted() !== active) apply(!active);
    };

    const launch = () => {
      const btn = fullBtn();
      if (!btn || isFull()) return;
      app.inert = false;
      btn.click();
      btn.focus({ preventScroll: true });
    };
    facade.addEventListener("click", launch);

    // Montage de MiniTrack (enfants de la racine) et entrée/sortie du plein
    // écran (classe .is-full posée par minitrack.js, bouton ou Échap).
    let wasFull = false;
    new MutationObserver(() => {
      const full = isFull();
      if (full) app.inert = false;
      if (wasFull && !full) {
        const el = document.activeElement;
        const focusLost = !el || el === document.body || app.contains(el);
        apply(wanted());
        if (active && focusLost) launchBtn.focus({ preventScroll: true });
      }
      wasFull = full;
      sync();
    }).observe(app, { childList: true, attributes: true, attributeFilter: ["class"] });

    phone.addEventListener("change", sync);
    sync();
  }

  /* Windowed gallery (une ou plusieurs par page) ------------------- */
  $$("[data-gallery]").forEach((gallery) => {
    const slides = $$(".pd-window__body img", gallery);
    const thumbs = $$(".pd-thumb", gallery);
    const title = $(".pd-window__title", gallery);
    let idx = 0;
    let timer = null;

    function show(i) {
      idx = (i + slides.length) % slides.length;
      slides.forEach((s, n) => s.classList.toggle("active", n === idx));
      thumbs.forEach((t, n) => {
        t.classList.toggle("active", n === idx);
        t.setAttribute("aria-pressed", String(n === idx));
      });
      const active = thumbs[idx];
      if (title && active) title.textContent = active.dataset.title || title.textContent;
    }

    function restart() {
      if (reduced || slides.length < 2) return;
      clearInterval(timer);
      timer = setInterval(() => show(idx + 1), 6000);
    }
    const pause = () => clearInterval(timer);

    thumbs.forEach((t, i) =>
      t.addEventListener("click", () => {
        show(i);
        restart();
      })
    );

    show(0);
    restart();
    // Pause au survol, au focus clavier et au toucher (A15).
    gallery.addEventListener("mouseenter", pause);
    gallery.addEventListener("mouseleave", restart);
    gallery.addEventListener("focusin", pause);
    gallery.addEventListener("focusout", (e) => { if (!gallery.contains(e.relatedTarget)) restart(); });
    gallery.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") pause(); }, { passive: true });
  });
})();
