# Builds the Edison Center, the shops at 588 SE Bishop Boulevard, for Pullman Live (decision 0361), in two models:
# `strip`, the long row of shops at the back of the lot, and `corner`, the shop building under the red-brown roof by
# Harvest Drive, with the centre's street sign.
#
# Every roof's outline and height is measured from the 2024 lidar survey, the five raised pieces of the long front
# included. The faces follow the photos in the centre's letting listing (CommercialSearch): from a drone, and three
# along the covered walk. Tan stucco over a covered walk on tan block posts with red bands, a red-brown edge that steps
# up and down, sign boards in red frames, dark-framed shop windows; and at the corner a red-brown shingled skirt round a
# white flat roof, with the raised walk, its block wall, steps and rails on the lot side.
# Estimates: no photo shows the backs, the strip's west end or the corner building's two street sides away from the
# drone. Boards whose words can't be read in the photos are left blank.
#
# usage: python -I edison_center.py <ground.json> <out.blend> <out.glb> strip|corner
#   ground.json from node tools/landmark-footprint.mjs --at 48.3,1759.6 (strip) or --at 70.6,1804.6 (corner)
#   --grid 2 --margin 36 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/edison_center_<strip|corner>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

STRIP = sys.argv[-1].endswith('strip')
place(*((54.1, 1759.3, 65.93) if STRIP else (70.58, 1804.6, 65.77)))
MATS = {
    'stucco': ('trim', rgb(228, 172, 112)),
    'red': ('trim', rgb(158, 70, 62)),
    'block': ('brick', rgb(178, 156, 136)),
    'post': ('stone', rgb(206, 180, 156)),
    'base': ('brick', rgb(150, 116, 98)),
    'rose': ('brick', rgb(206, 138, 112)),
    'band': ('siding', rgb(186, 172, 142)),
    'white': ('trim', rgb(246, 244, 238)),
    'cap': ('trim', rgb(232, 228, 218)),
    'flat': ('flat_roof', rgb(240, 238, 232)),
    'tile': ('shingle', rgb(164, 104, 84)),
    'under': ('trim', rgb(214, 190, 158)),
    'dark': ('trim', rgb(70, 52, 48)),
    'frame': ('trim', rgb(92, 74, 66)),
    'pale': ('trim', rgb(240, 236, 226)),
    'door': ('trim', rgb(150, 124, 104)),
    'walk': ('stone', rgb(214, 204, 188)),
    'black': ('trim', rgb(44, 42, 44)),
    'rail': ('iron', rgb(196, 194, 188)),
    'kit': ('iron', rgb(170, 170, 166)),
    'leaf': ('shingle', rgb(104, 142, 76)),
    'deep': ('shingle', rgb(122, 62, 58)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(54.1, 1759.3, 10) if STRIP else turned(70.58, 1804.6, 9.4)     # e along the front, d out from it
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))


def down(points, z, mat='under'):
    """A level ceiling seen from below."""
    poly([(*p, z) for p in anticlockwise(points)][::-1], mat)


def board(sd, s, z, w, h, edge='red', mat='white', out=0.0, lines=(), ink='red'):
    """A sign board in its frame."""
    box(sd, s - w / 2, s + w / 2, out, out + 0.16, z - h / 2, z + h / 2, edge, skip='K')
    face(sd, s - w / 2 + 0.13, s + w / 2 - 0.13, z - h / 2 + 0.13, z + h / 2 - 0.13, mat, out + 0.18)
    for words, dz, tall, wide in lines: text(sd, s, out + 0.2, z + dz, words, tall, ink, width=wide)


