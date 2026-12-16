# Bébé au quotidien

Application installable sur téléphone (Android et iPhone) pour noter les bibis, couches, dodos, la santé et les rendez-vous de bébé.
Les données sont partagées en direct entre les téléphones grâce au **code familial** (le même que la liste de courses et Mon Garage).
Aucune publicité, aucun traceur.

Adresse : **https://teij2089.github.io/heure-morte/bebe/**

## Avant la première utilisation (une seule fois)

Publier les nouvelles règles Firebase, qui ajoutent la collection `bebe` sans rien changer pour les autres applications :

1. Ouvrir https://console.firebase.google.com → projet **liste-courses-867a9**.
2. Menu **Firestore Database** → onglet **Règles**.
3. Remplacer tout le texte par le contenu du fichier [`bebe/firestore.rules`](../../bebe/firestore.rules) du dépôt.
4. Cliquer **Publier**.

Sans cette étape, l'application affiche un bandeau rouge « Le partage n'est pas encore activé ».

## Installer sur les téléphones

**Android (Chrome)** : ouvrir l'adresse → taper le code familial → menu ⋮ → **Ajouter à l'écran d'accueil** (ou « Installer l'application »).

**iPhone (Safari)** : ouvrir l'adresse **dans Safari** → taper le code familial → bouton Partager ⬆️ → **Sur l'écran d'accueil** → Ajouter.

Au premier lancement, l'application demande à qui est le téléphone (Anthony ou Léa) : c'est ce qui s'affiche à côté de chaque ajout.

## Ce qu'il y a dedans

- **Accueil** : dernier bibi et dernier caca en très gros, énormes boutons « + Bibi », « + Caca » et « dort / réveillé », résumé du jour, bandeaux doux (bibi en retard, rendez-vous proche, stock bas).
- **Journal** : tout, jour par jour ; toucher une ligne pour la modifier ou la supprimer.
- **Santé** : température, médicaments et vitamines, poids et taille, rendez-vous (avec rappel dans l'application et compte rendu après).
- **Stats** : moyennes sur 7 jours, graphiques, et **résumé pour le pédiatre** à imprimer ou partager.
- **Réglages** : enfants (prénom, photo, couleur, ce qu'on suit), vue nuit, stock, code familial, sauvegarde (export/import).
- **Plusieurs enfants** : sélecteur en haut de l'écran.
- **Hors ligne** : l'application s'ouvre sans réseau ; ce qui est noté part dès que le réseau revient.

## Aurum

Voir [AURUM.md](AURUM.md).

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `app.js` | l'application |
| `firebase-config.js` | clés du projet Firebase (pas secrètes, la protection vient des règles) |
| `vendor/firebase.js` | bibliothèque Firebase (copie de celle de Mon Garage) |
| `sw.js`, `manifest.webmanifest`, `icons/` | installation et fonctionnement hors ligne |
| `aurum/bebe-aurum.mjs` | outil pour qu'Aurum lise et écrive |

Tests en local : servir le dossier `docs/` puis ouvrir `http://localhost:PORT/bebe/?local=1` (mode test, données sur l'appareil seulement) ou `?emulateur=1` (émulateurs Firebase).
Après une modification, changer `VERSION` dans `sw.js` pour que les téléphones prennent la nouvelle version.
