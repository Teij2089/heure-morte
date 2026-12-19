shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_disabled;
uniform float strength = 0.18;
varying vec3 col;
varying float w;
void vertex() {
	vec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	w = COLOR.a;
	float t = TIME * 2.0;
	float s = sin(t + wp.x * 0.5 + wp.z * 0.3) * 0.7 + sin(t * 2.7 + wp.x * 1.3) * 0.3;
	VERTEX.x += s * strength * w * w;
	VERTEX.z += cos(t * 0.9 + wp.z * 0.45) * strength * 0.6 * w * w;
	col = COLOR.rgb;
	NORMAL = vec3(0.0, 1.0, 0.0);
}
void fragment() {
	vec3 c = pow(col, vec3(2.2));
	ALBEDO = c * mix(0.72, 1.1, w);
	ROUGHNESS = 0.9;
}
