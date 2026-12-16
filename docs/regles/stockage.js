// Stockage local : tout reste dans le navigateur du téléphone (localStorage).
// Aucun envoi réseau n'existe dans cette application (la page interdit même
// toute connexion : voir la balise Content-Security-Policy de index.html).

import { isValidISO } from './cycle.js';

const K_PROFILES = 'regles.profils';
const K_ACTIVE = 'regles.actif';
const K_LOOK = 'regles.apparence';
const kData = id => 'regles.p.' + id;

export const FORMAT = 'suivi-regles';
export const FORMAT_VERSION = 1;

export function newId() {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function defaultData() {
  return {
    v: FORMAT_VERSION,
    createdAt: Date.now(),
    settings: {
      cycleLength: 28,
      periodLength: 5,
      theme: 'poudre',
      dark: 'auto',          // auto | clair | sombre
      textSize: 'normal',    // normal | grand
      showFertility: true,
      tips: true,
      features: { intimacy: false, bbt: false, mucus: false, stock: false },
      contraception: { method: 'aucune', startDate: null, activeDays: 21, pauseDays: 7, years: null, hour: '21:00' },
      reminders: { period: true, ovulation: false, contraception: true, discreet: true, stock: true, backup: true },
      sharing: { enabled: false },
      lockAfter: 1           // minutes en arrière-plan avant de redemander le code
    },
    periods: [],
    days: {},
    stock: {},               // { serviettes: { qty, min } }
    pregnancy: null,         // { mode: 'grossesse'|'postpartum', lmp, birth, startedAt }
    pastPregnancies: [],
    dismissed: {},           // alertes déjà fermées
    lastBackup: null,
    onboarded: false
  };
}

// Complète une donnée chargée (anciennes versions, fichier importé) avec les valeurs par défaut.
export function normalizeData(raw) {
  const d = defaultData();
  if (!raw || typeof raw !== 'object') return d;
  const s = raw.settings || {};
  Object.assign(d.settings, s);
  d.settings.features = { ...defaultData().settings.features, ...(s.features || {}) };
  d.settings.contraception = { ...defaultData().settings.contraception, ...(s.contraception || {}) };
  d.settings.reminders = { ...defaultData().settings.reminders, ...(s.reminders || {}) };
  d.settings.sharing = { ...defaultData().settings.sharing, ...(s.sharing || {}) };
  d.periods = Array.isArray(raw.periods)
    ? raw.periods.filter(p => p && isValidISO(p.start) && (p.end === null || p.end === undefined || isValidISO(p.end)))
        .map(p => ({ start: p.start, end: p.end && p.end >= p.start ? p.end : (p.end ? p.start : null) }))
    : [];
  d.days = {};
  if (raw.days && typeof raw.days === 'object') {
    for (const [k, v] of Object.entries(raw.days)) if (isValidISO(k) && v && typeof v === 'object') d.days[k] = v;
  }
  d.stock = raw.stock && typeof raw.stock === 'object' ? raw.stock : {};
  d.pregnancy = raw.pregnancy && isValidISO(raw.pregnancy.lmp || '') ? raw.pregnancy : null;
  d.pastPregnancies = Array.isArray(raw.pastPregnancies) ? raw.pastPregnancies : [];
  d.dismissed = raw.dismissed && typeof raw.dismissed === 'object' ? raw.dismissed : {};
  d.lastBackup = raw.lastBackup || null;
  d.onboarded = raw.onboarded !== false;
  d.createdAt = raw.createdAt || Date.now();
  return d;
}

// ---------- Profils ----------

export function listProfiles() {
  try {
    const l = JSON.parse(localStorage.getItem(K_PROFILES));
    return Array.isArray(l) ? l : [];
  } catch { return []; }
}

function saveProfiles(list) {
  localStorage.setItem(K_PROFILES, JSON.stringify(list));
}

export function getProfile(id) {
  return listProfiles().find(p => p.id === id) || null;
}

export function updateProfile(id, patch) {
  const list = listProfiles().map(p => p.id === id ? { ...p, ...patch } : p);
  saveProfiles(list);
}

export function createProfile({ name, emoji }, data = defaultData()) {
  const id = newId();
  const list = listProfiles();
  list.push({ id, name: String(name || '').trim().slice(0, 30) || 'Moi', emoji: emoji || '🌙', pin: null });
  saveProfiles(list);
  saveData(id, data);
  return id;
}

export function deleteProfile(id) {
  saveProfiles(listProfiles().filter(p => p.id !== id));
  localStorage.removeItem(kData(id));
  if (localStorage.getItem(K_ACTIVE) === id) localStorage.removeItem(K_ACTIVE);
}

export const getActive = () => localStorage.getItem(K_ACTIVE);
export const setActive = id => localStorage.setItem(K_ACTIVE, id);

export function loadData(id) {
  try { return normalizeData(JSON.parse(localStorage.getItem(kData(id)))); }
  catch { return defaultData(); }
}

export function saveData(id, data) {
  try {
    localStorage.setItem(kData(id), JSON.stringify(data));
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

// Apparence mémorisée à part (thème, mode sombre) pour l'appliquer avant l'affichage.
// Ne contient aucune donnée de santé.
export function saveLook(settings) {
  localStorage.setItem(K_LOOK, JSON.stringify({ theme: settings.theme, dark: settings.dark, textSize: settings.textSize }));
}

export function wipeAll() {
  for (const p of listProfiles()) localStorage.removeItem(kData(p.id));
  localStorage.removeItem(K_PROFILES);
  localStorage.removeItem(K_ACTIVE);
  localStorage.removeItem(K_LOOK);
}

// Demande au navigateur de ne pas effacer les données en cas de manque de place.
export async function askPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* pas grave */ }
}

// ---------- Code de verrouillage ----------
// Le code n'est jamais enregistré en clair : seule une empreinte salée (PBKDF2) est gardée.

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function pbkdf2Bits(secret, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function makePin(pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iterations = 150000;
  const hash = await pbkdf2Bits(pin, salt, iterations);
  return { salt: b64(salt), hash: b64(hash), iterations };
}

export async function checkPin(pinRecord, pin) {
  if (!pinRecord) return true;
  const hash = await pbkdf2Bits(pin, unb64(pinRecord.salt), pinRecord.iterations || 150000);
  return b64(hash) === pinRecord.hash;
}

// ---------- Sauvegarde dans un fichier ----------

export function backupObject(profile, data) {
  return {
    format: FORMAT,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    profile: { name: profile.name, emoji: profile.emoji },
    data
  };
}

// Chiffrement optionnel de la sauvegarde par mot de passe (AES-GCM 256, clé PBKDF2).
export async function encryptBackup(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iterations = 250000;
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { format: FORMAT, version: FORMAT_VERSION, encrypted: true, salt: b64(salt), iv: b64(iv), iterations, data: b64(ct) };
}

export async function decryptBackup(file, password) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(file.salt), iterations: file.iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv) }, key, unb64(file.data));
  return JSON.parse(new TextDecoder().decode(pt));
}

