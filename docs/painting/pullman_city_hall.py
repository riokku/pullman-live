# Builds Pullman City Hall and the recreation center joined to it on Southeast Crestview Street for
# Pullman Live (decision 0228): the former church, to its true shape from its outline and the lidar
# ground, matched to two photos of its south side (the visitor site's and a picture agency's) and the
# aerial view.
#
# From the photos:
#   - the blue painted brick front: its low gable off to one side, two tall narrow windows, the round
#     pale sign, the 190 and the A;
#   - the taller hall behind in pale lap siding, its south wall gently folded like a prow, with
#     blue-framed windows over the porch roof;
#   - the porch: a deck on blue posts and railings over the lower floor, with steps down beside the brick;
#   - the drive-through canopy on blue posts at the east end, dark shingles and blue trim all round;
#   - the flagpole, the chargers and the bank of junipers above the lower lot's concrete wall.
# From the aerial view: every roof's shape, the porch roof running up the west side to the link, the
# recreation center's white roof with its four blocks of solar panels and two hooded vents, the units
# between the buildings, and the long concrete wall.
# Estimates: heights (scaled from the brick front's known width), and everything about the walls no photo
# shows: the hall's east, north and west sides and all of the recreation center's.
# The sign's drawing is the city's own mark, so only its words are here, in plain letters.
#
# usage: python -I pullman_city_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Pullman City Hall" --grid 4 (24 m wider on every
#   side, for the junipers and the long wall)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_city_hall.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'brick': ('brick', rgb(70, 116, 154)),         # painted blue
    'siding': ('siding', rgb(242, 236, 224)),      # the hall's pale boards
    'tan': ('siding', rgb(204, 188, 170)),         # the walls behind the porch
    'blue': ('trim', rgb(62, 108, 146)),
    'blue_dark': ('trim', rgb(36, 78, 116)),
    'soffit': ('trim', rgb(150, 164, 176)),
    'shingle': ('slate', rgb(98, 98, 106)),
    'seam': ('trim', rgb(196, 190, 180)),
    'deck': ('trim', rgb(196, 190, 180)),
    'frame': ('trim', rgb(62, 108, 146)),
    'rec': ('siding', rgb(242, 239, 230)),
    'rec_base': ('stone', rgb(176, 172, 164)),
    'white_roof': ('flat_roof', rgb(244, 244, 242)),
    'white': ('trim', rgb(236, 236, 232)),
    'solar': ('iron', rgb(52, 70, 92)),
    'solar_line': ('iron', rgb(128, 142, 156)),
    'kit': ('iron', rgb(176, 182, 184)),
    'line': ('iron', rgb(84, 88, 94)),
    'door': ('trim', rgb(206, 200, 190)),
    'dock': ('siding', rgb(206, 204, 198)),
    'concrete': ('trim', rgb(190, 184, 172)),
    'sign': ('trim', rgb(206, 210, 214)),
    'sign_word': ('trim', rgb(60, 74, 92)),
    'word': ('lamp', rgb(246, 246, 242)),
    'light': ('lamp', rgb(255, 240, 206)),
    'juniper': ('trim', rgb(82, 122, 66)),
    'juniper_tip': ('trim', rgb(104, 142, 78)),
    'red': ('trim', rgb(178, 44, 50)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
}
FL = 3.3                                 # the main floor, level with the upper lot
FOOT[0] = 0.0
P = 1 / 3                                # every roof's pitch in the photos: 4 in 12


def m(x, z):
    """A map point in the model's metres."""
    return Vector((x + 431.48, 1176.98 - z))


def raked(side, z0, top, bands, holes=(), breaks=()):
    """A wall whose top follows a sloping roof, `top(s)`, round its openings. `bands` are (up to, material);
    the last runs to the top. `breaks` are the places along it where the roof turns."""
    edges = {0.0, side.L, *breaks} | {v for h in holes for v in h[:2]}
    edges |= {side.L * k / math.ceil(side.L / 9) for k in range(math.ceil(side.L / 9))}
    edges = sorted(edges)
    marks = sorted(z for z in {z0, *(b[0] for b in bands[:-1]), FL + 1.4} if z >= z0)
    for a, b in zip(edges, edges[1:]):
        if b - a < 1e-4:
            continue
        ta, tb = top(a), top(b)
        low = min(ta, tb)
        cuts = sorted({z for z in marks if z < low - 0.3} | {z for h in holes if h[0] <= a + 1e-6 and h[1] >= b - 1e-6 for z in h[2:4]})
        for i, z in enumerate(cuts):
            up = cuts[i + 1] if i + 1 < len(cuts) else None
            mid = (z + (up if up is not None else low)) / 2
            if any(h[0] <= a + 1e-6 and h[1] >= b - 1e-6 and h[2] < mid < h[3] for h in holes):
                continue
            mat = next((mt for t, mt in bands[:-1] if mid < t), bands[-1][1])
            pa, pb = side.at(a), side.at(b)
            quad((*pa, z), (*pb, z), (*pb, tb if up is None else up), (*pa, ta if up is None else up), mat)


