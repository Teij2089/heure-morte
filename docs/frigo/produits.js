// Notre frigo — logique des produits (sans accès réseau, testable avec Node).
// Catégories d'aliments, emplacements, unités, dates de péremption, et
// préparation des envois vers « Nos courses » (format : notre-frigo/FORMAT-ECHANGE.md).
//
// Ce module est aussi chargé par « Nos courses » (docs/courses/app.js) pour
// ranger un article acheté dans l'inventaire : il ne dépend que de
// ../courses/categories.js.

import { CATEGORY_BY_ID, guessCategory, normalize } from '../courses/categories.js';

// ---------- Emplacements ----------
export const LOCATIONS = [
  { id: 'frigo', label: 'Frigo', icon: '🥛' },
  { id: 'congel', label: 'Congélateur', icon: '❄️' },
  { id: 'placard', label: 'Placards', one: 'Placard', icon: '🗄️' }
];
export const LOCATION_BY_ID = Object.fromEntries(LOCATIONS.map(l => [l.id, l]));

// ---------- Unités ----------
// factor : conversion vers l'unité de base (g, ml ou pièce).
export const UNITS = [
  { id: 'piece', one: 'pièce', many: 'pièces', kind: 'count', factor: 1, step: 1 },
  { id: 'g', one: 'g', many: 'g', kind: 'mass', factor: 1, step: 50 },
  { id: 'kg', one: 'kg', many: 'kg', kind: 'mass', factor: 1000, step: 0.1 },
  { id: 'ml', one: 'ml', many: 'ml', kind: 'volume', factor: 1, step: 50 },
  { id: 'l', one: 'L', many: 'L', kind: 'volume', factor: 1000, step: 0.25 },
  { id: 'paquet', one: 'paquet', many: 'paquets', kind: 'count', factor: 1, step: 1 }
];
export const UNIT_BY_ID = Object.fromEntries(UNITS.map(u => [u.id, u]));

// ---------- Catégories d'aliments ----------
// rayon : identifiant de rayon de « Nos courses » utilisé si son propre classement ne trouve rien.
// loc : emplacement proposé par défaut.
export const FOOD_CATS = [
  { id: 'viandes', label: 'Viandes et poissons', icon: '🥩', rayon: 'viandes', loc: 'frigo' },
  { id: 'laitiers', label: 'Produits laitiers et œufs', icon: '🧀', rayon: 'frais', loc: 'frigo' },
  { id: 'legumes', label: 'Fruits et légumes', icon: '🥕', rayon: 'fruits', loc: 'frigo' },
  { id: 'plats', label: 'Restes et plats préparés', icon: '🍱', rayon: 'frais', loc: 'frigo' },
  { id: 'surgeles', label: 'Surgelés', icon: '🧊', rayon: 'surgeles', loc: 'congel' },
  { id: 'conserves', label: 'Conserves', icon: '🥫', rayon: 'sec', loc: 'placard' },
  { id: 'feculents', label: 'Pâtes, riz et céréales', icon: '🍝', rayon: 'sec', loc: 'placard' },
  { id: 'epicerie', label: 'Épicerie et condiments', icon: '🧂', rayon: 'sec', loc: 'placard' },
  { id: 'pain', label: 'Pain et biscuits', icon: '🥖', rayon: 'sec', loc: 'placard' },
  { id: 'boissons', label: 'Boissons', icon: '🧃', rayon: 'boissons', loc: 'placard' },
  { id: 'autre', label: 'Autre', icon: '📦', rayon: 'autre', loc: 'placard' }
];
export const FOOD_BY_ID = Object.fromEntries(FOOD_CATS.map(c => [c.id, c]));

