## Décors low-poly générés par code. Chaque fonction ajoute des primitives à un MeshBuilder
## avec une transformation de base X (position + orientation de l’objet).
extends RefCounted

const P = preload("res://scripts/gfx/prims.gd")

const PLASTER = Color(0.9, 0.84, 0.72)
const BEAM = Color(0.3, 0.19, 0.11)
const STONE = Color(0.55, 0.53, 0.5)
const STONE_D = Color(0.4, 0.39, 0.38)
const WOOD = Color(0.45, 0.3, 0.17)
const ROOF_COLS = [Color(0.62, 0.25, 0.18), Color(0.38, 0.28, 0.24), Color(0.52, 0.35, 0.2), Color(0.3, 0.33, 0.4)]

static func _a(b, X: Transform3D, mesh: Mesh, pos: Vector3, col: Color, kind := "cloth", rot := Vector3.ZERO, scl := Vector3.ONE, sway := -1.0) -> void:
	b.add(mesh, X * P.xf(pos, rot, scl), col, kind, sway)

## Maison à colombages. Façade (porte) vers +Z local.
static func house(b, X: Transform3D, w: float, d: float, h: float, roof_col: Color, wall := PLASTER, chimney := true, two_floors := false) -> Dictionary:
	_a(b, X, P.box(Vector3(w + 0.3, 0.6, d + 0.3)), Vector3(0, 0.1, 0), STONE_D, "stone")
	_a(b, X, P.box(Vector3(w, h, d)), Vector3(0, h / 2.0 + 0.3, 0), wall, "cloth")
	# colombages
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_a(b, X, P.box(Vector3(0.18, h, 0.18)), Vector3(sx * w / 2.0, h / 2.0 + 0.3, sz * d / 2.0), BEAM)
	for y in ([0.4, h * 0.5 + 0.3, h + 0.25] if two_floors else [0.4, h + 0.25]):
		_a(b, X, P.box(Vector3(w + 0.06, 0.14, 0.12)), Vector3(0, y, d / 2.0), BEAM)
		_a(b, X, P.box(Vector3(w + 0.06, 0.14, 0.12)), Vector3(0, y, -d / 2.0), BEAM)
		_a(b, X, P.box(Vector3(0.12, 0.14, d + 0.06)), Vector3(w / 2.0, y, 0), BEAM)
		_a(b, X, P.box(Vector3(0.12, 0.14, d + 0.06)), Vector3(-w / 2.0, y, 0), BEAM)
	var diag = rad_to_deg(atan2(h * 0.45, w * 0.25))
	for sx in [-1.0, 1.0]:
		_a(b, X, P.box(Vector3(0.1, sqrt(pow(h * 0.45, 2) + pow(w * 0.25, 2)) * 1.0, 0.1)), Vector3(sx * w * 0.32, h * 0.3 + 0.3, d / 2.0 + 0.02), BEAM, "cloth", Vector3(0, 0, sx * (90 - diag)))
	# toit à deux pans (faîtage selon X)
	var rise = d * 0.42
	var slope_len = sqrt(pow(d / 2.0 + 0.5, 2) + rise * rise)
	var ang = rad_to_deg(atan2(rise, d / 2.0 + 0.5))
	for sz in [-1.0, 1.0]:
		_a(b, X, P.box(Vector3(w + 0.9, 0.16, slope_len)), Vector3(0, h + 0.3 + rise / 2.0, sz * (d / 4.0 + 0.25)), roof_col, "cloth", Vector3(sz * ang, 0, 0))
		# rangées de tuiles
		for i in 3:
			var f = (i + 0.5) / 3.0
			_a(b, X, P.box(Vector3(w + 0.95, 0.06, 0.08)), Vector3(0, h + 0.3 + rise * (1.0 - f) + 0.1, sz * (d / 2.0 + 0.5) * f), roof_col.darkened(0.2), "cloth")
	_a(b, X, P.box(Vector3(w + 1.0, 0.2, 0.3)), Vector3(0, h + 0.3 + rise + 0.05, 0), roof_col.darkened(0.3))
	for sx in [-1.0, 1.0]:
		_a(b, X, P.prism(Vector3(d, rise, 0.2)), Vector3(sx * (w / 2.0 - 0.05), h + 0.3 + rise / 2.0, 0), wall, "cloth", Vector3(0, 90, 0))
	# porte, fenêtres, jardinières
	_a(b, X, P.box(Vector3(1.0, 1.9, 0.12)), Vector3(0, 1.25, d / 2.0 + 0.04), BEAM.darkened(0.2))
	_a(b, X, P.box(Vector3(1.2, 0.12, 0.2)), Vector3(0, 2.25, d / 2.0 + 0.06), BEAM)
	var wins = []
	for sx in [-1.0, 1.0]:
		wins.append(Vector3(sx * w * 0.3, 1.6, d / 2.0 + 0.05))
		wins.append(Vector3(sx * (w / 2.0 + 0.05), 1.6, 0))
		if two_floors:
			wins.append(Vector3(sx * w * 0.3, h * 0.5 + 1.4, d / 2.0 + 0.05))
	for wp in wins:
		var side = abs(wp.x) > w / 2.0
		var sz2 = Vector3(0.1, 0.7, 0.6) if side else Vector3(0.6, 0.7, 0.1)
		b.add_glow(P.box(sz2), X * P.xf(wp), Color(1.0, 0.62, 0.28))
		var fr = Vector3(0.16, 0.86, 0.76) if side else Vector3(0.76, 0.86, 0.16)
		_a(b, X, P.box(fr * Vector3(1, 1, 1)), wp + (Vector3(sign(wp.x) * 0.02, 0, 0) if side else Vector3(0, 0, 0.02)), BEAM, "cloth", Vector3.ZERO, Vector3(1, 1, 1) * 1.0)
		if not side and wp.y < 2.0:
			_a(b, X, P.box(Vector3(0.8, 0.18, 0.22)), wp + Vector3(0, -0.5, 0.1), WOOD)
			for k in 4:
				_a(b, X, P.sph(0.09, -1, 6, 3), wp + Vector3(-0.3 + k * 0.2, -0.36, 0.12), [Color(0.9, 0.3, 0.35), Color(0.95, 0.8, 0.3), Color(0.8, 0.45, 0.9), Color(0.95, 0.95, 0.9)][k], "leaf", Vector3.ZERO, Vector3.ONE, 0.3)
	var top = Vector3.ZERO
	if chimney:
		_a(b, X, P.box(Vector3(0.6, rise + 1.6, 0.6)), Vector3(w * 0.3, h + 0.3 + rise * 0.5 + 0.5, -d * 0.2), STONE, "stone")
		top = X * Vector3(w * 0.3, h + 0.3 + rise + 1.35, -d * 0.2)
	return {"chimney": top, "size": Vector3(w + 0.3, h + rise + 0.3, d + 0.3)}