def slab(outline, zf, mat, t=0.26, edge='blue', under='soffit', inner=()):
    """A sloping piece of roof with a thickness: its shingles, fascia and soffit. `inner` are the edges that meet another piece."""
    spread(outline, lambda x, y: zf(x, y) + t, mat)
    k = len(FACES)
    spread(outline, zf, under)
    FACES[k:] = [(pts[::-1], mt) for pts, mt in FACES[k:]]
    n = len(outline)
    for i in range(n):
        if i in inner:
            continue
        a, b = outline[i], outline[(i + 1) % n]
        quad((*a, zf(*a)), (*b, zf(*b)), (*b, zf(*b) + t), (*a, zf(*a) + t), edge)


def window(side, s0, s1, z0, z1, wall='siding', cols=1, rows=1, trim='frame', glass='glass', rim=0.13):
    """A window with its blue casing standing proud of the boards."""
    glazing(side, s0, s1, z0, z1, cols, rows, frame=trim, glass=glass, depth=0.1, wall_mat=trim, bar=0.07)
    for a, b, c, d in ((s0 - rim, s1 + rim, z1, z1 + rim), (s0 - rim, s1 + rim, z0 - rim, z0), (s0 - rim, s0, z0, z1), (s1, s1 + rim, z0, z1)):
        face(side, a, b, c, d, trim, 0.035)


def post(p, z0, z1, w=0.18, mat='blue'):
    s = Side(Vector(p) - Vector((w / 2, 0)), Vector(p) + Vector((w / 2, 0)))
    box(s, 0, w, -w / 2, w / 2, z0, z1, mat, skip='TB')


# ---- 1. the tall hall ------------------------------------------------------------------------------------------------------
TILT = 0.05                              # the walls lean a little east of north
RIDGE = 13.0
u = lambda x, y: x + 5.05 - TILT * y     # how far a point is from the ridge line
hall = lambda x, y: RIDGE - P * abs(u(x, y))
rx = lambda y: -5.05 + TILT * y
NW, N1, N2, NE = (-12.4, 12.7), (rx(14.0), 14.0), (0.4, 13.6), (12.6, 11.0)
SE, S2, S1, S0, SW = (10.65, -24.2), (-0.52, -24.2), (rx(-24.9), -24.9), (-9.8, -24.55), (-14.2, -23.6)
D = 0.26


def on(side):
    return lambda s: hall(*side.at(s))


E = Side(SE, NE)
EWIN = [(2.6 + 4.05 * k, 4.4 + 4.05 * k, FL + 0.95, FL + 2.5) for k in range(8)]
ED = (33.6, 34.6, FL + 0.1, FL + 2.25)
raked(E, ZB, on(E), [(FL + 0.7, 'brick'), (0, 'siding')], [*EWIN, ED])
for k, w in enumerate(EWIN):
    window(E, *w, cols=2, glass='glass' if k % 3 else 'glass_dark')
solid_door(E, ED[0], ED[1], ED[2], 2.15, frame='blue', wall_mat='siding')
for a, b in ((NE, N2), (N2, N1), (N1, NW)):
    sd = Side(a, b)
    hs = [(sd.L * f - 0.6, sd.L * f + 0.6, FL + 4.4, FL + 5.6) for f in ((0.62,) if a == NE else (0.5,))]
    raked(sd, ZB, on(sd), [(FL - 0.2, 'tan'), (0, 'siding')], hs)
    for h in hs:
        window(sd, *h)
W = Side(NW, SW)
WWIN = [(3.0 + 5.4 * k, 4.6 + 5.4 * k, FL + 0.9, FL + 2.4) for k in range(6)]
WLOW = [(5.6 + 5.4 * k, 7.0 + 5.4 * k, 1.35, 2.45) for k in range(1, 6)]
raked(W, ZB, on(W), [(FL + 3.6, 'tan'), (0, 'siding')], [*WWIN, *WLOW])
for k, w in enumerate(WWIN):
    window(W, *w, glass='glass' if k % 2 else 'glass_dark')
for w in WLOW:
    window(W, *w, glass='glass_dark')
