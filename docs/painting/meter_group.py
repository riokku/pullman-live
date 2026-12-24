# Builds Meter Group's building at 2365 NE Hopkins Court for Pullman Live (decision 0240): three joined
# blocks stepping up the hill, to their true shapes from the outline, the aerial view and the lidar ground.
#
# From photos (a property listing's from the air, the Port's aerial view, one on a jobs site and one from a visit):
#   - white ribbed panels with a smooth band along the top, under a thin dark red cap;
#   - the west block's south side: the address at its top corner, the name on a white panel (in plain letters, the
#     company's logo left out), the recessed entrance and white-railed balcony, the windows either side, the red
#     door and the white arched porch at its east end; its west side with two rows of thirteen windows;
#   - the middle block's south windows and doors and its porch between two white fins;
#   - the east block's two rows of nine windows, and the row and red door above the middle block's roof;
#   - the red gabled monitor with three windows in its end and six along its side; the evergreens; and the radio
#     mast behind, which the tree survey had taken for a tree.
# From the aerial view: the east side's canopy, the roofs' colours and their machines.
# Estimates: heights, and the windows and doors of the north and east sides.
#
# usage: python -I meter_group.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Meter Group" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/meter_group.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(244, 242, 236)),
    'joint': ('trim', rgb(222, 219, 210)),
    'cap': ('trim', rgb(150, 54, 48)),
    'red': ('siding', rgb(164, 86, 76)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(246, 247, 248)),
    'flat2': ('flat_roof', rgb(236, 220, 202)),
    'flat3': ('flat_roof', rgb(158, 156, 138)),
    'white': ('trim', rgb(244, 243, 238)),
    'under': ('trim', rgb(208, 206, 198)),
    'frame': ('iron', rgb(66, 62, 60)),
    'door': ('trim', rgb(168, 58, 50)),
    'dock': ('siding', rgb(232, 228, 216)),
    'letters': ('iron', rgb(52, 50, 54)),
    'blue': ('trim', rgb(46, 98, 160)),
    'mast': ('iron', rgb(150, 158, 166)),
    'juniper': ('trim', rgb(120, 146, 72)),
    'cypress': ('trim', rgb(110, 138, 74)),
    'kit': ('iron', rgb(182, 180, 168)),
    'line': ('iron', rgb(92, 96, 98)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
CX, CZ = 830.5, -2244.72
FOOT[0] = -1.2
FL, F2 = 0.75, 4.25                        # the west block's floors; the upper one is level with the middle block
TW, TM, TE = 8.6, 8.2, 12.0                # the tops of the three blocks


def at(x, z):
    """A spot on the map, in the model's metres."""
    return Vector((x - CX, CZ - z))


def side(a, b):
    return Side(Vector(a), Vector(b))


def walls(sd, top, wins=(), others=(), z0=ZB):
    """A ribbed wall with small windows, [(middle, sill, wide, high), ...]; `others` are holes filled in by hand."""
    hs = [(s - w / 2, s + w / 2, z, z + h) for s, z, w, h in wins]
    hs = [h for h in hs if max(ground(*sd.at(s, 0.6)) for s in h[:2]) < h[2] + 0.2]
    holed(sd, z0, top - 0.25, hs + list(others), 'wall', step=14)
    for k, h in enumerate(hs):
        window(sd, *h, 2 if h[1] - h[0] > 1.3 else 1, 1, glass='glass' if k * 7 % 5 == 1 else 'glass_dark', depth=0.14)
    joints(sd, max(z0, FOOT[0]), top - 1.5, 1.7, skip=hs + list(others))   # a smooth band runs along the top


# The map draws the west block 32.6 m long; the windows' spacing in two photos and the aerial view make it 28.
A, B_, C, D = (-52.6, -17.84), (15.2, -18.52), (16.6, 9.08), (-24.7, 9.5)
SWM = (-24.6, -18.12)                      # where the west block meets the middle one on the south wall
NW, NM = (-52.2, 18.86), (-24.6, 18.6)

# ---- the west block --------------------------------------------------------------------------------------------------
S = side(A, SWM)
IN = (6.2, 11.9)                           # the recessed entrance bay
DEEP = 1.9
up, low = F2 + 1.05, FL + 1.0
red = (21.75, 22.85, FL + 0.05, FL + 2.2)      # under the fourth window past the entrance
past = (13.6, 16.5, 19.4, 22.3, 25.2)
walls(S, TW, [(s, up, 1.5, 0.95) for s in (4.6, *past)] + [(s, low, 1.5, 0.95) for s in (1.8, 4.6, *past[:3])], [(*IN, FL, TW - 1.0), red])
solid_door(S, *red[:2], red[2], 2.15)
opening(S, *IN, FL, TW - 1.0, DEEP, 'wall')
back = S.part(IN[0], IN[1], -DEEP)
doors, upper = (0.5, 4.9, FL, FL + 2.9), (0.5, 4.9, F2 + 0.15, F2 + 2.7)
holed(back, FL, TW - 1.0, [doors, upper], 'wall')
glazing(back, *doors, 4, [2.3 / 2.9], depth=0.12, frame='white')
glass_doors(back, 1.7, 3.7, FL, 2.25, pairs=1, frame='white', depth=0.1, reveal=False)
glazing(back, *upper, 4, 1, depth=0.12, frame='white')
box(S, *IN, -DEEP, 0.15, F2 - 0.3, F2, 'white', skip='KLR')
quad(*[(*S.at(s, o), F2 - 0.3) for s, o in ((IN[0], -DEEP), (IN[1], -DEEP), (IN[1], 0.15), (IN[0], 0.15))], 'under')
fence([S.at(IN[0], 0.08), S.at(IN[1], 0.08)], F2, 1.05, 'white', step=0.22)
text(S, 1.05, 0.05, TW - 0.8, '2365', 0.34, 'letters', width=0.95)
text(S, 2.15, 0.05, TW - 1.25, 'NE Hopkins Court', 0.34, 'letters', width=3.2)
box(S, 0.9, 3.2, 0, 0.08, up - 0.45, up + 1.25, 'white', skip='B')     # the name's panel hangs where the first window was
text(S, 2.05, 0.1, up + 0.4, 'METER', 0.5, 'blue', width=1.9)
text(back, 2.7, 0.06, FL + 2.6, '2365', 0.26, 'white', width=0.95)
for s in (4.6, 15.1, 20.9): lamp(S, s, TW - 1.2)      # small lights high on the wall

# the white arched porch at the east end of the plaza, glazed across its front
PS, PD, PW, SPRING, RISE = 25.7, 3.0, 1.7, 2.3, 1.5


def arch(shrink, z=FL):
    """The porch's outline from its right foot over the top to its left foot: (along the wall, height)."""
    w, h = PW - shrink, RISE - shrink
    curve = [(PS + w * math.cos(math.pi * k / 8), z + SPRING + h * math.sin(math.pi * k / 8)) for k in range(9)]
    return [(PS + w, z - 0.8), *curve, (PS - w, z - 0.8)]


outer, inner = arch(0), arch(0.35)
for (s0, z0), (s1, z1), (t1, y1), (t0, y0) in zip(outer, outer[1:], inner[1:], inner):
    quad((*S.at(s0, PD), z0), (*S.at(s0, 0), z0), (*S.at(s1, 0), z1), (*S.at(s1, PD), z1), 'white')
    quad((*S.at(s0, PD), z0), (*S.at(s1, PD), z1), (*S.at(t1, PD), y1), (*S.at(t0, PD), y0), 'white')
    quad((*S.at(t0, PD), y0), (*S.at(t1, PD), y1), (*S.at(t1, PD - 0.3), y1), (*S.at(t0, PD - 0.3), y0), 'under')
front = S.part(PS - PW + 0.35, PS + PW - 0.35, PD - 0.3)
poly([(*S.at(s, PD - 0.3), z) for s, z in inner[1:-1]], 'glass')
glazing(front, 0, front.L, FL, FL + SPRING, 2, [0.33, 0.66], depth=0, frame='white', glass='glass_dark', reveal=False)

W = side(NW, A)
rows = [(1.6 + 2.79 * k, z, 1.2, 0.95) for z in (up, low) for k in range(13)]
walls(W, TW, rows)
N1 = side(NM, NW)
walls(N1, TW, [(s, up, 1.3, 0.95) for s in (4, 9, 14, 19, 24)] + [(s, low, 1.3, 0.95) for s in (14, 19, 24)])
walls(side(D, NM), TW, [(4.6, up, 1.3, 1.1)])
face(side(SWM, D), 0, 27.6, TM - 0.5, TW - 0.25, 'wall')
rim([A, SWM, NM, NW], TW, TW - 0.45, over=0.09, lip=0.3)

# ---- the middle block --------------------------------------------------------------------------------------------------
M = side(SWM, B_)
g = F2 + 0.05
porch = 18.5
dark, white, red = (7.6, 8.6, g, g + 2.4), (26.4, 28.4, g, g + 2.5), (37.3, 38.3, g, g + 2.2)
way_in = (porch - 0.95, porch + 0.95, g, g + 2.25)
walls(M, TM, [(s, F2 + 1.1, 1.4, 0.95) for s in (5.2, 13.1, 21.5, 24.4, 30.5, 33.7)], [dark, way_in, white, red])
glass_doors(M, *way_in[:2], g, 2.2, pairs=1, frame='white')
glazing(M, *dark, 1, [0.8], depth=0.15, glass='glass_dark')
solid_door(M, *white[:2], g, 2.45, mat='white')
solid_door(M, *red[:2], g, 2.15)
for s in (porch - 1.75, porch + 1.75):      # the porch: two white fins as tall as the wall, a flat roof between them
    box(M, s - 0.2, s + 0.2, 0, 2.4, g - 1.0, TM + 0.02, 'white', skip='B')
box(M, porch - 1.55, porch + 1.55, 0, 1.9, g + 2.75, g + 3.05, 'white', skip='KLR')
N2 = side(C, D)
nh = [(20.5, 21.6, g, g + 2.2), (34.0, 35.8, g, g + 2.25)]
walls(N2, TM, [(s, F2 + 1.1, 1.4, 1.1) for s in (4, 8, 12, 16, 25, 29)], nh)
solid_door(N2, *nh[0][:2], g, 2.15)
glass_doors(N2, *nh[1][:2], g, 2.2, pairs=1, frame='white')
rim([SWM, B_, C, D], TM, TM - 0.45, over=0.09, lip=0.3, mat='flat2')

# ---- the east block ----------------------------------------------------------------------------------------------------
P = [(15.1, -28.32), (44.4, -28.62), (44.9, 18.48), (16.7, 18.78)]
e1, e2 = 6.2, 9.2                          # its two rows of windows: the lower one is near the ground
SE = side(P[0], P[1])
walls(SE, TE, [(1.9 + 3.15 * k, z, 1.4, 0.95) for z in (e2, e1) for k in range(9)])
EA = side(P[1], P[2])
ed = (27.6, 29.6, 6.85, 9.1)
ro = (38.0, 41.4, ground(*EA.at(39.7, 0.6)) + 0.1, ground(*EA.at(39.7, 0.6)) + 3.3)
walls(EA, TE, [(s, e2, 1.5, 1.0) for s in (4, 9, 14, 19, 24, 33)], [ed, ro])
glass_doors(EA, *ed[:2], ed[2], 2.2, pairs=1, frame='white')
roll_door(EA, *ro)
box(EA, 25.4, 31.4, 0, 1.6, 9.45, 9.85, 'white', skip='K')
walls(side(P[2], P[3]), TE, [(s, e2, 1.5, 1.0) for s in (4, 9, 14, 19, 24)])
walls(side(P[3], C), TE, [(s, e2, 1.4, 0.9) for s in (1.8, 4.9, 8.0)])
over = side(C, B_)                         # above the middle block's roof, with a red door out onto it
onto = (0.9, 1.9, TM - 0.45, TM + 1.7)
walls(over, TE, [(s, e2, 1.4, 0.9) for s in (4.6, 7.8, 11.0, 17.3, 20.5)], [onto], z0=TM - 0.5)
solid_door(over, *onto[:2], onto[2], 2.1)
walls(side(B_, P[0]), TE, [(s, e2, 1.4, 0.9) for s in (2.0, 4.7, 7.5)])
rim(P, TE, TE - 0.45, over=0.09, lip=0.3, mat='flat3')
for sd, spots, z in ((M, (9.6, 25.2, 29.4), g + 2.9), (EA, (26.4, 30.6), 9.1), (SE, (1.0, 28.2), F2 + 2.6)):
    for s in spots: lamp(sd, s, z)

# ---- the roofs -------------------------------------------------------------------------------------------------------
flat = Frame((0, 0), 0)


def machine(px, py, top, w=1.7, d=2.0, h=1.0):
    """A roof machine where it stands in the aerial view, which leans north-west."""
    p = at(770 + px / 11.67 + 1.9, -2305 + py / 11.67 + 2.4)
    plant(flat, p.x, -p.y, w, d, top - 0.45, h)


for q in ((228, 500), (343, 505), (120, 608), (305, 610), (272, 780), (230, 815)): machine(*q, TW)
machine(287, 563, TW, 2.4, 2.2, 1.2)
for q in ((447, 722), (548, 725), (658, 728), (795, 612)): machine(*q, TM)
machine(797, 732, TM, 2.4, 2.4, 1.1)
machine(947, 500, TE, 4.4, 4.6, 1.8)
for q in ((1098, 488), (1075, 565), (930, 685), (1060, 700), (1103, 690), (1060, 860), (948, 880), (1100, 880)): machine(*q, TE)
a, b = at(783.0, -2236.8), at(792.0, -2247.6)   # the red monitor, its ridge running east
z0, z1, z2 = TW - 0.45, TW + 1.5, TW + 3.3
x0, x1, y0, y1, ym = a.x, b.x, a.y, b.y, (a.y + b.y) / 2
for sd in (side((x0, y0), (x1, y0)), side((x1, y1), (x0, y1))):
    hs = [(s, s + 0.8, z1 - 1.05, z1 - 0.4) for s in (0.6, 2.0, 3.4, 4.8, 6.2, 7.6)]
    holed(sd, z0, z1, hs, 'red')
    for h in hs: window(sd, *h, 1, 1, wall_mat='red', depth=0.08)
for sd in (side((x1, y0), (x1, y1)), side((x0, y1), (x0, y0))):
    hs = [(sd.L / 2 + s - 0.55, sd.L / 2 + s + 0.55, z1 - 1.3, z1 - 0.15) for s in (-2.4, 0, 2.4)]
    holed(sd, z0, z1, hs, 'red')
    for h in hs: window(sd, *h, 1, 1, wall_mat='red', depth=0.08)
    poly([(*sd.at(0, 0), z1), (*sd.at(sd.L, 0), z1), (*sd.at(sd.L / 2, 0), z2)], 'red')
o = 0.35
drop = (z2 - z1) / (ym - y0) * o
for y, pts in ((y0 - o, 1), (y1 + o, -1)):
    q = [(x0 - o, y, z1 - drop + 0.05), (x1 + o, y, z1 - drop + 0.05), (x1 + o, ym, z2 + 0.05), (x0 - o, ym, z2 + 0.05)]
    poly(q if pts > 0 else q[::-1], 'red')
    poly([(x, y_, z - 0.06) for x, y_, z in (q[::-1] if pts > 0 else q)], 'cap')

# ---- what grows against it, and the radio mast behind ----------------------------------------------------------------
def evergreen(x, z, r, h, mat):
    p = at(x, z)
    bush(p, r, ground(*p) - 0.2, h + 0.2, mat, seed=x)


for k in range(9): evergreen(777.0, -2230.5 - 3.6 * k, 0.55, 2.6 + 0.5 * (k % 3), 'cypress')      # along the west wall
for x, z in ((805.4, -2225.4), (806.6, -2224.6), (805.2, -2223.4)): evergreen(x, z, 0.9, 6.2, 'cypress')
for x, z, r in ((775.4, -2217.5, 2.1), (774.9, -2213.8, 2.3), (775.3, -2210.0, 2.0), (774.8, -2206.2, 2.4), (775.2, -2202.4, 2.1)): evergreen(x, z, r, 3.0, 'juniper')

# The survey took this mast for a tree 42 m tall: a slim three-legged lattice, in the listing's and the Port's photos.
MAST, HIGH, STEPS, BASE = at(726.0, -2281.0), 42.0, 14, -7.9
legs = [MAST + Vector((math.cos(a), math.sin(a))) * 0.75 for a in (0.5, 0.5 + 2 * math.pi / 3, 0.5 + 4 * math.pi / 3)]
for p in legs: tube(p, 0.09, BASE - 0.5, BASE + HIGH, 'mast', n=3, top=False)
for i in range(3):
    sd = side(legs[i], legs[(i + 1) % 3])
    for k in range(STEPS):
        lo, hi = BASE + HIGH * k / STEPS, BASE + HIGH * (k + 1) / STEPS
        a, b = (0, sd.L) if (k + i) % 2 else (sd.L, 0)
        for q in ([(a, lo), (b, hi - 0.09), (b, hi + 0.09), (a, lo + 0.18)], [(0, hi - 0.05), (sd.L, hi - 0.05), (sd.L, hi + 0.05), (0, hi + 0.05)]):
            quad(*[(*sd.at(s, 0), z) for s, z in q], 'mast')
            quad(*[(*sd.at(s, -0.03), z) for s, z in q[::-1]], 'mast')      # a hair apart, or the two would merge into one
tube(MAST, 0.2, BASE + HIGH, BASE + HIGH + 0.5, 'light', n=5)

finish('meter_group', MATS, __file__, high=8.0, floor=FL)
