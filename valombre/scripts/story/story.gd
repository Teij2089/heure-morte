## Moteur d’histoire : dialogues, jets de dés, actions, déclencheurs, mort, fin.
## Toutes les actions des dialogues (data/dialogues.gd) sont interprétées ici (_do_action).
extends Node

const FX = preload("res://scripts/gfx/fx.gd")
const ALLY = preload("res://scripts/actors/ally.gd")
const PLAYER = preload("res://scripts/actors/player.gd")

signal dialogue_changed

var in_dialogue := false
var node_id := ""
var node := {}
var text := ""
var who := ""
var choices: Array = []
var rolling := false
var last_roll := {}
var boss: Node = null
var _npc: Node = null
var _post: Array = []
var _upgrade_text := ""
var _grave_i := 0
var _trig_t := 0.0
var _death_pos := Vector3.ZERO
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	Game.stage_changed.connect(_on_stage)

func _on_stage(n: int) -> void:
	if Game.world:
		Game.world.set_time(DB.stage_info(n).time)
		Game.world.refresh_spawns()

# ------------------------------------------------------------------ Interactions
func interact(id: String) -> void:
	if in_dialogue or Game.player == null or Game.player.dead: return
	if id.begins_with("npc:"):
		var nid = id.substr(4)
		var npc = Game.world.npcs.get(nid)
		start(_entry_for(nid), npc)
	elif id.begins_with("coffre:"):
		_open_chest(id.substr(7))
	elif id.begins_with("tombe:"):
		_grave_i = int(id.substr(6))
		start("tombe")
	elif id.begins_with("brasero_"):
		_light(id)
	else:
		match id:
			"cage":
				if Game.flag("theo_sauve"): return
				if Game.flag("cage_bloquee") and Game.item_count("cle_cage") == 0:
					start("cage_ko")
				else:
					start("cage_0", Game.world.npcs.get("theo"))
			"autel": start("autel_0")
			"sanctuaire": start("sanctuaire_0")
			"crypte": start("crypte_locked")
			"heritage": start("heritage")

func _entry_for(nid: String) -> String:
	var s = Game.state.stage
	match nid:
		"aldric":
			if s == 0: return "aldric_0"
			if s < 4: return "aldric_wait"
			if s == 4: return "aldric_return"
			return "aldric_night"
		"bran":
			if Game.flag("theo_sauve") and not Game.flag("bran_cadeau"): return "bran_after"
			if Game.flag("bran_cadeau"): return "bran_late"
			return "bran_0"
		"sylas": return "sylas_0"
		"rosa": return "rosa_0"
		"corvin":
			if "corvin" in Game.state.allies or Game.flag("corvin_refuse"): return "corvin_wait"
			return "corvin_0"
		"ysolde":
			if Game.flag("ysolde_soignee") or Game.flag("ysolde_blessee"): return "ysolde_rest"
			return "ysolde_0"
		"theo":
			if Game.flag("theo_sauve"): return "theo_village"
			return "cage_0"
		"pendu": return "pendu_0"
	return "villager"

func has_news(nid: String) -> bool:
	var s = Game.state.stage
	match nid:
		"aldric": return s == 0 or s == 4
		"bran": return Game.flag("theo_sauve") and not Game.flag("bran_cadeau")
		"corvin": return s >= 1 and not Game.flag("corvin_teste") and not ("corvin" in Game.state.allies) and not Game.flag("corvin_refuse")
		"ysolde": return s >= 1 and not (Game.flag("ysolde_soignee") or Game.flag("ysolde_blessee"))
	return false

# ------------------------------------------------------------------ Dialogue
func start(id: String, npc: Node = null) -> void:
	_npc = npc
	in_dialogue = true
	if Game.player:
		Game.player.move_input = Vector2.ZERO
		Game.player.frame_dialogue(npc.global_position if npc else Game.player.global_position + Vector3(0, 0, -3).rotated(Vector3.UP, Game.player.facing))
	if npc and "talking" in npc:
		npc.talking = true
	if npc and npc.has_method("face_point"):
		npc.face_point(Game.player.global_position)
	_goto(id)

