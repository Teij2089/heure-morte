// Nos courses — liste de courses partagée (PWA)
// Pas de framework : HTML + CSS + JavaScript, synchronisation via Firebase Firestore.

import { firebaseConfig } from './firebase-config.js';
import { CATEGORIES, CATEGORY_BY_ID, guessCategory, normalize } from './categories.js';

const LS_FAMILY = 'courses.famille';
const LS_THEME = 'courses.theme';
const LS_FRIDGE = 'courses.proposerFrigo'; // « 0 » = ne pas proposer de ranger dans « Notre frigo »
const NO_STORE = '\u0000sans'; // clé interne pour « sans magasin »

const state = {
  family: null,
  items: new Map(),     // id -> article
  memory: new Map(),    // clé -> { name, price, store, category, qty, count, lastUsed }
  storeFilter: null,    // null = tous, NO_STORE, ou nom du magasin
  backend: null,
  status: 'loading',
  pendingAdd: null      // article demandé par une autre application (?ajouter=…), ex. « Mon cycle »
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const num = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const fmtEur = v => euro.format(v || 0);
const fmtQty = v => num.format(v);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function parsePrice(text) {
  if (text === null || text === undefined) return null;
  const t = String(text).replace(/€/g, '').replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const v = parseFloat(t);
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
}

function parseQty(text) {
  const v = parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 1;
}

function priceInput(v) {
  return v === null || v === undefined ? '' : String(v).replace('.', ',');
}

const memoryKey = name => normalize(name).replace(/ /g, '-').slice(0, 120) || 'article';

const cleanStore = s => String(s || '').trim().replace(/\s+/g, ' ');
const storeKey = s => (cleanStore(s) ? cleanStore(s).toLowerCase() : NO_STORE);

function lineTotal(it) {
  return it.price === null || it.price === undefined ? 0 : it.price * (it.qty || 1);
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

function newId() {
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return Date.now().toString(36) + Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

async function createFirebaseBackend(code, handlers) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig);
  const auth = fb.getAuth(app);
  let db;
  try {
    db = fb.initializeFirestore(app, {
      localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() })
    });
  } catch (e) {
    db = fb.initializeFirestore(app, {});
  }
  // Pour les tests automatiques uniquement : ?emulateur=1 utilise les émulateurs locaux.
  if (new URLSearchParams(location.search).get('emulateur') === '1') {
    fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  // Connexion anonyme : invisible pour l'utilisateur, exigée par les règles de sécurité.
  await new Promise((resolve, reject) => {
    let tried = false;
    const unsub = fb.onAuthStateChanged(auth, user => {
      if (user) { unsub(); resolve(user); return; }
      if (tried) return;
      tried = true;
      fb.signInAnonymously(auth).catch(err => { unsub(); reject(err); });
    });
  });

  const itemsCol = fb.collection(db, 'familles', code, 'articles');
  const memCol = fb.collection(db, 'familles', code, 'memoire');
  const fridgeCol = fb.collection(db, 'familles', code, 'inventaire');   // « Notre frigo »
  const fail = err => handlers.onError(err);

  const unsubs = [];
  unsubs.push(fb.onSnapshot(itemsCol, { includeMetadataChanges: true }, snap => {
    const items = new Map();
    snap.forEach(d => items.set(d.id, { id: d.id, ...d.data() }));
    handlers.onItems(items);
    handlers.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, fail));
  unsubs.push(fb.onSnapshot(memCol, snap => {
    const mem = new Map();
    snap.forEach(d => mem.set(d.id, d.data()));
    handlers.onMemory(mem);
  }, fail));

  const strip = ({ id, ...rest }) => rest;
  return {
    kind: 'firebase',
    addItem: it => fb.setDoc(fb.doc(itemsCol, it.id), strip(it)).catch(fail),
    updateItem: (id, patch) => fb.updateDoc(fb.doc(itemsCol, id), { ...patch, updatedAt: Date.now() }).catch(fail),
    deleteItems: ids => {
      const b = fb.writeBatch(db);
      ids.forEach(id => b.delete(fb.doc(itemsCol, id)));
      return b.commit().catch(fail);
    },
    restoreItems: items => {
      const b = fb.writeBatch(db);
      items.forEach(it => b.set(fb.doc(itemsCol, it.id), strip(it)));
      return b.commit().catch(fail);
    },
    remember: (key, data, countIt) => {
      const payload = { ...data, lastUsed: Date.now() };
      if (countIt) payload.count = fb.increment(1);
      return fb.setDoc(fb.doc(memCol, key), payload, { merge: true }).catch(fail);
    },
    forget: key => fb.deleteDoc(fb.doc(memCol, key)).catch(fail),
    // Range des articles achetés dans l'inventaire de « Notre frigo » (voir notre-frigo/FORMAT-ECHANGE.md).
    // Renvoie 'ok', 'denied' (règles Firebase pas encore publiées) ou 'error'.
    storeToFridge: entries => {
      const b = fb.writeBatch(db);
      entries.forEach(({ article, stock }) => {
        b.set(fb.doc(fridgeCol, stock.id), strip(stock));
        b.update(fb.doc(itemsCol, article.id), { frigo: stock.id, updatedAt: Date.now() });
      });
      const p = b.commit().then(() => 'ok', err => (/permission-denied/.test(err.code || '') ? 'denied' : 'error'));
      // Hors ligne, Firestore garde l'écriture et l'enverra plus tard : on n'attend pas.
      return Promise.race([p, new Promise(r => setTimeout(() => r('ok'), 2500))]);
    },
    close: () => unsubs.forEach(u => u())
  };
}

function createLocalBackend(code, handlers) {
  const storageKey = 'courses.local.' + code;
  const load = () => {
    try { return JSON.parse(localStorage.getItem(storageKey)) || { items: {}, memory: {} }; }
    catch { return { items: {}, memory: {} }; }
  };
  let data = load();
  const emit = () => {
    handlers.onItems(new Map(Object.entries(data.items).map(([id, it]) => [id, { ...it, id }])));
    handlers.onMemory(new Map(Object.entries(data.memory)));
    handlers.onStatus('demo');
  };
  const save = () => { localStorage.setItem(storageKey, JSON.stringify(data)); emit(); };
  const onStorage = e => { if (e.key === storageKey) { data = load(); emit(); } };
  window.addEventListener('storage', onStorage);
  setTimeout(emit, 0);
  return {
    kind: 'local',
    addItem: it => { data.items[it.id] = { ...it }; delete data.items[it.id].id; save(); },
    updateItem: (id, patch) => { if (data.items[id]) { Object.assign(data.items[id], patch, { updatedAt: Date.now() }); save(); } },
    deleteItems: ids => { ids.forEach(id => delete data.items[id]); save(); },
    restoreItems: items => { items.forEach(it => { data.items[it.id] = { ...it }; delete data.items[it.id].id; }); save(); },
    remember: (key, d, countIt) => {
      const prev = data.memory[key] || { count: 0 };
      data.memory[key] = { ...prev, ...d, lastUsed: Date.now(), count: (prev.count || 0) + (countIt ? 1 : 0) };
      save();
    },
    forget: key => { delete data.memory[key]; save(); },
    storeToFridge: async () => 'local',
    close: () => window.removeEventListener('storage', onStorage)
  };
}

// ---------- Actions sur la liste ----------

function memoryFor(name) {
  return state.memory.get(memoryKey(name)) || null;
}

function rememberFrom(it, countIt) {
  const d = { name: it.name, category: it.category, qty: it.qty || 1 };
  if (it.price !== null && it.price !== undefined) d.price = it.price;
  if (cleanStore(it.store)) d.store = cleanStore(it.store);
  state.backend.remember(memoryKey(it.name), d, countIt);
}

function addItem({ name, qty, price, store, category, detail }) {
  name = String(name || '').trim();
  if (!name) return;
  const it = {
    id: newId(),
    name: name.charAt(0).toUpperCase() + name.slice(1),
    qty: qty || 1,
    price: price ?? null,
    store: cleanStore(store),
    category: category || guessCategory(name),
    detail: String(detail || '').trim(),
    checked: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  state.backend.addItem(it);
  rememberFrom(it, true);
  return it;
}

function addFromMemory(mem) {
  const existing = findOnList(mem.name);
  if (existing) {
    toast(`« ${existing.name} » est déjà dans la liste`);
    return;
  }
  addItem({ name: mem.name, qty: mem.qty || 1, price: mem.price ?? null, store: mem.store || '', category: mem.category });
  toast(`« ${mem.name} » ajouté`);
}

function findOnList(name) {
  const k = memoryKey(name);
  for (const it of state.items.values()) if (!it.checked && memoryKey(it.name) === k) return it;
  return null;
}

function toggleItem(id) {
  const it = state.items.get(id);
  if (!it) return;
  if (navigator.vibrate) navigator.vibrate(12);
  state.backend.updateItem(id, { checked: !it.checked });
  // Article acheté : proposer de le ranger dans « Notre frigo ».
  if (!it.checked && !it.frigo && proposeFridge()) {
    toast(`✓ ${it.name}`, { action: '🧊 Ranger au frigo', onAction: () => storeToFridge([{ ...it, checked: true }]) });
  }
}

// ---------- Lien avec « Notre frigo » (inventaire) ----------

const proposeFridge = () => localStorage.getItem(LS_FRIDGE) !== '0' && state.backend && state.backend.kind === 'firebase';

async function storeToFridge(items) {
  items = items.filter(it => it && !it.frigo);
  if (!items.length) return true;
  let mod;
  try { mod = await import('../frigo/produits.js'); }
  catch { toast('« Notre frigo » est introuvable pour le moment (réseau ?)'); return false; }
  const now = Date.now();
  const entries = items.map(article => ({ article, stock: mod.articleToStock(article, { id: newId(), now }) }));
  const res = await state.backend.storeToFridge(entries);
  if (res === 'denied') { toast('Accès refusé : publie les nouvelles règles Firebase (voir guide de « Notre frigo »)', { duration: 8000 }); return false; }
  if (res === 'local') { toast('Mode test : « Notre frigo » a besoin de Firebase'); return false; }
  if (res !== 'ok') { toast('Impossible de ranger dans « Notre frigo » pour le moment'); return false; }
  const loc = mod.LOCATION_BY_ID[entries[0].stock.location];
  toast(entries.length === 1 ? `🧊 « ${entries[0].stock.name} » rangé : ${loc ? loc.label.toLowerCase() : 'frigo'}` : `🧊 ${entries.length} articles rangés dans « Notre frigo »`);
  return true;
}

function deleteItems(ids, message) {
  const removed = ids.map(id => state.items.get(id)).filter(Boolean);
  if (!removed.length) return;
  state.backend.deleteItems(removed.map(it => it.id));
  toast(message, { action: 'Annuler', onAction: () => state.backend.restoreItems(removed) });
}

// ---------- Calculs ----------

function visibleItems() {
  const all = [...state.items.values()];
  if (state.storeFilter === null) return all;
  return all.filter(it => storeKey(it.store) === state.storeFilter);
}

function storeSummary() {
  const map = new Map();
  for (const it of state.items.values()) {
    const k = storeKey(it.store);
    if (!map.has(k)) map.set(k, { key: k, name: k === NO_STORE ? 'Sans magasin' : cleanStore(it.store), total: 0, cart: 0, count: 0, left: 0 });
    const s = map.get(k);
    s.total += lineTotal(it);
    s.count++;
    if (it.checked) s.cart += lineTotal(it); else s.left++;
  }
  return [...map.values()].sort((a, b) => (a.key === NO_STORE) - (b.key === NO_STORE) || b.total - a.total || a.name.localeCompare(b.name, 'fr'));
}

function knownStores() {
  const set = new Map();
  const add = s => { const c = cleanStore(s); if (c && !set.has(c.toLowerCase())) set.set(c.toLowerCase(), c); };
  for (const it of state.items.values()) add(it.store);
  [...state.memory.values()].sort((a, b) => (b.count || 0) - (a.count || 0)).forEach(m => add(m.store));
  return [...set.values()].slice(0, 12);
}

// ---------- Rendu ----------

function render() {
  if (!state.family) return;
  renderTotals();
  renderStoreChips();
  renderList();
}

function renderTotals() {
  const items = visibleItems();
  const total = items.reduce((s, it) => s + lineTotal(it), 0);
  const cart = items.filter(it => it.checked).reduce((s, it) => s + lineTotal(it), 0);
  const noPrice = items.filter(it => it.price === null || it.price === undefined).length;
  const left = items.filter(it => !it.checked).length;
  $('#total-value').textContent = fmtEur(total);
  const parts = [];
  parts.push(cart > 0 ? `Caddie ${fmtEur(cart)}` : 'Rien dans le caddie');
  parts.push(left ? `${left} à prendre` : (items.length ? 'tout est pris 🎉' : ''));
  if (noPrice) parts.push(`${noPrice} sans prix`);
  $('#total-sub').textContent = parts.filter(Boolean).join(' · ');
  $('.total-label').firstChild.textContent = state.storeFilter === null ? 'Total estimé ' : 'Total magasin ';
  const dot = $('#sync-dot');
  dot.dataset.status = state.status;
  dot.title = { ok: 'Synchronisé', pending: 'Envoi en cours…', offline: 'Hors ligne : sera envoyé au retour du réseau', demo: 'Mode test (non partagé)', loading: 'Connexion…' }[state.status] || '';
}

function renderStoreChips() {
  const stores = storeSummary();
  const box = $('#store-chips');
  if (stores.length < 1 || (stores.length === 1 && stores[0].key === NO_STORE)) {
    box.hidden = true;
    state.storeFilter = null;
    return;
  }
  if (state.storeFilter !== null && !stores.some(s => s.key === state.storeFilter)) state.storeFilter = null;
  box.hidden = false;
  const total = [...state.items.values()].reduce((s, it) => s + lineTotal(it), 0);
  const chip = (key, label, amount) => `<button type="button" class="chip ${state.storeFilter === key ? 'chip-on' : ''}" data-store="${esc(key ?? '')}" data-all="${key === null}" role="tab" aria-selected="${state.storeFilter === key}">${esc(label)} <b>${fmtEur(amount)}</b></button>`;
  box.innerHTML = chip(null, 'Tous', total) + stores.map(s => chip(s.key, s.name, s.total)).join('');
}

function renderList() {
  const list = $('#list');
  const items = visibleItems();
  if (!state.items.size) {
    list.innerHTML = `<div class="empty"><div class="empty-icon">📝</div><p><b>La liste est vide.</b></p><p class="muted">Tapez un article en bas de l'écran, ou touchez ⭐ pour retrouver vos articles habituels.</p></div>`;
    return;
  }
  const byCat = new Map(CATEGORIES.map(c => [c.id, []]));
  for (const it of items) (byCat.get(it.category) || byCat.get('autre')).push(it);
  let html = '';
  for (const cat of CATEGORIES) {
    const arr = byCat.get(cat.id);
    if (!arr.length) continue;
    arr.sort((a, b) => (a.checked - b.checked) || a.name.localeCompare(b.name, 'fr'));
    const left = arr.filter(i => !i.checked).length;
    html += `<section class="cat ${left === 0 ? 'cat-done' : ''}"><h2 class="cat-title"><span aria-hidden="true">${cat.icon}</span> ${esc(cat.label)} <span class="cat-count">${left ? left : '✓'}</span></h2>`;
    for (const it of arr) html += itemHtml(it);
    html += `</section>`;
  }
  if (!items.length) html = `<div class="empty"><p class="muted">Aucun article pour ce magasin.</p></div>`;
  const checked = [...state.items.values()].filter(i => i.checked).length;
  if (checked) {
    html += `<button type="button" class="btn btn-danger-outline btn-big clear-btn" data-act="clear">🧹 Vider les articles cochés (${checked})</button>`;
  }
  list.innerHTML = html;
}

function itemHtml(it) {
  const meta = [];
  const q = it.qty || 1;
  if (it.price !== null && it.price !== undefined) meta.push(q !== 1 ? `${fmtQty(q)} × ${fmtEur(it.price)}` : fmtEur(it.price));
  else if (q !== 1) meta.push(`× ${fmtQty(q)}`);
  // Articles envoyés par « Nos recettes » : quantité précise (« 200 g ») et recette d'origine.
  if (it.detail) meta.unshift(esc(it.detail));
  if (it.store && state.storeFilter === null) meta.push(esc(it.store));
  if (Array.isArray(it.recettes) && it.recettes.length) meta.push('🍳 ' + esc(it.recettes.map(r => r && r.name).filter(Boolean).join(', ')));
  if (it.frigo && it.frigo !== 'ignore') meta.push('🧊 rangé');
  return `<div class="item ${it.checked ? 'is-checked' : ''}" data-id="${esc(it.id)}">
    <button type="button" class="check" data-act="toggle" aria-pressed="${!!it.checked}" aria-label="${it.checked ? 'Décocher' : 'Cocher'} ${esc(it.name)}"><span>✓</span></button>
    <button type="button" class="item-body" data-act="edit" aria-label="Modifier ${esc(it.name)}">
      <span class="item-name">${esc(it.name)}</span>
      ${meta.length ? `<span class="item-meta">${meta.join(' · ')}</span>` : ''}
    </button>
    ${it.price !== null && it.price !== undefined ? `<span class="item-total">${fmtEur(lineTotal(it))}</span>` : ''}
    <button type="button" class="del" data-act="delete" aria-label="Supprimer ${esc(it.name)}">✕</button>
  </div>`;
}

// ---------- Feuilles (fenêtres du bas) ----------

let sheetOpen = false;

function openSheet(html, onMount) {
  $('#sheet-content').innerHTML = html;
  $('#sheet').hidden = false;
  $('#sheet-backdrop').hidden = false;
  requestAnimationFrame(() => { $('#sheet').classList.add('open'); $('#sheet-backdrop').classList.add('open'); });
  if (!sheetOpen) {
    sheetOpen = true;
    history.pushState({ sheet: true }, '');
  }
  $('#sheet').scrollTop = 0;
  if (onMount) onMount($('#sheet-content'));
}

function hideSheet() {
  sheetOpen = false;
  $('#sheet').classList.remove('open');
  $('#sheet-backdrop').classList.remove('open');
  setTimeout(() => { if (!sheetOpen) { $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; $('#sheet-content').innerHTML = ''; } }, 200);
}

function closeSheet() {
  if (!sheetOpen) return;
  if (history.state && history.state.sheet) history.back(); // déclenche popstate -> hideSheet
  else hideSheet();
}

window.addEventListener('popstate', () => { if (sheetOpen) hideSheet(); });

function categoryPicker(selected) {
  return `<div class="cat-grid" role="radiogroup" aria-label="Catégorie">${CATEGORIES.map(c =>
    `<button type="button" class="cat-opt ${c.id === selected ? 'on' : ''}" data-cat="${c.id}" role="radio" aria-checked="${c.id === selected}"><span aria-hidden="true">${c.icon}</span>${esc(c.label)}</button>`).join('')}</div>`;
}

function storePicker(current) {
  const stores = knownStores();
  return `<input id="f-store" class="input" placeholder="ex. Leclerc, Lidl, marché…" value="${esc(current || '')}" autocapitalize="words">
    ${stores.length ? `<div class="store-opts">${stores.map(s => `<button type="button" class="chip chip-small ${cleanStore(current).toLowerCase() === s.toLowerCase() ? 'chip-on' : ''}" data-pick-store="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}`;
}

// Fenêtre d'ajout ou de modification d'un article.
function openItemSheet({ item = null, name = '' } = {}) {
  const editing = !!item;
  const mem = editing ? null : memoryFor(name);
  const v = editing ? item : {
    name: mem ? mem.name : name.charAt(0).toUpperCase() + name.slice(1),
    qty: (mem && mem.qty) || 1,
    price: mem && mem.price !== undefined ? mem.price : null,
    store: (mem && mem.store) || (state.storeFilter && state.storeFilter !== NO_STORE ? storeSummary().find(s => s.key === state.storeFilter)?.name : '') || '',
    category: (mem && mem.category) || guessCategory(name)
  };
  let category = v.category || 'autre';
  let categoryTouched = editing || !!mem;

  openSheet(`
    <form id="item-form" class="form" autocomplete="off">
      <h2 class="sheet-title">${editing ? 'Modifier l’article' : 'Ajouter un article'}</h2>
      ${mem ? `<p class="hint">💡 Dernier prix et magasin connus pré-remplis.</p>` : ''}
      <label class="label" for="f-name">Article</label>
      <input id="f-name" class="input" value="${esc(v.name)}" required autocapitalize="sentences">
      <label class="label" for="f-detail">Précision <span class="muted">(facultatif)</span></label>
      <input id="f-detail" class="input" value="${esc(v.detail || '')}" placeholder="ex. 200 g, bio, en promo…">

      <div class="row2">
        <div>
          <span class="label">Quantité</span>
          <div class="stepper">
            <button type="button" class="btn btn-ghost step" data-step="-1" aria-label="Moins">−</button>
            <input id="f-qty" class="input" inputmode="decimal" value="${fmtQty(v.qty || 1)}" aria-label="Quantité">
            <button type="button" class="btn btn-ghost step" data-step="1" aria-label="Plus">+</button>
          </div>
        </div>
        <div>
          <label class="label" for="f-price">Prix unitaire</label>
          <div class="price-wrap"><input id="f-price" class="input" inputmode="decimal" placeholder="0,00" value="${esc(priceInput(v.price))}"><span>€</span></div>
        </div>
      </div>
      <p class="line-total" id="f-line-total"></p>

      <label class="label" for="f-store">Magasin</label>
      ${storePicker(v.store)}

      <span class="label">Rayon</span>
      ${categoryPicker(category)}

      <div class="sheet-actions">
        <button type="submit" class="btn btn-primary btn-big">${editing ? 'Enregistrer' : 'Ajouter à la liste'}</button>
        ${editing ? `<button type="button" class="btn btn-danger-outline btn-big" id="f-delete">Supprimer l’article</button>` : ''}
        <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
      </div>
    </form>`, root => {
    const form = $('#item-form', root);
    const nameEl = $('#f-name', root), qtyEl = $('#f-qty', root), priceEl = $('#f-price', root), storeEl = $('#f-store', root);
    const updateTotal = () => {
      const p = parsePrice(priceEl.value);
      $('#f-line-total', root).textContent = p !== null ? `Total : ${fmtEur(p * parseQty(qtyEl.value))}` : '';
    };
    updateTotal();
    qtyEl.addEventListener('input', updateTotal);
    priceEl.addEventListener('input', updateTotal);
    nameEl.addEventListener('input', () => {
      if (categoryTouched) return;
      category = guessCategory(nameEl.value);
      root.querySelectorAll('.cat-opt').forEach(b => { b.classList.toggle('on', b.dataset.cat === category); b.setAttribute('aria-checked', b.dataset.cat === category); });
    });
    root.addEventListener('click', e => {
      const step = e.target.closest('[data-step]');
      if (step) {
        const q = Math.max(1, Math.round((parseQty(qtyEl.value) + Number(step.dataset.step)) * 100) / 100);
        qtyEl.value = fmtQty(q);
        updateTotal();
      }
      const c = e.target.closest('[data-cat]');
      if (c) {
        category = c.dataset.cat;
        categoryTouched = true;
        root.querySelectorAll('.cat-opt').forEach(b => { b.classList.toggle('on', b === c); b.setAttribute('aria-checked', b === c); });
      }
      const s = e.target.closest('[data-pick-store]');
      if (s) {
        const same = cleanStore(storeEl.value).toLowerCase() === s.dataset.pickStore.toLowerCase();
        storeEl.value = same ? '' : s.dataset.pickStore;
        root.querySelectorAll('[data-pick-store]').forEach(b => b.classList.toggle('chip-on', !same && b === s));
      }
      if (e.target.closest('#f-delete')) {
        closeSheet();
        deleteItems([item.id], `« ${item.name} » supprimé`);
      }
    });
    storeEl.addEventListener('input', () => {
      root.querySelectorAll('[data-pick-store]').forEach(b => b.classList.toggle('chip-on', b.dataset.pickStore.toLowerCase() === cleanStore(storeEl.value).toLowerCase()));
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const data = {
        name: nameEl.value.trim(),
        qty: parseQty(qtyEl.value),
        price: parsePrice(priceEl.value),
        store: cleanStore(storeEl.value),
        category,
        detail: $('#f-detail', root).value.trim()
      };
      // Précision modifiée à la main : « Nos recettes » n'additionnera plus de quantités dessus.
      if (editing && data.detail !== (item.detail || '')) data.amount = null;
      if (!data.name) { nameEl.focus(); return; }
      if (editing) {
        state.backend.updateItem(item.id, data);
        rememberFrom(data, false);
      } else {
        addItem(data);
        $('#add-input').value = '';
        renderSuggestions();
      }
      closeSheet();
    });
  });
}

function openFrequentSheet() {
  // Ceux qui ne sont pas déjà dans la liste d'abord, puis les plus souvent achetés.
  const mems = [...state.memory.entries()].sort(([, a], [, b]) => (!!findOnList(a.name) - !!findOnList(b.name)) || (b.count || 0) - (a.count || 0) || (b.lastUsed || 0) - (a.lastUsed || 0));
  const body = mems.length ? `<div class="freq-grid">${mems.slice(0, 60).map(([key, m]) => {
    const on = !!findOnList(m.name);
    const meta = [m.price !== undefined && m.price !== null ? fmtEur(m.price) : '', m.store || ''].filter(Boolean).join(' · ');
    return `<button type="button" class="freq ${on ? 'freq-on' : ''}" data-key="${esc(key)}">
      <span class="freq-name">${on ? '✓ ' : ''}${esc(m.name)}</span>${meta ? `<span class="freq-meta">${esc(meta)}</span>` : ''}</button>`;
  }).join('')}</div>` : `<p class="muted">Les articles que vous ajoutez apparaîtront ici, avec leur dernier prix et magasin, pour les rajouter en un seul geste.</p>`;
  openSheet(`<h2 class="sheet-title">⭐ Articles fréquents</h2>
    ${mems.length ? '<p class="hint">Un tap = ajouté à la liste avec le dernier prix et magasin.</p>' : ''}
    ${body}
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-key]');
      if (!b) return;
      const m = state.memory.get(b.dataset.key);
      if (!m) return;
      addFromMemory(m);
      b.classList.add('freq-on');
      if (!b.querySelector('.freq-name').textContent.startsWith('✓')) b.querySelector('.freq-name').textContent = '✓ ' + m.name;
    });
  });
}

function openTotalsSheet() {
  const stores = storeSummary();
  const total = stores.reduce((s, x) => s + x.total, 0);
  const cart = stores.reduce((s, x) => s + x.cart, 0);
  openSheet(`<h2 class="sheet-title">Totaux par magasin</h2>
    <table class="totals-table">
      <thead><tr><th>Magasin</th><th>Articles</th><th>Caddie</th><th>Total</th></tr></thead>
      <tbody>${stores.map(s => `<tr><td>${esc(s.name)}</td><td>${s.count}</td><td>${fmtEur(s.cart)}</td><td><b>${fmtEur(s.total)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Liste vide</td></tr>'}</tbody>
      <tfoot><tr><td>Total</td><td>${state.items.size}</td><td>${fmtEur(cart)}</td><td><b>${fmtEur(total)}</b></td></tr></tfoot>
    </table>
    <p class="hint">Le total compte quantité × prix unitaire. Les articles sans prix comptent pour 0 €.</p>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`);
}

function openClearSheet() {
  const checked = [...state.items.values()].filter(i => i.checked);
  if (!checked.length) return;
  const toStore = proposeFridge() ? checked.filter(i => !i.frigo) : [];
  openSheet(`<h2 class="sheet-title">Vider les articles cochés ?</h2>
    <p>${checked.length} article${checked.length > 1 ? 's' : ''} déjà dans le caddie ${checked.length > 1 ? 'seront retirés' : 'sera retiré'} de la liste, sur les deux téléphones. Ils restent dans vos articles fréquents ⭐.</p>
    ${toStore.length ? `<p class="hint">🧊 ${toStore.length} ${toStore.length > 1 ? 'ne sont pas encore rangés' : 'n’est pas encore rangé'} dans « Notre frigo ».</p>` : ''}
    <div class="sheet-actions">
      ${toStore.length ? `<button type="button" class="btn btn-primary btn-big" id="confirm-store">🧊 Ranger dans « Notre frigo » puis vider</button>` : ''}
      <button type="button" class="btn btn-danger btn-big" id="confirm-clear">${toStore.length ? 'Vider sans ranger' : 'Oui, vider'} (${checked.length})</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>`, root => {
    $('#confirm-clear', root).addEventListener('click', () => {
      closeSheet();
      deleteItems(checked.map(i => i.id), `${checked.length} article${checked.length > 1 ? 's' : ''} retiré${checked.length > 1 ? 's' : ''}`);
    });
    $('#confirm-store', root)?.addEventListener('click', async () => {
      closeSheet();
      if (await storeToFridge(toStore)) {
        state.backend.deleteItems(checked.map(i => i.id));
        toast(`🧊 ${toStore.length} article${toStore.length > 1 ? 's' : ''} rangé${toStore.length > 1 ? 's' : ''} dans « Notre frigo », liste vidée`);
      }
    });
  });
}

function shareUrl() {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('famille', state.family);
  return u.toString();
}

function openSettingsSheet() {
  const theme = localStorage.getItem(LS_THEME) || 'auto';
  openSheet(`<h2 class="sheet-title">Réglages</h2>
    <div class="card">
      <span class="label">Code de partage de la liste</span>
      <div class="code-display">${esc(state.family)}</div>
      <p class="hint">Envoyez ce lien (ou ce code) à la personne avec qui vous partagez la liste.</p>
      <div class="btn-row">
        <button type="button" class="btn btn-primary btn-big" id="s-share">📤 Envoyer le lien</button>
        <button type="button" class="btn btn-secondary btn-big" id="s-copy">Copier le code</button>
      </div>
    </div>
    <div class="card">
      <span class="label">Apparence</span>
      <div class="segmented" role="radiogroup">
        ${[['auto', 'Auto'], ['dark', 'Sombre'], ['light', 'Clair']].map(([k, l]) => `<button type="button" data-theme-opt="${k}" class="${theme === k ? 'on' : ''}" role="radio" aria-checked="${theme === k}">${l}</button>`).join('')}
      </div>
    </div>
    <div class="card">
      <span class="label">🧊 Notre frigo</span>
      <label class="fridge-opt"><input type="checkbox" id="s-fridge" ${localStorage.getItem(LS_FRIDGE) !== '0' ? 'checked' : ''}> Quand je coche un article, proposer de le ranger dans l’inventaire</label>
      <a class="btn btn-secondary btn-big" href="../frigo/?famille=${encodeURIComponent(state.family)}" style="margin-top:10px">🧊 Ouvrir « Notre frigo »</a>
    </div>
    <div class="card">
      <span class="label">Articles mémorisés (${state.memory.size})</span>
      <p class="hint">Dernier prix et magasin connus de chaque article.</p>
      <button type="button" class="btn btn-secondary btn-big" id="s-memory">Gérer les articles mémorisés</button>
    </div>
    <div class="card">
      <p class="hint">${state.backend?.kind === 'firebase' ? '✅ Liste partagée en temps réel (Firebase).' : '⚠️ Mode test : liste gardée sur ce téléphone uniquement.'}</p>
      <button type="button" class="btn btn-danger-outline btn-big" id="s-leave">Quitter cette liste sur ce téléphone</button>
    </div>
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    $('#s-share', root).addEventListener('click', async () => {
      const url = shareUrl();
      const text = `Rejoins notre liste de courses : ${url}\n(code : ${state.family})`;
      if (navigator.share) {
        try { await navigator.share({ title: 'Nos courses', text: `Rejoins notre liste de courses (code : ${state.family})`, url }); } catch { /* annulé */ }
      } else {
        copy(text, 'Lien copié : collez-le dans un SMS ou WhatsApp');
      }
    });
    $('#s-copy', root).addEventListener('click', () => copy(state.family, 'Code copié'));
    root.querySelectorAll('[data-theme-opt]').forEach(b => b.addEventListener('click', () => {
      localStorage.setItem(LS_THEME, b.dataset.themeOpt);
      applyTheme();
      root.querySelectorAll('[data-theme-opt]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    }));
    $('#s-memory', root).addEventListener('click', openMemorySheet);
    $('#s-fridge', root).addEventListener('change', e => localStorage.setItem(LS_FRIDGE, e.target.checked ? '1' : '0'));
    $('#s-leave', root).addEventListener('click', () => {
      openSheet(`<h2 class="sheet-title">Quitter la liste ?</h2>
        <p>La liste n'est pas effacée : elle reste sur l'autre téléphone. Pour revenir, il faudra retaper le code <b>${esc(state.family)}</b> — notez-le !</p>
        <div class="sheet-actions">
          <button type="button" class="btn btn-danger btn-big" id="confirm-leave">Quitter</button>
          <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
        </div>`, r => $('#confirm-leave', r).addEventListener('click', () => {
          localStorage.removeItem(LS_FAMILY);
          location.replace(location.pathname);
        }));
    });
  });
}

function openMemorySheet() {
  const mems = [...state.memory.entries()].sort(([, a], [, b]) => a.name.localeCompare(b.name, 'fr'));
  openSheet(`<h2 class="sheet-title">Articles mémorisés</h2>
    ${mems.length ? `<ul class="mem-list">${mems.map(([k, m]) => `<li data-key="${esc(k)}">
      <div><b>${esc(m.name)}</b><span class="muted"> ${[m.price !== undefined && m.price !== null ? fmtEur(m.price) : '', m.store || '', CATEGORY_BY_ID[m.category]?.label || ''].filter(Boolean).map(esc).join(' · ')}</span></div>
      <button type="button" class="del" data-forget="${esc(k)}" aria-label="Oublier ${esc(m.name)}">✕</button></li>`).join('')}</ul>`
      : '<p class="muted">Aucun article mémorisé pour l’instant.</p>'}
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-forget]');
      if (!b) return;
      state.backend.forget(b.dataset.forget);
      b.closest('li').remove();
    });
  });
}

// ---------- Suggestions pendant la saisie ----------

function renderSuggestions() {
  const box = $('#suggestions');
  const q = normalize($('#add-input').value);
  if (!q) { box.hidden = true; box.innerHTML = ''; return; }
  const matches = [...state.memory.entries()]
    .map(([k, m]) => ({ k, m, n: normalize(m.name) }))
    .filter(x => x.n.includes(q))
    .sort((a, b) => (b.n.startsWith(q) - a.n.startsWith(q)) || (b.m.count || 0) - (a.m.count || 0))
    .slice(0, 4);
  if (!matches.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = matches.map(({ k, m }) => {
    const on = !!findOnList(m.name);
    const meta = [m.price !== undefined && m.price !== null ? fmtEur(m.price) : '', m.store || ''].filter(Boolean).join(' · ');
    return `<button type="button" class="sugg ${on ? 'sugg-on' : ''}" data-sugg="${esc(k)}"><span>${on ? '✓ ' : '＋ '}${esc(m.name)}</span>${meta ? `<small>${esc(meta)}</small>` : ''}</button>`;
  }).join('');
}

// ---------- Toast, thème, presse-papiers ----------

let toastTimer = null;
function toast(msg, { action, onAction, duration } = {}) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button" class="toast-btn">${esc(action)}</button>` : ''}`;
  t.hidden = false;
  t.classList.add('show');
  if (action) $('.toast-btn', t).onclick = () => { onAction(); hideToast(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration || (action ? 6000 : 2500));
}
function hideToast() {
  const t = $('#toast');
  t.classList.remove('show');
  setTimeout(() => { if (!t.classList.contains('show')) t.hidden = true; }, 200);
}

async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copiez ce texte :', text); }
}

function applyTheme() {
  let t = localStorage.getItem(LS_THEME) || 'auto';
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#0f1412' : '#16a34a';
}
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applyTheme);

// ---------- Erreurs ----------

function explainError(err) {
  const code = err && (err.code || err.message || '');
  if (/admin-restricted-operation|operation-not-allowed/.test(code)) {
    return 'Firebase : la connexion « Anonyme » n’est pas activée. Ouvrez la console Firebase → Authentication → Sign-in method → Anonyme → Activer (étape 2.5 du guide).';
  }
  if (/permission-denied/.test(code)) {
    return 'Firebase refuse l’accès : vérifiez les règles Firestore (étape 2.6 du guide).';
  }
  if (/network-request-failed|unavailable/.test(code)) {
    return 'Pas de réseau pour la première connexion. Réessayez quand le téléphone est connecté.';
  }
  if (/api-key|invalid-api-key|configuration-not-found/.test(code)) {
    return 'Firebase : clé ou configuration invalide. Vérifiez firebase-config.js (étape 2.4 du guide).';
  }
  return 'Erreur : ' + code;
}

function showError(err) {
  console.error(err);
  const b = $('#error-banner');
  b.textContent = explainError(err);
  b.hidden = false;
}

// ---------- Démarrage ----------

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
}

