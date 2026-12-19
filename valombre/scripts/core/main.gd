## Orchestration : chargement du monde, titre, sélection, partie, épilogue.
## Lancement spécial : `-- --selftest` (tests automatiques), `-- --shots=DOSSIER` (captures).
extends Node

const UI = preload("res://scripts/ui/ui_theme.gd")
const WORLD = preload("res://scripts/world/world.gd")
const PLAYER = preload("res://scripts/actors/player.gd")
const HUD = preload("res://scripts/ui/hud.gd")
const STORY = preload("res://scripts/story/story.gd")
const SELECTION = preload("res://scripts/ui/selection.gd")

var world: Node3D
var ui: CanvasLayer
var screen: Control
var load_bar: ColorRect
var load_text: Label
var title_cam: Camera3D
var _title_t := 0.0
var _carry := {}
var args := {}

func _ready() -> void:
	Game.main = self
	for a in OS.get_cmdline_user_args():
		var kv = a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	Game.test_mode = args.has("selftest") or args.has("shots")
	if Game.test_mode:
		Game.settings.vibration = false
		if args.has("quality"): Game.settings.quality = int(args.quality)
	ui = CanvasLayer.new()
	ui.layer = 10
	add_child(ui)
	_show_loading()
	await get_tree().process_frame
	world = WORLD.new()
	world.name = "World"
	add_child(world)
	Game.world = world
	apply_quality()
	await world.build(_on_progress)
	if args.has("selftest"):
		await _run_tests()
		return
	if args.has("shots"):
		await _run_shots(args.shots)
		return
	show_title()

# ------------------------------------------------------------------ Qualité
func apply_quality() -> void:
	var q = int(Game.settings.quality)
	var vp = get_viewport()
	vp.scaling_3d_scale = [0.67, 0.85, 1.0][q]
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	vp.msaa_3d = Viewport.MSAA_DISABLED if q < 2 else Viewport.MSAA_2X
	RenderingServer.directional_shadow_atlas_set_size([1024, 2048, 4096][q], true)
	Engine.max_fps = 60
	if world and world.built or (world and world.sun):
		if world.sun:
			world.sun.directional_shadow_max_distance = [28.0, 45.0, 60.0][q]
			world.sun.shadow_enabled = true
		if world.env:
			world.env.glow_enabled = q >= 1
		var g = world.get_node_or_null("Grass")
		if g:
			for mi in g.get_children():
				mi.visibility_range_end = [24.0, 40.0, 60.0][q]

# ------------------------------------------------------------------ Chargement
func _clear_screen() -> void:
	if screen and is_instance_valid(screen):
		screen.queue_free()
	screen = null

func _show_loading() -> void:
	_clear_screen()
	screen = UI.full_rect(Control.new())
	screen.theme = UI.get_theme()
	ui.add_child(screen)
	var bg = UI.full_rect(ColorRect.new())
	bg.color = Color(0.02, 0.022, 0.035)
	screen.add_child(bg)
	var t = UI.title("VALOMBRE", 84)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t.anchor_right = 1.0
	t.anchor_top = 0.5
	t.anchor_bottom = 0.5
	t.offset_top = -120
	screen.add_child(t)
	var bbg = ColorRect.new()
	bbg.color = Color(1, 1, 1, 0.1)
	bbg.anchor_left = 0.5; bbg.anchor_right = 0.5; bbg.anchor_top = 0.5; bbg.anchor_bottom = 0.5
	bbg.offset_left = -260; bbg.offset_right = 260; bbg.offset_top = 20; bbg.offset_bottom = 26
	screen.add_child(bbg)
	load_bar = ColorRect.new()
	load_bar.color = UI.GOLD
	load_bar.size = Vector2(0, 6)
	bbg.add_child(load_bar)
	load_text = UI.label("", 20, UI.DIM)
	load_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	load_text.anchor_right = 1.0; load_text.anchor_top = 0.5; load_text.anchor_bottom = 0.5
	load_text.offset_top = 40
	screen.add_child(load_text)
	var v = UI.label("v" + Game.VERSION, 16, UI.DIM)
	v.anchor_top = 1.0; v.anchor_bottom = 1.0; v.offset_left = 20; v.offset_top = -34
	screen.add_child(v)

