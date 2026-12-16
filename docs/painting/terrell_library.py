# Builds Terrell Library for Pullman Live, remade from photos (decision 0098): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos. The library lies almost wholly under the ground: its roof is a raised plaza on the
# campus hill, about 20 m above Martin Stadium's field on its north-east side and 4.5 m above
# Glenn Terrell Mall on its south side:
#   - a lawn roof crossed by paths, with the glass cone skylight and its white cap in a round
#     paved circle, raised planters and white lamp posts;
#   - the curved wall of dark polished granite along the mall, with the glass entrance in its
#     foot, TERRELL LIBRARY in silver letters above it and lanterns on granite blocks in front;
#   - tall brick walls under a granite coping where the hill falls away to the north and to the
#     stadium, with a low granite parapet round the plaza's edge.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). It is built straight in the map's
# frame, not turned.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I terrell_library.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Terrell Library" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/terrell_library.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'terrell_library'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


def world(u, v):   # built in the map's own frame
    return u, v


# ---- the ground round the building (the lidar survey, metres above Z = 0) -----------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


def ground_l(u, v):
    return ground(u, v)


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour)
    'granite': ('stone', (0.15, 0.12, 0.11)),         # the dark polished granite of the mall wall
    'granite_lt': ('stone', (0.36, 0.3, 0.28)),       # the paler granite of copings, rings and blocks
    'brick': ('brick', (0.36, 0.1, 0.06)),            # the red-brown brick, as on Holland Library
    'paving': ('stone', (0.56, 0.5, 0.44)),           # the concrete paths
    'pink': ('stone', (0.44, 0.28, 0.22)),            # the rosy paving round the cone and by the wall
    'lawn': ('stone', (0.17, 0.33, 0.07)),            # the roof lawns
    'bed': ('stone', (0.1, 0.17, 0.06)),              # the planting in the planters
    'shrub': ('trim', (0.08, 0.2, 0.05)),             # the shrubs in them
    'concrete': ('stone', (0.62, 0.61, 0.58)),        # the planters' rims
    'frame': ('siding', (0.72, 0.74, 0.74)),          # the cone's white-painted frames
    'cap': ('trim', (0.82, 0.82, 0.8)),               # the cone's white cap
    'pole': ('trim', (0.62, 0.63, 0.63)),             # the lamp posts
    'dark': ('siding', (0.1, 0.1, 0.11)),             # the entrance's door frames
    'letters': ('lamp', (0.86, 0.86, 0.82)),          # TERRELL LIBRARY, lit by its spotlights at night
    'lamp': ('lamp', (1.0, 0.86, 0.55)),              # the lamp globes and lanterns
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
}
# ---- the mesh builder (in the hall's own frame) -------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material)

    def poly(self, pts, mat):
        self.faces.append(([Vector(p) for p in pts], mat))

    def quad(self, a, b, c, d, mat):
        self.poly([a, b, c, d], mat)

    def box(self, u0, u1, v0, v1, z0, z1, mat, skip=()):
        """A box; `skip` leaves out sides: T(op), B(ottom), S, E, N, W."""
        b = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        if 'T' not in skip: self.poly([(*p, z1) for p in b], mat)
        if 'B' not in skip: self.poly([(*p, z0) for p in reversed(b)], mat)
        for k, s in enumerate('SENW'):   # the sides facing -v, +u, +v, -u
            if s in skip:
                continue
            a, c = b[k], b[(k + 1) % 4]
            self.quad((*a, z0), (*c, z0), (*c, z1), (*a, z1), mat)

    def sphere(self, c, r, mat, rings=4, segs=6):
        pts = lambda i, j: Vector(c) + Vector((r * math.sin(math.pi * i / rings) * math.cos(2 * math.pi * j / segs),
                                               r * math.sin(math.pi * i / rings) * math.sin(2 * math.pi * j / segs),
                                               -r * math.cos(math.pi * i / rings)))
        for i in range(rings):
            for j in range(segs):
                a, b, cc, d = pts(i, j), pts(i, j + 1), pts(i + 1, j + 1), pts(i + 1, j)
                if i == 0:
                    self.poly([a, cc, d], mat)
                elif i == rings - 1:
                    self.poly([a, b, cc], mat)
                else:
                    self.quad(a, b, cc, d, mat)


