## Terrain : fonction de hauteur analytique, maillage low-poly à facettes, collisions, image de carte.
extends RefCounted

const LAYOUT = preload("res://data/world_layout.gd")
const MB = preload("res://scripts/gfx/mesh_builder.gd")

const STEP = 2.0
const N = 128                      # quads par côté
const HALF = 128.0
const KEEP = Vector2(66, -78)
const SHRINE = Vector2(-78, 54)
const VILLAGE = Vector2(0, 32)
const LAKE = Vector2(58, 42)
const RAV_M = Vector2(41, -55)

static var noise: FastNoiseLite
static var noise2: FastNoiseLite
static var cnoise: FastNoiseLite
static var heights := PackedFloat32Array()
static var path_grid := PackedFloat32Array()
static var ready := false

static func init() -> void:
	noise = FastNoiseLite.new()
	noise.seed = 1337
	noise.frequency = 0.012
	noise.fractal_octaves = 3
	noise2 = FastNoiseLite.new()
	noise2.seed = 99
	noise2.frequency = 0.07
	cnoise = FastNoiseLite.new()
	cnoise.seed = 7
	cnoise.frequency = 0.05
	_build_path_grid()
	heights.resize((N + 1) * (N + 1))
	for z in N + 1:
		for x in N + 1:
			heights[z * (N + 1) + x] = height(x * STEP - HALF, z * STEP - HALF)
	ready = true

static func river_z(x: float) -> float:
	return -25.0 + 5.0 * sin(x * 0.045)

