# Builds Planet Fitness on South Grand Avenue for Pullman Live (decision 0221): its true shape from
# its outline and the lidar ground, matched to its builder's photos of the finished front, a newer
# picture from the air, and the aerial view.
#
# From the photos:
#   - the long pale stucco front with its two purple lines, the row of white-framed windows over a
#     grey-blue block base, and the purple name;
#   - the entrance: purple steel pillars in pairs on dark round bases, a dark bowed canopy, a purple
#     gable of steel bars and mesh over it, yellow caps, and white-framed sliding doors;
#   - the lower ends either side, under brown tiled mansards with deep white fascias;
#   - the white ribbed side wall over its block base, the pale ribbed metal roof, the yellow curb.
# From the aerial view: the roof's units and pale strips, the low wings and the plant yard behind, the
# loading ramp and its wall, and the rounded concrete corner.
# Estimates: heights (scaled from the doors; the gable's also from the lidar, which took it for a tree),
# the roof's gentle fall to the back, and the back walls and doors.
# The name is in plain letters, on a plain disc over the door: the gear and the thumb are the logo, so they're left out.
#
# usage: python -I planet_fitness.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Planet Fitness" --grid 4 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/planet_fitness.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('trim', rgb(232, 232, 234)),          # the pale stucco
    'purple': ('trim', rgb(124, 40, 132)),
    'purple_dark': ('trim', rgb(92, 28, 102)),
    'base': ('stone', rgb(150, 168, 184)),         # the painted block along the foot
    'joint': ('trim', rgb(204, 204, 208)),
    'cap': ('iron', rgb(74, 78, 96)),
    'siding': ('siding', rgb(232, 232, 230)),      # the ribbed white side walls
    'rib': ('trim', rgb(206, 207, 208)),
    'fascia': ('trim', rgb(230, 230, 230)),
    'soffit': ('trim', rgb(170, 174, 180)),
    'tile': ('slate', rgb(148, 104, 80)),          # the brown tiled mansards
    'course': ('trim', rgb(112, 76, 58)),
    'black': ('iron', rgb(44, 48, 58)),            # the canopy and the pillars' bases
    'mesh': ('iron', rgb(66, 70, 82)),
    'yellow': ('trim', rgb(240, 192, 40)),
    'roof': ('iron', rgb(206, 210, 212)),
    'seam': ('iron', rgb(180, 186, 188)),
    'strip': ('iron', rgb(236, 238, 238)),
    'flat': ('flat_roof', rgb(238, 238, 236)),
    'kit': ('iron', rgb(150, 160, 158)),
    'line': ('iron', rgb(72, 76, 80)),
    'frame': ('iron', rgb(230, 232, 234)),
    'door': ('trim', rgb(206, 208, 210)),
    'dock': ('siding', rgb(214, 214, 210)),
    'slab': ('trim', rgb(196, 193, 186)),
    'concrete': ('trim', rgb(190, 184, 172)),
    'word': ('lamp', rgb(150, 44, 156)),
    'word_white': ('lamp', rgb(250, 250, 250)),
    'light': ('lamp', rgb(255, 240, 206)),
    'poster': ('trim', rgb(96, 44, 120)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
}

# ---- 1. the outline (OpenStreetMap's) and the heights -----------------------------------------------------
CX, CZ = -278.83, 1958.42                # where the map puts the model
A0, A1, M0, M1, B0, B1 = (-1.87, 26.92), (-16.47, 15.52), (-19.57, 19.52), (-39.87, 3.72), (-36.97, 0.02), (-47.27, -7.98)
SC, D0, D1, D2, K0, K1, K2, K3, N0 = (-19.97, -42.48), (12.73, -16.98), (15.53, -20.58), (34.13, -6.08), (31.33, -2.58), (36.13, 1.12), (26.83, 12.92), (15.83, 4.42), (9.43, 12.52)
EC, EW = (25.06, -7.36), (27.84, -10.9)  # the main hall's east corner, inside the wings, and where its line meets the plant yard's wall
FL = 1.2
FOOT[0] = 0.0
TOP = FL + 6.5
FA, RA, MAIN, RB, FB, WEST = Side(A0, A1), Side(A1, M0), Side(M0, M1), Side(M1, B0), Side(B0, B1), Side(B1, SC)
SOUTH, DOCK, YARD = Side(SC, D0), Side(D0, D1), Side(D1, EW)
EAST = Side(EC, A0)
IN = -MAIN.n


