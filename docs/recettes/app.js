// Nos recettes — carnet de recettes de famille (PWA).
// Pas de framework : HTML + CSS + JavaScript. Synchronisation via Firebase
// Firestore, dans le même projet et sous le même code famille que « Nos courses ».

import { firebaseConfig } from './firebase-config.js';
import { CATEGORIES, CATEGORY_BY_ID, guessCategory, normalize } from './categories.js';
import {
  UNIT_BY_ID, UNIT_CHOICES, parseIngredient, parseIngredientList, formatAmount, formatName,
  formatIngredient, ingredientToLine, detectMinutes, formatDuration, isStaple
} from './ingredients.js';
import { planShopping, shoppingLines, shoppingText, looseKey } from './courses-bridge.js';
import { EXEMPLES } from './exemples.js';

const LS = {
  family: 'recettes.famille',
  coursesFamily: 'courses.famille',   // code enregistré par « Nos courses » (même site)
  me: 'recettes.prenom',
  theme: 'recettes.theme',
  text: 'recettes.texte',
  timers: 'recettes.minuteurs',
  draft: 'recettes.brouillon',
  cookSize: 'recettes.taille-cuisine'
};

const RECIPE_CATS = [
  { id: 'entree', label: 'Entrées', one: 'Entrée', icon: '🥗' },
  { id: 'plat', label: 'Plats', one: 'Plat', icon: '🍲' },
  { id: 'dessert', label: 'Desserts', one: 'Dessert', icon: '🍰' },
  { id: 'gouter', label: 'Goûters', one: 'Goûter', icon: '🧁' },
  { id: 'autre', label: 'Autres', one: 'Autre', icon: '🫙' }
];
const RCAT = Object.fromEntries(RECIPE_CATS.map(c => [c.id, c]));
const DIFFICULTY = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile' };
const ORIGINS = ['Mamie', 'Papy', 'Maman', 'Papa', 'Nous', 'Belle-maman', 'Amis', 'Internet'];

const state = {
  family: null,
  backend: null,
  status: 'loading',
  recipes: new Map(),
  articles: new Map(),      // liste de courses partagée (lecture seule ici, sauf envoi)
  memory: new Map(),        // mémoire des prix/rayons de « Nos courses »
  photos: new Map(),        // id -> { v, data } (photos en grand, chargées à la demande)
  servings: new Map(),      // id -> nombre de personnes choisi
  excluded: new Map(),      // id -> Set de clés d'ingrédients à ne pas envoyer
  home: { q: '', cat: 'all', origin: '', sort: 'recent' },
  route: { name: null },
  cook: null,
  timers: [],
  editDirty: false
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function newId() {
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return Date.now().toString(36) + Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

function normalizeCode(c) {
  return String(c || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');
}

function generateCode() {
  const words = ['FRAISE', 'POMME', 'KIWI', 'CITRON', 'MANGUE', 'PRUNE', 'FIGUE', 'CERISE', 'POIRE',
    'MELON', 'RADIS', 'NAVET', 'CAROTTE', 'OLIVE', 'AVOCAT', 'BANANE', 'ORANGE', 'ABRICOT', 'PECHE',
    'CASSIS', 'GROSEILLE', 'MYRTILLE', 'LITCHI', 'COCO', 'AMANDE', 'NOISETTE', 'CHATAIGNE', 'BASILIC',
    'POIVRON', 'TOMATE', 'BRIOCHE', 'CREPE'];
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = new Uint32Array(6);
  crypto.getRandomValues(rnd);
  let suffix = '';
  for (let i = 1; i < 6; i++) suffix += chars[rnd[i] % chars.length];
  return words[rnd[0] % words.length] + '-' + suffix;
}

const me = () => (localStorage.getItem(LS.me) || '').trim();
const totalMinutes = r => (r.prepMin || 0) + (r.cookMin || 0) + (r.restMin || 0);

function parseMinutesInput(v) {
  const t = String(v || '').trim().toLowerCase();
  if (!t) return 0;
  if (/^\d+([.,]\d+)?$/.test(t)) return Math.round(parseFloat(t.replace(',', '.')) * 100) / 100;
  const m = t.match(/^(\d+)\s*h\s*(\d+)?/);
  if (m) return +m[1] * 60 + (+m[2] || 0);
  return Math.round(detectMinutes(t) || 0);
}

const qtyField = v => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: false }).format(v);

function parseQtyInput(v) {
  const t = String(v || '').trim();
  if (!t) return null;
  const p = parseIngredient(t + ' x');
  return p && p.qty !== null ? p.qty : null;
}

function ratingInfo(r) {
  const vals = Object.values(r.ratings || {}).filter(v => typeof v === 'number' && v > 0);
  if (!vals.length) return { avg: 0, count: 0 };
  return { avg: vals.reduce((a, b) => a + b, 0) / vals.length, count: vals.length };
}

function lastCooked(r) {
  const h = r.history || [];
  return h.length ? Math.max(...h.map(e => e.at || 0)) : 0;
}

function placeholder(r) {
  return (RCAT[r.category] || RCAT.autre).icon;
}

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);
// Lu une seule fois au chargement (l'adresse peut être nettoyée ensuite).
const USE_EMULATOR = new URLSearchParams(location.search).get('emulateur') === '1';

