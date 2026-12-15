// Notre frigo — inventaire partagé du frigo, du congélateur et des placards (PWA).
// Pas de framework : HTML + CSS + JavaScript. Synchronisation via Firebase Firestore,
// dans le même projet et sous le même code familial que « Nos courses » et « Nos recettes ».
// Format des données et échanges : notre-frigo/FORMAT-ECHANGE.md.

import { firebaseConfig } from '../courses/firebase-config.js';
import { normalize } from '../courses/categories.js';
import {
  LOCATIONS, LOCATION_BY_ID, UNITS, UNIT_BY_ID, FOOD_CATS, FOOD_BY_ID,
  guessFood, guessLocation, memoryKey, looseKey, capitalize, formatQty, unitStep, round3,
  isoDay, addDays, daysLeft, expiryLevel, expiryLabel, expiryLong, byExpiry,
  habitFrom, findHabit, articleToStock, findOnList, planSend
} from './produits.js';
import { analyseRecipe, suggestRecipes, planMissing, planCook } from './cuisine.js';

const LS = {
  family: 'frigo.famille',
  coursesFamily: 'courses.famille',     // codes enregistrés par les deux autres applications (même site)
  recettesFamily: 'recettes.famille',
  theme: 'frigo.theme',
  text: 'frigo.texte',
  me: 'recettes.prenom'                 // prénom saisi dans « Nos recettes » (historique des recettes)
};
const GUIDE_URL = 'https://github.com/teij2089/heure-morte/blob/main/notre-frigo/GUIDE-INSTALLATION.md';
const DENIED_MSG = 'Accès refusé : publie les nouvelles règles Firebase (voir guide)';
const HISTORY_DAYS = 60;   // les produits terminés sont gardés 60 jours
const USE_EMULATOR = new URLSearchParams(location.search).get('emulateur') === '1';

const state = {
  family: null,
  backend: null,
  status: 'loading',
  denied: false,
  loaded: { stock: false, recipes: false, history: false },
  stock: new Map(),       // id -> produit de l'inventaire
  habits: new Map(),      // clé -> habitudes d'un produit
  history: new Map(),     // id -> produit terminé / jeté / cuisiné
  articles: new Map(),    // liste de courses (« Nos courses »)
  memory: new Map(),      // mémoire des prix et rayons (« Nos courses »)
  recipes: new Map(),     // carnet (« Nos recettes »)
  route: { name: 'stock' },
  built: null,
  filter: 'all',
  q: '',
  picks: { vite: new Set(), termines: new Set() },
  servings: new Map(),
  showAllRecipes: false,
  fromList: false
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: false });
const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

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

function parseNum(v) {
  const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const me = () => (localStorage.getItem(LS.me) || '').trim();
const stockList = () => [...state.stock.values()];
const strip = ({ id, ...rest }) => rest;

function ago(ms) {
  const d = Math.round((Date.now() - ms) / 86400000);
  if (d <= 0) return 'aujourd’hui';
  if (d === 1) return 'hier';
  return `il y a ${d} j`;
}

// ---------- Firebase ----------

const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId);

async function createBackend(code, h) {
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
  const cols = Object.fromEntries(['inventaire', 'habitudes', 'historique', 'articles', 'memoire', 'recettes'].map(n => [n, col(n)]));
  const unsubs = [];
  const listen = (name, cb, meta = false) => {
    unsubs.push(fb.onSnapshot(cols[name], { includeMetadataChanges: meta }, snap => {
      const m = new Map();
      snap.forEach(d => m.set(d.id, { id: d.id, ...d.data() }));
      cb(m, snap.metadata);
    }, err => h.onListenError(name, err)));
  };
  listen('inventaire', (m, meta) => { h.onStock(m); h.onStatus(meta.hasPendingWrites ? 'pending' : meta.fromCache ? 'offline' : 'ok'); }, true);
  listen('habitudes', h.onHabits);
  listen('historique', h.onHistory);
  listen('articles', h.onArticles);
  listen('memoire', h.onMemory);
  listen('recettes', h.onRecipes);

  // Firestore garde les écritures hors ligne et ne « répond » qu'au retour du réseau :
  // on attend au plus 2,5 s. Renvoie false si Firebase a refusé (règles…).
  const run = p => {
    const q = p.then(() => true, err => { h.onError(err); return false; });
    return Promise.race([q, new Promise(r => setTimeout(() => r(true), 2500))]);
  };
  return {
    kind: 'firebase',
    // ops : [{ type: 'set' | 'merge' | 'update' | 'delete', col, id, data }], écrites d'un seul coup.
    batch: ops => {
      if (!ops.length) return Promise.resolve(true);
      const b = fb.writeBatch(db);
      for (const o of ops) {
        const ref = fb.doc(cols[o.col], o.id);
        if (o.type === 'set') b.set(ref, o.data);
        else if (o.type === 'merge') b.set(ref, o.data, { merge: true });
        else if (o.type === 'update') b.update(ref, o.data);
        else if (o.type === 'delete') b.delete(ref);
      }
      return run(b.commit());
    },
    arrayUnion: v => fb.arrayUnion(v),
    arrayRemove: v => fb.arrayRemove(v),
    close: () => unsubs.forEach(u => u())
  };
}

const save = ops => state.backend ? state.backend.batch(ops) : Promise.resolve(false);

// ---------- Navigation (#/…) : le bouton « retour » du téléphone fonctionne ----------

function parseRoute() {
  const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (p[0] === 'vite') return { name: 'vite' };
  if (p[0] === 'cuisiner') return { name: 'cuisiner' };
  if (p[0] === 'recette' && p[1]) return { name: 'recette', id: p[1] };
  if (p[0] === 'termines') return { name: 'termines' };
  return { name: 'stock' };
}

function route() {
  if (!state.family) return;
  const prev = state.route;
  state.route = parseRoute();
  if (prev.name !== state.route.name || prev.id !== state.route.id) {
    state.built = null;
    window.scrollTo(0, 0);
  }
  render();
}
window.addEventListener('hashchange', route);

const TITLES = { stock: 'Notre frigo', vite: 'À utiliser vite', cuisiner: 'Qu’est-ce qu’on cuisine ?', recette: 'Recette', termines: 'Produits terminés' };

