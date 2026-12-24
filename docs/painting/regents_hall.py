# Builds Regents Hall for Pullman Live (decision 0234): Barnard and McGregor halls, the two long wings
# Paul Thiry raised on columns in 1952, the open decks where they meet, and Stearns Hall behind them.
# To its true shape from its outline and the lidar ground, matched to photos and the aerial view.
#
# From WSU Housing's photo of the courtyard, Wikimedia Commons' two photos of 2017 and WSU's floor plans:
#   - four storeys of smooth cream walls lifted off the ground, lawn and walks running under them;
#   - on the outside, brown piers every second room from the ground to the eaves, eighteen rooms to
#     a floor, and strips of windows from pier to pier;
#   - on the courtyard side, a window for each single room and a double one for each pair, a chamfered
#     corner between the wings, and the ramp towers that stand out from the middle of each wing;
#   - the corner: brown end walls and four open decks with white rails and smoked glass, the top deck
#     running out to the wings' faces, all under one deep roof;
#   - thin dark roof edges over a tan soffit.
# From the lidar survey: every roof's height. From the aerial view: the roofs' boxes, Stearns Hall's
# white roof with its walled plant yard, and its covered loading side.
# Estimates: Stearns Hall's walls, the wings' far ends, what stands under the wings, and the links' walls:
# no current photo shows them.
#
# usage: blender -b -P regents_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Regents Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/regents_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('flat_roof', rgb(240, 230, 218)),
    'brown': ('flat_roof', rgb(126, 100, 86)),          # the piers and the corner's end walls
    'under': ('flat_roof', rgb(104, 86, 78)),          # the undersides, and what stands below them
    'soffit': ('flat_roof', rgb(204, 188, 170)),
    'edge': ('trim', rgb(78, 78, 84)),
    'roof': ('flat_roof', rgb(92, 94, 100)),
    'white_roof': ('flat_roof', rgb(238, 238, 234)),
    'rail': ('trim', rgb(236, 236, 232)),
    'smoked': ('flat_roof', rgb(112, 106, 104)),       # the decks' glass panels
    'deck': ('trim', rgb(196, 184, 172)),
    'frame': ('trim', rgb(200, 204, 202)),
    'glass': ('glass', rgb(78, 108, 124)),
    'curtain': ('glass', rgb(122, 152, 158)),     # rooms with their pale curtains drawn
    'glass_dark': ('glass', rgb(46, 62, 74)),
    'kit': ('iron', rgb(176, 178, 176)),
    'line': ('iron', rgb(84, 88, 94)),
    'door': ('trim', rgb(150, 116, 96)),
    'bronze': ('iron', rgb(132, 118, 100)),
    'stone': ('stone', rgb(150, 146, 140)),
    'chair': ('trim', rgb(214, 196, 160)),
    'light': ('lamp', rgb(255, 236, 196)),
}
RNG = random.Random(1952)

LOW, FLOOR = 3.1, 2.66                   # the wings' underside, and each storey
TOP = LOW + 4 * FLOOR                    # the soffit
SLAB = 0.35                              # the roof's edge
W = 10.4                                 # the wings' depth (WSU's floor plans)
BAYS = 9                                 # pairs of rooms along each front
FOOT[0] = 0.0

# The outline's two long fronts, moved in to the wall behind the piers.
A1, A2 = Vector((-58.54, 0.76)), Vector((-8.14, -56.94))
B1, B2 = Vector((8.46, -58.64)), Vector((72.26, -14.24))
BARNARD = Side(A1, A2).part(0, (A2 - A1).length, -0.45)
MCGREGOR = Side(B1, B2).part(0, (B2 - B1).length, -0.45)


def back(side, d):
    """The line d metres behind a front."""
    return side.part(0, side.L, -d)


def down(outline, z, mat):
    """A face over an outline, facing the ground."""
    k = len(FACES)
    spread(outline, z, mat)
    FACES[k:] = [(pts[::-1], m_) for pts, m_ in FACES[k:]]