const KEYWORDS = {
  surgeles: ['surgele', 'surgelee', 'surgeles', 'surgelees', 'congele', 'congelee', 'glace', 'glaces', 'frites',
    'poelee', 'sorbet', 'esquimau', 'buche glacee', 'pizza surgelee', 'legumes surgeles', 'epinards hache'],
  viandes: ['viande', 'boeuf', 'steak', 'steak hache', 'hache', 'veau', 'porc', 'agneau', 'mouton', 'poulet', 'dinde',
    'canard', 'lapin', 'jambon', 'lardon', 'lardons', 'saucisse', 'saucisson', 'chorizo', 'merguez', 'chipolata',
    'escalope', 'roti', 'bacon', 'cote', 'cuisse', 'blanc de poulet', 'filet de poulet', 'poisson', 'saumon',
    'cabillaud', 'colin', 'merlu', 'truite', 'crevette', 'crevettes', 'moule', 'moules', 'gambas', 'surimi',
    'cordon bleu', 'nugget', 'boudin', 'andouillette', 'rillette', 'rillettes', 'terrine', 'pate de campagne',
    'thon frais', 'filet mignon', 'magret', 'knacki', 'saucisses'],
  laitiers: ['lait', 'yaourt', 'yaourts', 'yogourt', 'fromage', 'beurre', 'creme', 'creme fraiche', 'oeuf', 'oeufs',
    'emmental', 'gruyere', 'comte', 'camembert', 'brie', 'mozzarella', 'parmesan', 'feta', 'chevre', 'roquefort',
    'raclette', 'reblochon', 'fromage blanc', 'petit suisse', 'skyr', 'kefir', 'margarine', 'mascarpone',
    'ricotta', 'cancoillotte', 'creme dessert', 'flan', 'danette', 'lait ribot'],
  legumes: ['pomme', 'pommes', 'poire', 'banane', 'orange', 'clementine', 'mandarine', 'citron', 'pamplemousse',
    'raisin', 'fraise', 'framboise', 'myrtille', 'cerise', 'peche', 'nectarine', 'abricot', 'prune', 'kiwi',
    'ananas', 'mangue', 'melon', 'pasteque', 'avocat', 'tomate', 'tomates', 'salade', 'laitue', 'mache', 'roquette',
    'epinard', 'epinards', 'carotte', 'carottes', 'courgette', 'aubergine', 'poivron', 'concombre', 'oignon',
    'oignons', 'echalote', 'ail', 'poireau', 'chou', 'brocoli', 'chou fleur', 'haricot vert', 'haricots verts',
    'pomme de terre', 'pommes de terre', 'patate', 'champignon', 'champignons', 'radis', 'betterave', 'celeri',
    'navet', 'potiron', 'courge', 'butternut', 'fenouil', 'artichaut', 'asperge', 'persil', 'basilic', 'coriandre',
    'ciboulette', 'menthe', 'gingembre', 'endive', 'endives', 'figue', 'grenade', 'litchi', 'fruit', 'fruits',
    'legume', 'legumes', 'estragon', 'aneth', 'thym frais'],
  plats: ['reste', 'restes', 'plat', 'lasagne', 'lasagnes', 'hachis', 'parmentier', 'gratin', 'quiche', 'pizza',
    'soupe maison', 'taboule', 'salade composee', 'pate a tarte', 'pate feuilletee', 'pate brisee', 'pate a pizza',
    'gnocchi', 'ravioli frais', 'tofu', 'houmous', 'sandwich', 'tarte', 'couscous maison', 'chili', 'curry maison',
    'bolognaise', 'blanquette', 'tajine', 'puree maison'],
  conserves: ['conserve', 'conserves', 'boite', 'thon', 'sardine', 'sardines', 'maquereau', 'mais', 'haricots rouges',
    'cassoulet', 'tomates pelees', 'tomate pelee', 'concentre de tomate', 'coulis', 'sauce tomate', 'pois chiches',
    'petits pois carottes', 'flageolet', 'flageolets', 'olive', 'olives', 'cornichon', 'cornichons', 'champignons de paris en boite',
    'ravioli', 'raviolis', 'lentilles cuisinees', 'compote', 'fruits au sirop', 'lait de coco'],
  feculents: ['pate', 'pates', 'spaghetti', 'spaghettis', 'tagliatelle', 'tagliatelles', 'penne', 'coquillette',
    'coquillettes', 'macaroni', 'fusilli', 'riz', 'semoule', 'quinoa', 'boulgour', 'lentille', 'lentilles',
    'pois chiche', 'pois casses', 'cereale', 'cereales', 'muesli', 'flocons', 'flocons d avoine', 'polenta',
    'nouille', 'nouilles', 'vermicelle', 'puree en flocons', 'couscous', 'ble', 'haricots secs'],
  epicerie: ['farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'moutarde', 'mayonnaise', 'ketchup', 'sauce',
    'epice', 'epices', 'curry', 'paprika', 'cumin', 'cannelle', 'muscade', 'bouillon', 'cube', 'levure', 'chocolat',
    'cacao', 'cafe', 'the', 'tisane', 'confiture', 'miel', 'nutella', 'pate a tartiner', 'chips', 'cacahuete',
    'cacahuetes', 'amande', 'amandes', 'noix', 'noisette', 'noisettes', 'raisins secs', 'bonbon', 'bonbons',
    'maizena', 'chapelure', 'vanille', 'herbes de provence', 'origan', 'bicarbonate', 'lait concentre',
    'sucre glace', 'sucre vanille', 'fond de veau', 'pepites de chocolat', 'creme de marrons', 'sirop d erable'],
  pain: ['pain', 'baguette', 'brioche', 'pain de mie', 'biscotte', 'biscottes', 'croissant', 'croissants',
    'pain au chocolat', 'viennoiserie', 'wrap', 'wraps', 'tortilla', 'tortillas', 'crepe', 'crepes', 'gaufre',
    'gaufres', 'madeleine', 'madeleines', 'biscuit', 'biscuits', 'gateau', 'gateaux', 'cookies', 'cookie',
    'pain d epice', 'galette', 'galettes'],
  boissons: ['eau', 'eau gazeuse', 'jus', 'jus d orange', 'jus de pomme', 'soda', 'coca', 'limonade', 'sirop',
    'vin', 'biere', 'cidre', 'champagne', 'boisson', 'the glace', 'ice tea', 'lait d amande', 'lait d avoine',
    'lait de soja', 'smoothie', 'orangina', 'perrier']
};

