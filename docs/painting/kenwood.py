# Kenwood Square, 1225 NW Nye Street (decision 0367): four floors of flats for older people, in an L.
#   blender -b --python-exit-code 1 -P kenwood.py -- <ground.json> <out.blend> <out.glb>
# Photo (one, on its page at affordablehousingonline.com), of the north side from above the patio at its east end: pale pink
#   stucco; windows one over another in upright strips with dark red panels between; balconies set back into the wall, with
#   black railings and dark brown edges (two with white lattice); dark brown gutters and downpipes; a tan shingled skirt of
#   roof; a ground floor of red-brown brick piers and wide glass; at the left end, set back, the glass front doors under a
#   low grey canopy; a concrete patio with tables and umbrellas; spreading junipers on the bank to the west.
# The listings: 39 flats, four floors, a lift.
# Aerial view and lidar: the L and its steps, the flat white middle of the roof 1.4 m above the eaves, the canopy, and the
#   bank that buries the lower floors at the north-west.
# In no photo: the west, south and east sides and the court, which repeat the north's strips and balconies.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('trim', rgb(250, 222, 208)), 'panel_red': ('trim', rgb(150, 52, 52)), 'white': ('trim', rgb(96, 70, 58)),
    'pale': ('trim', rgb(250, 246, 238)), 'dark': ('trim', rgb(92, 62, 52)), 'roof': ('shingle', rgb(196, 158, 122)),
    'flat': ('flat_roof', rgb(232, 230, 224)), 'under': ('trim', rgb(214, 190, 172)), 'rail': ('iron', rgb(56, 52, 52)),
    'brick': ('brick', rgb(204, 140, 118)), 'deck': ('trim', rgb(190, 172, 156)), 'stone': ('trim', rgb(212, 206, 196)),
    'green': ('trim', rgb(104, 132, 72)), 'canvas': ('trim', rgb(176, 72, 62)), 'kit': ('trim', rgb(198, 198, 194)),
    'canopy': ('shingle', rgb(168, 166, 162)), 'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
place(150.5, -947.97, 33.17)

_light = shop_kit.paint_light


def paint_light(bm, keys, mats, high, floor):
    """shop_kit's painted light, gentler and brighter on the pale walls, which are light in the photos."""
    _light(bm, keys, mats, high, floor)
    col = bm.loops.layers.float_color['Col']
    for f in bm.faces:
        if keys[f.material_index] in ('wall',):
            for l in f.loops:
                r, g, b, a = l[col]
                l[col] = (r ** 0.55, g ** 0.5, b ** 0.4, a)


shop_kit.paint_light = paint_light
F = turned(150, -945, -0.87)              # u to the east, v to the south
O = F(0, 0)
S = 2.6
FL = [up(33.35 + S * i) for i in range(4)]
EAVE, TOP = up(43.85), up(45.2)
# the eaves, clockwise from the west wing's north-west corner, as the survey has them
RING = [(-22.7, -10), (-15.5, -10), (-15.5, -17.7), (9.3, -17.7), (9.3, -10.2), (13.7, -10.2), (13.7, 2.3), (-3.8, 2.3), (-3.8, 21.4), (-22.7, 21.4)]
LAP, SKIRT, DEEP = 0.75, 4.4, 1.25
LATTICE = [0]


def pushed(ring, d):
    """The ring moved in by d, every edge square to the next."""
    n, out = len(ring), []
    for i in range(n):
        (ax, ay), (bx, by), (cx, cy) = ring[i - 1], ring[i], ring[(i + 1) % n]
        p, q = Vector((bx - ax, by - ay)).normalized(), Vector((cx - bx, cy - by)).normalized()
        out.append((bx + d * (-p.y - q.y), by + d * (p.x + q.x)))
    return out