def pane():
    r = RNG.random()
    return 'glass_dark' if r < 0.22 else 'curtain' if r < 0.62 else 'glass'


def strip_window(side, s0, s1, z0, z1, marks, rooms=1, out=0.0):
    """A strip of windows in thin metal frames, flush with the wall as in the photos, with a dark drip
    edge over it: `marks` are where the bars stand (0 to 1 along it)."""
    for k in range(rooms):
        face(side, s0 + (s1 - s0) * k / rooms, s0 + (s1 - s0) * (k + 1) / rooms, z0, z1, pane(), out + 0.04)
    for m in marks:
        s = min(max(s0 + (s1 - s0) * m, s0 + 0.05), s1 - 0.05)
        face(side, s - 0.05, s + 0.05, z0, z1, 'frame', out + 0.07)
    face(side, s0, s1, z0 - 0.04, z0 + 0.06, 'frame', out + 0.075)
    face(side, s0 - 0.05, s1 + 0.05, z1 - 0.04, z1 + 0.07, 'edge', out + 0.08)


def plain(side, z0, z1, floors=(), step=9.0, s0=0.0, s1=None):
    """A smooth wall in lifts at the floors, so its painted light can change up it."""
    marks = [z0, *[z for z in floors if z0 < z < z1], z1]
    for lo, hi in zip(marks, marks[1:]):
        holed(side, lo, hi, [], 'wall', s0, s1, step, lifts=False)


SILL, HEAD = 0.95, 2.25                  # the windows' foot and top above each floor


def front(side):
    """A wing's outer face: nine bays between brown piers, two rooms to a bay."""
    w = side.L / BAYS
    holes, z = [], lambda f: LOW + f * FLOOR
    for b in range(BAYS):
        for f in range(4):
            holes.append((b * w + 0.42, (b + 1) * w - 0.42, z(f) + SILL, z(f) + HEAD))
    plain(side, LOW, TOP, (z(1), z(3)), w)
    for h in holes:
        strip_window(side, *h, (0, 0.38, 0.5, 0.88, 1), rooms=2)
    for b in range(BAYS + 1):
        s = min(max(b * w, 0.3), side.L - 0.3)
        c = side.at(s)
        box(side, s - 0.3, s + 0.3, -0.35, 0.42, ground(c.x, c.y) - 1.2, TOP, 'brown', skip='TBK')
        face(side.flip(), side.L - s - 0.3, side.L - s + 0.3, ground(c.x, c.y) - 1.2, LOW, 'brown', 0.35)


# Where the courtyard side's windows are, from the corner outwards (metres, then how many panes), as the
# rooms lie on the plans; and from the wing's far end inwards.
NEAR = [(0.4, 2.4, 2), (3.0, 8.1, 4), (8.7, 13.8, 4), (14.4, 19.4, 4), (20.0, 22.5, 2), (23.5, 24.2, 1)]
FAR = [(3.7, 8.7, 4), (9.3, 14.4, 4), (15.0, 20.0, 4), (20.6, 23.1, 2), (24.1, 24.8, 1)]


def courtyard(side, corner_at_start, tower):
    """A wing's courtyard face, with its windows measured from the corner and from the far end."""
    spans = []
    for a, b, n in NEAR:
        spans.append((a, b, n) if corner_at_start else (side.L - b, side.L - a, n))
    for a, b, n in FAR:
        spans.append((side.L - b, side.L - a, n) if corner_at_start else (a, b, n))
    for a, b in ((0, tower[0]), (tower[1], side.L)):
        plain(side, LOW, TOP, (LOW + FLOOR, TOP - FLOOR), 9, a, b)
    for a, b, n in spans:
        for f in range(4):
            z = LOW + f * FLOOR
            marks = {4: (0, 0.13, 0.5, 0.87, 1), 2: (0, 0.75, 1), 1: (0, 1)}[n]
            strip_window(side, a, b, z + SILL, z + HEAD, marks, rooms=2 if n == 4 else 1)