async function startList(code) {
  state.family = code;
  localStorage.setItem(LS_FAMILY, code);
  // On garde le code dans l'adresse : sur iPhone, l'icône de l'écran d'accueil
  // reprend cette adresse et retrouve donc la liste toute seule.
  const url = new URL(location.href);
  if (url.searchParams.get('famille') !== code) {
    url.searchParams.set('famille', code);
    history.replaceState(history.state, '', url.pathname + url.search);
  }
  showScreen('screen-list');
  $('#demo-banner').hidden = isConfigured;
  render();
  const handlers = {
    onItems: items => { state.items = items; render(); renderSuggestions(); addPending(); },
    onMemory: mem => { state.memory = mem; renderSuggestions(); },
    onStatus: s => { state.status = s; renderTotals(); if (s === 'ok') $('#error-banner').hidden = true; },
    onError: showError
  };
  if (!isConfigured) {
    state.backend = createLocalBackend(code, handlers);
    return;
  }
  try {
    state.backend = await createFirebaseBackend(code, handlers);
  } catch (err) {
    showError(err);
    if (/network/.test(err.code || '')) window.addEventListener('online', () => location.reload(), { once: true });
  }
}

function bindEvents() {
  // Rejoindre / créer
  $('#form-join').addEventListener('submit', e => {
    e.preventDefault();
    const code = normalizeCode($('#join-code').value);
    if (code.length < 6) {
      $('#join-error').textContent = 'Le code doit faire au moins 6 caractères (ex. FRAISE-7K3P).';
      $('#join-error').hidden = false;
      return;
    }
    startList(code);
  });
  $('#btn-create').addEventListener('click', () => {
    startList(generateCode());
    setTimeout(openSettingsSheet, 300);
  });

  // Liste
  $('#list').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.item')?.dataset.id;
    const act = btn.dataset.act;
    if (act === 'toggle') toggleItem(id);
    else if (act === 'edit') openItemSheet({ item: state.items.get(id) });
    else if (act === 'delete') { const it = state.items.get(id); if (it) deleteItems([id], `« ${it.name} » supprimé`); }
    else if (act === 'clear') openClearSheet();
  });

  $('#store-chips').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    state.storeFilter = c.dataset.all === 'true' ? null : c.dataset.store;
    render();
  });

  $('#totals').addEventListener('click', openTotalsSheet);
  $('#totals').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openTotalsSheet(); });
  $('#btn-settings').addEventListener('click', openSettingsSheet);
  $('#btn-frequent').addEventListener('click', openFrequentSheet);

  // Barre d'ajout
  $('#add-input').addEventListener('input', renderSuggestions);
  $('#form-add').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#add-input').value.trim();
    if (!name) { openFrequentSheet(); return; }
    $('#add-input').blur();
    openItemSheet({ name });
  });
  $('#suggestions').addEventListener('click', e => {
    const b = e.target.closest('[data-sugg]');
    if (!b) return;
    const m = state.memory.get(b.dataset.sugg);
    if (m) addFromMemory(m);
    $('#add-input').value = '';
    renderSuggestions();
  });

  // Fenêtres
  $('#sheet-backdrop').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
}