def rz(x, y):
    """The main roof's height: it falls gently from the front to the back."""
    return FL + 6.15 - 0.024 * max(0, (Vector((x, y)) - Vector(A0)).dot(IN))


def m(x, z):
    return Vector((x - CX, CZ - z))


def based(side, top, holes=(), body='siding', lap=None):
    """A wall on its block base. `lap` gives upright ribs this far apart."""
    banded(side, [(FL + 1.25, 'base'), (top, body)], holes)
    if lap:
        n = max(1, round(side.L / lap))
        for k in range(n):
            s = side.L * (k + 0.5) / n
            if any(h[0] - 0.1 < s < h[1] + 0.1 for h in holes):
                continue
            face(side, s - 0.05, s + 0.05, FL + 1.3, top - 0.05, 'rib', 0.03)


def beam(side, a, b, o0, o1, w, mat):
    """A straight bar in a side's upright plane, between two (along, height) points."""
    d = (Vector(b) - Vector(a)).normalized() * (w / 2)
    n = Vector((-d.y, d.x))
    p = [Vector(a) - n, Vector(b) - n, Vector(b) + n, Vector(a) + n]
    if p[1].x < p[0].x or (abs(p[1].x - p[0].x) < 1e-6 and p[1].y > p[0].y):
        p = [p[1], p[0], p[3], p[2]]
    f = [(*side.at(q.x, o1), q.y) for q in p]
    k = [(*side.at(q.x, o0), q.y) for q in p]
    if (p[1] - p[0]).cross(p[2] - p[1]) < 0:
        f, k = f[::-1], k[::-1]
    quad(*f, mat); quad(*k[::-1], mat)
    for i in range(4):
        j = (i + 1) % 4
        quad(k[i], k[j], f[j], f[i], mat)


# ---- 2. the long front -----------------------------------------------------------------------------------------
HEAD, SILL = FL + 3.25, FL + 1.3
DOOR = (0.35, 6.25, FL, HEAD)
WIN = [(6.55 + 6.35 * k, 6.55 + 6.35 * k + 6.1, SILL, HEAD) for k in range(3)]
banded(MAIN, [(SILL - 0.05, 'base'), (HEAD + 0.1, 'wall'), (HEAD + 0.28, 'purple'), (FL + 5.72, 'wall'), (FL + 5.88, 'purple'), (TOP - 0.12, 'wall')], [DOOR, *WIN])
for s in (4.6, 9.7, 14.8, 19.9):
    face(MAIN, s - 0.02, s + 0.02, HEAD + 0.28, FL + 5.72, 'joint', 0.012)
for w in WIN:
    glazing(MAIN, *w, 5, 1, glass=['glass', 'glass', 'glass_dark', 'glass', 'glass'], bar=0.1)
for i, c in ((0, 1), (1, 1), (1, 4), (2, 2)):          # posters in some of the panes
    s = WIN[i][0] + 1.22 * c
    face(MAIN, s + 0.2, s + 1.0, SILL + 0.5, SILL + 1.6, 'poster', -0.1)
