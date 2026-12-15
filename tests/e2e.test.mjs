// Tests de bout en bout (Playwright + node:test) : partie complète, mauvaises accusations, modes 1/2/3 joueurs.
//   npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve } from '../src/build/serve.mjs';
import { chromium } from '../src/build/pw.mjs';
import { ROOT } from '../src/build/lib.mjs';

const PORT = 8123; const URL = `http://localhost:${PORT}/`;
let srv, browser;
before(async () => { srv = await serve(PORT); browser = await chromium.launch(); });
after(async () => { await browser.close(); srv.close(); });

async function newGame(players, profileIdx = 0) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.getByRole('link', { name: 'Commencer l’enquête' }).click();
  await page.click(`[data-n="${players}"]`);
  if (players > 1) await page.locator('[data-p]').nth(profileIdx).click();
  await page.getByRole('link', { name: 'Commencer l’acte' }).click();
  return { ctx, page, errors };
}
async function solve(page, id, answer) {
  await page.goto(URL + '#/z/' + id);
  if (Array.isArray(answer)) for (const a of answer) await page.check(`input[name=a][value="${a}"]`);
  else if (await page.locator('#ans').count()) await page.fill('#ans', answer);
  else await page.check(`input[name=a][value="${answer}"]`);
  await page.getByRole('button', { name: 'Valider' }).click();
}
async function leaveSignal(page) { await page.getByRole('link', { name: 'Commencer l’acte' }).click(); }
async function ask(page, sid, nodeText) { await page.goto(URL + '#/i/' + sid); await page.getByRole('button', { name: nodeText }).click(); }
async function present(page, sid, pid) { await page.goto(URL + '#/i/' + sid); await page.selectOption('#pres', pid); await page.click('#presBtn'); }
async function noOverflow(page) { return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); }

async function playToAct3(page) {
  // Acte I : téléphone via le clavier
  await page.goto(URL + '#/phone');
  for (const k of '0908') await page.click(`[data-k="${k}"]`);
  await page.getByRole('tab', { name: 'Messages' }).waitFor();
  assert.match(await page.textContent('main'), /23h30 au phare/);
  await solve(page, 'acte2', '2334');
  await page.getByText('Enveloppe 2').first().waitFor();
  await leaveSignal(page);
  // Acte II
  await solve(page, 'date', '15'); await page.getByText('Résolue').waitFor();
  await solve(page, 'maree', '0110'); await page.getByText('Résolue').waitFor();
  await page.goto(URL + '#/mail'); await page.fill('#pw', 'alcyone1978'); await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByText('Boîte de réception').waitFor();
  await solve(page, 'acte3', '1987');
  await page.getByText('Enveloppe 3').first().waitFor();
  await leaveSignal(page);
}

