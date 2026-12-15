// Test de bout en bout : deux téléphones + « Nos courses » + « Nos recettes », sur les émulateurs Firebase.
// Prérequis (voir notre-frigo/README.md) :
//   1. cd notre-frigo && npx firebase-tools emulators:start --only auth,firestore --project liste-courses-867a9
//   2. python3 -m http.server 8000 --directory docs
//   3. node notre-frigo/tests/e2e.mjs [dossier-captures]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';

const BASE = 'http://localhost:8000';
const RULES_URL = 'http://127.0.0.1:8080/emulator/v1/projects/liste-courses-867a9:securityRules';
const CODE = 'TEST-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const today = new Date();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const browser = await chromium.launch();
const errors = [];
async function phone(name, device) {
  const ctx = await browser.newContext({ ...device, locale: 'fr-FR', deviceScaleFactor: SHOTS ? 2 : 1 });
  // Sécurité : aucune requête vers les vrais serveurs Google pendant les tests.
  await ctx.route(u => /(^|\.)(googleapis\.com|firebaseio\.com|google\.com)$/.test(u.hostname), r => r.abort());
  const page = await ctx.newPage();
  watch(page, name);
  return page;
}
function watch(page, name) {
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => {
    if (m.type() === 'error' && !/permission-denied|PERMISSION_DENIED|Missing or insufficient|false for '(list|get|create|update|delete)'/.test(m.text())) errors.push(`${name} console: ${m.text()}`);
  });
}
const shot = async (page, file) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${file}.png` }); };
const step = msg => console.log('✔ ' + msg);
const texts = (page, sel) => page.$$eval(sel, els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
const item = (page, name) => page.locator('#stock-list .item', { has: page.locator('.item-name', { hasText: new RegExp('^' + name + '$') }) });
const waitToast = (page, re) => page.waitForFunction(r => new RegExp(r).test(document.querySelector('#toast')?.textContent || ''), re.source);

async function addProduct(page, { name, qty, unit, loc, date, expectCat, expectLoc }) {
  await page.click('#btn-add');
  await page.waitForSelector('#p-name');
  await page.fill('#p-name', name);
  if (expectCat) assert.equal(await page.getAttribute('#p-cat .cat-opt.on', 'data-cat'), expectCat, name + ' : catégorie');
  if (expectLoc) assert.equal(await page.getAttribute('#p-loc button.on', 'data-loc'), expectLoc, name + ' : emplacement');
  if (unit) await page.click(`#p-unit [data-unit="${unit}"]`);
  if (qty !== undefined) await page.fill('#p-qty', String(qty));
  if (loc) await page.click(`#p-loc [data-loc="${loc}"]`);
  if (date) await page.fill('#p-expiry', date);
  await page.click('#p-form button[type=submit]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
}

// --- Téléphone A (Android) : rejoint avec le code
const A = await phone('Android', devices['Pixel 7']);
await A.goto(`${BASE}/frigo/?emulateur=1`);
await A.fill('#join-code', CODE);
await A.click('#form-join button[type=submit]');
await A.waitForSelector('text=L’inventaire est vide');
step('A : inventaire vide');

// --- A remplit l'inventaire (catégorie et emplacement devinés)
const in2 = new Date(today); in2.setDate(in2.getDate() + 2);
await addProduct(A, { name: 'Lait', qty: '1', unit: 'l', date: iso(in2), expectCat: 'laitiers', expectLoc: 'frigo' });
await addProduct(A, { name: 'Steak haché', qty: 2, date: iso(today), expectCat: 'viandes', expectLoc: 'frigo' });
await addProduct(A, { name: 'Farine', qty: 1, unit: 'kg', expectCat: 'epicerie', expectLoc: 'placard' });
await addProduct(A, { name: 'Œufs', qty: 6, expectCat: 'laitiers' });
await addProduct(A, { name: 'Petits pois surgelés', expectCat: 'surgeles', expectLoc: 'congel' });
await A.waitForFunction(() => document.querySelectorAll('#stock-list .item').length === 5);
const titles = await texts(A, '.loc-title');
assert.deepEqual(titles.map(t => t.split(' ')[1]), ['Frigo', 'Congélateur', 'Placards']);
assert.match(await item(A, 'Steak haché').getAttribute('class'), /lvl-red/);
assert.match(await item(A, 'Lait').getAttribute('class'), /lvl-orange/);
assert.equal(await item(A, 'Steak haché').locator('.badge').textContent(), 'Aujourd’hui');
assert.equal(await A.textContent('#tab-badge'), '2');
await shot(A, '01-stock-android');
step('A : 5 produits, rangés par emplacement, codes couleur rouge / orange');

