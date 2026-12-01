/* =====================================================================
   Aly-Ba Dramé · Portfolio interactions (module ES)
   Vanilla JS + GSAP/ScrollTrigger + Lenis (all optional / guarded).
   GSAP, ScrollTrigger et Lenis sont des scripts classiques en defer,
   exécutés avant ce module ; l'instance Lenis est partagée (core/lenis.js).
   ===================================================================== */
import { reduced, isTouch, revealBlocks, initMasks, initSplits } from "./core/motion.js";
import { lenis } from "./core/lenis.js";
// Habillage commun : nav, horloge, thème, menu overlay (#burger, #menu) et curseur.
import { closeMenu } from "./core/nav.js";
import "./core/cursor.js";
// Transitions vers les pages projets (View Transitions, ou repli animé).
import "./core/transition.js";
// Intro du premier chargement : l'entrée du hero attend sa fin.
import { introDone } from "./core/intro.js";
// Verre liquide de la nav (desktop) : après l'intro, au repos du navigateur.
import { initGlass } from "./core/glass.js";
initGlass(introDone);

(function () {
  "use strict";

  const hasGSAP = typeof window.gsap !== "undefined";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  // JS actif : les composants qui n'ont de sens qu'avec JS (onglets) s'affichent.
  document.documentElement.classList.add("js");

  /* ------------------------------------------------------------ */
  /*  Year                                                         */
  /* ------------------------------------------------------------ */
  const yearEl = $("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ------------------------------------------------------------ */
  /*  Smooth scroll : instance Lenis partagée (core/lenis.js),     */
  /*  déjà synchronisée avec ScrollTrigger. null en mouvement réduit. */
  /* ------------------------------------------------------------ */
  function scrollToTarget(target) {
    const el = typeof target === "string" ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -10 });
    else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  // Intercept in-page anchor links
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2) return;
      const el = $(id);
      if (!el) return;
      e.preventDefault();
      closeMenu({ restoreFocus: false });
      scrollToTarget(el);
    });
  });

  /* ------------------------------------------------------------ */
  /*  Lien actif (menu) + barre de progression + retour en haut    */
  /*  (l'état .scrolled de la nav est géré par core/nav.js)        */
  /* ------------------------------------------------------------ */
  const progressBar = $(".scroll-progress");
  const scrollTopBtn = $("#scroll-top");
  const sections = $$("main section[id]");
  const navLinks = $$("#menu .menu__links a");

  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop;
    if (scrollTopBtn) scrollTopBtn.classList.toggle("show", y > 600);

    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docH > 0 ? y / docH : 0;
    if (progressBar) progressBar.style.transform = "scaleX(" + ratio + ")";

    // active link via scroll position
    let current = "";
    sections.forEach((s) => {
      if (y >= s.offsetTop - 140) current = s.id;
    });
    navLinks.forEach((l) => {
      const active = l.getAttribute("href") === "#" + current;
      l.classList.toggle("active", active);
      if (active) l.setAttribute("aria-current", "location");
      else l.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ------------------------------------------------------------ */
  /*  Typed role effect                                            */
  /* ------------------------------------------------------------ */
  // Le premier libellé est écrit dans le HTML (lisible sans JS) ; en mouvement
  // réduit, il reste figé.
  const typed = $("#typed");
  if (typed && !reduced) {
    const words = [
      "Développeur full-stack",
      "Ingénieur logiciel en apprentissage",
      "Étudiant en Licence Informatique",
      "Créateur de solutions numériques",
    ];
    let wi = 0, ci = words[0].length, deleting = false;
    function type() {
      const word = words[wi];
      typed.textContent = word.slice(0, ci);
      if (!deleting && ci < word.length) {
        ci++;
        setTimeout(type, 55 + Math.random() * 50);
      } else if (deleting && ci > 0) {
        ci--;
        setTimeout(type, 30);
      } else if (!deleting && ci === word.length) {
        deleting = true;
        setTimeout(type, 1700);
      } else {
        deleting = false;
        wi = (wi + 1) % words.length;
        setTimeout(type, 320);
      }
    }
    setTimeout(type, 1200);
  }

  /* ------------------------------------------------------------ */
  /*  Hero : au survol (ou au focus) d'une pilule, l'aperçu du     */
  /*  projet prend la scène. Desktop à pointeur fin uniquement.    */
  /* ------------------------------------------------------------ */
  const hero = $("#hero");
  const pills = $$(".hero__pill[data-preview]");
  const panels = $$("[data-preview-panel]");
  const fine = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
  if (hero && pills.length && panels.length) {
    const show = (pill) => {
      if (!fine.matches) return;
      hero.dataset.preview = pill.dataset.preview;
      panels.forEach((p) => p.classList.toggle("is-active", p.dataset.previewPanel === pill.dataset.preview));
      pills.forEach((p) => p.classList.toggle("is-active", p === pill));
    };
    const hide = () => {
      delete hero.dataset.preview;
      panels.forEach((p) => p.classList.remove("is-active"));
      pills.forEach((p) => p.classList.remove("is-active"));
    };
    pills.forEach((pill) => {
      pill.addEventListener("pointerenter", () => show(pill));
      pill.addEventListener("focus", () => show(pill));
    });
    const list = $(".hero__pills");
    list?.addEventListener("pointerleave", hide);
    list?.addEventListener("focusout", (e) => { if (!list.contains(e.relatedTarget)) hide(); });
    fine.addEventListener?.("change", hide);
  }

  /* ------------------------------------------------------------ */
  /*  Parcours tabs                                                */
  /* ------------------------------------------------------------ */
  // Motif ARIA des onglets : aria-selected, tabindex itinérant, flèches,
  // Début / Fin ; data-tab et data-timeline inchangés.
  const tabs = $$(".parcours__tab");
  const timelines = $$("[data-timeline]");
  function selectTab(tab, focus = false) {
    const target = tab.dataset.tab;
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    timelines.forEach((tl) => tl.classList.toggle("active", tl.dataset.timeline === target));
    if (focus) tab.focus();
    if (hasGSAP && window.ScrollTrigger) ScrollTrigger.refresh();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      selectTab(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  /* ------------------------------------------------------------ */
  /*  Project filters                                              */
  /* ------------------------------------------------------------ */
  const filters = $$(".proj__filter");
  const cards = $$(".proj-card");
  filters.forEach((f) => {
    f.addEventListener("click", () => {
      const val = f.dataset.filter;
      filters.forEach((x) => {
        x.classList.toggle("active", x === f);
        x.setAttribute("aria-pressed", String(x === f));
      });
      cards.forEach((card) => {
        const show = val === "all" || card.dataset.cat === val;
        card.classList.toggle("hide", !show);
      });
      if (hasGSAP && window.ScrollTrigger) ScrollTrigger.refresh();
    });
  });

  /* ------------------------------------------------------------ */
  /*  Scroll reveals + manifesto + skill bars (GSAP)              */
  /* ------------------------------------------------------------ */
  if (hasGSAP && window.ScrollTrigger && !reduced) {
    gsap.registerPlugin(ScrollTrigger);
    document.documentElement.classList.add("anim");

    // Primitives partagées (core/motion.js) : montée des blocs [data-reveal],
    // MaskReveal [data-mask], titres montant ligne par ligne [data-split].
    revealBlocks($$("[data-reveal]"));
    initMasks($$("[data-mask]"));
    initSplits($$("[data-split]"));

    // Entrée du hero (data-hero), une fois l'intro terminée (core/intro.js) :
    // juste après l'ouverture de la fenêtre, ou dès le chargement sans intro.
    const heroEls = $$("[data-hero]");
    if (heroEls.length) {
      gsap.set(heroEls, { opacity: 0, y: 30 });
      introDone.then((played) => gsap.to(heroEls, {
        opacity: 1, y: 0, duration: 1, ease: "power3.out",
        stagger: 0.12, delay: played ? 0.05 : 0.35,
      }));
    }

    // skill bars fill on scroll
    $$(".bar__fill").forEach((fill) => {
      ScrollTrigger.create({
        trigger: fill, start: "top 92%", once: true,
        onEnter: () => { fill.style.width = (fill.dataset.pct || 0) + "%"; },
      });
    });

    // section heading parallax (subtle)
    $$(".section-head__title").forEach((t) => {
      gsap.to(t, {
        yPercent: -8, ease: "none",
        scrollTrigger: { trigger: t, start: "top bottom", end: "bottom top", scrub: true },
      });
    });

    // manifesto word highlight (pinned)
    setupManifesto(true);
  } else {
    // No GSAP / reduced motion → fill bars immediately, plain manifesto
    $$(".bar__fill").forEach((f) => (f.style.width = (f.dataset.pct || 0) + "%"));
    setupManifesto(false);
  }

  function setupManifesto(animate) {
    const el = $("#manifesto-text");
    if (!el) return;
    // Split into word spans (preserve the .accent marker)
    const html = el.innerHTML;
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const words = [];
    tmp.childNodes.forEach((node) => {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach((t) => {
          if (t.trim()) words.push({ text: t, accent: false });
          else if (t.length) words.push({ space: true });
        });
      } else if (node.nodeType === 1) {
        words.push({ text: node.textContent, accent: node.classList.contains("accent") });
      }
    });
    el.innerHTML = "";
    const spans = [];
    words.forEach((w) => {
      if (w.space) { el.appendChild(document.createTextNode(" ")); return; }
      const s = document.createElement("span");
      s.className = "w" + (w.accent ? " accent" : "");
      s.textContent = w.text;
      el.appendChild(s);
      spans.push(s);
    });

    if (!animate) { spans.forEach((s) => s.classList.add("lit")); return; }

    ScrollTrigger.create({
      trigger: el,
      start: "top 75%",
      end: "bottom 55%",
      scrub: true,
      onUpdate: (self) => {
        const lit = Math.round(self.progress * spans.length);
        spans.forEach((s, i) => s.classList.toggle("lit", i < lit));
      },
    });
  }

  /* ------------------------------------------------------------ */
  /*  Magnetic buttons (subtle)                                    */
  /* ------------------------------------------------------------ */
  if (!isTouch && !reduced) {
    $$(".btn, .icon-btn").forEach((btn) => {
      btn.addEventListener("mousemove", (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = "translate(" + x * 0.25 + "px," + y * 0.35 + "px)";
      });
      btn.addEventListener("mouseleave", () => (btn.style.transform = ""));
    });
  }

  /* ------------------------------------------------------------ */
  /*  Contact form (Formspree, async)                              */
  /* ------------------------------------------------------------ */
  const form = $("#contact-form");
  if (form) {
    const loading = $(".form__msg.loading", form);
    const errorMsg = $(".form__msg.error", form);
    const successMsg = $(".form__msg.success", form);
    const submitBtn = $('button[type="submit"]', form);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      [loading, errorMsg, successMsg].forEach((m) => m && (m.style.display = "none"));
      if (loading) loading.style.display = "block";
      if (submitBtn) submitBtn.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" },
        });
        if (loading) loading.style.display = "none";
        if (res.ok) {
          if (successMsg) successMsg.style.display = "block";
          form.reset();
        } else {
          const data = await res.json().catch(() => ({}));
          if (errorMsg) {
            errorMsg.textContent = data.errors
              ? data.errors.map((x) => x.message).join(", ")
              : "Une erreur est survenue. Veuillez réessayer.";
            errorMsg.style.display = "block";
          }
        }
      } catch (err) {
        if (loading) loading.style.display = "none";
        if (errorMsg) {
          errorMsg.textContent = "Erreur de connexion. Vérifiez votre connexion internet.";
          errorMsg.style.display = "block";
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
})();
