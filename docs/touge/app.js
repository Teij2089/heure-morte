// Touge — journal de bord des cols, partagé entre potes.
// Données : Firestore groupes/<CODE>/touge/<id> (projet liste-courses-867a9), un document par élément :
//   type 'profil'  → un pote (pseudo, voitures, uids des téléphones autorisés à modifier ses runs)
//   type 'col'     → un col (infos, position, photo, notes, votes « préféré »)
//   type 'run'     → un passage chronométré (pilote, voiture, sens, conditions, temps, notes virage par virage)
//   type 'sortie'  → un souvenir de sortie (titre, date, cols, récit)
//   type 'photo'   → une photo rattachée à une sortie
//   type 'meta'    → marque « cols de départ déjà ajoutés »
// Rappel : c'est un carnet de bord et un comparateur de temps personnels, pas un outil de course sur route ouverte.

import { firebaseConfig } from './firebase-config.js';

// ---------- Petits outils ----------

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const newId = p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const num = v => { if (v === '' || v == null) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtDate = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return isNaN(d) ? s : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); };
const fmtNum = n => n == null ? '—' : Number(n).toLocaleString('fr-FR');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** 272 → « 4:32 » ; 272.4 → « 4:32.4 » */
function fmtTime(t) {
  if (t == null || !isFinite(t)) return '—';
  const tenths = Math.round(t * 10);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  const d = tenths % 10;
  return `${m}:${String(s).padStart(2, '0')}${d ? '.' + d : ''}`;
}
const fmtGap = g => g <= 0.05 ? '—' : '+' + fmtTime(g);

const LS = { code: 'touge.code', profil: 'touge.profil', theme: 'touge.theme' };
const SENS = { montee: 'Montée', descente: 'Descente' };
const COND = { sec: 'Sec', mouille: 'Mouillé', neige: 'Neige' };
const MOMENT = { jour: 'Jour', nuit: 'Nuit' };
const COND_ICON = { sec: '☀️', mouille: '🌧️', neige: '❄️' };
const PRUDENCE = 'Roulez prudemment, respectez le code de la route.';

// Voitures d'Anthony, proposées automatiquement quand il crée son profil.
const ANTHONY_VOITURES = ['Subaru WRX', 'Nissan 350Z', 'Mazda RX-8', 'BMW E61 diesel'];

// Cols célèbres « à découvrir », ajoutés une seule fois par groupe. Valeurs approximatives à vérifier.
const HIVER = 'Souvent fermé l\'hiver : vérifier l\'ouverture de la route avant de partir.';
const SEED_COLS = [
  { id: 'col_galibier', nom: 'Col du Galibier', altitude: 2642, depart: 'Valloire', arrivee: 'Col du Galibier', km: 18, denivele: 1245, region: 'Savoie (73) / Hautes-Alpes (05)', lat: 45.0641, lng: 6.4078, notes: HIVER },
  { id: 'col_iseran', nom: 'Col de l\'Iseran', altitude: 2764, depart: 'Val-d\'Isère', arrivee: 'Col de l\'Iseran', km: 16, denivele: 915, region: 'Savoie (73)', lat: 45.4170, lng: 7.0306, notes: HIVER },
  { id: 'col_tourmalet', nom: 'Col du Tourmalet', altitude: 2115, depart: 'Luz-Saint-Sauveur', arrivee: 'Col du Tourmalet', km: 19, denivele: 1405, region: 'Hautes-Pyrénées (65)', lat: 42.9086, lng: 0.1453, notes: HIVER },
  { id: 'col_ventoux', nom: 'Mont Ventoux', altitude: 1910, depart: 'Bédoin', arrivee: 'Sommet du Ventoux', km: 21.5, denivele: 1610, region: 'Vaucluse (84)', lat: 44.1739, lng: 5.2789, notes: 'Partie haute souvent fermée l\'hiver. Beaucoup de cyclistes : prudence et distance de sécurité.' },
  { id: 'col_turini', nom: 'Col de Turini', altitude: 1607, depart: 'La Bollène-Vésubie', arrivee: 'Col de Turini', km: 15, denivele: 920, region: 'Alpes-Maritimes (06)', lat: 43.9775, lng: 7.3919, notes: 'Mythique pour ses épingles. Route étroite, verglas fréquent l\'hiver.' },
  { id: 'col_aspin', nom: 'Col d\'Aspin', altitude: 1490, depart: 'Arreau', arrivee: 'Col d\'Aspin', km: 12, denivele: 780, region: 'Hautes-Pyrénées (65)', lat: 42.9431, lng: 0.3283, notes: 'Animaux en liberté sur la route en été.' },
  { id: 'col_soulor', nom: 'Col du Soulor', altitude: 1474, depart: 'Arrens-Marsous', arrivee: 'Col du Soulor', km: 7.5, denivele: 595, region: 'Hautes-Pyrénées (65)', lat: 42.9592, lng: -0.2592, notes: 'Enchaînement possible avec le col d\'Aubisque.' },
  { id: 'col_bonette', nom: 'Col de la Bonette', altitude: 2715, depart: 'Jausiers', arrivee: 'Col de la Bonette', km: 23, denivele: 1500, region: 'Alpes-de-Haute-Provence (04) / Alpes-Maritimes (06)', lat: 44.3214, lng: 6.8072, notes: HIVER },
  { id: 'col_schlucht', nom: 'Col de la Schlucht', altitude: 1139, depart: 'Munster', arrivee: 'Col de la Schlucht', km: 17, denivele: 760, region: 'Vosges (88) / Haut-Rhin (68)', lat: 48.0636, lng: 7.0222, notes: 'Accès à la route des Crêtes (fermée l\'hiver).' },
  { id: 'col_peyrol', nom: 'Pas de Peyrol (Puy Mary)', altitude: 1589, depart: '', arrivee: 'Pas de Peyrol', km: null, denivele: null, region: 'Cantal (15)', lat: 45.1092, lng: 2.6747, notes: HIVER },
  { id: 'col_colombier', nom: 'Col du Grand Colombier', altitude: 1501, depart: 'Culoz', arrivee: 'Col du Grand Colombier', km: 18, denivele: 1250, region: 'Ain (01)', lat: 45.9008, lng: 5.7619, notes: 'Pentes très raides côté Culoz.' },
  { id: 'col_bavella', nom: 'Col de Bavella', altitude: 1218, depart: '', arrivee: 'Col de Bavella', km: null, denivele: null, region: 'Corse-du-Sud (2A)', lat: 41.7946, lng: 9.2265, notes: 'Route étroite, cochons et vaches sur la chaussée.' }
];

// ---------- État ----------

const params = new URLSearchParams(location.search);
const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) && params.get('local') !== '1';

const state = {
  code: localStorage.getItem(LS.code) || '',
  profilId: localStorage.getItem(LS.profil) || '',
  uid: '',
  docs: new Map(),
  loaded: false,
  backend: null,
  status: 'offline',
  colsFilter: 'tous',
  colsSort: 'nom',
  colsSearch: '',
  runsFilter: 'tous',
  board: {},              // filtres du classement, par col
  mapFilter: 'tous',
  map: null,
  mapLayer: null,
  placing: false,
  pendingRender: false
};

const all = type => [...state.docs.values()].filter(d => d.type === type);
const cols = () => all('col');
const runs = () => all('run');
const profils = () => all('profil').sort((a, b) => norm(a.pseudo).localeCompare(norm(b.pseudo)));
const sorties = () => all('sortie').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
const photosOf = sid => all('photo').filter(p => p.sortieId === sid).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
const getDoc = id => state.docs.get(id);
const me = () => getDoc(state.profilId);
const pseudoOf = pid => getDoc(pid)?.pseudo || 'Ancien membre';
const runsOfCol = cid => runs().filter(r => r.colId === cid);
const isMine = run => run.profilId === state.profilId;
const colDone = cid => runs().some(r => r.colId === cid);
const votesOf = col => Object.entries(col.votes || {}).filter(([, v]) => v).map(([k]) => k);
const sortRuns = list => list.slice().sort((a, b) => (a.temps ?? Infinity) - (b.temps ?? Infinity) || (a.createdAt || 0) - (b.createdAt || 0));
const sortRecent = list => list.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
function bestOf(cid, sens) { return sortRuns(runsOfCol(cid).filter(r => r.sens === sens))[0] || null; }

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

const strip = ({ id, ...rest }) => rest;

async function createFirebaseBackend(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig, 'touge');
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
  const user = await new Promise((resolve, reject) => {
    let tried = false;
    const unsub = fb.onAuthStateChanged(auth, u => {
      if (u) { unsub(); resolve(u); return; }
      if (tried) return;
      tried = true;
      fb.signInAnonymously(auth).catch(err => { unsub(); reject(err); });
    });
  });

  const col = fb.collection(db, 'groupes', code, 'touge');
  const fail = err => { h.onError(err); };
  const unsub = fb.onSnapshot(col, { includeMetadataChanges: true }, snap => {
    const docs = new Map();
    snap.forEach(d => docs.set(d.id, { id: d.id, ...d.data() }));
    h.onDocs(docs, !snap.metadata.fromCache);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, fail);

  return {
    kind: 'firebase',
    uid: user.uid,
    // Les promesses ne sont pas attendues par l'interface : hors ligne, l'écriture part à la reconnexion.
    set: (id, data) => fb.setDoc(fb.doc(col, id), strip({ ...data, updatedAt: Date.now() })).catch(fail),
    update: (id, patch) => fb.updateDoc(fb.doc(col, id), { ...patch, updatedAt: Date.now() }).catch(fail),
    del: id => fb.deleteDoc(fb.doc(col, id)).catch(fail),
    close: () => unsub()
  };
}

function createLocalBackend(code, h) {
  const key = 'touge.local.' + code;
  const load = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  let data = load();
  const emit = () => { h.onDocs(new Map(Object.entries(data).map(([id, d]) => [id, { ...d, id }])), true); h.onStatus('demo'); };
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { toast('Mode test : plus de place sur ce navigateur'); }
    emit();
  };
  const onStorage = e => { if (e.key === key) { data = load(); emit(); } };
  window.addEventListener('storage', onStorage);
  setTimeout(emit, 0);
  let uid = localStorage.getItem('touge.localUid');
  if (!uid) { uid = newId('local'); localStorage.setItem('touge.localUid', uid); }
  return {
    kind: 'local',
    uid,
    set: async (id, d) => { data[id] = strip({ ...d, updatedAt: Date.now() }); save(); },
    update: async (id, patch) => {
      if (!data[id]) return;
      Object.entries({ ...patch, updatedAt: Date.now() }).forEach(([k, v]) => {
        const parts = k.split('.');
        let o = data[id];
        parts.slice(0, -1).forEach(p => { o[p] = o[p] && typeof o[p] === 'object' ? o[p] : {}; o = o[p]; });
        o[parts.at(-1)] = v;
      });
      save();
    },
    del: async id => { delete data[id]; save(); },
    close: () => window.removeEventListener('storage', onStorage)
  };
}