UP0, UP1 = 7.9, 9.1                      # the upper windows, over the porch roof
for a, b, fs in ((SW, S0, (0.28, 0.76)), (S0, S1, (0.5,)), (S1, S2, (0.33, 0.72))):
    sd = Side(a, b)
    hs = [(sd.L * f - 0.6, sd.L * f + 0.6, UP0, UP1) for f in fs]
    raked(sd, ZB, on(sd), [(0, 'siding')], hs)
    for h in hs:
        window(sd, *h)
for p in (S0, S1):                       # the boards' corner strips at the folds
    q = Vector(p)
    post((q.x, q.y - 0.02), FL + 3.5, hall(*p), 0.14, 'seam')
BK = Side(S2, SE)                        # behind the brick wing's roof
raked(BK, FL + 2.0, on(BK), [(0, 'siding')])

O = 0.75                                 # how far the roofs run past the walls
south = [(SW[0] - O, -24.2), (-9.95, -25.3), (rx(-25.65), -25.65), (-0.6, -24.95), (SE[0] + O, -24.95)]
north = [(NE[0] + O, 10.3), (0.5, 14.35), (rx(14.75), 14.75), (NW[0] - O, 13.35)]
slab([south[2], *south[3:], *north[:3]], hall, 'shingle', inner=(5,))
slab([north[2], north[3], south[0], south[1], south[2]], hall, 'shingle', inner=(4,))
cap = lambda y: (rx(y), y, RIDGE + D + 0.03)
for k in range(4):                       # the ridge's own row of shingles
    y0, y1 = -25.6 + 40.3 * k / 4, -25.6 + 40.3 * (k + 1) / 4
    for sg in (-1, 1):
        a, b = cap(y0), cap(y1)
        c, d = (b[0] + sg * 0.2, y1, b[2] - 0.05), (a[0] + sg * 0.2, y0, a[2] - 0.05)
        quad(*((a, d, c, b) if sg > 0 else (a, b, c, d)), 'line')

# ---- 2. the blue brick front ----------------------------------------------------------------------------------------------------
BW, BE = (-0.52, -31.92), (13.28, -32.52)
F = Side(BW, BE)
PK = 2.7
wing = lambda x, y: 9.9 - P * abs((Vector((x, y)) - F.a).dot(F.t) - PK)
FT = lambda s: 9.9 - P * abs(s - PK)
TW = [(0.95, 1.55, FL - 0.6, 8.7), (9.6, 10.1, FL - 0.4, 6.8)]
raked(F, ZB, FT, [(0, 'brick')], TW, [PK])
for w in TW:
    glazing(F, *w, 1, [0.36, 0.67], frame='blue_dark', depth=0.14, wall_mat='brick', bar=0.06)
    for f in (0.36, 0.67):               # the dark panels between the panes
        z = w[2] + (w[3] - w[2]) * f
        face(F, w[0], w[1], z - 0.12, z + 0.12, 'blue_dark', -0.08)
WW, WE = Side(S2, BW), Side(BE, (13.58, -26.02))
raked(WW, ZB, lambda s: wing(*WW.at(s)), [(0, 'brick')])
DR = (2.0, 5.2, FL, FL + 2.5)
raked(WE, ZB, lambda s: wing(*WE.at(s)), [(0, 'brick')], [DR])
glass_doors(WE, DR[0], DR[1], FL, 2.5, pairs=2, wall_mat='brick')
WN = Side((13.58, -26.02), (10.6, -25.85))
raked(WN, ZB, lambda s: wing(*WN.at(s)), [(0, 'brick')])
WK = Side((10.6, -25.85), SE)            # and the short piece back to the hall
raked(WK, ZB, lambda s: wing(*WK.at(s)), [(0, 'brick')])
fo = lambda s, o: tuple(F.at(s, o))
NB = -7.0                                # the wing's roof runs in under the hall's
slab([fo(PK, 0.8), fo(F.L + 0.7, 0.8), fo(F.L + 0.7, -7.3), fo(PK, NB)], wing, 'shingle', inner=(3,))
slab([fo(-0.7, 0.8), fo(PK, 0.8), fo(PK, NB), fo(-0.7, NB)], wing, 'shingle', inner=(1, 2))
for s in (PK, 7.6):                      # the beam ends under its eaves
    box(F, s - 0.12, s + 0.12, 0, 0.72, FT(s) - 0.42, FT(s) - 0.02, 'blue_dark', skip='KT')
