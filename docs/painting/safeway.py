# Builds the Safeway on SE Bishop Boulevard for Pullman Live (decision 0218): its true shape from
# its outline and the lidar ground, matched to three photos of its front and the aerial view.
#
# From the photos:
#   - the main entrance: two tan stucco blocks on stone piers with grey bases, the taller middle
#     between them with its arch, slatted sunshade, glass and red badge, all under flared grey
#     cornices, and the hipped roof behind (from the aerial view);
#   - the covered walk along the front under a grey standing-seam roof, on cream block columns with
#     grey bases, with black-framed windows behind (some with red posters);
#   - SAFEWAY in dark letters and the red badge on the cream wall over it;
#   - the little porch at the west end and the split-face tan block round the corner;
#   - the second, lower tower towards the east, its own hipped roof, and the cafe tables by it;
#   - the loading dock in the notch at the north-west, the pale flat roof and its units, and the
#     three painted crossings, from the aerial view.
# Estimates: the heights (scaled from the doors), the second tower's doors and the plain back walls.
#
# usage: python -I safeway.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs Safeway --grid 4 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/safeway.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('trim', rgb(226, 217, 196)),          # the cream stucco
    'tan': ('trim', rgb(196, 168, 134)),           # the towers' tan stucco
    'mould': ('trim', rgb(208, 184, 152)),         # the arch's mouldings
    'score': ('trim', rgb(164, 138, 110)),
    'tiles': ('trim', rgb(190, 184, 172)),         # the little square tiles
    'cream': ('stone', rgb(222, 210, 184)),        # the cream block columns and band
    'base': ('trim', rgb(146, 134, 120)),          # the grey bases
    'cornice': ('trim', rgb(134, 124, 112)),
    'lip': ('trim', rgb(172, 166, 154)),
    'stone': ('stone', rgb(172, 166, 154)),        # the stacked stone piers
    'joint': ('stone', rgb(132, 126, 116)),
    'block': ('stone', rgb(192, 160, 128)),        # the split-face block round the sides
    'course': ('trim', rgb(168, 140, 114)),
    'metal': ('iron', rgb(150, 148, 142)),         # the grey standing-seam roofs
    'seam': ('iron', rgb(182, 180, 174)),
    'soffit': ('trim', rgb(214, 206, 188)),
    'slat': ('trim', rgb(218, 214, 204)),
    'flat': ('flat_roof', rgb(198, 197, 188)),
    'white': ('trim', rgb(214, 214, 206)),
    'kit': ('iron', rgb(190, 192, 188)),
    'line': ('iron', rgb(74, 76, 78)),
    'frame': ('iron', rgb(34, 34, 38)),
    'door': ('trim', rgb(188, 162, 132)),
    'dock': ('siding', rgb(206, 204, 196)),
    'slab': ('trim', rgb(196, 192, 182)),          # the walk under the canopy
    'curb': ('trim', rgb(176, 70, 58)),            # its red-painted curb
    'paint': ('trim', rgb(232, 230, 222)),         # the painted crossings
    'poster': ('trim', rgb(190, 40, 52)),
    'wood': ('wood', rgb(170, 128, 84)),
    'umb': ('trim', rgb(230, 212, 170)),
    'dark': ('trim', rgb(52, 54, 60)),
    'fruit': ('trim', rgb(92, 140, 60)),
    'word': ('lamp', rgb(58, 62, 70)),
    'badge': ('lamp', rgb(204, 34, 44)),
    'white_lit': ('lamp', rgb(255, 252, 246)),
    'cafe': ('lamp', rgb(20, 108, 70)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(72, 104, 116)),
    'glass_dark': ('glass', rgb(40, 56, 64)),
}

