// Stockage local de Mes Pleins : tout reste dans le navigateur du téléphone (localStorage).
// Le format des sauvegardes est celui de l'application Android (sauvegarde.json dans un ZIP),
// pour pouvoir passer les pleins d'un téléphone à l'autre dans les deux sens.

import { CARBURANTS, TRAJETS, CONDUITES, trier, troncons, date, nombre, lire, jourDe, aujourdhui, isoDe, normaliser } from './calculs.js';

const CLE = 'pleins.donnees';
export const APPLI = 'Mes Pleins';

export function reglagesParDefaut() {
  return { budgetMensuel: 0, voitureCourante: 0, rappelsActifs: true, seuilAutonomieKm: 80, joursSansPlein: 21, theme: 0, premierLancementFait: true };
}

export function voituresDeDepart() {
  // Capacités de réservoir indicatives (les mêmes que sur Android) : à vérifier dans « Voitures ».
  return [
    { id: 1, nom: 'Subaru WRX', modele: 'Subaru Impreza WRX', carburant: 'SP98', reservoirL: 60, releveKm: 0, releveJour: 0, couleur: 0xFF1E5AA8 | 0, notes: '' },
    { id: 2, nom: 'Nissan 350Z', modele: 'Nissan 350Z', carburant: 'SP98', reservoirL: 76, releveKm: 0, releveJour: 0, couleur: 0xFFC62828 | 0, notes: '' },
    { id: 3, nom: 'Mazda RX-8', modele: 'Mazda RX-8 (moteur rotatif)', carburant: 'SP98', reservoirL: 61, releveKm: 0, releveJour: 0, couleur: 0xFFEF6C00 | 0, notes: '' },
    { id: 4, nom: 'BMW E61', modele: 'BMW Série 5 Touring E61 diesel', carburant: 'GAZOLE', reservoirL: 70, releveKm: 0, releveJour: 0, couleur: 0xFF455A64 | 0, notes: '' }
  ];
}

export function donneesVides() {
  return { voitures: [], stations: [], pleins: [], prix: [], reglages: reglagesParDefaut(), derniereSauvegarde: 0 };
}

const num = (v, def = 0) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : def; };
const entier = (v, def = 0) => Math.round(num(v, def));
const txt = v => (v == null ? '' : String(v)).slice(0, 2000);
const carbu = v => (v in CARBURANTS ? v : 'SP95');

