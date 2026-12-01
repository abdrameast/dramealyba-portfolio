/* =====================================================================
   Aly-Ba Dramé · Verre liquide de la nav (filtre SVG en direct)
   La pilule de la nav (.nav.scrolled) réfracte la page dessous : le bord
   courbe le contenu voisin vers l'intérieur, le centre reste net, et le
   rouge et le bleu se séparent un peu au bord (aberration chromatique).
   Le rendu suit la page à chaque image : aucune capture, rien de figé,
   pas de pause du fil principal.

   Une carte de déplacement (canvas, à la taille de la pilule) pilote un
   filtre SVG feDisplacementMap, appliqué une fois par canal de couleur :
   - Chrome, Edge (Chromium) : backdrop-filter: url(#glass-lens) ;
   - Firefox : -moz-element(#contenu) et -moz-element(#footer) peignent la
     page en direct dans le calque, puis filter: url(#glass-lens) ;
   - Safari et les autres : le verre CSS (flou) reste.
   Le calque (.nav__glass, vide, aria-hidden) déborde de la pilule de
   MARGE pixels, de quoi lire le contenu voisin ; clip-path le recoupe
   ensuite à la forme de la pilule. Teinte et filet : CSS, selon le thème.
   Desktop à pointeur fin, 1024 px et plus ; pas de verre si l'utilisateur
   demande moins de transparence.
   ===================================================================== */

const root = document.documentElement;
const inner = document.querySelector("#nav .nav__inner");
const layer = inner?.querySelector(".nav__glass");
const wanted = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
const lessTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)");

const MARGE = 24;          // débord du calque (px), = --glass-margin ; plus grand que le déplacement maximal
const AMPLITUDE = 32;      // déplacement maximal au bord (px, ± AMPLITUDE / 2)
const ECART = 0.06;        // aberration : le rouge dévie de 6 % de moins, le bleu de 6 % de plus
const BISEAU = 0.55;       // largeur du bord courbe, en part de la hauteur de la pilule
const FLOU = 0.35;         // lissage léger des franges colorées (px)

function engine() {
  if (CSS.supports("background-image", "-moz-element(#contenu)")) return "element";
  if (navigator.userAgentData?.brands?.some((entry) => /Chromium/.test(entry.brand))) return "backdrop";
  return null;
}

const NS = "http://www.w3.org/2000/svg";
const svgNode = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

// Filtre : un déplacement par canal (rouge, vert, bleu), recomposés par superposition.
function buildFilter() {
  const svg = svgNode("svg", { "aria-hidden": "true", focusable: "false", class: "glass-defs" });
  const filter = svgNode("filter", {
    id: "glass-lens", x: "0", y: "0", width: "100%", height: "100%",
    "color-interpolation-filters": "sRGB", primitiveUnits: "userSpaceOnUse"
  });
  const map = svgNode("feImage", { x: "0", y: "0", width: "1", height: "1", preserveAspectRatio: "none", result: "carte" });
  filter.append(map);
  const channels = [
    ["r", 1 - ECART, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["g", 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
    ["b", 1 + ECART, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]
  ];
  for (const [name, factor, matrix] of channels) {
    // Échelle négative : chaque pixel du bord lit plus loin vers l'extérieur, le contenu
    // voisin est ramené et comprimé dans le bord, comme à travers une lentille épaisse.
    filter.append(svgNode("feDisplacementMap", {
      in: "SourceGraphic", in2: "carte", scale: String(-AMPLITUDE * factor),
      xChannelSelector: "R", yChannelSelector: "G", result: "d" + name
    }));
    filter.append(svgNode("feColorMatrix", { in: "d" + name, type: "matrix", values: matrix, result: name }));
  }
  filter.append(svgNode("feBlend", { in: "r", in2: "g", mode: "screen", result: "rg" }));
  filter.append(svgNode("feBlend", { in: "rg", in2: "b", mode: "screen", result: "rgb" }));
  filter.append(svgNode("feGaussianBlur", { in: "rgb", stdDeviation: String(FLOU) }));
  svg.append(filter);
  document.body.append(svg);
  return map;
}

// Carte de déplacement d'une pilule w × h (plus la marge) : rouge = x, vert = y, 128 = repos.
// Le vecteur suit la normale du bord, avec une force qui croît vers le bord (profil
// courbe) et reste nulle au centre. Calculée à mi-définition : le filtre l'étire.
function paintMap(w, h) {
  const W = w + 2 * MARGE, H = h + 2 * MARGE;
  const radius = Math.min(h, w) / 2;
  const bevel = h * BISEAU;
  const q = 0.5;
  const cw = Math.max(2, Math.round(W * q)), ch = Math.max(2, Math.round(H * q));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const context = canvas.getContext("2d");
  const image = context.createImageData(cw, ch);
  const data = image.data;
  const cx = w / 2, cy = h / 2;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = (x + 0.5) / q - MARGE, py = (y + 0.5) / q - MARGE;
      const qx = Math.abs(px - cx) - (cx - radius), qy = Math.abs(py - cy) - (cy - radius);
      let dist, nx, ny;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy) || 1;
        dist = radius - length; nx = qx / length; ny = qy / length;
      } else if (qx > qy) {
        dist = radius - qx; nx = 1; ny = 0;
      } else {
        dist = radius - qy; nx = 0; ny = 1;
      }
      nx *= Math.sign(px - cx) || 1;
      ny *= Math.sign(py - cy) || 1;
      const force = dist <= 0 ? 1 : Math.pow(1 - Math.min(1, dist / bevel), 2.2);
      const i = (y * cw + x) * 4;
      data[i] = Math.round(128 - nx * force * 127);
      data[i + 1] = Math.round(128 - ny * force * 127);
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return { href: canvas.toDataURL(), W, H };
}

