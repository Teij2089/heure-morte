# Valombre — Le Dernier Serment (v0.1.0)

Jeu de rôle solo en 3D temps réel pour Android. Hors ligne, sans compte, sans pub.

**Installer :** copier `apk/valombre-0.1.0-debug.apk` sur le téléphone, l’ouvrir, autoriser « sources inconnues ».

## Contenu
- 4 héros (Kael, Aric, Dorn, Ilyan), chacun avec un secret et un talent caché ; 5 classes (guerrier, mage, archer, voleur, paladin), ~19 armes, dont une maudite.
- Monde 3D : village, forêt de Sombrebois, camp des Cendreux, sanctuaire, lac, ravin et pont de corde, Fort-Corbeau et sa crypte. Jour, soir, nuit, aube.
- Quête principale en 10 étapes, boss Morvaine, dialogues à choix, jets de d20 visibles (échec critique = la scène change), alliés, plusieurs fins + épilogue.
- Mort qui compte : pacte unique avec la Veuve, sinon le héros meurt pour de bon (tombe au cimetière, arme léguée, un autre héros reprend la partie).
- Sauvegarde auto (toutes les 20 s, et quand on quitte l’appli), reprise exacte, migration des vieilles sauvegardes.

## Commandes
Joystick à gauche, glisser à droite pour tourner la caméra, boutons ronds : attaque (maintenir), compétence, roulade, potion, interagir. Bouton retour d’Android = menu.
Sur PC : ZQSD/WASD, Espace, Q, Maj, E, R, Échap.

## Développeurs
- Moteur : Godot 4.3 (rendu Mobile/Vulkan, repli OpenGL). Tout est procédural (modèles, terrain, sons).
- Données modulables dans `data/` : héros, classes, armes, objets, ennemis, talents, quête, dialogues, carte.
- `tools/build.sh` : tests automatiques + APK. Tests seuls : `godot --headless --path . -- --selftest`.
- Captures : `tools/shot.sh --rendering-method mobile -- --shots=DOSSIER`. Exemples dans `docs/captures/`.
