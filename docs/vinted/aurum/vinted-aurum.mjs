#!/usr/bin/env node
// Annonces Vinted — outil d'accès des assistants (Aurum, Muse de Léa, Osmium, ou tout autre
// assistant à qui la famille a confié le code familial).
// Lit et écrit dans la même base que l'application (Firebase liste-courses-867a9,
// collections familles/<CODE>/vinted et familles/<CODE>/vinted_photos).
// Il ne publie jamais rien sur Vinted.
//
// Aucune dépendance : ce seul fichier et Node.js 18 ou plus récent suffisent.
//   export VINTED_CODE=…            (le code familial, jamais écrit dans un fichier du dépôt)
//   node vinted-aurum.mjs liste
// Voir LISEZ-MOI.md (même dossier) pour toutes les commandes.
//
// Chaque commande affiche un objet JSON avec « ok » et « message ». En cas d'échec : code de sortie 1.

import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API_KEY = 'AIzaSyCrqLB6FhRK38giwd6cuojrqZ_-dNsmnOM';   // configuration publique de l'application, pas un secret
const PROJECT = process.env.VINTED_PROJECT || 'liste-courses-867a9';
// Adresses modifiables uniquement pour les tests (émulateurs Firebase).
const AUTH_URL = process.env.VINTED_AUTH_URL || 'https://identitytoolkit.googleapis.com';
const TOKEN_URL = process.env.VINTED_TOKEN_URL || 'https://securetoken.googleapis.com';
const FS_URL = process.env.VINTED_FIRESTORE_URL || 'https://firestore.googleapis.com';
const SESSION_FILE = process.env.VINTED_SESSION || join(homedir(), '.config', 'vinted-assistants', 'session.json');
const MODELE_URL = 'https://teij2089.github.io/heure-morte/vinted/modele-annonce.md';

