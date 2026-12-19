// Cendrebrume — contenu de l'aventure : personnages, objets, lieux, scènes, rumeurs, fins.
// Les scènes sont des données ; le moteur (engine.js) les interprète.

export const ATTRS = { for: 'Force', agi: 'Agilité', esp: 'Esprit', cha: 'Charisme' };
export const NUIT_LONGUE = 15;            // jour où la Brume recouvre tout
export const CHAPITRES = {
  1: { titre: 'Le Hareng pendu', sous: 'Chapitre I' },
  2: { titre: 'Les Terres grises', sous: 'Chapitre II' },
  3: { titre: 'La Couronne de braise', sous: 'Chapitre III' }
};

// ---------------------------------------------------------------- Héros
export const HEROS = {
  aldric: {
    nom: 'Aldric Vasse', titre: 'Chevalier déchu', age: 41, couleur: '#b33a2e', releve: false,
    attrs: { for: 3, agi: 0, esp: 1, cha: 1 }, pv: 16, arme: 'for', armure: 2,
    portrait: { peau: '#c99a7a', cheveux: '#4a3426', coiffe: 'heaume', tenue: '#5d2a24', metal: '#a8a8a0', yeux: '#f0c070', barbe: true },
    public: "Ancien porte-étendard de l'Ordre de la Lanterne. Une armure cabossée, une épée trop lourde pour un homme qui dort mal.",
    secret: {
      titre: 'La nuit de la Digue',
      texte: "Il y a douze ans, tu as quitté ton poste sur la Digue de Port-Salant. Tu as fui. Cette nuit-là, la Brume est entrée dans la vallée. Personne ne sait que c'était toi. Le capitaine Hérold, au Phare, était là-bas : lui pourrait te reconnaître."
    },
    talent: { nom: 'Serment ancien', texte: "Quand un compagnon tombe, tu te dresses au-dessus de lui. En combat : tu attires toutes les attaques sur toi et en réduis les dégâts de 3." },
    intro: "Tu as encore le goût du sel de la Digue dans la bouche. Douze ans. Tu as juré de ne jamais revenir. Pourtant tu es là, et la Brume aussi."
  },
  maelis: {
    nom: 'Maëlis Corbeau', titre: 'Voleuse des quais', age: 24, couleur: '#3f6fa8', releve: false,
    attrs: { for: 0, agi: 3, esp: 1, cha: 1 }, pv: 12, arme: 'agi', armure: 1,
    portrait: { peau: '#d8b090', cheveux: '#1d1b22', coiffe: 'capuche', tenue: '#23324a', metal: '#7d8794', yeux: '#9fd3ff', cicatriceJoue: true },
    public: "Née sur les quais, élevée sur les toits. Elle ouvre les serrures comme d'autres ouvrent les lettres.",
    secret: {
      titre: 'La dette de Corvin',
      texte: "Tu dois quatre cents couronnes à Maître Corvin, de la Guilde des Sels. Il tient ta petite sœur Jeanne comme garantie. S'il te demande quelque chose, tu ne pourras pas facilement dire non."
    },
    talent: { nom: 'Ombre de pie', texte: "Au moment où tout rate, tu étais déjà ailleurs. Transforme un échec en réussite. En combat : un coup dans l'ombre, toujours critique." },
    intro: "Jeanne t'a cousu ce foulard. Tu le portes serré au cou. Corvin a dit : « Rends-moi service, et elle rentre à la maison. »"
  },
  odon: {
    nom: 'Frère Odon', titre: 'Guérisseur errant', age: 57, couleur: '#c9a24a', releve: false,
    attrs: { for: 0, agi: 0, esp: 3, cha: 2 }, pv: 12, arme: 'esp', armure: 0,
    portrait: { peau: '#b98e6c', cheveux: '#cfc8bc', coiffe: 'tonsure', tenue: '#6b5a3a', metal: '#c9a24a', yeux: '#d6e4e8', barbe: true },
    public: "Moine sans monastère. Ses mains soignent, sa voix apaise. Il parle parfois tout seul, très bas.",
    secret: {
      titre: 'La voix dans la cendre',
      texte: "Depuis un an, une voix de femme te parle quand tu fermes les yeux. Elle connaît ton nom. Elle t'appelle « mon prêtre ». Tu crois que c'est la Reine Cendre elle-même, et tu as peur de ne plus savoir lui dire non."
    },
    talent: { nom: 'Voix de cendre', texte: "Tu peux répondre à la Reine dans sa propre langue. En combat : la Reine se tait un tour et perd une de ses adaptations." },
    intro: "Cette nuit encore, elle a murmuré : « Viens jusqu'à moi, mon prêtre. » Tu t'es réveillé avec de la cendre sous les ongles."
  },
  isha: {
    nom: 'Isha des Tourbières', titre: 'Chasseuse des marais', age: 29, couleur: '#4f8a5b', releve: false,
    attrs: { for: 1, agi: 2, esp: 2, cha: 0 }, pv: 13, arme: 'agi', armure: 1,
    portrait: { peau: '#8d6145', cheveux: '#2b1d14', coiffe: 'tresses', tenue: '#33452e', metal: '#8c7a55', yeux: '#c7e08a', peinture: true },
    public: "Arc de tourbe, pas de loup. Elle a quitté son peuple il y a trois hivers et n'en parle jamais.",
    secret: {
      titre: 'Le pacte gris',
      texte: "Ton peuple a conclu un pacte avec la Brume : elle épargne les Tourbières, et en échange l'Ancienne Vey lui offre des souvenirs. Les souvenirs des enfants. C'est pour ça que tu es partie. Personne ici ne le sait."
    },
    talent: { nom: 'Appel des bêtes', texte: "Les bêtes des marais répondent à ton cri. En combat : une meute frappe tous les ennemis (4 dégâts chacun)." },
    intro: "Tu as rêvé de l'odeur de la tourbe. Les marais t'appellent. Tu détestes qu'ils aient encore ce pouvoir sur toi."
  },
  // ---- Relèves : personnages qui rejoignent la compagnie après une mort
  tessa: {
    nom: 'Tessa Brisefer', titre: 'Mercenaire', age: 35, couleur: '#a8642a', releve: true,
    attrs: { for: 3, agi: 1, esp: 0, cha: 0 }, pv: 15, arme: 'for', armure: 2,
    portrait: { peau: '#c48a62', cheveux: '#a0522d', coiffe: 'courts', tenue: '#4a3020', metal: '#9a9a90', yeux: '#ffd27a', cicatriceJoue: true },
    public: "Hache, cuir et mauvais caractère. Elle se bat pour qui paie, et finit souvent par se battre pour qui en a besoin.",
    secret: { titre: 'Le contrat', texte: "La Guilde t'a payée pour suivre cette compagnie et rapporter ses mouvements. Tu as déjà touché la moitié." },
    talent: { nom: 'Rage de Brisefer', texte: "Blessée, tu frappes deux fois plus fort. En combat : deux attaques d'un coup." },
    intro: "On t'a payée pour les suivre. On ne t'a pas payée pour les aimer bien. C'est pourtant en train d'arriver."
  },
  ruben: {
    nom: 'Ruben l\'Archiviste', titre: 'Érudit', age: 63, couleur: '#7a5ea8', releve: true,
    attrs: { for: 0, agi: 0, esp: 3, cha: 2 }, pv: 10, arme: 'esp', armure: 0,
    portrait: { peau: '#d1a988', cheveux: '#e8e4da', coiffe: 'chapeau', tenue: '#3a2f4f', metal: '#c0a060', yeux: '#cfc2ff', lunettes: true },
    public: "Il a lu tous les livres de l'Abbaye avant qu'elle ne sombre. Il en a volé quelques-uns.",
    secret: { titre: 'Le livre volé', texte: "Tu possèdes la dernière page du Codex de Braise. Elle explique comment la Reine Cendre est née. Tu ne l'as jamais lue en entier : tu as peur." },
    talent: { nom: 'Mémoire des archives', texte: "Tu te souviens du vrai nom des choses. En combat : tous les ennemis sont exposés." },
    intro: "Ta lanterne tremble. Tu as entendu dire qu'une compagnie montait vers la Couronne. Il faut que quelqu'un écrive ce qui va arriver."
  },
  brune: {
    nom: 'Brune la Passeuse', titre: 'Batelière', age: 46, couleur: '#3f8f8f', releve: true,
    attrs: { for: 1, agi: 2, esp: 1, cha: 1 }, pv: 13, arme: 'agi', armure: 1,
    portrait: { peau: '#a87a58', cheveux: '#5a5048', coiffe: 'foulard', tenue: '#2c4646', metal: '#8a9a9a', yeux: '#9ff0e0' },
    public: "Elle connaît chaque gué, chaque passe, chaque raccourci. Elle fait payer en histoires, pas en pièces.",
    secret: { titre: 'Les morts du lac', texte: "Tu as fait passer des gens dans la Brume pour la Guilde, contre de l'or. Certains ne sont jamais revenus. Tu les entends la nuit." },
    talent: { nom: 'Pas de brume', texte: "Tu glisses entre les coups. En combat : toute la compagnie récupère 3 PV." },
    intro: "Ta barque est restée au lac. Toi, tu as décidé de marcher. Il y a une dette à payer, et ce n'est pas en couronnes."
  }
};
export const HEROS_DEPART = ['aldric', 'maelis', 'odon', 'isha'];