function start(mode) {
  const map = buildFilter();
  root.classList.add("liquid-glass", mode === "element" ? "glass-element" : "glass-backdrop");

  // Carte refaite quand la pilule a fini de changer de taille (passage barre/pilule, fenêtre) :
  // la refaire à chaque image de la transition coûtait 70 à 90 ms par image sous Chrome.
  // Pendant les 0,6 s de la transition, l'ancienne carte s'étire avec la pilule.
  let size = "";
  let pending = 0;
  const refresh = () => {
    pending = 0;
    const w = Math.round(inner.offsetWidth), h = Math.round(inner.offsetHeight);
    if (!w || !h || `${w}x${h}` === size) return;
    size = `${w}x${h}`;
    const { href, W, H } = paintMap(w, h);
    map.setAttribute("href", href);
    map.setAttribute("width", String(W));
    map.setAttribute("height", String(H));
  };
  new ResizeObserver(() => { clearTimeout(pending); pending = setTimeout(refresh, 150); }).observe(inner);
  refresh();

  if (mode !== "element") return;
  // Firefox : la page est peinte dans le calque ; ses images se recalent à chaque image,
  // après le défilement de Lenis (même horloge GSAP), pour coller au contenu réel.
  const main = document.getElementById("contenu");
  const footer = document.getElementById("footer");
  const nav = document.getElementById("nav");
  let last = "";
  const align = () => {
    if (!nav.classList.contains("scrolled") || !root.classList.contains("liquid-glass")) return;
    const box = layer.getBoundingClientRect();
    const a = main ? main.getBoundingClientRect() : box;
    const f = footer ? footer.getBoundingClientRect() : box;
    const position = `0 0, ${a.left - box.left}px ${a.top - box.top}px, ${f.left - box.left}px ${f.top - box.top}px`;
    if (position !== last) layer.style.backgroundPosition = last = position;
  };
  if (window.gsap?.ticker) window.gsap.ticker.add(align);
  else {
    const loop = () => { align(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

/** Lance le verre liquide (une seule fois) ; waitFor : promesse à attendre (fin de l'intro). */
export function initGlass(waitFor = Promise.resolve()) {
  if (!layer || initGlass.started) return;
  const mode = engine();
  if (!mode || lessTransparency.matches) return;
  initGlass.started = true;
  const go = () => {
    if (!wanted.matches) return;
    if (!initGlass.running) {
      initGlass.running = true;
      start(mode);
    } else root.classList.add("liquid-glass");
  };
  // Fenêtre réduite sous 1024 px ou passage au tactile : retour au verre CSS, et inversement.
  wanted.addEventListener("change", () => (wanted.matches ? go() : root.classList.remove("liquid-glass")));
  Promise.resolve(waitFor)
    .then(() => new Promise((resolve) => ("requestIdleCallback" in window ? requestIdleCallback(resolve, { timeout: 1000 }) : setTimeout(resolve, 200))))
    .then(go)
    .catch((error) => console.warn("Verre liquide désactivé :", error));
}
