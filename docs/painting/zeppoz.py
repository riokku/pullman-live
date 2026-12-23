# Builds Zeppoz, the bowling alley and casino on SE Bishop Boulevard, for Pullman Live (decision
# 0218): its true shape from its outline and the lidar ground, matched to photos of 2020 to 2026.
#
# From the photos:
#   - the east front onto the parking lot: stucco painted in level bands (blue foot, coral line,
#     cream, tan, green, coral, tan, mauve) under a dark green cap;
#   - the main entrance in the middle: a tan canopy with green edges and neon round three faces, on
#     fat tan columns with yellow collars; over it the tower with its round top, the three tan
#     flutes, the red Z in its circle and ZEPPOZ in green; checkered wings, piers and pennants;
#   - Z's, the sports bar, across the south-east corner: the same again, smaller;
#   - the awning over the restaurant's doors, and the patio's planters, railings and umbrellas;
#   - the south side onto Bishop: cream ribbed metal under a green eave, the BOWLING CASINO gable on
#     its little annexe, and the bar's windows under a yellow awning;
#   - the green metal roof and the lower part along the north side, from the aerial view;
#   - the two pole signs, placed by sighting along two dash-camera photos of March 2020.
# Estimates: the heights (scaled from the doors), and the doors on the north side.
#
# usage: python -I zeppoz.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs Zeppoz --grid 4 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/zeppoz.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('trim', rgb(231, 222, 203)),         # the cream stucco
    'tan': ('trim', rgb(208, 170, 130)),
    'canopy': ('trim', rgb(222, 184, 138)),       # the canopy's lighter tan
    'peach': ('trim', rgb(232, 168, 108)),        # the orange band across the towers
    'coral': ('trim', rgb(222, 112, 78)),
    'mauve': ('trim', rgb(196, 160, 143)),
    'green': ('trim', rgb(38, 142, 84)),
    'cap': ('iron', rgb(34, 92, 72)),             # the dark green metal caps
    'blue': ('trim', rgb(82, 124, 148)),           # the blue foot of the walls
    'check': ('trim', rgb(140, 160, 184)),        # the grey-blue squares of the checkered bands
    'metal': ('trim', rgb(226, 222, 208)),        # the cream ribbed metal
    'rib': ('trim', rgb(196, 192, 178)),
    'roof': ('trim', rgb(112, 146, 120)),         # the green metal roof
    'seam': ('trim', rgb(140, 172, 146)),
    'flat': ('flat_roof', rgb(120, 140, 124)),
    'white': ('trim', rgb(222, 222, 214)),        # the white strips across the roof
    'yellow': ('trim', rgb(240, 200, 40)),
    'house': ('trim', rgb(244, 190, 84)),         # the BOWLING CASINO gable
    'red': ('trim', rgb(168, 44, 40)),
    'words': ('trim', rgb(150, 58, 46)),          # the brown-red words on the canopies
    'frame': ('iron', rgb(196, 196, 190)),        # the entrances' pale metal frames
    'dark': ('iron', rgb(58, 46, 42)),            # the bar's dark window frames, the awnings' tops
    'line': ('iron', rgb(70, 72, 72)),
    'door': ('trim', rgb(222, 212, 192)),
    'dock': ('siding', rgb(216, 212, 198)),
    'kit': ('iron', rgb(190, 192, 188)),
    'pole': ('iron', rgb(40, 60, 56)),
    'rail': ('iron', rgb(34, 34, 36)),
    'planter': ('wood', rgb(104, 70, 54)),
    'leaf': ('trim', rgb(62, 104, 46)),
    'leaf2': ('trim', rgb(128, 146, 66)),
    'gold': ('trim', rgb(238, 200, 96)),          # the pennants
    'orange': ('trim', rgb(240, 150, 84)),
    'pblue': ('trim', rgb(70, 110, 180)),
    'umb_r': ('trim', rgb(166, 38, 66)),
    'umb_b': ('trim', rgb(48, 128, 196)),
    'umb_t': ('trim', rgb(66, 188, 200)),
    'board': ('iron', rgb(38, 40, 44)),
    'sign_red': ('lamp', rgb(190, 34, 34)),
    'z_red': ('lamp', rgb(206, 48, 48)),
    'z_green': ('lamp', rgb(38, 150, 104)),
    'z_edge': ('trim', rgb(20, 74, 58)),
    'neon_g': ('lamp', rgb(110, 222, 140)),
    'neon_o': ('lamp', rgb(255, 128, 60)),
    'light': ('lamp', rgb(255, 236, 196)),
    'white_lit': ('lamp', rgb(255, 250, 236)),
    'gold_lit': ('lamp', rgb(255, 208, 70)),
    'screen': ('lamp', rgb(150, 178, 214)),
    'glass': ('glass', rgb(70, 108, 122)),
    'glass_dark': ('glass', rgb(42, 62, 70)),
}

