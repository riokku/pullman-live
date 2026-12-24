# Builds SEL's SDAC building at 2454 NE Hopkins Court for Pullman Live (decision 0233): its true shape
# from its outline, the aerial view and the lidar ground, matched to photos of it.
#
# From the company's photo of the whole campus and a visitor's picture from the path to the west:
#   - two storeys: a pale upper one with one row of wide dark windows over a grey lower one, on a slope
#     that buries the lower storey at the north end;
#   - the west side's ten upper windows, the blue doors and frames below them, and the terrace with its
#     blue picnic tables;
#   - the long, low, almost flat pale roof with a thin cap.
# From the aerial view: the square plan, the south side's twelve bays, its entrance canopy, the flat-roofed
# block in front, the loading canopy and docks, the two sheds on the east walk, the north side's two canopied
# doors, the stone benches at the north-west corner, and every roof unit, rooflight and curb.
# Estimates: heights, the east and north sides (no photo shows their walls up close), and the front of the
# block on the south side.
#
# usage: python -I sdac.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "SDAC" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sdac.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(236, 234, 226)),
    'low': ('trim', rgb(158, 162, 164)),           # the grey lower storey
    'joint': ('trim', rgb(208, 207, 202)),
    'joint2': ('trim', rgb(136, 140, 144)),
    'cap': ('trim', rgb(226, 228, 228)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(222, 226, 226)),
    'canopy': ('trim', rgb(234, 234, 230)),
    'under': ('trim', rgb(200, 200, 198)),
    'frame': ('iron', rgb(48, 52, 58)),
    'blue': ('iron', rgb(44, 92, 158)),            # the blue doors and frames, and the tables
    'door': ('trim', rgb(206, 208, 206)),
    'dock': ('siding', rgb(212, 214, 212)),
    'kit': ('iron', rgb(184, 180, 172)),
    'line': ('iron', rgb(92, 96, 98)),
    'sky': ('trim', rgb(236, 242, 244)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'stone': ('trim', rgb(206, 198, 180)),
    'shed': ('siding', rgb(168, 182, 180)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
CX, CZ = 1243.25, -1968.27
FOOT[0] = -0.4
FL, UP = 1.15, 5.9                       # the two floors: the upper one is level with the ground at the north end
TOP, ROOF = UP + 5.2, UP + 4.75
MID = UP + 0.35                          # where the grey stops
B = Frame((-52.05, 33.93), -0.3)         # u runs east along the north wall, v south
LONG, DEEP = 109.5, 67.1


def m(x, z):
    return Vector((x - CX, CZ - z))


def bay_windows(side, first, step, width, n, z0, z1, cols, skip=()):
    return [(first + step * k, first + step * k + width, z0, z1) for k in range(n) if k not in skip]


def storeys(side, up, low, cols=3):
    """A side's grey lower storey and pale upper one, with their windows. `low` holds (hole, kind)."""
    lows = [h for h, _ in low]
    holed(side, ZB, MID, lows + [h for h in up if h[2] < MID], 'low', step=16)
    holed(side, MID, TOP - 0.3, up, 'wall', lifts=False, step=16)
    for k, h in enumerate(up):
        if h[3] - h[2] < 2.4 and h[2] > MID:
            window(side, *h, cols, 1, glass=['glass_dark', 'glass', 'glass_dark', 'glass_dark'][k % 4])
    for k, (h, kind) in enumerate(low):
        if kind == 'win':
            window(side, *h, cols, 1, wall_mat='low', glass='glass' if k % 3 == 1 else 'glass_dark')
        elif kind == 'blue':
            glass_doors(side, h[0], h[1], h[2], h[3] - h[2], pairs=max(1, round((h[1] - h[0]) / 2.2)), frame='blue')
        elif kind == 'door':
            solid_door(side, h[0], h[1], h[2], h[3] - h[2], 'blue')
        elif kind == 'roll':
            roll_door(side, *h)


def canopy(side, s0, s1, out, z, t=0.3):
    box(side, s0, s1, 0, out, z, z + t, 'canopy', skip='BK')
    quad(*[(*side.at(s, o), z) for s, o in ((s0, 0), (s0, out), (s1, out), (s1, 0))][::-1], 'under')


# ---- 1. the four sides ------------------------------------------------------------------------------------
WU0, WU1 = UP + 1.15, UP + 3.35
LW0, LW1 = FL + 0.95, FL + 3.1
S = B.side((0, DEEP), (LONG, DEEP))      # south
SU = bay_windows(S, 1.8, 9.13, 6.1, 12, WU0, WU1, 3)
SL = [((a, b, LW0, LW1), 'win') for i, (a, b, _, _) in enumerate(SU) if i in (0, 1, 3, 4, 5)]
SL.insert(2, ((21.4, 26.0, FL + 0.03, FL + 2.7), 'blue'))
SL += [((86.4, 89.4, FL + 0.6, FL + 3.5), 'roll'), ((90.6, 93.6, FL + 0.6, FL + 3.5), 'roll'),
       ((101.4, 104.0, FL + 0.6, FL + 3.4), 'roll'), ((105.0, 107.6, FL + 0.6, FL + 3.4), 'roll')]
storeys(S, SU, SL)
E_ = B.side((LONG, DEEP), (LONG, 0))     # east
EU = bay_windows(E_, 2.6, 6.5, 3.9, 10, WU0, WU1, 2)
EL = [((13.6, 14.7, FL + 0.03, FL + 2.2), 'door'), ((22.1, 26.0, LW0, LW1), 'win'), ((28.6, 32.5, LW0, LW1), 'win'), ((41.4, 42.5, FL + 0.1, FL + 2.25), 'door')]
storeys(E_, EU, EL, 2)
N = B.side((LONG, 0), (0, 0))            # north: only the upper storey stands clear of the bank
NU = bay_windows(N, 1.8, 9.13, 6.1, 12, WU0, WU1, 3, skip=(2, 9))
ND = [(LONG - 86.4, LONG - 83.2, UP + 0.4, UP + 3.0), (LONG - 23.0, LONG - 19.8, UP + 0.4, UP + 3.0)]
storeys(N, NU + ND, [])
for h in ND:
    glass_doors(N, h[0], h[1], h[2], h[3] - h[2], pairs=1, frame='blue')
    canopy(N, h[0] - 2.0, h[1] + 2.0, 2.3, UP + 3.35)
W = B.side((0, 0), (0, DEEP))            # west: the photo's ten windows, and the lower storey coming out of the bank
WU = bay_windows(W, 2.4, 6.45, 4.3, 10, WU0, WU1, 2)
WL = [((21.6, 25.9, LW0, LW1), 'win'), ((28.2, 30.4, FL + 0.03, FL + 2.7), 'blue'), ((34.6, 38.9, LW0, LW1), 'win'), ((41.1, 45.4, LW0, LW1), 'win'),
      ((47.6, 49.8, FL + 0.03, FL + 2.7), 'blue'), ((54.0, 58.3, LW0, LW1), 'win'), ((60.4, 64.7, LW0, LW1), 'win')]
storeys(W, WU, WL, 2)
for sd, ups, lows, every in ((S, SU, SL, 9.13), (E_, EU, EL, 6.5), (N, NU + ND, [], 9.13), (W, WU, WL, 6.45)):
    off = 0.27 if every > 9 else 1.15
    n = int((sd.L - off) / every)
    joints(sd, MID + 0.02, TOP - 0.35, every, skip=ups, s0=off, s1=off + n * every)
    face(sd, 0, sd.L, MID - 0.05, MID + 0.09, 'joint2', 0.03)

# ---- 2. the south side's canopy, block and docks --------------------------------------------------------------
canopy(S, 19.4, 28.6, 3.4, FL + 3.1, 0.4)
for s in (19.9, 28.1):
    tube(S.at(s, 3.0), 0.12, 0.2, FL + 3.1, 'canopy', n=8, top=False)
BK = B.side((53.9, DEEP + 6.4), (81.6, DEEP + 6.4))
BT = FL + 4.3
BH = [((2.0, 4.2, FL + 0.03, FL + 2.7), 'blue'), ((6.4, 10.4, LW0, LW1), 'win'), ((12.4, 16.4, LW0, LW1), 'win'), ((18.4, 22.4, LW0, LW1), 'win'), ((24.6, 25.7, FL + 0.03, FL + 2.2), 'door')]
holed(BK, ZB, BT - 0.3, [h for h, _ in BH], 'low')
for h, kind in BH:
    if kind == 'win': window(BK, *h, 3, 1, wall_mat='low', glass='glass_dark')
    elif kind == 'blue': glass_doors(BK, h[0], h[1], h[2], h[3] - h[2], pairs=1, frame='blue')
    else: solid_door(BK, h[0], h[1], h[2], h[3] - h[2], 'blue')
for a, b in (((53.9, DEEP), (53.9, DEEP + 6.4)), ((81.6, DEEP + 6.4), (81.6, DEEP))):
    holed(B.side(a, b), ZB, BT - 0.3, (), 'low')
rim([B.at(53.9, DEEP), B.at(53.9, DEEP + 6.4), B.at(81.6, DEEP + 6.4), B.at(81.6, DEEP)], BT, BT - 0.4, back='low')
for s in (57.4, 62.0, 70.8):                             # its small roof fans
    vent(S.at(s, 2.6), BT - 0.4, 0.9, 0.28)
canopy(S, 81.8, 100.3, 3.9, FL + 4.15, 0.45)              # over the loading doors
canopy(S, 100.9, 108.2, 1.3, FL + 3.75, 0.25)
box(S, 85.4, 94.6, 0, 1.0, ZB, FL + 0.55, 'concrete', skip='KB')
box(S, 100.9, 108.2, 0, 0.9, ZB, FL + 0.55, 'concrete', skip='KB')
for s in (86.4, 89.4, 90.6, 93.6):
    box(S, s - 0.15, s + 0.15, 0, 0.5, FL + 0.6, FL + 3.7, 'line', skip='KB')
for x, z in ((1282.6, -1928.6), (1286.2, -1928.6)):       # the two trailers' ramps
    sd = Side(m(x - 1.1, z), m(x + 1.1, z))
    p = sd.at(1.1)
    g = ground(p.x, p.y)
    box(sd, 0, 2.2, -4.6, 4.2, g - 0.5, g + 0.75, 'line', skip='B')

# ---- 3. what stands outside: the sheds, the blue tables, the stone benches ----------------------------------------
for z in (-1953.0, -1944.6):                              # the two sheds on the east walk
    c = m(1305.6, z)
    g = ground(c.x, c.y)
    sd = Side(c + Vector((-2.85, -3.9)), c + Vector((2.85, -3.9)))
    box(sd, 0, 5.7, -7.8, 0, g - 0.6, g + 2.7, 'shed', skip='TB')
    for f, a in ((sd, 1), (Side(sd.at(5.7, -7.8), sd.at(0, -7.8)), -1)):
        poly([(*f.at(0), g + 2.7), (*f.at(5.7), g + 2.7), (*f.at(2.85), g + 3.4)], 'shed')
    for a, b in ((-0.15, 2.85), (5.85, 2.85)):
        q = [(*sd.at(a, 0.15), g + 2.66), (*sd.at(b, 0.15), g + 3.44), (*sd.at(b, -7.95), g + 3.44), (*sd.at(a, -7.95), g + 2.66)]
        quad(*(q if a > b else q[::-1])[::-1], 'canopy')
    face(sd, 1.2, 4.5, g + 0.05, g + 2.4, 'dock', 0.03)
for i, z in enumerate((-1955.0, -1951.4, -1947.8, -1944.2)):     # the blue picnic tables on the terrace
    c = m(1183.6, z)
    g = ground(c.x, c.y) + 0.25
    sd = Side(c + Vector((-0.95, 0)), c + Vector((0.95, 0)))
    box(sd, 0, 1.9, -0.4, 0.4, g + 0.68, g + 0.75, 'blue')
    for o in (-0.95, 0.67):
        box(sd, 0, 1.9, o, o + 0.28, g + 0.4, g + 0.46, 'blue')
    for s in (0.25, 1.6):
        box(sd, s, s + 0.08, -0.85, 0.85, g - 0.2, g + 0.66, 'blue', skip='BT')
for x, z, a in ((1181.6, -2002.8, 45), (1180.2, -1998.9, 80), (1181.2, -1994.9, 100), (1176.2, -1990.6, 30)):     # the stone benches in a curve
    c = m(x, z)
    d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a))))
    sd = Side(c - d * 1.5, c + d * 1.5)
    g = min(ground(*sd.at(s)) for s in (0, 1.5, 3))
    box(sd, 0, 3.0, -0.45, 0.45, g - 0.4, g + 0.75, 'stone', skip='B')

