#!/usr/bin/env node
// Bébé au quotidien — outil en ligne de commande pour l'assistant Aurum.
// Écrit et lit dans la même base que l'application (Firebase liste-courses-867a9,
// collection familles/<CODE>/bebe), avec source = « Aurum ».
//
// Aucune dépendance : Node.js 18 ou plus récent suffit.
//   BEBE_CODE=FRAISE-7K3P node bebe-aurum.mjs bibi 150
//   node bebe-aurum.mjs caca --heure 19:30 --code FRAISE-7K3P
//   node bebe-aurum.mjs prochain-bibi
// Voir AURUM.md (dossier au-dessus) pour toutes les commandes.
//
// Chaque commande affiche une ligne JSON avec « ok » et « message » (phrase en français à dire).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';

process.env.TZ ||= 'Europe/Paris';

const API_KEY = 'AIzaSyCrqLB6FhRK38giwd6cuojrqZ_-dNsmnOM';
const PROJECT = process.env.BEBE_PROJECT || 'liste-courses-867a9';
// Adresses modifiables uniquement pour les tests (émulateurs Firebase).
const AUTH_URL = process.env.BEBE_AUTH_URL || 'https://identitytoolkit.googleapis.com';
const TOKEN_URL = process.env.BEBE_TOKEN_URL || 'https://securetoken.googleapis.com';
const FS_URL = process.env.BEBE_FIRESTORE_URL || 'https://firestore.googleapis.com';
const SESSION_FILE = process.env.BEBE_SESSION || join(homedir(), '.config', 'bebe-aurum', 'session.json');
const HOUR = 3600e3, DAY = 24 * HOUR;

// ---------- Arguments ----------

