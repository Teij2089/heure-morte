// Recettes d'exemple, proposées quand le carnet est vide (et dans les réglages).
// Identifiants fixes : les ajouter deux fois ne crée pas de doublon.
import { parseIngredientList } from './ingredients.js';

const steps = (...list) => list.map(s => Array.isArray(s) ? { text: s[0], timer: s[1] } : { text: s, timer: null });

export const EXEMPLES = [
  {
    id: 'exemple-crepes',
    name: 'Crêpes de mamie',
    category: 'gouter',
    origin: 'Mamie',
    servings: 4,
    prepMin: 10, cookMin: 20, restMin: 60,
    difficulty: 1,
    ingredients: parseIngredientList(`250 g de farine
4 œufs
50 cl de lait
1 pincée de sel
2 c. à soupe de sucre
50 g de beurre (fondu)
1 sachet de sucre vanillé`),
    steps: steps(
      'Mettre la farine, le sel, le sucre et le sucre vanillé dans un saladier. Creuser un puits.',
      'Ajouter les œufs au centre et mélanger doucement au fouet.',
      'Verser le lait petit à petit en fouettant pour éviter les grumeaux, puis ajouter le beurre fondu.',
      ['Laisser reposer la pâte 1 heure à température ambiante.', 60],
      ['Faire chauffer une poêle légèrement beurrée. Verser une petite louche de pâte et cuire environ 1 minute de chaque côté.', 1]
    ),
    notes: 'Le secret de mamie : une cuillère de rhum ou de fleur d’oranger dans la pâte.'
  },
  {
    id: 'exemple-quiche',
    name: 'Quiche lorraine',
    category: 'plat',
    origin: 'Maman',
    servings: 6,
    prepMin: 15, cookMin: 35, restMin: 0,
    difficulty: 1,
    ingredients: parseIngredientList(`1 pâte brisée
200 g de lardons
3 œufs
20 cl de crème fraîche
25 cl de lait
100 g de gruyère râpé
1 pincée de muscade
Sel, poivre`),
    steps: steps(
      ['Préchauffer le four à 200 °C (thermostat 6-7). Dérouler la pâte dans un moule et la piquer à la fourchette.', null],
      ['Faire revenir les lardons 5 minutes à la poêle, sans matière grasse. Les égoutter.', 5],
      'Battre les œufs avec la crème, le lait, la muscade, un peu de sel et de poivre.',
      'Répartir les lardons et le gruyère sur la pâte, puis verser la préparation.',
      ['Enfourner 35 minutes, jusqu’à ce que la quiche soit bien dorée.', 35]
    ),
    notes: 'Servir avec une salade verte.'
  },
  {
    id: 'exemple-yaourt',
    name: 'Gâteau au yaourt',
    category: 'gouter',
    origin: 'Nous',
    servings: 8,
    prepMin: 10, cookMin: 35, restMin: 0,
    difficulty: 1,
    ingredients: parseIngredientList(`1 pot de yaourt nature (le pot sert de mesure)
3 œufs
2 pots de sucre
3 pots de farine
½ pot d'huile
1 sachet de levure chimique
1 zeste de citron`),
    steps: steps(
      'Préchauffer le four à 180 °C. Beurrer un moule.',
      'Verser le yaourt dans un saladier, garder le pot pour mesurer le reste.',
      'Ajouter les œufs et le sucre, bien mélanger.',
      'Incorporer la farine, la levure, l’huile et le zeste de citron.',
      ['Verser dans le moule et cuire 35 minutes. Vérifier la cuisson avec la pointe d’un couteau.', 35]
    ),
    notes: 'La recette idéale pour cuisiner avec les enfants.'
  },
  {
    id: 'exemple-veloute',
    name: 'Velouté de potiron',
    category: 'entree',
    origin: 'Belle-maman',
    servings: 4,
    prepMin: 20, cookMin: 25, restMin: 0,
    difficulty: 1,
    ingredients: parseIngredientList(`1 kg de potiron
2 pommes de terre
1 oignon
1 cube de bouillon de volaille
75 cl d'eau
10 cl de crème fraîche
1 noix de beurre
Sel, poivre`),
    steps: steps(
      'Éplucher le potiron, les pommes de terre et l’oignon. Les couper en morceaux.',
      ['Faire fondre l’oignon dans le beurre 3 minutes.', 3],
      ['Ajouter les légumes, le bouillon et l’eau. Cuire 25 minutes à feu moyen.', 25],
      'Mixer, ajouter la crème, saler et poivrer.'
    ),
    notes: 'Parsemer de graines de courge grillées au moment de servir.'
  }
];