func _goto(id: String) -> void:
	if id == "END" or id == "":
		_end()
		return
	if id.begins_with("_") and _goto_special(id):
		return
	if id == "villager":
		node = {"who": _npc.display_name if _npc else "", "t": _villager_line(), "c": [{"t": "Au revoir.", "go": "END"}]}
	else:
		node = DB.dlg(id)
	if node.is_empty():
		push_warning("Dialogue inconnu : " + id)
		_end()
		return
	node_id = id
	for a in node.get("do", []):
		_do_action(a)
	who = node.get("who", "")
	text = _subst(node.get("t", ""))
	choices = []
	for c in node.get("c", []):
		if Game.cond(c.get("if", "")):
			choices.append(c)
	if choices.is_empty():
		choices = [{"t": "…", "go": "END"}]
	emit_signal("dialogue_changed")
	if Game.hud: Game.hud.show_dialogue(who, text, choices)

func choose(i: int) -> void:
	if not in_dialogue or rolling or i < 0 or i >= choices.size(): return
	var c = choices[i]
	for a in c.get("do", []):
		_do_action(a)
	if c.has("roll"):
		_roll(c.roll)
	else:
		_goto(c.get("go", "END"))

func _roll(r: Dictionary) -> void:
	var stat_name = r.get("stat", "FOR")
	var bonus = Game.stat(stat_name)
	var notes: Array = ["%s %+d" % [stat_name, bonus]]
	if r.has("bonus_if") and Game.cond(r.bonus_if):
		bonus += 3
		notes.append("indice +3")
	if r.get("lock", false) or stat_name == "AGI":
		if Game.state.hero == "ilyan" and not Game.has_talent("mains_ombre"):
			Game.reveal_talent("mains_ombre")
		if Game.has_talent("mains_ombre"):
			bonus += 5
			notes.append("mains d’ombre +5")
	var nat = rng.randi_range(1, 20)
	if Game.test_mode and Game.has_meta("force_roll"):
		nat = int(Game.get_meta("force_roll"))
	var total = nat + bonus
	var dc = int(r.get("dc", 12))
	var outcome = "ok" if (total >= dc or nat == 20) else "ko"
	if nat == 1: outcome = "crit"
	last_roll = {"nat": nat, "bonus": bonus, "total": total, "dc": dc, "outcome": outcome, "stat": stat_name, "notes": notes}
	var next = r.get(outcome, r.get("ko", "END"))
	if outcome == "crit" and not r.has("crit"): next = r.get("ko", "END")
	rolling = true
	Sfx.play("dice")
	if Game.hud and not Game.test_mode:
		Game.hud.show_roll(last_roll, func():
			rolling = false
			_goto(next))
	else:
		rolling = false
		_goto(next)

func _end() -> void:
	in_dialogue = false
	node_id = ""
	choices = []
	if _npc and "talking" in _npc:
		_npc.talking = false
	_npc = null
	if Game.hud: Game.hud.hide_dialogue()
	if Game.player: Game.player.end_frame()
	emit_signal("dialogue_changed")
	var post = _post.duplicate()
	_post.clear()
	for p in post:
		p.call()
	Game.save_game()

