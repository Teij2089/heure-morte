## HUD en jeu : contrôles tactiles multipoints, barres, mini-carte, dialogues, dés, notifications.
extends CanvasLayer

const UI = preload("res://scripts/ui/ui_theme.gd")
const DICE = preload("res://scripts/ui/dice.gd")
const MENU = preload("res://scripts/ui/menu.gd")
const MINIMAP_SH = preload("res://shaders/minimap.gdshader")

var root: Control
var controls: Control        # zone de dessin des contrôles tactiles
var hp_fill: ColorRect
var hp_ghost: ColorRect
var hp_label: Label
var xp_fill: ColorRect
var lvl_label: Label
var gold_label: Label
var name_label: Label
var obj_label: Label
var minimap: TextureRect
var minimap_mat: ShaderMaterial
var mm_overlay: Control
var zone_lbl: Label
var toast_box: VBoxContainer
var talent_panel: PanelContainer
var boss_panel: Control
var boss_fill: ColorRect
var boss_ghost: ColorRect
var boss_name: Label
var boss_ref: Node = null
var fps_label: Label
var fade: ColorRect
var interact_lbl: Label
var status_panel: Control
var menu_btn: Button
# dialogue
var dlg_root: Control
var dlg_name: Label
var dlg_text: RichTextLabel
var dlg_choices: VBoxContainer
var dlg_panel: PanelContainer
var bars: Array = []
var _type_tw: Tween
var dice: Control
var menu: Control

# contrôles tactiles
var joy_idx := -1
var joy_center := Vector2.ZERO
var joy_vec := Vector2.ZERO
var cam_idx := -1
var cam_last := Vector2.ZERO
var held := {}               # index -> id bouton
var attack_hold := false
var _atk_rep := 0.0
var buttons: Array = []      # {id, pos (rel. au coin bas-droit), r, label}
var _hp_shown := 1.0
var _boss_shown := 1.0

func _ready() -> void:
	layer = 5
	process_mode = Node.PROCESS_MODE_ALWAYS
	root = UI.full_rect(Control.new())
	root.theme = UI.get_theme()
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	_build_controls()
	_build_status()
	_build_minimap()
	_build_misc()
	_build_dialogue()
	dice = DICE.new()
	root.add_child(dice)
	menu = MENU.new()
	root.add_child(menu)
	Game.hp_changed.connect(_refresh_status)
	Game.xp_changed.connect(_refresh_status)
	Game.gold_changed.connect(_refresh_status)
	Game.inventory_changed.connect(_refresh_status)
	Game.stage_changed.connect(func(_s): _refresh_objective())
	Game.toast.connect(show_toast)
	Game.talent_revealed.connect(_talent)
	_refresh_status()
	_refresh_objective()

# ------------------------------------------------------------------ Construction
func _build_controls() -> void:
	controls = UI.full_rect(Control.new())
	controls.mouse_filter = Control.MOUSE_FILTER_IGNORE
	controls.draw.connect(_draw_controls)
	root.add_child(controls)
	var k = DB.klass(Game.state["class"]) if not Game.state.is_empty() else {}
	buttons = [
		{"id": "attack", "pos": Vector2(-150, -150), "r": 78.0, "label": "", "icon": "atk"},
		{"id": "skill", "pos": Vector2(-300, -110), "r": 52.0, "label": k.get("skill", {}).get("name", ""), "icon": "skill"},
		{"id": "roll", "pos": Vector2(-118, -310), "r": 46.0, "label": "Roulade", "icon": "roll"},
		{"id": "potion", "pos": Vector2(-262, -250), "r": 40.0, "label": "", "icon": "potion"},
		{"id": "interact", "pos": Vector2(-330, -330), "r": 50.0, "label": "", "icon": "hand"},
	]
	interact_lbl = UI.label("", 20, UI.TEXT, UI.font_bold)
	interact_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	interact_lbl.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	interact_lbl.add_theme_constant_override("outline_size", 6)
	interact_lbl.size = Vector2(320, 30)
	root.add_child(interact_lbl)