static func well(b, X: Transform3D) -> void:
	for i in 10:
		var a = i * TAU / 10.0
		_a(b, X, P.box(Vector3(0.55, 0.8, 0.35)), Vector3(cos(a) * 1.0, 0.4, sin(a) * 1.0), STONE.lerp(STONE_D, (i % 3) * 0.3), "stone", Vector3(0, -rad_to_deg(a) + 90, 0))
	_a(b, X, P.cyl(0.85, 0.85, 0.1, 10), Vector3(0, 0.6, 0), Color(0.1, 0.18, 0.22), "metal")
	for sx in [-1.0, 1.0]:
		_a(b, X, P.box(Vector3(0.15, 2.2, 0.15)), Vector3(sx * 1.05, 1.5, 0), BEAM)
	_a(b, X, P.cyl(0.08, 0.08, 2.3, 6), Vector3(0, 2.3, 0), WOOD, "cloth", Vector3(0, 0, 90))
	for sz in [-1.0, 1.0]:
		_a(b, X, P.box(Vector3(2.8, 0.1, 1.0)), Vector3(0, 2.75, sz * 0.4), ROOF_COLS[0], "cloth", Vector3(sz * 32, 0, 0))
	_a(b, X, P.cyl(0.16, 0.13, 0.25, 8), Vector3(0.2, 1.4, 0), WOOD)

