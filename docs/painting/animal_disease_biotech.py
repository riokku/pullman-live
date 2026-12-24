# Builds the Animal Disease Biotechnology Facility (NAC Architecture, 1990s) for Pullman Live (decision 0239): its
# true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground. Its look is from the College of Veterinary
# Medicine's own photos: one of the north-east corner and the two sides beside it, and two of the north side (2023).
# The aerial view gives the roof:
#   - dark red brick under a broad pale stone cap, with square windows cut deep into it in three rows, each between
#     a pale lintel and a pale sill, and a pale band under the lowest;
#   - a corner that curves inward: eight windows to a floor, over a row of brick piers with dark glass behind;
#   - the bowed north side: four windows, a tall glazed bay two floors high in three parts, then three more;
#   - the south-east side: twelve windows to a floor, the top floor's last seven in a box that juts out over a pale
#     sloping underside, with a glazed end;
#   - a white roof with three white plant rooms.
#
# Estimates: the south-west and west sides (no photo shows them), the doors, and the heights, read from the photos by the
# width of the bays; the aerial view's lean agrees with them.
#
# usage: blender -b --python-exit-code 1 -P animal_disease_biotech.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Animal Disease Biotech Fac." --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/animal_disease_biotech.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Kit, Side, coping, facets, louvre, punched  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
CX, CZ = 1419.94, 247.02
K = Kit('animal_disease_biotech', GROUND, (CX, CZ), {
    'brick': ('brick', (0.47, 0.17, 0.12)),
    'stone': ('trim', (0.76, 0.73, 0.65)),
    'white': ('trim', (0.86, 0.87, 0.86)),
    'roof': ('flat_roof', (0.8, 0.81, 0.8)),
    'frame': ('trim', (0.13, 0.15, 0.15)),
    'recess': ('trim', (0.09, 0.08, 0.08)),
    'slat': ('trim', (0.55, 0.56, 0.55)),
    'door': ('trim', (0.3, 0.3, 0.3)),
    'glass': ('glass', (0.1, 0.15, 0.17)),
    'glass_dark': ('glass', (0.05, 0.08, 0.09)),
}, seed=47, high=12.0, low=0.7)


def at(x, y):
    return (CX + x, CZ - y)


# The outline's corners, as the footprint tool prints them.
NORTH = [at(*p) for p in ((-21.74, 20.32), (-13.64, 19.42), (-7.94, 17.72), (-2.84, 15.52), (2.16, 13.22), (6.56, 11.42), (13.86, 8.02))]
CORNER = [at(*p) for p in ((13.86, 8.02), (12.26, 4.72), (12.06, 1.42), (12.56, -2.08), (13.76, -4.78), (15.56, -7.48), (20.76, -10.38))]
M, N, O, P, Q, A = (at(*p) for p in ((20.76, -10.38), (1.36, -49.18), (-26.34, -35.18), (-14.84, -1.78), (-23.54, -0.98), (-21.74, 20.32)))
INSIDE = at(0, 0)
BAND0, BAND1, TOP = 3.9, 4.85, 19.0
ROWS = ((5.85, 1.5), (10.45, 1.5), (15.05, 1.5))
WALL = TOP - 0.95                       # the brick stops here, under the pale cap
W = 1.5


def cap(side, s0=None, s1=None):
    side.band(WALL, WALL + 0.3, 0.1, 'stone', s0 or 0.0, s1, ends=False, top=False)
    side.quad(s0 or 0.0, side.L if s1 is None else s1, WALL + 0.3, TOP, 0.06, 'stone')
    coping(side, TOP, 'stone', deep=0.45, out=0.14, thick=0.2, s0=s0 or 0.0, s1=side.L if s1 is None else s1)


def band(side, s0=0.0, s1=None):
    side.band(BAND0, BAND1, 0.08, 'stone', s0, s1, ends=False)


def piers(side, s0=0.0, s1=None, opening=None):
    """The ground floor's openings between brick piers: dark glass set well back under a pale bar."""
    s1 = side.L if s1 is None else s1
    mid, w = (s0 + s1) / 2, opening or (s1 - s0) - 0.75
    g = min(K.ground(*side.at(s)) for s in (s0, mid, s1))
    punched(side, [mid], ((g + 0.35, BAND0 - g - 0.35),), w, None, BAND0, 'brick', depth=0.95, s0=s0, s1=s1, lintel=None, sill='stone', cols=2)
    side.band(BAND0 - 0.95, BAND0 - 0.72, -0.35, 'stone', mid - w / 2, mid + w / 2, ends=False)