func _bpos(b: Dictionary) -> Vector2:
	var s = root.size
	return Vector2(s.x, s.y) + b.pos

func _build_status() -> void:
	var p = PanelContainer.new()
	p.add_theme_stylebox_override("panel", UI.panel_box(Color(0.04, 0.045, 0.07, 0.72), 16, 1))
	p.position = Vector2(18, 14)
	root.add_child(p)
	status_panel = p
	var v = VBoxContainer.new()
	v.add_theme_constant_override("separation", 5)
	p.add_child(v)
	var top = HBoxContainer.new()
	top.add_theme_constant_override("separation", 12)
	v.add_child(top)
	name_label = UI.label("", 20, UI.GOLD, UI.font_title)
	top.add_child(name_label)
	lvl_label = UI.label("", 18, UI.TEXT, UI.font_bold)
	top.add_child(lvl_label)
	gold_label = UI.label("", 18, Color(1.0, 0.85, 0.4), UI.font_bold)
	top.add_child(gold_label)
	var hpbg = ColorRect.new()
	hpbg.color = Color(0.1, 0.05, 0.06, 0.9)
	hpbg.custom_minimum_size = Vector2(330, 20)
	v.add_child(hpbg)
	hp_ghost = ColorRect.new()
	hp_ghost.color = Color(1.0, 0.85, 0.6, 0.8)
	hp_ghost.size = Vector2(330, 20)
	hpbg.add_child(hp_ghost)
	hp_fill = ColorRect.new()
	hp_fill.color = Color(0.85, 0.18, 0.2)
	hp_fill.size = Vector2(330, 20)
	hpbg.add_child(hp_fill)
	hp_label = UI.label("", 15, Color(1, 1, 1), UI.font_bold)
	hp_label.size = Vector2(330, 20)
	hp_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hp_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hpbg.add_child(hp_label)
	var xpbg = ColorRect.new()
	xpbg.color = Color(0.08, 0.08, 0.12, 0.9)
	xpbg.custom_minimum_size = Vector2(330, 7)
	v.add_child(xpbg)
	xp_fill = ColorRect.new()
	xp_fill.color = Color(0.55, 0.75, 1.0)
	xp_fill.size = Vector2(0, 7)
	xpbg.add_child(xp_fill)
	obj_label = UI.label("", 17, Color(0.92, 0.9, 0.84))
	obj_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	obj_label.custom_minimum_size = Vector2(330, 0)
	v.add_child(obj_label)

func _build_minimap() -> void:
	minimap = TextureRect.new()
	minimap.size = Vector2(190, 190)
	minimap.anchor_left = 1.0
	minimap.anchor_right = 1.0
	minimap.position = Vector2(-214, 16)
	minimap.offset_left = -214
	minimap.offset_right = -24
	minimap.offset_top = 16
	minimap.offset_bottom = 206
	minimap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	minimap_mat = ShaderMaterial.new()
	minimap_mat.shader = MINIMAP_SH
	minimap.material = minimap_mat
	var white = Image.create(4, 4, false, Image.FORMAT_RGBA8)
	white.fill(Color(1, 1, 1))
	minimap.texture = ImageTexture.create_from_image(white)
	minimap.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	root.add_child(minimap)
	mm_overlay = UI.full_rect(Control.new())
	mm_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mm_overlay.draw.connect(_draw_minimap_marks)
	minimap.add_child(mm_overlay)
	# bouton menu sous la mini-carte
	var mb = Button.new()
	mb.text = "☰  Menu"
	mb.add_theme_font_size_override("font_size", 18)
	mb.custom_minimum_size = Vector2(150, 46)
	mb.anchor_left = 1.0
	mb.anchor_right = 1.0
	mb.offset_left = -194
	mb.offset_right = -44
	mb.offset_top = 214
	mb.offset_bottom = 260
	mb.pressed.connect(func(): Sfx.play("ui", 0.6); open_menu())
	root.add_child(mb)
	menu_btn = mb

