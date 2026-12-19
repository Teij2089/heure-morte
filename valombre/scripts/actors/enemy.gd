## Ennemi : IA (errance, poursuite, attaque télégraphiée, tir), dégâts, mort, butin. Boss à phases.
extends CharacterBody3D

const H = preload("res://scripts/gfx/humanoid.gd")
const WOLF = preload("res://scripts/gfx/wolf.gd")
const FX = preload("res://scripts/gfx/fx.gd")
const P = preload("res://scripts/gfx/prims.gd")
const Mat = preload("res://scripts/gfx/mat.gd")
const PROJ = preload("res://scripts/actors/projectile.gd")

var uid := ""
var etype := "loup"
var data := {}
var model
var hp := 50.0
var max_hp := 50.0
var home := Vector3.ZERO
var state := "idle"
var passive := false
var is_boss := false
var radius := 0.5
var facing := 0.0
var dead := false
var atk_cd := 1.0
var windup := -1.0
var stun_t := 0.0
var burn_t := 0.0
var poison_t := 0.0
var wander_t := 0.0
var wander_to := Vector3.ZERO
var knock := Vector3.ZERO
var yielded := false
var scl := 1.0
var hpbar: Node3D
var hpfill: MeshInstance3D
var _bar_t := 0.0
var _dot_t := 0.0
var _dead_t := 0.0
# boss
var phase := 1
var boss_attack := ""
var boss_t := 0.0
var charge_dir := Vector3.ZERO
var telegraphs: Array = []
var summoned := {}
var enraged := false

func setup() -> void:
	data = DB.enemy(etype)
	is_boss = data.get("boss", false)
	scl = data.get("scale", 1.0)
	max_hp = float(data.hp)
	if is_boss and Game.flag("morvaine_affaibli"): hp = max_hp * 0.8
	else: hp = max_hp
	collision_layer = 4
	collision_mask = 1 | 2 | 4
	var cs = CollisionShape3D.new()
	var cap = CapsuleShape3D.new()
	if data.kind == "wolf":
		cap.radius = 0.42
		cap.height = 1.2
		cs.position = Vector3(0, 0.6, 0)
		radius = 0.6
	else:
		cap.radius = 0.36 * scl
		cap.height = 1.8 * scl
		cs.position = Vector3(0, 0.9 * scl, 0)
		radius = 0.4 * scl
	cs.shape = cap
	add_child(cs)
	if data.kind == "wolf":
		model = WOLF.new()
		add_child(model)
		model.setup({"fur": data.get("fur", Color(0.2, 0.2, 0.22)), "eyes": data.get("eyes", Color(0.8, 0.3, 1.0))})
	else:
		model = H.new()
		add_child(model)
		var lk = data.get("look", {}).duplicate(true)
		lk["scale"] = scl
		if data.get("ghost", false): lk["ghost"] = true
		model.setup(lk)
		model.scale = Vector3.ONE * scl
		var w = data.get("weapon", "")
		if w != "":
			var wt = DB.weapon(w).get("type", "sword")
			if wt == "any": wt = "sword"
			model.set_weapon(w, wt)
	if is_boss:
		FX.aura(model, Color(0.7, 0.2, 1.0), 0.8, 20, 2.0)
	if data.get("ghost", false):
		FX.aura(model, Color(0.7, 0.3, 1.0), 0.4, 8, 1.0)
	_build_hpbar()
	facing = randf() * TAU
	atk_cd = randf_range(0.5, 1.5)

func _build_hpbar() -> void:
	hpbar = Node3D.new()
	add_child(hpbar)
	hpbar.position = Vector3(0, (1.25 if data.kind == "wolf" else 2.15 * scl) + 0.1, 0)
	var bg = MeshInstance3D.new()
	bg.mesh = P.quad(Vector2(1.0, 0.11))
	var m1 = StandardMaterial3D.new()
	m1.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m1.albedo_color = Color(0, 0, 0, 0.6)
	m1.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m1.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m1.no_depth_test = true
	m1.render_priority = 1
	bg.material_override = m1
	hpbar.add_child(bg)
	hpfill = MeshInstance3D.new()
	hpfill.mesh = P.quad(Vector2(0.96, 0.07))
	var m2 = m1.duplicate()
	m2.albedo_color = Color(0.9, 0.2, 0.2) if not data.get("elite", false) else Color(1.0, 0.6, 0.1)
	m2.render_priority = 2
	hpfill.material_override = m2
	hpbar.add_child(hpfill)
	hpbar.visible = false

