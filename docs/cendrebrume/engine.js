// Cendrebrume — moteur de jeu. Fonctions pures : (état, entrées des joueurs) → nouvel état.
// Un seul téléphone (l'hôte, élu automatiquement) fait tourner le moteur ; tous les autres affichent.
import {
  HEROS, HEROS_DEPART, OBJETS, LIEUX, ROUTES, SCENES, ENNEMIS, ADAPTATIONS, QUETES, RUMEURS, RUMEURS_CH,
  COMPLICATIONS, FINS, MARCHAND, lieuMarchand, NUIT_LONGUE, MALEDICTION_MAX, CHAPITRES
} from './story.js';

export const VERSION_ETAT = 1;
const SUD = ['port', 'phare', 'moulin'];
const SEUILS_NIVEAU = [0, 4, 9, 15, 22];
export const DELAI_FORCER = 25000;

// ---------------------------------------------------------------- Hasard reproductible
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function makeRng(seed, salt) {
  let a = hash(seed + ':' + salt);
  const next = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), d20: () => 1 + Math.floor(next() * 20), pick: arr => arr[Math.floor(next() * arr.length)] };
}
const clone = o => JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------- Lecture
export const vivants = st => Object.values(st.heros).filter(h => h.statut !== 'mort');
export const debout = st => Object.values(st.heros).filter(h => h.statut === 'ok');
export const heroDe = (st, uid) => Object.values(st.heros).find(h => h.uid === uid && h.statut !== 'mort') || null;
export const uidDe = (st, hid) => st.heros[hid]?.uid || null;
export function voisins(lieu) {
  return ROUTES.filter(r => r[0] === lieu || r[1] === lieu).map(r => ({ lieu: r[0] === lieu ? r[1] : r[0], jours: r[2] }));
}
export function attr(h, a) {
  let v = (h.attrs[a] || 0);
  for (const [id, n] of Object.entries(h.malediction || {})) { if (n >= 2 && a === 'cha') v -= 1; if (n >= 4 && a === 'esp') v -= 1; }
  return v;
}
export function defense(st, h) {
  let d = 10 + attr(h, 'agi') + (HEROS[h.id].armure || 0);
  if (h.sac.includes('amulette')) d += 1;
  if (st.flags.benediction) d += 1;
  return d;
}
export const pvMax = h => Math.max(4, h.pvBase - 2 * (h.blessures?.length || 0));
export function rumeurConnue(st, rid) { return vivants(st).some(h => (h.rumeurs || []).includes(rid)); }
export function auteurRumeur(st, rid) { return vivants(st).find(h => (h.rumeurs || []).includes(rid)) || null; }
export function possede(st, item) { return vivants(st).find(h => h.sac.includes(item)) || null; }
export function niveauPour(xp) { let n = 1; SEUILS_NIVEAU.forEach((s, i) => { if (xp >= s) n = i + 1; }); return n; }
export function prochainSeuil(xp) { return SEUILS_NIVEAU.find(s => s > xp) ?? null; }
export function chosesVisibles(st, sc) {
  const list = typeof sc.choix === 'function' ? sc.choix(st) : (sc.choix || []);
  return list.filter(o => (!o.si || o.si(st)) && (!o.rumeur || rumeurConnue(st, o.rumeur)));
}
export function secretsActifs(st, sc) {
  const out = {};
  for (const [hid, sec] of Object.entries(sc.secret || {})) {
    const h = st.heros[hid];
    if (!h || h.statut === 'mort' || !h.uid) continue;
    if (sec.si && !sec.si(st)) continue;
    out[hid] = sec;
  }
  return out;
}
export function prixMarchand(st, item) { return Math.round(OBJETS[item].prix * (LIEUX[st.lieu]?.prix || 1)); }
export function stockMarchand(st) {
  const s = [...MARCHAND.base];
  const u = MARCHAND.uniques[st.lieu];
  if (u && !st.uniquesVendus.includes(u)) s.push(u);
  if (rumeurConnue(st, 'r_lucerne') && !st.uniquesVendus.includes(MARCHAND.secret) && !s.includes(MARCHAND.secret)) s.push(MARCHAND.secret);
  return s;
}
export function options_voyage(st) {
  const opts = voisins(st.lieu).map(v => ({ id: v.lieu, jours: v.jours }));
  if (st.lieu === 'pont' && rumeurConnue(st, 'r_cretes') && !st.flags.cretes_prises) opts.push({ id: 'col', jours: 3, cretes: true, annonce: 1 });
  return opts;
}

// ---------------------------------------------------------------- Création
export function nouvellePartie(seed) {
  return {
    v: VERSION_ETAT, seed, step: 0, rev: 0, evc: 0,
    phase: 'lobby', chapitre: 1, jour: 1, lieu: 'port',
    decouverts: ['port', 'phare', 'moulin'], visites: [],
    flags: {}, factions: { veilleurs: 0, guilde: 0, tourbieres: 0 },
    heros: {}, morts: [], quetes: {}, sceneId: null, attente: null,
    file: [], prochaine: null, combat: null, ev: [], chronique: [], rumeursPubliques: [],
    uniquesVendus: [], traites: [], dernierJeteur: null, fin: null, ombres: [], vu: {}
  };
}
function creerHeros(id, uid, niveau = 1) {
  const d = HEROS[id];
  const h = {
    id, uid, nom: d.nom, statut: 'ok', attrs: { ...d.attrs }, pvBase: d.pv, pv: d.pv, xp: SEUILS_NIVEAU[niveau - 1] || 0,
    niveau, ups: 0, or: 10, sac: [], malediction: {}, blessures: [], cicatrices: [], talent: false, secret: null,
    rumeurs: [], journal: [], saisons: 0, arrivee: null, tues: 0
  };
  return h;
}
// joueurs : [{uid, nom, hid}]
export function demarrer(st0, joueurs, now = 0) {
  const st = clone(st0);
  st.phase = 'jeu';
  for (const j of joueurs) {
    if (!j.hid || !HEROS[j.hid] || st.heros[j.hid]) continue;
    st.heros[j.hid] = creerHeros(j.hid, j.uid);
    st.heros[j.hid].joueur = j.nom;
  }
  st.chronique.push({ jour: 1, t: 'La compagnie se réunit au Hareng pendu, à Port-Salant.' });
  ev(st, { k: 'chapitre', chap: 1 }, now);
  entrerScene(st, 'intro', now);
  st.rev += 1;
  return st;
}

// ---------------------------------------------------------------- Événements (animés sur tous les téléphones)
function ev(st, e, now) {
  st.evc += 1;
  st.ev.push({ id: st.evc, t: now || 0, ...e });
  if (st.ev.length > 40) st.ev.splice(0, st.ev.length - 40);
}
function chron(st, t) { st.chronique.push({ jour: st.jour, t }); if (st.chronique.length > 200) st.chronique.shift(); }

