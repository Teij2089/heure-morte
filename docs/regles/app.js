// Mon cycle — application de suivi des règles, 100 % locale.
// Aucune donnée ne quitte le téléphone : pas de serveur, pas de compte, pas de traceur.

import * as C from './cycle.js';
import * as T from './contenu.js';
import * as S from './stockage.js';

const { todayISO, addDays, diffDays, formatDate, relative, plural } = C;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = {
  profileId: null,
  profile: null,
  data: null,
  view: 'today',
  calMonth: null,
  locked: false,
  hiddenAt: null,
  selectedBar: null
};

// ---------------------------------------------------------------------------
// Contexte calculé (recalculé à chaque affichage : les données sont petites)
// ---------------------------------------------------------------------------

function ctx() {
  const today = todayISO();
  const d = state.data;
  const s = d.settings;
  const method = T.CONTRACEPTION.find(m => m.id === s.contraception.method) || T.CONTRACEPTION[0];
  const prediction = C.predict(d.periods, s, today);
  const periodDays = C.periodDaySet(d.periods, today, prediction.avg.periodLength);
  const pregnant = !!d.pregnancy;
  const showFertility = s.showFertility && !method.hormonal && !pregnant;
  const current = C.currentPeriod(d.periods, today, prediction.avg.periodLength);
  return { today, d, s, method, prediction, periodDays, showFertility, current, pregnant };
}

function save({ rerender = true } = {}) {
  const ok = S.saveData(state.profileId, state.data);
  if (!ok) toast('⚠️ Impossible d’enregistrer : la mémoire du téléphone est peut-être pleine.', { duration: 6000 });
  if (rerender) render();
}

function entry(day, create = false) {
  let e = state.data.days[day];
  if (!e && create) e = state.data.days[day] = {};
  return e || null;
}

function cleanEntry(day) {
  const e = state.data.days[day];
  if (!e) return;
  for (const [k, v] of Object.entries(e)) {
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) delete e[k];
    else if (k === 'pain' && typeof v === 'object' && !Object.values(v).some(x => x > 0)) delete e[k];
  }
  if (!Object.keys(e).length) delete state.data.days[day];
}

function hasLog(e) {
  return !!e && Object.keys(e).length > 0;
}

// ---------------------------------------------------------------------------
// Apparence
// ---------------------------------------------------------------------------

function applyLook() {
  const s = state.data ? state.data.settings : { theme: 'poudre', dark: 'auto', textSize: 'normal' };
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  let dark = s.dark;
  if (dark === 'auto') dark = matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair';
  root.dataset.mode = dark;
  root.dataset.text = s.textSize || 'normal';
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  if (bg) $('meta[name=theme-color]').content = bg;
  if (state.data) S.saveLook(s);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyLook);

// ---------------------------------------------------------------------------
// Écrans
// ---------------------------------------------------------------------------

function showScreen(id) {
  for (const s of $$('.screen')) s.hidden = s.id !== id;
  window.scrollTo(0, 0);
}

const TITLES = { today: 'Aujourd’hui', calendar: 'Calendrier', history: 'Historique', settings: 'Réglages' };

