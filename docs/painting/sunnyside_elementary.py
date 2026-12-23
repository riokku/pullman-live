# Builds Sunnyside Elementary School for Pullman Live from photos (decision 0215), painted in the storybook style.
#
# The school on Southwest Shirley Street. Its plan is OpenStreetMap's outline cut up along the roofs in
# the aerial view; its north front follows the school district's photo:
#   - low tan walls with a grey block foot, under grey shingled hipped roofs with cream edge boards and
#     cut-off corners;
#   - on the north-east block a wide window between two groups of three; the entrance set back between
#     that block and the long north-west one, under two flat-roofed towers;
#   - dark shingled walls standing up out of the roofs round the flat white ones, the library behind the
#     front block and the tall tan gym at the back;
#   - the dark sign board and the flagpole on the front lawn, and the entry garden on the east side.
# The photo shows only the north front: the other sides' windows are estimates, apart from the four over
# the south playground, which show in the aerial view. Heights are worked out from the photo.
#
# usage: blender -b --python-exit-code 1 -P sunnyside_elementary.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -856.49,414.34 --grid 5 --margin 45
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sunnyside_elementary.glb
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
from school_parts import School, Side

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
MATS = {  # key: (tile, colour, linear)
    'tan': ('trim', (0.6, 0.4, 0.2)),
    'block': ('stone', (0.24, 0.235, 0.24)),        # the grey block foot
    'shingle': ('shingle', (0.2, 0.2, 0.205)),
    'dark': ('shingle', (0.125, 0.115, 0.115)),      # the dark walls above the roofs
    'cream': ('trim', (0.66, 0.6, 0.44)),           # edge boards
    'soffit': ('trim', (0.4, 0.34, 0.24)),
    'white': ('trim', (0.7, 0.7, 0.68)),
    'roof': ('flat_roof', (0.68, 0.69, 0.68)),
    'metal': ('siding', (0.5, 0.52, 0.53)),
    'frame': ('trim', (0.7, 0.68, 0.6)),
    'glass': ('glass', (0.06, 0.19, 0.18)),
    'glass_dark': ('glass', (0.04, 0.1, 0.11)),
    'door': ('glass', (0.03, 0.07, 0.09)),
    'sign': ('trim', (0.05, 0.075, 0.065)),
    'post': ('iron', (0.42, 0.43, 0.44)),
    'flag_red': ('trim', (0.4, 0.03, 0.04)),
    'flag_blue': ('trim', (0.03, 0.09, 0.3)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}
S = School('sunnyside_elementary', GROUND, MATS, 425)
FLOOR, EAVE, PITCH = 0.45, 3.9, 0.34
FOOT = FLOOR + 1.15
SKIN = ('shingle', 'cream', 'soffit')


def group(side, m, n, w=1.05, gap=0.42, z0=FLOOR + 1.3, z1=FLOOR + 2.65):
    """A group of n upright windows round the middle m, each with a low bar, as on the front."""
    for k in range(n):
        s = m + (k - (n - 1) / 2) * (w + gap)
        S.window(side, s - w / 2, s + w / 2, z0, z1, 1, rows=(z0 + 0.42,), sill='cream')


def wide(side, m, w=2.3, z0=FLOOR + 1.3, z1=FLOOR + 2.65):
    S.window(side, m - w / 2, m + w / 2, z0, z1, 3, rows=(z0 + 0.42,), sill='cream')


def entry(side, m, w=2.0, h=2.45, leaves=2, transom=0.0):
    g = max(S.highest(side, m - w / 2, m + w / 2) + 0.03, FLOOR - 0.3)
    S.door(side, m - w / 2, m + w / 2, g, g + h, leaves)
    if transom:
        S.window(side, m - w / 2, m + w / 2, g + h + 0.2, g + h + transom, leaves)


# ---- 1. the low walls, all the way round (anticlockwise) --------------------------------------------------
RING = [(-0.6, -24.86), (10.5, -25.46), (10, -37.06), (33.8, -36.86), (34, -33.36), (39.7, -33.36), (39.5, -16.86), (35.4, -16.06),
        (35.8, -6.56), (36, 11.14), (33, 14.54), (27.6, 14.34), (27.6, 23.94), (25.2, 26.54), (5.49, 26.14), (4.09, 23.34), (3.49, 16.44),
        (-3.7, 16.24), (-3.7, 32.04), (-7.4, 35.34), (-45.7, 35.94), (-49.7, 31.44), (-48.9, 14.54), (-55.7, 14.54), (-58.6, 10.94),
        (-58.4, -38.06), (-33.8, -38.26), (-34.2, -20.56), (-0.6, -20.16)]
sides = [Side(RING[i], RING[(i + 1) % len(RING)]) for i in range(len(RING))]
GYM = (1, 2, 3, 4, 5, 6, 7)      # these walls belong to the taller rooms at the back
for i, side in enumerate(sides):
    if i not in GYM:
        S.wall(side, EAVE - 0.03, 'tan', base='block', base_top=FOOT)
        S.slab(side, 0, side.L, 0, 0.06, FOOT, FOOT + 0.1, 'cream', skip='ULR')
north_east, north_west = sides[13], sides[19]
group(north_east, north_east.L * 0.32, 3)
wide(north_east, north_east.L * 0.55)
group(north_east, north_east.L * 0.79, 3)
for m in (0.1, 0.27, 0.44, 0.61, 0.78, 0.92):
    group(north_west, north_west.L * m, 3 if m not in (0.44, 0.92) else 2)
group(sides[11], sides[11].L * 0.5, 3)
group(sides[18], sides[18].L * 0.35, 3)
group(sides[15], sides[15].L * 0.45, 2)
for m in (0.3, 0.75):
    group(sides[8], sides[8].L * m, 3)
group(sides[21], sides[21].L * 0.5, 3)
for m in (0.12, 0.3, 0.5, 0.88):
    group(sides[24], sides[24].L * m, 3)
entry(sides[24], sides[24].L * 0.69)
for m in (0.2, 0.75):
    wide(sides[25], sides[25].L * m, 3.0)
entry(sides[25], sides[25].L * 0.48)
for m in (0.18, 0.4, 0.62, 0.84):              # the four windows over the south playground
    wide(sides[27], sides[27].L * m, 3.2)
entry(sides[27], sides[27].L * 0.5)
group(sides[26], sides[26].L * 0.4, 2)
entry(sides[28], 1.9, w=1.2, leaves=1)

# ---- 2. the shingled roofs --------------------------------------------------------------------------------
for ring, rise in (([(-49.4, 2), (-3.7, 2), (-3.7, 32.04), (-7.4, 35.34), (-45.7, 35.94), (-49.7, 31.44)], 3.1),
                   ([(-58.45, -8), (-28, -8), (-28, 14.5), (-55.7, 14.54), (-58.6, 10.94)], 2.4),
                   ([(3.4, -8), (27.6, -8), (27.6, 23.94), (25.2, 26.54), (5.49, 26.14), (4.0, 23.34)], 3.1),
                   ([(12, -6.56), (35.8, -6.56), (36, 11.14), (33, 14.54), (12, 14.4)], 2.6),
                   ([(-20, -9), (12, -9), (12, 13.6), (-20, 13.6)], 3.1)):
    S.hip(ring, EAVE, PITCH, rise, 0.9, *SKIN)
TOP = EAVE + 3.1
S.box(-40.8, -17.6, 24.2, 26.0, TOP - 0.4, TOP + 0.55, 'metal')     # the long vents along the ridges
S.box(-10.5, 3.0, 2.6, 4.4, TOP - 0.6, TOP + 0.35, 'metal')


def monitor(x0, x1, y0, y1, z0, z1, mat='dark', cap='cream'):
    """A room standing up out of the roofs, its flat white roof inside a low parapet."""
    ring = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4):
        side = Side(ring[i], ring[(i + 1) % 4])
        S.panel(side, 0, side.L, z0, z1, 0, mat)
        S.coping(side, z1, cap, h=0.28, back=0.35, inside=z1 - 0.4)
    S.flat(ring, z1 - 0.4, 'roof')


