# TOUGE 73 — Fiches de design (personnages et voitures)

> Référence visuelle unique pour illustrer l'épisode 1 « Le Brouillard du Granier » et les suivants.
> Règle d'or : **si un détail n'est pas dans ces fiches, on ne l'invente pas en cours de route.** On l'ajoute ici d'abord, puis on le dessine.

---

## Sommaire

1. [Style général](#1-style-général)
2. [Palette de référence](#2-palette-de-référence)
3. [Ce qu'il faut éviter](#3-ce-quil-faut-éviter)
4. [Personnages](#4-personnages) : [Anthony](#41-anthony--le-héros) · [Léa](#42-léa) · [Jojo](#43-jojo-johan) · [Victor](#44-victor-sarrazin--le-corbeau) · [Fred](#45-fred) · [Gégé](#46-gégé)
5. [Voitures](#5-voitures) : [WRX](#51-subaru-wrx--la-star) · [350Z](#52-nissan-350z) · [RX-8](#53-mazda-rx-8) · [E61](#54-bmw-e61-diesel--la-familiale) · [Alpine](#55-alpine-a110-s-de-victor) · [W124](#56-mercedes-w124-break-de-fred)
6. [Décors et panneaux](#6-décors-et-panneaux)
7. [Comment utiliser les prompts](#7-comment-utiliser-les-prompts)

---

## 1. Style général

- **Genre** : manga shonen moderne, orienté mécanique. Personnages expressifs mais réalistes (proportions adultes, environ 7,5 têtes de haut), pas de style chibi sauf dans les petites cases d'humour (au maximum une par planche).
- **Encrage** : trait net et assuré, épaisseur variable. Trait épais pour les silhouettes et les carrosseries, trait fin pour les détails de visage et les reflets. Les voitures sont dessinées avec rigueur (perspective juste, proportions réelles), les personnages avec plus de souplesse.
- **Trames** : trames de points pour les ombres, trames dégradées pour le brouillard. Les lignes de vitesse sont **horizontales et sobres** : on montre le mouvement, pas la vitesse folle.
- **Lumière** : la nuit est le décor principal. Les sources de lumière (phares, lampadaire, gyrophares, hotte de cuisine) structurent chaque case. Contre-jours et halos très présents.
- **Brouillard** : il « mange » les bords des cases de nuit. Contours flous, dégradé du gris clair au noir. Les faisceaux de phares sont visibles comme des cônes dans la brume.
- **Couleur** : l'épisode est pensé en noir et blanc avec trames (format manga). La palette ci-dessous sert pour la couverture, les pages couleur et pour garder des valeurs de gris cohérentes en N&B.

### Prompt de style commun (à coller à la fin de chaque prompt)

```text
modern shonen manga style, clean confident inkwork, variable line weight, screentone shading, cinematic night lighting, mountain pass in the French Alps (Savoie), thick fog, hairpin bends, headlight beams visible in the mist, realistic car proportions, high detail, consistent character design
```

### Prompt négatif commun (si l'outil le permet)

```text
chibi, super-deformed, western cartoon, 3D render, photorealistic photo, blurry face, extra fingers, deformed hands, wrong car proportions, japanese road signs, japanese text, kanji, right-hand drive, US license plates, logos, watermark, text artifacts, street racing crash, crowd of spectators on open road
```

---

## 2. Palette de référence

| Nom | Hex | Usage |
|---|---|---|
| Bleu nuit du col | `#0E1A2B` | Ciel et fonds de nuit |
| Gris brouillard | `#9AA5B1` | Brume, halos |
| Gris brume clair | `#D5DBE1` | Brouillard éclairé par les phares |
| Noir encre | `#111111` | Encrage, Alpine |
| Bleu WRX | `#1F4FA0` | Carrosserie de la WRX (couleur héroïque, la plus saturée de l'épisode) |
| Or des jantes | `#C9A23B` | Jantes de la WRX |
| Blanc phares halogène | `#FFF4D6` | Phares de la WRX (blanc chaud) |
| Blanc LED froid | `#E8F3FF` | Phares de l'Alpine (blanc bleuté, agressif) |
| Rouge feux arrière | `#D2202F` | Tous les feux arrière |
| Orange gyrophare | `#F28C1B` | Chasse-neige de Gégé, lampadaires de ville |
| Jaune cuisine | `#F4C76B` | Intérieur de l'appartement de Léa et Anthony |
| Vert sapin | `#1F3B2D` | Forêt de Chartreuse |
| Gris calcaire | `#BFB8AA` | Falaise du Granier |

**Règle** : dans une case de nuit, une seule couleur vive domine (le bleu de la WRX, le rouge des feux ou l'orange du gyrophare), jamais les trois en même temps à pleine intensité.

---

## 3. Ce qu'il faut éviter

- **Changer un détail signature d'une case à l'autre** : les jantes dorées de la WRX, le bonnet d'Anthony la nuit, la clé de 13 de Jojo, les cheveux attachés de Victor, la moustache de Gégé.
- **Mettre la voiture d'Anthony hors de sa voie** sur route ouverte. Il ne mord jamais la ligne du milieu. Seule l'Alpine dépasse la ligne continue (planche 10).
- **Les dérapages spectaculaires d'Anthony** : pas de fumée aux pneus, pas de contre-braquage sur route ouverte. Sa légende, c'est la propreté. La seule fumée de pneus de l'épisode est le freinage d'urgence de l'Alpine (planche 11).
- **Les compteurs lisibles** : ne jamais montrer de vitesse chiffrée au compteur.
- **Le décor japonais** : panneaux japonais, conduite à droite côté passager, poteaux électriques japonais, distributeurs de boissons. Ici : panneaux français, glissières en bois ou métal, bornes kilométriques blanches à tête rouge.
- **Mélanger les voitures** : la W124 est **celle de Fred**, elle n'est jamais garée chez Anthony ni conduite par lui.
- **Ressembler à un manga existant** : pas de reprise de personnages, de voitures ou de cases connues. Pas de livrée de boutique de tofu, pas de copie de cadrages célèbres.
- **Les vrais logos de marque en gros plan** sur les calandres : les dessiner simplifiés, suggérés.
- **Les plaques réelles** : plaques françaises de format SIV avec des combinaisons inventées (voir chaque fiche voiture).

---

## 4. Personnages

> Hauteurs données pour garder les proportions entre personnages quand ils sont côte à côte.
> Ordre de taille : Victor (1,86 m) > Fred (1,84 m) > Anthony (1,78 m) > Gégé (1,72 m) > Jojo (1,70 m) > Léa (1,65 m).

### 4.1 Anthony — le héros

**Description stable**
- **Âge apparent** : 32 ans.
- **Taille / corpulence** : 1,78 m, mince et sec, épaules légèrement larges, avant-bras marqués (mains de quelqu'un qui bricole).
- **Visage** : ovale avec mâchoire nette, sourcils droits et épais, yeux marron foncé en amande, regard calme qui porte loin. Nez droit. Barbe de trois jours courte et régulière.
- **Coiffure** : cheveux châtain foncé, courts sur les côtés, un peu plus longs et décoiffés sur le dessus, une mèche qui tombe sur le front côté droit.
- **Signes distinctifs** : petite cicatrice horizontale sous le sourcil gauche (souvenir de vélo d'enfance). Montre bon marché noire en plastique au poignet gauche. Gants de conduite en cuir marron usés, le bout de l'index droit troué.

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Jour (garage, ville) | Sweat à capuche gris chiné, jean brut, baskets blanches un peu sales | Gris `#7D8288`, indigo `#2B3A55`, blanc cassé `#EDEBE6` |
| Nuit au col | Même sweat gris + doudoune sans manches noire mate, bonnet bleu marine à revers, gants de conduite marron | Noir `#1A1A1A`, bleu marine `#1C2A44`, cuir `#6B4A2F` |
| À la maison | T-shirt gris foncé à manches longues, pantalon de jogging noir, chaussettes dépareillées (détail d'humour récurrent) | Anthracite `#3A3D42`, noir |

**Expressions clés**
- **Neutre** : bouche fermée droite, paupières légèrement baissées, air presque endormi.
- **Concentré au volant** : regard fixe vers le lointain, pupilles petites, sourcils à peine froncés, aucune tension dans la bouche. C'est un calme total, jamais de rictus.
- **Surpris** : sourcils qui montent, yeux un peu plus ouverts, bouche entrouverte. Toujours retenu : il ne crie pas.
- **Sourire complice** : sourire en coin à gauche, un œil légèrement plissé. Réservé à Léa et Jojo.
- **Énervé** : mâchoire serrée, regard froid de côté, sourcils froncés en V léger. Reste mesuré (planche 13 face à Victor).

**Postures types**
- **Au volant** : dos plaqué au siège, bras légèrement fléchis, mains à « 9 h 15 », pouce posé sur la branche du volant. Tête droite, épaules relâchées.
- **Debout, bras croisés** : appuyé d'une épaule contre un mur ou une portière, chevilles croisées, poids sur une jambe.
- **En train de bricoler** : accroupi près d'une roue, avant-bras sur le genou, lampe torche entre les dents.
- **Rituel** : main droite qui tapote deux fois le haut du volant avant de démarrer.

**Prompt d'illustration**

```text
Anthony, 32-year-old French man, 178 cm, lean wiry build, slightly broad shoulders, oval face with a clean jawline, thick straight eyebrows, dark brown almond-shaped eyes with a calm far-reaching gaze, short neat three-day stubble, dark chestnut hair short on the sides and messy on top with a lock falling over the right side of his forehead, small horizontal scar under the left eyebrow, cheap black plastic watch on left wrist, wearing a heather grey hoodie under a matte black sleeveless puffer vest, navy blue cuffed beanie, worn brown leather driving gloves with a hole at the right index fingertip, dark raw denim jeans
```

**Variante « au volant, nuit »**

```text
Anthony driving at night, seated in a car interior, back against the seat, hands at nine and three on the steering wheel, relaxed shoulders, calm focused gaze looking far ahead, orange dashboard glow on his face, fog outside the windshield
```

---

### 4.2 Léa

**Description stable**
- **Âge apparent** : 31 ans.
- **Taille / corpulence** : 1,65 m, silhouette moyenne, posture droite et détendue.
- **Visage** : visage en cœur, pommettes hautes, yeux noisette légèrement en amande, sourcils fins et expressifs (c'est son arme principale : un sourcil levé dit tout). Quelques taches de rousseur sur le nez.
- **Coiffure** : cheveux châtain clair ondulés, mi-longs (aux épaules), souvent attachés en chignon lâche avec une pince à cheveux vert sauge.
- **Signes distinctifs** : alliance fine dorée, petites boucles d'oreilles anneaux dorés. Grosses chaussettes en laine à la maison.

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Jour | Manteau long camel, pull col roulé crème, jean clair, bottines marron | Camel `#B98B5A`, crème `#F1E8D8`, bleu clair `#9DB3CC` |
| Nuit (rare, si elle sort) | Parka kaki à capuche bordée de fausse fourrure, bonnet crème | Kaki `#5E6B4A`, crème |
| À la maison | Pyjama polaire bleu ciel à petites étoiles, plaid gris à carreaux sur les épaules, grosses chaussettes en laine | Bleu ciel `#A9C6E0`, gris `#8E949A` |

**Expressions clés**
- **Neutre** : léger sourire de repos, regard attentif.
- **Concentrée** : lèvres pincées sur le côté, regard qui jauge (quand elle inspecte la tisane).
- **Surprise** : sourcils hauts, tête légèrement reculée.
- **Sourire complice** : sourire en coin, un sourcil levé. C'est son expression signature.
- **Énervée** : bras croisés, sourcils bas, sourire figé et poli. Elle ne crie jamais, elle laisse un silence.

**Postures types**
- **Debout, bras croisés** : appuyée au chambranle de la porte, une épaule contre le bois, tasse dans une main.
- **Assise** : jambes repliées sur une chaise de cuisine, plaid sur les épaules.
- **Geste signature** : elle ajuste le col de la doudoune d'Anthony des deux mains.

**Prompt d'illustration**

```text
Léa, 31-year-old French woman, 165 cm, average build, upright relaxed posture, heart-shaped face, high cheekbones, hazel almond-shaped eyes, thin expressive eyebrows (one often raised), light freckles across the nose, light chestnut wavy shoulder-length hair tied in a loose bun with a sage green hair clip, thin gold wedding ring, small gold hoop earrings, wearing a light blue fleece pajama with small star pattern and a grey checkered blanket over her shoulders, thick wool socks, warm yellow kitchen light, wry knowing smile
```

---

### 4.3 Jojo (Johan)

**Description stable**
- **Âge apparent** : 33 ans.
- **Taille / corpulence** : 1,70 m, trapu, ventre rond, bras épais.
- **Visage** : visage rond, joues pleines, nez un peu épaté, petits yeux rieurs, sourcils broussailleux. Barbe noire fournie mais courte et arrondie.
- **Coiffure** : cheveux noirs très courts, presque rasés, avec une calvitie naissante sur le dessus. Souvent une casquette retournée.
- **Signes distinctifs** : **clé plate de 13 toujours dans la poche poitrine** de sa combinaison. Traces de cambouis sur les mains et une sur la joue droite (elle change de place, c'est un gag récurrent). Lampe frontale autour du cou.

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Jour (garage) | Combinaison de travail bleu roi aux manches nouées à la taille, T-shirt noir dessous, chaussures de sécurité | Bleu roi `#2A4DB0`, noir |
| Nuit | Sweat noir « GARAGE JOJO » en lettres blanches, bonnet orange fluo | Noir, blanc, orange `#F27B1A` |
| Chez lui / repos | Polo rouge délavé, pantacourt cargo, claquettes avec chaussettes | Rouge `#B5382F`, kaki |

**Expressions clés**
- **Neutre** : bouche entrouverte, comme s'il allait dire quelque chose (il va toujours dire quelque chose).
- **Concentré** : langue sur le coin de la bouche, un œil fermé, l'oreille tendue vers un moteur.
- **Surpris** : yeux ronds, bouche en « O », casquette qui saute (version légèrement comique autorisée).
- **Sourire complice** : grand sourire plein de dents, pouce levé.
- **Énervé** : joues gonflées, clé de 13 pointée vers la personne.

**Postures types**
- **En train de bricoler** : allongé sur une planche à roulettes sous la voiture, seule la moitié du corps visible. Ou penché dans un compartiment moteur, une jambe en l'air.
- **Debout, bras croisés** : bras croisés sur le ventre, appuyé contre l'établi.
- **Geste signature** : il parle à la RX-8 en lui tapotant le capot.

**Prompt d'illustration**

```text
Jojo, 33-year-old French mechanic, 170 cm, stocky with a round belly and thick arms, round face with full cheeks, slightly flat nose, small cheerful eyes, bushy eyebrows, short full rounded black beard, black buzz-cut hair with a receding hairline, backwards cap, a grease smudge on his right cheek, a 13 mm open-end wrench always in his chest pocket, headlamp around his neck, wearing royal blue work coveralls with the sleeves tied around his waist over a black t-shirt, safety shoes, inside a small corrugated metal garage
```

---

### 4.4 Victor Sarrazin — « le Corbeau »

**Description stable**
- **Âge apparent** : 30 ans.
- **Taille / corpulence** : 1,86 m, grand et élancé, épaules droites, posture très droite.
- **Visage** : visage long et anguleux, pommettes marquées, menton fin, yeux gris pâle étroits, paupières lourdes, sourcils fins et arqués. Peau pâle. Rasé de près.
- **Coiffure** : cheveux noirs mi-longs, raides, **toujours attachés en queue de cheval basse**, deux mèches qui encadrent le visage.
- **Signes distinctifs** : gants en cuir noir fins (il ne les enlève jamais dehors). Petite boucle d'oreille noire à l'oreille gauche. Une plume noire brodée sur le col de son manteau (discrète, visible seulement en gros plan).

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Jour | Col roulé noir, pantalon droit anthracite, bottines en cuir noir | Noir, anthracite `#2F3136` |
| Nuit au col | Manteau long noir en laine (aux genoux), col roulé noir, gants en cuir noir | Noir `#111111`, reflets gris bleuté |
| Au volant | Manteau enlevé, veste softshell noire ajustée, gants de conduite noirs | Noir mat |

**Expressions clés**
- **Neutre** : visage fermé, demi-sourire froid, regard de haut.
- **Concentré au volant** : mâchoire serrée, sourire fin, yeux plissés (contraste avec le calme d'Anthony : Victor est tendu).
- **Surpris** : yeux grands ouverts, pupilles minuscules, sueur froide (planche 11). C'est la seule fois de l'épisode où il perd son masque.
- **Sourire complice** : n'existe pas encore. Il a au mieux un sourire moins arrogant (planche 14).
- **Énervé** : visage immobile, seule une veine sur la tempe et des gants qui se serrent.

**Postures types**
- **Au volant** : penché légèrement en avant, bras plus fléchis qu'Anthony, prise du volant serrée.
- **Debout, bras croisés** : adossé à son Alpine, une main dans la poche du manteau, l'autre tenant un téléphone.
- **Geste signature** : il remonte un gant en tirant sur le poignet.

**Prompt d'illustration**

```text
Victor, 30-year-old French man, 186 cm, tall and slender, very straight posture, long angular face, sharp cheekbones, thin chin, narrow pale grey eyes with heavy eyelids, thin arched eyebrows, pale skin, clean-shaven, straight shoulder-length black hair always tied in a low ponytail with two strands framing his face, small black stud earring on the left ear, thin black leather gloves, wearing a knee-length black wool coat with a tiny embroidered black feather on the collar over a black turtleneck, cold condescending half-smile, standing under a single streetlight in the fog
```

---

### 4.5 Fred

**Description stable**
- **Âge apparent** : 38 ans (grand frère d'Anthony, ressemblance visible : mêmes sourcils, même mâchoire).
- **Taille / corpulence** : 1,84 m, costaud, large d'épaules, mains énormes de bûcheron.
- **Visage** : visage carré, même mâchoire qu'Anthony mais plus large, yeux marron, rides de rire au coin des yeux, nez légèrement cassé. Grande barbe châtain fournie, un peu rousse sur le menton.
- **Coiffure** : cheveux châtain, mi-courts, toujours sous un bonnet.
- **Signes distinctifs** : bonnet rouge en grosse maille, lampe frontale sur le bonnet la nuit. Un pansement sur un doigt, systématiquement.

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Jour (chantier) | Chemise de bûcheron à carreaux rouges et noirs, pantalon de travail anti-coupure gris et orange, grosses chaussures de sécurité | Rouge `#A3262A`, noir, gris, orange |
| Nuit (dans sa cour) | Veste polaire verte par-dessus la chemise à carreaux, bonnet rouge, frontale | Vert forêt `#3B5A3A`, rouge |
| À la maison | Gros pull en laine écru, pantoufles | Écru `#E8E0CC` |

**Expressions clés**
- **Neutre** : sourire bonhomme permanent.
- **Concentré** : bouche tordue, langue entre les dents, tête penchée au-dessus du capot de la W124.
- **Surpris** : sourcils très hauts, recule le buste.
- **Sourire complice** : clin d'œil et grand sourire dans la barbe.
- **Énervé** : grogne, mains sur les hanches, en regardant sa W124.

**Postures types**
- **Debout, bras croisés** : jambes écartées, bras croisés haut sur la poitrine.
- **En train de bricoler** : penché sur le moteur de la W124, une main sur l'aile, frontale allumée.
- **Geste signature** : grande tape dans le dos d'Anthony (qui manque de tomber).

**Prompt d'illustration**

```text
Fred, 38-year-old French lumberjack, 184 cm, broad-shouldered and burly, huge hands, square face with a strong jawline, brown eyes with laugh lines, slightly crooked nose, full bushy chestnut beard with reddish tones on the chin, chunky red knit beanie with a headlamp on it, a bandage on one finger, wearing a red and black buffalo check flannel shirt under a forest green fleece jacket, grey and orange chainsaw work trousers, heavy safety boots, cheerful good-natured smile, snowy farmyard with a woodpile at night
```

---

### 4.6 Gégé

**Description stable**
- **Âge apparent** : 58 ans.
- **Taille / corpulence** : 1,72 m, corpulent, solide.
- **Visage** : visage rond et rouge (froid et bonne humeur), petits yeux bleus plissés par le sourire, **grosse moustache grise en guidon**, joues couperosées.
- **Coiffure** : cheveux gris courts, sous un bonnet.
- **Signes distinctifs** : bonnet orange fluo avec bande réfléchissante. Thermos posé sur le tableau de bord du chasse-neige. Toujours un salut de la main.

**Tenues**

| Situation | Tenue | Couleurs |
|---|---|---|
| Nuit (service hivernal) | Parka haute visibilité orange fluo à bandes réfléchissantes grises, bonnet orange, gants de travail | Orange fluo `#FF7A00`, gris réfléchissant `#C8CCD0` |

**Expressions clés**
- **Neutre / sourire** : grand sourire sous la moustache (c'est son état normal).
- **Concentré** : penché vers le pare-brise, yeux plissés dans le brouillard.
- **Surpris** : moustache qui se soulève, yeux ronds.
- **Énervé** : klaxon long, poing levé (gentiment) vers l'Alpine dans le rétro.

**Postures types**
- **Au volant du chasse-neige** : coude à la fenêtre baissée, main levée pour saluer.

**Prompt d'illustration**

```text
Gégé, 58-year-old French snowplow driver, 172 cm, stout and solid, round ruddy face, small squinting blue eyes, big grey handlebar mustache, short grey hair under a fluorescent orange beanie with a reflective band, wearing a fluorescent orange high-visibility parka with grey reflective stripes, waving cheerfully through the open window of an orange snowplow truck cab, rotating orange beacon lights, thick fog at night
```

---

## 5. Voitures

> Toutes les voitures sont **à conduite à gauche** (volant à gauche), plaques **françaises format SIV** (blanches, bande bleue à gauche avec « F », bande bleue à droite avec le logo régional et le numéro « 73 »). Combinaisons de plaques inventées et fixes, à respecter.

### 5.1 Subaru WRX — la star

**Description visuelle**
- **Modèle** : berline 4 portes Subaru WRX, génération récente à carrosserie compacte et musclée (ailes élargies, prise d'air sur le capot).
- **Couleur** : bleu vif métallisé (`#1F4FA0`), reflets plus clairs sur les arêtes.
- **Jantes** : **dorées** (`#C9A23B`), 18 pouces, 5 doubles branches fines. Détail non négociable.
- **Détails reconnaissables** :
  - Prise d'air sur le capot, bien visible de 3/4 avant.
  - Petit becquet de coffre discret (pas d'aileron géant).
  - Double sortie d'échappement de chaque côté (quatre sorties en tout).
  - Antibrouillards avant ronds allumés la nuit (blanc chaud).
  - Un autocollant « 73 » discret en bas à droite de la lunette arrière.
  - Plaque : **GR-218-WX**.
- **État** : propre mais pas brillante comme en concession. La nuit : bas de caisse gris de sel de route, traces de projections derrière les roues, gouttes de brouillard sur le pare-brise.
- **Intérieur** : sièges baquet noirs à surpiqûres bleues, volant gainé, levier de vitesses manuel, **porte-gobelet central avec le gobelet de tisane** (gobelet de voyage blanc sans couvercle). Éclairage du tableau de bord orangé. Désodorisant en forme de sapin vert au rétroviseur.

**Angles types**
- **3/4 avant** : capot et prise d'air en avant, jantes dorées très visibles, antibrouillards allumés. L'angle « héroïque » (planche 1, case 5).
- **Profil en épingle** : vue en plongée, voiture bien dans sa voie, roues à peine braquées, caisse qui prend un léger roulis. Pas de fumée.
- **Arrière dans le brouillard** : deux feux arrière rouges en forme de « C » allongé, halo rouge dans la brume, vapeur d'échappement qui flotte.
- **Cockpit** : vue par-dessus l'épaule d'Anthony, pare-brise blanc de brouillard, tableau de bord orangé, gobelet de tisane en bas à droite de la case.

**Prompt d'illustration**

```text
Subaru WRX sedan, vivid metallic blue paint, gold 18-inch double five-spoke wheels, hood scoop, small subtle trunk lip spoiler, quad exhaust tips, round fog lights glowing warm white, French license plate GR-218-WX, left-hand drive, road salt grime on the lower body and behind the wheels, droplets of fog on the windshield, driving smoothly through a hairpin bend at night on a French Alpine mountain pass, staying in its lane, thick fog, warm halogen headlight beams cutting through the mist, no tire smoke
```

**Variante cockpit**

```text
interior of a Subaru WRX at night, view over the driver's shoulder, black bucket seats with blue stitching, leather steering wheel, manual gear shifter, orange dashboard glow, a white travel cup of herbal tea without a lid in the center cupholder, steam rising, small green pine tree air freshener on the rear-view mirror, windshield filled with white fog, left-hand drive
```

---

### 5.2 Nissan 350Z

**Description visuelle**
- **Modèle** : coupé Nissan 350Z, deux places, long capot, poignées de portes verticales.
- **Couleur** : gris anthracite métallisé (`#3E4247`).
- **Jantes** : noires satinées, 18 pouces, 5 branches larges.
- **Détails reconnaissables** : feux arrière verticaux en forme de boomerang, phares avant allongés en amande, ligne de toit en arc. Plaque : **FZ-350-AN**.
- **État** : dans l'épisode 1, elle dort sous une **bâche grise** au fond du garage de Jojo, seule une roue et le bas d'un phare dépassent. Quand on la verra découverte : impeccable, propre, c'est la voiture du beau temps.
- **Intérieur** : sièges en cuir noir, trois cadrans au centre du tableau de bord, levier court.

**Angles types**
- **3/4 avant** : long capot, phares en amande, posture basse.
- **Profil** : ligne de toit en arc, roues bien aux quatre coins.
- **Arrière** : feux boomerang rouges, double échappement.
- **Cockpit** : volant épais, cadrans orientés vers le conducteur.

**Prompt d'illustration**

```text
Nissan 350Z coupe, dark anthracite grey metallic paint, satin black 18-inch wide five-spoke wheels, long hood, almond-shaped headlights, vertical boomerang-shaped taillights, arched roofline, French license plate FZ-350-AN, left-hand drive, clean and well kept, partly covered by a grey car cover in the back of a small corrugated metal garage, only one wheel and part of a headlight visible
```

---

### 5.3 Mazda RX-8

**Description visuelle**
- **Modèle** : coupé quatre places Mazda RX-8, **portes arrière antagonistes** (s'ouvrant vers l'arrière, sans montant central).
- **Couleur** : rouge vif (`#B3121F`).
- **Jantes** : argent, 18 pouces, design multi-branches.
- **Détails reconnaissables** : ailes avant bombées, feux arrière ronds, petit becquet. Autocollant « Rotary Inside » fait maison (texte simplifié) sur la custode. Plaque : **RX-813-EV**.
- **État** : en convalescence chez Jojo : **capot ouvert, portes ouvertes**, bidon d'huile posé sur l'aile, chiffon dans le compartiment moteur. Un peu poussiéreuse.
- **Intérieur** : sièges noirs et rouges, compte-tours central.

**Angles types**
- **3/4 avant capot ouvert** : sa pose dans l'épisode 1, avec Jojo qui lui parle.
- **Profil portes ouvertes** : les quatre portes ouvertes en « ailes de papillon ».
- **Arrière** : feux ronds rouges.
- **Cockpit** : compte-tours central très gradué.

**Prompt d'illustration**

```text
Mazda RX-8 coupe, bright red paint, silver 18-inch multi-spoke wheels, rear-hinged suicide rear doors, bulging front fenders, round taillights, small spoiler, French license plate RX-813-EV, left-hand drive, slightly dusty, hood open with an oil bottle resting on the fender and a rag in the engine bay, parked inside a small corrugated metal garage under neon lights, a stocky mechanic gently patting the hood
```

---

### 5.4 BMW E61 diesel — la familiale

**Description visuelle**
- **Modèle** : BMW Série 5 Touring E61 (break), diesel.
- **Couleur** : gris titane métallisé (`#8A8D91`).
- **Jantes** : alliage argent, 17 pouces, 10 branches simples.
- **Détails reconnaissables** : long toit avec **barres de toit** chromées, **coffre de toit noir** (vacances), autocollant de station de ski sur la lunette arrière. Phares avec anneaux lumineux. Plaque : **EV-061-TB**.
- **État** : propre mais vécue : un peu de poussière, sacs de courses sur le siège passager.
- **Intérieur** : cuir beige, tableau de bord en bois foncé.

**Angles types**
- **Vue plongeante depuis le balcon** : son unique apparition dans l'épisode 1 (planche 5, case 4), coincée derrière un camion poubelle.
- **3/4 avant** : allongée, sérieuse, « péniche ».
- **Arrière** : feux en « L », coffre de toit.

**Prompt d'illustration**

```text
BMW 5 Series Touring E61 station wagon, titanium grey metallic paint, silver 17-inch ten-spoke wheels, chrome roof rails with a black roof box, angel-eye ring headlights, ski resort sticker on the rear window, French license plate EV-061-TB, left-hand drive, clean but lived-in, parked on a residential street at night, seen from a third-floor balcony, blocked behind a garbage truck, humorous mood
```

---

### 5.5 Alpine A110 S de Victor

**Description visuelle**
- **Modèle** : berlinette Alpine A110 moderne, version S, moteur central arrière. Petite, très basse, compacte.
- **Couleur** : **noir mat** (`#151515`), aucun chrome.
- **Jantes** : noires brillantes, 18 pouces, design fin. Étriers de frein **orange** (le seul point de couleur sur la voiture).
- **Détails reconnaissables** :
  - Quatre phares ronds à l'avant (deux grands, deux petits), **LED blanc froid bleuté**.
  - Feux arrière en « X » fins.
  - Une plume de corbeau stylisée blanche, petite, sur la custode arrière gauche.
  - Plaques d'un autre département (on ne lit pas le numéro de département : il est toujours masqué par le brouillard, le reflet ou le cadrage — c'est voulu, ça entretient le mystère). Combinaison visible : **CB-404-RV**.
  - Support de téléphone au pare-brise avec point rouge « REC ».
- **État** : impeccable, aucune trace de sel (il ne vient pas d'ici). Après la planche 11 : gravier collé aux roues avant et une fine traînée de poussière sur le bas de caisse.
- **Intérieur** : baquets noirs à harnais, Alcantara noir, surpiqûres orange.

**Angles types**
- **3/4 avant** : très basse, quatre phares ronds qui brillent comme des yeux.
- **Dans le rétroviseur de la WRX** : seulement deux phares LED fins et froids, collés (planche 9).
- **Freinage d'urgence** (planche 11) : vue avant, roues avant bloquées, fumée blanche, caisse qui pique du nez.
- **Arrière dans le brouillard** : feux en X rouges qui s'éloignent (planche 14).

**Prompt d'illustration**

```text
modern Alpine A110 S berlinette, compact and very low mid-engine sports car, matte black paint with no chrome, glossy black 18-inch thin-spoke wheels, orange brake calipers, four round LED headlights glowing cold bluish white, thin X-shaped taillights, small stylized white crow feather decal on the rear left quarter panel, French license plate CB-404-RV with the department number hidden by glare, phone mount on the windshield with a red REC dot, left-hand drive, spotless, menacing, emerging from thick fog on a French Alpine mountain road at night
```

---

### 5.6 Mercedes W124 break de Fred

**Description visuelle**
- **Modèle** : Mercedes-Benz W124 break (S124), diesel, années 1990. **Voiture de Fred**, jamais d'Anthony.
- **Couleur** : beige sable d'origine (`#C9B48F`), légèrement passé par le soleil sur le toit et le capot.
- **Jantes** : enjoliveurs plats d'origine (« plats à tarte ») gris argent, un enjoliveur légèrement différent des autres (gag de détail).
- **Détails reconnaissables** : calandre verticale chromée avec l'étoile simplifiée, phares rectangulaires, longues baguettes de protection grises sur les flancs, barres de toit. Un attelage remorque à l'arrière. Une hache et des gants de travail visibles dans le coffre. Plaque SIV comme les autres (pas d'ancienne plaque noire) : **BF-124-FR**.
- **État** : couverte de **givre** et de neige fondue dans l'épisode 1, capot ouvert, câbles du chargeur de batterie branchés. Sciure sur le tapis du coffre.
- **Intérieur** : sellerie velours marron, volant fin, tableau de bord simple.

**Angles types**
- **3/4 avant capot ouvert** : sous la frontale de Fred, dans la cour enneigée.
- **Profil** : longue, droite, carrée, rassurante.
- **Arrière** : feux arrière rainurés, attelage.

**Prompt d'illustration**

```text
1990s Mercedes-Benz W124 estate wagon (S124), sand beige paint slightly sun-faded on the roof and hood, flat silver hubcaps with one mismatched hubcap, vertical chrome grille with simplified star emblem, rectangular headlights, grey side protection strips, roof rails, tow hitch, an axe and work gloves in the cargo area, French license plate BF-124-FR, left-hand drive, covered in frost and melting snow, hood open with battery charger cables attached, parked in a snowy farmyard next to a woodpile at night, lit by a headlamp
```

---

## 6. Décors et panneaux

| Élément | Description à respecter |
|---|---|
| Panneau de col | Panneau rectangulaire blanc, texte noir : « COL DU GRANIER — Alt. 1134 m ». Givré la nuit. |
| Panneaux de virage | Triangles à bordure rouge (virage à droite / à gauche), panneaux de chevrons rouges et blancs dans les épingles. |
| Signalisation au sol | Ligne médiane blanche discontinue, **ligne continue** avant les virages sans visibilité (essentielle à la planche 10). |
| Bornes | Bornes kilométriques blanches à tête rouge (route départementale). |
| Glissières | Glissières métalliques et murets en pierre côté ravin, parois calcaires côté montagne. |
| Végétation | Sapins et épicéas de Chartreuse, troncs sombres, branches chargées de givre. |
| Falaise du Granier | Grande paroi calcaire grise qui domine la vallée, visible en silhouette sur fond de ciel nuit. |
| Chasse-neige | Camion orange, lame relevée, deux gyrophares orange, pas de logo lisible. |
| Ville (Chambéry) | Lampadaires orange, rond-point, immeubles bas aux toits enneigés. |

**Prompt de décor**

```text
French Alpine mountain pass road at night in winter, Chartreuse massif, Col du Granier, tight hairpin bend with red and white chevron signs, white road center line with a solid no-overtaking line before the blind corner, white roadside kilometer markers with red tops, metal guardrails and low stone walls on the valley side, grey limestone cliff face on the mountain side, frosted fir and spruce trees, thick fog, empty road, no cars, no people
```

---

## 7. Comment utiliser les prompts

1. **Toujours dans cet ordre** : prompt du personnage ou de la voiture, puis action de la case, puis prompt de style commun, puis prompt négatif.
   > Exemple : *[prompt Anthony] + « placing a white cup of tea in the car cupholder, steam rising, night parking lot » + [prompt de style commun]*
2. **Une case = un sujet principal.** Si deux personnages ou une voiture et un personnage partagent la case, mettre le prompt complet du sujet principal et une version courte de l'autre.
3. **Garder une image de référence validée** par personnage et par voiture (la première bonne génération), et la réutiliser comme référence de style ou de personnage dans l'outil (« image reference », « character reference ») pour toutes les cases suivantes.
4. **Ne jamais réécrire un prompt de fiche** pendant la production de l'épisode. Si un détail doit changer, on modifie la fiche ici, et on régénère les cases concernées.
5. **Contrôle avant validation d'une case** : jantes dorées sur la WRX ? Bonnet bleu marine sur Anthony la nuit ? Queue de cheval de Victor ? Plaque correcte ? Panneaux français ? Volant à gauche ? WRX dans sa voie ?
