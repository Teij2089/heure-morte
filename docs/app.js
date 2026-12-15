/* L'Heure morte — application compagnon. Aucune dépendance externe. */
(() => {
  'use strict';
  const D = window.HM_DATA;
  const SAVE_KEY = 'hm-save-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $('#main');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9,]/g, '');
  const enc = new TextEncoder();
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  // ---------- Crypto (WebCrypto) ----------
  async function sha256(s) {
    const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function decryptBlob(blob, password) {
    const base = await crypto.subtle.importKey('raw', enc.encode(norm(password)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode(blob.s), iterations: D.kdfIter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(blob.iv) }, key, b64(blob.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
  const puzzleHash = (id, answer) => sha256(`${D.salt}|${id}|${norm(answer)}`);
  const accHash = (qid, c) => sha256(`${D.salt}|acc|${qid}|${c}`);

  // ---------- État ----------
  const fresh = () => ({
    v: 1, started: null, players: null, player: null, act: 1, codes: {}, seen: [], solved: [], hints: {}, flags: [],
    interro: {}, board: { pos: {}, links: [], notes: {} }, marks: {}, override: [], accusations: [], final: null, signal: null, settings: { tts: 1 }
  });
  let S = load();
  function load() { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch { return fresh(); } }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* stockage plein ou privé */ } }

  const L = { acts: { 1: D.act1 }, phone: null, mail: null, epi: null };
  async function restore() {
    for (const n of [2, 3]) if (S.codes['acte' + n]) { try { L.acts[n] = await decryptBlob(D.locked[n], S.codes['acte' + n]); } catch { delete S.codes['acte' + n]; } }
    if (S.codes.tel) { try { L.phone = await decryptBlob(D.locked.phone, S.codes.tel); } catch { delete S.codes.tel; } }
    if (S.codes.mdp) { try { L.mail = await decryptBlob(D.locked.mail, S.codes.mdp); } catch { delete S.codes.mdp; } }
    if (S.codes.epi) { try { L.epi = await decryptBlob(S.codes.epiTruth ? D.locked.epiTruth : D.locked.epi, S.codes.epi); } catch { delete S.codes.epi; } }
  }

  // ---------- Données dérivées ----------
  const acts = () => Object.values(L.acts).filter(Boolean);
  const allPieces = () => acts().flatMap((a) => a.pieces);
  const piece = (id) => allPieces().find((p) => p.id === id);
  const allPuzzles = () => acts().flatMap((a) => a.puzzles);
  const puzzle = (id) => allPuzzles().find((z) => z.id === id);
  const suspect = (id) => D.suspects.find((s) => s.id === id);
  const profile = (id) => D.profiles.find((p) => p.id === id);
  function interroData(sid) {
    const base = D.act1.interro[sid]; const out = { ...base, nodes: [...base.nodes], presents: [...base.presents] };
    for (const n of [2, 3]) { const x = L.acts[n] && L.acts[n].interro[sid]; if (x) { out.nodes.push(...x.nodes); out.presents.push(...x.presents); } }
    return out;
  }
  function playerDef() { const d = D.distribution[S.players]; return d && d.players.find((p) => p.id === S.player); }
  function isMine(idx) {
    if (!S.players || S.players === 1) return true;
    if (S.players === 2) return idx.duo === S.player;
    return idx.profile === S.player;
  }
  const holderName = (idx) => {
    if (S.players === 2) return D.distribution[2].players.find((p) => p.id === idx.duo).name;
    return 'Enquêteur ' + profile(idx.profile).name;
  };

  // ---------- Score ----------
  function hintCost(level) {
    const hc = D.hintCosts; const fct = hc.factor[S.players || 1];
    if (S.players === 1 && hc.freeFirstLevelSolo && level === 0) return 0;
    return Math.round(hc.levels[level] * fct);
  }
  function hintPenalty() { let t = 0; for (const lv of Object.values(S.hints)) for (let i = 0; i < lv; i++) t += hintCost(i); return t; }

  // ---------- UI utilitaires ----------
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
  function setView(html, title) {
    main.innerHTML = html; document.title = (title ? title + ' — ' : '') + 'L’Heure morte';
    const h = $('h1', main); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    window.scrollTo(0, 0); bindCommon();
  }
  function openDialog(html) {
    const d = $('#dlg'); d.innerHTML = `<div class="row" style="justify-content:flex-end"><button class="btn ghost" data-close aria-label="Fermer">✕ Fermer</button></div>${html}`;
    d.showModal(); $('[data-close]', d).onclick = () => d.close(); $('[data-close]', d).focus();
  }
  async function confirmDlg(text, okLabel = 'Confirmer') {
    return new Promise((res) => {
      const d = $('#dlg'); d.innerHTML = `<h2>${esc(text)}</h2><div class="row"><button class="btn danger" id="yes">${esc(okLabel)}</button><button class="btn" id="no">Annuler</button></div>`;
      d.showModal(); $('#no', d).focus();
      $('#yes', d).onclick = () => { d.close(); res(true); }; $('#no', d).onclick = () => { d.close(); res(false); };
    });
  }
  function bindCommon() {
    $$('.zoomable', main).forEach((z) => { z.tabIndex = 0; z.setAttribute('role', 'button'); z.setAttribute('aria-label', 'Agrandir l’image');
      const open = () => openDialog(`<div class="ill">${z.innerHTML}</div>`); z.onclick = open; z.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; });
    $$('[data-audio]', main).forEach(mountAudio);
  }
  function updateChrome() {
    $('#actbadge').textContent = S.started ? `Acte ${['I', 'II', 'III'][S.act - 1]} · ${S.players === 1 ? 'Solo' : (playerDef() || {}).name || ''}` : '';
    const tb = $('#tabbar'); tb.hidden = !S.started;
    const r = location.hash || '#/';
    const tabs = [['#/hub', '◎', 'Enquête'], ['#/pieces', '▤', 'Dossier'], ['#/suspects', '☗', 'Suspects'], ['#/puzzles', '⌘', 'Énigmes'], ['#/board', '✣', 'Tableau']];
    tb.innerHTML = tabs.map(([h, i, l]) => `<a href="${h}" ${r.startsWith(h) ? 'aria-current="page"' : ''}><span class="ti" aria-hidden="true">${i}</span>${l}</a>`).join('');
    $('#drawer').innerHTML = [
      ['#/phone', '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="18" r="1" fill="currentColor"/></svg>', 'Téléphone de la victime'], ['#/mail', '✉', 'Messagerie de la victime'], ['#/video', '◧', 'Vidéosurveillance'], ['#/audio', '◉', 'Dictaphone'],
      ['#/code', '⌨', 'Saisir un code de secours'], ['#/accuse', '⚖', 'Accusation finale'], ['#/rules', '?', 'Règles du jeu'], ['#/settings', '⚙', 'Partie et paramètres']
    ].map(([h, i, l]) => `<a href="${h}"><span aria-hidden="true">${i}</span>${l}</a>`).join('');
  }
  $('#menuBtn').onclick = () => { const d = $('#drawer'); d.hidden = !d.hidden; $('#menuBtn').setAttribute('aria-expanded', String(!d.hidden)); if (!d.hidden) $('a', d).focus(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#drawer') && !e.target.closest('#menuBtn')) { $('#drawer').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#drawer').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); } });

  // ---------- Synthèse vocale ----------
  let speaking = null;
  function voicesFr() { return (speechSynthesis.getVoices() || []).filter((v) => /^fr/i.test(v.lang)); }
  function stopSpeech() { if ('speechSynthesis' in window) speechSynthesis.cancel(); if (speaking) { speaking.btn.textContent = '▶ Écouter'; $$('.speaking').forEach((x) => x.classList.remove('speaking')); } speaking = null; }
  function mountAudio(el) {
    const p = piece(el.dataset.audio); if (!p || !p.audio) return;
    if (!('speechSynthesis' in window)) { el.innerHTML = '<p class="small">Lecture vocale indisponible sur ce navigateur : lisez la transcription.</p>'; return; }
    el.innerHTML = `<button class="btn" type="button">▶ Écouter</button> <span class="small">Lecture vocale du navigateur</span>`;
    const btn = $('button', el);
    btn.onclick = () => {
      if (speaking && speaking.id === p.id) { stopSpeech(); return; }
      stopSpeech(); speaking = { id: p.id, btn }; btn.textContent = '■ Arrêter';
      const lines = $$('.transcript p', el.closest('.sheet'));
      const vs = voicesFr(); const speakers = [...new Set(p.audio.lines.map((l) => l.sp))];
      p.audio.lines.forEach((ln, i) => {
        const u = new SpeechSynthesisUtterance(ln.t.replace(/<[^>]+>/g, ''));
        u.lang = 'fr-FR'; const v = p.audio.voices[ln.sp] || {};
        u.pitch = v.pitch || 1; u.rate = v.rate || 1;
        if (vs.length) u.voice = vs[speakers.indexOf(ln.sp) % vs.length];
        u.onstart = () => { lines.forEach((x) => x.classList.remove('speaking')); if (lines[i]) lines[i].classList.add('speaking'); };
        if (i === p.audio.lines.length - 1) u.onend = () => stopSpeech();
        speechSynthesis.speak(u);
      });
    };
  }

  // ---------- Vues ----------
  const views = {};

  views.home = () => {
    const has = !!S.started;
    setView(`<section class="hero">
      <div class="clock">${clockSvg()}</div>
      <h1>L’Heure <span>morte</span></h1>
      <p class="mut">${esc(D.meta.subtitle)}</p>
      <p class="tag">${esc(D.meta.tagline)}</p>
      <div class="stack">
        ${has ? `<a class="btn primary block" href="#/hub">Reprendre l’enquête</a>` : ''}
        <a class="btn ${has ? '' : 'primary'} block" href="#/setup">${has ? 'Nouvelle partie' : 'Commencer l’enquête'}</a>
        <a class="btn ghost block" href="#/rules">Règles du jeu</a>
      </div>
      <p class="small mut" style="margin-top:2rem">${esc(D.meta.players)} · ${esc(D.meta.duration)}</p>
    </section>`);
  };

  views.setup = () => {
    const step = S._setupPlayers;
    if (!step) {
      setView(`<h1>Combien d’enquêteurs ?</h1><p class="mut">Le jeu adapte la répartition des pièces et le coût des indices.</p>
        <div class="choice-grid" role="group" aria-label="Nombre de joueurs">${[1, 2, 3].map((n) => `<button data-n="${n}">${n}<small>${n === 1 ? 'Solo : tout le dossier' : n === 2 ? '2 profils' : '3 profils'}</small></button>`).join('')}</div>
        <p class="small mut" style="margin-top:1rem">Chaque joueur utilise son propre téléphone. En solo, toutes les pièces vous sont attribuées.</p>`, 'Nouvelle partie');
      $$('[data-n]').forEach((b) => b.onclick = async () => {
        if (S.started && !(await confirmDlg('Une partie est en cours. La remplacer par une nouvelle ?', 'Nouvelle partie'))) return;
        const n = +b.dataset.n; const keep = S.settings;
        S = fresh(); S.settings = keep; S._setupPlayers = n;
        if (n === 1) { S.players = 1; S.player = 'solo'; startGame(); } else { save(); views.setup(); }
      });
      return;
    }
    const d = D.distribution[step];
    setView(`<h1>Quel enquêteur êtes-vous ?</h1><p class="mut">Choisissez votre profil sur ce téléphone. Les autres joueurs choisissent le leur sur leur propre appareil.</p>
      <ul class="list">${d.players.map((p) => `<li><button class="item" style="width:100%;text-align:left;cursor:pointer" data-p="${p.id}"><span class="tag">${p.profiles.map((x) => profile(x.split(':')[0]).icon).join(' ')}</span><span class="grow"><b>${esc(p.name)}</b><span class="sub">${p.profiles.map((x) => esc(profile(x.split(':')[0]).desc)).join(' ')}</span></span></button></li>`).join('')}</ul>
      <p class="small mut" style="margin-top:1rem">Un joueur manque ? Aucune pièce n’est bloquante : chaque document reste consultable sur n’importe quel téléphone.</p>`, 'Profil');
    $$('[data-p]').forEach((b) => b.onclick = () => { S.players = step; S.player = b.dataset.p; startGame(); });
  };
  function startGame() { delete S._setupPlayers; S.started = Date.now(); S.signal = 1; save(); updateChrome(); location.hash = '#/signal'; }

  views.signal = () => {
    const a = L.acts[S.act];
    setView(`<div class="signal"><p class="small mut">Signal de l’application</p><div class="big">${esc(a.envelope)}</div><p>Vous pouvez ouvrir l’<b>${esc(a.envelope.toLowerCase())}</b>.${S.act > 1 ? ' Ne lisez pas plus loin.' : ''}</p></div>
      <h1 style="margin-top:1.2rem">${esc(a.title)}</h1><p>${a.intro}</p>
      ${S.act === 1 ? `<div class="card"><h3>Votre rôle</h3><p>${esc(D.meta.playerRole)}</p><p>${D.victim.discovery}</p></div>` : ''}
      <a class="btn primary block" href="#/hub" style="margin-top:1rem">Commencer l’acte</a>`, a.title);
    S.signal = null; save();
  };

  views.hub = () => {
    if (!S.started) return go('#/');
    const a = L.acts[S.act];
    const mine = D.index.filter((i) => i.act <= S.act && isMine(i));
    const seenN = mine.filter((i) => S.seen.includes(i.id)).length;
    const pz = allPuzzles().filter((z) => z.act <= S.act);
    const done = pz.filter((z) => S.solved.includes(z.id)).length;
    const gate = pz.find((z) => z.gate === S.act + 1);
    setView(`<h1>${esc(a.title)}</h1>
      <div class="card"><h3>Objectifs</h3><ul class="objectives">${a.objectives.map((o) => `<li>${o}</li>`).join('')}</ul></div>
      <div class="row" style="margin:.8rem 0"><span class="pill">${seenN}/${mine.length} pièces consultées</span><span class="pill">${done}/${pz.length} énigmes résolues</span><span class="pill warn">Indices : −${hintPenalty()} pts</span></div>
      <ul class="list">
        ${gate && !S.solved.includes(gate.id) ? `<li><a class="item" href="#/z/${gate.id}"><span class="tag">🔒</span><span class="grow"><b>${esc(gate.title)}</b><span class="sub">Débloque ${esc(D.acts[S.act].envelope.toLowerCase())}</span></span></a></li>` : ''}
        ${S.act === 3 ? `<li><a class="item" href="#/accuse"><span class="tag">⚖</span><span class="grow"><b>Accusation finale</b><span class="sub">Quand vous êtes prêts</span></span></a></li>` : ''}
        <li><a class="item" href="#/phone"><span class="tag"><svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="18" r="1" fill="currentColor"/></svg></span><span class="grow"><b>Téléphone de la victime</b><span class="sub">${L.phone ? 'Déverrouillé' : 'Verrouillé'}</span></span></a></li>
        ${S.act >= 2 ? `<li><a class="item" href="#/mail"><span class="tag">✉</span><span class="grow"><b>Messagerie de la victime</b><span class="sub">${L.mail ? 'Ouverte' : 'Mot de passe requis'}</span></span></a></li>` : ''}
        <li><a class="item" href="#/video"><span class="tag">◧</span><span class="grow"><b>Vidéosurveillance</b><span class="sub">Journaux et vignettes</span></span></a></li>
        <li><a class="item" href="#/audio"><span class="tag">◉</span><span class="grow"><b>Dictaphone</b><span class="sub">Enregistrements et lecture vocale</span></span></a></li>
        <li><a class="item" href="#/code"><span class="tag">⌨</span><span class="grow"><b>Saisir un code</b><span class="sub">Code de secours imprimé sous un QR</span></span></a></li>
      </ul>`, 'Enquête');
  };

  views.pieces = () => {
    const groups = D.acts.map((a) => {
      const items = D.index.filter((i) => i.act === a.id);
      const open = a.id <= S.act;
      return `<h2>${esc(a.title)}</h2>${open ? '' : `<p class="mut small">${esc(a.envelope)} — scellée. N’ouvrez pas l’enveloppe avant le signal.</p>`}
        <ul class="list">${items.map((i) => {
          const p = open ? piece(i.id) : null; const mine = isMine(i);
          return `<li><a class="item ${open ? '' : 'locked'} ${S.seen.includes(i.id) ? 'seen' : ''}" href="#/p/${i.id}"><span class="tag">${i.id}</span><span class="grow">${open ? `<b>${p.title}</b><span class="sub">${esc(profile(i.profile).icon)} ${esc(p.support)}${mine ? '' : ' · détenue par un autre enquêteur'}</span>` : '<b>Pièce scellée</b>'}</span>${open && S.seen.includes(i.id) ? '<span class="pill ok">lue</span>' : ''}</a></li>`;
        }).join('')}</ul>`;
    }).join('');
    setView(`<h1>Dossier</h1><p class="mut small">Les pièces imprimées portent un QR code : scannez-le pour ouvrir la pièce ici.</p>${groups}`, 'Dossier');
  };

  views.piece = (id) => {
    id = String(id || '').toUpperCase();
    const idx = D.index.find((i) => i.id === id);
    if (!idx) return setView(`<h1>Pièce introuvable</h1><p>Le code « ${esc(id)} » ne correspond à aucune pièce.</p><a class="btn" href="#/code">Saisir un autre code</a>`);
    if (idx.act > S.act) return setView(`<h1>Pièce ${esc(id)} — scellée</h1><div class="notmine"><p>Cette pièce appartient à l’<b>${esc(D.acts[idx.act - 1].envelope.toLowerCase())}</b>. Ne l’ouvrez pas avant le signal de l’application.</p><p class="small mut">Son contenu est chiffré : il sera déverrouillé quand vous aurez résolu l’énigme de fin d’acte.</p></div><a class="btn" href="#/hub" style="margin-top:1rem">Retour à l’enquête</a>`, 'Pièce scellée');
    const p = piece(id);
    if (!isMine(idx) && !S.override.includes(id)) {
      setView(`<h1>${esc(id)} — ${p.title}</h1><div class="notmine"><p>Cette pièce est détenue par l’<b>${esc(holderName(idx))}</b>. Demandez-lui de vous la lire ou de vous la montrer : c’est en partageant vos informations que vous résoudrez l’affaire.</p>
        <button class="btn" id="ovr">Joueur absent ? Consulter quand même</button></div>`, p.title);
      $('#ovr').onclick = () => { S.override.push(id); save(); views.piece(id); }; return;
    }
    if (!S.seen.includes(id)) { S.seen.push(id); save(); }
    const nav = D.index.filter((i) => i.act <= S.act); const k = nav.findIndex((i) => i.id === id);
    setView(`<h1 class="sr">${esc(id)} — ${p.title}</h1><div class="paper-wrap">${p.html}</div>
      <div class="row" style="justify-content:space-between;margin-top:1rem">
        ${k > 0 ? `<a class="btn" href="#/p/${nav[k - 1].id}">← ${nav[k - 1].id}</a>` : '<span></span>'}
        <a class="btn ghost" href="#/board?add=${id}">Épingler au tableau</a>
        ${k < nav.length - 1 ? `<a class="btn" href="#/p/${nav[k + 1].id}">${nav[k + 1].id} →</a>` : '<span></span>'}
      </div>`, p.title);
  };

  views.suspects = () => {
    setView(`<h1>Suspects</h1><ul class="list">${D.suspects.map((s) => {
      const it = S.interro[s.id]; const avail = interroData(s.id).nodes.some((n) => n.act <= S.act);
      return `<li><a class="item" href="#/s/${s.id}"><span class="tag">${s.code}</span><span class="grow"><b>${esc(s.name)}</b><span class="sub">${esc(s.role)}</span></span>${it && it.contra && it.contra.length ? `<span class="pill bad">${it.contra.length} contradiction${it.contra.length > 1 ? 's' : ''}</span>` : avail ? '' : '<span class="pill">plus tard</span>'}</a></li>`;
    }).join('')}</ul>
    <h2>Grille d’analyse</h2><p class="small mut">Pour chaque suspect : mobile, moyen, opportunité, alibi. Touchez pour alterner « ? » → « oui » → « non / écarté ».</p>${mmoaTable()}`, 'Suspects');
    bindMmoa();
  };
  function mmoaTable() {
    const cols = [['m', 'Mobile'], ['o', 'Moyen'], ['p', 'Opport.'], ['a', 'Alibi ok']];
    const lab = (v) => ['?', 'oui', 'non'][v || 0];
    return `<table class="mmoa"><thead><tr><th scope="col">Suspect</th>${cols.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${D.suspects.map((s) => `<tr><th scope="row">${esc(s.name)}</th>${cols.map(([k, l]) => { const v = (S.marks[s.id] || {})[k] || 0; return `<td><button data-s="${s.id}" data-k="${k}" data-v="${v}" aria-label="${l} pour ${esc(s.name)} : ${lab(v)}">${lab(v)}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function bindMmoa() { $$('.mmoa button').forEach((b) => b.onclick = () => { const m = S.marks[b.dataset.s] = S.marks[b.dataset.s] || {}; m[b.dataset.k] = ((m[b.dataset.k] || 0) + 1) % 3; save(); const v = m[b.dataset.k]; b.dataset.v = v; b.textContent = ['?', 'oui', 'non'][v]; b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/: .*$/, ': ' + b.textContent)); }); }

  views.suspect = (sid) => {
    const s = suspect(String(sid).toLowerCase()) || D.suspects.find((x) => x.code === String(sid).toUpperCase());
    if (!s) return setView('<h1>Suspect inconnu</h1>');
    const it = S.interro[s.id] || {}; const avail = interroData(s.id).nodes.some((n) => n.act <= S.act);
    setView(`<div class="suspect-head"><div class="ph">${s.portrait}</div><div><h1>${esc(s.name)}</h1><p class="mut" style="margin:0">${s.age} ans — ${esc(s.role)}</p></div></div>
      <div class="card" style="margin-top:1rem"><p>${s.bio}</p></div>
      ${(it.contra || []).length ? `<h2>Contradictions relevées</h2><ul>${it.contra.map((c) => `<li>Pièce ${esc(c)}</li>`).join('')}</ul>` : ''}
      ${(it.conf || []).length ? `<p><span class="pill warn">Aveu partiel obtenu</span></p>` : ''}
      <div class="row" style="margin-top:1rem">${avail ? `<a class="btn primary" href="#/i/${s.id}">Interroger</a>` : `<span class="pill">Pas encore entendu à ce stade de l’enquête</span>`}<a class="btn" href="#/board?add=${s.id}">Épingler au tableau</a></div>`, s.name);
  };

  // ---------- Interrogatoire ----------
  function moodLabel(m) { return m >= 75 ? 'Hostile' : m >= 45 ? 'Tendu' : 'Calme'; }
  views.interro = (sid) => {
    const s = suspect(sid); if (!s) return go('#/suspects');
    const data = interroData(sid);
    const it = S.interro[sid] = S.interro[sid] || { mood: data.mood, asked: [], log: [], contra: [], conf: [], lockUntil: 0, presented: [] };
    const locked = it.lockUntil > Date.now();
    const avail = data.nodes.filter((n) => n.act <= S.act && !it.asked.includes(n.id)
      && (!n.requires || ((n.requires.seen || []).every((x) => S.seen.includes(x)) && (n.requires.flags || []).every((f) => S.flags.includes(f)))));
    const unlockedPieces = allPieces().filter((p) => p.act <= S.act);
    setView(`<div class="suspect-head"><div class="ph">${s.portrait}</div><div style="flex:1"><h1>Interrogatoire</h1><p style="margin:0"><b>${esc(s.name)}</b></p>
      <div class="mood" role="meter" aria-label="Humeur" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${it.mood}"><i style="width:${it.mood}%"></i></div><span class="small mut">Humeur : ${moodLabel(it.mood)}</span></div></div>
      <div class="chat" id="chat" aria-live="polite">${it.log.length ? it.log.map(bubble).join('') : `<div class="bubble sys">${data.intro}</div>`}</div>
      ${locked ? `<div class="notmine"><p><b>${esc(s.name)} exige la présence d’un avocat.</b> L’interrogatoire reprendra dans <span id="cd"></span>. Profitez-en pour relire le dossier.</p></div>` : `
      <h2>Questions</h2><div class="qlist">${avail.length ? avail.map((n) => `<button class="qbtn" data-q="${n.id}">${n.q}</button>`).join('') : '<p class="mut small">Plus de nouvelle question pour l’instant. Consultez d’autres pièces, relevez des contradictions, ou présentez une pièce.</p>'}</div>
      <h2>Présenter une pièce</h2><label for="pres">Pièce à présenter</label>
      <select id="pres"><option value="">— Choisir —</option>${unlockedPieces.map((p) => `<option value="${p.id}">${p.id} — ${p.title.replace(/<[^>]+>/g, '')}</option>`).join('')}</select>
      <button class="btn" id="presBtn" style="margin-top:.6rem">Présenter</button>`}
      <a class="btn ghost" href="#/s/${sid}" style="margin-top:1rem">← Fiche du suspect</a>`, 'Interrogatoire — ' + s.name);
    if (locked) { const tick = () => { const r = Math.max(0, Math.ceil((it.lockUntil - Date.now()) / 1000)); const el = $('#cd'); if (!el) return; el.textContent = r + ' s'; if (r <= 0) views.interro(sid); else setTimeout(tick, 1000); }; tick(); return; }
    $$('[data-q]').forEach((b) => b.onclick = () => {
      const n = data.nodes.find((x) => x.id === b.dataset.q);
      it.asked.push(n.id); it.log.push({ me: n.q }, { them: hostileWrap(it, n.a) });
      (n.sets || []).forEach((f) => !S.flags.includes(f) && S.flags.push(f));
      changeMood(it, n.mood || 0); save(); views.interro(sid); scrollChat();
    });
    $('#presBtn').onclick = () => {
      const pid = $('#pres').value; if (!pid) return toast('Choisissez une pièce.');
      present(sid, it, data, pid); save(); views.interro(sid); scrollChat();
    };
  };
  function hostileWrap(it, a) { return it.mood >= 75 ? `<i>(sèchement)</i> ${a}` : a; }
  function changeMood(it, d) {
    it.mood = Math.max(0, Math.min(100, it.mood + d));
    if (it.mood >= 100) { it.lockUntil = Date.now() + 90000; it.mood = 70; it.log.push({ sys: 'Le suspect se ferme et réclame son avocat.' }); }
  }
  function present(sid, it, data, pid) {
    const p = piece(pid); const label = `Je vous présente la pièce ${pid} : ${p.title.replace(/<[^>]+>/g, '')}.`;
    const cands = data.presents.filter((x) => x.piece === pid && x.act <= S.act);
    it.log.push({ me: label });
    if (!cands.length) { it.log.push({ them: data.def }); changeMood(it, 3); return; }
    const ok = cands.find((x) => (x.requiresFlags || []).every((f) => S.flags.includes(f)) && (!x.requiresAsked || it.asked.includes(x.requiresAsked)));
    if (!ok) { it.log.push({ them: data.tooEarly, early: true }); changeMood(it, 12); return; }
    const repeat = it.presented.includes(pid + ':' + cands.indexOf(ok));
    if (repeat) { it.log.push({ them: 'Vous me l’avez déjà montrée. Je vous ai répondu.' }); changeMood(it, 5); return; }
    it.presented.push(pid + ':' + cands.indexOf(ok));
    it.log.push({ them: hostileWrap(it, ok.a), contra: !!ok.contradiction, conf: ok.confession || null });
    if (ok.contradiction && !it.contra.includes(pid)) it.contra.push(pid);
    if (ok.confession) it.conf.push(pid);
    (ok.sets || []).forEach((f) => !S.flags.includes(f) && S.flags.push(f));
    changeMood(it, ok.mood || 0);
    if (ok.contradiction) toast('Contradiction relevée !');
  }
  function bubble(e) {
    if (e.sys) return `<div class="bubble sys">${esc(e.sys)}</div>`;
    if (e.me) return `<div class="bubble me">${esc(e.me)}</div>`;
    const flags = (e.contra ? '<span class="flag contra">Contradiction</span> ' : '') + (e.conf ? '<span class="flag conf">Aveu partiel</span> ' : '') + (e.early ? '<span class="flag early">Mauvais moment</span> ' : '');
    return `<div class="bubble them">${flags ? flags + '<br>' : ''}${e.them}</div>`;
  }
  function scrollChat() { const c = $('#chat'); if (c && c.lastElementChild) c.lastElementChild.scrollIntoView({ block: 'center' }); }

  // ---------- Énigmes ----------
  views.puzzles = () => {
    const list = D.acts.map((a) => {
      const zs = L.acts[a.id] ? L.acts[a.id].puzzles : null;
      return `<h2>${esc(a.title)}</h2>${zs ? `<ul class="list">${zs.map((z) => `<li><a class="item" href="#/z/${z.id}"><span class="tag">${S.solved.includes(z.id) ? '✓' : z.gate ? '🔒' : '?'}</span><span class="grow"><b>${esc(z.title)}</b><span class="sub">${esc(z.kind)}</span></span>${S.solved.includes(z.id) ? '<span class="pill ok">résolue</span>' : ''}</a></li>`).join('')}</ul>` : '<p class="mut small">Énigmes scellées.</p>'}`;
    }).join('');
    setView(`<h1>Énigmes</h1><p class="small mut">Chaque énigme a une réponse unique, déductible des pièces. Trois niveaux d’indices, de plus en plus coûteux.</p>${list}`, 'Énigmes');
  };
  views.puzzle = (zid) => {
    const z = puzzle(zid);
    if (!z) return setView(`<h1>Énigme scellée</h1><p>Cette énigme appartient à un acte qui n’est pas encore ouvert.</p>`);
    const solved = S.solved.includes(z.id); const used = S.hints[z.id] || 0;
    let input = '';
    if (z.input === 'choice') input = `<fieldset class="opts"><legend class="sr">Réponses</legend>${z.choices.map(([v, l]) => `<label class="opt"><input type="radio" name="a" value="${v}"> <span>${esc(l)}</span></label>`).join('')}</fieldset>`;
    else if (z.input === 'multi') input = `<fieldset class="opts"><legend class="sr">Réponses</legend>${z.choices.map(([v, l]) => `<label class="opt"><input type="checkbox" name="a" value="${v}"> <span>${esc(l)}</span></label>`).join('')}</fieldset>`;
    else input = `<label for="ans">Votre réponse</label><input id="ans" class="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" ${z.input.startsWith('digits') ? `inputmode="numeric" maxlength="${z.input.slice(-1)}"` : 'maxlength="24"'}>`;
    setView(`<p class="small mut">${esc(z.kind)}${z.gate ? ' · verrou de fin d’acte' : ''}</p><h1>${esc(z.title)}</h1><div class="card"><p>${z.prompt}</p><p class="small mut">Pièces utiles : ${z.pieces.map((p) => `<a href="#/p/${p}">${p}</a>`).join(', ')}</p></div>
      ${solved ? `<div class="card"><p class="feedback ok">✓ Résolue.</p><p>${z.reward}</p>${z.gate ? `<a class="btn primary" href="#/signal">Signal : ${esc(D.acts[z.gate - 1].envelope)}</a>` : ''}</div>` : `
      <form id="zf" class="card" novalidate>${input}<button class="btn primary block" style="margin-top:.8rem">Valider</button><p class="feedback" id="fb" role="alert"></p></form>`}
      <h2>Indices</h2><div class="hints">${z.hints.map((h, i) => i < used ? `<div class="hint"><b>Indice ${i + 1}.</b> ${h}</div>` : '').join('')}</div>
      ${used < 3 && !solved ? `<button class="btn" id="hintBtn" style="margin-top:.6rem">Révéler l’indice ${used + 1} (−${hintCost(used)} pts)</button>` : ''}`, z.title);
    const hb = $('#hintBtn'); if (hb) hb.onclick = () => { S.hints[z.id] = used + 1; save(); views.puzzle(zid); };
    const f = $('#zf'); if (!f) return;
    f.onsubmit = async (e) => {
      e.preventDefault();
      let ans = '';
      if (z.input === 'choice') ans = ($('input[name=a]:checked', f) || {}).value || '';
      else if (z.input === 'multi') ans = $$('input[name=a]:checked', f).map((x) => x.value).sort().join(',');
      else ans = $('#ans').value;
      if (!norm(ans)) return ($('#fb').textContent = 'Saisissez une réponse.');
      await solveAttempt(z, ans, f);
    };
  };
  async function solveAttempt(z, ans, form) {
    const ok = (await puzzleHash(z.id, ans)) === z.hash;
    if (!ok) { const fb = $('#fb'); if (fb) { fb.textContent = 'Ce n’est pas la bonne réponse. Relisez les pièces utiles.'; fb.className = 'feedback bad'; } if (form) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); } return false; }
    if (z.gate) {
      try { L.acts[z.gate] = await decryptBlob(D.locked[z.gate], ans); } catch { toast('Erreur de déchiffrement.'); return false; }
      S.codes['acte' + z.gate] = norm(ans); S.act = Math.max(S.act, z.gate); S.signal = z.gate;
    }
    if (z.id === 'tel') { L.phone = await decryptBlob(D.locked.phone, ans); S.codes.tel = norm(ans); }
    if (z.id === 'mdp') { L.mail = await decryptBlob(D.locked.mail, ans); S.codes.mdp = norm(ans); }
    if (!S.solved.includes(z.id)) S.solved.push(z.id);
    save(); updateChrome(); toast('Bonne réponse !');
    if (z.gate) go('#/signal'); else route();
    return true;
  }

  // ---------- Téléphone ----------
  views.phone = (tab) => {
    const z = puzzle('tel');
    if (!L.phone) {
      let typed = S._pin || '';
      const draw = () => {
        setView(`<h1 class="sr">Téléphone de la victime</h1><div class="phone"><div class="status"><span>Orka</span><span>31 %</span></div>
          <div class="lock"><div class="time">23:34</div><div class="small">samedi 15 novembre</div><p style="margin-top:1.2rem">Saisissez le code</p>
          <div class="dots" aria-label="${typed.length} chiffres saisis">${[0, 1, 2, 3].map((i) => `<i class="${i < typed.length ? 'on' : ''}"></i>`).join('')}</div>
          <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'OK'].map((k) => `<button data-k="${k}" aria-label="${k === '⌫' ? 'Effacer' : k}">${k}</button>`).join('')}</div>
          <p class="feedback" id="fb" role="alert"></p><p class="small"><a href="#/z/tel">Énigme et indices</a></p></div></div>`, 'Téléphone');
        $$('[data-k]').forEach((b) => b.onclick = async () => {
          const k = b.dataset.k;
          if (k === '⌫') typed = typed.slice(0, -1);
          else if (k !== 'OK' && typed.length < 4) typed += k;
          if (typed.length === 4 && (k === 'OK' || k !== '⌫')) {
            const ok = await solveAttempt(z, typed, $('.phone'));
            if (!ok) { typed = ''; draw(); $('#fb').textContent = 'Code incorrect.'; $('#fb').className = 'feedback bad'; }
            return;
          }
          draw();
        });
      };
      draw(); return;
    }
    tab = tab || 'sms'; const P = L.phone;
    const lab2 = L.acts[2] && L.acts[2].phone; const lab3 = L.acts[3] && L.acts[3].phone;
    const tabs = [['sms', 'Messages'], ['calls', 'Appels'], ['photos', 'Photos'], ['notes', 'Notes'], ['map', 'Carte']];
    let body = '';
    if (tab === 'sms') body = P.threads.map((t) => `<div class="thread-h">${esc(t.with)} <span class="small mut">${esc(t.number)}</span></div><div class="sms">${t.msgs.map((m) => `<div class="m ${m[0]}">${m[2]}<span class="t">${esc(m[1])}</span></div>`).join('')}</div>`).join('');
    if (tab === 'calls') body = `<ul class="list">${P.calls.map((c) => `<li class="item"><span class="grow"><b>${esc(c[2])}</b><span class="sub">${esc(c[0])} · ${esc(c[1])} · ${esc(c[3])}</span></span></li>`).join('')}</ul>`;
    if (tab === 'photos') body = `<div class="ph-grid">${P.photos.map((p) => `<figure><div class="zoomable">${p.svg}</div><figcaption>${p.caption}</figcaption></figure>`).join('')}</div>`;
    if (tab === 'notes') body = P.notes.map((n) => `<div class="card"><b>${n.title}</b><p style="white-space:pre-line;margin:.3rem 0 0">${n.body}</p></div>`).join('');
    if (tab === 'map') body = phoneMap(P.map, lab2 ? lab2.map : []);
    setView(`<h1 class="sr">Téléphone de la victime</h1><div class="phone"><div class="status"><span>Orka · ${esc('06 39 98 70 33')}</span><span>31 %</span></div>
      <div class="ptabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" data-t="${k}">${l}</button>`).join('')}</div>
      ${lab3 ? `<div class="lab"><b>Laboratoire — récupération intégrale :</b> ${lab3.recovered}</div>` : lab2 ? `<div class="lab"><b>Laboratoire — éléments supprimés :</b> ${lab2.recovered}</div>` : ''}
      <div role="tabpanel">${body}</div></div>`, 'Téléphone');
    $$('[data-t]').forEach((b) => b.onclick = () => go('#/phone/' + b.dataset.t));
  };
  function phoneMap(base, extra) {
    const pos = { 'Hôtel Le Grand Large': [70, 250], 'Parking de la jetée': [200, 200], 'Phare d’Ombreval': [200, 50], 'Rochers de la Vieille (dernière position)': [240, 70] };
    const all = [...base, ...extra];
    const groups = new Map();
    all.filter((m) => pos[m[1]]).forEach((m, i) => { const g = groups.get(m[1]) || { times: [], last: 0 }; g.times.push(m[0]); g.last = i; groups.set(m[1], g); });
    const nPts = all.filter((m) => pos[m[1]]).length;
    return `<svg viewBox="0 0 300 300" role="img" aria-label="Carte des positions" style="width:100%;background:#0f1a22;border-radius:12px">
      <path d="M0,0 H300 V140 C220,120 180,160 120,170 C60,180 30,150 0,160 Z" fill="#14324a"/><rect x="190" y="50" width="20" height="150" fill="#555"/>
      ${[...groups].map(([place, g]) => { const [x, y] = pos[place]; const right = x < 230; return `<circle cx="${x}" cy="${y}" r="7" fill="${g.last === nPts - 1 ? '#ff7a6b' : '#f0b44c'}"/><text x="${right ? x + 11 : x - 11}" y="${y + 4}" text-anchor="${right ? 'start' : 'end'}" fill="#eee" font-size="11">${esc(g.times.join(' · '))}</text>`; }).join('')}
    </svg><ul class="small">${all.map((m) => m[0] === '—' ? `<li class="mut">${esc(m[1])}</li>` : `<li>${esc(m[0])} — ${esc(m[1])}</li>`).join('')}</ul>`;
  }

  // ---------- Messagerie ----------
  views.mail = (i) => {
    if (S.act < 2) return setView('<h1>Messagerie</h1><p>L’ordinateur de la victime n’a pas encore été saisi. Disponible à l’acte II.</p>');
    if (!L.mail) {
      setView(`<h1>Messagerie de la victime</h1><form id="mf" class="card"><p>Ordinateur du bureau de direction — Grand Large.</p><label for="pw">Mot de passe</label><input id="pw" type="text" class="code" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn primary block" style="margin-top:.8rem">Se connecter</button><p class="feedback" id="fb" role="alert"></p><p class="small"><a href="#/z/mdp">Énigme et indices</a></p></form>`, 'Messagerie');
      $('#mf').onsubmit = async (e) => { e.preventDefault(); await solveAttempt(puzzle('mdp'), $('#pw').value, $('#mf')); };
      return;
    }
    const M = L.mail.mails;
    if (i !== undefined && M[+i]) { const m = M[+i]; return setView(`<a class="btn ghost" href="#/mail">← Boîte de réception</a><h1>${m.subject}</h1><p class="small mut">De : ${m.from}<br>À : ${m.to}<br>${esc(m.date)}</p><div class="card"><p>${m.body}</p></div>`, 'Messagerie'); }
    setView(`<h1>Boîte de réception</h1><ul class="list">${M.map((m, k) => `<li><a class="item" href="#/mail/${k}"><span class="grow"><b>${m.subject}</b><span class="sub">${m.from} → ${m.to} · ${esc(m.date)}</span></span></a></li>`).join('')}</ul>`, 'Messagerie');
  };

  // ---------- Vidéo & dictaphone ----------
  views.video = () => {
    const vids = allPieces().filter((p) => p.type === 'cctv' && p.act <= S.act);
    setView(`<h1>Vidéosurveillance</h1><p class="small mut">Journaux d’exploitation et vignettes extraites. Touchez une vignette pour l’agrandir.</p>${vids.map((p) => `<div class="paper-wrap" style="margin-bottom:1.2rem">${p.html}</div>`).join('')}`, 'Vidéosurveillance');
  };
  views.audio = () => {
    const au = allPieces().filter((p) => p.type === 'audio' && p.act <= S.act);
    setView(`<h1>Dictaphone</h1><p class="small mut">Lecture par la synthèse vocale de votre appareil. Transcription intégrale sous chaque enregistrement.</p>${au.map((p) => `<div class="paper-wrap" style="margin-bottom:1.2rem">${p.html}</div>`).join('')}`, 'Dictaphone');
  };

  // ---------- Code de secours ----------
  views.code = () => {
    setView(`<h1>Saisir un code</h1><p class="mut">Chaque QR code imprimé est accompagné d’un code de secours (ex. <b>A07</b>, <b>S3</b>, <b>TEL</b>).</p>
      <form id="cf" class="card"><label for="c">Code</label><input id="c" class="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6"><button class="btn primary block" style="margin-top:.8rem">Ouvrir</button><p class="feedback" id="fb" role="alert"></p></form>`, 'Code');
    $('#cf').onsubmit = (e) => {
      e.preventDefault(); const c = norm($('#c').value);
      if (D.index.some((i) => i.id === c)) return go('#/p/' + c);
      const s = D.suspects.find((x) => x.code === c); if (s) return go('#/s/' + s.id);
      if (D.screens[c]) return go(D.screens[c]);
      $('#fb').textContent = 'Code inconnu.'; $('#fb').className = 'feedback bad';
    };
  };

  // ---------- Tableau d'enquête ----------
  views.board = (q) => {
    const params = new URLSearchParams(q || '');
    const add = params.get('add');
    const B = S.board;
    if (!B.seeded) { D.suspects.forEach((s, i) => { if (!B.pos[s.id]) B.pos[s.id] = [40 + i * 190, 40]; }); B.seeded = true; save(); }
    if (add && !B.pos[add]) { const n = Object.keys(B.pos).length; B.pos[add] = [40 + (n % 6) * 210, 40 + Math.floor(n / 6) * 150]; save(); }
    const label = (id) => { const s = suspect(id); if (s) return { t: s.name, sub: s.role, sus: true }; const p = piece(id); return p ? { t: id, sub: p.title.replace(/<[^>]+>/g, '') } : { t: id, sub: '' }; };
    setView(`<h1>Tableau d’enquête</h1><p class="small mut">Faites glisser les fiches. Mode « Relier » : touchez deux fiches pour tendre un fil. Touchez une fiche pour l’annoter.</p>
      <div class="row" style="margin-bottom:.6rem"><button class="btn" id="linkMode" aria-pressed="false">Relier</button><button class="btn" id="addPiece">+ Pièce</button><button class="btn ghost" id="clearLinks">Effacer les fils</button></div>
      <div class="board-wrap" id="bw"><div class="board" id="board"><svg class="links" id="links"></svg>${Object.entries(B.pos).map(([id, [x, y]]) => { const l = label(id); return `<div class="node ${l.sus ? 'sus' : ''}" data-id="${esc(id)}" style="left:${x}px;top:${y}px" tabindex="0" role="button" aria-label="${esc(l.t)}"><span class="pin"></span><b>${esc(l.t)}</b>${esc(l.sub).slice(0, 70)}${B.notes[id] ? `<div class="nnote">${esc(B.notes[id])}</div>` : ''}</div>`; }).join('')}</div></div>
      <h2>Fils tendus</h2><ul id="linklist" class="small">${B.links.map((l, i) => `<li>${esc(l[0])} ↔ ${esc(l[1])}${l[2] ? ' — ' + esc(l[2]) : ''} <button class="btn ghost" data-del="${i}" aria-label="Supprimer ce fil">✕</button></li>`).join('') || '<li class="mut">Aucun fil pour l’instant.</li>'}</ul>
      <h2>Grille d’analyse</h2>${mmoaTable()}`, 'Tableau');
    bindMmoa(); drawLinks();
    let linkMode = false; let first = null;
    $('#linkMode').onclick = (e) => { linkMode = !linkMode; e.target.setAttribute('aria-pressed', linkMode); e.target.classList.toggle('primary', linkMode); first = null; $$('.node.sel').forEach((n) => n.classList.remove('sel')); };
    $('#clearLinks').onclick = async () => { if (await confirmDlg('Effacer tous les fils du tableau ?', 'Effacer')) { B.links = []; save(); views.board(); } };
    $('#addPiece').onclick = () => {
      const avail = allPieces().filter((p) => p.act <= S.act && !B.pos[p.id]);
      openDialog(`<h2>Épingler une pièce</h2><ul class="list">${avail.map((p) => `<li><a class="item" href="#/board?add=${p.id}"><span class="tag">${p.id}</span><span class="grow">${p.title}</span></a></li>`).join('') || '<li>Toutes les pièces sont déjà épinglées.</li>'}</ul>`);
      $$('#dlg a').forEach((a) => a.addEventListener('click', () => $('#dlg').close()));
    };
    $$('[data-del]').forEach((b) => b.onclick = () => { B.links.splice(+b.dataset.del, 1); save(); views.board(); });
    $$('.node').forEach((n) => {
      let sx, sy, ox, oy, moved = false;
      n.onpointerdown = (e) => { n.setPointerCapture(e.pointerId); sx = e.clientX; sy = e.clientY; ox = parseInt(n.style.left); oy = parseInt(n.style.top); moved = false; };
      n.onpointermove = (e) => { if (sx === undefined) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (moved) { n.style.left = Math.max(0, ox + dx) + 'px'; n.style.top = Math.max(0, oy + dy) + 'px'; drawLinks(); } };
      n.onpointerup = () => { if (sx === undefined) return; sx = undefined; const id = n.dataset.id; if (moved) { B.pos[id] = [parseInt(n.style.left), parseInt(n.style.top)]; save(); } else activate(n); };
      n.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(n); } };
    });
    function activate(n) {
      const id = n.dataset.id;
      if (linkMode) {
        if (!first) { first = id; n.classList.add('sel'); return; }
        if (first !== id) { const lab = prompt('Légende du fil (facultatif) :', '') || ''; B.links.push([first, id, lab.slice(0, 40)]); save(); }
        first = null; views.board(); return;
      }
      openDialog(`<h2>Note : ${esc(label(id).t)}</h2><label for="nt">Votre annotation</label><textarea id="nt" maxlength="140">${esc(B.notes[id] || '')}</textarea>
        <div class="row" style="margin-top:.6rem"><button class="btn primary" id="sv">Enregistrer</button>${piece(id) ? `<a class="btn" href="#/p/${id}">Ouvrir la pièce</a>` : `<a class="btn" href="#/s/${id}">Ouvrir la fiche</a>`}<button class="btn danger" id="rm">Retirer du tableau</button></div>`);
      $('#sv').onclick = () => { B.notes[id] = $('#nt').value.trim(); save(); $('#dlg').close(); views.board(); };
      $('#rm').onclick = () => { delete B.pos[id]; B.links = B.links.filter((l) => l[0] !== id && l[1] !== id); save(); $('#dlg').close(); views.board(); };
      $$('#dlg a').forEach((a) => a.addEventListener('click', () => $('#dlg').close()));
    }
  };
  function drawLinks() {
    const svg = $('#links'); if (!svg) return;
    const c = (id) => { const n = $(`.node[data-id="${CSS.escape(id)}"]`); return n ? [n.offsetLeft + n.offsetWidth / 2, n.offsetTop + 10] : null; };
    svg.innerHTML = S.board.links.map(([a, b, l]) => { const p = c(a), q = c(b); if (!p || !q) return ''; return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>${l ? `<text x="${(p[0] + q[0]) / 2}" y="${(p[1] + q[1]) / 2 - 4}">${esc(l)}</text>` : ''}`; }).join('');
  }

  // ---------- Accusation ----------
  views.accuse = () => {
    if (S.act < 3) return setView(`<h1>Accusation finale</h1><div class="notmine"><p>Le procureur n’acceptera une accusation qu’à l’acte III, quand tous les alibis auront été vérifiés.</p></div>`, 'Accusation');
    if (S.final) return go('#/result');
    const A = D.accusation;
    setView(`<h1>Accusation finale</h1><p>${A.intro}</p><p class="small mut">Accusations erronées précédentes : ${S.accusations.length} (−${S.accusations.length * D.hintCosts.wrongAccusationPenalty} pts chacune).</p>
      <form id="af">${A.questions.map((q) => `<fieldset class="card opts"><legend><b>${esc(q.text)}</b> <span class="small mut">(${q.points} pts)</span></legend>${q.choices.map(([v, l]) => `<label class="opt"><input type="radio" name="${q.id}" value="${v}" required> <span>${esc(l)}</span></label>`).join('')}</fieldset>`).join('')}
      <button class="btn primary block">Porter l’accusation</button><p class="feedback" id="fb" role="alert"></p></form>`, 'Accusation');
    $('#af').onsubmit = async (e) => {
      e.preventDefault();
      const ans = {}; for (const q of A.questions) { const c = $(`input[name=${q.id}]:checked`); if (!c) { $('#fb').textContent = 'Répondez à toutes les questions.'; $('#fb').className = 'feedback bad'; return; } ans[q.id] = c.value; }
      if (!(await confirmDlg('Confirmer cette accusation devant le procureur ?', 'Accuser'))) return;
      let pts = 0; const res = {};
      for (const q of A.questions) { res[q.id] = (await accHash(q.id, ans[q.id])) === q.hash; if (res[q.id]) pts += q.points; }
      if (!res.qui) { S.accusations.push({ ans, res, at: Date.now() }); save(); return go('#/result/fail'); }
      try { L.epi = await decryptBlob(D.locked.epi, ans.qui); S.codes.epi = ans.qui; } catch { /* ne devrait pas arriver */ }
      const score = Math.max(0, Math.min(100, pts - hintPenalty() - S.accusations.length * D.hintCosts.wrongAccusationPenalty));
      S.final = { ans, res, pts, score, at: Date.now() }; save(); go('#/result');
    };
  };
  views.result = (mode) => {
    if (mode === 'fail') {
      const last = S.accusations[S.accusations.length - 1];
      return setView(`<h1>Accusation rejetée</h1><div class="notmine"><p>Le procureur secoue la tête : « Votre suspect a un alibi, capitaine. Reprenez le dossier. »</p>${last ? `<p class="small">Réponses justes sur les autres points : ${Object.entries(last.res).filter(([k, v]) => k !== 'qui' && v).length} sur 4.</p>` : ''}</div>
        <div class="row" style="margin-top:1rem"><a class="btn primary" href="#/accuse">Réessayer (−${D.hintCosts.wrongAccusationPenalty} pts)</a><a class="btn" href="#/truth">J’abandonne : révéler la vérité</a></div>`, 'Accusation rejetée');
    }
    if (!S.final || !L.epi) return go('#/accuse');
    const F = S.final; const E = L.epi; const A = D.accusation;
    const dur = Math.round((F.at - S.started) / 60000);
    setView(`<h1>Affaire résolue</h1><div class="score" aria-label="Score ${F.score} sur 100">${F.score}<span style="font-size:1.4rem">/100</span></div>
      <p class="mut" style="text-align:center">${F.pts} pts d’accusation · −${hintPenalty()} pts d’indices · −${S.accusations.length * D.hintCosts.wrongAccusationPenalty} pts d’erreurs · ${Math.floor(dur / 60)} h ${String(dur % 60).padStart(2, '0')}</p>
      <div class="card"><ul>${A.questions.map((q) => `<li>${F.res[q.id] ? '✓' : '✗'} <b>${esc(q.text)}</b> ${esc(q.choices.find((c) => c[0] === E.answers[q.id])[1])}</li>`).join('')}</ul></div>
      <a class="btn primary block" href="#/epilogue" style="margin-top:1rem">Lire l’épilogue</a>`, 'Résultat');
  };
  views.truth = () => {
    setView(`<h1>Révéler la vérité</h1><p>Saisissez le <b>code vérité</b> imprimé en première page du livret de solution.</p><form id="tf" class="card"><label for="tc">Code vérité</label><input id="tc" class="code" type="text" autocomplete="off"><button class="btn primary block" style="margin-top:.8rem">Révéler</button><p class="feedback" id="fb" role="alert"></p></form>`, 'Vérité');
    $('#tf').onsubmit = async (e) => { e.preventDefault(); try { L.epi = await decryptBlob(D.locked.epiTruth, $('#tc').value); S.codes.epi = norm($('#tc').value); S.codes.epiTruth = 1; save(); go('#/epilogue'); } catch { $('#fb').textContent = 'Code vérité incorrect.'; $('#fb').className = 'feedback bad'; } };
  };
  views.epilogue = () => {
    if (!L.epi) return go('#/accuse');
    const E = L.epi;
    setView(`<h1>Épilogue</h1><div class="epi">${E.epilogue.map((p) => `<p>${p}</p>`).join('')}</div>
      <h2>L’affaire en bref</h2><div class="card"><p>${E.summary}</p></div>
      <h2>Le raisonnement</h2><ol>${E.chain.map((c) => `<li>${c}</li>`).join('')}</ol>
      <h2>Pourquoi les autres sont innocents</h2><ul>${E.eliminations.map((e) => `<li><b>${esc(suspect(e.suspect).name)}</b> — ${e.reason} <span class="small mut">(${e.pieces.join(', ')})</span></li>`).join('')}</ul>
      <h2>La mise en scène</h2><p>${E.staging}</p><h2>Le retournement</h2><p>${E.twist}</p>
      <a class="btn block" href="#/settings" style="margin-top:1rem">Partie et paramètres</a>`, 'Épilogue');
  };

  // ---------- Règles & paramètres ----------
  views.rules = () => {
    setView(`<h1>Règles du jeu</h1>
      <div class="card"><h3>Le but</h3><p>Identifier l’assassin d’Adrien Valcourt, son arme, son mobile, l’heure du crime et la façon dont il a brouillé les pistes. Une seule solution est possible ; elle se déduit des pièces, sans connaissance extérieure.</p></div>
      <div class="card"><h3>Le matériel</h3><p>Un dossier imprimé en trois enveloppes (actes I, II et III), un livret de règles, du matériel à découper, un livret de solution scellé et cette application.</p></div>
      <div class="card"><h3>Les actes</h3><p>N’ouvrez une enveloppe que lorsque l’application affiche son <b>signal</b>. Pour passer à l’acte suivant, résolvez l’énigme-verrou de fin d’acte. Ses réponses déchiffrent le contenu de l’acte suivant.</p></div>
      <div class="card"><h3>À plusieurs</h3><p>À 2 ou 3, chaque joueur choisit un profil (Terrain ▲, Scientifique ●, Interrogatoire ■) et reçoit les pièces portant son symbole. Lisez-les, résumez-les aux autres : certaines informations n’existent que dans le dossier d’un seul joueur. Un joueur absent ? Toute pièce reste consultable dans l’application. Quand l’un de vous résout un verrou, il donne la réponse aux autres, qui la saisissent sur leur téléphone.</p></div>
      <div class="card"><h3>Interrogatoires</h3><p>Posez des questions et présentez des pièces. Présentée au bon moment, une pièce révèle une contradiction et peut arracher un aveu partiel. Trop tôt, ou en vain, elle agace le suspect : à bout de patience, il réclame son avocat.</p></div>
      <div class="card"><h3>Indices et score</h3><p>Chaque énigme propose trois indices de plus en plus coûteux (${D.hintCosts.levels.join(', ')} pts, multipliés par ${D.hintCosts.factor[S.players || 1]} pour votre nombre de joueurs${S.players === 1 ? ', le premier indice étant gratuit en solo' : ''}). L’accusation finale rapporte jusqu’à 100 points ; chaque accusation erronée coûte ${D.hintCosts.wrongAccusationPenalty} points.</p></div>
      <p class="small mut">${esc(D.meta.disclaimer)}</p>`, 'Règles');
  };
  views.settings = () => {
    setView(`<h1>Partie et paramètres</h1>
      <div class="card"><p>Partie commencée : ${S.started ? new Date(S.started).toLocaleString('fr-FR') : '—'}<br>Joueurs : ${S.players || '—'} · Profil : ${esc((playerDef() || {}).name || '—')}<br>Acte : ${S.act} · Énigmes résolues : ${S.solved.length}</p><p class="small mut">La partie est sauvegardée automatiquement sur cet appareil. Vous pouvez fermer l’application et reprendre plus tard.</p></div>
      <div class="card"><label for="fs">Taille du texte</label><select id="fs">${[['16px', 'Normale'], ['18px', 'Grande'], ['20px', 'Très grande']].map(([v, l]) => `<option value="${v}" ${S.settings.fs === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="card"><h3>Réinitialiser</h3><p>Efface toute la progression sur cet appareil.</p><button class="btn danger" id="reset">Réinitialiser la partie</button></div>
      <p class="small mut">Version ${esc(D.version)}</p>`, 'Paramètres');
    $('#fs').onchange = (e) => { S.settings.fs = e.target.value; save(); applySettings(); };
    $('#reset').onclick = async () => { if (await confirmDlg('Réinitialiser la partie ? Toute la progression sera perdue.', 'Réinitialiser')) { localStorage.removeItem(SAVE_KEY); S = fresh(); L.acts = { 1: D.act1 }; L.phone = L.mail = L.epi = null; updateChrome(); go('#/'); toast('Partie réinitialisée.'); } };
  };
  function applySettings() { document.documentElement.style.setProperty('--fs', S.settings.fs || '17px'); }

  function clockSvg() {
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" fill="none" stroke="#f0b44c" stroke-width="4"/><line x1="60" y1="60" x2="60" y2="22" stroke="#ece8e0" stroke-width="4" stroke-linecap="round" transform="rotate(204 60 60)"/><line x1="60" y1="60" x2="60" y2="32" stroke="#ece8e0" stroke-width="6" stroke-linecap="round" transform="rotate(347 60 60)"/><circle cx="60" cy="60" r="5" fill="#f0b44c"/><path d="M28 24 L94 98" stroke="#c4473a" stroke-width="2"/></svg>`;
  }

  // ---------- Routeur ----------
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    stopSpeech(); $('#drawer').hidden = true;
    const h = location.hash.replace(/^#\/?/, ''); const [path, query] = h.split('?'); const [v, arg] = path.split('/');
    updateChrome();
    const needsGame = !['', 'setup', 'rules', 'settings'].includes(v);
    if (needsGame && !S.started) { S._pendingRoute = location.hash; save(); return views.home(); }
    if (S.signal && v !== 'signal' && needsGame) return go('#/signal');
    switch (v) {
      case '': return views.home();
      case 'setup': return views.setup();
      case 'signal': return views.signal();
      case 'hub': return views.hub();
      case 'pieces': return views.pieces();
      case 'p': return views.piece(arg);
      case 'suspects': return views.suspects();
      case 's': return views.suspect(arg);
      case 'i': return views.interro(arg);
      case 'puzzles': return views.puzzles();
      case 'z': return views.puzzle(arg);
      case 'phone': return views.phone(arg);
      case 'mail': return views.mail(arg);
      case 'video': return views.video();
      case 'audio': return views.audio();
      case 'code': return views.code();
      case 'board': return views.board(query);
      case 'accuse': return views.accuse();
      case 'result': return views.result(arg);
      case 'truth': return views.truth();
      case 'epilogue': return views.epilogue();
      case 'rules': return views.rules();
      case 'settings': return views.settings();
      default: return views.home();
    }
  }
  window.addEventListener('hashchange', route);

  (async () => {
    applySettings();
    if (!window.crypto || !crypto.subtle) { main.innerHTML = '<h1>Connexion non sécurisée</h1><p>Ouvrez l’application en HTTPS (ou sur localhost) pour activer le déchiffrement des contenus.</p>'; return; }
    await restore();
    if (S._pendingRoute && S.started) { const r = S._pendingRoute; delete S._pendingRoute; save(); location.hash = r; }
    route();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
    if ('speechSynthesis' in window) speechSynthesis.getVoices();
  })();
})();
