// Annonces Vinted — fonctions pures (sans écran ni réseau), testées par vinted/tests/logique.test.mjs.
// Les statuts et les champs sont les mêmes que dans aurum/vinted-aurum.mjs (un test le vérifie).

export const STATUTS = [
  { id: 'a-rediger', label: 'À rédiger', emoji: '📝' },
  { id: 'en-cours-aurum', label: 'En cours par Aurum', emoji: '⏳' },
  { id: 'en-cours-muse-lea', label: 'En cours par le Muse de Léa', emoji: '⏳' },
  { id: 'en-cours-osmium', label: 'En cours par Osmium', emoji: '⏳' },
  { id: 'pret', label: 'Prêt à poster', emoji: '✅' },
  { id: 'publie', label: 'Publié', emoji: '🛍️' }
];
export const statutDe = id => STATUTS.find(s => s.id === id) || STATUTS[0];

export const ETATS = ['Neuf avec étiquette', 'Neuf sans étiquette', 'Très bon état', 'Bon état', 'Satisfaisant'];

// Champs de l'annonce. « vinted » : champ à recopier dans Vinted (les autres sont pour nous).
export const CHAMPS = [
  { id: 'titre', label: 'Titre', vinted: true, max: 100 },
  { id: 'description', label: 'Description', vinted: true, long: true },
  { id: 'categorie', label: 'Catégorie', vinted: true },
  { id: 'marque', label: 'Marque', vinted: true },
  { id: 'taille', label: 'Taille', vinted: true },
  { id: 'etat', label: 'État', vinted: true },
  { id: 'couleur', label: 'Couleur', vinted: true },
  { id: 'matiere', label: 'Matière', vinted: true },
  { id: 'prixConseille', label: 'Prix conseillé', vinted: true, prix: true },
  { id: 'fourchette', label: 'Fourchette de prix' },
  { id: 'motsCles', label: 'Mots-clés' },
  { id: 'infosManquantes', label: 'Infos manquantes', long: true },
  { id: 'notesRecherche', label: 'Notes de recherche', long: true }
];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function normalizeCode(c) {
  return String(c || '').toUpperCase().trim().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, '');
}

// « 15 », « 15,50 € » → nombre ; vide ou incompréhensible → null.
export function lirePrix(v) {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function nombrePrix(n) {
  if (n == null) return '';
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',');
}
export const afficherPrix = n => (n == null ? '' : nombrePrix(n) + ' €');

// Texte copié par le bouton d'un champ (le prix sans « € », pour le champ numérique de Vinted).
export function valeurACopier(annonce, champ) {
  const v = annonce && annonce[champ.id];
  return champ.prix ? nombrePrix(lirePrix(v)) : String(v ?? '').trim();
}
export function valeurAffichee(annonce, champ) {
  const v = annonce && annonce[champ.id];
  return champ.prix ? afficherPrix(lirePrix(v)) : String(v ?? '').trim();
}

// « Tout copier » : titre, description, puis les champs dans l'ordre du formulaire Vinted.
// La fourchette, les infos manquantes et les notes de recherche n'y sont pas : elles ne se publient pas.
export function toutCopier(annonce) {
  const val = id => valeurAffichee(annonce, CHAMPS.find(c => c.id === id));
  const details = CHAMPS.filter(c => (c.vinted && !['titre', 'description'].includes(c.id)) || c.id === 'motsCles')
    .filter(c => val(c.id))
    .map(c => `${c.id === 'prixConseille' ? 'Prix' : c.label} : ${val(c.id)}`)
    .join('\n');
  return [val('titre'), val('description'), details].filter(Boolean).join('\n\n');
}

export const annonceVide = annonce => !annonce || !CHAMPS.some(c => valeurAffichee(annonce, c));

// Déplace un élément d'une liste ; renvoie une nouvelle liste.
export function deplacer(liste, de, vers) {
  const out = liste.slice();
  if (de < 0 || de >= out.length || vers < 0 || vers >= out.length) return out;
  out.splice(vers, 0, ...out.splice(de, 1));
  return out;
}

// Nom de fichier simple pour les photos : « Veste Nike noire » → « veste-nike-noire-01.jpg ».
export function nomPhoto(nom, i) {
  const base = String(nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'article';
  return `${base}-${String(i + 1).padStart(2, '0')}.jpg`;
}

// Lien de l'annonce publiée : seulement http(s). '' si vide, null si ce n'est pas un lien.
export function nettoyerLien(v) {
  let s = String(v || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch { return null; }
}

// Dimensions d'une photo réduite : largeur limitée, proportions gardées, jamais agrandie.
export function dimensions(w, h, largeurMax) {
  const k = Math.min(1, largeurMax / w);
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

// Affichage simple du modèle (titres, listes, gras). Tout le texte est échappé d'abord.
export function markdownHtml(md) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const out = [];
  let liste = null;
  const fermer = () => { if (liste) { out.push(`</${liste}>`); liste = null; } };
  String(md || '').split(/\r?\n/).forEach(l => {
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)$/))) { fermer(); const n = Math.min(m[1].length + 1, 4); out.push(`<h${n}>${inline(m[2])}</h${n}>`); return; }
    if ((m = l.match(/^\s*(?:([-*])|\d+\.)\s+(.*)$/))) {
      const t = m[1] ? 'ul' : 'ol';
      if (liste !== t) { fermer(); out.push(`<${t}>`); liste = t; }
      out.push(`<li>${inline(m[2])}</li>`);
      return;
    }
    fermer();
    if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  });
  fermer();
  return out.join('\n');
}
