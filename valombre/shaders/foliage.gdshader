// Feuillage / herbe : couleur de sommet (sRGB), balancement au vent pondéré par COLOR.a
shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform float strength = 0.12;
uniform float darken_base = 0.0;
varying vec3 col;
varying float w;
void vertex() {
	vec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	w = COLOR.a;
	float t = TIME * 1.6;
	float s = sin(t + wp.x * 0.35 + wp.z * 0.22) + 0.4 * sin(t * 2.3 + wp.z * 0.9);
	VERTEX.x += s * strength * w;
	VERTEX.z += cos(t * 0.8 + wp.z * 0.3 + wp.x * 0.1) * strength * 0.6 * w;
	col = COLOR.rgb;
}
void fragment() {
	// fondu tramé quand le feuillage passe devant la caméra
	float d = length(VERTEX);
	if (d < 4.5) {
		float th = fract(dot(FRAGCOORD.xy, vec2(0.5, 0.25)) + 0.25 * mod(FRAGCOORD.y, 2.0));
		if (th > smoothstep(1.8, 4.5, d)) discard;
	}
	vec3 c = pow(col, vec3(2.2));
	c *= mix(1.0 - darken_base, 1.0, w);
	ALBEDO = c;
	ROUGHNESS = 0.85;
	SPECULAR = 0.25;
}
