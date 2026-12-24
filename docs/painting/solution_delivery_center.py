# Builds SEL's Solution Delivery Center at 2420 NE Hopkins Court for Pullman Live (decision 0233): its true
# shape from its outline, the aerial view and the lidar ground, matched to photos of it.
#
# From a newspaper photo of 2017 (the long west side and the short south side), the company's photo of the
# whole campus and a visitor's picture of the south end:
#   - three storeys of plain white panels with level bands of dark windows: six wide bays and a middle one
#     of three narrower windows on the long side, six windows a storey on the short one, and taller windows
#     on the ground floor;
#   - the long white screen on the roof, with the machines standing inside it;
#   - the entrance canopies in the middle of both long sides.
# From the aerial view: the low garage block at the south-east corner with its doorway and concrete apron,
# the sunken loading dock, the mast at the north-west corner, the roof units, walks, beds and spaces.
# Estimates: heights (scaled from the photo), the east and north sides' windows (taken to match the others),
# and the garage's walls.
#
# usage: python -I solution_delivery_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Solution Delivery Center" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/solution_delivery_center.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(236, 235, 231)),
    'joint': ('trim', rgb(202, 202, 200)),
    'screen': ('siding', rgb(244, 245, 245)),      # the white screen on the roof
    'cap': ('trim', rgb(226, 228, 228)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(246, 247, 248)),
    'canopy': ('trim', rgb(236, 236, 232)),
    'under': ('trim', rgb(202, 202, 200)),
    'frame': ('iron', rgb(48, 52, 58)),
    'door': ('trim', rgb(212, 212, 208)),
    'dock': ('siding', rgb(210, 212, 210)),
    'kit': ('iron', rgb(198, 188, 168)),
    'line': ('iron', rgb(92, 96, 98)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
CX, CZ = 1004.72, -2195.3
FOOT[0] = -0.4
FL, UP = 0.3, 4.4                        # the ground floor, and how far apart the floors are
TOP = FL + 13.3
B = Frame((6.98, 38.7), -68.1)           # u runs south from the north-east corner, v west across the building
LONG, DEEP = 66.7, 41.9


def m(x, z):
    return Vector((x - CX, CZ - z))


BAYS = [(1.4, 7.2), (10.2, 16.0), (19.0, 24.8), (27.6, 29.7), (30.7, 34.5), (35.5, 37.6), (40.4, 46.2), (49.5, 55.3), (58.6, 64.4)]
SOUTH = [(1.9 + 6.3 * k + (1.9 if k > 2 else 0), 5.9 + 6.3 * k + (1.9 if k > 2 else 0)) for k in range(6)]
UPPER = [(FL + 2 * UP + 0.45, FL + 2 * UP + 2.2), (FL + UP + 0.5, FL + UP + 2.25)]


def front(side, bays, low, lines):
    """One side: the two upper rows of windows, and what stands on the ground floor, [(hole, kind), ...]."""
    ups = [(a, b, *z) for z in UPPER for a, b in bays]
    holes = ups + [h for h, _ in low]
    holed(side, ZB, TOP - 0.3, holes, 'wall', step=17)
    for k, h in enumerate(ups):
        window(side, *h, 3 if h[1] - h[0] > 3 else 2, 1, glass='glass' if k * 7 % 5 == 1 else 'glass_dark', depth=0.18)
    for k, (h, kind) in enumerate(low):
        if kind == 'win':
            window(side, *h, 3 if h[1] - h[0] > 3 else 2, [0.72], glass='glass' if k % 4 == 1 else 'glass_dark', depth=0.18)
        elif kind == 'glass':
            glass_doors(side, h[0], h[1], h[2], 2.4, pairs=1)
            if h[3] - h[2] > 2.6:
                glazing(side, h[0], h[1], h[2] + 2.4, h[3], 2, 1, depth=0.12, sill=False)
        elif kind == 'roll':
            roll_door(side, *h)
        else:
            solid_door(side, h[0], h[1], h[2], h[3] - h[2])
    for z in (FL + UP - 0.3, FL + 2 * UP - 0.3):
        joints(side, 0, 0, 99, level=[z])
    for s in lines:
        face(side, s - 0.03, s + 0.03, max(FL, ground(*side.at(s, 0.4))), TOP - 0.32, 'joint', 0.012)


GW = (FL + 0.35, FL + 2.95)              # the ground floor's taller windows
W = B.side((0, DEEP), (LONG, DEEP))
front(W, BAYS, [((a, b, *GW), 'win') for a, b in BAYS if not 30 < a < 31] + [((30.9, 34.3, FL + 0.02, FL + 2.95), 'glass')], (8.7, 17.5, 26.2, 39.0, 47.9, 56.9))
S = B.side((LONG, DEEP), (LONG, 0))
front(S, SOUTH, [((*SOUTH[0], *GW), 'win'), ((*SOUTH[1], *GW), 'win'), ((15.2, 16.3, FL + 0.02, FL + 2.2), 'door'), ((22.8, 25.4, *GW), 'win'), ((29.8, 33.2, FL + 0.1, FL + 3.2), 'roll')], (7.0, 13.3, 20.2, 27.5, 33.9))
EB = [(LONG - b, LONG - a) for a, b in BAYS[::-1]]
E_ = B.side((LONG, 0), (0, 0))
EZ = 5.2                                 # the way in on this side is a storey higher, off the upper lot
ups = [(a, b, *z) for z in UPPER for a, b in EB if not (z == UPPER[1] and 28 < a < 38)]
ED = (33.0, 36.2, EZ, EZ + 3.0)
elow = [h for h in ((a, b, *GW) for a, b in EB) if max(ground(*E_.at(s, 0.6)) for s in (h[0], h[1])) < GW[0] - 0.1]
holed(E_, ZB, TOP - 0.3, ups + [ED] + elow, 'wall', step=17)
for k, h in enumerate(ups):
    window(E_, *h, 3 if h[1] - h[0] > 3 else 2, 1, glass='glass' if k * 7 % 5 == 1 else 'glass_dark', depth=0.18)
for h in elow: window(E_, *h, 3, [0.72], glass='glass_dark', depth=0.18)
glass_doors(E_, ED[0], ED[1], ED[2], 2.4, pairs=1)
box(E_, 30.6, 39.2, 0, 4.0, EZ - 2.6, EZ - 0.03, 'concrete', skip='KB')     # its landing
glazing(E_, ED[0], ED[1], ED[2] + 2.4, ED[3], 2, 1, depth=0.12, sill=False)
for z in (FL + UP - 0.3, FL + 2 * UP - 0.3):
    joints(E_, 0, 0, 99, level=[z], skip=[ED])
for s in (9.8, 18.8, 27.7, 40.5, 49.2, 58.0):
    face(E_, s - 0.03, s + 0.03, max(FL, ground(*E_.at(s, 0.4))), TOP - 0.32, 'joint', 0.012)
N = B.side((0, 0), (0, DEEP))
NB = [(DEEP - b, DEEP - a) for a, b in SOUTH[::-1]]
front(N, NB, [((*b, *GW), 'win') for b in NB if max(ground(*N.at(s, 0.6)) for s in b) < GW[0]], (8.0, 14.4, 21.7, 28.6, 34.9))
rim([B.at(0, 0), B.at(0, DEEP), B.at(LONG, DEEP), B.at(LONG, 0)], TOP, TOP - 0.5, w=0.35)


# ---- the canopies over both entrances ----------------------------------------------------------------------------
def canopy(side, s0, s1, out, z, posts=()):
    box(side, s0, s1, 0, out, z, z + 0.45, 'canopy', skip='BK')
    quad(*[(*side.at(s, o), z) for s, o in ((s0, 0), (s1, 0), (s1, out), (s0, out))], 'under')
    for s in posts:
        p = side.at(s, out - 0.4)
        tube(p, 0.15, ground(p.x, p.y) - 0.4, z, 'canopy', n=8, top=False)


canopy(W, 28.0, 37.2, 2.0, FL + 3.25)
canopy(E_, 30.4, 39.4, 3.7, EZ + 3.15, (30.9, 38.9))
for sd, ss, z in ((W, (4.3, 21.9, 43.3, 61.5), FL + 3.45), (S, (6.95, 20.3, 27.5), FL + 3.45), (E_, (31.6, 37.7), EZ + 2.6)):
    for s in ss: lamp(sd, s, z)

# ---- the roof: the white screen with the machines inside, and what stands round it --------------------------------------
RT = TOP - 0.5
P = [(7.4, 11.5), (7.4, 20.2), (57.4, 20.2), (57.4, 11.5)]
PT = RT + 2.5
for i in range(4):                       # the screen, seen from outside and in
    a, b = P[i], P[(i + 1) % 4]
    sd = B.side(a, b)
    n = max(1, round(sd.L / 12))
    for k in range(n):
        face(sd, sd.L * k / n, sd.L * (k + 1) / n, RT, PT, 'screen')
        face(sd.flip(), sd.L * k / n, sd.L * (k + 1) / n, RT, PT, 'screen', 0.15)
    box(sd, 0, sd.L, -0.18, 0.04, PT, PT + 0.1, 'cap', skip='B')
for u, v, w, d, h in ((31.5, 15.9, 14.0, 3.0, 2.7), (47.0, 15.9, 13.6, 3.0, 2.7), (20.6, 15.6, 4.2, 3.4, 2.2), (13.0, 14.0, 3.6, 1.6, 1.5)):
    plant(B, u, v, w, d, RT, h)
for px, py in ((645, 690), (295, 493), (403, 775), (519, 1052), (803, 308), (916, 588), (1027, 865)):
    u, v = B.back(m(970 + (px - 205) / 13.65 + 1.5, -2230 + (py - 272) / 13.65 + 6))
    vent(B.at(min(max(u, 1.5), LONG - 1.5), min(max(v, 1.2), DEEP - 1.2)), RT, 0.9, 0.22)
q = B.at(3.0, 38.6)                      # the mast at the corner, on its three legs
tube(q, 0.09, RT, RT + 6.0, 'line', n=6, r1=0.05)
for a in range(3):
    d = Vector((math.cos(a * 2.09 + 0.4), math.sin(a * 2.09 + 0.4)))
    e, lo, hi = Vector((-d.y, d.x)) * 0.06, q + d * 1.7, q + d * 0.04
    leg = [(*(lo - e), RT), (*(lo + e), RT), (*(hi + e), RT + 3.2), (*(hi - e), RT + 3.2)]
    poly(leg, 'line')
    poly(leg[::-1], 'line')
for z in (4.4, 5.2):
    box(Side(q - B.t * 0.35, q + B.t * 0.35), 0, 0.7, -0.35, 0.35, RT + z, RT + z + 0.5, 'cap', skip='B')

# ---- the garage at the south-east corner and the sunken dock ----------------------------------------------------------
G0, G1, GV0, GV1 = LONG, 87.6, -7.7, 5.6
GT = FL + 4.6
gs = B.side((G1, GV1), (G1, GV0))
GD = (0.9, 8.1, ground(*gs.at(5, 1)) + 0.05, FL + 3.3)
holed(gs, ZB, GT - 0.3, [GD], 'wall')
opening(gs, *GD, 0.35, 'wall')
for k in range(2):                       # two doors under one wide head
    a = GD[0] + (GD[1] - GD[0]) * k / 2
    roll = (a + 0.12, a + (GD[1] - GD[0]) / 2 - 0.12)
    face(gs, *roll, GD[2], GD[3], 'dock', -0.3)
    for z in range(1, 5):
        zz = GD[2] + (GD[3] - GD[2]) * z / 5
        face(gs, *roll, zz - 0.03, zz + 0.03, 'joint', -0.28)
    face(gs, a - 0.12, a + 0.12, GD[2], GD[3], 'wall', -0.05)
face(gs, GD[1] - 0.12, GD[1] + 0.02, GD[2], GD[3], 'wall', -0.05)
box(gs, 0.6, 12.4, 0, 1.6, FL + 3.55, FL + 3.8, 'canopy')
for a, b, ds in (((G0, GV1), (G1, GV1), (14.0,)), ((G1, GV0), (G0 - 0.0, GV0), (5.0,)), ((G0, GV0), (G0, 0), ())):
    sd = B.side(a, b)
    hs = [(s, s + 1.1, ground(*sd.at(s, 0.5)) + 0.1, ground(*sd.at(s, 0.5)) + 2.25) for s in ds]
    hs = [h for h in hs if h[3] < GT - 0.4]
    holed(sd, ZB, GT - 0.3, hs, 'wall')
    joints(sd, FL, GT - 0.35, 5.2, skip=hs)
    for h in hs: solid_door(sd, h[0], h[1], h[2], 2.15, 'door')
rim([B.at(G0, GV0), B.at(G0, GV1), B.at(G1, GV1), B.at(G1, GV0)], GT, GT - 0.45)
plant(B, G0 + 6.0, -2.4, 2.4, 2.2, GT - 0.45, 1.3)
for u, v in ((G0 + 12.0, 2.6), (G0 + 17.0, 0.6)):
    vent(B.at(u, v), GT - 0.45, 0.8, 0.2)
for a, b in (((LONG, 13.7), (LONG + 9.8, 13.7)), ((LONG, 6.0), (LONG + 9.0, 6.0))):       # the dock's walls
    sd = B.side(a, b)
    z = ground(*sd.at(sd.L / 2))
    box(sd, 0, sd.L, -0.15, 0.15, z - 1.2, max(z + 0.95, FL + 0.6), 'concrete', skip='B')

finish('solution_delivery_center', MATS, __file__, high=10.0, floor=0.3)