let seeding = false;
function seedIfNeeded(fromServer) {
  if (!fromServer || seeding || state.docs.has('meta')) return;
  seeding = true;
  const now = Date.now();
  SEED_COLS.forEach(({ id, ...c }, i) => {
    if (state.docs.has(id)) return;
    state.backend.set(id, {
      type: 'col', epingles: null, difficulte: null, photo: '', votes: {}, creePar: '', seed: true,
      ...c, createdAt: now + i
    });
  });
  state.backend.set('meta', { type: 'meta', seeded: true, createdAt: now });
}

function friendlyError(err) {
  const code = (err && (err.code || err.message)) || '';
  if (/permission-denied|insufficient permissions/i.test(code)) {
    return 'Firebase a refusé l\'enregistrement. Soit les règles Firestore de Touge ne sont pas encore publiées (fichier touge/firestore.rules), soit tu essaies de modifier le run d\'un autre pote.';
  }
  if (/admin-restricted-operation|operation-not-allowed/.test(code)) return 'La connexion anonyme est désactivée dans Firebase.';
  if (/network-request-failed|unavailable/.test(code)) return 'Pas de connexion internet. Tout est gardé sur le téléphone et partira au retour du réseau.';
  if (/resource-exhausted|too large|exceeds the maximum/i.test(code)) return 'C\'est trop lourd (photo ?). Essaie avec une autre photo.';
  return 'Problème de synchronisation : ' + code;
}

function showBanner(msg, red) {
  const b = $('#banner');
  if (!msg) { b.hidden = true; return; }
  b.textContent = msg;
  b.classList.toggle('red', !!red);
  b.hidden = false;
}

async function startBackend() {
  if (state.backend) { state.backend.close(); state.backend = null; }
  state.docs = new Map();
  state.loaded = false;
  seeding = false;
  const handlers = {
    onDocs: (docs, fromServer) => {
      state.docs = docs;
      state.loaded = true;
      seedIfNeeded(fromServer);
      if (fromServer) showBanner('');
      onData();
    },
    onStatus: s => { state.status = s; const el = $('#sync'); if (el) el.outerHTML = syncHtml(); },
    onError: err => { console.error(err); showBanner(friendlyError(err), true); }
  };
  try {
    state.backend = isConfigured ? await createFirebaseBackend(state.code, handlers) : createLocalBackend(state.code, handlers);
  } catch (err) {
    console.error(err);
    showBanner(friendlyError(err), true);
    state.backend = createLocalBackend(state.code, handlers);
    toast('Mode test : données gardées sur ce téléphone');
  }
  state.uid = state.backend.uid;
}

function syncHtml() {
  const s = state.status;
  const label = { ok: 'À jour', pending: 'Envoi en cours…', offline: 'Hors ligne', demo: 'Mode test (local)' }[s] || '';
  return `<span id="sync" class="sync"><span class="sync-dot ${s}"></span>${label}</span>`;
}

// ---------- Écrans ----------

function showScreen(id) {
  ['screen-join', 'screen-who', 'screen-main'].forEach(s => { $('#' + s).hidden = s !== id; });
}

function onData() {
  if (!$('#screen-who').hidden) { renderWho(); return; }
  if ($('#screen-main').hidden) return;
  // Pas de nouvel affichage pendant une saisie dans la page (recherche) : on attend la fin.
  const a = document.activeElement;
  if (a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) { state.pendingRender = true; return; }
  if (currentRoute().name === 'carte' && state.map) { drawMarkers(); return; }
  render();
}

document.addEventListener('focusout', () => {
  if (state.pendingRender) setTimeout(() => {
    const a = document.activeElement;
    if (a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    state.pendingRender = false; render();
  }, 50);
});

function normalizeCode(v) { return String(v || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, ''); }
function generateCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const r = crypto.getRandomValues(new Uint32Array(6));
  r.forEach(n => { s += abc[n % abc.length]; });
  return 'TOUGE-' + s;
}

function initJoin() {
  const pre = normalizeCode(params.get('groupe'));
  if (pre) $('#join-code').value = pre;
  $('#form-join').addEventListener('submit', e => {
    e.preventDefault();
    const code = normalizeCode($('#join-code').value);
    if (code.length < 6) { $('#join-error').textContent = 'Le code doit faire au moins 6 caractères.'; $('#join-error').hidden = false; return; }
    joinGroup(code);
  });
  $('#btn-create').addEventListener('click', () => {
    const code = generateCode();
    openSheet(`
      <h2>Nouveau groupe</h2>
      <p>Voici le code de votre groupe. Envoie-le à tes potes : ils le tapent au premier lancement.</p>
      <div class="code-display">${esc(code)}</div>
      <div class="actions">
        <button class="btn btn-primary btn-big" data-ok>Créer le groupe avec ce code</button>
        <button class="btn btn-ghost btn-big" data-close>Annuler</button>
      </div>`, s => {
      $('[data-ok]', s).onclick = () => { closeSheet(); joinGroup(code); };
    });
  });
}

async function joinGroup(code) {
  state.code = code;
  localStorage.setItem(LS.code, code);
  $('#join-error').hidden = true;
  if (params.has('groupe')) history.replaceState(null, '', location.pathname + location.hash);
  await startBackend();
  routeStart();
}

function routeStart() {
  if (!state.code) { showScreen('screen-join'); return; }
  if (!state.profilId) { showScreen('screen-who'); renderWho(); return; }
  showScreen('screen-main');
  render();
}

// Étape 2 : choisir ou créer son profil.
let whoDraft = null;
function renderWho() {
  const box = $('#who-box');
  if (!whoDraft) whoDraft = { pseudo: '', voitures: [], autoAnthony: false };
  const existing = profils();
  const active = document.activeElement;
  if (box.innerHTML && active && box.contains(active) && /INPUT|TEXTAREA/.test(active.tagName)) return; // ne pas effacer la saisie en cours
  box.innerHTML = `
    <h1>Qui es-tu ?</h1>
    <p class="muted">Groupe <b class="num">${esc(state.code)}</b></p>
    ${existing.length ? `
      <div class="card">
        <div class="label">Tu as déjà un profil dans ce groupe ?</div>
        <div class="who-list">
          ${existing.map(p => `<button class="btn btn-secondary btn-big" data-claim="${esc(p.id)}">C'est moi : ${esc(p.pseudo)}</button>`).join('')}
        </div>
        <p class="hint">Pratique si tu changes de téléphone : tu retrouves tes runs et tu peux toujours les modifier.</p>
      </div>` : (state.loaded ? '' : '<p class="muted">Chargement du groupe…</p>')}
    <form id="form-who" class="card" autocomplete="off">
      <div class="label">${existing.length ? 'Nouveau dans le groupe' : 'Ton profil'}</div>
      <label class="label" for="who-pseudo">Ton pseudo</label>
      <input id="who-pseudo" class="input" maxlength="24" placeholder="ex. Anthony" value="${esc(whoDraft.pseudo)}">
      <label class="label">Tes voitures <span class="opt">(tu pourras en ajouter plus tard)</span></label>
      <div id="who-cars"></div>
      <button class="btn btn-primary btn-big" type="submit" style="margin-top:14px">C'est parti</button>
    </form>
    <button class="btn btn-ghost btn-big" id="who-back" type="button">Changer de code de groupe</button>
    <p class="prudence">${PRUDENCE}</p>`;
  const carsBox = $('#who-cars', box);
  const drawCars = () => { carsBox.innerHTML = carsEditor(whoDraft.voitures); bindCarsEditor(carsBox, whoDraft.voitures, drawCars); };
  drawCars();
  $('#who-pseudo', box).addEventListener('input', e => {
    whoDraft.pseudo = e.target.value;
    // Anthony : ses 4 voitures sont proposées d'office.
    if (/^\s*anthony\s*$/i.test(whoDraft.pseudo) && !whoDraft.voitures.length) {
      whoDraft.voitures.push(...ANTHONY_VOITURES);
      drawCars();
      toast('Voitures d\'Anthony ajoutées');
    }
  });
  $$('[data-claim]', box).forEach(b => b.onclick = () => claimProfil(b.dataset.claim));
  $('#who-back', box).onclick = () => leaveGroup();
  $('#form-who', box).addEventListener('submit', e => {
    e.preventDefault();
    const pseudo = whoDraft.pseudo.trim();
    if (!pseudo) { toast('Choisis un pseudo'); return; }
    const twin = existing.find(p => norm(p.pseudo) === norm(pseudo));
    if (twin) {
      confirmSheet('Ce pseudo existe déjà', `« ${twin.pseudo} » est déjà dans le groupe. Si c'est toi, reprends ce profil.`, 'C\'est moi, reprendre ce profil').then(ok => { if (ok) claimProfil(twin.id); });
      return;
    }
    const id = newId('p');
    state.backend.set(id, { type: 'profil', pseudo, voitures: whoDraft.voitures.filter(Boolean), uids: [state.uid], createdAt: Date.now() });
    setProfil(id);
  });
}

function carsEditor(list) {
  return `${list.map((c, i) => `
    <div class="car-edit"><input class="input" data-car="${i}" value="${esc(c)}" maxlength="40" aria-label="Voiture ${i + 1}"><button type="button" data-rmcar="${i}" aria-label="Retirer">✕</button></div>`).join('')}
    <div class="car-edit"><input class="input" data-newcar placeholder="ex. Toyota AE86" maxlength="40" aria-label="Nouvelle voiture"><button type="button" data-addcar aria-label="Ajouter">＋</button></div>`;
}
function bindCarsEditor(box, list, redraw) {
  $$('[data-car]', box).forEach(inp => inp.oninput = () => { list[+inp.dataset.car] = inp.value; });
  $$('[data-rmcar]', box).forEach(b => b.onclick = () => { list.splice(+b.dataset.rmcar, 1); redraw(); });
  const add = () => { const v = $('[data-newcar]', box).value.trim(); if (!v) return; list.push(v); redraw(); $('[data-newcar]', box).focus(); };
  $('[data-addcar]', box).onclick = add;
  $('[data-newcar]', box).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  // Une voiture tapée mais pas encore ajoutée est quand même gardée à l'enregistrement.
  $('[data-newcar]', box).onchange = add;
}

