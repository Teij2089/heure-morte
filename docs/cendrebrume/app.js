// Cendrebrume — interface. Chaque téléphone affiche la partie ; l'hôte (élu automatiquement) fait tourner le moteur.
import { HEROS, HEROS_DEPART, ATTRS, FACTIONS, humeur, OBJETS, LIEUX, QUETES, RUMEURS, ENNEMIS, ADAPTATIONS, SCENES, CHAPITRES, NUIT_LONGUE, MARCHAND, lieuMarchand, FINS, MALEDICTION_MAX } from './story.js';
import { nouvellePartie, demarrer, avancer, attendDe, vivants, debout, heroDe, uidDe, attr, defense, pvMax, chosesVisibles, secretsActifs, stockMarchand, prixMarchand, relevesDispo, rumeurConnue, prochainSeuil, DELAI_FORCER } from './engine.js';
import { sceneArt, portrait, ennemiArt, icone, picto, embleme, de20, carte, ORNEMENT, COIN } from './art.js';
import * as audio from './audio.js';
import { connecter, presents, hoteElu, modeLocal } from './net.js';

export const VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const app = $('#app');
const LS = { nom: 'cendre.nom', code: 'cendre.code', prefs: 'cendre.prefs', rejoint: c => 'cendre.rejoint.' + c };
const params = new URLSearchParams(location.search);

const S = {
  nom: localStorage.getItem(LS.nom) || '',
  code: (params.get('partie') || localStorage.getItem(LS.code) || '').toUpperCase(),
  backend: null, uid: null, docs: new Map(), etat: null, rev: -1, joueurs: [], actifs: new Set(), hote: null,
  affiche: null, status: 'offline', tab: 'recit', lastEv: null, anims: [], animEnCours: false,
  ui: { action: null, panier: [], ups: [], voix: null, scene: null, artKey: null, reglages: false, erreur: '' },
  prefs: Object.assign({ son: true, voix: false, volume: 0.7 }, JSON.parse(localStorage.getItem(LS.prefs) || '{}'))
};
audio.configurer(S.prefs);

// ---------------------------------------------------------------- Outils
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const prenom = n => { const m = String(n || '').split(' '); return m[0] === 'Frère' ? m[1] : m[0]; };
const romain = i => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][i] || String(i + 1);
const signe = n => (n >= 0 ? '+' : '−') + Math.abs(n);
function paragraphes(t) { return String(t || '').split(/\n\n+/).map(p => `<p class="${/^[«"]/.test(p.trim()) ? 'dialogue' : ''}">${esc(p).replace(/\n/g, '<br>')}</p>`).join(''); }
function texteScene(st, sc) { try { return typeof sc.texte === 'function' ? sc.texte(st) : (sc.texte || ''); } catch (e) { return ''; } }
function coins() { return ['tl', 'tr', 'bl', 'br'].map(c => `<span class="coin ${c}">${COIN}</span>`).join(''); }
function av(hid, cls = '', st = S.affiche) { const h = st?.heros?.[hid]; return `<span class="avatar ${cls}">${portrait(hid, { mort: h?.statut === 'mort', cicatrices: h?.cicatrices?.length || 0, maudit: h ? Math.max(0, ...Object.values(h.malediction || {})) : 0 })}</span>`; }
const moi = () => S.affiche ? heroDe(S.affiche, S.uid) : null;
const key = () => 's' + (S.affiche?.step ?? 0);
function mesInputs() { const d = S.docs.get('j_' + S.uid); return (d?.inputs || {})[key()] || {}; }
function inputsDe(uid, st = S.affiche) { const d = S.docs.get('j_' + uid); return (d?.inputs || {})['s' + st.step] || {}; }
function nonce() { return Math.random().toString(36).slice(2, 10); }
function vibrer(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }

function envoyer(champ, valeur) {
  if (!S.backend || !S.affiche) return;
  audio.deverrouiller();
  const k = key();
  const d = S.docs.get('j_' + S.uid) || { inputs: {} };
  const inputs = { ...(d.inputs || {}) }; inputs[k] = { ...(inputs[k] || {}), [champ]: valeur };
  S.docs.set('j_' + S.uid, { ...d, inputs });     // affichage immédiat, même hors ligne
  S.backend.ecrireJoueur({ inputs: { [k]: { [champ]: valeur } } });
  render();
  setTimeout(tourHote, 50);
}
function envoyerLibre(obj) {
  if (!S.backend) return;
  const k = 'u_' + nonce();
  S.backend.ecrireJoueur({ inputs: { [k]: obj } });
}
function sauverPrefs() { localStorage.setItem(LS.prefs, JSON.stringify(S.prefs)); audio.configurer(S.prefs); }

// ---------------------------------------------------------------- Connexion et synchro
async function rejoindrePartie(code) {
  S.code = code.toUpperCase();
  localStorage.setItem(LS.code, S.code);
  history.replaceState(null, '', '?partie=' + S.code + (modeLocal && params.get('local') === '1' ? '&local=1' : ''));
  app.innerHTML = `<div class="chargement"><div><div class="sceau-charge"></div><p>Connexion à la compagnie ${esc(S.code)}…</p></div></div>`;
  try {
    S.backend = await connecter(S.code, { onDocs, onStatus: s => { S.status = s; majPastille(); }, onError: erreur });
  } catch (e) { erreur(e); return; }
  S.uid = S.backend.uid;
  let rejoint = Number(localStorage.getItem(LS.rejoint(S.code)));
  if (!rejoint) { rejoint = Date.now(); localStorage.setItem(LS.rejoint(S.code), String(rejoint)); }
  S.backend.ecrireJoueur({ nom: S.nom || 'Voyageur', rejoint, version: VERSION });
  clearInterval(S.hb); S.hb = setInterval(() => S.backend && S.backend.battement(), 10000);
  clearInterval(S.th); S.th = setInterval(tourHote, 3000);
}
function erreur(e) {
  console.error(e);
  const m = String(e?.code || e?.message || e);
  S.ui.erreur = /permission/i.test(m)
    ? "Firebase refuse l'accès : les règles de sécurité de « Cendrebrume » ne sont pas encore publiées (voir cendrebrume/firestore.rules). En attendant, ajoutez ?local=1 à l'adresse pour tester sur un seul appareil."
    : 'Connexion difficile : ' + m + '. La partie reprendra toute seule dès le retour du réseau.';
  render();
}
function onDocs(docs) {
  S.docs = docs;
  const e = docs.get('etat');
  S.joueurs = [...docs.values()].filter(d => d.type === 'joueur');
  S.actifs = presents(S.joueurs);
  if (S.uid) S.actifs.add(S.uid);
  S.hote = hoteElu(S.joueurs, S.actifs);
  if (e && e.rev !== S.rev && (!S.etat || e.rev > S.etat.rev || e.par !== S.uid)) {
    try { const st = JSON.parse(e.json); if (!S.etat || st.rev >= S.etat.rev || st.seed !== S.etat.seed) recevoirEtat(st); } catch (err) { console.error(err); }
    S.rev = e.rev;
  }
  tourHote();
  if (!S.animEnCours) render();
}
let enTour = false;
function tourHote() {
  if (enTour || !S.etat || S.etat.phase !== 'jeu' || S.hote !== S.uid) return;
  enTour = true;
  try {
    const players = {};
    S.joueurs.forEach(j => { players[j.uid] = { inputs: j.inputs || {}, nom: j.nom }; });
    let st = S.etat, change = false;
    for (let i = 0; i < 8; i++) { const n = avancer(st, players, S.actifs, Date.now()); if (!n) break; st = n; change = true; }
    if (change) { S.backend.ecrireEtat(JSON.stringify(st), st.rev); recevoirEtat(st); }
  } catch (e) { console.error('Moteur', e); }
  enTour = false;
}
function recevoirEtat(st) {
  const avant = S.etat;
  S.etat = st;
  if (S.lastEv === null || (avant && avant.seed !== st.seed)) { S.lastEv = st.evc; S.affiche = st; render(); return; }
  const nouveaux = st.ev.filter(e => e.id > S.lastEv);
  S.lastEv = st.evc;
  nouveaux.forEach(e => planifier(e, st));
  S.anims.push({ type: 'etat', st });
  if (!S.animEnCours) jouerAnims();
}

