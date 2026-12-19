## Personnage humanoïde low-poly généré par code, avec squelette d’articulations
## et animation procédurale (marche, course, attaques par style d’arme, coups, mort).
extends Node3D

const MB = preload("res://scripts/gfx/mesh_builder.gd")
const P = preload("res://scripts/gfx/prims.gd")
const WM = preload("res://scripts/gfx/weapon_model.gd")
const Mat = preload("res://scripts/gfx/mat.gd")

const JOINTS = ["pelvis", "spine", "chest", "neck", "head", "shL", "elL", "haL", "shR", "elR", "haR", "thL", "knL", "thR", "knR"]

# Poses de base selon l’arme tenue (degrés)
const BASE = {
	"none": {"shL": Vector3(0, 0, -6), "elL": Vector3(10, 0, 0), "shR": Vector3(0, 0, 6), "elR": Vector3(10, 0, 0)},
	"one": {"shL": Vector3(0, 0, -8), "elL": Vector3(12, 0, 0), "shR": Vector3(8, 0, 8), "elR": Vector3(42, 0, 0)},
	"daggers": {"shL": Vector3(10, 0, -10), "elL": Vector3(55, 0, 0), "shR": Vector3(10, 0, 10), "elR": Vector3(55, 0, 0)},
	"staff": {"shL": Vector3(0, 0, -8), "elL": Vector3(12, 0, 0), "shR": Vector3(6, 0, 10), "elR": Vector3(55, 0, 0)},
	"bow": {"shL": Vector3(8, 0, -8), "elL": Vector3(65, 0, 0), "shR": Vector3(0, 0, 6), "elR": Vector3(12, 0, 0)},
	"shield": {"shL": Vector3(25, 0, -10), "elL": Vector3(75, 0, 0), "shR": Vector3(8, 0, 8), "elR": Vector3(42, 0, 0)},
}