func _build_misc() -> void:
	zone_lbl = UI.title("", 46)
	zone_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	zone_lbl.anchor_left = 0.0
	zone_lbl.anchor_right = 1.0
	zone_lbl.offset_top = 22
	zone_lbl.modulate.a = 0.0
	root.add_child(zone_lbl)
	toast_box = VBoxContainer.new()
	toast_box.anchor_left = 0.5
	toast_box.anchor_right = 0.5
	toast_box.offset_left = -260
	toast_box.offset_right = 260
	toast_box.offset_top = 92
	toast_box.alignment = BoxContainer.ALIGNMENT_BEGIN
	toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_box.add_theme_constant_override("separation", 6)
	root.add_child(toast_box)
	# barre de boss
	boss_panel = Control.new()
	boss_panel.anchor_left = 0.5
	boss_panel.anchor_right = 0.5
	boss_panel.anchor_top = 1.0
	boss_panel.anchor_bottom = 1.0
	boss_panel.offset_left = -330
	boss_panel.offset_right = 330
	boss_panel.offset_top = -92
	boss_panel.offset_bottom = -50
	boss_panel.visible = false
	boss_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(boss_panel)
	boss_name = UI.title("", 22)
	boss_name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_name.size = Vector2(660, 26)
	boss_name.position = Vector2(0, -8)
	boss_panel.add_child(boss_name)
	var bbg = ColorRect.new()
	bbg.color = Color(0.05, 0.02, 0.06, 0.9)
	bbg.position = Vector2(0, 22)
	bbg.size = Vector2(660, 16)
	boss_panel.add_child(bbg)
	boss_ghost = ColorRect.new()
	boss_ghost.color = Color(1, 0.9, 0.7, 0.8)
	boss_ghost.size = Vector2(660, 16)
	bbg.add_child(boss_ghost)
	boss_fill = ColorRect.new()
	boss_fill.color = Color(0.6, 0.2, 0.9)
	boss_fill.size = Vector2(660, 16)
	bbg.add_child(boss_fill)
	fps_label = UI.label("", 16, Color(0.7, 1.0, 0.7))
	fps_label.position = Vector2(20, 0)
	fps_label.anchor_top = 1.0
	fps_label.anchor_bottom = 1.0
	fps_label.offset_top = -28
	root.add_child(fps_label)
	fade = UI.full_rect(ColorRect.new())
	fade.color = Color(0, 0, 0, 0)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(fade)

func _build_dialogue() -> void:
	dlg_root = UI.full_rect(Control.new())
	dlg_root.visible = false
	dlg_root.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(dlg_root)
	for top in [true, false]:
		var b = ColorRect.new()
		b.color = Color(0, 0, 0, 0.92)
		b.anchor_right = 1.0
		if top:
			b.offset_bottom = 0
		else:
			b.anchor_top = 1.0
			b.anchor_bottom = 1.0
		b.mouse_filter = Control.MOUSE_FILTER_IGNORE
		dlg_root.add_child(b)
		bars.append(b)
	dlg_panel = PanelContainer.new()
	dlg_panel.add_theme_stylebox_override("panel", UI.panel_box(Color(0.04, 0.045, 0.07, 0.9), 20, 1.5))
	dlg_panel.anchor_left = 0.0
	dlg_panel.anchor_right = 1.0
	dlg_panel.anchor_top = 1.0
	dlg_panel.anchor_bottom = 1.0
	dlg_panel.offset_left = 60
	dlg_panel.offset_right = -60
	dlg_panel.offset_bottom = -22
	dlg_panel.grow_vertical = Control.GROW_DIRECTION_BEGIN
	dlg_root.add_child(dlg_panel)
	var h = HBoxContainer.new()
	h.add_theme_constant_override("separation", 26)
	dlg_panel.add_child(h)
	var left = VBoxContainer.new()
	left.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	left.add_theme_constant_override("separation", 6)
	h.add_child(left)
	dlg_name = UI.title("", 26)
	left.add_child(dlg_name)
	dlg_text = RichTextLabel.new()
	dlg_text.bbcode_enabled = true
	dlg_text.fit_content = true
	dlg_text.scroll_active = false
	dlg_text.custom_minimum_size = Vector2(480, 90)
	dlg_text.add_theme_font_size_override("normal_font_size", 23)
	dlg_text.add_theme_constant_override("line_separation", 4)
	dlg_text.mouse_filter = Control.MOUSE_FILTER_PASS
	left.add_child(dlg_text)
	dlg_choices = VBoxContainer.new()
	dlg_choices.custom_minimum_size = Vector2(440, 0)
	dlg_choices.add_theme_constant_override("separation", 8)
	dlg_choices.alignment = BoxContainer.ALIGNMENT_END
	h.add_child(dlg_choices)
	dlg_root.gui_input.connect(func(ev):
		if (ev is InputEventMouseButton and ev.pressed) or (ev is InputEventScreenTouch and ev.pressed):
			_finish_typing())

