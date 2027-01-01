# Annonces Vinted

Application pour préparer les annonces Vinted à plusieurs : Anthony ou Léa dépose les photos, un assistant (Aurum, le Muse de Léa ou Osmium) rédige, puis Anthony ou Léa poste sur Vinted à la main. **L'application ne publie jamais rien sur Vinted.**

Adresse : https://teij2089.github.io/heure-morte/vinted/

## Mise en route

1. **Publier les règles Firebase** (une fois) : console Firebase → projet `liste-courses-867a9` → Firestore Database → Règles. Coller tout le contenu de [`vinted/firestore.rules`](../../vinted/firestore.rules), puis « Publier ».
   Ce fichier remplace les règles en place. Il reprend telles quelles celles de toutes les autres applications du dépôt ; si vous aviez changé quelque chose directement dans la console, comparez avant de publier.
2. Ouvrir l'adresse sur chaque téléphone et saisir le **code familial** (celui de la liste de courses).
3. Installer : Android → menu ⋮ → « Installer l'application » ; iPhone (Safari) → Partager → « Sur l'écran d'accueil ».

## Utilisation

- **Articles** : toutes les fiches, filtrables par statut.
- **Nouvelle fiche** : photos (20 au maximum, ◀ ▶ pour les ranger, la première est la principale), nom, notes, prix souhaité, qui dépose.
- **Fiche** : télécharger les photos, copier chaque champ ou tout d'un coup, changer le statut. Sur iPhone, le téléchargement passe par le menu de partage : choisir « Enregistrer les images ».
- **Modèle** : le modèle d'annonce commun, modifiable. Les assistants lisent toujours la dernière version enregistrée.

« Tout copier » assemble titre, description, puis catégorie, marque, taille, état, couleur, matière, prix et mots-clés. La fourchette, les infos manquantes et les notes de recherche n'y sont pas, car elles ne se publient pas.

## Données

| Chemin Firestore | Contenu |
|---|---|
| `familles/<CODE>/vinted/<id>` | une fiche ; l'identifiant `modele` contient le modèle modifié |
| `familles/<CODE>/vinted_photos/<id>` | une photo |

Les photos suivent la méthode de « Nos recettes » : réduites sur le téléphone (1 600 px de large au maximum, JPEG), rangées **une par document** dans une collection à part et chargées à la demande. La fiche ne contient qu'une miniature, donc la liste reste légère. Pas de Firebase Storage, qui demanderait un changement de forfait.

**Place** : la base gratuite contient 1 Go, partagé avec les autres applications familiales, et une photo pèse jusqu'à 0,95 Mo. Supprimer les fiches vendues libère la place ; le total est affiché dans Réglages.

## Assistants

Voir [aurum/LISEZ-MOI.md](aurum/LISEZ-MOI.md).

## Fichiers et tests

| Fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `app.js` | l'application |
| `logique.js` | fonctions pures (statuts, champs, copie, prix…) |
| `modele-annonce.md` | le modèle d'origine |
| `firebase-config.js`, `vendor/firebase.js` | configuration publique et bibliothèque (copie de celle de « Nos recettes ») |
| `sw.js`, `manifest.webmanifest`, `icons/` | installation et fonctionnement hors ligne |
| `aurum/vinted-aurum.mjs` | outil d'accès des assistants |
| `vinted/` (racine du dépôt) | règles Firestore, tests, fabrication des icônes |

Tests : `node --test vinted/tests/logique.test.mjs`, et le parcours complet sur émulateurs (mode d'emploi en tête de `vinted/tests/e2e.mjs`).
Essai à la main sans Firebase : `/vinted/?local=1`.
Après une modification, changer `VERSION` dans `sw.js`.
