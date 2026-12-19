## Menu pause : Journal, Inventaire, Héros (talents/secret), Carte, Options. Et la boutique.
extends Control

const UI = preload("res://scripts/ui/ui_theme.gd")
const MINIMAP_SH = preload("res://shaders/minimap.gdshader")

var tabs_box: HBoxContainer
var content: Control
var title: Label
var tab := "journal"
var tab_buttons := {}

func _ready() -> void:
	UI.full_rect(self)
	visible = false
	process_mode = Node.PROCESS_MODE_ALWAYS
	mouse_filter = Control.MOUSE_FILTER_STOP
	var bg = UI.full_rect(ColorRect.new())
	bg.color = Color(0.01, 0.01, 0.02, 0.7)
	add_child(bg)
	var panel = PanelContainer.new()
	panel.add_theme_stylebox_override("panel", UI.panel_box(Color(0.05, 0.055, 0.08, 0.97), 24, 2))
	UI.full_rect(panel)
	panel.offset_left = 50; panel.offset_right = -50; panel.offset_top = 30; panel.offset_bottom = -30
	add_child(panel)
	var v = VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	panel.add_child(v)
	var top = HBoxContainer.new()
	top.add_theme_constant_override("separation", 10)
	v.add_child(top)
	title = UI.title("", 32)
	title.custom_minimum_size = Vector2(230, 0)
	top.add_child(title)
	tabs_box = HBoxContainer.new()
	tabs_box.add_theme_constant_override("separation", 6)
	tabs_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(tabs_box)
	for t in [["journal", "Journal"], ["inv", "Inventaire"], ["hero", "Héros"], ["map", "Carte"], ["options", "Options"]]:
		var b = UI.button(t[1], func(): _show(t[0]), 120)
		b.add_theme_font_size_override("font_size", 19)
		b.custom_minimum_size = Vector2(130, 50)
		tabs_box.add_child(b)
		tab_buttons[t[0]] = b
	var close = UI.gold_button("Reprendre", close, 170)
	close.custom_minimum_size = Vector2(170, 50)
	close.add_theme_font_size_override("font_size", 20)
	top.add_child(close)
	content = Control.new()
	content.size_flags_vertical = Control.SIZE_EXPAND_FILL
	content.clip_contents = true
	v.add_child(content)

func open(which: String) -> void:
	visible = true
	get_tree().paused = true
	if Game.hud: Game.hud._release_all()
	tabs_box.visible = which != "shop"
	_show(which)

func close() -> void:
	visible = false
	get_tree().paused = false
	Game.save_game()

func _show(t: String) -> void:
	tab = t
	for k in tab_buttons:
		var b: Button = tab_buttons[k]
		if k == t:
			b.add_theme_stylebox_override("normal", UI.btn_box("hover"))
			b.add_theme_color_override("font_color", UI.GOLD)
		else:
			b.remove_theme_stylebox_override("normal")
			b.remove_theme_color_override("font_color")
	for c in content.get_children(): c.queue_free()
	match t:
		"journal": title.text = "Journal"; _journal()
		"inv": title.text = "Inventaire"; _inventory()
		"hero": title.text = Game.first_name(); _hero()
		"map": title.text = "Carte"; _map()
		"options": title.text = "Options"; _options()
		"shop": title.text = "Sylas"; _shop()

func _scroll() -> VBoxContainer:
	var sc = UI.full_rect(ScrollContainer.new())
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	content.add_child(sc)
	var v = VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 10)
	sc.add_child(v)
	return v

func _card(parent: Control, bg := Color(1, 1, 1, 0.04)) -> VBoxContainer:
	var p = PanelContainer.new()
	var sb = UI.panel_box(bg, 14, 0)
	sb.shadow_size = 0
	sb.content_margin_top = 10; sb.content_margin_bottom = 10
	p.add_theme_stylebox_override("panel", sb)
	parent.add_child(p)
	var v = VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	p.add_child(v)
	return v

