# Plan de refonte : correspondance ancien → nouveau

Plan détaillé de la refonte « metalab » du portfolio, établi en phase 1 (audit) à partir du code actuel. Ce document dit, pour chaque élément :
- ce qui est **conservé** : DOM, points d'accroche, logique JS ;
- ce qui **change** : style, mouvement, composition ;
- **comment** ça change, sur desktop et sur mobile.

La référence de non-régression est [`INVENTAIRE-FONCTIONNEL.md`](INVENTAIRE-FONCTIONNEL.md). Les anomalies existantes y sont notées **A1 à A15**.

**Principes qui s'appliquent partout**
1. **La fonction gagne sur l'effet.** Chaque compromis est signalé (section 10).
2. **Mobile conçu en même temps** que le desktop : 360, 390, 414, 768 et 844 px (paysage).
3. **Amélioration progressive** : états cachés seulement sous `html.anim` / `html.pd-anim` ; le texte reste dans le HTML.
4. **CSP inchangée** ; tout nouveau fichier est ajouté à `publicPaths` (`scripts/build.mjs`).
5. **MiniTrack intouchable** : pas de `transform`, `clip-path`, `filter` ni `will-change` sur ses ancêtres ; correctifs mobiles uniquement dans `minitrack.css`.
6. **Racine à 16 px.** Les valeurs de type Metalab sont converties en base 16.

---

## 1. Captures « avant »

Elles sont générées par `npm run smoke -- --shots docs/captures/avant`, en **mouvement réduit**, c'est-à-dire l'état final de chaque animation (révélations faites, barres remplies, manifeste allumé). Les pages hautes sont découpées en tranches de 6 000 px.

| Page | 1440 px | 390 px |
|---|---|---|
| Accueil | [1](captures/avant/index-1440-1.webp) · [2](captures/avant/index-1440-2.webp) · [3](captures/avant/index-1440-3.webp) | [1](captures/avant/index-390-1.webp) · [2](captures/avant/index-390-2.webp) · [3](captures/avant/index-390-3.webp) |
| Askills | [1](captures/avant/portfolio-details-1440-1.webp) · [2](captures/avant/portfolio-details-1440-2.webp) | [1](captures/avant/portfolio-details-390-1.webp) · [2](captures/avant/portfolio-details-390-2.webp) |
| AutoManage ERP | [1](captures/avant/portfolio-details-erp-1440-1.webp) · [2](captures/avant/portfolio-details-erp-1440-2.webp) | [1](captures/avant/portfolio-details-erp-390-1.webp) · [2](captures/avant/portfolio-details-erp-390-2.webp) |
| Borne C# | [1](captures/avant/portfolio-details-borne-1440-1.webp) · [2](captures/avant/portfolio-details-borne-1440-2.webp) | [1](captures/avant/portfolio-details-borne-390-1.webp) · [2](captures/avant/portfolio-details-borne-390-2.webp) |
| SysTrack | [1](captures/avant/portfolio-details-systrack-1440-1.webp) · [2](captures/avant/portfolio-details-systrack-1440-2.webp) | [1](captures/avant/portfolio-details-systrack-390-1.webp) · [2](captures/avant/portfolio-details-systrack-390-2.webp) · [3](captures/avant/portfolio-details-systrack-390-3.webp) |

À noter sur ces captures :
- à 1440 px, le nœud 3D passe sous la fin du paragraphe du hero (**A16**) ;
- la capture Borne à 390 px est rognée à droite (bouton « ← Projets » coupé), car la page y fait 461 px de large (**A3**) ;
- les messages du formulaire sont visibles en bas de l'accueil (**A2**).

---

## 2. Fondations (phase 2)

### 2.1 Jetons : ancien → nouveau

Le thème **sombre** devient le thème par défaut ; le thème **clair** reprend le papier chaud actuel.

**En phase 2** (fait), `tokens.css` définit le nouveau système, mais aucun composant ne le consomme encore : le site garde son apparence. `portfolio.css`, chargé après, conserve ses anciens jetons. Pour les noms communs (`--gutter`, `--radius`, `--radius-lg`, `--accent-soft`, `--ease-out`), sa valeur l'emporte encore.

**Au fil des phases 4 à 6**, chaque composant refondu passe aux nouveaux jetons, et les anciens noms deviennent des **alias** des nouveaux. C'est indispensable :
- `portfolio-details.css` les utilise partout ;
- `minitrack.css` utilise `--line` pour `.demo-notice`, et ce fichier n'est pas modifiable.

Les alias seront retirés en phase 9, sauf `--line`.

| Ancien (`portfolio.css`) | Valeur actuelle | Nouveau (`tokens.css`) | Sombre / clair |
|---|---|---|---|
| `--paper` | `#f3f1ea` | `--bg` | `#000` / `#f3f1ea` |
| `--paper-2` | `#ece8de` | `--bg-subtle` | `#171717` / `#ece8de` |
| `--card`, `--card-2` | `#fbfaf6`, `#fff` | `--bg-subtle` (cartes) | – |
| `--ink` | `#15141a` | `--text-bold` (et `--bg-invert` en clair) | `#fff` / `#15141a` |
| `--ink-2` | `#2c2b33` | `--text-regular` | `#cac5ca` / `#2c2b33` |
| `--muted` | `#6c6a73` | `--text-subtle` | `#8d8a8f` / `#6c6a73` |
| `--faint` | `#a8a5a0` | **supprimé** : contraste ≈ 2,3:1 sur papier, sous le seuil AA | → `--text-subtle` |
| `--line`, `--line-2` | `rgba(21,20,26,.12/.07)` | `--border-subtle` | `#313033` / `rgba(21,20,26,.12)` |
| `--accent`, `--accent-2`, `--accent-soft` | `#ff4a1c`… | `--accent`, `--accent-soft` | conservés |
| `--gutter` | `clamp(20px, 5vw, 64px)` | `--gutter` | `1rem` → `1.5rem` à partir de 1024 px |
| `--radius`, `--radius-lg` | `18px`, `28px` | `--radius`, `--radius-lg` | `.5rem`, `1rem` |
| `--container` | `1240px` | grille 12 colonnes (4 sur mobile) | – |
| `--ease`, `--ease-out` | `cubic-bezier(.22,1,.36,1)`, `(.16,1,.3,1)` | `--ease-out`, `--ease-in-out`, `--ease-snappy` | – |
| `--nav-h` | `76px` | `--nav-h` (pilule de `3rem` sur mobile) | – |
| *(nouveau)* | – | `--btn-h` `2.75rem` (44 px), `--vertical-gutter` | – |

### 2.2 Fichiers et chargement

| Fichier | Rôle | Remarques |
|---|---|---|
| `assets/css/tokens.css` | Espacements, formes, cibles de 44 px, familles et échelle typographique (display, grande phrase, texte, labels, mono, `font-variation-settings`), easings et durées, thèmes `.dark` / `.light`, grille `.grid` (4 colonnes, 12 à partir de 1024 px) | Chargé avant `portfolio.css` sur les 5 pages. Ne fixe jamais `html { font-size }`. `color-scheme` viendra avec la bascule de thème (phase 4), pour ne pas assombrir les contrôles natifs actuels. |
| `assets/css/motion.css` | Règles Lenis (déplacées depuis `portfolio.css`, avec `overscroll-behavior: contain` sur `[data-lenis-prevent]`), `@property --left-y/--right-y`, mouvement réduit | Chargé après les styles de composants, avant `minitrack.css`. Les primitives arrivent en phase 3, `@view-transition` en phase 6 : l'activer dès maintenant aurait ajouté un fondu entre les pages. |
| `assets/js/core/motion.js` | `EASE`, `DUR`, `reduced`, `isTouch`, `d()`, `hasGSAP()`, `hasScrollTrigger()` | Module ES. `maskReveal()` et `textRise()` en phase 3. |
| `assets/js/core/lenis.js` | Instance Lenis **partagée** (`lerp: .1`, `smoothWheel`, `syncTouch: false`), synchronisée avec `ScrollTrigger.update` via `gsap.ticker`, ou par `requestAnimationFrame` sans GSAP ; aide `scrollToTarget()` | Dans Lenis 1.0.42, l'option `smoothTouch` n'existe plus : `syncTouch: false` est son équivalent (défilement natif au toucher). Arrêt et reprise sur le passage de `body.mt-locked` (`MutationObserver`, `minitrack.js` non modifié), sans jamais relancer Lenis si le menu l'a arrêté. |

