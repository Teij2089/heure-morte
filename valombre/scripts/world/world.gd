## Le monde 3D : terrain, eau, décors, ambiance (ciel, brouillard, heure), PNJ, ennemis, coffres, déclencheurs.
extends Node3D

const T = preload("res://scripts/world/terrain.gd")
const PR = preload("res://scripts/world/props.gd")
const P = preload("res://scripts/gfx/prims.gd")
const MB = preload("res://scripts/gfx/mesh_builder.gd")
const FX = preload("res://scripts/gfx/fx.gd")
const Mat = preload("res://scripts/gfx/mat.gd")
const WM = preload("res://scripts/gfx/weapon_model.gd")
const LAYOUT = preload("res://data/world_layout.gd")
const NPC = preload("res://scripts/actors/npc.gd")
const ENEMY = preload("res://scripts/actors/enemy.gd")

const CHUNK = 32.0

var env: Environment
var sun: DirectionalLight3D
var sky_mat: ShaderMaterial
var body: StaticBody3D
var chunks := {}
var interactables: Array = []
var npcs := {}
var enemies: Array = []
var allies: Array = []
var chests := {}
var braziers := {}
var lights_night: Array = []
var map_img: Image
var map_tex: ImageTexture
var fog_tex: ImageTexture
var fog_img: Image
var zone_name := ""
var time_preset := ""
var gate_body: StaticBody3D = null
var crypt_door: Node3D = null
var crypt_runes: Array = []
var barrier: Node3D = null
var keep_motes: Node3D = null
var built := false
var rng := RandomNumberGenerator.new()
var _zone_t := 0.0
var grave_slots := [Vector3(-18, 0, 52), Vector3(-21, 0, 52), Vector3(-24, 0, 52), Vector3(-18, 0, 56), Vector3(-21, 0, 56), Vector3(-24, 0, 56)]

func ground(x: float, z: float) -> float:
	return T.ground(x, z)

func gpos(v: Vector3, off := 0.0) -> Vector3:
	return Vector3(v.x, T.ground(v.x, v.z) + off, v.z)

# ------------------------------------------------------------------ Construction
func build(progress: Callable) -> void:
	rng.seed = 4242
	FX.quality = int(Game.settings.quality)
	progress.call(0.05, "Le ciel se lève…")
	_setup_env()
	await get_tree().process_frame
	progress.call(0.1, "La terre se forme…")
	T.init()
	await get_tree().process_frame
	T.build_mesh(self)
	body = T.build_collision(self)
	await get_tree().process_frame
	progress.call(0.35, "L’eau coule…")
	_build_water()
	progress.call(0.4, "Le village s’éveille…")
	_build_village()
	await get_tree().process_frame
	progress.call(0.55, "La forêt pousse…")
	_build_nature()
	await get_tree().process_frame
	progress.call(0.7, "Les ruines se dressent…")
	_build_bridges()
	_build_camps()
	_build_keep()
	await get_tree().process_frame
	progress.call(0.82, "L’herbe frémit…")
	_build_grass()
	_commit_chunks()
	await get_tree().process_frame
	progress.call(0.9, "La carte se dessine…")
	map_img = T.map_image()
	_draw_map_marks()
	map_tex = ImageTexture.create_from_image(map_img)
	fog_img = Image.create(Game.MAP_RES, Game.MAP_RES, false, Image.FORMAT_L8)
	fog_tex = ImageTexture.create_from_image(fog_img)
	built = true
	progress.call(1.0, "")

func cb(pos: Vector3) -> MB:
	var key = Vector2i(floor(pos.x / CHUNK), floor(pos.z / CHUNK))
	if not chunks.has(key):
		chunks[key] = MB.new()
	return chunks[key]

func _commit_chunks() -> void:
	var root = Node3D.new()
	root.name = "Props"
	add_child(root)
	for key in chunks:
		var n = Node3D.new()
		root.add_child(n)
		for mi in chunks[key].commit(n):
			mi.visibility_range_end = 150.0
	chunks.clear()

func add_box(pos: Vector3, size: Vector3, yaw := 0.0, parent: Node = null) -> CollisionShape3D:
	var cs = CollisionShape3D.new()
	var s = BoxShape3D.new()
	s.size = size
	cs.shape = s
	cs.transform = Transform3D(Basis(Vector3.UP, yaw), pos)
	(parent if parent else body).add_child(cs)
	return cs

func add_cyl(pos: Vector3, r: float, h: float) -> void:
	var cs = CollisionShape3D.new()
	var s = CylinderShape3D.new()
	s.radius = r
	s.height = h
	cs.shape = s
	cs.position = pos + Vector3(0, h / 2.0, 0)
	body.add_child(cs)

func add_interact(id: String, pos: Vector3, label: String, radius := 2.4, node: Node3D = null) -> void:
	interactables.append({"id": id, "pos": pos, "label": label, "r": radius, "node": node})

func remove_interact(id: String) -> void:
	for i in range(interactables.size() - 1, -1, -1):
		if interactables[i].id == id:
			interactables.remove_at(i)

func get_interact(id: String) -> Dictionary:
	for it in interactables:
		if it.id == id: return it
	return {}

# ------------------------------------------------------------------ Ambiance
func _setup_env() -> void:
	var we = WorldEnvironment.new()
	env = Environment.new()
	var sky = Sky.new()
	sky_mat = ShaderMaterial.new()
	sky_mat.shader = load("res://shaders/sky.gdshader")
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_64
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_white = 6.0
	env.fog_enabled = true
	env.fog_sky_affect = 0.35
	env.glow_enabled = int(Game.settings.quality) >= 1
	env.glow_intensity = 0.7
	env.glow_bloom = 0.08
	env.glow_hdr_threshold = 0.9
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.18
	env.adjustment_contrast = 1.06
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = int(Game.settings.quality) >= 1 or true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = [28.0, 45.0, 60.0][int(Game.settings.quality)]
	sun.shadow_blur = 1.2
	sun.shadow_bias = 0.04
	add_child(sun)
	set_time("jour", true)

const TIMES = {
	"jour": {"rot": Vector3(-38, -140, 0), "sun": Color(1.0, 0.9, 0.75), "e": 1.35, "top": Color(0.26, 0.48, 0.82), "hor": Color(0.85, 0.8, 0.72), "gnd": Color(0.3, 0.32, 0.3),
		"fog": Color(0.66, 0.74, 0.82), "fd": 0.0045, "amb": 0.75, "stars": 0.0, "cl": Color(1, 0.97, 0.94), "night": 0.0},
	"soir": {"rot": Vector3(-11, -105, 0), "sun": Color(1.0, 0.58, 0.32), "e": 1.25, "top": Color(0.2, 0.25, 0.5), "hor": Color(1.0, 0.52, 0.32), "gnd": Color(0.25, 0.18, 0.2),
		"fog": Color(0.78, 0.5, 0.42), "fd": 0.0065, "amb": 0.6, "stars": 0.0, "cl": Color(1.0, 0.7, 0.6), "night": 0.5},
	"nuit": {"rot": Vector3(-40, 60, 0), "sun": Color(0.55, 0.65, 1.0), "e": 0.55, "top": Color(0.015, 0.025, 0.07), "hor": Color(0.07, 0.09, 0.2), "gnd": Color(0.03, 0.03, 0.05),
		"fog": Color(0.07, 0.08, 0.16), "fd": 0.0095, "amb": 0.55, "stars": 1.0, "cl": Color(0.25, 0.28, 0.4), "night": 1.0},
	"aube": {"rot": Vector3(-9, 100, 0), "sun": Color(1.0, 0.72, 0.6), "e": 1.1, "top": Color(0.35, 0.45, 0.7), "hor": Color(1.0, 0.7, 0.62), "gnd": Color(0.3, 0.25, 0.28),
		"fog": Color(0.85, 0.7, 0.7), "fd": 0.005, "amb": 0.7, "stars": 0.0, "cl": Color(1.0, 0.85, 0.85), "night": 0.2},
}

func set_time(preset: String, instant := false) -> void:
	if preset == time_preset or not TIMES.has(preset): return
	time_preset = preset
	var p = TIMES[preset]
	var dur = 0.01 if instant else 4.0
	var tw = create_tween().set_parallel(true)
	tw.tween_property(sun, "rotation_degrees", p.rot, dur)
	tw.tween_property(sun, "light_color", p.sun, dur)
	tw.tween_property(sun, "light_energy", p.e, dur)
	tw.tween_property(env, "fog_light_color", p.fog, dur)
	tw.tween_property(env, "fog_density", p.fd, dur)
	tw.tween_property(env, "ambient_light_energy", p.amb, dur)
	for k in [["top_color", p.top], ["horizon_color", p.hor], ["ground_color", p.gnd], ["sun_color", p.sun], ["stars", p.stars], ["cloud_color", p.cl]]:
		tw.tween_method(func(v): sky_mat.set_shader_parameter(k[0], v), sky_mat.get_shader_parameter(k[0]) if sky_mat.get_shader_parameter(k[0]) != null else k[1], k[1], dur)
	sky_mat.set_shader_parameter("sun_size", 0.03 if preset != "nuit" else 0.05)
	for l in lights_night:
		if is_instance_valid(l):
			tw.tween_property(l, "light_energy", l.get_meta("e", 1.5) * (0.35 + 0.65 * p.night), dur)
	if keep_motes:
		keep_motes.visible = preset == "nuit"

