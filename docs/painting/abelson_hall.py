# Builds Abelson Hall (WSU's Science Hall, 1935, rebuilt inside and over the top in the 1980s) for Pullman Live
# (decision 0230): its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground; the roofs are from the aerial view. Its look
# is from WSU's own photos of it: from the south-east, from the mall to the east, and of its north-east corner.
#   - two wings across its ends, joined by a long middle: a grey stone ground floor, a storey of banded brick
#     under a stone string course, two storeys of tall cream sash windows between brick piers, a deep pale
#     cornice, a brick attic and, over it all, red ribbed-metal plant rooms with louvres;
#   - a low block in front of the middle on the east side, stone below with a row of small windows above;
#   - the long glass roof over the middle, and clusters of silver fume pipes at both ends of it;
#   - the stone doorways in the middle of the north side and towards the west end of the south side.
#
# Estimates, not seen in a photo: the windows on the west side, and the south doorway behind its trees.
#
# usage: blender -b --python-exit-code 1 -P abelson_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Abelson Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/abelson_hall.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, sash, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('abelson_hall', GROUND, (887.66, 164.47), {
    'brick': ('brick', (0.45, 0.125, 0.07)),
    'attic': ('brick', (0.4, 0.115, 0.066)),
    'stone': ('stone', (0.74, 0.72, 0.66)),
    'pale': ('trim', (0.86, 0.85, 0.79)),
    'metal': ('siding', (0.64, 0.2, 0.11)),
    'metal_cap': ('trim', (0.42, 0.14, 0.08)),
    'roof': ('flat_roof', (0.72, 0.72, 0.7)),
    'unit': ('trim', (0.6, 0.62, 0.62)),
    'recess': ('trim', (0.09, 0.06, 0.05)),
    'slat': ('trim', (0.3, 0.1, 0.06)),
    'frame': ('trim', (0.93, 0.9, 0.78)),
    'silver': ('trim', (0.82, 0.85, 0.87)),
    'glassroof': ('glass', (0.24, 0.42, 0.4)),
    'glass': ('glass', (0.07, 0.17, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=32, seams=('metal',), high=13.0, low=0.7)
B = Block(K, (874.9, 130.2), 3.7)       # the outline's north-west corner

BASE, STRING, CORNICE, ATTIC = 4.2, 8.6, 17.0, 19.6     # the stone floor's top, the string course, the cornice, the brick's top
F2, F3, F4 = 5.1, 9.2, 13.2             # the sills of the brick floors
TALL = 2.95                             # the tall windows


def dress(side, s0=0.0, s1=None, base=True):
    """The bands every tall wall has: banded brick over the stone floor, the string course and the cornice."""
    s1 = side.L if s1 is None else s1
    if base:
        side.band(BASE - 0.02, BASE + 0.16, 0.16, 'pale', s0, s1, bottom=False)
        for h in (4.95, 5.85, 6.75, 7.65):              # the sunk lines in the banded brick
            side.quad(s0, s1, h, h + 0.07, 0.025, 'recess')
    side.band(STRING - 0.3, STRING + 0.15, 0.2, 'pale', s0, s1)
    side.quad(s0, s1, CORNICE - 0.75, CORNICE, 0.08, 'pale')
    side.band(CORNICE, CORNICE + 0.35, 0.5, 'pale', s0, s1)


def bays(side, centres, base=True, piers=True):
    """The windows of a wall: for each (place, width, panes across), one on every floor the ground lets show."""
    for s, w, cols in centres:
        g = K.ground(*side.at(s))
        if base and g < 1.6:
            sash(side, s, w, max(1.0, g + 0.5), 3.3, cols, 3, sill=None)
        if g < F2 - 0.6:
            sash(side, s, w, F2, F2 + 2.3, cols, 2)
        for h in (F3, F4):
            sash(side, s, w, h, h + TALL, cols, 3)
            side.quad(s - 0.14, s + 0.14, h - 0.62, h - 0.36, 0.05, 'pale') if h == F4 else None
    if piers:                                           # brick piers between the tall windows, with stone caps
        places = [c[0] for c in centres]
        for a, b, (_, wa, _), (_, wb, _) in zip(places, places[1:], centres, centres[1:]):
            m, w = (a + wa / 2 + b - wb / 2) / 2, max(0.5, (b - wb / 2 - a - wa / 2) - 0.45)
            side.band(STRING + 0.15, CORNICE - 1.1, 0.16, 'brick', m - w / 2, m + w / 2, top=False, bottom=False)
            side.band(CORNICE - 1.1, CORNICE - 0.8, 0.24, 'pale', m - w / 2 - 0.08, m + w / 2 + 0.08, top=False)


def even(length, n, w, cols=2, margin=1.4):
    step = (length - 2 * margin) / n
    return [(margin + step * (i + 0.5), w, cols) for i in range(n)]


def attic(u0, u1, v0, v1, top, faces='nesw', inset=0.35):
    """The red metal storey on a wing's roof, its walls just inside the brick's."""
    s = storey(B, u0 + inset, u1 - inset, v0 + inset, v1 - inset, ATTIC - 0.4, top, 'metal', 'roof', faces, cap='metal_cap')
    return s


WINGS = ((0.0, 29.65, 0.0, 10.5, 22.9), (-0.3, 30.1, 49.8, 60.7, 25.0))
for i, (u0, u1, v0, v1, top) in enumerate(WINGS):
    w = storey(B, u0, u1, v0, v1, None, ATTIC, 'brick', 'roof', cap='pale', base=('stone', BASE))
    for f, side in w.items():
        dress(side)
    ends = [(2.35, 1.0, 2), (5.35, 2.5, 4), (8.35, 1.0, 2)]
    bays(w['e'], ends)
    bays(w['w'], ends)
    out, inn = ('n', 's') if i == 0 else ('s', 'n')
    bays(w[out], even(w[out].L, 12, 1.25))
    bays(w[inn], [(s, 1.25, 2) for s in (19.6, 22.3, 25.0, 27.7)], base=False)     # the end that shows past the middle
    m = attic(u0, u1, v0, v1, top)
    for f, s in (('e', 2.6), ('e', 8.0), ('n' if i == 0 else 's', 27.0), ('w', 2.6)):
        if top > 23.5:
            louvre(m[f], s - 1.15, s + 1.15, ATTIC + 1.1, ATTIC + 3.6)

# ---- the long middle -----------------------------------------------------------------------------
M0, M1, N0, S0, MTOP = 1.4, 17.4, 10.5, 49.8, 24.4
mid = storey(B, M0, M1, N0, S0, None, ATTIC, 'brick', 'roof', 'ew', base=('stone', BASE))
for f in 'ew':
    dress(mid[f], base=f == 'w')
bays(mid['w'], even(mid['w'].L, 14, 1.25, margin=1.0))
bays(mid['e'], [(s, 1.25, 2) for s in (7.0 + 2.6 * i for i in range(11))], base=False)
up = storey(B, M0 + 0.3, M1 - 0.3, N0 - 0.4, S0 + 0.4, ATTIC - 0.4, MTOP, 'metal', 'roof', 'nesw', cap='metal_cap')
for i in range(5):                      # the row of big louvres over the low block
    louvre(up['e'], 8.0 + i * 4.9, 11.6 + i * 4.9, ATTIC + 1.3, ATTIC + 3.8)
for i in range(4):
    louvre(up['w'], 6.0 + i * 7.6, 9.4 + i * 7.6, ATTIC + 1.3, ATTIC + 3.8)

# ---- the glass roof over it ------------------------------------------------------------------------
G0, G1, V0, V1, EAVE, RIDGE = 2.0, 14.4, 12.5, 46.0, MTOP - 0.1, MTOP + 2.7
C = (G0 + G1) / 2
for a, b, f in (((G0, V0), (G0, V1), 'w'), ((G1, V0), (G1, V1), 'e'), ((G0, V1), (G1, V1), 's'), ((G0, V0), (G1, V0), 'n')):
    s = B.side(a, b, f)
    s.wall(MTOP - 0.6, EAVE + 0.3, 'unit')
p = lambda u, v, h: (*B.at(u, v), h)
hip = 3.2
K.up([p(G0, V0, EAVE + 0.3), p(G0, V1, EAVE + 0.3), p(C, V1 - 0.1, RIDGE), p(C, V0 + hip, RIDGE)], 'glassroof')
K.up([p(G1, V0, EAVE + 0.3), p(G1, V1, EAVE + 0.3), p(C, V1 - 0.1, RIDGE), p(C, V0 + hip, RIDGE)], 'glassroof')
K.up([p(G0, V0, EAVE + 0.3), p(G1, V0, EAVE + 0.3), p(C, V0 + hip, RIDGE)], 'glassroof')
K.poly([p(G0, V1, EAVE + 0.3), p(G1, V1, EAVE + 0.3), p(C, V1 - 0.1, RIDGE)], 'glassroof', (0, 1, 0.1))
K.ridge(p(C, V0 + hip, RIDGE), p(C, V1 - 0.1, RIDGE), 'pale', 0.3)
for u in (G0, G1):
    K.ridge(p(u, V0, EAVE + 0.3), p(C, V0 + hip, RIDGE), 'pale', 0.24)
    for i in range(1, 10):              # its glazing bars
        v = V0 + (V1 - V0) * i / 10
        K.ridge(p(u, v, EAVE + 0.3), p(C, max(v, V0 + hip), RIDGE), 'pale', 0.14)

# ---- the low block on the east side ----------------------------------------------------------------
L0, L1, LN, LS, LTOP = 17.4, 30.6, 15.5, 45.9, 9.1
low = storey(B, L0, L1, LN, LS, None, LTOP, 'brick', 'roof', 'nes', cap='pale', base=('stone', BASE + 0.4))
for f in 'nes':
    side = low[f]
    side.band(BASE + 0.38, BASE + 0.56, 0.16, 'pale', bottom=False)
    side.band(LTOP - 0.55, LTOP - 0.28, 0.3, 'pale')
    for h in (5.4, 6.3, 7.2):
        side.quad(0, side.L, h, h + 0.07, 0.025, 'recess')
for s, w, cols in even(low['e'].L, 11, 1.25):
    sash(low['e'], s, w, 5.5, 7.4, cols, 2)
for f in 'ns':
    sash(low[f], 7.0, 1.8, 5.5, 7.4, 3, 2)
B.unit(24.0, 13.9, 7.5, 1.5, 8.0, 10.6, 'unit', 'roof')      # plant in the corner by the north wing
B.unit(20.2, 42.0, 3.2, 3.6, LTOP - 0.5, LTOP + 0.9)
B.unit(26.5, 21.0, 2.0, 2.0, LTOP - 0.5, LTOP + 0.6)

# ---- on the roofs --------------------------------------------------------------------------------------
for u in (6.0, 15.0, 22.0):             # the three air handlers on the south wing
    B.unit(u, 55.2, 6.2, 4.2, 24.4, 25.9, 'unit', 'roof')
B.unit(27.0, 2.6, 1.8, 1.8, 22.3, 23.4)
for i in range(9):                      # the silver fume pipes, in two crowded clusters
    pipe(B, 5.4 + (i % 5) * 1.35, 3.2 + (i // 5) * 2.0 + (i % 2) * 0.5, 0.22, 22.3, 27.2 + (i * 7 % 5) * 0.45)
    pipe(B, 5.0 + (i % 5) * 1.35, 47.6 + (i // 5) * 1.6 + (i % 2) * 0.4, 0.24, MTOP - 0.5, 29.6 + (i * 3 % 5) * 0.5)
for v, h in ((3.7, 25.6), (48.2, 27.6)):    # the frames that hold them
    B.unit(8.0, v, 6.6, 0.12, h, h + 0.12, 'silver')

# ---- the doorways -------------------------------------------------------------------------------------


def doorway(side, s, step):
    """A pale stone surround with a stepped head, dark double doors in it, glass over them, a landing and a lamp each side."""
    g = K.ground(*side.at(s, 1.0)) + step
    side.band(g - 1.0, g + 4.3, 0.3, 'stone', s - 2.1, s + 2.1, bottom=False)
    side.band(g + 4.3, g + 4.75, 0.45, 'pale', s - 2.3, s + 2.3)
    side.quad(s - 1.25, s + 1.25, g, g + 3.5, 0.33, 'recess')
    for a in (-1.12, 0.06):
        side.quad(s + a, s + a + 1.06, g + 0.12, g + 2.3, 0.36, 'glass')
        side.quad(s + a, s + a + 1.06, g + 2.5, g + 3.38, 0.36, 'glass')
    K.box([side.at(s - 2.2, 0.0), side.at(s + 2.2, 0.0), side.at(s + 2.2, 1.9), side.at(s - 2.2, 1.9)], None, g, 'stone')
    for a in (-1.7, 1.7):
        side.quad(s + a - 0.13, s + a + 0.13, g + 2.3, g + 2.8, 0.36, 'lamp')


w = B.side((0.0, 0.0), (29.65, 0.0), 'n')
doorway(w, 14.8, 0.15)
s = B.side((-0.3, 60.7), (30.1, 60.7), 's')
doorway(s, 7.7, 0.15)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