static func stall(b, X: Transform3D) -> void:
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_a(b, X, P.box(Vector3(0.12, 2.4, 0.12)), Vector3(sx * 1.4, 1.2, sz * 0.8), WOOD)
	_a(b, X, P.box(Vector3(3.0, 0.12, 1.4)), Vector3(0, 0.95, 0.2), WOOD)
	_a(b, X, P.box(Vector3(2.9, 0.85, 0.1)), Vector3(0, 0.5, 0.88), WOOD.darkened(0.2))
	for i in 6:
		var c = Color(0.85, 0.2, 0.2) if i % 2 == 0 else Color(0.95, 0.92, 0.85)
		_a(b, X, P.box(Vector3(0.52, 0.06, 2.0)), Vector3(-1.3 + i * 0.52, 2.45, 0.1), c, "cloth", Vector3(-12, 0, 0))
	var goods = [Color(0.8, 0.2, 0.25), Color(0.25, 0.5, 0.85), Color(0.3, 0.7, 0.35), Color(0.9, 0.75, 0.2)]
	for i in 8:
		_a(b, X, P.cyl(0.06, 0.08, 0.22, 6), Vector3(-1.1 + i * 0.3, 1.12, 0.45 + (i % 2) * 0.2), goods[i % 4], "metal")
	_a(b, X, P.box(Vector3(0.5, 0.4, 0.4)), Vector3(-1.9, 0.2, 0.4), WOOD)
	_a(b, X, P.box(Vector3(0.45, 0.35, 0.45)), Vector3(-1.85, 0.58, 0.4), WOOD.lightened(0.1), "cloth", Vector3(0, 20, 0))
	for i in 3:
		_a(b, X, P.sph(0.13, -1, 6, 4), Vector3(0.9 + i * 0.25, 1.1, 0.0), Color(0.9, 0.5, 0.15), "leaf", Vector3.ZERO, Vector3.ONE, 0.0)

static func barrel(b, X: Transform3D, pos: Vector3) -> void:
	_a(b, X, P.cyl(0.36, 0.36, 0.95, 10), pos + Vector3(0, 0.48, 0), WOOD)
	_a(b, X, P.cyl(0.4, 0.4, 0.95 * 0.75, 10), pos + Vector3(0, 0.48, 0), WOOD.darkened(0.1), "cloth", Vector3.ZERO, Vector3(1, 0.1, 1))
	for y in [0.15, 0.8]:
		_a(b, X, P.cyl(0.385, 0.385, 0.06, 10), pos + Vector3(0, y, 0), Color(0.35, 0.35, 0.37), "metal")

static func crate(b, X: Transform3D, pos: Vector3, s := 0.7, rot := 0.0) -> void:
	_a(b, X, P.box(Vector3(s, s, s)), pos + Vector3(0, s / 2.0, 0), WOOD.lightened(0.1), "cloth", Vector3(0, rot, 0))
	_a(b, X, P.box(Vector3(s + 0.03, 0.08, s + 0.03)), pos + Vector3(0, s * 0.85, 0), WOOD.darkened(0.25), "cloth", Vector3(0, rot, 0))
	_a(b, X, P.box(Vector3(s + 0.03, 0.08, s + 0.03)), pos + Vector3(0, s * 0.15, 0), WOOD.darkened(0.25), "cloth", Vector3(0, rot, 0))

