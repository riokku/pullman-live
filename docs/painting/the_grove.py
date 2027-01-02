# Builds the ten buildings of The Grove at Pullman, Northeast Steptoe Village Avenue off Terre View Drive, for Pullman Live (decision 0347).
#
# Photos on the complex's rental listing, one of them from the air, show one plan in two lengths, both long sides alike:
# four floors of cream upright boards, with brick bays under flat white caps, and stair towers with a deep raised roof and
# an open landing on every floor. The long buildings (2 4 5 6 below) have two towers, the short ones one. The towers are brown
# stone, but the one photo that shows the north side of the south-east building has them in brick. The ends are brick for
# two floors, cream above, with small windows. The clubhouse has three floors: brick ends, a porch on stone posts under a
# long grey awning in front, a stone bump-out by the pool behind, and open porches stacked at both ends;
# beside the pool are an open shelter on brick posts, a brick fireplace, red loungers and lamp posts.
# The 2024 lidar survey gives every roof, its hips, towers, angle and height (the fits are within about 0.1 m).
# Estimates: the exact spots of the loungers and lamps, the towers' stone on the sides no photo shows, the
# insides of the stairs, and the clubhouse's west porch,
# which is seen only from the air and copies the east one.
#
# usage: python -I the_grove.py <ground.json> <out.blend> <out.glb> <1..9|clubhouse>
#   ground.json from node tools/landmark-footprint.mjs --at 1097.75,-1348.93 --grid 2 --margin 8 --around
#   (each building's spot is the first pair in its row below; the clubhouse is at 1202.15,-1313.22)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/the_grove_<number>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

