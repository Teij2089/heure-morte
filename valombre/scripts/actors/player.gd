## Le héros : déplacement au joystick, caméra tactile, combats par style d’arme, compétences de classe.
extends CharacterBody3D

const H = preload("res://scripts/gfx/humanoid.gd")
const FX = preload("res://scripts/gfx/fx.gd")
const PROJ = preload("res://scripts/actors/projectile.gd")

var model
var facing := 0.0
var move_input := Vector2.ZERO
var cam_rig: Node3D
var spring: SpringArm3D
var camera: Camera3D
var cam_yaw := 0.0
var cam_pitch := -0.32
var cam_override: Transform3D
var cam_override_on := false
var cam_blend := 0.0
var shake := 0.0

var dead := false
var locked := false
var attacking := false
var combo := 0
var atk_t := 0.0
var atk_dur := 0.5
var atk_hit := 0.5
var atk_hit_done := false
var atk_style := ""
var queued := false
var last_atk := -10.0
var skill_on := ""
var skill_t := 0.0
var skill_ticks: Array = []
var roll_t := 0.0
var roll_cd := 0.0
var roll_dir := Vector3.ZERO
var skill_cd := 0.0
var potion_cd := 0.0
var iframes := 0.0
var shadow_crit := 0.0
var mana_t := 0.0
var combat_t := 99.0
var step_t := 0.0
var knock := Vector3.ZERO
var last_safe := Vector3.ZERO
var _rage_checked := false
var _kb := Vector2.ZERO
var now := 0.0

func _ready() -> void:
	collision_layer = 2
	collision_mask = 1 | 4
	var cs = CollisionShape3D.new()
	var cap = CapsuleShape3D.new()
	cap.radius = 0.38
	cap.height = 1.8
	cs.shape = cap
	cs.position = Vector3(0, 0.9, 0)
	add_child(cs)
	floor_max_angle = deg_to_rad(52)
	floor_snap_length = 0.5
	_build_model()
	_build_camera()
	last_safe = global_position

func _build_model() -> void:
	if model: model.queue_free()
	model = H.new()
	add_child(model)
	model.setup(look_for(Game.state.hero, Game.state["class"]))
	refresh_weapon()

static func look_for(hero_id: String, class_id: String) -> Dictionary:
	var lk = DB.hero(hero_id).look.duplicate(true)
	var k = DB.klass(class_id)
	lk.outfit = k.outfit
	lk.armor = k.armor
	for key in ["cape", "hood", "mask", "quiver", "tabard"]:
		lk[key] = k.get(key, false)
	return lk

func refresh_weapon() -> void:
	var w = Game.state.weapon
	var k = DB.klass(Game.state["class"])
	model.set_weapon(w, DB.weapon_type(w, Game.state["class"]), k.get("shield", false), k.outfit.primary)
	var wd = DB.weapon(w)
	var old = model.get_node_or_null("CurseAura")
	if old: old.queue_free()
	if wd.get("cursed", false) or Game.state.trinket == "anneau_pendu":
		var a = FX.aura(model, Color(0.8, 0.15, 0.4), 0.45, 10, 1.2)
		a.name = "CurseAura"

func _build_camera() -> void:
	cam_rig = Node3D.new()
	cam_rig.name = "CamRig"
	cam_rig.top_level = true
	add_child(cam_rig)
	spring = SpringArm3D.new()
	spring.spring_length = 6.2
	spring.collision_mask = 1
	spring.margin = 0.3
	var sph = SphereShape3D.new()
	sph.radius = 0.25
	spring.shape = sph
	cam_rig.add_child(spring)
	camera = Camera3D.new()
	camera.fov = 62.0
	camera.far = 260.0
	spring.add_child(camera)
	camera.current = true
	cam_yaw = facing
	cam_rig.global_position = global_position + Vector3(0, 1.6, 0)

func max_hp() -> float: return Game.max_hp()
func hp() -> float: return float(Game.state.hp)