function render() {
  if (!state.family) return;
  const r = state.route.name;
  $('#view-title').textContent = TITLES[r];
  $$('#tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === r || (r === 'recette' && a.dataset.tab === 'cuisiner')));
  $('#btn-add').hidden = r !== 'stock';
  const urgent = stockList().filter(it => ['red', 'orange'].includes(expiryLevel(it.expiry))).length;
  const badge = $('#tab-badge');
  badge.hidden = !urgent;
  badge.textContent = urgent;
  renderStatus();
  if (r === 'stock') renderStock();
  else if (r === 'vite') renderVite();
  else if (r === 'cuisiner') renderCuisiner();
  else if (r === 'recette') renderRecette();
  else if (r === 'termines') renderTermines();
  if (sheetRefresh) sheetRefresh();
}

function renderStatus() {
  const dot = $('#sync-dot');
  const s = state.denied ? 'denied' : state.status;
  dot.dataset.status = s;
  dot.title = { ok: 'Synchronisé', pending: 'Envoi en cours…', offline: 'Hors ligne : tout partira au retour du réseau', loading: 'Connexion…', denied: 'Accès refusé par Firebase' }[s] || '';
}

function deniedHtml() {
  return `<div class="card" style="border-color:var(--danger)">
    <div class="empty-icon center">🔒</div>
    <p class="error center">${esc(DENIED_MSG)}</p>
    <p class="hint">Les règles de sécurité Firebase ne connaissent pas encore l’inventaire. Il faut copier les nouvelles règles dans la console Firebase (étape 1 du guide d’installation de « Notre frigo »), puis rouvrir l’application.</p>
    <a class="btn btn-secondary btn-big" href="${GUIDE_URL}" target="_blank" rel="noopener">📘 Ouvrir le guide</a>
  </div>`;
}

// ---------- Écran : stock ----------

function renderStock() {
  const view = $('#view');
  if (state.built !== 'stock') {
    state.built = 'stock';
    view.innerHTML = `<div class="view-head">
        <div id="inbox"></div>
        <div class="search"><span aria-hidden="true">🔍</span><input id="q" type="search" class="input" placeholder="Chercher un produit…" enterkeyhint="search" aria-label="Chercher un produit" value="${esc(state.q)}"></div>
        <div class="chips" id="filters" role="tablist" aria-label="Filtrer"></div>
      </div>
      <div class="view-pad" id="stock-list"></div>`;
    $('#q').addEventListener('input', e => { state.q = e.target.value; renderStockList(); });
  }
  renderInbox();
  renderStockList();
}

function inboxArticles() {
  return [...state.articles.values()].filter(a => a.checked && !a.frigo && a.name);
}

function renderInbox() {
  const box = $('#inbox');
  if (!box) return;
  const n = state.denied ? 0 : inboxArticles().length;
  box.innerHTML = n ? `<div class="banner" style="margin:0 0 10px">🛍️ <b>${plural(n, 'article coché', 'articles cochés')}</b> dans « Nos courses » ${n > 1 ? 'ne sont' : 'n’est'} pas encore ${n > 1 ? 'rangés' : 'rangé'}.
    <button type="button" class="btn btn-primary btn-big" data-act="inbox">🧊 Ranger les courses</button></div>` : '';
}

function renderStockList() {
  const list = $('#stock-list');
  if (!list) return;
  const all = stockList();
  const soonCount = all.filter(it => ['red', 'orange'].includes(expiryLevel(it.expiry))).length;
  const chips = [['all', 'Tout', all.length], ...LOCATIONS.map(l => [l.id, `${l.icon} ${l.label}`, all.filter(it => it.location === l.id).length]), ['soon', '⏰ Bientôt périmés', soonCount]];
  $('#filters').innerHTML = chips.map(([k, l, n]) => `<button type="button" class="chip ${state.filter === k ? 'chip-on' : ''}" data-filter="${k}" role="tab" aria-selected="${state.filter === k}">${esc(l)}<b>${n}</b></button>`).join('');

  if (state.denied) { list.innerHTML = deniedHtml(); return; }
  if (!state.loaded.stock) { list.innerHTML = `<div class="empty"><div class="empty-icon">⏳</div><p class="muted">Connexion…</p></div>`; return; }
  if (!all.length) {
    list.innerHTML = `<div class="empty"><div class="empty-icon">🧊</div><p><b>L’inventaire est vide.</b></p>
      <p class="muted">Touchez <b>＋ Produit</b> pour ajouter ce qu’il y a dans le frigo, le congélateur et les placards. Les courses cochées dans « Nos courses » peuvent aussi être rangées ici en un geste.</p></div>`;
    return;
  }
  const q = normalize(state.q);
  let items = all.filter(it => {
    if (state.filter === 'soon') return ['red', 'orange'].includes(expiryLevel(it.expiry));
    if (state.filter !== 'all') return it.location === state.filter;
    return true;
  });
  if (q) items = items.filter(it => normalize(it.name + ' ' + (FOOD_BY_ID[it.category] || FOOD_BY_ID.autre).label).includes(q));
  if (!items.length) {
    list.innerHTML = `<div class="empty"><p class="muted">${q ? 'Aucun produit ne correspond à « ' + esc(state.q) + ' ».' : state.filter === 'soon' ? 'Rien ne va périmer dans les 3 jours. 👍' : 'Rien ici pour l’instant.'}</p></div>`;
    return;
  }
  items.sort(byExpiry);
  let html = '';
  if (state.filter === 'soon') {
    html = `<div class="items">${items.map(it => itemHtml(it, true)).join('')}</div>`;
  } else {
    for (const loc of LOCATIONS) {
      const arr = items.filter(it => (LOCATION_BY_ID[it.location] ? it.location : 'placard') === loc.id);
      if (!arr.length) continue;
      html += `<h2 class="loc-title"><span aria-hidden="true">${loc.icon}</span> ${esc(loc.label)} <span class="count">${plural(arr.length, 'produit', 'produits')}</span></h2>
        <div class="items">${arr.map(it => itemHtml(it, false)).join('')}</div>`;
    }
  }
  list.innerHTML = html;
}

function itemHtml(it, showLoc) {
  const lvl = expiryLevel(it.expiry);
  const cat = FOOD_BY_ID[it.category] || FOOD_BY_ID.autre;
  const loc = LOCATION_BY_ID[it.location] || LOCATION_BY_ID.placard;
  const meta = [`${cat.icon} ${cat.label}`];
  if (showLoc) meta.push(`${loc.icon} ${loc.label}`);
  if (it.source === 'courses' && Date.now() - (it.createdAt || 0) < 3 * 86400000) meta.push('🛒 des courses');
  const onList = !!findOnList(state.articles, it.name);
  return `<div class="item lvl-${lvl}" data-id="${esc(it.id)}">
    <div class="item-bar"></div>
    <div class="item-top" style="grid-column:2">
      <button type="button" class="item-open" data-act="edit" aria-label="Modifier ${esc(it.name)}">
        ${it.photo ? `<img class="item-photo" src="${esc(it.photo)}" alt="">` : ''}
        <span><span class="item-name">${esc(it.name)}</span><span class="item-meta">${meta.map(esc).join(' · ')}</span></span>
      </button>
      <span class="badge" title="${esc(expiryLong(it.expiry))}">${esc(expiryLabel(it.expiry))}</span>
    </div>
    <div class="item-ctrl" style="grid-column:2">
      <button type="button" class="mini" data-act="send" aria-label="Envoyer ${esc(it.name)} dans la liste de courses" title="${onList ? 'Déjà dans la liste de courses' : 'Envoyer dans la liste de courses'}">🛒${onList ? '<span class="on-list" aria-hidden="true">✓</span>' : ''}</button>
      <button type="button" class="mini mini-done" data-act="done" aria-label="${esc(it.name)} terminé">✓<span class="lbl">&nbsp;Fini</span></button>
      <span class="grow"></span>
      <button type="button" class="mini" data-act="minus" aria-label="Moins de ${esc(it.name)}">−</button>
      <span class="qty">${esc(formatQty(it.qty, it.unit))}</span>
      <button type="button" class="mini" data-act="plus" aria-label="Plus de ${esc(it.name)}">+</button>
    </div>
  </div>`;
}

function changeQty(it, dir) {
  const step = unitStep(it.unit, dir < 0 ? it.qty - 1e-9 : it.qty);
  const next = round3((Number(it.qty) || 0) + dir * step);
  if (navigator.vibrate) navigator.vibrate(10);
  if (next <= 0) { finishItems([it], 'fini'); return; }
  save([{ type: 'update', col: 'inventaire', id: it.id, data: { qty: next, updatedAt: Date.now() } }]);
}

// ---------- Produits terminés, jetés, cuisinés ----------

const REASONS = { fini: 'Terminé', jete: 'Jeté', cuisine: 'Cuisiné' };

function historyEntry(it, reason, at = Date.now()) {
  return {
    id: newId(), name: it.name, qty: it.qty, unit: it.unit, location: it.location, category: it.category,
    expiry: it.expiry || null, reason, at, stockId: it.id
  };
}

// Sort des produits de l'inventaire (avec trace dans l'historique), puis propose la liste de courses.
async function finishItems(items, reason) {
  if (!items.length) return;
  const entries = items.map(it => historyEntry(it, reason));
  const ok = await save([
    ...items.map(it => ({ type: 'delete', col: 'inventaire', id: it.id })),
    ...entries.map(e => ({ type: 'set', col: 'historique', id: e.id, data: strip(e) }))
  ]);
  if (!ok) return;
  const undo = () => save([
    ...items.map(it => ({ type: 'set', col: 'inventaire', id: it.id, data: strip(it) })),
    ...entries.map(e => ({ type: 'delete', col: 'historique', id: e.id }))
  ]).then(() => toast('Remis dans l’inventaire'));
  openFinishedSheet(items, { reason, undo });
}

// « Terminé ! Ajouter à la liste de courses ? »
function openFinishedSheet(items, { reason = 'fini', undo }) {
  const names = items.map(it => it.name);
  const toAdd = items.filter(it => !findOnList(state.articles, it.name));
  const already = items.filter(it => findOnList(state.articles, it.name));
  const title = reason === 'jete' ? '🗑️ Jeté' : reason === 'cuisine' ? '🍳 Produits terminés en cuisinant' : '✓ Terminé';
  openSheet(`<h2 class="sheet-title">${title}</h2>
    <p>${items.length === 1 ? `« <b>${esc(names[0])}</b> » est sorti de l’inventaire.` : `${plural(items.length, 'produit est sorti', 'produits sont sortis')} de l’inventaire : ${names.map(n => `<b>${esc(n)}</b>`).join(', ')}.`}</p>
    ${already.length ? `<p class="hint">✓ Déjà dans la liste de courses : ${already.map(it => esc(it.name)).join(', ')}.</p>` : ''}
    <div class="sheet-actions">
      ${toAdd.length ? `<button type="button" class="btn btn-primary btn-big" id="fin-add">🛒 Ajouter à la liste de courses${toAdd.length > 1 ? ` (${toAdd.length})` : ''}</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Non merci</button>` : `<button type="button" class="btn btn-primary btn-big" data-close>OK</button>`}
      ${undo ? `<button type="button" class="btn btn-ghost btn-big" id="fin-undo">↩︎ Annuler (remettre dans l’inventaire)</button>` : ''}
    </div>`, root => {
    $('#fin-add', root)?.addEventListener('click', () => closeSheet(() => sendToCourses(toAdd)));
    $('#fin-undo', root)?.addEventListener('click', () => closeSheet(undo));
  });
}

// ---------- Envoi dans « Nos courses » ----------

async function sendToCourses(products) {
  const { adds, skipped } = planSend(products, { articles: state.articles, memory: state.memory, newId });
  if (!adds.length) {
    toast(skipped.length === 1 ? `« ${skipped[0].name} » est déjà dans la liste de courses ✓` : 'Tout est déjà dans la liste de courses ✓');
    return;
  }
  const ok = await save(adds.map(a => ({ type: 'set', col: 'articles', id: a.id, data: strip(a) })));
  if (!ok) return;
  const msg = adds.length === 1 ? `🛒 « ${adds[0].name} » ajouté à la liste de courses` : `🛒 ${adds.length} articles ajoutés à la liste de courses`;
  toast(msg + (skipped.length ? ` (${skipped.length} déjà dedans)` : ''), {
    action: 'Annuler', duration: 7000,
    onAction: () => save(adds.map(a => ({ type: 'delete', col: 'articles', id: a.id }))).then(() => toast('Retiré de la liste de courses'))
  });
  state.picks.vite.clear();
  state.picks.termines.clear();
  render();
}

// ---------- Écran : à utiliser vite ----------

function renderVite() {
  const view = $('#view');
  state.built = 'vite';
  if (state.denied) { view.innerHTML = `<div class="view-pad">${deniedHtml()}</div>`; return; }
  const dated = stockList().filter(it => daysLeft(it.expiry) !== null && daysLeft(it.expiry) <= 7).sort(byExpiry);
  const groups = [
    ['Périmés', it => daysLeft(it.expiry) < 0],
    ['Aujourd’hui', it => daysLeft(it.expiry) === 0],
    ['Dans les 3 jours', it => daysLeft(it.expiry) >= 1 && daysLeft(it.expiry) <= 3],
    ['Dans la semaine', it => daysLeft(it.expiry) >= 4]
  ];
  const picks = state.picks.vite;
  for (const id of [...picks]) if (!state.stock.has(id)) picks.delete(id);
  if (!dated.length) {
    const noDate = stockList().filter(it => !it.expiry).length;
    view.innerHTML = `<div class="view-pad"><div class="empty"><div class="empty-icon">👍</div><p><b>Rien ne va périmer cette semaine.</b></p>
      <p class="muted">Les produits avec une date de péremption dans les 7 jours apparaîtront ici, les plus urgents en premier.${noDate ? ` (${plural(noDate, 'produit n’a', 'produits n’ont')} pas de date.)` : ''}</p></div></div>`;
    return;
  }
  let html = `<div class="view-pad">
    <p class="hint">Les produits qui vont périmer en premier. Cochez-en pour les racheter (envoi dans la liste de courses).</p>
    <a class="btn btn-secondary btn-big" href="#/cuisiner">🍳 Des recettes pour les finir</a>`;
  for (const [title, fn] of groups) {
    const arr = dated.filter(fn);
    if (!arr.length) continue;
    html += `<h2 class="section-title">${esc(title)} <span class="muted small">(${arr.length})</span></h2>`;
    for (const it of arr) {
      const lvl = expiryLevel(it.expiry);
      const loc = LOCATION_BY_ID[it.location] || LOCATION_BY_ID.placard;
      const onList = !!findOnList(state.articles, it.name);
      html += `<div class="item lvl-${lvl}" data-id="${esc(it.id)}" style="margin-bottom:8px">
        <div class="item-bar"></div>
        <div class="item-top" style="grid-column:2">
          <button type="button" class="pick ${picks.has(it.id) ? 'on' : ''} ${onList ? 'is-off' : ''}" data-pick="${esc(it.id)}" style="border:0;padding:0;min-height:0" aria-pressed="${picks.has(it.id)}">
            <span class="box">${picks.has(it.id) ? '✓' : ''}</span>
            <span class="grow"><span class="pick-name">${esc(it.name)}</span><span class="pick-meta">${esc(formatQty(it.qty, it.unit))} · ${loc.icon} ${esc(loc.label)}${onList ? ' · ✓ déjà dans la liste' : ''}</span></span>
          </button>
          <span class="badge">${esc(expiryLabel(it.expiry))}</span>
        </div>
        <div class="item-ctrl" style="grid-column:2">
          <button type="button" class="mini" data-act="edit">✏️</button>
          <span class="grow"></span>
          <button type="button" class="mini mini-done" data-act="done">✓ Fini</button>
          <button type="button" class="mini" data-act="toss" aria-label="${esc(it.name)} jeté">🗑️ Jeté</button>
        </div>
      </div>`;
    }
  }
  const sendable = dated.filter(it => !findOnList(state.articles, it.name));
  html += `<div class="sticky-actions">
      <button type="button" class="btn btn-primary btn-big" data-act="send-picks" ${picks.size ? '' : 'disabled'}>🛒 Envoyer dans la liste de courses${picks.size ? ` (${picks.size})` : ''}</button>
      ${sendable.length ? `<button type="button" class="btn btn-ghost" data-act="pick-all">${picks.size >= sendable.length ? 'Tout décocher' : 'Tout cocher'}</button>` : ''}
    </div></div>`;
  view.innerHTML = html;
}

// ---------- Écran : produits terminés ----------

function historyGroups() {
  const limit = Date.now() - HISTORY_DAYS * 86400000;
  const groups = new Map();
  for (const e of state.history.values()) {
    if (!e.name || (e.at || 0) < limit) continue;
    const k = looseKey(e.name);
    const g = groups.get(k);
    if (!g) groups.set(k, { key: k, last: e, count: 1 });
    else { g.count++; if ((e.at || 0) > (g.last.at || 0)) g.last = e; }
  }
  return [...groups.values()].sort((a, b) => (b.last.at || 0) - (a.last.at || 0));
}

function renderTermines() {
  const view = $('#view');
  state.built = 'termines';
  if (state.denied) { view.innerHTML = `<div class="view-pad">${deniedHtml()}</div>`; return; }
  const groups = historyGroups();
  const picks = state.picks.termines;
  if (!groups.length) {
    view.innerHTML = `<div class="view-pad"><div class="empty"><div class="empty-icon">✅</div><p><b>Aucun produit terminé.</b></p>
      <p class="muted">Quand vous touchez « ✓ Fini » sur un produit, il arrive ici pendant ${HISTORY_DAYS} jours : pratique pour faire la liste de courses.</p></div></div>`;
    return;
  }
  let html = `<div class="view-pad"><p class="hint">Les produits sortis de l’inventaire ces ${HISTORY_DAYS} derniers jours. Cochez ce qu’il faut racheter.</p>`;
  for (const g of groups) {
    const e = g.last;
    const onList = !!findOnList(state.articles, e.name);
    const inStock = stockList().some(it => looseKey(it.name) === g.key);
    const meta = [`${REASONS[e.reason] || 'Terminé'} ${ago(e.at)}`];
    if (g.count > 1) meta.push(`${g.count} fois en ${HISTORY_DAYS} j`);
    if (inStock) meta.push('encore en stock');
    if (onList) meta.push('✓ déjà dans la liste');
    html += `<div style="display:flex;align-items:center;gap:6px">
      <button type="button" class="pick ${picks.has(g.key) ? 'on' : ''} ${onList ? 'is-off' : ''}" data-hpick="${esc(g.key)}" aria-pressed="${picks.has(g.key)}">
        <span class="box">${picks.has(g.key) ? '✓' : ''}</span>
        <span class="grow"><span class="pick-name">${esc(e.name)}</span><span class="pick-meta">${esc(meta.join(' · '))}</span></span>
      </button>
      <button type="button" class="mini" data-restore="${esc(e.id)}" aria-label="Remettre ${esc(e.name)} dans l’inventaire" title="Remettre dans l’inventaire">↩︎</button>
    </div>`;
  }
  const sendable = groups.filter(g => !findOnList(state.articles, g.last.name));
  html += `<div class="sticky-actions">
    <button type="button" class="btn btn-primary btn-big" data-act="send-hpicks" ${picks.size ? '' : 'disabled'}>🛒 Envoyer dans la liste de courses${picks.size ? ` (${picks.size})` : ''}</button>
    ${sendable.length ? `<button type="button" class="btn btn-ghost" data-act="hpick-all">${picks.size >= sendable.length ? 'Tout décocher' : 'Tout cocher'}</button>` : ''}
  </div></div>`;
  view.innerHTML = html;
}

function restoreHistory(id) {
  const e = state.history.get(id);
  if (!e) return;
  const { id: hid, reason, at, stockId, ...rest } = e;
  const sid = stockId && !state.stock.has(stockId) ? stockId : newId();
  save([
    { type: 'set', col: 'inventaire', id: sid, data: { ...rest, photo: null, createdAt: Date.now(), updatedAt: Date.now() } },
    { type: 'delete', col: 'historique', id: hid }
  ]).then(ok => ok && toast(`« ${e.name} » remis dans l’inventaire`));
}

// ---------- Écran : qu'est-ce qu'on cuisine ? ----------

function recipeThumb(r) {
  return r.thumb ? `<img class="rcard-img" src="${esc(r.thumb)}" alt="">` : `<span class="rcard-img" aria-hidden="true">🍲</span>`;
}

function renderCuisiner() {
  const view = $('#view');
  state.built = 'cuisiner';
  if (state.denied) { view.innerHTML = `<div class="view-pad">${deniedHtml()}</div>`; return; }
  if (!state.loaded.recipes) { view.innerHTML = `<div class="view-pad"><div class="empty"><div class="empty-icon">⏳</div><p class="muted">Lecture du carnet de recettes…</p></div></div>`; return; }
  const recettesUrl = `../recettes/?famille=${encodeURIComponent(state.family)}`;
  if (!state.recipes.size) {
    view.innerHTML = `<div class="view-pad"><div class="empty"><div class="empty-icon">📖</div><p><b>Le carnet de recettes est vide.</b></p>
      <p class="muted">Les recettes de « Nos recettes » (avec le même code familial) apparaissent ici, avec ce qu’on a déjà en stock.</p>
      <a class="btn btn-secondary btn-big" href="${recettesUrl}">📖 Ouvrir « Nos recettes »</a></div></div>`;
    return;
  }
  const all = suggestRecipes(state.recipes.values(), stockList());
  const ready = all.filter(a => a.missing + a.partial === 0);
  const almost = all.filter(a => a.missing + a.partial > 0 && a.missing + a.partial <= 2);
  const others = all.filter(a => a.missing + a.partial > 2 && a.ratio >= 0.5);
  const rest = all.filter(a => a.missing + a.partial > 2 && a.ratio < 0.5);
  const card = a => {
    const r = a.recipe;
    const lacks = a.lines.filter(l => l.status === 'manque' || l.status === 'partiel').map(l => l.ing.name);
    const pct = Math.round(a.ratio * 100);
    return `<button type="button" class="rcard" data-recipe="${esc(r.id)}">
      ${recipeThumb(r)}
      <span class="rcard-body">
        <span class="rcard-name">${esc(r.name)}</span>
        <span class="rcard-meta">✓ ${a.ok}/${a.total} en stock${lacks.length ? ` · manque : ${esc(lacks.slice(0, 3).join(', '))}${lacks.length > 3 ? '…' : ''}` : ''}</span>
        ${a.usesSoon ? `<span class="rcard-meta" style="color:var(--orange);font-weight:700">⏰ utilise ${plural(a.usesSoon, 'produit', 'produits')} à finir vite</span>` : ''}
        <span class="meter ${pct < 100 ? 'mid' : ''}"><div style="width:${pct}%"></div></span>
      </span>
    </button>`;
  };
  let html = `<div class="view-pad"><p class="hint">Les recettes du carnet, classées selon ce qu’on a déjà dans le frigo, le congélateur et les placards.</p>`;
  if (ready.length) html += `<h2 class="section-title">✅ Tout est là</h2>${ready.map(card).join('')}`;
  if (almost.length) html += `<h2 class="section-title">🟠 Il manque 1 ou 2 choses</h2>${almost.map(card).join('')}`;
  if (others.length) html += `<h2 class="section-title">Plus de la moitié en stock</h2>${others.map(card).join('')}`;
  if (!ready.length && !almost.length && !others.length) html += `<div class="empty"><p class="muted">Aucune recette n’a encore la moitié de ses ingrédients en stock.</p></div>`;
  if (rest.length) {
    html += state.showAllRecipes
      ? `<h2 class="section-title">Les autres recettes</h2>${rest.map(card).join('')}`
      : `<button type="button" class="btn btn-ghost btn-big" data-act="all-recipes">Voir les autres recettes (${rest.length})</button>`;
  }
  html += `<p class="hint center" style="margin-top:18px"><a href="${recettesUrl}">📖 Ouvrir « Nos recettes »</a></p></div>`;
  view.innerHTML = html;
}

// ---------- Écran : une recette ----------

function currentAnalysis() {
  const r = state.recipes.get(state.route.id);
  if (!r) return null;
  const base = r.servings || 4;
  const servings = state.servings.get(r.id) || base;
  return analyseRecipe(r, stockList(), servings / base);
}

function renderRecette() {
  const view = $('#view');
  state.built = 'recette';
  if (state.denied) { view.innerHTML = `<div class="view-pad">${deniedHtml()}</div>`; return; }
  const a = currentAnalysis();
  if (!a) {
    view.innerHTML = `<div class="view-pad"><div class="empty"><p class="muted">${state.loaded.recipes ? 'Cette recette n’existe plus.' : 'Chargement…'}</p><a class="btn btn-secondary" href="#/cuisiner">← Retour aux recettes</a></div></div>`;
    return;
  }
  const r = a.recipe;
  const servings = state.servings.get(r.id) || r.servings || 4;
  const ICON = { ok: '✅', partiel: '🟠', manque: '❌', maison: '🏠' };
  const lines = a.lines.map(l => {
    let sub = '';
    if (l.status === 'maison') sub = 'On en a toujours à la maison';
    else if (l.status === 'manque') sub = 'Pas en stock' + (findOnList(state.articles, l.ing.name) ? ' · ✓ déjà dans la liste de courses' : '');
    else {
      const list = l.matches.map(x => `${x.name} (${formatQty(x.qty, x.unit)})`).join(', ');
      if (l.status === 'partiel') sub = `Pas assez : en stock ${list}`;
      else sub = `En stock : ${list}${l.check ? ' · quantité à vérifier' : ''}`;
      const soon = l.matches.filter(x => ['red', 'orange'].includes(expiryLevel(x.expiry)));
      if (soon.length) sub += ` · ⏰ ${expiryLabel(soon[0].expiry).toLowerCase()}`;
    }
    return `<li class="st-${l.status}"><span class="ing-ico" aria-hidden="true">${ICON[l.status]}</span><span class="grow">${esc(l.label)}<span class="ing-sub">${esc(sub)}</span></span></li>`;
  }).join('');
  const nMissing = a.missing + a.partial;
  const allOnList = nMissing > 0 && a.lines.filter(l => l.status === 'manque' || l.status === 'partiel').every(l => findOnList(state.articles, l.ing.name));
  view.innerHTML = `<div class="view-pad">
    <div class="back-row"><button type="button" class="btn btn-ghost" data-act="back">← Recettes</button></div>
    <h2 class="r-title">${esc(r.name)}</h2>
    <p class="muted small">✓ ${a.ok}/${a.total} ingrédients en stock${a.partial ? ` · ${a.partial} en quantité insuffisante` : ''}${a.missing ? ` · ${a.missing} à acheter` : ''}</p>
    <div class="servings">
      <button type="button" class="btn btn-ghost" data-serv="-1" aria-label="Moins de personnes">−</button>
      <span class="servings-val">👥 ${plural(servings, 'personne', 'personnes')}</span>
      <button type="button" class="btn btn-ghost" data-serv="1" aria-label="Plus de personnes">+</button>
    </div>
    <ul class="ing-lines">${lines}</ul>
    <div class="actions">
      <button type="button" class="btn btn-primary btn-big" data-act="send-missing" ${nMissing ? '' : 'disabled'}>${!nMissing ? '✓ Rien ne manque' : allOnList ? '✓ Les manquants sont dans la liste de courses' : `🛒 Envoyer les ingrédients manquants (${nMissing})`}</button>
      <button type="button" class="btn btn-green btn-big" data-act="cooked">🍳 J’ai cuisiné cette recette</button>
      <a class="btn btn-ghost btn-big" href="../recettes/?famille=${encodeURIComponent(state.family)}#/r/${encodeURIComponent(r.id)}">📖 Voir la recette dans « Nos recettes »</a>
    </div>
  </div>`;
}

async function sendMissing() {
  const a = currentAnalysis();
  if (!a) return;
  const plan = planMissing(a, { articles: state.articles, memory: state.memory, newId });
  if (!plan.adds.length && !plan.updates.length) { toast('Tout ce qui manque est déjà dans la liste de courses ✓'); return; }
  // Valeurs d'avant, pour pouvoir annuler les additions de quantités.
  const reverts = plan.updates.map(u => {
    const before = state.articles.get(u.id) || {};
    const patch = {};
    for (const k of Object.keys(u.patch)) patch[k] = before[k] === undefined ? null : before[k];
    return { id: u.id, patch };
  });
  const ok = await save([
    ...plan.adds.map(x => ({ type: 'set', col: 'articles', id: x.id, data: strip(x) })),
    ...plan.updates.map(u => ({ type: 'update', col: 'articles', id: u.id, data: u.patch }))
  ]);
  if (!ok) return;
  const n = plan.adds.length + plan.updates.length;
  toast(`🛒 ${plural(n, 'ingrédient envoyé', 'ingrédients envoyés')} dans la liste de courses`, {
    action: 'Annuler', duration: 7000,
    onAction: () => save([
      ...plan.adds.map(x => ({ type: 'delete', col: 'articles', id: x.id })),
      ...reverts.map(r => ({ type: 'update', col: 'articles', id: r.id, data: r.patch }))
    ]).then(() => toast('Envoi annulé'))
  });
}

// « J'ai cuisiné cette recette » : confirmation, quantités modifiables, puis mise à jour du stock.
function openCookSheet() {
  const a = currentAnalysis();
  if (!a) return;
  const rows = planCook(a);
  if (!rows.length) { toast('Aucun ingrédient de cette recette n’est dans l’inventaire'); return; }
  rows.forEach(r => { r.on = r.use > 0; });
  const r0 = a.recipe;
  const servings = state.servings.get(r0.id) || r0.servings || 4;
  const unitLabel = (u, v) => { const x = UNIT_BY_ID[u] || UNIT_BY_ID.piece; return v >= 2 ? x.many : x.one; };
  const leftText = row => {
    const left = round3(row.before - (row.use || 0));
    return left <= 0 ? 'produit terminé' : `il restera ${formatQty(left, row.unit)}`;
  };
  openSheet(`<h2 class="sheet-title">🍳 ${esc(r0.name)}</h2>
    <p class="hint">Voici ce qui va être retiré de l’inventaire (pour ${plural(servings, 'personne', 'personnes')}). Ajustez si besoin, puis validez.</p>
    <div id="use-rows">${rows.map((row, i) => `<div class="use-row" data-i="${i}">
      <label class="use-head"><input type="checkbox" class="use-on" ${row.on ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--accent)">
        <span class="grow"><b>${esc(row.name)}</b> <span class="muted small">(${esc(formatQty(row.before, row.unit))})</span><span class="ing-sub">pour : ${esc(row.ingLabel)}</span></span></label>
      <div class="use-edit">
        <span class="small muted">Utilisé :</span>
        <button type="button" class="mini" data-ustep="-1" aria-label="Moins">−</button>
        <input class="input use-in" inputmode="decimal" value="${nf.format(row.use)}" aria-label="Quantité utilisée de ${esc(row.name)}">
        <span class="small">${esc(unitLabel(row.unit, row.use))}</span>
        <button type="button" class="mini" data-ustep="1" aria-label="Plus">+</button>
        <button type="button" class="chip chip-small" data-uall>Tout</button>
      </div>
      <p class="use-left ${round3(row.before - row.use) <= 0 ? 'zero' : ''}">${esc(leftText(row))}</p>
      ${row.auto ? '' : '<p class="hint">Unités différentes entre la recette et le stock : indiquez la quantité utilisée.</p>'}
    </div>`).join('')}</div>
    <label class="switch"><input type="checkbox" id="cook-hist" checked> 📖 Noter « cuisinée aujourd’hui » dans « Nos recettes »</label>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary btn-big" id="cook-ok">✅ Mettre à jour l’inventaire</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>`, root => {
    const refreshRow = (el, row) => {
      const left = round3(row.before - (row.use || 0));
      const p = $('.use-left', el);
      p.textContent = leftText(row);
      p.classList.toggle('zero', left <= 0);
      $('.use-on', el).checked = row.on;
    };
    root.addEventListener('click', e => {
      const el = e.target.closest('.use-row');
      if (!el) return;
      const row = rows[+el.dataset.i];
      const st = e.target.closest('[data-ustep]');
      if (st) {
        const step = unitStep(row.unit, row.use);
        row.use = Math.max(0, Math.min(row.before, round3((row.use || 0) + step * +st.dataset.ustep)));
      } else if (e.target.closest('[data-uall]')) row.use = row.before;
      else return;
      row.on = row.use > 0;
      $('.use-in', el).value = nf.format(row.use);
      refreshRow(el, row);
    });
    root.addEventListener('input', e => {
      if (!e.target.classList.contains('use-in')) return;
      const el = e.target.closest('.use-row');
      const row = rows[+el.dataset.i];
      const v = parseNum(e.target.value);
      row.use = v === null ? 0 : Math.max(0, Math.min(row.before, v));
      row.on = row.use > 0;
      refreshRow(el, row);
    });
    root.addEventListener('change', e => {
      if (!e.target.classList.contains('use-on')) return;
      rows[+e.target.closest('.use-row').dataset.i].on = e.target.checked;
    });
    $('#cook-ok', root).addEventListener('click', () => {
      const addHist = $('#cook-hist', root).checked;
      closeSheet(() => applyCook(r0, servings, rows.filter(r => r.on && r.use > 0), addHist));
    });
  });
}

async function applyCook(recipe, servings, rows, addHist) {
  const now = Date.now();
  const ops = [], undoOps = [], finished = [];
  for (const row of rows) {
    const it = state.stock.get(row.itemId);
    if (!it) continue;
    const left = round3((Number(it.qty) || 0) - row.use);
    if (left <= 0) {
      const e = historyEntry(it, 'cuisine', now);
      finished.push(it);
      ops.push({ type: 'delete', col: 'inventaire', id: it.id }, { type: 'set', col: 'historique', id: e.id, data: strip(e) });
      undoOps.push({ type: 'set', col: 'inventaire', id: it.id, data: strip(it) }, { type: 'delete', col: 'historique', id: e.id });
    } else {
      ops.push({ type: 'update', col: 'inventaire', id: it.id, data: { qty: left, updatedAt: now } });
      undoOps.push({ type: 'update', col: 'inventaire', id: it.id, data: { qty: it.qty, updatedAt: now } });
    }
  }
  let histEntry = null;
  if (addHist && state.recipes.has(recipe.id)) {
    histEntry = { at: now, by: me(), servings };
    ops.push({ type: 'update', col: 'recettes', id: recipe.id, data: { history: state.backend.arrayUnion(histEntry) } });
    undoOps.push({ type: 'update', col: 'recettes', id: recipe.id, data: { history: state.backend.arrayRemove(histEntry) } });
  }
  if (!ops.length) { toast('Rien à retirer de l’inventaire'); return; }
  const ok = await save(ops);
  if (!ok) return;
  const undo = () => save(undoOps).then(() => toast('Inventaire remis comme avant'));
  if (finished.length) openFinishedSheet(finished, { reason: 'cuisine', undo });
  else toast(`🍳 Inventaire mis à jour (${plural(rows.length, 'produit', 'produits')})`, { action: 'Annuler', onAction: undo, duration: 7000 });
}

// ---------- Ajouter / modifier un produit ----------

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 360;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo')); };
    img.src = url;
  });
}

