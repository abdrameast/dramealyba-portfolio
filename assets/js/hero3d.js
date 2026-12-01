/* =====================================================================
   Aly-Ba Dramé · Hero 3D
   Le monogramme « AD » (assets/js/logo-ad.js) extrudé en métal chromé,
   éclairé par un studio généré dans Three.js (PMREM, aucun fichier HDR) :
   - sombre : chrome argent, liseré persimmon ;
   - clair : chrome plus soutenu, lisible sur le papier.
   Il se balance doucement (jamais retourné : le logo reste lisible) et suit
   le pointeur. Se dégrade sans bruit : pas de WebGL, erreur → repli CSS
   (.failed, body.no-webgl) ; mouvement réduit → pose fixe ; qualité allégée
   sur mobile ; boucle arrêtée hors écran et quand l'onglet est masqué.
   ===================================================================== */
import * as THREE from "../vendor/three-0.160.0/three.module.js";
import { onThemeChange } from "./core/theme.js";
import { LOGO_AD } from "./logo-ad.js";

const canvas = document.getElementById("hero-canvas");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = window.matchMedia("(max-width: 760px)").matches;

function fail() {
  if (canvas) canvas.classList.add("failed");
  document.body.classList.add("no-webgl");
}

const LOOKS = {
  dark: {
    metal: { color: "#eceef4", roughness: 0.14, envMapIntensity: 1.1 },
    halo: { color: "#ffffff", opacity: 0.05 },
    key: [0xffffff, 1.4],
    rim: [0xff4a1c, 40],
    fill: [0x9fb4ff, 12]
  },
  light: {
    metal: { color: "#c9ccd6", roughness: 0.16, envMapIntensity: 0.95 },
    halo: { color: "#15141a", opacity: 0.06 },
    key: [0xffffff, 1.8],
    rim: [0xff7a4d, 26],
    fill: [0xffffff, 10]
  }
};

/** Studio de reflets : pièce sombre, bandeaux lumineux (blancs, un chaud, un froid). */
function studio(renderer) {
  const env = new THREE.Scene();
  const room = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  room.color.setRGB(0.32, 0.33, 0.38);                  // pièce gris clair bleuté : faces argentées
  env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), room));
  const panel = (rgb, w, h, x, y, z) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setRGB(...rgb);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    env.add(mesh);
  };
  panel([6, 6, 6], 8, 1.6, 0, 5.5, 2.5);        // boîte à lumière haute
  panel([4, 4, 4.2], 1.8, 8, -5.5, 0.5, 1.5);    // bandeau gauche
  panel([4, 2.8, 2.6], 1.8, 8, 5.5, 0, -0.5);    // bandeau droit, chaud (reflets rosés)
  panel([1.6, 1.9, 2.8], 8, 1.6, 0, -5.5, 3);    // rebond bas, froid
  panel([1.5, 1.52, 1.62], 9, 7, 0, 0.5, 5.8);   // grand panneau de face, doux
  panel([0.06, 0.06, 0.08], 9, 2.2, 0, -1.6, 5.7); // bande sombre : le contraste qui dessine le chrome
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return texture;
}

/** Monogramme extrudé : une pièce par aplat du logo, biseau rentrant (rainures gardées). */
function monogram() {
  const shapes = LOGO_AD.map(({ outer, holes }) => {
    const shape = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
    return shape;
  });
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.013,
    bevelOffset: -0.013,                                 // les flancs restent sur le contour du logo
    bevelSegments: isMobile ? 2 : 4
  });
  geometry.center();
  geometry.computeVertexNormals();
  return geometry;
}

