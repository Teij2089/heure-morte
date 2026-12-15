# Notre frigo — inventaire du frigo, du congélateur et des placards

Application web installable (PWA) pour Android et iPhone, publiée par GitHub Pages à l'adresse **https://teij2089.github.io/heure-morte/frigo/**, synchronisée en temps réel via Firebase Firestore (plan gratuit), dans le **même projet et sous le même code familial** que « Nos courses » et « Nos recettes ».

👉 **Pour installer : [GUIDE-INSTALLATION.md](GUIDE-INSTALLATION.md).**
👉 **Données et échanges avec les deux autres applications : [FORMAT-ECHANGE.md](FORMAT-ECHANGE.md).**

## Fonctionnalités

- Produits avec nom, quantité et unité (pièces, g, kg, ml, L, paquets), emplacement (frigo, congélateur, placard), date de péremption facultative, catégorie d'aliment devinée automatiquement, photo facultative.
- Liste par emplacement, recherche, filtres (tout, frigo, congélateur, placards, bientôt périmés).
- Codes couleur : rouge = périmé ou aujourd'hui, orange = dans les 3 jours, vert = ok. Écran **⏰ À utiliser vite**.
- **+ / −** en un tap, **✓ Fini** (propose d'ajouter à la liste de courses), jeté, annulation.
- Produits fréquents : catégorie, emplacement, quantité et durée de conservation habituelles proposées.
- **🛒 Vers « Nos courses »** : sur chaque produit, en groupe depuis « À utiliser vite » et « Terminés », sans doublon.
- **🧊 Depuis « Nos courses »** : bouton « Ranger au frigo » en cochant un article, rangement en vidant la liste, et bandeau « articles cochés à ranger » dans l'inventaire.
- **🍳 Avec « Nos recettes »** : recettes faisables avec le stock (et ce qui manque), envoi des ingrédients manquants dans la liste de courses, « J'ai cuisiné cette recette » qui retire les quantités utilisées (confirmation et ajustement).
- Synchronisation temps réel, hors ligne (cache Firestore + service worker), message clair si les règles Firebase ne sont pas publiées, mode sombre, texte agrandi, interface en français.

## Contenu

| Chemin | Rôle |
|---|---|
| `../docs/frigo/` | L'application, publiée telle quelle (aucune compilation). |
| `../docs/frigo/app.js` | Écrans, synchronisation Firebase, envois vers les autres applications. |
| `../docs/frigo/produits.js` | Catégories, emplacements, unités, dates, habitudes, conversions courses ↔ inventaire (sans réseau). Aussi chargé par « Nos courses ». |
| `../docs/frigo/cuisine.js` | Recettes ↔ stock : correspondances, manquants, « J'ai cuisiné » (sans réseau). |
| `../docs/frigo/sw.js` | Service worker (hors ligne). **Changez `VERSION` à chaque mise en ligne.** |
| `../docs/frigo/vendor/firebase.js` | SDK Firebase 13.5 (app, auth, firestore) regroupé localement. |
| `../docs/courses/firebase-config.js` | Clés Firebase, **partagées** avec « Nos courses » (pas de copie dans `docs/frigo`). |
| `../docs/courses/categories.js`, `../docs/recettes/ingredients.js`, `../docs/recettes/courses-bridge.js` | Modules des deux autres applications réutilisés tels quels (rayons, lecture des quantités, anti-doublon). |
| `firestore.rules` | Règles de sécurité communes aux trois applications (copie identique dans `liste-courses/` et `carnet-recettes/`). |
| `firebase.json` | Configuration des émulateurs pour les tests. |
| `tests/` | Tests de la logique (Node) et de bout en bout (Playwright + émulateurs). |
| `outils/` | Régénération des icônes et du SDK. |

## Développement et tests

```bash
# Tests de la logique (catégories, dates, correspondances recettes/stock, anti-doublon)
node --test notre-frigo/tests/logique.test.mjs

# Tests de bout en bout : deux téléphones (Pixel 7 + iPhone 14), « Nos courses » et « Nos recettes »
cd notre-frigo && npx firebase-tools emulators:start --only auth,firestore --project liste-courses-867a9 &
cd .. && python3 -m http.server 8000 --directory docs &
node notre-frigo/tests/e2e.mjs            # ajouter un dossier en argument pour des captures d'écran
```

Le test de bout en bout ouvre les applications avec `?emulateur=1` (émulateurs locaux) et bloque toute requête vers les serveurs Google : il ne touche jamais la vraie base. Il vérifie aussi le message « Accès refusé » en rechargeant temporairement les anciennes règles dans l'émulateur.

Pour essayer à la main : `python3 -m http.server 8000 --directory docs`, puis http://localhost:8000/frigo/?emulateur=1 (émulateurs lancés) ou sans paramètre (vraie base).

- Régénérer le SDK : `npm i firebase@13.5.1 esbuild && npx esbuild notre-frigo/outils/firebase-entry.js --bundle --format=esm --minify --outfile=docs/frigo/vendor/firebase.js`
- Régénérer les icônes : `python3 notre-frigo/outils/icones.py` (Pillow).
