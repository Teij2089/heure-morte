// Notre maison — base commune aux trois écrans (courses, frigo, recettes) :
// état partagé, connexion Firebase, navigation, fenêtres du bas, messages.
//
// Les données sont celles des trois anciennes applications (« Nos courses »,
// « Notre frigo », « Nos recettes ») : même projet Firebase, mêmes collections,
// mêmes champs. Voir notre-maison/README.md.

import { firebaseConfig } from './firebase-config.js';

export const LS = {
  family: 'maison.famille',
  me: 'maison.prenom',
  theme: 'maison.theme',
  text: 'maison.texte',
  fridge: 'maison.proposerFrigo',      // « 0 » = ne pas proposer de ranger au frigo
  timers: 'maison.minuteurs',
  draft: 'maison.brouillon',
  cookSize: 'maison.taille-cuisine'
};
// Codes et prénom déjà enregistrés sur ce téléphone par les anciennes applications (même site).
export const OLD_FAMILY_KEYS = ['courses.famille', 'frigo.famille', 'recettes.famille'];
const OLD_ME = 'recettes.prenom';

// Lu une seule fois au chargement (tests automatiques : émulateurs locaux).
export const USE_EMULATOR = new URLSearchParams(location.search).get('emulateur') === '1';

const COLLECTIONS = ['articles', 'memoire', 'inventaire', 'habitudes', 'historique', 'recettes'];

export const state = {
  family: null,
  backend: null,
  status: 'loading',
  loaded: new Set(),      // collections déjà reçues
  denied: new Set(),      // collections refusées par les règles Firebase
  articles: new Map(),    // liste de courses
  memory: new Map(),      // dernier prix, magasin et rayon de chaque article
  stock: new Map(),       // inventaire du frigo et des placards
  habits: new Map(),      // produits fréquents de l'inventaire
  history: new Map(),     // produits terminés, jetés, cuisinés
  recipes: new Map(),     // carnet de recettes
  route: { name: null }
};
const TARGET = { articles: 'articles', memoire: 'memory', inventaire: 'stock', habitudes: 'habits', historique: 'history', recettes: 'recipes' };