SGN = 4.6
disc = lambda r: [(r * math.cos(k * math.pi / 14), 7.0 + r * math.sin(k * math.pi / 14)) for k in range(28)]
shape(F, SGN, 0.10, disc(1.52), 'sign_word')
shape(F, SGN, 0.12, disc(1.46), 'sign')
for k in range(28):                      # the thin line round its edge
    a, b = k * math.pi / 14, (k + 1) * math.pi / 14
    q = lambda r, t: (*F.at(SGN + r * math.cos(t), 0.13), 7.0 + r * math.sin(t))
    quad(q(1.3, a), q(1.34, a), q(1.34, b), q(1.3, b), 'sign_word')
text(F, SGN, 0.14, 7.2, 'PULLMAN', 0.42, 'sign_word', width=2.15)
text(F, SGN, 0.14, 6.55, 'WA', 0.42, 'sign_word')
face(F, SGN - 0.02, SGN + 0.02, FL - 0.8, 5.5, 'blue_dark', 0.03)
text(F, 11.55, 0.05, 5.75, '190', 0.22, 'word', width=0.62)
text(F, 12.55, 0.05, 5.4, 'A', 0.52, 'word')

# ---- 3. the drive-through canopy ----------------------------------------------------------------------------------------------------
CE0, CE1 = (20.58, -26.32), (20.38, -32.72)
YM = -29.4
CEAVE = FT(F.L) + 0.02
KS = 0.3
canopy = lambda x, y: CEAVE + KS * (3.75 - abs(y - YM + 0.03 * (x - 13)))
xj = lambda z: F.a.x + PK + (9.9 - z) / P           # where the wing's roof has come down to a height
ym = lambda x: YM - 0.03 * (x - 13)
CR = CEAVE + KS * 3.75
XE, XI = 21.0, xj(CR) - 0.2
slab([(XE, ym(XE)), (XI, ym(XI)), (13.9, ym(13.9) - 3.75), (XE, ym(XE) - 3.75)], canopy, 'shingle', inner=(0, 1))
slab([(XI, ym(XI)), (XE, ym(XE)), (XE, ym(XE) + 3.75), (13.9, ym(13.9) + 3.75)], canopy, 'shingle', inner=(0, 3))
GE = Side((XE - 0.5, ym(XE) - 3.3), (XE - 0.5, ym(XE) + 3.3))
poly([(*GE.a, CEAVE), (*GE.b, CEAVE), (*GE.at(GE.L / 2), CR)], 'blue')
for sg in (-1, 1):                       # the long beams, on pairs of posts
    q0, q1 = (13.4, ym(13.4) + sg * 3.05), (20.5, ym(20.5) + sg * 3.05)
    b = Side(q0, q1)
    box(b, 0, b.L, -0.12, 0.12, CEAVE - 0.35, CEAVE + 0.1, 'blue', skip='T')
    for s in (b.L - 1.5, b.L - 0.35):
        p = b.at(s)
        post(p, ground(*p) - 0.5, CEAVE - 0.35, 0.24)
        tube(p, 0.3, ground(*p) - 0.4, ground(*p) + 0.35, 'concrete', n=8)
bx = Side((20.4, ym(20.4) - 3.05), (20.4, ym(20.4) + 3.05))
box(bx, 0, bx.L, -0.12, 0.12, CEAVE - 0.35, CEAVE + 0.1, 'blue', skip='T')
for x in (15.4, 18.4):
    s = Side((x - 0.3, ym(x)), (x + 0.3, ym(x)))
    box(s, 0, 0.6, -0.3, 0.3, CEAVE + 0.55, CEAVE + 0.62, 'light', skip='T')

# ---- 4. the porch and its deck ------------------------------------------------------------------------------------------------------------
DW, DS, DE = (-15.0, 12.7), (-17.02, -29.62), (-0.62, -30.2)      # the deck's edge: down the west side and along the south
LK = (-15.02, 19.6)
WALLY = -27.5
LW = Side((-14.35, WALLY), (-0.52, WALLY - 0.05))     # the wall behind the south deck, and its lower floor
PWIN = [(1.0, 2.3, FL + 0.95, FL + 2.45), (5.0, 6.3, FL + 0.95, FL + 2.45), (8.7, 10.0, FL + 0.95, FL + 2.45)]
PDR, LWIN, LDR = (11.6, 12.6, FL, FL + 2.15), [(6.4, 7.8, 1.6, 2.6), (10.0, 11.2, 2.0, 2.7)], (3.6, 4.6, 0.75, 2.85)
PT = FL + 3.35
holed(LW, ZB, PT, [*PWIN, PDR, *LWIN, LDR], 'tan', lifts=False)
for w in PWIN:
    window(LW, *w)
