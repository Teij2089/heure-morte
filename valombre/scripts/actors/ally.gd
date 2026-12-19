## Allié de combat (Corvin, Ysolde) : suit le héros et frappe les ennemis proches.
extends Node3D

const H = preload("res://scripts/gfx/humanoid.gd")
const FX = preload("res://scripts/gfx/fx.gd")
const PROJ = preload("res://scripts/actors/projectile.gd")

var ally_id := ""
var model
var ranged := true
var dmg := 14.0
var offset := Vector3(2.5, 0, 2.0)
var cd := 1.0
var facing := 0.0

func setup(id: String, lk: Dictionary, weapon: String, is_ranged: bool) -> void:
	ally_id = id
	ranged = is_ranged
	model = H.new()
	add_child(model)
	model.setup(lk)
	model.set_weapon(weapon, DB.weapon(weapon).type)
	dmg = 12.0 + Game.state.level * 2.0
	offset = Vector3(2.8, 0, 2.2) if id == "ysolde" else Vector3(-2.8, 0, 1.8)

func _process(delta: float) -> void:
	if model == null or Game.player == null or Game.world == null: return
	var pl = Game.player
	var target = pl.global_position + offset.rotated(Vector3.UP, pl.cam_yaw)
	var d = target - global_position
	d.y = 0
	var spd = 0.0
	if d.length() > 1.0:
		var step = min(d.length(), 6.0 * delta * clamp(d.length() / 2.0, 1.0, 2.5))
		global_position += d.normalized() * step
		spd = step / max(delta, 0.001)
		facing = lerp_angle(facing, atan2(-d.x, -d.z), 1.0 - exp(-delta * 8.0))
	global_position.y = Game.world.ground(global_position.x, global_position.z)
	cd -= delta
	var foe = null
	var bd = 18.0
	for e in Game.world.enemies:
		if is_instance_valid(e) and not e.dead and not e.passive:
			var dd = e.global_position.distance_to(global_position)
			if dd < bd:
				bd = dd
				foe = e
	if foe:
		var to = foe.global_position - global_position
		facing = lerp_angle(facing, atan2(-to.x, -to.z), 1.0 - exp(-delta * 8.0))
		if cd <= 0.0:
			cd = randf_range(1.8, 2.6)
			if ranged:
				model.attack("bow", 0.55)
				get_tree().create_timer(0.4).timeout.connect(func():
					if not is_instance_valid(foe) or foe.dead: return
					var p = PROJ.new()
					p.kind = "arrow"
					p.from_player = true
					p.dmg = dmg
					var o = global_position + Vector3(0, 1.4, 0)
					p.vel = (foe.global_position + Vector3(0, 1.0, 0) - o).normalized() * 30.0
					Game.world.add_child(p)
					p.global_position = o
					p.setup())
			else:
				var behind = foe.global_position + (foe.global_position - global_position).normalized() * 1.2
				FX.burst(Game.world, global_position + Vector3(0, 1, 0), Color(0.3, 0.2, 0.4), 14, 3.0)
				global_position = Vector3(behind.x, Game.world.ground(behind.x, behind.z), behind.z)
				model.attack("stab_r", 0.3)
				foe.take_damage(dmg * 1.3, global_position, randf() < 0.3, 0.5)
	model.rotation.y = facing
	model.speed = spd
	model.update(delta)