async function createFirebaseBackend(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig);
  const auth = fb.getAuth(app);
  let db;
  try {
    db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  } catch (e) {
    db = fb.initializeFirestore(app, {});
  }
  // Pour les tests automatiques uniquement : ?emulateur=1 utilise les émulateurs locaux.
  if (USE_EMULATOR) {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  // Connexion anonyme : invisible, exigée par les règles de sécurité.
  await new Promise((resolve, reject) => {
    let tried = false;
    const unsub = fb.onAuthStateChanged(auth, user => {
      if (user) { unsub(); resolve(user); return; }
      if (tried) return;
      tried = true;
      fb.signInAnonymously(auth).catch(err => { unsub(); reject(err); });
    });
  });

  const col = name => fb.collection(db, 'familles', code, name);
  const recipesCol = col('recettes'), photosCol = col('photos'), articlesCol = col('articles'), memCol = col('memoire');
  // Firestore garde les écritures hors ligne et ne « répond » qu'au retour du réseau.
  // On attend au plus 2,5 s : au-delà, l'écriture part toute seule plus tard.
  // strict : une erreur rapide (règles, taille) est renvoyée à l'appelant.
  const run = (p, strict) => {
    const q = p.catch(err => { h.onError(err); if (strict) throw err; });
    q.catch(() => {});
    return Promise.race([q, new Promise(r => setTimeout(r, 2500))]);
  };
  const soft = err => h.onError(err);
  const unsubs = [];

  unsubs.push(fb.onSnapshot(recipesCol, { includeMetadataChanges: true }, snap => {
    const m = new Map();
    snap.forEach(d => m.set(d.id, { id: d.id, ...d.data() }));
    h.onRecipes(m);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, soft));
  // La liste de courses est écoutée en direct : pour savoir ce qui y est déjà
  // (anti-doublon), même hors ligne.
  unsubs.push(fb.onSnapshot(articlesCol, snap => {
    const m = new Map();
    snap.forEach(d => m.set(d.id, { id: d.id, ...d.data() }));
    h.onArticles(m);
  }, () => {}));
  unsubs.push(fb.onSnapshot(memCol, snap => {
    const m = new Map();
    snap.forEach(d => m.set(d.id, d.data()));
    h.onMemory(m);
  }, () => {}));

  const strip = ({ id, ...rest }) => rest;
  const rref = id => fb.doc(recipesCol, id);
  return {
    kind: 'firebase',
    saveRecipe: (id, data) => run(fb.setDoc(rref(id), data, { merge: true }), true),
    updateRecipe: (id, patch) => run(fb.updateDoc(rref(id), patch)),
    setRating: (id, who, stars) => run(fb.updateDoc(rref(id), new fb.FieldPath('ratings', who), stars ? stars : fb.deleteField())),
    addHistory: (id, entry) => run(fb.updateDoc(rref(id), { history: fb.arrayUnion(entry) })),
    removeHistory: (id, entry) => run(fb.updateDoc(rref(id), { history: fb.arrayRemove(entry) })),
    deleteRecipe: id => {
      const b = fb.writeBatch(db);
      b.delete(rref(id));
      b.delete(fb.doc(photosCol, id));
      return run(b.commit());
    },
    getPhoto: id => Promise.race([
      fb.getDoc(fb.doc(photosCol, id)).then(s => (s.exists() ? s.data().data : null), () => null),
      new Promise(r => setTimeout(() => r(null), 6000))
    ]),
    setPhoto: (id, data) => run(fb.setDoc(fb.doc(photosCol, id), { data, updatedAt: Date.now() }), true),
    deletePhoto: id => run(fb.deleteDoc(fb.doc(photosCol, id))),
    applyShopping: ({ adds, updates }) => {
      const b = fb.writeBatch(db);
      adds.forEach(a => b.set(fb.doc(articlesCol, a.id), strip(a)));
      updates.forEach(u => b.update(fb.doc(articlesCol, u.id), u.patch));
      return run(b.commit(), true);
    },
    undoShopping: ({ addedIds, reverts }) => {
      const b = fb.writeBatch(db);
      addedIds.forEach(id => b.delete(fb.doc(articlesCol, id)));
      reverts.forEach(r => b.update(fb.doc(articlesCol, r.id), r.patch));
      return run(b.commit());
    },
    close: () => unsubs.forEach(u => u())
  };
}

// Mode test : tout reste dans ce navigateur. La liste de courses utilise la
// même clé que le mode test de « Nos courses », pour pouvoir essayer le pont.
function createLocalBackend(code, h) {
  const rKey = 'recettes.local.' + code, cKey = 'courses.local.' + code, pKey = 'recettes.local.photos.' + code;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const emit = () => {
    const r = read(rKey, {});
    h.onRecipes(new Map(Object.entries(r).map(([id, x]) => [id, { ...x, id }])));
    const c = read(cKey, { items: {}, memory: {} });
    h.onArticles(new Map(Object.entries(c.items || {}).map(([id, x]) => [id, { ...x, id }])));
    h.onMemory(new Map(Object.entries(c.memory || {})));
    h.onStatus('demo');
  };
  const editR = fn => { const r = read(rKey, {}); fn(r); write(rKey, r); emit(); };
  const editC = fn => { const c = read(cKey, { items: {}, memory: {} }); c.items = c.items || {}; fn(c); write(cKey, c); emit(); };
  const onStorage = e => { if ([rKey, cKey].includes(e.key)) emit(); };
  window.addEventListener('storage', onStorage);
  setTimeout(emit, 0);
  const sameEntry = (a, b) => a.at === b.at && a.by === b.by;
  return {
    kind: 'local',
    saveRecipe: async (id, data) => editR(r => { r[id] = { ...(r[id] || {}), ...data }; }),
    updateRecipe: async (id, patch) => editR(r => { if (r[id]) Object.assign(r[id], patch); }),
    setRating: async (id, who, stars) => editR(r => {
      if (!r[id]) return;
      r[id].ratings = r[id].ratings || {};
      if (stars) r[id].ratings[who] = stars; else delete r[id].ratings[who];
    }),
    addHistory: async (id, e) => editR(r => { if (r[id]) r[id].history = [...(r[id].history || []), e]; }),
    removeHistory: async (id, e) => editR(r => { if (r[id]) r[id].history = (r[id].history || []).filter(x => !sameEntry(x, e)); }),
    deleteRecipe: async id => { editR(r => { delete r[id]; }); const p = read(pKey, {}); delete p[id]; write(pKey, p); },
    getPhoto: async id => read(pKey, {})[id] || null,
    setPhoto: async (id, data) => { const p = read(pKey, {}); p[id] = data; try { write(pKey, p); } catch { toast('Mode test : photo trop lourde pour ce navigateur'); } },
    deletePhoto: async id => { const p = read(pKey, {}); delete p[id]; write(pKey, p); },
    applyShopping: async ({ adds, updates }) => editC(c => {
      adds.forEach(({ id, ...a }) => { c.items[id] = a; });
      updates.forEach(u => { if (c.items[u.id]) Object.assign(c.items[u.id], u.patch); });
    }),
    undoShopping: async ({ addedIds, reverts }) => editC(c => {
      addedIds.forEach(id => delete c.items[id]);
      reverts.forEach(r => { if (c.items[r.id]) Object.assign(c.items[r.id], r.patch); });
    }),
    close: () => window.removeEventListener('storage', onStorage)
  };
}

// ---------- Navigation (adresse #/…) : le bouton « retour » du téléphone fonctionne ----------

function go(hash) {
  const depth = (history.state && history.state.depth) || 0;
  history.pushState({ depth: depth + 1 }, '', hash);
  route();
}

function goBack(fallback = '#/') {
  if (history.state && history.state.depth > 0) history.back();
  else { history.replaceState({ depth: 0 }, '', fallback); route(); }
}

window.addEventListener('popstate', () => {
  if (sheetOpen) {
    hideSheet();
    if (afterSheetClose) { const f = afterSheetClose; afterSheetClose = null; f(); return; }
  }
  if (location.hash !== state.route.hash) route();
});

function parseRoute() {
  const parts = (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'r' && parts[1]) return { name: 'recipe', id: parts[1] };
  if (parts[0] === 'modifier' && parts[1]) return { name: 'edit', id: parts[1] };
  if (parts[0] === 'nouvelle') return { name: 'edit', id: null };
  if (parts[0] === 'cuisine' && parts[1]) return { name: 'cook', id: parts[1] };
  return { name: 'home' };
}

function showScreen(id) {
  $$('.screen').forEach(s => { s.hidden = s.id !== id; });
}

function route() {
  if (!state.family) return;
  const prev = state.route;
  const r = parseRoute();
  r.hash = location.hash;
  state.route = r;
  if (prev.name === 'cook' && r.name !== 'cook') leaveCook();
  if (r.name === 'home') { showScreen('screen-home'); renderHome(); }
  else if (r.name === 'recipe') { showScreen('screen-recipe'); renderRecipe(true); }
  else if (r.name === 'edit') { showScreen('screen-edit'); renderEditor(r.id); }
  else if (r.name === 'cook') { showScreen('screen-cook'); enterCook(r.id); }
  if (prev.name !== r.name || prev.id !== r.id) window.scrollTo(0, 0);
}

// Rafraîchit l'écran courant quand les données changent (sans toucher au formulaire).
function refresh() {
  const r = state.route;
  if (r.name === 'home') renderHome();
  else if (r.name === 'recipe') renderRecipe(false);
  else if (r.name === 'cook') renderCook();
  else if (r.name === 'edit' && !$('#edit-form')) renderEditor(r.id);
  if (sheetRefresh) sheetRefresh();
}

// ---------- Écran : liste des recettes ----------

function renderHome() {
  renderStatus();
  const h = state.home;
  const all = [...state.recipes.values()];
  const counts = { all: all.length, fav: all.filter(r => r.favorite).length };
  for (const c of RECIPE_CATS) counts[c.id] = all.filter(r => r.category === c.id).length;
  const chip = (id, label) => `<button type="button" class="chip ${h.cat === id ? 'chip-on' : ''}" data-cat="${id}" role="tab" aria-selected="${h.cat === id}">${label}</button>`;
  $('#cat-chips').innerHTML = chip('all', `Toutes · ${counts.all}`) + chip('fav', `❤️ Favoris${counts.fav ? ' · ' + counts.fav : ''}`) +
    RECIPE_CATS.filter(c => c.id !== 'autre' || counts.autre).map(c => chip(c.id, `${c.icon} ${c.label}`)).join('');

  const origins = [...new Set(all.map(r => (r.origin || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  if (h.origin && !origins.includes(h.origin)) h.origin = '';
  $('#filters').innerHTML = all.length ? `
    <select class="input" id="f-sort" aria-label="Trier">
      ${[['recent', '🕒 Récentes'], ['cooked', '🍳 Les plus cuisinées'], ['rating', '⭐ Les mieux notées'], ['quick', '⚡ Les plus rapides'], ['az', '🔤 De A à Z']]
        .map(([v, l]) => `<option value="${v}" ${h.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
    </select>
    ${origins.length > 1 ? `<select class="input" id="f-origin" aria-label="De qui vient la recette">
      <option value="">👵 Toute la famille</option>
      ${origins.map(o => `<option value="${esc(o)}" ${h.origin === o ? 'selected' : ''}>de ${esc(o)}</option>`).join('')}
    </select>` : ''}` : '';

  const words = normalize(h.q).split(' ').filter(Boolean);
  let list = all.filter(r => {
    if (h.cat === 'fav' && !r.favorite) return false;
    if (h.cat !== 'all' && h.cat !== 'fav' && r.category !== h.cat) return false;
    if (h.origin && (r.origin || '').trim() !== h.origin) return false;
    return true;
  }).map(r => ({ r, hit: matchRecipe(r, words) })).filter(x => x.hit);

  const by = {
    recent: (a, b) => (b.r.createdAt || 0) - (a.r.createdAt || 0),
    cooked: (a, b) => (b.r.history || []).length - (a.r.history || []).length || lastCooked(b.r) - lastCooked(a.r),
    rating: (a, b) => ratingInfo(b.r).avg - ratingInfo(a.r).avg || ratingInfo(b.r).count - ratingInfo(a.r).count,
    quick: (a, b) => (totalMinutes(a.r) || 9999) - (totalMinutes(b.r) || 9999),
    az: (a, b) => a.r.name.localeCompare(b.r.name, 'fr')
  }[h.sort] || (() => 0);
  list.sort((a, b) => (words.length ? a.hit.rank - b.hit.rank : 0) || by(a, b) || a.r.name.localeCompare(b.r.name, 'fr'));

  const box = $('#recipe-list');
  if (!all.length) {
    box.innerHTML = `<div class="empty"><div class="empty-icon">📖</div>
      <p><b>Le carnet est encore vide.</b></p>
      <p class="muted">Touchez <b>＋ Recette</b> pour ajouter la première recette de la famille.</p>
      <button type="button" class="btn btn-secondary" data-act="examples">Ajouter 4 recettes d’exemple</button></div>`;
    return;
  }
  if (!list.length) {
    box.innerHTML = `<div class="empty"><div class="empty-icon">🔍</div><p><b>Aucune recette trouvée.</b></p><p class="muted">Essayez un autre mot, ou « Toutes ».</p></div>`;
    return;
  }
  box.innerHTML = list.map(({ r, hit }) => cardHtml(r, hit)).join('');
}

// Recherche : chaque mot doit se trouver dans le nom, l'origine, la catégorie, les ingrédients ou les notes.
function matchRecipe(r, words) {
  if (!words.length) return { rank: 0 };
  const name = normalize(r.name), origin = normalize(r.origin), cat = normalize((RCAT[r.category] || {}).label);
  const ings = (r.ingredients || []).map(i => ({ n: normalize(i.name), raw: i.name }));
  const notes = normalize(r.notes);
  let rank = 0; const hits = [];
  for (const w of words) {
    if (name.includes(w)) continue;
    if (origin.includes(w) || cat.includes(w)) { rank = Math.max(rank, 1); continue; }
    const ing = ings.find(i => i.n.includes(w));
    if (ing) { rank = Math.max(rank, 2); if (!hits.includes(ing.raw)) hits.push(ing.raw); continue; }
    if (notes.includes(w)) { rank = Math.max(rank, 3); continue; }
    return null;
  }
  return { rank, ingredients: hits };
}

function cardHtml(r, hit) {
  const meta = [];
  const t = totalMinutes(r);
  if (t) meta.push(`⏱ ${formatDuration(t)}`);
  if (r.servings) meta.push(`👥 ${r.servings}`);
  const ri = ratingInfo(r);
  if (ri.count) meta.push(`⭐ ${nf.format(ri.avg)}`);
  const n = (r.history || []).length;
  if (n) meta.push(`🍳 ${n}×`);
  const img = r.thumb ? `<img class="rcard-img" src="${esc(r.thumb)}" alt="" loading="lazy">` : `<div class="rcard-img rcard-ph" aria-hidden="true">${placeholder(r)}</div>`;
  return `<button type="button" class="rcard" data-open="${esc(r.id)}">
    ${img}
    <span class="rcard-body">
      <span class="rcard-name">${esc(r.name)}</span>
      ${r.origin ? `<span class="rcard-from">de ${esc(r.origin)}</span>` : ''}
      <span class="rcard-meta">${meta.map(m => `<span>${m}</span>`).join('')}</span>
      ${hit && hit.ingredients && hit.ingredients.length ? `<span class="rcard-hit">🥕 ${esc(hit.ingredients.join(', '))}</span>` : ''}
    </span>
    ${r.favorite ? `<span class="rcard-fav" aria-label="Favori">❤️</span>` : ''}
  </button>`;
}

function renderStatus() {
  const dot = $('#sync-dot');
  if (!dot) return;
  dot.dataset.status = state.status;
  dot.title = { ok: 'Synchronisé', pending: 'Envoi en cours…', offline: 'Hors ligne : sera envoyé au retour du réseau', demo: 'Mode test (non partagé)', loading: 'Connexion…' }[state.status] || '';
  $('#demo-banner').hidden = state.backend?.kind !== 'local';
}

// ---------- Écran : fiche recette ----------

function currentRecipe() {
  return state.route.id ? state.recipes.get(state.route.id) : null;
}

function servingsFor(r) {
  return state.servings.get(r.id) || r.servings || 4;
}

function factorFor(r) {
  return r.servings ? servingsFor(r) / r.servings : 1;
}

function excludedFor(r) {
  if (!state.excluded.has(r.id)) {
    const set = new Set();
    for (const ing of r.ingredients || []) if (isStaple(ing.name)) set.add(looseKey(ing.name));
    state.excluded.set(r.id, set);
  }
  return state.excluded.get(r.id);
}

function renderRecipe(first) {
  const box = $('#screen-recipe');
  const r = currentRecipe();
  if (!r) {
    box.innerHTML = `<div class="rtop"><button class="icon-btn" data-act="back" aria-label="Retour">←</button></div>
      <div class="empty"><div class="empty-icon">🤷</div><p><b>${state.status === 'loading' ? 'Chargement…' : 'Cette recette n’existe plus.'}</b></p></div>`;
    return;
  }
  const f = factorFor(r), n = servingsFor(r);
  const ri = ratingInfo(r);
  const mine = (r.ratings || {})[me()] || 0;
  const hist = [...(r.history || [])].sort((a, b) => (b.at || 0) - (a.at || 0));
  const lines = shoppingLines(r, f, state);
  const onList = new Set(lines.filter(l => l.existing).map(l => l.key));
  const photo = state.photos.get(r.id);
  const heroSrc = photo && photo.v === r.photoV ? photo.data : r.thumb;

  const facts = [];
  if (r.prepMin) facts.push(['Préparation', formatDuration(r.prepMin)]);
  if (r.cookMin) facts.push(['Cuisson', formatDuration(r.cookMin)]);
  if (r.restMin) facts.push(['Repos', formatDuration(r.restMin)]);
  if (r.difficulty) facts.push(['Difficulté', DIFFICULTY[r.difficulty]]);
  facts.push(['Cuisinée', hist.length ? `${hist.length} fois` : 'jamais']);

  const others = Object.entries(r.ratings || {}).filter(([who]) => who !== me());

  box.innerHTML = `
    <div class="rtop">
      <button class="icon-btn" data-act="back" aria-label="Retour">←</button>
      <span class="grow"></span>
      <button class="icon-btn" data-act="fav" aria-pressed="${!!r.favorite}" aria-label="${r.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${r.favorite ? '❤️' : '🤍'}</button>
      <button class="icon-btn" data-act="menu" aria-label="Plus d’options">⋯</button>
    </div>
    ${heroSrc ? `<img class="hero" id="hero" src="${esc(heroSrc)}" alt="Photo : ${esc(r.name)}">` : `<div class="hero-ph" aria-hidden="true">${placeholder(r)}</div>`}
    <div class="rbody">
      <h1 class="rtitle">${esc(r.name)}</h1>
      <div class="muted">${r.origin ? `<span class="rfrom">Recette de ${esc(r.origin)}</span> · ` : ''}${esc((RCAT[r.category] || RCAT.autre).icon + ' ' + (RCAT[r.category] || RCAT.autre).one)}</div>
      <div class="facts">${facts.map(([k, v]) => `<div class="fact"><b>${esc(v)}</b><span>${k}</span></div>`).join('')}</div>

      <div class="rate-row">
        <div>
          <div class="small muted">${me() ? `Note de ${esc(me())}` : 'Votre note'}</div>
          <div class="stars" role="radiogroup" aria-label="Votre note">
            ${[1, 2, 3, 4, 5].map(s => `<button type="button" class="star ${s <= mine ? 'on' : ''}" data-rate="${s}" role="radio" aria-checked="${s === mine}" aria-label="${s} étoile${s > 1 ? 's' : ''}">★</button>`).join('')}
          </div>
        </div>
        <div class="small muted" style="text-align:right">
          ${ri.count ? `<b style="color:var(--text)">Famille : ⭐ ${nf.format(ri.avg)}</b> (${ri.count} avis)` : 'Pas encore notée'}
          ${others.length ? `<br>${others.map(([w, v]) => `${esc(w)} ${'★'.repeat(v)}`).join(' · ')}` : ''}
        </div>
      </div>

      <h2 class="section-title">Ingrédients</h2>
      <div class="servings">
        <button type="button" class="btn btn-ghost" data-serv="-1" aria-label="Une personne de moins">−</button>
        <div class="servings-val">👥 ${n} personne${n > 1 ? 's' : ''}${n !== r.servings ? `<div class="small muted">recette pour ${r.servings}</div>` : ''}</div>
        <button type="button" class="btn btn-ghost" data-serv="1" aria-label="Une personne de plus">+</button>
      </div>
      <ul class="ing-list">
        ${(r.ingredients || []).map(i => `<li>
          <span class="ing-qty">${esc(formatAmount(i, f))}</span>
          <span>${esc(formatName(i, f).replace(/^(de |d’)/, ''))}${i.note ? ` <span class="ing-note">(${esc(i.note)})</span>` : ''}
          ${onList.has(looseKey(i.name)) ? ` <span class="shop-tag">✓ sur la liste</span>` : ''}</span>
        </li>`).join('') || '<li class="muted">Aucun ingrédient.</li>'}
      </ul>

      <div class="actions">
        <button type="button" class="btn btn-green btn-big" data-act="send">🛒 Envoyer dans la liste de courses</button>
        <button type="button" class="btn btn-secondary btn-big" data-act="shopping">📝 Voir la liste de courses par rayon</button>
        <button type="button" class="btn btn-primary btn-big" data-act="cook">👩‍🍳 Mode cuisine</button>
      </div>

      <h2 class="section-title">Préparation</h2>
      <ol class="steps">
        ${(r.steps || []).map((s, i) => {
          const min = s.timer || detectMinutes(s.text);
          return `<li><div class="step-text">${esc(s.text)}${min ? `<div><button type="button" class="btn btn-ghost timer-btn" data-timer="${i}">⏱ Minuteur ${formatDuration(min)}</button></div>` : ''}</div></li>`;
        }).join('') || '<li class="muted">Aucune étape.</li>'}
      </ol>

      ${r.notes ? `<h2 class="section-title">Astuces et souvenirs</h2><div class="notes">${esc(r.notes)}</div>` : ''}

      <h2 class="section-title">Historique</h2>
      <button type="button" class="btn btn-secondary btn-big" data-act="cooked">✅ On l’a cuisinée aujourd’hui</button>
      <ul class="history">
        ${hist.map((e, i) => `<li><span>🍳 ${esc(dateFmt.format(new Date(e.at)))}${e.by ? ` · ${esc(e.by)}` : ''}${e.servings ? ` · ${e.servings} pers.` : ''}</span>
          <button type="button" class="del-h" data-del-hist="${i}" aria-label="Supprimer cette date">✕</button></li>`).join('')}
      </ul>
      ${hist.length ? '' : '<p class="muted small">Pas encore cuisinée. Le mode cuisine propose de l’ajouter à la fin.</p>'}
      <p class="muted small center" style="margin-top:30px">Ajoutée le ${esc(shortDate.format(new Date(r.createdAt || Date.now())))}${r.createdBy ? ' par ' + esc(r.createdBy) : ''}</p>
    </div>`;
  box._hist = hist;
  if (r.photoV && !(photo && photo.v === r.photoV)) loadPhoto(r);
}

async function loadPhoto(r) {
  const v = r.photoV;
  const data = await state.backend.getPhoto(r.id);
  if (!data) return;
  state.photos.set(r.id, { v, data });
  const hero = $('#hero');
  if (hero && state.route.id === r.id) hero.src = data;
}

function setServings(r, delta) {
  const n = Math.max(1, Math.min(60, servingsFor(r) + delta));
  state.servings.set(r.id, n);
  if (navigator.vibrate) navigator.vibrate(8);
  refresh();
}

async function toggleFav(r) {
  await state.backend.updateRecipe(r.id, { favorite: !r.favorite });
  toast(r.favorite ? 'Retirée des favoris' : '❤️ Ajoutée aux favoris');
}

async function rate(r, stars) {
  let who = me();
  if (!who) { who = await askName(); if (!who) return; }
  const current = (r.ratings || {})[who] || 0;
  await state.backend.setRating(r.id, who, current === stars ? 0 : stars);
}

function askName() {
  return new Promise(resolve => {
    let done = false;
    openSheet(`<form id="name-form" class="form" autocomplete="off">
      <h2 class="sheet-title">Qui êtes-vous ?</h2>
      <p class="hint">Votre prénom apparaît à côté de vos notes et dans l’historique. Il n’est demandé qu’une fois sur ce téléphone.</p>
      <input id="name-in" class="input" placeholder="ex. Julie" autocapitalize="words" maxlength="30" required>
      <div class="sheet-actions"><button class="btn btn-primary btn-big" type="submit">Valider</button>
      <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button></div></form>`, root => {
      $('#name-in', root).focus();
      $('#name-form', root).addEventListener('submit', e => {
        e.preventDefault();
        const v = $('#name-in', root).value.trim().replace(/[.~*/\[\]`]/g, '');
        if (!v) return;
        localStorage.setItem(LS.me, v);
        done = true;
        closeSheet();
        resolve(v);
      });
    }, () => { if (!done) resolve(null); });
  });
}