# ------------------------------------------------------------------ API utilisée par story/world
func zone_title(n: String) -> void:
	zone_lbl.text = n
	var tw = create_tween()
	tw.tween_property(zone_lbl, "modulate:a", 1.0, 0.8)
	tw.tween_interval(2.2)
	tw.tween_property(zone_lbl, "modulate:a", 0.0, 1.2)

func show_dialogue(who: String, txt: String, choices: Array) -> void:
	_release_all()
	dlg_root.visible = true
	_set_hud_visible(false)
	var vh = root.size.y
	for i in bars.size():
		var b = bars[i]
		if i == 0: b.offset_bottom = vh * 0.09
		else: b.offset_top = -vh * 0.04
	dlg_name.text = who
	dlg_name.visible = who != ""
	dlg_text.text = txt if who != "" else "[i]" + txt + "[/i]"
	dlg_text.visible_ratio = 0.0
	if _type_tw: _type_tw.kill()
	_type_tw = create_tween()
	_type_tw.tween_property(dlg_text, "visible_ratio", 1.0, clamp(txt.length() / 70.0, 0.4, 3.5))
	for c in dlg_choices.get_children(): c.queue_free()
	for i in choices.size():
		var c = choices[i]
		var t = c.t
		var b = Button.new()
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(440, 56)
		b.add_theme_font_size_override("font_size", 20)
		b.add_theme_font_override("font", UI.font)
		if c.has("roll"):
			var r = c.roll
			var bonus = Game.stat(r.stat)
			t = "🎲 " + t
			b.text = "%s   [%s %+d · DD %d]" % [t, r.stat, bonus, int(r.dc)]
			var st = UI.btn_box("normal")
			st.border_color = Color(0.7, 0.45, 1.0, 0.8)
			b.add_theme_stylebox_override("normal", st)
		else:
			b.text = t
		var idx = i
		b.pressed.connect(func():
			Sfx.play("ui", 0.5)
			if dlg_text.visible_ratio < 1.0:
				_finish_typing()
				return
			Game.story.choose(idx))
		dlg_choices.add_child(b)

func _finish_typing() -> void:
	if _type_tw: _type_tw.kill()
	dlg_text.visible_ratio = 1.0

func hide_dialogue() -> void:
	dlg_root.visible = false
	_set_hud_visible(true)

func _set_hud_visible(on: bool) -> void:
	for n in [controls, status_panel, minimap, menu_btn, interact_lbl, zone_lbl]:
		n.visible = on

func show_roll(r: Dictionary, cb: Callable) -> void:
	dice.roll(r, cb)

func open_shop() -> void:
	menu.open("shop")

func open_menu() -> void:
	if Game.story.in_dialogue or (Game.player and Game.player.dead): return
	menu.open("journal")

func boss_bar(b: Node) -> void:
	boss_ref = b
	boss_panel.visible = b != null
	if b:
		boss_name.text = b.data.get("name", "")
		_boss_shown = 1.0

func death_fade(on: bool) -> void:
	var tw = create_tween()
	tw.tween_property(fade, "color:a", 0.82 if on else 0.0, 1.2)