function topHabits(q = '', n = 8) {
  const k = normalize(q);
  return [...state.habits.values()]
    .filter(h => h && h.name && (!k || normalize(h.name).includes(k)) && normalize(h.name) !== k)
    .sort((a, b) => (k ? normalize(b.name).startsWith(k) - normalize(a.name).startsWith(k) : 0) || (b.count || 0) - (a.count || 0) || (b.lastUsed || 0) - (a.lastUsed || 0))
    .slice(0, n);
}

function openProductSheet({ item = null, name = '' } = {}) {
  const editing = !!item;
  const f = editing ? { ...item } : {
    name: capitalize(name), qty: 1, unit: 'piece', location: state.filter in LOCATION_BY_ID ? state.filter : null,
    expiry: null, category: null, photo: null
  };
  let catTouched = editing, locTouched = editing || !!f.location, unitTouched = editing;
  let habit = editing ? null : findHabit(state.habits, f.name);

  const applyGuess = () => {
    if (editing) return;
    habit = findHabit(state.habits, f.name);
    if (!catTouched) f.category = (habit && habit.category) || guessFood(f.name);
    if (!locTouched) f.location = (habit && habit.location) || guessLocation(f.name, f.category);
    if (!unitTouched && habit) { f.unit = habit.unit || f.unit; f.qty = habit.qty || f.qty; }
  };
  applyGuess();
  if (!f.category) f.category = 'autre';
  if (!f.location) f.location = 'frigo';

  const dateChips = () => {
    const opts = [['', 'Sans date'], [addDays(3), '+3 jours'], [addDays(7), '+1 semaine'], [addDays(30), '+1 mois']];
    if (habit && habit.shelfDays && ![3, 7, 30].includes(habit.shelfDays)) opts.splice(1, 0, [addDays(habit.shelfDays), `⭐ +${habit.shelfDays} j (habituel)`]);
    return opts.map(([v, l]) => `<button type="button" class="chip chip-small ${(f.expiry || '') === v ? 'chip-on' : ''}" data-date="${v}">${esc(l)}</button>`).join('');
  };
  const suggHtml = () => {
    if (editing) return '';
    const list = topHabits(f.name, 8);
    if (!list.length) return '';
    return `<span class="label">${f.name ? '⭐ Produits connus' : '⭐ Produits fréquents'}</span><div class="sugg">${list.map(h => `<button type="button" class="chip chip-small" data-habit="${esc(memoryKey(h.name))}">${esc(h.name)}</button>`).join('')}</div>`;
  };

  openSheet(`<form id="p-form" class="form" autocomplete="off">
    <h2 class="sheet-title">${editing ? 'Modifier le produit' : 'Ajouter un produit'}</h2>
    <label class="label" for="p-name" style="margin-top:0">Produit</label>
    <input id="p-name" class="input" value="${esc(f.name)}" placeholder="ex. Yaourts nature, steak haché…" autocapitalize="sentences" enterkeyhint="done">
    <div id="p-sugg">${suggHtml()}</div>
    <p class="hint" id="p-habit" ${habit ? '' : 'hidden'}>💡 Produit connu : catégorie, emplacement et quantité habituels pré-remplis.</p>

    <span class="label">Quantité</span>
    <div class="stepper">
      <button type="button" class="btn btn-ghost" data-qstep="-1" aria-label="Moins">−</button>
      <input id="p-qty" class="input" inputmode="decimal" value="${nf.format(f.qty)}" aria-label="Quantité">
      <button type="button" class="btn btn-ghost" data-qstep="1" aria-label="Plus">+</button>
    </div>
    <div class="seg" id="p-unit" style="margin-top:8px">${UNITS.map(u => `<button type="button" data-unit="${u.id}" class="${f.unit === u.id ? 'on' : ''}">${esc(u.many)}</button>`).join('')}</div>

    <span class="label">Où ?</span>
    <div class="seg seg-big" id="p-loc">${LOCATIONS.map(l => `<button type="button" data-loc="${l.id}" class="${f.location === l.id ? 'on' : ''}">${l.icon} ${esc(l.one || l.label)}</button>`).join('')}</div>

    <span class="label">Date de péremption <span class="muted">(facultatif)</span></span>
    <div class="sugg" id="p-dates" style="margin:0 0 8px">${dateChips()}</div>
    <input id="p-expiry" class="input" type="date" value="${esc(f.expiry || '')}" aria-label="Date de péremption">

    <span class="label">Catégorie</span>
    <div class="cat-grid" id="p-cat">${FOOD_CATS.map(c => `<button type="button" class="cat-opt ${f.category === c.id ? 'on' : ''}" data-cat="${c.id}"><span aria-hidden="true">${c.icon}</span>${esc(c.label)}</button>`).join('')}</div>

    <span class="label">Photo <span class="muted">(facultatif)</span></span>
    <label class="photo-pick" id="p-photo-box">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : '📷'} <span>${f.photo ? 'Changer la photo' : 'Prendre ou choisir une photo'}</span>
      <input type="file" id="p-photo" accept="image/*"></label>
    ${f.photo ? '<button type="button" class="btn btn-ghost" id="p-photo-del" style="margin-top:6px">Retirer la photo</button>' : ''}

    <div class="sheet-actions">
      <button type="submit" class="btn btn-primary btn-big">${editing ? 'Enregistrer' : 'Ajouter à l’inventaire'}</button>
      ${editing ? `<button type="button" class="btn btn-secondary btn-big" id="p-send">🛒 Envoyer dans la liste de courses</button>
        <div class="row2"><button type="button" class="btn btn-secondary" id="p-done">✓ Terminé</button><button type="button" class="btn btn-secondary" id="p-toss">🗑️ Jeté</button></div>
        <button type="button" class="btn btn-danger-outline btn-big" id="p-del">Supprimer (erreur de saisie)</button>` : ''}
      <button type="button" class="btn btn-ghost btn-big" data-close>Annuler</button>
    </div>
  </form>`, root => {
    const nameEl = $('#p-name', root), qtyEl = $('#p-qty', root), expEl = $('#p-expiry', root);
    const syncSeg = (sel, attr, val) => $$(`${sel} [data-${attr}]`, root).forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
    const syncAll = () => {
      syncSeg('#p-unit', 'unit', f.unit);
      syncSeg('#p-loc', 'loc', f.location);
      $$('#p-cat [data-cat]', root).forEach(b => b.classList.toggle('on', b.dataset.cat === f.category));
      qtyEl.value = nf.format(f.qty);
      $('#p-dates', root).innerHTML = dateChips();
      $('#p-habit', root).hidden = !habit;
    };
    if (!editing && !f.name) setTimeout(() => nameEl.focus(), 250);
    nameEl.addEventListener('input', () => {
      f.name = nameEl.value;
      applyGuess();
      syncAll();
      $('#p-sugg', root).innerHTML = suggHtml();
    });
    qtyEl.addEventListener('input', () => { const v = parseNum(qtyEl.value); if (v !== null && v > 0) { f.qty = v; unitTouched = true; } });
    expEl.addEventListener('input', () => { f.expiry = expEl.value || null; $('#p-dates', root).innerHTML = dateChips(); });
    root.addEventListener('click', e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.qstep) {
        const dir = +t.dataset.qstep;
        const step = unitStep(f.unit, dir < 0 ? f.qty - 1e-9 : f.qty);
        f.qty = Math.max(step, round3(f.qty + dir * step));
        unitTouched = true;
        qtyEl.value = nf.format(f.qty);
      } else if (t.dataset.unit) {
        const prev = f.unit;
        f.unit = t.dataset.unit;
        unitTouched = true;
        if ((prev === 'kg' && f.unit === 'g') || (prev === 'l' && f.unit === 'ml')) f.qty = round3(f.qty * 1000);
        else if ((prev === 'g' && f.unit === 'kg') || (prev === 'ml' && f.unit === 'l')) f.qty = round3(f.qty / 1000);
        else if (['g', 'ml'].includes(f.unit) && f.qty < 10) f.qty = f.unit === 'g' ? 250 : 500;
        else if (['piece', 'paquet'].includes(f.unit) && f.qty > 50) f.qty = 1;
        syncAll();
      } else if (t.dataset.loc) { f.location = t.dataset.loc; locTouched = true; syncAll(); }
      else if (t.dataset.cat) { f.category = t.dataset.cat; catTouched = true; syncAll(); }
      else if (t.dataset.date !== undefined) { f.expiry = t.dataset.date || null; expEl.value = f.expiry || ''; $('#p-dates', root).innerHTML = dateChips(); }
      else if (t.dataset.habit) {
        const h = state.habits.get(t.dataset.habit);
        if (!h) return;
        f.name = h.name; nameEl.value = h.name;
        catTouched = locTouched = unitTouched = false;
        applyGuess();
        syncAll();
        $('#p-sugg', root).innerHTML = suggHtml();
      } else if (t.id === 'p-photo-del') { f.photo = null; $('#p-photo-box', root).innerHTML = `📷 <span>Prendre ou choisir une photo</span><input type="file" id="p-photo" accept="image/*">`; t.remove(); }
      else if (t.id === 'p-send') closeSheet(() => sendToCourses([item]));
      else if (t.id === 'p-done') closeSheet(() => finishItems([item], 'fini'));
      else if (t.id === 'p-toss') closeSheet(() => finishItems([item], 'jete'));
      else if (t.id === 'p-del') closeSheet(() => deleteItem(item));
    });
    root.addEventListener('change', async e => {
      if (e.target.id !== 'p-photo' || !e.target.files[0]) return;
      try {
        f.photo = await readPhoto(e.target.files[0]);
        $('#p-photo-box', root).innerHTML = `<img src="${esc(f.photo)}" alt=""> <span>Changer la photo</span><input type="file" id="p-photo" accept="image/*">`;
      } catch { toast('Impossible de lire cette photo'); }
    });
    $('#p-form', root).addEventListener('submit', e => {
      e.preventDefault();
      f.name = capitalize(nameEl.value);
      const q = parseNum(qtyEl.value);
      if (q !== null && q > 0) f.qty = round3(q);
      f.expiry = expEl.value || null;
      if (!f.name) { nameEl.focus(); return; }
      closeSheet(() => saveProduct(f, item));
    });
  });
}