# ------------------------------------------------------------------ Entrées
func cam_drag(rel: Vector2) -> void:
	var s = 0.0055 * float(Game.settings.cam_sens)
	cam_yaw -= rel.x * s
	cam_pitch = clamp(cam_pitch - rel.y * s * 0.8, -1.1, 0.25)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and not event.echo:
		var k = event.keycode
		var down = event.pressed
		match k:
			KEY_W, KEY_UP: _kb.y = 1.0 if down else (0.0 if _kb.y > 0 else _kb.y)
			KEY_S, KEY_DOWN: _kb.y = -1.0 if down else (0.0 if _kb.y < 0 else _kb.y)
			KEY_A, KEY_LEFT: _kb.x = -1.0 if down else (0.0 if _kb.x < 0 else _kb.x)
			KEY_D, KEY_RIGHT: _kb.x = 1.0 if down else (0.0 if _kb.x > 0 else _kb.x)
			KEY_SPACE, KEY_J: if down: press_attack()
			KEY_Q, KEY_K: if down: press_skill()
			KEY_SHIFT, KEY_L: if down: press_roll()
			KEY_E, KEY_F: if down: press_interact()
			KEY_R: if down: press_potion()

func press_attack() -> void:
	if dead or locked or roll_t > 0.0 or skill_on != "": return
	if attacking:
		if atk_t > atk_dur * 0.4: queued = true
		return
	_start_attack()

func press_roll() -> void:
	if dead or locked or roll_cd > 0.0 or skill_on != "": return
	attacking = false
	queued = false
	roll_t = 0.42
	roll_cd = 0.55 if Game.has_talent("evasion") else 0.9
	iframes = 0.45
	var d = _move_dir()
	if d.length() < 0.1: d = Vector3(-sin(facing), 0, -cos(facing))
	roll_dir = d.normalized()
	facing = atan2(-roll_dir.x, -roll_dir.z)
	model.attack("roll", 0.42)
	Sfx.play("swing", 0.5, 0.7)

func press_potion() -> void:
	if dead or potion_cd > 0.0: return
	var id = ""
	if Game.item_count("potion") > 0 and hp() < max_hp(): id = "potion"
	elif Game.item_count("grande_potion") > 0 and hp() < max_hp(): id = "grande_potion"
	if id == "": return
	Game.add_item(id, -1)
	heal(max_hp() * float(DB.item(id).heal))
	potion_cd = 1.0

func press_interact() -> void:
	if dead or locked: return
	var it = nearest_interactable()
	if not it.is_empty() and Game.story:
		Game.story.interact(it.id)

func nearest_interactable() -> Dictionary:
	if Game.world == null: return {}
	var best = {}
	var bd = 999.0
	for it in Game.world.interactables:
		var p: Vector3 = it.pos
		if it.node != null and is_instance_valid(it.node) and it.node is Node3D:
			p = it.node.global_position
			if not it.node.visible: continue
		var d = Vector2(p.x - global_position.x, p.z - global_position.z).length()
		if d < it.r and abs(p.y - global_position.y) < 4.0 and d < bd:
			bd = d
			best = it
	return best

func _move_dir() -> Vector3:
	var inp = move_input
	if _kb.length() > 0.1: inp = _kb.normalized()
	if inp.length() < 0.08: return Vector3.ZERO
	var fwd = Vector3(-sin(cam_yaw), 0, -cos(cam_yaw))
	var right = Vector3(cos(cam_yaw), 0, -sin(cam_yaw))
	return (right * inp.x + fwd * inp.y) * min(inp.length(), 1.0)

# ------------------------------------------------------------------ Combat
func _profile() -> Dictionary:
	return DB.weapon_profile(Game.state.weapon, Game.state["class"])

func _find_target(rng: float, arc_deg := 140.0) -> Node:
	if Game.world == null: return null
	var best = null
	var bs = 999.0
	var fdir = _move_dir()
	if fdir.length() < 0.1: fdir = Vector3(-sin(facing), 0, -cos(facing))
	for e in Game.world.enemies:
		if not is_instance_valid(e) or e.dead or e.passive: continue
		var to = e.global_position - global_position
		to.y = 0
		var d = to.length()
		if d > rng: continue
		var ang = rad_to_deg(fdir.angle_to(to.normalized()))
		if ang > arc_deg: continue
		var score = d + ang * 0.05
		if score < bs:
			bs = score
			best = e
	return best

func _face(target: Node) -> void:
	if target:
		var to = target.global_position - global_position
		facing = atan2(-to.x, -to.z)

