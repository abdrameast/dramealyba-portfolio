// Tests de caractérisation : ils figent les points d'accroche fonctionnels
// (docs/INVENTAIRE-FONCTIONNEL.md) avant la refonte, en lisant le site
// réellement publié (dist/). Zéro dépendance : analyse HTML/CSS par regex.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = path.join(root, "dist");
execFileSync(process.execPath, [path.join(root, "scripts/build.mjs")]);

const PAGES = {
  home: "index.html",
  askills: "portfolio-details.html",
  erp: "portfolio-details-erp.html",
  borne: "portfolio-details-borne.html",
  systrack: "portfolio-details-systrack.html"
};
const GALLERY_PAGES = [PAGES.askills, PAGES.erp, PAGES.borne];
const PROJECT_PAGES = [...GALLERY_PAGES, PAGES.systrack];
const CV = "assets/cv/cv-aly-ba-drame.pdf";

const cache = new Map();
async function page(name) {
  if (!cache.has(name)) cache.set(name, await readFile(path.join(dist, name), "utf8"));
  return cache.get(name);
}

// Balises ouvrantes avec leurs attributs (commentaires HTML exclus).
function tags(html) {
  const result = [];
  const clean = html.replace(/<!--[\s\S]*?-->/g, (c) => " ".repeat(c.length));
  for (const m of clean.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const attrs = {};
    for (const a of m[2].matchAll(/([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? "";
    }
    result.push({ tag: m[1].toLowerCase(), attrs, index: m.index });
  }
  return result;
}
const hasClass = (t, c) => (t.attrs.class || "").split(/\s+/).includes(c);
const byId = (list, id) => list.filter((t) => t.attrs.id === id);
const byClass = (list, c) => list.filter((t) => hasClass(t, c));
const byAttr = (list, a) => list.filter((t) => a in t.attrs);

// Sélecteurs d'une règle CSS, séparés par les virgules hors parenthèses (:not(a, b)).
function splitSelectors(text) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

test("le formulaire de contact garde ses 4 champs requis, ses 3 messages et son envoi natif", async () => {
  const html = await page(PAGES.home);
  const start = html.indexOf('id="contact-form"');
  assert.ok(start > 0, "#contact-form absent");
  const form = tags(html.slice(html.lastIndexOf("<form", start), html.indexOf("</form>", start)));
  const formTag = form[0];
  assert.equal(formTag.tag, "form");
  assert.equal(formTag.attrs.action, "https://formspree.io/f/xnjowgel");
  assert.equal(formTag.attrs.method, "POST");
  assert.equal(formTag.attrs["aria-describedby"], "contact-privacy");
  assert.equal(byId(form, "contact-privacy").length, 1, "#contact-privacy doit être dans le formulaire");

  for (const name of ["name", "email", "subject", "message"]) {
    const fields = form.filter((t) => ["input", "textarea"].includes(t.tag) && t.attrs.name === name);
    assert.equal(fields.length, 1, `champ ${name}`);
    assert.ok("required" in fields[0].attrs, `champ ${name} requis`);
    const id = fields[0].attrs.id;
    assert.ok(id && form.some((t) => t.tag === "label" && t.attrs.for === id), `label du champ ${name}`);
  }
  assert.equal(form.find((t) => t.attrs.name === "email").attrs.type, "email");
  for (const state of ["loading", "error", "success"]) {
    assert.equal(form.filter((t) => hasClass(t, "form__msg") && hasClass(t, state)).length, 1, `.form__msg.${state}`);
  }
  assert.equal(form.filter((t) => t.tag === "button" && t.attrs.type === "submit").length, 1, "button[type=submit]");
});

test("l'accueil garde tous ses points d'accroche fonctionnels", async () => {
  const list = tags(await page(PAGES.home));
  for (const id of ["burger", "menu", "typed", "manifesto-text", "hero-canvas", "scroll-top", "nav", "contact-form"]) {
    assert.equal(byId(list, id).length, 1, `#${id}`);
  }
  for (const c of ["hero__fallback", "caret", "scroll-progress", "parcours__tab", "proj__filter", "proj-card", "bar__fill"]) {
    assert.ok(byClass(list, c).length > 0, `.${c}`);
  }
  assert.equal(byId(list, "hero-canvas")[0].tag, "canvas");

  // Onglets Parcours : chaque onglet pilote une frise existante.
  const tabs = byAttr(list, "data-tab");
  const timelines = byAttr(list, "data-timeline").map((t) => t.attrs["data-timeline"]);
  assert.ok(tabs.length >= 2, "[data-tab]");
  assert.ok(list.some((t) => t.attrs.role === "tablist"), 'role="tablist"');
  for (const tab of tabs) {
    assert.ok(hasClass(tab, "parcours__tab"), ".parcours__tab[data-tab]");
    assert.ok(timelines.includes(tab.attrs["data-tab"]), `[data-timeline="${tab.attrs["data-tab"]}"]`);
  }

  // Filtres projets : « all » plus des catégories portées par les cartes.
  const filters = byAttr(list, "data-filter").map((t) => t.attrs["data-filter"]);
  const cats = byAttr(list, "data-cat");
  assert.ok(filters.includes("all"), '[data-filter="all"]');
  assert.ok(cats.length >= 4 && cats.every((t) => hasClass(t, "proj-card")), ".proj-card[data-cat]");
  for (const f of filters.filter((f) => f !== "all")) {
    assert.ok(cats.some((t) => t.attrs["data-cat"] === f), `aucune carte pour le filtre ${f}`);
  }

  // Barres de compétences : un pourcentage valide sur chaque barre.
  for (const bar of byClass(list, "bar__fill")) {
    const pct = Number(bar.attrs["data-pct"]);
    assert.ok(Number.isFinite(pct) && pct >= 0 && pct <= 100, `data-pct invalide : ${bar.attrs["data-pct"]}`);
  }
});

test("les galeries des pages projets gardent leur structure (fenêtre, vignettes, titre)", async () => {
  for (const name of GALLERY_PAGES) {
    const html = await page(name);
    const list = tags(html);
    const gallery = byAttr(list, "data-gallery");
    assert.equal(gallery.length, 1, `[data-gallery] sur ${name}`);
    const start = gallery[0].index;
    const body = byClass(list, "pd-window__body").find((t) => t.index > start);
    const thumbsBox = byClass(list, "pd-thumbs").find((t) => t.index > start);
    assert.ok(body && thumbsBox, `.pd-window__body et .pd-thumbs sur ${name}`);
    const slides = list.filter((t) => t.tag === "img" && t.index > body.index && t.index < thumbsBox.index);
    const thumbs = byClass(list, "pd-thumb");
    assert.ok(slides.length >= 2, `au moins 2 images sur ${name}`);
    assert.equal(thumbs.length, slides.length, `une vignette par image sur ${name}`);
    assert.ok(thumbs.every((t) => t.tag === "button" && t.attrs["data-title"]), `.pd-thumb[data-title] sur ${name}`);
    assert.ok(slides.every((t) => t.attrs.alt), `alt des images de galerie sur ${name}`);
    assert.ok(byClass(list, "pd-window__title").some((t) => t.index > start), `.pd-window__title sur ${name}`);
  }
});

test("les pages projets gardent leurs révélations, leur progression et le retour en haut", async () => {
  for (const name of PROJECT_PAGES) {
    const list = tags(await page(name));
    assert.ok(byAttr(list, "data-reveal").length > 0, `[data-reveal] sur ${name}`);
    assert.equal(byId(list, "scroll-top").length, 1, `#scroll-top sur ${name}`);
    assert.equal(byId(list, "nav").length, 1, `#nav sur ${name}`);
    assert.ok(byClass(list, "scroll-progress").length, `.scroll-progress sur ${name}`);
    assert.ok(list.some((t) => t.tag === "script" && t.attrs.src === "assets/js/portfolio-details.js"), name);
  }
});

test("la page SysTrack garde la démo MiniTrack, son ancre et sa notice", async () => {
  const html = await page(PAGES.systrack);
  const list = tags(html);
  assert.equal(byId(list, "minitrack").length, 1, "#minitrack");
  const app = byId(list, "minitrack-app");
  assert.equal(app.length, 1, "#minitrack-app");
  assert.ok(hasClass(app[0], "mt"), "#minitrack-app.mt");
  assert.equal(app[0].attrs.role, "application");
  assert.ok(app[0].attrs["data-theme"], "#minitrack-app[data-theme]");
  assert.ok(byId(list, "minitrack")[0].index < app[0].index, "#minitrack-app est dans #minitrack");
  assert.ok("data-lenis-prevent" in app[0].attrs, "#minitrack-app[data-lenis-prevent] (défilement natif dans la démo)");
  assert.match(html, /sans connexion/);
  assert.match(html, /<noscript>[\s\S]+?<\/noscript>/);
  // MiniTrack se charge à l'approche de la démo (import dynamique dans portfolio-details.js),
  // plus au chargement de la page ; minitrack.js reste publié et inchangé dans sa logique.
  assert.ok(!list.some((t) => t.tag === "script" && t.attrs.src === "assets/js/minitrack.js"), "minitrack.js n'est plus chargé d'emblée");
  assert.match(await readFile(path.join(dist, "assets/js/portfolio-details.js"), "utf8"), /import\("\.\/minitrack\.js"\)/, "import dynamique de minitrack.js");
  await access(path.join(dist, "assets/js/minitrack.js"));
  assert.equal(app[0].attrs["aria-busy"], "true", "#minitrack-app[aria-busy] jusqu'au montage");
  assert.ok(list.some((t) => t.tag === "link" && t.attrs.href === "assets/css/minitrack.css"));
  // Façade « Lancer la démo » (téléphones) : sœur de #minitrack-app dans .demo-stage,
  // cachée sans JS, avec un vrai bouton qui ouvre le plein écran existant.
  assert.match(html, /<div class="demo-stage">\s*(?:<!--[\s\S]*?-->\s*)*<div class="mt" id="minitrack-app"[^>]*><\/div>\s*(?:<!--[\s\S]*?-->\s*)*<div class="demo-facade" hidden>/,
    ".demo-facade[hidden] juste après #minitrack-app, dans .demo-stage");
  const launch = byClass(list, "demo-facade__btn");
  assert.equal(launch.length, 1, ".demo-facade__btn");
  assert.equal(launch[0].tag, "button");
  assert.equal(launch[0].attrs.type, "button");
  assert.match(html, /class="demo-facade__btn"[^>]*>[\s\S]*?Lancer la démo<\/button>/);
});

test("chaque page autorise le zoom et garde un viewport mobile correct", async () => {
  for (const name of Object.values(PAGES)) {
    const metas = tags(await page(name)).filter((t) => t.tag === "meta" && t.attrs.name === "viewport");
    assert.equal(metas.length, 1, `meta viewport sur ${name}`);
    const content = metas[0].attrs.content.replace(/\s+/g, "");
    assert.match(content, /width=device-width/, name);
    assert.match(content, /initial-scale=1/, name);
    assert.match(content, /viewport-fit=cover/, `${name} : viewport-fit=cover (zones sûres)`);
    assert.doesNotMatch(content, /user-scalable=(no|0)|maximum-scale=1(?:\.0)?(?:,|$)/, name);
  }
});

test("chaque page garde ses métadonnées SEO de base", async () => {
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    assert.match(html, /<html lang="fr">/, `lang="fr" sur ${name}`);
    assert.match(html, /<title>[^<]{10,}<\/title>/, `title sur ${name}`);
    assert.match(html, /<meta\s+name="description"\s+content="[^"]{30,}"/, `description sur ${name}`);
    assert.ok(tags(html).filter((t) => t.tag === "img").every((t) => "alt" in t.attrs), `alt sur ${name}`);
  }
  // Phase 9 (A14) : partage complet, image locale 1200 × 630 en URL absolue, thème de l'interface.
  const SITE = "https://myportfolio-six-indol.vercel.app";
  const sitemap = await readFile(path.join(dist, "sitemap.xml"), "utf8");
  assert.match(await readFile(path.join(dist, "robots.txt"), "utf8"), new RegExp(`Sitemap: ${SITE}/sitemap\\.xml`), "robots.txt pointe vers le plan du site");
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    const meta = (key) => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))?.[1];
    for (const key of ["keywords", "og:title", "og:description", "og:type", "og:url", "og:image", "og:image:alt", "twitter:card"]) {
      assert.ok(meta(key)?.length > 0, `${key} sur ${name}`);
    }
    const url = name === PAGES.home ? `${SITE}/` : `${SITE}/${name}`;
    assert.ok(html.includes(`<link rel="canonical" href="${url}" />`) && meta("og:url") === url, `URL canonique sur ${name}`);
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${name} dans sitemap.xml`);
    const image = meta("og:image");
    assert.ok(image.startsWith(`${SITE}/assets/img/og/`) && image.endsWith(".jpg"), `og:image absolue et locale sur ${name}`);
    const jpeg = await readFile(path.join(dist, image.slice(SITE.length + 1)));
    const sof = jpeg.indexOf(Buffer.from([0xff, 0xc0]));
    assert.ok(sof > 0 && jpeg.readUInt16BE(sof + 7) === 1200 && jpeg.readUInt16BE(sof + 5) === 630, `${image} en 1200 × 630`);
    assert.ok(html.includes('<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)" />')
      && html.includes('<meta name="theme-color" content="#f3f1ea" media="(prefers-color-scheme: light)" />'), `theme-color sur ${name}`);
  }
});

test("chaque ancre locale mène à un id existant (y compris entre pages)", async () => {
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    for (const [, target, fragment] of html.matchAll(/href="([^"#:]*)#([^"]+)"/g)) {
      if (!target && fragment === "top") continue;            // #top : haut du document (spécification HTML)
      const destination = target ? path.posix.join(path.posix.dirname(name), target) : name;
      assert.ok(Object.values(PAGES).includes(destination), `${name} → ${target}`);
      assert.ok((await page(destination)).includes(`id="${fragment}"`), `${name} → ${target}#${fragment}`);
    }
  }
  assert.match(await page(PAGES.home), /href="portfolio-details-systrack\.html#minitrack"/);
});

