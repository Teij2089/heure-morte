# Guide d'installation : « Mon cycle »

Un suivi des règles **privé**, en français, sur l'écran d'accueil de l'iPhone.

Ce guide est écrit pour quelqu'un qui débute. Comptez **5 minutes**. Tout est **gratuit**.

> 💡 **Rien à configurer.** Contrairement à vos autres applications, « Mon cycle » n'utilise **pas Firebase** et n'a besoin d'**aucun compte**. Il suffit de mettre le site en ligne (c'est déjà fait si GitHub Pages est activé) puis de l'installer sur le téléphone.

L'adresse de l'application est : **https://teij2089.github.io/heure-morte/regles/**

---

## Étape 1 : mettre l'application en ligne (rien à faire en principe)

Votre dépôt publie déjà le dossier `docs/` avec **GitHub Pages** (c'est ce qui fait marcher « Nos courses », « Nos recettes » et « Notre frigo »).

1. Fusionnez la *pull request* « Mon cycle » sur GitHub (bouton vert **Merge pull request**).
2. Attendez **1 à 2 minutes** : GitHub met le site à jour tout seul.
3. Ouvrez **https://teij2089.github.io/heure-morte/regles/** dans un navigateur pour vérifier que la page s'affiche.

> Si la page affiche « 404 », vérifiez sur GitHub : **Settings** → **Pages** → *Source* : **Deploy from a branch**, branche **main**, dossier **/docs**.

---

## Étape 2 : installer sur l'iPhone (2 minutes)

⚠️ **Il faut utiliser Safari** (l'application avec la boussole bleue). Chrome ou Firefox sur iPhone ne permettent pas toujours l'installation.

1. Ouvrez **Safari**.
2. Tapez l'adresse **teij2089.github.io/heure-morte/regles/** et ouvrez la page.
3. Touchez le bouton **Partager** : le carré avec une flèche vers le haut ⬆️, en bas de l'écran (ou en haut à droite sur iPad).
4. Faites défiler la liste vers le bas et touchez **« Sur l'écran d'accueil »**.
   *(Si vous ne le voyez pas : touchez « Modifier les actions » tout en bas pour l'ajouter.)*
5. Vous pouvez **changer le nom** affiché sous l'icône. Par défaut : « Mon cycle ». Pour plus de discrétion, mettez par exemple « Lune » ou « Agenda ».
6. Touchez **Ajouter** en haut à droite.

✅ Une icône 🌙 rose et lavande apparaît sur l'écran d'accueil. **À partir de maintenant, ouvrez toujours l'application depuis cette icône**, et non plus depuis Safari.

> **Pourquoi c'est important ?** Sur iPhone, l'application installée garde **ses propres données**, séparées de Safari. Ce que vous notez dans Safari n'apparaît pas dans l'icône, et inversement. Une fois installée, elle est aussi protégée du nettoyage automatique que Safari fait sur les sites peu visités.

---

## Étape 3 : premier lancement (1 minute)

1. Touchez l'icône. L'écran d'accueil explique que **toutes les données restent sur le téléphone**.
2. Touchez **Continuer**, puis **J'ai compris** (rappel : les dates sont des estimations, ce n'est ni une contraception ni un diagnostic).
3. Indiquez :
   - le **premier jour de vos dernières règles** (ou cochez « Je ne m'en souviens pas ») ;
   - la **durée habituelle du cycle** (28 jours si vous ne savez pas) ;
   - la **durée habituelle des règles** ;
   - votre **contraception**.
4. Touchez **C'est parti**.

Conseil : allez ensuite dans **Réglages → Code de verrouillage** pour choisir un code à 4 chiffres.

---

## Au quotidien

| Je veux… | Je fais… |
|---|---|
| Noter le début de mes règles | **Aujourd'hui** → « 🩸 Mes règles ont commencé aujourd'hui » |
| Noter la fin | **Aujourd'hui** → « ✓ Mes règles sont terminées » |
| Corriger une date | **Calendrier** → toucher le jour → interrupteur « Jour de règles » |
| Remplir mon journal | **Aujourd'hui** → « 📝 Remplir mon journal » (flux, douleurs, humeur, énergie, symptômes, note) |
| Voir mes statistiques | **Historique** |
| Montrer un résumé à mon médecin | **Historique** → « 🩺 Résumé pour le médecin » → « Imprimer / PDF » |
| Faire une sauvegarde | **Réglages** → « 💾 Sauvegarder dans un fichier » |

### Recevoir des rappels même application fermée

Sur iPhone, une application web **ne peut pas programmer de notifications** toute seule (il faudrait un serveur, ce qu'on refuse pour protéger vos données). Deux solutions sont prévues :

1. **Dans l'application** : les rappels s'affichent sur l'écran « Aujourd'hui » (pilule du jour, règles dans 2 jours, ovulation, stock de protections).
2. **Dans le Calendrier de l'iPhone** (recommandé pour la pilule) :
   1. **Réglages** → « 📆 Recevoir les rappels même application fermée ».
   2. Touchez **« Rappels de contraception »** ou **« Règles prévues »**.
   3. Choisissez **Calendrier** (ou ouvrez le fichier), puis touchez **Ajouter tout**.
   4. Choisissez un calendrier **« Sur mon iPhone »** (non partagé avec la famille).

   Les alertes affichent seulement **« Petit rappel »** (texte discret, réglable). Le fichier est créé sur le téléphone : rien n'est envoyé.

   Les dates des règles bougent un peu à chaque cycle : refaites ce geste de temps en temps.

### Ajouter des protections à « Nos courses »

**Réglages → Suivi de mes protections** → « 🛒 Ajouter à ma liste de courses ». « Nos courses » s'ouvre et ajoute le produit choisi (par exemple « Protections hygiéniques »). **Seul ce mot** est ajouté à la liste partagée : aucune information sur votre cycle.

> Sur iPhone, si « Nos courses » s'ouvre dans Safari au lieu de son icône, il peut vous redemander votre code familial. Dans ce cas, utilisez le bouton « Copier » et collez le mot dans la liste.

---

## Où sont mes données ? (en langage simple)

- **Tout est enregistré dans la mémoire de l'application, sur votre iPhone**, un peu comme les notes d'un carnet rangé dans votre sac. Techniquement, c'est le « stockage local » de Safari, réservé à cette application.
- **Rien ne part sur Internet.** Il n'y a pas de compte, pas de serveur, pas de synchronisation, pas de publicité, pas de statistiques de visite. La page **interdit même techniquement** toute connexion à un serveur. Une fois installée, l'application marche **en mode avion**.
- **Le code de verrouillage** n'est jamais enregistré tel quel : seule une « empreinte » l'est. Il protège des regards curieux (quelqu'un qui prend le téléphone). Ce n'est pas un coffre-fort : **le code de votre iPhone reste la meilleure protection**.
- **Chaque profil** (par exemple mère et fille) a ses propres données et son propre code.

### ⚠️ Les trois façons de perdre ses données

1. **Supprimer l'icône** de l'écran d'accueil → les données sont effacées avec.
2. **Changer de téléphone** → elles ne suivent pas toutes seules (pas de cloud).
3. **Réglages iPhone → Safari → Effacer historique et données** → peut les effacer.

👉 D'où l'importance de la **sauvegarde**.

---

## Faire une sauvegarde (2 minutes, une fois par mois)

1. **Réglages** (dans l'application) → **« 💾 Sauvegarder dans un fichier »**.
2. Recommandé : activez **« Protéger par un mot de passe »** et choisissez un mot de passe (**notez-le** : sans lui, la sauvegarde ne peut pas être ouverte). Le fichier est alors chiffré.
3. Touchez **« Créer le fichier de sauvegarde »**.
4. Dans la fenêtre de partage, touchez **« Enregistrer dans Fichiers »**, puis choisissez **iCloud Drive** ou **Sur mon iPhone**, et touchez **Enregistrer**.
   *(Vous pouvez aussi l'envoyer par AirDrop sur un autre appareil.)*

L'application vous rappelle gentiment de faire une sauvegarde tous les deux mois environ (réglable).

## Restaurer (nouveau téléphone, ou après une suppression)

1. Installez l'application sur le nouveau téléphone (étape 2).
2. Passez le premier lancement rapidement (étape 3).
3. **Réglages** → **« 📂 Restaurer une sauvegarde »** → choisissez le fichier dans **Fichiers**.
4. Tapez le mot de passe si la sauvegarde est protégée.
5. Choisissez **« Remplacer les données »** (cas habituel) ou **« Ajouter comme nouveau profil »**.

✅ Tout revient : règles, journal, réglages, contraception, stock.

---

## Mettre à jour l'application

Rien à faire : à chaque ouverture avec du réseau, l'application récupère la dernière version. Vos données ne sont pas touchées.

## En cas de souci

| Problème | Solution |
|---|---|
| Je ne trouve pas « Sur l'écran d'accueil » | Vérifiez que vous êtes dans **Safari**. Dans la feuille de partage, faites défiler tout en bas, « Modifier les actions ». |
| Mes données ont « disparu » | Ouvrez-vous bien l'**icône** (et pas Safari) ? Sinon, restaurez votre dernière sauvegarde. |
| J'ai oublié mon code | Il ne peut pas être récupéré (c'est voulu). Sur l'écran du code : « Oublié ? » → effacer le profil, puis restaurer une sauvegarde. |
| L'impression du résumé ne marche pas | Dans l'aperçu d'impression de l'iPhone, écartez deux doigts sur la page : un PDF s'ouvre, que vous pouvez partager ou enregistrer. |

---

**Rappel important.** Les prédictions sont des **estimations**. « Mon cycle » n'est **pas un moyen de contraception** et **ne pose aucun diagnostic**. En cas de douleur inhabituelle, de saignements très abondants ou de retard important, consultez un professionnel de santé (médecin, sage-femme, pharmacien).
