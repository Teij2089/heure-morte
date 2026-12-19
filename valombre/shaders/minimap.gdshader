shader_type canvas_item;
// Carte : terrain + brouillard de découverte. center/span en UV de la carte (0..1).
uniform sampler2D map_t : filter_nearest;
uniform sampler2D fog_t : filter_linear;
uniform vec2 center = vec2(0.5);
uniform float span = 0.3;
uniform bool round_mask = true;

void fragment() {
	vec2 uv = center + (UV - 0.5) * span;
	vec3 base = vec3(0.04, 0.045, 0.07);
	vec3 c = base;
	if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
		vec3 m = texture(map_t, uv).rgb;
		float f = smoothstep(0.15, 0.85, texture(fog_t, uv).r);
		// léger relief "parchemin moderne" : contraste et teinte froide
		m = pow(m, vec3(0.9)) * 1.1;
		c = mix(base, m, f);
	}
	float a = 0.94;
	if (round_mask) {
		float d = length(UV - 0.5);
		a *= 1.0 - smoothstep(0.47, 0.5, d);
		c = mix(c, vec3(0.96, 0.74, 0.36), smoothstep(0.455, 0.47, d) * (1.0 - smoothstep(0.48, 0.5, d)));
	}
	COLOR = vec4(c, a);
}