func _on_progress(p: float, txt: String) -> void:
	if load_bar and is_instance_valid(load_bar):
		var tw = create_tween()
		tw.tween_property(load_bar, "size:x", 520.0 * p, 0.25)
		load_text.text = txt

# ------------------------------------------------------------------ Titre
func show_title() -> void:
	_clear_screen()
	Sfx.music("music_title")
	Sfx.ambience("amb_forest")
	world.set_time("soir", true)
	if title_cam == null:
		title_cam = Camera3D.new()
		title_cam.fov = 55
		title_cam.far = 400
		world.add_child(title_cam)
	title_cam.current = true
	screen = UI.full_rect(Control.new())
	screen.theme = UI.get_theme()
	ui.add_child(screen)
	var shade = UI.full_rect(TextureRect.new())
	var g = Gradient.new()
	g.set_color(0, Color(0, 0, 0, 0.7))
	g.set_color(1, Color(0, 0, 0, 0.0))
	var gt = GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0, 0.5)
	gt.fill_to = Vector2(0.65, 0.5)
	shade.texture = gt
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	screen.add_child(shade)
	var v = VBoxContainer.new()
	v.position = Vector2(80, 70)
	v.add_theme_constant_override("separation", 14)
	screen.add_child(v)
	var t = UI.title("VALOMBRE", 96)
	v.add_child(t)
	v.add_child(UI.label("Le Dernier Serment", 28, Color(0.92, 0.88, 0.8), UI.font_title))
	var sp = Control.new()
	sp.custom_minimum_size = Vector2(0, 40)
	v.add_child(sp)
	var peek = Game.peek_save()
	if not peek.is_empty() and not peek.get("finished", false):
		var b = UI.gold_button("Continuer", _continue, 360)
		v.add_child(b)
		var h = DB.hero(peek.hero)
		var info = UI.label("%s · %s niv. %d · %s" % [h.get("name", "?"), DB.klass(peek["class"]).get("name", ""), int(peek.level), UI.fmt_time(float(peek.time))], 17, UI.DIM)
		v.add_child(info)
		v.add_child(UI.button("Nouvelle partie", _confirm_new, 360))
	else:
		v.add_child(UI.gold_button("Nouvelle partie", func(): _open_selection([], false), 360))
	v.add_child(UI.button("Options", _title_options, 360))
	var ver = UI.label("v%s · jeu solo hors ligne · sauvegarde automatique" % Game.VERSION, 16, Color(1, 1, 1, 0.55))
	ver.anchor_top = 1.0; ver.anchor_bottom = 1.0; ver.offset_left = 24; ver.offset_top = -36
	screen.add_child(ver)

func _confirm_new() -> void:
	var d = ConfirmationDialog.new()
	d.title = "Nouvelle partie"
	d.dialog_text = "Ta partie en cours sera effacée. Continuer ?"
	d.ok_button_text = "Effacer et recommencer"
	d.cancel_button_text = "Annuler"
	screen.add_child(d)
	d.confirmed.connect(func():
		Game.delete_save()
		_open_selection([], false))
	d.popup_centered(Vector2i(560, 200))

func _title_options() -> void:
	var p = PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.panel_box())
	p.anchor_left = 0.5; p.anchor_right = 0.5; p.anchor_top = 0.5; p.anchor_bottom = 0.5
	p.offset_left = -300; p.offset_right = 300; p.offset_top = -230; p.offset_bottom = 230
	screen.add_child(p)
	var v = VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	v.add_child(UI.title("Options", 34))
	v.add_child(UI.label("Qualité graphique", 19, UI.TEXT, UI.font_bold))
	var row = HBoxContainer.new()
	v.add_child(row)
	for q in [[0, "Économie"], [1, "Équilibrée"], [2, "Belle"]]:
		var b = UI.button(q[1], func():
			Game.settings.quality = q[0]
			Game.save_settings()
			apply_quality()
			p.queue_free()
			_title_options(), 170)
		if int(Game.settings.quality) == q[0]:
			b.add_theme_color_override("font_color", UI.GOLD)
		row.add_child(b)
	v.add_child(UI.label("(L’herbe et les particules changent au prochain lancement.)", 15, UI.DIM))
	for sl in [["Musique", "music"], ["Effets", "sfx"]]:
		v.add_child(UI.label(sl[0], 18))
		var h = HSlider.new()
		h.min_value = 0; h.max_value = 1; h.step = 0.05
		h.value = float(Game.settings[sl[1]])
		h.value_changed.connect(func(val):
			Game.settings[sl[1]] = val
			Sfx.refresh_volumes()
			Game.save_settings())
		v.add_child(h)
	v.add_child(UI.gold_button("Fermer", p.queue_free, 200))