M = Mesh()
RNG = random.Random(37)   # which windows stay dark at night
ZB = -3.0          # the walls' foot, under the lowest ground round the building


def wall(a, b, z0, z1, mat):
    """A wall from a to b (the outside on the right, as for an anticlockwise outline)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def band(a, b, z0, z1, out, mat, ends=True):
    """A course standing `out` metres proud of the wall from a to b: its face, top and underside."""
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a + n * out - t * out, b + n * out + t * out
    wall(a2, b2, z0, z1, mat)
    M.quad((*a2, z1), (*b2, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*b2, z0), (*a2, z0), mat)
    if ends:
        M.quad((*a, z0), (*a2, z0), (*a2, z1), (*a, z1), mat)
        M.quad((*b2, z0), (*b, z0), (*b, z1), (*b2, z1), mat)


def lit():
    return 'glass_dark' if RNG.random() < 0.25 else 'glass'


class Side:
    """One side, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


def pier(side, s, w, out, z0, z1, mat):
    """An upright pier standing `out` metres proud of the wall at s: its front, ends and top."""
    a, b = side.at(s - w / 2), side.at(s + w / 2)
    A, B = side.at(s - w / 2, out), side.at(s + w / 2, out)
    wall(A, B, z0, z1, mat)
    wall(a, A, z0, z1, mat)
    wall(B, b, z0, z1, mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)


def ground_along(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))





def arched(side, s0, s1, z0, z1, out, mat, steps=4):
    """A round-headed window from s0 to s1, its arch's crown at z1."""
    r = (s1 - s0) / 2
    zc = z1 - r
    pts = [(*side.at(s0, out), z0), (*side.at(s1, out), z0), (*side.at(s1, out), zc)]
    for k in range(1, steps):
        a = math.pi * k / steps
        pts.append((*side.at(s0 + r + r * math.cos(a), out), zc + r * math.sin(a)))
    pts.append((*side.at(s0, out), zc))
    M.poly(pts, mat)


def hip(u0, u1, v0, v1, eave, top, out, pitch, lift=0.0):
    """A hipped roof over the box u0..u1, v0..v1 with eaves `out` metres beyond it: its slopes,
    ridge (or flat top), cream edge and the underside of the eaves."""
    U0, U1, V0, V1 = u0 - out, u1 + out, v0 - out, v1 + out
    d = min((top - eave) / pitch, (U1 - U0) / 2 - 0.01, (V1 - V0) / 2 - 0.01)
    zt = eave + d * pitch + lift
    ze = eave + lift
    a, b, c, e = (U0, V0), (U1, V0), (U1, V1), (U0, V1)
    A, B, C, E = (U0 + d, V0 + d), (U1 - d, V0 + d), (U1 - d, V1 - d), (U0 + d, V1 - d)
    for p, q, Q, P in ((a, b, B, A), (b, c, C, B), (c, e, E, C), (e, a, A, E)):
        pts = [(*p, ze), (*q, ze), (*Q, zt), (*P, zt)]
        if (Vector(Q) - Vector(P)).length < 0.05:
            pts = pts[:3]
        M.poly(pts, 'slate')
    if (Vector(B) - Vector(A)).length > 0.05 and (Vector(E) - Vector(A)).length > 0.05:
        M.poly([(*A, zt), (*B, zt), (*C, zt), (*E, zt)], 'slate')
    zf = ze - 0.3   # the cream edge and the underside of the eaves
    for p, q in ((a, b), (b, c), (c, e), (e, a)):
        M.quad((*p, zf), (*q, zf), (*q, ze), (*p, ze), 'cream')
    M.poly([(*e, zf), (*c, zf), (*b, zf), (*a, zf)], 'cream')
    return zt