async function markCooked(r, servings) {
  const entry = { at: Date.now(), by: me(), servings: servings || servingsFor(r) };
  await state.backend.addHistory(r.id, entry);
  toast('✅ Ajouté à l’historique', { action: 'Annuler', onAction: () => state.backend.removeHistory(r.id, entry) });
}

// --- Liste de courses ---

async function sendToShopping(r) {
  const plan = planShopping({ recipe: r, factor: factorFor(r), articles: state.articles, memory: state.memory, excluded: excludedFor(r), newId });
  const { adds, updates, skipped } = plan;
  if (!adds.length && !updates.length) {
    toast(skipped.length ? 'Tout est déjà dans la liste de courses 👍' : 'Aucun ingrédient à envoyer');
    return;
  }
  const reverts = updates.map(u => {
    const ex = state.articles.get(u.id) || {};
    const patch = {};
    for (const k of Object.keys(u.patch)) patch[k] = ex[k] === undefined ? null : ex[k];
    return { id: u.id, patch };
  });
  try {
    await state.backend.applyShopping(plan);
  } catch (e) {
    return;
  }
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  const parts = [];
  if (adds.length) parts.push(`${adds.length} ajouté${adds.length > 1 ? 's' : ''}`);
  if (updates.length) parts.push(`${updates.length} complété${updates.length > 1 ? 's' : ''}`);
  const already = skipped.filter(s => s.reason === 'deja').length;
  if (already) parts.push(`${already} déjà dans la liste`);
  toast(`🛒 ${parts.join(', ')}`, {
    action: 'Annuler', duration: 7000,
    onAction: () => state.backend.undoShopping({ addedIds: adds.map(a => a.id), reverts }).then(() => toast('Envoi annulé'))
  });
}

