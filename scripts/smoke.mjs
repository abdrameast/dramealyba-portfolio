// Smoke test automatisé du site publié (dist/), sans dépendance npm.
// Pilote un navigateur Chromium installé (Edge ou Chrome, en headless) via le
// protocole DevTools, et rejoue le parcours de docs/INVENTAIRE-FONCTIONNEL.md
// à 1440, 768, 390 et 360 px (et la démo SysTrack en paysage 844 × 390), plus
// une passe dédiée à l'intro du premier chargement et deux passes « mouvement
// réduit » et « sans JS ».
//
//   npm run smoke                     → rapport en console (code 1 si ÉCHEC)
//   npm run smoke -- --shots <dossier> → captures pleine page à 1440 et 390 px
//   BROWSER=<chemin> npm run smoke     → autre navigateur Chromium
//
// Aucun envoi réel vers Formspree : les requêtes sont interceptées et simulées.
import { execFileSync, spawn } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPreviewServer } from "./preview.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const shotsDir = args.includes("--shots") ? path.resolve(args[args.indexOf("--shots") + 1] || "docs/captures") : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900, touch: false },
  { name: "768", width: 768, height: 1024, touch: true },
  { name: "390", width: 390, height: 844, touch: true },
  { name: "360", width: 360, height: 740, touch: true }
];
// Téléphone en paysage : la démo SysTrack (façade et plein écran) y est aussi vérifiée.
const LANDSCAPE = { name: "844 paysage", width: 844, height: 390, touch: true, mobile: true };
// Même condition que la façade « Lancer la démo » (portfolio-details.js).
const phoneLike = (vp) => vp.touch && (vp.width < 768 || vp.height <= 540);
const GALLERY_PAGES = ["portfolio-details.html", "portfolio-details-erp.html", "portfolio-details-borne.html"];
const ALL_PAGES = ["index.html", ...GALLERY_PAGES, "portfolio-details-systrack.html"];

/* ------------------------------------------------------------------ */
/*  Navigateur et protocole DevTools                                   */
/* ------------------------------------------------------------------ */
async function launchBrowser() {
  const candidates = [
    process.env.BROWSER,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/microsoft-edge"
  ].filter(Boolean);
  let exe;
  for (const c of candidates) { try { await access(c); exe = c; break; } catch {} }
  if (!exe) throw new Error("Aucun navigateur Chromium trouvé : définissez BROWSER=<chemin>.");
  const profile = await mkdtemp(path.join(tmpdir(), "smoke-"));
  const proc = spawn(exe, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars", "--mute-audio",
    "about:blank"
  ], { stdio: "ignore" });
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100);
    try { port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; } catch {}
  }
  if (!port) { proc.kill(); throw new Error("Le navigateur n'a pas démarré."); }
  return {
    async newPage() {
      const { webSocketDebuggerUrl, id } = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
      const page = await connect(webSocketDebuggerUrl);
      page.close = async () => { page.ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${id}`).catch(() => {}); };
      return page;
    },
    async close() {
      proc.kill();
      await sleep(400);
      await rm(profile, { recursive: true, force: true }).catch(() => {});
    }
  };
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let next = 0;
    const pending = new Map();
    const listeners = new Map();
    const page = {
      ws,
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const id = ++next;
          pending.set(id, { res, rej, method });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      on(event, cb) { listeners.set(event, [...(listeners.get(event) || []), cb]); },
      waitFor(event, timeout = 20000) {
        return new Promise((res, rej) => {
          const timer = setTimeout(() => rej(new Error(`délai dépassé : ${event}`)), timeout);
          const cb = (p) => { clearTimeout(timer); listeners.set(event, listeners.get(event).filter((x) => x !== cb)); res(p); };
          page.on(event, cb);
        });
      },
      async eval(expression) {
        const r = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      }
    };
    ws.onopen = () => resolve(page);
    ws.onerror = reject;
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej, method } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(`${method} : ${msg.error.message}`)) : res(msg.result);
      } else if (msg.method) {
        for (const cb of listeners.get(msg.method) || []) cb(msg.params);
      }
    };
  });
}

/* ------------------------------------------------------------------ */
/*  Outils de page                                                     */
/* ------------------------------------------------------------------ */
// Fonctions injectées dans chaque évaluation (aucun script n'est ajouté au site).
const H = `
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"
    && Number(getComputedStyle(el).opacity) > 0.05;
  const hit = (el) => {
    const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { ok: !!top && (top === el || el.contains(top)), by: top ? (top.id ? "#" + top.id : String(top.className || top.tagName)) : "rien" };
  };
  const scrollAll = async () => {
    const step = Math.round(innerHeight * 0.7);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) { window.scrollTo(0, y); await wait(90); }
    window.scrollTo(0, document.documentElement.scrollHeight); await wait(1400);
  };
`;
const run = (page, body) => page.eval(`(async () => { ${H} ${body} })()`);

async function openPage(browser, url, viewport, { reduced = false, noJs = false, intro = false, until = "Page.loadEventFired", settle = 1300 } = {}) {
  const page = await browser.newPage();
  const errors = [];
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Page.enable");
  page.on("Runtime.exceptionThrown", (p) => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  page.on("Runtime.consoleAPICalled", (p) => { if (p.type === "error") errors.push(p.args.map((a) => a.value ?? a.description).join(" ")); });
  page.on("Log.entryAdded", (p) => { if (p.entry.level === "error") errors.push(p.entry.text); });
  page.on("Page.javascriptDialogOpening", () => page.send("Page.handleJavaScriptDialog", { accept: true }));
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.mobile ?? (viewport.touch && viewport.width < 768)
  });
  await page.send("Emulation.setTouchEmulationEnabled", viewport.touch ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  await page.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }]
  });
  if (noJs) await page.send("Emulation.setScriptExecutionDisabled", { value: true });
  await page.send("Browser.setDownloadBehavior", { behavior: "deny" }).catch(() => {});
  // Formspree : jamais d'envoi réel, réponses simulées.
  page.formspree = { mode: "success", count: 0 };
  await page.send("Fetch.enable", { patterns: [{ urlPattern: "https://formspree.io/*" }] });
  page.on("Fetch.requestPaused", (p) => {
    page.formspree.count++;
    const ok = page.formspree.mode === "success";
    const body = ok ? { ok: true } : { errors: [{ message: "Adresse e-mail invalide (simulation)" }] };
    page.send("Fetch.fulfillRequest", {
      requestId: p.requestId, responseCode: ok ? 200 : 422,
      responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Access-Control-Allow-Origin", value: "*" }],
      body: Buffer.from(JSON.stringify(body)).toString("base64")
    });
  });
  // L'intro (desktop, une fois par session) a sa propre passe (checkIntro) : ailleurs, elle
  // est marquée comme déjà vue pour ne pas recouvrir la page pendant les contrôles.
  if (!intro) await page.send("Page.addScriptToEvaluateOnNewDocument", { source: 'try { sessionStorage.setItem("intro-vue", "1"); } catch (e) {}' });
  const loaded = page.waitFor(until);
  await page.send("Page.navigate", { url });
  await loaded;
  await sleep(settle);
  page.errors = errors;
  return page;
}

// Clic réel (souris ou toucher) au centre de l'élément, une fois qu'il est immobile et
// visible (fin d'une éventuelle révélation) : détecte aussi les recouvrements.
async function tap(page, selector, viewport) {
  const r = await page.eval(`(async () => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null;
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    let last = "", b;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 100));
      b = el.getBoundingClientRect();
      let opacity = 1; for (let p = el; p; p = p.parentElement) opacity *= Number(getComputedStyle(p).opacity);
      const key = Math.round(b.left) + "," + Math.round(b.top);
      if (key === last && opacity > 0.95) break;
      last = key;
    }
    // Page dézoomée (contenu trop large sur mobile) : coordonnées converties vers l'écran.
    const vv = window.visualViewport || { scale: 1, offsetLeft: 0, offsetTop: 0 };
    return { x: (b.left + b.width / 2 - vv.offsetLeft) * vv.scale, y: (b.top + b.height / 2 - vv.offsetTop) * vv.scale, w: b.width }; })()`);
  if (!r || !r.w) return false;
  if (viewport.touch) {
    await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x, y: r.y }] });
    await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y });
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.y, button: "left", clickCount: 1 });
  }
  await sleep(350);
  return true;
}
const escape = async (page) => {
  for (const type of ["keyDown", "keyUp"]) {
    await page.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  }
  await sleep(400);
};

/* ------------------------------------------------------------------ */
/*  Rapport                                                            */
/* ------------------------------------------------------------------ */
// OK · ÉCHEC (fonction cassée) · ÉCART (écart à la cible de la spec, à traiter) · INFO
const results = [];
function report(scope, check, status, detail = "") {
  results.push({ scope, check, status, detail });
  const icon = { OK: "✔", "ÉCHEC": "✖", "ÉCART": "▲", INFO: "·" }[status];
  console.log(`  ${icon} ${check}${detail ? " : " + detail : ""}`);
}
const expect = (scope, check, cond, detail, failStatus = "ÉCHEC") => report(scope, check, cond ? "OK" : failStatus, detail);
function consoleCheck(scope, page) {
  const errors = page.errors.filter((e) => !/GL Driver Message|GPU stall/.test(e));
  expect(scope, "console sans erreur (CSP comprise)", errors.length === 0, errors.slice(0, 3).join(" | ").slice(0, 300));
}
// Sur mobile, un contenu trop large élargit le viewport (la page est dézoomée) :
// on compare donc à la largeur de l'appareil, pas à innerWidth.
async function overflowCheck(scope, page, vp, label = "aucun défilement horizontal") {
  const o = await run(page, `const W = ${vp.width}; const out = [];
    for (const el of $$("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || r.right <= W + 0.5 || getComputedStyle(el).position === "fixed" || el.closest(".marquee, .nav, #menu, .cursor")) continue;
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (getComputedStyle(p).overflowX !== "visible" && p.getBoundingClientRect().right <= W + 0.5) { clipped = true; break; }
      }
      if (clipped) continue;
      if (![...el.children].some((k) => k.getBoundingClientRect().right > W + 0.5)) {
        out.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + (el.className ? "." + String(el.className).trim().split(/\\s+/).join(".") : "")) + " → " + Math.round(r.right) + " px");
      }
    }
    return { sw: document.documentElement.scrollWidth, iw: innerWidth, out: out.slice(0, 3) };`);
  const ok = o.iw === vp.width && o.sw <= vp.width;
  expect(scope, label, ok, ok ? "" : `largeur de page ${Math.max(o.sw, o.iw)} px pour ${vp.width} px : ${o.out.join(", ")}`);
}

/* ------------------------------------------------------------------ */
/*  Menu overlay (commun aux 5 pages)                                  */
/* ------------------------------------------------------------------ */
async function checkMenu(scope, page, vp, anchor = null) {
  await tap(page, "#burger", vp);
  const open = await run(page, `await wait(650); const m = $("#menu"); return { open: m.classList.contains("open"), visible: shown(m),
    expanded: $("#burger").getAttribute("aria-expanded"), focus: m.contains(document.activeElement),
    locked: document.documentElement.classList.contains("menu-open"), inert: !!$("main").inert,
    links: $$("#menu .menu__links a").length, wide: document.documentElement.scrollWidth - innerWidth,
    small: [...m.querySelectorAll("a, button")].filter(shown).filter((e) => e.getBoundingClientRect().height < 43.5).length };`);
  expect(scope, "menu : ouverture par le bouton Menu (7 liens)", open.open && open.visible && open.links === 7, `${open.links} liens`);
  expect(scope, "menu : aria-expanded, focus dans le menu, fond verrouillé et inerte", open.expanded === "true" && open.focus && open.locked && open.inert);
  expect(scope, "menu : cibles ≥ 44 px, aucun débordement", open.small === 0 && open.wide <= 0, `${open.small} cibles trop petites`);
  for (let i = 0; i < 30; i++) {
    for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  }
  expect(scope, "menu : focus piégé (30 tabulations)", await run(page, `return $("#menu").contains(document.activeElement) || document.activeElement === $("#burger");`));
  await escape(page);
  const esc = await run(page, `return { open: $("#menu").classList.contains("open"), focus: document.activeElement === $("#burger"),
    inert: !!$("main").inert, expanded: $("#burger").getAttribute("aria-expanded") };`);
  expect(scope, "menu : Échap ferme et rend le focus au bouton", !esc.open && esc.focus && !esc.inert && esc.expanded === "false");
  if (anchor) {
    await tap(page, "#burger", vp);
    await run(page, `await wait(650); return true;`);
    await tap(page, `#menu a[href="${anchor}"]`, vp);
    const after = await run(page, `await wait(1800); return { open: $("#menu").classList.contains("open"), top: Math.round($("${anchor}").getBoundingClientRect().top) };`);
    expect(scope, `menu : un lien ferme le menu et mène à la section (${anchor})`, !after.open && Math.abs(after.top) < 140, `section à ${after.top} px du haut`);
  }
}

