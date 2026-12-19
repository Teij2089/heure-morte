## Musique (fondu enchaîné), ambiances et bruitages.
extends Node

var _cache := {}
var music_a: AudioStreamPlayer
var music_b: AudioStreamPlayer
var amb: AudioStreamPlayer
var current_music := ""
var current_amb := ""
var pool: Array = []
var _pi := 0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	music_a = _mk(); music_b = _mk(); amb = _mk()
	for i in 10:
		pool.append(_mk())

func _mk() -> AudioStreamPlayer:
	var p = AudioStreamPlayer.new()
	add_child(p)
	return p

func _stream(id: String, loop := false) -> AudioStream:
	var key = id + ("_l" if loop else "")
	if _cache.has(key): return _cache[key]
	var path = "res://assets/audio/%s.wav" % id
	if not ResourceLoader.exists(path): return null
	var s = load(path)
	if loop and s is AudioStreamWAV:
		s = s.duplicate()
		s.loop_mode = AudioStreamWAV.LOOP_FORWARD
		s.loop_begin = 0
		s.loop_end = s.data.size() / 2
	_cache[key] = s
	return s

func _lin(v: float) -> float:
	return linear_to_db(clamp(v, 0.0001, 1.0))

func play(id: String, vol := 1.0, pitch := 1.0) -> void:
	var s = _stream(id)
	if s == null: return
	var p: AudioStreamPlayer = pool[_pi]
	_pi = (_pi + 1) % pool.size()
	p.stream = s
	p.volume_db = _lin(vol * float(Game.settings.sfx))
	p.pitch_scale = pitch
	p.play()

func play_at(id: String, pos: Vector3, vol := 1.0, pitch := 1.0) -> void:
	# atténuation simple selon la distance à la caméra
	var cam = get_viewport().get_camera_3d()
	var att = 1.0
	if cam:
		att = clamp(1.0 - cam.global_position.distance_to(pos) / 40.0, 0.0, 1.0)
	if att > 0.02:
		play(id, vol * att, pitch)

func music(id: String, fade := 1.5) -> void:
	if id == current_music: return
	current_music = id
	var old = music_a if music_a.playing else music_b
	var nw = music_b if old == music_a else music_a
	if old.playing:
		var tw = create_tween()
		tw.tween_property(old, "volume_db", -60.0, fade)
		tw.tween_callback(old.stop)
	if id == "": return
	nw.stream = _stream(id, true)
	nw.volume_db = -60.0
	nw.play()
	var tw2 = create_tween()
	tw2.tween_property(nw, "volume_db", _lin(float(Game.settings.music) * 0.8), fade)

func ambience(id: String) -> void:
	if id == current_amb: return
	current_amb = id
	if id == "":
		amb.stop(); return
	amb.stream = _stream(id, true)
	amb.volume_db = _lin(float(Game.settings.sfx) * 0.45)
	amb.play()

func refresh_volumes() -> void:
	for p in [music_a, music_b]:
		if p.playing: p.volume_db = _lin(float(Game.settings.music) * 0.8)
	amb.volume_db = _lin(float(Game.settings.sfx) * 0.45)
