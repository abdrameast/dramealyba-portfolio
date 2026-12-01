# Inventaire fonctionnel : ce que la refonte ne doit pas casser

Référence de non-régression de la refonte « metalab ». Chaque fonctionnalité y figure avec ses fichiers, ses points d'accroche (sélecteurs, classes, attributs que le JS ou les tests utilisent) et son parcours de test manuel, sur desktop **et** sur mobile.

- **État de départ** : branche `refonte-metalab`, créée depuis `main` (`c600ad5`) le 30/11/2026. `npm test` : **6/6 verts** avant toute modification.
- **Après la phase 1** : 16 tests, dont 15 verts et 1 `todo` (le CV, attendu en phase 5).
- **Après la phase 2** : 18 tests, dont 17 verts et 1 `todo`.
- **Après les correctifs A1 et A2** : 20 tests, dont 19 verts et 1 `todo`.
- **Après la phase 3** : 21 tests, dont 20 verts et 1 `todo`.
- **Après la phase 4** : 22 tests, dont 21 verts et 1 `todo`.
- **Après la phase 5** : 22 tests, **tous verts** (le test du CV compris, plus aucun `todo`).
- **Après la phase 6** : 23 tests, tous verts.
- **Après la phase 7** : 24 tests, tous verts.
- **Après la phase 8** : 25 tests, tous verts.
- **Après la phase 9** : 27 tests, tous verts.
- **Après les retours de phase 9** : 30 tests, tous verts.
- Les anomalies constatées avant refonte sont listées à la fin du document (section 5), avec la phase où elles seront traitées.

---

## 1. Comment vérifier

| Étape | Commande | Ce qu'elle couvre |
|---|---|---|
| Tests | `npm test` | Sécurité et CSP, build, CSV, **points d'accroche** (`tests/caracterisation.test.mjs`) |
| Build | `npm run build` | Génère `dist/` (liste blanche de `scripts/build.mjs`) |
| Smoke test automatisé | `npm run smoke` | Le parcours de la section 3 à 1440, 768, 390 et 360 px, plus deux passes « mouvement réduit » et « sans JS » (Edge ou Chrome installé, headless, sans dépendance npm). Code de sortie 1 en cas d'`ÉCHEC`. |
| Captures | `npm run smoke -- --shots docs/captures/<dossier>` | Captures pleine page des 5 pages à 1440 et 390 px |
| Prévisualisation | `npm run preview` | http://127.0.0.1:8124, avec les en-têtes de `vercel.json` (CSP comprise) |

Statuts du smoke test : `OK`, `ÉCHEC` (fonction cassée), `ÉCART` (écart à la cible de la refonte, à traiter dans une phase), `INFO`.

Le smoke test **ne contacte jamais Formspree** : il intercepte la requête et simule une réponse (succès puis erreur). Il ne remplace pas :
- l'envoi réel du formulaire (phase 5) ;
- les essais sur un vrai iPhone (Safari) et un vrai Android (Chrome) avant la mise en ligne ;
- la vérification visuelle.

**Largeurs de validation** : 1440 px (desktop), 768 × 1024 (tablette), 390 × 844 et 360 × 740 (téléphones). Ajouter 414 × 896 et 844 × 390 (paysage) pour la validation de composant. Repère dans les DevTools : *Toggle device toolbar* (Ctrl+Maj+M).

---

## 2. Fonctionnalités et points d'accroche

### 2.1 Accueil (`index.html`, `assets/js/portfolio.js`, `assets/css/portfolio.css`)

