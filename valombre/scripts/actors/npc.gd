## PNJ : modèle, regard vers le héros, gestes en dialogue, errance (villageois), marqueur de quête.
extends Node3D

const H = preload("res://scripts/gfx/humanoid.gd")
const P = preload("res://scripts/gfx/prims.gd")
const Mat = preload("res://scripts/gfx/mat.gd")

var npc_id := ""
var display_name := ""
var model
var wander := false
var floating := false
var home := Vector3.ZERO
var base_yaw := 0.0
var talking := false
var marker: MeshInstance3D
var label: Label3D
var _wt := 0.0
var _wto := Vector3.ZERO
var _run_to = null
var _t := 0.0
var body: StaticBody3D

func setup(lk: Dictionary, weapon := "", wanders := false, sit := false, float_ := false) -> void:
	set_meta("look", lk)
	home = global_position
	wander = wanders
	floating = float_
	model = H.new()
	add_child(model)
	model.setup(lk)
	if lk.has("scale"): model.scale = Vector3.ONE * lk.scale
	if weapon != "":
		model.set_weapon(weapon, DB.weapon(weapon).get("type", "sword"))
	model.sitting = sit
	if floating:
		model.position.y = 0.6
	marker = MeshInstance3D.new()
	marker.mesh = P.sph(0.14, 0.4, 4, 2)
	marker.material_override = Mat.glow(Color(1.0, 0.8, 0.3), 3.0)
	marker.position = Vector3(0, 2.45 * lk.get("scale", 1.0) + (0.6 if floating else 0.0), 0)
	marker.visible = false
	add_child(marker)
	label = Label3D.new()
	label.text = display_name
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.font_size = 40
	label.pixel_size = 0.006
	label.outline_size = 10
	label.modulate = Color(1.0, 0.93, 0.8)
	label.position = Vector3(0, 2.15 * lk.get("scale", 1.0) + (0.6 if floating else 0.0), 0)
	label.visible = false
	var f = load("res://assets/fonts/nunito.ttf")
	if f: label.font = f
	add_child(label)
	if not wander and not floating:
		body = StaticBody3D.new()
		body.collision_layer = 1
		var cs = CollisionShape3D.new()
		var cap = CapsuleShape3D.new()
		cap.radius = 0.35
		cap.height = 1.7
		cs.shape = cap
		cs.position = Vector3(0, 0.85, 0)
		body.add_child(cs)
		add_child(body)

func face_point(p: Vector3) -> void:
	var d = p - global_position
	base_yaw = atan2(-d.x, -d.z)
	if model: model.rotation.y = base_yaw

func run_to(p: Vector3) -> void:
	_run_to = p

func stop_run() -> void:
	_run_to = null

func _process(delta: float) -> void:
	if model == null: return
	_t += delta
	var pl = Game.player
	var near = pl != null and is_instance_valid(pl) and pl.global_position.distance_to(global_position) < 7.0
	label.visible = near and not talking
	marker.visible = Game.story != null and Game.story.has_news(npc_id) and not talking
	if marker.visible:
		marker.position.y += sin(_t * 3.0) * 0.002
		marker.rotation.y += delta * 2.0
	var target_yaw = base_yaw
	var spd = 0.0
	if _run_to != null:
		var d = _run_to - global_position
		d.y = 0
		if d.length() > 0.5:
			global_position += d.normalized() * 5.5 * delta
			global_position.y = Game.world.ground(global_position.x, global_position.z) if Game.world else global_position.y
			target_yaw = atan2(-d.x, -d.z)
			spd = 5.5
	elif talking or (near and not wander):
		var d2 = pl.global_position - global_position
		target_yaw = atan2(-d2.x, -d2.z)
	elif wander:
		_wt -= delta
		if _wt <= 0.0:
			_wt = randf_range(3.0, 7.0)
			_wto = home + Vector3(randf_range(-5, 5), 0, randf_range(-5, 5))
		var d3 = _wto - global_position
		d3.y = 0
		if d3.length() > 0.5:
			global_position += d3.normalized() * 1.2 * delta
			if Game.world: global_position.y = Game.world.ground(global_position.x, global_position.z)
			target_yaw = atan2(-d3.x, -d3.z)
			spd = 1.2
		else:
			target_yaw = model.rotation.y
	if model.sitting:
		target_yaw = base_yaw
	model.rotation.y = lerp_angle(model.rotation.y, target_yaw, 1.0 - exp(-delta * 5.0))
	model.speed = spd
	model.looping = "talk" if talking else ""
	if floating:
		model.position.y = 0.6 + sin(_t * 1.5) * 0.15
	model.update(delta)
