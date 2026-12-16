// Test de bout en bout de « Mon cycle » dans un iPhone simulé (Playwright / Chromium).
//   node suivi-regles/tests/e2e.mjs [dossier-captures]
// Le test lance son propre petit serveur local sur docs/ : aucune connexion extérieure.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs');
const SHOTS = process.argv[2] || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = join(ROOT, p);
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('404'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const URL_APP = BASE + '/regles/';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
const TODAY = daysAgo(0);

const browser = await chromium.launch();
const errors = [];
const foreign = [];
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'fr-FR', deviceScaleFactor: SHOTS ? 2 : 1, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('request', r => { if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) foreign.push(r.url()); });

const step = msg => console.log('✔ ' + msg);
const shot = async name => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }); };
const shotFull = async name => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
const text = async sel => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ');
const closeSheet = async () => { await page.click('#sheet .sheet-close'); await page.waitForSelector('#sheet', { state: 'hidden' }); };

try {
  // 1. Premier lancement : confidentialité et avertissements
  await page.goto(URL_APP);
  await page.waitForSelector('#screen-welcome:not([hidden])');
  const w1 = await text('#screen-welcome');
  assert.match(w1, /Tes données restent sur ce téléphone/);
  assert.match(w1, /Aucun compte, aucun serveur/);
  assert.match(w1, /Aucune publicité, aucun traceur/);
  await shot('01-accueil');
  await page.click('[data-next]');
  const w2 = await text('#screen-welcome');
  assert.match(w2, /Pas une contraception, pas un diagnostic/);
  assert.match(w2, /consulte un professionnel de santé/);
  await shot('02-bon-a-savoir');
  await page.click('[data-next]');
  await page.fill('#w-last', daysAgo(10));
  await page.click('[data-w=cycle][data-d="1"]');
  await page.click('[data-w=cycle][data-d="-1"]');
  await shot('03-demarrage');
  await page.click('[data-finish]');
  await page.waitForSelector('#screen-main:not([hidden])');
  step('accueil : confidentialité, avertissements, réglages de départ');

  // 2. Écran Aujourd'hui
  let t = await text('#view');
  assert.match(t, /J11/);
  assert.match(t, /Règles dans 18 jours/);
  assert.match(t, /Tes données restent uniquement sur ce téléphone/);
  assert.match(t, /estimations/);
  await shot('04-aujourdhui');
  step('aujourd’hui : jour du cycle, compte à rebours, estimations');

  // 3. Journal du jour
  await page.click('[data-act=journal]');
  await page.waitForSelector('#sheet:not([hidden])');
  await page.click('.seg[data-pain=ventre] button[data-v="2"]');
  await page.click('[data-group=mood] .chip[data-v=sensible]');
  await page.click('[data-group=energy] .chip[data-v="2"]');
  await page.click('[data-group=symptoms] .chip[data-v=ballonnements]');
  await page.fill('#d-note', 'Petite fatigue');
  await shot('05-journal');
  await page.click('#sheet [data-close].btn');
  t = await text('#view');
  assert.match(t, /Ventre : moyen/);
  assert.match(t, /Sensible/);
  assert.match(t, /Ballonnements/);
  step('journal rapide : douleur, humeur, énergie, symptôme, note');

  // 4. Calendrier : règles marquées, prévues, ovulation, légende ; correction d'un jour
  await page.click('.tabbar [data-view=calendar]');
  const periodDays = await page.$$eval('.cal-day.period', els => els.map(e => e.dataset.day));
  for (let i = 10; i >= 6; i--) assert.ok(periodDays.includes(daysAgo(i)), 'jour de règles ' + daysAgo(i));
  assert.ok(await page.locator('.cal-day.today').count() === 1);
  assert.ok(await page.locator('.legend').innerText().then(s => /Ovulation estimée/.test(s)));
  await shot('06-calendrier');
  await page.click(`.cal-day[data-day="${daysAgo(5)}"]`);
  await page.waitForSelector('#d-period');
  await page.check('#d-period');
  await closeSheet();
  assert.ok(await page.locator(`.cal-day.period[data-day="${daysAgo(5)}"]`).count() === 1, 'jour ajouté');
  step('calendrier : marques, légende, correction d’un jour');

  // 5. Historique : ajouter des règles passées pour avoir des cycles
  await page.click('.tabbar [data-view=history]');
  for (const n of [38, 66, 95, 123]) {
    await page.click('[data-act=add-past]');
    await page.fill('#dp', daysAgo(n));
    await page.fill('#dp-len', '5');
    await page.click('#dp-ok');
    await page.waitForSelector('#sheet', { state: 'hidden' });
  }
  t = await text('#view');
  assert.match(t, /Régularité/);
  assert.ok(await page.locator('.chart .bar').count() >= 4, 'barres du graphique');
  await page.locator('.chart rect.hit').first().dispatchEvent('click');
  assert.match(await text('.chart-tip'), /jours/);
  await shotFull('07-historique');
  step('historique : cycles, graphique, régularité');

  // Quelques jours de journal pour les corrélations
  await page.evaluate(() => {
    const id = localStorage.getItem('regles.actif');
    const d = JSON.parse(localStorage.getItem('regles.p.' + id));
    const iso = n => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    for (const n of [38, 37, 36, 66, 65, 95, 94]) d.days[iso(n)] = { pain: { ventre: 2 }, flow: 'moyen' };
    for (const n of [41, 40, 69, 98, 97]) d.days[iso(n)] = { mood: ['irritable'], symptoms: ['fringales'] };
    for (const n of [50, 52, 80, 82, 110]) d.days[iso(n)] = { energy: 4, mood: ['bien'] };
    localStorage.setItem('regles.p.' + id, JSON.stringify(d));
  });
  await page.reload();
  await page.waitForSelector('#screen-main:not([hidden])');
  await page.click('.tabbar [data-view=history]');
  assert.ok(await page.locator('table.heat tbody tr').count() >= 2, 'tableau des corrélations');
  await page.locator('table.heat').scrollIntoViewIfNeeded();
  await shot('08-correlations');
  step('corrélations par phase du cycle');

  // 6. Réglages : contraception pilule → rappel dans Aujourd'hui
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-act=set-contra]');
  await page.click('[data-method] .chip[data-v=pilule]');
  await page.fill('#ct-start', daysAgo(3));
  await page.fill('#ct-hour', '08:30');
  await page.click('#ct-ok');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  t = await text('#view');
  assert.match(t, /Afficher ovulation/);
  await page.click('.tabbar [data-view=today]');
  t = await text('#view');
  assert.match(t, /Petit rappel/);            // texte discret par défaut
  assert.match(t, /Comprimé n° 4 sur 21/);
  assert.match(t, /ovulation est en général bloquée/);
  await page.click('[data-act=pill][data-v=prise]');
  assert.match(await text('#view'), /Pilule notée comme prise/);
  await shot('09-pilule');
  step('contraception : pilule, rappel discret, prise notée, fertilité masquée');

  // 7. Rappels Calendrier (.ics)
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-act=calendar-reminders]');
  const [ics] = await Promise.all([page.waitForEvent('download'), page.click('[data-ics=contra]')]);
  const icsText = readFileSync(await ics.path(), 'utf8');
  assert.match(icsText, /BEGIN:VCALENDAR/);
  assert.match(icsText, /SUMMARY:Petit rappel/);
  assert.match(icsText, /RRULE:FREQ=DAILY;COUNT=18/);
  assert.match(icsText, /T083000/);
  assert.doesNotMatch(icsText, /pilule|règles/i);
  await closeSheet();
  step('rappels Calendrier : fichier .ics discret, heure réglée');

  // 8. Stock de protections
  await page.click('[data-set=f-stock]');
  await page.waitForSelector('#sheet:not([hidden])');
  await page.click('[data-s=serviettes][data-d="10"]');
  await page.click('[data-s=serviettes][data-d="-1"]');
  await page.click('[data-s=serviettes][data-d="-1"]');
  await page.click('[data-s=serviettes][data-d="-1"]');
  await page.click('[data-s=serviettes][data-d="-1"]');
  await page.click('[data-s=serviettes][data-d="-1"]');
  await page.click('[data-act-in=shopping]');
  const link = await page.getAttribute('#sheet a.btn', 'href');
  assert.equal(link, '../courses/?ajouter=' + encodeURIComponent('Protections hygiéniques'));
  await shot('10-courses');
  await closeSheet();
  await page.click('.tabbar [data-view=today]');
  assert.match(await text('#view'), /Stock bas : serviettes \(5\)/);
  step('protections : stock, alerte, lien vers « Nos courses » sans donnée du cycle');

  // 9. Code de verrouillage
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-act=set-pin]');
  for (const n of '12341234') await page.click(`#sheet [data-n="${n}"]`);
  await page.waitForSelector('#sheet', { state: 'hidden' });
  const stored = await page.evaluate(() => localStorage.getItem('regles.profils'));
  assert.doesNotMatch(stored, /1234/, 'le code n’est pas stocké en clair');
  await page.reload();
  await page.waitForSelector('#screen-lock:not([hidden])');
  assert.equal(await page.locator('#view').innerText(), '', 'rien n’est affiché derrière le verrou');
  for (const n of '0000') await page.click(`#screen-lock [data-n="${n}"]`);
  await page.waitForFunction(() => /incorrect/.test(document.querySelector('#lk-msg').textContent));
  await shot('11-verrou');
  for (const n of '1234') await page.click(`#screen-lock [data-n="${n}"]`);
  await page.waitForSelector('#screen-main:not([hidden])');
  step('code de verrouillage : empreinte seulement, mauvais code refusé, bon code accepté');

  // 10. Sauvegarde chiffrée puis restauration dans un nouveau profil
  await page.click('.tabbar [data-view=settings]');
  await page.click('#view [data-act=backup]');
  await page.check('#bk-enc');
  await page.fill('#bk-pw', 'motdepasse');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bk-go')]);
  const backupPath = await dl.path();
  const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
  assert.equal(backup.encrypted, true);
  assert.doesNotMatch(JSON.stringify(backup), /Petite fatigue/, 'sauvegarde chiffrée illisible');
  await page.click('#view [data-act=restore]');
  await page.setInputFiles('#rs-file', backupPath);
  await page.fill('#rs-pw', 'mauvais');
  await page.click('#rs-pw-ok');
  await page.waitForFunction(() => /incorrect/.test(document.querySelector('#rs-err').textContent));
  await page.fill('#rs-pw', 'motdepasse');
  await page.click('#rs-pw-ok');
  await page.waitForSelector('#rs-choice:not([hidden])');
  assert.match(await text('#rs-info'), /5 périodes de règles/);
  await page.click('[data-mode=new]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('regles.profils')).length), 2);
  step('sauvegarde chiffrée et restauration (mauvais mot de passe refusé)');

  // 11. Résumé pour le médecin
  await page.click('.tabbar [data-view=history]');
  await page.click('#view [data-act=report]');
  await page.click('#rp-go');
  await page.waitForSelector('#screen-report:not([hidden])');
  t = await text('#screen-report');
  assert.match(t, /Résumé du cycle menstruel/);
  assert.match(t, /Durée moyenne du cycle/);
  assert.match(t, /Douleur ventre/);
  await shotFull('12-resume-medecin');
  await page.click('[data-act=close-report]');
  step('résumé imprimable pour le médecin');

  // 12. Partage volontaire
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-set=sharing]');
  await page.click('.tabbar [data-view=history]');
  await page.click('[data-act=share-partner]');
  const share = await page.inputValue('#pt-txt');
  assert.match(share, /prochaines règles/);
  assert.doesNotMatch(share, /fatigue|ventre|pilule/i);
  await closeSheet();
  step('partage limité aux dates prévues, désactivé par défaut');

  // 13. Mode sombre et thème
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-setting=dark] .chip[data-v=sombre]');
  await page.click('[data-setting=theme] .chip[data-v=sauge]');
  await page.click('.tabbar [data-view=calendar]');
  await shot('13-calendrier-sombre');
  await page.click('.tabbar [data-view=today]');
  await shot('14-aujourdhui-sombre');
  await page.click('.tabbar [data-view=settings]');
  await page.click('[data-setting=dark] .chip[data-v=clair]');
  await page.click('[data-setting=theme] .chip[data-v=poudre]');
  step('thèmes et mode sombre');

  // 14. Grossesse
  await page.click('[data-act=pg-start]');
  await page.click('#dp-ok');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  t = await text('#view');
  assert.match(t, /semaine/);
  assert.match(t, /Date estimée d’accouchement/);
  await shot('15-grossesse');
  await page.click('[data-act=pg-birth]');
  await page.click('#dp-ok');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.match(await text('#view'), /depuis la naissance/);
  await page.click('[data-act=pp-return]');
  assert.match(await text('#view'), /Règles : jour 1/);
  step('mode grossesse, post-partum, retour de couches');

  // 15. Hors ligne (mode avion)
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller || true);
  await page.reload();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('#screen-lock:not([hidden]), #screen-main:not([hidden])');
  await ctx.setOffline(false);
  step('fonctionne hors ligne');

  // 16. Confidentialité réseau
  assert.deepEqual(foreign, [], 'aucune requête vers l’extérieur');
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  assert.match(csp, /connect-src 'none'/);
  step('aucune requête réseau extérieure, connexions interdites par la page');

  assert.deepEqual(errors, [], 'aucune erreur JavaScript');
  console.log('\nTout est bon ✅');
} catch (e) {
  console.error('\n❌', e);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/erreur.png`, fullPage: true }).catch(() => {});
  console.error('Erreurs page :', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
