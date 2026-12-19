## Loup corrompu low-poly, animation procédurale (trot, galop, morsure, mort).
extends Node3D

const MB = preload("res://scripts/gfx/mesh_builder.gd")
const P = preload("res://scripts/gfx/prims.gd")
const Mat = preload("res://scripts/gfx/mat.gd")

var J := {}
var meshes: Array = []
var speed := 0.0
var t := 0.0
var phase := 0.0
var anim := ""
var anim_t := 0.0
var anim_dur := 0.5
var dead := false
var _die_t := 0.0
var _flash_t := 0.0
var looping := ""
var sitting := false

func _j(n: String, parent: Node3D, pos: Vector3) -> Node3D:
	var node = Node3D.new()
	node.name = n
	node.position = pos
	parent.add_child(node)
	J[n] = node
	return node

func setup(lk: Dictionary) -> void:
	var fur: Color = lk.get("fur", Color(0.25, 0.22, 0.25))
	var eye: Color = lk.get("eyes", Color(0.8, 0.3, 1.0))
	var belly = fur.lightened(0.25)
	var body = _j("body", self, Vector3(0, 0.62, 0))
	var head = _j("head", body, Vector3(0, 0.12, -0.42))
	var tail = _j("tail", body, Vector3(0, 0.08, 0.42))
	for s in [-1.0, 1.0]:
		var L = "L" if s < 0 else "R"
		var f = _j("f" + L, body, Vector3(s * 0.12, -0.05, -0.28))
		_j("fk" + L, f, Vector3(0, -0.28, 0))
		var bk = _j("b" + L, body, Vector3(s * 0.12, -0.02, 0.3))
		_j("bk" + L, bk, Vector3(0, -0.28, 0))
	var B = {}
	for n in J: B[n] = MB.new()
	B.body.add(P.capsule(0.2, 0.9, 8), P.xf(Vector3(0, 0, 0), Vector3(90, 0, 0), Vector3(1.0, 1.0, 0.95)), fur, "cloth")
	B.body.add(P.sph(0.24, 0.4, 8, 5), P.xf(Vector3(0, 0.04, -0.25), Vector3.ZERO, Vector3(1.0, 1.1, 1.2)), fur.darkened(0.15), "cloth")
	B.body.add(P.box(Vector3(0.16, 0.08, 0.5)), P.xf(Vector3(0, -0.15, 0.0)), belly, "cloth")
	# crête de poils hérissés
	for i in 6:
		B.body.add(P.cyl(0.0, 0.05, 0.14, 4), P.xf(Vector3(0, 0.2, -0.3 + i * 0.11), Vector3(15, 0, 0)), fur.darkened(0.35), "cloth")
	B.head.add(P.box(Vector3(0.22, 0.2, 0.22)), P.xf(Vector3(0, 0, 0)), fur, "cloth")
	B.head.add(P.box(Vector3(0.13, 0.11, 0.2)), P.xf(Vector3(0, -0.04, -0.18)), fur.lightened(0.1), "cloth")
	B.head.add(P.box(Vector3(0.05, 0.04, 0.04)), P.xf(Vector3(0, -0.0, -0.29)), Color(0.05, 0.05, 0.05), "cloth")
	B.head.add(P.box(Vector3(0.11, 0.03, 0.14)), P.xf(Vector3(0, -0.1, -0.17)), Color(0.35, 0.15, 0.18), "cloth")
	for s in [-1.0, 1.0]:
		B.head.add(P.prism(Vector3(0.08, 0.13, 0.04)), P.xf(Vector3(s * 0.07, 0.15, 0.03), Vector3(0, 0, -s * 10)), fur.darkened(0.2), "cloth")
		B.head.add_glow(P.sph(0.022, -1, 6, 4), P.xf(Vector3(s * 0.06, 0.04, -0.11)), eye)
		B.head.add(P.cyl(0.0, 0.012, 0.04, 4), P.xf(Vector3(s * 0.035, -0.11, -0.26), Vector3(180, 0, 0)), Color(0.95, 0.93, 0.85), "cloth")
	B.tail.add(P.cyl(0.03, 0.07, 0.42, 6), P.xf(Vector3(0, 0, 0.2), Vector3(-70, 0, 0)), fur.darkened(0.1), "cloth")
	for s in ["L", "R"]:
		B["f" + s].add(P.capsule(0.055, 0.32, 6), P.xf(Vector3(0, -0.13, 0)), fur, "cloth")
		B["fk" + s].add(P.capsule(0.04, 0.3, 6), P.xf(Vector3(0, -0.13, 0)), fur.darkened(0.1), "cloth")
		B["fk" + s].add(P.box(Vector3(0.07, 0.04, 0.1)), P.xf(Vector3(0, -0.29, -0.03)), fur.darkened(0.3), "cloth")
		B["b" + s].add(P.capsule(0.07, 0.34, 6), P.xf(Vector3(0, -0.13, 0.02)), fur, "cloth")
		B["bk" + s].add(P.capsule(0.04, 0.3, 6), P.xf(Vector3(0, -0.13, 0)), fur.darkened(0.1), "cloth")
		B["bk" + s].add(P.box(Vector3(0.07, 0.04, 0.1)), P.xf(Vector3(0, -0.29, -0.03)), fur.darkened(0.3), "cloth")
	for n in B:
		meshes.append_array(B[n].commit(J[n]))

