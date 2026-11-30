"""Stelt het patroon (atlas 2048 x 1024) voor de golf samen.

Horizontaal (u) loopt de atlas rond de doorsnede van de golf; de grenzen
komen uit u-grenzen.json, dat golf.py schrijft. Verticaal (v) loopt hij
langs de golf en herhaalt hij.

Per zone wordt een getekende tegel uit Higgsfield herhaald (patronen/):
- achter.jpg: achterkant van de golf
- schuim.jpg: kam en kuif
- wand.jpg:   de holle wand
Ontbreekt een tegel, dan valt het script terug op een effen kleur.
"""
import json
import os
import sys

from PIL import Image, ImageDraw

HIER = os.path.dirname(os.path.abspath(__file__))
W, H = 2048, 1024
TEGEL = 640  # pixels per herhaling
CREME, DIEP, INKT = (241, 230, 203), (21, 41, 90), (16, 27, 51)


def tegel(naam, kleur, maat=TEGEL):
    """Tegel op maat; kleiner dan TEGEL wordt eerst tot een TEGEL-blok herhaald."""
    pad = os.path.join(HIER, 'patronen', naam)
    if not os.path.exists(pad):
        return Image.new('RGB', (TEGEL, TEGEL), kleur)
    t = Image.open(pad).convert('RGB').resize((maat, maat), Image.LANCZOS)
    blok = Image.new('RGB', (TEGEL, TEGEL))
    for x in range(0, TEGEL, maat):
        for y in range(0, TEGEL, maat):
            blok.paste(t, (x, y))
    return blok


def vul(atlas, t, x0, x1):
    for x in range(x0 - (x0 % TEGEL), x1, TEGEL):
        for y in range(0, H, TEGEL):
            stuk = t.crop((max(0, x0 - x), 0, min(TEGEL, x1 - x), TEGEL))
            atlas.paste(stuk, (max(x, x0), y))


def schulprand(d, x, links, kleur):
    """Rij halve cirkels met inktrand op een zonegrens."""
    y, r = -20, 18
    while y < H + 20:
        box = [x - r, y - r, x + r, y + r]
        d.pieslice(box, 90, 270, fill=kleur, outline=INKT, width=3) if links else d.pieslice(box, 270, 450, fill=kleur, outline=INKT, width=3)
        y += int(r * 1.6)


def main(uit):
    g = json.load(open(os.path.join(HIER, 'u-grenzen.json')))
    X = lambda u: int(round(u * W))
    kam, binnen, trog = X(g['rand_kam'] + 0.015), X(g['binnen_eind']), X(g['trog'])
    atlas = Image.new('RGB', (W, H), DIEP)
    vul(atlas, tegel('achter.jpg', (42, 82, 145)), 0, kam)
    vul(atlas, tegel('schuim.jpg', CREME, TEGEL // 2), kam, binnen)
    vul(atlas, tegel('wand.jpg', (29, 60, 120)), binnen, trog)
    d = ImageDraw.Draw(atlas)
    # voet van de wand: smalle schuimrand waar de golf de zee raakt
    d.rectangle([trog, 0, trog + 40, H], fill=CREME)
    schulprand(d, trog + 40, False, CREME)
    # overgang achterkant - schuim
    schulprand(d, kam, True, (42, 82, 145))
    atlas.save(uit, quality=88)


if __name__ == '__main__':
    main(sys.argv[1])
