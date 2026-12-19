## Quête principale : étapes (stage). Ajouter une quête : une nouvelle liste dans QUESTS.
## "target" = lieu de data/world_layout.gd PLACES montré sur la carte ; "time" = ambiance (jour/soir/nuit).
extends RefCounted

const MAIN = "serment"

const QUESTS = {
	"serment": {
		"name": "Le Dernier Serment",
		"stages": [
			{"obj": "Parler à l’ancien Aldric, sur la place de Valombre.", "target": "aldric", "time": "jour"},
			{"obj": "Retrouver Théo : passer le pont au nord, puis suivre le sentier de Sombrebois vers l’ouest.", "target": "camp_chasseur", "time": "jour"},
			{"obj": "Explorer Sombrebois et trouver la piste de Théo.", "target": "camp_chasseur", "time": "jour"},
			{"obj": "Délivrer Théo au camp des Cendreux, au nord-ouest.", "target": "camp_cendreux", "time": "soir"},
			{"obj": "Rentrer à Valombre et parler à Aldric.", "target": "aldric", "time": "soir"},
			{"obj": "Gravir la colline jusqu’à Fort-Corbeau, à l’est du carrefour (pont de corde).", "target": "porte_fort", "time": "nuit"},
			{"obj": "Rallumer les trois braseros de Fort-Corbeau.", "target": "fort", "time": "nuit"},
			{"obj": "Affronter Morvaine devant la crypte.", "target": "crypte", "time": "nuit"},
			{"obj": "Décider du sort du Cœur de Lune.", "target": "crypte", "time": "nuit"},
			{"obj": "L’histoire est terminée.", "target": "", "time": "aube"},
		],
	},
}