# ---- the two wings ---------------------------------------------------------------------------------
bi, mi = back(BARNARD, W), back(MCGREGOR, W)
C = meet(bi, mi)                                   # where the courtyard faces would meet
front(BARNARD)
front(MCGREGOR)
ba, mc = C - bi.t * 1.5, C + mi.t * 1.5            # the chamfer between them
B_IN, M_IN = Side(ba, bi.a), Side(mi.b, mc)        # anticlockwise: the outside is the courtyard
TOWER_B = (B_IN.L - 40.5, B_IN.L - 32.7)
TOWER_M = (M_IN.L - 40.0, M_IN.L - 32.2)
courtyard(B_IN, True, TOWER_B)
courtyard(M_IN, False, TOWER_M)
cham = Side(mc, ba)
plain(cham, LOW, TOP)
for f in range(4):
    strip_window(cham, 0.35, cham.L - 0.35, LOW + f * FLOOR + SILL, LOW + f * FLOOR + HEAD, (0, 0.5, 1))
END_B, END_M = Side(bi.a, BARNARD.a), Side(MCGREGOR.b, mi.b)
for s in (END_B, END_M):                           # the far ends, down to the ground under the stairs
    holed(s, LOW, TOP, [], 'wall', step=W / 2, lifts=False)
    st = s.part(0, 3.4) if s is END_B else s.part(s.L - 3.4, s.L)
    face(st, 0, st.L, ZB, LOW, 'wall')
    st2 = Side(st.b, st.b - s.n * 5.5) if s is END_B else Side(st.a - s.n * 5.5, st.a)
    face(st2, 0, 5.5, ZB, LOW, 'wall')
    for e in (st, st2):                            # and their inner faces, seen from under the wing
        face(e.flip(), 0, e.L, ZB, LOW, 'wall', 0.2)

# ---- the corner: brown end walls, the lounges' glass and the open decks ----------------------------
CB, CM = Side(BARNARD.b, bi.b), Side(mi.a, MCGREGOR.a)      # the wings' end walls, facing the decks
face(CB, 0, W, LOW, TOP, 'brown')
face(CM, 0, W, LOW, TOP, 'brown')
do_b, do_m = back(BARNARD, 2.4), back(MCGREGOR, 2.4)        # the decks' edges
lo_b, lo_m = back(BARNARD, 5.0), back(MCGREGOR, 5.0)        # the lounges' glass
D = meet(do_b, do_m)
L = meet(lo_b, lo_m)
eb, em = meet(do_b, CB), meet(do_m, CM)
lb, lm = meet(lo_b, CB), meet(lo_m, CM)
FACE_B, FACE_M = BARNARD.at(BARNARD.L, 0.42), MCGREGOR.at(0, 0.42)


def railing(points, z):
    """White rails with smoked glass between them, seen from both sides."""
    for a, b in zip(points, points[1:]):
        s = Side(a, b)
        n = max(1, round(s.L / 1.9))
        for side, flip in ((s, False), (s.flip(), True)):
            face(side, 0, s.L, z + 0.1, z + 1.0, 'smoked', 0.02)
            face(side, 0, s.L, z + 1.0, z + 1.1, 'rail', 0.05)
            for k in range(n + 1):
                c = min(max(s.L * k / n, 0.04), s.L - 0.04)
                face(side, c - 0.04, c + 0.04, z + 0.1, z + 1.0, 'rail', 0.05)
        box(s, 0, s.L, -0.05, 0.05, z + 1.09, z + 1.13, 'rail', skip='FKLR')