# Animations d’attaque : liste de [temps normalisé, {articulation: rotation}] ; "lunge" = décalage du bassin
const STYLES = {
	"slash1": [[0.0, {}], [0.32, {"spine": Vector3(0, -35, 0), "shR": Vector3(-10, -35, 85), "elR": Vector3(25, 0, 0), "shL": Vector3(10, 0, -25)}],
		[0.55, {"spine": Vector3(5, 40, 0), "shR": Vector3(10, 95, 80), "elR": Vector3(5, 0, 0), "lunge": Vector3(0, 0, -0.15)}], [1.0, {}]],
	"slash2": [[0.0, {}], [0.3, {"spine": Vector3(0, 40, 0), "shR": Vector3(20, 100, 70), "elR": Vector3(60, 0, 0)}],
		[0.55, {"spine": Vector3(5, -40, 0), "shR": Vector3(10, -40, 85), "elR": Vector3(5, 0, 0), "lunge": Vector3(0, 0, -0.15)}], [1.0, {}]],
	"overhead": [[0.0, {}], [0.35, {"spine": Vector3(-15, 0, 0), "shR": Vector3(175, 0, 10), "elR": Vector3(35, 0, 0), "shL": Vector3(150, 0, -15), "elL": Vector3(30, 0, 0)}],
		[0.58, {"spine": Vector3(28, 0, 0), "shR": Vector3(40, 0, 5), "elR": Vector3(5, 0, 0), "shL": Vector3(40, 0, -5), "elL": Vector3(10, 0, 0), "lunge": Vector3(0, -0.08, -0.2)}], [1.0, {}]],
	"heavy": [[0.0, {}], [0.45, {"spine": Vector3(-22, 0, 0), "shR": Vector3(185, 0, 10), "elR": Vector3(40, 0, 0), "shL": Vector3(170, 0, -10), "elL": Vector3(35, 0, 0), "thL": Vector3(15, 0, 0), "thR": Vector3(-15, 0, 0)}],
		[0.6, {"spine": Vector3(35, 0, 0), "shR": Vector3(30, 0, 0), "elR": Vector3(0, 0, 0), "shL": Vector3(30, 0, 0), "elL": Vector3(5, 0, 0), "thL": Vector3(35, 0, 0), "knL": Vector3(-40, 0, 0), "thR": Vector3(-20, 0, 0), "knR": Vector3(-30, 0, 0), "lunge": Vector3(0, -0.18, -0.25)}],
		[0.8, {"spine": Vector3(35, 0, 0), "shR": Vector3(30, 0, 0), "elR": Vector3(0, 0, 0), "shL": Vector3(30, 0, 0), "elL": Vector3(5, 0, 0), "thL": Vector3(35, 0, 0), "knL": Vector3(-40, 0, 0), "thR": Vector3(-20, 0, 0), "knR": Vector3(-30, 0, 0), "lunge": Vector3(0, -0.18, -0.25)}], [1.0, {}]],
	"stab_r": [[0.0, {}], [0.35, {"shR": Vector3(30, 0, 10), "elR": Vector3(100, 0, 0), "spine": Vector3(0, -15, 0)}],
		[0.5, {"shR": Vector3(85, 0, 0), "elR": Vector3(0, 0, 0), "spine": Vector3(5, 20, 0), "lunge": Vector3(0, 0, -0.2)}], [1.0, {}]],
	"stab_l": [[0.0, {}], [0.35, {"shL": Vector3(30, 0, -10), "elL": Vector3(100, 0, 0), "spine": Vector3(0, 15, 0)}],
		[0.5, {"shL": Vector3(85, 0, 0), "elL": Vector3(0, 0, 0), "spine": Vector3(5, -20, 0), "lunge": Vector3(0, 0, -0.2)}], [1.0, {}]],
	"spin_quick": [[0.0, {}], [0.2, {"shR": Vector3(0, 0, 90), "shL": Vector3(0, 0, -90), "elR": Vector3(0, 0, 0), "elL": Vector3(0, 0, 0)}],
		[0.75, {"pelvis": Vector3(0, 360, 0), "shR": Vector3(0, 0, 90), "shL": Vector3(0, 0, -90), "elR": Vector3(0, 0, 0), "elL": Vector3(0, 0, 0)}], [1.0, {"pelvis": Vector3(0, 360, 0)}]],
	"spin": [[0.0, {}], [0.1, {"shR": Vector3(10, 0, 90), "shL": Vector3(10, 0, -90), "elR": Vector3(0, 0, 0), "lunge": Vector3(0, -0.1, 0)}],
		[0.9, {"pelvis": Vector3(0, 1080, 0), "shR": Vector3(10, 0, 90), "shL": Vector3(10, 0, -90), "elR": Vector3(0, 0, 0), "lunge": Vector3(0, -0.1, 0)}], [1.0, {"pelvis": Vector3(0, 1080, 0)}]],
	"bow": [[0.0, {}], [0.25, {"shL": Vector3(88, 25, 0), "elL": Vector3(0, 0, 0), "shR": Vector3(88, 0, 0), "elR": Vector3(30, 0, 0), "spine": Vector3(0, -25, 0), "head": Vector3(0, 25, 0)}],
		[0.68, {"shL": Vector3(88, 25, 0), "elL": Vector3(0, 0, 0), "shR": Vector3(85, -20, 0), "elR": Vector3(140, 0, 0), "spine": Vector3(0, -25, 0), "head": Vector3(0, 25, 0)}],
		[0.78, {"shL": Vector3(88, 25, 0), "elL": Vector3(0, 0, 0), "shR": Vector3(70, -40, 25), "elR": Vector3(80, 0, 0), "spine": Vector3(0, -25, 0), "head": Vector3(0, 25, 0)}], [1.0, {}]],
	"cast": [[0.0, {}], [0.3, {"shR": Vector3(60, 0, 20), "elR": Vector3(70, 0, 0), "spine": Vector3(-5, -10, 0)}],
		[0.45, {"shR": Vector3(95, 0, 0), "elR": Vector3(0, 0, 0), "shL": Vector3(70, 0, -10), "elL": Vector3(10, 0, 0), "spine": Vector3(8, 10, 0), "lunge": Vector3(0, 0, -0.1)}], [1.0, {}]],
	"nova": [[0.0, {}], [0.4, {"shR": Vector3(170, 0, 15), "elR": Vector3(10, 0, 0), "shL": Vector3(170, 0, -15), "elL": Vector3(10, 0, 0), "spine": Vector3(-10, 0, 0)}],
		[0.6, {"shR": Vector3(60, 0, 40), "shL": Vector3(60, 0, -40), "spine": Vector3(20, 0, 0), "lunge": Vector3(0, -0.12, 0)}],
		[0.8, {"shR": Vector3(60, 0, 40), "shL": Vector3(60, 0, -40), "spine": Vector3(20, 0, 0), "lunge": Vector3(0, -0.12, 0)}], [1.0, {}]],
	"bash": [[0.0, {}], [0.3, {"shL": Vector3(40, 40, -20), "elL": Vector3(80, 0, 0)}], [0.5, {"shL": Vector3(85, 10, 0), "elL": Vector3(20, 0, 0), "lunge": Vector3(0, 0, -0.25)}], [1.0, {}]],
	"hit": [[0.0, {}], [0.25, {"spine": Vector3(-18, 0, 0), "head": Vector3(-15, 0, 0), "lunge": Vector3(0, 0, 0.12)}], [1.0, {}]],
	"roll": [[0.0, {}], [0.5, {"pelvis": Vector3(-180, 0, 0), "lunge": Vector3(0, -0.45, 0), "thL": Vector3(100, 0, 0), "knL": Vector3(-130, 0, 0), "thR": Vector3(100, 0, 0), "knR": Vector3(-130, 0, 0), "shL": Vector3(60, 0, 0), "shR": Vector3(60, 0, 0), "spine": Vector3(40, 0, 0)}],
		[1.0, {"pelvis": Vector3(-360, 0, 0)}]],
	"talk": [[0.0, {}], [0.3, {"shR": Vector3(40, 0, 20), "elR": Vector3(60, 0, 0), "head": Vector3(5, 8, 0)}], [0.7, {"shR": Vector3(25, 10, 15), "elR": Vector3(75, 0, 0), "head": Vector3(-3, -6, 0)}], [1.0, {}]],
	"cheer": [[0.0, {}], [0.3, {"shR": Vector3(170, 0, 20), "elR": Vector3(20, 0, 0)}], [0.7, {"shR": Vector3(170, 0, 30), "elR": Vector3(30, 0, 0)}], [1.0, {}]],
	"summon": [[0.0, {}], [0.4, {"shR": Vector3(150, 0, 50), "shL": Vector3(150, 0, -50), "spine": Vector3(-20, 0, 0), "head": Vector3(-25, 0, 0)}],
		[0.8, {"shR": Vector3(150, 0, 50), "shL": Vector3(150, 0, -50), "spine": Vector3(-20, 0, 0), "head": Vector3(-25, 0, 0)}], [1.0, {}]],
}