# ---- 1. the outline (OpenStreetMap's) and the heights -------------------------------------------
NW0, NW1, W1, W0 = (-46.87, 48.79), (-47.17, 32.99), (-37.57, 32.39), (-37.97, -9.91)
F0, F1, E0, E1 = (-35.87, -10.11), (31.23, -11.51), (49.83, -12.51), (50.23, 46.49)
FL = 0.98                       # the floor, a curb over the lot along the front
FOOT[0] = 0.0
TOP = FL + 7.6                  # the side walls' cap
FT = FL + 7.9                   # the front's cornice
SOF, FAS, RISE = FL + 3.4, FL + 4.1, FL + 5.2      # the covered walk's ceiling, its roof's edge and where that meets the wall
FRONT, EASTF, STUB = Side(F0, F1), Side(F1, E0), Side(W0, F0)
EAST, NORTH, WN, DOCK, WEST = Side(E0, E1), Side(E1, NW0), Side(NW0, NW1), Side(NW1, W1), Side(W1, W0)
T0, TA, TB, T1 = 3.7, 9.4, 17.4, 23.1              # the main tower's blocks and the bay between them, along the front
C0, C1 = 55.0, 63.6                                # the second tower


def flared(points, z0, z1, closed=True, out=0.55):
    """A grey cornice flaring out from the wall to a pale lip."""
    sweep(points, [(0, z0), (out, z1 - 0.25), (out + 0.06, z1 - 0.25), (out + 0.06, z1), (-0.3, z1)], ['cornice', 'cornice', 'lip', 'lip'], closed, None if closed else 'cornice')


def block_wall(side, top, holes=()):
    """Split-face block with a smooth course every couple of metres."""
    z, k = ZB, 0
    marks = [FL + 0.2 + 2.4 * i for i in range(4)]
    for m in marks + [top]:
        m = min(m, top)
        if m - 0.18 > z:
            holed(side, z, m - 0.18 if m < top else top, holes, 'block')
        if m < top:
            holed(side, m - 0.18, m, holes, 'course')
        z = m


def pier(side, s, o, w=1.3):
    """A stone pier with stepped-out courses, on its grey base, with a lamp on its face."""
    h = w / 2
    box(side, s - h - 0.12, s + h + 0.12, o - 2 * h - 0.12, o + 0.12, ZB, FL + 1.3, 'base', skip='B')
    n = 9
    for k in range(n):
        z0, z1 = FL + 1.3 + (FL + 3.95 - FL - 1.3) * k / n, FL + 1.3 + (FL + 3.95 - FL - 1.3) * (k + 1) / n
        g = (0.0, 0.03, 0.012)[k % 3]
        box(side, s - h - g, s + h + g, o - 2 * h - g, o + g, z0, z1, 'stone', skip='B')
        face(side, s - h - g, s + h + g, z0, z0 + 0.035, 'joint', o + g + 0.01)
    box(side, s - 0.12, s + 0.12, o, o + 0.16, FL + 3.0, FL + 3.5, 'light')


def scored(side, s0, s1, z0, z1, out, mat='tan', rows=(), cols=()):
    """A stucco face with its scored lines."""
    holed(side, z0, z1, (), mat, s0, s1, out=out)
    for z in rows:
        face(side, s0, s1, z - 0.025, z + 0.025, 'score', out + 0.015)
    for s in cols:
        face(side, s - 0.025, s + 0.025, z0, z1, 'score', out + 0.015)


def tower_block(s0, s1, o0, o1, top, squares, side=FRONT):
    """One of the tan stucco blocks standing on the piers."""
    z0 = FL + 3.9
    mid = (s0 + s1) / 2
    rows = [z for z in (FL + 5.9, FL + 7.9) if z < top - 1]
    scored(side, s0, s1, z0, top - 0.7, o1, rows=rows, cols=[mid])
    l, r = Side(side.at(s0, o0), side.at(s0, o1)), Side(side.at(s1, o1), side.at(s1, o0))
    for e in (l, r):
        scored(e, 0, e.L, z0, top - 0.7, 0, rows=rows)
    b = Side(side.at(s1, o0), side.at(s0, o0))
    holed(b, TOP - 1, top - 0.7, (), 'tan')
    p = rect(side, s0, s1, o0, o1)
    quad(*[(*q, z0) for q in p[::-1]], 'soffit')
    flared(p, top - 0.7, top)
    spread(p, top - 0.1, 'flat')
    if squares:
        for x in (-0.62, 0.12):
            for z in (FL + 7.0, FL + 6.3):
                face(side, mid + x, mid + x + 0.44, z - 0.22, z + 0.22, 'tiles', o1 + 0.02)