def dots(side, centres, h):
    for s in centres:
        side.quad(s - 0.13, s + 0.13, h - 0.13, h + 0.13, 0.04, 'stone')


def curve(points, cuts):
    pts = facets(points, cuts)
    return [Side(K, a, b, INSIDE) for a, b in zip(pts, pts[1:])]


ring = []                               # the roof's edge, gathered as the walls go round

# ---- the corner that curves inward --------------------------------------------------------------------
corner = curve(CORNER, [1.75 + 2.4 * i for i in range(9)])
for i, s in enumerate(corner):
    if i in (0, len(corner) - 1):
        s.wall(None, WALL, 'brick')
    else:
        piers(s)
        punched(s, [s.L / 2], ROWS, 1.55, BAND0, WALL, 'brick', depth=0.3)
    band(s)
    cap(s)
for s in corner[2:8:2]:
    dots(s, [s.L / 2], 8.7)
g = K.ground(*corner[4].at(1.2, 0.6)) + 0.12      # a way in, among the piers
corner[4].quad(0.4, corner[4].L - 0.4, g, g + 2.5, -0.5, 'frame')
for a in (0.48, corner[4].L / 2 + 0.03):
    corner[4].quad(a, a + corner[4].L / 2 - 0.51, g + 0.06, g + 2.4, -0.46, 'glass')

# ---- the bowed north side, from its east end -----------------------------------------------------------
north = curve(NORTH[::-1], [3.6 + 2.8 * i for i in range(12)])
for i, s in enumerate(north):
    if i == 0:
        s.wall(None, WALL, 'brick')
        s.band(0.0, WALL, 0.02, 'recess', 0.85, 1.25, ends=False, top=False, bottom=False)
    elif i == len(north) - 1:
        s.wall(None, WALL, 'brick')
    else:
        piers(s)
        if 5 <= i <= 7:                 # the tall glazed bay: three floors of glass between pale sills
            wide = s.L - (0.35 if i == 6 else 1.1)
            punched(s, [s.L / 2], ROWS[:1], W, BAND0, 9.4, 'brick')
            punched(s, [s.L / 2], ((9.65, 2.55), (12.45, 1.85), (14.55, 2.35)), wide, 9.4, WALL, 'brick', depth=0.75, cols=2 if i == 6 else 1, lintel='stone' if i != 6 else 'stone')
        else:
            punched(s, [s.L / 2], ROWS, W, BAND0, WALL, 'brick')
        if i % 2:
            dots(s, [s.L / 2], 8.7)
    band(s)
    cap(s)

# ---- the south-east side -------------------------------------------------------------------------------
east = Side(K, M, N, INSIDE)
FIRST, PITCH, BOX, END, OUT = 4.93, 2.94, 13.0, 38.2, 1.15
centres = [FIRST + PITCH * i for i in range(12)]
for c in (FIRST - 1.2, FIRST + 1.74):   # two of the ground floor's openings carry on round the corner
    piers(east, c - 1.35 + 1.0, c + 1.35 + 1.0)
east.wall(None, BAND0, 'brick', 0.0, FIRST - 1.55)
east.wall(None, BAND0, 'brick', FIRST + 4.09)
band(east)
punched(east, centres, ROWS[:2], W, BAND0, 13.4, 'brick')
punched(east, centres[:3], ROWS[2:], W, 13.4, WALL, 'brick', s1=BOX)
east.band(0.0, WALL, 0.02, 'recess', 0.85, 1.25, ends=False, top=False, bottom=False)
cap(east, 0.0, BOX)
dots(east, centres[2:], 8.7)
box = Side(K, east.at(BOX, OUT), east.at(east.L, OUT), INSIDE)      # the box that juts out, and the pier it dies into
punched(box, [c - BOX for c in centres[5:]], ROWS[2:], W, 14.1, WALL, 'brick')
dots(box, [c - BOX for c in centres[5:]], 17.35)
cap(box)
box.quad(0, END - BOX, 13.15, 14.1, 0.05, 'stone')
box.quad(END - BOX, box.L, 13.15, 14.1, 0.0, 'brick')
K.down([(*east.at(BOX), 12.6), (*east.at(END), 12.6), (*box.at(END - BOX, 0.05), 13.15), (*box.at(0, 0.05), 13.15)], 'stone')
box.wall(None, 13.15, 'brick', END - BOX)
face = Side(K, east.at(END), east.at(END, OUT), east.at(END + 2, 0))
face.wall(None, 13.4, 'brick')
end = Side(K, east.at(BOX), east.at(BOX, OUT), east.at(BOX + 2, 0))  # its glazed end
end.wall(14.1, WALL, 'glass_dark')
K.poly([(*end.at(0), 12.6), (*end.at(OUT + 0.05), 13.15), (*end.at(OUT + 0.05), 14.1), (*end.at(0), 14.1)], 'stone', (end.n.x, end.n.y, 0))
end.quad(OUT - 0.3, OUT, 14.1, WALL, 0.03, 'brick')
for h in (14.1, 15.4, 16.7):
    end.quad(0, OUT - 0.3, h, h + 0.1, 0.03, 'frame')