const SIT = {"thL": Vector3(85, 0, -8), "knL": Vector3(-80, 0, 0), "thR": Vector3(60, 0, 8), "knR": Vector3(-20, 0, 0), "lunge": Vector3(0, -0.52, 0), "spine": Vector3(-8, 0, 0)}

var look := {}
var J := {}
var base_key := "none"
var wtype := ""
var weapon_node: Node3D = null
var weapon2_node: Node3D = null
var shield_node: Node3D = null
var cape: Node3D = null
var meshes: Array = []

var t := 0.0
var phase := 0.0
var speed := 0.0
var anim := ""
var anim_t := 0.0
var anim_dur := 1.0
var looping := ""
var dead := false
var sitting := false
var _die_t := -1.0
var _flash_t := 0.0
var _cur := {}

func setup(lk: Dictionary) -> void:
	look = lk
	_build()
	if lk.get("ghost", false):
		for m in meshes:
			m.transparency = 0.45

# ------------------------------------------------------------------ Construction
func _j(n: String, parent: Node3D, pos: Vector3) -> Node3D:
	var node = Node3D.new()
	node.name = n
	node.position = pos
	parent.add_child(node)
	J[n] = node
	return node

func _build() -> void:
	var lk = look
	var bw: float = lk.get("build", 1.0)
	var fem = lk.get("body", "m") == "f"
	var skel = lk.get("skeleton", false)
	var o: Dictionary = lk.get("outfit", {})
	var prim: Color = o.get("primary", Color(0.4, 0.3, 0.25))
	var sec: Color = o.get("secondary", Color(0.25, 0.2, 0.18))
	var metal: Color = o.get("metal", Color(0.6, 0.6, 0.62))
	var leather: Color = o.get("leather", Color(0.3, 0.2, 0.12))
	var skin: Color = lk.get("skin", Color(0.85, 0.68, 0.55))
	var bone = Color(0.82, 0.79, 0.7)
	if skel: skin = bone
	var hair: Color = lk.get("hair", Color(0.15, 0.1, 0.08))
	var armor: String = lk.get("armor", "cuir")
	var pants = sec.darkened(0.25)
	var sw = (0.19 if fem else 0.22) * bw
	if fem: bw *= 0.88

	var pelvis = _j("pelvis", self, Vector3(0, 0.95, 0))
	var spine = _j("spine", pelvis, Vector3(0, 0.08, 0))
	var chest = _j("chest", spine, Vector3(0, 0.2, 0))
	var neck = _j("neck", chest, Vector3(0, 0.3, 0))
	var head = _j("head", neck, Vector3(0, 0.06, 0))
	for s in [-1.0, 1.0]:
		var L = "L" if s < 0 else "R"
		var sh = _j("sh" + L, chest, Vector3(s * sw, 0.24, 0))
		var el = _j("el" + L, sh, Vector3(0, -0.29, 0))
		var ha = _j("ha" + L, el, Vector3(0, -0.27, 0))
		var grip = _j("grip" + L, ha, Vector3(0, -0.06, 0))
		grip.rotation_degrees = Vector3(-90, 0, 0)
		var th = _j("th" + L, pelvis, Vector3(s * 0.1 * bw, -0.04, 0))
		_j("kn" + L, th, Vector3(0, -0.43, 0))
	var B = {}
	for n in J.keys():
		B[n] = MB.new()

	# Bassin
	if skel:
		B.pelvis.add(P.box(Vector3(0.24, 0.1, 0.12)), P.xf(Vector3.ZERO), bone, "cloth")
		B.spine.add(P.cyl(0.03, 0.03, 0.26, 5), P.xf(Vector3(0, 0.06, 0)), bone, "cloth")
		for i in 4:
			B.chest.add(P.torus(0.1 - i * 0.008, 0.125 - i * 0.008, 8), P.xf(Vector3(0, 0.02 + i * 0.07, 0), Vector3(0, 0, 0), Vector3(1.2, 1, 0.8)), bone, "cloth")
	else:
		B.pelvis.add(P.box(Vector3(0.3 * bw, 0.17, 0.2)), P.xf(Vector3.ZERO), pants, "cloth")
		B.pelvis.add(P.box(Vector3(0.32 * bw, 0.06, 0.215)), P.xf(Vector3(0, 0.075, 0)), leather, "cloth")
		B.pelvis.add(P.box(Vector3(0.05, 0.045, 0.02)), P.xf(Vector3(0, 0.075, -0.11)), metal, "metal")
		B.spine.add(P.cyl(0.165 * bw, 0.15 * bw, 0.24, 8), P.xf(Vector3(0, 0.06, 0), Vector3.ZERO, Vector3(1, 1, 0.72)), prim, "cloth")
		B.chest.add(P.cyl(0.215 * bw, 0.165 * bw, 0.32, 8), P.xf(Vector3(0, 0.12, 0), Vector3.ZERO, Vector3(1, 1, 0.68)), prim, "cloth")
	match armor:
		"plates":
			B.chest.add(P.cyl(0.228 * bw, 0.178 * bw, 0.28, 8), P.xf(Vector3(0, 0.13, -0.006), Vector3.ZERO, Vector3(1, 1, 0.72)), metal, "metal")
			B.chest.add(P.cyl(0.09, 0.13, 0.07, 8), P.xf(Vector3(0, 0.3, 0)), metal.darkened(0.15), "metal")
			B.spine.add(P.cyl(0.175 * bw, 0.17 * bw, 0.1, 8), P.xf(Vector3(0, 0.1, 0), Vector3.ZERO, Vector3(1, 1, 0.75)), metal.darkened(0.1), "metal")
		"cuir":
			B.chest.add(P.cyl(0.222 * bw, 0.172 * bw, 0.26, 8), P.xf(Vector3(0, 0.11, -0.004), Vector3.ZERO, Vector3(1, 1, 0.7)), leather, "cloth")
			B.chest.add(P.box(Vector3(0.05, 0.46, 0.02)), P.xf(Vector3(0.0, 0.12, -0.122), Vector3(0, 0, 35)), leather.darkened(0.3), "cloth")
			B.chest.add(P.box(Vector3(0.05, 0.46, 0.02)), P.xf(Vector3(0.0, 0.12, 0.122), Vector3(0, 0, -35)), leather.darkened(0.3), "cloth")
		"robe":
			B.pelvis.add(P.cyl(0.17 * bw, 0.31 * bw, 0.8, 10), P.xf(Vector3(0, -0.37, 0), Vector3.ZERO, Vector3(1, 1, 0.85)), prim, "cloth")
			B.pelvis.add(P.cyl(0.32 * bw, 0.32 * bw, 0.05, 10), P.xf(Vector3(0, -0.76, 0), Vector3.ZERO, Vector3(1, 1, 0.85)), sec, "cloth")
			B.chest.add(P.box(Vector3(0.07, 0.36, 0.02)), P.xf(Vector3(0, 0.12, -0.13)), sec, "cloth")
			B.chest.add(P.cyl(0.1, 0.15, 0.06, 8), P.xf(Vector3(0, 0.3, 0)), sec, "cloth")
		"fourrure":
			B.chest.add(P.cyl(0.2 * bw, 0.29 * bw, 0.13, 8), P.xf(Vector3(0, 0.29, 0), Vector3.ZERO, Vector3(1, 1, 0.8)), Color(0.72, 0.66, 0.56), "cloth")
			B.pelvis.add(P.box(Vector3(0.18, 0.3, 0.02)), P.xf(Vector3(0, -0.15, -0.11)), leather, "cloth")
		"haillons":
			B.pelvis.add(P.cyl(0.16, 0.22, 0.4, 6), P.xf(Vector3(0, -0.16, 0)), prim, "cloth")
			B.chest.add(P.box(Vector3(0.3, 0.2, 0.18)), P.xf(Vector3(0, 0.16, 0)), sec, "cloth")
		"tablier":
			B.chest.add(P.box(Vector3(0.3, 0.4, 0.02)), P.xf(Vector3(0, 0.08, -0.12)), leather, "cloth")
			B.pelvis.add(P.box(Vector3(0.3, 0.42, 0.02)), P.xf(Vector3(0, -0.16, -0.12)), leather, "cloth")
	if lk.get("tabard", false):
		B.pelvis.add(P.box(Vector3(0.2, 0.5, 0.02)), P.xf(Vector3(0, -0.22, -0.115)), sec, "cloth")
		B.chest.add(P.box(Vector3(0.22, 0.3, 0.02)), P.xf(Vector3(0, 0.12, -0.16)), prim, "cloth")
		B.chest.add(P.box(Vector3(0.04, 0.16, 0.022)), P.xf(Vector3(0, 0.13, -0.17)), sec, "gold")
		B.chest.add(P.box(Vector3(0.12, 0.04, 0.022)), P.xf(Vector3(0, 0.16, -0.17)), sec, "gold")
	if fem and armor != "robe":
		B.pelvis.add(P.cyl(0.16 * bw, 0.3 * bw, 0.62, 10), P.xf(Vector3(0, -0.28, 0), Vector3.ZERO, Vector3(1, 1, 0.85)), prim.darkened(0.1), "cloth")
	if lk.get("quiver", false):
		B.chest.add(P.cyl(0.06, 0.05, 0.52, 6), P.xf(Vector3(0.09, 0.1, 0.16), Vector3(0, 0, -22)), leather, "cloth")
		for i in 4:
			B.chest.add(P.box(Vector3(0.03, 0.08, 0.01)), P.xf(Vector3(0.18 + i * 0.012 - 0.02, 0.38 + i * 0.01, 0.16 + (i % 2) * 0.02), Vector3(0, 0, -22)), Color(0.9, 0.88, 0.82), "cloth")
	# Cou et tête
	B.neck.add(P.cyl(0.05 if not skel else 0.025, 0.056 if not skel else 0.025, 0.12, 6), P.xf(Vector3(0, 0.02, 0)), skin, "skin")
	_build_head(B.head, lk, skin, hair, prim, sec, metal, skel, fem)
	# Bras
	for s in [-1.0, 1.0]:
		var L = "L" if s < 0 else "R"
		var sleeve = prim if armor != "fourrure" else skin
		if skel:
			B["sh" + L].add(P.cyl(0.022, 0.02, 0.28, 5), P.xf(Vector3(0, -0.14, 0)), bone, "cloth")
			B["el" + L].add(P.cyl(0.02, 0.016, 0.26, 5), P.xf(Vector3(0, -0.13, 0)), bone, "cloth")
			B["ha" + L].add(P.box(Vector3(0.05, 0.07, 0.03)), P.xf(Vector3(0, -0.04, 0)), bone, "cloth")
		else:
			B["sh" + L].add(P.sph(0.068 * bw, -1, 8, 5), P.xf(Vector3.ZERO), sleeve, "cloth")
			B["sh" + L].add(P.capsule(0.052 * bw, 0.3, 8), P.xf(Vector3(0, -0.14, 0)), sleeve, "skin" if sleeve == skin else "cloth")
			var fore = skin if armor in ["fourrure"] else sleeve
			B["el" + L].add(P.capsule(0.045 * bw, 0.27, 8), P.xf(Vector3(0, -0.12, 0)), fore, "skin" if fore == skin else "cloth")
			B["el" + L].add(P.cyl(0.054 * bw, 0.05 * bw, 0.12, 8), P.xf(Vector3(0, -0.18, 0)), metal if armor == "plates" else leather, "metal" if armor == "plates" else "cloth")
			var glove = leather.darkened(0.2) if armor in ["plates", "cuir"] else skin
			B["ha" + L].add(P.box(Vector3(0.065, 0.085, 0.04)), P.xf(Vector3(0, -0.045, 0)), glove, "skin" if glove == skin else "cloth")
			B["ha" + L].add(P.box(Vector3(0.025, 0.05, 0.025)), P.xf(Vector3(-s * 0.035, -0.03, -0.02), Vector3(0, 0, s * 20)), glove, "skin" if glove == skin else "cloth")
			if armor == "plates":
				B["sh" + L].add(P.hemi(0.105 * bw, 10, 3), P.xf(Vector3(s * 0.02, 0.02, 0), Vector3(0, 0, -s * 12), Vector3(1.15, 0.85, 1.1)), metal, "metal")
				B["sh" + L].add(P.hemi(0.095 * bw, 10, 3), P.xf(Vector3(s * 0.035, -0.04, 0), Vector3(0, 0, -s * 30), Vector3(1.1, 0.7, 1.05)), metal.darkened(0.15), "metal")
			elif armor == "cuir":
				B["sh" + L].add(P.hemi(0.085 * bw, 8, 3), P.xf(Vector3(s * 0.01, 0.01, 0), Vector3(0, 0, -s * 15), Vector3(1.1, 0.7, 1.0)), leather, "cloth")
	# Jambes
	for s in [-1.0, 1.0]:
		var L = "L" if s < 0 else "R"
		var boots = leather.darkened(0.25)
		if skel:
			B["th" + L].add(P.cyl(0.025, 0.022, 0.42, 5), P.xf(Vector3(0, -0.21, 0)), bone, "cloth")
			B["kn" + L].add(P.cyl(0.022, 0.018, 0.4, 5), P.xf(Vector3(0, -0.2, 0)), bone, "cloth")
			B["kn" + L].add(P.box(Vector3(0.07, 0.04, 0.13)), P.xf(Vector3(0, -0.42, -0.03)), bone, "cloth")
		else:
			B["th" + L].add(P.capsule(0.072 * bw, 0.46, 8), P.xf(Vector3(0, -0.21, 0)), pants, "cloth")
			B["kn" + L].add(P.capsule(0.056 * bw, 0.42, 8), P.xf(Vector3(0, -0.19, 0)), pants, "cloth")
			B["kn" + L].add(P.box(Vector3(0.115, 0.22, 0.135)), P.xf(Vector3(0, -0.33, 0.0)), boots, "cloth")
			B["kn" + L].add(P.box(Vector3(0.105, 0.075, 0.11)), P.xf(Vector3(0, -0.405, -0.09)), boots, "cloth")
			B["kn" + L].add(P.box(Vector3(0.125, 0.04, 0.145)), P.xf(Vector3(0, -0.23, 0.0)), boots.lightened(0.15), "cloth")
			if armor == "plates":
				B["kn" + L].add(P.hemi(0.06, 8, 3), P.xf(Vector3(0, 0.0, -0.035), Vector3(-90, 0, 0)), metal, "metal")
	# Cape
	if lk.get("cape", false):
		cape = _j("cape", chest, Vector3(0, 0.27, 0.12))
		B["cape"] = MB.new()
		B.cape.add(P.box(Vector3(0.4 * bw, 1.0, 0.025)), P.xf(Vector3(0, -0.5, 0)), sec, "cloth")
		B.cape.add(P.box(Vector3(0.44 * bw, 0.08, 0.06)), P.xf(Vector3(0, 0.0, -0.01)), sec.darkened(0.2), "cloth")
	for n in B:
		meshes.append_array(B[n].commit(J[n]))
	for n in JOINTS:
		_cur[n] = Vector3.ZERO
	_cur["lunge"] = Vector3.ZERO

