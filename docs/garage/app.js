// Mon Garage — nos voitures, partagées entre deux téléphones (PWA).
// Pas de framework : HTML + CSS + JavaScript, synchronisation via Firebase Firestore
// (même projet et même code familial que « Nos courses »).
//
// Toutes les données sont dans UNE collection : familles/<CODE>/garage
// Chaque document a un champ « type » :
//   voiture   → marque, modele, annee, carburant, immat, km, achatDate, achatPrix, notes, ordre
//   photo     → carId, data (image JPEG réduite, en data URL)
//   entretien → carId, date, km, quoi, categorie, prix, ou ('garage' | 'maison'), garage, notes
//   rappel    → carId, kind, label, dueDate, dueKm, everyKm, everyMonths, notes
//   papier    → carId, nom, kind, fin, notes
//   meta      → seeded (les 4 voitures de départ ont été créées)

import { firebaseConfig } from './firebase-config.js';

const LS_FAMILY = 'garage.famille';
const LS_THEME = 'garage.theme';
const PLEINS_URL = 'https://teij2089.github.io/heure-morte/pleins/';

const SEED_CARS = [
  { id: 'car-wrx', marque: 'Subaru', modele: 'WRX', carburant: 'essence', ordre: 1 },
  { id: 'car-350z', marque: 'Nissan', modele: '350Z', carburant: 'essence', ordre: 2 },
  { id: 'car-rx8', marque: 'Mazda', modele: 'RX-8', carburant: 'essence', ordre: 3 },
  { id: 'car-e61', marque: 'BMW', modele: 'E61', carburant: 'diesel', ordre: 4 }
];

const FUELS = [
  ['essence', 'Essence'], ['diesel', 'Diesel'], ['hybride', 'Hybride'], ['electrique', 'Électrique'], ['gpl', 'GPL']
];
const FUEL_LABEL = Object.fromEntries(FUELS);

const CATEGORIES = [
  ['entretien', '🛢️ Entretien'], ['reparation', '🔧 Réparation'], ['pneus', '🛞 Pneus'], ['papiers', '📄 Papiers'], ['autre', '📦 Autre']
];
const CAT_LABEL = Object.fromEntries(CATEGORIES);

const WORK_SUGGESTIONS = ['Vidange', 'Filtre à huile', 'Filtre à air', 'Filtre à carburant', 'Bougies', 'Plaquettes',
  'Disques', 'Pneus', 'Courroie', 'Batterie', 'Liquide de frein', 'Liquide de refroidissement', 'Embrayage', 'Amortisseurs'];

// Rappels : type → libellé, icône, catégorie de dépense, intervalle proposé
const REMINDERS = {
  vidange: { label: 'Vidange', icon: '🛢️', cat: 'entretien', km: 10000, months: 12 },
  ct: { label: 'Contrôle technique', icon: '🔍', cat: 'papiers', km: null, months: 24 },
  assurance: { label: 'Assurance', icon: '🛡️', cat: 'papiers', km: null, months: 12 },
  pneus: { label: 'Pneus', icon: '🛞', cat: 'pneus', km: 40000, months: null },
  courroie: { label: 'Courroie / chaîne', icon: '⛓️', cat: 'entretien', km: 100000, months: 72 },
  autre: { label: 'Autre', icon: '🔧', cat: 'entretien', km: null, months: null }
};

const PAPERS = [
  ['cartegrise', 'Carte grise'], ['assurance', 'Assurance'], ['ct', 'Contrôle technique'], ['autre', 'Autre']
];

const state = {
  family: null,
  backend: null,
  docs: new Map(),   // id → document
  status: 'loading',
  ready: false,
  error: null,
  pendingRender: false
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euro0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const intFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const fmtEur = v => euro.format(v || 0);
const fmtEur0 = v => euro0.format(v || 0);
const fmtKm = v => intFmt.format(v || 0) + ' km';
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function parseMoney(text) {
  const t = String(text ?? '').replace(/€/g, '').replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const v = parseFloat(t);
  return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
}
function parseInt0(text) {
  const t = String(text ?? '').replace(/[^\d]/g, '');
  if (t === '') return null;
  const v = parseInt(t, 10);
  return Number.isFinite(v) ? v : null;
}
const moneyInput = v => (v === null || v === undefined ? '' : String(v).replace('.', ','));
const intInput = v => (v === null || v === undefined ? '' : String(v));

function pad(n) { return String(n).padStart(2, '0'); }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function fmtDate(s) { const d = parseDate(s); return d ? dateFmt.format(d) : ''; }
function daysUntil(s) {
  const d = parseDate(s);
  if (!d) return null;
  const t = parseDate(todayStr());
  return Math.round((d - t) / 86400000);
}
function addMonths(s, n) {
  const d = parseDate(s) || parseDate(todayStr());
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const plural = (n, w) => `${intFmt.format(n)} ${w}${Math.abs(n) > 1 ? 's' : ''}`;

function normalizeCode(c) {
  return String(c || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');
}
function generateCode() {
  const words = ['PISTON', 'TURBO', 'BIELLE', 'VOLANT', 'JANTE', 'CAPOT', 'MOTEUR', 'BOUGIE', 'DURITE', 'CARDAN'];
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const rnd = new Uint32Array(6);
  crypto.getRandomValues(rnd);
  let suffix = '';
  for (let i = 1; i < 6; i++) suffix += chars[rnd[i] % chars.length];
  return words[rnd[0] % words.length] + '-' + suffix;
}
function newId(prefix) {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return prefix + '-' + Date.now().toString(36) + Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 10);
}

let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

// ---------- Données dérivées ----------

const all = type => Array.from(state.docs.values()).filter(d => d.type === type);
const cars = () => all('voiture').sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99) || (a.createdAt || 0) - (b.createdAt || 0));
const carName = c => [c.marque, c.modele].filter(Boolean).join(' ') || 'Voiture';
const photoOf = carId => (state.docs.get('photo-' + carId) || {}).data || null;
const entriesOf = carId => all('entretien').filter(e => e.carId === carId)
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.km || 0) - (a.km || 0) || (b.createdAt || 0) - (a.createdAt || 0));
const remindersOf = carId => all('rappel').filter(r => r.carId === carId);
const papersOf = carId => all('papier').filter(p => p.carId === carId);
const sum = list => list.reduce((s, e) => s + (e.prix || 0), 0);

// Niveau d'alerte : 'red' (dépassé), 'orange' (bientôt : 30 jours ou 1 000 km), 'ok'
const worst = (a, b) => (a === 'red' || b === 'red' ? 'red' : a === 'orange' || b === 'orange' ? 'orange' : 'ok');
const dateLevel = d => (d === null ? 'ok' : d < 0 ? 'red' : d <= 30 ? 'orange' : 'ok');
const kmLevel = left => (left === null ? 'ok' : left <= 0 ? 'red' : left <= 1000 ? 'orange' : 'ok');

function daysText(d) {
  if (d === 0) return "aujourd'hui";
  if (d === 1) return 'demain';
  if (d > 0) return d > 60 ? `dans ${Math.round(d / 30)} mois` : `dans ${plural(d, 'jour')}`;
  return `dépassé depuis ${plural(-d, 'jour')}`;
}
function kmText(left) {
  return left > 0 ? `dans ${fmtKm(left)}` : left === 0 ? 'maintenant' : `dépassé de ${fmtKm(-left)}`;
}

// Une échéance (rappel ou papier) → { level, text, score }
function dueInfo(item, car) {
  if (item.type === 'papier') {
    const d = daysUntil(item.fin);
    if (d === null) return { level: 'ok', text: '', score: Infinity };
    return { level: dateLevel(d), text: d < 0 ? `expiré depuis ${plural(-d, 'jour')}` : `fin ${daysText(d)}`, score: d };
  }
  const d = daysUntil(item.dueDate);
  const left = item.dueKm != null && car && car.km != null ? item.dueKm - car.km : null;
  const parts = [];
  if (d !== null) parts.push(daysText(d));
  if (left !== null) parts.push(kmText(left));
  // On compare dates et km en estimant ~30 km par jour (uniquement pour trier).
  const score = Math.min(d === null ? Infinity : d, left === null ? Infinity : left / 30);
  return { level: worst(dateLevel(d), kmLevel(left)), text: parts.join(' · '), score };
}

const itemLabel = it => (it.type === 'papier' ? it.nom : (it.kind === 'autre' && it.label) ? it.label : (REMINDERS[it.kind] || REMINDERS.autre).label);

