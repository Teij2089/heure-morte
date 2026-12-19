# Cendrebrume — guide

Jeu de rôle coopératif, 1 à 4 joueurs, chacun sur son téléphone. L'appli est le maître du jeu.

Adresse : https://teij2089.github.io/heure-morte/cendrebrume/

## Jouer
1. Un joueur ouvre l'appli, entre son prénom, « Créer une partie », partage le code (6 lettres).
2. Les autres « Rejoindre » avec ce code, chacun choisit son héros.
3. « Commencer ». Le téléphone le plus ancien dans la partie fait tourner le jeu ; s'il quitte, un autre prend le relais.

Secrets : maintenir appuyé pour lire. Son et narration : roue dentée en haut.
Test sans réseau : `…/cendrebrume/?local=1` dans plusieurs onglets du même navigateur.

## Installation (une fois)
Publier `cendrebrume/firestore.rules` dans la console Firebase (projet `liste-courses-867a9`,
Firestore → Règles). Ce fichier remplace les règles actuelles : il garde toutes les autres
applis et ajoute le bloc `groupes/{code}/cendre`.

## Mises à jour
Changer `VERSION` dans `docs/cendrebrume/app.js`, `docs/cendrebrume/sw.js` et `docs/cendrebrume/version.json`.
Les téléphones affichent un bandeau « Nouvelle version » et se mettent à jour sans vider le cache.

## Tests
`node --test cendrebrume/sim.test.mjs` (400 parties simulées + équilibrage).
