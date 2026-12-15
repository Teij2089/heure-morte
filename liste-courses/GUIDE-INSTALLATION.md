# Guide d'installation — « Nos courses »

Ce guide est écrit pour quelqu'un qui n'est **pas** développeur. Comptez **30 à 45 minutes** la première fois. Tout est **gratuit** : il faut seulement un compte Google (celui de votre téléphone Android convient).

Vous allez faire trois choses :

1. **Firebase** : créer la « base de données » gratuite qui synchronise la liste entre vos deux téléphones.
2. **Netlify** : mettre l'application en ligne pour qu'elle ait une adresse web (un lien).
3. **Les téléphones** : ouvrir ce lien et ajouter l'icône sur l'écran d'accueil.

> Pas d'ordinateur ? Les étapes 1 et 2 sont beaucoup plus simples sur un ordinateur (même celui de quelqu'un d'autre). Ensuite, plus besoin d'ordinateur.

---

## Étape 0 — Décompresser le ZIP

1. Enregistrez le fichier `liste-courses.zip` sur l'ordinateur.
2. Clic droit dessus → **Extraire tout…** (Windows) ou double-clic (Mac).
3. Vous obtenez un dossier `liste-courses` qui contient notamment un dossier **`web`**. C'est ce dossier `web` qui est l'application.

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

### 2.4 Coller les clés dans l'application

1. Dans le dossier `liste-courses/web`, ouvrez le fichier **`firebase-config.js`** avec le **Bloc-notes** (Windows : clic droit → Ouvrir avec → Bloc-notes) ou **TextEdit** (Mac).
2. Recopiez chaque valeur **entre les guillemets** correspondants. Résultat attendu :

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

3. Enregistrez le fichier (Ctrl+S / Cmd+S).

> 🔒 Ces clés ne sont **pas** des mots de passe : elles identifient simplement votre projet et sont toujours visibles dans une application web. Ce qui protège vos données, ce sont les règles de l'étape 2.6.

### 2.5 Activer la connexion « Anonyme »

L'application ne demande ni e-mail ni mot de passe. Elle se connecte toute seule de façon « anonyme », ce qui permet de refuser les robots qui ne passent pas par l'application.

1. Menu de gauche : **Créer** → **Authentication** → **Commencer**.
2. Onglet **« Sign-in method »** (Mode de connexion).
3. Dans la liste, cliquez **Anonyme**, activez l'interrupteur, puis **Enregistrer**.

### 2.6 Coller les règles de sécurité

1. Menu de gauche : **Firestore Database** → onglet **Règles**.
2. **Effacez tout** le texte présent, puis collez à la place le contenu du fichier `liste-courses/firestore.rules` :

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /familles/{code}/{collectionName}/{docId} {
         allow read, write: if request.auth != null
           && code.size() >= 6
           && collectionName in ['articles', 'memoire'];
       }
     }
   }
   ```

3. Cliquez **Publier**.

Ce que ces règles signifient : seule l'application peut lire/écrire, et uniquement dans la liste dont elle connaît le **code de partage**. Personne ne peut voir la liste des codes existants. Gardez donc votre code pour vous (comme un code de cadenas).

✅ Firebase est prêt.

---

## Étape 3 — Mettre l'application en ligne (environ 5 minutes)

Il faut un site en **https** (obligatoire pour installer l'application sur l'écran d'accueil). La solution la plus simple : **Netlify Drop**, gratuit, par glisser-déposer.

1. Allez sur **https://app.netlify.com/drop**.
2. Créez un compte gratuit (bouton « Sign up », le plus simple : **avec votre compte Google**).
3. Revenez sur **https://app.netlify.com/drop**.
4. **Glissez-déposez le dossier `web`** (le dossier lui-même, pas le ZIP) dans la zone en pointillés.
5. Après quelques secondes, Netlify affiche une adresse du type `https://jolly-otter-12ab34.netlify.app`.
6. Facultatif mais conseillé : **Site configuration** → **Change site name** → par ex. `courses-dupont` → l'adresse devient `https://courses-dupont.netlify.app`.

Ouvrez cette adresse sur l'ordinateur : l'écran « Nos courses » doit s'afficher. **Pas de bandeau « Mode test »** = Firebase est bien branché.

### Mettre à jour plus tard

Si vous modifiez un fichier (par exemple `firebase-config.js`) : sur Netlify, ouvrez votre site → onglet **Deploys** → glissez à nouveau le dossier `web` dans la zone « Drag and drop your site output folder here ». Les téléphones prennent la nouvelle version à la prochaine ouverture (parfois la suivante).

<details>
<summary>Alternatives à Netlify (facultatif)</summary>

- **Firebase Hosting** (même compte que l'étape 2) : nécessite d'installer Node.js puis de taper dans un terminal, depuis le dossier `liste-courses` :
  `npx firebase-tools login`, puis `npx firebase-tools use --add` (choisir votre projet), puis `npx firebase-tools deploy`.
  Le fichier `firebase.json` est déjà prêt. Adresse obtenue : `https://VOTRE-PROJET.web.app`.
- **GitHub Pages** : créer un dépôt, y envoyer le contenu du dossier `web`, puis Settings → Pages.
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
| Bandeau « Mode test » | `firebase-config.js` n'est pas rempli, ou l'ancienne version est encore en ligne : refaites l'étape 2.4 puis redéposez le dossier `web` sur Netlify. |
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
2. Allez sur **https://www.pwabuilder.com**, collez l'adresse de votre site, cliquez **Start**.
3. Cliquez **Package For Stores** → **Android** → **Generate Package**.
4. Téléchargez le ZIP produit : il contient un fichier `.apk` installable sur le téléphone (autorisez l'installation depuis votre navigateur/gestionnaire de fichiers quand Android le demande).

Cet APK est un simple « emballage » qui ouvre votre site : c'est toujours la même liste, synchronisée avec l'iPhone.