func is_aggro() -> bool:
	return not dead and not passive and state in ["chase", "windup", "boss"]

func _player() -> Node:
	return Game.player if Game.player and is_instance_valid(Game.player) and not Game.player.dead else null

# ------------------------------------------------------------------ Dégâts
func take_damage(dmg: float, from: Vector3, crit := false, knock_f := 1.0) -> void:
	if dead: return
	if passive and etype == "garrok" and not yielded:
		passive = false
		if Game.story: Game.story.on_garrok_attacked()
	hp -= dmg
	_bar_t = 4.0
	hpbar.visible = true
	model.flash()
	var col = Color(1.0, 0.85, 0.3) if crit else Color(1, 1, 1)
	FX.damage_number(Game.world, global_position + Vector3(0, 1.8 * scl, 0), ("%d!" % int(dmg)) if crit else str(int(dmg)), col, crit)
	FX.burst(Game.world, global_position + Vector3(0, 1.0 * scl, 0), Color(1.0, 0.5, 0.3) if not data.get("undead", false) else Color(0.7, 0.8, 1.0), 10 if not crit else 18, 3.5)
	if not is_boss:
		var away = global_position - from
		away.y = 0
		knock = away.normalized() * 5.0 * knock_f
	if passive and not yielded: passive = false
	if state in ["idle", "return"]: state = "chase"
	if not is_boss and (windup < 0.0 or randf() < 0.35 or crit):
		windup = -1.0
		model.attack("hit", 0.3)
		atk_cd = max(atk_cd, 0.4)
	if etype == "garrok" and not yielded and hp <= max_hp * float(data.get("yield_at", 0.0)) and hp > 0:
		yielded = true
		passive = true
		state = "idle"
		hp = max(hp, 1.0)
		if Game.story: Game.story.on_garrok_yield()
		return
	if hp <= 0.0:
		_die()

func _die() -> void:
	dead = true
	state = "dead"
	model.die()
	hpbar.visible = false
	collision_layer = 0
	collision_mask = 1
	for t in telegraphs:
		if is_instance_valid(t.node): t.node.queue_free()
	telegraphs.clear()
	if uid != "" and not (uid in Game.state.killed):
		Game.state.killed.append(uid)
	Game.add_xp(int(data.get("xp", 0)))
	var g = data.get("gold", [0, 0])
	var amount = randi_range(int(g[0]), int(g[1]))
	if amount > 0:
		Game.add_gold(amount)
		FX.damage_number(Game.world, global_position + Vector3(0, 1.2, 0), "+%d or" % amount, Color(1.0, 0.85, 0.3))
	Sfx.play_at("growl" if data.kind == "wolf" else "death", global_position, 0.6, 1.4 if data.kind == "wolf" else 1.2)
	FX.burst(Game.world, global_position + Vector3(0, 0.8, 0), Color(0.6, 0.3, 0.9) if data.get("corrupt", false) else Color(0.8, 0.8, 0.8), 24, 3.0)
	if Game.story: Game.story.on_enemy_killed(self)

func kill_silent() -> void:
	dead = true
	if uid != "" and not (uid in Game.state.killed):
		Game.state.killed.append(uid)
	queue_free()