# ------------------------------------------------------------------ Eau
func _build_water() -> void:
	var mat = ShaderMaterial.new()
	mat.shader = load("res://shaders/water.gdshader")
	mat.set_shader_parameter("flow", 0.12)
	var river = MeshInstance3D.new()
	var pm = PlaneMesh.new()
	pm.size = Vector2(256, 34)
	pm.subdivide_width = 64
	pm.subdivide_depth = 6
	river.mesh = pm
	river.material_override = mat
	river.position = Vector3(0, LAYOUT.WATER_Y, -25)
	river.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(river)
	var lake = MeshInstance3D.new()
	var pm2 = PlaneMesh.new()
	pm2.size = Vector2(48, 48)
	pm2.subdivide_width = 12
	pm2.subdivide_depth = 12
	lake.mesh = pm2
	var mat2 = mat.duplicate()
	mat2.set_shader_parameter("flow", 0.0)
	lake.material_override = mat2
	lake.position = Vector3(T.LAKE.x, LAYOUT.WATER_Y, T.LAKE.y)
	lake.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(lake)
	# murs invisibles au bord du monde
	for s in [-1.0, 1.0]:
		add_box(Vector3(s * 112, 20, 0), Vector3(2, 60, 260))
		add_box(Vector3(0, 20, s * 112), Vector3(260, 60, 2))

# ------------------------------------------------------------------ Village
func _house_at(pos2: Vector2, yaw_deg: float, w: float, d: float, h: float, roof: Color, two := false, wall := PR.PLASTER) -> void:
	var pos = gpos(Vector3(pos2.x, 0, pos2.y), -0.15)
	var X = Transform3D(Basis(Vector3.UP, deg_to_rad(yaw_deg)), pos)
	var info = PR.house(cb(pos), X, w, d, h, roof, wall, true, two)
	add_box(pos + Vector3(0, (h + 1.0) / 2.0, 0), Vector3(w + 0.3, h + 1.0, d + 0.3), deg_to_rad(yaw_deg))
	if info.chimney != Vector3.ZERO:
		FX.smoke(self, info.chimney, 1.0)

func _build_village() -> void:
	var houses = [
		[Vector2(-21, 31), 90, 5.5, 4.5, 3.0, 0], [Vector2(21, 37), -90, 5.0, 4.5, 3.0, 1], [Vector2(-10, 50), 180, 6.0, 4.5, 3.2, 2],
		[Vector2(11, 51), 180, 5.0, 4.2, 3.0, 3], [Vector2(25, 24), -100, 5.0, 4.0, 2.8, 2], [Vector2(-27, 15), 70, 5.5, 4.5, 3.0, 1],
		[Vector2(22, 8), -60, 4.8, 4.0, 2.8, 0], [Vector2(-22, 6), 60, 5.0, 4.2, 2.9, 3], [Vector2(30, 44), -120, 4.5, 4.0, 2.7, 0],
	]
	for h in houses:
		_house_at(h[0], h[1], h[2], h[3], h[4], PR.ROOF_COLS[h[5]])
	# auberge (deux étages)
	_house_at(Vector2(17, 19), -40, 8.0, 6.5, 5.2, Color(0.55, 0.22, 0.16), true)
	var sign_p = gpos(Vector3(13.2, 0, 22.8))
	var b = cb(sign_p)
	b.add(P.box(Vector3(0.1, 0.1, 1.2)), P.xf(sign_p + Vector3(0, 3.2, 0), Vector3(0, -40, 0)), PR.BEAM, "cloth")
	b.add(P.box(Vector3(0.9, 0.6, 0.06)), P.xf(sign_p + Vector3(0, 2.75, 0), Vector3(0, -40, 0)), Color(0.5, 0.32, 0.18), "cloth")
	b.add(P.sph(0.2, 0.3, 6, 3), P.xf(sign_p + Vector3(0, 2.75, 0.05), Vector3(0, -40, 0)), Color(0.35, 0.2, 0.15), "cloth")
	# chapelle en pierre + clocher
	var cp = gpos(Vector3(-25, 0, 45), -0.1)
	var CX = Transform3D(Basis(Vector3.UP, deg_to_rad(90)), cp)
	PR.house(cb(cp), CX, 8.0, 5.0, 4.2, Color(0.3, 0.32, 0.38), Color(0.62, 0.6, 0.57), false)
	PR._a(cb(cp), CX, P.box(Vector3(2.0, 8.5, 2.0)), Vector3(-3.0, 4.25, 0), Color(0.6, 0.58, 0.55), "stone")
	PR._a(cb(cp), CX, P.cyl(0.0, 1.6, 2.6, 4), Vector3(-3.0, 9.8, 0), Color(0.3, 0.32, 0.38), "cloth", Vector3(0, 45, 0))
	PR._a(cb(cp), CX, P.cyl(0.35, 0.5, 0.6, 8), Vector3(-3.0, 7.6, 0), Color(0.7, 0.55, 0.25), "gold")
	add_box(cp + Vector3(0, 3, 0), Vector3(5.3, 6, 8.3), deg_to_rad(90))
	add_box(cp + Transform3D(Basis(Vector3.UP, deg_to_rad(90)), Vector3.ZERO) * Vector3(-3.0, 4, 0), Vector3(2, 8, 2))
	# cimetière : murets et tombes
	for i in 5:
		var gp = gpos(Vector3(-28 + i * 2.5, 0, 59 + (i % 2) * 0.6))
		PR.grave(cb(gp), Transform3D(Basis(Vector3.UP, rng.randf_range(-0.2, 0.2)), gp), Color(0.5, 0.5, 0.52).lerp(Color(0.4, 0.42, 0.38), rng.randf()))
	PR.fence(cb(Vector3(-30, 0, 50)), Vector3(-30, 0, 49), Vector3(-30, 0, 62), ground(-30, 49), ground(-30, 62))
	PR.fence(cb(Vector3(-15, 0, 62)), Vector3(-30, 0, 62), Vector3(-15, 0, 62), ground(-30, 62), ground(-15, 62))
	_refresh_graves()
	# puits et place
	var wp = gpos(DB.place("puits"))
	PR.well(cb(wp), Transform3D(Basis(), wp))
	add_cyl(wp, 1.3, 2.0)
	# étal de Sylas
	var sp = gpos(DB.place("etal"))
	PR.stall(cb(sp), Transform3D(Basis(Vector3.UP, deg_to_rad(-90)), sp))
	add_box(sp + Vector3(0, 0.6, 0), Vector3(1.6, 1.2, 3.0))
	# forge
	var fp = gpos(DB.place("forge"))
	var FXf = Transform3D(Basis(Vector3.UP, deg_to_rad(60)), fp)
	var fb = cb(fp)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			PR._a(fb, FXf, P.box(Vector3(0.25, 3.2, 0.25)), Vector3(sx * 2.6, 1.6, sz * 2.0), PR.BEAM)
	for sz in [-1.0, 1.0]:
		PR._a(fb, FXf, P.box(Vector3(6.2, 0.18, 2.6)), Vector3(0, 3.6, sz * 1.1), Color(0.35, 0.28, 0.24), "cloth", Vector3(sz * 22, 0, 0))
	PR._a(fb, FXf, P.box(Vector3(1.8, 1.1, 1.6)), Vector3(-1.4, 0.55, -1.0), PR.STONE_D, "stone")
	PR._a(fb, FXf, P.box(Vector3(0.9, 3.4, 0.9)), Vector3(-1.4, 2.2, -1.4), PR.STONE, "stone")
	fb.add_glow(P.box(Vector3(1.2, 0.1, 1.0)), FXf * P.xf(Vector3(-1.4, 1.12, -0.9)), Color(1.0, 0.4, 0.08))
	PR._a(fb, FXf, P.box(Vector3(0.7, 0.5, 0.35)), Vector3(1.0, 0.25, 0.3), Color(0.25, 0.25, 0.27), "metal")
	PR._a(fb, FXf, P.box(Vector3(1.0, 0.22, 0.4)), Vector3(1.0, 0.65, 0.3), Color(0.3, 0.3, 0.32), "metal")
	PR._a(fb, FXf, P.prism(Vector3(0.4, 0.3, 0.4)), Vector3(1.6, 0.65, 0.3), Color(0.3, 0.3, 0.32), "metal", Vector3(0, 0, -90))
	PR.barrel(fb, FXf, Vector3(2.2, 0, 1.5))
	for i in 3:
		PR._a(fb, FXf, P.box(Vector3(0.06, 1.0, 0.12)), Vector3(-2.4, 1.3, 0.3 + i * 0.4), Color(0.6, 0.6, 0.62), "metal", Vector3(0, 0, 8))
	add_box(fp + Vector3(0, 1.0, 0), Vector3(3.0, 2.0, 2.2), deg_to_rad(60))
	var forge_fire = FX.fire(self, FXf * Vector3(-1.4, 1.2, -0.9), 0.7, true)
	for c in forge_fire.get_children():
		if c is OmniLight3D: c.set_meta("e", 2.0); lights_night.append(c)
	# lanternes
	for lp in [Vector2(-5, 36), Vector2(6, 24), Vector2(-4, 16), Vector2(4, 46), Vector2(3, -8)]:
		var lpos = gpos(Vector3(lp.x, 0, lp.y))
		PR.lantern_post(cb(lpos), Transform3D(Basis(), lpos))
		add_cyl(lpos, 0.15, 2.8)
		var l = OmniLight3D.new()
		l.light_color = Color(1.0, 0.72, 0.4)
		l.omni_range = 9.0
		l.light_energy = 0.4
		l.set_meta("e", 1.8)
		l.position = lpos + Vector3(0.5, 2.3, 0)
		add_child(l)
		lights_night.append(l)
	# tonneaux, caisses, charrette, bancs
	for bp in [Vector2(12, 26), Vector2(12.8, 26.6), Vector2(-17, 26), Vector2(6, 41), Vector2(-6, 46)]:
		var p = gpos(Vector3(bp.x, 0, bp.y))
		PR.barrel(cb(p), Transform3D(Basis(), Vector3.ZERO), p)
		add_cyl(p, 0.4, 1.0)
	for cp2 in [Vector2(5, 42), Vector2(-16, 18), Vector2(19, 27)]:
		var p2 = gpos(Vector3(cp2.x, 0, cp2.y))
		PR.crate(cb(p2), Transform3D(Basis(), Vector3.ZERO), p2, 0.8, rng.randf() * 40)
		add_box(p2 + Vector3(0, 0.4, 0), Vector3(0.8, 0.8, 0.8))
	for bp2 in [Vector2(-4, 26), Vector2(4, 34)]:
		var p3 = gpos(Vector3(bp2.x, 0, bp2.y))
		PR.log_bench(cb(p3), Transform3D(Basis(Vector3.UP, 0.4), p3))
	# champs, clôtures et bottes de foin au sud
	for f in [[Vector2(-20, 70), Vector2(14, 10)], [Vector2(18, 68), Vector2(12, 9)]]:
		var c = f[0]; var sz = f[1]
		for row in int(sz.y / 1.0):
			for k in int(sz.x / 0.6):
				var p4 = Vector3(c.x - sz.x / 2 + k * 0.6 + rng.randf() * 0.2, 0, c.y - sz.y / 2 + row * 1.0)
				p4.y = ground(p4.x, p4.z)
				cb(p4).add(P.cyl(0.0, 0.12, 0.9, 4), P.xf(p4 + Vector3(0, 0.45, 0), Vector3(0, rng.randf() * 90, 0)), Color(0.85, 0.7, 0.3).lerp(Color(0.75, 0.6, 0.25), rng.randf()), "grass", -2.0)
		var corners = [Vector3(c.x - sz.x / 2 - 0.5, 0, c.y - sz.y / 2 - 0.5), Vector3(c.x + sz.x / 2 + 0.5, 0, c.y - sz.y / 2 - 0.5), Vector3(c.x + sz.x / 2 + 0.5, 0, c.y + sz.y / 2 + 0.5)]
		for i in 2:
			PR.fence(cb(corners[i]), corners[i], corners[i + 1], ground(corners[i].x, corners[i].z), ground(corners[i + 1].x, corners[i + 1].z))
	for hb in [Vector2(-8, 66), Vector2(28, 62), Vector2(-30, 64)]:
		var p5 = gpos(Vector3(hb.x, 0, hb.y))
		cb(p5).add(P.cyl(0.7, 0.7, 1.2, 10), P.xf(p5 + Vector3(0, 0.7, 0), Vector3(0, 0, 90)), Color(0.85, 0.72, 0.38), "cloth")
		add_cyl(p5, 0.7, 1.4)
	# poussière dorée sur la place, papillons
	FX.motes(self, gpos(Vector3(0, 0, 32), 2.0), Vector3(16, 2, 16), 40, Color(1.0, 0.9, 0.6, 0.5), 0.06, 7.0)