func _wrap(t: String, size := 19, col := UI.TEXT) -> Label:
	var l = UI.label(t, size, col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size = Vector2(300, 0)
	return l

# ------------------------------------------------------------------ Journal
func _journal() -> void:
	var v = _scroll()
	var q = _card(v, Color(0.96, 0.74, 0.36, 0.08))
	q.add_child(UI.label(DB.quest_name(), 24, UI.GOLD, UI.font_title))
	q.add_child(_wrap("◆ " + DB.stage_info(Game.state.stage).obj, 21))
	q.add_child(UI.label("Temps de jeu : %s · Morts : %d" % [UI.fmt_time(Game.state.time), Game.state.deaths], 16, UI.DIM))
	var j = Game.state.journal
	for i in range(j.size() - 1, -1, -1):
		var c = _card(v)
		c.add_child(UI.label(j[i].t, 19, UI.GOLD, UI.font_bold))
		c.add_child(_wrap(j[i].x, 18, Color(0.85, 0.84, 0.8)))

# ------------------------------------------------------------------ Inventaire
func _inventory() -> void:
	var h = HBoxContainer.new()
	UI.full_rect(h)
	h.add_theme_constant_override("separation", 16)
	content.add_child(h)
	for col in 2:
		var sc = ScrollContainer.new()
		sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		h.add_child(sc)
		var v = VBoxContainer.new()
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.add_theme_constant_override("separation", 8)
		sc.add_child(v)
		if col == 0: _weapons_list(v)
		else: _items_list(v)

func _weapons_list(v: VBoxContainer) -> void:
	v.add_child(UI.label("Armes", 22, UI.GOLD, UI.font_title))
	var st = Game.state
	for wid in st.weapons:
		var w = DB.weapon(wid)
		var c = _card(v, Color(0.96, 0.74, 0.36, 0.1) if wid == st.weapon else Color(1, 1, 1, 0.04))
		var row = HBoxContainer.new()
		c.add_child(row)
		var info = VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(info)
		var lvl = int(st.weapon_lvl.get(wid, 0))
		var nm = w.get("name", wid) + (" +%d" % lvl if lvl > 0 else "")
		info.add_child(UI.label(nm, 20, w.get("color", UI.TEXT).lightened(0.3) if w.get("cursed", false) else UI.TEXT, UI.font_bold))
		var tname = {"sword": "Épée", "axe": "Hache", "hammer": "Marteau", "mace": "Masse", "daggers": "Dagues", "bow": "Arc", "staff": "Bâton", "any": "Change de forme"}.get(w.get("type", ""), "")
		info.add_child(UI.label("%s · Dégâts %d%s" % [tname, int(w.get("dmg", 0) * (1.0 + 0.15 * lvl)), "  · MAUDITE" if w.get("cursed", false) else ""], 16, UI.RED if w.get("cursed", false) else UI.DIM))
		if w.has("desc"): info.add_child(_wrap(w.desc, 15, UI.DIM))
		if wid == st.weapon:
			row.add_child(UI.label("Équipée", 17, UI.GOLD, UI.font_bold))
		elif DB.can_use_weapon(wid, st["class"]):
			var b = UI.button("Équiper", func():
				Game.story.equip_weapon(wid)
				_show("inv"), 120)
			b.custom_minimum_size = Vector2(120, 46)
			row.add_child(b)
		else:
			row.add_child(UI.label("Classe incompatible", 15, UI.DIM))

func _items_list(v: VBoxContainer) -> void:
	v.add_child(UI.label("Objets", 22, UI.GOLD, UI.font_title))
	var st = Game.state
	if st.inv.is_empty():
		v.add_child(UI.label("Sac vide.", 18, UI.DIM))
	for id in st.inv:
		var it = DB.item(id)
		var c = _card(v, Color(0.6, 0.4, 1.0, 0.08) if it.get("cursed", false) else Color(1, 1, 1, 0.04))
		var row = HBoxContainer.new()
		c.add_child(row)
		var info = VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(info)
		var cnt = int(st.inv[id])
		info.add_child(UI.label(it.get("name", id) + (" ×%d" % cnt if cnt > 1 else ""), 20, UI.TEXT, UI.font_bold))
		info.add_child(_wrap(it.get("desc", ""), 15, UI.DIM))
		match it.get("kind", ""):
			"use":
				var b = UI.button("Utiliser", func():
					if Game.story.use_potion(id): _show("inv"), 120)
				b.custom_minimum_size = Vector2(120, 46)
				b.disabled = float(st.hp) >= Game.max_hp()
				row.add_child(b)
			"trinket":
				if st.trinket == id:
					row.add_child(UI.label("Porté", 17, UI.GOLD, UI.font_bold))
				else:
					var b2 = UI.button("Porter", func():
						if Game.story.equip_trinket(id): _show("inv")
						else: Game.emit_signal("toast", "L’anneau maudit refuse de quitter ton doigt.", "bad"), 120)
					b2.custom_minimum_size = Vector2(120, 46)
					row.add_child(b2)

# ------------------------------------------------------------------ Héros
func _hero() -> void:
	var v = _scroll()
	var st = Game.state
	var h = DB.hero(st.hero)
	var k = DB.klass(st["class"])
	var c = _card(v, Color(0.96, 0.74, 0.36, 0.08))
	c.add_child(UI.label("%s — %s" % [h.name, h.title], 24, UI.GOLD, UI.font_title))
	c.add_child(UI.label("%s · niveau %d · %d / %d PV · XP %d / %d" % [k.name, st.level, int(st.hp), int(Game.max_hp()), st.xp, Game.xp_needed()], 18))
	var stats = ""
	for s in ["FOR", "AGI", "ESP", "CHA"]:
		stats += "%s %+d     " % [s, Game.stat(s)]
	c.add_child(UI.label(stats, 19, UI.TEXT, UI.font_bold))
	c.add_child(UI.label("Compétence : %s — %s" % [k.skill.name, k.skill.desc], 16, UI.DIM))
	if Game.flag("pacte"):
		c.add_child(UI.label("Marqué par le pacte de la Veuve : −30 % de vie maximale.", 16, UI.PURPLE))
	var sc = _card(v, Color(0.6, 0.4, 1.0, 0.07))
	sc.add_child(UI.label("Secret", 20, UI.PURPLE, UI.font_title))
	if st.secret:
		sc.add_child(UI.label(h.secret_title, 19, UI.TEXT, UI.font_bold))
		sc.add_child(_wrap(h.secret, 17, Color(0.85, 0.84, 0.8)))
	else:
		sc.add_child(_wrap("Quelque chose, dans le passé de %s, attend d’être révélé…" % h.name.split(" ")[0], 17, UI.DIM))
	var tc = _card(v)
	tc.add_child(UI.label("Talents", 20, UI.GOLD, UI.font_title))
	var all = k.talents.duplicate()
	all.append(h.talent)
	for i in all.size():
		var tid = all[i]
		var t = DB.talent(tid)
		if Game.has_talent(tid):
			tc.add_child(UI.label("✦ " + t.name, 18, UI.TEXT, UI.font_bold))
			tc.add_child(_wrap("    " + t.desc, 16, UI.DIM))
		else:
			var hint = ("révélé au niveau %d" % DB.TALENTS.LEVELS[i]) if i < k.talents.size() else "révélé par l’histoire"
			tc.add_child(UI.label("✧ Talent caché — " + hint, 17, Color(0.5, 0.5, 0.55)))
	if st.allies.size() > 0:
		var ac = _card(v)
		ac.add_child(UI.label("Alliés", 20, UI.GOLD, UI.font_title))
		for a in st.allies:
			ac.add_child(UI.label("• " + {"ysolde": "Ysolde, la chasseuse", "corvin": "Corvin, le Corbeau"}.get(a, a), 18))

# ------------------------------------------------------------------ Carte
func _map() -> void:
	if Game.world == null: return
	var h = HBoxContainer.new()
	UI.full_rect(h)
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	h.add_theme_constant_override("separation", 24)
	content.add_child(h)
	var tr = TextureRect.new()
	var white = Image.create(4, 4, false, Image.FORMAT_RGBA8)
	white.fill(Color(1, 1, 1))
	tr.texture = ImageTexture.create_from_image(white)
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.custom_minimum_size = Vector2(540, 540)
	tr.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var m = ShaderMaterial.new()
	m.shader = MINIMAP_SH
	m.set_shader_parameter("map_t", Game.world.map_tex)
	m.set_shader_parameter("fog_t", Game.world.fog_tex)
	m.set_shader_parameter("center", Vector2(0.5, 0.5))
	m.set_shader_parameter("span", 1.0)
	m.set_shader_parameter("round_mask", false)
	tr.material = m
	h.add_child(tr)
	var ov = UI.full_rect(Control.new())
	tr.add_child(ov)
	ov.draw.connect(func():
		var sz = ov.size
		var conv = func(w: Vector3) -> Vector2: return Vector2((w.x + 128.0) / 256.0, (w.z + 128.0) / 256.0) * sz
		var tgt = DB.stage_info(Game.state.stage).get("target", "")
		if tgt != "":
			ov.draw_circle(conv.call(DB.place(tgt)), 9, Color(1.0, 0.8, 0.3))
			ov.draw_arc(conv.call(DB.place(tgt)), 14, 0, TAU, 24, Color(1.0, 0.8, 0.3, 0.6), 2, true)
		var p = Game.player.global_position
		var pp = conv.call(p)
		var f = Game.player.facing
		var dir = Vector2(-sin(f), -cos(f))
		var side = Vector2(-dir.y, dir.x)
		ov.draw_colored_polygon(PackedVector2Array([pp + dir * 13, pp - dir * 8 + side * 8, pp - dir * 4, pp - dir * 8 - side * 8]), Color(1, 1, 1))
		for z in DB.LAYOUT.ZONES:
			var zp = Vector3(z.pos.x, 0, z.pos.y)
			var fx = int((z.pos.x + 128.0) / 4.0)
			var fz = int((z.pos.y + 128.0) / 4.0)
			var idx = clampi(fz, 0, 63) * Game.MAP_RES + clampi(fx, 0, 63)
			if Game.map_fog[idx] > 0:
				var sp = conv.call(zp)
				ov.draw_string(UI.font_bold, sp + Vector2(-90, 0), z.name, HORIZONTAL_ALIGNMENT_CENTER, 180, 15, Color(1, 1, 1, 0.9)))
	var leg = VBoxContainer.new()
	leg.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	leg.add_theme_constant_override("separation", 8)
	h.add_child(leg)
	leg.add_child(UI.label("Vallée de Valombre", 24, UI.GOLD, UI.font_title))
	leg.add_child(UI.label("▲  Toi", 18))
	leg.add_child(UI.label("●  Objectif actuel", 18, Color(1.0, 0.8, 0.3)))
	var n = 0
	for b in Game.map_fog: if b > 0: n += 1
	leg.add_child(UI.label("Exploré : %d %%" % int(100.0 * n / Game.map_fog.size()), 18, UI.DIM))

# ------------------------------------------------------------------ Options
func _options() -> void:
	var v = _scroll()
	var s = Game.settings
	var c = _card(v)
	c.add_child(UI.label("Qualité graphique", 20, UI.GOLD, UI.font_bold))
	var row = HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	c.add_child(row)
	for q in [[0, "Économie"], [1, "Équilibrée"], [2, "Belle"]]:
		var b = UI.button(q[1], func():
			s.quality = q[0]
			Game.save_settings()
			if Game.main: Game.main.apply_quality()
			_show("options"), 170)
		if int(s.quality) == q[0]:
			b.add_theme_stylebox_override("normal", UI.btn_box("hover"))
			b.add_theme_color_override("font_color", UI.GOLD)
		row.add_child(b)
	c.add_child(UI.label("Économie : 30–60 fps sur petits téléphones. Belle : ombres fines, herbe dense, halo.", 15, UI.DIM))
	for sl in [["Musique", "music"], ["Effets et ambiance", "sfx"], ["Sensibilité caméra", "cam_sens"]]:
		var cc = _card(v)
		cc.add_child(UI.label(sl[0], 19, UI.TEXT, UI.font_bold))
		var h = HSlider.new()
		h.min_value = 0.0 if sl[1] != "cam_sens" else 0.3
		h.max_value = 1.0 if sl[1] != "cam_sens" else 2.5
		h.step = 0.05
		h.value = float(s[sl[1]])
		h.custom_minimum_size = Vector2(400, 40)
		h.value_changed.connect(func(val):
			s[sl[1]] = val
			Sfx.refresh_volumes()
			Game.save_settings())
		cc.add_child(h)
	var c2 = _card(v)
	for tg in [["Vibrations", "vibration"], ["Afficher les FPS", "show_fps"]]:
		var cb = CheckButton.new()
		cb.text = tg[0]
		cb.button_pressed = bool(s[tg[1]])
		cb.add_theme_font_size_override("font_size", 19)
		cb.toggled.connect(func(on):
			s[tg[1]] = on
			Game.save_settings())
		c2.add_child(cb)
	var c3 = _card(v)
	c3.add_child(UI.label("Valombre v%s · sauvegarde automatique" % Game.VERSION, 16, UI.DIM))
	var q = UI.button("Sauvegarder et revenir au titre", func():
		Game.save_game()
		visible = false
		get_tree().paused = false
		if Game.main: Game.main.back_to_title(), 380)
	c3.add_child(q)

# ------------------------------------------------------------------ Boutique
func _shop() -> void:
	var v = _scroll()
	var st = Game.state
	var head = UI.label("« Tout se vend, tout s’achète. Sauf ma loyauté : elle est gratuite et ne vaut rien. »   ·   Ta bourse : %d or" % st.gold, 18, UI.DIM)
	head.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(head)
	var list: Array = []
	for id in DB.ITEMS.SHOP: list.append(id)
	for wid in DB.WEAPONS.DATA:
		var w = DB.weapon(wid)
		if int(w.get("price", 0)) > 0 and DB.can_use_weapon(wid, st["class"]):
			list.append(wid)
	for id in list:
		var it = DB.item(id)
		var is_w = it.is_empty()
		var d = DB.weapon(id) if is_w else it
		var c = _card(v)
		var row = HBoxContainer.new()
		c.add_child(row)
		var info = VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(info)
		info.add_child(UI.label(d.name, 20, UI.TEXT, UI.font_bold))
		var desc = ("Arme · dégâts %d. " % int(d.dmg) if is_w else "") + d.get("desc", "")
		info.add_child(_wrap(desc, 15, UI.DIM))
		var owned = (is_w and id in st.weapons) or (not is_w and it.kind == "trinket" and id in st.trinkets)
		if owned:
			row.add_child(UI.label("Possédé", 17, UI.DIM))
		else:
			var b = UI.button("%d or" % int(d.price), func():
				if Game.story.buy(id):
					Game.emit_signal("toast", "Acheté : " + d.name, "item")
					_show("shop"), 130)
			b.custom_minimum_size = Vector2(130, 48)
			b.disabled = st.gold < int(d.price)
			row.add_child(b)
