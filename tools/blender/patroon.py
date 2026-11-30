"""Tekent het voorlopige patroon voor de golf (2048 x 1024).

Horizontaal (u) loopt het patroon rond de doorsnede van de golf:
achterkant -> kam -> kuif -> punt -> binnenkant kuif -> holle wand -> trog.
Verticaal (v) loopt het langs de golf in de diepte en herhaalt het.
De grenzen in U komen overeen met golf.py. Later kan dit bestand
vervangen worden door een getekend patroon uit Higgsfield.
"""
import random
from PIL import Image, ImageDraw

W, H = 2048, 1024
CREME, PRUIS, MIDDEN, LICHT, DIEP, GOUD, INKT = (241, 230, 203), (29, 60, 120), (42, 82, 145), (95, 139, 198), (21, 41, 90), (216, 178, 90), (16, 27, 51)

# grenzen in u (fractie van de omtrek), zie golf.py: U_TIP is de punt van de kuif
U = {'kam': 0.20, 'tip': 0.35, 'binnen': 0.385, 'wand_eind': 0.47}

def main(out):
    import json, os
    g = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'u-grenzen.json')))
    U.update({'kam': g['rand_kam'] - 0.02, 'binnen': g['binnen_eind'], 'wand_eind': g['trog']})
    random.seed(4)
    im = Image.new('RGB', (W, H), PRUIS)
    d = ImageDraw.Draw(im)
    X = lambda u: int(u * W)

    # achterkant: middenblauw met lichte lijnen in de lengte van de golf
    d.rectangle([0, 0, X(U['kam']), H], fill=MIDDEN)
    for _ in range(120):
        y = random.randrange(H); x0 = random.randrange(0, X(U['kam']) // 2); x1 = random.randrange(x0 + 80, X(U['kam']))
        d.line([(x0, y), (x1, y + random.randint(-6, 6))], fill=random.choice([LICHT, (134, 168, 214)]), width=random.randint(2, 5))
    # kam en kuif: crème schuim met blauwe krullen
    d.rectangle([X(U['kam']), 0, X(U['binnen']), H], fill=CREME)
    for _ in range(260):
        x = random.randrange(X(U['kam']), X(U['binnen'])); y = random.randrange(H); r = random.randint(5, 13)
        st = random.randint(0, 360)
        d.arc([x - r, y - r, x + r, y + r], st, st + random.randint(180, 280), fill=LICHT, width=max(2, r // 3))
    # schulprand tussen achterkant en schuim
    y = -20
    while y < H + 20:
        r = random.randint(14, 24)
        d.pieslice([X(U['kam']) - r, y - r, X(U['kam']) + r, y + r], 90, 270, fill=MIDDEN, outline=INKT, width=3)
        y += int(r * 1.6)
    # holle wand: Pruisisch blauw, lichte strepen die de kromming volgen, goudstof
    d.rectangle([X(U['binnen']), 0, X(U['wand_eind']), H], fill=PRUIS)
    for _ in range(260):
        y = random.randrange(H); x0 = random.randrange(X(U['binnen']), X(U['wand_eind']) - 60)
        x1 = min(X(U['wand_eind']), x0 + random.randint(80, 420))
        d.line([(x0, y), (x1, y + random.randint(-4, 4))], fill=random.choice([LICHT, MIDDEN, (125, 162, 212)]), width=random.randint(2, 6))
    for _ in range(220):
        x = random.randrange(X(U['binnen']), X(U['wand_eind'])); y = random.randrange(H); r = random.uniform(1.5, 3.5)
        d.ellipse([x - r, y - r, x + r, y + r], fill=GOUD)
    # trog en voet: diep blauw met crème schuimrand
    d.rectangle([X(U['wand_eind']), 0, W, H], fill=DIEP)
    d.rectangle([X(U['wand_eind']), 0, X(U['wand_eind'] + 0.05), H], fill=CREME)
    y = -20
    while y < H + 20:
        r = random.randint(12, 20)
        d.pieslice([X(U['wand_eind'] + 0.05) - r, y - r, X(U['wand_eind'] + 0.05) + r, y + r], 270, 450, fill=CREME, outline=INKT, width=3)
        y += int(r * 1.6)
    im.save(out)

if __name__ == '__main__':
    import sys
    main(sys.argv[1])
