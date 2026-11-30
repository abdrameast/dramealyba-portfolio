/* =====================================================================
   Aly-Ba Dramé — Mouvement partagé (module ES)
   Jetons (EASE, DUR, reduced, isTouch, d) et primitives d'animation :
   - revealBlocks() : montée des blocs [data-reveal] ;
   - maskReveal() / initMasks() : révélation au clip-path [data-mask] ;
   - splitLines() / textRise() / initSplits() : titres [data-split]
     montant ligne par ligne (découpeur maison, mots puis lignes).

   Règles : toutes les durées passent par d() (quasi nulles en mouvement
   réduit) ; les états cachés n'existent que sous html.anim (motion.css) ;
   le texte reste dans le HTML (le découpage est défait à la fin) ; chaque
   élément animé redevient neutre (ni clip-path ni transform résiduels).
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
/*  Montée des blocs [data-reveal]                                     */
/*  y 90 → 0, opacité 0 → 1, 0,8 s power3.out, décalage 0,2 s entre    */
/*  blocs qui entrent ensemble, déclenchement « top+=100px bottom ».   */
/*  Opacité plutôt qu'autoAlpha : un bloc pas encore révélé reste      */
/*  atteignable au clavier (le focus le fait défiler, donc révéler).   */
/*  left / right : décalage horizontal sur écran large uniquement.     */
/* ------------------------------------------------------------------ */
export function revealBlocks(elements) {
  if (!elements.length || !hasScrollTrigger()) return;
  const { gsap, ScrollTrigger } = win;
  const wide = matches("(min-width: 1024px)");
  const from = (el) => {
    const variant = el.dataset.reveal;
    if (variant === "scale") return { scale: 0.94 };
    if (wide && variant === "left") return { x: -40 };
    if (wide && variant === "right") return { x: 40 };
    return { y: 90 };
  };
  const done = (els) => els.forEach((el) => {
    el.classList.add("is-revealed");
    // Transform neutralisé, sauf si un effet lié au défilement l'utilise encore.
    const scrubbed = gsap.getTweensOf(el).some((tween) => tween.scrollTrigger);
    gsap.set(el, { clearProps: scrubbed ? "opacity" : "opacity,transform" });
  });
  elements.forEach((el) => gsap.set(el, { opacity: 0, x: 0, y: 0, scale: 1, ...from(el) }));
  ScrollTrigger.batch(elements, {
    start: "top+=100px bottom",
    once: true,
    onEnter: (batch) => {
      // Saut d'ancre ou défilement rapide : les blocs déjà dépassés s'affichent
      // aussitôt, et le décalage entre blocs visibles est plafonné (0,6 s au
      // total) pour que le dernier n'attende jamais des secondes.
      const passed = batch.filter((el) => el.getBoundingClientRect().bottom < 0);
      const visible = batch.filter((el) => !passed.includes(el));
      if (passed.length) {
        gsap.set(passed, { opacity: 1, x: 0, y: 0, scale: 1, overwrite: "auto" });
        done(passed);
      }
      if (!visible.length) return;
      // overwrite "auto" : n'interrompt pas un autre effet sur d'autres propriétés
      // (parallaxe yPercent des titres de section, par exemple).
      gsap.to(visible, {
        opacity: 1, x: 0, y: 0, scale: 1,
        duration: d(DUR.reveal), ease: EASE.out, overwrite: "auto",
        stagger: d(Math.min(0.2, 0.6 / Math.max(1, visible.length - 1))),
        onComplete: () => done(visible)
      });
    }
  });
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

/** Déclenche une fois chaque masque à l'entrée dans l'écran (hors variantes au survol). */
export function initMasks(elements) {
  const targets = elements.filter((el) => !HOVER_MASKS.has(el.dataset.mask));
  if (!targets.length) return;
  if (!hasScrollTrigger()) {
    targets.forEach((el) => neutralize(el, el.querySelector(":scope > .mask__inner")));
    return;
  }
  targets.forEach((el) => {
    win.ScrollTrigger.create({ trigger: el, start: "top 85%", once: true, onEnter: () => maskReveal(el) });
  });
}

/* ------------------------------------------------------------------ */
/*  Découpeur maison : mots, puis lignes                               */
/*  Les éléments en ligne (<em>, <strong>…) sont conservés autour de   */
/*  chaque mot ; <br> force une ligne. Les lignes sont aria-hidden et  */
/*  une copie du texte (.split-sr) reste lue par les lecteurs d'écran. */
/* ------------------------------------------------------------------ */
const originals = new WeakMap();

function collectTokens(node, wrappers, tokens) {
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      for (const part of child.textContent.split(/(\s+)/)) {
        if (!part) continue;
        tokens.push(/^\s+$/.test(part) ? { type: "space" } : { type: "word", text: part, wrappers });
      }
    } else if (child.nodeType === 1) {
      if (child.tagName === "BR") tokens.push({ type: "br" });
      else collectTokens(child, [...wrappers, child], tokens);
    }
  }
  return tokens;
}