opening(MAIN, *DOOR, 0.15, 'frame')
glazing(MAIN, DOOR[0], 4.75, FL + 2.2, HEAD, 4, 1, depth=0.15, reveal=False, bar=0.1)
glass_doors(MAIN, DOOR[0], 4.75, FL, 2.2, pairs=2, depth=0.15, reveal=False)
glazing(MAIN, 4.75, DOOR[1], FL, HEAD, 2, [0.67], glass='glass_dark', depth=0.15, reveal=False, bar=0.1)
text(MAIN, 14.9, 0.14, FL + 4.6, 'planet fitness', 0.98, 'word', weight=0.02, width=10.2, edge=0.05, edge_mat='purple_dark', res=2)
RW = (1.0, 3.4, SILL, HEAD)              # the window round the corner
for side, hs in ((RA, ()), (RB, (RW,))):
    banded(side, [(SILL - 0.05, 'base'), (HEAD + 0.1, 'wall'), (HEAD + 0.28, 'purple'), (FL + 5.72, 'wall'), (FL + 5.88, 'purple'), (TOP - 0.12, 'wall')], hs)
glazing(RB, *RW, 2, 1, glass='glass_dark', bar=0.1)

# ---- 3. the entrance's pillars, canopy and gable --------------------------------------------------------------------
S0, S1, PO = 0.1, 7.3, 3.7               # the pillars along the front, and how far out they stand
CB, CT, CAPZ = FL + 4.35, FL + 4.8, FL + 9.2
for s in (S0, S1):
    c = MAIN.at(s, PO)
    tube(c, 0.72, 0.4, FL + 1.15, 'black', n=12, r1=0.6)
    for d in (-0.3, 0.3):                # two steel posts side by side, each with its lighter edge
        box(MAIN, s + d - 0.14, s + d + 0.14, PO - 0.3, PO + 0.3, FL + 1.15, CAPZ - 0.3, 'purple', skip='TB')
        face(MAIN, s + d - 0.05, s + d + 0.05, FL + 1.15, CAPZ - 0.3, 'purple_dark', PO + 0.31)
    for z in (FL + 1.35, FL + 6.1, FL + 7.6):
        box(MAIN, s - 0.16, s + 0.16, PO - 0.12, PO + 0.12, z, z + 0.22, 'purple')
    box(MAIN, s - 0.46, s + 0.46, PO - 0.34, PO + 0.34, FL + 1.55, FL + 1.61, 'yellow')
    sweep(rect(MAIN, s - 0.45, s + 0.45, PO - 0.36, PO + 0.36), [(0, CAPZ - 0.3), (0.16, CAPZ - 0.05), (0.16, CAPZ), (-0.36, CAPZ)], ['yellow'] * 3, True)
C0, C1, N = -1.3, 8.7, 12                # the canopy, bowed along its front edge
bow = lambda s: 4.35 + 1.2 * (1 - (2 * (s - C0) / (C1 - C0) - 1) ** 2)
for k in range(N):
    a, b = C0 + (C1 - C0) * k / N, C0 + (C1 - C0) * (k + 1) / N
    p, q, c, d = MAIN.at(a, bow(a)), MAIN.at(b, bow(b)), MAIN.at(b, 0), MAIN.at(a, 0)
    quad((*p, CB), (*q, CB), (*q, CT), (*p, CT), 'black')
    quad((*p, CT), (*q, CT), (*c, CT + 0.15), (*d, CT + 0.15), 'cap')
    quad((*d, CB), (*c, CB), (*q, CB), (*p, CB), 'black')
for s, f in ((C0, 1), (C1, 0)):
    p, q = MAIN.at(s, 0), MAIN.at(s, bow(s))
    p, q = (p, q) if f else (q, p)
    quad((*p, CB), (*q, CB), (*q, CT + (0 if f else 0.15)), (*p, CT + (0.15 if f else 0)), 'black')
quad((*MAIN.at(0, 0), CB), (*MAIN.at(C0, 0), CB), (*MAIN.at(C0, 0), CT + 0.15), (*MAIN.at(0, 0), CT + 0.15), 'black')
for s in (1.8, 5.6):
    box(MAIN, s - 0.2, s + 0.2, 2.6, 3.0, CB - 0.1, CB, 'light', skip='T')