/** Vérifie et complète des données (chargées, ou venant d'un fichier importé). */
export function normaliser_donnees(raw) {
  const d = donneesVides();
  if (!raw || typeof raw !== 'object') return d;
  const arr = a => (Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : []);
  d.voitures = arr(raw.voitures).map(v => ({
    id: entier(v.id), nom: txt(v.nom).trim() || 'Voiture', modele: txt(v.modele), carburant: carbu(v.carburant),
    reservoirL: Math.max(0, num(v.reservoirL, 50)), releveKm: num(v.releveKm), releveJour: entier(v.releveJour),
    couleur: entier(v.couleur), notes: txt(v.notes)
  })).filter(v => v.id > 0);
  const idsV = new Set(d.voitures.map(v => v.id));
  d.stations = arr(raw.stations).map(s => ({
    id: entier(s.id), nom: txt(s.nom).trim() || 'Station', adresse: txt(s.adresse), ville: txt(s.ville),
    detourKm: Math.max(0, num(s.detourKm)), idOfficiel: s.idOfficiel == null || s.idOfficiel === '' ? null : txt(s.idOfficiel), favorite: s.favorite !== false
  })).filter(s => s.id > 0);
  const idsS = new Set(d.stations.map(s => s.id));
  d.pleins = arr(raw.pleins).map(p => ({
    id: entier(p.id), voitureId: entier(p.voitureId), jour: entier(p.jour), km: num(p.km), litres: num(p.litres),
    prixLitre: num(p.prixLitre), montant: num(p.montant, num(p.litres) * num(p.prixLitre)),
    stationId: idsS.has(entier(p.stationId, -1)) ? entier(p.stationId) : null, stationNom: txt(p.stationNom),
    carburant: carbu(p.carburant), complet: p.complet !== false,
    trajets: txt(p.trajets).split(',').map(s => s.trim()).filter(s => s in TRAJETS).join(','),
    conduite: p.conduite in CONDUITES ? p.conduite : null, charge: !!p.charge, remorque: !!p.remorque,
    note: txt(p.note), photos: ''
  })).filter(p => p.id > 0 && idsV.has(p.voitureId) && p.km >= 0 && p.litres > 0);
  d.prix = arr(raw.prix).map(x => ({
    id: entier(x.id), stationId: entier(x.stationId), carburant: carbu(x.carburant), prix: num(x.prix), jour: entier(x.jour),
    source: ['MANUEL', 'PLEIN', 'OFFICIEL'].includes(x.source) ? x.source : 'MANUEL'
  })).filter(x => x.id > 0 && idsS.has(x.stationId) && x.prix > 0);
  d.reglages = { ...reglagesParDefaut(), ...(raw.reglages && typeof raw.reglages === 'object' ? raw.reglages : {}) };
  d.reglages.budgetMensuel = Math.max(0, num(d.reglages.budgetMensuel));
  d.reglages.voitureCourante = entier(d.reglages.voitureCourante);
  d.reglages.seuilAutonomieKm = entier(d.reglages.seuilAutonomieKm, 80);
  d.reglages.joursSansPlein = entier(d.reglages.joursSansPlein, 21);
  d.reglages.theme = [0, 1, 2].includes(d.reglages.theme) ? d.reglages.theme : 0;
  d.reglages.premierLancementFait = true;
  d.derniereSauvegarde = num(raw.derniereSauvegarde);
  return d;
}

export function charger() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(CLE)); } catch (e) { raw = null; }
  if (!raw) {
    const d = donneesVides();
    d.voitures = voituresDeDepart();
    return d;
  }
  return normaliser_donnees(raw);
}

export function enregistrer(d) {
  localStorage.setItem(CLE, JSON.stringify(d));
}

export function prochainId(liste) { return liste.reduce((m, x) => Math.max(m, x.id), 0) + 1; }

/** Un seul prix par station, carburant et jour : le dernier saisi remplace l'ancien. */
export function ajouterPrix(d, p) {
  const ex = d.prix.find(x => x.stationId === p.stationId && x.carburant === p.carburant && x.jour === p.jour);
  if (ex) Object.assign(ex, p, { id: ex.id });
  else d.prix.push({ ...p, id: prochainId(d.prix) });
}

export function stationParNom(d, nom) {
  const n = normaliser(nom.trim());
  return d.stations.find(s => normaliser(s.nom) === n) || null;
}

// ---------- Fusion (import sans rien perdre) ----------

/**
 * Ajoute à `d` ce qui manque depuis `src` (déjà normalisé). Les voitures et stations
 * sont reconnues par leur nom (ou l'identifiant officiel), les pleins en double
 * (même voiture, même jour, même kilométrage et mêmes litres) sont ignorés.
 */
export function fusionner(d, src) {
  const res = { voitures: 0, stations: 0, pleins: 0, prix: 0, doublons: 0 };
  const mapV = new Map(), mapS = new Map();
  for (const v of src.voitures) {
    const ex = d.voitures.find(x => normaliser(x.nom) === normaliser(v.nom));
    if (ex) mapV.set(v.id, ex.id);
    else { const id = prochainId(d.voitures); d.voitures.push({ ...v, id }); mapV.set(v.id, id); res.voitures++; }
  }
  for (const s of src.stations) {
    const ex = d.stations.find(x => (s.idOfficiel && x.idOfficiel === s.idOfficiel) || normaliser(x.nom) === normaliser(s.nom));
    if (ex) mapS.set(s.id, ex.id);
    else { const id = prochainId(d.stations); d.stations.push({ ...s, id }); mapS.set(s.id, id); res.stations++; }
  }
  for (const p of src.pleins) {
    const voitureId = mapV.get(p.voitureId);
    if (!voitureId) continue;
    const stationId = p.stationId != null ? (mapS.get(p.stationId) ?? null) : null;
    const doublon = d.pleins.some(x => x.voitureId === voitureId && x.jour === p.jour && Math.abs(x.km - p.km) < 1 && Math.abs(x.litres - p.litres) < 0.01);
    if (doublon) { res.doublons++; continue; }
    d.pleins.push({ ...p, id: prochainId(d.pleins), voitureId, stationId });
    res.pleins++;
  }
  for (const x of src.prix) {
    const stationId = mapS.get(x.stationId);
    if (!stationId) continue;
    if (d.prix.some(y => y.stationId === stationId && y.carburant === x.carburant && y.jour === x.jour)) continue;
    d.prix.push({ ...x, id: prochainId(d.prix), stationId });
    res.prix++;
  }
  return res;
}