// Lit un fichier de sauvegarde. Retourne { needsPassword } ou { profile, data }.
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('Ce fichier n’est pas une sauvegarde de l’application.'); }
  if (!obj || obj.format !== FORMAT) throw new Error('Ce fichier n’est pas une sauvegarde de l’application.');
  if (obj.version > FORMAT_VERSION) throw new Error('Cette sauvegarde vient d’une version plus récente de l’application. Mets l’application à jour puis réessaie.');
  if (obj.encrypted) return { needsPassword: true, file: obj };
  return { profile: obj.profile || {}, data: normalizeData(obj.data) };
}

// ---------- Fichiers (partage ou téléchargement) ----------

// Sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers », AirDrop, Calendrier…
export async function shareOrDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const file = new File([blob], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}

// ---------- Rappels de calendrier (.ics) ----------
// Les vraies notifications programmées n'existent pas pour les applications web sur iPhone
// sans serveur. On propose donc d'ajouter des rappels au Calendrier du téléphone :
// le fichier est créé sur place, aucune donnée ne sort de l'appareil.

const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = iso => iso.replace(/-/g, '');
// Identifiant neutre (empreinte) : aucun mot révélateur, même dans les champs cachés du fichier.
const neutralId = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return 'r' + h.toString(16); };
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

// events : [{ uid, date: 'AAAA-MM-JJ', time: 'HH:MM' | null, title, rrule?, alarmHour? }]
// Sans heure : événement « journée entière » avec une alerte à alarmHour (9 h par défaut).
export function buildICS(events) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Suivi local//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${neutralId(e.uid)}@suivi-local`, `DTSTAMP:${stamp()}`);
    if (e.time) {
      const [h, m] = e.time.split(':');
      lines.push(`DTSTART:${icsDate(e.date)}T${h}${m}00`, 'DURATION:PT5M');
    } else {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(e.date)}`, 'DURATION:P1D');
    }
    if (e.rrule) lines.push('RRULE:' + e.rrule);
    lines.push(`SUMMARY:${icsEsc(e.title)}`, 'TRANSP:TRANSPARENT', 'CLASS:PRIVATE');
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, `TRIGGER:${e.time ? 'PT0M' : 'PT' + (e.alarmHour ?? 9) + 'H'}`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
