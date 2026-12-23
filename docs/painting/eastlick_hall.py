# Builds Eastlick Hall (WSU biological sciences, 1977) for Pullman Live (decision 0230): its true shape,
# painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground; the towers and roofs are from the aerial
# view. Its look is from a photo of its north side in WSU's 2020 proposal for its teaching labs, whose building
# report also gives five storeys (two of them below the terrace) and brick walls:
#   - plain dark red brick with a band of upright bricks round the top;
#   - on the north side two tall towers with lower ones outside them, set back; between them the entrance under
#     a deep concrete canopy, and above it two long low windows, each under a concrete lintel;
#   - the same towers on the south side, where the ground drops to the lower floors;
#   - the low range with a dark roof on the terrace to the west.
#
# Estimates, not seen in a photo: the east, south and west windows (drawn like the north side's), the south
# towers' heights and the low range's windows.
#
# usage: blender -b --python-exit-code 1 -P eastlick_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Eastlick Hall" --grid 5 --margin 20
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/eastlick_hall.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('eastlick_hall', GROUND, (822.91, 122.71), {
    'brick': ('brick', (0.4, 0.125, 0.08)),
    'crown': ('brick', (0.29, 0.085, 0.055)),
    'concrete': ('stone', (0.6, 0.58, 0.52)),
    'cap': ('trim', (0.3, 0.13, 0.09)),
    'roof': ('flat_roof', (0.13, 0.17, 0.18)),
    'unit': ('trim', (0.5, 0.5, 0.48)),
    'recess': ('trim', (0.06, 0.045, 0.04)),
    'slat': ('trim', (0.24, 0.1, 0.07)),
    'frame': ('trim', (0.16, 0.12, 0.1)),
    'silver': ('trim', (0.7, 0.72, 0.72)),
    'glass': ('glass', (0.07, 0.16, 0.18)),
    'glass_dark': ('glass', (0.03, 0.08, 0.09)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=77, high=12.0, low=0.65)
B = Block(K, (821.2, 100.9), 3.2)       # the outline's north-west corner
T = 2.0                                 # the terrace, which the entrance and the low range stand on
MAIN, SIDE, TALL = T + 14.3, T + 15.6, T + 17.4     # the roofs' tops: the building, the outer towers, the tall ones
FLOORS = (T + 6.1, T + 10.4)            # the long windows' sills on the upper floors
W, E, S = -0.74, 28.6, 48.6             # its west, east and south walls


def crown(side, h, tall=0.95):
    """The band of upright bricks round the top: darker, a little proud, with fine joints."""
    side.band(h - tall, h - 0.02, 0.1, 'crown', top=False)
    n = max(3, round(side.L / 0.9))
    for i in range(n + 1):
        s = side.L * i / n
        side.quad(max(0, s - 0.04), min(side.L, s + 0.04), h - tall + 0.05, h - 0.3, 0.12, 'cap')


def strip(side, s0, s1, h, tall=0.95, posts=3):
    """A long low window: brick posts between dark panes and a pale concrete lintel standing out over it."""
    side.quad(s0, s1, h - 0.06, h + tall + 0.06, 0.03, 'recess')
    w = (s1 - s0) / posts
    for i in range(posts):
        a, b = s0 + i * w + (0.14 if i else 0), s0 + (i + 1) * w - (0.14 if i < posts - 1 else 0)
        side.quad(a + 0.05, b - 0.05, h, h + tall, 0.05, K.lit())
        if i:
            side.quad(s0 + i * w - 0.14, s0 + i * w + 0.14, h - 0.06, h + tall + 0.06, 0.07, 'brick')
    side.band(h + tall + 0.05, h + tall + 0.27, 0.22, 'concrete', s0 - 0.05, s1 + 0.05)
    side.band(h - 0.24, h - 0.06, 0.1, 'crown', s0 - 0.05, s1 + 0.05, bottom=False)


def tower(u0, u1, v0, v1, top):
    sides = storey(B, u0, u1, v0, v1, None, top, 'brick', 'roof', cap='cap')
    for s in sides.values():
        crown(s, top - 0.28)
    return sides


# ---- the main block: its walls stand back between the towers --------------------------------------
NB, SB = 2.6, S - 2.2
main = storey(B, W, E, NB, SB, None, MAIN, 'brick', 'roof', cap='cap')
for s in main.values():
    crown(s, MAIN - 0.28)
for f in 'ew':                          # long windows on both sides, five to a floor
    side = main[f]
    bay = (side.L - 3.0) / 5
    for i in range(5):
        a, b = 1.5 + i * bay + 0.8, 1.5 + (i + 1) * bay - 0.8
        for h in FLOORS:
            strip(side, a, b, h)
        if f == 'e' or i > 1:
            strip(side, a, b, T + 1.75)

# ---- the towers -----------------------------------------------------------------------------------------
NORTH = ((0.0, 4.6, 0.7, TALL - 1.8), (5.7, 11.1, 0.0, TALL), (17.0, 22.5, 0.0, TALL), (23.7, 28.64, 0.7, TALL - 1.8))
for u0, u1, v0, top in NORTH:
    tower(u0, u1, v0, NB + 3.4, top)
SOUTH = ((-0.7, 3.2, S - 0.5, SIDE), (5.0, 11.6, 51.9, TALL), (14.4, 20.9, 51.9, TALL), (22.2, 26.8, S - 0.3, SIDE))
for u0, u1, v1, top in SOUTH:
    tower(u0, u1, SB - 3.6, v1, top)
B.unit(8.4, 48.2, 4.6, 4.6, TALL - 0.3, TALL + 0.5, 'cap', 'unit')     # the plant standing in the south towers' tops
B.unit(17.6, 48.6, 2.4, 2.0, TALL - 0.3, TALL + 0.7)
for u in (8.4, 19.8):
    B.unit(u, 3.0, 1.6, 1.6, TALL - 0.3, TALL + 0.6)

# ---- the north front between the tall towers -------------------------------------------------------------
F0, F1, FV = 11.1, 17.0, 1.5
front = B.side((F0, FV), (F1, FV), 'n')
front.wall(T + 3.4, MAIN, 'brick')
crown(front, MAIN)
K.up([(*p, MAIN) for p in B.ring(F0, F1, FV, NB + 0.3)], 'cap')
for h in FLOORS:
    strip(front, 0.0, front.L, h - 0.2, 0.85)
DOOR = K.ground(*B.at((F0 + F1) / 2, 1.0)) + 0.18
back = B.side((F0, NB - 0.03), (F1, NB - 0.03), 'n')      # the doors, deep in shade under the canopy
back.quad(0, back.L, DOOR - 0.6, T + 3.5, 0, 'recess')
for i in range(4):
    a = 0.35 + i * 1.32
    back.quad(a, a + 1.2, DOOR + 0.1, DOOR + 2.25, 0.04, 'glass')
    back.quad(a, a + 1.2, DOOR + 2.4, DOOR + 3.0, 0.04, K.lit())
K.down([(*p, T + 3.42) for p in B.ring(F0, F1, FV, NB)], 'concrete')
for a in (1.6, 4.3):
    c = back.at(a, 0.8)
    K.down([(c[0] + x, c[1] + z, T + 3.4) for x, z in ((-0.2, -0.2), (0.2, -0.2), (0.2, 0.2), (-0.2, 0.2))], 'lamp')
K.box(B.ring(F0 - 0.7, F1 + 0.1, -1.7, FV), T + 3.4, T + 4.15, 'concrete', bottom=True)     # the canopy
K.box(B.ring(F0, F1, -1.0, NB), None, DOOR, 'crown')                                 # the brick step under it

# ---- the south front between its towers, down to the lower floors ------------------------------------------
gap = B.side((11.6, SB + 1.0), (14.4, SB + 1.0), 's')
gap.wall(None, MAIN, 'brick')
crown(gap, MAIN)
K.up([(*p, MAIN) for p in B.ring(11.6, 14.4, SB - 0.3, SB + 1.0)], 'cap')
for h in (*FLOORS, T + 1.75, T - 2.4):
    strip(gap, 0.3, 2.5, h, posts=1)

# ---- the low range on the terrace -----------------------------------------------------------------------------
low = storey(B, -14.0, W, 3.7, 15.6, None, T + 4.4, 'brick', 'roof', 'nsw', cap='cap')
for f in 'nsw':
    crown(low[f], T + 4.1, 0.7)
    n = 3 if f == 'w' else 4
    for i in range(n):                  # tall dark panes between brick piers
        s = low[f].L * (i + 0.5) / n
        low[f].window(s - 1.05, s + 1.05, T + 0.35, T + 2.9, cols=2, rows=1, frame='frame')
        low[f].band(T + 3.0, T + 3.2, 0.2, 'concrete', s - 1.2, s + 1.2)
B.unit(-7.4, 9.6, 8.6, 6.4, T + 4.1, T + 4.7, 'cap', 'roof')
for u, v in ((7.0, 14.0), (20.5, 26.0), (6.0, 34.0)):       # vents on the main roof
    B.unit(u, v, 0.8, 0.8, MAIN - 0.3, MAIN + 0.4)
B.unit(13.8, 21.5, 2.2, 2.0, MAIN - 0.3, MAIN + 0.9)
for i in range(3):
    pipe(B, 12.7 + i * 1.1, 21.5, 0.2, MAIN + 0.8, MAIN + 2.6 + 0.3 * (i % 2))

# ---- the terrace's concrete walls, where the ground falls away to the street -----------------------------------
for a, b in (((800.6, 102.2), (799.8, 141.2)), ((799.8, 141.2), (817.4, 142.2)), ((857.9, 110.2), (856.4, 148.8))):
    d = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
    n = (-(b[1] - a[1]) / d * 0.18, (b[0] - a[0]) / d * 0.18)
    K.box([(a[0] + n[0], a[1] + n[1]), (b[0] + n[0], b[1] + n[1]), (b[0] - n[0], b[1] - n[1]), (a[0] - n[0], a[1] - n[1])],
          None, T + (0.85 if a[0] < 820 else 1.6), 'concrete')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
