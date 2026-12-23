# Builds the Engineering Teaching Research Laboratory (ETRL, WSU, 1998) for Pullman Live (decision 0224): its
# true shape, painted in the storybook style.
#
# An upside-down T on the hillside above College Avenue: a long south wing, and a north wing behind it. Its
# place comes from OpenStreetMap's outline, the ground from the lidar survey, and its shape and roofs from the
# aerial view, which leans enough to show the south and east walls too. Its walls' look is from the photo of the
# Engineering Laboratory on Wikimedia Commons, where ETRL's west side stands behind:
#   - red brick with wide windows in threes, and a top storey of pale stone under a metal roof;
#   - pale metal roofs sloping up on every side to a long flat strip with the vents and hatches;
#   - five columns of deep-set windows on College Avenue and a sixth beyond the glazed stair;
#   - a tall plain brick tower at each end, a low half-round brick room by the east door, and the
#     glazed bridge over the walk to the Electrical and Mechanical Engineering building.
# Heights are worked out from the aerial view's lean and its shadows, good to a metre or two.
#
# Estimates, not seen in a photo: the windows of the north wing's east side and the south wing's back, the
# doors, and the bridge's panes.
#
# usage: blender -b --python-exit-code 1 -P etrl.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Engineering Teaching Research Laboratory" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/etrl.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit, Side  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('etrl', GROUND, (556.77, 140.3), {
    'brick': ('brick', (0.56, 0.2, 0.125)),
    'cream': ('trim', (1.0, 0.87, 0.62)),
    'trim': ('trim', (0.95, 0.88, 0.74)),
    'metal': ('siding', (0.5, 0.55, 0.54)),
    'cap': ('trim', (0.72, 0.74, 0.72)),
    'flat': ('flat_roof', (0.66, 0.68, 0.67)),
    'recess': ('trim', (0.16, 0.13, 0.11)),
    'concrete': ('stone', (0.56, 0.54, 0.49)),
    'unit': ('trim', (0.62, 0.64, 0.63)),
    'frame': ('trim', (0.42, 0.55, 0.55)),
    'glass': ('glass', (0.13, 0.29, 0.31)),
    'glass_dark': ('glass', (0.06, 0.16, 0.18)),
}, seed=98, seams=('metal',), high=11.0, low=0.9)
B = Block(K, (534.0, 107.6), 3.1)       # the north wing's mapped north-west corner
EAVE, RIDGE = 20.0, 23.2
FLOORS = (2.6, 6.95, 11.3, 15.65)       # the entrance on the uphill side is on the second
W0, E0, N0, S0 = -0.5, 47.4, 51.2, 71.9  # the south wing
NW, NE = 5.5, 27.1                      # the north wing's long walls
RUN = 7.0                               # how far the roof slopes in from each eave


def window(side, c, h, w=4.4, tall=2.2, deep=False):
    """Three wide panes in a pale frame; `deep` sets it in a dark recess, as on the street side."""
    if deep:
        side.quad(c - w / 2 - 0.12, c + w / 2 + 0.12, h - 0.1, h + tall + 0.5, 0.03, 'recess')
    side.window(c - w / 2, c + w / 2, h, h + tall, cols=3, frame='trim', sill='trim', trim=0.1)


def wall(side, centres, floors=FLOORS, deep=False, w=4.4, base=None):
    """Brick, then the pale top storey with a joint line, and a window under each centre on every floor above ground."""
    side.wall(base, FLOORS[3], 'brick')
    side.wall(FLOORS[3], EAVE, 'cream')
    side.band(FLOORS[3] - 0.18, FLOORS[3] + 0.12, 0.12, 'trim', bottom=False)
    side.band(EAVE - 0.45, EAVE + 0.1, 0.4, 'cap')
    if base is None:
        side.foot(0.5, 0.06, 'concrete')
    for c in centres:
        for f in floors:
            if f + 0.6 > K.ground(*side.at(c)):
                window(side, c, f + 0.95, w, deep=deep)


def slope(pts):
    K.up([(*B.at(u, v), h) for u, v, h in pts], 'metal')


# ---- the south wing ------------------------------------------------------------------------------
south = B.side((W0, S0), (E0, S0), 's')
wall(south, [c - W0 for c in (3.9, 17.9, 24.3, 30.7, 37.1, 43.5)], deep=True)
g = K.ground(*south.at(11.4)) + 0.15    # the glazed stair and the door at its foot
south.quad(9.1, 13.7, g, EAVE - 0.5, 0.06, 'trim')
rows = 7
for i in range(rows):
    h0 = g + 0.1 + (EAVE - 0.7 - g) * i / rows
    for j in range(3):
        south.quad(9.3 + j * 1.45, 10.65 + j * 1.45, h0 + 0.08, h0 + (EAVE - 0.7 - g) / rows - 0.12, 0.1, K.lit())
