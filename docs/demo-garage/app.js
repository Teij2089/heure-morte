/* Garage des Cimes — Démo.
   Application autonome : aucune connexion, aucun compte, aucun traceur.
   Données fictives conservées uniquement sur cet appareil (localStorage). */
(() => {
'use strict';

const KEY = 'gdc-demo-v1';
const TOUR_KEY = 'gdc-demo-tour-vu';
const TIPS_KEY = 'gdc-demo-astuces-masquees';

/* ================= Dates ================= */
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const JOURS_L = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonths = (s, n) => { const d = parse(s); d.setMonth(d.getMonth() + n); return iso(d); };
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5); // b - a, en jours
const mondayOf = (s) => { const d = parse(s); const w = (d.getDay() + 6) % 7; return addDays(s, -w); };
const fmtShort = (s) => { const d = parse(s); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; };
const fmtLong = (s) => { const d = parse(s); return `${JOURS_L[d.getDay()]} ${d.getDate()} ${MOIS_L[d.getMonth()]}`; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dureeTxt = (min) => { min = Number(min) || 0; const h = Math.floor(min / 60), m = min % 60; return h ? `${h} h${m ? ' ' + pad(m) : ''}` : `${m} min`; };
const fmtDate = (s) => { const d = parse(s); return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };
function rel(s) {
  const n = diff(today(), s);
  if (n === 0) return 'aujourd’hui';
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  return n > 0 ? `dans ${n} j` : `il y a ${-n} j`;
}
const isWinter = (s) => { const m = parse(s).getMonth() + 1; return m >= 10 || m <= 3; };

/* ================= Utilitaires ================= */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);
const km = (n) => `${new Intl.NumberFormat('fr-FR').format(n || 0)} km`;
const telHref = (t) => 'tel:' + String(t || '').replace(/[^\d+]/g, '');
function fmtTel(t) {
  const d = String(t || '').replace(/\D/g, '');
  return d.length === 10 ? d.replace(/(\d{2})(?=\d)/g, '$1 ') : String(t || '');
}
function fmtPlate(p) {
  const s = String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(s) ? `${s.slice(0, 2)}-${s.slice(2, 5)}-${s.slice(5)}` : String(p || '').toUpperCase().trim();
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]/g, '');

/* ================= Données fictives ================= */
/* Noms inventés. Téléphones dans les tranches réservées à la fiction (ARCEP : 06 39 98…, 04 65 71…).
   Plaques dans des séries SIV pas encore attribuées (X…). */
function buildSeed() {
  const t = today();
  // Décalage en jours ouvrés : les rendez-vous ne tombent jamais un dimanche.
  const d = (n) => {
    let s = t, step = n < 0 ? -1 : 1;
    for (let k = 0; k < Math.abs(n); k++) { s = addDays(s, step); if (parse(s).getDay() === 0) s = addDays(s, step); }
    return s;
  };
  const hiver = isWinter(t);
  const pneus = hiver ? 'pneus_hiver' : 'pneus_ete';
  const pneusTxt = hiver ? 'pneus hiver' : 'pneus été';

  const clients = [
    ['c1', 'Sophie', 'Marchand', '0639981240', 'Gilly-sur-Isère'],
    ['c2', 'Jean-Pierre', 'Bouvier', '0639982715', 'Ugine', 'Artisan plombier, 2 véhicules. Préfère être appelé après 17 h.'],
    ['c3', 'Nathalie', 'Girod', '0639983382', 'Frontenex'],
    ['c4', 'Karim', 'Benali', '0639984507', 'Albertville'],
    ['c5', 'Élodie', 'Perrier', '0639985163', 'Grignon'],
    ['c6', 'Marc', 'Viallet', '0639986429', 'Beaufort', 'Monte souvent en station, pneus hiver obligatoires.'],
    ['c7', 'Chantal', 'Rey', '0465712048', 'Tours-en-Savoie', 'Téléphone fixe, rappeler le matin.'],
    ['c8', 'Thomas', 'Mollard', '0639987891', 'Venthon'],
    ['c9', 'Lucie', 'Chevallier', '0639988634', 'Pallud'],
    ['c10', 'Bernard', 'Favre', '0465713792', 'Queige', 'Utilitaire pro : besoin du véhicule le soir même.'],
  ].map(([id, prenom, nom, tel, ville, note]) => ({ id, prenom, nom, tel, ville, note: note || '' }));

  const vehicules = [
    ['v1', 'c1', 'XB-214-KR', 'Peugeot', '208 1.2 PureTech', 2019, 68450],
    ['v2', 'c2', 'XC-587-TL', 'Renault', 'Clio IV dCi 90', 2016, 142300],
    ['v3', 'c2', 'XA-903-PD', 'Renault', 'Kangoo Express', 2014, 188900],
    ['v4', 'c3', 'XD-118-MB', 'Dacia', 'Duster 4x4', 2020, 54120],
    ['v5', 'c4', 'XE-460-SH', 'Volkswagen', 'Golf VII TDI', 2017, 121800],
    ['v6', 'c5', 'XF-732-GN', 'Citroën', 'C3 PureTech', 2018, 77900],
    ['v7', 'c6', 'XG-205-VA', 'Toyota', 'RAV4 Hybride', 2021, 43200],
    ['v8', 'c7', 'XH-871-CB', 'Renault', 'Twingo II', 2012, 96400],
    ['v9', 'c8', 'XJ-349-RE', 'Škoda', 'Octavia Combi', 2019, 98700],
    ['v10', 'c9', 'XK-622-ZD', 'Peugeot', '3008 BlueHDi', 2020, 61350],
    ['v11', 'c10', 'XL-158-FT', 'Ford', 'Transit Custom', 2018, 164500],
  ].map(([id, clientId, plaque, marque, modele, annee, kmv]) => ({ id, clientId, plaque, marque, modele, annee, km: kmv }));

  const rdv = [
    ['r1', 0, '08:00', 60, 'c4', 'v5', 'Vidange + filtres', 'arrive'],
    ['r2', 0, '09:30', 60, 'c1', 'v1', 'Bruit au freinage', 'prevu', 'Grincement à l’avant droit depuis une semaine.'],
    ['r3', 0, '11:00', 45, 'c7', 'v8', 'Pré-contrôle avant CT', 'prevu'],
    ['r4', 0, '14:00', 45, 'c9', 'v10', `Montage ${pneusTxt}`, 'prevu', 'Pneus stockés au garage, étagère B.'],
    ['r5', 0, '16:30', 60, 'c5', 'v6', 'Voyant moteur allumé', 'prevu'],
    ['r6', 1, '08:30', 240, 'c2', 'v2', 'Distribution (devis accepté ?)', 'prevu', 'Attendre réponse au devis avant de commander le kit.'],
    ['r7', 1, '14:00', 120, 'c8', 'v9', 'Révision 100 000 km', 'prevu'],
    ['r8', 2, '09:00', 90, 'c6', 'v7', 'Révision constructeur', 'prevu'],
    ['r9', 2, '15:00', 120, 'c10', 'v11', 'Disques + plaquettes avant', 'prevu'],
    ['r10', 3, '10:00', 60, 'c3', 'v4', 'Géométrie / parallélisme', 'prevu'],
    ['r11', 5, '08:30', 90, 'c2', 'v3', 'Embrayage qui patine — diagnostic', 'prevu'],
    ['r12', 6, '14:00', 45, 'c5', 'v6', `Montage ${pneusTxt}`, 'prevu'],
    ['r13', -1, '10:00', 45, 'c8', 'v9', 'Batterie à plat', 'arrive'],
    ['r14', -2, '14:00', 60, 'c3', 'v4', 'Vidange', 'arrive'],
  ].map(([id, off, heure, duree, clientId, vehiculeId, motif, statut, note]) => ({ id, date: d(off), heure, duree, clientId, vehiculeId, motif, statut, note: note || '' }));

  const devis = [
    ['d1', -3, 'c2', 'v2', 'distribution', 'Kit distribution + pompe à eau', 689, 'envoye', 'Envoyé par SMS. Relancer si pas de réponse.'],
    ['d2', 0, 'c5', 'v6', 'autre', 'Diagnostic voyant moteur + bobine d’allumage', 0, 'a_preparer', 'Chiffrer après diagnostic de 16 h 30.'],
    ['d3', -4, 'c10', 'v11', 'freins', 'Disques + plaquettes avant', 412, 'accepte', ''],
    ['d4', -2, 'c6', 'v7', 'pneus', `4 ${pneusTxt} 225/65 R17 + montage`, 760, 'envoye', ''],
    ['d5', -6, 'c8', 'v9', 'vidange', 'Révision 100 000 km (huile, filtres, bougies)', 329, 'accepte', ''],
    ['d6', -12, 'c7', 'v8', 'autre', 'Embrayage complet', 890, 'refuse', 'Trop cher pour la valeur du véhicule.'],
    ['d7', 0, 'c1', 'v1', 'freins', 'Plaquettes avant + liquide de frein', 245, 'a_preparer', ''],
  ].map(([id, off, clientId, vehiculeId, type, libelle, montant, statut, note]) => ({ id, date: d(off), clientId, vehiculeId, type, libelle, montant, statut, note }));

  const travaux = [
    ['t1', 'c4', 'v5', 'Vidange + filtres huile, air, habitacle', 'en_cours', 0, 189, 'r1'],
    ['t2', 'c10', 'v11', 'Plaquettes arrière', 'a_faire', 0, 168, ''],
    ['t3', 'c8', 'v9', 'Batterie remplacée + contrôle de charge', 'termine', 0, 154, 'r13'],
    ['t4', 'c3', 'v4', 'Vidange + filtre à huile', 'prevenu', -2, 139, 'r14'],
    ['t5', 'c2', 'v3', 'Remplacement rotule de direction', 'en_cours', 0, 236, ''],
    ['t6', 'c9', 'v10', `Montage ${pneusTxt} (stockés)`, 'a_faire', 0, 60, 'r4'],
    ['t7', 'c7', 'v8', 'Silencieux arrière', 'termine', 1, 215, ''],
    ['t8', 'c6', 'v7', 'Essuie-glaces + liquide lave-glace hiver', 'a_faire', 2, 45, ''],
  ].map(([id, clientId, vehiculeId, libelle, statut, off, montant, rdvId]) => ({
    id, clientId, vehiculeId, libelle, statut, prevu: d(off), montant, rdvId, note: '',
    prevenuLe: statut === 'prevenu' ? d(-1) : null,
  }));

  const rappels = [
    ['p1', 'c7', 'v8', 'ct', 9],
    ['p2', 'c2', 'v3', 'ct', -6],
    ['p3', 'c4', 'v5', 'ct', 21],
    ['p4', 'c6', 'v7', 'vidange', 35],
    ['p5', 'c5', 'v6', pneus, 2],
    ['p6', 'c1', 'v1', 'vidange', 58],
    ['p7', 'c10', 'v11', 'ct', 14],
    ['p8', 'c3', 'v4', pneus, -3],
    ['p9', 'c9', 'v10', 'vidange', 120],
    ['p10', 'c8', 'v9', pneus, -10, true],
  ].map(([id, clientId, vehiculeId, type, off, fait]) => ({ id, clientId, vehiculeId, type, echeance: d(off), fait: !!fait, faitLe: fait ? d(-10) : null }));

  return { v: 1, base: t, seq: 100, clients, vehicules, rdv, devis, travaux, rappels };
}