func _refresh_graves() -> void:
	var old = get_node_or_null("Graves")
	if old: old.queue_free()
	var root = Node3D.new()
	root.name = "Graves"
	add_child(root)
	if Game.state.is_empty(): return
	var i = 0
	for g in Game.state.graves:
		if i >= grave_slots.size(): break
		var p = gpos(grave_slots[i])
		var b = MB.new()
		PR.grave(b, Transform3D(Basis(), p), Color(0.75, 0.72, 0.65))
		b.add_glow(P.sph(0.08, -1, 6, 4), P.xf(p + Vector3(0.45, 0.25, 0.3)), Color(1.0, 0.7, 0.3))
		b.commit(root)
		FX.fire(root, p + Vector3(0.45, 0.4, 0.3), 0.15, false)
		add_interact("tombe:%d" % i, p, "Lire la tombe", 2.0)
		i += 1

# ------------------------------------------------------------------ Nature
func _free_spot(x: float, z: float) -> bool:
	var p = Vector2(x, z)
	if T.path_dist(x, z) < 3.2: return false
	if p.distance_to(T.VILLAGE) < 40.0 and not (p.distance_to(T.VILLAGE) > 34.0): return false
	if abs(z - T.river_z(x)) < 9.0: return false
	if p.distance_to(T.LAKE) < 21.0: return false
	if p.distance_to(T.KEEP) < 24.0: return false
	if p.distance_to(T.SHRINE) < 9.0: return false
	for c in [Vector2(-52, -62), Vector2(-80, -88), Vector2(-96, -46)]:
		if p.distance_to(c) < (16.0 if c.x < -75 else 9.0): return false
	var D = (T.RAV_M - T.KEEP).normalized()
	var rel = p - T.RAV_M
	if abs(rel.dot(Vector2(D.y, -D.x))) < 7.0 and rel.dot(D) > -14.0 and rel.dot(D) < 24.0: return false
	if abs(x) > 104 or abs(z) > 104: return false
	if p.distance_to(Vector2(-20, 66)) < 9 or p.distance_to(Vector2(18, 66)) < 8: return false
	return true

func _build_nature() -> void:
	var tries = 5200
	var placed = 0
	for i in tries:
		var x = rng.randf_range(-106, 106)
		var z = rng.randf_range(-106, 106)
		var fm = T.is_forest(x, z)
		var density = 0.04 + fm * 0.9
		if rng.randf() > density: continue
		if not _free_spot(x, z): continue
		var y = ground(x, z)
		if y < 0.0: continue
		var kind = "oak"
		var r = rng.randf()
		if fm > 0.5:
			kind = "pine" if r < 0.55 else ("oak" if r < 0.85 else ("dead" if Vector2(x, z).distance_to(Vector2(-96, -46)) < 26 else "birch"))
		else:
			kind = "oak" if r < 0.5 else ("birch" if r < 0.75 else "pine")
		if y > 12.0 and fm < 0.5: kind = "pine"
		var s = rng.randf_range(0.8, 1.35)
		var autumn = 0.0
		if kind == "oak" and rng.randf() < 0.3: autumn = rng.randf_range(0.5, 1.0)
		var tr = PR.tree(cb(Vector3(x, y, z)), Vector3(x, y - 0.1, z), kind, s, rng, autumn)
		add_cyl(Vector3(x, y - 0.5, z), tr, 4.0)
		placed += 1
	# rochers, buissons, fleurs
	for i in 700:
		var x = rng.randf_range(-104, 104)
		var z = rng.randf_range(-104, 104)
		if not _free_spot(x, z) and rng.randf() < 0.9: continue
		if T.path_dist(x, z) < 2.5 or Vector2(x, z).distance_to(Vector2(0, 32)) < 12: continue
		var y = ground(x, z)
		if y < -0.3: continue
		var r = rng.randf()
		if r < 0.25:
			var s = rng.randf_range(0.4, 1.4)
			PR.rock(cb(Vector3(x, y, z)), Vector3(x, y - 0.15, z), s, rng, T.is_forest(x, z) > 0.3)
			if s > 0.8: add_cyl(Vector3(x, y - 0.3, z), s * 0.9, s * 1.2)
		else:
			PR.bush(cb(Vector3(x, y, z)), Vector3(x, y - 0.05, z), rng.randf_range(0.7, 1.3), rng, r > 0.6 and T.is_forest(x, z) < 0.4)
	# grands rochers au bord des montagnes et du ravin
	for i in 50:
		var a = rng.randf() * TAU
		var d = rng.randf_range(92, 104)
		var x = cos(a) * d
		var z = sin(a) * d
		PR.rock(cb(Vector3(x, 0, z)), Vector3(x, ground(x, z) - 0.5, z), rng.randf_range(1.5, 3.5), rng, true)
	# lucioles en forêt, roseaux, nénuphars
	FX.motes(self, Vector3(-50, ground(-50, -65) + 1.5, -65), Vector3(28, 2, 22), 70, Color(0.75, 1.0, 0.4, 0.95), 0.07, 5.0)
	FX.motes(self, Vector3(T.LAKE.x, 0.5, T.LAKE.y), Vector3(16, 1.5, 16), 30, Color(0.75, 1.0, 0.5, 0.9), 0.06, 5.0)
	for i in 90:
		var a = rng.randf() * TAU
		var d = rng.randf_range(14.5, 19.5)
		var x = T.LAKE.x + cos(a) * d
		var z = T.LAKE.y + sin(a) * d
		var y = ground(x, z)
		if y > 0.3 or y < -1.4: continue
		for k in 3:
			cb(Vector3(x, y, z)).add(P.cyl(0.015, 0.03, 1.3, 3), P.xf(Vector3(x + k * 0.12, y + 0.4, z + k * 0.07), Vector3(rng.randf() * 10, 0, rng.randf() * 10)), Color(0.4, 0.55, 0.25), "grass", -2.0)
	for i in 14:
		var a = rng.randf() * TAU
		var d = rng.randf_range(4, 13)
		var x = T.LAKE.x + cos(a) * d
		var z = T.LAKE.y + sin(a) * d
		cb(Vector3(x, 0, z)).add(P.cyl(0.45, 0.45, 0.03, 8), P.xf(Vector3(x, LAYOUT.WATER_Y + 0.05, z)), Color(0.3, 0.55, 0.25), "cloth")
		if i % 3 == 0:
			cb(Vector3(x, 0, z)).add(P.sph(0.1, -1, 6, 3), P.xf(Vector3(x, LAYOUT.WATER_Y + 0.12, z)), Color(1.0, 0.7, 0.85), "cloth")
	# ponton et barque
	var dp = Vector3(42, 0, 40)
	var db = cb(dp)
	for i in 8:
		db.add(P.box(Vector3(2.0, 0.1, 0.45)), P.xf(Vector3(41 + i * 0.5, 0.15, 40), Vector3(0, 90, rng.randf() * 3)), PR.WOOD, "cloth")
	for i in 3:
		for s in [-1.0, 1.0]:
			db.add(P.cyl(0.08, 0.08, 1.6, 5), P.xf(Vector3(41.5 + i * 1.5, -0.4, 40 + s * 0.9)), PR.BEAM, "cloth")
	add_box(Vector3(42.8, 0.0, 40), Vector3(4.2, 0.3, 2.0))
	db.add(P.box(Vector3(2.6, 0.4, 1.0)), P.xf(Vector3(47, LAYOUT.WATER_Y + 0.1, 42.5), Vector3(0, 20, 0)), PR.WOOD.darkened(0.1), "cloth")
	db.add(P.prism(Vector3(1.0, 0.6, 0.4)), P.xf(Vector3(48.3, LAYOUT.WATER_Y + 0.1, 43.0), Vector3(90, 20, -90)), PR.WOOD.darkened(0.1), "cloth")