function render() {
  if (!state.data || state.locked) return;
  showScreen('screen-main');
  $('#view-title').textContent = TITLES[state.view];
  for (const b of $$('.tabbar button')) {
    if (b.dataset.view === state.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const prof = state.profile;
  $('#profile-chip').innerHTML = `<span aria-hidden="true">${esc(prof.emoji)}</span>${S.listProfiles().length > 1 ? `<span>${esc(prof.name)}</span>` : ''}`;
  $('#btn-lock').hidden = !prof.pin;
  const view = $('#view');
  if (state.view === 'today') view.innerHTML = renderToday();
  else if (state.view === 'calendar') view.innerHTML = renderCalendar();
  else if (state.view === 'history') view.innerHTML = renderHistory();
  else view.innerHTML = renderSettings();
}

function go(view) {
  state.view = view;
  render();
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------------------
// Aujourd'hui
// ---------------------------------------------------------------------------

function ringSVG(day, total, phase) {
  const r = 86, c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, day / total));
  const color = phase === 'regles' ? 'var(--period)' : phase === 'ovulation' ? 'var(--ovulation)' : phase === 'fertile' ? 'var(--fertile-text)' : 'var(--accent)';
  return `<svg viewBox="0 0 196 196" aria-hidden="true">
    <circle cx="98" cy="98" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="14"/>
    <circle cx="98" cy="98" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"
      stroke-dasharray="${(c * frac).toFixed(1)} ${c.toFixed(1)}"/>
  </svg>`;
}

function renderToday() {
  const k = ctx();
  if (k.d.pregnancy) return renderPregnancyToday(k);
  const { today, prediction: pr, s } = k;
  let html = '';

  // --- Résumé du cycle ---
  if (!pr.last) {
    html += `<div class="card hero">
      <div class="lock-logo" aria-hidden="true">🌙</div>
      <h2>Bienvenue</h2>
      <p class="muted">Indique le premier jour de tes dernières règles pour voir tes estimations.</p>
      <div class="btn-stack" style="margin-top:14px">
        <button type="button" class="btn btn-period btn-big" data-act="start-today">🩸 Mes règles ont commencé aujourd’hui</button>
        <button type="button" class="btn btn-soft btn-big" data-act="pick-last">📅 Choisir la date de mes dernières règles</button>
      </div>
    </div>`;
  } else {
    const showPhase = visiblePhase(k, today);
    const ph = showPhase ? C.PHASES[showPhase] : null;
    let countdown = '', sub = '';
    if (k.current) {
      const n = diffDays(k.current.start, today) + 1;
      countdown = `Règles : jour ${n}`;
      sub = `Durée habituelle : environ ${plural(pr.avg.periodLength, 'jour', 'jours')}`;
    } else if (pr.late > 0) {
      countdown = `Retard de ${plural(pr.late, 'jour', 'jours')}`;
      sub = `Règles attendues vers le ${formatDate(pr.theoreticalNext)}`;
    } else {
      countdown = pr.daysUntil === 0 ? 'Règles prévues aujourd’hui' : pr.daysUntil === 1 ? 'Règles prévues demain' : `Règles dans ${pr.daysUntil} jours`;
      sub = `Vers le ${formatDate(pr.next, { weekday: true })} (± ${plural(pr.avg.margin, 'jour', 'jours')})`;
    }
    html += `<div class="card hero">
      <div class="ring">${ringSVG(pr.cycleDay, Math.max(pr.avg.cycleLength, pr.cycleDay), showPhase)}
        <div class="ring-center"><div class="ring-day">J${pr.cycleDay}</div><div class="ring-label">jour du cycle</div></div>
      </div>
      ${ph ? `<span class="phase-pill ${showPhase}">${esc(ph.label)}</span>` : ''}
      <div class="countdown">${esc(countdown)}</div>
      <p class="muted">${esc(sub)}</p>
      <div class="btn-stack" style="margin-top:16px">
        ${k.current
          ? `<button type="button" class="btn btn-primary btn-big" data-act="end-today">✓ Mes règles sont terminées</button>`
          : `<button type="button" class="btn btn-period btn-big" data-act="start-today">🩸 Mes règles ont commencé aujourd’hui</button>`}
        <button type="button" class="link" data-act="go-calendar">Ce n’était pas aujourd’hui ? Corriger dans le calendrier</button>
      </div>
    </div>`;
  }

  // --- Rappels et messages ---
  html += renderBanners(k);

  // --- Journal du jour ---
  html += renderJournalCard(k, today);

  // --- Prédictions ---
  if (pr.last) {
    const ov = pr.currentOvulation && pr.currentOvulation >= today ? pr.currentOvulation : pr.upcoming[0] && pr.upcoming[0].ovulation >= today ? pr.upcoming[0].ovulation : pr.upcoming[1] && pr.upcoming[1].ovulation;
    html += `<div class="card">
      <h2>Mes estimations</h2>
      <div class="stats-grid">
        <div class="stat"><b>${formatDate(pr.next, { short: true })}</b><span>Prochaines règles</span></div>
        <div class="stat"><b>${pr.avg.cycleLength} j</b><span>Cycle moyen</span></div>
        <div class="stat"><b>${pr.avg.periodLength} j</b><span>Règles en moyenne</span></div>
        ${k.showFertility && ov ? `<div class="stat"><b>${formatDate(ov, { short: true })}</b><span>Ovulation estimée</span></div>`
          : `<div class="stat"><b>${pr.avg.count}</b><span>${pr.avg.count > 1 ? 'Cycles enregistrés' : 'Cycle enregistré'}</span></div>`}
      </div>
      <p class="hint" style="margin-top:10px">${pr.avg.fromHistory
        ? `Calculé à partir de ${plural(pr.avg.count, 'cycle réel', 'cycles réels')}${pr.avg.count < 3 ? ' et de tes réglages : ça devient plus précis à chaque cycle.' : '.'}`
        : 'Calculé à partir de tes réglages : ça deviendra plus précis dès ton prochain cycle.'}</p>
      ${!k.showFertility && k.method.hormonal ? `<p class="hint">Avec une contraception hormonale (${esc(k.method.label.toLowerCase())}), l’ovulation est en général bloquée : les estimations d’ovulation et de fertilité sont masquées.</p>` : ''}
    </div>`;
  }

  // --- Conseil ---
  if (s.tips && pr.last) {
    html += tipCard(visiblePhase(k, today) || 'folliculaire');
  }

  html += footerNote();
  return html;
}

// Phase affichée : sans fertilité (contraception hormonale, option désactivée),
// « fertilité » et « ovulation » deviennent « après les règles » / « avant les règles ».
function visiblePhase(k, day) {
  const pr = k.prediction;
  const phase = C.phaseOf(day, { periodDays: k.periodDays, prediction: pr });
  if (!phase || k.showFertility || !['fertile', 'ovulation'].includes(phase)) return phase;
  return day < addDays(pr.theoreticalNext, -C.LUTEAL) ? 'folliculaire' : 'luteale';
}

function tipCard(phase) {
  const list = T.TIPS[phase] || T.TIPS.folliculaire;
  const n = Math.floor(Date.now() / C.DAY);
  const tip = list[n % list.length];
  return `<div class="card tip"><div class="t-icon" aria-hidden="true">🌿</div><div><h3>Petite idée bien-être</h3><p>${esc(tip)}</p></div></div>`;
}

function footerNote() {
  return `<p class="disclaimer">ℹ️ Les dates sont des <b>estimations</b>. Cette application n’est ni un moyen de contraception, ni un outil de diagnostic. En cas de douleur inhabituelle, de saignements très abondants ou de retard important, consulte un professionnel de santé.</p>
    <p class="privacy-line">🔒 Tes données restent uniquement sur ce téléphone.</p>`;
}

function banner({ icon = 'ℹ️', html, actions = '', warn = false, close = null }) {
  return `<div class="banner${warn ? ' warn' : ''}"><div class="b-icon" aria-hidden="true">${icon}</div>
    <div class="b-body">${html}${actions ? `<div class="b-actions">${actions}</div>` : ''}</div>
    ${close ? `<button type="button" class="b-close" data-act="dismiss" data-id="${esc(close)}" aria-label="Fermer ce message">×</button>` : ''}</div>`;
}

function renderBanners(k) {
  const { today, d, s, prediction: pr } = k;
  let html = '';
  const r = s.reminders;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  if (!standalone && !d.dismissed['installer']) {
    html += banner({
      icon: '📲', close: 'installer',
      html: `<p><b>Installe l’application sur ton écran d’accueil</b> avant de l’utiliser au quotidien : dans Safari, touche <b>Partager</b> puis <b>Sur l’écran d’accueil</b>.</p><p class="small muted">Sur iPhone, l’application installée garde ses propres données, séparées de Safari.</p>`
    });
  }

  // Contraception du jour
  const ct = C.contraceptionToday(s.contraception, today);
  if (r.contraception && ct) {
    const e = entry(today);
    if (ct.kind === 'pilule' && ct.active) {
      const done = e && e.pill;
      html += banner({
        icon: '💊',
        html: done ? `<p>${e.pill === 'prise' ? '✓ Pilule notée comme prise aujourd’hui.' : 'Oubli noté aujourd’hui. En cas d’oubli, vérifie la notice de ta pilule ou demande conseil à un pharmacien.'}</p>`
          : `<p><b>${r.discreet ? T.DISCREET_TEXT : 'Pilule du jour'}</b> · ${esc(ct.text)}${s.contraception.hour ? ` · vers ${esc(s.contraception.hour.replace(':', ' h '))}` : ''}</p>`,
        actions: done ? `<button type="button" class="btn btn-ghost" data-act="pill" data-v="">Annuler</button>`
          : `<button type="button" class="btn btn-primary" data-act="pill" data-v="prise">✓ Prise</button><button type="button" class="btn btn-ghost" data-act="pill" data-v="oubli">Oubli</button>`
      });
    } else if (ct.kind === 'pilule' && !ct.active && ct.text) {
      html += banner({ icon: '💊', html: `<p>${esc(ct.text)}${ct.resume ? ` · reprise ${relative(diffDays(today, ct.resume))}` : ''}</p>` });
    } else if ((ct.kind === 'patch' || ct.kind === 'anneau') && (ct.change || !ct.active)) {
      html += banner({ icon: '🗓️', html: `<p><b>${r.discreet ? T.DISCREET_TEXT : esc(T.CONTRACEPTION.find(m => m.id === ct.kind).label)}</b> · ${esc(ct.text)}</p>` });
    } else if (ct.until && ct.left !== undefined && ct.left <= 60) {
      html += banner({ icon: '🗓️', html: `<p>${esc(ct.text)}. Pense à prendre rendez-vous.</p>`, warn: ct.left < 0 });
    }
  }

  if (!d.pregnancy && pr.last && !k.current) {
    if (r.period && pr.late === 0 && pr.daysUntil >= 0 && pr.daysUntil <= 2) {
      html += banner({ icon: '🌸', html: `<p><b>${r.discreet ? T.DISCREET_TEXT : 'Règles prévues ' + relative(pr.daysUntil)}</b>${r.discreet ? ` · prochaines règles ${relative(pr.daysUntil)}` : ''}. Pense à avoir des protections avec toi.</p>` });
    }
    if (r.ovulation && k.showFertility && pr.currentOvulation === today) {
      html += banner({ icon: '🌼', html: '<p>Ovulation estimée aujourd’hui (estimation seulement).</p>' });
    }
  }

  // Stock de protections
  if (s.features.stock && r.stock) {
    const low = T.PROTECTIONS.filter(p => !p.reusable && d.stock[p.id] && d.stock[p.id].qty <= (d.stock[p.id].min ?? 5));
    if (low.length) {
      html += banner({
        icon: '🧺',
        html: `<p>Stock bas : ${low.map(p => `${esc(p.label.toLowerCase())} (${d.stock[p.id].qty})`).join(', ')}.</p>`,
        actions: `<button type="button" class="btn btn-soft" data-act="stock">Mettre à jour</button><button type="button" class="btn btn-ghost" data-act="shopping">🛒 Liste de courses</button>`
      });
    }
  }

  // Alertes informatives
  if (!d.pregnancy) {
    for (const a of C.gentleAlerts(d.periods, s, today)) {
      if (d.dismissed[a.id]) continue;
      html += banner({ icon: '💬', html: `<p>${esc(a.text)}</p>`, warn: true, close: a.id });
    }
  }

  // Règles « en cours » depuis longtemps
  const open = C.sortPeriods(d.periods).find(p => !p.end && diffDays(p.start, today) >= 8);
  if (open) {
    html += banner({
      icon: '❓', html: `<p>Tes règles du ${formatDate(open.start)} sont-elles terminées ?</p>`,
      actions: `<button type="button" class="btn btn-soft" data-act="close-open" data-start="${open.start}">Oui, choisir le dernier jour</button>`
    });
  }

  // Sauvegarde
  if (r.backup && (d.periods.length >= 2 || Object.keys(d.days).length >= 10)) {
    const since = d.lastBackup ? Math.floor((Date.now() - d.lastBackup) / C.DAY) : null;
    if ((since === null || since > 60) && !d.dismissed['backup-' + Math.floor(Date.now() / (30 * C.DAY))]) {
      html += banner({
        icon: '💾', close: 'backup-' + Math.floor(Date.now() / (30 * C.DAY)),
        html: `<p>${since === null ? 'Tu n’as encore jamais fait de sauvegarde.' : `Dernière sauvegarde il y a ${since} jours.`} Une sauvegarde évite de tout perdre en changeant de téléphone.</p>`,
        actions: `<button type="button" class="btn btn-soft" data-act="backup">Faire une sauvegarde</button>`
      });
    }
  }
  return html;
}

function renderJournalCard(k, day) {
  const e = entry(day);
  const tags = journalTags(e);
  return `<div class="card">
    <div class="card-head"><h2>Mon journal du jour</h2><span class="muted small">${formatDate(day, { weekday: true })}</span></div>
    ${tags.length ? `<div class="journal-summary">${tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>` : '<p class="muted">Flux, douleurs, humeur, énergie… moins de 30 secondes.</p>'}
    <button type="button" class="btn ${tags.length ? 'btn-soft' : 'btn-primary'} btn-big" data-act="journal" data-day="${day}">${tags.length ? '✏️ Modifier mon journal' : '📝 Remplir mon journal'}</button>
  </div>`;
}

function journalTags(e) {
  if (!e) return [];
  const out = [];
  if (e.flow) { const f = T.FLOWS.find(x => x.id === e.flow); if (f) out.push(`🩸 ${f.label}`); }
  if (e.pain) for (const p of T.PAINS) if (e.pain[p.id] > 0) out.push(`⚡ ${p.label} : ${T.PAIN_LEVELS[e.pain[p.id]].toLowerCase()}`);
  if (e.mood) for (const m of [].concat(e.mood)) { const x = T.MOODS.find(y => y.id === m); if (x) out.push(`${x.emoji} ${x.label}`); }
  if (e.energy) { const x = T.ENERGY.find(y => y.id === e.energy); if (x) out.push(`${x.emoji} ${x.label}`); }
  if (e.symptoms) for (const sy of e.symptoms) { const x = T.SYMPTOMS.find(y => y.id === sy); if (x) out.push(esc(x.label)); }
  if (e.pill) out.push(e.pill === 'prise' ? '💊 Prise' : '💊 Oubli');
  if (e.bbt) out.push(`🌡️ ${String(e.bbt).replace('.', ',')} °C`);
  if (e.mucus) { const x = T.MUCUS.find(y => y.id === e.mucus); if (x) out.push(`💧 ${esc(x.label)}`); }
  if (e.sex) out.push('❤️ Rapport');
  if (e.libido) out.push(`✨ Libido ${T.LIBIDO.find(l => l.id === e.libido)?.label.toLowerCase() || ''}`);
  if (e.note) out.push('🗒️ Note');
  return out;
}

// ---------------------------------------------------------------------------
// Grossesse et post-partum
// ---------------------------------------------------------------------------

function renderPregnancyToday(k) {
  const { today, d } = k;
  const pg = d.pregnancy;
  let html = '';
  if (pg.mode === 'grossesse') {
    const info = C.pregnancyInfo(pg.lmp, today);
    const fruit = T.fruitFor(info.week);
    const steps = T.PREGNANCY_STEPS.filter(st => info.week >= st.from && info.week <= st.to);
    html += `<div class="card hero">
      <div class="lock-logo" aria-hidden="true">${fruit ? fruit[2] : '🌱'}</div>
      <div class="countdown">${plural(info.fullWeeks, 'semaine', 'semaines')}${info.extraDays ? ` et ${plural(info.extraDays, 'jour', 'jours')}` : ''}</div>
      <p class="muted">depuis le début des dernières règles (${info.week}e semaine, ${info.trimester === 1 ? '1er' : info.trimester + 'e'} trimestre)</p>
      ${fruit ? `<p style="margin-top:12px">Bébé a à peu près la taille d’<b>${esc(fruit[1])}</b>.</p>` : ''}
      <div class="stats-grid" style="margin-top:14px">
        <div class="stat"><b>${formatDate(info.due, { short: true, year: true })}</b><span>Date estimée d’accouchement</span></div>
        <div class="stat"><b>${info.left > 0 ? plural(info.left, 'jour', 'jours') : 'Terme atteint'}</b><span>${info.left > 0 ? 'Encore environ' : ''}</span></div>
      </div>
    </div>`;
    html += `<div class="card"><h2>À prévoir en ce moment</h2>
      ${steps.length ? steps.map(st => `<p>📌 ${esc(st.text)}</p>`).join('') : '<p class="muted">Rien de particulier cette semaine.</p>'}
      <p class="hint">Repères généraux : ta sage-femme ou ton médecin te donnera le calendrier exact de ton suivi.</p>
      <button type="button" class="btn btn-soft btn-big" data-act="pg-steps" style="margin-top:8px">Voir tout le calendrier de suivi</button>
    </div>`;
    html += renderJournalCard(k, today);
    html += tipCard('grossesse');
    html += `<div class="card"><div class="btn-stack">
      <button type="button" class="btn btn-primary btn-big" data-act="pg-birth">👶 Bébé est né</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="pg-stop">Arrêter le suivi de grossesse</button>
    </div></div>`;
  } else {
    const birth = pg.birth || today;
    const days = diffDays(birth, today);
    const weeks = Math.floor(days / 7);
    const steps = T.POSTPARTUM_STEPS.filter(st => weeks >= st.from && weeks <= st.to);
    html += `<div class="card hero">
      <div class="lock-logo" aria-hidden="true">🤍</div>
      <div class="countdown">${weeks < 1 ? plural(days, 'jour', 'jours') : plural(weeks, 'semaine', 'semaines')} depuis la naissance</div>
      <p class="muted">Mode post-partum · naissance le ${formatDate(birth, { year: true })}</p>
    </div>`;
    html += `<div class="card"><h2>À prévoir</h2>${steps.map(st => `<p>📌 ${esc(st.text)}</p>`).join('') || '<p class="muted">Prends soin de toi.</p>'}
      <p class="hint">Repères généraux, à confirmer avec ta sage-femme ou ton médecin.</p></div>`;
    html += renderJournalCard(k, today);
    html += tipCard('postpartum');
    html += `<div class="card"><div class="btn-stack">
      <button type="button" class="btn btn-period btn-big" data-act="pp-return">🩸 Mes règles sont revenues (retour de couches)</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="pg-stop">Quitter le mode post-partum</button>
    </div></div>`;
  }
  html += renderBanners(k);
  html += footerNote();
  return html;
}

// ---------------------------------------------------------------------------
// Calendrier
// ---------------------------------------------------------------------------

function renderCalendar() {
  const k = ctx();
  const { today } = k;
  if (!state.calMonth) state.calMonth = today.slice(0, 7);
  const [y, m] = state.calMonth.split('-').map(Number);
  const first = `${state.calMonth}-01`;
  const startDow = (C.toDate(first).getUTCDay() + 6) % 7; // lundi = 0
  const gridStart = addDays(first, -startDow);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((startDow + daysInMonth) / 7) * 7;
  const prediction = k.pregnant ? null : k.prediction;
  let grid = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join('');
  for (let i = 0; i < cells; i++) {
    const day = addDays(gridStart, i);
    const inMonth = day.slice(0, 7) === state.calMonth;
    const mk = C.dayMarks(day, { periodDays: k.periodDays, prediction, showFertility: k.showFertility, today });
    const cls = ['cal-day'];
    if (!inMonth) cls.push('out');
    if (mk.period) cls.push('period');
    else if (mk.predicted) cls.push('predicted');
    else if (mk.ovulation) cls.push('ovulation');
    else if (mk.fertile) cls.push('fertile');
    if (mk.today) cls.push('today');
    const logged = hasLog(entry(day));
    const labels = [formatDate(day, { weekday: true, year: true })];
    if (mk.today) labels.push('aujourd’hui');
    if (mk.period) labels.push('règles');
    if (mk.predicted) labels.push('règles prévues');
    if (mk.ovulation) labels.push('ovulation estimée');
    if (mk.fertile) labels.push('fertilité estimée');
    if (logged) labels.push('journal rempli');
    grid += `<button type="button" class="${cls.join(' ')}" data-act="day" data-day="${day}" aria-label="${esc(labels.join(', '))}">
      ${Number(day.slice(8))}${logged ? '<i class="dot" aria-hidden="true"></i>' : ''}</button>`;
  }
  const title = `${C.monthName(m - 1)} ${y}`;
  return `<div class="card">
    <div class="cal-head">
      <button type="button" class="cal-nav" data-act="month" data-d="-1" aria-label="Mois précédent">‹</button>
      <h2>${title}</h2>
      <button type="button" class="cal-nav" data-act="month" data-d="1" aria-label="Mois suivant">›</button>
    </div>
    <div class="cal-grid">${grid}</div>
    ${state.calMonth !== today.slice(0, 7) ? '<div class="center" style="margin-top:8px"><button type="button" class="link" data-act="month-today">Revenir à aujourd’hui</button></div>' : ''}
    <div class="legend">
      <span><i class="sw period"></i>Règles</span>
      <span><i class="sw predicted"></i>Règles prévues</span>
      ${k.showFertility ? '<span><i class="sw fertile"></i>Fertilité estimée</span><span><i class="sw ovulation"></i>Ovulation estimée</span>' : ''}
      <span><i class="sw today"></i>Aujourd’hui</span>
      <span><i class="sw logged"></i>Journal rempli</span>
    </div>
  </div>
  <p class="hint center">Touche un jour pour corriger tes règles ou remplir ton journal.</p>
  ${footerNote()}`;
}

// ---------------------------------------------------------------------------
// Fiche d'un jour (correction des règles + journal)
// ---------------------------------------------------------------------------

function openDaySheet(day) {
  const k = ctx();
  const isPeriod = k.periodDays.has(day);
  const future = day > k.today;
  const e = entry(day) || {};
  const f = state.data.settings.features;
  const ct = state.data.settings.contraception;
  const pillDay = ct.method === 'pilule';
  const moods = [].concat(e.mood || []);
  const pain = e.pain || {};

  let html = `<div class="section">
    <div class="switch-row"><div class="sr-text"><b>Jour de règles</b><small>${future ? 'Jour à venir : tu pourras le marquer le moment venu.' : 'Active ou désactive pour corriger les dates.'}</small></div>
      <label class="switch"><input type="checkbox" id="d-period" ${isPeriod ? 'checked' : ''} ${future ? 'disabled' : ''} aria-label="Jour de règles"><span></span></label></div>
  </div>`;
  if (!future) {
    html += `<div class="section"><h3>Flux</h3><div class="chips" data-group="flow">
      ${T.FLOWS.map(fl => `<button type="button" class="chip flow" data-v="${fl.id}" aria-pressed="${e.flow === fl.id}">${fl.dots ? `<span class="flow-dots" aria-hidden="true">${'💧'.repeat(fl.dots)}</span>` : ''}${fl.label}</button>`).join('')}
    </div><p class="hint">« Traces » ne compte pas comme un jour de règles.</p></div>`;

    html += `<div class="section"><h3>Douleurs</h3>
      ${T.PAINS.map(p => `<div class="pain-row"><span>${p.label}</span><div class="seg" role="group" aria-label="Douleur ${p.label}" data-pain="${p.id}">
        ${T.PAIN_LEVELS.map((l, i) => `<button type="button" data-v="${i}" class="lvl${i}" aria-pressed="${(pain[p.id] || 0) === i}">${l}</button>`).join('')}
      </div></div>`).join('')}
    </div>`;

    html += `<div class="section"><h3>Humeur <small>plusieurs choix possibles</small></h3><div class="chips" data-group="mood" data-multi="1">
      ${T.MOODS.map(m => `<button type="button" class="chip" data-v="${m.id}" aria-pressed="${moods.includes(m.id)}"><span class="e" aria-hidden="true">${m.emoji}</span>${m.label}</button>`).join('')}
    </div></div>`;

    html += `<div class="section"><h3>Énergie</h3><div class="chips" data-group="energy">
      ${T.ENERGY.map(m => `<button type="button" class="chip" data-v="${m.id}" aria-pressed="${e.energy === m.id}"><span class="e" aria-hidden="true">${m.emoji}</span>${m.label}</button>`).join('')}
    </div></div>`;

    html += `<div class="section"><h3>Symptômes</h3><div class="chips" data-group="symptoms" data-multi="1">
      ${T.SYMPTOMS.map(m => `<button type="button" class="chip" data-v="${m.id}" aria-pressed="${(e.symptoms || []).includes(m.id)}">${m.label}</button>`).join('')}
    </div></div>`;

    if (pillDay) {
      html += `<div class="section"><h3>Pilule</h3><div class="chips" data-group="pill">
        <button type="button" class="chip" data-v="prise" aria-pressed="${e.pill === 'prise'}">✓ Prise</button>
        <button type="button" class="chip" data-v="oubli" aria-pressed="${e.pill === 'oubli'}">Oubli</button>
      </div></div>`;
    } else if (ct.method !== 'aucune' && ct.method) {
      html += `<div class="section"><h3>Contraception</h3><div class="chips" data-group="pill">
        <button type="button" class="chip" data-v="oubli" aria-pressed="${e.pill === 'oubli'}">Oubli ou problème ce jour-là</button>
      </div></div>`;
    }

    if (f.bbt) {
      html += `<div class="section"><h3>Température au réveil</h3>
        <div class="field"><input class="input" id="d-bbt" type="number" inputmode="decimal" step="0.01" min="34" max="42" placeholder="ex. 36,55" value="${e.bbt ?? ''}" aria-label="Température en degrés"></div>
        <p class="hint">À prendre le matin avant de te lever, toujours de la même façon.</p></div>`;
    }
    if (f.mucus) {
      html += `<div class="section"><h3>Glaire cervicale</h3><div class="chips" data-group="mucus">
        ${T.MUCUS.map(m => `<button type="button" class="chip" data-v="${m.id}" aria-pressed="${e.mucus === m.id}">${m.label}</button>`).join('')}
      </div></div>`;
    }
    if (f.intimacy) {
      html += `<div class="section"><h3>Intimité</h3><div class="chips" data-group="sex">
        <button type="button" class="chip" data-v="protege" aria-pressed="${e.sex === 'protege'}">❤️ Rapport protégé</button>
        <button type="button" class="chip" data-v="non-protege" aria-pressed="${e.sex === 'non-protege'}">❤️ Rapport non protégé</button>
      </div>
      <h3 style="margin-top:12px">Libido</h3><div class="chips" data-group="libido">
        ${T.LIBIDO.map(m => `<button type="button" class="chip" data-v="${m.id}" aria-pressed="${e.libido === m.id}">${m.label}</button>`).join('')}
      </div></div>`;
    }

    html += `<div class="section"><h3>Note</h3>
      <textarea class="input" id="d-note" maxlength="1000" placeholder="Ce que tu veux retenir de cette journée…" aria-label="Note libre">${esc(e.note || '')}</textarea></div>`;
  } else if (!k.pregnant) {
    const pr = k.prediction;
    const up = pr.upcoming.find(u => day >= u.start && day <= u.end);
    html += `<p class="muted">${up ? 'Règles prévues ce jour-là (estimation).' : 'Rien de prévu ce jour-là.'}</p>`;
  }
  html += `<button type="button" class="btn btn-primary btn-big" data-close style="margin-top:8px">Terminé</button>`;

  openSheet(day === k.today ? 'Aujourd’hui' : formatDate(day, { weekday: true, year: C.toDate(k.today).getUTCFullYear() }), html, root => {
    const setPeriod = on => {
      const avgLen = ctx().prediction.avg.periodLength;
      state.data.periods = C.setDay(state.data.periods, day, on, ctx().today, avgLen);
      if (!on) {
        const en = entry(day);
        if (en && en.flow && en.flow !== 'traces') { delete en.flow; cleanEntry(day); }
        $$('[data-group=flow] .chip', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (entry(day) || {}).flow)));
      }
      save();
    };
    $('#d-period', root)?.addEventListener('change', ev => setPeriod(ev.target.checked));

    root.addEventListener('click', ev => {
      const b = ev.target.closest('.chips[data-group] .chip');
      if (b) {
        const group = b.parentElement.dataset.group;
        const multi = b.parentElement.dataset.multi === '1';
        const en = entry(day, true);
        let v = b.dataset.v;
        if (['energy', 'libido'].includes(group)) v = Number(v);
        if (multi) {
          const arr = new Set([].concat(en[group] || []));
          if (arr.has(v)) arr.delete(v); else arr.add(v);
          en[group] = [...arr];
          b.setAttribute('aria-pressed', String(arr.has(v)));
        } else {
          const on = en[group] !== v;
          en[group] = on ? v : null;
          $$('.chip', b.parentElement).forEach(x => x.setAttribute('aria-pressed', 'false'));
          b.setAttribute('aria-pressed', String(on));
          if (group === 'flow' && on && v !== 'traces' && !ctx().periodDays.has(day)) {
            const sw = $('#d-period', root);
            if (sw) sw.checked = true;
            state.data.periods = C.setDay(state.data.periods, day, true, ctx().today, ctx().prediction.avg.periodLength);
          }
        }
        cleanEntry(day);
        save();
        return;
      }
      const sb = ev.target.closest('.seg[data-pain] button');
      if (sb) {
        const en = entry(day, true);
        en.pain = { ...(en.pain || {}), [sb.parentElement.dataset.pain]: Number(sb.dataset.v) };
        $$('button', sb.parentElement).forEach(x => x.setAttribute('aria-pressed', String(x === sb)));
        cleanEntry(day);
        save();
      }
    });
    const note = $('#d-note', root);
    note?.addEventListener('input', () => { entry(day, true).note = note.value.slice(0, 1000); cleanEntry(day); save({ rerender: false }); });
    note?.addEventListener('blur', () => render());
    const bbt = $('#d-bbt', root);
    bbt?.addEventListener('change', () => {
      const v = parseFloat(String(bbt.value).replace(',', '.'));
      entry(day, true).bbt = Number.isFinite(v) && v > 34 && v < 42 ? Math.round(v * 100) / 100 : null;
      cleanEntry(day);
      save();
    });
  });
}