function alertsOf(car) {
  const out = [];
  [...remindersOf(car.id), ...papersOf(car.id)].forEach(it => {
    const info = dueInfo(it, car);
    if (info.level !== 'ok') out.push({ ...info, label: itemLabel(it), item: it });
  });
  return out.sort((a, b) => (a.level === b.level ? a.score - b.score : a.level === 'red' ? -1 : 1));
}

function nextDue() {
  let best = null;
  cars().forEach(car => {
    [...remindersOf(car.id), ...papersOf(car.id)].forEach(it => {
      const info = dueInfo(it, car);
      if (info.score === Infinity) return;
      if (!best || info.score < best.score) best = { ...info, label: itemLabel(it), car };
    });
  });
  return best;
}

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

const params = new URLSearchParams(location.search);
const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) && params.get('local') !== '1';

async function createFirebaseBackend(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig, 'garage');
  const auth = fb.getAuth(app);
  let db;
  try {
    db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  } catch (e) {
    db = fb.initializeFirestore(app, {});
  }
  // Pour les tests automatiques uniquement : ?emulateur=1 utilise les émulateurs locaux.
  if (params.get('emulateur') === '1') {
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

  const col = fb.collection(db, 'familles', code, 'garage');
  const fail = err => h.onError(err);
  const strip = ({ id, ...rest }) => rest;
  const unsub = fb.onSnapshot(col, { includeMetadataChanges: true }, snap => {
    const docs = new Map();
    snap.forEach(d => docs.set(d.id, { id: d.id, ...d.data() }));
    h.onDocs(docs, !snap.metadata.fromCache);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, fail);

  // Écritures groupées par paquets (photos comprises, chaque paquet reste léger).
  async function commit(ops) {
    for (let i = 0; i < ops.length; i += 20) {
      const b = fb.writeBatch(db);
      ops.slice(i, i + 20).forEach(([kind, id, data]) => {
        if (kind === 'set') b.set(fb.doc(col, id), data);
        else b.delete(fb.doc(col, id));
      });
      await b.commit();
    }
  }
  return {
    kind: 'firebase',
    set: (id, data) => fb.setDoc(fb.doc(col, id), strip({ ...data, updatedAt: Date.now() })).catch(fail),
    update: (id, patch) => fb.updateDoc(fb.doc(col, id), { ...patch, updatedAt: Date.now() }).catch(fail),
    apply: ops => commit(ops.map(([k, id, d]) => [k, id, d && strip(d)])).catch(err => { fail(err); throw err; }),
    close: () => unsub()
  };
}

function createLocalBackend(code, h) {
  const key = 'garage.local.' + code;
  const load = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  let data = load();
  const emit = () => {
    h.onDocs(new Map(Object.entries(data).map(([id, d]) => [id, { ...d, id }])), true);
    h.onStatus('demo');
  };
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { toast('Mode test : plus de place sur ce navigateur'); }
    emit();
  };
  const onStorage = e => { if (e.key === key) { data = load(); emit(); } };
  window.addEventListener('storage', onStorage);
  setTimeout(emit, 0);
  const strip = ({ id, ...rest }) => rest;
  return {
    kind: 'local',
    set: async (id, d) => { data[id] = strip({ ...d, updatedAt: Date.now() }); save(); },
    update: async (id, patch) => { if (data[id]) { Object.assign(data[id], patch, { updatedAt: Date.now() }); save(); } },
    apply: async ops => { ops.forEach(([k, id, d]) => { if (k === 'set') data[id] = strip(d); else delete data[id]; }); save(); },
    close: () => window.removeEventListener('storage', onStorage)
  };
}

// Les 4 voitures de départ, créées une seule fois par famille.
let seeding = false;
async function seedIfNeeded(fromServer) {
  if (!fromServer || seeding || state.docs.has('meta')) return;
  seeding = true;
  const now = Date.now();
  const ops = SEED_CARS.map(({ id, ...c }) => ['set', id, {
    type: 'voiture', annee: null, immat: '', km: null, achatDate: '', achatPrix: null, notes: '',
    ...c, createdAt: now + c.ordre, updatedAt: now
  }]);
  ops.push(['set', 'meta', { type: 'meta', seeded: true, createdAt: now }]);
  try { await state.backend.apply(ops); } catch { seeding = false; }
}

function friendlyError(err) {
  const code = (err && (err.code || err.message)) || '';
  if (/permission-denied|insufficient permissions/i.test(code)) {
    return 'Le partage du garage n\'est pas encore activé : il faut publier les nouvelles règles Firebase (fichier garage/firestore.rules). Les modifications ne sont pas enregistrées pour l\'instant.';
  }
  if (/admin-restricted-operation|operation-not-allowed/.test(code)) return 'La connexion anonyme est désactivée dans Firebase.';
  if (/network-request-failed|unavailable/.test(code)) return 'Pas de connexion internet. Réessayez quand le réseau revient.';
  if (/resource-exhausted|too large|exceeds the maximum/i.test(code)) return 'C\'est trop lourd (photo ?). Essayez avec une autre photo.';
  return 'Problème de synchronisation : ' + code;
}

function showBanner(msg, red) {
  const b = $('#banner');
  if (!msg) { b.hidden = true; return; }
  b.textContent = msg;
  b.classList.toggle('red', !!red);
  b.hidden = false;
}

async function startGarage(code) {
  state.family = code;
  localStorage.setItem(LS_FAMILY, code);
  // Le code reste dans l'adresse : sur iPhone, l'icône de l'écran d'accueil
  // garde cette adresse, donc l'application installée connaît le code.
  const url = new URL(location.href);
  if (url.searchParams.get('famille') !== code) {
    url.searchParams.set('famille', code);
    history.replaceState(history.state, '', url);
  }
  $('#screen-join').hidden = true;
  $('#screen-main').hidden = false;
  render();

  const handlers = {
    onDocs: (docs, fromServer) => {
      state.docs = docs;
      state.ready = true;
      if (state.error && fromServer) { state.error = null; showBanner(null); }
      seedIfNeeded(fromServer);
      render();
    },
    onStatus: s => { state.status = s; updateSync(); },
    onError: err => {
      console.error(err);
      state.error = err;
      showBanner(friendlyError(err), true);
    }
  };
  if (!isConfigured) {
    state.backend = createLocalBackend(code, handlers);
    showBanner('Mode test : les données restent sur ce téléphone, sans partage.');
    return;
  }
  try {
    state.backend = await createFirebaseBackend(code, handlers);
  } catch (err) {
    handlers.onError(err);
    if (/network/.test(err.code || '')) window.addEventListener('online', () => location.reload(), { once: true });
  }
}

function updateSync() {
  const el = $('#sync');
  if (!el) return;
  const map = { ok: ['ok', 'Partagé ✓'], pending: ['pending', 'Envoi…'], offline: ['offline', 'Hors ligne'], demo: ['offline', 'Mode test'], loading: ['offline', 'Connexion…'] };
  const [cls, txt] = map[state.status] || map.loading;
  el.innerHTML = `<span class="sync-dot ${cls}"></span>${txt}`;
}

// Petites aides d'écriture
// Hors ligne, Firestore garde l'écriture et l'enverra plus tard : on n'attend pas plus de 3 s.
function applyOps(ops) {
  if (!state.backend) return Promise.reject(new Error('pas encore connecté'));
  const p = state.backend.apply(ops);
  return Promise.race([p, new Promise(r => setTimeout(r, 3000))]);
}
const save = (id, data) => state.backend && state.backend.set(id, data);
const patch = (id, p) => state.backend && state.backend.update(id, p);
function bumpKm(carId, km) {
  const car = state.docs.get(carId);
  if (car && km != null && (car.km == null || km > car.km)) patch(carId, { km });
}

// ---------- Routage ----------

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/');
  if (parts[0] === 'v' && parts[1]) return { name: 'car', id: decodeURIComponent(parts[1]), tab: parts[2] || 'carnet' };
  if (parts[0] === 'stats') return { name: 'stats', year: parts[1] || 'tout' };
  if (parts[0] === 'reglages') return { name: 'settings' };
  return { name: 'home' };
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

