## Modèles 3D des armes, générés par code. Origine = point de prise en main, lame vers +Y, tranchant vers -Z.
extends RefCounted

const MB = preload("res://scripts/gfx/mesh_builder.gd")
const P = preload("res://scripts/gfx/prims.gd")

const WOOD = Color(0.36, 0.22, 0.12)
const DARKWOOD = Color(0.22, 0.13, 0.08)
const LEATHER = Color(0.28, 0.17, 0.1)
const GOLD = Color(0.85, 0.66, 0.3)

static func build(weapon_id: String, wtype: String, scale := 1.0) -> Node3D:
	var w = DB.weapon(weapon_id)
	var col: Color = w.get("color", Color(0.75, 0.75, 0.8))
	var glow = w.get("glow", null)
	var root = Node3D.new()
	root.name = "Weapon"
	var b = MB.new()
	match wtype:
		"sword": _sword(b, col, glow, 1.0)
		"axe": _axe(b, col, glow)
		"hammer": _hammer(b, col, glow)
		"mace": _mace(b, col, glow)
		"daggers": _sword(b, col, glow, 0.42)
		"bow": _bow(b, col, glow)
		"staff": _staff(b, col, glow)
		_: _sword(b, col, glow, 1.0)
	b.commit(root)
	root.scale = Vector3.ONE * scale
	return root

static func _sword(b, col: Color, glow, s: float) -> void:
	var L = 0.9 * s
	b.add(P.cyl(0.022, 0.024, 0.2, 6), P.xf(Vector3(0, 0, 0)), LEATHER, "cloth")
	b.add(P.sph(0.035, -1, 8, 4), P.xf(Vector3(0, -0.12, 0)), GOLD, "gold")
	b.add(P.box(Vector3(0.24 * max(s, 0.6), 0.035, 0.055)), P.xf(Vector3(0, 0.115, 0)), GOLD if s > 0.5 else Color(0.5, 0.5, 0.52), "gold")
	b.add(P.box(Vector3(0.07 * max(s, 0.7), L, 0.016)), P.xf(Vector3(0, 0.13 + L / 2.0, 0)), col, "metal")
	b.add(P.prism(Vector3(0.07 * max(s, 0.7), 0.13 * s + 0.04, 0.016)), P.xf(Vector3(0, 0.13 + L + 0.06 * s + 0.02, 0)), col, "metal")
	if glow != null:
		b.add_glow(P.box(Vector3(0.016, L * 0.85, 0.02)), P.xf(Vector3(0, 0.13 + L * 0.48, 0)), glow)

static func _axe(b, col: Color, glow) -> void:
	b.add(P.cyl(0.026, 0.03, 0.9, 6), P.xf(Vector3(0, 0.3, 0)), WOOD, "cloth")
	b.add(P.cyl(0.032, 0.032, 0.12, 6), P.xf(Vector3(0, -0.05, 0)), LEATHER, "cloth")
	b.add(P.box(Vector3(0.06, 0.12, 0.09)), P.xf(Vector3(0, 0.68, 0)), col.darkened(0.3), "metal")
	var bas = Basis(Vector3(0, 1, 0), Vector3(0, 0, 1), Vector3(1, 0, 0))
	b.add(P.prism(Vector3(0.36, 0.24, 0.035)), Transform3D(bas, Vector3(0, 0.68, -0.15)), col, "metal")
	b.add(P.prism(Vector3(0.16, 0.1, 0.03)), Transform3D(bas.rotated(Vector3.UP, PI), Vector3(0, 0.68, 0.08)), col.darkened(0.2), "metal")
	if glow != null:
		b.add_glow(P.box(Vector3(0.04, 0.34, 0.02)), P.xf(Vector3(0, 0.68, -0.27)), glow)

static func _hammer(b, col: Color, glow) -> void:
	b.add(P.cyl(0.028, 0.032, 0.95, 6), P.xf(Vector3(0, 0.32, 0)), DARKWOOD, "cloth")
	b.add(P.cyl(0.035, 0.035, 0.14, 6), P.xf(Vector3(0, -0.05, 0)), LEATHER, "cloth")
	b.add(P.box(Vector3(0.17, 0.19, 0.36)), P.xf(Vector3(0, 0.82, 0)), col, "metal")
	b.add(P.box(Vector3(0.19, 0.05, 0.38)), P.xf(Vector3(0, 0.82, 0)), col.darkened(0.35), "metal")
	b.add(P.cyl(0.05, 0.03, 0.12, 6), P.xf(Vector3(0, 0.98, 0)), col.darkened(0.2), "metal")
	if glow != null:
		b.add_glow(P.box(Vector3(0.2, 0.03, 0.39)), P.xf(Vector3(0, 0.86, 0)), glow)

