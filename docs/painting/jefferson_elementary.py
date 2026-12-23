# Builds Jefferson Elementary School for Pullman Live from photos (decision 0215), painted in the storybook style.
#
# The school on Northwest Bryant Street. Its plan is OpenStreetMap's outline cut up along the roof ridges
# in the aerial view, with the north wing drawn at its present length (the aerial view shows it about
# 10 m longer at each end, under paler shingles, than the map's outline); its front follows the school
# district's photo:
#   - one storey of brick under big brown-grey shingled gable roofs that all run into one another;
#   - a deep porch along the front on square brick pillars, a white edge board and gutter above;
#   - the white triangle over the front doors, with its arched window, and the white-framed glass doors
#     against a dark red brick wall;
#   - white skylights along the ridges, and the service yard behind.
# The photo shows only the front: the other sides' windows are estimates. Heights are worked out from the photo.
#
# usage: blender -b --python-exit-code 1 -P jefferson_elementary.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -309.63,-1062.42 --grid 5 --margin 15
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/jefferson_elementary.glb
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
from school_parts import School, Side

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
MATS = {  # key: (tile, colour, linear)
    'brick': ('brick', (0.42, 0.25, 0.2)),          # the rosy brown brick of the pillars and walls
    'red': ('brick', (0.27, 0.085, 0.07)),          # the dark red wall inside the porch
    'foot': ('stone', (0.36, 0.33, 0.3)),
    'shingle': ('shingle', (0.27, 0.245, 0.22)),
    'shingle_new': ('shingle', (0.37, 0.345, 0.31)),   # the paler shingles on the north wing's ends
    'white': ('trim', (0.76, 0.76, 0.74)),
    'soffit': ('trim', (0.5, 0.48, 0.44)),
    'frame': ('trim', (0.72, 0.73, 0.72)),
    'metal': ('siding', (0.55, 0.57, 0.58)),
    'glass': ('glass', (0.07, 0.18, 0.21)),
    'glass_dark': ('glass', (0.045, 0.1, 0.13)),
    'glass_pale': ('glass', (0.5, 0.56, 0.55)),
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}
S = School('jefferson_elementary', GROUND, MATS, 1150)
LOW, HIGH = 0.2, 1.5           # the floors of the front part and, up the slope, the north wing
SKIN = ('shingle', 'white', 'soffit')


def windows(side, places, floor, w=3.0, lights=3, h=1.75):
    """Classroom windows with white frames and a pale sill, at shares along a wall."""
    for m in places:
        s = m * side.L
        z0 = max(floor + 0.85, S.highest(side, s - w / 2, s + w / 2) + 0.5)
        S.window(side, s - w / 2, s + w / 2, z0, floor + 0.85 + h, lights, rows=(z0 + 0.5,), sill='foot')


def entry(side, m, w=1.9, h=2.35, leaves=2):
    g = S.highest(side, m - w / 2, m + w / 2) + 0.03
    S.door(side, m - w / 2, m + w / 2, g, g + h, leaves)


def brick(side, top, floor):
    S.wall(side, top, 'brick', base='foot', base_top=floor + 0.55)
    S.slab(side, 0, side.L, 0, 0.07, floor + 0.55, floor + 0.65, 'white', skip='ULR')


# ---- 1. the north wing, long and up the slope -------------------------------------------------------------
W, E, N0, N1 = -46.6, 43.2, 24.2, 49.6
MID, HALF = (N0 + N1) / 2, (N1 - N0) / 2
EH, RH = HIGH + 3.2, HIGH + 8.4
for a, b, places, doors in (((E, N1), (W, N1), (0.05, 0.12, 0.19, 0.29, 0.36, 0.43, 0.5, 0.57, 0.66, 0.73, 0.8, 0.88, 0.95), (0.245, 0.615)),
                            ((W, N0), (-11, N0), (0.1, 0.36, 0.62, 0.88), (0.49,)), ((9.5, N0), (E, N0), (0.12, 0.38, 0.64, 0.88), (0.51,)),
                            ((W, N1), (W, N0), (0.25, 0.75), (0.5,)), ((E, N0), (E, N1), (0.25, 0.75), (0.5,))):
    side = Side(a, b)
    brick(side, EH - 0.05, HIGH)
    windows(side, places, HIGH)
    for d in doors:
        entry(side, d * side.L)
