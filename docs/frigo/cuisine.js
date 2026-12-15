// Notre frigo — lien avec le carnet « Nos recettes » (sans accès réseau, testable avec Node).
//  - quels ingrédients d'une recette sont en stock (et en quantité suffisante) ;
//  - quelles recettes on peut cuisiner avec ce qu'on a ;
//  - ingrédients manquants à envoyer dans « Nos courses » (mêmes règles anti-doublon
//    que « Nos recettes », en réutilisant son module courses-bridge.js) ;
//  - quantités à retirer du stock quand on a cuisiné.

import { toBase, isStaple, formatIngredient, formatAmount, UNIT_BY_ID as RECIPE_UNITS } from '../recettes/ingredients.js';
import { planShopping } from '../recettes/courses-bridge.js';
import { looseKey, stockBase, byExpiry, daysLeft, round3, UNIT_BY_ID } from './produits.js';

// Unités de recette qui se comptent comme des pièces ou des paquets du stock.
const COUNTABLE = new Set(['sachet', 'boite', 'pot', 'brique', 'paquet', 'rouleau', 'cube']);

// Mots trop vagues pour être reconnus seuls : « Pâte » ≠ « Pâtes brisée », « Crème » ≠ « Crème de marrons ».
const GENERIC = new Set(['pate', 'sauce', 'jus', 'creme', 'sucre', 'sirop', 'eau', 'fond', 'glace']);
// Produits différents qui commencent pareil (« Pommes » ≠ « Pommes de terre »).
const DISTINCT = ['pomme de terre', 'lait de coco', 'noix de coco', 'creme de marron', 'noix de muscade', 'fond de',
  'pate de', 'pate a', 'jus de', 'jus d', 'eau de', 'sirop de', 'sucre de', 'pain d', 'pain de', 'lait d', 'lait concentre',
  'creme dessert', 'creme glacee', 'chou fleur', 'petit pois', 'pois chiche', 'haricot vert', 'haricot rouge'];
const LINK = new Set(['de', 'd', 'du', 'des', 'a', 'au', 'aux', 'en', 'l', 'la', 'le']);

const startsWithWords = (key, p) => (key + ' ').startsWith(p + ' ');
const startsDistinct = (key, short) => DISTINCT.some(p => startsWithWords(key, p) && !startsWithWords(short, p));

// Ressemblance entre un nom d'ingrédient et un nom de produit (0 = rien à voir).
export function nameScore(ingName, stockName) {
  const a = looseKey(ingName), b = looseKey(stockName);
  if (!a || !b) return 0;
  if (a === b) return 3;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.startsWith(short + ' ')) {
    const single = !short.includes(' ');
    if (single && GENERIC.has(short)) return 0;
    if (startsDistinct(long, short)) return 0;
    return 2;
  }
  // Même nom principal suivi d'un adjectif : « Beurre doux » ≈ « Beurre demi-sel ».
  const wa = a.split(' '), wb = b.split(' ');
  if (wa[0] === wb[0] && !GENERIC.has(wa[0]) && wa[0].length > 2
    && !LINK.has(wa[1] || '') && !LINK.has(wb[1] || '')
    && !startsDistinct(a, b) && !startsDistinct(b, a)) return 1;
  return 0;
}

// Produits du stock qui correspondent à un ingrédient : les ressemblances fortes
// (même nom, ou nom complété : « Lait » → « Lait demi-écrémé ») ; à défaut, les
// approchantes (« Beurre doux » ≈ « Beurre demi-sel »). Ceux qui périment le plus tôt d'abord.
export function matchStock(ingName, stock) {
  const scored = [];
  for (const it of stock) {
    if (!it || !(Number(it.qty) > 0)) continue;
    const s = nameScore(ingName, it.name);
    if (s) scored.push({ it, s });
  }
  const strong = scored.filter(x => x.s >= 2);
  return (strong.length ? strong : scored).map(x => x.it).sort(byExpiry);
}

// Quantité d'une recette dans une unité comparable au stock.
function recipeBase(qty, unit) {
  const b = toBase(qty, unit);
  if (!b) return null;
  if (b.kind === 'count') return { kind: 'count', value: b.value };
  if (b.kind.startsWith('u:') && COUNTABLE.has(b.unit)) return { kind: 'count', value: b.value };
  return b;
}

// Analyse d'un ingrédient pour un facteur de portions.
// status : 'maison' (sel, poivre, eau…), 'ok', 'partiel' (pas assez), 'manque'.
export function analyseIngredient(ing, factor, stock) {
  const label = formatIngredient(ing, factor);
  if (isStaple(ing.name)) return { ing, label, status: 'maison', matches: [] };
  const matches = matchStock(ing.name, stock);
  const need = ing.qty === null || ing.qty === undefined ? null : recipeBase(ing.qty * factor, ing.unit);
  if (!matches.length) return { ing, label, status: 'manque', matches, need, have: null, missing: need };
  if (!need) return { ing, label, status: 'ok', matches, need: null, check: true };
  const comparable = matches.filter(m => stockBase(m.qty, m.unit).kind === need.kind);
  if (!comparable.length) return { ing, label, status: 'ok', matches, need, check: true };
  const have = comparable.reduce((s, m) => s + stockBase(m.qty, m.unit).value, 0);
  if (have + 1e-9 >= need.value) return { ing, label, status: 'ok', matches, need, have };
  return { ing, label, status: 'partiel', matches, need, have, missing: { kind: need.kind, value: round3(need.value - have) } };
}

