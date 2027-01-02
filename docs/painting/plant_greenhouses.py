# Builds WSU's plant sciences greenhouses on Grimes Way for Pullman Live (decision 0365), in two models: `west`, the
# seven houses opposite the PACCAR building and the Agronomy Seed House, and `east`, the five beyond Alumni Way.
#
# Every house's place, width, eaves and ridge is measured from the 2024 lidar survey, and so are the long white
# headhouses behind them, which step up the hill. The looks follow three photos taken from Observatory Hill in September
# 2018 (WSU Buildings and Landscapes, WSU Libraries): pale milky panes between thin white bars, a low white wall at the
# foot, a white door in the middle of each street end, caged fans on some ridges, tan coolers on legs along the sides,
# and one house at the west group's east end with clear glass. The grey metal house and the brown roof are from the air.
# Estimates: the headhouses' north side, which no photo shows, and the doors on the houses the trees hide.
#
# usage: python -I plant_greenhouses.py <ground.json> <out.blend> <out.glb> west|east
#   ground.json from node tools/landmark-footprint.mjs --at 1714,90 (west) or --at 1831,95 (east)
#   --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/plant_greenhouses_<west|east>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

WEST = sys.argv[-1].endswith('west')
MIDDLE = (1715.03, 104.76) if WEST else (1832.79, 111.79)
place(*MIDDLE, 82.23 if WEST else 85.08)
MATS = {
    'pane': ('trim', rgb(224, 234, 228)),
    'pane2': ('trim', rgb(210, 226, 220)),
    'pane3': ('trim', rgb(234, 240, 232)),
    'bar': ('trim', rgb(248, 248, 242)),
    'base': ('trim', rgb(236, 234, 224)),
    'wall': ('siding', rgb(240, 238, 228)),
    'cap': ('trim', rgb(250, 248, 242)),
    'flat': ('flat_roof', rgb(246, 244, 238)),
    'metal': ('siding', rgb(206, 212, 212)),
    'metalroof': ('flat_roof', rgb(188, 198, 202)),
    'tan': ('shingle', rgb(190, 158, 128)),
    'cooler': ('trim', rgb(214, 198, 170)),
    'slat': ('trim', rgb(168, 150, 126)),
    'leg': ('iron', rgb(150, 156, 156)),
    'fan': ('trim', rgb(238, 240, 238)),
    'door': ('trim', rgb(226, 230, 226)),
    'frame': ('trim', rgb(150, 158, 158)),
    'kit': ('iron', rgb(178, 182, 180)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(58, 76, 82)),
}
u = up
T = turned(*MIDDLE, 3.58)                             # e along the headhouse, d out towards Grimes Way
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
TINTS = ('pane', 'pane2', 'pane', 'pane3')