# ---- 1. the outline (OpenStreetMap's, anticlockwise from the south-west) and the heights --------
SW, SE, ZA, ZC = (-45.81, -24.6), (6.29, -34.9), (8.19, -25.7), (11.69, -22.8)
CA, CB, CC, CD, NE = (14.99, -8.4), (19.79, -3.6), (21.09, 2.5), (18.29, 7.4), (19.19, 11.8)
L1, L2, L3, L4, NW = (5.19, 14.5), (5.89, 17.9), (-23.81, 23.8), (-24.61, 19.9), (-36.41, 22.2)
FL = 0.45                 # the floor, a step over the lowest ground along the front
FOOT[0] = FL - 0.4
C0, C1 = FL + 3.3, FL + 4.9     # the canopies' underside and top
TOP = FL + 7.4            # the front's cap
EAVE, RIDGE = FL + 4.7, FL + 6.6
SOUTH, EAST1, DIAG, EAST2, LINE = Side(SW, SE), Side(SE, ZA), Side(ZA, ZC), Side(ZC, CA), Side(CA, NE)
NORTH, WEST = Side(NE, NW), Side(NW, SW)
FRONT_BANDS = [(FL + 0.9, 'blue'), (FL + 1.05, 'coral'), (FL + 3.2, 'wall'), (FL + 3.5, 'tan'), (FL + 4.75, 'wall'),
               (FL + 5.05, 'green'), (FL + 5.6, 'coral'), (FL + 6.5, 'tan'), (TOP - 0.28, 'mauve')]
RIDGE_D = 35.8            # how far the roof's ridge lies from the south wall


def roof_z(x, y):
    d = -(Vector((x, y)) - Vector(SW)).dot(SOUTH.n)
    slope = (RIDGE - EAVE) / RIDGE_D
    return EAVE + slope * (d if d < RIDGE_D else 2 * RIDGE_D - d)


def flag(p, z, mat, h=2.1, way=1):
    """A thin pole with a pennant flying from its top."""
    tube(p, 0.05, z, z + h, 'pole', n=5)
    d = SOUTH.t * way
    tip, a, b = (p[0] + d.x * 1.35, p[1] + d.y * 1.35, z + h - 0.3), (p[0], p[1], z + h - 0.62), (p[0], p[1], z + h - 0.02)
    poly([a, tip, b], mat)
    poly([a, b, tip], mat)


def pier(side, s, w, top, out0, out1, mat='tan'):
    """A square tower pier with its dark green cap."""
    box(side, s - w / 2, s + w / 2, out0, out1, C1 - 0.02, top - 0.2, mat, skip='TB')
    box(side, s - w / 2 - 0.07, s + w / 2 + 0.07, out0 - 0.07, out1 + 0.07, top - 0.2, top, 'cap', skip='')


def arch_tower(side, w, pw, out, top, rise, name, name_h, name_w, flutes):
    """A tower over a canopy: two piers, the banded panel between them and the round top."""
    m, inner, depth = side.L / 2, w - 2 * pw, 1.9
    pier(side, m - w / 2 + pw / 2, pw, top, out - depth, out)
    pier(side, m + w / 2 - pw / 2, pw, top, out - depth, out)
    f, h = out - 0.12, inner / 2          # the panel's face, and the round top's half width
    k = (top - C1) / 3.3
    peach0, peach1 = C1 + 1.7 * k, C1 + 3.05 * k
    for z0, z1, mat in ((C1, peach0, 'wall'), (peach0, peach1, 'peach'), (peach1, top, 'wall')):
        face(side, m - h, m + h, z0, z1, mat, f)
        face(side.flip(), side.L - m - h, side.L - m + h, z0, z1, 'metal', depth - out)
    n = 16
    ring_ = [(m - h * math.cos(math.pi * i / n), top + rise * math.sin(math.pi * i / n)) for i in range(n + 1)]
    ring2 = [(m - (h + 0.2) * math.cos(math.pi * i / n), top + (rise + 0.2) * math.sin(math.pi * i / n)) for i in range(n + 1)]
    poly([(*side.at(s, f), z) for s, z in ring_[::-1]], 'wall')
    poly([(*side.at(s, out - depth), z) for s, z in ring_], 'metal')
    for i in range(n):
        (s0, z0), (s1, z1), (t0, y0), (t1, y1) = ring_[i], ring_[i + 1], ring2[i], ring2[i + 1]
        quad((*side.at(s0, out + 0.05), z0), (*side.at(s1, out + 0.05), z1), (*side.at(t1, out + 0.05), y1), (*side.at(t0, out + 0.05), y0), 'cap')
        quad((*side.at(t0, out + 0.05), y0), (*side.at(t1, out + 0.05), y1), (*side.at(t1, out - depth), y1), (*side.at(t0, out - depth), y0), 'cap')
        quad((*side.at(s1, out + 0.05), z1), (*side.at(s0, out + 0.05), z0), (*side.at(s0, f), z0), (*side.at(s1, f), z1), 'cap')
        a, b = 0.35, 0.65                 # the neon tube along the rim
        quad(*[(*side.at(s + (t - s) * q, out + 0.07), z + (y - z) * q) for (s, z), (t, y), q in
               ((ring_[i], ring2[i], a), (ring_[i + 1], ring2[i + 1], a), (ring_[i + 1], ring2[i + 1], b), (ring_[i], ring2[i], b))], 'neon_g')
    c, r = top + rise * 0.54, rise * 0.35
    disc = lambda rr: [(rr * math.cos(2 * math.pi * i / 20), c + rr * math.sin(2 * math.pi * i / 20)) for i in range(20)]
    shape(side, m, f + 0.05, disc(r), 'z_red')
    shape(side, m, f + 0.07, disc(r * 0.93), 'canopy')
    text(side, m, f + 0.1, c, 'Z', r * 1.15, 'z_red')
    if flutes:                            # the three tan flutes: a round-topped one between two that curl outwards
        base = C1 + 1.17
        shape(side, m, f + 0.08, [(-0.42, base), (0.42, base), (0.42, base + 2.15), (0.3, base + 2.4), (0, base + 2.5), (-0.3, base + 2.4), (-0.42, base + 2.15)], 'tan')
        curl = [(-1.18, base), (-0.55, base), (-0.55, base + 1.85), (-0.66, base + 2.35), (-0.98, base + 2.78), (-1.4, base + 3.0), (-1.82, base + 3.05), (-1.48, base + 2.75), (-1.24, base + 2.35), (-1.18, base + 1.85)]
        shape(side, m, f + 0.08, curl, 'tan')
        shape(side, m, f + 0.08, [(-x, z) for x, z in curl][::-1], 'tan')
    text(side, m, f + 0.18, C1 + 0.62, name, name_h, 'z_green', width=name_w, edge=0.05, edge_mat='z_edge', res=2)