G0, G1, GB, GE, GP = S0 + 0.45, S1 - 0.45, FL + 5.35, FL + 7.7, FL + 9.0      # the gable: its ends, foot, eaves and peak
GM = (G0 + G1) / 2
gz = lambda s: GE + (GP - GE) * (1 - abs(s - GM) / (GM - G0))
beam(MAIN, (G0, GB), (G1, GB), PO - 0.15, PO + 0.15, 0.36, 'purple')
beam(MAIN, (G0 - 0.1, GE), (GM, GP), PO - 0.15, PO + 0.15, 0.34, 'purple')
beam(MAIN, (GM, GP), (G1 + 0.1, GE), PO - 0.15, PO + 0.15, 0.34, 'purple')
for i in range(1, 5):                    # its dark bars, and the finer mesh between them
    s = G0 + (G1 - G0) * i / 5
    beam(MAIN, (s, GB), (s, gz(s)), PO - 0.05, PO + 0.05, 0.09, 'black')
beam(MAIN, (G0, GB + 1.25), (G1, GB + 1.25), PO - 0.05, PO + 0.05, 0.09, 'black')
for i in range(1, 20):
    if i % 4:
        s = G0 + (G1 - G0) * i / 20
        for sd, q, o in ((MAIN, s, PO), (MAIN.flip(), MAIN.L - s, -PO)):
            face(sd, q - 0.012, q + 0.012, GB, gz(s), 'mesh', o)
for i in range(1, 8):
    z = GB + 0.42 * i
    e = 0 if z < GE else (z - GE) / (GP - GE) * (GM - G0)
    for sd, q0, q1, o in ((MAIN, G0 + e, G1 - e, PO), (MAIN.flip(), MAIN.L - G1 + e, MAIN.L - G0 - e, -PO)):
        face(sd, q0, q1, z - 0.012, z + 0.012, 'mesh', o)
disc = lambda r: [(r * math.cos(k * math.pi / 10), GB + 1.72 + r * math.sin(k * math.pi / 10)) for k in range(20)]
shape(MAIN, GM, PO + 0.2, disc(1.24), 'word_white')
shape(MAIN, GM, PO + 0.22, disc(1.16), 'black')
shape(MAIN.flip(), MAIN.L - GM, -PO + 0.2, disc(1.24), 'black')
text(MAIN, GM, PO + 0.25, GB + 1.92, 'planet', 0.34, 'word_white', width=1.45)
text(MAIN, GM, PO + 0.25, GB + 1.42, 'fitness', 0.34, 'word_white', width=1.55)
for s in (S0 + 0.3, S1 - 0.3):           # the struts back to the wall
    p, q = MAIN.at(s, PO - 0.3), MAIN.at(s, 0)
    sd = Side(q, p)
    beam(sd, (0, FL + 5.6), (sd.L, FL + 7.0), -0.05, 0.05, 0.1, 'purple')

# ---- 4. the lower ends under their tiled mansards ------------------------------------------------------------------------
OUT, SOF, FAS = 2.7, FL + 3.05, FL + 4.25


def mansard(side, s0, s1, open_left, open_right):
    """The deep white fascia, its ceiling, and the brown tiles sloping back to the wall's top."""
    f = side.part(s0, s1, OUT)
    holed(f, SOF, FAS, (), 'fascia')
    face(f, 0, f.L, FAS - 0.12, FAS, 'cap', 0.03)
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, OUT), side.at(s0, OUT)
    quad((*a, SOF), (*b, SOF), (*c, SOF), (*d, SOF), 'soffit')
    TZ = TOP - 0.25
    n = 4
    for k in range(n):                   # the tiles in lapped courses
        o0, o1 = OUT * (1 - k / n) + 0.05, OUT * (1 - (k + 1) / n) + 0.05
        z0, z1 = FAS + (TZ - FAS) * k / n, FAS + (TZ - FAS) * (k + 1) / n
        quad((*side.at(s0, o0), z0 + 0.07), (*side.at(s1, o0), z0 + 0.07), (*side.at(s1, o1), z1), (*side.at(s0, o1), z1), 'tile')
        face(side, s0, s1, z0 - 0.01, z0 + 0.07, 'course', o0)
    if open_right:
        e = Side(side.at(s1, OUT), side.at(s1, 0))
        poly([(*e.a, SOF), (*e.b, SOF), (*e.b, TZ), (*e.a, FAS)], 'fascia')
    if open_left:
        e = Side(side.at(s0, 0), side.at(s0, OUT))
        poly([(*e.a, SOF), (*e.b, SOF), (*e.b, FAS), (*e.a, TZ)], 'fascia')