func _build_head(b, lk: Dictionary, skin: Color, hair: Color, prim: Color, sec: Color, metal: Color, skel: bool, fem: bool) -> void:
	var eyes: Color = lk.get("eyes", Color(0.3, 0.22, 0.15))
	var brow = hair.darkened(0.2)
	if lk.get("faceless", false):
		b.add(P.sph(0.125, 0.28, 10, 6), P.xf(Vector3(0, 0.11, 0)), skin, "skin")
		b.add(P.box(Vector3(0.2, 0.24, 0.05)), P.xf(Vector3(0, 0.1, -0.11)), Color(0.85, 0.82, 0.78), "metal")
		var ge: Color = lk.get("glow_eyes", Color(0.8, 0.3, 1.0))
		b.add_glow(P.box(Vector3(0.06, 0.014, 0.02)), P.xf(Vector3(-0.045, 0.13, -0.138)), ge)
		b.add_glow(P.box(Vector3(0.06, 0.014, 0.02)), P.xf(Vector3(0.045, 0.13, -0.138)), ge)
	elif skel:
		b.add(P.sph(0.115, 0.25, 9, 6), P.xf(Vector3(0, 0.12, 0)), skin, "cloth")
		b.add(P.box(Vector3(0.12, 0.06, 0.11)), P.xf(Vector3(0, 0.02, -0.03)), skin.darkened(0.1), "cloth")
		b.add(P.sph(0.03, -1, 6, 4), P.xf(Vector3(-0.045, 0.125, -0.09)), Color(0.05, 0.05, 0.06), "cloth")
		b.add(P.sph(0.03, -1, 6, 4), P.xf(Vector3(0.045, 0.125, -0.09)), Color(0.05, 0.05, 0.06), "cloth")
		var ge2: Color = lk.get("glow_eyes", Color(0.4, 0.8, 1.0))
		b.add_glow(P.sph(0.014, -1, 6, 4), P.xf(Vector3(-0.045, 0.125, -0.112)), ge2)
		b.add_glow(P.sph(0.014, -1, 6, 4), P.xf(Vector3(0.045, 0.125, -0.112)), ge2)
		b.add(P.box(Vector3(0.07, 0.015, 0.01)), P.xf(Vector3(0, 0.035, -0.088)), Color(0.15, 0.14, 0.12), "cloth")
	else:
		b.add(P.sph(0.115, 0.27, 10, 7), P.xf(Vector3(0, 0.11, 0)), skin, "skin")
		b.add(P.box(Vector3(0.13 if fem else 0.152, 0.085, 0.14)), P.xf(Vector3(0, 0.035, -0.012)), skin, "skin")
		for s in [-1.0, 1.0]:
			b.add(P.sph(0.03, -1, 6, 4), P.xf(Vector3(s * 0.113, 0.11, 0.0), Vector3.ZERO, Vector3(0.5, 1.0, 0.8)), skin, "skin")
			b.add(P.sph(0.021, -1, 8, 5), P.xf(Vector3(s * 0.042, 0.125, -0.097)), Color(0.96, 0.95, 0.92), "skin")
			if lk.has("glow_eyes"):
				b.add_glow(P.sph(0.013, -1, 6, 4), P.xf(Vector3(s * 0.042, 0.125, -0.114)), lk.glow_eyes)
			else:
				b.add(P.sph(0.0125, -1, 6, 4), P.xf(Vector3(s * 0.042, 0.125, -0.114)), eyes, "skin")
			b.add(P.box(Vector3(0.05, 0.013, 0.02)), P.xf(Vector3(s * 0.043, 0.154, -0.107), Vector3(0, 0, -s * 9)), brow, "cloth")
		b.add(P.box(Vector3(0.03, 0.058, 0.045)), P.xf(Vector3(0, 0.098, -0.113), Vector3(-12, 0, 0)), skin.darkened(0.06), "skin")
		b.add(P.box(Vector3(0.046, 0.011, 0.01)), P.xf(Vector3(0, 0.046, -0.112)), Color(0.55, 0.28, 0.25), "skin")
		if lk.get("scar", false):
			b.add(P.box(Vector3(0.009, 0.075, 0.01)), P.xf(Vector3(0.062, 0.1, -0.104), Vector3(0, 0, 25)), Color(0.78, 0.48, 0.45), "skin")
		match lk.get("beard", "none"):
			"courte", "longue", "tressee":
				b.add(P.box(Vector3(0.16, 0.07, 0.07)), P.xf(Vector3(0, 0.022, -0.082)), hair, "cloth")
				for s in [-1.0, 1.0]:
					b.add(P.box(Vector3(0.03, 0.085, 0.11)), P.xf(Vector3(s * 0.072, 0.055, -0.045)), hair, "cloth")
				b.add(P.box(Vector3(0.075, 0.018, 0.022)), P.xf(Vector3(0, 0.066, -0.118)), hair, "cloth")
				if lk.beard != "courte":
					b.add(P.cyl(0.075, 0.012, 0.24, 7), P.xf(Vector3(0, -0.09, -0.085)), hair, "cloth")
				if lk.beard == "tressee":
					for s in [-1.0, 1.0]:
						b.add(P.cyl(0.018, 0.012, 0.16, 5), P.xf(Vector3(s * 0.03, -0.24, -0.09)), hair, "cloth")
						b.add(P.cyl(0.021, 0.021, 0.025, 5), P.xf(Vector3(s * 0.03, -0.2, -0.09)), Color(0.8, 0.65, 0.3), "gold")
			"bouc":
				b.add(P.box(Vector3(0.05, 0.075, 0.045)), P.xf(Vector3(0, 0.0, -0.108)), hair, "cloth")
				b.add(P.box(Vector3(0.08, 0.016, 0.02)), P.xf(Vector3(0, 0.066, -0.118)), hair, "cloth")
		var hs = lk.get("hair_style", "court")
		if not lk.get("hood", false) and lk.get("helmet", "none") == "none":
			match hs:
				"court", "meches", "queue", "long":
					b.add(P.hemi(0.124, 10, 4), P.xf(Vector3(0, 0.135, 0.006), Vector3.ZERO, Vector3(1.0, 0.95, 1.07)), hair, "cloth")
					b.add(P.box(Vector3(0.2, 0.12, 0.07)), P.xf(Vector3(0, 0.1, 0.075)), hair, "cloth")
					b.add(P.box(Vector3(0.2, 0.05, 0.06)), P.xf(Vector3(0, 0.215, -0.07), Vector3(-15, 0, 0)), hair, "cloth")
					if hs == "meches":
						for i in 5:
							b.add(P.cyl(0.0, 0.035, 0.1, 4), P.xf(Vector3(-0.08 + i * 0.04, 0.23, -0.06 + (i % 2) * 0.03), Vector3(-50, 0, -20 + i * 10)), hair, "cloth")
					if hs == "queue":
						b.add(P.cyl(0.035, 0.018, 0.3, 6), P.xf(Vector3(0, 0.05, 0.16), Vector3(28, 0, 0)), hair, "cloth")
						b.add(P.cyl(0.03, 0.03, 0.03, 6), P.xf(Vector3(0, 0.17, 0.12), Vector3(28, 0, 0)), Color(0.6, 0.2, 0.2), "cloth")
					if hs == "long":
						b.add(P.box(Vector3(0.23, 0.34, 0.07)), P.xf(Vector3(0, -0.02, 0.085)), hair, "cloth")
						for s in [-1.0, 1.0]:
							b.add(P.box(Vector3(0.045, 0.26, 0.07)), P.xf(Vector3(s * 0.11, 0.02, -0.01)), hair, "cloth")
				"rase":
					b.add(P.hemi(0.119, 10, 4), P.xf(Vector3(0, 0.14, 0.004), Vector3.ZERO, Vector3(1.0, 0.8, 1.04)), skin.lerp(hair, 0.35), "skin")
	# Couvre-chefs
	if lk.get("hood", false):
		var hc = prim.darkened(0.1)
		b.add(P.hemi(0.16, 12, 4), P.xf(Vector3(0, 0.12, 0.03), Vector3.ZERO, Vector3(1.0, 1.25, 1.05)), hc, "cloth")
		b.add(P.box(Vector3(0.24, 0.24, 0.06)), P.xf(Vector3(0, 0.0, 0.11)), hc, "cloth")
		b.add(P.cyl(0.14, 0.2, 0.1, 10), P.xf(Vector3(0, -0.06, 0.02)), hc.darkened(0.1), "cloth")
	match lk.get("helmet", "none"):
		"casque":
			b.add(P.hemi(0.132, 10, 4), P.xf(Vector3(0, 0.13, 0), Vector3.ZERO, Vector3(1.0, 1.05, 1.06)), metal, "metal")
			b.add(P.box(Vector3(0.022, 0.09, 0.022)), P.xf(Vector3(0, 0.1, -0.135)), metal.darkened(0.1), "metal")
			b.add(P.torus(0.12, 0.14, 12), P.xf(Vector3(0, 0.135, 0)), metal.darkened(0.25), "metal")
		"couronne":
			b.add(P.cyl(0.13, 0.13, 0.05, 10), P.xf(Vector3(0, 0.24, 0)), Color(0.35, 0.3, 0.25), "gold")
			for i in 7:
				var a = i * TAU / 7.0
				b.add(P.cyl(0.0, 0.03, 0.12, 4), P.xf(Vector3(cos(a) * 0.12, 0.31, sin(a) * 0.12)), Color(0.35, 0.3, 0.25), "gold")
			b.add_glow(P.sph(0.022, -1, 6, 4), P.xf(Vector3(0, 0.25, -0.13)), lk.get("glow_eyes", Color(0.8, 0.3, 1.0)))
	if lk.get("mask", false):
		b.add(P.box(Vector3(0.175, 0.075, 0.07)), P.xf(Vector3(0, 0.04, -0.082)), Color(0.12, 0.12, 0.13), "cloth")