function render() {
  if (!state.family) return;
  // Ne pas effacer ce qui est en train d'être tapé (notes) : on attend la fin de la saisie.
  const active = document.activeElement;
  if (active && active.id === 'notes-area') { state.pendingRender = true; return; }
  state.pendingRender = false;
  const r = route();
  $$('.tabbar a').forEach(a => a.classList.toggle('on',
    (a.dataset.tab === 'home' && (r.name === 'home' || r.name === 'car')) || a.dataset.tab === r.name));
  const view = $('#view');
  if (r.name === 'car') view.innerHTML = renderCar(r);
  else if (r.name === 'stats') view.innerHTML = renderStats(r);
  else if (r.name === 'settings') view.innerHTML = renderSettings();
  else view.innerHTML = renderHome();
  updateSync();
}

// ---------- Accueil ----------

function renderHome() {
  const list = cars();
  const month = todayStr().slice(0, 7);
  const monthTotal = sum(all('entretien').filter(e => (e.date || '').startsWith(month)));
  const next = nextDue();
  const nextHtml = next
    ? `<div class="sum-next ${next.level === 'ok' ? '' : next.level}">${esc(next.label)} · ${esc(next.car.modele || carName(next.car))}</div>
       <div class="small muted">${esc(next.text)}</div>`
    : '<div class="sum-next muted">Aucune</div><div class="small muted">Ajoutez des rappels</div>';

  const cards = list.map(car => {
    const photo = photoOf(car.id);
    const alerts = alertsOf(car);
    const sub = [car.annee, FUEL_LABEL[car.carburant], car.immat].filter(Boolean).join(' · ');
    return `<a class="car" href="#/v/${encodeURIComponent(car.id)}">
      <div class="car-photo">${photo ? `<img src="${esc(photo)}" alt="">` : '🚗'}</div>
      <div class="car-body">
        <div class="car-name">${esc(carName(car))}</div>
        ${sub ? `<div class="car-sub">${esc(sub)}</div>` : ''}
        <div class="car-km">${car.km != null ? fmtKm(car.km) : '<span class="muted">Kilométrage à noter</span>'}</div>
        ${alerts.length
          ? `<div class="alerts">${alerts.slice(0, 3).map(a => `<div class="alert ${a.level}">${a.level === 'red' ? '🔴' : '🟠'} ${esc(a.label)} : ${esc(a.text)}</div>`).join('')}
             ${alerts.length > 3 ? `<div class="small muted">+ ${alerts.length - 3} autre(s)</div>` : ''}</div>`
          : '<div class="ok-line">✓ Rien d\'urgent</div>'}
      </div>
    </a>`;
  }).join('');

  return `
    <div class="home-head">
      <h1 class="page-title">Mon Garage</h1>
      <span class="sync" id="sync"></span>
    </div>
    <div class="summary">
      <div class="card"><div class="sum-label">Dépensé ce mois-ci</div><div class="sum-value">${fmtEur(monthTotal)}</div><div class="small muted">toutes voitures</div></div>
      <div class="card"><div class="sum-label">Prochaine échéance</div>${nextHtml}</div>
    </div>
    ${!state.ready ? '<div class="empty">Chargement du garage…</div>' : ''}
    <div class="cars">${cards}</div>
    ${state.ready && !list.length ? '<div class="empty">Aucune voiture pour l\'instant.</div>' : ''}
    <button class="btn btn-primary btn-big" style="margin-top:18px" data-act="car-add">＋ Ajouter une voiture</button>
  `;
}

// ---------- Fiche voiture ----------

const TABS = [['carnet', '🔧 Carnet'], ['rappels', '⏰ Rappels'], ['papiers', '📄 Papiers'], ['notes', '📝 Notes'], ['infos', 'ℹ️ Infos']];

function renderCar(r) {
  const car = state.docs.get(r.id);
  if (!car || car.type !== 'voiture') {
    return `<a class="back" href="#/">‹ Garage</a>
      <div class="empty">${state.ready ? 'Cette voiture n\'existe plus.' : 'Chargement…'}</div>`;
  }
  const photo = photoOf(car.id);
  const alerts = alertsOf(car);
  const remAlerts = alerts.filter(a => a.item.type === 'rappel').length;
  const papAlerts = alerts.filter(a => a.item.type === 'papier').length;
  const sub = [car.annee, FUEL_LABEL[car.carburant], car.immat].filter(Boolean).join(' · ');
  const base = `#/v/${encodeURIComponent(car.id)}/`;
  const tabs = TABS.map(([id, label]) => {
    const n = id === 'rappels' ? remAlerts : id === 'papiers' ? papAlerts : 0;
    return `<a href="${base}${id}" class="${r.tab === id ? 'on' : ''}">${label}${n ? `<span class="count">${n}</span>` : ''}</a>`;
  }).join('');

  let body = '';
  if (r.tab === 'rappels') body = renderReminders(car);
  else if (r.tab === 'papiers') body = renderPapers(car);
  else if (r.tab === 'notes') body = renderNotes(car);
  else if (r.tab === 'infos') body = renderInfos(car);
  else body = renderLog(car);

  return `
    <a class="back" href="#/">‹ Garage</a>
    <div class="hero">
      ${photo ? `<img src="${esc(photo)}" alt="Photo de la ${esc(carName(car))}">` : '🚗'}
      <label class="photo-btn">📷 ${photo ? 'Changer' : 'Ajouter une photo'}<input type="file" accept="image/*" data-photo="${esc(car.id)}"></label>
    </div>
    <h1 class="fiche-title">${esc(carName(car))}</h1>
    ${sub ? `<p class="fiche-sub">${esc(sub)}</p>` : ''}
    <button class="km-btn" data-act="km" data-id="${esc(car.id)}">
      <span><span class="small muted">Kilométrage</span><br><span class="km-val">${car.km != null ? fmtKm(car.km) : '— km'}</span></span>
      <span class="km-edit">✏️ Modifier</span>
    </button>
    <div class="quick">
      <button class="btn btn-primary" data-act="entry-add" data-car="${esc(car.id)}">＋ Entretien</button>
      <a class="btn btn-secondary" href="${PLEINS_URL}" target="_blank" rel="noopener">⛽ Mes Pleins</a>
    </div>
    ${alerts.length ? `<div class="alerts">${alerts.map(a => `<div class="alert ${a.level}">${a.level === 'red' ? '🔴' : '🟠'} ${esc(a.label)} : ${esc(a.text)}</div>`).join('')}</div>` : ''}
    <nav class="tabs">${tabs}</nav>
    ${body}
  `;
}

function renderLog(car) {
  const list = entriesOf(car.id);
  const items = list.map(e => {
    const meta = [fmtDate(e.date), e.km != null ? fmtKm(e.km) : '', e.ou === 'maison' ? '🏠 Fait maison' : e.garage ? '🏭 ' + e.garage : e.ou === 'garage' ? '🏭 Garage' : '']
      .filter(Boolean).join(' · ');
    return `<button class="item" data-act="entry-edit" data-id="${esc(e.id)}">
      <div class="item-top"><span class="item-title">${esc(e.quoi || 'Dépense')}</span><span class="item-price">${e.prix != null ? fmtEur(e.prix) : ''}</span></div>
      <div class="item-meta"><span class="badge">${esc(CAT_LABEL[e.categorie] || CAT_LABEL.autre)}</span> ${esc(meta)}</div>
      ${e.notes ? `<div class="item-notes">${esc(e.notes)}</div>` : ''}
    </button>`;
  }).join('');
  return `
    <div class="total-line"><span class="muted">Total dépensé pour cette voiture</span><b>${fmtEur(sum(list))}</b></div>
    <button class="btn btn-primary btn-big" data-act="entry-add" data-car="${esc(car.id)}">＋ Noter un entretien ou une dépense</button>
    <div class="list">${items || '<div class="empty">Rien de noté pour l\'instant.<br>Vidange, pièces, réparations… tout va ici.</div>'}</div>`;
}