// ---------------------------------------------------------------------------
// Historique et statistiques
// ---------------------------------------------------------------------------

function renderHistory() {
  const k = ctx();
  const { d, s, today } = k;
  const avg = k.prediction.avg;
  const all = C.cycles(d.periods, today, avg.periodLength);
  const reg = C.regularity(avg);
  let html = '';

  html += `<div class="card"><h2>En résumé</h2>
    <div class="stats-grid">
      <div class="stat"><b>${avg.cycleLength} j</b><span>Cycle moyen</span></div>
      <div class="stat"><b>${avg.periodLength} j</b><span>Règles en moyenne</span></div>
      <div class="stat"><b>${avg.min !== null ? `${avg.min}–${avg.max} j` : '—'}</b><span>Cycle le plus court / long</span></div>
      <div class="stat"><b>${all.length}</b><span>${all.length > 1 ? 'Cycles complets' : 'Cycle complet'}</span></div>
    </div>
    <h3 style="margin-top:14px">Régularité : ${esc(reg.label)}</h3>
    <p class="muted small">${esc(reg.detail)}</p>
  </div>`;

  html += `<div class="card"><h2>Durée de mes cycles</h2>${cycleChart(all.slice(-12), avg)}</div>`;

  html += `<div class="card"><h2>Ce qui revient au fil du cycle</h2>${correlationTable(k)}</div>`;

  // Liste des cycles
  const periods = C.sortPeriods(d.periods).reverse();
  html += `<div class="card"><div class="card-head"><h2>Mes cycles</h2><button type="button" class="btn btn-soft" data-act="add-past" style="min-height:44px">＋ Ajouter</button></div>`;
  if (!periods.length) html += '<p class="muted">Aucunes règles enregistrées pour l’instant.</p>';
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i];
    const next = periods[i - 1];
    const end = C.periodEnd(p, today, avg.periodLength);
    const plen = diffDays(p.start, end) + 1;
    const clen = next ? diffDays(p.start, next.start) : null;
    html += `<button type="button" class="list-row" data-act="edit-period" data-start="${p.start}">
      <div class="lr-main"><b>${formatDate(p.start, { year: C.toDate(today).getUTCFullYear() })}</b>
        <small>Règles : ${plural(plen, 'jour', 'jours')}${!p.end ? ' (en cours)' : ''} · ${clen ? `cycle de ${clen} jours` : 'cycle en cours'}</small>
        ${clen ? `<div class="cycle-bar" aria-hidden="true"><i style="width:${Math.min(100, (plen / clen) * 100)}%"></i></div>` : ''}
      </div><span class="chev" aria-hidden="true">›</span></button>`;
  }
  html += '</div>';

  html += `<div class="card"><h2>Partager et exporter</h2><div class="btn-stack">
    <button type="button" class="btn btn-soft btn-big" data-act="report">🩺 Résumé pour le médecin (imprimable / PDF)</button>
    ${s.sharing.enabled ? '<button type="button" class="btn btn-soft btn-big" data-act="share-partner">💌 Envoyer les dates prévues</button>' : ''}
    <button type="button" class="btn btn-soft btn-big" data-act="backup">💾 Sauvegarder mes données</button>
  </div></div>`;
  html += footerNote();
  return html;
}

function cycleChart(list, avg) {
  if (list.length < 1) return '<p class="muted">Le graphique apparaîtra après ton premier cycle complet (deux débuts de règles enregistrés).</p>';
  const W = 340, H = 180, padL = 28, padB = 26, padT = 12;
  const maxV = Math.max(40, ...list.map(c => c.length)) + 2;
  const minV = Math.max(0, Math.min(18, ...list.map(c => c.length)) - 4);
  const y = v => padT + (H - padT - padB) * (1 - (v - minV) / (maxV - minV));
  const slot = (W - padL) / list.length;
  const bw = Math.min(26, slot - 6);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Durée des ${list.length} derniers cycles, moyenne ${avg.cycleLength} jours">`;
  for (const t of [21, 28, 35]) {
    if (t < minV || t > maxV) continue;
    svg += `<line class="grid" x1="${padL}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${padL - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
  }
  list.forEach((c, i) => {
    const x = padL + slot * i + (slot - bw) / 2;
    const top = y(c.length);
    const h = y(minV) - top;
    const sel = state.selectedBar === c.start;
    svg += `<path class="bar${sel ? ' sel' : ''}" d="M${x},${top + 4} q0,-4 4,-4 h${bw - 8} q4,0 4,4 v${Math.max(0, h - 4)} h-${bw} z"/>`;
    svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${formatDate(c.start, { short: true }).split(' ')[1]}</text>`;
    svg += `<rect class="hit" data-act="bar" data-start="${c.start}" x="${padL + slot * i}" y="0" width="${slot}" height="${H}" aria-label="Cycle du ${formatDate(c.start)} : ${c.length} jours" role="button" tabindex="0"/>`;
  });
  svg += `<line class="avg" x1="${padL}" x2="${W}" y1="${y(avg.cycleLength)}" y2="${y(avg.cycleLength)}"/>`;
  svg += `</svg>`;
  const sel = list.find(c => c.start === state.selectedBar);
  const tip = sel ? `Cycle du ${formatDate(sel.start)} au ${formatDate(addDays(sel.next, -1))} : <b>${sel.length} jours</b>, dont ${plural(sel.periodLength, 'jour', 'jours')} de règles.` : 'Touche une barre pour voir le détail. La ligne pointillée montre ta moyenne.';
  return svg + `<p class="chart-tip">${tip}</p><p class="hint">Un cycle entre 21 et 35 jours est considéré comme habituel chez l’adulte.</p>`;
}

function correlationTable(k) {
  const { d, today } = k;
  const e = Object.values(d.days);
  const indicators = [
    ...T.PAINS.map(p => ({ id: 'p-' + p.id, label: `Douleur ${p.label.toLowerCase()}`, test: x => x.pain && x.pain[p.id] > 0 })),
    { id: 'mood-low', label: 'Humeur en baisse', test: x => [].concat(x.mood || []).some(m => T.LOW_MOODS.includes(m)) },
    { id: 'energy-low', label: 'Énergie basse', test: x => x.energy && x.energy <= 2 }
  ];
  for (const sy of T.SYMPTOMS) {
    const n = e.filter(x => (x.symptoms || []).includes(sy.id)).length;
    if (n >= 3) indicators.push({ id: 's-' + sy.id, label: sy.label, test: x => (x.symptoms || []).includes(sy.id) });
  }
  const res = C.correlations(d.days, d.periods, today, indicators, k.prediction.avg.periodLength);
  const totalDays = Object.values(res.counts).reduce((a, b) => a + b, 0);
  if (totalDays < 10 || C.sortPeriods(d.periods).length < 2) {
    return '<p class="muted">Remplis ton journal quelques jours par cycle : après un ou deux cycles, tu verras ici si tes douleurs, ton humeur ou ton énergie reviennent aux mêmes moments.</p>';
  }
  const heads = { regles: 'Règles', folliculaire: 'Après', ovulation: 'Milieu', luteale: 'Avant' };
  const rows = res.rows.filter(r => r.values.some(v => v.n > 0));
  if (!rows.length) return '<p class="muted">Pas encore assez de ressentis notés.</p>';
  let html = `<div style="overflow-x:auto"><table class="heat"><thead><tr><th></th>${C.CORR_PHASES.map(p => `<th scope="col">${heads[p]}</th>`).join('')}</tr></thead><tbody>`;
  for (const r of rows) {
    html += `<tr><th scope="row" class="row">${esc(r.label)}</th>`;
    for (const v of r.values) {
      const pct = v.ratio === null ? null : Math.round(v.ratio * 100);
      const alpha = v.ratio === null ? 0 : 0.08 + v.ratio * 0.82;
      const dark = v.ratio !== null && v.ratio > 0.5;
      html += `<td style="background:color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, var(--surface-2));${dark ? 'color:var(--on-accent)' : ''}">
        <button type="button" data-act="heat" data-txt="${esc(`${r.label} : ${v.n} jour${v.n > 1 ? 's' : ''} sur ${v.of} notés (${heads[v.phase].toLowerCase()})`)}" aria-label="${esc(r.label)}, ${heads[v.phase]} : ${pct === null ? 'pas de données' : pct + ' %'}">${pct === null ? '–' : pct + '%'}</button></td>`;
    }
    html += '</tr>';
  }
  html += `</tbody></table></div><p class="chart-tip" id="heat-tip">Pourcentage des jours notés où le ressenti était présent, selon le moment du cycle.</p>
  <p class="hint">Règles · Après les règles · Milieu du cycle (vers l’ovulation) · Avant les règles. Basé sur ${totalDays} jours de journal.</p>`;
  return html;
}

// ---------------------------------------------------------------------------
// Réglages
// ---------------------------------------------------------------------------

function sw(id, checked, label, small = '') {
  return `<div class="switch-row"><div class="sr-text">${label}${small ? `<small>${small}</small>` : ''}</div>
    <label class="switch"><input type="checkbox" data-set="${id}" ${checked ? 'checked' : ''} aria-label="${esc(label.replace(/<[^>]+>/g, ''))}"><span></span></label></div>`;
}

