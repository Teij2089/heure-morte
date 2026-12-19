## Effets : feu, fumée, lucioles, poussière, étincelles, ondes de choc, nombres de dégâts.
extends RefCounted

const Mat = preload("res://scripts/gfx/mat.gd")
const P = preload("res://scripts/gfx/prims.gd")

static var _tex: Texture2D = null
static var _mats := {}
static var quality := 1  # 0 bas, 1 moyen, 2 haut

static func soft_tex() -> Texture2D:
	if _tex: return _tex
	var g = Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	g.add_point(0.35, Color(1, 1, 1, 0.65))
	var t = GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(1.0, 0.5)
	t.width = 64; t.height = 64
	_tex = t
	return t

static func pmat(additive := true) -> StandardMaterial3D:
	var key = "p%s" % additive
	if _mats.has(key): return _mats[key]
	var m = StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if additive: m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = soft_tex()
	m.disable_receive_shadows = true
	_mats[key] = m
	return m

static func ramp(cols: Array, offs: Array) -> GradientTexture1D:
	var g = Gradient.new()
	g.offsets = PackedFloat32Array(offs)
	g.colors = PackedColorArray(cols)
	var t = GradientTexture1D.new()
	t.gradient = g
	return t

static func curve(pts: Array) -> CurveTexture:
	var c = Curve.new()
	for p in pts: c.add_point(p)
	var t = CurveTexture.new()
	t.curve = c
	return t

static func _particles(amount: int, life: float, size: float, additive := true) -> GPUParticles3D:
	var p = GPUParticles3D.new()
	p.amount = max(1, int(amount * [0.5, 0.8, 1.0][quality]))
	p.lifetime = life
	var q = QuadMesh.new()
	q.size = Vector2(size, size)
	q.material = pmat(additive)
	p.draw_pass_1 = q
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.visibility_aabb = AABB(Vector3(-6, -2, -6), Vector3(12, 12, 12))
	return p

static func fire(parent: Node3D, pos: Vector3, s := 1.0, light := true) -> Node3D:
	var root = Node3D.new()
	root.position = pos
	parent.add_child(root)
	var p = _particles(int(28 * s), 0.9, 0.55 * s)
	var m = ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	m.emission_sphere_radius = 0.18 * s
	m.direction = Vector3(0, 1, 0)
	m.spread = 12.0
	m.initial_velocity_min = 0.6 * s
	m.initial_velocity_max = 1.4 * s
	m.gravity = Vector3(0, 1.2, 0)
	m.scale_min = 0.6; m.scale_max = 1.2
	m.scale_curve = curve([Vector2(0, 0.6), Vector2(0.3, 1.0), Vector2(1, 0.1)])
	m.color_ramp = ramp([Color(1.0, 0.9, 0.5, 1.0), Color(1.0, 0.5, 0.1, 0.9), Color(0.8, 0.15, 0.05, 0.5), Color(0.2, 0.05, 0.02, 0.0)], [0.0, 0.3, 0.65, 1.0])
	p.process_material = m
	root.add_child(p)
	var e = _particles(int(10 * s), 1.6, 0.07 * s)
	var em = ParticleProcessMaterial.new()
	em.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	em.emission_sphere_radius = 0.2 * s
	em.direction = Vector3(0, 1, 0); em.spread = 25.0
	em.initial_velocity_min = 1.0; em.initial_velocity_max = 2.5
	em.gravity = Vector3(0, 0.5, 0)
	em.turbulence_enabled = true; em.turbulence_noise_strength = 1.5
	em.color_ramp = ramp([Color(1, 0.8, 0.3, 1), Color(1, 0.4, 0.1, 0)], [0.0, 1.0])
	e.process_material = em
	root.add_child(e)
	if light:
		var l = OmniLight3D.new()
		l.light_color = Color(1.0, 0.62, 0.3)
		l.light_energy = 2.2 * s
		l.omni_range = 7.0 * s
		l.position = Vector3(0, 0.5 * s, 0)
		l.shadow_enabled = false
		l.set_script(preload("res://scripts/gfx/flicker.gd"))
		root.add_child(l)
	return root

static func smoke(parent: Node3D, pos: Vector3, s := 1.0) -> GPUParticles3D:
	var p = _particles(10, 4.0, 0.9 * s, false)
	var m = ParticleProcessMaterial.new()
	m.direction = Vector3(0.2, 1, 0); m.spread = 10.0
	m.initial_velocity_min = 0.4; m.initial_velocity_max = 0.8
	m.gravity = Vector3(0.15, 0.2, 0)
	m.scale_curve = curve([Vector2(0, 0.4), Vector2(1, 1.6)])
	m.color_ramp = ramp([Color(0.5, 0.5, 0.52, 0.0), Color(0.45, 0.45, 0.48, 0.35), Color(0.4, 0.4, 0.42, 0.0)], [0.0, 0.2, 1.0])
	p.process_material = m
	p.position = pos
	p.visibility_aabb = AABB(Vector3(-4, -1, -4), Vector3(8, 10, 8))
	parent.add_child(p)
	return p

