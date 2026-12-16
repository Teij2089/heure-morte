// Tests de la logique du cycle : node --test suivi-regles/tests/cycle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../docs/regles/cycle.js';

const settings = { cycleLength: 28, periodLength: 5 };

test('dates : addDays et diffDays ignorent l’heure d’été', () => {
  assert.equal(C.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(C.addDays('2026-10-24', 7), '2026-10-31');
  assert.equal(C.diffDays('2026-03-01', '2026-04-01'), 31);
  assert.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  assert.ok(C.isValidISO('2026-12-16'));
  assert.ok(!C.isValidISO('2026-02-30'));
});

test('formatDate en français', () => {
  assert.equal(C.formatDate('2027-01-01'), '1er janvier');
  assert.equal(C.formatDate('2026-12-16', { weekday: true }), 'mercredi 16 décembre');
  assert.equal(C.formatDate('2027-03-05', { year: 2026 }), '5 mars 2027');
});

test('sans historique : moyennes = réglages', () => {
  const a = C.averages([], settings, '2026-12-16');
  assert.equal(a.cycleLength, 28);
  assert.equal(a.periodLength, 5);
  assert.equal(a.fromHistory, false);
});

test('les moyennes s’améliorent au fil des cycles', () => {
  const periods = [
    { start: '2026-08-01', end: '2026-08-04' },
    { start: '2026-08-31', end: '2026-09-03' },
    { start: '2026-09-30', end: '2026-10-03' },
    { start: '2026-10-30', end: '2026-11-02' }
  ];
  // Un seul cycle de 30 j, mélangé avec le réglage (28) : (30 + 28) / 2 = 29
  assert.equal(C.averages(periods.slice(0, 2), settings, '2026-12-16').cycleLength, 29);
  // Trois cycles réels : la moyenne réelle l'emporte
  const a = C.averages(periods, settings, '2026-12-16');
  assert.equal(a.cycleLength, 30);
  assert.equal(a.periodLength, 4);
  assert.equal(a.count, 3);
  assert.equal(C.regularity(a).level, 'tres');
});

test('les cycles invraisemblables (oubli) sont ignorés dans la moyenne', () => {
  const periods = [
    { start: '2026-05-01', end: '2026-05-05' },
    { start: '2026-05-29', end: '2026-06-02' },
    { start: '2026-08-21', end: '2026-08-25' }, // 84 jours : un mois oublié
    { start: '2026-09-18', end: '2026-09-22' }
  ];
  const a = C.averages(periods, settings, '2026-10-01');
  assert.equal(a.count, 2);
  assert.equal(a.cycleLength, 28);
});

test('prédiction : prochaines règles, ovulation, fertilité, compte à rebours', () => {
  const periods = [{ start: '2026-12-01', end: '2026-12-05' }];
  const p = C.predict(periods, settings, '2026-12-16');
  assert.equal(p.cycleDay, 16);
  assert.equal(p.next, '2026-12-29');
  assert.equal(p.daysUntil, 13);
  assert.equal(p.late, 0);
  assert.equal(p.currentOvulation, '2026-12-15');
  assert.equal(p.upcoming[0].ovulation, '2026-12-15');
  assert.equal(p.upcoming[0].fertileStart, '2026-12-10');
  assert.equal(p.upcoming[0].fertileEnd, '2026-12-16');
  assert.equal(p.upcoming[1].start, '2027-01-26');
  assert.equal(p.upcoming.length, 3);
});

test('retard : la prochaine date devient aujourd’hui, alerte douce après 7 jours', () => {
  const periods = [{ start: '2026-11-01', end: '2026-11-05' }];
  const p = C.predict(periods, settings, '2026-12-08');
  assert.equal(p.late, 9);
  assert.equal(p.next, '2026-12-08');
  const alerts = C.gentleAlerts(periods, settings, '2026-12-08');
  assert.equal(alerts.length, 1);
  assert.match(alerts[0].text, /professionnel de santé/);
  assert.equal(C.gentleAlerts(periods, settings, '2026-12-03').length, 0);
});

test('alerte si un cycle est très différent des précédents', () => {
  const periods = ['2026-03-01', '2026-03-29', '2026-04-26', '2026-05-24', '2026-07-10'].map(s => ({ start: s, end: C.addDays(s, 4) }));
  const alerts = C.gentleAlerts(periods, settings, '2026-07-15');
  assert.ok(alerts.some(a => a.id.startsWith('ecart-')));
});

test('boutons « commencé » et « terminé »', () => {
  let periods = C.startPeriod([], '2026-12-10');
  assert.deepEqual(periods, [{ start: '2026-12-10', end: null }]);
  // Toucher deux fois ne crée pas de doublon
  periods = C.startPeriod(periods, '2026-12-11');
  assert.equal(periods.length, 1);
  assert.ok(C.currentPeriod(periods, '2026-12-12'));
  periods = C.endPeriod(periods, '2026-12-14');
  assert.deepEqual(periods, [{ start: '2026-12-10', end: '2026-12-14' }]);
  assert.equal(C.currentPeriod(periods, '2026-12-15'), null);
  // Nouveau début le cycle suivant
  periods = C.startPeriod(periods, '2027-01-07');
  assert.equal(periods.length, 2);
});

test('un oubli de « terminé » ne bloque pas : la période est refermée à sa durée estimée', () => {
  let periods = [{ start: '2026-10-01', end: null }];
  assert.equal(C.periodEnd(periods[0], '2026-12-16', 5), '2026-10-05');
  periods = C.startPeriod(periods, '2026-10-29');
  assert.deepEqual(periods, [{ start: '2026-10-01', end: '2026-10-05' }, { start: '2026-10-29', end: null }]);
});

test('correction dans le calendrier : ajouter, retirer, couper, fusionner', () => {
  const today = '2026-12-16';
  let periods = [{ start: '2026-12-01', end: '2026-12-05' }];
  periods = C.toggleDay(periods, '2026-12-06', today);           // prolonger
  assert.deepEqual(periods, [{ start: '2026-12-01', end: '2026-12-06' }]);
  periods = C.toggleDay(periods, '2026-12-01', today);           // décaler le début
  assert.deepEqual(periods, [{ start: '2026-12-02', end: '2026-12-06' }]);
  periods = C.toggleDay(periods, '2026-12-04', today);           // couper en deux
  assert.equal(periods.length, 2);
  periods = C.toggleDay(periods, '2026-12-04', today);           // refusionner
  assert.deepEqual(periods, [{ start: '2026-12-02', end: '2026-12-06' }]);
  periods = C.setDay(periods, '2026-12-03', true, today);        // déjà marqué : rien ne change
  assert.deepEqual(periods, [{ start: '2026-12-02', end: '2026-12-06' }]);
});

test('une période en cours reste « en cours » après correction', () => {
  const today = '2026-12-16';
  let periods = [{ start: '2026-12-14', end: null }];
  periods = C.toggleDay(periods, '2026-12-13', today);
  assert.deepEqual(periods, [{ start: '2026-12-13', end: null }]);
});

test('marques du calendrier', () => {
  const today = '2026-12-16';
  const periods = [{ start: '2026-12-01', end: '2026-12-05' }];
  const prediction = C.predict(periods, settings, today);
  const periodDays = C.periodDaySet(periods, today);
  const m = d => C.dayMarks(d, { periodDays, prediction, showFertility: true, today });
  assert.ok(m('2026-12-03').period);
  assert.ok(m('2026-12-15').ovulation);
  assert.ok(m('2026-12-12').fertile);
  assert.ok(m('2026-12-30').predicted);
  assert.ok(m('2026-12-16').today);
  const noFert = C.dayMarks('2026-12-15', { periodDays, prediction, showFertility: false, today });
  assert.ok(!noFert.ovulation && !noFert.fertile);
});

test('phases', () => {
  const today = '2026-12-16';
  const periods = [{ start: '2026-12-01', end: '2026-12-05' }];
  const prediction = C.predict(periods, settings, today);
  const periodDays = C.periodDaySet(periods, today);
  const ph = d => C.phaseOf(d, { periodDays, prediction });
  assert.equal(ph('2026-12-02'), 'regles');
  assert.equal(ph('2026-12-07'), 'folliculaire');
  assert.equal(ph('2026-12-12'), 'fertile');
  assert.equal(ph('2026-12-15'), 'ovulation');
  assert.equal(ph('2026-12-20'), 'luteale');
});

test('pilule 21 + 7', () => {
  const c = { method: 'pilule', startDate: '2026-12-01', activeDays: 21, pauseDays: 7 };
  assert.equal(C.contraceptionToday(c, '2026-12-01').pill, 1);
  assert.equal(C.contraceptionToday(c, '2026-12-21').pill, 21);
  const pause = C.contraceptionToday(c, '2026-12-22');
  assert.equal(pause.active, false);
  assert.match(pause.text, /Pause : jour 1 sur 7/);
  assert.equal(C.contraceptionToday(c, '2026-12-29').pill, 1);
  assert.ok(C.dailyIntakeExpected(c, '2026-12-05'));
  assert.ok(!C.dailyIntakeExpected(c, '2026-12-25'));
});

test('patch, anneau, implant', () => {
  const patch = { method: 'patch', startDate: '2026-12-01' };
  assert.ok(C.contraceptionToday(patch, '2026-12-08').change);
  assert.equal(C.contraceptionToday(patch, '2026-12-23').active, false);
  const ring = { method: 'anneau', startDate: '2026-12-01' };
  assert.match(C.contraceptionToday(ring, '2026-12-22').text, /retrait/);
  const imp = { method: 'implant', startDate: '2024-01-15', years: 3 };
  const t = C.contraceptionToday(imp, '2026-12-16');
  assert.equal(t.until, '2027-01-15');
  assert.equal(t.left, 30);
});

test('grossesse : semaines et date estimée d’accouchement', () => {
  const g = C.pregnancyInfo('2026-10-01', '2026-12-16');
  assert.equal(g.fullWeeks, 10);
  assert.equal(g.extraDays, 6);
  assert.equal(g.due, '2027-07-08');
  assert.equal(g.trimester, 1);
});

test('corrélations par phase', () => {
  const periods = ['2026-09-01', '2026-09-29', '2026-10-27'].map(s => ({ start: s, end: C.addDays(s, 4) }));
  const days = {
    '2026-09-01': { pain: { ventre: 2 } },
    '2026-09-02': { pain: { ventre: 1 } },
    '2026-09-10': { energy: 4 },
    '2026-09-26': { pain: { tete: 1 } },
    '2026-09-29': { pain: { ventre: 3 } }
  };
  const r = C.correlations(days, periods, '2026-11-15', [
    { id: 'v', label: 'Ventre', test: e => e.pain && e.pain.ventre > 0 },
    { id: 't', label: 'Tête', test: e => e.pain && e.pain.tete > 0 }
  ]);
  assert.equal(r.counts.regles, 3);
  assert.equal(r.rows[0].values[0].ratio, 1);
  assert.equal(r.rows[1].values[3].n, 1); // tête : avant les règles
});
