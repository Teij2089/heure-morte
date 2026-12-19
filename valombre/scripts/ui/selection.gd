## Sélection du héros et de la classe : personnage 3D sur piédestal, qui tourne et s’anime.
extends Control

const UI = preload("res://scripts/ui/ui_theme.gd")
const H = preload("res://scripts/gfx/humanoid.gd")
const FX = preload("res://scripts/gfx/fx.gd")
const PLAYER = preload("res://scripts/actors/player.gd")
const P = preload("res://scripts/gfx/prims.gd")
const MB = preload("res://scripts/gfx/mesh_builder.gd")

signal chosen(hero, klass)
signal cancelled

var hero := "kael"
var klass := "guerrier"
var fallen: Array = []
var vp: SubViewport
var stage: Node3D
var model
var _spin := 0.0
var _drag := false
var _anim_t := 2.0
var hero_btns := {}
var class_btns := {}
var info_name: Label
var info_title: Label
var info_desc: Label
var info_stats: Label
var info_class: Label
var start_btn: Button
var header: Label

func setup(fallen_heroes: Array, successor := false) -> void:
	fallen = fallen_heroes
	for h in DB.HEROES.ORDER:
		if not (h in fallen):
			hero = h
			break
	if successor:
		header.text = "Qui reprendra le serment ?"
	_refresh()

func _ready() -> void:
	UI.full_rect(self)
	theme = UI.get_theme()
	var svc = UI.full_rect(SubViewportContainer.new())
	svc.stretch = true
	svc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(svc)
	vp = SubViewport.new()
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_2X
	svc.add_child(vp)
	_build_stage()
	# vignette
	var vig = UI.full_rect(TextureRect.new())
	var g = Gradient.new()
	g.set_color(0, Color(0, 0, 0, 0))
	g.set_color(1, Color(0, 0, 0, 0.75))
	var gt = GradientTexture2D.new()
	gt.gradient = g
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.45)
	gt.fill_to = Vector2(1.1, 1.1)
	vig.texture = gt
	vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	add_child(vig)
	_build_ui()
	_refresh()

func _build_stage() -> void:
	stage = Node3D.new()
	vp.add_child(stage)
	var we = WorldEnvironment.new()
	var env = Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.03, 0.035, 0.06)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.3, 0.32, 0.45)
	env.ambient_light_energy = 0.6
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.glow_enabled = true
	env.glow_intensity = 0.6
	env.glow_bloom = 0.1
	env.fog_enabled = true
	env.fog_light_color = Color(0.08, 0.08, 0.14)
	env.fog_density = 0.03
	we.environment = env
	stage.add_child(we)
	var cam = Camera3D.new()
	cam.position = Vector3(0.3, 1.35, 4.6)
	cam.fov = 36
	stage.add_child(cam)
	cam.look_at(Vector3(0.3, 0.95, 0), Vector3.UP)
	var key = SpotLight3D.new()
	key.position = Vector3(2.5, 4.5, 3.0)
	key.light_color = Color(1.0, 0.85, 0.65)
	key.light_energy = 6.0
	key.spot_range = 12
	key.spot_angle = 32
	key.shadow_enabled = true
	stage.add_child(key)
	key.look_at(Vector3(0, 1, 0), Vector3.UP)
	var rim = SpotLight3D.new()
	rim.position = Vector3(-3, 3.5, -3)
	rim.light_color = Color(0.45, 0.55, 1.0)
	rim.light_energy = 8.0
	rim.spot_range = 12
	rim.spot_angle = 30
	stage.add_child(rim)
	rim.look_at(Vector3(0, 1.2, 0), Vector3.UP)
	var b = MB.new()
	b.add(P.cyl(1.25, 1.35, 0.35, 24), P.xf(Vector3(0, -0.175, 0)), Color(0.32, 0.31, 0.33), "stone")
	b.add(P.cyl(1.45, 1.55, 0.18, 24), P.xf(Vector3(0, -0.42, 0)), Color(0.26, 0.25, 0.27), "stone")
	b.add_glow(P.torus(1.24, 1.3, 32), P.xf(Vector3(0, 0.0, 0)), Color(1.0, 0.75, 0.35))
	b.commit(stage)
	FX.motes(stage, Vector3(0, 1.5, 0), Vector3(5, 2, 4), 40, Color(1.0, 0.75, 0.4, 0.9), 0.04, 5.0)
	var fl = OmniLight3D.new()
	fl.position = Vector3(0, 0.3, 1.2)
	fl.light_color = Color(1.0, 0.7, 0.35)
	fl.light_energy = 0.8
	fl.omni_range = 4
	stage.add_child(fl)