south.band(g + 2.75, g + 2.95, 1.5, 'cap', 8.7, 14.1)
for u, v0, v1, f in ((W0, N0, S0, 'w'), (E0, N0, S0, 'e')):
    s = B.side((u, v0), (u, v1), f)
    s.wall(None, EAVE, 'brick')
    p = [(v0, EAVE), (v1, EAVE), (v1 - 8.9, RIDGE), (v0 + RUN, RIDGE)]
    K.poly([(*B.at(u, v), h) for v, h in p], 'cream', (s.n.x, s.n.y, 0))
    s.window(16.9, 19.3, FLOORS[2] + 0.95, FLOORS[2] + 3.1, cols=2, frame='trim', sill='trim')
    s.window(16.9, 19.3, FLOORS[3] + 0.95, FLOORS[3] + 3.1, cols=2, frame='trim', sill='trim')
wall(B.side((W0, N0), (NW, N0), 'n'), [3.0])
wall(B.side((NE, N0), (E0, N0), 'n'), [4.0, 10.6, 17.0])
slope([(W0, S0, EAVE), (E0, S0, EAVE), (E0, S0 - 8.9, RIDGE), (W0, S0 - 8.9, RIDGE)])
slope([(W0, N0, EAVE), (NW, N0, EAVE), (NW + RUN, N0 + RUN, RIDGE), (W0, N0 + RUN, RIDGE)])
slope([(NE, N0, EAVE), (E0, N0, EAVE), (E0, N0 + RUN, RIDGE), (NE - RUN, N0 + RUN, RIDGE)])
B.rect_roof(W0, E0, N0 + RUN, S0 - 8.9, RIDGE - 0.05, 'flat')

# ---- the north wing ------------------------------------------------------------------------------
wall(B.side((NW, 0), (NW, N0), 'w'), [3.6 + 6.3 * i for i in range(8)])
wall(B.side((NE, 0), (NE, 19.4), 'e'), [3.6, 9.9, 16.0])
wall(B.side((NE, 19.4), (NE, 32.8), 'e'), [3.4, 10.0], FLOORS[3:])
east = B.side((NE, 32.8), (NE, N0), 'e')
wall(east, [9.4, 15.4])
wall(east, [3.4], FLOORS[2:])
g = K.ground(*east.at(3.4)) + 0.15      # the main door, beside the half-round room
east.window(1.0, 5.8, g, g + 3.0, cols=4, rows=2, frame='frame', glass='glass', trim=0.14)
east.band(g + 3.3, g + 3.6, 2.4, 'cap', 0.4, 6.4)
north = B.side((NW, 0), (NE, 0), 'n')
wall(north, [2.9])
K.poly([(*B.at(u, 0), h) for u, h in ((NW, EAVE), (NE, EAVE), (NE - RUN, RIDGE), (NW + RUN, RIDGE))], 'cream', (north.n.x, north.n.y, 0))
slope([(NW, 0, EAVE), (NW, N0, EAVE), (NW + RUN, N0 + RUN, RIDGE), (NW + RUN, 0, RIDGE)])
slope([(NE, 0, EAVE), (NE, N0, EAVE), (NE - RUN, N0 + RUN, RIDGE), (NE - RUN, 0, RIDGE)])
B.rect_roof(NW + RUN, NE - RUN, 0, N0 + RUN, RIDGE - 0.05, 'flat')
for a, b in (((NW + RUN, 0), (NW + RUN, N0 + RUN)), ((NE - RUN, 0), (NE - RUN, N0 + RUN)), ((W0, S0 - 8.9), (E0, S0 - 8.9)),
             ((W0, N0 + RUN), (NW + RUN, N0 + RUN)), ((NE - RUN, N0 + RUN), (E0, N0 + RUN))):
    K.ridge((*B.at(*a), RIDGE), (*B.at(*b), RIDGE), 'cap', w=0.5)
for u, v, w, d, h in ((15.0, 3.0, 2.6, 2.0, 0.9), (16.2, 20.5, 3.4, 4.2, 1.1), (15.4, 39.0, 3.0, 3.4, 1.0), (16.0, 52.5, 1.0, 1.0, 0.8),
                      (15.5, 60.4, 3.4, 2.8, 1.0), (20.4, 60.4, 3.2, 2.8, 1.0), (30.0, 60.6, 4.0, 2.8, 1.1), (6.0, 60.6, 1.2, 1.2, 0.7)):
    B.unit(u, v, w, d, RIDGE - 0.1, RIDGE + h, 'unit', 'flat')