// --- Produits fréquents : le même produit ressaisi reprend ses habitudes
await A.click('#btn-add');
await A.fill('#p-name', 'lait');
await A.waitForSelector('#p-habit:not([hidden])');
assert.equal(await A.getAttribute('#p-unit button.on', 'data-unit'), 'l');
await A.click('[data-close]');
await A.waitForSelector('#sheet', { state: 'hidden' });
step('A : « lait » reconnu, unité et emplacement habituels proposés');

// --- Téléphone B (iPhone) : rejoint par lien, voit tout, modifie en un tap
const B = await phone('iPhone', devices['iPhone 14']);
await B.goto(`${BASE}/frigo/?emulateur=1&famille=${CODE}`);
await B.waitForFunction(() => document.querySelectorAll('#stock-list .item').length === 5, null, { timeout: 15000 });
await item(B, 'Œufs').locator('[data-act="minus"]').click();
await A.waitForFunction(() => [...document.querySelectorAll('#stock-list .item')].some(e => e.textContent.includes('Œufs') && e.textContent.includes('5 pièces')));
step('B : rejoint par lien ; « − » sur les œufs → 5 pièces, vu en direct sur A');

// --- Recherche et filtres
await B.fill('#q', 'petits');
assert.equal(await B.locator('#stock-list .item').count(), 1);
await B.fill('#q', '');
await B.click('[data-filter="soon"]');
assert.equal(await B.locator('#stock-list .item').count(), 2);
await B.click('[data-filter="placard"]');
assert.equal(await B.locator('#stock-list .item').count(), 1);
await B.click('[data-filter="all"]');
step('B : recherche et filtres (bientôt périmés, placards)');

// --- À utiliser vite
await B.click('[data-tab="vite"]');
await B.waitForSelector('.section-title');
const sections = await texts(B, '.section-title');
assert.ok(sections[0].startsWith('Aujourd’hui') && sections[1].startsWith('Dans les 3 jours'), sections.join(' | '));
await shot(B, '02-vite-iphone');
step('B : écran « À utiliser vite » : ' + sections.join(', '));

// --- Terminé → proposer la liste de courses
await item(A, 'Steak haché').locator('[data-act="done"]').click();
await A.waitForSelector('#fin-add');
await shot(A, '03-termine');
await A.click('#fin-add');
await waitToast(A, /ajouté à la liste de courses/);
assert.equal(await item(A, 'Steak haché').count(), 0);
step('A : steak terminé, sorti de l’inventaire, envoyé dans la liste de courses');

// --- Envoi groupé depuis « À utiliser vite », sans doublon
await B.click('[data-pick]:has-text("Lait")');
await B.click('[data-act="send-picks"]');
await waitToast(B, /ajouté à la liste de courses/);
await item(A, 'Lait').locator('[data-act="send"]').click();
await waitToast(A, /déjà dans la liste de courses/);
step('B : lait envoyé depuis « À utiliser vite » ; renvoyé depuis A → « déjà dans la liste »');

// --- « Nos courses » : articles reçus au bon format
const C = await A.context().newPage();
watch(C, 'Courses');
await C.goto(`${BASE}/courses/?emulateur=1&famille=${CODE}`);
await C.waitForFunction(() => document.querySelectorAll('.item').length === 2, null, { timeout: 15000 });
const courses = await texts(C, '.cat');
assert.ok(courses.some(t => t.includes('Viandes') && t.includes('Steak haché')), courses.join(' | '));
assert.ok(courses.some(t => t.includes('Frais') && t.includes('Lait')), courses.join(' | '));
step('Nos courses : « Steak haché » (Viandes) et « Lait » (Frais) reçus');

