// Calculs de Mes Pleins : mêmes règles que l'application Android (Calculs.kt).
// Les dates sont des « jours » (nombre de jours depuis le 01/01/1970, comme
// LocalDate.toEpochDay() côté Android) pour que les sauvegardes soient identiques.

export const CARBURANTS = {
  SP95: { libelle: 'SP95', court: 'SP95', champ: 'sp95' },
  SP98: { libelle: 'SP98', court: 'SP98', champ: 'sp98' },
  E10: { libelle: 'SP95-E10', court: 'E10', champ: 'e10' },
  E85: { libelle: 'E85 (bioéthanol)', court: 'E85', champ: 'e85' },
  GAZOLE: { libelle: 'Gazole (diesel)', court: 'Diesel', champ: 'gazole' },
  GPL: { libelle: 'GPL', court: 'GPL', champ: 'gplc' }
};
export const TRAJETS = { VILLE: 'Ville', ROUTE: 'Route', AUTOROUTE: 'Autoroute', MONTAGNE: 'Montagne' };
export const CONDUITES = { ECO: 'Éco', NORMALE: 'Normale', SPORTIVE: 'Sportive' };

// ---------- Dates ----------
export function jourDe(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
export function aujourdhui() { const n = new Date(); return jourDe(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
export function dateDe(jour) { const t = new Date(jour * 86400000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
export function isoDe(jour) { const { y, m, d } = dateDe(jour); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
export function jourIso(s) {
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  return r ? jourDe(+r[1], +r[2], +r[3]) : null;
}
export function moisCle(jour) { const { y, m } = dateDe(jour); return y * 12 + (m - 1); } // nombre de mois continus
export function moisDeCle(k) { return { y: Math.floor(k / 12), m: (k % 12) + 1 }; }

// ---------- Pleins ----------
export function trajetsDe(p) {
  return (p.trajets || '').split(',').map(s => s.trim()).filter(s => s in TRAJETS);
}

/** Tri chronologique fiable : kilométrage, puis date, puis identifiant. */
export function trier(pleins) {
  return [...pleins].sort((a, b) => a.km - b.km || a.jour - b.jour || a.id - b.id);
}

function troncon(depart, arrivee, pleins) {
  const distance = arrivee.km - depart.km;
  const litres = pleins.reduce((s, p) => s + p.litres, 0);
  const cout = pleins.reduce((s, p) => s + p.montant, 0);
  const trajets = new Set(pleins.flatMap(trajetsDe));
  return {
    depart, arrivee, pleins, distance, litres, cout,
    conso: litres / distance * 100, jour: arrivee.jour, trajets,
    sportive: pleins.some(p => p.conduite === 'SPORTIVE'),
    charge: pleins.some(p => p.charge), remorque: pleins.some(p => p.remorque),
    contientPartiel: pleins.some(p => !p.complet)
  };
}

/** Portions entre deux pleins complets (les partiels intermédiaires comptent dans les litres). */
export function troncons(pleinsVoiture) {
  const tri = trier(pleinsVoiture);
  const res = [];
  let dernier = -1;
  for (let i = 0; i < tri.length; i++) {
    if (!tri[i].complet) continue;
    if (dernier >= 0 && tri[i].km - tri[dernier].km > 0.5) res.push(troncon(tri[dernier], tri[i], tri.slice(dernier + 1, i + 1)));
    dernier = i;
  }
  return res;
}

/** Moyenne pondérée par la distance (et non moyenne des moyennes). */
export function consoMoyenne(tr) {
  const d = tr.reduce((s, t) => s + t.distance, 0);
  return d > 0 ? tr.reduce((s, t) => s + t.litres, 0) / d * 100 : null;
}
export function consoRecente(tr, auj, jours = 91) { return consoMoyenne(tr.filter(t => t.jour > auj - jours)); }
export function coutAuKm(tr) {
  const d = tr.reduce((s, t) => s + t.distance, 0);
  return d > 0 ? tr.reduce((s, t) => s + t.cout, 0) / d : null;
}
export function courbeConso(tr) {
  const tri = [...tr].sort((a, b) => a.jour - b.jour);
  return tri.map(t => ({ jour: t.jour, valeur: t.conso, moyenne3Mois: consoMoyenne(tri.filter(x => x.jour <= t.jour && x.jour > t.jour - 91)) ?? t.conso }));
}
export function total(pleins) { return pleins.reduce((s, p) => s + p.montant, 0); }

export function depensesParMois(pleins) {
  const m = new Map();
  for (const p of pleins) { const k = moisCle(p.jour); m.set(k, (m.get(k) || 0) + p.montant); }
  return m;
}
export function depensesMoisContinus(pleins, dernierMois, nb) {
  const parMois = depensesParMois(pleins);
  const res = [];
  for (let k = nb - 1; k >= 0; k--) res.push({ mois: dernierMois - k, montant: parMois.get(dernierMois - k) || 0 });
  return res;
}
export function depensesParAn(pleins) {
  const m = new Map();
  for (const p of pleins) { const y = dateDe(p.jour).y; m.set(y, (m.get(y) || 0) + p.montant); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
}
export function moyenneMensuelle3Mois(pleins, auj) {
  const ce = moisCle(auj), pm = depensesParMois(pleins);
  return ((pm.get(ce - 1) || 0) + (pm.get(ce - 2) || 0) + (pm.get(ce - 3) || 0)) / 3;
}
export function depenseMois(pleins, auj) { const m = moisCle(auj); return total(pleins.filter(p => moisCle(p.jour) === m)); }

export function kmParJour(pleinsVoiture) {
  if (pleinsVoiture.length < 2) return null;
  const tri = trier(pleinsVoiture);
  const jours = tri[tri.length - 1].jour - tri[0].jour;
  if (jours < 7) return null;
  return Math.max(0, (tri[tri.length - 1].km - tri[0].km) / jours);
}

/** Ce qu'il reste dans le réservoir aujourd'hui (estimation). */
export function autonomie(voiture, pleinsVoiture, auj) {
  const tr = troncons(pleinsVoiture);
  const conso = consoRecente(tr, auj) ?? consoMoyenne(tr);
  if (conso == null || conso <= 0 || !(voiture.reservoirL > 0)) return null;
  const tri = trier(pleinsVoiture);
  let idx = -1;
  for (let i = tri.length - 1; i >= 0; i--) if (tri[i].complet) { idx = i; break; }
  if (idx < 0) return null;
  let niveau = voiture.reservoirL, kmPrec = tri[idx].km;
  for (const p of tri.slice(idx + 1)) {
    niveau = Math.max(0, niveau - (p.km - kmPrec) * conso / 100);
    niveau = Math.min(voiture.reservoirL, niveau + p.litres);
    kmPrec = p.km;
  }
  const dernier = tri[tri.length - 1];
  const rythme = kmParJour(pleinsVoiture) || 0;
  const viaReleve = voiture.releveKm > dernier.km && voiture.releveJour >= dernier.jour;
  const kmDepuis = viaReleve
    ? (voiture.releveKm - dernier.km) + rythme * Math.max(0, auj - voiture.releveJour)
    : rythme * Math.max(0, auj - dernier.jour);
  const restant = Math.max(0, niveau - kmDepuis * conso / 100);
  return { litresRestants: restant, kmRestants: restant / conso * 100, pourcentage: restant / voiture.reservoirL, kmDepuisPlein: kmDepuis, viaReleve, consoUtilisee: conso };
}

/** Hausse nette de la conso sur le dernier tronçon. Aucun diagnostic : seulement des pistes notées. */
export function alerteConso(tr, seuil = 0.15) {
  const tri = [...tr].sort((a, b) => a.arrivee.km - b.arrivee.km);
  if (tri.length < 4) return null;
  const dernier = tri[tri.length - 1];
  if (dernier.distance < 80) return null;
  const avant = tri.slice(0, -1).slice(-6);
  const habituelle = consoMoyenne(avant);
  if (habituelle == null) return null;
  const hausse = dernier.conso / habituelle - 1;
  if (hausse < seuil) return null;
  const avantDernier = tri[tri.length - 2];
  const refAvant = consoMoyenne(tri.slice(0, -2).slice(-6));
  const deuxDeSuite = refAvant != null && avantDernier.conso / refAvant - 1 >= seuil;
  const part = f => avant.filter(f).length / avant.length;
  const pistes = [];
  if (dernier.trajets.has('MONTAGNE') && part(t => t.trajets.has('MONTAGNE')) < 0.5) pistes.push('trajets en montagne');
  if (dernier.trajets.has('VILLE') && part(t => t.trajets.has('VILLE')) < 0.5) pistes.push("plus de ville que d'habitude");
  if (dernier.sportive && part(t => t.sportive) < 0.5) pistes.push('conduite sportive');
  if (dernier.charge && part(t => t.charge) < 0.5) pistes.push('voiture chargée');
  if (dernier.remorque && part(t => t.remorque) < 0.5) pistes.push('remorque');
  if (dernier.contientPartiel) pistes.push('plein partiel dans le calcul (moins précis)');
  return { derniere: dernier.conso, habituelle, hausse, deuxDeSuite, pistes };
}

export function statsParTrajet(tr) {
  return Object.keys(TRAJETS).map(type => {
    const l = tr.filter(t => t.trajets.has(type));
    const c = consoMoyenne(l);
    return c == null ? null : { type, conso: c, distance: l.reduce((s, t) => s + t.distance, 0), nb: l.length };
  }).filter(Boolean);
}

export function classement(voitures, pleins) {
  return voitures.map(v => {
    const pv = pleins.filter(p => p.voitureId === v.id);
    const tr = troncons(pv);
    return { voiture: v, coutKm: coutAuKm(tr), conso: consoMoyenne(tr), total: total(pv), distance: tr.reduce((s, t) => s + t.distance, 0) };
  }).sort((a, b) => (a.coutKm == null) - (b.coutKm == null) || (a.coutKm ?? 0) - (b.coutKm ?? 0));
}

/** Volume typique d'un plein complet (moyenne des 10 derniers), sinon le réservoir. */
export function litresPleinType(voiture, pleinsVoiture) {
  const complets = pleinsVoiture.filter(p => p.complet).slice(-10);
  return complets.length >= 2 ? complets.reduce((s, p) => s + p.litres, 0) / complets.length : voiture.reservoirL;
}

/** Compare les stations avec leur dernier prix connu, détour compris. */
export function comparerStations(stations, prix, carburant, litresPlein, consoL100, auj, ageMax = 60) {
  const conso = consoL100 || 0;
  const offres = stations.map(s => {
    let dernier = null;
    for (const x of prix) if (x.stationId === s.id && x.carburant === carburant && (!dernier || x.jour > dernier.jour || (x.jour === dernier.jour && x.id > dernier.id))) dernier = x;
    if (!dernier) return null;
    const age = auj - dernier.jour;
    if (age > ageMax) return null;
    const coutPlein = litresPlein * dernier.prix;
    const coutDetour = (s.detourKm || 0) * conso / 100 * dernier.prix;
    return { station: s, prix: dernier, ageJours: age, coutPlein, coutDetour, coutTotal: coutPlein + coutDetour };
  }).filter(Boolean).sort((a, b) => a.coutTotal - b.coutTotal);
  return { offres, litresPlein, economie: offres.length < 2 ? 0 : offres[offres.length - 1].coutTotal - offres[0].coutTotal };
}

export function trajet(distance, allerRetour, consoL100, prixLitre, peages, personnes) {
  const d = allerRetour ? distance * 2 : distance;
  const litres = d * consoL100 / 100;
  const carbu = litres * prixLitre;
  const tot = carbu + peages;
  return { distanceTotale: d, litres, coutCarburant: carbu, coutTotal: tot, parPersonne: tot / Math.max(1, personnes) };
}

// ---------- Formats français ----------
const nfCache = {};
export function nombre(v, dec = 1) {
  const f = nfCache[dec] || (nfCache[dec] = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  return f.format(v).replace(/[  ]/g, ' ');
}
export const euros = v => nombre(v, 2) + ' €';
export const eurosRond = v => nombre(v, 0) + ' €';
export const prixLitre = v => nombre(v, 3) + ' €/L';
export const conso = v => v == null ? '—' : nombre(v, 1) + ' L/100';
export const km = v => nombre(v, 0) + ' km';
export const litres = v => nombre(v, 2) + ' L';
export const centimesKm = v => v == null ? '—' : nombre(v * 100, 1) + ' c€/km';
export const pourcent = v => nombre(v * 100, 0) + ' %';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export function date(jour) { const { y, m, d } = dateDe(jour); return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`; }
export function dateLongue(jour) {
  const { y, m, d } = dateDe(jour);
  const j = JOURS[new Date(jour * 86400000).getUTCDay()];
  return `${j[0].toUpperCase()}${j.slice(1)} ${d === 1 ? '1er' : d} ${MOIS[m - 1]} ${y}`;
}
export function moisNom(cle) { const { y, m } = moisDeCle(cle); return `${MOIS[m - 1][0].toUpperCase()}${MOIS[m - 1].slice(1)} ${y}`; }
export function moisCourt(cle) { return MOIS_COURTS[moisDeCle(cle).m - 1]; }
export function ilYA(jours) {
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return 'hier';
  if (jours < 30) return `il y a ${jours} jours`;
  if (jours < 60) return 'il y a 1 mois';
  return `il y a ${Math.floor(jours / 30)} mois`;
}
/** Lit un nombre tapé à la française (virgule ou point, espaces). */
export function lire(s) {
  if (s == null) return null;
  const t = String(s).replace(/[\s  ]/g, '').replace(',', '.');
  if (t === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null;
  const v = parseFloat(t);
  return Number.isFinite(v) ? v : null;
}
export function normaliser(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}+/gu, ''); }
export function texteRecherche(p) {
  const { y, m } = dateDe(p.jour);
  const c = CARBURANTS[p.carburant] || {};
  return normaliser([p.stationNom, p.note, moisNom(moisCle(p.jour)), date(p.jour), `${String(m).padStart(2, '0')}/${y}`, `${y}-${String(m).padStart(2, '0')}`, c.libelle, c.court].join(' '));
}
export function correspond(p, requete) {
  const mots = normaliser(requete).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const t = texteRecherche(p);
  return mots.every(w => t.includes(w));
}
