# Builds the Gannon-Goldsworthy Halls on WSU's south campus for Pullman Live (decision 0313).
#
# Two halls of 1961 joined by a lounge. Heights and edges are the 2024 lidar survey's own points: Gannon's roof at
# 88.4 and its lift tower at 90.4, Goldsworthy's three metres lower because the hill falls, the lounge's roof folded in
# ten ridges 3.36 m apart. The university's floor plans give the bays: sixteen a side, two of them (the bathrooms)
# behind upright slats, eleven rooms on one hand and three on the other, the other way round on the other side.
# Two of the university's photos (Goldsworthy from the south-west, Gannon from the south-east) give the rest: six rows
# of window ribbons, tan panels between white posts, white end walls with sunk joints, one small window a floor at
# Gannon's end stair, the glazed ground floor under Goldsworthy, the brick chimney stacks by the towers.
# Estimates: both north walls (from the plans only), the lounge's doors and windows, the doors at the ends.
#
# usage: python -I gannon_goldsworthy.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 1081,361 --grid 2 --margin 14 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/gannon_goldsworthy.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(1081.93, 361.76, 64.21)
MATS = {
    'tan': ('trim', rgb(255, 224, 194)),
    'slat': ('trim', rgb(240, 200, 166)),
    'gap': ('trim', rgb(146, 104, 80)),
    'white': ('trim', rgb(255, 250, 238)),
    'end': ('trim', rgb(255, 250, 238)),
    'joint': ('trim', rgb(196, 188, 170)),
    'cap': ('trim', rgb(244, 236, 220)),
    'cap2': ('trim', rgb(214, 200, 180)),
    'back': ('trim', rgb(196, 186, 170)),
    'flat': ('flat_roof', rgb(96, 98, 104)),
    'fold': ('shingle', rgb(226, 226, 220)),
    'fold2': ('shingle', rgb(196, 200, 200)),
    'stack': ('brick', rgb(168, 96, 72)),
    'kit': ('iron', rgb(170, 170, 164)),
    'line': ('iron', rgb(84, 82, 80)),
    'frame': ('trim', rgb(236, 236, 230)),
    'dark': ('iron', rgb(66, 58, 54)),
    'door': ('trim', rgb(96, 70, 58)),
    'curtain': ('glass', rgb(232, 236, 232)),
    'glass': ('glass', rgb(86, 112, 126)),
    'glass_dark': ('glass', rgb(48, 64, 76)),
    'light': ('lamp', rgb(255, 236, 196)),
}
P = turned(1085.8, 331.5, 4.03)          # east along the halls and south, from Gannon's north-west corner
FLOOR = 2.80                             # from one row of windows to the next
WIN = 1.34