function openShoppingSheet(r) {
  const excluded = excludedFor(r);
  const render = root => {
    const f = factorFor(r), n = servingsFor(r);
    const lines = shoppingLines(r, f, state);
    const byCat = new Map(CATEGORIES.map(c => [c.id, []]));
    lines.forEach(l => (byCat.get(l.category) || byCat.get('autre')).push(l));
    const count = lines.filter(l => !excluded.has(l.key)).length;
    root.innerHTML = `
      <h2 class="sheet-title">🛒 Liste de courses</h2>
      <p class="hint">${esc(r.name)} · <b>${n} personne${n > 1 ? 's' : ''}</b>. Décochez ce que vous avez déjà à la maison.</p>
      ${CATEGORIES.filter(c => byCat.get(c.id).length).map(c => `
        <div class="shop-cat">${c.icon} ${esc(c.label)}</div>
        ${byCat.get(c.id).map(l => `<button type="button" class="shop-line ${excluded.has(l.key) ? '' : 'on'}" data-key="${esc(l.key)}" aria-pressed="${!excluded.has(l.key)}">
          <span class="box">${excluded.has(l.key) ? '' : '✓'}</span>
          <span class="shop-name">${esc(l.name)}${l.staple ? ' <span class="small muted">(on en a toujours ?)</span>' : ''}</span>
          ${l.existing ? '<span class="shop-tag">déjà sur la liste</span>' : ''}
          <span class="shop-detail">${esc(l.detail || (l.qty > 1 ? '× ' + l.qty : ''))}</span>
        </button>`).join('')}`).join('')}
      <div class="sheet-actions">
        <button type="button" class="btn btn-green btn-big" id="shop-send" ${count ? '' : 'disabled'}>🛒 Envoyer ${count} article${count > 1 ? 's' : ''} dans « Nos courses »</button>
        <button type="button" class="btn btn-secondary btn-big" id="shop-share">📤 Partager la liste (SMS, WhatsApp…)</button>
        <a class="btn btn-ghost btn-big" href="../courses/" target="_blank" rel="noopener">Ouvrir l’application « Nos courses » ↗</a>
      </div>`;
    $$('.shop-line', root).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.key;
      if (excluded.has(k)) excluded.delete(k); else excluded.add(k);
      render(root);
    }));
    $('#shop-send', root).addEventListener('click', () => closeSheet(() => sendToShopping(r)));
    $('#shop-share', root).addEventListener('click', () => {
      const text = shoppingText(r, n, shoppingLines(r, factorFor(r), state), excluded);
      shareText(r.name, text);
    });
  };
  openSheet('<div id="shop-root"></div>', root => render($('#shop-root', root)), null, () => {
    const root = $('#shop-root');
    if (root) render(root);
  });
}

async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); toast('📋 Copié : collez-le où vous voulez'); }
  catch { toast('Impossible de copier sur ce téléphone'); }
}

function recipeText(r) {
  const f = factorFor(r), n = servingsFor(r);
  let t = `📖 ${r.name}${r.origin ? ' (recette de ' + r.origin + ')' : ''}\n👥 ${n} personnes`;
  const tm = [r.prepMin && `préparation ${formatDuration(r.prepMin)}`, r.cookMin && `cuisson ${formatDuration(r.cookMin)}`, r.restMin && `repos ${formatDuration(r.restMin)}`].filter(Boolean);
  if (tm.length) t += ` · ${tm.join(', ')}`;
  t += '\n\nIngrédients :\n' + (r.ingredients || []).map(i => '• ' + formatIngredient(i, f)).join('\n');
  t += '\n\nPréparation :\n' + (r.steps || []).map((s, i) => `${i + 1}. ${s.text}`).join('\n');
  if (r.notes) t += `\n\n💡 ${r.notes}`;
  return t;
}

