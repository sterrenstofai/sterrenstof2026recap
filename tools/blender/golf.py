"""Bouwt het 3D-model van de golf in Blender en exporteert het als GLB.

Gebruik (zonder scherm):
  blender -b --factory-startup -P tools/blender/golf.py -- <patroon.png> <uit.glb>

Opbouw, zoals de referentie het doet: eenvoudige vormen, één getekend
patroon, vlakke kleuren en contourlijnen als omgekeerde schil in het model.
- Golf: een gesloten vorm uit een doorsnede in de geest van Hokusai
  (achterkant, kam, overhangende kuif die omlaag haakt, holle wand, trog),
  uitgetrokken in de diepte met een aflopende hoogte.
- Klauwen: gebogen, taps toelopende vingers langs de kuif.
- Een kleine tweede golf op de voorgrond.
Assen in Blender: x = richting van de golf, y = diepte, z = omhoog.
"""
import math
import random
import sys

import bpy
import bmesh
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PATROON = argv[0] if len(argv) > 0 else 'golf-patroon.jpg'
UIT = argv[1] if len(argv) > 1 else 'golf.glb'

random.seed(11)

# ---------------------------------------------------------------- doorsnede
# Gesloten omtrek (x, z), met de klok mee vanaf de voet aan de achterkant.
PROFIEL = [
    (-18.0, -0.6), (-13.0, 1.6), (-8.5, 5.0), (-5.0, 8.6), (-2.0, 11.4),    # achterkant
    (1.5, 13.0), (5.0, 13.2), (8.2, 12.0), (10.6, 9.8), (11.6, 7.6),         # kam en kuif
    (11.4, 6.0),                                                             # punt (index 10)
    (10.5, 6.8), (9.4, 8.6), (7.6, 9.8), (5.6, 9.8), (3.8, 8.6),            # binnenkant kuif
    (2.7, 6.6), (2.6, 4.2), (3.6, 2.2), (6.0, 0.8), (10.0, 0.0), (14.0, -0.6),  # holle wand, trog
    (14.0, -1.4), (-18.0, -1.4),                                             # onderkant (onder water)
]
I_KAM, I_TIP, I_BINNEN, I_TROG = 5, 10, 11, 19


def catmull_closed(pts, per_seg=10):
    """Gladde gesloten kromme door de punten; geeft punten en de index per steunpunt."""
    out, idx = [], []
    n = len(pts)
    for i in range(n):
        p0, p1, p2, p3 = [Vector(pts[(i + k) % n]) for k in (-1, 0, 1, 2)]
        idx.append(len(out))
        for s in range(per_seg):
            t = s / per_seg
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out, idx


RING, RING_IDX = catmull_closed(PROFIEL, 10)
# u = afgelegde afstand langs de omtrek, 0..1
_len = [0.0]
for a, b in zip(RING, RING[1:] + RING[:1]):
    _len.append(_len[-1] + (b - a).length)
OMTREK = _len[-1]
U = [l / OMTREK for l in _len[:-1]]
import json, os
GRENZEN = {'rand_kam': U[RING_IDX[7]], 'tip': U[RING_IDX[I_TIP]], 'binnen_eind': U[RING_IDX[13]], 'trog': U[RING_IDX[I_TROG]], 'onder': U[RING_IDX[21]]}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'u-grenzen.json'), 'w') as fh:
    json.dump(GRENZEN, fh, indent=1)
print('U-grenzen:', {k: round(U[RING_IDX[i]], 3) for k, i in [('kam', I_KAM), ('tip', I_TIP), ('binnen', I_BINNEN), ('trog', I_TROG)]})

# ---------------------------------------------------------------- hulpjes
# Let op: glTF draait de diepte om (Blender y -> three -z). Negatief y = dichter bij de camera.
Y0, Y1, YC, YW = -14.0, 34.0, 0.0, 15.0
YW_VOOR = 6.0  # aan de kant van de camera loopt de golf snel af


def hoogte(y, y_mid=None, y_breed=None, y_voor=None):
    y_mid = YC if y_mid is None else y_mid
    w = (YW if y_breed is None else y_breed) if y >= y_mid else (YW_VOOR if y_voor is None else y_voor)
    return 0.16 + 0.84 * math.exp(-((y - y_mid) / w) ** 2)