| Fonctionnalité | Points d'accroche | Comportement actuel |
|---|---|---|
| **Formulaire de contact** | `#contact-form`, `action="https://formspree.io/f/xnjowgel" method="POST"`, champs `name` (`autocomplete="name"`), `email` (type `email`, `autocomplete="email"`, `inputmode="email"`), `subject`, `message` (tous `required`, chacun avec son `<label for>`), `#contact-privacy` + `aria-describedby`, `.form__msg.loading` / `.error` / `.success` dans `.form__status[role=status][aria-live=polite]`, `button[type=submit]` | **Avec JS** : `fetch` POST (`Accept: application/json`), bouton désactivé pendant l'envoi, puis message de succès et `reset()`, ou message d'erreur. **Sans JS** : POST natif vers Formspree. Messages masqués par défaut ; champs à 16 px. |
| **Onglets Parcours** | `.parcours__tab[data-tab="exp\|edu"]` (`role="tab"`, `aria-selected`, `aria-controls`, `tabindex` itinérant), `[data-timeline="exp\|edu"]` (`role="tabpanel"`), `role="tablist"`, classe `.active`, `html.js` | Un clic ou les flèches (et Début / Fin) basculent la frise, puis `ScrollTrigger.refresh()`. Sans JS : les deux frises sont affichées et les onglets masqués. |
| **Filtres projets** | `.proj__filter[data-filter="all\|entreprise\|ecole\|perso"]`, `.proj-card[data-cat]`, classe `.hide` | Tout : 5 cartes. Entreprise : 2 (SysTrack, Askills). École : 2 (ERP, Borne). Personnel : 1 (Pylote). |
| **Machine à écrire** | `#typed` (premier libellé « Développeur full-stack » écrit dans le HTML), `.caret` | 4 libellés en boucle après 1,2 s (« Développeur full-stack », « Ingénieur logiciel en apprentissage », « Étudiant en Licence Informatique », « Créateur de solutions numériques ») ; figée sur le premier libellé en mouvement réduit et sans JS. |
| **Manifeste mot à mot** | `#manifesto-text`, découpage en `span.w` / `.lit` | Découpe en mots au chargement ; allumage au défilement (`scrub`), ou tout allumé si GSAP est absent ou en mouvement réduit. |
| **Barres de compétences** | `.bar__fill[data-pct]` (6 barres, `style="--pct: …"`) | Remplies d'office (CSS), sans pourcentage affiché ; sous `html.anim`, elles partent de 0 et se remplissent au défilement (largeur posée en JS). |
| **Hero 3D et repli** | `#hero-canvas` (module `hero3d.js`, Three 0.160), `assets/js/logo-ad.js` (contours du monogramme), `.hero__fallback`, `.failed`, `body.no-webgl` | Monogramme « AD » extrudé en chrome, éclairé par un studio PMREM généré dans Three.js ; balancement doux et parallaxe au pointeur ; sur grand écran, il se cale dans l'espace libre entre le texte et les projets (ou au-dessus des projets de 1024 à 1279 px). Scène construite hors de l'évaluation du module ; WebGL logiciel : rendu allégé sans PMREM. Boucle arrêtée hors écran et onglet masqué ; pose fixe en mouvement réduit. Repli : image fixe du logo chromé (`assets/img/logo-ad.webp`), aussi utilisée dans la fenêtre du menu. |
| **Intro du premier chargement** (phase 8) | `<script src="assets/js/core/intro-gate.js">` dans le `<head>` (seul script non différé), `html.intro-play`, `.intro[aria-hidden]` > `.intro__window` et `.intro__frag--1…4` (dont `[data-clock]`), `sessionStorage["intro-vue"]` ; `core/intro.js` (`introDone`), animations CSS de `motion.css` | Desktop à pointeur fin (≥ 768 px), une fois par session : fond inversé, fenêtre centrée sur le nœud 3D, fragments qui sautent entre les coins d'une grille invisible, puis ouverture plein écran ; l'entrée du hero (`[data-hero]`) suit. 1,8 s, passable au clic, au clavier ou à la molette. Jamais au toucher, en mouvement réduit, avec une ancre, au rechargement ni en venant d'une autre page du site. Sans JS : `display: none`. Filets CSS : l'écran se masque seul à 2,3 s et le voile du hero tombe à 2,4 s, même si les modules échouent. |
| **Aperçus projets** (phase 5) | `.hero__pill[data-preview]`, `[data-preview-panel]`, `.hero[data-preview]`, `.preview.is-active`, `.hero__demo` | Desktop à pointeur fin : au survol ou au focus d'une pilule, l'aperçu du projet prend la scène, puis disparaît. Au toucher : pilules simples, visuels dans la section Projets. |
| **Menu overlay** (phase 4, 5 pages) | `#burger` (bouton « Menu » ↔ « Fermer », `aria-controls="menu"`, `aria-expanded`), `#menu` (`.menu`, `.open`, `data-lenis-prevent`), `.menu__links` (liens 01–07), `.menu__projects` (`.menu__pill`, `aria-current` sur le projet courant), `.menu__card`, `.menu__foot`, `html.menu-open` ; `core/nav.js` | Plein écran en thème inversé, à toutes les largeurs (desktop en 3 colonnes). Focus sur le premier lien puis piégé (bouton Fermer ↔ éléments du menu) ; fermeture par le bouton, Échap ou un lien, avec retour du focus au bouton ; reste de la page `inert` ; défilement verrouillé (Lenis arrêté). Sans JS (`nojs.css`) : navigation en ligne en haut de page. |
| **Ancres et défilement fluide** | interception de `a[href^="#"]`, `scrollToTarget` (Lenis `scrollTo`, `offset: -10`) | Instance Lenis 1.0.42 **partagée** (`assets/js/core/lenis.js`, depuis la phase 2) : `lerp: .1`, défilement natif au toucher, désactivée en mouvement réduit, synchronisée avec `ScrollTrigger.update` par `gsap.ticker`. |
| **Nav, progression, lien actif, retour en haut** | `#nav` (`.scrolled` au-delà de **80 px**, `.light` / `.dark` selon la section survolée), `[data-clock]`, `.nav__theme` (`aria-pressed`), `.nav__contact`, `.nav__cta`, sections `main > [data-theme]` et `footer[data-theme]`, lien actif `#menu .menu__links a.active` (`aria-current`), `.scroll-progress`, `#scroll-top.show` (au-delà de 600 px) ; `core/nav.js`, `core/theme.js` | Barre transparente en haut, pilule de verre au défilement (pleine largeur moins les marges sur mobile) ; horloge de Paris ; thème clair / sombre mémorisé (effet visible limité au menu tant que les sections ne sont pas refondues). |
| **Verre liquide de la nav** | `.nav__glass` (calque vide, `aria-hidden`) dans `.nav__inner`, `html.liquid-glass` + `html.glass-backdrop` (Chromium) ou `html.glass-element` (Firefox), filtre SVG `#glass-lens` (`svg.glass-defs`, ajouté par JS), `main#contenu` et `footer#footer` (lus par Firefox) ; `assets/js/core/glass.js` | Desktop à pointeur fin (≥ 1024 px) : la pilule réfracte la page en direct. Bord courbe qui ramène le contenu voisin, centre net, aberration chromatique (un déplacement par canal), teinte et filet lumineux selon le thème de la nav. Chromium : `backdrop-filter: url(#glass-lens)`. Firefox : la page est peinte dans le calque par `-moz-element()`, recalée à chaque image, puis `filter: url(#glass-lens)`. Carte de déplacement en canvas, refaite quand la pilule a fini de changer de taille. Aucune capture de la page. Safari, tactile, transparence réduite : verre CSS (flou). |
| **Révélations** | `[data-reveal]` (`left`, `right`, `scale` ou vide) → `revealBlocks` (`core/motion.js`), garde `html.anim`, `.is-revealed` à la fin ; `[data-hero]` → entrée du hero (après l'intro quand elle se joue) | Montée y 90 → 0 en 0,8 s, décalage plafonné à 0,6 s par lot, blocs déjà dépassés affichés aussitôt ; décalage horizontal (`left` / `right`) à partir de 1024 px seulement. États cachés uniquement sous `html.anim`. |
| **Primitives d'animation** (phase 3) | `[data-mask]` (`card`, `angled`, `row`, `cross`) > `.mask__inner`, `[data-mask-caption]`, `[data-mask-hover]`, `.is-revealed` ; `[data-split]` → `.split-line` / `.split-line__inner` / `.split-sr` | MaskReveal au défilement (défaut, `card`, `angled`) ou au survol (`row`, `cross`, visibles d'office au toucher) ; titres montant ligne par ligne, HTML d'origine restauré à la fin. Démonstration : section À propos (titres, portrait). |
| **Curseur à états** (phase 4, 5 pages) | `.cursor`, `.cursor--ring` (`data-state` : `DEFAULT`, `FOCUS`, `TEXT`, `VIDEO`, `DRAG`, `HIDDEN`), `.cursor__label`, `[data-cursor]`, `[data-cursor-text]`, `html.has-cursor` ; `core/cursor.js` | Desktop à pointeur fin uniquement, hors mouvement réduit ; apparaît au premier mouvement ; interpolation 0,18 ; masqué au-dessus de `#minitrack-app`, dans les champs et en plein écran de la démo. Le curseur natif reste affiché. |
| **Boutons magnétiques** | `.btn`, `.icon-btn` | Desktop uniquement, hors mouvement réduit : `transform` inline au survol. |
| **Bandeau défilant** | `.marquee`, `.marquee__track` (`aria-hidden`) | Animation CSS ; coupée en mouvement réduit. |
| **Année du footer** | `#year` | Injectée en JS. |