// ---------------------------------------------------------------- Effets de scène (API « E » utilisée par story.js)
function makeE(st, rng, now) {
  const cibles = q => {
    if (q === 'tous') return vivants(st);
    if (q === 'jeteur') return st.heros[st.dernierJeteur] && st.heros[st.dernierJeteur].statut !== 'mort' ? [st.heros[st.dernierJeteur]] : vivants(st).slice(0, 1);
    if (q === 'tous_hasard') { const v = vivants(st); return v.length ? [rng.pick(v)] : []; }
    if (typeof q === 'string' && q.startsWith('meilleur:')) { const a = q.split(':')[1]; return vivants(st).slice().sort((x, y) => attr(y, a) - attr(x, a))[0] ? [vivants(st).slice().sort((x, y) => attr(y, a) - attr(x, a))[0]] : []; }
    if (st.heros[q]) return [st.heros[q]];
    return vivants(st).slice(0, 1);
  };
  const E = {
    rep(f, n) { st.factions[f] = Math.max(-4, Math.min(4, (st.factions[f] || 0) + n)); ev(st, { k: 'faction', f, n, val: st.factions[f] }, now); },
    flag(k, v = true) { st.flags[k] = v; },
    or(n, mode) {
      const v = vivants(st); if (!v.length) return;
      if (mode === 'chacun') v.forEach(h => { h.or = Math.max(0, h.or + n); });
      else { const part = Math.trunc(n / v.length); v.forEach(h => { h.or = Math.max(0, h.or + part); }); }
      ev(st, { k: 'or', n: mode === 'chacun' ? n : Math.trunc(n / v.length) }, now);
    },
    donne(item, qui) {
      const h = cibles(qui || 'meilleur:cha')[0] || vivants(st)[0]; if (!h) return;
      h.sac.push(item); if (OBJETS[item].type === 'maudit') h.malediction[item] = h.malediction[item] || 0;
      ev(st, { k: 'objet', item, hid: h.id }, now);
    },
    degats(n, qui) { cibles(qui).forEach(h => { h.pv = Math.max(1, h.pv - n); }); ev(st, { k: 'degats', n, cibles: cibles(qui).map(h => h.id) }, now); },
    soin(n, qui) { cibles(qui).forEach(h => { h.pv = Math.min(pvMax(h), h.pv + n); }); },
    xp(n) { vivants(st).forEach(h => gagnerXp(st, h, n)); ev(st, { k: 'xp', n }, now); },
    log(t, prive) { if (prive) { const h = st.heros[st._secretHid] || null; if (h) h.journal.push({ jour: st.jour, t }); } else chron(st, t); },
    publie(t) { chron(st, t); ev(st, { k: 'aveu', t, hid: st._secretHid }, now); },
    quete(id, etat) {
      if (!st.quetes[id]) st.quetes[id] = { etat: 'ouverte', debut: st.jour };
      if (etat && st.quetes[id].etat === 'ouverte') { st.quetes[id].etat = etat; ev(st, { k: 'quete', id, etat }, now); chron(st, `${QUETES[id].titre} : ${etat === 'reussie' ? 'réussie' : 'échouée'}.`); }
      else if (!etat) ev(st, { k: 'quete', id, etat: 'ouverte' }, now);
    },
    jour(n) { st.jour += n; ev(st, { k: 'jour', jour: st.jour }, now); },
    decouvre(l) { if (!st.decouverts.includes(l)) { st.decouverts.push(l); ev(st, { k: 'decouverte', lieu: l }, now); } },
    blessure(qui, label) { cibles(qui).forEach(h => { h.blessures.push(label); h.pv = Math.min(h.pv, pvMax(h)); ev(st, { k: 'blessure', hid: h.id, label }, now); }); },
    revele(hid) { revelerTalent(st, hid, now); },
    secretResolu(hid, how) { if (st.heros[hid]) st.heros[hid].secret = how; },
    possede(item) { return !!possede(st, item); }
  };
  return E;
}
function gagnerXp(st, h, n) {
  const avant = niveauPour(h.xp); h.xp += n; const apres = niveauPour(h.xp);
  if (apres > avant) { h.ups += apres - avant; h.niveau = apres; }
}
function revelerTalent(st, hid, now) {
  const h = st.heros[hid];
  if (!h || h.statut === 'mort' || h.talent) return false;
  h.talent = true;
  ev(st, { k: 'talent', hid }, now);
  chron(st, `${h.nom} révèle un talent caché : ${HEROS[hid].talent.nom}.`);
  return true;
}

// ---------------------------------------------------------------- Navigation entre scènes
function aller(st, id, now) { st.prochaine = id; continuer(st, now); }
function continuer(st, now) {
  if (st.file.length) { poserAttente(st, st.file.shift(), now); return; }
  const id = st.prochaine; st.prochaine = null;
  entrerScene(st, id || 'route', now);
}
function poserAttente(st, a, now) {
  st.step += 1;
  st.attente = { ...a, depuis: now || 0 };
  if (a.type === 'veillee') appliquerRepos(st, now);
  if (a.type === 'chapitre') { st.chapitre = a.chap; ev(st, { k: 'chapitre', chap: a.chap }, now); chron(st, `${CHAPITRES[a.chap].sous} — ${CHAPITRES[a.chap].titre}.`); }
}
function entrerScene(st, id, now) {
  const sc = SCENES[id];
  if (!sc) throw new Error('Scène inconnue : ' + id);
  st.sceneId = id;
  if (sc.lieu) st.lieu = sc.lieu;
  const rng = makeRng(st.seed, 'scene:' + st.step + ':' + id);
  if (sc.fx) sc.fx(st, makeE(st, rng, now));
  if (sc.fin) { terminer(st, sc.fin, now); return; }
  const secrets = secretsActifs(st, sc);
  if (sc.combat) { poserAttente(st, { type: 'lecture', ensuite: 'combat' }, now); return; }
  if (sc.voyage) { poserAttente(st, { type: 'voyage', options: options_voyage(st) }, now); return; }
  const choix = chosesVisibles(st, sc);
  if (choix.length) { poserAttente(st, { type: 'choix', options: choix.map(o => o.id), secrets: Object.keys(secrets) }, now); return; }
  const suite = typeof sc.suite === 'function' ? sc.suite(st) : sc.suite;
  poserAttente(st, { type: 'lecture', suite: suite || 'route', secrets: Object.keys(secrets) }, now);
}