def rail(sd, s0, s1, z):
    for s in (sd, sd.flip()):
        a, b = (s0, s1) if s is sd else (sd.L - s1, sd.L - s0)
        face(s, a, b, z + 0.98, z + 1.05, 'rail', 0.01)
        face(s, a, b, z + 0.1, z + 0.15, 'rail', 0.01)
    n = max(2, round((s1 - s0) / 0.3))
    for k in range(n + 1):
        c = s0 + 0.02 + (s1 - s0 - 0.04) * k / n
        for s, m in ((sd, c), (sd.flip(), sd.L - c)):
            face(s, m - 0.02, m + 0.02, z + 0.12, z + 1.0, 'rail')


def strip_of_windows(sd, c, w, ground_floor):
    """Windows one over another, dark red between them, up to the eaves."""
    low = outside(sd, c)
    first = 0 if ground_floor else 1
    base = max(FL[first] + (0.3 if first else 0.0), low - 0.2)
    face(sd, c - w / 2 - 0.06, c + w / 2 + 0.06, base, EAVE - 0.14, 'panel_red', 0.02)
    for i, z in enumerate(FL):
        if i < first or z + 0.95 < low:
            continue
        z0, z1 = z + 0.95, min(z + 2.3, EAVE - 0.16)
        face(sd, c - w / 2, c + w / 2, z0, z1, 'white', 0.035)
        face(sd, c - w / 2 + 0.07, c + w / 2 - 0.07, z0 + 0.07, z1 - 0.07, glow(), 0.05)
        if w > 1.2:
            face(sd, c - 0.03, c + 0.03, z0 + 0.07, z1 - 0.07, 'white', 0.06)


def balconies(sd, a, b):
    """Balconies one over another, let into the wall from a to b."""
    low, top, w = outside(sd, (a + b) / 2), EAVE - 0.1, b - a
    back = sd.part(a, b, -DEEP)
    face(back, 0, w, min(low, FL[0]) - 0.5, top, 'wall')
    for p, q in ((sd.at(a), sd.at(a, -DEEP)), (sd.at(b, -DEEP), sd.at(b))):
        ck = Side(p, q)
        face(ck, 0, ck.L, min(low, FL[0]) - 0.5, top, 'wall')
    skyward([(*sd.at(a), top), (*sd.at(b), top), (*sd.at(b, -DEEP), top), (*sd.at(a, -DEEP), top)], 'under')
    FACES[-1][0].reverse()
    for i, z in enumerate(FL):
        if z + 1.2 < low:
            continue
        h = max(z, low) + 0.03
        window(back, w * 0.55, h, 1.7, 1.95, sill=0.04)
        face(back, 0.12, 0.72, h + 0.55, h + 0.95, 'pale', 0.05)         # the cooler through the wall
        if i == 0 or z < low + 0.5:
            skyward([(*sd.at(a, 0.3), h), (*sd.at(b, 0.3), h), (*sd.at(b, -DEEP), h), (*sd.at(a, -DEEP), h)], 'stone')
            continue
        box(sd, a - 0.05, b + 0.05, -DEEP, 0.3, z - 0.34, z, 'dark', skip='KT')
        skyward([(*sd.at(a, 0.3), z), (*sd.at(b, 0.3), z), (*sd.at(b, -DEEP), z), (*sd.at(a, -DEEP), z)], 'deck')
        edge = sd.part(a, b, 0.24)
        rail(edge, 0, w, z)
        for s, e in ((a, -1), (b, 1)):
            r = Side(sd.at(s), sd.at(s, 0.24))
            for x in (r, r.flip()):
                face(x, 0, x.L, z + 0.98, z + 1.05, 'rail')
        LATTICE[0] += 1
        if LATTICE[0] in (2, 7):                                         # two have white lattice over the railing
            for s, t in ((edge, 0.03), (edge.flip(), 0.0)):
                face(s, 0.1, w - 0.1, z + 0.12, z + 1.02, 'pale', t)