def canopy(points, soffit):
    """A tan canopy's band with its green edges and neon, over the line of points."""
    strip(points, C0 + 0.2, C1 - 0.3, 'canopy')
    strip(points, C1 - 0.32, C1, 'cap', -0.5, 0.1)
    strip(points, C1 - 0.42, C1 - 0.32, 'green', -0.1, 0.06)
    strip(points, C0, C0 + 0.2, 'green', -0.1, 0.08)
    strip(points, C1 - 0.4, C1 - 0.36, 'neon_g', 0.06, 0.09)
    strip(points, C0 + 0.09, C0 + 0.13, 'neon_o', 0.08, 0.11)
    pts = [tuple(p) for p in points]
    spread(pts, C1 - 0.02, 'flat')
    for pts3 in [soffit_faces(pts)]:
        for f in pts3:
            poly(f, soffit)


def soffit_faces(pts):
    ov, _, fs, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in pts], [], [list(range(len(pts)))], 1, 1e-4, True)
    out = []
    for f in fs:
        c = [(ov[i].x, ov[i].y) for i in f]
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(c, c[1:] + c[:1]))
        out.append([(x, y, C0 + 0.01) for x, y in (c[::-1] if area > 0 else c)])
    return out


def column(p, side, r=0.42):
    """A fat tan column with its yellow collar and the lamps on it."""
    tube(p, r, ZB, C0 + 0.02, 'tan', n=10, top=False)
    tube(p, r + 0.13, FL + 2.35, FL + 3.05, 'yellow', n=10)
    poly([(p[0] + (r + 0.13) * math.cos(-2 * math.pi * k / 10), p[1] + (r + 0.13) * math.sin(-2 * math.pi * k / 10), FL + 2.35) for k in range(10)], 'yellow')
    s = (Vector(p) - side.a).dot(side.t)
    o = (Vector(p) - side.a).dot(side.n) + r + 0.15
    shape(side, s, o, [(0.2 * math.cos(k * math.pi / 4), FL + 2.7 + 0.2 * math.sin(k * math.pi / 4)) for k in range(8)], 'rail')
    shape(side, s, o + 0.02, [(0.12 * math.cos(k * math.pi / 4), FL + 2.7 + 0.12 * math.sin(k * math.pi / 4)) for k in range(8)], 'light')


def checkers(side, s0, s1, z0, z1, out):
    n = max(3, round((s1 - s0) / 0.72)) | 1
    for k in range(n):
        face(side, s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n, z0, z1, 'green' if k % 2 == 0 else 'check', out)


def awning(side, s0, s1, z, words, out=1.25):
    """An awning with a dark ribbed top and a yellow front with black words on it."""
    p, q, P, Q = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    quad((*P, z), (*Q, z), (*q, z + 0.75), (*p, z + 0.75), 'dark')
    quad((*p, z + 0.7), (*q, z + 0.7), (*Q, z - 0.02), (*P, z - 0.02), 'wall')
    box(side, s0, s1, out - 0.04, out + 0.02, z - 0.45, z + 0.02, 'yellow')
    poly([(*p, z + 0.75), (*p, z - 0.1), (*P, z)], 'dark')
    poly([(*Q, z), (*q, z - 0.1), (*q, z + 0.75)], 'dark')
    n = round((s1 - s0) / 0.6)
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        a, b, c, d = side.at(s - 0.03, out), side.at(s + 0.03, out), side.at(s + 0.03), side.at(s - 0.03)
        quad((*a, z + 0.03), (*b, z + 0.03), (*c, z + 0.78), (*d, z + 0.78), 'line')
    for k, word in enumerate(words):
        text(side, s0 + (s1 - s0) * (k + 0.5) / len(words), out + 0.03, z - 0.215, word, 0.24, 'rail')


# ---- 2. the front walls: E1 by the street, the restaurant's wall and the wall behind the entrance
E1_WIN = (2.0, 4.0, FL + 1.05, FL + 2.7)
banded(EAST1, [(FL + 0.9, 'blue'), (FL + 1.05, 'coral'), (FL + 3.2, 'wall'), (FL + 3.5, 'tan'), (FL + 4.75, 'wall'), (FL + 5.05, 'green'), (FL + 6.05, 'wall'), (FL + 6.2, 'coral'), (FL + 6.85, 'check'), (TOP - 0.28, 'mauve')], [E1_WIN])
checkers(EAST1, 0.9, EAST1.L, FL + 6.2, FL + 6.85, 0.02)
glazing(EAST1, *E1_WIN, 2, 1, frame='dark', glass='glass_dark')
text(EAST1, 3.0, 0.08, FL + 5.55, 'CASINO', 0.55, 'z_red', edge=0.04, edge_mat='words')
box(EAST1, -0.12, 0.9, -0.6, 0.15, ZB, TOP + 0.35, 'tan', skip='TB')
box(EAST1, -0.2, 0.98, -0.68, 0.23, TOP + 0.35, TOP + 0.55, 'cap')