// ---------------------------------------------------------------- Animations communes à tous les téléphones
const BLOQUANTS = ['jet', 'talent', 'mort', 'chapitre', 'combat_tour', 'combat_debut', 'aveu'];
function planifier(e, st) {
  if (BLOQUANTS.includes(e.k)) S.anims.push({ type: 'ev', e, st });
  else toastEv(e, st);
}
async function jouerAnims() {
  S.animEnCours = true;
  while (S.anims.length) {
    const a = S.anims.shift();
    if (a.type === 'etat') { S.affiche = a.st; render(); continue; }
    try { await jouer(a.e, a.st); } catch (err) { console.error(err); }
  }
  S.animEnCours = false;
  render();
}
function overlay(html, cls = '', duree = 3000, attendreTap = true) {
  return new Promise(resolve => {
    const ov = $('#overlay');
    ov.innerHTML = `<div class="ov ${cls}">${html}</div>`;
    ov.classList.add('actif');
    let fini = false;
    const fin = () => { if (fini) return; fini = true; const el = ov.firstElementChild; if (el) el.classList.add('sortie'); setTimeout(() => { ov.innerHTML = ''; ov.classList.remove('actif'); resolve(); }, 380); };
    if (attendreTap) setTimeout(() => ov.addEventListener('click', fin, { once: true }), 600);
    setTimeout(fin, duree);
  });
}
const NOM_ATTR = a => ATTRS[a] || a;
async function jouer(e, st) {
  const h = st.heros[e.hid];
  switch (e.k) {
    case 'jet': return animJet(e, st);
    case 'talent': {
      audio.sfx.revelation(); vibrer([60, 40, 120]);
      return overlay(`<div class="rayons"></div><div class="ov-boite"><div class="petit-titre">Talent caché révélé</div><div class="portrait-xl">${portrait(e.hid)}</div><h2 class="grand">${esc(HEROS[e.hid].talent.nom)}</h2><div class="sous">${esc(prenom(h?.nom))} : ${esc(HEROS[e.hid].talent.texte)}</div><div class="toucher">Toucher pour continuer</div></div>`, 'revelation', 6000);
    }
    case 'mort': {
      audio.sfx.mort(); vibrer([200, 100, 400]);
      return overlay(`<div class="ov-boite"><div class="portrait-xl">${portrait(e.hid, { mort: true })}</div><div class="bougie"></div><h2 class="grand" style="color:#d8d8dc">${esc(h?.nom)}</h2><div class="sous">${esc(e.cause)}.<br>Son nom restera dans l'histoire de la compagnie.</div><div class="toucher">Toucher pour continuer</div></div>`, 'mort', 7000);
    }
    case 'chapitre': {
      const c = CHAPITRES[e.chap]; audio.sfx.page();
      return overlay(`<div class="ov-boite"><div class="num-chap">${esc(c.sous)}</div>${ORNEMENT}<h2>${esc(c.titre)}</h2>${ORNEMENT}</div>`, 'chapitre-ov', 3600);
    }
    case 'aveu': {
      audio.sfx.revelation();
      return overlay(`<div class="ov-boite"><div class="petit-titre">Un secret est révélé</div>${e.hid ? `<div class="portrait-xl" style="width:120px">${portrait(e.hid)}</div>` : ''}<div class="sous" style="font-size:1.15rem">${esc(e.t)}</div><div class="toucher">Toucher pour continuer</div></div>`, 'revelation', 7000);
    }
    case 'combat_debut': {
      audio.sfx.epee(); vibrer(80);
      return overlay(`<div class="ov-boite"><div class="petit-titre">Combat</div><h2 class="grand" style="color:#ffb08a">${esc(e.titre)}</h2><div class="sous">Chacun choisit son action en secret. Tout se résout d'un coup.</div></div>`, 'adapt', 2200, true);
    }
    case 'combat_tour': return animTour(e, st);
  }
}
async function animJet(e, st) {
  const ids = Object.keys(e.res);
  const lib = e.mode === 'mort' ? 'Jet contre la mort' : `${NOM_ATTR(e.attr)} contre ${e.dd}`;
  const issueTxt = { crit: 'Réussite critique !', ok: 'Réussite', ko: 'Échec', fumble: 'Échec critique !' };
  audio.sfx.de(); vibrer(30);
  if (ids.length === 1) {
    const hid = ids[0]; const r = e.res[hid]; const h = st.heros[hid];
    const issue = e.mode === 'mort' ? (r.r === 'crit' ? 'crit' : e.issue === 'ok' ? 'ok' : r.r === 'fumble' ? 'fumble' : 'ko') : r.r;
    const ov = $('#overlay');
    ov.innerHTML = `<div class="ov"><div class="ov-boite"><div class="qui">${av(hid, '', st)}<span>${esc(h?.nom || '')}</span></div><div class="petit-titre">${esc(lib)}</div><div id="ov-de">${de20('', 'roule')}</div><div id="ov-verdict" style="min-height:96px"></div></div></div>`;
    ov.classList.add('actif');
    const num = ov.querySelector('.d20-num');
    await new Promise(res => { let n = 0; const t = setInterval(() => { num.textContent = 1 + Math.floor(Math.random() * 20); if (++n > 14) { clearInterval(t); res(); } }, 90); });
    num.textContent = r.d;
    const d = ov.querySelector('.d20'); d.classList.remove('roule'); d.classList.add('pose', issue);
    const bonus = e.mode === 'mort' ? 0 : r.total - r.d;
    ov.querySelector('#ov-verdict').innerHTML = `<div class="verdict ${issue}">${e.fiole ? "La Fiole d'aube !" : issueTxt[issue]}</div><div class="calcul">${e.mode === 'mort' ? `<b>${r.d}</b> — il faut ${e.dd} ou plus` : `<b>${r.d}</b> ${bonus ? signe(bonus) + ' ' + NOM_ATTR(e.attr) : ''} = <b>${r.total}</b> contre ${e.dd}`}</div>${e.mode === 'mort' ? `<div class="sous">${issue === 'ko' || issue === 'fumble' ? 'La lumière quitte ses yeux.' : 'Le souffle revient.'}</div>` : ''}`;
    if (issue === 'crit') { audio.sfx.critique(); vibrer([40, 30, 40, 30, 120]); }
    else if (issue === 'fumble') { audio.sfx.echecCritique(); vibrer([300]); app.classList.add('secoue'); setTimeout(() => app.classList.remove('secoue'), 500); }
    else if (issue === 'ok') audio.sfx.reussite(); else audio.sfx.echec();
    return new Promise(res => {
      let fini = false; const fin = () => { if (fini) return; fini = true; ov.firstElementChild?.classList.add('sortie'); setTimeout(() => { ov.innerHTML = ''; ov.classList.remove('actif'); res(); }, 380); };
      setTimeout(() => ov.addEventListener('click', fin, { once: true }), 500); setTimeout(fin, issue === 'fumble' || issue === 'crit' ? 4200 : 3200);
    });
  }
  // Jet de groupe : chacun son dé.
  const ov = $('#overlay');
  ov.innerHTML = `<div class="ov"><div class="ov-boite"><div class="petit-titre">Toute la compagnie · ${esc(lib)}</div><div class="ov-multi">${ids.map(hid => `<div class="mini">${av(hid, '', st)}${de20(e.res[hid].d, 'roule ' + e.res[hid].r)}</div>`).join('')}</div><div class="verdict ${e.issue}">${issueTxt[e.issue]}</div></div></div>`;
  ov.classList.add('actif');
  setTimeout(() => (e.issue === 'ok' ? audio.sfx.reussite() : e.issue === 'fumble' ? audio.sfx.echecCritique() : audio.sfx.echec()), 1400);
  return new Promise(res => { setTimeout(() => { ov.innerHTML = ''; ov.classList.remove('actif'); res(); }, 3800); });
}

function nomE(st, id) { return st.combat?.ennemis.find(x => x.id === id)?.nom || 'l\'ennemi'; }
function texteBeat(b, st) {
  const H = id => prenom(st.heros[id]?.nom || '');
  const r = b.r;
  switch (b.k) {
    case 'attaque': return r === 'fumble' ? `${H(b.h)} trébuche (1) et se blesse.` : r === 'ko' ? `${H(b.h)} manque ${nomE(st, b.e)} (${b.total}).` : `${H(b.h)} frappe ${nomE(st, b.e)} : ${b.deg} dégâts${r === 'crit' ? ' — CRITIQUE !' : '.'}`;
    case 'defense': return b.cible === b.h ? `${H(b.h)} lève sa garde.` : `${H(b.h)} protège ${H(b.cible)}.`;
    case 'ruse': return r === 'ok' ? `${H(b.h)} expose ${nomE(st, b.e)} !` : `La feinte de ${H(b.h)} échoue.`;
    case 'soin': return r === 'ok' || r === 'crit' ? `${H(b.h)} soigne ${H(b.cible)} : +${b.n} PV.` : r === 'fumble' ? `${H(b.h)} se brûle les mains.` : `Le soin de ${H(b.h)} ne prend pas.`;
    case 'objet': return `${H(b.h)} utilise ${OBJETS[b.item]?.nom || 'un objet'}${b.n ? ` (${b.n})` : ''}.`;
    case 'talent': return `${H(b.h)} : ${HEROS[b.h].talent.nom} !`;
    case 'frappe': return r === 'ok' || r === 'crit' ? `${nomE(st, b.e)} ${b.zone ? 'balaie' : 'frappe'} ${H(b.h)}${b.redirige ? ' (qui s\'interpose)' : ''} : ${b.deg} dégâts${r === 'crit' ? ' — CRITIQUE !' : '.'}` : `${H(b.h)} esquive ${nomE(st, b.e)}.`;
    case 'terre': return `${H(b.h)} tombe à terre !`;
    case 'ko_e': return `${nomE(st, b.e)} s'effondre.`;
    case 'serment': return `Aldric se dresse au-dessus de ${H(b.cible)} et le relève !`;
    case 'silence': return `${nomE(st, b.e)} reste muette, figée par la voix d'Odon.`;
    case 'vague': return `${nomE(st, b.e)} lève les bras : une vague de cendre déferle sur tous !`;
    case 'regen': return `${nomE(st, b.e)} se nourrit du soin (+${b.n}).`;
    case 'adapt': return `${nomE(st, b.e)} s'adapte : ${ADAPTATIONS[b.t].nom}.`;
  }
  return '';
}
async function animTour(e, stApres) {
  // On montre l'arène telle qu'elle était avant le tour, puis on rejoue chaque action.
  const avant = S.affiche;
  if (!avant || !avant.combat) return;
  S.tab = 'recit'; render(true);
  const pvE = Object.fromEntries(avant.combat.ennemis.map(x => [x.id, x.pv]));
  const pvH = Object.fromEntries(Object.values(avant.heros).map(h => [h.id, h.pv]));
  const zone = $('#beat');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const flot = (el, txt, cls = '') => { if (!el) return; const f = document.createElement('div'); f.className = 'degats-flottants ' + cls; f.textContent = txt; el.appendChild(f); setTimeout(() => f.remove(), 1200); };
  const majE = id => { const el = document.querySelector(`[data-ennemi="${id}"]`); const E = avant.combat.ennemis.find(x => x.id === id); if (!el || !E) return el; el.querySelector('.pv i').style.width = Math.max(0, pvE[id]) / E.pvMax * 100 + '%'; if (pvE[id] <= 0) el.classList.add('mort'); return el; };
  const majH = id => { const el = document.querySelector(`[data-heros="${id}"]`); const H = avant.heros[id]; if (!el || !H) return el; el.querySelector('.pv i').style.width = Math.max(0, pvH[id]) / pvMax(H) * 100 + '%'; const t = el.querySelector('.pv-txt'); if (t) t.textContent = `${Math.max(0, pvH[id])}/${pvMax(H)}`; return el; };
  for (const b of e.beats) {
    if (zone) zone.innerHTML = esc(texteBeat(b, stApres));
    if (b.k === 'attaque') {
      const el = document.querySelector(`[data-ennemi="${b.e}"]`);
      if (b.r === 'ok' || b.r === 'crit') { pvE[b.e] -= b.deg; majE(b.e); if (el) { el.classList.remove('touche'); void el.offsetWidth; el.classList.add('touche'); const s = document.createElement('div'); s.className = 'entaille'; el.appendChild(s); setTimeout(() => s.remove(), 400); } flot(el, '−' + b.deg); audio.sfx.epee(); if (b.r === 'crit') { audio.sfx.critique(); vibrer([30, 20, 60]); } }
      else { flot(el, 'raté', 'rate'); audio.sfx.echec(); if (b.r === 'fumble') { pvH[b.h] -= 1; majH(b.h); } }
    } else if (b.k === 'frappe') {
      const el = document.querySelector(`[data-heros="${b.h}"]`);
      if (b.r === 'ok' || b.r === 'crit') { pvH[b.h] -= b.deg; majH(b.h); if (el) { el.classList.remove('touche'); void el.offsetWidth; el.classList.add('touche'); } flot(el, '−' + b.deg); audio.sfx.coup(); if (heroDe(avant, S.uid)?.id === b.h) { vibrer(120); const f = document.createElement('div'); f.className = 'flash-rouge'; document.body.appendChild(f); setTimeout(() => f.remove(), 700); } }
      else { flot(el, 'esquive', 'rate'); }
    } else if (b.k === 'soin' && (b.r === 'ok' || b.r === 'crit')) { pvH[b.cible] = Math.min(pvMax(avant.heros[b.cible]), Math.max(0, pvH[b.cible]) + b.n); const el = majH(b.cible); el?.classList.add('soigne'); flot(el, '+' + b.n, 'soin'); audio.sfx.soin(); }
    else if (b.k === 'objet') {
      if (b.zone && b.item !== 'anneau_braise') { avant.combat.ennemis.forEach(x => { pvE[x.id] -= b.n; majE(x.id); flot(document.querySelector(`[data-ennemi="${x.id}"]`), '−' + b.n); }); audio.sfx.coup(); }
      else if (b.item === 'anneau_braise') { Object.keys(pvH).forEach(id => { if (avant.heros[id].statut !== 'mort') { pvH[id] = Math.min(pvMax(avant.heros[id]), Math.max(0, pvH[id]) + b.n); flot(majH(id), '+' + b.n, 'soin'); } }); audio.sfx.soin(); audio.sfx.malediction(); }
      else if (b.e && b.n) { pvE[b.e] -= b.n; flot(majE(b.e), '−' + b.n); audio.sfx.coup(); }
      else if (b.cible && b.n) { pvH[b.cible] = Math.min(pvMax(avant.heros[b.cible]), Math.max(0, pvH[b.cible]) + b.n); flot(majH(b.cible), '+' + b.n, 'soin'); audio.sfx.soin(); }
      if (b.item === 'lame_veuve' || b.item === 'oeil_oracle') audio.sfx.malediction();
    } else if (b.k === 'talent') {
      audio.sfx.revelation();
      if (b.h === 'isha') avant.combat.ennemis.forEach(x => { pvE[x.id] -= 4; flot(majE(x.id), '−4'); });
      if (b.h === 'brune') Object.keys(pvH).forEach(id => { pvH[id] += 3; flot(majH(id), '+3', 'soin'); });
    } else if (b.k === 'terre') { document.querySelector(`[data-heros="${b.h}"]`)?.classList.add('terre'); vibrer(200); }
    else if (b.k === 'serment') { pvH[b.cible] = 3; const el = majH(b.cible); el?.classList.remove('terre'); el?.classList.add('soigne'); }
    else if (b.k === 'ko_e') { majE(b.e)?.classList.add('mort'); }
    else if (b.k === 'regen') { pvE[b.e] += b.n; flot(majE(b.e), '+' + b.n, 'soin'); }
    else if (b.k === 'vague') { app.classList.add('secoue'); setTimeout(() => app.classList.remove('secoue'), 500); audio.sfx.echecCritique(); }
    else if (b.k === 'adapt') {
      await sleep(400);
      audio.sfx.malediction(); vibrer([100, 60, 100]);
      await overlay(`<div class="ov-boite"><div class="petit-titre">Le boss s'adapte</div><h2 class="grand">${esc(ADAPTATIONS[b.t].nom)}</h2><div class="sous">${esc(ADAPTATIONS[b.t].texte)}</div><div class="sous" style="font-size:.9rem;opacity:.8">Changez de tactique.</div></div>`, 'adapt', 4200);
      continue;
    }
    await sleep(b.k === 'defense' ? 550 : 950);
  }
  await sleep(500);
}

