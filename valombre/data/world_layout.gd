## Disposition du monde : positions des lieux, chemins, coffres, ennemis.
## Ajouter une zone : un lieu dans PLACES, éventuellement un chemin dans PATHS, des ennemis dans SPAWNS.
extends RefCounted

const SIZE = 256.0          # le monde va de -128 à +128 en x et z
const WATER_Y = -0.6

const PLACES = {
	"spawn": Vector3(0, 0, 62), "village": Vector3(0, 0, 32), "puits": Vector3(0, 0, 30),
	"aldric": Vector3(3.2, 0, 27.0), "forge": Vector3(-15, 0, 22), "bran": Vector3(-10.5, 0, 25.5),
	"auberge": Vector3(16, 0, 20), "rosa": Vector3(11.5, 0, 24.5), "etal": Vector3(8, 0, 39), "sylas": Vector3(10.2, 0, 39.2),
	"chapelle": Vector3(-25, 0, 47), "cimetiere": Vector3(-20, 0, 54), "theo_village": Vector3(-8.5, 0, 27.0),
	"pont": Vector3(0, 0, -25), "corvin": Vector3(4.5, 0, -37.5), "carrefour": Vector3(0, 0, -44),
	"camp_chasseur": Vector3(-52, 0, -62), "ysolde": Vector3(-50.5, 0, -60.5),
	"camp_cendreux": Vector3(-80, 0, -88), "garrok": Vector3(-78, 0, -85), "cage": Vector3(-87, 0, -93),
	"bosquet": Vector3(-96, 0, -44), "chene_pendu": Vector3(-99, 0, -41), "autel": Vector3(-92, 0, -49),
	"sanctuaire": Vector3(-78, 0, 54), "lac": Vector3(58, 0, 42), "ponton": Vector3(42, 0, 40),
	"ravin_a": Vector3(36, 0, -60), "ravin_b": Vector3(46, 0, -50),
	"fort": Vector3(66, 0, -78), "porte_fort": Vector3(55.9, 0, -61.9), "tour": Vector3(68, 0, -92), "crypte": Vector3(68, 0, -87.5),
	"brasero_1": Vector3(58, 0, -80), "brasero_2": Vector3(75, 0, -80), "brasero_3": Vector3(66, 0, -70),
}

const PATHS = [
	[Vector2(0, 66), Vector2(0, 44), Vector2(0, 30), Vector2(0, 8), Vector2(0, -15), Vector2(0, -35), Vector2(0, -44)],
	[Vector2(0, -44), Vector2(-20, -50), Vector2(-38, -56), Vector2(-52, -62), Vector2(-64, -72), Vector2(-74, -82), Vector2(-80, -88)],
	[Vector2(-52, -62), Vector2(-70, -54), Vector2(-86, -48), Vector2(-96, -44)],
	[Vector2(0, -44), Vector2(18, -50), Vector2(30, -62), Vector2(36, -60)],
	[Vector2(46, -50), Vector2(52, -56), Vector2(55.9, -61.9), Vector2(62, -72), Vector2(66, -78)],
	[Vector2(0, 32), Vector2(-24, 38), Vector2(-48, 46), Vector2(-66, 52), Vector2(-78, 54)],
	[Vector2(0, 34), Vector2(22, 38), Vector2(40, 40)],
	[Vector2(0, 30), Vector2(-14, 24)], [Vector2(0, 30), Vector2(14, 22)],
]

## Coffres : contenu = liste d’actions (voir story.gd, _do_action)
const CHESTS = {
	"c_lisiere": {"pos": Vector3(-30, 0, -38), "loot": ["item:+potion", "gold:+15"]},
	"c_chasseur": {"pos": Vector3(-56, 0, -65), "loot": ["gold:+20", "item:+potion"]},
	"c_cendreux": {"pos": Vector3(-74, 0, -95), "loot": ["weapon_rare", "gold:+35"]},
	"c_bosquet": {"pos": Vector3(-104, 0, -56), "loot": ["item:+grande_potion", "gold:+25"], "lock": 13},
	"c_lac": {"pos": Vector3(44, 0, 50), "loot": ["gold:+30", "item:+potion"]},
	"c_ouest": {"pos": Vector3(-42, 0, 18), "loot": ["item:+potion", "gold:+10"]},
	"c_colline": {"pos": Vector3(18, 0, -84), "loot": ["gold:+60", "item:+grande_potion"], "lock": 14},
	"c_fort": {"pos": Vector3(80, 0, -76), "loot": ["item:+grande_potion", "gold:+40"], "lock": 12},
}

