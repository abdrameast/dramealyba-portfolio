/* =====================================================================
   Aly-Ba Dramé · Décision de l'intro (script classique, synchrone)
   Seul script non différé du site, chargé dans le <head> de l'accueil :
   la décision doit précéder le premier rendu, sinon la page s'afficherait
   un instant avant d'être recouverte. Il pose html.intro-play quand l'intro
   doit se jouer :
   - desktop à pointeur fin, 768 px et plus (rien au toucher : le LCP mobile
     passe avant) ;
   - jamais en mouvement réduit, ni avec une ancre dans l'adresse, ni dans un
     onglet ouvert en arrière-plan, ni en venant d'une autre page du site ;
   - une seule fois par session (sessionStorage, dans un try/catch : sans
     stockage, pas d'intro).
   Il rejoue aussi le thème mémorisé avant le premier rendu (même règle que
   core/theme.js) : le fond inversé de l'intro ne change pas de couleur.
   ===================================================================== */
(function () {
  var root = document.documentElement;
  try {
    var theme = window.localStorage.getItem("theme");
    if (theme === "light" || theme === "dark") root.classList.add(theme);
  } catch (e) { /* thème appliqué plus tard par core/theme.js */ }
  try {
    var matches = function (query) { return window.matchMedia(query).matches; };
    var fromSite = !!document.referrer && new URL(document.referrer).origin === window.location.origin;
    if (window.sessionStorage.getItem("intro-vue") || fromSite || window.location.hash
      || document.visibilityState === "hidden" || matches("(prefers-reduced-motion: reduce)")
      || !matches("(min-width: 768px) and (hover: hover) and (pointer: fine)")) return;
    window.sessionStorage.setItem("intro-vue", "1");
    root.classList.add("intro-play");
  } catch (e) { /* pas de stockage de session : pas d'intro */ }
})();