async function saveProduct(f, item) {
  const now = Date.now();
  const data = {
    name: f.name, qty: f.qty, unit: f.unit, location: f.location, category: f.category,
    expiry: f.expiry || null, photo: f.photo || null, updatedAt: now
  };
  const hKey = memoryKey(f.name);
  const prevHabit = state.habits.get(hKey) || findHabit(state.habits, f.name);
  if (item) {
    const h = habitFrom(data, prevHabit);
    h.count = (prevHabit && prevHabit.count) || 1;
    await save([
      { type: 'update', col: 'inventaire', id: item.id, data },
      { type: 'merge', col: 'habitudes', id: hKey, data: h }
    ]);
    return;
  }
  // Même produit, même endroit, même unité et même date : on additionne.
  const same = stockList().find(it => looseKey(it.name) === looseKey(f.name) && it.location === f.location && it.unit === f.unit && (it.expiry || null) === data.expiry);
  const ops = [{ type: 'merge', col: 'habitudes', id: hKey, data: habitFrom(data, prevHabit) }];
  if (same) {
    ops.push({ type: 'update', col: 'inventaire', id: same.id, data: { qty: round3(same.qty + f.qty), updatedAt: now, ...(data.photo ? { photo: data.photo } : {}) } });
  } else {
    ops.push({ type: 'set', col: 'inventaire', id: newId(), data: { ...data, source: 'frigo', createdAt: now } });
  }
  const ok = await save(ops);
  if (ok) toast(same ? `Quantité ajoutée à « ${same.name} » (${formatQty(round3(same.qty + f.qty), f.unit)})` : `« ${f.name} » ajouté`);
}