def badge(side, s, out, z, size, letter=True):
    """The red badge: a plain rounded square with a white S."""
    r, h = size * 0.34, size / 2
    pts = []
    for cx, cz, a0 in ((h - r, h - r, 0), (r - h, h - r, 90), (r - h, r - h, 180), (h - r, r - h, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + a)), cz + r * math.sin(math.radians(a0 + a))) for a in (0, 30, 60, 90)]
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        quad((*side.at(s + b[0], out - 0.15), z + b[1]), (*side.at(s + a[0], out - 0.15), z + a[1]), (*side.at(s + a[0], out), z + a[1]), (*side.at(s + b[0], out), z + b[1]), 'badge')
    shape(side, s, out, [(x, z + y) for x, y in pts], 'badge')
    text(side, s, out + 0.02, z, 'S', size * 0.74, 'white_lit', res=2)


# ---- 2. the front wall: windows under the covered walk, the entrances' glass -----------------------
BAYS = [T1 + (C0 - T1) * k / 6 for k in range(7)]
WIN = [((a + b) / 2 - 2.0, (a + b) / 2 + 2.0, FL + 0.95, FL + 3.0) for a, b in zip(BAYS, BAYS[1:])]
PORCHW = [(0.5, 1.9, FL + 0.95, FL + 3.0), (2.3, 3.6, FL + 0.95, FL + 3.0)]
SIDEW = [(T0 + 1.6, T0 + 3.6, FL + 0.95, FL + 3.0), (T1 - 3.6, T1 - 1.6, FL + 0.95, FL + 3.0)]
D2 = (C0 + 2.2, C1 - 2.2)
HOLES = WIN + PORCHW + SIDEW + [(TA, TB, FL, FL + 5.4), (*D2, FL, FL + 3.0)]
holed(FRONT, ZB, FL + 0.25, HOLES, 'base')
holed(FRONT, FL + 0.25, FT - 0.7, HOLES, 'wall')
flared([tuple(FRONT.at(T1)), tuple(FRONT.at(C0))], FT - 0.7, FT, False)
flared([tuple(FRONT.at(0)), tuple(FRONT.at(T0))], FT - 0.7, FT, False)
for i, w in enumerate(WIN):
    glazing(FRONT, *w, 4 if i == 2 else 3, 2, glass=['glass', 'glass', 'glass_dark'])
    if i in (0, 1, 4):
        for a in ((2.72, 3.94) if i == 0 else (0.1, 2.6),):
            face(FRONT, w[0] + a[0], w[0] + a[1], w[2] + 0.06, w[2] + 0.98, 'poster', -0.06)
for w in PORCHW + SIDEW:
    glazing(FRONT, *w, 1, 2, glass='glass_dark')
for s in BAYS[1:6]:                      # flat pilasters behind the columns
    box(FRONT, s - 0.3, s + 0.3, 0, 0.18, ZB, SOF, 'cream', skip='BKT')
glazing(FRONT, D2[0], D2[1], FL + 2.2, FL + 3.0, 4, 1, reveal=False)
glass_doors(FRONT, *D2, FL, 2.2, pairs=2, reveal=False)
opening(FRONT, *D2, FL, FL + 3.0, 0.12, 'wall')