# ---- 1. the outline (OpenStreetMap's, clockwise as it comes) ------------------------------
RAW = [(-12.72, 59.71), (-8.42, 48.11), (-4.72, 41.11), (-0.82, 34.71), (4.88, 26.91), (9.28, 22.11),
       (14.98, 16.81), (20.78, 12.51), (29.78, 7.31), (29.28, 3.01), (31.38, 3.01), (31.28, 0.11),
       (31.18, -3.49), (25.68, -3.19), (24.98, -12.29), (30.78, -12.59), (30.58, -16.79), (26.88, -16.69),
       (25.78, -56.89), (25.78, -58.89), (21.18, -58.59), (20.88, -61.49), (14.48, -61.19), (12.18, -62.49),
       (10.68, -63.39), (7.08, -64.19), (2.88, -65.09), (-1.22, -65.29), (-4.62, -64.79), (-7.92, -64.19),
       (-12.02, -62.49), (-17.52, -59.09), (-22.02, -58.89), (-20.72, -41.69), (-27.62, -41.39),
       (-22.92, 25.51), (-22.82, 29.91), (-39.32, 30.61), (-36.82, 69.01), (-32.02, 68.71), (-31.32, 69.81),
       (-29.32, 72.21), (-28.32, 72.61), (-25.52, 73.71), (-22.02, 73.81), (-19.62, 73.01), (-17.32, 71.81),
       (-15.12, 69.11)]
NR = len(RAW)
PLZ = 19.7          # the plaza on the roof, from the lidar survey
ARC = list(range(22, 32))   # the curved granite wall along the mall
INSET = 2.5         # the wall stands this far inside the outline; its entrance walk fills the rest


def kind(j):
    """What the side from RAW[j] to RAW[j + 1] is."""
    if j == 47 or j <= 7:
        return 'ne'        # the tall wall down to Martin Stadium
    if j <= 17:
        return 'east'      # against the next building
    if j <= 21:
        return 'se'
    if j <= 30:
        return 'arc'
    if j <= 35:
        return 'west'      # against Holland Library
    return 'lobe'          # the north end, where the hill falls away


def rnorm(a, b):
    """The inward normal of a side of the clockwise outline (its inside is on the right)."""
    t = (Vector(b) - Vector(a)).normalized()
    return Vector((t.y, -t.x))


# the deck's outline: the OSM outline with the mall wall set back by INSET
DECK = []
for j, p in enumerate(RAW):
    p = Vector(p)
    if j in ARC:
        ns = []
        if j + 1 in ARC:
            ns.append(rnorm(RAW[j], RAW[j + 1]))
        if j - 1 in ARC:
            ns.append(rnorm(RAW[j - 1], RAW[j]))
        n = sum(ns, Vector((0, 0))).normalized()
        p = p + n * INSET
    DECK.append(p)

# ---- 2. the walls, parapet and coping -----------------------------------------------------
PH = {'ne': 1.0, 'east': 0.9, 'se': 0.9, 'arc': 1.2, 'west': 0.9, 'lobe': 0.9}
PT = 0.35           # the parapet's thickness


def foot(p):
    return ground(*p) - 0.6


def brick_wall(a, b, k):
    """A brick wall from a to b (outside on the left of the clockwise outline) under a granite coping."""
    side = Side(b, a)    # Side wants anticlockwise; walking b -> a puts the outside on the right
    L = side.L
    n = max(1, int(math.ceil(L / 4.0)))
    top = PLZ + PH[k]
    for i in range(n):
        s0, s1 = L * i / n, L * (i + 1) / n
        p, q = side.at(s0), side.at(s1)
        g = max(ground(*p), ground(*q))
        zf0, zf1 = foot(p), foot(q)
        base = min(g + 0.8, PLZ - 0.7)
        M.quad((*p, zf0), (*q, zf1), (*q, base), (*p, base), 'granite_lt')
        zb = base
        # a pale granite band part-way up the tallest walls
        for zb0 in (PLZ - 7.0,):
            if zb0 - 0.35 > zb + 1.0:
                wall(p, q, zb, zb0 - 0.35, 'brick')
                wall(p, q, zb0 - 0.35, zb0, 'granite_lt')
                zb = zb0
        if PLZ - 0.7 > zb:
            wall(p, q, zb, PLZ - 0.7, 'brick')
        wall(p, q, max(PLZ - 0.7, base), top, 'granite_lt')
    # brick pilasters on the tall wall to the stadium
    if k == 'ne':
        for i in range(1, int(L / 7.0) + 1):
            s = L * i / (int(L / 7.0) + 1)
            g = ground(*side.at(s))
            if PLZ - 0.8 - (g + 0.8) > 2.0:
                pier(side, s, 0.7, 0.25, g + 0.8, PLZ - 0.8, 'brick')
    return side


