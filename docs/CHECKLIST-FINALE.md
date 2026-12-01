# Checklist d'acceptation de la refonte (fin de phase 9)

Reprend la section 12 de la spécification, point par point, au 01/12/2026, sur la branche `refonte-metalab`.

- ✅ : vérifié, automatiquement (`npm test`, `npm run smoke`) ou par une mesure décrite ici.
- ⚠️ : vérifié avec une réserve.
- 🔲 : reste à faire à la main (appareil réel, compte externe, outil officiel).

Bilans au moment de la rédaction :
- `npm test` : 27 tests verts ;
- `npm run build` : 5 pages HTML ;
- `npm run smoke` : 623 OK · 0 ÉCHEC · 0 ÉCART · 0 INFO.

## Technique

| | Point | État |
|---|---|---|
| ✅ | `npm test` vert, nouveaux tests compris ; `npm run build` passe ; `dist/` contient exactement les 5 pages | 27 tests (6 de sécurité, 21 de caractérisation) ; `robots.txt` et `sitemap.xml` publiés en plus, sans page HTML supplémentaire. |
| ✅ | CSP inchangée ; aucun script inline, aucun `on*=`, aucune ressource externe hors Google Fonts | `vercel.json` intact. Un seul script non différé, externe et local : `core/intro-gate.js` (accueil, moins de 2 Ko, testé). |
| ✅ | SHA-256 vendorisés intacts | Aucun fichier vendorisé modifié ni ajouté. |
| ✅ | `preloader` et `importmap` absents de `index.html` | Test de sécurité d'origine. |

## Fonctionnel (desktop et mobile)

| | Point | État |
|---|---|---|
| ⚠️ | Formulaire : envoi réel en JS, envoi sans JS, messages d'erreur, de chargement et de succès | Envoi réel en JS fait le 30/11/2026 (adresse fictive). Messages vérifiés par le smoke (réponses simulées). 🔲 Envoi réel **sans JS** non fait : il enverrait un second e-mail. |
| ⚠️ | CV : « Voir » et « Télécharger » depuis la nav, le menu, le hero, À propos, Contact, le footer et chaque page projet | Liens et PDF servi vérifiés (tests, smoke). 🔲 Ouverture réelle du PDF à vérifier dans Chrome, Firefox, Safari, et sur iPhone et Android. |
| ⚠️ | MiniTrack : checklist 8.4 complète, dont les 3 exports CSV, le plein écran et Échap | Verte aux 4 largeurs et en paysage (smoke), et sous Firefox. 🔲 Export CSV sur un vrai iPhone : le lien du fichier est révoqué 400 ms après le clic dans `minitrack.js`, ce qui peut gêner Safari. La correction demanderait de toucher `minitrack.js`, avec ton accord. |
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
| ⚠️ | Lighthouse mobile : Perf ≥ 85, A11y ≥ 95, CLS < 0,05, LCP < 2,5 s | Mesures approchées (DevTools, 4G lente et processeur ×4). CLS ≈ 0 et LCP 2,1 à 2,4 s partout. Perf : 87 à 90 sur les pages projets, **~70 sur l'accueil et ~73 sur SysTrack** (temps de blocage). A11y : audit maison sans point restant. Options pour l'accueil et SysTrack : `docs/PLAN-REFONTE.md`, section 12. 🔲 **Lighthouse officiel** à lancer (Edge ou Chrome, DevTools > Lighthouse, mobile puis desktop, en navigation privée). |

## Tests manuels restants (récapitulatif)

1. **iPhone (Safari)** : parcours complet, MiniTrack au doigt, export CSV, ouverture du CV, intro absente.
2. **Android (Chrome)** : même parcours.
3. **Lighthouse officiel**, mobile et desktop, sur l'accueil et SysTrack au minimum.
4. Ouverture du PDF du CV dans Chrome, Firefox et Safari.
5. Envoi sans JS du formulaire, si un second e-mail de test ne te gêne pas.
6. L'intro, vue une fois en vrai dans chaque thème (nouvel onglet : elle ne se rejoue pas dans la session).
7. Après mise en ligne : aperçu de partage (LinkedIn Post Inspector, par exemple) pour vérifier les images 1200 × 630.
