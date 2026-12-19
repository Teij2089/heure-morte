## État de la partie, sauvegarde versionnée, règles (stats, niveaux, talents).
extends Node

const VERSION = "0.1.0"
const SAVE_VERSION = 1
const SAVE_PATH = "user://valombre_save.json"
const SETTINGS_PATH = "user://valombre_settings.json"
const MAP_RES = 64  # brouillard de carte : 64 x 64 cases de 4 m

signal hp_changed
signal xp_changed
signal gold_changed
signal inventory_changed
signal stage_changed(stage)
signal toast(text, kind)
signal talent_revealed(id)

var state: Dictionary = {}
var settings := {"quality": 1, "music": 0.7, "sfx": 1.0, "vibration": true, "show_fps": false, "cam_sens": 1.0}
var map_fog := PackedByteArray()

# Références vivantes (remplies par la scène de jeu)
var main = null
var world = null
var player = null
var hud = null
var story = null
var test_mode := false
var _autosave_t := 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	load_settings()

func _process(delta: float) -> void:
	if state.is_empty() or player == null: return
	if get_tree().paused: return
	state.time += delta
	_autosave_t += delta
	if _autosave_t > 20.0:
		_autosave_t = 0.0
		save_game()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		if player != null and not state.is_empty():
			save_game()

# ------------------------------------------------------------------ État
func defaults() -> Dictionary:
	return {
		"save_version": SAVE_VERSION, "game_version": VERSION,
		"hero": "kael", "class": "guerrier", "level": 1, "xp": 0, "hp": -1.0, "gold": 25,
		"weapon": "epee_soldat", "weapons": ["epee_soldat"], "weapon_lvl": {}, "trinket": "", "trinkets": [],
		"inv": {"potion": 2}, "flags": {}, "allies": [], "stage": 0, "journal": [], "rumors": [],
		"talents": [], "secret": false, "pos": [0.0, 2.0, 62.0], "rot": 0.0,
		"killed": [], "opened": [], "hidden": [], "map": "", "time": 0.0, "deaths": 0,
		"fallen": [], "graves": [], "heritage": {}, "finished": false, "ending": [], "upgrades": 0,
	}

func new_game(hero_id: String, class_id: String, carry: Dictionary = {}) -> void:
	var s = defaults()
	var k = DB.klass(class_id)
	s.hero = hero_id
	s["class"] = class_id
	s.weapon = k.start_weapon
	s.weapons = [k.start_weapon]
	var sp = DB.place("spawn")
	s.pos = [sp.x, 3.0, sp.z]
	s.rot = 0.0
	for key in carry:
		s[key] = carry[key]
	state = s
	map_fog = PackedByteArray()
	map_fog.resize(MAP_RES * MAP_RES)
	if s.map != "":
		_load_fog(s.map)
	state.hp = max_hp()
	add_journal("Arrivée à Valombre", "Je suis %s, %s. La route m’a mené à Valombre, un village au pied de collines brumeuses." % [hero_name(), DB.klass(class_id).name.to_lower()])

func has_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)

func save_game() -> void:
	if state.is_empty(): return
	if player != null and is_instance_valid(player):
		var p = player.global_position
		state.pos = [p.x, p.y, p.z]
		state.rot = player.facing
	state.map = Marshalls.raw_to_base64(map_fog)
	state.game_version = VERSION
	state.save_version = SAVE_VERSION
	var f = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(state))
		f.close()

func load_game() -> bool:
	if not has_save(): return false
	var f = FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null: return false
	var d = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(d) != TYPE_DICTIONARY: return false
	state = migrate(d)
	map_fog = PackedByteArray()
	map_fog.resize(MAP_RES * MAP_RES)
	_load_fog(state.map)
	return true

func peek_save() -> Dictionary:
	if not has_save(): return {}
	var f = FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null: return {}
	var d = JSON.parse_string(f.get_as_text())
	f.close()
	return migrate(d) if typeof(d) == TYPE_DICTIONARY else {}

