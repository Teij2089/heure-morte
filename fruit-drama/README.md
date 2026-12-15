# 🍓 Fruit Drama : vidéos TikTok IA automatiques

Tu écris une petite histoire dans `episode.json`. Le script :

1. écrit pour chaque scène un prompt en anglais avec la description **exacte** des personnages, pour qu'ils restent identiques d'une scène à l'autre ;
2. fait générer chaque scène par une IA vidéo, avec voix et bruitages ;
3. colle les scènes avec de courts fondus, ajoute de gros sous-titres blancs façon TikTok et, si tu veux, une musique ;
4. te donne un MP4 **1080x1920** prêt à publier, plus un fichier texte avec la description et les hashtags.

---

## 1. Installation (une seule fois)

### a) Python
Installe Python 3.10 ou plus récent depuis https://www.python.org/downloads/.
Sous Windows, **coche « Add Python to PATH »** pendant l'installation.

### b) ffmpeg (le logiciel de montage)
- **Windows** : ouvre un terminal et tape `winget install ffmpeg`
- **Mac** : installe https://brew.sh, puis tape `brew install ffmpeg`
- **Linux** : `sudo apt install ffmpeg`

Vérifie que tout est en place : `ffmpeg -version` doit afficher un numéro de version.

### c) Les bibliothèques Python
Dans un terminal ouvert dans le dossier `fruit-drama` :

```bash
pip install -r requirements.txt
```

### d) Ta clé API
1. Crée un compte sur https://fal.ai et ajoute un peu de crédit (10 $ suffisent pour tester).
2. Crée une clé sur https://fal.ai/dashboard/keys.
3. Copie le fichier `.env.example` et renomme la copie en `.env`.
4. Ouvre `.env` et remplace `colle_ta_cle_ici` par ta clé :
   ```
   FAL_KEY=ta-vraie-cle
   ```

> 🔒 Le fichier `.env` reste sur ton ordinateur. Ne le partage jamais et ne l'envoie jamais sur GitHub. Il est déjà listé dans `.gitignore`.

---

## 2. Utilisation

### Vérifier les prompts gratuitement (à faire en premier !)
```bash
python fruit_drama.py episode.json --dry-run
```
Affiche le prompt de chaque scène et le coût estimé. L'API n'est pas appelée, donc rien n'est payé.

### Fabriquer la vidéo
```bash
python fruit_drama.py episode.json
```
Le script annonce le prix et demande confirmation avant de payer. Chaque scène prend en général 1 à 3 minutes.

Ce que tu obtiens dans `output/<id de l'épisode>/` :

| Fichier | Contenu |
|---|---|
| `fraise_coup_davance.mp4` | la vidéo finale pour TikTok |
| `fraise_coup_davance_tiktok.txt` | la description et les hashtags à copier-coller |
| `clips/scene_01.mp4`… | les clips bruts téléchargés |
| `prompts.txt` | les prompts envoyés à l'IA |

### Les options utiles

| Option | Effet |
|---|---|
| `--dry-run` | montre les prompts, sans rien payer |
| `--modele veo3.1-lite` | choisit un autre modèle (voir le tableau plus bas) |
| `--montage-seul` | refait seulement le montage (sous-titres, musique…) avec les clips déjà téléchargés. Gratuit. |
| `--forcer` | régénère toutes les scènes, même celles déjà téléchargées (payant) |
| `--musique ma_musique.mp3` | choisit une musique précise du dossier `music/` |
| `--sans-musique` | aucune musique de fond |
| `--transition 0.5` | durée des fondus entre scènes, en secondes (0.3 par défaut) |
| `--oui` | ne demande pas de confirmation avant de payer |

💡 **Une scène est ratée ?** Supprime son fichier (par exemple `output/.../clips/scene_03.mp4`), puis relance la commande. Seules les scènes manquantes sont régénérées, les autres sont réutilisées gratuitement.