// Analyse d'une recette entière.
export function analyseRecipe(recipe, stock, factor = 1, now = new Date()) {
  const lines = (recipe.ingredients || []).filter(i => i && i.name).map(i => analyseIngredient(i, factor, stock));
  const counted = lines.filter(l => l.status !== 'maison');
  const ok = counted.filter(l => l.status === 'ok').length;
  const partial = counted.filter(l => l.status === 'partiel').length;
  const missing = counted.filter(l => l.status === 'manque').length;
  const total = counted.length;
  const soon = new Set();
  for (const l of lines) for (const m of l.matches) { const d = daysLeft(m.expiry, now); if (d !== null && d <= 3) soon.add(m.id); }
  return {
    recipe, factor, lines, total, ok, partial, missing,
    ratio: total ? (ok + partial * 0.5) / total : 0,
    usesSoon: soon.size
  };
}

// Recettes qu'on peut faire avec le stock, les plus complètes d'abord
// (à égalité : celles qui utilisent des produits à finir vite).
export function suggestRecipes(recipes, stock, now = new Date()) {
  return [...recipes]
    .filter(r => r && r.name && (r.ingredients || []).length)
    .map(r => analyseRecipe(r, stock, 1, now))
    .filter(a => a.total > 0)
    .sort((a, b) => (a.missing + a.partial) - (b.missing + b.partial) || b.ratio - a.ratio || b.usesSoon - a.usesSoon
      || String(a.recipe.name).localeCompare(String(b.recipe.name), 'fr'));
}

// Repasse une quantité manquante dans l'unité de la recette.
function missingIngredient(line) {
  const ing = line.ing;
  if (line.status === 'manque') return { ...ing, qty: ing.qty === null || ing.qty === undefined ? null : ing.qty * line.factor };
  const m = line.missing;
  if (m.kind === 'mass') return { ...ing, qty: m.value, unit: 'g' };
  if (m.kind === 'volume') return { ...ing, qty: m.value, unit: 'ml' };
  if (m.kind === 'count') return { ...ing, qty: Math.ceil(m.value - 1e-9) };
  return { ...ing, qty: m.value };
}

// Ingrédients manquants (ou en quantité insuffisante) à envoyer dans « Nos courses ».
// Même calcul et mêmes règles anti-doublon que le bouton 🛒 de « Nos recettes ».
export function planMissing(analysis, { articles, memory, newId, now = Date.now() }) {
  const lines = analysis.lines.filter(l => l.status === 'manque' || l.status === 'partiel');
  const recipe = {
    id: analysis.recipe.id,
    name: analysis.recipe.name,
    ingredients: lines.map(l => missingIngredient({ ...l, factor: analysis.factor }))
  };
  const plan = planShopping({ recipe, factor: 1, articles, memory, newId, now });
  plan.adds.forEach(a => { a.source = 'frigo'; });
  return plan;
}

// « J'ai cuisiné cette recette » : ce qu'on propose de retirer du stock.
// Une ligne par produit touché : { itemId, name, unit, before, use, auto, ingLabel }.
//  - auto = true : quantité calculée ; false : unités différentes, à ajuster à la main.
// Les produits qui périment le plus tôt sont utilisés en premier.
export function planCook(analysis) {
  const out = [];
  for (const l of analysis.lines) {
    if (l.status === 'maison' || !l.matches.length) continue;
    let left = l.need ? l.need.value : null;
    const comparable = l.need ? l.matches.filter(m => stockBase(m.qty, m.unit).kind === l.need.kind) : [];
    if (left !== null && comparable.length) {
      for (const m of comparable) {
        if (left <= 1e-9) break;
        const u = UNIT_BY_ID[m.unit] || UNIT_BY_ID.piece;
        const avail = stockBase(m.qty, m.unit).value;
        const take = Math.min(avail, left);
        left -= take;
        out.push({ itemId: m.id, name: m.name, unit: m.unit, before: m.qty, use: round3(take / u.factor), auto: true, ingLabel: l.label });
      }
    } else {
      const m = l.matches[0];
      out.push({ itemId: m.id, name: m.name, unit: m.unit, before: m.qty, use: 0, auto: false, ingLabel: l.label });
    }
  }
  // Un même produit peut servir à deux ingrédients : on regroupe.
  const byId = new Map();
  for (const e of out) {
    const prev = byId.get(e.itemId);
    if (!prev) { byId.set(e.itemId, { ...e }); continue; }
    prev.use = round3(Math.min(prev.before, prev.use + e.use));
    prev.auto = prev.auto && e.auto;
    prev.ingLabel += ' + ' + e.ingLabel;
  }
  return [...byId.values()];
}

// Libellé court d'une quantité de recette (« 250 g », « 2 »).
export function needLabel(line) {
  if (!line.ing || line.ing.qty === null || line.ing.qty === undefined) return '';
  return formatAmount(line.ing, line.factor || 1);
}

export { RECIPE_UNITS };