# ---- 3. the main tower ---------------------------------------------------------------------------------
M0, M1, MO, MT = 6.3, 20.5, 3.6, FL + 10.7           # the taller middle, and how far out its face stands
tower_block(T0, TA, -2.0, 4.4, FL + 9.6, True)
tower_block(TB, T1, -2.0, 4.4, FL + 9.6, True)
for s in (T0 + 0.75, TA - 0.75, TB + 0.75, T1 - 0.75):
    pier(FRONT, s, 4.3)
mid, hw, spring, crown = (TA + TB) / 2, (TB - TA) / 2, FL + 4.3, FL + 5.35
N = 14
arc = lambda d: [(-(hw) + 2 * hw * i / N, spring + d + (crown - spring) * (1 - (2 * i / N - 1) ** 2)) for i in range(N + 1)]
for (x0, z0), (x1, z1) in zip(arc(0), arc(0)[1:]):     # the face over the arch, and the arch's underside
    a, b, c, d = FRONT.at(mid + x0, MO), FRONT.at(mid + x1, MO), FRONT.at(mid + x1, 1.2), FRONT.at(mid + x0, 1.2)
    quad((*a, z0), (*b, z1), (*b, FL + 7.4), (*a, FL + 7.4), 'tan')
    quad((*d, z0), (*c, z1), (*b, z1), (*a, z0), 'mould')
holed(FRONT, FL + 7.4, MT - 0.7, (), 'tan', TA, TB, out=MO)
face(FRONT, TA, TB, FL + 7.88, FL + 7.93, 'score', MO + 0.015)
for d0, d1, o in ((0.0, 0.32, 0.22), (0.36, 0.68, 0.14), (0.72, 0.96, 0.07)):     # the arch's three stepped mouldings
    for (x0, z0), (x1, z1), (_, y0), (_, y1) in zip(arc(d0), arc(d0)[1:], arc(d1), arc(d1)[1:]):
        a, b, a_, b_ = FRONT.at(mid + x0, MO + o), FRONT.at(mid + x1, MO + o), FRONT.at(mid + x0, MO), FRONT.at(mid + x1, MO)
        quad((*a, z0), (*b, z1), (*b, y1), (*a, y0), 'mould')
        quad((*a, y0), (*b, y1), (*b_, y1), (*a_, y0), 'mould')
        quad((*a_, z0), (*b_, z1), (*b, z1), (*a, z0), 'score')
for s, f in ((TA, 1), (TB, 0)):                      # the bay's inner sides, behind the piers
    e = Side(FRONT.at(s, 1.2), FRONT.at(s, 0)) if f else Side(FRONT.at(s, 0), FRONT.at(s, 1.2))
    holed(e, ZB, FL + 5.4, (), 'wall')
    holed(e.flip(), ZB, FL + 5.4, (), 'wall', out=0.06)        # and from outside, where the walk passes behind the piers
GW = FRONT.part(TA, TB, 1.2)                         # the entrance's glass, set back under the arch
gz = lambda x: spring + (crown - spring) * (1 - ((x - GW.L / 2) / hw) ** 2)
for k in range(8):
    x0, x1 = GW.L * k / 8, GW.L * (k + 1) / 8
    a, b = GW.at(x0), GW.at(x1)
    quad((*a, ZB), (*b, ZB), (*b, gz(x1)), (*a, gz(x0)), 'glass_dark' if k % 3 == 1 else 'glass')
    if k:
        face(GW, x0 - 0.05, x0 + 0.05, FL, gz(x0), 'frame', 0.03)
for z in (FL + 0.06, FL + 2.4, FL + 3.6):
    face(GW, 0, GW.L, z - 0.06, z + 0.06, 'frame', 0.035)
for x in (GW.L * 0.28, GW.L * 0.72):                 # the two pairs of sliding doors
    glass_doors(GW, x - 1.0, x + 1.0, FL, 2.4, reveal=False, depth=-0.04)
