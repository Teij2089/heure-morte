// Test de bout en bout de « Notre maison » : deux téléphones + les trois anciennes applications,
// sur les émulateurs Firebase (jamais la vraie base). Prérequis (voir notre-maison/README.md) :
//   1. cd notre-frigo && npx firebase-tools@14 emulators:start --only auth,firestore --project liste-courses-867a9
//   2. python3 -m http.server 8000 --directory docs
//   3. node notre-maison/tests/e2e.mjs [dossier-captures]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const BASE = 'http://localhost:8000';
const CODE = 'TEST-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const step = m => console.log('✔ ' + m);
const shot = async (p, f) => { if (SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: `${SHOTS}/${f}.png` }); } };

function watch(page, name) {
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(`${name} : ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_FAILED|Could not reach Cloud Firestore/.test(m.text())) errors.push(`${name} console : ${m.text()}`); });
  return page;
}
async function phone(name, device) {
  const ctx = await browser.newContext({ ...device, locale: 'fr-FR', deviceScaleFactor: SHOTS ? 2 : 1 });
  // Aucune requête vers les vrais serveurs Google.
  await ctx.route(u => /(^|\.)(googleapis\.com|firebaseio\.com|google\.com)$/.test(u.hostname), r => r.abort());
  return watch(await ctx.newPage(), name);
}
const oldApp = async (like, app) => { const p = watch(await like.context().newPage(), app); await p.goto(`${BASE}/${app}/?emulateur=1&famille=${CODE}`); return p; };

// Lecture directe de la base de l'émulateur.
const FS = `http://127.0.0.1:8080/v1/projects/liste-courses-867a9/databases/(default)/documents/familles/${CODE}`;
const plain = v => 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain)
  : 'integerValue' in v ? +v.integerValue : 'nullValue' in v ? null : Object.values(v)[0];
async function db(col) {
  const r = await (await fetch(`${FS}/${col}?pageSize=300`, { headers: { Authorization: 'Bearer owner' } })).json();
  return (r.documents || []).map(d => ({ id: d.name.split('/').pop(), ...plain({ mapValue: { fields: d.fields } }) }));
}
async function until(fn, what) {
  for (let i = 0; i < 60; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 150)); }
  assert.fail('Attendu : ' + what);
}
const art = (p, name) => p.locator('#courses-list .art', { has: p.locator('.art-name', { hasText: new RegExp(`^${name}$`) }) });
const prod = (p, name) => p.locator('#frigo-list .item', { has: p.locator('.item-name', { hasText: new RegExp(`^${name}$`) }) });
const tab = (p, t) => p.click(`#tabbar [data-tab="${t}"]`);
const toast = (p, re) => p.locator('#toast', { hasText: re }).waitFor();
const closed = p => p.waitForSelector('#sheet', { state: 'hidden' });
const inDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

async function addArticle(p, name, { price, qty, store } = {}) {
  await p.fill('#add-input', name);
  await p.press('#add-input', 'Enter');
  if (price) await p.fill('#f-price', price);
  if (qty) await p.fill('#f-qty', qty);
  if (store) await p.fill('#f-store', store);
  await p.click('#art-form [type=submit]');
  await closed(p);
}
async function addProduct(p, name, { qty, unit, date } = {}) {
  await p.click('#btn-add-product');
  await p.fill('#p-name', name);
  if (unit) await p.click(`#p-form [data-unit="${unit}"]`);
  if (qty) await p.fill('#p-qty', qty);
  if (date) await p.fill('#p-expiry', date);
  await p.click('#p-form [type=submit]');
  await closed(p);
}