/* ================= État ================= */
const DATE_FIELDS = ['date', 'prevu', 'echeance', 'faitLe', 'prevenuLe'];
const COLLS = ['rdv', 'devis', 'travaux', 'rappels'];
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  if (!S || S.v !== 1) { S = buildSeed(); save(); return; }
  // La démo « suit » le calendrier : tout est décalé du nombre de jours écoulés.
  const n = diff(S.base, today());
  if (n !== 0) {
    for (const c of COLLS) for (const o of S[c]) for (const f of DATE_FIELDS) if (o[f]) o[f] = addDays(o[f], n);
    S.base = today();
    save();
  }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* stockage plein ou privé */ } }
const uid = (p) => `${p}${++S.seq}`;
const byId = (coll, id) => S[coll].find((o) => o.id === id);
const client = (id) => byId('clients', id);
const veh = (id) => byId('vehicules', id);
const nomClient = (c) => (c ? `${c.prenom} ${c.nom}`.trim() : 'Client inconnu');
const vehLabel = (v) => (v ? `${v.marque} ${v.modele}`.trim() : '');
const vehsOf = (cid) => S.vehicules.filter((v) => v.clientId === cid);

/* ================= Libellés ================= */
const TRAVAIL_ST = {
  a_faire: { l: 'À faire', p: 'p-gray', next: 'en_cours', btn: 'Commencer le travail' },
  en_cours: { l: 'En cours', p: 'p-amber', next: 'termine', btn: 'Marquer terminé' },
  termine: { l: 'Terminé', p: 'p-green', next: 'prevenu', btn: 'Client prévenu' },
  prevenu: { l: 'Client prévenu', p: 'p-brand', next: null },
};
const TRAVAIL_ORDER = ['a_faire', 'en_cours', 'termine', 'prevenu'];
const DEVIS_ST = {
  a_preparer: { l: 'À préparer', p: 'p-amber' },
  envoye: { l: 'Envoyé', p: 'p-gray' },
  accepte: { l: 'Accepté', p: 'p-green' },
  refuse: { l: 'Refusé', p: 'p-red' },
};
const DEVIS_TYPES = {
  vidange: { l: 'Vidange', lib: 'Vidange + filtre à huile', m: 149 },
  freins: { l: 'Freins', lib: 'Plaquettes avant + contrôle des disques', m: 189 },
  pneus: { l: 'Pneus', lib: '2 pneus + montage + équilibrage', m: 260 },
  distribution: { l: 'Distribution', lib: 'Kit distribution + pompe à eau', m: 650 },
  autre: { l: 'Autre', lib: '', m: 0 },
};
const RAPPEL_T = {
  ct: { l: 'Contrôle technique', court: 'CT', ic: '📋', next: (s) => addMonths(s, 24) },
  vidange: { l: 'Vidange / révision', court: 'Vidange', ic: '🛢️', next: (s) => addMonths(s, 12) },
  pneus_hiver: { l: 'Pneus hiver', court: 'Pneus hiver', ic: '❄️', nextType: 'pneus_ete', next: (s) => addMonths(s, 6) },
  pneus_ete: { l: 'Pneus été', court: 'Pneus été', ic: '☀️', nextType: 'pneus_hiver', next: (s) => addMonths(s, 6) },
};
const RDV_MOTIFS = ['Vidange', 'Freins', 'Pneus', 'Distribution', 'Révision', 'Diagnostic', 'Pré-contrôle CT'];

/* ================= Interface ================= */
const ui = { planMode: 'jour', planDay: null, weekOff: 0, travauxF: 'actifs', devisF: 'tous', rappelsF: 'tous', q: '', flash: null };
const main = $('#main');
const sheet = $('#sheet');
const fab = $('#fab');
let fabAction = null;

function setFab(label, fn) {
  if (!label) { fab.hidden = true; fabAction = null; return; }
  fab.hidden = false; fab.textContent = label; fabAction = fn;
}
fab.addEventListener('click', () => fabAction && fabAction());

