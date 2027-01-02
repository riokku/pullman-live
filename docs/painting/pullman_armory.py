# Builds the Pullman Armory, 540 East Main Street, for Pullman Live (decision 0371): built for the Washington
# National Guard about 1938, now lofts over shops and a studio.
#
# The shape, the roof's edges, the canopies over the upstairs windows, the block behind and the chimney are measured
# from the 2024 lidar survey, which puts the front about a metre nearer the street than the mapped outline. The front
# follows a photo of November 2024 (looked at, never copied): cream concrete, tan panels between the floors, dusty red
# canopies hung on rods, and the stepped arch round red doors with WASHINGTON NATIONAL GUARD over them.
# Estimates: the other three sides' windows below the canopies, and the doors at the back.
#
# usage: python -I pullman_armory.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 86.95,139.48 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_armory.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
K.TILE['shingle'] = (2.4, 2.4)
from shop_kit import rgb, Side, face, box, holed, opening, unit, tube, quad, poly, shape, spread, ground, text, bush

MATS = {
    'wall': ('trim', rgb(255, 250, 236)), 'tan': ('trim', rgb(214, 190, 150)), 'tan2': ('trim', rgb(176, 153, 116)),
    'cap': ('trim', rgb(150, 142, 130)), 'strip': ('trim', rgb(255, 253, 242)), 'joint': ('trim', rgb(226, 218, 200)),
    'red': ('trim', rgb(170, 72, 64)), 'red2': ('trim', rgb(128, 50, 48)), 'door': ('trim', rgb(190, 54, 50)),
    'frame': ('iron', rgb(66, 54, 48)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'dark': ('glass', (0.03, 0.07, 0.1)),
    'step': ('stone', rgb(196, 188, 168)), 'pot': ('stone', rgb(168, 164, 154)), 'soil': ('stone', rgb(92, 74, 58)),
    'green': ('shingle', rgb(108, 128, 74)), 'spruce': ('shingle', rgb(92, 122, 116)), 'spruce2': ('shingle', rgb(54, 78, 76)), 'trunk': ('wood', rgb(104, 82, 64)),
    'letter': ('trim', rgb(92, 78, 56)), 'board': ('iron', rgb(44, 42, 44)),
    'white': ('trim', rgb(246, 242, 232)), 'flat': ('flat_roof', rgb(232, 228, 216)), 'back': ('trim', rgb(226, 218, 200)),
    'kit': ('iron', rgb(178, 182, 182)), 'line': ('iron', rgb(86, 88, 90)), 'brick': ('brick', rgb(150, 92, 72)),
    'bulb': ('lamp', rgb(255, 226, 160))}

# The building's own frame: u along the front from its west corner, v back from the mapped front wall.
T, O = math.radians(10.19), (74.3 - 86.95, 139.475 - 153.6)
def at(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] + u * math.sin(T) + v * math.cos(T))

W, E, S, N = 0.5, 31.05, -0.95, 23.7
SW, SE, NE, NW = at(W, S), at(E, S), at(E, N), at(W, N)
FRONT, EAST, BACK, WEST = Side(SW, SE), Side(SE, NE), Side(NE, NW), Side(NW, SW)
ROOF, TOP = 10.8, 11.4
MID = FRONT.L / 2                        # the middle of the front: the arch and its block
WING, RAISED = MID - 3.6, 1.95           # where the wings stop, and half the width of the raised middle
K.FOOT[0] = 0.0


def canopy(side, s, half=.88):
    """A little red steel canopy over an upstairs window, hung on two rods."""
    box(side, s - half, s + half, 0, .85, 9.2, 9.4, 'red', 'KB')
    quad(*[(*side.at(a, o), 9.2) for a, o in ((s - half, 0), (s + half, 0), (s + half, .85), (s - half, .85))], 'red2')
    for d in (-.6, .6):
        p, q = side.at(s + d, .78), side.at(s + d, .04)
        t = side.t * .025
        quad((*(p - t), 9.4), (*(p + t), 9.4), (*(q + t), 10.5), (*(q - t), 10.5), 'red2')
        quad((*(p + t), 9.4), (*(p - t), 9.4), (*(q - t), 10.5), (*(q + t), 10.5), 'red2')
        face(side, s + d - .1, s + d + .1, 10.42, 10.62, 'red', .04)