# ---- 3. the flat white roofs behind them -------------------------------------------------------------------
monitor(-39.4, -17.4, -8, 13.5, EAVE, 8.0)
monitor(4.2, 22.0, -6.2, 11.0, EAVE, 9.2)
BAND = 5.0
for ring in ([(-58.4, -20.4), (-0.6, -20.16), (-0.6, -24.86), (9.9, -25.4), (9.0, -7), (-58.4, -7)],
             [(-58.4, -38.06), (-33.8, -38.26), (-34.2, -20.0), (-58.4, -20.0)]):
    S.flat(ring, BAND - 0.35, 'roof')
for i in (24, 25, 26, 27, 28, 0):
    side = sides[i]
    s1 = 31.2 if i == 24 else side.L
    s0 = side.L - s1 if i == 24 else 0
    S.panel(side, s0, side.L, EAVE - 0.03, BAND, 0, 'tan')
    lift = Side(side.at(s0), side.b)
    S.coping(lift, BAND, 'cream', h=0.45, inside=BAND - 0.35)
back = Side((-0.6, -7), (-58.4, -7))
S.panel(back, 0, back.L, EAVE, BAND + 0.02, 0, 'dark')
S.coping(back, BAND + 0.02, 'cream', h=0.2, inside=BAND - 0.35)