// ---------------------------------------------------------------- Toasts
function toast(html, cls = '', ico = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.innerHTML = (ico ? `<span class="ico">${ico}</span>` : '') + `<span>${html}</span>`;
  $('#toasts').appendChild(t);
  while ($('#toasts').children.length > 3) $('#toasts').firstElementChild.remove();
  setTimeout(() => { t.classList.add('sortie'); setTimeout(() => t.remove(), 360); }, 3800);
}
function toastEv(e, st) {
  const H = id => esc(prenom(st.heros[id]?.nom || ''));
  switch (e.k) {
    case 'vote': if (!e.unanime) { audio.sfx.vote(); toast(e.egalite ? `<b>Égalité.</b> Le sort a tranché pour la compagnie.` : `<b>Désaccord.</b> La majorité l'emporte (${Object.keys(e.votes).length} voix).`, '', picto('talent', 22)); } break;
    case 'faction': toast(`${esc(FACTIONS[e.f].court)} : ${e.n > 0 ? 'vous estiment davantage' : 'vous en veulent'} (${signe(e.n)}).`, e.n > 0 ? 'bien' : 'mal', embleme(e.f, 26)); break;
    case 'or': if (e.n) { audio.sfx.pieces(); toast(`${signe(e.n)} couronnes chacun.`, e.n > 0 ? 'bien' : '', icone('or', 26)); } break;
    case 'objet': toast(`${H(e.hid)} reçoit <b>${esc(OBJETS[e.item].nom)}</b>.`, OBJETS[e.item].type === 'maudit' ? 'mal' : 'bien', icone(e.item, 28)); break;
    case 'xp': toast(`+${e.n} expérience pour la compagnie.`, 'bien', picto('talent', 22)); break;
    case 'quete': toast(e.etat === 'ouverte' ? `Nouvelle quête : <b>${esc(QUETES[e.id].titre)}</b> (avant le jour ${QUETES[e.id].limite}).` : e.etat === 'reussie' ? `Quête réussie : <b>${esc(QUETES[e.id].titre)}</b>.` : `${e.retard ? 'Trop tard' : 'Échec'} : <b>${esc(QUETES[e.id].titre)}</b>.`, e.etat === 'echouee' ? 'mal' : 'bien'); break;
    case 'decouverte': audio.sfx.carte(); toast(`Nouveau lieu sur la carte : <b>${esc(LIEUX[e.lieu].nom)}</b>.`, 'bien'); break;
    case 'malediction': audio.sfx.malediction(); toast(`${H(e.hid)} — ${esc(OBJETS[e.item].nom)} : « ${esc(OBJETS[e.item].stades[Math.min(5, e.n)])} » (${e.n}/${MALEDICTION_MAX}).`, 'mal', icone(e.item, 28)); break;
    case 'rumeur': toast(`${H(e.hid)} partage une rumeur : <i>${esc(RUMEURS[e.id].texte)}</i>`, '', '📜'); break;
    case 'rumeur_jouee': toast(e.vraie ? `La rumeur ${e.hid ? `de ${H(e.hid)} ` : ''}était <b>vraie</b>.` : `La rumeur ${e.hid ? `de ${H(e.hid)} ` : ''}était <b>fausse</b>…`, e.vraie ? 'bien' : 'mal', '📜'); break;
    case 'complication': toast(`<b>Complication.</b> ${H(e.hid)} : ${esc(e.t)}`, 'mal'); break;
    case 'blessure': toast(`${H(e.hid)} est blessé(e) : ${esc(e.label)}.`, 'mal'); break;
    case 'soin': audio.sfx.soin(); toast(e.hid === 'tous' ? `L'anneau soigne toute la compagnie (+${e.n}).` : `${H(e.hid)} récupère ${e.n} PV.`, 'bien'); break;
    case 'achat': audio.sfx.pieces(); toast(`${H(e.hid)} achète ${esc(OBJETS[e.item].nom)} (${e.prix}).`, '', icone(e.item, 26)); break;
    case 'progression': toast(`${H(e.hid)} progresse : ${e.c === 'pv' ? '+3 PV max' : '+1 ' + esc(ATTRS[e.c])}.`, 'bien', picto('talent', 22)); break;
    case 'don': toast(`${H(e.hid)} donne ${esc(OBJETS[e.item].nom)} à ${H(e.a)}.`, '', icone(e.item, 26)); break;
    case 'alerte': toast(`<b>${esc(e.t)}</b>`, 'mal'); break;
    case 'arrivee': toast(`${esc(st.heros[e.hid]?.nom)} rejoint la compagnie.`, 'bien'); break;
    case 'reprise': toast(`${esc(st.heros[e.hid]?.nom)} change de main.`, ''); break;
    case 'combat_fin': toast(e.gagne ? `<b>Victoire.</b> ${esc(e.titre)}` : `<b>Défaite.</b> ${esc(e.titre)}`, e.gagne ? 'bien' : 'mal', picto('attaque', 22)); break;
    case 'voyage': audio.sfx.page(); break;
  }
}

// ---------------------------------------------------------------- Rendu
function render(force) {
  if (S.animEnCours && !force && S.affiche && S.etat && S.affiche !== S.etat) { majPastille(); return; }
  const st = S.affiche;
  if (!S.backend || !S.code) return renderAccueil();
  if (!st) return renderLobby(null);
  if (st.phase === 'lobby') return renderLobby(st);
  return renderJeu(st);
}
function majPastille() { const p = document.querySelector('.pastille'); if (p) p.className = 'pastille ' + S.status; }

function renderAccueil() {
  audio.ambiance && audio.ambiance('vent');
  app.innerHTML = `<div class="accueil vue">
    <div class="accueil-art">${sceneArt('cratere')}<div class="logo"><h1>Cendrebrume</h1><p>Chroniques d'une compagnie</p></div></div>
    <div class="accueil-corps">
      ${ORNEMENT}
      <p class="muted" style="text-align:center;margin:0">Un jeu de rôle coopératif pour 1 à 4 joueurs, chacun sur son téléphone. L'application est votre maître du jeu.</p>
      <div class="champ"><label for="nom">Ton nom</label><input id="nom" maxlength="20" autocomplete="nickname" value="${esc(S.nom)}" placeholder="Comment t'appelle-t-on ?"></div>
      <button class="btn btn-braise btn-plein" id="creer">Fonder une compagnie</button>
      <div class="separateur">ou</div>
      <div class="champ"><label for="code">Code de la compagnie</label><input id="code" class="code-input" maxlength="8" value="${esc(S.code)}" placeholder="XXXXXX" autocapitalize="characters"></div>
      <button class="btn btn-plein" id="rejoindre">Rejoindre</button>
      ${modeLocal ? `<p class="muted" style="font-size:.85rem;text-align:center">Mode test : synchronisation entre onglets de ce navigateur uniquement.</p>` : ''}
    </div>
    <div class="pied">Version ${VERSION}</div></div>`;
  const nom = () => { const v = $('#nom').value.trim(); if (!v) { $('#nom').focus(); toast('Choisis un nom pour ton personnage-joueur.'); return null; } S.nom = v; localStorage.setItem(LS.nom, v); return v; };
  $('#creer').onclick = async () => {
    if (!nom()) return; audio.deverrouiller();
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let code = ''; const r = crypto.getRandomValues(new Uint8Array(6)); r.forEach(x => { code += A[x % A.length]; });
    S.prefs.voix = S.prefs.voix || audio.voixDisponible(); sauverPrefs();
    await rejoindrePartie(code);
    const st = nouvellePartie(code + ':' + Date.now());
    S.backend.ecrireMeta({ cree: Date.now(), version: VERSION });
    S.backend.ecrireEtat(JSON.stringify(st), st.rev);
  };
  $('#rejoindre').onclick = () => { if (!nom()) return; const c = $('#code').value.trim().toUpperCase(); if (c.length < 6) { toast('Le code fait 6 caractères.'); return; } audio.deverrouiller(); rejoindrePartie(c); };
}

function renderLobby(st) {
  const moiJ = S.joueurs.find(j => j.uid === S.uid);
  const prisPar = {};
  S.joueurs.slice().sort((a, b) => (a.rejoint || 0) - (b.rejoint || 0)).forEach(j => { if (j.hid && !prisPar[j.hid] && S.actifs.has(j.uid)) prisPar[j.hid] = j; });
  const presentsJ = S.joueurs.filter(j => S.actifs.has(j.uid));
  const prets = presentsJ.every(j => j.hid && prisPar[j.hid]?.uid === j.uid);
  const lien = location.origin + location.pathname + '?partie=' + S.code + (params.get('local') === '1' ? '&local=1' : '');
  app.innerHTML = `<div class="lobby vue">
    ${S.ui.erreur ? `<div class="bandeau-erreur">${esc(S.ui.erreur)}</div>` : ''}
    <div class="parchemin code-partie">${coins()}<div class="petit-titre">Code de la compagnie</div><div class="code">${esc(S.code)}</div><p class="muted" style="margin:4px 0 12px">Les autres joueurs entrent ce code sur leur téléphone.</p><button class="btn btn-discret" id="partager" style="color:#3a2410;border-color:#8a6a3a">Partager le lien</button></div>
    <div class="joueurs-lobby">${presentsJ.map(j => `<span class="joueur-lobby">${j.hid ? av(j.hid) : '<span class="avatar"></span>'}${esc(j.nom || 'Voyageur')}${j.uid === S.uid ? ' (toi)' : ''}</span>`).join('') || '<span class="muted">En attente des joueurs…</span>'}</div>
    <div style="text-align:center"><div class="petit-titre">Choisis ton personnage</div>${ORNEMENT}</div>
    <div class="galerie">${HEROS_DEPART.concat(['tessa', 'ruben', 'brune']).map(hid => {
      const H = HEROS[hid]; const p = prisPar[hid]; const mien = moiJ?.hid === hid && p?.uid === S.uid; const pris = p && p.uid !== S.uid;
      return `<button class="carte-choix ${mien ? 'choisi' : ''} ${pris ? 'pris' : ''}" data-hid="${hid}" ${pris ? 'disabled' : ''}>
        ${av(hid)}<div><h3>${esc(H.nom)}</h3><div class="titre-h">${esc(H.titre)}, ${H.age} ans</div><p>${esc(H.public)}</p>
        <div class="attrs">${Object.entries(H.attrs).map(([a, v]) => `<span>${esc(ATTRS[a].slice(0, 3).toUpperCase())} <b>${signe(v)}</b></span>`).join('')}<span>PV <b>${H.pv}</b></span></div></div>
        ${pris ? `<span class="pris-par tag">${esc(p.nom)}</span>` : mien ? `<span class="pris-par tag" style="background:var(--or);color:#2a1206">Toi</span>` : ''}</button>`;
    }).join('')}</div>
    <p class="muted" style="text-align:center;font-size:.95rem">Ton secret et ton talent caché ne s'afficheront que sur ton téléphone, une fois la partie lancée.</p>
    <button class="btn btn-braise btn-plein" id="lancer" ${prets && presentsJ.length && st ? '' : 'disabled'}>${prets ? "Commencer l'aventure" : 'Chacun choisit son personnage…'}</button>
    <button class="btn btn-discret" id="quitter">Changer de compagnie</button>
    <div class="pied">Version ${VERSION} · ${modeLocal ? 'mode test local' : 'en ligne'}</div></div>`;
  app.querySelectorAll('.carte-choix').forEach(b => b.onclick = () => { audio.deverrouiller(); audio.sfx.page(); S.backend.ecrireJoueur({ hid: b.dataset.hid, nom: S.nom }); const d = S.docs.get('j_' + S.uid); if (d) d.hid = b.dataset.hid; render(); });
  $('#partager').onclick = () => partager(lien);
  $('#quitter').onclick = quitter;
  $('#lancer').onclick = () => {
    if (!st) return;
    audio.deverrouiller();
    const js = presentsJ.map(j => ({ uid: j.uid, nom: j.nom, hid: j.hid }));
    const n = demarrer(st, js, Date.now());
    S.backend.ecrireEtat(JSON.stringify(n), n.rev);
    recevoirEtat(n);
  };
}
function partager(lien) {
  if (navigator.share) navigator.share({ title: 'Cendrebrume', text: `Rejoins ma compagnie : code ${S.code}`, url: lien }).catch(() => {});
  else { navigator.clipboard?.writeText(lien); toast('Lien copié.'); }
}
function quitter() {
  if (S.backend) S.backend.fermer();
  clearInterval(S.hb); clearInterval(S.th);
  S.backend = null; S.etat = null; S.affiche = null; S.lastEv = null; S.rev = -1; S.code = '';
  localStorage.removeItem(LS.code); history.replaceState(null, '', location.pathname + (params.get('local') === '1' ? '?local=1' : ''));
  audio.taire(); render();
}