for x0, x1, mat, ends in ((W, -35.5, 'shingle_new', (True, False)), (-35.5, 33.8, 'shingle', (False, False)), (33.8, E, 'shingle_new', (False, True))):
    S.gable((x0, MID), (x1, MID), HALF, EH, RH, mat, 'white', 'soffit', wall='brick', ends=ends)
for x in (-20.2, 23.6):         # shallow bays under the north eaves, and the skylights
    bay = Side((x + 5, N1), (x - 5, N1))
    S.slab(bay, 0, bay.L, 0, 1.0, -0.5, EH - 0.3, 'brick', skip='U')
    windows(Side(bay.at(0, 1.0), bay.at(bay.L, 1.0)), (0.27, 0.73), HIGH)


def skylight(c, along, w=5.2, d=2.6, z=0.0):
    """A white box astride a ridge with milky glass on top."""
    S.turned_box(c, along, w, d, z - 0.9, z + 0.45, 'white')
    t = Vector(along).normalized()
    n = Vector((t.y, -t.x))
    c = Vector(c)
    S.poly([(*(c + t * a * (w / 2 - 0.25) + n * b * (d / 2 - 0.25)), z + 0.47) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))], 'glass_pale')


for x in (-23.5, 19.6):
    skylight((x, MID), (1, 0), z=RH)

# ---- 2. the middle: the spine from the north wing to the front --------------------------------------------
EL, RL = LOW + 3.3, LOW + 8.7
SX0, SX1 = -9.9, 9.9
for a, b, places, doors in (((SX0, N0), (SX0, 10.9), (0.3, 0.72), ()), ((SX1, -2.0), (SX1, N0), (0.18, 0.42, 0.84), (0.63,))):
    side = Side(a, b)
    brick(side, EL + 0.4, LOW + 0.9)
    windows(side, places, LOW + 0.9, h=1.6)
    for d in doors:
        entry(side, d * side.L)
S.gable((0, MID), (0, -20.5), 9.9, EL + 0.4, RL, *SKIN, ends=(False, False))
skylight((0, 9.5), (0, 1), z=RL)

# ---- 3. the west wing (gym and kitchen) and the south-east wing (classrooms) -------------------------------
WS, WN = -21.8, 10.9
gym = [Side((-31.2, WN), (-52.9, WN)), Side((-52.9, WN), (-53.3, WS)), Side((-53.3, WS), (-31.2, WS))]
for side in gym:
    brick(side, EL + 1.0, LOW)
S.gable((-53.1, (WS + WN) / 2), (-31.2, (WS + WN) / 2), (WN - WS) / 2, EL + 1.0, RL + 1.1, *SKIN, wall='brick')
for m in (0.2, 0.5, 0.8):
    windows(gym[1], (m,), LOW + 1.2, w=3.4)
windows(gym[2], (0.3, 0.7), LOW + 0.3, w=3.2)
entry(gym[2], 1.6, w=1.8)
entry(gym[0], 6.0, w=2.6, h=2.8)
kitchen = Side((SX0, WN), (-31.2, WN))
brick(kitchen, EL, LOW)
windows(kitchen, (0.18, 0.4), LOW)
entry(kitchen, kitchen.L * 0.62)
S.gable((-31.2, (WS + WN) / 2), (0, (WS + WN) / 2), (WN - WS) / 2, EL, RL, *SKIN, ends=(False, False), out=0.7)
S.box(-25.0, -19.5, WN, WN + 7.0, -0.4, 2.6, 'metal', skip='U')    # the covered link out to the service yard
ES, EN = -30.9, -5.4
for a, b, places, doors in (((48.2, EN), (12, EN), (0.12, 0.34, 0.56, 0.78), (0.23,)), ((48.2, ES), (48.2, EN), (0.25, 0.75), (0.5,)),
                            ((13.9, ES), (48.2, ES), (0.11, 0.33, 0.6, 0.86), (0.46, 0.73))):
    side = Side(a, b)
    brick(side, EL - 0.05, LOW)
    windows(side, places, LOW)
    for d in doors:
        entry(side, d * side.L)