box(FRONT, TA, TB, MO - 0.1, MO + 0.05, FL + 3.72, FL + 3.9, 'slat')      # the slatted sunshade across the bay
box(FRONT, TA, TB, 1.9, 2.05, FL + 3.72, FL + 3.9, 'slat')
for k in range(21):
    s = TA + 0.2 + (TB - TA - 0.4) * k / 20
    box(FRONT, s - 0.05, s + 0.05, 1.5, MO + 0.75, FL + 3.9, FL + 4.12, 'slat')
ml, mr = Side(FRONT.at(M0, -9.5), FRONT.at(M0, MO)), Side(FRONT.at(M1, MO), FRONT.at(M1, -9.5))
for e in (ml, mr):
    holed(e, TOP - 1, MT - 0.7, (), 'tan')
holed(Side(FRONT.at(M1, -9.5), FRONT.at(M0, -9.5)), TOP - 1, MT - 0.7, (), 'tan')
for a, b in ((M0, TA), (TB, M1)):
    face(FRONT, a, b, FL + 9.0, MT - 0.7, 'tan', MO)
mp = rect(FRONT, M0, M1, -9.5, MO)
flared(mp, MT - 0.7, MT)


def hip(p, z, rise, seams=5):
    """A four-sided metal roof to a point, with its seams."""
    c = sum((Vector(q) for q in p), Vector((0, 0))) / 4
    top = (c.x, c.y, z + rise)
    for a, b in zip(p, p[1:] + p[:1]):
        a, b = Vector(a), Vector(b)
        poly([(*a, z), (*b, z), top], 'metal')
        n = Side(a, b).n
        for k in range(1, 2 * seams):
            f = k / (2 * seams)
            q = a.lerp(b, f)
            u = 1 - abs(2 * f - 1)
            r = q.lerp(c, u) if f == 0.5 else q - n * ((c - q).dot(-n)) * u
            t = (b - a).normalized() * 0.04
            quad((*(q - t), z + 0.03), (*(q + t), z + 0.03), (*(r + t), z + rise * u + 0.03), (*(r - t), z + rise * u + 0.03), 'seam')


hip(mp, MT - 0.02, 1.9)
badge(FRONT, mid, MO + 0.2, FL + 8.15, 1.7)
text(FRONT, mid, MO + 0.1, FL + 6.95, 'SAFEWAY', 0.42, 'word', width=1.9)

# ---- 4. the covered walk and the porch at its west end ----------------------------------------------------
CO = 4.0


def covered(s0, s1, west=False):
    """A stretch of the covered walk's roof: its fascia, ceiling and sloping seamed metal."""
    pts = ([tuple(FRONT.at(s0, 0))] if west else []) + [tuple(FRONT.at(s0, CO)), tuple(FRONT.at(s1, CO))]
    sweep(pts, [(-0.02, SOF), (0.0, SOF), (0.0, FAS - 0.38), (0.12, FAS - 0.3), (0.12, FAS - 0.08), (0.2, FAS)], ['cream', 'cream', 'cream', 'wall', 'lip'])
    a, b, c, d = FRONT.at(s0, 0), FRONT.at(s1, 0), FRONT.at(s1, CO), FRONT.at(s0, CO)
    quad((*a, SOF), (*b, SOF), (*c, SOF), (*d, SOF), 'soffit')
    o = CO + 0.2
    e0 = s0 - 0.2 if west else s0
    r0 = s0 + 3.0 if west else s0
    quad((*FRONT.at(e0, o), FAS), (*FRONT.at(s1, o), FAS), (*FRONT.at(s1, 0), RISE), (*FRONT.at(r0, 0), RISE), 'metal')
    if west:
        poly([(*FRONT.at(e0, 0), FAS), (*FRONT.at(e0, o), FAS), (*FRONT.at(r0, 0), RISE)], 'metal')
    n = round((s1 - s0) / 0.55)
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        lo, hi = 0.0, 1.0
        if west and s < r0:
            hi = max(0.02, (s - e0) / (r0 - e0))
        zz = FAS + (RISE - FAS) * hi
        quad((*FRONT.at(s - 0.035, o), FAS + 0.03), (*FRONT.at(s + 0.035, o), FAS + 0.03), (*FRONT.at(s + 0.035, o * (1 - hi)), zz + 0.03), (*FRONT.at(s - 0.035, o * (1 - hi)), zz + 0.03), 'seam')