// ---------------------------------------------------------------- Jeu
const ICONES_ONGLETS = {
  recit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M18 20a2 2 0 0 0 2-2V8M8 9h6M8 13h6"/></svg>`,
  carte: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>`,
  fiche: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>`,
  compagnie: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>`,
  journal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3h12v18l-6-3-6 3z"/></svg>`
};
function ambianceDe(st) {
  const a = st.attente;
  if (st.phase === 'fin') return st.fin?.id === 'nuit' ? 'vent' : 'cratere';
  if (a?.type === 'combat' || (a?.type === 'lecture' && a.ensuite === 'combat')) return st.combat?.finale || SCENES[st.sceneId]?.combat?.finale ? 'boss' : 'combat';
  if (['veillee', 'rumeurs', 'progression', 'chapitre'].includes(a?.type)) return 'taverne';
  const sc = SCENES[st.sceneId];
  if (sc?.ambiance && sc.ambiance !== 'combat') return sc.ambiance;
  if (st.sceneId === 'taverne' || st.sceneId?.startsWith('taverne') || st.sceneId === 'bagarre_fin') return 'taverne';
  return LIEUX[st.lieu]?.ambiance || 'vent';
}
function renderJeu(st) {
  audio.ambiance(ambianceDe(st));
  const h = moi();
  const sc = SCENES[st.sceneId] || {};
  narrer(st, sc);
  const nuit = Math.min(100, (st.jour - 1) / (NUIT_LONGUE - 1) * 100);
  const reste = NUIT_LONGUE - st.jour;
  const scroll = window.scrollY;
  const memeVue = S.ui.vueRendue === S.tab + ':' + st.step;
  const ch = CHAPITRES[st.chapitre];
  const badges = { fiche: !!(st.attente?.secrets || []).includes(h?.id) || st.attente?.type === 'rumeurs' || (st.attente?.type === 'progression' && h?.ups), carte: st.attente?.type === 'voyage' && S.tab !== 'carte' };
  let corps = '';
  try {
    corps = S.tab === 'carte' ? vueCarte(st) : S.tab === 'fiche' ? vueFiche(st) : S.tab === 'compagnie' ? vueCompagnie(st) : S.tab === 'journal' ? vueJournal(st) : vueRecit(st);
  } catch (e) { console.error(e); corps = `<div class="bandeau-erreur">Erreur d'affichage : ${esc(e.message)}</div>`; }
  app.innerHTML = `
    <header class="barre-haut">
      <div class="chap"><div class="petit-titre">${esc(st.phase === 'fin' ? 'Épilogue' : ch.sous)}</div><div class="nom-chap">${esc(st.phase === 'fin' ? FINS[st.fin.id].titre : ch.titre)}</div></div>
      <div class="sablier"><div class="jour">Jour ${st.jour}<small>${reste > 0 ? `Nuit longue : ${reste} j` : 'La Nuit est là'}</small></div><div class="jauge-nuit" title="Avancée vers la Nuit longue"><i style="width:${nuit}%"></i></div></div>
      <span class="pastille ${S.status}" title="Connexion"></span>
      <button class="btn-icone" id="btn-reglages" aria-label="Réglages"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg></button>
    </header>
    ${S.ui.erreur ? `<div class="bandeau-erreur">${esc(S.ui.erreur)}</div>` : ''}
    <main class="vue ${memeVue ? '' : 'nouvelle'}" style="${memeVue ? 'animation:none' : ''}">${corps}</main>
    <nav class="onglets">${['recit', 'carte', 'fiche', 'compagnie', 'journal'].map(t => `<button class="onglet ${S.tab === t ? 'actif' : ''}" data-tab="${t}">${ICONES_ONGLETS[t]}<span>${{ recit: 'Récit', carte: 'Carte', fiche: 'Fiche', compagnie: 'Compagnie', journal: 'Journal' }[t]}</span>${badges[t] ? '<i class="badge"></i>' : ''}</button>`).join('')}</nav>
    ${S.ui.reglages ? vueReglages(st) : ''}
    ${S.ui.maj ? `<div class="bandeau-maj"><span>Nouvelle version ${esc(S.ui.maj)} prête.</span><button class="btn btn-discret" id="maj">Mettre à jour</button></div>` : ''}`;
  if (memeVue) window.scrollTo(0, scroll);
  S.ui.vueRendue = S.tab + ':' + st.step;
  brancher(st);
}

function narrer(st, sc) {
  const id = st.phase === 'fin' ? 'fin:' + st.fin.id : st.sceneId + ':' + st.step;
  if (S.ui.scene === st.sceneId && st.phase !== 'fin') return;
  if (S.ui.scene === id) return;
  const nouvelle = S.ui.scene !== null;
  S.ui.scene = st.phase === 'fin' ? id : st.sceneId;
  if (!nouvelle && !S.ui.premiereNarration) { S.ui.premiereNarration = true; }
  if (st.phase === 'fin') audio.raconter(FINS[st.fin.id].titre + '. ' + FINS[st.fin.id].texte(st));
  else audio.raconter((sc.titre || '') + '. ' + texteScene(st, sc));
}