function openRecipeMenu(r) {
  openSheet(`<h2 class="sheet-title">${esc(r.name)}</h2>
    <div class="opt-list">
      <button type="button" class="opt" data-m="edit">✏️ Modifier la recette</button>
      <button type="button" class="opt" data-m="share">📤 Envoyer la recette (texte)</button>
      <button type="button" class="opt" data-m="delete" style="color:var(--danger)">🗑️ Supprimer la recette</button>
    </div>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    $$('[data-m]', root).forEach(b => b.addEventListener('click', () => {
      const m = b.dataset.m;
      if (m === 'edit') closeSheet(() => go('#/modifier/' + encodeURIComponent(r.id)));
      if (m === 'share') closeSheet(() => shareText(r.name, recipeText(r)));
      if (m === 'delete') confirmDelete(r);
    }));
  });
}

function confirmDelete(r) {
  openSheet(`<h2 class="sheet-title">Supprimer « ${esc(r.name)} » ?</h2>
    <p>La recette disparaîtra des deux téléphones.</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-danger-outline btn-big" id="del-yes">🗑️ Oui, supprimer</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Non, la garder</button>
    </div>`, root => {
    $('#del-yes', root).addEventListener('click', async () => {
      const copy = { ...r }; delete copy.id;
      const cached = state.photos.get(r.id);
      const photo = r.photoV ? (cached && cached.v === r.photoV ? cached.data : await state.backend.getPhoto(r.id)) : null;
      await state.backend.deleteRecipe(r.id);
      closeSheet(() => goBack('#/'));
      toast('Recette supprimée', {
        action: 'Annuler', duration: 8000, onAction: async () => {
          if (photo) await state.backend.setPhoto(r.id, photo);
          await state.backend.saveRecipe(r.id, copy);
          toast('Recette restaurée');
        }
      });
    });
  });
}

// ---------- Écran : ajout / modification ----------

let editPhoto = null;   // { full, thumb } nouvelle photo, ou 'remove'

function emptyRecipe() {
  return { name: '', category: 'plat', origin: '', servings: 4, prepMin: 0, cookMin: 0, restMin: 0, difficulty: 1, ingredients: [], steps: [], notes: '' };
}

function renderEditor(id, fromDraft) {
  const existing = id ? state.recipes.get(id) : null;
  if (id && !existing && !fromDraft) {
    $('#screen-edit').innerHTML = `<div class="rtop"><button class="icon-btn" data-act="back">←</button></div><div class="empty"><p>${state.status === 'loading' ? 'Chargement…' : 'Recette introuvable.'}</p></div>`;
    return;
  }
  const r = fromDraft || existing || emptyRecipe();
  if (!fromDraft) editPhoto = null;
  state.editDirty = !!fromDraft;
  const thumb = editPhoto === 'remove' ? null : (editPhoto ? editPhoto.thumb : existing && existing.thumb);
  const draft = readDraft();
  const showDraft = !fromDraft && draft && draft.id === (id || 'new') && draft.at > ((existing && existing.updatedAt) || 0);

  $('#screen-edit').innerHTML = `
    <div class="rtop">
      <button class="icon-btn" data-act="edit-cancel" aria-label="Annuler">✕</button>
      <b class="grow serif" style="font-size:1.15em">${existing ? 'Modifier la recette' : 'Nouvelle recette'}</b>
      <button class="btn btn-primary" data-act="edit-save">Enregistrer</button>
    </div>
    <form id="edit-form" class="form-wrap" autocomplete="off" novalidate>
      ${showDraft ? `<div class="banner" style="margin:10px 0">📝 Un brouillon non enregistré a été retrouvé.
        <div class="row2" style="margin-top:8px"><button type="button" class="btn btn-primary" data-act="draft-restore">Reprendre</button>
        <button type="button" class="btn btn-ghost" data-act="draft-drop">Ignorer</button></div></div>` : ''}

      <label class="photo-pick" aria-label="Photo de la recette">
        ${thumb ? `<img src="${esc(thumb)}" alt="">` : `<span style="font-size:40px">📷</span><span>Ajouter une photo</span><span class="small">(appareil photo ou galerie)</span>`}
        <input type="file" id="e-photo" accept="image/*">
      </label>
      ${thumb ? `<button type="button" class="btn btn-ghost btn-big" style="margin-top:8px" data-act="photo-remove">Retirer la photo</button>` : ''}

      <label class="label" for="e-name">Nom de la recette *</label>
      <input id="e-name" class="input" value="${esc(r.name)}" placeholder="ex. Tarte aux pommes de mamie" autocapitalize="sentences" required>

      <span class="label">Catégorie</span>
      <div class="seg" id="e-cat">${RECIPE_CATS.map(c => `<button type="button" data-v="${c.id}" class="${r.category === c.id ? 'on' : ''}">${c.icon} ${c.one}</button>`).join('')}</div>

      <label class="label" for="e-origin">De qui vient la recette ?</label>
      <input id="e-origin" class="input" value="${esc(r.origin)}" placeholder="Mamie, Maman, Nous…" list="origins" autocapitalize="words">
      <datalist id="origins">${originSuggestions().map(o => `<option value="${esc(o)}">`).join('')}</datalist>
      <div class="chips">${originSuggestions().slice(0, 8).map(o => `<button type="button" class="chip chip-small" data-origin="${esc(o)}">${esc(o)}</button>`).join('')}</div>

      <div class="row2">
        <div><label class="label" for="e-serv">Nombre de personnes</label><input id="e-serv" class="input" type="number" inputmode="numeric" min="1" max="60" value="${r.servings || 4}"></div>
        <div><span class="label">Difficulté</span><div class="seg" id="e-diff">${[1, 2, 3].map(d => `<button type="button" data-v="${d}" class="${(r.difficulty || 1) === d ? 'on' : ''}">${DIFFICULTY[d]}</button>`).join('')}</div></div>
      </div>

      <div class="row3">
        <div><label class="label" for="e-prep">Préparation</label><input id="e-prep" class="input" inputmode="text" placeholder="min" value="${r.prepMin || ''}"></div>
        <div><label class="label" for="e-cook">Cuisson</label><input id="e-cook" class="input" inputmode="text" placeholder="min" value="${r.cookMin || ''}"></div>
        <div><label class="label" for="e-rest">Repos</label><input id="e-rest" class="input" inputmode="text" placeholder="min" value="${r.restMin || ''}"></div>
      </div>
      <p class="hint">En minutes (ou « 1h30 »).</p>

      <h2 class="section-title">Ingrédients <button type="button" class="btn btn-ghost" style="min-height:40px;font-size:.6em" data-act="paste-ings">📋 Coller une liste</button></h2>
      <p class="hint">Astuce : tapez la ligne entière dans « ingrédient » (« 200 g de farine ») : la quantité et l’unité se rangent toutes seules.</p>
      <div id="e-ings">${(r.ingredients || []).map(ingRowHtml).join('')}</div>
      <button type="button" class="btn btn-secondary add-line" data-act="add-ing">＋ Ajouter un ingrédient</button>

      <h2 class="section-title">Étapes</h2>
      <div id="e-steps">${(r.steps || []).map(stepRowHtml).join('')}</div>
      <button type="button" class="btn btn-secondary add-line" data-act="add-step">＋ Ajouter une étape</button>

      <label class="label" for="e-notes">Astuces, souvenirs, variantes</label>
      <textarea id="e-notes" class="input" placeholder="Le secret de mamie…">${esc(r.notes || '')}</textarea>

      <div class="form-actions">
        <button type="button" class="btn btn-primary btn-big" data-act="edit-save">Enregistrer la recette</button>
        <button type="button" class="btn btn-ghost btn-big" data-act="edit-cancel">Annuler</button>
      </div>
    </form>`;
  const root = $('#screen-edit');
  if (!(r.ingredients || []).length) { addIngRow(root, null, false); addIngRow(root, null, false); addIngRow(root, null, false); }
  if (!(r.steps || []).length) { addStepRow(root, null, false); addStepRow(root, null, false); }
  renumberSteps(root);
  $$('textarea', root).forEach(autosize);
  if (!existing && !fromDraft) setTimeout(() => $('#e-name', root)?.focus(), 50);
}

function originSuggestions() {
  const used = [...state.recipes.values()].map(r => (r.origin || '').trim()).filter(Boolean);
  const set = new Map();
  [...used, ...ORIGINS].forEach(o => { if (!set.has(o.toLowerCase())) set.set(o.toLowerCase(), o); });
  return [...set.values()];
}

function unitOptions(sel) {
  const opts = UNIT_CHOICES.includes(sel) || !sel ? UNIT_CHOICES : [...UNIT_CHOICES, sel];
  return opts.map(u => `<option value="${u}" ${u === (sel || '') ? 'selected' : ''}>${u ? esc(UNIT_BY_ID[u].label) : '—'}</option>`).join('');
}

function ingRowHtml(i) {
  i = i || { qty: null, unit: '', name: '', note: '', cat: '' };
  const qty = i.qty === null || i.qty === undefined ? '' : qtyField(i.qty);
  return `<div class="ing-block" data-ing data-cat-manual="${i.cat && i.cat !== guessCategory(i.name) ? '1' : ''}">
    <div class="ing-row">
      <input class="input q-in" inputmode="decimal" placeholder="Qté" value="${esc(qty)}" aria-label="Quantité">
      <select class="input u-in" aria-label="Unité">${unitOptions(i.unit)}</select>
      <input class="input n-in" placeholder="Ingrédient" value="${esc(i.name)}" autocapitalize="sentences" aria-label="Ingrédient">
      <button type="button" class="x-btn" data-act="del-row" aria-label="Supprimer l’ingrédient">✕</button>
    </div>
    <div class="ing-row">
      <select class="input cat-sel" aria-label="Rayon">${CATEGORIES.map(c => `<option value="${c.id}" ${(i.cat || guessCategory(i.name)) === c.id ? 'selected' : ''}>${c.icon} ${esc(c.label)}</option>`).join('')}</select>
      <input class="input note-in" placeholder="précision (facultatif)" value="${esc(i.note || '')}" aria-label="Précision">
    </div>
  </div>`;
}

function stepRowHtml(s) {
  s = s || { text: '', timer: null };
  const det = detectMinutes(s.text);
  return `<div class="step-row" data-step>
    <span class="step-num"></span>
    <div>
      <textarea class="input s-in" rows="2" placeholder="Décrivez l’étape…" aria-label="Texte de l’étape">${esc(s.text)}</textarea>
      <div class="step-timer">⏱ Minuteur (min) <input class="input t-in" inputmode="decimal" placeholder="${det ? 'auto : ' + esc(formatDuration(det)) : 'aucun'}" value="${s.timer ? esc(String(s.timer).replace('.', ',')) : ''}" aria-label="Minuteur en minutes"></div>
    </div>
    <button type="button" class="x-btn" data-act="del-row" aria-label="Supprimer l’étape">✕</button>
  </div>`;
}

function addIngRow(root, ing, focus = true) {
  const box = $('#e-ings', root);
  box.insertAdjacentHTML('beforeend', ingRowHtml(ing));
  if (focus) box.lastElementChild.querySelector('.n-in').focus();
}

function addStepRow(root, step, focus = true) {
  const box = $('#e-steps', root);
  box.insertAdjacentHTML('beforeend', stepRowHtml(step));
  renumberSteps(root);
  const ta = box.lastElementChild.querySelector('textarea');
  autosize(ta);
  if (focus) ta.focus();
}

function renumberSteps(root) {
  $$('#e-steps .step-num', root).forEach((el, i) => { el.textContent = i + 1; });
}

function autosize(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.max(ta.scrollHeight + 2, 60) + 'px';
}

// Une ligne entière tapée dans « ingrédient » (« 200 g de farine ») est rangée dans les bonnes cases.
function smartSplitIngredient(block) {
  const n = $('.n-in', block), q = $('.q-in', block), u = $('.u-in', block);
  const text = n.value.trim();
  if (!text) return;
  if (!q.value.trim() && /^[\d½¼¾⅓⅔]|^(une?|deux|trois|quatre|cinq|six|douze|une douzaine)\s/i.test(text)) {
    const p = parseIngredient(text);
    if (p && p.qty !== null) {
      q.value = qtyField(p.qty);
      u.innerHTML = unitOptions(p.unit);
      n.value = p.name;
      if (p.note && !$('.note-in', block).value) $('.note-in', block).value = p.note;
    }
  }
  if (!block.dataset.catManual) $('.cat-sel', block).value = guessCategory(n.value);
}

function collectForm(root) {
  const val = sel => $(sel, root).value;
  const ingredients = $$('[data-ing]', root).map(b => {
    const name = $('.n-in', b).value.trim();
    if (!name) return null;
    return {
      qty: parseQtyInput($('.q-in', b).value),
      unit: $('.u-in', b).value,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      note: $('.note-in', b).value.trim(),
      cat: $('.cat-sel', b).value
    };
  }).filter(Boolean);
  const steps = $$('[data-step]', root).map(b => {
    const text = $('.s-in', b).value.trim();
    if (!text) return null;
    const t = parseMinutesInput($('.t-in', b).value);
    return { text, timer: t || null };
  }).filter(Boolean);
  return {
    name: val('#e-name').trim(),
    category: ($('#e-cat .on', root) || {}).dataset?.v || 'plat',
    origin: val('#e-origin').trim(),
    servings: Math.max(1, Math.min(60, parseInt(val('#e-serv'), 10) || 4)),
    difficulty: +(($('#e-diff .on', root) || {}).dataset?.v || 1),
    prepMin: parseMinutesInput(val('#e-prep')),
    cookMin: parseMinutesInput(val('#e-cook')),
    restMin: parseMinutesInput(val('#e-rest')),
    ingredients, steps,
    notes: val('#e-notes').trim()
  };
}

function readDraft() {
  try { return JSON.parse(localStorage.getItem(LS.draft)); } catch { return null; }
}

let draftTimer = null;
function saveDraftSoon() {
  state.editDirty = true;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    const root = $('#screen-edit');
    if (!$('#edit-form', root)) return;
    const data = collectForm(root);
    try { localStorage.setItem(LS.draft, JSON.stringify({ id: state.route.id || 'new', at: Date.now(), data })); } catch { /* plein */ }
  }, 400);
}

function clearDraft() {
  clearTimeout(draftTimer);
  localStorage.removeItem(LS.draft);
  state.editDirty = false;
}

async function saveRecipe() {
  const root = $('#screen-edit');
  const data = collectForm(root);
  if (!data.name) {
    toast('Donnez un nom à la recette');
    $('#e-name', root).focus();
    return;
  }
  const btns = $$('[data-act="edit-save"]', root);
  btns.forEach(b => { b.disabled = true; });
  const id = state.route.id || newId();
  const existing = state.recipes.get(id);
  const now = Date.now();
  const payload = { ...data, updatedAt: now };
  if (!existing) Object.assign(payload, { createdAt: now, createdBy: me(), favorite: false, ratings: {}, history: [] });
  try {
    if (editPhoto && editPhoto !== 'remove') {
      await state.backend.setPhoto(id, editPhoto.full);
      payload.thumb = editPhoto.thumb;
      payload.photoV = now;
      state.photos.set(id, { v: now, data: editPhoto.full });
    } else if (editPhoto === 'remove') {
      payload.thumb = null;
      payload.photoV = null;
      state.backend.deletePhoto(id);
    }
    await state.backend.saveRecipe(id, payload);
  } catch (e) {
    btns.forEach(b => { b.disabled = false; });
    return;
  }
  clearDraft();
  editPhoto = null;
  toast(existing ? 'Recette enregistrée' : '📖 Recette ajoutée au carnet');
  const target = '#/r/' + encodeURIComponent(id);
  if (existing) goBack(target);
  else { history.replaceState({ depth: (history.state && history.state.depth) || 0 }, '', target); route(); }
}

function cancelEdit() {
  if (!state.editDirty) { clearDraft(); goBack(state.route.id ? '#/r/' + encodeURIComponent(state.route.id) : '#/'); return; }
  openSheet(`<h2 class="sheet-title">Abandonner les modifications ?</h2>
    <div class="sheet-actions">
      <button type="button" class="btn btn-danger-outline btn-big" id="drop-yes">Oui, abandonner</button>
      <button type="button" class="btn btn-primary btn-big" data-close>Non, continuer</button>
    </div>`, root => {
    $('#drop-yes', root).addEventListener('click', () => {
      clearDraft();
      closeSheet(() => goBack(state.route.id ? '#/r/' + encodeURIComponent(state.route.id) : '#/'));
    });
  });
}

function openPasteSheet() {
  openSheet(`<h2 class="sheet-title">📋 Coller une liste d’ingrédients</h2>
    <p class="hint">Un ingrédient par ligne, par exemple copié d’un SMS ou d’un site :<br>« 250 g de farine », « 3 œufs », « 1 pincée de sel ».</p>
    <textarea id="paste-in" class="input" rows="8" placeholder="250 g de farine&#10;3 œufs&#10;50 cl de lait"></textarea>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary btn-big" id="paste-ok">Ajouter ces ingrédients</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>`, root => {
    $('#paste-in', root).focus();
    $('#paste-ok', root).addEventListener('click', () => {
      const list = parseIngredientList($('#paste-in', root).value);
      const edit = $('#screen-edit');
      $$('[data-ing]', edit).forEach(b => { if (!$('.n-in', b).value.trim()) b.remove(); });
      list.forEach(i => addIngRow(edit, i, false));
      saveDraftSoon();
      closeSheet();
      toast(`${list.length} ingrédient${list.length > 1 ? 's' : ''} ajouté${list.length > 1 ? 's' : ''}`);
    });
  });
}

