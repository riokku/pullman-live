# Builds the Residence Inn by Marriott on Northeast North Fairway Road for Pullman Live (decision 0232): its
# true shape from its outline and the lidar ground, matched to the hotel's own photos and the aerial view.
#
# From the photos (the road side, the entrance, the doors, the pool room, the fire pit and the sports court):
#   - four storeys of lap siding in bays, cream with two rooms to a floor and dark grey set back between them,
#     a dark red ground storey under a white line, and grey-green corners;
#   - the tower in the middle, cream and dark red, with the name, a big window and a roof that rises to the front;
#   - in front of it the low rooms: brick to the sills, grey boards, metal-roofed lean-tos with taller roofs behind;
#   - the pool room with its five tall white windows;
#   - the drive-through canopy on brick piers with lanterns, a second roof raised over its middle;
#   - the north wing's end, its stair windows half a storey down, the door under a small roof, the name on its corner;
#   - the green and dark red sports court with two hoops, its row of evergreens, and the patio's fire pit.
# From the aerial view: every roof, the flat roofs between, the patio's shade and the island.
# Estimates: the back (north-west) and the north-east side, whose bays repeat the front's, and the south-west end, which
# repeats the north wing's; heights, from its four storeys.
#
# usage: blender -b --python-exit-code 1 -P residence_inn.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Residence Inn" --grid 4 --margin 30
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/residence_inn.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hotel_kit import *