// --- Courses → frigo : cocher propose de ranger
await C.locator('.item', { hasText: 'Steak haché' }).locator('[data-act="toggle"]').click();
await C.waitForSelector('.toast-btn:has-text("Ranger au frigo")');
await shot(C, '04-courses-ranger');
await C.click('.toast-btn');
await C.waitForFunction(() => /rangé/.test(document.querySelector('#toast')?.textContent || ''));
await C.waitForSelector('.item:has-text("🧊 rangé")');
await A.waitForFunction(() => [...document.querySelectorAll('#stock-list .item')].some(e => e.textContent.includes('Steak haché') && e.textContent.includes('des courses')));
step('Nos courses : article coché → « 🧊 Ranger au frigo » → de retour dans l’inventaire');

// --- Article coché sans le ranger : proposé dans « Notre frigo »
await C.fill('#add-input', 'Pommes de terre');
await C.press('#add-input', 'Enter');
await C.click('#item-form button[type=submit]');
await C.locator('.item', { hasText: 'Pommes de terre' }).locator('[data-act="toggle"]').click();
await A.waitForSelector('[data-act="inbox"]');
await A.click('[data-act="inbox"]');
await A.waitForSelector('#in-ok');
assert.equal(await A.getAttribute('.use-row [data-inloc].on', 'data-inloc'), 'placard');
await shot(A, '05-ranger-courses');
await A.click('#in-ok');
await A.waitForFunction(() => !document.querySelector('[data-act="inbox"]'));
assert.equal(await item(A, 'Pommes de terre').count(), 1);
step('A : « 1 article coché » → Ranger → pommes de terre dans les placards');

// --- Nos recettes : exemples, puis « Qu'est-ce qu'on peut cuisiner ? »
const R = await A.context().newPage();
watch(R, 'Recettes');
await R.goto(`${BASE}/recettes/?emulateur=1&famille=${CODE}`);
await R.waitForSelector('[data-act="examples"]');
await R.click('[data-act="examples"]');
await R.waitForFunction(() => document.querySelectorAll('.rcard').length === 4);
await A.click('[data-tab="cuisiner"]');
await A.waitForSelector('.rcard');
const recipes = await texts(A, '.rcard-name');
assert.equal(recipes[0], 'Crêpes de mamie', recipes.join(' | '));
await shot(A, '06-cuisiner');
step('A : recettes classées, « Crêpes de mamie » en tête');

await A.click('.rcard:has-text("Crêpes de mamie")');
await A.waitForSelector('.ing-lines');
const lines = await texts(A, '.ing-lines li');
assert.ok(lines.some(t => t.includes('farine') && t.includes('En stock')), lines.join(' | '));
assert.ok(lines.some(t => t.includes('beurre') && t.includes('Pas en stock')), lines.join(' | '));
assert.ok(lines.some(t => t.includes('sel') && t.includes('toujours')), lines.join(' | '));
await shot(A, '07-recette');
await A.click('[data-act="send-missing"]');
await waitToast(A, /ingrédients? envoyés? dans la liste de courses/);
await C.waitForSelector('.item:has-text("Beurre")');
const beurre = await C.locator('.item', { hasText: 'Beurre' }).textContent();
assert.match(beurre, /50 g/);
assert.match(beurre, /Crêpes de mamie/);
const nBefore = await C.locator('.item').count();
await A.click('[data-act="send-missing"]');
await waitToast(A, /déjà dans la liste de courses/);
assert.equal(await C.locator('.item').count(), nBefore);
step('A : manquants envoyés (« Beurre · 50 g · 🍳 Crêpes de mamie ») ; 2ᵉ envoi → aucun doublon');