func _build_ui() -> void:
	header = UI.title("Choisis ton héros", 40)
	header.position = Vector2(40, 24)
	add_child(header)
	# héros (gauche)
	var hv = VBoxContainer.new()
	hv.position = Vector2(40, 96)
	hv.add_theme_constant_override("separation", 10)
	add_child(hv)
	for h in DB.HEROES.ORDER:
		var d = DB.hero(h)
		var b = Button.new()
		b.text = d.name + "\n" + d.title
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(270, 74)
		b.add_theme_font_size_override("font_size", 19)
		b.pressed.connect(func():
			if h in fallen: return
			Sfx.play("ui", 0.6)
			hero = h
			_refresh())
		hv.add_child(b)
		hero_btns[h] = b
	# classes (bas)
	var cv = HBoxContainer.new()
	cv.anchor_top = 1.0
	cv.anchor_bottom = 1.0
	cv.anchor_left = 0.0
	cv.offset_left = 40
	cv.offset_top = -100
	cv.add_theme_constant_override("separation", 10)
	add_child(cv)
	for k in DB.CLASSES.ORDER:
		var d = DB.klass(k)
		var b = Button.new()
		b.text = d.name
		b.custom_minimum_size = Vector2(150, 66)
		b.add_theme_font_size_override("font_size", 21)
		b.pressed.connect(func():
			Sfx.play("ui", 0.6)
			klass = k
			_refresh())
		cv.add_child(b)
		class_btns[k] = b
	# infos (droite)
	var p = PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.panel_box(Color(0.04, 0.045, 0.07, 0.82), 20, 1.5))
	p.anchor_left = 1.0
	p.anchor_right = 1.0
	p.offset_left = -430
	p.offset_right = -36
	p.offset_top = 90
	add_child(p)
	var v = VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	v.custom_minimum_size = Vector2(350, 0)
	p.add_child(v)
	info_name = UI.title("", 30)
	v.add_child(info_name)
	info_title = UI.label("", 19, UI.DIM, UI.font_bold)
	v.add_child(info_title)
	info_desc = UI.label("", 18)
	info_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(info_desc)
	var sep = HSeparator.new()
	v.add_child(sep)
	info_class = UI.label("", 18, UI.TEXT)
	info_class.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(info_class)
	info_stats = UI.label("", 20, UI.GOLD, UI.font_bold)
	v.add_child(info_stats)
	v.add_child(UI.label("Un secret dort dans son passé…", 16, UI.PURPLE))
	start_btn = UI.gold_button("Commencer", func(): emit_signal("chosen", hero, klass), 300)
	start_btn.anchor_left = 1.0; start_btn.anchor_right = 1.0; start_btn.anchor_top = 1.0; start_btn.anchor_bottom = 1.0
	start_btn.offset_left = -340; start_btn.offset_right = -40; start_btn.offset_top = -100; start_btn.offset_bottom = -34
	add_child(start_btn)
	var back = UI.button("‹ Retour", func(): emit_signal("cancelled"), 150)
	back.anchor_left = 1.0; back.anchor_right = 1.0
	back.offset_left = -190; back.offset_right = -40; back.offset_top = 22; back.offset_bottom = 72
	back.name = "Back"
	add_child(back)
	var hint = UI.label("Glisse pour faire tourner", 16, UI.DIM)
	hint.anchor_left = 0.5; hint.anchor_right = 0.5; hint.anchor_top = 1.0; hint.anchor_bottom = 1.0
	hint.offset_left = -200; hint.offset_top = -132
	add_child(hint)

func hide_back() -> void:
	var b = get_node_or_null("Back")
	if b: b.visible = false

func _refresh() -> void:
	if info_name == null: return
	for h in hero_btns:
		var b: Button = hero_btns[h]
		b.disabled = h in fallen
		if h in fallen:
			b.text = DB.hero(h).name + "\n✝ Tombé"
		_mark(b, h == hero)
	for k in class_btns:
		_mark(class_btns[k], k == klass)
	var hd = DB.hero(hero)
	var kd = DB.klass(klass)
	info_name.text = hd.name
	info_title.text = hd.title
	info_desc.text = hd.desc
	info_class.text = "%s — %s\nCompétence : %s. %s" % [kd.name, kd.desc, kd.skill.name, kd.skill.desc]
	var s = ""
	for st in ["FOR", "AGI", "ESP", "CHA"]:
		var v = int(kd.stats.get(st, 0)) + int(hd.bonus.get(st, 0))
		s += "%s %+d   " % [st, v]
	info_stats.text = s + "\nPV %d" % int(kd.hp)
	_build_model()

func _mark(b: Button, on: bool) -> void:
	if on:
		var st = UI.btn_box("hover")
		st.bg_color = Color(0.25, 0.18, 0.08, 0.95)
		b.add_theme_stylebox_override("normal", st)
		b.add_theme_color_override("font_color", UI.GOLD)
	else:
		b.remove_theme_stylebox_override("normal")
		b.remove_theme_color_override("font_color")

func _build_model() -> void:
	if model: model.queue_free()
	model = H.new()
	stage.add_child(model)
	model.setup(PLAYER.look_for(hero, klass))
	var kd = DB.klass(klass)
	var w = kd.start_weapon
	model.set_weapon(w, DB.weapon(w).type, kd.get("shield", false), kd.outfit.primary)
	model.rotation.y = _spin
	_anim_t = 0.6

func _gui_input(event: InputEvent) -> void:
	if event is InputEventScreenDrag:
		_spin += event.relative.x * 0.01
	elif event is InputEventMouseMotion and event.button_mask & MOUSE_BUTTON_MASK_LEFT:
		_spin += event.relative.x * 0.01

func _process(delta: float) -> void:
	if model == null: return
	_spin += delta * 0.35
	model.rotation.y = _spin
	model.update(delta)
	_anim_t -= delta
	if _anim_t <= 0.0 and not model.is_busy():
		_anim_t = randf_range(3.0, 4.5)
		var wt = DB.weapon(DB.klass(klass).start_weapon).type
		var styles = {"sword": ["slash1", "slash2", "spin"], "axe": ["slash1", "heavy"], "hammer": ["overhead", "heavy"], "mace": ["overhead", "bash"],
			"daggers": ["stab_r", "spin_quick"], "bow": ["bow"], "staff": ["cast", "nova"]}.get(wt, ["slash1"])
		var st = styles[randi() % styles.size()] if randf() < 0.75 else "cheer"
		model.attack(st, 0.9 if st != "cheer" else 1.4)