/** Découpe el en lignes ; renvoie { lines, revert }. */
export function splitLines(el) {
  if (!originals.has(el)) originals.set(el, el.innerHTML);
  const original = originals.get(el);
  const text = el.textContent.replace(/\s+/g, " ").trim();
  const tokens = collectTokens(el, [], []);

  // 1. Mots isolés dans des span, pour mesurer leur ligne.
  el.textContent = "";
  for (const token of tokens) {
    if (token.type === "word") {
      const word = document.createElement("span");
      word.className = "split-word";
      word.textContent = token.text;
      let node = word;
      for (const wrapper of [...token.wrappers].reverse()) {
        const clone = wrapper.cloneNode(false);
        clone.removeAttribute("id");
        clone.appendChild(node);
        node = clone;
      }
      token.word = word;
      token.node = node;
    } else {
      token.node = token.type === "br" ? document.createElement("br") : document.createTextNode(" ");
    }
    el.appendChild(token.node);
  }

  // 2. Regroupement par ligne (position verticale des mots).
  const groups = [];
  let current = null;
  let lastTop = null;
  for (const token of tokens) {
    if (token.type === "br") { current = null; lastTop = null; continue; }
    if (token.type === "word") {
      const top = Math.round(token.word.getBoundingClientRect().top);
      if (current === null || lastTop === null || Math.abs(top - lastTop) > 2) {
        current = [];
        groups.push(current);
        lastTop = top;
      }
    }
    if (current) current.push(token);
  }

  // 3. Reconstruction : une ligne = .split-line > .split-line__inner.
  el.textContent = "";
  const sr = document.createElement("span");
  sr.className = "split-sr";
  sr.textContent = text;
  el.appendChild(sr);
  const lines = groups.map((group) => {
    while (group.length && group[group.length - 1].type === "space") group.pop();
    while (group.length && group[0].type === "space") group.shift();
    const line = document.createElement("span");
    line.className = "split-line";
    line.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.className = "split-line__inner";
    group.forEach((token) => inner.appendChild(token.node));
    line.appendChild(inner);
    el.appendChild(line);
    return inner;
  });

  return {
    lines,
    revert() { el.innerHTML = original; }
  };
}

/* ------------------------------------------------------------------ */
/*  Montée des titres : lignes yPercent 100 → 0, décalage 0,08 s       */
/* ------------------------------------------------------------------ */
export function textRise(el, { delay = 0 } = {}) {
  if (!hasScrollTrigger()) return;
  const { gsap, ScrollTrigger } = win;
  let split = splitLines(el);
  gsap.set(split.lines, { yPercent: 100 });
  let played = false;
  let width = el.clientWidth;

  // Avant l'animation, un changement de largeur redécoupe les lignes.
  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(() => {
    if (played || el.clientWidth === width) return;
    width = el.clientWidth;
    split.revert();
    split = splitLines(el);
    gsap.set(split.lines, { yPercent: 100 });
  }) : null;
  resize?.observe(el);

  ScrollTrigger.create({
    trigger: el,
    start: "top 88%",
    once: true,
    onEnter: () => {
      played = true;
      resize?.disconnect();
      gsap.to(split.lines, {
        yPercent: 0, duration: d(DUR.reveal), ease: EASE.out, stagger: d(0.08), delay: d(delay),
        onComplete: () => split.revert()
      });
    }
  });
}

/** Découpe et anime les titres une fois les polices chargées (lignes justes). */
export async function initSplits(elements) {
  if (!elements.length || !hasScrollTrigger()) return;
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1500))]);
  }
  elements.forEach((el) => textRise(el));
  win.ScrollTrigger.refresh();
}
