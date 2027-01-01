// Parcours complet : deux téléphones + l'outil des assistants, sur les émulateurs Firebase
// (donc avec les vraies règles de vinted/firestore.rules, sans toucher aux vraies données).
//   1. cd vinted && npx firebase-tools@13 emulators:start --only auth,firestore --project liste-courses-867a9
//   2. python3 -m http.server 8000 --directory docs
//   3. node vinted/tests/e2e.mjs [dossier-captures]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = 'http://localhost:8000/vinted/';
const CODE = 'TEST-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const TMP = mkdtempSync(join(tmpdir(), 'vinted-e2e-'));
const step = m => console.log('✔ ' + m);

// --- L'outil des assistants
const OUTIL = fileURLToPath(new URL('../../docs/vinted/aurum/vinted-aurum.mjs', import.meta.url));
const ENV = {
  PATH: process.env.PATH, HOME: TMP, VINTED_CODE: CODE,
  VINTED_AUTH_URL: 'http://127.0.0.1:9099/identitytoolkit.googleapis.com',
  VINTED_TOKEN_URL: 'http://127.0.0.1:9099/securetoken.googleapis.com',
  VINTED_FIRESTORE_URL: 'http://127.0.0.1:8080'
};
const outil = (args, env = {}) => new Promise(ok => execFile(process.execPath, [OUTIL, ...args], { env: { ...ENV, ...env } },
  (err, stdout) => ok({ code: err ? err.code : 0, ...JSON.parse(stdout) })));