// ---------------------------------------------------------------- Factions
export const FACTIONS = {
  veilleurs: { nom: 'Les Veilleurs du Phare', court: 'Veilleurs', couleur: '#e0b84a', devise: 'Tant que brûle la lanterne.' },
  guilde: { nom: 'La Guilde des Sels', court: 'Guilde', couleur: '#b8c4cc', devise: 'Tout se pèse. Tout se vend.' },
  tourbieres: { nom: 'Le Peuple des Tourbières', court: 'Tourbières', couleur: '#6fae6a', devise: 'La tourbe se souvient.' }
};
export function humeur(n) {
  if (n >= 3) return 'Alliés fidèles';
  if (n >= 1) return 'Bienveillants';
  if (n <= -3) return 'Ennemis jurés';
  if (n <= -1) return 'Méfiants';
  return 'Neutres';
}

// ---------------------------------------------------------------- Objets
export const OBJETS = {
  potion: { nom: 'Potion de sève', type: 'conso', prix: 10, desc: 'Rend 5 PV.', icone: 'fiole' },
  bandages: { nom: 'Bandages de lin', type: 'conso', prix: 6, desc: 'Rend 3 PV. Soigne une blessure hors combat.', icone: 'bandage' },
  sel: { nom: 'Sel béni', type: 'conso', prix: 8, desc: 'Brûle les créatures de cendre : 6 dégâts à un ennemi.', icone: 'sel' },
  bombe: { nom: 'Poudre noire', type: 'conso', prix: 25, desc: '6 dégâts à tous les ennemis.', icone: 'bombe' },
  fiole_aube: { nom: "Fiole d'aube", type: 'conso', prix: 30, unique: true, desc: "Ramène un compagnon d'entre les mourants : son jet contre la mort réussit.", icone: 'fiole_or' },
  amulette: { nom: 'Amulette du Veilleur', type: 'permanent', prix: 28, unique: true, desc: '+1 armure.', icone: 'amulette' },
  arc_tourbe: { nom: 'Arc de tourbe noire', type: 'permanent', prix: 26, unique: true, desc: '+2 dégâts aux attaques.', icone: 'arc' },
  carte_cretes: { nom: 'Carte des crêtes', type: 'permanent', prix: 18, unique: true, desc: 'Dévoile toute la carte.', icone: 'carte' },
  corne: { nom: 'Corne des marais', type: 'conso', prix: 0, desc: 'Appelle les guerriers des Tourbières : 5 dégâts à tous les ennemis.', icone: 'corne' },
  // ---- Objets maudits : puissants, mais chaque usage fait avancer la malédiction (0 → 5).
  lame_veuve: {
    nom: 'Lame de la Veuve', type: 'maudit', prix: 0, icone: 'lame',
    desc: 'Attaque à +2 pour toucher et +5 dégâts. Chaque usage avance la malédiction.',
    stades: ['Silencieuse', 'Elle murmure ton nom', 'Tes veines noircissent (−1 Charisme)', "Une cicatrice d'os sur la paume", 'Elle a soif, toujours (−1 Esprit)', 'La Veuve te prend']
  },
  anneau_braise: {
    nom: 'Anneau de braise', type: 'maudit', prix: 0, icone: 'anneau',
    desc: 'Rend 4 PV à toute la compagnie. Chaque usage avance la malédiction.',
    stades: ['Tiède', 'Il brûle la nuit', 'Tes yeux prennent la couleur des braises (−1 Charisme)', 'Ta main est marquée au fer', 'Tu ne sens plus le froid, ni la chaleur des autres (−1 Esprit)', "L'anneau te consume"]
  },
  oeil_oracle: {
    nom: "Œil de verre de l'Oracle", type: 'maudit', prix: 0, icone: 'oeil',
    desc: "Relance un jet raté (hors combat) ou expose un ennemi (en combat). Chaque usage avance la malédiction.",
    stades: ['Aveugle', 'Il cligne quand tu dors', 'Tu vois des choses qui ne sont pas là (−1 Charisme)', 'Ton œil gauche devient laiteux', "L'œil regarde à ta place (−1 Esprit)", "L'Oracle prend tes yeux"]
  }
};
export const MALEDICTION_MAX = 5;

// ---------------------------------------------------------------- Lieux (carte 1000 × 1400)
export const LIEUX = {
  port: { nom: 'Port-Salant', x: 520, y: 1230, desc: 'Le dernier port libre de la vallée.', art: 'port', ambiance: 'mer', prix: 1 },
  phare: { nom: 'Phare des Veilleurs', x: 215, y: 1130, desc: "Sur la falaise, la lanterne qui retient la Brume.", art: 'phare', ambiance: 'vent', prix: 1.1 },
  moulin: { nom: 'Moulin noir', x: 790, y: 1050, desc: 'Un moulin à eau, au bord de la Sorgue.', art: 'moulin', ambiance: 'riviere', prix: 1.2 },
  tourbieres: { nom: 'Tourbières de Vey', x: 190, y: 800, desc: 'Marais de tourbe, maisons sur pilotis.', art: 'tourbieres', ambiance: 'marais', prix: 0.8 },
  pont: { nom: 'Pont des Pendus', x: 520, y: 840, desc: 'Le seul passage vers le nord.', art: 'pont', ambiance: 'vent', prix: 1 },
  abbaye: { nom: 'Abbaye engloutie', x: 300, y: 560, desc: 'Un clocher qui sort du lac noir.', art: 'abbaye', ambiance: 'lac', prix: 1.1 },
  mines: { nom: 'Mines de sel', x: 830, y: 620, desc: 'Le cœur de la Guilde, creusé dans la montagne blanche.', art: 'mines', ambiance: 'mine', prix: 1.5 },
  foret: { nom: 'Forêt de cendre', x: 560, y: 470, desc: 'Des arbres gris qui ne perdent jamais leurs feuilles.', art: 'foret', ambiance: 'foret', prix: 1.3 },
  col: { nom: 'Col des Échos', x: 640, y: 260, desc: 'Le vent y parle avec la voix des absents.', art: 'col', ambiance: 'vent', prix: 1.8 },
  cratere: { nom: 'Couronne de braise', x: 520, y: 110, desc: 'Le cratère. Le trône. La Reine.', art: 'cratere', ambiance: 'cratere', prix: 2 }
};
// Routes : [a, b, jours]
export const ROUTES = [
  ['port', 'phare', 1], ['port', 'moulin', 1], ['moulin', 'pont', 1], ['phare', 'pont', 2], ['phare', 'tourbieres', 2],
  ['moulin', 'mines', 2], ['tourbieres', 'pont', 1], ['tourbieres', 'abbaye', 1], ['pont', 'abbaye', 1], ['pont', 'foret', 1],
  ['pont', 'mines', 2], ['abbaye', 'foret', 1], ['mines', 'col', 2], ['foret', 'col', 1], ['col', 'cratere', 1]
];
// Le colporteur Zéphyrin suit une tournée fixe (jour → lieu).
export const TOURNEE = ['port', 'moulin', 'pont', 'tourbieres', 'abbaye', 'pont', 'mines', 'foret', 'pont', 'phare', 'tourbieres', 'foret', 'col', 'col', 'col'];
export function lieuMarchand(jour) { return TOURNEE[Math.max(0, Math.min(TOURNEE.length - 1, jour - 1))]; }
export const MARCHAND = {
  nom: 'Zéphyrin le colporteur',
  base: ['potion', 'bandages', 'sel', 'bombe'],
  uniques: { pont: 'amulette', tourbieres: 'arc_tourbe', phare: 'carte_cretes', abbaye: 'fiole_aube' },
  // Objet supplémentaire si quelqu'un connaît le mot de passe (rumeur vraie).
  secret: 'fiole_aube'
};

// ---------------------------------------------------------------- Quêtes (temps qui presse)
export const QUETES = {
  moulin: { titre: 'La fille du meunier', lieu: 'moulin', limite: 3, texte: 'Lise est assiégée au Moulin noir.' },
  enfants: { titre: 'Les enfants des marais', lieu: 'tourbieres', limite: 7, texte: 'Des enfants ont disparu dans les Tourbières.' },
  phare: { titre: 'La lanterne éteinte', lieu: 'phare', limite: 9, texte: 'Rallumer la lanterne du Phare avant que la Brume ne passe la falaise.' }
};

// ---------------------------------------------------------------- Rumeurs de taverne (vraies ou fausses)
export const RUMEURS = {
  r_cerf: { vraie: true, texte: '« Le Cerf de la Forêt de cendre ne supporte pas le sel. Un cercle de sel, et il recule. »' },
  r_pieces: { vraie: false, texte: '« Le péager du Pont accepte les vieilles pièces de l\'Abbaye. Il les collectionne. »' },
  r_dalle: { vraie: true, texte: '« Sous l\'Abbaye, la troisième dalle du chœur s\'ouvre sur l\'archive, au sec. »' },
  r_feu: { vraie: false, texte: '« La Reine Cendre craint le feu. Une torche, et elle recule. »' },
  r_lucerne: { vraie: true, texte: '« Dis « Lucerne » à Zéphyrin le colporteur : il sortira sa fiole d\'aube. »' },
  r_mineurs: { vraie: false, texte: '« Les mineurs de sel sont tous des mouchards de la Guilde. N\'en libère aucun. »' },
  r_nom: { vraie: true, texte: '« Au Col des Échos, ne réponds jamais à une voix qui t\'appelle par ton nom. »' },
  r_cretes: { vraie: false, texte: '« Le chemin des crêtes, depuis le Pont, fait gagner deux jours vers le Col. »' }
};
export const RUMEURS_CH = { 1: ['r_cerf', 'r_pieces', 'r_dalle', 'r_mineurs', 'r_lucerne', 'r_cretes'], 2: ['r_feu', 'r_nom', 'r_lucerne', 'r_cerf', 'r_dalle'] };

