# Builds the Albrook Hydraulics Laboratory (WSU, 1955 to 1967) for Pullman Live (decision 0224): its true shape,
# painted in the storybook style.
#
# Three long halls side by side stepping up the hill, each a little higher than the last. Its place comes from
# OpenStreetMap's outline, the ground from the lidar survey, the roofs and colours from the aerial view, and its
# walls from WSU Libraries' photos of 1979 (looked at, not copied); the aerial view shows the same shapes today:
#   - the lowest hall in ribbed metal, with a ledge over its yard doors and a big louvre above;
#   - the middle one plain brick, with tall white doors at its street corner;
#   - the uphill one hung with pale pebbled panels between concrete fins that stand above the roof, a strip of
#     windows along its side, and a brick ground floor with five small windows facing the parking spaces;
#   - black flat roofs with white copings, and a low brick lean-to on the downhill side.
# The two big coolers on the middle roof in 1979 are gone in the aerial view, so they're left out.
#
# Estimates, not seen in a photo: the north and west walls.
#
# usage: blender -b --python-exit-code 1 -P albrook_hydraulics.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Albrook Hydraulics Laboratory" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/albrook_hydraulics.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('albrook_hydraulics', GROUND, (480.13, -4.56), {
    'brick': ('brick', (0.52, 0.2, 0.13)),
    'metal': ('siding', (0.66, 0.42, 0.31)),
    'pebble': ('trim', (1.0, 0.9, 0.68)),
    'fin': ('trim', (0.66, 0.61, 0.5)),
    'white': ('trim', (0.97, 0.95, 0.88)),
    'concrete': ('stone', (0.54, 0.52, 0.47)),
    'roof': ('flat_roof', (0.14, 0.17, 0.19)),
    'recess': ('trim', (0.1, 0.09, 0.085)),
    'unit': ('trim', (0.66, 0.67, 0.65)),
    'glass': ('glass', (0.08, 0.19, 0.2)),
    'glass_dark': ('glass', (0.035, 0.1, 0.11)),
}, seed=55, seams=('metal',), high=8.0, low=0.9)
B = Block(K, (458.7, -29.0), -7.07)     # the north-west corner
LOW, MID, TALL = 10.2, 12.8, 15.8       # the three roofs
U1, U2, U3, U4 = 13.9, 29.7, 42.5, 48.0


def louvre(side, s0, s1, h0, h1):
    side.quad(s0 - 0.1, s1 + 0.1, h0 - 0.1, h1 + 0.1, 0.04, 'white')
    n = round((h1 - h0) / 0.3)
    for i in range(n):
        h = h0 + (h1 - h0) * i / n
        side.quad(s0, s1, h, h + 0.09, 0.07, 'recess')


# ---- the lowest hall: ribbed metal --------------------------------------------------------------
yard = B.side((-0.9, 39.8), (U1, 39.8), 's')
yard.wall(None, LOW, 'metal')
coping(yard, LOW, 'white')
g = K.ground(*yard.at(7.4)) + 0.1
ledge = g + 3.9
yard.band(ledge, ledge + 0.75, 0.75, 'white')
louvre(yard, 8.4, 11.8, ledge + 0.9, ledge + 3.2)
yard.quad(3.4, 6.7, g, g + 3.3, 0.05, 'white')
yard.quad(3.6, 6.5, g + 0.05, g + 3.15, 0.08, 'recess')
for i in range(8):
    yard.quad(3.65, 6.45, g + 0.08 + i * 0.38, g + 0.4 + i * 0.38, 0.1, 'unit')
for c in (1.2, 9.2):
    d = K.ground(*yard.at(c)) + 0.12
    yard.quad(c - 0.55, c + 0.55, d, d + 2.2, 0.08, 'white')
    yard.quad(c - 0.3, c + 0.3, d + 1.25, d + 1.9, 0.11, 'glass_dark')
w = B.side((-0.9, 0), (-0.9, 39.8), 'w')
w.wall(None, LOW, 'metal')
w.foot(0.9, 0.08, 'concrete')
coping(w, LOW, 'white')
for i in range(4):
    w.window(31.4 + i * 2.0, 32.9 + i * 2.0, LOW - 2.4, LOW - 1.2, frame='white')
n = B.side((-0.9, 0), (U1, 0), 'n')
n.wall(None, LOW, 'metal')
n.foot(0.6, 0.08, 'concrete')
coping(n, LOW, 'white')
for i in range(5):
    n.window(1.3 + i * 2.7, 3.1 + i * 2.7, LOW - 2.7, LOW - 1.4, cols=2, frame='white')
B.rect_roof(-0.9, U1, 0, 39.8, LOW - 0.3, 'roof')

# ---- the middle hall: brick ----------------------------------------------------------------------
s = B.side((U1, 43.9), (U2, 43.9), 's')
s.wall(None, MID, 'brick')
s.foot(0.7, 0.07, 'concrete')
coping(s, MID, 'white')
g = K.ground(*s.at(13.0)) + 0.1
s.quad(10.9, 15.0, g, g + 3.7, 0.05, 'recess')       # the tall white doors at the corner
for a, b in ((11.0, 12.3), (12.35, 13.65), (13.7, 14.9)):
    s.quad(a, b, g + 0.05, g + 3.6, 0.09, 'white')
    for h in (1.55, 2.4):
        s.quad((a + b) / 2 - 0.22, (a + b) / 2 + 0.22, g + h, g + h + 0.42, 0.12, 'glass_dark')