for f in range(4):
    z = LOW + f * FLOOR
    edge = [eb, D, em]
    if f == 3:                                              # the top deck runs out to the wings' faces
        edge = [FACE_B, eb + BARNARD.t * 2.0, D, em - MCGREGOR.t * 2.0, FACE_M]
    plate = edge + [C]
    spread(plate, z + 0.12, 'deck')
    down(plate, z - 0.12 if f else z, 'under')
    for a, b in zip(edge, edge[1:]):
        face(Side(a, b), 0, (b - a).length, z - 0.14, z + 0.13, 'rail', 0.01)
    railing(edge, z + 0.12)
    for s, n in ((Side(lb, L), 3), (Side(L, lm), 3)):
        face(s, 0, s.L, z + 0.12, z + 2.35, 'glass' if (f + n) % 3 else 'glass_dark')
        face(s, 0, s.L, z + 2.35, z + FLOOR, 'under')
        for k in range(n + 1):
            c = min(max(s.L * k / n, 0.09), s.L - 0.09)
            face(s, c - 0.09, c + 0.09, z + 0.12, z + 2.35, 'under', 0.03)
    for along, out in ((0.32, 1.1), (0.6, 1.0)):            # chairs out on the decks
        s = Side(L, lm) if f % 2 else Side(lb, L)
        box(s, s.L * along - 0.28, s.L * along + 0.28, out - 0.28, out + 0.28, z + 0.12, z + 0.5, 'chair', skip='B')
        box(s, s.L * along - 0.28, s.L * along + 0.28, out - 0.28, out - 0.2, z + 0.5, z + 0.95, 'chair', skip='B')

# ---- under the wings: the soffit, round columns, and the closed rooms ------------------------------
down([BARNARD.a, BARNARD.b, C, ba, bi.a], LOW, 'under')
down([MCGREGOR.a, MCGREGOR.b, mi.b, mc, C], LOW, 'under')
down([ba, C, mc], LOW, 'under')
for s, start in ((BARNARD, 0), (MCGREGOR, 0)):
    w = s.L / BAYS
    for k in range(1, BAYS):
        c = s.at(k * w, -W + 1.2)
        g = ground(c.x, c.y)
        if g < LOW - 0.4:
            tube(c, 0.33, g - 0.6, LOW, 'brown', n=8, top=False)
    for k0, k1 in ((1.3, 2.7), (4.0, 5.2), (6.3, 7.6)):     # the plant and bicycle rooms
        r = [s.at(k0 * w, -3.0), s.at(k1 * w, -3.0), s.at(k1 * w, -7.4), s.at(k0 * w, -7.4)]
        for a, b in zip(r, r[1:] + r[:1]):
            e = Side(a, b)
            face(e, 0, e.L, ZB, LOW, 'under')
        e = s.part(k0 * w, k1 * w, -3.0)
        g = ground(*e.at(e.L / 2))
        solid = LOW - g > 2.3
        if solid:
            face(e, e.L * 0.5 - 0.5, e.L * 0.5 + 0.5, g, g + 2.1, 'door', 0.03)
            face(e, e.L * 0.5 + 0.75, e.L * 0.5 + 1.0, g + 1.9, g + 2.15, 'light', 0.05)
tube(meet(back(BARNARD, 3.4), back(MCGREGOR, 3.4)), 0.36, -0.8, LOW, 'brown', n=8, top=False)
core = [meet(back(BARNARD, 6.4), back(MCGREGOR, 6.4)), CM.at(4.0) + MCGREGOR.t * 1.0, CM.at(1.0) + MCGREGOR.t * 1.0, CB.at(W - 1.5) - BARNARD.t * 1.0, CB.at(W - 4.0) - BARNARD.t * 1.0]
for a, b in zip(core, core[1:] + core[:1]):
    e = Side(a, b)
    face(e, 0, e.L, ZB, LOW, 'under')

# ---- the ramp towers and their rooms, on the courtyard side ----------------------------------------
TD = 8.5


