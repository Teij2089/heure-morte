## Matériaux partagés (cache). Toutes les couleurs sont en sRGB.
extends RefCounted

static var _cache := {}

static func vc(kind: String) -> Material:
	var key = "vc_" + kind
	if _cache.has(key): return _cache[key]
	var m: Material
	match kind:
		"leaf":
			var sm = ShaderMaterial.new()
			sm.shader = load("res://shaders/foliage.gdshader")
			sm.set_shader_parameter("strength", 0.1)
			m = sm
		"grass":
			var sm2 = ShaderMaterial.new()
			sm2.shader = load("res://shaders/grass.gdshader")
			m = sm2
		_:
			var s = StandardMaterial3D.new()
			s.vertex_color_use_as_albedo = true
			s.vertex_color_is_srgb = true
			s.roughness = 0.9
			match kind:
				"skin": s.roughness = 0.6
				"metal":
					s.metallic = 0.75; s.roughness = 0.32
				"gold":
					s.metallic = 0.9; s.roughness = 0.25
				"terrain": s.roughness = 1.0
				"stone": s.roughness = 0.95
				"cloth": s.roughness = 0.92
			m = s
	_cache[key] = m
	return m

static func glow(c: Color, energy := 3.0) -> StandardMaterial3D:
	var key = "glow_%s_%s" % [c.to_html(), energy]
	if _cache.has(key): return _cache[key]
	var s = StandardMaterial3D.new()
	s.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	s.albedo_color = c
	s.emission_enabled = true
	s.emission = c
	s.emission_energy_multiplier = energy
	_cache[key] = s
	return s

static func solid(c: Color, rough := 0.85, metal := 0.0) -> StandardMaterial3D:
	var key = "solid_%s_%s_%s" % [c.to_html(), rough, metal]
	if _cache.has(key): return _cache[key]
	var s = StandardMaterial3D.new()
	s.albedo_color = c; s.roughness = rough; s.metallic = metal
	_cache[key] = s
	return s

static func ghost(c: Color, alpha := 0.5) -> StandardMaterial3D:
	var key = "ghost_%s_%s" % [c.to_html(), alpha]
	if _cache.has(key): return _cache[key]
	var s = StandardMaterial3D.new()
	s.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	s.albedo_color = Color(c.r, c.g, c.b, alpha)
	s.cull_mode = BaseMaterial3D.CULL_DISABLED
	s.no_depth_test = false
	_cache[key] = s
	return s

static func additive(c: Color) -> StandardMaterial3D:
	var key = "add_%s" % c.to_html()
	if _cache.has(key): return _cache[key]
	var s = StandardMaterial3D.new()
	s.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	s.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	s.albedo_color = c
	s.cull_mode = BaseMaterial3D.CULL_DISABLED
	s.vertex_color_use_as_albedo = true
	_cache[key] = s
	return s

## Surbrillance blanche quand un personnage est touché
static func flash() -> StandardMaterial3D:
	if _cache.has("flash"): return _cache["flash"]
	var s = StandardMaterial3D.new()
	s.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	s.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	s.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	s.albedo_color = Color(1, 1, 1, 0.7)
	_cache["flash"] = s
	return s