## Ennemis : id unique, type (data/enemies.gd), position, condition d’apparition
const SPAWNS = [
	{"id": "l1", "type": "loup", "pos": Vector3(-22, 0, -54), "if": "stage>=1"},
	{"id": "l2", "type": "loup", "pos": Vector3(-26, 0, -57), "if": "stage>=1"},
	{"id": "l3", "type": "loup", "pos": Vector3(-38, 0, -76), "if": "stage>=1"},
	{"id": "l4", "type": "loup", "pos": Vector3(-42, 0, -72), "if": "stage>=1"},
	{"id": "l5", "type": "loup", "pos": Vector3(-35, 0, -80), "if": "stage>=1"},
	{"id": "l6", "type": "loup", "pos": Vector3(-84, 0, -52), "if": "stage>=1"},
	{"id": "l7", "type": "loup", "pos": Vector3(-88, 0, -58), "if": "stage>=1"},
	{"id": "b1", "type": "bandit", "pos": Vector3(-64, 0, -75), "if": "stage>=1"},
	{"id": "b2", "type": "bandit_archer", "pos": Vector3(-67, 0, -70), "if": "stage>=1"},
	{"id": "b3", "type": "bandit", "pos": Vector3(-73, 0, -91), "if": "stage>=1"},
	{"id": "b4", "type": "bandit", "pos": Vector3(-85, 0, -82), "if": "stage>=1"},
	{"id": "b5", "type": "bandit_archer", "pos": Vector3(-89, 0, -87), "if": "stage>=1"},
	{"id": "garrok", "type": "garrok", "pos": Vector3(-78, 0, -86), "if": "stage>=1", "passive": true},
	{"id": "l8", "type": "loup", "pos": Vector3(22, 0, -54), "if": "stage>=1"},
	{"id": "l9", "type": "loup", "pos": Vector3(26, 0, -57), "if": "stage>=1"},
	{"id": "s1", "type": "squelette", "pos": Vector3(48, 0, -53), "if": "stage>=5 & !flag:garrok_epargne"},
	{"id": "s2", "type": "squelette", "pos": Vector3(51, 0, -57), "if": "stage>=5 & !flag:garrok_epargne"},
	{"id": "s3", "type": "squelette_archer", "pos": Vector3(54, 0, -52), "if": "stage>=5"},
	{"id": "s4", "type": "squelette", "pos": Vector3(60, 0, -76), "if": "stage>=5"},
	{"id": "s5", "type": "squelette", "pos": Vector3(70, 0, -76), "if": "stage>=5"},
	{"id": "s6", "type": "squelette_archer", "pos": Vector3(74, 0, -86), "if": "stage>=5"},
	{"id": "s7", "type": "squelette", "pos": Vector3(64, 0, -86), "if": "stage>=5"},
]

## Zones nommées (affichées en entrant) : centre, rayon
const ZONES = [
	{"name": "Valombre", "pos": Vector2(0, 32), "r": 38.0, "amb": "village"},
	{"name": "Le pont de pierre", "pos": Vector2(0, -25), "r": 12.0, "amb": "village"},
	{"name": "Sombrebois", "pos": Vector2(-50, -65), "r": 48.0, "amb": "forest"},
	{"name": "Le Bosquet du Pendu", "pos": Vector2(-96, -46), "r": 16.0, "amb": "forest"},
	{"name": "Camp des Cendreux", "pos": Vector2(-80, -88), "r": 16.0, "amb": "forest"},
	{"name": "Sanctuaire de la Lune", "pos": Vector2(-78, 54), "r": 14.0, "amb": "forest"},
	{"name": "Lac des Saules", "pos": Vector2(58, 42), "r": 24.0, "amb": "village"},
	{"name": "Le ravin du Corbeau", "pos": Vector2(41, -55), "r": 12.0, "amb": "forest"},
	{"name": "Fort-Corbeau", "pos": Vector2(66, -78), "r": 22.0, "amb": "keep"},
]
