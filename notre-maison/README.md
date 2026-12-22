# Notre maison

Une seule appli pour les courses, le frigo et les recettes : https://teij2089.github.io/heure-morte/maison/

Elle s'ajoute à côté de « Nos courses », « Notre frigo » et « Nos recettes », qui continuent de marcher. Les quatre applis lisent et écrivent **les mêmes données** : on peut passer de l'une à l'autre à tout moment.

## Installer

1. Ouvrir l'adresse ci-dessus avec **Chrome** (Android) ou **Safari** (iPhone).
2. Entrer le code familial habituel (dans « Nos courses », réglages ⚙️). S'il est déjà connu du téléphone, il est proposé.
3. Installer :
   - Android : menu ⋮ → **Ajouter à l'écran d'accueil** → **Installer**.
   - iPhone : bouton **Partager** → **Sur l'écran d'accueil**. Faire cette étape **après** avoir entré le code : l'icône le retient.

Rien à régler dans Firebase si les trois anciennes applis marchent déjà.

## Données

Projet Firebase et chemins inchangés : `familles/{CODE}/` puis `articles`, `memoire`, `inventaire`, `habitudes`, `historique`, `recettes`, `photos`. Aucune migration, aucun nouveau champ obligatoire, mêmes règles Firestore (`notre-frigo/firestore.rules`).

Ouvrir l'appli n'écrit rien. Les produits terminés depuis plus de 60 jours sont seulement masqués, jamais effacés par cette appli.

## Fichiers

| Fichier (`docs/maison/`) | Rôle |
|---|---|
| `version.js` | Numéro de version (affiché dans les réglages, nom du cache hors ligne). |
| `app.js` | Navigation, code familial, réglages, mises à jour. |
| `socle.js` | Connexion Firebase, enregistrements, panneaux, messages. |
| `courses.js`, `frigo.js`, `recettes.js` | Les trois onglets. |
| `logique/` | Règles de calcul, copiées telles quelles des anciennes applis. |
| `sw.js` | Fonctionnement hors ligne. |

## Publier une modification

**Augmenter le numéro dans `docs/maison/version.js`**, sinon les téléphones gardent l'ancienne version. Tout nouveau fichier doit aussi être ajouté à la liste de `sw.js`.

## Tests

```bash
node --test notre-maison/tests/fichiers.test.mjs
```

Test complet, deux téléphones simulés et les anciennes applis, sur les émulateurs Firebase (jamais la vraie base). Il faut Playwright et Java, et trois terminaux :

```bash
cd notre-frigo && npx firebase-tools@14 emulators:start --only auth,firestore --project liste-courses-867a9
```

```bash
python3 -m http.server 8000 --directory docs
```

```bash
node notre-maison/tests/e2e.mjs
```

## Régénérer

- Icônes : `python3 notre-maison/outils/icones.py`
- Le SDK : `npm i firebase@13.5.1 esbuild && npx esbuild notre-maison/outils/firebase-entry.js --bundle --format=esm --minify --outfile=docs/maison/vendor/firebase.js`