# The gym: tall tan walls, high windows and a flat white roof; the stores beside it.
GY = [(10.2, -37.0), (33.9, -36.9), (32.2, -5.9), (8.6, -6.6)]
for i in range(4):
    side = Side(GY[i], GY[(i + 1) % 4])
    S.wall(side, 9.8, 'tan', base='block', base_top=FOOT + 1.0)
    S.slab(side, 0, side.L, 0, 0.08, 7.0, 7.25, 'cream', skip='LR')
    S.coping(side, 10.1, 'cream', h=0.45, inside=9.6)
S.flat(GY, 9.6, 'roof')
gym_south = Side(GY[0], GY[1])
for m in (0.12, 0.88):
    entry(gym_south, gym_south.L * m)
    S.slab(gym_south, gym_south.L * m - 1.6, gym_south.L * m + 1.6, 0, 1.3, 3.3, 3.55, 'metal')
for m in (0.32, 0.5, 0.68):
    S.window(gym_south, gym_south.L * m - 1.3, gym_south.L * m + 1.3, 7.7, 9.0, 3)
stores = [(33.4, -33.4), (39.7, -33.36), (39.5, -16.9), (32.6, -16.4)]
for i in range(4):
    side = Side(stores[i], stores[(i + 1) % 4])
    S.wall(side, 4.3, 'tan', base='block', base_top=FOOT)
    S.coping(side, 4.6, 'cream', h=0.4, inside=4.2)
S.flat(stores, 4.2, 'roof')
entry(Side(stores[1], stores[2]), 4, w=1.8)
garden = [(35.4, -16.4), (39.6, -16.8), (39.4, -7.4)]     # the entry garden's low walls and white gateway
for a, b in zip(garden, garden[1:]):
    side = Side(a, b)
    S.wall(side, 1.5, 'block')
    rear = Side(side.at(side.L, -0.3), side.at(0, -0.3))
    S.wall(rear, 1.5, 'block')
    S.slab(side, -0.1, side.L + 0.1, -0.4, 0.1, 1.5, 1.62, 'cream', skip='U')
for x in (35.9, 39.1):
    S.box(x - 0.25, x + 0.25, -7.4, -6.9, -0.6, 3.1, 'white')
S.box(35.4, 39.7, -7.7, -6.4, 3.1, 3.5, 'white', skip='')