// Photos : réduites sur le téléphone avant l'envoi (la base gratuite limite chaque fiche à 1 Mo).
async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const draw = (max, square, quality) => {
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      let sx = 0, sy = 0, sw = w0, sh = h0;
      if (square) { const s = Math.min(w0, h0); sx = (w0 - s) / 2; sy = (h0 - s) / 2; sw = sh = s; }
      const k = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.round(sw * k); c.height = Math.round(sh * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';                 // fond blanc (images transparentes)
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    };
    let full = draw(1280, false, 0.72);
    if (full.length > 700000) full = draw(1024, false, 0.62);
    if (full.length > 700000) full = draw(800, false, 0.55);
    return { full, thumb: draw(240, true, 0.68) };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

// ---------- Mode cuisine ----------

let wakeLock = null;

async function requestWake() {
  if (!('wakeLock' in navigator)) { updateWakeLabel(false); return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    updateWakeLabel(true);
    wakeLock.addEventListener('release', () => { wakeLock = null; updateWakeLabel(false); });
  } catch { updateWakeLabel(false); }
}

function updateWakeLabel(on) {
  const el = $('#wake');
  if (!el) return;
  el.classList.toggle('on', on);
  el.textContent = on ? '🔆 Écran maintenu allumé' : ('wakeLock' in navigator ? '🔅 Touchez l’écran pour le garder allumé' : '🔅 Écran : réglez la mise en veille du téléphone');
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (state.route.name === 'cook' && !wakeLock) requestWake();
    tickTimers();
  }
});

function enterCook(id) {
  if (!state.cook || state.cook.id !== id) state.cook = { id, step: -1, checked: new Set() };
  renderCook();
  requestWake();
}

function leaveCook() {
  if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
}

function renderCook() {
  const box = $('#screen-cook');
  const r = state.recipes.get(state.cook && state.cook.id);
  if (!r) { box.innerHTML = `<div class="cook-top"><button class="icon-btn" data-act="back">✕</button></div><div class="empty"><p>Chargement…</p></div>`; return; }
  const steps = r.steps || [];
  const c = state.cook;
  c.step = Math.max(-1, Math.min(steps.length, c.step));
  const f = factorFor(r), n = servingsFor(r);
  const size = +(localStorage.getItem(LS.cookSize) || 30);
  const total = steps.length + 1;
  let main;
  if (c.step === -1) {
    main = `<div class="cook-step-n">Avant de commencer</div>
      <div class="cook-text" style="font-size:calc(var(--cook-size) * .8)">Sortez les ingrédients <span class="muted">(${n} pers.)</span> :</div>
      <div>${(r.ingredients || []).map((i, k) => `<button type="button" class="shop-line ${c.checked.has(k) ? '' : 'on'}" data-ck="${k}" style="font-size:calc(var(--cook-size) * .62)">
        <span class="box">${c.checked.has(k) ? '' : '✓'}</span><span class="shop-name">${esc(formatIngredient(i, f))}</span></button>`).join('') || '<p class="muted">Aucun ingrédient.</p>'}</div>
      <p class="muted small">Touchez un ingrédient quand il est prêt.</p>`;
  } else if (c.step < steps.length) {
    const s = steps[c.step];
    const min = s.timer || detectMinutes(s.text);
    main = `<div class="cook-step-n">Étape ${c.step + 1} sur ${steps.length}</div>
      <div class="cook-text">${esc(s.text)}</div>
      ${min ? `<button type="button" class="btn btn-secondary btn-big cook-timer" data-timer="${c.step}">⏱ Lancer le minuteur · ${formatDuration(min)}</button>` : ''}`;
  } else {
    main = `<div class="center"><div style="font-size:80px">🎉</div>
      <div class="cook-text">Bon appétit !</div>
      <button type="button" class="btn btn-primary btn-big cook-timer" data-act="cook-done">✅ On l’a cuisinée aujourd’hui</button>
      <p class="muted small">Ajoute la date à l’historique de la recette.</p></div>`;
  }
  box.style.setProperty('--cook-size', size + 'px');
  box.innerHTML = `
    <div class="cook-top">
      <button class="icon-btn" data-act="back" aria-label="Quitter le mode cuisine">✕</button>
      <div class="grow"><div class="cook-name">${esc(r.name)}</div><div id="wake" class="wake"></div></div>
      <button class="icon-btn" data-act="cook-ings" aria-label="Voir les ingrédients">🥕</button>
      <button class="icon-btn" data-act="cook-size" data-d="-3" aria-label="Texte plus petit" style="font-size:16px">A−</button>
      <button class="icon-btn" data-act="cook-size" data-d="3" aria-label="Texte plus grand">A+</button>
    </div>
    <div class="cook-progress"><div style="width:${Math.round(((c.step + 1) / total) * 100)}%"></div></div>
    <main class="cook-main" id="cook-main">${main}</main>
    <div class="cook-nav">
      <button type="button" class="btn btn-ghost" data-act="cook-prev" ${c.step <= -1 ? 'disabled' : ''}>◀ Retour</button>
      ${c.step < steps.length ? `<button type="button" class="btn btn-primary" data-act="cook-next">${c.step === -1 ? 'Commencer ▶' : c.step === steps.length - 1 ? 'Terminer ▶' : 'Suivant ▶'}</button>`
        : `<button type="button" class="btn btn-primary" data-act="back">Quitter</button>`}
    </div>`;
  updateWakeLabel(!!wakeLock);
}

function cookMove(d) {
  if (!state.cook) return;
  const r = state.recipes.get(state.cook.id);
  const max = (r.steps || []).length;
  const next = Math.max(-1, Math.min(max, state.cook.step + d));
  if (next === state.cook.step) return;
  state.cook.step = next;
  if (navigator.vibrate) navigator.vibrate(10);
  renderCook();
  $('#cook-main')?.scrollTo(0, 0);
}

function openCookIngredients(r) {
  const f = factorFor(r);
  openSheet(`<h2 class="sheet-title">🥕 Ingrédients · ${servingsFor(r)} pers.</h2>
    <ul class="ing-list" style="font-size:1.1em">${(r.ingredients || []).map(i => `<li><span class="ing-qty">${esc(formatAmount(i, f))}</span><span>${esc(formatName(i, f).replace(/^(de |d’)/, ''))}${i.note ? ` <span class="ing-note">(${esc(i.note)})</span>` : ''}</span></li>`).join('')}</ul>
    <div class="sheet-actions"><button type="button" class="btn btn-primary btn-big" data-close>Fermer</button></div>`);
}

// Balayer vers la gauche / la droite pour changer d'étape.
let touchX = null, touchY = null;
document.addEventListener('touchstart', e => {
  if (state.route.name !== 'cook' || sheetOpen) return;
  touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
  touchX = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) cookMove(dx < 0 ? 1 : -1);
}, { passive: true });

// ---------- Minuteurs ----------

let audioCtx = null, alarmLoop = null, tickTimer = null;

function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* pas de son */ }
}

function beep() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  [0, 0.25, 0.5].forEach(d => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.6, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
    o.connect(g).connect(audioCtx.destination);
    o.start(t + d); o.stop(t + d + 0.22);
  });
}

function loadTimers() {
  try { state.timers = JSON.parse(localStorage.getItem(LS.timers)) || []; } catch { state.timers = []; }
}
function saveTimers() { localStorage.setItem(LS.timers, JSON.stringify(state.timers)); }

function startTimer(r, stepIndex) {
  const s = (r.steps || [])[stepIndex];
  if (!s) return;
  const min = s.timer || detectMinutes(s.text);
  if (!min) return;
  unlockAudio();
  const label = `Étape ${stepIndex + 1} · ${r.name}`;
  const existing = state.timers.find(t => t.label === label && !t.done);
  if (existing) { toast('Ce minuteur tourne déjà'); return; }
  state.timers.push({ id: newId(), label, recipeId: r.id, total: min * 60000, end: Date.now() + min * 60000, paused: null, done: false });
  saveTimers();
  toast(`⏱ Minuteur lancé : ${formatDuration(min)}`);
  tickTimers();
}

function remaining(t) {
  return t.paused !== null && t.paused !== undefined ? t.paused : t.end - Date.now();
}

function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
}

function tickTimers() {
  let ringing = false, changed = false;
  for (const t of state.timers) {
    if (!t.done && t.paused == null && remaining(t) <= 0) { t.done = true; changed = true; }
    if (t.done) ringing = true;
  }
  if (changed) saveTimers();
  renderTimerBar();
  if (ringing) startAlarm(); else stopAlarmSound();
  clearTimeout(tickTimer);
  if (state.timers.length) tickTimer = setTimeout(tickTimers, 500);
}

let timerBarKey = '';
const clockText = t => t.done ? '⏰ 0:00' : (t.paused != null ? '⏸ ' : '') + fmtClock(remaining(t));
function renderTimerBar() {
  const bar = $('#timer-bar');
  document.body.classList.toggle('has-timers', state.timers.length > 0);
  if (!state.timers.length) { bar.hidden = true; bar.innerHTML = ''; timerBarKey = ''; return; }
  bar.hidden = false;
  // On ne reconstruit la barre que si les minuteurs changent : sinon on met
  // seulement l'heure à jour (pas de bouton remplacé sous le doigt).
  const key = state.timers.map(t => t.id + (t.done ? 'd' : '') + (t.paused != null ? 'p' : '')).join('|');
  if (key !== timerBarKey) {
    timerBarKey = key;
    bar.innerHTML = state.timers.map(t => `<div class="tchip ${t.done ? 'done' : ''}" data-tid="${t.id}">
      <div role="button" tabindex="0" data-tact="open"><b>${clockText(t)}</b><div class="tlabel">${esc(t.label)}</div></div>
      <button type="button" data-tact="stop" aria-label="Arrêter le minuteur">✕</button></div>`).join('');
  } else {
    state.timers.forEach(t => { const b = bar.querySelector(`[data-tid="${t.id}"] b`); if (b) b.textContent = clockText(t); });
  }
}

let alarmKey = '';
function startAlarm() {
  const done = state.timers.filter(t => t.done);
  const box = $('#alarm');
  const key = done.map(t => t.id).join('|');
  if (!box.hidden && key === alarmKey) return;
  alarmKey = key;
  box.hidden = false;
  box.innerHTML = `<div class="big">⏰</div><h2>C’est prêt !</h2>
    <div>${done.map(t => esc(t.label)).join('<br>')}</div>
    <button type="button" class="btn" id="alarm-stop">Arrêter la sonnerie</button>`;
  $('#alarm-stop').onclick = () => {
    state.timers = state.timers.filter(t => !t.done);
    saveTimers();
    box.hidden = true;
    stopAlarmSound();
    tickTimers();
  };
  if (!alarmLoop) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iPhone ancien */ }
    unlockAudio();
    const ring = () => { beep(); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); };
    ring();
    alarmLoop = setInterval(ring, 1400);
    setTimeout(stopAlarmSound, 120000);
  }
}