function renderReminders(car) {
  const list = remindersOf(car.id).map(r => ({ r, info: dueInfo(r, car) })).sort((a, b) => a.info.score - b.info.score);
  const items = list.map(({ r, info }) => {
    const k = REMINDERS[r.kind] || REMINDERS.autre;
    const when = [r.dueDate ? 'le ' + fmtDate(r.dueDate) : '', r.dueKm != null ? 'à ' + fmtKm(r.dueKm) : ''].filter(Boolean).join(' ou ');
    const every = [r.everyKm ? 'tous les ' + fmtKm(r.everyKm) : '', r.everyMonths ? `tous les ${r.everyMonths} mois` : ''].filter(Boolean).join(' / ');
    return `<div class="item ${info.level === 'ok' ? '' : info.level}">
      <div class="item-top"><span class="item-title">${k.icon} ${esc(itemLabel(r))}</span></div>
      <div class="item-meta">${when ? 'Prochaine : ' + esc(when) : 'Pas de date ni de kilométrage'}${every ? '<br>Ensuite ' + esc(every) : ''}</div>
      ${info.text ? `<div class="item-due ${info.level === 'ok' ? '' : info.level}">${info.level === 'red' ? '🔴' : info.level === 'orange' ? '🟠' : '🟢'} ${esc(info.text)}</div>` : ''}
      ${r.notes ? `<div class="item-notes">${esc(r.notes)}</div>` : ''}
      <div class="item-actions">
        <button class="btn btn-primary" data-act="rem-done" data-id="${esc(r.id)}">✓ C'est fait</button>
        <button class="btn btn-secondary" data-act="rem-edit" data-id="${esc(r.id)}">✏️ Modifier</button>
      </div>
    </div>`;
  }).join('');
  const have = new Set(remindersOf(car.id).map(r => r.kind));
  const quick = Object.entries(REMINDERS).filter(([k]) => k === 'autre' || !have.has(k))
    .map(([k, v]) => `<button class="btn btn-secondary" data-act="rem-add" data-car="${esc(car.id)}" data-kind="${k}">${v.icon} ${esc(v.label)}</button>`).join('');
  return `
    <p class="hint">Alerte orange 30 jours ou 1 000 km avant, rouge quand c'est dépassé.</p>
    <div class="list">${items || '<div class="empty">Aucun rappel pour cette voiture.</div>'}</div>
    <h2 class="section-title">＋ Ajouter un rappel</h2>
    <div class="add-quick">${quick}</div>`;
}

function renderPapers(car) {
  const list = papersOf(car.id).map(p => ({ p, info: dueInfo(p, car) })).sort((a, b) => a.info.score - b.info.score);
  const items = list.map(({ p, info }) => `<button class="item ${info.level === 'ok' ? '' : info.level}" data-act="paper-edit" data-id="${esc(p.id)}">
      <div class="item-top"><span class="item-title">📄 ${esc(p.nom)}</span></div>
      <div class="item-meta">${p.fin ? 'Valable jusqu\'au ' + esc(fmtDate(p.fin)) : 'Pas de date de fin'}</div>
      ${info.text ? `<div class="item-due ${info.level === 'ok' ? '' : info.level}">${info.level === 'red' ? '🔴' : info.level === 'orange' ? '🟠' : '🟢'} ${esc(info.text)}</div>` : ''}
      ${p.notes ? `<div class="item-notes">${esc(p.notes)}</div>` : ''}
    </button>`).join('');
  return `
    <p class="hint">Les documents à garder, avec leur date de fin de validité.</p>
    <button class="btn btn-primary btn-big" data-act="paper-add" data-car="${esc(car.id)}">＋ Ajouter un papier</button>
    <div class="list">${items || '<div class="empty">Aucun papier noté.<br>Carte grise, assurance, contrôle technique…</div>'}</div>`;
}

function renderNotes(car) {
  return `
    <p class="hint">Réglages, projets, pièces à commander… Enregistré tout seul.</p>
    <textarea id="notes-area" class="input" style="min-height:260px" data-car="${esc(car.id)}" placeholder="Ex. pression pneus 2,3 bar, commander plaquettes avant…">${esc(car.notes || '')}</textarea>
    <div class="saved" id="notes-saved"></div>`;
}