static func motes(parent: Node3D, pos: Vector3, extents: Vector3, amount: int, col: Color, size := 0.08, life := 6.0) -> GPUParticles3D:
	var p = _particles(amount, life, size)
	var m = ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	m.emission_box_extents = extents
	m.direction = Vector3(0, 1, 0); m.spread = 180.0
	m.initial_velocity_min = 0.05; m.initial_velocity_max = 0.3
	m.gravity = Vector3(0, 0.02, 0)
	m.turbulence_enabled = true
	m.turbulence_noise_strength = 0.6
	m.turbulence_noise_scale = 4.0
	m.color_ramp = ramp([Color(col.r, col.g, col.b, 0), Color(col.r, col.g, col.b, col.a), Color(col.r, col.g, col.b, col.a), Color(col.r, col.g, col.b, 0)], [0.0, 0.2, 0.8, 1.0])
	p.process_material = m
	p.position = pos
	p.visibility_aabb = AABB(-extents - Vector3(2, 2, 2), extents * 2 + Vector3(4, 4, 4))
	parent.add_child(p)
	return p

static func aura(parent: Node3D, col: Color, radius := 0.5, amount := 16, height := 1.6) -> GPUParticles3D:
	var p = _particles(amount, 1.4, 0.18)
	var m = ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_RING
	m.emission_ring_axis = Vector3(0, 1, 0)
	m.emission_ring_radius = radius
	m.emission_ring_inner_radius = radius * 0.6
	m.emission_ring_height = 0.1
	m.direction = Vector3(0, 1, 0); m.spread = 10.0
	m.initial_velocity_min = height * 0.5; m.initial_velocity_max = height
	m.gravity = Vector3.ZERO
	m.scale_curve = curve([Vector2(0, 1), Vector2(1, 0)])
	m.color_ramp = ramp([Color(col.r, col.g, col.b, 0.9), Color(col.r, col.g, col.b, 0)], [0.0, 1.0])
	p.process_material = m
	parent.add_child(p)
	return p

## Gerbe d’étincelles ponctuelle (impact), se supprime seule
static func burst(world: Node, pos: Vector3, col: Color, amount := 14, speed := 4.0, size := 0.12) -> void:
	var p = _particles(amount, 0.5, size)
	p.one_shot = true
	p.explosiveness = 0.95
	var m = ParticleProcessMaterial.new()
	m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	m.emission_sphere_radius = 0.1
	m.direction = Vector3(0, 1, 0); m.spread = 180.0
	m.initial_velocity_min = speed * 0.5; m.initial_velocity_max = speed
	m.gravity = Vector3(0, -9, 0)
	m.scale_curve = curve([Vector2(0, 1), Vector2(1, 0)])
	m.color_ramp = ramp([Color(1, 1, 1, 1), col, Color(col.r, col.g, col.b, 0)], [0.0, 0.25, 1.0])
	p.process_material = m
	world.add_child(p)
	p.global_position = pos
	p.emitting = true
	world.get_tree().create_timer(1.2).timeout.connect(p.queue_free)

## Onde de choc au sol
static func ring(world: Node, pos: Vector3, radius: float, col: Color, dur := 0.45) -> void:
	var mi = MeshInstance3D.new()
	mi.mesh = P.torus(0.85, 1.0, 24)
	var mat = Mat.additive(Color(col.r, col.g, col.b, 1.0)).duplicate()
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(mi)
	mi.global_position = pos + Vector3(0, 0.15, 0)
	mi.scale = Vector3(0.2, 0.3, 0.2)
	var tw = mi.create_tween().set_parallel(true)
	tw.tween_property(mi, "scale", Vector3(radius, 0.3, radius), dur).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tw.tween_property(mat, "albedo_color:a", 0.0, dur)
	tw.chain().tween_callback(mi.queue_free)

## Colonne de lumière (soin, jugement, révélation)
static func pillar(world: Node, pos: Vector3, col: Color, dur := 1.0, radius := 1.2) -> void:
	var mi = MeshInstance3D.new()
	mi.mesh = P.cyl(radius, radius, 8.0, 16)
	var mat = Mat.additive(Color(col.r, col.g, col.b, 0.7)).duplicate()
	mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(mi)
	mi.global_position = pos + Vector3(0, 4.0, 0)
	mi.scale = Vector3(0.1, 1, 0.1)
	var tw = mi.create_tween()
	tw.tween_property(mi, "scale", Vector3(1, 1, 1), 0.15)
	tw.tween_property(mat, "albedo_color:a", 0.0, dur)
	tw.tween_callback(mi.queue_free)

static func damage_number(world: Node, pos: Vector3, text: String, col: Color, big := false) -> void:
	var l = Label3D.new()
	l.text = text
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.no_depth_test = true
	l.fixed_size = true
	l.pixel_size = 0.0022 if big else 0.0016
	l.font_size = 64
	l.outline_size = 14
	l.modulate = col
	l.outline_modulate = Color(0, 0, 0, 0.85)
	var f = load("res://assets/fonts/nunito_black.ttf")
	if f: l.font = f
	world.add_child(l)
	l.global_position = pos + Vector3(randf_range(-0.3, 0.3), 0, randf_range(-0.3, 0.3))
	var tw = l.create_tween().set_parallel(true)
	tw.tween_property(l, "global_position", l.global_position + Vector3(0, 1.4, 0), 0.9).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tw.tween_property(l, "modulate:a", 0.0, 0.9).set_delay(0.35)
	tw.chain().tween_callback(l.queue_free)
