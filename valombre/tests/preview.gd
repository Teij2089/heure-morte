extends Node3D
const T = preload("res://scripts/world/terrain.gd")
const H = preload("res://scripts/gfx/humanoid.gd")
var f = 0
var cam
func _ready():
	T.init(); T.build_mesh(self)
	var env = WorldEnvironment.new(); var e = Environment.new()
	var sky = Sky.new(); var sm = ShaderMaterial.new(); sm.shader = load("res://shaders/sky.gdshader"); sky.sky_material = sm
	e.background_mode = Environment.BG_SKY; e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; e.ambient_light_energy = 0.7
	e.tonemap_mode = Environment.TONE_MAPPER_ACES; e.fog_enabled = true; e.fog_density = 0.006; e.fog_light_color = Color(0.85,0.75,0.7)
	e.glow_enabled = true
	env.environment = e; add_child(env)
	var l = DirectionalLight3D.new(); l.shadow_enabled = true; l.rotation_degrees = Vector3(-30, -140, 0); l.light_color = Color(1,0.85,0.65); l.light_energy=1.3; add_child(l)
	var i = 0
	for hid in DB.HEROES.ORDER:
		for cid in ["guerrier","mage","archer","voleur","paladin"]:
			var lk = DB.hero(hid).look.duplicate()
			var k = DB.klass(cid)
			lk.outfit = k.outfit; lk.armor = k.armor
			for kk in ["cape","hood","mask","quiver","tabard"]: lk[kk] = k.get(kk,false)
			var h = H.new(); add_child(h); h.setup(lk)
			var wid = k.start_weapon
			h.set_weapon(wid, DB.weapon_type(wid, cid), k.get("shield", false), k.outfit.primary)
			var x = (DB.CLASSES.ORDER.find(cid) - 2) * 1.3
			var z = 36 - DB.HEROES.ORDER.find(hid) * 1.6
			h.position = Vector3(x, T.ground(x, z), z)
			h.rotation.y = 0.0
			h.set_meta("i", i); i += 1
	cam = Camera3D.new(); add_child(cam); cam.position = Vector3(0, 2.4, 41); cam.look_at(Vector3(0, 1.2, 33))
func _process(d):
	f += 1
	for c in get_children():
		if c.has_method("update"):
			if c.get_meta("i") % 5 == 0: c.speed = 4.0
			if f == 20 and c.get_meta("i") % 5 == 1: c.attack(["slash1","overhead","bow","cast","heavy"][c.get_meta("i")/5 % 5], 1.0)
			c.update(d)
	if f == 30:
		get_viewport().get_texture().get_image().save_png("/tmp/claude-0/s/823588277536/scratchpad/p1.png")
		cam.position = Vector3(30, 40, 90); cam.look_at(Vector3(0, 0, 0))
	if f == 36:
		get_viewport().get_texture().get_image().save_png("/tmp/claude-0/s/823588277536/scratchpad/p2.png"); get_tree().quit()