func delete_save() -> void:
	if has_save():
		DirAccess.remove_absolute(ProjectSettings.globalize_path(SAVE_PATH))

## Rend une sauvegarde ancienne compatible avec la version actuelle.
## Règle : on ajoute les clés manquantes, on ne supprime jamais une clé inconnue.
func migrate(d: Dictionary) -> Dictionary:
	var v = int(d.get("save_version", 0))
	# if v < 2: … (futures migrations, une étape par version)
	var def = defaults()
	for k in def:
		if not d.has(k):
			d[k] = def[k]
	# JSON rend les nombres en float : on remet les entiers
	for k in ["level", "xp", "gold", "stage", "deaths", "upgrades"]:
		d[k] = int(d[k])
	for k in d.inv.keys():
		d.inv[k] = int(d.inv[k])
	for k in d.weapon_lvl.keys():
		d.weapon_lvl[k] = int(d.weapon_lvl[k])
	d.save_version = max(v, SAVE_VERSION)
	return d

func _load_fog(b64: String) -> void:
	if b64 == "": return
	var raw = Marshalls.base64_to_raw(b64)
	if raw.size() == MAP_RES * MAP_RES:
		map_fog = raw

func load_settings() -> void:
	if FileAccess.file_exists(SETTINGS_PATH):
		var f = FileAccess.open(SETTINGS_PATH, FileAccess.READ)
		var d = JSON.parse_string(f.get_as_text())
		if typeof(d) == TYPE_DICTIONARY:
			for k in d: settings[k] = d[k]
	settings.quality = int(settings.quality)

func save_settings() -> void:
	var f = FileAccess.open(SETTINGS_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(settings))

# ------------------------------------------------------------------ Règles
func hero_name() -> String: return DB.hero(state.hero).get("name", "?")
func first_name() -> String: return hero_name().split(" ")[0]

func stat(s: String) -> int:
	var v = int(DB.klass(state["class"]).stats.get(s, 0)) + int(DB.hero(state.hero).bonus.get(s, 0))
	return v

func trinket() -> Dictionary: return DB.item(state.trinket) if state.trinket != "" else {}

func max_hp() -> float:
	var hp = float(DB.klass(state["class"]).hp) * (1.0 + 0.1 * (state.level - 1))
	hp *= float(trinket().get("hp_mult", 1.0))
	if flag("pacte"): hp *= 0.7
	return round(hp)

func weapon_damage() -> float:
	var w = DB.weapon(state.weapon)
	var lvl = int(state.weapon_lvl.get(state.weapon, 0))
	return float(w.get("dmg", 10)) * (1.0 + 0.15 * lvl) * (1.0 + 0.08 * (state.level - 1)) * float(trinket().get("dmg_mult", 1.0))

func crit_chance() -> float:
	var c = 0.06 + 0.02 * stat("AGI") + float(trinket().get("crit", 0.0))
	if has_talent("oeil_faucon"): c += 0.15
	return c

func xp_needed() -> int: return 60 + 45 * state.level

func add_xp(n: int) -> void:
	if n <= 0: return
	state.xp += n
	while state.xp >= xp_needed():
		state.xp -= xp_needed()
		state.level += 1
		state.hp = max_hp()
		emit_signal("toast", "Niveau %d !" % state.level, "level")
		Sfx.play("levelup")
		var k = DB.klass(state["class"])
		var idx = DB.TALENTS.LEVELS.find(state.level)
		if idx >= 0 and idx < k.talents.size():
			reveal_talent(k.talents[idx])
	emit_signal("xp_changed")
	emit_signal("hp_changed")

func has_talent(id: String) -> bool: return id in state.talents

func reveal_talent(id: String) -> void:
	if has_talent(id) or DB.talent(id).is_empty(): return
	state.talents.append(id)
	emit_signal("talent_revealed", id)
	Sfx.play("reveal")
	save_game()

