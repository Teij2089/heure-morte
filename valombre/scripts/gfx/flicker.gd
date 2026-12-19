## Lumière vacillante (feux, braseros, torches)
extends OmniLight3D

var _base := -1.0
var _t := 0.0

func _process(delta: float) -> void:
	if _base < 0.0: _base = light_energy
	_t += delta
	light_energy = _base * (0.85 + 0.1 * sin(_t * 13.0) + 0.07 * sin(_t * 7.3 + 1.0) + 0.05 * sin(_t * 23.0))