def house(e0, e1, d0, d1, eave, ridge, top, kind='pale', door=True, fans=(), brown=None, seed=0):
    """A greenhouse: glazed sides and ends between white bars, with its ridge running out from the headhouse, whose
    roof is at `top`."""
    m, L = (e0 + e1) / 2, d1 - d0
    metal = kind == 'metal'
    low, high = u(eave), u(ridge)
    n = max(3, round(L / 2.6))
    cuts = [d0 + L * k / n for k in range(n + 1)]
    for side, (ea, eb) in enumerate(((e0, m), (m, e1))):
        za, zb = (low, high) if side == 0 else (high, low)
        def on(e, lift=0.0): return za + (zb - za) * (e - ea) / (eb - ea) + lift
        def slab(da, db, a, b, mat, lift=0.0):
            quad((*T(a, db), on(a, lift)), (*T(b, db), on(b, lift)), (*T(b, da), on(b, lift)), (*T(a, da), on(a, lift)), mat)
        for k, (da, db) in enumerate(zip(cuts, cuts[1:])):
            solid = metal or (brown is not None and (da + db) / 2 < brown)
            slab(da, db, ea, eb, ('metalroof' if metal else 'tan') if solid else TINTS[(k * 3 + side + seed) % 4])
            if k and not solid: slab(da - 0.05, da + 0.05, ea, eb, 'bar', 0.03)
        if not metal:
            half = (ea + eb) / 2
            slab(max(d0, brown or d0), d1, half - 0.05, half + 0.05, 'bar', 0.035)
    # the ridge cap and the gutters
    for a, b in ((m - 0.16, m), (m, m + 0.16)):
        za, zb = (high - 0.02, high + 0.09) if a < m else (high + 0.09, high - 0.02)
        quad((*T(a, d1 + 0.05), za), (*T(b, d1 + 0.05), zb), (*T(b, d0), zb), (*T(a, d0), za), 'kit' if metal else 'bar')
    for sd in (S(e0, d0, e0, d1), S(e1, d1, e1, d0)):
        g = seen(sd, sd.L / 2, 0.3)
        box(sd, 0, sd.L, 0, 0.14, low - 0.16, low + 0.02, 'bar', skip='KB')
        if metal:
            face(sd, 0, sd.L, foot(sd), low, 'metal')
            continue
        face(sd, 0, sd.L, foot(sd), g + 0.65, 'base')
        for k in range(n):
            a, b = sd.L * k / n, sd.L * (k + 1) / n
            face(sd, a, b, g + 0.65, low, TINTS[(k + seed) % 4])
            if k: face(sd, a - 0.05, a + 0.05, g + 0.65, low - 0.1, 'bar', 0.03)
        face(sd, 0, sd.L, g + 0.6, g + 0.72, 'bar', 0.04)
    # the street end, and the end that stands up over the headhouse's roof
    sd = S(e0, d1, e1, d1)
    w, c = sd.L, sd.L / 2
    rise = lambda s: low + (high - low) * (1 - abs(s - c) / c)
    g = seen(sd, c, 0.3)
    skin = 'metal' if metal else 'glass_dark' if kind == 'clear' else 'pane'
    face(sd, 0, w, foot(sd), g + 0.65, 'metal' if metal else 'base')
    shape(sd, 0, 0, [(0, g + 0.65), (w, g + 0.65), (w, low), (c, high), (0, low)], skin)
    if not metal:
        count = 8
        for k in range(1, count):
            s = w * k / count
            if door and abs(s - c) < 0.3:
                face(sd, s - 0.04, s + 0.04, g + 2.2, rise(s) - 0.05, 'bar', 0.03)
                continue
            face(sd, s - 0.04, s + 0.04, g + 0.65, rise(s) - 0.05, 'bar', 0.03)
        for z in (g + 0.62, (g + 0.65 + low) / 2, low - 0.05): face(sd, 0, w, z, z + 0.08, 'bar', 0.04)
    for a, b in ((0, c), (c, w)):
        quad((*sd.at(a, 0.05), rise(a) - 0.16), (*sd.at(b, 0.05), rise(b) - 0.16), (*sd.at(b, 0.05), rise(b) + 0.03), (*sd.at(a, 0.05), rise(a) + 0.03), 'kit' if metal else 'bar')
    if door:
        box(sd, c - 0.62, c + 0.62, 0, 0.1, g - 0.1, g + 2.25, 'bar', skip='KB')
        face(sd, c - 0.5, c + 0.5, g - 0.05, g + 2.13, 'door', 0.12)
        for z in (1.2, 1.65): face(sd, c - 0.32, c + 0.32, g + z, g + z + 0.38, 'glass', 0.135)
    back = S(e1, d0, e0, d0)
    shape(back, 0, 0, [(0, u(top) - 0.1), (w, u(top) - 0.1), (w, low), (c, high), (0, low)], 'metal' if metal else 'pane3' if brown is None else 'cap')
    # caged fans on the ridge
    for d in fans:
        for e in (m - 0.5, m + 0.5):
            tube(T(e, d), 0.42, high - 0.5, high + 0.35, 'fan', n=7, top=False)
            tube(T(e, d), 0.58, high + 0.35, high + 0.55, 'fan', n=7, r1=0.3)
        box(S(m - 1.3, d + 0.75, m + 1.3, d + 0.75), 0, 2.6, -1.5, 0, high + 0.02, high + 0.08, 'leg', skip='B')
        for e in (m - 1.25, m + 1.25):
            for o in (-0.7, 0.7): tube(T(e, d + o), 0.035, high - 0.5, high + 0.95, 'leg', n=3, top=False)
        for o in (-0.7, 0.7): face(S(m - 1.25, d + o, m + 1.25, d + o), 0, 2.5, high + 0.88, high + 0.95, 'leg')


