# Builds Building One of WSU's Research & Technology Park on NE Eastgate Boulevard, home of the Business Incubator,
# for Pullman Live (decision 0313). It is three buildings on the map, so this makes three models that meet: the long
# front building that steps down the hill (main), the block behind it (link) and the big square one at the back (hall).
#
# Every wall, roof and height is from the 2024 lidar survey, including the thin walls that run on past the building at
# each step. WSU's photos of the park (researchpark.wsu.edu) show its front: white panels with level joints and a thin
# dark cap, a long band of windows down to dark blue panels, steel-framed doors, a square way cut through the thin
# wall for the front walk, and the red Business Incubator board on the lawn. The aerial view gives the roofs.
# Estimates: the backs and the east end, and all of the link and the hall, which no photo shows, are kept plain.
#
# usage: python -I research_park_one.py <ground.json> <out.blend> <out.glb> main|link|hall
#   ground.json from node tools/landmark-footprint.mjs --at 1116.36,-1479.79 --grid 2 --margin 20 --around --json
#   (or --at 1133.9,-1512.52 / --at 1129.13,-1537.5 with --margin 16)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/research_park_one[_link|_hall].glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

PART = ARGS[3].replace('rp1', '')
place(*{'main': (1116.36, -1479.79, 76.23), 'link': (1133.9, -1512.52, 76.91), 'hall': (1129.13, -1537.5, 77.40)}[PART])
MATS = {
    'wall': ('trim', rgb(255, 253, 244)),
    'joint': ('trim', rgb(206, 204, 196)),
    'cap': ('trim', rgb(108, 104, 104)),
    'back': ('trim', rgb(222, 220, 212)),
    'flat': ('siding', rgb(236, 238, 236)),
    'rib': ('siding', rgb(214, 218, 218)),
    'frame': ('iron', rgb(198, 202, 206)),
    'blue': ('trim', rgb(56, 84, 146)),
    'door': ('trim', rgb(146, 152, 158)),
    'kit': ('iron', rgb(208, 210, 206)),
    'line': ('iron', rgb(104, 106, 108)),
    'dark': ('iron', rgb(66, 76, 76)),
    'red': ('trim', rgb(206, 44, 52)),
    'sign': ('trim', rgb(255, 252, 244)),
    'bark': ('wood', rgb(150, 104, 82)),
    'leaf': ('shingle', rgb(112, 138, 96)),
    'rust': ('shingle', rgb(146, 92, 78)),
    'glass': ('glass', rgb(96, 128, 142)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
    'light': ('lamp', rgb(255, 236, 196)),
}
P = turned(1040, -1478, -9.5)             # along the front building from its west end, and out towards the lawn
u = up


def side(a, b):
    return Side(P(*a), P(*b))


def panels(sd, top, holes=(), every=9.5, z0=None):
    """A white wall: level joints between its panels, an upright one here and there, and the dark cap."""
    base = foot(sd)
    g = seen(sd, sd.L / 2)
    holed(sd, base, u(top) - 0.16, list(holes), 'wall', step=24, lifts=False)
    clear = lambda s0, s1, z: [(a, b) for a, b, lo, hi in holes if lo - 0.05 < z < hi + 0.05]
    z = u(top) - 1.3
    while z > g + 0.6:
        s = 0.0
        for a, b in sorted(clear(0, sd.L, z)) + [(sd.L, sd.L)]:
            if a > s: line(sd, s, a, z, 'joint', 0.07)
            s = b
        z -= 1.15
    n = round(sd.L / every)
    for k in range(1, n):
        s = sd.L * k / n
        lo = max([h[3] for h in holes if h[0] - 0.1 < s < h[1] + 0.1] + [g])
        upright(sd, s, lo, u(top) - 0.16, 'joint', 0.06)
    box(sd, 0, sd.L, -0.3, 0.08, u(top) - 0.16, u(top) + 0.06, 'cap', skip='')


def shopfront(sd, s0, s1, top, doors=()):
    """The long window band over blue panels, with its doors; returns the hole it fills."""
    g = min(seen(sd, s0), seen(sd, s1), seen(sd, (s0 + s1) / 2)) + 0.05
    hi = g + 2.95
    panels(sd, top, [(s0, s1, g, hi)])
    opening(sd, s0, s1, g, hi, 0.2, 'wall')
    edges = sorted({s0, s1, *(d for d in doors), *(d + 1.9 for d in doors)})
    for a, b in zip(edges, edges[1:]):
        if a in doors:
            for k in range(2):
                x = a + 0.95 * k
                face(sd, x + 0.05, x + 0.9, g + 0.05, g + 2.1, pick(4), -0.2)
                face(sd, x + 0.05, x + 0.9, g + 2.2, hi - 0.07, pick(4), -0.2)
            for s in (a + 0.03, a + 0.95, a + 1.87): face(sd, s - 0.06, s + 0.06, g, hi, 'frame', -0.15)
            face(sd, a, b, g + 2.08, g + 2.22, 'frame', -0.15)
            continue
        n = max(1, round((b - a) / 1.75))
        w = (b - a) / n
        face(sd, a, b, g, g + 0.95, 'blue', -0.2)
        for k in range(n): face(sd, a + k * w, a + (k + 1) * w, g + 0.95, hi, pick(4), -0.2)
        for k in range(n + 1): face(sd, max(a, a + k * w - 0.045), min(b, a + k * w + 0.045), g, hi, 'frame', -0.16)
        face(sd, a, b, g + 0.9, g + 1.0, 'frame', -0.155)
    for z in (g + 0.05, hi - 0.05): face(sd, s0, s1, z - 0.05, z + 0.05, 'frame', -0.15)


def block(ring, top, roof):
    """A roof behind its parapet: pale ribbed metal."""
    flat([P(*p) for p in ring], u(top), u(roof), w=0.3, over=0.0, lip=0.4)
    e0, e1, d0, d1 = (f(p[i] for p in ring) for i in (0, 1) for f in (min, max))
    for k in range(1, round((e1 - e0) / 3.4)):
        e = e0 + 3.4 * k
        a, b, c, d = (P(x, y) for x, y in ((e - 0.05, d0 + 0.5), (e - 0.05, d1 - 0.5), (e + 0.05, d1 - 0.5), (e + 0.05, d0 + 0.5)))
        quad(*((*p, u(roof) + 0.03) for p in (a, b, c, d)), 'rib')


def blade(e0, e1, d0, d1, top, way=None):
    """One of the thin walls that runs on past the building, with a square way cut through for the walk."""
    for sd, flip in ((side((e0, d0), (e0, d1)), 0), (side((e1, d1), (e1, d0)), 1)):
        holes = []
        if way:
            a, b = (way[0] - d0, way[1] - d0) if not flip else (d1 - way[1], d1 - way[0])
            g = seen(sd, (a + b) / 2)
            holes = [(a, b, g - 0.9, g + 3.0)]
            opening(sd, a, b, g - 0.9, g + 3.0, (e1 - e0) / 2, 'wall')
        panels(sd, top, holes, every=6)
    for sd in (side((e0, d1), (e1, d1)), side((e1, d0), (e0, d0))):
        face(sd, 0, sd.L, foot(sd), u(top), 'wall')
    crate(P, e0 - 0.06, e1 + 0.06, d0, d1 + 0.06, u(top) - 0.16, u(top) + 0.07, 'cap')


def gear(e, d, w, l, z, h, mat='kit'):
    crate(P, e - w / 2, e + w / 2, d - l / 2, d + l / 2, u(z) - 0.1, u(z) + h, mat, 'line' if mat == 'kit' else None)


def beds(sd, s0, s1, seed):
    """The bark bed along the windows, with low shrubs."""
    ring = [sd.at(s, o) for s, o in ((s0, 0.05), (s0, 2.1), ((s0 + s1) / 2, 2.1), (s1, 2.1), (s1, 0.05), ((s0 + s1) / 2, 0.05))]
    poly([(*p, ground(*p) + 0.13) for p in ring], 'bark')
    n = round((s1 - s0) / 2.9)
    for k in range(n):
        s = s0 + (s1 - s0) * (k + 0.5) / n
        p = sd.at(s, 1.1 + 0.3 * math.sin(seed + k * 2.1))
        r = 0.48 + 0.16 * math.sin(seed * 3 + k * 1.7)
        bush(p, r, ground(*p) + 0.05, r * 1.6, 'rust' if (k + seed) % 3 == 0 else 'leaf', seed=seed + k)


def main():
    block([(4.8, -5.0), (19.3, -5.0), (19.3, -12.7), (34.7, -12.7), (34.7, 24.9), (4.8, 24.9)], 83.4, 82.5)
    block([(35.1, -12.2), (63.7, -12.2), (63.7, 18.0), (35.1, 18.0)], 82.4, 81.5)
    block([(64.1, -12.2), (85.3, -12.2), (85.3, 10.8), (64.1, 10.8)], 81.5, 80.6)
    block([(85.7, -11.2), (114.8, -11.2), (114.8, 3.8), (85.7, 3.8)], 82.4, 81.6)
    block([(114.8, -9.5), (129.5, -9.5), (129.5, 28.0), (114.8, 28.0)], 83.4, 82.55)
    # The fronts, stepping back up the hill.
    fronts = (((4.8, 24.9), (34.6, 24.9), 83.4, 2.0, 27.5, (14.0,)), ((35.2, 18.0), (63.5, 18.0), 82.4, 1.6, 26.6, (4.0, 18.5)),
              ((64.3, 10.8), (85.2, 10.8), 81.5, 1.4, 19.6, (8.5,)), ((85.9, 3.8), (114.8, 3.8), 82.4, 1.4, 27.5, (16.0,)))
    for i, (a, b, top, s0, s1, doors) in enumerate(fronts):
        sd = side(a, b)
        shopfront(sd, s0, s1, top, doors)
        cuts = [s0] + [x for d in doors for x in (d - 0.4, d + 2.3)] + [s1]
        for k in range(0, len(cuts), 2): beds(sd, cuts[k], cuts[k + 1], i + k)
    shopfront(side((114.8, 3.8), (114.8, 28.0)), 2.0, 21.5, 83.4, (9.0,))
    south = side((114.8, 28.0), (129.5, 28.0))
    shopfront(south, 1.2, 13.4, 83.4, (6.0,))
    box(south, 0.0, 14.5, 0, 1.0, u(81.25), u(81.55), 'wall', skip='K')
    east = side((129.5, 28.0), (129.5, -9.5))
    g = seen(east, 10) + 0.9
    panels(east, 83.4, [(2.5, 9.5, g, g + 1.9), (13.0, 20.0, g, g + 1.9), (30.0, 35.0, g, g + 1.9)])
    for a in (2.5, 13.0): ribbon(east, a, a + 7.0, g, g + 1.9, 4, 'wall')
    ribbon(east, 30.0, 35.0, g, g + 1.9, 3, 'wall')
    # The thin walls.
    blade(34.6, 35.2, 18.0, 31.8, 83.4, (19.6, 22.8))
    blade(63.5, 64.3, 10.8, 21.2, 82.45, (12.4, 15.6))
    blade(85.2, 85.9, 3.8, 18.5, 82.5, (5.4, 8.6))
    # West end and backs.
    panels(side((4.8, -5.0), (4.8, 24.9)), 83.4)
    for a, b, top, doors in (((34.7, -12.7), (19.3, -12.7), 83.4, (3.0, 9.0)), ((19.3, -5.0), (4.8, -5.0), 83.4, (5.0,)),
                             ((63.7, -12.2), (35.1, -12.2), 82.4, (4.0, 17.5)), ((85.3, -12.2), (64.1, -12.2), 81.5, (3.5,))):
        sd = side(a, b)
        holes = [(d, d + 3.0, seen(sd, d), seen(sd, d) + 3.1) for d in doors]
        small = [(d + 5.2, d + 6.2, seen(sd, d), seen(sd, d) + 2.15) for d in doors if d + 6.5 < sd.L]
        panels(sd, top, holes + small)
        for h in holes: roll_door(sd, *h, mat='door', line='joint', wall_mat='wall')
        for h in small: solid_door(sd, h[0], h[1], h[2], 2.15, mat='door', wall_mat='wall')
    panels(side((19.3, -12.7), (19.3, -5.0)), 83.4)
    panels(side((129.5, -9.5), (114.8, -9.5)), 83.4)
    # Walls showing where one roof stands above the next.
    for a, b, lo, hi in (((34.7, 18.0), (34.7, -12.7), 81.4, 83.3), ((63.7, 10.8), (63.7, -12.2), 80.5, 82.3),
                         ((85.7, -11.2), (85.7, 3.8), 80.5, 82.3), ((114.8, -9.5), (114.8, 3.8), 81.5, 83.3)):
        face(side(a, b), 0, side(a, b).L, u(lo), u(hi), 'back')
    for e, d, w, l, z, h in ((19.8, 6.5, 3.6, 3.2, 82.5, 1.2), (48.8, -1.5, 2.6, 4.0, 81.5, 1.8), (69.8, 0.5, 2.6, 3.0, 80.6, 1.1),
                             (54.0, 8.5, 2.2, 2.2, 81.5, 1.1), (98.0, -8.5, 4.0, 2.2, 81.6, 2.0), (124.8, 7.3, 5.0, 4.6, 82.5, 1.3),
                             (121.0, 18.5, 2.4, 2.0, 82.5, 1.0), (23.5, 13.0, 1.6, 1.6, 82.5, 0.8), (42.0, 9.0, 1.4, 1.4, 81.5, 0.7)):
        gear(e, d, w, l, z, h)
    # The red board on the lawn by the first front.
    a, b = P(46.5, 24.0), P(48.3, 24.0)
    s = Side(a, b)
    gz = ground(*((a + b) / 2))
    box(s, 0.0, s.L, -0.05, 0.05, gz + 0.8, gz + 2.3, 'red')
    for x in (0.0, s.L): box(s, x - 0.06, x + 0.06, -0.08, 0.08, gz - 0.4, gz + 2.35, 'sign', skip='B')
    text(s, 0.35, 0.06, gz + 1.98, 'G', 0.42, 'sign')
    text(s, 1.15, 0.06, gz + 2.08, 'Business', 0.2, 'sign', width=0.95)
    text(s, 1.15, 0.06, gz + 1.86, 'Incubator', 0.2, 'sign', width=0.95)
    for k in range(5): face(s, 0.25, 1.2 + 0.16 * (k % 3), gz + 1.5 - 0.13 * k, gz + 1.55 - 0.13 * k, 'sign', 0.06)
    finish('research_park_one', MATS, __file__, high=7.0, floor=0.0)


def link():
    block([(85.9, -25.3), (115.3, -25.3), (115.3, -11.3), (85.9, -11.3)], 84.3, 83.5)
    south = side((85.9, -11.3), (115.3, -11.3))
    face(south, 0, south.L, u(80.4), u(84.3) - 0.1, 'wall')
    box(south, 0, south.L, -0.3, 0.08, u(84.14), u(84.36), 'cap', skip='')
    west, east = side((85.9, -25.3), (85.9, -11.3)), side((115.3, -11.3), (115.3, -25.3))
    g = seen(west, 6)
    panels(west, 84.3, [(4.5, 7.7, g, g + 3.3)])
    roll_door(west, 4.5, 7.7, g, g + 3.3, mat='door', line='joint', wall_mat='wall')
    g = seen(east, 7) + 0.05
    panels(east, 84.3, [(5.0, 8.8, g, g + 2.9)])
    glazing(east, 5.0, 8.8, g + 2.2, g + 2.9, 2, 1, 'frame', 'glass', 0.2, 'wall')
    glass_doors(east, 5.0, 8.8, g, 2.2, 2, 'frame', 0.2, 'wall')
    for e, d, w, l, h in ((88.2, -18.5, 2.6, 2.0, 1.8), (92.5, -21.5, 1.4, 1.4, 0.7), (100.5, -17.8, 3.6, 2.0, 1.9), (103.8, -20.0, 1.6, 1.4, 1.4),
                          (109.0, -15.0, 2.0, 1.8, 0.9), (96.5, -14.2, 7.0, 0.7, 0.6)):
        gear(e, d, w, l, 83.5, h)
    finish('research_park_one_link', MATS, __file__, high=7.0, floor=0.0)


def hall():
    block([(85.8, -62.3), (116.0, -62.3), (116.0, -25.3), (85.8, -25.3)], 86.1, 85.2)
    south = side((85.8, -25.3), (116.0, -25.3))
    face(south, 0, south.L, u(83.4), u(86.1) - 0.1, 'wall')
    box(south, 0, south.L, -0.3, 0.08, u(85.94), u(86.16), 'cap', skip='')
    west = side((85.8, -62.3), (85.8, -25.3))
    g = seen(west, 30)
    panels(west, 86.1, [(28.0, 31.6, g, g + 3.8), (20.0, 21.1, seen(west, 20), seen(west, 20) + 2.15)])
    roll_door(west, 28.0, 31.6, g, g + 3.8, mat='door', line='joint', wall_mat='wall')
    solid_door(west, 20.0, 21.1, seen(west, 20), 2.15, mat='door', wall_mat='wall')
    panels(side((116.0, -62.3), (85.8, -62.3)), 86.1)
    east = side((116.0, -25.3), (116.0, -62.3))
    panels(east, 86.1, [(8.0, 9.1, seen(east, 8), seen(east, 8) + 2.15)])
    solid_door(east, 8.0, 9.1, seen(east, 8), 2.15, mat='door', wall_mat='wall')
    for s in (4.0, 13.0, 22.0, 31.0): tube(east.at(s, 0.12), 0.09, foot(east), u(85.7), 'joint', n=6, top=False)
    gear(92.3, -29.3, 10.0, 4.0, 85.2, 3.1, 'dark')
    for e, d, w, l, h in ((106.0, -54.0, 1.8, 2.6, 1.2), (113.0, -56.5, 2.0, 1.8, 1.0), (112.0, -41.0, 2.2, 2.0, 1.0), (110.0, -28.8, 1.8, 1.8, 1.3),
                          (96.0, -42.0, 3.6, 1.6, 0.35), (106.0, -42.0, 3.6, 1.6, 0.35), (96.0, -34.0, 3.6, 1.6, 0.35), (106.0, -34.0, 3.6, 1.6, 0.35)):
        gear(e, d, w, l, 85.2, h)
    finish('research_park_one_hall', MATS, __file__, high=8.0, floor=0.0)


{'main': main, 'link': link, 'hall': hall}[PART]()
