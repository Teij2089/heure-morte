## Lancer de d20 en 3D (SubViewport) avec résultat, modificateurs et critiques.
extends Control

const UI = preload("res://scripts/ui/ui_theme.gd")

var vp: SubViewport
var die: MeshInstance3D
var light: OmniLight3D
var num: Label
var detail: Label
var verdict: Label
var _cb: Callable
var _spin := Vector3.ZERO
var _rolling := false
var _t := 0.0
var _can_close := false
var _tweens: Array = []

func _ready() -> void:
	UI.full_rect(self)
	visible = false
	mouse_filter = Control.MOUSE_FILTER_STOP
	process_mode = Node.PROCESS_MODE_ALWAYS
	var bg = UI.full_rect(ColorRect.new())
	bg.color = Color(0.01, 0.01, 0.03, 0.72)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bg)
	var svc = SubViewportContainer.new()
	svc.stretch = true
	svc.anchor_left = 0.5; svc.anchor_right = 0.5; svc.anchor_top = 0.5; svc.anchor_bottom = 0.5
	svc.offset_left = -190; svc.offset_right = 190; svc.offset_top = -250; svc.offset_bottom = 130
	svc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(svc)
	vp = SubViewport.new()
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	svc.add_child(vp)
	var cam = Camera3D.new()
	cam.position = Vector3(0, 0, 4.2)
	cam.fov = 40
	vp.add_child(cam)
	var dl = DirectionalLight3D.new()
	dl.rotation_degrees = Vector3(-40, 30, 0)
	dl.light_energy = 1.4
	vp.add_child(dl)
	light = OmniLight3D.new()
	light.position = Vector3(0, 0, 2.5)
	light.omni_range = 6
	light.light_energy = 2.0
	light.light_color = Color(0.7, 0.5, 1.0)
	vp.add_child(light)
	var env = WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_CLEAR_COLOR
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(0.35, 0.3, 0.45)
	vp.add_child(env)
	die = MeshInstance3D.new()
	die.mesh = _icosa()
	var m = StandardMaterial3D.new()
	m.albedo_color = Color(0.42, 0.2, 0.75)
	m.metallic = 0.3
	m.roughness = 0.35
	m.rim_enabled = true
	m.rim = 0.6
	die.material_override = m
	vp.add_child(die)
	var edges = MeshInstance3D.new()
	edges.mesh = _icosa(1.02, true)
	var em = StandardMaterial3D.new()
	em.albedo_color = Color(1.0, 0.8, 0.4)
	em.emission_enabled = true
	em.emission = Color(1.0, 0.75, 0.3)
	em.emission_energy_multiplier = 1.5
	edges.material_override = em
	die.add_child(edges)
	num = UI.title("", 92)
	num.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	num.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	num.anchor_left = 0.5; num.anchor_right = 0.5; num.anchor_top = 0.5; num.anchor_bottom = 0.5
	num.offset_left = -150; num.offset_right = 150; num.offset_top = -120; num.offset_bottom = 0
	num.add_theme_color_override("font_color", Color(1, 1, 1))
	num.add_theme_color_override("font_outline_color", Color(0.1, 0.02, 0.2))
	num.add_theme_constant_override("outline_size", 14)
	add_child(num)
	verdict = UI.title("", 44)
	verdict.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	verdict.anchor_left = 0; verdict.anchor_right = 1; verdict.anchor_top = 0.5; verdict.anchor_bottom = 0.5
	verdict.offset_top = 140
	add_child(verdict)
	detail = UI.label("", 22, UI.DIM, UI.font_bold)
	detail.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	detail.anchor_left = 0; detail.anchor_right = 1; detail.anchor_top = 0.5; detail.anchor_bottom = 0.5
	detail.offset_top = 200
	add_child(detail)
	gui_input.connect(func(ev):
		if _can_close and ((ev is InputEventMouseButton and ev.pressed) or (ev is InputEventScreenTouch and ev.pressed)):
			_close())

