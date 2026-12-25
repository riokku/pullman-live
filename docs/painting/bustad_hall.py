# Builds Bustad Hall (the Veterinary Science Building of 1978, by Maloney, Herrington, Freesz and Lund) for
# Pullman Live (decision 0238): its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground; the blocks and roofs are from the aerial
# view. Its look is from Andrew Gillreath-Brown's 2018 photo of its west side from Stadium Way (WSU Buildings and
# Landscapes), the College of Veterinary Medicine's 2013 photo of its north and west sides from high up, and the
# aerial view, which looks down its south side:
#   - a tall, almost blank slab of dark red brick under a deep concrete coping, with one row of narrow windows at
#     the top, each in its own strip of pale concrete: eight on the west end, two groups of four on the south;
#   - along the north side, seventeen strips of windows and pale panels on three floors, over a set-back ground floor
#     on concrete columns, and a plain concrete stair tower that rises past the roof;
#   - a low podium to the west, a band of brick between a concrete coping and a concrete base with a deep opening;
#   - on it, the cream block the McCoy Hall bridge comes into and the lower brick block with its cooling towers;
#   - the range with concrete fins, the east arm and the covered way south, round a garden court;
#   - the grey metal plant room, louvres and fans on the slab's roof.
#
# Estimates: the north door, the east arm's and the south range's
# windows, and the heights, which are read from the photo and from how far the roofs lean in the aerial view.
#
# usage: blender -b --python-exit-code 1 -P bustad_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Bustad Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/bustad_hall.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('bustad_hall', GROUND, (1346.65, 258.89), {
    'brick': ('brick', (0.43, 0.13, 0.09)),
    'concrete': ('stone', (0.7, 0.66, 0.57)),
    'cap': ('trim', (0.8, 0.75, 0.64)),
    'cream': ('trim', (0.84, 0.79, 0.68)),
    'white': ('trim', (0.88, 0.88, 0.85)),
    'roof': ('flat_roof', (0.31, 0.33, 0.35)),
    'metal': ('siding', (0.6, 0.62, 0.61)),
    'unit': ('trim', (0.62, 0.64, 0.62)),
    'recess': ('trim', (0.1, 0.09, 0.08)),
    'slat': ('trim', (0.42, 0.44, 0.43)),
    'frame': ('trim', (0.2, 0.17, 0.14)),
    'door': ('trim', (0.3, 0.2, 0.15)),
    'glass': ('glass', (0.07, 0.17, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=78, seams=('metal',), high=13.0, low=0.7)
B = Block(K, (1326.6, 222.3), 4.0)      # the slab's north-west corner

W, D, TOP, POD, CREAM, LOW = 70.6, 26.5, 21.5, 8.3, 11.3, 14.6


def deep_coping(side, top, deep=1.1, s0=0.0, s1=None):
    """The deep concrete band every wall of the building ends in."""
    side.band(top - deep, top - 0.1, 0.14, 'concrete', s0, s1, top=False)


def slot(side, s, top, foot=5.6, wide=1.1):
    """A narrow window in its own strip of pale concrete, hung from the coping."""
    side.quad(s - wide / 2 - 0.1, s + wide / 2 + 0.1, top - foot, top - 1.0, 0.07, 'cap')
    h0, h1 = top - foot + 0.95, top - foot + 2.7
    side.quad(s - wide / 2 + 0.02, s + wide / 2 - 0.02, h0, h1, 0.1, 'frame')
    side.quad(s - wide / 2 + 0.12, s + wide / 2 - 0.12, h0 + 0.1, h1 - 0.1, 0.13, K.lit())
    side.band(h0 - 0.18, h0 - 0.02, 0.2, 'cap', s - wide / 2 - 0.12, s + wide / 2 + 0.12, bottom=False)


def plain_window(side, s, w, h0, h1, cols=2):
    side.window(s - w / 2, s + w / 2, h0, h1, cols=cols, frame='cap', bar=0.07, trim=0.14)


# ---- the slab ------------------------------------------------------------------------------------------------
OPEN, BASE, BACK = 5.5, 6.45, 2.4       # the ground floor's opening, the concrete band over it, and how far it sets back
slab = storey(B, 0, W, 0, D, None, TOP, 'brick', 'roof', 'es', cap='cap')
slab['n'].wall(BASE, TOP, 'brick')
slab['w'].wall(BASE, TOP, 'brick', 0, 7.0)
slab['w'].wall(None, TOP, 'brick', 7.0)
for f in 'nw':
    coping(slab[f], TOP, 'cap')
for side in slab.values():
    deep_coping(side, TOP)
for i in range(8):
    slot(slab['w'], 2.3 + i * 3.05, TOP)
for a in (12.0, 48.7):
    for i in range(4):
        slot(slab['s'], a + i * 2.3, TOP)
north = slab['n']
for u in (11.7, 14.85, 17.6, *[30.5 + i * 2.98 for i in range(14)]):
    north.quad(u - 0.48, u + 0.48, BASE + 0.25, TOP - 1.1, 0.05, 'cap')     # a strip of pale panels, with a window a floor
    for h in (7.55, 12.2, 16.8):
        north.quad(u - 0.44, u + 0.44, h, h + 1.7, 0.08, 'frame')
        north.quad(u - 0.36, u + 0.36, h + 0.08, h + 1.62, 0.11, K.lit())
        north.band(h - 0.14, h, 0.16, 'cap', u - 0.55, u + 0.55, bottom=False)
for side, s1 in ((north, W), (slab['w'], 6.95)):
    side.wall(OPEN, BASE, 'concrete', 0, s1, out=0.06)
K.down([(*p, OPEN) for p in B.ring(0, W, 0, BACK)], 'concrete')
K.down([(*p, OPEN) for p in B.ring(0, BACK, BACK, 6.95)], 'concrete')
under = B.side((BACK, BACK), (W, BACK), 'n')
under.wall(None, OPEN, 'brick')
B.side((BACK, BACK), (BACK, 6.95), 'w').wall(None, OPEN, 'brick')
for u in (0.5, 6.4, 12.3, 30.8, 37.6, 43.4, 49.3, 55.1, 61.0, 66.9):
    K.box(B.ring(u - 0.4, u + 0.4, 0.05, 0.85), None, OPEN, 'concrete', top=False)
stair = storey(B, 18.35, 24.8, -2.1, 4.2, None, TOP + 4.9, 'concrete', 'roof', 'new', cap='cap')
for h in (OPEN, 10.1, 14.7, 19.3, 23.9):                        # the thin joint at each floor
    stair['n'].quad(0, stair['n'].L, h, h + 0.08, 0.02, 'unit')
stair['w'].quad(4.6, 5.7, TOP + 0.45, TOP + 1.6, 0.05, 'glass_dark')

# ---- the plant room and the rest of the slab's roof ------------------------------------------------------
P0, P1, PN, PS, PTOP = 9.6, 43.0, 4.1, 20.4, TOP + 5.0
plant = storey(B, P0, P1, PN, PS, TOP - 0.6, PTOP, 'metal', 'roof', cap='unit')
for a in (2.0, 12.6):                   # its two tall vents
    louvre(plant['w'], a, a + 1.5, TOP + 0.5, TOP + 2.8)
louvre(plant['s'], 5.0, 11.0, TOP + 0.7, TOP + 2.1)
louvre(plant['s'], 19.0, 25.0, TOP + 0.7, TOP + 2.1)
B.unit(28.6, 11.0, 2.2, 11.0, PTOP - 0.4, PTOP + 0.6, 'unit', 'recess')
storey(B, P1, 46.4, 5.4, 15.4, TOP - 0.6, TOP + 7.0, 'unit', 'roof', cap='unit')
for i in range(3):                      # the three round fans on the tall box at its east end
    pipe(B, 44.7, 7.2 + i * 3.1, 1.25, TOP + 6.8, TOP + 7.8, 'white', 8)
B.unit(49.5, 10.0, 4.2, 6.0, TOP - 0.5, TOP + 2.4, 'white')
B.unit(63.5, 11.5, 5.0, 7.0, TOP - 0.5, TOP + 6.8, 'unit', 'recess')
for u, v in ((66.5, 22.0), (62.5, 24.0)):
    B.unit(u, v, 2.0, 2.0, TOP - 0.5, TOP + 0.7, 'unit')
B.unit(28.0, 23.6, 1.3, 1.3, TOP - 0.5, TOP + 1.2, 'white')

# ---- the podium along the west side -------------------------------------------------------------------------
pod = storey(B, -9.9, 6.0, 6.9, 47.4, None, POD, 'brick', 'roof', 'nws', cap='cap')
for side in pod.values():
    deep_coping(side, POD, 1.2)
west = pod['w']
west.wall(None, 4.2, 'concrete', out=0.12)
west.band(4.2, 4.5, 0.3, 'concrete')
pod['n'].wall(None, 4.2, 'concrete', 0, 9.9, out=0.12)
pod['n'].band(4.2, 4.5, 0.3, 'concrete', 0, 9.9)
west.quad(5.0, 18.6, 1.9, 3.7, 0.15, 'recess')                  # the long opening under the overhang
west.band(3.7, 4.2, 0.9, 'concrete', 4.4, 19.2)
for s in (9.4, 14.0):
    west.quad(s - 0.25, s + 0.25, 1.5, 3.7, 0.2, 'concrete')
west.quad(20.4, 22.4, 4.6, 5.9, 0.08, 'recess')                 # the small vent in the brick
louvre(west, 20.5, 22.3, 4.7, 5.8)
for s in (8.0, 24.5, 34.0):
    west.quad(s - 0.14, s + 0.14, 6.5, 6.75, 0.14, 'lamp')

# ---- the cream block the bridge comes into ------------------------------------------------------------------
cream = storey(B, -7.6, 6.0, 25.9, 47.0, POD - 0.6, CREAM, 'cream', 'roof', 'nws', cap='cap')
for s in (2.6, 7.2, 11.4):
    cream['w'].quad(s - 0.55, s + 0.55, POD + 0.35, POD + 2.2, 0.05, 'frame')
    cream['w'].quad(s - 0.45, s + 0.45, POD + 0.45, POD + 2.1, 0.09, K.lit())
B.unit(-1.2, 31.0, 2.6, 2.6, CREAM - 0.5, CREAM + 0.7, 'white')
pipe(B, 3.0, 28.6, 0.3, CREAM - 0.4, CREAM + 1.6, 'unit', 7)
pipe(B, 4.2, 28.6, 0.3, CREAM - 0.4, CREAM + 1.6, 'unit', 7)

# ---- the lower brick block, with the cooling towers on it -----------------------------------------------------
lower = storey(B, 6.0, 23.0, D - 0.3, 47.5, None, LOW, 'brick', 'roof', 'esw', cap='cap')
for f in 'esw':
    deep_coping(lower[f], LOW)
for a, b, f in (((11.5, 29.5), (11.5, 40.5), 'w'), ((16.7, 29.5), (16.7, 40.5), 'e'), ((11.5, 29.5), (16.7, 29.5), 'n'), ((11.5, 40.5), (16.7, 40.5), 's')):
    B.side(a, b, f).wall(LOW - 0.5, LOW + 1.7, 'unit')
B.rect_roof(11.5, 16.7, 29.5, 40.5, LOW + 1.7, 'cap')
B.rect_roof(12.3, 15.9, 30.3, 39.7, LOW + 1.75, 'recess')
for v in (32.4, 35.0, 37.6):            # the towers' fans
    pipe(B, 14.1, v, 1.15, LOW + 1.6, LOW + 2.1, 'unit', 10)
B.unit(20.5, 45.0, 1.9, 1.9, LOW - 0.5, LOW + 0.6, 'unit')
pipe(B, 21.6, 28.2, 0.55, LOW - 0.4, LOW + 3.4, 'white', 8)
for s in (3.5, 8.5):
    plain_window(lower['s'], s, 2.2, 9.6, 11.0, 2)

# ---- the range with the concrete fins, on the court ---------------------------------------------------------------
FIN = 11.6
fin = storey(B, 23.0, 30.0, D - 0.3, 48.6, None, FIN, 'brick', 'roof', 'esw', cap='cap')
side = fin['e']
deep_coping(side, FIN, 1.0)
side.wall(None, 5.4, 'concrete', out=0.1)
for i in range(6):
    s = 3.0 + i * 3.6
    side.band(5.4, FIN - 0.4, 1.5, 'concrete', s - 0.17, s + 0.17)
    if i < 5:
        side.window(s + 0.75, s + 2.85, 6.6, 9.8, 2, 2, frame='cap', bar=0.07)
B.unit(26.0, 40.0, 1.6, 1.6, FIN - 0.5, FIN + 0.6)

# ---- the covered entrance on the court, under its long grey roof --------------------------------------------------
c0, c1, out = 34.0, 53.0, 3.1
s = slab['s']
g = K.ground(*s.at(43.0, 2.0)) + 0.1
back, front = [(*s.at(a), g + 4.2) for a in (c0, c1)], [(*s.at(a, out), g + 3.2) for a in (c0, c1)]
K.up([*back, *front[::-1]], 'unit')
K.down([(x, z, h - 0.2) for x, z, h in [*back, *front[::-1]]], 'cap')
fr = B.side((c0, D + out), (c1, D + out), 's')
fr.band(g + 2.85, g + 3.25, 0.1, 'cap')
fr.quad(0, c1 - c0, g + 0.5, g + 2.85, -0.12, 'frame')
fr.wall(None, g + 0.5, 'concrete', out=-0.1)
for i in range(12):
    a = i * (c1 - c0) / 12
    fr.quad(a + 0.1, a + (c1 - c0) / 12 - 0.1, g + 0.6 if i not in (5, 6) else g + 0.05, g + 2.75, -0.07, K.lit())
for u, f in ((c0, 'w'), (c1, 'e')):
    e = B.side((u, D), (u, D + out), f)
    e.wall(None, (g + 4.2, g + 3.2), 'brick')

# ---- the east arm ------------------------------------------------------------------------------------------------------
ARM = 11.6
arm = storey(B, 59.6, W, D - 0.3, 47.6, None, ARM, 'brick', 'roof', 'esw', cap='cap')
for f in 'esw':
    deep_coping(arm[f], ARM, 1.0)
for i in range(5):
    plain_window(arm['w'], 3.4 + i * 3.8, 2.0, 7.4, 9.4, 2)
plain_window(arm['s'], 5.5, 2.4, 7.4, 9.4, 3)

# ---- the loading docks on the south side ------------------------------------------------------------------------------------


def dock(u0, u1, v1, top, posts):
    """A white roof on concrete posts, over a dock with roll-up doors."""
    for a, b, f in (((u0, v1), (u1, v1), 's'), ((u0, 47.4), (u0, v1), 'w'), ((u1, 47.4), (u1, v1), 'e')):
        B.side(a, b, f).wall(top - 0.5, top, 'white')
    B.rect_roof(u0, u1, 47.4, v1, top, 'white')
    K.down([(*p, top - 0.5) for p in B.ring(u0, u1, 47.4, v1)], 'cap')
    for i in range(posts):
        B.post(u0 + 0.4 + (u1 - u0 - 0.8) * i / (posts - 1), v1 - 0.4, 0.2, None, top - 0.45, 'concrete', 6)


def roll_door(side, s, w, h=2.9):
    g = K.ground(*side.at(s, 1.0)) + 0.1
    side.quad(s - w / 2 - 0.15, s + w / 2 + 0.15, g, g + h + 0.15, 0.17, 'cap')
    side.quad(s - w / 2, s + w / 2, g, g + h, 0.2, 'slat')
    for i in range(1, 5):
        side.quad(s - w / 2, s + w / 2, g + h * i / 5 - 0.03, g + h * i / 5 + 0.03, 0.22, 'recess')


dock(-5.2, 8.6, 53.9, 7.4, 4)
for a in (7.0, 11.4):
    roll_door(pod['s'], a, 3.4)
dock(14.2, 24.5, 51.2, 7.2, 3)
roll_door(lower['s'], 11.0, 3.2)
SH = 7.3
low = storey(B, 24.5, 42.0, 48.6, 52.6, None, SH, 'concrete', 'roof', 'nsew', cap='cap')
for i in range(4):
    plain_window(low['s'], 2.6 + i * 3.9, 2.4, 5.2, 6.3, 3)
g = K.ground(*low['n'].at(12.0, 1.0)) + 0.1
low['n'].quad(11.0, 13.0, g, g + 2.2, 0.08, 'door')
way = storey(B, 42.0, 46.8, 46.8, 75.2, None, SH + 0.35, 'cream', 'roof', 'nsew', cap='cap')     # the covered way south
for f in 'ew':
    for i in range(6):
        a = 7.6 + i * 3.4 if f == 'w' else 2.4 + i * 4.2
        way[f].window(a, a + 2.4, 5.4, 6.9, 3, 1, frame='frame', bar=0.07)

# ---- the north door ----------------------------------------------------------------------------------------------------------------
g = K.ground(*under.at(26.0, 1.0)) + 0.12
under.quad(25.0, 27.6, g - 0.4, g + 2.4, 0.05, 'concrete')
for a in (25.2, 26.35):
    under.quad(a, a + 1.05, g, g + 2.2, 0.09, 'glass')
under.quad(26.1, 26.5, g + 2.22, g + 2.36, 0.1, 'lamp')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