def window(side, s, z0, z1, half=.68, cols=2, rows=1, lit=True, sill=True):
    K.glazing(side, s - half, s + half, z0, z1, cols, rows, glass='glass' if lit else 'dark', depth=.16, bar=.1)
    if sill:
        box(side, s - half - .06, s + half + .06, 0, .09, z0 - .12, z0, 'frame', 'KB')


def bay(side, s, k, low=4.25):
    """One upright bay: a window on each floor, a tan panel between them and a canopy over the top one."""
    window(side, s, 7.75, 9.16, lit=k % 3 != 1)
    window(side, s, low, 6.15, rows=[.72], lit=k % 4 != 2)
    face(side, s - .68, s + .68, 6.15, 7.63, 'tan', .02)
    canopy(side, s)


def wall(side, bays, holes=(), top=TOP, s0=0.0, s1=None, low=4.25):
    gaps = [(s - .68, s + .68, a, b) for s in bays for a, b in ((7.75, 9.16), (low, 6.15))] + list(holes)
    holed(side, K.ZB, top, gaps, 'wall', s0, s1)
    for k, s in enumerate(bays):
        bay(side, s, k, low)


# ---- the two wings of the front ---------------------------------------------------------------------
for flip in (False, True):
    m = (lambda s: FRONT.L - s) if flip else (lambda s: s)
    lo, hi = sorted((m(0), m(WING)))
    bays = [m(s) for s in (1.95, 5.6, 7.5, 9.4)]
    g = max(ground(*FRONT.at(s, .2)) for s in bays)
    low_z = (g + .12, g + .62) if flip else (g + .15, 2.95)          # the basement's windows: the street climbs to the east
    wall(FRONT, bays, [(s - .72, s + .72, *low_z) for s in bays], s0=lo, s1=hi)
    for s in bays:
        window(FRONT, s, *low_z, half=.72, cols=3, lit=False, sill=False)
    for s in (.3, 3.75):                                              # the flat piers beside the outer bay
        a, b = sorted((m(s - .3), m(s + .36)))
        box(FRONT, a, b, 0, .16, K.ZB, 10.55, 'strip', 'KB')
    for s in (3.1, 8.45):                                             # the lanterns
        box(FRONT, m(s) - .1, m(s) + .1, 0, .2, 6.1, 6.4, 'frame', 'K')
    for z in (7.0, 3.6):                                              # the joints in the concrete
        for a, b in ((.66, 1.2), (2.7, 3.4), (4.15, 4.85), (6.35, 6.75), (8.25, 8.65), (10.15, WING)):
            p, q = sorted((m(a), m(b)))
            face(FRONT, p, q, z, z + .05, 'joint', .012)

# ---- the middle block, a little proud, with the stepped arch ------------------------------------------
B = FRONT.part(WING, FRONT.L - WING, .3)
C = B.L / 2
SILL = 3.45                                                            # the doors' step
SPRING, RISE = 9.75, 1.15
NARROW = [(C + d * 2.95 - .24, C + d * 2.95 + .24, a, b) for d in (-1, 1) for a, b in ((8.3, 9.9), (4.7, 6.35))]


def arch(half, rise, n=12):
    """The arch's curve from right to left: a low round top over upright sides."""
    return [(half * math.cos(math.pi * k / n), SPRING + rise * math.sin(math.pi * k / n)) for k in range(n + 1)]


def ring(outer, inner, out, mat, foot):
    """The flat face between two arches, down to `foot`."""
    a, b = outer, inner
    for p, q, r, s in zip(a, a[1:], b[1:], b):
        poly([(*B.at(C + x, out), z) for x, z in (p, q, r, s)], mat)
    for d in (0, -1):
        (x0, z0), (x1, z1) = a[d], b[d]
        lo, hi = sorted((x0, x1))
        quad((*B.at(C + lo, out), foot), (*B.at(C + hi, out), foot), (*B.at(C + hi, out), SPRING), (*B.at(C + lo, out), SPRING), mat)