function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) opt[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) opt[k] = argv[++i];
      else opt[k] = true;
    } else pos.push(a);
  }
  return { pos, opt };
}
const { pos, opt } = parseArgs(process.argv.slice(2));
const cmd = norm(pos[0] || 'aide');
const CODE = String(opt.code || process.env.BEBE_CODE || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');

function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }
function num(v) { if (v == null || v === true) return null; const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; }
const pad = n => String(n).padStart(2, '0');
const fmtTime = t => { const d = new Date(t); return `${d.getHours()} h ${pad(d.getMinutes())}`; };
function fmtDur(m) { m = Math.max(0, Math.round(m / 60000)); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${pad(r)}` : `${h} h`; }
function out(obj) { console.log(JSON.stringify(obj)); }
function fail(message, extra) { out({ ok: false, message, ...extra }); process.exit(1); }

// « 19:30 », « 19h30 », « 19 h 30 », « 7h », « maintenant », « il y a 20 min », ou date ISO.
// Une heure plus tard que maintenant (+1 h) est comprise comme hier (on note après coup).
function parseHeure(v, { future = false, date } = {}) {
  if (!v || v === true || norm(v) === 'maintenant') return Date.now();
  const s = norm(v);
  let m = s.match(/^il y a (\d+)\s*(min|minutes?|h|heures?)$/);
  if (m) return Date.now() - Number(m[1]) * (m[2].startsWith('h') ? HOUR : 60000);
  m = s.match(/^(\d{1,2})\s*[h:]\s*(\d{0,2})$/);
  if (m) {
    const d = date ? new Date(date + 'T00:00') : new Date();
    d.setHours(Number(m[1]), Number(m[2] || 0), 0, 0);
    let t = d.getTime();
    if (!future && !date && t > Date.now() + HOUR) t -= DAY;
    return t;
  }
  const t = Date.parse(v);
  if (Number.isFinite(t)) return t;
  fail(`Heure non comprise : « ${v} »`);
}

// ---------- Connexion anonyme (comme les téléphones) ----------

function loadSession() { try { return JSON.parse(readFileSync(SESSION_FILE, 'utf8')); } catch { return null; } }
function saveSession(s) { try { mkdirSync(dirname(SESSION_FILE), { recursive: true }); writeFileSync(SESSION_FILE, JSON.stringify(s), { mode: 0o600 }); } catch { /* pas grave */ } }

async function getToken() {
  const s = loadSession();
  if (s && s.idToken && s.expiresAt > Date.now() + 60000) return s.idToken;
  if (s && s.refreshToken) {
    const r = await fetch(`${TOKEN_URL}/v1/token?key=${API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.refreshToken })
    });
    if (r.ok) {
      const j = await r.json();
      saveSession({ refreshToken: j.refresh_token, idToken: j.id_token, expiresAt: Date.now() + Number(j.expires_in) * 1000 });
      return j.id_token;
    }
  }
  const r = await fetch(`${AUTH_URL}/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true })
  });
  if (!r.ok) fail('Connexion à Firebase impossible', { detail: await r.text() });
  const j = await r.json();
  saveSession({ refreshToken: j.refreshToken, idToken: j.idToken, expiresAt: Date.now() + Number(j.expiresIn) * 1000 });
  return j.idToken;
}

// ---------- Firestore (API REST) ----------

const DB = `projects/${PROJECT}/databases/(default)/documents`;
const COL = () => `${DB}/familles/${encodeURIComponent(CODE)}/bebe`;

function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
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
const fromDoc = d => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, fromValue(x)])) });

async function api(path, body, method = 'POST') {
  const token = await getToken();
  const r = await fetch(`${FS_URL}/v1/${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  if (!r.ok) {
    if (r.status === 403) fail('Accès refusé : les règles Firebase (bebe/firestore.rules) ne sont pas encore publiées.', { detail: text });
    fail(`Erreur Firebase (${r.status})`, { detail: text });
  }
  return text ? JSON.parse(text) : {};
}
// Requête simple sur un seul champ (pas besoin d'index composé).
async function query(field, op, value) {
  const res = await api(`${DB}/familles/${encodeURIComponent(CODE)}:runQuery`, {
    structuredQuery: { from: [{ collectionId: 'bebe' }], where: { fieldFilter: { field: { fieldPath: field }, op, value: toValue(value) } } }
  });
  return res.filter(x => x.document).map(x => fromDoc(x.document));
}
async function write(id, data, extraWrites = []) {
  const now = Date.now();
  const fields = { ...data, source: 'Aurum', createdAt: now, updatedAt: now };
  await api(`${DB}:commit`, {
    writes: [{ update: { name: `${COL()}/${id}`, fields: toValue(fields).mapValue.fields } }, ...extraWrites]
  });
}
async function patch(id, data) {
  const fields = { ...data, updatedAt: Date.now() };
  const mask = Object.keys(fields).map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
  await api(`${COL()}/${id}?${mask}`, { fields: toValue(fields).mapValue.fields }, 'PATCH');
}
function newId(prefix) { return `${prefix}-${Date.now().toString(36)}aurum${Math.random().toString(36).slice(2, 8)}`; }

// ---------- Enfants ----------

async function getKids() {
  const list = await query('type', 'EQUAL', 'enfant');
  return list.sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
}
async function pickKid() {
  const kids = await getKids();
  if (!kids.length) fail('Aucun enfant : ouvrez l\'application une première fois sur un téléphone.');
  if (opt.enfant && opt.enfant !== true) {
    const k = kids.find(k => norm(k.prenom) === norm(opt.enfant) || k.id === opt.enfant);
    if (!k) fail(`Enfant inconnu : « ${opt.enfant} ». Enfants : ${kids.map(k => k.prenom).join(', ')}`);
    return { kid: k, kids };
  }
  return { kid: kids[0], kids };
}
const nameOf = k => k.prenom || 'Bébé';
const ofKid = (d, kid, kids) => (d.enfant === kid.id) || (d.enfant && norm(d.enfant) === norm(kid.prenom)) || (!kids.some(k => k.id === d.enfant || norm(k.prenom) === norm(d.enfant)) && kid.id === kids[0].id);
const accord = k => (k.genre === 'fille' ? 'e' : k.genre === 'garcon' ? '' : '(e)');

async function recent(kid, kids, hours = 48) {
  const since = Date.now() - hours * HOUR;
  const [byAt, byDebut] = await Promise.all([query('at', 'GREATER_THAN_OR_EQUAL', since), query('debut', 'GREATER_THAN_OR_EQUAL', since)]);
  return [...byAt, ...byDebut].filter(d => ofKid(d, kid, kids));
}
async function openSleep(kid, kids) {
  const all = await query('type', 'EQUAL', 'sommeil');
  return all.filter(d => ofKid(d, kid, kids) && (d.fin == null)).sort((a, b) => b.debut - a.debut)[0] || null;
}

// ---------- Commandes ----------

const notes = () => (opt.notes && opt.notes !== true ? String(opt.notes).slice(0, 300) : '');

async function main() {
  if (['aide', 'help', '-h'].includes(cmd)) {
    console.log(`Commandes : bibi <ml> | caca | pipi | couche | dort | reveil | temperature <°C> | medicament <nom> [--dose] |
  poids <kg> [--taille cm] | taille <cm> | rdv <titre> --date AAAA-MM-JJ --heure HH:MM [--type pediatre|vaccin] |
  prochain-bibi | resume
Options : --code CODE (ou BEBE_CODE) --enfant Prénom --heure 19:30 --notes "..."`);
    return;
  }
  if (CODE.length < 6) fail('Code familial manquant : --code CODE ou variable BEBE_CODE.');
  const { kid, kids } = await pickKid();
  const name = nameOf(kid);
  const base = { enfant: kid.id, notes: notes() };

  switch (cmd) {
    case 'bibi': case 'biberon': {
      const ml = num(pos[1] ?? opt.ml);
      const at = parseHeure(opt.heure);
      await write(newId('bibi'), { ...base, type: 'bibi', at, ml, reste: num(opt.reste), lait: kid.laitDefaut || '', qui: opt.qui && opt.qui !== true ? String(opt.qui) : '' });
      const iv = num(kid.intervalleH) || 3;
      return out({ ok: true, message: `Bibi${ml ? ` de ${ml} ml` : ''} noté à ${fmtTime(at)} pour ${name}. Prochain vers ${fmtTime(at + iv * HOUR)}.`, prochainBibiAt: new Date(at + iv * HOUR).toISOString() });
    }
    case 'caca': case 'pipi': case 'couche': case 'les2': {
      const kind = cmd === 'couche' || cmd === 'les2' ? 'les2' : cmd;
      const at = parseHeure(opt.heure);
      const extra = [];
      // Le stock de couches baisse de 1, comme dans l'application.
      const stock = (await query('type', 'EQUAL', 'stock'))[0];
      if (stock && typeof stock.couches === 'number') {
        extra.push({ transform: { document: `${COL()}/stock`, fieldTransforms: [{ fieldPath: 'couches', increment: { integerValue: '-1' } }] } });
      }
      await write(newId('couche'), { ...base, type: 'couche', at, kind, couleur: opt.couleur && opt.couleur !== true ? norm(opt.couleur) : '', consistance: opt.consistance && opt.consistance !== true ? norm(opt.consistance) : '' }, extra);
      return out({ ok: true, message: `${kind === 'pipi' ? 'Pipi' : kind === 'les2' ? 'Caca et pipi' : 'Caca'} noté à ${fmtTime(at)} pour ${name}.` });
    }
    case 'dort': case 'dodo': case 'coucher': {
      const at = parseHeure(opt.heure);
      const o = await openSleep(kid, kids);
      if (o) return out({ ok: true, message: `${name} dort déjà depuis ${fmtTime(o.debut)}.` });
      const h = new Date(at).getHours();
      await write(newId('sommeil'), { ...base, type: 'sommeil', debut: at, fin: null, kind: opt.type === 'sieste' || opt.type === 'nuit' ? opt.type : (h >= 19 || h < 6 ? 'nuit' : 'sieste') });
      return out({ ok: true, message: `${name} dort depuis ${fmtTime(at)}.` });
    }
    case 'reveil': case 'reveille': case 'reveillee': {
      const at = parseHeure(opt.heure);
      const o = await openSleep(kid, kids);
      if (!o) return out({ ok: false, message: `${name} n'était pas noté${accord(kid)} endormi${accord(kid)}.` });
      await patch(o.id, { fin: at });
      return out({ ok: true, message: `${name} réveillé${accord(kid)} à ${fmtTime(at)}, après ${fmtDur(at - o.debut)} de sommeil.` });
    }
    case 'temperature': case 'temp': {
      const v = num(pos[1] ?? opt.valeur);
      if (v == null || v < 30 || v > 45) fail('Température non comprise (entre 30 et 45 °C).');
      const at = parseHeure(opt.heure);
      await write(newId('temp'), { ...base, type: 'temperature', at, valeur: v });
      return out({ ok: true, message: `Température de ${String(v).replace('.', ',')} °C notée pour ${name}.` });
    }
    case 'medicament': case 'vitamine': {
      const nom = pos.slice(1).join(' ') || (opt.nom !== true && opt.nom) || (cmd === 'vitamine' ? 'Vitamine D' : '');
      if (!nom) fail('Nom du médicament manquant.');
      const at = parseHeure(opt.heure);
      await write(newId('med'), { ...base, type: 'medicament', at, nom: String(nom).slice(0, 80), dose: opt.dose && opt.dose !== true ? String(opt.dose).slice(0, 80) : '' });
      return out({ ok: true, message: `${nom} noté à ${fmtTime(at)} pour ${name}.` });
    }
    case 'poids': case 'taille': case 'mesure': {
      let poids = cmd === 'poids' ? num(pos[1]) : num(opt.poids);
      const taille = cmd === 'taille' ? num(pos[1]) : num(opt.taille);
      if (poids != null && poids > 100) poids = poids / 1000;   // grammes
      if (poids == null && taille == null) fail('Poids ou taille manquant.');
      const at = opt.date && opt.date !== true ? Date.parse(opt.date + 'T12:00') : Date.now();
      await write(newId('mesure'), { ...base, type: 'mesure', at, poids, taille });
      return out({ ok: true, message: `Mesure notée pour ${name} : ${[poids != null ? String(poids).replace('.', ',') + ' kg' : '', taille != null ? taille + ' cm' : ''].filter(Boolean).join(', ')}.` });
    }
    case 'rdv': case 'rendez-vous': {
      const titre = pos.slice(1).join(' ') || (opt.titre !== true && opt.titre) || '';
      if (!opt.date || opt.date === true) fail('Date du rendez-vous manquante (--date AAAA-MM-JJ).');
      const at = parseHeure(opt.heure || '9:00', { future: true, date: opt.date });
      const kind = ['pediatre', 'vaccin'].includes(norm(opt.type)) ? norm(opt.type) : (/vaccin/i.test(titre) ? 'vaccin' : /pediatre|visite|docteur|medecin/.test(norm(titre)) ? 'pediatre' : 'autre');
      await write(newId('rdv'), { ...base, type: 'rdv', at, kind, titre: String(titre).slice(0, 120), lieu: opt.lieu && opt.lieu !== true ? String(opt.lieu) : '', rappelH: 24, compteRendu: '', fait: false });
      return out({ ok: true, message: `Rendez-vous noté pour ${name} le ${new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(at))} à ${fmtTime(at)}.` });
    }
    case 'prochain-bibi': case 'prochain': {
      // Calcul à partir des vrais bibis (y compris ceux ajoutés à l'instant), comme l'application.
      const list = (await recent(kid, kids, 72)).filter(d => d.type === 'bibi' && d.at <= Date.now() + 60000).sort((a, b) => b.at - a.at);
      const iv = num(kid.intervalleH) || 3;
      const sl = await openSleep(kid, kids);
      if (!list.length) return out({ ok: true, enfant: name, dernierBibiAt: null, prochainBibiAt: null, message: `Aucun bibi noté ces 3 derniers jours pour ${name}.` });
      const last = list[0];
      const next = last.at + iv * HOUR;
      const left = next - Date.now();
      const msg = left > 0
        ? `Dernier bibi de ${name} à ${fmtTime(last.at)}${last.ml ? ` (${last.ml} ml)` : ''}. Prochain vers ${fmtTime(next)}, dans ${fmtDur(left)}.`
        : `Dernier bibi de ${name} à ${fmtTime(last.at)}${last.ml ? ` (${last.ml} ml)` : ''}, il y a ${fmtDur(Date.now() - last.at)} : le prochain était prévu vers ${fmtTime(next)}.`;
      return out({
        ok: true, enfant: name, intervalleH: iv,
        dernierBibiAt: new Date(last.at).toISOString(), dernierBibiMl: last.ml ?? null,
        prochainBibiAt: new Date(next).toISOString(), minutesRestantes: Math.round(left / 60000),
        enRetard: left <= 0, dort: !!sl, message: msg + (sl ? ` ${name} dort depuis ${fmtTime(sl.debut)}.` : '')
      });
    }
    case 'resume': case 'aujourdhui': {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const today = (await recent(kid, kids, 30)).filter(d => (d.at ?? d.debut) >= start.getTime());
      const bibis = today.filter(d => d.type === 'bibi');
      const ml = bibis.reduce((s, b) => s + Math.max(0, (b.ml || 0) - (b.reste || 0)), 0);
      const cacas = today.filter(d => d.type === 'couche' && d.kind !== 'pipi').length;
      const pipis = today.filter(d => d.type === 'couche' && (d.kind === 'pipi' || d.kind === 'les2')).length;
      return out({ ok: true, enfant: name, bibis: bibis.length, ml, cacas, pipis, message: `Aujourd'hui pour ${name} : ${bibis.length} bibi${bibis.length > 1 ? 's' : ''} (${ml} ml), ${cacas} caca${cacas > 1 ? 's' : ''}, ${pipis} pipi${pipis > 1 ? 's' : ''}.` });
    }
    default:
      fail(`Commande inconnue : « ${pos[0]} ». Tapez « aide ».`);
  }
}

main().catch(err => fail('Erreur : ' + (err && err.message || err)));