function deleteItem(item) {
  save([{ type: 'delete', col: 'inventaire', id: item.id }]).then(ok => ok && toast(`« ${item.name} » supprimé`, {
    action: 'Annuler', onAction: () => save([{ type: 'set', col: 'inventaire', id: item.id, data: strip(item) }])
  }));
}

// ---------- Ranger les courses cochées dans « Nos courses » ----------

function openInboxSheet() {
  const arts = inboxArticles().sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
  if (!arts.length) { toast('Rien à ranger'); return; }
  const rows = arts.map(a => {
    const habit = findHabit(state.habits, a.name);
    return { a, habit, on: true, loc: articleToStock(a, { habit }).location };
  });
  const rowHtml = (r, i) => `<div class="use-row" data-i="${i}">
      <label class="use-head"><input type="checkbox" class="in-on" ${r.on ? 'checked' : ''} style="width:24px;height:24px;accent-color:var(--accent)">
        <span class="grow"><b>${esc(r.a.name)}</b>${r.a.detail || (r.a.qty > 1) ? ` <span class="muted small">${esc(r.a.detail || '× ' + r.a.qty)}</span>` : ''}</span></label>
      <div class="seg" style="margin-top:8px">${LOCATIONS.map(l => `<button type="button" data-inloc="${l.id}" class="${r.loc === l.id ? 'on' : ''}">${l.icon} ${esc(l.one || l.label)}</button>`).join('')}</div>
    </div>`;
  openSheet(`<h2 class="sheet-title">🛍️ Ranger les courses</h2>
    <p class="hint">Articles cochés dans « Nos courses ». Vérifiez où ils vont, puis rangez-les : ils entrent dans l’inventaire (vous pourrez ajouter les dates de péremption ensuite).</p>
    <div id="in-rows">${rows.map(rowHtml).join('')}</div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary btn-big" id="in-ok">🧊 Ranger (${rows.length})</button>
      <button type="button" class="btn btn-ghost btn-big" id="in-ignore">Ne pas ranger ces articles</button>
      <button type="button" class="btn btn-ghost btn-big" data-close>Plus tard</button>
    </div>`, root => {
    const count = () => { $('#in-ok', root).textContent = `🧊 Ranger (${rows.filter(r => r.on).length})`; };
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-inloc]');
      if (!b) return;
      const el = b.closest('.use-row');
      rows[+el.dataset.i].loc = b.dataset.inloc;
      $$('[data-inloc]', el).forEach(x => x.classList.toggle('on', x === b));
    });
    root.addEventListener('change', e => {
      if (!e.target.classList.contains('in-on')) return;
      rows[+e.target.closest('.use-row').dataset.i].on = e.target.checked;
      count();
    });
    $('#in-ok', root).addEventListener('click', () => {
      const chosen = rows.filter(r => r.on);
      if (!chosen.length) return;
      closeSheet(() => storeArticles(chosen));
    });
    $('#in-ignore', root).addEventListener('click', () => {
      const chosen = rows.filter(r => r.on);
      closeSheet(() => save(chosen.map(r => ({ type: 'update', col: 'articles', id: r.a.id, data: { frigo: 'ignore', updatedAt: Date.now() } })))
        .then(ok => ok && toast('Ces articles ne seront plus proposés')));
    });
  });
}