let toastTimer;
function toast(msg, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Annuler</button>' : ''}`;
  el.hidden = false;
  if (undo) el.querySelector('button').onclick = () => { undo(); el.hidden = true; render(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, undo ? 5000 : 2800);
}

/* ---------- Fragments ---------- */
const pill = (txt, cls) => `<span class="pill ${cls}">${esc(txt)}</span>`;
const plate = (v) => (v ? `<span class="plate">${esc(v.plaque)}</span>` : '');

function rdvItem(r) {
  const c = client(r.clientId), v = veh(r.vehiculeId);
  const past = r.date < today();
  const st = r.statut === 'arrive' ? pill('Véhicule arrivé', 'p-green') : '';
  return `<button class="item${past ? ' past' : ''}" data-act="rdv" data-id="${r.id}">
    <span class="time">${esc(r.heure)}</span>
    <span class="body"><strong>${esc(nomClient(c))}</strong>
      <span class="l2">${esc(vehLabel(v))} ${plate(v)}</span>
      <span class="l3">${esc(r.motif)}</span>${st ? `<span class="meta">${st}</span>` : ''}</span>
  </button>`;
}

function travailItem(t) {
  const c = client(t.clientId), v = veh(t.vehiculeId), st = TRAVAIL_ST[t.statut];
  const n = diff(today(), t.prevu);
  let due = '';
  if (t.statut === 'a_faire' || t.statut === 'en_cours') {
    if (n < 0) due = pill(`En retard (prévu ${rel(t.prevu)})`, 'p-red');
    else if (n === 0) due = pill('À rendre aujourd’hui', 'p-amber');
    else due = `<span class="pill p-gray">Pour ${esc(rel(t.prevu))}</span>`;
  }
  if (t.statut === 'prevenu' && t.prevenuLe) due = `<span class="l2">Prévenu ${esc(rel(t.prevenuLe))}</span>`;
  let actions = '';
  if (t.statut === 'termine') {
    actions = `<div class="actions">
      <a class="btn call" href="${telHref(c && c.tel)}" data-act="appel-travail" data-id="${t.id}">Appeler</a>
      <button class="btn primary" data-act="avancer" data-id="${t.id}">✓ ${st.btn}</button></div>`;
  } else if (st.next) {
    actions = `<div class="actions"><button class="btn ${t.statut === 'en_cours' ? 'amber' : 'primary'} block" data-act="avancer" data-id="${t.id}">${st.btn} →</button></div>`;
  }
  return `<article class="item${ui.flash === t.id ? ' flash' : ''}" data-tid="${t.id}">
    <button class="hit" data-act="travail" data-id="${t.id}">
      <span class="body"><strong>${esc(vehLabel(v))} ${plate(v)}</strong>
        <span class="l3">${esc(t.libelle)}</span>
        <span class="l2">${esc(nomClient(c))}</span>
        <span class="meta">${pill(st.l, st.p)} ${due}</span></span>
    </button>${actions}
  </article>`;
}

function devisItem(dv) {
  const c = client(dv.clientId), v = veh(dv.vehiculeId), st = DEVIS_ST[dv.statut];
  return `<button class="item" data-act="devis" data-id="${dv.id}">
    <span class="body"><strong>${esc(dv.libelle || DEVIS_TYPES[dv.type].l)}</strong>
      <span class="l2">${esc(nomClient(c))} · ${esc(vehLabel(v))}</span>
      <span class="meta">${pill(st.l, st.p)} <span class="l2">${esc(fmtShort(dv.date))}</span></span></span>
    <span class="amount">${dv.montant ? euro(dv.montant) : '—'}</span>
  </button>`;
}

function rappelUrgence(p) {
  const n = diff(today(), p.echeance);
  if (p.fait) return { cls: 'p-gray', txt: 'Fait' };
  if (n < 0) return { cls: 'p-red', txt: `En retard de ${-n} j` };
  if (n === 0) return { cls: 'p-red', txt: 'Aujourd’hui' };
  if (n <= 15) return { cls: 'p-amber', txt: `Dans ${n} j` };
  return { cls: 'p-gray', txt: `Dans ${n} j` };
}
function rappelItem(p) {
  const c = client(p.clientId), v = veh(p.vehiculeId), T = RAPPEL_T[p.type], u = rappelUrgence(p);
  return `<button class="item" data-act="rappel" data-id="${p.id}">
    <span class="time" aria-hidden="true">${T.ic}</span>
    <span class="body"><strong>${esc(T.l)}</strong>
      <span class="l2">${esc(nomClient(c))} · ${esc(vehLabel(v))} ${plate(v)}</span>
      <span class="meta">${pill(u.txt, u.cls)} <span class="l2">Échéance ${esc(fmtShort(p.echeance))}</span></span></span>
  </button>`;
}
const urgentRappels = () => S.rappels.filter((p) => !p.fait && diff(today(), p.echeance) <= 15).sort((a, b) => a.echeance.localeCompare(b.echeance));
const sortRdv = (a, b) => (a.date + a.heure).localeCompare(b.date + b.heure);
const rdvOn = (day) => S.rdv.filter((r) => r.date === day && r.statut !== 'annule').sort(sortRdv);
const list = (items, fn, emptyTxt) => (items.length ? `<div class="list">${items.map(fn).join('')}</div>` : `<p class="empty">${esc(emptyTxt)}</p>`);

/* ================= Pages ================= */
function pageAujourdhui() {
  const t = today();
  const rdvs = rdvOn(t);
  const enCours = S.travaux.filter((x) => x.statut === 'en_cours').sort((a, b) => a.prevu.localeCompare(b.prevu));
  const aRendre = S.travaux.filter((x) => x.statut === 'a_faire' && x.prevu <= t).sort((a, b) => a.prevu.localeCompare(b.prevu));
  const aPrevenir = S.travaux.filter((x) => x.statut === 'termine');
  const rap = urgentRappels();
  const tips = localStorage.getItem(TIPS_KEY) ? '' : `
    <div class="callout">
      <button class="btn ghost small close" data-act="hide-tips" aria-label="Masquer les suggestions">✕</button>
      <h3>À essayer pendant la démo</h3>
      <p>Tout fonctionne : vos modifications restent sur ce téléphone.</p>
      <div class="stack">
        <button class="btn" data-act="try-travail">🔧 Faire avancer un travail en un geste</button>
        <button class="btn" data-act="try-rdv">📅 Ouvrir le rendez-vous de 9 h 30</button>
        <button class="btn" data-act="go" data-to="#/rappels">🔔 Voir les clients à rappeler</button>
      </div>
    </div>`;
  setFab('Nouveau RDV', () => openRdvForm({ date: t }));
  return `
    <h1>Bonjour 👋</h1>
    <p class="sub">${esc(cap(fmtLong(t)))}</p>
    <div class="tiles">
      <button class="tile" data-act="scroll" data-to="sec-rdv"><b>${rdvs.length}</b><span>RDV aujourd’hui</span></button>
      <button class="tile" data-act="scroll" data-to="sec-cours"><b>${enCours.length}</b><span>Travaux en cours</span></button>
      <button class="tile ${aRendre.length ? 'warn' : ''}" data-act="scroll" data-to="sec-rendre"><b>${aRendre.length}</b><span>À rendre, pas commencés</span></button>
      <button class="tile ${aPrevenir.length ? 'ok' : ''}" data-act="scroll" data-to="sec-prevenir"><b>${aPrevenir.length}</b><span>Prêts, client à prévenir</span></button>
    </div>
    ${tips}
    <h2 id="sec-rdv">Rendez-vous du jour <span class="count">${rdvs.length}</span><a class="more" href="#/planning">Planning →</a></h2>
    ${list(rdvs, rdvItem, 'Aucun rendez-vous aujourd’hui.')}
    <h2 id="sec-prevenir">Prêts — client à prévenir <span class="count">${aPrevenir.length}</span></h2>
    ${list(aPrevenir, travailItem, 'Aucun véhicule en attente d’appel.')}
    <h2 id="sec-cours">Travaux en cours <span class="count">${enCours.length}</span><a class="more" href="#/travaux">Tous →</a></h2>
    ${list(enCours, travailItem, 'Rien en cours pour le moment.')}
    <h2 id="sec-rendre">À rendre aujourd’hui, pas commencés <span class="count">${aRendre.length}</span></h2>
    ${list(aRendre, travailItem, 'Tout est commencé. 👍')}
    <h2>Rappels importants <span class="count">${rap.length}</span><a class="more" href="#/rappels">Tous →</a></h2>
    ${list(rap.slice(0, 4), rappelItem, 'Aucune échéance proche.')}
  `;
}

function pagePlanning() {
  const t = today();
  if (!ui.planDay) ui.planDay = t;
  setFab('Nouveau RDV', () => openRdvForm({ date: ui.planMode === 'jour' ? ui.planDay : t }));
  const seg = `<div class="seg" role="group" aria-label="Affichage">
    <button data-act="plan-mode" data-mode="jour" aria-pressed="${ui.planMode === 'jour'}">Jour</button>
    <button data-act="plan-mode" data-mode="semaine" aria-pressed="${ui.planMode === 'semaine'}">Semaine</button></div>`;
  if (ui.planMode === 'jour') {
    const start = mondayOf(t);
    let strip = '';
    for (let i = 0; i < 14; i++) {
      const day = addDays(start, i), dd = parse(day), n = rdvOn(day).length;
      strip += `<button class="day${day === t ? ' today' : ''}${dd.getDay() === 0 ? ' sun' : ''}" data-act="plan-day" data-day="${day}" aria-pressed="${day === ui.planDay}" aria-label="${esc(fmtLong(day))}, ${n} rendez-vous">
        <small>${JOURS[dd.getDay()].replace('.', '')}</small><b>${dd.getDate()}</b><i>${n ? n + ' rdv' : ''}</i></button>`;
    }
    const rdvs = rdvOn(ui.planDay);
    const charge = rdvs.reduce((s, r) => s + (Number(r.duree) || 0), 0);
    return `<h1>Planning</h1>${seg}
      <div class="days" id="days">${strip}</div>
      <div class="dayhead${ui.planDay === t ? ' today' : ''}"><span>${esc(cap(fmtLong(ui.planDay)))}</span><span class="l2">${rdvs.length} rdv · ${esc(dureeTxt(charge))}</span></div>
      ${list(rdvs, rdvItem, 'Aucun rendez-vous ce jour-là.')}
      <p><button class="btn block" data-act="new-rdv-day">＋ Ajouter un rendez-vous ce jour</button></p>`;
  }
  const start = addDays(mondayOf(t), ui.weekOff * 7);
  const end = addDays(start, 5);
  let html = '';
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i), rdvs = rdvOn(day);
    if (i === 6 && !rdvs.length) continue; // dimanche : affiché seulement s'il y a un RDV
    html += `<div class="dayhead${day === t ? ' today' : ''}"><span>${esc(cap(fmtLong(day)))}${day === t ? ' · aujourd’hui' : ''}</span><span class="l2">${rdvs.length} rdv</span></div>
      ${rdvs.length ? `<div class="list">${rdvs.map(rdvItem).join('')}</div>` : '<p class="empty">Libre</p>'}`;
  }
  return `<h1>Planning</h1>${seg}
    <div class="weeknav"><button class="btn" data-act="week" data-d="-1" aria-label="Semaine précédente">‹</button>
      <strong>Semaine du ${parse(start).getDate()} au ${esc(fmtShort(end).replace(/^\S+ /, ''))}</strong>
      <button class="btn" data-act="week" data-d="1" aria-label="Semaine suivante">›</button></div>
    ${ui.weekOff ? '<p><button class="btn ghost block" data-act="week" data-d="0">Revenir à cette semaine</button></p>' : ''}
    ${html}`;
}

function pageTravaux() {
  setFab('Nouveau travail', () => openTravailForm({}));
  const counts = Object.fromEntries(TRAVAIL_ORDER.map((s) => [s, S.travaux.filter((t) => t.statut === s).length]));
  const chip = (f, l) => `<button class="chip" data-act="travaux-f" data-f="${f}" aria-pressed="${ui.travauxF === f}">${l}</button>`;
  const chips = `<div class="chips">${chip('actifs', `Atelier (${counts.a_faire + counts.en_cours + counts.termine})`)}${TRAVAIL_ORDER.map((s) => chip(s, `${TRAVAIL_ST[s].l} (${counts[s]})`)).join('')}</div>`;
  const sortT = (a, b) => a.prevu.localeCompare(b.prevu);
  let body = '';
  if (ui.travauxF === 'actifs') {
    for (const s of ['termine', 'en_cours', 'a_faire']) {
      const items = S.travaux.filter((t) => t.statut === s).sort(sortT);
      const title = s === 'termine' ? 'Terminés — client à prévenir' : TRAVAIL_ST[s].l;
      body += `<h2>${title} <span class="count">${items.length}</span></h2>${list(items, travailItem, 'Aucun.')}`;
    }
  } else {
    const items = S.travaux.filter((t) => t.statut === ui.travauxF).sort(sortT);
    body = `<div style="margin-top:12px">${list(items, travailItem, 'Aucun travail dans cette colonne.')}</div>`;
  }
  return `<h1>Travaux</h1><p class="sub">À faire → En cours → Terminé → Client prévenu. Un bouton à chaque étape.</p>${chips}${body}`;
}