# ---- 4. the roof -----------------------------------------------------------------------------------------------
rim([B.at(0, 0), B.at(0, DEEP), B.at(LONG, DEEP), B.at(LONG, 0)], TOP, ROOF, w=0.35, over=0.12)
LX, LZ = 1.5, 4.2                        # how far the aerial photo leans the roof


def spot(px, py):
    return B.back(m(1180 + (px - 102) / 11.1 + LX, -2020 + (py - 223) / 11.1 + LZ))


for px, py, w, d, h in ((480, 558, 3.0, 7.8, 2.4), (478, 733, 3.0, 7.8, 2.4), (476, 933, 3.0, 7.8, 2.4), (556, 1082, 8.2, 3.2, 2.4),
                        (965, 448, 2.4, 4.4, 1.7), (985, 508, 4.4, 2.6, 1.7), (985, 555, 4.4, 2.6, 1.7), (995, 798, 4.0, 2.9, 1.7), (992, 858, 4.0, 2.7, 1.7),
                        (1117, 440, 2.8, 2.6, 1.5), (1117, 530, 2.6, 4.2, 1.7), (1115, 680, 2.6, 4.2, 1.7), (1115, 828, 2.6, 4.2, 1.7), (1113, 978, 2.6, 4.2, 1.7), (1364, 978, 2.6, 4.2, 1.7),
                        (349, 720, 2.2, 2.2, 1.2)):
    u, v = spot(px, py)
    plant(B, u, v, w, d, ROOF, h)
