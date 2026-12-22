# Génère les icônes (python3 notre-maison/outils/icones.py, nécessite Pillow).
# Dessin : une maison blanche, avec une coche dedans, sur fond vert canard.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'maison', 'icons')
os.makedirs(OUT, exist_ok=True)
GREEN, WHITE = (15, 118, 110, 255), (250, 253, 252, 255)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded and not maskable:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=GREEN)
    else:
        d.rectangle([0, 0, S, S], fill=GREEN)
    k = 0.78 if maskable else 1.0          # zone de sécurité de l'icône « maskable »
    P = lambda x, y: (512 + (x - 512) * k, 512 + (y - 512) * k)
    def stroke(points, width, color):
        pts = [P(*p) for p in points]
        w = width * k
        d.line(pts, fill=color, width=int(w), joint='curve')
        for x, y in pts:
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=color)
    # murs et toit
    d.rounded_rectangle([P(270, 440), P(754, 820)], radius=int(56 * k), fill=WHITE)
    d.polygon([P(512, 230), P(800, 490), P(224, 490)], fill=WHITE)
    stroke([(214, 490), (512, 226), (810, 490)], 76, WHITE)
    # coche
    stroke([(400, 610), (486, 696), (640, 520)], 68, GREEN)
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
