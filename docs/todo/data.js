// Ma To-Do — modèle de données et calculs (dates, récurrence, rappels).
// Tout reste dans le stockage local du téléphone : ce fichier ne fait aucun accès réseau.

export const CLE = 'todo.v1';
export const VERSION_DONNEES = 1;

export const PRIORITES = [
  { id: 'urgent', nom: 'Urgent', icone: '🔴' },
  { id: 'normal', nom: 'Normal', icone: '🔵' },
  { id: 'tranquille', nom: 'Pas pressé', icone: '🟢' }
];
export const ORDRE_PRIO = { urgent: 0, normal: 1, tranquille: 2 };

export const RAPPELS = [
  { id: 'aucun', nom: 'Aucun' },
  { id: 'echeance', nom: "À l'échéance", ms: 0 },
  { id: '10m', nom: '10 min avant', ms: 10 * 60 * 1000 },
  { id: '1h', nom: '1 h avant', ms: 60 * 60 * 1000 },
  { id: '1j', nom: '1 jour avant', ms: 24 * 60 * 60 * 1000 }
];

export const RECURRENCES = [
  { id: null, nom: 'Jamais' },
  { id: 'jour', nom: 'Chaque jour' },
  { id: 'semaine', nom: 'Chaque semaine' },
  { id: 'mois', nom: 'Chaque mois' },
  { id: 'jours', nom: 'Certains jours' }
];
// Ordre d'affichage lundi → dimanche (numéros JavaScript : 0 = dimanche).
export const JOURS_SEMAINE = [
  { n: 1, court: 'L', nom: 'lundi' }, { n: 2, court: 'M', nom: 'mardi' }, { n: 3, court: 'M', nom: 'mercredi' },
  { n: 4, court: 'J', nom: 'jeudi' }, { n: 5, court: 'V', nom: 'vendredi' }, { n: 6, court: 'S', nom: 'samedi' },
  { n: 0, court: 'D', nom: 'dimanche' }
];

export const COULEURS = [
  '#e5484d', '#f76b15', '#d9a100', '#30a46c', '#12a594', '#0090ff',
  '#3e63dd', '#8e4ec6', '#d6409f', '#ad7f58', '#6f6e77', '#0d74ce'
];
export const EMOJIS = [
  '🙂', '🎒', '💼', '🛒', '🏠', '👨‍👩‍👧', '❤️', '💪', '📚', '💊', '🐾', '🎨',
  '🎮', '✈️', '💰', '🧹', '🍽️', '🚗', '🎁', '⭐', '📌', '🌱', '🎵', '⚽',
  '🧘', '📞', '🧾', '🎓', '👶', '🩺', '💻', '🎉'
];
export const CATEGORIES_DEFAUT = [
  { id: 'perso', nom: 'Perso', emoji: '🙂', couleur: '#0090ff' },
  { id: 'ecole', nom: 'École', emoji: '🎒', couleur: '#8e4ec6' },
  { id: 'travail', nom: 'Travail', emoji: '💼', couleur: '#3e63dd' },
  { id: 'courses', nom: 'Courses', emoji: '🛒', couleur: '#30a46c' },
  { id: 'maison', nom: 'Maison', emoji: '🏠', couleur: '#f76b15' },
  { id: 'famille', nom: 'Famille', emoji: '👨‍👩‍👧', couleur: '#d6409f' }
];

export const REGLAGES_DEFAUT = {
  rappelDefaut: '1h',
  categorieDefaut: 'perso',
  theme: 'auto',          // auto | clair | sombre
  tri: 'echeance',        // echeance | priorite
  badge: true,
  derniereSauvegarde: null,
  masquerInstall: false,
  masquerNotif: false
};

// ---------- Identifiants ----------
export function nouvelId() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// ---------- Dates (chaînes locales AAAA-MM-JJ) ----------
const pad = n => String(n).padStart(2, '0');
export const versChaine = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function versDate(s) { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); }
export const aujourdhui = () => versChaine(new Date());
export function ajouterJours(s, n) { const d = versDate(s); d.setDate(d.getDate() + n); return versChaine(d); }
export function ecartJours(a, b) { return Math.round((versDate(b) - versDate(a)) / 86400000); }
export function prochainJourSemaine(s, numero) {
  // Prochaine date (strictement après s) tombant le jour « numero » (0 = dimanche).
  let x = s;
  for (let i = 0; i < 7; i++) { x = ajouterJours(x, 1); if (versDate(x).getDay() === numero) return x; }
  return x;
}
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const HEURE_OK = /^([01]\d|2[0-3]):[0-5]\d$/;