for j in range(NR):
    k = kind(j)
    a, b = DECK[j], DECK[(j + 1) % NR]
    if k == 'arc':
        continue
    side = brick_wall(a, b, k)
    # the parapet: its inner face, its coping
    top = PLZ + PH[k]
    ai, bi = side.at(0, -PT), side.at(side.L, -PT)
    wall(bi, ai, PLZ, top, 'granite_lt')
    M.quad((*side.a, top), (*side.b, top), (*bi, top), (*ai, top), 'granite_lt')

# ---- 3. the curved granite wall along the mall, its entrance and letters -------------------
CH = [DECK[j] for j in reversed(ARC)]   # west to east along the wall
CS = [0.0]
for i in range(1, len(CH)):
    CS.append(CS[-1] + (CH[i] - CH[i - 1]).length)
CL = CS[-1]


def arc_at(s, out=0.0):
    """A point on the wall s metres along it from its west end, `out` metres in front of it."""
    s = min(max(s, 0), CL)
    for i in range(len(CH) - 1):
        if s <= CS[i + 1] or i == len(CH) - 2:
            t = (CH[i + 1] - CH[i]).normalized()
            n = Vector((t.y, -t.x))      # walking west to east, the mall is on the right
            return CH[i] + t * (s - CS[i]) + n * out


GE = min(ground(*arc_at(s)) for s in (0, CL * 0.25, CL * 0.5, CL * 0.75, CL))   # the entrance walk
BAYS = [(2.6, CL * 0.36 - 0.6, 'glass'), (CL * 0.36 + 0.6, CL * 0.64 - 0.6, 'doors'), (CL * 0.64 + 0.6, CL - 2.6, 'glass')]
GT = GE + 3.1       # the glazing's head
REC = 0.45          # how far the glazing stands back
ATOP = PLZ + PH['arc']
NSTEP = 40
for i in range(NSTEP):
    s0, s1 = CL * i / NSTEP, CL * (i + 1) / NSTEP
    sm = (s0 + s1) / 2
    p, q = arc_at(s0), arc_at(s1)
    bay = next((b for b in BAYS if b[0] <= sm <= b[1]), None)
    if bay is None:
        M.quad((*p, foot(p)), (*q, foot(q)), (*q, ATOP), (*p, ATOP), 'granite')
    else:
        b0, b1 = max(s0, bay[0]), min(s1, bay[1])
        # granite either side of the bay's edge within this step
        if b0 > s0:
            M.quad((*p, foot(p)), (*arc_at(b0), foot(p)), (*arc_at(b0), ATOP), (*p, ATOP), 'granite')
        if b1 < s1:
            M.quad((*arc_at(b1), foot(q)), (*q, foot(q)), (*q, ATOP), (*arc_at(b1), ATOP), 'granite')
        P, Q = arc_at(b0), arc_at(b1)
        Pi, Qi = arc_at(b0, -REC), arc_at(b1, -REC)
        M.quad((*P, GT), (*Q, GT), (*Q, ATOP), (*P, ATOP), 'granite')
        M.quad((*Pi, GT), (*Qi, GT), (*Q, GT), (*P, GT), 'granite')          # the head's underside
        M.quad((*Pi, GE - 0.3), (*Qi, GE - 0.3), (*Qi, GT), (*Pi, GT), 'glass' if bay[2] == 'doors' else lit())
        # a dark frame at each step: the mullions, and the doors' rails
        for s in ((b0,) if i % 2 == 0 or b0 == bay[0] else ()):
            m0, m1 = arc_at(s - 0.05, -REC + 0.04), arc_at(s + 0.05, -REC + 0.04)
            M.quad((*m0, GE), (*m1, GE), (*m1, GT), (*m0, GT), 'dark')
        if bay[2] == 'doors':
            a0, a1 = arc_at(b0, -REC + 0.04), arc_at(b1, -REC + 0.04)
            M.quad((*a0, GE + 2.3), (*a1, GE + 2.3), (*a1, GE + 2.42), (*a0, GE + 2.42), 'dark')
            M.quad((*a0, GE + 0.9), (*a1, GE + 0.9), (*a1, GE + 0.98), (*a0, GE + 0.98), 'pole')   # push bars
        if b0 == bay[0]:   # the bay's reveals
            M.quad((*P, GE - 0.3), (*Pi, GE - 0.3), (*Pi, GT), (*P, GT), 'granite')
        if b1 == bay[1]:
            M.quad((*Qi, GE - 0.3), (*Q, GE - 0.3), (*Q, GT), (*Qi, GT), 'granite')