def rooms(p, q, kinds, eaves, glazed=(), doors=()):
    """A long side of sixteen bays: `kinds` says for each bay whether it has rooms (r) or slats (s)."""
    sd = Side(P(*p), P(*q))
    n, w = len(kinds), sd.L / len(kinds)
    f = foot(sd)
    rows = [eaves - 1.02 - FLOOR * k for k in range(6)]
    runs, k = [], 0
    while k < n:                          # neighbouring bays of rooms share their ribbons
        j = k
        while j < n and kinds[j] == kinds[k]: j += 1
        if kinds[k] == 'r': runs.append((k, j))
        k = j
    holes = [(a * w, b * w, t - WIN, t) for a, b in runs for t in rows]
    low = rows[-1] - WIN - 1.35
    shop = [(k * w, (k + 1) * w, max(seen(sd, (k + 0.5) * w) + 0.35, f), low) for k in glazed if low - seen(sd, (k + 0.5) * w) > 1.6]
    ways = [(k * w + 0.5, (k + 1) * w - 0.4, seen(sd, (k + 0.5) * w), seen(sd, (k + 0.5) * w) + 2.2) for k in doors]
    holed(sd, f, eaves - 0.3, holes + shop + ways, 'tan', step=14, lifts=False)
    for a, b in runs:
        for t in rows:
            ribbon(sd, a * w, b * w, t - WIN, t, b - a, 'white', depth=0.18, curtain='curtain', every=5)
            LIT[0] += 1
    for a, b, z0, z1 in shop:
        opening(sd, a, b, z0, z1, 0.9, 'gap')
        face(sd, a, b, z0, z1, pick(3), -0.9)
        upright(sd, (a + b) / 2, z0, z1, 'dark', 0.09, -0.86)
        line(sd, a, b, z0 + (z1 - z0) * 0.68, 'dark', 0.09, -0.86)
    for a, b, z0, z1 in ways:
        opening(sd, a, b, z0, z1, 1.2, 'gap')
        face(sd, a, b, z0, z1, 'dark', -1.2)
        face(sd, a + 0.9, b - 0.7, z0, z1 - 0.15, 'door', -1.15)
    for k in range(n):
        if kinds[k] != 's': continue
        a, z0 = k * w, min(seen(sd, k * w), seen(sd, (k + 1) * w)) + 0.7
        face(sd, a, a + w, z0, eaves - 0.75, 'gap', 0.02)
        for i in range(7):
            s = a + w * (i + 0.7) / 7.4
            box(sd, s - 0.1, s + 0.1, 0.02, 0.2, z0, eaves - 0.75, 'slat', skip='KTB')
    for k in range(n + 1):               # the posts
        s = min(max(k * w, 0.16), sd.L - 0.16)
        box(sd, s - 0.16, s + 0.16, 0, 0.3, seen(sd, s) - 0.5, eaves - 0.3, 'white', skip='KTB')
    return sd


def plain(p, q, top, levels, ups=(), windows=(), mat='end'):
    """A white end wall with its sunk joints, and perhaps a small window on each floor."""
    sd = Side(P(*p), P(*q))
    f = foot(sd)
    holed(sd, f, top - 0.3, windows, mat, step=14, lifts=False)
    for w in windows:
        window(sd, *w, 1, 3, mat, 'line', 0.12, 0.07)
    z0 = min(seen(sd, 0), seen(sd, sd.L))
    for z in levels:
        if z > z0 + 0.5: line(sd, 0, sd.L, z, w=0.07)
    for u in ups:
        upright(sd, sd.L * u, z0, top - 0.4, w=0.07)
    return sd


def lid(points, top):
    flat([P(*p) for p in points], top, top - 0.35, 'cap', 'back', 'flat', w=0.4, over=0.32, lip=0.62)


# ---- Gannon Hall ----
A = up(88.5)
JA = [A - 0.75 - FLOOR * k for k in range(7)]
rooms((0.35, 13.7), (53.7, 13.7), 'r' * 11 + 'ss' + 'rrr', A, doors=(3, 4))
rooms((53.7, 0.0), (0.35, 0.0), 'r' * 11 + 'ss' + 'rrr', A)
plain((53.7, 13.7), (53.7, 9.65), A, JA[1::1])
plain((53.7, 9.65), (57.0, 9.65), A, JA[1::1])
slits = [(5.6, 6.5, A - 1.9 - FLOOR * k - 0.95, A - 1.9 - FLOOR * k + 0.55) for k in range(5)]
plain((57.0, 9.65), (57.0, 0.0), A, JA[1::1], (0.33, 0.8), slits)
plain((57.0, 0.0), (53.7, 0.0), A, JA[1::1])
lid([(0.35, 13.7), (53.7, 13.7), (53.7, 9.65), (57.0, 9.65), (57.0, 0.0), (0.35, 0.0)], A)
# The low store by the end stair, with its vent.
sd = Side(P(53.7, 13.6), P(57.4, 13.6))
z = up(74.45)
for a, b in (((53.7, 13.6), (57.4, 13.6)), ((57.4, 13.6), (57.4, 9.65))):
    s = Side(P(*a), P(*b))
    holed(s, foot(s), z - 0.2, (), 'end', lifts=False)