// ---------------------------------------------------------------- Boucle principale
// players : { uid: { inputs: {...}, nom } } ; actifs : Set des uid présents ; now : horodatage.
export function avancer(st0, players, actifs, now = 0) {
  const st = clone(st0);
  const changed = traiterUsages(st, players, actifs, now);
  if (st.phase !== 'jeu' || !st.attente) return changed ? finalise(st) : null;
  const key = 's' + st.step;
  const inp = uid => (players[uid]?.inputs || {})[key] || {};
  const force = Object.keys(players).some(uid => inp(uid).forcer) && (now - (st.attente.depuis || 0) >= DELAI_FORCER - 2000);
  const present = uid => actifs.has(uid);
  const ctrl = vivants(st).filter(h => h.uid && present(h.uid));
  const rng = makeRng(st.seed, 'step:' + st.step);
  const a = st.attente;
  const tous = (pred, list) => list.every(pred) || force;
  let ok = false;

  switch (a.type) {
    case 'lecture': {
      const qui = [...new Set([...ctrl.map(h => h.uid), ...st.ombres.filter(present)])];
      const secretsOk = (a.secrets || []).every(hid => !present(uidDe(st, hid)) || inp(uidDe(st, hid)).secret);
      if (!tous(uid => inp(uid).pret, qui) || (!secretsOk && !force)) break;
      appliquerSecrets(st, a.secrets || [], inp, rng, now);
      if (a.ensuite === 'combat') demarrerCombat(st, SCENES[st.sceneId].combat, rng, now);
      else if (a.chapSuite) continuer(st, now);
      else aller(st, a.suite, now);
      ok = true; break;
    }
    case 'chapitre': case 'repos_fin': {
      const qui = ctrl.map(h => h.uid);
      if (!tous(uid => inp(uid).pret, qui)) break;
      continuer(st, now); ok = true; break;
    }
    case 'choix': case 'voyage': {
      const votants = [...new Set([...ctrl.map(h => h.uid), ...st.ombres.filter(present)])];
      const secretsOk = (a.secrets || []).every(hid => !present(uidDe(st, hid)) || inp(uidDe(st, hid)).secret);
      if (!tous(uid => inp(uid).choix, votants) || (!secretsOk && !force)) break;
      const valides = a.type === 'voyage' ? a.options.map(o => o.id + (o.cretes ? ':cretes' : '')) : a.options;
      const votes = {};
      for (const uid of votants) { const c = inp(uid).choix; if (c && valides.includes(c)) votes[uid] = c; }
      const compte = {};
      Object.values(votes).forEach(c => { compte[c] = (compte[c] || 0) + 1; });
      let max = Math.max(0, ...Object.values(compte));
      let gagnants = Object.keys(compte).filter(c => compte[c] === max);
      if (!gagnants.length) gagnants = valides.slice();
      const elu = gagnants.length > 1 ? rng.pick(gagnants) : gagnants[0];
      const unanime = Object.keys(compte).length <= 1;
      ev(st, { k: 'vote', votes, elu, unanime, egalite: gagnants.length > 1, type: a.type }, now);
      appliquerSecrets(st, a.secrets || [], inp, rng, now);
      if (a.type === 'voyage') voyager(st, elu, rng, now);
      else resoudreChoix(st, elu, rng, now);
      ok = true; break;
    }
    case 'jet': {
      const lanceurs = a.qui === 'tous' ? vivants(st).filter(h => h.statut !== 'mort') : [st.heros[a.hid]].filter(Boolean);
      const attendus = lanceurs.filter(h => h.uid && present(h.uid));
      if (!tous(h => Number.isInteger(inp(h.uid).jet), attendus)) break;
      const des = {};
      lanceurs.forEach(h => { const v = h.uid && present(h.uid) ? inp(h.uid).jet : null; des[h.id] = Number.isInteger(v) && v >= 1 && v <= 20 ? v : rng.d20(); });
      resoudreJet(st, a, des, rng, now);
      ok = true; break;
    }
    case 'relance': {
      const u = uidDe(st, a.porteur);
      if (!(inp(u).relance || !present(u) || force)) break;
      if (inp(u).relance === 'oui') {
        maudire(st, st.heros[a.porteur], 'oeil_oracle', now);
        poserAttente(st, { ...a.jet, relance: true }, now);
      } else {
        aller(st, a.sinon, now);
      }
      ok = true; break;
    }
    case 'combat': {
      const qui = debout(st).filter(h => h.uid && present(h.uid));
      if (!tous(h => inp(h.uid).action, qui)) break;
      const actions = {};
      debout(st).forEach(h => { actions[h.id] = (h.uid && present(h.uid) && inp(h.uid).action) || { a: 'defense', cible: h.id }; });
      tourDeCombat(st, actions, rng, now);
      ok = true; break;
    }
    case 'veillee': case 'rumeurs': case 'progression': {
      const concernes = a.type === 'progression' ? vivants(st).filter(h => h.ups > 0) : vivants(st);
      const qui = concernes.filter(h => h.uid && present(h.uid));
      const champ = a.type === 'veillee' ? 'pret' : a.type === 'rumeurs' ? 'rumeur' : 'up';
      if (!tous(h => inp(h.uid)[champ], qui)) break;
      if (a.type === 'progression') concernes.forEach(h => { const c = (h.uid && present(h.uid) && inp(h.uid).up) || []; appliquerUps(st, h, Array.isArray(c) ? c : [c], rng, now); });
      if (a.type === 'rumeurs') concernes.forEach(h => {
        const c = h.uid && inp(h.uid).rumeur;
        const rid = h.rumeurs[h.rumeurs.length - 1];
        if (c === 'partager' && rid && !st.rumeursPubliques.some(r => r.id === rid)) { st.rumeursPubliques.push({ id: rid, hid: h.id }); ev(st, { k: 'rumeur', id: rid, hid: h.id }, now); }
      });
      continuer(st, now); ok = true; break;
    }
    case 'marchand': {
      const qui = vivants(st).filter(h => h.uid && present(h.uid));
      if (!tous(h => inp(h.uid).achats, qui)) break;
      qui.forEach(h => acheter(st, h, inp(h.uid).achats || [], now));
      continuer(st, now); ok = true; break;
    }
    case 'releve': {
      const u = a.uid;
      const dispo = relevesDispo(st);
      const c = inp(u).releve;
      if (!(c && dispo.includes(c)) && present(u) && !force) break;
      const hid = c && dispo.includes(c) ? c : dispo.length ? rng.pick(dispo) : null;
      if (hid) {
        const niv = Math.max(1, Math.round(vivants(st).reduce((s, h) => s + h.niveau, 0) / Math.max(1, vivants(st).length)));
        const h = creerHeros(hid, u, niv); h.joueur = players[u]?.nom || ''; h.arrivee = { jour: st.jour, lieu: st.lieu, remplace: a.ancien };
        st.heros[hid] = h;
        ev(st, { k: 'arrivee', hid, remplace: a.ancien }, now);
        chron(st, `${h.nom} rejoint la compagnie, à ${LIEUX[st.lieu]?.nom || 'la route'}.`);
      } else if (!st.ombres.includes(u)) st.ombres.push(u);
      continuer(st, now); ok = true; break;
    }
  }
  if (!ok && !changed) return null;
  return finalise(st);
}
function finalise(st) { st.rev += 1; delete st._secretHid; return st; }

export function relevesDispo(st) {
  return Object.keys(HEROS).filter(id => !st.heros[id]);
}

function appliquerSecrets(st, hids, inp, rng, now) {
  const sc = SCENES[st.sceneId];
  for (const hid of hids) {
    const sec = sc.secret?.[hid]; const h = st.heros[hid];
    if (!sec || !h) continue;
    const c = inp(h.uid).secret;
    const opt = sec.options.find(o => o.id === c);
    if (!opt) continue;
    st._secretHid = hid;
    if (opt.fx) opt.fx(st, makeE(st, rng, now));
    h.journal.push({ jour: st.jour, t: `Choix secret : ${opt.t}` });
    delete st._secretHid;
  }
}

function resoudreChoix(st, id, rng, now) {
  const sc = SCENES[st.sceneId];
  const opt = chosesVisibles(st, sc).find(o => o.id === id);
  if (!opt) { aller(st, 'route', now); return; }
  if (opt.rumeur) {
    const h = auteurRumeur(st, opt.rumeur);
    ev(st, { k: 'rumeur_jouee', id: opt.rumeur, vraie: RUMEURS[opt.rumeur].vraie, hid: h?.id }, now);
  }
  if (opt.fx) opt.fx(st, makeE(st, rng, now));
  if (opt.jet) {
    const j = opt.jet;
    const champion = vivants(st).filter(h => h.statut !== 'mort').sort((x, y) => attr(y, j.attr) - attr(x, j.attr) || rng.next() - 0.5)[0];
    poserAttente(st, { type: 'jet', mode: 'scene', qui: j.qui, hid: champion?.id, attr: j.attr, dd: j.dd, ok: opt.ok, ko: opt.ko, fumble: opt.fumble, talent: opt.talent, label: opt.t }, now);
    return;
  }
  aller(st, opt.go || 'route', now);
}

