# Builds Building E of The Flats at Terre View, 1880 Northeast Terre View Drive, for Pullman Live (decision 0342).
#
# The complex's own site gives the south elevation, a drawing in colour and the floor plan: three floors of flats over
# a row of covered parking, flat bays of white boards between bays of upright cream panels that stand out half a metre,
# balconies set into the wall with black railings, a tall glass lounge under a tower roof in the middle, and stairs at
# both ends. The hill behind is a floor higher, so the north flats sit one floor up. An aerial photo shows it was built
# so, with one bay in brick red. The roof's shape and every height are the 2024 lidar survey's: 111.3 at the ridge,
# 106.5 at the south eave, 109.2 at the north one, 113.9 at the tower.
# Estimates: the west and east ends' windows, the doors in the parking level's back wall, and the north side's colours.
#
# usage: python -I flats_building_e.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Building E" --at 1413.7,-1626 --grid 2 --margin 14 --around
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/flats_building_e.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

place(1413.67, -1626.05, 95.582)
MATS = {
    'lap': ('siding', rgb(236, 234, 228)),
    'panel': ('trim', rgb(222, 208, 180)),
    'red': ('siding', rgb(178, 84, 64)),
    'line': ('trim', rgb(196, 180, 150)),
    'inside': ('siding', rgb(150, 158, 152)),
    'white': ('trim', rgb(250, 248, 242)),
    'roof': ('shingle', rgb(92, 98, 102)),
    'fascia': ('trim', rgb(248, 246, 240)),
    'under': ('trim', rgb(196, 186, 170)),
    'deck': ('stone', rgb(188, 184, 174)),
    'edge': ('trim', rgb(236, 232, 222)),
    'rail': ('iron', rgb(52, 54, 58)),
    'door': ('trim', rgb(238, 236, 230)),
    'pave': ('stone', rgb(118, 114, 110)),
    'block': ('stone', rgb(172, 168, 160)),
    'steel': ('iron', rgb(196, 198, 196)),
    'wood': ('wood', rgb(168, 116, 74)),
    'light': ('lamp', rgb(255, 232, 186)),
    'glass': ('glass', rgb(96, 128, 138)),
    'glass_dark': ('glass', rgb(52, 70, 80)),
}
H = House(1351.0, -1641.5, 0.0)
W = 112.7
LAP_S, OUT_S, LAP_N, OUT_N = 20.0, 20.5, 1.75, 1.2
S_FLOORS = (98.1, 100.87, 103.64)
N_FLOORS = (100.87, 103.64, 106.4)
FLOOR = 2.77
RIDGE = 6.95
south = lambda u, v: 111.3 - 0.3353 * (v - RIDGE)
north = lambda u, v: 111.3 - 0.3353 * (RIDGE - v)
T = 0.34


def bay(sd, s0, s1, floors, top, mat, out, windows=(), balconies=(), raised=True, base=None, z0=None):
    """A stretch of the front: its cut-out balconies (from, to, where the door starts, the closet's end) and its
    windows (middle, wide or not), the same on every floor."""
    holes = [(a, b, up(f) + 0.02, up(f + FLOOR) - 0.42) for a, b, *_ in balconies for f in floors]
    panel(sd, s0, s1, [(top, mat)], holes, z0=z0, out=out, step=12)
    for f in floors:
        for s, wide in windows:
            window(sd, s, f + 0.92, 1.95 if wide else 1.3, 1.3, 3 if wide else 2, out=out, raised=raised)
        for a, b, flip in balconies:
            z, hi = up(f) + 0.02, up(f + FLOOR) - 0.42
            back = recess(sd, a, b, z, hi, 1.7, 'inside', out=out)
            m = back.L
            d = (0.35, 2.05) if flip else (m - 2.05, m - 0.35)
            patio_door(back, *d, z, 2.02)
            if m > 2.9: door(back, *((m - 0.8, m - 0.15) if flip else (0.15, 0.8)), z, 1.95)
            bars(sd, a, b, z, 1.0, out=out + 0.02, every=0.68)
    if mat == 'panel':                                 # the joints between its boards
        cuts = sorted([(a - 0.05, b + 0.05) for a, b, *_ in balconies] + [(s - 0.85, s + 0.85) for s, _ in windows])
        lo = up(floors[0]) if z0 is None else up(z0)
        n = round((s1 - s0) / 0.8)
        for k in range(1, n):
            s = s0 + (s1 - s0) * k / n
            if any(a < s < b for a, b in cuts): continue
            face(sd, s - 0.03, s + 0.03, lo, up(top), 'line', out + 0.012)


