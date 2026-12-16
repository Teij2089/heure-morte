# Aurum et « Bébé au quotidien »

Aurum écrit dans la même base que l'application (projet Firebase `liste-courses-867a9`, collection `familles/<CODE>/bebe`). Tout ce qu'il ajoute s'affiche **tout de suite** sur les deux téléphones, avec la petite étiquette **« Aurum »**.

Prérequis : les règles `bebe/firestore.rules` doivent être publiées dans Firebase (sinon Aurum reçoit « Accès refusé »).

Il y a trois façons de faire. La **première** est la plus simple et la plus fiable.

---

## 1. L'outil tout prêt : `aurum/bebe-aurum.mjs`

Un seul fichier, aucune installation : il faut seulement **Node.js 18 ou plus récent** sur la machine d'Aurum.

```bash
export BEBE_CODE=VOTRE-CODE      # le code familial, celui des téléphones
node bebe-aurum.mjs bibi 150
```

Chaque commande répond par une ligne JSON avec `"ok"` et `"message"`, une phrase prête à être dite à voix haute.

| Phrase dite à Aurum | Commande |
|---|---|
| « note un bibi de 150 ml maintenant » | `bibi 150` |
| « note un bibi de 120 ml à 3 h » | `bibi 120 --heure 3:00` |
| « note un caca à 19 h 30 » | `caca --heure 19:30` |
| « note un pipi » / « une couche caca et pipi » | `pipi` / `couche` |
| « Lou dort » / « Lou est réveillée » | `dort --enfant Lou` / `reveil --enfant Lou` |
| « température 38,2 » | `temperature 38.2` |
| « note la vitamine D, une goutte » | `medicament Vitamine D --dose "1 goutte"` |
| « elle pèse 4,3 kg » / « elle mesure 56 cm » | `poids 4.3` / `taille 56` |
| « rendez-vous pédiatre le 12 janvier à 10 h 30 » | `rdv Visite pédiatre --date 2027-01-12 --heure 10:30` |
| « c'est quand le prochain bibi ? » | `prochain-bibi` |
| « on en est où aujourd'hui ? » | `resume` |

Options communes :
- `--enfant Prénom` : pour quel enfant (sinon le premier de la liste).
- `--heure` : `19:30`, `19h30`, `7h`, `il y a 20 min`, ou une date complète. Sans `--heure`, c'est **maintenant**. Une heure dans le futur est comprise comme **hier** (« 23 h 30 » dit à 1 h du matin).
- `--notes "texte"` : une note libre.
- `--code CODE` : à la place de la variable `BEBE_CODE`.

L'outil se connecte de façon anonyme, comme les téléphones, et garde sa session dans `~/.config/bebe-aurum/session.json` (pour ne pas recréer une connexion à chaque fois).

### Prévenir Anthony avant le prochain bibi

`prochain-bibi` répond par exemple :

```json
{"ok":true,"enfant":"Bébé","intervalleH":3,"dernierBibiAt":"2026-12-16T18:32:53.985Z","dernierBibiMl":150,
 "prochainBibiAt":"2026-12-16T21:32:53.985Z","minutesRestantes":42,"enRetard":false,"dort":false,
 "message":"Dernier bibi de Bébé à 19 h 32 (150 ml). Prochain vers 22 h 32, dans 42 min."}
```

L'intervalle (3 h par défaut) se règle dans l'application : Réglages → l'enfant → « Un bibi toutes les ».
Idée : Aurum lance `prochain-bibi` toutes les 15 minutes et prévient Anthony quand `minutesRestantes` passe sous 15 (ou quand `enRetard` devient `true`), sauf si `dort` est `true`.

---

## 2. Directement par l'API Firebase (pour un autre langage)

1. **Connexion anonyme** (une fois, puis rafraîchir avec le `refreshToken`) :
   `POST https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=AIzaSyCrqLB6FhRK38giwd6cuojrqZ_-dNsmnOM`
   corps `{"returnSecureToken":true}` → `idToken` (valable 1 h) et `refreshToken`.
   Rafraîchir : `POST https://securetoken.googleapis.com/v1/token?key=…` avec `grant_type=refresh_token&refresh_token=…`.
2. **Ajouter** : `POST https://firestore.googleapis.com/v1/projects/liste-courses-867a9/databases/(default)/documents/familles/<CODE>/bebe`
   avec l'en-tête `Authorization: Bearer <idToken>` et par exemple :

```json
{ "fields": {
  "type":   { "stringValue": "bibi" },
  "at":     { "integerValue": "1797445973985" },
  "ml":     { "integerValue": "150" },
  "enfant": { "stringValue": "Lou" },
  "source": { "stringValue": "Aurum" }
} }
```

Format des documents (les heures sont des **millisecondes depuis 1970** ; un texte ISO ou un horodatage Firestore sont aussi acceptés par l'application) :

| type | champs |
|---|---|
| `bibi` | `at`, `ml`, `reste`, `lait` (`infantile`/`maternel`), `qui`, `notes` |
| `couche` | `at`, `kind` (`caca`/`pipi`/`les2`), `couleur` (`jaune`/`vert`/`marron`), `consistance` (`liquide`/`mou`/`dur`), `notes` |
| `sommeil` | `debut`, `fin` (`null` = dort encore), `kind` (`sieste`/`nuit`), `notes` |
| `temperature` | `at`, `valeur` (°C) |
| `medicament` | `at`, `nom`, `dose` |
| `mesure` | `at`, `poids` (kg), `taille` (cm) |
| `rdv` | `at`, `kind` (`pediatre`/`vaccin`/`autre`), `titre`, `lieu`, `rappelH` (heures avant), `fait`, `compteRendu` |

Tous ont `enfant` (identifiant **ou prénom** ; absent = premier enfant) et `source` (`Anthony`, `Léa` ou `Aurum`).

3. **Lire le prochain bibi** : l'application tient à jour un document `etat-<enfant>` par enfant
   (`prenom`, `dernierBibiAt`, `dernierBibiMl`, `prochainBibiAt`, `intervalleH`, `dort`, `dortDepuis`, `dernierCacaAt`).
   Il est recalculé quand un téléphone a l'application ouverte. Pour un calcul toujours juste, faire comme l'outil :
   requête `runQuery` sur `at >= (maintenant − 48 h)`, garder les `type == "bibi"`, prendre le plus récent et ajouter `intervalleH` de l'enfant.

---

## 3. Par un lien (si Aurum peut ouvrir une adresse sur le téléphone)

```
https://teij2089.github.io/heure-morte/bebe/?ajout=bibi&ml=150&par=Aurum
https://teij2089.github.io/heure-morte/bebe/?ajout=caca&heure=19:30&par=Aurum
https://teij2089.github.io/heure-morte/bebe/?ajout=dort&enfant=Lou&par=Aurum
```

`ajout` = `bibi`, `caca`, `pipi`, `couche`, `dort`, `reveil`, `temperature` (`valeur=`), `medicament` (`nom=`, `dose=`), `poids`/`taille`, `rdv` (`heure=` date complète, `titre=`, `kind=`).
L'application s'ouvre, enregistre, puis nettoie l'adresse : recharger la page n'ajoute pas deux fois. Ajouter `&id=quelquechose-d-unique` évite aussi les doublons si le même lien est ouvert deux fois.
Le téléphone doit déjà connaître le code familial (application ouverte une fois).