func _subst(t: String) -> String:
	t = t.replace("{hero}", Game.first_name())
	if t.contains("{rumor}"):
		var pool: Array = []
		for i in DB.DIALOGUES.RUMORS.size():
			if not (i in Game.state.rumors): pool.append(i)
		if pool.is_empty():
			pool = range(DB.DIALOGUES.RUMORS.size())
		var pick = pool[rng.randi() % pool.size()]
		if not (pick in Game.state.rumors):
			Game.state.rumors.append(pick)
			Game.add_journal("Rumeur", DB.DIALOGUES.RUMORS[pick])
		t = t.replace("{rumor}", "« " + DB.DIALOGUES.RUMORS[pick] + " »")
	t = t.replace("{upgrade}", _upgrade_text)
	if t.contains("{grave}"):
		var g = Game.state.graves[_grave_i] if _grave_i < Game.state.graves.size() else {}
		t = t.replace("{grave}", "Ci-gît %s, %s de niveau %d.\n« %s »" % [g.get("name", "un inconnu"), g.get("class_name", "voyageur"), int(g.get("level", 1)), g.get("epitaph", "Il a tenu son serment.")])
	if t.contains("{heritage}"):
		var h = Game.state.heritage
		t = t.replace("{heritage}", "Planté dans la terre, %s de %s attend une nouvelle main. Le métal est encore tiède." % [DB.weapon(h.get("weapon", "")).get("name", "l’arme").to_lower(), h.get("name", "?")])
	return t

func _villager_line() -> String:
	var s = Game.state.stage
	var lines: Array
	if s < 4: lines = ["Le petit Théo… sa mère n’en dort plus. Ramène-le, je t’en prie.", "La nuit, la cloche du fort sonne. Moi, je ferme les volets.", "Les loups ont des yeux violets, maintenant. C’est pas naturel."]
	elif s < 9: lines = ["Tu as ramené Théo ! Tout le village parle de toi.", "Fort-Corbeau… personne n’y monte jamais. Sois prudent, cette nuit.", "Rosa t’offrira une chope, c’est sûr. Elle offre jamais rien."]
	else: lines = ["L’aube est belle, aujourd’hui. On l’avait oubliée.", "Merci, héros."]
	return lines[rng.randi() % lines.size()]

