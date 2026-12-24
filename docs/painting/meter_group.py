# Builds Meter Group's building at 2365 NE Hopkins Court for Pullman Live (decision 0240): three joined
# blocks stepping up the hill, to their true shapes from the outline, the aerial view and the lidar ground.
#
# From photos taken from the front walk (one on a jobs site, one from a visit) and the campus aerials:
#   - cream ribbed panels under a thin dark red cap;
#   - the west block's two storeys: the address in plain letters, the recessed entrance with a white-railed
#     balcony over double glass doors, the small windows either side, a red door, and the white arched cover
#     over the stair up to the middle block's level;
#   - its west side with two rows of thirteen small windows; the east block's south side with two rows of eight.
# From the aerial view: the red gabled monitor on the west roof, the porch on the middle block, the east
# side's canopy, the roofs' colours and their machines.
# Estimates: heights, the windows of the north sides and of the middle block. The company's logo is left out.
#
# usage: python -I meter_group.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Meter Group" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/meter_group.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(238, 228, 204)),
    'joint': ('trim', rgb(214, 202, 174)),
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
    'letters': ('trim', rgb(96, 52, 46)),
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
    hs = [h for h in hs if max(ground(*sd.at(s, 0.6)) for s in h[:2]) < h[2] - 0.15]
    holed(sd, z0, top - 0.25, hs + list(others), 'wall', step=14)
    for k, h in enumerate(hs):
        window(sd, *h, 2 if h[1] - h[0] > 1.3 else 1, 1, glass='glass' if k * 7 % 5 == 1 else 'glass_dark', depth=0.14)
    joints(sd, max(z0, FOOT[0]), top - 0.3, 1.25, skip=hs + list(others))


A, B_, C, D = (-54.6, -17.82), (15.2, -18.52), (16.6, 9.08), (-22.1, 9.48)
SWM = (-22.0, -18.14)                      # where the west block meets the middle one on the south wall
NW, NM = (-54.2, 18.88), (-22.0, 18.58)

# ---- the west block --------------------------------------------------------------------------------------------------
S = side(A, SWM)
IN = (9.0, 14.8)                           # the recessed entrance bay
DEEP = 1.9
up, low = F2 + 1.05, FL + 1.0
stair = (29.0, 30.6, F2 + 0.05, F2 + 2.3)
red = (26.2, 27.3, FL + 0.05, FL + 2.2)
walls(S, TW, [(s, up, 1.5, 1.2) for s in (3.0, 6.4, 17.0, 19.2, 21.4, 23.6, 25.8)] + [(s, low, 1.5, 1.2) for s in (3.0, 6.4, 17.4, 20.4, 23.4)], [(*IN, FL, TW - 1.0), red, stair])
solid_door(S, *red[:2], red[2], 2.15)
solid_door(S, *stair[:2], stair[2], 2.25, mat='white')
opening(S, *IN, FL, TW - 1.0, DEEP, 'wall')
back = S.part(IN[0], IN[1], -DEEP)
doors, upper = (0.6, 5.2, FL, FL + 2.9), (0.9, 4.9, F2 + 0.15, F2 + 2.4)
holed(back, FL, TW - 1.0, [doors, upper], 'wall')
glazing(back, *doors, 4, [2.3 / 2.9], depth=0.12, frame='white')
glass_doors(back, 1.9, 3.9, FL, 2.25, pairs=1, frame='white', depth=0.1, reveal=False)
glazing(back, *upper, 4, 1, depth=0.12, frame='white')
box(S, *IN, -DEEP, 0.15, F2 - 0.3, F2, 'white', skip='KLR')
quad(*[(*S.at(s, o), F2 - 0.3) for s, o in ((IN[0], -DEEP), (IN[1], -DEEP), (IN[1], 0.15), (IN[0], 0.15))], 'under')
fence([S.at(IN[0], 0.08), S.at(IN[1], 0.08)], F2, 1.05, 'white', step=0.22)
text(S, 4.7, 0.05, FL + 2.95, '2365 NE Hopkins Court', 0.32, 'letters', width=6.4)
for s in (IN[0] - 0.7, IN[1] + 0.7, 28.2): lamp(S, s, FL + 2.6)

# the arched cover over the stair, climbing the bank beside the wall to the upper floor
top_, foot = S.at(29.8, 1.15), S.at(21.6, 1.15)
run = side(foot, top_)
n = 14
z0 = max(FL, ground(*foot))
zt = F2
for k in range(n):                         # the steps
    s = run.L * k / n
    z = z0 + (zt - z0) * (k + 1) / n
    box(run, s, s + run.L / n + 0.02, -0.85, 0.85, z - (0.6 if k else 1.0), z, 'concrete', skip='BR')
box(run, run.L, run.L + 1.9, -1.15, 0.85, zt - 2.2, zt, 'concrete', skip='B')
arch = [(-1.0 * math.cos(math.pi * k / 6), 2.25 + 0.75 * math.sin(math.pi * k / 6)) for k in range(7)]
ends = [(0.6, z0), (run.L + 1.9, zt)]
for (o0, h0), (o1, h1) in zip(arch, arch[1:]):
    a, b = [[(*run.at(s, o), z + h) for o, h in ((o0, h0), (o1, h1))] for s, z in ends]
    quad(a[0], b[0], b[1], a[1], 'white')
    quad(a[1], b[1], b[0], a[0], 'white')
for k in range(5):
    s = 0.6 + (run.L + 1.1) * k / 4
    z = z0 + (zt - z0) * min(1, s / run.L)
    tube(run.at(s, 1.0), 0.05, z - 0.5, z + 2.35, 'white', n=4, top=False)

