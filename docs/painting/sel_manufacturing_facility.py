# Builds SEL's Manufacturing Facility at 2440 NE Hopkins Court for Pullman Live (decision 0233): its true
# shape from its outline, the aerial view and the lidar ground, matched to photos of it from the air.
#
# From the company's own film (a view over the west end) and its photo of the whole campus:
#   - the west entrance: a taller front cast with sunk squares, a clock, the address on a three-cornered
#     canopy on one post, dark glass either side, and a second small canopy round the corner;
#   - the west wall: three louvres, three plain doors, four big dark windows and the step in its top;
#   - the south wall's seven narrow windows, the door under its small canopy and the tall block of squares;
#   - pale painted concrete panels with their joints, blue caps on every parapet, white roofs, and the
#     taller hall at the east end with its rows of small windows;
#   - the round clipped bushes in the gravel beds, the walks, the crossing and the white tank behind.
# From the aerial view: the building's square plan (OpenStreetMap's outline is a few degrees out), every
# roof unit, vent and skylight, the five slanted truck docks and their walls, the low blocks at the
# north-east and north, the generators, the canopies over the back doors and the second south entrance.
# Estimates: heights (scaled from the doors), the north wall's doors, the south wall behind the trees, the
# number of windows in the east hall, and what the dock doors look like.
#
# usage: python -I sel_manufacturing_facility.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "SEL Manufacturing Facility" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sel_manufacturing_facility.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(233, 231, 223)),          # painted concrete
    'lit': ('trim', rgb(238, 236, 229)),
    'shade': ('trim', rgb(198, 198, 196)),
    'joint': ('trim', rgb(204, 203, 198)),
    'cap': ('trim', rgb(60, 112, 158)),            # the blue parapet caps
    'cap2': ('trim', rgb(214, 214, 210)),
    'flat': ('flat_roof', rgb(246, 247, 248)),
    'seam': ('trim', rgb(214, 214, 212)),
    'canopy': ('trim', rgb(236, 234, 228)),
    'under': ('trim', rgb(202, 202, 200)),
    'louvre': ('siding', rgb(216, 218, 212)),
    'frame': ('iron', rgb(48, 52, 58)),
    'door': ('trim', rgb(222, 220, 212)),
    'dock': ('siding', rgb(206, 208, 206)),
    'kit': ('iron', rgb(182, 176, 170)),
    'line': ('iron', rgb(88, 90, 94)),
    'sky': ('trim', rgb(176, 196, 204)),
    'tank': ('trim', rgb(240, 240, 238)),
    'gen': ('iron', rgb(200, 190, 168)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'paint': ('trim', rgb(232, 230, 222)),
    'yellow': ('trim', rgb(232, 200, 64)),
    'word': ('trim', rgb(32, 62, 108)),
    'clock': ('trim', rgb(246, 246, 240)),
    'hand': ('iron', rgb(36, 38, 42)),
    'light': ('lamp', rgb(255, 238, 200)),
    'bush': ('trim', rgb(92, 122, 58)),
    'bush2': ('trim', rgb(126, 84, 78)),
    'red': ('trim', rgb(214, 178, 52)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
CX, CZ = 1225.65, -2147.13               # where the map puts the model
FOOT[0] = -0.4
FL = 0.6                                 # the floor
B = Frame((-87.2, 103.2), -33.5)         # u runs along the building from its north-west corner, v across it
LONG, DEEP = 214.0, 76.0
U1, U2, U3 = 76.2, 121.4, 140.7          # where the roofs step
VS = 57.5                                # where the west wall's top steps down
HN, HS, H2, H3, HT, HF, HB = (FL + h for h in (5.4, 4.75, 5.9, 5.6, 9.0, 7.2, 7.4))


def m(x, z):
    """A map point in the model's metres."""
    return Vector((x - CX, CZ - z))


def doorway(side, s, w=1.05, h=2.15):
    z = foot_at(side, s)
    return (s - w / 2, s + w / 2, z, z + h)


def door(side, hole):
    solid_door(side, hole[0], hole[1], hole[2], hole[3] - hole[2])


def slab_canopy(points, z, t, words=None):
    """A flat canopy with a deep fascia, from its corners in the frame (anticlockwise)."""
    p = [tuple(B.at(*q)) for q in points]
    spread(p, z + t, 'canopy')
    k = len(FACES)
    spread(p, z, 'under')
    FACES[k:] = [(q[::-1], mt) for q, mt in FACES[k:]]
    for a, b in zip(p, p[1:] + p[:1]):
        face(Side(a, b), 0, Side(a, b).L, z, z + t, 'canopy')


def post(u, v, top, r=0.2):
    p = B.at(u, v)
    tube(p, r, ground(p.x, p.y) - 0.4, top, 'canopy', n=8, top=False)


# ---- 1. the west wall --------------------------------------------------------------------------------------
W = B.side((0, 0), (0, 64.6))
LOU = [(3.6, 7.0, FL + 0.6, FL + 3.4), (10.6, 14.0, FL + 0.6, FL + 3.4), (20.8, 24.2, FL + 0.6, FL + 3.4)]
WDOOR = [doorway(W, s) for s in (16.7, 28.0, 55.9)]
WWIN = [(33.4 + 5.9 * k, 36.5 + 5.9 * k, FL + 0.75, FL + 3.25) for k in range(4)]
WH = [*LOU, *WDOOR, *WWIN]
holed(W, ZB, HS - 0.3, WH, 'wall')
holed(W, HS - 0.3, HN - 0.3, (), 'wall', 0, VS, lifts=False)
for h in LOU:
    opening(W, *h, 0.08, 'wall')
    face(W, *h, 'louvre', -0.08)
    for k in range(1, 7):
        z = h[2] + (h[3] - h[2]) * k / 7
        face(W, h[0], h[1], z - 0.03, z + 0.03, 'joint', -0.07)
for h in WDOOR:
    door(W, h)
for k, h in enumerate(WWIN):
    window(W, *h, 2, 3, glass=['glass_dark', 'glass'] if k % 2 else 'glass_dark')
joints(W, FL, HS - 0.35, 6.2, level=[FL + 3.5], skip=WH, s1=62)
for s in (8.8, 16.7, 28.0, 38.0, 55.9):
    lamp(W, s, FL + 3.75)

# ---- 2. the west entrance: a taller front set across the corner ------------------------------------------------
E0, E1, E2, E3 = (0, 64.6), (-4.4, 68.8), (6.6, 78.4), (8.6, 76.0)
F = B.side(E1, E2)
SA = B.side(E0, E1)                      # its north side, with the door under the small canopy
SB = B.side(E2, E3)
G1, G2 = (2.1, 5.4, FL + 0.05, FL + 2.75), (9.2, 12.3, FL + 0.05, FL + 2.75)
SD = (2.7, 5.0, FL + 0.05, FL + 2.5)
CT = HF - 0.3
holed(F, ZB, CT, [G1, G2], 'wall')
holed(SA, ZB, CT, [SD], 'wall')
holed(SB, ZB, CT, (), 'wall')
for h in (G1, G2):
    glass_doors(F, h[0], h[1], h[2], h[3] - h[2], pairs=1)
    face(F, h[0], h[1], h[2] + 2.05, h[2] + 2.15, 'frame', -0.07)
glass_doors(SA, SD[0], SD[1], SD[2], SD[3] - SD[2], pairs=1)
squares(F, 0.35, F.L - 0.35, FL + 0.3, CT - 0.15, 12, 6, skip=[(1.9, 12.5, 0, FL + 3.7), (6.0, 8.6, FL + 4.0, FL + 6.0)])
CLOCK = (7.3, FL + 5.05)
ring = lambda r, n=16: [(r * math.cos(2 * math.pi * k / n), CLOCK[1] + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
shape(F, CLOCK[0], 0.05, ring(0.78), 'hand')
shape(F, CLOCK[0], 0.07, ring(0.69), 'clock')
for k in range(12):
    a = math.pi * k / 6
    s, z = CLOCK[0] + 0.56 * math.sin(a), CLOCK[1] + 0.56 * math.cos(a)
    face(F, s - 0.04, s + 0.04, z - 0.06, z + 0.06, 'hand', 0.09)
face(F, CLOCK[0] - 0.03, CLOCK[0] + 0.03, CLOCK[1] - 0.04, CLOCK[1] + 0.46, 'hand', 0.09)
face(F, CLOCK[0] - 0.02, CLOCK[0] + 0.36, CLOCK[1] - 0.03, CLOCK[1] + 0.03, 'hand', 0.09)
text(F, 1.05, 0.04, FL + 3.55, '17', 0.36, 'word')
ZC, TC = FL + 2.8, 1.0                   # the canopies' underside and depth
f0, fa, f1 = F.at(1.9), F.at(5.2, 4.8), F.at(12.5)
tri = [tuple(f1), tuple(f0), tuple(fa)]
spread(tri, ZC + TC, 'canopy')
k = len(FACES)
spread(tri, ZC, 'under')
FACES[k:] = [(q[::-1], mt) for q, mt in FACES[k:]]
LF, RF = Side(f0, fa), Side(fa, f1)
face(LF, 0, LF.L, ZC, ZC + TC, 'canopy')
face(RF, 0, RF.L, ZC, ZC + TC, 'canopy')
for z, w in ((ZC + 0.7, '2440 NE'), (ZC + 0.27, 'HOPKINS CT')):
    text(LF, LF.L * 0.42, 0.03, z, w, 0.3, 'word', weight=0.01, width=1.9 if w[0] == '2' else 2.8)
pa = LF.at(LF.L - 0.45, -0.35)
tube(pa, 0.24, -0.5, ZC, 'canopy', n=10, top=False)
for s in (3.2, 11.2):                    # lamps on the canopy
    box(F, s - 0.18, s + 0.18, 0.5, 0.85, ZC + TC, ZC + TC + 0.3, 'line', skip='B')
slab_canopy([(0, 59.0), (-4.7, 60.8), (-4.9, 67.8), (-4.0, 68.42), (0, 64.6)], ZC, 0.95)
post(-4.2, 61.3, ZC)

# ---- 3. the south wall: windows, the tall block of squares, the second entrance ----------------------------------------
S1 = B.side((8.6, DEEP), (39.2, DEEP))
SWIN = [(2.3 + 3.7 * k, 3.3 + 3.7 * k, FL + 0.6, FL + 2.75) for k in range(7)]
SDR = (28.0, 30.2, foot_at(S1, 29), foot_at(S1, 29) + 2.3)
holed(S1, ZB, HS - 0.3, [*SWIN, SDR], 'wall')
for k, h in enumerate(SWIN):
    window(S1, *h, 1, 2, glass='glass_dark' if k % 3 else 'glass')
glass_doors(S1, SDR[0], SDR[1], SDR[2], 2.3)
joints(S1, FL, HS - 0.35, 3.7, skip=[*SWIN, SDR], s0=0.95, s1=26.85)
for s in (4.6, 15.7):
    lamp(S1, s, FL + 3.6)
slab_canopy([(35.2, DEEP), (35.2, DEEP + 2.6), (39.2, DEEP + 2.6), (39.2, DEEP)], FL + 2.75, 0.4)
BX0, BX1, BV = 39.2, 56.0, 84.2          # the tall block of squares
BW, BS, BE = B.side((BX0, DEEP - 0.5), (BX0, BV)), B.side((BX0, BV), (BX1, BV)), B.side((BX1, BV), (BX1, DEEP - 0.5))
BD = doorway(BS, 12.6)
for sd, hs in ((BW, ()), (BS, (BD,)), (BE, ())):
    holed(sd, ZB, HB - 0.3, hs, 'wall')
door(BS, BD)
BN = B.side((BX1, DEEP - 0.5), (BX0, DEEP - 0.5))
holed(BN, HS - 0.6, HB - 0.3, (), 'wall', lifts=False)
squares(BW, 0.9, BW.L - 0.15, FL + 0.2, HB - 0.5, 6, 6)
squares(BE, 0.15, BE.L - 0.9, FL + 0.2, HB - 0.5, 6, 6)
for z in (FL + 1.4, FL + 2.6, FL + 3.8, FL + 5.0, FL + 6.2):
    joints(BS, 0, 0, 99, level=[z], skip=[BD])
S2 = B.side((56.0, DEEP), (U1, DEEP))
S3 = B.side((U1, DEEP), (U2, DEEP))
S4 = B.side((U2, DEEP), (U3, DEEP))
S2D = (12.6, 15.0, foot_at(S2, 14), foot_at(S2, 14) + 2.4)
S2W = [(2.0, 4.6, FL + 0.75, FL + 2.75), (6.6, 9.2, FL + 0.75, FL + 2.75)]
S3W = [(3.0 + 5.2 * k, 5.2 + 5.2 * k, FL + 0.8, FL + 2.7) for k in range(8)]
S3D = doorway(S3, 43.6)
S4W = [(2.4, 4.6, FL + 0.8, FL + 2.7), (7.6, 9.8, FL + 0.8, FL + 2.7), (12.8, 15.0, FL + 0.8, FL + 2.7)]
for sd, top, hs, dr in ((S2, HS, S2W, S2D), (S3, H2, S3W, S3D), (S4, H3, S4W, None)):
    holes = hs + ([dr] if dr else [])
    holed(sd, ZB, top - 0.3, holes, 'wall')
    for k, h in enumerate(hs):
        window(sd, *h, 2, 2, glass='glass' if k % 3 == 1 else 'glass_dark')
    joints(sd, FL, top - 0.35, 5.2, level=[FL + 3.5], skip=holes)
glass_doors(S2, S2D[0], S2D[1], S2D[2], 2.4)
door(S3, S3D)
slab_canopy([(66.4, DEEP), (70.2, DEEP + 4.2), (74.6, DEEP)], ZC, 0.8)
post(70.15, DEEP + 3.7, ZC)
for u in (92.0, 104.0):                  # small canopies over the walk
    slab_canopy([(u, DEEP), (u, DEEP + 1.5), (u + 3.0, DEEP + 1.5), (u + 3.0, DEEP)], FL + 2.85, 0.25)

# ---- 4. the taller hall at the east end, with its slanted truck docks --------------------------------------------------------
SAW0, SAW1, N = 24.3, 54.7, 5
STEP = (SAW1 - SAW0) / N
saw = []
for k in range(N):                       # from the south up: each dock faces the drive, set back from the last
    v = SAW1 - k * STEP
    saw += [(LONG, v), (LONG + 3.05, v - STEP / 2)]
TALL = [(U3, DEEP), (LONG, DEEP), *saw, (LONG, SAW0), (LONG, 0), (U3, 0)]
TB = [(FL + 3.9, 'wall'), (HT - 0.3, 'wall')]
TS = B.side((U3, DEEP), (LONG, DEEP))
UPW = [(5.0 + 7.4 * k, 6.5 + 7.4 * k, FL + 5.4, FL + 6.7) for k in range(9)]
LOW = [(12.4 + 7.4 * k, 13.9 + 7.4 * k, FL + 1.3, FL + 2.6) for k in range(8)]
TE = B.side((LONG, DEEP), (LONG, SAW1))
EUP = [(1.4 + 3.3 * k, 2.9 + 3.3 * k, FL + 5.4, FL + 6.7) for k in range(6)]
ELO = [(3.0 + 4.4 * k, 4.5 + 4.4 * k, FL + 1.3, FL + 2.6) for k in range(3)]
for sd, hs in ((TS, UPW + LOW), (TE, EUP + ELO)):
    holed(sd, ZB, HT - 0.3, hs, 'wall')
    for k, h in enumerate(hs):
        window(sd, *h, 2, 1, glass='glass' if k % 4 == 1 else 'glass_dark')
    joints(sd, FL, HT - 0.35, 7.4, level=[FL + 4.2], skip=hs)
VB = B.side((U3 + 0.2, DEEP + 7.2), (U3 + 9.2, DEEP + 7.2))      # the entrance block in front of it
VD = (2.6, 6.4, foot_at(VB, 4.5), foot_at(VB, 4.5) + 2.6)
holed(VB, ZB, FL + 3.5, [VD], 'wall')
glass_doors(VB, VD[0], VD[1], VD[2], 2.6, pairs=2)
for a, b in (((U3 + 0.2, DEEP), (U3 + 0.2, DEEP + 7.2)), ((U3 + 9.2, DEEP + 7.2), (U3 + 9.2, DEEP))):
    sd = B.side(a, b)
    hs = [(2.2, 5.2, FL + 0.7, FL + 2.7)]
    holed(sd, ZB, FL + 3.5, hs, 'wall')
    window(sd, *hs[0], 2, 2)
rim([B.at(U3 + 0.2, DEEP), B.at(U3 + 0.2, DEEP + 7.2), B.at(U3 + 9.2, DEEP + 7.2), B.at(U3 + 9.2, DEEP)], FL + 3.8, FL + 3.5)
for k in range(N):                       # the docks
    v = SAW1 - k * STEP
    back = B.side((LONG, v), (LONG + 3.05, v - STEP / 2))
    dockf = B.side((LONG + 3.05, v - STEP / 2), (LONG, v - STEP))
    holed(back, ZB, HT - 0.3, (), 'wall')
    holed(dockf, ZB, HT - 0.3, (), 'wall')
for k in range(N):                       # each dock's own low house, its door facing the trucks
    v = SAW1 - k * STEP
    h0 = B.side((LONG, v), (LONG + 3.05, v - STEP / 2))
    q = h0.part(0.02, h0.L + 0.6, 4.3)
    hole = [(0.75, 3.75, FL + 0.7, FL + 3.6)]
    holed(q, ZB, FL + 4.5, hole, 'wall')
    roll_door(q, *hole[0])
    for a, b, z0, z1 in ((0.45, 0.75, FL + 0.7, FL + 3.95), (3.75, 4.05, FL + 0.7, FL + 3.95), (0.45, 4.05, FL + 3.6, FL + 3.95)):
        box(q, a, b, 0, 0.4, z0, z1, 'line', skip='K')
    for sd in (Side(h0.at(0.02, 0), h0.at(0.02, 4.3)), Side(h0.at(h0.L + 0.6, 4.3), h0.at(h0.L + 0.6, -0.4))):
        holed(sd, ZB, FL + 4.5, (), 'wall')
    r = [h0.at(0.02, 4.3), h0.at(h0.L + 0.6, 4.3), h0.at(h0.L + 0.6, 0), h0.at(0.02, 0)]
    rim(r, FL + 4.8, FL + 4.5)
TE2 = B.side((LONG, SAW0), (LONG, 0))
holed(TE2, FL + 4.0, HT - 0.3, (), 'wall', lifts=False)
holed(B.side((LONG, SAW0), (LONG, 21.5)), ZB, FL + 4.0, (), 'wall')
TN = B.side((LONG, 0), (U3, 0))
ND = [doorway(TN, s) for s in (14.0, 52.0)]
holed(TN, ZB, HT - 0.3, ND, 'wall')
for h in ND:
    door(TN, h)
    lamp(TN, (h[0] + h[1]) / 2, FL + 2.9)
joints(TN, FL, HT - 0.35, 7.4, level=[FL + 4.2], skip=ND)
TWW = B.side((U3, 0), (U3, DEEP))        # its west wall, over the lower roofs
TWIN = [(54.0 + 5.6 * k, 56.6 + 5.6 * k, FL + 6.6, FL + 7.3) for k in range(3)]
holed(TWW, H3 - 0.6, HT - 0.3, TWIN, 'wall', lifts=False)
for h in TWIN:
    window(TWW, *h, 2, 1, glass='glass_dark')
AN = [(LONG, 0.5), (LONG + 9.4, 0.5), (LONG + 12.0, 11.0), (LONG + 10.8, 14.0), (LONG + 5.3, 17.8), (LONG, 22.0)]    # the low block in the corner
AW = [B.side(b, a) for a, b in zip(AN, AN[1:])]
AD = [None, (3.2, 6.8, FL + 0.2, FL + 3.4), None, None, None]
for i, sd in enumerate(AW):
    holed(sd, ZB, FL + 4.9, [AD[i]] if AD[i] else (), 'wall')
    if AD[i]:
        roll_door(sd, *AD[i])
rim([B.at(*p) for p in AN[::-1]], FL + 5.2, FL + 4.8)

# ---- 5. the north side: its back doors under long canopies, the white block and the staff entrance ----------------------------
N1, N2, N3 = B.side((U1, 0), (0, 0)), B.side((U2, 0), (U1, 0)), B.side((U3, 0), (U2, 0))
D1 = [(U1 - u - 3.2, U1 - u, FL + 0.5, FL + 3.5) for u in (9.0, 15.0, 21.0, 27.0)] + [doorway(N1, U1 - 35.0), doorway(N1, U1 - 46.0)] + \
     [(U1 - u - 3.0, U1 - u, FL + 0.1, FL + 3.1) for u in (57.0, 63.5)]
holed(N1, ZB, HN - 0.3, D1, 'wall')
for h in D1[:4] + D1[6:]:
    roll_door(N1, *h)
for h in D1[4:6]:
    door(N1, h)
joints(N1, FL, HN - 0.35, 6.3, skip=D1)
D2 = [doorway(N2, 33.0)]
holed(N2, ZB, H2 - 0.3, D2, 'wall')
door(N2, D2[0])
joints(N2, FL, H2 - 0.35, 6.3, skip=D2, s0=26.5)
holed(N3, ZB, H3 - 0.3, (), 'wall')
for u0, u1, o in ((6.5, 38.3, 2.2), (55.2, 70.5, 2.0), (77.8, 94.6, 1.6)):
    slab_canopy([(u1, 0), (u1, -o), (u0, -o), (u0, 0)], FL + 3.75, 0.3)
    for u in (u0 + 0.3, u1 - 0.3):
        post(u, -o + 0.25, FL + 3.75, 0.1)
X0, X1, XV = 95.4, 121.7, -13.2          # the white block
XW = [B.side((X1, 0), (X1, XV)), B.side((X1, XV), (X0, XV)), B.side((X0, XV), (X0, 0))]
XH = [[(3.0, 4.6, FL + 1.6, FL + 2.6), (8.4, 10.0, FL + 1.6, FL + 2.6)], [(15.0, 18.4, FL, FL + 3.4), doorway(XW[1], 8.0)], []]
for sd, hs in zip(XW, XH):
    holed(sd, ZB, FL + 5.0, hs, 'wall')
for h in XH[0]:
    window(XW[0], *h, 2, 1, glass='glass_dark')
roll_door(XW[1], *XH[1][0])
door(XW[1], XH[1][1])
rim([B.at(X0, 0), B.at(X1, 0), B.at(X1, XV), B.at(X0, XV)], FL + 5.3, FL + 4.9)
LK = [(135.0, 0), (143.2, 0), (143.2, -6.0), (141.6, -9.6), (137.0, -10.2), (135.0, -7.6)]                  # the staff entrance
LS = [B.side(LK[i], LK[i + 1]) for i in range(1, 5)] + [B.side(LK[5], LK[0])]
for i, sd in enumerate(LS):
    hs = [(sd.L / 2 - 1.0, sd.L / 2 + 1.0, foot_at(sd, sd.L / 2), foot_at(sd, sd.L / 2) + 2.4)] if i in (1, 2) else ()
    holed(sd, ZB, FL + 3.5, hs, 'wall')
    for h in hs:
        glass_doors(sd, h[0], h[1], h[2], 2.4)
rim([B.at(*p) for p in LK], FL + 3.8, FL + 3.4)
g = m(1215.4, -2209.0)                   # the tall white tank
tube(g, 1.75, ground(g.x, g.y) - 0.5, FL + 10.2, 'tank', n=14, top=False)
tube(g, 1.75, FL + 10.2, FL + 10.8, 'tank', n=14, r1=0.2)
for z in (FL + 3.4, FL + 6.8):
    tube(g, 1.79, z, z + 0.12, 'joint', n=14, top=False)
for x, z, w, d, h, c in ((1210.4, -2219.0, 4.6, 2.4, 2.6, 'gen'), (1215.2, -2216.2, 6.2, 2.6, 2.8, 'gen'), (1206.0, -2211.6, 5.0, 2.4, 2.4, 'kit'), (1213.6, -2221.6, 2.4, 2.0, 1.8, 'line'), (1218.0, -2219.6, 2.2, 2.0, 1.9, 'line')):
    p = m(x, z)
    turn = B.s if c == 'gen' else B.t
    sd = Side(p - turn * w / 2, p + turn * w / 2)
    zz = ground(p.x, p.y)
    box(sd, -0.3, w + 0.3, -d / 2 - 0.3, d / 2 + 0.3, zz - 0.5, zz + 0.3, 'concrete', skip='B')
    box(sd, 0, w, -d / 2, d / 2, zz + 0.3, zz + 0.3 + h, c, skip='B')
    face(sd, w * 0.15, w * 0.85, zz + 0.8, zz + h - 0.2, 'line', d / 2 + 0.02)
for x, z, w, d, h, c in ((1150.2, -2251.6, 6.0, 2.6, 2.7, 'canopy'), (1164.5, -2241.8, 6.4, 2.3, 1.7, 'line'), (1169.3, -2238.9, 7.0, 2.3, 1.7, 'kit')):     # the trailer and bins by the back doors
    p = m(x, z)
    sd = Side(p - B.s * w / 2, p + B.s * w / 2)
    zz = ground(p.x, p.y)
    box(sd, 0, w, -d / 2, d / 2, zz + (0.9 if c == 'canopy' else 0.05), zz + 0.9 * (c == 'canopy') + h, c)
    if c == 'canopy':
        box(sd, 0.5, w - 0.5, -d / 2 + 0.3, d / 2 - 0.3, zz - 0.2, zz + 0.9, 'line', skip='TB')

# ---- 6. the roofs, their steps and what stands on them ------------------------------------------------------------------
rim([B.at(0, 0), B.at(0, VS), B.at(U1, VS), B.at(U1, 0)], HN, HN - 0.45)
rim([B.at(0, VS), B.at(*E0), B.at(*E3), B.at(U1, DEEP), B.at(U1, VS)], HS, HS - 0.35)
rim([B.at(U1, 0), B.at(U1, DEEP), B.at(U2, DEEP), B.at(U2, 0)], H2, H2 - 0.4)
rim([B.at(U2, 0), B.at(U2, DEEP), B.at(U3, DEEP), B.at(U3, 0)], H3, H3 - 0.35)
rim([B.at(*E0), B.at(*E1), B.at(*E2), B.at(*E3)], HF, HF - 0.45)
rim([B.at(BX0, DEEP - 0.5), B.at(BX0, BV), B.at(BX1, BV), B.at(BX1, DEEP - 0.5)], HB, HB - 0.5)
rim([B.at(*p) for p in TALL], HT, HT - 0.45)
holed(B.side(E3, E0), HS - 0.5, HF - 0.3, (), 'wall', lifts=False)
holed(B.side((0, VS), (U1, VS)), HS - 0.5, HN - 0.3, (), 'wall', lifts=False)
holed(B.side((U1, 0), (U1, DEEP)), HS - 0.5, H2 - 0.3, (), 'wall', lifts=False)
holed(B.side((U2, DEEP), (U2, 0)), H3 - 0.5, H2 - 0.3, (), 'wall', lifts=False)
LOWR, HIGH = (1.0, 2.2), (1.65, 3.7)     # how far the aerial photo leans each roof


def spot(px, py, lean):
    """A roof spot read off the aerial view, in the building's frame."""
    return B.back(m(1100 + px / 6.4 + lean[0], -2272 + py / 6.4 + lean[1]))


def roof_at(u, v):
    if u > U3: return HT - 0.45
    if u > U2: return H3 - 0.35
    if u > U1: return H2 - 0.4
    return HN - 0.45 if v < VS else HS - 0.35


BIG = [(187, 302), (270, 336), (284, 367), (398, 441), (432, 446), (495, 505), (590, 547), (598, 576), (680, 605), (688, 635), (762, 685)]
MID = [(230, 219), (375, 316), (465, 377), (553, 434), (87, 441), (182, 506), (381, 633), (572, 730), (508, 725), (760, 660), (783, 822), (850, 716)]
SMALL = [(123, 461), (280, 577), (344, 619), (428, 669), (899, 663), (555, 498)]
DUCT = [(600, 785, 6.0), (555, 810, 7.0), (655, 820, 4.5), (725, 835, 4.6), (747, 850, 4.6), (675, 905, 4.4), (700, 918, 4.4)]
VENT = [(630, 517), (662, 466), (697, 493), (680, 548), (738, 588), (775, 610), (615, 648), (580, 691), (532, 660), (710, 708), (445, 785), (280, 425), (240, 297), (348, 470), (437, 530), (405, 288), (362, 244), (317, 520), (590, 672)]
for spots, w, d, h in ((BIG, 3.6, 2.9, 1.7), (MID, 2.8, 2.2, 1.3), (SMALL, 1.7, 1.5, 0.9)):
    for px, py in spots:
        u, v = spot(px, py, LOWR)
        plant(B, u, v, w, d, roof_at(u, v), h)
for px, py, L in DUCT:
    u, v = spot(px, py, LOWR)
    plant(B, u, v, *((L, 1.7) if px < 700 and py < 830 else (1.8, L)), roof_at(u, v), 1.5)
for px, py in VENT:
    u, v = spot(px, py, LOWR)
    vent(B.at(u, v), roof_at(u, v))
for px, py in ((881, 720), (838, 786), (795, 848)):
    skylight(B, *spot(px, py, LOWR), H3 - 0.35)
for px, py in ((984, 793), (918, 888), (1140, 770), (1130, 889), (1065, 987), (1169, 1018), (1152, 1041), (1099, 1113), (1210, 951)):
    plant(B, *spot(px, py, HIGH), 2.7, 2.4, HT - 0.45, 1.5)
for px, py in ((1009, 699), (954, 780), (1105, 765), (1051, 845), (883, 885), (981, 949), (1161, 918), (1214, 836), (1300, 893), (1090, 1021)):
    skylight(B, *spot(px, py, HIGH), HT - 0.45)
u, v = spot(975, 1030, HIGH)
plant(B, u, v, 11.0, 2.7, HT - 0.45, 2.3)
u, v = spot(763, 915, LOWR)              # the big air handler beside the taller hall
plant(B, u, v, 3.4, 8.5, H3 - 0.35, 2.3)
for x, z in ((1130.9, -2161.4), (1137.4, -2157.6)):       # two on the tall block
    plant(B, *B.back(m(x, z)), 3.6, 2.9, HB - 0.5, 1.7)
u, v = spot(238, 462, LOWR)              # the little white house on the west roof
hs = B.side((u - 1.7, v + 1.7), (u + 1.7, v + 1.7))
box(hs, 0, 3.4, -3.4, 0, HN - 0.5, HN + 2.0, 'louvre', skip='TB')
box(hs, -0.15, 3.55, -3.55, 0.15, HN + 2.0, HN + 2.15, 'cap2')
for a, b in (((U1 * 0.2, 13), (U1 * 0.97, 13)), ((3, 46), (U1 - 2, 46)), ((U1 + 2, 44), (U2 - 2, 44)), ((U3 + 3, 32), (LONG - 5, 32))):     # the pipes and seams across the roofs
    sd = B.side(a, b)
    z = roof_at(a[0], a[1])
    n = math.ceil(sd.L / 14)
    for i in range(n):
        s0, s1 = sd.L * i / n, sd.L * (i + 1) / n
        quad((*sd.at(s0, 0.09), z + 0.05), (*sd.at(s1, 0.09), z + 0.05), (*sd.at(s1, -0.09), z + 0.05), (*sd.at(s0, -0.09), z + 0.05), 'seam')

# ---- 7. outside: the dock walls, the crossing, the hydrant and the clipped bushes in their beds ------------------------------------
for a, b in (((1304.0, -2108.4), (1326.3, -2111.9)), ((1297.9, -2098.0), (1319.7, -2101.4)), ((1294.8, -2087.4), (1312.1, -2090.8))):
    sd = Side(m(*a), m(*b))
    for i in range(3):
        s0, s1 = sd.L * i / 3, sd.L * (i + 1) / 3
        z = ground(*sd.at((s0 + s1) / 2))
        box(sd, s0, s1, -0.16, 0.16, z - 1.0, z + 1.5 - 0.4 * i, 'concrete', skip='B')
CROSS = [(1075.4, -2195.9), (1081.6, -2191.7)]
sd = Side(m(*CROSS[0]), m(*CROSS[1]))
for k in range(5):
    s = sd.L * (k + 0.5) / 5
    c = [sd.at(s + a, o) for a, o in ((-0.3, 1.1), (0.3, 1.1), (0.3, -1.1), (-0.3, -1.1))]
    poly([(p.x, p.y, ground(p.x, p.y) + 0.31) for p in c], 'paint')
h = m(1089.4, -2180.4)                   # the yellow hydrant
z = ground(h.x, h.y)
tube(h, 0.16, z - 0.2, z + 0.62, 'red', n=6)
tube(h, 0.2, z + 0.62, z + 0.85, 'red', n=6, r1=0.05)
sg = Side(m(1086.6, -2187.3) - B.s * 0.35, m(1086.6, -2187.3) + B.s * 0.35)      # the crossing's yellow sign
z = ground(*sg.at(0.35))
box(sg, 0.32, 0.38, -0.03, 0.03, z - 0.3, z + 2.3, 'line', skip='B')
for f in (sg, sg.flip()):
    q = [(0, z + 2.8), (-0.45, z + 2.35), (0, z + 1.9), (0.45, z + 2.35)]
    poly([(*f.at(0.35 + a, 0.05), b) for a, b in q[1:] + q[:1]], 'yellow')
for i, (x, zz, r, h, c) in enumerate(((1089.0, -2191.4, 0.85, 1.2, 'bush'), (1086.6, -2191.0, 0.75, 1.0, 'bush'), (1084.0, -2187.3, 0.85, 1.2, 'bush'), (1087.4, -2184.6, 0.8, 1.1, 'bush'), (1091.2, -2181.3, 0.75, 1.0, 'bush'), (1097.6, -2179.0, 0.7, 0.95, 'bush2'),
                                      (1106.0, -2178.3, 0.7, 0.85, 'bush2'), (1110.2, -2175.2, 0.7, 0.85, 'bush'), (1113.9, -2172.9, 0.7, 0.85, 'bush2'), (1117.8, -2170.7, 0.7, 0.85, 'bush'), (1121.6, -2168.2, 0.7, 0.85, 'bush2'))):
    p = m(x, zz)
    bush(p, r, ground(p.x, p.y) - 0.05, h, c, seed=i)
for i, s in enumerate((33.0, 38.2, 43.6, 49.6, 54.2, 57.8)):         # the row under the west windows
    p = W.at(s, 1.1)
    bush(p, 0.6, ground(p.x, p.y) - 0.05, 0.9 + 0.25 * (i % 2), 'bush2' if i % 2 else 'bush', seed=i + 20)

finish('sel_manufacturing_facility', MATS, __file__, high=7.0, floor=0.3)
