# Format d'échange « Notre frigo » ↔ « Nos courses » ↔ « Nos recettes »

Ce document décrit les données de l'inventaire et la façon dont « Notre frigo » échange avec la liste de courses et le carnet de recettes. Il complète [`../carnet-recettes/FORMAT-ECHANGE.md`](../carnet-recettes/FORMAT-ECHANGE.md), qui fait foi pour le format d'un article de la liste de courses et d'une recette.

**Version du format : 1** (décembre 2026)

---

## 1. Principe : une seule base, pas d'API

Les trois applications sont indépendantes (trois PWA, trois icônes, `docs/courses`, `docs/recettes`, `docs/frigo`), mais partagent :

- **le même projet Firebase** : « Notre frigo » importe directement `../courses/firebase-config.js` ;
- **le même code familial** (ex. `FRAISE-7K3P`) ;
- **la même base Firestore**, sous le même dossier familial.

« Envoyer dans la liste de courses » ou « ranger au frigo », c'est **écrire des documents** dans les collections de l'autre application, en un seul lot (`writeBatch` : tout ou rien). Hors ligne, l'écriture est gardée sur le téléphone et part au retour du réseau.

```
familles/{CODE}/
├── articles/{id}      ← liste de courses (lue et écrite par les trois applications)
├── memoire/{clé}      ← prix, magasin, rayon connus (« Nos courses » ; lu par les deux autres)
├── recettes/{id}      ← fiches recettes (« Nos recettes » ; lues par « Notre frigo », qui ajoute à `history`)
├── photos/{id}        ← photos des recettes (« Nos recettes »)
├── inventaire/{id}    ← produits en stock (« Notre frigo » ; « Nos courses » y range les achats)
├── habitudes/{clé}    ← produits fréquents (« Notre frigo »)
└── historique/{id}    ← produits terminés / jetés / cuisinés, 60 jours (« Notre frigo »)
```

Règles de sécurité communes : [`firestore.rules`](firestore.rules) (identique dans `liste-courses/` et `carnet-recettes/`). Connexion anonyme obligatoire, code d'au moins 6 caractères, et l'une des sept collections ci-dessus.

Code de référence (sans accès réseau, testé dans `tests/logique.test.mjs`) :

- `docs/frigo/produits.js` : catégories, emplacements, unités, dates, habitudes, `articleToStock` (courses → inventaire) et `planSend` (inventaire → courses) ;
- `docs/frigo/cuisine.js` : comparaison recettes / stock, `planMissing` (ingrédients manquants → courses) et `planCook` (« J'ai cuisiné »).

---

## 2. Un produit de l'inventaire

Document `familles/{CODE}/inventaire/{id}` (identifiant aléatoire, même fabrication que les articles).

| Champ | Type | Exemple | Rôle |
|---|---|---|---|
| `name` | texte | `"Yaourts nature"` | Nom affiché, majuscule initiale. |
| `qty` | nombre > 0 | `8` | Quantité restante (arrondie au millième). |
| `unit` | `piece` \| `g` \| `kg` \| `ml` \| `l` \| `paquet` | `"piece"` | Unité de `qty`. |
| `location` | `frigo` \| `congel` \| `placard` | `"frigo"` | Emplacement. |
| `category` | voir § 3 | `"laitiers"` | Catégorie d'aliment. |
| `expiry` | texte `AAAA-MM-JJ` ou `null` | `"2026-12-29"` | Date de péremption (jour local, sans heure). |
| `photo` | texte (`data:image/jpeg;base64,…`) ou `null` | | Photo réduite à 360 px (~20 Ko). |
| `source` | `frigo` \| `courses` | `"courses"` | Application qui a créé le produit. |
| `articleId` | texte ou absent | `"lw3k9x…"` | Article de « Nos courses » d'origine (si `source: "courses"`). |
| `createdAt`, `updatedAt` | nombre | `1765812345678` | Millisecondes depuis 1970. |

**Codes couleur** (calculés, non stockés) : jours restants `d` = `expiry` − aujourd'hui. `d ≤ 0` rouge (périmé ou aujourd'hui), `1 ≤ d ≤ 3` orange, `d > 3` vert, pas de date : gris.

Un ajout manuel identique à un produit existant (même nom au pluriel près, même emplacement, même unité, même date) **additionne** les quantités au lieu de créer une deuxième ligne.

## 3. Catégories d'aliments (`category`) et correspondance avec les rayons