def soffit(line, o0, o1, mat, foot):
    """The inside of one step of the arch, from o0 back to o1."""
    pts = [(line[0][0], foot)] + line + [(line[-1][0], foot)]
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        quad((*B.at(C + x0, o0), z0), (*B.at(C + x1, o0), z1), (*B.at(C + x1, o1), z1), (*B.at(C + x0, o1), z0), mat)


steps = [(1.95 - .21 * k, RISE - .1 * k) for k in range(5)]
outer = arch(*steps[0])
# the wall round the arch: below the springing either side, then over the curve
for d in (-1, 1):
    s0, s1 = (0, C - steps[0][0]) if d < 0 else (C + steps[0][0], B.L)
    holed(B, K.ZB, SPRING, NARROW, 'wall', s0, s1)
    holed(B, SPRING, 11.75, NARROW, 'wall', s0, s1)
for (x0, z0), (x1, z1) in zip(outer, outer[1:]):
    quad((*B.at(C + x1), z1), (*B.at(C + x0), z0), (*B.at(C + x0), 11.75), (*B.at(C + x1), 11.75), 'wall')
face(B, C - RAISED, C + RAISED, 11.75, 12.4, 'wall')
holed(B, K.ZB, SILL, [], 'wall', C - steps[0][0], C + steps[0][0])
for k in range(4):
    line, deeper = arch(*steps[k]), arch(*steps[k + 1])
    soffit(line, -.17 * k, -.17 * (k + 1), 'tan2', SILL)
    ring(line, deeper, -.17 * (k + 1), 'tan', SILL)
IN = -.68 - .1                                                          # the wall at the back of the arch
half = steps[4][0]
soffit(arch(*steps[4]), -.68, IN, 'tan2', SILL)
# that wall: the doors, 540, the words and the window over them
shape(B, C, IN, [(-half, SPRING)] + [(x, z) for x, z in arch(half, steps[4][1])][::-1][1:-1] + [(half, SPRING)], 'tan')
holed(B, SILL, SPRING, [(C - .92, C + .92, 7.95, 9.5), (C - .9, C + .9, SILL, 5.85)], 'tan', C - half, C + half, out=IN)
BACKWALL = B.part(0, B.L, IN)
K.glazing(BACKWALL, C - .92, C + .92, 7.95, 9.5, 4, [.66], depth=.1, wall_mat='tan2', bar=.09)
opening(BACKWALL, C - .9, C + .9, SILL, 5.85, .14, 'tan2', 'step')
for a, b in ((C - .88, C - .02), (C + .02, C + .88)):
    face(BACKWALL, a, b, SILL + .03, 5.82, 'door', -.12)
for s in (C - .2, C + .2):
    face(BACKWALL, s - .06, s + .06, SILL + 1.15, 5.45, 'frame', -.1)
face(BACKWALL, C - .9, C + .9, SILL, 5.85, 'red2', -.14)
box(BACKWALL, C - 1.02, C + 1.02, 0, .07, 5.85, 5.97, 'tan2', 'KB')
text(BACKWALL, C, .03, 6.2, '540', .24, 'letter')
for z, words, w in ((7.55, 'WASHINGTON', 1.86), (7.12, 'NATIONAL', 1.5), (6.69, 'GUARD', 1.12)):
    text(BACKWALL, C, .03, z, words, .27, 'letter', width=w)
for d in (-1, 1):                                                       # the narrow windows either side
    for a, b in ((8.3, 9.9), (4.7, 6.35)):
        K.glazing(B, C + d * 2.95 - .24, C + d * 2.95 + .24, a, b, 1, 3, depth=.14, bar=.07)
    face(B, C + d * 2.95 - .24, C + d * 2.95 + .24, 6.35, 8.3, 'tan', .02)
    box(B, C + d * 2.25 - .08, C + d * 2.25 + .08, 0, .18, 6.0, 6.35, 'frame', 'K')