function stopAlarmSound() {
  if (alarmLoop) { clearInterval(alarmLoop); alarmLoop = null; }
  try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* rien */ }
  if (!state.timers.some(t => t.done)) $('#alarm').hidden = true;
}

function openTimerSheet(id) {
  const render = root => {
    const t = state.timers.find(x => x.id === id);
    if (!t) { closeSheet(); return; }
    root.innerHTML = `<h2 class="sheet-title">⏱ ${esc(t.label)}</h2>
      <div class="code-box" id="t-clock">${fmtClock(remaining(t))}</div>
      <div class="row3">
        <button type="button" class="btn btn-secondary" data-add="1">+1 min</button>
        <button type="button" class="btn btn-secondary" data-add="5">+5 min</button>
        <button type="button" class="btn btn-secondary" data-pause>${t.paused != null ? '▶ Reprendre' : '⏸ Pause'}</button>
      </div>
      <div class="sheet-actions">
        ${t.recipeId && state.recipes.has(t.recipeId) ? `<button type="button" class="btn btn-ghost btn-big" data-goto>Voir la recette</button>` : ''}
        <button type="button" class="btn btn-danger-outline btn-big" data-stop>Arrêter ce minuteur</button>
        <button type="button" class="btn btn-primary btn-big" data-close>Fermer</button>
      </div>`;
    $$('[data-add]', root).forEach(b => b.addEventListener('click', () => {
      const ms = +b.dataset.add * 60000;
      if (t.paused != null) t.paused += ms; else t.end = Math.max(t.end, Date.now()) + ms;
      t.done = false; saveTimers(); tickTimers(); render(root);
    }));
    $('[data-pause]', root).addEventListener('click', () => {
      if (t.paused != null) { t.end = Date.now() + t.paused; t.paused = null; } else t.paused = Math.max(0, t.end - Date.now());
      saveTimers(); tickTimers(); render(root);
    });
    $('[data-stop]', root).addEventListener('click', () => { state.timers = state.timers.filter(x => x.id !== id); saveTimers(); tickTimers(); closeSheet(); });
    $('[data-goto]', root)?.addEventListener('click', () => closeSheet(() => go('#/r/' + encodeURIComponent(t.recipeId))));
  };
  openSheet('<div id="t-root"></div>', root => render($('#t-root', root)), null, () => {
    const t = state.timers.find(x => x.id === id), el = $('#t-clock');
    if (t && el) el.textContent = fmtClock(remaining(t));
  });
}

// ---------- Feuilles (fenêtres du bas) ----------

let sheetOpen = false, sheetOnClose = null, sheetRefresh = null, afterSheetClose = null;

function openSheet(html, onMount, onClose, onRefresh) {
  if (sheetOpen && sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  $('#sheet-content').innerHTML = html;
  $('#sheet').hidden = false;
  $('#sheet-backdrop').hidden = false;
  requestAnimationFrame(() => { $('#sheet').classList.add('open'); $('#sheet-backdrop').classList.add('open'); });
  if (!sheetOpen) {
    sheetOpen = true;
    history.pushState({ sheet: true, depth: (history.state && history.state.depth) || 0 }, '', location.hash || '#/');
  }
  sheetOnClose = onClose || null;
  sheetRefresh = onRefresh || null;
  $('#sheet').scrollTop = 0;
  if (onMount) onMount($('#sheet-content'));
}

function hideSheet() {
  sheetOpen = false;
  sheetRefresh = null;
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  $('#sheet').classList.remove('open');
  $('#sheet-backdrop').classList.remove('open');
  setTimeout(() => { if (!sheetOpen) { $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; $('#sheet-content').innerHTML = ''; } }, 220);
}

// after : action à faire une fois la feuille fermée (ex. changer d'écran).
function closeSheet(after) {
  if (!sheetOpen) { if (typeof after === 'function') after(); return; }
  if (history.state && history.state.sheet) {
    afterSheetClose = typeof after === 'function' ? after : null;
    history.back();   // → popstate → hideSheet → after
  } else {
    hideSheet();
    if (typeof after === 'function') after();
  }
}

// ---------- Réglages ----------

function openSettings() {
  const theme = localStorage.getItem(LS.theme) || 'auto';
  const text = localStorage.getItem(LS.text) || 'normal';
  const seg = (name, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${name}="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  openSheet(`
    <h2 class="sheet-title">⚙️ Réglages</h2>
    <span class="label">Notre code de partage familial</span>
    <div class="code-box">${esc(state.family)}</div>
    <div class="row2">
      <button type="button" class="btn btn-secondary" id="s-share">📤 Envoyer</button>
      <button type="button" class="btn btn-secondary" id="s-copy">📋 Copier</button>
    </div>
    <p class="hint">Sur l’autre téléphone : ouvrez l’application et tapez ce code. C’est <b>le même code</b> que dans « Nos courses ».</p>

    <label class="label" for="s-name">Mon prénom (pour les notes et l’historique)</label>
    <input id="s-name" class="input" value="${esc(me())}" placeholder="ex. Julie" maxlength="30" autocapitalize="words">

    <span class="label">Affichage</span>
    ${seg('theme', theme, [['auto', '📱 Auto'], ['light', '☀️ Clair'], ['dark', '🌙 Sombre']])}
    <div style="height:8px"></div>
    ${seg('text', text, [['normal', 'Texte normal'], ['grand', 'Texte grand']])}

    <span class="label">Sauvegarde</span>
    <div class="opt-list">
      <button type="button" class="opt" id="s-export">💾 Exporter toutes les recettes (fichier)</button>
      <label class="opt" style="position:relative">📂 Importer un fichier de sauvegarde<input type="file" id="s-import" accept=".json,application/json" style="position:absolute;inset:0;opacity:0"></label>
      <button type="button" class="opt" id="s-examples">📖 Ajouter les recettes d’exemple</button>
      <a class="opt" href="../courses/" target="_blank" rel="noopener">🛒 Ouvrir « Nos courses » ↗</a>
    </div>

    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost btn-big" id="s-leave">Changer de code familial</button>
      <button type="button" class="btn btn-primary btn-big" data-close>Fermer</button>
    </div>
    <p class="muted small center">${state.backend.kind === 'local' ? 'Mode test (non partagé)' : 'Synchronisé avec Firebase'} · ${state.recipes.size} recette${state.recipes.size > 1 ? 's' : ''}</p>`, root => {
    $('#s-share', root).addEventListener('click', () => shareText('Nos recettes',
      `Notre carnet de recettes de famille 📖\nOuvre ce lien : ${location.origin + location.pathname}?famille=${encodeURIComponent(state.family)}\nCode familial : ${state.family}`));
    $('#s-copy', root).addEventListener('click', () => navigator.clipboard.writeText(state.family).then(() => toast('Code copié'), () => toast(state.family)));
    $('#s-name', root).addEventListener('change', e => {
      const v = e.target.value.trim().replace(/[.~*/\[\]`]/g, '');
      if (v) localStorage.setItem(LS.me, v); else localStorage.removeItem(LS.me);
      toast('Prénom enregistré');
    });
    $$('[data-theme]', root).forEach(b => b.addEventListener('click', () => {
      localStorage.setItem(LS.theme, b.dataset.theme);
      applyTheme();
      $$('[data-theme]', root).forEach(x => x.classList.toggle('on', x === b));
    }));
    $$('[data-text]', root).forEach(b => b.addEventListener('click', () => {
      localStorage.setItem(LS.text, b.dataset.text);
      document.documentElement.dataset.text = b.dataset.text;
      $$('[data-text]', root).forEach(x => x.classList.toggle('on', x === b));
    }));
    $('#s-export', root).addEventListener('click', exportAll);
    $('#s-import', root).addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); });
    $('#s-examples', root).addEventListener('click', () => { addExamples(); closeSheet(); });
    $('#s-leave', root).addEventListener('click', () => {
      if (!confirm('Changer de code ? Les recettes restent enregistrées sous l’ancien code.')) return;
      localStorage.removeItem(LS.family);
      location.href = location.pathname + (USE_EMULATOR ? '?emulateur=1' : '');
    });
  });
}