func _build_grass() -> void:
	var count = [2000, 5000, 9000][int(Game.settings.quality)]
	var blade = _blade_mesh()
	var groups = {}
	var n = 0
	var tries = 0
	while n < count and tries < count * 6:
		tries += 1
		var x = rng.randf_range(-100, 100)
		var z = rng.randf_range(-100, 100)
		if T.path_dist(x, z) < 1.8: continue
		var y = ground(x, z)
		if y < 0.15 or y > 20.0: continue
		var p2 = Vector2(x, z)
		if p2.distance_to(Vector2(0, 30)) < 9.0: continue
		if p2.distance_to(T.KEEP) < 21.0: continue
		var fm = T.is_forest(x, z)
		if fm > 0.6 and rng.randf() < 0.6: continue
		var key = Vector2i(floor(x / 24.0), floor(z / 24.0))
		if not groups.has(key): groups[key] = MB.new()
		var c = Color(0.42, 0.62, 0.24).lerp(Color(0.6, 0.7, 0.28), rng.randf())
		if fm > 0.3: c = c.lerp(Color(0.25, 0.42, 0.18), 0.6)
		var s = rng.randf_range(0.7, 1.3)
		groups[key].add(blade, P.xf(Vector3(x, y - 0.05, z), Vector3(0, rng.randf() * 360, 0), Vector3(s, s * rng.randf_range(0.8, 1.3), s)), c, "grass", -2.0)
		n += 1
	var root = Node3D.new()
	root.name = "Grass"
	add_child(root)
	for k in groups:
		for mi in groups[k].commit(root, false):
			mi.visibility_range_end = 48.0

func _blade_mesh() -> ArrayMesh:
	var verts = PackedVector3Array()
	var norms = PackedVector3Array()
	for i in 3:
		var a = i * PI / 3.0
		var d = Vector3(cos(a), 0, sin(a)) * 0.22
		var tip = Vector3(d.x * 0.3, 0.55, d.z * 0.3) + Vector3(0.05, 0, 0.03)
		verts.append_array([-d, tip, d])
		var nrm = Vector3(-d.z, 0.5, d.x).normalized()
		norms.append_array([nrm, nrm, nrm])
	var arr = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_NORMAL] = norms
	var m = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m

# ------------------------------------------------------------------ Ponts
func _build_bridges() -> void:
	# pont de pierre sur la rivière (x = 0)
	var za = -37.0
	var zb = -13.0
	var ya = max(ground(0, za), 0.6)
	var yb = max(ground(0, zb), 0.6)
	var n = 12
	var b = cb(Vector3(0, 0, -25))
	for i in n:
		var f0 = float(i) / n
		var f1 = float(i + 1) / n
		var z0 = lerp(za, zb, f0)
		var z1 = lerp(za, zb, f1)
		var y0 = lerp(ya, yb, f0) + sin(f0 * PI) * 1.4
		var y1 = lerp(ya, yb, f1) + sin(f1 * PI) * 1.4
		var mid = Vector3(0, (y0 + y1) / 2.0, (z0 + z1) / 2.0)
		var pitch = rad_to_deg(atan2(y1 - y0, z1 - z0))
		var length = Vector2(z1 - z0, y1 - y0).length() + 0.05
		b.add(P.box(Vector3(4.0, 0.5, length)), P.xf(mid - Vector3(0, 0.2, 0), Vector3(-pitch, 0, 0)), PR.STONE.lerp(PR.STONE_D, (i % 2) * 0.4), "stone")
		for s in [-1.0, 1.0]:
			b.add(P.box(Vector3(0.4, 0.7, length)), P.xf(mid + Vector3(s * 1.9, 0.35, 0), Vector3(-pitch, 0, 0)), PR.STONE_D, "stone")
		var cs = add_box(mid - Vector3(0, 0.2, 0), Vector3(4.0, 0.5, length))
		cs.rotation = Vector3(deg_to_rad(-pitch), 0, 0)
		for s in [-1.0, 1.0]:
			var cs2 = add_box(mid + Vector3(s * 1.9, 0.6, 0), Vector3(0.4, 1.6, length))
			cs2.rotation = Vector3(deg_to_rad(-pitch), 0, 0)
	for zz in [-29.0, -21.0]:
		b.add(P.box(Vector3(3.6, 3.4, 1.6)), P.xf(Vector3(0, -1.0, zz)), PR.STONE_D, "stone")
	# pont de corde du ravin
	var A = DB.place("ravin_a")
	var Bp = DB.place("ravin_b")
	var ha = ground(A.x, A.z) + 0.1
	var hb = ground(Bp.x, Bp.z) + 0.1
	var dir = Vector3(Bp.x - A.x, 0, Bp.z - A.z)
	var L = dir.length()
	var yaw = atan2(-dir.x, -dir.z)
	var side = Vector3(dir.z, 0, -dir.x).normalized()
	var rb = cb((A + Bp) / 2.0)
	var planks = int(L / 0.45)
	var prev_rope = [Vector3.ZERO, Vector3.ZERO]
	for i in planks + 1:
		var f = float(i) / planks
		var p = A.lerp(Bp, f)
		p.y = lerp(ha, hb, f) - sin(f * PI) * 0.7
		rb.add(P.box(Vector3(2.0, 0.08, 0.32)), Transform3D(Basis(Vector3.UP, yaw).rotated(Vector3.UP, 0) * Basis(Vector3(0, 0, 1), rng.randf_range(-0.04, 0.04)), p), PR.WOOD.lerp(PR.BEAM, rng.randf() * 0.5), "cloth")
	for s in [-1.0, 1.0]:
		var pts = []
		for i in 9:
			var f = float(i) / 8.0
			var p = A.lerp(Bp, f) + side * s * 1.05
			p.y = lerp(ha, hb, f) - sin(f * PI) * 0.6 + 1.0
			pts.append(p)
		for i in 8:
			var m = (pts[i] + pts[i + 1]) / 2.0
			var dv = (pts[i + 1] - pts[i])
			rb.add(P.cyl(0.03, 0.03, dv.length(), 4), Transform3D(Basis(Quaternion(Vector3.UP, dv.normalized())), m), Color(0.7, 0.6, 0.42), "cloth")
			if i > 0:
				rb.add(P.cyl(0.02, 0.02, 1.0, 3), P.xf(pts[i] - Vector3(0, 0.5, 0)), Color(0.7, 0.6, 0.42), "cloth")
		for end in [A, Bp]:
			var e = end + side * s * 1.05
			rb.add(P.cyl(0.1, 0.12, 2.2, 6), P.xf(Vector3(e.x, ground(e.x, e.z) + 0.8, e.z)), PR.BEAM, "cloth")
	# collisions : tablier en segments + garde-corps
	for i in 8:
		var f0 = float(i) / 8.0
		var f1 = float(i + 1) / 8.0
		var p0 = A.lerp(Bp, f0); p0.y = lerp(ha, hb, f0) - sin(f0 * PI) * 0.7
		var p1 = A.lerp(Bp, f1); p1.y = lerp(ha, hb, f1) - sin(f1 * PI) * 0.7
		var m = (p0 + p1) / 2.0
		var seg = p1 - p0
		var cs = CollisionShape3D.new()
		var bs = BoxShape3D.new()
		bs.size = Vector3(2.1, 0.3, seg.length() + 0.1)
		cs.shape = bs
		var fwd = seg.normalized()
		var bas = Basis.looking_at(fwd, Vector3.UP)
		cs.transform = Transform3D(bas, m - Vector3(0, 0.12, 0))
		body.add_child(cs)
		for s in [-1.0, 1.0]:
			var cs2 = CollisionShape3D.new()
			var bs2 = BoxShape3D.new()
			bs2.size = Vector3(0.2, 2.0, seg.length() + 0.1)
			cs2.shape = bs2
			cs2.transform = Transform3D(bas, m + side * s * 1.1 + Vector3(0, 0.8, 0))
			body.add_child(cs2)