DA, DB = (9.0, 10.9, FL + 0.3, FL + 2.5), (3.0, 4.0, FL - 0.2, FL + 1.95)
based(FA, TOP - 0.25, [DA], lap=0.9)
opening(FA, *DA, 0.1, 'frame'); glass_doors(FA, 9.0, 10.9, FL + 0.3, 2.2, pairs=1, reveal=False)
based(FB, TOP - 0.25, [DB], lap=0.9)
solid_door(FB, 3.0, 4.0, FL - 0.2, 2.15, wall_mat='base')
mansard(FA, 0, FA.L, True, False)
mansard(FB, 0, FB.L, False, True)
wing = Side(FB.at(FB.L, OUT), FB.at(FB.L, 0))         # the side wall running out under the mansard's end
based(wing, SOF)
face(wing.flip(), 0, wing.L, ZB, FL + 1.25, 'base', 0.25); face(wing.flip(), 0, wing.L, FL + 1.25, SOF, 'siding', 0.25)
box(wing, -0.01, 0.0, -0.25, 0, ZB, SOF, 'siding', skip='TBFKR')
for s in (3.2, 9.6, 15.0):
    for sd in (FA, FB):
        if s < sd.L:
            box(sd, s - 0.35, s + 0.35, 1.2, 1.5, SOF - 0.08, SOF, 'light', skip='T')
hoop = FB.at(7.0, 0.9)                   # the bike rack by the wall
for k in range(3):
    q = FB.at(6.4 + 0.6 * k, 0.9)
    zg = ground(q.x, q.y) + 0.1
    box(FB, 6.38 + 0.6 * k, 6.42 + 0.6 * k, 0.6, 0.64, zg, zg + 0.8, 'line', skip='TB'); box(FB, 6.38 + 0.6 * k, 6.42 + 0.6 * k, 1.2, 1.24, zg, zg + 0.8, 'line', skip='TB')
    box(FB, 6.38 + 0.6 * k, 6.42 + 0.6 * k, 0.6, 1.24, zg + 0.76, zg + 0.8, 'line')

# ---- 5. the sides and back ----------------------------------------------------------------------------------------------------


def falling(side, holes=(), lap=None):
    """A wall whose top follows the falling roof."""
    za, zb = rz(*side.a) + 0.12, rz(*side.b) + 0.12
    flat = min(za, zb) - 0.3
    based(side, flat, holes, lap=lap)
    a, b = side.a, side.b
    quad((*a, flat), (*b, flat), (*b, zb), (*a, za), 'siding')
    oa, ob, ia, ib = side.at(0, 0.14), side.at(side.L, 0.14), side.at(0, -0.12), side.at(side.L, -0.12)
    quad((*oa, za - 0.22), (*ob, zb - 0.22), (*ob, zb), (*oa, za), 'cap')
    quad((*oa, za), (*ob, zb), (*ib, zb), (*ia, za), 'cap')


WD, SD = (30.0, 31.0, FL - 0.4, FL + 1.75), (6.0, 7.0, FL - 0.4, FL + 1.75)
falling(WEST, [WD], lap=1.1); solid_door(WEST, 30.0, 31.0, FL - 0.4, 2.15, wall_mat='base')
falling(SOUTH, [SD], lap=2.2); solid_door(SOUTH, 6.0, 7.0, FL - 0.4, 2.15, wall_mat='base')
falling(Side(D0, EC)); falling(EAST)
LOW, PL = FL + 3.9, FL + 3.6
WINGP = [K3, EW, D2, K0, K1, K2]
for a, b in zip(WINGP[1:], WINGP[2:] + WINGP[:1]):    # the low wing at the back
    based(Side(a, b), LOW)