| Identifiant | Libellé | Emplacement proposé | Rayon « Nos courses » de repli |
|---|---|---|---|
| `viandes` | 🥩 Viandes et poissons | frigo | `viandes` |
| `laitiers` | 🧀 Produits laitiers et œufs | frigo | `frais` |
| `legumes` | 🥕 Fruits et légumes | frigo (placard pour pommes de terre, oignons, ail, bananes, courges…) | `fruits` |
| `plats` | 🍱 Restes et plats préparés | frigo | `frais` |
| `surgeles` | 🧊 Surgelés | congel | `surgeles` |
| `conserves` | 🥫 Conserves | placard | `sec` |
| `feculents` | 🍝 Pâtes, riz et céréales | placard (frigo si « frais ») | `sec` |
| `epicerie` | 🧂 Épicerie et condiments | placard | `sec` |
| `pain` | 🥖 Pain et biscuits | placard | `sec` |
| `boissons` | 🧃 Boissons | placard | `boissons` |
| `autre` | 📦 Autre | placard | `autre` |

Un nom contenant « surgelé » ou « congelé » va toujours au congélateur.

## 4. Habitudes (produits fréquents)

Document `familles/{CODE}/habitudes/{clé}`, où `{clé}` est la même clé que la mémoire de « Nos courses » (nom sans accents ni majuscules, espaces → tirets : `yaourts-nature`).