func show_toast(t: String, kind: String = "info") -> void:
	var p = PanelContainer.new()
	var col = {"info": Color(0.06, 0.07, 0.1, 0.85), "item": Color(0.12, 0.09, 0.03, 0.88), "quest": Color(0.05, 0.08, 0.12, 0.9),
		"level": Color(0.12, 0.1, 0.02, 0.9), "bad": Color(0.16, 0.03, 0.04, 0.9), "secret": Color(0.1, 0.03, 0.14, 0.92)}.get(kind, Color(0.06, 0.07, 0.1, 0.85))
	var sb = UI.panel_box(col, 14, 1)
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	if kind == "level": sb.border_color = UI.GOLD
	if kind == "secret": sb.border_color = UI.PURPLE
	p.add_theme_stylebox_override("panel", sb)
	var l = UI.label(t, 20 if kind != "level" else 26, UI.GOLD if kind in ["level", "quest"] else UI.TEXT, UI.font_bold)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	p.add_child(l)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.modulate.a = 0.0
	toast_box.add_child(p)
	while toast_box.get_child_count() > 4:
		toast_box.get_child(0).free()
	var tw = p.create_tween()
	tw.tween_property(p, "modulate:a", 1.0, 0.25)
	tw.tween_interval(3.2)
	tw.tween_property(p, "modulate:a", 0.0, 0.6)
	tw.tween_callback(p.queue_free)
	if kind == "level": Game.vibrate(40)

