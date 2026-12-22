// Pont vers l'application « Nos courses ».
// Les deux applications partagent la même base Firestore et le même code
// famille : envoyer une recette, c'est écrire des articles dans
//   familles/{CODE}/articles/{id}
// au format décrit dans carnet-recettes/FORMAT-ECHANGE.md.
// Ce module ne fait que des calculs (aucun accès réseau) : il prépare
// la liste des ajouts et mises à jour, que app.js écrit d'un seul coup.

import { CATEGORY_BY_ID, guessCategory, normalize } from './categories.js';
import { toBase, fromBase, formatAmount, formatNumber, isStaple } from './ingredients.js';

// Même clé que « Nos courses » utilise pour sa mémoire des prix (app.js : memoryKey).
export const memoryKey = name => normalize(name).replace(/ /g, '-').slice(0, 120) || 'article';

// Clé de comparaison plus souple : « Œufs » = « oeuf », « Tomates » = « tomate ».
export const looseKey = name => normalize(name).split(' ').map(w => w.length > 3 ? w.replace(/[sx]$/, '') : w).join(' ');

function detailFrom(amount, unit) {
  if (amount === null || amount === undefined || !unit) return '';
  const nice = fromBase({ kind: unit === 'g' ? 'mass' : unit === 'ml' ? 'volume' : 'u', value: amount, unit });
  return formatAmount({ qty: nice.qty, unit: nice.unit }, 1);
}

const countQty = v => Math.max(1, Math.ceil(v - 1e-9));

// Lignes de courses d'une recette pour un facteur de portions donné :
// ingrédients identiques fusionnés, quantités converties, rayon choisi.
export function shoppingLines(recipe, factor, { articles = new Map(), memory = new Map() } = {}) {
  const groups = new Map();
  for (const ing of recipe.ingredients || []) {
    if (!ing || !ing.name) continue;
    const key = looseKey(ing.name);
    const base = toBase(ing.qty === null || ing.qty === undefined ? null : ing.qty * factor, ing.unit);
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { key, name: ing.name, cat: ing.cat, bases: base ? [base] : [], noQty: !base });
      continue;
    }
    if (!base) { g.noQty = true; continue; }
    const same = g.bases.find(b => b.kind === base.kind);
    if (same) same.value += base.value; else g.bases.push(base);
  }

  const onList = new Map();
  for (const a of articles.values()) if (!a.checked) onList.set(looseKey(a.name), a);
  const memByLoose = new Map();
  for (const [k, m] of memory) memByLoose.set(looseKey(m.name || k), m);

  return [...groups.values()].map(g => {
    const mem = memory.get(memoryKey(g.name)) || memByLoose.get(g.key) || null;
    let category = (mem && CATEGORY_BY_ID[mem.category] && mem.category) || (CATEGORY_BY_ID[g.cat] && g.cat) || guessCategory(g.name);
    let amount = null, unit = '', qty = 1, detail = '';
    if (g.bases.length === 1) {
      const b = g.bases[0];
      unit = b.unit;
      amount = Math.round(b.value * 1000) / 1000;
      if (unit === '') { qty = countQty(amount); detail = Number.isInteger(amount) ? '' : formatNumber(amount, ''); }
      else detail = detailFrom(amount, unit);
    } else if (g.bases.length > 1) {
      // Unités impossibles à additionner (« 200 g + 1 noix ») : on garde le texte.
      detail = g.bases.map(b => b.unit === '' ? formatNumber(b.value, '') : detailFrom(b.value, b.unit)).join(' + ');
    }
    return {
      key: g.key, name: g.name, category, qty, amount, unit, detail,
      staple: isStaple(g.name), existing: onList.get(g.key) || null, memory: mem
    };
  });
}

// Prépare l'envoi : renvoie { adds, updates, skipped }.
//  - adds    : nouveaux articles complets (à écrire avec leur id)
//  - updates : { id, patch } pour un article déjà sur la liste
//  - skipped : { name, reason: 'maison' | 'deja' | 'decoche' }
// Règles anti-doublon (voir FORMAT-ECHANGE.md, § 4) :
//  1. Un article non coché portant le même nom (au pluriel près) existe déjà :
//     a. s'il vient déjà de CETTE recette → on n'y touche pas ;
//     b. s'il vient d'une autre recette et que l'unité est compatible → on additionne ;
//     c. sinon (article ajouté à la main, unité différente) → on le laisse tel quel.
//  2. Sinon → nouvel article.
export function planShopping({ recipe, factor = 1, articles, memory, excluded = new Set(), newId, now = Date.now() }) {
  const lines = shoppingLines(recipe, factor, { articles, memory });
  const ref = { id: recipe.id, name: recipe.name };
  const adds = [], updates = [], skipped = [];
  for (const l of lines) {
    if (excluded.has(l.key)) { skipped.push({ name: l.name, reason: l.staple ? 'maison' : 'decoche' }); continue; }
    const ex = l.existing;
    if (ex) {
      const refs = Array.isArray(ex.recettes) ? ex.recettes : null;
      if (refs && refs.some(r => r && r.id === recipe.id)) { skipped.push({ name: l.name, reason: 'deja' }); continue; }
      const compatible = refs && typeof ex.amount === 'number' && l.amount !== null && (ex.unit || '') === l.unit;
      if (compatible) {
        const amount = Math.round((ex.amount + l.amount) * 1000) / 1000;
        const patch = { amount, recettes: [...refs, ref], updatedAt: now };
        if (l.unit === '') { patch.qty = countQty(amount); patch.detail = Number.isInteger(amount) ? '' : formatNumber(amount, ''); }
        else { patch.detail = detailFrom(amount, l.unit); }
        updates.push({ id: ex.id, name: ex.name, patch });
      } else {
        skipped.push({ name: l.name, reason: 'deja' });
      }
      continue;
    }
    const mem = l.memory;
    adds.push({
      id: newId(),
      name: l.name,
      qty: l.qty,
      price: mem && typeof mem.price === 'number' ? mem.price : null,
      store: (mem && mem.store) || '',
      category: l.category,
      checked: false,
      createdAt: now,
      updatedAt: now,
      detail: l.detail,
      amount: l.amount,
      unit: l.unit,
      recettes: [ref],
      source: 'recettes'
    });
  }
  return { adds, updates, skipped };
}

// Liste de courses en texte (pour partager par SMS, WhatsApp…).
export function shoppingText(recipe, servings, lines, excluded) {
  const order = Object.keys(CATEGORY_BY_ID);
  const byCat = new Map();
  for (const l of lines) {
    if (excluded.has(l.key)) continue;
    if (!byCat.has(l.category)) byCat.set(l.category, []);
    byCat.get(l.category).push(l);
  }
  let out = `🛒 ${recipe.name} (${servings} pers.)\n`;
  for (const id of order) {
    const arr = byCat.get(id);
    if (!arr) continue;
    out += `\n${CATEGORY_BY_ID[id].icon} ${CATEGORY_BY_ID[id].label}\n`;
    for (const l of arr) out += `• ${l.name}${l.detail ? ' : ' + l.detail : l.qty > 1 ? ' × ' + l.qty : ''}\n`;
  }
  return out.trim();
}
