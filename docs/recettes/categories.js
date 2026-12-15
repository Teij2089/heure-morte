// Copie conforme de ../courses/categories.js : les identifiants de rayon
// (fruits, frais, viandes, sec, boissons, hygiene, surgeles, autre) font partie
// du format d'échange avec « Nos courses ». Gardez les deux fichiers identiques.

// Catégories, dans l'ordre des rayons (ordre d'affichage de la liste).
export const CATEGORIES = [
  { id: 'fruits', label: 'Fruits et légumes', icon: '🥕' },
  { id: 'frais', label: 'Frais', icon: '🧀' },
  { id: 'viandes', label: 'Viandes et poissons', icon: '🥩' },
  { id: 'sec', label: 'Épicerie sèche', icon: '🍝' },
  { id: 'boissons', label: 'Boissons', icon: '🧃' },
  { id: 'hygiene', label: 'Hygiène et maison', icon: '🧴' },
  { id: 'surgeles', label: 'Surgelés', icon: '🧊' },
  { id: 'autre', label: 'Autre', icon: '🛒' }
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

// Mots-clés (sans accents, en minuscules). Le premier mot-clé trouvé gagne,
// en testant les catégories dans l'ordre de KEYWORD_PRIORITY.
const KEYWORDS = {
  surgeles: [
    'surgele', 'congele', 'glace', 'glaces', 'esquimau', 'sorbet', 'frites surgelees',
    'poelee', 'pizza surgelee', 'batonnets de poisson', 'cornet'
  ],
  hygiene: [
    'savon', 'shampo', 'gel douche', 'dentifrice', 'brosse a dent', 'deodorant', 'deo',
    'papier toilette', 'papier wc', 'pq', 'essuie tout', 'sopalin', 'mouchoir', 'coton',
    'rasoir', 'mousse a raser', 'serviette hygienique', 'tampon', 'couche', 'lingette',
    'lessive', 'adoucissant', 'liquide vaisselle', 'produit vaisselle', 'pastille lave',
    'tablette lave', 'eponge', 'javel', 'nettoyant', 'desinfectant', 'sac poubelle',
    'sacs poubelle', 'aluminium', 'film alimentaire', 'cotons tiges', 'creme hydratante',
    'apres shampo', 'protection', 'litiere', 'ampoule', 'pile', 'piles', 'allumette',
    'bougie', 'vinaigre blanc', 'detartrant', 'gants menage', 'serpillere'
  ],
  boissons: [
    'eau', 'eaux', 'jus', 'soda', 'coca', 'limonade', 'sirop', 'biere', 'bieres', 'vin',
    'champagne', 'cidre', 'whisky', 'rhum', 'vodka', 'pastis', 'aperitif', 'the glace',
    'ice tea', 'orangina', 'schweppes', 'perrier', 'badoit', 'evian', 'volvic', 'cristaline',
    'smoothie', 'boisson', 'lait de coco boisson', 'energy'
  ],
  viandes: [
    'viande', 'boeuf', 'steak', 'hache', 'veau', 'porc', 'agneau', 'mouton', 'poulet',
    'dinde', 'canard', 'lapin', 'jambon', 'lardon', 'lardons', 'saucisse', 'saucisson',
    'chorizo', 'merguez', 'chipolata', 'cote', 'escalope', 'filet mignon', 'roti', 'bacon',
    'pate de campagne', 'terrine', 'rillette', 'poisson', 'saumon', 'thon frais', 'cabillaud', 'colin', 'merlu',
    'truite', 'sardine fraiche', 'crevette', 'crevettes', 'moule', 'moules', 'huitre',
    'gambas', 'surimi', 'blanc de poulet', 'cordon bleu', 'nugget', 'boudin', 'andouillette'
  ],
  frais: [
    'lait', 'yaourt', 'yogourt', 'yaourts', 'fromage', 'beurre', 'creme fraiche', 'creme',
    'oeuf', 'oeufs', 'emmental', 'gruyere', 'comte', 'camembert', 'brie', 'mozzarella',
    'parmesan', 'feta', 'chevre', 'roquefort', 'raclette', 'reblochon', 'fromage blanc',
    'petit suisse', 'skyr', 'dessert', 'compote fraiche', 'pate a tarte', 'pate feuilletee',
    'pate brisee', 'pate a pizza', 'gnocchi', 'ravioli frais', 'tofu', 'houmous', 'taboule',
    'margarine', 'kefir', 'flan', 'mousse au chocolat', 'creme dessert', 'danette'
  ],
  fruits: [
    'pomme', 'pommes', 'poire', 'banane', 'orange', 'clementine', 'mandarine', 'citron',
    'pamplemousse', 'raisin', 'fraise', 'framboise', 'myrtille', 'cerise', 'peche',
    'nectarine', 'abricot', 'prune', 'kiwi', 'ananas', 'mangue', 'melon', 'pasteque',
    'avocat', 'tomate', 'tomates', 'salade', 'laitue', 'mache', 'roquette', 'epinard',
    'carotte', 'carottes', 'courgette', 'aubergine', 'poivron', 'concombre', 'oignon',
    'oignons', 'echalote', 'ail', 'poireau', 'chou', 'brocoli', 'chou fleur', 'haricot vert',
    'haricots verts', 'petits pois', 'pomme de terre', 'pommes de terre', 'patate',
    'champignon', 'champignons', 'radis', 'betterave', 'celeri', 'navet', 'potiron',
    'courge', 'butternut', 'fenouil', 'artichaut', 'asperge', 'persil', 'basilic',
    'coriandre', 'ciboulette', 'menthe', 'thym', 'gingembre', 'fruit', 'fruits', 'legume',
    'legumes', 'endive', 'endives', 'figue', 'grenade', 'litchi',
    'jus de citron', 'zeste', 'estragon', 'romarin', 'laurier', 'cerfeuil', 'aneth'
  ],
  sec: [
    'pates', 'spaghetti', 'tagliatelle', 'penne', 'coquillette', 'riz', 'semoule',
    'quinoa', 'lentille', 'lentilles', 'pois chiche', 'haricots rouges', 'farine', 'sucre',
    'sel', 'poivre', 'huile', 'vinaigre', 'moutarde', 'mayonnaise', 'ketchup', 'sauce', 'sauce tomate', 'coulis',
    'conserve', 'boite', 'thon', 'sardine', 'mais', 'cafe', 'the', 'tisane', 'chocolat',
    'cacao', 'cereale', 'cereales', 'muesli', 'flocons', 'biscuit', 'biscuits', 'gateau',
    'gateaux', 'confiture', 'miel', 'nutella', 'pate a tartiner', 'pain de mie', 'pain',
    'baguette', 'brioche', 'biscotte', 'chips', 'cacahuete', 'amande', 'noix', 'noisette',
    'raisins secs', 'compote', 'levure', 'epice', 'epices', 'curry', 'paprika', 'cumin',
    'bouillon', 'cube', 'puree', 'soupe', 'olive', 'olives', 'cornichon', 'croquette',
    'patee', 'bonbon', 'bonbons', 'gaufre', 'crepe', 'madeleine', 'chapelure', 'maizena',
    'lait concentre', 'creme de marrons', 'sucre vanille', 'vanille',
    'sucre glace', 'sucre roux', 'cannelle', 'muscade', 'herbes de provence', 'origan', 'levure chimique', 'bicarbonate', 'fond de veau',
    'fond de volaille', 'pepites de chocolat', 'chocolat noir', 'chocolat patissier'
  ]
};

// Ordre de test : les catégories « spécifiques » d'abord, pour que
// « glace vanille » aille en surgelés et « eau de javel » en hygiène.
const STRONG = new Set(['surgeles', 'hygiene', 'boissons']);
const KEYWORD_PRIORITY = ['surgeles', 'hygiene', 'viandes', 'frais', 'boissons', 'fruits', 'sec'];

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Retourne l'identifiant de catégorie le plus probable pour un nom d'article.
export function guessCategory(name) {
  const n = ' ' + normalize(name) + ' ';
  if (n.trim() === '') return 'autre';
  // L'expression la plus longue gagne (« pomme de terre » bat « pomme »).
  // Surgelés, hygiène et boissons reçoivent un bonus : « glace vanille »,
  // « eau de javel » et « jus de pomme » vont dans le bon rayon.
  let best = null;
  KEYWORD_PRIORITY.forEach((cat, rank) => {
    for (const kw of KEYWORDS[cat]) {
      if (n.includes(' ' + kw + ' ') || n.includes(' ' + kw + 's ') || n.includes(' ' + kw + 'x ')) {
        const score = kw.length + (STRONG.has(cat) ? 3 : 0);
        if (!best || score > best.score) best = { cat, score, rank };
      }
    }
  });
  return best ? best.cat : 'autre';
}
