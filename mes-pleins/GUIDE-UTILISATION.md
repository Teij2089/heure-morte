# ⛽ Mes Pleins : guide d'utilisation

Mes Pleins note vos pleins d'essence et calcule ce que vos voitures consomment et coûtent vraiment. Elle compare aussi les prix des stations.
Tout reste sur votre téléphone : **pas de compte, pas de publicité, pas de traceur.**

<p>
<img src="images/aujourdhui.png" width="200" alt="Écran Aujourd'hui">
<img src="images/stats.png" width="200" alt="Statistiques">
<img src="images/stations.png" width="200" alt="Comparateur de stations">
<img src="images/aujourdhui-sombre.png" width="200" alt="Mode sombre">
</p>

---

## 1. Installer l'application sur votre téléphone

Vous avez deux façons de faire. La première est la plus simple.

### A. Avec Android Studio (logiciel gratuit de Google)

1. Installez **Android Studio** sur votre ordinateur : https://developer.android.com/studio
2. Décompressez le fichier `mes-pleins.zip`.
3. Dans Android Studio : **File → Open**, puis choisissez le dossier `mes-pleins`. Attendez la fin de la barre de chargement en bas : la première fois, il télécharge ce qu'il faut et cela prend quelques minutes.
4. Sur le téléphone, activez le **mode développeur** : *Paramètres → À propos du téléphone*, puis touchez 7 fois « Numéro de build ». Ensuite, dans *Paramètres → Options pour les développeurs*, activez **Débogage USB**.
5. Branchez le téléphone en USB et acceptez l'autorisation qui s'affiche sur le téléphone.
6. Dans Android Studio, choisissez votre téléphone en haut, puis cliquez sur le bouton ▶ (**Run**). L'appli s'installe et s'ouvre.

### B. En fabriquant le fichier d'installation (APK)

Dans le dossier `mes-pleins`, avec un terminal (Java 17 ou plus et le SDK Android sont nécessaires, Android Studio les installe) :

```bash
./gradlew assembleRelease
```

Le fichier se trouve ensuite dans `app/build/outputs/apk/release/app-release.apk`. Copiez-le sur le téléphone, ouvrez-le et acceptez « installer des applications inconnues ».

> Il faut **Android 8 ou plus récent**.

---

## 2. Premier lancement

Vos 4 voitures sont déjà créées : **Subaru WRX, Nissan 350Z, Mazda RX-8 et BMW E61 diesel**.

👉 **À faire une fois :** allez dans **Plus → Mes voitures** et vérifiez la **capacité du réservoir** de chaque voiture. J'ai mis des valeurs courantes (60, 76, 61 et 70 litres), mais elles dépendent de l'année et de la version. L'appli s'en sert pour estimer l'autonomie.

Vous pouvez y ajouter, modifier ou supprimer une voiture : nom, modèle, carburant habituel, réservoir, couleur et notes.

Android vous demande aussi d'autoriser les **notifications** : acceptez si vous voulez les rappels.

---

## 3. Noter un plein (30 secondes à la pompe)

Touchez le gros bouton **« Nouveau plein »**.

1. **La voiture** : touchez son nom.
2. **Plein complet ou partiel** :
   - **Complet** : vous avez rempli jusqu'au déclenchement du pistolet.
   - **Partiel** : vous n'avez mis qu'une partie (par exemple 20 €).
3. **Kilométrage** : le chiffre du compteur total (pas le compteur journalier).
4. **Litres** et **prix au litre** : le montant se calcule tout seul. Vous pouvez aussi taper le montant payé et les litres : l'appli trouve le prix au litre.
5. **Carburant** : il est prérempli selon la voiture.
6. **Station** : tapez le nom, ou touchez une de vos stations habituelles sous le champ.
7. **Photos** (facultatif) : 📷 pour photographier le ticket ou le compteur, 🖼️ pour choisir une photo déjà prise.
8. **Trajets, conduite, chargement, remorque, note** (facultatif) : décrivez comment vous avez roulé **avec le plein d'avant** (ville, autoroute, montagne, conduite sportive…). Ces notes expliquent ensuite pourquoi la consommation change.
9. **Enregistrer le plein.**