function row(act, label, small = '', extra = '') {
  return `<button type="button" class="list-row" data-act="${act}" ${extra}><div class="lr-main">${label}${small ? `<small>${small}</small>` : ''}</div><span class="chev" aria-hidden="true">›</span></button>`;
}

function renderSettings() {
  const k = ctx();
  const { s, d } = k;
  const c = s.contraception;
  const method = k.method;
  const last = C.sortPeriods(d.periods).pop();
  const profiles = S.listProfiles();
  let html = '';

  html += `<div class="card"><h2>Mon cycle</h2>
    ${row('set-cycle', 'Durée habituelle du cycle', `${s.cycleLength} jours (sert au démarrage)`)}
    ${row('set-period', 'Durée habituelle des règles', `${s.periodLength} jours`)}
    ${row('pick-last', 'Premier jour des dernières règles', last ? formatDate(last.start, { year: true }) : 'Pas encore indiqué')}
    ${sw('showFertility', s.showFertility, 'Afficher ovulation et fertilité estimées', method.hormonal ? 'Masquées automatiquement avec une contraception hormonale.' : 'Estimations seulement, jamais une méthode de contraception.')}
    ${sw('tips', s.tips, 'Conseils bien-être selon la phase')}
  </div>`;

  html += `<div class="card"><h2>Contraception</h2>
    ${row('set-contra', 'Méthode', esc(method.label) + (c.method === 'pilule' ? ` · ${c.activeDays} j + ${c.pauseDays} j de pause` : ''))}
    ${c.method !== 'aucune' ? sw('rem-contraception', s.reminders.contraception, 'Rappel dans l’application') : ''}
  </div>`;

  html += `<div class="card"><h2>Rappels</h2>
    ${sw('rem-period', s.reminders.period, 'Règles prévues dans 2 jours')}
    ${sw('rem-ovulation', s.reminders.ovulation, 'Jour d’ovulation estimé')}
    ${sw('rem-discreet', s.reminders.discreet, 'Texte discret', '« Petit rappel », sans détail visible.')}
    ${sw('rem-backup', s.reminders.backup, 'Me rappeler de faire une sauvegarde')}
    ${row('calendar-reminders', '📆 Recevoir les rappels même application fermée', 'Ajoute des alertes discrètes au Calendrier de l’iPhone')}
  </div>`;

  html += `<div class="card"><h2>Options du journal</h2>
    ${sw('f-bbt', s.features.bbt, 'Température au réveil')}
    ${sw('f-mucus', s.features.mucus, 'Glaire cervicale')}
    ${sw('f-intimacy', s.features.intimacy, 'Rapports et libido', 'Désactivé par défaut. Visible uniquement dans ton journal.')}
    ${sw('f-stock', s.features.stock, 'Suivi de mes protections')}
    ${s.features.stock ? row('stock', '🧺 Mon stock de protections', stockSummary(d)) : ''}
  </div>`;

  html += `<div class="card"><h2>Apparence</h2>
    <div class="field"><span class="label">Couleur</span><div class="chips" data-setting="theme">
      ${T.THEMES.map(t => `<button type="button" class="chip" data-v="${t.id}" aria-pressed="${s.theme === t.id}">${t.label}</button>`).join('')}</div></div>
    <div class="field"><span class="label">Mode sombre</span><div class="chips" data-setting="dark">
      ${[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([v, l]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${s.dark === v}">${l}</button>`).join('')}</div></div>
    <div class="field"><span class="label">Taille du texte</span><div class="chips" data-setting="textSize">
      ${[['normal', 'Normale'], ['grand', 'Grande']].map(([v, l]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${s.textSize === v}">${l}</button>`).join('')}</div></div>
  </div>`;

  html += `<div class="card"><h2>Confidentialité</h2>
    ${row('set-pin', state.profile.pin ? '🔒 Code de verrouillage : activé' : '🔓 Code de verrouillage', state.profile.pin ? 'Modifier ou retirer le code' : 'Code à 4 chiffres demandé à l’ouverture')}
    ${state.profile.pin ? row('set-lockafter', 'Redemander le code après', s.lockAfter === 0 ? 'Immédiatement' : `${s.lockAfter} min en arrière-plan`) : ''}
    ${row('profiles', '👥 Profils sur ce téléphone', profiles.length > 1 ? `${profiles.length} profils` : 'Ajouter un profil (ex. mère et fille)')}
    ${sw('sharing', s.sharing.enabled, 'Partage des dates prévues', 'Désactivé par défaut. Rien n’est jamais envoyé automatiquement.')}
    ${row('privacy', '🛡️ Où sont mes données ?', 'Comment l’application protège ta vie privée')}
  </div>`;

  html += `<div class="card"><h2>Sauvegarde</h2>
    <p class="hint">${d.lastBackup ? `Dernière sauvegarde : ${new Date(d.lastBackup).toLocaleDateString('fr-FR')}.` : 'Aucune sauvegarde pour l’instant.'}</p>
    <div class="btn-stack">
      <button type="button" class="btn btn-soft btn-big" data-act="backup">💾 Sauvegarder dans un fichier</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="restore">📂 Restaurer une sauvegarde</button>
      <button type="button" class="btn btn-ghost btn-big" data-act="report">🩺 Résumé pour le médecin</button>
    </div>
  </div>`;

  html += `<div class="card"><h2>Grossesse</h2>
    ${d.pregnancy ? `<p>Le mode ${d.pregnancy.mode === 'grossesse' ? 'grossesse' : 'post-partum'} est activé.</p>${row('pg-stop', 'Quitter ce mode')}`
      : row('pg-start', '🤰 Passer en mode grossesse', 'Suivi semaine par semaine, puis post-partum')}
  </div>`;

  html += `<div class="card"><h2>Important</h2>
    <p class="small">Les prédictions sont des <b>estimations</b> calculées à partir de ton historique. Cette application <b>n’est pas un moyen de contraception</b> et <b>ne pose aucun diagnostic médical</b>.</p>
    <p class="small">En cas de douleur inhabituelle, de saignements très abondants ou de retard important, consulte un professionnel de santé (médecin, sage-femme, pharmacien).</p>
  </div>`;

  html += `<div class="card"><h2>Effacer</h2><div class="btn-stack">
    <button type="button" class="btn btn-danger btn-big" data-act="wipe-profile">Effacer les données de ce profil</button>
  </div><p class="hint center" style="margin-top:12px">Mon cycle · version 1 · fonctionne sans connexion</p></div>`;
  return html;
}

function stockSummary(d) {
  const items = T.PROTECTIONS.filter(p => d.stock[p.id]);
  if (!items.length) return 'Indique ce que tu utilises';
  return items.map(p => `${p.label} : ${p.reusable ? '✓' : d.stock[p.id].qty}`).join(' · ');
}

function changeSetting(id, value) {
  const s = state.data.settings;
  const map = {
    showFertility: () => (s.showFertility = value),
    tips: () => (s.tips = value),
    'rem-contraception': () => (s.reminders.contraception = value),
    'rem-period': () => (s.reminders.period = value),
    'rem-ovulation': () => (s.reminders.ovulation = value),
    'rem-discreet': () => (s.reminders.discreet = value),
    'rem-backup': () => (s.reminders.backup = value),
    'f-bbt': () => (s.features.bbt = value),
    'f-mucus': () => (s.features.mucus = value),
    'f-intimacy': () => (s.features.intimacy = value),
    'f-stock': () => (s.features.stock = value),
    sharing: () => (s.sharing.enabled = value)
  };
  if (map[id]) map[id]();
  save();
  if (id === 'sharing' && value) toast('Partage activé : un bouton « Envoyer les dates prévues » apparaît dans Historique.');
  if (id === 'f-stock' && value) openStockSheet();
}

// ---------------------------------------------------------------------------
// Feuilles de réglage
// ---------------------------------------------------------------------------

function stepperSheet({ title, value, min, max, unit, hint, onSave }) {
  let v = value;
  openSheet(title, `<div class="stepper" style="justify-content:center;margin:20px 0">
      <button type="button" data-step="-1" aria-label="Moins">−</button><output id="st-v" aria-live="polite">${v} ${unit}</output><button type="button" data-step="1" aria-label="Plus">＋</button></div>
    ${hint ? `<p class="hint center">${hint}</p>` : ''}
    <button type="button" class="btn btn-primary btn-big" id="st-ok">Enregistrer</button>`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-step]');
      if (!b) return;
      v = Math.min(max, Math.max(min, v + Number(b.dataset.step)));
      $('#st-v', root).textContent = `${v} ${unit}`;
    });
    $('#st-ok', root).addEventListener('click', () => { onSave(v); closeSheet(); });
  });
}

function datePrompt({ title, text = '', value, max, min, okLabel = 'Enregistrer', onSave, extra = '' }) {
  openSheet(title, `${text ? `<p>${text}</p>` : ''}
    <div class="field"><input class="input" type="date" id="dp" value="${value || ''}" ${max ? `max="${max}"` : ''} ${min ? `min="${min}"` : ''} aria-label="Date"></div>
    ${extra}
    <p class="error hint" id="dp-err" role="alert"></p>
    <button type="button" class="btn btn-primary btn-big" id="dp-ok">${okLabel}</button>`, root => {
    $('#dp-ok', root).addEventListener('click', () => {
      const v = $('#dp', root).value;
      if (!C.isValidISO(v)) { $('#dp-err', root).textContent = 'Choisis une date.'; return; }
      if (max && v > max) { $('#dp-err', root).textContent = 'Cette date est dans le futur.'; return; }
      if (min && v < min) { $('#dp-err', root).textContent = 'Cette date est trop ancienne.'; return; }
      if (onSave(v, root) !== false) closeSheet();
    });
  });
}

function openContraceptionSheet() {
  const c = { ...state.data.settings.contraception };
  const today = todayISO();
  const draw = () => {
    const m = c.method;
    let extra = '';
    if (m === 'pilule') {
      extra = `<div class="field"><span class="label">Type de plaquette</span><div class="chips" data-pk>
        ${[[21, 7, '21 + 7 jours de pause'], [24, 4, '24 + 4'], [28, 0, '28 en continu']].map(([a, p, l]) => `<button type="button" class="chip" data-a="${a}" data-p="${p}" aria-pressed="${c.activeDays === a && c.pauseDays === p}">${l}</button>`).join('')}
        </div><p class="hint">Les 28 comprimés « avec placebo » comptent comme 28 en continu.</p></div>
        <div class="field"><label for="ct-start">Premier jour de la plaquette actuelle (ou d’une plaquette passée)</label><input class="input" type="date" id="ct-start" value="${c.startDate || ''}" max="${addDays(today, 30)}"></div>
        <div class="field"><label for="ct-hour">Heure du rappel</label><input class="input" type="time" id="ct-hour" value="${c.hour || '21:00'}"></div>`;
    } else if (m === 'patch' || m === 'anneau') {
      extra = `<div class="field"><label for="ct-start">Jour de pose ${m === 'patch' ? 'du premier patch' : 'de l’anneau'} (début d’un cycle de 4 semaines)</label><input class="input" type="date" id="ct-start" value="${c.startDate || ''}"></div>
        <div class="field"><label for="ct-hour">Heure du rappel</label><input class="input" type="time" id="ct-hour" value="${c.hour || '21:00'}"></div>
        <p class="hint">${m === 'patch' ? 'Un patch par semaine pendant 3 semaines, puis une semaine sans patch.' : '3 semaines avec l’anneau, puis une semaine sans.'} Suis toujours la notice de ton produit.</p>`;
    } else if (['implant', 'sterilet-hormonal', 'sterilet-cuivre', 'injection'].includes(m)) {
      extra = `<div class="field"><label for="ct-start">${m === 'injection' ? 'Date de la dernière injection' : 'Date de pose'}</label><input class="input" type="date" id="ct-start" value="${c.startDate || ''}" max="${today}"></div>
        ${m !== 'injection' ? `<div class="field"><label for="ct-years">Durée d’efficacité (années, voir avec ton médecin)</label><input class="input" type="number" id="ct-years" min="1" max="12" value="${c.years || (m === 'implant' ? 3 : 5)}"></div>` : '<p class="hint">Rappel calculé sur 12 semaines entre deux injections.</p>'}`;
    }
    return `<div class="chips" data-method style="margin-bottom:8px">
      ${T.CONTRACEPTION.map(x => `<button type="button" class="chip" data-v="${x.id}" aria-pressed="${m === x.id}">${x.label}</button>`).join('')}</div>
      ${extra}
      <button type="button" class="btn btn-primary btn-big" id="ct-ok" style="margin-top:10px">Enregistrer</button>
      <p class="hint">Cette application ne remplace pas les conseils de ton médecin, de ta sage-femme ou de ton pharmacien.</p>`;
  };
  openSheet('Contraception', draw(), root => {
    const read = () => {
      const st = $('#ct-start', root); if (st) c.startDate = C.isValidISO(st.value) ? st.value : null;
      const h = $('#ct-hour', root); if (h && h.value) c.hour = h.value;
      const yr = $('#ct-years', root); if (yr) c.years = Number(yr.value) || null;
    };
    root.addEventListener('click', e => {
      const mb = e.target.closest('[data-method] .chip');
      if (mb) { read(); if (c.method !== mb.dataset.v) { c.method = mb.dataset.v; c.startDate = null; c.years = null; } root.querySelector('.sheet-body').innerHTML = draw(); return; }
      const pk = e.target.closest('[data-pk] .chip');
      if (pk) { c.activeDays = Number(pk.dataset.a); c.pauseDays = Number(pk.dataset.p); $$('[data-pk] .chip', root).forEach(x => x.setAttribute('aria-pressed', String(x === pk))); return; }
      if (e.target.closest('#ct-ok')) {
        read();
        state.data.settings.contraception = c;
        save();
        closeSheet();
        toast('Contraception enregistrée');
      }
    });
  });
}

function openPinSheet(forNew = null) {
  const prof = state.profile;
  const hasPin = !!prof.pin;
  if (hasPin && !forNew) {
    openSheet('Code de verrouillage', `<p>Le code est demandé à l’ouverture de l’application et après un passage en arrière-plan.</p>
      <div class="btn-stack"><button type="button" class="btn btn-soft btn-big" data-k="change">Changer le code</button>
      <button type="button" class="btn btn-danger btn-big" data-k="remove">Retirer le code</button></div>`, root => {
      root.addEventListener('click', async e => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        if (b.dataset.k === 'remove') { S.updateProfile(prof.id, { pin: null }); state.profile = S.getProfile(prof.id); closeSheet(); render(); toast('Code retiré'); }
        else openPinSheet('change');
      });
    });
    return;
  }
  let first = null, cur = '';
  const html = `<p id="pin-msg" class="center">Choisis un code à 4 chiffres.</p>
    <div class="pin-dots" id="pin-dots">${'<i></i>'.repeat(4)}</div>
    <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span></span><button type="button" data-n="0">0</button><button type="button" class="fn" data-n="del" aria-label="Effacer">⌫</button></div>
    <p class="hint center" style="margin-top:14px">Le code n’est jamais enregistré en clair. Si tu l’oublies, il faudra effacer ce profil (une sauvegarde permet de tout récupérer).</p>`;
  openSheet('Nouveau code', html, root => {
    const dots = () => $$('#pin-dots i', root).forEach((d, i) => d.classList.toggle('on', i < cur.length));
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      if (b.dataset.n === 'del') cur = cur.slice(0, -1); else if (cur.length < 4) cur += b.dataset.n;
      dots();
      if (cur.length < 4) return;
      if (first === null) { first = cur; cur = ''; setTimeout(dots, 150); $('#pin-msg', root).textContent = 'Tape le même code une deuxième fois.'; return; }
      if (first !== cur) { first = null; cur = ''; $('#pin-msg', root).textContent = 'Les deux codes sont différents. Recommence.'; $('#pin-dots', root).classList.add('shake'); setTimeout(() => { $('#pin-dots', root).classList.remove('shake'); dots(); }, 400); return; }
      const rec = await S.makePin(cur);
      S.updateProfile(prof.id, { pin: rec });
      state.profile = S.getProfile(prof.id);
      closeSheet();
      render();
      toast('🔒 Code activé');
    });
  });
}

function openStockSheet() {
  const d = state.data;
  const draw = () => T.PROTECTIONS.map(p => {
    const st = d.stock[p.id];
    if (p.reusable) return `<div class="switch-row"><div class="sr-text">${p.label}<small>Réutilisable : pas de compte</small></div>
      <label class="switch"><input type="checkbox" data-reuse="${p.id}" ${st ? 'checked' : ''} aria-label="J’utilise : ${p.label}"><span></span></label></div>`;
    return `<div class="section" style="border-bottom:1px solid var(--line);padding-bottom:10px">
      <h3>${p.label}</h3>
      <div class="stepper"><button type="button" data-s="${p.id}" data-d="-1" aria-label="Retirer une unité de ${p.label}">−</button>
      <output>${st ? st.qty : 0}</output><button type="button" data-s="${p.id}" data-d="1" aria-label="Ajouter une unité de ${p.label}">＋</button>
      <button type="button" data-s="${p.id}" data-d="10" style="width:auto;padding:0 12px;font-size:1em" aria-label="Ajouter 10 ${p.label}">+10</button></div>
      ${st ? `<p class="hint">Alerte quand il en reste ${st.min ?? 5} ou moins · <button type="button" class="link" data-min="${p.id}">modifier</button></p>` : ''}
    </div>`;
  }).join('') + `<button type="button" class="btn btn-soft btn-big" data-act-in="shopping" style="margin-top:12px">🛒 Ajouter à ma liste de courses</button>
    <button type="button" class="btn btn-primary btn-big" data-close style="margin-top:10px">Terminé</button>`;
  openSheet('Mes protections', draw(), root => {
    const body = root.querySelector('.sheet-body');
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-s]');
      if (b) {
        const id = b.dataset.s;
        const st = d.stock[id] || (d.stock[id] = { qty: 0, min: 5 });
        st.qty = Math.max(0, st.qty + Number(b.dataset.d));
        save({ rerender: false });
        body.innerHTML = draw();
        return;
      }
      const mn = e.target.closest('[data-min]');
      if (mn) {
        const id = mn.dataset.min;
        const v = prompt('M’alerter quand il en reste combien ?', String(d.stock[id].min ?? 5));
        if (v !== null && Number.isFinite(Number(v))) { d.stock[id].min = Math.max(0, Math.round(Number(v))); save({ rerender: false }); body.innerHTML = draw(); }
        return;
      }
      if (e.target.closest('[data-act-in=shopping]')) openShoppingSheet();
    });
    root.addEventListener('change', e => {
      const r = e.target.closest('[data-reuse]');
      if (!r) return;
      if (r.checked) d.stock[r.dataset.reuse] = { qty: 1, reusable: true }; else delete d.stock[r.dataset.reuse];
      save({ rerender: false });
    });
  }, () => render());
}

// Ajout à « Nos courses » : seul le nom du produit part vers l'autre application,
// qui l'ajoute elle-même à la liste partagée. Aucune donnée du cycle n'est transmise.
function openShoppingSheet() {
  const names = ['Protections hygiéniques', 'Serviettes hygiéniques', 'Tampons', 'Protège-slips'];
  openSheet('Liste de courses', `<p>Choisis ce que tu veux ajouter à ta liste <b>« Nos courses »</b>. Seul ce mot est ajouté à la liste : <b>aucune information sur ton cycle</b> n’est partagée.</p>
    <div class="btn-stack">${names.map(n => `<a class="btn btn-soft btn-big" href="../courses/?ajouter=${encodeURIComponent(n)}" target="_blank" rel="noopener">🛒 ${esc(n)}</a>`).join('')}</div>
    <p class="hint" style="margin-top:12px">« Nos courses » s’ouvre et ajoute l’article (s’il n’y est pas déjà). Si l’application ne retrouve pas ta liste, copie simplement le mot :</p>
    <button type="button" class="btn btn-ghost btn-big" id="copy-word">Copier « Protections hygiéniques »</button>`, root => {
    $('#copy-word', root).addEventListener('click', () => copyText('Protections hygiéniques', 'Copié'));
  });
}

// ---------------------------------------------------------------------------
// Rappels dans le Calendrier (fichier .ics créé sur le téléphone)
// ---------------------------------------------------------------------------

function openCalendarRemindersSheet() {
  const k = ctx();
  const c = k.s.contraception;
  const hasContra = ['pilule', 'patch', 'anneau', 'implant', 'sterilet-hormonal', 'sterilet-cuivre', 'injection'].includes(c.method);
  openSheet('Rappels dans le Calendrier', `
    <p>Sur iPhone, une application web ne peut pas programmer de notifications toute seule. La solution la plus fiable : ajouter des <b>alertes au Calendrier</b> de ton iPhone. Le fichier est créé ici même, sans rien envoyer.</p>
    <p class="hint">Les alertes apparaîtront avec le texte ${k.s.reminders.discreet ? '<b>« Petit rappel »</b> (texte discret activé)' : 'détaillé (texte discret désactivé)'}.</p>
    <div class="btn-stack" style="margin:14px 0">
      ${hasContra ? `<button type="button" class="btn btn-primary btn-big" data-ics="contra">💊 Rappels de contraception</button>` : ''}
      ${!k.pregnant && k.prediction.last ? `<button type="button" class="btn btn-soft btn-big" data-ics="cycle">🌸 Règles prévues (3 prochains cycles)</button>` : ''}
    </div>
    <p class="small"><b>Comment faire :</b> touche un bouton, puis choisis <b>Calendrier</b> (ou ouvre le fichier) et touche <b>Ajouter tout</b>. Choisis de préférence un calendrier « Sur mon iPhone » (non partagé).</p>
    <p class="hint">Les dates de règles changent un peu à chaque cycle : refais ce geste de temps en temps. Les rappels de pilule couvrent 12 plaquettes.</p>`, root => {
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-ics]');
      if (!b) return;
      const events = b.dataset.ics === 'contra' ? contraceptionEvents(k) : cycleEvents(k);
      if (!events.length) { toast('Complète d’abord la date de début dans « Contraception ».'); return; }
      await S.shareOrDownload(b.dataset.ics === 'contra' ? 'rappels.ics' : 'rappels-cycle.ics', S.buildICS(events), 'text/calendar');
    });
  });
}

function contraceptionEvents(k) {
  const c = k.s.contraception;
  const discreet = k.s.reminders.discreet;
  const t = txt => discreet ? T.DISCREET_TEXT : txt;
  const today = k.today;
  const hour = c.hour || '21:00';
  const out = [];
  if (c.method === 'pilule') {
    const active = c.activeDays || 21, pause = c.pauseDays ?? 7, total = active + pause;
    if (!c.startDate) {
      out.push({ uid: 'pilule-' + today, date: today, time: hour, title: t('Pilule'), rrule: 'FREQ=DAILY' });
      return out;
    }
    if (pause === 0) {
      out.push({ uid: 'pilule-' + c.startDate, date: today, time: hour, title: t('Pilule'), rrule: 'FREQ=DAILY' });
      return out;
    }
    // Début de la plaquette en cours (ou prochaine)
    const n = Math.floor(diffDays(c.startDate, today) / total);
    let packStart = addDays(c.startDate, n * total);
    for (let i = 0; i < 12; i++, packStart = addDays(packStart, total)) {
      const first = packStart < today ? today : packStart;
      const remaining = active - diffDays(packStart, first);
      if (remaining > 0) out.push({ uid: `pilule-${packStart}`, date: first, time: hour, title: t('Pilule'), rrule: `FREQ=DAILY;COUNT=${remaining}` });
    }
    return out;
  }
  if (c.method === 'patch' || c.method === 'anneau') {
    if (!c.startDate) return out;
    const n = Math.max(0, Math.floor(diffDays(c.startDate, today) / 28));
    const base = addDays(c.startDate, n * 28);
    const offsets = c.method === 'patch'
      ? [[0, 'Nouveau patch'], [7, 'Changer le patch'], [14, 'Changer le patch'], [21, 'Retirer le patch']]
      : [[0, 'Poser l’anneau'], [21, 'Retirer l’anneau']];
    for (const [off, label] of offsets) {
      let date = addDays(base, off);
      if (date < today) date = addDays(date, 28);
      out.push({ uid: `${c.method}-${off}-${base}`, date, time: hour, title: t(label), rrule: 'FREQ=DAILY;INTERVAL=28;COUNT=13' });
    }
    return out;
  }
  const info = C.contraceptionToday(c, today);
  if (info && info.until) {
    const date = addDays(info.until, c.method === 'injection' ? -7 : -30);
    out.push({ uid: `${c.method}-${info.until}`, date: date < today ? today : date, time: null, title: t(c.method === 'injection' ? 'Prendre rendez-vous pour l’injection' : 'Prendre rendez-vous : contraception à changer') });
  }
  return out;
}

function cycleEvents(k) {
  const discreet = k.s.reminders.discreet;
  const out = [];
  for (const u of k.prediction.upcoming) {
    const before = addDays(u.start, -2);
    if (k.s.reminders.period && before >= k.today) out.push({ uid: 'regles-' + u.start, date: before, time: null, title: discreet ? T.DISCREET_TEXT : 'Règles prévues dans 2 jours' });
    if (k.s.reminders.ovulation && k.showFertility && u.ovulation >= k.today) out.push({ uid: 'ov-' + u.ovulation, date: u.ovulation, time: null, title: discreet ? T.DISCREET_TEXT : 'Ovulation estimée' });
  }
  if (!out.length) toast('Active « Règles prévues dans 2 jours » ou « Jour d’ovulation » dans les rappels.');
  return out;
}

// ---------------------------------------------------------------------------
// Sauvegarde / restauration
// ---------------------------------------------------------------------------

function openBackupSheet() {
  openSheet('Sauvegarder mes données', `
    <p>Crée un fichier qui contient tout ton suivi (profil « ${esc(state.profile.name)} »). Garde-le dans <b>Fichiers</b> (iCloud Drive ou « Sur mon iPhone ») ou envoie-le sur un autre appareil par AirDrop.</p>
    <div class="switch-row"><div class="sr-text"><b>Protéger par un mot de passe</b><small>Recommandé si le fichier va dans le cloud ou sur un ordinateur partagé.</small></div>
      <label class="switch"><input type="checkbox" id="bk-enc" aria-label="Protéger par un mot de passe"><span></span></label></div>
    <div class="field" id="bk-pw-box" hidden><label for="bk-pw">Mot de passe (au moins 6 caractères)</label>
      <input class="input" type="password" id="bk-pw" autocomplete="new-password">
      <p class="hint">Note-le bien : sans lui, la sauvegarde ne pourra pas être ouverte.</p></div>
    <p class="error hint" id="bk-err" role="alert"></p>
    <button type="button" class="btn btn-primary btn-big" id="bk-go">💾 Créer le fichier de sauvegarde</button>
    <p class="hint" style="margin-top:10px">Sur iPhone : choisis <b>Enregistrer dans Fichiers</b> dans la fenêtre de partage.</p>`, root => {
    $('#bk-enc', root).addEventListener('change', e => { $('#bk-pw-box', root).hidden = !e.target.checked; });
    $('#bk-go', root).addEventListener('click', async () => {
      const encOn = $('#bk-enc', root).checked;
      const pw = $('#bk-pw', root).value;
      if (encOn && pw.length < 6) { $('#bk-err', root).textContent = 'Le mot de passe doit faire au moins 6 caractères.'; return; }
      const obj = S.backupObject(state.profile, state.data);
      const content = encOn ? await S.encryptBackup(obj, pw) : obj;
      const name = `sauvegarde-cycle-${todayISO()}.json`;
      const res = await S.shareOrDownload(name, JSON.stringify(content), 'application/json');
      if (res !== 'cancelled') {
        state.data.lastBackup = Date.now();
        save({ rerender: false });
        closeSheet();
        render();
        toast('💾 Sauvegarde créée');
      }
    });
  });
}

function openRestoreSheet() {
  openSheet('Restaurer une sauvegarde', `
    <p>Choisis un fichier de sauvegarde (par exemple dans <b>Fichiers</b>).</p>
    <input type="file" id="rs-file" accept=".json,application/json" class="input">
    <div class="field" id="rs-pw-box" hidden><label for="rs-pw">Mot de passe de la sauvegarde</label><input class="input" type="password" id="rs-pw"></div>
    <div id="rs-choice" hidden>
      <p id="rs-info"></p>
      <div class="btn-stack">
        <button type="button" class="btn btn-primary btn-big" data-mode="replace">Remplacer les données de « ${esc(state.profile.name)} »</button>
        <button type="button" class="btn btn-soft btn-big" data-mode="new">Ajouter comme nouveau profil</button>
      </div>
    </div>
    <p class="error hint" id="rs-err" role="alert"></p>`, root => {
    let parsed = null, fileObj = null;
    const showChoice = p => {
      parsed = p;
      const n = p.data.periods.length, j = Object.keys(p.data.days).length;
      $('#rs-info', root).innerHTML = `Sauvegarde trouvée : <b>${plural(n, 'période de règles', 'périodes de règles')}</b> et <b>${plural(j, 'jour de journal', 'jours de journal')}</b>.`;
      $('#rs-choice', root).hidden = false;
      $('#rs-pw-box', root).hidden = true;
    };
    $('#rs-file', root).addEventListener('change', async e => {
      $('#rs-err', root).textContent = '';
      const f = e.target.files[0];
      if (!f) return;
      try {
        const r = S.parseBackup(await f.text());
        if (r.needsPassword) { fileObj = r.file; $('#rs-pw-box', root).hidden = false; $('#rs-pw', root).focus(); return; }
        showChoice(r);
      } catch (err) { $('#rs-err', root).textContent = err.message; }
    });
    $('#rs-pw', root).addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      try {
        const obj = await S.decryptBackup(fileObj, e.target.value);
        showChoice({ profile: obj.profile || {}, data: S.normalizeData(obj.data) });
      } catch { $('#rs-err', root).textContent = 'Mot de passe incorrect.'; }
    });
    $('#rs-pw', root).insertAdjacentHTML('afterend', '<button type="button" class="btn btn-soft" id="rs-pw-ok" style="margin-top:8px">Ouvrir</button>');
    $('#rs-pw-ok', root).addEventListener('click', () => $('#rs-pw', root).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-mode]');
      if (!b || !parsed) return;
      if (b.dataset.mode === 'replace') {
        if (!confirm(`Remplacer toutes les données de « ${state.profile.name} » par la sauvegarde ?`)) return;
        state.data = parsed.data;
        state.data.onboarded = true;
        save({ rerender: false });
        applyLook();
      } else {
        const base = parsed.profile.name || 'Profil';
        const name = S.listProfiles().some(x => x.name === base) ? `${base} (restauré)`.slice(0, 30) : base;
        const id = S.createProfile({ name, emoji: parsed.profile.emoji || '🌙' }, { ...parsed.data, onboarded: true });
        openProfile(id, false);
      }
      closeSheet();
      render();
      toast('✓ Sauvegarde restaurée');
    });
  });
}

// ---------------------------------------------------------------------------
// Résumé pour le médecin
// ---------------------------------------------------------------------------

function openReportSheet() {
  openSheet('Résumé pour le médecin', `
    <p>Un résumé clair de tes cycles, à montrer ou à imprimer (ou à enregistrer en PDF).</p>
    <div class="field"><span class="label">Période</span><div class="chips" data-rp="n">
      <button type="button" class="chip" data-v="6" aria-pressed="false">6 derniers cycles</button>
      <button type="button" class="chip" data-v="12" aria-pressed="true">12 derniers cycles</button>
      <button type="button" class="chip" data-v="0" aria-pressed="false">Tout</button></div></div>
    ${sw('rp-sym', true, 'Inclure douleurs et symptômes fréquents')}
    ${sw('rp-contra', true, 'Inclure la contraception')}
    ${sw('rp-notes', false, 'Inclure mes notes', 'Tes notes libres, datées.')}
    ${sw('rp-name', true, `Afficher le prénom « ${esc(state.profile.name)} »`)}
    <button type="button" class="btn btn-primary btn-big" id="rp-go" style="margin-top:10px">Afficher le résumé</button>`, root => {
    let n = 12;
    root.addEventListener('click', e => {
      const c = e.target.closest('[data-rp] .chip');
      if (c) { n = Number(c.dataset.v); $$('[data-rp] .chip', root).forEach(x => x.setAttribute('aria-pressed', String(x === c))); }
    });
    $('#rp-go', root).addEventListener('click', () => {
      const opt = id => $(`[data-set=${id}]`, root).checked;
      const o = { n, sym: opt('rp-sym'), contra: opt('rp-contra'), notes: opt('rp-notes'), name: opt('rp-name') };
      closeSheet();
      showReport(o);
    });
  });
}

function showReport(o) {
  const k = ctx();
  const { d, today } = k;
  const avg = k.prediction.avg;
  let cyc = C.cycles(d.periods, today, avg.periodLength);
  if (o.n) cyc = cyc.slice(-o.n);
  const from = cyc.length ? cyc[0].start : (C.sortPeriods(d.periods)[0] || {}).start;
  const reg = C.regularity(avg);
  const last = C.sortPeriods(d.periods).pop();
  let html = `<div class="report">
    <div class="report-actions"><button type="button" class="btn btn-primary" data-act="print">🖨️ Imprimer / PDF</button><button type="button" class="btn btn-ghost" data-act="close-report">Fermer</button></div>
    <h1>Résumé du cycle menstruel</h1>
    <p>${o.name ? `<b>${esc(state.profile.name)}</b> · ` : ''}Établi le ${formatDate(today, { year: true })}${from ? ` · données depuis le ${formatDate(from, { year: true })}` : ''}</p>
    <h2>En bref</h2>
    <div class="r-grid">
      <div><b>${avg.fromHistory ? avg.cycleLength + ' jours' : '—'}</b>Durée moyenne du cycle</div>
      <div><b>${avg.min !== null ? `${avg.min} à ${avg.max} j` : '—'}</b>Cycle le plus court / long</div>
      <div><b>${avg.periodLength} jours</b>Durée moyenne des règles</div>
      <div><b>${esc(reg.label)}</b>Régularité${avg.count >= 2 ? ` (écart-type ${avg.variability.toFixed(1).replace('.', ',')} j)` : ''}</div>
      <div><b>${last ? formatDate(last.start, { year: true }) : '—'}</b>Début des dernières règles</div>
      <div><b>${k.pregnant ? '—' : formatDate(k.prediction.next || today, { year: true })}</b>Prochaines règles estimées</div>
    </div>`;
  if (o.contra) {
    const ct = C.contraceptionToday(d.settings.contraception, today);
    const misses = Object.entries(d.days).filter(([day, e]) => e.pill === 'oubli' && (!from || day >= from)).length;
    html += `<h2>Contraception</h2><p>${esc(k.method.label)}${d.settings.contraception.startDate ? ` · ${['implant', 'sterilet-hormonal', 'sterilet-cuivre'].includes(d.settings.contraception.method) ? 'posé le' : d.settings.contraception.method === 'injection' ? 'dernière injection le' : 'début de cycle de référence le'} ${formatDate(d.settings.contraception.startDate, { year: true })}` : ''}${ct && ct.until ? ` · ${esc(ct.text)}` : ''}${misses ? ` · ${plural(misses, 'oubli noté', 'oublis notés')} sur la période` : ''}</p>`;
  }
  html += `<h2>Cycles</h2>`;
  if (cyc.length) {
    html += `<table><thead><tr><th>Début des règles</th><th>Durée des règles</th><th>Durée du cycle</th><th>Flux le plus fort</th><th>Douleur max.</th></tr></thead><tbody>`;
    for (const c of [...cyc].reverse()) {
      let maxFlow = 0, maxPain = 0;
      for (let day = c.start; day < c.next; day = addDays(day, 1)) {
        const e = d.days[day];
        if (!e) continue;
        const fl = T.FLOWS.findIndex(f => f.id === e.flow);
        if (fl > maxFlow) maxFlow = fl;
        if (e.pain) maxPain = Math.max(maxPain, ...Object.values(e.pain));
      }
      html += `<tr><td>${formatDate(c.start, { year: true, short: true })}</td><td>${c.periodLength} j</td><td>${c.length} j${!c.plausible ? ' *' : ''}</td><td>${maxFlow > 0 ? T.FLOWS[maxFlow].label : '—'}</td><td>${maxPain > 0 ? T.PAIN_LEVELS[maxPain] : '—'}</td></tr>`;
    }
    html += `</tbody></table>${cyc.some(c => !c.plausible) ? '<p class="r-note">* durée inhabituelle, possiblement un oubli d’enregistrement.</p>' : ''}`;
  } else {
    html += '<p>Pas encore de cycle complet enregistré.</p>';
  }
  if (o.sym) {
    const counts = new Map();
    let logged = 0;
    for (const [day, e] of Object.entries(d.days)) {
      if (from && day < from) continue;
      logged++;
      for (const p of T.PAINS) if (e.pain && e.pain[p.id] > 0) counts.set('Douleur ' + p.label.toLowerCase(), (counts.get('Douleur ' + p.label.toLowerCase()) || 0) + 1);
      for (const sy of e.symptoms || []) { const x = T.SYMPTOMS.find(y => y.id === sy); if (x) counts.set(x.label, (counts.get(x.label) || 0) + 1); }
      if ([].concat(e.mood || []).some(m => T.LOW_MOODS.includes(m))) counts.set('Humeur en baisse', (counts.get('Humeur en baisse') || 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10);
    html += `<h2>Douleurs et symptômes notés</h2>${top.length ? `<table><thead><tr><th>Ressenti</th><th>Nombre de jours</th></tr></thead><tbody>${top.map(([l, n]) => `<tr><td>${esc(l)}</td><td>${n}</td></tr>`).join('')}</tbody></table><p class="r-note">Sur ${logged} jours de journal rempli.</p>` : '<p>Aucun symptôme noté.</p>'}`;
    const corr = correlationTextForReport(k);
    if (corr) html += `<p>${corr}</p>`;
  }
  if (o.notes) {
    const notes = Object.entries(d.days).filter(([day, e]) => e.note && (!from || day >= from)).sort((a, b) => a[0].localeCompare(b[0]));
    html += `<h2>Notes</h2>${notes.length ? `<table><tbody>${notes.map(([day, e]) => `<tr><td style="white-space:nowrap">${formatDate(day, { year: true, short: true })}</td><td>${esc(e.note)}</td></tr>`).join('')}</tbody></table>` : '<p>Aucune note.</p>'}`;
  }
  html += `<p class="r-note">Document établi à partir des informations saisies par la personne dans une application de suivi personnelle. Les dates d’ovulation et de règles futures sont des estimations statistiques, sans valeur de diagnostic.</p></div>`;
  const scr = $('#screen-report');
  scr.innerHTML = html;
  showScreen('screen-report');
}

function correlationTextForReport(k) {
  const res = C.correlations(k.d.days, k.d.periods, k.today, T.PAINS.map(p => ({ id: p.id, label: p.label, test: x => x.pain && x.pain[p.id] > 0 })), k.prediction.avg.periodLength);
  const parts = [];
  const names = { regles: 'pendant les règles', folliculaire: 'après les règles', ovulation: 'en milieu de cycle', luteale: 'avant les règles' };
  for (const r of res.rows) {
    const best = r.values.filter(v => v.of >= 5 && v.ratio >= 0.4).sort((a, b) => b.ratio - a.ratio)[0];
    if (best) parts.push(`douleur ${r.label.toLowerCase()} surtout ${names[best.phase]} (${Math.round(best.ratio * 100)} % des jours notés)`);
  }
  return parts.length ? 'Tendance observée : ' + parts.join(' ; ') + '.' : '';
}

// ---------------------------------------------------------------------------
// Partage volontaire des dates prévues
// ---------------------------------------------------------------------------

function partnerText() {
  const k = ctx();
  const pr = k.prediction;
  if (!pr.last || k.pregnant) return null;
  const lines = ['📅 Mes prochaines règles (estimation) :'];
  for (const u of pr.upcoming) lines.push(`• vers le ${formatDate(u.start, { weekday: true, year: C.toDate(k.today).getUTCFullYear() })}`);
  lines.push('', '(Dates approximatives, à ± ' + plural(pr.avg.margin, 'jour', 'jours') + ')');
  return lines.join('\n');
}

function openPartnerSheet() {
  const txt = partnerText();
  if (!txt) { toast('Pas encore de dates prévues à partager.'); return; }
  openSheet('Envoyer les dates prévues', `
    <p>Voici <b>exactement</b> ce qui sera envoyé. Rien d’autre : ni journal, ni symptômes, ni historique.</p>
    <textarea class="input" id="pt-txt" rows="7" aria-label="Texte à envoyer">${esc(txt)}</textarea>
    <p class="hint">Tu peux modifier le texte avant de l’envoyer. L’envoi se fait par l’application de ton choix (Messages, WhatsApp…), uniquement quand tu le décides.</p>
    <div class="btn-stack"><button type="button" class="btn btn-primary btn-big" id="pt-share">💌 Envoyer…</button>
    <button type="button" class="btn btn-ghost btn-big" id="pt-copy">Copier le texte</button></div>`, root => {
    $('#pt-share', root).addEventListener('click', async () => {
      const t = $('#pt-txt', root).value;
      if (navigator.share) { try { await navigator.share({ text: t }); } catch { /* annulé */ } }
      else copyText(t, 'Texte copié');
    });
    $('#pt-copy', root).addEventListener('click', () => copyText($('#pt-txt', root).value, 'Texte copié'));
  });
}

// ---------------------------------------------------------------------------
// Profils et verrouillage
// ---------------------------------------------------------------------------

function openProfilesSheet() {
  const list = S.listProfiles();
  openSheet('Profils', `
    <p class="hint">Chaque profil a ses propres données et peut avoir son propre code. Pratique pour partager le téléphone (par exemple mère et fille).</p>
    ${list.map(p => `<button type="button" class="list-row" data-prof="${p.id}"><div class="lr-main"><b>${esc(p.emoji)} ${esc(p.name)}</b><small>${p.id === state.profileId ? 'Profil ouvert' : 'Ouvrir ce profil'}${p.pin ? ' · 🔒' : ''}</small></div><span class="chev">›</span></button>`).join('')}
    <button type="button" class="btn btn-soft btn-big" id="pf-rename" style="margin-top:12px">✏️ Renommer ce profil</button>
    <button type="button" class="btn btn-primary btn-big" id="pf-new" style="margin-top:10px">＋ Nouveau profil</button>
    ${list.length > 1 ? '<button type="button" class="btn btn-danger btn-big" id="pf-del" style="margin-top:10px">Supprimer ce profil</button>' : ''}`, root => {
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-prof]');
      if (b && b.dataset.prof !== state.profileId) { closeSheet(); switchProfile(b.dataset.prof); }
    });
    $('#pf-new', root).addEventListener('click', () => openNewProfileSheet());
    $('#pf-rename', root).addEventListener('click', () => openNewProfileSheet(state.profile));
    $('#pf-del', root)?.addEventListener('click', () => {
      if (!confirm(`Supprimer définitivement le profil « ${state.profile.name} » et toutes ses données ?`)) return;
      S.deleteProfile(state.profileId);
      closeSheet();
      const next = S.listProfiles()[0];
      switchProfile(next.id);
    });
  });
}

const EMOJIS = ['🌙', '🌸', '🌿', '🌊', '⭐', '🍓', '🦋', '🌻', '🐚', '☁️'];

function openNewProfileSheet(existing = null) {
  let emoji = existing ? existing.emoji : EMOJIS[S.listProfiles().length % EMOJIS.length];
  openSheet(existing ? 'Renommer le profil' : 'Nouveau profil', `
    <div class="field"><label for="np-name">Prénom ou surnom</label><input class="input" id="np-name" maxlength="30" value="${esc(existing ? existing.name : '')}" autocomplete="off"></div>
    <div class="field"><span class="label">Symbole</span><div class="chips" id="np-emoji">${EMOJIS.map(e => `<button type="button" class="chip" data-v="${e}" aria-pressed="${e === emoji}" aria-label="Symbole ${e}"><span class="e">${e}</span></button>`).join('')}</div></div>
    <button type="button" class="btn btn-primary btn-big" id="np-ok">${existing ? 'Enregistrer' : 'Créer le profil'}</button>`, root => {
    root.addEventListener('click', e => {
      const c = e.target.closest('#np-emoji .chip');
      if (c) { emoji = c.dataset.v; $$('#np-emoji .chip', root).forEach(x => x.setAttribute('aria-pressed', String(x === c))); }
    });
    $('#np-ok', root).addEventListener('click', () => {
      const name = $('#np-name', root).value.trim() || 'Profil';
      if (existing) {
        S.updateProfile(existing.id, { name, emoji });
        state.profile = S.getProfile(existing.id);
        closeSheet();
        render();
      } else {
        const id = S.createProfile({ name, emoji }, { ...S.defaultData(), onboarded: false });
        closeSheet();
        S.setActive(id);
        openProfile(id, false);
      }
    });
  });
}

function switchProfile(id) {
  const p = S.getProfile(id);
  if (!p) return;
  if (p.pin) { lock(id); return; }
  openProfile(id);
}

function openProfile(id) {
  state.profileId = id;
  state.profile = S.getProfile(id);
  state.data = S.loadData(id);
  state.locked = false;
  state.view = 'today';
  state.calMonth = null;
  S.setActive(id);
  applyLook();
  if (!state.data.onboarded) { showWelcome(); return; }
  render();
}

function lock(id = state.profileId) {
  closeSheet();
  state.locked = true;
  state.data = null; // les données ne restent pas en mémoire écran pendant le verrouillage
  const profiles = S.listProfiles();
  let selected = id && S.getProfile(id) ? id : (profiles[0] && profiles[0].id);
  let cur = '';
  let busy = false;
  const scr = $('#screen-lock');
  const draw = () => {
    const p = S.getProfile(selected);
    scr.innerHTML = `<div class="lock-box">
      <div class="lock-logo" aria-hidden="true">${esc(p ? p.emoji : '🌙')}</div>
      <h1 style="font-size:1.4em">Mon cycle</h1>
      ${profiles.length > 1 ? `<div class="profile-pick">${profiles.map(x => `<button type="button" data-pick="${x.id}" aria-pressed="${x.id === selected}">${esc(x.emoji)} ${esc(x.name)}${x.pin ? '' : ' 🔓'}</button>`).join('')}</div>` : ''}
      ${p && p.pin ? `<p class="muted" id="lk-msg">Tape ton code</p>
        <div class="pin-dots" id="lk-dots">${'<i></i>'.repeat(4)}</div>
        <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}<button type="button" class="fn" data-forgot>Oublié ?</button><button type="button" data-n="0">0</button><button type="button" class="fn" data-n="del" aria-label="Effacer">⌫</button></div>`
        : `<button type="button" class="btn btn-primary btn-big" data-open style="margin-top:20px">Ouvrir</button>`}
      <p class="privacy-line" style="margin-top:26px">🔒 Données gardées uniquement sur ce téléphone</p>
    </div>`;
  };
  draw();
  showScreen('screen-lock');
  scr.onclick = async e => {
    const pk = e.target.closest('[data-pick]');
    if (pk) { selected = pk.dataset.pick; cur = ''; draw(); return; }
    if (e.target.closest('[data-open]')) { openProfile(selected); return; }
    if (e.target.closest('[data-forgot]')) {
      const p = S.getProfile(selected);
      if (confirm(`Code oublié ?\n\nPour des raisons de confidentialité, le code ne peut pas être récupéré. Tu peux effacer le profil « ${p.name} » et ses données, puis restaurer une sauvegarde si tu en as une.\n\nEffacer ce profil ?`)) {
        if (confirm('Dernière confirmation : toutes les données de ce profil seront effacées définitivement.')) {
          S.deleteProfile(selected);
          boot();
        }
      }
      return;
    }
    const b = e.target.closest('[data-n]');
    if (!b || busy) return;
    if (b.dataset.n === 'del') cur = cur.slice(0, -1); else if (cur.length < 4) cur += b.dataset.n;
    $$('#lk-dots i', scr).forEach((d, i) => d.classList.toggle('on', i < cur.length));
    if (cur.length === 4) {
      busy = true;
      const ok = await S.checkPin(S.getProfile(selected).pin, cur);
      busy = false;
      if (ok) { cur = ''; openProfile(selected); }
      else {
        cur = '';
        const dots = $('#lk-dots', scr);
        dots.classList.add('shake');
        $('#lk-msg', scr).textContent = 'Code incorrect';
        setTimeout(() => { dots.classList.remove('shake'); $$('#lk-dots i', scr).forEach(d => d.classList.remove('on')); }, 400);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Premier lancement
// ---------------------------------------------------------------------------

function showWelcome() {
  const scr = $('#screen-welcome');
  let step = 0;
  const today = todayISO();
  const tmp = { last: '', cycle: 28, period: 5, method: 'aucune', unknown: false };
  const isFirstProfile = S.listProfiles().length <= 1;
  const draw = () => {
    const dots = `<div class="step-dots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 0) {
      scr.innerHTML = `<div class="welcome">${dots}
        <div class="logo" aria-hidden="true">🌙</div>
        <h1>Bienvenue${isFirstProfile ? '' : ', ' + esc(state.profile.name)}</h1>
        <p class="muted">Un suivi des règles simple, doux et <b>totalement privé</b>.</p>
        <div class="promise">
          <div><span aria-hidden="true">📱</span><span><b>Tes données restent sur ce téléphone</b>Elles sont enregistrées uniquement dans la mémoire de l’application, sur cet iPhone.</span></div>
          <div><span aria-hidden="true">🚫</span><span><b>Aucun compte, aucun serveur</b>Pas d’inscription, pas de synchronisation, rien n’est envoyé sur Internet. L’application fonctionne même en mode avion.</span></div>
          <div><span aria-hidden="true">🙈</span><span><b>Aucune publicité, aucun traceur</b>Personne d’autre que toi ne voit ce que tu notes.</span></div>
          <div><span aria-hidden="true">🔒</span><span><b>Code de verrouillage en option</b>Pour être tranquille si quelqu’un prend ton téléphone.</span></div>
        </div>
        <button type="button" class="btn btn-primary btn-big" data-next>Continuer</button>
      </div>`;
    } else if (step === 1) {
      scr.innerHTML = `<div class="welcome">${dots}
        <div class="logo" aria-hidden="true">ℹ️</div>
        <h1>Bon à savoir</h1>
        <div class="promise">
          <div><span aria-hidden="true">📅</span><span><b>Des estimations, pas des certitudes</b>Les dates prévues sont calculées à partir de ton historique. Le corps n’est pas une horloge : elles peuvent varier.</span></div>
          <div><span aria-hidden="true">⚠️</span><span><b>Pas une contraception, pas un diagnostic</b>Cette application ne doit jamais servir à éviter une grossesse ni à poser un diagnostic médical.</span></div>
          <div><span aria-hidden="true">🩺</span><span><b>Écoute ton corps</b>En cas de douleur inhabituelle, de saignements très abondants ou de retard important, consulte un professionnel de santé.</span></div>
          <div><span aria-hidden="true">💾</span><span><b>Pense à sauvegarder</b>Comme rien n’est en ligne, une sauvegarde dans un fichier évite de tout perdre en changeant de téléphone.</span></div>
        </div>
        <button type="button" class="btn btn-primary btn-big" data-next>J’ai compris</button>
      </div>`;
    } else {
      scr.innerHTML = `<div class="welcome">${dots}
        <h1>Pour bien démarrer</h1>
        <p class="muted">Tu pourras tout modifier plus tard dans les réglages.</p>
        <div class="card">
          <div class="field"><label for="w-last">Premier jour de tes dernières règles</label>
            <input class="input" type="date" id="w-last" max="${today}" value="${tmp.last}"></div>
          <label class="switch-row" style="border:0"><span class="sr-text">Je ne m’en souviens pas</span><span class="switch"><input type="checkbox" id="w-unknown" ${tmp.unknown ? 'checked' : ''}><span></span></span></label>
          <div class="field"><span class="label">Durée habituelle du cycle</span>
            <div class="stepper"><button type="button" data-w="cycle" data-d="-1" aria-label="Moins">−</button><output id="w-cycle">${tmp.cycle} jours</output><button type="button" data-w="cycle" data-d="1" aria-label="Plus">＋</button></div>
            <p class="hint">Du premier jour des règles au premier jour des suivantes. 28 jours si tu ne sais pas.</p></div>
          <div class="field"><span class="label">Durée habituelle des règles</span>
            <div class="stepper"><button type="button" data-w="period" data-d="-1" aria-label="Moins">−</button><output id="w-period">${tmp.period} jours</output><button type="button" data-w="period" data-d="1" aria-label="Plus">＋</button></div></div>
          <div class="field"><span class="label">Contraception</span><div class="chips" id="w-method">
            ${T.CONTRACEPTION.map(x => `<button type="button" class="chip" data-v="${x.id}" aria-pressed="${tmp.method === x.id}">${x.label}</button>`).join('')}</div></div>
        </div>
        <button type="button" class="btn btn-primary btn-big" data-finish>C’est parti</button>
        <button type="button" class="link" data-pin style="width:100%;margin-top:8px">🔒 Ajouter un code de verrouillage ensuite</button>
      </div>`;
    }
  };
  draw();
  showScreen('screen-welcome');
  let wantPin = false;
  scr.onclick = e => {
    if (e.target.closest('[data-next]')) { step++; draw(); window.scrollTo(0, 0); return; }
    const w = e.target.closest('[data-w]');
    if (w) {
      const key = w.dataset.w;
      tmp.last = $('#w-last', scr).value;
      tmp[key] = Math.min(key === 'cycle' ? 45 : 10, Math.max(key === 'cycle' ? 20 : 2, tmp[key] + Number(w.dataset.d)));
      $('#w-' + key, scr).textContent = `${tmp[key]} jours`;
      return;
    }
    const m = e.target.closest('#w-method .chip');
    if (m) { tmp.method = m.dataset.v; $$('#w-method .chip', scr).forEach(x => x.setAttribute('aria-pressed', String(x === m))); return; }
    const pinBtn = e.target.closest('[data-pin]');
    if (pinBtn) { wantPin = !wantPin; pinBtn.textContent = wantPin ? '✓ Je choisirai un code juste après' : '🔒 Ajouter un code de verrouillage ensuite'; return; }
    if (e.target.closest('[data-finish]')) {
      const last = $('#w-last', scr).value;
      const unknown = $('#w-unknown', scr).checked;
      const s = state.data.settings;
      s.cycleLength = tmp.cycle;
      s.periodLength = tmp.period;
      s.contraception.method = tmp.method;
      if (C.isValidISO(last) && last <= today && !unknown) {
        const end = addDays(last, tmp.period - 1);
        state.data.periods = [{ start: last, end: end < today ? end : null }];
      }
      state.data.onboarded = true;
      save({ rerender: false });
      S.askPersistence();
      render();
      if (wantPin) setTimeout(() => openPinSheet(), 250);
    }
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

function onAction(act, el) {
  const k = state.data ? ctx() : null;
  switch (act) {
    case 'start-today': {
      const today = k.today;
      state.data.periods = C.startPeriod(state.data.periods, today);
      const e = entry(today, true);
      if (!e.flow) e.flow = 'moyen';
      save();
      toast('🩸 C’est noté. Prends soin de toi.', { action: 'Annuler', onAction: () => { state.data.periods = C.setDay(state.data.periods, today, false, today, k.prediction.avg.periodLength); const en = entry(today); if (en && en.flow === 'moyen') { delete en.flow; cleanEntry(today); } save(); } });
      autoDecrementHint();
      break;
    }
    case 'end-today': {
      const before = JSON.parse(JSON.stringify(state.data.periods));
      state.data.periods = C.endPeriod(state.data.periods, k.today);
      save();
      toast('✓ Règles terminées. Durée notée.', { action: 'Annuler', onAction: () => { state.data.periods = before; save(); } });
      break;
    }
    case 'close-open': {
      const start = el.dataset.start;
      datePrompt({
        title: 'Dernier jour des règles', value: addDays(start, k.prediction.avg.periodLength - 1), min: start, max: k.today,
        onSave: v => { state.data.periods = C.sortPeriods(state.data.periods).map(p => p.start === start ? { ...p, end: v } : p); save(); }
      });
      break;
    }
    case 'pick-last': {
      const last = C.sortPeriods(state.data.periods).pop();
      datePrompt({
        title: 'Dernières règles', text: 'Premier jour de tes dernières règles :', value: last ? last.start : '', max: k.today,
        onSave: v => {
          const list = C.sortPeriods(state.data.periods);
          if (!list.some(p => p.start === v)) {
            const len = k.prediction.avg.periodLength;
            const end = addDays(v, len - 1);
            // On remplace une période qui chevauche, sinon on ajoute.
            const set = C.periodDaySet(list, k.today, len);
            for (let d = v; d <= (end < k.today ? end : k.today); d = addDays(d, 1)) set.add(d);
            const open = end >= k.today ? v : null;
            state.data.periods = C.groupDays(set, k.today, open);
          }
          save();
          toast('Date enregistrée');
        }
      });
      break;
    }
    case 'add-past':
      datePrompt({
        title: 'Ajouter des règles passées', text: 'Premier jour :', max: k.today,
        extra: `<div class="field"><label for="dp-len">Durée (jours)</label><input class="input" type="number" id="dp-len" min="1" max="12" value="${k.prediction.avg.periodLength}"></div>`,
        onSave: (v, root) => {
          const len = Math.min(12, Math.max(1, Number($('#dp-len', root).value) || 5));
          const set = C.periodDaySet(state.data.periods, k.today, k.prediction.avg.periodLength);
          for (let i = 0; i < len; i++) { const d = addDays(v, i); if (d <= k.today) set.add(d); }
          const open = C.sortPeriods(state.data.periods).find(p => !p.end);
          state.data.periods = C.groupDays(set, k.today, open ? open.start : null);
          save();
          toast('Règles ajoutées');
        }
      });
      break;
    case 'edit-period': {
      const p = C.sortPeriods(state.data.periods).find(x => x.start === el.dataset.start);
      if (!p) return;
      const end = C.periodEnd(p, k.today, k.prediction.avg.periodLength);
      openSheet('Modifier ces règles', `
        <div class="field"><label for="ep-s">Premier jour</label><input class="input" type="date" id="ep-s" value="${p.start}" max="${k.today}"></div>
        <div class="field"><label for="ep-e">Dernier jour</label><input class="input" type="date" id="ep-e" value="${p.end || ''}" max="${k.today}"><p class="hint">${p.end ? '' : `En cours (affichées jusqu’au ${formatDate(end)}). `}Laisse vide si elles ne sont pas terminées.</p></div>
        <p class="error hint" id="ep-err" role="alert"></p>
        <button type="button" class="btn btn-primary btn-big" id="ep-ok">Enregistrer</button>
        <button type="button" class="btn btn-danger btn-big" id="ep-del" style="margin-top:10px">Supprimer ces règles</button>`, root => {
        $('#ep-ok', root).addEventListener('click', () => {
          const s = $('#ep-s', root).value, e = $('#ep-e', root).value;
          if (!C.isValidISO(s)) { $('#ep-err', root).textContent = 'Indique le premier jour.'; return; }
          if (e && (!C.isValidISO(e) || e < s)) { $('#ep-err', root).textContent = 'Le dernier jour doit être après le premier.'; return; }
          if (e && diffDays(s, e) > 14) { $('#ep-err', root).textContent = 'Des règles de plus de 15 jours ? Vérifie les dates.'; return; }
          const others = C.sortPeriods(state.data.periods).filter(x => x.start !== p.start);
          const merged = [...others, { start: s, end: e || null }];
          // Fusion éventuelle avec une période qui chevauche
          const set = C.periodDaySet(merged, k.today, k.prediction.avg.periodLength);
          state.data.periods = C.groupDays(set, k.today, e ? null : s);
          save();
          closeSheet();
        });
        $('#ep-del', root).addEventListener('click', () => {
          if (!confirm('Supprimer ces règles de l’historique ?')) return;
          state.data.periods = C.sortPeriods(state.data.periods).filter(x => x.start !== p.start);
          save();
          closeSheet();
        });
      });
      break;
    }
    case 'go-calendar': go('calendar'); break;
    case 'journal': openDaySheet(el.dataset.day); break;
    case 'day': openDaySheet(el.dataset.day); break;
    case 'month': {
      const [y, m] = state.calMonth.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1 + Number(el.dataset.d), 1));
      state.calMonth = C.toISO(dt).slice(0, 7);
      render();
      break;
    }
    case 'month-today': state.calMonth = k.today.slice(0, 7); render(); break;
    case 'pill': {
      const e = entry(k.today, true);
      e.pill = el.dataset.v || null;
      cleanEntry(k.today);
      save();
      if (el.dataset.v === 'oubli') toast('Oubli noté. En cas de doute, regarde la notice ou demande à un pharmacien.', { duration: 5000 });
      break;
    }
    case 'dismiss': state.data.dismissed[el.dataset.id] = Date.now(); save(); break;
    case 'bar': state.selectedBar = state.selectedBar === el.dataset.start ? null : el.dataset.start; render(); break;
    case 'heat': { const t = $('#heat-tip'); if (t) t.textContent = el.dataset.txt; break; }
    case 'set-cycle': stepperSheet({ title: 'Durée habituelle du cycle', value: state.data.settings.cycleLength, min: 20, max: 45, unit: 'jours', hint: 'Utilisée tant qu’il y a peu d’historique. Ensuite, ce sont tes vrais cycles qui comptent.', onSave: v => { state.data.settings.cycleLength = v; save(); } }); break;
    case 'set-period': stepperSheet({ title: 'Durée habituelle des règles', value: state.data.settings.periodLength, min: 2, max: 10, unit: 'jours', onSave: v => { state.data.settings.periodLength = v; save(); } }); break;
    case 'set-contra': openContraceptionSheet(); break;
    case 'set-pin': openPinSheet(); break;
    case 'set-lockafter':
      openSheet('Redemander le code', `<div class="btn-stack">${[[0, 'Immédiatement'], [1, 'Après 1 minute'], [5, 'Après 5 minutes'], [15, 'Après 15 minutes']].map(([v, l]) => `<button type="button" class="btn ${state.data.settings.lockAfter === v ? 'btn-primary' : 'btn-soft'} btn-big" data-v="${v}">${l}</button>`).join('')}</div>
        <p class="hint">Temps passé hors de l’application avant de redemander le code.</p>`, root => root.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        state.data.settings.lockAfter = Number(b.dataset.v); save(); closeSheet();
      }));
      break;
    case 'calendar-reminders': openCalendarRemindersSheet(); break;
    case 'stock': openStockSheet(); break;
    case 'shopping': openShoppingSheet(); break;
    case 'profiles': openProfilesSheet(); break;
    case 'privacy': openPrivacySheet(); break;
    case 'backup': openBackupSheet(); break;
    case 'restore': openRestoreSheet(); break;
    case 'report': openReportSheet(); break;
    case 'print': window.print(); break;
    case 'close-report': $('#screen-report').innerHTML = ''; render(); break;
    case 'share-partner': openPartnerSheet(); break;
    case 'pg-start': openPregnancyStart(); break;
    case 'pg-steps':
      openSheet('Calendrier de suivi', T.PREGNANCY_STEPS.map(st => `<p>📌 <b>${st.from}–${st.to} sem.</b> ${esc(st.text)}</p>`).join('') + '<p class="hint">Semaines comptées depuis le premier jour des dernières règles. Repères généraux en France, à confirmer avec ta sage-femme ou ton médecin.</p>');
      break;
    case 'pg-birth':
      datePrompt({
        title: 'Bébé est né 🤍', text: 'Date de naissance :', value: k.today, max: k.today,
        onSave: v => { state.data.pregnancy = { ...state.data.pregnancy, mode: 'postpartum', birth: v }; save(); toast('Félicitations 🤍'); }
      });
      break;
    case 'pp-return': {
      const pg = state.data.pregnancy;
      state.data.pastPregnancies.push({ ...pg, endedAt: k.today });
      state.data.pregnancy = null;
      state.data.periods = C.startPeriod(state.data.periods, k.today);
      save();
      toast('Retour de couches noté. Les premiers cycles sont souvent irréguliers.', { duration: 5000 });
      break;
    }
    case 'pg-stop':
      openSheet('Arrêter ce suivi', `<p>Le suivi ${state.data.pregnancy.mode === 'grossesse' ? 'de grossesse' : 'post-partum'} sera arrêté et l’application reviendra au suivi du cycle. Ton historique est conservé.</p>
        <p class="hint">Si tu traverses un moment difficile, n’hésite pas à en parler à un professionnel de santé ou à un proche.</p>
        <button type="button" class="btn btn-primary btn-big" id="pg-stop-ok">Revenir au suivi du cycle</button>`, root => {
        $('#pg-stop-ok', root).addEventListener('click', () => {
          state.data.pastPregnancies.push({ ...state.data.pregnancy, endedAt: k.today, stopped: true });
          state.data.pregnancy = null;
          save();
          closeSheet();
        });
      });
      break;
    case 'wipe-profile':
      if (confirm(`Effacer toutes les données du profil « ${state.profile.name} » ? Cette action est définitive.`) && confirm('Vraiment tout effacer ? (Pense à faire une sauvegarde avant si tu veux garder une copie.)')) {
        const id = state.profileId;
        S.saveData(id, { ...S.defaultData(), onboarded: false });
        openProfile(id);
        toast('Données effacées');
      }
      break;
  }
}