// ---------- Utilitaires ----------

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
export const strip = ({ id, ...rest }) => rest;
export const stockList = () => [...state.stock.values()];
export const vibrate = p => { if (navigator.vibrate) navigator.vibrate(p); };

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function newId() {
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return Date.now().toString(36) + Array.from(b, x => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

export function normalizeCode(c) {
  return String(c || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');
}

export function parseNum(v) {
  const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export const me = () => (localStorage.getItem(LS.me) ?? localStorage.getItem(OLD_ME) ?? '').trim();
export const cleanName = v => String(v || '').trim().replace(/[.~*/\[\]`]/g, '');

export async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copiez ce texte :', text); }
}

export async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  copyText(text, '📋 Copié : collez-le dans un SMS ou WhatsApp');
}

// ---------- Firebase ----------

export async function connect(code, { onData, onStatus }) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig);
  const auth = fb.getAuth(app);
  let db;
  try {
    db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  } catch {
    db = fb.initializeFirestore(app, {});
  }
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

  const cols = Object.fromEntries([...COLLECTIONS, 'photos'].map(n => [n, fb.collection(db, 'familles', code, n)]));

  // Le point de synchronisation tient compte de toutes les collections.
  const meta = new Map();
  const emitStatus = () => {
    const all = [...meta.values()];
    onStatus(all.some(m => m.hasPendingWrites) ? 'pending' : all.some(m => m.fromCache) ? 'offline' : 'ok');
  };
  for (const name of COLLECTIONS) {
    fb.onSnapshot(cols[name], { includeMetadataChanges: true }, snap => {
      meta.set(name, { hasPendingWrites: snap.metadata.hasPendingWrites, fromCache: snap.metadata.fromCache });
      if (!state.loaded.has(name) || snap.docChanges().length) {
        const m = new Map();
        snap.forEach(d => m.set(d.id, { id: d.id, ...d.data() }));
        state[TARGET[name]] = m;
        state.loaded.add(name);
        onData(name);
      }
      emitStatus();
    }, err => {
      meta.delete(name);
      if (isDenied(err)) state.denied.add(name);
      state.loaded.add(name);
      showError(err);
      onData(name);
    });
  }

  // Hors ligne, Firestore garde l'écriture et ne « répond » qu'au retour du réseau :
  // on attend au plus 2,5 s. Renvoie false si Firebase a refusé.
  const run = p => Promise.race([
    p.then(() => true, err => { showError(err); return false; }),
    new Promise(r => setTimeout(() => r(true), 2500))
  ]);

  return {
    // ops : [{ type: 'set' | 'merge' | 'update' | 'field' | 'delete', col, id, data }], écrites d'un seul coup.
    batch: ops => {
      const b = fb.writeBatch(db);
      for (const o of ops) {
        const ref = fb.doc(cols[o.col], o.id);
        if (o.type === 'set') b.set(ref, o.data);
        else if (o.type === 'merge') b.set(ref, o.data, { merge: true });
        else if (o.type === 'update') b.update(ref, o.data);
        else if (o.type === 'field') b.update(ref, new fb.FieldPath(...o.path), o.value);
        else if (o.type === 'delete') b.delete(ref);
      }
      return run(b.commit());
    },
    increment: fb.increment,
    arrayUnion: fb.arrayUnion,
    arrayRemove: fb.arrayRemove,
    deleteField: fb.deleteField,
    getPhoto: id => Promise.race([
      fb.getDoc(fb.doc(cols.photos, id)).then(s => (s.exists() ? s.data().data : null), () => null),
      new Promise(r => setTimeout(() => r(null), 6000))
    ])
  };
}

// Écrit un lot de modifications (tout ou rien). Renvoie false si rien n'a pu être enregistré.
export function save(ops) {
  if (!state.backend) { toast('Connexion en cours, réessayez dans un instant'); return Promise.resolve(false); }
  return ops.length ? state.backend.batch(ops) : Promise.resolve(true);
}

// Avant un calcul anti-doublon : la liste et l'inventaire doivent être arrivés.
export function ready(...names) {
  if (state.backend && names.every(n => state.loaded.has(n))) return true;
  toast('Chargement en cours, réessayez dans un instant');
  return false;
}

// Anciennes valeurs des champs modifiés, pour le bouton « Annuler ».
export function previousValues(current, patch) {
  const out = {};
  for (const k of Object.keys(patch)) out[k] = current && current[k] !== undefined ? current[k] : state.backend.deleteField();
  return out;
}

// ---------- Erreurs ----------

const isDenied = err => String((err && err.code) || '').includes('permission-denied');

export function explainError(err) {
  const code = String((err && err.code) || '');
  if (isDenied(err)) return 'Accès refusé par Firebase : les règles de sécurité publiées ne sont pas à jour (fichier notre-frigo/firestore.rules).';
  if (/admin-restricted-operation|operation-not-allowed/.test(code)) return 'La connexion anonyme n’est pas activée dans Firebase (Authentication → Anonyme).';
  if (/unavailable|network/.test(code)) return 'Pas de réseau pour le moment.';
  if (code.includes('not-found')) return 'Cet élément vient d’être supprimé sur l’autre téléphone.';
  if (/resource-exhausted|invalid-argument/.test(code)) return 'C’est trop lourd à enregistrer. Essayez sans la photo.';
  return 'Erreur de synchronisation : ' + (err && err.message ? err.message : err);
}

let errorTimer = null;
export function showError(err, { sticky = isDenied(err) } = {}) {
  console.error(err);
  const el = $('#error-banner');
  el.textContent = explainError(err);
  el.hidden = false;
  clearTimeout(errorTimer);
  if (!sticky) errorTimer = setTimeout(() => { el.hidden = true; }, 8000);
}

// ---------- Navigation (adresse #/…) : le bouton « retour » du téléphone fonctionne ----------

let onRoute = () => {};
export const setRouter = fn => { onRoute = fn; };
const depth = () => (history.state && history.state.depth) || 0;

export function go(hash, { replace = false } = {}) {
  if (replace) history.replaceState({ depth: depth() }, '', hash);
  else history.pushState({ depth: depth() + 1 }, '', hash);
  onRoute();
}

export function goBack(fallback) {
  if (depth() > 0) history.back();
  else go(fallback, { replace: true });
}

window.addEventListener('popstate', () => {
  if (sheetOpen) {
    hideSheet();
    closing = false;
    const after = afterClose;
    afterClose = null;
    if (location.hash !== state.route.hash) onRoute();
    if (after) after();
    return;
  }
  if (location.hash !== state.route.hash) onRoute();
});

// ---------- Fenêtres du bas ----------

let sheetOpen = false, closing = false, afterClose = null, onSheetClose = null, sheetRefresh = null;
export const isSheetOpen = () => sheetOpen;
export const refreshSheet = () => { if (sheetOpen && !closing && sheetRefresh) sheetRefresh(); };

export function openSheet(html, onMount, { onClose = null, onRefresh = null } = {}) {
  if (closing) {      // une autre fenêtre se ferme : on attend son tour
    const prev = afterClose;
    afterClose = () => { if (prev) prev(); openSheet(html, onMount, { onClose, onRefresh }); };
    return;
  }
  runOnClose();
  hideToast();
  // Un nouveau conteneur à chaque fois : les écouteurs de la fenêtre précédente disparaissent avec elle.
  const root = document.createElement('div');
  root.id = 'sheet-content';
  root.innerHTML = html;
  $('#sheet-content').replaceWith(root);
  $('#sheet').hidden = false;
  $('#sheet-backdrop').hidden = false;
  requestAnimationFrame(() => { if (sheetOpen) { $('#sheet').classList.add('open'); $('#sheet-backdrop').classList.add('open'); } });
  if (!sheetOpen) {
    sheetOpen = true;
    document.body.classList.add('sheet-on');
    history.pushState({ sheet: true, depth: depth() }, '', location.hash || '#/courses');
  }
  onSheetClose = onClose;
  sheetRefresh = onRefresh;
  $('#sheet').scrollTop = 0;
  if (onMount) onMount(root);
}

function runOnClose() { const f = onSheetClose; onSheetClose = null; if (f) f(); }

function hideSheet() {
  sheetOpen = false;
  sheetRefresh = null;
  document.body.classList.remove('sheet-on');
  runOnClose();
  $('#sheet').classList.remove('open');
  $('#sheet-backdrop').classList.remove('open');
  setTimeout(() => {
    if (sheetOpen) return;
    $('#sheet').hidden = true;
    $('#sheet-backdrop').hidden = true;
    $('#sheet-content').innerHTML = '';
  }, 220);
}

// after : action à faire une fois la fenêtre fermée (changer d'écran, ouvrir une autre fenêtre…).
export function closeSheet(after) {
  if (typeof after !== 'function') after = null;
  if (!sheetOpen) { if (after) after(); return; }
  if (closing) return;
  closing = true;
  afterClose = after;
  history.back();      // → popstate → hideSheet → after
}

// ---------- Messages ----------

let toastTimer = null;
export function toast(msg, { action, onAction, duration } = {}) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  el.hidden = false;
  if (action) $('button', el).onclick = () => { hideToast(); onAction(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, duration || (action ? 7000 : 3000));
}
export function hideToast() { $('#toast').hidden = true; }

// ---------- Morceaux d'écran communs ----------

export const emptyHtml = (icon, title, text = '', extra = '') =>
  `<div class="empty"><div class="empty-icon" aria-hidden="true">${icon}</div><p><b>${title}</b></p>${text ? `<p class="muted">${text}</p>` : ''}${extra}</div>`;
export const loadingHtml = () => `<div class="empty"><p class="muted">Chargement…</p></div>`;
export const deniedHtml = () => emptyHtml('🔒', 'Accès refusé par Firebase', 'Les règles de sécurité publiées ne connaissent pas encore cette partie. Il faut publier celles du fichier <b>notre-frigo/firestore.rules</b> dans la console Firebase, puis rouvrir l’application.');
export const segHtml = (attr, cur, opts, cls = '') =>
  `<div class="seg ${cls}">${opts.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" class="${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