def strip():
    W, E, N, F, SOFFIT, FLAT, TOP = -39.5, 25.4, -7.5, 12.2, u(68.6), u(69.8), u(71.05)
    WALL, NOTCH, ROOM = 9.9, -2.9, 22.9
    f = u(65.98)
    middles = [-29.4 + 11.5 * k for k in range(5)]                   # the raised pieces, as the survey has them
    posts = [-6.4 + 5.75 * (k - 5.5) for k in range(12)]

    # The flat white roof behind its edges.
    ring = [T(W, F), T(E, F), T(E, NOTCH), T(15.9, NOTCH), T(15.9, N), T(W, N)]
    poly([(*p, FLAT) for p in anticlockwise(ring)], 'flat')

    def edge(sd, s0, s1, top, foot, mat, trim='red'):
        face(sd, s0, s1, foot, top, mat)
        box(sd, s0, s1, -0.32, 0.0, FLAT - 0.05, top, 'white', skip='FB')
        face(sd, s0, s1, top - 0.24, top, trim, 0.05)
        box(sd, s0, s1, 0, 0.05, top - 0.24, top, trim, skip='KF')

    front = S(W, F, E, F)
    cuts = [(0.0, TOP + 0.1)]
    for k, m in enumerate(middles):
        s = m - W
        cuts += [(s - 1.6, TOP + 0.42), (s + 1.6, TOP + 0.1)]
        if k < 4: cuts += [(s + 5.75 - 0.6, TOP - 0.2), (s + 5.75 + 0.6, TOP + 0.1)]
    cuts += [(middles[-1] + 5.75 - W, TOP - 0.1), (front.L, 0)]
    for (a, top), (b, _) in zip(cuts, cuts[1:]):
        edge(front, a, b, top, SOFFIT, 'stucco')
        if abs(top - TOP - 0.1) < 0.01 and b - a > 2 and b - a < 5:
            box(front, (a + b) / 2 - 0.95, (a + b) / 2 + 0.95, 0, 0.05, top - 0.42, top - 0.24, 'red', skip='KT')
    east = S(E, F, E, NOTCH)
    edge(east, 0, east.L, TOP, SOFFIT, 'stucco')
    for sd, s0, s1 in ((east, 0, 0.9), (front, front.L - 0.28, front.L)): face(sd, s0, s1, TOP - 1.25, TOP - 0.2, 'red', 0.03)
    court = S(E, NOTCH, 15.9, NOTCH)
    edge(court, 0, court.L, TOP, SOFFIT, 'stucco')
    edge(court, 3.2, 6.4, TOP + 0.3, TOP - 0.2, 'stucco')
    for sd in (S(15.9, NOTCH, 15.9, N), S(15.9, N, W, N), S(W, N, W, F)):
        edge(sd, 0, sd.L, TOP, TOP - 1.7, 'stucco')
        holed(sd, foot(sd), TOP - 1.7, [], 'block', step=12)
        face(sd, 0, sd.L, TOP - 1.78, TOP - 1.62, 'red', 0.04)

    # Under the covered walk: the shopfronts, bay by bay.
    down([T(W + 0.02, WALL), T(W + 0.02, F), T(E, F), T(E, WALL)], SOFFIT)
    down([T(ROOM, WALL), T(E, WALL), T(E, NOTCH), T(ROOM, NOTCH)], SOFFIT)
    down([T(15.9, 0.6), T(ROOM, 0.6), T(ROOM, NOTCH), T(15.9, NOTCH)], SOFFIT)
    shop = S(W, WALL, ROOM, WALL)
    holes, doors, wins = [], [], []
    for k in range(11):
        s = posts[k] - W
        if k == 3: continue                                             # the plain wall with the benches
        if k == 10:
            holes.append((s + 0.5, s + 3.0))
            wins.append((s + 0.5, s + 3.0, 2))
            continue
        pair = k in (1, 2, 9)
        a = s + 0.55
        w0, d, w1 = (1.1, 1.9, 1.7) if pair else (1.5 if k % 2 else 0.9, 1.05, 2.0)
        wins.append((a, a + w0, 1))
        doors.append((a + w0, a + w0 + d, pair))
        wins.append((a + w0 + d, a + w0 + d + w1, 2))
    gaps = [(a, b, f + 0.55, f + 2.4) for a, b, _ in wins] + [(a, b, f, f + 2.4) for a, b, _ in doors]
    holed(shop, foot(shop), SOFFIT, gaps, 'block', step=12, lifts=False)
    for a, b, n in wins:
        window(shop, a, b, f + 0.55, f + 2.4, n, 1, mat='block')
        face(shop, a, b, f - 0.1, f + 0.5, 'rose', 0.03)
    for a, b, pair in doors:
        if pair: glass_doors(shop, a, b, f, 2.4, 1, wall_mat='block')
        else: window(shop, a, b, f + 0.02, f + 2.4, 1, (0.4, 0.86), mat='block', bar=0.12)
    bench = posts[3] - W
    for s in (bench + 1.6, bench + 4.0):
        box(shop, s - 0.9, s + 0.9, 0.25, 0.7, f + 0.38, f + 0.46, 'door', skip='B')
        face(shop, s - 0.9, s + 0.9, f + 0.55, f + 0.9, 'door', 0.2)
    side = S(ROOM, WALL, ROOM, 0.6)
    holed(side, foot(side), SOFFIT, [(1.2, 4.2, f + 0.55, f + 2.4), (5.2, 6.3, f, f + 2.3)], 'block', step=12, lifts=False)
    window(side, 1.2, 4.2, f + 0.55, f + 2.4, 3, 1, mat='block')
    window(side, 5.2, 6.3, f, f + 2.3, 1, (0.4,), mat='block', bar=0.12)
    yard = S(ROOM, 0.6, 15.9, 0.6)
    holed(yard, foot(yard), SOFFIT, [(1.4, 5.2, f + 0.55, f + 2.4)], 'block', step=12, lifts=False)
    window(yard, 1.4, 5.2, f + 0.55, f + 2.4, 3, 1, mat='block')
    gate = S(15.9, 0.6, 15.9, NOTCH)
    holed(gate, foot(gate), SOFFIT, [], 'block', step=12, lifts=False)

    for e, d in [(p, F - 0.42) for p in posts] + [(E - 0.4, 4.6), (E - 0.4, NOTCH + 0.45), (20.4, NOTCH + 0.45)]:
        z = ground(*T(e, d))
        crate(T, e - 0.3, e + 0.3, d - 0.3, d + 0.3, z - 0.5, SOFFIT, 'post')
        for h in (0.95, 1.95): crate(T, e - 0.32, e + 0.32, d - 0.32, d + 0.32, z + h, z + h + 0.1, 'red')

    # The boards along the front: eight, two of them waiting for a tenant.
    for k, m in enumerate(middles):
        for spot in (m, m + 5.75):
            if spot > 20 or abs(spot - middles[1]) < 1: continue
            lines = ()
            if k == 4: lines = (('RED CARD', 0.2, 0.34, 2.4), ('PUB & GRUB', -0.28, 0.2, 1.6))
            if spot == middles[1] + 5.75: lines = (('CIRCLES OF', 0.22, 0.26, 2.2), ('CARING', -0.24, 0.26, 1.5))
            board(front, spot - W, u(69.75), 3.3, 1.2, lines=lines)

    # Back doors, one to a shop, and the machines on the roof from the aerial photo.
    back = S(15.9, N, W, N)
    for k in range(8):
        s = 4.0 + 6.6 * k
        z = max(seen(back, s), f - 0.2)
        face(back, s - 0.5, s + 0.5, z, z + 2.15, 'door', 0.03)
        face(back, s - 0.58, s + 0.58, z + 2.15, z + 2.25, 'frame', 0.04)
    for x, z in ((25, 1749), (33, 1750.3), (41, 1752), (52.5, 1754.3), (59, 1755.6), (65, 1757), (69.3, 1763.3)):
        crate(lambda a, b: at(x + a, z + b), -0.5, 0.5, -0.5, 0.5, FLAT - 0.05, FLAT + 0.95, 'kit')
    for x, z in ((41, 1756), (53, 1758.6)): tube(at(x, z), 0.6, FLAT - 0.05, FLAT + 0.6, 'kit', n=8, r1=0.3)

    # The clipped hedge down the middle of the lot.
    for a, b in ((22.8, 27.3), (28.2, 32.6), (33.6, 40.6)):
        hedge = Side(at(a, 1786.05 + (a - 22) * 0.172), at(b, 1786.05 + (b - 22) * 0.172))
        z = min(seen(hedge, 0, 0), seen(hedge, hedge.L, 0))
        box(hedge, 0, hedge.L, -0.7, 0.7, z - 0.1, z + 1.2, 'leaf', skip='B')