// ---------- Récit
function vueRecit(st) {
  if (st.phase === 'fin') return vueFin(st);
  const a = st.attente || {};
  const h = moi();
  if (!h && !st.ombres.includes(S.uid) && a.type !== 'releve') return vuePrendrePlace(st);
  if (a.type === 'combat') return vueCombat(st);
  if (a.type === 'veillee') return vueVeillee(st);
  if (a.type === 'progression') return vueProgression(st);
  if (a.type === 'rumeurs') return vueRumeurs(st);
  if (a.type === 'marchand') return vueMarchand(st);
  if (a.type === 'chapitre') return vueChapitre(st);
  if (a.type === 'releve') return vueReleve(st);
  const sc = SCENES[st.sceneId] || {};
  const artKey = sc.art || LIEUX[st.lieu]?.art || 'carte';
  const texte = texteScene(st, sc);
  let action = '';
  if (a.type === 'lecture') action = zoneLecture(st, a);
  else if (a.type === 'choix') action = zoneChoix(st, a, sc);
  else if (a.type === 'voyage') action = zoneVoyage(st, a);
  else if (a.type === 'jet') action = zoneJet(st, a);
  else if (a.type === 'relance') action = zoneRelance(st, a);
  return `<div class="art-wrap">${artCache(artKey)}<span class="lieu-nom">${esc(LIEUX[st.lieu]?.nom || '')}</span>${audio.voixDisponible() ? `<button class="voix-btn ambiance-btn" id="relire">${S.prefs.voix ? '◉ Conteur' : '○ Conteur'}</button>` : ''}</div>
    <article class="recit"><h2>${esc(sc.titre || '')}</h2>${ORNEMENT}<div class="texte">${paragraphes(texte)}</div>
    ${sc.prive && h ? introPrivee(h) : ''}
    ${secretPrive(st, a, sc)}
    </article>
    <section class="zone-action">${action}</section>`;
}
function artCache(k) { if (S.ui.artKey !== k) { S.ui.artKey = k; S.ui.artHtml = sceneArt(k); } return S.ui.artHtml; }
function introPrivee(h) {
  const H = HEROS[h.id];
  return `<div class="parchemin cache-secret" style="margin-top:14px">${coins()}<div class="voile" data-voile><div><span class="cire">✦</span>Pour tes yeux seulement<br><small style="letter-spacing:.1em">Maintiens le doigt pour lire</small></div></div>
    <div class="petit-titre">${esc(H.nom)} · ${esc(H.titre)}</div><p style="font-style:italic;margin:8px 0">${esc(H.intro)}</p><h3 style="font-size:.95rem;margin-top:10px">Ton secret : ${esc(H.secret.titre)}</h3><p style="margin:6px 0 0">${esc(H.secret.texte)}</p>
    <p class="muted" style="margin:8px 0 0;font-size:.9rem">Ton talent caché se révélera de lui-même, au bon moment.</p></div>`;
}
function secretPrive(st, a, sc) {
  const h = moi(); if (!h || !(a.secrets || []).includes(h.id)) return '';
  const sec = sc.secret?.[h.id]; if (!sec) return '';
  const mon = mesInputs().secret;
  return `<div class="parchemin secret-prive cache-secret" style="margin-top:14px">${coins()}<div class="voile" data-voile><div><span class="cire">!</span>Choix secret<br><small style="letter-spacing:.1em">Maintiens le doigt pour lire</small></div></div>
    <div class="entete"><span class="cire" style="width:40px;height:40px">✦</span><div><div class="petit-titre">Rien que pour toi</div><b>${esc(HEROS[h.id].secret.titre)}</b></div></div>
    <p>${esc(sec.t)}</p><div class="options-secret">${sec.options.map(o => `<button class="btn-encre ${mon === o.id ? 'choisi' : ''}" data-secret="${o.id}">${esc(o.t)}</button>`).join('')}</div>
    <p class="muted" style="font-size:.85rem;margin:8px 0 0">Personne d'autre ne voit ce choix.</p></div>`;
}
function suiviJoueurs(st, champ, liste) {
  const ids = liste || vivants(st).map(x => x.id);
  return `<div class="avatars">${ids.map(hid => { const u = uidDe(st, hid); const fait = u && inputsDe(u, st)[champ] !== undefined; const abs = !u || !S.actifs.has(u); return av(hid, fait ? 'fait' : abs ? 'absent' : 'attend', st); }).join('')}</div>`;
}
function boutonForcer(st) {
  const depuis = st.attente?.depuis || 0;
  if (Date.now() - depuis < DELAI_FORCER) { setTimeout(() => render(), DELAI_FORCER - (Date.now() - depuis) + 300); return ''; }
  return `<button class="btn btn-discret forcer" id="forcer">Continuer sans attendre les autres</button>`;
}
function zoneLecture(st, a) {
  const fait = mesInputs().pret;
  const tous = vivants(st).filter(x => x.uid && S.actifs.has(x.uid));
  const manque = tous.filter(x => !inputsDe(x.uid, st).pret);
  return `<button class="btn btn-braise btn-plein" id="pret" ${fait ? 'disabled' : ''}>${a.ensuite === 'combat' ? 'Aux armes !' : fait ? 'Prêt' : 'Continuer'}</button>
    ${suiviJoueurs(st, 'pret')}
    ${fait && manque.length ? `<div class="attente-autres">On attend ${manque.map(x => esc(prenom(x.nom))).join(', ')}…</div>${boutonForcer(st)}` : ''}`;
}
function zoneChoix(st, a, sc) {
  const opts = chosesVisibles(st, sc);
  const mon = mesInputs().choix;
  const votes = {};
  vivants(st).forEach(x => { if (!x.uid) return; const c = inputsDe(x.uid, st).choix; if (c) (votes[c] = votes[c] || []).push(x.id); });
  const manque = vivants(st).filter(x => x.uid && S.actifs.has(x.uid) && !inputsDe(x.uid, st).choix);
  return `<div class="petit-titre" style="text-align:center">Que fait la compagnie ?</div>
    <div class="options">${opts.map((o, i) => {
      const r = o.rumeur ? vivants(st).find(x => x.rumeurs.includes(o.rumeur)) : null;
      return `<button class="option ${mon === o.id ? 'choisi' : ''}" data-choix="${o.id}"><span class="num">${romain(i)}</span><span><span class="lib">${esc(o.t)}</span>
      <span class="meta">${o.jet ? `<span class="tag jet">${picto('talent', 12)} ${esc(ATTRS[o.jet.attr])} · ${o.jet.dd}${o.jet.qui === 'tous' ? ' · tous' : ''}</span>` : ''}${r ? `<span class="tag rumeur">📜 rumeur de ${esc(prenom(r.nom))}</span>` : ''}</span></span>
      ${votes[o.id] ? `<span class="votes">${votes[o.id].map(hid => av(hid, '', st)).join('')}</span>` : ''}</button>`;
    }).join('')}</div>
    <p class="muted" style="text-align:center;font-size:.9rem;margin:0">Chacun vote. En cas de désaccord, la majorité l'emporte ; en cas d'égalité, le sort tranche.</p>
    ${suiviJoueurs(st, 'choix')}
    ${mon && manque.length ? boutonForcer(st) : ''}`;
}
function zoneVoyage(st, a) {
  const mon = mesInputs().choix;
  const votes = {};
  vivants(st).forEach(x => { if (!x.uid) return; const c = inputsDe(x.uid, st).choix; if (c) (votes[c] = votes[c] || []).push(x.id); });
  const manque = vivants(st).filter(x => x.uid && S.actifs.has(x.uid) && !inputsDe(x.uid, st).choix);
  return `<div class="carte-cadre" id="carte-voyage">${carteEtat(st, a.options, true)}</div>
    <div class="petit-titre" style="text-align:center;margin-top:6px">Où va la compagnie ?</div>
    <div class="options">${a.options.map((o, i) => {
      const id = o.id + (o.cretes ? ':cretes' : '');
      const L = LIEUX[o.id]; const q = Object.entries(QUETES).find(([k, v]) => v.lieu === o.id && st.quetes[k]?.etat === 'ouverte');
      const vu = st.visites.includes(o.id);
      return `<button class="option ${mon === id ? 'choisi' : ''}" data-choix="${id}"><span class="num">${o.cretes ? o.annonce : o.jours}j</span><span><span class="lib">${esc(L.nom)}${o.cretes ? ' — par le chemin des crêtes' : ''}</span>
        <span class="meta">${vu ? '<span class="tag">déjà visité</span>' : ''}${q ? `<span class="tag" style="color:#ffb08a;border-color:#a8322a">${esc(QUETES[q[0]].titre)} · avant le jour ${QUETES[q[0]].limite}</span>` : ''}${lieuMarchand(st.jour + (o.cretes ? 3 : o.jours)) === o.id ? '<span class="tag">colporteur</span>' : ''}${o.cretes ? '<span class="tag rumeur">📜 rumeur</span>' : ''}</span>
        <span class="muted" style="display:block;font-size:.88rem;margin-top:4px">${esc(L.desc)}</span></span>${votes[id] ? `<span class="votes">${votes[id].map(hid => av(hid, '', st)).join('')}</span>` : ''}</button>`;
    }).join('')}</div>
    ${suiviJoueurs(st, 'choix')}${mon && manque.length ? boutonForcer(st) : ''}`;
}
function zoneJet(st, a) {
  const h = moi();
  const moiLance = a.qui === 'tous' ? !!h : h && h.id === a.hid;
  const fait = Number.isInteger(mesInputs().jet);
  const lanceur = st.heros[a.hid];
  const lib = a.mode === 'mort' ? 'Jet contre la mort — 8 ou plus pour survivre' : `${ATTRS[a.attr]} ${signe(attr(lanceur, a.attr))} contre <b>${a.dd}</b>`;
  if (moiLance && !fait) return `<div class="lancer"><div class="petit-titre">${a.mode === 'mort' ? 'Entre la vie et la mort' : 'À toi de lancer'}</div>${de20('?')}<div class="cible">${a.qui === 'tous' ? `Tout le monde lance · ${ATTRS[a.attr]} contre <b>${a.dd}</b>` : lib}</div><button class="btn btn-braise btn-plein" id="lancer-de">Lancer le dé</button></div>`;
  return `<div class="lancer"><div class="petit-titre">${a.qui === 'tous' ? 'Toute la compagnie lance' : `${esc(prenom(lanceur?.nom))} ${a.mode === 'mort' ? 'lutte contre la mort' : 'va lancer le dé'}`}</div>${a.qui === 'tous' ? suiviJoueurs(st, 'jet') : av(a.hid, '', st)}<div style="opacity:.6">${de20('…')}</div><div class="cible">${a.qui === 'tous' ? `${ATTRS[a.attr]} contre <b>${a.dd}</b>` : lib}</div>${(a.qui === 'tous' ? fait : true) ? boutonForcer(st) : ''}</div>`;
}
function zoneRelance(st, a) {
  const h = moi();
  if (!h || h.id !== a.porteur) return `<div class="attente-autres">${esc(prenom(st.heros[a.porteur].nom))} hésite à utiliser l'Œil de l'Oracle…</div>${boutonForcer(st)}`;
  const n = h.malediction.oeil_oracle || 0;
  return `<div class="parchemin">${coins()}<div class="entete" style="display:flex;gap:12px;align-items:center">${icone('oeil_oracle', 54)}<div><div class="petit-titre">L'œil cligne</div><b>Relancer ce jet raté ?</b></div></div><p>L'Œil de verre peut changer le destin. Malédiction actuelle : ${n}/${MALEDICTION_MAX} — « ${esc(OBJETS.oeil_oracle.stades[Math.min(5, n + 1)])} » au prochain usage.</p>
    <div style="display:grid;gap:8px"><button class="btn-encre" data-relance="oui">Oui, relancer (malédiction +1)</button><button class="btn-encre" data-relance="non">Non, accepter l'échec</button></div></div>`;
}
function vuePrendrePlace(st) {
  const libres = Object.values(st.heros).filter(x => x.statut !== 'mort' && (!x.uid || !S.actifs.has(x.uid)));
  const nouveaux = relevesDispo(st);
  return `<div class="lobby"><div style="text-align:center"><div class="petit-titre">La compagnie est déjà en route</div>${ORNEMENT}<p class="muted">Reprends un personnage dont le joueur est absent, ou rejoins avec un nouveau.</p></div>
    <div class="galerie">${libres.map(x => `<button class="carte-choix" data-rejoindre="${x.id}">${av(x.id, '', st)}<div><h3>${esc(x.nom)}</h3><div class="titre-h">Reprendre ce personnage</div><p>Niveau ${x.niveau} · ${x.pv}/${pvMax(x)} PV</p></div></button>`).join('')}
    ${nouveaux.map(hid => `<button class="carte-choix" data-rejoindre="${hid}">${av(hid, '', st)}<div><h3>${esc(HEROS[hid].nom)}</h3><div class="titre-h">${esc(HEROS[hid].titre)} — nouveau</div><p>${esc(HEROS[hid].public)}</p></div></button>`).join('')}</div></div>`;
}

// ---------- Combat
function vueCombat(st) {
  const C = st.combat; const h = moi();
  const mon = mesInputs().action;
  const peutAgir = h && h.statut === 'ok';
  const ui = S.ui.action && S.ui.action.tour === C.tour ? S.ui.action : (S.ui.action = { tour: C.tour, a: null, cible: null, objet: null });
  const ennemisV = C.ennemis.filter(e => e.pv > 0);
  const actions = [
    ['attaque', 'Attaquer', `${ATTRS[HEROS[h?.id]?.arme] || ''}`],
    ['defense', 'Protéger', 'un allié'],
    ['ruse', 'Exposer', 'Agilité'],
    ['soin', 'Soigner', 'Esprit'],
    ['talent', 'Talent', h?.talent ? (C.talents.includes(h.id) ? 'déjà utilisé' : HEROS[h.id].talent.nom) : 'caché'],
    ['objet', 'Objet', `${h?.sac.filter(i => OBJETS[i].type !== 'permanent').length || 0} dans le sac`]
  ];
  const besoinCible = { attaque: 'e', ruse: 'e', defense: 'h', soin: 'h', talent: h?.id === 'maelis' || h?.id === 'tessa' ? 'e' : null, objet: null };
  let cibleBloc = '';
  if (peutAgir && !mon && ui.a) {
    let type = besoinCible[ui.a];
    if (ui.a === 'objet') {
      const objs = [...new Set(h.sac.filter(i => OBJETS[i].type !== 'permanent'))];
      cibleBloc += `<div class="choix-cible"><span class="petit-titre">Quel objet ?</span><div class="liste">${objs.map(i => `<button class="chip ${ui.objet === i ? 'choisi' : ''}" data-objet="${i}">${esc(OBJETS[i].nom)}${OBJETS[i].type === 'maudit' ? ` (${h.malediction[i] || 0}/${MALEDICTION_MAX})` : ''}</button>`).join('') || '<span class="muted">Sac vide.</span>'}</div></div>`;
      if (ui.objet) type = ['potion', 'bandages', 'fiole_aube'].includes(ui.objet) ? 'h' : ['sel', 'lame_veuve', 'oeil_oracle'].includes(ui.objet) ? 'e' : null;
    }
    if (type === 'e') cibleBloc += `<div class="choix-cible"><span class="petit-titre">Quelle cible ?</span><div class="liste">${ennemisV.map(e => `<button class="chip ${ui.cible === e.id ? 'choisi' : ''}" data-cible="${e.id}">${esc(e.nom)}</button>`).join('')}</div></div>`;
    if (type === 'h') cibleBloc += `<div class="choix-cible"><span class="petit-titre">Quel allié ?</span><div class="liste">${vivants(st).map(x => `<button class="chip ${ui.cible === x.id ? 'choisi' : ''}" data-cible="${x.id}">${esc(prenom(x.nom))}${x.statut === 'terre' ? ' (à terre)' : ` (${x.pv})`}</button>`).join('')}</div></div>`;
    const pret = ui.a && (!type || ui.cible) && (ui.a !== 'objet' || ui.objet);
    cibleBloc += `<button class="btn btn-braise btn-plein valider-action" id="valider-action" ${pret ? '' : 'disabled'}>Valider en secret</button>`;
  }
  const manque = debout(st).filter(x => x.uid && S.actifs.has(x.uid) && !inputsDe(x.uid, st).action);
  return `<div class="arene">
    <div class="arene-titre"><div class="petit-titre">Combat · tour ${C.tour}</div><h2>${esc(C.titre)}</h2></div>
    <div class="ennemis">${C.ennemis.map(e => `<div class="ennemi ${e.boss && C.ennemis.length === 1 ? 'boss' : ''} ${e.pv <= 0 ? 'mort' : ''} ${ui.cible === e.id && besoinCible[ui.a] === 'e' ? 'cible-ok' : ''}" data-ennemi="${e.id}">${ennemiArtCache(e.art)}<div class="infos"><div class="nom">${esc(e.nom)}</div><div class="pv"><i style="width:${Math.max(0, e.pv) / e.pvMax * 100}%"></i></div></div></div>`).join('')}</div>
    ${C.adapt.length ? `<div class="adapts">${C.adapt.map(t => `<span class="tag" title="${esc(ADAPTATIONS[t].texte)}">${esc(ADAPTATIONS[t].nom)}</span>`).join('')}</div>` : ''}
    <div class="beat-texte" id="beat">${peutAgir ? (mon ? 'Action choisie. On attend les autres…' : 'Choisis ton action. Les autres ne la verront qu\'à la résolution.') : h?.statut === 'terre' ? 'Tu es à terre. Tes compagnons peuvent te soigner.' : 'La compagnie se bat.'}</div>
    <div class="compagnie-combat">${Object.values(st.heros).filter(x => x.statut !== 'mort').map(x => `<div class="heros-mini ${x.uid === S.uid ? 'moi' : ''} ${x.statut === 'terre' ? 'terre' : ''}" data-heros="${x.id}">${av(x.id, x.uid && inputsDe(x.uid, st).action ? 'fait' : '', st)}<div class="n">${esc(prenom(x.nom))}</div><div class="pv heros ${x.pv < pvMax(x) / 3 ? 'bas' : ''}"><i style="width:${Math.max(0, x.pv) / pvMax(x) * 100}%"></i></div><div class="pv-txt">${Math.max(0, x.pv)}/${pvMax(x)}</div></div>`).join('')}</div>
    ${peutAgir && !mon ? `<div class="actions">${actions.map(([k, l, s]) => `<button class="action ${ui.a === k ? 'choisi' : ''}" data-action="${k}" ${(k === 'talent' && (!h.talent || C.talents.includes(h.id))) || (k === 'objet' && !h.sac.some(i => OBJETS[i].type !== 'permanent')) ? 'disabled' : ''}>${picto(k, 26)}<span>${l}</span><small>${esc(s)}</small></button>`).join('')}</div>${cibleBloc}` : ''}
    ${mon && manque.length ? `<div class="attente-autres" style="margin-top:10px">On attend ${manque.map(x => esc(prenom(x.nom))).join(', ')}…</div>${boutonForcer(st)}` : ''}
  </div>`;
}
const cacheE = {};
function ennemiArtCache(k) { return cacheE[k] || (cacheE[k] = ennemiArt(k)); }