flat([P(53.6, 13.6), P(57.4, 13.6), P(57.4, 9.5), P(53.6, 9.5)], z, z - 0.15, 'cap', 'back', 'flat', w=0.25, over=0.15, lip=0.3)
louvre(sd, 1.1, 2.3, z - 1.25, z - 0.55)
# Its lift tower.
B = up(90.55)
JB = [B - 2.8 - FLOOR * k for k in range(7)]
plain((-3.6, 13.1), (0.35, 13.1), B, JB)
plain((0.35, 13.1), (0.35, 2.0), B, ())
plain((0.35, 2.0), (-3.6, 2.0), B, JB)
plain((-3.6, 2.0), (-3.6, 13.1), B, JB, (0.5,))
lid([(-3.6, 13.1), (0.35, 13.1), (0.35, 2.0), (-3.6, 2.0)], B)

# ---- Goldsworthy Hall ----
C = up(85.45)
JC = [C - 0.75 - FLOOR * k for k in range(8)]
rooms((-57.1, 56.6), (-3.4, 56.6), 'r' * 11 + 'ss' + 'rrr', C, glazed=range(3, 10), doors=(10,))
rooms((-3.4, 43.3), (-57.1, 43.3), 'r' * 11 + 'ss' + 'rrr', C)
plain((-57.1, 43.3), (-60.4, 43.3), C, JC[1:])
ends = [(5.9, 6.8, C - 1.9 - FLOOR * k - 0.95, C - 1.9 - FLOOR * k + 0.55) for k in range(6)]
plain((-60.4, 43.3), (-60.4, 53.2), C, JC[1:], (0.33, 0.8), ends)
plain((-60.4, 53.2), (-57.1, 53.2), C, JC[1:])
plain((-57.1, 53.2), (-57.1, 56.6), C, JC[1:])
plain((-3.4, 56.6), (-3.4, 54.0), C, ())
lid([(-57.1, 56.6), (-3.4, 56.6), (-3.4, 43.3), (-60.4, 43.3), (-60.4, 53.2), (-57.1, 53.2)], C)
D = up(87.5)
JD = [D - 2.8 - FLOOR * k for k in range(7)]
sd = plain((-3.4, 54.0), (0.2, 54.0), D, JD)
plain((0.2, 54.0), (0.2, 43.3), D, JD, (0.5,))
plain((0.2, 43.3), (-3.4, 43.3), D, JD)
plain((-3.4, 43.3), (-3.4, 54.0), D, ())
lid([(-3.4, 54.0), (0.2, 54.0), (0.2, 43.3), (-3.4, 43.3)], D)

# ---- What stands on the roofs: the air handlers behind their screens and the brick stacks ----
for e0, e1, d0, d1, z in ((9.9, 17.1, 1.9, 6.4, A), (36.8, 43.6, 8.0, 11.4, A), (-46.8, -39.9, 44.7, 49.3, C), (-20.6, -14.6, 51.0, 55.2, C)):
    crate(P, e0, e1, d0, d1, z - 0.4, z + 1.15, 'end', 'kit')
    crate(P, e0 + 0.5, (e0 + e1) / 2 - 0.3, d0 + 0.5, d1 - 0.5, z + 1.1, z + 1.5, 'line')
crate(P, 54.6, 55.7, 4.6, 5.7, A - 0.4, A + 0.85, 'stack', 'dark')
crate(P, -59.4, -58.3, 47.6, 48.7, C - 0.4, C + 0.85, 'stack', 'dark')

# ---- The lounge between them, under its folded roof ----
RIDGE, VALLEY = up(74.95), up(74.02)
S0 = -18.25


def fold(e):
    k = ((e - S0) / 3.36) % 1.0
    return VALLEY + (RIDGE - VALLEY) * abs(2 * k - 1)


def folded(e0, e1, d0, d1):
    """The folded roof over one block, with its thick white zigzag edge at both ends."""
    cuts = sorted({e0, e1} | {S0 + 1.68 * k for k in range(-4, 24) if e0 < S0 + 1.68 * k < e1})
    for a, b in zip(cuts, cuts[1:]):
        za, zb = fold(a), fold(b)
        poly([(*P(a, d1), za), (*P(b, d1), zb), (*P(b, d0), zb), (*P(a, d0), za)], 'fold' if zb > za else 'fold2')
        for d, flip in ((d1, 1), (d0, 0)):
            q = [(*P(a, d), za - 0.34), (*P(b, d), zb - 0.34), (*P(b, d), zb), (*P(a, d), za)]
            poly(q if flip else q[::-1], 'cap')
    for e, flip in ((e0, 0), (e1, 1)):
        q = [(*P(e, d1), fold(e) - 0.34), (*P(e, d0), fold(e) - 0.34), (*P(e, d0), fold(e)), (*P(e, d1), fold(e))]
        poly(q if flip else q[::-1], 'cap')