func _talent(id: String) -> void:
	var t = DB.talent(id)
	if talent_panel and is_instance_valid(talent_panel): talent_panel.queue_free()
	talent_panel = PanelContainer.new()
	var sb = UI.panel_box(Color(0.07, 0.04, 0.1, 0.94), 20, 2)
	sb.border_color = UI.PURPLE
	talent_panel.add_theme_stylebox_override("panel", sb)
	talent_panel.anchor_left = 0.5
	talent_panel.anchor_right = 0.5
	talent_panel.offset_left = -300
	talent_panel.offset_right = 300
	talent_panel.offset_top = 300
	talent_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var v = VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	talent_panel.add_child(v)
	var a = UI.label("✦ TALENT CACHÉ RÉVÉLÉ ✦", 17, Color(0.8, 0.6, 1.0), UI.font_bold)
	a.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(a)
	var n = UI.title(t.get("name", id), 34)
	n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(n)
	var d = UI.label(t.get("desc", ""), 20)
	d.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(d)
	root.add_child(talent_panel)
	talent_panel.scale = Vector2(0.8, 0.8)
	talent_panel.pivot_offset = Vector2(300, 60)
	talent_panel.modulate.a = 0.0
	var tw = talent_panel.create_tween()
	tw.set_parallel(true)
	tw.tween_property(talent_panel, "modulate:a", 1.0, 0.4)
	tw.tween_property(talent_panel, "scale", Vector2.ONE, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.chain().tween_interval(3.5)
	tw.chain().tween_property(talent_panel, "modulate:a", 0.0, 0.8)
	tw.chain().tween_callback(talent_panel.queue_free)
	Game.vibrate(60)

# ------------------------------------------------------------------ Rafraîchissement
func _refresh_status() -> void:
	if Game.state.is_empty(): return
	var st = Game.state
	name_label.text = Game.first_name()
	lvl_label.text = "Niv. %d" % st.level
	gold_label.text = "%d or" % st.gold
	xp_fill.size.x = 330.0 * clamp(float(st.xp) / Game.xp_needed(), 0.0, 1.0)
	var mh = Game.max_hp()
	hp_label.text = "%d / %d" % [int(st.hp), int(mh)]
	hp_fill.size.x = 330.0 * clamp(float(st.hp) / mh, 0.0, 1.0)
	hp_fill.color = Color(0.55, 0.15, 0.6) if Game.flag("pacte") else Color(0.85, 0.18, 0.2)
	controls.queue_redraw()

func _refresh_objective() -> void:
	if Game.state.is_empty(): return
	obj_label.text = "◆ " + DB.stage_info(Game.state.stage).obj

func _process(delta: float) -> void:
	if Game.state.is_empty() or Game.player == null: return
	var st = Game.state
	var ratio = clamp(float(st.hp) / Game.max_hp(), 0.0, 1.0)
	_hp_shown = move_toward(_hp_shown, ratio, delta * 0.5) if _hp_shown > ratio else ratio
	hp_ghost.size.x = 330.0 * _hp_shown
	hp_fill.size.x = 330.0 * ratio
	hp_label.text = "%d / %d" % [int(st.hp), int(Game.max_hp())]
	if boss_ref:
		if is_instance_valid(boss_ref):
			var br = clamp(boss_ref.hp / boss_ref.max_hp, 0.0, 1.0)
			_boss_shown = move_toward(_boss_shown, br, delta * 0.3) if _boss_shown > br else br
			boss_fill.size.x = 660.0 * br
			boss_ghost.size.x = 660.0 * _boss_shown
		else:
			boss_bar(null)
	# mini-carte
	if Game.world and Game.world.map_tex:
		var p = Game.player.global_position
		minimap_mat.set_shader_parameter("map_t", Game.world.map_tex)
		minimap_mat.set_shader_parameter("fog_t", Game.world.fog_tex)
		minimap_mat.set_shader_parameter("center", Vector2((p.x + 128.0) / 256.0, (p.z + 128.0) / 256.0))
		minimap_mat.set_shader_parameter("span", 0.32)
		mm_overlay.queue_redraw()
	fps_label.visible = Game.settings.show_fps
	if fps_label.visible:
		fps_label.text = "%d fps" % Engine.get_frames_per_second()
	# entrée joueur
	var pl = Game.player
	var blocked = Game.story.in_dialogue or menu.visible or pl.dead
	if blocked:
		pl.move_input = Vector2.ZERO if not pl.dead else pl.move_input
	else:
		pl.move_input = Vector2(joy_vec.x, -joy_vec.y) if joy_idx >= 0 else Vector2.ZERO
		if attack_hold:
			_atk_rep -= delta
			if _atk_rep <= 0.0:
				_atk_rep = 0.12
				pl.press_attack()
	var it = pl.nearest_interactable() if not blocked else {}
	var ib = _btn("interact")
	if not it.is_empty():
		interact_lbl.visible = true
		interact_lbl.text = it.label
		var bp = _bpos(ib)
		interact_lbl.position = bp + Vector2(-160, -ib.r - 36)
		ib["active"] = true
	else:
		interact_lbl.visible = false
		ib["active"] = false
	controls.queue_redraw()

func _btn(id: String) -> Dictionary:
	for b in buttons:
		if b.id == id: return b
	return {}

# ------------------------------------------------------------------ Dessin
func _draw_controls() -> void:
	if Game.player == null: return
	var pl = Game.player
	var gold = UI.GOLD
	# joystick
	if joy_idx >= 0:
		controls.draw_circle(joy_center, 95, Color(0, 0, 0, 0.25))
		controls.draw_arc(joy_center, 95, 0, TAU, 48, Color(1, 1, 1, 0.35), 3, true)
		controls.draw_circle(joy_center + joy_vec * 70, 42, Color(1, 1, 1, 0.55))
	else:
		var hint = Vector2(170, root.size.y - 170)
		controls.draw_arc(hint, 80, 0, TAU, 48, Color(1, 1, 1, 0.16), 3, true)
		controls.draw_circle(hint, 34, Color(1, 1, 1, 0.12))
	for b in buttons:
		var c = _bpos(b)
		var r = b.r
		var pressed = b.id in held.values()
		var active = true
		var cd = 0.0
		match b.id:
			"skill":
				var k = DB.klass(Game.state["class"])
				var full = k.skill.cd * (0.75 if Game.has_talent("flux_arcanique") else 1.0)
				cd = pl.skill_cd / full
			"roll": cd = pl.roll_cd / 0.9
			"potion": active = Game.item_count("potion") + Game.item_count("grande_potion") > 0
			"interact": active = b.get("active", false)
		if b.id == "interact" and not active: continue
		var bg = Color(0.05, 0.05, 0.08, 0.55)
		if pressed: bg = Color(gold.r, gold.g, gold.b, 0.6)
		controls.draw_circle(c, r, bg)
		controls.draw_arc(c, r, 0, TAU, 56, Color(gold.r, gold.g, gold.b, 0.85 if active else 0.3), 3.0, true)
		if cd > 0.0:
			controls.draw_circle(c, r - 3, Color(0, 0, 0, 0.45))
			controls.draw_arc(c, r - 6, -PI / 2, -PI / 2 + TAU * (1.0 - cd), 48, Color(1, 1, 1, 0.8), 5.0, true)
		_draw_icon(b.icon, c, r, active and cd <= 0.0)
		if b.id == "potion":
			var n = Game.item_count("potion") + Game.item_count("grande_potion")
			controls.draw_string(UI.font_bold, c + Vector2(r * 0.35, r * 0.95), str(n), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1, 1, 1))
		if b.label != "" and b.id in ["skill", "roll"]:
			controls.draw_string(UI.font_bold, c + Vector2(-80, r + 22), b.label, HORIZONTAL_ALIGNMENT_CENTER, 160, 15, Color(1, 1, 1, 0.75))