# ------------------------------------------------------------------ Actions
func _do_action(a: String) -> void:
	var key = a
	var arg = ""
	var ci = a.find(":")
	if ci >= 0:
		key = a.substr(0, ci)
		arg = a.substr(ci + 1)
	var st = Game.state
	match key:
		"flag": Game.set_flag(arg, true)
		"unflag": Game.set_flag(arg, false)
		"stage": Game.set_stage(int(arg))
		"xp": Game.add_xp(int(arg))
		"gold":
			Game.add_gold(int(arg))
			if int(arg) < 0: Game.emit_signal("toast", "%d or" % int(arg), "info")
		"gold_half":
			var lost = int(st.gold / 2)
			Game.add_gold(-lost)
			Game.emit_signal("toast", "Bourse volée : −%d or" % lost, "bad")
		"item":
			var id = arg.substr(1)
			var n = 1 if arg.begins_with("+") else -1
			Game.add_item(id, n)
			if n > 0:
				Game.emit_signal("toast", "Obtenu : " + DB.item(id).get("name", id), "item")
				Sfx.play("chest", 0.6)
				if DB.item(id).get("cursed", false) and st.trinket == "":
					_equip_trinket(id)
		"weapon":
			var wid = arg.substr(1)
			Game.add_weapon(wid)
			Game.emit_signal("toast", "Arme obtenue : " + DB.weapon(wid).get("name", wid), "item")
			if DB.can_use_weapon(wid, st["class"]):
				equip_weapon(wid)
		"ally":
			if not (arg in st.allies): st.allies.append(arg)
		"unally":
			st.allies.erase(arg)
			for al in Game.world.allies:
				if is_instance_valid(al) and al.ally_id == arg: al.queue_free()
		"journal": Game.add_journal(DB.stage_info(st.stage).obj.split(":")[0].split(",")[0].left(40), arg)
		"shop": _post.append(func(): if Game.hud: Game.hud.open_shop())
		"rest":
			Game.add_gold(-10)
			if Game.player: Game.player.heal(Game.max_hp())
			Game.emit_signal("toast", "Reposé", "info")
		"upgrade": _upgrade()
		"gift_master":
			var wt = DB.weapon_type(st.weapon, st["class"])
			var wid = DB.WEAPONS.MASTER.get(wt, "lame_bran")
			_do_action("weapon:+" + wid)
		"prime":
			if Game.flag("prime"):
				Game.add_gold(100)
				Game.emit_signal("toast", "Prime : +100 or", "item")
				Game.set_flag("prime", false)
				Game.set_flag("prime_payee")
		"secret": Game.reveal_secret()
		"talent": Game.reveal_talent(arg)
		"hide":
			if not (arg in st.hidden): st.hidden.append(arg)
			Game.world.hide_thing(arg)
		"fight": _post.append(func(): _fight(arg))
		"spawn": _post.append(func(): _spawn_group(arg))
		"pacify_camp":
			Game.set_flag("camp_pacifie")
			Game.world.pacify_camp()
		"leave":
			var e = _enemy_by_uid(arg)
			if e:
				FX.burst(Game.world, e.global_position + Vector3(0, 1, 0), Color(0.6, 0.6, 0.6), 20, 2.0)
				e.kill_silent()
		"kill":
			var e2 = _enemy_by_uid(arg)
			if e2 and not e2.dead:
				e2.passive = false
				e2.yielded = false
				e2.hp = 0
				e2._die()
		"free_theo": Game.world.free_theo()
		"ysolde_gift":
			Game.add_item("potion", 2)
			Game.emit_signal("toast", "Ysolde te donne 2 potions", "item")
		"reveal_map":
			Game.reveal_all_map()
			Game.world.update_fog_texture()
			Game.emit_signal("toast", "Carte révélée", "info")
		"heal":
			if Game.player: Game.player.heal(Game.max_hp())
		"damage": _hurt(float(arg))
		"damage_pct": _hurt(Game.max_hp() * float(arg) / 100.0)
		"boss_fight": _post.append(_start_boss)
		"after_boss":
			if "corvin" in st.allies and not Game.flag("corvin_sincere") and not Game.flag("corvin_ilyan_paix"):
				_post.append(func(): start("corvin_betray", _ally_node("corvin")))
			else:
				_post.append(func(): start("relic_choice"))
		"ending":
			Game.set_stage(9)
			_post.append(_ending)
		"pact":
			Game.set_flag("pacte")
			Game.add_journal("Le pacte", "J’ai vendu une part de mon âme à la Veuve des Cendres pour revenir. Ma vie maximale est réduite pour toujours.")
		"revive": _post.append(_revive)
		"permadeath": _permadeath()
		"after_permadeath": _post.append(_after_permadeath)
		"take_heritage":
			var h = st.heritage
			if not h.is_empty():
				_do_action("weapon:+" + h.weapon)
				st.heritage = {}
				Game.world.remove_heritage()
		_:
			push_warning("Action inconnue : " + a)

func _hurt(n: float) -> void:
	Game.state.hp = max(1.0, float(Game.state.hp) - n)
	Game.emit_signal("hp_changed")
	Sfx.play("hurt")
	Game.vibrate(60)
	if Game.player and Game.player.model:
		Game.player.model.flash(Color(1, 0.2, 0.2))
		Game.player.shake = 0.3

func equip_weapon(wid: String) -> void:
	if not DB.can_use_weapon(wid, Game.state["class"]): return
	Game.state.weapon = wid
	if Game.player: Game.player.refresh_weapon()
	Game.emit_signal("inventory_changed")

func _equip_trinket(id: String) -> void:
	var cur = Game.trinket()
	if cur.get("cursed", false): return
	var ratio = float(Game.state.hp) / max(1.0, Game.max_hp())
	Game.state.trinket = id
	Game.state.hp = round(Game.max_hp() * ratio)
	Game.emit_signal("hp_changed")
	Game.emit_signal("inventory_changed")
	if DB.item(id).get("cursed", false):
		Game.emit_signal("toast", "L’anneau se resserre sur ton doigt… Maudit !", "bad")

func equip_trinket(id: String) -> bool:
	if Game.trinket().get("cursed", false): return false
	_equip_trinket(id)
	return true