async function storeArticles(rows) {
  const now = Date.now();
  const ops = [];
  for (const r of rows) {
    const stock = articleToStock(r.a, { habit: r.habit, id: newId(), now });
    stock.location = r.loc;
    ops.push({ type: 'set', col: 'inventaire', id: stock.id, data: strip(stock) });
    ops.push({ type: 'update', col: 'articles', id: r.a.id, data: { frigo: stock.id, updatedAt: now } });
    ops.push({ type: 'merge', col: 'habitudes', id: memoryKey(stock.name), data: habitFrom(stock, r.habit) });
  }
  const ok = await save(ops);
  if (ok) toast(`🧊 ${plural(rows.length, 'produit rangé', 'produits rangés')} dans l’inventaire`);
}

// ---------- Feuilles (fenêtres du bas) ----------

let sheetOpen = false, afterSheetClose = null, sheetRefresh = null;

function openSheet(html, onMount) {
  sheetRefresh = null;
  hideToast();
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
  sheetRefresh = null;
  $('#sheet').classList.remove('open');
  $('#sheet-backdrop').classList.remove('open');
  setTimeout(() => { if (!sheetOpen) { $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true; $('#sheet-content').innerHTML = ''; } }, 200);
}

// after : action à faire une fois la feuille fermée.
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