def cheeks(sd, joints, z0, z1, mat='panel'):
    """The narrow sides where one bay stands out past the next: (at, further out, further in, which way it faces)."""
    for s, o0, o1, right in joints:
        p, q = sd.at(s, o1), sd.at(s, o0)
        if not right: p, q = q, p
        quad((*q, up(z0)), (*p, up(z0)), (*p, up(z1)), (*q, up(z1)), mat)


# ---- The south front, over the parking: s runs east from the west corner ----
S = H.side((0, LAP_S), (W, LAP_S))
D = OUT_S - LAP_S
BASE, EAVE_S = 98.0, 106.25
lap = dict(floors=S_FLOORS, top=106.5, mat='lap', out=0.0, z0=BASE)
prj = dict(floors=S_FLOORS, top=106.35, mat='panel', out=D, z0=BASE)
bay(S, 0, 2.6, S_FLOORS, 106.5, 'panel', 0.0, z0=95.2)
for z in (95.9, 99.0, 101.8, 104.55): window(S, 1.4, z + 0.05, 1.1, 1.3, 2, cross=True)
bay(S, 2.6, 16.3, windows=[(8.3, 1), (11.3, 0), (14.3, 0)], balconies=[(2.75, 6.4, False)], **lap)
bay(S, 16.3, 23.6, windows=[(18.65, 0)], balconies=[(19.8, 23.0, True)], **prj)
bay(S, 23.6, 30.2, windows=[(26.1, 0), (27.75, 0)], **lap)
bay(S, 30.2, 41.3, windows=[(36.2, 0)], balconies=[(30.9, 34.0, True), (37.4, 40.5, True)], **prj)
bay(S, 41.3, 47.8, **{**lap, 'mat': 'red'}, windows=[(43.75, 0), (45.4, 0)])
bay(S, 47.8, 51.3, balconies=[(48.0, 51.0, False)], **prj)
bay(S, 61.3, 68.1, windows=[(63.1, 0)], balconies=[(64.5, 67.6, True)], **prj)
bay(S, 68.1, 74.6, windows=[(70.6, 0), (72.25, 0)], **lap)
bay(S, 74.6, 85.8, windows=[(80.2, 0)], balconies=[(75.4, 78.5, False), (81.8, 85.0, True)], **prj)
bay(S, 85.8, 92.3, windows=[(88.2, 0), (89.85, 0)], **lap)
bay(S, 92.3, 97.2, balconies=[(93.2, 96.3, False)], **prj)
bay(S, 97.2, 108.4, windows=[(98.3, 0), (101.3, 0), (104.4, 1)], balconies=[(106.0, 108.3, True)], **lap)
cheeks(S, [(16.3, D, 0, False), (23.6, D, 0, True), (30.2, D, 0, False), (41.3, D, 0, True), (47.8, D, 0, False), (68.1, D, 0, True),
           (74.6, D, 0, False), (85.8, D, 0, True), (92.3, D, 0, False), (97.2, D, 0, True)], BASE, 106.4)
# The underside of the flats, over the parking, with its edge.
for a, b in ((2.6, 51.3), (61.3, 108.4)):
    face(S, a, b, up(97.75), up(98.06), 'edge', D + 0.03)
    P = [S.at(a, D + 0.03), S.at(b, D + 0.03), S.at(b, -3.6), S.at(a, -3.6)]
    quad(*((*p, up(97.75)) for p in P[::-1]), 'under')
    quad((*P[0], up(98.06)), (*P[1], up(98.06)), (*S.at(b, 0), up(98.06)), (*S.at(a, 0), up(98.06)), 'edge')
# The parking's floor, laid over the hill that the map has under it.
for k in range(26):
    a, b = 1.0 + 4.3 * k, 1.0 + 4.3 * (k + 1)
    P = [S.at(a, 0.9), S.at(b, 0.9), S.at(b, -1.4), S.at(a, -1.4), S.at(b, -3.6), S.at(a, -3.6)]
    Z = [(*p, ground(*p) + 0.05) for p in P]
    quad(Z[0], Z[1], Z[2], Z[3], 'pave')
    quad(Z[3], Z[2], Z[4], Z[5], 'pave')
# The parking level: its back wall, doors, the garage at the west end and the posts.
B = S.part(0, W, -3.6)
panel(B, 7.2, 108.4, [(97.8, 'block')], step=14)
for s, m in ((9.4, 'door'), (10.5, 'door'), (49.0, 'rail'), (53.5, 'rail'), (58.0, 'rail'), (88.0, 'door')):
    door(B, s, s + 0.95, max(ground(*B.at(s, 0.2)), up(95.6)), 1.75, m)
