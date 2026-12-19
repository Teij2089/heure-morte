// Eau : vagues, fresnel, reflet du ciel (radiance), écume douce
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;
uniform vec4 deep : source_color = vec4(0.04, 0.16, 0.24, 1.0);
uniform vec4 shallow : source_color = vec4(0.18, 0.45, 0.5, 1.0);
uniform float flow = 0.0;
varying vec3 wp;
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	VERTEX.y += sin(TIME * 1.1 + wp.x * 0.35 + wp.z * 0.2) * 0.04 + cos(TIME * 0.8 + wp.z * 0.45) * 0.04;
}
void fragment() {
	vec2 uv = wp.xz * 0.22 + vec2(TIME * flow, 0.0);
	float t = TIME;
	float nx = sin(uv.x * 3.1 + t * 1.3) * 0.5 + sin(uv.y * 4.7 - t * 1.7 + uv.x * 2.0) * 0.35 + sin((uv.x + uv.y) * 9.0 + t * 2.4) * 0.15;
	float nz = cos(uv.y * 3.3 - t * 1.1) * 0.5 + cos(uv.x * 5.3 + t * 1.9 - uv.y) * 0.35 + cos((uv.x - uv.y) * 8.0 - t * 2.1) * 0.15;
	vec3 n = normalize(vec3(nx * 0.18, 1.0, nz * 0.18));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0);
	ALBEDO = mix(deep.rgb, shallow.rgb, 0.35 + 0.25 * nx);
	ROUGHNESS = 0.04;
	METALLIC = 0.1;
	SPECULAR = 0.9;
	ALPHA = clamp(0.78 + fres * 0.22, 0.0, 1.0);
}