### 2.2 Pages projets (`portfolio-details*.html`, `assets/js/portfolio-details.js`, `assets/css/portfolio-details.css`)

| Fonctionnalité | Points d'accroche | Comportement actuel |
|---|---|---|
| **Galerie fenêtrée** (Askills, ERP, Borne) | `[data-gallery]`, `.pd-window__body img` (`.active`), `.pd-thumb[data-title]` (boutons, `aria-pressed`), `.pd-window__title` | 4 images par galerie, placée après l'introduction. Une vignette affiche l'image et met à jour le titre. Défilement automatique toutes les 6 s, en pause au survol, au focus et au toucher, coupé en mouvement réduit. Plusieurs galeries par page possibles. Vignettes défilables (`scroll-snap`, 44 px minimum). |
| **Révélations et masques** | `[data-reveal]` → `.in` posée d'emblée ; `.pd-cover[data-mask="angled"]` → MaskReveal à l'arrivée (GSAP) | Aucun bloc ni titre n'apparaît au défilement. |
| **Gabarit et transitions** (phase 6) | `.pd-meta` (Type / Contexte / Stack), `.pd-cover.vt-<projet>`, `.pd-section__head` (collant), `.pd-next__link[data-transition]` (boucle), `.vt-*`, `.pt-layer` ; `core/transition.js` | View Transitions entre l'accueil et les pages projets (et d'un projet au suivant), repli animé ailleurs ; vrais liens ; état final restauré au retour (bfcache). |
| **Nav, menu, progression, retour en haut** | Nav et menu communs (voir 2.1), « ← Projets » (`.nav__back`, dès 768 px) et « Retour aux projets » dans le menu ; `.scroll-progress`, `#scroll-top` (`href="#"`, routé par Lenis s'il est actif) | **Menu complet à toutes les largeurs depuis la phase 4** (A8) ; nav sombre sur le héros, claire sur le contenu ; Lenis partagé ; pas de GSAP. |
| **Fil d'Ariane et retours** | `.pd-breadcrumb`, liens `index.html#projects` | – |

### 2.3 Page SysTrack et MiniTrack (`portfolio-details-systrack.html`, `assets/js/minitrack.js`, `assets/css/minitrack.css`, `assets/js/csv.js`)

| Fonctionnalité | Points d'accroche | Comportement actuel |
|---|---|---|
| **Ancre de la démo** | `#minitrack` (section `.demo-band`), lien de l'accueil `portfolio-details-systrack.html#minitrack` | Arrive exactement sur la démo. |
| **Conteneur de la démo** | `#minitrack-app.mt[data-theme][data-lenis-prevent][role=application]`, injection par `root.innerHTML` (module), `<noscript>`, notice « Démonstration locale, **sans connexion**. » | La démo garde son propre design et ses 22 jetons `--mt-*`. `.demo-notice` (fin de `minitrack.css`) utilise le jeton **du site** `--line`. |
| **Chargement de la démo** (retours de phase 9) | `import("./minitrack.js")` dans `portfolio-details.js` (`IntersectionObserver`, une hauteur d'écran d'avance), `.mt.is-loading:empty`, `aria-busy` | `minitrack.js` n'est plus chargé avec la page : il est importé à l'approche de la démo, tout de suite avec l'ancre `#minitrack`. Pendant le chargement, le cadre garde la hauteur de la coquille et montre un indicateur. Temps de blocage mobile de la page : 1 047 → 469 ms. |
| **Actions** (délégation `data-act`) | `nav` + `data-view` (8 vues), `project`, `cart-open/close/add/inc/dec/set/del/clear/checkout/confirm`, `kit-deploy`, `prep-open/fill/status/close`, `rma-new/create/next/del`, `eq-search` et filtres `eq-*`, `qr`, `export-eq`, `export-mov`, `export-audit`, `theme`, `full`, `reset`, `collapse`, `modal-close` | – |
| **Calques** | `[data-modal]` (`.is-open`), `[data-drawer]` (`.is-open`), `[data-scrim]`, `[data-toasts]`, `[data-cart-count]` | Échap, géré au niveau `document`, ferme la modale, puis le tiroir, puis le plein écran. Le tiroir fermé est masqué après sa transition (A17). Sous 480 px : modale et tiroir en plein écran, bouton fermer de 44 px, notifications sous la barre du haut. |
| **Plein écran** | `.mt.is-full` (`position: fixed; inset: 0; z-index: 9999`), `body.mt-locked` (`overflow: hidden`), coque en `100dvh` moins les zones sûres | A1 corrigée. Zones sûres (`env(safe-area-inset-*)`) sur la démo, le tiroir et la modale ; défilement interne contenu (`overscroll-behavior`). |
| **Façade « Lancer la démo »** (phase 7) | `.demo-facade[hidden]` et `.demo-facade__btn` dans `.demo-stage`, sœurs de `#minitrack-app` ; `.demo-stage.has-facade` ; `portfolio-details.js` | Téléphones seulement (`max-width: 767.98px`, ou pointeur tactile et hauteur ≤ 540 px) : la démo en ligne devient un aperçu `inert` et un toucher déclenche le plein écran existant (`[data-act="full"]`). À la sortie (bouton ou Échap), la façade revient et reprend le focus. Sans JS : cachée. Tablette et desktop : démo en ligne. |
| **Exports CSV** | `serializeCSV` (testé), `downloadCSV` (Blob + `URL.createObjectURL`, lien libéré au bout de 60 s pour laisser Safari iOS confirmer), type `text/csv;charset=utf-8` | 3 exports : équipements, mouvements, audit. Séparateur `;`, lignes en CRLF, formules neutralisées. |
| **Adaptatif** | container queries sur `.mt` (1020 px, 720 px, **480 px**), `.mt-hide-md`, `.mt-hide-sm`, police de base 14 px, coque en `clamp(620px, 82vh, 860px)` | Phase 7 (`/* mobile */`) : sous 480 px, barre latérale en **onglets en bas** (libellés dans `title`), filtres sur une colonne, sélecteur de projet extensible. Champs à 16 px sous 768 px et au doigt. Cibles de 44 px au doigt (`pointer: coarse`). |

### 2.4 Transverse

| Sujet | Règle actuelle à conserver |
|---|---|
| **CSP** (`vercel.json`) | Aucun script inline, aucun `on*=`, aucune `<iframe>`, ressources locales uniquement (Google Fonts excepté). Vérifiée par `npm test`. |
| **Amélioration progressive** | États cachés uniquement sous `html.anim` / `html.pd-anim` (vérifié par `npm test`). |
| **Racine à 16 px** | Aucune règle `html { font-size }` (vérifié par `npm test`). `body` est à 17 px (16 px sous 760 px). |
| **Isolation de MiniTrack** | Aucun sélecteur `.mt` / `.mt-*` hors de `minitrack.css` (vérifié par `npm test`). Aucun `transform`, `filter`, `clip-path`, `perspective` ni `will-change` sur les ancêtres de `#minitrack-app` (`.demo-stage`, `.demo-wrap`, `.demo-band`, `main`, `body`) : c'est le cas aujourd'hui. |
| **SEO** (phase 9) | `lang="fr"`, `title`, `description`, `keywords` sur les 5 pages ; bloc commun : `<link rel="canonical">`, `og:type`, `og:locale`, `og:site_name`, `og:url`, `og:title`, `og:description`, `og:image` (JPEG local 1200 × 630, `assets/img/og/`, en URL absolue), `og:image:alt`, `twitter:card` ; `robots.txt` et `sitemap.xml` publiés ; `alt` sur toutes les images (vérifié par `npm test`). Domaine : `https://myportfolio-six-indol.vercel.app` (page d'accueil du dépôt GitHub). |
| **Couleur de l'interface** (phase 9) | Deux `<meta name="theme-color">` : `#000000` en sombre, `#ffffff` en clair (selon `prefers-color-scheme`) ; `core/theme.js` les aligne sur le thème choisi. |
| **Accessibilité** (phase 9) | Lien « Aller au contenu » (`.skip-link`) en tête des 5 pages, vers `<main id="contenu" tabindex="-1">` (focus posé par `core/nav.js`) ; aucun niveau de titre sauté ; vignettes de galerie nommées ; « Retour en haut » vers `#top` ; décor (`.dot`, `.sep`) en `aria-hidden`. Audit maison (noms accessibles, contrastes AA, focus visible, cibles ≥ 24 px, `aria-*` orphelins) : aucun point restant. |
| **Images** (phase 9) | WebP partout (`<nom>.webp`, `-960`, `-480`), `srcset` / `sizes` selon l'emplacement, `width` / `height`, `loading="lazy"` hors visuel héros et portrait (vérifié par `npm test`). Les PNG d'origine restent dans le dépôt, publiés mais plus chargés. Favicon 64 px (`favicon-64.png`). |
| **Icônes** (retours de phase 9) | `favicon.ico` (16, 32, 48) et `assets/img/icons/favicon.svg` : monogramme crème sur carré sombre ; `assets/img/apple-touch-icon.png` (180) et icônes 192, 512 et masquable de `site.webmanifest` : logo chromé sur noir. L'ancienne icône Apple était celle de Bootstrap. |
| **Typographie** | Aucun tiret cadratin dans le site publié (pages, scripts, styles), vérifié par `npm test`. Intervalles de dates en tiret demi-cadratin. |
| **Polices** (phase 9) | Titres en TeX Gyre Heros Bold, clone libre d'Helvetica (licence GUST) : `assets/vendor/tex-gyre-heros-2.004/texgyreheros-bold.woff2` (52 Ko, préchargé sur les 5 pages, `font-display: swap`, empreinte au manifeste), mêmes chasses qu'Arial, son repli. Inter et Space Mono par Google Fonts en `display=swap`, avec replis locaux ajustés (`Inter Fallback`, `Space Mono Fallback`, `tokens.css`). |
| **Viewport** | `width=device-width, initial-scale=1.0, viewport-fit=cover` (phase 7), zoom autorisé (vérifié par `npm test`). Les conteneurs, la nav, le menu, le retour en haut et le plein écran MiniTrack respectent les zones sûres. |

---

## 3. Smoke test (fin de chaque phase)

À dérouler à **1440, 768, 390 et 360 px**. `npm run smoke` automatise toutes les lignes marquées 🤖. Les autres se vérifient à la main.

### 3.1 Accueil

| # | Parcours | Desktop | Mobile |
|---|---|---|---|
| A1 | 🤖 Console sans erreur ni violation CSP au chargement | ✓ | ✓ |
| A2 | 🤖 Aucun défilement horizontal, au chargement **et** après les révélations | ✓ | ✓ |
| A3 | 🤖 Badge « En recherche active d'alternance » et CTA « Voir mes projets » visibles sans défiler | ✓ | ✓ |
| A4 | 🤖 La machine à écrire tape un libellé | ✓ | ✓ |
| A5 | 🤖 Hero 3D affiché (ou repli CSS si WebGL est indisponible). Manuel : désactiver WebGL (`edge://flags`, *WebGL*) et vérifier le repli. | ✓ | ✓ |
| A6 | 🤖 Menu → « Parcours » : menu fermé, section atteinte sous la nav | ✓ | ✓ |
| A7 | 🤖 Menu (toutes largeurs) : ouverture, `aria-expanded`, focus dans le menu et piégé (30 tabulations), fond verrouillé et `inert`, cibles ≥ 44 px ; Échap ferme et rend le focus au bouton. Manuel : défilement du menu sur petit écran. | ✓ | ✓ |
| A7 bis | 🤖 Nav : bouton Menu, « Me contacter » (desktop), horloge « PAR hh:mm » (≥ 400 px), pilule de verre au défilement, thème sombre au-dessus d'une section sombre, bascule de thème mémorisée | ✓ | ✓ |
| A8 | 🤖 Onglets Parcours : Formation puis Expérience | ✓ | ✓ |
| A9 | 🤖 Filtres : École = 2 cartes, Personnel = 1, Entreprise = 2, Tout = 5 | ✓ | ✓ |
| A10 | 🤖 Après défilement complet : toutes les révélations visibles, manifeste entièrement allumé, barres remplies | ✓ | ✓ |
| A11 | 🤖 Retour en haut : bouton visible après 600 px, ramène en haut | ✓ | ✓ |
| A12 | 🤖 Formulaire vide → validation native, aucun envoi | ✓ | ✓ |
| A13 | 🤖 Formulaire rempli → « Envoi en cours… », puis succès et champs vidés (réponse simulée) ; erreur simulée → message d'erreur | ✓ | ✓ |
| A14 | Manuel (phase 5) : **un envoi réel** vers Formspree avec JS, et un **sans JS** (redirection Formspree). **Fait le 30/11/2026 avec JS**, depuis la prévisualisation locale : message de test (adresse fictive `test@example.com`) accepté par Formspree ; seul le message de succès s’affiche, les champs sont vidés, le bouton est réactivé, console sans erreur. Envoi sans JS : non effectué (un second e-mail) ; formulaire en POST natif vérifié par les tests et le smoke. | ✓ | ✓ |
| A15 | 🤖 Curseur : apparaît au mouvement, état FOCUS sur un lien, masqué au-dessus de MiniTrack ; absent au toucher et en mouvement réduit | ✓ | ✓ |
| A16 | Manuel : la barre de progression avance ; le lien actif de la nav suit la section ; la nav prend son fond après le premier défilement | ✓ | ✓ |
| A16 ter | 🤖 Lien d'évitement (desktop, accueil et pages projets) : premier arrêt du clavier, visible au focus, Entrée → focus sur `#contenu`. Bascule de thème : les deux `theme-color` suivent. | ✓ | – |
| A16 bis | 🤖 Intro (desktop) : jouée au premier chargement, couvre toute la page (nav comprise), décorative (`aria-hidden`, rien de focusable) ; fenêtre centrée, texte du hero en attente ; fragments dans l'écran, hors de la fenêtre et sans chevauchement aux 4 temps (1440 × 900 et 1024 × 640) ; terminée en 2 s au plus après la première image ; nœud 3D à sa place, entrée du hero jouée, menu utilisable ; passable au clic (sans activer ce qui est dessous) et au clavier. Jamais : rechargement dans la session, toucher (390, 768), mouvement réduit, ancre dans l'adresse, venue d'une page du site. Manuel : la regarder une fois en vrai, dans chaque thème. | ✓ | – |

### 3.2 Pages projets (Askills, AutoManage ERP, Borne)

| # | Parcours | Desktop | Mobile |
|---|---|---|---|
| P1 | 🤖 Console propre, aucun défilement horizontal, défilement fluide (Lenis) actif | ✓ | ✓ |
| P2 | 🤖 Galerie : la 3ᵉ vignette affiche la 3ᵉ image et met à jour le titre de la fenêtre | ✓ | ✓ |
| P3 | 🤖 (Askills, 1440 px) Défilement automatique après 6 s. Manuel : pause au survol. | ✓ | – |
| P4 | 🤖 Accueil : toutes les sections se révèlent au défilement (pages projets : contenu visible d'emblée) | ✓ | ✓ |
| P5 | 🤖 Retour en haut | ✓ | ✓ |
| P6 | Manuel : « ← Projets » et le fil d'Ariane ramènent sur `index.html#projects` | ✓ | ✓ |

### 3.3 Page SysTrack : checklist MiniTrack

| # | Parcours | Desktop | Mobile |
|---|---|---|---|
| S1 | 🤖 `portfolio-details-systrack.html#minitrack` arrive sur la démo ; notice « sans connexion » présente ; démo dans la largeur de l'écran | ✓ | ✓ |
| S2 | 🤖 Changer de projet (sélecteur du haut) | ✓ | ✓ |
| S3 | 🤖 Ajouter au panier, ouvrir le tiroir, augmenter une quantité, valider, confirmer le retrait | ✓ | ✓ |
| S4 | 🤖 Déplier un kit métier dans le panier | ✓ | ✓ |
| S5 | 🤖 Préparation : tout préparer → marquer prête → clôturer → confirmer | ✓ | ✓ |
| S6 | 🤖 Déclarer un défaut (ticket RMA) | ✓ | ✓ |
| S7 | 🤖 Journal d'audit non vide | ✓ | ✓ |
| S8 | 🤖 Rechercher « câble » dans les équipements | ✓ | ✓ |
| S9 | 🤖 QR code d'un équipement | ✓ | ✓ |
| S10 | 🤖 Les 3 exports CSV produisent un fichier `text/csv`. Manuel : ouvrir les 3 fichiers (Excel ou LibreOffice) ; sur iOS, noter si le fichier s'ouvre ou si la feuille de partage apparaît. **Non vérifiable en headless** : `downloadCSV` crée un lien `download` vers un Blob et révoque l'URL 400 ms après le clic. Attendu sur iOS 13 et plus : Safari propose « Afficher » ou « Télécharger » (vers Fichiers). Risque : si Safari attend la réponse de l'utilisateur au-delà des 400 ms, l'URL est déjà révoquée et le téléchargement échoue. Corriger demanderait de modifier `minitrack.js` (allonger le délai), donc ton accord. À tester sur un vrai iPhone. | ✓ | ✓ |
| S11 | 🤖 Thème clair puis sombre de la démo | ✓ | ✓ |
| S12 | 🤖 Plein écran : ouverture, défilement fluide de la page arrêté, **barre de la démo cliquable**, Échap ferme la modale, puis le tiroir, puis le plein écran ; aller-retour par le bouton (au téléphone : par la façade, puis par le bouton de sortie) | ✓ | ✓ |
| S12 bis | 🤖 Téléphone (390, 360 et 844 × 390 en paysage) : façade « Lancer la démo » affichée, démo en ligne inerte ; un toucher ouvre le plein écran ; à la sortie, la façade revient avec le focus. Tablette et desktop : démo en ligne, sans façade. | ✓ | ✓ |
| S12 ter | 🤖 Plein écran au doigt : cibles ≥ 44 px, champs ≥ 16 px, aucun débordement. Sous 480 px : onglets en bas, modale et tiroir plein écran (fermer ≥ 44 px), notifications sous la barre du haut. Tiroir fermé hors d'atteinte du clavier (A17). | ✓ | ✓ |
| S13 | 🤖 Réinitialiser | ✓ | ✓ |
| S14 | 🤖 La page défile de nouveau après la sortie du plein écran (`body.mt-locked` retiré, Lenis relancé) | ✓ | ✓ |
| S14 bis | 🤖 À la molette, la démo défile en interne sans entraîner Lenis (`data-lenis-prevent`) | ✓ | – |
| S15 | Manuel, au doigt : faire défiler la page par-dessus la démo sans rester piégé dedans. Au téléphone, la façade couvre la démo : le geste fait toujours défiler la page. | – | ✓ |

### 3.4 Passes globales

| # | Parcours |
|---|---|
| G1 | 🤖 **Mouvement réduit** (DevTools > Rendering > *prefers-reduced-motion: reduce*) : pas de Lenis, pas d'intro, tout visible, barres remplies, manifeste allumé. |
| G2 | 🤖 **Sans JavaScript** (DevTools > Ctrl+Maj+P > *Disable JavaScript*) : accueil entièrement lisible, écran d'intro masqué, formulaire en POST natif, page projet lisible, message `<noscript>` de MiniTrack visible. |
| G3 | Manuel : navigation au clavier (Tab), focus toujours visible. |
| G4 | Manuel avant mise en ligne : vrai iPhone (Safari) et vrai Android (Chrome). |

---

## 4. Résultat du smoke test de départ (30/11/2026, avant toute refonte)

`npm run smoke` : **277 OK · 15 ÉCHEC · 31 ÉCART · 12 INFO**, en environ 5 minutes.

**Les fonctionnalités marchent**, y compris toute la checklist MiniTrack (projet, panier, kit, préparation, RMA, audit, recherche, QR, 3 exports CSV, thème, Échap, réinitialisation), aux 4 largeurs. Les 15 `ÉCHEC` correspondent tous à des anomalies qui existaient déjà en production :

| Anomalie | `ÉCHEC` | Où |
|---|---|---|
| **A1** : la barre MiniTrack est recouverte par la nav en plein écran | 4 | SysTrack, aux 4 largeurs |
| **A2** : messages du formulaire visibles au chargement | 6 | Accueil aux 4 largeurs, et sans JS à 1440 et 390 px |
| **A3** : la page Borne déborde (461 px) | 2 | Borne à 390 et 360 px |
| **A4** : débordement transitoire de l'accueil | 3 | Accueil à 768, 390 et 360 px |

Les 31 `ÉCART` sont les écarts aux cibles de la refonte : champs < 16 px, cibles < 44 px, ARIA des onglets et du menu, `aria-live`, `data-lenis-prevent`, machine à écrire en mouvement réduit, contenu injecté par JS.

**Règle pour les phases suivantes** : aucun nouvel `ÉCHEC`, et le compteur d'`ÉCHEC` ne doit que baisser.

| Phase | Bilan `npm run smoke` | Évolution |
|---|---|---|
| Départ | 277 OK · 15 ÉCHEC · 31 ÉCART · 12 INFO | – |
| Correctifs A1 + A2 | 308 OK · **5 ÉCHEC** · 27 ÉCART · 12 INFO | A1 et A2 résolus aux 4 largeurs, avec et sans JS ; envoi simulé (succès et erreur) toujours correct. Restent A3 (Borne, 2) et A4 (débordement transitoire, 3). |
| Revue des 20 signes | 624 OK · **0 ÉCHEC** · **0 ÉCART** | Plus d’apparition au défilement, titres en Helvetica Bold, thème clair blanc, sans surtitres, numéros, pastilles, flèches ni tuiles de chiffres. Cibles tactiles des filtres et onglets en texte maintenues à 44 px. |
| Retours du 1er décembre | 624 OK · **0 ÉCHEC** · **0 ÉCART** | Verre liquide refait en filtre SVG en direct (Chromium : `backdrop-filter`, Firefox : `-moz-element`), liquidGL retiré ; logo SysTrack à sa taille dans le calque de transition de Firefox. Mesures à part : aucune image au-delà de 50 ms au défilement de l’accueil sous Firefox, aucune tâche longue sous Chrome, chaque titre monte en 0,8 s. |
| Retours de phase 9 | 624 OK · **0 ÉCHEC** · **0 ÉCART** | Logo 3D, verre liquide (desktop, WebGL matériel), MiniTrack chargé à l'approche de la démo, icônes, plus de tiret cadratin. Contrôles ajoutés : anneau du curseur centré sur la souris. Contrôles rendus indépendants de la cadence (curseur, modale MiniTrack, machine à écrire, intro). |
| 9. Finitions | 623 OK · **0 ÉCHEC** · **0 ÉCART** | Lien d'évitement et `theme-color` ajoutés au parcours (8 contrôles). Intro en transformations (plus de CLS), images WebP, polices de repli ajustées : tout le parcours reste vert aux 4 largeurs, en paysage, sans JS et en mouvement réduit. Firefox 161 (script BiDi à part) : 27/28, le seul écart étant un fondu encore en cours au moment de la mesure. |
| 8. Intro | 615 OK · **0 ÉCHEC** · **0 ÉCART** | Nouvelle passe « intro » (20 contrôles, ligne A16 bis) : 1,74 s depuis la première image, passage au clic ou au clavier en 0,3 s, aucun effet sur le reste du parcours (les autres passes marquent l'intro comme déjà vue). Écran d'intro masqué sans JS. |
| 7. SysTrack et MiniTrack mobile | 593 OK · **0 ÉCHEC** · **0 ÉCART** | **Premier smoke sans échec ni écart.** Checklist MiniTrack complète à 1440, 768, 390, 360 px et en paysage 844 × 390 (nouveau). Au téléphone, tout se joue en plein écran, ouvert d'un toucher par la façade : cibles ≥ 44 px, champs à 16 px (A5 close), onglets en bas, modale et tiroir plein écran, notifications sous la barre du haut, retour de la façade avec le focus. Tiroir fermé hors d'atteinte du clavier (A17). Corrigé en route : le défilement à la molette au-dessus d'un tableau ne remontait plus jusqu'au contenu de la démo. |
| 6. Pages projets et transitions | 524 OK · **0 ÉCHEC** · 3 ÉCART | **Premier smoke sans échec.** Gabarit (méta, visuel héros révélé puis neutre, « Projet suivant » en boucle), galeries, débordements (A3 corrigée), transition de l’accueil vers une page projet (arrivée, visuel affiché, aucun calque résiduel) validés aux 4 largeurs. Restent les champs MiniTrack < 16 px (phase 7). |
| 5. Accueil et CV | 509 OK · **2 ÉCHEC** · **3 ÉCART** | Accueil refondu validé aux 4 largeurs et en clair comme en sombre : CV (liens, PDF servi en application/pdf, 77 Ko), aperçu projet au survol, onglets ARIA, champs à 16 px, messages annoncés, barres et rôle lisibles sans JS, machine à écrire figée en mouvement réduit. Restent A3 (Borne) et les champs MiniTrack < 16 px (phase 7). |
| 4. Habillage commun | 467 OK · **2 ÉCHEC** · 23 ÉCART | Nav, menu (ouverture, focus piégé, Échap, lien), pilule, thème par section, horloge, bascule de thème et curseur validés aux 4 largeurs et sur les 5 pages ; repli sans JS validé. Corrigés en route : piège à focus mobile, révélations des pages projets après un saut. Reste A3. |
| 3. Primitives | 327 OK · **2 ÉCHEC** · 27 ÉCART · 12 INFO | A4 corrigé aux 4 largeurs. Primitives neutres après lecture (masque sans `clip-path` ni `transform`, titres restaurés à l'identique du HTML source), inactives en mouvement réduit et sans JS. Reste A3 (Borne). |
| 2. Fondations | 298 OK · 15 ÉCHEC · 27 ÉCART · 12 INFO | Mêmes 15 `ÉCHEC` (A1 à A4), aucun nouveau. `data-lenis-prevent` corrigé (−4 `ÉCART`). Nouveaux contrôles tous verts : Lenis actif sur les pages projets, arrêté pendant le plein écran puis relancé, molette interne à la démo (240 px, page immobile), pas de Lenis en mouvement réduit. |

---

## 5. Anomalies constatées avant refonte

| ID | Gravité | Constat (vérifié au smoke test et dans le code) | Cause | Traitement prévu |
|---|---|---|---|---|
| **A1** | ✅ Corrigé | En plein écran MiniTrack, **la nav fixe du site recouvrait la barre de la démo** : bouton de sortie du plein écran, thème, réinitialiser, panier et sélecteur de projet n'étaient plus cliquables, sur desktop comme sur mobile. Sur téléphone, sans touche Échap, on ne pouvait plus sortir du plein écran. | `.demo-band { position: relative; isolation: isolate }` créait un contexte d'empilement : le `z-index: 9999` de `.mt.is-full` restait enfermé sous la nav (`z-index: 1000`). | Correctif dans le **cadre** (`portfolio-details.css`), sans toucher à MiniTrack : `body.mt-locked .demo-band { isolation: auto; }`. Le cadre garde son isolation hors plein écran (décors). Test : « le cadre de MiniTrack ne piège pas le plein écran ». |
| **A2** | ✅ Corrigé | Les 3 messages du formulaire étaient **affichés dès le chargement**, avec et sans JS : « Envoi en cours… » et « Message envoyé avec succès ! » apparaissaient avant tout envoi. | `.form__msg.loading/.error/.success { display: block }` annulait le `display: none` de `.form__msg`. | Les règles d'état ne gardent que leur couleur : les messages restent masqués jusqu'à ce que `portfolio.js` affiche celui de l'état en cours. Test : « les messages du formulaire restent masqués… ». |
| **A3** | ✅ Corrigé (phase 6) | Page Borne : débordement horizontal ≤ 414 px (page à 461 px). | Long `<code>` insécable dans un titre. | `overflow-wrap: anywhere` sur tout le `code` des pages projets. |
| **A4** | ✅ Corrigé (phase 3) | Accueil : débordement horizontal **transitoire** jusqu'à la révélation du formulaire (page à 410 px pour 390 px, 380 px pour 360 px, 770 px pour 768 px). | Le bloc du formulaire (`[data-reveal="right"]`) partait de `translateX(40px)`. | Décalage horizontal réservé aux écrans de 1024 px et plus ; en dessous, montée verticale. Les masques rognent aussi leur contenu agrandi (`overflow: hidden` pendant la révélation). |
| **A5** | ✅ Corrigé (phases 5 et 7) | Champs du formulaire à 15,2 px et champs MiniTrack à 13 px : iOS zoome au focus. | `font-size: .95rem` et tailles MiniTrack. | Formulaire à 16 px (phase 5) ; tous les champs MiniTrack à 16 px sous 768 px et au doigt (phase 7, `minitrack.css`, `/* mobile */`). |
| **A6** | ✅ Corrigé sur l'accueil (phase 5) | Cibles tactiles < 44 px : onglets Parcours, filtres, liens du footer. | Tailles de boutons d'origine. | 44 px minimum partout sur l'accueil (`--btn-h`) ; pages projets en phase 6. |
| **A7** | ✅ Corrigé (phase 4) | Menu mobile : pas d'`aria-expanded`, pas de fermeture par Échap, pas de piège de focus, pas de `data-lenis-prevent`. | – | Menu overlay accessible : `aria-expanded`, focus piégé et rendu, Échap, `inert`, `data-lenis-prevent`. |
| **A8** | ✅ Corrigé (phase 4) | Pages projets : **aucun menu sous 760 px** (seulement le nom et « ← Projets »). | Pas de burger ni de `#menu` dans le HTML des pages projets. | Même nav et même menu sur les 5 pages. |
| **A9** | ✅ Corrigé (phase 5) | Ligne de rôle du hero vide, barres vides, burger sans effet et année vide sans JS. | Contenu injecté par JS. | Premier libellé et année écrits dans le HTML, barres remplies par défaut (CSS), menu en navigation en ligne sans JS (phase 4). |
| **A10** | ✅ Corrigé (phase 5) | Mouvement réduit : la machine à écrire continuait de taper. | – | Figée sur le premier libellé. |
| **A11** | ✅ Corrigé (phases 5 et 9) | Onglets Parcours sans motif ARIA, messages du formulaire non annoncés, pas de lien « Aller au contenu ». | – | Motif ARIA complet et zone `role="status"` (phase 5) ; lien d'évitement sur les 5 pages, plus les points de l'audit de phase 9 (vignettes nommées, titres, contrastes, focus du sélecteur MiniTrack). |
| **A12** | ✅ Corrigé (phase 2) | `#minitrack-app` sans `data-lenis-prevent`. | – | `data-lenis-prevent` posé en même temps que l'arrivée de Lenis sur les pages projets. |
| **A13** | ✅ Corrigé (phase 5) | `hero3d.js` : boucle `requestAnimationFrame` permanente, pas de pause sur `visibilitychange`. | – | Boucle arrêtée hors écran et quand l'onglet est masqué. |
| **A14** | ✅ Corrigé (phases 7 et 9) | Askills, ERP et Borne sans `keywords` ni Open Graph ; `og:image` en chemin relatif (SVG sur SysTrack) ; pas de `theme-color` ; pas de `viewport-fit=cover`. | – | `viewport-fit=cover` (phase 7) ; métadonnées complètes, images de partage 1200 × 630 en URL absolue, `theme-color`, URL canonique, `robots.txt` et `sitemap.xml` (phase 9). |
| **A15** | ✅ Corrigé (phases 4 et 6) | `.nav.scrolled` à 40 px, curseur visible avant le premier mouvement, une seule galerie par page gérée, défilement automatique sans pause au toucher ni au focus. | – | Nav à 80 px et curseur au premier mouvement (phase 4) ; galeries multiples avec pause au survol, au focus et au toucher (phase 6). |
| **A16** | ✅ Corrigé (phase 5) | À 1440 × 900, le nœud 3D passait sous la fin du paragraphe du hero et sous la nav. | – | Nouvelle composition ; nœud noir brillant en thème sombre, pilules sur fond opaque en thème clair. |
| **A17** | ✅ Corrigé (phase 7) | MiniTrack : le tiroir du panier **fermé restait focalisable** (simplement translaté hors de la démo). Une tabulation, ou un `scrollIntoView`, peut faire défiler horizontalement `#minitrack-app` (`overflow: hidden`) : la barre latérale sort à gauche et le tiroir dépasse à droite. Vu en vérifiant A1, préexistant. | `.mt-drawer { transform: translateX(100%) }` sans `visibility: hidden` à l'état fermé. | Phase 7, à arbitrer : correctif CSS dans `minitrack.css` (masquer le tiroir fermé après sa transition), puisque `minitrack.js` n'est pas modifiable. |

**CV source** (`C:\Users\drame\Downloads\CV_Aly-Ba_Drame_2026_Developpeur_FullStack.pdf`, lu sans modification) :
- **77 Ko**, 1 page : sous la limite de 1 Mo.
- Métadonnées : auteur « Aly-Ba Drame », sujet « Recherche alternance Bac+3 2026-2027 - Developpeur full-stack », producteur WeasyPrint 69.0, langue `fr`. Pas de titre de document ni de date.
- Rien de sensible dans les métadonnées.
- **Intégré en phase 5** : `assets/cv/cv-aly-ba-drame.pdf` (copie identique, 77 Ko). « Voir » (`target="_blank" rel="noopener"`) et « Télécharger » (`download="CV_Aly-Ba_Drame_2026_Developpeur_FullStack.pdf"`). Emplacements : pilule de nav (desktop), carte du menu (5 pages), lien du hero, bouton « Voir mon CV » (À propos), carte CV (Contact), pied de page (5 pages).
- **À tester à la main** : affichage dans la visionneuse de Chrome, Firefox et Safari desktop (le PDF est servi avec la CSP du site, `object-src 'none'` et `X-Frame-Options: DENY`) ; « Voir » et « Télécharger » sur un vrai iPhone (Safari ignore souvent `download` et ouvre la visionneuse) et un vrai Android. Comportement à noter ici.