for s0, s1, z1 in ((0, C - RAISED, 11.75), (C + RAISED, B.L, 11.75), (C - RAISED, C + RAISED, 12.4)):   # its stepped top
    box(B, s0, s1, -.75, .07, z1 - .02, z1 + .14, 'cap', '')
    face(B.flip(), B.L - s1, B.L - s0, ROOF, z1, 'back', .7)
for s, z0, z1 in ((C - RAISED, 11.89, 12.4), (C + RAISED, 11.89, 12.4)):
    side = Side(B.at(s), B.at(s, -.7)) if s > C else Side(B.at(s, -.7), B.at(s))
    face(side, 0, .7, z0, z1, 'wall')
for s, z1 in ((0, 11.75), (B.L, 11.75)):
    side = Side(B.at(s), B.at(s, -.7)) if s > C else Side(B.at(s, -.7), B.at(s))
    face(side, 0, .7, TOP, z1, 'wall')
    face(Side(B.at(s), B.at(s, -.3)) if s > C else Side(B.at(s, -.3), B.at(s)), 0, .3, K.ZB, TOP, 'wall')

# ---- the steps up, their planters and rails ----------------------------------------------------------
foot = min(ground(*B.at(C + d, 3.1)) for d in (-1.7, 1.7)) + .03
n = 6
for k in range(n):
    z = SILL - .02 - (SILL - foot) * k / n
    box(B, C - 1.9, C + 1.9, 0, 1.15 + .33 * k, z - .6, z, 'step', 'KB')
box(B, C - 1.95, C + 1.95, IN - .2, .02, SILL - .2, SILL - .01, 'step', 'KBLR')
for d in (-1, 1):
    a, b = sorted((C + d * 1.92, C + d * 3.45))
    g = max(ground(*B.at(s, o)) for s in (a, b) for o in (0, 2.4))
    box(B, a, b, 0, 2.5, g - 1, g + 1.15, 'pot', 'KB')
    quad(*[(*B.at(s, o), g + 1.165) for s, o in ((a + .14, 2.36), (b - .14, 2.36), (b - .14, 0), (a + .14, 0))], 'soil')
    if d < 0:
        bush(B.at((a + b) / 2, 1.7), .55, g + 1.1, 1.0, 'green', d)
        bush(B.at((a + b) / 2, .75), .6, g + 1.1, 1.3, 'green', 2)
    else:                                                               # the blue spruce, nearly as tall as the building
        c, z = B.at((a + b) / 2, 1.55), g + 1.1
        tube(c, .16, z, z + .7, 'trunk', 6, top=False)
        for k, (r, lo, hi) in enumerate(((1.5, .45, 2.6), (1.25, 1.75, 4.0), (1.0, 3.1, 5.3), (.72, 4.4, 6.4), (.42, 5.6, 7.3))):
            rim = [(c.x + r * (1 - .2 * (i % 2)) * math.cos(.6 * k + i * math.pi / 7), c.y + r * (1 - .2 * (i % 2)) * math.sin(.6 * k + i * math.pi / 7), z + lo + .16 * (i % 2)) for i in range(14)]
            for p, q in zip(rim, rim[1:] + rim[:1]):
                poly([p, q, (c.x, c.y, z + hi)], 'spruce')
                poly([q, p, (c.x, c.y, z + lo + .5)], 'spruce2')
for s in (C - 1.72, C, C + 1.72):
    (o0, z0), (o1, z1) = (.5, SILL + .95), (1.15 + .33 * (n - 1), foot + 1.15)
    p, q = B.at(s, o0), B.at(s, o1)
    for side_, turn in ((1, False), (-1, True)):
        w = B.t * .035 * side_
        pts = [(*(p + w), z0 - .08), (*(q + w), z1 - .08), (*(q + w), z1), (*(p + w), z0)]
        poly(pts[::-1] if not turn else pts, 'red2')
    w = B.t * .035
    quad((*(p - w), z0), (*(q - w), z1), (*(q + w), z1), (*(p + w), z0), 'red2')
    for o, z, z2 in ((o0, SILL - .1, z0), (o1, foot - .1, z1)):
        tube(B.at(s, o), .035, z, z2, 'red2', 5, top=False)

