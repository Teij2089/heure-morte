// Bébé au quotidien — bibis, couches, sommeil, santé et rendez-vous, partagés entre deux téléphones (PWA).
// Pas de framework : HTML + CSS + JavaScript, synchronisation via Firebase Firestore
// (même projet et même code familial que « Nos courses » et « Mon Garage »).
//
// Toutes les données sont dans UNE collection : familles/<CODE>/bebe
// Chaque document a un champ « type » ; les heures sont en millisecondes (Date.now()).
// Les enregistrements ont aussi « enfant » (identifiant ou prénom) et « source » (Anthony, Léa ou Aurum).
//   enfant      → prenom, genre ('fille'|'garcon'|''), couleur, photo (data URL), ordre,
//                 suivi { bibi, couche, sommeil, sante }, intervalleH, laitDefaut
//   bibi        → at, ml, reste, lait ('infantile'|'maternel'|''), qui, notes
//   couche      → at, kind ('caca'|'pipi'|'les2'), couleur, consistance, notes
//   sommeil     → debut, fin (null = dort encore), kind ('sieste'|'nuit'), notes
//   temperature → at, valeur (°C), notes
//   medicament  → at, nom, dose, notes
//   mesure      → at, poids (kg), taille (cm), notes
//   rdv         → at, kind ('pediatre'|'vaccin'|'autre'), titre, lieu, rappelH, notes, compteRendu, fait
//   stock       → (id « stock ») couches, lait, seuilCouches, seuilLait
//   etat        → (id « etat-<enfant> ») résumé tenu à jour pour Aurum : prochain bibi, dort, etc.
//   meta        → seeded

import { firebaseConfig } from './firebase-config.js';

const LS_FAMILY = 'bebe.famille';
const LS_ME = 'bebe.moi';
const LS_KID = 'bebe.enfant';
const LS_NUIT = 'bebe.nuit';
const COURSES_URL = 'https://teij2089.github.io/heure-morte/courses/';

const ML_QUICK = [60, 90, 120, 150, 180, 210];
const COLORS = ['#e07a5f', '#3d7fd6', '#7b5fc7', '#2f9467', '#c2457a', '#c99a06'];
const SOURCES = ['Anthony', 'Léa', 'Aurum'];
const TRACK = [['bibi', '🍼 Bibis'], ['couche', '💩 Couches'], ['sommeil', '😴 Sommeil'], ['sante', '🩺 Santé']];
const COUCHE_KIND = [['caca', '💩 Caca'], ['pipi', '💧 Pipi'], ['les2', '💩💧 Les deux']];
const COUCHE_COLOR = [['jaune', 'Jaune'], ['vert', 'Vert'], ['marron', 'Marron']];
const COUCHE_TEXTURE = [['liquide', 'Liquide'], ['mou', 'Mou'], ['dur', 'Dur']];
const RDV_KIND = [['pediatre', '👩‍⚕️ Pédiatre'], ['vaccin', '💉 Vaccin'], ['autre', '📅 Autre']];
const MED_SUGGEST = ['Vitamine D', 'Paracétamol', 'Sérum physiologique', 'Vitamine K'];

const state = {
  family: null,
  backend: null,
  docs: new Map(),   // id → document
  status: 'loading',
  ready: false,
  fromServer: false,
  error: null,
  journalDays: 7
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const dateShortFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const pad = n => String(n).padStart(2, '0');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

// Heure lue de façon tolérante : nombre (ms), texte ISO, ou horodatage Firestore (écrit par Aurum).
function ms(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? (v < 1e11 ? v * 1000 : v) : null;
  if (typeof v === 'string') {
    if (/^\d+$/.test(v)) return ms(Number(v));
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.seconds === 'number') return v.seconds * 1000;
  return null;
}
function num(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}
function fmtTime(t) { const d = new Date(t); return `${d.getHours()} h ${pad(d.getMinutes())}`; }
function fmtDur(m) {
  m = Math.max(0, Math.round(m / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${pad(r)}` : `${h} h`;
}
function ago(t) {
  const d = Date.now() - t;
  if (d < 60000) return 'à l\'instant';
  if (d < 0) return 'dans ' + fmtDur(-d);
  return 'il y a ' + fmtDur(d);
}
function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
function dayLabel(t) {
  const s = startOfDay(t), today = startOfDay(Date.now());
  if (s === today) return 'Aujourd\'hui';
  if (s === today - DAY) return 'Hier';
  const l = dayFmt.format(new Date(t));
  return l.charAt(0).toUpperCase() + l.slice(1);
}
function shortDay(t) {
  const s = startOfDay(t), today = startOfDay(Date.now());
  if (s === today) return 'Aujourd\'hui';
  if (s === today - DAY) return 'Hier';
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(t));
}
function whenLabel(t) {
  const s = startOfDay(t), today = startOfDay(Date.now());
  if (s === today) return fmtTime(t);
  if (s === today - DAY) return 'hier ' + fmtTime(t);
  if (s === today + DAY) return 'demain ' + fmtTime(t);
  return dateShortFmt.format(new Date(t)) + ' ' + fmtTime(t);
}
function toLocalInput(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v) { const t = v ? new Date(v).getTime() : NaN; return Number.isFinite(t) ? t : null; }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

function normalizeCode(c) {
  return String(c || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');
}
function generateCode() {
  const words = ['BIBERON', 'DOUDOU', 'TETINE', 'CALIN', 'BERCEAU', 'HOCHET', 'LANGE', 'NOUNOURS'];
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
function toast(msg, ms_ = 2600, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" id="toast-undo">Annuler</button>' : ''}`;
  t.hidden = false;
  if (undo) $('#toast-undo').addEventListener('click', () => { t.hidden = true; undo(); });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? Math.max(ms_, 5000) : ms_);
}

// ---------- Qui utilise ce téléphone ----------

function me() {
  const v = localStorage.getItem(LS_ME);
  return v === 'Anthony' || v === 'Léa' ? v : null;
}
function guessMe() { return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'Léa' : 'Anthony'; }
function cleanSource(s) {
  const n = norm(s);
  if (n === 'anthony') return 'Anthony';
  if (n === 'lea') return 'Léa';
  if (n === 'aurum') return 'Aurum';
  return null;
}

// ---------- Enfants ----------

function kids() {
  return Array.from(state.docs.values()).filter(d => d.type === 'enfant')
    .sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0) || (ms(a.createdAt) || 0) - (ms(b.createdAt) || 0));
}
function currentKid() {
  const list = kids();
  if (!list.length) return null;
  const id = localStorage.getItem(LS_KID);
  return list.find(k => k.id === id) || list[0];
}
// L'enregistrement peut nommer l'enfant par son identifiant ou par son prénom (pratique pour Aurum).
function kidIdOf(d) {
  const list = kids();
  if (!list.length) return null;
  const v = d.enfant;
  if (v) {
    const byId = list.find(k => k.id === v);
    if (byId) return byId.id;
    const byName = list.find(k => norm(k.prenom) === norm(v));
    if (byName) return byName.id;
  }
  return list[0].id;
}
const tracks = (kid, what) => !kid || !kid.suivi || kid.suivi[what] !== false;
const kidName = kid => (kid && kid.prenom) || 'Bébé';
const isGirl = kid => kid && kid.genre === 'fille';
const eAccord = kid => (kid && kid.genre === 'fille' ? 'e' : kid && kid.genre === 'garcon' ? '' : '(e)');
const intervalOf = kid => { const v = num(kid && kid.intervalleH); return v && v > 0 ? v : 3; };
function initial(kid) { return esc((kidName(kid).trim()[0] || '?').toUpperCase()); }
function avatar(kid, size) {
  const st = `--kid:${esc(kid.couleur || COLORS[0])};${kid.photo ? `background-image:url('${esc(kid.photo)}');` : ''}${size ? `width:${size}px;height:${size}px;` : ''}`;
  return `<span class="avatar" style="${st}">${kid.photo ? '' : initial(kid)}</span>`;
}

// ---------- Lecture des enregistrements ----------

const timeOf = d => d.type === 'sommeil' ? ms(d.debut) : ms(d.at);
function records(kidId, types) {
  const set = types ? new Set([].concat(types)) : null;
  return Array.from(state.docs.values())
    .filter(d => (!set || set.has(d.type)) && !['enfant', 'stock', 'etat', 'meta'].includes(d.type) && timeOf(d) != null && kidIdOf(d) === kidId)
    .sort((a, b) => timeOf(b) - timeOf(a));
}
const isCaca = d => d.type === 'couche' && (d.kind === 'caca' || d.kind === 'les2' || !d.kind);
const isPipi = d => d.type === 'couche' && (d.kind === 'pipi' || d.kind === 'les2');
function lastBibi(kidId) { return records(kidId, 'bibi').find(d => ms(d.at) <= Date.now() + 60000) || null; }
function lastCaca(kidId) { return records(kidId, 'couche').find(d => isCaca(d) && ms(d.at) <= Date.now() + 60000) || null; }
function openSleep(kidId) { return records(kidId, 'sommeil').find(d => ms(d.fin) == null) || null; }

// Durée de sommeil comprise dans [a, b[ (les nuits à cheval sur minuit sont coupées).
function sleepIn(kidId, a, b) {
  let total = 0;
  records(kidId, 'sommeil').forEach(s => {
    const d = ms(s.debut), f = ms(s.fin) ?? Date.now();
    if (d == null || f <= d) return;
    total += Math.max(0, Math.min(f, b) - Math.max(d, a));
  });
  return total;
}
function daySummary(kidId, dayStart) {
  const end = dayStart + DAY;
  const inDay = d => { const t = ms(d.at); return t >= dayStart && t < end; };
  const bibis = records(kidId, 'bibi').filter(inDay);
  const couches = records(kidId, 'couche').filter(inDay);
  return {
    bibis: bibis.length,
    ml: bibis.reduce((s, b) => s + Math.max(0, (num(b.ml) || 0) - (num(b.reste) || 0)), 0),
    cacas: couches.filter(isCaca).length,
    pipis: couches.filter(isPipi).length,
    sommeil: sleepIn(kidId, dayStart, Math.min(end, Date.now()))
  };
}

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

const params = new URLSearchParams(location.search);
const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) && params.get('local') !== '1';