// Ajout demandé par une autre application du site via l'adresse « ?ajouter=Nom ».
// Seul un nom d'article est reçu (ex. « Protections hygiéniques » depuis « Mon cycle ») :
// aucune autre donnée ne transite. L'article n'est pas ajouté s'il est déjà dans la liste.
function takePendingAdd() {
  const url = new URL(location.href);
  const name = (url.searchParams.get('ajouter') || '').trim().slice(0, 60);
  if (url.searchParams.has('ajouter')) {
    url.searchParams.delete('ajouter');
    history.replaceState(history.state, '', url.pathname + url.search);
  }
  state.pendingAdd = name || null;
}

function addPending() {
  const name = state.pendingAdd;
  if (!name || !state.backend) return;
  state.pendingAdd = null;
  const existing = findOnList(name);
  if (existing) { toast(`« ${existing.name} » est déjà dans la liste`); return; }
  const mem = memoryFor(name);
  addItem(mem ? { name, qty: mem.qty || 1, price: mem.price ?? null, store: mem.store || '', category: mem.category } : { name });
  toast(`« ${name} » ajouté à la liste`);
}

function init() {
  applyTheme();
  bindEvents();
  takePendingAdd();
  // Le code peut venir du lien partagé (?famille=CODE) ou de la mémoire du téléphone.
  const fromLink = normalizeCode(new URLSearchParams(location.search).get('famille'));
  const stored = normalizeCode(localStorage.getItem(LS_FAMILY));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let code = null;
  if (fromLink.length >= 6 && stored.length >= 6) code = standalone ? stored : fromLink;
  else if (fromLink.length >= 6) code = fromLink;
  else if (stored.length >= 6) code = stored;
  if (code) startList(code);
  else showScreen('screen-join');

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