# the wall's coping and its back, standing above the plaza
for i in range(NSTEP):
    s0, s1 = CL * i / NSTEP, CL * (i + 1) / NSTEP
    p, q = arc_at(s0), arc_at(s1)
    pi_, qi = arc_at(s0, -PT - 0.15), arc_at(s1, -PT - 0.15)
    M.quad((*p, ATOP), (*q, ATOP), (*qi, ATOP), (*pi_, ATOP), 'granite_lt')
    M.quad((*qi, PLZ), (*pi_, PLZ), (*pi_, ATOP), (*qi, ATOP), 'granite')

FONT = {   # 5 x 7 block letters, top row first
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
}


def glyph_rects(ch):
    """The letter as rectangles (col0, col1, row0, row1), rows counted from the top."""
    runs = []
    for r, line in enumerate(FONT[ch]):
        c = 0
        while c < 5:
            if line[c] == 'X':
                c0 = c
                while c < 5 and line[c] == 'X':
                    c += 1
                runs.append([c0, c, r, r + 1])
            else:
                c += 1
    merged = []
    for run in runs:
        for m in merged:
            if m[0] == run[0] and m[1] == run[1] and m[3] == run[2]:
                m[3] = run[3]
                break
        else:
            merged.append(run)
    return merged


TEXT = 'TERRELL LIBRARY'
CAPH = 0.66
U = CAPH / 7
SPACE = 0.5
total = sum((SPACE if ch == ' ' else U * 6) for ch in TEXT) - U
s = CL * 0.5 - total / 2
base = GT + 0.75
for ch in TEXT:
    if ch == ' ':
        s += SPACE
        continue
    for c0, c1, r0, r1 in glyph_rects(ch):
        a, b = arc_at(s + c0 * U, 0.06), arc_at(s + c1 * U, 0.06)
        M.quad((*a, base + (7 - r1) * U), (*b, base + (7 - r1) * U), (*b, base + (7 - r0) * U), (*a, base + (7 - r0) * U), 'letters')
    s += U * 6

# the lanterns on granite blocks out on the entrance walk
for f in (0.2, 0.5, 0.8):
    c = arc_at(CL * f, 4.2 if f == 0.5 else 3.4)
    g = ground(*c)
    M.box(c.x - 0.55, c.x + 0.55, c.y - 0.55, c.y + 0.55, g - 0.4, g + 0.8, 'granite', skip=('B',))
    R = 0.3
    ring = [(c.x + R * math.cos(2 * math.pi * k / 8), c.y + R * math.sin(2 * math.pi * k / 8)) for k in range(8)]
    for k in range(8):
        p, q = ring[k], ring[(k + 1) % 8]
        M.quad((*p, g + 0.8), (*q, g + 0.8), (*q, g + 1.55), (*p, g + 1.55), 'lamp')
    M.box(c.x - 0.4, c.x + 0.4, c.y - 0.4, c.y + 0.4, g + 1.55, g + 1.65, 'dark', skip=('B',))

# ---- 4. the plaza: lawns and paths ---------------------------------------------------------
DC = Vector((-0.8, -30.8))   # the cone's centre


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def strip(a, b, w, ext=0.0):
    a, b = Vector(a), Vector(b)
    t = (b - a).normalized()
    n = Vector((-t.y, t.x)) * (w / 2)
    a, b = a - t * ext, b + t * ext
    return [tuple(a - n), tuple(b - n), tuple(b + n), tuple(a + n)]


def circle(c, r, k=28):
    return [(c.x + r * math.cos(2 * math.pi * i / k), c.y + r * math.sin(2 * math.pi * i / k)) for i in range(k)]


