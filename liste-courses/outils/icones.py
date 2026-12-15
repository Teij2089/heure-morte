# Génère les icônes de l'application (python3 outils/icones.py)
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'courses', 'icons')
os.makedirs(OUT, exist_ok=True)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    green = (22, 163, 74, 255)
    if rounded and not maskable:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=green)
    else:
        d.rectangle([0, 0, S, S], fill=green)
    k = 0.78 if maskable else 1.0          # zone de sécurité pour l'icône « maskable »
    c = S / 2
    P = lambda x, y: (c + (x - 512) * k, c + (y - 512) * k)
    W = int(52 * k)
    white = (255, 255, 255, 255)
    # poignée + panier
    d.line([P(200, 300), P(290, 300), P(370, 640), P(760, 640)], fill=white, width=W, joint='curve')
    d.polygon([P(320, 380), P(820, 380), P(760, 580), P(365, 580)], fill=white)
    # roues
    for x in (420, 710):
        x0, y0 = P(x - 48, 712); x1, y1 = P(x + 48, 808)
        d.ellipse([x0, y0, x1, y1], fill=white)
    # coche verte dans le panier
    d.line([P(470, 475), P(540, 535), P(670, 420)], fill=green, width=int(44 * k), joint='curve')
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