// ---------- Veillée et chapitres
function feuCamp() { return `<div class="veillee-art"><div class="lueur"></div><div class="feu-camp"><div class="buches"></div><div class="flamme1"></div><div class="flamme2"></div><div class="flamme3"></div></div></div>`; }
function vueVeillee(st) {
  const a = st.attente; const fait = mesInputs().pret;
  return `${feuCamp()}<article class="recit" style="margin-top:0"><div class="petit-titre" style="text-align:center">Fin du ${esc(CHAPITRES[a.chap].sous.toLowerCase())}</div><h2 style="text-align:center">La veillée</h2>${ORNEMENT}
    <div class="texte"><p>La compagnie s'arrête pour la nuit autour d'un feu. On panse les plaies, on compte les morts, on écoute les voyageurs. Les blessures deviennent des cicatrices ; ce que vous avez vécu vous a changés.</p></div>
    <div class="parchemin bilan">${coins()}${(a.bilan || []).map(b => `<div class="bilan-ligne">${av(b.hid, '', st)}<div><b>${esc(st.heros[b.hid]?.nom)}</b>${b.lignes.map(l => `<div style="font-size:.95rem">${esc(l)}</div>`).join('')}${st.heros[b.hid]?.ups ? `<div class="or" style="color:#7a2a1a;font-weight:600">Passe au niveau ${st.heros[b.hid].niveau} !</div>` : ''}</div></div>`).join('')}</div>
    <p class="muted" style="text-align:center;font-size:.95rem">C'est un bon moment pour faire une pause, ou pour s'arrêter là ce soir : la partie reprendra au même endroit avec le code <b class="or">${esc(S.code)}</b>.</p></article>
    <section class="zone-action"><button class="btn btn-braise btn-plein" id="pret" ${fait ? 'disabled' : ''}>${fait ? 'Prêt' : 'Écouter les rumeurs'}</button>${suiviJoueurs(st, 'pret')}${fait ? boutonForcer(st) : ''}</section>`;
}
function vueProgression(st) {
  const h = moi();
  if (!h || !h.ups) return `${feuCamp()}<div class="zone-action"><div class="attente-autres">Certains compagnons progressent…</div>${suiviJoueurs(st, 'up', vivants(st).filter(x => x.ups).map(x => x.id))}${boutonForcer(st)}</div>`;
  if (mesInputs().up) return `${feuCamp()}<div class="zone-action"><div class="attente-autres">Choix enregistré.</div>${boutonForcer(st)}</div>`;
  const ups = S.ui.ups.slice(0, h.ups);
  const opts = [['for', 'Force'], ['agi', 'Agilité'], ['esp', 'Esprit'], ['cha', 'Charisme'], ['pv', '+3 PV max']];
  return `${feuCamp()}<article class="recit" style="margin-top:0"><h2 style="text-align:center">Niveau ${h.niveau}</h2>${ORNEMENT}<p class="muted" style="text-align:center">Choisis ${h.ups > 1 ? h.ups + ' améliorations' : 'une amélioration'} (${ups.length}/${h.ups}).</p></article>
    <section class="zone-action"><div class="options">${opts.map(([k, l]) => `<button class="option ${ups.includes(k) ? 'choisi' : ''}" data-up="${k}" ${k !== 'pv' && h.attrs[k] >= 4 ? 'disabled' : ''}><span class="num">${k === 'pv' ? '♥' : signe(h.attrs[k])}</span><span class="lib">${k === 'pv' ? l : `+1 ${l} (${signe(h.attrs[k])} → ${signe(h.attrs[k] + 1)})`}</span></button>`).join('')}</div>
    <button class="btn btn-braise btn-plein" id="valider-ups" ${ups.length === h.ups ? '' : 'disabled'}>Valider</button></section>`;
}
function vueRumeurs(st) {
  const h = moi(); const fait = mesInputs().rumeur;
  const rid = h?.rumeurs[h.rumeurs.length - 1];
  return `${feuCamp()}<article class="recit" style="margin-top:0"><h2 style="text-align:center">Rumeurs de taverne</h2>${ORNEMENT}<p class="muted" style="text-align:center">Un voyageur t'a glissé quelque chose à l'oreille. Vraie ou fausse ? Personne ne le sait. Tu peux la partager à la table, ou la garder pour toi.</p></article>
    <section class="zone-action">${rid ? `<div class="parchemin cache-secret">${coins()}<div class="voile" data-voile><div><span class="cire">📜</span>Rumeur privée<br><small style="letter-spacing:.1em">Maintiens le doigt pour lire</small></div></div><p class="rumeur-carte" style="font-size:1.15rem;margin:0">${esc(RUMEURS[rid].texte)}</p></div>` : '<p class="muted">Aucune rumeur pour toi ce soir.</p>'}
    ${h && !fait ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn" data-rumeur="partager">La partager</button><button class="btn" data-rumeur="garder">La garder</button></div>` : fait ? `<div class="attente-autres">${fait === 'partager' ? 'Rumeur partagée.' : 'Tu gardes la rumeur pour toi.'}</div>` : ''}
    ${suiviJoueurs(st, 'rumeur')}${fait ? boutonForcer(st) : ''}</section>`;
}
function vueChapitre(st) {
  const c = CHAPITRES[st.attente.chap]; const fait = mesInputs().pret;
  return `<div class="art-wrap">${artCache(st.attente.chap === 3 ? 'col' : 'pont')}</div><div class="chapitre-carte"><div class="petit-titre">${esc(c.sous)}</div>${ORNEMENT}<h2>${esc(c.titre)}</h2>${ORNEMENT}<p class="muted">Jour ${st.jour} · ${NUIT_LONGUE - st.jour > 0 ? `${NUIT_LONGUE - st.jour} jours avant la Nuit longue` : 'La Nuit longue est tombée'}</p></div>
    <section class="zone-action"><button class="btn btn-braise btn-plein" id="pret" ${fait ? 'disabled' : ''}>${fait ? 'Prêt' : 'Reprendre la route'}</button>${suiviJoueurs(st, 'pret')}${fait ? boutonForcer(st) : ''}</section>`;
}
function vueMarchand(st) {
  const h = moi(); const fait = mesInputs().achats;
  const stock = stockMarchand(st);
  const panier = S.ui.panier.filter(i => stock.includes(i));
  const total = panier.reduce((s, i) => s + prixMarchand(st, i), 0);
  const mult = LIEUX[st.lieu]?.prix || 1;
  return `<div class="art-wrap">${artCache(LIEUX[st.lieu]?.art || 'carte')}</div>
    <article class="recit"><h2>${esc(MARCHAND.nom)}</h2>${ORNEMENT}<div class="texte"><p>Une carriole bariolée, un âne qui a l'air d'en savoir long, et un petit homme qui sourit avec trop de dents. « Tout se trouve chez Zéphyrin. Les prix ? Ça dépend d'où l'on est${mult > 1.05 ? ' — et ici, c\'est loin de tout' : mult < .95 ? ' — ici, on troque à bon compte' : ''}. »</p></div></article>
    <section class="zone-action">${h && !fait ? `<div class="parchemin">${coins()}<div class="bourse"><span>Ta bourse</span><span>${icone('or', 22)} ${h.or - total} / ${h.or}</span></div>
      <div class="boutique" style="margin-top:12px">${stock.map(i => { const p = prixMarchand(st, i); const dans = panier.includes(i); const u = OBJETS[i].unique; return `<button class="article ${u ? 'unique' : ''} ${dans ? 'dans-panier' : ''}" data-article="${i}" ${!dans && h.or - total < p ? 'disabled' : ''}>${icone(i, 44)}<span><b>${esc(OBJETS[i].nom)}</b>${u ? ' <span class="tag" style="color:#7a4a10;border-color:#b9853a">unique</span>' : ''}<br><span style="font-size:.85rem">${esc(OBJETS[i].desc)}</span>${i === MARCHAND.secret && rumeurConnue(st, 'r_lucerne') ? '<br><i style="font-size:.82rem">« Lucerne ? Ah… pour vous, alors. »</i>' : ''}</span><span class="prix">${p}</span></button>`; }).join('')}</div></div>
      <button class="btn btn-braise btn-plein" id="valider-achats">${panier.length ? `Acheter (${total})` : 'Ne rien acheter'}</button>` : `<div class="attente-autres">${fait ? 'Achats terminés.' : ''} On attend les autres…</div>${boutonForcer(st)}`}
      ${suiviJoueurs(st, 'achats')}</section>`;
}
function vueReleve(st) {
  const a = st.attente;
  const ancien = st.heros[a.ancien];
  if (a.uid !== S.uid) return `<div class="memorial" style="padding:40px 20px">${av(a.ancien, '', st)}<h2 style="margin-top:12px">${esc(ancien?.nom)}</h2><p class="muted">${esc(st.morts.find(m => m.hid === a.ancien)?.cause || '')}</p>${ORNEMENT}<p>Son joueur choisit un nouveau personnage…</p>${boutonForcer(st)}</div>`;
  const dispo = relevesDispo(st);
  return `<div class="lobby"><div class="memorial">${av(a.ancien, '', st)}<h2 style="margin-top:8px">${esc(ancien?.nom)}</h2><p class="muted">Ton personnage est mort, mais il reste dans l'histoire : les autres s'en souviendront, et certains lieux aussi.</p>${ORNEMENT}<div class="petit-titre">Choisis qui reprend la route</div></div>
    <div class="galerie">${dispo.map(hid => `<button class="carte-choix" data-releve="${hid}">${av(hid, '', st)}<div><h3>${esc(HEROS[hid].nom)}</h3><div class="titre-h">${esc(HEROS[hid].titre)}</div><p>${esc(HEROS[hid].public)}</p></div></button>`).join('') || '<p class="muted">Plus personne ne peut rejoindre la compagnie. Tu continues en esprit : tu peux toujours voter.</p>'}</div></div>`;
}
function vueFin(st) {
  const F = FINS[st.fin.id];
  return `<div class="art-wrap">${artCache(SCENES['fin_' + st.fin.id]?.art || 'cratere_aube')}</div>
    <article class="recit fin-vue"><div class="petit-titre">Épilogue · jour ${st.fin.jour}</div><h2>${esc(F.titre)}</h2>${ORNEMENT}<div class="texte">${paragraphes(F.texte(st))}</div>
    <div class="parchemin" style="margin-top:14px">${coins()}<div class="petit-titre">Ce que sont devenus les membres de la compagnie</div>
    ${Object.values(st.heros).map(x => `<div class="epilogue">${av(x.id, '', st)}<div><b>${esc(x.nom)}</b>${x.joueur ? ` <span class="muted">(${esc(x.joueur)})</span>` : ''}<p>${esc(st.fin.epilogues[x.id] || '')}</p></div></div>`).join('')}</div>
    ${st.morts.length ? `<div class="memorial" style="margin-top:18px"><div class="petit-titre">Mémorial</div>${st.morts.map(m => `<div class="tombe">${av(m.hid, '', st)}<div class="n">${esc(m.nom)}</div><div class="c">Jour ${m.jour}, ${esc(m.lieu)}</div></div>`).join('')}</div>` : ''}
    <div style="display:grid;gap:10px;margin-top:20px"><button class="btn btn-braise btn-plein" id="nouvelle">Nouvelle aventure</button></div></article>`;
}

// ---------- Carte
function carteEtat(st, options, recadrer = false) {
  const q = {};
  Object.entries(QUETES).forEach(([k, v]) => { if (st.quetes[k]) q[k] = { lieu: v.lieu, reste: Math.max(0, v.limite - st.jour), echouee: st.quetes[k].etat === 'echouee', reussie: st.quetes[k].etat === 'reussie' }; });
  Object.keys(q).forEach(k => { if (q[k].reussie) delete q[k]; });
  return carte(st, { options, quetes: q, marchand: lieuMarchand(st.jour), recadrer });
}
function vueCarte(st) {
  const opts = st.attente?.type === 'voyage' ? st.attente.options : [];
  return `<div class="carte-vue"><div class="carte-cadre" id="carte-voyage">${carteEtat(st, opts)}</div>
    ${opts.length ? `<p class="muted" style="text-align:center">Touche une destination entourée pour voter.</p>` : ''}
    <div class="legende"><div class="petit-titre">Quêtes</div>${Object.entries(st.quetes).map(([k, q]) => `<div class="ligne-quete ${q.etat}"><span class="sabl">${q.etat === 'ouverte' ? `J${QUETES[k].limite}` : q.etat === 'reussie' ? '✓' : '✗'}</span><span><b>${esc(QUETES[k].titre)}</b><br><span class="muted" style="font-size:.9rem">${esc(QUETES[k].texte)} ${q.etat === 'ouverte' ? `Il reste ${Math.max(0, QUETES[k].limite - st.jour)} jour(s).` : ''}</span></span></div>`).join('') || '<p class="muted">Aucune quête pour l\'instant.</p>'}
    <div class="ligne-quete"><span class="sabl">${icone('or', 28)}</span><span><b>${esc(MARCHAND.nom)}</b><br><span class="muted" style="font-size:.9rem">Aujourd'hui à ${esc(LIEUX[lieuMarchand(st.jour)].nom)}. Ses prix changent selon le lieu.</span></span></div>
    <div class="ligne-quete"><span class="sabl" style="color:#ff7a2f">J${NUIT_LONGUE}</span><span><b>La Nuit longue</b><br><span class="muted" style="font-size:.9rem">Au-delà, la Reine est plus forte. Deux jours de plus, et la Brume recouvre tout.</span></span></div></div></div>`;
}

// ---------- Fiche (parchemin)
function vueFiche(st) {
  const h = moi();
  if (!h) return `<div class="fiche"><p class="muted">Tu n'as pas (ou plus) de personnage.</p></div>`;
  const H = HEROS[h.id]; const pm = pvMax(h);
  const seuil = prochainSeuil(h.xp);
  const prec = [0, 4, 9, 15, 22].filter(s => s <= h.xp).pop() || 0;
  return `<div class="fiche"><div class="parchemin">${coins()}
    <div class="fiche-tete"><div class="cadre-portrait">${portrait(h.id, { cicatrices: h.cicatrices.length, maudit: Math.max(0, ...Object.values(h.malediction)) })}</div>
      <div><div class="petit-titre">Niveau ${h.niveau}</div><h2>${esc(h.nom)}</h2><div class="sous-titre">${esc(H.titre)}, ${H.age + Math.floor(h.saisons / 2)} ans</div>
      <div style="margin-top:10px"><div class="etiquette"><span>Points de vie</span><span>${Math.max(0, h.pv)} / ${pm}</span></div><div class="barre pv"><i style="width:${Math.max(0, h.pv) / pm * 100}%"></i></div>
      <div class="etiquette" style="margin-top:6px"><span>Expérience</span><span>${h.xp}${seuil ? ' / ' + seuil : ''}</span></div><div class="barre xp"><i style="width:${seuil ? (h.xp - prec) / (seuil - prec) * 100 : 100}%"></i></div></div></div></div>
    <div class="attributs">${Object.keys(ATTRS).map(a => { const v = attr(h, a); return `<div class="attribut"><div class="v">${signe(v)}</div><div class="l">${ATTRS[a]}</div><div class="pts">${[0, 1, 2, 3, 4].map(i => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</div></div>`; }).join('')}</div>
    <div class="etiquette"><span>Défense ${defense(st, h)}</span><span>${icone('or', 18)} ${h.or} couronnes</span></div>
    <div class="section-fiche"><h3>Sac</h3><div class="sac">${h.sac.map((i, n) => { const O = OBJETS[i]; const m = h.malediction[i] || 0; return `<button class="objet ${O.type === 'maudit' ? 'maudit' : ''}" data-objet-fiche="${i}">${icone(i, 40)}<span><span class="n">${esc(O.nom)}</span><span class="d">${esc(O.desc)}</span>${O.type === 'maudit' ? `<span class="malediction">${Array.from({ length: MALEDICTION_MAX }, (_, k) => `<i class="${k < m ? 'on' : ''}"></i>`).join('')}</span><span class="d"><i>${esc(O.stades[m])}</i></span>` : ''}</span></button>`; }).join('') || '<span class="muted">Vide.</span>'}</div></div>
    ${h.blessures.length || h.cicatrices.length ? `<div class="section-fiche"><h3>Blessures et cicatrices</h3><div class="liste-marques">${h.blessures.map(b => `<span class="marque blessure">${esc(b)} (−2 PV max)</span>`).join('')}${h.cicatrices.map(c => `<span class="marque">${esc(c)}</span>`).join('')}</div><p class="muted" style="font-size:.85rem;margin:6px 0 0">Les blessures guérissent à la veillée et deviennent des cicatrices.</p></div>` : ''}
    <div class="section-fiche"><h3>Talent caché</h3>${h.talent ? `<div class="talent-revele"><b>${esc(H.talent.nom)}</b><p style="margin:4px 0 0">${esc(H.talent.texte)}</p></div>` : `<div class="talent-cache">Quelque chose dort en toi. Il se réveillera au moment où tu en auras besoin.</div>`}</div>
    <div class="section-fiche"><h3>Secret</h3><div class="cache-secret" style="border-radius:8px"><div class="voile" data-voile style="border-radius:8px"><div><span class="cire" style="width:36px;height:36px">✦</span>Maintiens pour lire</div></div><div style="padding:10px;min-height:90px"><b>${esc(H.secret.titre)}</b><p style="margin:4px 0">${esc(H.secret.texte)}</p>${h.secret ? `<p class="muted" style="margin:0">Résolu : ${esc({ avoue: 'tu as avoué', menace: 'tu as menacé', revele: 'tu as révélé le pacte', refus: 'tu as fait taire la voix', renonce: 'tu as renoncé' }[h.secret] || h.secret)}.</p>` : ''}</div></div></div>
    ${h.rumeurs.length ? `<div class="section-fiche"><h3>Rumeurs entendues</h3>${h.rumeurs.map(r => `<p class="rumeur-carte" style="margin:0 0 6px">${esc(RUMEURS[r].texte)}${st.rumeursPubliques.some(x => x.id === r) ? ' <span class="muted">(partagée)</span>' : ''}</p>`).join('')}</div>` : ''}
    ${h.journal.length ? `<div class="section-fiche journal-perso"><h3>Journal intime</h3>${h.journal.slice(-8).map(j => `<p><b>J${j.jour}</b> · ${esc(j.t)}</p>`).join('')}</div>` : ''}
  </div></div>`;
}
function vueCompagnie(st) {
  return `<div class="compagnie">
    <div class="petit-titre" style="text-align:center">La compagnie</div>
    ${Object.values(st.heros).filter(x => x.statut !== 'mort').map(x => `<div class="carte-heros">${av(x.id, '', st)}<div><h3>${esc(x.nom)}</h3><div class="t">${esc(HEROS[x.id].titre)} · niveau ${x.niveau}${x.joueur ? ' · ' + esc(x.joueur) : ''}${x.uid && !S.actifs.has(x.uid) ? ' · <i>absent</i>' : ''}</div>
      <div class="pv heros"><i style="width:${Math.max(0, x.pv) / pvMax(x) * 100}%"></i></div><div class="pv-txt">${Math.max(0, x.pv)}/${pvMax(x)} PV${x.statut === 'terre' ? ' · à terre' : ''}</div>
      ${x.talent ? `<div class="tag" style="margin-top:6px">${picto('talent', 12)} ${esc(HEROS[x.id].talent.nom)}</div>` : ''}
      ${x.cicatrices.length ? `<div class="muted" style="font-size:.85rem;margin-top:4px">Cicatrices : ${esc(x.cicatrices.join(', '))}</div>` : ''}
      ${Object.entries(x.malediction).filter(([, n]) => n > 0).map(([i, n]) => `<div class="muted" style="font-size:.85rem">${esc(OBJETS[i].nom)} : ${n}/${MALEDICTION_MAX}</div>`).join('')}</div></div>`).join('')}
    <div class="petit-titre" style="text-align:center;margin-top:6px">Factions</div>
    <div class="factions">${Object.entries(FACTIONS).map(([k, F]) => { const v = st.factions[k]; return `<div class="faction">${embleme(k, 40)}<div><b>${esc(F.nom)}</b> <span class="muted">· ${esc(humeur(v))}</span><div class="muted" style="font-size:.85rem;font-style:italic">${esc(F.devise)}</div><div class="jauge">${[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => `<i class="${i === 0 ? 'centre' : i < 0 && v <= i ? 'neg' : i > 0 && v >= i ? 'pos' : ''}"></i>`).join('')}</div></div></div>`; }).join('')}</div>
    ${st.rumeursPubliques.length ? `<div class="petit-titre" style="text-align:center;margin-top:6px">Rumeurs partagées</div>${st.rumeursPubliques.map(r => `<div class="ligne-quete"><span class="sabl">📜</span><span class="rumeur-carte">${esc(RUMEURS[r.id].texte)} <span class="muted">— ${esc(prenom(st.heros[r.hid]?.nom))}</span></span></div>`).join('')}` : ''}
    ${st.morts.length ? `<div class="memorial"><div class="petit-titre">Mémorial</div>${ORNEMENT}${st.morts.map(m => `<div class="tombe">${av(m.hid, '', st)}<div class="n">${esc(m.nom)}</div><div class="c">Jour ${m.jour} · ${esc(m.lieu)}<br>${esc(m.cause)}</div></div>`).join('')}</div>` : ''}
  </div>`;
}
function vueJournal(st) {
  return `<div class="journal"><div class="petit-titre" style="text-align:center">Chronique de la compagnie</div>${ORNEMENT}${st.chronique.slice().reverse().map(c => `<div class="entree-jour"><span class="j">Jour ${c.jour}</span><span>${esc(c.t)}</span></div>`).join('')}</div>`;
}
function vueReglages(st) {
  return `<div class="reglages" id="fermer-reglages"><div class="panneau" onclick="event.stopPropagation()">
    <div class="petit-titre">Réglages de ce téléphone</div>
    <label class="interrupteur"><span>Ambiance sonore</span><input type="checkbox" id="pref-son" ${S.prefs.son ? 'checked' : ''}></label>
    <label class="interrupteur"><span>Voix du conteur${audio.voixDisponible() ? '' : ' (indisponible sur cet appareil)'}<br><small class="muted">Conseil : une seule voix par table, sur le téléphone posé au centre.</small></span><input type="checkbox" id="pref-voix" ${S.prefs.voix ? 'checked' : ''} ${audio.voixDisponible() ? '' : 'disabled'}></label>
    <label class="interrupteur"><span>Volume</span><input type="range" id="pref-vol" min="0" max="1" step="0.05" value="${S.prefs.volume}" style="appearance:auto;width:140px;height:auto;background:none"></label>
    <div class="etiquette" style="color:var(--texte2)"><span>Compagnie ${esc(S.code)}</span><span>${S.hote === S.uid ? 'Ce téléphone mène le jeu' : 'Joueur'}</span></div>
    <button class="btn btn-plein" id="partager2">Inviter quelqu'un</button>
    <button class="btn btn-discret" id="quitter2">Quitter cette compagnie</button>
    <div class="pied">Cendrebrume · version ${VERSION}</div></div></div>`;
}

// ---------------------------------------------------------------- Interactions
function brancher(st) {
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; audio.sfx.page(); render(); window.scrollTo(0, 0); });
  const on = (sel, fn) => app.querySelectorAll(sel).forEach(el => el.onclick = e => { audio.deverrouiller(); fn(el, e); });
  on('#btn-reglages', () => { S.ui.reglages = true; render(); });
  on('#fermer-reglages', () => { S.ui.reglages = false; render(); });
  on('#quitter2', () => { S.ui.reglages = false; quitter(); });
  on('#partager2', () => partager(location.origin + location.pathname + '?partie=' + S.code));
  const ps = $('#pref-son'); if (ps) ps.onchange = () => { S.prefs.son = ps.checked; sauverPrefs(); };
  const pv = $('#pref-voix'); if (pv) pv.onchange = () => { S.prefs.voix = pv.checked; sauverPrefs(); audio.deverrouiller(); if (pv.checked) { S.ui.scene = null; render(); } };
  const pvol = $('#pref-vol'); if (pvol) pvol.oninput = () => { S.prefs.volume = Number(pvol.value); sauverPrefs(); };
  on('#maj', () => appliquerMaj());
  on('#relire', () => { S.prefs.voix = !S.prefs.voix; sauverPrefs(); if (S.prefs.voix) { S.ui.scene = null; } else audio.taire(); render(); });
  on('#pret', () => { audio.sfx.page(); envoyer('pret', true); });
  on('#forcer', () => envoyer('forcer', true));
  on('[data-choix]', el => { audio.sfx.vote(); vibrer(15); envoyer('choix', el.dataset.choix); });
  on('[data-secret]', el => { audio.sfx.page(); envoyer('secret', el.dataset.secret); });
  on('#lancer-de', el => { el.disabled = true; const v = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 20); audio.sfx.de(); vibrer([20, 30, 20]); envoyer('jet', v); });
  on('[data-relance]', el => envoyer('relance', el.dataset.relance));
  on('[data-action]', el => { S.ui.action = { tour: st.combat.tour, a: el.dataset.action, cible: null, objet: null }; vibrer(10); render(); });
  on('[data-cible]', el => { S.ui.action.cible = el.dataset.cible; render(); });
  on('[data-objet]', el => { S.ui.action.objet = el.dataset.objet; S.ui.action.cible = null; render(); });
  on('#valider-action', () => { const a = S.ui.action; audio.sfx.epee(); vibrer(30); envoyer('action', { a: a.a, cible: a.cible || null, objet: a.objet || null }); });
  on('[data-up]', el => { const k = el.dataset.up; const h = moi(); if (S.ui.ups.length >= h.ups) S.ui.ups = []; S.ui.ups.push(k); render(); });
  on('#valider-ups', () => { envoyer('up', S.ui.ups.slice()); S.ui.ups = []; });
  on('[data-rumeur]', el => envoyer('rumeur', el.dataset.rumeur));
  on('[data-article]', el => { const i = el.dataset.article; const p = S.ui.panier; const k = p.indexOf(i); if (k >= 0) p.splice(k, 1); else p.push(i); audio.sfx.pieces(); render(); });
  on('#valider-achats', () => { envoyer('achats', S.ui.panier.slice()); S.ui.panier = []; });
  on('[data-releve]', el => envoyer('releve', el.dataset.releve));
  on('[data-rejoindre]', el => { envoyerLibre({ rejoindre: el.dataset.rejoindre }); toast('Demande envoyée…'); });
  on('#nouvelle', () => { quitter(); });
  on('[data-objet-fiche]', el => menuObjet(st, el.dataset.objetFiche));
  // Carte : voter en touchant un lieu.
  app.querySelectorAll('.lieu-dispo').forEach(g => g.addEventListener('click', () => {
    const l = g.dataset.lieu; const o = st.attente?.options?.find(x => x.id === l && !x.cretes);
    if (o) { audio.sfx.vote(); vibrer(15); envoyer('choix', l); toast(`Ton vote : ${esc(LIEUX[l].nom)}.`); }
  }));
  // Secrets : maintenir le doigt pour lire (rien ne s'affiche si quelqu'un regarde l'écran par-dessus l'épaule).
  app.querySelectorAll('[data-voile]').forEach(v => {
    const boite = v.parentElement;
    const ouvrir = e => { e.preventDefault(); boite.classList.add('ouvert'); };
    const fermer = () => setTimeout(() => boite.classList.remove('ouvert'), boite.querySelector('[data-secret]') ? 15000 : 150);
    v.addEventListener('pointerdown', ouvrir); v.addEventListener('pointerup', fermer); v.addEventListener('pointerleave', fermer); v.addEventListener('pointercancel', fermer);
    v.addEventListener('contextmenu', e => e.preventDefault());
  });
}
function menuObjet(st, item) {
  const h = moi(); if (!h) return;
  const O = OBJETS[item];
  const enCombat = st.attente?.type === 'combat';
  const utilisable = !enCombat && ['potion', 'bandages', 'anneau_braise'].includes(item) && h.statut === 'ok';
  const autres = vivants(st).filter(x => x.id !== h.id);
  const ov = $('#overlay');
  ov.innerHTML = `<div class="ov"><div class="ov-boite parchemin" style="color:var(--ink)">${coins()}${icone(item, 64)}<h2 style="font-size:1.2rem">${esc(O.nom)}</h2><p style="margin:0">${esc(O.desc)}</p>
    ${utilisable ? `<div style="display:grid;gap:8px;width:100%">${item === 'anneau_braise' ? `<button class="btn-encre" data-u="${h.id}">Utiliser (toute la compagnie)</button>` : vivants(st).filter(x => x.statut === 'ok').map(x => `<button class="btn-encre" data-u="${x.id}">Utiliser sur ${esc(prenom(x.nom))} (${x.pv}/${pvMax(x)})</button>`).join('')}</div>` : enCombat ? '<p class="muted">En combat, utilise l\'action « Objet ».</p>' : ''}
    ${autres.length && O.type !== 'permanent' ? `<div style="display:grid;gap:8px;width:100%">${autres.map(x => `<button class="btn-encre" data-donner="${x.id}">Donner à ${esc(prenom(x.nom))}</button>`).join('')}</div>` : ''}
    <button class="btn btn-discret" data-fermer style="color:#3a2410">Fermer</button></div></div>`;
  ov.classList.add('actif');
  const fermer = () => { ov.innerHTML = ''; ov.classList.remove('actif'); };
  ov.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { envoyerLibre({ item, cible: b.dataset.u }); fermer(); });
  ov.querySelectorAll('[data-donner]').forEach(b => b.onclick = () => { envoyerLibre({ item, donner: b.dataset.donner }); fermer(); });
  ov.querySelector('[data-fermer]').onclick = fermer;
}

