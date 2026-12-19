## Thème visuel de l’interface (polices, panneaux arrondis, boutons) + petites aides.
extends RefCounted

const GOLD = Color(0.96, 0.74, 0.36)
const TEXT = Color(0.95, 0.93, 0.88)
const DIM = Color(0.68, 0.68, 0.72)
const PANEL = Color(0.055, 0.06, 0.09, 0.88)
const RED = Color(0.92, 0.28, 0.25)
const GREEN = Color(0.4, 0.9, 0.5)
const PURPLE = Color(0.7, 0.4, 1.0)

static var _theme: Theme = null
static var font: Font
static var font_bold: Font
static var font_title: Font

static func get_theme() -> Theme:
	if _theme: return _theme
	font = load("res://assets/fonts/nunito.ttf")
	font_bold = load("res://assets/fonts/nunito_black.ttf")
	font_title = load("res://assets/fonts/cinzel.ttf")
	var t = Theme.new()
	t.default_font = font
	t.default_font_size = 22
	t.set_color("font_color", "Label", TEXT)
	t.set_color("default_color", "RichTextLabel", TEXT)
	t.set_font("normal_font", "RichTextLabel", font)
	t.set_font("bold_font", "RichTextLabel", font_bold)
	t.set_font_size("normal_font_size", "RichTextLabel", 22)
	t.set_font_size("bold_font_size", "RichTextLabel", 22)
	t.set_stylebox("panel", "PanelContainer", panel_box())
	t.set_stylebox("panel", "Panel", panel_box())
	for st in ["normal", "hover", "pressed", "disabled", "focus"]:
		t.set_stylebox(st, "Button", btn_box(st))
	t.set_color("font_color", "Button", TEXT)
	t.set_color("font_hover_color", "Button", Color(1, 1, 1))
	t.set_color("font_pressed_color", "Button", Color(0.1, 0.08, 0.05))
	t.set_color("font_disabled_color", "Button", Color(0.5, 0.5, 0.52))
	t.set_color("font_focus_color", "Button", TEXT)
	t.set_font("font", "Button", font_bold)
	t.set_font_size("font_size", "Button", 22)
	var grab = StyleBoxFlat.new()
	grab.bg_color = GOLD
	grab.set_corner_radius_all(10)
	var sl = StyleBoxFlat.new()
	sl.bg_color = Color(1, 1, 1, 0.15)
	sl.set_corner_radius_all(6)
	sl.content_margin_top = 6
	sl.content_margin_bottom = 6
	t.set_stylebox("slider", "HSlider", sl)
	t.set_stylebox("grabber_area", "HSlider", grab)
	t.set_stylebox("grabber_area_highlight", "HSlider", grab)
	var gi = _circle_tex(28, GOLD)
	t.set_icon("grabber", "HSlider", gi)
	t.set_icon("grabber_highlight", "HSlider", gi)
	var sb = StyleBoxFlat.new()
	sb.bg_color = Color(1, 1, 1, 0.12)
	sb.set_corner_radius_all(4)
	t.set_stylebox("scroll", "VScrollBar", sb)
	var sg = StyleBoxFlat.new()
	sg.bg_color = Color(GOLD.r, GOLD.g, GOLD.b, 0.6)
	sg.set_corner_radius_all(4)
	sg.content_margin_left = 6
	sg.content_margin_right = 6
	t.set_stylebox("grabber", "VScrollBar", sg)
	t.set_stylebox("grabber_highlight", "VScrollBar", sg)
	t.set_stylebox("grabber_pressed", "VScrollBar", sg)
	_theme = t
	return t

static func _circle_tex(s: int, c: Color) -> ImageTexture:
	var img = Image.create(s, s, false, Image.FORMAT_RGBA8)
	for y in s:
		for x in s:
			var d = Vector2(x - s / 2.0 + 0.5, y - s / 2.0 + 0.5).length()
			img.set_pixel(x, y, Color(c.r, c.g, c.b, clamp(s / 2.0 - d, 0.0, 1.0)))
	return ImageTexture.create_from_image(img)

static func panel_box(bg := PANEL, radius := 18, border := 1.5) -> StyleBoxFlat:
	var s = StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.border_color = Color(GOLD.r, GOLD.g, GOLD.b, 0.35)
	s.set_border_width_all(int(border))
	s.content_margin_left = 22
	s.content_margin_right = 22
	s.content_margin_top = 16
	s.content_margin_bottom = 16
	s.shadow_color = Color(0, 0, 0, 0.35)
	s.shadow_size = 10
	s.anti_aliasing = true
	return s

static func btn_box(st: String) -> StyleBoxFlat:
	var s = StyleBoxFlat.new()
	s.set_corner_radius_all(14)
	s.content_margin_left = 20
	s.content_margin_right = 20
	s.content_margin_top = 12
	s.content_margin_bottom = 12
	s.set_border_width_all(2)
	s.anti_aliasing = true
	match st:
		"normal":
			s.bg_color = Color(0.12, 0.13, 0.18, 0.94)
			s.border_color = Color(GOLD.r, GOLD.g, GOLD.b, 0.45)
		"hover", "focus":
			s.bg_color = Color(0.18, 0.19, 0.26, 0.96)
			s.border_color = GOLD
		"pressed":
			s.bg_color = GOLD
			s.border_color = GOLD.lightened(0.3)
		"disabled":
			s.bg_color = Color(0.1, 0.1, 0.12, 0.7)
			s.border_color = Color(1, 1, 1, 0.1)
	return s

static func label(text: String, size := 22, col := TEXT, f: Font = null) -> Label:
	var l = Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	if f: l.add_theme_font_override("font", f)
	return l

static func title(text: String, size := 40) -> Label:
	get_theme()
	var l = label(text, size, GOLD, font_title)
	l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.6))
	l.add_theme_constant_override("shadow_offset_y", 3)
	return l

static func button(text: String, cb: Callable, min_w := 260.0) -> Button:
	var b = Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(min_w, 58)
	b.pressed.connect(func():
		Sfx.play("ui", 0.6)
		cb.call())
	return b

static func gold_button(text: String, cb: Callable, min_w := 300.0) -> Button:
	var b = button(text, cb, min_w)
	var n = btn_box("normal")
	n.bg_color = Color(0.75, 0.52, 0.2)
	n.border_color = GOLD.lightened(0.3)
	var h = n.duplicate()
	h.bg_color = Color(0.85, 0.62, 0.28)
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("focus", h)
	b.add_theme_color_override("font_color", Color(0.12, 0.08, 0.03))
	b.add_theme_color_override("font_hover_color", Color(0.1, 0.06, 0.02))
	b.add_theme_color_override("font_focus_color", Color(0.1, 0.06, 0.02))
	b.add_theme_font_size_override("font_size", 26)
	return b

static func full_rect(c: Control) -> Control:
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.offset_left = 0; c.offset_top = 0; c.offset_right = 0; c.offset_bottom = 0
	return c

static func fmt_time(sec: float) -> String:
	var m = int(sec / 60.0)
	if m >= 60: return "%d h %02d" % [m / 60, m % 60]
	return "%d min" % m