func _start_attack() -> void:
	var prof = _profile()
	if now - last_atk > 1.0 or combo >= prof.combo.size(): combo = 0
	atk_style = prof.combo[combo]
	atk_dur = prof.dur[combo]
	atk_hit = prof.hit[combo]
	var rng = prof.range + 3.0 if not prof.has("projectile") else prof.range
	_face(_find_target(rng))
	model.attack(atk_style, atk_dur)
	attacking = true
	atk_t = 0.0
	atk_hit_done = false
	combat_t = 0.0
	if not prof.has("projectile"):
		Sfx.play(prof.sfx, 0.7, randf_range(0.9, 1.1))
		knock = Vector3(-sin(facing), 0, -cos(facing)) * 2.5
	elif prof.sfx == "magic":
		Sfx.play("magic", 0.5, randf_range(1.1, 1.3))

func _update_attack(delta: float) -> void:
	atk_t += delta
	if not atk_hit_done and atk_t >= atk_dur * atk_hit:
		atk_hit_done = true
		_do_hit()
	if atk_t >= atk_dur:
		attacking = false
		last_atk = now
		combo += 1
		if queued:
			queued = false
			_start_attack()

func _dmg_for(e, mult: float) -> Array:
	var d = Game.weapon_damage() * mult
	var crit = randf() < Game.crit_chance() or shadow_crit > 0.0
	if crit: d *= 1.8
	if e.data.get("undead", false) or e.data.get("corrupt", false):
		if Game.has_talent("chatiment"): d *= 1.3
	if e.data.get("undead", false) and Game.has_talent("sang_corbeau"): d *= 1.3
	if Game.has_talent("execution") and e.hp < e.max_hp * 0.25: d *= 1.5
	if Game.has_talent("rage_serment") and hp() < max_hp() * 0.3: d *= 1.4
	return [d * randf_range(0.92, 1.08), crit]

func _do_hit() -> void:
	var prof = _profile()
	var fdir = Vector3(-sin(facing), 0, -cos(facing))
	var mult = prof.mult[min(combo, prof.mult.size() - 1)]
	if prof.has("projectile"):
		if atk_style == "nova":
			_aoe(global_position, prof.nova, mult, Color(0.5, 0.7, 1.0), 2.0)
			FX.ring(Game.world, global_position, prof.nova, Color(0.4, 0.7, 1.0))
			Sfx.play("explosion", 0.5, 1.4)
			return
		var tgt = _find_target(prof.range, 70.0)
		var origin = global_position + Vector3(0, 1.35, 0) + fdir * 0.6
		var aim = (tgt.global_position + Vector3(0, 0.9, 0) - origin).normalized() if tgt else fdir
		_shoot(prof.projectile, origin, aim, prof.proj_speed, Game.weapon_damage() * mult)
		if prof.projectile == "arrow": Sfx.play("arrow", 0.8)
		return
	var hit_any = false
	var rng = prof.range
	for e in Game.world.enemies:
		if not is_instance_valid(e) or e.dead: continue
		var to = e.global_position - global_position
		to.y = 0
		var d = to.length() - e.radius
		if d > rng: continue
		if rad_to_deg(fdir.angle_to(to.normalized())) > prof.arc / 2.0 and d > 0.6: continue
		var r = _dmg_for(e, mult)
		var dmg = r[0]
		if prof.has("backstab"):
			var ef = Vector3(-sin(e.facing), 0, -cos(e.facing))
			if ef.dot(to.normalized()) > 0.3:
				dmg *= 3.0 if Game.has_talent("coup_bas") else prof.backstab
				r[1] = true
		_apply_hit(e, dmg, r[1], prof.get("knock", 1.0))
		hit_any = true
	if prof.has("shock") and atk_style == "heavy":
		FX.ring(Game.world, global_position + fdir * 1.6, prof.shock, Color(1.0, 0.8, 0.5))
		_aoe(global_position + fdir * 1.6, prof.shock, mult * 0.6, Color(1, 0.8, 0.5), 1.5, true)
		shake = max(shake, 0.35)
		Game.vibrate(40)
	if hit_any:
		Sfx.play("hit_metal" if randf() < 0.4 else "hit", 0.8, randf_range(0.9, 1.1))
		Game.vibrate(22)

func _apply_hit(e, dmg: float, crit: bool, knock_f: float) -> void:
	if shadow_crit > 0.0 and crit: shadow_crit = 0.0
	e.take_damage(dmg, global_position, crit, knock_f)
	if DB.weapon(Game.state.weapon).get("cursed", false):
		heal(dmg * 0.15, false)
	if Game.has_talent("brulure") and _profile().get("projectile", "") == "bolt": e.burn_t = 3.0
	if Game.has_talent("lames_poison"): e.poison_t = 4.0
	if crit:
		_hitstop(0.06)
		shake = max(shake, 0.2)

