## Registre des données du jeu (data/*.gd). Point d’accès unique : DB.hero(id), DB.weapon(id)…
extends Node

const HEROES = preload("res://data/heroes.gd")
const CLASSES = preload("res://data/classes.gd")
const WEAPONS = preload("res://data/weapons.gd")
const ITEMS = preload("res://data/items.gd")
const ENEMIES = preload("res://data/enemies.gd")
const TALENTS = preload("res://data/talents.gd")
const QUESTS = preload("res://data/quests.gd")
const DIALOGUES = preload("res://data/dialogues.gd")
const LAYOUT = preload("res://data/world_layout.gd")

func hero(id: String) -> Dictionary: return HEROES.DATA.get(id, {})
func klass(id: String) -> Dictionary: return CLASSES.DATA.get(id, {})
func weapon(id: String) -> Dictionary: return WEAPONS.DATA.get(id, {})
func item(id: String) -> Dictionary: return ITEMS.DATA.get(id, {})
func enemy(id: String) -> Dictionary: return ENEMIES.DATA.get(id, {})
func talent(id: String) -> Dictionary: return TALENTS.DATA.get(id, {})
func dlg(id: String) -> Dictionary: return DIALOGUES.DATA.get(id, {})
func place(id: String) -> Vector3: return LAYOUT.PLACES.get(id, Vector3.ZERO)

## Style de combat effectif d’une arme pour une classe ("any" = arme maudite qui s’adapte)
func weapon_type(id: String, class_id: String) -> String:
	var w = weapon(id)
	var t = w.get("type", "sword")
	if t == "any":
		t = klass(class_id).get("weapons", ["sword"])[0]
	return t

func weapon_profile(id: String, class_id: String) -> Dictionary:
	return WEAPONS.TYPES.get(weapon_type(id, class_id), WEAPONS.TYPES["sword"])

func can_use_weapon(id: String, class_id: String) -> bool:
	var w = weapon(id)
	if w.is_empty(): return false
	return w.type == "any" or w.type in klass(class_id).get("weapons", [])

func stage_info(stage: int) -> Dictionary:
	var st = QUESTS.QUESTS[QUESTS.MAIN].stages
	return st[clampi(stage, 0, st.size() - 1)]

func quest_name() -> String:
	return QUESTS.QUESTS[QUESTS.MAIN].name