EN = Side(K2, K3)
face(EN, 3.0, 6.2, FL, FL + 2.9, 'dock', 0.02); face(EN, 8.5, 9.5, FL + 0.1, FL + 2.2, 'door', 0.02)
spread(WINGP, LOW - 0.02, 'roof')
sweep(WINGP[1:] + WINGP[:1], [(0.12, LOW - 0.2), (0.12, LOW + 0.03), (-0.1, LOW + 0.03)], ['cap', 'cap'])
RD = (1.1, 3.6, FL - 0.1, FL + 2.7)
based(DOCK, PL, [RD]); roll_door(DOCK, *RD, wall_mat='base')
based(YARD, PL)
parapet([D0, D1, EW, EC], PL, PL - 0.9, 'fascia', 'fascia', roof_mat='flat')
YA = Side(D0, EC)
for k in range(4):                       # the plant yard's condensers
    unit(YA, 3.2 + 2.9 * k, 2.4, 2.0, 1.7, PL - 0.9, 1.1, curb=0.15)
for a, b in (((-282.8, 1996.6), (-262.6, 1980.9)),):         # the loading ramp's wall
    sd = Side(m(*a), m(*b))
    for k in range(4):
        q0, q1 = sd.L * k / 4, sd.L * (k + 1) / 4
        box(sd, q0, q1, -0.15, 0.15, ZB, FL + 0.5 + 0.12 * k, 'concrete', skip='B' + ('L' if k else ''))

# ---- 6. the pale ribbed roof, its strips and units ------------------------------------------------------------------------------------
HALL = [A0, A1, M0, M1, B0, B1, SC, EC]
spread(HALL, rz, 'roof')
strip([A0, A1, M0, M1, B0, B1], TOP - 0.14, TOP, 'cap', -0.3, 0.07)
for a, b in zip([A0, A1, M0, M1, B0], [A1, M0, M1, B0, B1]):         # the front parapet's inner face
    sd = Side(Vector(b), Vector(a))
    holed(sd, FL + 5.9, TOP - 0.14, (), 'fascia', out=0.3, lifts=False)


def roof_line(p, q, w, mat, up):
    t = (Vector(q) - Vector(p)).normalized()
    n = Vector((-t.y, t.x)) * (w / 2)
    quad(*[(v.x, v.y, rz(v.x, v.y) + up) for v in (Vector(p) - n, Vector(q) - n, Vector(q) + n, Vector(p) + n)], mat)


FRONTL = Side(A0, FA.at(FA.L + 13.0 + 25.0, 0))       # the front's line, right across the hall
n = 34
for k in range(1, n):                    # the seams, from front to back
    s = SOUTH.L * 0 + (Vector(B1) - Vector(A0)).dot(FA.t) * k / n
    hits = []
    for a, b in zip(HALL, HALL[1:] + HALL[:1]):
        a, b = Vector(a), Vector(b)
        da, db = (a - Vector(A0)).dot(FA.t) - s, (b - Vector(A0)).dot(FA.t) - s
        if da * db < 0:
            hits.append(a + (b - a) * da / (da - db))
    if len(hits) >= 2:
        hits.sort(key=lambda v: v.dot(IN))
        roof_line(hits[0] + IN * 0.35, hits[-1] - IN * 0.15, 0.12, 'seam', 0.05)
for d in (9.0, 21.0, 33.0):              # the pairs of pale strips across it
    for e in (0, 1.5):
        p = Vector(A0) + IN * (d + e)
        roof_line(p + FA.t * 0.6, p + FA.t * ((Vector(B1) - Vector(A0)).dot(FA.t) - 0.8), 0.45, 'strip', 0.07)