function resoudreJet(st, a, des, rng, now) {
  if (a.mode === 'mort') { jetMort(st, a, des[a.hid], now); return; }
  const E = makeE(st, rng, now);
  const res = {};
  for (const [hid, d] of Object.entries(des)) {
    const h = st.heros[hid];
    const total = d + attr(h, a.attr);
    res[hid] = { d, total, r: d === 20 ? 'crit' : d === 1 ? 'fumble' : total >= a.dd ? 'ok' : 'ko' };
  }
  let issue;
  if (a.qui === 'tous') {
    const n = Object.values(res).filter(r => r.r === 'ok' || r.r === 'crit').length;
    const fumbles = Object.values(res).filter(r => r.r === 'fumble').length;
    issue = n * 2 >= Object.keys(res).length ? 'ok' : fumbles ? 'fumble' : 'ko';
    st.dernierJeteur = Object.keys(res).find(h => res[h].r === 'fumble') || Object.keys(res)[0];
  } else {
    issue = res[a.hid].r === 'crit' ? 'ok' : res[a.hid].r;
    st.dernierJeteur = a.hid;
  }
  const evj = { k: 'jet', hid: a.hid, qui: a.qui, attr: a.attr, dd: a.dd, res, issue, label: a.label };
  // Talent caché de Maëlis : elle transforme un échec en réussite au moment clé.
  if (issue === 'ko' && a.talent && st.heros[a.talent] && st.heros[a.talent].statut !== 'mort' && !st.heros[a.talent].talent) {
    ev(st, evj, now);
    revelerTalent(st, a.talent, now);
    aller(st, a.ok, now); return;
  }
  ev(st, evj, now);
  if (issue === 'ok') { if (Object.values(res).some(r => r.r === 'crit')) E.xp(1); aller(st, a.ok, now); return; }
  if (issue === 'ko' && !a.relance) {
    const porteur = possede(st, 'oeil_oracle');
    if (porteur && porteur.uid) { poserAttente(st, { type: 'relance', porteur: porteur.id, jet: { type: 'jet', mode: 'scene', qui: a.qui, hid: a.hid, attr: a.attr, dd: a.dd, ok: a.ok, ko: a.ko, fumble: a.fumble, label: a.label }, sinon: a.ko }, now); return; }
  }
  if (issue === 'fumble') {
    if (a.fumble) { aller(st, a.fumble, now); return; }
    const c = rng.pick(COMPLICATIONS); const h = st.heros[st.dernierJeteur];
    if (c.fx === 'perteObjet' && h.sac.some(i => OBJETS[i].type === 'conso')) { const i = h.sac.findIndex(x => OBJETS[x].type === 'conso'); h.sac.splice(i, 1); }
    else if (c.fx === 'blessure') h.blessures.push(c.blessure);
    else h.pv = Math.max(1, h.pv - 2);
    ev(st, { k: 'complication', hid: h.id, t: c.texte }, now);
    chron(st, `${h.nom} : ${c.texte}`);
  }
  aller(st, a.ko, now);
}

function jetMort(st, a, d, now) {
  const h = st.heros[a.hid];
  const fiole = possede(st, 'fiole_aube');
  let survit = d >= (a.dd || 8);
  let parFiole = false;
  if (!survit && fiole) { survit = true; parFiole = true; fiole.sac.splice(fiole.sac.indexOf('fiole_aube'), 1); }
  if (survit) {
    h.statut = 'ok'; h.pv = d === 20 || parFiole ? 5 : 1;
    if (!parFiole && d !== 20) h.blessures.push('Blessure grave');
    ev(st, { k: 'jet', hid: h.id, mode: 'mort', dd: 10, res: { [h.id]: { d, total: d, r: d === 20 ? 'crit' : survit ? 'ok' : 'ko' } }, issue: 'ok', fiole: parFiole }, now);
    chron(st, parFiole ? `${h.nom} est arraché(e) à la mort par la Fiole d'aube.` : `${h.nom} survit de justesse.`);
  } else {
    ev(st, { k: 'jet', hid: h.id, mode: 'mort', dd: 10, res: { [h.id]: { d, total: d, r: d === 1 ? 'fumble' : 'ko' } }, issue: 'ko' }, now);
    mourir(st, h, a.cause || 'Tombé(e) au combat', now);
  }
  continuer(st, now);
}

function mourir(st, h, cause, now) {
  h.statut = 'mort'; h.pv = 0;
  st.morts.push({ hid: h.id, nom: h.nom, jour: st.jour, lieu: LIEUX[st.lieu]?.nom || '', cause, niveau: h.niveau });
  // Ses affaires passent au compagnon le plus proche (sauf les objets maudits, qui restent avec le corps… sauf la Lame).
  const heritier = vivants(st)[0];
  if (heritier) h.sac.forEach(i => { heritier.sac.push(i); if (OBJETS[i].type === 'maudit') heritier.malediction[i] = h.malediction[i] || 0; });
  h.sac = [];
  ev(st, { k: 'mort', hid: h.id, cause }, now);
  chron(st, `${h.nom} est mort(e) : ${cause.toLowerCase()}.`);
  if (h.uid) st.file.unshift({ type: 'releve', uid: h.uid, ancien: h.id });
  if (!vivants(st).length && !relevesDispo(st).length) { st.file = []; st.prochaine = 'fin_nuit'; }
}

function maudire(st, h, item, now) {
  h.malediction[item] = (h.malediction[item] || 0) + 1;
  const n = h.malediction[item];
  ev(st, { k: 'malediction', hid: h.id, item, n }, now);
  if (n === 3) h.cicatrices.push(OBJETS[item].stades[3]);
  if (n >= MALEDICTION_MAX) {
    h.sac = h.sac.filter(i => i !== item);
    chron(st, `${h.nom} : ${OBJETS[item].stades[5]}.`);
    mourir(st, h, OBJETS[item].stades[5], now);
  }
}