# ---- the signs ----------------------------------------------------------------------------------------
E0 = FRONT.at(FRONT.L - .32)
BLADE = Side(E0 + FRONT.n * 1.05, E0 + FRONT.n * .16)                    # its west face, read by people coming from downtown
box(BLADE, 0, BLADE.L, -.09, .09, 5.5, 11.1, 'board')
for z in (5.9, 10.7):
    box(FRONT, FRONT.L - .36, FRONT.L - .28, .1, .3, z, z + .08, 'line', 'K')
for k, ch in enumerate('ARMORY'):
    for side in (BLADE, BLADE.flip()):
        text(side, side.L / 2, .11, 10.5 - .82 * k, ch, .55, 'white')
s, g = 6.6, ground(*FRONT.at(6.6, 1.5))
POST = FRONT.part(s - .85, s + .85, 1.5)                                 # the arched sign by the sidewalk
for a in (0, 1.58):
    box(POST, a, a + .12, -.06, .06, g - .3, g + 2.5, 'board', 'B')
box(POST, .12, 1.58, -.05, .05, g + .55, g + 1.85, 'board')
bow = [(.85 * math.cos(math.pi * k / 8), g + 2.5 + .55 * math.sin(math.pi * k / 8)) for k in range(9)]
for side, sgn in ((POST, 1), (POST.flip(), -1)):
    shape(side, .85, .06, bow, 'board')
    if sgn > 0: text(side, .85, .08, g + 2.7, 'THE ARMORY', .2, 'white', width=1.3)
    for z, w in ((1.55, 1.1), (1.25, .85), (.95, 1.0)):
        face(side, .85 - w / 2, .85 + w / 2, g + z, g + z + .09, 'white', .07)

# ---- the other three sides -----------------------------------------------------------------------------
DEEP = (3.45, 6.35, 9.45, 12.35, 15.25, 18.25, 21.35)
wall(EAST, DEEP)
wall(WEST, [WEST.L - s for s in DEEP])
TW, TE = 12.0, 19.4                                                        # the block behind the drill hall
tw, te = BACK.L - (TE - W), BACK.L - (TW - W)
doors = [(4.2, 5.3, -.35, 1.9), (25.2, 27.8, -.35, 2.5)]
wall(BACK, [3.1, 9.3, 21.2, 27.5], doors)
K.solid_door(BACK, 4.2, 5.3, -.35, 2.25, 'door')
K.roll_door(BACK, 25.2, 27.8, -.35, 2.5, 'back', 'joint')

far = 28.75
HALL = [at(TE, N), at(TE, far), at(TW, far), at(TW, N)]
lo, hi = 11.85, 12.5
for i, (p, q) in enumerate(zip(HALL, HALL[1:])):
    side = Side(p, q)
    holed(side, K.ZB, lo, [(3.0, 4.3, -.5, 1.8)] if i == 1 else [], 'wall')
    a, b = ((lo, hi), (hi, hi), (hi, lo))[i]
    poly([(*side.at(0), lo), (*side.at(side.L), lo)] + ([(*side.at(side.L), b)] if b > lo else []) + ([(*side.at(0), a)] if a > lo else []), 'wall')
    for z in (3.6, 7.3):
        face(side, .05, side.L - .05, z, z + .05, 'joint', .012)
    if i == 1:
        K.solid_door(side, 3.0, 4.3, -.5, 2.3, 'red2')
c = lambda u, v, z: (*at(u, v), z)
quad(c(TW - .12, N - .1, lo), c(TE + .12, N - .1, lo), c(TE + .12, far + .12, hi + .12), c(TW - .12, far + .12, hi + .12), 'flat')
quad(c(TE + .12, far + .12, hi - .1), c(TW - .12, far + .12, hi - .1), c(TW - .12, far + .12, hi + .12), c(TE + .12, far + .12, hi + .12), 'cap')
quad(c(TE + .12, N - .1, lo - .22), c(TE + .12, far + .12, hi - .1), c(TE + .12, far + .12, hi + .12), c(TE + .12, N - .1, lo), 'cap')
quad(c(TW - .12, far + .12, hi - .1), c(TW - .12, N - .1, lo - .22), c(TW - .12, N - .1, lo), c(TW - .12, far + .12, hi + .12), 'cap')
face(Side(at(TW, N), at(TE, N)), 0, TE - TW, ROOF, lo, 'back', .01)

