# Génère les icônes de l'application (python3 vinted/outils/icones.py, nécessite Pillow).
# Dessin : un tee-shirt avec une étiquette de prix.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs', 'vinted', 'icons')
os.makedirs(OUT, exist_ok=True)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    bg = (15, 118, 110, 255)
    if rounded and not maskable:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=220, fill=bg)
    else:
        d.rectangle([0, 0, S, S], fill=bg)
    k = 0.76 if maskable else 1.0          # zone de sécurité pour l'icône « maskable »
    P = lambda x, y: (512 + (x - 512) * k, 512 + (y - 512) * k)
    white = (255, 255, 255, 255)
    # tee-shirt
    d.polygon([P(*p) for p in [(390, 210), (634, 210), (880, 350), (790, 510), (712, 468), (712, 820),
                               (312, 820), (312, 468), (234, 510), (144, 350)]], fill=white)
    d.ellipse([P(412, 130), P(612, 290)], fill=bg)     # encolure
    # étiquette de prix
    tag = (245, 158, 11, 255)
    d.polygon([P(*p) for p in [(560, 640), (650, 550), (880, 550), (880, 730), (650, 730)]], fill=tag)
    d.ellipse([P(636, 618), P(680, 662)], fill=white)
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('ok')