louvre(s, 13.0, 14.3, g + 4.4, g + 5.7)
for a, b, f, base in (((U1, 39.8), (U1, 43.9), 'w', None), ((U1, 0), (U1, 39.8), 'w', LOW - 0.6), ((U2, 35.0), (U2, 43.9), 'e', None)):
    s = B.side(a, b, f)
    s.wall(base, MID, 'brick')
    coping(s, MID, 'white')
n = B.side((U1, 0), (U2, 0), 'n')
n.wall(None, MID, 'brick')
coping(n, MID, 'white')
for i in range(5):
    n.window(1.4 + i * 2.9, 3.2 + i * 2.9, MID - 3.0, MID - 1.7, cols=2, frame='white')
B.rect_roof(U1, U2, 0, 43.9, MID - 0.3, 'roof')
B.unit(18.4, 14.5, 1.4, 1.2, MID - 0.3, MID + 0.7)
B.unit(28.0, 9.0, 0.9, 1.6, MID - 0.3, MID + 0.5)
B.unit(4.6, 14.0, 0.8, 0.8, LOW - 0.3, LOW + 0.5)

# ---- the uphill hall: pebbled panels between concrete fins -----------------------------------------
BASE = 10.0                              # where the panels start above the brick ground floor


def fin(side, s):
    side.band(-2.0, TALL + 0.45, 0.62, 'fin', s - 0.28, s + 0.28)


def panels(side, bays):
    """A side in bays: a panel, a strip of three windows set back under it, and another panel."""
    side.wall(None, TALL, 'pebble')
    bay = side.L / bays
    for i in range(bays):
        a, b = i * bay + 0.28, (i + 1) * bay - 0.28
        side.quad(a, b, TALL - 4.0, TALL - 2.2, 0.04, 'recess')
        k = (b - a) / 3
        for j in range(3):
            side.window(a + j * k + 0.14, a + (j + 1) * k - 0.14, TALL - 3.9, TALL - 2.45, frame='white', trim=0.06)
    side.foot(0.45, 0.08, 'concrete')
    side.band(TALL - 0.14, TALL + 0.12, 0.1, 'white', bottom=False)
    for i in range(bays + 1):
        fin(side, min(max(i * bay, 0.28), side.L - 0.28))


panels(B.side((U4, 0), (U4, 26.3), 'e'), 6)
panels(B.side((U3, 26.3), (U3, 35.0), 'e'), 2)
panels(B.side((U2, 0), (U4, 0), 'n'), 4)
front = B.side((U2, 35.0), (U3, 35.0), 's')
g = max(K.ground(*front.at(x)) for x in (0, front.L))
lip = max(BASE, g + 2.9)
front.wall(None, lip, 'brick')
front.foot(0.5, 0.07, 'concrete')
front.quad(0, front.L, lip, TALL, 0.7, 'pebble')      # the panel wall hangs out over the brick
K.down([(*front.at(0), lip), (*front.at(front.L), lip), (*front.at(front.L, 0.7), lip), (*front.at(0, 0.7), lip)], 'recess')
K.up([(*front.at(0), TALL), (*front.at(front.L), TALL), (*front.at(front.L, 0.7), TALL), (*front.at(0, 0.7), TALL)], 'white')
front.band(TALL - 0.14, TALL + 0.12, 0.78, 'white', bottom=False)
p, q = front.at(0), front.at(0, 0.7)
K.poly([(*p, lip), (*q, lip), (*q, TALL), (*p, TALL)], 'pebble', (-front.t.x, -front.t.y, 0))
front.band(-1.0, TALL + 0.45, 1.05, 'fin', front.L - 0.45, front.L + 0.05)
for i in range(5):
    front.window(0.9 + i * 2.2, 2.5 + i * 2.2, lip - 1.75, lip - 0.75, cols=2, frame='white', sill='concrete')
nook = B.side((U3, 26.3), (U4, 26.3), 's')
nook.wall(None, TALL, 'pebble')
nook.band(TALL - 0.14, TALL + 0.12, 0.1, 'white', bottom=False)
g = K.ground(*nook.at(2.4)) + 0.12
nook.window(1.5, 3.3, g, g + 2.4, cols=2, frame='white', glass='glass')
nook.band(g + 2.75, g + 2.95, 1.2, 'fin', 1.0, 3.8)
w = B.side((U2, 0), (U2, 35.0), 'w')
w.wall(MID - 0.6, TALL, 'pebble')
coping(w, TALL, 'white')
B.rect_roof(U2, U4, 0, 26.3, TALL - 0.1, 'roof')
B.rect_roof(U2, U3, 26.3, 35.0, TALL - 0.1, 'roof')
for u, v in ((33.0, 4.5), (36.0, 11.0), (40.5, 15.0), (42.5, 24.0), (43.5, 5.0)):
    B.unit(u, v, 0.8, 0.8, TALL - 0.15, TALL + 0.6)

# ---- the lean-to on the downhill side --------------------------------------------------------------
SIDE = 6.0
for a, b, f in (((-5.4, 12.9), (-0.9, 12.9), 'n'), ((-5.4, 12.9), (-5.4, 30.3), 'w'), ((-5.4, 30.3), (-0.9, 30.3), 's')):
    s = B.side(a, b, f)
    s.wall(None, SIDE, 'brick')
    coping(s, SIDE, 'fin')
    if f == 'w':
        for i in range(5):
            s.window(1.4 + i * 3.3, 3.0 + i * 3.3, SIDE - 2.3, SIDE - 1.1, cols=2, frame='white', sill='concrete')
B.rect_roof(-5.4, -0.9, 12.9, 30.3, SIDE - 0.2, 'roof')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