// ---------- Sauvegarde au format de l'application Android ----------

export function contenuSauvegarde(d) {
  const n = new Date();
  const p2 = v => String(v).padStart(2, '0');
  return {
    format: 1,
    appli: APPLI,
    creeLe: `${isoDe(aujourdhui())}T${p2(n.getHours())}:${p2(n.getMinutes())}:${p2(n.getSeconds())}`,
    voitures: d.voitures,
    stations: d.stations,
    pleins: d.pleins.map(p => ({ ...p, photos: '' })),
    prix: d.prix,
    reglages: { ...reglagesParDefaut(), ...d.reglages, premierLancementFait: true }
  };
}

/** Lit une sauvegarde (objet JSON). Lève une erreur claire si ce n'en est pas une. */
export function lireSauvegarde(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.voitures) || !Array.isArray(obj.pleins)) {
    throw new Error("Ce fichier n'est pas une sauvegarde Mes Pleins.");
  }
  return normaliser_donnees(obj);
}

// ---------- ZIP minimal (sans bibliothèque) ----------

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(octets) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < octets.length; i++) c = TABLE_CRC[(c ^ octets[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/** ZIP « stocké » (sans compression), lisible par Android, iOS, Windows, macOS. */
export function creerZip(fichiers) {
  const enc = new TextEncoder();
  const morceaux = [], central = [];
  let decalage = 0;
  const maintenant = new Date();
  const heureDos = (maintenant.getHours() << 11) | (maintenant.getMinutes() << 5) | (maintenant.getSeconds() >> 1);
  const dateDos = ((maintenant.getFullYear() - 1980) << 9) | ((maintenant.getMonth() + 1) << 5) | maintenant.getDate();
  for (const f of fichiers) {
    const nom = enc.encode(f.nom);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true); loc.setUint16(8, 0, true);
    loc.setUint16(10, heureDos, true); loc.setUint16(12, dateDos, true); loc.setUint32(14, crc, true);
    loc.setUint32(18, data.length, true); loc.setUint32(22, data.length, true); loc.setUint16(26, nom.length, true); loc.setUint16(28, 0, true);
    morceaux.push(new Uint8Array(loc.buffer), nom, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
    cen.setUint16(12, heureDos, true); cen.setUint16(14, dateDos, true); cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true); cen.setUint16(28, nom.length, true);
    cen.setUint32(42, decalage, true);
    central.push(new Uint8Array(cen.buffer), nom);
    decalage += 30 + nom.length + data.length;
  }
  const tailleCentral = central.reduce((s, c) => s + c.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, fichiers.length, true); fin.setUint16(10, fichiers.length, true);
  fin.setUint32(12, tailleCentral, true); fin.setUint32(16, decalage, true);
  return new Blob([...morceaux, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
}

/** Extrait un fichier d'un ZIP (stocké ou compressé « deflate », comme ceux d'Android). */
export async function lireDansZip(octets, nomCherche) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  let fin = -1;
  for (let i = octets.length - 22; i >= Math.max(0, octets.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("Ce fichier ZIP est illisible.");
  const nb = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const dec = new TextDecoder();
  for (let k = 0; k < nb; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const methode = v.getUint16(p + 10, true);
    const tailleC = v.getUint32(p + 20, true);
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
    const decalage = v.getUint32(p + 42, true);
    const nom = dec.decode(octets.subarray(p + 46, p + 46 + ln));
    if (nom === nomCherche || nom.endsWith('/' + nomCherche)) {
      const debut = decalage + 30 + v.getUint16(decalage + 26, true) + v.getUint16(decalage + 28, true);
      const brut = octets.subarray(debut, debut + tailleC);
      if (methode === 0) return brut;
      if (methode === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error("Mettez l'iPhone à jour (iOS 16.4 ou plus) pour lire ce ZIP, ou importez le fichier sauvegarde.json qu'il contient.");
        const flux = new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(flux).arrayBuffer());
      }
      throw new Error('Compression du ZIP non prise en charge.');
    }
    p += 46 + ln + le + lc;
  }
  return null;
}

// ---------- CSV (même colonnes que l'export Android) ----------

const ENTETES = ['Voiture', 'Date', 'Kilométrage', 'Litres', 'Prix au litre (€)', 'Montant (€)', 'Carburant', 'Plein', 'Station', 'Conso depuis le plein complet précédent (L/100)', 'Trajets', 'Conduite', 'Chargée', 'Remorque', 'Note', 'Photos'];
const caseCsv = s => (/[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);

/** CSV séparé par des points-virgules : s'ouvre directement dans Excel ou Numbers en français. */
export function exporterCsv(d, voitureId = null) {
  const lignes = [ENTETES.join(';')];
  for (const v of d.voitures.filter(x => voitureId == null || x.id === voitureId)) {
    const pv = trier(d.pleins.filter(p => p.voitureId === v.id));
    const consoParPlein = new Map(troncons(pv).map(t => [t.arrivee.id, t.conso]));
    for (const p of pv) {
      lignes.push([
        v.nom, date(p.jour), nombre(p.km, 0), nombre(p.litres, 2), nombre(p.prixLitre, 3), nombre(p.montant, 2),
        CARBURANTS[p.carburant].libelle, p.complet ? 'complet' : 'partiel', p.stationNom,
        consoParPlein.has(p.id) ? nombre(consoParPlein.get(p.id), 2) : '',
        p.trajets.split(',').filter(Boolean).map(t => TRAJETS[t]).join(', '), p.conduite ? CONDUITES[p.conduite] : '',
        p.charge ? 'oui' : '', p.remorque ? 'oui' : '', p.note, ''
      ].map(caseCsv).join(';'));
    }
  }
  return '﻿' + lignes.join('\r\n') + '\r\n';
}

export function analyserCsv(texte) {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0] || '';
  const sep = (premiere.match(/;/g) || []).length >= (premiere.match(/,/g) || []).length ? ';' : ',';
  const lignes = [];
  let ligne = [], c = '', guill = false;
  for (let i = 0; i < texte.length; i++) {
    const ch = texte[i];
    if (guill) {
      if (ch === '"') { if (texte[i + 1] === '"') { c += '"'; i++; } else guill = false; }
      else c += ch;
    } else if (ch === '"') guill = true;
    else if (ch === sep) { ligne.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(c); c = '';
      if (ligne.some(x => x.trim() !== '')) lignes.push(ligne);
      ligne = [];
    } else c += ch;
  }
  ligne.push(c);
  if (ligne.some(x => x.trim() !== '')) lignes.push(ligne);
  return lignes;
}

function lireDate(s) {
  s = (s || '').trim();
  let r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (r) return jourDe(+r[3], +r[2], +r[1]);
  r = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (r) return jourDe(+r[1], +r[2], +r[3]);
  return null;
}
function lireCarburant(s) {
  const n = normaliser(s);
  if (!n) return null;
  for (const [k, c] of Object.entries(CARBURANTS)) if (normaliser(c.libelle) === n || normaliser(c.court) === n || normaliser(k) === n) return k;
  if (n.includes('gazole') || n.includes('diesel')) return 'GAZOLE';
  if (n.includes('e10')) return 'E10';
  if (n.includes('98')) return 'SP98';
  if (n.includes('95')) return 'SP95';
  if (n.includes('e85')) return 'E85';
  if (n.includes('gpl')) return 'GPL';
  return null;
}

/**
 * Transforme un CSV (export Mes Pleins Android ou iPhone) en données à fusionner.
 * Les voitures inconnues sont créées, les autres sont reconnues par leur nom.
 */
export function csvVersDonnees(texte, dActuelles) {
  const lignes = analyserCsv(texte);
  if (lignes.length < 2) throw new Error('Ce fichier CSV ne contient aucun plein.');
  const ent = lignes[0].map(h => normaliser(h).trim());
  const col = (...noms) => ent.findIndex(h => noms.some(n => h.startsWith(n)));
  const iV = col('voiture'), iD = col('date'), iK = col('kilometrage', 'km'), iL = col('litres'), iP = col('prix au litre', 'prix'),
    iM = col('montant'), iC = col('carburant'), iT = col('plein'), iS = col('station'), iTr = col('trajets'), iCo = col('conduite'),
    iCh = col('chargee'), iR = col('remorque'), iN = col('note');
  if (iD < 0 || iK < 0 || iL < 0) throw new Error('Colonnes attendues : Voiture, Date, Kilométrage, Litres, Prix au litre…');
  const src = donneesVides();
  const erreurs = [];
  const libTrajets = Object.fromEntries(Object.entries(TRAJETS).map(([k, l]) => [normaliser(l), k]));
  const libConduite = Object.fromEntries(Object.entries(CONDUITES).map(([k, l]) => [normaliser(l), k]));
  lignes.slice(1).forEach((l, i) => {
    const g = k => (k >= 0 ? (l[k] || '').trim() : '');
    const nomV = g(iV) || (dActuelles.voitures[0] && dActuelles.voitures[0].nom) || 'Voiture';
    const jour = lireDate(g(iD)), kmV = lire(g(iK)), lit = lire(g(iL));
    let px = lire(g(iP)), mt = lire(g(iM));
    if (jour == null || kmV == null || !(lit > 0)) { erreurs.push(i + 2); return; }
    if (px == null && mt != null) px = mt / lit;
    if (mt == null && px != null) mt = Math.round(px * lit * 100) / 100;
    if (px == null) { erreurs.push(i + 2); return; }
    let v = src.voitures.find(x => normaliser(x.nom) === normaliser(nomV));
    const carburant = lireCarburant(g(iC)) || (dActuelles.voitures.find(x => normaliser(x.nom) === normaliser(nomV)) || {}).carburant || 'SP95';
    if (!v) {
      v = { id: src.voitures.length + 1, nom: nomV, modele: '', carburant, reservoirL: 50, releveKm: 0, releveJour: 0, couleur: 0, notes: '' };
      src.voitures.push(v);
    }
    let stationId = null;
    const stNom = g(iS);
    if (stNom) {
      let s = src.stations.find(x => normaliser(x.nom) === normaliser(stNom));
      if (!s) { s = { id: src.stations.length + 1, nom: stNom, adresse: '', ville: '', detourKm: 0, idOfficiel: null, favorite: true }; src.stations.push(s); }
      stationId = s.id;
    }
    src.pleins.push({
      id: src.pleins.length + 1, voitureId: v.id, jour, km: kmV, litres: lit, prixLitre: px, montant: mt,
      stationId, stationNom: stNom, carburant, complet: !normaliser(g(iT)).startsWith('partiel'),
      trajets: g(iTr).split(',').map(t => libTrajets[normaliser(t.trim())]).filter(Boolean).join(','),
      conduite: libConduite[normaliser(g(iCo))] || null, charge: /^(oui|1|x|true)$/i.test(g(iCh)), remorque: /^(oui|1|x|true)$/i.test(g(iR)),
      note: g(iN), photos: ''
    });
    if (stationId) src.prix.push({ id: src.prix.length + 1, stationId, carburant, prix: px, jour, source: 'PLEIN' });
  });
  return { donnees: normaliser_donnees(src), lignesIgnorees: erreurs };
}