const CODE = String(process.env.VINTED_CODE || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');

export const STATUTS = {
  'a-rediger': 'À rédiger',
  'en-cours-aurum': 'En cours par Aurum',
  'en-cours-muse-lea': 'En cours par le Muse de Léa',
  'en-cours-osmium': 'En cours par Osmium',
  'pret': 'Prêt à poster',
  'publie': 'Publié'
};
export const ETATS = ['Neuf avec étiquette', 'Neuf sans étiquette', 'Très bon état', 'Bon état', 'Satisfaisant'];
export const CHAMPS = ['titre', 'description', 'categorie', 'marque', 'taille', 'couleur', 'matiere', 'etat',
  'motsCles', 'prixConseille', 'fourchette', 'infosManquantes', 'notesRecherche'];
const AUTRES_NOMS = { fourchettedeprix: 'fourchette', fourchetteprix: 'fourchette', notesderecherche: 'notesRecherche', prix: 'prixConseille' };

class Echec extends Error { constructor(message, extra) { super(message); this.extra = extra; } }
const echec = (message, extra) => { throw new Echec(message, extra); };
const out = obj => console.log(JSON.stringify(obj, null, 2));

// ---------- Fonctions pures ----------

// Sans accents, majuscules, espaces ni ponctuation : « mots-clés » et « motsCles » se valent.
const cle = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

export function lireStatut(s) {
  const k = cle(s);
  return Object.keys(STATUTS).find(id => cle(id) === k || cle(STATUTS[id]) === k) || null;
}

const texte = v => (Array.isArray(v) ? null : v == null ? '' : typeof v === 'object' ? undefined : String(v).trim());

// Vérifie et met en forme le fichier de « rediger ». Renvoie { champs, erreurs, inconnus }.
export function lireAnnonce(json) {
  const champs = {}, erreurs = [];
  if (!json || typeof json !== 'object' || Array.isArray(json)) return { champs, erreurs: ['Le fichier doit contenir un objet JSON { "titre": …, "description": … }.'] };
  for (const [nom, v] of Object.entries(json)) {
    const k = cle(nom);
    const id = CHAMPS.find(c => cle(c) === k) || AUTRES_NOMS[k];
    if (!id) { erreurs.push(`Champ inconnu : « ${nom} ». Champs possibles : ${CHAMPS.join(', ')}.`); continue; }
    if (id in champs) { erreurs.push(`Champ donné deux fois : « ${nom} ».`); continue; }
    if (id === 'prixConseille') {
      if (v == null || v === '') { champs[id] = null; continue; }
      const m = typeof v === 'number' ? [0, v] : String(v).trim().match(/^(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|eur)?$/i);
      const n = m ? Number(String(m[1]).replace(',', '.')) : NaN;
      if (Number.isFinite(n) && n >= 0) champs[id] = n;
      else erreurs.push(`Prix conseillé non compris : « ${v} » (un seul nombre attendu, ex. 15 ; l'intervalle va dans « fourchette »).`);
      continue;
    }
    if (id === 'fourchette' && v && typeof v === 'object') {
      const [a, b] = Array.isArray(v) ? v : [v.min, v.max];
      if (typeof a === 'number' && typeof b === 'number') champs[id] = `${a} € à ${b} €`;
      else erreurs.push('Fourchette non comprise : un texte (« 12 € à 18 € »), [12, 18] ou {"min":12,"max":18}.');
      continue;
    }
    let t = texte(v);
    if (t === null) t = v.every(x => ['string', 'number'].includes(typeof x)) ? v.map(x => String(x).trim()).filter(Boolean).join(id === 'infosManquantes' || id === 'notesRecherche' ? '\n' : ', ') : undefined;
    if (t === undefined) { erreurs.push(`« ${nom} » doit être un texte ou une liste de textes.`); continue; }
    if (id === 'etat' && t) {
      const e = ETATS.find(x => cle(x) === cle(t));
      if (!e) { erreurs.push(`État non reconnu : « ${t} ». Échelle Vinted : ${ETATS.join(' / ')}.`); continue; }
      t = e;
    }
    champs[id] = t;
  }
  if (!champs.titre) erreurs.push('Le titre est obligatoire.');
  else if ([...champs.titre].length > 100) erreurs.push(`Titre trop long : ${[...champs.titre].length} caractères (100 maximum).`);
  if (!champs.description) erreurs.push('La description est obligatoire.');
  return { champs, erreurs };
}

export function nomPhoto(nom, i) {
  const base = String(nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'article';
  return `${base}-${String(i + 1).padStart(2, '0')}.jpg`;
}

// ---------- Connexion anonyme (comme les téléphones) ----------

function loadSession() { try { return JSON.parse(readFileSync(SESSION_FILE, 'utf8')); } catch { return null; } }
function saveSession(s) { try { mkdirSync(dirname(SESSION_FILE), { recursive: true }); writeFileSync(SESSION_FILE, JSON.stringify(s), { mode: 0o600 }); } catch { /* pas grave */ } }

let jeton = null;
async function getToken() {
  if (jeton) return jeton;
  const s = loadSession();
  if (s && s.idToken && s.expiresAt > Date.now() + 60000) return (jeton = s.idToken);
  if (s && s.refreshToken) {
    const r = await fetch(`${TOKEN_URL}/v1/token?key=${API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Referer': 'https://teij2089.github.io/heure-morte/vinted/' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refreshToken })
    });
    if (r.ok) {
      const j = await r.json();
      saveSession({ refreshToken: j.refresh_token, idToken: j.id_token, expiresAt: Date.now() + Number(j.expires_in) * 1000 });
      return (jeton = j.id_token);
    }
  }
  const r = await fetch(`${AUTH_URL}/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Referer': 'https://teij2089.github.io/heure-morte/vinted/' }, body: JSON.stringify({ returnSecureToken: true })
  });
  if (!r.ok) echec('Connexion à Firebase impossible', { detail: await r.text() });
  const j = await r.json();
  saveSession({ refreshToken: j.refreshToken, idToken: j.idToken, expiresAt: Date.now() + Number(j.expiresIn) * 1000 });
  return (jeton = j.idToken);
}

// ---------- Firestore (API REST) ----------

const DB = `projects/${PROJECT}/databases/(default)/documents`;
const FAMILLE = () => `${DB}/familles/${encodeURIComponent(CODE)}`;

function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (typeof v === 'object') return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } };
  return { stringValue: String(v) };
}
function fromValue(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, fromValue(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  return null;
}
const fromDoc = d => ({ ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, fromValue(x)])), id: d.name.split('/').pop() });

