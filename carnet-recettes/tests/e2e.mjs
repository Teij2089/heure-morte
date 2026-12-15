// Test de bout en bout : deux téléphones + « Nos courses », sur les émulateurs Firebase.
// Prérequis (voir carnet-recettes/README.md) :
//   1. cd carnet-recettes && npx firebase-tools emulators:start --only auth,firestore --project liste-courses-867a9
//   2. python3 -m http.server 8000 --directory docs
//   3. node carnet-recettes/tests/e2e.mjs [dossier-captures]
import { createRequire } from 'node:module';
// Playwright du projet (npm install) ou installé globalement (NODE_PATH).
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:8000';
const CODE = 'TEST-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const errors = [];
async function phone(name, device) {
  const ctx = await browser.newContext({ ...device, locale: 'fr-FR', deviceScaleFactor: SHOTS ? 2 : 1 });
  // Sécurité : aucune requête vers les vrais serveurs Google pendant les tests.
  await ctx.route(u => /(^|\.)(googleapis\.com|firebaseio\.com|google\.com)$/.test(u.hostname), r => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  return page;
}
const shot = async (page, file) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${file}.png` }); };
const step = msg => console.log('✔ ' + msg);

// --- Téléphone A (Android) : rejoint et ajoute les exemples
const A = await phone('Android', devices['Pixel 7']);
await A.goto(`${BASE}/recettes/?emulateur=1`);
await A.fill('#join-code', CODE);
await A.click('#form-join button[type=submit]');
await A.waitForSelector('[data-act="examples"]');
await A.click('[data-act="examples"]');
await A.waitForFunction(() => document.querySelectorAll('.rcard').length === 4);
step('A : 4 recettes d’exemple');

// --- Téléphone B (iPhone) : rejoint par lien et voit les mêmes recettes
const B = await phone('iPhone', devices['iPhone 14']);
await B.goto(`${BASE}/recettes/?emulateur=1&famille=${CODE}`);   // lien envoyé par A
await B.waitForFunction(() => document.querySelectorAll('.rcard').length === 4, null, { timeout: 15000 });
step('B : rejoint par lien, voit les 4 recettes');

// --- A crée une recette complète avec photo
await A.click('#btn-add');
await A.fill('#e-name', 'Tarte aux pommes de mamie');
await A.click('#e-cat [data-v="dessert"]');
await A.click('[data-origin="Mamie"]');
await A.fill('#e-serv', '6');
await A.fill('#e-prep', '20');
await A.fill('#e-cook', '40');
await A.click('[data-act="paste-ings"]');
await A.fill('#paste-in', '1 pâte brisée\n6 pommes\n80 g de sucre\n2 œufs\n20 cl de crème fraîche\n1 sachet de sucre vanillé');
await A.click('#paste-ok');
await A.waitForFunction(() => [...document.querySelectorAll('.n-in')].filter(i => i.value).length === 6);
// Saisie « intelligente » d'une ligne entière dans le champ nom
const lastIng = A.locator('[data-ing]').last();
await A.click('[data-act="add-ing"]');
await A.locator('[data-ing]').last().locator('.n-in').fill('50 g de beurre');
await A.locator('[data-ing]').last().locator('.n-in').blur();
assert.equal(await A.locator('[data-ing]').last().locator('.q-in').inputValue(), '50');
assert.equal(await A.locator('[data-ing]').last().locator('.u-in').inputValue(), 'g');
assert.equal(await A.locator('[data-ing]').last().locator('.n-in').inputValue(), 'Beurre');
const steps = A.locator('.s-in');
await steps.nth(0).fill('Préchauffer le four à 180 °C. Étaler la pâte dans le moule.');
await steps.nth(1).fill('Éplucher et couper les pommes, les disposer sur la pâte.');
await A.click('[data-act="add-step"]');
await A.locator('.s-in').nth(2).fill('Fouetter 10 secondes les œufs, la crème et les sucres, verser sur les pommes.');
await A.click('[data-act="add-step"]');
await A.locator('.s-in').nth(3).fill('Cuire 40 minutes.');
await A.setInputFiles('#e-photo', 'docs/recettes/icons/icon-512.png');
await A.waitForSelector('.photo-pick img');
assert.equal(await A.inputValue('#e-name'), 'Tarte aux pommes de mamie'); // conservé après la photo
await shot(A, '01-formulaire');
await A.locator('.form-actions [data-act="edit-save"]').click();
await A.waitForSelector('.rtitle');
assert.equal(await A.textContent('.rtitle'), 'Tarte aux pommes de mamie');
step('A : recette créée avec photo, ingrédients collés et saisie intelligente');

// --- B la voit arriver en temps réel
await B.waitForFunction(() => [...document.querySelectorAll('.rcard-name')].some(e => e.textContent.includes('Tarte aux pommes')), null, { timeout: 15000 });
step('B : la nouvelle recette apparaît en temps réel');

// --- Recherche par ingrédient et par catégorie
await B.fill('#search', 'lardons');
await B.waitForFunction(() => document.querySelectorAll('.rcard').length === 1 && document.querySelector('.rcard-hit'));
assert.match(await B.textContent('.rcard'), /Quiche/);
await B.fill('#search', 'mamie');
await B.waitForFunction(() => document.querySelectorAll('.rcard').length === 2);
await B.fill('#search', '');
await B.click('[data-cat="gouter"]');
await B.waitForFunction(() => document.querySelectorAll('.rcard').length === 2);
await B.click('[data-cat="all"]');
step('B : recherche par ingrédient, par origine et par catégorie');

// --- B ouvre la tarte, ajuste à 3 personnes, vérifie les quantités
await B.click('.rcard:has-text("Tarte aux pommes")');
await B.waitForSelector('#hero');
for (let i = 0; i < 3; i++) await B.click('[data-serv="-1"]');
const ings = await B.$$eval('.ing-list li', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
assert.ok(ings.some(t => t.startsWith('3 pommes')), ings.join(' | '));
assert.ok(ings.some(t => t.startsWith('40 g sucre') || t.startsWith('40 g de sucre') || t.includes('40 g')), ings.join(' | '));
assert.ok(ings.some(t => t.startsWith('½ pâte brisée')), ings.join(' | '));
await shot(B, '02-fiche-iphone');
step('B : quantités ajustées pour 3 personnes');

// --- B note la recette (prénom demandé une fois)
await B.click('[data-rate="5"]');
await B.fill('#name-in', 'Julie');
await B.click('#name-form button[type=submit]');
await B.waitForFunction(() => document.querySelectorAll('.star.on').length === 5);
step('B : note 5 étoiles en tant que Julie');

// --- B envoie dans la liste de courses (un tap)
await B.click('[data-act="send"]');
await B.waitForFunction(() => /🛒 .*ajouté/.test(document.querySelector('#toast')?.textContent || ''));
const toastB = await B.textContent('#toast');
step('B : envoi → ' + toastB.replace('Annuler', '').trim());

// --- « Nos courses » sur le téléphone A : les articles sont là, avec quantités et rayons
const C = await A.context().newPage();
C.on('pageerror', e => errors.push('Courses: ' + e.message));
await C.goto(`${BASE}/courses/?emulateur=1`);
await C.fill('#join-code', CODE);
await C.click('#form-join button[type=submit]');
await C.waitForFunction(() => document.querySelectorAll('.item').length >= 7, null, { timeout: 15000 });
const items = await C.$$eval('.item', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
assert.ok(items.some(t => t.includes('Pommes') && t.includes('× 3')), items.join(' | '));
assert.ok(items.some(t => t.includes('Sucre') && t.includes('40 g')), items.join(' | '));
assert.ok(items.some(t => t.includes('Crème fraîche') && t.includes('10 cl')), items.join(' | '));
const cats = await C.$$eval('.cat-title', els => els.map(e => e.textContent));
assert.ok(cats.some(c => c.includes('Fruits')) && cats.some(c => c.includes('Frais')) && cats.some(c => c.includes('Épicerie')), cats.join(' | '));
await shot(C, '03-nos-courses');
step('Nos courses : ' + items.length + ' articles reçus, rangés par rayon');

// --- Anti-doublon : renvoyer la même recette ne change rien
await B.click('[data-act="send"]');
await B.waitForFunction(() => /déjà dans la liste/.test(document.querySelector('#toast')?.textContent || ''));
// …et une autre recette qui partage des œufs les additionne
await A.goto(`${BASE}/recettes/?emulateur=1#/r/exemple-crepes`);
await A.waitForSelector('.rtitle');
const before = await C.$$eval('.item', els => els.length);
await A.click('[data-act="send"]');
await A.waitForFunction(() => /🛒/.test(document.querySelector('#toast')?.textContent || ''));
await C.waitForFunction(n => document.querySelectorAll('.item').length > n, before);
const after = await C.$$eval('.item', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
const oeufs = after.filter(t => /Œufs/.test(t));
assert.equal(oeufs.length, 1, after.join(' | '));
assert.match(oeufs[0], /× 5/);      // 1 (tarte pour 3) + 4 (crêpes)
assert.ok(!after.some(t => /^.?Sel/.test(t.replace(/^✓/, ''))), 'le sel ne part pas');
step('Anti-doublon : pas de doublon, œufs additionnés (' + oeufs[0] + ')');

// --- Liste de courses détaillée (feuille) : décocher puis partager
await A.click('[data-act="shopping"]');
await A.waitForSelector('.shop-line');
await shot(A, '04-liste-par-rayon');
await A.keyboard.press('Escape');
await A.waitForSelector('#sheet', { state: 'hidden' });

// --- Favori sur A, visible sur B
await A.goto(`${BASE}/recettes/?emulateur=1#/r/exemple-quiche`);
await A.waitForSelector('.rtitle');
await A.click('[data-act="fav"]');
await B.goto(`${BASE}/recettes/?emulateur=1#/`);
await B.waitForSelector('.rcard');
await B.click('[data-cat="fav"]');
await B.waitForFunction(() => document.querySelectorAll('.rcard').length === 1 && document.querySelector('.rcard').textContent.includes('Quiche'), null, { timeout: 15000 });
step('Favori ajouté sur A, visible sur B');

// --- Mode cuisine sur B : étapes, minuteur, historique
await B.click('[data-cat="all"]');
await B.click('.rcard:has-text("Tarte aux pommes")');
await B.click('[data-act="cook"]');
await B.waitForSelector('.cook-main');
await B.click('.shop-line >> nth=0');
await B.click('[data-act="cook-next"]');
assert.match(await B.textContent('.cook-step-n'), /Étape 1 sur 4/);
await B.click('[data-act="cook-next"]');
await B.click('[data-act="cook-next"]');
assert.match(await B.textContent('.cook-text'), /Fouetter 10 secondes/);
await shot(B, '05-mode-cuisine');
await B.click('.cook-timer');
await B.waitForSelector('#timer-bar .tchip');
await B.waitForSelector('#alarm:not([hidden])', { timeout: 20000 });
await shot(B, '06-alarme');
await B.click('#alarm-stop');
await B.waitForSelector('#timer-bar', { state: 'hidden' });
step('Mode cuisine : minuteur de l’étape 3 → alarme → arrêt');
await B.click('[data-act="cook-next"]');
await B.click('[data-act="cook-next"]');
await B.click('[data-act="cook-done"]');
await B.waitForSelector('.history li');
assert.match(await B.textContent('.history'), /Julie/);
await A.goto(`${BASE}/recettes/?emulateur=1#/`);
await A.waitForFunction(() => [...document.querySelectorAll('.rcard')].some(c => c.textContent.includes('Tarte') && c.textContent.includes('🍳 1×')), null, { timeout: 15000 });
await shot(A, '07-accueil-android');
step('Historique : « cuisinée » sur B, visible sur A');

// --- Modification et suppression avec annulation
await A.click('.rcard:has-text("Velouté")');
await A.click('[data-act="menu"]');
await A.click('[data-m="delete"]');
await A.click('#del-yes');
await A.waitForFunction(() => !document.querySelector('.rtitle') && document.querySelectorAll('.rcard').length === 4);
await A.click('#toast button');
await A.waitForFunction(() => document.querySelectorAll('.rcard').length === 5, null, { timeout: 10000 });
step('Suppression puis « Annuler » : recette restaurée');

// --- Mode sombre
await A.click('#btn-settings');
await A.click('[data-theme="dark"]');
await A.click('#sheet [data-close]');
await shot(A, '08-sombre');
assert.equal(await A.evaluate(() => document.documentElement.dataset.theme), 'dark');
step('Mode sombre');

// --- Hors ligne : l'application se rouvre (service worker)
await B.context().setOffline(true);
await B.reload();
await B.waitForSelector('.rtitle', { timeout: 15000 });          // fiche « Tarte aux pommes » rouverte
assert.match(await B.textContent('.rtitle'), /Tarte aux pommes/);
step('Hors ligne : l’application se rouvre avec les recettes');

await browser.close();
const real = errors.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|net::|WebChannelConnection|Could not reach Cloud Firestore|offline/i.test(e));
if (real.length) { console.log('Erreurs :\n' + real.join('\n')); process.exit(1); }
console.log('\nTous les scénarios passent (code ' + CODE + ').');