func _aoe(center: Vector3, radius: float, mult: float, col: Color, knock_f := 1.5, skip_front := false) -> int:
	var n = 0
	for e in Game.world.enemies:
		if not is_instance_valid(e) or e.dead: continue
		if e.global_position.distance_to(center) <= radius + e.radius:
			var r = _dmg_for(e, mult)
			_apply_hit(e, r[0], r[1], knock_f)
			FX.burst(Game.world, e.global_position + Vector3(0, 1, 0), col, 8, 3.0)
			n += 1
	return n

func _shoot(kind: String, origin: Vector3, dir: Vector3, spd: float, dmg: float, extra := {}) -> void:
	var p = PROJ.new()
	p.kind = kind
	p.from_player = true
	p.dmg = dmg
	p.vel = dir * spd
	p.pierce = kind == "arrow" and Game.has_talent("fleches_percantes")
	for k in extra: p.set(k, extra[k])
	Game.world.add_child(p)
	p.global_position = origin
	p.setup()

func _hitstop(dur: float) -> void:
	Engine.time_scale = 0.08
	get_tree().create_timer(dur, true, false, true).timeout.connect(func(): if not dead: Engine.time_scale = 1.0)

# ------------------------------------------------------------------ Compétences
func press_skill() -> void:
	if dead or locked or skill_cd > 0.0 or roll_t > 0.0 or skill_on != "": return
	var k = DB.klass(Game.state["class"])
	var sk = k.skill
	skill_cd = sk.cd * (0.75 if Game.has_talent("flux_arcanique") else 1.0)
	attacking = false
	queued = false
	combat_t = 0.0
	skill_on = sk.id
	skill_t = 0.0
	var tgt = _find_target(18.0)
	match sk.id:
		"tourbillon":
			model.attack("spin", 0.95)
			skill_ticks = [0.2, 0.45, 0.7, 0.9]
			Sfx.play("swing_heavy", 0.9)
		"boule_feu":
			_face(tgt)
			model.attack("cast", 0.55)
			skill_ticks = [0.28]
		"volee":
			_face(tgt)
			model.attack("bow", 0.55)
			skill_ticks = [0.4]
		"pas_ombre":
			_face(tgt)
			model.attack("stab_r", 0.35)
			skill_ticks = [0.0]
			iframes = 0.5
		"jugement":
			model.attack("summon", 0.8)
			skill_ticks = [0.45]

func _update_skill(delta: float) -> void:
	skill_t += delta
	var fdir = Vector3(-sin(facing), 0, -cos(facing))
	while skill_ticks.size() > 0 and skill_t >= skill_ticks[0]:
		skill_ticks.pop_front()
		match skill_on:
			"tourbillon":
				_aoe(global_position, 3.3, 0.9, Color(1.0, 0.8, 0.5), 2.0)
				FX.ring(Game.world, global_position, 3.3, Color(1.0, 0.85, 0.6), 0.3)
				Sfx.play("swing", 0.6, 1.2)
			"boule_feu":
				_shoot("fireball", global_position + Vector3(0, 1.4, 0) + fdir * 0.7, fdir, 16.0, Game.weapon_damage() * 2.4, {"explode": 3.6})
				Sfx.play("magic", 0.9, 0.7)
			"volee":
				for i in 5:
					var a = deg_to_rad(-22 + i * 11)
					_shoot("arrow", global_position + Vector3(0, 1.4, 0) + fdir * 0.5, fdir.rotated(Vector3.UP, a), 32.0, Game.weapon_damage() * 1.1)
				Sfx.play("arrow", 1.0, 0.9)
			"pas_ombre":
				var start = global_position
				knock = fdir * 26.0
				shadow_crit = 3.0
				FX.burst(Game.world, global_position + Vector3(0, 1, 0), Color(0.5, 0.3, 0.9), 24, 4.0)
				for e in Game.world.enemies:
					if is_instance_valid(e) and not e.dead:
						var rel = e.global_position - start
						var along = rel.dot(fdir)
						if along > -0.5 and along < 7.5 and (rel - fdir * along).length() < 1.8:
							var r = _dmg_for(e, 1.6)
							_apply_hit(e, r[0], true, 1.0)
				Sfx.play("swing", 1.0, 1.5)
			"jugement":
				heal(max_hp() * 0.3)
				FX.pillar(Game.world, global_position, Color(1.0, 0.85, 0.45), 1.0, 1.6)
				FX.ring(Game.world, global_position, 4.2, Color(1.0, 0.9, 0.5), 0.5)
				var n = _aoe(global_position, 4.2, 1.5, Color(1.0, 0.9, 0.5), 2.0)
				for e in Game.world.enemies:
					if is_instance_valid(e) and not e.dead and e.global_position.distance_to(global_position) < 4.4:
						e.stun_t = 2.0 if not e.is_boss else 0.6
				Sfx.play("heal", 1.0)
				shake = 0.3
	if skill_t >= (0.95 if skill_on == "tourbillon" else (0.8 if skill_on == "jugement" else 0.55)):
		skill_on = ""

