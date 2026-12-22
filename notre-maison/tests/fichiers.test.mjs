// Vérifie les fichiers de « Notre maison » (sans navigateur ni réseau) :
//   node --test notre-maison/tests/fichiers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const DOCS = new URL('../../docs/', import.meta.url);
const read = p => readFileSync(new URL(p, DOCS), 'utf8');

test('la logique partagée est identique à celle des anciennes applications', () => {
  // Seuls les chemins d'import (et le commentaire d'en-tête) peuvent différer.
  const body = p => read(p).replace(/from '[^']*\/([^/']+)'/g, "from '$1'");
  for (const [copy, original] of [
    ['categories.js', 'courses/categories.js'],
    ['ingredients.js', 'recettes/ingredients.js'],
    ['courses-bridge.js', 'recettes/courses-bridge.js'],
    ['exemples.js', 'recettes/exemples.js'],
    ['produits.js', 'frigo/produits.js'],
    ['cuisine.js', 'frigo/cuisine.js']
  ]) assert.equal(body('maison/logique/' + copy), body(original), copy + ' a divergé de ' + original);
});

test('même projet Firebase que les anciennes applications', () => {
  const config = p => read(p).match(/export const firebaseConfig = [\s\S]*/)[0];
  assert.equal(config('maison/firebase-config.js'), config('courses/firebase-config.js'));
  assert.equal(config('maison/firebase-config.js'), config('recettes/firebase-config.js'));
});

test('le service worker garde tous les fichiers pour le hors ligne', () => {
  const listed = [...read('maison/sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './').sort();
  const walk = dir => readdirSync(new URL(dir, DOCS)).flatMap(f => statSync(new URL(dir + f, DOCS)).isDirectory() ? walk(dir + f + '/') : [dir + f]);
  const actual = walk('maison/').map(f => f.slice('maison/'.length)).filter(f => f !== 'sw.js').sort();
  assert.deepEqual(listed, actual);
});

test('identité propre : installable à côté des anciennes applications', () => {
  const m = JSON.parse(read('maison/manifest.webmanifest'));
  assert.equal(m.id, '/heure-morte/maison/');
  assert.equal(m.scope, './');
  assert.match(read('maison/version.js'), /MAISON_VERSION = '\d+\.\d+\.\d+'/);
});