# ------------------------------------------------------------------ Armes
func set_weapon(weapon_id: String, wt: String, has_shield := false, shield_col := Color(0.8, 0.75, 0.6)) -> void:
	for n in [weapon_node, weapon2_node, shield_node]:
		if n != null and is_instance_valid(n): n.queue_free()
	weapon_node = null; weapon2_node = null; shield_node = null
	wtype = wt
	if weapon_id == "":
		base_key = "none"
		return
	var sc = 1.0
	if wt == "bow":
		weapon_node = WM.build(weapon_id, wt, sc)
		J.gripL.add_child(weapon_node)
		base_key = "bow"
	else:
		weapon_node = WM.build(weapon_id, wt, sc)
		J.gripR.add_child(weapon_node)
		base_key = "one"
		if wt == "daggers":
			weapon2_node = WM.build(weapon_id, wt, sc)
			J.gripL.add_child(weapon2_node)
			base_key = "daggers"
		elif wt == "staff":
			base_key = "staff"
	if has_shield and wt != "bow" and wt != "daggers" and wt != "staff":
		shield_node = WM.build_shield(shield_col, Color(0.75, 0.62, 0.3))
		J.elL.add_child(shield_node)
		shield_node.position = Vector3(-0.07, -0.15, 0)
		shield_node.rotation_degrees = Vector3(0, 90, 0)
		base_key = "shield"
	for c in [weapon_node, weapon2_node, shield_node]:
		if c != null:
			for m in c.get_children():
				if m is MeshInstance3D: meshes.append(m)