Si la case « Ajouter ce prix à l'historique de la station » est cochée, le prix payé alimente aussi le comparateur.

### Pourquoi « complet » ou « partiel » ?

La consommation se calcule **entre deux pleins complets** : on additionne les litres mis (pleins partiels intermédiaires compris) et on divise par les kilomètres parcourus.
Il faut donc **2 pleins complets** avant d'avoir un premier chiffre. Plus vous notez de pleins, plus c'est précis.

### Modifier ou supprimer un plein

Onglet **Pleins** : touchez un plein pour le modifier, ou la 🗑️ pour le supprimer (l'appli demande confirmation).
La **barre de recherche** trouve un plein par station (« leclerc »), par mois (« novembre », « novembre 2026 », « 11/2026 ») ou par mot de la note.

---

## 4. Les écrans

### Aujourd'hui
Tout ce qu'il faut savoir d'un coup d'œil, pour la voiture choisie en haut :
- **Autonomie estimée** : combien de kilomètres vous pouvez encore faire. C'est une *estimation* faite à partir de votre consommation moyenne et de votre rythme de roulage habituel. Pour qu'elle soit plus juste, touchez **« Noter le compteur actuel »** et tapez le kilométrage affiché.
- **Consommation réelle** : la moyenne des 3 derniers mois, et celle depuis le début.
- **Dernier plein**.
- **Budget du mois** : « il te reste X € ce mois-ci », si vous avez fixé un objectif.
- **Station la moins chère** pour le carburant de la voiture.
- **Alerte douce** si la consommation grimpe nettement (au moins +15 % sur le dernier plein par rapport aux 6 précédents). L'appli **ne pose jamais de diagnostic** : elle rappelle ce que vous aviez noté (montagne, remorque…). Si la hausse dure sur plusieurs pleins, elle vous suggère d'en parler à votre garagiste.

### Stats
- Consommation moyenne, coût au kilomètre, dépenses du mois, moyenne mensuelle, total depuis le début.
- **Courbe de consommation** : un point par plein, plus la moyenne glissante sur 3 mois en pointillés.
- **Dépenses par mois** sur 12 mois, avec votre objectif ou la moyenne de 3 mois en pointillés.
- **Prix payé au litre** au fil du temps.
- **Budget par an.**
- **Conso par type de trajet** : ville, route, autoroute, montagne.
- **Classement de vos voitures**, de la moins chère au kilomètre à la plus gourmande.

Touchez « Toutes » pour voir les dépenses de toutes les voitures ensemble.

### Stations (comparateur de prix)
1. Choisissez la voiture et le carburant.
2. L'appli affiche **la station la moins chère, détour compris**, et **combien vous économisez sur un plein** par rapport à la plus chère.
3. **Le détour** : pour chaque station, indiquez les kilomètres en plus (aller-retour) qu'il faut faire pour y aller. L'appli les convertit en carburant brûlé (km × votre conso × prix). Une station moins chère mais trop loin peut ne pas valoir le coup.
4. Le plein de référence est la moyenne de vos pleins complets. Vous pouvez la changer dans le champ « Litres pour un plein ».

Touchez une station pour **noter un prix vu sur le panneau** (3 touches) et voir **l'historique des prix** : courbe, flèche ↗ ou ↘ par rapport au relevé précédent, prix le plus bas et le plus haut.
Seuls les prix des **60 derniers jours** comptent dans le comparateur.

### Prix officiels (gratuits)
**Stations → Chercher les prix officiels**, puis tapez un **code postal** ou une **ville**. Touchez ensuite **« Ajouter à mes stations »**.
Plus tard, le bouton **« Actualiser les prix officiels »** relit les prix de ces stations en un geste.

**D'où viennent ces prix et comment se mettent-ils à jour ?**
- Ce sont les données publiques de l'État, publiées sur le site **prix-carburants.gouv.fr** par le ministère de l'Économie.
- Les stations-service sont **obligées de déclarer chaque changement de prix**.
- Le fichier est republié **en continu, environ toutes les 10 minutes**, sur data.economie.gouv.fr. C'est gratuit, sans inscription, sous Licence Ouverte.
- L'appli **ne s'y connecte que quand vous appuyez** sur « Chercher » ou « Actualiser ». Elle n'envoie que le code postal, la ville ou le numéro de station. Rien ne tourne en arrière-plan.
- Les stations officielles n'ont pas de nom dans ce fichier, seulement l'adresse : renommez-les si vous voulez (crayon ✏️ sur la fiche de la station).

Sans connexion, la saisie manuelle marche toujours.

### Plus
- **Mes voitures** : ajouter, modifier, supprimer.
- **Calculateur de trajet** : distance (avec aller-retour), consommation réelle et dernier prix payé (préremplis et modifiables), péages, nombre de personnes. Vous obtenez les litres, le coût total et **la part de chacun**.
- **Budget et rappels** : objectif mensuel, seuil d'autonomie pour le rappel « réservoir bientôt vide », nombre de jours sans plein noté avant le rappel, thème **clair / sombre / comme le téléphone**.
- **Export et sauvegarde** : voir ci-dessous.

---

## 5. Exporter, sauvegarder, changer de téléphone

### Export PDF ou CSV (pour revendre une voiture)
**Plus → Export et sauvegarde**, choisissez la voiture (ou « Toutes ») :
- **PDF** : un rapport propre avec le résumé (période, kilométrage, conso moyenne, coût au km, total) et la liste des pleins, avec les **photos des tickets en annexe** si l'option est cochée.
- **CSV** : un tableau qui s'ouvre dans Excel ou LibreOffice.

Android vous demande où enregistrer le fichier (Téléchargements, Drive…).

### Sauvegarde complète
**« Sauvegarder dans un fichier »** crée un fichier `.zip` qui contient tout : voitures, pleins, stations, prix, réglages et photos.
Mettez-le en lieu sûr : ordinateur, cloud, e-mail à vous-même.

### Sur le nouveau téléphone
Installez l'appli, puis **Plus → Export et sauvegarde → Restaurer depuis un fichier** et choisissez le `.zip`.
⚠️ La restauration **remplace** tout ce qu'il y a dans l'appli.

> 💡 Faites une sauvegarde de temps en temps (une fois par mois, par exemple). La sauvegarde automatique d'Android vers le cloud est volontairement désactivée pour que vos données ne partent nulle part sans vous.

---

## 6. Widget sur l'écran d'accueil

Faites un appui long sur un espace vide de l'écran d'accueil, puis **Widgets → Mes Pleins**, et faites glisser le widget.
Il affiche la **consommation moyenne** et le **dernier prix payé** de la voiture choisie sur l'écran « Aujourd'hui ». Touchez-le pour ouvrir l'appli.

---

## 7. Rappels

Deux fois par jour, sur le téléphone et sans connexion, l'appli vérifie :
- si l'**autonomie estimée** passe sous votre seuil (80 km par défaut) : une seule notification par plein ;
- si **aucun plein n'a été noté** depuis longtemps (21 jours par défaut) : au plus une fois par semaine.

Pour tout couper : **Plus → Budget et rappels → Activer les rappels**.

---

## 8. Questions fréquentes

**La conso affiche « — ».** Il faut au moins 2 pleins complets pour cette voiture.

**La conso d'un plein est bizarre.** Vérifiez le kilométrage et le type de plein. Si vous n'avez pas rempli à ras bord, cochez « partiel », sinon le calcul est faussé. Vous pouvez corriger un plein à tout moment.

**J'ai oublié de noter un plein.** Ajoutez-le après coup en changeant la date. L'ordre de saisie n'a pas d'importance : l'appli trie les pleins par kilométrage.

**Supprimer une station efface-t-il mes pleins ?** Non. Seul l'historique de prix de la station disparaît. Les pleins gardent le nom de la station.

**Supprimer une voiture ?** Cela efface ses pleins et leurs photos. Exportez l'historique en PDF avant si vous en avez besoin.