for w in LWIN:
    window(LW, *w, glass='glass_dark')
solid_door(LW, PDR[0], PDR[1], FL, 2.15, frame='blue', wall_mat='tan')
solid_door(LW, LDR[0], LDR[1], LDR[2], 2.1, frame='blue', wall_mat='tan')
WS = Side(SW, LW.a)
holed(WS, ZB, PT + 0.3, (), 'tan', lifts=False)
EDGE = [DW, DS, DE]
EV = FL + 2.75                           # the porch roof's eave
strip(EDGE, FL - 0.42, FL - 0.02, 'blue', -0.14, 0.0)
strip(EDGE, FL - 0.08, FL, 'deck', -0.14, 0.05)
for pts, up in (((DW, DS, tuple(LW.a), NW), True), ((DS, DE, (-0.52, WALLY), tuple(LW.a)), True)):
    spread(list(pts), FL, 'deck')
    k = len(FACES)
    spread(list(pts), FL - 0.2, 'soffit')
    FACES[k:] = [(q[::-1], mt) for q, mt in FACES[k:]]


def railing(sd, s0, s1, z0, z1=None, step=0.42):
    """Blue rails with thin upright bars; `z1` is the far end's height, for the steps."""
    z1 = z0 if z1 is None else z1
    zz = lambda s: z0 + (z1 - z0) * (s - s0) / (s1 - s0)
    for lo, hi in ((0.1, 0.17), (0.98, 1.07)):
        for f, d in ((sd, 1), (sd.flip(), -1)):
            a, b = (s0, s1) if d > 0 else (s1, s0)
            quad((*sd.at(a, 0.03 * d), zz(a) + lo), (*sd.at(b, 0.03 * d), zz(b) + lo), (*sd.at(b, 0.03 * d), zz(b) + hi), (*sd.at(a, 0.03 * d), zz(a) + hi), 'blue')
        quad((*sd.at(s0, 0.03), zz(s0) + hi), (*sd.at(s1, 0.03), zz(s1) + hi), (*sd.at(s1, -0.03), zz(s1) + hi), (*sd.at(s0, -0.03), zz(s0) + hi), 'blue')
    for k in range(1, round((s1 - s0) / step)):
        s = s0 + (s1 - s0) * k / round((s1 - s0) / step)
        for f, q in ((sd, s), (sd.flip(), sd.L - s)):
            face(f, q - 0.022, q + 0.022, zz(s) + 0.17, zz(s) + 0.98, 'blue', 0)


SD, WD = Side(DS, DE), Side(DW, DS)
STEP0, STEP1 = SD.L - 2.0, SD.L - 0.5
railing(SD, 0.1, STEP0, FL)
railing(WD, 0.1, WD.L - 0.1, FL, step=0.6)
for sd, n in ((SD, 5), (WD, 13)):
    for k in range(n + 1):
        if sd is WD and k == n:
            continue
        p = sd.at(0.1 + (sd.L - 0.25) * k / n, -0.1)
        post(p, min(ground(*p), FL) - 0.6, EV + 0.05, 0.17)
strip(EDGE, EV - 0.28, EV, 'blue', -0.2, 0.0)
PS = 0.32
porch_s = lambda x, y: EV + PS * max(0, (Vector((x, y)) - SD.a).dot(-SD.n) + 0.45)
porch_w = lambda x, y: EV + PS * max(0, (Vector((x, y)) - WD.a).dot(-WD.n) + 0.45)
c0 = Vector(meet(SD.part(0, SD.L, 0.45), WD.part(0, WD.L, 0.45)))
hip = lambda t: c0 + (-SD.n - WD.n) * t
WI = Side(NW, SW)
slab([tuple(c0), tuple(SD.at(SD.L + 0.1, 0.45)), (-0.55, -24.0), S1, S0, tuple(hip(5.6))], porch_s, 'shingle', t=0.2, inner=(1, 2, 3, 4, 5))
ln = Side(LK, DW)
slab([tuple(hip(3.0)), tuple(WI.at(0, 0.02)), (-9.7, 12.75), (-9.4, 19.3), tuple(WD.at(-7.0, 0.45)), tuple(c0)], lambda x, y: min(porch_w(x, y), EV + PS * 3.4), 'shingle', t=0.2, inner=(0, 1, 3, 5))
poly([(*hip(3.0), porch_s(*hip(3.0)) + 0.2), (*hip(5.6), porch_s(*hip(5.6)) + 0.2), (*SW, porch_w(*SW) + 0.2)], 'shingle')
# the steps down beside the brick
G0 = ground(-2.0, -32.4)
n = 7
for k in range(n):
    z = FL - (FL - G0) * (k + 1) / (n + 1)
    box(SD, STEP0, STEP1, 0.3 * k, 0.3 * (k + 1), z - 0.5, z, 'deck', skip='BK')
