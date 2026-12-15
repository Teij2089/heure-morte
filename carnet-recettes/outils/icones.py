# Génère les icônes de l'application (python3 carnet-recettes/outils/icones.py, nécessite Pillow).
# Dessin : un carnet de recettes ouvert avec une cuillère en bois.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'recettes', 'icons')
os.makedirs(OUT, exist_ok=True)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (180, 83, 9, 255)
    if rounded and not maskable:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=bg)
    else:
        d.rectangle([0, 0, S, S], fill=bg)
    k = 0.76 if maskable else 1.0          # zone de sécurité pour l'icône « maskable »
    c = S / 2
    P = lambda x, y: (c + (x - 512) * k, c + (y - 512) * k)
    cream = (255, 247, 235, 255)
    line = (225, 196, 160, 255)
    red = (220, 60, 50, 255)
    # pages du carnet ouvert
    d.polygon([P(150, 300), P(505, 350), P(505, 800), P(150, 750)], fill=cream)
    d.polygon([P(519, 350), P(874, 300), P(874, 750), P(519, 800)], fill=cream)
    # lignes d'écriture
    for i in range(5):
        y = 440 + i * 62
        d.line([P(210, y - 25 + i * 0), P(450, y + 8)], fill=line, width=int(18 * k))
        d.line([P(574, y + 8), P(814, y - 25)], fill=line, width=int(18 * k))
    # cœur sur la page de gauche
    hx, hy = 330, 380
    d.ellipse([P(hx - 50, hy - 30), P(hx + 2, hy + 22)], fill=red)
    d.ellipse([P(hx - 2, hy - 30), P(hx + 50, hy + 22)], fill=red)
    d.polygon([P(hx - 48, hy + 4), P(hx + 48, hy + 4), P(hx, hy + 62)], fill=red)
    # cuillère en bois en diagonale
    wood = (122, 66, 20, 255)
    d.line([P(640, 900), P(860, 500)], fill=wood, width=int(46 * k))
    x0, y0 = P(820, 300); x1, y1 = P(940, 520)
    d.ellipse([x0, y0, x1, y1], fill=wood)
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