// ---------------------------------------------------------------- Ennemis
export const ENNEMIS = {
  noye: { nom: 'Noyé de brume', pv: 7, def: 11, att: 3, deg: [2, 4], art: 'noye' },
  pilleur: { nom: 'Pilleur cendreux', pv: 9, def: 12, att: 4, deg: [2, 5], art: 'pilleur' },
  sbire: { nom: 'Sbire de la Guilde', pv: 8, def: 12, att: 3, deg: [2, 4], art: 'sbire' },
  contremaitre: { nom: 'Contremaître Grégoire', pv: 18, def: 13, att: 5, deg: [3, 6], art: 'contremaitre', boss: true },
  vouivre: { nom: 'Vouivre de tourbe', pv: 22, def: 13, att: 5, deg: [3, 6], art: 'vouivre', boss: true },
  cerf: { nom: 'Le Cerf de cendre', pv: 26, def: 14, att: 6, deg: [3, 7], art: 'cerf', boss: true },
  ombre: { nom: 'Ombre familière', pv: 10, def: 12, att: 4, deg: [2, 5], art: 'ombre' },
  assassin: { nom: 'Lame de la Guilde', pv: 11, def: 14, att: 5, deg: [3, 5], art: 'sbire' },
  reine: { nom: 'La Reine Cendre', pv: 40, def: 14, att: 6, deg: [3, 7], art: 'reine', boss: true, finale: true }
};
// Adaptations du boss : il apprend les tactiques répétées.
export const ADAPTATIONS = {
  attaque: { nom: 'Carapace de cendre', texte: "Elle a appris vos coups. Les attaques directes font 3 dégâts de moins." },
  defense: { nom: 'Brume rampante', texte: "Elle contourne vos boucliers. La protection ne réduit plus les dégâts." },
  ruse: { nom: 'Mille yeux', texte: "Elle voit vos feintes venir. Exposer demande désormais 17." },
  soin: { nom: 'Faim de vie', texte: "Elle se nourrit de vos soins. Chaque soin la régénère de 2." },
  objet: { nom: 'Main de fumée', texte: "Elle détourne vos artifices. Les objets font moitié moins d'effet." }
};