def ramp_tower(inner, span, lounge_left):
    """The square tower out from the middle of a wing: ramps in one half, a lounge with corner windows in the other."""
    f = inner.part(span[0], span[1], TD)
    l, r = Side(inner.at(span[0]), inner.at(span[0], TD)), Side(inner.at(span[1], TD), inner.at(span[1]))
    zs = [LOW + k * FLOOR for k in range(4)]
    a, b = ((0.5, 4.6) if lounge_left else (f.L - 4.6, f.L - 0.5))
    plain(f, ZB, TOP, (LOW, TOP - FLOOR))
    for z in zs:
        strip_window(f, a, b, z + SILL, z + HEAD, (0, 0.33, 0.67, 1))
    for s, lounge in ((r, lounge_left is False), (l, lounge_left)):
        h = []
        if lounge:
            h = [((TD - 4.4, TD - 0.5) if s is l else (0.5, 4.4)) + (z + SILL, z + HEAD) for z in zs]
        plain(s, ZB, TOP, (LOW, TOP - FLOOR))
        for q in h:
            strip_window(s, *q, (0, 0.33, 0.67, 1))
    return f, l, r


tb = ramp_tower(B_IN, TOWER_B, True)
tm = ramp_tower(M_IN, TOWER_M, False)

# ---- the roofs --------------------------------------------------------------------------------------
EAVE, BACK_EAVE = 0.95, 0.55


def eaves(outline, z, inner=()):
    """A thin flat roof: its top, its dark edge and its tan underside."""
    spread(outline, z + SLAB, 'roof')
    down(outline, z, 'soffit')
    n = len(outline)
    for i in range(n):
        if i in inner:
            continue
        e = Side(outline[i], outline[(i + 1) % n])
        face(e, 0, e.L, z, z + SLAB, 'edge')


ob, om = BARNARD.part(-0.6, BARNARD.L + 0.5, EAVE), MCGREGOR.part(-0.5, MCGREGOR.L + 0.6, EAVE)
rb, rm = back(BARNARD, 1.7), back(MCGREGOR, 1.7)
eib, eim = back(BARNARD, W + BACK_EAVE), back(MCGREGOR, W + BACK_EAVE)


def jut(inner, span):
    """The eaves' line round a ramp tower, along the wing's courtyard side."""
    return [inner.at(span[0] - 0.4, BACK_EAVE), inner.at(span[0] - 0.4, TD + 0.4), inner.at(span[1] + 0.4, TD + 0.4), inner.at(span[1] + 0.4, BACK_EAVE)]


roof = [ob.a, ob.b, meet(Side(ob.b, ob.b - ob.n), rb), meet(rb, rm), meet(Side(om.a, om.a - om.n), rm), om.a, om.b,
        om.b - om.n * (EAVE + W + BACK_EAVE), *jut(M_IN, TOWER_M), M_IN.at(M_IN.L, BACK_EAVE), B_IN.at(0, BACK_EAVE), *jut(B_IN, TOWER_B),
        ob.a - ob.n * (EAVE + W + BACK_EAVE)]
eaves([tuple(p) for p in roof], TOP)
corner = [ob.b, meet(Side(ob.b, ob.b - ob.n), rb), meet(rb, rm), meet(Side(om.a, om.a - om.n), rm), om.a, C]
down([tuple(p) for p in corner], TOP - 0.02, 'brown')                         # brown under the roof at the corner
R = TOP + SLAB
for inner, span, flip in ((B_IN, TOWER_B, False), (M_IN, TOWER_M, True)):     # the ramps' and lift's heads, over the roof
    a, b = span
    for s0, s1, o0, o1, h in ((a - 0.6, a + 2.0, -5.6, 0.4, 2.7), (b - 2.6, b + 0.4, -5.0, 1.0, 2.2)):
        box(inner, s0, s1, o0, o1, R - 0.1, R + h, 'wall', skip='BT')
        q = rect(inner, s0 - 0.1, s1 + 0.1, o0 - 0.1, o1 + 0.1)
        spread(q, R + h + 0.14, 'roof')
        for p, q_ in zip(q, q[1:] + q[:1]):
            e = Side(p, q_)
            face(e, 0, e.L, R + h - 0.02, R + h + 0.14, 'edge')
        if h > 2.5:                                                          # a flue beside it, with its square cap
            c = s1 + 0.7 if flip else s0 - 0.7
            box(inner, c - 0.4, c + 0.4, -1.2, -0.4, R - 0.1, R + 1.7, 'wall', skip='B')
            box(inner, c - 0.55, c + 0.55, -1.35, -0.25, R + 1.7, R + 2.4, 'wall', skip='')
        for i in range(3):                                                    # the pattern of little vent holes
            for j in range(2):
                s = s0 + 0.55 + i * 0.6
                face(inner, s, s + 0.22, R + h - 0.6 - j * 0.35, R + h - 0.42 - j * 0.35, 'line', o1 + 0.02)
