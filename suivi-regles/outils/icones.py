# Génère les icônes de l'application (python3 suivi-regles/outils/icones.py, nécessite Pillow).
# Dessin volontairement discret : un croissant de lune doux sur fond rose poudré,
# avec un petit cercle (le cycle). Aucun symbole explicite sur l'écran d'accueil.
from PIL import Image, ImageDraw, ImageFilter
import os
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'regles', 'icons')
os.makedirs(OUT, exist_ok=True)

def icon(size, maskable=False, rounded=True):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Fond : dégradé vertical rose poudré → lavande
    top, bot = (236, 196, 205), (204, 190, 226)
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for y in range(S):
        t = y / (S - 1)
        gd.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,))
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    if rounded and not maskable:
        md.rounded_rectangle([0, 0, S - 1, S - 1], radius=230, fill=255)
    else:
        md.rectangle([0, 0, S, S], fill=255)
    im.paste(grad, (0, 0), mask)
    k = 0.72 if maskable else 1.0
    c = S / 2
    P = lambda x, y: (c + (x - 512) * k, c + (y - 512) * k)
    # Anneau fin (le cycle)
    r = 330
    d.ellipse([P(512 - r, 512 - r), P(512 + r, 512 + r)], outline=(255, 255, 255, 150), width=int(18 * k))
    # Croissant de lune : disque blanc moins un disque décalé
    moon = Image.new('L', (S, S), 0)
    m = ImageDraw.Draw(moon)
    R = 215
    m.ellipse([P(512 - R, 512 - R), P(512 + R, 512 + R)], fill=255)
    m.ellipse([P(512 - R + 120, 512 - R - 60), P(512 + R + 120, 512 + R - 60)], fill=0)
    moon = moon.filter(ImageFilter.GaussianBlur(1.2))
    white = Image.new('RGBA', (S, S), (255, 252, 250, 255))
    im.paste(white, (0, 0), moon)
    # Petit point (un jour du cycle) sur l'anneau
    a = (512 + 233, 512 - 233)
    d.ellipse([P(a[0] - 34, a[1] - 34), P(a[0] + 34, a[1] + 34)], fill=(178, 60, 85, 255))
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icon-512.png'))
icon(512, maskable=True).save(os.path.join(OUT, 'icon-maskable-512.png'))
# iPhone : icône carrée sans transparence (iOS arrondit lui-même les coins)
icon(180, rounded=False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
print('Icônes générées dans', os.path.normpath(OUT))
