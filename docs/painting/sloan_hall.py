# Builds Sloan Hall (WSU, 1962) for Pullman Live (decision 0220): its true shape, painted in the storybook style.
#
# It stands on NE Spokane Street, on ground that drops two storeys from the street to the lane behind it.
# The outline is OpenStreetMap's, the ground the lidar survey's, the roofs from the aerial view, and its look
# from WSU's own classroom page (the street front, 2024) and a photo on Wikimedia Commons (the long south side):
#   - a five-storey block with blank brick ends and cream long sides, eight bays of long low windows, four
#     pairs of panes to a bay, with a flat pier between the bays, and a white roof with a big cream plant room;
#   - a low brick wing to the north, round a courtyard, with a dark roof and small rooflights;
#   - the street entrance under a thin curved canopy that sweeps up towards the pavement on round columns,
#     square lamps under it, and the building's red name board beside it;
#   - the taller brick slab and the white-roofed rooms at the north-west corner.
# The south side's lower storeys are hidden now: the Electrical and Mechanical Engineering building joins there.
#
# Estimates, not seen in a photo: the low wing's north windows, the north-west corner's walls and doors, and the
# number of small windows high on the street end.
#
# usage: blender -b --python-exit-code 1 -P sloan_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Sloan Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sloan_hall.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit, Side  # noqa: E402
from engineering_kit import Block, coping, ribbon  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('sloan_hall', GROUND, (590.51, 2.63), {
    'brick': ('brick', (0.53, 0.165, 0.09)),
    'joint': ('brick', (0.36, 0.1, 0.06)),
    'cream': ('trim', (1.0, 0.9, 0.7)),
    'pier': ('trim', (1.0, 0.95, 0.8)),
    'cap': ('trim', (0.36, 0.38, 0.38)),
    'white': ('flat_roof', (0.92, 0.9, 0.85)),
    'dark_roof': ('flat_roof', (0.2, 0.23, 0.26)),
    'concrete': ('stone', (0.5, 0.48, 0.44)),
    'canopy': ('trim', (1.0, 0.96, 0.87)),
    'frame': ('trim', (0.42, 0.44, 0.43)),
    'dark': ('trim', (0.07, 0.065, 0.06)),
    'unit': ('trim', (0.5, 0.52, 0.52)),
    'board': ('trim', (0.5, 0.11, 0.05)),
    'letters': ('trim', (1.0, 0.97, 0.9)),
    'glass': ('glass', (0.08, 0.19, 0.2)),
    'glass_dark': ('glass', (0.035, 0.1, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=62, high=11.0, low=0.8)
B = Block(K, (568.2, 43.9), 4.66)      # the tall block's south-west corner; the block runs from v = -29.5 to 0
LONG, DEEP = 59.2, 29.5
FLOOR = [0.9 + 4.1 * i for i in range(5)]
TOP, LOW = 21.4, 13.4                  # the two roofs
NORTH = -51.0                          # the low wing's north wall


def cream_side(side, floors, bays=8, base=None, top=TOP, skip=()):
    """A cream wall of ribbon windows, bay by bay, with a flat pier between each."""
    side.wall(base, top, 'cream')
    bay = side.L / bays
    for i in range(bays + 1):
        s = min(max(i * bay, 0.33), side.L - 0.33)
        a, b = side.at(s - 0.33), side.at(s + 0.33)
        g = min(K.ground(*a), K.ground(*b)) - 0.4 if base is None else base
        side.band(g, top - 0.28, 0.14, 'pier', s - 0.33, s + 0.33, top=False, bottom=False)
    for f in floors:
        for i in range(bays):
            if (f, i) not in skip:
                ribbon(side, i * bay + 0.48, (i + 1) * bay - 0.48, FLOOR[f] + 2.05, FLOOR[f] + 3.2, 4, sill='pier')


# ---- the tall block -----------------------------------------------------------------------------
north = B.side((0, -DEEP), (LONG, -DEEP), 'n')
south = B.side((0, 0), (LONG, 0), 's')
east = B.side((LONG, -DEEP), (LONG, 0), 'e')
west = B.side((0, -DEEP), (0, 0), 'w')
cream_side(north, (3, 4), base=FLOOR[2])
cream_side(south, (4,))
for s in (east, west):
    s.wall(None, TOP, 'brick')
    for i in range(1, 5):               # the joints between the brick panels
        x = s.L * i / 5
        s.quad(x - 0.05, x + 0.05, K.ground(*s.at(x)) - 0.2, TOP - 0.28, 0.02, 'joint')
for i in range(6):                      # small windows high on the street end
    s = 14.6 + i * 1.75
    east.window(s, s + 0.85, FLOOR[4] + 2.0, FLOOR[4] + 3.1, sill='cap', trim=0.08)
east.foot(0.5, 0.06, 'concrete')
for s in (north, south, east, west):
    coping(s, TOP, 'cap')
B.rect_roof(0, LONG, -DEEP, 0, TOP - 0.2, 'white')
PH = (6.0, 36.0, -23.4, -13.6)          # the plant room on the roof
ring = B.ring(*PH)
K.box(ring, TOP - 0.2, TOP + 4.4, 'cream', top='white')
for i, (a, b, f) in enumerate((((PH[0], PH[2]), (PH[1], PH[2]), 'n'), ((PH[0], PH[3]), (PH[1], PH[3]), 's'),
                              ((PH[0], PH[2]), (PH[0], PH[3]), 'w'), ((PH[1], PH[2]), (PH[1], PH[3]), 'e'))):
    s = B.side(a, b, f)
    coping(s, TOP + 4.4, 'cap', thick=0.2)
    if i < 2:
        for x in (5.0, 14.0, 23.0):
            s.quad(x, x + 2.6, TOP + 1.8, TOP + 3.5, 0.05, 'unit')
            for j in range(4):
                s.quad(x + 0.1, x + 2.5, TOP + 2.0 + j * 0.38, TOP + 2.12 + j * 0.38, 0.07, 'dark')
B.unit(40.2, -18.6, 6.8, 7.6, TOP - 0.2, TOP + 0.5, 'unit', 'cap')   # the steel deck of roof plant
for i in range(3):
    for j in range(2):
        B.unit(38.2 + i * 2.0, -20.4 + j * 3.4, 1.3, 2.2, TOP + 0.5, TOP + 1.5)
for u, v, w, d, h in ((30.0, -7.0, 1.4, 1.2, 0.9), (48.0, -21.0, 0.8, 0.8, 0.7), (17.0, -8.5, 0.6, 0.6, 1.1)):
    B.unit(u, v, w, d, TOP - 0.2, TOP + h)

# ---- the low wing round its courtyard -----------------------------------------------------------
C0, C1, CN = 17.0, 45.5, -43.0          # the courtyard: its two ends and its north wall
W0 = -0.6                               # the wing's west wall
NOTCH = (0.6, 7.0, -43.0, -DEEP)        # a lower roof at its south-west corner
n_low = B.side((14.9, NORTH), (LONG + 0.3, NORTH), 'n')
DOOR_BAY = 1
cream_side(n_low, (1, 2), bays=6, top=LOW, skip=((1, DOOR_BAY),))
e_low = B.side((LONG + 0.3, NORTH), (LONG + 0.3, -DEEP), 'e')
e_low.wall(None, LOW, 'brick')
e_low.foot(0.4, 0.06, 'concrete', 0, 14.4)
for x in (4.9, 9.8):
    e_low.quad(x - 0.05, x + 0.05, K.ground(*e_low.at(x)) - 0.2, LOW - 0.28, 0.02, 'joint')
w_low = B.side((W0, NORTH), (W0, -DEEP), 'w')
w_low.wall(None, LOW, 'brick')
coping(n_low, LOW, 'cap')
coping(e_low, LOW, 'cap')
coping(w_low, LOW, 'cap')
for u0, u1, v0, v1 in ((W0, LONG + 0.3, NORTH, CN), (NOTCH[1], C0, CN, -DEEP), (C1, LONG + 0.3, CN, -DEEP)):
    B.rect_roof(u0, u1, v0, v1, LOW - 0.2, 'dark_roof')
B.rect_roof(W0, NOTCH[1], NOTCH[2], NOTCH[3], LOW - 2.4, 'dark_roof')
for a, b, f in (((W0, CN), (NOTCH[1], CN), 's'), ((NOTCH[1], CN), (NOTCH[1], -DEEP), 'w')):
    s = B.side(a, b, f)
    s.wall(LOW - 2.4, LOW, 'cream')
    coping(s, LOW, 'pier', thick=0.2)
yard_n = B.side((C0, CN), (C1, CN), 's')
yard_w = B.side((C0, CN), (C0, -DEEP), 'e')
yard_e = B.side((C1, CN), (C1, -DEEP), 'w')
yard_s = B.side((C0, -DEEP), (C1, -DEEP), 'n')
for s in (yard_n, yard_w, yard_e):
    s.wall(None, LOW, 'cream')
    coping(s, LOW, 'pier', thick=0.2)
yard_s.wall(None, FLOOR[2], 'cream')
YB = (C1 - C0) / 4
for s in (yard_n, yard_s):
    for f in (1, 2):
        for i in range(4):
            if (s, f, i) != (yard_n, 1, 2):
                ribbon(s, i * YB + 0.45, (i + 1) * YB - 0.45, FLOOR[f] + 2.05, FLOOR[f] + 3.2, 4, sill='pier')
g = K.ground(*yard_n.at(2.5 * YB))      # the door out to the courtyard
yard_n.window(2.5 * YB - 1.0, 2.5 * YB + 1.0, g + 0.1, g + 2.4, cols=2, glass='glass_dark')
for u, v, w in ((22.0, -46.6, 1.6), (46.8, -46.0, 1.8), (52.5, -37.5, 2.9), (12.0, -37.6, 1.9), (3.6, -36.8, 1.9)):
    h = LOW - (2.4 if u < NOTCH[1] else 0.2)
    B.unit(u, v, w, w * 0.75, h, h + 0.5, 'pier', 'glass_dark')

# The door at the end of the walk across the north lawn.
d0 = 23.4 - 14.9
g = K.ground(*n_low.at(d0)) + 0.12
n_low.window(d0 - 1.05, d0 + 1.05, g, g + 2.3, cols=2, glass='glass_dark', trim=0.16)
n_low.window(d0 - 1.05, d0 + 1.05, g + 2.42, g + 2.95, cols=2, trim=0.1)
n_low.band(g + 3.1, g + 3.36, 1.5, 'canopy', d0 - 1.9, d0 + 1.9)
n_low.band(g - 1.0, g, 1.5, 'concrete', d0 - 1.7, d0 + 1.7)

# ---- the north-west corner ----------------------------------------------------------------------
LOBE = LOW - 1.1
for a, b, f in (((-0.75, -57.5), (14.9, -57.5), 'n'), ((14.9, -57.5), (14.9, NORTH), 'e'), ((-0.75, -57.5), (-0.75, NORTH), 'w')):
    s = B.side(a, b, f)
    s.wall(None, LOBE, 'brick')
    coping(s, LOBE, 'cap')
    if f == 'n':
        for i in range(2):
            ribbon(s, 1.0 + i * 7.0, 7.4 + i * 7.0, FLOOR[2] + 1.3, FLOOR[2] + 2.4, 4, sill='pier')
B.rect_roof(-0.75, 14.9, -57.5, NORTH, LOBE - 0.2, 'dark_roof')
s = B.side((W0, NORTH), (14.9, NORTH), 'n')
s.wall(LOBE - 0.2, LOW, 'cream')
coping(s, LOW, 'cap')
B.unit(8.0, -54.2, 2.2, 1.6, LOBE - 0.2, LOBE + 0.3, 'pier', 'glass_dark')
ROOMS = 12.2
for a, b, f in (((-5.4, -60.4), (-0.75, -60.4), 'n'), ((-0.75, -60.4), (-0.75, -57.5), 'e'), ((-5.4, -49.2), (-5.4, -43.4), 'w'),
                ((-5.4, -43.4), (W0, -43.4), 's')):
    s = B.side(a, b, f)
    s.wall(None, ROOMS, 'brick')
    coping(s, ROOMS, 'pier')
    if (a, f) == ((-5.4, -49.2), 'w'):  # the back doors, from the terrace by the lane
        g = K.ground(*s.at(2.9)) + 0.2
        s.window(1.9, 3.9, g, g + 2.3, cols=2, glass='glass_dark', trim=0.16)
        s.band(g + 2.7, g + 2.92, 1.4, 'canopy', 1.1, 4.7)
        s.band(g - 1.0, g, 1.3, 'concrete', 1.3, 4.5)
B.rect_roof(-5.4, -0.7, -60.4, -43.4, ROOMS - 0.2, 'white')
for a, b, f in (((-8.4, -67.4), (-5.6, -67.4), 'n'), ((-5.6, -67.4), (-5.6, -60.4), 'e'), ((-8.4, -49.2), (-5.4, -49.2), 's')):
    s = B.side(a, b, f)
    s.wall(None, ROOMS - 1.6, 'brick')
    coping(s, ROOMS - 1.6, 'pier')
B.rect_roof(-8.4, -5.4, -67.4, -49.2, ROOMS - 1.8, 'white')
s = B.side((-5.45, -60.4), (-5.45, -49.2), 'w')
s.wall(ROOMS - 1.8, ROOMS, 'cream')
SLAB = 17.0
for a, b, f in (((-10.8, -67.4), (-8.4, -67.4), 'n'), ((-8.4, -67.4), (-8.4, -49.2), 'e'), ((-10.8, -49.2), (-8.4, -49.2), 's'),
                ((-10.8, -67.4), (-10.8, -49.2), 'w')):
    s = B.side(a, b, f)
    s.wall(None if f != 'e' else ROOMS - 2.4, SLAB, 'brick')
    if f == 'e':
        s.wall(None, ROOMS - 1.6, 'brick', 0, 0.5)
    coping(s, SLAB, 'pier', deep=0.5)
    if f == 'w':
        for i in range(3):
            for h in (4.2, 8.3, 12.4):
                s.window(3.0 + i * 5.2, 4.6 + i * 5.2, h, h + 1.6, sill='pier', trim=0.1)
B.rect_roof(-10.8, -8.4, -67.4, -49.2, SLAB - 0.2, 'white')

# ---- the street entrance ------------------------------------------------------------------------
door = B.side((LONG + 0.3, -36.2), (LONG + 0.3, -29.6), 'e')
fl = K.ground(*door.at(3.0)) + 0.12
door.quad(0.1, door.L - 0.1, fl, fl + 2.95, 0.05, 'dark')
for i, (a, b) in enumerate(((0.3, 1.6), (1.8, 2.75), (2.85, 3.8), (3.9, 4.85), (5.05, 6.3))):
    door.quad(a, b, fl + (0.5 if i in (0, 4) else 0.08), fl + 2.25, 0.09, 'glass' if i != 2 else 'glass_dark')
    door.quad(a, b, fl + 2.38, fl + 2.85, 0.09, 'glass')
door.band(fl - 1.0, fl, 1.6, 'concrete', 0.0, door.L)


def sweep(t):
    """The canopy's height above the door, from the wall (0) to its tip over the pavement (1)."""
    return fl + 3.05 + 0.25 * t + 1.9 * t ** 2.1


N_SEG, V0, V1 = 7, -37.0, -28.4
for i in range(N_SEG):
    t0, t1 = i / N_SEG, (i + 1) / N_SEG
    u0, u1 = LONG + 0.3 + 9.3 * t0, LONG + 0.3 + 9.3 * t1
    a, b, c, d = B.at(u0, V0), B.at(u1, V0), B.at(u1, V1), B.at(u0, V1)
    h0, h1 = sweep(t0), sweep(t1)
    e0, e1 = h0 + 0.42 - 0.2 * t0, h1 + 0.42 - 0.2 * t1
    K.up([(*a, e0), (*b, e1), (*c, e1), (*d, e0)], 'dark_roof')
    K.down([(*a, h0), (*b, h1), (*c, h1), (*d, h0)], 'canopy')
    for p, q, f in ((a, b, -1), (d, c, 1)):
        K.poly([(*p, h0), (*q, h1), (*q, e1), (*p, e0)], 'cap', (-B.s * f, B.c * f, 0))
    if 1 <= i <= 5:                     # the square lamps under it
        for v in (-35.2, -30.2):
            m, hm = B.at((u0 + u1) / 2, v), (h0 + h1) / 2
            K.box([(m[0] - 0.17, m[1] - 0.17), (m[0] + 0.17, m[1] - 0.17), (m[0] + 0.17, m[1] + 0.17), (m[0] - 0.17, m[1] + 0.17)],
                  hm - 0.22, hm + 0.02, 'unit', top=False)
            K.down([(m[0] + x, m[1] + z, hm - 0.22) for x, z in ((-0.17, -0.17), (0.17, -0.17), (0.17, 0.17), (-0.17, 0.17))], 'lamp')
tip = B.side((LONG + 9.6, V0), (LONG + 9.6, V1), 'e')
tip.quad(0, tip.L, sweep(1), sweep(1) + 0.22, 0, 'cap')
for v in (-35.2, -30.2):
    B.post(LONG + 5.6, v, 0.2, None, sweep(5.3 / 9.3) + 0.1, 'canopy')
# The low dark wall by the steps, on the canopy's south side.
s = B.side((LONG + 1.6, -28.8), (LONG + 8.2, -28.8), 's')
r = B.ring(LONG + 1.6, LONG + 8.2, -29.0, -28.7)
K.box(r, None, max(K.ground(*p) for p in r) + 0.95, 'joint', top='concrete')

# The name board beside it, facing up and down the street.
for v, f in ((-38.62, 'n'), (-38.38, 's')):
    s = B.side((LONG + 4.0, v), (LONG + 6.1, v), f)
    g = K.ground(*s.at(1.05))
    s.quad(0, s.L, g - 0.3, g + 3.3, 0, 'dark')
    s.quad(0.1, s.L - 0.1, g + 0.18, g + 3.2, 0.03, 'board')
    for x in (1.025, 1.05, 1.075):       # drawn three times a little apart, for a bolder letter
        s.letters('Sloan', x, g + 2.42, 0.5, 0.05, 'letters', width=1.3)
        s.letters('Hall', x, g + 1.88, 0.5, 0.05, 'letters', width=1.0)
for u, f in ((LONG + 4.0, 'w'), (LONG + 6.1, 'e')):
    s = B.side((u, -38.62), (u, -38.38), f)
    s.quad(0, s.L, K.ground(*s.at(0)) - 0.3, K.ground(*B.at(LONG + 5.05, -38.5)) + 3.3, 0, 'dark')
K.up([(*p, K.ground(*B.at(LONG + 5.05, -38.5)) + 3.3) for p in B.ring(LONG + 4.0, LONG + 6.1, -38.62, -38.38)], 'dark')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