function autoDecrementHint() {
  const d = state.data;
  if (!d.settings.features.stock) return;
  const low = T.PROTECTIONS.filter(p => !p.reusable && d.stock[p.id] && d.stock[p.id].qty <= (d.stock[p.id].min ?? 5));
  if (low.length) setTimeout(() => toast(`🧺 Stock bas : ${low.map(p => p.label.toLowerCase()).join(', ')}`, { action: 'Voir', onAction: openStockSheet, duration: 6000 }), 4200);
}

function openPregnancyStart() {
  const k = ctx();
  const last = C.sortPeriods(state.data.periods).pop();
  datePrompt({
    title: 'Mode grossesse',
    text: 'Félicitations si c’est une bonne nouvelle 🤍<br><span class="small muted">Le suivi compte les semaines depuis le premier jour des dernières règles, comme les sages-femmes. Confirme cette date :</span>',
    value: last ? last.start : '', max: k.today, min: addDays(k.today, -300), okLabel: 'Passer en mode grossesse',
    extra: '<p class="hint">Si une échographie t’a donné une autre date, utilise plutôt le « début de grossesse » indiqué par ta sage-femme moins 2 semaines.</p>',
    onSave: v => {
      state.data.pregnancy = { mode: 'grossesse', lmp: v, startedAt: k.today };
      save();
      go('today');
    }
  });
}