# ------------------------------------------------------------------ Camps, bosquet, sanctuaire
func _build_camps() -> void:
	# camp du chasseur
	var hc = gpos(DB.place("camp_chasseur"))
	var hb = cb(hc)
	PR.campfire(hb, Transform3D(Basis(), hc))
	var f1 = FX.fire(self, hc + Vector3(0, 0.2, 0), 0.8, true)
	_register_fire_light(f1, 2.0)
	var tX = Transform3D(Basis(Vector3.UP, 0.8), gpos(hc + Vector3(-3.5, 0, -2.5)))
	PR._a(hb, tX, P.prism(Vector3(3.0, 2.0, 2.6)), Vector3(0, 1.0, 0), Color(0.45, 0.38, 0.25))
	add_box(tX.origin + Vector3(0, 1, 0), Vector3(3, 2, 2.6), 0.8)
	var rX = Transform3D(Basis(Vector3.UP, -0.5), gpos(hc + Vector3(3, 0, -2)))
	for sx in [-1.0, 1.0]:
		PR._a(hb, rX, P.cyl(0.05, 0.06, 2.0, 5), Vector3(sx * 1.0, 1.0, 0), PR.BEAM)
	PR._a(hb, rX, P.cyl(0.04, 0.04, 2.2, 5), Vector3(0, 1.9, 0), PR.BEAM, "cloth", Vector3(0, 0, 90))
	for i in 3:
		PR._a(hb, rX, P.box(Vector3(0.5, 0.7, 0.04)), Vector3(-0.6 + i * 0.6, 1.45, 0), Color(0.55, 0.4, 0.28).lerp(Color(0.35, 0.3, 0.28), i * 0.3))
	PR.log_bench(hb, Transform3D(Basis(Vector3.UP, 1.2), gpos(hc + Vector3(1.5, 0, 1.8))))
	# camp des Cendreux : palissade, tentes, feu, cage, gong
	var bc = gpos(DB.place("camp_cendreux"))
	var bb = cb(bc)
	for i in 40:
		var a = i * TAU / 40.0
		if abs(wrapf(a - 0.85, -PI, PI)) < 0.35: continue  # ouverture vers le sud-est
		var p = bc + Vector3(cos(a) * 14.0, 0, sin(a) * 14.0)
		p.y = ground(p.x, p.z)
		var hgt = rng.randf_range(2.2, 3.0)
		bb.add(P.cyl(0.22, 0.25, hgt, 6), P.xf(p + Vector3(0, hgt / 2.0 - 0.2, 0), Vector3(rng.randf() * 6, 0, rng.randf() * 6)), Color(0.4, 0.28, 0.17), "cloth")
		bb.add(P.cyl(0.0, 0.22, 0.5, 6), P.xf(p + Vector3(0, hgt + 0.05, 0)), Color(0.45, 0.32, 0.2), "cloth")
		add_cyl(p - Vector3(0, 0.3, 0), 0.6, 3.2)
	PR.campfire(bb, Transform3D(Basis(), bc))
	var f2 = FX.fire(self, bc + Vector3(0, 0.2, 0), 1.1, true)
	_register_fire_light(f2, 2.6)
	for tp in [[Vector3(-6, 0, -5), Color(0.5, 0.2, 0.15)], [Vector3(5, 0, -7), Color(0.4, 0.33, 0.25)], [Vector3(-8, 0, 4), Color(0.35, 0.3, 0.3)], [Vector3(7, 0, 3), Color(0.5, 0.25, 0.2)]]:
		var tpos = gpos(bc + tp[0])
		PR.tent(cb(tpos), Transform3D(Basis(Vector3.UP, atan2(-tp[0].x, -tp[0].z) + PI), tpos), tp[1])
		add_cyl(tpos, 1.5, 2.5)
	for i in 4:
		var cp = gpos(bc + Vector3(rng.randf_range(-9, 9), 0, rng.randf_range(-9, 9)))
		if cp.distance_to(bc) < 3.0: continue
		PR.crate(cb(cp), Transform3D(Basis(), Vector3.ZERO), cp, 0.7, rng.randf() * 60)
	# torches du camp
	for tp2 in [Vector3(10, 0, 9), Vector3(13, 0, 5)]:
		var tpos2 = gpos(bc + tp2)
		bb.add(P.cyl(0.06, 0.08, 2.2, 5), P.xf(tpos2 + Vector3(0, 1.1, 0)), PR.BEAM, "cloth")
		var tf = FX.fire(self, tpos2 + Vector3(0, 2.3, 0), 0.35, true)
		_register_fire_light(tf, 1.2)
	# cage
	var cg = gpos(DB.place("cage"))
	var cgb = cb(cg)
	cgb.add(P.box(Vector3(2.2, 0.15, 2.2)), P.xf(cg + Vector3(0, 0.08, 0)), PR.BEAM, "cloth")
	cgb.add(P.box(Vector3(2.2, 0.15, 2.2)), P.xf(cg + Vector3(0, 2.1, 0)), PR.BEAM, "cloth")
	for i in 16:
		var a = i * TAU / 16.0
		cgb.add(P.cyl(0.035, 0.035, 2.0, 4), P.xf(cg + Vector3(cos(a) * 1.0, 1.1, sin(a) * 1.0)), Color(0.35, 0.33, 0.32), "metal")
	add_cyl(cg, 1.15, 2.2)
	add_interact("cage", cg, "Examiner la cage", 2.8)
	# gong
	var gg = gpos(bc + Vector3(-4, 0, 8))
	for sx in [-1.0, 1.0]:
		bb.add(P.cyl(0.07, 0.08, 2.2, 5), P.xf(gg + Vector3(sx * 0.8, 1.1, 0)), PR.BEAM, "cloth")
	bb.add(P.cyl(0.06, 0.06, 1.8, 5), P.xf(gg + Vector3(0, 2.1, 0), Vector3(0, 0, 90)), PR.BEAM, "cloth")
	bb.add(P.cyl(0.55, 0.55, 0.06, 12), P.xf(gg + Vector3(0, 1.35, 0), Vector3(90, 0, 0)), Color(0.7, 0.5, 0.25), "gold")
	# bosquet du Pendu : chêne mort, corde, autel
	var ch = gpos(DB.place("chene_pendu"))
	var gb = cb(ch)
	var dc = Color(0.22, 0.19, 0.18)
	gb.add(P.cyl(0.35, 0.7, 6.0, 7), P.xf(ch + Vector3(0, 3.0, 0)), dc, "cloth")
	gb.add(P.cyl(0.12, 0.25, 4.5, 5), P.xf(ch + Vector3(1.8, 5.2, 0), Vector3(0, 0, -72)), dc, "cloth")
	gb.add(P.cyl(0.08, 0.18, 3.0, 5), P.xf(ch + Vector3(-1.2, 5.6, 0.5), Vector3(20, 0, 55)), dc, "cloth")
	gb.add(P.cyl(0.02, 0.02, 2.0, 3), P.xf(ch + Vector3(3.0, 4.5, 0)), Color(0.6, 0.5, 0.35), "cloth")
	gb.add(P.torus(0.12, 0.16, 8), P.xf(ch + Vector3(3.0, 3.4, 0), Vector3(90, 0, 0)), Color(0.6, 0.5, 0.35), "cloth")
	add_cyl(ch, 0.7, 6)
	for i in 10:
		var a = i * TAU / 10.0 + 0.2
		var p = ch + Vector3(cos(a) * rng.randf_range(9, 13), 0, sin(a) * rng.randf_range(9, 13))
		p.y = ground(p.x, p.z)
		var tr = PR.tree(cb(p), p, "dead", rng.randf_range(0.9, 1.4), rng)
		add_cyl(p, tr, 4)
	var al = gpos(DB.place("autel"))
	gb.add(P.box(Vector3(2.4, 0.4, 1.6)), P.xf(al + Vector3(0, 0.2, 0)), Color(0.2, 0.18, 0.22), "stone")
	gb.add(P.box(Vector3(1.6, 0.8, 1.0)), P.xf(al + Vector3(0, 0.8, 0)), Color(0.15, 0.13, 0.17), "stone")
	for i in 4:
		var a = i * TAU / 4.0 + 0.78
		gb.add(P.cyl(0.04, 0.04, 1.4, 4), P.xf(al + Vector3(cos(a) * 0.6, 1.5, sin(a) * 0.4), Vector3(0, 0, rad_to_deg(a))), Color(0.35, 0.3, 0.3), "metal")
	add_box(al + Vector3(0, 0.6, 0), Vector3(2.4, 1.2, 1.6))
	if not ("autel_lame" in Game.state.get("hidden", [])):
		var blade = WM.build("lame_affamee", "sword", 1.2)
		blade.name = "AutelLame"
		add_child(blade)
		blade.position = al + Vector3(0, 1.35, 0)
		blade.rotation_degrees = Vector3(180, 0, 0)
		blade.set_meta("spin", true)
		var aur = FX.aura(blade, Color(0.8, 0.15, 0.4), 0.4, 14, 1.2)
		aur.position = Vector3(0, -0.4, 0)
		var al_light = OmniLight3D.new()
		al_light.light_color = Color(0.9, 0.2, 0.5)
		al_light.light_energy = 1.6
		al_light.omni_range = 6.0
		al_light.position = al + Vector3(0, 2.0, 0)
		al_light.name = "AutelLight"
		add_child(al_light)
		add_interact("autel", al, "Examiner l’autel", 2.8)
	FX.motes(self, ch + Vector3(0, 2, 0), Vector3(12, 2.5, 12), 40, Color(0.7, 0.3, 1.0, 0.8), 0.08, 6.0)
	# sanctuaire de la Lune
	var sh = gpos(DB.place("sanctuaire"))
	var sb = cb(sh)
	for i in 7:
		var a = i * TAU / 7.0
		var p = sh + Vector3(cos(a) * 5.0, 0, sin(a) * 5.0)
		p.y = ground(p.x, p.z)
		PR.standing_stone(sb, Transform3D(Basis(Vector3.UP, -a), p), rng.randf_range(2.4, 3.4))
		add_box(p + Vector3(0, 1.3, 0), Vector3(0.9, 2.6, 0.6), -a)
	sb.add(P.cyl(1.0, 1.2, 0.5, 8), P.xf(sh + Vector3(0, 0.15, 0)), Color(0.55, 0.57, 0.6), "stone")
	sb.add_glow(P.sph(0.5, 0.8, 8, 5), P.xf(sh + Vector3(0, 0.85, 0)), Color(0.7, 0.85, 1.0))
	var sl = OmniLight3D.new()
	sl.light_color = Color(0.6, 0.75, 1.0)
	sl.light_energy = 1.5
	sl.omni_range = 9.0
	sl.position = sh + Vector3(0, 1.6, 0)
	add_child(sl)
	FX.motes(self, sh + Vector3(0, 1.5, 0), Vector3(5, 2, 5), 30, Color(0.7, 0.85, 1.0, 0.9), 0.06, 4.0)
	add_cyl(sh, 1.2, 1.2)
	add_interact("sanctuaire", sh, "Approcher de la pierre", 3.0)

