// Prix officiels des carburants : « Prix des carburants en France – flux instantané (v2) ».
// Source : prix-carburants.gouv.fr (ministère de l'Économie), republié environ toutes les
// 10 minutes sur data.economie.gouv.fr sous Licence Ouverte (Etalab). Gratuit, sans compte.
//
// L'application n'interroge ce service QUE quand on appuie sur « Chercher » ou « Actualiser ».
// Seuls le code postal / la ville tapés, la position (si on choisit « Autour de moi »)
// ou les numéros des stations enregistrées sont envoyés. Aucun pleins, aucune donnée perso.

import { CARBURANTS, jourIso, aujourdhui } from './calculs.js';

const BASE = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records';
const CHAMPS = Object.entries(CARBURANTS).map(([k, c]) => [k, c.champ]);

/** Analyse la réponse JSON du service (fonction séparée pour les tests). */
export function analyser(json) {
  const res = Array.isArray(json && json.results) ? json.results : [];
  return res.map(o => {
    const prix = [];
    for (const [carburant, cle] of CHAMPS) {
      let p = parseFloat(String(o[cle + '_prix'] ?? '').replace(',', '.'));
      if (!Number.isFinite(p)) continue;
      if (p > 10) p /= 1000; // anciens formats en millièmes d'euro
      if (p <= 0) continue;
      prix.push({ carburant, prix: p, jour: jourIso(o[cle + '_maj']) ?? aujourdhui() });
    }
    const id = String(o.id ?? '').replace(/\.0$/, '');
    const g = o.geom || {};
    return {
      id, adresse: String(o.adresse || ''), ville: String(o.ville || ''), cp: String(o.cp || ''), prix,
      lat: typeof g.lat === 'number' ? g.lat : null, lon: typeof g.lon === 'number' ? g.lon : null
    };
  }).filter(s => s.id);
}

export function nomPropose(s) {
  return [s.adresse, s.ville].filter(Boolean).join(', ') || `Station ${s.id}`;
}

async function requete(where, limite) {
  const select = ['id', 'cp', 'adresse', 'ville', 'geom', ...CHAMPS.flatMap(([, c]) => [c + '_prix', c + '_maj'])].join(',');
  const url = `${BASE}?where=${encodeURIComponent(where)}&select=${encodeURIComponent(select)}&limit=${limite}`;
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(), 20000);
  let rep;
  try {
    rep = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
  } catch (e) {
    throw new Error(navigator.onLine === false ? 'Pas de connexion internet.' : 'Le service des prix ne répond pas. Réessayez dans un instant.');
  } finally { clearTimeout(minuterie); }
  if (!rep.ok) throw new Error(`Le service des prix a répondu ${rep.status}.`);
  return analyser(await rep.json());
}

/** Recherche par code postal (5 chiffres) ou nom de ville. */
export function chercher(saisie) {
  const s = saisie.trim();
  if (!s) return Promise.reject(new Error('Tapez un code postal ou une ville.'));
  const where = /^\d{5}$/.test(s) ? `cp="${s}"` : `search(ville, "${s.replace(/["\\]/g, '')}")`;
  return requete(where, 60);
}

/** Stations dans un rayon (km) autour d'une position. */
export function autour(lat, lon, rayonKm = 10) {
  const where = `within_distance(geom, geom'POINT(${lon.toFixed(5)} ${lat.toFixed(5)})', ${rayonKm}km)`;
  return requete(where, 80);
}

/** Relit les prix actuels de stations enregistrées (par leur numéro officiel). */
export function parIds(ids) {
  const propres = ids.map(i => String(i).replace(/\D/g, '')).filter(Boolean);
  if (!propres.length) return Promise.resolve([]);
  return requete(propres.map(i => `id=${i}`).join(' or '), Math.min(100, propres.length));
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371, r = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