# ---- 4. the entrance: set back between two flat-topped towers ------------------------------------------------
front = Side((3.49, 16.44), (-3.7, 16.24))
S.panel(front, 0, front.L, EAVE, 6.0, 0.02, 'dark')
S.slab(front, 0, front.L, -1.8, 0, EAVE - 0.6, 6.0, 'dark', skip='UF')
S.poly([(*front.at(front.L, -1.8), EAVE - 0.6), (*front.at(0, -1.8), EAVE - 0.6), (*front.at(0, -1.8), 6.0), (*front.at(front.L, -1.8), 6.0)], 'dark')     # its back, seen over the roofs
for a, b in ((0.3, 2.0), (5.2, 6.9)):
    S.window(front, a, b, FLOOR + 0.3, FLOOR + 2.9, 2, rows=(FLOOR + 1.0,), out=0.02)
entry(front, 3.6, w=2.7, transom=0.75)
for x0, x1 in ((-9.0, -4.0), (-0.9 + 1.2, 6.2)):
    monitor(x0, x1, 11.6, 16.3, EAVE - 0.3, 7.0, cap='white')
S.slab(front, 0.1, front.L - 0.1, 0, 3.6, 3.65, 4.05, 'cream', under='soffit', skip='LR')
for s in (0.5, front.L - 0.5):
    p = front.at(s, 3.2)
    S.box(p.x - 0.28, p.x + 0.28, p.y - 0.28, p.y + 0.28, -0.4, 3.65, 'block')
for s in (2.2, 5.0):
    p = front.at(s, 1.9)
    S.poly([(p.x - 0.22, p.y + 0.22, 3.62), (p.x + 0.22, p.y + 0.22, 3.62), (p.x + 0.22, p.y - 0.22, 3.62), (p.x - 0.22, p.y - 0.22, 3.62)], 'lamp')

# ---- 5. roof units --------------------------------------------------------------------------------------------
for x, y, w, d, h, z in ((-33, 6, 2.4, 2.0, 1.0, 7.6), (-24, 5, 2.4, 2.0, 1.0, 7.6), (-28, -2, 1.6, 1.6, 0.7, 7.6), (-49, -14, 1.8, 1.8, 0.8, BAND - 0.35),
                         (-48, -29, 1.8, 2.4, 0.9, BAND - 0.35), (-24, -14, 1.8, 1.4, 0.7, BAND - 0.35), (-6, -16, 2.0, 1.6, 0.8, BAND - 0.35),
                         (7, 3, 1.2, 1.2, 0.6, 8.8), (19.4, 3, 1.2, 1.2, 0.6, 8.8), (22.6, -13, 1.6, 1.6, 0.8, 9.6), (28, -31, 1.4, 1.4, 0.7, 9.6),
                         (36.4, -22, 1.2, 1.2, 0.6, 4.2), (36.4, -29, 1.2, 1.2, 0.6, 4.2)):
    S.turned_box((x, y), (1, 0), w, d, z, z + h, 'metal')

# ---- 6. on the front lawn: the sign board and the flagpole -----------------------------------------------------
sign = Side((13.2, 44.6), (8.4, 44.0))
g = S.highest(sign, 0, sign.L)
S.slab(sign, 0, sign.L, -0.5, 0, g - 0.4, g + 1.75, 'sign', skip='UK')
rear = Side(sign.at(sign.L, -0.5), sign.at(0, -0.5))
S.panel(rear, 0, rear.L, g - 0.4, g + 1.75, 0, 'sign')
for face in (sign, rear):
    S.panel(face, 0.1, face.L - 0.1, g + 1.58, g + 1.68, 0.02, 'cream')
    S.letters(face, face.L / 2, 0.03, g + 1.15, 'SUNNYSIDE', 'cream', 0.075)
    S.letters(face, face.L / 2, 0.03, g + 0.45, 'ELEMENTARY', 'cream', 0.065)
pole = Vector((7.0, 42.6))
g = S.ground(*pole)
S.box(pole.x - 0.08, pole.x + 0.08, pole.y - 0.08, pole.y + 0.08, g - 0.3, g + 8.4, 'post', skip='UT')
S.box(pole.x - 0.15, pole.x + 0.15, pole.y - 0.15, pole.y + 0.15, g + 8.4, g + 8.7, 'cream')
S.flag(pole, g + 6.6, 'flag_red', 'white', 'flag_blue')

S.finish(OUT_BLEND, OUT_GLB, 6.0)