test("le verre liquide de la nav reste un calque décoratif, sans capture de la page", async () => {
  for (const name of Object.values(PAGES)) {
    const list = tags(await page(name));
    const inner = byClass(list, "nav__inner")[0];
    const glass = byClass(list, "nav__glass");
    assert.equal(glass.length, 1, `un calque .nav__glass sur ${name}`);
    assert.equal(glass[0].attrs["aria-hidden"], "true", `.nav__glass aria-hidden sur ${name}`);
    assert.ok(glass[0].index > inner.index, `.nav__glass dans la pilule sur ${name}`);
    assert.ok(list.some((t) => t.tag === "main" && t.attrs.id === "contenu"), `<main id="contenu"> (lu par le verre sous Firefox) sur ${name}`);
    assert.ok(list.some((t) => t.tag === "footer" && t.attrs.id === "footer"), `<footer id="footer"> sur ${name}`);
  }
  const glassJs = await readFile(path.join(dist, "assets/js/core/glass.js"), "utf8");
  assert.match(glassJs, /feDisplacementMap/, "réfraction par filtre SVG");
  assert.match(glassJs, /pointer: fine/, "desktop à pointeur fin seulement");
  assert.match(glassJs, /prefers-reduced-transparency/, "respect de la transparence réduite");
  assert.doesNotMatch(glassJs, /liquidGL|captureSnapshot|html2canvas/, "aucune capture de la page");
  const css = await readFile(path.join(dist, "assets/css/portfolio.css"), "utf8");
  assert.match(css, /backdrop-filter: url\(#glass-lens\)/, "Chromium : backdrop-filter SVG");
  assert.match(css, /-moz-element\(#contenu\)/, "Firefox : page peinte en direct");
});

test("aucun tiret cadratin dans le site publié (pages, scripts, styles, hors bibliothèques)", async () => {
  const files = [...Object.values(PAGES)];
  for (const dir of ["assets/js", "assets/js/core", "assets/css"]) {
    for (const entry of await readdir(path.join(dist, dir), { withFileTypes: true })) {
      if (entry.isFile() && /\.(js|css)$/.test(entry.name)) files.push(`${dir}/${entry.name}`);
    }
  }
  for (const file of files) {
    const text = await readFile(path.join(dist, file), "utf8");
    const line = text.split("\n").findIndex((l) => l.includes("\u2014"));
    assert.equal(line, -1, `tiret cadratin dans ${file}, ligne ${line + 1}`);
  }
});

test("le jeu d'icônes et le manifeste sont publiés et cohérents", async () => {
  const manifest = JSON.parse(await readFile(path.join(dist, "site.webmanifest"), "utf8"));
  assert.ok(manifest.name && manifest.short_name && manifest.lang === "fr", "manifeste nommé");
  for (const icon of manifest.icons) {
    const png = await readFile(path.join(dist, icon.src));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, `${icon.src} en ${icon.sizes}`);
  }
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"), "icône masquable");
  const ico = await readFile(path.join(dist, "favicon.ico"));
  assert.ok(ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) >= 2, "favicon.ico valide, plusieurs tailles");
  const apple = await readFile(path.join(dist, "assets/img/apple-touch-icon.png"));
  assert.equal(`${apple.readUInt32BE(16)}x${apple.readUInt32BE(20)}`, "180x180", "icône Apple 180 px");
});

test("les images affichées sont en WebP, dimensionnées, et leurs variantes existent", async () => {
  for (const name of Object.values(PAGES)) {
    for (const img of tags(await page(name)).filter((t) => t.tag === "img")) {
      const { src, srcset = "" } = img.attrs;
      if (src.endsWith(".svg")) continue;
      assert.match(src, /^assets\/img\/.+\.webp$/, `${name} : ${src} en WebP`);
      assert.ok(Number(img.attrs.width) > 0 && Number(img.attrs.height) > 0, `${name} : ${src} sans width/height`);
      const files = [src, ...srcset.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean)];
      for (const file of files) await access(path.join(dist, file));
      if (srcset) assert.ok(img.attrs.sizes, `${name} : ${src} a un srcset sans sizes`);
      // Seuls le visuel héros (prioritaire) et le portrait de l'accueil se chargent sans attendre.
      if (!("fetchpriority" in img.attrs) && !/profile-img/.test(src)) assert.equal(img.attrs.loading, "lazy", `${name} : ${src} chargée d'emblée`);
    }
    // Jeu d'icônes : ICO (16, 32, 48), SVG, icône Apple, manifeste (192, 512, masquable).
    for (const link of ['<link rel="icon" href="favicon.ico" sizes="32x32" />', '<link rel="icon" href="assets/img/icons/favicon.svg" type="image/svg+xml" />',
      '<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png" />', '<link rel="manifest" href="site.webmanifest" />']) {
      assert.ok((await page(name)).includes(link), `${link} sur ${name}`);
    }
  }
});

test("chaque page s'ouvre sur un lien d'évitement et garde des noms accessibles", async () => {
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    const list = tags(html);
    // Premier élément focusable du <body> : « Aller au contenu » → <main id="contenu" tabindex="-1">.
    const body = html.indexOf("<body");
    const first = list.find((t) => t.index > body && (t.tag === "a" && "href" in t.attrs || ["button", "input", "select", "textarea"].includes(t.tag)));
    assert.ok(first && hasClass(first, "skip-link") && first.attrs.href === "#contenu", `lien d'évitement en tête de ${name}`);
    assert.match(html.slice(first.index, first.index + 120), />Aller au contenu</, `libellé du lien d'évitement sur ${name}`);
    const main = list.filter((t) => t.tag === "main");
    assert.ok(main.length === 1 && main[0].attrs.id === "contenu" && main[0].attrs.tabindex === "-1", `<main id="contenu" tabindex="-1"> sur ${name}`);
    // Aucun lien « # » nu ; vignettes de galerie nommées ; aucun niveau de titre sauté.
    assert.ok(!list.some((t) => t.tag === "a" && t.attrs.href === "#"), `lien href="#" sur ${name}`);
    for (const thumb of byClass(list, "pd-thumb")) {
      assert.ok(thumb.attrs["aria-label"]?.length > 3 && thumb.attrs.type === "button", `vignette nommée sur ${name}`);
    }
    let previous = 0;
    for (const heading of list.filter((t) => /^h[1-6]$/.test(t.tag))) {
      const level = Number(heading.tag[1]);
      assert.ok(!previous || level <= previous + 1, `titre h${previous} → h${level} sur ${name}`);
      previous = level;
    }
  }
});

