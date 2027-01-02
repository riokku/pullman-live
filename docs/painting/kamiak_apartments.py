# Builds the Kamiak Apartments, WSU's two-storey white blocks above NE Valley Road, for Pullman Live (decision 0368):
# thirteen blocks in twenty-one pieces, of two kinds.
#
# From the 2024 lidar survey's own points: each block's ridge, its height, its very shallow pitch and eaves, and the
# small roofs of the stairs. From the photo on the university housing page: white boards, blank end walls, pale roofs,
# the open galleries with grey slatted railings and thin steel posts, grey doors, white windows, and the white stair
# boxes on concrete piers with a tall grey screen. From its floor plans: a shallow block has two 2-bedroom flats a
# floor behind one gallery, a deep one 1-bedroom flats back to back with a gallery on both sides; every window and door.
# Estimates: which way round each pair of flats is, the stairs' doorways, and the back windows' sizes.
#
# usage: python -I kamiak_apartments.py <ground.json> <out.blend> <out.glb> <piece: 1 to 21> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs --at <x,z> --grid 2 --margin 12 --around --json; x and z are that
#   piece's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/kamiak_apartments_1.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *
import village_kit

WHICH, SEAT, X0, Z0 = int(ARGS[3]), *map(float, ARGS[4:7])
MATS = {
    'boards': ('trim', rgb(238, 238, 236)),
    'line': ('trim', rgb(204, 206, 208)),
    'foot': ('trim', rgb(168, 162, 154)),
    'grey': ('trim', rgb(128, 132, 138)),
    'dark': ('trim', rgb(84, 88, 96)),
    'door': ('trim', rgb(140, 138, 134)),
    'white': ('trim', rgb(252, 251, 247)),
    'roof': ('trim', rgb(206, 206, 202)),
    'fascia': ('trim', rgb(186, 190, 194)),
    'fascia2': ('trim', rgb(186, 190, 194)),
    'under': ('trim', rgb(206, 204, 198)),
    'floor': ('stone', rgb(176, 170, 160)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
LINES.update(boards='line')
CX, CZ, ANGLE, K, T = 1200, -1070, -6.6, 0.16, 0.16
# Each ridge: a spot near its middle, how far off it the ridge runs, and its height.
RIDGES = {
    'nw': (1115, -1075, 1.95, 78.78), 'n': (1147, -1083, 1.05, 79.99), 'ne': (1177, -1070, -1.8, 79.4),
    'mid': (1141.5, -1061, -0.45, 78.21), 'e': (1187, -1052, 0.3, 77.58), 'w': (1088.5, -1054.5, -0.75, 76.97),
    'sw': (1091.5, -1035.5, 1.35, 74.51), 's1': (1111, -1044, -1.05, 75.71), 's2': (1127, -1043, -0.6, 75.76),
    'se': (1150.5, -1042, 0.75, 75.72), 'd1': (1218.7, -1056, 0.3, 78.37), 'd2': (1216.2, -1079.5, 0.6, 80.8),
    'd3': (1238.9, -1080.5, -1.05, 81.4), 'd4': (1254, -1088, -0.45, 81.41), 'd5': (1271, -1084.5, -0.9, 81.41),
    'd6': (1265, -1060.7, -0.3, 78.97),
}
# Each piece: its ridge, its ends, the sides its stairs are on (-1 uphill, 1 down) with their middles, and which ends
# run on into a neighbour's.
P = {
    1: ('nw', -99.3, -83.7, {-1: -91.8}, 'E'), 2: ('nw', -83.7, -67.7, {-1: -76.1}, 'W'),
    3: ('n', -66.7, -51.05, {1: -58.5}, 'E'), 4: ('n', -51.05, -35.2, {1: -42.8}, 'W'),
    5: ('ne', -37.8, -22.1, {1: -29.6}, 'E'), 6: ('ne', -22.1, -6.4, {1: -13.9}, 'W'),
    7: ('mid', -66.8, -51.1, {1: -58.6}, ''), 8: ('e', -22.3, -6.7, {-1: -14.9}, ''),
    9: ('w', -119.5, -103.8, {1: -111.3}, ''), 10: ('sw', -119.2, -103.5, {-1: -111.7}, ''),
    11: ('s1', -98.6, -83.2, {1: -90.5}, ''), 12: ('s2', -83.2, -67.4, {1: -74.9}, ''),
    13: ('se', -65.9, -50.1, {-1: -58.4}, 'E'), 14: ('se', -50.1, -34.3, {-1: -42.5}, 'W'),
    15: ('d1', 9.4, 24.5, {-1: 17.0, 1: 17.2}, ''), 16: ('d2', 9.7, 24.9, {-1: 17.3, 1: 17.6}, ''),
    17: ('d3', 32.0, 47.8, {-1: 39.6, 1: 39.8}, ''), 18: ('d4', 47.8, 63.3, {-1: 55.5, 1: 55.7}, ''),
    19: ('d5', 63.3, 78.4, {-1: 70.9, 1: 71.1}, ''), 20: ('d6', 48.0, 63.3, {-1: 55.7, 1: 55.9}, 'E'),
    21: ('d6', 63.3, 78.4, {-1: 70.9, 1: 71.1}, 'W'),
}
ridge, U0, U1, STAIRS, JOINED = P[WHICH]
rx, rz, off, high = RIDGES[ridge]
place(X0, Z0, SEAT)
F0 = turned(CX, CZ, ANGLE)
_a = math.radians(ANGLE)
R = -(rx - CX) * math.sin(_a) + (rz - CZ) * math.cos(_a) + off
TOP = up(high)
AXIS = F0(0, 1) - F0(0, 0)
DEEP = len(STAIRS) == 2
SIDE = next(iter(STAIRS))
at = lambda u, d: F0(u, R + d)
rule = lambda x, y: TOP - K * abs((Vector((x, y)) - at(0, 0)).dot(AXIS))
# how far from the ridge the roof, the gallery's edge and the flats' wall are, on a gallery's side and behind
EAVE, EDGE, FRONT = (8.0, 7.65, 5.35) if DEEP else (6.95, 6.6, 4.2)
BACK_EAVE, BACK = 5.1, 3.75
UPPER = TOP - K * EAVE - 2.62
LOWER = UPPER - 2.6


def span(p, q, way):
    """A wall's two ends in the order that puts its outside on side `way` of the ridge."""
    return (p, q) if way > 0 else (q, p)


def clad(p, q, over=T, rule_=None, lines=True, foot=None, floor=None):
    a, b = at(*p), at(*q)
    sd = Side(a, b)
    r = rule_ or rule
    g = floor if floor is not None else max(seen(sd, s) for s in (0.1, sd.L / 2, sd.L - 0.1)) + 0.25
    wall(a, b, r, [(99, 'boards')] if foot is not None else [(g, 'foot'), (99, 'boards')], over=over, foot=foot)
    if lines:
        head = min(r(*sd.at(s)) for s in (0, sd.L)) - over
        for z, _ in courses(g + 0.05, 'boards')[:-1:2]:
            if z + 0.04 < head:
                face(sd, 0, sd.L, z, z + 0.03, 'line', 0.015)
    return sd


def light(sd, s0, s1, z, h, cols=2):
    """A white sliding window, only as much of it as stands clear of the ground."""
    g = max(seen(sd, s0), seen(sd, s1)) + 0.1
    z, h = max(z, g), z + h - max(z, g)
    if h < 0.3:
        return
    face(sd, s0 - 0.08, s1 + 0.08, z - 0.08, z + h + 0.08, 'white', 0.03)
    w = (s1 - s0) / cols
    for k in range(cols):
        face(sd, s0 + w * k + 0.04, s0 + w * (k + 1) - 0.04, z + 0.04, z + h - 0.04, glow(), 0.045)


def slats(p, q, z, h=1.05, rows=0.5):
    """A railing of close grey upright slats."""
    sd = Side(at(*p), at(*q))
    box(sd, 0, sd.L, -0.05, 0, z + 0.06, z + h, 'grey', skip='LR')
    n = max(2, round(sd.L / rows))
    for k in range(1, n):
        s = sd.L * k / n
        face(sd, s - 0.03, s + 0.03, z + 0.08, z + h - 0.02, 'dark', 0.012)


def front(way):
    """One side with a gallery on both floors, and the stair that leads up to it."""
    sd = clad(*[(u, way * FRONT) for u in span(U0, U1, way)])
    mid = STAIRS[way]
    wide = U1 - U0
    on = lambda u: u - U0 if way > 0 else U1 - u
    f = wide / 2 / (8.23 if DEEP else 7.1)
    lower = max([LOWER] + [ground(*at(u, way * d)) + 0.06 for u in (U0 + 0.2, mid, U1 - 0.2) for d in (FRONT + 0.1, EDGE)])
    for z0, z in ((LOWER, lower), (UPPER, UPPER)):
        for m, end in ((1, U0), (-1, U1)):
            def put(a, b):
                return sorted((on(end + m * a * f), on(end + m * b * f)))
            if DEEP:
                big, way_in, small = (0.3, 2.2), (3.0, 3.9), (5.05, 6.05)
            else:
                big, way_in, small = (0.25, 1.75), (2.65, 3.6), (4.55, 5.5)
            s = put(*big)
            light(sd, *s, z0 + 0.75, 1.35, 3)
            s = put(*small)
            light(sd, *s, z0 + 1.0, 1.1)
            s = put(*way_in)
            tall = z0 + 2.08 - z
            if tall > 1.5:
                face(sd, s[0] - 0.07, s[1] + 0.07, z, z + tall + 0.07, 'white', 0.03)
                face(sd, *s, z, z + tall, 'door', 0.045)
                box(sd, s[0] - 0.35, s[0] - 0.2, 0, 0.12, z + 1.75, z + 1.95, 'dark', skip='K')
    a, b = span(U0, U1, way)
    edge = Side(at(a, way * EDGE), at(b, way * EDGE))
    low = min(ground(*edge.at(s)) for s in (0, edge.L / 2, edge.L)) - 0.4
    box(edge, 0, edge.L, FRONT - EDGE, 0, low, lower, 'foot', skip='KB')
    box(edge, 0, edge.L, FRONT - EDGE, 0, UPPER - 0.24, UPPER, 'white', skip='K')
    # railings: along the edge either side of the stair, and across the open ends
    half = 1.75
    gaps = ((U0, mid - half), (mid + half, U1))
    for p, q in gaps:
        slats(*[(u, way * EDGE) for u in span(p, q, way)], UPPER)
    for u, k, face_ in ((U0, 'W', -1), (U1, 'E', 1)):
        if k not in JOINED:
            ends = (way * FRONT, way * EDGE)
            ends = ends if (way < 0) == (face_ > 0) else ends[::-1]
            order = sorted(ends, reverse=face_ > 0)
            slats((u, order[0]), (u, order[1]), UPPER)
    for p, q in gaps:
        e = Side(*[at(u, way * EDGE) for u in span(p, q, way)])
        drop = lower - min(ground(*e.at(s, 0.3)) for s in (0.2, e.L - 0.2))
        if drop > 0.55:
            village_kit.bars(e, 0, e.L, lower, 'grey', every=0.5)
        for t in (0.07, 0.5, 0.93):
            s = e.L * t
            z1 = rule(*e.at(s)) - T
            box(e, s - 0.045, s + 0.045, -0.04, 0.05, lower, z1, 'dark', skip='TBK')
    stair(way, mid, lower)


def stair(way, mid, lower):
    """A stair box: white walls, a tall grey screen on each side, its roof carrying on down from the main one."""
    half, far = 1.75, EAVE + 3.0
    roof([at(u, way * d) for u, d in ((mid - half - 0.2, EAVE - 0.05), (mid + half + 0.2, EAVE - 0.05), (mid + half + 0.2, far + 0.35), (mid - half - 0.2, far + 0.35))], rule, T)
    corners = [ground(*at(mid + k * half, way * d)) for k in (-1, 1) for d in (EDGE, far)]
    z = max(corners) + 0.12
    hang = z - min(corners) > 0.7
    foot = z if hang else None
    a, b = span(mid - half, mid + half, way)
    sides = (clad((b, way * far), (b, way * EDGE), foot=foot, floor=z), clad((a, way * EDGE), (a, way * far), foot=foot, floor=z))
    for sd in sides:
        s = sd.L * 0.5
        top = min(rule(*sd.at(k)) for k in (0, sd.L)) - T - 0.12
        face(sd, s - 0.62, s + 0.62, z + 0.12, top, 'grey', 0.03)
        for k in range(5):
            m = s - 0.5 + 0.25 * k
            face(sd, m - 0.035, m + 0.035, z + 0.14, top - 0.02, 'dark', 0.045)
    sd = clad((a, way * far), (b, way * far), foot=foot, floor=z)
    face(sd, half - 0.72, half + 0.72, z, z + 2.2, 'white', 0.03)
    face(sd, half - 0.62, half + 0.62, z + 0.02, z + 2.1, 'dark', 0.045)
    if hang:
        quad(*[(*at(u, way * d), z) for u, d in ((a, EDGE), (b, EDGE), (b, far), (a, far))], 'under')
        quad(*[(*at(u, way * d), z) for u, d in ((a, far), (b, far), (b, EDGE), (a, EDGE))], 'under')
        for u in (mid - half + 0.25, mid + half - 0.25):
            for d in (EDGE + 0.5, far - 0.3):
                p = Side(at(u - 0.2, way * d + 0.2), at(u + 0.2, way * d + 0.2))
                box(p, 0, p.L, -0.4, 0, ground(*at(u, way * d)) - 0.3, z, 'foot', skip='TB')
    if z - seen(sd, half, 0.3) > 0.2:
        box(sd, half - 0.8, half + 0.8, 0, 0.9, seen(sd, half, 0.9) - 0.3, z - 0.02, 'floor', skip='KB')
        steps(sd, half - 0.8, half + 0.8, z - 0.19, mat='floor', out=0.9)


def back(way):
    """The bedrooms' side of a shallow block: two windows a flat on each floor, under the eave."""
    sd = clad(*[(u, way * BACK) for u in span(U0, U1, way)])
    on = lambda u: u - U0 if way > 0 else U1 - u
    f = (U1 - U0) / 2 / 7.1
    for z in (LOWER, UPPER):
        for m, end in ((1, U0), (-1, U1)):
            for a, b in ((1.2, 2.5), (4.4, 5.35)):
                light(sd, *sorted((on(end + m * a * f), on(end + m * b * f))), z + 1.0, 1.15)


village_kit.LIGHT[0] = True
village_kit.LEVEL[0] = up(SEAT) - 6
over = {k: 0.02 if k in JOINED else 0.4 for k in 'WE'}
sides = {way: EAVE if way in STAIRS else BACK_EAVE for way in (-1, 1)}
for way, reach in sides.items():
    near, far = sorted((0, way * reach))
    roof([at(U0 - over['W'], near), at(U1 + over['E'], near), at(U1 + over['E'], far), at(U0 - over['W'], far)], rule, T)
walls = {way: FRONT if way in STAIRS else BACK for way in (-1, 1)}
for u, way in ((U0, -1), (U1, 1)):
    foot_ = max(ground(*at(u + way * 0.1, d)) for d in (-walls[-1], 0, walls[1])) + 0.25
    for p, q in ((-walls[-1], 0), (0, walls[1])):
        clad(*((u, v) for v in ((q, p) if way > 0 else (p, q))), floor=foot_)
for way in (-1, 1):
    front(way) if way in STAIRS else back(way)
finish('kamiak_apartments_%d' % WHICH, MATS, __file__, high=5.0, floor=0.0)