// ---------- Récurrence ----------
function occurrenceSuivante(rec, s) {
  switch (rec.type) {
    case 'jour': return ajouterJours(s, 1);
    case 'semaine': return ajouterJours(s, 7);
    case 'mois': {
      const d = versDate(s);
      const cible = rec.jourMois || d.getDate();
      const n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const dernier = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
      n.setDate(Math.min(cible, dernier));
      return versChaine(n);
    }
    case 'jours': {
      const jours = rec.jours && rec.jours.length ? rec.jours : [0, 1, 2, 3, 4, 5, 6];
      let x = s;
      for (let i = 0; i < 7; i++) { x = ajouterJours(x, 1); if (jours.includes(versDate(x).getDay())) return x; }
      return ajouterJours(s, 1);
    }
    default: return ajouterJours(s, 1);
  }
}

// Date de la prochaine occurrence après avoir coché la tâche : toujours après l'échéance
// actuelle, et jamais dans le passé (si on coche en retard, on ne recrée pas une tâche déjà en retard).
export function prochaineDate(rec, base, jour = aujourdhui()) {
  let d = occurrenceSuivante(rec, base || jour);
  let garde = 0;
  while (d < jour && garde++ < 2000) d = occurrenceSuivante(rec, d);
  return d;
}

// Première date valable quand on crée une tâche récurrente sans date.
export function premiereDate(rec, jour = aujourdhui()) {
  if (rec.type === 'jours' && rec.jours && rec.jours.length && !rec.jours.includes(versDate(jour).getDay())) {
    return occurrenceSuivante(rec, jour);
  }
  return jour;
}

export function libelleRecurrence(rec) {
  if (!rec) return '';
  if (rec.type === 'jour') return 'Chaque jour';
  if (rec.type === 'semaine') return 'Chaque semaine';
  if (rec.type === 'mois') return 'Chaque mois';
  if (rec.type === 'jours') {
    const j = rec.jours || [];
    if (j.length === 7) return 'Chaque jour';
    if (j.length === 5 && [1, 2, 3, 4, 5].every(n => j.includes(n))) return 'En semaine';
    if (j.length === 2 && j.includes(0) && j.includes(6)) return 'Le week-end';
    return 'Chaque ' + JOURS_SEMAINE.filter(x => j.includes(x.n)).map(x => x.nom).join(', ');
  }
  return '';
}

// ---------- Échéances et rappels ----------
// Sans heure, l'échéance et les rappels se calculent à partir de 9 h du matin.
export const HEURE_SANS_HEURE = 9;

export function momentEcheance(t) {
  if (!t.echeance) return null;
  const d = versDate(t.echeance);
  if (t.heure) { const [h, m] = t.heure.split(':').map(Number); d.setHours(h, m, 0, 0); }
  else d.setHours(HEURE_SANS_HEURE, 0, 0, 0);
  return d.getTime();
}

export function momentRappel(t) {
  if (t.fait || !t.echeance) return null;
  const r = RAPPELS.find(x => x.id === t.rappel);
  if (!r || r.ms === undefined) return null;
  return momentEcheance(t) - r.ms;
}

export function estEnRetard(t, maintenant = Date.now()) {
  if (t.fait || !t.echeance) return false;
  if (t.heure) return momentEcheance(t) < maintenant;
  return t.echeance < versChaine(new Date(maintenant));
}

// « Bientôt » : tâche avec une heure, pas encore en retard, dont le rappel est passé
// ou qui arrive dans moins d'une heure.
export function estBientot(t, maintenant = Date.now()) {
  if (t.fait || !t.echeance || !t.heure || estEnRetard(t, maintenant)) return false;
  const rp = momentRappel(t);
  if (rp !== null && rp <= maintenant) return true;
  return momentEcheance(t) - maintenant <= 60 * 60 * 1000;
}

// À appeler quand la date, l'heure ou le rappel changent : un rappel dont l'heure
// est déjà passée ne doit pas sonner d'un coup.
export function recalerRappel(t, maintenant = Date.now()) {
  const rp = momentRappel(t);
  t.rappelEnvoye = rp !== null && rp <= maintenant ? rp : null;
}

// ---------- Normalisation (chargement et import) ----------
function texte(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }

export function normaliserTache(o) {
  if (!o || typeof o !== 'object') return null;
  const titre = texte(o.titre, 300).trim();
  if (!titre) return null;
  const echeance = DATE_OK.test(o.echeance) ? o.echeance : null;
  const heure = echeance && HEURE_OK.test(o.heure) ? o.heure : null;
  let recurrence = null;
  if (o.recurrence && ['jour', 'semaine', 'mois', 'jours'].includes(o.recurrence.type)) {
    recurrence = { type: o.recurrence.type };
    if (recurrence.type === 'jours') {
      const j = Array.isArray(o.recurrence.jours) ? o.recurrence.jours.filter(n => Number.isInteger(n) && n >= 0 && n <= 6) : [];
      recurrence.jours = [...new Set(j)].sort();
      if (!recurrence.jours.length) recurrence = { type: 'jour' };
    }
    if (recurrence.type === 'mois') {
      const jm = Number(o.recurrence.jourMois);
      recurrence.jourMois = jm >= 1 && jm <= 31 ? jm : (echeance ? versDate(echeance).getDate() : null);
    }
  }
  const sousTaches = Array.isArray(o.sousTaches) ? o.sousTaches
    .filter(s => s && typeof s === 'object')
    .map(s => ({ id: texte(s.id, 60) || nouvelId(), texte: texte(s.texte, 300), fait: !!s.fait }))
    .filter(s => s.texte.trim()) : [];
  const fait = !!o.fait;
  return {
    id: texte(o.id, 60) || nouvelId(),
    titre,
    note: texte(o.note, 5000),
    echeance,
    heure,
    priorite: ORDRE_PRIO[o.priorite] !== undefined ? o.priorite : 'normal',
    categorie: typeof o.categorie === 'string' ? o.categorie : null,
    rappel: RAPPELS.some(r => r.id === o.rappel) ? o.rappel : 'aucun',
    recurrence,
    sousTaches,
    fait,
    faitLe: fait && typeof o.faitLe === 'string' ? o.faitLe : (fait ? new Date().toISOString() : null),
    creeLe: typeof o.creeLe === 'string' ? o.creeLe : new Date().toISOString(),
    rappelEnvoye: typeof o.rappelEnvoye === 'number' ? o.rappelEnvoye : null,
    suivanteId: typeof o.suivanteId === 'string' ? o.suivanteId : null
  };
}

export function normaliserCategorie(o) {
  if (!o || typeof o !== 'object') return null;
  const nom = texte(o.nom, 40).trim();
  if (!nom) return null;
  return {
    id: texte(o.id, 60) || nouvelId(),
    nom,
    emoji: texte(o.emoji, 16).trim(),
    couleur: /^#[0-9a-fA-F]{6}$/.test(o.couleur) ? o.couleur : COULEURS[10]
  };
}

export function normaliserEtat(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.taches)) return null;
  const categories = Array.isArray(o.categories)
    ? o.categories.map(normaliserCategorie).filter(Boolean)
    : CATEGORIES_DEFAUT.map(c => ({ ...c }));
  const ids = new Set();
  const uniques = categories.filter(c => !ids.has(c.id) && ids.add(c.id));
  const vus = new Set();
  const taches = o.taches.map(normaliserTache).filter(t => t && !vus.has(t.id) && vus.add(t.id));
  for (const t of taches) if (t.categorie && !ids.has(t.categorie)) t.categorie = null;
  const r = { ...REGLAGES_DEFAUT, ...(o.reglages && typeof o.reglages === 'object' ? o.reglages : {}) };
  if (!RAPPELS.some(x => x.id === r.rappelDefaut)) r.rappelDefaut = REGLAGES_DEFAUT.rappelDefaut;
  if (r.categorieDefaut !== null && !ids.has(r.categorieDefaut)) r.categorieDefaut = uniques[0] ? uniques[0].id : null;
  if (!['auto', 'clair', 'sombre'].includes(r.theme)) r.theme = 'auto';
  if (!['echeance', 'priorite'].includes(r.tri)) r.tri = 'echeance';
  return { version: VERSION_DONNEES, taches, categories: uniques, reglages: r };
}

export function etatInitial() {
  return {
    version: VERSION_DONNEES,
    taches: [],
    categories: CATEGORIES_DEFAUT.map(c => ({ ...c })),
    reglages: { ...REGLAGES_DEFAUT }
  };
}

// ---------- Stockage local ----------
export function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) { const e = normaliserEtat(JSON.parse(brut)); if (e) return e; }
  } catch (err) {
    // Données illisibles : on en garde une copie à part avant de repartir de zéro.
    try { localStorage.setItem(CLE + '.illisible', localStorage.getItem(CLE) || ''); } catch (e) { /* rien */ }
  }
  return etatInitial();
}

export function enregistrer(etat) {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); return true; }
  catch (err) { return false; }
}
