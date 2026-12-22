// Ingrédients : lecture d'une ligne (« 200 g de farine »), ajustement au
// nombre de personnes, affichage arrondi « à la française ».
// Aucune dépendance au navigateur : testable avec Node (carnet-recettes/tests).

import { guessCategory, normalize } from './categories.js';

// ---------- Unités ----------
// kind : 'mass' et 'volume' se convertissent entre elles (base g / ml) ;
// les autres unités ne s'additionnent qu'avec elles-mêmes.
export const UNITS = [
  { id: 'kg', label: 'kg', plural: 'kg', kind: 'mass', factor: 1000, re: /^(kg|kilos?|kilogrammes?)(?![a-zà-ÿ])/ },
  { id: 'mg', label: 'mg', plural: 'mg', kind: 'mass', factor: 0.001, re: /^(mg|milligrammes?)(?![a-zà-ÿ])/ },
  { id: 'g', label: 'g', plural: 'g', kind: 'mass', factor: 1, re: /^(g|gr|grs|grammes?)(?![a-zà-ÿ])\.?/ },
  { id: 'ml', label: 'ml', plural: 'ml', kind: 'volume', factor: 1, re: /^(ml|millilitres?)(?![a-zà-ÿ])/ },
  { id: 'cl', label: 'cl', plural: 'cl', kind: 'volume', factor: 10, re: /^(cl|centilitres?)(?![a-zà-ÿ])/ },
  { id: 'dl', label: 'dl', plural: 'dl', kind: 'volume', factor: 100, re: /^(dl|décilitres?|decilitres?)(?![a-zà-ÿ])/ },
  { id: 'l', label: 'L', plural: 'L', kind: 'volume', factor: 1000, re: /^(l|litres?)(?![a-zà-ÿ'’])/ },
  { id: 'cs', label: 'c. à soupe', plural: 'c. à soupe', kind: 'cs', re: /^(c\.?\s*[àa]\s*s(oupe)?\.?|c\.?\s*s\.|càs|cas|cs|cuil(l[eè]re)?s?\.?\s*[àa]\s*soupe|grandes?\s+cuill[eè]res?)(?![a-zà-ÿ])/ },
  { id: 'cc', label: 'c. à café', plural: 'c. à café', kind: 'cc', re: /^(c\.?\s*[àa]\s*c(af[ée])?\.?|c\.?\s*c\.|càc|cac|cc|cuil(l[eè]re)?s?\.?\s*[àa]\s*(caf[ée]|th[ée])|petites?\s+cuill[eè]res?)(?![a-zà-ÿ])/ },
  { id: 'pincee', label: 'pincée', plural: 'pincées', re: /^pinc[ée]es?(?![a-zà-ÿ])/ },
  { id: 'sachet', label: 'sachet', plural: 'sachets', re: /^sachets?(?![a-zà-ÿ])/ },
  { id: 'tranche', label: 'tranche', plural: 'tranches', re: /^tranches?(?![a-zà-ÿ])/ },
  { id: 'gousse', label: 'gousse', plural: 'gousses', re: /^gousses?(?![a-zà-ÿ])/ },
  { id: 'botte', label: 'botte', plural: 'bottes', re: /^bottes?(?![a-zà-ÿ])/ },
  { id: 'bouquet', label: 'bouquet', plural: 'bouquets', re: /^bouquets?(?![a-zà-ÿ])/ },
  { id: 'boite', label: 'boîte', plural: 'boîtes', re: /^bo[iî]tes?(?![a-zà-ÿ])/ },
  { id: 'brique', label: 'brique', plural: 'briques', re: /^briques?(?![a-zà-ÿ])/ },
  { id: 'pot', label: 'pot', plural: 'pots', re: /^pots?(?![a-zà-ÿ])/ },
  { id: 'verre', label: 'verre', plural: 'verres', re: /^verres?(?![a-zà-ÿ])/ },
  { id: 'tasse', label: 'tasse', plural: 'tasses', re: /^tasses?(?![a-zà-ÿ])/ },
  { id: 'bol', label: 'bol', plural: 'bols', re: /^bols?(?![a-zà-ÿ])/ },
  { id: 'louche', label: 'louche', plural: 'louches', re: /^louches?(?![a-zà-ÿ])/ },
  { id: 'brin', label: 'brin', plural: 'brins', re: /^brins?(?![a-zà-ÿ])/ },
  { id: 'branche', label: 'branche', plural: 'branches', re: /^branches?(?![a-zà-ÿ])/ },
  { id: 'feuille', label: 'feuille', plural: 'feuilles', re: /^feuilles?(?![a-zà-ÿ])/ },
  { id: 'morceau', label: 'morceau', plural: 'morceaux', re: /^morceaux?(?![a-zà-ÿ])/ },
  { id: 'carre', label: 'carré', plural: 'carrés', re: /^carr[ée]s?(?![a-zà-ÿ])/ },
  { id: 'poignee', label: 'poignée', plural: 'poignées', re: /^poign[ée]es?(?![a-zà-ÿ])/ },
  { id: 'paquet', label: 'paquet', plural: 'paquets', re: /^paquets?(?![a-zà-ÿ])/ },
  { id: 'rouleau', label: 'rouleau', plural: 'rouleaux', re: /^rouleaux?(?![a-zà-ÿ])/ },
  { id: 'filet', label: 'filet', plural: 'filets', re: /^filets?(?=\s+d)/ },
  { id: 'noix', label: 'noix', plural: 'noix', re: /^noix(?=\s+de\s+beurre)/ },
  { id: 'cube', label: 'cube', plural: 'cubes', re: /^cubes?(?![a-zà-ÿ])/ },
  { id: 'zeste', label: 'zeste', plural: 'zestes', re: /^zestes?(?=\s+d)/ }
];
export const UNIT_BY_ID = Object.fromEntries(UNITS.map(u => [u.id, u]));

// Unités proposées dans le formulaire (liste déroulante).
export const UNIT_CHOICES = ['', 'g', 'kg', 'ml', 'cl', 'l', 'cs', 'cc', 'pincee', 'sachet', 'tranche',
  'gousse', 'botte', 'boite', 'pot', 'verre', 'brin', 'feuille', 'morceau', 'paquet', 'rouleau', 'cube'];

// Ingrédients qu'on a « toujours à la maison » : décochés par défaut
// dans la liste de courses (on peut les recocher).
const STAPLES = new Set(['eau', 'eau tiede', 'eau froide', 'eau chaude', 'eau bouillante', 'sel', 'poivre',
  'sel poivre', 'sel et poivre', 'sel fin', 'gros sel', 'poivre du moulin', 'glacons']);
export const isStaple = name => STAPLES.has(normalize(name));

// ---------- Nombres ----------
const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const WORDS = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, demi: 0.5, 'une demi': 0.5, 'un demi': 0.5, 'une douzaine': 12, 'une dizaine': 10 };

// Lit un nombre en tête de texte. Renvoie { value, rest } ou null.
function readNumber(text) {
  let m = text.match(/^(\d+)\s*([½¼¾⅓⅔⅛])/);              // 1½
  if (m) return { value: +m[1] + FRACTIONS[m[2]], rest: text.slice(m[0].length) };
  m = text.match(/^([½¼¾⅓⅔⅛])/);
  if (m) return { value: FRACTIONS[m[1]], rest: text.slice(m[0].length) };
  m = text.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)/);           // 1 1/2
  if (m && +m[3]) return { value: +m[1] + m[2] / m[3], rest: text.slice(m[0].length) };
  m = text.match(/^(\d+)\s*\/\s*(\d+)/);                   // 1/2
  if (m && +m[2]) return { value: m[1] / m[2], rest: text.slice(m[0].length) };
  m = text.match(/^(\d+(?:[.,]\d+)?)(?:\s*(?:-|à|a)\s*(\d+(?:[.,]\d+)?))?/); // 2,5 / 2-3 / 2 à 3
  if (m) {
    const a = parseFloat(m[1].replace(',', '.'));
    const b = m[2] ? parseFloat(m[2].replace(',', '.')) : null;
    // Pour une fourchette « 2 à 3 », on garde la valeur haute : mieux vaut en avoir assez.
    return { value: b && b > a ? b : a, rest: text.slice(m[0].length) };
  }
  const low = text.toLowerCase();
  for (const w of ['une douzaine', 'une dizaine', 'une demi', 'un demi', 'douze', 'demi', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'une', 'un']) {
    if (low.startsWith(w) && !/[a-zà-ÿ]/.test(low.charAt(w.length))) {
      let rest = text.slice(w.length);
      if (w === 'une douzaine' || w === 'une dizaine') rest = rest.replace(/^\s*(de|d['’])\s*/i, ' ');
      return { value: WORDS[w], rest };
    }
  }
  return null;
}

// ---------- Lecture d'une ligne ----------
// « 2 c. à soupe d'huile d'olive (pour la poêle) » →
// { qty: 2, unit: 'cs', name: "Huile d'olive", note: 'pour la poêle', cat: 'sec' }
export function parseIngredient(line) {
  let text = String(line || '').replace(/\s+/g, ' ').trim()
    .replace(/^[-•*·–—]\s*/, '');                         // puces de listes collées
  if (!text) return null;
  let qty = null, unit = '';
  const num = readNumber(text);
  if (num) { qty = num.value; text = num.rest.trim(); }
  const low = text.toLowerCase();
  // Sans quantité (« sel, poivre », « quelques feuilles de basilic »), on garde le texte tel quel.
  for (const u of qty === null ? [] : UNITS) {
    const m = low.match(u.re);
    if (m) {
      unit = u.id;
      text = text.slice(m[0].length).trim();
      break;
    }
  }
  if (qty !== null) text = text.replace(/^(de |d['’]|des )/i, '').trim();
  let name = text, note = '';
  const paren = text.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (paren && paren[1]) { name = paren[1]; note = paren[2]; }
  else {
    const comma = text.indexOf(',');
    if (comma > 0 && qty !== null) { name = text.slice(0, comma); note = text.slice(comma + 1); }
  }
  name = name.trim();
  note = note.trim();
  if (!name) { name = note; note = ''; }
  if (!name) return null;
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return { qty, unit, name, note, cat: guessCategory(name) };
}

// Plusieurs lignes collées d'un coup (depuis un SMS, un site…).
export function parseIngredientList(text) {
  return String(text || '').split(/\r?\n|;/).map(parseIngredient).filter(Boolean);
}

// ---------- Affichage ----------
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

// Arrondi « lisible » selon l'unité.
export function roundQty(value, unit) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const u = UNIT_BY_ID[unit];
  if (u && (u.id === 'g' || u.id === 'ml')) {
    if (value >= 100) return Math.round(value / 5) * 5;
    if (value >= 10) return Math.round(value);
    return Math.round(value * 10) / 10;
  }
  if (u && (u.id === 'cl' || u.id === 'mg')) return value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  if (u && (u.id === 'kg' || u.id === 'l' || u.id === 'dl')) return Math.round(value * 100) / 100;
  // Unités « à compter » (œufs, cuillères, pincées…) : au quart près.
  const q = Math.round(value * 4) / 4;
  return q === 0 ? 0.25 : q;
}

const QUARTERS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

export function formatNumber(value, unit) {
  const v = roundQty(value, unit);
  if (v === null) return '';
  const u = UNIT_BY_ID[unit];
  const metric = u && (u.kind === 'mass' || u.kind === 'volume');
  if (!metric) {
    const whole = Math.floor(v), frac = Math.round((v - whole) * 100) / 100;
    if (QUARTERS[frac]) return whole ? `${whole} ${QUARTERS[frac]}` : QUARTERS[frac];
  }
  return nf.format(v);
}

export function unitLabel(unit, value) {
  const u = UNIT_BY_ID[unit];
  if (!u) return '';
  return value !== null && value !== undefined && value >= 2 ? u.plural : u.label;
}

// Mise au pluriel simple (« 1 œuf » → « 2 œufs », « pâte brisée » → « pâtes brisées »,
// « pomme de terre » → « pommes de terre ») : on s'arrête au premier « de », « à »…
function pluralize(name) {
  const words = name.split(' ');
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^(de|du|des|d['’].*|à|au|aux|en|pour|sans|avec|et)$/i.test(w)) break;
    if (/[sxz]$/i.test(w) || !/[a-zà-ÿœ]$/i.test(w)) continue;
    words[i] = /(eau|au|eu)$/i.test(w) ? w + 'x' : w + 's';
  }
  return words.join(' ');
}

// Retour au singulier (« 4 œufs » pour 2 personnes → « 1 œuf »).
function singularize(name) {
  const words = name.split(' ');
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (/^(de|du|des|d['’].*|à|au|aux|en|pour|sans|avec|et)$/i.test(w)) break;
    if (/eaux$/i.test(w)) words[i] = w.slice(0, -1);
    else if (/[^s]s$/i.test(w) && w.length > 3) words[i] = w.slice(0, -1);
  }
  return words.join(' ');
}

// « d’huile », « d’œufs » mais « de haricots » (h aspiré).
function startsWithVowel(s) {
  const n = normalize(s);
  if (n.startsWith('h')) return /^(huile|herbe|hui)/.test(n);
  return /^[aeiouy]/.test(n);
}

// Quantité seule : « 200 g », « 1 ½ c. à soupe », « 3 ».
export function formatAmount(ing, factor = 1) {
  if (ing.qty === null || ing.qty === undefined) return '';
  const v = ing.qty * factor;
  const n = formatNumber(v, ing.unit);
  const r = roundQty(v, ing.unit);
  return ing.unit ? `${n} ${unitLabel(ing.unit, r)}` : n;
}

// Nom accordé (avec « de / d’ » quand il y a une unité).
export function formatName(ing, factor = 1) {
  let name = ing.name || '';
  if (ing.unit) {
    const lower = name.charAt(0).toLowerCase() + name.slice(1);
    return (startsWithVowel(lower) ? 'd’' : 'de ') + lower;
  }
  if (ing.qty !== null && ing.qty !== undefined) {
    const v = roundQty(ing.qty * factor, '');
    const lower = name.charAt(0).toLowerCase() + name.slice(1);
    if (v >= 2 && ing.qty < 2) return pluralize(lower);
    if (v < 2 && ing.qty >= 2) return singularize(lower);
    return lower;
  }
  return name;
}

export function formatIngredient(ing, factor = 1) {
  const a = formatAmount(ing, factor);
  const n = formatName(ing, factor);
  return (a ? `${a} ${n}` : n) + (ing.note ? ` (${ing.note})` : '');
}

// Retour au texte modifiable (pour la saisie rapide).
export function ingredientToLine(ing) {
  const a = formatAmount(ing, 1);
  let n = ing.name;
  if (ing.unit) n = (startsWithVowel(n) ? 'd’' : 'de ') + n.charAt(0).toLowerCase() + n.slice(1);
  return (a ? `${a} ${n}` : n) + (ing.note ? ` (${ing.note})` : '');
}

// ---------- Additions (liste de courses) ----------
// Convertit vers une unité de base quand c'est possible.
export function toBase(qty, unit) {
  const u = UNIT_BY_ID[unit];
  if (qty === null || qty === undefined) return null;
  if (!u) return { kind: 'count', value: qty, unit: '' };
  if (u.kind === 'mass') return { kind: 'mass', value: qty * u.factor, unit: 'g' };
  if (u.kind === 'volume') return { kind: 'volume', value: qty * u.factor, unit: 'ml' };
  return { kind: 'u:' + u.id, value: qty, unit: u.id };
}

// Remet une quantité de base dans l'unité la plus naturelle.
export function fromBase(base) {
  if (!base) return { qty: null, unit: '' };
  if (base.kind === 'mass') return base.value >= 1000 ? { qty: base.value / 1000, unit: 'kg' } : { qty: base.value, unit: 'g' };
  if (base.kind === 'volume') {
    if (base.value >= 1000) return { qty: base.value / 1000, unit: 'l' };
    if (base.value >= 10 && Math.abs(base.value / 10 - Math.round(base.value / 10)) < 1e-9) return { qty: base.value / 10, unit: 'cl' };
    return { qty: base.value, unit: 'ml' };
  }
  return { qty: base.value, unit: base.unit };
}

// ---------- Durées dans le texte des étapes ----------
// « Cuire 25 minutes » → 25 ; « 1 h 30 » → 90 ; « 10 à 15 min » → 15 ; « 30 secondes » → 0.5
export function detectMinutes(text) {
  const t = String(text || '').toLowerCase();
  let m = t.match(/(\d+)\s*h(?:eures?)?\s*(\d{1,2})(?!\s*(?:°|degr))/);
  if (m) return +m[1] * 60 + +m[2];
  m = t.match(/(\d+(?:[.,]\d+)?)(?:\s*(?:à|a|-)\s*(\d+(?:[.,]\d+)?))?\s*(heures?|h|minutes?|min|mn|secondes?|sec|s)(?![a-zà-ÿ])/);
  if (!m) return null;
  const v = parseFloat((m[2] || m[1]).replace(',', '.'));
  if (!Number.isFinite(v) || v <= 0) return null;
  if (/^h/.test(m[3])) return v * 60;
  if (/^s/.test(m[3])) return Math.max(v / 60, 0.25);
  return v;
}

export function formatDuration(min) {
  if (!min) return '';
  if (min < 1) return `${Math.round(min * 60)} s`;
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