static func lantern_post(b, X: Transform3D) -> void:
	_a(b, X, P.cyl(0.08, 0.1, 2.8, 6), Vector3(0, 1.4, 0), BEAM)
	_a(b, X, P.box(Vector3(0.6, 0.08, 0.08)), Vector3(0.25, 2.7, 0), BEAM)
	_a(b, X, P.box(Vector3(0.28, 0.06, 0.28)), Vector3(0.5, 2.62, 0), Color(0.2, 0.2, 0.2), "metal")
	b.add_glow(P.box(Vector3(0.2, 0.3, 0.2)), X * P.xf(Vector3(0.5, 2.42, 0)), Color(1.0, 0.75, 0.4))
	_a(b, X, P.cyl(0.0, 0.18, 0.15, 4), Vector3(0.5, 2.68, 0), Color(0.2, 0.2, 0.2), "metal", Vector3(0, 45, 0))

static func fence(b, a: Vector3, c: Vector3, gy_a: float, gy_c: float) -> void:
	var n = max(1, int(a.distance_to(c) / 2.0))
	for i in n + 1:
		var f = float(i) / n
		var p = a.lerp(c, f)
		p.y = lerp(gy_a, gy_c, f)
		b.add(P.box(Vector3(0.12, 1.1, 0.12)), P.xf(p + Vector3(0, 0.5, 0)), WOOD.darkened(0.15), "cloth")
	var dir = (c - a)
	var mid = (a + c) / 2.0
	mid.y = (gy_a + gy_c) / 2.0
	var yaw = rad_to_deg(atan2(-dir.z, dir.x))
	var pitch = rad_to_deg(atan2(gy_c - gy_a, Vector2(dir.x, dir.z).length()))
	for h in [0.45, 0.85]:
		b.add(P.box(Vector3(Vector2(dir.x, dir.z).length(), 0.08, 0.06)), P.xf(mid + Vector3(0, h, 0), Vector3(0, yaw, pitch)), WOOD, "cloth")