const browser = await chromium.launch();
const errors = [];
async function phone(name, device) {
  const ctx = await browser.newContext({ ...device, locale: 'fr-FR', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  // Sécurité : aucune requête vers les vrais serveurs Google pendant les tests.
  await ctx.route(u => /(^|\.)(googleapis\.com|firebaseio\.com|google\.com)$/.test(u.hostname), r => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  return page;
}
const shot = (page, f) => SHOTS && page.screenshot({ path: `${SHOTS}/${f}.png`, fullPage: true });
const copie = page => page.evaluate(() => navigator.clipboard.readText());
const texte = (page, sel, re) => page.locator(sel).filter({ hasText: re }).first().waitFor();

try {
  const A = await phone('Android', devices['Pixel 7']);
  const B = await phone('iPhone', { ...devices['iPhone 14'], defaultBrowserType: 'chromium' });

  // --- Photos de test : grandes, bruitées (donc lourdes), de couleur dominante différente
  const photos = [];
  for (const [nom, w, h, teinte] of [['rouge', 4000, 3000, 0], ['verte', 3000, 4000, 1], ['bleue', 600, 400, 2]]) {
    const b64 = await A.evaluate(([w, h, t]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'), d = x.createImageData(w, h);
      for (let i = 0; i < d.data.length; i += 4) { const r = Math.random() * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = r; d.data[i + t] = 165 + r; d.data[i + 3] = 255; }
      x.putImageData(d, 0, 0);
      return c.toDataURL('image/jpeg', .9).split(',')[1];
    }, [w, h, teinte]);
    const p = join(TMP, nom + '.jpg');
    writeFileSync(p, Buffer.from(b64, 'base64'));
    photos.push(p);
  }
  // Couleur dominante (0 rouge, 1 vert, 2 bleu) et taille d'un JPEG
  const analyser = (chemin) => A.evaluate(async b64 => {
    const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1, 1);
    const p = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
    return { w: i.naturalWidth, h: i.naturalHeight, teinte: p.indexOf(Math.max(...p)) };
  }, readFileSync(chemin).toString('base64'));

  // --- Code familial
  await A.goto(BASE + '?emulateur=1');
  await A.waitForSelector('#form-join');
  assert.equal(await A.locator('#screen-main').isVisible(), false);
  await A.fill('#join-code', 'abc');
  await A.click('#form-join button');
  await texte(A, '#join-error', /6 caractères/);
  await A.fill('#join-code', CODE.toLowerCase());
  await A.click('#form-join button');
  await texte(A, '.vide', /Aucune fiche/);
  await B.goto(`${BASE}?emulateur=1&famille=${CODE}`);
  await texte(B, '.vide', /Aucune fiche/);
  step('Code familial demandé, refusé s’il est trop court');

  // --- Création avec trois photos, réordonnées
  await A.click('.tabbar [data-tab="nouvelle"]');
  await A.setInputFiles('#e-fichiers', photos);
  await A.waitForFunction(() => document.querySelectorAll('#e-photos img').length === 3 && !document.querySelector('#e-ok').disabled, null, { timeout: 40000 });
  await A.click('#e-ok');
  await texte(A, '#e-erreur', /nom provisoire/);
  await A.fill('#e-nom', 'Veste <b>noire</b> Nike');
  await A.fill('#e-notes', 'Petite tache manche gauche\nAchetée en 2024');
  await A.fill('#e-prix', '19,50');
  await A.click('#e-ok');
  await texte(A, '#e-erreur', /qui dépose/);
  await A.click('[data-act="qui"][data-v="Léa"]');
  await A.click('[data-act="p-gauche"][data-i="2"]');       // bleue avant verte
  await A.click('[data-act="p-gauche"][data-i="1"]');       // bleue en premier
  await shot(A, '01-creation');
  await A.click('#e-ok');
  await A.waitForFunction(() => document.querySelectorAll('button.photo-vue img').length === 3, null, { timeout: 40000 });
  assert.equal(await A.textContent('#view h1'), 'Veste <b>noire</b> Nike');
  step('Fiche créée avec 3 photos réordonnées');

  await B.waitForSelector('.fiche img.fiche-photo');
  await texte(B, '.fiche', /À rédiger/);
  step('La fiche apparaît en direct sur l’autre téléphone');

  // --- L'outil : liste, voir, photos
  const liste = await outil(['liste']);
  assert.equal(liste.code, 0);
  assert.equal(liste.fiches.length, 1);
  const f = liste.fiches[0], id = f.id;
  assert.deepEqual([f.statut, f.deposant, f.prixSouhaite, f.nbPhotos], ['a-rediger', 'Léa', 19.5, 3]);
  const vu = await outil(['voir', id]);
  assert.equal(vu.fiche.notes, 'Petite tache manche gauche\nAchetée en 2024');
  assert.equal(vu.fiche.photos.length, 3);
  const dl = await outil(['photos', id, join(TMP, 'photos')]);
  assert.equal(dl.fichiers.length, 3);
  const vues = await Promise.all(dl.fichiers.map(analyser));
  assert.deepEqual(vues.map(v => v.teinte), [2, 0, 1]);                 // bleue, rouge, verte
  assert.ok(vues.every(v => v.w <= 1600), JSON.stringify(vues));
  assert.deepEqual([vues[0].w, vues[0].h], [600, 400]);                 // jamais agrandie
  step('Outil : liste, voir, photos (ordre gardé, largeurs ' + vues.map(v => v.w).join('/') + ' px)');

  // --- Prise de la fiche : un seul assistant à la fois, même en même temps
  const course = await Promise.all([outil(['statut', id, 'en-cours-osmium']), outil(['statut', id, 'en cours par Aurum'])]);
  assert.equal(course.filter(r => r.ok).length, 1, JSON.stringify(course));
  const pris = course.find(r => r.ok).statut;
  const autre = pris === 'en-cours-osmium' ? 'en-cours-aurum' : 'en-cours-osmium';
  const refus = await outil(['statut', id, autre]);
  assert.equal(refus.code, 1);
  assert.match(refus.message, /déjà prise/);
  assert.equal((await outil(['statut', id, 'en-cours-osmium', '--forcer'])).ok, true);
  await texte(B, '.fiche', /En cours par Osmium/);
  step('Deux assistants en même temps : un seul obtient la fiche');

  // --- Rédaction
  const annonce = {
    titre: 'Nike — Veste à capuche zippée noire — Taille M', description: 'Veste légère.\n\nEnvoi rapide et soigné.',
    categorie: 'Hommes > Vestes', marque: 'Nike', taille: 'M', couleur: 'Noir', matiere: 'Coton', etat: 'Bon état',
    'mots-clés': ['veste', 'nike'], 'prix conseillé': 19, fourchette: '15 € à 22 €', 'infos manquantes': ['Mesures'], 'notes de recherche': 'Articles similaires vérifiés.'
  };
  const fichier = join(TMP, 'annonce.json');
  writeFileSync(fichier, JSON.stringify({ ...annonce, etat: 'Comme neuf' }));
  assert.match((await outil(['rediger', id, fichier])).message, /État non reconnu/);
  assert.equal((await outil(['voir', id])).fiche.annonce.titre, '');      // rien d'écrit
  writeFileSync(fichier, JSON.stringify(annonce));
  assert.equal((await outil(['rediger', id, fichier])).statut, 'pret');
  await texte(A, '.statut', /Prêt à poster/);
  await texte(A, '.small', /Rédigée par Osmium/);
  await texte(A, '.alerte', /Mesures/);
  await shot(A, '02-fiche');
  step('Annonce écrite par l’outil, affichée en direct');

  // --- Copier
  await A.click('[data-act="copier"][data-champ="titre"]');
  await texte(A, '#toast', /copié/);
  assert.equal(await copie(A), annonce.titre);
  await A.click('[data-act="copier"][data-champ="prixConseille"]');
  await texte(A, '#toast', /Prix/);
  assert.equal(await copie(A), '19');
  await A.click('[data-act="tout-copier"]');
  await texte(A, '#toast', /Annonce copiée/);
  assert.equal(await copie(A), `${annonce.titre}\n\n${annonce.description}\n\nCatégorie : Hommes > Vestes\nMarque : Nike\nTaille : M\nÉtat : Bon état\nCouleur : Noir\nMatière : Coton\nPrix : 19 €\nMots-clés : veste, nike`);
  step('Copier un champ et tout copier');

  // --- Téléchargements dans l'application
  const recus = [];
  A.on('download', d => recus.push(d));
  await A.click('[data-act="photo-dl"][data-i="0"]');
  await texte(A, '#toast', /1 photo /);
  await A.click('[data-act="photos-dl"]');
  await texte(A, '#toast', /3 photos/);
  assert.deepEqual(recus.map(d => d.suggestedFilename()), [1, 1, 2, 3].map(n => `veste-b-noire-b-nike-0${n}.jpg`));
  assert.equal((await analyser(await recus[1].path())).teinte, 2);
  step('Photos téléchargées une par une et toutes d’un coup');

  // --- Modification : correction de l'annonce, puis photo principale retirée
  await A.click('a[href$="/annonce"]');
  await A.fill('#a-taille', 'L');
  await A.click('#form-annonce button[type=submit]');
  await texte(A, '[data-champ="taille"] .v', /^L$/);
  await A.click('a[href$="/modifier"]');
  await A.waitForFunction(() => document.querySelectorAll('#e-photos img').length === 3);
  const avant = await B.getAttribute('.fiche-photo', 'src');
  await A.click('[data-act="p-retirer"][data-i="0"]');
  await A.click('#e-ok');
  await A.waitForFunction(() => document.querySelectorAll('button.photo-vue img').length === 2);
  await B.waitForFunction(s => document.querySelector('.fiche-photo').src !== s, avant);
  const apres = (await outil(['voir', id])).fiche;
  assert.deepEqual([apres.annonce.taille, apres.annonce.marque, apres.photos.length, apres.statut], ['L', 'Nike', 2, 'pret']);
  step('Corrections : annonce, photos et miniature');

  // --- Modèle
  assert.equal((await outil(['modele'])).source, 'origine');
  await A.click('.tabbar [data-tab="modele"]');
  await texte(A, '.modele', /Règle d'or/);
  await shot(A, '03-modele');
  await A.click('a[href="#/modele/modifier"]');
  await A.fill('#m-texte', '# Modèle maison\n- Toujours **poli**');
  await A.click('#form-modele button');
  await texte(A, '.modele li', /Toujours poli/);
  const m = await outil(['modele']);
  assert.deepEqual([m.source, m.texte], ['application', '# Modèle maison\n- Toujours **poli**\n']);
  assert.equal((await outil(['liste'])).fiches.length, 1);               // le modèle n'est pas une fiche
  await A.click('[data-act="modele-origine"]');
  await A.click('[data-act="modele-origine-oui"]');
  await texte(A, '.modele', /Règle d'or/);
  step('Modèle modifié dans l’application, lu par l’outil, puis remis à l’origine');

  // --- Publication depuis l'autre téléphone, filtres
  await B.click('.fiche');
  await B.click('[data-act="statut"][data-v="publie"]');
  await B.fill('#l-lien', 'javascript:alert(1)');
  await B.click('#form-lien button[type=submit]');
  await B.waitForSelector('#l-erreur:not([hidden])');
  await B.fill('#l-lien', 'www.vinted.fr/items/123');
  await B.click('#form-lien button[type=submit]');
  await B.waitForSelector('a[href="https://www.vinted.fr/items/123"]');
  await A.click('.tabbar [data-tab="liste"]');
  await texte(A, '.fiche', /Publié/);
  await shot(A, '04-liste');
  await A.click('[data-act="filtre"][data-v="a-rediger"]');
  await texte(A, '.vide', /Aucune fiche avec ce statut/);
  await A.click('[data-act="filtre"][data-v="publie"]');
  await A.waitForSelector('.fiche');
  assert.match((await outil(['rediger', id, fichier])).message, /déjà publiée/);
  step('Publié avec lien, filtres, fiche publiée protégée');

  // --- Hors ligne : l'application se rouvre
  await A.evaluate(() => navigator.serviceWorker.ready);
  await A.reload(); await A.waitForSelector('.fiche');
  await A.context().setOffline(true);
  await A.reload();
  await A.waitForSelector('.fiche');
  await A.context().setOffline(false);
  step('Hors ligne : l’application se rouvre avec les fiches');

  // --- Erreurs de l'outil
  assert.match((await outil(['voir', 'inconnue'])).message, /introuvable/);
  assert.match((await outil(['liste'], { VINTED_CODE: '' })).message, /VINTED_CODE/);
  assert.equal((await outil(['liste'], { VINTED_CODE: CODE + 'X' })).fiches.length, 0);

  // --- Règles : sans connexion ou avec un code trop court, rien ; les autres applis marchent toujours
  const fs = 'http://127.0.0.1:8080/v1/projects/liste-courses-867a9/databases/(default)/documents/';
  const jeton = JSON.parse(readFileSync(join(TMP, '.config/vinted-assistants/session.json'))).idToken;
  const get = (p, auth = true) => fetch(fs + p, auth ? { headers: { Authorization: 'Bearer ' + jeton } } : {}).then(r => r.status);
  assert.equal(await get(`familles/${CODE}/vinted/${id}`), 200);
  assert.equal(await get(`familles/${CODE}/vinted/${id}`, false), 403);
  assert.equal(await get(`familles/${CODE}/vinted_photos/${apres.photos[0].id}`, false), 403);
  assert.equal(await get('familles/ABC/vinted'), 403);
  assert.equal(await get(`familles/${CODE}/inconnue`), 403);
  for (const c of ['articles', 'photos', 'bebe', 'budget', 'garage']) assert.equal(await get(`familles/${CODE}/${c}`), 200, c);
  for (const c of ['touge', 'cendre']) assert.equal(await get(`groupes/${CODE}/${c}`), 200, c);
  step('Règles : accès refusé sans connexion, autres applications intactes');

  // --- Suppression : la fiche et ses photos
  await B.click('[data-act="supprimer"]');
  await B.click('[data-act="supprimer-oui"]');
  await texte(B, '.vide', /Aucune fiche/);
  for (const p of vu.fiche.photos) assert.equal(await get(`familles/${CODE}/vinted_photos/${p.id}`), 404);
  step('Suppression : fiche et photos effacées');

  const vraies = errors.filter(e => !/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch|Could not reach Cloud Firestore|WebChannel|offline/i.test(e));
  assert.deepEqual(vraies, []);
  console.log('\nTous les scénarios passent.');
} finally {
  await browser.close();
}