func _draw_icon(icon: String, c: Vector2, r: float, on: bool) -> void:
	var col = Color(1, 1, 1, 0.95 if on else 0.4)
	var s = r * 0.42
	match icon:
		"atk":
			var wt = DB.weapon_type(Game.state.weapon, Game.state["class"])
			if wt == "bow":
				controls.draw_arc(c + Vector2(s * 0.4, 0), s * 1.1, PI * 0.6, PI * 1.4, 20, col, 4, true)
				controls.draw_line(c + Vector2(-s, 0), c + Vector2(s * 1.1, 0), col, 3)
				controls.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 1.2, 0), c + Vector2(-s * 0.7, -s * 0.25), c + Vector2(-s * 0.7, s * 0.25)]), col)
			elif wt == "staff":
				controls.draw_line(c + Vector2(-s, s), c + Vector2(s * 0.6, -s * 0.6), col, 5)
				controls.draw_circle(c + Vector2(s * 0.7, -s * 0.7), s * 0.35, Color(0.6, 0.8, 1.0, col.a))
			else:
				controls.draw_line(c + Vector2(-s, s), c + Vector2(s, -s), col, 7)
				controls.draw_line(c + Vector2(-s * 0.9, s * 0.2), c + Vector2(-s * 0.2, s * 0.9), col, 5)
		"skill":
			var pts = PackedVector2Array()
			for i in 10:
				var a = -PI / 2 + i * TAU / 10.0
				var rr = s * (1.0 if i % 2 == 0 else 0.45)
				pts.append(c + Vector2(cos(a), sin(a)) * rr)
			controls.draw_colored_polygon(pts, Color(1.0, 0.8, 0.4, col.a))
		"roll":
			controls.draw_arc(c, s * 0.9, -PI * 0.2, PI * 1.3, 24, col, 4, true)
			var tip = c + Vector2(cos(-PI * 0.2), sin(-PI * 0.2)) * s * 0.9
			controls.draw_colored_polygon(PackedVector2Array([tip + Vector2(-8, -6), tip + Vector2(8, -2), tip + Vector2(0, 10)]), col)
		"potion":
			controls.draw_circle(c + Vector2(0, s * 0.25), s * 0.7, Color(0.9, 0.2, 0.3, col.a))
			controls.draw_rect(Rect2(c + Vector2(-s * 0.22, -s * 0.9), Vector2(s * 0.44, s * 0.6)), Color(0.9, 0.85, 0.8, col.a))
		"hand":
			controls.draw_circle(c, s * 0.55, Color(1, 1, 1, 0.0))
			controls.draw_arc(c, s * 0.75, 0, TAU, 24, col, 4, true)
			controls.draw_circle(c, s * 0.25, col)