panel(S, 2.6, 7.2, [(98.0, 'panel')], [(3.2, 6.7, up(95.5), up(97.6))])
roll_door(S, 3.2, 6.7, up(95.5), up(97.6), 'door', 'line', depth=0.12, wall_mat='white')
cheeks(S, [(7.2, 0, -3.6, True)], 95.0, 98.0)
for s in (12.3, 17.9, 23.6, 29.2, 34.8, 40.5, 46.1, 51.8, 57.4, 63.0, 68.7, 74.3, 79.9, 85.6, 91.2, 96.8, 102.5, 108.1):
    post(S.at(s, 0.2), up(94.9), up(97.75), S.t, 0.22, 'steel')
for s in (20.7, 37.6, 71.5, 88.4): box(S, s, s + 0.7, -2.2, -1.9, up(97.6), up(97.76), 'light', skip='T')

# ---- The east stairs, set back from the front, and the open corner balcony beside them ----
E1 = H.side((108.4, 17.7), (W, 17.7))
panel(E1, 0, E1.L, [(107.6, 'panel')], step=6)
for z in (95.9, 99.0, 101.8, 104.55): window(E1, 2.6, z + 0.05, 1.2, 1.3, 2, cross=True)
c = H.side((108.4, LAP_S), (108.4, 17.7))
panel(c, 0, c.L, [(106.6, 'lap')], z0=BASE)
for f in S_FLOORS: window(c, 1.2, f + 0.92, 1.2, 1.3, 2)

# ---- The lounge in the middle: glass from its terrace up to a balcony, under the tower ----
L0, L1, LV = 51.3, 61.3, 17.4
G = H.side((L0, LV), (L1, LV))
quad(*((*H(*q), up(98.2)) for q in ((L0, OUT_S), (L1, OUT_S), (L1, LV), (L0, LV))), 'deck')
face(S, L0, L1, up(97.75), up(98.2), 'edge', D)
quad(*((*H(*q), up(97.75)) for q in ((L0, 16.4), (L1, 16.4), (L1, OUT_S), (L0, OUT_S))), 'under')
bars(S, L0, L1, up(98.2), 1.0, out=D, every=0.68)
box(S, 55.0, 57.6, D, D + 0.1, up(98.3), up(99.0), 'white', skip='KB')
text(S, 56.3, D + 0.13, up(98.65), 'THE FLATS', 0.36, 'rail')
for a, b in (((L0, OUT_S), (L0, LV)), ((L1, LV), (L1, OUT_S))):
    w = H.side(b, a) if a[1] < b[1] else H.side(a, b)
    w = H.side(a, b).flip()
    panel(w, 0, w.L, [(106.4, 'panel')], z0=98.0)
floors = (98.2, 100.95, 103.7)
holed(G, up(98.2), up(106.5), [(1.2, 8.8, up(f + 0.25), up(f + 2.35)) for f in floors], 'panel', step=12, lifts=False)
for f in floors: glazing(G, 1.2, 8.8, up(f + 0.25), up(f + 2.35), 6, 1, glass=('glass', 'glass_dark', 'glass'), wall_mat='white', bar=0.1)
quad(*((*H(*q), up(106.5)) for q in ((L0, LV), (L1, LV), (L1, 15.4), (L0, 15.4))), 'deck')
face(G, 0, G.L, up(106.35), up(106.65), 'edge', 0.03)
bars(G, 0, G.L, up(106.6), 1.0, out=0.02, every=0.8)
U = H.side((L0, 15.4), (L1, 15.4))
tower = lambda u, v: 111.2 + 0.327 * (v - RIDGE)
holed(U, up(106.5), up(113.5), [(1.0, 9.0, up(107.0), up(109.0))], 'panel', step=12, lifts=False)
glazing(U, 1.0, 9.0, up(107.0), up(109.0), 6, 1, wall_mat='white', bar=0.1)
for k in range(1, 12):
    face(U, k * 10 / 12 - 0.03, k * 10 / 12 + 0.03, up(109.2), up(113.5), 'line', 0.012)
for s in (0.9, 3.65, 6.35, 9.1):                       # the roof's wooden brackets
    beam((*U.at(s, 0.05), up(111.9)), (*U.at(s, 0.75), up(113.35)), 0.16, 0.16, 'wood')