## Arbres. kind : pine, oak, birch, dead. Retourne le rayon du tronc (collision).
static func tree(b, pos: Vector3, kind: String, s: float, rng: RandomNumberGenerator, autumn := 0.0) -> float:
	var X = Transform3D(Basis(Vector3.UP, rng.randf() * TAU), pos)
	match kind:
		"pine":
			_a(b, X, P.cyl(0.12 * s, 0.22 * s, 2.0 * s, 6), Vector3(0, 1.0 * s, 0), Color(0.33, 0.22, 0.14))
			var g = Color(0.16, 0.34, 0.2).lerp(Color(0.22, 0.42, 0.22), rng.randf())
			for i in 4:
				var r = (1.7 - i * 0.35) * s
				_a(b, X, P.cyl(0.0, r, 1.7 * s, 7), Vector3(0, (1.6 + i * 0.95) * s, 0), g.lightened(i * 0.04), "leaf", Vector3(0, i * 20, 0), Vector3.ONE, 0.25 + i * 0.15)
			return 0.3 * s
		"oak":
			_a(b, X, P.cyl(0.2 * s, 0.32 * s, 2.6 * s, 7), Vector3(0, 1.3 * s, 0), Color(0.35, 0.24, 0.15))
			_a(b, X, P.cyl(0.08 * s, 0.14 * s, 1.4 * s, 5), Vector3(0.4 * s, 2.5 * s, 0), Color(0.35, 0.24, 0.15), "cloth", Vector3(0, 0, -40))
			var g2 = Color(0.3, 0.5, 0.2).lerp(Color(0.42, 0.58, 0.22), rng.randf())
			g2 = g2.lerp([Color(0.85, 0.45, 0.15), Color(0.9, 0.7, 0.2), Color(0.7, 0.25, 0.15)][rng.randi() % 3], autumn)
			var blobs = [Vector3(0, 3.6, 0), Vector3(1.0, 3.2, 0.4), Vector3(-0.9, 3.3, -0.3), Vector3(0.2, 4.3, -0.5), Vector3(-0.3, 3.0, 0.9)]
			for i in blobs.size():
				var r2 = (1.25 - i * 0.08) * s
				_a(b, X, P.sph(r2, r2 * 1.7, 7, 4), blobs[i] * s, g2.lightened(i * 0.03), "leaf", Vector3(rng.randf() * 40, rng.randf() * 90, 0), Vector3.ONE, 0.45)
			return 0.4 * s
		"birch":
			_a(b, X, P.cyl(0.1 * s, 0.14 * s, 3.6 * s, 6), Vector3(0, 1.8 * s, 0), Color(0.9, 0.88, 0.82))
			for i in 4:
				_a(b, X, P.box(Vector3(0.22 * s, 0.06 * s, 0.05 * s)), Vector3(0, (0.6 + i * 0.8) * s, 0.11 * s), Color(0.15, 0.15, 0.15), "cloth", Vector3(0, i * 70, 0))
			var g3 = Color(0.55, 0.7, 0.25).lerp(Color(0.85, 0.75, 0.25), autumn + rng.randf() * 0.3)
			for v in [Vector3(0, 3.8, 0), Vector3(0.5, 3.2, 0.2), Vector3(-0.4, 3.4, -0.2)]:
				_a(b, X, P.sph(0.85 * s, 1.6 * s, 6, 4), v * s, g3, "leaf", Vector3.ZERO, Vector3.ONE, 0.5)
			return 0.22 * s
		"dead":
			var dc = Color(0.25, 0.22, 0.2)
			_a(b, X, P.cyl(0.12 * s, 0.25 * s, 3.4 * s, 6), Vector3(0, 1.7 * s, 0), dc)
			for i in 4:
				var a = i * 90.0 + rng.randf() * 40.0
				_a(b, X, P.cyl(0.03 * s, 0.08 * s, 1.5 * s, 4), Vector3(0, (2.0 + i * 0.4) * s, 0), dc, "cloth", Vector3(0, a, 50 + rng.randf() * 20), Vector3.ONE)
			return 0.3 * s
	return 0.3

static func rock(b, pos: Vector3, s: float, rng: RandomNumberGenerator, moss := true) -> void:
	var X = Transform3D(Basis.from_euler(Vector3(rng.randf() * 0.4, rng.randf() * TAU, rng.randf() * 0.4)), pos)
	var c = Color(0.5, 0.48, 0.46).lerp(Color(0.38, 0.37, 0.38), rng.randf())
	_a(b, X, P.sph(s, s * 1.4, 6, 4), Vector3(0, s * 0.35, 0), c, "stone", Vector3.ZERO, Vector3(1.2, 0.8, 1.0))
	if moss:
		_a(b, X, P.sph(s * 0.8, s * 0.6, 6, 3), Vector3(0, s * 0.8, 0), Color(0.3, 0.45, 0.2), "cloth", Vector3.ZERO, Vector3(1.2, 0.5, 1.0))

static func bush(b, pos: Vector3, s: float, rng: RandomNumberGenerator, flowers := false) -> void:
	var X = Transform3D(Basis(Vector3.UP, rng.randf() * TAU), pos)
	var g = Color(0.25, 0.45, 0.18).lerp(Color(0.38, 0.55, 0.2), rng.randf())
	for v in [Vector3(0, 0.35, 0), Vector3(0.4, 0.28, 0.1), Vector3(-0.35, 0.3, -0.15)]:
		_a(b, X, P.sph(0.45 * s, 0.75 * s, 6, 4), v * s, g, "leaf", Vector3.ZERO, Vector3.ONE, 0.25)
	if flowers:
		var fc = [Color(0.95, 0.4, 0.55), Color(1.0, 0.85, 0.3), Color(0.95, 0.95, 1.0), Color(0.7, 0.5, 1.0)][rng.randi() % 4]
		for i in 5:
			_a(b, X, P.sph(0.07 * s, -1, 5, 3), Vector3(rng.randf_range(-0.5, 0.5), 0.62, rng.randf_range(-0.4, 0.4)) * s, fc, "leaf", Vector3.ZERO, Vector3.ONE, 0.25)