func _continue() -> void:
	if not Game.load_game():
		_open_selection([], false)
		return
	_start_game()

func _open_selection(fallen: Array, successor: bool) -> void:
	_clear_screen()
	var s = SELECTION.new()
	screen = s
	ui.add_child(s)
	s.setup(fallen, successor)
	if successor: s.hide_back()
	s.chosen.connect(func(h, k):
		if successor:
			_successor_start(h, k)
		else:
			Game.new_game(h, k)
			_start_game())
	s.cancelled.connect(show_title)

# ------------------------------------------------------------------ Partie
func _start_game() -> void:
	_clear_screen()
	if title_cam: title_cam.current = false
	world.populate()
	world._refresh_graves()
	_spawn_player()
	var story = STORY.new()
	story.name = "Story"
	add_child(story)
	Game.story = story
	var hud = HUD.new()
	hud.name = "HUD"
	add_child(hud)
	Game.hud = hud
	world.set_time(DB.stage_info(Game.state.stage).time, true)
	world.update_fog_texture()
	Sfx.music("music_explore")
	Game.save_game()
	# Allié présent au boss : géré par l’histoire. Message de bienvenue :
	if Game.state.stage == 0 and Game.state.journal.size() <= 1:
		hud.show_toast("Glisse à gauche pour marcher, à droite pour regarder.", "info")

func _spawn_player() -> void:
	var p = PLAYER.new()
	p.name = "Player"
	var st = Game.state
	var pos = Vector3(st.pos[0], st.pos[1], st.pos[2])
	pos.y = max(pos.y, world.ground(pos.x, pos.z) + 0.2)
	world.add_child(p)
	p.global_position = pos
	p.facing = float(st.rot)
	p.cam_yaw = float(st.rot)
	if float(st.hp) <= 0.0: st.hp = Game.max_hp()
	Game.player = p

func choose_successor(carry: Dictionary) -> void:
	_carry = carry
	_open_selection(carry.fallen, true)

func _successor_start(h: String, k: String) -> void:
	_clear_screen()
	var old = Game.player
	Game.player = null
	if old: old.queue_free()
	for al in world.allies:
		if is_instance_valid(al): al.queue_free()
	world.allies.clear()
	Game.new_game(h, k, _carry)
	var sp = DB.place("spawn")
	Game.state.pos = [sp.x, world.ground(sp.x, sp.z) + 0.3, sp.z]
	Game.add_journal("Le serment repris", "Je suis %s. Je reprends le serment de ceux qui sont tombés." % Game.hero_name())
	world._refresh_graves()
	world._spawn_heritage()
	_spawn_player()
	Game.story._reset_boss()
	Game.hud.queue_free()
	var hud = HUD.new()
	add_child(hud)
	Game.hud = hud
	hud.death_fade(false)
	Game.save_game()

func back_to_title() -> void:
	Game.save_game()
	get_tree().paused = false
	Game.player = null
	Game.hud = null
	Game.story = null
	Game.world = null
	Game.state = {}
	get_tree().reload_current_scene()