func weapon_tip() -> Vector3:
	if weapon_node: return weapon_node.global_transform * Vector3(0, 0.8, 0)
	return J.haR.global_position

# ------------------------------------------------------------------ Animation
func attack(style: String, dur: float) -> void:
	if dead: return
	anim = style
	anim_t = 0.0
	anim_dur = max(dur, 0.05)

func play_loop(style: String) -> void:
	looping = style

func is_busy() -> bool:
	return anim != ""

func die() -> void:
	dead = true
	anim = ""
	_die_t = 0.0

func revive() -> void:
	dead = false
	_die_t = -1.0
	rotation = Vector3.ZERO
	position = Vector3.ZERO

func flash(col := Color(1, 1, 1)) -> void:
	_flash_t = 0.12
	var m = Mat.flash()
	if col != Color(1, 1, 1):
		m = Mat.additive(Color(col.r, col.g, col.b, 0.6))
	for mi in meshes:
		if is_instance_valid(mi): mi.material_overlay = m

func _pose_from(keys: Array, u: float, base: Dictionary) -> Dictionary:
	var i = 0
	while i < keys.size() - 2 and u > keys[i + 1][0]:
		i += 1
	var a = keys[i]
	var b = keys[i + 1]
	var f = clamp((u - a[0]) / max(b[0] - a[0], 0.001), 0.0, 1.0)
	f = f * f * (3.0 - 2.0 * f)
	var out = {}
	for n in a[1].keys() + b[1].keys():
		if out.has(n): continue
		var va = a[1].get(n, base.get(n, Vector3.ZERO))
		var vb = b[1].get(n, base.get(n, Vector3.ZERO))
		out[n] = va.lerp(vb, f)
	return out