# ---- the roof --------------------------------------------------------------------------------------------
RING = [SW, SE, NE, NW]
K.parapet(RING, TOP, ROOF, 'cap', 'back', w=.3, over=.07, lip=.14)
ROOFLINE = Side(at(0, 0), at(1, 0))                                         # u along, and out = -v
def on_roof(u, v, w, d, h, mat='kit'): unit(ROOFLINE, u, -v, w, d, ROOF, h, mat)
on_roof(7.9, 12.3, 2.6, 2.6, 1.5)
on_roof(21.8, 12.7, 3.0, 1.5, .7)
on_roof(12.6, 2.8, 2.6, 1.5, .8)
for (u, v), h in (((3.3, 11.7), 1.0), ((5.5, 10.6), 1.0), ((11.5, 19.8), 1.1), ((28.2, 5), .9), ((8.3, 4.8), 1.0), ((22.5, 17.4), 1.1)):
    tube(at(u, v), .16, ROOF, ROOF + h, 'line', 7)
u0, u1, v0, v1 = 13.9, 18.0, 9.8, 13.9                                         # the big skylight over the drill hall
za, zb = ROOF + .8, ROOF + 1.35
for p, q, a, b in ((c(u0, v0, 0), c(u1, v0, 0), za, za), (c(u1, v0, 0), c(u1, v1, 0), za, zb), (c(u1, v1, 0), c(u0, v1, 0), zb, zb), (c(u0, v1, 0), c(u0, v0, 0), zb, za)):
    quad((*p[:2], ROOF), (*q[:2], ROOF), (*q[:2], b), (*p[:2], a), 'back')
for i in range(3):
    a, b = u0 + (u1 - u0) * i / 3, u0 + (u1 - u0) * (i + 1) / 3
    quad(c(a, v0, za), c(b, v0, za), c(b, v1, zb), c(a, v1, zb), 'glass')
    quad(c(a - .06, v0, za + .03), c(a + .06, v0, za + .03), c(a + .06, v1, zb + .03), c(a - .06, v1, zb + .03), 'cap')
quad(c(u1 - .06, v0, za + .03), c(u1 + .06, v0, za + .03), c(u1 + .06, v1, zb + .03), c(u1 - .06, v1, zb + .03), 'cap')
STACK = Side(at(.62, 22.1), at(1.9, 22.1))                                       # the chimney
box(STACK, 0, STACK.L, -1.3, 0, ROOF - .2, 13.6, 'brick', 'B')
box(STACK, -.1, STACK.L + .1, -1.4, .1, 13.6, 13.82, 'cap', '')

# ---- the string of lights along the front's top ------------------------------------------------------------
def bulbs(side, s0, s1, z, out):
    n = round((s1 - s0) / .75)
    for k in range(n):
        s = s0 + (k + .5) * (s1 - s0) / n
        y = z - .05 * math.sin(k * 1.3) ** 2
        p = [(s - .055, out), (s + .055, out), (s, out + .1)]
        L, R, F = [side.at(*q) for q in p]
        for a, b in ((L, F), (F, R)):
            quad((*a, y - .07), (*b, y - .07), (*b, y + .07), (*a, y + .07), 'bulb')
bulbs(FRONT, .1, WING, TOP - .32, .08)
bulbs(FRONT, FRONT.L - WING, FRONT.L - .6, TOP - .32, .08)
bulbs(B, .05, C - RAISED, 11.75 - .2, .08)
bulbs(B, C + RAISED, B.L - .05, 11.75 - .2, .08)
bulbs(B, C - RAISED, C + RAISED, 12.4 - .2, .08)

K.finish('pullman_armory', MATS, __file__, high=9.0)
