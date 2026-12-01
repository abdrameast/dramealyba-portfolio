/* =====================================================================
   Aly-Ba Dramé — Curseur à états (module ES)
   Reprend .cursor (point) et .cursor--ring (anneau, interpolation 0.18).
   États (data-state sur les deux éléments) :
   - DEFAULT ;
   - FOCUS : liens, boutons, cartes ([data-cursor]) ;
   - TEXT : libellé court porté par [data-cursor-text] (« Voir », « Ouvrir »…) ;
   - VIDEO : [data-cursor="video"] (icône lecture givrée) ;
   - DRAG : [data-cursor="drag"] ;
   - HIDDEN : au-dessus de #minitrack-app (curseur natif seul, la démo doit
     rester précise), dans les champs de saisie, pendant le plein écran de
     la démo, ou quand la souris quitte la fenêtre.
   Absent au toucher et en mouvement réduit. Il ne remplace jamais le
   focus clavier (curseur natif conservé, pointer-events: none).
   ===================================================================== */
import { isTouch, reduced } from "./motion.js";

const dot = document.querySelector(".cursor:not(.cursor--ring)");
const ring = document.querySelector(".cursor--ring");

function stateFor(target) {
  if (!(target instanceof Element)) return "HIDDEN";
  if (document.body.classList.contains("mt-locked") || target.closest("#minitrack-app")) return "HIDDEN";
  if (target.closest("input, textarea, select, [contenteditable='true']")) return "HIDDEN";
  const labelled = target.closest("[data-cursor-text]");
  if (labelled) return "TEXT";
  const special = target.closest('[data-cursor="video"], [data-cursor="drag"]');
  if (special) return special.dataset.cursor.toUpperCase();
  if (target.closest("a[href], button, [role='button'], label, summary, [data-cursor]")) return "FOCUS";
  return "DEFAULT";
}

if (dot && ring && !isTouch && !reduced) {
  const root = document.documentElement;
  const label = document.createElement("span");
  label.className = "cursor__label";
  ring.appendChild(label);

  let mouseX = 0;
  let mouseY = 0;
  let ringX = 0;
  let ringY = 0;
  let started = false;

  const setState = (state, text = "") => {
    dot.dataset.state = state;
    ring.dataset.state = state;
    label.textContent = text;
  };
  setState("DEFAULT");

  window.addEventListener("pointermove", (event) => {
    if (event.pointerType && event.pointerType !== "mouse") return;
    mouseX = event.clientX;
    mouseY = event.clientY;
    if (!started) {
      // Apparition au premier mouvement : plus d'anneau figé dans le coin haut gauche.
      started = true;
      ringX = mouseX;
      ringY = mouseY;
      root.classList.add("has-cursor");
    }
    dot.style.translate = `${mouseX}px ${mouseY}px`;
  }, { passive: true });

  document.addEventListener("pointerover", (event) => {
    const state = stateFor(event.target);
    const text = state === "TEXT" ? event.target.closest("[data-cursor-text]").dataset.cursorText : "";
    setState(state, text);
  });
  document.documentElement.addEventListener("pointerleave", () => setState("HIDDEN"));

  // Position par la propriété translate, jamais par transform : l'anneau porte un
  // scale (0,4 au repos) et transform se compose sous lui, ce qui réduisait aussi
  // le déplacement (anneau à 40 % des coordonnées de la souris).
  const loop = () => {
    ringX += (mouseX - ringX) * 0.18;
    ringY += (mouseY - ringY) * 0.18;
    ring.style.translate = `${ringX}px ${ringY}px`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