// ---------------------------------------------------------------- Usages libres (objets hors combat)
function traiterUsages(st, players, actifs, now) {
  let changed = false;
  for (const [uid, p] of Object.entries(players)) {
    for (const [k, u] of Object.entries(p.inputs || {})) {
      if (!k.startsWith('u_') || st.traites.includes(k)) continue;
      st.traites.push(k); if (st.traites.length > 120) st.traites.shift();
      changed = true;
      if (u.rejoindre) { rejoindre(st, uid, u.rejoindre, players[uid]?.nom || '', actifs, now); continue; }
      const h = heroDe(st, uid); if (!h || h.statut !== 'ok') continue;
      if (st.attente?.type === 'combat') continue;
      const i = h.sac.indexOf(u.item); if (i < 0) continue;
      const cible = st.heros[u.cible] && st.heros[u.cible].statut === 'ok' ? st.heros[u.cible] : h;
      if (u.donner) {
        const b = st.heros[u.donner];
        if (b && b.statut !== 'mort' && b.id !== h.id) { h.sac.splice(i, 1); b.sac.push(u.item); if (OBJETS[u.item].type === 'maudit') { b.malediction[u.item] = h.malediction[u.item] || 0; delete h.malediction[u.item]; } ev(st, { k: 'don', hid: h.id, a: b.id, item: u.item }, now); }
      }
      else if (u.item === 'potion') { h.sac.splice(i, 1); cible.pv = Math.min(pvMax(cible), cible.pv + 5); ev(st, { k: 'soin', hid: cible.id, n: 5, par: h.id }, now); }
      else if (u.item === 'bandages') { h.sac.splice(i, 1); cible.pv = Math.min(pvMax(cible), cible.pv + 3); const b = cible.blessures.shift(); ev(st, { k: 'soin', hid: cible.id, n: 3, par: h.id, blessure: b }, now); }
      else if (u.item === 'anneau_braise') { vivants(st).forEach(x => { if (x.statut === 'ok') x.pv = Math.min(pvMax(x), x.pv + 4); }); ev(st, { k: 'soin', hid: 'tous', n: 4, par: h.id }, now); maudire(st, h, 'anneau_braise', now); }

    }
  }
  return changed;
}

// Un téléphone arrive en cours de partie : il reprend un héros dont le joueur est absent, ou en crée un nouveau.
function rejoindre(st, uid, hid, nom, actifs, now) {
  if (st.phase !== 'jeu' || heroDe(st, uid)) return;
  const h = st.heros[hid];
  if (h && h.statut !== 'mort' && (!h.uid || !actifs.has(h.uid))) {
    h.uid = uid; h.joueur = nom;
    ev(st, { k: 'reprise', hid }, now); chron(st, `${nom || 'Un joueur'} reprend ${h.nom}.`);
    return;
  }
  if (!h && relevesDispo(st).includes(hid)) {
    const niv = Math.max(1, Math.round(vivants(st).reduce((s, x) => s + x.niveau, 0) / Math.max(1, vivants(st).length)));
    const n = creerHeros(hid, uid, niv); n.joueur = nom; n.arrivee = { jour: st.jour, lieu: st.lieu };
    st.heros[hid] = n; st.ombres = st.ombres.filter(x => x !== uid);
    ev(st, { k: 'arrivee', hid }, now); chron(st, `${n.nom} rejoint la compagnie.`);
  }
}

// ---------------------------------------------------------------- Voyage, temps, quêtes, marchand, chapitres
function voyager(st, choix, rng, now) {
  const [dest, mode] = choix.split(':');
  const opt = options_voyage(st).find(o => o.id === dest && (!!o.cretes === (mode === 'cretes')));
  const jours = opt ? opt.jours : 1;
  if (mode === 'cretes') { st.flags.cretes_prises = true; ev(st, { k: 'rumeur_jouee', id: 'r_cretes', vraie: false, hid: auteurRumeur(st, 'r_cretes')?.id }, now); chron(st, 'Le chemin des crêtes était un mensonge : trois jours perdus dans les éboulis.'); }
  const de = st.lieu;
  st.jour += jours;
  st.lieu = dest;
  if (!st.decouverts.includes(dest)) st.decouverts.push(dest);
  voisins(dest).forEach(v => { if (!st.decouverts.includes(v.lieu)) st.decouverts.push(v.lieu); });
  ev(st, { k: 'voyage', de, vers: dest, jours, jour: st.jour }, now);
  chron(st, `Arrivée à ${LIEUX[dest].nom} (jour ${st.jour}).`);
  // Quêtes en retard : elles finissent mal, même sans y être.
  for (const [id, q] of Object.entries(QUETES)) {
    if (st.quetes[id]?.etat === 'ouverte' && st.jour > q.limite && dest !== q.lieu) {
      st.quetes[id].etat = 'echouee'; st.flags['retard_' + id] = true;
      if (id === 'moulin') st.flags.moulin_brule = true;
      if (id === 'phare') st.flags.phare_mort = true;
      if (id === 'enfants') st.flags.enfants_perdus = true;
      ev(st, { k: 'quete', id, etat: 'echouee', retard: true }, now);
      chron(st, `Trop tard : ${q.titre.toLowerCase()} a mal fini.`);
    }
  }
  if (st.jour >= NUIT_LONGUE - 3 && !st.flags.alerte_nuit) { st.flags.alerte_nuit = true; ev(st, { k: 'alerte', t: `Plus que ${Math.max(0, NUIT_LONGUE - st.jour)} jours avant la Nuit longue.` }, now); }
  // Trop tard : la Brume a tout recouvert avant que la compagnie n'atteigne le cratère.
  if (st.jour > NUIT_LONGUE + 2 && dest !== 'cratere' && dest !== 'col') { st.file = []; st.prochaine = 'fin_nuit'; continuer(st, now); return; }
  const premiere = !st.visites.includes(dest);
  if (premiere) st.visites.push(dest);
  // Fin de chapitre : la veillée, avec rumeurs, cicatrices et progression.
  if (st.chapitre === 1 && !SUD.includes(dest)) planifierVeillee(st, 2, rng);
  if (dest === 'col' && st.chapitre <= 2) { if (st.chapitre === 1) planifierVeillee(st, 2, rng); planifierVeillee(st, 3, rng); }
  if (lieuMarchand(st.jour) === dest) st.file.push({ type: 'marchand', lieu: dest });
  const entree = dest === 'cratere' ? 'cratere_seuil' : dest;
  st.prochaine = (premiere || dest === 'cratere') && SCENES[entree] ? entree : 'revisite';
  continuer(st, now);
}
function planifierVeillee(st, chapSuivant, rng) {
  if (st.file.some(a => a.type === 'chapitre' && a.chap === chapSuivant)) return;
  st.file.push({ type: 'veillee', chap: chapSuivant - 1 });
  st.file.push({ type: 'progression' });
  st.file.push({ type: 'rumeurs', chap: chapSuivant - 1 });
  st.file.push({ type: 'chapitre', chap: chapSuivant });
}
function appliquerRepos(st, now) {
  const rng = makeRng(st.seed, 'repos:' + st.step);
  const bilan = [];
  for (const h of vivants(st)) {
    h.saisons += 1;
    const lignes = [];
    h.blessures.forEach(b => { h.cicatrices.push(b); lignes.push(`La blessure « ${b} » devient une cicatrice.`); });
    if (h.blessures.length) gagnerXp(st, h, h.blessures.length);
    h.blessures = [];
    h.pv = pvMax(h);
    const maudit = Object.values(h.malediction).reduce((a, b) => Math.max(a, b), 0);
    if (h.cicatrices.length >= 2 || maudit >= 2) lignes.push(rng.pick(['Ses tempes ont blanchi d\'un coup.', 'De nouvelles rides au coin des yeux.', 'Le regard a changé : plus dur, plus vieux.', 'Une mèche grise qui n\'était pas là au départ.']));
    else lignes.push(rng.pick(['Le feu réchauffe ses mains.', 'Une nuit sans cauchemar, enfin.', 'Il reste du pain et du courage.']));
    if (st.morts.length) lignes.push(`On boit en silence à ${st.morts.map(m => m.nom.split(' ')[0]).join(', ')}.`);
    bilan.push({ hid: h.id, lignes });
    // Une rumeur par personne, tirée au hasard parmi celles du chapitre.
    const pool = (RUMEURS_CH[st.chapitre] || []).filter(r => !vivants(st).some(x => x.rumeurs.includes(r)));
    if (pool.length) h.rumeurs.push(rng.pick(pool));
  }
  st.attente.bilan = bilan;
  st.attente.marchandIci = lieuMarchand(st.jour) === st.lieu;
}
function appliquerUps(st, h, choix, rng, now) {
  const opts = ['for', 'agi', 'esp', 'cha', 'pv'];
  for (let i = 0; i < h.ups; i++) {
    let c = choix[i] && opts.includes(choix[i]) ? choix[i] : rng.pick(opts);
    if (c !== 'pv' && h.attrs[c] >= 4) c = 'pv';
    if (c === 'pv') { h.pvBase += 3; h.pv += 3; } else h.attrs[c] += 1;
    ev(st, { k: 'progression', hid: h.id, c }, now);
  }
  h.ups = 0;
}
function acheter(st, h, achats, now) {
  const stock = stockMarchand(st);
  for (const item of achats) {
    if (!stock.includes(item)) continue;
    const prix = prixMarchand(st, item);
    if (h.or < prix) continue;
    if (OBJETS[item].unique && st.uniquesVendus.includes(item)) continue;
    h.or -= prix; h.sac.push(item);
    if (OBJETS[item].unique) st.uniquesVendus.push(item);
    ev(st, { k: 'achat', hid: h.id, item, prix }, now);
  }
}

