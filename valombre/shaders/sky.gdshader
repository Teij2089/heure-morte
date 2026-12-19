// Ciel stylisé : dégradé, soleil/lune, nuages statiques, étoiles la nuit
shader_type sky;
render_mode use_quarter_res_pass;
uniform vec3 top_color : source_color = vec3(0.25, 0.45, 0.75);
uniform vec3 horizon_color : source_color = vec3(0.95, 0.7, 0.5);
uniform vec3 ground_color : source_color = vec3(0.2, 0.18, 0.2);
uniform vec3 sun_color : source_color = vec3(1.0, 0.85, 0.6);
uniform float sun_size = 0.02;
uniform float stars = 0.0;
uniform float clouds = 0.6;
uniform vec3 cloud_color : source_color = vec3(1.0, 0.9, 0.85);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
	vec2 i = floor(p); vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
	float v = 0.0; float a = 0.5;
	for (int i = 0; i < 4; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
	return v;
}
void sky() {
	vec3 d = EYEDIR;
	float y = d.y;
	vec3 c = mix(horizon_color, top_color, smoothstep(-0.02, 0.55, y));
	c = mix(c, ground_color, smoothstep(0.0, -0.25, y));
	// halo autour du soleil / de la lune
	float sd = dot(d, LIGHT0_DIRECTION);
	c += sun_color * pow(max(sd, 0.0), 12.0) * 0.35;
	c += sun_color * smoothstep(1.0 - sun_size * 0.06, 1.0 - sun_size * 0.04, sd) * 6.0;
	if (y > 0.0) {
		vec2 cp = d.xz / (y + 0.15) * 1.6;
		float cl = smoothstep(0.5, 0.85, fbm(cp + vec2(3.0, 7.0))) * clouds;
		vec3 ccol = mix(cloud_color, sun_color, pow(max(sd, 0.0), 4.0) * 0.6);
		c = mix(c, ccol, cl * smoothstep(0.0, 0.2, y));
		if (stars > 0.0 && !AT_CUBEMAP_PASS) {
			vec2 sp = d.xz / (y + 0.4) * 140.0;
			float s = step(0.996, hash(floor(sp))) * (0.6 + 0.4 * hash(floor(sp) + 3.0));
			c += vec3(s) * stars * (1.0 - cl) * smoothstep(0.05, 0.3, y);
		}
	}
	COLOR = c;
}
