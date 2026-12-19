## Objets (consommables, bijoux, objets de quête). kind: "use" | "trinket" | "quest"
extends RefCounted

const DATA = {
	"potion": {"name": "Potion de soin", "kind": "use", "heal": 0.4, "price": 25, "desc": "Rend 40 % de la vie.", "color": Color(0.9, 0.2, 0.25)},
	"grande_potion": {"name": "Grande potion", "kind": "use", "heal": 1.0, "price": 60, "desc": "Rend toute la vie.", "color": Color(1.0, 0.35, 0.5)},
	"talisman_chene": {"name": "Talisman de chêne", "kind": "trinket", "price": 90, "hp_mult": 1.15, "desc": "+15 % de vie maximale.", "color": Color(0.5, 0.7, 0.3)},
	"amulette_corbeau": {"name": "Amulette du Corbeau", "kind": "trinket", "price": 0, "crit": 0.15, "desc": "+15 % de coups critiques. Un cadeau de Corvin.", "color": Color(0.3, 0.3, 0.45)},
	"larme_lune": {"name": "Larme de Lune", "kind": "trinket", "price": 0, "regen": 0.01, "desc": "Régénère 1 % de vie par seconde.", "color": Color(0.7, 0.85, 1.0)},
	"anneau_pendu": {"name": "Anneau du Pendu", "kind": "trinket", "price": 0, "cursed": true, "dmg_mult": 1.5, "hp_mult": 0.7,
		"desc": "Maudit. +50 % de dégâts, −30 % de vie maximale. Ne peut plus être retiré.", "color": Color(0.55, 0.1, 0.3)},
	"coeur_lune": {"name": "Cœur de Lune", "kind": "quest", "price": 0, "desc": "Une pierre pâle qui bat comme un cœur. Elle scella jadis Morvaine.", "color": Color(0.8, 0.9, 1.0)},
	"cle_cage": {"name": "Clé rouillée", "kind": "quest", "price": 0, "desc": "La clé de la cage du camp des Cendreux.", "color": Color(0.6, 0.45, 0.2)},
}

## Stock de Sylas (armes : celles de weapons.gd avec un prix > 0)
const SHOP = ["potion", "grande_potion", "talisman_chene"]