def corner():
    eave = [(-12.9, 11.3), (11.5, 11.3), (11.5, -12.2), (-12.9, -12.2)]
    crest = [(-9.5, 8.1), (8.2, 8.1), (8.2, -9.0), (-9.5, -9.0)]
    LOW, HIGH, DECK, LIP = u(70.85), u(72.65), u(70.9), u(69.9)
    f = u(66.35)
    for k in range(4):
        a, b, c, d = eave[k], eave[(k + 1) % 4], crest[(k + 1) % 4], crest[k]
        quad((*T(*a), LOW), (*T(*b), LOW), (*T(*c), HIGH), (*T(*d), HIGH), 'tile')
        sd = S(*a, *b)
        face(sd, 0, sd.L, LIP, LOW, 'stucco')
        face(sd, 0, sd.L, LOW - 0.13, LOW + 0.02, 'red', 0.03)
        inner = S(*c, *d)
        face(inner, 0, inner.L, DECK, HIGH, 'white')
        box(S(*d, *c), 0, inner.L, -0.14, 0.1, HIGH - 0.02, HIGH + 0.06, 'cap', skip='B')
    down([T(*p) for p in eave], LIP)
    poly([(*T(*p), DECK) for p in crest], 'flat')

    lot = S(-11.2, -10.6, -11.2, 9.7)          # the long side above the lot
    south = S(-11.2, 9.7, 9.9, 9.7)
    east = S(9.9, 9.7, 9.9, -10.6)
    north = S(9.9, -10.6, -11.2, -10.6)
    plans = (
        (lot, [(0.4, 2.3), (5.5, 7.4), (8.8, 10.7), (13.7, 15.7), (18.6, 19.9)], [(3.0, 5.0), (11.2, 13.2)], [(17.1, 18.2)], 'base'),
        (south, [(0.8, 2.3), (3.1, 4.6), (6.0, 7.6), (13.6, 15.4), (17.6, 19.4)], [], [(8.4, 9.5), (11.9, 13.0)], 'rose'),
        (east, [(1.4, 3.2), (6.2, 8.0), (12.4, 14.2), (17.0, 18.8)], [(9.2, 11.0)], [], 'rose'),
        (north, [(2.0, 3.8), (16.6, 18.4)], [], [(6.5, 7.6), (12.6, 13.7)], 'base'))
    for sd, wins, pairs, singles, stone in plans:
        holes = [(a, b, f + 0.55, f + 2.5) for a, b in wins] + [(a, b, f, f + 2.5) for a, b in pairs + singles]
        holed(sd, foot(sd), f + 0.85, holes, stone, step=12, lifts=False)
        holed(sd, f + 0.85, f + 2.85, holes, 'stucco', step=12, lifts=False)
        face(sd, 0, sd.L, f + 2.85, LIP, 'band')
        face(sd, 0, sd.L, f + 2.74, f + 2.88, 'dark', 0.04)
        for a, b in wins:
            box(sd, a - 0.1, b + 0.1, 0, 0.04, f + 0.45, f + 0.55, 'dark', skip='K')
            window(sd, a, b, f + 0.55, f + 2.5, 1, (0.8,), mat='dark', frame='pale')
        for a, b in pairs: glass_doors(sd, a, b, f, 2.5, 1, frame='pale', wall_mat='dark')
        for a, b in singles: window(sd, a, b, f + 0.02, f + 2.5, 1, (0.4, 0.86), mat='dark', frame='pale', bar=0.12)
    fascia = S(-12.9, -12.2, -12.9, 11.3)
    board(fascia, 3.9, u(70.38), 4.6, 0.85, edge='pale', mat='pale')
    board(fascia, 17.0, u(70.36), 3.3, 0.72, edge='black', mat='black')
    street = S(-12.9, 11.3, 11.5, 11.3)
    board(street, 3.0, u(70.36), 3.6, 0.72, edge='black', mat='black')
    board(street, 20.4, u(70.38), 2.6, 0.8, edge='pale', mat='pale')
    for e, d in ((2.0, 6.9), (1.4, -2.9), (-3.6, -3.4), (-3.4, 0.6)):
        crate(T, e, e + 1.1, d, d + 0.9, DECK - 0.05, DECK + 1.1, 'kit')

    # The raised walk on the lot side: its block wall, two flights of steps and the rails.
    rim = S(-13.2, -10.4, -13.2, 10.4)
    top = f - 0.03
    poly([(*p, top) for p in anticlockwise([T(-13.2, -10.4), T(-13.2, 10.4), T(-11.2, 10.4), T(-11.2, -10.4)])], 'walk')
    holed(rim, foot(rim), top - 0.14, [], 'post', step=8, lifts=False)
    box(rim, 0, rim.L, 0, 0.08, top - 0.14, top, 'walk', skip='K')
    for sd in (S(-11.2, -10.4, -13.2, -10.4), S(-13.2, 10.4, -11.2, 10.4)): face(sd, 0, sd.L, foot(sd), top, 'post')
    for s in (11.9, 19.4):
        for k in range(4): box(rim, s - 0.9, s + 0.9, 0, 0.35 * (k + 1), top - 1.0, top - 0.17 * (k + 1), 'walk', skip='KB')
    gaps = [(0.4, 10.8), (13.0, 18.3)]
    for a, b in gaps: fence([rim.at(a, -0.15), rim.at(b, -0.15)], top, 0.95, 'rail', step=1.3)

    # Junipers and a red barberry in the gravel at the street end.
    for e, d, r, h, m in ((-9.5, 14.2, 1.6, 0.8, 'leaf'), (-6.3, 14.6, 1.8, 0.9, 'leaf'), (-2.8, 14.3, 1.5, 0.8, 'leaf'), (-13.9, 12.4, 1.0, 1.1, 'deep'), (5.2, 13.7, 1.7, 1.2, 'leaf'), (8.2, 14.0, 1.5, 1.1, 'leaf')):
        p = T(e, d)
        bush(p, r, ground(*p) - 0.1, h, m, seed=e)

    # The centre's sign by the driveway, its two faces up and down Bishop Boulevard.
    g = ground(*at(38.7, 1808.5))
    for sd in (Side(at(38.45, 1806.7), at(38.45, 1810.3)), Side(at(38.95, 1810.3), at(38.95, 1806.7))):
        box(sd, 0, 3.6, -0.25, 0.1, g - 0.5, g + 0.55, 'red', skip='KB')
        box(sd, 0.4, 3.2, -0.25, 0, g + 0.5, g + 3.7, 'black', skip='KB')
        box(sd, 0.1, 3.5, -0.25, 0.1, g + 3.65, g + 4.75, 'red', skip='K')
        shape(sd, 1.8, 0.1, [(-0.8, g + 4.74), (0.8, g + 4.74), (0.5, g + 4.9), (0.35, g + 5.1), (0, g + 5.2), (-0.35, g + 5.1), (-0.5, g + 4.9)], 'red')
        face(sd, 0.25, 3.35, g + 3.8, g + 4.6, 'white', 0.13)
        text(sd, 1.8, 0.15, g + 4.2, 'EDISON CENTER', 0.34, 'red', width=2.8)
        for s0, s1, z0, z1, m in ((0.5, 1.76, 2.95, 3.6, 'white'), (1.84, 3.1, 2.95, 3.6, 'white'), (0.5, 3.1, 2.2, 2.88, 'pale'), (0.5, 3.1, 1.05, 1.52, 'white')):
            face(sd, s0, s1, g + z0, g + z1, m, 0.03)
        text(sd, 1.8, 0.05, g + 2.54, 'CIRCLES OF CARING', 0.2, 'red', width=2.2)
        text(sd, 1.8, 0.05, g + 1.285, 'RED CARD', 0.22, 'red', width=1.7)


strip() if STRIP else corner()
finish('edison_center_' + ('strip' if STRIP else 'corner'), MATS, __file__, high=5.2, floor=0.0)