function renderInfos(car) {
  const rows = [
    ['Marque', car.marque], ['Modèle', car.modele], ['Année', car.annee], ['Carburant', FUEL_LABEL[car.carburant]],
    ['Immatriculation', car.immat], ['Kilométrage', car.km != null ? fmtKm(car.km) : ''],
    ['Date d\'achat', fmtDate(car.achatDate)], ['Prix d\'achat', car.achatPrix != null ? fmtEur(car.achatPrix) : '']
  ];
  return `
    <div class="card" style="margin-top:12px">
      <dl class="infos">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v ? esc(v) : '<span class="muted">—</span>'}</dd>`).join('')}</dl>
    </div>
    <div class="stack" style="margin-top:14px">
      <button class="btn btn-primary btn-big" data-act="car-edit" data-id="${esc(car.id)}">✏️ Modifier les infos</button>
      <button class="btn btn-danger-ghost btn-big" data-act="car-delete" data-id="${esc(car.id)}">🗑️ Supprimer cette voiture</button>
    </div>`;
}

// ---------- Statistiques ----------

function bars(rows, max) {
  return `<div class="bars">${rows.map(([label, v, sub]) => `
    <div class="bar-row" title="${esc(label)} : ${esc(fmtEur(v))}">
      <div class="bar-head"><span>${esc(label)}${sub ? ` <span class="small muted">${esc(sub)}</span>` : ''}</span><span>${fmtEur0(v)}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${max > 0 ? Math.max(1, (v / max) * 100) : 0}%"></div></div>
    </div>`).join('')}</div>`;
}

function renderStats(r) {
  const entries = all('entretien');
  const years = Array.from(new Set(entries.map(e => (e.date || '').slice(0, 4)).filter(Boolean))).sort().reverse();
  const year = years.includes(r.year) ? r.year : 'tout';
  const sel = year === 'tout' ? entries : entries.filter(e => (e.date || '').startsWith(year));
  const list = cars();
  const total = sum(sel);

  const perCar = list.map(c => [carName(c), sum(sel.filter(e => e.carId === c.id))]).sort((a, b) => b[1] - a[1]);
  const maxCar = Math.max(0, ...perCar.map(x => x[1]));
  const perCat = CATEGORIES.map(([id, label]) => [label, sum(sel.filter(e => (e.categorie || 'autre') === id))]).filter((x, i) => i < 4 || x[1] > 0);
  const maxCat = Math.max(0, ...perCat.map(x => x[1]));

  const yearChips = ['tout', ...years].map(y => `<a class="chip ${y === year ? 'on' : ''}" style="display:inline-flex;align-items:center;text-decoration:none" href="#/stats/${y}">${y === 'tout' ? 'Toutes les années' : y}</a>`).join('');

  const table = years.length ? `
    <h2 class="section-title">Par année</h2>
    <div class="card table-wrap"><table class="years">
      <thead><tr><th>Année</th>${list.map(c => `<th>${esc(c.modele || carName(c))}</th>`).join('')}<th>Total</th></tr></thead>
      <tbody>${years.map(y => {
        const ey = entries.filter(e => (e.date || '').startsWith(y));
        return `<tr><td>${y}</td>${list.map(c => `<td>${fmtEur0(sum(ey.filter(e => e.carId === c.id)))}</td>`).join('')}<td class="tot">${fmtEur0(sum(ey))}</td></tr>`;
      }).join('')}</tbody>
    </table></div>` : '';

  const top = perCar[0] && perCar[0][1] > 0 ? perCar[0] : null;
  return `
    <h1 class="page-title">Dépenses</h1>
    <div class="chips">${yearChips}</div>
    <div class="card" style="margin-top:14px">
      <div class="sum-label">${year === 'tout' ? 'Total dépensé, toutes voitures' : `Total dépensé en ${year}`}</div>
      <div class="hero-number">${fmtEur(total)}</div>
      <div class="small muted">Entretien, réparations, pneus et papiers notés dans les carnets (sans le prix d'achat).</div>
    </div>
    <h2 class="section-title">Quelle voiture coûte le plus ?</h2>
    <div class="card">${list.length ? bars(perCar, maxCar) : '<div class="empty">Aucune voiture</div>'}
      ${top ? `<div class="crown">💸 La plus chère : ${esc(top[0])} (${fmtEur0(top[1])})</div>` : ''}</div>
    <h2 class="section-title">Par type de dépense</h2>
    <div class="card">${maxCat > 0 ? bars(perCat, maxCat) : '<div class="empty">Rien de noté pour cette période.</div>'}</div>
    ${table}
  `;
}

// ---------- Réglages ----------

function renderSettings() {
  const theme = localStorage.getItem(LS_THEME) === 'light' ? 'light' : 'dark';
  return `
    <h1 class="page-title">Réglages</h1>
    <div class="card">
      <div class="label">Notre code familial</div>
      <div class="code-display">${esc(state.family)}</div>
      <p class="hint">Le même code sur le téléphone de Léa et celui d'Anthony = les mêmes voitures. <span id="sync"></span></p>
      <div class="stack">
        <button class="btn btn-secondary btn-big" data-act="code-copy">📋 Copier le code</button>
        <button class="btn btn-ghost btn-big" data-act="code-change">🔑 Changer de code</button>
      </div>
    </div>

    <h2 class="section-title">Affichage</h2>
    <div class="card">
      <div class="chips">
        <button class="chip ${theme === 'dark' ? 'on' : ''}" data-act="theme" data-v="dark">🌙 Sombre</button>
        <button class="chip ${theme === 'light' ? 'on' : ''}" data-act="theme" data-v="light">☀️ Plein soleil</button>
      </div>
    </div>

    <h2 class="section-title">Sauvegarde</h2>
    <div class="card">
      <p class="hint" style="margin-top:0">Pour changer de téléphone sans rien perdre : un fichier avec toutes les voitures, les carnets, les rappels, les papiers et les photos.</p>
      <div class="stack">
        <button class="btn btn-primary btn-big" data-act="export">💾 Enregistrer une sauvegarde</button>
        <label class="btn btn-secondary btn-big">📂 Remettre une sauvegarde<input type="file" accept="application/json,.json" id="import-file" hidden></label>
      </div>
    </div>

    <h2 class="section-title">Installer sur le téléphone</h2>
    <div class="card small">
      <p style="margin-top:0"><b>iPhone (Safari)</b> : bouton Partager <b>⬆️</b> puis « Sur l'écran d'accueil ».</p>
      <p style="margin-bottom:0"><b>Android (Chrome)</b> : menu <b>⋮</b> puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».</p>
    </div>
    <p class="center small muted" style="margin-top:20px">Mon Garage · aucune publicité, aucun traceur</p>
  `;
}

// ---------- Fenêtre du bas ----------

let sheetOnClose = null;
let closeWaiters = [];
function openSheet(html, onMount) {
  // Un nouveau conteneur à chaque fois : les écouteurs d'une fenêtre ne débordent pas sur la suivante.
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  $('#sheet-content').replaceChildren(wrap);
  $('#sheet').hidden = false;
  $('#sheet-backdrop').hidden = false;
  $('#sheet').scrollTop = 0;
  document.body.style.overflow = 'hidden';
  if (!history.state || !history.state.sheet) history.pushState({ sheet: true }, '');
  if (onMount) onMount(wrap);
}
function hideSheet() {
  $('#sheet').hidden = true;
  $('#sheet-backdrop').hidden = true;
  $('#sheet-content').innerHTML = '';
  document.body.style.overflow = '';
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  const w = closeWaiters; closeWaiters = [];
  w.forEach(f => f());
}
// Renvoie une promesse tenue quand la fenêtre est vraiment fermée.
function closeSheet() {
  return new Promise(resolve => {
    if ($('#sheet').hidden) { resolve(); return; }
    closeWaiters.push(resolve);
    if (history.state && history.state.sheet) history.back();   // le « retour » ferme la fenêtre
    else hideSheet();
  });
}
window.addEventListener('popstate', () => { if (!$('#sheet').hidden) hideSheet(); });
$('#sheet-backdrop').addEventListener('click', closeSheet);

function chips(name, options, selected, small) {
  return `<div class="chips ${small ? 'chips-small' : ''}" data-chips="${name}">${options.map(([v, l]) =>
    `<button type="button" class="chip ${v === selected ? 'on' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
function chipValue(root, name) {
  const on = $(`[data-chips="${name}"] .chip.on`, root);
  return on ? on.dataset.v : null;
}
// Les puces fonctionnent comme des boutons radio
document.addEventListener('click', e => {
  const chip = e.target.closest('[data-chips] .chip');
  if (!chip) return;
  const group = chip.parentElement;
  const wasOn = chip.classList.contains('on');
  $$('.chip', group).forEach(c => c.classList.remove('on'));
  if (!(wasOn && group.dataset.toggle)) chip.classList.add('on');
  group.dispatchEvent(new CustomEvent('chipchange', { bubbles: true }));
});

function confirmSheet({ title, html, yes, danger = true }) {
  return new Promise(resolve => {
    let answered = false;
    sheetOnClose = () => { if (!answered) resolve(false); };
    openSheet(`<h2>${title}</h2>${html}
      <div class="actions">
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-big" data-r="1">${yes}</button>
        <button class="btn btn-ghost btn-big" data-r="0">Annuler</button>
      </div>`, root => {
      $$('[data-r]', root).forEach(b => b.addEventListener('click', async () => {
        answered = true;
        await closeSheet();
        resolve(b.dataset.r === '1');
      }));
    });
  });
}

// ---------- Formulaires ----------

function kmSheet(carId) {
  const car = state.docs.get(carId);
  openSheet(`<h2>Kilométrage de la ${esc(carName(car))}</h2>
    <form id="f-km">
      <input id="km-input" class="input input-big" inputmode="numeric" pattern="[0-9 ]*" value="${intInput(car.km)}" placeholder="ex. 152000" autocomplete="off">
      <div class="actions"><button class="btn btn-primary btn-big" type="submit">Enregistrer</button></div>
    </form>`, root => {
    const input = $('#km-input', root);
    setTimeout(() => { input.focus(); input.select(); }, 50);
    $('#f-km', root).addEventListener('submit', e => {
      e.preventDefault();
      const km = parseInt0(input.value);
      if (km === null) { toast('Tapez le kilométrage'); return; }
      patch(carId, { km });
      closeSheet();
      toast('Kilométrage enregistré ✓');
    });
  });
}

// Photo : réduite sur le téléphone avant l'envoi (la base gratuite limite chaque fiche à 1 Mo).
async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const draw = (max, quality) => {
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      const k = Math.min(1, max / Math.max(w0, h0));
      const c = document.createElement('canvas');
      c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    };
    let data = draw(1000, 0.7);
    if (data.length > 250000) data = draw(800, 0.62);
    if (data.length > 250000) data = draw(640, 0.55);
    return data;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

async function setCarPhoto(carId, file) {
  toast('Préparation de la photo…');
  try {
    const data = await readPhoto(file);
    await save('photo-' + carId, { type: 'photo', carId, data });
    toast('Photo enregistrée ✓');
  } catch {
    toast('Impossible de lire cette photo');
  }
}

function carSheet(carId) {
  const car = carId ? state.docs.get(carId) : { carburant: 'essence' };
  let newPhoto = null;
  const photo = carId ? photoOf(carId) : null;
  openSheet(`<h2>${carId ? 'Modifier la voiture' : 'Nouvelle voiture'}</h2>
    <form id="f-car" autocomplete="off">
      <div class="row2">
        <div><label class="label" for="c-marque">Marque</label><input id="c-marque" class="input" value="${esc(car.marque || '')}" placeholder="ex. Toyota"></div>
        <div><label class="label" for="c-modele">Modèle</label><input id="c-modele" class="input" value="${esc(car.modele || '')}" placeholder="ex. Supra"></div>
      </div>
      <div class="row2">
        <div><label class="label" for="c-annee">Année <span class="opt">(facultatif)</span></label><input id="c-annee" class="input" inputmode="numeric" maxlength="4" value="${intInput(car.annee)}" placeholder="ex. 2005"></div>
        <div><label class="label" for="c-km">Kilométrage</label><input id="c-km" class="input" inputmode="numeric" value="${intInput(car.km)}" placeholder="ex. 152000"></div>
      </div>
      <label class="label">Carburant</label>
      ${chips('fuel', FUELS, car.carburant || 'essence')}
      <label class="label" for="c-immat">Immatriculation <span class="opt">(facultatif)</span></label>
      <input id="c-immat" class="input" value="${esc(car.immat || '')}" placeholder="ex. AB-123-CD" autocapitalize="characters">
      <div class="row2">
        <div><label class="label" for="c-adate">Date d'achat <span class="opt">(facult.)</span></label><input id="c-adate" type="date" class="input" value="${esc(car.achatDate || '')}"></div>
        <div><label class="label" for="c-aprix">Prix d'achat <span class="opt">(facult.)</span></label><input id="c-aprix" class="input" inputmode="decimal" value="${moneyInput(car.achatPrix)}" placeholder="€"></div>
      </div>
      <label class="label">Photo</label>
      <label class="photo-pick" id="c-photo-pick">
        ${photo ? `<img src="${esc(photo)}" alt="">` : '<span style="font-size:40px">📷</span><span>Ajouter une photo</span><span class="small muted">(appareil photo ou galerie)</span>'}
        <input type="file" accept="image/*" id="c-photo">
      </label>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">${carId ? 'Enregistrer' : 'Ajouter la voiture'}</button>
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, root => {
    $('[data-close]', root).addEventListener('click', closeSheet);
    root.addEventListener('change', async e => {
      if (e.target.id !== 'c-photo') return;
      const f = e.target.files[0];
      if (!f) return;
      toast('Préparation de la photo…');
      try {
        newPhoto = await readPhoto(f);
        $('#c-photo-pick', root).innerHTML = `<img src="${newPhoto}" alt=""><input type="file" accept="image/*" id="c-photo">`;
      } catch { toast('Impossible de lire cette photo'); }
    });
    $('#f-car', root).addEventListener('submit', async e => {
      e.preventDefault();
      const marque = $('#c-marque', root).value.trim();
      const modele = $('#c-modele', root).value.trim();
      if (!marque && !modele) { toast('Indiquez au moins la marque ou le modèle'); return; }
      const annee = parseInt0($('#c-annee', root).value);
      const data = {
        marque, modele,
        annee: annee && annee > 1900 && annee < 2100 ? annee : null,
        km: parseInt0($('#c-km', root).value),
        carburant: chipValue(root, 'fuel') || 'essence',
        immat: $('#c-immat', root).value.trim().toUpperCase(),
        achatDate: $('#c-adate', root).value || '',
        achatPrix: parseMoney($('#c-aprix', root).value)
      };
      const id = carId || newId('car');
      if (carId) patch(id, data);
      else {
        const maxOrdre = Math.max(0, ...cars().map(c => c.ordre || 0));
        save(id, { type: 'voiture', notes: '', ordre: maxOrdre + 1, createdAt: Date.now(), ...data });
      }
      if (newPhoto) save('photo-' + id, { type: 'photo', carId: id, data: newPhoto });
      await closeSheet();
      toast(carId ? 'Enregistré ✓' : 'Voiture ajoutée ✓');
      if (!carId) location.hash = `#/v/${encodeURIComponent(id)}`;
    });
  });
}

async function deleteCar(carId) {
  const car = state.docs.get(carId);
  const related = Array.from(state.docs.values()).filter(d => d.carId === carId);
  const nE = related.filter(d => d.type === 'entretien').length;
  const nR = related.filter(d => d.type === 'rappel').length;
  const nP = related.filter(d => d.type === 'papier').length;
  const ok = await confirmSheet({
    title: `Supprimer la ${esc(carName(car))} ?`,
    html: `<div class="danger-box"><b>Attention, c'est définitif</b>, sur les deux téléphones.<br>
      Ça supprime aussi tout son historique :<br>
      • ${plural(nE, 'entretien')} / dépense${nE > 1 ? 's' : ''}<br>• ${plural(nR, 'rappel')}<br>• ${plural(nP, 'papier')}<br>• sa photo et ses notes</div>
      <p class="hint">Conseil : faites d'abord une sauvegarde (Réglages).</p>`,
    yes: `Oui, supprimer la ${esc(car.modele || carName(car))}`
  });
  if (!ok) return;
  applyOps([['del', carId], ...related.map(d => ['del', d.id])]).catch(() => {});
  location.hash = '#/';
  toast('Voiture supprimée');
}

function entrySheet(carId, entryId, preset = {}) {
  const car = state.docs.get(carId);
  const e = entryId ? state.docs.get(entryId) : { date: todayStr(), km: car.km, categorie: 'entretien', ou: 'garage', ...preset };
  openSheet(`<h2>${entryId ? 'Modifier' : 'Noter un entretien'}</h2>
    <p class="hint">${esc(carName(car))}</p>
    <form id="f-entry" autocomplete="off">
      <label class="label" for="e-quoi">Ce qui a été fait</label>
      <input id="e-quoi" class="input" value="${esc(e.quoi || '')}" placeholder="ex. Vidange + filtre à huile">
      <div class="chips chips-small" style="margin-top:8px" id="e-sugg">${WORK_SUGGESTIONS.map(s => `<button type="button" class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <label class="label">Type</label>
      ${chips('cat', CATEGORIES, e.categorie || 'entretien')}
      <div class="row2">
        <div><label class="label" for="e-date">Date</label><input id="e-date" type="date" class="input" value="${esc(e.date || '')}"></div>
        <div><label class="label" for="e-km">Kilométrage</label><input id="e-km" class="input" inputmode="numeric" value="${intInput(e.km)}" placeholder="km"></div>
      </div>
      <label class="label" for="e-prix">Prix</label>
      <input id="e-prix" class="input" inputmode="decimal" value="${moneyInput(e.prix)}" placeholder="€ (laisser vide si gratuit)">
      <label class="label">Fait où ?</label>
      ${chips('ou', [['garage', '🏭 Au garage'], ['maison', '🏠 Fait maison']], e.ou || 'garage')}
      <div id="e-garage-wrap" ${e.ou === 'maison' ? 'hidden' : ''}>
        <label class="label" for="e-garage">Nom du garage <span class="opt">(facultatif)</span></label>
        <input id="e-garage" class="input" value="${esc(e.garage || '')}" placeholder="ex. Garage Dupont">
      </div>
      <label class="label" for="e-notes">Notes <span class="opt">(facultatif)</span></label>
      <textarea id="e-notes" class="input" placeholder="Marque d'huile, références des pièces…">${esc(e.notes || '')}</textarea>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">Enregistrer</button>
        ${entryId ? '<button class="btn btn-danger-ghost btn-big" type="button" data-del>🗑️ Supprimer cette ligne</button>' : ''}
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, root => {
    $('[data-close]', root).addEventListener('click', closeSheet);
    $('#e-sugg', root).addEventListener('click', ev => {
      const b = ev.target.closest('[data-s]');
      if (!b) return;
      const input = $('#e-quoi', root);
      const v = input.value.trim();
      input.value = v ? `${v} + ${b.dataset.s.toLowerCase()}` : b.dataset.s;
      if (b.dataset.s === 'Pneus') $('[data-chips="cat"] [data-v="pneus"]', root).click();
    });
    root.addEventListener('chipchange', () => { $('#e-garage-wrap', root).hidden = chipValue(root, 'ou') === 'maison'; });
    const del = $('[data-del]', root);
    if (del) del.addEventListener('click', async () => {
      const ok = await confirmSheet({ title: 'Supprimer cette ligne ?', html: `<p>« ${esc(e.quoi || 'Dépense')} » du ${esc(fmtDate(e.date))} sera effacé du carnet.</p>`, yes: 'Oui, supprimer' });
      if (ok) { applyOps([['del', entryId]]).catch(() => {}); toast('Supprimé'); }
    });
    $('#f-entry', root).addEventListener('submit', ev => {
      ev.preventDefault();
      const quoi = $('#e-quoi', root).value.trim();
      const prix = parseMoney($('#e-prix', root).value);
      if (!quoi && prix === null) { toast('Dites ce qui a été fait'); return; }
      const ou = chipValue(root, 'ou') || 'garage';
      const data = {
        quoi, prix,
        categorie: chipValue(root, 'cat') || 'entretien',
        date: $('#e-date', root).value || todayStr(),
        km: parseInt0($('#e-km', root).value),
        ou, garage: ou === 'garage' ? $('#e-garage', root).value.trim() : '',
        notes: $('#e-notes', root).value.trim()
      };
      if (entryId) patch(entryId, data);
      else save(newId('ent'), { type: 'entretien', carId, createdAt: Date.now(), ...data });
      bumpKm(carId, data.km);
      closeSheet();
      toast('Enregistré dans le carnet ✓');
    });
  });
}

function reminderSheet(carId, remId, kind) {
  const car = state.docs.get(carId);
  const r = remId ? state.docs.get(remId) : { kind };
  const k = REMINDERS[r.kind] || REMINDERS.autre;
  const sugg = remId ? r : {
    everyKm: k.km, everyMonths: k.months,
    dueKm: k.km && car.km != null ? car.km + k.km : null,
    dueDate: k.months ? addMonths(todayStr(), k.months) : ''
  };
  openSheet(`<h2>${k.icon} ${esc(remId ? 'Modifier le rappel' : k.label)}</h2>
    <p class="hint">${esc(carName(car))}${car.km != null ? ' · actuellement ' + fmtKm(car.km) : ''}</p>
    <form id="f-rem" autocomplete="off">
      ${r.kind === 'autre' ? `<label class="label" for="r-label">Nom du rappel</label><input id="r-label" class="input" value="${esc(r.label || '')}" placeholder="ex. Révision boîte">` : ''}
      <label class="label">Prochaine échéance <span class="opt">(une date, un kilométrage, ou les deux)</span></label>
      <div class="row2">
        <div><label class="label small" for="r-date">Date</label><input id="r-date" type="date" class="input" value="${esc(sugg.dueDate || '')}"></div>
        <div><label class="label small" for="r-km">À combien de km</label><input id="r-km" class="input" inputmode="numeric" value="${intInput(sugg.dueKm)}" placeholder="km"></div>
      </div>
      <label class="label">Ensuite, à refaire tous les… <span class="opt">(facultatif)</span></label>
      <div class="row2">
        <div><input id="r-every-km" class="input" inputmode="numeric" value="${intInput(sugg.everyKm)}" placeholder="km"></div>
        <div><input id="r-every-m" class="input" inputmode="numeric" value="${intInput(sugg.everyMonths)}" placeholder="mois"></div>
      </div>
      <p class="hint">Sert quand vous appuyez sur « C'est fait » : la prochaine échéance est calculée toute seule.</p>
      <label class="label" for="r-notes">Notes <span class="opt">(facultatif)</span></label>
      <input id="r-notes" class="input" value="${esc(r.notes || '')}" placeholder="ex. huile 5W40">
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">Enregistrer</button>
        ${remId ? '<button class="btn btn-danger-ghost btn-big" type="button" data-del>🗑️ Supprimer ce rappel</button>' : ''}
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, root => {
    $('[data-close]', root).addEventListener('click', closeSheet);
    const del = $('[data-del]', root);
    if (del) del.addEventListener('click', async () => {
      const ok = await confirmSheet({ title: 'Supprimer ce rappel ?', html: `<p>Le rappel « ${esc(itemLabel(r))} » sera effacé.</p>`, yes: 'Oui, supprimer' });
      if (ok) { applyOps([['del', remId]]).catch(() => {}); toast('Rappel supprimé'); }
    });
    $('#f-rem', root).addEventListener('submit', ev => {
      ev.preventDefault();
      const data = {
        dueDate: $('#r-date', root).value || '',
        dueKm: parseInt0($('#r-km', root).value),
        everyKm: parseInt0($('#r-every-km', root).value),
        everyMonths: parseInt0($('#r-every-m', root).value),
        notes: $('#r-notes', root).value.trim()
      };
      if (r.kind === 'autre') data.label = ($('#r-label', root).value.trim()) || 'Rappel';
      if (remId) patch(remId, data);
      else save(newId('rap'), { type: 'rappel', carId, kind: r.kind, createdAt: Date.now(), ...data });
      closeSheet();
      toast('Rappel enregistré ✓');
    });
  });
}

// « C'est fait » : on note l'entretien dans le carnet et on avance l'échéance.
function reminderDoneSheet(remId) {
  const r = state.docs.get(remId);
  const car = state.docs.get(r.carId);
  const k = REMINDERS[r.kind] || REMINDERS.autre;
  const date0 = todayStr();
  const km0 = car.km;
  const nextDate = r.everyMonths ? addMonths(date0, r.everyMonths) : '';
  const nextKm = r.everyKm && km0 != null ? km0 + r.everyKm : null;
  openSheet(`<h2>✓ ${esc(itemLabel(r))} faite</h2>
    <p class="hint">On l'ajoute au carnet de la ${esc(carName(car))} et on prépare le prochain rappel.</p>
    <form id="f-done" autocomplete="off">
      <div class="row2">
        <div><label class="label" for="d-date">Date</label><input id="d-date" type="date" class="input" value="${date0}"></div>
        <div><label class="label" for="d-km">Kilométrage</label><input id="d-km" class="input" inputmode="numeric" value="${intInput(km0)}" placeholder="km"></div>
      </div>
      <label class="label" for="d-prix">Prix <span class="opt">(facultatif)</span></label>
      <input id="d-prix" class="input" inputmode="decimal" placeholder="€">
      <label class="label">Fait où ?</label>
      ${chips('ou', [['garage', '🏭 Au garage'], ['maison', '🏠 Fait maison']], 'garage')}
      <h3 class="section-title" style="font-size:19px">Prochaine fois</h3>
      <div class="row2">
        <div><label class="label small" for="d-ndate">Date</label><input id="d-ndate" type="date" class="input" value="${nextDate}"></div>
        <div><label class="label small" for="d-nkm">À combien de km</label><input id="d-nkm" class="input" inputmode="numeric" value="${intInput(nextKm)}" placeholder="km"></div>
      </div>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">Enregistrer</button>
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, root => {
    $('[data-close]', root).addEventListener('click', closeSheet);
    // Si on change la date ou les km, on recalcule la prochaine échéance.
    $('#d-date', root).addEventListener('change', () => { if (r.everyMonths) $('#d-ndate', root).value = addMonths($('#d-date', root).value, r.everyMonths); });
    $('#d-km', root).addEventListener('input', () => {
      const v = parseInt0($('#d-km', root).value);
      if (r.everyKm && v != null) $('#d-nkm', root).value = v + r.everyKm;
    });
    $('#f-done', root).addEventListener('submit', async ev => {
      ev.preventDefault();
      const km = parseInt0($('#d-km', root).value);
      const date = $('#d-date', root).value || todayStr();
      const now = Date.now();
      const entry = {
        type: 'entretien', carId: car.id, createdAt: now, updatedAt: now,
        quoi: itemLabel(r), categorie: k.cat, date, km,
        prix: parseMoney($('#d-prix', root).value),
        ou: chipValue(root, 'ou') || 'garage', garage: '', notes: r.notes || ''
      };
      const rem = { ...r, dueDate: $('#d-ndate', root).value || '', dueKm: parseInt0($('#d-nkm', root).value), updatedAt: now };
      applyOps([['set', newId('ent'), entry], ['set', remId, rem]]).catch(() => {});
      bumpKm(car.id, km);
      closeSheet();
      toast('Bravo ! Noté dans le carnet ✓');
    });
  });
}

function paperSheet(carId, paperId) {
  const car = state.docs.get(carId);
  const p = paperId ? state.docs.get(paperId) : { kind: 'cartegrise', nom: 'Carte grise' };
  openSheet(`<h2>${paperId ? 'Modifier le papier' : 'Nouveau papier'}</h2>
    <p class="hint">${esc(carName(car))}</p>
    <form id="f-paper" autocomplete="off">
      <label class="label">Quel papier ?</label>
      ${chips('kind', PAPERS, p.kind || 'autre')}
      <label class="label" for="p-nom">Nom</label>
      <input id="p-nom" class="input" value="${esc(p.nom || '')}" placeholder="ex. Assurance MAAF">
      <label class="label" for="p-fin">Valable jusqu'au <span class="opt">(facultatif)</span></label>
      <input id="p-fin" type="date" class="input" value="${esc(p.fin || '')}">
      ${paperId ? '' : `<label class="label" for="p-prix">Prix payé <span class="opt">(facultatif, ajouté au carnet)</span></label>
      <input id="p-prix" class="input" inputmode="decimal" placeholder="€">`}
      <label class="label" for="p-notes">Notes <span class="opt">(numéro de contrat, où est rangé l'original…)</span></label>
      <textarea id="p-notes" class="input">${esc(p.notes || '')}</textarea>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">Enregistrer</button>
        ${paperId ? '<button class="btn btn-danger-ghost btn-big" type="button" data-del>🗑️ Supprimer ce papier</button>' : ''}
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, root => {
    $('[data-close]', root).addEventListener('click', closeSheet);
    const names = Object.fromEntries(PAPERS);
    root.addEventListener('chipchange', () => {
      const v = chipValue(root, 'kind');
      const input = $('#p-nom', root);
      if (v && v !== 'autre' && (!input.value || Object.values(names).includes(input.value))) input.value = names[v];
      if (v === 'autre' && Object.values(names).includes(input.value)) input.value = '';
    });
    const del = $('[data-del]', root);
    if (del) del.addEventListener('click', async () => {
      const ok = await confirmSheet({ title: 'Supprimer ce papier ?', html: `<p>« ${esc(p.nom)} » sera effacé de la liste.</p>`, yes: 'Oui, supprimer' });
      if (ok) { applyOps([['del', paperId]]).catch(() => {}); toast('Papier supprimé'); }
    });
    $('#f-paper', root).addEventListener('submit', ev => {
      ev.preventDefault();
      const kind = chipValue(root, 'kind') || 'autre';
      const nom = $('#p-nom', root).value.trim() || names[kind] || 'Papier';
      const data = { kind, nom, fin: $('#p-fin', root).value || '', notes: $('#p-notes', root).value.trim() };
      if (paperId) patch(paperId, data);
      else {
        const now = Date.now();
        const ops = [['set', newId('pap'), { type: 'papier', carId, createdAt: now, updatedAt: now, ...data }]];
        const prix = parseMoney($('#p-prix', root).value);
        if (prix !== null) ops.push(['set', newId('ent'), { type: 'entretien', carId, createdAt: now, updatedAt: now, quoi: nom, categorie: 'papiers', date: todayStr(), km: car.km ?? null, prix, ou: 'garage', garage: '', notes: '' }]);
        applyOps(ops).catch(() => {});
      }
      closeSheet();
      toast('Papier enregistré ✓');
    });
  });
}

// ---------- Sauvegarde (export / import JSON) ----------

async function exportData() {
  const docs = {};
  state.docs.forEach((d, id) => { const { id: _, ...rest } = d; docs[id] = rest; });
  const payload = { app: 'mon-garage', version: 1, exporte: new Date().toISOString(), docs };
  const text = JSON.stringify(payload, null, 1);
  const name = `mon-garage-${todayStr()}.json`;
  const file = new File([text], name, { type: 'application/json' });
  // iPhone : la feuille de partage permet « Enregistrer dans Fichiers ».
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde Mon Garage' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  toast('Sauvegarde enregistrée (dossier Téléchargements) ✓', 3500);
}

async function importData(file) {
  let payload;
  try { payload = JSON.parse(await file.text()); } catch { toast('Ce fichier n\'est pas une sauvegarde Mon Garage'); return; }
  if (!payload || payload.app !== 'mon-garage' || typeof payload.docs !== 'object') { toast('Ce fichier n\'est pas une sauvegarde Mon Garage'); return; }
  const docs = Object.entries(payload.docs).filter(([id, d]) => id && d && typeof d === 'object' && typeof d.type === 'string');
  const nCars = docs.filter(([, d]) => d.type === 'voiture').length;
  const nEnt = docs.filter(([, d]) => d.type === 'entretien').length;
  const when = payload.exporte ? dateFmt.format(new Date(payload.exporte)) : '?';
  const ok = await confirmSheet({
    title: 'Remettre cette sauvegarde ?',
    html: `<p>Sauvegarde du <b>${esc(when)}</b> : ${plural(nCars, 'voiture')}, ${plural(nEnt, 'ligne')} de carnet.</p>
      <div class="danger-box">Les données actuelles du garage seront <b>remplacées</b> par celles du fichier, sur les deux téléphones.</div>`,
    yes: 'Oui, remettre la sauvegarde'
  });
  if (!ok) return;
  const keep = new Set(docs.map(([id]) => id));
  keep.add('meta');
  const ops = [
    ...Array.from(state.docs.keys()).filter(id => !keep.has(id)).map(id => ['del', id]),
    ...docs.map(([id, d]) => ['set', id, d]),
    ['set', 'meta', { type: 'meta', seeded: true, createdAt: Date.now() }]
  ];
  toast('Restauration en cours…', 10000);
  try {
    await applyOps(ops);
    toast('Sauvegarde remise ✓');
    location.hash = '#/';
  } catch { toast('La restauration a échoué'); }
}

// ---------- Actions (clics) ----------

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'car-add': carSheet(null); break;
    case 'car-edit': carSheet(id); break;
    case 'car-delete': deleteCar(id); break;
    case 'km': kmSheet(id); break;
    case 'entry-add': entrySheet(el.dataset.car); break;
    case 'entry-edit': { const en = state.docs.get(id); if (en) entrySheet(en.carId, id); break; }
    case 'rem-add': reminderSheet(el.dataset.car, null, el.dataset.kind); break;
    case 'rem-edit': { const r = state.docs.get(id); if (r) reminderSheet(r.carId, id); break; }
    case 'rem-done': reminderDoneSheet(id); break;
    case 'paper-add': paperSheet(el.dataset.car); break;
    case 'paper-edit': { const p = state.docs.get(id); if (p) paperSheet(p.carId, id); break; }
    case 'export': exportData(); break;
    case 'theme':
      localStorage.setItem(LS_THEME, el.dataset.v);
      document.documentElement.dataset.theme = el.dataset.v;
      render();
      break;
    case 'code-copy':
      try { await navigator.clipboard.writeText(state.family); toast('Code copié ✓'); }
      catch { toast('Code : ' + state.family, 5000); }
      break;
    case 'code-change': {
      const ok = await confirmSheet({
        title: 'Changer de code familial ?',
        html: `<p>Rien n'est effacé : les voitures restent rangées sous le code <b>${esc(state.family)}</b>. Notez-le pour pouvoir revenir !</p>`,
        yes: 'Oui, changer de code', danger: false
      });
      if (ok) {
        localStorage.removeItem(LS_FAMILY);
        const url = new URL(location.href);
        url.searchParams.delete('famille');
        url.hash = '';
        location.replace(url);
      }
      break;
    }
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.photo && t.files[0]) setCarPhoto(t.dataset.photo, t.files[0]);
  if (t.id === 'import-file' && t.files[0]) { importData(t.files[0]); t.value = ''; }
});

