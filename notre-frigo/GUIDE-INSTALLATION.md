# Guide d'installation — « Notre frigo »

L'inventaire de la maison (frigo, congélateur, placards) sur vos deux téléphones, synchronisé en direct, et relié à vos deux autres applications : la liste de courses **« Nos courses »** et le carnet **« Nos recettes »**.

Ce guide est écrit pour quelqu'un qui n'est **pas** développeur. Comptez **15 minutes**. Tout est **gratuit**.

> 💡 **Le plus long est déjà fait.** « Notre frigo » utilise **le même projet Firebase** que vos deux autres applications (les clés sont déjà dans le dépôt, il n'y a rien à recopier). Il reste trois choses : autoriser l'inventaire dans Firebase, mettre l'application en ligne, puis l'installer sur les téléphones.

L'adresse de l'application sera : **https://teij2089.github.io/heure-morte/frigo/**

---

## Étape 1 — Publier les nouvelles règles Firebase (5 minutes)

### Pourquoi ?

Firebase est la « base de données dans le nuage » qui relie vos deux téléphones. Elle est protégée par des **règles de sécurité** qui disent quelles « collections » (quels tiroirs) les applications ont le droit d'ouvrir. Aujourd'hui, elles autorisent la liste de courses et les recettes. Il faut ajouter les trois tiroirs de l'inventaire :

| Collection | Contenu |
|---|---|
| `inventaire` | les produits en stock |
| `habitudes` | les produits fréquents (catégorie, emplacement, durée de conservation habituels) |
| `historique` | les produits terminés, jetés ou cuisinés des 60 derniers jours |

> Sans cette étape, l'application affiche en rouge : **« Accès refusé : publie les nouvelles règles Firebase (voir guide) »**. Rien n'est perdu : il suffit de faire cette étape puis de rouvrir l'application.

### Comment ?

1. Sur un ordinateur (ou dans le navigateur du téléphone), allez sur **https://console.firebase.google.com** et connectez-vous avec **le même compte Google** que pour « Nos courses ».
2. Cliquez sur le projet **liste-courses-867a9** (ou le nom que vous lui avez donné).
3. Dans le menu de gauche : **Créer** (ou « Build ») → **Firestore Database**.
4. En haut, cliquez sur l'onglet **Règles** (« Rules »).
5. Cliquez dans le texte, **sélectionnez tout** (Ctrl+A, ou Cmd+A sur Mac) et **effacez-le**.
6. Collez à la place ce texte (c'est le contenu du fichier `notre-frigo/firestore.rules`) :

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

7. Cliquez sur le bouton bleu **Publier** (« Publish »). Un message confirme la publication (cela prend effet en moins d'une minute).

✅ C'est tout pour Firebase. La seule différence avec avant : `'inventaire', 'habitudes', 'historique'` ont été ajoutés à la fin de la dernière ligne. Les conditions restent les mêmes : **connexion anonyme obligatoire** (`request.auth != null`) et **code familial d'au moins 6 caractères**. La liste de courses et les recettes ne sont pas touchées.

**Ce que ces règles signifient :** seules vos applications peuvent lire ou écrire, et seulement dans le « dossier » dont elles connaissent le **code familial**. Personne ne peut voir la liste des codes. Gardez votre code pour vous, comme le code d'un cadenas.

> 💶 **Et le prix ?** Toujours **0 €**. Le plan gratuit de Firebase autorise 50 000 lectures et 20 000 écritures **par jour**, et 1 Go de données. Une famille en utilise quelques centaines par jour. Une photo de produit pèse environ 20 Ko.

> ⚠️ Si un jour vous recollez les règles d'un ancien guide (celui de « Nos courses » ou « Nos recettes » d'avant), vérifiez que la dernière ligne contient bien les **sept** noms ci-dessus. Les fichiers `firestore.rules` des trois dossiers du dépôt sont identiques et à jour.

---

## Étape 2 — Mettre l'application en ligne : fusionner la branche dans `main` (5 minutes)

Le code est sur GitHub, dans votre dépôt `teij2089/heure-morte`, sur une **branche de travail** nommée `claude/inventaire-frigo-placards-dsnwhp`. Le site public (GitHub Pages) est fabriqué à partir de la branche **`main`**. Il faut donc « fusionner » la branche de travail dans `main`. Une **pull request** (demande de fusion) a été préparée pour vous.

1. Allez sur **https://github.com/teij2089/heure-morte** (connecté à votre compte).
2. Cliquez sur l'onglet **Pull requests**, puis sur la demande **« Notre frigo : inventaire… »**.
   *(Elle n'y est pas ? Un bandeau jaune propose peut-être **« Compare & pull request »** : cliquez dessus, puis **Create pull request**. Sinon : **New pull request** → à droite (« compare »), choisissez `claude/inventaire-frigo-placards-dsnwhp` → **Create pull request**.)*
3. Relisez si vous le souhaitez l'onglet **Files changed** (fichiers modifiés).
4. Cliquez **Merge pull request**, puis **Confirm merge**.
5. Attendez **1 à 2 minutes** : GitHub republie le site tout seul (onglet **Actions** : un rond orange qui devient une coche verte ✅).
6. Ouvrez **https://teij2089.github.io/heure-morte/frigo/** : l'écran « Notre frigo » doit s'afficher.

Cette mise en ligne met aussi à jour « Nos courses » : quand vous cochez un article, un bouton **🧊 Ranger au frigo** apparaît (voir plus bas).

> Faites l'étape 1 **avant** ou **juste après** cette étape : tant que les règles ne sont pas publiées, « Notre frigo » affiche le message « Accès refusé » (les deux autres applications continuent de fonctionner normalement).

---

## Étape 3 — Sur votre téléphone Android

1. Ouvrez **Chrome** et allez sur **https://teij2089.github.io/heure-morte/frigo/**
2. **Le code familial** : si vous utilisez déjà « Nos courses » ou « Nos recettes » dans Chrome, l'application le trouve toute seule (« Code de « Nos courses » / « Nos recettes » trouvé sur ce téléphone ») : touchez **Utiliser ce code**.
   Sinon, tapez le code de « Nos courses » (il est dans « Nos courses » → ⚙️).
   > ⚠️ Utilisez **le même code que dans les deux autres applications**. C'est ce qui relie l'inventaire à la liste de courses et au carnet de recettes.
3. Installez l'icône : menu **⋮** de Chrome (en haut à droite) → **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »).
4. L'icône bleue **« Frigo »** (un réfrigérateur) apparaît sur l'écran d'accueil.
5. Dans l'application : ⚙️ → **📤 Envoyer** pour envoyer le lien à l'autre téléphone par SMS ou WhatsApp. Le lien contient le code familial.

---

## Étape 4 — Sur l'iPhone

⚠️ Sur iPhone, il **faut utiliser Safari** pour cette étape (pas Chrome, ni l'aperçu dans WhatsApp).

1. Touchez le lien reçu. S'il s'ouvre dans WhatsApp ou Messages, touchez l'icône **boussole** ou **« Ouvrir dans Safari »**.
   *(Ou bien : ouvrez Safari, tapez l'adresse **teij2089.github.io/heure-morte/frigo/**, puis le code familial.)*
2. L'inventaire s'affiche directement.
3. Touchez le bouton **Partager** (le carré avec une flèche vers le haut ⬆️, en bas de l'écran).
4. Faites défiler et touchez **« Sur l'écran d'accueil »**.
5. Touchez **Ajouter** en haut à droite.
6. Ouvrez l'application **depuis la nouvelle icône « Frigo »**.

> Sur iPhone, une icône d'écran d'accueil a sa propre mémoire, séparée de Safari. L'adresse enregistrée contient le code (`?famille=…`), donc l'inventaire est retrouvé automatiquement. Si jamais l'application demande le code, il suffit de le retaper une seule fois.

**Premier essai à deux :** ajoutez un produit sur un téléphone. Il apparaît sur l'autre en une ou deux secondes. 🎉

---

## Utilisation au quotidien

### L'inventaire (onglet 📦 Stock)

| Je veux… | Je fais… |
|---|---|
| Ajouter un produit | **＋ Produit**. Tapez le nom : la **catégorie** (viande, légumes, produits laitiers, conserves, surgelés…) et l'**emplacement** (frigo, congélateur, placard) sont choisis tout seuls. Réglez la quantité (pièces, g, kg, ml, L, paquets), la date de péremption (boutons **+3 jours**, **+1 semaine**, **+1 mois** ou calendrier) et, si vous voulez, une photo. |
| Retrouver un produit habituel | En tapant le nom (ou dans **⭐ Produits fréquents**, sous le nom), l'application reprend sa catégorie, son emplacement, sa quantité et sa **durée de conservation habituelle** (bouton « ⭐ +5 j (habituel) »). |
| Changer une quantité | **−** / **+** sur la ligne du produit. Arrivé à zéro, le produit est terminé. |
| Produit terminé | **✓ Fini** : il sort de l'inventaire et l'application propose **« 🛒 Ajouter à la liste de courses »**. Bouton **Annuler** si c'était une erreur. |
| Le mettre dans la liste de courses | **🛒** sur la ligne du produit (une pastille verte ✓ indique qu'il y est déjà : pas de doublon). |
| Modifier, jeter, supprimer | Touchez le **nom** du produit. |
| Chercher / filtrer | 🔍 en haut, et les pastilles **Tout**, **Frigo**, **Congélateur**, **Placards**, **⏰ Bientôt périmés**. |

**Codes couleur :** 🔴 rouge = périmé ou à consommer **aujourd'hui** · 🟠 orange = dans les **3 jours** · 🟢 vert = ok · gris = sans date. Le chiffre rouge sur l'onglet **⏰ À utiliser vite** compte les produits rouges et orange.

### ⏰ À utiliser vite

Les produits qui périment dans les 7 jours, les plus urgents en premier (Périmés, Aujourd'hui, Dans les 3 jours, Dans la semaine). Cochez-en plusieurs puis **🛒 Envoyer dans la liste de courses** pour les racheter d'un coup. **🍳 Des recettes pour les finir** ouvre les recettes qui les utilisent.

### 🍳 Cuisiner (relié à « Nos recettes »)

- **Qu'est-ce qu'on peut cuisiner ?** Les recettes de votre carnet sont classées : **✅ Tout est là**, **🟠 Il manque 1 ou 2 choses**, **Plus de la moitié en stock**. « ⏰ utilise 2 produits à finir vite » signale celles qui évitent le gaspillage.
- Dans une recette : chaque ingrédient est marqué ✅ en stock, 🟠 pas assez, ❌ à acheter, 🏠 toujours à la maison (sel, poivre, eau). Les **−** / **+** changent le nombre de personnes.
- **🛒 Envoyer les ingrédients manquants** : ils arrivent dans « Nos courses », rangés par rayon, avec la quantité (« Beurre · 50 g · 🍳 Crêpes de mamie »). Renvoyer ne crée pas de doublon.
- **🍳 J'ai cuisiné cette recette** : l'application montre ce qu'elle va retirer de l'inventaire (« Farine : 0,25 kg, il restera 0,75 kg »). Vous pouvez **ajuster** chaque quantité (− / +, ou **Tout**), décocher une ligne, puis **✅ Mettre à jour l'inventaire**. La date est aussi notée dans l'historique de la recette dans « Nos recettes ». Les produits épuisés proposent ensuite d'être ajoutés à la liste de courses.

### ✅ Terminés

Les produits finis, jetés ou cuisinés des 60 derniers jours (avec « 3 fois en 60 j » pour ceux qu'on rachète souvent). Cochez puis **🛒 Envoyer dans la liste de courses**, ou **↩︎** pour remettre un produit dans l'inventaire.

### Depuis « Nos courses »

- Quand vous **cochez un article** acheté, un bouton **🧊 Ranger au frigo** apparaît quelques secondes : un tap, et il entre dans l'inventaire au bon endroit (frigo, congélateur ou placard).
- **Vider les articles cochés** propose **🧊 Ranger dans « Notre frigo » puis vider**.
- Les articles cochés mais pas encore rangés sont aussi proposés dans « Notre frigo » : bandeau **🛍️ « 3 articles cochés… » → Ranger les courses**, où vous choisissez l'emplacement de chacun.
- Pour ne plus voir le bouton en magasin : « Nos courses » → ⚙️ → décochez **« Quand je coche un article, proposer de le ranger »**.

Le petit point à côté du titre : 🟢 synchronisé, 🟠 envoi en attente, 🔴 hors ligne ou accès refusé.

L'application **fonctionne sans réseau** (cave, garage, supermarché) : on peut consulter et modifier l'inventaire, tout se synchronise au retour du réseau. Seule la toute première ouverture a besoin d'internet.

---

## En cas de problème

| Message / symptôme | Solution |
|---|---|
| « Accès refusé : publie les nouvelles règles Firebase (voir guide) » | Étape 1 : vérifiez que les règles avec `'inventaire', 'habitudes', 'historique'` sont bien **publiées**, puis fermez et rouvrez l'application. |
| Même message dans « Nos courses » en touchant « Ranger au frigo » | Même cause, même solution (étape 1). |
| « Connexion impossible… » au premier lancement | La toute première ouverture a besoin d'internet. Vérifiez le Wi-Fi ou la 4G et réessayez. |
| « La connexion anonyme n'est pas activée » | Firebase → **Authentication** → **Sign-in method** → **Anonyme** → activer. (Normalement déjà fait pour « Nos courses ».) |
| Les deux téléphones ne voient pas le même inventaire | Comparez le code dans ⚙️ sur chaque téléphone. Sur celui qui est différent : ⚙️ → **Changer de code familial**, puis tapez le bon. |
| « Cuisiner » ne montre pas nos recettes / 🛒 ne remplit pas « Nos courses » | Les applications n'ont pas le même code. Comparez ⚙️ dans les trois applications. |
| Un ingrédient n'est pas reconnu dans le stock | Donnez au produit un nom proche de celui de la recette (« Crème fraîche » plutôt que « Crème »). « Lait » reconnaît « Lait demi-écrémé », mais pas « Lait de coco ». |
| Page « 404 » à l'adresse du site | L'étape 2 (fusion dans `main`) n'est pas faite, ou la publication n'est pas finie (onglet **Actions**). |
| L'iPhone ne propose pas « Sur l'écran d'accueil » | Le lien est ouvert ailleurs que dans Safari : ouvrez-le dans Safari. |
| L'application ne montre pas la dernière version | Fermez-la complètement et rouvrez-la (parfois deux fois). |

---

## Annexe — Partir de zéro (sans les deux autres applications)

Pour une autre famille qui n'a pas encore de projet Firebase : suivez les étapes **2.1 à 2.6** du guide de « Nos courses » (`liste-courses/GUIDE-INSTALLATION.md`) : créer le projet, la base Firestore, l'application web, activer la connexion **Anonyme**, coller les règles de `notre-frigo/firestore.rules`. Recopiez les clés dans **`docs/courses/firebase-config.js`** : « Notre frigo » utilise ce fichier (il n'a pas de copie à lui). Puis reprenez ce guide à l'étape 2.