def verschuiving(y):
    return -0.012 * (y - YC) ** 2


def materiaal(naam, kleur=None, beeld=None, achterkant_weg=True):
    m = bpy.data.materials.new(naam)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    if beeld:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(beeld)
        nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    elif kleur:
        bsdf.inputs['Base Color'].default_value = (*kleur, 1.0)
    m.use_backface_culling = achterkant_weg
    return m


def srgb(h):
    """Hex naar lineaire kleur (Blender werkt lineair; glTF schrijft het weer correct weg)."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


MAT_GOLF = materiaal('GolfPatroon', beeld=PATROON)
MAT_SCHUIM = materiaal('Schuim', kleur=srgb('#f1e6cb'))
MAT_INKT = materiaal('Inkt', kleur=srgb('#101b33'))


def contour(obj, dikte):
    """Omgekeerde schil in inkt: de contourlijn zit in het model zelf."""
    obj.data.materials.append(MAT_INKT)
    mod = obj.modifiers.new('Contour', 'SOLIDIFY')
    mod.thickness = -dikte
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1


def nieuw_object(naam, bm):
    me = bpy.data.meshes.new(naam)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(naam, me)
    bpy.context.collection.objects.link(ob)
    return ob


# ---------------------------------------------------------------- golf
def bouw_golf(naam, y0, y1, n_y, schaal=1.0, x0=0.0, y_mid=YC, y_breed=YW, y_voor=YW_VOOR, rimpel=1.0):
    bm = bmesh.new()
    uv_laag = bm.loops.layers.uv.new('UVMap')
    rings = []
    for j in range(n_y + 1):
        y = y0 + (y1 - y0) * j / n_y
        s = hoogte(y, y_mid, y_breed, y_voor) * schaal
        xo = x0 - 0.012 * (y - y_mid) ** 2 * schaal
        fase = y * 0.55
        ring = []
        for i, p in enumerate(RING):
            u = U[i]
            x, z = p.x, p.z if hasattr(p, 'z') else p.y
            # de kuif hangt niet overal even ver over: kleine golving langs de diepte
            w = max(0.0, 1.0 - abs(u - U[RING_IDX[I_TIP]]) / 0.12)
            x += rimpel * w * (0.7 * math.sin(fase) + 0.3 * math.sin(fase * 2.3 + 1.0))
            z += rimpel * w * 0.4 * math.cos(fase * 1.3)
            ring.append(bm.verts.new((x * s + xo, y, max(z * s, -1.4))))
        rings.append(ring)
    coords = [[Vector(v.co) for v in ring] for ring in rings]
    n = len(RING)
    for j in range(n_y):
        for i in range(n):
            a, b = rings[j][i], rings[j][(i + 1) % n]
            c, d = rings[j + 1][(i + 1) % n], rings[j + 1][i]
            f = bm.faces.new((a, b, c, d))
            # zelfde schaal als in de breedte: de atlas is 2:1, u loopt over de hele omtrek
            v_schaal = (y1 - y0) / (OMTREK * schaal / 2.0)
            v0, v1 = j / n_y * v_schaal, (j + 1) / n_y * v_schaal
            u0, u1 = U[i], (U[(i + 1) % n] if i + 1 < n else 1.0)
            for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                loop[uv_laag].uv = uv
    # uiteinden dichten
    for ring, omdraaien in ((rings[0], True), (rings[-1], False)):
        f = bm.faces.new(list(reversed(ring)) if omdraaien else ring)
        for loop in f.loops:
            loop[uv_laag].uv = (0.95, 0.5)
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = nieuw_object(naam, bm)
    ob.data.materials.append(MAT_GOLF)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    contour(ob, 0.09 * schaal)
    return ob, coords


def punt_en_richting(rings, j, i):
    ring = rings[j]
    p = ring[i]
    voor, na = ring[(i - 1) % len(ring)], ring[(i + 1) % len(ring)]
    return Vector(p), (na - voor).normalized()


# ---------------------------------------------------------------- klauwen
def vinger(bm, start, richting, lengte, dikte, haak, kant, segmenten=12, rond=7):
    """Taps toelopende, steeds sterker krullende vinger (buis met een punt)."""
    pad, p, r = [], Vector(start), Vector(richting).normalized()
    stap = lengte / segmenten
    as_ = Vector((0, 1, 0))  # krullen in het vlak x-z
    for k in range(segmenten + 1):
        t = k / segmenten
        pad.append((Vector(p), r.copy(), dikte * (1 - t) ** 0.9 + 0.015))
        hoek = haak * (0.03 + 0.5 * t * t)
        r.rotate(__import__('mathutils').Quaternion(as_, hoek))
        r = (r + Vector((0, kant * 0.04, 0))).normalized()
        p = p + r * stap
    ringen = []
    for (c, d, rad) in pad:
        a = d.orthogonal().normalized()
        b = d.cross(a).normalized()
        ringen.append([bm.verts.new(c + (a * math.cos(2 * math.pi * q / rond) + b * math.sin(2 * math.pi * q / rond)) * rad) for q in range(rond)])
    for j in range(len(ringen) - 1):
        for q in range(rond):
            bm.faces.new((ringen[j][q], ringen[j][(q + 1) % rond], ringen[j + 1][(q + 1) % rond], ringen[j + 1][q]))
    tip = bm.verts.new(pad[-1][0] + pad[-1][1] * pad[-1][2] * 1.5)
    for q in range(rond):
        bm.faces.new((ringen[-1][q], ringen[-1][(q + 1) % rond], tip))
    bm.faces.new(list(reversed(ringen[0])))


def bouw_klauwen(naam, rings, n_y, y0, y1, schaal=1.0, dichtheid=0.3, y_mid=YC, y_breed=YW, y_voor=YW_VOOR):
    bm = bmesh.new()
    i_tip = RING_IDX[I_TIP]
    for j in range(1, n_y):
        y = y0 + (y1 - y0) * j / n_y
        s = hoogte(y, y_mid, y_breed, y_voor)
        if s < 0.35 or random.random() > dichtheid:
            continue
        # hoofdklauw aan de punt van de kuif, kleinere vingers hoger op de kuif
        for (i, fac) in ((i_tip, 1.0), (RING_IDX[9], 0.75), (RING_IDX[8], 0.6)):
            if fac < 1.0 and random.random() < 0.6:
                continue
            p, t = punt_en_richting(rings, j, i)
            lengte = (2.6 + random.random() * 2.0) * s * fac * schaal
            haak = random.choice([-1, 1]) * (0.55 + random.random() * 0.5) if fac < 1 else -(0.6 + random.random() * 0.5)
            vinger(bm, p - t * 0.05, t, lengte, (0.42 + random.random() * 0.2) * s * fac * schaal, haak, random.uniform(-1, 1))
    bm.normal_update()
    ob = nieuw_object(naam, bm)
    ob.data.materials.append(MAT_SCHUIM)
    for poly in ob.data.polygons:
        poly.use_smooth = True
    contour(ob, 0.045 * schaal)
    return ob


# ---------------------------------------------------------------- scène
bpy.ops.wm.read_factory_settings(use_empty=True)
MAT_GOLF = materiaal('GolfPatroon', beeld=PATROON)
MAT_SCHUIM = materiaal('Schuim', kleur=srgb('#f1e6cb'))
MAT_INKT = materiaal('Inkt', kleur=srgb('#101b33'))

N_Y = 96
golf, golf_rings = bouw_golf('Golf', Y0, Y1, N_Y)
bouw_klauwen('Klauwen', golf_rings, N_Y, Y0, Y1)

# kleine golf op de voorgrond, gespiegeld van vorm zoals bij Hokusai
klein, klein_rings = bouw_golf('GolfKlein', -30.0, -14.0, 40, schaal=0.3, x0=6.0, y_mid=-22.0, y_breed=3.5, y_voor=3.5, rimpel=0.4)
bouw_klauwen('KlauwenKlein', klein_rings, 40, -30.0, -14.0, schaal=0.3, dichtheid=0.9, y_mid=-22.0, y_breed=3.5, y_voor=3.5)

bpy.ops.export_scene.gltf(
    filepath=UIT,
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_materials='EXPORT',
    export_image_format='WEBP',
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
)
print('klaar:', UIT)
