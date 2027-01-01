# L’Heure morte — Une enquête à Ombreval

Jeu d’enquête policière coopératif, dark thriller, en français. **1 à 3 joueurs, 3 à 4 heures.**
Un dossier papier imprimable (PDF A4) et une application web mobile (PWA hors ligne) reliés par des QR codes.

> Nuit du 14 au 15 novembre 2025, port d’Ombreval. Adrien Valcourt, hôtelier et promoteur, est retrouvé mort au pied du phare éteint. Sa montre brisée indique 23 h 34. Sept suspects, trois actes, une marée qui remonte.

Tout le contenu (personnages, pièces, énigmes, interrogatoires, chronologie, solution) vient d’**une seule source** : `case.json`. L’application, les PDF et le livret de solution sont générés à partir de ce fichier.

---

## Arborescence

```
case.json            Source unique de l’affaire
docs/                Site statique prêt à déployer (application + service worker)
print/               PDF à imprimer (+ BASE_URL.txt : URL encodée dans les QR)
src/app/             Code de l’application (HTML/CSS/JS sans dépendance)
src/render/          Rendu des documents (partagé entre application et impression)
src/build/           Scripts : build, impression, validation, contrôle des QR, export texte
src/assets/fonts/    Polices embarquées (aucun CDN)
tests/               Tests de bout en bout Playwright
```

## Installation

Prérequis : **Node.js 20 ou plus récent**.

```bash
npm install
npx playwright install chromium     # navigateur utilisé pour générer les PDF et lancer les tests
```

Pour le contrôle des QR imprimés, `pdftoppm` (paquet *poppler-utils*) est utilisé s’il est présent. Sinon, le contrôle se fait sur les pages HTML d’impression.

## Commandes

| Commande | Effet |
|---|---|
| `npm run build` | Génère le site dans `docs/` |
| `npm run print` | Génère les 6 PDF dans `print/` |
| `npm run validate` | Build puis contrôle de cohérence de l’affaire (≈ 1 400 vérifications) |
| `npm test` | Build puis tests de bout en bout (partie complète, mauvaises accusations, modes 1/2/3 joueurs, hors ligne) |
| `npm run serve` | Sert `docs/` sur http://localhost:8080/ |
| `npm run release` | Validation, build, PDF puis décodage de tous les QR codes imprimés |
| `npm run export-text -- <dossier>` | Exporte les documents joueurs en texte (relecture, test à l’aveugle) |

Jouer en local : `npm run serve`, puis ouvrir http://localhost:8080/.

> L’application chiffre les contenus verrouillés (AES-GCM via WebCrypto). Les navigateurs n’autorisent WebCrypto qu’en **HTTPS** ou sur **localhost** : ouvrir `docs/index.html` directement depuis le disque (`file://`) ne fonctionne pas.

## Déployer gratuitement

### GitHub Pages
1. Poussez le projet dans un dépôt GitHub.
2. *Settings → Pages → Build and deployment* : source **Deploy from a branch**, branche `main`, dossier **`/docs`**.
3. L’URL ressemble à `https://<compte>.github.io/<depot>/`.

### Netlify
Glissez-déposez le dossier `docs/` sur https://app.netlify.com/drop, ou reliez le dépôt avec *Publish directory* = `docs` et aucune commande de build.

## Régénérer les QR codes et les PDF (indispensable après déploiement)

Les PDF fournis pointent vers `https://teij2089.github.io/heure-morte/` (l’adresse donnée dans `print/BASE_URL.txt`). Si le site est publié ailleurs, régénérez-les avec la nouvelle URL, en gardant la barre oblique finale :

```bash
BASE_URL="https://<compte>.github.io/<depot>/" npm run release
```

Sous Windows (PowerShell) : `$env:BASE_URL="https://…/"; npm run release`.

`release` régénère `docs/` et `print/`, puis décode chaque QR code des PDF pour vérifier qu’il mène à la bonne URL et mesure au moins 22 mm. L’URL utilisée est rappelée dans `print/BASE_URL.txt`. Le site n’a pas besoin d’être redéployé quand seule l’URL change : les QR ne sont que dans les PDF.

Sans appareil photo, chaque QR code a un **code de secours** imprimé dessous (`A07`, `S3`, `TEL`…), à saisir dans l’écran « Saisir un code de secours » de l’application.

## Imprimer

