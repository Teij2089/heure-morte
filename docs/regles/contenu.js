// Textes et listes de l'application (aucun calcul ici).

export const FLOWS = [
  { id: 'traces', label: 'Traces', dots: 0 },
  { id: 'leger', label: 'Léger', dots: 1 },
  { id: 'moyen', label: 'Moyen', dots: 2 },
  { id: 'abondant', label: 'Abondant', dots: 3 }
];

export const PAINS = [
  { id: 'ventre', label: 'Ventre' },
  { id: 'dos', label: 'Dos' },
  { id: 'tete', label: 'Tête' },
  { id: 'seins', label: 'Seins' }
];

// Intensité de la douleur : 0 rien, 1 un peu, 2 moyen, 3 fort
export const PAIN_LEVELS = ['Rien', 'Un peu', 'Moyen', 'Fort'];

export const MOODS = [
  { id: 'bien', emoji: '😊', label: 'Bien' },
  { id: 'calme', emoji: '😌', label: 'Calme' },
  { id: 'sensible', emoji: '🥲', label: 'Sensible' },
  { id: 'irritable', emoji: '😤', label: 'Irritable' },
  { id: 'triste', emoji: '😔', label: 'Triste' },
  { id: 'anxieuse', emoji: '😟', label: 'Anxieuse' }
];
export const LOW_MOODS = ['sensible', 'irritable', 'triste', 'anxieuse'];

export const ENERGY = [
  { id: 1, emoji: '🪫', label: 'Épuisée' },
  { id: 2, emoji: '😴', label: 'Fatiguée' },
  { id: 3, emoji: '🙂', label: 'Normale' },
  { id: 4, emoji: '⚡', label: 'En forme' }
];

export const SYMPTOMS = [
  { id: 'ballonnements', label: 'Ballonnements' },
  { id: 'acne', label: 'Boutons' },
  { id: 'fringales', label: 'Fringales' },
  { id: 'nausees', label: 'Nausées' },
  { id: 'crampes', label: 'Crampes' },
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'insomnie', label: 'Sommeil difficile' },
  { id: 'transit', label: 'Transit perturbé' },
  { id: 'vertiges', label: 'Vertiges' },
  { id: 'peau-grasse', label: 'Peau grasse' },
  { id: 'cheveux-gras', label: 'Cheveux gras' },
  { id: 'jambes-lourdes', label: 'Jambes lourdes' }
];

export const MUCUS = [
  { id: 'seche', label: 'Sèche / rien' },
  { id: 'collante', label: 'Collante' },
  { id: 'cremeuse', label: 'Crémeuse' },
  { id: 'blanc-oeuf', label: 'Comme du blanc d’œuf' },
  { id: 'aqueuse', label: 'Aqueuse' }
];

export const LIBIDO = [
  { id: 1, label: 'Faible' },
  { id: 2, label: 'Moyenne' },
  { id: 3, label: 'Forte' }
];

export const CONTRACEPTION = [
  { id: 'aucune', label: 'Aucune / préservatif', hormonal: false },
  { id: 'pilule', label: 'Pilule', hormonal: true },
  { id: 'patch', label: 'Patch', hormonal: true },
  { id: 'anneau', label: 'Anneau', hormonal: true },
  { id: 'implant', label: 'Implant', hormonal: true },
  { id: 'sterilet-hormonal', label: 'Stérilet hormonal', hormonal: true },
  { id: 'sterilet-cuivre', label: 'Stérilet au cuivre', hormonal: false },
  { id: 'injection', label: 'Injection', hormonal: true }
];

export const THEMES = [
  { id: 'poudre', label: 'Rose poudré' },
  { id: 'lavande', label: 'Lavande' },
  { id: 'sauge', label: 'Sauge' },
  { id: 'sable', label: 'Neutre' }
];

export const PROTECTIONS = [
  { id: 'serviettes', label: 'Serviettes', reusable: false },
  { id: 'tampons', label: 'Tampons', reusable: false },
  { id: 'protege-slips', label: 'Protège-slips', reusable: false },
  { id: 'culottes', label: 'Culottes menstruelles', reusable: true },
  { id: 'cup', label: 'Cup', reusable: true }
];