# ------------------------------------------------------------------ IA
func _physics_process(delta: float) -> void:
	model.update(delta)
	if dead:
		_dead_t += delta
		if _dead_t > 2.5:
			position.y -= delta * 0.6
		if _dead_t > 5.0:
			queue_free()
		return
	_bar_t -= delta
	if _bar_t <= 0.0 and hpbar.visible and not is_boss: hpbar.visible = false
	if hpbar.visible:
		hpfill.scale.x = max(0.001, hp / max_hp)
		hpfill.position.x = -(1.0 - hp / max_hp) * 0.48
	_dots(delta)
	var pl = _player()
	var in_dlg = Game.story != null and Game.story.in_dialogue
	if in_dlg or stun_t > 0.0:
		stun_t = max(0.0, stun_t - delta)
		_move(Vector3.ZERO, delta)
		model.speed = 0.0
		return
	atk_cd -= delta
	if is_boss and state == "boss":
		_boss_ai(delta, pl)
		return
	var to_p = (pl.global_position - global_position) if pl else Vector3.ZERO
	to_p.y = 0
	var dist = to_p.length() if pl else 999.0
	var spd = float(data.speed)
	var vel = Vector3.ZERO
	match state:
		"idle":
			wander_t -= delta
			if wander_t <= 0.0:
				wander_t = randf_range(2.5, 6.0)
				wander_to = home + Vector3(randf_range(-4, 4), 0, randf_range(-4, 4))
			var w = wander_to - global_position
			w.y = 0
			if w.length() > 0.6:
				vel = w.normalized() * spd * 0.3
			if pl and not passive and dist < float(data.get("aggro", 12.0)) and abs(pl.global_position.y - global_position.y) < 6.0:
				state = "chase"
				if data.kind == "wolf":
					Sfx.play_at("growl", global_position, 0.8)
					model.attack("howl", 0.6)
		"chase":
			if pl == null or dist > float(data.get("aggro", 12.0)) * 2.4 or global_position.distance_to(home) > 40.0:
				state = "return"
			elif windup >= 0.0:
				pass
			elif data.get("ranged", false):
				if dist < 7.0:
					vel = -to_p.normalized() * spd * 0.7
				elif dist > float(data.range) * 0.85:
					vel = to_p.normalized() * spd
				if dist <= float(data.range) and atk_cd <= 0.0:
					_start_windup()
			else:
				if dist > float(data.range) * 0.85:
					vel = to_p.normalized() * spd
				elif atk_cd <= 0.0:
					_start_windup()
			if pl: facing = lerp_angle(facing, atan2(-to_p.x, -to_p.z), 1.0 - exp(-delta * 10.0))
		"return":
			var hdir = home - global_position
			hdir.y = 0
			if hdir.length() < 1.0:
				state = "idle"
				hp = max_hp
			else:
				vel = hdir.normalized() * spd * 0.8
	if windup >= 0.0:
		windup -= delta
		if pl: facing = lerp_angle(facing, atan2(-to_p.x, -to_p.z), 1.0 - exp(-delta * 6.0))
		if data.kind == "wolf" and windup < 0.15:
			vel = Vector3(-sin(facing), 0, -cos(facing)) * 7.0
		if windup < 0.0:
			_strike(pl)
	# séparation entre ennemis
	for e in Game.world.enemies:
		if e == self or not is_instance_valid(e) or e.dead: continue
		var d = global_position - e.global_position
		d.y = 0
		if d.length() < 1.2 and d.length() > 0.01:
			vel += d.normalized() * (1.2 - d.length()) * 3.0
	if vel.length() > 0.1 and windup < 0.0 and state != "chase":
		facing = lerp_angle(facing, atan2(-vel.x, -vel.z), 1.0 - exp(-delta * 8.0))
	_move(vel, delta)
	model.speed = Vector2(velocity.x, velocity.z).length()

func _move(vel: Vector3, delta: float) -> void:
	vel += knock
	knock = knock.lerp(Vector3.ZERO, 1.0 - exp(-delta * 8.0))
	velocity.x = vel.x
	velocity.z = vel.z
	if data.get("ghost", false):
		var gy = Game.world.ground(global_position.x, global_position.z) + 0.3 + sin(Time.get_ticks_msec() * 0.003) * 0.15
		velocity.y = (gy - global_position.y) * 5.0
	elif is_on_floor():
		velocity.y = -1.0
	else:
		velocity.y -= 22.0 * delta
	move_and_slide()
	var gy2 = Game.world.ground(global_position.x, global_position.z)
	if global_position.y < gy2 - 1.0:
		global_position.y = gy2 + 0.3
	model.rotation.y = facing

func _start_windup() -> void:
	windup = float(data.get("windup", 0.5))
	var style = "bite"
	if data.kind != "wolf":
		var w = data.get("weapon", "")
		var wt = DB.weapon(w).get("type", "sword") if w != "" else "none"
		style = {"axe": "overhead", "hammer": "heavy", "bow": "bow", "sword": "slash1", "daggers": "stab_r", "staff": "cast", "any": "overhead"}.get(wt, "stab_r")
		if wt == "none": style = "stab_r"
	model.attack(style, windup + 0.35)
	model.flash(Color(1.0, 0.25, 0.15))