# ---- the two brick towers, and the lower blocks behind them ----------------------------------------
TOWER = 26.0
for u0, u1, v0, v1 in ((-3.8, 4.5, 60.2, 65.4), (45.0, 53.9, 59.3, 65.6)):
    for a, b, f in (((u0, v0), (u1, v0), 'n'), ((u0, v1), (u1, v1), 's'), ((u0, v0), (u0, v1), 'w'), ((u1, v0), (u1, v1), 'e')):
        s = B.side(a, b, f)
        s.wall(None, TOWER, 'brick')
        coping(s, TOWER, 'trim')
        if f == 's':
            m = 2.0 if u0 < 0 else 6.2
            s.quad(m - 0.3, m + 1.9, TOWER - 5.4, TOWER - 4.7, 0.05, 'recess')
            s.band(TOWER - 5.6, TOWER - 5.4, 0.1, 'trim', m - 0.4, m + 2.0)
    B.rect_roof(u0, u1, v0, v1, TOWER - 0.4, 'flat')
for u0, u1, v0, v1, h, faces in ((-3.8, W0, N0, 60.2, 12.0, 'nw'), (E0, 52.0, N0, 59.3, 18.2, 'ne')):
    for a, b, f in (((u0, v0), (u1, v0), 'n'), ((u0, v0), (u0, v1), 'w'), ((u1, v0), (u1, v1), 'e')):
        if f in faces:
            s = B.side(a, b, f)
            s.wall(None, h, 'brick')
            coping(s, h, 'trim')
            if f == 'e':
                for fl in FLOORS[1:3]:
                    s.window(2.6, 5.6, fl + 1.0, fl + 3.1, cols=2, frame='trim', sill='trim')
    B.rect_roof(u0, u1, v0, v1, h - 0.4, 'flat')

# ---- the half-round room ---------------------------------------------------------------------------
LOW = 12.7
arc = [(NE + 6.6 * math.sin(math.pi * i / 12), 26.1 - 6.6 * math.cos(math.pi * i / 12)) for i in range(13)]
for p, q in zip(arc, arc[1:]):
    s = B.side(p, q, 'e')
    s.wall(None, LOW, 'brick')
    s.quad(0, s.L, LOW - 1.0, LOW - 0.75, 0.06, 'trim')
    coping(s, LOW, 'trim', out=0.08, s0=0, s1=s.L)
B.roof(arc, LOW - 0.35, 'flat')

# ---- the north end's stair, and the glazed bridge to the building next door -------------------------
STAIR = 17.0
for a, b, f in (((11.0, -10.2), (17.0, -10.2), 'n'), ((11.0, -10.2), (11.0, 0), 'w'), ((17.0, -10.2), (17.0, 0), 'e')):
    s = B.side(a, b, f)
    s.wall(None, STAIR, 'brick')
    coping(s, STAIR, 'trim')
B.rect_roof(11.0, 17.0, -10.2, 0, STAIR - 0.4, 'flat')
s = B.side((11.0, -10.2), (11.0, 0), 'w')
s.window(3.6, 6.6, FLOORS[2] + 0.9, FLOORS[2] + 3.4, cols=2, frame='trim', sill='trim')
FLOOR = 11.3                            # the bridge's floor, level with the laboratories' at its far end
K.box(B.ring(17.0, 19.6, -5.5, 0), None, FLOOR + 3.9, 'brick', top='flat')
bridge = [(553.7, 103.9), (566.7, 99.6), (566.8, 97.9), (569.9, 98.1), (569.7, 101.8), (554.8, 106.8), (553.7, 107.0)]
mid = (561.8, 103.0)
for i in (0, 1, 3, 4):
    s = Side(K, bridge[i], bridge[i + 1], mid if i in (0, 4) else (568.3, 100.0))
    s.wall(FLOOR - 0.7, FLOOR + 0.35, 'cap')
    s.wall(FLOOR + 3.1, FLOOR + 3.7, 'cap')
    n = max(1, round(s.L / 1.45))
    s.wall(FLOOR + 0.35, FLOOR + 3.1, 'frame')
    for j in range(n):
        a, b = s.L * j / n + 0.06, s.L * (j + 1) / n - 0.06
        s.quad(a, b, FLOOR + 0.42, FLOOR + 3.03, 0.05, K.lit())
K.flat(bridge, FLOOR + 3.7, 'flat')
K.flat(bridge, FLOOR - 0.7, 'concrete', up=False)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