function pageDevis() {
  setFab('Nouveau devis', () => openDevisForm({}));
  const chip = (f, l, n) => `<button class="chip" data-act="devis-f" data-f="${f}" aria-pressed="${ui.devisF === f}">${l} (${n})</button>`;
  const chips = `<div class="chips">${chip('tous', 'Tous', S.devis.length)}${Object.keys(DEVIS_ST).map((s) => chip(s, DEVIS_ST[s].l, S.devis.filter((d) => d.statut === s).length)).join('')}</div>`;
  const items = S.devis.filter((d) => ui.devisF === 'tous' || d.statut === ui.devisF).sort((a, b) => b.date.localeCompare(a.date));
  const attente = S.devis.filter((d) => d.statut === 'envoye').reduce((s, d) => s + d.montant, 0);
  const acc = S.devis.filter((d) => d.statut === 'accepte').reduce((s, d) => s + d.montant, 0);
  return `<h1>Devis</h1>
    <div class="summary"><div><b>${euro(attente)}</b><span>En attente de réponse</span></div><div><b>${euro(acc)}</b><span>Acceptés</span></div></div>
    ${chips}${list(items, devisItem, 'Aucun devis dans cette catégorie.')}`;
}

function clientMatches(c, q) {
  if (!q) return true;
  const hay = norm([c.prenom, c.nom, c.ville, c.tel, ...vehsOf(c.id).flatMap((v) => [v.plaque, v.marque, v.modele])].join(' '));
  return q.split(/\s+/).filter(Boolean).every((w) => hay.includes(norm(w)));
}
function clientRow(c) {
  const vs = vehsOf(c.id);
  return `<button class="item" data-act="go" data-to="#/client/${c.id}">
    <span class="body"><strong>${esc(nomClient(c))}</strong>
      <span class="l2">${esc(c.ville)} · ${esc(fmtTel(c.tel))}</span>
      ${vs.map((v) => `<span class="l2">${esc(vehLabel(v))} ${plate(v)}</span>`).join('')}</span>
  </button>`;
}
function pageClients() {
  setFab('Nouveau client', () => openClientForm({}));
  return `<h1>Clients et véhicules</h1>
    <div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/></svg>
      <input id="q" type="search" placeholder="Nom, téléphone, plaque, modèle…" value="${esc(ui.q)}" autocomplete="off" aria-label="Rechercher un client ou un véhicule"></div>
    <div id="clientList"></div>`;
}
function renderClientList() {
  const box = $('#clientList'); if (!box) return;
  const items = S.clients.filter((c) => clientMatches(c, ui.q)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  box.innerHTML = `<p class="sub">${items.length} client${items.length > 1 ? 's' : ''}</p>` + list(items, clientRow, 'Aucun résultat. Essayez une partie de la plaque ou du nom.');
}

function pageClient(id) {
  const c = client(id);
  if (!c) return `<p class="empty">Client introuvable.</p><p><a class="btn block" href="#/clients">Retour aux clients</a></p>`;
  setFab('Nouveau RDV', () => openRdvForm({ clientId: c.id, date: today() }));
  const vs = vehsOf(id);
  const t = today();
  const rdvs = S.rdv.filter((r) => r.clientId === id && r.statut !== 'annule' && r.date >= t).sort(sortRdv);
  const trav = S.travaux.filter((x) => x.clientId === id).sort((a, b) => b.prevu.localeCompare(a.prevu));
  const dvs = S.devis.filter((x) => x.clientId === id).sort((a, b) => b.date.localeCompare(a.date));
  const raps = S.rappels.filter((x) => x.clientId === id && !x.fait).sort((a, b) => a.echeance.localeCompare(b.echeance));
  return `<a class="back" href="#/clients">‹ Clients</a>
    <div class="profile">
      <h1>${esc(nomClient(c))}</h1>
      <p class="sub">${esc(c.ville)}</p>
      <p class="tel">${esc(fmtTel(c.tel))}</p>
      <div class="row"><a class="btn call" href="${telHref(c.tel)}" data-act="appel" data-id="${c.id}">Appeler</a>
        <button class="btn" data-act="edit-client" data-id="${c.id}">Modifier</button></div>
      ${c.note ? `<p class="demo-note" style="margin-top:12px">📝 ${esc(c.note)}</p>` : ''}
    </div>
    <h2>Véhicules <span class="count">${vs.length}</span></h2>
    <div class="list">${vs.map((v) => `<button class="item veh" data-act="edit-veh" data-id="${v.id}">
        <span class="body"><strong>${esc(vehLabel(v))}</strong><span>${plate(v)}</span>
        <span class="l2">${esc(v.annee || '')}${v.annee ? ' · ' : ''}${esc(km(v.km))}</span></span><span class="l2">Modifier ›</span></button>`).join('')}
      <button class="btn block" data-act="new-veh" data-id="${c.id}">＋ Ajouter un véhicule</button></div>
    <h2>Prochains rendez-vous</h2>${list(rdvs, rdvItem, 'Aucun rendez-vous à venir.')}
    <h2>Rappels</h2>${list(raps, rappelItem, 'Aucun rappel en attente.')}
    <h2>Travaux</h2>${list(trav, travailItem, 'Aucun travail.')}
    <h2>Devis</h2>${list(dvs, devisItem, 'Aucun devis.')}
    <p class="row" style="margin-top:16px"><button class="btn" data-act="new-devis-client" data-id="${c.id}">＋ Devis</button>
      <button class="btn" data-act="new-travail-client" data-id="${c.id}">＋ Travail</button></p>`;
}

function pageRappels() {
  setFab(null);
  const t = today();
  const types = ['tous', 'ct', 'vidange', isWinter(t) ? 'pneus_hiver' : 'pneus_ete'];
  for (const p of S.rappels) if (!types.includes(p.type)) types.push(p.type);
  const chips = `<div class="chips">${types.map((f) => `<button class="chip" data-act="rappels-f" data-f="${f}" aria-pressed="${ui.rappelsF === f}">${f === 'tous' ? 'Tous' : esc(RAPPEL_T[f].court)}</button>`).join('')}</div>`;
  const all = S.rappels.filter((p) => ui.rappelsF === 'tous' || p.type === ui.rappelsF).sort((a, b) => a.echeance.localeCompare(b.echeance));
  const open = all.filter((p) => !p.fait);
  const retard = open.filter((p) => p.echeance < t);
  const proches = open.filter((p) => p.echeance >= t && diff(t, p.echeance) <= 30);
  const plusTard = open.filter((p) => diff(t, p.echeance) > 30);
  const faits = all.filter((p) => p.fait).sort((a, b) => (b.faitLe || '').localeCompare(a.faitLe || '')).slice(0, 5);
  return `<h1>Rappels</h1><p class="sub">Contrôle technique, vidange, pneus : les échéances qui font revenir les clients.</p>${chips}
    <h2>En retard <span class="count">${retard.length}</span></h2>${list(retard, rappelItem, 'Aucun retard. 👍')}
    <h2>Dans les 30 jours <span class="count">${proches.length}</span></h2>${list(proches, rappelItem, 'Rien dans les 30 prochains jours.')}
    <h2>Plus tard <span class="count">${plusTard.length}</span></h2>${list(plusTard, rappelItem, 'Rien de prévu.')}
    ${faits.length ? `<h2>Faits récemment</h2>${list(faits, rappelItem, '')}` : ''}`;
}

/* ================= Routeur ================= */
function route() {
  const h = location.hash || '#/aujourdhui';
  const [, page, id] = h.split('/');
  return { page: page || 'aujourdhui', id };
}
function render(keepScroll) {
  const { page, id } = route();
  const y = window.scrollY;
  let html;
  switch (page) {
    case 'planning': html = pagePlanning(); break;
    case 'travaux': html = pageTravaux(); break;
    case 'devis': html = pageDevis(); break;
    case 'clients': html = pageClients(); break;
    case 'client': html = pageClient(id); break;
    case 'rappels': html = pageRappels(); break;
    default: html = pageAujourdhui();
  }
  main.innerHTML = html;
  const tab = page === 'client' ? 'clients' : page;
  document.querySelectorAll('#tabbar a').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const n = urgentRappels().length;
  const b = $('#bellBadge'); b.hidden = !n; b.textContent = n;
  $('#bellBtn').setAttribute('aria-label', `Rappels : ${n} échéance${n > 1 ? 's' : ''} proche${n > 1 ? 's' : ''}`);
  if (page === 'clients') renderClientList();
  if (page === 'planning' && ui.planMode === 'jour') {
    const sel = main.querySelector('.day[aria-pressed="true"]');
    if (sel) sel.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  if (keepScroll) window.scrollTo(0, y);
  if (ui.flash) {
    const el = main.querySelector(`[data-tid="${ui.flash}"]`);
    if (el) el.scrollIntoView({ block: 'center' });
    ui.flash = null;
  }
}
window.addEventListener('hashchange', () => { if (sheet.open) sheet.close(); render(); window.scrollTo(0, 0); });

/* ================= Feuilles (dialog) ================= */
function openSheet(title, body) {
  sheet.innerHTML = `<div class="sh-head"><h2 id="sheetTitle">${title}</h2><button class="sh-close" data-act="close" aria-label="Fermer">×</button></div><div class="sh-body">${body}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function closeSheet() { if (sheet.open) sheet.close(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });

const fact = (k, v) => `<div><span>${esc(k)}</span><span>${v}</span></div>`;

function showRdv(id) {
  const r = byId('rdv', id); if (!r) return;
  const c = client(r.clientId), v = veh(r.vehiculeId);
  const linked = S.travaux.find((t) => t.rdvId === r.id);
  openSheet(`RDV ${esc(fmtShort(r.date))} · ${esc(r.heure)}`, `
    <div class="facts">
      ${fact('Client', esc(nomClient(c)))}
      ${fact('Véhicule', `${esc(vehLabel(v))}<br>${plate(v)}`)}
      ${v ? fact('Kilométrage', esc(km(v.km))) : ''}
      ${fact('Motif', esc(r.motif))}
      ${fact('Durée prévue', esc(dureeTxt(r.duree)))}
      ${fact('Statut', r.statut === 'arrive' ? pill('Véhicule arrivé', 'p-green') : pill('Prévu', 'p-gray'))}
    </div>
    ${r.note ? `<p class="demo-note">📝 ${esc(r.note)}</p>` : ''}
    ${linked
      ? `<button class="btn block" data-act="travail" data-id="${linked.id}">Voir le travail : ${esc(TRAVAIL_ST[linked.statut].l)}</button>`
      : `<button class="btn primary block" data-act="rdv-arrive" data-id="${r.id}">🚗 Véhicule arrivé → créer le travail</button>`}
    <div class="row"><a class="btn call" href="${telHref(c && c.tel)}" data-act="appel" data-id="${c && c.id}">Appeler</a>
      <button class="btn" data-act="edit-rdv" data-id="${r.id}">Modifier</button></div>
    <button class="btn block" data-act="go" data-to="#/client/${r.clientId}">Fiche client</button>
    <button class="btn danger block" data-act="cancel-rdv" data-id="${r.id}">Annuler ce rendez-vous</button>`);
}

function showTravail(id) {
  const t = byId('travaux', id); if (!t) return;
  const c = client(t.clientId), v = veh(t.vehiculeId), st = TRAVAIL_ST[t.statut];
  const idx = TRAVAIL_ORDER.indexOf(t.statut);
  const steps = TRAVAIL_ORDER.map((s, i) => `<span class="${i < idx ? 'done' : i === idx ? 'cur' : ''}">${TRAVAIL_ST[s].l}</span>`).join('');
  openSheet(esc(t.libelle), `
    <div class="steps" aria-label="Avancement : ${esc(st.l)}">${steps}</div>
    ${st.next ? `<button class="btn ${t.statut === 'termine' ? 'primary' : t.statut === 'en_cours' ? 'amber' : 'primary'} block" data-act="avancer" data-id="${t.id}">${t.statut === 'termine' ? '✓ ' : ''}${st.btn}${t.statut === 'termine' ? '' : ' →'}</button>` : `<p class="demo-note">✓ Client prévenu ${esc(t.prevenuLe ? rel(t.prevenuLe) : '')}. Le véhicule peut être récupéré.</p>`}
    <div class="facts">
      ${fact('Client', esc(nomClient(c)))}
      ${fact('Véhicule', `${esc(vehLabel(v))}<br>${plate(v)}`)}
      ${fact('À rendre', esc(`${fmtShort(t.prevu)} (${rel(t.prevu)})`))}
      ${fact('Montant estimé', t.montant ? euro(t.montant) : '—')}
    </div>
    ${t.note ? `<p class="demo-note">📝 ${esc(t.note)}</p>` : ''}
    <div class="row"><a class="btn call" href="${telHref(c && c.tel)}" data-act="${t.statut === 'termine' ? 'appel-travail' : 'appel'}" data-id="${t.statut === 'termine' ? t.id : c && c.id}">Appeler</a>
      <button class="btn" data-act="edit-travail" data-id="${t.id}">Modifier</button></div>
    ${idx > 0 ? `<button class="btn ghost block" data-act="reculer" data-id="${t.id}">↩ Revenir à « ${esc(TRAVAIL_ST[TRAVAIL_ORDER[idx - 1]].l)} »</button>` : ''}
    <button class="btn block" data-act="go" data-to="#/client/${t.clientId}">Fiche client</button>`);
}

function showDevis(id) {
  const dv = byId('devis', id); if (!dv) return;
  const c = client(dv.clientId), v = veh(dv.vehiculeId);
  const linked = S.travaux.find((t) => t.devisId === dv.id);
  const seg = Object.keys(DEVIS_ST).map((s) => `<button data-act="devis-st" data-id="${dv.id}" data-st="${s}" aria-pressed="${dv.statut === s}">${DEVIS_ST[s].l}</button>`).join('');
  openSheet('Devis', `
    <div class="facts">
      ${fact('Intervention', esc(dv.libelle || DEVIS_TYPES[dv.type].l))}
      ${fact('Type', esc(DEVIS_TYPES[dv.type].l))}
      ${fact('Montant TTC', dv.montant ? `<span class="amount">${euro(dv.montant)}</span>` : 'à chiffrer')}
      ${fact('Client', esc(nomClient(c)))}
      ${fact('Véhicule', `${esc(vehLabel(v))}<br>${plate(v)}`)}
      ${fact('Date', esc(fmtShort(dv.date)))}
    </div>
    ${dv.note ? `<p class="demo-note">📝 ${esc(dv.note)}</p>` : ''}
    <div><p style="margin:0 0 6px;font-weight:700">Statut</p><div class="seg seg4" role="group" aria-label="Statut du devis" style="grid-template-columns:1fr 1fr;grid-auto-flow:row">${seg}</div></div>
    ${dv.statut === 'accepte' ? (linked
      ? `<button class="btn block" data-act="travail" data-id="${linked.id}">Voir le travail : ${esc(TRAVAIL_ST[linked.statut].l)}</button>`
      : `<button class="btn primary block" data-act="devis-travail" data-id="${dv.id}">🔧 Créer le travail à l’atelier</button>`) : ''}
    <div class="row"><a class="btn call" href="${telHref(c && c.tel)}" data-act="appel" data-id="${c && c.id}">Appeler</a>
      <button class="btn" data-act="edit-devis" data-id="${dv.id}">Modifier</button></div>
    <button class="btn danger block" data-act="del-devis" data-id="${dv.id}">Supprimer ce devis</button>`);
}

function showRappel(id) {
  const p = byId('rappels', id); if (!p) return;
  const c = client(p.clientId), v = veh(p.vehiculeId), T = RAPPEL_T[p.type], u = rappelUrgence(p);
  openSheet(`${T.ic} ${esc(T.l)}`, `
    <div class="facts">
      ${fact('Échéance', `${esc(fmtDate(p.echeance))}<br>${pill(u.txt, u.cls)}`)}
      ${fact('Client', esc(nomClient(c)))}
      ${fact('Téléphone', esc(fmtTel(c && c.tel)))}
      ${fact('Véhicule', `${esc(vehLabel(v))}<br>${plate(v)}`)}
      ${v ? fact('Kilométrage', esc(km(v.km))) : ''}
    </div>
    ${p.fait ? `<p class="demo-note">✓ Fait ${esc(p.faitLe ? rel(p.faitLe) : '')}.</p>` : ''}
    <a class="btn call block" href="${telHref(c && c.tel)}" data-act="appel" data-id="${c && c.id}">Appeler ${esc(c ? c.prenom : '')}</a>
    ${p.fait ? '' : `<div class="row"><button class="btn primary" data-act="rappel-rdv" data-id="${p.id}">📅 Prendre RDV</button>
      <button class="btn" data-act="rappel-fait" data-id="${p.id}">✓ C’est fait</button></div>`}
    <button class="btn block" data-act="go" data-to="#/client/${p.clientId}">Fiche client</button>`);
}

/* ================= Formulaires ================= */
const field = (label, inner, hint) => `<label class="field"><span>${label}${hint ? ` <span class="hint">${hint}</span>` : ''}</span>${inner}</label>`;
function clientSelect(sel) {
  const cs = [...S.clients].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return `<select name="clientId" required data-act-change="client-change">
    <option value="">— Choisir un client —</option>
    ${cs.map((c) => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${esc(c.nom)} ${esc(c.prenom)} — ${esc(c.ville)}</option>`).join('')}
  </select>`;
}
function vehOptions(cid, sel) {
  const vs = cid ? vehsOf(cid) : [];
  if (!vs.length) return '<option value="">— Choisir d’abord un client —</option>';
  return vs.map((v) => `<option value="${v.id}"${v.id === sel ? ' selected' : ''}>${esc(vehLabel(v))} · ${esc(v.plaque)}</option>`).join('');
}
const clientVehFields = (cid, vid) => `
  ${field('Client', clientSelect(cid))}
  <button type="button" class="btn ghost small" data-act="form-new-client" style="justify-self:start">＋ Nouveau client</button>
  ${field('Véhicule', `<select name="vehiculeId" required>${vehOptions(cid, vid)}</select>`)}`;
const formData = (form) => Object.fromEntries(new FormData(form).entries());

let pendingForm = null; // pour revenir au formulaire après création d'un client
function openRdvForm(r) {
  const isNew = !r.id;
  openSheet(isNew ? 'Nouveau rendez-vous' : 'Modifier le rendez-vous', `
    <form data-form="rdv" data-id="${r.id || ''}" class="stack">
      <div class="row">${field('Date', `<input type="date" name="date" required value="${esc(r.date || today())}">`)}
        ${field('Heure', `<input type="time" name="heure" required step="900" value="${esc(r.heure || '08:30')}">`)}</div>
      ${clientVehFields(r.clientId, r.vehiculeId)}
      ${field('Motif', `<input name="motif" required value="${esc(r.motif || '')}" placeholder="Ex. vidange, bruit au freinage…">`)}
      <div class="quick">${RDV_MOTIFS.map((m) => `<button type="button" class="chip" data-act="fill" data-name="motif" data-val="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      ${field('Durée', `<select name="duree">${[30, 45, 60, 90, 120, 180, 240, 480].map((n) => `<option value="${n}"${Number(r.duree || 60) === n ? ' selected' : ''}>${dureeTxt(n)}</option>`).join('')}</select>`)}
      ${field('Note', `<textarea name="note" placeholder="Facultatif">${esc(r.note || '')}</textarea>`)}
      <p class="err" hidden></p>
      <div class="form-actions"><button class="btn primary block" type="submit">${isNew ? 'Enregistrer le rendez-vous' : 'Enregistrer les modifications'}</button></div>
    </form>`);
}

function openClientForm(c, onSaved) {
  const isNew = !c.id;
  pendingForm = onSaved || null;
  openSheet(isNew ? 'Nouveau client' : 'Modifier le client', `
    <form data-form="client" data-id="${c.id || ''}" class="stack">
      <fieldset><legend>Client</legend>
        <div class="row">${field('Prénom', `<input name="prenom" autocomplete="off" value="${esc(c.prenom || '')}">`)}
        ${field('Nom', `<input name="nom" required autocomplete="off" value="${esc(c.nom || '')}">`)}</div>
        ${field('Téléphone', `<input name="tel" type="tel" inputmode="tel" required autocomplete="off" value="${esc(c.tel ? fmtTel(c.tel) : '')}" placeholder="06 …">`)}
        ${field('Commune', `<input name="ville" autocomplete="off" value="${esc(c.ville || '')}" placeholder="Ex. Albertville">`)}
        ${field('Note', `<textarea name="note" placeholder="Facultatif">${esc(c.note || '')}</textarea>`)}
      </fieldset>
      ${isNew ? `<fieldset><legend>Véhicule</legend>${vehFields({})}</fieldset>` : ''}
      <p class="err" hidden></p>
      <div class="form-actions"><button class="btn primary block" type="submit">${isNew ? 'Créer le client' : 'Enregistrer'}</button></div>
    </form>`);
}
const vehFields = (v) => `
  ${field('Plaque', `<input name="plaque" required autocomplete="off" autocapitalize="characters" value="${esc(v.plaque || '')}" placeholder="AB-123-CD" style="text-transform:uppercase;font-family:ui-monospace,monospace;font-weight:700">`)}
  <div class="row">${field('Marque', `<input name="marque" required autocomplete="off" value="${esc(v.marque || '')}" placeholder="Ex. Renault" list="marques">`)}
    ${field('Modèle', `<input name="modele" autocomplete="off" value="${esc(v.modele || '')}" placeholder="Ex. Clio">`)}</div>
  <div class="row">${field('Kilométrage', `<input name="km" type="number" inputmode="numeric" min="0" step="1" value="${esc(v.km ?? '')}" placeholder="Ex. 85000">`)}
    ${field('Année', `<input name="annee" type="number" inputmode="numeric" min="1950" max="2100" value="${esc(v.annee || '')}" placeholder="Ex. 2018">`)}</div>
  <datalist id="marques">${['Citroën', 'Dacia', 'Fiat', 'Ford', 'Opel', 'Peugeot', 'Renault', 'Škoda', 'Toyota', 'Volkswagen'].map((m) => `<option value="${m}">`).join('')}</datalist>`;

function openVehForm(v, clientId) {
  const isNew = !v.id;
  openSheet(isNew ? 'Ajouter un véhicule' : 'Modifier le véhicule', `
    <form data-form="veh" data-id="${v.id || ''}" data-client="${esc(clientId || v.clientId)}" class="stack">
      ${vehFields(v)}
      <p class="err" hidden></p>
      <div class="form-actions"><button class="btn primary block" type="submit">Enregistrer</button>
      ${isNew ? '' : `<button type="button" class="btn danger block" data-act="del-veh" data-id="${v.id}">Supprimer ce véhicule</button>`}</div>
    </form>`);
}

function openDevisForm(dv) {
  const isNew = !dv.id;
  const type = dv.type || 'vidange';
  const preset = isNew ? DEVIS_TYPES[type] : null;
  openSheet(isNew ? 'Nouveau devis' : 'Modifier le devis', `
    <form data-form="devis" data-id="${dv.id || ''}" class="stack">
      ${clientVehFields(dv.clientId, dv.vehiculeId)}
      <div class="field"><span>Type d’intervention</span>
        <div class="quick" role="group">${Object.keys(DEVIS_TYPES).map((k) => `<button type="button" class="chip" data-act="devis-type" data-type="${k}" aria-pressed="${k === type}">${DEVIS_TYPES[k].l}</button>`).join('')}</div>
        <input type="hidden" name="type" value="${type}"></div>
      ${field('Intervention', `<input name="libelle" required value="${esc(dv.libelle ?? preset.lib)}" placeholder="Décrire l’intervention">`)}
      ${field('Montant TTC (€)', `<input name="montant" type="number" inputmode="numeric" min="0" step="1" value="${esc(dv.montant ?? preset.m)}">`, 'prix indicatif, modifiable')}
      ${field('Statut', `<select name="statut">${Object.keys(DEVIS_ST).map((s) => `<option value="${s}"${(dv.statut || 'a_preparer') === s ? ' selected' : ''}>${DEVIS_ST[s].l}</option>`).join('')}</select>`)}
      ${field('Note', `<textarea name="note" placeholder="Facultatif">${esc(dv.note || '')}</textarea>`)}
      <p class="err" hidden></p>
      <div class="form-actions"><button class="btn primary block" type="submit">${isNew ? 'Créer le devis' : 'Enregistrer'}</button></div>
    </form>`);
}

function openTravailForm(t) {
  const isNew = !t.id;
  openSheet(isNew ? 'Nouveau travail' : 'Modifier le travail', `
    <form data-form="travail" data-id="${t.id || ''}" class="stack">
      ${clientVehFields(t.clientId, t.vehiculeId)}
      ${field('Travail à faire', `<input name="libelle" required value="${esc(t.libelle || '')}" placeholder="Ex. vidange + filtres">`)}
      <div class="row">${field('À rendre le', `<input type="date" name="prevu" required value="${esc(t.prevu || today())}">`)}
        ${field('Montant (€)', `<input name="montant" type="number" inputmode="numeric" min="0" value="${esc(t.montant ?? '')}">`)}</div>
      ${field('Statut', `<select name="statut">${TRAVAIL_ORDER.map((s) => `<option value="${s}"${(t.statut || 'a_faire') === s ? ' selected' : ''}>${TRAVAIL_ST[s].l}</option>`).join('')}</select>`)}
      ${field('Note atelier', `<textarea name="note" placeholder="Pièces, remarques…">${esc(t.note || '')}</textarea>`)}
      <p class="err" hidden></p>
      <div class="form-actions"><button class="btn primary block" type="submit">${isNew ? 'Créer le travail' : 'Enregistrer'}</button>
      ${isNew ? '' : `<button type="button" class="btn danger block" data-act="del-travail" data-id="${t.id}">Supprimer ce travail</button>`}</div>
    </form>`);
}

function formError(form, msg) { const p = form.querySelector('.err'); p.textContent = msg; p.hidden = false; p.scrollIntoView({ block: 'center' }); }

function readVeh(f, form) {
  const plaque = fmtPlate(f.plaque);
  if (!plaque) { formError(form, 'Indiquez la plaque.'); return null; }
  if (!f.marque.trim()) { formError(form, 'Indiquez la marque.'); return null; }
  return { plaque, marque: f.marque.trim(), modele: f.modele.trim(), km: Math.max(0, parseInt(f.km, 10) || 0), annee: parseInt(f.annee, 10) || '' };
}

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]'); if (!form) return;
  e.preventDefault();
  const f = formData(form), id = form.dataset.id;
  switch (form.dataset.form) {
    case 'rdv': {
      if (!f.clientId || !f.vehiculeId) return formError(form, 'Choisissez un client et un véhicule.');
      const data = { date: f.date, heure: f.heure, clientId: f.clientId, vehiculeId: f.vehiculeId, motif: f.motif.trim(), duree: Number(f.duree), note: f.note.trim() };
      if (id) Object.assign(byId('rdv', id), data);
      else S.rdv.push({ id: uid('r'), statut: 'prevu', ...data });
      save(); closeSheet();
      ui.planDay = f.date; ui.planMode = 'jour';
      toast(id ? 'Rendez-vous modifié' : `Rendez-vous ajouté le ${fmtShort(f.date)} à ${f.heure}`);
      if (route().page === 'planning') render(); else location.hash = '#/planning';
      break;
    }
    case 'client': {
      const tel = f.tel.replace(/[^\d+]/g, '');
      if (!f.nom.trim()) return formError(form, 'Indiquez le nom.');
      if (tel.replace(/\D/g, '').length < 10) return formError(form, 'Le numéro doit contenir 10 chiffres.');
      const data = { prenom: f.prenom.trim(), nom: f.nom.trim(), tel, ville: f.ville.trim(), note: f.note.trim() };
      let cid = id;
      if (id) Object.assign(client(id), data);
      else {
        const v = readVeh(f, form); if (!v) return;
        cid = uid('c');
        S.clients.push({ id: cid, ...data });
        S.vehicules.push({ id: uid('v'), clientId: cid, ...v });
      }
      save();
      const after = pendingForm; pendingForm = null;
      if (after) { after(cid); toast('Client créé'); return; }
      closeSheet();
      toast(id ? 'Client modifié' : 'Client et véhicule créés');
      if (location.hash === `#/client/${cid}`) render(); else location.hash = `#/client/${cid}`;
      break;
    }
    case 'veh': {
      const v = readVeh(f, form); if (!v) return;
      if (id) Object.assign(veh(id), v);
      else S.vehicules.push({ id: uid('v'), clientId: form.dataset.client, ...v });
      save(); closeSheet(); toast(id ? 'Véhicule mis à jour' : 'Véhicule ajouté'); render(true);
      break;
    }
    case 'devis': {
      if (!f.clientId || !f.vehiculeId) return formError(form, 'Choisissez un client et un véhicule.');
      const data = { clientId: f.clientId, vehiculeId: f.vehiculeId, type: f.type, libelle: f.libelle.trim(), montant: Math.max(0, parseInt(f.montant, 10) || 0), statut: f.statut, note: f.note.trim() };
      let did = id;
      if (id) Object.assign(byId('devis', id), data);
      else { did = uid('d'); S.devis.push({ id: did, date: today(), ...data }); }
      save(); toast(id ? 'Devis modifié' : 'Devis créé');
      ui.devisF = 'tous';
      if (route().page !== 'devis') location.hash = '#/devis'; else render();
      showDevis(did);
      break;
    }
    case 'travail': {
      if (!f.clientId || !f.vehiculeId) return formError(form, 'Choisissez un client et un véhicule.');
      const data = { clientId: f.clientId, vehiculeId: f.vehiculeId, libelle: f.libelle.trim(), prevu: f.prevu, montant: Math.max(0, parseInt(f.montant, 10) || 0), statut: f.statut, note: f.note.trim() };
      if (id) {
        const t = byId('travaux', id);
        if (data.statut === 'prevenu' && t.statut !== 'prevenu') data.prevenuLe = today();
        Object.assign(t, data);
      } else S.travaux.push({ id: uid('t'), rdvId: '', prevenuLe: data.statut === 'prevenu' ? today() : null, ...data });
      save(); closeSheet(); toast(id ? 'Travail modifié' : 'Travail ajouté à l’atelier');
      if (route().page === 'travaux') render(true); else location.hash = '#/travaux';
      break;
    }
  }
});

document.addEventListener('change', (e) => {
  if (e.target.matches('select[name="clientId"]')) {
    const form = e.target.form, sel = form.querySelector('select[name="vehiculeId"]');
    sel.innerHTML = vehOptions(e.target.value);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { ui.q = e.target.value; renderClientList(); }
});

/* ================= Actions ================= */
function setTravailStatut(t, st) {
  const prev = { statut: t.statut, prevenuLe: t.prevenuLe };
  t.statut = st;
  t.prevenuLe = st === 'prevenu' ? today() : null;
  save();
  return () => { Object.assign(t, prev); save(); };
}
function avancer(id) {
  const t = byId('travaux', id); if (!t) return;
  const next = TRAVAIL_ST[t.statut].next; if (!next) return;
  const undo = setTravailStatut(t, next);
  const v = veh(t.vehiculeId);
  const wasOpen = sheet.open;
  render(true);
  if (wasOpen) showTravail(id);
  toast(`${v ? v.marque + ' ' + v.plaque : 'Travail'} → ${TRAVAIL_ST[next].l}`, undo);
}

let callCtx = null;
function afterCall(travailId) {
  // Laisse le temps à l'appel de partir, puis propose de noter que le client est prévenu.
  callCtx = travailId;
  setTimeout(() => {
    const t = byId('travaux', callCtx); if (!t || t.statut !== 'termine') return;
    const c = client(t.clientId);
    openSheet('Après l’appel', `
      <p style="margin:0;font-size:1.1rem">${esc(nomClient(c))} est-il prévenu que son véhicule est prêt ?</p>
      <button class="btn primary block" data-act="avancer-close" data-id="${t.id}">✓ Oui, client prévenu</button>
      <button class="btn block" data-act="close">Pas encore (pas de réponse)</button>
      <p class="demo-note">Démo : les numéros sont fictifs (tranche réservée), l’appel n’aboutira pas.</p>`);
  }, 700);
}

function menu() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  openSheet('Démonstration', `
    <p class="demo-note">Garage des Cimes est un garage <strong>fictif</strong>. Toutes les données (clients, plaques, numéros) sont inventées. Rien n’est envoyé sur internet : vos essais restent sur cet appareil.</p>
    <button class="btn block" data-act="tour">▶ Revoir la présentation</button>
    ${standalone ? '' : '<button class="btn block" data-act="install">📲 Installer sur l’écran d’accueil</button>'}
    <button class="btn danger block" data-act="reset-ask">↺ Réinitialiser la démo</button>
    <p class="demo-note">Aucun compte, aucune publicité, aucun traceur, aucun paiement.</p>`);
}

let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
function install() {
  if (installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; closeSheet(); }); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  openSheet('Installer l’appli', ios ? `
    <ol class="tour" style="margin:0;padding-left:22px;font-size:1.05rem;display:grid;gap:8px">
      <li>Ouvrez cette page dans <strong>Safari</strong>.</li>
      <li>Touchez le bouton <strong>Partager</strong> (carré avec une flèche vers le haut).</li>
      <li>Choisissez <strong>« Sur l’écran d’accueil »</strong>, puis <strong>Ajouter</strong>.</li></ol>` : `
    <ol class="tour" style="margin:0;padding-left:22px;font-size:1.05rem;display:grid;gap:8px">
      <li>Ouvrez cette page dans <strong>Chrome</strong>.</li>
      <li>Touchez le menu <strong>⋮</strong> en haut à droite.</li>
      <li>Choisissez <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.</li></ol>`
    + '<p class="demo-note">L’appli s’ouvre ensuite en plein écran, comme une application normale, même sans réseau.</p>');
}

/* ---------- Présentation rapide ---------- */
const TOUR = [
  { ic: '🏔️', t: 'Garage des Cimes — démo', p: 'Une appli simple pour le garage, sur le téléphone : la journée, le planning, les clients, les devis, les travaux et les rappels.', l: ['Déjà remplie avec des exemples fictifs.', 'Tout fonctionne : touchez, modifiez, essayez.'] },
  { ic: '☀️', t: 'Le matin : « Aujourd’hui »', p: 'En un coup d’œil : les rendez-vous du jour, les voitures en cours, celles à rendre et les clients à rappeler.', l: ['Plus besoin du cahier ou du tableau blanc.'] },
  { ic: '🔧', t: 'L’atelier en un geste', p: 'Chaque travail avance d’un bouton : À faire → En cours → Terminé → Client prévenu.', l: ['Voiture terminée ? Bouton « Appeler » : le téléphone compose le numéro du client.'] },
  { ic: '📄', t: 'Devis et rappels', p: 'Les devis sont suivis jusqu’à la réponse du client. Les échéances CT, vidange et pneus font revenir les clients au bon moment.', l: ['Devis accepté → travail créé à l’atelier en un bouton.'] },
  { ic: '👉', t: 'À vous d’essayer', p: 'Trois essais rapides :', l: null },
];
function showTour(i = 0) {
  const s = TOUR[i], last = i === TOUR.length - 1;
  const dots = TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
  openSheet(`Présentation · ${i + 1}/${TOUR.length}`, `
    <div class="tour"><div class="ill" aria-hidden="true">${s.ic}</div><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p>
      ${s.l ? `<ul>${s.l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
    ${last ? `<div class="stack">
        <button class="btn primary" data-act="try-travail">🔧 Faire avancer un travail</button>
        <button class="btn" data-act="try-rdv">📅 Ouvrir le rendez-vous de 9 h 30</button>
        <button class="btn" data-act="try-devis">📄 Créer un devis</button>
      </div><p class="demo-note">Pour repartir de zéro : menu ••• en haut à droite → Réinitialiser la démo.</p>` : ''}
    <div class="dots" aria-hidden="true">${dots}</div>
    <div class="row">${i > 0 ? `<button class="btn" data-act="tour-go" data-i="${i - 1}">‹ Retour</button>` : `<button class="btn" data-act="tour-end">Passer</button>`}
      ${last ? '<button class="btn primary" data-act="tour-end">Découvrir l’appli</button>' : `<button class="btn primary" data-act="tour-go" data-i="${i + 1}">Suivant ›</button>`}</div>`);
}
function endTour() { localStorage.setItem(TOUR_KEY, '1'); closeSheet(); }

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const { act, id } = el.dataset;
  const isLink = el.tagName === 'A' && el.getAttribute('href') && el.getAttribute('href').startsWith('tel:');
  if (!isLink) e.preventDefault();
  switch (act) {
    case 'go': closeSheet(); if (location.hash === el.dataset.to) render(); else location.hash = el.dataset.to; break;
    case 'close': closeSheet(); break;
    case 'scroll': { const t = document.getElementById(el.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'menu': menu(); break;
    case 'tour': showTour(0); break;
    case 'tour-go': showTour(Number(el.dataset.i)); break;
    case 'tour-end': endTour(); break;
    case 'install': install(); break;
    case 'reset-ask':
      openSheet('Réinitialiser la démo ?', `<p style="margin:0">Toutes les modifications faites sur ce téléphone seront effacées et les exemples d’origine remis en place.</p>
        <button class="btn danger block" data-act="reset">Oui, réinitialiser</button><button class="btn block" data-act="close">Annuler</button>`);
      break;
    case 'reset':
      localStorage.removeItem(KEY); localStorage.removeItem(TIPS_KEY);
      Object.assign(ui, { planMode: 'jour', planDay: null, weekOff: 0, travauxF: 'actifs', devisF: 'tous', rappelsF: 'tous', q: '' });
      load(); closeSheet(); toast('Démo réinitialisée');
      if (location.hash && location.hash !== '#/aujourdhui') location.hash = '#/aujourdhui'; else render();
      window.scrollTo(0, 0);
      break;
    case 'hide-tips': localStorage.setItem(TIPS_KEY, '1'); render(true); break;
    case 'try-travail': {
      endTour();
      const t = S.travaux.find((x) => x.statut === 'a_faire') || S.travaux.find((x) => x.statut === 'en_cours') || S.travaux.find((x) => x.statut === 'termine');
      ui.travauxF = 'actifs';
      if (t) ui.flash = t.id;
      if (location.hash === '#/travaux') render(); else location.hash = '#/travaux';
      toast('Touchez le gros bouton de la carte en surbrillance');
      break;
    }
    case 'try-rdv': {
      endTour();
      const r = rdvOn(today()).find((x) => x.heure === '09:30') || rdvOn(today())[0];
      if (location.hash !== '#/aujourdhui' && location.hash !== '') location.hash = '#/aujourdhui';
      if (r) setTimeout(() => showRdv(r.id), 50);
      break;
    }
    case 'try-devis': endTour(); if (location.hash !== '#/devis') location.hash = '#/devis'; setTimeout(() => openDevisForm({}), 50); break;

    case 'rdv': showRdv(id); break;
    case 'travail': showTravail(id); break;
    case 'devis': showDevis(id); break;
    case 'rappel': showRappel(id); break;

    case 'plan-mode': ui.planMode = el.dataset.mode; render(); break;
    case 'plan-day': ui.planDay = el.dataset.day; render(true); break;
    case 'week': ui.weekOff = el.dataset.d === '0' ? 0 : ui.weekOff + Number(el.dataset.d); render(true); break;
    case 'new-rdv-day': openRdvForm({ date: ui.planDay }); break;
    case 'travaux-f': ui.travauxF = el.dataset.f; render(true); break;
    case 'devis-f': ui.devisF = el.dataset.f; render(true); break;
    case 'rappels-f': ui.rappelsF = el.dataset.f; render(true); break;

    case 'edit-rdv': openRdvForm(byId('rdv', id)); break;
    case 'cancel-rdv':
      openSheet('Annuler ce rendez-vous ?', `<button class="btn danger block" data-act="cancel-rdv-ok" data-id="${id}">Oui, annuler le RDV</button><button class="btn block" data-act="rdv" data-id="${id}">Non, garder</button>`);
      break;
    case 'cancel-rdv-ok': {
      const r = byId('rdv', id); r.statut = 'annule'; save(); closeSheet(); render(true);
      toast('Rendez-vous annulé', () => { r.statut = 'prevu'; save(); });
      break;
    }
    case 'rdv-arrive': {
      const r = byId('rdv', id);
      r.statut = 'arrive';
      const t = { id: uid('t'), clientId: r.clientId, vehiculeId: r.vehiculeId, libelle: r.motif, statut: 'en_cours', prevu: r.date < today() ? today() : r.date, montant: 0, rdvId: r.id, note: r.note, prevenuLe: null };
      S.travaux.push(t); save(); render(true); showTravail(t.id);
      toast('Véhicule arrivé : travail en cours à l’atelier');
      break;
    }
    case 'avancer': avancer(id); break;
    case 'avancer-close': closeSheet(); avancer(id); break;
    case 'reculer': {
      const t = byId('travaux', id), i = TRAVAIL_ORDER.indexOf(t.statut);
      if (i > 0) { setTravailStatut(t, TRAVAIL_ORDER[i - 1]); render(true); showTravail(id); }
      break;
    }
    case 'edit-travail': openTravailForm(byId('travaux', id)); break;
    case 'del-travail': {
      const i = S.travaux.findIndex((x) => x.id === id), t = S.travaux[i];
      S.travaux.splice(i, 1); save(); closeSheet(); render(true);
      toast('Travail supprimé', () => { S.travaux.splice(i, 0, t); save(); });
      break;
    }
    case 'appel-travail': afterCall(id); break;
    case 'appel': break; // le lien tel: fait le travail

    case 'devis-st': {
      const dv = byId('devis', id), prev = dv.statut;
      dv.statut = el.dataset.st; save(); render(true); showDevis(id);
      if (prev !== dv.statut) toast(`Devis : ${DEVIS_ST[dv.statut].l}`);
      break;
    }
    case 'devis-travail': {
      const dv = byId('devis', id);
      const t = { id: uid('t'), clientId: dv.clientId, vehiculeId: dv.vehiculeId, libelle: dv.libelle || DEVIS_TYPES[dv.type].l, statut: 'a_faire', prevu: addDays(today(), 1), montant: dv.montant, rdvId: '', devisId: dv.id, note: dv.note, prevenuLe: null };
      S.travaux.push(t); save(); render(true); showTravail(t.id);
      toast('Travail créé à partir du devis');
      break;
    }
    case 'edit-devis': openDevisForm(byId('devis', id)); break;
    case 'del-devis': {
      const i = S.devis.findIndex((x) => x.id === id), dv = S.devis[i];
      S.devis.splice(i, 1); save(); closeSheet(); render(true);
      toast('Devis supprimé', () => { S.devis.splice(i, 0, dv); save(); });
      break;
    }
    case 'devis-type': {
      const form = el.closest('form'), k = el.dataset.type, T = DEVIS_TYPES[k];
      form.type.value = k;
      form.querySelectorAll('[data-act="devis-type"]').forEach((b) => b.setAttribute('aria-pressed', b === el));
      const known = Object.values(DEVIS_TYPES).map((x) => x.lib);
      if (!form.libelle.value || known.includes(form.libelle.value)) form.libelle.value = T.lib;
      const knownM = Object.values(DEVIS_TYPES).map((x) => String(x.m));
      if (!form.montant.value || knownM.includes(form.montant.value)) form.montant.value = T.m || '';
      if (k === 'autre') form.libelle.focus();
      break;
    }
    case 'fill': { const form = el.closest('form'); form[el.dataset.name].value = el.dataset.val; break; }
    case 'form-new-client': {
      const form = el.closest('form'), kind = form.dataset.form, draft = formData(form), fid = form.dataset.id;
      const reopen = { rdv: openRdvForm, devis: openDevisForm, travail: openTravailForm }[kind];
      openClientForm({}, (cid) => {
        const vid = vehsOf(cid)[0] && vehsOf(cid)[0].id;
        const base = fid ? { ...byId({ rdv: 'rdv', devis: 'devis', travail: 'travaux' }[kind], fid) } : {};
        const d2 = { ...base, ...draft, id: fid || undefined, clientId: cid, vehiculeId: vid };
        if (d2.montant !== undefined) d2.montant = d2.montant === '' ? '' : Number(d2.montant);
        reopen(d2);
      });
      break;
    }
    case 'edit-client': openClientForm(client(id)); break;
    case 'new-veh': openVehForm({}, id); break;
    case 'edit-veh': openVehForm(veh(id)); break;
    case 'del-veh': {
      const v = veh(id);
      const used = [...S.rdv, ...S.devis, ...S.travaux, ...S.rappels].some((o) => o.vehiculeId === id);
      if (used) { formError(el.closest('form'), 'Ce véhicule a des rendez-vous, devis, travaux ou rappels : il ne peut pas être supprimé.'); break; }
      S.vehicules = S.vehicules.filter((x) => x !== v); save(); closeSheet(); render(true); toast('Véhicule supprimé');
      break;
    }
    case 'new-devis-client': openDevisForm({ clientId: id, vehiculeId: vehsOf(id)[0] && vehsOf(id)[0].id }); break;
    case 'new-travail-client': openTravailForm({ clientId: id, vehiculeId: vehsOf(id)[0] && vehsOf(id)[0].id }); break;

    case 'rappel-rdv': {
      const p = byId('rappels', id), T = RAPPEL_T[p.type];
      openRdvForm({ clientId: p.clientId, vehiculeId: p.vehiculeId, motif: T.l, date: addDays(today(), 1), duree: p.type === 'ct' ? 45 : 60 });
      break;
    }
    case 'rappel-fait': {
      const p = byId('rappels', id), T = RAPPEL_T[p.type];
      p.fait = true; p.faitLe = today();
      const n = { id: uid('p'), clientId: p.clientId, vehiculeId: p.vehiculeId, type: T.nextType || p.type, echeance: T.next(p.echeance < today() ? today() : p.echeance), fait: false, faitLe: null };
      S.rappels.push(n); save(); closeSheet(); render(true);
      toast(`Prochain rappel créé : ${RAPPEL_T[n.type].court} le ${fmtDate(n.echeance)}`);
      break;
    }
  }
});

/* ================= Démarrage ================= */
load();
render();
if (!localStorage.getItem(TOUR_KEY)) showTour(0);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// Si l'appli reste ouverte la nuit, les dates suivent le jour suivant.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && S.base !== today()) { load(); render(true); }
});
})();