def post(s, o=CO - 0.15):
    """A cream block column on its grey base."""
    box(FRONT, s - 0.42, s + 0.42, o - 0.84, o, ZB, FL + 1.15, 'base', skip='B')
    box(FRONT, s - 0.31, s + 0.31, o - 0.73, o - 0.11, FL + 1.15, SOF, 'cream', skip='BT')


covered(T1, C0)
covered(-0.2, T0, west=True)
post(0.35)
for s in BAYS[1:6]:
    post(s)
for a, b in zip(BAYS, BAYS[1:]):         # the lights in its ceiling
    c = FRONT.at((a + b) / 2, 2.0)
    poly([(c.x + 0.17 * math.cos(-k * math.pi / 3), c.y + 0.17 * math.sin(-k * math.pi / 3), SOF - 0.01) for k in range(6)], 'light')
text(FRONT, 37.6, 0.12, FL + 6.3, 'SAFEWAY', 1.1, 'word', width=6.0, res=2)
badge(FRONT, 42.0, 0.2, FL + 6.3, 1.65)

# ---- 5. the second tower ----------------------------------------------------------------------------------------
tower_block(C0, C1, -4.2, 4.6, FL + 8.9, False)
for s in (C0 + 0.75, C0 + 2.7, C1 - 2.7, C1 - 0.75):
    pier(FRONT, s, 4.5, 1.2)
hip(rect(FRONT, C0, C1, -4.2, 4.6), FL + 8.88, 1.5, 3)
m = (C0 + C1) / 2 + 2.1                  # the round green cafe sign (its real picture isn't copied)
ring = lambda r: [(r * math.cos(k * math.pi / 10), FL + 6.9 + r * math.sin(k * math.pi / 10)) for k in range(20)]
shape(FRONT, m, 4.72, ring(0.85), 'white_lit')
shape(FRONT, m, 4.74, ring(0.77), 'cafe')
text(FRONT, m, 4.76, FL + 6.9, 'STARBUCKS', 0.24, 'white_lit', width=1.3)
box(Side(FRONT.at(C1, 0), FRONT.at(FRONT.L, 0)), 0, FRONT.L - C1, -0.35, 0.05, FT - 0.7, FT, 'cornice', skip='B')

# ---- 6. the walk under it all, its red curb, and what stands on it ------------------------------------------------
SL = 5.0
P = [tuple(FRONT.at(-0.3, 0)), tuple(FRONT.at(-0.3, SL)), tuple(FRONT.at(FRONT.L, SL)), tuple(FRONT.at(FRONT.L, 0))]
for k in range(8):
    a, b = FRONT.L * k / 8 - (0.3 if k == 0 else 0), FRONT.L * (k + 1) / 8
    quad((*FRONT.at(a, SL - 0.2), FL), (*FRONT.at(b, SL - 0.2), FL), (*FRONT.at(b, 0), FL), (*FRONT.at(a, 0), FL), 'slab')
    quad((*FRONT.at(a, SL), FL), (*FRONT.at(b, SL), FL), (*FRONT.at(b, SL - 0.2), FL), (*FRONT.at(a, SL - 0.2), FL), 'curb')
    face(FRONT, a, b, -0.6, FL, 'curb', SL)
holed(Side(P[0], P[1]), -0.6, FL, (), 'slab'); holed(Side(P[2], P[3]), -0.6, FL, (), 'slab')