💡 **Une scène plante ?** Le script la relance jusqu'à 2 fois. Si elle échoue encore, il passe à la suivante et monte la vidéo sans elle. Relance la commande plus tard pour générer la scène manquante.

---

## 3. Écrire ton propre épisode

Copie `episode.json`, puis modifie la copie :

```json
{
  "id": "mon_episode",
  "titre": "Titre affiché dans le fichier texte",
  "style": "Hyperrealistic Pixar-style 3D animation, ...",
  "personnages": {
    "Fraise": "a female anthropomorphic strawberry, glossy bright red skin, ..."
  },
  "scenes": [
    {
      "lieu": "a cozy kitchen at night",
      "personnages": ["Fraise"],
      "action": "Fraise reads a message and gasps.",
      "camera": "slow push-in on her face",
      "dialogues": [
        {"personnage": "Fraise", "ton": "shocked", "texte": "Quoi ?! C'est pas possible !"}
      ],
      "duree": 8
    }
  ],
  "tiktok": { "description": "...", "hashtags": ["#fruitdrama", "#pourtoi"] },
  "musique": { "fichier": "", "volume": 0.12 },
  "sous_titres": { "police": "Arial", "taille": 82, "mots_par_ligne": 4 }
}
```

Quelques conseils :
- **Descriptions des personnages en anglais, très précises et toujours les mêmes** : couleur, texture, yeux, vêtements, accessoires. C'est ce qui garde les personnages reconnaissables d'une scène à l'autre.
- **Dialogues en français et courts.** Une scène dure 8 secondes : 1 ou 2 répliques au maximum, sinon l'IA coupe la parole.
- Les champs `lieu`, `action`, `camera` et `ton` s'écrivent en anglais, car l'IA les comprend mieux.
- Un personnage qui parle est ajouté automatiquement à la scène, même si tu as oublié de le mettre dans `"personnages"`.
- `"duree"` : 4, 6 ou 8 secondes avec Veo ; 5 ou 10 secondes avec Kling. Le script arrondit à la durée autorisée la plus proche.
- `"musique"` : place tes fichiers `.mp3` dans le dossier `music/`. Si `"fichier"` est vide, le script en prend un au hasard. Si le dossier est vide, la vidéo n'a pas de musique. Le `volume` va de `0.12` (discret) à `0.3` (fort).
- `"sous_titres"` : ajoute `"majuscules": true` pour écrire les sous-titres EN MAJUSCULES.

---

## 4. Modèles et prix (décembre 2026, à vérifier sur fal.ai)

| `--modele` | Prix | Vidéo de 40 s | Commentaire |
|---|---|---|---|
| `veo3.1-fast` *(par défaut)* | ~0,15 $/s | **~6 $** | le meilleur rapport qualité/prix ; bonnes voix françaises et lip-sync |
| `veo3.1` | ~0,40 $/s | ~16 $ | qualité maximale |
| `veo3.1-lite` | ~0,05 à 0,08 $/s | ~2 à 3 $ | le moins cher, idéal pour tester |
| `kling-2.6` | ~0,14 $/s | ~7 $ (5 × 10 s) | autre rendu ; clips de 5 ou 10 s |

Une scène relancée est payée une deuxième fois. Garde donc une marge d'environ 20 %.

---

## 5. Problèmes fréquents

| Message | Solution |
|---|---|
| `Clé API manquante` | le fichier `.env` n'existe pas ou la clé n'y est pas (voir l'étape 1d) |
| `Clé API refusée` | la clé est fausse, ou ton crédit fal.ai est épuisé |
| `ffmpeg n'est pas installé` | refais l'étape 1b, puis ferme et rouvre le terminal |
| `Requête refusée (422)` | le modèle refuse un paramètre ou le contenu du prompt. Lis le message, puis adoucis l'action (pas de violence, par exemple). |
| Les personnages changent d'apparence | rends leur description plus précise et plus distinctive |

⚠️ Sur TikTok, coche **« Contenu généré par IA »** au moment de publier. C'est obligatoire pour ce type de vidéo.