- **Ordre d'exécution** : GSAP, ScrollTrigger et Lenis restent des scripts classiques en `defer`. `portfolio.js` et `portfolio-details.js` deviennent des modules (`type="module"`, `src` externe, sans `importmap`) qui importent `core/motion.js` et `core/lenis.js`. Classiques `defer` et modules non `async` s'exécutent dans l'ordre du document, après l'analyse : les globales `gsap` et `Lenis` sont donc prêtes. La logique des deux scripts est conservée ; seule la création de Lenis a déménagé.
- **Lenis sur les pages projets**, y compris SysTrack : `#minitrack-app[data-lenis-prevent]` (**A12**), arrêt pendant le plein écran, retour en haut routé par Lenis.
- **Polices** : URL Google Fonts complétée des axes `SOFT` (0–100) et `WONK` (0–1) de Fraunces, sur les 5 pages (URL vérifiée). La CSP l'autorise.
- **Meta viewport** : `viewport-fit=cover` est **reporté en phase 4**. Sans les marges `env(safe-area-inset-*)` sur la nav, le menu et les conteneurs, il ferait passer le contenu sous l'encoche des iPhone en paysage : la fonction gagne.
- **Build** : ajout à `publicPaths` de `tokens.css`, `motion.css` et `assets/js/core/` (le dossier entier).
- **Tests** : ordre de chargement des fondations sur chaque page, résolution des imports de modules dans `dist/`, `data-lenis-prevent` sur la démo. Smoke : Lenis actif sur les pages projets, arrêté en plein écran, molette interne à la démo.

### 2.3 Critère de sortie

Le site actuel reste identique fonctionnellement avec les fondations branchées : `npm test` et `npm run smoke` sans nouvel `ÉCHEC`.

---

## 3. Primitives d'animation (phase 3)

| Ancien | Nouveau | Mobile |
|---|---|---|
| `[data-reveal]` (et `left`, `right`, `scale`) : `gsap.to` opacité + translation, déclenché à `top 86%` | **Réimplémenté** (`revealBlocks`) avec les jetons : `y: 90 → 0`, opacité 0 → 1, 0,8 s `power3.out`, décalage 0,2 s entre blocs qui entrent ensemble (`ScrollTrigger.batch`), déclenché à `top+=100px bottom`. Les variantes `left` / `right` gardent leur décalage horizontal **à partir de 1024 px seulement** ; en dessous, elles montent, ce qui corrige **A4**. À la fin, `.is-revealed` et plus de `transform`, sauf si une parallaxe l'utilise. Toujours sous `html.anim`. | Montée verticale. |
| *(nouveau)* MaskReveal | `[data-mask]` > `.mask__inner` (`maskReveal`, `initMasks`) : polygone piloté par `--left-y` / `--right-y` (variables enregistrées), intérieur de `scale(1.3)` à `1`, déclenché une fois à `top 85%`. À la fin, `.is-revealed` : ni `clip-path` ni `transform`. Variantes : défaut ; `card` (1,2 s `power3.out`, image 1.2 → 1 sur 1,68 s, `[data-mask-caption]` en fondu décalé de 0,2 s) ; `angled` (`--right-y` démarre 0,08 s après) ; `row` et `cross` au survol d'un `[data-mask-hover]` (0,6 s à l'entrée, 0,3 s à la sortie, `:focus-within` compris). | `row` et `cross` sont visibles d'office au toucher (états cachés réservés à `(hover: hover) and (pointer: fine)`). |
| *(nouveau)* Montée des titres | `[data-split]` (`splitLines`, `textRise`, `initSplits`) : découpeur maison, d'abord en mots puis en lignes ; il garde `<em>` / `<strong>` autour de chaque mot, et `<br>` force une ligne. Lancé **après le chargement des polices**, pour des lignes justes. `yPercent: 100 → 0` dans des lignes en `overflow: hidden`, décalage 0,08 s. Avant l'animation, un changement de largeur redécoupe ; **après, le HTML d'origine est restauré** (aucun `span` résiduel). | Identique. |

**Démonstration** sur la section À propos :
- titre de section et sous-titre en `[data-split]` ;
- portrait en MaskReveal `card` avec sa légende ;
- paragraphes, faits et qualités en `[data-reveal]` réimplémenté.

Partout ailleurs, `[data-reveal]` passe à la nouvelle implémentation. Les variantes `angled`, `row` et `cross` ont été vérifiées sur un élément de test ; elles serviront en phases 5 et 6 (hero, index des projets).

**Arbitrages (la fonction gagne)** :
- **Opacité plutôt qu'`autoAlpha`** pour les blocs : un bloc pas encore révélé reste atteignable au clavier. `visibility: hidden` l'aurait sauté (formulaire de contact compris).
- **Croix en polygone CSS** (variable `--cross`) plutôt qu'en `clipPath` SVG : même rendu, transitions natives, aucun SVG à dupliquer par élément, comportement fiable sur Safari.
- **Lecteurs d'écran** : pendant l'animation, les lignes sont `aria-hidden` et une copie du texte (`.split-sr`, masquée visuellement) reste lue. Le HTML d'origine revient ensuite.
- **Parallaxe des titres de section conservée** : la montée des blocs n'écrase plus les autres effets (`overwrite: "auto"`) et ne retire pas un `transform` encore utilisé.

---

## 4. Habillage commun (phase 4)