// Construction de la scène (studio de reflets, extrusion) dans sa propre tâche, hors de
// l'évaluation du module : DOMContentLoaded ne l'attend pas et la tâche longue est découpée.
function start() {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: "high-performance" });
    // WebGL rendu par le processeur (machine virtuelle, pilote bloqué) : rendu allégé,
    // sans studio de reflets (PMREM), pour ne pas occuper le fil principal.
    const gl = renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)));
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    if (software) scene.add(new THREE.HemisphereLight(0xdfe3ee, 0x2a2a33, 2.2));
    else scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 6);

    // Sans reflets à renvoyer (rendu logiciel), un métal pur paraîtrait noir : argent satiné.
    // MeshStandardMaterial : le chrome vient du métal et des reflets ; le vernis de
    // MeshPhysicalMaterial ne se voyait pas et alourdissait la compilation du shader.
    const mat = new THREE.MeshStandardMaterial({ metalness: software ? 0.35 : 1 });
    const logo = new THREE.Mesh(monogram(), mat);
    scene.add(logo);

    const haloMat = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true });
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), haloMat);
    scene.add(halo);

    const key = new THREE.DirectionalLight();
    key.position.set(3, 4, 5);
    const rim = new THREE.PointLight(0xffffff, 1, 30);
    rim.position.set(-3, 2.5, -3);
    const fill = new THREE.PointLight(0xffffff, 1, 30);
    fill.position.set(3.5, -2, 3);
    scene.add(key, rim, fill);

    let frame = 0;
    const renderOnce = () => renderer.render(scene, camera);

    function applyLook(theme) {
      const look = LOOKS[theme] || LOOKS.dark;
      mat.color.set(look.metal.color);
      mat.roughness = look.metal.roughness;
      mat.envMapIntensity = look.metal.envMapIntensity;
      haloMat.color.set(look.halo.color);
      haloMat.opacity = look.halo.opacity;
      key.color.setHex(look.key[0]);
      key.intensity = look.key[1];
      rim.color.setHex(look.rim[0]);
      rim.intensity = look.rim[1];
      fill.color.setHex(look.fill[0]);
      fill.intensity = look.fill[1];
      if (!frame) renderOnce();
    }

    // Taille et place du logo : sur grand écran, il tient dans l'espace libre entre la
    // colonne de texte et la liste des projets (mesurées), jamais sous le texte, quel
    // que soit le format de l'écran ; ailleurs, il occupe le canvas.
    const wide = window.matchMedia("(min-width: 1024px)");
    const box = logo.geometry.boundingBox || (logo.geometry.computeBoundingBox(), logo.geometry.boundingBox);
    const logoW = box.max.x - box.min.x, logoH = box.max.y - box.min.y;
    // Bord droit du contenu réel (un bloc occupe toute sa colonne) : nœuds de texte un par
    // un, et boîtes des boutons.
    const right = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return 0;
      let max = 0;
      for (const child of el.querySelectorAll(".btn, a")) max = Math.max(max, child.getBoundingClientRect().right);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        range.selectNodeContents(node);
        max = Math.max(max, range.getBoundingClientRect().right);
      }
      return max;
    };
    let baseY = 0;
    function fit() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pxPerUnit = rect.height / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      // Zones candidates (pixels d'écran) : le logo prend celle où il est le plus grand.
      const zones = [{ left: rect.left, right: rect.right, top: rect.top + rect.height * 0.13, bottom: rect.bottom - rect.height * 0.13 }];
      if (wide.matches) {
        const textRight = Math.max(...[".hero__title", ".hero__role", ".hero__desc", ".hero__actions"].map(right)) + 32;
        const work = document.querySelector(".hero__work")?.getBoundingClientRect();
        const navBottom = (document.getElementById("nav")?.getBoundingClientRect().bottom || 0) + 16;
        zones.length = 0;
        // Entre le texte et la liste des projets, sur toute la hauteur…
        zones.push({ left: textRight, right: work && work.width ? work.left - 48 : rect.right, top: rect.top + rect.height * 0.13, bottom: rect.bottom - rect.height * 0.13 });
        // … ou à droite du texte, au-dessus des projets (écrans larges mais étroits pour deux colonnes).
        if (work && work.width) zones.push({ left: textRight, right: rect.right - 24, top: Math.max(rect.top, navBottom), bottom: work.top - 48 });
      }
      // Marges : le logo se balance (± 0,8 rad), s'incline (± 0,3 rad) et flotte ; son
      // épaisseur déborde alors de sa silhouette de face. Sans cette réserve, il passait
      // derrière la liste des projets.
      const scaleFor = (z) => Math.min(1, Math.max(0, z.right - z.left) / (logoW * 1.22 * pxPerUnit), Math.max(0, z.bottom - z.top) / (logoH * 1.3 * pxPerUnit));
      const zone = zones.reduce((best, z) => (scaleFor(z) > scaleFor(best) ? z : best));
      logo.scale.setScalar(Math.max(0.2, scaleFor(zone)));
      logo.position.x = ((zone.left + zone.right) / 2 - (rect.left + rect.width / 2)) / pxPerUnit;
      baseY = ((rect.top + rect.height / 2) - (zone.top + zone.bottom) / 2) / pxPerUnit;
      logo.position.y = baseY;
    }
    function resize() {
      const w = canvas.clientWidth || canvas.offsetWidth || 1;
      const h = canvas.clientHeight || canvas.offsetHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fit();
      if (!frame) renderOnce();
    }
    wide.addEventListener("change", resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);
    // Les polices web changent la largeur du titre : nouvel ajustement à leur arrivée.
    document.fonts?.ready.then(() => { fit(); if (!frame) renderOnce(); });
    resize();

    // Parallaxe au pointeur
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    if (!reduced) {
      window.addEventListener("pointermove", (e) => {
        target.x = (e.clientX / window.innerWidth - 0.5) * 2;
        target.y = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
    }

    const clock = new THREE.Clock();
    function animate() {
      frame = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      current.x += (target.x - current.x) * 0.05;
      current.y += (target.y - current.y) * 0.05;
      // Balancement : ± 26° autour de l'axe vertical, léger tangage, flottement.
      logo.rotation.y = Math.sin(t * 0.45) * 0.45 + current.x * 0.35;
      logo.rotation.x = Math.sin(t * 0.32) * 0.1 + current.y * 0.22;
      logo.position.y = baseY + Math.sin(t * 0.8) * 0.08;
      halo.rotation.x = -t * 0.05;
      halo.rotation.y = t * 0.07;
      camera.position.x += (current.x * 0.4 - camera.position.x) * 0.04;
      camera.position.y += (-current.y * 0.3 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      renderOnce();
    }

    // Boucle arrêtée hors écran et quand l'onglet est masqué (batterie).
    let onScreen = true;
    const sync = () => {
      const run = !reduced && onScreen && !document.hidden;
      if (run && !frame) { clock.getDelta(); animate(); }
      else if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    };
    const hero = document.getElementById("hero");
    if (hero && window.IntersectionObserver) {
      new IntersectionObserver((entries) => entries.forEach((en) => { onScreen = en.isIntersecting; sync(); }), { threshold: 0.01 }).observe(hero);
    }
    document.addEventListener("visibilitychange", sync);

    onThemeChange(applyLook);
    if (reduced) {
      logo.rotation.set(0.08, -0.32, 0);
      renderOnce();
    } else {
      sync();
    }

    // Apparition en fondu une fois la première image dessinée
    canvas.style.opacity = "0";
    canvas.style.transition = "opacity 1s ease 0.2s";
    requestAnimationFrame(() => {
      renderOnce();
      canvas.style.opacity = "";
    });
  } catch (err) {
    console.warn("Hero 3D disabled:", err);
    fail();
  }
}
if (canvas) setTimeout(start, 0);