function openPrivacySheet() {
  openSheet('Où sont mes données ?', `
    <p>🔒 <b>Uniquement sur ce téléphone.</b> Tout ce que tu notes est enregistré dans la mémoire locale de l’application (le « stockage local » du navigateur), sur cet iPhone.</p>
    <p>🚫 <b>Rien n’est envoyé.</b> Pas de compte, pas de serveur, pas de synchronisation, pas de publicité, pas de mesure d’audience. La page interdit même techniquement toute connexion à un serveur.</p>
    <p>✈️ <b>Fonctionne hors ligne.</b> Une fois installée, l’application marche en mode avion.</p>
    <p>🔑 <b>Le code</b> n’est jamais enregistré en clair (seule une empreinte l’est). C’est une protection contre les regards curieux, pas un coffre-fort : quelqu’un qui maîtrise l’informatique et a ton téléphone déverrouillé pourrait lire les données. Le code de ton iPhone reste ta meilleure protection.</p>
    <p>💾 <b>Sauvegarde :</b> c’est toi qui crées le fichier et choisis où le ranger. Avec un mot de passe, il est chiffré (AES-256).</p>
    <p>⚠️ <b>Attention :</b> si tu supprimes l’application de l’écran d’accueil, ses données sont effacées. Fais une sauvegarde avant.</p>
    <p>💌 <b>Partage :</b> uniquement si tu l’actives, uniquement les dates prévues, et uniquement quand tu touches « Envoyer ».</p>`);
}

