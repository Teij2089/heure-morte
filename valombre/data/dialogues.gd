## Dialogues. Chaque nœud : who (orateur), t (texte), do (actions à l’entrée), c (choix).
## Choix : t, go (nœud suivant ou "END"), if (condition), do (actions), roll {stat, dc, ok, ko, crit}.
## Conditions : flag:x  !flag:x  hero:id  class:id  stage>=n  stage==n  gold>=n  item:id  ally:id  talent:id  weapon:cursed
## Actions : voir scripts/story/story.gd (_do_action). {hero} = nom du héros, {rumor} = rumeur tirée.
extends RefCounted

const DATA = {
	# ------------------------------------------------------------------ ALDRIC
	"aldric_0": {"who": "Aldric", "t": "Un voyageur, à cette heure ? La brume monte de Sombrebois et les loups ont des yeux violets depuis l’été. Tu as l’allure de quelqu’un qui sait tenir une arme, {hero}.",
		"c": [
			{"t": "Que se passe-t-il ici ?", "go": "aldric_1"},
			{"t": "J’ai servi sous la bannière royale. Je sais me battre.", "if": "hero:kael", "go": "aldric_1k"},
			{"t": "Ce fort en ruine, sur la colline… à qui était-il ?", "if": "hero:aric", "go": "aldric_fort"},
			{"t": "Je cherche du travail. Et de l’or.", "go": "aldric_pay"},
		]},
	"aldric_1k": {"who": "Aldric", "t": "La bannière royale… Hautrive aussi l’a vue passer, il y a huit ans. Il n’en reste que des cendres. Puisses-tu valoir mieux que ceux qui la portaient.", "c": [{"t": "…", "go": "aldric_1"}]},
	"aldric_fort": {"who": "Aldric", "t": "Fort-Corbeau. La lignée des Corbeau l’a tenu deux siècles, jusqu’à Morvaine, le dernier seigneur. On dit qu’il a vendu son visage à l’Ombre pour ne jamais mourir. Tiens… tu portes une chevalière au corbeau ?",
		"c": [{"t": "Un héritage d’orphelin. Rien de plus.", "go": "aldric_1", "do": ["flag:aric_bague"]}]},
	"aldric_pay": {"who": "Aldric", "t": "De l’or, nous en avons peu. Mais si tu ramènes l’enfant, tout Valombre se cotisera : cent pièces. Et ma gratitude, qui vaut moins mais dure plus.", "do": ["flag:prime"], "c": [{"t": "Quel enfant ?", "go": "aldric_1"}]},
	"aldric_1": {"who": "Aldric", "t": "Théo, le fils de Bran le forgeron, a disparu hier soir à la lisière de Sombrebois. Des hommes masqués de cendre rôdaient près du pont. Et chaque nuit, la cloche morte de Fort-Corbeau sonne… alors qu’elle n’a plus de battant depuis cent ans.",
		"c": [
			{"t": "Je retrouverai le garçon.", "go": "aldric_2"},
			{"t": "Dis-moi la vérité sur cette cloche, vieil homme.", "roll": {"stat": "CHA", "dc": 13, "ok": "aldric_truth", "ko": "aldric_ko", "crit": "aldric_crit"}},
		]},
	"aldric_truth": {"who": "Aldric", "t": "(Il soupire.) Une relique, le Cœur de Lune, scellait Morvaine dans sa crypte. Elle a été volée il y a dix ans. Depuis, il s’éveille, nuit après nuit. Les Cendreux le servent. Je n’ai rien dit, pour ne pas affoler le village.",
		"do": ["flag:sait_relique", "journal:Aldric m’a avoué qu’une relique, le Cœur de Lune, scellait Morvaine. Elle a été volée il y a dix ans."], "c": [{"t": "Alors je retrouverai l’enfant, et la relique.", "go": "aldric_2"}]},
	"aldric_ko": {"who": "Aldric", "t": "Des contes pour effrayer les enfants. Occupe-toi de Théo, c’est tout ce qui compte.", "c": [{"t": "Bien.", "go": "aldric_2"}]},
	"aldric_crit": {"who": "Aldric", "t": "(Ta question sonne comme une accusation. Les villageois se retournent.) Tu oses me traiter de menteur, sur ma propre place ? Va-t’en chercher l’enfant. Et ne compte pas sur la prime.",
		"do": ["flag:aldric_vexe", "unflag:prime"], "c": [{"t": "…", "go": "aldric_2"}]},
	"aldric_2": {"who": "Aldric", "t": "Passe voir Bran à la forge, il te renforcera ton arme. Sylas vend des potions sur la place. Puis prends le pont au nord, et le sentier de l’ouest. Méfie-toi de l’étranger en noir qui traîne près du pont : on l’appelle le Corbeau.",
		"do": ["stage:1", "xp:25"], "c": [{"t": "J’y vais.", "go": "END"}]},
	"aldric_wait": {"who": "Aldric", "t": "Sombrebois commence après le pont, à l’ouest du carrefour. Ramène-nous Théo, {hero}. Chaque heure compte.",
		"c": [{"t": "J’y retourne.", "go": "END"}]},
	"aldric_return": {"who": "Aldric", "t": "Tu l’as ramené… Valombre te doit plus que de l’or. Théo nous a tout dit : les Cendreux livraient les enfants au fort. Morvaine se nourrit de leurs peurs pour se refaire un visage. Et ce que Théo a volé dans leur coffre… c’est le Cœur de Lune.",
		"do": ["prime"], "c": [{"t": "Que dois-je en faire ?", "go": "aldric_relic"}]},
	"aldric_relic": {"who": "Aldric", "t": "Monte à Fort-Corbeau cette nuit. Rallume les trois braseros de la cour : ils ouvrent la crypte. Morvaine en sortira. Abats-le, puis scelle-le avec le Cœur… ou fais ce que ta conscience te dictera. Moi, je suis trop vieux pour choisir à ta place.",
		"c": [
			{"t": "J’irai cette nuit.", "go": "END", "do": ["stage:5", "xp:60"]},
			{"t": "Aldric… ce Cœur, c’est moi qui l’ai volé, il y a dix ans.", "if": "hero:ilyan", "go": "aldric_ilyan"},
		]},
	"aldric_ilyan": {"who": "Aldric", "t": "(Un long silence.) Alors c’est toi qui as réveillé ce mal. Et c’est toi qui le finiras. Je ne te juge pas, Ilyan Ves : je te charge.",
		"do": ["secret", "flag:ilyan_avoue", "stage:5", "xp:60"], "c": [{"t": "Je réparerai.", "go": "END"}]},
	"aldric_night": {"who": "Aldric", "t": "Fort-Corbeau est à l’est du carrefour, par le pont de corde du ravin. Que la lune te garde.", "c": [{"t": "Au revoir.", "go": "END"}]},

	# ------------------------------------------------------------------ BRAN
	"bran_0": {"who": "Bran", "t": "Si tu pars chercher mon fils, prends au moins une lame digne de ce nom. Je peux renforcer ton arme, si tu as de quoi payer le charbon.",
		"do": ["flag:bran_vu"], "c": [
			{"t": "Renforcer mon arme.", "go": "bran_up", "do": ["upgrade"]},
			{"t": "Parle-moi de Théo.", "go": "bran_theo"},
			{"t": "À plus tard.", "go": "END"},
		]},
	"bran_up": {"who": "Bran", "t": "{upgrade}", "c": [{"t": "Merci.", "go": "END"}]},
	"bran_theo": {"who": "Bran", "t": "Douze ans, une tête de mule. Il voulait voir le fort de près… C’est ma faute, je lui racontais les histoires du Roi Sans Visage pour l’endormir. Ramène-le-moi.",
		"c": [{"t": "Je te le ramènerai.", "go": "END"}]},
	"bran_after": {"who": "Bran", "t": "Mon garçon est vivant grâce à toi. Prends ceci : la plus belle pièce que j’aie jamais forgée. Je l’avais faite pour un roi. Tu la mérites mieux que lui.",
		"do": ["gift_master", "flag:bran_cadeau"], "c": [{"t": "Merci, Bran.", "go": "END"}]},
	"bran_late": {"who": "Bran", "t": "Le feu de la forge ne s’éteindra plus tant que tu seras à Valombre. Besoin d’un coup de marteau ?",
		"c": [{"t": "Renforcer mon arme.", "go": "bran_up", "do": ["upgrade"]}, {"t": "Pas maintenant.", "go": "END"}]},

	# ------------------------------------------------------------------ SYLAS
	"sylas_0": {"who": "Sylas", "t": "Sylas, marchand, colporteur, et à l’occasion menteur. Tu achètes ou tu écoutes ?",
		"c": [{"t": "Voir la marchandise.", "go": "END", "do": ["shop"]}, {"t": "Une rumeur ?", "go": "rumor"}, {"t": "Au revoir.", "go": "END"}]},
	"rumor": {"who": "", "t": "{rumor}", "c": [{"t": "Intéressant.", "go": "END"}]},

	# ------------------------------------------------------------------ ROSA
	"rosa_0": {"who": "Rosa", "t": "Bienvenue au Sanglier Pendu ! Un lit, une soupe, des ragots : tout se paie, sauf le sourire.",
		"c": [
			{"t": "Me reposer (10 or).", "go": "rosa_rest", "if": "gold>=10", "do": ["rest"]},
			{"t": "Une rumeur ?", "go": "rumor"},
			{"t": "L’homme en noir, près du pont : tu le connais ?", "if": "!flag:rosa_corvin", "go": "rosa_corvin"},
			{"t": "Au revoir.", "go": "END"},
		]},
	"rosa_rest": {"who": "Rosa", "t": "Dors, je veille. (Tu te réveilles reposé, toutes tes blessures pansées.)", "c": [{"t": "Merci, Rosa.", "go": "END"}]},
	"rosa_corvin": {"who": "Rosa", "t": "Le Corbeau ? Arrivé il y a trois jours. Il paie en pièces anciennes, frappées au corbeau… celles du fort. Il pose des questions sur la crypte. Moi, je dis qu’il cherche quelque chose.",
		"do": ["flag:rosa_corvin", "journal:Rosa : le Corbeau paie avec des pièces de Fort-Corbeau et s’intéresse à la crypte."], "c": [{"t": "Merci.", "go": "END"}]},

	# ------------------------------------------------------------------ CORVIN
	"corvin_0": {"who": "Le Corbeau", "t": "Tiens, un héros. Valombre en commande un tous les dix ans, et les enterre aussi vite. Tu cherches le gamin du forgeron ?",
		"c": [
			{"t": "Qui es-tu ?", "go": "corvin_1"},
			{"t": "Ce visage… Corvin ?", "if": "hero:ilyan", "go": "corvin_ilyan"},
		]},
	"corvin_ilyan": {"who": "Corvin", "t": "Ilyan Ves. Dix ans, et toujours la même démarche de voleur. Tu te souviens de la crypte ? Tu as pris le Cœur et tu m’as laissé aux squelettes. J’ai survécu. Pas mon père.",
		"do": ["secret"], "c": [
			{"t": "J’étais jeune et lâche. Je suis là pour réparer.", "go": "corvin_1", "do": ["flag:corvin_ilyan_paix"]},
			{"t": "Le passé est le passé.", "go": "corvin_1"},
		]},
	"corvin_1": {"who": "Corvin", "t": "On m’appelle le Corbeau. Je chasse ce qui chasse les enfants. Les Cendreux campent au nord-ouest de Sombrebois. Je peux t’aider, si tu partages ce que tu trouves là-bas.",
		"c": [
			{"t": "Marché conclu.", "go": "corvin_deal", "do": ["ally:corvin"]},
			{"t": "Tu mens. Que cherches-tu vraiment ?", "if": "!flag:corvin_teste", "roll": {"stat": "ESP", "dc": 14, "bonus_if": "flag:rosa_corvin", "ok": "corvin_truth", "ko": "corvin_ko", "crit": "corvin_crit"}},
			{"t": "Je travaille seul.", "go": "corvin_no"},
		]},
	"corvin_deal": {"who": "Corvin", "t": "Sage décision. Prends ceci, ça porte chance… à ceux qui frappent les premiers. Je te rejoindrai quand le vrai combat viendra. Je suis meilleur dans l’ombre que sur les routes.",
		"do": ["item:+amulette_corbeau", "journal:J’ai fait alliance avec le Corbeau. Il me rejoindra pour le combat final."], "c": [{"t": "À bientôt.", "go": "END"}]},
	"corvin_truth": {"who": "Corvin", "t": "(Il perd son sourire.) Habile. Je cherche le Cœur de Lune. Mon père gardait la crypte ; il est mort la nuit du vol. Je veux voir Morvaine retourner au néant, rien de plus. Tu as ma parole de Corbeau.",
		"do": ["flag:corvin_sincere", "flag:corvin_teste", "journal:Corvin m’a dit la vérité : son père gardait la crypte. Il veut la mort de Morvaine."], "c": [
			{"t": "Alors faisons route ensemble.", "go": "corvin_deal", "do": ["ally:corvin"]},
			{"t": "Je préfère rester seul.", "go": "corvin_no"},
		]},
	"corvin_ko": {"who": "Corvin", "t": "(Il sourit sans répondre.) Tout le monde ment, l’ami. Moi, au moins, j’ai de belles manières.", "do": ["flag:corvin_teste"], "c": [
		{"t": "Marché conclu, alors.", "go": "corvin_deal", "do": ["ally:corvin"]},
		{"t": "Je travaille seul.", "go": "corvin_no"},
	]},
	"corvin_crit": {"who": "Corvin", "t": "(Ta main se crispe sur ton arme. Il recule d’un bond, une dague déjà levée.) Mauvaise idée. (Il disparaît dans la brume… et ta bourse avec lui.)",
		"do": ["gold_half", "flag:corvin_ennemi", "flag:corvin_teste", "hide:corvin"], "c": [{"t": "Maudit voleur !", "go": "END"}]},
	"corvin_no": {"who": "Corvin", "t": "Comme tu voudras. Les loups aussi chassent seuls… et meurent seuls.", "do": ["flag:corvin_refuse"], "c": [{"t": "…", "go": "END"}]},
	"corvin_wait": {"who": "Corvin", "t": "Le camp des Cendreux est au bout du sentier de l’ouest, après le camp du chasseur. Ne traîne pas.", "c": [{"t": "Au revoir.", "go": "END"}]},

	# ------------------------------------------------------------------ YSOLDE
	"ysolde_0": {"who": "Ysolde", "t": "Pas un pas de plus… Ah. Tu n’es pas un Cendreux. Une flèche dans la cuisse, et les loups corrompus qui tournent autour de mon feu depuis l’aube.",
		"c": [
			{"t": "Bois ça. (Donner une potion)", "if": "item:potion", "go": "ysolde_heal", "do": ["item:-potion"]},
			{"t": "Laisse-moi retirer cette flèche.", "roll": {"stat": "ESP", "dc": 12, "ok": "ysolde_heal", "ko": "ysolde_hurt", "crit": "ysolde_crit"}},
			{"t": "Où est le garçon ?", "go": "ysolde_where"},
		]},
	"ysolde_where": {"who": "Ysolde", "t": "Les Cendreux l’ont traîné vers leur camp, au nord-ouest, au bout du sentier. Aide-moi d’abord… ou laisse-moi crever ici, c’est toi qui vois.",
		"c": [
			{"t": "Bois ça. (Donner une potion)", "if": "item:potion", "go": "ysolde_heal", "do": ["item:-potion"]},
			{"t": "Laisse-moi retirer cette flèche.", "roll": {"stat": "ESP", "dc": 12, "ok": "ysolde_heal", "ko": "ysolde_hurt", "crit": "ysolde_crit"}},
			{"t": "Je n’ai pas le temps. (Partir)", "go": "END", "do": ["flag:ysolde_abandonnee", "stage:3"]},
		]},
	"ysolde_heal": {"who": "Ysolde", "t": "Ça brûle… et ça soigne. Je te dois la vie. Le garçon est au camp des Cendreux, au nord-ouest. Leur chef, Garrok, est une brute, mais il a peur des sorcières et des marques de l’Ombre. Quand tu affronteras le vrai mal, je serai là.",
		"do": ["flag:ysolde_soignee", "ally:ysolde", "stage:3", "xp:40", "ysolde_gift"], "c": [
			{"t": "Repose-toi.", "go": "END", "if": "!hero:kael"},
			{"t": "Repose-toi.", "go": "ysolde_kael", "if": "hero:kael"},
		]},
	"ysolde_kael": {"who": "Ysolde", "t": "Attends. Ce visage, cette cicatrice… Draven. Capitaine Draven. Tu commandais les torches, à Hautrive. Ma mère y est morte.",
		"do": ["secret"], "c": [
			{"t": "Oui. J’ai obéi, et je le regrette chaque jour.", "roll": {"stat": "CHA", "dc": 13, "ok": "ysolde_kael_ok", "ko": "ysolde_kael_ko", "crit": "ysolde_kael_crit"}},
			{"t": "Tu te trompes de personne.", "go": "ysolde_kael_lie"},
		]},
	"ysolde_kael_ok": {"who": "Ysolde", "t": "(Elle te fixe longtemps.) Tu as déserté le lendemain, je le sais. Je ne te pardonne pas. Pas encore. Mais je me battrai à tes côtés. Ce sera un début.",
		"do": ["flag:kael_pardon"], "c": [{"t": "Merci, Ysolde.", "go": "END"}]},
	"ysolde_kael_ko": {"who": "Ysolde", "t": "Les regrets ne rendent pas les morts. Va sauver ton gamin. Mais ne compte plus sur moi.",
		"do": ["unally:ysolde", "flag:ysolde_partie"], "c": [{"t": "…", "go": "END"}]},
	"ysolde_kael_crit": {"who": "Ysolde", "t": "(Ta voix se brise sur le nom de Hautrive. Elle se jette sur toi, une dague à la main, puis s’arrête, en larmes.) Va-t’en. Avant que je finisse ce geste.",
		"do": ["unally:ysolde", "flag:ysolde_partie", "damage:15"], "c": [{"t": "…", "go": "END"}]},
	"ysolde_kael_lie": {"who": "Ysolde", "t": "(Elle détourne les yeux.) Peut-être. La fièvre, sans doute. Va.", "do": ["flag:kael_ment"], "c": [{"t": "…", "go": "END"}]},
	"ysolde_hurt": {"who": "Ysolde", "t": "(Elle hurle. La flèche vient, mais la plaie saigne beaucoup.) Merci… je crois. Le garçon est au camp des Cendreux, au nord-ouest. Moi, je ne pourrai pas te suivre.",
		"do": ["flag:ysolde_blessee", "stage:3", "xp:20"], "c": [{"t": "Tiens bon.", "go": "END"}]},
	"ysolde_crit": {"who": "Ysolde", "t": "(La pointe se brise dans la plaie. Ysolde s’évanouit… et des hurlements répondent à son cri. Les loups corrompus sortent des fourrés !)",
		"do": ["flag:ysolde_perdue", "stage:3", "spawn:ambush_loups"], "c": [{"t": "Aux armes !", "go": "END"}]},
	"ysolde_rest": {"who": "Ysolde", "t": "Le camp des Cendreux est au nord-ouest. Fais attention à leurs archers.", "c": [{"t": "Au revoir.", "go": "END"}]},

	# ------------------------------------------------------------------ GARROK
	"garrok_0": {"who": "Garrok", "t": "Regardez-moi ça ! Un héros, tout seul, dans MON camp. Tu viens pour le mioche ? Le Roi Sans Visage paie bien pour les peurs d’enfant.",
		"c": [
			{"t": "Rends-moi le garçon, et tu vivras.", "roll": {"stat": "FOR", "dc": 15, "ok": "garrok_fear", "ko": "garrok_fight", "crit": "garrok_crit"}},
			{"t": "Quatre-vingts pièces d’or pour le garçon.", "if": "gold>=80", "go": "garrok_paid", "do": ["gold:-80"]},
			{"t": "Regarde mon bras, Garrok. Tu connais cette marque.", "if": "hero:dorn", "go": "garrok_dorn"},
			{"t": "Assez parlé.", "go": "garrok_fight"},
		]},
	"garrok_fear": {"who": "Garrok", "t": "(Garrok recule d’un pas… puis crache par terre.) Prends-le, et dégage de mon camp ! (Il jette une clé rouillée à tes pieds.)",
		"do": ["item:+cle_cage", "flag:garrok_cede", "pacify_camp"], "c": [{"t": "Sage décision.", "go": "END"}]},
	"garrok_paid": {"who": "Garrok", "t": "Hé hé. L’or d’un héros a le même goût que celui d’un roi. Tiens, la clé. Et ne reviens pas.",
		"do": ["item:+cle_cage", "flag:garrok_paye", "pacify_camp"], "c": [{"t": "…", "go": "END"}]},
	"garrok_dorn": {"who": "Garrok", "t": "Les veines noires… Tu es un Élu de l’Ombre ?! Pardon, seigneur, pardon ! Le mioche est à vous, la clé, tout ! (Ses hommes baissent les armes, terrifiés.)",
		"do": ["secret", "talent:sang_ombre", "item:+cle_cage", "flag:garrok_cede", "pacify_camp"], "c": [{"t": "Disparais.", "go": "END"}]},
	"garrok_fight": {"who": "Garrok", "t": "Moi, j’ai une meilleure idée : tu meurs, et je vends tes os au fort !", "do": ["fight:garrok"], "c": [{"t": "Viens !", "go": "END"}]},
	"garrok_crit": {"who": "Garrok", "t": "(Ta voix se brise. Les bandits éclatent de rire. Garrok frappe un gong : d’autres Cendreux accourent du sous-bois !)",
		"do": ["fight:garrok", "spawn:renforts"], "c": [{"t": "Tant pis !", "go": "END"}]},
	"garrok_yield": {"who": "Garrok", "t": "Assez ! Assez… je me rends ! Épargne-moi, et je te dirai comment entrer au fort sans réveiller tous ses morts.",
		"c": [
			{"t": "Parle, et disparais.", "go": "garrok_info", "do": ["flag:garrok_epargne"]},
			{"t": "Pour les enfants que tu as vendus : non.", "go": "garrok_dead", "do": ["kill:garrok", "flag:garrok_mort"]},
		]},
	"garrok_info": {"who": "Garrok", "t": "Le pont de corde, après le ravin. Mes gars occuperont les squelettes qui le gardent, je te le jure. Et dans la cour, trois braseros : le feu ouvre la crypte. Voilà la clé de la cage.",
		"do": ["item:+cle_cage", "leave:garrok", "journal:Garrok, épargné, a promis que ses hommes dégageraient le pont du ravin."], "c": [{"t": "Va.", "go": "END"}]},
	"garrok_dead": {"who": "", "t": "Garrok s’effondre. Sur son corps, une clé rouillée.", "do": ["item:+cle_cage"], "c": [{"t": "…", "go": "END"}]},

	# ------------------------------------------------------------------ CAGE / THEO
	"cage_0": {"who": "", "t": "Une cage de bois et de fer. À l’intérieur, un garçon roux aux genoux écorchés te regarde, les yeux immenses.",
		"c": [
			{"t": "Ouvrir avec la clé.", "if": "item:cle_cage", "go": "theo_0", "do": ["item:-cle_cage"]},
			{"t": "Crocheter la serrure.", "if": "!item:cle_cage", "roll": {"stat": "AGI", "dc": 13, "lock": true, "ok": "theo_0", "ko": "cage_ko", "crit": "cage_crit"}},
			{"t": "Plus tard.", "go": "END"},
		]},
	"cage_ko": {"who": "", "t": "La serrure résiste. Il te faudrait la clé de Garrok… ou plus de doigté.", "c": [{"t": "…", "go": "END"}]},
	"cage_crit": {"who": "", "t": "Ton crochet se brise dans la serrure ; une aiguille empoisonnée jaillit et te pique la main. La serrure est bloquée : seule la clé de Garrok l’ouvrira.",
		"do": ["damage:20", "flag:cage_bloquee"], "c": [{"t": "Aïe…", "go": "END"}]},
	"theo_0": {"who": "Théo", "t": "Tu… tu es venu pour moi ? Le gros dormait, alors j’ai pris ça dans son coffre. Ça brille quand j’ai peur. Garde-le, toi. Je connais les sentiers, je rentre au village en courant !",
		"do": ["item:+coeur_lune", "flag:theo_sauve", "stage:4", "xp:80", "free_theo", "journal:J’ai délivré Théo. Il m’a confié une pierre pâle qui bat comme un cœur : le Cœur de Lune ?"], "c": [{"t": "Cours, et ne t’arrête pas !", "go": "END"}]},
	"theo_village": {"who": "Théo", "t": "Papa dit que tu es un vrai héros ! Quand je serai grand, je forgerai des épées et je chasserai les fantômes avec toi.", "c": [{"t": "Reste près de la forge.", "go": "END"}]},

	# ------------------------------------------------------------------ LE PENDU / AUTEL
	"pendu_0": {"who": "Le Pendu", "t": "(Une silhouette translucide se balance à la branche du chêne mort.) Approche, vivant… J’ai de quoi te rendre fort. Si fort que la mort elle-même hésitera.",
		"c": [{"t": "Que proposes-tu ?", "go": "pendu_1"}, {"t": "Qui étais-tu ?", "go": "pendu_who"}, {"t": "Je m’en vais.", "go": "END"}]},
	"pendu_1": {"who": "Le Pendu", "t": "Mon anneau. Il fait de ton bras celui d’un géant… et boit un peu de ton souffle. Et sur l’autel, la Lame Affamée attend un maître. Elle a tant de soif.",
		"c": [{"t": "Je prends l’anneau.", "go": "pendu_ring", "if": "!flag:anneau_pris", "do": ["item:+anneau_pendu", "flag:anneau_pris"]}, {"t": "Qui étais-tu ?", "go": "pendu_who"}, {"t": "Non merci.", "go": "END"}]},
	"pendu_ring": {"who": "Le Pendu", "t": "Il te va bien. Il ne te quittera plus jamais… hé hé hé.", "c": [{"t": "…", "go": "END"}]},
	"pendu_who": {"who": "Le Pendu", "t": "Le bourreau de Morvaine. Il m’a pendu le jour où il a perdu son visage, pour que nul ne se souvienne de ses traits. Moi, je m’en souviens… Il avait des yeux clairs et une chevalière au corbeau.",
		"do": ["flag:indice_aric", "journal:Le Pendu se souvient : Morvaine avait des yeux clairs et une chevalière au corbeau."], "c": [{"t": "…", "go": "pendu_1"}]},
	"autel_0": {"who": "", "t": "Sur l’autel de pierre noire, une lame aux reflets de sang palpite comme une chose vivante. Des chaînes rouillées la retiennent.",
		"c": [
			{"t": "Arracher la lame.", "roll": {"stat": "FOR", "dc": 12, "ok": "autel_ok", "ko": "autel_ko", "crit": "autel_crit"}},
			{"t": "La laisser.", "go": "END"},
		]},
	"autel_ok": {"who": "", "t": "Les chaînes cèdent. La Lame Affamée se love dans ta main comme si elle t’attendait. Tu sens une faim qui n’est pas la tienne.",
		"do": ["weapon:+lame_affamee", "flag:lame_prise", "hide:autel_lame"], "c": [{"t": "…", "go": "END"}]},
	"autel_ko": {"who": "", "t": "Les chaînes résistent… et mordent ta chair comme des serpents.", "do": ["damage:12"], "c": [{"t": "…", "go": "END"}]},
	"autel_crit": {"who": "", "t": "Les chaînes se brisent d’un coup, libérant la lame… et trois spectres enchaînés à elle depuis un siècle !",
		"do": ["weapon:+lame_affamee", "flag:lame_prise", "hide:autel_lame", "spawn:spectres"], "c": [{"t": "Aux armes !", "go": "END"}]},

	# ------------------------------------------------------------------ SANCTUAIRE
	"sanctuaire_0": {"who": "", "t": "Un cercle de pierres levées baigné d’une lumière pâle. Au centre, une pierre de lune pulse doucement. L’air sent la pluie et le silence.",
		"c": [{"t": "Prier.", "go": "sanctuaire_1", "if": "!flag:sanctuaire"}, {"t": "Se recueillir un instant.", "go": "END", "if": "flag:sanctuaire", "do": ["heal"]}, {"t": "Partir.", "go": "END"}]},
	"sanctuaire_1": {"who": "", "t": "La lumière t’enveloppe. Pendant un instant, tu vois toute la vallée d’en haut, comme un oiseau de nuit. Une larme de pierre se détache et tombe dans ta main.",
		"do": ["flag:sanctuaire", "reveal_map", "heal", "item:+larme_lune", "xp:40"], "c": [{"t": "…", "go": "END"}]},

	# ------------------------------------------------------------------ FORT / MORVAINE
	"fort_aric": {"who": "", "t": "Au-dessus de la porte, un écusson au corbeau, rongé par les siècles. Ta chevalière chauffe à ton doigt. Les pierres murmurent ton nom… ton vrai nom. Tu es un Corbeau. Le dernier.",
		"do": ["secret", "talent:sang_corbeau"], "c": [{"t": "…", "go": "END"}]},
	"crypte_locked": {"who": "", "t": "Une porte de pierre gravée de trois flammes éteintes. Elle ne bouge pas d’un pouce.", "c": [{"t": "…", "go": "END"}]},
	"morvaine_0": {"who": "Morvaine", "t": "Enfin. Le Cœur de Lune revient à moi, porté par un héros. Comme c’est poétique. Approche, {hero}. Donne-moi ta peur. Elle a si bon goût.",
		"c": [
			{"t": "Je suis venu te sceller.", "go": "morvaine_fight"},
			{"t": "Sous ce masque, tu as mes yeux.", "if": "hero:aric", "go": "morvaine_aric"},
			{"t": "Ta lame a soif de toi, Morvaine.", "if": "weapon:cursed", "go": "morvaine_lame"},
			{"t": "C’est toi qui as peur. Peur d’être oublié.", "roll": {"stat": "CHA", "dc": 15, "ok": "morvaine_weak", "ko": "morvaine_fight", "crit": "morvaine_rage"}},
		]},
	"morvaine_aric": {"who": "Morvaine", "t": "Le sang des Corbeau… Mon sang. Rejoins-moi, enfant. Ensemble, nous régnerons sur Valombre pour l’éternité.",
		"c": [{"t": "Jamais.", "go": "morvaine_fight", "do": ["flag:aric_refuse"]}]},
	"morvaine_lame": {"who": "Morvaine", "t": "Ma vieille amie… Elle te trahira comme elle m’a trahi, enfant. Elle trahit toujours.", "c": [{"t": "On verra.", "go": "morvaine_fight"}]},
	"morvaine_weak": {"who": "Morvaine", "t": "(Le Roi Sans Visage vacille. Pour un instant, des traits humains tremblent sous le masque.) Tais-toi… TAIS-TOI !",
		"do": ["flag:morvaine_affaibli"], "c": [{"t": "En garde !", "go": "morvaine_fight"}]},
	"morvaine_rage": {"who": "Morvaine", "t": "(Ta voix tremble. Morvaine éclate d’un rire immense qui fait trembler les pierres.) Ta peur ! Délicieuse ! (Il grandit, nimbé de flammes violettes.)",
		"do": ["flag:morvaine_enrage"], "c": [{"t": "…", "go": "morvaine_fight"}]},
	"morvaine_fight": {"who": "Morvaine", "t": "Alors meurs, et deviens une peur de plus.", "do": ["boss_fight"], "c": [{"t": "Pour Valombre !", "go": "END"}]},
	"morvaine_end": {"who": "Morvaine", "t": "Mon visage… je me souviens… de mon visage… (Le Roi Sans Visage s’effondre en cendres. Le Cœur de Lune bat dans ta main, de plus en plus fort.)",
		"do": ["after_boss"], "c": [{"t": "…", "go": "END"}]},
	"corvin_betray": {"who": "Corvin", "t": "(Corvin surgit de l’ombre, une dague à la main.) Merci pour le travail, héros. Maintenant, la relique. Elle vaut une fortune à Port-Sel, et je suis las de chasser des fantômes.",
		"c": [
			{"t": "Prends-la, et disparais.", "go": "END", "do": ["item:-coeur_lune", "flag:relique_corvin", "unally:corvin", "ending"]},
			{"t": "Viens la chercher.", "roll": {"stat": "AGI", "dc": 14, "ok": "corvin_flee", "ko": "corvin_steal", "crit": "corvin_stab"}},
		]},
	"corvin_flee": {"who": "", "t": "Tu esquives sa dague et le désarmes d’un geste. Corvin recule, blessé, et s’évanouit dans la nuit en jurant.",
		"do": ["flag:corvin_chasse", "unally:corvin"], "c": [{"t": "…", "go": "relic_choice"}]},
	"corvin_steal": {"who": "", "t": "Il est plus rapide. Une feinte, une main leste, et le Cœur de Lune disparaît avec lui dans la nuit.",
		"do": ["item:-coeur_lune", "flag:relique_corvin", "unally:corvin", "ending"], "c": [{"t": "…", "go": "END"}]},
	"corvin_stab": {"who": "", "t": "Sa dague trouve une faille dans ta garde. Tu tombes à genoux pendant qu’il s’enfuit avec le Cœur de Lune.",
		"do": ["damage_pct:50", "item:-coeur_lune", "flag:relique_corvin", "unally:corvin", "ending"], "c": [{"t": "…", "go": "END"}]},
	"relic_choice": {"who": "", "t": "Le Cœur de Lune bat comme un second cœur. Les âmes des enfants volés tournoient autour de toi comme des lucioles. Que fais-tu ?",
		"c": [
			{"t": "Le poser sur l’autel de la crypte et sceller Morvaine.", "go": "END", "do": ["flag:fin_scelle", "ending"]},
			{"t": "Le briser pour libérer les âmes.", "go": "END", "do": ["flag:fin_brise", "ending"]},
			{"t": "Le garder pour moi.", "go": "END", "do": ["flag:fin_garde", "ending"]},
			{"t": "Sceller Morvaine, et reprendre Fort-Corbeau au nom des Corbeau.", "if": "hero:aric", "go": "END", "do": ["flag:fin_scelle", "flag:fin_seigneur", "ending"]},
		]},

	# ------------------------------------------------------------------ LA VEUVE (MORT)
	"veuve_0": {"who": "La Veuve des Cendres", "t": "Te voilà, petit héros. Tes yeux se ferment, ton sang refroidit. Je pourrais te rendre ton souffle… contre une part de toi, pour toujours.",
		"c": [
			{"t": "Accepte. Je n’ai pas fini.", "if": "!flag:pacte", "go": "veuve_pacte", "do": ["pact"]},
			{"t": "Non. Laisse-moi partir.", "go": "veuve_fin", "do": ["permadeath"]},
		]},
	"veuve_1": {"who": "La Veuve des Cendres", "t": "Encore toi. Notre pacte est déjà scellé, et une âme ne se vend qu’une fois. Cette fois, tu viens avec moi.",
		"c": [{"t": "…", "go": "veuve_fin", "do": ["permadeath"]}]},
	"veuve_pacte": {"who": "La Veuve des Cendres", "t": "Marché conclu. Tu te réveilleras au sanctuaire du village, plus faible, à jamais marqué. Et un jour, je viendrai réclamer le reste.",
		"c": [{"t": "…", "go": "END", "do": ["revive"]}]},
	"veuve_fin": {"who": "La Veuve des Cendres", "t": "Dors, {hero}. Valombre se souviendra de toi. Peut-être qu’un autre reprendra ton serment…",
		"c": [{"t": "…", "go": "END", "do": ["after_permadeath"]}]},

	# ------------------------------------------------------------------ TOMBES
	"tombe": {"who": "", "t": "{grave}", "c": [{"t": "Se recueillir.", "go": "END"}]},
	"heritage": {"who": "", "t": "{heritage}", "c": [{"t": "Prendre l’arme.", "go": "END", "do": ["take_heritage"]}, {"t": "La laisser.", "go": "END"}]},
}

## Rumeurs (Sylas, Rosa). Certaines sont vraies, d’autres non.
const RUMORS = [
	"On dit qu’un chêne mort, au fond de Sombrebois, porte encore la corde du bourreau de Morvaine. Et que son fantôme fait des cadeaux… empoisonnés.",
	"Le sanctuaire de la Lune, sur la colline de l’ouest, montre la vallée entière à ceux qui y prient. C’est ma grand-mère qui le disait.",
	"Les Cendreux ont peur des sorcières et des hommes marqués par l’Ombre. Garrok, leur chef, plus que tous.",
	"Il paraît que les braseros de Fort-Corbeau s’allument tout seuls quand passe un descendant des Corbeau. Bon, moi j’y crois pas.",
	"Le Corbeau, près du pont, paie avec des pièces vieilles de cent ans. Un fantôme, je te dis.",
	"Les loups aux yeux violets fuient la lumière. Une torche vaut une épée, la nuit.",
	"Un coffre est caché derrière la colline du fort, au sud de ses ruines. Personne n’a jamais réussi à le crocheter.",
	"La Veuve des Cendres visite les héros mourants. Elle offre une seconde chance… mais elle revient toujours chercher son dû.",
]