for s in (STEP0, STEP1):
    r = Side(SD.at(s, 0), SD.at(s, 0.3 * n))
    railing(r, 0, r.L, FL, G0 + 0.15, step=0.3)
    post(r.b, G0 - 0.4, G0 + 1.2, 0.12)

# ---- 5. the link ------------------------------------------------------------------------------------------------------------------------
LE = Side((-9.42, 19.38), (-9.72, 12.68))
LWW = Side((-14.6, 12.7), (-14.6, 19.9)).flip()
holed(LE.flip(), ZB, EV + 1.1, [(2.4, 3.6, FL, FL + 2.2)], 'tan', lifts=False)
solid_door(LE.flip(), 2.4, 3.6, FL, 2.2, frame='blue', wall_mat='tan')
holed(LWW, ZB, EV + 0.3, [(2.2, 4.4, FL + 0.9, FL + 2.3)], 'tan', lifts=False)
window(LWW, 2.2, 4.4, FL + 0.9, FL + 2.3, cols=2)
holed(Side((-14.6, 12.7), NW), ZB, EV + 1.0, (), 'tan', lifts=False)

# ---- 6. the recreation center ----------------------------------------------------------------------------------------------------------------
RA, RB, RC, RD = (-27.52, 20.08), (6.18, 18.68), (7.98, 65.78), (-25.72, 67.08)
RS, RE, RN, RWW = Side(RA, RB), Side(RB, RC), Side(RC, RD), Side(RD, RA)
RL = 3.7
RG = 13.2                                # its ridge
v = lambda x, y: (Vector((x, y)) - RS.a).dot(RS.t) - 11.2     # how far east of the ridge
wn = lambda x, y: (Vector((x, y)) - RS.a).dot(-RS.n)          # how far north of the south wall
gym = lambda x, y: RG - 0.21 * abs(v(x, y))
GN = 40.3                                # where the tall gym ends and the low north roof begins
hipn = lambda x, y: RG - 0.21 * 22.5 + 0.21 * 1.6 * (47.1 - wn(x, y))
low = lambda x, y: min(gym(x, y) - 0.0, hipn(x, y))
at = lambda s, q: tuple(RS.a + RS.t * s - RS.n * q)
EH = [(4.0 + 5.2 * k, 6.4 + 5.2 * k, RL + 0.95, RL + 2.5) for k in range(8)]
EH[6] = (36.0, 39.2, RL, RL + 2.6); EH[0] = (2.2, 5.4, RL, RL + 2.6)
raked(RE, ZB, lambda s: low(*RE.at(s)), [(RL + 0.7, 'rec_base'), (0, 'rec')], EH, [40.0, 44.0])
for k, w in enumerate(EH):
    if k in (0, 6):
        glass_doors(RE, w[0], w[1], RL, 2.6, pairs=2, wall_mat='rec')
    else:
        window(RE, *w, cols=2, glass='glass' if k % 2 else 'glass_dark')
SH = [(3.0 + 3.6 * k, 4.3 + 3.6 * k, 8.3, 9.7) for k in range(5)] + [(26.0, 28.0, RL + 1.0, RL + 2.5)]
raked(RS, ZB, lambda s: gym(*RS.at(s)), [(RL - 0.6, 'rec_base'), (0, 'rec')], SH, [11.2])
for w in SH:
    window(RS, *w, cols=1 if w[2] > 8 else 2)
WH = [(3.0 + 5.4 * k, 4.6 + 5.4 * k, z, z + 1.5) for k in range(8) for z in (1.2, 8.0)]
WH = [w for w in WH if not (14 < w[0] < 24 and w[2] < 5) and not (w[0] < 9 and w[2] > 5)]
WR = (15.2, 18.6, 0.2, 3.2); WDR = (20.6, 21.6, 0.2, 2.35)
raked(RWW, ZB, lambda s: low(*RWW.at(s)), [(3.6, 'rec_base'), (0, 'rec')], [*WH, WR, WDR], [RWW.L - GN, 3.4])
for w in WH:
    window(RWW, *w, glass='glass_dark')