async function createFirebaseBackend(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig, 'bebe');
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

  const col = fb.collection(db, 'familles', code, 'bebe');
  const articles = fb.collection(db, 'familles', code, 'articles');
  const fail = err => h.onError(err);
  const strip = ({ id, ...rest }) => rest;
  const unsub = fb.onSnapshot(col, { includeMetadataChanges: true }, snap => {
    const docs = new Map();
    snap.forEach(d => docs.set(d.id, { id: d.id, ...d.data() }));
    h.onDocs(docs, !snap.metadata.fromCache);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, fail);

  async function commit(ops) {
    for (let i = 0; i < ops.length; i += 400) {
      const b = fb.writeBatch(db);
      ops.slice(i, i + 400).forEach(([kind, id, data]) => {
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
    inc: (id, field, n) => fb.setDoc(fb.doc(col, id), { type: 'stock', [field]: fb.increment(n), updatedAt: Date.now() }, { merge: true }).catch(fail),
    remove: id => fb.deleteDoc(fb.doc(col, id)).catch(fail),
    apply: ops => commit(ops.map(([k, id, d]) => [k, id, d && strip(d)])).catch(err => { fail(err); throw err; }),
    // Liste de courses partagée : lit une fois les articles, puis ajoute s'il n'y est pas déjà.
    shoppingHas: () => new Promise(resolve => {
      let done = false;
      const u = fb.onSnapshot(articles, snap => {
        if (done) return;
        done = true;
        const names = [];
        snap.forEach(d => { const a = d.data(); if (!a.checked) names.push(norm(a.name)); });
        setTimeout(() => u(), 0);
        resolve(names);
      }, () => { if (!done) { done = true; resolve([]); } });
    }),
    shoppingAdd: (id, item) => fb.setDoc(fb.doc(articles, id), item).catch(fail),
    close: () => unsub()
  };
}

function createLocalBackend(code, h) {
  const key = 'bebe.local.' + code;
  const shopKey = 'bebe.local.courses.' + code;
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
  const shop = () => { try { return JSON.parse(localStorage.getItem(shopKey)) || {}; } catch { return {}; } };
  return {
    kind: 'local',
    set: async (id, d) => { data[id] = strip({ ...d, updatedAt: Date.now() }); save(); },
    update: async (id, patch) => { if (data[id]) { Object.assign(data[id], patch, { updatedAt: Date.now() }); save(); } },
    inc: async (id, field, n) => { data[id] = data[id] || { type: 'stock' }; data[id][field] = (num(data[id][field]) || 0) + n; save(); },
    remove: async id => { delete data[id]; save(); },
    apply: async ops => { ops.forEach(([k, id, d]) => { if (k === 'set') data[id] = strip(d); else delete data[id]; }); save(); },
    shoppingHas: async () => Object.values(shop()).filter(a => !a.checked).map(a => norm(a.name)),
    shoppingAdd: async (id, item) => { const s = shop(); s[id] = item; localStorage.setItem(shopKey, JSON.stringify(s)); },
    close: () => window.removeEventListener('storage', onStorage)
  };
}

// Premier lancement d'une famille : un enfant « Bébé » qui suit tout.
let seeding = false;
async function seedIfNeeded(fromServer) {
  if (!fromServer || seeding || state.docs.has('meta')) return;
  seeding = true;
  const now = Date.now();
  const ops = [];
  if (!kids().length) {
    ops.push(['set', 'enfant-bebe', {
      type: 'enfant', prenom: 'Bébé', genre: '', couleur: COLORS[0], photo: '', ordre: 1,
      suivi: { bibi: true, couche: true, sommeil: true, sante: true }, intervalleH: 3, laitDefaut: '',
      createdAt: now, updatedAt: now
    }]);
  }
  if (!state.docs.has('stock')) ops.push(['set', 'stock', { type: 'stock', couches: null, lait: null, seuilCouches: 15, seuilLait: 1, createdAt: now, updatedAt: now }]);
  ops.push(['set', 'meta', { type: 'meta', seeded: true, createdAt: now }]);
  try { await state.backend.apply(ops); } catch { seeding = false; }
}

// Résumé « etat-<enfant> » tenu à jour pour Aurum (prochain bibi, dort ou pas).
// On n'écrit que si quelque chose a changé, pour ne pas faire de va-et-vient entre les deux téléphones.
let etatTimer = null;
function scheduleEtat() {
  clearTimeout(etatTimer);
  etatTimer = setTimeout(writeEtat, 1500);
}
function writeEtat() {
  if (!state.backend || !state.fromServer) return;
  kids().forEach(kid => {
    const lb = lastBibi(kid.id), lc = lastCaca(kid.id), sl = openSleep(kid.id);
    const iv = intervalOf(kid);
    const etat = {
      type: 'etat', enfant: kid.id, prenom: kidName(kid), intervalleH: iv,
      dernierBibiAt: lb ? ms(lb.at) : null,
      dernierBibiMl: lb ? (num(lb.ml) ?? null) : null,
      prochainBibiAt: lb ? ms(lb.at) + iv * HOUR : null,
      dernierCacaAt: lc ? ms(lc.at) : null,
      dort: !!sl,
      dortDepuis: sl ? ms(sl.debut) : null
    };
    const old = state.docs.get('etat-' + kid.id);
    const same = old && Object.keys(etat).every(k => (old[k] ?? null) === (etat[k] ?? null));
    if (!same) state.backend.set('etat-' + kid.id, { ...etat, maj: new Date().toISOString() });
  });
  // Ménage : résumé d'un enfant supprimé.
  Array.from(state.docs.values()).filter(d => d.type === 'etat' && !kids().some(k => 'etat-' + k.id === d.id))
    .forEach(d => state.backend.remove(d.id));
}

function friendlyError(err) {
  const code = (err && (err.code || err.message)) || '';
  if (/permission-denied|insufficient permissions/i.test(code)) {
    return 'Le partage n\'est pas encore activé : il faut publier les nouvelles règles Firebase (fichier bebe/firestore.rules). Les ajouts ne sont pas enregistrés pour l\'instant.';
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

async function startApp(code) {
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
      // Le tout premier envoi peut arriver avant que la connexion soit prête : on le rejoue.
      if (!state.backend) { setTimeout(() => handlers.onDocs(docs, fromServer), 30); return; }
      state.docs = docs;
      state.ready = true;
      if (fromServer) state.fromServer = true;
      if (state.error && fromServer) { state.error = null; showBanner(null); }
      seedIfNeeded(fromServer);
      if (kids().length) takeQuickAdd();
      scheduleEtat();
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
  } else {
    try {
      state.backend = await createFirebaseBackend(code, handlers);
    } catch (err) {
      handlers.onError(err);
      if (/network/.test(err.code || '')) window.addEventListener('online', () => location.reload(), { once: true });
    }
  }
  if (!me()) askWhoAmI();
}

function updateSync() {
  const el = $('#sync');
  if (!el) return;
  const map = { ok: ['ok', 'Partagé ✓'], pending: ['pending', 'Envoi…'], offline: ['offline', 'Hors ligne (envoi au retour du réseau)'], demo: ['offline', 'Mode test'], loading: ['offline', 'Connexion…'] };
  const [cls, txt] = map[state.status] || map.loading;
  el.innerHTML = `<span class="sync-dot ${cls}"></span>${txt}`;
}

// Écritures : on n'attend pas le réseau (hors ligne, Firestore garde et envoie plus tard).
function saveDoc(id, data) { if (!state.backend) { toast('Connexion en cours, réessayez dans un instant'); return false; } state.backend.set(id, data); return true; }
function patchDoc(id, p) { if (state.backend) state.backend.update(id, p); }
function removeDoc(id) { if (state.backend) state.backend.remove(id); }
function applyOps(ops) {
  if (!state.backend) return Promise.reject(new Error('pas encore connecté'));
  return Promise.race([state.backend.apply(ops), new Promise(r => setTimeout(r, 3000))]);
}
function newRecord(type, kid, fields) {
  const now = Date.now();
  return { type, enfant: kid.id, source: me() || guessMe(), createdAt: now, ...fields };
}

// ---------- Vue nuit ----------

function nuitMode() { return localStorage.getItem(LS_NUIT) || 'auto'; }
function applyNuit() {
  const m = nuitMode(), h = new Date().getHours();
  const on = m === 'on' || (m === 'auto' && (h >= 21 || h < 7));
  document.documentElement.dataset.nuit = on ? '1' : '0';
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = on ? '#050403' : '#fdf6f0';
  const b = $('#btn-nuit');
  if (b) b.textContent = on ? '☀️' : '🌙';
}

// ---------- Routage ----------

function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/');
  if (parts[0] === 'journal') return { name: 'journal' };
  if (parts[0] === 'sante') return { name: 'sante' };
  if (parts[0] === 'stats') return { name: 'stats' };
  if (parts[0] === 'resume') return { name: 'resume', days: Math.min(31, Math.max(1, parseInt(parts[1], 10) || 7)) };
  if (parts[0] === 'reglages') return { name: 'reglages' };
  return { name: 'home' };
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

function render() {
  if (!state.family) return;
  applyNuit();
  const r = route();
  $$('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === r.name || (r.name === 'resume' && a.dataset.tab === 'stats')));
  renderKids();
  const view = $('#view');
  const kid = currentKid();
  if (!state.ready || !kid) {
    view.innerHTML = r.name === 'reglages' && state.ready ? renderSettings() : `<div class="empty"><div class="e">🍼</div><p>Chargement…</p><p class="sync" id="sync"></p></div>`;
    updateSync();
    return;
  }
  // Ne pas effacer un champ en cours de saisie dans la page (rare : la saisie se fait dans les fenêtres du bas).
  if (r.name === 'home') view.innerHTML = renderHome(kid);
  else if (r.name === 'journal') view.innerHTML = renderJournal(kid);
  else if (r.name === 'sante') view.innerHTML = renderSante(kid);
  else if (r.name === 'stats') view.innerHTML = renderStats(kid);
  else if (r.name === 'resume') view.innerHTML = renderResume(kid, r.days);
  else view.innerHTML = renderSettings();
  updateSync();
}

function renderKids() {
  const list = kids();
  const cur = currentKid();
  $('#kids').innerHTML = list.map(k =>
    `<button type="button" class="kid ${cur && k.id === cur.id ? 'on' : ''}" style="--kid:${esc(k.couleur || COLORS[0])}" data-act="kid-pick" data-id="${esc(k.id)}">${avatar(k)}${esc(kidName(k))}</button>`
  ).join('') + (state.ready ? `<button type="button" class="kid kid-add" data-act="kid-add" aria-label="Ajouter un enfant">＋</button>` : '');
}

// ---------- Accueil ----------

function homeAlerts(kid) {
  const out = [];
  const lb = lastBibi(kid.id);
  const iv = intervalOf(kid);
  const sl = openSleep(kid.id);
  if (tracks(kid, 'bibi') && lb && Date.now() - ms(lb.at) > iv * HOUR) {
    out.push(`<div class="alert"><span class="alert-icon">🍼</span><span>Dernier bibi il y a ${fmtDur(Date.now() - ms(lb.at))}${sl ? ` — ${esc(kidName(kid))} dort` : ''}</span></div>`);
  }
  if (tracks(kid, 'sante')) {
    const now = Date.now();
    records(kid.id, 'rdv').filter(r => !r.fait).forEach(r => {
      const t = ms(r.at);
      const before = (num(r.rappelH) ?? 24) * HOUR;
      if (!before) return;
      if (t > now && t - now <= Math.max(before, 0) || (t <= now && now - t < 3 * HOUR)) {
        out.push(`<div class="alert rdv"><span class="alert-icon">${r.kind === 'vaccin' ? '💉' : '👩‍⚕️'}</span><span>${esc(r.titre || rdvLabel(r))} : ${esc(whenLabel(t))}</span><button class="btn btn-small btn-ghost" data-act="rdv-edit" data-id="${esc(r.id)}">Voir</button></div>`);
      }
    });
  }
  const st = state.docs.get('stock');
  if (st) {
    const low = stockLow(st);
    if (low.length) out.push(`<div class="alert soft"><span class="alert-icon">🛒</span><span>Bientôt plus de ${low.map(l => l.label.toLowerCase()).join(' ni de ')}</span><button class="btn btn-small btn-primary" data-act="shop-add">Liste de courses</button></div>`);
  }
  return out.join('');
}

function renderHome(kid) {
  const name = esc(kidName(kid));
  const tb = tracks(kid, 'bibi'), tc = tracks(kid, 'couche'), ts = tracks(kid, 'sommeil');
  const lb = tb ? lastBibi(kid.id) : null;
  const lc = tc ? lastCaca(kid.id) : null;
  const iv = intervalOf(kid);
  const late = lb && Date.now() - ms(lb.at) > iv * HOUR;
  const sl = ts ? openSleep(kid.id) : null;

  let lasts = '';
  if (tb || tc) {
    lasts = `<div class="last-grid ${tb && tc ? '' : 'single'}">
      ${tb ? `<button class="last ${late ? 'late' : ''}" data-act="${lb ? 'edit' : 'bibi-add'}" data-id="${lb ? esc(lb.id) : ''}">
        <span class="k">🍼 Dernier bibi</span>
        ${lb ? `<span class="big">${fmtTime(ms(lb.at))}</span><span class="ago">${ago(ms(lb.at))}</span><span class="sub">${num(lb.ml) != null ? nf.format(num(lb.ml)) + ' ml' : ''}${lb.qui ? ' · ' + esc(lb.qui) : ''}</span>`
          : `<span class="big">—</span><span class="sub">Pas encore noté</span>`}
      </button>` : ''}
      ${tc ? `<button class="last caca" data-act="${lc ? 'edit' : 'couche-add'}" data-id="${lc ? esc(lc.id) : ''}">
        <span class="k">💩 Dernier caca</span>
        ${lc ? `<span class="big">${fmtTime(ms(lc.at))}</span><span class="ago">${ago(ms(lc.at))}</span><span class="sub">${[lc.couleur, lc.consistance].filter(Boolean).map(esc).join(', ')}</span>`
          : `<span class="big">—</span><span class="sub">Pas encore noté</span>`}
      </button>` : ''}
    </div>`;
  }

  const next = tb && lb ? `<div class="next-bibi">Prochain bibi vers ${fmtTime(ms(lb.at) + iv * HOUR)}</div>` : '';

  const btns = [];
  if (tb) btns.push(`<button class="add-btn bibi ${tc ? '' : 'single'}" data-act="bibi-add"><span class="ic">🍼</span>+ Bibi</button>`);
  if (tc) btns.push(`<button class="add-btn caca ${tb ? '' : 'single'}" data-act="couche-add"><span class="ic">💩</span>+ Caca</button>`);
  if (ts) btns.push(sl
    ? `<button class="add-btn dodo sleeping" data-act="sleep-toggle"><span class="ic">☀️</span><span class="dodo-txt"><span>Réveillé${eAccord(kid)} !</span><small>${name} dort depuis ${fmtDur(Date.now() - ms(sl.debut))}</small></span></button>`
    : `<button class="add-btn dodo" data-act="sleep-toggle"><span class="ic">😴</span>${name} dort</button>`);

  const s = daySummary(kid.id, startOfDay(Date.now()));
  const tiles = [];
  if (tb) tiles.push([s.bibis, s.bibis > 1 ? 'bibis' : 'bibi'], [nf.format(s.ml), 'ml bus']);
  if (tc) tiles.push([s.cacas, s.cacas > 1 ? 'cacas' : 'caca'], [s.pipis, s.pipis > 1 ? 'pipis' : 'pipi']);
  if (ts) tiles.push([fmtDur(s.sommeil), 'sommeil']);

  return `${homeAlerts(kid)}
    ${lasts}${next}
    <div class="add-grid">${btns.join('')}</div>
    ${tc ? `<div class="row" style="margin-bottom:12px"><button class="btn btn-small" data-act="couche-add" data-kind="pipi">💧 Pipi seul</button>${tracks(kid, 'sante') ? '<button class="btn btn-small" data-act="sante-quick">🩺 Santé</button>' : ''}</div>`
      : tracks(kid, 'sante') ? '<div class="row" style="margin-bottom:12px"><button class="btn btn-small" data-act="sante-quick">🩺 Santé</button></div>' : ''}
    ${tiles.length ? `<div class="card"><div class="card-title">Aujourd'hui</div>
      <div class="today">${tiles.map(([n, l]) => `<div class="t"><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`).join('')}</div></div>` : ''}
    ${renderStockCard()}
    <p class="center"><span class="sync" id="sync"></span></p>`;
}

// ---------- Stock ----------

function stockItems(st) {
  return [
    { key: 'couches', label: 'Couches', unit: '', seuil: num(st.seuilCouches) ?? 15, qty: num(st.couches), shop: 'Couches', cat: 'hygiene' },
    { key: 'lait', label: 'Lait bébé', unit: ' boîte(s)', seuil: num(st.seuilLait) ?? 1, qty: num(st.lait), shop: 'Lait bébé', cat: 'sec' }
  ];
}
function stockLow(st) { return stockItems(st).filter(i => i.qty != null && i.qty <= i.seuil); }
function renderStockCard() {
  const st = state.docs.get('stock');
  if (!st) return '';
  const items = stockItems(st);
  if (items.every(i => i.qty == null)) {
    return `<div class="card"><div class="card-title">🛒 Stock</div><p class="muted" style="margin:0 0 10px">Notez combien il reste de couches et de lait : on vous prévient quand ça baisse.</p><button class="btn btn-small btn-big" data-act="stock-edit">Noter le stock</button></div>`;
  }
  return `<div class="card"><div class="card-title">🛒 Stock <button class="btn btn-small btn-ghost" data-act="stock-edit">Modifier</button></div>
    ${items.map(i => `<div class="stock-row ${i.qty != null && i.qty <= i.seuil ? 'low' : ''}">
      <span class="name">${i.key === 'couches' ? '🧷' : '🥛'} ${esc(i.label)}</span>
      <button class="step" data-act="stock-step" data-k="${i.key}" data-n="-1" aria-label="moins">−</button>
      <span class="qty">${i.qty == null ? '?' : nf.format(i.qty)}</span>
      <button class="step" data-act="stock-step" data-k="${i.key}" data-n="1" aria-label="plus">+</button>
    </div>`).join('')}</div>`;
}

async function addToShopping(onlyLow) {
  const st = state.docs.get('stock') || {};
  const items = onlyLow ? stockLow(st) : stockItems(st);
  if (!items.length || !state.backend) return;
  const existing = await state.backend.shoppingHas();
  const added = [];
  for (const i of items) {
    if (existing.includes(norm(i.shop))) continue;
    const now = Date.now();
    await state.backend.shoppingAdd(newId('bebe'), {
      name: i.shop, qty: 1, price: null, store: '', category: i.cat, detail: 'Ajouté par Bébé au quotidien',
      checked: false, createdAt: now, updatedAt: now
    });
    added.push(i.shop);
  }
  if (added.length) toast(`🛒 ${added.join(' et ')} ajouté${added.length > 1 ? 's' : ''} à la liste de courses ✓`, 3500);
  else toast('C\'est déjà dans la liste de courses ✓');
}

// ---------- Journal ----------

function rdvLabel(r) { return r.kind === 'vaccin' ? 'Vaccin' : r.kind === 'pediatre' ? 'Pédiatre' : 'Rendez-vous'; }
function srcTag(d) { const s = cleanSource(d.source); return s ? `<span class="src">${esc(s)}</span>` : ''; }
function entryView(d) {
  const t = timeOf(d);
  let ic = '•', what = '', det = '', cls = d.type, time = fmtTime(t);
  switch (d.type) {
    case 'bibi': {
      ic = '🍼';
      what = `Bibi ${num(d.ml) != null ? nf.format(num(d.ml)) + ' ml' : ''}`;
      det = [num(d.reste) ? `reste ${nf.format(num(d.reste))} ml` : '', d.lait === 'maternel' ? 'lait maternel' : d.lait === 'infantile' ? 'lait infantile' : '', d.qui, d.notes].filter(Boolean).join(' · ');
      break;
    }
    case 'couche': {
      const k = d.kind || 'caca';
      ic = k === 'pipi' ? '💧' : k === 'les2' ? '💩💧' : '💩';
      if (k === 'pipi') cls = 'couche pipi';
      what = k === 'pipi' ? 'Pipi' : k === 'les2' ? 'Caca + pipi' : 'Caca';
      det = [d.couleur, d.consistance, d.notes].filter(Boolean).join(' · ');
      break;
    }
    case 'sommeil': {
      const f = ms(d.fin);
      ic = d.kind === 'nuit' ? '🌙' : '😴';
      what = (d.kind === 'nuit' ? 'Nuit' : 'Sieste') + (f ? ` · ${fmtDur(f - t)}` : ' · dort encore');
      det = [f ? `${fmtTime(t)} → ${fmtTime(f)}` : `depuis ${fmtTime(t)}`, d.notes].filter(Boolean).join(' · ');
      break;
    }
    case 'temperature': ic = '🌡️'; what = `${num(d.valeur) != null ? nf.format(num(d.valeur)) : '?'} °C`; det = d.notes || ''; break;
    case 'medicament': ic = '💊'; what = d.nom || 'Médicament'; det = [d.dose, d.notes].filter(Boolean).join(' · '); break;
    case 'mesure': ic = '📏'; what = [num(d.poids) != null ? nf2.format(num(d.poids)) + ' kg' : '', num(d.taille) != null ? nf.format(num(d.taille)) + ' cm' : ''].filter(Boolean).join(' · ') || 'Mesure'; det = d.notes || ''; break;
    case 'rdv': ic = d.kind === 'vaccin' ? '💉' : '👩‍⚕️'; what = d.titre || rdvLabel(d); det = [d.lieu, d.fait ? 'fait ✓' : '', d.compteRendu || d.notes].filter(Boolean).join(' · '); break;
  }
  return `<button class="entry ${cls}" data-act="edit" data-id="${esc(d.id)}">
    <span class="ic">${ic}</span>
    <span class="main"><span class="what">${esc(what)}</span>${srcTag(d)}${det ? `<div class="det">${esc(det)}</div>` : ''}</span>
    <span class="time">${esc(time)}</span></button>`;
}

function kidTypes(kid) {
  const t = [];
  if (tracks(kid, 'bibi')) t.push('bibi');
  if (tracks(kid, 'couche')) t.push('couche');
  if (tracks(kid, 'sommeil')) t.push('sommeil');
  if (tracks(kid, 'sante')) t.push('temperature', 'medicament', 'mesure', 'rdv');
  return t;
}

function renderJournal(kid) {
  const from = startOfDay(Date.now()) - (state.journalDays - 1) * DAY;
  const list = records(kid.id, kidTypes(kid)).filter(d => timeOf(d) >= from && (d.type !== 'rdv' || timeOf(d) <= Date.now() + 60000));
  if (!list.length) {
    return `<h2>Journal de ${esc(kidName(kid))}</h2><div class="empty"><div class="e">📋</div><p>Rien de noté pour l'instant.</p><p class="muted">Utilisez les gros boutons de l'accueil.</p></div>`;
  }
  const groups = new Map();
  list.forEach(d => { const k = startOfDay(timeOf(d)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); });
  let html = `<h2>Journal de ${esc(kidName(kid))}</h2>`;
  groups.forEach((items, k) => {
    const s = daySummary(kid.id, k);
    const sum = [];
    if (tracks(kid, 'bibi')) sum.push(`${s.bibis} bibi${s.bibis > 1 ? 's' : ''} · ${nf.format(s.ml)} ml`);
    if (tracks(kid, 'couche')) sum.push(`${s.cacas} caca${s.cacas > 1 ? 's' : ''}`);
    if (tracks(kid, 'sommeil') && s.sommeil >= 60000) sum.push(`${fmtDur(s.sommeil)} de sommeil`);
    html += `<div class="day-head"><span>${esc(dayLabel(k))}</span><span class="muted">${esc(sum.join(' · '))}</span></div>`;
    html += items.map(entryView).join('');
  });
  html += `<button class="btn btn-ghost btn-big" data-act="journal-more" style="margin-top:12px">Voir les jours d'avant</button>`;
  return html;
}

// ---------- Santé ----------

function renderSante(kid) {
  if (!tracks(kid, 'sante')) {
    return `<h2>Santé</h2><div class="empty"><div class="e">🩺</div><p>La santé n'est pas suivie pour ${esc(kidName(kid))}.</p>
      <button class="btn btn-primary btn-big" data-act="kid-edit" data-id="${esc(kid.id)}">Choisir ce qu'on suit</button></div>`;
  }
  const temps = records(kid.id, 'temperature').slice(0, 5);
  const meds = records(kid.id, 'medicament');
  const mes = records(kid.id, 'mesure');
  const now = Date.now();
  const rdvs = records(kid.id, 'rdv');
  const coming = rdvs.filter(r => !r.fait && ms(r.at) > now - 3 * HOUR).sort((a, b) => ms(a.at) - ms(b.at));
  const past = rdvs.filter(r => r.fait || ms(r.at) <= now - 3 * HOUR).slice(0, 6);
  const medNames = [...new Set(meds.map(m => m.nom).filter(Boolean))].slice(0, 4);
  const line = (d, t1, t2, right = '') => `<button class="list-item" data-act="edit" data-id="${esc(d.id)}"><span class="main"><div class="t1">${t1}</div><div class="t2">${t2}</div></span>${right}</button>`;

  return `<h2>Santé de ${esc(kidName(kid))}</h2>
    <div class="row" style="margin:14px 0">
      <button class="btn btn-big" data-act="temp-add">🌡️ Température</button>
      <button class="btn btn-big" data-act="med-add">💊 Médicament</button>
    </div>
    ${medNames.length ? `<div class="chips chips-small" style="margin-bottom:14px">${medNames.map(n => `<button class="chip" data-act="med-add" data-nom="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}

    <div class="card"><div class="card-title">📅 Rendez-vous <button class="btn btn-small btn-primary" data-act="rdv-add">+ Ajouter</button></div>
      ${coming.length ? coming.map(r => line(r, `${r.kind === 'vaccin' ? '💉' : r.kind === 'pediatre' ? '👩‍⚕️' : '📅'} ${esc(r.titre || rdvLabel(r))}`, `${esc(whenLabel(ms(r.at)))}${r.lieu ? ' · ' + esc(r.lieu) : ''}`, `<span class="pill warn">à venir</span>`)).join('') : '<p class="muted">Aucun rendez-vous prévu.</p>'}
      ${past.length ? `<h3>Passés</h3>${past.map(r => line(r, esc(r.titre || rdvLabel(r)), `${esc(dateFmt.format(new Date(ms(r.at))))}${r.compteRendu ? ' · ' + esc(r.compteRendu) : ''}`, r.fait ? '<span class="pill ok">fait</span>' : '')).join('')}` : ''}
    </div>

    <div class="card"><div class="card-title">🌡️ Températures</div>
      ${temps.length ? temps.map(d => line(d, `${nf.format(num(d.valeur))} °C`, `${esc(whenLabel(ms(d.at)))}${d.notes ? ' · ' + esc(d.notes) : ''}`, num(d.valeur) >= 38 ? '<span class="pill warn">≥ 38</span>' : '')).join('') : '<p class="muted">Aucune température notée.</p>'}
    </div>

    <div class="card"><div class="card-title">💊 Médicaments et vitamines</div>
      ${meds.length ? meds.slice(0, 6).map(d => line(d, esc(d.nom || 'Médicament'), `${esc(whenLabel(ms(d.at)))}${d.dose ? ' · ' + esc(d.dose) : ''}`)).join('') : '<p class="muted">Aucun médicament noté.</p>'}
    </div>

    <div class="card"><div class="card-title">📏 Poids et taille <button class="btn btn-small btn-primary" data-act="mesure-add">+ Ajouter</button></div>
      ${mes.length >= 2 ? growthChart(mes) : ''}
      ${mes.length ? mes.slice(0, 8).map(d => line(d,
        [num(d.poids) != null ? nf2.format(num(d.poids)) + ' kg' : '', num(d.taille) != null ? nf.format(num(d.taille)) + ' cm' : ''].filter(Boolean).join(' · '),
        esc(dateFmt.format(new Date(ms(d.at)))))).join('') : '<p class="muted">Aucune mesure notée.</p>'}
    </div>`;
}

function growthChart(mes) {
  const pts = mes.filter(m => num(m.poids) != null).sort((a, b) => ms(a.at) - ms(b.at)).slice(-10);
  if (pts.length < 2) return '';
  const max = Math.max(...pts.map(p => num(p.poids)));
  return `<p class="hint">Poids (kg)</p><div class="bars" style="grid-template-columns:repeat(${pts.length},1fr);height:120px">${pts.map(p =>
    `<div class="bar-col"><span class="bar-val">${nf2.format(num(p.poids))}</span><div class="bar" style="height:${Math.max(4, num(p.poids) / max * 100)}%;background:var(--sante)"></div></div>`).join('')}</div>
    <div class="bar-days" style="grid-template-columns:repeat(${pts.length},1fr)">${pts.map(p => `<span>${esc(dateShortFmt.format(new Date(ms(p.at))))}</span>`).join('')}</div>`;
}

// ---------- Statistiques ----------

function barChart(values, labels, color, fmt = v => nf.format(v)) {
  const max = Math.max(1, ...values);
  return `<div class="bars">${values.map((v, i) => `<div class="bar-col"><span class="bar-val">${v ? esc(fmt(v)) : ''}</span>
    <div class="bar ${i === values.length - 1 ? 'today-bar' : ''}" style="height:${v ? Math.max(3, v / max * 100) : 0}%;background:${color}"></div></div>`).join('')}</div>
    <div class="bar-days">${labels.map(l => `<span>${esc(l)}</span>`).join('')}</div>`;
}

function renderStats(kid) {
  const today = startOfDay(Date.now());
  const days = Array.from({ length: 7 }, (_, i) => today - (6 - i) * DAY);
  const sums = days.map(d => daySummary(kid.id, d));
  const labels = days.map((d, i) => i === 6 ? 'auj.' : shortDayFmt.format(new Date(d)).replace('.', ''));
  // Moyennes sur les 7 jours complets d'avant (aujourd'hui n'est pas fini).
  const prev = Array.from({ length: 7 }, (_, i) => daySummary(kid.id, today - (7 - i) * DAY));
  const avg = k => prev.reduce((s, x) => s + x[k], 0) / 7;
  const tiles = [];
  if (tracks(kid, 'bibi')) tiles.push([nf.format(avg('bibis')), 'bibis par jour'], [nf.format(Math.round(avg('ml'))), 'ml par jour']);
  if (tracks(kid, 'couche')) tiles.push([nf.format(avg('cacas')), 'cacas par jour'], [nf.format(avg('pipis')), 'pipis par jour']);
  if (tracks(kid, 'sommeil')) tiles.push([fmtDur(avg('sommeil')), 'sommeil par jour']);

  return `<h2>Stats de ${esc(kidName(kid))}</h2>
    <div class="card" style="margin-top:14px"><div class="card-title">Moyenne par jour</div>
      <p class="hint" style="margin-top:0">Sur les 7 derniers jours complets</p>
      <div class="avg">${tiles.map(([n, l]) => `<div class="t"><div class="n">${esc(n)}</div><div class="l">${esc(l)}</div></div>`).join('')}</div></div>
    ${tracks(kid, 'bibi') ? `<div class="card"><div class="card-title">🍼 Lait bu (ml)</div>${barChart(sums.map(s => s.ml), labels, 'var(--bibi)')}</div>
      <div class="card"><div class="card-title">🍼 Nombre de bibis</div>${barChart(sums.map(s => s.bibis), labels, 'var(--bibi)')}</div>` : ''}
    ${tracks(kid, 'couche') ? `<div class="card"><div class="card-title">💩 Cacas</div>${barChart(sums.map(s => s.cacas), labels, 'var(--caca)')}</div>` : ''}
    ${tracks(kid, 'sommeil') ? `<div class="card"><div class="card-title">😴 Sommeil (heures)</div>${barChart(sums.map(s => Math.round(s.sommeil / HOUR * 10) / 10), labels, 'var(--dodo)')}</div>` : ''}
    <p class="hint">La barre plus claire, c'est aujourd'hui (journée pas finie).</p>
    <a class="btn btn-primary btn-big" href="#/resume/7">📄 Résumé pour le pédiatre</a>`;
}

// ---------- Résumé pédiatre ----------

function resumeText(kid, nDays) {
  const today = startOfDay(Date.now());
  const lines = [`${kidName(kid)} — résumé des ${nDays} derniers jours (au ${dateFmt.format(new Date())})`, ''];
  for (let i = nDays - 1; i >= 0; i--) {
    const d = today - i * DAY, s = daySummary(kid.id, d);
    const parts = [];
    if (tracks(kid, 'bibi')) parts.push(`${s.bibis} bibis, ${Math.round(s.ml)} ml`);
    if (tracks(kid, 'couche')) parts.push(`${s.cacas} cacas, ${s.pipis} pipis`);
    if (tracks(kid, 'sommeil')) parts.push(`sommeil ${fmtDur(s.sommeil)}`);
    lines.push(`${dayLabel(d)} : ${parts.join(' ; ')}`);
  }
  if (tracks(kid, 'sante')) {
    const from = today - (nDays - 1) * DAY;
    const mes = records(kid.id, 'mesure').slice(0, 3);
    if (mes.length) { lines.push('', 'Poids / taille :'); mes.forEach(m => lines.push(`- ${dateFmt.format(new Date(ms(m.at)))} : ${[num(m.poids) != null ? nf2.format(num(m.poids)) + ' kg' : '', num(m.taille) != null ? nf.format(num(m.taille)) + ' cm' : ''].filter(Boolean).join(', ')}`)); }
    const temps = records(kid.id, 'temperature').filter(t => ms(t.at) >= from);
    if (temps.length) { lines.push('', 'Températures :'); temps.forEach(t => lines.push(`- ${whenLabel(ms(t.at))} : ${nf.format(num(t.valeur))} °C${t.notes ? ' (' + t.notes + ')' : ''}`)); }
    const meds = records(kid.id, 'medicament').filter(t => ms(t.at) >= from);
    if (meds.length) { lines.push('', 'Médicaments :'); meds.forEach(m => lines.push(`- ${whenLabel(ms(m.at))} : ${m.nom || ''}${m.dose ? ' ' + m.dose : ''}`)); }
  }
  return lines.join('\n');
}

function renderResume(kid, nDays) {
  const today = startOfDay(Date.now());
  const from = today - (nDays - 1) * DAY;
  const tb = tracks(kid, 'bibi'), tc = tracks(kid, 'couche'), ts = tracks(kid, 'sommeil'), th = tracks(kid, 'sante');
  const rows = [];
  for (let i = nDays - 1; i >= 0; i--) {
    const d = today - i * DAY, s = daySummary(kid.id, d);
    rows.push(`<tr><td>${esc(shortDay(d))}</td>${tb ? `<td>${s.bibis}</td><td>${Math.round(s.ml)}</td>` : ''}${tc ? `<td>${s.cacas}</td><td>${s.pipis}</td>` : ''}${ts ? `<td>${esc(fmtDur(s.sommeil))}</td>` : ''}</tr>`);
  }
  const mes = th ? records(kid.id, 'mesure').slice(0, 4) : [];
  const temps = th ? records(kid.id, 'temperature').filter(t => ms(t.at) >= from) : [];
  const meds = th ? records(kid.id, 'medicament').filter(t => ms(t.at) >= from) : [];
  const lastRdv = th ? records(kid.id, 'rdv').filter(r => r.fait && r.compteRendu).slice(0, 1) : [];
  return `<div class="resume">
    <div class="no-print chips chips-small" style="margin-bottom:14px">${[3, 7, 14].map(n => `<a class="chip ${n === nDays ? 'on' : ''}" style="display:inline-flex;align-items:center;text-decoration:none" href="#/resume/${n}">${n} jours</a>`).join('')}</div>
    <div class="card">
      <h1>${esc(kidName(kid))}</h1>
      <p class="muted" style="margin:4px 0 12px">Résumé des ${nDays} derniers jours — imprimé le ${esc(dateFmt.format(new Date()))}</p>
      <table><thead><tr><th>Jour</th>${tb ? '<th>Bibis</th><th>ml</th>' : ''}${tc ? '<th>Cacas</th><th>Pipis</th>' : ''}${ts ? '<th>Sommeil</th>' : ''}</tr></thead><tbody>${rows.join('')}</tbody></table>
      ${th ? `
        <div class="sec"><b>Poids et taille</b>${mes.length ? `<ul>${mes.map(m => `<li>${esc(dateFmt.format(new Date(ms(m.at))))} : ${esc([num(m.poids) != null ? nf2.format(num(m.poids)) + ' kg' : '', num(m.taille) != null ? nf.format(num(m.taille)) + ' cm' : ''].filter(Boolean).join(', '))}</li>`).join('')}</ul>` : '<p class="muted">Pas de mesure notée.</p>'}</div>
        <div class="sec"><b>Températures</b>${temps.length ? `<ul>${temps.map(t => `<li>${esc(whenLabel(ms(t.at)))} : ${esc(nf.format(num(t.valeur)))} °C${t.notes ? ' — ' + esc(t.notes) : ''}</li>`).join('')}</ul>` : '<p class="muted">Pas de température notée.</p>'}</div>
        <div class="sec"><b>Médicaments et vitamines</b>${meds.length ? `<ul>${meds.map(m => `<li>${esc(whenLabel(ms(m.at)))} : ${esc(m.nom || '')}${m.dose ? ' — ' + esc(m.dose) : ''}</li>`).join('')}</ul>` : '<p class="muted">Aucun.</p>'}</div>
        ${lastRdv.length ? `<div class="sec"><b>Dernier rendez-vous</b><p>${esc(dateFmt.format(new Date(ms(lastRdv[0].at))))} : ${esc(lastRdv[0].compteRendu)}</p></div>` : ''}` : ''}
    </div>
    <div class="actions no-print">
      <button class="btn btn-primary btn-big" data-act="print">🖨️ Imprimer / PDF</button>
      <button class="btn btn-big" data-act="resume-share" data-days="${nDays}">📤 Partager</button>
    </div></div>`;
}

// ---------- Réglages ----------

function renderSettings() {
  const list = kids();
  const m = nuitMode();
  return `<h2>Réglages</h2>
    <div class="card" style="margin-top:14px"><div class="card-title">👶 Enfants <button class="btn btn-small btn-primary" data-act="kid-add">+ Ajouter</button></div>
      ${list.map(k => `<button class="list-item" data-act="kid-edit" data-id="${esc(k.id)}">${avatar(k)}<span class="main"><div class="t1">${esc(kidName(k))}</div>
        <div class="t2">${TRACK.filter(([w]) => tracks(k, w)).map(([, l]) => l.split(' ')[1]).join(', ') || 'rien de suivi'}${tracks(k, 'bibi') ? ` · bibi toutes les ${nf.format(intervalOf(k))} h` : ''}</div></span><span aria-hidden="true">›</span></button>`).join('') || '<p class="muted">Aucun enfant.</p>'}
    </div>

    <div class="card"><div class="card-title">📱 Ce téléphone est celui de</div>
      ${chipsHtml('me', [['Anthony', 'Anthony'], ['Léa', 'Léa']], me())}
      <p class="hint">Sert à savoir qui a noté quoi.</p>
    </div>

    <div class="card"><div class="card-title">🌙 Vue nuit</div>
      ${chipsHtml('nuit', [['auto', 'Auto (21 h – 7 h)'], ['on', 'Toujours'], ['off', 'Jamais']], m)}
    </div>

    <div class="card"><div class="card-title">🛒 Stock</div>
      <button class="btn btn-big" data-act="stock-edit">Couches, lait et seuils d'alerte</button>
    </div>

    <div class="card"><div class="card-title">🔑 Notre code familial</div>
      <div class="code-display">${esc(state.family)}</div>
      <div class="row"><button class="btn btn-small" data-act="code-copy">Copier</button><button class="btn btn-small btn-ghost" data-act="code-change">Changer de code</button></div>
      <p class="hint">Le même code sur les deux téléphones = les mêmes infos. <span class="sync" id="sync"></span></p>
    </div>

    <div class="card"><div class="card-title">💾 Sauvegarde</div>
      <div class="actions" style="margin-top:0">
        <button class="btn btn-big" data-act="export">⬇️ Exporter tout (fichier)</button>
        <label class="btn btn-big btn-ghost">⬆️ Importer un fichier<input type="file" id="import-file" accept="application/json,.json" hidden></label>
      </div>
    </div>
    <p class="hint center">Aucune publicité, aucun traceur. Les infos restent entre vos téléphones.</p>`;
}

// ---------- Fenêtre du bas ----------

let sheetOnClose = null;
let closeWaiters = [];
function openSheet(html, onMount) {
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
function closeSheet() {
  return new Promise(resolve => {
    if ($('#sheet').hidden) { resolve(); return; }
    closeWaiters.push(resolve);
    if (history.state && history.state.sheet) history.back();
    else hideSheet();
  });
}
window.addEventListener('popstate', () => { if (!$('#sheet').hidden) hideSheet(); });
$('#sheet-backdrop').addEventListener('click', closeSheet);

function chipsHtml(name, options, selected, opts = {}) {
  return `<div class="chips ${opts.small ? 'chips-small' : ''} ${opts.grid ? 'chips-grid' : ''}" data-chips="${name}" ${opts.toggle ? 'data-toggle="1"' : ''}>${options.map(([v, l]) =>
    `<button type="button" class="chip ${String(v) === String(selected) ? 'on' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
function chipValue(root, name) {
  const on = $(`[data-chips="${name}"] .chip.on`, root);
  return on ? on.dataset.v : null;
}
document.addEventListener('click', e => {
  const chip = e.target.closest('[data-chips] .chip');
  if (!chip) return;
  const group = chip.parentElement;
  if (group.dataset.multi) { chip.classList.toggle('on'); group.dispatchEvent(new CustomEvent('chipchange', { bubbles: true })); return; }
  const wasOn = chip.classList.contains('on');
  $$('.chip', group).forEach(c => c.classList.remove('on'));
  if (!(wasOn && group.dataset.toggle)) chip.classList.add('on');
  group.dispatchEvent(new CustomEvent('chipchange', { bubbles: true, detail: { name: group.dataset.chips } }));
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

// Bloc « heure » commun : maintenant par défaut, raccourcis pour noter après coup.
function timeField(t, label = 'Heure') {
  return `<label class="label">${label}</label>
    ${chipsHtml('when', [['0', 'Maintenant'], ['15', '−15 min'], ['30', '−30 min'], ['60', '−1 h']], t ? '' : '0', { small: true })}
    <input type="datetime-local" class="input" name="at" value="${toLocalInput(t || Date.now())}" style="margin-top:10px">`;
}
function bindTimeField(root, name = 'at') {
  const input = $(`[name="${name}"]`, root);
  const group = $('[data-chips="when"]', root);
  if (!group || !input) return;
  group.addEventListener('chipchange', () => {
    const v = chipValue(root, 'when');
    if (v != null) input.value = toLocalInput(Date.now() - Number(v) * 60000);
  });
  input.addEventListener('input', () => $$('.chip', group).forEach(c => c.classList.remove('on')));
}
// Au moment d'enregistrer, « Maintenant » veut dire l'heure exacte du tap.
function readTime(root, name = 'at') {
  const v = chipValue(root, 'when');
  if (name === 'at' && v != null) return Date.now() - Number(v) * 60000;
  return fromLocalInput($(`[name="${name}"]`, root).value);
}
function notesField(value, quick) {
  return `<label class="label">Notes</label>
    ${quick ? `<div class="chips chips-small" style="margin-bottom:8px">${quick.map(q => `<button type="button" class="chip" data-addnote="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
    <textarea class="input" name="notes" rows="2" placeholder="Facultatif">${esc(value || '')}</textarea>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-addnote]');
  if (!b) return;
  const ta = $('[name="notes"]', b.closest('#sheet-content'));
  if (!ta) return;
  ta.value = ta.value.trim() ? ta.value.trim() + ', ' + b.dataset.addnote.toLowerCase() : b.dataset.addnote;
});
function sheetButtons(isEdit, color) {
  return `<div class="actions">
    <button type="submit" class="btn btn-primary btn-big" style="${color ? `background:${color}` : ''}">${isEdit ? 'Enregistrer' : 'Ajouter'}</button>
    ${isEdit ? '<button type="button" class="btn btn-danger-outline btn-big" data-del="1">Supprimer</button>' : ''}
  </div>`;
}
async function askDelete(id, label) {
  const ok = await confirmSheet({ title: 'Supprimer ?', html: `<p>${esc(label)} sera supprimé sur les deux téléphones.</p>`, yes: 'Oui, supprimer' });
  if (ok) { removeDoc(id); toast('Supprimé'); }
}
function bindForm(root, onSubmit, delId, delLabel) {
  const form = $('form', root);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const ok = await onSubmit(form);
    if (ok !== false) await closeSheet();
  });
  const del = $('[data-del]', root);
  if (del) del.addEventListener('click', async () => { await closeSheet(); askDelete(delId, delLabel); });
}
const val = (root, name) => { const el = $(`[name="${name}"]`, root); return el ? el.value.trim() : ''; };

// ---------- Formulaires : bibi ----------

function bibiSheet(id) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  const last = lastBibi(kid.id);
  const ml = d ? num(d.ml) : (last ? num(last.ml) : 120);
  const qui = d ? (d.qui || '') : (me() || guessMe());
  const quiChoice = ['Anthony', 'Léa'].includes(qui) ? qui : (qui ? 'autre' : '');
  const lait = d ? (d.lait || '') : (kid.laitDefaut || (last && last.lait) || '');
  openSheet(`<form><h2>🍼 ${d ? 'Modifier le bibi' : 'Bibi de ' + esc(kidName(kid))}</h2>
    <label class="label">Quantité</label>
    ${chipsHtml('ml', ML_QUICK.map(v => [v, v + ' ml']), ML_QUICK.includes(ml) ? ml : '', { grid: true })}
    <div class="unit-wrap" style="margin-top:10px"><input class="input input-big" name="ml" inputmode="numeric" pattern="[0-9]*" value="${ml ?? ''}" aria-label="Quantité en ml"><span class="unit">ml</span></div>
    ${timeField(d ? ms(d.at) : null)}
    <label class="label">Qui donne</label>
    ${chipsHtml('qui', [['Anthony', 'Anthony'], ['Léa', 'Léa'], ['autre', 'Autre']], quiChoice)}
    <input class="input" name="quiAutre" placeholder="Qui ? (mamie, nounou…)" value="${quiChoice === 'autre' ? esc(qui) : ''}" style="margin-top:10px" ${quiChoice === 'autre' ? '' : 'hidden'}>
    <details class="more" ${d && (num(d.reste) || d.notes || d.lait) ? 'open' : ''}><summary>Plus de détails (facultatif)</summary>
      <label class="label">Type de lait</label>
      ${chipsHtml('lait', [['infantile', 'Lait infantile'], ['maternel', 'Lait maternel']], lait, { toggle: true })}
      <label class="label">Reste dans le biberon</label>
      <div class="unit-wrap"><input class="input" name="reste" inputmode="numeric" pattern="[0-9]*" value="${d && num(d.reste) ? num(d.reste) : ''}" placeholder="0"><span class="unit">ml</span></div>
      ${notesField(d && d.notes, ['Régurgitation', 'S\'est endormi' + (isGirl(kid) ? 'e' : ''), 'Rot fait', 'A pleuré'])}
    </details>
    ${sheetButtons(!!d, 'var(--bibi)')}</form>`, root => {
    bindTimeField(root);
    const mlInput = $('[name="ml"]', root);
    $('[data-chips="ml"]', root).addEventListener('chipchange', () => { const v = chipValue(root, 'ml'); if (v) mlInput.value = v; });
    mlInput.addEventListener('input', () => $$('[data-chips="ml"] .chip', root).forEach(c => c.classList.toggle('on', c.dataset.v === mlInput.value)));
    $('[data-chips="qui"]', root).addEventListener('chipchange', () => { $('[name="quiAutre"]', root).hidden = chipValue(root, 'qui') !== 'autre'; });
    bindForm(root, () => {
      const q = chipValue(root, 'qui');
      const rec = {
        at: readTime(root) || Date.now(),
        ml: num(val(root, 'ml')),
        reste: num(val(root, 'reste')),
        lait: chipValue(root, 'lait') || '',
        qui: q === 'autre' ? (val(root, 'quiAutre') || 'Autre') : (q || ''),
        notes: val(root, 'notes')
      };
      if (d) saveDoc(id, { ...d, ...rec });
      else { const nid = newId('bibi'); if (saveDoc(nid, newRecord('bibi', kid, rec))) toast(`🍼 Bibi noté${rec.ml ? ' : ' + rec.ml + ' ml' : ''}`, 4000, () => removeDoc(nid)); }
    }, id, 'Ce bibi');
  });
}

// ---------- Formulaires : couche ----------

function coucheSheet(id, kind) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  openSheet(`<form><h2>💩 ${d ? 'Modifier la couche' : 'Couche de ' + esc(kidName(kid))}</h2>
    <label class="label">Dans la couche</label>
    ${chipsHtml('kind', COUCHE_KIND, d ? (d.kind || 'caca') : (kind || 'caca'), { grid: true })}
    ${timeField(d ? ms(d.at) : null)}
    <label class="label">Couleur (facultatif)</label>
    ${chipsHtml('couleur', COUCHE_COLOR, d ? d.couleur : '', { toggle: true })}
    <label class="label">Consistance (facultatif)</label>
    ${chipsHtml('consistance', COUCHE_TEXTURE, d ? d.consistance : '', { toggle: true })}
    ${notesField(d && d.notes, ['Rougeurs', 'Crème mise', 'A débordé'])}
    ${sheetButtons(!!d, 'var(--caca)')}</form>`, root => {
    bindTimeField(root);
    bindForm(root, () => {
      const rec = {
        at: readTime(root) || Date.now(),
        kind: chipValue(root, 'kind') || 'caca',
        couleur: chipValue(root, 'couleur') || '',
        consistance: chipValue(root, 'consistance') || '',
        notes: val(root, 'notes')
      };
      if (d) saveDoc(id, { ...d, ...rec });
      else {
        const nid = newId('couche');
        if (!saveDoc(nid, newRecord('couche', kid, rec))) return;
        const st = state.docs.get('stock');
        const countStock = st && num(st.couches) != null;
        if (countStock) state.backend.inc('stock', 'couches', -1);
        toast(`${rec.kind === 'pipi' ? '💧 Pipi' : '💩 Caca'} noté`, 4000, () => { removeDoc(nid); if (countStock) state.backend.inc('stock', 'couches', 1); });
      }
    }, id, 'Cette couche');
  });
}

// ---------- Sommeil ----------

function sleepToggle() {
  const kid = currentKid();
  const open = openSleep(kid.id);
  if (open) {
    patchDoc(open.id, { fin: Date.now() });
    toast(`☀️ ${kidName(kid)} réveillé${eAccord(kid)} après ${fmtDur(Date.now() - ms(open.debut))}`, 4000, () => patchDoc(open.id, { fin: null }));
  } else {
    const h = new Date().getHours();
    const nid = newId('sommeil');
    if (saveDoc(nid, newRecord('sommeil', kid, { debut: Date.now(), fin: null, kind: h >= 19 || h < 6 ? 'nuit' : 'sieste', notes: '' }))) {
      toast(`😴 ${kidName(kid)} dort — bonne ${h >= 19 || h < 6 ? 'nuit' : 'sieste'}`, 4000, () => removeDoc(nid));
    }
  }
}
function sleepSheet(id) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  const h = new Date().getHours();
  openSheet(`<form><h2>😴 ${d ? 'Modifier le sommeil' : 'Noter un sommeil'}</h2>
    ${chipsHtml('kind', [['sieste', '😴 Sieste'], ['nuit', '🌙 Nuit']], d ? (d.kind || 'sieste') : (h >= 19 || h < 6 ? 'nuit' : 'sieste'))}
    <label class="label">Couché${eAccord(kid)} à</label>
    <input type="datetime-local" class="input" name="debut" value="${toLocalInput(d ? ms(d.debut) : Date.now() - HOUR)}">
    <label class="label">Réveillé${eAccord(kid)} à</label>
    <input type="datetime-local" class="input" name="fin" value="${d && ms(d.fin) ? toLocalInput(ms(d.fin)) : (d ? '' : toLocalInput(Date.now()))}">
    <p class="hint">Laissez vide si ${esc(kidName(kid))} dort encore.</p>
    ${notesField(d && d.notes, ['Bercé' + (isGirl(kid) ? 'e' : ''), 'Réveils la nuit', 'Dans les bras'])}
    ${sheetButtons(!!d, 'var(--dodo)')}</form>`, root => {
    bindForm(root, () => {
      const debut = readTime(root, 'debut'), fin = readTime(root, 'fin');
      if (!debut) { toast('Indiquez l\'heure du coucher'); return false; }
      if (fin && fin <= debut) { toast('Le réveil doit être après le coucher'); return false; }
      const rec = { debut, fin: fin || null, kind: chipValue(root, 'kind') || 'sieste', notes: val(root, 'notes') };
      if (d) saveDoc(id, { ...d, ...rec });
      else saveDoc(newId('sommeil'), newRecord('sommeil', kid, rec));
      toast('Sommeil noté');
    }, id, 'Ce sommeil');
  });
}

// ---------- Santé ----------

function santeQuick() {
  openSheet(`<h2>🩺 Santé</h2><div class="actions">
    <button class="btn btn-big" data-act="temp-add">🌡️ Température</button>
    <button class="btn btn-big" data-act="med-add">💊 Médicament / vitamine</button>
    <button class="btn btn-big" data-act="mesure-add">📏 Poids / taille</button>
    <button class="btn btn-big" data-act="rdv-add">📅 Rendez-vous</button>
    ${tracks(currentKid(), 'sommeil') ? '<button class="btn btn-big" data-act="sleep-add">😴 Sommeil passé</button>' : ''}
  </div>`);
}
function tempSheet(id) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  openSheet(`<form><h2>🌡️ Température</h2>
    <div class="unit-wrap" style="margin-top:12px"><input class="input input-big" name="valeur" inputmode="decimal" value="${d ? esc(nf.format(num(d.valeur))) : ''}" placeholder="37,5" autofocus><span class="unit">°C</span></div>
    ${chipsHtml('tq', [['36,5', '36,5'], ['37', '37'], ['37,5', '37,5'], ['38', '38'], ['38,5', '38,5'], ['39', '39']], '', { small: true, grid: true })}
    ${timeField(d ? ms(d.at) : null)}
    ${notesField(d && d.notes, ['Rectale', 'Frontale', 'Après médicament'])}
    ${sheetButtons(!!d, 'var(--sante)')}</form>`, root => {
    bindTimeField(root);
    $('[data-chips="tq"]', root).addEventListener('chipchange', () => { const v = chipValue(root, 'tq'); if (v) $('[name="valeur"]', root).value = v; });
    bindForm(root, () => {
      const v = num(val(root, 'valeur'));
      if (v == null || v < 30 || v > 45) { toast('Température entre 30 et 45 °C'); return false; }
      const rec = { at: readTime(root) || Date.now(), valeur: v, notes: val(root, 'notes') };
      if (d) saveDoc(id, { ...d, ...rec }); else saveDoc(newId('temp'), newRecord('temperature', kid, rec));
      toast(`🌡️ ${nf.format(v)} °C noté`);
    }, id, 'Cette température');
  });
}
function medSheet(id, nom) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  const known = [...new Set([...records(kid.id, 'medicament').map(m => m.nom).filter(Boolean), ...MED_SUGGEST])].slice(0, 6);
  const lastSame = nom ? records(kid.id, 'medicament').find(m => m.nom === nom) : null;
  openSheet(`<form><h2>💊 Médicament / vitamine</h2>
    <label class="label">Nom</label>
    <div class="chips chips-small" style="margin-bottom:8px">${known.map(n => `<button type="button" class="chip" data-med="${esc(n)}">${esc(n)}</button>`).join('')}</div>
    <input class="input" name="nom" value="${esc(d ? d.nom : nom || '')}" placeholder="ex. Vitamine D">
    <label class="label">Dose</label>
    <input class="input" name="dose" value="${esc(d ? d.dose : lastSame ? lastSame.dose : '')}" placeholder="ex. 1 goutte, 2,5 ml">
    ${timeField(d ? ms(d.at) : null)}
    ${notesField(d && d.notes)}
    ${sheetButtons(!!d, 'var(--sante)')}</form>`, root => {
    bindTimeField(root);
    $$('[data-med]', root).forEach(b => b.addEventListener('click', () => {
      $('[name="nom"]', root).value = b.dataset.med;
      const ls = records(kid.id, 'medicament').find(m => m.nom === b.dataset.med);
      if (ls && ls.dose && !val(root, 'dose')) $('[name="dose"]', root).value = ls.dose;
    }));
    bindForm(root, () => {
      const n = val(root, 'nom');
      if (!n) { toast('Indiquez le nom'); return false; }
      const rec = { at: readTime(root) || Date.now(), nom: n, dose: val(root, 'dose'), notes: val(root, 'notes') };
      if (d) saveDoc(id, { ...d, ...rec }); else saveDoc(newId('med'), newRecord('medicament', kid, rec));
      toast(`💊 ${n} noté`);
    }, id, 'Ce médicament');
  });
}
function mesureSheet(id) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  openSheet(`<form><h2>📏 Poids et taille</h2>
    <label class="label">Poids</label>
    <div class="unit-wrap"><input class="input input-big" name="poids" inputmode="decimal" value="${d && num(d.poids) != null ? esc(nf2.format(num(d.poids))) : ''}" placeholder="4,2"><span class="unit">kg</span></div>
    <label class="label">Taille</label>
    <div class="unit-wrap"><input class="input input-big" name="taille" inputmode="decimal" value="${d && num(d.taille) != null ? esc(nf.format(num(d.taille))) : ''}" placeholder="55"><span class="unit">cm</span></div>
    <label class="label">Date</label>
    <input type="date" class="input" name="date" value="${d ? toLocalInput(ms(d.at)).slice(0, 10) : todayStr()}">
    ${notesField(d && d.notes, ['Chez le pédiatre', 'À la maison'])}
    ${sheetButtons(!!d, 'var(--sante)')}</form>`, root => {
    bindForm(root, () => {
      let poids = num(val(root, 'poids')), taille = num(val(root, 'taille'));
      if (poids != null && poids > 100) poids = poids / 1000;   // saisi en grammes
      if (poids == null && taille == null) { toast('Indiquez le poids ou la taille'); return false; }
      const date = val(root, 'date');
      const at = date ? new Date(date + 'T12:00').getTime() : Date.now();
      const rec = { at, poids, taille, notes: val(root, 'notes') };
      if (d) saveDoc(id, { ...d, ...rec }); else saveDoc(newId('mesure'), newRecord('mesure', kid, rec));
      toast('📏 Mesure notée');
    }, id, 'Cette mesure');
  });
}
function rdvSheet(id) {
  const kid = currentKid();
  const d = id ? state.docs.get(id) : null;
  const tomorrow = startOfDay(Date.now()) + DAY + 10 * HOUR;
  const past = d && ms(d.at) < Date.now();
  openSheet(`<form><h2>📅 ${d ? 'Rendez-vous' : 'Nouveau rendez-vous'}</h2>
    ${chipsHtml('kind', RDV_KIND, d ? (d.kind || 'pediatre') : 'pediatre', { grid: true })}
    <label class="label">Quoi</label>
    <input class="input" name="titre" value="${esc(d ? d.titre : '')}" placeholder="ex. Visite du 2e mois, vaccin hexavalent">
    <label class="label">Date et heure</label>
    <input type="datetime-local" class="input" name="rdvAt" value="${toLocalInput(d ? ms(d.at) : tomorrow)}">
    <label class="label">Où (facultatif)</label>
    <input class="input" name="lieu" value="${esc(d ? d.lieu : '')}" placeholder="ex. Dr Martin">
    <label class="label">Me le rappeler dans l'appli</label>
    ${chipsHtml('rappel', [['24', 'La veille'], ['3', '3 h avant'], ['1', '1 h avant'], ['0', 'Non']], d ? String(num(d.rappelH) ?? 24) : '24', { small: true })}
    <label class="label">À demander / à apporter</label>
    <textarea class="input" name="notes" rows="2" placeholder="Facultatif">${esc(d ? d.notes : '')}</textarea>
    ${d ? `<label class="label">Après le rendez-vous : ce qu'a dit le médecin</label>
      <textarea class="input" name="compteRendu" rows="3" placeholder="Poids, conseils, prochain vaccin…">${esc(d.compteRendu || '')}</textarea>
      <label class="label">${past ? 'C\'est fait ?' : 'Statut'}</label>${chipsHtml('fait', [['1', '✓ Fait'], ['0', 'Pas encore']], d.fait ? '1' : '0')}` : ''}
    ${sheetButtons(!!d, 'var(--rdv)')}</form>`, root => {
    bindForm(root, () => {
      const at = readTime(root, 'rdvAt');
      if (!at) { toast('Indiquez la date'); return false; }
      const rec = {
        at, kind: chipValue(root, 'kind') || 'pediatre', titre: val(root, 'titre'), lieu: val(root, 'lieu'),
        rappelH: num(chipValue(root, 'rappel')) ?? 24, notes: val(root, 'notes')
      };
      if (d) saveDoc(id, { ...d, ...rec, compteRendu: val(root, 'compteRendu'), fait: chipValue(root, 'fait') === '1' });
      else saveDoc(newId('rdv'), newRecord('rdv', kid, { ...rec, compteRendu: '', fait: false }));
      toast('📅 Rendez-vous enregistré');
    }, id, 'Ce rendez-vous');
  });
}

function editEntry(id) {
  const d = state.docs.get(id);
  if (!d) return;
  // Pour modifier, on se place sur le bon enfant.
  const kidId = kidIdOf(d);
  if (kidId && (!currentKid() || currentKid().id !== kidId)) { localStorage.setItem(LS_KID, kidId); render(); }
  ({ bibi: bibiSheet, couche: coucheSheet, sommeil: sleepSheet, temperature: tempSheet, medicament: medSheet, mesure: mesureSheet, rdv: rdvSheet }[d.type] || (() => {}))(id);
}

// ---------- Stock ----------

function stockSheet() {
  const st = state.docs.get('stock') || {};
  openSheet(`<form><h2>🛒 Stock</h2>
    <p class="hint">Chaque couche notée retire 1 couche du stock automatiquement.</p>
    <label class="label">🧷 Couches restantes</label>
    <input class="input input-big" name="couches" inputmode="numeric" value="${num(st.couches) ?? ''}" placeholder="?">
    <div class="chips chips-small" style="margin-top:8px">${[20, 30, 50].map(n => `<button type="button" class="chip" data-plus="couches" data-n="${n}">+ paquet de ${n}</button>`).join('')}</div>
    <label class="label">🥛 Lait bébé restant (boîtes)</label>
    <input class="input input-big" name="lait" inputmode="decimal" value="${num(st.lait) ?? ''}" placeholder="?">
    <div class="chips chips-small" style="margin-top:8px"><button type="button" class="chip" data-plus="lait" data-n="1">+ 1 boîte</button><button type="button" class="chip" data-plus="lait" data-n="-1">− 1 boîte</button></div>
    <h3>Me prévenir quand il reste</h3>
    <div class="row"><label>Couches<input class="input" name="seuilCouches" inputmode="numeric" value="${num(st.seuilCouches) ?? 15}"></label>
    <label>Boîtes de lait<input class="input" name="seuilLait" inputmode="decimal" value="${num(st.seuilLait) ?? 1}"></label></div>
    <div class="actions"><button type="submit" class="btn btn-primary btn-big">Enregistrer</button>
    <button type="button" class="btn btn-big" data-shopall="1">🛒 Mettre couches et lait sur la liste de courses</button>
    <a class="btn btn-ghost btn-big" href="${COURSES_URL}?famille=${encodeURIComponent(state.family)}">Ouvrir la liste de courses</a></div></form>`, root => {
    $$('[data-plus]', root).forEach(b => b.addEventListener('click', () => {
      const inp = $(`[name="${b.dataset.plus}"]`, root);
      inp.value = Math.max(0, (num(inp.value) || 0) + Number(b.dataset.n));
    }));
    $('[data-shopall]', root).addEventListener('click', () => addToShopping(false));
    bindForm(root, () => {
      saveDoc('stock', {
        ...st, type: 'stock',
        couches: num(val(root, 'couches')), lait: num(val(root, 'lait')),
        seuilCouches: num(val(root, 'seuilCouches')) ?? 15, seuilLait: num(val(root, 'seuilLait')) ?? 1
      });
      toast('Stock enregistré');
    });
  });
}

// ---------- Enfants ----------

async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const size = 200;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const s = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}

function kidSheet(id) {
  const d = id ? state.docs.get(id) : null;
  const k = d || { prenom: '', genre: '', couleur: COLORS[kids().length % COLORS.length], photo: '', suivi: { bibi: true, couche: true, sommeil: true, sante: true }, intervalleH: 3, laitDefaut: '' };
  let photo = k.photo || '';
  openSheet(`<form><h2>${d ? 'Modifier' : 'Ajouter un enfant'}</h2>
    <label class="label">Prénom</label>
    <input class="input" name="prenom" value="${esc(k.prenom)}" placeholder="Bébé" autocapitalize="words">
    <label class="label">C'est</label>
    ${chipsHtml('genre', [['fille', 'Une fille'], ['garcon', 'Un garçon']], k.genre, { toggle: true })}
    <label class="label">Couleur et photo</label>
    <div class="row" style="align-items:center"><span id="kid-av" style="flex:0 0 auto">${avatar(k, 64)}</span>
      <label class="btn btn-small btn-ghost">📷 Photo<input type="file" accept="image/*" id="kid-photo" hidden></label>
      <button type="button" class="btn btn-small btn-ghost" id="kid-nophoto" ${photo ? '' : 'hidden'}>Sans photo</button></div>
    <div class="chips" data-chips="couleur" style="margin-top:10px">${COLORS.map(c => `<button type="button" class="chip ${c === k.couleur ? 'on' : ''}" data-v="${c}" style="background:${c};border-color:${c === k.couleur ? 'var(--text)' : c}" aria-label="couleur"></button>`).join('')}</div>
    <label class="label">Ce qu'on suit</label>
    <div class="chips chips-grid" data-chips="suivi" data-multi="1" style="grid-template-columns:1fr 1fr">${TRACK.map(([w, l]) => `<button type="button" class="chip ${tracks(k, w) ? 'on' : ''}" data-v="${w}">${l}</button>`).join('')}</div>
    <label class="label">Un bibi toutes les</label>
    ${chipsHtml('iv', [['2', '2 h'], ['2.5', '2 h 30'], ['3', '3 h'], ['3.5', '3 h 30'], ['4', '4 h']], String(intervalOf(k)), { small: true })}
    <p class="hint">Pour le bandeau « dernier bibi » et le rappel d'Aurum.</p>
    <label class="label">Lait habituel</label>
    ${chipsHtml('lait', [['infantile', 'Lait infantile'], ['maternel', 'Lait maternel']], k.laitDefaut, { toggle: true })}
    <div class="actions"><button type="submit" class="btn btn-primary btn-big">${d ? 'Enregistrer' : 'Ajouter'}</button>
      ${d ? '<button type="button" class="btn btn-danger-outline btn-big" id="kid-del">Supprimer cet enfant</button>' : ''}</div></form>`, root => {
    const refreshAv = () => { $('#kid-av', root).innerHTML = avatar({ ...k, prenom: val(root, 'prenom') || 'Bébé', couleur: chipValue(root, 'couleur') || k.couleur, photo }, 64); $('#kid-nophoto', root).hidden = !photo; };
    $('[data-chips="couleur"]', root).addEventListener('chipchange', () => {
      $$('[data-chips="couleur"] .chip', root).forEach(c => { c.style.borderColor = c.classList.contains('on') ? 'var(--text)' : c.dataset.v; });
      refreshAv();
    });
    $('[name="prenom"]', root).addEventListener('input', refreshAv);
    $('#kid-photo', root).addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try { photo = await readPhoto(f); refreshAv(); } catch { toast('Cette photo ne peut pas être lue'); }
    });
    $('#kid-nophoto', root).addEventListener('click', () => { photo = ''; refreshAv(); });
    const del = $('#kid-del', root);
    if (del) del.addEventListener('click', async () => { await closeSheet(); deleteKid(id); });
    $('form', root).addEventListener('submit', async e => {
      e.preventDefault();
      const suivi = Object.fromEntries(TRACK.map(([w]) => [w, !!$(`[data-chips="suivi"] .chip.on[data-v="${w}"]`, root)]));
      const rec = {
        ...(d || {}), type: 'enfant',
        prenom: val(root, 'prenom') || 'Bébé',
        genre: chipValue(root, 'genre') || '',
        couleur: chipValue(root, 'couleur') || k.couleur,
        photo, suivi,
        intervalleH: num(chipValue(root, 'iv')) || 3,
        laitDefaut: chipValue(root, 'lait') || ''
      };
      const nid = id || newId('enfant');
      if (!d) { rec.ordre = (Math.max(0, ...kids().map(x => x.ordre || 0)) + 1); rec.createdAt = Date.now(); }
      saveDoc(nid, rec);
      localStorage.setItem(LS_KID, nid);
      await closeSheet();
      toast(d ? 'Enregistré' : `${rec.prenom} ajouté${rec.genre === 'fille' ? 'e' : ''} ✓`);
      render();
    });
  });
}

async function deleteKid(id) {
  const k = state.docs.get(id);
  if (!k) return;
  if (kids().length <= 1) { toast('Il faut garder au moins un enfant'); return; }
  const mine = Array.from(state.docs.values()).filter(d => !['enfant', 'stock', 'etat', 'meta'].includes(d.type) && kidIdOf(d) === id);
  const ok = await confirmSheet({
    title: `Supprimer ${esc(kidName(k))} ?`,
    html: `<div class="danger-box">${esc(kidName(k))} et tout son historique (${mine.length} enregistrement${mine.length > 1 ? 's' : ''}) seront effacés sur les deux téléphones.</div><p class="hint">Pensez à exporter une sauvegarde avant, si besoin.</p>`,
    yes: 'Oui, supprimer'
  });
  if (!ok) return;
  await applyOps([...mine.map(d => ['del', d.id]), ['del', id], ['del', 'etat-' + id]]).catch(() => {});
  localStorage.removeItem(LS_KID);
  toast('Supprimé');
  location.hash = '#/';
  render();
}

function askWhoAmI() {
  const g = guessMe();
  openSheet(`<h2>Ce téléphone est celui de…</h2><p class="muted">Pour savoir qui a noté quoi.</p>
    <div class="actions">
      <button class="btn ${g === 'Anthony' ? 'btn-primary' : ''} btn-big" data-me="Anthony">Anthony</button>
      <button class="btn ${g === 'Léa' ? 'btn-primary' : ''} btn-big" data-me="Léa">Léa</button>
    </div>`, root => {
    $$('[data-me]', root).forEach(b => b.addEventListener('click', () => { localStorage.setItem(LS_ME, b.dataset.me); closeSheet(); render(); }));
  });
  sheetOnClose = () => { if (!me()) localStorage.setItem(LS_ME, g); };
}

// ---------- Ajout rapide par adresse (pour Aurum ou un raccourci) ----------
// Exemple : …/bebe/?ajout=bibi&ml=150&heure=19:30&enfant=Lou&par=Aurum
// L'adresse est nettoyée tout de suite : recharger la page n'ajoute pas deux fois.

function parseHeure(v) {
  if (!v) return Date.now();
  const s = String(v).trim().toLowerCase();
  const m = s.match(/^(\d{1,2})\s*[h:]\s*(\d{0,2})$/);
  if (m) {
    const d = new Date();
    d.setHours(Number(m[1]), Number(m[2] || 0), 0, 0);
    let t = d.getTime();
    if (t > Date.now() + HOUR) t -= DAY;   // « 23 h 30 » noté à 1 h du matin = hier soir
    return t;
  }
  return ms(s) || Date.now();
}
let quickTaken = false;
function takeQuickAdd() {
  if (quickTaken) return;
  quickTaken = true;
  const p = new URLSearchParams(location.search);
  const what = norm(p.get('ajout'));
  if (!what) return;
  const url = new URL(location.href);
  ['ajout', 'ml', 'heure', 'enfant', 'par', 'kind', 'valeur', 'nom', 'dose', 'poids', 'taille', 'titre', 'lieu', 'notes', 'qui', 'id'].forEach(k => url.searchParams.delete(k));
  history.replaceState(history.state, '', url);
  const kidName_ = p.get('enfant');
  const kid = kidName_ ? (kids().find(k => norm(k.prenom) === norm(kidName_) || k.id === kidName_) || currentKid()) : currentKid();
  if (!kid) return;
  localStorage.setItem(LS_KID, kid.id);
  const source = cleanSource(p.get('par')) || me() || guessMe();
  const at = parseHeure(p.get('heure'));
  const notes = (p.get('notes') || '').slice(0, 300);
  const base = { enfant: kid.id, source, createdAt: Date.now(), notes };
  // Identifiant facultatif fourni par l'appelant : le même lien ouvert deux fois n'ajoute qu'une fois.
  const given = (p.get('id') || '').replace(/[^\w-]/g, '').slice(0, 60);
  const idFor = pre => given ? `${pre}-${given}` : newId(pre);
  let msg = '';
  if (what === 'bibi') {
    const ml = num(p.get('ml'));
    saveDoc(idFor('bibi'), { ...base, type: 'bibi', at, ml, reste: null, lait: kid.laitDefaut || '', qui: p.get('qui') || (source === 'Aurum' ? '' : source) });
    msg = `🍼 Bibi${ml ? ' de ' + ml + ' ml' : ''} noté à ${fmtTime(at)}`;
  } else if (['caca', 'pipi', 'couche', 'les2'].includes(what)) {
    const kind = what === 'couche' || what === 'les2' ? 'les2' : what;
    saveDoc(idFor('couche'), { ...base, type: 'couche', at, kind, couleur: '', consistance: '' });
    msg = `${kind === 'pipi' ? '💧 Pipi' : '💩 Caca'} noté à ${fmtTime(at)}`;
  } else if (what === 'dort' || what === 'dodo') {
    if (!openSleep(kid.id)) { const h = new Date(at).getHours(); saveDoc(idFor('sommeil'), { ...base, type: 'sommeil', debut: at, fin: null, kind: h >= 19 || h < 6 ? 'nuit' : 'sieste' }); }
    msg = `😴 ${kidName(kid)} dort depuis ${fmtTime(at)}`;
  } else if (what === 'reveil' || what === 'reveille') {
    const o = openSleep(kid.id);
    if (o) patchDoc(o.id, { fin: at });
    msg = o ? `☀️ Réveil noté à ${fmtTime(at)}` : '';
  } else if (what === 'temperature') {
    const v = num(p.get('valeur'));
    if (v) { saveDoc(idFor('temp'), { ...base, type: 'temperature', at, valeur: v }); msg = `🌡️ ${nf.format(v)} °C noté`; }
  } else if (what === 'medicament') {
    const n = (p.get('nom') || '').slice(0, 80);
    if (n) { saveDoc(idFor('med'), { ...base, type: 'medicament', at, nom: n, dose: (p.get('dose') || '').slice(0, 80) }); msg = `💊 ${n} noté`; }
  } else if (what === 'poids' || what === 'taille' || what === 'mesure') {
    const poids = num(p.get('poids')), taille = num(p.get('taille'));
    if (poids != null || taille != null) { saveDoc(idFor('mesure'), { ...base, type: 'mesure', at, poids, taille }); msg = '📏 Mesure notée'; }
  } else if (what === 'rdv') {
    saveDoc(idFor('rdv'), { ...base, type: 'rdv', at, kind: ['pediatre', 'vaccin'].includes(norm(p.get('kind'))) ? norm(p.get('kind')) : 'autre', titre: (p.get('titre') || '').slice(0, 120), lieu: (p.get('lieu') || '').slice(0, 120), rappelH: 24, compteRendu: '', fait: false });
    msg = '📅 Rendez-vous noté';
  }
  if (msg) toast(msg + (source === 'Aurum' ? ' (par Aurum)' : ''), 4000);
}

// ---------- Sauvegarde (export / import JSON) ----------

async function exportData() {
  const docs = {};
  state.docs.forEach((d, id) => { const { id: _, ...rest } = d; docs[id] = rest; });
  const payload = { app: 'bebe-au-quotidien', version: 1, exporte: new Date().toISOString(), docs };
  const text = JSON.stringify(payload, null, 1);
  const name = `bebe-${todayStr()}.json`;
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Sauvegarde Bébé' }); return; } catch (e) { if (e.name === 'AbortError') return; }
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
  try { payload = JSON.parse(await file.text()); } catch { toast('Ce fichier n\'est pas une sauvegarde Bébé'); return; }
  if (!payload || payload.app !== 'bebe-au-quotidien' || typeof payload.docs !== 'object') { toast('Ce fichier n\'est pas une sauvegarde Bébé'); return; }
  const docs = Object.entries(payload.docs).filter(([id, d]) => id && !id.includes('/') && d && typeof d === 'object' && typeof d.type === 'string');
  const nKids = docs.filter(([, d]) => d.type === 'enfant').length;
  const nRec = docs.filter(([, d]) => !['enfant', 'stock', 'etat', 'meta'].includes(d.type)).length;
  const when = payload.exporte ? dateFmt.format(new Date(payload.exporte)) : '?';
  const ok = await confirmSheet({
    title: 'Remettre cette sauvegarde ?',
    html: `<p>Sauvegarde du <b>${esc(when)}</b> : ${nKids} enfant${nKids > 1 ? 's' : ''}, ${nRec} enregistrement${nRec > 1 ? 's' : ''}.</p>
      <div class="danger-box">Les données actuelles seront <b>remplacées</b> par celles du fichier, sur les deux téléphones.</div>`,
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
    localStorage.removeItem(LS_KID);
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
  const kid = currentKid();
  if (!kid && !['kid-add', 'nuit-toggle', 'code-copy', 'code-change', 'export'].includes(act)) return;
  switch (act) {
    case 'kid-pick': localStorage.setItem(LS_KID, id); render(); break;
    case 'kid-add': kidSheet(null); break;
    case 'kid-edit': kidSheet(id); break;
    case 'bibi-add': bibiSheet(null); break;
    case 'couche-add': coucheSheet(null, el.dataset.kind); break;
    case 'sleep-toggle': sleepToggle(); break;
    case 'sleep-add': await closeSheet(); sleepSheet(null); break;
    case 'sante-quick': santeQuick(); break;
    case 'temp-add': await closeSheet(); tempSheet(null); break;
    case 'med-add': await closeSheet(); medSheet(null, el.dataset.nom); break;
    case 'mesure-add': await closeSheet(); mesureSheet(null); break;
    case 'rdv-add': await closeSheet(); rdvSheet(null); break;
    case 'rdv-edit': rdvSheet(id); break;
    case 'edit': if (id) editEntry(id); break;
    case 'journal-more': state.journalDays += 14; render(); break;
    case 'stock-edit': stockSheet(); break;
    case 'stock-step': {
      const st = state.docs.get('stock') || {};
      const k = el.dataset.k;
      const cur = num(st[k]);
      const next = Math.max(0, (cur ?? 0) + Number(el.dataset.n));
      saveDoc('stock', { ...st, type: 'stock', [k]: next });
      break;
    }
    case 'shop-add': addToShopping(true); break;
    case 'print': window.print(); break;
    case 'resume-share': {
      const text = resumeText(kid, Number(el.dataset.days) || 7);
      if (navigator.share) { try { await navigator.share({ title: 'Résumé ' + kidName(kid), text }); } catch { /* annulé */ } }
      else { try { await navigator.clipboard.writeText(text); toast('Résumé copié ✓'); } catch { toast('Impossible de partager ici'); } }
      break;
    }
    case 'nuit-toggle': {
      const on = document.documentElement.dataset.nuit === '1';
      localStorage.setItem(LS_NUIT, on ? 'off' : 'on');
      render();
      if (!state.family) applyNuit();
      break;
    }
    case 'export': exportData(); break;
    case 'code-copy':
      try { await navigator.clipboard.writeText(state.family); toast('Code copié ✓'); }
      catch { toast('Code : ' + state.family, 5000); }
      break;
    case 'code-change': {
      const ok = await confirmSheet({
        title: 'Changer de code familial ?',
        html: `<p>Rien n'est effacé : tout reste rangé sous le code <b>${esc(state.family)}</b>. Notez-le pour pouvoir revenir !</p>`,
        yes: 'Oui, changer de code', danger: false
      });
      if (ok) {
        localStorage.removeItem(LS_FAMILY);
        localStorage.removeItem(LS_KID);
        const url = new URL(location.href);
        url.searchParams.delete('famille');
        url.hash = '';
        location.replace(url);
      }
      break;
    }
  }
});

// Réglages : choix par puces enregistrés tout de suite.
document.addEventListener('chipchange', e => {
  if (e.target.closest('#sheet')) return;
  const name = e.detail && e.detail.name;
  const v = chipValue(document, name);
  if (name === 'me' && v) { localStorage.setItem(LS_ME, v); toast('C\'est noté'); }
  if (name === 'nuit' && v) { localStorage.setItem(LS_NUIT, v); render(); }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'import-file' && t.files[0]) { importData(t.files[0]); t.value = ''; }
});

// « Il y a 2 h 10 » reste juste : on rafraîchit chaque minute (sauf si une fenêtre est ouverte).
setInterval(() => { if ($('#sheet').hidden && state.ready) render(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#sheet').hidden && state.ready) render(); });

// ---------- Démarrage ----------

function showJoin() {
  $('#screen-main').hidden = true;
  $('#screen-join').hidden = false;
  const found = ['courses.famille', 'garage.famille'].map(k => normalizeCode(localStorage.getItem(k))).find(c => c.length >= 6);
  if (found) {
    $('#join-suggest').innerHTML = `<div class="card" style="text-align:left;margin-top:18px">
      <p style="margin-top:0">Code trouvé sur ce téléphone :</p>
      <div class="code-display">${esc(found)}</div>
      <button class="btn btn-primary btn-big" id="btn-use-found">Utiliser ce code</button></div>`;
    $('#btn-use-found').addEventListener('click', () => startApp(found));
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
  startApp(code);
});
$('#btn-create').addEventListener('click', async () => {
  const code = generateCode();
  const ok = await confirmSheet({
    title: 'Créer un nouveau code ?',
    html: `<p>Votre code sera :</p><div class="code-display">${esc(code)}</div>
      <p class="hint">Si vous avez déjà un code pour la liste de courses, utilisez plutôt celui-là : vous partagerez tout avec le même code.</p>`,
    yes: 'Créer ce code', danger: false
  });
  if (ok) startApp(code);
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

(function init() {
  applyNuit();
  const fromLink = normalizeCode(params.get('famille'));
  const stored = normalizeCode(localStorage.getItem(LS_FAMILY));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let code = null;
  if (fromLink.length >= 6 && stored.length >= 6) code = standalone ? stored : fromLink;
  else if (fromLink.length >= 6) code = fromLink;
  else if (stored.length >= 6) code = stored;
  if (code) startApp(code);
  else showJoin();
})();

