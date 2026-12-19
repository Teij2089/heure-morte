## Primitives low-poly partagées (cache) + raccourcis de transformation.
extends RefCounted

static var _c := {}

static func box(s: Vector3) -> Mesh:
	var k = "b%s" % s
	if not _c.has(k):
		var m = BoxMesh.new(); m.size = s; _c[k] = m
	return _c[k]

static func cyl(top: float, bottom: float, h: float, seg := 8) -> Mesh:
	var k = "c%s_%s_%s_%s" % [top, bottom, h, seg]
	if not _c.has(k):
		var m = CylinderMesh.new()
		m.top_radius = top; m.bottom_radius = bottom; m.height = h
		m.radial_segments = seg; m.rings = 1
		_c[k] = m
	return _c[k]

static func sph(r: float, h := -1.0, seg := 10, rings := 6) -> Mesh:
	if h < 0: h = r * 2.0
	var k = "s%s_%s_%s_%s" % [r, h, seg, rings]
	if not _c.has(k):
		var m = SphereMesh.new()
		m.radius = r; m.height = h; m.radial_segments = seg; m.rings = rings
		_c[k] = m
	return _c[k]

static func hemi(r: float, seg := 10, rings := 4) -> Mesh:
	var k = "h%s_%s_%s" % [r, seg, rings]
	if not _c.has(k):
		var m = SphereMesh.new()
		m.radius = r; m.height = r; m.is_hemisphere = true; m.radial_segments = seg; m.rings = rings
		_c[k] = m
	return _c[k]

static func capsule(r: float, h: float, seg := 8) -> Mesh:
	var k = "k%s_%s_%s" % [r, h, seg]
	if not _c.has(k):
		var m = CapsuleMesh.new()
		m.radius = r; m.height = max(h, r * 2.0); m.radial_segments = seg; m.rings = 2
		_c[k] = m
	return _c[k]

static func prism(s: Vector3) -> Mesh:
	var k = "p%s" % s
	if not _c.has(k):
		var m = PrismMesh.new(); m.size = s; _c[k] = m
	return _c[k]

static func torus(inner: float, outer: float, seg := 12) -> Mesh:
	var k = "t%s_%s_%s" % [inner, outer, seg]
	if not _c.has(k):
		var m = TorusMesh.new(); m.inner_radius = inner; m.outer_radius = outer; m.rings = seg; m.ring_segments = 6; _c[k] = m
	return _c[k]

static func quad(s: Vector2) -> Mesh:
	var k = "q%s" % s
	if not _c.has(k):
		var m = QuadMesh.new(); m.size = s; _c[k] = m
	return _c[k]

## Transform : position, rotation en degrés (x, y, z), échelle
static func xf(pos: Vector3, rot_deg := Vector3.ZERO, scl := Vector3.ONE) -> Transform3D:
	var b = Basis.from_euler(rot_deg * (PI / 180.0)) * Basis.from_scale(scl)
	return Transform3D(b, pos)