for s, along in ((BARNARD, (8, 27, 60)), (MCGREGOR, (12, 30, 66, 72))):
    for k in along:
        c = s.at(k, -W * 0.45)
        tube(c, 0.22, R, R + 0.7, 'kit', n=6)

# ---- the bronze sculpture in its dry pool, in the garden by Barnard Hall ------------------------------
# (Wikimedia Commons' photo of 2017 shows it with a wing on its right and the ramp tower beyond, which fits
# only Barnard Hall's courtyard side; its place along the wing is worked out from that photo.)
pool = B_IN.at(B_IN.L - 11.0, 7.5)
g = ground(*pool)
rim = [(pool + Vector((math.cos(a), math.sin(a))) * (1.9 + 0.35 * math.sin(3 * a))) for a in [k * math.pi / 5 for k in range(10)]]
for a, b in zip(rim, rim[1:] + rim[:1]):
    ia, ib = pool + (a - pool) * 0.78, pool + (b - pool) * 0.78
    face(Side(a, b), 0, (b - a).length, g - 0.8, g + 0.34, 'stone')
    quad((*a, g + 0.34), (*b, g + 0.34), (*ib, g + 0.34), (*ia, g + 0.34), 'stone')
    face(Side(ib, ia), 0, (ib - ia).length, g + 0.12, g + 0.34, 'stone')
spread([tuple(pool + (p - pool) * 0.79) for p in rim], g + 0.14, 'deck')
p0 = pool + B_IN.t * 0.1
for s, rungs, h in ((Side(p0 - B_IN.n * 0.62, p0), (0.1, 1.0, 1.9, 2.5, 3.3, 4.5), 4.6), (Side(p0, p0 + B_IN.n * 0.6 + B_IN.t * 0.25), (0.1, 1.5, 2.1, 2.7, 4.3), 4.4)):
    for c in (0.05, s.L - 0.05):
        box(s, c - 0.05, c + 0.05, -0.05, 0.05, g + 0.14, g + 0.14 + h, 'bronze', skip='B')
    for z in rungs:
        box(s, 0.1, s.L - 0.1, -0.04, 0.04, g + 0.14 + z - 0.06, g + 0.14 + z + 0.06, 'bronze', skip='LR')
leg = Side(p0, p0 - B_IN.t * 0.9 + B_IN.n * 0.3)
for z in (0.2, 0.85):
    box(leg, 0, leg.L, -0.04, 0.04, g + 0.14 + z - 0.05, g + 0.14 + z + 0.05, 'bronze', skip='')
box(leg, leg.L - 0.1, leg.L, -0.04, 0.04, g + 0.14, g + 1.0, 'bronze', skip='B')