/* ------------------------------------------------------------------ */
/*  Accueil                                                            */
/* ------------------------------------------------------------------ */
async function checkHome(browser, base, vp) {
  const scope = `accueil @${vp.name}`;
  console.log(`\n■ ${scope}`);
  const page = await openPage(browser, base + "/index.html", vp);
  if (!vp.touch) await skipLinkCheck(scope, page);
  const s0 = await run(page, `return {
    anim: document.documentElement.classList.contains("anim"),
    typed: $("#typed").textContent.trim(),
    webgl: !$("#hero-canvas").classList.contains("failed") && !document.body.classList.contains("no-webgl"),
    fallback: shown($(".hero__fallback")),
    badge: (() => { const r = $(".hero__avail").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })(),
    cta: (() => { const r = $(".hero__actions .btn--primary").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })(),
    burger: shown($("#burger")), navCta: shown($(".nav__cta")), clock: shown($(".nav__clock")) ? $("[data-clock]").textContent : null,
    navTheme: getComputedStyle($("#nav")).getPropertyValue("--scheme").trim(), pageTheme: document.documentElement.classList.contains("light") ? "light" : "dark",
    cv: { nav: shown($(".nav__cv")), hero: !!$(".hero__cv a[download]"), about: !!$(".about__cv"), card: $$(".cv-card a").length,
      footer: !!$('#footer a[href$=".pdf"]'), menu: $$("#menu .menu__cv-btn").length },
    cursorHidden: getComputedStyle($(".cursor")).display === "none",
    msgs: $$(".form__msg").filter(shown).map((m) => m.className.replace("form__msg ", "") + "«" + m.textContent.trim().slice(0, 25) + "»"),
    inputFs: Math.min(...$$("#contact-form input, #contact-form textarea").map((i) => parseFloat(getComputedStyle(i).fontSize))),
    small: $$("a.btn, button, .icon-btn, .proj__filter, .parcours__tab, #burger, .nav__icon, .nav__cta, .nav__back, #scroll-top, .footer__col a, .link-arrow")
      .filter(shown).map((e) => [e, e.getBoundingClientRect()])
      .filter(([, r]) => r.width < 43.5 || r.height < 43.5).map(([e, r]) => (e.id ? "#" + e.id : e.className || e.tagName) + " " + Math.round(r.width) + "×" + Math.round(r.height))
  };`);
  consoleCheck(scope, page);
  await overflowCheck(scope, page, vp);
  expect(scope, "amélioration progressive active (html.anim)", s0.anim);
  // Entre deux libellés, le texte est vide un instant : on attend qu'un libellé s'écrive (2 s au plus).
  if (!s0.typed) s0.typed = await run(page, `for (let i = 0; i < 20 && !$("#typed").textContent.trim(); i++) await wait(100); return $("#typed").textContent.trim();`);
  expect(scope, "machine à écrire (#typed)", s0.typed.length > 0, s0.typed);
  report(scope, "hero 3D", s0.webgl ? "OK" : s0.fallback ? "INFO" : "ÉCHEC", s0.webgl ? "WebGL actif" : "repli CSS affiché");
  expect(scope, "badge alternance visible sans défiler", s0.badge, "", "ÉCART");
  expect(scope, "CTA principal visible sans défiler", s0.cta, "", "ÉCART");
  expect(scope, "nav : bouton Menu visible", s0.burger);
  if (vp.width >= 1024) expect(scope, "nav : « Me contacter » visible sur desktop", s0.navCta);
  if (vp.width >= 400) expect(scope, "nav : horloge de Paris", /^PAR \d{2}:\d{2}$/.test(s0.clock || ""), s0.clock || "absente");
  else expect(scope, "nav : horloge masquée sous 400 px", s0.clock === null);
  expect(scope, "nav : thème global sur les sections refondues (data-theme=auto)", s0.navTheme === s0.pageTheme, `${s0.navTheme} / page ${s0.pageTheme}`);
  expect(scope, "CV : liens hero, À propos, carte Contact, pied de page et menu", s0.cv.hero && s0.cv.about && s0.cv.card === 2 && s0.cv.footer && s0.cv.menu === 2, JSON.stringify(s0.cv));
  if (vp.width >= 1024) expect(scope, "CV : pilule dans la nav (desktop)", s0.cv.nav);
  const pdf = await run(page, `const r = await fetch("assets/cv/cv-aly-ba-drame.pdf", { method: "HEAD" });
    return { status: r.status, type: r.headers.get("content-type"), size: Number(r.headers.get("content-length")) };`);
  expect(scope, "CV : PDF servi (application/pdf, moins de 1 Mo)", pdf.status === 200 && /application\/pdf/.test(pdf.type) && pdf.size > 1000 && pdf.size < 1e6,
    `${pdf.status} ${pdf.type} ${pdf.size} o`);
  if (!vp.touch) {
    // Aperçu projet : le survol d'une pilule fait prendre la scène à l'aperçu, qui disparaît ensuite.
    const pillBox = await run(page, `const r = $('.hero__pill[data-preview="erp"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pillBox.x, y: pillBox.y });
    const pv = await run(page, `await wait(700); return { hero: $("#hero").dataset.preview, shown: shown($('[data-preview-panel="erp"]')) };`);
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 20, y: vp.height - 20 });
    const off = await run(page, `await wait(700); return !$("#hero").dataset.preview && !$$("[data-preview-panel]").some(shown);`);
    expect(scope, "hero : aperçu projet au survol d'une pilule, puis retrait", pv.hero === "erp" && pv.shown && off, `aperçu ${pv.hero || "aucun"}`);
  }
  if (vp.touch) expect(scope, "curseur masqué au toucher", s0.cursorHidden);
  else {
    // Curseur à états : apparition au premier mouvement, FOCUS sur un lien.
    const brand = await run(page, `const r = $("#nav .brand").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 300, y: 400 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: brand.x, y: brand.y });
    const c = await run(page, `await wait(300); return { on: document.documentElement.classList.contains("has-cursor"), state: $(".cursor--ring").dataset.state };`);
    expect(scope, "curseur : apparaît au mouvement, état FOCUS sur un lien", c.on && c.state === "FOCUS", `état ${c.state}`);
    // Anneau centré sur le point (et donc sur la souris) une fois l'interpolation finie, à toute échelle.
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 520 });
    // Attente de la fin de l'interpolation (cadence variable selon le rendu), 4 s au plus.
    const a = await run(page, `const c = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      let ring = Infinity; for (let i = 0; i < 40; i++) { await wait(100); const [rx, ry] = c($(".cursor--ring")); const d = Math.hypot(rx - 640, ry - 520); if (Math.abs(d - ring) < 0.5 && d < 3) break; ring = d; }
      const [rx, ry] = c($(".cursor--ring")), [dx, dy] = c($(".cursor:not(.cursor--ring)")); return { ring: Math.round(Math.hypot(rx - 640, ry - 520)), dot: Math.round(Math.hypot(dx - 640, dy - 520)) };`);
    expect(scope, "curseur : anneau et point centrés sur la souris", a.ring <= 2 && a.dot <= 2, `écart anneau ${a.ring} px, point ${a.dot} px`);
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 5, y: vp.height - 5 });
  }
  expect(scope, "messages du formulaire masqués au chargement", s0.msgs.length === 0, s0.msgs.join(", "));
  if (vp.touch) {
    expect(scope, "champs du formulaire ≥ 16 px", s0.inputFs >= 16, `${s0.inputFs} px`, "ÉCART");
    expect(scope, "cibles tactiles ≥ 44 px", s0.small.length === 0, `${s0.small.length} trop petites : ${s0.small.slice(0, 5).join(", ")}`, "ÉCART");
  }

  // Menu overlay (toutes largeurs) : ouverture, focus piégé, Échap, lien
  await checkMenu(scope, page, vp, "#parcours");

  // Nav : pilule au défilement, thème de la section survolée (bandeau sombre)
  const pill = await run(page, `window.scrollTo({ top: $(".marquee").getBoundingClientRect().top + scrollY - 10, behavior: "instant" }); await wait(900);
    const r = $(".nav__inner").getBoundingClientRect();
    return { scrolled: $("#nav").classList.contains("scrolled"), width: Math.round(r.width), radius: parseFloat(getComputedStyle($(".nav__inner")).borderTopLeftRadius),
      theme: getComputedStyle($("#nav")).getPropertyValue("--scheme").trim() };`);
  expect(scope, "nav : pilule de verre après 80 px", pill.scrolled && pill.radius > 100 && pill.width < vp.width, `largeur ${pill.width} px`);
  expect(scope, "nav : thème global au-dessus du bandeau (section refondue)", pill.theme === s0.pageTheme, pill.theme);

  // Bascule de thème (nav dès 768 px, menu en dessous), mémorisée
  const th = await run(page, `const before = document.documentElement.classList.contains("dark") ? "dark" : "light";
    const button = $$(".nav__theme").find(shown) || $(".menu__theme"); button.click(); await wait(150);
    const after = document.documentElement.classList.contains("dark") ? "dark" : "light"; let saved = null; try { saved = localStorage.getItem("theme"); } catch {}
    const pressed = $(".nav__theme").getAttribute("aria-pressed");
    const color = $$('meta[name="theme-color"]').map((m) => m.content); button.click(); await wait(100);
    return { before, after, saved, pressed, color, restored: (document.documentElement.classList.contains("dark") ? "dark" : "light") === before };`);
  expect(scope, "bascule de thème : classe de <html>, choix mémorisé, aria-pressed", th.before !== th.after && th.saved === th.after
    && th.pressed === String(th.after === "dark") && th.restored, `${th.before} → ${th.after} (mémorisé : ${th.saved})`);
  expect(scope, "bascule de thème : theme-color suit le thème choisi", th.color.length === 2 && th.color.every((c) => c === (th.after === "dark" ? "#000000" : "#f3f1ea")), th.color.join(", "));
  await run(page, `try { localStorage.removeItem("theme"); } catch {} window.scrollTo({ top: 0, behavior: "instant" }); await wait(300); return true;`);

  // Onglets Parcours
  await tap(page, '[data-tab="edu"]', vp);
  const tabs = await run(page, `return { edu: shown($('[data-timeline="edu"]')), exp: shown($('[data-timeline="exp"]')),
    aria: $('[data-tab="edu"]').getAttribute("aria-selected"), role: $('[data-tab="edu"]').getAttribute("role") };`);
  expect(scope, "onglets Parcours : bascule vers Formation", tabs.edu && !tabs.exp);
  expect(scope, "onglets Parcours : motif ARIA (role=tab, aria-selected)", tabs.role === "tab" && tabs.aria === "true", "", "ÉCART");
  await tap(page, '[data-tab="exp"]', vp);
  expect(scope, "onglets Parcours : retour à Expérience", await run(page, `return shown($('[data-timeline="exp"]')) && !shown($('[data-timeline="edu"]'));`));

  // Filtres projets
  const counts = {};
  for (const f of ["ecole", "perso", "entreprise", "all"]) {
    await tap(page, `[data-filter="${f}"]`, vp);
    counts[f] = await run(page, `await wait(200); const v = $$(".proj-card").filter((c) => c.getClientRects().length);
      return { n: v.length, ok: v.every((c) => "${f}" === "all" || c.dataset.cat === "${f}") };`);
  }
  expect(scope, "filtres projets", counts.all.n === 5 && counts.ecole.n === 2 && counts.perso.n === 1 && counts.entreprise.n === 2
    && Object.values(counts).every((c) => c.ok), Object.entries(counts).map(([k, v]) => `${k}=${v.n}`).join(" "));

  // Défilement complet : révélations, manifeste, barres, retour en haut
  const s1 = await run(page, `await scrollAll(); return {
    hidden: $$("[data-reveal]").filter((e) => e.getClientRects().length && Number(getComputedStyle(e).opacity) < 0.99).length,
    words: $$("#manifesto-text .w").length, lit: $$("#manifesto-text .w.lit").length,
    bars: $$(".bar__fill").every((b) => b.style.width === b.dataset.pct + "%"),
    top: $("#scroll-top").classList.contains("show") };`);
  expect(scope, "révélations [data-reveal] toutes visibles après défilement", s1.hidden === 0, `${s1.hidden} encore masquées`);
  expect(scope, "manifeste découpé et allumé", s1.words > 5 && s1.lit === s1.words, `${s1.lit}/${s1.words} mots`);
  expect(scope, "barres de compétences remplies", s1.bars);
  // Primitives (phase 3) : neutres une fois jouées, texte d'origine restauré.
  const p = await run(page, `const source = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), "text/html");
    const masks = $$("[data-mask]").filter((m) => !["row", "cross"].includes(m.dataset.mask));
    const splits = $$("[data-split]");
    return {
      masks: masks.length, neutral: masks.filter((m) => m.classList.contains("is-revealed") && getComputedStyle(m).clipPath === "none"
        && !m.getAttribute("style") && getComputedStyle(m.querySelector(".mask__inner")).transform === "none").length,
      splits: splits.length, lines: $$(".split-line").length,
      restored: splits.filter((el, i) => el.innerHTML === source.querySelectorAll("[data-split]")[i]?.innerHTML).length,
      blocks: $$("[data-reveal]").filter((e) => e.getClientRects().length).length,
      // Un transform résiduel n'est admis que s'il appartient à un effet lié au défilement (parallaxe).
      blocksNeutral: $$("[data-reveal]").filter((e) => e.getClientRects().length && e.classList.contains("is-revealed")
        && (!/translate|matrix/.test(e.style.transform) || window.gsap?.getTweensOf(e).some((t) => t.scrollTrigger))).length };`);
  expect(scope, "MaskReveal : masques révélés puis neutres (ni clip-path ni transform)", p.masks > 0 && p.neutral === p.masks, `${p.neutral}/${p.masks}`);
  expect(scope, "titres [data-split] : montée jouée et HTML d'origine restauré", p.splits > 0 && p.lines === 0 && p.restored === p.splits, `${p.restored}/${p.splits} restaurés, ${p.lines} lignes restantes`);
  expect(scope, "blocs [data-reveal] révélés puis neutres", p.blocksNeutral === p.blocks, `${p.blocksNeutral}/${p.blocks}`);
  await overflowCheck(scope, page, vp, "aucun défilement horizontal (après révélations)");
  expect(scope, "bouton retour en haut affiché", s1.top);
  await tap(page, "#scroll-top", vp);
  const y = await run(page, `await wait(2600); return Math.round(scrollY);`);
  expect(scope, "retour en haut", y < 60, `scrollY ${y}`);

  // Formulaire (Formspree simulé)
  const invalid = await run(page, `const f = $("#contact-form"); f.reset(); return f.checkValidity();`);
  await tap(page, '#contact-form button[type="submit"]', vp);
  expect(scope, "formulaire : validation native des champs requis", !invalid && page.formspree.count === 0);
  const fill = `const f = $("#contact-form"); f.name.value = "Test smoke"; f.email.value = "test@example.com";
    f.subject.value = "Smoke test"; f.message.value = "Message de test automatisé (simulation, aucun envoi)."; return true;`;
  await run(page, fill);
  page.formspree.mode = "success";
  await tap(page, '#contact-form button[type="submit"]', vp);
  const ok = await run(page, `await wait(900); return { msgs: $$(".form__msg").filter(shown).map((m) => m.className.split(" ").pop()),
    reset: $("#contact-form").name.value === "", live: $$(".form__msg").some((m) => m.getAttribute("role") === "status" || m.closest("[aria-live]")) };`);
  expect(scope, "formulaire : succès affiché après envoi (simulé)", page.formspree.count === 1 && ok.msgs.join() === "success" && ok.reset, `messages : ${ok.msgs}`);
  expect(scope, "formulaire : messages annoncés (role=status / aria-live)", ok.live, "", "ÉCART");
  await run(page, fill);
  page.formspree.mode = "error";
  await tap(page, '#contact-form button[type="submit"]', vp);
  const ko = await run(page, `await wait(900); return { msgs: $$(".form__msg").filter(shown).map((m) => m.className.split(" ").pop()), text: $(".form__msg.error").textContent };`);
  expect(scope, "formulaire : erreur affichée (simulée)", ko.msgs.join() === "error" && ko.text.length > 0, ko.text);
  if (!vp.touch) {
    // Transition vers une page projet (View Transition ou repli) : arrivée, visuel héros visible, aucun calque résiduel.
    const loaded = page.waitFor("Page.loadEventFired");
    await tap(page, '.proj-row__link[href="portfolio-details.html"]', vp);
    await loaded;
    const t = await run(page, `await wait(1500); return { path: location.pathname, cover: !!$(".pd-cover")?.classList.contains("is-revealed"), layers: $$(".pt-layer").length };`);
    expect(scope, "transition vers une page projet : arrivée, visuel héros affiché", t.path.endsWith("portfolio-details.html") && t.cover && t.layers === 0, JSON.stringify(t));
  }
  await page.close();
}