func hero_talent() -> String: return DB.hero(state.hero).get("talent", "")

func reveal_secret() -> void:
	if state.secret: return
	state.secret = true
	var h = DB.hero(state.hero)
	add_journal("Secret révélé : " + h.secret_title, h.secret)
	emit_signal("toast", "Secret révélé : " + h.secret_title, "secret")

func flag(f: String) -> bool: return state.flags.get(f, false)
func set_flag(f: String, v := true) -> void:
	if v: state.flags[f] = true
	else: state.flags.erase(f)

func add_gold(n: int) -> void:
	state.gold = max(0, state.gold + n)
	emit_signal("gold_changed")
	if n > 0: Sfx.play("coin")

func item_count(id: String) -> int: return int(state.inv.get(id, 0))
func add_item(id: String, n := 1) -> void:
	state.inv[id] = item_count(id) + n
	if state.inv[id] <= 0: state.inv.erase(id)
	var it = DB.item(id)
	if n > 0 and it.get("kind", "") == "trinket" and not (id in state.trinkets):
		state.trinkets.append(id)
	emit_signal("inventory_changed")

func add_weapon(id: String) -> void:
	if not (id in state.weapons):
		state.weapons.append(id)
	emit_signal("inventory_changed")

func set_stage(n: int) -> void:
	if n <= state.stage: return
	state.stage = n
	emit_signal("stage_changed", n)
	emit_signal("toast", "Journal : " + DB.stage_info(n).obj, "quest")
	save_game()

func add_journal(title: String, text: String) -> void:
	state.journal.append({"t": title, "x": text})

func vibrate(ms: int) -> void:
	if settings.vibration and not test_mode:
		Input.vibrate_handheld(ms)

## Évalue une condition ("stage>=3 & !flag:x & hero:aric")
func cond(expr: String) -> bool:
	if expr == "": return true
	for part in expr.split("&"):
		if not _cond1(part.strip_edges()):
			return false
	return true

func _cond1(c: String) -> bool:
	var neg = c.begins_with("!")
	if neg: c = c.substr(1)
	var r := false
	if c.begins_with("flag:"): r = flag(c.substr(5))
	elif c.begins_with("hero:"): r = state.hero == c.substr(5)
	elif c.begins_with("class:"): r = state["class"] == c.substr(6)
	elif c.begins_with("item:"): r = item_count(c.substr(5)) > 0
	elif c.begins_with("ally:"): r = c.substr(5) in state.allies
	elif c.begins_with("talent:"): r = has_talent(c.substr(7))
	elif c == "weapon:cursed": r = DB.weapon(state.weapon).get("cursed", false)
	elif c.begins_with("stage>="): r = state.stage >= int(c.substr(7))
	elif c.begins_with("stage=="): r = state.stage == int(c.substr(7))
	elif c.begins_with("stage<"): r = state.stage < int(c.substr(6))
	elif c.begins_with("gold>="): r = state.gold >= int(c.substr(6))
	else: r = true
	return not r if neg else r

# ------------------------------------------------------------------ Carte
func reveal_map_at(p: Vector3, radius := 26.0) -> bool:
	var cell = 256.0 / MAP_RES
	var cx = int((p.x + 128.0) / cell)
	var cz = int((p.z + 128.0) / cell)
	var rr = int(radius / cell) + 1
	var changed = false
	for z in range(max(0, cz - rr), min(MAP_RES, cz + rr + 1)):
		for x in range(max(0, cx - rr), min(MAP_RES, cx + rr + 1)):
			if (x - cx) * (x - cx) + (z - cz) * (z - cz) <= rr * rr:
				var i = z * MAP_RES + x
				if map_fog[i] == 0:
					map_fog[i] = 255
					changed = true
	return changed

func reveal_all_map() -> void:
	for i in map_fog.size():
		map_fog[i] = 255