| Fichier | Contenu | Conseil |
|---|---|---|
| `00_Livret_de_regles.pdf` | Règles (2 pages) | Recto verso |
| `01_Enveloppe_1_Acte_I.pdf` | Couverture, saisine, pièces A01–A15 | Recto simple |
| `02_Enveloppe_2_Acte_II.pdf` | Pièces B01–B12 | Recto simple |
| `03_Enveloppe_3_Acte_III.pdf` | Pièces C01–C13 | Recto simple |
| `04_Materiel_a_decouper.pdf` | Fiches suspects, cartes de profil, cartes d’accès, étiquettes | Papier épais si possible |
| `05_Livret_de_solution_NE_PAS_OUVRIR.pdf` | Solution, preuve d’unicité, chronologie, épilogue | À garder sous enveloppe |

- Format **A4, échelle 100 %** (« Taille réelle », pas « Ajuster à la page ») pour garder des QR codes de 22 mm ou plus.
- Tout est lisible en noir et blanc. La couleur ne sert qu’aux ambiances.
- Mettez chaque PDF d’acte dans une enveloppe et collez dessus l’étiquette correspondante (dernière page du matériel). N’ouvrez les enveloppes 2 et 3 qu’au signal de l’application.
- Les pages « Pli scellé » (transcriptions du téléphone et de la messagerie) servent aux tables sans téléphone : ne les lisez qu’après avoir trouvé le code ou le mot de passe.

## Modes de jeu

- **Solo** : un seul enquêteur reçoit toutes les pièces. Le premier niveau d’indice est gratuit et les autres coûtent moitié moins.
- **2 joueurs** : chaque pièce est marquée **A** ou **B**. Chacun lit les siennes et les résume à l’autre.
- **3 joueurs** : profils **Terrain**, **Scientifique** et **Interrogatoire**, chacun avec ses pièces exclusives.

Rien n’est bloquant si un joueur s’absente : toute pièce reste consultable depuis n’importe quel téléphone, après un avertissement.

## Sécurité des réponses

Les réponses aux énigmes et à l’accusation ne figurent jamais en clair. Elles sont stockées sous forme d’empreintes SHA-256 salées. Les actes II et III, le téléphone, la messagerie et l’épilogue sont chiffrés avec une clé dérivée du code qui les ouvre (PBKDF2, 100 000 itérations, puis AES-256-GCM). C’est une protection contre la lecture accidentelle, pas contre un joueur déterminé : les questions à choix multiples restent devinables en essayant toutes les combinaisons.

## Modifier l’affaire

Modifiez `case.json`, puis lancez `npm run release`. Le validateur signale les incohérences : pièce citée inexistante, horaires incompatibles avec les distances, code non déductible des pièces, pièce orpheline, réponse visible en clair, etc.

Affaire, lieux, personnages et sociétés sont entièrement fictifs.

---

## Autres applications de ce dépôt

| Application | Adresse | Guide |
|---|---|---|
| 🛒 **Nos courses** : liste de courses partagée | https://teij2089.github.io/heure-morte/courses/ | [`liste-courses/GUIDE-INSTALLATION.md`](liste-courses/GUIDE-INSTALLATION.md) |
| 📖 **Nos recettes** : carnet de recettes de famille, relié à « Nos courses » | https://teij2089.github.io/heure-morte/recettes/ | [`carnet-recettes/GUIDE-INSTALLATION.md`](carnet-recettes/GUIDE-INSTALLATION.md) |
| 🧊 **Notre frigo** : inventaire du frigo, du congélateur et des placards, relié aux deux autres | https://teij2089.github.io/heure-morte/frigo/ | [`notre-frigo/GUIDE-INSTALLATION.md`](notre-frigo/GUIDE-INSTALLATION.md) |
| 🏠 **Notre maison** : les courses, le frigo et les recettes dans une seule appli (mêmes données que les trois ci-dessus) | https://teij2089.github.io/heure-morte/maison/ | [`notre-maison/README.md`](notre-maison/README.md) |
| 🌙 **Mon cycle** : suivi des règles privé, 100 % sur le téléphone (sans Firebase ni compte) | https://teij2089.github.io/heure-morte/regles/ | [`suivi-regles/GUIDE-INSTALLATION.md`](suivi-regles/GUIDE-INSTALLATION.md) |
| 👕 **Annonces Vinted** : photos et annonces préparées à plusieurs, avec l'aide des assistants | https://teij2089.github.io/heure-morte/vinted/ | [`docs/vinted/README.md`](docs/vinted/README.md) |
| 🔥 **Cendrebrume** : jeu de rôle coopératif en ligne, 1 à 4 joueurs sur téléphones | https://teij2089.github.io/heure-morte/cendrebrume/ | [`cendrebrume/GUIDE.md`](cendrebrume/GUIDE.md) |