/* ------------------------------------------------------------------ */
/*  Pages projets                                                      */
/* ------------------------------------------------------------------ */
// Lien d'évitement : premier arrêt du clavier, visible au focus ; Entrée → focus sur le contenu.
async function skipLinkCheck(scope, page) {
  await run(page, `window.scrollTo({ top: 0, behavior: "instant" }); document.activeElement?.blur(); return true;`);
  const key = async (k, code, vk) => { for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: k, code, windowsVirtualKeyCode: vk }); };
  await key("Tab", "Tab", 9);
  const first = await run(page, `await wait(100); const el = document.activeElement, r = el.getBoundingClientRect();
    return { skip: el.classList.contains("skip-link"), visible: r.top >= 0 && r.bottom <= innerHeight && r.height >= 44 };`);
  await key("Enter", "Enter", 13);
  const focus = await run(page, `await wait(600); return document.activeElement?.id || document.activeElement?.tagName;`);
  expect(scope, "lien d'évitement : premier arrêt, visible au focus, mène au contenu", first.skip && first.visible && focus === "contenu", `${JSON.stringify(first)} → ${focus}`);
  await run(page, `window.scrollTo({ top: 0, behavior: "instant" }); document.activeElement?.blur(); await wait(300); return true;`);
}

async function checkProject(browser, base, vp, file, { autoplay = false } = {}) {
  const scope = `${file} @${vp.name}`;
  console.log(`\n■ ${scope}`);
  const page = await openPage(browser, `${base}/${file}`, vp);
  consoleCheck(scope, page);
  await overflowCheck(scope, page, vp);
  if (!vp.touch) await skipLinkCheck(scope, page);
  expect(scope, "défilement fluide partagé (Lenis) actif", await run(page, `return document.documentElement.classList.contains("lenis");`));
  const nav = await run(page, `return { theme: getComputedStyle($("#nav")).getPropertyValue("--scheme").trim(), burger: shown($("#burger")),
    back: !!$('#menu a[href="index.html#projects"]'), backNav: shown($(".nav__back")), current: $("#menu [aria-current='page']")?.textContent };`);
  const pageTheme = await run(page, `return document.documentElement.classList.contains("light") ? "light" : "dark";`);
  expect(scope, "nav commune : bouton Menu, thème global sur le héros", nav.burger && nav.theme === pageTheme, `${nav.theme} / page ${pageTheme}`);
  const pd = await run(page, `return { meta: $$(".pd-meta dt").length, next: $(".pd-next__link")?.getAttribute("href"), cover: !!$(".pd-cover"),
    coverShown: getComputedStyle($(".pd-cover")).clipPath === "none" || $(".pd-cover").classList.contains("is-revealed") };`);
  expect(scope, "gabarit : méta (3), visuel héros, « Projet suivant »", pd.meta === 3 && pd.cover && !!pd.next, `méta ${pd.meta}, suivant → ${pd.next}`);
  expect(scope, "retour aux projets : dans le menu (et dans la nav dès 768 px)", nav.back && (vp.width < 768 || nav.backNav));
  expect(scope, "menu : projet courant signalé (aria-current)", !!nav.current, nav.current || "aucun");
  // Le visuel peut être sous la ligne de flottaison (360 × 740) : il se révèle quand il entre à l'écran.
  const visual = await run(page, `const c = $(".pd-cover"); c.scrollIntoView({ block: "center", behavior: "instant" }); await wait(1800);
    const ok = c.classList.contains("is-revealed") && getComputedStyle(c).clipPath === "none"; window.scrollTo({ top: 0, behavior: "instant" }); await wait(300); return ok;`);
  expect(scope, "visuel héros révélé puis neutre (MaskReveal)", visual);
  await checkMenu(scope, page, vp);
  await tap(page, ".pd-thumb:nth-child(3)", vp);
  const g = await run(page, `const slides = $$(".pd-window__body img"), thumbs = $$(".pd-thumb");
    return { slide: slides.findIndex((s) => s.classList.contains("active")), thumb: thumbs.findIndex((t) => t.classList.contains("active")),
      title: $(".pd-window__title").textContent === thumbs[2].dataset.title, visible: shown(slides[2]),
      thumbSize: Math.round(Math.min(thumbs[0].getBoundingClientRect().width, thumbs[0].getBoundingClientRect().height)) };`);
  expect(scope, "galerie : vignette → image et titre", g.slide === 2 && g.thumb === 2 && g.title && g.visible, JSON.stringify(g));
  if (vp.touch) expect(scope, "galerie : vignettes ≥ 44 px", g.thumbSize >= 44, `${g.thumbSize} px`, "ÉCART");
  if (autoplay) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 2, y: 2 });
    const before = await run(page, `return $$(".pd-window__body img").findIndex((s) => s.classList.contains("active"));`);
    const after = await run(page, `await wait(6600); return $$(".pd-window__body img").findIndex((s) => s.classList.contains("active"));`);
    expect(scope, "galerie : défilement automatique (6 s)", after === (before + 1) % 4, `${before} → ${after}`);
  }
  const s = await run(page, `const anim = document.documentElement.classList.contains("pd-anim"); await scrollAll();
    return { anim, pending: $$("[data-reveal]").filter((e) => !e.classList.contains("in")).length, top: $("#scroll-top").classList.contains("show") };`);
  expect(scope, "révélations (html.pd-anim → .in)", s.anim && s.pending === 0, `${s.pending} non révélées`);
  expect(scope, "bouton retour en haut affiché", s.top);
  await tap(page, "#scroll-top", vp);
  expect(scope, "retour en haut", await run(page, `await wait(2200); return scrollY < 60;`));
  await page.close();
}