// Catégories testées avec un bonus : « glace vanille » va en surgelés, « jus de pomme » en boissons.
const STRONG = new Set(['surgeles', 'boissons', 'conserves', 'plats']);

// Fruits et légumes qui se gardent hors du frigo.
const PANTRY_FRESH = ['pomme de terre', 'pommes de terre', 'patate', 'patates', 'oignon', 'oignons', 'echalote',
  'echalotes', 'ail', 'banane', 'bananes', 'courge', 'potiron', 'butternut', 'avocat'];

// Mots qui ne servent pas à comparer deux noms de produits.
const STOP = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'et']);

function hasWord(n, kw) {
  return n.includes(' ' + kw + ' ') || n.includes(' ' + kw + 's ') || n.includes(' ' + kw + 'x ');
}

// Catégorie d'aliment la plus probable pour un nom de produit.
export function guessFood(name) {
  const n = ' ' + normalize(name) + ' ';
  if (!n.trim()) return 'autre';
  let best = null;
  for (const [cat, list] of Object.entries(KEYWORDS)) {
    for (const kw of list) {
      if (hasWord(n, kw)) {
        const score = kw.length + (STRONG.has(cat) ? 3 : 0);
        if (!best || score > best.score) best = { cat, score };
      }
    }
  }
  return best ? best.cat : 'autre';
}

// Emplacement le plus probable (frigo, congélateur ou placard).
export function guessLocation(name, food = guessFood(name)) {
  const n = ' ' + normalize(name) + ' ';
  if (/ (surgele|surgelee|surgeles|surgelees|congele|congelee|congeles|congelees) /.test(n) || food === 'surgeles') return 'congel';
  if (food === 'legumes' && PANTRY_FRESH.some(k => hasWord(n, k))) return 'placard';
  if (/ (frais|fraiche|fraiches) /.test(n) && ['feculents', 'pain', 'epicerie'].includes(food)) return 'frigo';
  return (FOOD_BY_ID[food] || FOOD_BY_ID.autre).loc;
}