static func tent(b, X: Transform3D, col: Color) -> void:
	_a(b, X, P.cyl(0.0, 1.9, 2.6, 6), Vector3(0, 1.3, 0), col)
	_a(b, X, P.cyl(0.05, 0.05, 3.2, 4), Vector3(0, 1.6, 0), WOOD)
	_a(b, X, P.box(Vector3(0.8, 1.2, 0.05)), Vector3(0, 0.6, 1.62), col.darkened(0.5), "cloth", Vector3(-28, 0, 0))

static func campfire(b, X: Transform3D) -> void:
	for i in 8:
		var a = i * TAU / 8.0
		_a(b, X, P.sph(0.2, 0.25, 5, 3), Vector3(cos(a) * 0.7, 0.08, sin(a) * 0.7), STONE_D, "stone")
	for i in 4:
		_a(b, X, P.cyl(0.07, 0.08, 1.0, 5), Vector3(0, 0.18, 0), Color(0.25, 0.15, 0.08), "cloth", Vector3(70, i * 45, 0))
	b.add_glow(P.sph(0.3, 0.15, 6, 3), X * P.xf(Vector3(0, 0.08, 0)), Color(1.0, 0.4, 0.1))

static func log_bench(b, X: Transform3D) -> void:
	_a(b, X, P.cyl(0.22, 0.22, 1.8, 7), Vector3(0, 0.22, 0), Color(0.38, 0.25, 0.15), "cloth", Vector3(0, 0, 90))

static func standing_stone(b, X: Transform3D, h: float) -> void:
	_a(b, X, P.box(Vector3(0.9, h, 0.6)), Vector3(0, h / 2.0 - 0.2, 0), Color(0.5, 0.52, 0.55), "stone", Vector3(3, 0, 4))
	_a(b, X, P.box(Vector3(0.6, 0.4, 0.4)), Vector3(0, h - 0.1, 0), Color(0.3, 0.45, 0.25), "cloth", Vector3(3, 0, 4), Vector3(1.6, 0.4, 1.6))

static func grave(b, X: Transform3D, col := Color(0.55, 0.55, 0.57)) -> void:
	_a(b, X, P.box(Vector3(0.7, 0.9, 0.18)), Vector3(0, 0.45, 0), col, "stone")
	_a(b, X, P.cyl(0.35, 0.35, 0.18, 8), Vector3(0, 0.9, 0), col, "stone", Vector3(90, 0, 0))
	_a(b, X, P.box(Vector3(0.7, 0.12, 1.4)), Vector3(0, 0.06, 0.7), Color(0.35, 0.3, 0.25), "cloth")

static func wall_seg(b, X: Transform3D, length: float, h: float, thick := 1.4, col := STONE) -> void:
	_a(b, X, P.box(Vector3(length, h, thick)), Vector3(0, h / 2.0, 0), col, "stone")
	# créneaux et pierres saillantes
	var n = int(length / 1.2)
	for i in n:
		if i % 2 == 0:
			_a(b, X, P.box(Vector3(0.7, 0.6, thick + 0.1)), Vector3(-length / 2.0 + 0.6 + i * 1.2, h + 0.3, 0), col.darkened(0.08), "stone")
	for i in int(length / 2.0):
		_a(b, X, P.box(Vector3(0.6, 0.3, 0.08)), Vector3(-length / 2.0 + 1.0 + i * 2.0, 0.6 + fmod(i * 1.37, 2.0), thick / 2.0 + 0.02), col.darkened(0.15), "stone")
