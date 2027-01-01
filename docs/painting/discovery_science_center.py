# Builds the Palouse Discovery Science Center on NE Nelson Court for Pullman Live (decision 0313).
#
# The two halls, one low and one tall, with their walls and roofs, the gabled porch and the long lean-to along the front
# are measured from the 2024 lidar survey. The centre's own photo (palousescience.net) gives the colours: a
# bright yellow side wall with upright concrete ribs, a mural along the front with a dark sea and red sea creatures
# under bands of tan, ochre and sky blue, a blue entrance, and the white name board on two terracotta posts. An older
# photo (theclio.com/entry/13935) shows the same ribs, corner windows and doors when it was all white.
# Estimates: the porch and lean-to are newer than both photos, so their colours and posts are a guess; the mural is only
# suggested, and where it ends is a guess; the back and the far side are plain white, as no photo shows them.
#
# usage: python -I discovery_science_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 1020.4,-2341.72 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/discovery_science_center.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(1020.4, -2341.72, 81.95)
MATS = {
    'yellow': ('trim', rgb(255, 206, 36)),
    'gold': ('trim', rgb(236, 176, 20)),
    'white': ('trim', rgb(250, 248, 240)),
    'pale': ('trim', rgb(218, 216, 208)),
    'sea': ('trim', rgb(18, 62, 64)),
    'red': ('trim', rgb(216, 44, 48)),
    'spot': ('trim', rgb(244, 132, 120)),
    'sky': ('trim', rgb(48, 184, 222)),
    'tan': ('trim', rgb(246, 196, 126)),
    'ochre': ('trim', rgb(198, 142, 56)),
    'blue': ('trim', rgb(44, 140, 212)),
    'post': ('trim', rgb(206, 116, 76)),
    'words': ('trim', rgb(108, 106, 128)),
    'orange': ('trim', rgb(240, 138, 48)),
    'flat': ('flat_roof', rgb(246, 246, 240)),
    'flat2': ('flat_roof', rgb(128, 134, 132)),
    'tin': ('siding', rgb(206, 214, 216)),
    'kit': ('iron', rgb(190, 184, 168)),
    'line': ('iron', rgb(104, 102, 98)),
    'frame': ('iron', rgb(206, 208, 208)),
    'dock': ('trim', rgb(186, 190, 192)),
    'bark': ('wood', rgb(146, 102, 78)),
    'stone': ('stone', rgb(168, 168, 172)),
    'leaf': ('shingle', rgb(104, 138, 82)),
    'pink': ('shingle', rgb(206, 72, 110)),
    'glass': ('glass', rgb(96, 128, 142)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
    'light': ('lamp', rgb(255, 236, 196)),
}
P = turned(1005.3, -2309.7, -30.5)        # along the front from its west corner, and out towards the lot
u = up
LOW, TALL = 86.85, 90.6
W0, WS, WE = 1.7, 26.0, 57.5              # the west wall, the step between the halls and the east wall
BACK, FRONT = -40.8, -3.5
RIB = 0.42


def side(a, b):
    return Side(P(*a), P(*b))


def ribbed(sd, top, mat, cap, pitch=3.05, holes=(), first=1.0, paint=None):
    """A concrete wall with a broad upright rib at every step. With `paint`, its bands are painted by `paint(s)` instead,
    which lists (height up to, colour) from the ground."""
    f = foot(sd)
    ribs = []
    s = first
    while s + 0.95 < sd.L + 0.1:
        ribs.append((s, min(s + 0.95, sd.L)))
        s += pitch
    clear = lambda a, b: not any(h[0] - 0.05 < b and h[1] + 0.05 > a for h in holes)
    ribs = [r for r in ribs if clear(*r)]
    if paint is None:
        holed(sd, f, top, list(holes), mat, step=30, lifts=False)
        for a, b in ribs: box(sd, a, b, 0, RIB, f, top - 0.16, mat, skip='KB')
    else:
        cuts = sorted({0.0, sd.L, *(x for r in ribs for x in r), *(x for h in holes for x in h[:2])})
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 0.02: continue
            on = any(r[0] - 0.01 < (a + b) / 2 < r[1] + 0.01 for r in ribs)
            o = RIB if on else 0.0
            n = max(1, round((b - a) / 1.05))
            hole = next((h for h in holes if h[0] - 0.01 < (a + b) / 2 < h[1] + 0.01), None)
            for k in range(n):
                p, q = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
                za = zb = f
                m = paint((p + q) / 2)
                A, B = paint(p, (p + q) / 2), paint(q, (p + q) / 2)
                for i, (_, colour) in enumerate(m):
                    ta = top if i == len(m) - 1 else min(top, max(za, A[i][0] if i < len(A) else za))
                    tb = top if i == len(m) - 1 else min(top, max(zb, B[i][0] if i < len(B) else zb))
                    if hole:
                        ta, tb = max(ta, za), max(tb, zb)
                        ya, yb = max(za, hole[3]), max(zb, hole[3])
                        if ta > ya: quad((*sd.at(p, o), ya), (*sd.at(q, o), yb), (*sd.at(q, o), max(tb, yb)), (*sd.at(p, o), ta), colour)
                    elif ta > za + 1e-4 or tb > zb + 1e-4:
                        quad((*sd.at(p, o), za), (*sd.at(q, o), zb), (*sd.at(q, o), tb), (*sd.at(p, o), ta), colour)
                    za, zb = ta, tb
            if on:
                for s, turn in ((a, 0), (b, 1)):
                    z = f
                    m = paint(s + (0.01 if not turn else -0.01))
                    for i, (t, colour) in enumerate(m):
                        t = top if i == len(m) - 1 else min(top, t)
                        if t <= z: continue
                        c = [(*sd.at(s, 0), z), (*sd.at(s, o), z), (*sd.at(s, o), t), (*sd.at(s, 0), t)]
                        poly(c[::-1] if turn else c, colour)
                        z = t
    box(sd, 0, sd.L, -0.3, RIB + 0.06, top - 0.16, top, cap, skip='')


G = u(82.2)


def mural(s, near=None, tall=False):
    """The front's painting, `s` metres along from the corner: what colour it is up to what height. `near` picks the
    part of the picture, so both edges of a strip belong to the same part."""
    at_ = s if near is None else near
    w = math.sin(s * 0.42)
    if tall:
        return [(G + 0.6 + 0.2 * w, 'sea'), (G + 3.0 + 0.4 * w, 'ochre'), (G + 6.4 + 0.35 * math.sin(s * 0.3 + 1), 'tan'), (99, 'sky')]
    sea = G + max(0.5, 3.55 - max(0.0, s - 6.0) * 0.42)
    if at_ < 4.4:
        lo = G + 0.35 + 0.25 * s
        hi = G + 2.0 - 0.22 * abs(s - 1.6) * 1.6
        return [(lo, 'sea'), (max(lo, hi), 'red'), (sea, 'sea'), (u(LOW) - 0.28 + 0.1 * w, 'red'), (99, 'sky')]
    if at_ < 8.5:
        return [(sea, 'sea'), (sea + 0.62, 'sky'), (sea + 0.62, 'sky'), (sea + 0.62, 'sky'), (99, 'tan')]
    if 11.5 < at_ < 14.6 or 17.0 < at_ < 19.4:
        return [(sea, 'sea'), (sea + 0.5, 'red'), (G + 2.0, 'red'), (G + 3.1 + 0.4 * w, 'red'), (99, 'tan')]
    return [(sea, 'sea'), (sea + 0.5, 'red' if at_ < 20 else 'ochre'), (G + 1.6, 'ochre'), (G + 2.9 + 0.35 * w, 'ochre'), (99, 'tan')]


# The low hall: the yellow side, the front with its mural, and the plain back.
flat([P(*p) for p in ((W0, BACK), (WS, BACK), (WS, FRONT), (W0, FRONT))], u(LOW), u(86.3), cap='white', back='pale', w=0.3, over=0.0, lip=0.3)
west = side((W0, BACK), (W0, FRONT))
wins = [(west.L - 4.1, west.L - 2.0, G + 0.75, G + 3.3), (8.0, 9.6, G + 0.9, G + 2.5), (17.2, 18.8, G + 0.9, G + 2.5)]
ribbed(west, u(LOW), 'yellow', 'gold', holes=wins)
for h in wins: window(west, *h, 2 if h[0] > 20 else 1, 1, 'yellow', 'frame', 0.16, 0.09)
L = west.L
for a, b, z0, z1, m in ((L - 1.95, L, G - 0.6, G + 3.3, 'sea'), (L - 1.95, L, G + 3.3, u(LOW) - 0.18, 'red'), (L - 1.95, L - 0.2, G + 0.2, G + 1.7, 'red')):
    face(west, a, b, z0, z1, m, RIB + (0.05 if m == 'red' and z0 < G + 1 else 0.03))
face(west, L - 1.97, L - 1.95, G - 0.6, u(LOW) - 0.18, 'sea', RIB + 0.03)
box(west, L - 1.95, L, 0, RIB + 0.02, G - 0.6, u(LOW) - 0.18, 'sea', skip='KBT')
for s, z, r in ((L - 1.5, G + 1.25, 0.11), (L - 1.15, G + 1.4, 0.08), (L - 0.8, G + 1.2, 0.1), (L - 1.3, u(LOW) - 0.5, 0.1), (L - 0.7, u(LOW) - 0.6, 0.12)):
    shape(west, s, RIB + 0.07, [(r * math.cos(k * math.pi / 3), z + r * math.sin(k * math.pi / 3)) for k in range(6)], 'spot')

front = side((W0, FRONT), (WS, FRONT))
door = (8.2, 11.4, G, G + 2.45)
slit = (5.15, 5.95, G + 0.9, G + 3.0)
ribbed(front, u(LOW), 'tan', 'blue', holes=[door], first=0.0, paint=mural)
box(front, slit[0] - 0.1, slit[1] + 0.1, 0, 0.1, slit[2] - 0.1, slit[3] + 0.1, 'frame', skip='K')
face(front, slit[0], slit[1], slit[2], slit[3], pick(9), 0.12)
# The blue entrance with its glass doors and the name over them.
opening(front, *door, 0.5, 'blue')
glazing(front, *door, 4, 1, 'frame', 'glass', 0.5, 'blue', reveal=False)
for s in (9.1, 9.8, 10.5): face(front, s - 0.05, s + 0.05, G, G + 2.45, 'frame', -0.44)
box(front, door[0] - 0.3, door[1] + 0.3, 0, RIB + 0.14, G + 2.45, G + 3.65, 'blue', skip='K')
for s in (door[0] - 0.3, door[1]): box(front, s, s + 0.3, 0, RIB + 0.14, G - 0.4, G + 2.45, 'blue', skip='KT')
box(front, 8.9, 10.7, RIB + 0.14, RIB + 0.2, G + 2.6, G + 3.5, 'white', skip='K')
for z, t, h, w in ((3.3, 'PALOUSE', 0.15, 0.7), (3.05, 'DISCOVERY', 0.24, 1.5), (2.8, 'SCIENCE CENTER', 0.15, 1.2)):
    text(front, 9.8, RIB + 0.22, G + z, t, h, 'words', width=w)
ribbed(side((WS, BACK), (W0, BACK)), u(LOW), 'white', 'pale')

# The tall hall.
flat([P(*p) for p in ((WS, BACK), (WE, BACK), (WE, FRONT + 0.3), (WS, FRONT + 0.3))], u(TALL), u(90.05), cap='white', back='pale', mat='flat2', w=0.35, over=0.0, lip=0.45)
ribbed(side((WS, FRONT + 0.3), (WE, FRONT + 0.3)), u(TALL), 'tan', 'blue', first=1.2, paint=lambda s, near=None: mural(s, near, True))
step = side((WS, BACK), (WS, FRONT + 0.3))
face(step, 0, step.L, u(86.2), u(TALL) - 0.1, 'white')
box(step, 0, step.L, -0.3, 0.06, u(TALL) - 0.16, u(TALL), 'pale', skip='')
face(side((WS, FRONT), (WS, FRONT + 0.3)), 0, 0.3, G - 0.6, u(TALL), 'sky')
east = side((WE, FRONT + 0.3), (WE, BACK))
docks = [(14.0, 17.6, G + 0.9, G + 4.4), (19.6, 23.2, G + 0.9, G + 4.4)]
ribbed(east, u(TALL), 'white', 'pale', holes=docks + [(6.0, 7.1, G, G + 2.2)])
for h in docks: roll_door(east, *h, mat='dock', line='line', wall_mat='white')
solid_door(east, 6.0, 7.1, G, 2.2, mat='dock', wall_mat='white')
box(east, 13.0, 24.0, 0, 2.2, foot(east), G + 0.9, 'stone', skip='KB')
ribbed(side((WE, BACK), (WS, BACK)), u(TALL), 'white', 'pale')

# The porch: a wide gable on four posts, and the lean-to that runs on from it along the front.
porch = side((8.4, 1.3), (15.2, 1.3))
eave, peak = u(86.9), u(87.85)
m = porch.L / 2
deep = -(1.3 - FRONT) - 2.2
for s0, s1, z0, z1 in ((-0.25, m, eave, peak), (m, porch.L + 0.25, peak, eave)):
    a, b, c, d = (*porch.at(s0, 0.3), z0), (*porch.at(s1, 0.3), z1), (*porch.at(s1, deep), z1), (*porch.at(s0, deep), z0)
    quad(a, b, c, d, 'tin')
    dn = lambda p: (p[0], p[1], p[2] - 0.2)
    quad(dn(d), dn(c), dn(b), dn(a), 'white')
    quad(dn(a), dn(b), b, a, 'blue')
    e = (d, a) if s0 < 0 else (b, c)
    quad(dn(e[0]), dn(e[1]), e[1], e[0], 'blue')
shape(porch, m, 0.05, [(-m, eave - 0.2), (m, eave - 0.2), (0, peak - 0.2)], 'sky')
box(porch, 0, porch.L, -0.25, 0.05, eave - 0.55, eave - 0.2, 'blue', skip='')
for s in (0.15, porch.L - 0.15):
    for o in (-0.1, -3.9):
        p = porch.at(s, o)
        box(porch, s - 0.15, s + 0.15, o - 0.15, o + 0.15, ground(*p) - 0.5, eave - 0.3, 'blue', skip='TB')
lean = side((15.5, 0.5), (30.0, 0.5))
hi, lo = u(86.3), u(85.05)
back = -(0.5 - FRONT) + 0.35
a, b, c, d = (*lean.at(0, 0.2), lo), (*lean.at(lean.L, 0.2), lo), (*lean.at(lean.L, back), hi), (*lean.at(0, back), hi)
quad(a, b, c, d, 'tin')
quad(*(dn(p) for p in (d, c, b, a)), 'white')
quad(dn(a), dn(b), b, a, 'blue')
quad(dn(b), dn(c), c, b, 'blue')
quad(dn(d), dn(a), a, d, 'blue')
for k in range(5):
    s = 0.2 + (lean.L - 0.4) * k / 4
    p = lean.at(s, 0)
    box(lean, s - 0.11, s + 0.11, -0.11, 0.11, ground(*p) - 0.5, lo - 0.1, 'blue', skip='TB')

# Roof units, the name board with its bed of stones and bark, and shrubs along the front.
for e, d, w, z, h in ((5.6, -28.0, 2.2, 86.3, 1.4), (17.4, -27.4, 2.6, 86.3, 1.6), (9.4, -16.0, 2.0, 86.3, 1.2), (21.0, -16.2, 1.8, 86.3, 1.2), (34.4, -26.2, 2.2, 90.1, 1.4),
                      (34.2, -18.4, 2.2, 90.1, 1.4), (49.3, -28.4, 2.2, 90.2, 1.5), (47.8, -11.6, 2.4, 90.2, 1.5), (34.8, -6.2, 1.6, 90.0, 1.1), (45.4, -20.0, 1.4, 90.1, 0.8)):
    crate(P, e - w / 2, e + w / 2, d - w / 2, d + w / 2, u(z) - 0.1, u(z) + h, 'kit', 'line')
p = at(998.6, -2302.4)
t = Vector((math.cos(math.radians(30)), math.sin(math.radians(30))))
s = Side(p - t * 1.7, p + t * 1.7)
gz = ground(*p)
box(s, 0.0, 3.4, -0.05, 0.05, gz + 0.55, gz + 2.1, 'white')
for a in (0.5, 2.9): box(s, a - 0.1, a + 0.1, -0.25, -0.05, gz - 0.4, gz + 1.9, 'post', skip='B')
for z, w, h, k in ((1.82, 'PALOUSE', 0.22, 1.25), (1.36, 'DISCOVERY', 0.44, 3.0), (0.84, 'SCIENCE CENTER', 0.22, 2.3)):
    text(s, 1.7, 0.07, gz + z, w, h, 'words' if h < 0.4 else 'orange', width=k)
ring = [s.at(a, o) for a, o in ((-0.9, -1.0), (-0.9, 1.5), (1.0, 2.3), (3.2, 2.2), (4.4, 1.2), (4.4, -1.0))]
poly([(*q, ground(*q) + 0.12) for q in ring], 'bark')
for a, o, r in ((-0.3, 0.9, 0.3), (0.6, 1.4, 0.24), (1.6, 1.0, 0.34), (2.5, 1.5, 0.22), (3.4, 0.9, 0.3)):
    q = s.at(a, o)
    bush(q, r, ground(*q), r * 1.1, 'stone', seed=a)
for a, o, r, m in ((3.9, -0.3, 0.8, 'pink'), (4.9, -0.9, 0.9, 'leaf'), (-0.9, -0.9, 0.9, 'leaf')):
    q = s.at(a, o)
    bush(q, r, ground(*q), r * 1.9, m, seed=a)
for e, d, r in ((31.5, -1.9, 0.9), (34.0, -2.0, 1.1), (36.4, -1.8, 0.9), (39.0, -2.0, 0.7), (3.0, -1.9, 0.5)):
    q = P(e, d)
    bush(q, r, ground(*q), r * 1.7, 'leaf', seed=e)

finish('discovery_science_center', MATS, __file__, high=6.0, floor=0.0)
