// Tests de la logique de « Notre frigo » (sans navigateur ni réseau) :
//   node --test notre-frigo/tests/logique.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  guessFood, guessLocation, daysLeft, expiryLevel, expiryLabel, formatQty, unitStep,
  articleToStock, planSend, habitFrom, findHabit, memoryKey, addDays, isoDay
} from '../../docs/frigo/produits.js';
import { nameScore, matchStock, analyseRecipe, suggestRecipes, planMissing, planCook } from '../../docs/frigo/cuisine.js';

let n = 0;
const newId = () => 'id' + (++n);
const NOW = new Date(2026, 11, 15, 10, 0);   // 15 décembre 2026

test('catégorie et emplacement devinés', () => {
  assert.equal(guessFood('Steak haché'), 'viandes');
  assert.equal(guessFood('Yaourts nature'), 'laitiers');
  assert.equal(guessFood('Œufs'), 'laitiers');
  assert.equal(guessFood('Courgettes'), 'legumes');
  assert.equal(guessFood('Glace vanille'), 'surgeles');
  assert.equal(guessFood('Thon en boîte'), 'conserves');
  assert.equal(guessFood('Spaghetti'), 'feculents');
  assert.equal(guessFood('Farine'), 'epicerie');
  assert.equal(guessFood('Jus de pomme'), 'boissons');
  assert.equal(guessFood('Reste de lasagnes'), 'plats');
  assert.equal(guessFood('Baguette'), 'pain');
  assert.equal(guessFood('Truc bizarre'), 'autre');
  assert.equal(guessLocation('Lait'), 'frigo');
  assert.equal(guessLocation('Pommes de terre'), 'placard');
  assert.equal(guessLocation('Oignons'), 'placard');
  assert.equal(guessLocation('Petits pois surgelés'), 'congel');
  assert.equal(guessLocation('Frites'), 'congel');
  assert.equal(guessLocation('Riz'), 'placard');
  assert.equal(guessLocation('Pâtes fraîches'), 'frigo');
});

test('dates de péremption et codes couleur', () => {
  assert.equal(daysLeft('2026-12-15', NOW), 0);
  assert.equal(daysLeft('2026-12-18', NOW), 3);
  assert.equal(daysLeft('2026-12-10', NOW), -5);
  assert.equal(daysLeft(null, NOW), null);
  assert.equal(expiryLevel('2026-12-14', NOW), 'red');      // périmé
  assert.equal(expiryLevel('2026-12-15', NOW), 'red');      // aujourd'hui
  assert.equal(expiryLevel('2026-12-16', NOW), 'orange');
  assert.equal(expiryLevel('2026-12-18', NOW), 'orange');   // dans 3 jours
  assert.equal(expiryLevel('2026-12-19', NOW), 'green');
  assert.equal(expiryLevel(null, NOW), 'none');
  assert.equal(expiryLabel('2026-12-15', NOW), 'Aujourd’hui');
  assert.equal(expiryLabel('2026-12-16', NOW), 'Demain');
  assert.equal(expiryLabel('2026-12-14', NOW), 'Périmé depuis hier');
  assert.equal(expiryLabel('2026-12-12', NOW), 'Périmé depuis 3 j');
  assert.equal(addDays(3, NOW), '2026-12-18');
  assert.equal(addDays(20, NOW), '2027-01-04');
  assert.equal(isoDay(NOW), '2026-12-15');
});

test('quantités', () => {
  assert.equal(formatQty(1, 'piece'), '1 pièce');
  assert.equal(formatQty(3, 'piece'), '3 pièces');
  assert.equal(formatQty(1.5, 'l'), '1,5 L');
  assert.equal(formatQty(250, 'g'), '250 g');
  assert.equal(formatQty(2, 'paquet'), '2 paquets');
  assert.equal(unitStep('piece', 3), 1);
  assert.equal(unitStep('g', 250), 50);
  assert.equal(unitStep('g', 80), 10);
  assert.equal(unitStep('l', 1.5), 0.25);
});