// ---------- Noms : clés de comparaison ----------
// Même clé que la mémoire de « Nos courses » (docs/courses/app.js : memoryKey).
export const memoryKey = name => normalize(name).replace(/ /g, '-').slice(0, 120) || 'article';
// « Œufs » = « oeuf », « Tomates » = « tomate » (identique à docs/recettes/courses-bridge.js).
export const looseKey = name => normalize(name).split(' ').map(w => w.length > 3 ? w.replace(/[sx]$/, '') : w).join(' ');
export const capitalize = s => { s = String(s || '').trim().replace(/\s+/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

// ---------- Quantités ----------
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
export const round3 = v => Math.round(v * 1000) / 1000;

export function formatQty(qty, unit) {
  const u = UNIT_BY_ID[unit] || UNIT_BY_ID.piece;
  const v = round3(qty || 0);
  return `${nf.format(v)} ${v >= 2 ? u.many : u.one}`;
}

// Valeur du pas des boutons + / − (adapté à la quantité restante).
export function unitStep(unit, qty = 0) {
  const u = UNIT_BY_ID[unit] || UNIT_BY_ID.piece;
  if (unit === 'g' || unit === 'ml') return qty > 500 ? 100 : qty > 100 ? 50 : 10;
  if (unit === 'kg' || unit === 'l') return qty > 1 ? u.step : 0.1;
  return u.step;
}

// Quantité dans l'unité de base : { kind: 'mass'|'volume'|'count', value }.
export function stockBase(qty, unit) {
  const u = UNIT_BY_ID[unit] || UNIT_BY_ID.piece;
  return { kind: u.kind, value: (Number(qty) || 0) * u.factor };
}

// Met une quantité en grammes / millilitres dans l'unité la plus lisible.
export function niceMetric(value, kind) {
  if (kind === 'mass') return value >= 1000 ? { qty: round3(value / 1000), unit: 'kg' } : { qty: round3(value), unit: 'g' };
  if (kind === 'volume') return value >= 1000 ? { qty: round3(value / 1000), unit: 'l' } : { qty: round3(value), unit: 'ml' };
  return { qty: round3(value), unit: 'piece' };
}

// ---------- Dates de péremption ----------
// Les dates sont stockées en texte « AAAA-MM-JJ » (jour local, sans heure).
export function isoDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(days, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return isoDay(d);
}

// Nombre de jours avant la date (0 = aujourd'hui, négatif = périmé). null si pas de date.
export function daysLeft(expiry, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(expiry || ''));
  if (!m) return null;
  const a = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

// rouge = périmé ou aujourd'hui, orange = dans les 3 jours, vert = ok, aucun = sans date.
export function expiryLevel(expiry, now = new Date()) {
  const d = daysLeft(expiry, now);
  if (d === null) return 'none';
  if (d <= 0) return 'red';
  if (d <= 3) return 'orange';
  return 'green';
}

const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function expiryLabel(expiry, now = new Date()) {
  const d = daysLeft(expiry, now);
  if (d === null) return 'Sans date';
  if (d < -1) return `Périmé depuis ${-d} j`;
  if (d === -1) return 'Périmé depuis hier';
  if (d === 0) return 'Aujourd’hui';
  if (d === 1) return 'Demain';
  if (d <= 13) return `Dans ${d} j`;
  const [y, m, day] = expiry.split('-').map(Number);
  return shortDate.format(new Date(y, m - 1, day));
}

export function expiryLong(expiry) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(expiry || ''));
  if (!m) return '';
  return longDate.format(new Date(+m[1], +m[2] - 1, +m[3]));
}

// Tri : les dates les plus proches d'abord, les produits sans date à la fin.
export function byExpiry(a, b) {
  const da = daysLeft(a.expiry), db = daysLeft(b.expiry);
  if (da === null && db === null) return String(a.name).localeCompare(String(b.name), 'fr');
  if (da === null) return 1;
  if (db === null) return -1;
  return da - db || String(a.name).localeCompare(String(b.name), 'fr');
}

