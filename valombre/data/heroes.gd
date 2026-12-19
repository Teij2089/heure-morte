## Héros jouables. Pour en ajouter un : une entrée ici + son id dans ORDER.
## "look" décrit le visage/corps ; la tenue vient de la classe (data/classes.gd).
extends RefCounted

const ORDER = ["kael", "aric", "dorn", "ilyan"]

const DATA = {
	"kael": {
		"name": "Kael Draven", "title": "Le Capitaine déchu",
		"desc": "Ancien capitaine de la garde royale. Regard dur, cicatrice à la joue, il parle peu et frappe juste.",
		"bonus": {"FOR": 1, "CHA": 1},
		"look": {"skin": Color(0.86, 0.68, 0.55), "hair": Color(0.12, 0.10, 0.09), "hair_style": "court",
			"beard": "courte", "eyes": Color(0.35, 0.25, 0.15), "scar": true, "scale": 1.02, "build": 1.05},
		"secret_title": "Le Feu de Hautrive",
		"secret": "Il y a huit ans, Kael a obéi à l’ordre d’incendier le village rebelle de Hautrive. Il a déserté le lendemain. Personne à Valombre ne le sait.",
		"talent": "rage_serment",
	},
	"aric": {
		"name": "Aric Solen", "title": "Le Sans-Nom",
		"desc": "Jeune homme blond élevé à l’orphelinat de Port-Sel. Il porte une chevalière au corbeau dont il ignore l’origine.",
		"bonus": {"CHA": 2},
		"look": {"skin": Color(0.93, 0.78, 0.66), "hair": Color(0.85, 0.68, 0.35), "hair_style": "meches",
			"beard": "none", "eyes": Color(0.25, 0.5, 0.8), "scale": 1.0, "build": 0.95},
		"secret_title": "Le Sang des Corbeau",
		"secret": "Aric est le dernier descendant de la lignée de Fort-Corbeau. Morvaine, le Roi Sans Visage, est son ancêtre.",
		"talent": "sang_corbeau",
	},
	"dorn": {
		"name": "Dorn Ashka", "title": "Le Marqué",
		"desc": "Colosse des steppes à la barbe rousse tressée. Des veines sombres courent sous la peau de son bras gauche.",
		"bonus": {"FOR": 2},
		"look": {"skin": Color(0.72, 0.52, 0.38), "hair": Color(0.62, 0.25, 0.10), "hair_style": "rase",
			"beard": "tressee", "eyes": Color(0.3, 0.45, 0.3), "scale": 1.08, "build": 1.2},
		"secret_title": "La Marque de l’Ombre",
		"secret": "Enfant, Dorn a survécu à une attaque de créatures de l’Ombre. Le mal est resté en lui, endormi. Il le sent s’éveiller près de Valombre.",
		"talent": "sang_ombre",
	},
	"ilyan": {
		"name": "Ilyan Ves", "title": "La Main Leste",
		"desc": "Voyageur au sourire facile, longs cheveux noirs noués. Il ouvre les serrures aussi vite que les cœurs.",
		"bonus": {"AGI": 2},
		"look": {"skin": Color(0.45, 0.30, 0.22), "hair": Color(0.05, 0.04, 0.05), "hair_style": "queue",
			"beard": "bouc", "eyes": Color(0.45, 0.3, 0.12), "scale": 0.98, "build": 0.9},
		"secret_title": "Le Voleur du Cœur",
		"secret": "Il y a dix ans, Ilyan a volé le Cœur de Lune dans la crypte de Fort-Corbeau. C’est ce vol qui a réveillé Morvaine.",
		"talent": "mains_ombre",
	},
}