test("les CSS publics gardent la racine à 16 px, isolent MiniTrack et n'ont d'états cachés que sous .anim", async () => {
  const sheets = tags(await page(PAGES.systrack))
    .filter((t) => t.tag === "link" && t.attrs.rel === "stylesheet" && t.attrs.href.startsWith("assets/css/"))
    .map((t) => t.attrs.href);
  assert.ok(sheets.length >= 3);
  for (const sheet of sheets) {
    const css = (await readFile(path.join(dist, sheet), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const selector of splitSelectors(selectors)) {
        if (/^html$/i.test(selector)) {
          const size = body.match(/font-size\s*:\s*([^;]+)/);
          assert.ok(!size || /^(16px|100%|1rem)$/.test(size[1].trim()), `${sheet} : html { font-size: ${size?.[1]} }`);
        }
        if (sheet !== "assets/css/minitrack.css") {
          // body.mt-locked est un état posé par la démo sur <body> : le lire est permis.
          assert.doesNotMatch(selector.replace(/body\.mt-locked\b/g, "body"), /\.mt(?:[\s.:#[>+~-]|$)/, `${sheet} cible MiniTrack : ${selector}`);
        }
        const hides = /(?:^|;)\s*(?:opacity\s*:\s*0(?:[;\s]|$)|visibility\s*:\s*hidden|clip-path\s*:\s*polygon|transform\s*:\s*(?:translate|scale))/;
        if (/\[data-(?:reveal|mask|split)|\.split-line|\.mask__inner/.test(selector) && hides.test(body)) {
          assert.match(selector, /html\.(?:pd-)?anim\b/, `${sheet} : état caché hors .anim : ${selector}`);
        }
      }
    }
  }
});

// Règles CSS (hors commentaires) d'une feuille publiée : [sélecteur, déclarations].
async function cssRules(sheet) {
  const css = (await readFile(path.join(dist, sheet), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) =>
    splitSelectors(selectors).map((s) => [s, body]));
}

test("les messages du formulaire restent masqués tant que le JS ne les affiche pas", async () => {
  const rules = await cssRules("assets/css/portfolio.css");
  const base = rules.filter(([s]) => s === ".form__msg");
  assert.ok(base.some(([, body]) => /display\s*:\s*none/.test(body)), ".form__msg { display: none }");
  for (const [selector, body] of rules.filter(([s]) => /^\.form__msg\.(loading|error|success)$/.test(s))) {
    assert.doesNotMatch(body, /display\s*:\s*(?!none)/, `${selector} ne doit pas afficher le message par défaut`);
  }
});

test("le cadre de MiniTrack ne piège pas le plein écran de la démo", async () => {
  // Ancêtres de #minitrack-app : un contexte d'empilement ou un bloc conteneur ici
  // enferme .mt.is-full (position: fixed; z-index: 9999) sous la nav fixe.
  const frame = /(^|\s)\.(demo-band|demo-wrap|demo-stage)(?:\.[\w-]+)*$/;
  const forbidden = /(?:^|;)\s*(transform|filter|backdrop-filter|perspective|clip-path|will-change|contain|mix-blend-mode|z-index)\s*:/;
  for (const sheet of ["assets/css/portfolio.css", "assets/css/portfolio-details.css", "assets/css/motion.css", "assets/css/tokens.css"]) {
    const rules = await cssRules(sheet);
    for (const [selector, body] of rules.filter(([s]) => frame.test(s))) {
      assert.doesNotMatch(body, forbidden, `${sheet} : ${selector}`);
      if (/isolation\s*:\s*isolate/.test(body) && !/mt-locked/.test(selector)) {
        assert.ok(rules.some(([s, b]) => /body\.mt-locked\b/.test(s) && s.endsWith(selector.trim().split(/\s+/).pop()) && /isolation\s*:\s*auto/.test(b)),
          `${sheet} : ${selector} isole le cadre sans le libérer sous body.mt-locked`);
      }
    }
  }
});

test("MiniTrack garde ses correctifs mobiles (champs 16 px, zones sûres, modale et tiroir plein écran)", async () => {
  const css = (await readFile(path.join(dist, "assets/css/minitrack.css"), "utf8"));
  const rules = await cssRules("assets/css/minitrack.css");
  const has = (pattern, prop) => rules.some(([s, b]) => pattern.test(s) && prop.test(b));
  assert.ok(has(/^\.mt input$/, /font-size\s*:\s*16px/), ".mt input { font-size: 16px } (pas de zoom iOS)");
  assert.ok(has(/^\.mt select$/, /font-size\s*:\s*16px/), ".mt select { font-size: 16px }");
  assert.ok(has(/^\.mt\.is-full$/, /padding\s*:[^;]*env\(safe-area-inset-top\)/), ".mt.is-full dans les zones sûres");
  assert.ok(has(/^\.mt\.is-full \.mt-shell$/, /100dvh\s*-\s*env\(safe-area-inset-top\)/), "coque plein écran en 100dvh moins les zones sûres");
  assert.match(css, /@container \(max-width: 480px\)/, "mise en page téléphone (≤ 480 px)");
  assert.ok(has(/^\.mt-modal__box$/, /height\s*:\s*100%/), "modale plein écran sous 480 px");
  assert.ok(has(/^\.mt-drawer$/, /width\s*:\s*100%/), "tiroir plein écran sous 480 px");
  assert.ok(has(/\.mt-modal__head \.mt-btn--icon$/, /width\s*:\s*44px/), "bouton fermer de 44 px");
  assert.match(css, /\/\* mobile/, "correctifs commentés /* mobile */");
});

test("les primitives d'animation sont posées sur un DOM valide, et jamais autour de la démo", async () => {
  const VARIANTS = new Set(["", "card", "angled", "row", "cross"]);
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    const list = tags(html);
    for (const mask of byAttr(list, "data-mask")) {
      assert.ok(VARIANTS.has(mask.attrs["data-mask"]), `${name} : variante de masque inconnue « ${mask.attrs["data-mask"]} »`);
      if (["row", "cross"].includes(mask.attrs["data-mask"])) continue;
      // Le premier élément enfant doit être le .mask__inner (mis à l'échelle pendant la révélation).
      const next = list.find((t) => t.index > mask.index);
      assert.ok(next && hasClass(next, "mask__inner"), `${name} : [data-mask] sans .mask__inner en premier enfant`);
    }
    for (const split of byAttr(list, "data-split")) {
      assert.ok(/^h[1-6]$|^p$/.test(split.tag), `${name} : [data-split] réservé aux titres et paragraphes (${split.tag})`);
      assert.ok(!("data-reveal" in split.attrs), `${name} : [data-split] et [data-reveal] ne se cumulent pas`);
    }
    if (name === PAGES.systrack) {
      // Aucun ancêtre animé (clip-path ou transform) autour de la démo : plein écran,
      // modale et tiroir de MiniTrack en dépendent.
      const app = byId(list, "minitrack-app")[0];
      const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
      const stack = [];
      const clean = html.slice(0, app.index).replace(/<!--[\s\S]*?-->/g, "");
      for (const [, closing, tag, attrs] of clean.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
        const lower = tag.toLowerCase();
        if (closing) {
          const at = stack.map((s) => s.tag).lastIndexOf(lower);
          if (at >= 0) stack.length = at;
        } else if (!VOID.has(lower) && !attrs.trim().endsWith("/")) {
          stack.push({ tag: lower, attrs });
        }
      }
      assert.ok(stack.some((s) => /\bid="minitrack"/.test(s.attrs)), "pile d'ancêtres cohérente (#minitrack attendu)");
      for (const ancestor of stack) {
        assert.doesNotMatch(ancestor.attrs, /\sdata-(?:mask|split|reveal)\b/, `ancêtre animé de #minitrack-app : <${ancestor.tag}${ancestor.attrs}>`);
      }
    }
  }
  const home = tags(await page(PAGES.home));
  assert.ok(byAttr(home, "data-mask").length >= 1 && byAttr(home, "data-split").length >= 1, "démonstration des primitives sur l'accueil");
});

test("chaque page partage l'habillage commun : nav, menu accessible, horloge, thème, curseur", async () => {
  const SECTIONS = ["hero", "about", "skills", "parcours", "projects", "services", "contact"];
  for (const name of Object.values(PAGES)) {
    const html = await page(name);
    const list = tags(html);
    const prefix = name === PAGES.home ? "" : "index.html";
    const burger = byId(list, "burger")[0];
    assert.equal(burger?.tag, "button", `#burger est un bouton sur ${name}`);
    assert.equal(burger.attrs["aria-controls"], "menu", `#burger[aria-controls=menu] sur ${name}`);
    assert.equal(burger.attrs["aria-expanded"], "false", `#burger[aria-expanded=false] sur ${name}`);
    const menu = byId(list, "menu")[0];
    assert.ok(menu && "data-lenis-prevent" in menu.attrs, `#menu[data-lenis-prevent] sur ${name}`);
    for (const id of SECTIONS) assert.ok(html.includes(`href="${prefix}#${id}"`), `lien de menu vers ${prefix}#${id} sur ${name}`);
    assert.ok(list.some((t) => "data-clock" in t.attrs), `horloge [data-clock] sur ${name}`);
    assert.ok(byClass(list, "nav__theme").every((t) => t.tag === "button" && "aria-pressed" in t.attrs), `bascule de thème accessible sur ${name}`);
    assert.equal(byClass(list, "cursor").length, 2, `.cursor et .cursor--ring sur ${name}`);
    assert.match(html, /<noscript><link rel="stylesheet" href="assets\/css\/nojs\.css" \/><\/noscript>/, `repli sans JS sur ${name}`);
    assert.ok(list.filter((t) => /^(light|dark|auto)$/.test(t.attrs["data-theme"] || "") && !hasClass(t, "mt")).length >= 3, `sections thémées sur ${name}`);
    if (name !== PAGES.home) {
      assert.ok(byClass(list, "nav__back").some((t) => t.attrs.href === "index.html#projects"), `« ← Projets » dans la nav de ${name}`);
      assert.ok(list.some((t) => hasClass(t, "menu__pill") && "aria-current" in t.attrs), `projet courant signalé dans le menu de ${name}`);
    }
  }
});

test("les pages projets suivent le gabarit commun et bouclent par « Projet suivant »", async () => {
  const ORDER = [PAGES.askills, PAGES.erp, PAGES.borne, PAGES.systrack];
  for (const [i, name] of ORDER.entries()) {
    const list = tags(await page(name));
    const slug = { [PAGES.askills]: "askills", [PAGES.erp]: "erp", [PAGES.borne]: "borne", [PAGES.systrack]: "systrack" };
    assert.equal(list.filter((t) => t.tag === "h1").length, 1, `un seul h1 sur ${name}`);
    const meta = byClass(list, "pd-meta")[0];
    assert.ok(meta, `méta Type / Contexte / Stack sur ${name}`);
    const html = await page(name);
    for (const label of ["Type", "Contexte", "Stack"]) assert.ok(html.includes(`<dt>${label}</dt>`), `méta « ${label} » sur ${name}`);
    assert.equal(byClass(list, `vt-${slug[name]}`).filter((t) => hasClass(t, "pd-cover")).length, 1, `visuel héros partagé (.pd-cover.vt-${slug[name]}) sur ${name}`);
    const next = ORDER[(i + 1) % ORDER.length];
    const link = byClass(list, "pd-next__link")[0];
    assert.equal(link?.attrs.href, next, `« Projet suivant » de ${name} vers ${next}`);
    assert.ok("data-transition" in link.attrs, `transition sur « Projet suivant » de ${name}`);
    assert.equal(byClass(list, `vt-${slug[next]}`).length, 1, `visuel du projet suivant partagé sur ${name}`);
  }
  const home = tags(await page(PAGES.home));
  for (const s of ["systrack", "askills", "erp", "borne"]) assert.equal(byClass(home, `vt-${s}`).length, 1, `un seul visuel .vt-${s} sur l'accueil`);
  const motion = await readFile(path.join(dist, "assets/css/motion.css"), "utf8");
  assert.match(motion, /@view-transition\s*\{\s*navigation:\s*auto;?\s*\}/, "View Transitions entre documents activées");
  assert.match(motion, /prefers-reduced-motion: reduce\)\s*\{\s*@view-transition\s*\{\s*navigation:\s*none;?\s*\}/, "désactivées en mouvement réduit");
  await assert.rejects(access(path.join(dist, "assets/css/portfolio-legacy.css")), "design d'origine retiré du build");
});

test("chaque page charge les fondations (jetons, mouvement, Lenis partagé) dans le bon ordre", async () => {
  for (const name of Object.values(PAGES)) {
    const list = tags(await page(name));
    const sheets = list.filter((t) => t.tag === "link" && t.attrs.rel === "stylesheet").map((t) => t.attrs.href);
    const at = (href) => sheets.indexOf(href);
    assert.ok(at("assets/css/tokens.css") >= 0 && at("assets/css/tokens.css") < at("assets/css/portfolio.css"), `tokens.css avant portfolio.css sur ${name}`);
    assert.ok(at("assets/css/motion.css") > at("assets/css/portfolio.css"), `motion.css après les styles de composants sur ${name}`);
    if (at("assets/css/minitrack.css") >= 0) assert.ok(at("assets/css/motion.css") < at("assets/css/minitrack.css"), name);
    // Design d'origine retiré (phase 6) : aucune page ne le charge.
    assert.equal(at("assets/css/portfolio-legacy.css"), -1, `design d'origine encore chargé sur ${name}`);
    if (name !== PAGES.home) assert.equal(at("assets/css/portfolio-details.css"), at("assets/css/portfolio.css") + 1, `portfolio-details.css après portfolio.css sur ${name}`);

    // Les globales (gsap, Lenis) sont des scripts classiques en defer : ils doivent
    // précéder les modules qui les utilisent (même file d'exécution, ordre du document).
    const scripts = list.filter((t) => t.tag === "script");
    const lenisAt = scripts.findIndex((t) => t.attrs.src === "assets/vendor/lenis-1.0.42/lenis.min.js");
    const main = scripts.findIndex((t) => /assets\/js\/portfolio(-details)?\.js$/.test(t.attrs.src));
    assert.ok(lenisAt >= 0 && "defer" in scripts[lenisAt].attrs, `Lenis chargé en defer sur ${name}`);
    assert.equal(scripts[main]?.attrs.type, "module", `script principal en module sur ${name}`);
    assert.ok(lenisAt < main, `Lenis avant le script principal sur ${name}`);
    // Une seule exception, sur l'accueil : la décision de l'intro, qui doit précéder le
    // premier rendu (core/intro-gate.js, minuscule, testé plus bas).
    const blocking = scripts.filter((t) => t.attrs.type !== "module" && !("defer" in t.attrs));
    assert.deepEqual(blocking.map((t) => t.attrs.src), name === PAGES.home ? ["assets/js/core/intro-gate.js"] : [], `scripts différés sur ${name}`);
  }
});

test("l'intro du premier chargement reste un décor court, passable et sans risque pour la page", async () => {
  const html = await page(PAGES.home);
  const list = tags(html);
  // Décision avant le premier rendu : dans le <head>, après les feuilles de style, minuscule.
  const head = html.indexOf("</head>");
  const gate = list.find((t) => t.tag === "script" && t.attrs.src === "assets/js/core/intro-gate.js");
  const lastSheet = list.filter((t) => t.tag === "link" && t.attrs.rel === "stylesheet").at(-1);
  assert.ok(gate && gate.index < head && gate.index > lastSheet.index, "intro-gate.js dans le <head>, après les CSS");
  const gateJs = await readFile(path.join(dist, "assets/js/core/intro-gate.js"), "utf8");
  assert.ok(Buffer.byteLength(gateJs) < 2048, "intro-gate.js reste sous 2 Ko");
  for (const rule of [/sessionStorage/, /prefers-reduced-motion: reduce/, /pointer: fine/, /try\s*\{/, /intro-play/]) {
    assert.match(gateJs, rule, `intro-gate.js : ${rule}`);
  }
  // Écran décoratif en tête de <body>, textes écrits dans le HTML (jamais injectés).
  const screen = byClass(list, "intro");
  assert.equal(screen.length, 1, "un seul écran .intro");
  assert.equal(screen[0].attrs["aria-hidden"], "true", ".intro est aria-hidden");
  assert.ok(screen[0].index > html.indexOf("<body"), ".intro dans le <body>");
  assert.equal(byClass(list, "intro__window").length, 1, "une fenêtre .intro__window");
  for (const text of ["Développeur full-stack", "Paris", "Alternance 2026"]) {
    assert.match(html, new RegExp(`class="intro__frag[^"]*">${text}<`), `fragment « ${text} » écrit dans le HTML`);
  }
  assert.ok(list.some((t) => hasClass(t, "intro__frag") && /data-clock/.test(html.slice(t.index, html.indexOf("</p>", t.index)))), "fragment de l'heure");
  // CSS : masqué par défaut (sans JS), visible seulement sous html.intro-play, filets et mouvement réduit.
  const rules = await cssRules("assets/css/motion.css");
  assert.ok(rules.some(([s, b]) => s === ".intro" && /display\s*:\s*none/.test(b)), ".intro { display: none } par défaut");
  for (const [selector, body] of rules.filter(([, b]) => /display\s*:(?!\s*none)/.test(b))) {
    if (/\.intro\b/.test(selector)) assert.match(selector, /html\.intro-play\b/, `.intro affiché hors html.intro-play : ${selector}`);
  }
  const css = await readFile(path.join(dist, "assets/css/motion.css"), "utf8");
  assert.match(css, /@keyframes intro-failsafe\s*\{\s*to\s*\{[^}]*visibility\s*:\s*hidden/, "filet : l'écran se masque seul");
  assert.match(css, /html\.intro-play \[data-hero\]\s*\{\s*animation\s*:\s*intro-veil\s+[\d.]+s\s*;/, "voile du hero limité dans le temps (animation sans fill-mode)");
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.intro\s*\{\s*display\s*:\s*none\s*!important/, "pas d'intro en mouvement réduit");
  // Durées : ouverture comprise, l'intro tient en 2 s.
  const open = css.match(/animation\s*:\s*intro-open\s+([\d.]+)s\s+\S+\s+([\d.]+)s/);
  assert.ok(open && Number(open[1]) + Number(open[2]) <= 2, `intro ≤ 2 s (${open?.[1]} + ${open?.[2]})`);
  // Le mot interdit n'apparaît nulle part dans les fichiers de l'intro.
  const introJs = await readFile(path.join(dist, "assets/js/core/intro.js"), "utf8");
  for (const [file, text] of [["intro-gate.js", gateJs], ["intro.js", introJs], ["motion.css", css]]) {
    assert.doesNotMatch(text, /preloader/i, file);
  }
});

test("les imports des modules publiés pointent vers des fichiers présents dans dist/", async () => {
  const core = (await readdir(path.join(dist, "assets/js/core"))).map((name) => `assets/js/core/${name}`);
  const modules = ["assets/js/portfolio.js", "assets/js/portfolio-details.js", ...core];
  for (const file of modules) {
    const source = await readFile(path.join(dist, file), "utf8");
    for (const [, specifier] of source.matchAll(/^\s*import\s[^"']*["']([^"']+)["']/gm)) {
      assert.ok(specifier.startsWith("./") || specifier.startsWith("../"), `${file} : import relatif attendu (${specifier})`);
      await access(path.join(dist, path.dirname(file), specifier));
    }
  }
});

test("le CV est publié et accessible depuis l'accueil et chaque page projet", async () => {
    await access(path.join(dist, CV));
    const links = (html) => tags(html).filter((t) => t.tag === "a" && t.attrs.href === CV);
    const home = links(await page(PAGES.home));
    assert.ok(home.length >= 4, `au moins 4 liens vers le CV sur l'accueil (${home.length})`);
    assert.ok(home.some((t) => "download" in t.attrs), "un lien de téléchargement");
    for (const name of PROJECT_PAGES) assert.ok(links(await page(name)).length >= 1, `lien CV sur ${name}`);
    for (const name of Object.values(PAGES)) {
      for (const a of links(await page(name)).filter((t) => t.attrs.target === "_blank")) {
        assert.match(a.attrs.rel || "", /noopener/, `rel="noopener" sur ${name}`);
      }
    }
  });