func _strike(pl: Node) -> void:
	atk_cd = float(data.cd) * randf_range(0.85, 1.2)
	if pl == null: return
	if data.get("ranged", false):
		var origin = global_position + Vector3(0, 1.4 * scl, 0)
		var target = pl.global_position + Vector3(0, 1.0, 0) + pl.velocity * 0.25
		var p = PROJ.new()
		p.kind = "enemy_arrow"
		p.from_player = false
		p.dmg = float(data.dmg)
		p.vel = (target - origin).normalized() * 22.0
		Game.world.add_child(p)
		p.global_position = origin
		p.setup()
		Sfx.play_at("arrow", global_position, 0.7)
		return
	var to = pl.global_position - global_position
	to.y = 0
	var fdir = Vector3(-sin(facing), 0, -cos(facing))
	if to.length() <= float(data.range) + 0.6 and rad_to_deg(fdir.angle_to(to.normalized())) < 70.0:
		pl.take_damage(float(data.dmg) * randf_range(0.9, 1.1), global_position, data.get("corrupt", false))
	Sfx.play_at("swing_heavy" if scl > 1.2 else "swing", global_position, 0.6)
	if etype == "garrok":
		FX.ring(Game.world, global_position + fdir * 2.0, 2.5, Color(1.0, 0.7, 0.4), 0.35)

func _dots(delta: float) -> void:
	if burn_t <= 0.0 and poison_t <= 0.0: return
	_dot_t += delta
	burn_t -= delta
	poison_t -= delta
	if _dot_t >= 0.5:
		_dot_t = 0.0
		var d = Game.weapon_damage() * 0.12
		if burn_t > 0.0:
			FX.burst(Game.world, global_position + Vector3(0, 1, 0), Color(1.0, 0.5, 0.1), 5, 1.5)
			hp -= d
		if poison_t > 0.0:
			FX.burst(Game.world, global_position + Vector3(0, 1, 0), Color(0.4, 1.0, 0.3), 5, 1.5)
			hp -= d
		if hp <= 0.0: _die()

# ------------------------------------------------------------------ Boss
func start_boss() -> void:
	state = "boss"
	passive = false
	hpbar.visible = false
	boss_t = 1.5
	if Game.flag("morvaine_enrage"):
		phase = 2
	Sfx.play("roar")