W1, W2, DR, SD = (3.9, 4.9), (10.0, 11.0), (5.9, 9.0), (13.0, 13.95)
E2_HOLES = [(*W1, FL + 1.05, FL + 2.6), (*W2, FL + 1.05, FL + 2.6), (*DR, FL, FL + 2.6), (*SD, FL, FL + 2.15)]
banded(EAST2, FRONT_BANDS, E2_HOLES)
for w in (W1, W2):
    glazing(EAST2, *w, FL + 1.05, FL + 2.6, 1, 1, frame='dark')
glazing(EAST2, DR[0], DR[0] + 0.7, FL, FL + 2.6, 1, [0.35], frame='dark', reveal=False)
glazing(EAST2, DR[1] - 0.7, DR[1], FL, FL + 2.6, 1, [0.35], frame='dark', reveal=False)
glazing(EAST2, DR[0] + 0.7, DR[1] - 0.7, FL + 2.13, FL + 2.6, 2, 1, frame='dark', reveal=False)
glass_doors(EAST2, DR[0] + 0.7, DR[1] - 0.7, FL, 2.13, frame='dark', reveal=False)
opening(EAST2, *DR, FL, FL + 2.6, 0.12, 'wall')
solid_door(EAST2, *SD, FL, 2.15)
awning(EAST2, 3.3, 11.6, FL + 3.05, ['DRINKS', 'RESTAURANT', 'BOWLING'])

VS, VO = (5.9, 11.7), 1.0                 # the entrance's glass porch, standing out from the wall behind
R_WIN = (12.9, 14.7, FL + 1.05, FL + 2.6)
banded(LINE, FRONT_BANDS, [(*VS, ZB, C0), R_WIN])
glazing(LINE, *R_WIN, 2, 1, glass='glass_dark')
face(LINE, 2.0, 4.0, FL + 1.55, FL + 2.7, 'board', 0.05)        # the patio's television
PORCH = LINE.part(*VS, VO)
GL = (0.6, PORCH.L - 0.6)
holed(PORCH, ZB, C0, [(*GL, FL, FL + 2.85)], 'wall')
opening(PORCH, *GL, FL, FL + 2.85, 0.12, 'tan')
for a, b in ((GL[0], GL[0] + 1.35), (GL[1] - 1.35, GL[1])):
    glazing(PORCH, a, b, FL, FL + 2.85, 2, [0.34, 0.76], reveal=False)
glazing(PORCH, GL[0] + 1.35, GL[1] - 1.35, FL + 2.15, FL + 2.85, 2, 1, reveal=False)
glass_doors(PORCH, GL[0] + 1.35, GL[1] - 1.35, FL, 2.15, reveal=False)
for s, flip in ((VS[0], 1), (VS[1], 0)):   # the porch's ends
    a, b = LINE.at(s), LINE.at(s, VO)
    e = Side(a, b) if flip else Side(b, a)
    holed(e, ZB, FL + 0.9, (), 'blue'); holed(e, FL + 0.9, C0, (), 'wall')

# ---- 3. the main entrance: its canopy, columns, checkered wings and tower -----------------------
MAIN = [CA, CB, CC, CD]
canopy(MAIN, 'wall')
B1, B2, B3 = Side(CA, CB), Side(CB, CC), Side(CC, CD)
text(B2, B2.L / 2, 0.02, C0 + 1.0, 'WHERE THE', 0.27, 'words', width=1.75)
text(B2, B2.L / 2, 0.02, C0 + 0.52, 'PALOUSE COMES TO PLAY', 0.27, 'words', width=4.1)
text(B1, B1.L / 2, 0.02, C0 + 0.76, 'FAMILY FUN', 0.3, 'words', width=2.2)
text(B3, B3.L / 2, 0.02, C0 + 0.76, 'FAMILY FUN', 0.3, 'words', width=2.2)
for p, sd in ((B2.at(0.35, -0.75), B2), (B2.at(B2.L - 0.35, -0.75), B2), (B1.at(2.2, -0.65), B1), (B3.at(B3.L - 1.5, -0.65), B3)):
    column(p, sd)
for s in (1.4, 3.1, 4.8):                  # the lights in the canopy's ceiling
    c = B2.at(s, -1.6)
    poly([(c.x + 0.16 * math.cos(-k * math.pi / 3), c.y + 0.16 * math.sin(-k * math.pi / 3), C0 - 0.01) for k in range(6)], 'light')
U1, U2, U3 = B1.part(0, B1.L, -1.3), B2.part(0, B2.L, -1.3), B3.part(0, B3.L, -1.3)
UA, UB, UC, UD = meet(LINE, U1), meet(U1, U2), meet(U2, U3), meet(U3, LINE)
for a, b, end in ((UA, UB, 0), (UC, UD, 1)):
    w = Side(a, b)
    holed(w, C1 - 0.02, FL + 6.05, (), 'wall')
    holed(w, FL + 6.05, FL + 6.2, (), 'coral')
    checkers(w, 0, w.L, FL + 6.2, FL + 6.85, 0)
    holed(w, FL + 6.85, TOP - 0.28, (), 'mauve')
    box(w, 0, w.L, -0.35, 0.07, TOP - 0.3, TOP, 'cap', skip='LR')
    s = 0.35 if end == 0 else w.L - 0.35
    pier(w, s, 0.9, TOP + 0.6, -0.6, 0.35)
    flag(w.at(s, -0.1), TOP + 0.6, 'orange', way=-1 if end == 0 else 1)