for px in (763, 1040, 1318):             # the nine rooflights
    for py in (500, 755, 1010):
        u, v = spot(px, py)
        skylight(B, u, v, ROOF, 1.9, 4.2)
        for j in (-1, 1):
            quad(*[(*B.at(u + a, v + j * 0.7 + b), ROOF + 0.23) for a, b in ((-0.9, 0.05), (0.9, 0.05), (0.9, -0.05), (-0.9, -0.05))], 'line')
for px, py in ((732, 526), (1066, 466), (1262, 518), (712, 820), (893, 768), (935, 768), (888, 880), (1372, 870), (394, 748), (1044, 972), (1046, 602)):
    vent(B.at(*spot(px, py)), ROOF, 1.0, 0.24)
for a, b in (((518, 505), (518, 1005)), ((518, 1008), (626, 1008)), ((626, 1008), (626, 1100)), ((523, 716), (1097, 716)), ((971, 585), (971, 780)), ((1097, 430), (1097, 1010)), ((1137, 965), (1340, 965))):     # the walkway pads between the units
    sd = B.side(spot(*a), spot(*b))
    n = max(1, math.ceil(sd.L / 16))
    for i in range(n):
        s0, s1 = sd.L * i / n, sd.L * (i + 1) / n
        poly([(*sd.at(s, o), ROOF + 0.05) for s, o in ((s0, 0.3), (s1, 0.3), (s1, -0.3), (s0, -0.3))], 'cap2')

finish('sdac', MATS, __file__, high=9.0, floor=0.3)