// ---------------------------------------------------------------- Combat
function demarrerCombat(st, def, rng, now) {
  const n = Math.max(1, debout(st).length);
  const f = [0.28, 0.62, 0.82, 1][Math.min(4, n) - 1];
  const attMod = [-4, -1, 0, 0][Math.min(4, n) - 1];
  const ennemis = def.ennemis.map((k, i) => {
    const e = ENNEMIS[k];
    let pv = Math.round(e.pv * f), att = e.att + attMod, dfn = e.def;
    if (e.finale) {
      if (st.flags.reine_affaiblie) { pv -= 10; dfn -= 1; }
      if (st.flags.phare_allume) pv -= st.flags.phare_faible ? 3 : 7;
      if (st.flags.reine_nourrie) pv += 8;
      if (st.jour > NUIT_LONGUE) { pv += 10; att += 1; }
      if (st.flags.cerf_tue) pv -= 3;
    }
    return { id: k + i, k, nom: e.nom, art: e.art, pv: Math.max(8, pv), pvMax: Math.max(8, pv), def: dfn, att, deg: e.deg, boss: !!e.boss, finale: !!e.finale };
  });
  st.combat = { titre: def.titre, victoire: def.victoire, defaite: def.defaite || 'defaite', finale: !!def.finale, tour: 1, ennemis, adapt: [], hist: [], talents: [], beats: [] };
  if (st.flags.reine_nourrie && def.finale) st.combat.adapt.push('soin');
  ev(st, { k: 'combat_debut', titre: def.titre, finale: !!def.finale }, now);
  // Moments clés : les talents encore cachés se révèlent face au boss final ou aux gardiens.
  if (def.finale) vivants(st).forEach(h => revelerTalent(st, h.id, now));
  if (def.ennemis.includes('vouivre')) revelerTalent(st, 'isha', now);
  if (ennemis.some(e => e.boss) && st.heros.brune) revelerTalent(st, 'brune', now);
  poserAttente(st, { type: 'combat', tour: 1 }, now);
}
const vivantsE = st => st.combat.ennemis.filter(e => e.pv > 0);

