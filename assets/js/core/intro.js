/* =====================================================================
   Aly-Ba Dramé · Intro du premier chargement (module ES)
   Fond inversé, fenêtre centrée sur le hero 3D, fragments de texte qui
   sautent entre les coins d'une grille invisible, puis la fenêtre s'ouvre
   en plein écran et devient le hero (1,8 s en tout).
   - La décision est prise avant le premier rendu par core/intro-gate.js
     (html.intro-play) ; sans elle, l'écran .intro reste en display: none
     (sans JS, en mouvement réduit, au toucher, déjà vue dans la session).
   - L'animation est en CSS (motion.css) : elle part dès la première image,
     même si les modules tardent, et se termine seule.
   - Ce module la rend passable (clic, touche, molette), retire l'écran à la
     fin et résout introDone : l'entrée du hero s'enchaîne alors.
   L'écran est décoratif (aria-hidden) : le contenu reste lisible dessous.
   ===================================================================== */
const root = document.documentElement;
const screen = document.querySelector(".intro");

let resolveDone;
/** Résolue à la fin de l'intro : true si elle a été jouée, false sinon. */
export const introDone = new Promise((resolve) => { resolveDone = resolve; });

if (!screen || !root.classList.contains("intro-play")) {
  root.classList.remove("intro-play");
  screen?.remove();
  resolveDone(false);
} else {
  let ended = false;

  const end = () => {
    if (ended) return;
    ended = true;
    window.removeEventListener("keydown", skip, true);
    window.removeEventListener("wheel", skip);
    root.classList.remove("intro-play");
    screen.remove();
    resolveDone(true);
  };

  // Passer : l'écran s'efface en fondu (0,25 s), la scène prend sa place finale.
  function skip() {
    if (ended || screen.classList.contains("is-skipping")) return;
    screen.classList.add("is-skipping");
    document.querySelector(".hero__canvas")?.getAnimations?.().forEach((animation) => animation.finish());
    window.setTimeout(end, 260);
  }

  screen.addEventListener("pointerdown", skip);
  window.addEventListener("keydown", skip, true);
  window.addEventListener("wheel", skip, { passive: true });

  // Fin naturelle : l'ouverture de la fenêtre (animation CSS « intro-open »).
  // Si elle est déjà finie quand ce module s'exécute, on retire l'écran tout de suite.
  const open = screen.querySelector(".intro__window")?.getAnimations?.()
    .find((animation) => animation.animationName === "intro-open");
  if (open && open.playState !== "finished") open.finished.then(end, end);
  else if (open) end();
  // Filet : l'intro dure 1,8 s ; au-delà, l'écran disparaît quoi qu'il arrive.
  window.setTimeout(end, open ? 2600 : 0);
}