| Élément actuel | Conservé | Refonte desktop | Refonte mobile |
|---|---|---|---|
| **Nav** `#nav.nav` : barre fixe, `.nav__links` (6 ancres), « Me contacter », `.scrolled` à 40 px | `#nav`, `.nav.scrolled`, `#burger`, la logique du lien actif | En haut : barre transparente avec la pilule « Menu » à gauche, « Aly-Ba Dramé. » au centre, et à droite l'horloge `PAR 18:46` (Space Mono) avec un point vert « Disponible », la bascule de thème et l'icône contact. Au-delà d'environ **80 px**, elle se contracte en **pilule** centrée (52 vw, `border-radius: 100rem`, `rgba(185,185,185,.4)` + `backdrop-filter: blur(20px)` avec préfixe `-webkit-`), en 0,6 s `power3.out`. Les liens d'ancrage passent dans le menu. « Me contacter » et la pilule **CV** restent visibles. La nav se re-thème selon la section survolée (`data-theme` + IntersectionObserver). | Pilule pleine largeur moins les gouttières, hauteur 48 px : Menu, nom, contact. Horloge masquée sous 400 px. Zones sûres : `env(safe-area-inset-top)`. |
| **Burger** `#burger` : icône remplacée par `innerHTML` | `#burger` (id et rôle) | Devient la pilule « Menu ». Le libellé passe de « Menu » à « Fermer » par deux `span` empilés, sans `innerHTML`. `aria-expanded` et `aria-controls="menu"` (**A7**). | Cible ≥ 44 px. |
| **Menu** `#menu.menu` : panneau qui glisse du haut, liens 01–07, coordonnées | `#menu`, `.open`, les 7 liens numérotés, l'arrêt de Lenis | **Overlay en thème inversé** : le visuel du hero rétrécit en « fenêtre » arrondie (30 vw). Colonne gauche : liens en Fraunces 300 avec leurs numéros, puis les pilules projets. Colonne droite : cartes « SysTrack, démo jouable », **« CV »** (Voir / Télécharger) et « LinkedIn ». Entrée des colonnes depuis les bords, décalage 0,08 s. Fermeture par le bouton, par **Échap** ou par un lien. **Focus piégé** puis rendu au burger. `data-lenis-prevent`. | Plein écran en `100dvh`, défilable sous 700 px de haut. Carte CV en tête des liens secondaires. Verrouillage du fond (`lenis.stop()` + `overflow: hidden`). |
| **Curseur** `.cursor`, `.cursor--ring`, `body.cursor-hover` | Les deux éléments, l'interpolation à 0,18, le masquage au toucher | Anneau de 96 px avec états `data-state` : `DEFAULT`, `FOCUS` (accent), `TEXT` (« Voir », « Ouvrir », « Tester »), `VIDEO`, `DRAG`. **Masqué au-dessus de `#minitrack-app`** (curseur natif). Le focus clavier reste toujours visible. | Absent. |
| **Barre de progression** `.scroll-progress` | Conservée | Restylée : filet fin couleur d'accent. | Identique. |
| **Retour en haut** `#scroll-top` | `#scroll-top`, `.show` | Pilule de verre, cible de 48 px. | `bottom: calc(1rem + env(safe-area-inset-bottom))`. |
| **Thème** *(nouveau)* | – | Bascule dans la nav ; `localStorage` dans un `try/catch` ; `prefers-color-scheme` comme valeur initiale ; classe posée tôt sur `<html>` par un **script externe** (pas d'inline, CSP oblige). | Identique. |
| **Pages projets** : nav sans burger ni menu sous 760 px (**A8**) | `#nav`, « ← Projets » | **Même nav et même menu que l'accueil**, avec le bouton retour « ← Projets » et la pilule CV. | Menu complet accessible (corrige A8). |

**Livré en phase 4** (`core/nav.js`, `core/theme.js`, `core/cursor.js`, `nojs.css`, CSS d'habillage dans `portfolio.css`) :
- **Nav (5 pages)** :
  - pilule « Menu » ↔ « Fermer » (`#burger`, deux libellés empilés et une icône qui devient une croix) ;
  - nom au centre ; horloge « PAR 18:46 » (Europe/Paris) avec point « Disponible » ;
  - bascule de thème ; contact ; « Me contacter » à partir de 1024 px ; « ← Projets » sur les pages projets ;
  - barre transparente en haut, pilule de verre à partir de 80 px (`max(52vw, 46rem)`, `0.6s` en `power3.out`).
- **Mobile** : pilule pleine largeur moins les marges, 48 px, avec Menu, nom et contact ; horloge à partir de 400 px.
- **Thème par section** : la nav prend le thème de la section qu'elle survole (`main > [data-theme]`, `footer[data-theme]`, IntersectionObserver sur une bande de quelques pixels). Un calcul synchrone au chargement évite tout flash.
- **Menu (5 pages, A8 corrigée)** :
  - thème inversé ; liens 01–07 en Fraunces 300 ; pilules projets, le projet courant portant `aria-current` ;
  - cartes « SysTrack, démo jouable » et LinkedIn ; coordonnées ; « Retour aux projets » sur les pages projets ;
  - desktop en 3 colonnes (liens | fenêtre 30 vw | cartes), qui glissent depuis les bords avec un décalage de 0,08 s ;
  - mobile en une colonne `100dvh`, défilable, toutes les cibles à 44 px minimum.
- **Accessibilité du menu (A7 corrigée)** : `aria-expanded` et `aria-label` tenus à jour ; focus placé sur le premier lien puis piégé (Tab, Maj+Tab) ; fermeture par Échap, par le bouton ou par un lien, avec retour du focus au bouton ; reste de la page `inert` ; défilement verrouillé (Lenis arrêté, `html.menu-open`).
- **Curseur (5 pages)** : anneau de 6rem à l'échelle 1, interpolation 0,18. États `DEFAULT`, `FOCUS`, `TEXT` (`[data-cursor-text]`), `VIDEO`, `DRAG` ; état `HIDDEN` au-dessus de `#minitrack-app`, dans les champs, en plein écran de la démo et hors de la fenêtre. Il apparaît au premier mouvement (A15) et n'existe ni au toucher ni en mouvement réduit. `mix-blend-mode: difference` : lisible sur fond clair comme sombre. Le curseur natif est conservé.
- **Sans JS** : `<noscript>` charge `nojs.css`. Le menu devient une navigation en ligne en haut de page, le bouton Menu (inopérant) disparaît et la barre devient opaque.

**Arbitrages (la fonction gagne)** :
- **Bascule de thème** : elle fonctionne (classe sur `<html>`, choix mémorisé, `prefers-color-scheme` au départ, `aria-pressed`). Tant que les sections gardent leur design d'origine, son effet visible se limite au menu (thème inversé) ; la nav et le curseur suivent la section survolée. Les sections suivront le thème au fil de leur refonte (phases 5 et 6). Il faudra alors appliquer le thème avant le premier affichage (script externe dans `<head>`) pour éviter un flash.
- **Fenêtre du menu** : forme persimmon décorative plutôt que le canvas 3D réellement rétréci. Déplacer le contexte WebGL dans le menu serait coûteux et fragile.
- **CV** : pilule de nav et carte du menu ajoutées en phase 5, avec le fichier (un lien vers un PDF absent casserait le test des liens).
- **`viewport-fit=cover`** : reporté à la **phase 7**, avec les zones sûres du plein écran MiniTrack (`minitrack.css`). La nav, le menu et le retour en haut ont déjà leurs `env(safe-area-inset-*)`, sans effet tant que le meta n'est pas posé.
- La pilule utilise `backdrop-filter` ; elle n'est pas un ancêtre de `#minitrack-app`. En plein écran, la démo passe au-dessus de la nav (A1 corrigée).

---

## 5. Accueil (phase 5)

| Section actuelle (captures `index-1440*`, `index-390*`) | Conservé | Refonte desktop | Refonte mobile |
|---|---|---|---|
| **Hero** : canvas 3D à droite, badge, titre sur 2 lignes, `#typed`, description, 2 CTA, LinkedIn et e-mail | `#hero-canvas`, `.hero__fallback`, `.failed`, `body.no-webgl`, `#typed` + `.caret`, `[data-hero]`, les 2 CTA | **Scène plein écran** en `100svh`. Nœud torique **conservé et ré-éclairé** pour le sombre : matière noire brillante, liseré persimmon. Titre Fraunces géant sur deux lignes indentées (« Aly-Ba / ⇥ Dramé »). Badge « En recherche active d'alternance · Rentrée 2026 » en haut. Machine à écrire avec **le premier libellé écrit dans le HTML** (**A9**) et figée en mouvement réduit (**A10**). **Liste verticale de pilules projets** (SysTrack, Askills, AutoManage ERP, Borne C#, Pylote). Lien « Télécharger mon CV » à côté des CTA. Le nœud ne passe plus sous le texte ni sous la nav (**A16**). | Titre en `clamp(2.75rem, 13vw, 4rem)`. Badge et CTA visibles sans défiler à 390 × 844 (c'est le cas aujourd'hui, à garder). CTA en pleine largeur, lien CV dessous. 3D en qualité réduite, en pause hors écran et sur `visibilitychange` (**A13**). |
| *(nouveau)* **Aperçu projet** | – | Survoler une pilule fait **prendre la scène** à l'aperçu : fond plein cadre, vignette flottante, titre serif, description courte, type. **Trois mises en page** qui alternent. Le clic ouvre la page projet (transition 6.4). SysTrack porte une pastille « Démo jouable » vers `#minitrack`. | **Liste à défilement aimanté** : la pilule centrale pilote l'aperçu (IntersectionObserver, `rootMargin: "-50% 0px -50% 0px"`), un toucher ouvre le projet. Repli acceptable : cartes empilées, visuel et titre toujours visibles. |
| **Bandeau défilant** `.marquee` | Le DOM et `aria-hidden` | Space Mono, `--text-subtle`, vitesse réduite. | Identique. |
| **Manifeste** `#manifesto-text` | Le découpage `.w` / `.lit`, `.accent` | Fraunces 300 géant ; allumage mot à mot (`scrub`). | **Sans épinglage** (empilement simple). |
| **À propos** : photo à gauche, faits en grille de cartes, puces | `[data-reveal]`, le contenu | Titre avec **portrait inséré entre les mots** ; faits en **grille de lignes fines** ; qualités en pilules ; bouton **« Voir mon CV »** sous les faits. Démonstration des primitives (phase 3). | Une colonne ; portrait réduit ; bouton CV pleine largeur. |
| **Compétences** : 4 cartes de catégories + 6 barres | `.bar__fill[data-pct]` | Catégories en **lignes au survol** (logique d'index) ; barres en filet fin, avec le pourcentage en mono. **Barres remplies par défaut** sans JS (**A9**). | Lignes toujours dépliées, rien au survol. |
| **Parcours** : onglets + frise | `.parcours__tab[data-tab]`, `[data-timeline]`, `role="tablist"`, `ScrollTrigger.refresh()` | Onglets en **pilules** avec le motif ARIA complet (`role="tab"`, `aria-selected`, `aria-controls`, flèches) (**A11**). Frise en lignes fines : date en mono, titre en serif. | Pilules de 44 px (**A6**). |
| **Projets** : carte phare SysTrack + 4 cartes en grille, filtres | `.proj__filter[data-filter]`, `.proj-card[data-cat]`, `.hide`, `#minitrack` | Carte **« Projet phare » SysTrack plein cadre**, révélée au MaskReveal. Les autres projets en **lignes façon index** : logo, description, livrables, vignette révélée au survol, « Voir le projet ». Filtres conservés. **Réagencement animé sans Flip** (transition CSS), pour éviter un nouveau fichier vendorisé. | Vignettes visibles d'office ; filtres de 44 px. |
| **Services** : 4 cartes numérotées | – | Lignes au survol, numéros 01–04 en mono. | Lignes dépliées. |
| **Contact** : texte, coordonnées, formulaire | **Formulaire intact** : `#contact-form`, `action`, `method`, les 4 `name`, `required`, `#contact-privacy`, `.form__msg.*`, `button[type=submit]` | Grand appel à l'action en serif (« Travaillons ensemble » suivi d'un filet). **Carte CV complète** à côté des coordonnées. Seuls les styles du formulaire changent : champs à 16 px minimum (**A5**), focus visible, messages masqués par défaut (**A2**), `role="status"` / `aria-live="polite"` en plus (**A11**). | Carte CV au-dessus du formulaire ; champs empilés ; `autocomplete` (`name`, `email`) et `inputmode="email"` ; bouton pleine largeur ; message visible sans défiler. |
| **Footer** : grande phrase, 3 colonnes, année | `#year`, les liens | « Créons quelque chose d'utile. » en Fraunces géant ; horloge ; lien **« CV (PDF) »** dans la colonne Contact ; retour en haut. Année écrite dans le HTML (le JS la met à jour). | Colonnes empilées. |

**Validation** : un envoi Formspree **réel** avec JS et un sans JS (à faire par toi ou avec ton accord, puisque ça t'envoie un e-mail).

**Livré en phase 5** :
- **Organisation des feuilles** : `portfolio.css` est réécrit (base, habillage commun, accueil, CV) et ne lit plus que les nouveaux jetons. L'ancien design part dans `portfolio-legacy.css`, chargé **uniquement par les pages projets**, juste après `portfolio.css`, jusqu'à leur refonte en phase 6. L'accueil ne charge plus aucune règle d'origine.
- **Thème** : l'accueil suit le thème global (sombre par défaut). Ses sections portent `data-theme="auto"` et la nav prend alors le thème courant. Avant tout script, `tokens.css` suit `prefers-color-scheme` : pas de flash pour qui n'a jamais choisi, et pas de script bloquant dans `<head>`. `color-scheme` suit le thème (`--scheme`).
- **Hero** :
  - titre « Aly-Ba / ⇥ Dramé » (deuxième ligne indentée, en italique persimmon), badge alternance, machine à écrire avec son premier libellé dans le HTML ;
  - CTA « Voir mes projets » et « Me contacter », puis « Télécharger mon CV · PDF · 77 Ko » ;
  - liste verticale de pilules projets, avec une pastille « Démo jouable » vers `#minitrack`.
- **Nœud 3D** : ré-éclairé selon le thème (noir brillant à liseré persimmon en sombre, persimmon en clair). Il n'est plus sous le texte (A16). Sa boucle est arrêtée hors écran et quand l'onglet est masqué (A13).
- **Aperçus projets** (desktop à pointeur fin) : au survol ou au focus d'une pilule, l'aperçu prend la scène (fond plein cadre à la couleur du projet, vignette, titre serif, type, description), en trois mises en page qui alternent.
- **Accueil, section par section** :
  - bandeau en Space Mono ; manifeste en Fraunces 300 géant ;
  - À propos : portrait inséré entre les mots, faits en lignes fines, qualités en pilules, « Voir mon CV » ;
  - compétences en lignes, barres en filet fin remplies d'office sans JS (A9) ;
  - Parcours : onglets en pilules au motif ARIA complet (A11) ; frise en lignes, date en mono ;
  - projets : carte phare SysTrack (MaskReveal `card`), autres projets en lignes d'index avec vignette révélée au survol (MaskReveal `row`, visible d'office au toucher), filtres avec `aria-pressed` ;
  - services en lignes ; grand appel « Travaillons ensemble » suivi d'un filet ; carte CV complète ;
  - formulaire **intact** (mêmes `action`, `method`, champs et messages), champs à 16 px (A5), `autocomplete`, `inputmode`, messages dans une zone `role="status"` / `aria-live` (A11) ;
  - pied de page « Créons quelque chose d'utile. » avec horloge, lien CV et retour en haut ; année écrite dans le HTML (A9).
- **CV** (section 9) : fichier publié, 8 liens sur l'accueil, 4 sur chaque page projet (pilule de nav, carte du menu avec Voir / Télécharger, pied de page). Le test du CV passe : la suite ne compte plus aucun `todo`.

**Arbitrages (la fonction gagne)** :
- **Aperçus sur mobile** : option « cartes empilées » plutôt que la liste aimantée. Au toucher, les pilules restent de simples liens, et les visuels sont visibles d'office dans la section Projets. Le badge et les CTA restent ainsi dans le premier écran à 390 × 844.
- **Mises en page des aperçus** : décalées vers la gauche (colonnes 1 à 8), pour ne jamais passer sous la colonne des pilules.
- **Titre « À propos »** : il monte en bloc (`data-reveal`). Le découpage en lignes (`data-split`) casserait le portrait inséré entre les mots.
- **Onglets Parcours sans JS** : les deux frises sont affichées et les onglets masqués (`html.js`).
- **Pilule « CV » de la nav** : une seule action (Voir), faute de place. « Voir » et « Télécharger » sont côte à côte partout ailleurs (menu, carte Contact, hero pour le téléchargement).
- **Visionneuse PDF** : le PDF est servi avec les en-têtes de `vercel.json` (`object-src 'none'`, `X-Frame-Options: DENY`). Je n'ai pas pu vérifier que la visionneuse intégrée de Chrome desktop l'affiche (pas de visionneuse en headless). C'est **à tester à la main** ; si elle est bloquée, la correction toucherait aux en-têtes du seul chemin `/assets/cv/`, ce qui demande ton accord.

---

## 6. Pages projets et transitions (phase 6)

| Actuel (captures `portfolio-details*`) | Refonte (gabarit commun) | Mobile |
|---|---|---|
| Héros sombre : numéro, fil d'Ariane, tags, titre, chapeau, statut, retour | 1. Titre serif géant. 2. Ligne de méta en 3 colonnes : *Type / Contexte / Stack*. 3. **Visuel héros plein cadre**, point d'arrivée de la transition. | Titre en `clamp(2.5rem, 12vw, 3.75rem)` ; méta sur 1 colonne (2 au-delà de 414 px). |
| `[data-gallery]` : fenêtre + 4 vignettes, défilement auto | **Même DOM, même JS**, restylé en fenêtre de navigateur. | Vignettes défilables avec `scroll-snap`, 44 px minimum (déjà 44–49 px aujourd'hui) ; image principale en `aspect-ratio` fixe. |
| Sections `.pd-section` + barre latérale d'infos | « Introduction » + grande phrase en Inter ; **splits collants** : texte collant à gauche, médias révélés au MaskReveal à droite ; encadré chiffres et résultats. | Empilement simple : texte, puis média. |
| Code long sur la page Borne (**A3**) | `overflow-wrap: anywhere` sur `code`. | Plus de débordement à 360 px. |
| *(nouveau)* | **« Projet suivant »** en pleine largeur, en boucle : Askills → ERP → Borne → SysTrack → Askills. | Carte pleine largeur. |
| Navigation par liens simples | **View Transitions cross-document** en CSS pur (`@view-transition { navigation: auto; }`, `view-transition-name: proj-<slug>` partagé entre la vignette d'accueil et le héros). **Repli** : calque `position: fixed` + `clip-path: inset()` qui s'étend, puis `location.href`, avec un drapeau `sessionStorage` dans un `try/catch`. Toujours de vrais `<a href>` ; aucun `preventDefault` si une touche modificatrice est enfoncée ; `pageshow` réinitialise les calques (bfcache). | Identique ; transitions coupées en mouvement réduit. |

---

**Livré en phase 6** :
- **Gabarit commun** sur les 4 pages :
  - fil d'Ariane ; titre serif géant (`[data-split]`) ; chapeau ;
  - méta en 3 colonnes **Type / Contexte / Stack** (1 colonne sur mobile, 2 au-delà de 414 px) ; statut ;
  - **visuel héros plein cadre** (`.pd-cover`, MaskReveal `angled`, point d'arrivée des transitions) ;
  - introduction (sur-titre « Introduction », grande phrase en Inter) ;
  - **galerie fenêtrée** (même DOM, même JS), placée après l'introduction pour ne pas doubler le visuel héros ;
  - sections en **split collant** (en-tête collant à gauche dès 1024 px, contenu à droite ; empilées sur mobile) ;
  - fiche projet et impact ; « **Projet suivant** » en pleine largeur, en boucle (Askills → ERP → Borne → SysTrack → Askills) ;
  - nouveau pied de page commun (avec le lien CV, corrigé : il était tombé dans le pied du menu en phase 5).
- **Thème** : les pages projets suivent le thème global. Le design d'origine (`portfolio-legacy.css`) est **supprimé**. Le cadre de la démo reste sombre (`.demo-band.dark`). `--line` reste un alias pour `minitrack.css`.
- **Transitions** (`core/transition.js`, `motion.css`) :
  - View Transitions cross-document en CSS pur (`@view-transition`, coupées en mouvement réduit) ;
  - visuels partagés `.vt-systrack`, `.vt-askills`, `.vt-erp`, `.vt-borne` : carte phare et vignettes de l'accueil, visuels héros, cartes « Projet suivant » ;
  - durée 1,2 s, `cubic-bezier(.65, 0, .35, 1)`.
- **Repli** (navigateurs sans support) : calque fixe en `clip-path: inset()`, puis navigation, puis atterrissage du visuel à sa place. Toujours de vrais liens (touches modificatrices, clic molette, `target` respectés). Calques nettoyés au retour depuis le bfcache.
- **Navigation interne avec View Transition** : le visuel héros est affiché d'emblée, sans masque. Il ne disparaît donc jamais pendant l'animation.
- **Nav** : sans classe, elle hérite du thème de `<html>` (aucun flash au chargement). Une classe n'est posée qu'au-dessus d'une section au thème imposé (cadre de la démo) ou quand le menu est ouvert.
- **Galeries** : plusieurs par page possibles, pause au survol, au focus et au toucher, `aria-pressed` sur les vignettes, vignettes défilables avec `scroll-snap` (44 px minimum), image principale à ratio fixe (A15).
- **A3 corrigée** : aucun `code` n'élargit plus la page.

**Arbitrages** :
- **Galerie après l'introduction** : ordre de la spec légèrement adapté, pour éviter deux visuels identiques empilés (visuel héros et première image).
- **Splits collants** via `:has()` (Chrome 105+, Safari 15.4+, Firefox 121+) ; sinon, empilement simple, tout aussi lisible.
- **Repli des transitions** : l'atterrissage montre le visuel recadré au format plein écran ; un léger raccord est possible à la fin, sans incidence fonctionnelle.

## 7. Page SysTrack et MiniTrack (phase 7)

| Élément | Règle |
|---|---|
| Démo `#minitrack` | Reste **en haut de page**, juste après le héros. La notice « Démonstration locale, sans connexion. » reste **inchangée**. |
| `#minitrack-app` et son contenu | **Intouchables.** Ajout de `data-lenis-prevent` (**A12**). Révélation par **fondu d'opacité uniquement**. Curseur natif au-dessus. |
| Cadre `.demo-band` / `.demo-stage` / légende / notice | Restylables. A1 est corrigé (`body.mt-locked .demo-band { isolation: auto; }`) : ne réintroduire **aucun** contexte d'empilement actif pendant le plein écran (test de caractérisation). |
| Façade mobile | Dans `.demo-stage` : bouton **« ▶ Lancer la démo »** qui déclenche le **plein écran existant** (`[data-act="full"]`). La page ne reste jamais piégée dans l'îlot défilant. Mode en ligne conservé sur tablette et desktop. |
| `minitrack.css` (`/* mobile */` seulement) | `@container (max-width: 480px)` : barre latérale en icônes ou en onglets bas, filtres sur une colonne, colonnes secondaires masquées (`.mt-hide-sm`). Champs à 16 px (**A5**, 13 px aujourd'hui). Modale et tiroir en plein écran sous 480 px (`inset: 0`, `100dvh`, zones sûres, fermeture de 44 px). Zones sûres sur le plein écran. Toasts en haut, hors de la zone des actions. |
| Validation | Checklist MiniTrack complète en desktop **et** mobile. Exports CSV ouverts sur iOS et Android : comportement noté dans l'inventaire. |

**Livré en phase 7** :
- **Façade « ▶ Lancer la démo »** (`portfolio-details-systrack.html`, `portfolio-details.css`, `portfolio-details.js`) :
  - placée dans `.demo-stage`, à côté de `#minitrack-app` (jamais autour), cachée sans JS ;
  - active sur téléphone (`max-width: 767.98px`, ou pointeur tactile et hauteur ≤ 540 px pour le paysage) ;
  - la démo en ligne devient un aperçu `inert` rogné (`.demo-stage.has-facade`, `overflow: hidden`, sans `transform`, `filter` ni `z-index`) ;
  - un toucher déclenche le bouton existant `[data-act="full"]`, puis le focus passe au bouton de sortie ;
  - à la sortie (bouton ou Échap), la façade revient et reprend le focus ;
  - tablette et desktop : démo en ligne, inchangée.
- **`minitrack.css`** (`/* mobile */`, logique de `minitrack.js` intacte) :
  - plein écran dans les zones sûres : `padding: env(safe-area-inset-*)`, coque en `100dvh` moins les zones sûres, tiroir et notifications décalés ;
  - champs à 16 px sous 768 px et au doigt (**A5**) ;
  - cibles de 44 px au doigt (`pointer: coarse`) : boutons, champs, pagination, navigation, compte ;
  - sous 480 px (`@container`) : barre latérale en **onglets en bas** (libellés conservés dans `title`), filtres sur une colonne, sélecteur de projet extensible, **modale et tiroir plein écran** avec un bouton fermer de 44 px, notifications sous la barre du haut ;
  - tablette au doigt : le sélecteur de projet rétrécit et le nom du compte est masqué, pour que rien ne passe sous le bouton panier ;
  - défilement interne contenu en plein écran (`overscroll-behavior: contain`), pas en ligne ;
  - **A17** : tiroir fermé masqué après sa transition (`visibility`), donc hors d'atteinte du clavier et des lecteurs d'écran.
- **`viewport-fit=cover`** sur les 5 pages (part viewport de **A14**).
- **Tests** : façade (structure, cachée sans JS, vrai bouton), `viewport-fit=cover`, correctifs mobiles de `minitrack.css`, cadre de la démo sans contexte d'empilement (y compris ses états, comme `.has-facade`).
- **Smoke** : façade au doigt, plein écran au téléphone (cibles, champs, onglets, modale, tiroir, notifications), A17, et toute la démo en **paysage 844 × 390**.

**Arbitrages** :
- **Notifications** : sous 480 px, elles s'affichent sous la barre du haut, sur toute la largeur. Elles ne couvrent jamais la sortie du plein écran, le bouton fermer ni les boutons du bas. Elles peuvent passer quelques secondes sur le haut du contenu. Elles laissent passer les touchers (`pointer-events: none`, d'origine).
- **Paysage** : en plein écran à 844 × 390, la barre latérale reste complète (la démo fait plus de 720 px de large). Sa liste défile en interne.
- **Exports CSV sur iOS** : non vérifiables en headless. `minitrack.js` révoque l'URL du Blob 400 ms après le clic. Si Safari attend la confirmation de l'utilisateur plus longtemps, le téléchargement peut échouer. Corriger demanderait de modifier `minitrack.js`, donc ton accord. À tester sur un vrai iPhone.
- **A17** : corrigé dans `minitrack.css`, par le CSS seul, comme prévu.

---

## 8. Intro (phase 8)

- Premier chargement uniquement (`sessionStorage` dans un `try/catch`), au plus 2 s, passable au clic ou au clavier.
- Fond inversé : une fenêtre centrée affiche le hero 3D, des fragments de texte (« Développeur full-stack », « Paris », « Alternance 2026 », l'heure) sautent entre les coins, puis la fenêtre s'ouvre en plein écran.
- Classes `intro` / `curtain` : jamais le mot interdit dans `index.html`.
- Jamais en mouvement réduit.
- **Mobile : recommandation « rien »**, plutôt que 1 s : le LCP mobile est prioritaire.

**Livré en phase 8**
- `assets/js/core/intro-gate.js` : petit script classique dans le `<head>` de l'accueil, après les CSS. Il décide avant le premier rendu et pose `html.intro-play` : desktop à pointeur fin d'au moins 768 px, première visite de la session (`sessionStorage`, dans un `try/catch`), ni mouvement réduit, ni ancre dans l'adresse, ni onglet en arrière-plan, ni venue d'une autre page du site. Il rejoue aussi le thème mémorisé, pour que le fond inversé ne change pas de couleur en cours de route.
- `index.html` : écran `.intro` (`aria-hidden`) en tête de `<body>`, avec la fenêtre et les quatre fragments écrits dans le HTML (« Développeur full-stack », « Paris », « Alternance 2026 », l'heure de Paris mise à jour par `core/nav.js`).
- `motion.css` : toute l'animation est en CSS, elle part donc dès la première image. La fenêtre est un trou dans le fond inversé (`--bg-invert`) et laisse voir le vrai hero dessous. De 0 à 1,05 s, les fragments sautent entre les coins de l'écran et ceux de la fenêtre. De 1,05 à 1,8 s, la fenêtre s'ouvre en plein écran, et le nœud 3D, parti réduit au centre, grandit et glisse à sa place. Le texte du hero reste voilé jusqu'à l'ouverture.
- `core/intro.js` : rend l'intro passable au clic, au clavier ou à la molette (fondu de 0,25 s), retire l'écran à la fin et résout `introDone`. `portfolio.js` attend cette promesse pour lancer l'entrée du hero.
- Filets : sans JS ou en mouvement réduit, `.intro` reste en `display: none`. Si les modules échouent, l'écran se masque seul à 2,3 s et le voile du hero tombe à 2,4 s.

**Arbitrages**
- **Un script bloquant, minuscule.** Le test « scripts différés » admet désormais une seule exception : `intro-gate.js`, sur l'accueil seulement, dans le `<head>` et sous 2 Ko. Sans lui, la page s'afficherait un instant avant d'être recouverte, et on ne pourrait pas tester `sessionStorage` avant le premier rendu. Coût : une petite requête de plus, téléchargée en parallèle des CSS.
- **Rien au toucher**, ni sur téléphone ni sur tablette, comme recommandé.
- **Thème sombre** : le nœud noir brillant reste discret dans la fenêtre, c'est le rendu sombre choisi en phase 5. En thème clair, le nœud persimmon ressort nettement sur le papier.

---

## 9. CV (phase 5) : emplacements

Fichier `assets/cv/cv-aly-ba-drame.pdf` : copie du CV source, 77 Ko. Ajouts à `publicPaths` et au type `.pdf` dans `scripts/preview.mjs`.

Deux liens, toujours côte à côte :
- « Voir le CV » : `target="_blank" rel="noopener"` ;
- « Télécharger » : `download="CV_Aly-Ba_Drame_2026_Developpeur_FullStack.pdf"`.

Libellés accessibles « PDF · 77 Ko ». Jamais d'`<iframe>`, d'`<object>` ni d'`<embed>`. ✅ Livré en phase 5 : le test du CV de `tests/caracterisation.test.mjs` est vert.

| Endroit | Desktop | Mobile |
|---|---|---|
| Nav | Pilule « CV » à côté de « Me contacter » | Dans le menu |
| Menu | Carte « CV » (colonne droite) | Carte en tête des liens secondaires |
| Hero | « Télécharger mon CV » à côté des CTA | Lien texte sous les CTA, visible sans défiler |
| À propos | « Voir mon CV » sous les faits | Pleine largeur |
| Contact | Carte CV complète | Carte au-dessus du formulaire |
| Footer | « CV (PDF) », colonne Contact | Idem |
| Pages projets | Pilule « CV » dans la nav commune | Dans le menu |

---

## 10. Risques et compromis (à valider)

| # | Sujet | Proposition |
|---|---|---|
| R1 | **A1 et A2 étaient en production** | ✅ Corrigés tout de suite après la phase 2, en commits CSS isolés, avec leurs tests. |
| R2 | Lenis arrive sur les pages projets, y compris SysTrack (**fait en phase 2**) | `data-lenis-prevent` sur `#minitrack-app`, arrêt de Lenis sur `body.mt-locked` (observé, `minitrack.js` n'est pas modifié). Couvert par les tests et le smoke. Alternative plus prudente si tu préfères : pas de Lenis sur la page SysTrack. |
| R3 | Flip (réagencement des filtres) | **Pas de Flip** : il faudrait vendoriser un plugin de plus. Transition CSS à la place. |
| R4 | View Transitions | Chromium et Safari récent uniquement ; repli maison ailleurs. Aucune incidence sur la CSP (CSS pur + script externe). |
| R5 | Pylote n'a pas de page projet | La pilule mène à sa ligne dans `#projects`. Pas de transition de page. |
| R6 | Poids des images | `PythonCameraLogo.png` (1,4 Mo) est chargée sur l'accueil. `LogoERP.png` et `LogoBORNE.png` (1,3 Mo chacune), `hero-bg.*`, `profile-img.jpg` et `systrack-logo.svg` sont **publiées sans être utilisées**. Proposition : conversion WebP, faite une fois avec le navigateur headless (aucune dépendance), et retrait des inutilisées de `assets/img` si tu es d'accord. **Phase 9** : images affichées converties en WebP (480, 960 et jusqu'à 1920 px, `srcset`), favicon 64 px ; les PNG d'origine et les images inutilisées restent publiés mais ne sont plus chargés. Leur retrait du dépôt attend ton accord. |
| R7 | Capture Askills « administration » (`books-1.png`) | Elle affiche des noms et des adresses `@assystem.com`. S'ils sont fictifs, aucun souci ; sinon, il faudrait la flouter. |
| R8 | `og:image` 1200 × 630 et `theme-color` | ✅ Phase 9 : une image par page, capturée depuis le haut de la page (`assets/img/og/`), en URL absolue sur le domaine Vercel ; `theme-color` sombre et clair. |
| R9 | Thème sombre par défaut et MiniTrack | La démo garde son `data-theme="dark"` et ses jetons `--mt-*`. Aucun jeton du site ne s'appelle `--mt-*`, et réciproquement. Seul `--line` est partagé (alias conservé). |

---

## 11. Phases, fichiers touchés et critères de sortie

| Phase | Fichiers | Anomalies traitées | Sortie |
|---|---|---|---|
| 1. Audit ✅ | `docs/INVENTAIRE-FONCTIONNEL.md`, `docs/PLAN-REFONTE.md`, `docs/captures/avant/`, `tests/caracterisation.test.mjs`, `scripts/smoke.mjs`, `package.json` | – (constat) | `npm test` vert, smoke de départ consigné |
| 2. Fondations ✅ | `tokens.css`, `motion.css`, `core/motion.js`, `core/lenis.js`, `portfolio.js`, `portfolio-details.js`, `build.mjs`, les 5 pages (`<link>`, polices, scripts) | A12 | Site inchangé fonctionnellement |
| 3. Primitives ✅ | `motion.css`, `core/motion.js`, `portfolio.js` (révélations), `index.html` (À propos) | A4 | Démo sur une section |
| 4. Habillage ✅ | `core/nav.js`, `core/theme.js`, `core/cursor.js`, `nojs.css`, `portfolio.css`, `portfolio-details.css`, les 5 pages (nav, menu, curseur) | A6 (nav et menu), A7, A8, A15 (nav, curseur) | Nav, menu, curseur, thème, desktop et mobile |
| 5. Accueil ✅ | `index.html`, `portfolio.css` (réécrit), `portfolio-legacy.css`, `tokens.css`, `portfolio.js`, `hero3d.js`, `core/nav.js`, `assets/cv/`, `build.mjs`, `preview.mjs`, les 5 pages (CV) | A5 (formulaire), A6, A9, A10, A11, A13, A16 | Test CV vert ; envoi Formspree réel à faire avec ton accord |
| 6. Projets ✅ | 4 pages, `portfolio-details.css` (réécrit), `portfolio-details.js`, `core/transition.js`, `core/nav.js`, `motion.css`, `tokens.css`, `index.html` (transitions) ; `portfolio-legacy.css` supprimé | A3, A15 (galerie) | Gabarit, galeries, transitions et repli |
| 7. SysTrack ✅ | Cadre `.demo-*` et façade (`portfolio-details-systrack.html`, `portfolio-details.css`, `portfolio-details.js`), `minitrack.css` (`/* mobile */`), les 5 pages (`viewport-fit=cover`) | A5 (MiniTrack), A17, viewport de A14 | Checklist MiniTrack complète, desktop et mobile |
| 8. Intro ✅ | `index.html`, `core/intro-gate.js`, `core/intro.js`, `motion.css`, `portfolio.js` | – | ≤ 2 s (1,74 s mesurées), une fois par session |
| 9. Finitions ✅ | Les 5 pages, `tokens.css`, `portfolio.css`, `portfolio-details.css`, `minitrack.css` (focus), `motion.css` (intro), `core/nav.js`, `core/theme.js`, `assets/img/` (WebP, `og/`, favicon), `robots.txt`, `sitemap.xml`, `build.mjs`, `preview.mjs` | A11, A14 | Accessibilité et SEO sans point restant ; CLS ≈ 0 ; perf mobile : voir section 12 (accueil et SysTrack sous 85) ; vrais appareils et Lighthouse officiel à faire |

---

## 12. Finitions (phase 9)

**Livré**
- **Accessibilité** : lien « Aller au contenu » sur les 5 pages (fin de A11), vignettes de galerie nommées, plus de niveau de titre sauté (h5 → h4 dans la pile technique), « Retour en haut » vers `#top`, contrastes AA (séparateurs du fil d'Ariane, libellés des pilules, texte sombre sur « Lancer la démo »), anneau de focus du sélecteur de projet MiniTrack (`minitrack.css`, CSS seul). Audit maison sur les 5 pages, à 1440 et 390 px : noms accessibles, contrastes, focus visible au clavier (105 arrêts dans la démo), titres, `aria-*` orphelins, cibles ≥ 24 px. Plus aucun point.
- **SEO (A14)** : bloc de partage commun (URL canonique, `og:*` en URL absolues, `twitter:card`), `keywords` partout, une image de partage 1200 × 630 par page, `theme-color` sombre et clair (suivi par `core/theme.js`), `robots.txt` et `sitemap.xml`.
- **CLS** : faces de repli ajustées pour Fraunces, Inter et Space Mono (`tokens.css`). Avant, la permutation des polices décalait le premier écran jusqu'à 181 px, pour un CLS de 0,25 à 0,34 sur desktop. Après, aucun bloc ne bouge. L'intro s'anime désormais par transformations (plus de CLS non plus).
- **Poids** : images en WebP avec `srcset` ; Askills passe de 1 080 Ko à 316 Ko au chargement, ERP de 435 à 307 Ko, Borne de 609 à 366 Ko. Favicon : 45 → 3 Ko.
- **Firefox 161** : menu, formulaire, galerie, MiniTrack (plein écran, façade), intro et transition de repli vérifiés, console sans erreur (script BiDi hors dépôt).

**Mesures** (approximation de Lighthouse : 4G lente et processeur ×4 appliqués par DevTools, sans indice de vitesse ; la note exacte viendra du Lighthouse officiel)

| Page | Mobile | Desktop | Remarque |
|---|---|---|---|
| Accueil | ~70 · LCP 2,3 s · CLS 0 · TBT 1,45 s | ~82 · LCP 2,4 s (intro) · CLS 0 | Blocage : GSAP/ScrollTrigger, première mise en forme du texte, Three.js |
| Askills | ~90 · LCP 2,1 s · CLS 0 | ~100 | |
| AutoManage ERP | ~87 · LCP 2,1 s · CLS 0 | ~100 | |
| Borne | ~89 · LCP 2,1 s · CLS 0 | ~100 | |
| SysTrack | ~73 · LCP 2,4 s · CLS 0 | ~100 | Blocage : montage de MiniTrack au chargement |

**Compromis**
- **Intro et LCP desktop** : l'intro (1,8 s, demandée par la spec) retarde par nature l'affichage du titre ; le LCP desktop de l'accueil reste vers 2,4 s au premier chargement de la session.
- **Temps de blocage mobile** : sans Three.js, l'accueil reste vers 74 ; sans MiniTrack, SysTrack vers 75. Le reste vient du socle d'animation commun et de la mise en forme du texte. Atteindre 85 sur ces deux pages demande l'une des options ci-dessous.

**Options proposées (non faites, à arbitrer)**
1. MiniTrack monté à l'approche de la démo (`IntersectionObserver`) plutôt qu'au chargement : `minitrack.js` inchangé, chargé par `portfolio-details.js`.
2. Three.js en version minifiée (`three.module.min.js`, même version 0.160.0) : téléchargement et nouvelle empreinte SHA-256 dans le manifeste, donc ton accord.
3. Sur téléphone, nœud 3D remplacé par son repli CSS : changement de design.
4. Polices auto-hébergées et réduites aux axes utilisés (SOFT et WONK sont toujours à 0) : téléchargement des fichiers, rendu à vérifier.
5. Retrait du dépôt des 22 images qui ne sont plus chargées : les 15 PNG remplacés par leur WebP (captures, portrait, logo Askills, ancien favicon) et les images jamais utilisées (`LogoERP.png`, `LogoBORNE.png`, `PythonCameraLogo.png`, `hero-bg.jpg`, `hero-bg.png`, `profile-img.jpg`, `systrack-icon.svg`). Elles sont publiées sans être chargées (environ 6 Mo).

**Reste manuel** : voir `docs/CHECKLIST-FINALE.md`.

---

## 13. Retours après la phase 9

**Fait**
- **Hero 3D** : le nœud torique laisse place au monogramme « AD » extrudé en chrome. Les contours viennent du favicon, vectorisé par marching squares (`assets/js/logo-ad.js`) ; les rainures du logo séparent les pièces. Le studio de reflets est généré dans Three.js, sans fichier HDR. Le logo se balance au lieu de tourner, pour rester lisible, et se cale dans l'espace libre du hero, mesuré à chaque redimensionnement. Une image fixe (`logo-ad.webp`) sert de repli sans WebGL et remplit la fenêtre du menu.
- **Verre liquide** : d'abord confié à liquidGL 3.0.0, remplacé ensuite par un filtre SVG en direct (section 14).
- **Curseur** : l'anneau se recentre. Sa position passait par `transform`, que son `scale` réduisait.
- **Machine à écrire** : « Étudiant en Licence Informatique » remplace « Étudiant en BTS SIO ».
- **MiniTrack** : la démo se charge à l'approche, et l'export CSV laisse 60 s au téléchargement (Safari iOS).
- **Icônes** : jeu complet (ICO, SVG, Apple 180, manifeste 192, 512 et masquable). L'icône Apple était celle de Bootstrap.
- **Typographie** : plus aucun tiret cadratin dans le site, ce que le test vérifie.

**Arbitrages**
- **Performance desktop de l'accueil.** Elle se situe autour de 67 à 70 en mesure approchée : l'intro retarde le LCP, et la construction du logo chromé bloque environ 300 ms. Les pages projets restent autour de 100.

**Bloqué par une règle**
- **Page 404 personnalisée** : elle exigerait une sixième page HTML, alors que la règle et le test de sécurité imposent exactement cinq pages dans `dist/`.

---

## 14. Retours du 1er décembre (trois vidéos, Firefox)

**Logo SysTrack étiré pendant la transition.** Firefox n'a pas les View Transitions entre documents : il passe par le calque maison (`.pt-layer`), qui clone le visuel du projet. La règle qui étire les captures plein cadre (`.pt-layer img`) touchait aussi le logo SVG de la maquette, qui gonflait jusqu'à remplir l'écran. Elle exclut désormais les SVG.

**Verre liquide pixélisé et figé.** liquidGL photographie toute la page avec son propre moteur de rendu, puis réfracte cette photo. Trois défauts en découlent :
- sous WebGPU, la texture plafonne à 8 192 px, et une page de 11 000 px tombe à 72 % de sa définition ;
- la photo vieillit : les révélations et les titres joués depuis n'y figurent pas, et les images recadrées (`object-fit`) y sortent mal ;
- chaque nouvelle photo bloque le fil principal 150 à 400 ms.

Le verre est refait sans bibliothèque. Une carte de déplacement, dessinée en canvas à la taille de la pilule, pilote un filtre SVG `feDisplacementMap`, appliqué une fois par canal de couleur : le rouge dévie un peu moins que le bleu, d'où l'aberration chromatique. Le bord ramène le contenu voisin dans la courbe, et le centre reste net.
- **Chrome et Edge** appliquent ce filtre à l'arrière-plan (`backdrop-filter: url(#glass-lens)`).
- **Firefox** n'accepte pas de filtre SVG en arrière-plan. La page y est peinte en direct dans le calque (`-moz-element(#contenu)`, `-moz-element(#footer)`), recalée à chaque image sur l'horloge de Lenis, puis filtrée (`filter: url(#glass-lens)`).
- **Safari** garde le verre CSS (flou), comme le tactile et la préférence « transparence réduite ».

Le calque déborde de 24 px autour de la pilule pour lire le contenu voisin ; `clip-path` le recoupe ensuite en pilule. La carte n'est refaite qu'une fois la pilule stabilisée : la refaire à chaque image de la transition coûtait 70 à 90 ms par image sous Chrome. liquidGL est retiré du dépôt, du build et du manifeste.

**Titres qui apparaissent d'un coup.** `gsap.ticker.lagSmoothing(0)` (réglage de Lenis) laisse GSAP rattraper tout le temps perdu après une pause du fil principal. Quand une photo de liquidGL tombait pendant la montée d'un titre, l'animation sautait à sa fin. Sans photo, plus de pause : sous Firefox, aucune image au-delà de 50 ms pendant tout le défilement de l'accueil, et chaque titre monte en 0,8 s.

---

## 15. Les « 20 signes d'un site fait par une IA » (1er décembre)

Revue du site point par point, et ce qui a changé :

1. **Flèches** : retirées des liens et boutons (« Me contacter », « Voir le projet », « LinkedIn », retours). Le bouton icône « remonter en haut » garde la sienne, c'est son seul libellé visible. Les « → » des textes sont devenus des phrases.
2. **Petits points** : point orange après le nom, 210 points médians séparateurs, grille de fond de la démo et trois pastilles de fenêtre des maquettes retirés.
3. **Surtitres** : « 01 À propos », « Introduction », « Architecture »… supprimés ; catégories des projets et badge d'alternance en texte courant, sous le titre.
4. **Fond crème** : le thème clair passe du papier `#f3f1ea` au blanc.
5. **Mot en italique** : plus de mot isolé en italique orange (« Dramé », « utiles », « d'utile », « tête », « Track »).
6. **Étincelles** : icône « Projet phare » et séparateurs « ✦ » du ruban retirés.
7. **Tout en cartes** : carte CV, cartes du menu, fonctionnalités et résultats des pages projets aplatis en simples filets.
8. **« simple »** : « simplement », « simplifier », « simplifié » reformulés.
9. **Sections numérotées** : numéros du menu, des sections, des compétences, des projets, des services et des défis retirés.
10. **Rond vert** : pastille de disponibilité retirée partout (nav, menu, hero, démo, pied de page).
11. **Halo flou** : halo bleu derrière la démo et dégradés radiaux des maquettes remplacés par des aplats.
12. **Instrument Serif** : le site utilisait Fraunces, de la même famille. Titres en TeX Gyre Heros Bold, clone libre d'Helvetica (voir plus bas).
13. **Bordures à gauche** : aucune dans le site.
14. **Trois blocs** : trois tuiles de chiffres des maquettes retirées, pied de page passé de trois colonnes à deux.
15. **Pastilles** : projets à la une, menu, filtres, onglets, badge d'alternance, technologies et étapes de la démo en texte souligné ou en liste ; boutons à angles doux.
16. **« vrai »** : « une vraie capacité », « pour de vrai » reformulés.
17. **Chiffres inventés** : tuiles « −75 % », « < 200 ms », « 100 % », « 15+ », « 1 cmd », « 0 lib » et chiffres des maquettes retirés, pourcentages des barres de compétences masqués. Les faits vérifiables (trois rôles, MVC, DAO) restent dans le texte et les fiches.
18. **Phrases de deux mots** : « Travaillons ensemble », « Projet phare », « Démo jouable », « Ma manière de travailler »… remplacées par des phrases complètes ; les énumérations de trois qualités ramenées à deux.
19. **Apparition au défilement** : retirée partout, puis rétablie sur l'accueil à ta demande (blocs, titres, médias, barres, manifeste). Les pages projets n'en ont plus, et l'onglet choisi du parcours s'affiche sans fondu. Restent l'entrée du hero au chargement, l'intro, les transitions entre pages et les survols.
20. **Effet pixel** : aucun dans le site (le verre pixélisé avait déjà été corrigé).

**Arbitrages**
- **Police.** Le fichier fourni est l'Helvetica Bold d'Apple (© Apple, © Linotype), une police commerciale : la publier reviendrait à la redistribuer sans licence. Les titres utilisent TeX Gyre Heros Bold 2.004, téléchargé depuis CTAN (licence GUST, dérivée de la LPPL) et emballé en WOFF2 sans toucher aux tables : 52 Ko au lieu de 135, rendu identique à l'OTF sous Chrome et Firefox. Licence, provenance et empreinte de l'OTF sont dans `assets/vendor/tex-gyre-heros-2.004/`.
- **Barres de compétences.** `.bar__fill[data-pct]` est un point d'accroche à conserver : les barres restent, sans pourcentage affiché.

**Bannière SysTrack.** L'image fournie (logo et accroche « ERP, pilotage, performance ») remplace les quatre visuels où le logo « ST » était seul sur fond bleu : le projet phare et l'aperçu au survol de l'accueil, le visuel héros de la page SysTrack, la carte « Projet suivant » de la page Borne. Son cadre blanc et ses coins arrondis sont retirés, et elle est déclinée en WebP sur trois largeurs (480, 960 et 1600 px, de 5 à 18 Ko), cadrée au centre.

**Aperçus du hero en bannière.** Les bannières fournies pour Askills, AutoManage ERP et la borne reprennent le titre, le type et la description de chaque projet : chaque aperçu au survol affiche donc sa bannière seule, en grand (huit colonnes sur douze, 16:9), sans le texte en double dessous. SysTrack suit la même règle. Pylote n'avait pas de bannière : une version au même style (fond violet sombre, rubans lumineux, texte centré en Inter) a été générée, à remplacer par une image définitive si besoin. Pour AutoManage, c'est la version carrée qui est recadrée en 16:9 : elle garde tout le texte.

**Liste des projets du hero.** Le flou d'arrière-plan des anciennes pastilles restait actif une fois leur forme aplatie : il dessinait un rectangle sur le logo 3D. Il est retiré, ainsi que les fonds du mode aperçu ; une ombre de la couleur du fond détache le texte. Le logo 3D garde aussi plus de marge (balancement, inclinaison et épaisseur comprises) et ne passe plus derrière la liste.
