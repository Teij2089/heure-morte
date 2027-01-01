// Annonces Vinted — photos et annonces préparées à plusieurs (PWA). Ne publie jamais rien sur Vinted.
// Pas de framework : HTML + CSS + JavaScript, synchronisation via Firebase Firestore
// (même projet et même code familial que « Nos courses »).
//
// familles/<CODE>/vinted/<id> — écouté en direct
//   fiche  → nom, notes, prixSouhaite, deposant ('Anthony'|'Léa'), statut (voir logique.js),
//            thumb (miniature de la 1re photo), photos [{ id, w, h, poids }] dans l'ordre,
//            annonce { titre, description, … }, redigePar, lienVinted, publieAt, createdAt, updatedAt
//   modele → (id « modele ») texte : le modèle d'annonce s'il a été modifié dans l'application
// familles/<CODE>/vinted_photos/<id> — une photo par document, chargée à la demande (comme « Nos recettes »)
//   fiche, data (JPEG en data URL), thumb, updatedAt

import { firebaseConfig } from './firebase-config.js';
import {
  STATUTS, statutDe, ETATS, CHAMPS, esc, normalizeCode, lirePrix, nombrePrix, afficherPrix,
  valeurACopier, valeurAffichee, toutCopier, annonceVide, deplacer, nomPhoto, nettoyerLien, dimensions, markdownHtml
} from './logique.js';

const LS_FAMILY = 'vinted.famille';
const LS_ME = 'vinted.moi';
const LARGEUR_MAX = 1600;
const POIDS_MAX = 950000;      // un document Firestore est limité à 1 Mo, data URL comprise
const PHOTOS_MAX = 20;         // comme Vinted

const params = new URLSearchParams(location.search);
const USE_EMULATOR = params.get('emulateur') === '1';
const isConfigured = !!(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) && params.get('local') !== '1';

const state = {
  family: null, backend: null, status: 'loading', ready: false, error: null,
  docs: new Map(),
  filtre: 'tous',
  photos: new Map(),      // id → { url, blob, thumb } | 'chargement' | 'absente' (fiche ouverte seulement)
  photosDe: null,
  edition: null,          // formulaire ouvert : { id, photos, retirees, busy }
  modeleOrigine: null
};

// ---------- Utilitaires ----------

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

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

function showBanner(msg, red) {
  const b = $('#banner');
  b.hidden = !msg;
  b.textContent = msg || '';
  b.classList.toggle('red', !!red);
}