func _upgrade() -> void:
	var st = Game.state
	var lvl = int(st.weapon_lvl.get(st.weapon, 0))
	var wname = DB.weapon(st.weapon).get("name", "ton arme")
	if DB.weapon(st.weapon).get("cursed", false):
		_upgrade_text = "(Bran recule.) Je ne touche pas à ça. Ce métal a faim, il me mordrait les doigts."
		return
	if lvl >= 3:
		_upgrade_text = "Ta %s est au sommet de ce que mon marteau sait faire." % wname.to_lower()
		return
	var cost = 40 + 40 * lvl
	if st.gold < cost:
		_upgrade_text = "Il me faut %d pièces pour le charbon et l’acier. Reviens quand ta bourse sera plus lourde." % cost
		return
	Game.add_gold(-cost)
	st.weapon_lvl[st.weapon] = lvl + 1
	st.upgrades = int(st.upgrades) + 1
	Sfx.play("hit_metal")
	Game.emit_signal("toast", "%s +%d" % [wname, lvl + 1], "item")
	if Game.player: Game.player.refresh_weapon()
	_upgrade_text = "(Le marteau chante sur l’enclume.) Voilà : ta %s frappe plus fort. (+15 %% de dégâts, −%d or)" % [wname.to_lower(), cost]

func buy(id: String) -> bool:
	var price = 0
	var it = DB.item(id)
	if not it.is_empty(): price = int(it.price)
	else: price = int(DB.weapon(id).get("price", 0))
	if price <= 0 or Game.state.gold < price: return false
	if it.is_empty() and id in Game.state.weapons: return false
	if it.get("kind", "") == "trinket" and id in Game.state.trinkets: return false
	Game.add_gold(-price)
	Sfx.play("coin")
	if not it.is_empty(): Game.add_item(id, 1)
	else: Game.add_weapon(id)
	Game.save_game()
	return true

func use_potion(id: String) -> bool:
	if Game.item_count(id) <= 0 or Game.player == null: return false
	Game.add_item(id, -1)
	Game.player.heal(Game.max_hp() * float(DB.item(id).get("heal", 0.4)))
	Sfx.play("heal")
	return true

func _enemy_by_uid(uid: String) -> Node:
	for e in Game.world.enemies:
		if is_instance_valid(e) and e.uid == uid: return e
	return null

func _ally_node(id: String) -> Node:
	for al in Game.world.allies:
		if is_instance_valid(al) and al.ally_id == id: return al
	return null

# ------------------------------------------------------------------ Combat scénarisé
func _fight(uid: String) -> void:
	var e = _enemy_by_uid(uid)
	if e:
		e.passive = false
		e.state = "chase"
	for o in Game.world.enemies:
		if is_instance_valid(o) and not o.dead and o.etype in ["bandit", "bandit_archer"] and o.global_position.distance_to(DB.place("camp_cendreux")) < 30.0:
			o.passive = false
			o.state = "chase"
	Game.set_flag("garrok_hostile")

func _spawn_group(g: String) -> void:
	var p = Game.player.global_position
	var defs = []
	match g:
		"ambush_loups": defs = [["loup", 4]]
		"renforts": defs = [["bandit", 2], ["bandit_archer", 1]]
		"spectres": defs = [["spectre", 3]]
	var i = 0
	for d in defs:
		for k in d[1]:
			var ang = i * 1.9 + rng.randf()
			var pos = p + Vector3(cos(ang), 0, sin(ang)) * rng.randf_range(7.0, 10.0)
			var e = Game.world.spawn_enemy(d[0], pos)
			e.state = "chase"
			FX.burst(Game.world, e.global_position + Vector3(0, 1, 0), Color(0.6, 0.3, 0.9), 18, 3.0)
			i += 1
	Sfx.play("growl" if g == "ambush_loups" else "roar", 0.8)

func on_garrok_attacked() -> void:
	Game.set_flag("garrok_parle")
	_fight("garrok")