// --- J'ai cuisiné : confirmation, ajustement, décrément
await A.click('[data-act="cooked"]');
await A.waitForSelector('#cook-ok');
const rows = await texts(A, '.use-row');
assert.ok(rows.some(t => t.startsWith('Farine') && t.includes('il restera 0,75 kg')), rows.join(' | '));
assert.ok(rows.some(t => t.startsWith('Lait') && t.includes('il restera 0,5 L')), rows.join(' | '));
assert.ok(rows.some(t => t.startsWith('Œufs') && t.includes('il restera 1 pièce')), rows.join(' | '));
// Ajustement à la main : 3 œufs au lieu de 4
await A.locator('.use-row', { hasText: 'Œufs' }).locator('.use-in').fill('3');
await shot(A, '08-cuisine');
await A.click('#cook-ok');
await waitToast(A, /Inventaire mis à jour/);
await A.click('[data-tab="stock"]');
await A.waitForFunction(() => [...document.querySelectorAll('#stock-list .item')].some(e => e.textContent.includes('Farine') && e.textContent.includes('0,75 kg')));
assert.match(await item(A, 'Œufs').textContent(), /2 pièces/);
assert.match(await item(A, 'Lait').textContent(), /0,5 L/);
// Historique de la recette dans « Nos recettes »
await R.click('.rcard:has-text("Crêpes de mamie")');
await R.waitForSelector('.history li');
step('A : « J’ai cuisiné » → farine 0,75 kg, œufs 2, lait 0,5 L ; date notée dans « Nos recettes »');

// --- Produits terminés : renvoi groupé et remise en stock
await A.click('[data-tab="termines"]');
await A.waitForSelector('[data-hpick]');
const done = await texts(A, '[data-hpick]');
assert.ok(done.some(t => t.includes('Steak haché')), done.join(' | '));
await shot(A, '09-termines');
step('A : écran « Terminés » : ' + done.length + ' produit(s)');

// --- Mode sombre
await B.click('#btn-settings');
await B.click('[data-theme="dark"]');
await B.click('[data-close]');
await B.click('[data-tab="stock"]');
await B.waitForSelector('#stock-list .item');
await shot(B, '10-stock-sombre');
assert.equal(await B.evaluate(() => document.documentElement.dataset.theme), 'dark');
step('B : mode sombre');

// --- Hors ligne : l'application s'ouvre et montre l'inventaire (service worker + cache Firestore)
await B.evaluate(() => navigator.serviceWorker.ready);
await B.reload();
await B.waitForSelector('#stock-list .item');
await B.context().setOffline(true);
await B.reload();
await B.waitForFunction(() => document.querySelectorAll('#stock-list .item').length >= 5, null, { timeout: 15000 });
await B.context().setOffline(false);
step('B : rouvert sans réseau → inventaire affiché');

// --- Règles Firebase pas encore publiées : message clair, pas d'écran vide
const oldRules = readFileSync(new URL('../../carnet-recettes/firestore.rules', import.meta.url), 'utf8')
  .replace(", 'inventaire', 'habitudes', 'historique'", '');
const newRules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const putRules = async content => {
  const r = await fetch(RULES_URL, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }) });
  assert.ok(r.ok, 'règles : ' + r.status);
};
await putRules(oldRules);
try {
  const D = await phone('Android-anciennes-règles', devices['Pixel 7']);
  await D.goto(`${BASE}/frigo/?emulateur=1&famille=${CODE}-X`);
  await D.waitForSelector('text=Accès refusé : publie les nouvelles règles Firebase (voir guide)', { timeout: 15000 });
  await shot(D, '11-regles-non-publiees');
  step('Anciennes règles : « Accès refusé : publie les nouvelles règles Firebase (voir guide) »');
  // Et « Nos courses » le dit aussi quand on essaie de ranger
  const E = await D.context().newPage();
  watch(E, 'Courses-anciennes-règles');
  await E.goto(`${BASE}/courses/?emulateur=1&famille=${CODE}-X`);
  await E.fill('#add-input', 'Yaourts');
  await E.press('#add-input', 'Enter');
  await E.click('#item-form button[type=submit]');
  await E.locator('.item', { hasText: 'Yaourts' }).locator('[data-act="toggle"]').click();
  await E.click('.toast-btn');
  await E.waitForFunction(() => /Accès refusé : publie les nouvelles règles Firebase/.test(document.querySelector('#toast')?.textContent || ''));
  step('Nos courses avec les anciennes règles : même message clair');
} finally {
  await putRules(newRules);
}

await browser.close();
const real = errors.filter(e => !/Failed to load resource|net::ERR|firebaseio|googleapis/.test(e));
if (real.length) { console.error('Erreurs JavaScript :\n' + real.join('\n')); process.exit(1); }
console.log('\nTout est bon ✅');
