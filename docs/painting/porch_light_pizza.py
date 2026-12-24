# Builds Porchlight Pizza at Northeast Kamiaken and Olsen for Pullman Live (decision 0235): the Hutchison
# Studio of 1926, on the National Register of Historic Places, matched to photos of its front (The Clio's
# and Waymarking's, looked at and never copied) and the aerial view.
#
# From the photos: the blonde brick front with its taller middle, the scrolled arch over a deep doorway,
# the two shop windows under red clay tiles and a copper valance, the dark band and fluted panes over them,
# the clusters of vent pipes, the pizza-paddle sign, the two raised terraces with their arched black
# railings, high tables, planters and strings of lights; the red brick side with its toothed corner; the
# pale river wall on its concrete footing, with narrow windows.
# From the aerial view: the outline (a triangle), the white roof and what stands on it.
# Estimates: heights (scaled from the front's width), and where the openings are in the alley and river walls.
#
# usage: python -I porch_light_pizza.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Porchlight Pizza" --grid 2 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/porch_light_pizza.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'brick': ('brick', rgb(196, 178, 140)),        # the front's blonde brick
    'red': ('brick', rgb(164, 98, 78)),            # the alley side
    'render': ('stone', rgb(182, 172, 154)),       # the river side
    'footing': ('trim', rgb(178, 174, 166)),
    'arch': ('trim', rgb(172, 146, 122)),
    'cap': ('trim', rgb(92, 84, 78)),
    'tile': ('trim', rgb(196, 78, 52)),
    'tile_dark': ('trim', rgb(166, 60, 42)),
    'tile_pale': ('trim', rgb(214, 104, 72)),
    'copper': ('trim', rgb(150, 96, 80)),
    'copper_pale': ('trim', rgb(196, 150, 130)),
    'dark': ('trim', rgb(66, 66, 68)),
    'frame': ('trim', rgb(56, 56, 58)),
    'mullion': ('trim', rgb(166, 156, 142)),
    'flute': ('iron', rgb(170, 170, 162)),
    'iron': ('iron', rgb(44, 44, 48)),
    'rust': ('iron', rgb(136, 74, 48)),
    'concrete': ('trim', rgb(178, 174, 164)),
    'white_roof': ('flat_roof', rgb(240, 240, 238)),
    'back': ('trim', rgb(196, 190, 180)),
    'kit': ('iron', rgb(176, 182, 184)),
    'line': ('iron', rgb(70, 66, 64)),
    'door': ('trim', rgb(110, 100, 92)),
    'wood': ('wood', rgb(208, 146, 78)),
    'table': ('wood', rgb(120, 86, 62)),
    'steel': ('iron', rgb(196, 200, 204)),
    'leaf': ('trim', rgb(112, 146, 74)),
    'word': ('lamp', rgb(250, 248, 240)),
    'lantern': ('lamp', rgb(250, 196, 84)),
    'bulb': ('lamp', rgb(255, 216, 142)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
}
FL = 2.4                                 # the floor, a step above the sidewalk (Z = 0 is down by the river)
FOOT[0] = 0.0
TILE['brick'] = (1.5, 1.6)                # smaller bricks than on the big shops: this front is seen close up
WING, MID = FL + 6.1, FL + 6.5           # the tops of the wings and the taller middle
A, B, D1, D2 = (-2.0, 8.06), (-9.9, -4.74), (11.4, -6.46), (12.4, -5.5)
F, S, T, R = Side(A, B), Side(B, D1), Side(D1, D2), Side(D2, A)
M0, M1, OUT = 5.44, 9.6, 0.6             # the middle: where it starts and ends, and how far it stands out


def cutout(side, s, pts, o0, o1, mat, edge=None, back=False):
    """A flat shape with a thickness, from o0 to o1 metres out."""
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    shape(side, s, o1, pts, mat)
    if back:
        shape(side.flip(), side.L - s, -o0, [(-x, z) for x, z in pts][::-1], mat)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:] + pts[:1]):
        quad((*side.at(s + x0, o0), z0), (*side.at(s + x1, o0), z1), (*side.at(s + x1, o1), z1), (*side.at(s + x0, o1), z0), edge or mat)