WHICH = sys.argv[-1].split('_')[-1]
# number: (outline's centre x, z), lowest ground, degrees clockwise from east, the roof's middle from that centre (along,
# across), the eaves, long?, the sides (+1 to the right of the long axis) with brick towers
SPOTS = {
    '1': ((1097.75, -1348.93), 78.807, 2.56, (1.42, -0.17), 90.37, False, ()),
    '2': ((1147.88, -1346.55), 79.988, 2.5, (0.21, -0.39), 91.67, True, ()),
    '3': ((1096.9, -1317.0), 81.652, 2.5, (0.83, -0.79), 93.71, False, ()),
    '4': ((1147.18, -1315.1), 83.457, 2.43, (-0.5, -0.5), 95.56, True, ()),
    '5': ((1262.15, -1341.95), 85.744, 2.48, (0.95, -0.12), 97.96, True, ()),
    '6': ((1261.0, -1311.57), 88.789, 2.52, (0.79, 0.83), 101.1, True, (-1,)),
    '7': ((1208.7, -1407.68), 81.022, 2.23, (-0.19, 1.0), 95.1, False, ()),
    '8': ((1176.8, -1397.95), 80.494, 92.63, (1.9, 0.34), 94.48, False, ()),
    '9': ((1238.47, -1396.03), 83.122, 92.32, (1.46, -1.27), 95.5, False, ()),
    'clubhouse': ((1202.15, -1313.22), 86.66, 2.45, (0.0, 0.0), 97.0, False, ()),
}
MATS = {
    'cream': ('trim', rgb(252, 238, 208)),
    'seam': ('trim', rgb(206, 192, 164)),
    'inside': ('siding', rgb(232, 218, 188)),
    'brick': ('brick', rgb(156, 96, 86)),
    'rock': ('stone', rgb(182, 148, 120)),
    'white': ('trim', rgb(255, 253, 246)),
    'roof': ('shingle', rgb(104, 106, 112)),
    'fascia': ('trim', rgb(255, 252, 242)),
    'under': ('trim', rgb(232, 224, 206)),
    'rail': ('trim', rgb(54, 54, 58)),
    'floor': ('stone', rgb(204, 200, 190)),
    'step': ('stone', rgb(176, 172, 164)),
    'stringer': ('trim', rgb(92, 90, 90)),
    'door': ('trim', rgb(96, 66, 54)),
    'dark': ('trim', rgb(52, 44, 42)),
    'lamp': ('lamp', rgb(255, 232, 190)),
    'sign': ('trim', rgb(92, 104, 108)),
    'vent': ('trim', rgb(212, 198, 168)),
    'cushion': ('trim', rgb(206, 58, 52)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
CENTRE, SEAT, DEGREES, MID, EAVE, LONG, BRICKED = SPOTS[WHICH]
place(*CENTRE, SEAT)
H = House(CENTRE[0], CENTRE[1], DEGREES)
K = 0.38
M = lambda u, v: (u + MID[0], v + MID[1])


def hip(u0, u1, v0, v1, e, skip=(), t=0.24, soffit=True, notch=None):
    """A hipped roof over a rectangle, its eaves at e, with a white edge and a flat underside. `skip` leaves out edges
    (north 0, east 1, south 2, west 3) that are buried in other roofs. `notch` cuts the south eaves back from u to u, to v."""
    c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    w = min(u1 - u0, v1 - v0) / 2
    if v1 - v0 <= u1 - u0:
        a, b = (u0 + w, (v0 + v1) / 2), (u1 - w, (v0 + v1) / 2)
        sides = [(c[0], c[1], b, a), (c[1], c[2], b), (c[2], c[3], a, b), (c[3], c[0], a)]
    else:
        a, b = ((u0 + u1) / 2, v0 + w), ((u0 + u1) / 2, v1 - w)
        sides = [(c[0], c[1], a), (c[1], c[2], b, a), (c[2], c[3], b), (c[3], c[0], a, b)]
    if notch:
        n0, n1, n2 = notch
        l, r = (n0, v1 - (n0 - u0)), (n1, v1 - (u1 - n1))    # the notch is wider than the ridge: its sides end on the hips
        sides[2:3] = [((n0, v1), c[3], l), (c[2], (n1, v1), r), ((n1, n2), (n0, n2), l, a, b, r)]
    low = lambda p: 0 if p in c else K * min(p[0] - u0, u1 - p[0], p[1] - v0, v1 - p[1])
    for ring in sides:
        poly([(*H(*M(*p)), up(e) + low(p)) for p in ring][::-1], 'roof')
    for i in range(4):
        if i in skip: continue
        sd = side(c[(i + 1) % 4], c[i])
        if i == 2 and notch:
            for s0, s1 in ((0, n0 - u0), (n1 - u0, sd.L)): face(sd, s0, s1, up(e) - t, up(e), 'fascia')
        else: face(sd, 0, sd.L, up(e) - t, up(e), 'fascia')
    if notch:                                            # the cut ends of the eaves, either side of the notch
        for p, q in (((n0, v1), (n0, n2)), ((n1, n2), (n1, v1))):
            a, b = H(*M(*p)), H(*M(*q))
            quad((*a, up(e) - t), (*b, up(e) - t), (*b, up(e) + K * (v1 - q[1])), (*a, up(e) + K * (v1 - p[1])), 'fascia')
    if soffit:
        under = [c[0], c[1], c[2]] + ([(n1, v1), (n1, n2), (n0, n2), (n0, v1)] if notch else []) + [c[3]]
        k = len(FACES)
        spread([tuple(H(*M(*p))) for p in under[::-1]], up(e) - t, 'under')
        for f in FACES[k:]: f[0].reverse()


def side(a, b):
    """A wall between two points from the roof's middle, its outside on the right."""
    return H.side(M(*a), M(*b))


def long_side(v, sg, u0, u1):
    sd = side((u0, v), (u1, v)) if sg > 0 else side((u1, v), (u0, v))
    return sd, (lambda u: u - u0) if sg > 0 else (lambda u: u1 - u)


def seams(sd, a, b, lo, hi, every=1.3):
    """The joints between the upright boards."""
    n = max(1, round((b - a) / every))
    for k in range(1, n):
        s = a + (b - a) * k / n
        face(sd, s - 0.025, s + 0.025, lo, hi, 'seam', 0.015)


def pane(sd, s, z, w, panes, h=1.55, out=0.0):
    window(sd, s, z, w, h, panes, out=out, raised=False, cross=True, rim=0.1)


def half_brick(sd, g, split, top, s0=0.0, s1=None, out=0.0, lower='brick'):
    """A wall of brick up to a floor and cream boards above it."""
    s1 = sd.L if s1 is None else s1
    panel(sd, s0, s1, [(split, lower), (top, 'cream')], out=out, step=14)


def apartments():
    L1, L2 = (24.7, 28.0) if LONG else (12.85, 16.05)
    W1, W2, over = 10.5, 8.2, 0.65
    g, lift = EAVE - 11.35, 2.84
    fs = [g + lift * i for i in range(4)]
    top, towers, bays = EAVE - 0.2, (-11.93, 11.93) if LONG else (0.0,), (-18.9, -5.2, 5.2, 18.9) if LONG else (-6.85, 6.85)
    hip(-L1, L1, -W1, W1, EAVE)
    hip(-L2, L2, -W2, W2, EAVE, skip=(0, 2))
    x1, x2, y1, y2 = L1 - over, L2 - over, W1 - over, W2 - over
    for sg in (-1, 1):
        sd, at = long_side(sg * y1, sg, -x1, x1)
        cuts = sorted(at(t) for t in towers)
        edges = [0.0] + [e for t in cuts for e in (t - 2.75, t + 2.75)] + [sd.L]
        for a, b in zip(edges[::2], edges[1::2]):
            panel(sd, a, b, [(top, 'cream')], step=14)
        # cream boards' joints, between the bays and the towers
        solid = sorted([(at(t) - 2.75, at(t) + 2.75) for t in towers] + [(at(b) - 2.05, at(b) + 2.05) for b in bays])
        s = 0.0
        for a, b in solid + [(sd.L, sd.L)]:
            if a - s > 0.5:
                seams(sd, s, a, up(g), up(top))
                for f in fs[1:]: face(sd, s, a, up(f) - 0.06, up(f), 'seam', 0.015)
            s = b
        for b in bays: bay(sd, at(b), fs, g, top)
        for t in towers:
            tower(sd, at(t), t, sg, fs, g, y1, 'brick' if sg in BRICKED else 'rock')
            for d in (-3.7, 3.7):
                for f in fs: pane(sd, at(t + d), f + 0.8, 0.85, 1)
        corner = (21.1 + x1) / 2 if LONG else (8.95 + x1) / 2
        for u in (-corner, corner) + ((-1.55, 1.55) if LONG else ()):
            for f in fs: pane(sd, at(u), f + 0.8, 1.55, 2)
        for d in (-3.02, 3.02):
            for t in towers: face(sd, at(t + d) - 0.05, at(t + d) + 0.05, up(g), up(top), 'white', 0.05)
    for e in (-1, 1):
        w = side((e * x2, e * y2), (e * x2, -e * y2))
        half_brick(w, g, fs[2], top)
        seams(w, 0, w.L, up(fs[2]), up(top))
        face(w, 0, w.L, up(fs[3]) - 0.06, up(fs[3]), 'seam', 0.015)
        for s in (w.L * 0.27, w.L * 0.73):
            for f in fs: pane(w, s, f + 0.8, 0.85, 1)
        for s in (-1, 1):
            r = side((e * x1, s * y2), (e * x2, s * y2)) if e * s > 0 else side((e * x2, s * y2), (e * x1, s * y2))
            half_brick(r, g, fs[2], top)
            c = side((e * x1, e * s * y1 if False else s * y1), (e * x1, s * y2)) if e * s > 0 else side((e * x1, s * y2), (e * x1, s * y1))
            panel(c, 0, c.L, [(top, 'cream')])


def bay(sd, m, fs, g, top):
    """A brick bay, a hand's breadth proud, with wide windows, sills and its flat white cap standing over the eaves."""
    a, b, o = m - 2.05, m + 2.05, 0.42
    box(sd, a, b, 0, o, foot(sd), up(top) + 0.1, 'brick', skip='KTB')
    box(sd, a - 0.28, b + 0.28, -0.6, o + 0.55, up(EAVE) - 0.02, up(EAVE) + 0.42, 'fascia')
    for f in fs: pane(sd, m, f + 0.8, 2.6, 3, out=o)


def tower(sd, m, t, sg, fs, g, y1, mat):
    """A stair tower: two stone piers and a lintel, an open landing on each floor, and the raised roof with its deep eaves."""
    o, half, hole = 0.55, 2.75, 1.35
    lid = EAVE + 0.95
    hi = up(lid) - 0.24
    for a, b in ((m - half, m - hole), (m + hole, m + half)): box(sd, a, b, -0.1, o, foot(sd), hi, mat, skip='KTB')
    face(sd, m - hole, m + hole, up(fs[3]) + 2.5, hi, mat, o)
    for a, b in ((m - half, 0), (m + half, 1)):                # the tower's cheeks over the main eaves
        c = Side(sd.at(a, -2.0), sd.at(a, o)) if not b else Side(sd.at(a, o), sd.at(a, -2.0))
        face(c, 0, c.L, up(EAVE), hi, mat)
    deep = 4.2
    for i, f in enumerate(fs):
        z = up(f) + 0.03
        ceiling = up(f) + 2.5
        recess(sd, m - hole, m + hole, z, ceiling if i == 3 else up(fs[i + 1]) - 0.32, deep + o, 'inside', 'floor', 'under', out=o)
        back = sd.part(m - hole, m + hole, -deep)
        if i < 3: flight(back, 0.1, 1.25, 2.7, 0.2, z, z + 2.84, steps=6)
        door(back, 1.6, 2.5, z, 2.05)
        if i:
            face(sd, m - hole, m + hole, z - 0.35, z + 0.02, 'white', o + 0.02)
            bars(sd, m - hole, m + hole, z, every=0.34, out=o - 0.1)
    u = t
    a, b = (-sg * 0 + 3.2, 11.05) if sg > 0 else (-11.05, -3.2)
    hip(u - 3.8, u + 3.8, a, b, lid, skip=(0,) if sg > 0 else (2,), soffit=False)
    lip = [(u - 3.8, sg * 9.0), (u + 3.8, sg * 9.0), (u + 3.8, sg * 11.05), (u - 3.8, sg * 11.05)]
    poly([(*H(*M(*p)), up(lid) - 0.24) for p in (lip if sg > 0 else lip[::-1])], 'under')


def clubhouse():
    g, top = 87.12, EAVE - 0.2
    f1, f2, split = g + 3.9, g + 7.1, g + 7.2
    U0, U1 = -12.05, 16.25
    hip(-12.7, 16.9, -12.05, 10.0, EAVE, notch=(-1.95, 6.55, 8.35))
    for a, b in ((-20.1, -6.0), (10.5, 24.6)): hip(a, b, -9.55, 2.0, EAVE, skip=(1,) if a < 0 else (3,))
    # the raised canopy over the way in
    hip(2.1 - 4.6, 2.1 + 4.6, 0.0, 9.95, EAVE + 1.0, skip=(0,))
    w = side((-1.95, 8.35), (6.55, 8.35))
    face(w, 0, w.L, up(top), up(EAVE + 0.76), 'cream')
    for a, b in (((-1.95, 4.0), (-1.95, 8.35)), ((6.55, 8.35), (6.55, 4.0))):
        c = side(a, b)
        face(c, 0, c.L, up(top), up(EAVE + 0.76), 'cream')
    for sg, v, mid, ends in ((1, 9.35, 8.35, 9.35), (-1, -11.4, -10.6, -11.4)):
        sd, at = long_side(ends, sg, U0, U1)
        inner = sd.L, at
        a0, a1, b0, b1 = at(U0), at(-5.55), at(10.2), at(U1)
        for a, b in ((a0, a1), (b0, b1)):
            a, b = min(a, b), max(a, b)
            half_brick(sd, g, split, top, a, b)
            seams(sd, a, b, up(split), up(top))
            face(sd, a, b, up(split) - 0.18, up(split), 'brick', 0.05)
        for u in (-10.0, -7.7, 12.25, 14.4):
            for z in (g + 4.85, g + 7.9): pane(sd, at(u), z, 0.9, 1, 1.5)
        m, am = long_side(mid, sg, -5.55, 10.2)
        panel(m, 0, m.L, [(f1, 'brick'), (top, 'cream')], step=14)
        seams(m, 0, m.L, up(f1 + 0.3), up(top))
        face(m, 0, m.L, up(f2) - 0.06, up(f2), 'seam', 0.015)
        for u in (-5.55, 10.2):                               # the cheeks where the ends stand proud
            right = (u < 0) == (sg > 0)
            c = Side(sd.at(at(u), 0), sd.at(at(u), -abs(ends - mid))) if right else Side(sd.at(at(u), -abs(ends - mid)), sd.at(at(u), 0))
            half_brick(c, g, split, top)
        for z in (g + 4.85, g + 7.9):
            for u in (-3.3, 8.0): pane(m, am(u), z, 2.55, 3, 1.5)
            for u in (1.35, 3.5): pane(m, am(u), z, 1.65, 2, 1.5)
        for u in (-1.6, 6.3): face(m, am(u) - 0.05, am(u) + 0.05, up(f1), up(top), 'white', 0.05)
        (front if sg > 0 else back_)(sd, at, m, am, g, f1)
    for e in (-1, 1): porches(e, g, f1, f2, top, split)


def awning(u0, u1, v0, v1, z0, z1):
    """A low lean-to roof from a wall (v0, at z0) down to its edge (v1, at z1)."""
    k = (z0 - z1) / (v1 - v0)
    H.slab([M(u0, v0), M(u1, v0), M(u1, v1), M(u0, v1)], lambda u, v: z0 - k * (v - MID[1] - v0), 0.2, inner=(0,))


def front(sd, at, m, am, g, f1):
    """The way in: the long awning on stone-footed posts, the dark doors, brick either side, and the round sign."""
    awning(-5.9, 10.5, 8.35, 10.3, g + 4.25, g + 3.5)
    o = 1.0
    for a, b in ((-5.55, -2.1), (7.0, 10.2)):
        lo, hi = sorted((am(a), am(b)))
        box(m, lo, hi, 0, o, foot(m), up(g + 3.6), 'brick', skip='KTB')
    face(m, am(-2.1), am(7.0), up(g + 2.75), up(g + 3.55), 'cream', o + 0.5)
    for u in (-1.75, 0.95, 3.95, 6.65):
        p = m.at(am(u), o + 0.45)
        post(p, up(g) - 0.5, up(g + 1.55), m.t, 0.5, 'rock')
        post(p, up(g + 1.55), up(g + 2.8), m.t, 0.2, 'sign')
    crops(m, am(-2.1), am(7.0), up(g) + 0.05, 2.0, 'floor')
    door(m, am(2.4) - 0.95, am(2.4) + 0.95, up(g) + 0.05, 2.5, 'dark', 'dark')
    for s in (-0.47, 0.47): face(m, am(2.4) + s - 0.3, am(2.4) + s + 0.3, up(g) + 0.5, up(g) + 2.2, 'glass', 0.06)
    for u in (-0.05, 4.85): pane(m, am(u), g + 0.6, 0.95, 1, 1.5)
    for u, w, n in ((-9.0, 2.7, 3), (13.4, 2.6, 3)): pane(sd, at(u), g + 0.6, w, n, 1.5)
    pane(m, am(-4.4), g + 0.6, 1.9, 2, 1.5, out=o); pane(m, am(8.9), g + 0.6, 2.1, 2, 1.5, out=o)
    c, r, z = am(-2.85), 0.5, up(g + 2.75)
    poly([(*m.at(c + r * math.cos(k * math.pi / 6), o + 0.06), z + r * math.sin(k * math.pi / 6)) for k in range(12)], 'sign')
    text(m, c, o + 0.08, z, 'CH', 0.34, 'white', res=1)


def back_(sd, at, m, am, g, f1):
    """The pool side: a stone bump-out with tall windows under an awning, brick beside it."""
    z = g + 3.5
    lo, hi = sorted((am(-2.2), am(7.6)))
    box(m, lo, hi, 0, 2.7, foot(m) - 1.5, up(z), 'rock', skip='KTB')
    for a, b in ((-5.55, -2.2), (7.6, 10.2)):
        s0, s1 = sorted((am(a), am(b)))
        box(m, s0, s1, 0, 1.5, foot(m) - 1.0, up(z), 'brick', skip='KTB')
        pane(m, (s0 + s1) / 2, g + 0.5, 1.9, 2, 2.1, out=1.5)
    for u in (0.0, 2.7, 5.4): pane(m, am(u), g + 0.5, 1.9, 2, 2.2, out=2.7)
    top, k = g + 4.3, 0.24
    def lean(u0, u1, out):
        v0, v1 = -10.6, -10.6 - out
        H.slab([M(u1, v0), M(u0, v0), M(u0, v1), M(u1, v1)], lambda u, v: top - k * (v0 - (v - MID[1])), 0.2, inner=(0,))
    lean(-2.6, 8.0, 3.1); lean(-5.9, -2.6, 1.95); lean(8.0, 10.5, 1.95)
    for u in (-10.4, -7.6, 12.0, 14.6): pane(sd, at(u), g + 0.5, 1.9, 2, 2.2)


def porches(e, g, f1, f2, top, split):
    """The open porches stacked at an end: brick below and round the first, white posts round the second, black rails."""
    a, b = (16.25, 23.95) if e > 0 else (12.05, 19.45)
    v0, v1 = -8.9, 1.35
    wall = side((e * a, e * v1), (e * a, e * v0)) if e > 0 else side((-a, v0), (-a, v1))
    # the main end wall behind and beside them
    w = side((e * a, 9.35), (e * a, -11.4)) if e > 0 else side((-a, -11.4), (-a, 9.35))
    half_brick(w, g, split, top)
    ring = [(e * a, v0), (e * b, v0), (e * b, v1), (e * a, v1)]
    for f in (f1, f2):
        for z, mat, flip in ((up(f), 'floor', False), (up(f) - 0.3, 'under', True)):
            q = [(*H(*M(*p)), z) for p in ring]
            area = sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(q, q[1:] + q[:1]))
            if (area < 0) != flip: q = q[::-1]
            poly(q, mat)
    sides = [((e * a, v0), (e * b, v0), 3), ((e * b, v0), (e * b, v1), 3), ((e * b, v1), (e * a, v1), 3)]
    for p, q, n in sides:
        sd = side(p, q) if e < 0 else side(q, p)
        mx = H.uv(*sd.at(sd.L / 2, 1.0))
        cx = H.uv(*sd.at(sd.L / 2, -1.0))
        centre = (e * (a + b) / 2, (v0 + v1) / 2)
        if math.dist(mx, centre) < math.dist(cx, centre): sd = sd.flip()
        L = sd.L
        face(sd, 0, L, foot(sd), up(f1) + 0.1, 'brick')
        for s in (sd, sd.flip()):
            o = 0 if s is sd else -0.3
            face(s, 0, L, up(f1) - 0.1, up(f1) + 0.25, 'brick', o)
            face(s, 0, L, up(f2) - 0.45, up(f2) + 0.25, 'brick', o)
            face(s, 0, L, up(top) - 0.35, up(top), 'cream', o)
        for k in range(n + 1):
            c = min(max(L * k / n, 0.25), L - 0.25)
            box(sd, c - 0.25, c + 0.25, -0.35, 0.0, up(f1) + 0.25, up(f2) - 0.45, 'brick', skip='TB')
            box(sd, c - 0.18, c + 0.18, -0.35, 0.0, up(f2) + 0.25, up(top) - 0.35, 'white', skip='TB')
            if k < n:
                for f in (f1, f2): bars(sd, c + 0.2, L * (k + 1) / n - 0.2, up(f) + 0.2, 0.85, every=0.5, out=-0.15)
    for v, s in ((v0, -1), (v1, 1)):                            # the low roof over the ground floor's walls
        ua, ub = sorted((e * a, e * (b + 0.3)))
        pts = [M(ua, v), M(ub, v), M(ub, v + s * 1.3), M(ua, v + s * 1.3)]
        H.slab(pts, lambda u, q: g + 3.95 - 0.5 * abs(q - MID[1] - v), 0.18, inner=(0,))
        sd = side((ua, v + s), (ub, v + s)) if s > 0 else side((ub, v + s), (ua, v + s))
        face(sd, 0, sd.L, foot(sd), up(g + 3.3), 'brick')
        c = side((e * b, v), (e * b, v + s))
        if (c.n.dot(H.along) * e) < 0: c = c.flip()
        face(c, 0, c.L, foot(c), up(g + 3.4), 'brick')


def poolside():
    """The open brick-posted shelter at the end of the pool, and the black fence round the terrace."""
    P = turned(0, 0, 0)
    g, z0, z1, x0, x1 = 85.83, -1350.2, -1343.0, 1219.3, 1231.9
    m, k = (z0 + z1) / 2, 0.58
    roof_ = lambda x, y: up(91.5) - k * abs((P(0, m).y - y))
    for a, b in ((z0, m), (m, z1)):
        pts = [tuple(P(*q)) for q in ((x0, a), (x1, a), (x1, b), (x0, b))]
        spread(pts, roof_, 'roof')
        n = len(FACES)
        spread(pts, lambda x, y: roof_(x, y) - 0.2, 'stringer')
        for f in FACES[n:]: f[0].reverse()
    for x, flip in ((x0, False), (x1, True)):
        sd = Side(P(x, z0), P(x, z1))
        if flip: sd = sd.flip()
        for s0, s1 in ((0, sd.L / 2), (sd.L / 2, sd.L)):
            a, b = roof_(*sd.at(s0)), roof_(*sd.at(s1))
            quad((*sd.at(s0), a - 0.3), (*sd.at(s1), b - 0.3), (*sd.at(s1), b), (*sd.at(s0), a), 'fascia')
        for w in (sd, sd.flip()):
            face(w, 0.5, sd.L - 0.5, up(89.4) - 0.25, up(89.4) + 0.05, 'dark', -0.3 if w is sd else 0.35)
            face(w, sd.L / 2 - 0.12, sd.L / 2 + 0.12, up(89.4), up(91.2), 'dark', -0.3 if w is sd else 0.35)
        for s in (1.0, sd.L - 1.0): beam((*sd.at(s, -0.3), up(89.5)), (*sd.at(sd.L / 2, -0.3), up(90.7)), 0.15, 0.2, 'dark')
    for a, b in ((z0, -1), (z1, 1)):
        sd = Side(P(x0, a), P(x1, a)) if b > 0 else Side(P(x1, a), P(x0, a))
        face(sd, 0, sd.L, up(89.4) - 0.2, up(89.42), 'fascia')
    for x in (x0 + 0.7, (x0 + x1) / 2, x1 - 0.7):
        for z in (z0 + 0.7, z1 - 0.7): post(P(x, z), up(g) - 0.3, up(89.5), (1, 0), 0.62, 'brick')
    ring = [(1187.6, -1332.5), (1187.6, -1351.4), (1231.9, -1351.4), (1231.9, -1341.0)]
    for p, q in zip(ring, ring[1:]):
        sd = Side(P(*p), P(*q))
        for w in (sd, sd.flip()): bars(w, 0, w.L, up(g), 1.5, every=0.9, w=0.06)

    for k in range(11): lounger(P, 1194.6 + 2.0 * k + (0.6 if k > 6 else 0), -1347.9 + 0.12 * math.sin(k * 2.1))
    for x, z in ((1189.2, -1338.0), (1189.2, -1341.0)): lounger(P, x, z, -90)
    fireplace(P, 1190.3, -1349.9)
    for x, z in ((1198.4, -1350.6), (1216.8, -1350.6), (1219.0, -1333.6)): lantern(P(x, z))


def lounger(P, x, z, turn=0):
    """A red lounger on a dark base, its raised back away from the pool."""
    at = turned(x, z, turn)
    g = ground(*P(x, z))
    sd = Side(at(-0.36, 0.95), at(0.36, 0.95))            # its foot, towards the pool
    box(sd, 0, sd.L, -1.9, 0, g - 0.1, g + 0.3, 'dark', skip='TB')
    a, b, c, d = sd.at(0), sd.at(sd.L), sd.at(sd.L, -1.2), sd.at(0, -1.2)
    e, f = sd.at(sd.L, -1.95), sd.at(0, -1.95)
    quad((*a, g + 0.32), (*b, g + 0.32), (*c, g + 0.36), (*d, g + 0.36), 'cushion')
    quad((*d, g + 0.36), (*c, g + 0.36), (*e, g + 0.85), (*f, g + 0.85), 'cushion')
    quad((*f, g + 0.3), (*f, g + 0.85), (*e, g + 0.85), (*e, g + 0.3), 'dark')


def fireplace(P, x, z):
    """The brick fireplace at the terrace's north-west corner, its chimney drawn in, with low brick counters either side."""
    g = ground(*P(x, z))
    at = turned(x, z, -45)
    sd = Side(at(-3.0, 0.5), at(3.0, 0.5))
    for s0, s1 in ((0, 2.1), (3.9, 6.0)): box(sd, s0, s1, -0.8, 0, g - 0.2, g + 1.0, 'brick', skip='B')
    box(sd, 2.1, 3.9, -1.0, 0.1, g - 0.2, g + 1.5, 'brick', skip='BT')
    face(sd, 2.6, 3.4, g + 0.3, g + 1.05, 'dark', 0.12)
    lo = [sd.at(2.1, 0.1), sd.at(3.9, 0.1), sd.at(3.9, -1.0), sd.at(2.1, -1.0)]
    hi = [sd.at(2.6, -0.15), sd.at(3.4, -0.15), sd.at(3.4, -0.75), sd.at(2.6, -0.75)]
    for i in range(4):
        j = (i + 1) % 4
        quad((*lo[i], g + 1.5), (*lo[j], g + 1.5), (*hi[j], g + 2.9), (*hi[i], g + 2.9), 'brick')
    poly([(*q, g + 2.9) for q in hi], 'dark')


def lantern(c):
    """A black lamp post with its lantern."""
    g = ground(*c)
    tube(c, 0.09, g - 0.2, g + 3.3, 'dark', n=5, top=False)
    tube(c, 0.13, g + 3.3, g + 3.75, 'lamp', n=5, r1=0.2, top=False)
    tube(c, 0.26, g + 3.75, g + 4.1, 'dark', n=5, r1=0.0)


if WHICH == 'clubhouse':
    clubhouse()
    poolside()
else:
    apartments()
finish('the_grove_' + WHICH, MATS, __file__, high=5.0, floor=0.0)