# the walkway along the stadium side, 7 m wide
NEC = [45, 46, 47, 0, 1, 2, 3, 4, 5, 6, 7, 8]
inner = []
for i, j in enumerate(NEC):
    ns = []
    if i + 1 < len(NEC):
        ns.append(rnorm(RAW[j], RAW[NEC[i + 1]]))
    if i > 0:
        ns.append(rnorm(RAW[NEC[i - 1]], RAW[j]))
    n = sum(ns, Vector((0, 0))).normalized()
    inner.append(tuple(Vector(RAW[j]) + n * 7.0))
WALK = [RAW[j] for j in NEC] + list(reversed(inner))

PATHS = [   # (polygon, material)
    (circle(DC, 10.5), 'pink'),
    (rect(-45, 45, -70, -54.5), 'pink'),           # the rosy walk inside the mall wall
    (WALK, 'paving'),
    (strip((-27.2, 30.5), (22.8, -28.5), 4.0, 4.0), 'paving'),   # the long diagonal
    (strip((1.5, 22.0), (0.0, -21.0), 3.0, 3.0), 'paving'),      # north to the cone
    (rect(-3.6, -0.6, -57, -40), 'paving'),          # south from the cone
    (rect(-45, 45, -35, -27.5), 'paving'),           # east and west through the cone's circle
    (rect(-45, -18, -27.5, 30), 'paving'),             # the west walk, by Holland Library
    (rect(-45, -14.7, -70, -27.5), 'paving'),
    (rect(19.7, 45, -27.5, 15), 'paving'),             # the east walk
    (rect(12.8, 45, -70, -27.5), 'paving'),
    (rect(-45, -12, 29.5, 80), 'paving'),            # the north end's loop
]
LAWNS = [rect(-38.0, -35.2, 34, 65), rect(-31.5, -27.8, 34, 67), rect(-24.5, -20.8, 34, 66)]

polys = [[tuple(p) for p in DECK]] + [p for p, m in PATHS] + LAWNS
verts, faces = [], []
for poly in polys:
    if sum(poly[k][0] * poly[(k + 1) % len(poly)][1] - poly[(k + 1) % len(poly)][0] * poly[k][1] for k in range(len(poly))) < 0:
        poly = list(reversed(poly))   # the triangulator wants every shape anticlockwise
    idx = []
    for p in poly:
        idx.append(len(verts))
        verts.append(Vector((p[0], p[1])))
    faces.append(idx)
out_v, out_e, out_f, o_v, o_e, o_f = geometry.delaunay_2d_cdt(verts, [], faces, 0, 1e-4, True)
NP = len(PATHS)
for f, orig in zip(out_f, o_f):
    if 0 not in orig:
        continue
    if any(1 + NP + k in orig for k in range(len(LAWNS))):
        mat = 'lawn'
    else:
        mats = [PATHS[k - 1][1] for k in orig if 1 <= k <= NP]
        mat = 'pink' if 'pink' in mats else ('paving' if mats else 'lawn')
    pts = [(out_v[i].x, out_v[i].y, PLZ) for i in f]
    area = sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))
    M.poly(pts if area > 0 else list(reversed(pts)), mat)

# ---- 5. the glass cone and its granite rings ----------------------------------------------


def ring_wall(c, r, z0, z1, mat, k=28):
    pts = circle(c, r, k)
    for i in range(k):
        p, q = pts[i], pts[(i + 1) % k]
        M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), mat)


def disc(c, r, z, mat, k=28, r_in=0.0):
    pts = circle(c, r, k)
    if r_in <= 0:
        M.poly([(*p, z) for p in pts], mat)
        return
    inn = circle(c, r_in, k)
    for i in range(k):
        M.quad((*pts[i], z), (*pts[(i + 1) % k], z), (*inn[(i + 1) % k], z), (*inn[i], z), mat)


ring_wall(DC, 8.4, PLZ - 0.1, PLZ + 0.3, 'granite_lt')
disc(DC, 8.4, PLZ + 0.3, 'granite_lt', r_in=6.8)
ring_wall(DC, 6.8, PLZ + 0.3, PLZ + 1.0, 'granite')
disc(DC, 6.8, PLZ + 1.0, 'granite_lt', r_in=6.2)
NSEG, NROW = 20, 7
R0, R1 = 6.2, 2.5
Z0, Z1 = PLZ + 1.0, PLZ + 7.2


