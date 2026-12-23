# Builds the Electrical and Mechanical Engineering building (WSU, 1986) for Pullman Live (decision 0220): its
# true shape, painted in the storybook style.
#
# It fills the corner between Sloan Hall and Dana Hall, on ground that drops three storeys from NE Spokane
# Street to the lane behind. Its shape comes from OpenStreetMap's outline and from the parts of it drawn on
# WSU's published floor plans of Dana Hall; the ground is the lidar survey's and the roofs are from the aerial
# view. The tower's street face is from WSU's own photo, taken from the footbridge over the street:
#   - a tall red brick tower: two blank shafts with a recessed middle between them, three columns of square
#     windows on three floors, each with a pale bar near its top, then a ledge and three louvres, the middle
#     one taller; under them the glass front and white doors the footbridge leads into;
#   - a low range from the tower to the laboratories at the back, with a pale glazed corridor on the yard side;
#   - two brick laboratory wings with dark flat roofs, each with a pale raised strip of rooflights.
#
# Estimates, not seen in a photo: the windows of the two laboratory wings and of the tower's back.
#
# usage: blender -b --python-exit-code 1 -P eme.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Electrical and Mechanical Engineering Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/eme.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('eme', GROUND, (585.95, 55.85), {
    'brick': ('brick', (0.54, 0.165, 0.085)),
    'panel': ('stone', (0.7, 0.68, 0.62)),
    'pale': ('trim', (0.86, 0.83, 0.75)),
    'cap': ('trim', (0.62, 0.62, 0.58)),
    'concrete': ('stone', (0.56, 0.54, 0.49)),
    'roof': ('flat_roof', (0.2, 0.23, 0.26)),
    'unit': ('trim', (0.72, 0.73, 0.71)),
    'recess': ('trim', (0.1, 0.09, 0.085)),
    'white': ('trim', (0.95, 0.94, 0.88)),
    'glass': ('glass', (0.08, 0.19, 0.2)),
    'glass_dark': ('glass', (0.035, 0.1, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=86, high=11.0, low=0.75)
B = Block(K, (626.3, 62.9), 3.92)      # Dana Hall's north-east corner, which both buildings are measured from
DOOR = 16.73                            # the footbridge's deck (src/overpasses.ts), where it meets the tower
FLOORS = (4.4, 8.5, 12.6, 16.7)         # the laboratories' floors above the lane
RANGE = 20.3                            # the roof of the range and the west laboratories
SOUTH = 19.2                            # the south wing's


def square_window(side, s, h, w=1.75, tall=2.05):
    """The tower's window: a dark recess, a pale bar near its top, the glass under it and a pale sill."""
    side.quad(s - w / 2 - 0.06, s + w / 2 + 0.06, h - 0.02, h + tall, 0.03, 'recess')
    side.quad(s - w / 2, s + w / 2, h + 0.06, h + tall * 0.7, 0.06, K.lit())
    side.quad(s - w / 2, s + w / 2, h + tall * 0.7 + 0.16, h + tall - 0.07, 0.06, K.lit())
    side.band(h + tall * 0.7, h + tall * 0.7 + 0.16, 0.12, 'pale', s - w / 2, s + w / 2)
    side.band(h - 0.18, h + 0.04, 0.14, 'pale', s - w / 2 - 0.1, s + w / 2 + 0.1)


def louvre(side, s0, s1, h0, h1):
    side.quad(s0, s1, h0, h1, 0.03, 'recess')
    n = max(3, round((h1 - h0) / 0.24))
    for i in range(n):
        h = h0 + (h1 - h0) * (i + 0.3) / n
        side.quad(s0 + 0.05, s1 - 0.05, h, h + 0.1, 0.06, 'cap')


# ---- the tower ----------------------------------------------------------------------------------
E0, W0, N0 = -1.2, -14.0, -13.4         # its street face, back and north side (v = 0 is its south side)
MID0, MID1, BACK = -10.6, -2.8, -2.0    # the recessed middle
T = DOOR + 19.7
FLANK = T - 0.5
for v0, v1 in ((N0, MID0), (MID1, 0.0)):    # the two blank shafts, which hold the stairs
    f = B.side((E0, v0), (E0, v1), 'e')
    f.wall(None, FLANK, 'brick')
    f.foot(0.5, 0.06, 'concrete')
    coping(f, FLANK, 'cap')
    for v, face in ((v0, 'n'), (v1, 's')):
        s = B.side((-6.0, v), (E0, v), face)
        s.wall(None, FLANK, 'brick')
        coping(s, FLANK, 'cap')
    s = B.side((-6.0, v0), (-6.0, v1), 'w')
    s.wall(FLANK - 1.2, FLANK, 'brick')
    coping(s, FLANK, 'cap')
    B.rect_roof(-6.0, E0, v0, v1, FLANK - 0.9, 'roof')
mid = B.side((BACK, MID0), (BACK, MID1), 'e')
mid.wall(DOOR + 4.1, DOOR + 16.0, 'brick')
mid.band(DOOR + 15.86, DOOR + 16.08, 0.22, 'pale')
top = B.side((BACK - 0.7, MID0), (BACK - 0.7, MID1), 'e')      # the louvres' wall, set back above the ledge
top.wall(DOOR + 15.9, T, 'brick')
coping(top, T, 'cap')
K.up([(*p, DOOR + 16.0) for p in B.ring(BACK - 0.7, BACK, MID0, MID1)], 'cap')
C = mid.L / 2
for i in (-1, 0, 1):
    for h in (5.8, 9.1, 12.4):
        square_window(mid, C + i * 2.45, DOOR + h)
    louvre(top, C + i * 2.45 - 0.8, C + i * 2.45 + 0.8, DOOR + 16.25, DOOR + (17.7 if i == 0 else 17.05))
for a, b, f in (((W0, N0), (-5.9, N0), 'n'), ((W0, 0), (-5.9, 0), 's'), ((W0, N0), (W0, 0), 'w')):
    s = B.side(a, b, f)
    s.wall(None, T, 'brick')
    coping(s, T, 'cap')
    if f == 'w':
        for i in range(4):
            for h in (5.8, 9.1, 12.4):
                square_window(s, 1.9 + i * 3.2, DOOR + h)
for a, b, f in (((-5.95, N0), (-5.95, MID0), 'e'), ((-5.95, MID1), (-5.95, 0), 'e'), ((-5.95, MID0), (BACK - 0.7, MID0), 'n'), ((-5.95, MID1), (BACK - 0.7, MID1), 's')):
    s = B.side(a, b, f)
    s.wall(FLANK - 0.9, T, 'brick')
    coping(s, T, 'cap')
B.rect_roof(W0, -5.95, N0, 0, T - 0.9, 'roof')
B.rect_roof(-5.95, BACK - 0.7, MID0, MID1, T - 0.9, 'roof')
B.unit(-9.6, -6.7, 4.6, 6.4, T - 0.9, T + 0.9, 'cap', 'roof')
B.unit(-3.6, -1.4, 1.6, 1.2, FLANK - 0.9, FLANK + 0.3)


def entrance(floor, tall, landing):
    """A glass front across the recess: white double doors in the middle, dark glass to each side."""
    g = B.side((BACK - 0.5, MID0), (BACK - 0.5, MID1), 'e')
    g.quad(0, g.L, floor - 1.2, floor + tall + 0.1, 0, 'recess')
    for a, b, n in ((0.35, C - 1.25, 2), (C + 1.25, g.L - 0.35, 2)):
        w = (b - a) / n
        for i in range(n):
            for h0, h1 in ((0.15, 1.5), (1.62, 2.75), (2.87, tall - 0.12)):
                g.quad(a + i * w + 0.05, a + (i + 1) * w - 0.05, floor + h0, floor + h1, 0.05, K.lit())
    g.quad(C - 1.15, C + 1.15, floor, floor + tall - 0.05, 0.05, 'white')
    for a, b in ((C - 0.98, C - 0.12), (C + 0.12, C + 0.98)):
        g.quad(a, b, floor + 0.3, floor + 2.0, 0.08, 'glass')
        g.quad(a, b, floor + 2.4, floor + tall - 0.2, 0.08, 'glass')
    K.down([(*p, floor + tall) for p in B.ring(BACK - 0.5, BACK, MID0, MID1)], 'pale')
    for x in (C - 2.4, C + 2.4):        # lamps in the recess's ceiling
        p = g.at(x, 0.25)
        K.down([(p[0] + a, p[1] + b, floor + tall - 0.03) for a, b in ((-0.15, -0.15), (0.15, -0.15), (0.15, 0.15), (-0.15, 0.15))], 'lamp')
    m = (MID0 + MID1) / 2
    K.box(B.ring(BACK - 0.5, E0 - 0.1, MID0 + 0.02, MID1 - 0.02), floor - 0.45, floor, 'concrete', bottom=True)
    K.box(B.ring(E0 - 0.1, landing, m - 1.5, m + 1.5), floor - 0.45, floor, 'concrete', bottom=True)


entrance(DOOR, 4.1, 0.55)
STREET = max(K.ground(*B.at(E0, v)) for v in (MID0, C + MID0, MID1)) + 0.25
low = B.side((BACK, MID0), (BACK, MID1), 'e')
low.wall(STREET + 3.0, DOOR - 0.2, 'brick')
low.wall(None, STREET, 'concrete')
entrance(STREET, 3.0, E0 + 0.6)

# ---- the low range between the tower and the laboratories -----------------------------------------
yard = B.side((-41.5, -1.6), (W0, -1.6), 's')
yard.wall(None, RANGE, 'panel')
for h0, h1 in ((5.5, 7.6), (9.4, 11.7), (13.5, 15.8), (17.4, 19.4)):
    yard.window(0.4, yard.L - 0.4, h0, h1, cols=18, frame='pale', glass='glass' if h0 != 13.5 else 'glass_dark', bar=0.14, trim=0.1)
coping(yard, RANGE, 'pale')
B.rect_roof(-59.0, W0, -14.5, -1.6, RANGE - 0.2, 'roof')
back = B.side((-59.0, -14.5), (W0, -14.5), 'n')
back.wall(RANGE - 2.5, RANGE, 'brick')
coping(back, RANGE, 'cap')
B.unit(-57.0, -9.4, 3.6, 4.0, RANGE - 0.2, RANGE + 2.7, 'brick', 'roof')     # the lift's head
B.unit(-53.4, -10.4, 1.5, 4.2, RANGE - 0.2, RANGE + 1.0)
B.unit(-37.5, -8.0, 1.6, 1.2, RANGE - 0.2, RANGE + 0.7)
B.unit(-28.0, -6.5, 1.4, 1.4, RANGE - 0.2, RANGE + 0.6)


def raised(u0, u1, v0, v1, h):
    """The pale strip of rooflights standing up from a laboratory's roof."""
    K.box(B.ring(u0, u1, v0, v1), h - 0.2, h + 2.5, 'white', top='roof')
    for a, b, f in (((u0, v0), (u1, v0), 'n'), ((u0, v1), (u1, v1), 's'), ((u0, v0), (u0, v1), 'w'), ((u1, v0), (u1, v1), 'e')):
        s = B.side(a, b, f)
        coping(s, h + 2.5, 'cap', thick=0.18)
        if f == 'n':
            s.window(0.6, s.L - 0.6, h + 0.7, h + 2.0, cols=10, frame='cap')


# ---- the west laboratories ----------------------------------------------------------------------
WL, WR, VN, VS = -75.7, -58.9, -43.0, 0.2
for a, b, f, n in (((WL, VN), (WL, VS), 'w', 10), ((WL, VN), (WR, VN), 'n', 4), ((WL, VS), (WR, VS), 's', 3)):
    s = B.side(a, b, f)
    s.wall(None, RANGE, 'brick')
    s.foot(0.7, 0.08, 'concrete')
    coping(s, RANGE, 'cap')
    bay = s.L / n
    for i in range(n):
        for h in FLOORS:
            if h - 0.6 > K.ground(*s.at((i + 0.5) * bay)) and not (f == 's' and i == 2):
                square_window(s, (i + 0.5) * bay, h + 0.95, 2.2 if f == 'w' else 1.9)
s = B.side((WL, VN), (WL, VS), 'w')     # the doors to the lane
g = K.ground(*s.at(24.0)) + 0.12
s.window(22.9, 25.1, g, g + 2.35, cols=2, frame='white', glass='glass_dark', trim=0.16)
s.band(g + 2.75, g + 2.95, 1.3, 'cap', 22.2, 25.8)
s.band(g - 1.0, g, 1.3, 'concrete', 22.3, 25.7)
B.rect_roof(WL, WR, VN, VS, RANGE - 0.2, 'roof')
raised(WL + 0.6, WR - 0.6, -26.4, -15.6, RANGE)
B.unit(-67.5, -21.4, 5.4, 4.6, RANGE + 2.5, RANGE + 3.4)
B.unit(-72.6, -40.6, 0.9, 2.2, RANGE - 0.2, RANGE + 0.7)
B.unit(-68.4, -9.8, 1.8, 1.2, RANGE - 0.2, RANGE + 0.6)

# ---- the south wing -----------------------------------------------------------------------------
SL, SR, SV = -59.1, -41.5, 38.8
for a, b, f, n in (((SL, 0.2), (SL, SV), 'w', 8), ((SR, -1.6), (SR, SV), 'e', 8), ((SL, SV), (SR, SV), 's', 4)):
    s = B.side(a, b, f)
    s.wall(None, SOUTH, 'brick')
    s.foot(0.6, 0.08, 'concrete')
    coping(s, SOUTH, 'cap')
    bay = s.L / n
    for i in range(n):
        c = (i + 0.5) * bay
        for h in FLOORS[:3]:
            if (f == 'e' and h < 8) or (f == 's' and i in (1, 2)) or h - 0.6 < K.ground(*s.at(c)):
                continue
            square_window(s, c, h + 0.95, 2.2 if f == 'w' else 1.75)
s = B.side((SR, -1.6), (SR, SV), 'e')   # the roll-up door to the yard
g = K.ground(*s.at(12.0)) + 0.05
s.quad(10.2, 13.8, g, g + 3.2, 0.05, 'cap')
for i in range(8):
    s.quad(10.35, 13.65, g + 0.05 + i * 0.38, g + 0.36 + i * 0.38, 0.08, 'unit')
B.rect_roof(SL, SR, -1.6, SV, SOUTH - 0.2, 'roof')
s = B.side((SL, -1.6), (SR, -1.6), 's')
s.wall(SOUTH - 0.3, RANGE, 'brick')
coping(s, RANGE, 'cap')
raised(SL + 0.6, SR - 0.6, 11.5, 22.3, SOUTH)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
