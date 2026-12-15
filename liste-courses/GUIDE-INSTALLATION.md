# Guide d'installation — « Nos courses »

Ce guide est écrit pour quelqu'un qui n'est **pas** développeur. Comptez **30 à 45 minutes** la première fois. Tout est **gratuit** : il faut seulement un compte Google (celui de votre téléphone Android convient).

Vous allez faire trois choses :

1. **Firebase** : créer la « base de données » gratuite qui synchronise la liste entre vos deux téléphones.
2. **GitHub** : l'application est déjà dans votre dépôt `heure-morte`, publié gratuitement par GitHub Pages. Il suffit d'y coller vos clés Firebase.
3. **Les téléphones** : ouvrir le lien et ajouter l'icône sur l'écran d'accueil.

L'adresse de l'application sera : **https://teij2089.github.io/heure-morte/courses/**

> Pas d'ordinateur ? Les étapes 1 et 2 sont plus confortables sur un ordinateur, mais se font aussi dans le navigateur d'un téléphone (en mode « version pour ordinateur »). Aucun logiciel à installer.

---

## Étape 0 — Où est l'application ?

Dans le dépôt GitHub `teij2089/heure-morte`, l'application est dans le dossier **`docs/courses`**. GitHub Pages publie déjà le dossier `docs` (c'est lui qui sert le jeu « L'Heure morte ») : tout ce qui est dans `docs/courses` est donc en ligne automatiquement à l'adresse ci-dessus.

Le dossier `liste-courses` contient ce guide et le fichier des règles de sécurité.

---

## Étape 1 — Pourquoi Firebase ?

Firebase est un service de Google. Sa partie « Firestore » est une base de données en ligne : quand vous cochez « Lait », votre téléphone l'écrit dans Firestore, et Firestore prévient immédiatement le téléphone de votre femme.

Le **plan gratuit (« Spark »)** autorise 50 000 lectures et 20 000 écritures **par jour**. Une famille en utilise quelques centaines. Vous ne paierez rien, et on ne vous demande **pas** de carte bancaire.

---

## Étape 2 — Créer le projet Firebase (environ 15 minutes)

### 2.1 Créer le projet

1. Allez sur **https://console.firebase.google.com** et connectez-vous avec votre compte Google.
2. Cliquez sur **« Créer un projet »** (ou « Ajouter un projet »).
3. Nom du projet : par exemple `nos-courses`. Cliquez **Continuer**.
4. Google Analytics : **désactivez-le** (inutile ici). Cliquez **Créer le projet**.
5. Attendez quelques secondes, puis cliquez **Continuer**.

### 2.2 Créer la base de données Firestore

1. Dans le menu de gauche : **Créer** (ou « Build ») → **Firestore Database**.
2. Cliquez **« Créer une base de données »**.
3. Édition : laissez **Standard** si on vous la propose.
4. Emplacement : choisissez **`eur3 (Europe)`** ou `europe-west1 (Belgique)`, puis **Suivant**.
   ⚠️ Ce choix est définitif, mais n'a pas d'importance pratique.
5. Choisissez **« Démarrer en mode production »**, puis **Créer**.
   (Nous allons mettre nos propres règles juste après.)

### 2.3 Déclarer l'application web et récupérer les clés

1. En haut à gauche, cliquez sur la **roue dentée ⚙️** à côté de « Vue d'ensemble du projet » → **Paramètres du projet**.
2. Descendez jusqu'à **« Vos applications »**. Cliquez sur l'icône **`</>`** (Web).
3. Surnom de l'application : `courses`. **Ne cochez pas** « Firebase Hosting ». Cliquez **Enregistrer l'application**.
4. Firebase affiche un bloc de code qui ressemble à ceci :

   ```js
   const firebaseConfig = {
     apiKey: "AIzaSyB...xyz",
     authDomain: "nos-courses-1234.firebaseapp.com",
     projectId: "nos-courses-1234",
     storageBucket: "nos-courses-1234.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abc123def456"
   };
   ```

   Gardez cette page ouverte : ce sont vos « clés ». (Vous les retrouverez plus tard au même endroit.)

### 2.4 Coller les clés dans l'application (directement sur GitHub)

1. Allez sur **https://github.com/teij2089/heure-morte/blob/main/docs/courses/firebase-config.js** (connecté à votre compte GitHub).
2. Cliquez sur l'icône **crayon ✏️** (« Edit this file ») en haut à droite du fichier.
3. Recopiez chaque valeur **entre les guillemets** correspondants. Résultat attendu :

   ```js
   export const firebaseConfig = {
     apiKey: "AIzaSyB...xyz",
     authDomain: "nos-courses-1234.firebaseapp.com",
     projectId: "nos-courses-1234",
     storageBucket: "nos-courses-1234.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abc123def456"
   };
   ```