for u, flip in ((L0, False), (L1, True)):               # the tower's sides, over the main roof
    q = [(u, RIDGE), (u, 15.4)]
    pts = [(*H(u, RIDGE), up(110.9)), (*H(u, 15.4), up(106.3)), (*H(u, 15.4), up(tower(u, 15.4)) - 0.2), (*H(u, RIDGE), up(tower(u, RIDGE)) - 0.2)]
    poly(pts if not flip else pts[::-1], 'panel')
H.slab([(L0 - 0.5, RIDGE), (L1 + 0.5, RIDGE), (L1 + 0.5, 16.1), (L0 - 0.5, 16.1)], tower, 0.3)

# ---- The north side: the hill comes up to the second floor. s runs west from the east corner ----
N = H.side((W, LAP_N), (0, LAP_N))
DN = LAP_N - OUT_N
r = lambda u: W - u
lapn = dict(floors=N_FLOORS, top=109.3, mat='lap', out=0.0, raised=False)
prjn = dict(floors=N_FLOORS, top=109.15, mat='panel', out=DN, raised=False)


def back(u0, u1, windows=(), balconies=(), **kw):
    bay(N, r(u1), r(u0), windows=[(r(u), w) for u, w in windows], balconies=[(r(b), r(a), f) for a, b, f in balconies], **kw)


back(0, 19.1, [(1.75, 0), (4.85, 0), (8.0, 1), (15.0, 0), (16.65, 0)], [(10.1, 12.5, True)], **lapn)
back(19.1, 30.2, [(25.0, 0)], [(19.8, 22.9, True), (26.5, 29.5, False)], **prjn)
back(30.2, 36.9, [(32.7, 0), (34.35, 0)], **lapn)
back(36.9, 44.7, (), [(37.6, 40.6, True), (41.3, 44.3, False)], **prjn)
back(44.7, 64.6, [(47.1, 0), (48.75, 0), (56.2, 0), (59.3, 0), (62.8, 1)], **lapn)
back(64.6, 81.2, [(73.0, 1), (76.4, 0), (79.4, 0)], [(64.7, 67.5, True), (68.3, 71.2, False)], **lapn)
back(81.2, 88.4, [(83.2, 0)], [(84.6, 87.7, True)], **prjn)
back(88.4, 95.0, [(90.9, 0), (92.55, 0)], **lapn)
back(95.0, 99.0, (), [(95.7, 98.8, False)], **prjn)
back(99.0, W, [(101.0, 0), (103.8, 0), (107.1, 1)], [(109.2, 112.4, True)], **lapn)
cheeks(N, [(r(u), DN, 0, left) for u, left in ((19.1, True), (30.2, False), (36.9, True), (44.7, False), (81.2, True), (88.4, False), (95.0, True), (99.0, False))], 100, 109.2)
for f in (100.95, 103.7, 106.45):                       # the glass of the middle stairs
    window(N, r(53.1), f + 0.2, 2.5, 2.0, 3, raised=False)

# ---- The two ends, their tops following the roof ----
for a, b, v0 in (((0, LAP_N), (0, LAP_S), 0), ((W, 17.7), (W, LAP_N), 1)):
    w = H.side(a, b)
    lo = min(ground(*w.at(s, 0.4)) for s in (0, w.L / 2, w.L)) - 0.7
    ts = [0.0] + [abs(RIDGE - a[1])] + [w.L]
    for s0, s1 in zip(ts, ts[1:]):
        for m0, m1 in ((s0, (s0 + s1) / 2), ((s0 + s1) / 2, s1)):
            top = lambda s: up(min(south(0, w_v(s)), north(0, w_v(s)))) - T + 0.02
            w_v = lambda s: a[1] + (b[1] - a[1]) * s / w.L
            quad((*w.at(m0), lo), (*w.at(m1), lo), (*w.at(m1), up(106.0)), (*w.at(m0), up(106.0)), 'lap')
            quad((*w.at(m0), up(106.0)), (*w.at(m1), up(106.0)), (*w.at(m1), top(m1)), (*w.at(m0), top(m0)), 'panel')
    face(w, 0, w.L, up(105.9), up(106.1), 'white', 0.03)
    hall = abs(9.4 - a[1])
    for f in N_FLOORS: window(w, hall, f + 0.3, 1.2, 1.9, 2)
    for f in S_FLOORS[1:]: window(w, abs(15.0 - a[1]), f + 0.92, 1.2, 1.3, 2)