func _draw_minimap_marks() -> void:
	var sz = mm_overlay.size
	var ctr = sz / 2.0
	var p = Game.player.global_position
	var span = 0.32 * 256.0
	var to_px = func(w: Vector3) -> Vector2:
		return ctr + Vector2(w.x - p.x, w.z - p.z) / span * sz.x
	# objectif
	var tgt = DB.stage_info(Game.state.stage).get("target", "")
	if tgt != "":
		var tp = to_px.call(DB.place(tgt))
		var d = tp - ctr
		var maxr = sz.x * 0.42
		if d.length() > maxr: tp = ctr + d.normalized() * maxr
		var pulse = 0.6 + 0.4 * sin(Time.get_ticks_msec() * 0.006)
		mm_overlay.draw_circle(tp, 7, Color(1.0, 0.8, 0.3, pulse))
		mm_overlay.draw_arc(tp, 10, 0, TAU, 20, Color(0, 0, 0, 0.6), 2, true)
	# PNJ avec nouvelle
	if Game.world:
		for id in Game.world.npcs:
			var n = Game.world.npcs[id]
			if n.visible and Game.story.has_news(id):
				var np = to_px.call(n.global_position)
				if (np - ctr).length() < sz.x * 0.45:
					mm_overlay.draw_string(UI.font_bold, np + Vector2(-4, 6), "!", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, UI.GOLD)
		for e in Game.world.enemies:
			if is_instance_valid(e) and e.is_aggro():
				var ep = to_px.call(e.global_position)
				if (ep - ctr).length() < sz.x * 0.45:
					mm_overlay.draw_circle(ep, 3.5, Color(1, 0.3, 0.3))
	# joueur (flèche orientée)
	var f = Game.player.facing
	var dir = Vector2(-sin(f), -cos(f))
	var side = Vector2(-dir.y, dir.x)
	mm_overlay.draw_colored_polygon(PackedVector2Array([ctr + dir * 10, ctr - dir * 6 + side * 6, ctr - dir * 3, ctr - dir * 6 - side * 6]), Color(1, 1, 1))

# ------------------------------------------------------------------ Entrées tactiles
func _input(event: InputEvent) -> void:
	if Game.player == null or Game.state.is_empty(): return
	if Game.story.in_dialogue or menu.visible or dice.visible:
		_release_all()
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_touch_down(event.index, event.position)
		else:
			_touch_up(event.index)
	elif event is InputEventScreenDrag:
		if event.index == joy_idx:
			var v = (event.position - joy_center) / 70.0
			if v.length() > 1.0:
				# le centre suit le doigt (joystick flottant)
				joy_center = event.position - v.normalized() * 70.0
				v = v.normalized()
			joy_vec = v
		elif event.index == cam_idx:
			Game.player.cam_drag(event.position - cam_last)
			cam_last = event.position

func _touch_down(idx: int, pos: Vector2) -> void:
	# ignorer les zones d’interface (mini-carte, menu)
	if pos.x > root.size.x - 240 and pos.y < 270: return
	for b in buttons:
		if b.id == "interact" and not b.get("active", false): continue
		if pos.distance_to(_bpos(b)) <= b.r * 1.15:
			held[idx] = b.id
			_press(b.id)
			get_viewport().set_input_as_handled()
			return
	if pos.x < root.size.x * 0.42 and joy_idx < 0:
		joy_idx = idx
		joy_center = pos
		joy_vec = Vector2.ZERO
	elif cam_idx < 0:
		cam_idx = idx
		cam_last = pos

func _touch_up(idx: int) -> void:
	if held.has(idx):
		if held[idx] == "attack": attack_hold = false
		held.erase(idx)
	if idx == joy_idx:
		joy_idx = -1
		joy_vec = Vector2.ZERO
	if idx == cam_idx:
		cam_idx = -1

func _release_all() -> void:
	held.clear()
	attack_hold = false
	joy_idx = -1
	cam_idx = -1
	joy_vec = Vector2.ZERO

func _press(id: String) -> void:
	var pl = Game.player
	match id:
		"attack":
			attack_hold = true
			_atk_rep = 0.12
			pl.press_attack()
		"skill": pl.press_skill()
		"roll": pl.press_roll()
		"potion": pl.press_potion()
		"interact": pl.press_interact()
	Game.vibrate(12)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_ESCAPE or event.keycode == KEY_TAB:
			if menu.visible: menu.close()
			else: open_menu()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if menu.visible: menu.close()
		elif not Game.story.in_dialogue: open_menu()