W = side(NW, A)
rows = [(1.6 + 2.79 * k, z, 1.2, 1.1) for z in (up, low) for k in range(13)]
walls(W, TW, rows)
N1 = side(NM, NW)
nd = (3.0, 4.1, F2 - 1.2, F2 + 1.0)
walls(N1, TW, [(s, up, 1.3, 1.1) for s in (8, 13, 18, 23, 28)] + [(s, low, 1.3, 1.1) for s in (18, 23, 28)])
walls(side(D, NM), TW, [(4.6, up, 1.3, 1.1)])
face(side(SWM, D), 0, 27.6, TM - 0.5, TW - 0.25, 'wall')
rim([A, SWM, NM, NW], TW, TW - 0.45, over=0.09, lip=0.3)

# ---- the middle block --------------------------------------------------------------------------------------------------
M = side(SWM, B_)
g = F2 + 0.05
porch = at(824.8, 0).x + 22.0
holes = [(porch - 0.95, porch + 0.95, g, g + 2.25), (31.0, 33.0, g, g + 2.25), (4.6, 5.7, g, g + 2.2)]
walls(M, TM, [(s, F2 + 1.1, 1.5, 1.1) for s in (8.2, 11.0, 13.8, 20.6, 23.4, 26.2, 28.8, 35.2)], holes)
glass_doors(M, *holes[0][:2], g, 2.2, pairs=1, frame='white')
glass_doors(M, *holes[1][:2], g, 2.2, pairs=1, frame='white')
solid_door(M, *holes[2][:2], g, 2.15)
box(M, porch - 1.7, porch + 1.7, 0, 1.7, g + 2.55, g + 2.95, 'white', skip='K')
for s in (porch - 1.5, porch + 1.5): tube(M.at(s, 1.5), 0.09, g - 0.6, g + 2.55, 'white', n=6, top=False)
N2 = side(C, D)
nh = [(20.5, 21.6, g, g + 2.2), (34.0, 35.8, g, g + 2.25)]
walls(N2, TM, [(s, F2 + 1.1, 1.4, 1.1) for s in (4, 8, 12, 16, 25, 29)], nh)
solid_door(N2, *nh[0][:2], g, 2.15)
glass_doors(N2, *nh[1][:2], g, 2.2, pairs=1, frame='white')
rim([SWM, B_, C, D], TM, TM - 0.45, over=0.09, lip=0.3, mat='flat2')

# ---- the east block ----------------------------------------------------------------------------------------------------
P = [(15.1, -28.32), (44.4, -28.62), (44.9, 18.48), (16.7, 18.78)]
e1, e2 = F2 + 3.05, F2 + 6.0                 # its rows of windows, clear of the ground climbing past it
SE = side(P[0], P[1])
walls(SE, TE, [(2.4 + 3.5 * k, z, 1.6, 1.0) for z in (e2, e1) for k in range(8)])
EA = side(P[1], P[2])
ed = (27.6, 29.6, 6.85, 9.1)
ro = (38.0, 41.4, ground(*EA.at(39.7, 0.6)) + 0.1, ground(*EA.at(39.7, 0.6)) + 3.3)
walls(EA, TE, [(s, e2, 1.5, 1.0) for s in (4, 9, 14, 19, 24, 33)], [ed, ro])
glass_doors(EA, *ed[:2], ed[2], 2.2, pairs=1, frame='white')
roll_door(EA, *ro)
box(EA, 25.4, 31.4, 0, 1.6, 9.45, 9.85, 'white', skip='K')
walls(side(P[2], P[3]), TE, [(s, e2, 1.5, 1.0) for s in (4, 9, 14, 19, 24)])
walls(side(P[3], C), TE, [(4.8, e2, 1.3, 0.9)])
walls(side(C, B_), TE, [(3.0 + 4.3 * k, TE - 2.6, 1.3, 0.9) for k in range(6)], z0=TM - 0.5)
walls(side(B_, P[0]), TE, [(4.9, e2, 1.3, 0.9)])
rim(P, TE, TE - 0.45, over=0.09, lip=0.3, mat='flat3')
for sd, spots, z in ((M, (porch - 2.4, 30.2, 33.8), g + 2.4), (EA, (26.4, 30.6), 9.1), (SE, (1.0, 28.2), F2 + 2.6)):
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
    hs = [(s, s + 1.0, z1 - 1.05, z1 - 0.3) for s in (1.0, 2.9, 5.0, 7.0)]
    holed(sd, z0, z1, hs, 'red')
    for h in hs: window(sd, *h, 1, 1, wall_mat='red', depth=0.08)
for sd in (side((x1, y0), (x1, y1)), side((x0, y1), (x0, y0))):
    face(sd, 0, sd.L, z0, z1, 'red')
    poly([(*sd.at(0, 0), z1), (*sd.at(sd.L, 0), z1), (*sd.at(sd.L / 2, 0), z2)], 'red')
o = 0.35
drop = (z2 - z1) / (ym - y0) * o
for y, pts in ((y0 - o, 1), (y1 + o, -1)):
    q = [(x0 - o, y, z1 - drop + 0.05), (x1 + o, y, z1 - drop + 0.05), (x1 + o, ym, z2 + 0.05), (x0 - o, ym, z2 + 0.05)]
    poly(q if pts > 0 else q[::-1], 'red')
    poly([(x, y_, z - 0.06) for x, y_, z in (q[::-1] if pts > 0 else q)], 'cap')

finish('meter_group', MATS, __file__, high=8.0, floor=FL)