def cooler(e, d, out, h=1.45, size=1.0, legs=0.35, wall=None):
    """A tan cooler on its legs, `out` being the side its slats face (1 east, -1 west)."""
    x, y = T(e, d)
    g = ground(x, y) if wall is None else u(wall)
    a = size / 2
    for de in (-a + 0.08, a - 0.08):
        if legs: tube(T(e + de, d), 0.05, g - 0.1, g + legs, 'leg', n=3, top=False)
    crate(T, e - a, e + a, d - a, d + a, g + legs, g + h, 'cooler')
    sd = S(e + a, d + a, e + a, d - a) if out > 0 else S(e - a, d - a, e - a, d + a)
    for z in (0.3, 0.55, 0.8):
        if legs + z < h - 0.08: face(sd, 0.1, sd.L - 0.1, g + legs + z - 0.1, g + legs + z + 0.03, 'slat', 0.02)


def head(parts, holes=()):
    """The long white headhouse: pieces (e0, e1, d0, d1, roof height) stepping up the hill."""
    for k, (e0, e1, d0, d1, top) in enumerate(parts):
        flat([T(e0, d0), T(e1, d0), T(e1, d1), T(e0, d1)], u(top), u(top) - 0.12, 'cap', 'cap', 'flat', w=0.3, over=0.1, lip=0.3)
        for sd in (S(e0, d1, e1, d1), S(e1, d0, e0, d0)):
            holed(sd, foot(sd), u(top) - 0.28, [], 'wall', step=12)
        face(S(e0, d0, e0, d1), 0, d1 - d0, foot(S(e0, d0, e0, d1)), u(top) - 0.28, 'wall')
        face(S(e1, d1, e1, d0), 0, d1 - d0, foot(S(e1, d1, e1, d0)), u(top) - 0.28, 'wall')


def openings(sd, doors=(), wins=()):
    for s in doors:
        g = seen(sd, s, 0.3)
        box(sd, s - 0.6, s + 0.6, 0, 0.06, g - 0.1, g + 2.2, 'cap', skip='KB')
        face(sd, s - 0.48, s + 0.48, g - 0.05, g + 2.08, 'door', 0.08)
        face(sd, s - 0.28, s + 0.28, g + 1.2, g + 1.85, 'glass', 0.095)
    for s, z, w, h in wins:
        box(sd, s - w / 2 - 0.1, s + w / 2 + 0.1, 0, 0.06, z - 0.1, z + h + 0.1, 'cap', skip='K')
        face(sd, s - w / 2, s + w / 2, z, z + h, pick(3), 0.07)
        face(sd, s - 0.03, s + 0.03, z, z + h, 'frame', 0.08)


if WEST:
    head([(-51.5, -40.3, -19.1, -6.5, 85.1), (-40.3, -7.9, -19.1, -12.6, 85.1), (-7.9, 52.0, -19.1, -12.6, 86.38), (52.0, 70.5, -19.1, -12.6, 87.75)])
    house(-39.8, -30.0, -13.3, 17.9, 84.65, 87.0, 85.1, fans=(-9.3, -1.7, 6.2, 13.7), seed=0)
    house(-29.2, -19.4, -13.3, 18.1, 84.65, 87.0, 85.1, fans=(-9.3, -1.7, 6.0, 13.8), seed=1)
    house(-17.8, -8.3, -13.3, 17.6, 84.65, 87.0, 85.1, kind='metal')
    house(-6.0, 5.2, -13.0, 18.3, 85.8, 88.75, 86.38, fans=(-9.6, -2.0), seed=2)
    house(7.4, 18.5, -13.0, 18.3, 85.85, 88.5, 86.38, seed=3)
    house(33.9, 45.2, -13.0, 18.6, 85.7, 88.5, 86.38, fans=(3.0, 9.0), seed=1)
    house(55.7, 67.2, -13.0, 18.6, 87.05, 89.9, 87.75, kind='clear', seed=0)
    for d in (0.6, 10.8):
        cooler(32.9, d, -1)
        cooler(46.3, d, 1)
    for d in (-11.5, -8.5, -4.5, -0.5, 3.2, 7.2, 11.6, 14.4): cooler(54.6, d, -1)
    for d in (-9, -3, 3, 9, 15): cooler(6.25, d, 1, h=1.9, legs=1.05, size=0.9)
    yard = S(18.5, -12.6, 33.9, -12.6)
    openings(yard, (3.2, 10.6), [(6.4, u(84.9), 1.3, 0.8), (13.2, u(84.9), 0.9, 0.7)])
    openings(S(45.2, -12.6, 55.7, -12.6), (2.5,), [(5.6, u(85.1), 1.2, 0.7)])
    openings(S(-51.5, -6.5, -40.3, -6.5), (8.6,), [(3.0, u(83.6), 1.4, 0.8)])
    openings(S(-51.5, -19.1, -51.5, -6.5), (), [(3.2, u(83.6), 1.2, 0.8), (8.2, u(83.6), 1.2, 0.8)])
    north = S(70.5, -19.1, -51.5, -19.1)
    openings(north, (9, 27, 44, 61, 86, 104), [])
    for e, d in ((-45, -12), (-25, -16.5), (2, -16.4), (22, -16.6), (29, -15.8), (48, -16.2), (62, -16.4)):
        tube(T(e, d), 0.3, u(84.9 if e < -8 else 86.2 if e < 52 else 87.5), u(85.7 if e < -8 else 87.0 if e < 52 else 88.3), 'kit', n=7)