func _register_fire_light(fire_root: Node, e: float) -> void:
	for c in fire_root.get_children():
		if c is OmniLight3D:
			c.set_meta("e", e)
			lights_night.append(c)

# ------------------------------------------------------------------ Fort-Corbeau
func _build_keep() -> void:
	var K = Vector3(T.KEEP.x, 16.0, T.KEEP.y)
	var gate_dir = (DB.place("porte_fort") - Vector3(K.x, 0, K.z)).normalized()
	var gate_a = atan2(gate_dir.z, gate_dir.x)
	var R = 19.0
	var segs = 22
	for i in segs:
		var a0 = i * TAU / segs
		var a1 = (i + 1) * TAU / segs
		var am = (a0 + a1) / 2.0
		if abs(wrapf(am - gate_a, -PI, PI)) < 0.2: continue
		var p0 = K + Vector3(cos(a0), 0, sin(a0)) * R
		var p1 = K + Vector3(cos(a1), 0, sin(a1)) * R
		var mid = (p0 + p1) / 2.0
		var length = p0.distance_to(p1) + 0.3
		var hgt = 3.5 + fmod(i * 2.37, 3.0)
		var yaw = -am + PI / 2.0
		var X = Transform3D(Basis(Vector3.UP, yaw), Vector3(mid.x, ground(mid.x, mid.z) - 0.3, mid.z))
		PR.wall_seg(cb(mid), X, length, hgt, 1.6, Color(0.5, 0.49, 0.47).lerp(Color(0.42, 0.42, 0.44), fmod(i * 0.37, 1.0)))
		add_box(X.origin + Vector3(0, hgt / 2.0 + 1.0, 0), Vector3(length, hgt + 2.0, 1.6), yaw)
		if i % 5 == 2:
			var ban = X * P.xf(Vector3(0, hgt - 1.2, -0.85))
			cb(mid).add(P.box(Vector3(0.9, 2.0, 0.04)), ban, Color(0.35, 0.12, 0.4), "cloth")
	# tours de porte
	var gp = K + gate_dir * R
	var gside = Vector3(-gate_dir.z, 0, gate_dir.x)
	for s in [-1.0, 1.0]:
		var tp = gp + gside * s * 3.4
		tp.y = ground(tp.x, tp.z) - 0.3
		var tb = cb(tp)
		tb.add(P.cyl(1.7, 2.0, 8.0, 10), P.xf(tp + Vector3(0, 4.0, 0)), Color(0.5, 0.49, 0.47), "stone")
		for k in 8:
			var a = k * TAU / 8.0
			tb.add(P.box(Vector3(0.7, 0.7, 0.7)), P.xf(tp + Vector3(cos(a) * 1.6, 8.3, sin(a) * 1.6)), Color(0.46, 0.45, 0.44), "stone")
		add_cyl(tp, 2.0, 9.0)
		var torch = FX.fire(self, tp - gate_dir * -2.1 + Vector3(0, 3.0, 0) + gate_dir * 2.2, 0.35, true)
		_register_fire_light(torch, 1.5)
	var arch_c = gp + Vector3(0, ground(gp.x, gp.z) + 5.6, 0)
	cb(gp).add(P.box(Vector3(7.2, 1.4, 1.8)), Transform3D(Basis(Vector3.UP, -gate_a + PI / 2.0), arch_c), Color(0.47, 0.46, 0.45), "stone")
	cb(gp).add(P.box(Vector3(1.0, 0.8, 0.1)), Transform3D(Basis(Vector3.UP, -gate_a + PI / 2.0), arch_c + gate_dir * 0.95), Color(0.3, 0.28, 0.3), "stone")
	# barrière magique (combat du boss)
	barrier = Node3D.new()
	barrier.name = "Barrier"
	add_child(barrier)
	barrier.position = Vector3(gp.x, ground(gp.x, gp.z), gp.z)
	barrier.rotation.y = -gate_a + PI / 2.0
	var bm = MeshInstance3D.new()
	bm.mesh = P.box(Vector3(6.6, 6.0, 0.2))
	bm.material_override = Mat.ghost(Color(0.7, 0.2, 1.0), 0.35)
	bm.position = Vector3(0, 3.0, 0)
	barrier.add_child(bm)
	gate_body = StaticBody3D.new()
	var gcs = CollisionShape3D.new()
	var gbs = BoxShape3D.new()
	gbs.size = Vector3(6.6, 8.0, 1.0)
	gcs.shape = gbs
	gcs.position = Vector3(0, 4, 0)
	gate_body.add_child(gcs)
	barrier.add_child(gate_body)
	set_barrier(false)
	# tour et porte de la crypte
	var tw = Vector3(DB.place("tour").x, 0, DB.place("tour").z)
	tw.y = ground(tw.x, tw.z) - 0.5
	var twb = cb(tw)
	twb.add(P.cyl(3.6, 4.3, 15.0, 12), P.xf(tw + Vector3(0, 7.5, 0)), Color(0.48, 0.47, 0.46), "stone")
	twb.add(P.cyl(4.6, 4.6, 0.8, 12), P.xf(tw + Vector3(0, 15.2, 0)), Color(0.42, 0.41, 0.41), "stone")
	for k in 12:
		var a = k * TAU / 12.0
		if k % 3 == 1: continue
		twb.add(P.box(Vector3(1.1, 1.2, 0.8)), P.xf(tw + Vector3(cos(a) * 4.3, 16.2, sin(a) * 4.3), Vector3(0, -rad_to_deg(a), 0)), Color(0.45, 0.44, 0.43), "stone")
	for k in 5:
		var a = k * 1.3 + 0.4
		twb.add(P.box(Vector3(0.3, 1.2, 0.3)), P.xf(tw + Vector3(cos(a) * 3.85, 5 + k * 2.0, sin(a) * 3.85)), Color(0.08, 0.07, 0.1), "stone")
	add_cyl(tw, 4.3, 16.0)
	var cd = DB.place("crypte")
	cd.y = ground(cd.x, cd.z)
	crypt_door = Node3D.new()
	crypt_door.name = "CryptDoor"
	add_child(crypt_door)
	crypt_door.position = Vector3(cd.x, cd.y, cd.z - 0.6)
	var dmi = MeshInstance3D.new()
	dmi.mesh = P.box(Vector3(2.6, 3.4, 0.5))
	dmi.material_override = Mat.solid(Color(0.22, 0.2, 0.24), 0.9)
	dmi.position = Vector3(0, 1.7, 0)
	crypt_door.add_child(dmi)
	var arch = MeshInstance3D.new()
	arch.mesh = P.box(Vector3(3.4, 0.6, 0.8))
	arch.material_override = Mat.solid(Color(0.4, 0.39, 0.4), 0.9)
	arch.position = Vector3(cd.x, cd.y + 3.6, cd.z - 0.7)
	add_child(arch)
	for k in 3:
		var rune = MeshInstance3D.new()
		rune.mesh = P.prism(Vector3(0.35, 0.5, 0.06))
		rune.material_override = Mat.solid(Color(0.12, 0.1, 0.12), 0.9)
		rune.position = Vector3(-0.8 + k * 0.8, 2.2, 0.27)
		crypt_door.add_child(rune)
		crypt_runes.append(rune)
	add_interact("crypte", Vector3(cd.x, cd.y, cd.z + 0.4), "Examiner la porte", 2.6)
	# braseros
	for i in 3:
		var bid = "brasero_%d" % (i + 1)
		var bp = DB.place(bid)
		bp.y = ground(bp.x, bp.z)
		var bx = MB.new()
		bx.add(P.cyl(0.35, 0.5, 1.0, 8), P.xf(bp + Vector3(0, 0.5, 0)), Color(0.45, 0.44, 0.43), "stone")
		bx.add(P.cyl(0.75, 0.35, 0.45, 10), P.xf(bp + Vector3(0, 1.2, 0)), Color(0.3, 0.27, 0.25), "metal")
		var node = Node3D.new()
		node.name = bid
		add_child(node)
		bx.commit(node)
		add_cyl(bp, 0.6, 1.4)
		braziers[bid] = {"pos": bp, "node": node, "lit": false}
		add_interact(bid, bp, "Allumer le brasero", 2.4)
	# décombres, colonnes brisées
	for i in 16:
		var a = rng.randf() * TAU
		var d = rng.randf_range(5, 16)
		var p = K + Vector3(cos(a) * d, 0, sin(a) * d)
		p.y = ground(p.x, p.z)
		if p.distance_to(Vector3(tw.x, p.y, tw.z)) < 6: continue
		if Vector2(p.x, p.z).distance_to(Vector2(gp.x, gp.z)) < 5: continue
		var skip = false
		for bid in braziers:
			if Vector2(p.x, p.z).distance_to(Vector2(braziers[bid].pos.x, braziers[bid].pos.z)) < 3.0: skip = true
		if skip: continue
		if i % 3 == 0:
			var hgt = rng.randf_range(1.5, 4.0)
			cb(p).add(P.cyl(0.45, 0.5, hgt, 8), P.xf(p + Vector3(0, hgt / 2.0, 0)), Color(0.55, 0.54, 0.52), "stone")
			cb(p).add(P.box(Vector3(1.2, 0.3, 1.2)), P.xf(p + Vector3(0, 0.15, 0)), Color(0.5, 0.49, 0.47), "stone")
			add_cyl(p, 0.55, hgt)
		else:
			cb(p).add(P.box(Vector3(rng.randf_range(0.5, 1.2), rng.randf_range(0.3, 0.7), rng.randf_range(0.5, 1.0))), P.xf(p + Vector3(0, 0.2, 0), Vector3(rng.randf() * 30, rng.randf() * 90, rng.randf() * 30)), Color(0.5, 0.49, 0.47), "stone")
	keep_motes = FX.motes(self, K + Vector3(0, 2, 0), Vector3(18, 3, 18), 60, Color(0.65, 0.3, 1.0, 0.85), 0.09, 6.0)
	keep_motes.visible = false

