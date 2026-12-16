# « Mon cycle » : suivi des règles privé (PWA)

Application web installable (iPhone : Safari → Partager → Sur l'écran d'accueil), en français, **100 % locale** : aucune donnée ne quitte le téléphone.

- Application : [`docs/regles/`](../docs/regles/) → https://teij2089.github.io/heure-morte/regles/
- Guide pour débuter : [`GUIDE-INSTALLATION.md`](GUIDE-INSTALLATION.md)

## Confidentialité : ce qui est garanti par le code

| Garantie | Comment |
|---|---|
| Aucun envoi réseau | Aucun `fetch`, aucun SDK, aucune police ou script externe. La balise `Content-Security-Policy` de `index.html` impose `connect-src 'none'` : même un bug ne pourrait pas envoyer de données. Le test e2e vérifie qu'aucune requête ne sort de l'origine. |
| Pas de Firebase | Rien n'est importé depuis `../courses/`. |
| Données locales | `localStorage` : `regles.profils` (liste des profils, empreinte du code), `regles.p.<id>` (données d'un profil), `regles.actif`, `regles.apparence` (thème seulement, lu avant l'affichage). |
| Code à 4 chiffres | Jamais stocké en clair : PBKDF2-SHA256 (150 000 itérations, sel aléatoire). Protection contre les regards, pas un chiffrement des données (un code à 4 chiffres serait de toute façon trop court pour un vrai chiffrement). |
| Sauvegarde | Fichier JSON créé sur place (feuille de partage iOS ou téléchargement). Option mot de passe : AES-256-GCM, clé PBKDF2 (250 000 itérations). |
| Rappels | Fichiers `.ics` générés localement, texte « Petit rappel » par défaut, identifiants neutres. |
| Écran masqué | Quand l'application passe en arrière-plan avec un code actif, un cache cache le contenu (aperçu du sélecteur d'apps) et le code est redemandé après le délai choisi. |
| Partage | Désactivé par défaut. Uniquement les dates prévues, texte visible et modifiable avant l'envoi, envoi manuel (feuille de partage). |
| Liste de courses | Lien `../courses/?ajouter=<nom>` : seul le nom du produit est transmis à « Nos courses », qui l'ajoute à la liste. |

## Fichiers

```
docs/regles/
├── index.html          Page unique (CSP stricte, méta iPhone)
├── apparence.js        Thème appliqué avant l'affichage (aucune donnée de santé)
├── app.js              Interface : écrans, feuilles, actions
├── cycle.js            Calculs purs : dates, moyennes, prédictions, phases, alertes, contraception, grossesse, corrélations
├── contenu.js          Textes : symptômes, conseils par phase, fruits, rendez-vous de grossesse
├── stockage.js         Profils, code, sauvegarde chiffrée, fichiers .ics
├── styles.css          4 thèmes (rose poudré, lavande, sauge, neutre) × clair/sombre, grand texte
├── sw.js               Service worker (hors ligne). Changer VERSION à chaque mise à jour.
├── manifest.webmanifest
└── icons/              Générées par outils/icones.py
suivi-regles/
├── GUIDE-INSTALLATION.md
├── outils/icones.py    python3 suivi-regles/outils/icones.py (Pillow)
└── tests/
    ├── cycle.test.mjs  node --test suivi-regles/tests/cycle.test.mjs
    └── e2e.mjs         node suivi-regles/tests/e2e.mjs [dossier-captures]  (Playwright)
```

## Calculs

- **Cycle** : du premier jour des règles au premier jour des suivantes. Cycles < 15 j ou > 60 j ignorés dans les moyennes (oubli d'enregistrement probable).
- **Moyennes** : 6 derniers cycles. Avec 1 ou 2 cycles réels, mélange avec la valeur des réglages (1 voix pour les réglages), puis moyenne réelle dès 3 cycles : la prédiction s'améliore au fil des cycles.
- **Prochaines règles** : dernier début + cycle moyen. En retard : la date affichée devient « aujourd'hui » et un compteur de retard apparaît.
- **Ovulation estimée** : 14 jours avant les règles suivantes ; **fertilité estimée** : 5 jours avant à 1 jour après. Masquées automatiquement avec une contraception hormonale.
- **Marge** (± j) : écart-type des cycles, entre 1 et 7 jours.
- **Régularité** : écart-type ≤ 2 j très régulier, ≤ 4 régulier, ≤ 7 un peu variable, au-delà irrégulier (≥ 3 cycles requis).
- **Alertes douces** : retard > 7 jours, dernier cycle à plus de 7 jours de la moyenne des précédents, règles de plus de 8 jours. Toujours avec « Si ça persiste, parles-en à un professionnel de santé ». Fermables.
- **Grossesse** : semaines depuis le premier jour des dernières règles (SA), terme = + 280 jours.

## Format des données (`regles.p.<id>`, et champ `data` des sauvegardes)

```js
{
  v: 1,
  settings: { cycleLength, periodLength, theme, dark, textSize, showFertility, tips,
              features: { intimacy, bbt, mucus, stock },
              contraception: { method, startDate, activeDays, pauseDays, years, hour },
              reminders: { period, ovulation, contraception, discreet, stock, backup },
              sharing: { enabled }, lockAfter },
  periods: [{ start: 'AAAA-MM-JJ', end: 'AAAA-MM-JJ' | null }],   // null = en cours
  days: { 'AAAA-MM-JJ': { flow, pain: { ventre, dos, tete, seins }, mood: [], energy,
                          symptoms: [], pill: 'prise'|'oubli', bbt, mucus, sex, libido, note } },
  stock: { serviettes: { qty, min } },
  pregnancy: null | { mode: 'grossesse'|'postpartum', lmp, birth },
  pastPregnancies: [], dismissed: {}, lastBackup, onboarded
}
```

Fichier de sauvegarde : `{ format: 'suivi-regles', version: 1, exportedAt, profile: { name, emoji }, data }`, ou, chiffré : `{ format, version, encrypted: true, salt, iv, iterations, data }`.

## Tester

```bash
node --test suivi-regles/tests/cycle.test.mjs
node suivi-regles/tests/e2e.mjs /tmp/captures
```

Le test e2e lance son propre serveur sur `docs/`, simule un iPhone 13 et parcourt : accueil, journal, calendrier et correction, historique, corrélations, pilule et rappel discret, fichier `.ics`, stock et lien « Nos courses », code de verrouillage, sauvegarde chiffrée et restauration, résumé médecin, partage, thèmes, grossesse, hors ligne, absence de toute requête extérieure.
