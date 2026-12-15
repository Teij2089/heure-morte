# Guide d'installation — « Nos recettes »

Le carnet de recettes de la famille, sur votre Android et sur l'iPhone de votre femme, synchronisé en direct, et relié à votre liste de courses « Nos courses ».

Ce guide est écrit pour quelqu'un qui n'est **pas** développeur. Comptez **15 minutes**. Tout est **gratuit**.

> 💡 **Bonne nouvelle : le plus long est déjà fait.** Le carnet utilise **le même projet Firebase** que « Nos courses » (les clés sont déjà dans l'application). Il reste trois choses à faire : autoriser les recettes dans Firebase, mettre l'application en ligne, puis l'installer sur les téléphones.

L'adresse de l'application sera : **https://teij2089.github.io/heure-morte/recettes/**

---

## Ma recommandation : une application web (PWA) pour les deux téléphones

J'ai fait **une seule application web installable (PWA)**, la même pour l'iPhone et pour Android, et non une application Android séparée. Pourquoi :

| | PWA (choisie) | Application Android (APK) |
|---|---|---|
| iPhone | ✅ fonctionne | ❌ impossible (il faudrait une 2ᵉ application) |
| Installation | depuis le navigateur, 3 touches | « sources inconnues » à autoriser, ou Play Store (25 $) |
| Mises à jour | automatiques, sur les deux téléphones | à réinstaller à la main |
| Icône, plein écran, hors ligne | ✅ | ✅ |
| Écran qui reste allumé, minuteurs | ✅ | ✅ |

Sur Android, Chrome l'installe comme une vraie application (icône, plein écran, présente dans la liste des applications). C'est exactement comme « Nos courses ».

---

## Étape 1 — Autoriser les recettes dans Firebase (5 minutes)

### Pourquoi ?

Firebase est la « base de données dans le nuage » qui relie vos deux téléphones (c'est déjà elle qui synchronise la liste de courses). Elle est protégée par des **règles de sécurité**. Aujourd'hui, ces règles n'autorisent que la liste de courses. Il faut leur dire d'accepter aussi les **recettes** et leurs **photos**.

> Sans cette étape, l'application affiche : « Accès refusé par Firebase : les règles de sécurité ne connaissent pas encore les recettes ».

### Comment ?

1. Sur un ordinateur (ou le navigateur du téléphone), allez sur **https://console.firebase.google.com** et connectez-vous avec le **même compte Google** que pour « Nos courses ».
2. Cliquez sur votre projet (**liste-courses-867a9**, ou le nom que vous lui avez donné).
3. Dans le menu de gauche : **Créer** (ou « Build ») → **Firestore Database**.
4. En haut, cliquez sur l'onglet **Règles** (« Rules »).
5. Cliquez dans le texte, **sélectionnez tout** (Ctrl+A, ou Cmd+A sur Mac) et **effacez-le**.
6. Collez à la place ce texte (c'est le contenu du fichier `carnet-recettes/firestore.rules`) :

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /familles/{code}/{collectionName}/{docId} {
         allow read, write: if request.auth != null
           && code.size() >= 6
           && collectionName in ['articles', 'memoire', 'recettes', 'photos', 'inventaire', 'habitudes', 'historique'];
       }
     }
   }
   ```

7. Cliquez sur le bouton bleu **Publier** (« Publish »). Un message confirme la publication.

✅ C'est tout pour Firebase. La seule différence avec avant : `'recettes', 'photos'` ont été ajoutés à la dernière ligne (et `'inventaire', 'habitudes', 'historique'` pour « Notre frigo », voir `notre-frigo/GUIDE-INSTALLATION.md`). Votre liste de courses n'est pas touchée.

**Ce que ces règles signifient :** seules nos applications peuvent lire ou écrire, et seulement dans le « dossier » dont elles connaissent le **code familial**. Personne ne peut voir la liste des codes. Gardez votre code pour vous, comme le code d'un cadenas.

> 💶 **Et le prix ?** Toujours **0 €**. Le plan gratuit de Firebase autorise 50 000 lectures et 20 000 écritures **par jour**, et 1 Go de données. Une famille en utilise quelques centaines par jour, et une recette avec photo pèse environ 200 Ko : il y a de la place pour plusieurs milliers de recettes.

---

## Étape 2 — Mettre l'application en ligne (5 minutes)

Le code est sur GitHub, dans votre dépôt `teij2089/heure-morte`, sur une **branche de travail** nommée `claude/family-recipe-app-e21w4h`. Le site public (GitHub Pages) est fabriqué à partir de la branche **`main`**. Il faut donc « fusionner » la branche de travail dans `main` :

1. Allez sur **https://github.com/teij2089/heure-morte** (connecté à votre compte).
2. Un bandeau jaune propose **« Compare & pull request »** pour la branche `claude/family-recipe-app-e21w4h`. Cliquez dessus.
   *(Pas de bandeau ? Onglet **Pull requests** → **New pull request** → à droite (« compare »), choisissez `claude/family-recipe-app-e21w4h`.)*
3. Cliquez **Create pull request**.
4. Sur la page qui s'ouvre, cliquez **Merge pull request**, puis **Confirm merge**.
5. Attendez **1 à 2 minutes** : GitHub republie le site tout seul (onglet **Actions** : un rond orange qui devient une coche verte ✅).
6. Ouvrez **https://teij2089.github.io/heure-morte/recettes/** : l'écran « Nos recettes » doit s'afficher.

> Vous pouvez aussi me demander d'ouvrir la « pull request » pour vous : il ne vous restera que le bouton **Merge**.

Cette mise en ligne met aussi à jour « Nos courses » : elle affiche désormais la quantité et la recette d'origine des ingrédients envoyés (« 250 g · 🍳 Crêpes de mamie »).

---

## Étape 3 — Sur votre téléphone Android

1. Ouvrez **Chrome** et allez sur **https://teij2089.github.io/heure-morte/recettes/**
2. **Le code familial** : si vous utilisez déjà « Nos courses » dans Chrome, l'application le trouve toute seule (« 🛒 Code de « Nos courses » trouvé sur ce téléphone ») : touchez **Utiliser ce code**.
   Sinon, tapez le code de « Nos courses » (il est dans « Nos courses » → ⚙️).
   > ⚠️ Utilisez **le même code que dans « Nos courses »**. C'est ce qui permet au bouton 🛒 d'envoyer les ingrédients dans votre liste.
3. Le carnet est vide : touchez **« Ajouter 4 recettes d'exemple »** pour essayer (vous pourrez les supprimer).
4. Installez l'icône : menu **⋮** de Chrome (en haut à droite) → **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »).
5. L'icône orange **« Recettes »** (un carnet ouvert) apparaît sur l'écran d'accueil.
6. Dans l'application : ⚙️ → **📤 Envoyer** pour envoyer le lien à votre femme par SMS ou WhatsApp. Le lien contient le code familial.

---

## Étape 4 — Sur l'iPhone de votre femme

⚠️ Sur iPhone, il **faut utiliser Safari** pour cette étape (pas Chrome, ni l'aperçu dans WhatsApp).

1. Elle touche le lien reçu. S'il s'ouvre dans WhatsApp ou Messages, toucher l'icône **boussole** ou **« Ouvrir dans Safari »**.
   *(Ou bien : ouvrir Safari, taper l'adresse **teij2089.github.io/heure-morte/recettes/**, puis le code familial.)*
2. Le carnet s'affiche directement, avec les recettes.
3. Touchez le bouton **Partager** (le carré avec une flèche vers le haut ⬆️, en bas de l'écran).
4. Faites défiler et touchez **« Sur l'écran d'accueil »**.
5. Touchez **Ajouter** en haut à droite.
6. Ouvrez l'application **depuis la nouvelle icône « Recettes »**.

> Sur iPhone, une icône d'écran d'accueil a sa propre mémoire, séparée de Safari. L'adresse enregistrée contient le code (`?famille=…`), donc le carnet est retrouvé automatiquement. Si jamais l'application demande le code, il suffit de le retaper une seule fois.

**Premier essai à deux :** ajoutez une recette sur un téléphone. Elle apparaît sur l'autre en une ou deux secondes. 🎉

---

## Utilisation au quotidien

| Je veux… | Je fais… |
|---|---|
| Ajouter une recette | **＋ Recette** en bas. Photo (appareil photo ou galerie), nom, catégorie, de qui elle vient, personnes, temps, difficulté, ingrédients, étapes. **Enregistrer**. |
| Saisir vite les ingrédients | Tapez la ligne entière dans « Ingrédient » (« 200 g de farine ») : quantité et unité se rangent seules. Ou **📋 Coller une liste** (copiée d'un SMS, d'un site…). |
| Ajouter un minuteur à une étape | Il est **détecté tout seul** (« cuire 25 minutes » → 25 min). Pour en mettre un autre, tapez le nombre de minutes dans « ⏱ Minuteur ». |
| Cuisiner pour plus ou moins de monde | Dans la fiche : boutons **−** / **+** à côté de « 👥 4 personnes ». Toutes les quantités s'ajustent (et la liste de courses aussi). |
| Envoyer les ingrédients dans « Nos courses » | **🛒 Envoyer dans la liste de courses**, en un tap. Un message dit combien d'articles sont ajoutés (bouton **Annuler** pendant 7 secondes). |
| Choisir ce qu'on envoie | **📝 Voir la liste de courses par rayon** : décochez ce que vous avez déjà, puis **Envoyer**. Ou **📤 Partager la liste** par SMS / WhatsApp. |
| Cuisiner | **👩‍🍳 Mode cuisine** : une étape par écran en gros caractères, l'écran reste allumé. **Suivant ▶** (ou glisser le doigt vers la gauche). **A− / A+** pour la taille du texte, 🥕 pour revoir les ingrédients. |
| Lancer un minuteur | Bouton **⏱** de l'étape. Plusieurs minuteurs peuvent tourner en même temps (barre en bas, toucher pour ajouter +1 min, mettre en pause, arrêter). À la fin : sonnerie et écran orange. |
| Retrouver une recette | 🔍 Recherche par **nom**, **ingrédient** (« lardons », « courgette »), ou **personne** (« mamie »). Pastilles **Entrées, Plats, Desserts, Goûters, ❤️ Favoris**. Menus pour trier (récentes, plus cuisinées, mieux notées, plus rapides, A-Z) et filtrer par personne. |
| Favori | ❤️ en haut de la fiche. Les favoris sont communs à la famille. |
| Noter | Les étoiles dans la fiche. Chacun a **sa** note (votre prénom est demandé une seule fois). La moyenne de la famille s'affiche. |
| Historique | **✅ On l'a cuisinée aujourd'hui** dans la fiche, ou à la fin du mode cuisine. Les dates s'affichent dans la fiche, et « 🍳 3× » dans la liste. |
| Modifier / supprimer / envoyer le texte d'une recette | **⋯** en haut de la fiche. |
| Mode sombre, texte plus grand | ⚙️ → **Affichage**. |
| Sauvegarder toutes les recettes | ⚙️ → **💾 Exporter** : un fichier (photos comprises) à garder dans vos e-mails ou votre Drive. **📂 Importer** pour le recharger. |

Le petit point à côté du titre : 🟢 synchronisé, 🟠 envoi en attente ou hors ligne (tout part au retour du réseau), 🔴 hors ligne.

L'application **fonctionne sans réseau** (cuisine, cave, chalet) : on peut lire, cuisiner, et même ajouter des recettes. Tout se synchronise au retour du réseau.

---

## Bon à savoir sur les téléphones

- **Écran allumé en mode cuisine** : Android (Chrome) le gère. Sur iPhone, c'est le cas avec une version récente d'iOS (18.4 ou plus pour l'icône d'écran d'accueil). Si l'écran s'éteint quand même : touchez l'écran une fois en mode cuisine, ou réglez **Réglages → Luminosité et affichage → Verrouillage automatique**.
- **Minuteurs** : ils sonnent **quand l'application est ouverte** (c'est le cas en mode cuisine). Si vous quittez l'application et qu'un minuteur se termine entre-temps, il sonne dès que vous la rouvrez. Le temps continue de tourner même si l'application est fermée.
- **Son** : sur iPhone, pensez à monter le volume. En mode silencieux, l'écran orange « C'est prêt ! » s'affiche quand même. L'iPhone ne vibre pas pour les applications web.
- **Photos** : elles sont réduites automatiquement (environ 200 Ko) avant l'envoi.

---

## En cas de problème

| Message / symptôme | Solution |
|---|---|
| « Accès refusé par Firebase : les règles… » | Étape 1 : vérifiez que les nouvelles règles sont bien **publiées** (avec `'recettes', 'photos'`). |
| « Connexion impossible… » au premier lancement | La toute première ouverture a besoin d'internet. Vérifiez le Wi-Fi ou la 4G et réessayez. |
| « La connexion anonyme n'est pas activée » | Firebase → **Authentication** → **Sign-in method** → **Anonyme** → activer. (Normalement déjà fait pour « Nos courses ».) |
| Les deux téléphones ne voient pas les mêmes recettes | Comparez le code dans ⚙️ sur chaque téléphone. Sur celui qui est différent : ⚙️ → **Changer de code familial**, puis tapez le bon. |
| Le bouton 🛒 ne remplit pas « Nos courses » | Les deux applications n'ont pas le même code. Comparez ⚙️ dans « Nos recettes » et ⚙️ dans « Nos courses ». |
| Page « 404 » à l'adresse du site | L'étape 2 (fusion dans `main`) n'est pas faite, ou la publication n'est pas finie (onglet **Actions**). |
| L'iPhone ne propose pas « Sur l'écran d'accueil » | Le lien est ouvert ailleurs que dans Safari : ouvrez-le dans Safari. |
| L'application ne montre pas la dernière version | Fermez-la complètement et rouvrez-la (parfois deux fois). |

---

## Annexe A — Installer sans GitHub (avec le fichier ZIP)

Le fichier `carnet-recettes.zip` contient tout le code. Si un jour vous voulez héberger l'application ailleurs :

1. Décompressez le ZIP.
2. Allez sur **https://app.netlify.com/drop** (gratuit) et glissez-déposez le dossier **`site`** du ZIP.
3. Netlify donne une adresse (`https://….netlify.app`). Les applications sont à `…/recettes/` et `…/courses/`.
4. Faites l'étape 1 (règles Firebase) si ce n'est pas déjà fait, puis les étapes 3 et 4 avec la nouvelle adresse.

## Annexe B — Partir de zéro (sans « Nos courses »)

Si vous installez le carnet pour une autre famille qui n'a pas encore de projet Firebase : suivez les étapes **2.1 à 2.6** du guide de « Nos courses » (`liste-courses/GUIDE-INSTALLATION.md`) : créer le projet, la base Firestore, l'application web, activer la connexion **Anonyme**, coller les règles de `carnet-recettes/firestore.rules`. Recopiez ensuite les clés dans **`docs/recettes/firebase-config.js`** (et `docs/courses/firebase-config.js` pour la liste de courses), puis reprenez ce guide à l'étape 2.
