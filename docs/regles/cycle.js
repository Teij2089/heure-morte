// Calculs du cycle : dates, durées moyennes, prédictions, phases.
// Ce module ne touche ni à l'écran ni au stockage : il est testé seul
// (suivi-regles/tests/cycle.test.mjs).
//
// Toutes les dates sont des textes « AAAA-MM-JJ » (jour local, sans heure).
// Les calculs passent par l'UTC pour ne jamais être décalés par l'heure d'été.

export const DAY = 86400000;

export function toDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date) {
  return date.toISOString().slice(0, 10);
}

// Aujourd'hui, en jour local.
export function todayISO(now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function addDays(iso, n) {
  return toISO(new Date(toDate(iso).getTime() + n * DAY));
}

// Nombre de jours de a à b (b − a).
export function diffDays(a, b) {
  return Math.round((toDate(b) - toDate(a)) / DAY);
}

export function isValidISO(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(toDate(s)) === s;
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export const monthName = m => MONTHS[m];

// « 12 janvier », ou « 12 janvier 2027 » si l'année diffère de celle de référence.
export function formatDate(iso, { weekday = false, year = null, short = false } = {}) {
  const d = toDate(iso);
  const day = d.getUTCDate();
  let s = `${day === 1 ? '1er' : day} ${(short ? MONTHS_SHORT : MONTHS)[d.getUTCMonth()]}`;
  if (weekday) s = `${WEEKDAYS[d.getUTCDay()]} ${s}`;
  if (year === true || (year !== null && year !== false && d.getUTCFullYear() !== year)) s += ` ${d.getUTCFullYear()}`;
  return s;
}

// « aujourd'hui », « demain », « dans 5 jours », « il y a 2 jours ».
export function relative(days) {
  if (days === 0) return 'aujourd’hui';
  if (days === 1) return 'demain';
  if (days === -1) return 'hier';
  if (days > 1) return `dans ${days} jours`;
  return `il y a ${-days} jours`;
}

export const plural = (n, one, many) => `${n} ${Math.abs(n) >= 2 ? many : one}`;

// ---------------------------------------------------------------------------
// Règles enregistrées
// Une période = { start: 'AAAA-MM-JJ', end: 'AAAA-MM-JJ' | null }.
// end = null : règles en cours (le bouton « terminées » n'a pas encore été touché).
// ---------------------------------------------------------------------------

export const MAX_OPEN_DAYS = 10; // au-delà, une période « en cours » est considérée comme terminée

export function sortPeriods(periods) {
  return [...(periods || [])].filter(p => p && isValidISO(p.start)).sort((a, b) => a.start.localeCompare(b.start));
}

// Dernier jour (affiché) d'une période.
export function periodEnd(p, today, avgLen = 5) {
  if (p.end) return p.end;
  const open = diffDays(p.start, today);
  if (open < 0) return p.start;
  if (open >= MAX_OPEN_DAYS) return addDays(p.start, Math.max(1, Math.round(avgLen)) - 1);
  return today;
}

// Toutes les journées de règles, sous forme d'ensemble.
export function periodDaySet(periods, today, avgLen = 5) {
  const set = new Set();
  for (const p of sortPeriods(periods)) {
    const end = periodEnd(p, today, avgLen);
    for (let d = p.start; d <= end; d = addDays(d, 1)) set.add(d);
  }
  return set;
}

// Regroupe un ensemble de jours en périodes contiguës.
// La période qui touche aujourd'hui garde end = null si elle était « en cours ».
export function groupDays(set, today, openStart = null) {
  const days = [...set].sort();
  const out = [];
  for (const d of days) {
    const last = out[out.length - 1];
    if (last && addDays(last.end, 1) === d) last.end = d;
    else out.push({ start: d, end: d });
  }
  for (const p of out) {
    if (openStart && p.end === today && p.start <= openStart && openStart <= p.end) p.end = null;
  }
  return out;
}

// Ajoute ou retire un jour de règles (correction depuis le calendrier).
export function toggleDay(periods, day, today, avgLen = 5) {
  const open = sortPeriods(periods).find(p => !p.end && diffDays(p.start, today) < MAX_OPEN_DAYS && diffDays(p.start, today) >= 0);
  const set = periodDaySet(periods, today, avgLen);
  if (set.has(day)) set.delete(day); else set.add(day);
  return groupDays(set, today, open ? open.start : null);
}

export function setDay(periods, day, on, today, avgLen = 5) {
  const set = periodDaySet(periods, today, avgLen);
  if (set.has(day) === on) return sortPeriods(periods);
  return toggleDay(periods, day, today, avgLen);
}

// « Mes règles ont commencé aujourd'hui ».
export function startPeriod(periods, day) {
  const list = sortPeriods(periods);
  // Déjà une période qui commence ce jour-là, ou en cours depuis peu : rien à faire.
  const last = list[list.length - 1];
  if (last && !last.end && diffDays(last.start, day) >= 0 && diffDays(last.start, day) < MAX_OPEN_DAYS) return list;
  if (last && last.end && diffDays(last.end, day) <= 1 && diffDays(last.start, day) >= 0) {
    // Le jour suit (ou fait partie de) la dernière période : on la rouvre.
    last.end = null;
    return list;
  }
  if (list.some(p => p.start === day)) return list;
  // Une période plus ancienne encore ouverte est fermée à sa durée estimée.
  for (const p of list) {
    if (!p.end && p.start < day) {
      const est = addDays(p.start, 4);
      p.end = est < day ? est : addDays(day, -1);
    }
  }
  return [...list.filter(p => !(p.start <= day && p.end && day <= p.end)), { start: day, end: null }].sort((a, b) => a.start.localeCompare(b.start));
}

// « Mes règles sont terminées » (aujourd'hui ou à une date donnée).
export function endPeriod(periods, day) {
  const list = sortPeriods(periods);
  const p = [...list].reverse().find(q => q.start <= day);
  if (!p) return list;
  p.end = day;
  return list;
}

// Période en cours aujourd'hui (ou null).
export function currentPeriod(periods, today, avgLen = 5) {
  for (const p of sortPeriods(periods).reverse()) {
    if (p.start > today) continue;
    const end = periodEnd(p, today, avgLen);
    if (today <= end) return p;
    break;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Statistiques
// ---------------------------------------------------------------------------

const MIN_CYCLE = 15, MAX_CYCLE = 60; // en dehors : probablement un oubli d'enregistrement

const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };

// Liste des cycles terminés : de chaque début de règles au suivant.
export function cycles(periods, today, avgLen = 5) {
  const list = sortPeriods(periods);
  const out = [];
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    const length = diffDays(a.start, b.start);
    const end = periodEnd(a, today, avgLen);
    out.push({
      start: a.start,
      next: b.start,
      length,
      periodLength: Math.min(diffDays(a.start, end) + 1, length),
      periodClosed: !!a.end,
      plausible: length >= MIN_CYCLE && length <= MAX_CYCLE
    });
  }
  return out;
}

// Durées moyennes, calculées sur les 6 derniers cycles plausibles.
// Avec peu d'historique, on mélange avec les valeurs habituelles des réglages,
// pour que la prédiction s'améliore progressivement au fil des cycles.
export function averages(periods, settings, today) {
  const baseCycle = clampInt(settings.cycleLength, 20, 45, 28);
  const basePeriod = clampInt(settings.periodLength, 2, 10, 5);
  const all = cycles(periods, today, basePeriod);
  const recent = all.filter(c => c.plausible).slice(-6);
  const lens = recent.map(c => c.length);
  const closedPeriods = sortPeriods(periods).filter(p => p.end).slice(-6).map(p => diffDays(p.start, p.end) + 1).filter(n => n >= 1 && n <= 12);

  const blend = (values, base) => {
    if (!values.length) return base;
    const weight = Math.min(values.length, 3); // 1 cycle réel = 1 voix, les réglages en ont 1 jusqu'à 3 cycles
    if (values.length >= 3) return mean(values);
    return (mean(values) * weight + base) / (weight + 1);
  };
  const cycleLength = Math.round(blend(lens, baseCycle));
  const periodLength = Math.round(blend(closedPeriods, basePeriod));
  const variability = sd(lens);
  return {
    cycleLength,
    periodLength,
    variability,
    count: lens.length,
    min: lens.length ? Math.min(...lens) : null,
    max: lens.length ? Math.max(...lens) : null,
    // Marge d'incertitude affichée (« ± 2 jours »).
    margin: lens.length >= 2 ? Math.max(1, Math.min(7, Math.round(variability))) : 3,
    fromHistory: lens.length > 0
  };
}

export function regularity(avg) {
  if (avg.count < 3) return { level: 'inconnue', label: 'Encore trop tôt pour le dire', detail: `Il faut au moins 3 cycles enregistrés (${avg.count} pour l’instant).` };
  const v = avg.variability;
  if (v <= 2) return { level: 'tres', label: 'Très régulier', detail: `Tes cycles varient de moins de 2 jours.` };
  if (v <= 4) return { level: 'regulier', label: 'Régulier', detail: `Tes cycles varient d’environ ${Math.round(v)} jours, c’est courant.` };
  if (v <= 7) return { level: 'variable', label: 'Un peu variable', detail: `Tes cycles varient d’environ ${Math.round(v)} jours : les prédictions sont moins précises.` };
  return { level: 'irregulier', label: 'Irrégulier', detail: `Tes cycles varient beaucoup (environ ${Math.round(v)} jours) : les prédictions sont à prendre avec beaucoup de prudence.` };
}

function clampInt(v, min, max, def) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

// ---------------------------------------------------------------------------
// Prédictions
// ---------------------------------------------------------------------------

export const LUTEAL = 14; // l'ovulation a lieu environ 14 jours avant les règles suivantes

// Prédiction des prochains cycles (3 par défaut).
export function predict(periods, settings, today, count = 3) {
  const list = sortPeriods(periods);
  const avg = averages(periods, settings, today);
  if (!list.length) {
    return { avg, last: null, cycleDay: null, next: null, late: 0, upcoming: [] };
  }
  const last = list[list.length - 1];
  const cycleDay = diffDays(last.start, today) + 1;
  let next = addDays(last.start, avg.cycleLength);
  const late = Math.max(0, diffDays(next, today));
  // En retard : la prochaine date affichée devient « aujourd'hui » (ou demain) plutôt qu'une date passée.
  const firstNext = late > 0 ? today : next;
  const upcoming = [];
  // Ovulation du cycle en cours (si elle n'est pas déjà loin derrière).
  const curOv = addDays(next, -LUTEAL);
  for (let i = 0; i < count; i++) {
    const start = i === 0 ? firstNext : addDays(firstNext, avg.cycleLength * i);
    const ovulation = addDays(start, -LUTEAL);
    upcoming.push({
      start,
      end: addDays(start, avg.periodLength - 1),
      ovulation,
      fertileStart: addDays(ovulation, -5),
      fertileEnd: addDays(ovulation, 1)
    });
  }
  // Ovulation du cycle en cours = celle qui précède la prochaine règle.
  return {
    avg, last, cycleDay, next: firstNext, theoreticalNext: next, late, upcoming,
    daysUntil: diffDays(today, firstNext),
    currentOvulation: late > 0 ? null : curOv
  };
}

// Phase du cycle pour un jour donné.
// 'regles' | 'folliculaire' | 'fertile' | 'ovulation' | 'luteale' | 'retard' | null
export function phaseOf(day, { periodDays, prediction }) {
  if (periodDays.has(day)) return 'regles';
  const pr = prediction;
  if (!pr || !pr.last) return null;
  if (pr.late > 0 && day >= pr.theoreticalNext) return 'retard';
  const next = pr.theoreticalNext;
  const ov = addDays(next, -LUTEAL);
  if (day < pr.last.start) return null;
  if (day === ov) return 'ovulation';
  if (day >= addDays(ov, -5) && day <= addDays(ov, 1)) return 'fertile';
  if (day < ov) return 'folliculaire';
  if (day < next) return 'luteale';
  return null;
}

export const PHASES = {
  regles: { label: 'Règles', short: 'Règles', text: 'Ton corps se renouvelle. Douceur et repos si besoin.' },
  folliculaire: { label: 'Après les règles', short: 'Après les règles', text: 'L’énergie remonte souvent pendant ces jours-là.' },
  fertile: { label: 'Fenêtre de fertilité estimée', short: 'Fertilité estimée', text: 'Estimation seulement : ce n’est pas une méthode de contraception.' },
  ovulation: { label: 'Ovulation estimée', short: 'Ovulation estimée', text: 'Estimation seulement : l’ovulation peut varier de plusieurs jours.' },
  luteale: { label: 'Avant les règles', short: 'Avant les règles', text: 'Certaines personnes ressentent fatigue, fringales ou seins sensibles.' },
  retard: { label: 'Règles en retard', short: 'En retard', text: 'Un retard arrive : stress, fatigue, voyage, changement de rythme…' }
};

// Marques d'un jour pour le calendrier.
export function dayMarks(day, { periodDays, prediction, showFertility = true, today }) {
  const marks = { period: periodDays.has(day), predicted: false, ovulation: false, fertile: false, today: day === today };
  if (marks.period || !prediction || !prediction.last) return marks;
  // Règles en cours : les jours restants (estimés) sont affichés comme « prévus ».
  const last = prediction.last;
  if (!last.end && day > today && day <= addDays(last.start, prediction.avg.periodLength - 1) && diffDays(last.start, today) < MAX_OPEN_DAYS) marks.predicted = true;
  for (const u of prediction.upcoming) {
    if (day >= u.start && day <= u.end && day >= today) marks.predicted = true;
    if (showFertility) {
      if (day === u.ovulation) marks.ovulation = true;
      else if (day >= u.fertileStart && day <= u.fertileEnd) marks.fertile = true;
    }
  }
  // Ovulation et fertilité estimées du cycle en cours (y compris les jours passés).
  if (showFertility && prediction.currentOvulation && day >= prediction.last.start) {
    const ov = prediction.currentOvulation;
    if (day === ov) marks.ovulation = true;
    else if (day >= addDays(ov, -5) && day <= addDays(ov, 1)) marks.fertile = true;
  }
  return marks;
}

// ---------------------------------------------------------------------------
// Alertes informatives (jamais alarmistes)
// ---------------------------------------------------------------------------

export function gentleAlerts(periods, settings, today) {
  const out = [];
  const pr = predict(periods, settings, today);
  if (pr.last && pr.late > 7) {
    out.push({
      id: 'retard-' + pr.theoreticalNext,
      text: `Tes règles ont ${pr.late} jours de retard par rapport à l’estimation. Ça arrive (stress, fatigue, voyage, changement de contraception…). Si ça persiste, ou si tu as un doute, parles-en à un professionnel de santé.`
    });
  }
  const all = cycles(periods, today, settings.periodLength).filter(c => c.plausible);
  if (all.length >= 4) {
    const last = all[all.length - 1];
    const prev = all.slice(-7, -1).map(c => c.length);
    const m = mean(prev);
    if (Math.abs(last.length - m) > 7) {
      out.push({
        id: 'ecart-' + last.start,
        text: `Ton dernier cycle (${last.length} jours) était assez différent des précédents (environ ${Math.round(m)} jours). Un cycle différent de temps en temps, c’est fréquent. Si ça persiste, parles-en à un professionnel de santé.`
      });
    }
  }
  const lastP = sortPeriods(periods).filter(p => p.end).pop();
  if (lastP && diffDays(lastP.start, lastP.end) + 1 > 8 && diffDays(lastP.end, today) < 30) {
    out.push({
      id: 'longues-' + lastP.start,
      text: 'Tes dernières règles ont duré plus de 8 jours. Si cela se répète, ou si les saignements sont très abondants, parles-en à un professionnel de santé.'
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Contraception
// ---------------------------------------------------------------------------

export const HORMONAL = ['pilule', 'patch', 'anneau', 'implant', 'sterilet-hormonal', 'injection'];

// État du jour pour une méthode à cycle (pilule, patch, anneau).
// Retourne { kind, text, action } ou null.
export function contraceptionToday(c, today) {
  if (!c || !c.method || c.method === 'aucune') return null;
  const start = isValidISO(c.startDate) ? c.startDate : null;
  if (c.method === 'pilule') {
    const active = clampInt(c.activeDays, 1, 365, 21);
    const pause = clampInt(c.pauseDays, 0, 14, 7);
    if (!start) return { kind: 'pilule', active: true, text: 'Comprimé du jour', pill: null };
    const total = active + pause;
    const idx = ((diffDays(start, today) % total) + total) % total;
    if (diffDays(start, today) < 0) return { kind: 'pilule', active: false, text: 'La plaquette n’a pas encore commencé' };
    if (idx < active) return { kind: 'pilule', active: true, pill: idx + 1, text: `Comprimé n° ${idx + 1} sur ${active}`, nextPause: pause ? addDays(today, active - idx) : null };
    return { kind: 'pilule', active: false, text: `Pause : jour ${idx - active + 1} sur ${pause}`, resume: addDays(today, total - idx) };
  }
  if (c.method === 'patch') {
    if (!start) return { kind: 'patch', active: true, text: 'Patch : indique le jour de pose du premier patch dans les réglages' };
    const idx = ((diffDays(start, today) % 28) + 28) % 28;
    if (idx >= 21) return { kind: 'patch', active: false, text: `Semaine sans patch (jour ${idx - 20} sur 7)`, resume: addDays(today, 28 - idx) };
    const change = idx % 7 === 0;
    return { kind: 'patch', active: true, change, text: change ? (idx === 0 ? 'Jour de pose d’un nouveau patch' : 'Jour de changement du patch') : `Patch n° ${Math.floor(idx / 7) + 1} sur 3`, nextChange: addDays(today, 7 - (idx % 7)) };
  }
  if (c.method === 'anneau') {
    if (!start) return { kind: 'anneau', active: true, text: 'Anneau : indique le jour de pose dans les réglages' };
    const idx = ((diffDays(start, today) % 28) + 28) % 28;
    if (idx < 21) return { kind: 'anneau', active: true, change: idx === 0, text: idx === 0 ? 'Jour de pose de l’anneau' : `Anneau en place (jour ${idx + 1} sur 21)`, removeOn: addDays(today, 21 - idx) };
    return { kind: 'anneau', active: false, change: idx === 21, text: idx === 21 ? 'Jour de retrait de l’anneau' : `Semaine sans anneau (jour ${idx - 20} sur 7)`, resume: addDays(today, 28 - idx) };
  }
  if (['implant', 'sterilet-hormonal', 'sterilet-cuivre'].includes(c.method)) {
    if (!start) return { kind: c.method, active: false, text: 'Indique la date de pose dans les réglages pour savoir quand le changer' };
    const years = Number(c.years) || (c.method === 'implant' ? 3 : 5);
    const until = addDays(start, Math.round(years * 365.25));
    const left = diffDays(today, until);
    return { kind: c.method, active: false, until, left, text: left > 0 ? `À changer vers le ${formatDate(until, { year: true })}` : `La date de changement est passée (${formatDate(until, { year: true })})` };
  }
  if (c.method === 'injection') {
    if (!start) return { kind: 'injection', active: false, text: 'Indique la date de la dernière injection dans les réglages' };
    const next = addDays(start, 84);
    return { kind: 'injection', active: false, until: next, left: diffDays(today, next), text: `Prochaine injection vers le ${formatDate(next, { year: true })}` };
  }
  return { kind: c.method, active: false, text: '' };
}

// Une prise quotidienne est-elle attendue aujourd'hui ? (pilule active, ou méthode « autre » avec rappel)
export function dailyIntakeExpected(c, today) {
  const t = contraceptionToday(c, today);
  return !!(t && t.kind === 'pilule' && t.active);
}

// ---------------------------------------------------------------------------
// Grossesse
// ---------------------------------------------------------------------------

// Date de début de grossesse comptée depuis le 1er jour des dernières règles (comme les sages-femmes).
export function pregnancyInfo(lmp, today) {
  const days = diffDays(lmp, today);
  const week = Math.floor(days / 7) + 1;           // semaine en cours (SA)
  const fullWeeks = Math.floor(days / 7);
  const extraDays = days % 7;
  const due = addDays(lmp, 280);
  return {
    days, week, fullWeeks, extraDays, due,
    left: diffDays(today, due),
    trimester: fullWeeks < 14 ? 1 : fullWeeks < 28 ? 2 : 3,
    month: Math.min(9, Math.floor((days - 14) / 30.4) + 1)
  };
}

// ---------------------------------------------------------------------------
// Corrélations : fréquence d'un ressenti selon la phase du cycle
// ---------------------------------------------------------------------------

export const CORR_PHASES = ['regles', 'folliculaire', 'ovulation', 'luteale'];

// Phase « historique » d'un jour passé, calculée à partir des vraies dates de règles.
export function pastPhase(day, sortedPeriods, periodDays) {
  if (periodDays.has(day)) return 'regles';
  let next = null, prev = null;
  for (const p of sortedPeriods) {
    if (p.start <= day) prev = p; else { next = p; break; }
  }
  if (!prev || !next) return null;
  const toNext = diffDays(day, next.start);
  if (toNext <= 0) return null;
  if (toNext >= LUTEAL - 2 && toNext <= LUTEAL + 2) return 'ovulation';
  if (toNext < LUTEAL - 2) return 'luteale';
  return 'folliculaire';
}

// indicators : [{ id, label, test: entry => boolean }]
export function correlations(days, periods, today, indicators, avgLen = 5) {
  const sorted = sortPeriods(periods);
  const set = periodDaySet(periods, today, avgLen);
  const counts = Object.fromEntries(CORR_PHASES.map(p => [p, 0]));
  const hits = Object.fromEntries(indicators.map(i => [i.id, Object.fromEntries(CORR_PHASES.map(p => [p, 0]))]));
  for (const [day, entry] of Object.entries(days || {})) {
    if (!entry || day > today) continue;
    const ph = pastPhase(day, sorted, set);
    if (!ph) continue;
    counts[ph]++;
    for (const ind of indicators) if (ind.test(entry)) hits[ind.id][ph]++;
  }
  return {
    counts,
    rows: indicators.map(ind => ({
      id: ind.id,
      label: ind.label,
      values: CORR_PHASES.map(ph => ({ phase: ph, n: hits[ind.id][ph], of: counts[ph], ratio: counts[ph] ? hits[ind.id][ph] / counts[ph] : null }))
    }))
  };
}