func set_barrier(on: bool) -> void:
	if barrier == null: return
	barrier.visible = on
	gate_body.collision_layer = 1 if on else 0

func light_brazier(bid: String, instant := false) -> void:
	if not braziers.has(bid) or braziers[bid].lit: return
	braziers[bid].lit = true
	var f = FX.fire(braziers[bid].node, braziers[bid].pos + Vector3(0, 1.4, 0), 1.0, true)
	_register_fire_light(f, 2.2)
	remove_interact(bid)
	var idx = int(bid.substr(8)) - 1
	if idx >= 0 and idx < crypt_runes.size():
		crypt_runes[idx].material_override = Mat.glow(Color(1.0, 0.5, 0.15), 3.0)
	if not instant:
		Sfx.play_at("magic", braziers[bid].pos)
		FX.burst(self, braziers[bid].pos + Vector3(0, 1.5, 0), Color(1.0, 0.6, 0.2), 30, 5.0)

func open_crypt(instant := false) -> void:
	if crypt_door == null: return
	remove_interact("crypte")
	if instant:
		crypt_door.position.y -= 3.6
		return
	Sfx.play("gate")
	var tw = create_tween()
	tw.tween_property(crypt_door, "position:y", crypt_door.position.y - 3.6, 2.5).set_trans(Tween.TRANS_SINE)

# ------------------------------------------------------------------ Carte
func _draw_map_marks() -> void:
	var marks = [["village", Color(0.45, 0.28, 0.2)], ["forge", Color(0.4, 0.25, 0.2)], ["auberge", Color(0.45, 0.25, 0.2)], ["chapelle", Color(0.35, 0.35, 0.4)],
		["camp_chasseur", Color(0.5, 0.35, 0.2)], ["camp_cendreux", Color(0.4, 0.2, 0.15)], ["sanctuaire", Color(0.6, 0.7, 0.9)], ["fort", Color(0.3, 0.28, 0.32)], ["autel", Color(0.5, 0.2, 0.4)]]
	for m in marks:
		var p = DB.place(m[0])
		var px = int((p.x + 128.0) / 2.0)
		var pz = int((p.z + 128.0) / 2.0)
		var r = 3 if m[0] in ["village", "fort"] else 1
		map_img.fill_rect(Rect2i(px - r, pz - r, r * 2 + 1, r * 2 + 1), m[1])

func update_fog_texture() -> void:
	var data = Game.map_fog
	fog_img.set_data(Game.MAP_RES, Game.MAP_RES, false, Image.FORMAT_L8, data)
	fog_tex.update(fog_img)

# ------------------------------------------------------------------ Population
func populate() -> void:
	_spawn_npcs()
	_spawn_enemies()
	_spawn_chests()
	_apply_state()

func _spawn_npcs() -> void:
	var defs = {
		"aldric": {"name": "Aldric", "look": {"skin": Color(0.88, 0.72, 0.62), "hair": Color(0.9, 0.9, 0.88), "hair_style": "long", "beard": "longue", "armor": "robe", "build": 0.95, "outfit": {"primary": Color(0.42, 0.3, 0.2), "secondary": Color(0.7, 0.6, 0.35), "leather": Color(0.3, 0.2, 0.12)}}, "weapon": "baton_frene", "pos": "aldric", "face": "puits"},
		"bran": {"name": "Bran", "look": {"skin": Color(0.78, 0.58, 0.45), "hair": Color(0.25, 0.15, 0.1), "hair_style": "rase", "beard": "courte", "armor": "tablier", "build": 1.3, "scale": 1.05, "outfit": {"primary": Color(0.6, 0.55, 0.48), "secondary": Color(0.3, 0.25, 0.2), "leather": Color(0.35, 0.22, 0.12)}}, "weapon": "marteau_fer", "pos": "bran", "face": "forge"},
		"sylas": {"name": "Sylas", "look": {"skin": Color(0.85, 0.7, 0.58), "hair": Color(0.45, 0.3, 0.15), "hair_style": "queue", "beard": "bouc", "armor": "robe", "build": 0.9, "outfit": {"primary": Color(0.2, 0.45, 0.35), "secondary": Color(0.85, 0.7, 0.3), "leather": Color(0.3, 0.2, 0.12)}}, "pos": "sylas", "face": "puits"},
		"rosa": {"name": "Rosa", "look": {"body": "f", "skin": Color(0.92, 0.75, 0.65), "hair": Color(0.65, 0.22, 0.12), "hair_style": "long", "armor": "cuir", "outfit": {"primary": Color(0.55, 0.15, 0.2), "secondary": Color(0.9, 0.85, 0.75), "leather": Color(0.9, 0.85, 0.75)}}, "pos": "rosa", "face": "puits"},
		"corvin": {"name": "Le Corbeau", "look": {"skin": Color(0.8, 0.66, 0.56), "hair": Color(0.08, 0.07, 0.08), "hair_style": "court", "beard": "courte", "scar": true, "armor": "cuir", "hood": true, "cape": true, "outfit": {"primary": Color(0.1, 0.1, 0.12), "secondary": Color(0.35, 0.08, 0.1), "metal": Color(0.6, 0.6, 0.65), "leather": Color(0.15, 0.12, 0.12)}}, "weapon": "dagues_jumelles", "pos": "corvin", "face": "pont"},
		"ysolde": {"name": "Ysolde", "look": {"body": "f", "skin": Color(0.75, 0.58, 0.45), "hair": Color(0.85, 0.78, 0.6), "hair_style": "queue", "armor": "cuir", "quiver": true, "outfit": {"primary": Color(0.25, 0.4, 0.22), "secondary": Color(0.4, 0.3, 0.2), "leather": Color(0.35, 0.24, 0.15)}}, "weapon": "arc_long", "pos": "ysolde", "face": "camp_chasseur", "sit": true},
		"theo": {"name": "Théo", "look": {"skin": Color(0.95, 0.8, 0.7), "hair": Color(0.8, 0.35, 0.12), "hair_style": "meches", "armor": "cuir", "scale": 0.62, "build": 0.85, "outfit": {"primary": Color(0.6, 0.5, 0.3), "secondary": Color(0.35, 0.3, 0.45), "leather": Color(0.3, 0.2, 0.12)}}, "pos": "cage", "face": "camp_cendreux"},
		"pendu": {"name": "Le Pendu", "look": {"skeleton": true, "ghost": true, "glow_eyes": Color(0.6, 0.9, 1.0), "armor": "haillons", "hood": true, "outfit": {"primary": Color(0.4, 0.5, 0.6), "secondary": Color(0.3, 0.4, 0.5)}}, "pos": "chene_pendu", "face": "autel", "float": true},
		"villageois1": {"name": "Margot", "look": {"body": "f", "skin": Color(0.8, 0.62, 0.5), "hair": Color(0.3, 0.2, 0.12), "hair_style": "long", "armor": "cuir", "outfit": {"primary": Color(0.3, 0.4, 0.6), "secondary": Color(0.85, 0.82, 0.72), "leather": Color(0.85, 0.82, 0.72)}}, "pos_v": Vector3(-6, 0, 33), "wander": true},
		"villageois2": {"name": "Gaspard", "look": {"skin": Color(0.7, 0.5, 0.38), "hair": Color(0.5, 0.45, 0.4), "hair_style": "court", "beard": "longue", "armor": "cuir", "build": 1.1, "outfit": {"primary": Color(0.55, 0.45, 0.25), "secondary": Color(0.35, 0.3, 0.22), "leather": Color(0.3, 0.2, 0.12)}}, "pos_v": Vector3(8, 0, 30), "wander": true},
		"villageois3": {"name": "Lise", "look": {"body": "f", "skin": Color(0.55, 0.38, 0.28), "hair": Color(0.08, 0.06, 0.06), "hair_style": "queue", "armor": "cuir", "scale": 0.95, "outfit": {"primary": Color(0.65, 0.4, 0.2), "secondary": Color(0.9, 0.88, 0.8), "leather": Color(0.9, 0.88, 0.8)}}, "pos_v": Vector3(-3, 0, 42), "wander": true},
	}
	for id in defs:
		var d = defs[id]
		var npc = NPC.new()
		npc.npc_id = id
		npc.display_name = d.name
		add_child(npc)
		var pos = d.get("pos_v", Vector3.ZERO)
		if d.has("pos"):
			pos = DB.place(d.pos)
		if id == "pendu": pos += Vector3(3.0, 0, 0)
		npc.global_position = gpos(pos, 0.0)
		npc.setup(d.look, d.get("weapon", ""), d.get("wander", false), d.get("sit", false), d.get("float", false))
		if d.has("face"):
			var fp = DB.place(d.face)
			npc.face_point(fp)
		npcs[id] = npc
		add_interact("npc:" + id, npc.global_position, "Parler à " + d.name, 2.8, npc)

