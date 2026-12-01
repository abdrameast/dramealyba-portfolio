# Checklist d'acceptation de la refonte (fin de phase 9)

Reprend la section 12 de la spécification, point par point, sur la branche `refonte-metalab`. Mise à jour après les retours de phase 9.

- ✅ : vérifié, automatiquement (`npm test`, `npm run smoke`) ou par une mesure décrite ici.
- ⚠️ : vérifié avec une réserve.
- 🔲 : reste à faire à la main (appareil réel, compte externe, outil officiel).

Bilans au moment de la rédaction :
- `npm test` : 30 tests verts ;
- `npm run build` : 5 pages HTML ;
- `npm run smoke` : 624 OK · 0 ÉCHEC · 0 ÉCART · 0 INFO.

## Technique

| | Point | État |
|---|---|---|
| ✅ | `npm test` vert, nouveaux tests compris ; `npm run build` passe ; `dist/` contient exactement les 5 pages | 30 tests (6 de sécurité, 24 de caractérisation) ; `robots.txt`, `sitemap.xml`, `favicon.ico` et `site.webmanifest` publiés en plus, sans page HTML supplémentaire. |
| ✅ | CSP inchangée ; aucun script inline, aucun `on*=`, aucune ressource externe hors Google Fonts | `vercel.json` intact. Un seul script non différé, externe et local : `core/intro-gate.js` (accueil, moins de 2 Ko, testé). |
| ✅ | SHA-256 vendorisés intacts | Bibliothèques d'origine intactes. liquidGL, ajouté puis retiré (verre liquide refait en filtre SVG), n'est plus au manifeste. TeX Gyre Heros Bold (titres) ajouté avec son empreinte. |
| ✅ | `preloader` et `importmap` absents de `index.html` | Test de sécurité d'origine. |

## Fonctionnel (desktop et mobile)

| | Point | État |
|---|---|---|
| ⚠️ | Formulaire : envoi réel en JS, envoi sans JS, messages d'erreur, de chargement et de succès | Envoi réel en JS fait le 30/11/2026 (adresse fictive). Messages vérifiés par le smoke (réponses simulées). 🔲 Envoi réel **sans JS** non fait : il enverrait un second e-mail. |
| ⚠️ | CV : « Voir » et « Télécharger » depuis la nav, le menu, le hero, À propos, Contact, le footer et chaque page projet | Liens et PDF servi vérifiés (tests, smoke). 🔲 Ouverture réelle du PDF à vérifier dans Chrome, Firefox, Safari, et sur iPhone et Android. |
| ⚠️ | MiniTrack : checklist 8.4 complète, dont les 3 exports CSV, le plein écran et Échap | Verte aux 4 largeurs et en paysage (smoke), et sous Firefox. Le lien du fichier exporté est désormais libéré au bout de 60 s, au lieu de 400 ms, pour laisser Safari confirmer le téléchargement. 🔲 À vérifier sur un vrai iPhone. |
| ✅ | Onglets Parcours, filtres, machine à écrire, manifeste, barres, galeries (vignettes et défilement auto), menu, ancres, retour en haut | Smoke, aux 4 largeurs. |
| ✅ | Repli 3D si WebGL est désactivé | Repli CSS vérifié (smoke). 🔲 Contrôle visuel manuel avec WebGL coupé dans le navigateur, conseillé une fois. |
| ✅ | Tout reste lisible et utilisable sans JavaScript et en mouvement réduit | Passes « sans JS » et « mouvement réduit » du smoke (intro masquée, contenu entier, formulaire natif). |

## Expérience

| | Point | État |
|---|---|---|
| ✅ | Aucune coupure blanche entre les pages | View Transitions (Chromium, Safari récent) et repli maison ; repli vérifié aussi sous Firefox. |
| ✅ | Tous les médias entrent par le MaskReveal (MiniTrack : fondu seul) | Phases 3, 5 et 6 ; aucune propriété persistante sur les ancêtres de `#minitrack-app` (testé). |
| ✅ | Nav : de la barre à la pilule, re-thème selon la section | Smoke. |
| ✅ | Curseur à états sur desktop, absent au toucher et au-dessus de MiniTrack | Smoke. |

## Mobile

