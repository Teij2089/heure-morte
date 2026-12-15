# Génère les icônes de l'application (python3 notre-frigo/outils/icones.py, nécessite Pillow).
# Dessin : un réfrigérateur blanc à deux portes sur fond bleu glacier, avec un flocon.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'frigo', 'icons')
os.makedirs(OUT, exist_ok=True)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (14, 116, 144, 255)
    if rounded and not maskable:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=bg)
    else:
        d.rectangle([0, 0, S, S], fill=bg)
    k = 0.74 if maskable else 1.0          # zone de sécurité pour l'icône « maskable »
    c = S / 2
    P = lambda x, y: (c + (x - 512) * k, c + (y - 512) * k)
    R = lambda x0, y0, x1, y1: [P(x0, y0), P(x1, y1)]
    white = (250, 253, 255, 255)
    shade = (203, 228, 236, 255)
    handle = (14, 116, 144, 255)
    # corps du frigo
    d.rounded_rectangle(R(300, 150, 724, 880), radius=int(70 * k), fill=white)
    # séparation congélateur / frigo
    d.rectangle(R(300, 392, 724, 412), fill=shade)
    # poignées
    d.rounded_rectangle(R(350, 230, 380, 340), radius=int(15 * k), fill=handle)
    d.rounded_rectangle(R(350, 470, 380, 640), radius=int(15 * k), fill=handle)
    # pieds
    d.rectangle(R(340, 880, 390, 910), fill=shade)
    d.rectangle(R(634, 880, 684, 910), fill=shade)
    # flocon sur le congélateur
    fx, fy, r = 590, 272, 70
    w = int(16 * k)
    for dx, dy in [(0, 1), (0.87, 0.5), (0.87, -0.5)]:
        d.line([P(fx - dx * r, fy - dy * r), P(fx + dx * r, fy + dy * r)], fill=(56, 189, 216, 255), width=w)
    # carotte et bouteille dans le frigo
    d.polygon([P(560, 520), P(640, 520), P(600, 760)], fill=(245, 140, 40, 255))
    d.polygon([P(585, 520), P(570, 470), P(600, 500), P(630, 470), P(615, 520)], fill=(60, 170, 80, 255))
    d.rounded_rectangle(R(450, 540, 520, 790), radius=int(20 * k), fill=(56, 189, 216, 255))
    d.rectangle(R(470, 500, 500, 545), fill=(56, 189, 216, 255))
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