window.addEventListener('popstate', () => {
  if (sheetOpen) {
    hideSheet();
    if (afterSheetClose) { const f = afterSheetClose; afterSheetClose = null; setTimeout(f, 0); }
  }
});

// ---------- Réglages ----------

function openSettings() {
  const theme = localStorage.getItem(LS.theme) || 'auto';
  const text = localStorage.getItem(LS.text) || 'normal';
  const seg = (name, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-${name}="${v}" class="${cur === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const fam = encodeURIComponent(state.family);
  openSheet(`
    <h2 class="sheet-title">⚙️ Réglages</h2>
    <span class="label" style="margin-top:0">Notre code de partage familial</span>
    <div class="code-box">${esc(state.family)}</div>
    <div class="row2">
      <button type="button" class="btn btn-secondary" id="s-share">📤 Envoyer</button>
      <button type="button" class="btn btn-secondary" id="s-copy">📋 Copier</button>
    </div>
    <p class="hint">C’est <b>le même code</b> que dans « Nos courses » et « Nos recettes » : c’est lui qui relie les trois applications.</p>

    <span class="label">Affichage</span>
    ${seg('theme', theme, [['auto', '📱 Auto'], ['light', '☀️ Clair'], ['dark', '🌙 Sombre']])}
    <div style="height:8px"></div>
    ${seg('text', text, [['normal', 'Texte normal'], ['grand', 'Texte grand']])}

    <span class="label">Nos autres applications</span>
    <div class="opt-list">
      <a class="opt" href="../courses/?famille=${fam}">🛒 Ouvrir « Nos courses »</a>
      <a class="opt" href="../recettes/?famille=${fam}">📖 Ouvrir « Nos recettes »</a>
      <button type="button" class="opt" id="s-habits">⭐ Produits fréquents mémorisés (${state.habits.size})</button>
    </div>

    <div class="sheet-actions">
      <button type="button" class="btn btn-ghost btn-big" id="s-leave">Changer de code familial</button>
      <button type="button" class="btn btn-primary btn-big" data-close>Fermer</button>
    </div>
    <p class="muted small center">${state.denied ? '🔒 ' + esc(DENIED_MSG) : 'Synchronisé avec Firebase'} · ${plural(state.stock.size, 'produit', 'produits')} en stock</p>`, root => {
    const link = `${location.origin}${location.pathname}?famille=${fam}`;
    $('#s-share', root).addEventListener('click', async () => {
      const text = `Notre frigo 🧊 : ouvre ce lien ${link}\nCode familial : ${state.family}`;
      if (navigator.share) { try { await navigator.share({ title: 'Notre frigo', text }); } catch { /* annulé */ } }
      else copy(text, 'Lien copié : collez-le dans un SMS ou WhatsApp');
    });
    $('#s-copy', root).addEventListener('click', () => copy(state.family, 'Code copié'));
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
    $('#s-habits', root).addEventListener('click', openHabitsSheet);
    $('#s-leave', root).addEventListener('click', () => {
      if (!confirm('Changer de code ? L’inventaire reste enregistré sous l’ancien code.')) return;
      localStorage.removeItem(LS.family);
      location.href = location.pathname + (USE_EMULATOR ? '?emulateur=1' : '');
    });
  });
}

function openHabitsSheet() {
  const list = [...state.habits.values()].filter(h => h && h.name).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  openSheet(`<h2 class="sheet-title">⭐ Produits fréquents</h2>
    <p class="hint">À chaque ajout, l’application retient la catégorie, l’emplacement, la quantité et la durée de conservation habituelles.</p>
    ${list.length ? `<ul class="mem-list">${list.map(h => {
      const loc = LOCATION_BY_ID[h.location], cat = FOOD_BY_ID[h.category];
      const meta = [cat ? cat.icon + ' ' + cat.label : '', loc ? loc.icon + ' ' + loc.label : '', h.shelfDays ? `se garde ~${h.shelfDays} j` : '', h.count ? `ajouté ${h.count}×` : ''].filter(Boolean).join(' · ');
      return `<li><div><b>${esc(h.name)}</b><br><span class="muted small">${esc(meta)}</span></div><button type="button" class="del" data-forget="${esc(h.id)}" aria-label="Oublier ${esc(h.name)}">✕</button></li>`;
    }).join('')}</ul>` : '<p class="muted">Aucun produit mémorisé pour l’instant.</p>'}
    <div class="sheet-actions"><button type="button" class="btn btn-ghost btn-big" data-close>Fermer</button></div>`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-forget]');
      if (!b) return;
      save([{ type: 'delete', col: 'habitudes', id: b.dataset.forget }]);
      b.closest('li').remove();
    });
  });
}