// Notes : enregistrement automatique pendant la frappe.
let notesTimer = null;
function saveNotes(area) {
  clearTimeout(notesTimer);
  const car = state.docs.get(area.dataset.car);
  if (car && (car.notes || '') !== area.value) {
    patch(car.id, { notes: area.value });
    const s = $('#notes-saved');
    if (s) s.textContent = 'Enregistré ✓';
  }
}
document.addEventListener('input', e => {
  if (e.target.id !== 'notes-area') return;
  const s = $('#notes-saved');
  if (s) s.textContent = '';
  clearTimeout(notesTimer);
  notesTimer = setTimeout(() => saveNotes(e.target), 800);
});
document.addEventListener('focusout', e => {
  if (e.target.id !== 'notes-area') return;
  saveNotes(e.target);
  if (state.pendingRender) setTimeout(render, 0);
});

// ---------- Démarrage ----------

function showJoin() {
  $('#screen-main').hidden = true;
  $('#screen-join').hidden = false;
  const fromCourses = normalizeCode(localStorage.getItem('courses.famille'));
  if (fromCourses.length >= 6) {
    $('#join-suggest').innerHTML = `<div class="card" style="text-align:left;margin-top:18px">
      <p style="margin-top:0">Code trouvé sur ce téléphone (liste de courses) :</p>
      <div class="code-display">${esc(fromCourses)}</div>
      <button class="btn btn-primary btn-big" id="btn-use-courses">Utiliser ce code</button></div>`;
    $('#btn-use-courses').addEventListener('click', () => startGarage(fromCourses));
  }
}