# ------------------------------------------------------------------ Vie
func heal(amount: float, show := true) -> void:
	Game.state.hp = min(max_hp(), hp() + amount)
	Game.emit_signal("hp_changed")
	if show and amount >= 1.0:
		FX.damage_number(Game.world, global_position + Vector3(0, 2.1, 0), "+%d" % int(amount), Color(0.4, 1.0, 0.5))
		Sfx.play("heal", 0.6)

func take_damage(amount: float, from: Vector3, corrupt := false) -> void:
	if dead or iframes > 0.0 or (Game.story and Game.story.in_dialogue): return
	combat_t = 0.0
	if corrupt and Game.story: Game.story.on_player_hit_corrupt()
	if Game.has_talent("bouclier_sacre") and randf() < 0.25:
		FX.damage_number(Game.world, global_position + Vector3(0, 2.0, 0), "Bloqué", Color(0.9, 0.9, 1.0))
		Sfx.play("hit_metal", 0.8, 1.3)
		model.attack("bash", 0.3)
		return
	if Game.has_talent("bouclier_mana") and mana_t <= 0.0:
		mana_t = 10.0
		FX.damage_number(Game.world, global_position + Vector3(0, 2.0, 0), "Absorbé", Color(0.5, 0.7, 1.0))
		FX.ring(Game.world, global_position, 1.5, Color(0.5, 0.7, 1.0), 0.3)
		return
	if Game.has_talent("peau_fer"): amount *= 0.85
	if corrupt and Game.has_talent("sang_ombre"): amount *= 0.5
	amount = round(amount)
	Game.state.hp = max(0.0, hp() - amount)
	Game.emit_signal("hp_changed")
	FX.damage_number(Game.world, global_position + Vector3(0, 2.0, 0), "-%d" % int(amount), Color(1.0, 0.35, 0.3))
	model.flash(Color(1.0, 0.3, 0.3))
	Sfx.play("hurt", 0.8, randf_range(0.9, 1.1))
	Game.vibrate(45)
	shake = max(shake, 0.25)
	iframes = 0.35
	var away = global_position - from
	away.y = 0
	knock = away.normalized() * 4.0
	if not attacking and skill_on == "":
		model.attack("hit", 0.3)
	if hp() <= 0.0:
		_die()
	elif hp() < max_hp() * 0.3 and not _rage_checked:
		_rage_checked = true
		if Game.story: Game.story.on_low_hp()

func _die() -> void:
	dead = true
	attacking = false
	skill_on = ""
	model.die()
	Sfx.play("death")
	Game.vibrate(200)
	Engine.time_scale = 0.35
	get_tree().create_timer(0.8, true, false, true).timeout.connect(func():
		Engine.time_scale = 1.0
		if Game.story: Game.story.on_player_death())

func revive_at(pos: Vector3) -> void:
	dead = false
	model.revive()
	global_position = pos
	velocity = Vector3.ZERO
	Game.state.hp = max_hp()
	Game.emit_signal("hp_changed")
	iframes = 2.0