def rod(p, q, w, mat):
    """A thin straight bar between two points in space: two crossed ribbons, each with a back a hair behind it so both sides are kept."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    u = d.cross(UP if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized() * w / 2
    for o in (u, d.cross(u)):
        n = d.cross(o).normalized() * 0.004
        quad(p - o + n, q - o + n, q + o + n, p + o + n, mat)
        quad(p + o - n, q + o - n, q - o - n, p - o - n, mat)


def bulb(p, r=0.07):
    x, y, z = p
    ring = [(x + r, y, z), (x, y + r, z), (x - r, y, z), (x, y - r, z)]
    for i in range(4):
        a, b = ring[i], ring[(i + 1) % 4]
        poly([a, b, (x, y, z + r)], 'bulb')
        poly([b, a, (x, y, z - r)], 'bulb')


# ---- 1. the walls ---------------------------------------------------------------------------------------------------------
WIN = [(0.55, 4.95), (10.05, 14.45)]     # the two shop windows
Z0, Z1, Z2, Z3 = FL + 0.35, FL + 2.4, FL + 2.95, FL + 3.7      # sill, dark band, fluted panes, top
for s0, s1, w in ((0.0, M0, WIN[0]), (M1, F.L, WIN[1])):
    holed(F, ZB, WING, [(*w, Z0, Z3)], 'brick', s0, s1, step=3)
    opening(F, *w, Z0, Z3, 0.16, 'dark', 'concrete')
    glazing(F, *w, Z0, Z1, 3, 1, frame='frame', glass='glass', depth=0.16, bar=0.12, reveal=False)
    face(F, *w, Z1, Z2, 'dark', -0.1)
    ribs(F, *w, Z1, Z2, 'frame', step=0.16, w=0.03, out=-0.09)
    glazing(F, *w, Z2, Z3, 3, 1, frame='mullion', glass='glass', depth=0.16, bar=0.1, reveal=False)
    ribs(F, *w, Z2, Z3, 'flute', step=0.2, w=0.025, out=-0.14)
C = F.part(M0, M1, OUT)                  # the middle, and its deep doorway
DOOR = (C.L / 2 - 1.3, C.L / 2 + 1.3, FL, FL + 3.72)
holed(C, ZB, MID, [DOOR], 'brick', step=3)
opening(C, *DOOR, 1.35, 'brick', 'concrete')
glazing(C, *DOOR, 3, [0.62, 0.68], frame='frame', glass='glass', depth=1.35, bar=0.12, reveal=False)
face(C, DOOR[0] + 0.06, DOOR[0] + 0.8, FL, FL + 0.95, 'frame', -1.3)          # the door's lower panel
face(C, DOOR[0] + 0.74, DOOR[0] + 0.79, FL + 1.0, FL + 1.5, 'steel', -1.26)
for q in (Side(F.at(M0), F.at(M0, OUT)), Side(F.at(M1, OUT), F.at(M1))):
    holed(q, ZB, MID, [], 'brick')
holed(S, ZB, WING, [(5.0, 6.0, 1.95, 4.05), (11.0, 11.35, FL + 2.0, FL + 3.6), (15.5, 15.85, FL + 2.0, FL + 3.6)], 'red', step=4)
solid_door(S, 5.0, 6.0, 1.95, 2.1, wall_mat='red')
for s in (11.0, 15.5):
    glazing(S, s, s + 0.35, FL + 2.0, FL + 3.6, 1, 2, wall_mat='red', bar=0.05)
box(S, 2.6, 3.3, 0, 0.24, ZB, WING + 0.75, 'red', skip='B')                    # the flue
for k in range(24):                      # the front's brick, toothed into the side's
    z = FL - 0.1 + k * 0.255
    if z < WING - 0.3:
        face(S, 0, 0.36 if k % 2 else 0.18, z, z + 0.255, 'brick', 0.012)
RWIN = [(1.6, 2.0), (3.0, 3.7), (7.6, 8.0), (11.8, 12.2), (16.0, 16.4)]
for w in (T, R):
    hs = [(*r, FL + 1.0, FL + 3.1) for r in RWIN] if w is R else []
    holed(w, ZB, FL - 0.15, [], 'footing', step=4, out=0.1)
    holed(w, FL - 0.15, WING, hs, 'render', step=4)
    a, b = w.at(0, 0.1), w.at(w.L, 0.1)
    quad((*a, FL - 0.15), (*b, FL - 0.15), (*w.at(w.L), FL - 0.15), (*w.at(0), FL - 0.15), 'footing')
    for h in hs:
        glazing(w, *h, 1, 2, wall_mat='footing', bar=0.05)
quad((*T.at(T.L, 0.1), ZB), (*R.at(0, 0.1), ZB), (*R.at(0, 0.1), FL - 0.15), (*T.at(T.L, 0.1), FL - 0.15), 'footing')
quad((*S.at(S.L), ZB), (*T.at(0, 0.1), ZB), (*T.at(0, 0.1), FL - 0.15), (*S.at(S.L), FL - 0.15), 'footing')
quad((*R.at(R.L, 0.1), ZB), (*R.at(R.L), ZB), (*R.at(R.L), FL - 0.15), (*R.at(R.L, 0.1), FL - 0.15), 'footing')

# ---- 2. the roof ----------------------------------------------------------------------------------------------------------
ROOF = FL + 5.35
parapet([A, B, D1, D2], WING, ROOF, 'cap', 'back', w=0.3, over=0.05, lip=0.12, roof_mat='white_roof')
K = F.part(M0, M1, 0)                    # the taller middle, back over the roof
box(K, 0, K.L, -0.35, OUT, WING - 0.05, MID, 'brick', skip='BF')
box(K, -0.05, K.L + 0.05, -0.4, OUT + 0.05, MID - 0.02, MID + 0.1, 'cap', skip='B')
for s, o, r in ((14.4, -3.0, 0.62), (15.9, -2.9, 0.62), (17.2, -2.8, 0.55)):  # the round fans
    tube(S.at(s, o), r, ROOF, ROOF + 0.75, 'kit', n=10)
    tube(S.at(s, o), r * 0.7, ROOF + 0.75, ROOF + 0.8, 'line', n=10)
unit(S, 14.6, -5.4, 0.9, 0.9, ROOF, 0.6)
unit(S, 16.0, -5.6, 0.7, 0.7, ROOF, 0.5)
unit(F, 6.6, -1.6, 1.3, 1.0, ROOF, 0.35)

# ---- 3. the clay tiles ----------------------------------------------------------------------------------------------------
HI, LO, REACH = FL + 4.85, FL + 3.92, 0.95
for s0, s1 in ((0.08, M0), (M1, F.L - 0.08)):
    n, rows = 20, 4
    w = (s1 - s0) / n
    P = lambda s, k, up: (*F.at(s, 0.02 + REACH * k / rows), HI + (LO - HI) * k / rows + up)
    for k in range(rows):                # each course laps over the one below, every tile rounded
        for i in range(n):
            a, m, b = s0 + i * w, s0 + (i + 0.5) * w, s0 + (i + 1) * w
            mat = ('tile', 'tile_dark', 'tile', 'tile_pale', 'tile')[(i * 3 + k * 7) % 5]
            quad(P(a, k + 1, 0.05), P(m, k + 1, 0.15), P(m, k, 0.10), P(a, k, 0.0), mat)
            quad(P(m, k + 1, 0.15), P(b, k + 1, 0.05), P(b, k, 0.0), P(m, k, 0.10), mat)
            poly([P(a, k + 1, 0.0), P(b, k + 1, 0.0), P(b, k + 1, 0.05), P(m, k + 1, 0.15), P(a, k + 1, 0.05)], 'tile_dark')
    quad(P(s1, 0, -0.02), P(s1, rows, -0.02), P(s0, rows, -0.02), P(s0, 0, -0.02), 'dark')
    face(F, s0, s1, HI - 0.02, HI + 0.14, 'cap', 0.06)
    for s, flip in ((s0, False), (s1, True)):                                  # its closed ends
        tri = [(*F.at(s, 0), HI + 0.05), (*F.at(s, 0), LO), (*F.at(s, REACH), LO)]
        poly(tri if flip else tri[::-1], 'dark')
    e = F.part(s0, s1, REACH - 0.04)
    box(e, 0, e.L, -0.05, 0.03, LO - 0.1, LO, 'iron')
    for i in range(n):                   # the copper valance
        mat = 'copper' if i % 2 else 'copper_pale'
        face(e, i * w, (i + 1) * w, LO - 0.36, LO - 0.1, mat, 0.01)
        face(e.flip(), e.L - (i + 1) * w, e.L - i * w, LO - 0.36, LO - 0.1, mat, 0.01)

# ---- 4. the arch, the pipes, the lights and the words ---------------------------------------------------------------------------
arch = [(1.85, 3.1), (1.85, 3.6), (1.5, 3.66), (1.28, 3.92), (0.98, 4.12), (0.6, 4.18)]
inner = [(1.3, 3.1), (1.22, 3.32), (1.02, 3.54), (0.7, 3.66)]
ring = arch + [(-x, z) for x, z in arch[::-1]] + inner[:0] + [(-x, z) for x, z in inner] + inner[::-1]
cutout(C, C.L / 2, [(x, FL + z) for x, z in ring], 0, 0.16, 'arch')
for side, spots in ((F, (0.45, 0.72, 0.99, 14.05, 14.32, 14.59)), (C, (0.35, 0.62, C.L - 0.62, C.L - 0.35))):
    for s in spots:                      # the vent pipes
        z = FL + (5.62 if side is F else 5.95)
        q = [(0.085 * math.cos(t * math.pi / 4), z + 0.085 * math.sin(t * math.pi / 4)) for t in range(8)]
        cutout(side, s, q, 0, 0.09, 'line')
for s0, s1 in WIN:
    m = (s0 + s1) / 2
    box(F, m - 0.45, m + 0.45, -0.05, 0.14, Z2 - 0.24, Z2 - 0.1, 'steel')
    text(F, m, -0.1, Z0 + 1.52, 'PORCH LIGHT', 0.17, 'word', width=1.15)
    cutout(F, m, [(-0.09, Z0 + 1.08), (0.09, Z0 + 1.08), (0.14, Z0 + 1.28), (0, Z0 + 1.4), (-0.14, Z0 + 1.28)], -0.12, -0.1, 'lantern')
    text(F, m, -0.1, Z0 + 0.84, 'PIZZA', 0.26, 'word', width=0.95)
PS = Side(C.at(C.L / 2, 0.22), C.at(C.L / 2, 1.22))                            # the pizza paddle, side on to the street
ZP = FL + 5.42
paddle = [(0.09, ZP - 1.25), (0.09, ZP - 0.55), (0.4, ZP - 0.38), (0.45, ZP - 0.1), (0.45, ZP + 0.3)] + \
         [(0.45 * math.cos(t * math.pi / 8), ZP + 0.3 + 0.4 * math.sin(t * math.pi / 8)) for t in range(1, 8)]
paddle += [(-0.45, ZP + 0.3), (-0.45, ZP - 0.1), (-0.4, ZP - 0.38), (-0.09, ZP - 0.55), (-0.09, ZP - 1.25)]
cutout(PS, 0.5, paddle, -0.05, 0.05, 'wood', back=True)
for q in (PS, PS.flip()):
    text(q, 0.5, 0.07, ZP + 0.36, 'PORCH LIGHT', 0.12, 'word', width=0.7)
    cutout(q, 0.5, [(-0.06, ZP - 0.02), (0.06, ZP - 0.02), (0.1, ZP + 0.14), (0, ZP + 0.24), (-0.1, ZP + 0.14)], 0.05, 0.07, 'lantern')
    text(q, 0.5, 0.07, ZP - 0.2, 'PIZZA', 0.2, 'word', width=0.62)
for z in (ZP - 0.95, ZP - 0.2, ZP + 0.35):
    rod((*C.at(C.L / 2, 0), z), (*C.at(C.L / 2, 0.45 if z < ZP - 0.5 else 0.28), z), 0.06, 'iron')

# ---- 5. the terraces ------------------------------------------------------------------------------------------------------
TZ, DEEP = FL + 0.12, 2.1
for s0, s1, near in ((-0.3, 5.1, 5.1), (9.95, 15.2, 9.95)):
    box(F, s0, s1, 0, DEEP, FL - 2.2, TZ, 'concrete', skip='BK')
    line = [(s0, 0.1), (s0, DEEP - 0.08), (s1, DEEP - 0.08), (s1, 0.1)]
    line = line[:3] + [(s1, 1.3)] if near == s1 else [(s0, 1.3)] + line[1:]    # open by the door
    pts = [F.at(*p) for p in line]
    for p, q in zip(pts, pts[1:]):       # the black railings, with an arch between each pair of bars
        L = (q - p).length
        n = max(1, round(L / 0.62))
        at = lambda k: p.lerp(q, k / n)
        for z, w in ((0.14, 0.03), (0.74, 0.03), (1.02, 0.06)):
            rod((*p, TZ + z), (*q, TZ + z), w, 'iron')
        for k in range(n + 1):
            rod((*at(k), TZ), (*at(k), TZ + (1.02 if k % 3 == 0 else 0.74)), 0.045 if k % 3 == 0 else 0.03, 'iron')
        for k in range(n):
            c = [(*at(k + f), TZ + z) for f, z in ((0, 0.5), (0.2, 0.68), (0.5, 0.74), (0.8, 0.68), (1, 0.5))]
            for a, b in zip(c, c[1:]):
                rod(a, b, 0.022, 'iron')
    a, b = s0 + 0.9, s1 - 0.9            # a high table along it, and stools
    box(F, a, b, 1.25, 1.65, TZ + 0.98, TZ + 1.05, 'table')
    for s in (a + 0.2, (a + b) / 2, b - 0.2):
        rod((*F.at(s, 1.45), TZ), (*F.at(s, 1.45), TZ + 0.98), 0.08, 'iron')
    for k in range(4):
        c = F.at(a + 0.45 + k * (b - a - 0.9) / 3, 0.85)
        tube(c, 0.17, TZ + 0.66, TZ + 0.72, 'steel', n=6)
        tube(c, 0.04, TZ, TZ + 0.66, 'steel', n=4, top=False)
        tube(c, 0.16, TZ, TZ + 0.03, 'steel', n=6)
    posts = [F.at(s, DEEP - 0.12) for s in (s0 + 0.12, (s0 + s1) / 2, s1 - 0.12)]
    for p in posts:                      # rusty posts, with bulbs strung between them and the wall
        rod((*p, TZ), (*p, FL + 3.0), 0.07, 'rust')
    top = FL + 2.92
    spans = list(zip(posts, posts[1:])) + [(posts[0], F.at(s0 + 0.5, 0.05)), (posts[2], F.at(s1 - 0.5, 0.05))]
    for p, q in spans:
        dip = [(*p.lerp(q, f), top - 0.9 * f * (1 - f)) for f in (0, 0.25, 0.5, 0.75, 1)]
        for a_, b_ in zip(dip, dip[1:]):
            rod(a_, b_, 0.02, 'line')
        for x, y, z in dip[1:4]:
            bulb((x, y, z - 0.09))
box(F, 5.1, 9.95, 0, DEEP + 0.1, FL - 2.2, FL, 'concrete', skip='BK')         # the step up to the door
for s in (5.65, 9.4):                    # the rusty planters with their little trees
    c = F.at(s, 1.75)
    box(F, s - 0.32, s + 0.32, 1.43, 2.07, FL, FL + 0.55, 'rust', skip='B')
    tube(c, 0.04, FL + 0.55, FL + 0.95, 'table', n=5, top=False)
    bush(c, 0.5, FL + 0.85, 0.7, 'leaf', seed=s)

finish('porch_light_pizza', MATS, os.path.abspath(__file__), high=9.0, floor=0.0)