static func _seg_dist(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab = b - a
	var t = clamp((p - a).dot(ab) / max(ab.length_squared(), 0.0001), 0.0, 1.0)
	return p.distance_to(a + ab * t)

static func _build_path_grid() -> void:
	path_grid.resize((N + 1) * (N + 1))
	for z in N + 1:
		for x in N + 1:
			var p = Vector2(x * STEP - HALF, z * STEP - HALF)
			var d = 999.0
			for path in LAYOUT.PATHS:
				for i in path.size() - 1:
					d = min(d, _seg_dist(p, path[i], path[i + 1]))
			path_grid[z * (N + 1) + x] = d

static func path_dist(x: float, z: float) -> float:
	var fx = clamp((x + HALF) / STEP, 0.0, N - 0.001)
	var fz = clamp((z + HALF) / STEP, 0.0, N - 0.001)
	var ix = int(fx); var iz = int(fz)
	var tx = fx - ix; var tz = fz - iz
	var w = N + 1
	var a = lerp(path_grid[iz * w + ix], path_grid[iz * w + ix + 1], tx)
	var b = lerp(path_grid[(iz + 1) * w + ix], path_grid[(iz + 1) * w + ix + 1], tx)
	return lerp(a, b, tz)

static func height(x: float, z: float) -> float:
	var p = Vector2(x, z)
	var h = noise.get_noise_2d(x, z) * 3.2 + noise2.get_noise_2d(x, z) * 0.6 + 1.4
	# colline du fort
	var dk = p.distance_to(KEEP)
	var hill = 16.0 * (1.0 - smoothstep(20.0, 60.0, dk))
	if dk < 21.0:
		h = 16.0 + noise2.get_noise_2d(x, z) * 0.25
	else:
		h += hill
	# colline du sanctuaire
	var ds = p.distance_to(SHRINE)
	h += 9.0 * (1.0 - smoothstep(6.0, 34.0, ds))
	if ds < 7.0: h = max(h, 9.0 + 1.4)
	# montagnes en bordure
	var e = max(abs(x), abs(z))
	h += smoothstep(98.0, 124.0, e) * (24.0 + noise.get_noise_2d(x * 2.0, z * 2.0) * 9.0)
	# village aplani
	var dv = p.distance_to(VILLAGE)
	h = lerp(h, 1.2, 1.0 - smoothstep(30.0, 44.0, dv))
	# camps aplanis
	h = lerp(h, 1.0 + noise.get_noise_2d(x, z), 1.0 - smoothstep(10.0, 16.0, p.distance_to(Vector2(-80, -88))))
	# chemins légèrement aplanis
	var pd = path_dist(x, z)
	if pd < 4.0 and dk > 21.0:
		h = lerp(h, h * 0.92 + 0.1, (1.0 - pd / 4.0) * 0.5)
	# rivière
	var dr = abs(z - river_z(x))
	h = lerp(h, -2.3, 1.0 - smoothstep(4.5, 11.0, dr))
	# lac
	var dl = p.distance_to(LAKE)
	h = lerp(h, -2.6, 1.0 - smoothstep(13.0, 22.0, dl))
	# ravin (radial, coupé par le pont de corde)
	var D = (RAV_M - KEEP).normalized()
	var Nn = Vector2(D.y, -D.x)
	var rel = p - RAV_M
	var along = rel.dot(D)
	var across = abs(rel.dot(Nn))
	if along > -12.0 and along < 22.0:
		var rf = 1.0 - smoothstep(2.5, 5.8, across)
		rf *= smoothstep(-12.0, -8.5, along) * (1.0 - smoothstep(17.0, 22.0, along))
		h = lerp(h, -1.5, rf)
	return h

## Hauteur exacte du maillage (interpolation par triangle)
static func ground(x: float, z: float) -> float:
	var fx = clamp((x + HALF) / STEP, 0.0, N - 0.0001)
	var fz = clamp((z + HALF) / STEP, 0.0, N - 0.0001)
	var ix = int(fx); var iz = int(fz)
	var tx = fx - ix; var tz = fz - iz
	var w = N + 1
	var h00 = heights[iz * w + ix]
	var h10 = heights[iz * w + ix + 1]
	var h01 = heights[(iz + 1) * w + ix]
	var h11 = heights[(iz + 1) * w + ix + 1]
	if tx + tz <= 1.0:
		return h00 + (h10 - h00) * tx + (h01 - h00) * tz
	return h11 + (h01 - h11) * (1.0 - tx) + (h10 - h11) * (1.0 - tz)

static func is_forest(x: float, z: float) -> float:
	# masque de forêt (0..1)
	var f = 0.0
	if z < -30.0 and x < 10.0:
		f = smoothstep(-30.0, -40.0, z) * smoothstep(10.0, -2.0, x)
	f = max(f, (1.0 - smoothstep(20.0, 40.0, Vector2(x, z).distance_to(Vector2(-90, 10)))) * 0.8)
	f = max(f, (1.0 - smoothstep(25.0, 45.0, Vector2(x, z).distance_to(Vector2(-60, 90)))) * 0.7)
	f = max(f, smoothstep(92.0, 104.0, max(abs(x), abs(z))) * 0.6)
	return f

static func color_at(x: float, z: float, h: float, slope: float) -> Color:
	var n = cnoise.get_noise_2d(x, z)
	var grassA = Color(0.38, 0.56, 0.22)
	var grassB = Color(0.52, 0.64, 0.26)
	var c = grassA.lerp(grassB, n * 0.5 + 0.5)
	var fm = is_forest(x, z)
	c = c.lerp(Color(0.2, 0.35, 0.15).lerp(Color(0.3, 0.28, 0.15), max(0.0, n)), fm * 0.85)
	# zones corrompues
	var dc = min(Vector2(x, z).distance_to(Vector2(-96, -46)), Vector2(x, z).distance_to(Vector2(66, -78)) + 4.0)
	c = c.lerp(Color(0.3, 0.26, 0.3), (1.0 - smoothstep(8.0, 22.0, dc)) * 0.6)
	if Vector2(x, z).distance_to(KEEP) < 22.0:
		c = c.lerp(Color(0.42, 0.42, 0.36), 0.55)
	# chemins
	var pd = path_dist(x, z)
	c = c.lerp(Color(0.56, 0.43, 0.29).lerp(Color(0.5, 0.4, 0.3), n * 0.5 + 0.5), (1.0 - smoothstep(1.2, 2.6, pd)) * 0.9)
	# place pavée
	var dpl = Vector2(x, z).distance_to(Vector2(0, 30))
	if dpl < 8.5: c = c.lerp(Color(0.56, 0.53, 0.5), 0.9 * (1.0 - smoothstep(7.0, 8.5, dpl)))
	# rives et fonds
	if h < 0.4: c = c.lerp(Color(0.6, 0.55, 0.4), clamp((0.4 - h) / 0.8, 0.0, 1.0))
	if h < -0.8: c = c.lerp(Color(0.26, 0.3, 0.26), clamp((-0.8 - h) / 1.0, 0.0, 1.0))
	# roche sur les pentes et en altitude
	var rock = Color(0.46, 0.43, 0.41).lerp(Color(0.38, 0.36, 0.36), n * 0.5 + 0.5)
	c = c.lerp(rock, smoothstep(0.45, 0.75, slope))
	if h > 22.0: c = c.lerp(rock, smoothstep(22.0, 26.0, h))
	if h > 31.0: c = c.lerp(Color(0.92, 0.94, 0.97), smoothstep(31.0, 34.0, h + n * 2.0))
	return c

## Construit le maillage en morceaux (culling) sous parent
static func build_mesh(parent: Node3D, chunks := 4) -> void:
	var w = N + 1
	var per = N / chunks
	for cz in chunks:
		for cx in chunks:
			var b = MB.new()
			var verts = PackedVector3Array()
			var cols = []
			for z in range(cz * per, (cz + 1) * per):
				for x in range(cx * per, (cx + 1) * per):
					var x0 = x * STEP - HALF
					var z0 = z * STEP - HALF
					var p00 = Vector3(x0, heights[z * w + x], z0)
					var p10 = Vector3(x0 + STEP, heights[z * w + x + 1], z0)
					var p01 = Vector3(x0, heights[(z + 1) * w + x], z0 + STEP)
					var p11 = Vector3(x0 + STEP, heights[(z + 1) * w + x + 1], z0 + STEP)
					for tri in [[p00, p10, p01], [p10, p11, p01]]:
						var cen = (tri[0] + tri[1] + tri[2]) / 3.0
						var nrm = (tri[2] - tri[0]).cross(tri[1] - tri[0]).normalized()
						var col = color_at(cen.x, cen.z, cen.y, 1.0 - nrm.y * nrm.y)
						b.add_tris(PackedVector3Array(tri), col, "terrain")
			var mis = b.commit(parent)
			for mi in mis:
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON

static func build_collision(parent: Node3D) -> StaticBody3D:
	var body = StaticBody3D.new()
	body.name = "TerrainBody"
	body.collision_layer = 1
	var shape = HeightMapShape3D.new()
	shape.map_width = N + 1
	shape.map_depth = N + 1
	shape.map_data = heights
	var cs = CollisionShape3D.new()
	cs.shape = shape
	cs.scale = Vector3(STEP, 1.0, STEP)
	body.add_child(cs)
	parent.add_child(body)
	return body

## Image de la carte (128 x 128), ombrage du relief
static func map_image() -> Image:
	var img = Image.create(N, N, false, Image.FORMAT_RGB8)
	var w = N + 1
	for z in N:
		for x in N:
			var h = heights[z * w + x]
			var hx = heights[z * w + x + 1]
			var hz = heights[(z + 1) * w + x]
			var wx = x * STEP - HALF + 1.0
			var wz = z * STEP - HALF + 1.0
			var slope = clamp(Vector2(hx - h, hz - h).length() / STEP, 0.0, 1.0)
			var c = color_at(wx, wz, h, slope)
			if h < LAYOUT.WATER_Y:
				c = Color(0.2, 0.42, 0.55).lerp(Color(0.12, 0.28, 0.4), clamp((LAYOUT.WATER_Y - h) / 2.0, 0.0, 1.0))
			var shade = clamp(1.0 + (h - hx) * 0.18 + (h - hz) * 0.12, 0.6, 1.3)
			c = Color(c.r * shade, c.g * shade, c.b * shade)
			c = c.lerp(Color(0.85, 0.78, 0.62), 0.12)
			img.set_pixel(x, z, c)
	return img