spread([tuple(p) for p in (UA, UB, UC, UD)], TOP - 0.5, 'flat')
arch_tower(B2, 7.0, 0.85, -0.65, FL + 8.2, 2.4, 'ZEPPOZ', 0.85, 3.9, True)
for s in (-0.05, B2.L + 0.05):
    flag(B2.at(s, -1.9), FL + 8.2, 'gold', way=1)

# ---- 4. Z's corner -------------------------------------------------------------------------------
ZDOOR = (1.0, 3.55)
banded(DIAG, FRONT_BANDS, [(*ZDOOR, FL, FL + 2.75)])
opening(DIAG, *ZDOOR, FL, FL + 2.75, 0.12, 'tan')
glazing(DIAG, *ZDOOR, FL + 2.13, FL + 2.75, 2, 1, reveal=False)
glazing(DIAG, ZDOOR[0], ZDOOR[0] + 0.7, FL, FL + 2.13, 1, [0.4], reveal=False)
glass_doors(DIAG, ZDOOR[0] + 0.7, ZDOOR[1], FL, 2.13, reveal=False)
text(DIAG, 2.6, -0.06, FL + 2.44, '780', 0.2, 'white_lit')
Z1, Z2 = DIAG.at(-0.6, 2.2), DIAG.at(5.15, 2.2)
ZCAN = [tuple(EAST1.at(4.6)), tuple(EAST1.at(5.6, 1.5)), tuple(Z1), tuple(Z2), tuple(EAST2.at(2.2))]
canopy(ZCAN, 'wall')
ZF = Side(Z1, Z2)
text(ZF, ZF.L / 2, 0.02, C0 + 0.76, 'SPORTS BAR', 0.42, 'words', width=3.7)
for p, sd in ((ZF.at(0.5, -0.65), ZF), (ZF.at(ZF.L - 0.5, -0.65), ZF)):
    column(p, sd, 0.36)
ZT = Side(DIAG.at(-0.1, 1.45), DIAG.at(DIAG.L + 0.1, 1.45))
arch_tower(ZT, 5.0, 0.7, 0.0, FL + 7.9, 1.75, "Z's", 0.85, None, False)
for s, m in ((0.1, 'white'), (ZT.L - 0.1, 'pblue')):
    flag(ZT.at(s, -1.2), FL + 7.9, m, way=-1)
flag(EAST1.at(0.4, -0.2), TOP + 0.55, 'gold', way=1)

# ---- 5. the cap along the front, with the ribbed metal of its back showing over the roof ----------
FRONT = [SE, ZA, ZC, CA, NE]
strip(FRONT, TOP - 0.28, TOP, 'cap', -0.4, 0.06)
sides = [Side(p, q).part(0, Side(p, q).L, -0.4) for p, q in zip(FRONT, FRONT[1:])]
back = [sides[0].a] + [meet(p, q) for p, q in zip(sides, sides[1:])] + [sides[-1].b]
for p, q in zip(back, back[1:]):
    s = Side(q, p)
    holed(s, EAVE, TOP - 0.2, (), 'metal')
    ribs(s, 0, s.L, EAVE, TOP - 0.28, 'rib', step=1.0)
RET = Side(SOUTH.at(SOUTH.L - 9.5, -0.5), SOUTH.at(SOUTH.L - 0.4, -0.5))   # the front turning the corner over the bar
for sd in (RET, RET.flip()):
    holed(sd, EAVE - 0.3, TOP - 0.9, (), 'metal', out=0.0 if sd is RET else 0.25)
    ribs(sd, 0, sd.L, EAVE, TOP - 0.95, 'rib', step=0.8, out=0.03 if sd is RET else 0.28)
box(RET, 0, RET.L, -0.3, 0.06, TOP - 0.92, TOP - 0.7, 'cap')
face(RET.flip().part(RET.L, RET.L + 0.01), 0, 0.01, EAVE, TOP - 0.9, 'metal')
quad((*RET.at(0, -0.25), EAVE - 0.3), (*RET.at(0), EAVE - 0.3), (*RET.at(0), TOP - 0.9), (*RET.at(0, -0.25), TOP - 0.9), 'metal')
box(NORTH, -0.12, 0.9, -0.6, 0.12, ZB, TOP + 0.2, 'tan', skip='TB')
box(NORTH, -0.2, 0.98, -0.68, 0.2, TOP + 0.2, TOP + 0.4, 'cap')

# ---- 6. the south side onto Bishop -----------------------------------------------------------------
BAR = 37.0                                 # where the ribbed metal gives way to the bar's stucco wall
WINS = [(39.3, 43.5), (45.2, 49.4)]
holed(SOUTH, ZB, EAVE, (), 'metal', 0, BAR)
ribs(SOUTH, 0, 21.4, ZB + 2, EAVE, 'rib')
ribs(SOUTH, 29.2, BAR, ZB + 2, EAVE, 'rib')
SB = SOUTH.part(BAR, SOUTH.L)
SH = [(a - BAR, b - BAR, FL + 1.25, FL + 3.0) for a, b in WINS]
banded(SB, [(FL + 1.1, 'blue'), (FL + 1.25, 'coral'), (EAVE, 'wall')], SH)
for h in SH:
    glazing(SB, *h, 5, 1, frame='dark', glass=['glass', 'glass_dark'])