func on_garrok_yield() -> void:
	for o in Game.world.enemies:
		if is_instance_valid(o) and not o.dead and o.etype in ["bandit", "bandit_archer"] and o.global_position.distance_to(DB.place("camp_cendreux")) < 30.0:
			o.passive = true
			o.state = "return"
	var g = _enemy_by_uid("garrok")
	_post_delay(0.6, func(): start("garrok_yield", g))

func on_enemy_killed(e: Node) -> void:
	if e == boss:
		Game.set_flag("morvaine_mort")
		Game.world.set_barrier(false)
		Game.set_stage(8)
		Sfx.music("music_explore")
		if Game.hud: Game.hud.boss_bar(null)
		_post_delay(2.5, func(): start("morvaine_end"))
	elif e.etype == "garrok" and not Game.flag("garrok_epargne"):
		Game.set_flag("garrok_mort")
		if Game.item_count("cle_cage") == 0 and not Game.flag("theo_sauve"):
			_post_delay(0.8, func(): start("garrok_dead"))

func on_player_hit_corrupt() -> void:
	if Game.state.hero == "dorn" and Game.state.stage >= 2 and not Game.has_talent("sang_ombre"):
		Game.reveal_talent("sang_ombre")
		Game.reveal_secret()

func on_low_hp() -> void:
	if Game.state.hero == "kael" and not Game.has_talent("rage_serment"):
		Game.reveal_talent("rage_serment")

func on_zone(zname: String) -> void:
	if zname == "Fort-Corbeau":
		if Game.state.stage == 5:
			Game.set_stage(6)
		if Game.state.hero == "aric" and not Game.flag("fort_aric_vu") and Game.state.stage >= 5:
			Game.set_flag("fort_aric_vu")
			_post_delay(0.5, func(): if not in_dialogue: start("fort_aric"))

func _light(bid: String) -> void:
	if Game.state.stage < 5:
		Game.emit_signal("toast", "Les braseros sont froids. Ce n’est pas encore l’heure.", "info")
		return
	Game.set_flag(bid)
	Game.world.light_brazier(bid)
	var n = 0
	for i in 3:
		if Game.flag("brasero_%d" % (i + 1)): n += 1
	Game.emit_signal("toast", "Brasero allumé (%d/3)" % n, "quest")
	if n >= 3 and not Game.flag("crypte_ouverte"):
		Game.set_flag("crypte_ouverte")
		Game.set_stage(7)
		_post_delay(1.0, func():
			Game.world.open_crypt()
			Sfx.play("bell")
			Game.player.shake = 0.6
			_spawn_boss())
	Game.save_game()

func _spawn_boss() -> void:
	if Game.flag("morvaine_mort") or (boss and is_instance_valid(boss)): return
	var p = DB.place("crypte") + Vector3(0, 0, 5.5)
	boss = Game.world.spawn_enemy("morvaine", p, "morvaine", true)
	boss.is_boss = true
	boss.facing = 0.0
	FX.pillar(Game.world, boss.global_position, Color(0.6, 0.25, 1.0))
	Sfx.play("roar")

func _start_boss() -> void:
	if boss == null or not is_instance_valid(boss): return
	Game.world.set_barrier(true)
	boss.start_boss()
	Sfx.music("music_boss")
	if Game.hud: Game.hud.boss_bar(boss)
	# Les alliés rejoignent le combat
	if "ysolde" in Game.state.allies and not Game.flag("ysolde_partie"):
		_spawn_ally("ysolde", "arc_long", true)
	if "corvin" in Game.state.allies:
		_spawn_ally("corvin", "dagues_jumelles", false)

func _spawn_ally(id: String, weapon: String, ranged: bool) -> void:
	if _ally_node(id): return
	var npc = Game.world.npcs.get(id)
	var lk = npc.get_meta("look") if npc and npc.has_meta("look") else {}
	var al = ALLY.new()
	Game.world.add_child(al)
	al.global_position = Game.player.global_position + Vector3(rng.randf_range(-3, 3), 0, 4)
	al.setup(id, lk, weapon, ranged)
	Game.world.allies.append(al)
	FX.burst(Game.world, al.global_position + Vector3(0, 1, 0), Color(1, 0.9, 0.6), 20, 3.0)
	Game.emit_signal("toast", ("Ysolde" if id == "ysolde" else "Corvin") + " te rejoint !", "quest")