test('habitudes : durée de conservation et recherche au pluriel près', () => {
  const h = habitFrom({ name: 'Yaourts', category: 'laitiers', location: 'frigo', unit: 'piece', qty: 8, expiry: '2026-12-29' }, null, NOW);
  assert.equal(h.shelfDays, 14);
  assert.equal(h.count, 1);
  const habits = new Map([[memoryKey('Yaourts'), h]]);
  assert.equal(findHabit(habits, 'yaourt').location, 'frigo');
  const h2 = habitFrom({ name: 'Yaourts', category: 'laitiers', location: 'frigo', unit: 'piece', qty: 8, expiry: null }, h, NOW);
  assert.equal(h2.count, 2);
  assert.equal(h2.shelfDays, 14);
});

test('courses → inventaire : article acheté rangé', () => {
  const a = articleToStock({ id: 'a1', name: 'farine', qty: 1, detail: '500 g', amount: 500, unit: 'g' }, { id: 's1', now: 1 });
  assert.deepEqual([a.name, a.qty, a.unit, a.location, a.category, a.source, a.articleId], ['Farine', 500, 'g', 'placard', 'epicerie', 'courses', 'a1']);
  const b = articleToStock({ id: 'a2', name: 'Lait', qty: 6 }, { id: 's2' });
  assert.deepEqual([b.qty, b.unit, b.location], [6, 'piece', 'frigo']);
  const c = articleToStock({ id: 'a3', name: 'Crème', qty: 1, amount: 1500, unit: 'ml' }, { id: 's3' });
  assert.deepEqual([c.qty, c.unit], [1.5, 'l']);
  // L'habitude l'emporte sur le classement automatique.
  const d = articleToStock({ id: 'a4', name: 'Pain', qty: 2 }, { id: 's4', habit: { location: 'congel', category: 'pain', unit: 'piece' } });
  assert.equal(d.location, 'congel');
});

test('inventaire → courses : format « Nos courses » et anti-doublon', () => {
  const articles = new Map([
    ['x', { id: 'x', name: 'Œufs', checked: false }],
    ['y', { id: 'y', name: 'Beurre', checked: true }]   // déjà acheté : ne compte pas
  ]);
  const memory = new Map([['beurre', { name: 'Beurre', price: 2.1, store: 'Lidl', category: 'frais' }]]);
  const { adds, skipped } = planSend([
    { name: 'oeuf', category: 'laitiers' }, { name: 'Beurre', category: 'laitiers' },
    { name: 'Beurre', category: 'laitiers' }, { name: 'Bidule', category: 'surgeles' }
  ], { articles, memory, newId, now: 5 });
  assert.deepEqual(skipped, [{ name: 'Oeuf', reason: 'deja' }]);
  assert.equal(adds.length, 2);
  assert.deepEqual(adds[0], {
    id: adds[0].id, name: 'Beurre', qty: 1, price: 2.1, store: 'Lidl', category: 'frais', checked: false,
    createdAt: 5, updatedAt: 5, detail: '', source: 'frigo'
  });
  assert.equal(adds[1].category, 'surgeles');   // repli : rayon de la catégorie d'aliment
});

test('ressemblance des noms ingrédient / produit', () => {
  assert.equal(nameScore('Œufs', 'oeuf'), 3);
  assert.equal(nameScore('Lait', 'Lait demi-écrémé'), 2);
  assert.equal(nameScore('Farine', 'Farine de blé T55'), 2);
  assert.equal(nameScore('Crème fraîche', 'Crème fraîche épaisse'), 2);
  assert.equal(nameScore('Beurre doux', 'Beurre demi-sel'), 1);
  assert.equal(nameScore('Pommes', 'Pommes de terre'), 0);
  assert.equal(nameScore('Lait', 'Lait de coco'), 0);
  assert.equal(nameScore('Pâte brisée', 'Pâtes'), 0);
  assert.equal(nameScore('Crème', 'Crème de marrons'), 0);
  assert.equal(nameScore('Sucre', 'Sucre glace'), 0);
  assert.equal(nameScore('Tomates', 'Tomates cerises'), 2);
  assert.equal(nameScore('Pain', 'Pain de mie'), 0);
});

