// Typographie française + mini-balisage commun à l'application, aux PDF et aux exports texte.
//   **gras**   [[caviardé]]   {{brûlé / illisible}}
// Les passages caviardés ou brûlés ne sont JAMAIS écrits dans le HTML : seule leur longueur est conservée.

const NNBSP = ' ';
const NBSP = ' ';

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function frTypo(s) {
  return String(s)
    .replace(/ ([;:!?»])/g, NNBSP + '$1')
    .replace(/« /g, '«' + NNBSP)
    .replace(/(\d) (h|min|s|km|m|€|%|°C|L|kg|mm|cm|milles|nœuds)(?=[\s.,;:)]|$)/g, '$1' + NBSP + '$2')
    .replace(/(\d) h (\d)/g, '$1' + NBSP + 'h' + NBSP + '$2')
    .replace(/(\d) (\d{3})(?!\d)/g, '$1' + NBSP + '$2')
    .replace(/(N°|n°) (\d)/g, '$1' + NBSP + '$2')
    .replace(/'/g, '’');
}

function bar(len, cls) {
  const w = Math.max(2, Math.round(len * 0.62 * 10) / 10);
  return `<span class="${cls}" style="--w:${w}em" aria-label="${cls === 'redact' ? 'passage caviardé' : 'passage brûlé, illisible'}"></span>`;
}

// HTML enrichi (échappé + typo + balisage)
export function rich(s) {
  let out = '';
  const re = /\[\[(.+?)\]\]|\{\{(.+?)\}\}/g;
  let last = 0; let m;
  const str = String(s);
  while ((m = re.exec(str))) {
    out += inline(str.slice(last, m.index));
    out += m[1] !== undefined ? bar(m[1].length, 'redact') : bar(m[2].length, 'burnt');
    last = re.lastIndex;
  }
  out += inline(str.slice(last));
  return out;
}

function inline(s) {
  return frTypo(escapeHtml(s))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

// Texte brut (pour l'export joueur et la validation) — caviardages rendus par des blocs
export function plain(s) {
  return String(s)
    .replace(/\[\[(.+?)\]\]/g, (_, x) => '█'.repeat(Math.max(2, x.length)))
    .replace(/\{\{(.+?)\}\}/g, (_, x) => '░'.repeat(Math.max(2, x.length)))
    .replace(/\*\*(.+?)\*\*/g, '$1');
}

// Normalisation des réponses (identique côté navigateur)
export function normalizeAnswer(s) {
  return String(s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9,]/g, '');
}
