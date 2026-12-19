// Cendrebrume — synchronisation entre téléphones.
// Firestore : groupes/<CODE>/cendre/<doc>  (projet Firebase commun aux applications du dépôt).
//   etat      : l'état de la partie (JSON), écrit par l'hôte
//   meta      : infos de création
//   j_<uid>   : un document par téléphone (nom, héros choisi, présence, entrées du joueur)
// Mode test sans Firebase : ?local=1 (synchro entre onglets du même navigateur).
import { firebaseConfig } from './firebase-config.js';

const params = new URLSearchParams(location.search);
export const modeLocal = params.get('local') === '1' || !(firebaseConfig && firebaseConfig.apiKey);

export async function connecter(code, h) {
  return modeLocal ? local(code, h) : firebase(code, h);
}

async function firebase(code, h) {
  const fb = await import('./vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig, 'cendrebrume');
  const auth = fb.getAuth(app);
  let db;
  try { db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) }); }
  catch (e) { db = fb.initializeFirestore(app, {}); }
  if (params.get('emulateur') === '1') { fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fb.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  const user = await new Promise((resolve, reject) => {
    let tried = false;
    const unsub = fb.onAuthStateChanged(auth, u => {
      if (u) { unsub(); resolve(u); return; }
      if (tried) return; tried = true;
      fb.signInAnonymously(auth).catch(err => { unsub(); reject(err); });
    });
  });
  const col = fb.collection(db, 'groupes', code, 'cendre');
  const fail = e => h.onError && h.onError(e);
  const unsub = fb.onSnapshot(col, { includeMetadataChanges: true }, snap => {
    const docs = new Map();
    snap.forEach(d => {
      const data = d.data({ serverTimestamps: 'estimate' });
      if (data.vu && typeof data.vu.toMillis === 'function') data.vu = data.vu.toMillis();
      docs.set(d.id, { id: d.id, ...data });
    });
    h.onDocs(docs, !snap.metadata.fromCache);
    h.onStatus(snap.metadata.hasPendingWrites ? 'pending' : snap.metadata.fromCache ? 'offline' : 'ok');
  }, fail);
  const moi = 'j_' + user.uid;
  return {
    kind: 'firebase', uid: user.uid,
    ecrireEtat: (json, rev) => fb.setDoc(fb.doc(col, 'etat'), { type: 'etat', json, rev, par: user.uid, t: fb.serverTimestamp() }).catch(fail),
    ecrireMeta: data => fb.setDoc(fb.doc(col, 'meta'), { type: 'meta', ...data }).catch(fail),
    ecrireJoueur: data => fb.setDoc(fb.doc(col, moi), { type: 'joueur', uid: user.uid, ...data, vu: fb.serverTimestamp() }, { merge: true }).catch(fail),
    battement: () => fb.updateDoc(fb.doc(col, moi), { vu: fb.serverTimestamp() }).catch(() => {}),
    fermer: () => unsub()
  };
}

function local(code, h) {
  const key = 'cendre.local.' + code;
  const lire = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  let data = lire();
  const emettre = () => { h.onDocs(new Map(Object.entries(data).map(([id, d]) => [id, { ...d, id }])), true); h.onStatus('local'); };
  const sauver = () => { try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { h.onError && h.onError(e); } emettre(); };
  const onStorage = e => { if (e.key === key) { data = lire(); emettre(); } };
  window.addEventListener('storage', onStorage);
  setTimeout(emettre, 0);
  // Chaque onglet est un « téléphone » différent.
  let uid = sessionStorage.getItem('cendre.localUid');
  if (!uid) { uid = 'L' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('cendre.localUid', uid); }
  const moi = 'j_' + uid;
  const fusion = (a, b) => { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? fusion(o[k], v) : v; return o; };
  const maj = (id, patch) => { data = lire(); data[id] = fusion(data[id], patch); sauver(); };
  return {
    kind: 'local', uid,
    ecrireEtat: async (json, rev) => maj('etat', { type: 'etat', json, rev, par: uid, t: Date.now() }),
    ecrireMeta: async d => maj('meta', { type: 'meta', ...d }),
    ecrireJoueur: async d => maj(moi, { type: 'joueur', uid, ...d, vu: Date.now() }),
    battement: async () => maj(moi, { vu: Date.now() }),
    fermer: () => window.removeEventListener('storage', onStorage)
  };
}

// Présence : comparée au battement le plus récent (évite les écarts d'horloge entre téléphones).
export const ABSENCE = 35000;
export function presents(joueurs) {
  const max = Math.max(0, ...joueurs.map(j => j.vu || 0));
  return new Set(joueurs.filter(j => (j.vu || 0) >= max - ABSENCE).map(j => j.uid));
}
export function hoteElu(joueurs, actifs) {
  return joueurs.filter(j => actifs.has(j.uid)).sort((a, b) => (a.rejoint || 0) - (b.rejoint || 0) || String(a.uid).localeCompare(String(b.uid)))[0]?.uid || null;
}
