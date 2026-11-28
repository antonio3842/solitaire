"""Génère l'icône et l'écran de démarrage Android (tapis vert, deux cartes)."""
import glob, os
from PIL import Image, ImageDraw, ImageFont
RES = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')
FELT, PAPER, GOLD, INK, BACK1, BACK2 = (15, 61, 58), (251, 247, 238), (244, 194, 91), (42, 32, 6), (19, 82, 76), (15, 69, 64)
FONT = os.path.join(os.path.dirname(__file__), 'Fredoka-Bold.ttf')

def cards(size, bg=None):
    S = size * 4
    im = Image.new('RGBA', (S, S), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    w, h = int(S * 0.36), int(S * 0.48)
    # carte de dos (gauche, inclinée)
    back = Image.new('RGBA', (w, h), (0, 0, 0, 0)); bd = ImageDraw.Draw(back)
    bd.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * .14), fill=BACK1, outline=GOLD, width=max(2, int(w * .05)))
    for x in range(-h, w, int(w * .16)):
        bd.line((x, h, x + h, 0), fill=BACK2, width=int(w * .06))
    bd.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * .14), outline=GOLD, width=max(2, int(w * .05)))
    back = back.rotate(12, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(back, (int(S * 0.17), int(S * 0.24)))
    # carte catégorie (droite)
    front = Image.new('RGBA', (w, h), (0, 0, 0, 0)); fd = ImageDraw.Draw(front)
    fd.rounded_rectangle((0, 0, w - 1, h - 1), radius=int(w * .14), fill=PAPER)
    fd.rounded_rectangle((0, 0, w - 1, int(h * .34)), radius=int(w * .14), fill=GOLD)
    fd.rectangle((0, int(h * .2), w - 1, int(h * .34)), fill=GOLD)
    f = ImageFont.truetype(FONT, int(h * .36))
    fd.text((w / 2, h * .66), 'Aa', font=f, fill=INK, anchor='mm')
    front = front.rotate(-8, expand=True, resample=Image.BICUBIC)
    im.alpha_composite(front, (int(S * 0.42), int(S * 0.2)))
    return im.resize((size, size), Image.LANCZOS)

dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for name, k in dens.items():
    d = os.path.join(RES, 'mipmap-' + name)
    s = int(48 * k)
    full = Image.new('RGBA', (s, s), (0, 0, 0, 0)); m = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, s * 4 - 1, s * 4 - 1), radius=int(s * .9), fill=255)
    bgimg = Image.new('RGBA', (s, s), FELT + (255,)); bgimg.putalpha(m.resize((s, s), Image.LANCZOS))
    full.alpha_composite(bgimg); full.alpha_composite(cards(s))
    full.save(os.path.join(d, 'ic_launcher.png'))
    rm = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(rm).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    rnd = Image.new('RGBA', (s, s), FELT + (255,)); rnd.alpha_composite(cards(s)); rnd.putalpha(rm.resize((s, s), Image.LANCZOS))
    rnd.save(os.path.join(d, 'ic_launcher_round.png'))
    fg = int(108 * k); fgi = Image.new('RGBA', (fg, fg), (0, 0, 0, 0)); inner = cards(int(fg * 0.62))
    fgi.alpha_composite(inner, ((fg - inner.width) // 2, (fg - inner.height) // 2))
    fgi.save(os.path.join(d, 'ic_launcher_foreground.png'))
with open(os.path.join(RES, 'values', 'ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0F3D3A</color>\n</resources>\n')
for p in glob.glob(os.path.join(RES, 'drawable*', 'splash.png')):
    W, H = Image.open(p).size
    sp = Image.new('RGBA', (W, H), FELT + (255,)); c = cards(int(min(W, H) * 0.45))
    sp.alpha_composite(c, ((W - c.width) // 2, (H - c.height) // 2))
    sp.convert('RGB').save(p)
print('icônes et écrans de démarrage générés')