// ---------------------------------------------------------------- Particules d'ambiance (braises, cendre)
function motes() {
  const c = $('#motes'); const g = c.getContext('2d'); let W, H; const P = [];
  const taille = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; };
  taille(); addEventListener('resize', taille);
  for (let i = 0; i < 40; i++) P.push({ x: Math.random(), y: Math.random(), v: 0.0003 + Math.random() * 0.0008, r: 0.6 + Math.random() * 1.8, p: Math.random() * 6 });
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const boucle = t => {
    g.clearRect(0, 0, W, H);
    const amb = S.affiche ? ambianceDe(S.affiche) : 'vent';
    const braise = ['cratere', 'taverne', 'combat', 'boss'].includes(amb);
    const neige = amb === 'vent' && S.affiche?.lieu === 'col';
    for (const p of P) {
      p.y += braise ? -p.v : p.v * 0.7; p.x += Math.sin(t / 2000 + p.p) * 0.0004;
      if (p.y < -0.02) p.y = 1.02; if (p.y > 1.02) p.y = -0.02;
      const a = 0.25 + 0.35 * Math.sin(t / 700 + p.p) ** 2;
      g.fillStyle = braise ? `rgba(255,${140 + (p.r * 30) | 0},60,${a})` : neige ? `rgba(255,255,255,${a})` : `rgba(200,205,215,${a * 0.6})`;
      g.beginPath(); g.arc(p.x * W, p.y * H, p.r * devicePixelRatio, 0, 6.28); g.fill();
    }
    if (!reduit) requestAnimationFrame(boucle);
  };
  requestAnimationFrame(boucle);
}

// ---------------------------------------------------------------- Mises à jour sans vider le cache
async function verifierMaj() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const { version } = await r.json();
    if (version && version !== VERSION) { S.ui.maj = version; render(); }
  } catch (e) {}
}
async function appliquerMaj() {
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) { await reg.update(); reg.waiting?.postMessage('skipWaiting'); } } catch (e) {}
  setTimeout(() => location.reload(), 400);
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (S.ui.maj && !recharge) { recharge = true; location.reload(); } });
}
setInterval(verifierMaj, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { verifierMaj(); S.backend?.battement(); audio.deverrouiller(); tourHote(); }
});
addEventListener('online', () => { S.backend?.battement(); S.ui.erreur = ''; render(); });
document.addEventListener('pointerdown', () => audio.deverrouiller(), { once: true });

// ---------------------------------------------------------------- Démarrage
motes();
verifierMaj();
if (S.code && S.nom) rejoindrePartie(S.code);
else render();
window.__cendre = S;   // pour les tests automatiques