# ---- the links from the ramp towers to Stearns Hall --------------------------------------------------
S_, E_, N_, W_ = Vector((6.86, -10.54)), Vector((32.06, 8.36)), Vector((-4.3, 47.5)), Vector((-28.84, 29.46))
SW, SE = Side(W_, S_), Side(S_, E_)
LINK_TOP = 9.8
for inner, s0, s1, wall in ((B_IN, TOWER_B[0] - 0.6, TOWER_B[0] + 3.0, SW), (M_IN, TOWER_M[0] + 1.0, TOWER_M[0] + 4.6, SE)):
    ends = [meet(Side(inner.at(s, 0), inner.at(s, 1)), wall) for s in (s0, s1)]
    a, b = inner.at(s0, TD - 0.05), inner.at(s1, TD - 0.05)
    for e in (Side(a, ends[0]), Side(ends[1], b)):
        n = max(2, round(e.L / 2.6))
        holes = [((k + 0.12) * e.L / n, (k + 0.88) * e.L / n, 7.9, 9.3) for k in range(n)]
        plain(e, ZB, LINK_TOP, (6.0,))
        for h in holes:
            strip_window(e, *h, (0, 0.5, 1))
    cover = [inner.at(s0 - 0.3, TD - 0.1), ends[0] + (ends[0] - ends[1]).normalized() * 0.3, ends[1] - (ends[0] - ends[1]).normalized() * 0.3, inner.at(s1 + 0.3, TD - 0.1)]
    eaves([tuple(p) for p in cover], LINK_TOP, inner=(1, 3))
    p = inner.at(s0, TD)                                     # the tower's face the link covers only in part
    if s0 < (TOWER_B if inner is B_IN else TOWER_M)[0]:
        e = Side(inner.at(s0, TD - 0.05), inner.at(TOWER_B[0], TD - 0.05))
        face(e.flip(), 0, e.L, ZB, LINK_TOP, 'wall')

# ---- Stearns Hall ----------------------------------------------------------------------------------
HALL = 14.3                                                  # its roof (the survey), 7 m over the drive
UP1, UP2 = 7.4, 10.9                                         # its two floors


