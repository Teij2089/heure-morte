# Nos courses — liste de courses partagée

Application web installable (PWA) pour Android et iPhone, synchronisée en temps réel via Firebase Firestore (plan gratuit).

👉 **Pour installer : lisez [GUIDE-INSTALLATION.md](GUIDE-INSTALLATION.md).**

## Contenu

| Chemin | Rôle |
|---|---|
| `web/` | L'application complète, à héberger telle quelle (aucune compilation nécessaire). |
| `web/firebase-config.js` | **Seul fichier à modifier** : vos clés Firebase. Vide = mode test local, sans partage. |
| `web/app.js` | Logique de l'application (liste, totaux, mémoire des prix, synchronisation). |
| `web/categories.js` | Catégories et mots-clés pour le classement automatique par rayon. |
| `web/sw.js` | Service worker : ouverture hors ligne. Changez `VERSION` à chaque mise en ligne. |
| `web/vendor/firebase.js` | SDK Firebase 13.5.1 (app, auth, firestore) regroupé localement. |
| `firestore.rules` | Règles de sécurité à coller dans la console Firebase. |
| `firebase.json` | Configuration pour Firebase Hosting / émulateurs (facultatif). |
| `outils/` | Scripts de régénération des icônes et du SDK (facultatif). |

## Données (Firestore)

```
familles/{CODE}/articles/{id}   name, qty, price (unitaire, € ou null), store, category, checked, createdAt, updatedAt
familles/{CODE}/memoire/{clé}   name, price, store, category, qty, count, lastUsed   (dernier prix/magasin connus)
```

Le code de partage sert de clé d'accès : les règles exigent une connexion anonyme Firebase et le chemin exact, impossible de lister les familles.

## Développement (facultatif)

- Test local : `python3 -m http.server 8000 --directory web` puis http://localhost:8000
- Avec les émulateurs Firebase : `npx firebase-tools emulators:start --only auth,firestore --project demo-courses`, mettre une config factice avec `projectId: "demo-courses"`, puis ouvrir `http://localhost:8000/?emulateur=1`.
- Régénérer le SDK : `npm i firebase esbuild && npx esbuild outils/firebase-entry.js --bundle --format=esm --minify --outfile=web/vendor/firebase.js`
- Régénérer les icônes : `python3 outils/icones.py` (nécessite Pillow).