const STOCK = [
  { id: 'f1', name: 'Farine', qty: 1, unit: 'kg', expiry: null },
  { id: 'l1', name: 'Lait', qty: 0.5, unit: 'l', expiry: '2026-12-16' },
  { id: 'l2', name: 'Lait demi-écrémé', qty: 1, unit: 'l', expiry: '2026-12-30' },
  { id: 'o1', name: 'Œufs', qty: 2, unit: 'piece', expiry: '2026-12-20' },
  { id: 'b1', name: 'Beurre', qty: 1, unit: 'paquet', expiry: null }
];
const CREPES = {
  id: 'crepes', name: 'Crêpes', servings: 4,
  ingredients: [
    { qty: 250, unit: 'g', name: 'Farine' },
    { qty: 50, unit: 'cl', name: 'Lait' },
    { qty: 4, unit: '', name: 'Œufs' },
    { qty: 50, unit: 'g', name: 'Beurre' },
    { qty: 1, unit: 'pincee', name: 'Sel' },
    { qty: 1, unit: 'sachet', name: 'Sucre vanillé' }
  ]
};

test('analyse d’une recette avec le stock', () => {
  const a = analyseRecipe(CREPES, STOCK, 1, NOW);
  const st = Object.fromEntries(a.lines.map(l => [l.ing.name, l.status]));
  assert.deepEqual(st, { Farine: 'ok', Lait: 'ok', 'Œufs': 'partiel', Beurre: 'ok', Sel: 'maison', 'Sucre vanillé': 'manque' });
  assert.equal(a.total, 5);
  assert.equal(a.ok, 3);
  assert.equal(a.usesSoon, 1);                   // le lait (demain)
  assert.equal(a.lines.find(l => l.ing.name === 'Beurre').check, true);   // g ≠ paquet : à vérifier
  assert.deepEqual(a.lines.find(l => l.ing.name === 'Œufs').missing, { kind: 'count', value: 2 });
  // Lait : le moins frais d'abord
  assert.equal(matchStock('Lait', STOCK)[0].id, 'l1');
});

test('suggestions : les recettes les plus complètes d’abord', () => {
  const omelette = { id: 'om', name: 'Omelette', servings: 2, ingredients: [{ qty: 2, unit: '', name: 'Œufs' }, { qty: null, unit: '', name: 'Sel' }] };
  const tarte = { id: 'ta', name: 'Tarte', servings: 4, ingredients: [{ qty: 1, unit: '', name: 'Pâte brisée' }, { qty: 6, unit: '', name: 'Pommes' }] };
  const list = suggestRecipes([tarte, CREPES, omelette], STOCK, NOW);
  assert.deepEqual(list.map(a => a.recipe.id), ['om', 'crepes', 'ta']);
});

test('ingrédients manquants : mêmes règles que « Nos recettes »', () => {
  const a = analyseRecipe(CREPES, STOCK, 1, NOW);
  const articles = new Map([['z', { id: 'z', name: 'Sucre vanillé', checked: false }]]);   // tapé à la main
  const plan = planMissing(a, { articles, memory: new Map(), newId, now: 9 });
  assert.equal(plan.adds.length, 1);
  const eggs = plan.adds[0];
  assert.deepEqual([eggs.name, eggs.qty, eggs.amount, eggs.unit, eggs.source, eggs.recettes[0].id], ['Œufs', 2, 2, '', 'frigo', 'crepes']);
  assert.deepEqual(plan.skipped.map(s => s.name), ['Sucre vanillé']);
  // Renvoyer une 2e fois : rien de plus (l'article vient déjà de cette recette).
  const again = planMissing(a, { articles: new Map([['e', { ...eggs }], ['z', articles.get('z')]]), memory: new Map(), newId, now: 10 });
  assert.equal(again.adds.length, 0);
});

test('j’ai cuisiné : quantités à retirer, converties et regroupées', () => {
  const a = analyseRecipe(CREPES, STOCK, 1, NOW);
  const rows = Object.fromEntries(planCook(a).map(r => [r.itemId, r]));
  assert.equal(rows.f1.use, 0.25);              // 250 g sur 1 kg
  assert.equal(rows.l1.use, 0.5);               // 50 cl : le lait qui périme demain d'abord…
  assert.equal(rows.l2, undefined);             // … qui suffit
  assert.equal(rows.o1.use, 2);                 // on n'a que 2 œufs
  assert.equal(rows.b1.use, 0);                 // g ≠ paquet : à ajuster à la main
  assert.equal(rows.b1.auto, false);
  // Pour 8 personnes : 1 L de lait → 0,5 L + 0,5 L
  const a8 = analyseRecipe(CREPES, STOCK, 2, NOW);
  const r8 = Object.fromEntries(planCook(a8).map(r => [r.itemId, r]));
  assert.equal(r8.l1.use, 0.5);
  assert.equal(r8.l2.use, 0.5);
});
