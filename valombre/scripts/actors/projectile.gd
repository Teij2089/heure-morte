## Projectiles : flèches, éclairs arcaniques, boules de feu (explosion), flèches ennemies.
extends Node3D

const FX = preload("res://scripts/gfx/fx.gd")
const P = preload("res://scripts/gfx/prims.gd")
const Mat = preload("res://scripts/gfx/mat.gd")
const WM = preload("res://scripts/gfx/weapon_model.gd")

var kind := "arrow"
var from_player := true
var dmg := 10.0
var vel := Vector3.ZERO
var pierce := false
var explode := 0.0
var life := 2.5
var hit_list: Array = []
var _done := false

func setup() -> void:
	match kind:
		"arrow", "enemy_arrow":
			var a = WM.build_arrow()
			add_child(a)
		"bolt":
			var m = MeshInstance3D.new()
			m.mesh = P.sph(0.14, -1, 8, 5)
			m.material_override = Mat.glow(Color(0.4, 0.7, 1.0), 4.0)
			add_child(m)
			_trail(Color(0.4, 0.7, 1.0))
		"fireball":
			var m2 = MeshInstance3D.new()
			m2.mesh = P.sph(0.35, -1, 10, 6)
			m2.material_override = Mat.glow(Color(1.0, 0.5, 0.15), 5.0)
			add_child(m2)
			FX.fire(self, Vector3.ZERO, 0.6, false)
			var l = OmniLight3D.new()
			l.light_color = Color(1.0, 0.55, 0.2)
			l.omni_range = 6.0
			l.light_energy = 2.0
			add_child(l)
	if vel.length() > 0.01:
		look_at(global_position + vel, Vector3.UP if abs(vel.normalized().y) < 0.99 else Vector3.FORWARD)

func _trail(col: Color) -> void:
	var p = FX.motes(self, Vector3.ZERO, Vector3(0.05, 0.05, 0.05), 16, Color(col.r, col.g, col.b, 0.9), 0.14, 0.35)
	p.local_coords = false

func _physics_process(delta: float) -> void:
	if _done: return
	life -= delta
	if kind in ["arrow", "enemy_arrow"]:
		vel.y -= 3.0 * delta
	global_position += vel * delta
	if vel.length() > 0.01 and kind in ["arrow", "enemy_arrow"]:
		look_at(global_position + vel, Vector3.UP)
	if life <= 0.0:
		_finish(false)
		return
	if Game.world == null: return
	if global_position.y < Game.world.ground(global_position.x, global_position.z) + 0.05:
		_finish(true)
		return
	if from_player:
		for e in Game.world.enemies:
			if not is_instance_valid(e) or e.dead or e in hit_list: continue
			var c = e.global_position + Vector3(0, 0.9 * e.scl, 0)
			if global_position.distance_to(c) < e.radius + 0.55 * e.scl:
				if explode > 0.0:
					_finish(true)
					return
				var crit = randf() < Game.crit_chance() or (Game.player and Game.player.shadow_crit > 0.0)
				var d = dmg * (1.8 if crit else 1.0)
				if (e.data.get("undead", false) or e.data.get("corrupt", false)) and Game.has_talent("chatiment"): d *= 1.3
				if e.data.get("undead", false) and Game.has_talent("sang_corbeau"): d *= 1.3
				if Game.player:
					Game.player._apply_hit(e, d, crit, 0.6)
				else:
					e.take_damage(d, global_position - vel, crit, 0.6)
				Sfx.play("hit", 0.6, 1.2)
				hit_list.append(e)
				if not pierce:
					_finish(false)
					return
	else:
		var pl = Game.player
		if pl and not pl.dead and global_position.distance_to(pl.global_position + Vector3(0, 1.0, 0)) < 0.7:
			pl.take_damage(dmg, global_position - vel)
			_finish(false)

func _finish(impact: bool) -> void:
	_done = true
	if explode > 0.0:
		FX.burst(Game.world, global_position, Color(1.0, 0.5, 0.1), 40, 7.0, 0.25)
		FX.ring(Game.world, global_position - Vector3(0, 0.5, 0), explode, Color(1.0, 0.55, 0.2), 0.4)
		Sfx.play_at("explosion", global_position, 1.0)
		if Game.player: Game.player.shake = max(Game.player.shake, 0.3)
		for e in Game.world.enemies:
			if is_instance_valid(e) and not e.dead and e.global_position.distance_to(global_position) < explode + e.radius:
				var d = dmg * randf_range(0.9, 1.1)
				if Game.player: Game.player._apply_hit(e, d, false, 2.0)
				else: e.take_damage(d, global_position, false, 2.0)
				if Game.has_talent("brulure"): e.burn_t = 3.0
	elif impact and kind == "bolt":
		FX.burst(Game.world, global_position, Color(0.5, 0.7, 1.0), 10, 3.0)
	queue_free()