def cone(i, r_frac, out=0.0):
    a = 2 * math.pi * i / NSEG
    r = R0 + (R1 - R0) * r_frac
    z = Z0 + (Z1 - Z0) * r_frac
    # `out` moves along the cone's outward slant normal
    sl = math.atan2(R0 - R1, Z1 - Z0)
    return Vector((DC.x + (r + out * math.cos(sl)) * math.cos(a), DC.y + (r + out * math.cos(sl)) * math.sin(a), z + out * math.sin(sl)))


for i in range(NSEG):
    for r in range(NROW):
        f0, f1 = r / NROW, (r + 1) / NROW
        M.quad(cone(i, f0), cone(i + 1, f0), cone(i + 1, f1), cone(i, f1), 'glass')
# the white frames: ribs up the slant and rings round it
for i in range(NSEG):
    a = 2 * math.pi * i / NSEG
    t = Vector((-math.sin(a), math.cos(a), 0)) * 0.07
    p0, p1 = cone(i, 0, 0.06), cone(i, 1, 0.06)
    M.quad(p0 - t, p0 + t, p1 + t, p1 - t, 'frame')
for r in range(NROW + 1):
    f = r / NROW
    for i in range(NSEG):
        p, q = cone(i, f, 0.05), cone(i + 1, f, 0.05)
        dz = Vector((0, 0, 0.07))
        M.quad(p - dz, q - dz, q + dz, p + dz, 'frame')
# the white cap
ring_wall(DC, 2.7, Z1 - 0.05, Z1 + 0.4, 'cap', k=20)
capr = circle(DC, 2.7, 20)
for i in range(20):
    p, q = capr[i], capr[(i + 1) % 20]
    M.poly([(*p, Z1 + 0.4), (*q, Z1 + 0.4), (DC.x, DC.y, Z1 + 0.75)], 'cap')

# ---- 6. planters, shrubs and lamp posts ---------------------------------------------------


def planter(x0, x1, y0, y1, h=0.6, shrubs=()):
    w = 0.22
    M.box(x0, x1, y0, y1, PLZ - 0.05, PLZ + h, 'concrete', skip=('B', 'T'))
    for a, b, c, d in ((x0, x1, y0, y0 + w), (x0, x1, y1 - w, y1), (x0, x0 + w, y0 + w, y1 - w), (x1 - w, x1, y0 + w, y1 - w)):
        M.poly([(a, c, PLZ + h), (b, c, PLZ + h), (b, d, PLZ + h), (a, d, PLZ + h)], 'concrete')
    M.poly([(x0 + w, y0 + w, PLZ + h - 0.1), (x1 - w, y0 + w, PLZ + h - 0.1), (x1 - w, y1 - w, PLZ + h - 0.1), (x0 + w, y1 - w, PLZ + h - 0.1)], 'bed')
    for (sx, sy, sr) in shrubs:
        M.sphere((sx, sy, PLZ + h - 0.1 + sr * 0.5), sr, 'shrub', rings=3, segs=6)


planter(-21.0, -17.0, -42.0, -33.0, shrubs=((-19.4, -36.5, 0.7), (-18.8, -39.8, 0.6)))
planter(-20.4, -16.8, -57.0, -45.5, shrubs=((-18.6, -49.0, 0.7), (-18.4, -53.5, 0.65)))
planter(14.7, 19.6, -46.0, -36.0, shrubs=((17.2, -39.0, 0.7), (16.6, -43.0, 0.65)))
planter(13.5, 20.0, -57.5, -48.5, shrubs=((16.0, -52.0, 0.75), (17.5, -55.0, 0.6)))
for (x, y) in ((-18.5, -24.5), (-18.0, -15.0), (-17.5, -5.0), (-17.0, 4.5), (-17.0, 10.0), (-16.5, 14.5), (-15.5, 29.0)):
    planter(x - 1.0, x + 1.0, y - 1.0, y + 1.0, h=0.5, shrubs=((x, y, 0.95),))

LAMPS = [(6.5, -55), (-8.5, -54), (18.5, -49), (-20, -47), (-19.5, -34), (20.5, -19), (21, -10), (21.5, 0), (2, 4),
         (13.5, 9.5), (3, 19), (-4, 27.5), (-37, 31), (-36, 46), (-35, 57), (-15, 43), (-15.3, 33.7)]