// Renvoie null si le document n'existe pas (GET).
async function api(path, body, method = 'POST') {
  const token = await getToken();
  const r = await fetch(`${FS_URL}/v1/${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'Referer': 'https://teij2089.github.io/heure-morte/vinted/' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  if (r.ok) return text ? JSON.parse(text) : {};
  if (r.status === 404 && method === 'GET') return null;
  if (r.status === 403) echec('Accès refusé : les règles Firebase (vinted/firestore.rules) ne sont pas encore publiées.', { detail: text });
  if (r.status === 409 || /FAILED_PRECONDITION|"NOT_FOUND"/.test(text)) echec('La fiche vient d\'être modifiée ou supprimée par quelqu\'un d\'autre : rien n\'a été écrit. Relisez-la (voir) puis recommencez.');
  echec(`Erreur Firebase (${r.status})`, { detail: text });
}

async function lireFiche(id) {
  if (!id) echec('Identifiant de fiche manquant (voir la commande « liste »).');
  const d = /^[\w-]+$/.test(id) ? await api(`${FAMILLE()}/vinted/${id}`, null, 'GET') : null;
  const fiche = d && fromDoc(d);
  if (!fiche || fiche.type !== 'fiche') echec(`Fiche introuvable : « ${id} ».`);
  return { fiche, updateTime: d.updateTime };
}

// N'écrit que si la fiche n'a pas bougé depuis sa lecture : deux assistants ne peuvent pas
// prendre la même fiche en même temps, et une fiche supprimée n'est pas recréée.
// « champs » : { 'statut': …, 'annonce.titre': … }
async function ecrireFiche(id, updateTime, champs) {
  const tous = { ...champs, updatedAt: Date.now() };
  const arbre = {};
  for (const [chemin, v] of Object.entries(tous)) {
    const [a, b] = chemin.split('.');
    if (b) (arbre[a] ||= {})[b] = v; else arbre[a] = v;
  }
  await api(`${DB}:commit`, {
    writes: [{
      update: { name: `${DB}/familles/${CODE}/vinted/${id}`, fields: toValue(arbre).mapValue.fields },
      updateMask: { fieldPaths: Object.keys(tous) },
      currentDocument: { updateTime }
    }]
  });
}

// ---------- Présentation ----------

const iso = t => (typeof t === 'number' ? new Date(t).toISOString() : null);
const resume = f => ({
  id: f.id, nom: f.nom || '', statut: f.statut || 'a-rediger', statutTexte: STATUTS[f.statut] || STATUTS['a-rediger'],
  deposant: f.deposant || '', prixSouhaite: f.prixSouhaite ?? null, nbPhotos: (f.photos || []).length,
  creeLe: iso(f.createdAt), modifieLe: iso(f.updatedAt)
});

// ---------- Commandes ----------

const AIDE = `Outil d'accès des assistants à « Annonces Vinted »
  liste [statut]                  les fiches et leur statut
  voir <id>                       le détail d'une fiche (photos référencées)
  photos <id> <dossier>           télécharge les photos dans un dossier local
  rediger <id> <fichier.json>     écrit l'annonce et passe la fiche à « prêt à poster »
  statut <id> <statut>            change le statut
  modele                          le modèle d'annonce à appliquer (dernière version)
Statuts : ${Object.keys(STATUTS).join(', ')}
Option  : --forcer   reprendre une fiche déjà en cours chez un autre, ou réécrire une fiche publiée
Le code familial se donne par la variable d'environnement VINTED_CODE.`;

async function main(argv) {
  const forcer = argv.includes('--forcer');
  const inconnue = argv.find(a => a.startsWith('--') && a !== '--forcer' && a !== '--help');
  if (inconnue) echec(`Option inconnue : « ${inconnue} ».`);
  const [cmd = 'aide', ...args] = argv.filter(a => a !== '--forcer');
  if (['aide', 'help', '-h', '--help'].includes(cmd)) { console.log(AIDE); return; }
  if (!['liste', 'voir', 'photos', 'rediger', 'statut', 'modele'].includes(cmd)) echec(`Commande inconnue : « ${cmd} ». Tapez « aide ».`);
  if (CODE.length < 6) echec('Code familial manquant : définissez la variable d\'environnement VINTED_CODE.');

  switch (cmd) {
    case 'liste': {
      const filtre = args.length ? lireStatut(args.join(' ')) : null;
      if (args.length && !filtre) echec(`Statut inconnu : « ${args.join(' ')} ». Statuts : ${Object.keys(STATUTS).join(', ')}.`);
      const res = await api(`${FAMILLE()}:runQuery`, {
        structuredQuery: {
          // Seulement les champs utiles : pas la miniature, plus lourde que tout le reste.
          select: { fields: ['nom', 'statut', 'deposant', 'prixSouhaite', 'photos', 'createdAt', 'updatedAt'].map(fieldPath => ({ fieldPath })) },
          from: [{ collectionId: 'vinted' }],
          where: { fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: toValue('fiche') } }
        }
      });
      const fiches = res.filter(x => x.document).map(x => fromDoc(x.document))
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).map(resume).filter(f => !filtre || f.statut === filtre);
      return out({ ok: true, message: `${fiches.length} fiche${fiches.length > 1 ? 's' : ''}${filtre ? ` « ${STATUTS[filtre]} »` : ''}.`, fiches });
    }
    case 'voir': {
      const { fiche: f } = await lireFiche(args[0]);
      return out({
        ok: true, message: `Fiche « ${f.nom} » : ${STATUTS[f.statut] || f.statut}.`,
        fiche: {
          ...resume(f), notes: f.notes || '',
          photos: (f.photos || []).map((p, i) => ({ rang: i + 1, id: p.id, fichier: nomPhoto(f.nom, i), largeur: p.w ?? null, hauteur: p.h ?? null })),
          annonce: Object.fromEntries(CHAMPS.map(c => [c, f.annonce?.[c] ?? (c === 'prixConseille' ? null : '')])),
          redigePar: f.redigePar || '', lienVinted: f.lienVinted || ''
        }
      });
    }
    case 'photos': {
      const { fiche: f } = await lireFiche(args[0]);
      if (!args[1]) echec('Dossier manquant : photos <id> <dossier>.');
      const dossier = resolve(args[1]);
      mkdirSync(dossier, { recursive: true });
      const fichiers = [], manquantes = [];
      for (const [i, p] of (f.photos || []).entries()) {
        const d = /^[\w-]+$/.test(p.id) ? await api(`${FAMILLE()}/vinted_photos/${p.id}`, null, 'GET') : null;
        const m = d && /^data:image\/\w+;base64,(.+)$/s.exec(fromDoc(d).data || '');
        if (!m) { manquantes.push(i + 1); continue; }
        const chemin = join(dossier, nomPhoto(f.nom, i));
        writeFileSync(chemin, Buffer.from(m[1], 'base64'));
        fichiers.push(chemin);
      }
      if (manquantes.length) echec(`Photo(s) introuvable(s) : n° ${manquantes.join(', ')}. ${fichiers.length} téléchargée(s).`, { fichiers, manquantes });
      return out({ ok: true, message: `${fichiers.length} photo${fichiers.length > 1 ? 's' : ''} téléchargée${fichiers.length > 1 ? 's' : ''}.`, fichiers });
    }
    case 'rediger': {
      if (!args[1]) echec('Fichier manquant : rediger <id> <fichier.json>.');
      let json;
      try { json = JSON.parse(readFileSync(args[1], 'utf8').replace(/^\uFEFF/, '')); } catch (e) { echec(`Fichier JSON illisible : ${e.message}`); }
      const { champs, erreurs } = lireAnnonce(json);
      if (erreurs.length) echec('Annonce refusée, rien n\'a été écrit : ' + erreurs.join(' '), { erreurs });
      const { fiche: f, updateTime } = await lireFiche(args[0]);
      if (f.statut === 'publie' && !forcer) echec('Cette fiche est déjà publiée : rien n\'a été écrit. Ajoutez --forcer pour la réécrire quand même.');
      const maj = Object.fromEntries(Object.entries(champs).map(([k, v]) => ['annonce.' + k, v]));
      const auteur = { 'en-cours-aurum': 'Aurum', 'en-cours-muse-lea': 'le Muse de Léa', 'en-cours-osmium': 'Osmium' }[f.statut];
      if (auteur) maj.redigePar = auteur;
      await ecrireFiche(f.id, updateTime, { ...maj, statut: 'pret' });
      return out({ ok: true, message: `Annonce écrite pour « ${f.nom} ». Statut : ${STATUTS.pret}.`, id: f.id, statut: 'pret', champsNonFournis: CHAMPS.filter(c => !(c in champs)) });
    }
    case 'statut': {
      const voulu = lireStatut(args.slice(1).join(' '));
      if (!voulu) echec(`Statut inconnu ou manquant : « ${args.slice(1).join(' ')} ». Statuts : ${Object.keys(STATUTS).join(', ')}.`);
      const { fiche: f, updateTime } = await lireFiche(args[0]);
      if (f.statut === voulu) return out({ ok: true, message: `« ${f.nom} » est déjà au statut ${STATUTS[voulu]}.`, id: f.id, statut: voulu });
      const enCours = s => String(s).startsWith('en-cours-');
      if (enCours(voulu) && enCours(f.statut) && !forcer) echec(`Fiche déjà prise : ${STATUTS[f.statut]}. Choisissez-en une autre, ou ajoutez --forcer pour la reprendre.`, { statut: f.statut });
      await ecrireFiche(f.id, updateTime, { statut: voulu, ...(voulu === 'publie' ? { publieAt: Date.now() } : {}) });
      return out({ ok: true, message: `« ${f.nom} » : ${STATUTS[voulu]}.`, id: f.id, statut: voulu });
    }
    case 'modele': {
      const d = await api(`${FAMILLE()}/vinted/modele`, null, 'GET');
      const m = d && fromDoc(d);
      if (m && m.texte) return out({ ok: true, message: 'Modèle modifié dans l\'application (dernière version).', source: 'application', modifieLe: iso(m.updatedAt), texte: m.texte });
      let t;
      try { t = readFileSync(new URL('../modele-annonce.md', import.meta.url), 'utf8'); } catch {
        const r = await fetch(MODELE_URL);
        if (!r.ok) echec(`Modèle d'origine introuvable (${r.status}) : ${MODELE_URL}`);
        t = await r.text();
      }
      return out({ ok: true, message: 'Modèle d\'origine (jamais modifié dans l\'application).', source: 'origine', modifieLe: null, texte: t });
    }
  }
}

// Lancé directement (et non importé par les tests).
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(err => {
    out({ ok: false, message: err instanceof Echec ? err.message : 'Erreur : ' + (err && err.message || err), ...err.extra });
    process.exitCode = 1;
  });
}