roll_door(RWW, *WR, wall_mat='rec_base'); solid_door(RWW, WDR[0], WDR[1], WDR[2], 2.15, frame='blue', wall_mat='rec_base')
NH = [(6.0 + 5.4 * k, 7.6 + 5.4 * k, RL + 1.0, RL + 2.5) for k in range(5)]
raked(RN, ZB, lambda s: low(*RN.at(s)), [(RL + 0.7, 'rec_base'), (0, 'rec')], NH, [RN.L - 11.2])
for w in NH:
    window(RN, *w)
EV0, EV1 = -0.7, RS.L + 0.8
QN = RWW.L + 0.7
# the gym's two slopes, the north slope, and the wall that steps up between them
qh = lambda s: 47.1 - (gym(*at(s, 0)) - (RG - 0.21 * 22.5)) / (0.21 * 1.6)      # where the north slope meets the gym's
slab([at(11.2, -0.7), at(EV1, -0.7), at(EV1, qh(EV1)), at(23.0, qh(23.0)), at(23.0, GN), at(11.2, GN)], gym, 'white_roof', edge='white', inner=(2, 3, 5))
slab([at(EV0, -0.7), at(11.2, -0.7), at(11.2, GN), at(EV0, GN)], gym, 'white_roof', edge='white', inner=(1, 2))
slab([at(EV0, GN), at(23.0, GN), at(23.0, qh(23.0)), at(EV1, qh(EV1)), at(EV1, QN), at(EV0, QN)], lambda x, y: hipn(x, y), 'white_roof', edge='white', inner=(0, 1, 2))
GW = Side(at(23.0, GN), at(EV0, GN))
raked(GW, RG - 0.21 * 22.5, lambda s: gym(*GW.at(s)) + 0.26, [(0, 'rec')], breaks=[GW.L - 11.9])


def panels(s0, s1, q0, q1, cols, rows):
    """A block of solar panels lying on the gym's roof, with the pale lines between them."""
    zz = lambda s, up: gym(*at(s, 0)) + 0.26 + up
    lay = lambda a, b, c, d, up, mat: quad((*at(a, c), zz(a, up)), (*at(b, c), zz(b, up)), (*at(b, d), zz(b, up)), (*at(a, d), zz(a, up)), mat)
    lay(s0, s1, q0, q1, 0.14, 'solar')
    for k in range(cols + 1):
        s = s0 + (s1 - s0) * k / cols
        lay(s - 0.03, s + 0.03, q0, q1, 0.16, 'solar_line')
    for k in range(rows + 1):
        q = q0 + (q1 - q0) * k / rows
        lay(s0, s1, q - 0.03, q + 0.03, 0.16, 'solar_line')
    for c, d in ((q0, q0), (q1, q1)):
        a, b = (s0, s1) if c == q0 else (s1, s0)
        quad((*at(a, c), zz(a, 0)), (*at(b, c), zz(b, 0)), (*at(b, c), zz(b, 0.14)), (*at(a, c), zz(a, 0.14)), 'line')
    for s, f in ((s0, 0), (s1, 1)):
        a, b = (q1, q0) if not f else (q0, q1)
        quad((*at(s, a), zz(s, 0)), (*at(s, b), zz(s, 0)), (*at(s, b), zz(s, 0.14)), (*at(s, a), zz(s, 0.14)), 'line')


panels(1.6, 10.0, 24.4, 37.8, 5, 8); panels(1.6, 10.0, 6.0, 22.4, 5, 10)
panels(12.6, 21.4, 24.0, 37.6, 5, 8); panels(12.6, 21.4, 7.4, 22.0, 5, 9); panels(12.6, 16.0, 5.0, 7.4, 2, 1)
for s in (8.0, 17.4):                    # the two hooded vents on the low north roof
    q = Side(at(s, 42.6), at(s + 1, 42.6))
    z = hipn(*at(s, 42.6))
    box(q, -1.2, 1.2, -1.3, 1.3, z - 0.6, z + 1.3, 'kit', skip='B')
    face(q, -0.8, 0.8, z + 0.3, z + 1.0, 'line', 1.32)
for s, q in ((26.0, 12.0), (24.8, 20.0), (27.0, 30.0)):
    p = at(s, q)
    tube(p, 0.2, gym(*p), gym(*p) + 0.9, 'kit', n=6)
for s0, s1, d in ((1.2, 6.4, 2.0), (35.0, 40.2, 2.4)):      # flat canopies over its doors
    box(RE, s0, s1, 0, d, RL + 2.95, RL + 3.25, 'blue', skip='K')
    for s in (s0 + 0.3, s1 - 0.3):
        p = RE.at(s, d - 0.3)
        post(p, ground(*p) - 0.4, RL + 2.95, 0.2)
    box(RE, (s0 + s1) / 2 - 0.4, (s0 + s1) / 2 + 0.4, 0.8, 1.1, RL + 2.88, RL + 2.95, 'light', skip='T')