/* ------------------------------------------------------------------ */
/*  Page SysTrack et MiniTrack (checklist 8.4)                         */
/* ------------------------------------------------------------------ */
async function checkSysTrack(browser, base, vp) {
  const scope = `systrack @${vp.name}`;
  console.log(`\n■ ${scope}`);
  let page = await openPage(browser, `${base}/portfolio-details-systrack.html#minitrack`, vp);
  consoleCheck(scope, page);
  await overflowCheck(scope, page, vp);
  const a = await run(page, `const app = $("#minitrack-app"); return { top: Math.round($("#minitrack").getBoundingClientRect().top), kids: app.children.length,
    notice: $(".demo-notice").textContent.includes("sans connexion"), lenisPrevent: app.hasAttribute("data-lenis-prevent"),
    width: Math.round(app.getBoundingClientRect().right), inputs: Math.min(...$$("input, select, textarea", app).map((i) => parseFloat(getComputedStyle(i).fontSize))) };`);
  expect(scope, "ancre #minitrack depuis une autre page", Math.abs(a.top) < 140, `${a.top} px`);
  expect(scope, "MiniTrack rendu dans #minitrack-app", a.kids > 0);
  expect(scope, "notice « sans connexion »", a.notice);
  expect(scope, "démo dans la largeur de l'écran", a.width <= vp.width, `bord droit ${a.width} px`);
  expect(scope, "data-lenis-prevent sur #minitrack-app", a.lenisPrevent, "", "ÉCART");
  if (vp.touch) expect(scope, "champs MiniTrack ≥ 16 px", a.inputs >= 16, `${a.inputs} px`, "ÉCART");
  if (!vp.touch) {
    // Curseur personnalisé masqué au-dessus de la démo (curseur natif seul).
    const center = await run(page, `const r = $("#minitrack-app").getBoundingClientRect(); return { x: r.left + r.width / 2, y: Math.max(r.top + 80, 120) };`);
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 20, y: 20 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: center.x, y: center.y });
    const cur = await run(page, `await wait(250); return $(".cursor--ring").dataset.state;`);
    expect(scope, "curseur masqué au-dessus de MiniTrack", cur === "HIDDEN", `état ${cur}`);
    // Molette au-dessus de la démo : le défilement interne reste natif (data-lenis-prevent).
    const box = await run(page, `const app = $("#minitrack-app"); app.querySelector('[data-act="nav"][data-view="movements"]').click(); await wait(400);
      const scroller = [...app.querySelectorAll("*")].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 40 && e.clientHeight > 150);
      if (!scroller) return null; scroller.scrollTop = 0; scroller.scrollIntoView({ block: "center", behavior: "instant" }); await wait(300);
      window.__scroller = scroller; const r = scroller.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, y0: scrollY };`);
    if (box) {
      await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: box.x, y: box.y, deltaX: 0, deltaY: 240 });
      const w = await run(page, `await wait(700); return { inner: window.__scroller.scrollTop, page: Math.round(scrollY - ${box.y0}) };`);
      expect(scope, "molette dans la démo : défilement interne natif", w.inner > 0, `zone interne ${w.inner} px, page ${w.page} px`);
    } else report(scope, "molette dans la démo", "INFO", "aucune zone défilante interne à cette largeur");
  }

  // Façade « Lancer la démo » : au téléphone, la démo en ligne est un aperçu inerte
  // et un toucher ouvre le plein écran existant ; ailleurs, la démo reste en ligne.
  const phone = phoneLike(vp);
  const f = await run(page, `const f = $(".demo-facade"); const app = $("#minitrack-app");
    return { shown: shown(f), inert: app.inert, btn: f ? Math.round($(".demo-facade__btn").getBoundingClientRect().height) : 0 };`);
  if (phone) {
    expect(scope, "façade « Lancer la démo » affichée, démo en ligne inerte", f.shown && f.inert);
    expect(scope, "façade : bouton ≥ 44 px", f.btn >= 44, `${f.btn} px`, "ÉCART");
    await tap(page, ".demo-facade__btn", vp);
    const l = await run(page, `const app = $("#minitrack-app"); await wait(150); return { full: app.classList.contains("is-full"), locked: document.body.classList.contains("mt-locked"),
      inert: app.inert, focus: app.contains(document.activeElement) };`);
    expect(scope, "façade : un toucher ouvre la démo en plein écran", l.full && l.locked && !l.inert, l.focus ? "focus dans la démo" : "focus hors de la démo");
  } else {
    expect(scope, "démo en ligne, sans façade (tablette et desktop)", !f.shown && !f.inert);
  }

  const mt = (body) => run(page, `const app = $("#minitrack-app"); const q = (s) => app.querySelector(s); const qa = (s) => [...app.querySelectorAll(s)];
    const act = async (name, extra = "") => { const el = q('[data-act="' + name + '"]' + extra); if (!el) throw new Error("action absente : " + name + extra); el.click(); await wait(350); return el; };
    const toast = () => (q("[data-toasts]")?.textContent || "").trim(); const cart = () => Number(q("[data-cart-count]")?.textContent || 0);
    ${body}`);
  const step = async (label, body) => {
    try { const r = await mt(body); expect(scope, `démo : ${label}`, r.ok, r.detail || ""); } catch (e) { report(scope, `démo : ${label}`, "ÉCHEC", e.message.slice(0, 160)); }
  };
  await step("changer de projet", `const sel = q('[data-act="project"]'); const before = q("[data-content]").textContent;
    sel.value = "PB"; sel.dispatchEvent(new Event("change", { bubbles: true })); await wait(400);
    const changed = q("[data-content]").textContent !== before; sel.value = "PA"; sel.dispatchEvent(new Event("change", { bubbles: true })); await wait(300);
    return { ok: changed, detail: "contenu mis à jour" };`);
  await step("panier : ajout, tiroir, quantité, validation", `await act("nav", '[data-view="equipments"]'); const c0 = cart(); await act("cart-add");
    const added = cart() === c0 + 1; await act("cart-open"); const open = q("[data-drawer]").classList.contains("is-open");
    const qty = q('[data-drawer] [data-act="cart-set"]'); const q0 = Number(qty.value); await act("cart-inc"); const q1 = Number(q('[data-drawer] [data-act="cart-set"]').value);
    await act("cart-checkout"); const confirm = q("[data-modal]").classList.contains("is-open"); await act("cart-confirm"); await wait(300);
    return { ok: added && open && q1 === q0 + 1 && confirm && cart() === 0, detail: "panier " + c0 + "→" + (c0 + 1) + ", qté " + q0 + "→" + q1 + ", confirmation, panier final " + cart() };`);
  await step("déplier un kit métier", `await act("nav", '[data-view="kits"]'); const c0 = cart(); await act("kit-deploy"); const c1 = cart();
    if (q("[data-drawer]").classList.contains("is-open")) await act("cart-close"); await act("cart-open"); const clear = q('[data-act="cart-clear"]'); if (clear) { clear.click(); await wait(350); } await act("cart-close");
    return { ok: c1 > c0, detail: "panier " + c0 + "→" + c1 };`);
  await step("clôturer une préparation", `await act("nav", '[data-view="preparations"]'); await act("prep-open"); await act("prep-fill");
    const ready = qa('[data-act="prep-status"]').find((x) => /prête/i.test(x.textContent)); if (!ready) throw new Error("bouton « Marquer prête » absent");
    ready.click(); await wait(400); await act("prep-close"); await wait(200);
    const closed = !q('[data-act="prep-close"]') && /clôturée/i.test(toast());
    return { ok: closed, detail: toast().split(/(?=PREP-)/).pop().slice(0, 70) };`);
  await step("ouvrir un ticket RMA", `await act("nav", '[data-view="rma"]'); const n0 = qa('[data-act="rma-del"]').length; await act("rma-new");
    const open = q("[data-modal]").classList.contains("is-open"); const reason = q("[data-modal] textarea"); if (reason) reason.value = "Défaut constaté (smoke test)";
    await act("rma-create"); await wait(300); const n1 = qa('[data-act="rma-del"]').length;
    return { ok: open && n1 === n0 + 1 && !q("[data-modal]").classList.contains("is-open"), detail: "tickets " + n0 + "→" + n1 };`);
  await step("journal d'audit", `await act("nav", '[data-view="audit"]'); const rows = qa("[data-content] .mt-feed li, [data-content] tbody tr").length; return { ok: rows > 0, detail: rows + " entrées" };`);
  await step("rechercher et filtrer les équipements", `await act("nav", '[data-view="equipments"]'); const n0 = qa('[data-act="eq-detail"]').length;
    const input = q('[data-act="eq-search"]'); input.value = "câble"; input.dispatchEvent(new Event("input", { bubbles: true })); await wait(500);
    const n1 = qa('[data-act="eq-detail"]').length; input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); await wait(300);
    return { ok: n1 > 0 && n1 < n0, detail: n0 + " → " + n1 + " résultats" };`);
  await step("QR code d'un équipement", `await act("qr"); const m = q("[data-modal]"); const ok = m.classList.contains("is-open") && !!m.querySelector("svg, canvas, img");
    await act("modal-close"); return { ok, detail: "" };`);
  await step("exporter les 3 CSV", `const blobs = []; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { blobs.push(b); return orig.call(URL, b); };
    const anchorClick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
    try { await act("nav", '[data-view="equipments"]'); await act("export-eq"); await act("nav", '[data-view="movements"]'); await act("export-mov");
      await act("nav", '[data-view="audit"]'); await act("export-audit"); } finally { URL.createObjectURL = orig; HTMLAnchorElement.prototype.click = anchorClick; }
    const texts = await Promise.all(blobs.map((b) => b.text()));
    const ok = texts.length === 3 && texts.every((t) => t.includes(";") && t.split("\\r\\n").length >= 2) && blobs.every((b) => /csv/.test(b.type));
    return { ok, detail: texts.map((t, i) => blobs[i].type + " " + t.split("\\r\\n").length + " lignes").join(", ") };`);
  await step("thème clair/sombre", `const t0 = app.dataset.theme; await act("theme"); const t1 = app.dataset.theme; await act("theme");
    return { ok: t0 !== t1 && app.dataset.theme === t0, detail: t0 + " → " + t1 + " → " + app.dataset.theme };`);

  // Plein écran (clic réel), recouvrement, Échap, sortie par le bouton. Au téléphone,
  // la démo est déjà en plein écran (ouverte par la façade).
  await run(page, `$('#minitrack-app [data-act="nav"][data-view="equipments"]').click(); await wait(300); return true;`);
  if (!phone) await tap(page, '#minitrack-app [data-act="full"]', vp);
  const fs = await run(page, `const app = $("#minitrack-app"); await wait(100); return { full: app.classList.contains("is-full"), locked: document.body.classList.contains("mt-locked"),
    lenisStopped: !document.documentElement.classList.contains("lenis") || document.documentElement.classList.contains("lenis-stopped"),
    covered: ["full", "theme", "reset", "cart-open", "project"].map((n) => [n, app.querySelector('[data-act="' + n + '"]')]).filter(([, e]) => e && e.getClientRects().length)
      .map(([n, e]) => [n, hit(e)]).filter(([, h]) => !h.ok).map(([n, h]) => n + " (sous " + h.by + ")"),
    small: [...app.querySelectorAll(".mt-top button, .mt-nav__item, .mt-head__actions button")].filter(shown)
      .map((e) => [e.dataset.act || e.className.split(" ")[0], e.getBoundingClientRect()]).filter(([, r]) => r.width < 43.5 || r.height < 43.5)
      .map(([n, r]) => n + " " + Math.round(r.width) + "×" + Math.round(r.height)),
    inputs: Math.min(...[...app.querySelectorAll("input, select, textarea")].filter(shown).map((i) => parseFloat(getComputedStyle(i).fontSize))),
    tabbar: (() => { const s = app.querySelector(".mt-side").getBoundingClientRect(), m = app.querySelector(".mt-main").getBoundingClientRect(); return s.top >= m.bottom - 1; })(),
    width: Math.round(app.getBoundingClientRect().width), sw: document.documentElement.scrollWidth };`);
  expect(scope, "plein écran : ouverture", fs.full && fs.locked);
  expect(scope, "plein écran : défilement fluide de la page arrêté", fs.lenisStopped);
  expect(scope, "plein écran : barre de la démo cliquable (rien par-dessus)", fs.covered.length === 0, fs.covered.join(", "));
  if (vp.touch) {
    expect(scope, "plein écran : cibles tactiles ≥ 44 px (barre du haut, navigation, actions)", fs.small.length === 0, fs.small.slice(0, 4).join(", "), "ÉCART");
    expect(scope, "plein écran : champs ≥ 16 px (vue Équipements)", fs.inputs >= 16, `${fs.inputs} px`, "ÉCART");
    expect(scope, "plein écran : occupe l'écran, sans défilement horizontal", fs.width === vp.width && fs.sw <= vp.width, `démo ${fs.width} px, page ${fs.sw} px`);
  }
  if (vp.width <= 480) {
    expect(scope, "téléphone : navigation en barre d'onglets en bas", fs.tabbar);
    const t = await run(page, `const app = $("#minitrack-app"); app.querySelector('[data-act="cart-add"]').click(); await wait(250);
      const toast = app.querySelector("[data-toasts] > *"); const top = app.querySelector(".mt-top").getBoundingClientRect();
      const r = toast ? toast.getBoundingClientRect() : null; app.querySelector('[data-act="cart-open"]').click(); await wait(300);
      const clear = app.querySelector('[data-act="cart-clear"]'); if (clear) { clear.click(); await wait(300); }
      if (app.querySelector("[data-drawer]").classList.contains("is-open")) { app.querySelector('[data-act="cart-close"]').click(); await wait(300); }
      return r ? { ok: r.top >= top.bottom - 1, detail: "notification à " + Math.round(r.top) + " px, barre du haut jusqu'à " + Math.round(top.bottom) + " px" } : { ok: false, detail: "aucune notification" };`);
    expect(scope, "téléphone : notifications sous la barre du haut (sortie jamais masquée)", t.ok, t.detail);
  }
  const m0 = await run(page, `$('#minitrack-app [data-act="qr"]').click(); await wait(300); return $("#minitrack-app [data-modal]").classList.contains("is-open");`);
  if (vp.width <= 480) {
    // Fin de l'animation d'entrée : taille stable, 1,5 s au plus.
    const mb = await run(page, `const app = $("#minitrack-app"); const box = app.querySelector("[data-modal] .mt-modal__box");
      let last = ""; for (let i = 0; i < 15; i++) { const r = box.getBoundingClientRect(); const k = Math.round(r.width) + "x" + Math.round(r.height); if (k === last) break; last = k; await wait(100); }
      const b = box.getBoundingClientRect();
      const c = app.querySelector("[data-modal] .mt-modal__head .mt-btn--icon").getBoundingClientRect();
      return { full: Math.round(b.width) >= ${vp.width} && Math.round(b.height) >= innerHeight - 1, close: Math.round(Math.min(c.width, c.height)), size: Math.round(b.width) + "×" + Math.round(b.height) };`);
    expect(scope, "téléphone : modale plein écran, bouton fermer ≥ 44 px", mb.full && mb.close >= 44, `modale ${mb.size}, fermer ${mb.close} px`);
  }
  await escape(page);
  const e1 = await run(page, `const app = $("#minitrack-app"); return { modal: app.querySelector("[data-modal]").classList.contains("is-open"), full: app.classList.contains("is-full") };`);
  expect(scope, "Échap ferme la modale (plein écran conservé)", m0 && !e1.modal && e1.full);
  const d0 = await run(page, `$('#minitrack-app [data-act="cart-open"]').click(); await wait(300); return $("#minitrack-app [data-drawer]").classList.contains("is-open");`);
  if (vp.width <= 480) {
    const db = await run(page, `await wait(350); const app = $("#minitrack-app"); const d = app.querySelector("[data-drawer]").getBoundingClientRect();
      const c = app.querySelector('[data-drawer] [data-act="cart-close"]').getBoundingClientRect();
      return { full: Math.round(d.left) <= 0 && Math.round(d.width) >= ${vp.width}, close: Math.round(Math.min(c.width, c.height)), size: Math.round(d.width) + "×" + Math.round(d.height) };`);
    expect(scope, "téléphone : tiroir plein écran, bouton fermer ≥ 44 px", db.full && db.close >= 44, `tiroir ${db.size}, fermer ${db.close} px`);
  }
  await escape(page);
  const e2 = await run(page, `return { drawer: $("#minitrack-app [data-drawer]").classList.contains("is-open"), full: $("#minitrack-app").classList.contains("is-full") };`);
  expect(scope, "Échap ferme le tiroir (plein écran conservé)", d0 && !e2.drawer && e2.full);
  const hiddenDrawer = await run(page, `await wait(450); const d = $("#minitrack-app [data-drawer]"); d.querySelector("button")?.focus();
    return getComputedStyle(d).visibility === "hidden" && !d.contains(document.activeElement);`);
  expect(scope, "tiroir fermé hors d'atteinte du clavier (A17)", hiddenDrawer, "", "ÉCART");
  await escape(page);
  const e3 = await run(page, `return { full: $("#minitrack-app").classList.contains("is-full"), locked: document.body.classList.contains("mt-locked"),
    lenis: !document.documentElement.classList.contains("lenis-stopped") };`);
  expect(scope, "Échap quitte le plein écran et rend le défilement", !e3.full && !e3.locked && e3.lenis, e3.lenis ? "" : "Lenis encore arrêté");
  const facadeBack = `const app = $("#minitrack-app"); return { full: app.classList.contains("is-full"), locked: document.body.classList.contains("mt-locked"),
    facade: shown($(".demo-facade")), inert: app.inert, focus: document.activeElement === $(".demo-facade__btn") };`;
  if (phone) {
    const fb = await run(page, facadeBack);
    expect(scope, "façade revenue après Échap, focus sur « Lancer la démo »", fb.facade && fb.inert && fb.focus);
    // Aller-retour au doigt : façade → plein écran → bouton de sortie (Échap n'existe pas au téléphone).
    await tap(page, ".demo-facade__btn", vp);
    const inFull = await run(page, `await wait(150); return $("#minitrack-app").classList.contains("is-full");`);
    await tap(page, '#minitrack-app [data-act="full"]', vp);
    const out = await run(page, facadeBack);
    expect(scope, "plein écran : aller-retour au doigt (façade, puis bouton de sortie)", inFull && !out.full && !out.locked && out.facade && out.inert && out.focus);
  } else {
    const btn = await run(page, `const b = $('#minitrack-app [data-act="full"]'); b.click(); await wait(300); const inFull = $("#minitrack-app").classList.contains("is-full");
      $('#minitrack-app [data-act="full"]').click(); await wait(300); return inFull && !$("#minitrack-app").classList.contains("is-full") && !document.body.classList.contains("mt-locked");`);
    expect(scope, "plein écran : aller-retour par le bouton", btn);
  }
  await step("réinitialiser", `await act("nav", '[data-view="equipments"]'); await act("cart-add"); await act("reset"); await wait(300);
    return { ok: cart() === 0 && /réinitialis/i.test(toast()), detail: toast().slice(0, 70) };`);
  // Défilement instantané : en headless, un défilement « smooth » natif peut ne jamais démarrer.
  const scroll = await run(page, `const y0 = scrollY; window.scrollBy({ top: 400, behavior: "instant" }); await wait(300); return { moved: scrollY !== y0, overflow: getComputedStyle(document.body).overflow };`);
  expect(scope, "page défilable après la démo", scroll.moved && scroll.overflow !== "hidden", `overflow ${scroll.overflow}`);
  await page.close();
}