wd = H.side((0, LAP_N), (0, LAP_S))
door(wd, 13.0, 14.0, ground(*wd.at(13.5, 0.3)) + 0.05, 2.05, 'rail')
H.slab([(-1.2, 14.0), (0, 14.0), (0, 16.6), (-1.2, 16.6)], lambda u, v: 104.2 + 0.3 * u, 0.2, inner=(1,))

# ---- The main roof: cut away round the lounge and the east stairs ----
R0, R1 = -0.5, 113.2
H.slab([(R0, 0.55), (R1, 0.55), (R1, RIDGE), (R0, RIDGE)], north, T, inner=(2,))
H.slab([(R0, RIDGE), (L0, RIDGE), (L0, 21.1), (R0, 21.1)], south, T, inner=(0,))
H.slab([(L1, RIDGE), (R1, RIDGE), (R1, 18.4), (109.0, 18.4), (109.0, 21.1), (L1, 21.1)], south, T, inner=(0,))


def slant(u0, u1, low, high):
    """A big dormer whose roof climbs to the east: its front under the slope, its tall side and its slab."""
    h = lambda u, v: low + (high - low) * (u - u0) / (u1 - u0)
    v0 = lambda u: RIDGE + (111.3 - h(u, 0)) / 0.3353      # where it runs into the main roof
    H.slab([(u0, min(v0(u0), 21.0)), (u1, v0(u1)), (u1, 21.15), (u0, 21.15)], h, 0.28, inner=(0,))
    a, b = u0 + 0.6, u1 - 0.7
    f = H.side((a, OUT_S), (b, OUT_S))
    quad((*f.a, up(106.2)), (*f.b, up(106.2)), (*f.b, up(h(b, 0)) - 0.25), (*f.a, up(h(a, 0)) - 0.25), 'panel')
    n = round(f.L / 0.8)
    for k in range(1, n):
        s = f.L * k / n
        face(f, s - 0.03, s + 0.03, up(106.2), up(h(a + s, 0)) - 0.27, 'line', 0.012)
    p, q = H(b, OUT_S), H(b, v0(b) - 0.3)
    poly([(*p, up(106.2)), (*q, up(south(0, v0(b))) - 0.3), (*p, up(h(b, 0)) - 0.25)], 'panel')


slant(15.5, 24.5, 107.5, 110.45)
slant(73.4, 83.1, 107.4, 110.5)


def shed(u0, u1, front, top, k, mat, z0, brackets=2, win=False, vb=None):
    """A box dormer whose roof tips up towards the front."""
    h = lambda u, v: top + k * (v - front)
    vb = vb or RIDGE + (111.3 - top) / 0.3353 - 0.6
    H.slab([(u0, vb), (u1, vb), (u1, front + 0.55), (u0, front + 0.55)], h, 0.28, inner=(0,))
    a, b = u0 + 0.5, u1 - 0.5
    f = H.side((a, front), (b, front))
    face(f, 0, f.L, up(z0), up(top) - 0.2, mat)
    for u, flip in ((a, False), (b, True)):
        pts = [(*H(u, vb), up(south(0, vb)) - 0.2), (*H(u, front), up(z0)), (*H(u, front), up(top) - 0.2), (*H(u, vb), up(h(0, vb)) - 0.2)]
        poly(pts if not flip else pts[::-1], mat)
    for i in range(brackets):
        s = f.L * (i + 0.5) / brackets
        beam((*f.at(s, 0.05), up(top) - 1.15), (*f.at(s, 0.5), up(top) - 0.25), 0.14, 0.14, 'white')
    if win: window(f, f.L / 2, top - 1.75, 1.2, 1.2, 2, cross=True)


shed(40.7, 48.4, 20.0, 109.05, 0.33, 'red', 106.3, 4)
shed(91.6, 97.8, 20.5, 108.5, 0.02, 'panel', 106.2, 2)
shed(-0.5, 5.2, 18.4, 110.1, 0.08, 'panel', 107.2, 0, True, 10.9)
shed(107.3, 113.2, 16.4, 110.1, 0.08, 'panel', 107.8, 0, True, 10.9)

# The metal shades over the middle floors' windows.
for s in (26.9, 71.4, 89.0):
    box(S, s - 2.0, s + 2.0, 0.02, 0.75, up(103.35), up(103.47), 'rail', skip='K')
box(S, 42.55, 46.6, 0.02, 0.75, up(106.05), up(106.17), 'rail', skip='K')

finish('flats_building_e', MATS, __file__, high=12.0, floor=0.0)
