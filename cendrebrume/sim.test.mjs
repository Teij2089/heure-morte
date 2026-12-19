import { test } from 'node:test';
import assert from 'node:assert';
import { partie } from './sim-lib.mjs';
import { SCENES } from '../docs/cendrebrume/story.js';

test('parties simulées (1 à 4 joueurs)', () => {
  const vus = new Set(); const fins = {};
  for (let s = 1; s <= 400; s++) {
    const n = 1 + (s % 4);
    const { st, scenes } = partie(s, n);
    scenes.forEach(x => vus.add(x));
    fins[st.fin.id] = (fins[st.fin.id] || 0) + 1;
    assert.ok(st.fin.epilogues);
  }
  const jamais = Object.keys(SCENES).filter(k => !vus.has(k) && !k.startsWith('fin_'));
  console.log('Fins :', fins, '\nScènes jamais vues :', jamais);
});

test('parties guidées : équilibre', () => {
  for (const n of [1, 2, 3, 4]) {
    const fins = {}; let morts = 0; let jours = 0;
    for (let s = 1; s <= 200; s++) { const { st } = partie(s * 7 + n, n, true); fins[st.fin.id] = (fins[st.fin.id] || 0) + 1; morts += st.morts.length; jours += st.jour; }
    console.log(n + ' joueur(s) :', fins, 'morts/partie', (morts / 200).toFixed(2), 'jours', (jours / 200).toFixed(1));
  }
});