for (x, y) in LAMPS:
    zb = PLZ + (0.5 if (-21.0 <= x <= -16.8 and -57 <= y <= -33) else 0)
    M.box(x - 0.08, x + 0.08, y - 0.08, y + 0.08, zb, PLZ + 3.8, 'pole', skip=('B',))
    M.sphere((x, y, PLZ + 4.05), 0.28, 'lamp', rings=3, segs=6)
# ---- 5. into a Blender mesh, turned to the map: texture positions and painted light --------
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
keys = list(MATS)
for pts, mat in M.faces:
    vs = [bm.verts.new((*world(p.x, p.y), p.z)) for p in pts]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        continue
    f.material_index = keys.index(mat)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bm.normal_update()
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
for f in bm.faces:
    tile = MATS[keys[f.material_index]][0]
    if tile not in TILE:
        for l in f.loops:
            l[uvl].uv = (0.5, 0.5)
        continue
    tw, th = TILE[tile]
    n = f.normal
    if abs(n.z) > 0.97:
        tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        tx = Z.cross(n).normalized()
        ty = n.cross(tx).normalized()
    for l in f.loops:
        p = l.vert.co
        l[uvl].uv = (p.dot(tx) / tw, p.dot(ty) / th)

tree = BVHTree.FromBMesh(bm)
col = bm.loops.layers.float_color.new('Col')
DIRS = []
for i in range(24):
    zc = 1 - (i + 0.5) / 24
    r = math.sqrt(1 - zc * zc)
    ang = i * 2.39996
    DIRS.append(Vector((r * math.cos(ang), r * math.sin(ang), zc)))
HI = 14.0


def occlusion(p, n):
    t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
    t2 = n.cross(t1)
    hits = 0
    for d in DIRS:
        w = t1 * d.x + t2 * d.y + n * d.z
        if w.z < -0.2 and p.z < ground(p.x, p.y) + 0.5:
            hits += 1
            continue
        loc, *_ = tree.ray_cast(p + n * 0.05, w, 6.0)
        if loc is not None:
            hits += 1
    return 1 - hits / len(DIRS)


cache = {}
for f in bm.faces:
    kind = keys[f.material_index]
    tile = MATS[kind][0]
    for l in f.loops:
        p = l.vert.co
        if tile == 'lamp':
            l[col] = (1, 1, 1, 1)
            continue
        key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
        if key not in cache:
            cache[key] = occlusion(p, f.normal)
        ao = cache[key]
        h = min(max((p.z - ground(p.x, p.y)) / HI, 0), 1)   # height over the ground there
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roofs
            s = max(s, 0.8)
        light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
        shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
        c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
        wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
        tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
        c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
        if tile in ('brick', 'stone') and p.z < ground(p.x, p.y) + 1.2 and f.normal.z < 0.5:   # damp at the foot of the walls
            dd = min(max(1 - (p.z - ground(p.x, p.y)) / 1.2, 0), 1)
            c = Vector((c.x * (1 - 0.2 * dd), c.y * (1 - 0.12 * dd), c.z * (1 - 0.2 * dd)))
        if tile == 'glass':
            c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
        l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

me = bpy.data.meshes.new(STEM)
bm.to_mesh(me)
bm.free()
for i, k in enumerate(keys):
    tile, colour = MATS[k]
    if tile == 'lamp':
        m = bpy.data.materials.new(f'{STEM}_{i}_lamp')
    else:
        m = bpy.data.materials.new(f'{STEM}_{i}_paint_{tile}')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
obj = bpy.data.objects.new(STEM, me)
bpy.context.scene.collection.objects.link(obj)
me.color_attributes.active_color = me.color_attributes['Col']
me.calc_loop_triangles()
by = {}
for tri in me.loop_triangles:
    k = keys[tri.material_index]
    by[k] = by.get(k, 0) + 1
print('BY MATERIAL', by)
print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))

# Keep the build script inside the .blend, as the other landmarks do.
txt = bpy.data.texts.new(f'{STEM}_build.py')
txt.write(open(__file__).read())
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_normals=False, export_texcoords=True,
                          export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                          export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')