$('#form-join').addEventListener('submit', e => {
  e.preventDefault();
  const code = normalizeCode($('#join-code').value);
  if (code.length < 6) {
    $('#join-error').textContent = 'Le code doit faire au moins 6 caractères (ex. FRAISE-7K3P).';
    $('#join-error').hidden = false;
    return;
  }
  startGarage(code);
});
$('#btn-create').addEventListener('click', async () => {
  const code = generateCode();
  const ok = await confirmSheet({
    title: 'Créer un nouveau code ?',
    html: `<p>Votre code sera :</p><div class="code-display">${esc(code)}</div>
      <p class="hint">Si vous avez déjà un code pour la liste de courses, utilisez plutôt celui-là : vous partagerez tout avec le même code.</p>`,
    yes: 'Créer ce code', danger: false
  });
  if (ok) startGarage(code);
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

(function init() {
  // Le code peut venir du lien (?famille=CODE) ou de la mémoire du téléphone.
  const fromLink = normalizeCode(params.get('famille'));
  const stored = normalizeCode(localStorage.getItem(LS_FAMILY));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let code = null;
  if (fromLink.length >= 6 && stored.length >= 6) code = standalone ? stored : fromLink;
  else if (fromLink.length >= 6) code = fromLink;
  else if (stored.length >= 6) code = stored;
  if (code) startGarage(code);
  else showJoin();
})();
