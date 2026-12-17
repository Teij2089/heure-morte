# Touge 峠 — journal de bord des cols, entre potes

Adresse : **https://teij2089.github.io/heure-morte/touge/**

Application web installable (PWA) pour Android et iPhone : les cols de toute la France,
les runs et les temps du groupe, le classement par col, la carte, les souvenirs.

- Données partagées en temps réel : Firestore `groupes/<CODE>/touge/<id>`, projet `liste-courses-867a9`,
  connexion anonyme. Séparées des données familiales (`familles/<CODE>/…`).
- Règles de sécurité à publier : [`touge/firestore.rules`](../../touge/firestore.rules)
  (garde toutes les collections familiales, ajoute seulement `groupes/{code}/touge`).
- Hors ligne : cache Firestore + service worker (appli et morceaux de carte déjà vus).
- Carte : Leaflet (embarqué dans `vendor/leaflet`, licence BSD-2) + fond OpenStreetMap.
- Aucune publicité, aucun traceur.
- Mode test sans Firebase : ajouter `?local=1` à l'adresse.

Rappel : c'est un carnet de bord et un comparateur de temps personnels, pas un outil de course.
Roulez prudemment, respectez le code de la route.
