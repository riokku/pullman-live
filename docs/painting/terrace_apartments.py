# Builds the Terrace Apartments, WSU's flats above NE Merman Drive, for Pullman Live (decision 0368): three long blocks
# of three floors with stair towers behind (A, B, C) and six of two floors round a green (D to H, and J).
#
# From the 2024 lidar survey's own points: every ridge's place, height and length, the stair towers, the low lean-tos at
# the west ends, the links, and where along each front the awnings hang. From the two photos on the university housing
# page: B's front (grey boards over a pale ground floor, the rounded dark red awnings over each pair of doors, big
# windows of four panes, white trim) and G's front and west end (its letter, the boarded box up the gable, tall narrow
# windows). From the floor plans there: where doors and windows stand. Which letter is which: the university's own map.
# Estimates: no photo shows the backs, so their doors and windows follow the plans and the slope (the upper flats are
# one short flight up from the higher ground behind); the letters on the other blocks follow G's.
#
# usage: python -I terrace_apartments.py <ground.json> <out.blend> <out.glb> <letter> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs --at <x,z> --grid 2 --margin 12 --around --json; x and z are the
#   building's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/terrace_apartments_a.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *
import village_kit

LETTER, SEAT, X0, Z0 = ARGS[3].upper(), *map(float, ARGS[4:7])
MATS = {
    'boards': ('trim', rgb(172, 176, 188)),
    'line': ('trim', rgb(128, 132, 144)),
    'pale': ('trim', rgb(232, 230, 236)),
    'white': ('trim', rgb(254, 254, 252)),
    'roof': ('shingle', rgb(186, 184, 180)),
    'fascia': ('trim', rgb(248, 247, 244)),
    'fascia2': ('trim', rgb(248, 247, 244)),
    'under': ('trim', rgb(206, 204, 204)),
    'red': ('trim', rgb(112, 26, 50)),
    'red2': ('trim', rgb(126, 34, 60)),
    'dark': ('trim', rgb(64, 30, 42)),
    'step': ('stone', rgb(178, 174, 168)),
    'rail': ('trim', rgb(70, 72, 76)),
    'door': ('trim', rgb(240, 238, 234)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
LINES.update(boards='line')
K, SLAB = 0.42, 0.2
# Every block: middle and turn (the front at +v), the ridge's place and height, the roof's two ends, and the awnings:
# each one's middle, and which side its one door stands (-1 or 1), or 0 for two doors with their windows between.
TWO = {
    'G': ((1353.8, -1199.1, -26.0), 0.3, 87.87, (-18.62, 20.37), ((-15.4, 1), (-3.2, 0), (10.2, 0)), (-15.0, -5.2, 9.0)),
    'F': ((1389.7, -1223.2, -26.0), 0.3, 88.47, (-19.12, 19.87), ((-15.9, 1), (-3.9, 0), (9.7, 0)), (-15.5, -5.2, 8.5)),
    'J': ((1435.3, -1214.7, -26.4), -0.3, 84.93, (-20.87, 18.12), ((-11.7, 0), (3.2, 0), (14.8, -1)), (-14.1, -0.1, 14.2)),
    'H': ((1382.8, -1147.5, -26.1), 0.3, 82.85, (-19.12, 19.87), ((-10.4, 0), (3.4, 0), (14.8, -1)), (-9.7, 1.2, 14.9)),
    'E': ((1401.2, -1192.6, -26.3), 0.75, 84.36, (-15.62, 16.12), ((-12.9, 1), (-1.0, 0), (11.3, -1)), (-10.5, 0.5, 11.0)),
    'D': ((1352.9, -1145.6, 243.4), 0.15, 84.13, (-16.62, 15.2), ((-12.2, 1), (0.2, 0), (12.0, -1)), (-11.5, 3.0, 11.5)),
}
THREE = {
    'A': ((1323.2, -1078.7, -26.3), 4.1, 85.6, (-20.3, 21.6), 0.0),
    'B': ((1305.3, -1115.5, -26.3), 4.35, 87.7, (-20.7, 21.9), 0.1),
    'C': ((1288.2, -1151.0, -26.4), 4.4, 90.53, (-21.1, 20.87), -0.5),
}
FRAME, VR, HR, (R0, R1) = {**TWO, **THREE}[LETTER][:4]
place(X0, Z0, SEAT)
F0 = turned(*FRAME)
AXIS = F0(0, 1) - F0(0, 0)
TOP = up(HR)
HALF, EAVE = (4.42, 5.07) if LETTER in TWO else (3.66, 4.15)
U0, U1 = R0 + 0.45, R1 - 0.45


def at(u, d):
    """u along the building, d out from under the ridge, the front at +d."""
    return F0(u, VR + d)


def main(x, y):
    return TOP - K * abs((Vector((x, y)) - at(0, 0)).dot(AXIS))


def slab(u0, u1, d0, d1, rule=main, thick=SLAB):
    roof([at(u0, d0), at(u1, d0), at(u1, d1), at(u0, d1)], rule, thick)


def clad(p, q, z2, peak=None, corners=(False, False), rule=main, over=SLAB):
    """A wall: pale up to z2, then grey boards with their shadow lines up to the roof, and white corner boards."""
    sd = Side(at(*p), at(*q))
    wall(at(*p), at(*q), rule, [(z2, 'pale'), (99, 'boards')], over=over, peak=peak)
    head = min(rule(*sd.at(0)), rule(*sd.at(sd.L))) - over
    for z, _ in courses(z2 + 0.05, 'boards')[:-1:2]:
        if z + 0.04 < head:
            face(sd, 0, sd.L, z, z + 0.035, 'line', 0.015)
    if peak:
        under_gable(sd, rule, over, ((0, peak), (peak, sd.L)))
    for s, on in ((0.07, corners[0]), (sd.L - 0.07, corners[1])):
        if on:
            box(sd, s - 0.07, s + 0.07, 0, 0.06, seen(sd, s) + 0.05, rule(*sd.at(s)) - over, 'white', skip='KTB')
    return sd


def awning(sd, s0, s1, z):
    """A barrel awning with rounded ends, in panels of two dark reds, its foot at height z."""
    out, high = 1.05, 0.95
    a, b = s0 + out, s1 - out
    turn = [(a - out * math.cos(t), out * math.sin(t)) for t in (0, 0.55, 1.1)]
    n = max(1, round((b - a) / 0.75))
    path = turn + [(a + (b - a) * k / n, out) for k in range(n + 1)] + [(s0 + s1 - s, o) for s, o in reversed(turn)]
    rows = []
    for k in range(4):
        t = math.pi / 2 * k / 3
        ring = []
        for s, o in path:
            top = min(max(s, a), b)
            ring.append((*sd.at(top + (s - top) * math.sin(t), 0.02 + o * math.sin(t)), z + high * math.cos(t)))
        rows.append(ring)
    for hi, lo in zip(rows, rows[1:]):
        for k in range(len(path) - 1):
            mat = 'red2' if k % 2 else 'red'
            if hi is rows[0] and (Vector(hi[k]) - Vector(hi[k + 1])).length < 1e-4:
                poly([hi[k], lo[k], lo[k + 1]], mat)
            else:
                quad(hi[k], lo[k], lo[k + 1], hi[k + 1], mat)
    poly([(*p[:2], z + 0.02) for p in reversed(rows[-1])], 'dark')


def four(sd, s, z, wide, high, low):
    """A big window of four panes over a panel of grey boards that reaches down to `low`."""
    a, b = s - wide / 2, s + wide / 2
    face(sd, a - 0.09, b + 0.09, low, z, 'boards', 0.03)
    for h in (0.3, 0.65):
        face(sd, a - 0.09, b + 0.09, z - h + 0.12, z - h + 0.155, 'line', 0.045)
    window(sd, a, b, z, z + high, bars=(0.5,) if wide > 1.2 else (), edge=0.09)
    face(sd, a, b, z + high * 0.5 - 0.035, z + high * 0.5 + 0.035, 'white', 0.065)


def entry(sd, s, z):
    """A white door with glass in its upper half, on its concrete slab."""
    door(sd, s - 0.44, s + 0.44, z, 2.05, glass=1.0)
    low = min(seen(sd, s + k, 1.1) for k in (-0.9, 0.9)) - 0.3
    box(sd, s - 0.85, s + 0.85, 0, 1.15, low, z + 0.01, 'step', skip='KB')


def sign(sd, s, z):
    """The block's letter, white on a dark red square."""
    face(sd, s - 0.5, s + 0.5, z - 0.55, z + 0.55, 'red', 0.04)
    text(sd, s, 0.07, z, LETTER, 0.62, 'white')


def fence(points, high, mat='boards'):
    """Thin screens and low walls beside a block, seen from both sides."""
    for p, q in zip(points, points[1:]):
        sd = Side(at(*p), at(*q))
        g = min(ground(*sd.at(k * sd.L / 2)) for k in range(3))
        top = max(ground(*sd.at(k * sd.L / 2)) for k in range(3)) + high
        box(sd, 0, sd.L, -0.08, 0.08, g - 0.3, top, mat, skip='B')


def level_at(sd, spots, out=0.9):
    return max(seen(sd, s, out) for s in spots)


def two():
    """Two floors: flats below entered from the green, flats above from the higher ground behind."""
    _, _, _, _, awnings, backs = TWO[LETTER]
    slab(R0, R1, -EAVE, 0)
    slab(R0, R1, 0, EAVE)
    f0 = TOP - K * HALF - 5.3
    f1 = f0 + 2.62
    z2 = f1 - 0.12
    front = clad((U0, HALF), (U1, HALF), z2, corners=(True, True))
    s_of = lambda u: u - U0
    names = {'G': ('705', '704', '703', '702', '701')}.get(LETTER)
    tall, flats = [], 0
    for c, lone in awnings:
        doors = ((c + 0.95 * lone, lone),) if lone else ((c - 3.5, -1), (c + 3.5, 1))
        reach = 2.15 if lone else 4.25
        awning(front, max(0.05, s_of(c) - reach), min(front.L - 0.05, s_of(c) + reach), f0 + 2.16)
        for u, m in doors:
            z = max(f0, level_at(front, (s_of(u) - 0.5, s_of(u) + 0.5)) + 0.06)
            entry(front, s_of(u), z)
            four(front, s_of(u) - m * 1.68, f0 + 0.6, 1.95, 1.55, seen(front, s_of(u) - m * 1.68) - 0.1)
            if names:
                text(front, s_of(u) - m * 0.1, 1.1, f0 + 2.45, names[flats], 0.24, 'white')
            flats += 1
            tall.append(u + m * 1.75)
            panes(front, s_of(u + m * 2.15), f1 + 0.85, 1.6, 1.25)
            panes(front, s_of(u - m * 1.1), f1 + 0.95, 0.9, 1.15)
    if awnings[-1][1] == 0:
        tall.append(awnings[-1][0] + 7.9)
    if awnings[0][1] == 0:
        tall.append(awnings[0][0] - 7.9)
    for u in tall:
        if U0 + 0.7 < u < U1 - 0.7:
            four(front, s_of(u), f0 + 0.5, 0.78, 1.7, seen(front, s_of(u)) - 0.1)
    # behind: doors in twos to the upper flats, up a short flight
    rear = clad((U1, -HALF), (U0, -HALF), z2, corners=(True, True))
    r_of = lambda u: U1 - u
    for c in backs:
        s = r_of(c)
        for m in (-1, 1):
            if 0.8 < s + m * 0.75 < rear.L - 0.8:
                door(rear, s + m * 0.62 - 0.42, s + m * 0.62 + 0.42, f1, 2.02, glass=1.0)
        low = min(seen(rear, s + k, 1.2) for k in (-1.2, 1.2)) - 0.3
        box(rear, s - 1.25, s + 1.25, 0, 1.2, low, f1, 'step', skip='KB')
        side = Side(rear.at(s + 1.25, 0.1), rear.at(s + 1.25, 1.15))
        steps(side, 0, side.L, f1 - 0.17, mat='step')
        for a, b in ((rear.at(s - 1.25, 1.17), rear.at(s + 1.25, 1.17)), (rear.at(s - 1.22, 0.05), rear.at(s - 1.22, 1.17))):
            e = Side(a, b)
            bars(e, 0, e.L, f1, 'rail', every=0.42)
    n = round((U1 - U0) / 7.6)
    for k in range(n):
        for t, wide in ((1.3, 1.6), (6.2, 0.95)):
            u = U0 + (U1 - U0) * (k + t / 7.6) / n
            if min(abs(u - c) for c in backs) > 1.25 + wide / 2:
                panes(rear, r_of(u), f1 + 0.85, wide, 1.2)
    # the two ends
    east = clad((U1, HALF), (U1, -HALF), z2, peak=HALF)
    west = clad((U0, -HALF), (U0, HALF), z2, peak=HALF)
    z = f1 + 2.35
    face(west, HALF + 0.05, HALF + 1.0, f0 - 0.2, main(*west.at(HALF + 1.0)) - SLAB, 'boards', 0.34)
    box(west, HALF + 0.05, HALF + 1.0, 0, 0.34, z2, main(*west.at(HALF + 1.0)) - SLAB, 'boards', skip='KT')
    for s in (HALF + 0.05, HALF + 1.0):
        box(west, s - 0.05, s + 0.05, 0.3, 0.38, z2, main(*west.at(HALF + 1.0)) - SLAB, 'line', skip='KT')
    sign(west, HALF - 1.6, f1 + 1.35)
    for sd, s in ((west, HALF - 0.45), (east, HALF)):
        louvre(sd, s - 0.3, s + 0.3, z + 0.45, z + 1.25, mat='white')
    for s in (HALF - 2.2, HALF + 2.2):
        panes(east, s, f1 + 0.9, 0.9, 1.15)
    if LETTER in 'EF':
        u = U1 - 0.25 if LETTER == 'E' else U0 + 1.1
        flue = Side(at(u - 0.4, -0.4), at(u + 0.4, -0.4))
        box(flue, 0, 0.8, -0.8, 0, TOP - 0.9, TOP + 0.75, 'pale', skip='B')
    if LETTER == 'E':
        # the covered way to J: a low roof against this end
        slab(U1 - 0.02, U1 + 2.75, -4.45, 3.5, lambda x, y: f0 + 3.05 - 0.13 * ((Vector((x, y)) - at(U1, 0)).dot(at(1, 0) - at(0, 0))), 0.18)
        for d in (-4.2, -0.5, 3.25):
            post = Side(at(U1 + 2.5, d), at(U1 + 2.64, d))
            box(post, 0, 0.14, -0.14, 0, seen(post, 0) - 0.4, f0 + 2.6, 'white', skip='TB')
        fence([(U1 + 2.55, -4.2), (U1 + 0.1, -4.2)], 1.5)
    if LETTER == 'G':
        # a low wall by the west end, and the screens between this block and F
        low = Side(at(U0 - 1.15, -4.3), at(U0 - 1.15, -0.2))
        box(low, 0, low.L, -1.15, 0, min(ground(*low.at(s)) for s in (0, low.L)) - 0.4, f0 + 1.35, 'pale', skip='KB')
        fence([(U1 + 1.35, -9.0), (U1 + 1.35, -2.8), (U1 + 3.3, -2.8)], 1.7)
        fence([(U1 + 0.1, 4.05), (U1 + 3.3, 4.05)], 1.1)
    if LETTER == 'D':
        # a low pen at the south end
        fence([(U0 - 0.1, 3.2), (U0 - 2.7, 3.2), (U0 - 2.7, -3.2), (U0 - 0.1, -3.2)], 1.3, 'pale')


def three():
    """Three floors on lower ground: flats entered from the front below, and by the stair towers behind above."""
    off = THREE[LETTER][4]
    slab(R0, R1, -EAVE, 0)
    slab(R0, R1, 0, EAVE)
    f0 = TOP - K * HALF - SLAB - 7.72
    z2 = f0 + 2.5
    f1, f2 = f0 + 2.6, f0 + 5.2
    front = clad((U0, HALF), (U1, HALF), z2, corners=(True, True))
    L = front.L
    groups = ((L - 5.9, 0), (L - 19.7 + off * 0.2, 0), (L - 33.2, 1))
    for i, (c, lone) in enumerate(groups):
        doors = ((c + 0.95, 1),) if lone else ((c - 3.5, -1), (c + 3.5, 1))
        reach = 2.15 if lone else 4.3
        awning(front, c - reach, c + reach, f0 + 2.2)
        for s, m in doors:
            z = max(f0, level_at(front, (s - 0.5, s + 0.5)) + 0.06)
            entry(front, s, z)
            four(front, s - m * 1.75, f0 + 0.6, 2.0, 1.6, seen(front, s - m * 1.75) - 0.1)
        if LETTER == 'B' and i == 0:
            text(front, c + 3.1, 1.1, f0 + 2.5, '201', 0.24, 'white')
    for s in (L - 12.0, L - 14.2, L - 26.4, L - 28.9, L - 37.6):
        panes(front, s, f0 + 0.95, 0.6, 1.15)
    for k in range(3):
        b = L - 14.2 * k
        for s, wide in ((3.4, 2.0), (7.1, 2.0), (11.5, 0.7), (14.1, 0.7)):
            if b - s > 1.0:
                panes(front, b - s, f1 + 0.85, wide, 1.3)
                panes(front, b - s, f2 + 0.85, wide, 1.3)
    for s in (0.25, L - 16.2):
        pipe(front, s, seen(front, s), TOP - K * HALF - SLAB - 0.1)
    # behind: three stair towers under the same slope of roof, and windows between
    rear = clad((U1, -HALF), (U0, -HALF), z2, corners=(True, True))
    mid = (R0 + R1) / 2
    towers = [mid + k + off * 0.3 for k in (-14.6, 0.0, 14.75)]
    for c in towers:
        a, b, far = c - 1.72, c + 1.72, -7.45
        slab(a - 0.1, b + 0.1, far - 0.3, -EAVE + 0.02)
        out = clad((b, far), (a, far), z2, corners=(True, True))
        clad((b, -HALF), (b, far), z2)
        clad((a, far), (a, -HALF), z2)
        z = max(level_at(out, (1.2, 2.2)) + 0.06, f0 + 1.3)
        door(out, out.L / 2 - 0.46, out.L / 2 + 0.46, z, 2.05, glass=1.0)
        box(out, out.L / 2 - 0.9, out.L / 2 + 0.9, 0, 1.1, seen(out, out.L / 2) - 0.4, z, 'step', skip='KB')
        panes(out, out.L / 2, f2 - 0.35, 1.1, 0.95)
    edges = [U0] + [u for c in towers for u in (c - 1.72, c + 1.72)] + [U1]
    for a, b in zip(edges[::2], edges[1::2]):
        spots = [(a + b) / 2] if b - a < 6 else [a + 1.5, a + (b - a) * 0.37, a + (b - a) * 0.63, b - 1.5]
        for i, u in enumerate(spots):
            wide = 1.5 if len(spots) == 1 or i in (1, 2) else 0.8
            for z in (f1, f2):
                panes(rear, U1 - u, z + 0.85, wide, 1.2)
            if f0 + 1.75 > seen(rear, U1 - u) + 0.2:
                panes(rear, U1 - u, max(f0 + 1.45, seen(rear, U1 - u) + 0.25), wide, 0.62)
    east = clad((U1, HALF), (U1, -HALF), z2, peak=HALF)
    west = clad((U0, -HALF), (U0, HALF), z2, peak=HALF)
    sign(east, HALF + 1.5, f2 + 1.1)
    for sd in (east, west):
        louvre(sd, HALF - 0.3, HALF + 0.3, TOP - 1.35, TOP - 0.65, mat='white')
    # the boiler's flue, and the low lean-to against the west end (B's is a yard with walls and no roof)
    flue = Side(at(U0 + 0.05, 3.1), at(U0 + 0.85, 3.1))
    box(flue, 0, 0.8, -1.35, 0, TOP - 1.9, TOP + 0.7, 'pale', skip='B')
    a, b, d0, d1 = U0 - 3.6, U0, -3.1, 3.66
    if LETTER == 'B':
        fence([(b, d0), (a + 1.2, d0), (a + 1.2, d1), (b, d1)], 2.15, 'pale')
        return
    lean = lambda x, y: f0 + 2.95 + 0.16 * ((Vector((x, y)) - at(b, 0)).dot(at(1, 0) - at(0, 0)))
    slab(a - 0.25, b, d0 - 0.25, d1 + 0.25, lean, 0.18)
    for p, q in (((b, d0), (a, d0)), ((a, d0), (a, d1)), ((a, d1), (b, d1))):
        sd = wall(at(*p), at(*q), lean, [(99, 'pale')], over=0.18)
        if p[0] == q[0]:
            z = max(f0, level_at(sd, (4.4, 5.6)) + 0.05)
            door(sd, 4.5, 5.45, z, 1.98)


village_kit.LIGHT[0] = True
village_kit.LEVEL[0] = TOP - 18
two() if LETTER in TWO else three()
finish('terrace_apartments_' + LETTER.lower(), MATS, __file__, high=5.8, floor=0.0)
