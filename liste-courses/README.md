# Nos courses — liste de courses partagée

Application web installable (PWA), publiée par GitHub Pages à l'adresse https://teij2089.github.io/heure-morte/courses/ , pour Android et iPhone, synchronisée en temps réel via Firebase Firestore (plan gratuit).

👉 **Pour installer : lisez [GUIDE-INSTALLATION.md](GUIDE-INSTALLATION.md).**

## Contenu

| Chemin | Rôle |
|---|---|
| `../docs/courses/` | L'application complète, publiée telle quelle par GitHub Pages (aucune compilation). |
| `../docs/courses/firebase-config.js` | **Seul fichier à modifier** : vos clés Firebase. Vide = mode test local, sans partage. |
| `../docs/courses/app.js` | Logique de l'application (liste, totaux, mémoire des prix, synchronisation). |
| `../docs/courses/categories.js` | Catégories et mots-clés pour le classement automatique par rayon. |
| `../docs/courses/sw.js` | Service worker : ouverture hors ligne. Changez `VERSION` à chaque mise en ligne. |
| `../docs/courses/vendor/firebase.js` | SDK Firebase 13.5.1 (app, auth, firestore) regroupé localement. |
| `firestore.rules` | Règles de sécurité à coller dans la console Firebase. |
| `firebase.json` | Configuration pour Firebase Hosting / émulateurs (facultatif). |
| `outils/` | Scripts de régénération des icônes et du SDK (facultatif). |

## Données (Firestore)

```
familles/{CODE}/articles/{id}   name, qty, price (unitaire, € ou null), store, category, checked, createdAt, updatedAt
familles/{CODE}/memoire/{clé}   name, price, store, category, qty, count, lastUsed   (dernier prix/magasin connus)
```

Les articles envoyés par le carnet **« Nos recettes »** (`../docs/recettes/`) portent en plus `detail`, `amount`, `unit`, `recettes`, `source` : voir [`../carnet-recettes/FORMAT-ECHANGE.md`](../carnet-recettes/FORMAT-ECHANGE.md).

Le code de partage sert de clé d'accès : les règles exigent une connexion anonyme Firebase et le chemin exact, impossible de lister les familles.

## Développement (facultatif)

- Test local : `python3 -m http.server 8000 --directory docs/courses` puis http://localhost:8000
- Avec les émulateurs Firebase : `npx firebase-tools emulators:start --only auth,firestore --project demo-courses`, mettre une config factice avec `projectId: "demo-courses"`, puis ouvrir `http://localhost:8000/?emulateur=1`.
- Régénérer le SDK : `npm i firebase esbuild && npx esbuild outils/firebase-entry.js --bundle --format=esm --minify --outfile=docs/courses/vendor/firebase.js`
- Régénérer les icônes : `python3 outils/icones.py` (nécessite Pillow).

## Ajout depuis une autre application (`?ajouter=`)

Ouvrir `courses/?ajouter=<nom>` ajoute l'article `<nom>` à la liste (s'il n'y est pas déjà non coché), puis retire le paramètre de l'adresse. « Mon cycle » (`docs/regles/`) s'en sert pour ajouter des protections : seul le nom de l'article est transmis, aucune autre donnée.