def bench(s, o):
    box(FRONT, s - 0.8, s + 0.8, o - 0.2, o + 0.2, FL + 0.42, FL + 0.48, 'dark')
    box(FRONT, s - 0.8, s + 0.8, o - 0.24, o - 0.2, FL + 0.55, FL + 0.9, 'dark')
    for x in (-0.65, 0.65):
        box(FRONT, s + x - 0.03, s + x + 0.03, o - 0.2, o + 0.2, FL, FL + 0.42, 'dark', skip='BT')


bench(1.2, 0.6); bench(BAYS[3], 0.75); bench(BAYS[5], 0.75)
for s, o, w, h, mat in ((BAYS[0] + 0.6, 0.6, 1.0, 0.9, 'wood'), (BAYS[1] + 1.0 - 0.4, 0.7, 0.9, 0.8, 'wood'), (BAYS[4] + 0.9, 0.7, 1.1, 0.8, 'wood'), (TB - 0.8, 2.6, 1.1, 0.75, 'wood'), (TA + 0.8, 2.6, 1.1, 0.75, 'wood')):
    box(FRONT, s - w / 2, s + w / 2, o - 0.45, o + 0.45, FL, FL + h, mat, skip='B')      # firewood and produce bins
    if o > 2:
        box(FRONT, s - w / 2 + 0.08, s + w / 2 - 0.08, o - 0.37, o + 0.37, FL + h, FL + h + 0.22, 'fruit', skip='B')


def cafe_table(p, z):
    """A round table under a cream umbrella, with its chairs."""
    tube(p, 0.035, z, z + 2.45, 'line', n=5)
    tube(p, 0.45, z + 0.7, z + 0.75, 'dark', n=8)
    e = [(p.x + 1.25 * math.cos(math.pi * k / 4), p.y + 1.25 * math.sin(math.pi * k / 4)) for k in range(8)]
    for a, b in zip(e, e[1:] + e[:1]):
        poly([(*a, z + 2.05), (*b, z + 2.05), (p.x, p.y, z + 2.55)], 'umb')
        poly([(*b, z + 2.05), (*a, z + 2.05), (p.x, p.y, z + 2.47)], 'umb')
    for k in range(3):
        q = Vector((p.x + 0.8 * math.cos(k * 2.09 + 0.5), p.y + 0.8 * math.sin(k * 2.09 + 0.5)))
        sd = Side(q, q + FRONT.t)
        box(sd, -0.2, 0.2, -0.2, 0.2, z + 0.42, z + 0.47, 'dark')
        box(sd, -0.2, 0.2, -0.2, -0.17, z, z + 0.85, 'dark', skip='BT')


for s, o in ((BAYS[5] - 1.6, 3.0), (BAYS[5] + 2.6, 3.0)):
    cafe_table(FRONT.at(s, o), FL)
for x, y in ((36.6, -15.0), (43.2, -15.4)):
    cafe_table(Vector((x, y)), ground(x, y) + 0.04)

# ---- 7. the crossings painted from the doors to the lot ------------------------------------------------------------


def crossing(x0, x1, y0, y1, step=0.85, w=0.38):
    n = round((y1 - y0) / step)
    k = max(1, round((x1 - x0) / 4))
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        for j in range(k):
            a, b = x0 + (x1 - x0) * j / k, x0 + (x1 - x0) * (j + 1) / k
            quad(*[(p, q, ground(p, q) + 0.05) for p, q in ((a, y - w / 2), (b, y - w / 2), (b, y + w / 2), (a, y + w / 2))], 'paint')


crossing(-28.4, -14.7, -23.2, -16.2)
crossing(4.6, 6.6, -25.4, -16.6, 0.8)
crossing(19.1, 25.6, -24.8, -17.4)