// ---------------------------------------------------------------------------
// Feuilles, toast, copie
// ---------------------------------------------------------------------------

let sheetOnClose = null;
let lastFocus = null;

function openSheet(title, body, bind, onClose = null) {
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  const sheet = $('#sheet');
  lastFocus = document.activeElement;
  sheet.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>
    <div class="sheet-head"><h2 id="sheet-title">${esc(title)}</h2><button type="button" class="sheet-close" data-close>Fermer</button></div>
    <div class="sheet-body">${body}</div>`;
  sheet.hidden = false;
  $('#sheet-backdrop').hidden = false;
  sheet.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  sheetOnClose = onClose;
  if (bind) bind(sheet);
  setTimeout(() => $('.sheet-close', sheet)?.focus({ preventScroll: true }), 50);
}

function closeSheet() {
  const sheet = $('#sheet');
  if (sheet.hidden) return;
  sheet.hidden = true;
  $('#sheet-backdrop').hidden = true;
  sheet.innerHTML = '';
  document.body.style.overflow = '';
  if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
}

let toastTimer = null;
function toast(msg, { action, onAction, duration = 3500 } = {}) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); t.hidden = true; onAction(); };
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { if (!t.classList.contains('show')) t.hidden = true; }, 250); }, duration);
}

async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copie ce texte :', text); }
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------

function bindEvents() {
  document.addEventListener('click', e => {
    const tab = e.target.closest('.tabbar [data-view]');
    if (tab) { go(tab.dataset.view); return; }
    if (e.target.closest('#sheet [data-close]')) { closeSheet(); return; }
    const a = e.target.closest('[data-act]');
    if (a && !a.closest('#screen-lock') && !a.closest('#screen-welcome')) { onAction(a.dataset.act, a); return; }
  });
  document.addEventListener('change', e => {
    const s = e.target.closest('#view [data-set]');
    if (s) changeSetting(s.dataset.set, s.checked);
  });
  document.addEventListener('click', e => {
    const c = e.target.closest('#view [data-setting] .chip');
    if (!c) return;
    const key = c.parentElement.dataset.setting;
    state.data.settings[key] = c.dataset.v;
    applyLook();
    save();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeSheet();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('rect[data-act]')) { e.preventDefault(); onAction(e.target.dataset.act, e.target); }
  });
  $('#sheet-backdrop').addEventListener('click', closeSheet);
  $('#profile-chip').addEventListener('click', () => {
    if (S.listProfiles().length > 1) openProfilesSheet();
    else if (state.profile.pin) lock();
    else openProfilesSheet();
  });
  $('#btn-lock').addEventListener('click', () => lock());

  // Masquer l'écran en arrière-plan, et reverrouiller au retour si un code existe.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      state.hiddenAt = Date.now();
      if (state.profile && state.profile.pin) document.body.classList.add('covered');
    } else {
      document.body.classList.remove('covered');
      if (state.profile && state.profile.pin && !state.locked && state.data) {
        const mins = (Date.now() - (state.hiddenAt || Date.now())) / 60000;
        if (mins >= (state.data.settings.lockAfter ?? 1)) lock();
      }
      // Changement de jour pendant que l'application était ouverte
      if (state.data && !state.locked && $('#sheet').hidden) render();
    }
  });
}

function boot() {
  const profiles = S.listProfiles();
  if (!profiles.length) {
    const id = S.createProfile({ name: 'Moi', emoji: '🌙' }, { ...S.defaultData(), onboarded: false });
    openProfile(id);
    return;
  }
  const active = S.getActive();
  const p = S.getProfile(active) || profiles[0];
  if (p.pin || profiles.some(x => x.pin) && profiles.length > 1) lock(p.id);
  else openProfile(p.id);
}

bindEvents();
boot();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
