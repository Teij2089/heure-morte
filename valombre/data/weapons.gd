## Armes. TYPES = style de combat (combo, portée, animations) ; DATA = armes trouvables.
## Ajouter une arme : une entrée dans DATA avec un "type" existant. Ajouter un style : une entrée dans TYPES
## + son modèle dans scripts/gfx/weapon_model.gd.
extends RefCounted

const TYPES = {
	"sword": {"label": "Épée", "combo": ["slash1", "slash2", "overhead"], "dur": [0.42, 0.42, 0.62], "hit": [0.5, 0.5, 0.55],
		"mult": [1.0, 1.0, 1.6], "range": 2.4, "arc": 120.0, "sfx": "swing", "knock": 1.2},
	"axe": {"label": "Hache", "combo": ["overhead", "slash1"], "dur": [0.62, 0.5], "hit": [0.55, 0.5],
		"mult": [1.55, 1.15], "range": 2.4, "arc": 110.0, "sfx": "swing_heavy", "knock": 2.4},
	"hammer": {"label": "Marteau", "combo": ["heavy", "slash1"], "dur": [0.78, 0.55], "hit": [0.58, 0.5],
		"mult": [1.8, 1.1], "range": 2.6, "arc": 150.0, "sfx": "swing_heavy", "knock": 3.0, "shock": 3.2},
	"mace": {"label": "Masse", "combo": ["slash1", "slash2", "overhead"], "dur": [0.46, 0.46, 0.62], "hit": [0.5, 0.5, 0.55],
		"mult": [1.05, 1.05, 1.5], "range": 2.3, "arc": 120.0, "sfx": "swing", "knock": 1.8},
	"daggers": {"label": "Dagues", "combo": ["stab_r", "stab_l", "stab_r", "spin_quick"], "dur": [0.24, 0.24, 0.24, 0.42],
		"hit": [0.45, 0.45, 0.45, 0.5], "mult": [0.75, 0.75, 0.75, 1.35], "range": 2.0, "arc": 100.0, "sfx": "swing", "knock": 0.6, "backstab": 2.0},
	"bow": {"label": "Arc", "combo": ["bow"], "dur": [0.55], "hit": [0.72], "mult": [1.0], "range": 24.0, "arc": 60.0,
		"sfx": "arrow", "projectile": "arrow", "proj_speed": 34.0},
	"staff": {"label": "Bâton", "combo": ["cast", "cast", "nova"], "dur": [0.5, 0.5, 0.8], "hit": [0.45, 0.45, 0.6],
		"mult": [1.0, 1.0, 1.7], "range": 20.0, "arc": 60.0, "sfx": "magic", "projectile": "bolt", "proj_speed": 20.0, "nova": 4.0},
}

## dmg = dégâts de base ; color = couleur de lame/gemme ; price = prix chez Sylas (0 = non vendu)
const DATA = {
	"epee_soldat": {"name": "Épée de soldat", "type": "sword", "dmg": 12, "price": 0, "rarity": 0, "color": Color(0.75, 0.75, 0.8)},
	"epee_acier": {"name": "Épée d’acier trempé", "type": "sword", "dmg": 18, "price": 120, "rarity": 1, "color": Color(0.85, 0.88, 0.95)},
	"lame_bran": {"name": "Lame de Bran", "type": "sword", "dmg": 27, "price": 0, "rarity": 2, "color": Color(1.0, 0.75, 0.4), "glow": Color(1.0, 0.55, 0.2)},
	"hache_bucheron": {"name": "Hache de bûcheron", "type": "axe", "dmg": 15, "price": 60, "rarity": 0, "color": Color(0.7, 0.7, 0.72)},
	"hache_guerre": {"name": "Hache de guerre", "type": "axe", "dmg": 22, "price": 140, "rarity": 1, "color": Color(0.8, 0.8, 0.85)},
	"hache_bran": {"name": "Fendoir de Bran", "type": "axe", "dmg": 30, "price": 0, "rarity": 2, "color": Color(1.0, 0.75, 0.4), "glow": Color(1.0, 0.55, 0.2)},
	"marteau_fer": {"name": "Marteau de fer", "type": "hammer", "dmg": 16, "price": 0, "rarity": 0, "color": Color(0.6, 0.6, 0.63)},
	"marteau_aube": {"name": "Marteau de l’Aube", "type": "hammer", "dmg": 31, "price": 0, "rarity": 2, "color": Color(1.0, 0.9, 0.6), "glow": Color(1.0, 0.85, 0.4)},
	"masse_benie": {"name": "Masse bénie", "type": "mace", "dmg": 20, "price": 130, "rarity": 1, "color": Color(0.9, 0.85, 0.6), "glow": Color(0.9, 0.8, 0.4)},
	"dagues_usees": {"name": "Dagues usées", "type": "daggers", "dmg": 8, "price": 0, "rarity": 0, "color": Color(0.7, 0.7, 0.72)},
	"dagues_jumelles": {"name": "Dagues jumelles", "type": "daggers", "dmg": 13, "price": 120, "rarity": 1, "color": Color(0.85, 0.88, 0.95)},
	"crocs_ombre": {"name": "Crocs d’ombre", "type": "daggers", "dmg": 19, "price": 0, "rarity": 2, "color": Color(0.45, 0.35, 0.7), "glow": Color(0.6, 0.3, 1.0)},
	"arc_court": {"name": "Arc court", "type": "bow", "dmg": 10, "price": 0, "rarity": 0, "color": Color(0.5, 0.33, 0.18)},
	"arc_long": {"name": "Arc long d’if", "type": "bow", "dmg": 15, "price": 130, "rarity": 1, "color": Color(0.42, 0.26, 0.14)},
	"arc_sylvain": {"name": "Arc sylvain", "type": "bow", "dmg": 22, "price": 0, "rarity": 2, "color": Color(0.35, 0.55, 0.3), "glow": Color(0.5, 1.0, 0.5)},
	"baton_frene": {"name": "Bâton de frêne", "type": "staff", "dmg": 11, "price": 0, "rarity": 0, "color": Color(0.35, 0.7, 1.0), "glow": Color(0.35, 0.7, 1.0)},
	"baton_braise": {"name": "Bâton de braise", "type": "staff", "dmg": 17, "price": 140, "rarity": 1, "color": Color(1.0, 0.45, 0.15), "glow": Color(1.0, 0.45, 0.15)},
	"sceptre_lune": {"name": "Sceptre lunaire", "type": "staff", "dmg": 24, "price": 0, "rarity": 2, "color": Color(0.75, 0.85, 1.0), "glow": Color(0.7, 0.85, 1.0)},
	# Maudite : s’adapte au style de la classe. Puissante, vol de vie, mais ronge la vie hors combat.
	"lame_affamee": {"name": "Lame Affamée", "type": "any", "dmg": 26, "price": 0, "rarity": 3, "cursed": true,
		"color": Color(0.35, 0.05, 0.12), "glow": Color(0.8, 0.1, 0.35),
		"desc": "Maudite. +vol de vie. Ronge ta vie hors combat. Ne peut plus être retirée."},
}

## Arme de maître offerte par Bran, selon le style de la classe
const MASTER = {"sword": "lame_bran", "axe": "hache_bran", "hammer": "marteau_aube", "mace": "marteau_aube",
	"daggers": "crocs_ombre", "bow": "arc_sylvain", "staff": "sceptre_lune"}