func _boss_ai(delta: float, pl: Node) -> void:
	var pct = hp / max_hp
	var new_phase = 1 if pct > 0.6 else (2 if pct > 0.3 else 3)
	if new_phase > phase or (phase == 2 and not summoned.has(2)) or (phase == 3 and not summoned.has(3)):
		phase = max(phase, new_phase)
		if not summoned.has(phase) and phase >= 2:
			summoned[phase] = true
			boss_attack = "summon"
			boss_t = 1.6
			model.attack("summon", 1.6)
			Sfx.play("roar", 1.0, 0.9 if phase == 2 else 0.8)
			if phase == 3:
				enraged = true
				FX.aura(model, Color(1.0, 0.2, 0.4), 1.0, 24, 2.5)
	_update_telegraphs(delta)
	var to_p = (pl.global_position - global_position) if pl else Vector3.ZERO
	to_p.y = 0
	var dist = to_p.length()
	var spd = float(data.speed) * (1.3 if enraged else 1.0)
	var vel = Vector3.ZERO
	boss_t -= delta
	if boss_attack == "":
		if pl:
			facing = lerp_angle(facing, atan2(-to_p.x, -to_p.z), 1.0 - exp(-delta * 5.0))
			if dist > 3.2:
				vel = to_p.normalized() * spd
		if boss_t <= 0.0 and pl:
			var options = ["sweep"] if dist < 4.6 else []
			options.append("slam")
			if phase >= 2: options.append("fire")
			if phase >= 3 and dist > 6.0: options.append("charge")
			boss_attack = options[randi() % options.size()]
			match boss_attack:
				"sweep":
					boss_t = 0.75
					model.attack("slash1", 1.1)
					model.flash(Color(1.0, 0.2, 0.2))
				"slam":
					boss_t = 1.1
					model.attack("overhead", 1.4)
					_telegraph(pl.global_position, 3.0, 1.1, 1.5, Color(1.0, 0.25, 0.2))
				"fire":
					boss_t = 1.4
					model.attack("summon", 1.4)
					_telegraph(pl.global_position, 2.3, 1.35, 1.1, Color(0.8, 0.2, 1.0))
					for i in (3 if phase == 2 else 5):
						var a = randf() * TAU
						_telegraph(pl.global_position + Vector3(cos(a), 0, sin(a)) * randf_range(3.0, 6.0), 2.3, 1.35 + i * 0.12, 1.1, Color(0.8, 0.2, 1.0))
				"charge":
					boss_t = 0.9
					charge_dir = to_p.normalized()
					model.attack("heavy", 1.0)
	else:
		match boss_attack:
			"sweep":
				if boss_t <= 0.3 and boss_t + delta > 0.3 and pl:
					if dist < 4.8 and rad_to_deg(Vector3(-sin(facing), 0, -cos(facing)).angle_to(to_p.normalized())) < 100.0:
						pl.take_damage(float(data.dmg) * 1.1, global_position, true)
					FX.ring(Game.world, global_position, 4.5, Color(0.8, 0.3, 1.0), 0.3)
					Sfx.play("swing_heavy", 1.0, 0.7)
			"charge":
				if boss_t < 0.6:
					vel = charge_dir * 13.0
					if pl and dist < 2.0:
						pl.take_damage(float(data.dmg) * 1.2, global_position, true)
						boss_t = 0.0
			"summon":
				if boss_t <= 0.5 and boss_t + delta > 0.5:
					for i in 2 + (1 if phase == 3 else 0):
						var a = randf() * TAU
						var pos = global_position + Vector3(cos(a), 0, sin(a)) * 4.0
						var s = Game.world.spawn_enemy("squelette", pos, "")
						FX.burst(Game.world, pos + Vector3(0, 1, 0), Color(0.6, 0.3, 1.0), 30, 4.0)
						if s: s.state = "chase"
		if boss_t <= 0.0:
			boss_attack = ""
			boss_t = randf_range(1.0, 1.8) * (0.65 if enraged else 1.0)
	_move(vel, delta)
	model.speed = Vector2(velocity.x, velocity.z).length()

func _telegraph(pos: Vector3, r: float, delay: float, dmg_mult: float, col: Color) -> void:
	var mi = MeshInstance3D.new()
	mi.mesh = P.cyl(1.0, 1.0, 0.05, 24)
	var m = Mat.additive(Color(col.r, col.g, col.b, 0.5)).duplicate()
	mi.material_override = m
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	Game.world.add_child(mi)
	var gp = Vector3(pos.x, Game.world.ground(pos.x, pos.z) + 0.12, pos.z)
	mi.global_position = gp
	mi.scale = Vector3(0.1, 1, 0.1)
	var ring = MeshInstance3D.new()
	ring.mesh = P.torus(0.95, 1.0, 24)
	ring.material_override = m
	mi.add_child(ring)
	telegraphs.append({"node": mi, "t": delay, "d": delay, "r": r, "pos": gp, "dmg": dmg_mult, "col": col, "ring": ring})

func _update_telegraphs(delta: float) -> void:
	for i in range(telegraphs.size() - 1, -1, -1):
		var t = telegraphs[i]
		t.t -= delta
		var f = 1.0 - t.t / t.d
		t.node.scale = Vector3(t.r * f, 1, t.r * f)
		t.ring.scale = Vector3(1.0 / max(f, 0.05), 1, 1.0 / max(f, 0.05))
		if t.t <= 0.0:
			var pl = _player()
			if pl and Vector2(pl.global_position.x - t.pos.x, pl.global_position.z - t.pos.z).length() < t.r:
				pl.take_damage(float(data.dmg) * t.dmg, t.pos, true)
			FX.burst(Game.world, t.pos + Vector3(0, 0.3, 0), t.col, 26, 6.0, 0.2)
			FX.ring(Game.world, t.pos, t.r, t.col, 0.3)
			Sfx.play_at("explosion", t.pos, 0.6, 1.2)
			if Game.player: Game.player.shake = max(Game.player.shake, 0.3)
			t.node.queue_free()
			telegraphs.remove_at(i)
