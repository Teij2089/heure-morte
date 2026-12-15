// Rendu des pièces du dossier — utilisé à l'identique par l'application et par les PDF.
import { rich, plain, escapeHtml as esc, frTypo } from './typo.mjs';
import { illustration, cctv } from './illustrations.mjs';

const P = (arr) => (arr || []).map((p) => `<p>${rich(p)}</p>`).join('');
const KV = (rows, cls = 'kv') => `<table class="${cls}">${(rows || []).map(([k, v]) => `<tr><th scope="row">${rich(k)}</th><td>${rich(v)}</td></tr>`).join('')}</table>`;
const TABLE = (cols, rows, cls = 'grid') => `<table class="${cls}"><thead><tr>${cols.map((c) => `<th scope="col">${rich(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

function head(piece, opts = {}) {
  return `<header class="pc-head"><span class="pc-id">${esc(piece.id)}</span><span class="pc-title">${rich(piece.title)}</span>${opts.profile ? `<span class="pc-prof" title="Profil ${esc(opts.profile.name)}">${esc(opts.profile.icon)} ${esc(opts.profile.name)}</span>` : ''}</header>`;
}

const renderers = {
  pv(c) {
    return `<div class="sheet typed">
      <div class="lh"><div class="lh-org">${rich(c.org)}</div><div class="lh-ref">${rich(c.ref || '')}</div></div>
      <h3 class="doc-title">${rich(c.title)}</h3>
      ${c.meta ? KV(c.meta, 'kv meta') : ''}
      ${c.qa ? `<div class="qa">${c.qa.map(([q, a]) => `<p class="q"><b>Question :</b> ${rich(q)}</p><p class="a"><b>Réponse :</b> ${rich(a)}</p>`).join('')}</div>` : ''}
      ${P(c.paras)}
      ${c.note ? `<p class="note">${rich(c.note)}</p>` : ''}
      <div class="sign"><span>Lu, approuvé et signé :</span> <span class="hand sig">${rich(c.sign || '')}</span></div>
    </div>`;
  },
  report(c) {
    return `<div class="sheet typed report">
      <div class="lh"><div class="lh-org">${rich(c.org)}</div><div class="lh-ref">${rich(c.ref || '')}</div></div>
      <h3 class="doc-title">${rich(c.title)}</h3>
      ${c.meta ? KV(c.meta, 'kv meta') : ''}
      ${(c.sections || []).map((s) => `<section><h4>${rich(s.h)}</h4>${s.p ? P(s.p) : ''}${s.table ? TABLE(s.table.cols, s.table.rows) : ''}</section>`).join('')}
      <div class="sign"><span>Signé :</span> <span class="hand sig">${rich(c.sign || '')}</span></div>
    </div>`;
  },
  form(c) {
    const att = c.attachment ? `<div class="ordo hand-doc">
        <div class="ordo-head">${rich(c.attachment.head)}</div>
        ${c.attachment.lines.map((l) => `<div class="ordo-line">${rich(l)}</div>`).join('')}
        <div class="ordo-date hand">${rich(c.attachment.date)}</div>
        <div class="hand">${rich(c.attachment.patient)}</div>
        ${c.attachment.rx.map((l) => `<div class="hand rx">${rich(l)}</div>`).join('')}
        <div class="hand sig right">${rich(c.attachment.sign)}</div>
        <div class="att-label">Annexe — ordonnance trouvée dans le portefeuille (scellé 2)</div>
      </div>` : '';
    return `<div class="sheet form ${c.hand ? 'handfilled' : ''}">
      <div class="form-head"><div class="form-org">${rich(c.org)}</div><div class="form-ref">${rich(c.ref || '')}</div></div>
      <table class="form-grid">${c.fields.map(([k, v]) => `<tr><th scope="row">${rich(k)}</th><td class="${c.hand ? 'hand' : ''}">${rich(v)}</td></tr>`).join('')}</table>
      ${c.sign ? `<div class="sign"><span>Signature et cachet :</span> <span class="hand sig">${rich(c.sign)}</span>${c.stamp ? `<span class="stamp">${rich(c.stamp)}</span>` : ''}</div>` : ''}
      ${att}
    </div>`;
  },
  photo(c) {
    return `<div class="sheet photoboard">
      <div class="pb-ref">${rich(c.ref)}</div>
      <div class="plates">${c.plates.map((p) => `<figure class="plate"><div class="ill zoomable">${illustration(p.ill, p.params)}</div><figcaption>${rich(p.caption)}</figcaption></figure>`).join('')}</div>
    </div>`;
  },
  map(c) {
    return `<div class="sheet mapsheet">
      <div class="pb-ref">${rich(c.ref)}</div>
      <div class="ill zoomable map">${illustration(c.ill)}</div>
      <ul class="notes">${c.notes.map((n) => `<li>${rich(n)}</li>`).join('')}</ul>
      ${c.table ? TABLE(c.table.cols, c.table.rows) : ''}
    </div>`;
  },
  table(c) {
    return `<div class="sheet registry">
      <div class="reg-head"><div class="reg-org">${rich(c.org)}</div><h3 class="doc-title">${rich(c.title)}</h3></div>
      ${c.intro ? `<p class="intro">${rich(c.intro)}</p>` : ''}
      ${TABLE(c.cols, c.rows, 'grid reg')}
      ${c.notes ? `<ul class="notes">${c.notes.map((n) => `<li>${rich(n)}</li>`).join('')}</ul>` : ''}
    </div>`;
  },
  press(c) {
    return `<div class="sheet press ${c.old ? 'old' : ''}">
      <div class="mast">${rich(c.masthead)}</div>
      <div class="mast-sub"><span>${rich(c.date)}</span><span>${rich(c.issue)}</span></div>
      <div class="kicker">${rich(c.kicker)}</div>
      <h3 class="headline">${rich(c.headline)}</h3>
      <p class="standfirst">${rich(c.standfirst)}</p>
      ${c.photo ? `<figure class="press-photo"><div class="ill">${illustration(c.photo.ill)}</div><figcaption>${rich(c.photo.caption)}</figcaption></figure>` : ''}
      <div class="byline">${rich(c.byline)}</div>
      <div class="cols">${P(c.paras)}</div>
      ${c.sidebar ? `<aside class="sidebar"><h4>${rich(c.sidebar.h)}</h4>${P(c.sidebar.paras)}</aside>` : ''}
    </div>`;
  },
  audio(c, piece) {
    return `<div class="sheet audio">
      <div class="audio-head"><span class="tape" aria-hidden="true">◉ ◉</span> TRANSCRIPTION D’ENREGISTREMENT</div>
      <div class="audio-ref">${rich(c.ref)}</div>
      <div class="audio-player" data-audio="${esc(piece.id)}"></div>
      <div class="transcript">${c.lines.map((l) => `<p><b class="sp">${rich(l.sp)} :</b> ${rich(l.t)}</p>`).join('')}</div>
    </div>`;
  },
  ticket(c) {
    return `<div class="ticket">
      <div class="t-shop">${rich(c.shop)}</div>
      ${c.addr.map((a) => `<div class="t-c">${rich(a)}</div>`).join('')}
      <div class="t-sep"></div><div class="t-c">${rich(c.dt)}</div><div class="t-sep"></div>
      ${c.lines.map(([l, v]) => `<div class="t-line"><span>${rich(l)}</span><span>${rich(v)}</span></div>`).join('')}
      <div class="t-sep"></div><div class="t-line t-total"><span>TOTAL EUR</span><span>${rich(c.total)}</span></div><div class="t-sep"></div>
      ${c.pay.map((a) => `<div class="t-c">${rich(a)}</div>`).join('')}
      <div class="t-sep"></div>${c.footer.map((a) => `<div class="t-c small">${rich(a)}</div>`).join('')}
      <div class="t-barcode" aria-hidden="true"></div>
    </div>${c.note ? `<p class="clip-note">${rich(c.note)}</p>` : ''}`;
  },
  letter(c) {
    return `<div class="sheet letter ${c.burn ? 'burnt-paper' : ''}">
      <div class="lt-ref">${rich(c.ref)}</div>
      <div class="lined hand">${c.lines.map((l) => `<p>${rich(l)}</p>`).join('')}</div>
    </div>`;
  },
  bank(c) {
    return `<div class="sheet bank">
      <div class="bk-head"><div class="bk-name">${rich(c.bank)}</div><div class="bk-title">${rich(c.title)}</div></div>
      <div class="bk-holder">${rich(c.holder)}<br>${rich(c.account)}</div>
      ${TABLE(c.cols, c.rows, 'grid bk')}
      ${c.handNote ? `<div class="margin-note hand">${rich(c.handNote)}</div>` : ''}
      <p class="small">${rich(c.footer)}</p>
    </div>`;
  },
  invoice(c) {
    return `<div class="sheet invoice">
      <div class="inv-head"><div><div class="inv-co">${rich(c.company)}</div>${c.addr.map((a) => `<div class="small">${rich(a)}</div>`).join('')}</div><div class="inv-title">${rich(c.title)}</div></div>
      <div class="inv-client"><b>Client :</b> ${rich(c.client)}<br><b>Véhicule :</b> ${rich(c.vehicle)}</div>
      <table class="grid inv"><thead><tr><th scope="col">Désignation</th><th scope="col">Montant €</th></tr></thead><tbody>${c.lines.map(([l, v]) => `<tr><td>${rich(l)}</td><td class="num">${rich(v)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Total</td><td class="num">${rich(c.total)}</td></tr></tfoot></table>
      ${(c.notes || []).map((n) => `<p class="small">${rich(n)}</p>`).join('')}
    </div>
    ${c.check ? `<div class="sheet typed" style="margin-top:1rem"><h3 class="doc-title">${rich(c.check.title)}</h3>${TABLE(c.check.cols, c.check.rows)}</div>` : ''}`;
  },
  cctv(c) {
    return `<div class="sheet cctvlog">
      <div class="cc-head">${rich(c.cam)}</div>
      <div class="cc-period">${rich(c.period)}</div>
      ${c.note ? `<p class="small">${rich(c.note)}</p>` : ''}
      ${TABLE(['Heure', 'Événement', 'Sens'], c.rows, 'grid mono')}
      ${c.frames ? `<div class="frames">${c.frames.map((fr) => `<figure class="frame"><div class="ill zoomable">${cctv({ t: fr.t, cam: c.cam.split(' — ')[0], scene: fr.scene })}</div><figcaption>${esc(fr.t)}</figcaption></figure>`).join('')}</div>` : ''}
    </div>`;
  },
  dossier(c) {
    const t = c.transfer;
    return `<div class="sheet dossier">
      <div class="pb-ref">${rich(c.ref)}</div>
      <div class="folder"><div class="folder-tab">${esc(c.label)}</div></div>
      <div class="cipher-note hand-doc"><div class="lined hand">${c.cipher.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>
      <div class="transfer"><div class="tr-head">${rich(t.bank)}</div>${KV(t.rows)}</div>
    </div>`;
  },
  phone(c) {
    return `<div class="sheet access-card"><div class="ac-ico" aria-hidden="true"><svg viewBox="0 0 24 40" width="40" height="64"><rect x="1" y="1" width="22" height="38" rx="4" fill="none" stroke="#111" stroke-width="2"/><rect x="4" y="5" width="16" height="26" fill="#ddd"/><circle cx="12" cy="35" r="1.8" fill="#111"/></svg></div><h3>Scellé numérique</h3><p>${rich(c.ref)}</p><p>Ouvrez l’écran <b>Téléphone</b> de l’application (QR ci-contre, ou code <b>TEL</b>). Un code à 4 chiffres est requis.</p><a class="btn" href="#/phone">Ouvrir le téléphone</a></div>`;
  },
  mail(c) {
    return `<div class="sheet mailcard">
      <div class="postit hand">${c.postit.map((l) => `<div>${rich(l)}</div>`).join('')}</div>
      <div class="access-card"><h3>Messagerie de la victime</h3><p>${rich(c.ref)}</p><p>Ouvrez l’écran <b>Messagerie</b> de l’application (code <b>MAIL</b>). Mot de passe requis.</p><a class="btn" href="#/mail">Ouvrir la messagerie</a></div>
    </div>`;
  }
};

export function renderPiece(piece, opts = {}) {
  const r = renderers[piece.type];
  if (!r) throw new Error('Type de pièce inconnu : ' + piece.type);
  return `<article class="piece type-${piece.type}" id="piece-${piece.id}" data-piece="${piece.id}">${opts.noHead ? '' : head(piece, opts)}<div class="pc-body">${r(piece.content, piece)}</div></article>`;
}

// Transcriptions « pli scellé » pour le papier (téléphone et messagerie)
export function renderPhoneTranscript(phone) {
  const a = phone.act1;
  return `<div class="sheet typed sealed-transcript">
    <h3 class="doc-title">Transcription du téléphone de la victime</h3>
    <p class="small">Contenu tel qu’il apparaît une fois l’appareil déverrouillé (avant toute récupération par le laboratoire).</p>
    <h4>Messages</h4>${a.threads.map((t) => `<p><b>${rich(t.with)}</b> (${esc(t.number)})</p><ul>${t.msgs.map((m) => `<li>${m[0] === 'out' ? '→ envoyé' : '← reçu'} ${esc(m[1])} : « ${rich(m[2])} »</li>`).join('')}</ul>`).join('')}
    <h4>Journal d’appels</h4><ul>${a.calls.map((c) => `<li>${esc(c[0])} — ${esc(c[1])} — ${rich(c[2])} — ${esc(c[3])}</li>`).join('')}</ul>
    <h4>Photos</h4><ul>${a.photos.map((p) => `<li>${rich(p.caption)}</li>`).join('')}</ul>
    <h4>Notes</h4><ul>${a.notes.map((n) => `<li><b>${rich(n.title)}</b> — ${rich(n.body)}</li>`).join('')}</ul>
    <h4>Carte — historique des positions</h4><ul>${a.map.map((m) => `<li>${esc(m[0])} — ${rich(m[1])}</li>`).join('')}</ul>
  </div>`;
}

export function renderMailTranscript(mails) {
  return `<div class="sheet typed sealed-transcript"><h3 class="doc-title">Transcription de la messagerie de la victime</h3>
  ${mails.map((m) => `<div class="mail-print"><div class="small"><b>De :</b> ${rich(m.from)} — <b>À :</b> ${rich(m.to)} — ${esc(m.date)}</div><div><b>Objet :</b> ${rich(m.subject)}</div><p>${rich(m.body)}</p></div>`).join('')}</div>`;
}

// ---------- Export texte brut (sous-agent, validation) ----------
export function pieceText(piece, phone) {
  const c = piece.content; const L = [];
  const add = (s) => L.push(plain(s));
  L.push(`# ${piece.id} — ${plain(piece.title)} (${plain(piece.support)})`);
  const walk = (v) => {
    if (v == null) return;
    if (typeof v === 'string') { add(v); return; }
    if (typeof v === 'number') { add(String(v)); return; }
    if (Array.isArray(v)) { if (v.every((x) => typeof x === 'string')) add(v.join(' | ')); else v.forEach(walk); return; }
    for (const [k, val] of Object.entries(v)) {
      if (['ill', 'scene', 'screen', 'voices', 'burn', 'old', 'hand'].includes(k)) continue;
      if (k === 'params') { if (val.date !== undefined) add(`[Photo : aiguilles ${val.h} h ${String(val.m).padStart(2, '0')}, guichet de date : ${val.date}]`); continue; }
      walk(val);
    }
  };
  walk(c);
  if (piece.type === 'cctv' && c.frames) c.frames.forEach((fr) => add(`[Vignette ${fr.t} : ${({ onelight: 'voiture claire arrivant, seul le feu avant côté passager est allumé', 'onelight-back': 'voiture claire repartant, feux arrière', peugeot: 'Peugeot 3008 blanche GH-418-KT arrivant, seul le feu avant côté passager est allumé', clio: 'Clio blanche, deux feux avant allumés', taxi: 'taxi, une piétonne monte', corridor: 'femme portant un carton dans le couloir administratif', suv: 'SUV noir, deux feux', scooter: 'scooter, casque', 'scooter-back': 'scooter repartant' })[fr.scene] || fr.scene}]`));
  if (piece.type === 'photo') c.plates.forEach((p) => { if (p.ill === 'scene') add('[Photo 1 : corps sur le dos sur les rochers, téléphone dans une flaque, échelle de service à droite, manteau sec au dos]'); });
  if (piece.type === 'phone' && phone) L.push(plain(renderPhoneTranscriptText(phone)));
  return L.join('\n');
}

export function renderPhoneTranscriptText(phone) {
  const a = phone.act1; const L = ['Contenu du téléphone déverrouillé :'];
  a.threads.forEach((t) => { L.push(`Conversation avec ${t.with} (${t.number}) :`); t.msgs.forEach((m) => L.push(`  ${m[0] === 'out' ? 'envoyé' : 'reçu'} ${m[1]} : « ${m[2]} »`)); });
  L.push('Appels :'); a.calls.forEach((c) => L.push(`  ${c.join(' — ')}`));
  L.push('Photos :'); a.photos.forEach((p) => L.push(`  ${p.caption}${p.params ? ` [aiguilles ${p.params.h} h ${p.params.m}, date ${p.params.date}]` : ''}`));
  L.push('Notes :'); a.notes.forEach((n) => L.push(`  ${n.title} : ${n.body}`));
  L.push('Carte :'); a.map.forEach((m) => L.push(`  ${m[0]} ${m[1]}`));
  return L.join('\n');
}

export { frTypo };