function claimProfil(pid) {
  const p = getDoc(pid);
  if (!p) return;
  const uids = Array.isArray(p.uids) ? p.uids : [];
  if (!uids.includes(state.uid)) state.backend.update(pid, { uids: [...uids, state.uid] });
  setProfil(pid);
  toast(`Salut ${p.pseudo} !`);
}

function setProfil(pid) {
  state.profilId = pid;
  localStorage.setItem(LS.profil, pid);
  whoDraft = null;
  showScreen('screen-main');
  if (!location.hash || location.hash === '#/') location.hash = '#/cols'; else render();
}

function leaveGroup() {
  if (state.backend) state.backend.close();
  state.backend = null;
  localStorage.removeItem(LS.code);
  localStorage.removeItem(LS.profil);
  state.code = ''; state.profilId = '';
  state.docs = new Map();
  whoDraft = null;
  $('#join-code').value = '';
  showScreen('screen-join');
}

// ---------- Routeur ----------

function currentRoute() {
  const parts = (location.hash || '#/cols').replace(/^#\/?/, '').split('/');
  return { name: parts[0] || 'cols', id: decodeURIComponent(parts[1] || '') };
}

window.addEventListener('hashchange', () => { if (!$('#screen-main').hidden) { closeSheet(); render(); window.scrollTo(0, 0); } });

function render() {
  state.pendingRender = false;
  const r = currentRoute();
  const tab = { col: 'cols', profil: 'equipe', reglages: 'equipe', souvenir: 'souvenirs' }[r.name] || r.name;
  $$('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  if (r.name !== 'carte' && state.map) { state.map.remove(); state.map = null; state.placing = false; }
  const view = $('#view');
  const views = { cols: viewCols, col: viewCol, carte: viewCarte, runs: viewRuns, souvenirs: viewSouvenirs, souvenir: viewSouvenir, equipe: viewEquipe, profil: viewProfil, reglages: viewReglages };
  (views[r.name] || viewCols)(view, r.id);
}

// ---------- Vue : liste des cols ----------

function diffHtml(n) {
  if (!n) return '<span class="muted small">à noter</span>';
  return `<span class="diff" aria-label="Difficulté ${n} sur 5">${'●'.repeat(n)}<span class="off">${'●'.repeat(5 - n)}</span></span>`;
}

const RIDGE = '<svg class="ridge" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30 L0 22 L14 12 L22 17 L36 4 L48 15 L58 9 L70 18 L82 7 L100 20 L100 30 Z" fill="currentColor"/></svg>';

function colCard(c) {
  const done = colDone(c.id);
  const bm = bestOf(c.id, 'montee'), bd = bestOf(c.id, 'descente');
  const votes = votesOf(c).length;
  return `<a class="col-card" href="#/col/${encodeURIComponent(c.id)}">
    <div class="col-photo">${c.photo ? `<img src="${c.photo}" alt="" loading="lazy">` : `<span style="color:var(--line)">${RIDGE}</span>`}
      <span class="col-status ${done ? 'fait' : ''}">${done ? '✓ Fait' : 'À découvrir'}</span>
      ${votes ? `<span class="col-fav">♥ ${votes}</span>` : ''}
    </div>
    <div class="col-body">
      <div class="col-name">${esc(c.nom)}</div>
      <div class="col-sub">${esc(c.region || 'Région ?')}${c.altitude ? ` · ${fmtNum(c.altitude)} m` : ''}</div>
      <div class="col-stats">${c.km != null ? `<span>${fmtNum(c.km)} km</span>` : ''}${c.denivele != null ? `<span>↗ ${fmtNum(c.denivele)} m</span>` : ''}${c.epingles != null ? `<span>${c.epingles} épingles</span>` : ''}<span>${diffHtml(c.difficulte)}</span></div>
      ${bm || bd ? `<div class="col-best">${bm ? `⬆ <b>${fmtTime(bm.temps)}</b> ${esc(pseudoOf(bm.profilId))}` : ''}${bm && bd ? ' · ' : ''}${bd ? `⬇ <b>${fmtTime(bd.temps)}</b> ${esc(pseudoOf(bd.profilId))}` : ''}</div>` : ''}
    </div>
  </a>`;
}

function viewCols(view) {
  const q = norm(state.colsSearch);
  let list = cols().filter(c => !q || norm(`${c.nom} ${c.region} ${c.depart} ${c.arrivee}`).includes(q));
  if (state.colsFilter === 'faits') list = list.filter(c => colDone(c.id));
  if (state.colsFilter === 'todo') list = list.filter(c => !colDone(c.id));
  if (state.colsFilter === 'favoris') list = list.filter(c => votesOf(c).length);
  const sorters = {
    nom: (a, b) => norm(a.nom).localeCompare(norm(b.nom)),
    region: (a, b) => norm(a.region).localeCompare(norm(b.region)) || norm(a.nom).localeCompare(norm(b.nom)),
    runs: (a, b) => runsOfCol(b.id).length - runsOfCol(a.id).length || norm(a.nom).localeCompare(norm(b.nom)),
    favoris: (a, b) => votesOf(b).length - votesOf(a).length || norm(a.nom).localeCompare(norm(b.nom))
  };
  list.sort(sorters[state.colsFilter === 'favoris' ? 'favoris' : state.colsSort] || sorters.nom);
  const top = cols().filter(c => votesOf(c).length).sort(sorters.favoris).slice(0, 3);
  const nbDone = cols().filter(c => colDone(c.id)).length;
  view.innerHTML = `
    <div class="page-head"><h1 class="page-title"><span class="jp">峠</span>Nos cols</h1>${syncHtml()}</div>
    <p class="muted" style="margin:-8px 2px 12px">${nbDone} fait${nbDone > 1 ? 's' : ''} sur ${cols().length} · ${runs().length} run${runs().length > 1 ? 's' : ''} dans le groupe</p>
    ${top.length && state.colsFilter === 'tous' && !q ? `
      <div class="card" style="margin-bottom:12px"><b>♥ Les préférés du groupe</b>
        <div class="list" style="margin-top:8px">${top.map((c, i) => `<a class="item" href="#/col/${encodeURIComponent(c.id)}" style="padding:8px 12px"><div class="item-top"><span>${['🥇', '🥈', '🥉'][i]} <b>${esc(c.nom)}</b></span><span class="muted">♥ ${votesOf(c).length}</span></div></a>`).join('')}</div>
      </div>` : ''}
    <input class="input search" id="cols-search" type="search" placeholder="🔎 Chercher un col, une région…" value="${esc(state.colsSearch)}">
    <div class="chips chips-small" style="margin-bottom:8px">
      ${[['tous', 'Tous'], ['faits', 'Faits'], ['todo', 'À découvrir'], ['favoris', '♥ Préférés']].map(([k, l]) => `<button class="chip ${state.colsFilter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}
    </div>
    ${state.colsFilter !== 'favoris' ? `<div class="chips chips-small" style="margin-bottom:12px"><span class="muted small" style="align-self:center">Trier :</span>
      ${[['nom', 'Nom'], ['region', 'Région'], ['runs', 'Runs']].map(([k, l]) => `<button class="chip ${state.colsSort === k ? 'on' : ''}" data-s="${k}">${l}</button>`).join('')}
    </div>` : ''}
    <div class="cols">${list.map(colCard).join('') || `<div class="empty">${state.loaded ? 'Aucun col ici.' : 'Chargement…'}</div>`}</div>
    <p class="prudence">${PRUDENCE}</p>
    <button class="fab" id="fab-col">＋ Col</button>`;
  $('#cols-search').addEventListener('input', e => {
    state.colsSearch = e.target.value;
    const pos = e.target.selectionStart;
    viewCols(view);
    const s = $('#cols-search'); s.focus(); try { s.setSelectionRange(pos, pos); } catch {}
  });
  $$('[data-f]', view).forEach(b => b.onclick = () => { state.colsFilter = b.dataset.f; viewCols(view); });
  $$('[data-s]', view).forEach(b => b.onclick = () => { state.colsSort = b.dataset.s; viewCols(view); });
  $('#fab-col').onclick = () => colForm();
}

// ---------- Vue : fiche d'un col + classement ----------

function viewCol(view, id) {
  const c = getDoc(id);
  if (!c || c.type !== 'col') {
    view.innerHTML = `<a class="back" href="#/cols">‹ Cols</a><div class="empty">${state.loaded ? 'Ce col n\'existe plus.' : 'Chargement…'}</div>`;
    return;
  }
  const list = runsOfCol(id);
  const voted = !!(c.votes || {})[state.profilId];
  const nVotes = votesOf(c).length;
  const pilotes = [...new Set(list.map(r => r.profilId))];
  const f = state.board[id] || (state.board[id] = { sens: list.some(r => r.sens === 'montee') || !list.length ? 'montee' : 'descente', voiture: '', cond: '', moment: '', unParPilote: false });
  view.innerHTML = `
    <a class="back" href="#/cols">‹ Cols</a>
    <div class="hero">${c.photo ? `<img src="${c.photo}" alt="Photo du col">` : '⛰️'}</div>
    <h1 class="fiche-title">${esc(c.nom)}</h1>
    <p class="fiche-sub">${esc(c.region || 'Région à préciser')}${c.altitude ? ` · ${fmtNum(c.altitude)} m` : ''} · ${list.length ? `<span style="color:var(--green);font-weight:700">✓ Fait par ${pilotes.length} pote${pilotes.length > 1 ? 's' : ''}</span>` : '<b>À découvrir</b>'}</p>
    <div class="facts">
      <div class="fact"><b>${c.km != null ? fmtNum(c.km) : '—'}</b><span>km</span></div>
      <div class="fact"><b>${c.denivele != null ? fmtNum(c.denivele) : '—'}</b><span>m de dénivelé</span></div>
      <div class="fact"><b>${c.epingles != null ? c.epingles : '—'}</b><span>épingles</span></div>
    </div>
    <div class="card" style="margin-top:10px">
      <dl class="infos">
        <dt>Départ</dt><dd>${esc(c.depart || '—')}</dd>
        <dt>Arrivée</dt><dd>${esc(c.arrivee || '—')}</dd>
        <dt>Difficulté</dt><dd>${diffHtml(c.difficulte)}</dd>
        <dt>Préféré de</dt><dd>${nVotes ? esc(votesOf(c).map(pseudoOf).join(', ')) : 'personne encore'}</dd>
      </dl>
      ${c.notes ? `<p class="notes" style="margin:12px 0 0">${esc(c.notes)}</p>` : ''}
    </div>
    <div class="quick">
      <button class="btn btn-primary" id="add-run">⏱ Ajouter un run</button>
      <button class="btn ${voted ? 'btn-primary' : 'btn-secondary'}" id="vote" aria-pressed="${voted}">${voted ? '♥ Préféré' : '♡ Préféré'}</button>
    </div>
    <div class="quick">
      <button class="btn btn-ghost" id="edit-col">✏️ Modifier</button>
      ${c.lat != null ? `<a class="btn btn-ghost" href="#/carte" id="see-map">🗺️ Sur la carte</a>` : ''}
    </div>

    <h2 class="section-title">Classement <small>${list.length} run${list.length > 1 ? 's' : ''}</small></h2>
    <div class="seg" role="tablist">
      ${Object.entries(SENS).map(([k, l]) => `<button data-sens="${k}" class="${f.sens === k ? 'on' : ''}">${k === 'montee' ? '⬆' : '⬇'} ${l} (${list.filter(r => r.sens === k).length})</button>`).join('')}
    </div>
    <div id="board-zone"></div>
    <p class="prudence">Temps personnels, pour le souvenir. ${PRUDENCE}</p>
    <button class="btn btn-danger-ghost btn-big" id="del-col" style="margin-top:8px">Supprimer ce col</button>`;

  const drawBoard = () => {
    const base = list.filter(r => r.sens === f.sens);
    const voitures = [...new Set(base.map(r => r.voiture).filter(Boolean))].sort();
    let sel = base.filter(r => (!f.voiture || r.voiture === f.voiture) && (!f.cond || r.conditions === f.cond) && (!f.moment || r.moment === f.moment));
    sel = sortRuns(sel);
    if (f.unParPilote) { const seen = new Set(); sel = sel.filter(r => !seen.has(r.profilId) && seen.add(r.profilId)); }
    const first = sel[0]?.temps;
    $('#board-zone', view).innerHTML = `
      <div class="filters">
        <div class="row2">
          <select class="input" id="f-voiture" aria-label="Voiture"><option value="">Toutes les voitures</option>${voitures.map(v => `<option ${f.voiture === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          <select class="input" id="f-cond" aria-label="Conditions"><option value="">Toutes conditions</option>${Object.entries(COND).map(([k, l]) => `<option value="${k}" ${f.cond === k ? 'selected' : ''}>${COND_ICON[k]} ${l}</option>`).join('')}</select>
        </div>
        <div class="chips chips-small">
          ${[['', 'Jour et nuit'], ['jour', 'Jour'], ['nuit', 'Nuit']].map(([k, l]) => `<button class="chip ${f.moment === k ? 'on' : ''}" data-moment="${k}">${l}</button>`).join('')}
          <button class="chip ${f.unParPilote ? 'on' : ''}" id="f-one">1 par pote</button>
        </div>
      </div>
      <div class="board">${sel.map((r, i) => `
        <button class="rank ${isMine(r) ? 'me' : ''}" data-run="${esc(r.id)}">
          <span class="rank-pos ${i < 3 ? 'p' + (i + 1) : ''}">${i + 1}</span>
          <span class="rank-who"><b>${esc(pseudoOf(r.profilId))}</b><div class="meta">${esc(r.voiture || '?')} · ${fmtDate(r.date)} · ${COND_ICON[r.conditions] || ''} ${r.moment === 'nuit' ? '🌙' : ''}</div></span>
          <span class="rank-time"><b>${fmtTime(r.temps)}</b><span class="gap">${i === 0 ? 'meilleur' : fmtGap(r.temps - first)}</span></span>
        </button>`).join('') || `<div class="empty">${base.length ? 'Aucun run avec ces filtres.' : `Pas encore de run en ${SENS[f.sens].toLowerCase()}.`}</div>`}
      </div>`;
    $('#f-voiture', view).onchange = e => { f.voiture = e.target.value; drawBoard(); };
    $('#f-cond', view).onchange = e => { f.cond = e.target.value; drawBoard(); };
    $$('[data-moment]', view).forEach(b => b.onclick = () => { f.moment = b.dataset.moment; drawBoard(); });
    $('#f-one', view).onclick = () => { f.unParPilote = !f.unParPilote; drawBoard(); };
    $$('[data-run]', view).forEach(b => b.onclick = () => runDetail(b.dataset.run));
  };
  drawBoard();
  $$('[data-sens]', view).forEach(b => b.onclick = () => { f.sens = b.dataset.sens; f.voiture = ''; $$('[data-sens]', view).forEach(x => x.classList.toggle('on', x === b)); drawBoard(); });
  $('#add-run').onclick = () => runForm(null, id, f.sens);
  $('#vote').onclick = () => {
    state.backend.update(id, { ['votes.' + state.profilId]: !voted });
    toast(voted ? 'Retiré des préférés' : 'Ajouté à tes cols préférés');
  };
  $('#edit-col').onclick = () => colForm(c);
  if ($('#see-map')) $('#see-map').onclick = () => { state.focusCol = id; };
  $('#del-col').onclick = () => deleteCol(c);
}

async function deleteCol(c) {
  const list = runsOfCol(c.id);
  const others = list.filter(r => !isMine(r));
  if (others.length) {
    const who = [...new Set(others.map(r => pseudoOf(r.profilId)))].join(', ');
    openSheet(`<h2>Impossible pour l'instant</h2><p>Ce col a ${others.length} run${others.length > 1 ? 's' : ''} d'autres potes (${esc(who)}). Chacun ne peut supprimer que ses propres runs : demande-leur d'abord de supprimer les leurs.</p><div class="actions"><button class="btn btn-secondary btn-big" data-close>Compris</button></div>`);
    return;
  }
  const ok = await confirmSheet(`Supprimer « ${c.nom} » ?`, list.length ? `Tes ${list.length} run${list.length > 1 ? 's' : ''} sur ce col seront supprimés aussi. C'est définitif pour tout le groupe.` : 'Il disparaîtra pour tout le groupe. C\'est définitif.', 'Oui, supprimer', true);
  if (!ok) return;
  list.forEach(r => state.backend.del(r.id));
  state.backend.del(c.id);
  toast('Col supprimé');
  location.hash = '#/cols';
}

// ---------- Formulaire : col ----------

function colForm(c, pos) {
  const isNew = !c;
  const d = c ? { ...c } : { nom: '', depart: '', arrivee: '', km: null, denivele: null, epingles: null, difficulte: null, region: '', altitude: null, photo: '', notes: '', lat: pos?.lat ?? null, lng: pos?.lng ?? null };
  let photo = d.photo || '';
  openSheet(`
    <h2>${isNew ? 'Nouveau col' : 'Modifier le col'}</h2>
    <form id="col-form" autocomplete="off">
      <label class="label" for="c-nom">Nom du col</label>
      <input class="input" id="c-nom" required maxlength="60" value="${esc(d.nom)}" placeholder="ex. Col de Turini">
      <div class="row2">
        <div><label class="label" for="c-depart">Départ</label><input class="input" id="c-depart" maxlength="60" value="${esc(d.depart)}" placeholder="ex. Sospel"></div>
        <div><label class="label" for="c-arrivee">Arrivée</label><input class="input" id="c-arrivee" maxlength="60" value="${esc(d.arrivee)}" placeholder="ex. Sommet"></div>
      </div>
      <label class="label" for="c-region">Région / département</label>
      <input class="input" id="c-region" maxlength="80" value="${esc(d.region)}" placeholder="ex. Alpes-Maritimes (06)">
      <div class="row3">
        <div><label class="label" for="c-km">Km</label><input class="input" id="c-km" inputmode="decimal" value="${d.km ?? ''}"></div>
        <div><label class="label" for="c-den">Dénivelé (m)</label><input class="input" id="c-den" inputmode="numeric" value="${d.denivele ?? ''}"></div>
        <div><label class="label" for="c-ep">Épingles</label><input class="input" id="c-ep" inputmode="numeric" value="${d.epingles ?? ''}"></div>
      </div>
      <label class="label" for="c-alt">Altitude du col (m) <span class="opt">(facultatif)</span></label>
      <input class="input" id="c-alt" inputmode="numeric" value="${d.altitude ?? ''}">
      <label class="label">Difficulté</label>
      <div class="seg" id="c-diff">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-d="${n}" class="${d.difficulte === n ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="hint">1 = route large et facile · 5 = étroite, technique, exigeante</p>
      <label class="label">Photo <span class="opt">(facultatif)</span></label>
      <label class="photo-pick" id="c-photo-pick">${photo ? `<img src="${photo}" alt="">` : '📷 Choisir une photo'}<input type="file" accept="image/*" id="c-photo"></label>
      ${photo ? '<button type="button" class="btn btn-ghost btn-small" id="c-photo-rm" style="margin-top:6px">Retirer la photo</button>' : ''}
      <label class="label">Position sur la carte</label>
      <div class="card" style="padding:12px" id="c-pos">${d.lat != null ? `📍 <span class="num">${d.lat.toFixed(4)}, ${d.lng.toFixed(4)}</span>` : '<span class="muted">Pas encore placé. Utilise « Placer un col » sur la carte, ou tes coordonnées ci-dessous.</span>'}</div>
      <div class="row2" style="margin-top:8px">
        <input class="input" id="c-lat" inputmode="decimal" placeholder="Latitude" value="${d.lat ?? ''}" aria-label="Latitude">
        <input class="input" id="c-lng" inputmode="decimal" placeholder="Longitude" value="${d.lng ?? ''}" aria-label="Longitude">
      </div>
      <label class="label" for="c-notes">Notes <span class="opt">(route, pièges, fermetures…)</span></label>
      <textarea class="input" id="c-notes" maxlength="2000">${esc(d.notes)}</textarea>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">${isNew ? 'Ajouter le col' : 'Enregistrer'}</button>
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, s => {
    $$('[data-d]', s).forEach(b => b.onclick = () => {
      d.difficulte = d.difficulte === +b.dataset.d ? null : +b.dataset.d;
      $$('[data-d]', s).forEach(x => x.classList.toggle('on', +x.dataset.d === d.difficulte));
    });
    $('#c-photo', s).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      try { photo = await compressImage(file, 1100, 0.72); $('#c-photo-pick', s).firstChild.replaceWith(Object.assign(document.createElement('img'), { src: photo, alt: '' })); }
      catch { toast('Photo illisible'); }
    };
    if ($('#c-photo-rm', s)) $('#c-photo-rm', s).onclick = e => { photo = ''; e.target.remove(); $('#c-photo-pick img', s)?.replaceWith(document.createTextNode('📷 Choisir une photo')); };
    $('#col-form', s).onsubmit = e => {
      e.preventDefault();
      const nom = $('#c-nom', s).value.trim();
      if (!nom) { toast('Donne un nom au col'); return; }
      const lat = num($('#c-lat', s).value), lng = num($('#c-lng', s).value);
      const okPos = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
      const data = {
        type: 'col', nom,
        depart: $('#c-depart', s).value.trim(), arrivee: $('#c-arrivee', s).value.trim(),
        region: $('#c-region', s).value.trim(),
        km: num($('#c-km', s).value), denivele: num($('#c-den', s).value), epingles: num($('#c-ep', s).value),
        altitude: num($('#c-alt', s).value),
        difficulte: d.difficulte || null,
        photo, notes: $('#c-notes', s).value.trim(),
        lat: okPos ? lat : null, lng: okPos ? lng : null
      };
      if (isNew) {
        const id = newId('col');
        state.backend.set(id, { ...data, votes: {}, creePar: state.profilId, createdAt: Date.now() });
        closeSheet(); toast('Col ajouté'); location.hash = '#/col/' + encodeURIComponent(id);
      } else {
        state.backend.update(c.id, data);
        closeSheet(); toast('Col enregistré');
      }
    };
  });
}

// ---------- Formulaire et fiche : run ----------

function runForm(run, colId, sens) {
  const isNew = !run;
  if (!isNew && !isMine(run)) { toast('Seul son auteur peut modifier ce run'); return; }
  const p = me();
  const mesVoitures = (p?.voitures || []).filter(Boolean);
  const d = run ? { ...run, virages: (run.virages || []).map(v => ({ ...v })) } : {
    colId: colId || '', voiture: mesVoitures[0] || '', date: today(), sens: sens || 'montee', conditions: 'sec', moment: 'jour', temps: null, virages: [], notes: ''
  };
  const colList = cols().sort((a, b) => norm(a.nom).localeCompare(norm(b.nom)));
  const voitureOpts = [...new Set([...mesVoitures, d.voiture].filter(Boolean))];
  const mm = d.temps != null ? Math.floor(d.temps / 60) : '';
  const ss = d.temps != null ? (Math.round((d.temps % 60) * 10) / 10) : '';
  const seg = (name, map, val) => `<div class="seg" data-seg="${name}">${Object.entries(map).map(([k, l]) => `<button type="button" data-v="${k}" class="${val === k ? 'on' : ''}">${name === 'conditions' ? COND_ICON[k] + ' ' : name === 'moment' ? (k === 'nuit' ? '🌙 ' : '☀️ ') : name === 'sens' ? (k === 'montee' ? '⬆ ' : '⬇ ') : ''}${l}</button>`).join('')}</div>`;
  openSheet(`
    <h2>${isNew ? 'Nouveau run' : 'Modifier mon run'}</h2>
    <p class="muted small" style="margin:0 0 6px">Pilote : <b>${esc(p?.pseudo || '?')}</b></p>
    <form id="run-form" autocomplete="off">
      <label class="label" for="r-col">Col</label>
      <select class="input" id="r-col" required>
        <option value="">Choisir un col…</option>
        ${colList.map(c => `<option value="${esc(c.id)}" ${d.colId === c.id ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}
      </select>
      <label class="label" for="r-voiture">Voiture</label>
      <select class="input" id="r-voiture">
        ${voitureOpts.map(v => `<option ${d.voiture === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        <option value="__autre">Autre voiture…</option>
      </select>
      <input class="input" id="r-voiture-autre" maxlength="40" placeholder="Nom de la voiture" style="margin-top:8px" ${voitureOpts.length ? 'hidden' : ''}>
      <label class="label" for="r-date">Date</label>
      <input class="input" type="date" id="r-date" value="${esc(d.date)}" max="${today()}">
      <label class="label">Sens</label>${seg('sens', SENS, d.sens)}
      <label class="label">Conditions</label>${seg('conditions', COND, d.conditions)}
      <label class="label">Moment</label>${seg('moment', MOMENT, d.moment)}
      <label class="label">Temps</label>
      <div class="row2" style="align-items:center">
        <input class="input input-time" id="r-min" inputmode="numeric" placeholder="min" value="${mm}" aria-label="Minutes" maxlength="3">
        <span style="flex:0 0 auto;font-size:32px;font-weight:900">:</span>
        <input class="input input-time" id="r-sec" inputmode="decimal" placeholder="sec" value="${ss === '' ? '' : String(ss).padStart(2, '0')}" aria-label="Secondes" maxlength="4">
      </div>
      <p class="hint">Note ton temps une fois garé, jamais en roulant.</p>
      <label class="label">Notes virage par virage <span class="opt">(facultatif)</span></label>
      <div id="r-virages"></div>
      <label class="label" for="r-notes">Notes du run <span class="opt">(facultatif)</span></label>
      <textarea class="input" id="r-notes" maxlength="2000" placeholder="Trafic, gravillons, réglages…">${esc(d.notes)}</textarea>
      <p class="prudence">${PRUDENCE} Pas de chrono sur route ouverte au-delà des limitations.</p>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">${isNew ? 'Enregistrer le run' : 'Enregistrer'}</button>
        ${!isNew ? '<button class="btn btn-danger-ghost btn-big" type="button" id="r-del">Supprimer ce run</button>' : ''}
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, s => {
    $$('[data-seg]', s).forEach(g => $$('button', g).forEach(b => b.onclick = () => {
      d[g.dataset.seg] = b.dataset.v;
      $$('button', g).forEach(x => x.classList.toggle('on', x === b));
    }));
    $('#r-voiture', s).onchange = e => { const o = e.target.value === '__autre'; $('#r-voiture-autre', s).hidden = !o; if (o) $('#r-voiture-autre', s).focus(); };
    if (!voitureOpts.length) $('#r-voiture', s).value = '__autre';
    const vBox = $('#r-virages', s);
    const drawV = () => {
      vBox.innerHTML = d.virages.map((v, i) => `
        <div class="vir-row"><input class="input" data-vn="${i}" value="${esc(v.virage)}" placeholder="Virage" maxlength="30"><input class="input" data-vt="${i}" value="${esc(v.note)}" placeholder="Note" maxlength="200"><button type="button" data-vr="${i}" aria-label="Retirer">✕</button></div>`).join('') +
        `<button type="button" class="btn btn-secondary btn-small" id="v-add">＋ Ajouter un virage</button>`;
      $$('[data-vn]', vBox).forEach(x => x.oninput = () => { d.virages[+x.dataset.vn].virage = x.value; });
      $$('[data-vt]', vBox).forEach(x => x.oninput = () => { d.virages[+x.dataset.vt].note = x.value; });
      $$('[data-vr]', vBox).forEach(x => x.onclick = () => { d.virages.splice(+x.dataset.vr, 1); drawV(); });
      $('#v-add', vBox).onclick = () => { d.virages.push({ virage: d.virages.length ? '' : 'Épingle 1', note: '' }); drawV(); $$('[data-vt]', vBox).at(-1)?.focus(); };
    };
    drawV();
    if ($('#r-del', s)) $('#r-del', s).onclick = async () => {
      const ok = await confirmSheet('Supprimer ce run ?', 'Il disparaîtra du classement pour tout le groupe.', 'Oui, supprimer', true);
      if (ok) { state.backend.del(run.id); toast('Run supprimé'); }
    };
    $('#run-form', s).onsubmit = e => {
      e.preventDefault();
      const colIdSel = $('#r-col', s).value;
      if (!colIdSel) { toast('Choisis le col'); return; }
      let voiture = $('#r-voiture', s).value;
      if (voiture === '__autre') voiture = $('#r-voiture-autre', s).value.trim();
      if (!voiture) { toast('Indique la voiture'); return; }
      const m = num($('#r-min', s).value) ?? 0;
      const sec = num($('#r-sec', s).value) ?? 0;
      if (m < 0 || sec < 0 || sec >= 60 || (m === 0 && sec === 0) || m > 600) { toast('Temps invalide (minutes : secondes, secondes < 60)'); return; }
      const temps = Math.round((m * 60 + sec) * 10) / 10;
      const data = {
        type: 'run', colId: colIdSel, profilId: state.profilId, voiture,
        date: $('#r-date', s).value || today(), sens: d.sens, conditions: d.conditions, moment: d.moment, temps,
        virages: d.virages.map(v => ({ virage: (v.virage || '').trim(), note: (v.note || '').trim() })).filter(v => v.virage || v.note),
        notes: $('#r-notes', s).value.trim()
      };
      // Une voiture nouvelle est ajoutée au profil, pour la prochaine fois.
      if (p && !mesVoitures.includes(voiture)) state.backend.update(p.id, { voitures: [...mesVoitures, voiture] });
      if (isNew) {
        const id = newId('run');
        state.backend.set(id, { ...data, uid: state.uid, createdAt: Date.now() });
        const best = bestOf(colIdSel, data.sens);
        closeSheet();
        toast(!best || temps < best.temps ? 'Run enregistré · meilleur temps du groupe 🏁' : 'Run enregistré');
      } else {
        state.backend.set(run.id, { ...data, uid: run.uid || state.uid, createdAt: run.createdAt || Date.now() });
        closeSheet(); toast('Run enregistré');
      }
      if (state.board[colIdSel]) state.board[colIdSel].sens = data.sens;
    };
  });
}

function runDetail(id) {
  const r = getDoc(id);
  if (!r) return;
  const c = getDoc(r.colId);
  const rank = sortRuns(runsOfCol(r.colId).filter(x => x.sens === r.sens));
  const pos = rank.findIndex(x => x.id === r.id);
  openSheet(`
    <h2>${esc(pseudoOf(r.profilId))} · <span class="num">${fmtTime(r.temps)}</span></h2>
    <p class="muted" style="margin:0">${esc(c?.nom || 'Col supprimé')} · ${SENS[r.sens] || ''} · ${fmtDate(r.date)}</p>
    <div class="tags">
      <span class="tag">🚗 ${esc(r.voiture || '?')}</span>
      <span class="tag ${r.conditions}">${COND_ICON[r.conditions] || ''} ${COND[r.conditions] || ''}</span>
      <span class="tag ${r.moment}">${r.moment === 'nuit' ? '🌙 Nuit' : '☀️ Jour'}</span>
      ${pos >= 0 ? `<span class="tag">#${pos + 1} sur ${rank.length}${pos > 0 ? ' · ' + fmtGap(r.temps - rank[0].temps) : ''}</span>` : ''}
    </div>
    ${r.virages?.length ? `<h3 style="margin-top:16px">Virage par virage</h3><ul class="virages">${r.virages.map(v => `<li><b>${esc(v.virage || '—')}</b> ${esc(v.note)}</li>`).join('')}</ul>` : ''}
    ${r.notes ? `<h3 style="margin-top:16px">Notes</h3><p class="notes" style="margin:6px 0">${esc(r.notes)}</p>` : ''}
    <div class="actions">
      ${isMine(r) ? '<button class="btn btn-primary btn-big" id="rd-edit">✏️ Modifier mon run</button>' : '<p class="muted small center" style="margin:0">Seul son auteur peut modifier ou supprimer ce run.</p>'}
      ${c && currentRoute().name !== 'col' ? `<a class="btn btn-secondary btn-big" href="#/col/${encodeURIComponent(c.id)}">Voir le classement du col</a>` : ''}
      <button class="btn btn-ghost btn-big" data-close>Fermer</button>
    </div>`, s => {
    if ($('#rd-edit', s)) $('#rd-edit', s).onclick = () => { closeSheet(); runForm(r); };
  });
}

function runItem(r) {
  const c = getDoc(r.colId);
  return `<button class="item" data-run="${esc(r.id)}">
    <div class="item-top"><span class="item-title">${esc(c?.nom || 'Col supprimé')}</span><span class="item-time">${fmtTime(r.temps)}</span></div>
    <div class="item-meta">${esc(pseudoOf(r.profilId))} · ${esc(r.voiture || '?')} · ${fmtDate(r.date)}</div>
    <div class="tags"><span class="tag">${r.sens === 'descente' ? '⬇ Descente' : '⬆ Montée'}</span><span class="tag ${r.conditions}">${COND_ICON[r.conditions] || ''} ${COND[r.conditions] || ''}</span>${r.moment === 'nuit' ? '<span class="tag nuit">🌙 Nuit</span>' : ''}${r.virages?.length ? `<span class="tag">${r.virages.length} note${r.virages.length > 1 ? 's' : ''} virage</span>` : ''}</div>
  </button>`;
}

// ---------- Vue : derniers runs ----------

function viewRuns(view) {
  let list = sortRecent(runs());
  if (state.runsFilter === 'moi') list = list.filter(isMine);
  view.innerHTML = `
    <div class="page-head"><h1 class="page-title">Runs</h1>${syncHtml()}</div>
    <div class="chips chips-small">
      <button class="chip ${state.runsFilter === 'tous' ? 'on' : ''}" data-rf="tous">Tout le groupe</button>
      <button class="chip ${state.runsFilter === 'moi' ? 'on' : ''}" data-rf="moi">Mes runs</button>
    </div>
    <div class="list">${list.map(runItem).join('') || `<div class="empty">Aucun run pour l'instant.<br>Ajoute ton premier passage avec le bouton ci-dessous.</div>`}</div>
    <p class="prudence">${PRUDENCE}</p>
    <button class="fab" id="fab-run">＋ Run</button>`;
  $$('[data-rf]', view).forEach(b => b.onclick = () => { state.runsFilter = b.dataset.rf; viewRuns(view); });
  $$('[data-run]', view).forEach(b => b.onclick = () => runDetail(b.dataset.run));
  $('#fab-run').onclick = () => runForm(null);
}

// ---------- Vue : carte ----------

function viewCarte(view) {
  view.innerHTML = `
    <div class="page-head"><h1 class="page-title">Carte des cols</h1>${syncHtml()}</div>
    <div class="map-tools">
      <button class="btn btn-primary" id="m-place">📍 Placer un col</button>
      <button class="btn btn-secondary" id="m-locate">🎯 Ma position</button>
    </div>
    <div class="chips chips-small" style="margin-bottom:8px">
      ${[['tous', 'Tous'], ['faits', 'Faits'], ['todo', 'À découvrir']].map(([k, l]) => `<button class="chip ${state.mapFilter === k ? 'on' : ''}" data-mf="${k}">${l}</button>`).join('')}
    </div>
    <div class="map-wrap"><div id="map" role="application" aria-label="Carte des cols de France"></div><div class="map-hint" id="m-hint" hidden>Touche la carte à l'endroit du col</div></div>
    <div class="map-legend"><span><i class="dot fait"></i>Fait par le groupe</span><span><i class="dot todo"></i>À découvrir</span><span>Fond © contributeurs OpenStreetMap</span></div>`;
  if (!window.L) { $('#map').innerHTML = '<div class="empty">Carte indisponible (fichier non chargé). Reconnecte-toi puis rouvre l\'appli.</div>'; return; }
  if (state.map) { state.map.remove(); state.map = null; }
  const map = L.map('map', { zoomControl: true, attributionControl: true }).setView([46.6, 2.4], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, crossOrigin: true,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  map.attributionControl.setPrefix(false);
  state.map = map;
  state.mapLayer = L.layerGroup().addTo(map);
  drawMarkers(true);
  if (state.focusCol) {
    const c = getDoc(state.focusCol); state.focusCol = null;
    if (c?.lat != null) { map.setView([c.lat, c.lng], 11); setTimeout(() => state.mapMarkers?.get(c.id)?.openPopup(), 300); }
  }
  let temp = null;
  map.on('click', e => {
    if (!state.placing) return;
    state.placing = false;
    $('#m-hint').hidden = true;
    $('#m-place').textContent = '📍 Placer un col';
    if (temp) temp.remove();
    temp = L.marker(e.latlng, { icon: pinIcon('new') }).addTo(map);
    colForm(null, { lat: Math.round(e.latlng.lat * 1e5) / 1e5, lng: Math.round(e.latlng.lng * 1e5) / 1e5 });
    const off = () => { if ($('#sheet').hidden) { temp?.remove(); temp = null; clearInterval(t); } };
    const t = setInterval(off, 500);
  });
  $('#m-place').onclick = () => {
    state.placing = !state.placing;
    $('#m-hint').hidden = !state.placing;
    $('#m-place').textContent = state.placing ? '✕ Annuler' : '📍 Placer un col';
  };
  $('#m-locate').onclick = () => {
    if (!navigator.geolocation) { toast('Position indisponible sur ce téléphone'); return; }
    navigator.geolocation.getCurrentPosition(p => map.setView([p.coords.latitude, p.coords.longitude], 10), () => toast('Position refusée ou indisponible'), { timeout: 10000 });
  };
  $$('[data-mf]', view).forEach(b => b.onclick = () => { state.mapFilter = b.dataset.mf; $$('[data-mf]', view).forEach(x => x.classList.toggle('on', x === b)); drawMarkers(); });
  setTimeout(() => map.invalidateSize(), 100);
}

function pinIcon(kind) {
  return L.divIcon({ className: '', html: `<div class="pin ${kind}"></div>`, iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -26] });
}

function drawMarkers(fit) {
  if (!state.map || !state.mapLayer) return;
  state.mapLayer.clearLayers();
  state.mapMarkers = new Map();
  const list = cols().filter(c => c.lat != null && c.lng != null).filter(c => {
    const done = colDone(c.id);
    return state.mapFilter === 'tous' || (state.mapFilter === 'faits' ? done : !done);
  });
  list.forEach(c => {
    const done = colDone(c.id);
    const bm = bestOf(c.id, 'montee'), bd = bestOf(c.id, 'descente');
    const m = L.marker([c.lat, c.lng], { icon: pinIcon(done ? 'fait' : 'todo'), title: c.nom, riseOnHover: true })
      .bindPopup(`<b style="font-size:18px">${esc(c.nom)}</b><br><span>${esc(c.region || '')}</span><br>
        <span style="font-weight:700;color:${done ? 'var(--green)' : 'var(--muted)'}">${done ? '✓ Fait par le groupe' : 'À découvrir'}</span>
        ${bm ? `<br>⬆ <b class="num">${fmtTime(bm.temps)}</b> ${esc(pseudoOf(bm.profilId))}` : ''}${bd ? `<br>⬇ <b class="num">${fmtTime(bd.temps)}</b> ${esc(pseudoOf(bd.profilId))}` : ''}
        <a class="btn btn-primary" href="#/col/${encodeURIComponent(c.id)}">Voir le col</a>`);
    m.addTo(state.mapLayer);
    state.mapMarkers.set(c.id, m);
  });
  if (fit && list.length > 1) state.map.fitBounds(L.latLngBounds(list.map(c => [c.lat, c.lng])).pad(0.12), { maxZoom: 9 });
}

// ---------- Vue : souvenirs ----------

function viewSouvenirs(view) {
  const list = sorties();
  view.innerHTML = `
    <div class="page-head"><h1 class="page-title">Souvenirs</h1>${syncHtml()}</div>
    <p class="muted" style="margin:-8px 2px 12px">Les sorties du groupe, avec photos et récit.</p>
    <div class="list">${list.map(s => {
      const ph = photosOf(s.id);
      return `<a class="item" href="#/souvenir/${encodeURIComponent(s.id)}">
        <div class="item-top"><span class="item-title">${esc(s.titre)}</span><span class="muted small">${fmtDate(s.date)}</span></div>
        <div class="item-meta">${(s.colIds || []).map(id => esc(getDoc(id)?.nom || '')).filter(Boolean).join(' · ') || 'Sortie'}${ph.length ? ` · 📷 ${ph.length}` : ''}</div>
        ${ph.length ? `<div class="gallery" style="pointer-events:none">${ph.slice(0, 3).map(p => `<button tabindex="-1"><img src="${p.data}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      </a>`;
    }).join('') || '<div class="empty">Pas encore de souvenir.<br>Crée une sortie pour y ranger photos et anecdotes.</div>'}</div>
    <p class="prudence">${PRUDENCE}</p>
    <button class="fab" id="fab-sortie">＋ Sortie</button>`;
  $('#fab-sortie').onclick = () => sortieForm();
}

function sortieForm(s0) {
  const isNew = !s0;
  const d = s0 ? { ...s0, colIds: [...(s0.colIds || [])], participants: [...(s0.participants || [])] } : { titre: '', date: today(), colIds: [], participants: [state.profilId], texte: '' };
  const colList = cols().sort((a, b) => norm(a.nom).localeCompare(norm(b.nom)));
  openSheet(`
    <h2>${isNew ? 'Nouvelle sortie' : 'Modifier la sortie'}</h2>
    <form id="s-form" autocomplete="off">
      <label class="label" for="s-titre">Titre</label>
      <input class="input" id="s-titre" maxlength="80" value="${esc(d.titre)}" placeholder="ex. Nuit dans le Vercors">
      <label class="label" for="s-date">Date</label>
      <input class="input" type="date" id="s-date" value="${esc(d.date)}">
      <label class="label">Cols de la sortie</label>
      <div class="chips chips-small" id="s-cols">${colList.map(c => `<button type="button" class="chip ${d.colIds.includes(c.id) ? 'on' : ''}" data-c="${esc(c.id)}">${esc(c.nom)}</button>`).join('')}</div>
      <label class="label">Qui était là ?</label>
      <div class="chips chips-small" id="s-who">${profils().map(p => `<button type="button" class="chip ${d.participants.includes(p.id) ? 'on' : ''}" data-p="${esc(p.id)}">${esc(p.pseudo)}</button>`).join('')}</div>
      <label class="label" for="s-texte">Le récit <span class="opt">(facultatif)</span></label>
      <textarea class="input" id="s-texte" maxlength="5000" placeholder="Le lever de soleil au sommet, la pause café…">${esc(d.texte)}</textarea>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">${isNew ? 'Créer la sortie' : 'Enregistrer'}</button>
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, s => {
    const toggle = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); };
    $$('[data-c]', s).forEach(b => b.onclick = () => { toggle(d.colIds, b.dataset.c); b.classList.toggle('on'); });
    $$('[data-p]', s).forEach(b => b.onclick = () => { toggle(d.participants, b.dataset.p); b.classList.toggle('on'); });
    $('#s-form', s).onsubmit = e => {
      e.preventDefault();
      const titre = $('#s-titre', s).value.trim();
      if (!titre) { toast('Donne un titre à la sortie'); return; }
      const data = { type: 'sortie', titre, date: $('#s-date', s).value || today(), colIds: d.colIds, participants: d.participants, texte: $('#s-texte', s).value.trim() };
      if (isNew) {
        const id = newId('sortie');
        state.backend.set(id, { ...data, profilId: state.profilId, createdAt: Date.now() });
        closeSheet(); location.hash = '#/souvenir/' + encodeURIComponent(id);
      } else { state.backend.update(s0.id, data); closeSheet(); toast('Sortie enregistrée'); }
    };
  });
}

function viewSouvenir(view, id) {
  const s = getDoc(id);
  if (!s || s.type !== 'sortie') { view.innerHTML = `<a class="back" href="#/souvenirs">‹ Souvenirs</a><div class="empty">${state.loaded ? 'Cette sortie n\'existe plus.' : 'Chargement…'}</div>`; return; }
  const ph = photosOf(id);
  view.innerHTML = `
    <a class="back" href="#/souvenirs">‹ Souvenirs</a>
    <h1 class="fiche-title">${esc(s.titre)}</h1>
    <p class="fiche-sub">${fmtDate(s.date)}${s.participants?.length ? ' · ' + esc(s.participants.map(pseudoOf).join(', ')) : ''}</p>
    ${s.colIds?.length ? `<div class="chips chips-small" style="margin-top:10px">${s.colIds.filter(getDoc).map(c => `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#/col/${encodeURIComponent(c)}">⛰️ ${esc(getDoc(c).nom)}</a>`).join('')}</div>` : ''}
    ${s.texte ? `<div class="card notes" style="margin-top:12px">${esc(s.texte)}</div>` : ''}
    <h2 class="section-title">Photos <small>${ph.length}</small></h2>
    <label class="btn btn-primary btn-big" style="cursor:pointer">📷 Ajouter des photos<input type="file" accept="image/*" multiple id="s-add-photo" hidden></label>
    <div class="gallery">${ph.map(p => `<button data-ph="${esc(p.id)}"><img src="${p.data}" alt="${esc(p.legende || 'Photo')}" loading="lazy"></button>`).join('')}</div>
    <div class="quick" style="margin-top:20px">
      <button class="btn btn-ghost" id="s-edit">✏️ Modifier</button>
      <button class="btn btn-danger-ghost" id="s-del">Supprimer</button>
    </div>`;
  $('#s-add-photo').onchange = async e => {
    const files = [...e.target.files];
    if (!files.length) return;
    toast(`Envoi de ${files.length} photo${files.length > 1 ? 's' : ''}…`);
    for (const f of files) {
      try {
        const data = await compressImage(f, 1280, 0.7);
        state.backend.set(newId('photo'), { type: 'photo', sortieId: id, data, legende: '', profilId: state.profilId, createdAt: Date.now() });
      } catch { toast('Une photo n\'a pas pu être lue'); }
    }
  };
  $$('[data-ph]', view).forEach(b => b.onclick = () => photoViewer(b.dataset.ph));
  $('#s-edit').onclick = () => sortieForm(s);
  $('#s-del').onclick = async () => {
    const ok = await confirmSheet('Supprimer cette sortie ?', `La sortie et ses ${ph.length} photo${ph.length > 1 ? 's' : ''} disparaîtront pour tout le groupe.`, 'Oui, supprimer', true);
    if (!ok) return;
    ph.forEach(p => state.backend.del(p.id));
    state.backend.del(id);
    location.hash = '#/souvenirs';
  };
}

function photoViewer(pid) {
  const p = getDoc(pid);
  if (!p) return;
  openSheet(`
    <div class="viewer"><img src="${p.data}" alt=""></div>
    <p class="muted small">Ajoutée par ${esc(pseudoOf(p.profilId))}</p>
    <label class="label" for="ph-leg">Légende</label>
    <input class="input" id="ph-leg" maxlength="140" value="${esc(p.legende || '')}">
    <div class="actions">
      <button class="btn btn-primary btn-big" id="ph-save">Enregistrer la légende</button>
      <button class="btn btn-danger-ghost btn-big" id="ph-del">Supprimer la photo</button>
      <button class="btn btn-ghost btn-big" data-close>Fermer</button>
    </div>`, s => {
    $('#ph-save', s).onclick = () => { state.backend.update(pid, { legende: $('#ph-leg', s).value.trim() }); closeSheet(); toast('Légende enregistrée'); };
    $('#ph-del', s).onclick = async () => { if (await confirmSheet('Supprimer cette photo ?', 'Pour tout le groupe.', 'Oui, supprimer', true)) { state.backend.del(pid); } };
  });
}

// ---------- Vue : équipe et profils ----------

function statsOf(pid) {
  const rs = runs().filter(r => r.profilId === pid);
  const colsDone = new Set(rs.map(r => r.colId).filter(getDoc));
  let wins = 0;
  colsDone.forEach(cid => ['montee', 'descente'].forEach(s => { if (bestOf(cid, s)?.profilId === pid) wins++; }));
  return { runs: rs, cols: colsDone, wins };
}

function viewEquipe(view) {
  const list = profils().sort((a, b) => (b.id === state.profilId) - (a.id === state.profilId));
  view.innerHTML = `
    <div class="page-head"><h1 class="page-title">L'équipe</h1>${syncHtml()}</div>
    <div class="people">${list.map(p => {
      const st = statsOf(p.id);
      return `<a class="person" href="#/profil/${encodeURIComponent(p.id)}">
        <span class="avatar">${esc((p.pseudo || '?').slice(0, 1).toUpperCase())}</span>
        <span class="who"><b>${esc(p.pseudo)}${p.id === state.profilId ? ' <span class="tag">moi</span>' : ''}</b>
          <div>${st.runs.length} run${st.runs.length > 1 ? 's' : ''} · ${st.cols.size} col${st.cols.size > 1 ? 's' : ''}${st.wins ? ` · 🏁 ${st.wins} record${st.wins > 1 ? 's' : ''}` : ''}</div>
          <div>${esc((p.voitures || []).join(' · ') || 'Pas de voiture déclarée')}</div></span>
      </a>`;
    }).join('') || '<div class="empty">Personne pour l\'instant.</div>'}</div>
    <div class="stack" style="margin-top:18px">
      <button class="btn btn-secondary btn-big" id="invite">📨 Inviter un pote</button>
      <a class="btn btn-ghost btn-big" href="#/reglages">⚙️ Réglages, export, code du groupe</a>
    </div>
    <p class="prudence">${PRUDENCE}</p>`;
  $('#invite').onclick = invite;
}

function viewProfil(view, id) {
  const p = getDoc(id);
  if (!p || p.type !== 'profil') { view.innerHTML = `<a class="back" href="#/equipe">‹ Équipe</a><div class="empty">${state.loaded ? 'Profil introuvable.' : 'Chargement…'}</div>`; return; }
  const st = statsOf(id);
  const mine = id === state.profilId;
  // Meilleur temps de ce pote sur chaque col et sens, avec sa place dans le groupe.
  const bests = [];
  st.cols.forEach(cid => ['montee', 'descente'].forEach(sens => {
    const all = sortRuns(runsOfCol(cid).filter(r => r.sens === sens));
    const seen = new Set();
    const ranking = all.filter(r => !seen.has(r.profilId) && seen.add(r.profilId));
    const pos = ranking.findIndex(r => r.profilId === id);
    if (pos >= 0) bests.push({ col: getDoc(cid), sens, run: ranking[pos], pos, n: ranking.length });
  }));
  bests.sort((a, b) => a.pos - b.pos || norm(a.col.nom).localeCompare(norm(b.col.nom)));
  view.innerHTML = `
    <a class="back" href="#/equipe">‹ Équipe</a>
    <div style="display:flex;align-items:center;gap:14px;margin-top:6px">
      <span class="avatar" style="width:64px;height:64px;font-size:28px">${esc((p.pseudo || '?').slice(0, 1).toUpperCase())}</span>
      <div><h1 class="fiche-title" style="margin:0">${esc(p.pseudo)}</h1>${mine ? '<span class="muted">C\'est toi</span>' : ''}</div>
    </div>
    <div class="cars-list">${(p.voitures || []).map(v => `<span class="car-tag">🚗 ${esc(v)}</span>`).join('') || '<span class="muted">Pas de voiture déclarée</span>'}</div>
    <div class="kpis" style="margin-top:14px">
      <div class="kpi"><b>${st.runs.length}</b><span>runs</span></div>
      <div class="kpi"><b>${st.cols.size}</b><span>cols faits</span></div>
      <div class="kpi"><b>${st.wins}</b><span>records du groupe</span></div>
    </div>
    ${mine ? '<button class="btn btn-secondary btn-big" id="edit-me" style="margin-top:12px">✏️ Modifier mon pseudo et mes voitures</button>' : ''}
    <h2 class="section-title">Meilleurs temps</h2>
    <div class="list">${bests.map(b => `
      <a class="item" href="#/col/${encodeURIComponent(b.col.id)}">
        <div class="item-top"><span class="item-title">${esc(b.col.nom)}</span><span class="item-time">${fmtTime(b.run.temps)}</span></div>
        <div class="item-meta">${b.sens === 'descente' ? '⬇ Descente' : '⬆ Montée'} · ${esc(b.run.voiture || '')} · ${b.pos === 0 ? '🥇 1er du groupe' : `${b.pos + 1}e sur ${b.n}`}</div>
      </a>`).join('') || '<div class="empty">Aucun run pour l\'instant.</div>'}</div>
    <h2 class="section-title">Derniers runs</h2>
    <div class="list">${sortRecent(st.runs).slice(0, 15).map(runItem).join('') || '<div class="empty">—</div>'}</div>`;
  $$('[data-run]', view).forEach(b => b.onclick = () => runDetail(b.dataset.run));
  if (mine) $('#edit-me').onclick = () => profilForm(p);
}

function profilForm(p) {
  const voitures = [...(p.voitures || [])];
  openSheet(`
    <h2>Mon profil</h2>
    <form id="p-form" autocomplete="off">
      <label class="label" for="p-pseudo">Pseudo</label>
      <input class="input" id="p-pseudo" maxlength="24" value="${esc(p.pseudo)}">
      <label class="label">Mes voitures</label>
      <div id="p-cars"></div>
      <div class="actions">
        <button class="btn btn-primary btn-big" type="submit">Enregistrer</button>
        <button class="btn btn-ghost btn-big" type="button" data-close>Annuler</button>
      </div>
    </form>`, s => {
    const box = $('#p-cars', s);
    const draw = () => { box.innerHTML = carsEditor(voitures); bindCarsEditor(box, voitures, draw); };
    draw();
    $('#p-form', s).onsubmit = e => {
      e.preventDefault();
      const pending = $('[data-newcar]', s).value.trim();
      if (pending) voitures.push(pending);
      const pseudo = $('#p-pseudo', s).value.trim();
      if (!pseudo) { toast('Le pseudo ne peut pas être vide'); return; }
      state.backend.update(p.id, { pseudo, voitures: [...new Set(voitures.map(v => v.trim()).filter(Boolean))] });
      closeSheet(); toast('Profil enregistré');
    };
  });
}

function shareUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }

async function invite() {
  const text = `Rejoins notre journal de bord touge 峠 !\n1. Ouvre ${shareUrl()}\n2. Tape le code du groupe : ${state.code}\n3. Choisis ton pseudo et tes voitures.\nRoulez prudemment.`;
  if (navigator.share) { try { await navigator.share({ title: 'Touge', text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Invitation copiée : colle-la dans un message'); }
  catch { openSheet(`<h2>Invitation</h2><textarea class="input" readonly style="min-height:160px">${esc(text)}</textarea><div class="actions"><button class="btn btn-ghost btn-big" data-close>Fermer</button></div>`); }
}

// ---------- Vue : réglages ----------

function viewReglages(view) {
  const theme = document.documentElement.dataset.theme;
  view.innerHTML = `
    <a class="back" href="#/equipe">‹ Équipe</a>
    <h1 class="page-title" style="margin:6px 2px 14px">Réglages</h1>
    <div class="card">
      <b>Code du groupe</b>
      <div class="code-display">${esc(state.code)}</div>
      <p class="hint">Donne ce code à tes potes avec le lien de l'appli. Toutes les données du groupe sont rangées sous ce code.</p>
      <button class="btn btn-secondary btn-big" id="r-invite">📨 Envoyer l'invitation</button>
    </div>
    <h2 class="section-title">Affichage</h2>
    <div class="seg"><button data-theme="dark" class="${theme === 'dark' ? 'on' : ''}">🌙 Nuit</button><button data-theme="light" class="${theme === 'light' ? 'on' : ''}">☀️ Plein soleil</button></div>
    <h2 class="section-title">Sauvegarde</h2>
    <div class="stack">
      <button class="btn btn-secondary btn-big" id="r-export">⬇️ Exporter les données (JSON)</button>
      <label class="btn btn-secondary btn-big" style="cursor:pointer">⬆️ Importer un fichier JSON<input type="file" accept="application/json,.json" id="r-import" hidden></label>
      <p class="hint">L'export contient tous les cols, runs, profils, sorties et photos du groupe. L'import ajoute ce qui manque et ne touche jamais aux runs des autres.</p>
    </div>
    <h2 class="section-title">Synchronisation</h2>
    <div class="card"><dl class="infos">
      <dt>État</dt><dd>${syncHtml()}</dd>
      <dt>Mode</dt><dd>${state.backend?.kind === 'firebase' ? 'Partagé (Firebase)' : 'Test : ce téléphone seulement'}</dd>
      <dt>Éléments</dt><dd>${state.docs.size}</dd>
    </dl><p class="hint">Sans réseau, tout reste consultable ; les ajouts partent tout seuls au retour du réseau.</p></div>
    <h2 class="section-title">Compte</h2>
    <div class="stack">
      <button class="btn btn-ghost btn-big" id="r-switch">Changer de profil sur ce téléphone</button>
      <button class="btn btn-danger-ghost btn-big" id="r-leave">Quitter ce groupe sur ce téléphone</button>
    </div>
    <div class="card" style="margin-top:22px">
      <b>⚠︎ Sécurité routière</b>
      <p class="small" style="margin:6px 0 0">Touge est un carnet de bord et un comparateur de temps personnels, pas un outil de course. ${PRUDENCE} Les routes de col sont ouvertes à tous : cyclistes, piétons, animaux, véhicules en face. Pour rouler vite, il y a les circuits et les journées piste.</p>
    </div>
    <p class="muted small center" style="margin-top:18px">Aucune publicité, aucun traceur. Carte © contributeurs OpenStreetMap (Leaflet).</p>`;
  $('#r-invite').onclick = invite;
  $$('[data-theme]', view).forEach(b => b.onclick = () => {
    document.documentElement.dataset.theme = b.dataset.theme;
    localStorage.setItem(LS.theme, b.dataset.theme);
    viewReglages(view);
  });
  $('#r-export').onclick = exportJson;
  $('#r-import').onchange = e => { const f = e.target.files[0]; if (f) importJson(f); e.target.value = ''; };
  $('#r-switch').onclick = async () => {
    if (await confirmSheet('Changer de profil ?', 'Tu pourras reprendre ton profil ensuite avec « C\'est moi ».', 'Changer de profil')) {
      localStorage.removeItem(LS.profil); state.profilId = ''; showScreen('screen-who'); renderWho();
    }
  };
  $('#r-leave').onclick = async () => {
    if (await confirmSheet('Quitter ce groupe ?', 'Les données restent dans le groupe pour les autres. Tu pourras revenir avec le code.', 'Quitter', true)) leaveGroup();
  };
}

// ---------- Export / import JSON ----------

async function exportJson() {
  const payload = { app: 'touge', version: 1, code: state.code, exportedAt: new Date().toISOString(), docs: [...state.docs.values()] };
  const name = `touge-${state.code}-${today()}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Export téléchargé');
}

const TYPES = ['profil', 'col', 'run', 'sortie', 'photo', 'meta'];

async function importJson(file) {
  let payload;
  try { payload = JSON.parse(await file.text()); } catch { toast('Fichier illisible'); return; }
  if (!payload || payload.app !== 'touge' || !Array.isArray(payload.docs)) { toast('Ce n\'est pas un export Touge'); return; }
  const docs = payload.docs.filter(d => d && typeof d.id === 'string' && /^[\w-]{1,80}$/.test(d.id) && TYPES.includes(d.type));
  const plan = { add: [], replace: [], skip: 0 };
  docs.forEach(d => {
    const cur = getDoc(d.id);
    if (!cur) {
      // Un profil importé n'a pas de téléphone : son propriétaire le reprend avec « C'est moi ».
      plan.add.push(d.type === 'profil' ? { ...d, uids: [] } : d);
    } else if (d.type === 'profil' || d.type === 'meta' || (d.type === 'run' && !isMine(cur)) || cur.type !== d.type) {
      plan.skip++;
    } else plan.replace.push(d);
  });
  const ok = await confirmSheet('Importer ce fichier ?', `${plan.add.length} élément(s) à ajouter, ${plan.replace.length} à mettre à jour, ${plan.skip} gardé(s) tel(s) quel(s) (profils existants, runs des autres). Groupe d'origine : ${payload.code || '?'}.`, 'Importer');
  if (!ok) return;
  [...plan.add, ...plan.replace].forEach(d => state.backend.set(d.id, d));
  toast(`Import lancé : ${plan.add.length + plan.replace.length} élément(s)`);
}

// ---------- Photos ----------

function compressImage(file, max, quality) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.naturalWidth, h = img.naturalHeight;
      const tryAt = (m, q) => {
        const r = Math.min(1, m / Math.max(w, h));
        const cv = document.createElement('canvas');
        cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        return cv.toDataURL('image/jpeg', q);
      };
      let out = tryAt(max, quality);
      // Firestore limite un document à 1 Mo : on vise moins de 450 Ko.
      if (out.length > 450000) out = tryAt(max * 0.75, quality - 0.1);
      if (out.length > 450000) out = tryAt(800, 0.55);
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

// ---------- Fenêtre du bas, confirmations, messages ----------

let sheetResolve = null;
function openSheet(html, onMount) {
  const sheet = $('#sheet');
  $('#sheet-content').innerHTML = html;
  sheet.hidden = false; $('#sheet-backdrop').hidden = false;
  sheet.scrollTop = 0;
  $$('[data-close]', sheet).forEach(b => b.onclick = () => closeSheet());
  if (onMount) onMount(sheet);
}
function closeSheet() {
  $('#sheet').hidden = true; $('#sheet-backdrop').hidden = true;
  $('#sheet-content').innerHTML = '';
  if (sheetResolve) { const r = sheetResolve; sheetResolve = null; r(false); }
  if (state.pendingRender) { state.pendingRender = false; render(); }
}
$('#sheet-backdrop').addEventListener('click', () => closeSheet());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

function confirmSheet(title, text, okLabel, danger) {
  return new Promise(resolve => {
    // Une confirmation remplace la fenêtre en cours.
    if (sheetResolve) { const r = sheetResolve; sheetResolve = null; r(false); }
    openSheet(`
      <h2>${esc(title)}</h2>
      ${danger ? `<div class="danger-box">${esc(text)}</div>` : `<p>${esc(text)}</p>`}
      <div class="actions">
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-big" data-yes>${esc(okLabel)}</button>
        <button class="btn btn-ghost btn-big" data-close>Annuler</button>
      </div>`, s => {
      $('[data-yes]', s).onclick = () => { sheetResolve = null; closeSheet(); resolve(true); };
    });
    sheetResolve = resolve;
  });
}

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// ---------- Démarrage ----------

if ('serviceWorker' in navigator && location.protocol !== 'file:' && params.get('sw') !== '0') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

initJoin();
if (state.code) {
  // Affichage immédiat (« Chargement… »), puis les données arrivent du cache du téléphone ou du réseau.
  if (state.profilId) { showScreen('screen-main'); $('#view').innerHTML = '<div class="empty">Chargement…</div>'; }
  startBackend().then(routeStart);
} else showScreen('screen-join');

// Exposé pour les tests automatiques.
window.__touge = { state, fmtTime };