# ------------------------------------------------------------------ Boucle
func _physics_process(delta: float) -> void:
	now += delta
	for v in ["roll_cd", "skill_cd", "potion_cd", "iframes", "shadow_crit", "mana_t"]:
		set(v, max(0.0, get(v) - delta))
	combat_t += delta
	var dir = Vector3.ZERO if (dead or locked) else _move_dir()
	var spd = float(DB.klass(Game.state["class"]).speed) * (1.15 if Game.has_talent("pas_leger") else 1.0)
	var hv = Vector3.ZERO
	if roll_t > 0.0:
		roll_t -= delta
		hv = roll_dir * 9.5 * (0.5 + roll_t / 0.42 * 0.7)
	elif attacking:
		_update_attack(delta)
		hv = dir * spd * 0.25
	elif skill_on != "":
		_update_skill(delta)
		hv = dir * spd * (0.55 if skill_on == "tourbillon" else 0.1)
	else:
		hv = dir * spd
		if dir.length() > 0.05:
			var target_yaw = atan2(-dir.x, -dir.z)
			facing = lerp_angle(facing, target_yaw, 1.0 - exp(-delta * 14.0))
	if skill_on != "" and not attacking and skill_on != "tourbillon":
		pass
	hv += knock
	knock = knock.lerp(Vector3.ZERO, 1.0 - exp(-delta * 9.0))
	velocity.x = hv.x
	velocity.z = hv.z
	if is_on_floor():
		velocity.y = -1.0
	else:
		velocity.y -= 22.0 * delta
	move_and_slide()
	# sécurité : ne jamais tomber sous le terrain
	var gy = Game.world.ground(global_position.x, global_position.z) if Game.world else 0.0
	if global_position.y < gy - 1.5:
		global_position.y = gy + 0.5
		velocity.y = 0
	if global_position.y < -6.0:
		global_position = last_safe
	if is_on_floor() and global_position.y > -0.3:
		last_safe = global_position
	# modèle
	model.rotation.y = facing
	var hs = Vector2(velocity.x, velocity.z).length()
	model.speed = 0.0 if (attacking or skill_on != "" or roll_t > 0.0) else hs
	model.update(delta)
	if hs > 1.0 and is_on_floor() and roll_t <= 0.0:
		step_t += delta * hs
		if step_t > 1.6:
			step_t = 0.0
			Sfx.play("step", 0.22, randf_range(0.8, 1.2))
	_regen(delta)

func _regen(delta: float) -> void:
	if dead: return
	var r = 0.0
	if Game.state.trinket == "larme_lune": r += 0.01
	if Game.has_talent("aura_foi"): r += 0.01
	if Game.has_talent("second_souffle") and hp() < max_hp() * 0.3: r += 0.02
	if Game.has_talent("sang_ombre") and Game.world and Game.world.time_preset == "nuit": r += 0.005
	if r > 0.0 and hp() < max_hp():
		Game.state.hp = min(max_hp(), hp() + max_hp() * r * delta)
		Game.emit_signal("hp_changed")
	if DB.weapon(Game.state.weapon).get("cursed", false) and combat_t > 6.0 and hp() > max_hp() * 0.35:
		Game.state.hp = hp() - max_hp() * 0.004 * delta
		Game.emit_signal("hp_changed")

func _process(delta: float) -> void:
	if cam_rig == null: return
	var target = global_position + Vector3(0, 1.55, 0)
	cam_rig.global_position = cam_rig.global_position.lerp(target, 1.0 - exp(-delta * 12.0))
	cam_rig.rotation = Vector3(cam_pitch, cam_yaw, 0)
	shake = max(0.0, shake - delta * 1.4)
	var sh = Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * shake * 0.25
	cam_blend = move_toward(cam_blend, 1.0 if cam_override_on else 0.0, delta * 1.6)
	var normal_xf = spring.global_transform * Transform3D(Basis(), Vector3(0, 0, spring.get_hit_length()))
	if cam_blend > 0.0:
		var f = cam_blend * cam_blend * (3.0 - 2.0 * cam_blend)
		camera.top_level = true
		camera.global_transform = normal_xf.interpolate_with(cam_override, f)
	else:
		camera.top_level = false
		camera.transform = Transform3D(Basis(), Vector3(0, 0, spring.get_hit_length()))
	camera.h_offset = sh.x
	camera.v_offset = sh.y

## Cadrage cinématique (dialogue) : la caméra se place derrière l’épaule du héros, face au PNJ
func frame_dialogue(npc_pos: Vector3) -> void:
	var me = global_position + Vector3(0, 1.6, 0)
	var other = npc_pos + Vector3(0, 1.5, 0)
	var dir = (other - me)
	dir.y = 0
	if dir.length() < 0.1: dir = Vector3(0, 0, -1)
	dir = dir.normalized()
	var side = Vector3(dir.z, 0, -dir.x)
	var cam_pos = me - dir * 2.2 + side * 0.9 + Vector3(0, 0.35, 0)
	cam_override = Transform3D(Basis.looking_at((other + me * 0.3) / 1.3 - cam_pos, Vector3.UP), cam_pos)
	cam_override_on = true
	facing = atan2(-dir.x, -dir.z)

func end_frame() -> void:
	cam_override_on = false
