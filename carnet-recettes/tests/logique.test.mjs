// Tests de la logique (sans navigateur) : node --test carnet-recettes/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIngredient, formatIngredient, detectMinutes, roundQty } from '../../docs/recettes/ingredients.js';
import { planShopping, shoppingLines, looseKey } from '../../docs/recettes/courses-bridge.js';

let n = 0;
const newId = () => 'id' + (++n);

const recette = {
  id: 'crepes', name: 'Crêpes', servings: 4,
  ingredients: [
    parseIngredient('250 g de farine'),
    parseIngredient('4 œufs'),
    parseIngredient('50 cl de lait'),
    parseIngredient('1 pincée de sel'),
    parseIngredient('50 g de beurre'),
    parseIngredient('1 noix de beurre (pour la poêle)')
  ]
};

test('lecture des ingrédients', () => {
  assert.deepEqual(parseIngredient('200 g de farine'), { qty: 200, unit: 'g', name: 'Farine', note: '', cat: 'sec' });
  assert.equal(parseIngredient('1/2 citron').qty, 0.5);
  assert.equal(parseIngredient('2 c. à soupe d’huile').unit, 'cs');
  assert.equal(parseIngredient('2 cuillères à café de sucre').unit, 'cc');
  assert.equal(parseIngredient('1 L de lait').unit, 'l');
  assert.equal(parseIngredient('Sel, poivre').name, 'Sel, poivre');
  assert.equal(parseIngredient('3 gousses d’ail, hachées').note, 'hachées');
  assert.equal(parseIngredient('une douzaine d’œufs').qty, 12);
});

test('ajustement au nombre de personnes', () => {
  const farine = parseIngredient('250 g de farine');
  assert.equal(formatIngredient(farine, 6 / 4), '375 g de farine');
  assert.equal(formatIngredient(parseIngredient('1 œuf'), 2), '2 œufs');
  assert.equal(formatIngredient(parseIngredient('3 œufs'), 1.5), '4 ½ œufs');
  assert.equal(formatIngredient(parseIngredient('1 pâte brisée'), 2), '2 pâtes brisées');
  assert.equal(formatIngredient(parseIngredient('50 cl de lait'), 3), '150 cl de lait');
  assert.equal(roundQty(333.33, 'g'), 335);
});

test('durées détectées dans les étapes', () => {
  assert.equal(detectMinutes('Cuire 25 minutes à 180 °C'), 25);
  assert.equal(detectMinutes('Laisser reposer 1 h 30'), 90);
  assert.equal(detectMinutes('Enfourner 10 à 15 min'), 15);
  assert.equal(detectMinutes('Préchauffer le four à 200 °C'), null);
});

test('liste de courses : fusion, conversions, rayons, essentiels', () => {
  const lines = shoppingLines(recette, 2);
  const beurre = lines.find(l => l.key === looseKey('beurre'));
  assert.equal(beurre.detail, '100 g + 2 noix');
  const lait = lines.find(l => l.name === 'Lait');
  assert.equal(lait.detail, '1 L');
  assert.equal(lait.category, 'frais');
  const oeufs = lines.find(l => l.name === 'Œufs');
  assert.equal(oeufs.qty, 8);
  assert.ok(lines.find(l => l.name === 'Sel').staple);
});

test('envoi dans une liste vide', () => {
  const plan = planShopping({ recipe: recette, factor: 1, articles: new Map(), memory: new Map(), excluded: new Set([looseKey('Sel')]), newId, now: 1 });
  assert.equal(plan.adds.length, 4);                       // farine, œufs, lait, beurre (×2 fusionnés)
  assert.equal(plan.updates.length, 0);
  assert.deepEqual(plan.skipped, [{ name: 'Sel', reason: 'maison' }]);
  const farine = plan.adds.find(a => a.name === 'Farine');
  assert.deepEqual(
    { qty: farine.qty, detail: farine.detail, amount: farine.amount, unit: farine.unit, category: farine.category, checked: farine.checked, price: farine.price, store: farine.store, source: farine.source, recettes: farine.recettes },
    { qty: 1, detail: '250 g', amount: 250, unit: 'g', category: 'sec', checked: false, price: null, store: '', source: 'recettes', recettes: [{ id: 'crepes', name: 'Crêpes' }] }
  );
});

test('anti-doublon : même recette envoyée deux fois', () => {
  const plan1 = planShopping({ recipe: recette, articles: new Map(), memory: new Map(), newId });
  const articles = new Map(plan1.adds.map(a => [a.id, a]));
  const plan2 = planShopping({ recipe: recette, articles, memory: new Map(), newId });
  assert.equal(plan2.adds.length, 0);
  assert.equal(plan2.updates.length, 0);
  assert.ok(plan2.skipped.every(s => s.reason === 'deja'));
});

test('anti-doublon : deux recettes qui partagent un ingrédient → quantités additionnées', () => {
  const plan1 = planShopping({ recipe: recette, articles: new Map(), memory: new Map(), newId });
  const articles = new Map(plan1.adds.map(a => [a.id, a]));
  const gateau = { id: 'gateau', name: 'Gâteau', servings: 8, ingredients: [parseIngredient('0,25 kg de farine'), parseIngredient('2 œufs'), parseIngredient('1 citron')] };
  const plan2 = planShopping({ recipe: gateau, articles, memory: new Map(), newId, now: 5 });
  assert.equal(plan2.adds.length, 1);                       // le citron
  const farine = plan2.updates.find(u => u.name === 'Farine');
  assert.equal(farine.patch.amount, 500);
  assert.equal(farine.patch.detail, '500 g');
  assert.deepEqual(farine.patch.recettes.map(r => r.id), ['crepes', 'gateau']);
  const oeufs = plan2.updates.find(u => u.name === 'Œufs');
  assert.equal(oeufs.patch.qty, 6);
});

test('anti-doublon : article ajouté à la main (au pluriel près) → on n’y touche pas', () => {
  const articles = new Map([['a1', { id: 'a1', name: 'Oeuf', qty: 1, checked: false, category: 'frais' }]]);
  const plan = planShopping({ recipe: recette, articles, memory: new Map(), newId });
  assert.ok(!plan.adds.some(a => a.name === 'Œufs'));
  assert.ok(!plan.updates.some(u => u.id === 'a1'));
  assert.ok(plan.skipped.some(s => s.name === 'Œufs' && s.reason === 'deja'));
});

test('article déjà coché (dans le caddie) → nouvel article', () => {
  const articles = new Map([['a1', { id: 'a1', name: 'Farine', qty: 1, checked: true, category: 'sec' }]]);
  const plan = planShopping({ recipe: recette, articles, memory: new Map(), newId });
  assert.ok(plan.adds.some(a => a.name === 'Farine'));
});

test('mémoire de « Nos courses » : rayon, prix et magasin repris', () => {
  const memory = new Map([['farine', { name: 'Farine', category: 'sec', price: 1.2, store: 'Lidl' }], ['beurre', { name: 'Beurre', category: 'surgeles' }]]);
  const plan = planShopping({ recipe: recette, articles: new Map(), memory, newId });
  const farine = plan.adds.find(a => a.name === 'Farine');
  assert.equal(farine.price, 1.2);
  assert.equal(farine.store, 'Lidl');
  assert.equal(plan.adds.find(a => a.name === 'Beurre').category, 'surgeles');
});