let sheetFocus = null;
function openSheet(html) {
  if ($('#sheet').hidden) sheetFocus = document.activeElement;
  $('#sheet-content').innerHTML = html;
  $('#sheet').hidden = false;
  $('#sheet-backdrop').hidden = false;
  const f = $('#sheet-content input, #sheet-content button');
  if (f) f.focus();
}
function closeSheet() {
  $('#sheet').hidden = true;
  $('#sheet-backdrop').hidden = true;
  $('#sheet-content').innerHTML = '';
  if (sheetFocus && sheetFocus.isConnected) sheetFocus.focus();
  sheetFocus = null;
}
$('#sheet-backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

async function copier(texte, quoi) {
  let ok = false;
  try { await navigator.clipboard.writeText(texte); ok = true; } catch {
    const ta = document.createElement('textarea');
    ta.value = texte;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch { /* refusé */ }
    ta.remove();
  }
  toast(ok ? `${quoi} ✓` : 'Impossible de copier ici');
}

function friendlyError(err) {
  const code = String((err && (err.code || err.message)) || err || '');
  if (/permission-denied|insufficient permissions/i.test(code)) {
    return 'Le partage n\'est pas encore activé : il faut publier les nouvelles règles Firebase (fichier vinted/firestore.rules). Rien n\'est enregistré pour l\'instant.';
  }
  if (/admin-restricted-operation|operation-not-allowed/.test(code)) return 'La connexion anonyme est désactivée dans Firebase.';
  if (/network-request-failed|unavailable/.test(code)) return 'Pas de connexion internet. Réessayez quand le réseau revient.';
  if (/resource-exhausted/i.test(code)) return 'La limite gratuite de Firebase est atteinte (place ou nombre d\'échanges du jour). Supprimez des fiches publiées ou réessayez demain.';
  return 'Problème de synchronisation : ' + code;
}

// ---------- Stockage : Firebase (partagé) ou local (mode test) ----------

async function createFirebaseBackend(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig, 'vinted');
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

  const col = fb.collection(db, 'familles', code, 'vinted');
  const photosCol = fb.collection(db, 'familles', code, 'vinted_photos');
  // Firestore garde les écritures hors ligne et ne « répond » qu'au retour du réseau.
  // On attend au plus 2,5 s : au-delà, l'écriture part toute seule plus tard.
  // Une erreur rapide (règles, place) est renvoyée à l'appelant.
  const run = p => {
    const q = p.catch(err => { h.onError(err); throw err; });
    q.catch(() => {});
    return Promise.race([q, new Promise(r => setTimeout(r, 2500))]);
  };
  const unsub = fb.onSnapshot(col, { includeMetadataChanges: true }, snap => {
    const docs = new Map();
    snap.forEach(d => docs.set(d.id, { ...d.data(), id: d.id }));
    h.onDocs(docs);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, h.onError);

  return {
    set: (id, data) => run(fb.setDoc(fb.doc(col, id), { ...data, updatedAt: Date.now() })),
    // Seuls les champs donnés sont modifiés (« annonce.titre » vise un seul champ de l'annonce).
    update: (id, patch) => run(fb.updateDoc(fb.doc(col, id), { ...patch, updatedAt: Date.now() })),
    remove: id => run(fb.deleteDoc(fb.doc(col, id))),
    removeFiche: (id, photoIds) => {
      const b = fb.writeBatch(db);
      b.delete(fb.doc(col, id));
      photoIds.forEach(p => b.delete(fb.doc(photosCol, p)));
      return run(b.commit());
    },
    getPhoto: id => Promise.race([
      fb.getDoc(fb.doc(photosCol, id)).then(s => (s.exists() ? s.data() : null), () => null),
      new Promise(r => setTimeout(() => r(null), 15000))
    ]),
    setPhoto: (id, data) => run(fb.setDoc(fb.doc(photosCol, id), { ...data, updatedAt: Date.now() })),
    deletePhoto: id => run(fb.deleteDoc(fb.doc(photosCol, id))),
    close: () => unsub()
  };
}

// Mode test (?local=1) : tout reste dans ce navigateur.
function createLocalBackend(code, h) {
  const key = 'vinted.local.' + code, pKey = 'vinted.local.photos.' + code;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
  const emit = () => {
    h.onDocs(new Map(Object.entries(read(key)).map(([id, d]) => [id, { ...d, id }])));
    h.onStatus('demo');
  };
  const change = (k, fn) => {
    const d = read(k);
    fn(d);
    try { localStorage.setItem(k, JSON.stringify(d)); } catch { throw new Error('mode test, plus de place dans ce navigateur'); }
    if (k === key) emit();
  };
  const poser = (doc, patch) => Object.entries(patch).forEach(([chemin, v]) => {
    const [a, b] = chemin.split('.');
    if (b) doc[a] = { ...doc[a], [b]: v }; else doc[a] = v;
  });
  setTimeout(emit, 0);
  return {
    set: async (id, data) => change(key, d => { d[id] = { ...data, updatedAt: Date.now() }; }),
    update: async (id, patch) => change(key, d => { if (d[id]) poser(d[id], { ...patch, updatedAt: Date.now() }); }),
    remove: async id => change(key, d => { delete d[id]; }),
    removeFiche: async (id, photoIds) => { change(pKey, p => photoIds.forEach(x => delete p[x])); change(key, d => { delete d[id]; }); },
    getPhoto: async id => read(pKey)[id] || null,
    setPhoto: async (id, data) => change(pKey, p => { p[id] = data; }),
    deletePhoto: async id => change(pKey, p => { delete p[id]; }),
    close: () => {}
  };
}

// ---------- Photos ----------

// Réduites sur le téléphone avant l'envoi. Refaire l'image enlève aussi la position GPS.
async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const draw = (w, h, sx, sy, sw, sh, q) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';                 // fond blanc (images transparentes)
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      const data = c.toDataURL('image/jpeg', q);
      c.width = c.height = 0;                    // libère la mémoire tout de suite (iPhone)
      return data;
    };
    let data, d;
    for (const [largeur, q] of [[LARGEUR_MAX, .85], [LARGEUR_MAX, .75], [LARGEUR_MAX, .62], [1280, .7], [1024, .62], [720, .55]]) {
      d = dimensions(w0, h0, largeur);
      data = draw(d.w, d.h, 0, 0, w0, h0, q);
      if (data.length <= POIDS_MAX) break;
    }
    if (data.length > POIDS_MAX || !data.startsWith('data:image/jpeg')) throw new Error('photo illisible');
    const s = Math.min(w0, h0);
    const thumb = draw(240, 240, (w0 - s) / 2, (h0 - s) / 2, s, s, .68);
    return { data, thumb, w: d.w, h: d.h };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

function dataUrlToBlob(data) {
  const bin = atob(data.slice(data.indexOf(',') + 1));
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: 'image/jpeg' });
}
function garderPhoto(id, { data, thumb }) {
  const blob = dataUrlToBlob(data);
  state.photos.set(id, { blob, url: URL.createObjectURL(blob), thumb });
}
// On ne garde en mémoire que les photos de la fiche ouverte.
function ouvrirPhotos(ficheId) {
  if (state.photosDe === ficheId) return;
  state.photos.forEach(p => { if (p.url) URL.revokeObjectURL(p.url); });
  state.photos = new Map();
  state.photosDe = ficheId;
}
async function chargerPhotos(fiche, apres) {
  const manquantes = (fiche.photos || []).filter(p => !state.photos.has(p.id));
  manquantes.forEach(p => state.photos.set(p.id, 'chargement'));
  await Promise.all(manquantes.map(async p => {
    const d = await state.backend.getPhoto(p.id);
    if (state.photosDe !== fiche.id) return;
    try { garderPhoto(p.id, d); } catch { state.photos.set(p.id, 'absente'); }
    apres();
  }));
}