function applyTheme() {
  let t = localStorage.getItem(LS.theme) || 'auto';
  if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  $('meta[name=theme-color]').content = t === 'dark' ? '#0e1719' : '#0e7490';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copiez ce texte :', text); }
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

function isDenied(err) { return String((err && err.code) || err && err.message || '').includes('permission-denied'); }

function explainError(err) {
  const code = String((err && err.code) || '');
  if (isDenied(err)) return DENIED_MSG + '.';
  if (code.includes('admin-restricted-operation') || code.includes('operation-not-allowed')) return 'La connexion anonyme n’est pas activée dans Firebase (Authentication → Anonyme).';
  if (code.includes('unavailable') || code.includes('network')) return 'Pas de réseau : vos modifications seront envoyées au retour de la connexion.';
  if (code.includes('resource-exhausted') || code.includes('invalid-argument')) return 'Le produit est trop lourd (photo ?). Essayez sans photo.';
  return 'Erreur de synchronisation : ' + (err && err.message ? err.message : err);
}

function showError(err) {
  console.error(err);
  const el = $('#error-banner');
  if (isDenied(err)) {
    state.denied = true;
    el.innerHTML = `🔒 ${esc(DENIED_MSG)}. <a href="${GUIDE_URL}" target="_blank" rel="noopener" style="color:inherit">Ouvrir le guide</a>`;
    el.hidden = false;
    render();
    return;
  }
  el.textContent = explainError(err);
  el.hidden = false;
  setTimeout(() => { if (!state.denied) el.hidden = true; }, 8000);
}

// ---------- Démarrage ----------

function showScreen(id) {
  $$('.screen').forEach(s => { s.hidden = s.id !== id; });
}

async function startFamily(code) {
  state.family = code;
  localStorage.setItem(LS.family, code);
  // Le code reste dans l'adresse (?famille=…), comme dans les deux autres applications :
  // sur iPhone, l'icône de l'écran d'accueil a sa propre mémoire et rouvre cette adresse.
  const url = new URL(location.href);
  if (url.searchParams.get('famille') !== code) url.searchParams.set('famille', code);
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  showScreen('screen-main');
  state.route = parseRoute();
  render();
  if (!isConfigured) {
    showError(new Error('firebase-config.js est vide : l’application a besoin de Firebase (voir le guide).'));
    return;
  }
  const handlers = {
    onStock: m => { state.stock = m; state.loaded.stock = true; render(); },
    onHabits: m => { state.habits = m; },
    onHistory: m => { state.history = m; if (!state.loaded.history) { state.loaded.history = true; purgeHistory(); } if (['termines'].includes(state.route.name)) render(); },
    onArticles: m => { state.articles = m; render(); },
    onMemory: m => { state.memory = m; },
    onRecipes: m => { state.recipes = m; state.loaded.recipes = true; if (['cuisiner', 'recette'].includes(state.route.name)) render(); },
    onStatus: s => { if (s !== state.status) { state.status = s; renderStatus(); } if (s === 'ok' && !state.denied) $('#error-banner').hidden = true; },
    onListenError: (name, err) => {
      if (name === 'recettes') state.loaded.recipes = true;
      if (['articles', 'memoire', 'recettes'].includes(name) && !isDenied(err)) { console.warn(name, err); render(); return; }
      showError(err);
    },
    onError: showError
  };
  try {
    state.backend = await createBackend(code, handlers);
  } catch (err) {
    console.error(err);
    const el = $('#error-banner');
    el.textContent = 'Connexion impossible. Vérifiez le réseau (la toute première ouverture a besoin d’internet), puis réessayez. ' + explainError(err);
    el.hidden = false;
    window.addEventListener('online', () => location.reload(), { once: true });
  }
}

// Les produits terminés sont gardés 60 jours.
function purgeHistory() {
  const limit = Date.now() - HISTORY_DAYS * 86400000;
  const old = [...state.history.values()].filter(e => (e.at || 0) < limit).slice(0, 400);
  if (old.length) save(old.map(e => ({ type: 'delete', col: 'historique', id: e.id })));
}

function showJoin(prefill) {
  showScreen('screen-join');
  if (prefill) $('#join-code').value = prefill;
  const found = [...new Set([localStorage.getItem(LS.coursesFamily), localStorage.getItem(LS.recettesFamily)].map(normalizeCode).filter(c => c.length >= 6 && c !== prefill))];
  const det = $('#join-detected');
  if (found.length) {
    det.hidden = false;
    det.innerHTML = `<b>🛒 Code de « Nos courses » / « Nos recettes » trouvé sur ce téléphone :</b>
      ${found.map(c => `<div class="code-box">${esc(c)}</div><button type="button" class="btn btn-primary btn-big" data-use="${esc(c)}">Utiliser ce code</button>`).join('<div style="height:8px"></div>')}`;
    $$('[data-use]', det).forEach(b => b.addEventListener('click', () => join(b.dataset.use)));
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
  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-add').addEventListener('click', () => openProductSheet({ name: state.route.name === 'stock' ? state.q : '' }));

  $('#view').addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-filter],[data-pick],[data-hpick],[data-restore],[data-recipe],[data-serv]');
    if (!t) return;
    if (t.dataset.filter) { state.filter = t.dataset.filter; renderStockList(); return; }
    if (t.dataset.recipe) { state.fromList = true; location.hash = '#/recette/' + encodeURIComponent(t.dataset.recipe); return; }
    if (t.dataset.restore) { restoreHistory(t.dataset.restore); return; }
    if (t.dataset.serv) {
      const r = state.recipes.get(state.route.id);
      if (!r) return;
      const cur = state.servings.get(r.id) || r.servings || 4;
      state.servings.set(r.id, Math.max(1, Math.min(40, cur + +t.dataset.serv)));
      render();
      return;
    }
    if (t.dataset.pick) {
      const set = state.picks.vite, id = t.dataset.pick;
      if (set.has(id)) set.delete(id); else set.add(id);
      render();
      return;
    }
    if (t.dataset.hpick) {
      const set = state.picks.termines, k = t.dataset.hpick;
      if (set.has(k)) set.delete(k); else set.add(k);
      render();
      return;
    }
    const act = t.dataset.act;
    const id = t.closest('[data-id]')?.dataset.id;
    const it = id ? state.stock.get(id) : null;
    if (act === 'edit' && it) openProductSheet({ item: it });
    else if (act === 'plus' && it) changeQty(it, 1);
    else if (act === 'minus' && it) changeQty(it, -1);
    else if (act === 'done' && it) finishItems([it], 'fini');
    else if (act === 'toss' && it) finishItems([it], 'jete');
    else if (act === 'send' && it) sendToCourses([it]);
    else if (act === 'inbox') openInboxSheet();
    else if (act === 'send-picks') sendToCourses([...state.picks.vite].map(x => state.stock.get(x)).filter(Boolean));
    else if (act === 'pick-all') {
      const all = stockList().filter(x => daysLeft(x.expiry) !== null && daysLeft(x.expiry) <= 7 && !findOnList(state.articles, x.name));
      const set = state.picks.vite;
      if (set.size >= all.length) set.clear(); else all.forEach(x => set.add(x.id));
      render();
    } else if (act === 'send-hpicks') {
      const groups = historyGroups().filter(g => state.picks.termines.has(g.key));
      sendToCourses(groups.map(g => g.last));
    } else if (act === 'hpick-all') {
      const all = historyGroups().filter(g => !findOnList(state.articles, g.last.name));
      const set = state.picks.termines;
      if (set.size >= all.length) set.clear(); else all.forEach(g => set.add(g.key));
      render();
    } else if (act === 'all-recipes') { state.showAllRecipes = true; render(); }
    else if (act === 'back') { if (state.fromList) { state.fromList = false; history.back(); } else location.hash = '#/cuisiner'; }
    else if (act === 'send-missing') sendMissing();
    else if (act === 'cooked') openCookSheet();
  });

  $('#sheet-backdrop').addEventListener('click', () => closeSheet());
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen) closeSheet(); });
}

function init() {
  applyTheme();
  bindEvents();
  const params = new URLSearchParams(location.search);
  // Lien reçu (« ?famille=… », le même format que les liens des deux autres applications).
  const fromLink = normalizeCode(params.get('famille'));
  const stored = normalizeCode(localStorage.getItem(LS.family));
  if (fromLink.length >= 6 && (!stored || stored === fromLink)) startFamily(fromLink);
  else if (stored.length >= 6 && !fromLink) startFamily(stored);
  else showJoin(fromLink);      // code du lien différent de celui du téléphone : on demande
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