S.gable((48.2, (ES + EN) / 2), (0, (ES + EN) / 2), (EN - ES) / 2, EL, RL - 0.6, *SKIN, wall='brick', ends=(True, False))
skylight((31.8, (ES + EN) / 2), (1, 0), z=RL - 0.6)

# ---- 4. the front: the porch round the corner on its brick pillars ------------------------------------------
P0, P1, P2, P3 = (-19.4, WS), (-18.67, -25.02), (-7.37, -35.42), (13.73, -35.82)
porch_a, slant, porch_b = Side((-31.2, WS), P0), Side(P1, P2), Side(P2, P3)
DEPTH = 4.2
back = [Side((-31.2, WS + 2.6), (-17.0, WS + 2.6)), Side((-17.0, WS + 2.6), (-5.9, -30.4)), Side((-5.9, -30.4), (13.9, -30.9))]
for side in back:
    S.wall(side, EL, 'red', base='foot', base_top=LOW + 0.3)
windows(back[0], (0.3, 0.7), LOW, w=2.6)
windows(back[2], (0.2, 0.42, 0.64, 0.86), LOW, w=2.8)


# The slanting front's roof and the straight one meet along a hip; both climb to the spine's south end.
PEAK = Vector((0, -20.5))
RISE = RL - EL
low = EL - 0.25
eave = [Vector((-19.6, WS - 0.7)), slant.at(-0.35, 0.7), slant.at(slant.L + 0.27, 0.7), porch_b.at(porch_b.L + 0.6, 0.7), Vector((14.4, ES + 0.4))]
tops = [Vector((-13.0, -12.0)), PEAK, PEAK, Vector((4.0, -19.0)), Vector((6.0, -18.2))]
heights = [EL + RISE * 0.6, RL, RL, RL - 0.6, RL - 0.6]
for i in range(4):
    pts = [(*eave[i], low), (*eave[i + 1], low), (*tops[i + 1], heights[i + 1]), (*tops[i], heights[i])]
    if (tops[i] - tops[i + 1]).length < 0.01:
        pts = pts[:3]
    S.poly(pts, 'shingle')
    S.poly([(*eave[i], low - 0.4), (*eave[i + 1], low - 0.4), (*eave[i + 1], low), (*eave[i], low)], 'white')
# Behind its top edge, the slopes that join it to the ridges of the wings.
S.poly([(*PEAK, RL), (0, (WS + WN) / 2, RL), (*tops[0], heights[0])], 'shingle')
S.poly([(*PEAK, RL), (*tops[3], heights[3]), (*tops[4], heights[4]), (0, -18.2, RL)], 'shingle')
S.flat([eave[0], eave[1], eave[2], eave[3], eave[4], (13.9, -30.2), (-5.8, -30), (-16.5, WS + 2.9), (-31.2, WS + 2.9), (-31.2, WS - 0.7)], low - 0.38, 'soffit')


def pillar(p, t, w=0.95):
    g = S.ground(*p)
    S.turned_box(p, t, w, w, g - 0.6, EL - 0.6, 'brick')
    S.turned_box(p, t, w + 0.16, w + 0.16, g - 0.6, g + 0.28, 'foot')


for k in range(4):
    pillar(porch_a.at(1.0 + k * 3.45, -0.2), porch_a.t, 0.85)
DOOR = slant.L * 0.55          # the middle of the front doors and their white triangle
for s in (0.2, DOOR - 3.3, DOOR + 3.3, slant.L - 0.2):
    pillar(slant.at(s, -0.25), slant.t)
for s in (4.6, 9.4, 14.2, 19.0, 20.6):
    pillar(porch_b.at(s, -0.25), porch_b.t)
g = max(S.highest(back[1], 4, 11), 0.1) + 0.03
wall = back[1]
m = (slant.at(DOOR) - wall.a).dot(wall.t)
S.panel(wall, m - 2.9, m + 2.9, g - 0.3, g + 3.0, 0.03, 'frame')
S.door(wall, m - 1.75, m + 0.35, g, g + 2.25, frame='white')
S.window(wall, m - 1.75, m + 0.35, g + 2.4, g + 2.85, 2, out=0.04, glass='glass')
S.window(wall, m + 0.6, m + 2.7, g + 0.35, g + 2.85, 2, rows=(g + 1.1, g + 1.9), out=0.04, glass='glass')
S.window(wall, m - 2.75, m - 2.05, g + 0.35, g + 2.85, 1, rows=(g + 1.1, g + 1.9), out=0.04, glass='glass')
windows(wall, (0.13, 0.9), LOW, w=1.8, lights=2)