// Conseils bien-être par phase : idées simples, jamais de diagnostic.
export const TIPS = {
  regles: [
    'Une bouillotte ou une source de chaleur sur le ventre ou le bas du dos peut soulager les crampes.',
    'Boire régulièrement (eau, tisane) aide à se sentir moins ballonnée.',
    'Une marche douce ou quelques étirements peuvent détendre le ventre.',
    'Le repos compte aussi : écoute ta fatigue et garde des moments calmes.',
    'Des aliments riches en fer (lentilles, épinards, viande, œufs) sont les bienvenus pendant les règles.',
    'Un bain ou une douche chaude peut aider à relâcher les tensions.'
  ],
  folliculaire: [
    'L’énergie revient souvent : c’est un bon moment pour une activité qui te fait plaisir.',
    'Profite de cette période pour reprendre une routine de sommeil régulière.',
    'Bouger un peu chaque jour (vélo, danse, marche rapide) entretient le moral.',
    'Un repas varié avec des légumes de saison donne de bonnes réserves pour le cycle.'
  ],
  ovulation: [
    'Certaines personnes ressentent une petite gêne d’un côté du ventre vers l’ovulation : c’est courant.',
    'Pense à bien t’hydrater, surtout si tu fais du sport.',
    'Rappel : les dates d’ovulation sont des estimations et ne protègent pas d’une grossesse.'
  ],
  fertile: [
    'Rappel : la fenêtre de fertilité est une estimation et ne remplace pas une contraception.',
    'Pense à bien t’hydrater, surtout si tu fais du sport.'
  ],
  luteale: [
    'Les fringales sont fréquentes avant les règles : des collations rassasiantes (fruits, oléagineux, yaourt) aident.',
    'Réduire un peu le sel et la caféine peut limiter les ballonnements.',
    'Le sommeil peut être plus léger : une routine calme le soir aide à s’endormir.',
    'Si tu te sens plus sensible, c’est normal : sois douce avec toi-même.',
    'Une activité douce (yoga, marche, natation) peut aider à se sentir mieux.',
    'Pense à vérifier ton stock de protections avant les prochaines règles.'
  ],
  retard: [
    'Le stress, la fatigue, un voyage ou un changement de rythme peuvent décaler les règles.',
    'Si tu as un doute, un test de grossesse peut se faire dès le jour prévu des règles.',
    'Si le retard persiste, parles-en à un professionnel de santé.'
  ],
  grossesse: [
    'Pense à bien t’hydrater et à te reposer quand ton corps le demande.',
    'Des petits repas fréquents peuvent aider en cas de nausées.',
    'Une activité douce (marche, natation) est souvent conseillée : demande l’avis de ta sage-femme.',
    'Note tes questions au fil des jours pour les poser lors de ton prochain rendez-vous.'
  ],
  postpartum: [
    'Le repos est essentiel : accepte l’aide qu’on te propose.',
    'Les émotions peuvent être en montagnes russes : parles-en si ça pèse trop.',
    'La rééducation du périnée se discute avec ta sage-femme ou ton médecin.',
    'Le retour des règles est très variable, surtout si tu allaites.'
  ]
};

// Taille du bébé comparée à un fruit, par semaine depuis les dernières règles (SA).
export const FRUITS = [
  [4, 'une graine de pavot', '🌱'], [5, 'une graine de sésame', '🌱'], [6, 'une lentille', '🫘'],
  [7, 'une myrtille', '🫐'], [8, 'une framboise', '🍇'], [9, 'une cerise', '🍒'],
  [10, 'une fraise', '🍓'], [11, 'une figue', '🫐'], [12, 'un citron vert', '🍋'],
  [13, 'une prune', '🍑'], [14, 'un citron', '🍋'], [15, 'une pomme', '🍎'],
  [16, 'un avocat', '🥑'], [17, 'une poire', '🍐'], [18, 'un poivron', '🫑'],
  [19, 'une mangue', '🥭'], [20, 'une banane', '🍌'], [21, 'une carotte', '🥕'],
  [22, 'une papaye', '🥭'], [23, 'un pamplemousse', '🍊'], [24, 'un épi de maïs', '🌽'],
  [25, 'un chou-fleur', '🥦'], [26, 'une laitue', '🥬'], [27, 'un chou', '🥬'],
  [28, 'une aubergine', '🍆'], [29, 'une courge butternut', '🎃'], [30, 'un concombre anglais', '🥒'],
  [31, 'une noix de coco', '🥥'], [32, 'un ananas', '🍍'], [33, 'un ananas bien mûr', '🍍'],
  [34, 'un melon', '🍈'], [35, 'un melon miel', '🍈'], [36, 'une laitue romaine', '🥬'],
  [37, 'une botte de blettes', '🥬'], [38, 'un poireau géant', '🥬'], [39, 'une petite pastèque', '🍉'],
  [40, 'une pastèque', '🍉'], [41, 'une grosse pastèque', '🍉']
];

export function fruitFor(week) {
  let best = null;
  for (const f of FRUITS) if (f[0] <= week) best = f;
  return best;
}

// Rendez-vous à prévoir (repères généraux en France, en semaines depuis les dernières règles).
// Toujours à confirmer avec la sage-femme ou le médecin.
export const PREGNANCY_STEPS = [
  { from: 4, to: 10, text: 'Prendre un premier rendez-vous avec une sage-femme ou un médecin.' },
  { from: 10, to: 14, text: 'Première échographie (vers 11 à 13 semaines) et déclaration de grossesse avant 14 semaines.' },
  { from: 14, to: 20, text: 'Entretien prénatal (dès le 4e mois) : un moment pour parler de tes besoins.' },
  { from: 20, to: 25, text: 'Deuxième échographie (vers 22 semaines).' },
  { from: 24, to: 30, text: 'Penser aux séances de préparation à la naissance.' },
  { from: 30, to: 34, text: 'Troisième échographie (vers 32 semaines).' },
  { from: 34, to: 42, text: 'Préparer la valise de maternité et repérer le trajet.' }
];

export const POSTPARTUM_STEPS = [
  { from: 0, to: 2, text: 'Les premiers jours : repos, et visite de la sage-femme à domicile si elle est proposée.' },
  { from: 2, to: 8, text: 'Prévoir la consultation postnatale (dans les 6 à 8 semaines).' },
  { from: 6, to: 12, text: 'Parler de la rééducation du périnée et de la contraception.' },
  { from: 6, to: 60, text: 'Retour de couches : souvent 6 à 8 semaines sans allaitement, plus tard avec. Touche « Mes règles ont commencé » quand elles reviennent.' }
];

// Textes de rappel : discrets par défaut.
export const DISCREET_TEXT = 'Petit rappel';