func _spawn_enemies() -> void:
	for s in LAYOUT.SPAWNS:
		spawn_enemy_def(s)

func spawn_enemy_def(s: Dictionary) -> Node:
	if s.id in Game.state.killed: return null
	if not Game.cond(s.get("if", "")): return null
	for e in enemies:
		if is_instance_valid(e) and e.uid == s.id: return null
	return spawn_enemy(s.type, s.pos, s.id, s.get("passive", false))

func spawn_enemy(type: String, pos: Vector3, uid := "", passive := false) -> Node:
	var e = ENEMY.new()
	e.uid = uid
	e.etype = type
	e.passive = passive
	add_child(e)
	e.global_position = gpos(pos, 0.3)
	e.home = e.global_position
	e.setup()
	enemies.append(e)
	return e

func refresh_spawns() -> void:
	for s in LAYOUT.SPAWNS:
		spawn_enemy_def(s)

func _spawn_chests() -> void:
	for id in LAYOUT.CHESTS:
		var c = LAYOUT.CHESTS[id]
		var p = gpos(c.pos)
		var node = Node3D.new()
		node.name = id
		add_child(node)
		node.position = p
		node.rotation.y = rng.randf() * TAU
		var b = MB.new()
		b.add(P.box(Vector3(1.0, 0.55, 0.65)), P.xf(Vector3(0, 0.28, 0)), Color(0.45, 0.28, 0.14), "cloth")
		for sx in [-0.42, 0.42]:
			b.add(P.box(Vector3(0.08, 0.58, 0.68)), P.xf(Vector3(sx, 0.29, 0)), Color(0.7, 0.55, 0.25), "gold")
		b.commit(node)
		var lid = Node3D.new()
		lid.name = "Lid"
		lid.position = Vector3(0, 0.55, 0.32)
		node.add_child(lid)
		var lb = MB.new()
		lb.add(P.box(Vector3(1.02, 0.22, 0.66)), P.xf(Vector3(0, 0.1, -0.32)), Color(0.5, 0.31, 0.15), "cloth")
		lb.add(P.box(Vector3(0.14, 0.16, 0.06)), P.xf(Vector3(0, 0.0, -0.66)), Color(0.75, 0.6, 0.25), "gold")
		lb.add_glow(P.box(Vector3(0.9, 0.02, 0.5)), P.xf(Vector3(0, -0.01, -0.32)), Color(1.0, 0.8, 0.4))
		lb.commit(lid)
		chests[id] = node
		add_box(p + Vector3(0, 0.3, 0), Vector3(1.0, 0.6, 0.7), node.rotation.y)
		if id in Game.state.opened:
			lid.rotation.x = -1.9
		else:
			add_interact("coffre:" + id, p, "Ouvrir le coffre" + (" (verrouillé)" if c.has("lock") else ""), 2.2)

func open_chest_anim(id: String) -> void:
	if not chests.has(id): return
	var lid = chests[id].get_node("Lid")
	var tw = create_tween()
	tw.tween_property(lid, "rotation:x", -1.9, 0.5).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	FX.burst(self, chests[id].global_position + Vector3(0, 0.8, 0), Color(1.0, 0.85, 0.4), 20, 3.0)
	remove_interact("coffre:" + id)

## Applique l’état sauvegardé au monde (PNJ déplacés, braseros, crypte…)
func _apply_state() -> void:
	var st = Game.state
	for h in st.hidden:
		hide_thing(h)
	if Game.flag("theo_sauve") and npcs.has("theo"):
		npcs.theo.global_position = gpos(DB.place("theo_village"))
		npcs.theo.face_point(DB.place("forge"))
		_move_interact("npc:theo", npcs.theo.global_position)
	if (Game.flag("garrok_cede") or Game.flag("garrok_paye")):
		pacify_camp()
	for i in 3:
		if Game.flag("brasero_%d" % (i + 1)):
			light_brazier("brasero_%d" % (i + 1), true)
	if Game.flag("crypte_ouverte"):
		open_crypt(true)
	if Game.flag("morvaine_mort"):
		set_barrier(false)
	if st.stage >= 4 and npcs.has("ysolde") and not Game.flag("ysolde_perdue"):
		pass
	if Game.flag("ysolde_perdue") or Game.flag("ysolde_partie"):
		hide_thing("ysolde")
	if not st.heritage.is_empty():
		_spawn_heritage()

func _move_interact(id: String, pos: Vector3) -> void:
	for it in interactables:
		if it.id == id: it.pos = pos

func hide_thing(id: String) -> void:
	if npcs.has(id):
		npcs[id].visible = false
		npcs[id].process_mode = Node.PROCESS_MODE_DISABLED
		remove_interact("npc:" + id)
	if id == "autel_lame":
		for n in ["AutelLame", "AutelLight"]:
			var node = get_node_or_null(n)
			if node: node.queue_free()
		remove_interact("autel")

func pacify_camp() -> void:
	for e in enemies:
		if is_instance_valid(e) and e.etype in ["bandit", "bandit_archer", "garrok"] and e.global_position.distance_to(DB.place("camp_cendreux")) < 30.0:
			e.passive = true
			e.state = "idle"

func free_theo() -> void:
	if not npcs.has("theo"): return
	var t = npcs.theo
	t.wander = false
	var tw = create_tween()
	var target = gpos(DB.place("camp_cendreux") + Vector3(14, 0, 10))
	t.run_to(target)
	tw.tween_interval(3.0)
	tw.tween_callback(func():
		t.global_position = gpos(DB.place("theo_village"))
		t.face_point(DB.place("forge"))
		t.stop_run()
		_move_interact("npc:theo", t.global_position))

func _spawn_heritage() -> void:
	var h = Game.state.heritage
	if h.is_empty(): return
	var p = Vector3(h.pos[0], 0, h.pos[2])
	p = gpos(p)
	var node = get_node_or_null("Heritage")
	if node: node.queue_free()
	var wt = DB.weapon(h.weapon).get("type", "sword")
	if wt == "any": wt = "sword"
	var w = WM.build(h.weapon, wt, 1.0)
	w.name = "Heritage"
	add_child(w)
	w.position = p + Vector3(0, 0.9, 0)
	w.rotation_degrees = Vector3(180, 0, 12)
	FX.aura(w, Color(1.0, 0.85, 0.5), 0.35, 10, 1.0)
	add_interact("heritage", p, "Arme de " + h.name, 2.4)

func remove_heritage() -> void:
	var node = get_node_or_null("Heritage")
	if node: node.queue_free()
	remove_interact("heritage")

# ------------------------------------------------------------------ Boucle
func _process(delta: float) -> void:
	if not built: return
	for n in get_children():
		if n.has_meta("spin"):
			n.rotation.y += delta * 0.8
	_zone_t += delta
	if _zone_t > 0.35 and Game.player:
		_zone_t = 0.0
		_check_zones()
		if Game.reveal_map_at(Game.player.global_position):
			update_fog_texture()
	for i in range(enemies.size() - 1, -1, -1):
		if not is_instance_valid(enemies[i]):
			enemies.remove_at(i)

func _check_zones() -> void:
	var p = Game.player.global_position
	var best = ""
	var best_amb = "village"
	var best_r = 999.0
	for z in LAYOUT.ZONES:
		var d = Vector2(p.x, p.z).distance_to(z.pos)
		if d < z.r and z.r < best_r:
			best = z.name
			best_amb = z.amb
			best_r = z.r
	if best != zone_name:
		zone_name = best
		if best != "" and Game.hud:
			Game.hud.zone_title(best)
		if Game.story: Game.story.on_zone(best)
	var amb = "amb_forest" if best_amb in ["forest", "keep"] else ""
	if time_preset == "nuit": amb = "amb_night"
	Sfx.ambience(amb)
	# musique : combat si un ennemi agressif est proche
	var fighting = false
	for e in enemies:
		if is_instance_valid(e) and e.is_aggro() and e.global_position.distance_to(p) < 22.0:
			fighting = true
			if e.is_boss: Sfx.music("music_boss"); return
	Sfx.music("music_combat" if fighting else "music_explore")