test('partie complète en solo jusqu’à la bonne accusation (score, épilogue, reprise)', async () => {
  const { ctx, page, errors } = await newGame(1);
  // Contenu verrouillé avant l'acte II
  await page.goto(URL + '#/p/B01'); assert.match(await page.textContent('main'), /scellée/);
  const dataJs = fs.readFileSync(ROOT + '/docs/data.js', 'utf8');
  assert.ok(!dataJs.includes('GH-418-KT') && !dataJs.includes('Rapport d’autopsie'), 'les contenus verrouillés sont chiffrés');
  // Mauvaise réponse
  await solve(page, 'acte2', '2330'); await page.getByText('Ce n’est pas la bonne réponse').waitFor();
  // Interrogatoire : pièce présentée trop tôt, puis contradiction
  await present(page, 'thomas', 'A11'); assert.match(await page.textContent('#chat'), /Mauvais moment/);
  await ask(page, 'thomas', 'Où étiez-vous hier soir ?');
  await present(page, 'thomas', 'A11'); assert.match(await page.textContent('#chat'), /Contradiction/);
  assert.match(await page.textContent('#chat'), /Aveu partiel/);
  await page.goto(URL + '#/i/thomas'); assert.ok(await page.getByRole('button', { name: 'Que s’est-il dit au phare ?' }).count(), 'question débloquée par l’aveu');

  await playToAct3(page);
  // Acte III : énigmes
  await solve(page, 'acces', 'quai'); await page.getByText('Résolue').waitFor();
  await solve(page, 'chiffre', 'serre'); await page.getByText('Résolue').waitFor();
  await solve(page, 'appel', 'cabinet'); await page.getByText('Résolue').waitFor();
  await solve(page, 'contra', ['A01', 'A02']); await page.getByText('Résolue').waitFor();
  await solve(page, 'borgne', 'GH-418-KT'); await page.getByText('Résolue').waitFor();
  // Interrogatoire du Dr Serre jusqu'à l'aveu partiel
  await ask(page, 'serre', 'Que faisiez-vous vendredi soir ?');
  await present(page, 'serre', 'C03'); await present(page, 'serre', 'C10'); await present(page, 'serre', 'C01');
  await ask(page, 'serre', 'Que s’est-il passé au phare à 1 h 15 ?');
  assert.match(await page.textContent('#chat'), /Juste qu’il se taise/);
  // Accusation
  await page.goto(URL + '#/accuse');
  for (const [q, v] of [['qui', 'serre'], ['arme', 'cle'], ['mobile', 'albatros'], ['quand', 't0115'], ['mise', 'montre']]) await page.check(`input[name=${q}][value=${v}]`);
  await page.getByRole('button', { name: 'Porter l’accusation' }).click();
  await page.getByRole('button', { name: 'Accuser' }).click();
  await page.getByText('Affaire résolue').waitFor();
  const score = +(await page.locator('.score').getAttribute('aria-label')).match(/\d+/)[0];
  assert.equal(score, 100, 'aucun indice, aucune erreur : 100/100');
  await page.getByRole('link', { name: 'Lire l’épilogue' }).click();
  await page.getByRole('heading', { name: 'Épilogue' }).waitFor();
  assert.match(await page.textContent('main'), /plongeurs de la gendarmerie/);
  assert.ok(await noOverflow(page), 'pas de débordement horizontal à 390 px');
  // Reprise après rechargement
  await page.reload(); await page.goto(URL + '#/epilogue');
  await page.getByRole('heading', { name: 'Épilogue' }).waitFor();
  await page.goto(URL + '#/hub'); await page.locator('#actbadge').waitFor(); assert.match(await page.textContent('#actbadge'), /Acte III/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('mauvaises accusations : rejet, pénalité, puis bonne accusation et code vérité', async () => {
  const { ctx, page, errors } = await newGame(1);
  await page.goto(URL + '#/accuse'); assert.match(await page.textContent('main'), /qu’à l’acte III/);
  await playToAct3(page);
  await solve(page, 'chiffre', 'SERRE'); await page.getByText('Résolue').waitFor();
  // indice consommé sur une énigme
  await page.goto(URL + '#/z/borgne'); await page.click('#hintBtn'); await page.click('#hintBtn');
  // Mauvaise accusation (Inès)
  await page.goto(URL + '#/accuse');
  for (const [q, v] of [['qui', 'ines'], ['arme', 'cle'], ['mobile', 'detournement'], ['quand', 't0115'], ['mise', 'montre']]) await page.check(`input[name=${q}][value=${v}]`);
  await page.getByRole('button', { name: 'Porter l’accusation' }).click(); await page.getByRole('button', { name: 'Accuser' }).click();
  await page.getByText('Accusation rejetée').waitFor();
  assert.match(await page.textContent('main'), /3 sur 4/);
  // Seconde accusation : bon coupable, mauvais mobile et mauvaise heure
  await page.goto(URL + '#/accuse');
  for (const [q, v] of [['qui', 'serre'], ['arme', 'rocher'], ['mobile', 'albatros'], ['quand', 't2334'], ['mise', 'graffiti']]) await page.check(`input[name=${q}][value=${v}]`);
  await page.getByRole('button', { name: 'Porter l’accusation' }).click(); await page.getByRole('button', { name: 'Accuser' }).click();
  await page.getByText('Affaire résolue').waitFor();
  const score = +(await page.locator('.score').getAttribute('aria-label')).match(/\d+/)[0];
  // 40 + 15 = 55 ; indices solo : 0 + 3 = 3 ; erreur : 10 → 42
  assert.equal(score, 42);
  // Code vérité dans un autre contexte (abandon)
  const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
  await p2.goto(URL); await p2.getByRole('link', { name: 'Commencer l’enquête' }).click(); await p2.click('[data-n="1"]');
  await p2.getByRole('link', { name: 'Commencer l’acte' }).click(); await p2.locator('#actbadge').waitFor();
  await p2.goto(URL + '#/truth'); await p2.locator('#tc').waitFor();
  await p2.fill('#tc', 'faux'); await p2.getByRole('button', { name: 'Révéler' }).click(); await p2.getByText('Code vérité incorrect.').waitFor();
  await p2.fill('#tc', 'heure-morte'); await p2.getByRole('button', { name: 'Révéler' }).click();
  await p2.getByText('Épilogue').first().waitFor();
  assert.deepEqual(errors, []);
  await ctx.close(); await ctx2.close();
});

test('mode 2 joueurs : répartition A/B et consultation d’une pièce d’un joueur absent', async () => {
  const { ctx, page } = await newGame(2, 0);
  assert.match(await page.textContent('#actbadge'), /Enquêteur A/);
  await page.goto(URL + '#/p/A01'); assert.match(await page.textContent('main'), /PROCÈS-VERBAL DE CONSTATATIONS/);
  await page.goto(URL + '#/p/A02'); assert.match(await page.textContent('main'), /détenue par l’Enquêteur B/);
  await page.getByRole('button', { name: /Joueur absent/ }).click();
  assert.match(await page.textContent('main'), /CERTIFICAT DE DÉCÈS/);
  await page.goto(URL + '#/z/tel'); assert.match(await page.textContent('#hintBtn'), /−2 pts/);
  await ctx.close();
});

test('mode 3 joueurs : profils exclusifs, coût d’indices plein, tableau et réinitialisation', async () => {
  const { ctx, page } = await newGame(3, 2); // Interrogatoire
  await page.goto(URL + '#/p/A06'); assert.match(await page.textContent('main'), /Courrier d’Argence/);
  await page.goto(URL + '#/p/A03'); assert.match(await page.textContent('main'), /Enquêteur Scientifique/);
  await page.goto(URL + '#/z/tel'); assert.match(await page.textContent('#hintBtn'), /−3 pts/);
  // Tableau : épingler deux éléments et les relier
  await page.goto(URL + '#/board?add=A06');
  page.once('dialog', (d) => d.accept('menace'));
  await page.click('#linkMode');
  await page.click('.node[data-id="A06"]'); await page.click('.node[data-id="thomas"]');
  assert.match(await page.textContent('#linklist'), /A06 ↔ thomas — menace/);
  // Grille mobile / moyen / opportunité / alibi
  await page.goto(URL + '#/suspects'); await page.click('button[data-s="serre"][data-k="m"]');
  assert.equal(await page.getAttribute('button[data-s="serre"][data-k="m"]', 'data-v'), '1');
  // Réinitialisation avec confirmation
  await page.goto(URL + '#/settings'); await page.click('#reset'); await page.getByRole('button', { name: 'Annuler' }).click();
  assert.match(await page.textContent('#actbadge'), /Enquêteur Interrogatoire/);
  await page.click('#reset'); await page.getByRole('button', { name: 'Réinitialiser', exact: true }).click();
  await page.getByRole('link', { name: 'Commencer l’enquête' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('hm-save-v1')), null);
  await ctx.close();
});

test('QR / codes de secours, écrans sans débordement à 390 px et fonctionnement hors ligne', async () => {
  const { ctx, page, errors } = await newGame(1);
  for (const code of ['A07', 'S7', 'TEL', 'DICT']) {
    await page.goto(URL + '#/code'); await page.fill('#c', code.toLowerCase()); await page.getByRole('button', { name: 'Ouvrir' }).click();
    await page.waitForTimeout(100);
  }
  assert.match(page.url(), /#\/audio$/);
  for (const r of ['#/hub', '#/pieces', '#/p/A04', '#/p/A05', '#/p/A11', '#/suspects', '#/i/claire', '#/puzzles', '#/z/tel', '#/phone', '#/board', '#/video', '#/audio', '#/rules', '#/settings']) {
    await page.goto(URL + r); await page.waitForTimeout(80);
    assert.ok(await noOverflow(page), `débordement horizontal sur ${r}`);
  }
  // Hors ligne
  await page.goto(URL); await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForTimeout(300);
  await ctx.setOffline(true);
  await page.reload(); await page.goto(URL + '#/p/A01');
  assert.match(await page.textContent('main'), /PROCÈS-VERBAL/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