def front(a, b, pattern, brick=True):
    """One side: `pattern` lists (kind, middle as a share of its length, width): w = windows, b = balconies, d = downpipe."""
    sd = Side(F(*a), F(*b))
    gaps = sorted((sd.L * m - w / 2, sd.L * m + w / 2) for k, m, w in pattern if k == 'b')
    s, top = 0.0, EAVE - 0.1
    for p, q in gaps + [(sd.L, sd.L)]:
        if p - s > 0.05:
            part = sd.part(s, p)
            n = max(1, round(part.L / 7))
            for k in range(n):
                plain(part.part(part.L * k / n, part.L * (k + 1) / n), ([(FL[1] - 0.15, 'brick')] if brick else []) + [(top, 'wall')])
        s = q
    face(sd, 0, sd.L, FL[1] - 0.2, FL[1] + 0.02, 'dark', 0.03) if brick and not gaps else None
    for k, m, w in pattern:
        c = sd.L * m
        if k == 'w':
            strip_of_windows(sd, c, w, not brick)
            if brick and FL[0] + 0.9 > outside(sd, c):
                window(sd, c, FL[0], max(w, 1.5), 1.5, sill=0.6)
        elif k == 'b':
            balconies(sd, c - w / 2, c + w / 2)
        else:
            box(sd, c - 0.06, c + 0.06, 0, 0.12, outside(sd, c) - 0.2, EAVE - 0.05, 'dark', skip='KTB')
    return sd


def roof_top():
    inner = pushed(RING, SKIRT)
    n = len(RING)
    for i in range(n):
        a, b, c, d = RING[i], RING[(i + 1) % n], inner[(i + 1) % n], inner[i]
        skyward([(*F(*a), EAVE), (*F(*b), EAVE), (*F(*c), TOP), (*F(*d), TOP)], 'roof')
        out = Vector((b[1] - a[1], a[0] - b[0]))
        way = F(out.x, out.y) - O
        towards(way, [(*F(*a), EAVE - 0.26), (*F(*b), EAVE - 0.26), (*F(*b), EAVE), (*F(*a), EAVE)], 'dark')
        wa, wb = pushed(RING, LAP + 0.02)[i], pushed(RING, LAP + 0.02)[(i + 1) % n]
        skyward([(*F(*a), EAVE - 0.2), (*F(*b), EAVE - 0.2), (*F(*wb), EAVE - 0.2), (*F(*wa), EAVE - 0.2)], 'under')
        FACES[-1][0].reverse()
    for box_ in ([(-18.3, -5.6), (-8.2, -5.6), (-8.2, 17.0), (-18.3, 17.0)], [(-11.1, -13.3), (4.9, -13.3), (4.9, -5.8), (-11.1, -5.8)], [(-8.2, -5.8), (9.3, -5.8), (9.3, -2.1), (-8.2, -2.1)]):
        skyward([(*F(*p), TOP) for p in box_], 'flat')
    for u, v, w, d, h in ((-7.0, -6.0, 3.0, 2.2, 0.9), (-16.0, 2.0, 1.4, 1.2, 0.8), (-12.0, 12.0, 1.4, 1.2, 0.8), (1.0, -10.5, 1.4, 1.2, 0.7)):
        sd = Side(F(u - w / 2, v + d / 2), F(u + w / 2, v + d / 2))
        box(sd, 0, w, -d, 0, TOP - 0.05, TOP + h, 'kit', skip='B')


def walls():
    w = pushed(RING, LAP)
    # the north side, as in the photo: from its left (east) end, where it steps forward
    front(w[3], w[2], [('b', 0.085, 2.9), ('w', 0.215, 1.3), ('w', 0.3, 1.3), ('d', 0.385, 0), ('b', 0.455, 2.9), ('w', 0.55, 1.1), ('d', 0.63, 0), ('b', 0.7, 2.9), ('w', 0.82, 1.3), ('w', 0.91, 1.3)])
    front(w[4], w[3], [])
    front(w[5], w[4], [('w', 0.3, 0.9), ('w', 0.72, 1.6)], brick=False)                                                     # over the front doors
    front(w[6], w[5], [('w', 0.14, 1.3), ('b', 0.4, 2.9), ('w', 0.66, 1.3), ('w', 0.86, 1.1)])                              # east
    front(w[7], w[6], [('w', 0.1, 1.3), ('b', 0.3, 2.9), ('w', 0.48, 1.3), ('w', 0.62, 1.3), ('b', 0.82, 2.9)])              # the court
    front(w[8], w[7], [('b', 0.12, 2.9), ('w', 0.26, 1.3), ('w', 0.38, 1.3), ('b', 0.54, 2.9), ('w', 0.69, 1.3), ('b', 0.86, 2.9)])
    front(w[9], w[8], [('w', 0.16, 1.3), ('b', 0.4, 2.9), ('w', 0.64, 1.3), ('w', 0.84, 1.3)])                              # south
    front(w[0], w[9], [('b', 0.08, 2.9), ('w', 0.19, 1.3), ('w', 0.28, 1.3), ('b', 0.4, 2.9), ('w', 0.51, 1.3), ('w', 0.6, 1.3), ('b', 0.72, 2.9), ('w', 0.84, 1.3), ('w', 0.93, 1.3)])
    front(w[1], w[0], [('w', 0.3, 1.3), ('w', 0.7, 1.3)])
    front(w[2], w[1], [('w', 0.5, 1.3)])