// ---------- Habitudes (produits fréquents) ----------
// Ce qu'on retient d'un produit à chaque ajout : catégorie, emplacement, unité,
// quantité, et la durée de conservation habituelle (en jours) quand une date est donnée.
export function habitFrom(item, prev = null, now = new Date()) {
  const h = {
    name: item.name,
    category: item.category,
    location: item.location,
    unit: item.unit,
    qty: item.qty,
    count: ((prev && prev.count) || 0) + 1,
    lastUsed: now.getTime()
  };
  const d = daysLeft(item.expiry, now);
  if (d !== null && d > 0) h.shelfDays = d;
  else if (prev && prev.shelfDays) h.shelfDays = prev.shelfDays;
  return h;
}

export function findHabit(habits, name) {
  if (!name || !habits) return null;
  const exact = habits.get(memoryKey(name));
  if (exact) return exact;
  const k = looseKey(name);
  for (const h of habits.values()) if (h && looseKey(h.name) === k) return h;
  return null;
}

// ---------- Courses → inventaire ----------
// Transforme un article acheté de « Nos courses » en produit de l'inventaire.
export function articleToStock(article, { habit = null, id, now = Date.now() } = {}) {
  const name = capitalize(article.name);
  const category = (habit && FOOD_BY_ID[habit.category] && habit.category) || guessFood(name);
  const location = (habit && LOCATION_BY_ID[habit.location] && habit.location) || guessLocation(name, category);
  let qty = Math.max(1, Number(article.qty) || 1), unit;
  if (article.unit === 'g' && typeof article.amount === 'number' && article.amount > 0) {
    ({ qty, unit } = niceMetric(article.amount, 'mass'));
  } else if (article.unit === 'ml' && typeof article.amount === 'number' && article.amount > 0) {
    ({ qty, unit } = niceMetric(article.amount, 'volume'));
  } else if (habit && (habit.unit === 'piece' || habit.unit === 'paquet')) {
    unit = habit.unit;
  } else {
    unit = ['feculents', 'epicerie', 'surgeles'].includes(category) ? 'paquet' : 'piece';
  }
  return {
    id,
    name,
    qty,
    unit,
    location,
    category,
    expiry: null,
    photo: null,
    source: 'courses',
    articleId: article.id || null,
    createdAt: now,
    updatedAt: now
  };
}

// ---------- Inventaire → courses ----------
// Rayon de « Nos courses » pour un produit : mémoire de « Nos courses » d'abord,
// puis son classement automatique, puis la correspondance de la catégorie d'aliment.
export function rayonFor(name, food, mem) {
  if (mem && CATEGORY_BY_ID[mem.category]) return mem.category;
  const g = guessCategory(name);
  if (g !== 'autre') return g;
  return (FOOD_BY_ID[food] || FOOD_BY_ID.autre).rayon;
}

function memoryFor(memory, name) {
  if (!memory) return null;
  const m = memory.get(memoryKey(name));
  if (m) return m;
  const k = looseKey(name);
  for (const [key, x] of memory) if (looseKey((x && x.name) || key) === k) return x;
  return null;
}

// Article non coché de la liste de courses qui porte le même nom (au pluriel près).
export function findOnList(articles, name) {
  const k = looseKey(name);
  for (const a of (articles ? articles.values() : [])) if (a && !a.checked && looseKey(a.name) === k) return a;
  return null;
}

// Prépare l'envoi de produits dans la liste de courses, sans doublon.
// products : [{ name, category }] ; renvoie { adds, skipped: [{ name, reason: 'deja' }] }.
export function planSend(products, { articles = new Map(), memory = new Map(), newId, now = Date.now() } = {}) {
  const adds = [], skipped = [];
  const seen = new Set();
  for (const p of products) {
    const name = capitalize(p && p.name);
    if (!name) continue;
    const key = looseKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    if (findOnList(articles, name)) { skipped.push({ name, reason: 'deja' }); continue; }
    const mem = memoryFor(memory, name);
    adds.push({
      id: newId(),
      name,
      qty: 1,
      price: mem && typeof mem.price === 'number' ? mem.price : null,
      store: (mem && mem.store) || '',
      category: rayonFor(name, p.category, mem),
      checked: false,
      createdAt: now,
      updatedAt: now,
      detail: '',
      source: 'frigo'
    });
  }
  return { adds, skipped };
}