// ---------------------------------------------------------------- Scènes
// texte : chaîne ou fonction (st, A) → chaîne. A = aides de lecture (voir engine.js).
// choix : options votées par le groupe. jet = test de dé, ok / ko / fumble = scène suivante.
// secret : options privées pour un héros précis (montrées sur son seul téléphone).
// fx : effets à l'entrée de la scène.
export const SCENES = {
  // ===================== CHAPITRE I — Port-Salant
  intro: {
    lieu: 'port', art: 'port', titre: 'Port-Salant, la veille de l\'hiver',
    texte: "La Brume descend de la montagne comme chaque soir, grise et lourde, et elle mange tout ce qu'elle touche : les chemins, les bêtes, les souvenirs. Dans quinze jours viendra la Nuit longue. Si personne ne monte jusqu'à la Couronne de braise, la Brume ne repartira plus.\n\nVous ne vous connaissez pas encore. Une même lettre vous a menés ici, à l'auberge du Hareng pendu, au bout du dernier quai.",
    prive: true,
    suite: 'taverne'
  },
  taverne: {
    lieu: 'port', art: 'taverne', titre: 'Le Hareng pendu',
    texte: "Il fait chaud, ça sent la bière et le poisson fumé. Deux personnes vous attendent à deux tables opposées, et elles se détestent visiblement.\n\nSœur Ilse, des Veilleurs du Phare, robe grise et lanterne au cou : « Montez à la Couronne et éteignez la Reine. Les Veilleurs vous donneront leur bénédiction et un abri partout où brûle une lanterne. »\n\nMaître Corvin, de la Guilde des Sels, bagues à chaque doigt : « Montez à la Couronne et rapportez-la-moi. Soixante couronnes tout de suite, autant au retour. »",
    choix: [
      { id: 'ilse', t: 'Accepter la mission des Veilleurs', fx: (s, E) => { E.rep('veilleurs', 2); E.rep('guilde', -1); E.flag('mission', 'veilleurs'); E.donne('potion'); E.log('La compagnie a juré aux Veilleurs.'); }, go: 'quais' },
      { id: 'corvin', t: "Prendre l'or de la Guilde", fx: (s, E) => { E.rep('guilde', 2); E.rep('veilleurs', -1); E.flag('mission', 'guilde'); E.or(60); E.log("La compagnie a pris l'or de Corvin."); }, go: 'quais' },
      { id: 'deux', t: 'Jouer double jeu : accepter les deux', jet: { attr: 'cha', dd: 14 }, ok: 'taverne_double', ko: 'taverne_rate', fumble: 'taverne_bagarre' }
    ],
    secret: {
      maelis: { t: "Corvin glisse un billet dans ta poche : « Ta sœur va bien. Rapporte-moi la Couronne, à moi seul, et ta dette est effacée. »", options: [
        { id: 'oui', t: 'Accepter en silence', fx: (s, E) => { E.flag('maelis_pacte', true); E.log('Maëlis a accepté le marché de Corvin.', true); } },
        { id: 'non', t: 'Déchirer le billet', fx: (s, E) => { E.flag('maelis_refus', true); E.rep('guilde', -1); E.log('Maëlis a déchiré le billet de Corvin.', true); } }
      ] }
    }
  },
  taverne_double: {
    lieu: 'port', art: 'taverne', titre: 'Deux maîtres',
    texte: "Les sourires passent d'une table à l'autre. Sœur Ilse vous bénit, Corvin vous paie. Ni l'un ni l'autre ne sait que vous avez dit oui à l'autre… pour l'instant.",
    fx: (s, E) => { E.rep('veilleurs', 1); E.rep('guilde', 1); E.or(40); E.flag('mission', 'double'); E.flag('double_jeu', true); E.donne('potion'); },
    suite: 'quais'
  },
  taverne_rate: {
    lieu: 'port', art: 'taverne', titre: 'Mauvais menteurs',
    texte: "Ilse vous regarde comme on regarde un chien qui a volé. Corvin éclate de rire et jette une seule pièce sur la table. Personne ne vous fera confiance avant longtemps.",
    fx: (s, E) => { E.rep('veilleurs', -1); E.rep('guilde', -1); E.or(5); E.flag('mission', 'aucune'); },
    suite: 'quais'
  },
  taverne_bagarre: {
    lieu: 'port', art: 'taverne', titre: 'Les tables volent',
    texte: "Le mensonge sort de travers. Corvin claque des doigts : deux gros bras de la Guilde renversent les tables. La bière vole, les chopes aussi.",
    fx: (s, E) => { E.rep('guilde', -2); E.flag('mission', 'aucune'); },
    combat: { ennemis: ['sbire', 'sbire'], victoire: 'bagarre_fin', titre: 'Bagarre au Hareng pendu' }
  },
  bagarre_fin: {
    lieu: 'port', art: 'taverne', titre: 'Silence dans la salle',
    texte: "Les sbires rampent vers la sortie. Sœur Ilse n'a pas bougé de sa table. « Vous savez vous battre. C'est déjà ça. » Elle pose une fiole sur la table et s'en va.",
    fx: (s, E) => { E.donne('potion'); E.rep('veilleurs', 1); E.xp(1); },
    suite: 'quais'
  },
  quais: {
    lieu: 'port', art: 'port', titre: 'La Brume sur les quais', ambiance: 'combat',
    texte: "Une cloche sonne. Dehors, la Brume a passé la digue. Des silhouettes sortent de l'eau : des noyés, les yeux pleins de fumée. Un pêcheur crie, coincé contre son bateau.",
    combat: { ennemis: ['noye', 'noye'], victoire: 'quais_apres', titre: 'Les noyés du port' }
  },
  quais_apres: {
    lieu: 'port', art: 'port', titre: 'Le pêcheur',
    texte: s => "Le pêcheur s'appelle Mathurin. Il saigne beaucoup. « Ma fille… Lise… au Moulin noir. Ils l'ont encerclée. Trois jours, pas plus, elle tiendra pas plus. » Il serre votre main jusqu'à ce qu'elle lui fasse mal.\n\nPlus loin, un Veilleur à cheval crie que la lanterne du Phare s'est éteinte. Si elle n'est pas rallumée d'ici neuf jours, la Brume passera la falaise." + (s.flags.mission === 'guilde' ? "\n\nUn gamin de la Guilde vous glisse un mot : « Maître Corvin vous rappelle que le temps, c'est de l'argent. »" : ''),
    fx: (s, E) => { E.quete('moulin'); E.quete('phare'); E.xp(1); E.flag('mathurin', true); },
    choix: [
      { id: 'promesse', t: 'Promettre à Mathurin de sauver Lise', fx: (s, E) => { E.flag('promesse_lise', true); E.log('Vous avez promis à Mathurin de sauver Lise.'); }, go: 'depart' },
      { id: 'rien', t: 'Ne rien promettre', go: 'depart' }
    ]
  },
  depart: {
    lieu: 'port', art: 'carte', titre: 'La route',
    texte: "Deux chemins partent de Port-Salant. À l'est, le long de la Sorgue, le Moulin noir. À l'ouest, sur les falaises, le Phare des Veilleurs. Plus loin, au nord, le Pont des Pendus : le seul passage vers la montagne.",
    voyage: true
  },

  // ===================== Moulin noir
  moulin: {
    lieu: 'moulin', art: 'moulin', titre: 'Le Moulin noir',
    texte: s => s.jour <= 3
      ? "La grande roue tourne encore. Autour du moulin, une dizaine de pilleurs cendreux rôdent, la peau grise et craquelée. Une lumière brûle à l'étage : Lise tient toujours."
      : "Vous arrivez trop tard. Le moulin a brûlé. La roue fume dans la rivière. Sur la porte, un ruban rouge, celui que Lise portait.",
    choix: [
      { id: 'assaut', si: s => s.jour <= 3, t: 'Charger de face', go: 'moulin_assaut' },
      { id: 'riviere', si: s => s.jour <= 3, t: 'Passer par la rivière, sous la roue', jet: { attr: 'agi', dd: 13 }, ok: 'moulin_sauve', ko: 'moulin_assaut_dur', fumble: 'moulin_feu' },
      { id: 'parler', si: s => s.jour <= 3 && s.factions.guilde >= 2, t: 'Montrer le sceau de la Guilde aux pilleurs', go: 'moulin_guilde' },
      { id: 'fouiller', si: s => s.jour > 3, t: 'Fouiller les ruines', go: 'moulin_ruines' }
    ],
    fx: (s, E) => { if (s.jour > 3) { E.quete('moulin', 'echouee'); E.flag('moulin_brule', true); } }
  },
  moulin_guilde: {
    lieu: 'moulin', art: 'moulin', titre: 'Le sceau',
    texte: "Les pilleurs reculent devant le sceau de Corvin. Ils travaillent donc pour la Guilde. Ils s'en vont en grognant. Lise descend, pâle : « Vous êtes avec eux ? » Elle ne vous remercie pas.",
    fx: (s, E) => { E.flag('lise_sauvee', true); E.flag('lise_mefiante', true); E.quete('moulin', 'reussie'); E.flag('guilde_pilleurs', true); E.xp(1); },
    suite: 'moulin_coffre'
  },
  moulin_assaut: {
    lieu: 'moulin', art: 'moulin', titre: 'Assaut sur le moulin', ambiance: 'combat',
    texte: 'Vous chargez à travers la cour boueuse. Les pilleurs se retournent.',
    combat: { ennemis: ['pilleur', 'pilleur', 'noye'], victoire: 'moulin_sauve', titre: 'Le siège du moulin' }
  },
  moulin_assaut_dur: {
    lieu: 'moulin', art: 'moulin', titre: 'Repérés',
    texte: "Le courant vous emporte contre la roue. Quand vous sortez de l'eau, trempés et glacés, les pilleurs vous attendent.",
    fx: (s, E) => E.degats(2, 'tous'),
    combat: { ennemis: ['pilleur', 'pilleur', 'pilleur'], victoire: 'moulin_sauve', titre: 'Embuscade à la roue' }
  },
  moulin_feu: {
    lieu: 'moulin', art: 'moulin_feu', titre: 'Le feu',
    texte: "Une lanterne tombe, la paille s'embrase. En quelques secondes, le moulin devient une torche. Lise hurle à l'étage. Il faut monter maintenant, dans la fumée.",
    choix: [
      { id: 'monter', t: 'Monter dans les flammes', jet: { attr: 'for', dd: 13 }, ok: 'moulin_feu_ok', ko: 'moulin_feu_ko' }
    ]
  },
  moulin_feu_ok: {
    lieu: 'moulin', art: 'moulin_feu', titre: 'Sortie des flammes',
    texte: "Vous redescendez avec Lise sur l'épaule, les cheveux roussis. Derrière vous, le toit s'effondre. Les pilleurs ont fui le feu.",
    fx: (s, E) => { E.degats(2, 'tous'); E.flag('lise_sauvee', true); E.flag('lise_brulee', true); E.quete('moulin', 'reussie'); E.xp(2); },
    suite: 'moulin_coffre'
  },
  moulin_feu_ko: {
    lieu: 'moulin', art: 'moulin_feu', titre: 'Trop tard',
    texte: "Le plancher cède. Vous tombez dans la fumée. Quand vous ressortez, il n'y a plus d'étage, plus de Lise. Seulement son ruban rouge, qui brûle doucement.",
    fx: (s, E) => { E.degats(3, 'tous'); E.flag('moulin_brule', true); E.flag('lise_morte', true); E.quete('moulin', 'echouee'); E.blessure('tous_hasard', 'Brûlure au bras'); },
    suite: 'moulin_coffre'
  },
  moulin_sauve: {
    lieu: 'moulin', art: 'moulin', titre: 'Lise',
    texte: s => "Lise descend l'échelle, un tisonnier à la main. Elle a des cernes jusqu'au menton mais elle sourit. " + (s.flags.promesse_lise ? "« Mon père vous a envoyés ? Il vous a fait promettre, hein. Il fait toujours promettre. »" : "« Je ne vous connais pas. Merci quand même. »") + "\n\nElle vous montre le coffre de son grand-père, à la cave.",
    fx: (s, E) => { E.flag('lise_sauvee', true); E.quete('moulin', 'reussie'); E.rep('veilleurs', 1); E.xp(2); E.or(10); },
    suite: 'moulin_coffre'
  },
  moulin_ruines: {
    lieu: 'moulin', art: 'moulin_feu', titre: 'Les cendres',
    texte: "Sous les poutres noircies, rien de vivant. Juste la cave, intacte, et un coffre fermé par une chaîne.",
    fx: (s, E) => { E.xp(1); },
    suite: 'moulin_coffre'
  },
  moulin_coffre: {
    lieu: 'moulin', art: 'objet_lame', titre: 'Le coffre du grand-père',
    texte: "Dans le coffre, enveloppée dans un drap de deuil, une épée fine à la garde noire. La lame est froide comme l'eau d'un puits. Sur la garde, gravé : « Pour celle qui attend ». On raconte que la Lame de la Veuve ne rate jamais… et qu'elle se nourrit de celui qui la porte.",
    choix: [
      { id: 'prendre', t: 'Prendre la Lame de la Veuve', fx: (s, E) => { E.donne('lame_veuve', 'meilleur:for'); E.log('La compagnie a pris la Lame de la Veuve.'); }, go: 'route' },
      { id: 'laisser', t: 'Refermer le coffre', fx: (s, E) => E.flag('lame_refusee', true), go: 'route' }
    ]
  },

  // ===================== Phare
  phare: {
    lieu: 'phare', art: 'phare', titre: 'Le Phare des Veilleurs',
    texte: s => (s.jour <= 9
      ? "La tour se dresse sur la falaise, noire contre le ciel. En haut, la grande lanterne est éteinte. Le capitaine Hérold, borgne et barbu, vous accueille l'épée à la main."
      : "La Brume a passé la falaise. La tour est vide, la lanterne morte. Le capitaine Hérold est assis contre la porte, les yeux ouverts sur rien. Il n'est pas mort. Il ne se souvient plus de rien.")
      + (s.factions.veilleurs <= -1 && s.jour <= 9 ? "\n\n« Je sais qui vous êtes. Ilse m'a parlé de vous. » Il ne range pas son épée." : ''),
    fx: (s, E) => { if (s.jour > 9) { E.quete('phare', 'echouee'); E.flag('phare_mort', true); } },
    choix: [
      { id: 'monter', si: s => s.jour <= 9, t: 'Grimper au sommet avec l\'huile', jet: { attr: 'for', dd: 13 }, ok: 'phare_allume', ko: 'phare_ko', fumble: 'phare_chute' },
      { id: 'rituel', si: s => s.jour <= 9, t: 'Rallumer par la prière des Veilleurs', jet: { attr: 'esp', dd: 14 }, ok: 'phare_allume', ko: 'phare_ko', fumble: 'phare_ombres' },
      { id: 'partir', t: 'Fouiller la tour et repartir', go: 'phare_fouille' }
    ],
    secret: {
      aldric: { si: s => s.jour <= 9, t: "Hérold te fixe de son œil unique. Il t'a reconnu. Il était sur la Digue, la nuit où tu as fui.", options: [
        { id: 'avouer', t: 'Lui avouer tout, à voix basse', fx: (s, E) => { E.flag('aldric_aveu', true); E.rep('veilleurs', 1); E.secretResolu('aldric', 'avoue'); E.log('Aldric a avoué sa faute au capitaine Hérold.', true); } },
        { id: 'menacer', t: 'Lui faire comprendre de se taire', fx: (s, E) => { E.flag('aldric_menace', true); E.rep('veilleurs', -1); E.secretResolu('aldric', 'menace'); E.log('Aldric a menacé le capitaine Hérold.', true); } },
        { id: 'rien', t: 'Baisser les yeux', fx: () => {} }
      ] }
    }
  },
  phare_allume: {
    lieu: 'phare', art: 'phare_allume', titre: 'La lanterne',
    texte: s => "Une étincelle, puis une flamme, puis un soleil. La lumière balaie la mer et la Brume recule en sifflant comme de l'eau sur des braises. En bas, les Veilleurs chantent." + (s.flags.aldric_aveu ? "\n\nHérold pose une main sur l'épaule d'Aldric. « Ce que tu as fait cette nuit-là ne s'efface pas. Ce que tu fais ce soir non plus. »" : ''),
    fx: (s, E) => { E.flag('phare_allume', true); E.quete('phare', 'reussie'); E.rep('veilleurs', 2); E.xp(2); },
    suite: 'phare_anneau'
  },
  phare_ko: {
    lieu: 'phare', art: 'phare', titre: 'La flamme refuse',
    texte: "La mèche fume et s'éteint. Vous recommencez, encore et encore. À l'aube, la lanterne brûle enfin, faiblement. Vous avez perdu une journée.",
    fx: (s, E) => { E.jour(1); E.flag('phare_allume', true); E.flag('phare_faible', true); E.quete('phare', 'reussie'); E.rep('veilleurs', 1); E.xp(1); },
    suite: 'phare_anneau'
  },
  phare_chute: {
    lieu: 'phare', art: 'phare', titre: 'La chute',
    texte: "Une marche cède sous vos pieds. La chute est longue. Vous vous rattrapez à la rampe, mais l'huile est perdue et le bras ne répond plus bien. Les Veilleurs devront trouver d'autre huile : la lanterne restera éteinte cette nuit.",
    fx: (s, E) => { E.blessure('jeteur', 'Épaule démise'); E.degats(4, 'jeteur'); E.jour(1); },
    choix: [
      { id: 'rituel2', t: 'Tenter la prière, malgré tout', jet: { attr: 'esp', dd: 13 }, ok: 'phare_allume', ko: 'phare_fouille' },
      { id: 'abandon', t: 'Laisser les Veilleurs s\'en charger', go: 'phare_fouille' }
    ]
  },
  phare_ombres: {
    lieu: 'phare', art: 'phare', titre: 'La prière inversée',
    texte: "Un mot de travers, et la prière devient un appel. Les ombres de la tour se décollent des murs et prennent forme.",
    combat: { ennemis: ['ombre', 'ombre'], victoire: 'phare_allume', titre: 'Les ombres du phare' }
  },
  phare_fouille: {
    lieu: 'phare', art: 'phare', titre: 'La chambre du gardien',
    texte: "Dans la chambre du gardien, sous une pile de cartes marines, une petite boîte de fer.",
    fx: (s, E) => { E.or(8); },
    suite: 'phare_anneau'
  },
  phare_anneau: {
    lieu: 'phare', art: 'objet_anneau', titre: "L'anneau du gardien",
    texte: "Dans la boîte du gardien, un anneau rouge qui garde la chaleur d'une braise. Hérold détourne les yeux : « Il a soigné tout un équipage, une fois. Le gardien qui le portait a fini en cendres. Prenez-le si vous voulez. Moi, je n'y touche pas. »",
    choix: [
      { id: 'prendre', t: "Prendre l'Anneau de braise", fx: (s, E) => E.donne('anneau_braise', 'meilleur:esp'), go: 'route' },
      { id: 'laisser', t: 'Le laisser dans sa boîte', go: 'route' }
    ]
  },

  // ===================== Pont des Pendus (fin du chapitre I à la première arrivée)
  pont: {
    lieu: 'pont', art: 'pont', titre: 'Le Pont des Pendus',
    texte: s => "Un pont de pierre au-dessus d'un gouffre. Des cordes pendent sous l'arche, et à certaines pendent encore des choses. Une barrière, une cabane, et des hommes de la Guilde qui font payer le passage." + (s.factions.guilde >= 2 ? "\n\nLe péager vous reconnaît : « Les amis de Maître Corvin passent gratis. »" : s.factions.guilde <= -2 ? "\n\nLe péager crache par terre : « Vous. Corvin a donné votre description. Ce sera cinquante couronnes. Chacun. »" : "\n\n« Dix couronnes par tête. »"),
    choix: [
      { id: 'gratis', si: s => s.factions.guilde >= 2, t: 'Passer gratuitement', go: 'pont_passe' },
      { id: 'payer', si: s => s.factions.guilde > -2, t: 'Payer dix couronnes chacun', fx: (s, E) => E.or(-10, 'chacun'), go: 'pont_passe' },
      { id: 'pieces', rumeur: 'r_pieces', t: "Offrir les vieilles pièces de l'Abbaye", go: 'pont_pieces' },
      { id: 'forcer', t: 'Forcer le passage', go: 'pont_combat' },
      { id: 'baratin', t: 'Le baratiner', jet: { attr: 'cha', dd: 13 }, ok: 'pont_passe', ko: 'pont_combat', fumble: 'pont_corde', talent: 'maelis' }
    ]
  },
  pont_pieces: {
    lieu: 'pont', art: 'pont', titre: 'Mauvaise monnaie',
    texte: "Le péager regarde les pièces, puis vous, puis les pièces. « Vous me prenez pour un collectionneur ? » Ses hommes sortent les gourdins. La rumeur était fausse.",
    combat: { ennemis: ['sbire', 'sbire', 'sbire'], victoire: 'pont_passe', titre: 'Le péage' }
  },
  pont_corde: {
    lieu: 'pont', art: 'pont', titre: 'Pendu par les pieds',
    texte: "Le baratin tourne mal. On vous attrape, et l'un de vous se retrouve suspendu par les chevilles au-dessus du vide. Les autres doivent se battre pour le récupérer.",
    fx: (s, E) => { E.degats(2, 'jeteur'); E.blessure('jeteur', 'Chevilles brûlées par la corde'); },
    combat: { ennemis: ['sbire', 'sbire'], victoire: 'pont_passe', titre: 'Sous les cordes' }
  },
  pont_combat: {
    lieu: 'pont', art: 'pont', titre: 'Le péage sanglant', ambiance: 'combat',
    texte: 'Les gourdins sortent. La barrière craque.',
    fx: (s, E) => E.rep('guilde', -1),
    combat: { ennemis: ['sbire', 'sbire', 'pilleur'], victoire: 'pont_passe', titre: 'Le péage' }
  },
  pont_passe: {
    lieu: 'pont', art: 'pont', titre: 'De l\'autre côté',
    texte: s => "Le vent du gouffre vous pousse dans le dos. Au nord, les Terres grises : l'Abbaye engloutie, la Forêt de cendre, les Mines de sel. Tout au bout, le Col des Échos." + (s.flags.lise_sauvee && !s.flags.lise_mefiante ? "\n\nUn gamin court vers vous : « C'est Lise qui m'envoie ! » Il vous tend un sac de provisions et une potion. Elle s'est souvenue de vous." : '') + (s.flags.lise_morte ? "\n\nSur la rambarde, quelqu'un a noué un ruban rouge. Mathurin est passé par là." : ''),
    fx: (s, E) => { E.xp(1); if (s.flags.lise_sauvee && !s.flags.lise_mefiante) E.donne('potion'); },
    voyage: true
  },

  // ===================== Tourbières
  tourbieres: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Les Tourbières de Vey',
    texte: s => "Des maisons sur pilotis, des passerelles de planches, et une eau noire où rien ne se reflète. Les gens des Tourbières vous regardent passer sans un mot." + (s.jour <= 7 ? " Une femme pleure devant une porte. Trois enfants ont disparu dans la brume du marais, il y a deux nuits." : " Le village est silencieux. On a cessé de chercher les enfants.") + (s.heros.isha && s.heros.isha.statut !== 'mort' ? "\n\nUne vieille femme aux yeux blancs s'approche d'Isha. « Te voilà revenue, petite. »" : ''),
    fx: (s, E) => { if (s.jour > 7) { E.quete('enfants', 'echouee'); E.flag('enfants_perdus', true); } else E.quete('enfants'); },
    choix: [
      { id: 'chercher', si: s => s.jour <= 7, t: 'Partir chercher les enfants dans le marais', jet: { attr: 'esp', dd: 13 }, ok: 'tourb_trace', ko: 'tourb_perdus', fumble: 'tourb_vouivre' },
      { id: 'vey', t: "Demander audience à l'Ancienne Vey", go: 'tourb_vey' }
    ],
    secret: {
      isha: { t: "L'Ancienne Vey te parle dans votre langue, que personne d'autre ne comprend : « Ne leur dis rien du pacte. Les enfants reviendront. Ils auront juste… oublié. »", options: [
        { id: 'reveler', t: 'Révéler le pacte à la compagnie', fx: (s, E) => { E.flag('pacte_revele', true); E.secretResolu('isha', 'revele'); E.publie("Isha révèle à la compagnie que son peuple a passé un pacte avec la Brume : elle épargne les Tourbières en échange des souvenirs des enfants."); } },
        { id: 'taire', t: 'Se taire', fx: (s, E) => { E.flag('isha_silence', true); E.log('Isha a gardé le secret du pacte.', true); } }
      ] }
    }
  },
  tourb_trace: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Les traces',
    texte: "De petites empreintes, puis des bulles à la surface, puis un chant : les enfants marchent en rond autour d'un îlot de tourbe, les yeux vides. Au centre, quelque chose de long et luisant bouge sous l'eau.",
    combat: { ennemis: ['vouivre'], victoire: 'tourb_enfants', titre: 'La Vouivre de tourbe' }
  },
  tourb_vouivre: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Dans la gueule',
    texte: "Vous vous enfoncez jusqu'à la taille dans la tourbe. Le sol bouge. Ce n'est pas le sol : c'est son dos. La Vouivre surgit, et vous êtes pris au piège dans la vase.",
    fx: (s, E) => E.degats(3, 'tous'),
    combat: { ennemis: ['vouivre', 'noye'], victoire: 'tourb_enfants', titre: 'La Vouivre de tourbe' }
  },
  tourb_perdus: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Égarés',
    texte: "La brume vous fait tourner en rond pendant des heures. Quand vous retrouvez le village, une journée a passé. Les enfants sont rentrés seuls… mais ils ne reconnaissent plus leurs mères.",
    fx: (s, E) => { E.jour(1); E.flag('enfants_oublieux', true); E.quete('enfants', 'echouee'); },
    suite: 'tourb_vey'
  },
  tourb_enfants: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Les enfants',
    texte: "La Vouivre s'enfonce dans la tourbe en hurlant. Les enfants s'effondrent, puis pleurent : ils se souviennent de leurs noms. Les mères arrivent en courant sur les passerelles.",
    fx: (s, E) => { E.flag('enfants_sauves', true); E.flag('pacte_brise', true); E.quete('enfants', 'reussie'); E.rep('tourbieres', 2); E.xp(2); E.donne('corne'); E.log('Les Tourbières vous ont offert la Corne des marais.'); },
    suite: 'tourb_vey'
  },
  tourb_vey: {
    lieu: 'tourbieres', art: 'portrait_vey', titre: "L'Ancienne Vey",
    texte: s => (s.flags.pacte_brise
      ? "L'Ancienne Vey vous attend, furieuse et soulagée à la fois. « Vous avez tué la gardienne du pacte. La Brume va venir pour nous, maintenant. Alors allez jusqu'à elle avant. »"
      : "L'Ancienne Vey fume une pipe de racine. « La Brume prend un peu, et elle laisse le reste. C'est un marché. Vous en connaissez de meilleurs ? »")
      + (s.flags.pacte_revele ? "\n\nElle jette un regard noir à Isha." : ''),
    choix: [
      { id: 'allie', t: 'Promettre de briser la Brume pour de bon', fx: (s, E) => { E.rep('tourbieres', 1); E.flag('promesse_vey', true); }, go: 'route' },
      { id: 'respecter', si: s => !s.flags.pacte_brise, t: 'Respecter le pacte et ne rien toucher', fx: (s, E) => { E.rep('tourbieres', 2); E.flag('pacte_maintenu', true); E.donne('corne'); }, go: 'route' },
      { id: 'menacer', t: 'Exiger un guide et des vivres', jet: { attr: 'cha', dd: 12 }, ok: 'tourb_guide', ko: 'route' }
    ]
  },
  tourb_guide: {
    lieu: 'tourbieres', art: 'tourbieres', titre: 'Le guide',
    texte: "Un garçon maigre nommé Pell vous montrera les sentiers. Il connaît un passage vers l'Abbaye qui ne figure sur aucune carte.",
    fx: (s, E) => { E.rep('tourbieres', -1); E.decouvre('abbaye'); E.flag('guide_pell', true); E.donne('potion'); },
    suite: 'route'
  },

  // ===================== Abbaye engloutie
  abbaye: {
    lieu: 'abbaye', art: 'abbaye', titre: "L'Abbaye engloutie",
    texte: "Le lac est noir et parfaitement lisse. Au milieu, le clocher de l'Abbaye dépasse de l'eau comme un doigt levé. On dit que l'archive est encore là-dessous, au sec, et qu'elle contient le vrai nom de la Reine.",
    choix: [
      { id: 'plonger', t: 'Plonger jusqu\'au chœur', jet: { attr: 'for', dd: 14 }, ok: 'abbaye_archive', ko: 'abbaye_ko', fumble: 'abbaye_noyade' },
      { id: 'dalle', rumeur: 'r_dalle', t: 'Chercher la troisième dalle du chœur', go: 'abbaye_archive' },
      { id: 'cloche', t: 'Sonner la cloche du clocher', go: 'abbaye_cloche' }
    ]
  },
  abbaye_cloche: {
    lieu: 'abbaye', art: 'abbaye', titre: 'La cloche',
    texte: "Le son roule sur le lac. Le lac répond. Des formes sombres remontent vers la surface, attirées par le bruit.",
    combat: { ennemis: ['noye', 'noye', 'ombre'], victoire: 'abbaye_archive', titre: 'Les moines noyés' }
  },
  abbaye_ko: {
    lieu: 'abbaye', art: 'abbaye', titre: 'L\'eau froide',
    texte: "L'eau est trop froide, trop noire. Vous ressortez à bout de souffle, sans rien. Il faudra une deuxième tentative.",
    fx: (s, E) => E.degats(2, 'jeteur'),
    choix: [
      { id: 'encore', t: 'Replonger', jet: { attr: 'esp', dd: 13 }, ok: 'abbaye_archive', ko: 'abbaye_vide' },
      { id: 'cloche', t: 'Sonner la cloche', go: 'abbaye_cloche' }
    ]
  },
  abbaye_noyade: {
    lieu: 'abbaye', art: 'abbaye', titre: 'La noyade',
    texte: "Une main vous agrippe la cheville au fond du lac. Puis deux. Les moines noyés ne veulent pas qu'on dérange leur sommeil. Vous remontez de justesse, et ils remontent avec vous.",
    fx: (s, E) => { E.degats(3, 'jeteur'); E.blessure('jeteur', 'Poumons brûlés par l\'eau noire'); },
    combat: { ennemis: ['noye', 'noye', 'noye'], victoire: 'abbaye_archive', titre: 'Les moines noyés' }
  },
  abbaye_vide: {
    lieu: 'abbaye', art: 'abbaye', titre: 'Les mains vides',
    texte: "Rien. Le lac garde ses secrets. Il faudra affronter la Reine sans connaître son nom.",
    suite: 'route'
  },
  abbaye_archive: {
    lieu: 'abbaye', art: 'archive', titre: "L'archive",
    texte: s => "Une salle sèche, sous une bulle d'air vieille de cent ans. Des livres partout. Sur le lutrin, le Codex de Braise est ouvert à une page : un portrait de femme couronnée de feu. En dessous, un nom : « Aurélienne, qui voulait que personne n'oublie ».\n\nDerrière le lutrin, dans une niche, un œil de verre posé sur un coussin vous regarde." + (s.heros.odon && s.heros.odon.statut !== 'mort' ? "\n\nFrère Odon pâlit. Il entend la voix, plus fort que jamais." : ''),
    fx: (s, E) => { E.flag('nom_reine', true); E.xp(2); E.revele('odon'); E.log('Vous avez appris le vrai nom de la Reine : Aurélienne.'); },
    choix: [
      { id: 'oeil', t: "Prendre l'Œil de l'Oracle", fx: (s, E) => E.donne('oeil_oracle', 'meilleur:esp'), go: 'route' },
      { id: 'laisser', t: "Laisser l'œil où il est", go: 'route' }
    ],
    secret: {
      odon: { t: "La voix d'Aurélienne remplit ta tête : « Mon prêtre. Quand ils viendront me tuer, tu pourras choisir. Me sauver, ou te sauver. »", options: [
        { id: 'ecouter', t: "L'écouter jusqu'au bout", fx: (s, E) => { E.flag('odon_ecoute', true); E.log("Odon a écouté la Reine jusqu'au bout.", true); } },
        { id: 'refuser', t: 'Prier pour la faire taire', fx: (s, E) => { E.flag('odon_refus', true); E.secretResolu('odon', 'refus'); E.log('Odon a fait taire la voix.', true); } },
        { id: 'avouer', t: 'Dire aux autres que tu l\'entends', fx: (s, E) => { E.flag('odon_aveu', true); E.secretResolu('odon', 'avoue'); E.publie("Frère Odon avoue à la compagnie qu'il entend la voix de la Reine Cendre depuis un an. Elle l'appelle « mon prêtre »."); } }
      ] }
    }
  },

  // ===================== Mines de sel
  mines: {
    lieu: 'mines', art: 'mines', titre: 'Les Mines de sel',
    texte: s => "La montagne est blanche, creusée de mille trous. Des files de mineurs enchaînés portent des sacs de sel sous l'œil des contremaîtres de la Guilde. C'est le sel qui retient la Brume hors des mines, et la Guilde le vend très cher." + (s.factions.guilde >= 2 ? "\n\nLe contremaître Grégoire vous salue : « Les amis de Corvin sont les bienvenus. Vous voulez acheter ? »" : "\n\nLe contremaître Grégoire vous barre la route, fouet à la main."),
    choix: [
      { id: 'liberer', t: 'Libérer les mineurs', go: 'mines_combat' },
      { id: 'denoncer', rumeur: 'r_mineurs', t: 'Dénoncer les mineurs mouchards', go: 'mines_denonce' },
      { id: 'commerce', si: s => s.factions.guilde >= 1, t: 'Commercer avec la Guilde', fx: (s, E) => { E.rep('guilde', 1); E.donne('bombe'); E.donne('sel'); E.or(-10, 'chacun'); E.flag('marche_guilde', true); }, go: 'route' },
      { id: 'discret', t: 'Voler du sel et filer', jet: { attr: 'agi', dd: 13 }, ok: 'mines_vol', ko: 'mines_combat', talent: 'maelis' }
    ]
  },
  mines_denonce: {
    lieu: 'mines', art: 'mines', titre: 'La mauvaise rumeur',
    texte: "Vous désignez trois mineurs. Grégoire les fait fouetter devant tout le monde. Ce soir-là, un vieux mineur vous crache : « Ces trois-là cachaient des enfants dans les galeries. » La rumeur était fausse, et c'est eux qui ont payé.",
    fx: (s, E) => { E.rep('guilde', 1); E.rep('veilleurs', -2); E.rep('tourbieres', -1); E.flag('mineurs_trahis', true); E.log('Vous avez dénoncé des innocents aux Mines.'); },
    suite: 'route'
  },
  mines_vol: {
    lieu: 'mines', art: 'mines', titre: 'Sel volé',
    texte: 'Deux sacs de sel béni disparaissent dans vos manteaux. Personne n\'a rien vu… sauf un vieux mineur, qui vous fait un clin d\'œil.',
    fx: (s, E) => { E.donne('sel'); E.donne('sel'); E.xp(1); },
    suite: 'route'
  },
  mines_combat: {
    lieu: 'mines', art: 'mines', titre: 'Les chaînes', ambiance: 'combat',
    texte: 'Grégoire fait claquer son fouet. Les mineurs reculent. Ses hommes avancent.',
    fx: (s, E) => E.rep('guilde', -2),
    combat: { ennemis: ['contremaitre', 'sbire'], victoire: 'mines_libres', titre: 'Le contremaître' }
  },
  mines_libres: {
    lieu: 'mines', art: 'mines', titre: 'Les mineurs libres',
    texte: "Les chaînes tombent. Les mineurs vous regardent, incrédules. Le plus vieux s'appelle Anselme. « Si vous montez là-haut, on montera aussi. On connaît la montagne. »",
    fx: (s, E) => { E.flag('mineurs_libres', true); E.rep('veilleurs', 1); E.rep('tourbieres', 1); E.xp(2); E.donne('bombe'); E.or(20); E.decouvre('col'); },
    suite: 'route'
  },

  // ===================== Forêt de cendre
  foret: {
    lieu: 'foret', art: 'foret', titre: 'La Forêt de cendre',
    texte: "Des troncs gris, des feuilles grises, un silence gris. Vos pas ne font aucun bruit. Au milieu d'une clairière, un cerf immense vous attend. Ses bois sont des branches mortes et ses yeux brûlent comme des braises.",
    fx: (s, E) => { E.revele('isha'); },
    choix: [
      { id: 'combat', t: 'Affronter le Cerf', go: 'foret_combat' },
      { id: 'sel', rumeur: 'r_cerf', t: 'Tracer un cercle de sel', go: 'foret_sel' },
      { id: 'contourner', t: 'Le contourner en silence', jet: { attr: 'agi', dd: 14 }, ok: 'foret_passe', ko: 'foret_combat', fumble: 'foret_charge' }
    ]
  },
  foret_sel: {
    lieu: 'foret', art: 'foret', titre: 'Le cercle de sel',
    texte: "Le sel crépite sur la cendre. Le Cerf recule, s'ébroue, puis s'incline. Il vous laisse passer. Sur son passage, il a laissé tomber un bois de cerf qui brûle encore.",
    fx: (s, E) => { E.flag('cerf_epargne', true); E.xp(2); E.donne('sel'); },
    suite: 'route'
  },
  foret_charge: {
    lieu: 'foret', art: 'foret', titre: 'La charge',
    texte: "Une branche craque. Le Cerf charge. Ses bois emportent l'un de vous et le projettent contre un tronc.",
    fx: (s, E) => { E.degats(4, 'jeteur'); E.blessure('jeteur', 'Côtes enfoncées'); },
    combat: { ennemis: ['cerf'], victoire: 'foret_victoire', titre: 'Le Cerf de cendre' }
  },
  foret_combat: {
    lieu: 'foret', art: 'foret', titre: 'Le Cerf de cendre', ambiance: 'combat',
    texte: "Le Cerf baisse la tête. La cendre se soulève autour de lui comme une tempête.",
    combat: { ennemis: ['cerf'], victoire: 'foret_victoire', titre: 'Le Cerf de cendre' }
  },
  foret_victoire: {
    lieu: 'foret', art: 'foret', titre: 'Le gardien tombé',
    texte: "Le Cerf s'effondre et se défait en cendre. Au milieu du tas gris, une petite braise vivante, chaude comme un cœur. La forêt soupire.",
    fx: (s, E) => { E.flag('cerf_tue', true); E.xp(3); E.or(15); },
    suite: 'route'
  },
  foret_passe: {
    lieu: 'foret', art: 'foret', titre: 'Sans un bruit',
    texte: "Vous passez à dix pas du Cerf. Il tourne la tête, vous regarde, et vous laisse aller. Vous ne saurez jamais s'il vous a vus.",
    fx: (s, E) => { E.flag('cerf_epargne', true); E.xp(2); },
    suite: 'route'
  },

  defaite: {
    lieu: null, art: 'carte', titre: 'Au réveil',
    texte: "Vous vous réveillez dans la boue, un jour plus tard, délestés de la moitié de votre or. Ceux qui vous ont battus ne vous ont pas achevés. La Brume préfère ceux qui se souviennent de leurs défaites.",
    voyage: true
  },

  // ===================== Scène générique de retour sur la route
  route: {
    lieu: null, art: 'carte', titre: 'Sur la route',
    texte: s => "Vous dépliez la carte." + (s.jour >= 11 ? " Le ciel est déjà plus sombre à midi qu'il ne l'était au matin du premier jour. La Nuit longue approche." : ''),
    voyage: true
  },
  revisite: {
    lieu: null, art: null, titre: 'Retour',
    texte: s => "Vous connaissez déjà cet endroit. Rien n'y a changé, sauf vous.",
    voyage: true
  },

  // ===================== CHAPITRE III — Col et Couronne
  col: {
    lieu: 'col', art: 'col', titre: 'Le Col des Échos',
    texte: s => {
      let t = "Le vent hurle entre deux pics. Puis il se tait, et des voix montent de la roche. Des voix que vous connaissez.";
      if (s.morts.length) t += "\n\n" + s.morts.map(m => `La voix de ${m.nom} : « Pourquoi vous ne m'avez pas attendu ? »`).join('\n');
      if (s.flags.lise_morte || s.flags.moulin_brule) t += "\n\nUne voix de jeune fille : « Vous deviez venir. Mon père vous avait fait promettre. »";
      if (s.flags.mineurs_trahis) t += "\n\nTrois voix d'hommes, ensemble : « Nous cachions des enfants. »";
      if (s.flags.enfants_oublieux) t += "\n\nDes enfants qui chantent une comptine sans paroles.";
      t += "\n\nPuis la voix la plus forte de toutes appelle chacun de vous par son nom.";
      return t;
    },
    fx: (s, E) => { E.revele('ruben'); },
    choix: [
      { id: 'avertir', rumeur: 'r_nom', t: 'Ne pas répondre, se boucher les oreilles', go: 'col_allies' },
      { id: 'resister', t: 'Résister ensemble, chanter plus fort que les voix', jet: { attr: 'esp', dd: 14, qui: 'tous' }, ok: 'col_allies', ko: 'col_echo' },
      { id: 'repondre', t: 'Répondre aux voix', go: 'col_echo' }
    ]
  },
  col_echo: {
    lieu: 'col', art: 'col', titre: 'Les échos',
    texte: "Vous répondez. Les voix prennent forme : des ombres qui ont vos visages, ou ceux de vos morts. Elles vous attaquent avec vos propres gestes.",
    combat: { ennemis: ['ombre', 'ombre', 'ombre'], victoire: 'col_allies', titre: 'Les ombres familières' }
  },
  col_allies: {
    lieu: 'col', art: 'col', titre: 'Ceux qui viennent',
    texte: s => {
      const l = ["Au sommet du col, le silence revient. Puis des bruits de pas montent derrière vous."];
      if (s.factions.veilleurs >= 2) l.push("Des lanternes : les Veilleurs. Sœur Ilse en tête. « Tant que brûle la lanterne. » Ils bénissent vos armes.");
      if (s.factions.tourbieres >= 2) l.push("Des cornes de marais : les guerriers des Tourbières, peints de tourbe, viennent tenir le col derrière vous.");
      if (s.flags.mineurs_libres) l.push("Des mineurs, avec des pioches et des sacs de sel. Anselme lève la main : « On avait dit qu'on monterait. »");
      if (s.flags.lise_sauvee && !s.flags.lise_mefiante) l.push("Et Lise, avec un tisonnier, qui refuse de rester en bas.");
      if (s.factions.guilde <= -2 || (s.flags.double_jeu && !s.flags.maelis_pacte)) l.push("Mais d'autres pas aussi : des lames de la Guilde, envoyées par Corvin. Il n'aime pas qu'on se moque de lui.");
      if (l.length === 1) l.push("Personne. Vous êtes seuls.");
      return l.join('\n\n');
    },
    fx: (s, E) => {
      if (s.factions.veilleurs >= 2) { E.soin(99, 'tous'); E.flag('benediction', true); }
      if (s.factions.tourbieres >= 2 && !E.possede('corne')) E.donne('corne');
      if (s.flags.mineurs_libres) E.donne('sel');
    },
    suite: s => (s.factions.guilde <= -2 || (s.flags.double_jeu && !s.flags.maelis_pacte)) ? 'col_assassins' : 'cratere_seuil'
  },
  col_assassins: {
    lieu: 'col', art: 'col', titre: 'Les lames de Corvin', ambiance: 'combat',
    texte: 'Deux silhouettes glissent sur la neige. Pas de discours : la Guilde règle ses comptes.',
    combat: { ennemis: ['assassin', 'assassin'], victoire: 'cratere_seuil', titre: 'Les lames de la Guilde' }
  },
  cratere_seuil: {
    lieu: 'cratere', art: 'cratere', titre: 'La Couronne de braise',
    texte: s => "Le cratère est un cercle de feu froid. Au centre, sur un trône de basalte, une femme immense faite de cendre et de braises. Sur sa tête, la Couronne brûle sans flamme.\n\n« Vous êtes venus me faire oublier. Tout le monde veut oublier. Moi, je garde tout. Les noms, les visages, les promesses. Personne ne meurt vraiment tant que je me souviens. »"
      + (s.flags.phare_allume ? "\n\nTout en bas, à l'horizon, la lanterne du Phare brille. La Reine plisse les yeux : la lumière la gêne." : '')
      + (s.jour > NUIT_LONGUE ? "\n\nLa Nuit longue est tombée. La Reine est à sa pleine puissance." : ''),
    choix: [
      { id: 'nom', si: s => s.flags.nom_reine, t: '« Aurélienne. » L\'appeler par son vrai nom', go: 'reine_nom' },
      { id: 'torche', rumeur: 'r_feu', t: 'Brandir une torche contre elle', go: 'reine_torche' },
      { id: 'pacte', si: s => s.flags.pacte_maintenu || s.flags.odon_ecoute, t: 'Proposer un nouveau pacte', jet: { attr: 'cha', dd: 16 }, ok: 'fin_pacte', ko: 'reine_combat' },
      { id: 'combat', t: "Tirer les armes", go: 'reine_combat' }
    ],
    secret: {
      maelis: { si: s => s.flags.maelis_pacte, t: "La Couronne est à dix pas. Si elle tombe pendant le combat, tu peux la prendre et l'emporter à Corvin. Jeanne rentrerait à la maison.", options: [
        { id: 'voler', t: 'Je prendrai la Couronne', fx: (s, E) => { E.flag('vol_couronne', true); E.log('Maëlis a décidé de voler la Couronne.', true); } },
        { id: 'non', t: 'Non. Pas comme ça.', fx: (s, E) => { E.flag('maelis_renonce', true); E.secretResolu('maelis', 'renonce'); E.log('Maëlis a renoncé au marché de Corvin.', true); } }
      ] }
    }
  },
  reine_nom: {
    lieu: 'cratere', art: 'cratere', titre: 'Aurélienne',
    texte: "Le nom tombe dans le silence. La Reine tressaille. Pendant un instant, sous la cendre, il y a une femme, une vraie, avec des yeux tristes. Puis la colère revient, mais elle est fissurée.",
    fx: (s, E) => E.flag('reine_affaiblie', true),
    suite: 'reine_combat'
  },
  reine_torche: {
    lieu: 'cratere', art: 'cratere', titre: 'Le feu',
    texte: "La Reine rit. Elle tend la main, et la flamme de la torche passe dans ses doigts. « Je suis faite de braise, idiots. » La rumeur était fausse, et la Reine n'en est que plus forte.",
    fx: (s, E) => E.flag('reine_nourrie', true),
    suite: 'reine_combat'
  },
  reine_combat: {
    lieu: 'cratere', art: 'cratere', titre: 'La Reine Cendre', ambiance: 'boss',
    texte: "Elle se lève. Le cratère entier se lève avec elle.",
    combat: { ennemis: ['reine'], victoire: 'reine_chute', defaite: 'fin_nuit', titre: 'La Reine Cendre', finale: true }
  },
  reine_chute: {
    lieu: 'cratere', art: 'cratere_aube', titre: 'La chute de la Reine',
    texte: s => "La Reine tombe à genoux. La cendre s'envole d'elle comme d'un feu qu'on souffle. La Couronne roule sur la pierre et s'arrête à vos pieds."
      + (s.flags.vol_couronne && E_vivant(s, 'maelis') ? "\n\nMais Maëlis est déjà là. Elle ramasse la Couronne, vous regarde une seconde, et court vers la pente." : ''),
    choix: s => s.flags.vol_couronne && E_vivant(s, 'maelis')
      ? [{ id: 'laisser', t: 'La laisser partir', go: 'fin_or' }, { id: 'rattraper', t: 'La rattraper', jet: { attr: 'agi', dd: 15 }, ok: 'reine_couronne', ko: 'fin_or' }]
      : [{ id: 'detruire', t: 'Briser la Couronne', go: 'reine_couronne' }, { id: 'garder', si: s => s.flags.mission === 'guilde' || s.flags.mission === 'double', t: 'Rapporter la Couronne à Corvin', go: 'fin_or' }, { id: 'porter', t: 'La poser sur une tête de la compagnie', go: 'fin_sacrifice' }]
  },
  reine_couronne: {
    lieu: 'cratere', art: 'cratere_aube', titre: 'La Couronne brisée',
    texte: "La Couronne se fend avec le bruit d'une cloche. La Brume tout entière inspire… puis expire, et s'en va avec le vent du matin.",
    suite: 'fin_aube'
  },

  // ===================== Fins (le moteur calcule l'épilogue par héros)
  fin_aube: { lieu: 'cratere', art: 'cratere_aube', titre: "L'Aube des braises", fin: 'aube' },
  fin_or: { lieu: 'cratere', art: 'fin_or', titre: "La Couronne d'or", fin: 'or' },
  fin_pacte: { lieu: 'cratere', art: 'fin_pacte', titre: 'Le Pacte gris', fin: 'pacte' },
  fin_sacrifice: { lieu: 'cratere', art: 'fin_sacrifice', titre: 'Le nouveau gardien', fin: 'sacrifice' },
  fin_nuit: { lieu: 'cratere', art: 'fin_nuit', titre: 'La Nuit longue', fin: 'nuit' }
};
function E_vivant(s, id) { return s.heros[id] && s.heros[id].statut !== 'mort'; }