def entrance():
    """The glass front doors under their canopy, in the corner by the lot."""
    u0, u1, v0, v1 = 9.0, 13.2, -17.0, -9.4
    z0, z1 = up(36.15), up(36.55)
    ring = [(u0 - 0.5, v0 - 0.6), (u1 + 0.5, v0 - 0.6), (u1 + 0.5, v1), (u0 - 0.5, v1)]
    skyward([(*F(*ring[0]), z0), (*F(*ring[1]), z0), (*F(*ring[2]), z1), (*F(*ring[3]), z1)], 'canopy')
    for a, b, za, zb, way in ((0, 1, z0, z0, (0, -1)), (1, 2, z0, z1, (1, 0))):
        towards(F(*way) - O, [(*F(*ring[a]), za - 0.3), (*F(*ring[b]), zb - 0.3), (*F(*ring[b]), zb), (*F(*ring[a]), za)], 'dark')
    skyward([(*F(*p), z0 - 0.3) for p in ring], 'under')
    FACES[-1][0].reverse()
    north, east = Side(F(u1, v0), F(u0, v0)), Side(F(u1, v1), F(u1, v0))
    for sd in (north, east):
        plain(sd, [(z0 - 0.3, 'wall')])
        face(sd, 0, 0.35, outside(sd) - 0.3, z0 - 0.3, 'brick', 0.05)
        face(sd, sd.L - 0.35, sd.L, outside(sd) - 0.3, z0 - 0.3, 'brick', 0.05)
    g = outside(north)
    face(north, 0.55, 2.25, g, g + 2.3, 'pale', 0.05)
    for s in (0.63, 1.43):
        face(north, s, s + 0.74, g + 0.08, g + 2.2, 'glass', 0.07)
        face(north, s, s + 0.74, g + 0.95, g + 1.03, 'pale', 0.08)
    window(north, 3.05, g, 1.25, 1.5, 0, 0.75)
    for s in (1.6, 4.2, 6.2):
        window(east, s, outside(east, s), 1.7, 1.5, 1, 0.75)


def patio():
    """Tables under umbrellas, and the junipers on the bank."""
    for u, v in ((4.6, -22.2), (7.4, -24.6), (6.2, -27.4)):
        p = F(u, v)
        g = ground(*p) + 0.05
        tube(p, 0.55, g + 0.68, g + 0.74, 'pale', n=7)
        tube(p, 0.04, g, g + 2.3, 'rail', n=4, top=False)
        tube(p, 1.25, g + 1.95, g + 2.45, 'canvas', n=8, r1=0.05)
    for k, (u, v) in enumerate(((-2.5, -24.0), (-5.5, -22.6), (-0.6, -26.6), (-8.6, -21.8), (-4.2, -26.0), (-12.0, -20.6))):
        p = F(u, v)
        bush(p, 1.7 + 0.3 * (k % 3), ground(*p) - 0.25, 1.15, 'green', k * 1.7)


roof_top()
walls()
entrance()
patio()
finish('kenwood_square', MATS, __file__, high=9.0)
