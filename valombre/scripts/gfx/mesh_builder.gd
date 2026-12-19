## Fusionne des primitives colorées en quelques maillages (un par type de matériau)
## pour limiter les appels de rendu sur mobile.
extends RefCounted

const Mat = preload("res://scripts/gfx/mat.gd")

static var _arr_cache := {}
var groups := {}
var glows := {}

static func arrays_of(mesh: Mesh) -> Array:
	var id = mesh.get_instance_id()
	if _arr_cache.has(id): return _arr_cache[id]
	var a: Array
	if mesh is PrimitiveMesh:
		a = mesh.get_mesh_arrays()
	else:
		a = mesh.surface_get_arrays(0)
	_arr_cache[id] = a
	return a

func _g(kind: String) -> Dictionary:
	if not groups.has(kind):
		groups[kind] = {"v": PackedVector3Array(), "n": PackedVector3Array(), "c": PackedColorArray(), "i": PackedInt32Array()}
	return groups[kind]

## sway : -1 = aucun (alpha 1), >= 0 = poids constant, -2 = dégradé selon la hauteur locale (herbe)
func add(mesh: Mesh, xf: Transform3D, color: Color, kind := "cloth", sway := -1.0) -> void:
	var arr = arrays_of(mesh)
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	var g = _g(kind)
	var base = g.v.size()
	var nb = xf.basis.inverse().transposed()
	var miny = 0.0
	var maxy = 1.0
	if sway == -2.0:
		miny = INF; maxy = -INF
		for v in verts:
			miny = min(miny, v.y); maxy = max(maxy, v.y)
		if maxy - miny < 0.001: maxy = miny + 1.0
	var c = color
	c.a = 1.0 if sway == -1.0 else sway
	var gv: PackedVector3Array = g.v
	var gn: PackedVector3Array = g.n
	var gc: PackedColorArray = g.c
	var n = verts.size()
	gv.resize(base + n); gn.resize(base + n); gc.resize(base + n)
	for k in n:
		gv[base + k] = xf * verts[k]
		gn[base + k] = (nb * norms[k]).normalized()
		if sway == -2.0:
			c.a = clamp((verts[k].y - miny) / (maxy - miny), 0.0, 1.0)
		gc[base + k] = c
	g.v = gv; g.n = gn; g.c = gc
	var idx = arr[Mesh.ARRAY_INDEX]
	var gi: PackedInt32Array = g.i
	if idx == null or idx.size() == 0:
		for k in n: gi.append(base + k)
	else:
		var b = gi.size()
		gi.resize(b + idx.size())
		for k in idx.size(): gi[b + k] = base + idx[k]
	g.i = gi

## Ajoute des triangles bruts (tableau de sommets, 3 par triangle), normales plates
func add_tris(verts: PackedVector3Array, color: Color, kind := "cloth", sway := -1.0) -> void:
	var g = _g(kind)
	var c = color
	c.a = 1.0 if sway < 0.0 else sway
	var gv: PackedVector3Array = g.v
	var gn: PackedVector3Array = g.n
	var gc: PackedColorArray = g.c
	var gi: PackedInt32Array = g.i
	for t in range(0, verts.size(), 3):
		var a = verts[t]; var b = verts[t + 1]; var d = verts[t + 2]
		var nrm = (d - a).cross(b - a).normalized()
		for v in [a, b, d]:
			gi.append(gv.size())
			gv.append(v); gn.append(nrm); gc.append(c)
	g.v = gv; g.n = gn; g.c = gc; g.i = gi

## Partie lumineuse (yeux, gemmes) : matériau émissif séparé
func add_glow(mesh: Mesh, xf: Transform3D, color: Color) -> void:
	var key = color.to_html()
	if not glows.has(key):
		glows[key] = {"col": color, "b": get_script().new()}
	glows[key].b.add(mesh, xf, Color.WHITE, "glowtmp")

func is_empty() -> bool:
	return groups.is_empty() and glows.is_empty()

func build_mesh(kind: String) -> ArrayMesh:
	var g = groups[kind]
	var arrays = []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = g.v
	arrays[Mesh.ARRAY_NORMAL] = g.n
	arrays[Mesh.ARRAY_COLOR] = g.c
	arrays[Mesh.ARRAY_INDEX] = g.i
	var m = ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return m

## Crée les MeshInstance3D sous parent. Retourne la liste.
func commit(parent: Node3D, shadows := true) -> Array:
	var out = []
	for kind in groups:
		if groups[kind].v.size() == 0: continue
		var mi = MeshInstance3D.new()
		mi.mesh = build_mesh(kind)
		mi.material_override = Mat.vc(kind)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows and kind != "grass" else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(mi)
		out.append(mi)
	for key in glows:
		var gb = glows[key].b
		if gb.groups.has("glowtmp"):
			var mi2 = MeshInstance3D.new()
			mi2.mesh = gb.build_mesh("glowtmp")
			mi2.material_override = Mat.glow(glows[key].col)
			mi2.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			parent.add_child(mi2)
			out.append(mi2)
	return out