text(RE, 24.0, 0.05, RL + 3.0, 'RECREATION CENTER', 0.42, 'sign_word')
text(RE, 41.0, 0.05, RL + 2.3, 'B', 0.52, 'sign_word')
for x in (-1.0, 3.2):                    # the units on the ground between the buildings
    s = Side((x - 1, 16.2), (x + 1, 16.2))
    unit(s, 1, 0, 2.0, 1.6, ground(x, 16.2), 1.4)

# ---- 7. the flagpole, the chargers, the junipers and the long wall ---------------------------------------------------------------------------
fp = m(-421.6, 1211.8)
zf = ground(*fp)
tube(fp, 0.24, zf - 0.3, zf + 0.12, 'concrete', n=10)
tube(fp, 0.075, zf, zf + 10.6, 'kit', n=6, r1=0.045)
tube(fp, 0.11, zf + 10.6, zf + 10.8, 'kit', n=6)
for f, d in ((Side(fp, fp + Vector((1.5, -0.35))), 0), (Side(fp + Vector((1.5, -0.35)), fp), 1)):
    for k in range(7):
        a, b = zf + 10.2 - 0.135 * (k + 1), zf + 10.2 - 0.135 * k
        face(f, 0, f.L, a, b, 'red' if k % 2 == 0 else 'white', 0.0)
    q0, q1 = (0.05, 0.62) if not d else (f.L - 0.62, f.L - 0.05)
    face(f, q0, q1, zf + 10.2 - 0.54, zf + 10.2, 'blue_dark', 0.012)
for x, z in ((-420.6, 1219.6), (-420.8, 1225.0)):     # the car chargers by the walk
    p = m(x, z)
    s = Side(p - Vector((0.16, 0)), p + Vector((0.16, 0)))
    zg = ground(*p)
    box(s, 0, 0.32, -0.16, 0.16, zg - 0.2, zg + 1.9, 'white', skip='B')
    box(s, -0.02, 0.34, -0.18, 0.18, zg + 1.25, zg + 1.75, 'line', skip='B')
WALL = [m(-441.0, 1213.2), m(-425.4, 1219.4), m(-424.6, 1238.0), m(-421.8, 1243.0)]      # the lower lot's wall
for i, (a, b) in enumerate(zip(WALL, WALL[1:])):
    sd = Side(a, b)
    k = max(1, round(sd.L / 4))
    for j in range(k):
        s0, s1 = sd.L * j / k, sd.L * (j + 1) / k
        # it holds up the bank behind it: its top follows the ground a metre and a half back
        top = lambda s: max(ground(*sd.at(s, 0)) + 0.35, min(ground(*sd.at(s, -1.6)) + 0.15, ground(*sd.at(s, 0)) + 1.1))
        z0, z1 = top(s0), top(s1)
        P0, P1, Q0, Q1 = sd.at(s0, 0.15), sd.at(s1, 0.15), sd.at(s0, -0.15), sd.at(s1, -0.15)
        quad((*P0, z0 - 2.5), (*P1, z1 - 2.5), (*P1, z1), (*P0, z0), 'concrete')
        quad((*Q1, z1 - 2.5), (*Q0, z0 - 2.5), (*Q0, z0), (*Q1, z1), 'concrete')
        quad((*P0, z0), (*P1, z1), (*Q1, z1), (*Q0, z0), 'concrete')
bank = Side(m(-439.0, 1212.0), m(-425.0, 1217.6))
i = 0
for s, o, r in [(0.6 + 2.0 * k, -1.2 - 0.3 * (k % 2), 1.35) for k in range(8)] + [(5.0 + 2.1 * k, -3.2 - 0.3 * (k % 2), 1.3) for k in range(5)]:
    p = bank.at(s, o)
    bush(p, r, ground(*p) - 0.15, 1.0 + 0.2 * (i % 3), 'juniper' if i % 3 else 'juniper_tip', seed=i * 1.7); i += 1
for k in range(10):                      # and the row of them down the walk
    p = m(-422.9 + 0.1 * (k % 2), 1220.4 + 2.05 * k)
    bush(p, 1.15, ground(*p) - 0.15, 0.9 + 0.2 * (k % 3), 'juniper' if k % 3 else 'juniper_tip', seed=k * 2.3 + 5)

finish('pullman_city_hall', MATS, __file__, high=9.0, floor=0.0)