awning(SB, 1.4, 13.9, FL + 3.35, ['SPORTS BAR', 'CASINO', 'BOWLING', 'ARCADE'], out=1.1)
box(SOUTH, -0.2, SOUTH.L + 0.1, -0.1, 0.35, EAVE - 0.22, EAVE + 0.05, 'cap')
# the annexe with its painted gable
A0, A1, AO, AT = 21.5, 29.0, 4.2, FL + 3.4
AF = SOUTH.part(A0, A1, AO)
holed(AF, ZB, AT - 0.55, (), 'wall')
holed(AF, AT - 0.55, AT - 0.18, (), 'yellow')
box(SOUTH, A0 - 0.08, A1 + 0.08, 0, AO + 0.08, AT - 0.18, AT, 'cap', skip='BT')
AW, AE = Side(SOUTH.at(A0), SOUTH.at(A0, AO)), Side(SOUTH.at(A1, AO), SOUTH.at(A1))
for e in (AW, AE):
    holed(e, ZB, AT - 0.55, (), 'wall')
    holed(e, AT - 0.55, AT - 0.18, (), 'yellow')
spread([tuple(p) for p in (SOUTH.at(A0, 0), SOUTH.at(A0, AO), SOUTH.at(A1, AO), SOUTH.at(A1, 0))], AT - 0.1, 'flat')
ag = max(ground(*AF.at(1)), FL)
face(AF, 0.7, 1.75, ag, ag + 2.1, 'line', 0.03); face(AF, 0.76, 1.69, ag, ag + 2.04, 'dock', 0.05)
face(AF, 1.95, 3.0, ag, ag + 2.1, 'line', 0.03); face(AF, 2.01, 2.94, ag, ag + 2.04, 'dock', 0.05)
g0, g1, gm, gt = 3.7, AF.L + 0.15, (3.7 + AF.L + 0.15) / 2, AT + 2.1
for o, mat, e in ((0.3, 'house', 0.0),):
    shape(AF, 0, o, [(g0, ZB), (g1, ZB), (g1, AT - 0.1), (gm, gt), (g0, AT - 0.1)], mat)
    shape(AF.flip(), AF.L, 0.0, [(-g1, AT - 0.2), (-g0, AT - 0.2), (-gm, gt)], 'metal')
    box(AF, g0, g1, 0, 0.3, ZB, AT - 0.1, mat, skip='FTBK')
for a, b in (((g0 - 0.15, AT - 0.25), (gm, gt)), ((gm, gt), (g1 + 0.15, AT - 0.25))):   # the green edges of the gable
    up = 0.26
    P = lambda s, z, o: (*AF.at(s, o), z)
    quad(P(a[0], a[1], 0.4), P(b[0], b[1], 0.4), P(b[0], b[1] + up, 0.4), P(a[0], a[1] + up, 0.4), 'green')
    quad(P(a[0], a[1] + up, 0.4), P(b[0], b[1] + up, 0.4), P(b[0], b[1] + up, -0.05), P(a[0], a[1] + up, -0.05), 'cap')
    quad(P(b[0], b[1], 0.4), P(a[0], a[1], 0.4), P(a[0], a[1], 0.0), P(b[0], b[1], 0.0), 'green')
face(AF, g0, g1, FL + 0.95, FL + 1.08, 'coral', 0.32)
text(AF, gm, 0.34, AT + 0.95, 'Z', 0.75, 'red')
text(AF, gm, 0.34, FL + 2.75, 'BOWLING', 0.62, 'red', width=3.2, turn=0.1)
text(AF, gm, 0.34, FL + 1.85, 'CASINO', 0.62, 'red', width=2.8, turn=0.1)

# ---- 7. the west and north sides, and the lower part along the north -------------------------------
def gable_wall(side):
    """An end wall whose top follows the roof up to its ridge and down again."""
    d0 = SOUTH.n.dot(Vector(SW) - side.a)
    d1 = SOUTH.n.dot(Vector(SW) - side.b)
    marks = [0.0, side.L * (RIDGE_D - d0) / (d1 - d0), side.L]
    for a, b in zip(marks, marks[1:]):
        n = max(1, round((b - a) / 9))
        for k in range(n):
            s0, s1 = a + (b - a) * k / n, a + (b - a) * (k + 1) / n
            p, q = side.at(s0), side.at(s1)
            quad((*p, ZB), (*q, ZB), (*q, FOOT[0]), (*p, FOOT[0]), 'metal')
            quad((*p, FOOT[0]), (*q, FOOT[0]), (*q, roof_z(*q)), (*p, roof_z(*p)), 'metal')
        for s0, s1 in ((a, b),):
            p, q, P, Q = side.at(s0, -0.1), side.at(s1, -0.1), side.at(s0, 0.2), side.at(s1, 0.2)
            zp, zq = roof_z(*p), roof_z(*q)
            quad((*P, zp - 0.25), (*Q, zq - 0.25), (*Q, zq + 0.06), (*P, zp + 0.06), 'cap')
            quad((*P, zp + 0.06), (*Q, zq + 0.06), (*q, zq + 0.06), (*p, zp + 0.06), 'cap')
    n = round(side.L / 1.2)
    for k in range(n):
        s = side.L * (k + 0.5) / n
        face(side, s - 0.035, s + 0.035, ZB + 2, roof_z(*side.at(s)) - 0.24, 'rib', 0.03)