cap(end)

# ---- the south-west and west sides (estimated) -------------------------------------------------------------
N2 = east.at(east.L, OUT)
south = Side(K, N2, O, INSIDE)
sc = [3.6 + 2.94 * i for i in range(9)]
g = max(K.ground(*south.at(s)) for s in (2, 10, 20, 28))
south.wall(None, 6.6, 'brick')
punched(south, sc, ((10.45, 1.5), (15.05, 1.5)), W, 6.6, WALL, 'brick')
for c in (9.5, 21.3):
    g = K.ground(*south.at(c, 0.8)) + 0.12
    south.quad(c - 1.05, c + 1.05, g - 0.1, g + 2.4, 0.05, 'frame')
    for a in (-0.97, 0.03):
        south.quad(c + a, c + a + 0.94, g, g + 2.28, 0.08, 'door')
    south.band(g + 2.7, g + 2.95, 1.1, 'stone', c - 1.5, c + 1.5)
west = Side(K, O, P, INSIDE)
wc = [4.0 + 2.94 * i for i in range(10)]
west.wall(None, 6.6, 'brick')
punched(west, wc, ((10.45, 1.5), (15.05, 1.5)), W, 6.6, WALL, 'brick')
notch = Side(K, P, Q, at(-18, 6))
link = Side(K, Q, A, INSIDE)
for s in (notch, link):
    s.wall(None, WALL, 'brick')
for s in (south, west, notch, link):
    cap(s)

# ---- the roof and its plant rooms ------------------------------------------------------------------------
for s in corner:
    ring.append(tuple(s.a))
ring += [M, east.at(BOX), east.at(BOX, OUT), N2, O, P, Q, A]
ring += [tuple(s.a) for s in reversed(north)][:-1]
K.flat(ring, TOP - 0.45, 'roof')


def room(corners, top, vents=0):
    pts = [(x, z) for x, z in corners]
    K.box(pts, TOP - 0.5, top, 'white')
    c = (sum(p[0] for p in pts) / 4, sum(p[1] for p in pts) / 4)
    for p, q in zip(pts, pts[1:] + pts[:1]):
        coping(Side(K, p, q, c), top, 'white', deep=0.3, out=0.08, thick=0.2)
    for i in range(vents):
        t = (i + 1) / (vents + 1)
        x, z = pts[0][0] + (pts[3][0] - pts[0][0]) * t, pts[0][1] + (pts[3][1] - pts[0][1]) * t
        x, z = x + (c[0] - pts[0][0]) * 0.4, z + (pts[1][1] - pts[0][1]) * 0.5
        K.box([(x - 0.5, z - 0.5), (x + 0.5, z - 0.5), (x + 0.5, z + 0.5), (x - 0.5, z + 0.5)], top, top + 0.8, 'slat')
    return [Side(K, p, q, c) for p, q in zip(pts, pts[1:] + pts[:1])]


long = room([(1418.0, 247.4), (1426.3, 251.6), (1411.9, 283.4), (1403.8, 279.9)], 22.6, 2)
louvre(long[2], 1.5, 7.0, 19.6, 21.8)
square = room([(1425.0, 255.4), (1432.6, 259.2), (1427.3, 271.0), (1419.6, 267.4)], 22.0, 1)
louvre(square[1], 3.0, 9.0, 19.5, 21.2)
room([(1413.2, 243.6), (1418.0, 246.0), (1415.2, 252.0), (1410.3, 249.8)], 21.4)
room([(1409.6, 236.4), (1414.4, 238.6), (1412.6, 243.0), (1407.8, 240.8)], 19.7)
K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