// Complications génériques quand un échec critique n'a pas de scène dédiée.
export const COMPLICATIONS = [
  { texte: 'La sangle de ton sac lâche. Une partie de tes affaires roule dans le vide.', fx: 'perteObjet' },
  { texte: 'Tu te tords la cheville. Ça ira mieux… dans quelques jours.', fx: 'blessure', blessure: 'Cheville tordue' },
  { texte: 'Le bruit attire la Brume. Elle te frôle et emporte un souvenir.', fx: 'xp' },
  { texte: 'Tu te coupes profondément. Le sang ne s\'arrête pas tout de suite.', fx: 'degats' }
];

// ---------------------------------------------------------------- Fins & épilogues
export const FINS = {
  aube: {
    titre: "L'Aube des braises",
    texte: s => "Le soleil se lève sur la vallée pour la première fois depuis douze ans sans Brume. À Port-Salant, on sonne toutes les cloches." + (s.flags.phare_allume ? " Le Phare brûle toute la nuit, par habitude, et personne n'ose l'éteindre." : "") + (s.flags.enfants_sauves ? " Dans les Tourbières, les enfants se souviennent de tout, même des choses qu'ils voudraient oublier." : "") + (s.flags.moulin_brule ? " Le Moulin noir reste en ruine : on n'a pas su le reconstruire." : "") + (s.morts.length ? ` On grave ${s.morts.length > 1 ? 'des noms' : 'un nom'} sur la Digue : ${s.morts.map(m => m.nom).join(', ')}.` : "")
  },
  or: {
    titre: "La Couronne d'or",
    texte: s => "La Brume se retire, mais la Couronne descend la montagne dans un sac. Maître Corvin la pose sur un coussin de velours, dans la grande salle de la Guilde. Désormais, c'est la Guilde qui décide quand la Brume monte et quand elle descend. Et tout se paie." + (s.morts.length ? ` Personne ne grave les noms des morts : ${s.morts.map(m => m.nom).join(', ')}. Ça coûterait trop cher.` : '')
  },
  pacte: {
    titre: 'Le Pacte gris',
    texte: s => "La Reine accepte. Elle restera sur son trône, et la Brume ne descendra plus que les nuits sans lune. En échange, chaque année, la vallée lui offrira un souvenir : le plus beau. Les gens oublieront un peu chaque hiver. Ils vivront. C'est peut-être assez."
  },
  sacrifice: {
    titre: 'Le nouveau gardien',
    texte: s => "Quelqu'un doit se souvenir de tout pour que les autres puissent oublier. La Couronne se pose sur une tête de la compagnie, et la Brume ne s'en va pas : elle obéit. Le nouveau gardien du cratère est doux, et il se souvient de chacun de vous."
  },
  nuit: {
    titre: 'La Nuit longue',
    texte: s => "La Brume a gagné. Elle descend sur la vallée et ne repart plus. Ceux qui ont survécu fuient vers la mer avec leurs souvenirs dans les bras, en essayant de ne pas les perdre en route."
  }
};