# ------------------------------------------------------------------ Épilogue
func epilogue_lines() -> Array:
	var L: Array = []
	var f = func(x): return Game.flag(x)
	var name = Game.first_name()
	if f.call("fin_tombe"):
		return ["Les quatre héros sont tombés.", "La brume a recouvert Valombre. La cloche de Fort-Corbeau sonne chaque nuit, et chaque nuit un enfant manque à l’appel.",
			"Sur la colline, le Roi Sans Visage porte désormais quatre visages volés.", "Valombre tombe.  — FIN —"]
	if f.call("relique_corvin"):
		L.append("Corvin a disparu avec le Cœur de Lune. On raconte qu’à Port-Sel, un homme en noir l’a vendu à un prince qui voulait ne jamais mourir.")
		L.append("Morvaine est vaincu, mais sans sceau, sa crypte respire encore. Valombre dort mal.")
	elif f.call("fin_scelle"):
		L.append("Le Cœur de Lune repose sur l’autel de la crypte. Morvaine est scellé pour mille ans, et la cloche de Fort-Corbeau s’est tue.")
	elif f.call("fin_brise"):
		L.append("Le Cœur de Lune vole en éclats. Des centaines de lucioles s’élèvent vers l’aube : les peurs des enfants volés, enfin libres.")
		L.append("Sans sceau, Morvaine reviendra peut-être un jour. Mais pas avant que les enfants de Valombre aient vieilli.")
	elif f.call("fin_garde"):
		L.append("%s garde le Cœur de Lune contre sa poitrine. La nuit, il l’entend murmurer avec la voix de Morvaine." % name)
		L.append("Il ne vieillit plus. Les villageois ont cessé de le saluer.")
	if f.call("fin_seigneur"):
		L.append("Aric Solen relève la bannière au corbeau sur Fort-Corbeau. Le dernier des Corbeau sera le premier à protéger la vallée.")
	if f.call("theo_sauve"):
		L.append("Théo est apprenti à la forge. Il a gravé le nom de %s sur sa première épée." % name)
	if "ysolde" in Game.state.allies:
		if Game.state.hero == "kael" and f.call("secret_kael_ok"):
			L.append("Ysolde est partie vers le sud, sans un mot. Sur le seuil de l’auberge, elle a laissé une flèche brisée : le signe d’une dette effacée.")
		else:
			L.append("Ysolde chasse de nouveau dans Sombrebois. Les loups n’ont plus d’yeux violets.")
	elif f.call("ysolde_perdue"):
		L.append("Personne n’a revu Ysolde. Son arc pend toujours au-dessus du foyer froid du camp du chasseur.")
	if "corvin" in Game.state.allies and not f.call("relique_corvin"):
		L.append("Corvin a pris la route à l’aube. Avant de partir, il a déposé une pièce au corbeau sur la tombe de son père.")
	if f.call("garrok_epargne"):
		L.append("Garrok et ses Cendreux ont quitté la vallée. On dit qu’ils escortent les marchands, maintenant. Contre paiement, bien sûr.")
	elif f.call("garrok_mort"):
		L.append("Le camp des Cendreux est désert. Seul le gong rouillé bat encore dans le vent.")
	if f.call("pacte"):
		L.append("Et chaque nuit de lune noire, %s entend une voix de cendre murmurer son nom. La Veuve n’oublie jamais une dette." % name)
	if Game.state.graves.size() > 0:
		L.append("Dans le cimetière de Valombre, %d tombe%s fleurie%s chaque printemps." % [Game.state.graves.size(), "s" if Game.state.graves.size() > 1 else "", "s sont" if Game.state.graves.size() > 1 else " est"])
	L.append("— FIN —")
	return L

func show_epilogue() -> void:
	get_tree().paused = false
	if Game.hud: Game.hud.visible = false
	Sfx.music("music_title")
	world.set_time("aube")
	_clear_screen()
	screen = UI.full_rect(Control.new())
	screen.theme = UI.get_theme()
	ui.add_child(screen)
	var bg = UI.full_rect(ColorRect.new())
	bg.color = Color(0.02, 0.02, 0.04, 0.0)
	screen.add_child(bg)
	create_tween().tween_property(bg, "color:a", 0.86, 2.0)
	var v = VBoxContainer.new()
	v.anchor_left = 0.5; v.anchor_right = 0.5
	v.offset_left = -470; v.offset_right = 470; v.offset_top = 50
	v.add_theme_constant_override("separation", 16)
	screen.add_child(v)
	var t = UI.title("Épilogue", 52)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	var lines = epilogue_lines()
	var i = 0
	for line in lines:
		var l = UI.label(line, 22 if line != "— FIN —" else 30, UI.TEXT if line != "— FIN —" else UI.GOLD, UI.font if line != "— FIN —" else UI.font_title)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.modulate.a = 0.0
		v.add_child(l)
		var tw = create_tween()
		tw.tween_interval(1.5 + i * 1.6)
		tw.tween_property(l, "modulate:a", 1.0, 1.2)
		i += 1
	var stats = UI.label("%s · %s niveau %d · %s · %d mort%s" % [Game.hero_name(), DB.klass(Game.state["class"]).name, Game.state.level, UI.fmt_time(Game.state.time), Game.state.deaths, "s" if Game.state.deaths > 1 else ""], 17, UI.DIM)
	stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(stats)
	var b = UI.gold_button("Retour au titre", func():
		Game.delete_save()
		back_to_title(), 300)
	b.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	b.modulate.a = 0.0
	v.add_child(b)
	var tw2 = create_tween()
	tw2.tween_interval(2.0 + lines.size() * 1.6)
	tw2.tween_property(b, "modulate:a", 1.0, 0.8)
	Game.delete_save()
	Game.state.finished = true