func update(delta: float) -> void:
	t += delta
	if _flash_t > 0.0:
		_flash_t -= delta
		if _flash_t <= 0.0:
			for mi in meshes:
				if is_instance_valid(mi): mi.material_overlay = null
	if dead:
		_update_death(delta)
		return
	var target = {}
	var base: Dictionary = BASE[base_key]
	for n in base: target[n] = base[n]
	# Locomotion
	var w = clamp(speed / 4.5, 0.0, 1.0)
	var run = clamp((speed - 3.0) / 3.0, 0.0, 1.0)
	phase += delta * (2.0 + speed * 1.55)
	var sp = sin(phase)
	var cp = cos(phase)
	var leg = (0.45 + 0.2 * run) * w
	target["thL"] = Vector3(rad_to_deg(sp * leg), 0, 0)
	target["thR"] = Vector3(rad_to_deg(-sp * leg), 0, 0)
	target["knL"] = Vector3(rad_to_deg(-max(0.0, -cp) * (0.9 + 0.5 * run) * w - 0.05), 0, 0)
	target["knR"] = Vector3(rad_to_deg(-max(0.0, cp) * (0.9 + 0.5 * run) * w - 0.05), 0, 0)
	var armsw = 0.5 * w
	var aL = 1.0 if base_key in ["none", "one", "staff"] else 0.3
	var aR = 1.0 if base_key in ["none", "bow"] else 0.35
	target["shL"] = target.get("shL", Vector3.ZERO) + Vector3(rad_to_deg(-sp * armsw * aL), 0, 0)
	target["shR"] = target.get("shR", Vector3.ZERO) + Vector3(rad_to_deg(sp * armsw * aR), 0, 0)
	target["spine"] = Vector3(rad_to_deg(0.12 * run), rad_to_deg(sp * 0.08 * w), 0)
	target["chest"] = Vector3(rad_to_deg(sin(t * 1.8) * 0.025 * (1.0 - w)), 0, 0)
	target["head"] = Vector3(rad_to_deg(sin(t * 0.9) * 0.03), rad_to_deg(sin(t * 0.37) * 0.08 * (1.0 - w)), 0)
	target["lunge"] = Vector3(0, abs(sin(phase)) * 0.05 * w - 0.02 * run, 0)
	if sitting:
		for n in SIT: target[n] = SIT[n]
	# Superposition de l’animation en cours
	var key_anim = anim
	var u = 0.0
	if anim != "":
		anim_t += delta
		u = anim_t / anim_dur
		if u >= 1.0:
			anim = ""
			key_anim = ""
	elif looping != "":
		key_anim = looping
		u = fmod(t * 0.5, 1.0)
	if key_anim != "" and STYLES.has(key_anim):
		var p = _pose_from(STYLES[key_anim], u, target)
		for n in p: target[n] = p[n]
	# Lissage (plus rapide pendant les attaques)
	var k = 1.0 - exp(-delta * (30.0 if key_anim != "" else 14.0))
	for n in JOINTS:
		var tv: Vector3 = target.get(n, Vector3.ZERO)
		if key_anim in ["spin", "spin_quick", "roll"] and n == "pelvis":
			_cur[n] = tv
		else:
			_cur[n] = _cur[n].lerp(tv, k)
		J[n].rotation = _cur[n] * (PI / 180.0)
	_cur["lunge"] = _cur["lunge"].lerp(target.get("lunge", Vector3.ZERO), k)
	J.pelvis.position = Vector3(0, 0.95, 0) + _cur["lunge"]
	if cape:
		cape.rotation.x = -(0.08 + speed * 0.07 + sin(t * 3.0 + phase) * 0.03 * (0.3 + w))

func _update_death(delta: float) -> void:
	_die_t += delta
	var f = clamp(_die_t / 0.7, 0.0, 1.0)
	f = 1.0 - pow(1.0 - f, 3.0)
	rotation.x = f * 1.45
	position.y = -f * 0.05
	J.knL.rotation.x = lerp(J.knL.rotation.x, -0.6, 0.1)
	J.shL.rotation.x = lerp(J.shL.rotation.x, 2.5, 0.08)
	J.shR.rotation.x = lerp(J.shR.rotation.x, 2.3, 0.08)
