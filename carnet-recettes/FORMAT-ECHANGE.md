# Format d'échange « Nos recettes » → « Nos courses »

Ce document décrit comment le carnet de recettes envoie des ingrédients dans la liste de courses partagée. Il fait foi pour toute évolution de l'une ou l'autre application (ou pour une troisième application qui voudrait écrire dans la liste).

**Version du format : 1** (décembre 2026)

---

## 1. Principe : une seule base, pas d'API

Les deux applications sont **indépendantes** (deux PWA, deux icônes, deux dossiers `docs/courses` et `docs/recettes`), mais elles utilisent :

- **le même projet Firebase** (même fichier `firebase-config.js`) ;
- **le même code de partage familial** (ex. `FRAISE-7K3P`), qui est la clé d'accès ;
- **la même base Firestore**, sous le même « dossier » familial.

« Envoyer dans la liste de courses », c'est donc simplement **écrire des documents** dans la collection lue par « Nos courses ». Il n'y a ni serveur intermédiaire ni API à maintenir, et la liste se met à jour en direct sur les deux téléphones, comme si l'article avait été tapé à la main. Hors ligne, l'envoi est gardé sur le téléphone et part au retour du réseau.

```
familles/{CODE}/
├── articles/{id}     ← liste de courses (« Nos courses » ; « Nos recettes » y ajoute des articles)
├── memoire/{clé}     ← prix, magasin et rayon connus par article (« Nos courses » ; lu par « Nos recettes »)
├── recettes/{id}     ← fiches recettes (« Nos recettes »)
└── photos/{id}       ← photo en grand de chaque recette (« Nos recettes »)
```

« Notre frigo » ajoute `inventaire`, `habitudes` et `historique`, lit les recettes et écrit aussi dans `articles` (ingrédients manquants, avec ces mêmes règles) : voir [`../notre-frigo/FORMAT-ECHANGE.md`](../notre-frigo/FORMAT-ECHANGE.md).

Règles de sécurité communes : [`firestore.rules`](firestore.rules). Elles exigent une connexion anonyme Firebase, un code d'au moins 6 caractères et l'une des collections autorisées (les quatre ci-dessus et les trois de « Notre frigo »).

---

## 2. Un article de la liste de courses

Document `familles/{CODE}/articles/{id}`. L'identifiant `{id}` est une chaîne aléatoire (horodatage en base 36 + 12 caractères aléatoires).

### Champs de base (lus et écrits par les deux applications)

| Champ | Type | Exemple | Rôle |
|---|---|---|---|
| `name` | texte | `"Farine"` | Nom affiché. Majuscule initiale. |
| `qty` | nombre ≥ 1 | `1` | Nombre d'unités **à prendre en magasin** (le « × 3 » de « Nos courses »). |
| `price` | nombre ou `null` | `1.2` | Prix unitaire en euros, `null` si inconnu. |
| `store` | texte | `"Lidl"` | Magasin, `""` si aucun. |
| `category` | texte | `"sec"` | Identifiant du rayon (voir § 3). |
| `checked` | booléen | `false` | `true` = déjà dans le caddie. |
| `createdAt`, `updatedAt` | nombre | `1765812345678` | Millisecondes depuis 1970 (`Date.now()`). |

### Champs ajoutés par « Nos recettes » (tous facultatifs)

| Champ | Type | Exemple | Rôle |
|---|---|---|---|
| `detail` | texte | `"250 g"` | Quantité lisible, affichée par « Nos courses » à côté du nom. Modifiable à la main (« Précision »). |
| `amount` | nombre ou `null` | `250` | Quantité **dans l'unité de base** (voir `unit`), pour pouvoir additionner. `null` = ne plus additionner (ex. « Précision » modifiée à la main). |
| `unit` | texte | `"g"` | Unité de `amount` : `"g"` (masses), `"ml"` (volumes), `""` (à compter : œufs, pommes…) ou une unité de recette (`"cs"`, `"cc"`, `"sachet"`, `"pincee"`, `"gousse"`…). |
| `recettes` | liste | `[{ "id": "exemple-crepes", "name": "Crêpes de mamie" }]` | Recettes à l'origine de l'article. Affiché « 🍳 Crêpes de mamie ». |
| `source` | texte | `"recettes"` | Application qui a créé l'article. |

« Nos courses » ignore les champs qu'elle ne connaît pas et les **conserve** lors de ses propres modifications (cocher, changer le prix…).

### Exemple complet

```json
{
  "name": "Farine",
  "qty": 1,
  "price": 1.2,
  "store": "Lidl",
  "category": "sec",
  "checked": false,
  "createdAt": 1765812345678,
  "updatedAt": 1765812345678,
  "detail": "500 g",
  "amount": 500,
  "unit": "g",
  "recettes": [
    { "id": "exemple-crepes", "name": "Crêpes de mamie" },
    { "id": "lw3k9x…", "name": "Gâteau au yaourt" }
  ],
  "source": "recettes"
}
```

### Comment la quantité est convertie

| Ingrédient (pour le nombre de personnes choisi) | `qty` | `detail` | `amount` / `unit` |
|---|---|---|---|
| `250 g de farine` | 1 | `250 g` | 250 / `g` |
| `1,5 kg de pommes de terre` | 1 | `1,5 kg` | 1500 / `g` |
| `50 cl de lait` | 1 | `50 cl` | 500 / `ml` |
| `3 œufs` | **3** | `""` | 3 / `""` |
| `4 ½ œufs` (recette ajustée) | **5** (arrondi au-dessus) | `4 ½` | 4.5 / `""` |
| `2 c. à soupe d'huile` | 1 | `2 c. à soupe` | 2 / `cs` |
| `Sel, poivre` (sans quantité) | 1 | `""` | `null` / `""` |