## Icosaèdre à facettes plates (ou ses arêtes en fines barres si edges = true)
func _icosa(r := 1.0, edges := false) -> ArrayMesh:
	var t = (1.0 + sqrt(5.0)) / 2.0
	var v = [Vector3(-1, t, 0), Vector3(1, t, 0), Vector3(-1, -t, 0), Vector3(1, -t, 0), Vector3(0, -1, t), Vector3(0, 1, t),
		Vector3(0, -1, -t), Vector3(0, 1, -t), Vector3(t, 0, -1), Vector3(t, 0, 1), Vector3(-t, 0, -1), Vector3(-t, 0, 1)]
	for i in v.size(): v[i] = v[i].normalized() * r
	var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
		[3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	if not edges:
		for tri in f:
			var a = v[tri[0]]; var b = v[tri[1]]; var c = v[tri[2]]
			var n = (b - a).cross(c - a).normalized()
			if n.dot(a) < 0: n = -n
			st.set_normal(n)
			# ordre horaire vu de l’extérieur = face avant pour Godot
			if (b - a).cross(c - a).dot(a) > 0:
				st.add_vertex(a); st.add_vertex(c); st.add_vertex(b)
			else:
				st.add_vertex(a); st.add_vertex(b); st.add_vertex(c)
	else:
		var done = {}
		for tri in f:
			for k in 3:
				var i0 = tri[k]; var i1 = tri[(k + 1) % 3]
				var key = str(min(i0, i1)) + "_" + str(max(i0, i1))
				if done.has(key): continue
				done[key] = true
				var a = v[i0]; var b = v[i1]
				var mid = (a + b) * 0.5
				var out = mid.normalized() * 0.025
				var side = (b - a).cross(mid).normalized() * 0.022
				var q = [a - side + out, b - side + out, b + side + out, a + side + out]
				st.set_normal(mid.normalized())
				for idx in [0, 2, 1, 0, 3, 2]:
					st.add_vertex(q[idx])
	return st.commit()

func roll(r: Dictionary, cb: Callable) -> void:
	for t in _tweens:
		if t and t.is_valid(): t.kill()
	_tweens.clear()
	_cb = cb
	visible = true
	_can_close = false
	_rolling = true
	_t = 0.0
	num.text = ""
	verdict.text = ""
	detail.text = "Jet %s · difficulté %d" % [_stat_name(r.stat), r.dc]
	_spin = Vector3(randf_range(14, 20), randf_range(12, 18), randf_range(6, 10))
	die.scale = Vector3.ONE * 0.2
	modulate.a = 0.0
	var tw = create_tween()
	tw.set_parallel(true)
	tw.tween_property(self, "modulate:a", 1.0, 0.2)
	tw.tween_property(die, "scale", Vector3.ONE, 0.45).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var seq = create_tween()
	_tweens.append(seq)
	seq.tween_interval(1.25)
	seq.tween_callback(func(): _land(r))

func _stat_name(s: String) -> String:
	return {"FOR": "de Force", "AGI": "d’Agilité", "ESP": "d’Esprit", "CHA": "de Charisme"}.get(s, s)

func _land(r: Dictionary) -> void:
	_rolling = false
	var nat = int(r.nat)
	num.text = str(nat)
	num.scale = Vector2(1.6, 1.6)
	num.pivot_offset = Vector2(150, 60)
	var tw = create_tween()
	tw.tween_property(num, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	var col = UI.GREEN
	match r.outcome:
		"ok":
			verdict.text = "RÉUSSITE CRITIQUE !" if nat == 20 else "Réussite"
			col = UI.GOLD if nat == 20 else UI.GREEN
			Sfx.play("reveal", 0.7)
		"ko":
			verdict.text = "Échec"
			col = UI.RED
			Sfx.play("hurt", 0.4)
		"crit":
			verdict.text = "ÉCHEC CRITIQUE"
			col = Color(1.0, 0.15, 0.15)
			Sfx.play("explosion", 0.5)
			Game.vibrate(150)
	verdict.add_theme_color_override("font_color", col)
	light.light_color = col
	var extra = ""
	for n in r.notes: extra += "  ·  " + n
	detail.text = "%d (dé) %+d = %d   contre %d%s" % [nat, int(r.bonus), int(r.total), int(r.dc), "" if r.notes.size() <= 1 else ""]
	if r.notes.size() > 1:
		detail.text += "\n" + ", ".join(r.notes)
	var t2 = create_tween()
	_tweens.append(t2)
	t2.tween_interval(0.5)
	t2.tween_callback(func(): _can_close = true)
	t2.tween_interval(1.6)
	t2.tween_callback(_close)

func _close() -> void:
	if not visible: return
	_can_close = false
	visible = false
	if _cb.is_valid():
		var c = _cb
		_cb = Callable()
		c.call()

func _process(delta: float) -> void:
	if not visible: return
	_t += delta
	if _rolling:
		var k = clamp(1.0 - _t / 1.25, 0.08, 1.0)
		die.rotation += _spin * delta * k
		die.position.y = abs(sin(_t * 7.0)) * 0.35 * k
	else:
		die.rotation = die.rotation.lerp(Vector3(0.36, 0.0, 0.0), 1.0 - exp(-delta * 8.0))
		die.position.y = lerp(die.position.y, 0.0, 1.0 - exp(-delta * 8.0))