def on_roof(x, z, w, d, h, screen=False):
    """A unit at a place seen in the aerial view, some with a low screen on two sides."""
    v = m(x + 3.0, z + 2.0)
    q = v - Vector(A0)
    s, o, zz = q.dot(FA.t), q.dot(FA.n), rz(v.x, v.y)
    unit(FA, s, o, w, d, zz, h, curb=0.3)
    if screen:
        box(FA, s - w / 2 - 0.9, s + w / 2 + 0.9, o + d / 2 + 0.7, o + d / 2 + 0.78, zz, zz + 1.5, 'strip', skip='B')
        box(FA, s + w / 2 + 0.82, s + w / 2 + 0.9, o - d / 2, o + d / 2 + 0.7, zz, zz + 1.5, 'strip', skip='B')


for x, z in ((-296.3, 1956.2), (-308.3, 1963.0), (-317.0, 1970.4), (-297.0, 1977.6), (-306.0, 1984.8)):
    on_roof(x, z, 2.4, 1.8, 1.0, True)
for x, z in ((-292.9, 1937.6), (-290.0, 1935.2), (-289.5, 1952.4), (-311.5, 1970.0), (-295.0, 1965.4), (-294.2, 1987.6), (-313.0, 1980.6)):
    v = m(x + 3.0, z + 2.0)
    tube(v, 0.32, rz(v.x, v.y) - 0.1, rz(v.x, v.y) + 0.7, 'kit', n=6)

# ---- 7. the walk along the front with its yellow curb ---------------------------------------------------------------------------------------
SO = 3.4


def curb_line(points, w=0.18):
    """A yellow-painted curb along map points, following the ground."""
    for a, b in zip(points, points[1:]):
        sd = Side(m(*a), m(*b))
        n = max(1, round(sd.L / 4))
        for k in range(n):
            p, q = sd.at(sd.L * k / n, 0), sd.at(sd.L * (k + 1) / n, 0)
            zp, zq = ground(*p) + 0.24, ground(*q) + 0.24
            i, j = p - sd.n * w, q - sd.n * w
            quad((*p, zp - 0.6), (*q, zq - 0.6), (*q, zq), (*p, zp), 'yellow')
            quad((*p, zp), (*q, zq), (*j, zq), (*i, zp), 'yellow')


for k in range(3):
    a, b = -1.6 + 27.3 * k / 3, -1.6 + 27.3 * (k + 1) / 3
    quad((*MAIN.at(a, SO - 0.18), FL), (*MAIN.at(b, SO - 0.18), FL), (*MAIN.at(b, 0), FL), (*MAIN.at(a, 0), FL), 'slab')
for a, b in ((10.4, 18.0), (18.0, 25.7)):
    quad((*MAIN.at(a, SO), FL), (*MAIN.at(b, SO), FL), (*MAIN.at(b, SO - 0.18), FL), (*MAIN.at(a, SO - 0.18), FL), 'yellow')
    face(MAIN, a, b, 0, FL, 'yellow', SO)
FR = [MAIN.at(-1.6, SO)] + [MAIN.at(-1.6 + 12.0 * u, SO + 2.6 * math.sin(math.pi * u) ** 0.6) for u in (0.1, 0.25, 0.5, 0.75, 0.9)] + [MAIN.at(10.4, SO)]
poly([(*p, FL) for p in FR], 'slab')     # the wider piece the pillars stand on
for p, q in zip(FR, FR[1:]):
    quad((*p, 0), (*q, 0), (*q, FL), (*p, FL), 'yellow')
e = Side(MAIN.at(-1.6, 0), MAIN.at(-1.6, SO))
face(e, 0, e.L, 0, FL, 'slab'); face(Side(MAIN.at(25.7, SO), MAIN.at(25.7, 0)), 0, SO, 0, FL, 'slab')
curb_line([(-320.9, 1952.1), (-328.7, 1958.2), (-331.6, 1956.9), (-335.4, 1956.6), (-338.4, 1958.8), (-338.0, 1962.4), (-335.2, 1964.8)][::-1])

finish('planet_fitness', MATS, __file__, high=7.0, floor=0.6)