func attack(style: String, dur: float) -> void:
	if dead: return
	anim = style
	anim_t = 0.0
	anim_dur = dur

func is_busy() -> bool: return anim != ""
func play_loop(_s: String) -> void: pass
func set_weapon(_a = "", _b = "", _c = false, _d = Color.WHITE) -> void: pass
func weapon_tip() -> Vector3: return J.head.global_position

func die() -> void:
	dead = true
	_die_t = 0.0

func flash(col := Color(1, 1, 1)) -> void:
	_flash_t = 0.12
	var m = Mat.flash() if col == Color(1, 1, 1) else Mat.additive(Color(col.r, col.g, col.b, 0.6))
	for mi in meshes:
		mi.material_overlay = m

func update(delta: float) -> void:
	t += delta
	if _flash_t > 0.0:
		_flash_t -= delta
		if _flash_t <= 0.0:
			for mi in meshes: mi.material_overlay = null
	if dead:
		_die_t += delta
		var f = clamp(_die_t / 0.5, 0.0, 1.0)
		rotation.z = f * 1.5
		position.y = -f * 0.25
		return
	var w = clamp(speed / 5.0, 0.0, 1.0)
	phase += delta * (3.0 + speed * 1.8)
	var s = sin(phase)
	var c = cos(phase)
	var a = 0.55 * w
	J.fL.rotation.x = s * a
	J.fR.rotation.x = sin(phase + 0.6) * a
	J.bL.rotation.x = sin(phase + PI) * a
	J.bR.rotation.x = sin(phase + PI + 0.6) * a
	J.fkL.rotation.x = max(0.0, c) * 0.8 * w
	J.fkR.rotation.x = max(0.0, cos(phase + 0.6)) * 0.8 * w
	J.bkL.rotation.x = -max(0.0, -c) * 0.7 * w
	J.bkR.rotation.x = -max(0.0, -cos(phase + 0.6)) * 0.7 * w
	J.body.position.y = 0.62 + abs(s) * 0.05 * w
	J.body.rotation.x = s * 0.06 * w
	J.tail.rotation.x = 0.3 + sin(t * 6.0) * 0.15
	J.tail.rotation.y = sin(t * 4.0) * 0.3
	J.head.rotation.x = sin(t * 1.5) * 0.05 - 0.1 * w
	if anim != "":
		anim_t += delta
		var u = anim_t / anim_dur
		if u >= 1.0:
			anim = ""
		elif anim == "bite":
			var k = sin(clamp(u, 0, 1) * PI)
			J.body.position.z = -k * 0.35
			J.head.rotation.x = -k * 0.5 + (0.3 if u < 0.4 else 0.0)
			J.body.rotation.x = -k * 0.2
		elif anim == "hit":
			J.body.position.z = sin(u * PI) * 0.15
		elif anim == "howl":
			J.head.rotation.x = -0.9 * sin(u * PI)
	else:
		J.body.position.z = lerp(J.body.position.z, 0.0, 0.2)