gable_wall(WEST)
NZ = roof_z(*NW)
NA, NB = 14.26, (Vector(L4) - Vector(NE)).dot(NORTH.t)
LT = FL + 3.7                              # the lower part's roof, by its shadow in the aerial view
N_DOORS = [(5.0, 6.0, FL, FL + 2.15), (48.5, 49.5, FL, FL + 2.15)]
holed(NORTH, ZB, NZ, N_DOORS, 'metal')
for a, b in ((0.9, 5.0), (6.0, NA), (NB, 48.5), (49.5, NORTH.L)):
    ribs(NORTH, a, b, ZB + 2, NZ, 'rib')
ribs(NORTH, NA, NB, LT, NZ, 'rib')
for d in N_DOORS:
    solid_door(NORTH, d[0], d[1], FL, 2.15, wall_mat='metal')
box(NORTH, 0.9, NORTH.L + 0.2, -0.1, 0.3, NZ - 0.22, NZ + 0.05, 'cap')
LE, LN, LW = Side(L1, L2), Side(L2, L3), Side(L3, L4)
holed(LE, ZB, LT, [(0.5, 3.0, FL, FL + 2.9)], 'metal')
roll_door(LE, 0.5, 3.0, FL, FL + 2.9, wall_mat='metal')
holed(LN, ZB, LT - 0.3, [(24.0, 25.0, FL, FL + 2.15)], 'metal')
solid_door(LN, 24.0, 25.0, FL, 2.15, wall_mat='metal')
ribs(LN, 0, 24, ZB + 2, LT - 0.3, 'rib'); ribs(LN, 25, LN.L, ZB + 2, LT - 0.3, 'rib')
holed(LW, ZB, LT, (), 'metal')
low = lambda x, y: LT - 0.3 * min(max((Vector((x, y)) - Vector(L1)).dot(NORTH.n) / 3.5, 0), 1.1)
spread([L1, L2, L3, L4], low, 'roof')
box(LN, -0.1, LN.L + 0.1, -0.1, 0.2, LT - 0.52, LT - 0.26, 'cap')

# ---- 8. the green roof, its white strips and its units ----------------------------------------------
BODY = [SW, SE, ZA, ZC, CA, NE, NW]
line_p = Vector(SW) - SOUTH.n * RIDGE_D
spread(clip(BODY, line_p, SOUTH.n), roof_z, 'roof')
spread(clip(BODY, line_p, -SOUTH.n), roof_z, 'roof')
for k in range(1, 19):                      # the metal roof's seams, from eave to ridge to eave
    s = SOUTH.L * k / 19
    for d0, d1 in ((0.2, RIDGE_D), (RIDGE_D, 47.4)):
        a, b, c, d = SOUTH.at(s - 0.05, -d0), SOUTH.at(s + 0.05, -d0), SOUTH.at(s + 0.05, -d1), SOUTH.at(s - 0.05, -d1)
        quad(*[(*p, roof_z(*p) + 0.03) for p in (a, b, c, d)], 'seam')


def roof_strip(pts, w, h=0.12, mat='white'):
    for a, b in zip(pts, pts[1:]):
        s = Side(a, b)
        e = [s.at(-w / 2, w / 2), s.at(s.L + w / 2, w / 2), s.at(s.L + w / 2, -w / 2), s.at(-w / 2, -w / 2)]
        z = [roof_z(*p) + h for p in e]
        quad(*[(*p, zz) for p, zz in zip(e, z)], mat)
        for i in range(4):
            j = (i + 1) % 4
            quad((*e[i], z[i] - h - 0.05), (*e[j], z[j] - h - 0.05), (*e[j], z[j]), (*e[i], z[i]), mat)


roof_strip([(-41.6, 0.3), (12.2, -10.6)], 0.7)
roof_strip([(-43.4, -8.0), (-15.0, -13.6), (-16.4, -20.0), (5.6, -24.2)], 0.5)
roof_strip([(-39.4, 10.6), (14.6, 0.1)], 0.25, 0.08, 'seam')
for x, y, w, d, h in ((-0.9, 0.3, 1.0, 5.0, 0.7), (-1.2, -4.8, 1.1, 1.1, 1.1), (-5.3, -5.4, 1.2, 1.2, 0.8), (2.3, -4.2, 1.0, 1.0, 0.7), (6.0, -6.2, 0.8, 0.8, 0.9), (13.0, 7.6, 2.0, 2.4, 1.1)):
    s = (Vector((x, y)) - Vector(SW)).dot(SOUTH.t)
    o = (Vector((x, y)) - Vector(SW)).dot(SOUTH.n)
    unit(SOUTH, s, o, w, d, roof_z(x, y), h)

# ---- 9. the patio, the planters and the benches along the front ----------------------------------------
PG = FL - 0.06
PATIO = [tuple(EAST2.at(2.9, 0.2)), tuple(EAST2.at(2.9, 5.2)), tuple(EAST2.at(12.4, 5.2)), tuple(EAST2.at(12.4, 0.2))]
fence(PATIO[:2], PG, 1.0, 'rail'); fence([PATIO[1], tuple(EAST2.at(6.3, 5.2))], PG, 1.0, 'rail')
fence([tuple(EAST2.at(7.9, 5.2)), PATIO[2]], PG, 1.0, 'rail'); fence(PATIO[2:], PG, 1.0, 'rail')


