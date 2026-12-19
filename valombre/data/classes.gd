## Classes. Pour ajouter une classe : une entrée ici + son id dans ORDER,
## une compétence gérée dans scripts/actors/player.gd (_skill_*), et ses talents dans talents.gd.
extends RefCounted

const ORDER = ["guerrier", "mage", "archer", "voleur", "paladin"]

const DATA = {
	"guerrier": {
		"name": "Guerrier", "desc": "Robuste, polyvalent. Épées et haches, combos amples.",
		"stats": {"FOR": 3, "AGI": 1, "ESP": 0, "CHA": 1}, "hp": 140, "speed": 5.3,
		"weapons": ["sword", "axe"], "start_weapon": "epee_soldat",
		"skill": {"id": "tourbillon", "name": "Tourbillon", "cd": 7.0, "desc": "Tournoie et frappe tout autour de toi."},
		"armor": "plates", "cape": true,
		"outfit": {"primary": Color(0.55, 0.12, 0.12), "secondary": Color(0.25, 0.2, 0.18), "metal": Color(0.62, 0.62, 0.66), "leather": Color(0.33, 0.21, 0.12)},
		"talents": ["peau_fer", "second_souffle", "execution"],
	},
	"mage": {
		"name": "Mage", "desc": "Fragile mais redoutable à distance. Bâton, éclairs arcaniques.",
		"stats": {"FOR": 0, "AGI": 1, "ESP": 3, "CHA": 1}, "hp": 95, "speed": 5.0,
		"weapons": ["staff"], "start_weapon": "baton_frene",
		"skill": {"id": "boule_feu", "name": "Boule de feu", "cd": 6.0, "desc": "Projette une sphère qui explose en zone."},
		"armor": "robe", "hood": true,
		"outfit": {"primary": Color(0.16, 0.2, 0.45), "secondary": Color(0.75, 0.6, 0.3), "metal": Color(0.85, 0.7, 0.35), "leather": Color(0.25, 0.17, 0.12)},
		"talents": ["flux_arcanique", "brulure", "bouclier_mana"],
	},
	"archer": {
		"name": "Archer", "desc": "Agile, frappe de loin. Arc, tirs rapides et précis.",
		"stats": {"FOR": 1, "AGI": 3, "ESP": 1, "CHA": 0}, "hp": 105, "speed": 5.6,
		"weapons": ["bow"], "start_weapon": "arc_court",
		"skill": {"id": "volee", "name": "Volée", "cd": 6.0, "desc": "Tire cinq flèches en éventail."},
		"armor": "cuir", "hood": true, "quiver": true,
		"outfit": {"primary": Color(0.22, 0.36, 0.2), "secondary": Color(0.45, 0.33, 0.2), "metal": Color(0.55, 0.55, 0.58), "leather": Color(0.36, 0.24, 0.14)},
		"talents": ["oeil_faucon", "fleches_percantes", "pas_leger"],
	},
	"voleur": {
		"name": "Voleur", "desc": "Rapide et mortel de dos. Dagues jumelles, esquives.",
		"stats": {"FOR": 1, "AGI": 3, "ESP": 0, "CHA": 2}, "hp": 100, "speed": 5.8,
		"weapons": ["daggers"], "start_weapon": "dagues_usees",
		"skill": {"id": "pas_ombre", "name": "Pas de l’ombre", "cd": 5.0, "desc": "Fonce à travers les ennemis ; ton coup suivant est critique."},
		"armor": "cuir", "hood": true, "mask": true,
		"outfit": {"primary": Color(0.14, 0.14, 0.17), "secondary": Color(0.42, 0.1, 0.16), "metal": Color(0.6, 0.6, 0.65), "leather": Color(0.2, 0.15, 0.12)},
		"talents": ["coup_bas", "evasion", "lames_poison"],
	},
	"paladin": {
		"name": "Paladin", "desc": "Rempart sacré. Marteau ou masse et bouclier, soins.",
		"stats": {"FOR": 2, "AGI": 0, "ESP": 2, "CHA": 1}, "hp": 150, "speed": 5.0,
		"weapons": ["hammer", "mace"], "start_weapon": "marteau_fer",
		"skill": {"id": "jugement", "name": "Jugement", "cd": 10.0, "desc": "Soigne 30 % de ta vie et étourdit autour de toi."},
		"armor": "plates", "shield": true, "tabard": true,
		"outfit": {"primary": Color(0.9, 0.88, 0.8), "secondary": Color(0.75, 0.6, 0.25), "metal": Color(0.78, 0.76, 0.7), "leather": Color(0.4, 0.28, 0.16)},
		"talents": ["aura_foi", "bouclier_sacre", "chatiment"],
	},
}