# ------------------------------------------------------------------ Boucle (caméra du titre)
func _process(delta: float) -> void:
	if title_cam and title_cam.current:
		_title_t += delta * 0.04
		var c = Vector3(0, 0, 30)
		var pos = c + Vector3(cos(_title_t) * 34.0, 0, sin(_title_t) * 34.0)
		pos.y = world.ground(pos.x, pos.z) + 13.0
		title_cam.global_position = pos
		title_cam.look_at(c + Vector3(0, 3, 0), Vector3.UP)

# ------------------------------------------------------------------ Tests automatiques
var _fails: Array = []
func _check(name: String, ok: bool, info := "") -> void:
	print(("[OK]   " if ok else "[ÉCHEC] ") + name + ("  (" + info + ")" if info != "" else ""))
	if not ok: _fails.append(name)

func _wait(t: float) -> void:
	await get_tree().create_timer(t, true, false, true).timeout

func _run_tests() -> void:
	print("=== Valombre v%s : tests ===" % Game.VERSION)
	Game.delete_save()
	_check("monde construit", world.built and world.map_tex != null)
	Game.new_game("kael", "guerrier")
	_start_game()
	await _wait(0.5)
	var pl = Game.player
	_check("démarrage : joueur et HUD présents", pl != null and Game.hud != null)
	await _wait(1.0)
	_check("le joueur tient au sol", pl.is_on_floor() or abs(pl.global_position.y - world.ground(pl.global_position.x, pl.global_position.z)) < 0.6, "y=%.2f sol=%.2f" % [pl.global_position.y, world.ground(pl.global_position.x, pl.global_position.z)])
	# Bouger
	var p0 = pl.global_position
	Game.hud.joy_idx = 99
	Game.hud.joy_vec = Vector2(0, -1)
	await _wait(1.5)
	Game.hud.joy_idx = -1
	Game.hud.joy_vec = Vector2.ZERO
	var moved = Vector2(pl.global_position.x - p0.x, pl.global_position.z - p0.z).length()
	_check("bouger (joystick)", moved > 3.0, "%.1f m" % moved)
	# Parler à Aldric
	var ald = world.npcs.aldric
	for v in ["villageois1", "villageois2", "villageois3"]:
		world.npcs[v].wander = false
		world.npcs[v].global_position += Vector3(30, 0, 0)
		world._move_interact("npc:" + v, world.npcs[v].global_position)
	pl.global_position = ald.global_position + Vector3(0, 0.5, 2.0)
	await _wait(0.5)
	var it = pl.nearest_interactable()
	_check("interaction proche d’Aldric", it.get("id", "") == "npc:aldric", it.get("id", "aucune"))
	pl.press_interact()
	await _wait(0.2)
	_check("dialogue ouvert", Game.story.in_dialogue and Game.story.node_id == "aldric_0" and Game.hud.dlg_root.visible)
	Game.story.choose(0)   # Que se passe-t-il ?
	await _wait(0.1)
	_check("choix de dialogue", Game.story.node_id == "aldric_1", Game.story.node_id)
	Game.set_meta("force_roll", 20)
	Game.story.choose(1)   # jet CHA
	await _wait(0.1)
	_check("jet de dés (20 naturel = réussite)", Game.story.last_roll.get("outcome", "") == "ok" and Game.story.node_id == "aldric_truth", str(Game.story.last_roll))
	Game.story.choose(0)
	await _wait(0.1)
	Game.story.choose(0)
	await _wait(0.3)
	_check("fin du dialogue + étape de quête", not Game.story.in_dialogue and Game.state.stage == 1 and Game.flag("sait_relique"), "stage=%d" % Game.state.stage)
	# Échec critique
	Game.set_meta("force_roll", 1)
	Game.story.start("autel_0")
	Game.story.choose(0)
	await _wait(0.3)
	_check("échec critique change la scène (spectres)", Game.story.node_id == "autel_crit", Game.story.node_id)
	Game.story.choose(0)
	await _wait(0.3)
	var spectres = 0
	for e in world.enemies:
		if is_instance_valid(e) and e.etype == "spectre": spectres += 1
	_check("ennemis apparus après l’échec critique", spectres == 3, str(spectres))
	_check("arme maudite obtenue", "lame_affamee" in Game.state.weapons)
	for e in world.enemies:
		if is_instance_valid(e) and e.etype == "spectre": e.kill_silent()
	Game.remove_meta("force_roll")
	# Combattre
	pl.global_position = world.gpos(Vector3(0, 0, 10), 0.4)
	Game.state.hp = Game.max_hp()
	await _wait(0.3)
	var wolf = world.spawn_enemy("loup", pl.global_position + Vector3(0, 0, -2.2))
	wolf.passive = true
	var xp0 = Game.state.xp + Game.state.level * 1000
	var t = 0.0
	while is_instance_valid(wolf) and not wolf.dead and t < 12.0:
		pl.facing = atan2(-(wolf.global_position.x - pl.global_position.x), -(wolf.global_position.z - pl.global_position.z))
		pl.press_attack()
		await _wait(0.1)
		t += 0.1
	_check("combattre : loup vaincu", is_instance_valid(wolf) == false or wolf.dead, "%.1f s" % t)
	_check("XP gagnée", Game.state.xp + Game.state.level * 1000 > xp0)
	var hp0 = float(Game.state.hp)
	pl.take_damage(10, pl.global_position + Vector3(1, 0, 0))
	_check("le joueur subit des dégâts", float(Game.state.hp) < hp0)
	# Coffre
	Game.story.interact("coffre:c_ouest")
	await _wait(0.2)
	_check("coffre ouvert", "c_ouest" in Game.state.opened)
	# Sauvegarder / reprendre
	pl.global_position = world.gpos(Vector3(12, 0, 20), 0.3)
	await _wait(0.2)
	var saved_pos = pl.global_position
	var saved_gold = Game.state.gold
	Game.save_game()
	_check("fichier de sauvegarde écrit", Game.has_save())
	Game.state.gold = 0
	Game.state.stage = 0
	var ok = Game.load_game()
	var lp = Vector3(Game.state.pos[0], Game.state.pos[1], Game.state.pos[2])
	_check("reprendre : sauvegarde relue", ok and Game.state.stage == 1 and Game.state.gold == saved_gold and lp.distance_to(saved_pos) < 0.1, "stage=%d or=%d" % [Game.state.stage, Game.state.gold])
	# Compatibilité : une sauvegarde ancienne sans certaines clés
	var old = {"save_version": 0, "hero": "dorn", "class": "paladin", "level": 3, "flags": {"theo_sauve": true}}
	var m = Game.migrate(old)
	_check("migration d’une ancienne sauvegarde", m.has("weapon_lvl") and m.has("graves") and m.level == 3 and m.flags.theo_sauve)
	# Mort et pacte
	Game.story.on_player_death()
	await _wait(2.6)
	_check("mort : la Veuve apparaît", Game.story.in_dialogue and Game.story.node_id == "veuve_0", Game.story.node_id)
	Game.story.choose(0)
	await _wait(0.1)
	Game.story.choose(0)
	await _wait(0.3)
	_check("pacte : retour à la vie, vie max réduite", Game.flag("pacte") and not pl.dead and Game.max_hp() < 160.0, "max=%d" % Game.max_hp())
	# Fin
	Game.set_flag("fin_scelle")
	var lines = epilogue_lines()
	_check("épilogue généré selon les choix", lines.size() >= 2 and lines[0].contains("scellé"))
	print("=== %d échec(s) ===" % _fails.size())
	Game.delete_save()
	get_tree().quit(1 if _fails.size() > 0 else 0)