4. Cliquez sur le bouton vert **« Commit changes… »**, puis à nouveau **« Commit changes »** dans la fenêtre qui s'ouvre (laissez « Commit directly to the main branch » coché).

> 🔒 Ces clés ne sont **pas** des mots de passe : elles identifient simplement votre projet et sont toujours visibles dans une application web. Ce qui protège vos données, ce sont les règles de l'étape 2.6.

### 2.5 Activer la connexion « Anonyme »

L'application ne demande ni e-mail ni mot de passe. Elle se connecte toute seule de façon « anonyme », ce qui permet de refuser les robots qui ne passent pas par l'application.

1. Menu de gauche : **Créer** → **Authentication** → **Commencer**.
2. Onglet **« Sign-in method »** (Mode de connexion).
3. Dans la liste, cliquez **Anonyme**, activez l'interrupteur, puis **Enregistrer**.

### 2.6 Coller les règles de sécurité

1. Menu de gauche : **Firestore Database** → onglet **Règles**.
2. **Effacez tout** le texte présent, puis collez à la place le contenu du fichier `liste-courses/firestore.rules` (ces règles servent aussi au carnet « Nos recettes » et à l’inventaire « Notre frigo ») :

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

3. Cliquez **Publier**.

Ce que ces règles signifient : seule l'application peut lire/écrire, et uniquement dans la liste dont elle connaît le **code de partage**. Personne ne peut voir la liste des codes existants. Gardez donc votre code pour vous (comme un code de cadenas).

✅ Firebase est prêt.

---

## Étape 3 — Vérifier que l'application est en ligne (2 minutes)

Après votre « Commit » de l'étape 2.4, GitHub republie le site tout seul en **1 à 2 minutes**. Vous pouvez suivre l'avancement dans l'onglet **Actions** du dépôt (un rond orange qui devient une coche verte ✅).

Ouvrez ensuite **https://teij2089.github.io/heure-morte/courses/** : l'écran « Nos courses » doit s'afficher. **Pas de bandeau « Mode test »** une fois la liste créée = Firebase est bien branché.

