/* =====================================================================
   Aly-Ba Dramé · Hero 3D
   Nœud torique éditorial (Three.js), ré-éclairé selon le thème :
   - sombre : matière noire brillante, liseré persimmon ;
   - clair : persimmon d'origine, éclairage studio doux.
   Se dégrade sans bruit : pas de WebGL, erreur → repli CSS (.failed,
   body.no-webgl) ; mouvement réduit → pose fixe ; qualité allégée sur
   mobile ; boucle arrêtée hors écran et quand l'onglet est masqué.
   ===================================================================== */
import * as THREE from "../vendor/three-0.160.0/three.module.js";
import { onThemeChange } from "./core/theme.js";

const canvas = document.getElementById("hero-canvas");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = window.matchMedia("(max-width: 760px)").matches;

function fail() {
  if (canvas) canvas.classList.add("failed");
  document.body.classList.add("no-webgl");
}

const LOOKS = {
  dark: {
    knot: { color: "#0d0d10", roughness: 0.2, metalness: 0.65, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0 },
    halo: { color: "#ffffff", opacity: 0.05 },
    hemi: [0x6f6f78, 0x050505, 0.6],
    key: [0xffffff, 1.6],
    rim: [0xff4a1c, 120],
    fill: [0xff7a4d, 18]
  },
  light: {
    knot: { color: "#ff4a1c", roughness: 0.28, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.25, sheen: 0.6 },
    halo: { color: "#15141a", opacity: 0.06 },
    hemi: [0xfff6ef, 0xdcd6c8, 1.1],
    key: [0xffffff, 2.2],
    rim: [0xffffff, 22],
    fill: [0xffb59a, 30]
  }
};

if (canvas) {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 6);

    const mat = new THREE.MeshPhysicalMaterial({ sheenColor: new THREE.Color("#ffd9c9") });
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.15, 0.36, isMobile ? 140 : 260, isMobile ? 24 : 40, 2, 3), mat);
    scene.add(knot);

    const haloMat = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true });
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), haloMat);
    scene.add(halo);

    const hemi = new THREE.HemisphereLight();
    const key = new THREE.DirectionalLight();
    key.position.set(4, 5, 5);
    const rim = new THREE.PointLight(0xffffff, 1, 30);
    rim.position.set(-3, 3, -4);
    const fill = new THREE.PointLight(0xffffff, 1, 30);
    fill.position.set(-4, -2, 3);
    scene.add(hemi, key, rim, fill);

    let frame = 0;
    const renderOnce = () => renderer.render(scene, camera);

    function applyLook(theme) {
      const look = LOOKS[theme] || LOOKS.dark;
      mat.color.set(look.knot.color);
      Object.assign(mat, {
        roughness: look.knot.roughness, metalness: look.knot.metalness, clearcoat: look.knot.clearcoat,
        clearcoatRoughness: look.knot.clearcoatRoughness, sheen: look.knot.sheen
      });
      haloMat.color.set(look.halo.color);
      haloMat.opacity = look.halo.opacity;
      hemi.color.setHex(look.hemi[0]);
      hemi.groundColor.setHex(look.hemi[1]);
      hemi.intensity = look.hemi[2];
      key.color.setHex(look.key[0]);
      key.intensity = look.key[1];
      rim.color.setHex(look.rim[0]);
      rim.intensity = look.rim[1];
      fill.color.setHex(look.fill[0]);
      fill.intensity = look.fill[1];
      if (!frame) renderOnce();
    }

    function resize() {
      const w = canvas.clientWidth || canvas.offsetWidth || 1;
      const h = canvas.clientHeight || canvas.offsetHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (!frame) renderOnce();
    }
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);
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
      knot.rotation.x = t * 0.18 + current.y * 0.4;
      knot.rotation.y = t * 0.26 + current.x * 0.5;
      knot.position.y = Math.sin(t * 0.8) * 0.12;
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
      knot.rotation.set(0.5, 0.8, 0);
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