function applyTheme() {
  let t = localStorage.getItem(LS.theme) || 'auto';
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'dark' ? '#1a1411' : '#b45309';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

async function exportAll() {
  toast('Préparation du fichier…');
  const recipes = [];
  for (const r of state.recipes.values()) {
    const copy = { ...r };
    if (r.photoV) copy.photo = await state.backend.getPhoto(r.id);
    recipes.push(copy);
  }
  const blob = new Blob([JSON.stringify({ format: 'nos-recettes', version: 1, exportedAt: new Date().toISOString(), recipes }, null, 1)], { type: 'application/json' });
  const name = `recettes-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde des recettes' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function importFile(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.format !== 'nos-recettes' || !Array.isArray(data.recipes)) throw new Error('format');
    let n = 0;
    for (const raw of data.recipes) {
      if (!raw || !raw.name) continue;
      const { id, photo, ...rest } = raw;
      const rid = String(id || newId()).replace(/\//g, '-');
      if (photo) await state.backend.setPhoto(rid, photo);
      await state.backend.saveRecipe(rid, rest);
      n++;
    }
    closeSheet();
    toast(`📂 ${n} recette${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}`);
  } catch {
    toast('Ce fichier n’est pas une sauvegarde de « Nos recettes »');
  }
}

async function addExamples() {
  const now = Date.now();
  let n = 0;
  for (const [i, ex] of EXEMPLES.entries()) {
    if (state.recipes.has(ex.id)) continue;
    const { id, ...data } = ex;
    await state.backend.saveRecipe(id, { ...data, createdAt: now - i * 1000, updatedAt: now, createdBy: '', favorite: false, ratings: {}, history: [] });
    n++;
  }
  toast(n ? `📖 ${n} recettes d’exemple ajoutées` : 'Les exemples sont déjà dans le carnet');
}

// ---------- Messages ----------

let toastTimer = null;
function toast(msg, { action, onAction, duration = 3500 } = {}) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  el.hidden = false;
  if (action) el.querySelector('button').onclick = () => { hideToast(); onAction(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration);
}
function hideToast() { $('#toast').hidden = true; }

function explainError(err) {
  const code = (err && err.code) || '';
  if (code.includes('permission-denied')) return 'Accès refusé par Firebase : les règles de sécurité ne connaissent pas encore les recettes. Suivez l’étape 1 du guide d’installation (copier les nouvelles règles).';
  if (code.includes('admin-restricted-operation') || code.includes('operation-not-allowed')) return 'La connexion anonyme n’est pas activée dans Firebase (Authentication → Anonyme).';
  if (code.includes('unavailable')) return 'Pas de réseau : vos modifications seront envoyées au retour de la connexion.';
  if (code.includes('resource-exhausted')) return 'La photo ou la recette est trop lourde. Essayez une autre photo.';
  return 'Erreur de synchronisation : ' + (err && err.message ? err.message : err);
}

function showError(err) {
  console.error(err);
  const el = $('#error-banner');
  if (!el) return;
  el.textContent = explainError(err);
  el.hidden = false;
  if (!(err && String(err.code).includes('permission-denied'))) setTimeout(() => { el.hidden = true; }, 8000);
  if (state.route.name !== 'home') toast(explainError(err), { duration: 7000 });
}

// ---------- Démarrage ----------

async function startFamily(code) {
  state.family = code;
  localStorage.setItem(LS.family, code);
  // Le code reste dans l'adresse (?famille=…), comme dans « Nos courses » : sur iPhone,
  // l'icône de l'écran d'accueil a sa propre mémoire et rouvre cette adresse.
  const url = new URL(location.href);
  url.searchParams.delete('code');
  if (url.searchParams.get('famille') !== code) url.searchParams.set('famille', code);
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  state.status = 'loading';
  const handlers = {
    onRecipes: m => { state.recipes = m; refresh(); },
    onArticles: m => { state.articles = m; if (state.route.name === 'recipe') refresh(); else if (sheetRefresh) sheetRefresh(); },
    onMemory: m => { state.memory = m; },
    onStatus: s => { if (s !== state.status) { state.status = s; renderStatus(); } },
    onError: showError
  };
  try {
    state.backend = isConfigured ? await createFirebaseBackend(code, handlers) : createLocalBackend(code, handlers);
  } catch (err) {
    console.error(err);
    state.family = null;
    showJoin(code);
    const el = $('#join-error');
    el.textContent = 'Connexion impossible. Vérifiez le réseau (la toute première ouverture a besoin d’internet), puis réessayez. ' + explainError(err);
    el.hidden = false;
    return;
  }
  if (!history.state) history.replaceState({ depth: 0 }, '', location.hash || '#/');
  route();
}

function showJoin(prefill) {
  showScreen('screen-join');
  const input = $('#join-code');
  if (prefill) input.value = prefill;
  const fromCourses = normalizeCode(localStorage.getItem(LS.coursesFamily));
  const det = $('#join-detected');
  if (fromCourses.length >= 6 && fromCourses !== prefill) {
    det.hidden = false;
    det.innerHTML = `<b>🛒 Code de « Nos courses » trouvé sur ce téléphone :</b>
      <div class="code-box">${esc(fromCourses)}</div>
      <button type="button" class="btn btn-primary btn-big" id="use-courses">Utiliser ce code</button>`;
    $('#use-courses').addEventListener('click', () => join(fromCourses));
  }
}

function join(code) {
  code = normalizeCode(code);
  const err = $('#join-error');
  if (code.length < 6) {
    err.textContent = 'Le code doit faire au moins 6 caractères (ex. FRAISE-7K3P).';
    err.hidden = false;
    return;
  }
  err.hidden = true;
  startFamily(code);
}

function bindEvents() {
  $('#form-join').addEventListener('submit', e => { e.preventDefault(); join($('#join-code').value); });
  $('#btn-create').addEventListener('click', () => {
    const code = generateCode();
    join(code);
    setTimeout(() => toast(`Votre code : ${code}. Retrouvez-le dans ⚙️ Réglages.`, { duration: 7000 }), 400);
  });
  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-add').addEventListener('click', () => go('#/nouvelle'));
  $('#search').addEventListener('input', e => { state.home.q = e.target.value; renderHome(); });

  $('#screen-home').addEventListener('click', e => {
    const c = e.target.closest('[data-cat]');
    if (c) { state.home.cat = c.dataset.cat; renderHome(); return; }
    const o = e.target.closest('[data-open]');
    if (o) { go('#/r/' + encodeURIComponent(o.dataset.open)); return; }
    if (e.target.closest('[data-act="examples"]')) addExamples();
  });
  $('#screen-home').addEventListener('change', e => {
    if (e.target.id === 'f-sort') { state.home.sort = e.target.value; renderHome(); }
    if (e.target.id === 'f-origin') { state.home.origin = e.target.value; renderHome(); }
  });

  $('#screen-recipe').addEventListener('click', e => {
    const r = currentRecipe();
    const t = e.target.closest('[data-act],[data-serv],[data-rate],[data-timer],[data-del-hist]');
    if (!t) return;
    if (t.dataset.act === 'back') return goBack('#/');
    if (!r) return;
    if (t.dataset.serv) return setServings(r, +t.dataset.serv);
    if (t.dataset.rate) return rate(r, +t.dataset.rate);
    if (t.dataset.timer) return startTimer(r, +t.dataset.timer);
    if (t.dataset.delHist !== undefined) {
      const entry = $('#screen-recipe')._hist[+t.dataset.delHist];
      if (entry) state.backend.removeHistory(r.id, entry).then(() => toast('Date supprimée', { action: 'Annuler', onAction: () => state.backend.addHistory(r.id, entry) }));
      return;
    }
    const act = t.dataset.act;
    if (act === 'fav') toggleFav(r);
    if (act === 'menu') openRecipeMenu(r);
    if (act === 'send') sendToShopping(r);
    if (act === 'shopping') openShoppingSheet(r);
    if (act === 'cook') go('#/cuisine/' + encodeURIComponent(r.id));
    if (act === 'cooked') markCooked(r);
  });

  const edit = $('#screen-edit');
  edit.addEventListener('submit', e => e.preventDefault());
  edit.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'back') return goBack('#/');
    if (act === 'edit-save') return saveRecipe();
    if (act === 'edit-cancel') return cancelEdit();
    if (act === 'add-ing') { addIngRow(edit); saveDraftSoon(); return; }
    if (act === 'add-step') { addStepRow(edit); saveDraftSoon(); return; }
    if (act === 'paste-ings') return openPasteSheet();
    if (act === 'del-row') { t.closest('[data-ing],[data-step]').remove(); renumberSteps(edit); saveDraftSoon(); return; }
    if (act === 'photo-remove') { editPhoto = 'remove'; rerenderEditorKeepingData(); return; }
    if (act === 'draft-restore') { const d = readDraft(); if (d) renderEditor(state.route.id, d.data); return; }
    if (act === 'draft-drop') { clearDraft(); t.closest('.banner').remove(); return; }
    if (t.dataset.origin) { $('#e-origin').value = t.dataset.origin; saveDraftSoon(); return; }
    const seg = t.closest('.seg');
    if (seg && t.dataset.v) { $$('button', seg).forEach(b => b.classList.toggle('on', b === t)); saveDraftSoon(); }
  });
  edit.addEventListener('input', e => {
    if (e.target.tagName === 'TEXTAREA') autosize(e.target);
    if (e.target.classList.contains('s-in')) {
      const det = detectMinutes(e.target.value);
      const tin = e.target.closest('[data-step]').querySelector('.t-in');
      tin.placeholder = det ? 'auto : ' + formatDuration(det) : 'aucun';
    }
    saveDraftSoon();
  });
  edit.addEventListener('change', async e => {
    const el = e.target;
    if (el.id === 'e-photo' && el.files[0]) {
      toast('Préparation de la photo…');
      try { editPhoto = await readPhoto(el.files[0]); rerenderEditorKeepingData(); }
      catch { toast('Impossible de lire cette photo'); }
      return;
    }
    if (el.classList.contains('n-in')) smartSplitIngredient(el.closest('[data-ing]'));
    if (el.classList.contains('cat-sel')) el.closest('[data-ing]').dataset.catManual = '1';
    saveDraftSoon();
  });

  $('#screen-cook').addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-timer],[data-ck]');
    if (!t) return;
    if (!wakeLock && state.route.name === 'cook') requestWake();
    const r = state.recipes.get(state.cook && state.cook.id);
    if (t.dataset.act === 'back') return goBack(r ? '#/r/' + encodeURIComponent(r.id) : '#/');
    if (!r) return;
    if (t.dataset.timer) return startTimer(r, +t.dataset.timer);
    if (t.dataset.ck !== undefined) {
      const k = +t.dataset.ck, set = state.cook.checked;
      if (set.has(k)) set.delete(k); else set.add(k);
      return renderCook();
    }
    const act = t.dataset.act;
    if (act === 'cook-next') cookMove(1);
    if (act === 'cook-prev') cookMove(-1);
    if (act === 'cook-ings') openCookIngredients(r);
    if (act === 'cook-size') {
      const v = Math.max(20, Math.min(48, +(localStorage.getItem(LS.cookSize) || 30) + +t.dataset.d));
      localStorage.setItem(LS.cookSize, v);
      $('#screen-cook').style.setProperty('--cook-size', v + 'px');
    }
    if (act === 'cook-done') { markCooked(r); setTimeout(() => goBack('#/r/' + encodeURIComponent(r.id)), 200); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sheetOpen) { closeSheet(); return; }
    if (state.route.name !== 'cook' || sheetOpen) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); cookMove(1); }
    if (e.key === 'ArrowLeft') cookMove(-1);
  });

  $('#timer-bar').addEventListener('click', e => {
    const chip = e.target.closest('[data-tid]');
    const act = e.target.closest('[data-tact]');
    if (!chip || !act) return;
    const id = chip.dataset.tid;
    if (act.dataset.tact === 'stop') { state.timers = state.timers.filter(t => t.id !== id); saveTimers(); tickTimers(); }
    else openTimerSheet(id);
  });

  $('#sheet-backdrop').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
}

// Recharge le formulaire (après une photo) sans perdre ce qui a été tapé.
function rerenderEditorKeepingData() {
  const root = $('#screen-edit');
  const data = collectForm(root);
  renderEditor(state.route.id, data);
}

function init() {
  applyTheme();
  bindEvents();
  loadTimers();
  tickTimers();
  const params = new URLSearchParams(location.search);
  // Lien reçu (« ?famille=… », le même format que les liens de « Nos courses »).
  const fromLink = normalizeCode(params.get('famille') || params.get('code'));
  const stored = normalizeCode(localStorage.getItem(LS.family));
  if (fromLink.length >= 6 && (!stored || stored === fromLink)) startFamily(fromLink);
  else if (stored.length >= 6 && !fromLink) startFamily(stored);
  else showJoin(fromLink);      // code du lien différent de celui du téléphone : on demande
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