static func _mace(b, col: Color, glow) -> void:
	b.add(P.cyl(0.026, 0.03, 0.62, 6), P.xf(Vector3(0, 0.2, 0)), DARKWOOD, "cloth")
	b.add(P.sph(0.1, -1, 8, 5), P.xf(Vector3(0, 0.58, 0)), col, "metal")
	for i in 6:
		var a = i * TAU / 6.0
		var d = Vector3(cos(a), 0, sin(a))
		b.add(P.cyl(0.0, 0.035, 0.09, 4), Transform3D(Basis(Quaternion(Vector3.UP, d)), Vector3(0, 0.58, 0) + d * 0.1), col.darkened(0.2), "metal")
	b.add(P.cyl(0.0, 0.035, 0.1, 4), P.xf(Vector3(0, 0.7, 0)), col.darkened(0.2), "metal")
	if glow != null:
		b.add_glow(P.sph(0.06, -1, 6, 3), P.xf(Vector3(0, 0.58, -0.07)), glow)

static func _bow(b, col: Color, glow) -> void:
	# deux branches courbées vers l’arrière (+Z), corde tendue
	var pts = [Vector3(0, 0, 0), Vector3(0, 0.3, -0.03), Vector3(0, 0.55, 0.04), Vector3(0, 0.72, 0.16)]
	for sgn in [1.0, -1.0]:
		for i in 3:
			var a = pts[i] * Vector3(1, sgn, 1)
			var c = pts[i + 1] * Vector3(1, sgn, 1)
			var mid = (a + c) / 2.0
			var dir = (c - a).normalized()
			b.add(P.cyl(0.018 - i * 0.003, 0.022 - i * 0.003, a.distance_to(c), 5), Transform3D(Basis(Quaternion(Vector3.UP, dir)), mid), col, "cloth")
	b.add(P.cyl(0.004, 0.004, 1.44, 3), P.xf(Vector3(0, 0, 0.16)), Color(0.9, 0.88, 0.8), "cloth")
	b.add(P.cyl(0.028, 0.028, 0.14, 6), P.xf(Vector3(0, 0, 0)), LEATHER, "cloth")
	if glow != null:
		b.add_glow(P.sph(0.03, -1, 6, 3), P.xf(Vector3(0, 0.72, 0.16)), glow)
		b.add_glow(P.sph(0.03, -1, 6, 3), P.xf(Vector3(0, -0.72, 0.16)), glow)

static func _staff(b, col: Color, glow) -> void:
	b.add(P.cyl(0.026, 0.032, 1.7, 6), P.xf(Vector3(0, 0.35, 0)), WOOD, "cloth")
	b.add(P.cyl(0.036, 0.036, 0.16, 6), P.xf(Vector3(0, 0.0, 0)), LEATHER, "cloth")
	b.add(P.torus(0.07, 0.1, 10), P.xf(Vector3(0, 1.28, 0), Vector3(90, 0, 0)), GOLD, "gold")
	for i in 3:
		var a = i * TAU / 3.0
		var d = Vector3(cos(a), 0, sin(a))
		b.add(P.cyl(0.008, 0.02, 0.22, 4), Transform3D(Basis(Quaternion(Vector3.UP, (Vector3.UP + d * 0.5).normalized())), Vector3(0, 1.22, 0) + d * 0.05), DARKWOOD, "cloth")
	var g = glow if glow != null else col
	b.add_glow(P.sph(0.075, -1, 10, 6), P.xf(Vector3(0, 1.3, 0)), g)

static func build_shield(col: Color, trim: Color) -> Node3D:
	var root = Node3D.new()
	var b = MB.new()
	b.add(P.cyl(0.3, 0.3, 0.05, 12), P.xf(Vector3.ZERO, Vector3(90, 0, 0)), col, "cloth")
	b.add(P.torus(0.28, 0.32, 14), P.xf(Vector3.ZERO, Vector3(90, 0, 0)), trim, "metal")
	b.add(P.hemi(0.08, 8, 3), P.xf(Vector3(0, 0, -0.025), Vector3(-90, 0, 0)), trim, "metal")
	b.add(P.box(Vector3(0.05, 0.42, 0.02)), P.xf(Vector3(0, 0, -0.03)), trim.darkened(0.1), "metal")
	b.add(P.box(Vector3(0.42, 0.05, 0.02)), P.xf(Vector3(0, 0.05, -0.03)), trim.darkened(0.1), "metal")
	b.commit(root)
	return root

static func build_arrow() -> Node3D:
	var root = Node3D.new()
	var b = MB.new()
	b.add(P.cyl(0.008, 0.008, 0.7, 4), P.xf(Vector3.ZERO, Vector3(90, 0, 0)), WOOD, "cloth")
	b.add(P.cyl(0.0, 0.022, 0.07, 4), P.xf(Vector3(0, 0, -0.38), Vector3(-90, 0, 0)), Color(0.6, 0.6, 0.62), "metal")
	b.add(P.box(Vector3(0.05, 0.004, 0.1)), P.xf(Vector3(0, 0, 0.3)), Color(0.9, 0.9, 0.85), "cloth")
	b.add(P.box(Vector3(0.004, 0.05, 0.1)), P.xf(Vector3(0, 0, 0.3)), Color(0.9, 0.9, 0.85), "cloth")
	b.commit(root, false)
	return root
