# Nos recettes — carnet de recettes de famille

Application web installable (PWA) pour Android et iPhone, publiée par GitHub Pages à l'adresse **https://teij2089.github.io/heure-morte/recettes/**, synchronisée en temps réel via Firebase Firestore (plan gratuit), dans le **même projet et sous le même code familial** que la liste de courses « Nos courses ».

👉 **Pour installer : [GUIDE-INSTALLATION.md](GUIDE-INSTALLATION.md).**
👉 **Format d'échange avec la liste de courses : [FORMAT-ECHANGE.md](FORMAT-ECHANGE.md).**

## Fonctionnalités

- Fiches recettes : nom, photo, catégorie (entrée, plat, dessert, goûter), origine (« de Mamie »), personnes, temps de préparation, cuisson et repos, difficulté, ingrédients, étapes, astuces.
- Saisie rapide : ligne entière (« 200 g de farine ») rangée automatiquement en quantité, unité, ingrédient et rayon ; collage d'une liste ; minuteurs détectés dans le texte des étapes (« cuire 25 minutes »).
- Ajustement des quantités au nombre de personnes, avec arrondis lisibles (¼, ½, ¾, 5 g près…) et accords (« 1 œuf » → « 2 œufs »).
- Liste de courses par rayon, à décocher selon ce qu'on a, à partager en texte.
- **🛒 Envoi en un tap dans « Nos courses »**, avec quantités, rayons, prix connus, fusion sans doublon et annulation.
- Recherche par nom, ingrédient, personne ; filtres par catégorie, favoris, origine ; tris.
- Favoris communs, note par personne et moyenne de la famille, historique des fois où la recette a été cuisinée.
- Mode cuisine : une étape par écran en gros caractères, taille réglable, écran maintenu allumé (Wake Lock), balayage, minuteurs multiples avec alarme plein écran.
- Synchronisation temps réel, hors ligne (cache Firestore + service worker), code familial sans compte.
- Interface en français, thème clair / sombre / auto, texte agrandi, sauvegarde et restauration en fichier.

## Contenu

| Chemin | Rôle |
|---|---|
| `../docs/recettes/` | L'application, publiée telle quelle (aucune compilation). |
| `../docs/recettes/app.js` | Écrans, synchronisation Firebase, mode cuisine, minuteurs. |
| `../docs/recettes/ingredients.js` | Lecture des ingrédients, unités, ajustement des quantités, durées. |
| `../docs/recettes/courses-bridge.js` | Pont vers « Nos courses » : calcul des ajouts, fusions et anti-doublons (sans réseau). |
| `../docs/recettes/categories.js` | Rayons et classement automatique, **identique** à `../docs/courses/categories.js`. |
| `../docs/recettes/firebase-config.js` | Clés Firebase (les mêmes que « Nos courses »). Vide = mode test local. |
| `../docs/recettes/exemples.js` | 4 recettes d'exemple. |
| `../docs/recettes/sw.js` | Service worker (hors ligne). **Changez `VERSION` à chaque mise en ligne.** |
| `../docs/recettes/vendor/firebase.js` | SDK Firebase 13.5 (app, auth, firestore) regroupé localement. |
| `firestore.rules` | Règles de sécurité communes aux deux applications. |
| `firebase.json` | Configuration des émulateurs pour les tests. |
| `tests/` | Tests de la logique (Node) et de bout en bout (Playwright + émulateurs). |
| `outils/` | Régénération des icônes, du SDK et du ZIP. |

## Données (Firestore)

```
familles/{CODE}/recettes/{id}   fiche recette (voir FORMAT-ECHANGE.md § 5)
familles/{CODE}/photos/{id}     { data: "data:image/jpeg;base64,…", updatedAt }  photo en grand (≤ 700 Ko)
familles/{CODE}/articles/{id}   liste de courses (écrite par l'envoi 🛒, voir FORMAT-ECHANGE.md § 2)
familles/{CODE}/memoire/{clé}   mémoire des prix et rayons de « Nos courses » (lue seulement)
```

## Développement et tests

```bash
# Tests de la logique (ingrédients, quantités, anti-doublons)
node --test carnet-recettes/tests/logique.test.mjs

# Tests de bout en bout : deux téléphones (Pixel 7 + iPhone 14) et « Nos courses »
cd carnet-recettes && npx firebase-tools emulators:start --only auth,firestore --project liste-courses-867a9 &
cd .. && python3 -m http.server 8000 --directory docs &
node carnet-recettes/tests/e2e.mjs            # ajouter un dossier en argument pour des captures d'écran
```

Le test de bout en bout ouvre l'application avec `?emulateur=1` (émulateurs locaux) et bloque toute requête vers les serveurs Google : il ne touche jamais la vraie base.

Pour essayer à la main : `python3 -m http.server 8000 --directory docs`, puis http://localhost:8000/recettes/?emulateur=1 (émulateurs lancés) ou sans paramètre (vraie base).

- Régénérer le SDK : `npm i firebase@13.5.1 esbuild && npx esbuild carnet-recettes/outils/firebase-entry.js --bundle --format=esm --minify --outfile=docs/recettes/vendor/firebase.js`
- Régénérer les icônes : `python3 carnet-recettes/outils/icones.py` (Pillow).
- Fabriquer le ZIP : `bash carnet-recettes/outils/fabriquer-zip.sh` → `carnet-recettes/carnet-recettes.zip`.