| | Point | État |
|---|---|---|
| ⚠️ | Validé à 360, 390, 414 px en portrait, 844 px en paysage, 768 px en tablette, sur un vrai iPhone et un vrai Android | Émulation : 360, 390, 768 et 844 × 390 (smoke), 412 px (mesures de performance). 🔲 414 px non émulé dans le smoke (encadré par 390 et 768). 🔲 **Vrais appareils** : iPhone (Safari) et Android (Chrome). |
| ✅ | Aucun défilement horizontal ; cibles ≥ 44 px ; champs à 16 px minimum | Smoke, partout (démo comprise). |
| ✅ | Badge alternance et CTA visibles sans défiler | Smoke. |
| ✅ | MiniTrack utilisable au doigt de bout en bout (façade plein écran, modales et tiroir plein écran) | Smoke, téléphone et paysage. |
| ⚠️ | Lighthouse mobile : Perf ≥ 85, A11y ≥ 95, CLS < 0,05, LCP < 2,5 s | Mesures approchées (DevTools, 4G lente et processeur ×4). CLS ≈ 0 et LCP 2,1 à 2,4 s partout. Perf : 85 à 89 sur les pages projets, ~83 sur SysTrack (démo chargée à l'approche), **~69 sur l'accueil** (temps de blocage : animations, mise en forme du texte, logo 3D). Desktop : ~100 sur les pages projets, 67 à 70 sur l'accueil (intro et construction du logo). A11y : audit maison sans point restant. Options pour l'accueil et SysTrack : `docs/PLAN-REFONTE.md`, section 12. 🔲 **Lighthouse officiel** à lancer (Edge ou Chrome, DevTools > Lighthouse, mobile puis desktop, en navigation privée). |

## Tests manuels restants (récapitulatif)

1. **iPhone (Safari)** : parcours complet, MiniTrack au doigt, export CSV, ouverture du CV, intro absente.
2. **Android (Chrome)** : même parcours.
3. **Lighthouse officiel**, mobile et desktop, sur l'accueil et SysTrack au minimum.
4. Ouverture du PDF du CV dans Chrome, Firefox et Safari.
5. Envoi sans JS du formulaire, si un second e-mail de test ne te gêne pas.
6. L'intro, vue une fois en vrai dans chaque thème (nouvel onglet : elle ne se rejoue pas dans la session).
7. Après mise en ligne : aperçu de partage (LinkedIn Post Inspector, par exemple) pour vérifier les images 1200 × 630.

## Revue des points demandés

| | Point | État |
|---|---|---|
| 🔲 | Page 404 personnalisée | Absente : Vercel sert sa page par défaut. Elle exigerait une sixième page HTML, alors que la règle et le test de sécurité en imposent exactement cinq. À arbitrer. |
| ✅ | Appel à l'action dans le premier écran | « Voir mes projets », « Me contacter » et « Télécharger mon CV », visibles sans défiler aux 4 largeurs (smoke). |
| ✅ | Titre par page | 5 titres distincts. |
| ✅ | Description par page | 5 descriptions distinctes. |
| ✅ | Image de partage | Une image 1200 × 630 par page, en URL absolue, régénérée avec le logo 3D. |
| ✅ | Jeu de favicons | ICO, SVG, icône Apple, manifeste avec icônes 192, 512 et masquable. |
| ✅ | Texte alternatif sur les images | Toutes les images ont un `alt` (test) : descriptif pour le contenu, vide pour le décor. |
| ✅ | États de chargement | Formulaire (« Envoi en cours… », bouton désactivé), démo MiniTrack (indicateur, `aria-busy`), images à dimensions réservées, logo 3D en fondu. |
| ✅ | Erreurs de formulaire | Validation native des champs requis et de l'e-mail ; erreur Formspree affichée dans une zone `role="status"`. |
| ⚠️ | Page de confirmation | Avec JS : message de succès sur la page. Sans JS : page de Formspree. Une confirmation maison demanderait soit une sixième page, soit une redirection Formspree (`_next`, selon l'offre du compte). |
| ✅ | Adresse de contact réelle | E-mail et téléphone réels, cliquables (`mailto:`, `tel:`), dans le menu, la section Contact et le pied de page. |
| ✅ | Images compressées | WebP en trois largeurs, JPEG de partage à 82 %, icônes légères. Restent publiés sans être chargés : les 22 anciens PNG et images inutilisées (retrait possible). |
