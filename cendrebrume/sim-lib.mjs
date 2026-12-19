// Simulation : des parties complètes avec des joueurs au hasard, pour vérifier que le moteur ne bloque jamais.
import { nouvellePartie, demarrer, avancer, attendDe, vivants, debout, relevesDispo, options_voyage, stockMarchand } from '../docs/cendrebrume/engine.js';
import { SCENES, HEROS } from '../docs/cendrebrume/story.js';
import { chosesVisibles, secretsActifs } from '../docs/cendrebrume/engine.js';

function rnd(seed) { let a = seed; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; }

function partie(seed, n, smart = false) {
  const R = rnd(seed);
  const pick = arr => arr[Math.floor(R() * arr.length)];
  const uids = Array.from({ length: n }, (_, i) => 'u' + i);
  const hids = ['aldric', 'maelis', 'odon', 'isha'].slice(0, n);
  let st = demarrer(nouvellePartie('seed' + seed), uids.map((u, i) => ({ uid: u, nom: 'J' + i, hid: hids[i] })), 0);
  const players = Object.fromEntries(uids.map(u => [u, { inputs: {} }]));
  const actifs = new Set(uids);
  const scenes = new Set();
  let t = 0;
  for (let it = 0; it < 3000; it++) {
    if (st.phase === 'fin') return { st, scenes, it };
    scenes.add(st.sceneId);
    const key = 's' + st.step;
    const a = st.attente;
    for (const u of uids) {
      const w = attendDe(st, u);
      const inp = {};
      const h = vivants(st).find(x => x.uid === u);
      if (a.type === 'lecture' || a.type === 'chapitre' || a.type === 'veillee') inp.pret = true;
      if (a.type === 'choix') inp.choix = pick(a.options);
      if (a.type === 'voyage') {
        const ord = ['cratere', 'col', 'foret', 'abbaye', 'pont', 'moulin', 'tourbieres', 'mines', 'phare', 'port'];
        let o = pick(a.options);
        if (smart) o = a.options.filter(x => !x.cretes && !st.visites.includes(x.id) || x.id === 'cratere' || x.id === 'col').sort((x, y) => ord.indexOf(x.id) - ord.indexOf(y.id))[0] || o;
        inp.choix = o.id + (o.cretes ? ':cretes' : '');
      }
      if ((a.type === 'lecture' || a.type === 'choix') && h && (a.secrets || []).includes(h.id)) inp.secret = pick(SCENES[st.sceneId].secret[h.id].options).id;
      if (w === 'jet') inp.jet = 1 + Math.floor(R() * 20);
      if (w === 'relance') inp.relance = pick(['oui', 'non']);
      if (w === 'action') {
        const acts = ['attaque', 'attaque', 'defense', 'ruse', 'soin', 'talent', 'objet'];
        let a2 = pick(acts);
        const bas = vivants(st).find(x => x.statut === 'terre' || x.pv < 5);
        if (smart) a2 = bas && h.attrs.esp >= 2 ? 'soin' : h.talent && !st.combat.talents.includes(h.id) ? 'talent' : R() < 0.75 ? 'attaque' : pick(acts);
        const e = st.combat.ennemis.filter(x => x.pv > 0);
        inp.action = { a: a2, cible: a2 === 'soin' && smart && bas ? bas.id : a2 === 'soin' || a2 === 'defense' ? pick(vivants(st)).id : pick(e)?.id, objet: h && h.sac.length ? pick(h.sac) : null };
      }
      if (w === 'up') inp.up = ['for', 'pv', 'esp'];
      if (a.type === 'rumeurs') inp.rumeur = pick(['partager', 'garder']);
      if (a.type === 'marchand') inp.achats = h ? stockMarchand(st).filter(() => R() < 0.3) : [];
      if (w === 'releve') inp.releve = pick(relevesDispo(st));
      players[u].inputs[key] = inp;
    }
    t += 1000;
    let nst = avancer(st, players, actifs, t);
    if (!nst) {
      // forcer
      t += 30000;
      players[uids[0]].inputs[key] = { ...players[uids[0]].inputs[key], forcer: true };
      nst = avancer(st, players, actifs, t);
      if (!nst) throw new Error('Bloqué : ' + JSON.stringify(a) + ' scène ' + st.sceneId);
    }
    st = nst;
  }
  throw new Error('Trop long, scène ' + st.sceneId);
}


export { partie };