MATS = {
    'cream': ('siding', rgb(252, 228, 206)),
    'dark': ('siding', rgb(98, 104, 118)),
    'grey': ('siding', rgb(152, 162, 168)),
    'red_wall': ('siding', rgb(146, 40, 56)),
    'slate': ('siding', rgb(116, 128, 118)),       # the low rooms' boards
    'brick': ('brick', rgb(176, 88, 66)),
    'cap': ('trim', rgb(206, 178, 146)),
    'white': ('trim', rgb(240, 238, 230)),
    'soffit': ('trim', rgb(214, 202, 180)),
    'post': ('trim', rgb(150, 160, 148)),
    'shingle': ('slate', rgb(102, 104, 110)),
    'ridge': ('trim', rgb(86, 87, 92)),
    'metal': ('trim', rgb(112, 118, 118)),
    'seam': ('trim', rgb(146, 152, 152)),
    'flat': ('flat_roof', rgb(232, 230, 222)),
    'flat_grey': ('flat_roof', rgb(188, 190, 190)),
    'panel': ('trim', rgb(142, 156, 162)),
    'glass': ('glass', rgb(86, 116, 130)),
    'glass_dark': ('glass', rgb(50, 68, 80)),
    'frame': ('trim', rgb(236, 234, 226)),
    'kit': ('iron', rgb(184, 188, 188)),
    'black': ('iron', rgb(48, 50, 54)),
    'hoop': ('trim', rgb(214, 84, 40)),
    'line': ('iron', rgb(84, 88, 94)),
    'pole': ('iron', rgb(190, 194, 196)),
    'concrete': ('trim', rgb(196, 190, 178)),
    'court': ('trim', rgb(134, 48, 62)),
    'court_edge': ('trim', rgb(48, 130, 106)),
    'word': ('lamp', rgb(250, 248, 240)),
    'word_dark': ('trim', rgb(52, 48, 50)),
    'word_red': ('trim', rgb(168, 36, 48)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glow': ('lamp', rgb(255, 150, 60)),
    'red': ('trim', rgb(178, 44, 50)),
    'navy': ('trim', rgb(40, 54, 98)),
    'leaf': ('trim', rgb(84, 122, 62)),
    'leaf_red': ('trim', rgb(146, 54, 48)),
}
H = Plan((1979.98, -873.66), (1933.5, -848.7), (1977.1, -930.5))      # u up the back wall, v towards the road
F = 0.45                                 # the ground floor
ST = 3.0
EAVE = F + 4 * ST
BV, WU, WV, UL = 17.9, 71.5, 51.8, 93.0  # the long wing's depth; the north wing's near side, length and far side
SILL = [F + ST * k + 0.85 for k in range(4)]
FOOT[0] = 0.2
CR = lambda w, *f: (w, 'cream', 'red_wall', 0.0, f)
DK = lambda w, *f: (w, 'dark', None, 0.6, [0.25, 0.75] if len(f) > 1 else f)
GR = lambda w, *f: (w, 'grey', 'red_wall', 0.0, f)
RD = lambda w, low='red_wall', *f: (w, 'red_wall', low, 0.0, f)
TWO = (0.27, 0.73)
kw = dict(base=F + ST, line='white', trim='white')

# ---- 1. the two wings ---------------------------------------------------------------------------------------------
front = H.side(0, BV, 49, BV)
bays(front, [GR(4.4), CR(4.6, .5), DK(2.3, .5), CR(8.1, *TWO), DK(4.7, *TWO), CR(8.1, *TWO), DK(4.7, *TWO), CR(8.0, *TWO), DK(4.1, *TWO)],
     EAVE, SILL, skip=lambda s, r: r == 0 and s > 14, **kw)
inner = H.side(61, BV, WU, BV)
bays(inner, [DK(1.7, .5), CR(6.1, *TWO), DK(2.7, .5)], EAVE, SILL, skip=lambda s, r: r == 0 and s < 3, **kw)
side_w = H.side(WU, BV, WU, WV)
bays(side_w, [CR(9.5, *TWO), DK(3.5, .5), CR(8.5, *TWO), DK(3.0, .5), CR(4.6, .5), GR(4.8)], EAVE, SILL, **kw)
end = H.side(WU, WV, UL, WV)
DOOR = 12.6
bays(end, [(3.9, 'grey', 'red_wall', 0, ()), RD(6.1, 'brick', .5), GR(5), RD(4.3, 'red_wall', .5), GR(2.2)], EAVE, SILL, skip=lambda s, r: r == 0 and s > 9, **kw)
bays(H.side(UL, WV, UL, 0), [GR(4.5), CR(4.6, .5), DK(2.4, .5), CR(8.1, *TWO), DK(4.7, *TWO), CR(8.1, *TWO), DK(4.7, *TWO), CR(8.1, *TWO), DK(2.4, .5), GR(4.2)],
     EAVE, SILL, raised=False, **kw)
bays(H.side(UL, 0, 0, 0), [GR(4.2), *[CR(8.1, *TWO), DK(4.7, *TWO)] * 6, CR(8.1, *TWO), GR(3.9)], EAVE, SILL, raised=False, **kw)
south = H.side(0, 0, 0, BV)
bays(south, [GR(2.4), RD(4.6, 'red_wall', .5), GR(4.3), RD(4.4, 'red_wall', .5), GR(2.2)], EAVE, SILL, **kw)
for sd, s in ((end, 12.5), (south, 9.15)):          # the stairs' windows, half a storey below the rooms'
    for r in (2, 3):
        room(sd, s, SILL[r] - 1.4)

# the doors at the two ends, each under its little roof
for sd, s, w in ((end, DOOR, 3.4), (south, 9.2, 2.6)):
    g = ground(*sd.at(s, 1))
    box(sd, s - w / 2, s + w / 2, 0, 1.5, g - 1, F + 2.6, 'white', skip='BKT')
    q = sd.part(s - w / 2, s + w / 2, 1.5)
    face(q, 0.12, w - 0.12, F + 0.1, F + 2.4, 'glass', 0.02)
    for k in range(4 if w > 3 else 3):
        x = 0.12 + (w - 0.24) * k / (3 if w > 3 else 2)
        face(q, x - 0.05, x + 0.05, F + 0.05, F + 2.45, 'frame', 0.04)
    for z in (F + 0.1, F + 1.0, F + 2.0):
        face(q, 0.12, w - 0.12, z, z + 0.08, 'frame', 0.045)
    r = [tuple(sd.at(a, o)) for a, o in ((s - w / 2 - 0.7, 0), (s - w / 2 - 0.7, 2.1), (s + w / 2 + 0.7, 2.1), (s + w / 2 + 0.7, 0))]
    slab(r, lambda x, y, sd=sd: F + 3.35 - 0.33 * (Vector((x, y)) - sd.a).dot(sd.n), 'metal', t=0.16)

# ---- 2. their roof ------------------------------------------------------------------------------------------------
PITCH = 0.32
z_ = lambda h: EAVE + 0.12 + PITCH * h
R = lambda u, v, h: (*H(u, v), z_(h))
E0, V0, VB, U0, UE, VE = -1.0, -1.0, BV + 1.1, WU - 1.0, UL + 1.0, WV + 1.0
hb, hw = (VB - V0) / 2, (UE - U0) / 2
vb, uw = (VB + V0) / 2, (UE + U0) / 2
A, B, C, D = R(E0 + hb, vb, hb), R(U0 + hb, vb, hb), R(uw, V0 + hw, hw), R(uw, VE - hw, hw)
up([R(UE, V0, 0), C, B, A, R(E0, V0, 0)], 'shingle')
up([R(E0, V0, 0), A, R(E0, VB, 0)], 'shingle')
up([R(E0, VB, 0), A, B, R(U0, VB, 0)], 'shingle')
up([R(U0, VB, 0), B, C, D, R(U0, VE, 0)], 'shingle')
up([R(U0, VE, 0), D, R(UE, VE, 0)], 'shingle')
up([R(UE, VE, 0), D, C, R(UE, V0, 0)], 'shingle')
for p, q in ((A, B), (B, C), (C, D), (A, R(E0, V0, 0)), (A, R(E0, VB, 0)), (C, R(UE, V0, 0)), (D, R(U0, VE, 0)), (D, R(UE, VE, 0))):
    p, q = Vector(p), Vector(q)          # the capping shingles along the ridges and hips
    n = Vector((q.y - p.y, p.x - q.x, 0)).normalized() * 0.2
    for sg in (1, -1):
        up([p + UP * 0.07, q + UP * 0.07, q + n * sg - UP * 0.02, p + n * sg - UP * 0.02], 'ridge')
sweep([tuple(H(*q)) for q in ((E0, VB), (U0, VB), (U0, VE), (UE, VE), (UE, V0), (E0, V0))],
      [(-1.7, EAVE - 0.2), (0, EAVE - 0.2), (0.0, EAVE + 0.13)], ['soffit', 'white'], closed=True)
for u, v in ((66.5, 4.6), (76, 6.0), (30, 4), (12, 13.5), (88, 30)):
    h = min(v - V0, VB - v if u < 70 else 99, UE - u, u - E0)
    tube(H(u, v), 0.22, z_(h) - 0.3, z_(h) + 0.7, 'kit', n=6)

# ---- 3. the tower in the middle -------------------------------------------------------------------------------------
TV = 19.6
T0, T1, TM = 49.0, 61.0, 54.0
tower = lambda x, y: 15.05 + 0.075 * (H.uv((x, y))[1] + 1.1)
tf = H.side(T0, TV, T1, TV)
wall_to(tf, 3.0, tower, 'cream', 0, TM - T0)
wall_to(tf, 3.0, tower, 'red_wall', TM - T0, tf.L)
wall_to(H.side(T0, 0, T0, TV), 3.0, tower, 'cream')
wall_to(H.side(T1, TV, T1, 0), 3.0, tower, 'red_wall', 0, TV - BV)
wall_to(H.side(T1, TV, T1, 0), 9.0, tower, 'cream', TV - BV)
back = H.side(T1, -1.05, T0, -1.05)
wall_to(back, EAVE - 0.5, tower, 'cream')
for u, s in ((T0, 1), (T1, -1)):
    sd = H.side(u, -1.05, u, 0) if s > 0 else H.side(u, 0, u, -1.05)
    wall_to(sd, EAVE - 0.5, tower, 'cream')
slab(H.ring(T0 - 0.7, T1 + 0.9, -1.8, TV + 1.3), tower, 'flat_grey', t=0.42, cells=3)
face(tf, TM - T0 - 0.08, TM - T0 + 0.08, 3.9, 16.4, 'white', 0.04)
for r in (1, 2, 3):
    room(tf, 2.4, SILL[r])
# the big window over the lobby, half of it panelled over
W0, W1, Z0, Z1 = TM - T0 + 0.7, TM - T0 + 5.9, SILL[2] - 1.3, SILL[2] + 2.5
face(tf, W0 - 0.14, W1 + 0.14, Z0 - 0.14, Z1 + 0.14, 'white', 0.03)
face(tf, W0, W0 + 2.0, Z0, Z1, 'glass', 0.06)
face(tf, W0 + 2.08, W1, Z0, Z1, 'panel', 0.06)
for z in (Z0 + 1.25, Z0 + 2.5):
    face(tf, W0, W0 + 2.0, z - 0.05, z + 0.05, 'white', 0.08)
face(tf, W0 + 0.96, W0 + 1.04, Z0, Z1, 'white', 0.08)
mid = TM - T0 + 3.45
text(tf, mid, 0.1, 14.65, 'Residence', 1.0, 'word', width=5.7)
text(tf, mid, 0.1, 13.6, 'Inn', 0.62, 'word')
text(tf, mid, 0.1, 12.6, 'Marriott', 0.66, 'word', width=2.9)
# and on the north wing's corner, in dark letters
sg = side_w.L - 2.4
text(side_w, sg, 0.08, 11.6, 'Residence', 0.62, 'word_dark', width=3.9)
text(side_w, sg, 0.08, 10.85, 'Inn', 0.42, 'word_dark')
text(side_w, sg, 0.08, 10.1, 'Marriott', 0.5, 'word_red', width=2.5)

# ---- 4. the flat roofs along its foot -----------------------------------------------------------------------------------
LOW = 3.85
for u0, u1, v1 in ((20, 32.6, 22.6), (32.6, 40.7, 20.4), (40.7, 64.2, 23.4)):
    up([(*p, LOW - 0.25) for p in H.ring(u0, u1, BV - 0.7, v1)], 'flat')
patio = H.side(32.6, 20.4, 40.7, 20.4)
box(patio, 0, patio.L, -0.25, 0.12, LOW - 0.5, LOW, 'white', skip='LR')
holed(patio, ZB, LOW - 0.5, [(1.0, 3.6, F, F + 2.4), (4.6, 7.2, F, F + 2.4)], 'slate', lifts=False)
for s in (1.0, 4.6):
    glass_doors(patio, s, s + 2.6, F, 2.4, wall_mat='slate')
for sd in (H.side(20, BV, 20, 22.6), H.side(64.2, 23.4, 64.2, BV)):
    holed(sd, ZB, LOW - 0.45, (), 'slate', lifts=False)
    box(sd, 0, sd.L, -0.25, 0.12, LOW - 0.5, LOW, 'white', skip='LR')
for u, v in ((44, 19.3), (47, 20.5), (57, 20.6), (60.5, 20.4), (24, 20.2), (28.5, 20.6)):
    unit(H.side(u - 1, v, u + 1, v), 1, 0, 1.7, 1.3, LOW - 0.25, 0.9)


def shed(u0, u1, v0, v1, top, pitch=0.13, wall='slate', over=0.9, t=0.42):
    """A room whose roof rises towards the road, with deep eaves. Gives back the roof's underside."""
    zf = lambda x, y: top - pitch * (v1 - H.uv((x, y))[1])
    slab(H.ring(u0 - over, u1 + over, v0, v1 + over + 0.3), zf, 'metal', t=t, cells=3)
    return zf


def brick_wall(sd, z1, wins, w=1.2, z=(1.0, 2.25), base=1.6):
    """Brick to partway up its white windows, boards above."""
    hs = [(s - w / 2, s + w / 2, F + z[0], F + z[1]) for s in wins]
    holed(sd, ZB, F + base, hs, 'brick', lifts=False)
    holed(sd, F + base, z1, hs, 'slate', lifts=False)
    face(sd, 0, sd.L, F + base - 0.09, F + base + 0.02, 'cap', 0.05)
    for h in hs:
        glazing(sd, *h, 2, [0.68], frame='white', wall_mat='white', bar=0.06)
        for a, b, c, d in ((h[0] - 0.12, h[1] + 0.12, h[3], h[3] + 0.14), (h[0] - 0.12, h[0], h[2], h[3]), (h[1], h[1] + 0.12, h[2], h[3])):
            face(sd, a, b, c, d, 'white', 0.06)


def lean_to(u0, u1, v0, v1, wins, high, ends='LR', **k):
    """The low brick-fronted room before a taller one, under a metal roof with standing seams."""
    zf = lambda x, y: high - 0.26 * (H.uv((x, y))[1] - v0)
    r = H.ring(u0 - 0.35, u1 + 0.35, v0, v1 + 0.75)
    slab(r, zf, 'metal', t=0.14, inner=(3,))
    top = high - 0.26 * (v1 - v0)
    brick_wall(H.side(u0, v1, u1, v1), top, wins, **k)
    for key, sd in (('L', H.side(u0, v0, u0, v1)), ('R', H.side(u1, v1, u1, v0))):
        if key in ends:
            holed(sd, ZB, F + 1.6, (), 'brick', lifts=False)
            wall_to(sd, F + 1.6, zf, 'slate')
    n = round((u1 - u0) / 0.7)
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        a, b = H(u, v0), H(u, v1 + 0.74)
        s = Side(a, b)
        p, q = (*s.at(0, 0.03), zf(*a) + 0.2), (*s.at(s.L, 0.03), zf(*b) + 0.2)
        p2, q2 = (*s.at(0, -0.03), zf(*a) + 0.2), (*s.at(s.L, -0.03), zf(*b) + 0.2)
        up([p, q, q2, p2], 'seam')


# ---- 5. the pool room ------------------------------------------------------------------------------------------------------
PU0, PU1, PV0, PV1 = 15.4, 32.5, 22.4, 35.9
zf = shed(PU0, PU1, PV0 - 0.6, PV1, 5.15)
pf = H.side(PU0, PV1, PU1, PV1)
P5 = [(0.35 + 3.36 * k + 0.2, 0.35 + 3.36 * k + 2.85, F + 0.25, F + 3.6) for k in range(5)]
holed(pf, ZB, 5.1, P5, 'slate', lifts=False)
for w in P5:
    glazing(pf, *w, 3, [0.27, 0.62], frame='white', wall_mat='white', depth=0.16, bar=0.09)
face(pf, 0, pf.L, 4.62, 4.86, 'white', 0.05)
pe = H.side(PU1, PV1, PU1, 20.4)
hs = [(2.0, 4.6, F + 0.25, F + 2.9), (6.4, 9.0, F + 0.25, F + 2.9)]
holed(pe, ZB, 3.3, hs, 'slate', lifts=False)
wall_to(pe, 3.3, lambda x, y: max(zf(x, y), 3.3), 'slate')
for w in hs:
    glazing(pe, *w, 3, [0.4], frame='white', wall_mat='white', bar=0.08)
pw = H.side(PU0, 20.0, PU0, PV1)
holed(pw, ZB, 3.0, [(4.0, 5.1, F, F + 2.2)], 'slate', lifts=False)
solid_door(pw, 4.0, 5.1, F, 2.2, mat='white', wall_mat='slate')
wall_to(pw, 3.0, lambda x, y: max(zf(x, y), 3.0), 'slate')
bk = H.side(PU0 + 4.6, 20.0, PU0, 20.0)
holed(bk, ZB, 3.2, (), 'slate', lifts=False)
up([(*p, 3.2) for p in H.ring(PU0, PU0 + 4.7, 20.0, PV0)], 'flat')

# ---- 6. the lobby, the meeting rooms and the doors between ---------------------------------------------------------------------
LU0, LU1, MU0, MU1 = 40.7, 52.2, 55.2, 64.6
zl = shed(LU0, LU1, 20.6, 32.5, 7.0)
lf = H.side(LU0, 32.5, LU1, 32.5)
CL = [(0.5 + 2.45 * k, 2.55 + 2.45 * k, F + 3.95, F + 5.45) for k in range(3)]
holed(lf, 2.5, 6.95, CL, 'slate', lifts=False)
for w in CL:
    glazing(lf, *w, 2, [0.72], frame='white', wall_mat='white', bar=0.08)
wall_to(H.side(LU0, 20.4, LU0, 32.5), ZB, zl, 'slate')
wall_to(H.side(LU1, 32.5, LU1, 20.6), 3.0, zl, 'slate')
wall_to(H.side(LU1, 20.7, LU0, 20.7), 3.2, zl, 'slate')
lean_to(LU0, 47.5, 32.5, 35.2, [0.95, 2.6, 4.25, 5.9], 3.95, ends='L')
zm = shed(MU0, MU1 - 2.2, 23.2, 33.0, 6.2)
mf = H.side(MU0, 33.0, MU1 - 2.2, 33.0)
wall_to(mf, 2.5, zm, 'slate')
wall_to(H.side(MU0, 23.4, MU0, 33.0), 3.0, zm, 'slate')
wall_to(H.side(MU1 - 2.2, 33.0, MU1 - 2.2, 23.4), 2.8, zm, 'slate')
wall_to(H.side(MU1 - 2.2, 23.4, MU0, 23.4), 3.2, zm, 'slate')
lean_to(MU0, MU1, 33.0, 37.0, [2.3, 4.9, 7.5], 4.05, w=1.7)
ne = H.side(MU1, 33.0, MU1, 23.4)       # the low room behind it, on the north side
holed(ne, ZB, 3.1, [(3.0, 4.1, F, F + 2.2)], 'slate', lifts=False)
solid_door(ne, 3.0, 4.1, F, 2.2, mat='white', wall_mat='slate')
low = lambda x, y: 4.0 - 0.36 * (H.uv((x, y))[0] - (MU1 - 2.2))
slab(H.ring(MU1 - 2.2, MU1 + 0.4, 23.0, 33.0), low, 'metal', t=0.14)
wall_to(H.side(MU1, 23.4, MU1 - 2.4, 23.4), LOW - 0.6, low, 'slate')

DV = 34.6                                # the wall with the doors
dw = H.side(47.5, DV, MU0, DV)
GD, GW = (3.3, 5.3, F, F + 3.2), (0.7, 2.7, F, F + 2.55)
holed(dw, ZB, 4.3, [GD, GW], 'slate', lifts=False)
opening(dw, *GD, 0.12, 'white')
glass_doors(dw, GD[0], GD[1], F, 2.3, frame='white', reveal=False)
glazing(dw, GD[0], GD[1], F + 2.3, F + 3.2, 2, [0.5], frame='white', reveal=False)
glazing(dw, *GW, 2, [0.36, 0.72], frame='white', wall_mat='white', bar=0.08)
up([(*p, 4.3) for p in H.ring(47.5, MU0, 32.4, DV)], 'flat')
holed(H.side(47.5, 32.5, 47.5, DV), 2.0, 4.3, (), 'slate', lifts=False)
holed(H.side(LU1, 32.5, MU0, 32.5), 3.5, 4.3, (), 'slate', lifts=False)
up([(*p, 4.28) for p in H.ring(LU1 - 0.2, MU0 + 0.2, 23.2, 32.6)], 'flat')
box(dw, -0.3, 5.7, -0.6, 2.1, 4.2, 4.95, 'white')
box(dw, 5.7, dw.L + 0.35, -0.6, 1.2, 4.05, 4.5, 'white')
text(dw, 2.9, 2.13, 4.58, '1255', 0.36, 'word_dark')
for s, o in ((1.2, 1.2), (2.9, 1.5), (4.6, 1.2), (6.4, 0.6)):
    q = dw.at(s, o)
    poly([(q.x - .14, q.y + .14, 4.19 if s < 5.7 else 4.04), (q.x + .14, q.y + .14, 4.19 if s < 5.7 else 4.04), (q.x + .14, q.y - .14, 4.19 if s < 5.7 else 4.04), (q.x - .14, q.y - .14, 4.19 if s < 5.7 else 4.04)], 'light')


def pier(u, v, ztop, w=1.0, high=2.15, lantern=True):
    """A brick pier with a stone cap, the post on it, and a lantern on its outer face."""
    p = H(u, v)
    g = ground(*p)
    post(p, g - 0.8, g + high, w, 'brick', H.u)
    post(p, g + high, g + high + 0.12, w + 0.12, 'cap', H.u)
    post(p, g + high + 0.12, ztop, 0.36, 'post', H.u)
    if lantern:
        for sd in (Side(H(u - .15, v + .2), H(u + .15, v + .2)), Side(H(u + .2, v + .15), H(u + .2, v - .15)), Side(H(u - .2, v - .15), H(u - .2, v + .15))):
            box(sd, 0.02, sd.L - 0.02, 0, 0.1, g + high + 0.3, g + high + 1.25, 'light', skip='KTB')


# ---- 7. the drive-through canopy ---------------------------------------------------------------------------------------------
QU0, QU1, QV0, QV1 = 45.4, 56.6, 37.2, 52.2
cz = lambda x, y: 4.95 + 0.11 * (H.uv((x, y))[1] - QV0)
slab(H.ring(QU0, QU1, QV0, QV1), cz, 'metal', t=0.5, cells=3)
pz = lambda x, y: 6.75 + 0.11 * (H.uv((x, y))[1] - 39.2)
slab(H.ring(47.0, 55.0, 39.2, 49.0), pz, 'metal', t=0.42)
box_ = [(47.6, 48.3), (54.4, 48.3), (54.4, 39.9), (47.6, 39.9)]
for (a, b), (c, d) in zip(box_, box_[1:] + box_[:1]):
    sd = H.side(a, b, c, d)
    p, q = sd.a, sd.b
    quad((*p, cz(*p) + 0.4), (*q, cz(*q) + 0.4), (*q, pz(*q)), (*p, pz(*p)), 'cream')
for u in (46.7, 55.3):                   # the beams under it
    b = H.side(u, QV0 + 0.3, u, QV1 - 0.4)
    for f in (b.part(0, b.L, 0.14), b.flip().part(0, b.L, 0.14)):
        p, q = f.a, f.b
        quad((*p, cz(*p) - 0.42), (*q, cz(*q) - 0.42), (*q, cz(*q)), (*p, cz(*p)), 'post')
    p, q = b.a, b.b
    n = b.n * 0.14
    quad((*(p - n), cz(*p) - 0.42), (*(q - n), cz(*q) - 0.42), (*(q + n), cz(*q) - 0.42), (*(p + n), cz(*p) - 0.42), 'post')
    quad((*(q - n), cz(*q) - 0.42), (*(q - n), cz(*q)), (*(q + n), cz(*q)), (*(q + n), cz(*q) - 0.42), 'post')
    quad((*(p + n), cz(*p) - 0.42), (*(p + n), cz(*p)), (*(p - n), cz(*p)), (*(p - n), cz(*p) - 0.42), 'post')
for v in (38.5, 50.7):
    b = H.side(46.7, v, 55.3, v)
    z = cz(*b.a)
    box(b, 0, b.L, -0.12, 0.12, z - 0.4, z + 0.02, 'post', skip='TLR')
    for u in (46.7, 55.3):
        pier(u, v, z - 0.38)
pier(48.0, 36.2, 4.2, 0.8, lantern=False)
for u, v in ((49, 42), (53, 42), (49, 46.5), (53, 46.5)):
    p = H(u, v)
    z = cz(*p) - 0.03
    s = Side(p - Vector((0.22, 0)), p + Vector((0.22, 0)))
    box(s, 0, 0.44, -0.22, 0.22, z - 0.04, z, 'light', skip='T')

# ---- 8. outside: the patio fence, the sports court, the flag and the shrubs by the walls ----------------------------------------
g = max(ground(*H(33, 35)), ground(*H(40, 35)))
fence([H(33.0, 34.8), H(34.6, 34.8)], g - 0.02, 1.5, 'white', step=0.35)     # the white gate, then the brick wall round the seats
pb = H.side(34.6, 34.8, 40.6, 34.8)
box(pb, 0, pb.L, -0.36, 0, g - 0.8, g + 1.75, 'brick', skip='B')
fp = H(36.0, 32.2)                       # the round brick fire pit
tube(fp, 0.95, g - 0.2, g + 0.5, 'brick', n=12)
tube(fp, 1.0, g + 0.5, g + 0.6, 'cap', n=12)
tube(fp, 0.55, g + 0.6, g + 0.63, 'glow', n=8)
for u in (34.5, 37.5):                   # the shade over its tables
    for v in (24.5, 28.0):
        post(H(u, v), g - 0.5, g + 2.6, 0.16, 'post', H.u)
for k in range(8):
    b = H.side(33.9, 23.9 + 0.66 * k, 38.1, 23.9 + 0.66 * k)
    box(b, 0, b.L, -0.05, 0.05, g + 2.6, g + 2.78, 'post')
gc = max(ground(*H(u, v)) for u in (3.6, 10.8) for v in (22, 34)) + 0.12
up([(*p, gc) for p in H.ring(3.4, 11.0, 21.8, 34.2)], 'court_edge')
for v in (22.3, 28.3):
    up([(*p, gc + 0.02) for p in H.ring(3.9, 10.5, v, v + 5.4)], 'court')
c = [H(3.4, 34.2), H(11, 34.2), H(11, 21.8), H(3.4, 21.8), H(3.4, 34.2)]
for a, b in zip(c, c[1:]):
    face(Side(a, b), 0, Side(a, b).L, gc - 0.8, gc, 'concrete')
for z0, w in ((22.3, 5.4), (28.3, 5.4)):  # the white lines round its two dark red halves
    for u0, u1, v0, v1 in ((3.9, 10.5, z0, z0 + 0.1), (3.9, 10.5, z0 + w - 0.1, z0 + w), (3.9, 4.0, z0, z0 + w), (10.4, 10.5, z0, z0 + w)):
        up([(*p, gc + 0.035) for p in H.ring(u0, u1, v0, v1)], 'white')
for v, s in ((21.3, 1), (34.7, -1)):     # a hoop at each end, facing in
    p = H(7.2, v)
    tube(p, 0.13, gc - 0.6, gc + 3.0, 'black', n=6)
    hp = H.side(6.3, v + 0.7, 8.1, v + 0.7) if s > 0 else H.side(8.1, v - 0.7, 6.3, v - 0.7)
    arm = H.side(7.2 + 0.06 * s, v, 7.2 + 0.06 * s, v + 0.7 * s)
    box(arm, 0, arm.L, -0.12, 0, gc + 2.9, gc + 3.05, 'black', skip='')
    box(hp, 0, hp.L, -0.05, 0, gc + 2.75, gc + 3.8, 'white', skip='')
    box(hp, 0.65, 1.15, 0, 0.5, gc + 2.95, gc + 3.0, 'hoop', skip='')
net = [H(3.0, 21.2), H(3.0, 34.9), H(11.4, 34.9), H(11.4, 21.2)]
for a, b in zip(net, net[1:]):           # the black posts and rail its nets hang from
    sd = Side(a, b)
    n = max(1, round(sd.L / 3.4))
    for k in range(n + 1):
        tube(sd.at(sd.L * k / n), 0.05, gc - 0.7, gc + 3.0, 'black', n=4)
    box(sd, 0, sd.L, -0.03, 0.03, gc + 2.95, gc + 3.01, 'black', skip='')
flagpole(H(37.4, 38.6), 9.6, H.u * 1.0 + H.v * 0.3)
i = 0
for u, v, r, h, mt in ([(42 + 1.9 * k, 36.6, 0.5, 0.7, 'leaf') for k in range(3)] + [(56.6 + 2.6 * k, 38.3, 0.5, 0.65, 'leaf') for k in range(3)]
                       + [(66.2, 19.6, 0.8, 1.9, 'leaf'), (68.6, 20.2, 0.75, 1.7, 'leaf'), (69.8, 24, 0.8, 1.6, 'leaf'), (69.9, 33, 0.6, 0.9, 'leaf'),
                          (69.9, 38, 0.6, 0.9, 'leaf'), (69.8, 45, 0.6, 1.0, 'leaf'), (56.0, 38.4, 0.8, 1.9, 'leaf_red'),
                          *[(0.3 - 0.12 * k, 19.6 + 1.05 * k, 0.5, 2.5, 'leaf') for k in range(9)], (5.6, 19.4, 0.7, 1.4, 'leaf'), (10.0, 19.9, 1.0, 3.6, 'leaf'), (35.6, 36.0, 0.8, 1.3, 'leaf'), (38.0, 36.2, 0.8, 1.3, 'leaf'), (39.6, 36.3, 0.8, 1.2, 'leaf'), (33.6, 36.2, 0.9, 2.6, 'leaf_red'),
                          (74, 53.4, 0.6, 0.8, 'leaf'), (78, 53.5, 0.6, 0.8, 'leaf'), (89.5, 53.4, 0.7, 1.4, 'leaf')]):
    q = H(u, v)
    bush(q, r, ground(*q) - 0.1, h, mt, seed=i * 1.7)
    i += 1

finish('residence_inn', MATS, __file__, high=10.0, floor=0.0)