func _ending() -> void:
	Game.state.finished = true
	Game.save_game()
	if Game.main: Game.main.show_epilogue()

# ------------------------------------------------------------------ Mort
func on_player_death() -> void:
	_death_pos = Game.player.global_position
	Game.state.deaths = int(Game.state.deaths) + 1
	if boss and is_instance_valid(boss) and boss.state == "boss":
		boss.state = "idle"
		boss.passive = true
		if Game.hud: Game.hud.boss_bar(null)
	in_dialogue = false
	_post_delay(2.2, func():
		if Game.hud: Game.hud.death_fade(true)
		start("veuve_1" if Game.flag("pacte") else "veuve_0"))

func _revive() -> void:
	var p = DB.place("sanctuaire") + Vector3(0, 0, 3)
	if Game.state.stage >= 5 and Game.state.stage < 8:
		p = DB.place("chapelle") + Vector3(0, 0, 4)
	Game.state.hp = Game.max_hp()
	Game.player.revive_at(Game.world.gpos(p, 0.5))
	Game.emit_signal("hp_changed")
	if Game.hud: Game.hud.death_fade(false)
	_reset_boss()
	Game.save_game()

func _reset_boss() -> void:
	if boss and is_instance_valid(boss) and not boss.dead:
		boss.hp = boss.max_hp
		boss.phase = 1
		boss.passive = true
		boss.state = "idle"
		boss.global_position = Game.world.gpos(DB.place("crypte") + Vector3(0, 0, 5.5), 0.3)
		Game.set_flag("morvaine_parle", false)
		Game.world.set_barrier(false)
		for al in Game.world.allies:
			if is_instance_valid(al): al.queue_free()
		Game.world.allies.clear()
		Sfx.music("music_explore")

func _permadeath() -> void:
	var st = Game.state
	var h = DB.hero(st.hero)
	var k = DB.klass(st["class"])
	if not (st.hero in st.fallen): st.fallen.append(st.hero)
	var epitaphs = ["Il est tombé en tenant son serment.", "La brume l’a pris, pas sa parole.", "Valombre se souviendra de son nom.", "Il a marché vers l’ombre sans détourner les yeux."]
	st.graves.append({"hero": st.hero, "name": h.name, "class_name": k.name.to_lower(), "level": st.level, "epitaph": epitaphs[st.graves.size() % epitaphs.size()]})
	st.heritage = {"weapon": st.weapon, "name": h.name.split(" ")[0], "pos": [_death_pos.x, _death_pos.y, _death_pos.z]}
	if DB.weapon(st.weapon).get("cursed", false):
		st.heritage = {}
	Game.add_journal("Mort de " + h.name, "%s est tombé. Un autre devra reprendre le serment." % h.name)

func _after_permadeath() -> void:
	var st = Game.state
	if Game.hud: Game.hud.death_fade(false)
	var remaining = 0
	for hid in DB.HEROES.ORDER:
		if not (hid in st.fallen): remaining += 1
	if remaining == 0:
		Game.set_flag("fin_tombe")
		st.finished = true
		Game.save_game()
		if Game.main: Game.main.show_epilogue()
		return
	# Ce qui est conservé : l’état du monde, pas le héros.
	var carry = {}
	for key in ["flags", "stage", "killed", "opened", "hidden", "journal", "rumors", "map", "fallen", "graves", "heritage", "time", "deaths"]:
		carry[key] = st[key]
	carry.flags = carry.flags.duplicate()
	carry.flags.erase("pacte")
	carry.map = Marshalls.raw_to_base64(Game.map_fog)
	carry["gold"] = int(st.gold / 2)
	carry["allies"] = st.allies.duplicate()
	if Game.main: Game.main.choose_successor(carry)