/* ------------------------------------------------------------------ */
/*  Passes « mouvement réduit » et « sans JavaScript »                 */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  Intro du premier chargement (desktop à pointeur fin, une fois par  */
/*  session) : couverture, géométrie, durée, passage, cas sans intro.  */
/* ------------------------------------------------------------------ */
const INTRO_ON = (page) => run(page, `return document.documentElement.classList.contains("intro-play") && !!$(".intro");`);
const INTRO_OFF = (page) => run(page, `return !document.documentElement.classList.contains("intro-play") && !shown($(".intro"));`);
// Fragments aux quatre temps (animations recalées puis rendues à leur instant réel) :
// dans l'écran, hors de la fenêtre, sans se chevaucher.
const INTRO_GRID = `if (!$(".intro__window")) return [false];
  const anims = document.getAnimations().filter((a) => /^intro-(frag|open)/.test(a.animationName));
  const saved = anims.map((a) => a.currentTime);
  const inter = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const steps = [];
  for (const t of [100, 380, 630, 880]) {
    anims.forEach((a) => { a.currentTime = t; });
    const win = $(".intro__window").getBoundingClientRect();
    const boxes = $$(".intro__frag").filter((f) => Number(getComputedStyle(f).opacity) > 0.5).map((f) => f.getBoundingClientRect());
    steps.push(boxes.length >= 3 && boxes.every((b) => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && !inter(b, win))
      && boxes.every((b, i) => boxes.every((c, j) => i === j || !inter(b, c))));
  }
  anims.forEach((a, i) => { a.currentTime = saved[i]; });
  return steps;`;

async function checkIntro(browser, base) {
  const desk = VIEWPORTS[0];
  const scope = `intro @${desk.name}`;
  console.log(`\n■ ${scope}`);
  const early = { intro: true, until: "Page.domContentEventFired", settle: 0 };

  // 1. Premier chargement : l'écran couvre toute la page, la fenêtre est centrée, le hero attend.
  let page = await openPage(browser, base + "/index.html", desk, early);
  expect(scope, "premier chargement : intro jouée", await INTRO_ON(page));
  const s = await run(page, `const screen = $(".intro"); if (!screen || !$(".intro__window")) return { gone: true }; const w = $(".intro__window").getBoundingClientRect();
    return { covers: [[5, 5], [innerWidth - 5, 5], [innerWidth / 2, 40], [5, innerHeight - 5], [innerWidth / 2, innerHeight / 2]]
        .every(([x, y]) => screen.contains(document.elementFromPoint(x, y))),
      above: Number(getComputedStyle(screen).zIndex) > Number(getComputedStyle($("#nav")).zIndex),
      decor: screen.getAttribute("aria-hidden") === "true" && !screen.querySelector("a, button, input, [tabindex]"),
      centered: Math.abs(w.left + w.width / 2 - innerWidth / 2) < 2 && Math.abs(w.top + w.height / 2 - innerHeight / 2) < 2,
      veiled: $$("[data-hero]").every((e) => Number(getComputedStyle(e).opacity) < 0.05),
      flag: sessionStorage.getItem("intro-vue") === "1" };`);
  expect(scope, "l'écran couvre la page (nav comprise)", s.covers && s.above);
  expect(scope, "écran décoratif : aria-hidden, rien de focusable", s.decor);
  expect(scope, "fenêtre centrée, texte du hero en attente", s.centered && s.veiled);
  expect(scope, "intro marquée comme vue pour la session", s.flag);
  const grid = await run(page, INTRO_GRID);
  expect(scope, "fragments : dans l'écran, hors de la fenêtre, sans chevauchement", grid.every(Boolean), grid.join(" "));

  // 2. Fin : 2 s au plus depuis la première image, puis entrée du hero et page utilisable.
  const e = await run(page, `while ($(".intro")) await wait(20);
    const end = performance.now(), fp = (performance.getEntriesByName("first-paint")[0] || { startTime: 0 }).startTime;
    await wait(2300);
    const c = getComputedStyle($(".hero__canvas"));
    return { duration: Math.round(end - fp), play: document.documentElement.classList.contains("intro-play"),
      scene: c.translate === "none" && c.scale === "none", hero: $$("[data-hero]").every((x) => Number(getComputedStyle(x).opacity) > 0.99) };`);
  expect(scope, "intro terminée en 2 s au plus après la première image", e.duration <= 2000, `${e.duration} ms`, "ÉCART");
  expect(scope, "écran retiré, nœud 3D à sa place", !e.play && e.scene);
  expect(scope, "entrée du hero jouée après l'intro", e.hero);
  await tap(page, "#burger", desk);
  expect(scope, "menu utilisable après l'intro", await run(page, `return $("#burger").getAttribute("aria-expanded") === "true";`));
  await escape(page);
  consoleCheck(scope, page);
  const reloaded = page.waitFor("Page.domContentEventFired");
  await page.send("Page.reload", {});
  await reloaded;
  expect(scope, "rechargement dans la session : pas d'intro", await INTRO_OFF(page));
  await page.close();

  // 3. Petit écran desktop : la grille tient encore.
  page = await openPage(browser, base + "/index.html", { name: "1024", width: 1024, height: 640, touch: false }, early);
  const small = await run(page, INTRO_GRID);
  expect(scope, "1024 × 640 : fragments dans l'écran, hors de la fenêtre", (await INTRO_ON(page)) && small.every(Boolean), small.join(" "));
  await page.close();

  // 4. Passable au clic (sans activer ce qui est dessous) et au clavier.
  for (const how of ["clic", "clavier"]) {
    page = await openPage(browser, base + "/index.html", desk, { ...early, settle: 300 });
    const playing = await INTRO_ON(page);
    const t0 = Date.now();
    if (how === "clic") {
      for (const type of ["mousePressed", "mouseReleased"]) {
        await page.send("Input.dispatchMouseEvent", { type, x: desk.width / 2, y: desk.height / 2, button: "left", clickCount: 1 });
      }
    } else {
      for (const type of ["keyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    }
    const r = await run(page, `for (let i = 0; i < 80 && $(".intro"); i++) await wait(10);
      return { gone: !$(".intro"), still: location.pathname.endsWith("/index.html") && !location.hash && $("#burger").getAttribute("aria-expanded") === "false" };`);
    expect(scope, `passable au ${how}`, playing && r.gone && r.still, `${Date.now() - t0} ms`);
    await page.close();
  }

  // 5. Jamais d'intro : toucher (téléphone, tablette), mouvement réduit, ancre, venue d'une page du site.
  for (const [label, vp, url, opts] of [
    ["téléphone 390 (toucher)", VIEWPORTS[2], "/index.html", {}],
    ["tablette 768 (toucher)", VIEWPORTS[1], "/index.html", {}],
    ["mouvement réduit", desk, "/index.html", { reduced: true }],
    ["ancre dans l'adresse", desk, "/index.html#contact", {}]
  ]) {
    page = await openPage(browser, base + url, vp, { ...early, settle: 100, ...opts });
    expect(scope, `pas d'intro : ${label}`, await INTRO_OFF(page));
    await page.close();
  }
  page = await openPage(browser, base + "/portfolio-details.html", desk, { intro: true, settle: 300 });
  const back = page.waitFor("Page.domContentEventFired");
  await page.eval(`location.href = "index.html"; 1`);
  await back;
  expect(scope, "pas d'intro : venue d'une page du site", await INTRO_OFF(page));
  await page.close();
}

async function checkReduced(browser, base, vp) {
  const scope = `mouvement réduit @${vp.name}`;
  console.log(`\n■ ${scope}`);
  const page = await openPage(browser, base + "/index.html", vp, { reduced: true });
  const r = await run(page, `const t1 = $("#typed").textContent; await wait(1500); return {
    anim: document.documentElement.classList.contains("anim"), lenis: document.documentElement.classList.contains("lenis"),
    hidden: $$("[data-reveal]").filter((e) => e.getClientRects().length && Number(getComputedStyle(e).opacity) < 0.99).length,
    bars: $$(".bar__fill").every((b) => b.style.width === b.dataset.pct + "%"),
    lit: $$("#manifesto-text .w").every((w) => w.classList.contains("lit")), typedFrozen: t1 === $("#typed").textContent,
    primitives: $$(".split-line").length === 0 && $$("[data-mask]").every((m) => getComputedStyle(m).clipPath === "none"
      && getComputedStyle(m.querySelector(".mask__inner") || m).transform === "none") };`);
  consoleCheck(scope, page);
  expect(scope, "pas de Lenis", !r.lenis);
  expect(scope, "contenu entièrement visible", !r.anim && r.hidden === 0, `${r.hidden} masqués`);
  expect(scope, "barres remplies d'office", r.bars);
  expect(scope, "manifeste entièrement allumé", r.lit);
  expect(scope, "primitives inactives (ni découpage, ni masque)", r.primitives);
  expect(scope, "pas de curseur personnalisé", await run(page, `return getComputedStyle($(".cursor--ring")).display === "none";`));
  expect(scope, "machine à écrire figée", r.typedFrozen, "", "ÉCART");
  await page.close();
}

async function checkNoJs(browser, base, vp) {
  const scope = `sans JS @${vp.name}`;
  console.log(`\n■ ${scope}`);
  let page = await openPage(browser, base + "/index.html", vp, { noJs: true });
  await page.send("Emulation.setScriptExecutionDisabled", { value: false });
  const r = await run(page, `return {
    hidden: $$("[data-reveal], [data-hero]").filter((e) => e.getClientRects().length && Number(getComputedStyle(e).opacity) < 0.99).length,
    role: $("#typed").textContent.trim(), form: $("#contact-form").getAttribute("action") === "https://formspree.io/f/xnjowgel" && $("#contact-form").method === "post",
    msgs: $$(".form__msg").filter(shown).map((m) => m.className.split(" ").pop()), sections: $$("main section").filter(shown).length,
    bars: $$(".bar__fill").filter((b) => b.getBoundingClientRect().width > 0).length, total: $$(".bar__fill").length,
    primitives: $$(".split-line").length === 0 && $$("[data-mask]").every((m) => getComputedStyle(m).clipPath === "none") };`);
  expect(scope, "primitives inactives : masques et titres visibles tels quels", r.primitives);
  expect(scope, "menu affiché en navigation en ligne, bouton Menu masqué", await run(page,
    `return shown($("#menu")) && !shown($("#burger")) && $$("#menu .menu__links a").filter(shown).length === 7;`));
  expect(scope, "accueil : tout le contenu visible", r.hidden === 0 && r.sections >= 7, `${r.hidden} masqués, ${r.sections} sections`);
  expect(scope, "écran d'intro masqué", await run(page, `return !shown($(".intro"));`));
  expect(scope, "formulaire en POST natif vers Formspree", r.form);
  expect(scope, "messages du formulaire masqués", r.msgs.length === 0, r.msgs.join(", "));
  expect(scope, "ligne de rôle du hero renseignée", r.role.length > 0, "vide sans JS (texte injecté par JS)", "ÉCART");
  expect(scope, "barres de compétences lisibles", r.bars === r.total, `${r.bars}/${r.total} remplies`, "ÉCART");
  await page.close();
  page = await openPage(browser, base + "/portfolio-details.html", vp, { noJs: true });
  await page.send("Emulation.setScriptExecutionDisabled", { value: false });
  expect(scope, "page projet : contenu et première image visibles", await run(page,
    `return $$("[data-reveal]").every((e) => Number(getComputedStyle(e).opacity) > 0.99) && shown($(".pd-window__body img.active"));`));
  await page.close();
  page = await openPage(browser, base + "/portfolio-details-systrack.html", vp, { noJs: true });
  await page.send("Emulation.setScriptExecutionDisabled", { value: false });
  expect(scope, "SysTrack : notice et message <noscript> visibles", await run(page,
    `return shown($(".demo-notice")) && document.body.innerText.includes("Activez JavaScript");`));
  await page.close();
}

/* ------------------------------------------------------------------ */
/*  Captures pleine page                                               */
/* ------------------------------------------------------------------ */
async function captures(browser, base) {
  await mkdir(shotsDir, { recursive: true });
  for (const vp of [VIEWPORTS[0], VIEWPORTS[2]]) {
    for (const file of ALL_PAGES) {
      // Mouvement réduit : état final des animations, rendu déterministe.
      const page = await openPage(browser, `${base}/${file}`, vp, { reduced: true });
      await run(page, `await scrollAll(); window.scrollTo(0, 0); await wait(600); return true;`);
      const height = await run(page, `return document.documentElement.scrollHeight;`);
      const chunk = 6000;
      const parts = Math.ceil(height / chunk);
      for (let i = 0; i < parts; i++) {
        const y = i * chunk;
        const { data } = await page.send("Page.captureScreenshot", {
          format: "webp", quality: 72, captureBeyondViewport: true,
          clip: { x: 0, y, width: vp.width, height: Math.min(chunk, height - y), scale: 1 }
        });
        const name = `${file.replace(".html", "")}-${vp.name}${parts > 1 ? "-" + (i + 1) : ""}.webp`;
        await writeFile(path.join(shotsDir, name), Buffer.from(data, "base64"));
        console.log(`  capture ${name} (${vp.width}×${Math.min(chunk, height - y)})`);
      }
      await page.close();
    }
  }
}

/* ------------------------------------------------------------------ */
execFileSync(process.execPath, [path.join(root, "scripts/build.mjs")], { stdio: "ignore" });
const server = createPreviewServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launchBrowser();
try {
  if (shotsDir) {
    await captures(browser, base);
  } else {
    for (const vp of VIEWPORTS) {
      await checkHome(browser, base, vp);
      for (const file of GALLERY_PAGES) await checkProject(browser, base, vp, file, { autoplay: vp.name === "1440" && file === GALLERY_PAGES[0] });
      await checkSysTrack(browser, base, vp);
    }
    await checkSysTrack(browser, base, LANDSCAPE);
    await checkIntro(browser, base);
    for (const vp of [VIEWPORTS[0], VIEWPORTS[2]]) await checkReduced(browser, base, vp);
    for (const vp of [VIEWPORTS[0], VIEWPORTS[2]]) await checkNoJs(browser, base, vp);
    const count = (s) => results.filter((r) => r.status === s).length;
    console.log(`\nBilan : ${count("OK")} OK · ${count("ÉCHEC")} ÉCHEC · ${count("ÉCART")} ÉCART · ${count("INFO")} INFO`);
    if (args.includes("--json")) await writeFile(args[args.indexOf("--json") + 1], JSON.stringify(results, null, 2));
    process.exitCode = count("ÉCHEC") ? 1 : 0;
  }
} finally {
  await browser.close();
  server.close();
}