> Si la page affiche « 404 » : vérifiez dans le dépôt **Settings → Pages** que la source est **Deploy from a branch**, branche `main`, dossier `/docs` (c'est déjà le cas pour le jeu).

### Mettre à jour plus tard

Toute modification d'un fichier de `docs/courses` sur la branche `main` est en ligne 1 à 2 minutes après. Les téléphones prennent la nouvelle version à la prochaine ouverture (parfois la suivante).

> 🔎 Le dépôt est **public** : n'importe qui peut lire le code et les clés Firebase. C'est normal et sans danger (les clés ne sont pas des mots de passe). En revanche, **votre code de partage n'est jamais enregistré sur GitHub** : il reste sur vos téléphones. C'est lui qui protège votre liste.

<details>
<summary>Alternatives à GitHub Pages (facultatif)</summary>

- **Netlify Drop** : https://app.netlify.com/drop, puis glisser-déposer le dossier `docs/courses`.
- **Firebase Hosting** : depuis le dossier `liste-courses`, `npx firebase-tools login`, `npx firebase-tools use --add`, puis `npx firebase-tools deploy` (le fichier `firebase.json` est prêt).
</details>

---

## Étape 4 — Sur votre téléphone Android

1. Ouvrez l'adresse du site dans **Chrome**.
2. Touchez **« Créer une nouvelle liste »**. L'application affiche votre **code de partage** (ex. `FRAISE-7K3P`). Notez-le quelque part.
3. Touchez **« 📤 Envoyer le lien »** et envoyez-le à votre femme par SMS ou WhatsApp.
4. Installez l'icône : menu **⋮** de Chrome (en haut à droite) → **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »).
5. L'icône verte « Courses » apparaît sur l'écran d'accueil et dans le tiroir d'applications, et s'ouvre en plein écran comme une vraie application.

---

## Étape 5 — Sur l'iPhone de votre femme

⚠️ Sur iPhone, il **faut utiliser Safari** pour cette étape (pas Chrome, pas l'aperçu dans WhatsApp).

1. Elle touche le lien reçu. S'il s'ouvre dans WhatsApp ou Messages, toucher l'icône **boussole / « Ouvrir dans Safari »**.
   (Ou bien : ouvrir Safari et taper l'adresse du site, puis entrer le code de partage.)
2. La liste partagée s'affiche directement.
3. Touchez le bouton **Partager** (le carré avec une flèche vers le haut ⬆️, en bas de l'écran).
4. Faites défiler et touchez **« Sur l'écran d'accueil »**.
5. Touchez **Ajouter** en haut à droite.
6. Ouvrez l'application **depuis la nouvelle icône « Courses »**.

> Sur iPhone, l'icône d'écran d'accueil a sa propre mémoire, séparée de Safari. L'adresse enregistrée contient le code, donc la liste est retrouvée automatiquement. Si jamais l'application demande un code, il suffit de retaper le code de partage une seule fois.

---

## Utilisation au quotidien

| Je veux… | Je fais… |
|---|---|
| Ajouter un article | Je tape son nom en bas, puis **＋** : je règle quantité, prix, magasin, rayon → **Ajouter à la liste**. |
| Rajouter un article habituel | Je commence à taper : une suggestion apparaît, **un tap** l'ajoute avec le dernier prix et magasin. Ou bouton **⭐**. |
| Cocher (dans le caddie) | Je touche le **rond** à gauche de l'article. |
| Modifier prix / quantité / magasin | Je touche le **nom** de l'article. |
| Supprimer | La **✕** à droite (bouton **Annuler** pendant quelques secondes en cas d'erreur). |
| Voir le total d'un magasin | Pastilles en haut (« Leclerc 16,00 € ») pour filtrer, ou toucher le **total** pour le tableau par magasin. |
| Après les courses | Bouton **🧹 Vider les articles cochés** en bas de la liste. |
| Mode sombre / clair | ⚙️ → Apparence (Auto suit le réglage du téléphone). |

Le petit point à côté de « Total estimé » : 🟢 synchronisé, 🟠 hors ligne / envoi en attente (les changements partent tout seuls quand le réseau revient), ⚪ mode test.

L'application fonctionne **sans réseau** dans le magasin : vous pouvez cocher normalement, tout se synchronise au retour du réseau.

---

## En cas de problème

| Message / symptôme | Solution |
|---|---|
| Bandeau « Mode test » | `firebase-config.js` n'est pas rempli sur GitHub, ou la publication n'est pas finie : refaites l'étape 2.4, attendez la coche verte dans l'onglet **Actions**, puis rouvrez l'application. |
| « la connexion Anonyme n'est pas activée » | Étape 2.5. |
| « Firebase refuse l'accès » | Étape 2.6 : vérifiez que les règles ont bien été **publiées**. |
| « clé ou configuration invalide » | Une valeur mal recopiée dans `firebase-config.js` (guillemet ou virgule manquant). Recopiez à nouveau le bloc depuis Firebase. |
| Les deux téléphones ne voient pas la même liste | Comparez le code dans ⚙️ sur chaque téléphone. Sur celui qui est différent : ⚙️ → « Quitter cette liste » → « Rejoindre la liste » avec le bon code. |
| L'iPhone ne propose pas « Sur l'écran d'accueil » | Le lien est ouvert dans une autre application que Safari : ouvrez-le dans Safari. |

---

## Annexe — Et l'APK Android ?

**Ma recommandation : utilisez la même application web (PWA) sur Android.** Raisons :

- **Une seule application** à maintenir : un correctif profite aux deux téléphones en même temps.
- Sur Android, Chrome l'installe comme une **vraie application** (icône, plein écran, présente dans la liste des applications) — pas besoin d'APK.
- **Aucune installation** de logiciel de développement (Android Studio fait plusieurs Go), pas besoin d'autoriser les « sources inconnues ».
- Mises à jour automatiques, alors qu'un APK fait maison se réinstalle à la main.

**Si vous voulez quand même un fichier APK** (par exemple pour l'installer sans passer par Chrome), il peut être fabriqué **à partir de la PWA en ligne**, sans écrire de code Android :

1. Mettez d'abord le site en ligne (étape 3).
2. Allez sur **https://www.pwabuilder.com**, collez l'adresse `https://teij2089.github.io/heure-morte/courses/`, cliquez **Start**.
3. Cliquez **Package For Stores** → **Android** → **Generate Package**.
4. Téléchargez le ZIP produit : il contient un fichier `.apk` installable sur le téléphone (autorisez l'installation depuis votre navigateur/gestionnaire de fichiers quand Android le demande).

Cet APK est un simple « emballage » qui ouvre votre site : c'est toujours la même liste, synchronisée avec l'iPhone.