| Champ | Exemple | Rôle |
|---|---|---|
| `name`, `category`, `location`, `unit`, `qty` | | Valeurs de la dernière saisie, reprises au prochain ajout. |
| `shelfDays` | `14` | Durée de conservation habituelle (jours entre l'ajout et la date de péremption), proposée en bouton « ⭐ +14 j ». |
| `count`, `lastUsed` | `5`, `1765812345678` | Nombre d'ajouts, pour classer les produits fréquents. |

## 5. Historique (produits sortis de l'inventaire)

Document `familles/{CODE}/historique/{id}` : copie du produit (`name`, `qty`, `unit`, `location`, `category`, `expiry`) au moment de la sortie, plus :

| Champ | Valeurs | Rôle |
|---|---|---|
| `reason` | `fini` \| `jete` \| `cuisine` | « ✓ Fini », « 🗑️ Jeté », ou épuisé par « J'ai cuisiné ». |
| `at` | nombre | Date de sortie (ms). |
| `stockId` | texte | Identifiant du produit, réutilisé par « ↩︎ Remettre dans l'inventaire ». |

Les entrées de plus de 60 jours sont effacées par l'application à l'ouverture.

---

## 6. Inventaire → « Nos courses »

### Un produit envoyé (bouton 🛒, « Terminé », envoi groupé)

Nouvel article `familles/{CODE}/articles/{id}`, au format de « Nos courses » :

```json
{
  "name": "Lait",
  "qty": 1,
  "price": 1.15,
  "store": "Lidl",
  "category": "frais",
  "checked": false,
  "createdAt": 1765812345678,
  "updatedAt": 1765812345678,
  "detail": "",
  "source": "frigo"
}
```

- `qty` vaut 1 (une unité à racheter) ; on peut la changer dans « Nos courses ».
- `price`, `store` et le rayon viennent de la mémoire de « Nos courses » (`memoire/{clé}`) si le produit y est connu ; sinon le rayon vient du classement automatique de `docs/courses/categories.js`, et à défaut de la correspondance du § 3.
- **Anti-doublon** : si un article **non coché** du même nom (sans accents, sans majuscules, au pluriel près : `Œufs` = `oeuf`) est déjà dans la liste, rien n'est ajouté (« déjà dans la liste de courses ✓ »). Dans un envoi groupé, un même nom n'est envoyé qu'une fois.
- Le message de confirmation propose **Annuler** (supprime les articles ajoutés).

### Les ingrédients manquants d'une recette

« Notre frigo » réutilise le calcul de « Nos recettes » (`docs/recettes/courses-bridge.js`, fonction `planShopping`) sur une recette réduite aux ingrédients **manquants** (ou à la **part manquante** : 250 g demandés, 100 g en stock → 150 g). Les articles ont donc exactement le format décrit au § 2 de `carnet-recettes/FORMAT-ECHANGE.md` (`detail`, `amount`, `unit`, `recettes: [{ id, name }]`), avec `source: "frigo"`, et les mêmes règles anti-doublon (§ 4 de ce document) : renvoyer la même recette ne double rien ; une autre recette additionne les quantités compatibles ; un article tapé à la main n'est jamais modifié. **Annuler** supprime les ajouts et remet les quantités d'avant.

---

## 7. « Nos courses » → inventaire

### Champ ajouté à un article : `frigo`

| Valeur | Sens |
|---|---|
| absent | Pas encore rangé. |
| identifiant d'un produit | Rangé dans l'inventaire (affiché « 🧊 rangé » dans « Nos courses »). |
| `"ignore"` | L'utilisateur a choisi de ne pas le ranger (« Ne pas ranger ces articles »). |

« Nos courses » conserve ce champ lors de ses propres modifications, comme les autres champs qu'elle ne connaît pas.

### Ranger un article acheté

Deux chemins, même résultat (un lot unique : création du produit **et** `frigo` posé sur l'article) :

1. **Dans « Nos courses »** : en cochant un article, le message « ✓ Lait — 🧊 Ranger au frigo » apparaît 6 secondes ; ou « Vider les articles cochés » → « 🧊 Ranger dans « Notre frigo » puis vider ». « Nos courses » charge `../frigo/produits.js` (fonction `articleToStock`) au moment du rangement. Réglage pour désactiver : ⚙️ → « Quand je coche un article, proposer de le ranger » (`localStorage` `courses.proposerFrigo` = `"0"`).
2. **Dans « Notre frigo »** : les articles `checked: true` sans champ `frigo` apparaissent dans le bandeau « 🛍️ N articles cochés » ; l'écran « Ranger les courses » permet de choisir l'emplacement de chacun. Ce chemin utilise aussi les **habitudes** (§ 4).

### Conversion article → produit (`articleToStock`)

| Article de « Nos courses » | Produit de l'inventaire |
|---|---|
| `amount: 500, unit: "g"` (envoyé par une recette) | `qty: 500, unit: "g"` (`1500 g` → `1,5 kg`) |
| `amount: 750, unit: "ml"` | `qty: 750, unit: "ml"` (`1500 ml` → `1,5 L`) |
| `qty: 6` (sans unité) | `qty: 6, unit: "piece"` (ou `"paquet"` pour l'épicerie, les féculents et les surgelés, ou l'unité habituelle) |

Catégorie et emplacement : habitudes du produit si elles existent, sinon devinés (§ 3). `expiry: null` (la date s'ajoute ensuite dans « Notre frigo », où le produit est marqué « 🛒 des courses » pendant 3 jours). `source: "courses"`, `articleId` = identifiant de l'article.

Si les règles Firebase ne connaissent pas encore `inventaire`, « Nos courses » affiche « Accès refusé : publie les nouvelles règles Firebase (voir guide de « Notre frigo ») » et ne touche pas à l'article.

---

## 8. « Nos recettes » → inventaire

### Reconnaître un ingrédient dans le stock

Comparaison des noms (sans accents, sans majuscules, au pluriel près), du plus sûr au moins sûr :

1. **Même nom** : `Œufs` = `oeuf`.
2. **Nom complété** : `Lait` ↔ `Lait demi-écrémé`, `Farine` ↔ `Farine de blé`, `Crème fraîche` ↔ `Crème fraîche épaisse`. Sauf produits différents qui commencent pareil (`Pommes` ≠ `Pommes de terre`, `Lait` ≠ `Lait de coco`, `Pain` ≠ `Pain de mie`) et mots trop vagues seuls (`Pâte`, `Crème`, `Sauce`, `Sucre`, `Jus`…).
3. **À défaut**, même nom principal suivi d'un adjectif : `Beurre doux` ≈ `Beurre demi-sel`.

Plusieurs produits peuvent correspondre (deux bouteilles de lait) : leurs quantités s'additionnent, et **celui qui périme le plus tôt est utilisé en premier**.

### Quantités

Les quantités de la recette (au nombre de personnes choisi) sont converties avec `docs/recettes/ingredients.js` : masses en grammes, volumes en millilitres, nombres à l'unité. Les unités de recette « contenants » (`sachet`, `boîte`, `pot`, `brique`, `paquet`, `rouleau`, `cube`) se comparent aux pièces et paquets du stock. Quand les unités ne se comparent pas (« 2 c. à soupe » de sucre contre « 1 paquet »), l'ingrédient est compté **en stock, quantité à vérifier**.

Statut d'un ingrédient : `ok`, `partiel` (pas assez), `manque`, ou `maison` (sel, poivre, eau… : toujours considérés comme disponibles).

Classement des recettes : d'abord le moins d'ingrédients manquants ou insuffisants, puis la proportion en stock, puis le nombre de produits à finir dans les 3 jours.

### « J'ai cuisiné cette recette »

Pour chaque produit utilisé, la quantité à retirer est proposée dans l'**unité du produit** (250 g de farine sur un paquet de 1 kg → `0,25 kg`) ; à 0 si les unités ne se comparent pas. Après confirmation (quantités modifiables), un seul lot :

- `inventaire` : `qty` diminuée, ou produit supprimé s'il tombe à 0 (avec une entrée `historique` `reason: "cuisine"`) ;
- `recettes/{id}` : ajout à `history` de `{ at, by, servings }` (même format que le bouton « ✅ On l'a cuisinée » de « Nos recettes » ; `by` = prénom enregistré dans « Nos recettes » sur ce téléphone), si la case est cochée.

**Annuler** remet les quantités, les produits et l'historique de la recette comme avant.