# ---- 8. the split-face sides, the dock and the back -----------------------------------------------------------------
block_wall(STUB, TOP)
block_wall(EASTF, TOP, [(12.0, 13.0, FL, FL + 2.15)])
solid_door(EASTF, 12.0, 13.0, FL, 2.15, wall_mat='block')
block_wall(EAST, TOP, [(30.0, 31.0, FL + 2.4, FL + 4.55)])
solid_door(EAST, 30.0, 31.0, FL + 2.4, 2.15, wall_mat='block')
block_wall(NORTH, TOP)
block_wall(WN, TOP)
DD = [(1.2, 4.0), (5.4, 8.2)]
block_wall(DOCK, TOP, [(a, b, FL, FL + 3.0) for a, b in DD])
for a, b in DD:
    roll_door(DOCK, a, b, FL, FL + 3.0, wall_mat='block')
    for q0, q1, z0, z1 in ((a - 0.35, a, FL, FL + 3.35), (b, b + 0.35, FL, FL + 3.35), (a - 0.35, b + 0.35, FL + 3.0, FL + 3.35)):
        box(DOCK, q0, q1, 0, 0.45, z0, z1, 'line', skip='K')          # the black dock shelters
    for s in (a + 0.3, b - 0.3):
        box(DOCK, s - 0.15, s + 0.15, 0, 0.18, FL - 0.75, FL - 0.1, 'line', skip='K')
block_wall(WEST, TOP, [(6.0, 7.0, FL - 0.3, FL + 1.85), (30.0, 31.0, FL - 0.3, FL + 1.85)])
for s in (6.0, 30.0):
    solid_door(WEST, s, s + 1.0, FL - 0.3, 2.15, wall_mat='block')
for sd, s in ((WEST, 14.0), (WEST, 24.0), (NORTH, 20.0), (NORTH, 50.0), (NORTH, 80.0), (EAST, 15.0), (EAST, 45.0)):
    box(sd, s - 0.2, s + 0.2, 0, 0.25, FL + 4.9, FL + 5.15, 'light', skip='K')

# ---- 9. the pale flat roof and its units (from the aerial view) ---------------------------------------------------------
BODY = [NW1, W1, W0, F0, F1, E0, E1, NW0]
parapet(BODY, TOP, FL + 6.9, 'lip', 'white')
AXIS = NORTH.flip()                      # along the back wall, west to east, so -o is towards the front


def on_roof(x, y, w, d, h, mat='kit'):
    v = Vector((x, y)) - AXIS.a
    unit(AXIS, v.dot(AXIS.t), v.dot(AXIS.n), w, d, FL + 6.9, h, mat)


on_roof(18.8, 34.9, 2.8, 10.2, 1.7, 'white')
on_roof(18.8, 45.3, 2.2, 2.8, 1.0); on_roof(24.0, 45.0, 2.2, 2.8, 1.0)
for cx in (23.9, 28.6):                  # the two banks of condensers with their fans
    v = Vector((cx, 35.0)) - AXIS.a
    s, o, z = v.dot(AXIS.t), v.dot(AXIS.n), FL + 6.9
    box(AXIS, s - 1.2, s + 1.2, o - 4.2, o + 4.2, z + 0.4, z + 1.4, 'kit')
    for i in range(5):
        for j in (-0.6, 0.6):
            c = AXIS.at(s + j, o - 3.3 + 1.65 * i)
            poly([(c.x + 0.45 * math.cos(k * math.pi / 4), c.y + 0.45 * math.sin(k * math.pi / 4), z + 1.42) for k in range(8)], 'line')
for x, y, w, d, h in ((-4.6, 12.6, 1.4, 1.4, 0.6), (-2.6, 2.4, 1.6, 1.6, 0.6), (32.1, 7.4, 3.6, 2.0, 0.9), (39.8, 9.2, 3.2, 1.8, 0.9), (41.7, 35.8, 3.2, 1.6, 0.9), (13.7, 37.5, 1.4, 1.4, 0.7), (33.4, 0.0, 1.2, 1.4, 0.8), (-10.0, 0.6, 0.9, 1.4, 0.8)):
    on_roof(x, y, w, d, h)

finish('safeway', MATS, __file__, high=8.0, floor=FL)