try {
  // ---------- Données créées par les ANCIENNES applications ----------
  const A = await phone('Android', devices['Pixel 7']);
  const oldCourses = await oldApp(A, 'courses');
  await oldCourses.fill('#add-input', 'Café');
  await oldCourses.press('#add-input', 'Enter');
  await oldCourses.fill('#f-price', '3,50');
  await oldCourses.fill('#f-store', 'Lidl');
  await oldCourses.click('#item-form [type=submit]');
  const oldRecettes = await oldApp(A, 'recettes');
  await oldRecettes.click('[data-act="examples"]');
  await oldRecettes.waitForFunction(() => document.querySelectorAll('.rcard').length === 4);
  const oldFrigo = await oldApp(A, 'frigo');
  await oldFrigo.click('#btn-add');
  await oldFrigo.fill('#p-name', 'Farine');
  await oldFrigo.click('#p-unit [data-unit="kg"]');
  await oldFrigo.fill('#p-qty', '1');
  await oldFrigo.click('#p-form [type=submit]');
  await until(async () => (await db('recettes')).length === 4 && (await db('inventaire')).length === 1 && (await db('articles')).length === 1, 'données des anciennes applis');
  const before = {};
  for (const c of ['articles', 'memoire', 'recettes', 'inventaire', 'habitudes', 'historique']) before[c] = await db(c);
  step('Anciennes applis : un article, un produit et 4 recettes enregistrés');

  // ---------- Premier lancement ----------
  await A.goto(`${BASE}/maison/?emulateur=1`);
  assert.equal(await A.textContent('#join-found .code-box'), CODE);
  assert.match(await A.textContent('#join-version'), /version \d+\.\d+\.\d+/);
  await shot(A, '01-premier-lancement');
  await A.click('#join-found [data-use]');
  await art(A, 'Café').waitFor();
  assert.match(await art(A, 'Café').textContent(), /Lidl.*3,50/s);
  await tab(A, 'frigo');
  await prod(A, 'Farine').waitFor();
  await tab(A, 'recettes');
  await A.waitForFunction(() => document.querySelectorAll('#recipe-list .rcard').length === 4);
  for (const c of Object.keys(before)) assert.deepEqual(await db(c), before[c], c + ' modifié par la simple ouverture');
  step('Android : code retrouvé, toutes les données présentes, rien de modifié en base');

  const B = await phone('iPhone', devices['iPhone 14']);
  await B.goto(`${BASE}/maison/?emulateur=1`);
  await B.fill('#join-code', 'abc');
  await B.click('#form-join [type=submit]');
  await B.waitForSelector('#join-error:not([hidden])');
  await B.fill('#join-code', CODE.toLowerCase());
  await B.click('#form-join [type=submit]');
  await art(B, 'Café').waitFor();
  assert.ok(B.url().includes('famille=' + CODE), 'le code reste dans l’adresse (icône iPhone)');
  step('iPhone : code tapé à la main, même liste');

  // ---------- Courses ----------
  await tab(A, 'courses');
  await addArticle(A, 'lait', { price: '1,20', qty: '2', store: 'Leclerc' });
  await art(B, 'Lait').waitFor();
  assert.match(await B.textContent('#total-value'), /5,90/);
  await B.click('.chip:has-text("Leclerc")');
  assert.match(await B.textContent('#total-value'), /2,40/);
  assert.equal(await B.locator('#courses-list .art').count(), 1);
  await B.click('.chip:has-text("Tous")');
  await B.click('#totals');
  assert.match(await B.textContent('.totals-table'), /Leclerc.*2,40.*Lidl.*3,50|Lidl.*3,50.*Leclerc.*2,40/s);
  await B.click('#sheet [data-close]');
  await closed(B);
  await addArticle(A, 'laits');
  await toast(A, /déjà dans la liste/);
  assert.equal((await db('articles')).length, 2);
  step('Courses : ajout vu en direct, totaux par magasin, pas de doublon');

  await art(B, 'Café').locator('[data-act="delete"]').click();
  await B.click('#toast button');
  await until(async () => (await db('articles')).some(a => a.name === 'Café' && a.price === 3.5), 'article restauré');
  await B.fill('#add-input', 'ca');
  await B.waitForSelector('[data-known="cafe"]');
  await B.fill('#add-input', '');
  await art(A, 'Lait').locator('[data-act="edit"]').click();
  await A.fill('#f-price', '1,10');
  await shot(A, '02-article');
  await A.click('#art-form [type=submit]');
  await closed(A);
  await until(async () => (await db('memoire')).some(m => m.id === 'lait' && m.price === 1.1 && m.store === 'Leclerc' && m.count === 1), 'mémoire du prix');
  step('Courses : suppression annulée, suggestions, dernier prix retenu');

  // ---------- Courses → frigo ----------
  await art(A, 'Lait').locator('[data-act="toggle"]').click();
  await A.click('#toast button:has-text("Ranger au frigo")');
  await toast(A, /rangé/);
  await tab(B, 'frigo');
  await prod(B, 'Lait').waitFor();
  await tab(A, 'courses');
  await art(A, 'Café').locator('[data-act="toggle"]').click();
  await B.click('[data-act="inbox"]');
  assert.equal(await B.locator('#sheet .use-row').count(), 1);
  await shot(B, '03-ranger');
  await B.click('#in-ok');
  await prod(B, 'Café').waitFor();
  await A.click('[data-act="clear"]');
  await A.click('#clear-ok');
  await toast(A, /retirés/);
  await until(async () => !(await db('articles')).length, 'liste vidée');
  assert.equal((await db('memoire')).length, 2);
  step('Article coché → rangé au frigo (un tap, ou en groupe), puis liste vidée');

  // ---------- Frigo ----------
  await tab(A, 'frigo');
  await addProduct(A, 'Œufs', { qty: '6', date: inDays(2) });
  await addProduct(A, 'Beurre', { qty: '20', unit: 'g', date: inDays(0) });
  await prod(B, 'Œufs').waitFor();
  assert.match(await prod(B, 'Beurre').getAttribute('class'), /lvl-red/);
  assert.equal(await B.textContent('#badge-frigo'), '2');
  await prod(B, 'Œufs').locator('[data-act="plus"]').click();
  await A.waitForFunction(() => document.querySelector('#frigo-list').textContent.includes('7 pièces'));
  await prod(B, 'Œufs').locator('[data-act="minus"]').click();
  await A.waitForFunction(() => document.querySelector('#frigo-list').textContent.includes('6 pièces'));
  await shot(A, '04-frigo');
  await A.click('#frigo-seg button:has-text("À finir vite")');
  assert.equal(await A.locator('#frigo-list .item').count(), 2);
  await shot(A, '05-vite');
  await prod(A, 'Beurre').locator('[data-act="done"]').click();
  await A.click('#fin-undo');
  await toast(A, /Remis/);
  await prod(A, 'Beurre').waitFor();
  await prod(A, 'Beurre').locator('[data-pick]').click();
  await A.click('[data-act="send-picks"]');
  await toast(A, /« Beurre » ajouté/);
  assert.deepEqual((await db('articles')).map(a => [a.name, a.category]), [['Beurre', 'frais']]);
  step('Frigo : dates, urgences, + et −, fini / annuler, envoi vers les courses');

  // ---------- Recettes ↔ stock ↔ courses ----------
  await tab(A, 'recettes');
  await A.click('#recettes-seg button:has-text("Avec ce qu’on a")');
  assert.match(await A.locator('#recipe-list .rcard-name').first().textContent(), /Crêpes/);
  await shot(A, '06-avec-stock');
  await A.click('.rcard:has-text("Crêpes")');
  const line = n => A.locator('.ing-list li', { hasText: n });
  assert.match(await line('farine').textContent(), /En stock/);
  assert.match(await line('beurre').textContent(), /Pas assez.*sur la liste/s);
  await shot(A, '07-recette');
  const listBefore = await db('articles');
  await A.click('[data-act="shopping"]');
  assert.equal(await A.locator('#sheet .pick[data-key="farine"]').getAttribute('aria-pressed'), 'false', 'en stock : décoché');
  await A.click('#sheet .pick[data-key="farine"]');
  await shot(A, '08-choisir');
  await A.click('#sheet [data-do="send"]');
  await toast(A, /ajouté/);
  const farine = (await db('articles')).filter(a => a.name === 'Farine');
  assert.equal(farine.length, 1);
  assert.equal(farine[0].recettes[0].name, 'Crêpes de mamie');
  assert.equal((await db('articles')).filter(a => a.name === 'Beurre').length, 1, 'pas de doublon');
  await A.click('#toast button');
  await until(async () => same(await db('articles'), listBefore), 'envoi annulé, liste comme avant');
  step('Recette : ingrédients en stock signalés, envoi sans doublon, annulation exacte');

  await A.click('[data-act="back"]');
  await A.click('#recettes-seg button:has-text("Tout le carnet")');
  await A.locator('#recipe-list .rcard', { hasNotText: 'Crêpes' }).first().click();
  await A.waitForSelector('[data-act="send-missing"]:not([disabled])');
  await A.click('[data-act="send-missing"]');
  await toast(A, /ajoutés/);
  const n1 = (await db('articles')).length;
  assert.ok(n1 > 1);
  await A.waitForSelector('[data-act="send-missing"][disabled]');
  await oldCourses.bringToFront();
  await oldCourses.waitForFunction(n => document.querySelectorAll('.item').length === n, n1);
  await A.bringToFront();
  step('« Ajouter ce qui manque » : visible aussi dans l’ancienne appli « Nos courses »');

  await A.click('[data-act="back"]');
  await A.click('.rcard:has-text("Crêpes")');
  await A.click('[data-act="cooked"]');
  await shot(A, '09-cuisinee');
  await A.click('#cook-ok');
  await A.click('#sheet [data-close]:has-text("Non merci"), #sheet [data-close]:has-text("OK")');
  await closed(A);
  await until(async () => (await db('inventaire')).some(i => i.name === 'Farine' && i.qty === 0.75), 'farine à 0,75 kg');
  assert.ok(!(await db('inventaire')).some(i => i.name === 'Beurre'), 'beurre épuisé');
  assert.ok((await db('historique')).some(h => h.name === 'Beurre' && h.reason === 'cuisine'));
  assert.equal((await db('recettes')).find(r => r.name === 'Crêpes de mamie').history.length, 1);
  await oldFrigo.bringToFront();
  await oldFrigo.waitForFunction(() => document.querySelector('#stock-list').textContent.includes('0,75 kg'));
  await A.bringToFront();
  step('« On l’a cuisinée » : stock diminué, date notée, vu aussi dans l’ancienne appli « Notre frigo »');

  // ---------- Note, mode cuisine, minuteur ----------
  await A.click('[data-rate="4"]');
  await A.fill('#name-in', 'Anthony');
  await A.click('#name-form [type=submit]');
  await until(async () => (await db('recettes')).find(r => r.name === 'Crêpes de mamie').ratings.Anthony === 4, 'note');
  await A.locator('.timer-btn').first().click();
  await A.waitForSelector('.tchip');
  await A.click('[data-act="cook"]');
  await A.click('[data-move="1"]');
  assert.match(await A.textContent('.cook-n'), /Étape 1/);
  await shot(A, '10-cuisine');
  await A.click('.tchip');
  await A.click('#sheet [data-stop]');
  await closed(A);
  await A.click('.cook-top [data-act="back"]');
  await A.waitForSelector('#screen-recipe:not([hidden])');
  step('Note, minuteur et mode cuisine');

  // ---------- Créer, modifier, supprimer une recette ----------
  await tab(B, 'recettes');
  await B.click('.fab:has-text("Recette")');
  await B.fill('#e-name', 'Soupe de courge');
  await B.locator('.n-in').nth(0).fill('800 g de courge');
  await B.locator('.n-in').nth(1).fill('1 oignon');
  await B.locator('.s-in').nth(0).fill('Cuire 25 minutes.');
  await shot(B, '11-editeur');
  await B.locator('.rtop [data-act="save"]').click();
  await B.waitForSelector('.rtitle:has-text("Soupe de courge")');
  let soupe = (await db('recettes')).find(r => r.name === 'Soupe de courge');
  assert.deepEqual(soupe.ingredients.map(i => [i.qty, i.unit, i.name]), [[800, 'g', 'Courge'], [1, '', 'Oignon']]);
  await B.click('[data-act="menu"]');
  await B.click('[data-m="edit"]');
  await B.fill('#e-notes', 'Avec de la crème');
  await B.goBack();      // sortie sans enregistrer : le brouillon est gardé
  await B.waitForSelector('#screen-recipe:not([hidden])');
  await B.click('[data-act="menu"]');
  await B.click('[data-m="edit"]');
  await B.click('[data-act="draft-use"]');
  await B.locator('.rtop [data-act="save"]').click();
  await until(async () => (await db('recettes')).find(r => r.name === 'Soupe de courge').notes === 'Avec de la crème', 'modification');
  soupe = (await db('recettes')).find(r => r.name === 'Soupe de courge');
  await B.waitForSelector('#screen-recipe:not([hidden])');
  await B.click('[data-act="menu"]');
  await B.click('[data-m="delete"]');
  await B.click('#del-yes');
  await toast(B, /supprimée/);
  await until(async () => (await db('recettes')).length === 4, 'supprimée');
  await B.click('#toast button');
  await until(async () => same((await db('recettes')).find(r => r.id === soupe.id), soupe), 'restaurée à l’identique');
  step('Recette créée, modifiée (brouillon retrouvé), supprimée puis restaurée');

  // ---------- Réglages ----------
  await tab(B, 'courses');
  await B.click('#screen-courses .btn-settings');
  assert.match(await B.textContent('#s-version'), /version \d+\.\d+\.\d+/);
  await B.click('[data-theme-opt="dark"]');
  await shot(B, '12-reglages');
  await B.click('#sheet [data-close]');
  await closed(B);
  await shot(B, '13-courses-sombre');
  step('Réglages : version visible, mode sombre');

  // ---------- Hors ligne ----------
  await B.evaluate(() => navigator.serviceWorker.ready);
  await B.waitForFunction(async () => { for (const k of await caches.keys()) if (k.startsWith('maison-')) return (await (await caches.open(k)).keys()).length > 20; return false; });
  await B.context().setOffline(true);
  await B.reload();
  await B.waitForSelector('#courses-list .art');
  await addArticle(B, 'Pain', { price: '1' });
  await art(B, 'Pain').waitFor();
  await tab(B, 'frigo');
  await prod(B, 'Farine').waitFor();
  assert.ok(!(await db('articles')).some(a => a.name === 'Pain'), 'rien envoyé hors ligne');
  await tab(A, 'courses');
  await addArticle(A, 'Pommes');
  await B.context().setOffline(false);
  await art(A, 'Pain').waitFor({ timeout: 40000 });
  await tab(B, 'courses');
  await art(B, 'Pommes').waitFor({ timeout: 40000 });
  await shot(A, '14-courses');
  step('Hors ligne : réouverture, ajout, puis synchronisation dans les deux sens');

  // ---------- Bouton « retour » ----------
  await art(A, 'Pain').locator('[data-act="edit"]').click();
  await A.goBack();
  await closed(A);
  assert.ok(await A.locator('#screen-courses').isVisible());
  // Aucun écran ne déborde en largeur, même sur petit téléphone et en grand texte.
  await A.setViewportSize({ width: 360, height: 640 });
  await A.evaluate(() => { document.documentElement.dataset.text = 'grand'; });
  const rid = encodeURIComponent((await db('recettes')).find(r => r.name === 'Crêpes de mamie').id);
  for (const h of ['courses', 'frigo', 'frigo/vite', 'frigo/termines', 'recettes', 'recettes/frigo', 'recettes/r/' + rid, 'recettes/modifier/' + rid, 'recettes/cuisine/' + rid]) {
    await A.evaluate(x => { location.hash = '#/' + x; }, h);
    await A.waitForTimeout(150);
    const over = await A.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 0, `#/${h} déborde de ${over}px`);
    const out = await A.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]) :is(.item, .art, .rcard) button')].filter(b => b.getBoundingClientRect().right > b.closest('.item, .art, .rcard').getBoundingClientRect().right + 1).length);
    assert.equal(out, 0, `#/${h} : bouton hors de sa carte`);
    await shot(A, 'petit-' + h.replace(/\/.*?(?=\/|$)/g, m => '-' + m.slice(1)).replace(/%/g, ''));
  }
  step('Bouton retour ; aucun débordement sur petit écran en grand texte');

  assert.deepEqual(errors, []);
  console.log('\nTout est bon.');
} catch (e) {
  console.error('✖', e.message, errors);
  let i = 0;
  for (const c of browser.contexts()) for (const p of c.pages()) if (p.url().includes('/maison/') && SHOTS) await p.screenshot({ path: `${SHOTS}/echec-${i++}.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