else:
    head([(-32.5, 5.8, -18.8, -12.6, 89.6), (5.8, 31.6, -18.8, -12.6, 90.75), (31.6, 45.0, -18.8, -12.6, 91.25)])
    house(-30.9, -19.4, -16.6, 1.9, 88.0, 90.7, 88.0, brown=-9.0, seed=0)
    house(-16.9, -8.3, -13.2, 18.7, 89.2, 91.1, 89.6, seed=1)
    house(-6.3, 1.6, -13.2, -4.8, 89.2, 91.1, 89.6, seed=2)
    house(5.9, 16.5, -13.0, 18.7, 90.55, 93.1, 90.75, seed=3)
    house(32.3, 44.6, -13.0, 18.5, 90.05, 93.25, 91.25, seed=1)
    # the low glazed aisle along the fourth house
    aisle = lambda x, y: u(89.3)
    sd = S(4.5, -12.6, 4.5, 18.6)
    g = seen(sd, sd.L / 2, 0.3)
    face(sd, 0, sd.L, foot(sd), g + 0.65, 'base')
    for k in range(12):
        a, b = sd.L * k / 12, sd.L * (k + 1) / 12
        face(sd, a, b, g + 0.65, u(89.1), TINTS[k % 4])
        if k: face(sd, a - 0.05, a + 0.05, g + 0.65, u(89.1), 'bar', 0.03)
        p, q = -12.6 + a, -12.6 + b
        quad((*T(4.5, q), u(89.1)), (*T(5.9, q), u(89.8)), (*T(5.9, p), u(89.8)), (*T(4.5, p), u(89.1)), TINTS[(k + 2) % 4])
    end = S(4.5, 18.6, 5.9, 18.6)
    shape(end, 0, 0, [(0, foot(end)), (end.L, foot(end)), (end.L, u(89.8)), (0, u(89.1))], 'pane')
    # the two stores in the yard, and the coolers
    crate(T, 20.2, 24.8, -12.4, -7.6, u(87.6), u(90.4), 'wall', 'cap')
    crate(T, 25.3, 29.9, -11.3, -7.7, u(87.6), u(91.0), 'metal', 'metalroof')
    openings(S(20.2, -7.6, 24.8, -7.6), (2.3,))
    openings(S(25.3, -7.7, 29.9, -7.7), (2.3,))
    for d in (-4.8, -1.5, 2.2, 6.0, 9.6, 13.2): cooler(31.1, d, -1, h=1.3)
    for d in (-10, -4, 2, 8, 14): cooler(17.4, d, 1, h=1.5)
    for d in (-9.0, -4.0): cooler(-18.3, d, 1, h=1.5)
    for e, d, w in ((25.6, -2.4, 3.4), (26.4, 1.6, 3.0), (26.8, 5.2, 3.2), (26.2, 11.0, 2.8)):
        crate(T, e, e + w, d, d + 1.3, u(87.6), u(88.95), 'kit')
    openings(S(1.6, -12.6, 5.8, -12.6), (1.4,))
    openings(S(-32.5, -18.8, -32.5, -12.6), (), [(3.0, u(87.6), 1.3, 0.8)])
    openings(S(16.5, -12.6, 31.6, -12.6), (1.9,), [(14.4, u(89.0), 0.8, 0.7)])
    openings(S(45.0, -18.8, -32.5, -18.8), (6, 22, 38, 52, 68), [])
    for e, d, top in ((-28, -17.6, 89.5), (-12, -16.5, 89.5), (0, -16.4, 89.5), (14, -16.6, 90.6), (25, -16.2, 90.6), (38, -16.4, 91.1)):
        tube(T(e, d), 0.3, u(top), u(top) + 0.8, 'kit', n=7)

finish('plant_greenhouses_west' if WEST else 'plant_greenhouses_east', MATS, __file__, high=8.0, floor=0.0)