function telechargerBlob(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
}
// iPhone : le menu de partage propose « Enregistrer les images » (dans Photos).
// Ailleurs : téléchargement direct, l'un après l'autre.
async function telecharger(fiche, indices) {
  const files = indices.map(i => ({ p: state.photos.get(fiche.photos[i].id), nom: nomPhoto(fiche.nom, i) }))
    .filter(x => x.p && x.p.blob)
    .map(x => new File([x.p.blob], x.nom, { type: 'image/jpeg' }));
  if (!files.length) { toast('Photos pas encore chargées'); return; }
  if (iOS && navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const f of files) {
    telechargerBlob(f, f.name);
    if (files.length > 1) await new Promise(r => setTimeout(r, 350));
  }
  toast(`${pluriel(files.length, 'photo')} dans Téléchargements ✓`);
}

// ---------- Écrans ----------

const fiches = () => Array.from(state.docs.values()).filter(d => d.type === 'fiche').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const ficheDe = id => { const d = state.docs.get(id); return d && d.type === 'fiche' ? d : null; };

function badge(f) {
  const s = statutDe(f.statut);
  return `<span class="statut ${s.id.startsWith('en-cours') ? 'en-cours' : s.id}">${s.emoji} ${s.label}</span>`;
}

// #/  #/nouvelle  #/f/<id>  #/f/<id>/modifier  #/f/<id>/annonce  #/modele  #/modele/modifier  #/reglages
function route() {
  const [a = '', b, c] = location.hash.replace(/^#\/?/, '').split('/');
  if (a === 'nouvelle') return { nom: 'edition', tab: 'nouvelle', id: null };
  if (a === 'f' && b) return { nom: c === 'modifier' ? 'edition' : c === 'annonce' ? 'annonce' : 'fiche', tab: 'liste', id: b };
  if (a === 'modele') return { nom: b === 'modifier' ? 'modele-edition' : 'modele', tab: 'modele' };
  if (a === 'reglages') return { nom: 'reglages', tab: 'reglages' };
  return { nom: 'liste', tab: 'liste' };
}

let dernierHtml = null, dernierHash = null;
function afficher(html) {
  if (html === dernierHtml) return;      // rien n'a changé : on ne touche pas à l'écran
  dernierHtml = html;
  $('#view').innerHTML = html;
}

function render() {
  if (!state.family) return;
  const r = route();
  const nouvelEcran = location.hash !== dernierHash;
  dernierHash = location.hash;
  $$('.tabbar a').forEach(a => {
    a.classList.toggle('on', a.dataset.tab === r.tab);
    if (a.dataset.tab === r.tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (nouvelEcran) { dernierHtml = null; state.edition = null; if (!$('#sheet').hidden) closeSheet(); }
  // Un formulaire ouvert n'est jamais réécrit par une mise à jour venue d'ailleurs.
  else if (['edition', 'annonce', 'modele-edition'].includes(r.nom) && $('#view form')) return;

  if (!state.ready && (r.id || ['liste', 'modele', 'modele-edition'].includes(r.nom))) afficher('<p class="vide">Chargement…</p>');
  else if (r.id && !ficheDe(r.id)) afficher('<a class="retour" href="#/">‹ Articles</a><p class="vide">Cette fiche n\'existe plus.</p>');
  else if (r.nom === 'liste') renderListe();
  else if (r.nom === 'fiche') renderFiche(ficheDe(r.id));
  else if (r.nom === 'edition') renderEdition(r.id);
  else if (r.nom === 'annonce') renderAnnonce(ficheDe(r.id));
  else if (r.nom === 'modele') renderModele(false);
  else if (r.nom === 'modele-edition') renderModele(true);
  else renderReglages();
  if (nouvelEcran) window.scrollTo(0, 0);
}

const SYNC = { ok: 'Partagé ✓', pending: 'Envoi…', offline: 'Hors ligne', demo: 'Mode test', loading: 'Connexion…' };
function updateSync() { const el = $('#sync'); if (el) el.textContent = SYNC[state.status]; }

function renderListe() {
  const toutes = fiches();
  const nb = id => toutes.filter(f => statutDe(f.statut).id === id).length;
  const liste = state.filtre === 'tous' ? toutes : toutes.filter(f => statutDe(f.statut).id === state.filtre);
  const chip = (id, txt, n) => `<button type="button" class="chip" data-act="filtre" data-v="${id}" aria-pressed="${state.filtre === id}">${txt} (${n})</button>`;
  const defilement = $('.filtres') ? $('.filtres').scrollLeft : 0;
  afficher(`<div class="tete"><h1>Annonces Vinted</h1><span id="sync" class="sync"></span></div>
    <div class="chips filtres" role="group" aria-label="Filtrer par statut">${chip('tous', 'Toutes', toutes.length)}${STATUTS.map(s => chip(s.id, s.label, nb(s.id))).join('')}</div>
    ${liste.map(f => `<a class="fiche" href="#/f/${esc(f.id)}">
      ${f.thumb ? `<img class="fiche-photo" src="${esc(f.thumb)}" alt="">` : '<span class="fiche-photo" aria-hidden="true">👕</span>'}
      <span class="fiche-txt"><span class="fiche-nom">${esc(f.nom)}</span>${badge(f)}
      <span class="small muted">${[f.deposant && 'Déposé par ' + esc(f.deposant), pluriel((f.photos || []).length, 'photo'), afficherPrix(lirePrix(f.annonce && f.annonce.prixConseille) ?? lirePrix(f.prixSouhaite))].filter(Boolean).join(' · ')}</span></span></a>`).join('')}
    ${liste.length ? '' : toutes.length ? '<p class="vide">Aucune fiche avec ce statut.</p>'
    : `<div class="vide"><div class="e" aria-hidden="true">👕</div><p>Aucune fiche pour le code <b>${esc(state.family)}</b>.</p><p class="small">Si vous en attendiez, vérifiez le code dans Réglages.</p><a class="btn btn-primary" href="#/nouvelle">Créer une fiche</a></div>`}`);
  if ($('.filtres')) $('.filtres').scrollLeft = defilement;
  updateSync();
}

function renderFiche(f) {
  ouvrirPhotos(f.id);
  const photos = f.photos || [];
  const a = f.annonce || {};
  const s = statutDe(f.statut);
  const pretes = photos.filter(p => (state.photos.get(p.id) || {}).blob).length;
  const enChargement = photos.some(p => !state.photos.has(p.id) || state.photos.get(p.id) === 'chargement');
  const lien = nettoyerLien(f.lienVinted);
  const vue = (p, i) => {
    const x = state.photos.get(p.id);
    const num = `<span class="photo-rang">${i + 1}</span>`;
    if (x === 'absente') return `<button type="button" class="photo-vue" data-act="photo-recharger" data-id="${esc(p.id)}">${num}Photo non chargée.<br>Toucher pour réessayer</button>`;
    if (!x || !x.url) return `<div class="photo-vue muted">${num}Chargement…</div>`;
    return `<button type="button" class="photo-vue" data-act="photo-voir" data-i="${i}" aria-label="Agrandir la photo ${i + 1}">${num}<img src="${x.url}" alt="Photo ${i + 1} : ${esc(f.nom)}"></button>`;
  };
  const champ = c => {
    const v = valeurAffichee(a, c);
    if (!v && !c.vinted) return '';
    return `<div class="champ ${c.id === 'infosManquantes' ? 'alerte' : ''}" data-champ="${c.id}"><div><div class="k">${c.label}</div><div class="v pre">${v ? esc(v) : '<span class="muted">—</span>'}</div></div>
      ${v ? `<button type="button" class="btn btn-small" data-act="copier" data-champ="${c.id}" aria-label="Copier : ${c.label}">Copier</button>` : ''}</div>`;
  };
  afficher(`<a class="retour" href="#/">‹ Articles</a>
    <div class="tete" style="margin-bottom:8px"><h1>${esc(f.nom)}</h1><a class="btn btn-small" href="#/f/${esc(f.id)}/modifier">Modifier</a></div>
    <p style="margin:0 0 14px">${badge(f)}${lien ? ` <a href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Voir sur Vinted ↗</a>` : ''}</p>

    <section class="card"><h2>Photos (${photos.length})</h2>
      ${photos.length ? `<div class="photos">${photos.map((p, i) => `<div class="photo">${vue(p, i)}
        <button type="button" class="btn btn-small" data-act="photo-dl" data-i="${i}" ${(state.photos.get(p.id) || {}).blob ? '' : 'disabled'} aria-label="Télécharger la photo ${i + 1}">⬇️ Télécharger</button></div>`).join('')}</div>
      <div class="actions"><button type="button" class="btn btn-primary" data-act="photos-dl" ${pretes && !enChargement ? '' : 'disabled'}>⬇️ ${enChargement ? `Chargement des photos (${pretes}/${photos.length})…` : pretes < photos.length ? `Télécharger les ${pretes} photos chargées (sur ${photos.length})` : 'Télécharger toutes les photos'}</button></div>`
      : '<p class="muted">Aucune photo.</p>'}
    </section>

    <section class="card"><h2>Notes du déposant</h2>
      <div class="pre">${f.notes ? esc(f.notes) : '<span class="muted">Aucune note.</span>'}</div>
      <p class="small muted" style="margin-bottom:0">${[f.deposant && 'Déposé par ' + esc(f.deposant), f.prixSouhaite != null && 'Prix souhaité : <b>' + afficherPrix(f.prixSouhaite) + '</b>'].filter(Boolean).join(' · ')}</p>
    </section>

    <section class="card"><div class="tete" style="margin-bottom:10px"><h2>Annonce rédigée</h2><a class="btn btn-small" href="#/f/${esc(f.id)}/annonce">${annonceVide(a) ? 'Écrire' : 'Corriger'}</a></div>
      ${annonceVide(a) ? '<p class="muted">Pas encore rédigée.</p>' : `${f.redigePar ? `<p class="small muted">Rédigée par ${esc(f.redigePar)}</p>` : ''}
      <button type="button" class="btn btn-primary btn-big" data-act="tout-copier" style="margin-bottom:10px">📋 Tout copier</button>
      ${CHAMPS.map(champ).join('')}`}
    </section>

    <section class="card"><h2>Statut</h2>
      <div class="statuts">${STATUTS.map(x => `<button type="button" class="chip" data-act="statut" data-v="${x.id}" aria-pressed="${x.id === s.id}">${x.emoji} ${x.label}</button>`).join('')}</div>
      ${s.id === 'publie' ? `<button type="button" class="btn btn-big" style="margin-top:10px" data-act="lien">🔗 ${lien ? 'Changer le' : 'Ajouter le'} lien Vinted</button>` : ''}
    </section>
    <button type="button" class="btn btn-danger btn-big" data-act="supprimer">Supprimer la fiche</button>`);
  if (state.backend && photos.some(p => !state.photos.has(p.id))) chargerPhotos(f, render);
}

// ---------- Créer / modifier une fiche ----------

function renderEdition(id) {
  const f = id ? ficheDe(id) : null;
  ouvrirPhotos(id || 'nouvelle');
  state.edition = { id, ficheId: id || newId('fiche'), photos: (f && f.photos || []).slice(), retirees: [], nouvelles: new Map(), busy: false };
  const qui = f ? f.deposant : localStorage.getItem(LS_ME);
  afficher(`<a class="retour" href="${id ? '#/f/' + esc(id) : '#/'}">‹ Annuler</a>
    <h1>${id ? 'Modifier la fiche' : 'Nouvelle fiche'}</h1>
    <form id="form-fiche" autocomplete="off">
      <span class="label">Photos</span>
      <div id="e-photos" class="photos"></div>
      <label class="photo-plus">📷 Ajouter des photos<span class="small muted">plusieurs à la fois, ${PHOTOS_MAX} au maximum</span>
        <input type="file" id="e-fichiers" accept="image/*" multiple></label>
      <label class="label" for="e-nom">Nom provisoire</label>
      <input id="e-nom" class="input" maxlength="120" placeholder="ex. Veste noire Nike" value="${esc(f ? f.nom : '')}">
      <label class="label" for="e-notes">Notes</label>
      <textarea id="e-notes" class="input" maxlength="5000" placeholder="Marque, taille, défauts, mesures, tout ce qui aide à rédiger…">${esc(f ? f.notes : '')}</textarea>
      <label class="label" for="e-prix">Prix souhaité en € (facultatif)</label>
      <input id="e-prix" class="input" inputmode="decimal" maxlength="10" placeholder="ex. 19" value="${esc(f ? nombrePrix(f.prixSouhaite) : '')}">
      <span class="label" id="l-qui">Qui dépose ?</span>
      <div class="chips" role="group" aria-labelledby="l-qui">${['Anthony', 'Léa'].map(n => `<button type="button" class="chip" data-act="qui" data-v="${n}" aria-pressed="${qui === n}">${n}</button>`).join('')}</div>
      <p id="e-erreur" class="error" role="alert" hidden></p>
      <div class="actions"><button type="submit" class="btn btn-primary btn-big" id="e-ok">${id ? 'Enregistrer' : 'Créer la fiche'}</button></div>
    </form>`);
  renderEditionPhotos();
  if (f && state.backend) chargerPhotos(f, renderEditionPhotos);
}

function renderEditionPhotos() {
  const e = state.edition, box = $('#e-photos');
  if (!e || !box) return;
  box.innerHTML = e.photos.map((p, i) => {
    const x = state.photos.get(p.id);
    return `<div class="photo"><div class="photo-vue muted"><span class="photo-rang">${i ? i + 1 : '1 · principale'}</span>${x && x.url ? `<img src="${x.url}" alt="Photo ${i + 1}">` : x === 'absente' ? 'Photo non chargée' : 'Chargement…'}</div>
      <div class="photo-outils">
        <button type="button" class="btn btn-small" data-act="p-gauche" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Avancer la photo ${i + 1}">◀</button>
        <button type="button" class="btn btn-small" data-act="p-retirer" data-i="${i}" aria-label="Retirer la photo ${i + 1}">✕</button>
        <button type="button" class="btn btn-small" data-act="p-droite" data-i="${i}" ${i < e.photos.length - 1 ? '' : 'disabled'} aria-label="Reculer la photo ${i + 1}">▶</button>
      </div></div>`;
  }).join('');
}

function occupe(oui, texte) {
  if (!state.edition) return;
  state.edition.busy = oui;
  const b = $('#e-ok');
  if (!b) return;
  b.dataset.texte ||= b.textContent;
  b.disabled = oui;
  b.textContent = oui ? texte : b.dataset.texte;
}

async function ajouterPhotos(files) {
  const e = state.edition;
  if (!e || e.busy) return;
  let ratees = 0, enTrop = 0;
  for (const [i, file] of files.entries()) {
    if (e.photos.length >= PHOTOS_MAX) { enTrop = files.length - i; break; }
    occupe(true, `Préparation de la photo ${i + 1}/${files.length}…`);
    try {
      const p = await readPhoto(file);
      if (state.edition !== e) return;       // écran quitté entre-temps
      const id = newId('photo');
      garderPhoto(id, p);
      e.nouvelles.set(id, { data: p.data, thumb: p.thumb });
      e.photos.push({ id, w: p.w, h: p.h, poids: p.data.length });
      renderEditionPhotos();
    } catch { ratees++; }
  }
  if (state.edition !== e) return;
  occupe(false);
  if (ratees) toast(`${pluriel(ratees, 'photo')} impossible${ratees > 1 ? 's' : ''} à lire`, 4000);
  else if (enTrop) toast(`${PHOTOS_MAX} photos au maximum : ${enTrop} non ajoutée${enTrop > 1 ? 's' : ''}`, 4000);
}

async function enregistrerFiche() {
  const e = state.edition;
  if (!e || e.busy) return;
  const erreur = m => { const p = $('#e-erreur'); p.textContent = m || ''; p.hidden = !m; };
  erreur('');
  if (!state.backend) { erreur('Connexion en cours, réessayez dans un instant.'); return; }
  const nom = $('#e-nom').value.trim(), notes = $('#e-notes').value.trim(), prixTxt = $('#e-prix').value.trim();
  const prixSouhaite = lirePrix(prixTxt);
  const qui = $('[data-act="qui"][aria-pressed="true"]');
  if (!nom) { erreur('Donnez un nom provisoire à l\'article.'); $('#e-nom').focus(); return; }
  if (prixTxt && prixSouhaite == null) { erreur('Le prix souhaité doit être un nombre.'); $('#e-prix').focus(); return; }
  if (!qui) { erreur('Indiquez qui dépose l\'article.'); return; }
  const f = e.id ? ficheDe(e.id) : null;
  if (e.id && !f) { erreur('Cette fiche a été supprimée entre-temps.'); return; }

  // Miniature de la liste : celle de la première photo.
  const p0 = e.photos[0], x0 = p0 && state.photos.get(p0.id);
  const inchangee = f && p0 && f.photos && f.photos[0] && f.photos[0].id === p0.id;
  const thumb = !p0 ? '' : inchangee ? f.thumb : (x0 && x0.thumb) || '';
  const champs = { nom, notes, prixSouhaite, deposant: qui.dataset.v, photos: e.photos, thumb };
  occupe(true, 'Enregistrement…');
  try {
    // Les photos partent avant la fiche : personne ne voit une fiche dont les photos manquent.
    const nouvelles = e.photos.filter(p => e.nouvelles.has(p.id));
    for (const [i, p] of nouvelles.entries()) {
      occupe(true, `Envoi de la photo ${i + 1}/${nouvelles.length}…`);
      await state.backend.setPhoto(p.id, { fiche: e.ficheId, ...e.nouvelles.get(p.id) });
      e.nouvelles.delete(p.id);
    }
    if (f) await state.backend.update(f.id, champs);
    else await state.backend.set(e.ficheId, { type: 'fiche', ...champs, statut: 'a-rediger', annonce: {}, redigePar: '', lienVinted: '', createdAt: Date.now() });
    for (const id of e.retirees) await state.backend.deletePhoto(id).catch(() => {});
  } catch (err) {
    occupe(false);
    if (state.edition === e) erreur('Pas enregistré. ' + friendlyError(err));
    return;
  }
  localStorage.setItem(LS_ME, qui.dataset.v);
  toast(f ? 'Fiche enregistrée ✓' : 'Fiche créée ✓');
  if (state.edition === e) location.replace('#/f/' + e.ficheId);
}

// ---------- Écrire ou corriger l'annonce à la main ----------

function renderAnnonce(f) {
  const a = f.annonce || {};
  const champ = c => {
    const v = c.prix ? nombrePrix(lirePrix(a[c.id])) : a[c.id] || '';
    const tete = `<label class="label" for="a-${c.id}">${c.label}${c.prix ? ' (€)' : ''}${c.max ? ` <span class="compte" data-pour="a-${c.id}"></span>` : ''}</label>`;
    if (c.id === 'etat') return `${tete}<select id="a-etat" class="input"><option value="">—</option>${ETATS.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
    if (c.long) return `${tete}<textarea id="a-${c.id}" class="input" maxlength="8000" ${c.id === 'description' ? 'rows="12"' : ''}>${esc(v)}</textarea>`;
    return `${tete}<input id="a-${c.id}" class="input" maxlength="${c.max || 300}" ${c.prix ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
  };
  afficher(`<a class="retour" href="#/f/${esc(f.id)}">‹ Annuler</a><h1>Annonce : ${esc(f.nom)}</h1>
    <form id="form-annonce" autocomplete="off">${CHAMPS.map(champ).join('')}
      <p id="e-erreur" class="error" role="alert" hidden></p>
      <div class="actions"><button type="submit" class="btn btn-primary btn-big">Enregistrer l'annonce</button></div></form>`);
  $$('#form-annonce .input').forEach(i => { i.dataset.avant = i.value; });
  compter();
}
function compter() {
  $$('.compte').forEach(c => { const n = $('#' + c.dataset.pour).value.length; c.textContent = `${n}/100`; c.classList.toggle('trop', n > 100); });
}
async function enregistrerAnnonce(id) {
  // Seuls les champs touchés sont écrits : le travail d'un assistant au même moment n'est pas effacé.
  const patch = {};
  for (const c of CHAMPS) {
    const i = $('#a-' + c.id);
    if (i.value === i.dataset.avant) continue;
    const v = i.value.trim();
    if (c.prix && v && lirePrix(v) == null) { $('#e-erreur').textContent = 'Le prix conseillé doit être un nombre.'; $('#e-erreur').hidden = false; i.focus(); return; }
    patch['annonce.' + c.id] = c.prix ? lirePrix(v) : v;
  }
  if (Object.keys(patch).length && !(await ecrire(() => state.backend.update(id, patch), 'Annonce enregistrée ✓'))) return;
  location.replace('#/f/' + id);
}

// Écriture simple avec message ; renvoie false si elle est refusée.
async function ecrire(fn, ok) {
  if (!state.backend) { toast('Connexion en cours, réessayez'); return false; }
  try { await fn(); if (ok) toast(ok); return true; } catch (err) { toast('Pas enregistré. ' + friendlyError(err), 6000); return false; }
}

// ---------- Modèle d'annonce ----------

async function chargerModele() {
  try {
    const r = await fetch('modele-annonce.md');
    if (!r.ok) throw new Error();
    state.modeleOrigine = await r.text();
  } catch { state.modeleOrigine = ''; }
  render();
}
function renderModele(edition) {
  if (state.modeleOrigine == null) { afficher('<p class="vide">Chargement…</p>'); chargerModele(); return; }
  const m = state.docs.get('modele');
  const texte = (m && m.texte) || state.modeleOrigine;
  if (edition) {
    afficher(`<a class="retour" href="#/modele">‹ Annuler</a><h1>Modifier le modèle</h1>
      <p class="hint">Les assistants (Aurum, le Muse de Léa, Osmium) utiliseront cette version dès qu'elle est enregistrée. « ## » fait un titre, « - » une liste, « **mot** » du gras.</p>
      <form id="form-modele"><textarea id="m-texte" class="input input-modele" maxlength="50000" aria-label="Texte du modèle">${esc(texte)}</textarea>
      <div class="actions"><button type="submit" class="btn btn-primary btn-big">Enregistrer le modèle</button></div></form>`);
    return;
  }
  afficher(`<div class="tete" style="margin-bottom:6px"><h1>Modèle d'annonce</h1><a class="btn btn-small" href="#/modele/modifier">Modifier</a></div>
    <p class="hint">${m && m.texte ? `Version modifiée dans l'application le ${new Date(m.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Version d\'origine.'}</p>
    <div class="card modele">${texte ? markdownHtml(texte) : '<p>Modèle introuvable sans réseau. Réessayez une fois connecté.</p>'}</div>
    <div class="actions"><button type="button" class="btn" data-act="modele-copier">📋 Copier le modèle</button>
    ${m && m.texte ? '<button type="button" class="btn btn-ghost" data-act="modele-origine">Revenir à la version d\'origine</button>' : ''}</div>`);
}

// ---------- Réglages ----------

function renderReglages() {
  const poids = fiches().flatMap(f => f.photos || []).reduce((s, p) => s + (p.poids || 0), 0);
  afficher(`<div class="tete" style="margin-bottom:14px"><h1>Réglages</h1><span id="sync" class="sync"></span></div>
    <section class="card"><h2>Code familial</h2><div class="code-display">${esc(state.family)}</div>
      <p class="hint">Le même sur les deux téléphones. Il donne accès à toutes les données familiales : ne le donnez qu'à la famille et à vos assistants.</p>
      <div class="actions"><button type="button" class="btn" data-act="code-copier">Copier le code</button>
      <button type="button" class="btn btn-ghost" data-act="code-changer">Changer de code</button></div></section>
    <section class="card"><h2>Place utilisée</h2><p style="margin:0"><b>${(poids / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo</b> de photos.</p>
      <p class="hint" style="margin-bottom:0">La base gratuite contient 1 000 Mo, partagés avec les autres applications familiales. Supprimer une fiche vendue libère la place de ses photos.</p></section>`);
  updateSync();
}

// ---------- Actions ----------

document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const { act, v } = el.dataset;
  const i = Number(el.dataset.i);
  const e = state.edition;
  const r = route();
  const f = r.id ? ficheDe(r.id) : null;
  switch (act) {
    case 'fermer': closeSheet(); break;
    case 'filtre': state.filtre = v; render(); break;
    case 'qui': $$('[data-act="qui"]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); break;
    case 'p-gauche': case 'p-droite': {
      if (!e || e.busy) break;
      const vers = act === 'p-gauche' ? i - 1 : i + 1;
      e.photos = deplacer(e.photos, i, vers);
      renderEditionPhotos();
      const b = $(`[data-act="${act}"][data-i="${vers}"]`);
      if (b && !b.disabled) b.focus();
      break;
    }
    case 'p-retirer': {
      if (!e || e.busy) break;
      const [p] = e.photos.splice(i, 1);
      if (!e.nouvelles.delete(p.id)) e.retirees.push(p.id);
      renderEditionPhotos();
      break;
    }
    case 'photo-voir': {
      const p = f && state.photos.get(f.photos[i].id);
      if (p && p.url) openSheet(`<img class="grande" src="${p.url}" alt="Photo ${i + 1}"><div class="actions"><button type="button" class="btn btn-big" data-act="fermer">Fermer</button></div>`);
      break;
    }
    case 'photo-recharger': state.photos.delete(el.dataset.id); render(); break;
    case 'photo-dl': if (f) telecharger(f, [i]); break;
    case 'photos-dl': if (f) telecharger(f, f.photos.map((_, k) => k)); break;
    case 'copier': {
      const c = CHAMPS.find(x => x.id === el.dataset.champ);
      if (f) copier(valeurACopier(f.annonce, c), `${c.label} : copié`);
      break;
    }
    case 'tout-copier': if (f) copier(toutCopier(f.annonce), 'Annonce copiée'); break;
    case 'statut':
      if (!f) break;
      if (v === 'publie') { if (statutDe(f.statut).id !== v) feuilleLien(f, true); } else if (v !== statutDe(f.statut).id) ecrire(() => state.backend.update(f.id, { statut: v }), statutDe(v).label + ' ✓');
      break;
    case 'lien': if (f) feuilleLien(f, false); break;
    case 'supprimer':
      if (f) openSheet(`<h2>Supprimer « ${esc(f.nom)} » ?</h2><p>La fiche, ses ${pluriel((f.photos || []).length, 'photo')} et son annonce seront effacées sur tous les téléphones. On ne peut pas revenir en arrière.</p>
        <div class="actions"><button type="button" class="btn btn-big" data-act="fermer">Annuler</button><button type="button" class="btn btn-danger btn-big" data-act="supprimer-oui">Supprimer</button></div>`);
      break;
    case 'supprimer-oui':
      closeSheet();
      if (f && await ecrire(() => state.backend.removeFiche(f.id, (f.photos || []).map(p => p.id)), 'Fiche supprimée')) location.replace('#/');
      break;
    case 'modele-copier': copier((state.docs.get('modele') || {}).texte || state.modeleOrigine || '', 'Modèle copié'); break;
    case 'modele-origine':
      openSheet(`<h2>Revenir à la version d'origine ?</h2><p>Vos modifications du modèle seront effacées, pour tout le monde.</p>
        <div class="actions"><button type="button" class="btn btn-big" data-act="fermer">Annuler</button><button type="button" class="btn btn-danger btn-big" data-act="modele-origine-oui">Revenir à l'origine</button></div>`);
      break;
    case 'modele-origine-oui': closeSheet(); ecrire(() => state.backend.remove('modele'), 'Modèle d\'origine remis ✓'); break;
    case 'code-copier': copier(state.family, 'Code copié'); break;
    case 'code-changer':
      openSheet(`<h2>Changer de code familial ?</h2><p>Rien n'est effacé : tout reste rangé sous le code <b>${esc(state.family)}</b>.</p>
        <div class="actions"><button type="button" class="btn btn-big" data-act="fermer">Annuler</button><button type="button" class="btn btn-primary btn-big" data-act="code-changer-oui">Changer de code</button></div>`);
      break;
    case 'code-changer-oui': {
      localStorage.removeItem(LS_FAMILY);
      const url = new URL(location.href);
      url.searchParams.delete('famille');
      url.hash = '';
      location.replace(url);
      break;
    }
  }
});

function feuilleLien(f, publier) {
  openSheet(`<h2>${publier ? 'Marquer comme publié' : 'Lien Vinted'}</h2>
    <form id="form-lien" data-id="${esc(f.id)}" data-publier="${publier ? '1' : ''}" autocomplete="off">
      <label class="label" for="l-lien">Lien de l'annonce sur Vinted (facultatif)</label>
      <input id="l-lien" class="input" inputmode="url" maxlength="500" placeholder="https://www.vinted.fr/items/…" value="${esc(f.lienVinted || '')}">
      <p id="l-erreur" class="error" role="alert" hidden>Ce n'est pas un lien. Collez l'adresse de l'annonce ou laissez vide.</p>
      <div class="actions"><button type="submit" class="btn btn-primary btn-big">${publier ? 'C\'est publié' : 'Enregistrer'}</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="fermer">Annuler</button></div></form>`);
}

document.addEventListener('submit', async ev => {
  const form = ev.target;
  if (form.id === 'form-join') return;
  ev.preventDefault();
  if (form.id === 'form-fiche') enregistrerFiche();
  if (form.id === 'form-annonce') enregistrerAnnonce(route().id);
  if (form.id === 'form-modele') {
    const texte = $('#m-texte').value.trim();
    if (!texte) { toast('Le modèle ne peut pas être vide'); return; }
    if (await ecrire(() => state.backend.set('modele', { type: 'modele', texte: texte + '\n' }), 'Modèle enregistré ✓')) location.replace('#/modele');
  }
  if (form.id === 'form-lien') {
    const lienVinted = nettoyerLien($('#l-lien').value);
    if (lienVinted === null) { $('#l-erreur').hidden = false; return; }
    const { id, publier } = form.dataset;
    closeSheet();
    ecrire(() => state.backend.update(id, publier ? { statut: 'publie', publieAt: Date.now(), lienVinted } : { lienVinted }), publier ? 'Publié ✓' : 'Lien enregistré ✓');
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'e-fichiers') return;
  const files = Array.from(e.target.files);
  e.target.value = '';
  if (files.length) ajouterPhotos(files);
});
document.addEventListener('input', e => { if (e.target.id === 'a-titre') compter(); });
window.addEventListener('hashchange', render);

// ---------- Démarrage ----------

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
    onDocs: docs => {
      // Le tout premier envoi peut arriver avant que la connexion soit prête : on le rejoue.
      if (!state.backend) { setTimeout(() => handlers.onDocs(docs), 30); return; }
      state.docs = docs;
      state.ready = true;
      render();
    },
    onStatus: s => {
      state.status = s;
      if (s === 'ok' && state.error) { state.error = null; showBanner(null); }
      updateSync();
    },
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

function showJoin() {
  $('#screen-join').hidden = false;
  const found = ['courses', 'maison', 'bebe', 'recettes', 'frigo', 'garage'].map(k => normalizeCode(localStorage.getItem(k + '.famille'))).find(c => c.length >= 6);
  if (found) {
    $('#join-suggest').innerHTML = `<div class="card"><p style="margin-top:0">Code trouvé sur ce téléphone :</p>
      <div class="code-display">${esc(found)}</div>
      <button type="button" class="btn btn-primary btn-big" id="btn-use-found">Utiliser ce code</button></div>`;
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

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

(function init() {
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