def hall_wall(side, rows, piers=0, step=9):
    """A cream wall with rows of windows, (s0, s1, z0, z1, panes), and brown piers between them."""
    plain(side, ZB, HALL - 0.3, (UP1, UP2), step)
    for r in rows:
        n = r[4]
        strip_window(side, *r[:4], [k / n for k in range(n + 1)], rooms=max(1, n // 2))
    for k in range(piers):
        s = side.L * (k + 1) / (piers + 1)
        box(side, s - 0.28, s + 0.28, 0, 0.3, ZB, HALL - 0.3, 'brown', skip='BTK')


def rows_of(side, bays, z0, z1, panes, skip=()):
    w = side.L / bays
    return [(k * w + 0.75, (k + 1) * w - 0.75, z0, z1, panes) for k in range(bays) if k not in skip]


# The dining rooms look over the garden through tall windows, with a strip of windows above.
hall_wall(SW, rows_of(SW, 9, UP1 + 0.4, UP1 + 2.7, 4, (7, 8)) + rows_of(SW, 9, UP2 + 0.9, UP2 + 2.2, 4), piers=8)
door = (SE.L - 7.4, SE.L - 3.4)
hall_wall(SE, [r for r in rows_of(SE, 6, UP1 + 0.4, UP1 + 2.7, 4, (3, 4, 5))] + [(*door, UP1, UP1 + 2.6, 4)] + rows_of(SE, 6, UP2 + 0.9, UP2 + 2.2, 4), piers=5)
box(SE, door[0] - 1.0, door[1] + 1.0, 0, 3.0, UP1 + 2.85, UP1 + 3.15, 'brown', skip='K')
for s in (door[0] - 0.7, door[1] + 0.7):
    tube(SE.at(s, 2.6), 0.13, UP1 - 1.5, UP1 + 2.85, 'brown', n=6, top=False)
face(SE, door[0] + 1.6, door[1] - 1.6, UP1 + 2.62, UP1 + 2.8, 'light', 0.04)
NE = Side(E_, N_)
hall_wall(NE, rows_of(NE, 10, UP2 + 0.9, UP2 + 2.2, 4, (0, 9)) + [(2.0, 7.0, UP1 + 0.4, UP1 + 2.7, 4)])
NW1 = Side(Vector((-21.34, 35.56)), W_)
hall_wall(NW1, [(2.0, NW1.L - 2.0, UP2 + 0.9, UP2 + 2.2, 4)])
K = [Vector((-3.34, 46.5)), Vector((-22.64, 66.16)), Vector((-36.94, 53.26)), Vector((-21.34, 35.56))]
for i, (a, b) in enumerate(zip(K, K[1:])):
    e = Side(a, b)
    hall_wall(e, rows_of(e, (7, 5, 6)[i], UP2 + 0.9, UP2 + 2.2, 4, ((0, 6), (0, 4), (5,))[i]) + rows_of(e, (7, 5, 6)[i], UP1 + 0.9, UP1 + 2.2, 4, ((0, 1, 6), (0, 2, 4), (5,))[i]))
hall = [tuple(p) for p in (W_, S_, E_, N_, K[0], K[1], K[2], K[3])]
parapet(hall, HALL, HALL - 0.35, 'edge', 'white_roof', w=0.3, over=0.08, lip=0.32, roof_mat='white_roof')

# Its covered loading side, along the drive.
dock = [Vector((23.4, 18.2)), Vector((26.6, 23.4)), Vector((14.36, 34.66)), Vector((1.46, 49.26)), Vector((-3.0, 46.2))]
for i, (a, b) in enumerate(zip(dock, dock[1:])):
    e = Side(a, b)
    holes = {1: [(2.5, 5.7, UP1, UP1 + 2.7), (7.2, 10.4, UP1, UP1 + 2.7)], 2: [(3.0, 6.4, UP1, UP1 + 2.7), (8.4, 11.8, UP1, UP1 + 2.7), (14.6, 15.7, UP1, UP1 + 2.15)]}.get(i, [])
    holed(e, ZB, 10.9, holes, 'wall')
    for h in holes:
        if h[1] - h[0] > 2:
            roll_door(e, *h, mat='rail', wall_mat='wall')
        else:
            solid_door(e, h[0], h[1], h[2], h[3] - h[2])
q = [tuple(p) for p in dock] + [tuple(N_), tuple(Side(E_, N_).at(12.0))]
parapet(inset(q, -0.25), 11.3, 11.05, 'edge', 'white_roof', w=0.25, over=0.0, lip=0.4, roof_mat='white_roof')

# The roof: the plant block, the sunken yard's walls and what stands in it.
f = Side(Vector((12.0, 9.8)), Vector((21.2, 18.2)))
box(f, 0, 10.2, -10.2, 0, HALL - 0.4, 16.3, 'wall', skip='BT')
spread(inset(rect(f, 0, 10.2, -10.2, 0), -0.1), 16.42, 'white_roof')
for a, b in zip(rect(f, -0.1, 10.3, -10.3, 0.1), rect(f, -0.1, 10.3, -10.3, 0.1)[1:] + rect(f, -0.1, 10.3, -10.3, 0.1)[:1]):
    face(Side(a, b), 0, (Vector(b) - Vector(a)).length, 16.15, 16.42, 'edge')
yard = SW.part(9.0, 30.0, -11.5)
for o0, o1 in ((0.0, 0.25), (-7.2, -6.95)):
    box(yard, 0, yard.L, o0, o1, HALL - 0.4, 15.5, 'wall', skip='B')
for s, o, w, d, h in ((3.2, -3.4, 4.2, 3.4, 1.3), (9.6, -3.4, 5.4, 3.8, 1.5), (16.4, -3.6, 3.4, 3.0, 1.2)):
    unit(yard, s, o, w, d, HALL - 0.35, h)
north = Side(K[2], K[3])
for s, o in ((5.0, -8.0), (9.0, -12.0)):
    unit(north, s, o, 2.6, 2.0, HALL - 0.35, 0.9)
for s, o in ((6, -4), (20, -5), (33, -5), (30, -24)):
    tube(SW.at(s, o), 0.25, HALL - 0.4, HALL + 0.45, 'kit', n=6)

finish('regents_hall', MATS, os.path.abspath(__file__), high=9.0)