# ------------------------------------------------------------------ Captures
func _shot(dir: String, name: String) -> void:
	await RenderingServer.frame_post_draw
	var img = get_viewport().get_texture().get_image()
	img.save_png(dir.path_join(name + ".png"))
	print("capture : ", name)

func _close_dlg() -> void:
	if Game.story.in_dialogue: Game.story._end()

func _run_shots(dir: String) -> void:
	DirAccess.make_dir_recursive_absolute(dir)
	Game.delete_save()
	show_title()
	await _wait(2.5)
	await _shot(dir, "01_titre")
	_open_selection([], false)
	await _wait(1.5)
	await _shot(dir, "02_selection")
	screen.klass = "paladin"; screen.hero = "dorn"; screen._refresh()
	await _wait(1.2)
	await _shot(dir, "03_selection_paladin")
	Game.new_game("aric", "guerrier")
	_start_game()
	var pl = Game.player
	await _wait(2.0)
	await _shot(dir, "04_village")
	pl.global_position = world.npcs.bran.global_position + Vector3(1.5, 0.5, 2.5)
	await _wait(0.6)
	Game.story.interact("npc:bran")
	await _wait(2.5)
	await _shot(dir, "05_dialogue")
	Game.story._end()
	Game.set_stage(1)
	pl.global_position = world.gpos(Vector3(-36, 0, -70), 0.5)
	pl.cam_yaw = 0.6
	await _wait(1.0)
	for i in 3:
		var w = world.spawn_enemy("loup", pl.global_position + Vector3(-1.5 + i * 1.5, 0, -4.5))
		w.state = "chase"
	await _wait(1.2)
	pl.press_attack()
	await _wait(0.25)
	await _shot(dir, "06_combat_foret")
	pl.press_skill()
	await _wait(0.35)
	await _shot(dir, "07_competence")
	for e in world.enemies:
		if is_instance_valid(e): e.kill_silent()
	pl.global_position = world.gpos(Vector3(-60, 0, -62), 0.5)
	await _wait(0.3)
	Game.hud.dice.roll({"nat": 17, "bonus": 2, "total": 19, "dc": 13, "outcome": "ok", "stat": "AGI", "notes": ["AGI +2"]}, func(): pass)
	await _wait(1.8)
	await _shot(dir, "08_des")
	Game.hud.dice._close()
	world.set_time("soir", true)
	pl.global_position = world.gpos(Vector3(-74, 0, -80), 0.5)
	pl.cam_yaw = 0.4
	await _wait(1.5)
	await _shot(dir, "09_camp_soir")
	world.set_time("jour", true)
	pl.global_position = world.gpos(Vector3(40, 0, 30), 0.5)
	pl.cam_yaw = -2.2
	await _wait(1.5)
	await _shot(dir, "10_lac")
	Game.set_stage(5)
	world.set_time("nuit", true)
	pl.global_position = world.gpos(Vector3(62, 0, -66), 0.5)
	pl.cam_yaw = 0.3
	await _wait(1.8)
	_close_dlg()
	await _wait(0.5)
	await _shot(dir, "11_fort_nuit")
	for i in 3: Game.set_flag("brasero_%d" % (i + 1)); world.light_brazier("brasero_%d" % (i + 1), true)
	Game.set_flag("crypte_ouverte")
	world.open_crypt(true)
	Game.story._spawn_boss()
	Game.set_flag("morvaine_parle")
	pl.global_position = world.gpos(DB.place("crypte") + Vector3(1, 0, 13), 0.5)
	pl.cam_yaw = 0.0
	await _wait(0.5)
	_close_dlg()
	Game.story._start_boss()
	await _wait(2.5)
	_close_dlg()
	await _wait(0.3)
	await _shot(dir, "12_boss")
	Game.hud.open_menu()
	await _wait(0.4)
	await _shot(dir, "13_menu_journal")
	Game.hud.menu._show("hero")
	await _wait(0.3)
	await _shot(dir, "14_menu_heros")
	Game.hud.menu._show("map")
	await _wait(0.3)
	await _shot(dir, "15_menu_carte")
	Game.hud.menu.close()
	Game.set_flag("fin_scelle"); Game.set_flag("theo_sauve")
	show_epilogue()
	await _wait(9.0)
	await _shot(dir, "16_epilogue")
	Game.delete_save()
	get_tree().quit(0)