folded(-20.0, 13.9 - 13.1, 12.4, 33.9)
folded(-5.35, 0.8, 33.9, 43.3)
folded(0.8, 15.2, 21.6, 44.4)


def lounge(p, q, windows=(), doors=()):
    """A tan wall of the lounge with a strip of small windows under the eaves, up to the folds."""
    sd = Side(P(*p), P(*q))
    ways = [(a, b, seen(sd, (a + b) / 2) + 0.05, seen(sd, (a + b) / 2) + 2.3) for a, b in doors]
    top = VALLEY - 0.02
    holed(sd, foot(sd), top - 0.3, list(windows) + ways, 'tan', lifts=False)
    fr = lambda s: P(*p)[0]
    e0, e1, d0, d1 = p[0], q[0], p[1], q[1]
    if abs(e1 - e0) > 0.5:                # under the folds
        lo, hi = min(e0, e1), max(e0, e1)
        cuts = sorted({lo, hi} | {S0 + 1.68 * k for k in range(-4, 24) if lo < S0 + 1.68 * k < hi})
        for a, b in zip(cuts, cuts[1:]):
            pts = [(*P(a, d0), top - 0.3), (*P(b, d0), top - 0.3), (*P(b, d0), fold(b) - 0.3), (*P(a, d0), fold(a) - 0.3)]
            poly(pts if e1 > e0 else pts[::-1], 'tan')
    else:
        face(sd, 0, sd.L, top - 0.3, fold(e0) - 0.3, 'tan')
    for a, b, z0, z1 in windows:
        window(sd, a, b, z0, z1, max(1, round((b - a) / 1.3)), 1, 'white', 'frame', 0.14, 0.08)
    for a, b, z0, z1 in ways:
        glass_doors(sd, a, b, z0, z1 - z0, 1, 'dark', 0.14, 'white')
    return sd


T = VALLEY - 0.75
hi_ = lambda a, b: (a, b, T - 0.7, T)
tall = lambda a, b: (a, b, up(70.6), T)
lounge((-3.6, 13.0), (-19.5, 13.0), [tall(2.0, 5.3), tall(6.0, 9.3), tall(10.0, 13.3)])
lounge((-19.5, 13.0), (-19.5, 33.4), [tall(1.2 + 3.9 * k, 4.4 + 3.9 * k) for k in range(5)])
lounge((-19.5, 33.4), (-5.0, 33.4), [hi_(1.5, 6.0)], [(9.5, 11.5)])
lounge((-5.0, 33.4), (-5.0, 43.3), [tall(2.4, 5.6)])
lounge((0.8, 43.9), (14.7, 43.9), [hi_(1.2, 5.2), hi_(8.6, 12.6)])
lounge((14.7, 43.9), (14.7, 22.0), [hi_(1.5, 5.4), hi_(8.4, 12.4)], [(15.0, 17.0)])
lounge((14.7, 22.0), (0.8, 22.0), [hi_(1.2, 5.0), hi_(8.0, 11.8)])
lounge((0.8, 22.0), (0.8, 13.7), [hi_(1.0, 3.8)], [(5.2, 7.0)])
# The low entry roof in the corner towards the street, on posts.
roof([P(-10.6, 38.9), P(-4.9, 38.9), P(-4.9, 33.3), P(-10.6, 33.3)], lambda x, y: up(69.8), 0.4, 'flat', 'cap2', 'white')
for e, d in ((-10.2, 38.5), (-10.2, 34.2)):
    p = P(e, d)
    tube(p, 0.16, ground(*p) - 0.4, up(69.45), 'white', n=6, top=False)

finish('gannon_goldsworthy', MATS, __file__, high=16.0, floor=0.0)