# The white triangle over the doors: its own small roof, thick white edges, and the arched window.
HW, TIP = 3.9, 3.0
face = 0.72
zb = low - 0.05
t0, t1, tip = slant.at(DOOR - HW, face), slant.at(DOOR + HW, face), slant.at(DOOR, face)
S.poly([(*t0, zb), (*t1, zb), (*tip, zb + TIP)], 'white')
reach = TIP / (RISE / 13.0) * 1.02       # how far back its ridge runs into the big slope
end = slant.at(DOOR, face - min(reach, 12.0))
for a, sgn in ((t0, 1), (t1, -1)):
    o = slant.at(DOOR - sgn * (HW + 0.45), face + 0.45)
    u = slant.at(DOOR, face + 0.45)
    zo, zu = zb - 0.35 + 0.1, zb + TIP + 0.1
    S.poly([(*u, zu), (*o, zo), (*end, zu)][::-sgn], 'shingle')
    edge = [(*o, zo - 0.45), (*u, zu - 0.55), (*u, zu), (*o, zo)]
    S.poly(edge if sgn > 0 else edge[::-1], 'white')
    S.poly([(*o, zo - 0.45), (*slant.at(DOOR - sgn * (HW + 0.45), face), zo - 0.45), (*slant.at(DOOR, face), zu - 0.55), (*u, zu - 0.55)][::-sgn], 'white')
arc = [(1.95 * math.cos(math.pi * k / 10), 1.62 * math.sin(math.pi * k / 10)) for k in range(11)]
S.poly([(*slant.at(DOOR + x, face + 0.03), zb + 0.18 + y) for x, y in ((-2.45, 0), (2.45, 0), (1.3, 0.98), (0, 2.02), (-1.3, 0.98))], 'glass')
for (x0, y0), (x1, y1) in zip(arc, arc[1:]):          # the arch and its bars
    p = lambda x, y, k: (*slant.at(DOOR + x * k, face + 0.06), zb + 0.18 + y * k)
    S.poly([p(x0, y0, 0.84), p(x0, y0, 0.93), p(x1, y1, 0.93), p(x1, y1, 0.84)][::-1], 'white')
for x in (-1.3, -0.65, 0, 0.65, 1.3):
    S.panel(slant, DOOR + x - 0.05, DOOR + x + 0.05, zb + 0.18, zb + 0.18 + 1.95 * (1 - abs(x) / 2.45), face + 0.06, 'white')
S.panel(slant, DOOR - 1.9, DOOR + 1.9, zb + 0.72, zb + 0.82, face + 0.06, 'white')
for s in (DOOR - 1.6, DOOR + 1.6):         # lights in the porch
    p = slant.at(s, -2.0)
    S.poly([(p.x + a, p.y + b, low - 0.42) for a, b in ((-0.25, 0.25), (0.25, 0.25), (0.25, -0.25), (-0.25, -0.25))], 'lamp')

# ---- 5. on the roofs ----------------------------------------------------------------------------------------------
at_slope = lambda y: RL - (RL - EL) * abs(y - (WS + WN) / 2) / ((WN - WS) / 2)
for x, y, w, h in ((-28.5, 7.0, 0.5, 1.0), (-28.7, 3.5, 0.5, 1.0), (-26.2, 1.0, 0.5, 0.8), (-12.0, 4.4, 0.6, 0.9), (-28.2, -4.5, 0.5, 0.8)):
    S.turned_box((x, y), (1, 0), w, w, at_slope(y) - 0.6, at_slope(y) + h, 'metal')
S.turned_box((-26.0, 5.6), (1, 0), 2.6, 2.6, at_slope(5.6) - 1.2, at_slope(5.6) + 0.9, 'metal')

S.finish(OUT_BLEND, OUT_GLB, 6.0)