Les masses sont toujours stockées en grammes et les volumes en millilitres, puis réaffichés dans l'unité la plus naturelle (`1500 g` → `1,5 kg`, `500 ml` → `50 cl`). Si un même ingrédient apparaît deux fois dans une recette avec des unités impossibles à additionner (`50 g de beurre` + `1 noix de beurre`), on obtient un seul article avec `detail: "50 g + 1 noix"` et `amount: null`.

---

## 3. Rayons (`category`)

Identifiants **figés** (ils sont stockés dans la base). L'ordre est celui des rayons dans la liste.

| Identifiant | Libellé | Icône |
|---|---|---|
| `fruits` | Fruits et légumes | 🥕 |
| `frais` | Frais | 🧀 |
| `viandes` | Viandes et poissons | 🥩 |
| `sec` | Épicerie sèche | 🍝 |
| `boissons` | Boissons | 🧃 |
| `hygiene` | Hygiène et maison | 🧴 |
| `surgeles` | Surgelés | 🧊 |
| `autre` | Autre | 🛒 |

Le classement automatique (mots-clés) est dans `categories.js`, **fichier identique** dans `docs/courses/` et `docs/recettes/`. Le rayon d'un ingrédient est choisi dans cet ordre :

1. le rayon déjà connu de « Nos courses » pour ce produit (collection `memoire`, si vous l'avez déjà rangé à la main) ;
2. le rayon choisi dans la fiche recette ;
3. le classement automatique.

Le prix et le magasin connus dans `memoire` sont repris aussi, pour que le total estimé reste juste.

---

## 4. Règles anti-doublon

Deux articles sont « le même » si leurs noms sont identiques **sans accents, sans majuscules et au pluriel près** : `Œufs` = `oeuf`, `Tomates` = `tomate`. Seuls les articles **non cochés** comptent (un article déjà dans le caddie a été acheté pour autre chose).

Pour chaque ingrédient envoyé :

| Situation dans la liste | Ce qui se passe |
|---|---|
| Aucun article du même nom | **Nouvel article** (§ 2). |
| Article venant **déjà de cette recette** (`recettes` contient son `id`) | **Rien.** Renvoyer deux fois la même recette ne double pas les quantités. |
| Article venant d'**une autre recette**, même `unit`, `amount` connu | **Quantités additionnées** : `amount`, `detail` et `qty` sont mis à jour, la recette est ajoutée à `recettes`. Ex. 250 g (crêpes) + 250 g (gâteau) → `500 g`. |
| Article **tapé à la main** (pas de champ `recettes`), ou unités incompatibles, ou `amount: null` | **Rien.** L'article est laissé tel quel : quelqu'un l'a déjà prévu. |

Par ailleurs, les ingrédients qu'on a toujours à la maison (`eau`, `sel`, `poivre`, `sel et poivre`, `glaçons`…) sont **décochés par défaut** dans l'écran « Liste de courses » de la recette. On peut les recocher, et décocher tout ce qu'on a déjà.

Toutes les écritures d'un envoi partent **en un seul lot** (`writeBatch`) : soit tout arrive, soit rien. Le bouton « Annuler » du message de confirmation supprime les articles ajoutés et remet les quantités précédentes.

Le code de référence est `docs/recettes/courses-bridge.js` (fonctions `shoppingLines` et `planShopping`, sans accès réseau). Ses tests sont dans `carnet-recettes/tests/logique.test.mjs`.

---

## 5. Une fiche recette (pour information)

Document `familles/{CODE}/recettes/{id}` :

| Champ | Type | Exemple |
|---|---|---|
| `name` | texte | `"Crêpes de mamie"` |
| `category` | `entree` \| `plat` \| `dessert` \| `gouter` \| `autre` | `"gouter"` |
| `origin` | texte | `"Mamie"` |
| `servings` | nombre | `4` |
| `prepMin`, `cookMin`, `restMin` | nombre (minutes) | `10`, `20`, `60` |
| `difficulty` | 1 \| 2 \| 3 | `1` (Facile) |
| `ingredients` | liste de `{ qty, unit, name, note, cat }` | `{ "qty": 250, "unit": "g", "name": "Farine", "note": "", "cat": "sec" }` |
| `steps` | liste de `{ text, timer }` | `{ "text": "Laisser reposer 1 heure.", "timer": 60 }` (`timer` en minutes ou `null`) |
| `notes` | texte | astuces, souvenirs |
| `thumb` | texte (image JPEG en `data:`), ou `null` | vignette carrée ~240 px |
| `photoV` | nombre ou `null` | version de la photo en grand, stockée dans `photos/{id}` (`{ data, updatedAt }`, ≤ 700 Ko) |
| `favorite` | booléen | favori commun à la famille |
| `ratings` | `{ prénom: 1..5 }` | `{ "Julie": 5, "Marc": 4 }` |
| `history` | liste de `{ at, by, servings }` | dates où la recette a été cuisinée |
| `createdAt`, `updatedAt`, `createdBy` | nombre, nombre, texte | |

Les photos sont réduites sur le téléphone avant l'envoi et stockées dans Firestore (plan gratuit, sans Firebase Storage, qui demande une carte bancaire).

La sauvegarde (⚙️ → Exporter) produit un fichier JSON `{ "format": "nos-recettes", "version": 1, "exportedAt": "…", "recipes": [ { …fiche, "id": "…", "photo": "data:…" } ] }`, réimportable avec ⚙️ → Importer.