function tourDeCombat(st, actions, rng, now) {
  const C = st.combat;
  const beats = [];
  const expose = {};
  const protege = {};   // cible → défenseur
  let rempart = null;
  let silence = false;
  const adapt = t => C.adapt.includes(t);
  const types = [];
  const degatsE = (e, n, src) => {
    if (e.pv <= 0) return;
    e.pv = Math.max(0, e.pv - n);
    if (e.pv === 0) { beats.push({ k: 'ko_e', e: e.id, src }); if (st.heros[src]) st.heros[src].tues += 1; }
  };
  const choisirE = id => vivantsE(st).find(e => e.id === id) || vivantsE(st)[0];
  const ordre = ['defense', 'ruse', 'soin', 'objet', 'talent', 'attaque'];
  const liste = Object.entries(actions).sort((a, b) => ordre.indexOf(a[1].a) - ordre.indexOf(b[1].a));

  const attaque = (h, e, bonusTouche = 0, bonusDeg = 0, critAuto = false) => {
    if (!e) return;
    const d = rng.d20();
    const b = attr(h, HEROS[h.id].arme);
    const ex = expose[e.id];
    const total = d + b + bonusTouche + (ex ? 3 : 0);
    const crit = critAuto || d === 20 || (ex && d >= 18);
    if (d === 1 && !critAuto) { h.pv = Math.max(0, h.pv - 1); beats.push({ k: 'attaque', h: h.id, e: e.id, d, total, r: 'fumble' }); return; }
    if (crit || total >= e.def) {
      let deg = rng.int(2, 5) + (b >= 3 ? 1 : 0) + bonusDeg + (h.sac.includes('arc_tourbe') ? 2 : 0);
      if (crit) deg *= 2;
      if (adapt('attaque')) deg = Math.max(1, deg - 3);
      beats.push({ k: 'attaque', h: h.id, e: e.id, d, total, r: crit ? 'crit' : 'ok', deg });
      degatsE(e, deg, h.id);
    } else beats.push({ k: 'attaque', h: h.id, e: e.id, d, total, r: 'ko' });
  };
  const soigner = (cible, n, src) => {
    if (!cible || cible.statut === 'mort') return 0;
    const avant = cible.statut;
    cible.pv = Math.min(pvMax(cible), Math.max(0, cible.pv) + n);
    if (avant === 'terre' && cible.pv > 0) cible.statut = 'ok';
    if (adapt('soin')) vivantsE(st).filter(e => e.boss).forEach(e => { e.pv = Math.min(e.pvMax, e.pv + 2); beats.push({ k: 'regen', e: e.id, n: 2 }); });
    return n;
  };

  for (const [hid, act] of liste) {
    const h = st.heros[hid];
    if (!h || h.statut !== 'ok') continue;
    types.push(act.a);
    switch (act.a) {
      case 'defense': {
        const c = st.heros[act.cible] && st.heros[act.cible].statut !== 'mort' ? act.cible : hid;
        protege[c] = hid; beats.push({ k: 'defense', h: hid, cible: c }); break;
      }
      case 'ruse': {
        const e = choisirE(act.cible); if (!e) break;
        const d = rng.d20(); const total = d + attr(h, 'agi');
        const dd = adapt('ruse') ? 17 : e.def - 1;
        const r = d === 20 || (d !== 1 && total >= dd);
        if (r) expose[e.id] = true;
        beats.push({ k: 'ruse', h: hid, e: e.id, d, total, r: d === 1 ? 'fumble' : r ? 'ok' : 'ko' }); break;
      }
      case 'soin': {
        const c = st.heros[act.cible] && st.heros[act.cible].statut !== 'mort' ? st.heros[act.cible] : h;
        const d = rng.d20(); const total = d + attr(h, 'esp');
        if (d === 1) { h.pv = Math.max(0, h.pv - 1); beats.push({ k: 'soin', h: hid, cible: c.id, d, total, r: 'fumble' }); break; }
        if (total >= 10 || d === 20) { let n = 2 + Math.max(0, attr(h, 'esp')); if (d === 20) n *= 2; soigner(c, n, hid); beats.push({ k: 'soin', h: hid, cible: c.id, d, total, r: d === 20 ? 'crit' : 'ok', n }); }
        else beats.push({ k: 'soin', h: hid, cible: c.id, d, total, r: 'ko' });
        break;
      }
      case 'objet': {
        const i = h.sac.indexOf(act.objet); if (i < 0) { attaque(h, choisirE(act.cible)); break; }
        const it = act.objet; const moitie = adapt('objet') ? 0.5 : 1;
        if (it === 'potion' || it === 'bandages') { const c = st.heros[act.cible] && st.heros[act.cible].statut !== 'mort' ? st.heros[act.cible] : h; h.sac.splice(i, 1); const n = Math.ceil((it === 'potion' ? 5 : 3) * moitie); soigner(c, n, hid); beats.push({ k: 'objet', h: hid, item: it, cible: c.id, n }); }
        else if (it === 'sel') { const e = choisirE(act.cible); h.sac.splice(i, 1); const n = Math.ceil(6 * moitie); beats.push({ k: 'objet', h: hid, item: it, e: e?.id, n }); if (e) degatsE(e, n, hid); }
        else if (it === 'bombe' || it === 'corne') { h.sac.splice(i, 1); const n = Math.ceil((it === 'bombe' ? 6 : 5) * moitie); beats.push({ k: 'objet', h: hid, item: it, n, zone: true }); vivantsE(st).forEach(e => degatsE(e, n, hid)); }
        else if (it === 'fiole_aube') { const c = st.heros[act.cible]; if (c && c.statut === 'terre') { h.sac.splice(i, 1); c.statut = 'ok'; c.pv = 5; beats.push({ k: 'objet', h: hid, item: it, cible: c.id, n: 5 }); } else attaque(h, choisirE(act.cible)); }
        else if (it === 'lame_veuve') { beats.push({ k: 'objet', h: hid, item: it }); attaque(h, choisirE(act.cible), 2, 5); maudire(st, h, it, now); }
        else if (it === 'anneau_braise') { beats.push({ k: 'objet', h: hid, item: it, n: 4, zone: true }); vivants(st).forEach(x => { if (x.statut !== 'mort') soigner(x, Math.ceil(4 * moitie), hid); }); maudire(st, h, it, now); }
        else if (it === 'oeil_oracle') { const e = choisirE(act.cible); if (e) expose[e.id] = true; beats.push({ k: 'objet', h: hid, item: it, e: e?.id }); maudire(st, h, it, now); }
        else attaque(h, choisirE(act.cible));
        break;
      }
      case 'talent': {
        if (!h.talent || C.talents.includes(hid)) { attaque(h, choisirE(act.cible)); break; }
        C.talents.push(hid);
        beats.push({ k: 'talent', h: hid });
        if (hid === 'aldric') rempart = hid;
        else if (hid === 'maelis') attaque(h, choisirE(act.cible), 0, 0, true);
        else if (hid === 'odon') { silence = true; if (C.adapt.length) C.adapt.pop(); }
        else if (hid === 'isha') vivantsE(st).forEach(e => degatsE(e, 4, hid));
        else if (hid === 'tessa') { attaque(h, choisirE(act.cible)); attaque(h, choisirE(act.cible)); }
        else if (hid === 'ruben') vivantsE(st).forEach(e => { expose[e.id] = true; });
        else if (hid === 'brune') vivants(st).forEach(x => { if (x.statut !== 'mort') soigner(x, 3, hid); });
        break;
      }
      default: attaque(h, choisirE(act.cible));
    }
  }

  // Les ennemis frappent.
  const cibleDe = () => {
    if (rempart && st.heros[rempart].statut === 'ok') return st.heros[rempart];
    const d = debout(st); if (!d.length) return null;
    const faibles = d.slice().sort((a, b) => a.pv - b.pv);
    return rng.next() < 0.4 ? faibles[0] : rng.pick(d);
  };
  const frapper = (e, h, zone) => {
    if (!h || h.statut !== 'ok') return;
    let cible = h; let reduit = 0;
    if (!zone && protege[h.id] && protege[h.id] !== h.id && st.heros[protege[h.id]].statut === 'ok') { cible = st.heros[protege[h.id]]; }
    if (protege[cible.id] || Object.values(protege).includes(cible.id)) reduit = adapt('defense') ? 0 : 2;
    if (rempart === cible.id) reduit = 3;
    const d = rng.d20(); const total = d + e.att - (zone ? 2 : 0);
    const dfn = defense(st, cible) + (Object.values(protege).includes(cible.id) ? 2 : 0);
    if (d === 20 || (d !== 1 && total >= dfn)) {
      let deg = rng.int(e.deg[0], e.deg[1]); if (d === 20) deg *= 2;
      deg = Math.max(1, deg - reduit);
      cible.pv -= deg;
      beats.push({ k: 'frappe', e: e.id, h: cible.id, d, total, r: d === 20 ? 'crit' : 'ok', deg, redirige: cible.id !== h.id, zone });
      if (cible.pv <= 0) {
        cible.pv = 0; cible.statut = 'terre';
        beats.push({ k: 'terre', h: cible.id });
        // Talent caché d'Aldric : il se dresse quand un compagnon tombe.
        const al = st.heros.aldric;
        if (al && al.statut === 'ok' && al.id !== cible.id && !al.talent) {
          revelerTalent(st, 'aldric', now); cible.statut = 'ok'; cible.pv = 3;
          beats.push({ k: 'serment', h: 'aldric', cible: cible.id });
        }
      }
      const te = st.heros.tessa;
      if (te && te.statut === 'ok' && !te.talent && te.pv <= te.pvBase / 2) revelerTalent(st, 'tessa', now);
    } else beats.push({ k: 'frappe', e: e.id, h: cible.id, d, total, r: d === 1 ? 'fumble' : 'ko', zone });
  };
  for (const e of vivantsE(st)) {
    if (silence && e.boss) { beats.push({ k: 'silence', e: e.id }); continue; }
    if (e.finale && C.tour % 3 === 0) { beats.push({ k: 'vague', e: e.id }); debout(st).forEach(h => frapper(e, h, true)); continue; }
    frapper(e, cibleDe(), false);
  }
  // Ceux qui sont à 0 PV après un échec critique sur eux-mêmes.
  vivants(st).forEach(h => { if (h.statut === 'ok' && h.pv <= 0) { h.pv = 0; h.statut = 'terre'; beats.push({ k: 'terre', h: h.id }); } });

  // Le boss apprend : une tactique majoritaire deux tours de suite → il s'adapte.
  C.hist.push(types);
  const boss = vivantsE(st).find(e => e.boss);
  if (boss && C.hist.length >= 2) {
    const dom = t => { const c = {}; t.forEach(x => { c[x] = (c[x] || 0) + 1; }); const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return best && best[1] * 2 >= t.length ? best[0] : null; };
    const d1 = dom(C.hist[C.hist.length - 1]), d2 = dom(C.hist[C.hist.length - 2]);
    const maxA = boss.finale ? 3 : 1;
    if (d1 && d1 === d2 && ADAPTATIONS[d1] && !C.adapt.includes(d1) && C.adapt.length < maxA) {
      C.adapt.push(d1);
      beats.push({ k: 'adapt', e: boss.id, t: d1 });
      chron(st, `${boss.nom} s'adapte : ${ADAPTATIONS[d1].nom}.`);
    }
  }
  C.beats = beats;
  ev(st, { k: 'combat_tour', tour: C.tour, beats }, now);

  const gagne = vivantsE(st).length === 0;
  const perdu = debout(st).length === 0;
  if (gagne || perdu) { finirCombat(st, gagne, now); return; }
  C.tour += 1;
  poserAttente(st, { type: 'combat', tour: C.tour }, now);
}