# ------------------------------------------------------------------ Déclencheurs
func _post_delay(t: float, f: Callable) -> void:
	get_tree().create_timer(t, false).timeout.connect(f)

func _process(delta: float) -> void:
	if Game.player == null or Game.world == null or in_dialogue or Game.player.dead: return
	_trig_t += delta
	if _trig_t < 0.3: return
	_trig_t = 0.0
	var p = Game.player.global_position
	# Garrok interpelle le héros à l’entrée du camp
	if Game.state.stage >= 1 and not Game.flag("garrok_parle") and not Game.flag("theo_sauve"):
		var g = _enemy_by_uid("garrok")
		if g and not g.dead and p.distance_to(g.global_position) < 13.0:
			Game.set_flag("garrok_parle")
			start("garrok_0", g)
			return
	# Morvaine sort de la crypte
	if boss and is_instance_valid(boss) and not boss.dead and not Game.flag("morvaine_parle") and p.distance_to(boss.global_position) < 14.0:
		Game.set_flag("morvaine_parle")
		start("morvaine_0", boss)
		return
	if Game.flag("crypte_ouverte") and not Game.flag("morvaine_mort") and (boss == null or not is_instance_valid(boss)):
		_spawn_boss()

func _open_chest(cid: String) -> void:
	var c = DB.LAYOUT.CHESTS.get(cid, {})
	if c.is_empty() or cid in Game.state.opened: return
	if c.has("lock") and not Game.flag("unlock_" + cid):
		node = {}
		in_dialogue = true
		_npc = null
		if Game.player: Game.player.move_input = Vector2.ZERO
		# Mini-dialogue dynamique avec jet de serrure
		var dnode = {"who": "", "t": "Un coffre cerclé de fer, verrouillé. La serrure est ancienne, mais solide (difficulté %d)." % int(c.lock),
			"c": [{"t": "Crocheter la serrure.", "roll": {"stat": "AGI", "dc": int(c.lock), "lock": true, "ok": "_chest_ok", "ko": "_chest_ko", "crit": "_chest_crit"}}, {"t": "Laisser.", "go": "END"}]}
		_chest_pending = cid
		_show_dynamic(dnode)
		return
	_loot(cid)

var _chest_pending := ""

func _show_dynamic(dnode: Dictionary) -> void:
	node = dnode
	node_id = "_dyn"
	who = dnode.get("who", "")
	text = dnode.t
	choices = dnode.c
	in_dialogue = true
	emit_signal("dialogue_changed")
	if Game.hud: Game.hud.show_dialogue(who, text, choices)

func _loot(cid: String) -> void:
	var c = DB.LAYOUT.CHESTS[cid]
	Game.state.opened.append(cid)
	Game.world.open_chest_anim(cid)
	Sfx.play("chest")
	var got: Array = []
	for l in c.get("loot", []):
		if l.begins_with("gold:"):
			Game.add_gold(int(l.substr(5)))
			got.append("%d or" % int(l.substr(5)))
		elif l.begins_with("item:+"):
			var id = l.substr(6)
			Game.add_item(id, 1)
			got.append(DB.item(id).get("name", id))
		elif l.begins_with("weapon:+"):
			var wid = l.substr(8)
			Game.add_weapon(wid)
			got.append(DB.weapon(wid).get("name", wid))
	Game.emit_signal("toast", "Coffre : " + ", ".join(got), "item")
	Game.save_game()

func _goto_special(id: String) -> bool:
	match id:
		"_chest_ok":
			Game.set_flag("unlock_" + _chest_pending)
			_end()
			_loot(_chest_pending)
			return true
		"_chest_ko":
			_show_dynamic({"who": "", "t": "Le mécanisme résiste. Tu pourras réessayer plus tard.", "c": [{"t": "…", "go": "END"}]})
			return true
		"_chest_crit":
			_hurt(10)
			_show_dynamic({"who": "", "t": "Une lame cachée jaillit de la serrure et t’entaille la main !", "c": [{"t": "Aïe…", "go": "END"}]})
			return true
	return false