def umbrella(p, mat, shut=False):
    tube(p, 0.04, PG, PG + 2.6, 'line', n=5)
    if shut:
        tube(p, 0.2, PG + 1.1, PG + 2.55, mat, n=6, r1=0.06)
        return
    n, r = 8, 1.35
    e = [(p.x + r * math.cos(2 * math.pi * k / n), p.y + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        a, b = e[k], e[(k + 1) % n]
        poly([(*a, PG + 2.15), (*b, PG + 2.15), (p.x, p.y, PG + 2.7)], mat)
        poly([(*b, PG + 2.15), (*a, PG + 2.15), (p.x, p.y, PG + 2.62)], mat)
        quad((*a, PG + 1.98), (*b, PG + 1.98), (*b, PG + 2.15), (*a, PG + 2.15), mat)
    tube(p, 0.5, PG + 0.7, PG + 0.76, 'line', n=8)
    for k in range(4):
        q = Vector((p.x + 0.85 * math.cos(k * math.pi / 2 + 0.4), p.y + 0.85 * math.sin(k * math.pi / 2 + 0.4)))
        sd = Side(q, q + EAST2.t)
        box(sd, -0.2, 0.2, -0.2, 0.2, PG + 0.4, PG + 0.46, 'line', skip='')
        box(sd, -0.2, 0.2, -0.2, -0.16, PG, PG + 0.85, 'line', skip='TB')


for s, o, m, shut in ((4.6, 3.6, 'yellow', False), (9.6, 3.6, 'umb_b', False), (11.3, 1.9, 'umb_r', True), (4.2, 1.9, 'umb_t', True)):
    umbrella(EAST2.at(s, o), m, shut)
for s, o, w in ((3.9, 5.75, 1.9), (9.4, 5.75, 1.9), (11.6, 5.75, 1.6)):         # the brown planter boxes
    box(EAST2, s - w / 2, s + w / 2, o - 0.35, o + 0.35, PG - 0.4, PG + 0.75, 'planter', skip='B')
    for k in range(3):
        c = EAST2.at(s + (k - 1) * w * 0.3, o)
        bush(c, 0.3, PG + 0.7, 0.9 if k == 1 else 0.45, 'leaf2' if k == 1 else 'leaf', seed=s + k)
for s, o in ((13.4, 4.6), (1.4, 4.4)):
    bush(EAST2.at(s, o), 0.65, PG - 0.2, 2.1, 'leaf', seed=s)
bin_ = B2.at(0.9, -2.0)
tube(bin_, 0.28, PG - 0.3, PG + 0.95, 'rail', n=8)

# ---- 10. the pole signs ----------------------------------------------------------------------------------
P1 = Vector((18.6, -42.9))                  # the dark board with its screen, by the lot's corner
g = ground(*P1)
ROAD = Side(P1 - SOUTH.n * 2.3, P1 + SOUTH.n * 2.3)       # across the street's line, so both ways of traffic read it
tube(P1, 0.2, g - 1, g + 4.4, 'pole', n=8, top=False)
box(ROAD, 0, ROAD.L, -0.25, 0.25, g + 4.3, g + 6.9, 'board')
for sd in (ROAD, ROAD.flip()):
    face(sd, 0.25, ROAD.L - 0.25, g + 4.5, g + 5.55, 'screen', 0.28)
    text(sd, ROAD.L / 2, 0.28, g + 6.2, 'ZEPPOZ', 0.62, 'white_lit', width=3.4)
P2 = Vector((-47.7, -27.6))                 # the red one with its little gable, by the west drive
g = ground(*P2)
ROAD = Side(P2 - SOUTH.n * 1.6, P2 + SOUTH.n * 1.6)
tube(P2, 0.2, g - 1, g + 4.0, 'pole', n=8, top=False)
box(ROAD, 0.05, ROAD.L - 0.05, -0.2, 0.2, g + 3.7, g + 4.6, 'board')
for sd in (ROAD, ROAD.flip()):
    m = ROAD.L / 2
    shape(sd, m, 0.2, [(-1.7, g + 4.6), (1.7, g + 4.6), (1.7, g + 5.35), (0, g + 5.95), (-1.7, g + 5.35)], 'sign_red')
    for q in (-1, 1):
        a, b = (q * 1.75, g + 5.35), (0, g + 5.97)
        pts = [(*sd.at(m + x, 0.24), z) for x, z in (a, b, (b[0], b[1] + 0.16), (a[0], a[1] + 0.16))]
        poly(pts if q < 0 else pts[::-1], 'cap')
        top = [(*sd.at(m + a[0], 0.24), a[1] + 0.16), (*sd.at(m, 0.24), b[1] + 0.16), (*sd.at(m, -0.01), b[1] + 0.16), (*sd.at(m + a[0], -0.01), a[1] + 0.16)]
        poly(top if q < 0 else top[::-1], 'cap')
    shape(sd, m, 0.23, [(0.3 * math.cos(k * math.pi / 6), g + 5.48 + 0.3 * math.sin(k * math.pi / 6)) for k in range(12)], 'white_lit')
    text(sd, m, 0.25, g + 5.48, 'Z', 0.36, 'z_red')
    text(sd, m - 0.75, 0.24, g + 5.05, 'ZEPPOZ', 0.24, 'gold_lit', res=1, width=1.2)
    text(sd, m - 0.75, 0.24, g + 4.76, 'RECREATION CENTER', 0.14, 'white_lit', res=1, width=1.6)
    text(sd, m + 0.85, 0.24, g + 4.9, 'CASINO', 0.28, 'gold_lit', res=1, width=1.4)

finish('zeppoz', MATS, __file__, high=8.0, floor=FL)