function finirCombat(st, gagne, now) {
  const C = st.combat;
  ev(st, { k: 'combat_fin', gagne, titre: C.titre }, now);
  chron(st, gagne ? `Victoire : ${C.titre}.` : `Défaite : ${C.titre}.`);
  const boss = C.ennemis.some(e => e.boss);
  vivants(st).forEach(h => { if (h.statut === 'ok') gagnerXp(st, h, gagne ? (boss ? 2 : 1) : 0); });
  const aTerre = vivants(st).filter(h => h.statut === 'terre');
  st.file = aTerre.map(h => ({ type: 'jet', mode: 'mort', hid: h.id, dd: 8, cause: `Tombé(e) au combat — ${C.titre}` })).concat(st.file);
  st.prochaine = gagne ? C.victoire : C.defaite;
  if (!gagne && !C.finale) { st.jour += 1; vivants(st).forEach(h => { h.or = Math.floor(h.or / 2); }); }
  st.combat = { ...C, fini: true, gagne };
  continuer(st, now);
}

// ---------------------------------------------------------------- Fin et épilogues
function terminer(st, fin, now) {
  st.phase = 'fin';
  st.attente = null;
  const porteur = fin === 'sacrifice' ? (vivants(st).find(h => h.id === 'odon' && st.flags.odon_ecoute) || vivants(st).slice().sort((a, b) => b.niveau - a.niveau)[0]) : null;
  const epilogues = {};
  for (const h of Object.values(st.heros)) epilogues[h.id] = epilogue(st, h, fin, porteur);
  st.fin = { id: fin, porteur: porteur?.id || null, epilogues, jour: st.jour };
  ev(st, { k: 'fin', fin }, now);
  chron(st, `Fin : ${FINS[fin].titre}.`);
}
function epilogue(st, h, fin, porteur) {
  const p = h.nom.startsWith('Frère ') ? h.nom.split(' ')[1] : h.nom.split(' ')[0];
  const f = st.flags;
  const l = [];
  if (h.statut === 'mort') {
    const m = st.morts.find(x => x.hid === h.id);
    l.push(`${p} est mort(e) à ${m?.lieu || 'la montagne'}, le jour ${m?.jour} (${String(m?.cause || '').replace(/^Tombé\(e\) au combat — /, 'au combat : ').toLowerCase()}).`);
    l.push(fin === 'aube' ? `Son nom est gravé sur la Digue, et les enfants de Port-Salant le récitent sans savoir pourquoi.` : fin === 'or' ? `La Guilde n'a pas payé de pierre tombale.` : fin === 'pacte' ? `La Reine se souvient de ${p}. C'est le seul souvenir qu'elle refuse de rendre.` : `La Brume porte parfois sa voix jusqu'aux quais.`);
    return l.join(' ');
  }
  if (porteur && porteur.id === h.id) { l.push(`${p} porte désormais la Couronne de braise. Il ou elle ne dort plus jamais, et se souvient de tout, pour tout le monde.`); return l.join(' '); }
  switch (h.id) {
    case 'aldric':
      l.push(h.secret === 'avoue' ? "Le capitaine Hérold fit graver le nom d'Aldric sur la Digue, à côté de ceux qui sont restés. Aldric vient le lire chaque matin." : h.secret === 'menace' ? "Aldric garda son secret jusqu'au bout. Hérold aussi. Ils ne se sont jamais reparlé." : "Aldric reprit la route sans rien dire à personne. On le dit garde d'un phare, quelque part au nord.");
      break;
    case 'maelis':
      if (fin === 'or' && f.vol_couronne) l.push("Corvin tint parole : Jeanne rentra à la maison. Maëlis, elle, ne remit jamais les pieds à Port-Salant.");
      else if (h.secret === 'renonce' || f.maelis_refus) l.push("Maëlis alla chercher Jeanne elle-même, une nuit sans lune, par les toits de la Guilde. Corvin cherche encore ses clés.");
      else l.push("Maëlis rembourse Corvin pièce par pièce. Jeanne lui écrit chaque semaine.");
      break;
    case 'odon':
      l.push(h.secret === 'refus' || h.secret === 'avoue' ? "Frère Odon dort enfin sans voix. Il soigne les enfants des Tourbières et leur raconte une histoire de reine qui avait peur d'oublier." : fin === 'pacte' ? "Odon devint le prêtre de la Reine, comme elle l'avait voulu. Il lui rend visite à chaque lune." : "La voix d'Aurélienne s'est tue. Parfois, Odon la regrette, et il ne le dit à personne.");
      break;
    case 'isha':
      l.push(h.secret === 'revele' ? "Isha retourna aux Tourbières et y fit ce que personne n'osait : elle apprit aux enfants à se souvenir." : f.pacte_maintenu ? "Isha garda le secret du pacte, et le pacte la garda. Elle chasse seule, loin du village." : "Isha ne revint jamais aux Tourbières. Son arc est accroché au-dessus d'une porte de Port-Salant.");
      break;
    case 'tessa': l.push(f.vol_couronne ? 'Tessa toucha la deuxième moitié de son contrat et la but en une semaine.' : "Tessa rendit l'or de la Guilde. En personne. Avec sa hache."); break;
    case 'ruben': l.push("Ruben écrivit tout. Le livre s'appelle « Cendrebrume ». Il y a un chapitre pour chacun de vous."); break;
    case 'brune': l.push("Brune reprit sa barque, et ne fait plus payer personne."); break;
  }
  if (h.cicatrices.length) l.push(`De ce voyage, ${p} garde : ${h.cicatrices.map(c => c.toLowerCase()).join(', ')}.`);
  const mal = Object.entries(h.malediction).filter(([, n]) => n >= 2);
  mal.forEach(([it, n]) => l.push(`${OBJETS[it].nom} : « ${OBJETS[it].stades[n].toLowerCase()} ». La malédiction n'est pas finie.`));
  if (h.niveau >= 3) l.push(`Ceux qui l'ont vu(e) se battre parlent encore de ${p}.`);
  return l.join(' ');
}

// Aides pour l'interface
export function attendDe(st, uid) {
  // Ce que ce joueur doit faire maintenant (pour l'affichage).
  const a = st.attente; if (!a) return null;
  const h = heroDe(st, uid);
  switch (a.type) {
    case 'jet': return (a.qui === 'tous' ? !!h : h && h.id === a.hid) ? 'jet' : null;
    case 'relance': return h && h.id === a.porteur ? 'relance' : null;
    case 'combat': return h && h.statut === 'ok' ? 'action' : null;
    case 'progression': return h && h.ups > 0 ? 'up' : null;
    case 'releve': return a.uid === uid ? 'releve' : null;
    default: return h || st.ombres.includes(uid) ? a.type : null;
  }
}
