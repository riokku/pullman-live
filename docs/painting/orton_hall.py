# Builds Orton Hall for Pullman Live, remade from photos (decision 0110): its true shape, painted
# in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# photos of it and of a detailed model of it shown in WSU's magazine. It is the tall
# residence tower of 1964 on the south side of campus, a long slab running north and south:
#   - a white concrete frame, with a white fin standing out between every column of windows
#     from the ground to the roof, and plain white end walls;
#   - in every column, a window on each floor over a sloping cream panel;
#   - on its west front, the lift and stair stack standing out a little, with a dark column of
#     brown panels and glass up its middle, over the entrance and its ORTON HALL canopy;
#   - a full-height stair tower at its south end, a low block at its north end, and a
#     two-tier plant room on its flat roof.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I orton_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Orton Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/orton_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'orton_hall'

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
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'white': ('trim', (0.8, 0.79, 0.75)),             # the white concrete frame and end walls
    'fin': ('trim', (0.86, 0.85, 0.82)),              # the fins, a touch brighter
    'tan': ('trim', (0.7, 0.6, 0.42)),                # the sloping cream panels under the windows
    'brown': ('trim', (0.3, 0.15, 0.08)),             # the dark panels up the west stack
    'base': ('stone', (0.55, 0.53, 0.49)),            # the ground floor's foot
    'roof': ('flat_roof', (0.42, 0.43, 0.44)),        # the flat roofs
    'fascia': ('trim', (0.16, 0.16, 0.17)),           # the canopy's dark edge
    'letters': ('trim', (0.9, 0.89, 0.85)),           # its letters
    'post': ('iron', (0.1, 0.1, 0.11)),               # lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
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
# ---- 1. the plan (OpenStreetMap's outline, split where the survey's heights change) -----------------
SLAB = [(-6.24, 30.41), (-6.04, 11.01), (-7.34, 11.01), (-7.24, -4.29), (-5.64, -4.29), (-5.44, -24.69),
        (-0.44, -24.59), (3.16, -25.59), (6.96, -25.49), (6.96, -22.79), (9.56, -22.79), (9.06, 30.51),
        (1.96, 30.41), (-2.04, 30.51)]
STAIR = [(-0.44, -30.09), (3.26, -30.09), (3.16, -25.59), (-0.44, -24.59)]
NBLOCK = [(-2.04, 30.51), (1.96, 30.41), (1.96, 35.41), (-2.04, 35.41)]
GL = 0.7                          # the ground round the tower, over the seat
ROOF = GL + 35.7                  # the slab's roof, from the lidar survey
STAIR_TOP, NBLOCK_TOP = GL + 34.4, GL + 10.9
PH1, PH2 = GL + 39.0, GL + 41.4   # the two tiers of the plant room
G_TOP = GL + 3.9                  # the ground floor
STOREY = 2.65
FLOORS = [G_TOP + STOREY * k for k in range(12)]   # twelve floors of rooms above it
WEST_N, BUMP, WEST_S, EAST = 0, 2, 4, 10           # the long sides
STACK = (5.1, 10.2)               # the dark column up the stack, along the bump's front


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(SLAB) > 0 and area(STAIR) > 0 and area(NBLOCK) > 0


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def foot(p):
    return ground(*p) - 0.6


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None, out=0.0):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 6.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n, out), side.at(s0 + (s1 - s0) * (i + 1) / n, out)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def coping(side, z_top, z_roof):
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.4), (*b, z_top - 0.4), (*b, z_top), (*a, z_top), 'fin')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'fin')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), 'white')


def column(side, s0, s1, dark=False):
    """One column of rooms from s0 to s1: on every floor a window over a sloping cream panel (or, up
    the stack, a brown panel and glass), and the ground floor's glass."""
    for zf in FLOORS:
        a0, b0 = side.at(s0, 0.32), side.at(s1, 0.32)
        a1, b1 = side.at(s0, 0.06), side.at(s1, 0.06)
        if dark:
            M.quad((*a1, zf), (*b1, zf), (*b1, zf + 1.0), (*a1, zf + 1.0), 'brown')
        else:
            M.quad((*a0, zf), (*b0, zf), (*b1, zf + 1.0), (*a1, zf + 1.0), 'tan')
            M.quad((*a1, zf), (*b1, zf), (*b0, zf), (*a0, zf), 'tan')
        ga, gb = side.at(s0 + 0.12, 0.04), side.at(s1 - 0.12, 0.04)
        M.quad((*ga, zf + 1.05), (*gb, zf + 1.05), (*gb, zf + STOREY - 0.12), (*ga, zf + STOREY - 0.12), lit())


def fin(side, s, z0, z1, w=0.3, out=0.6):
    pier(side, s, w, out, z0, z1, 'fin')


SIDES = [Side(SLAB[i], SLAB[(i + 1) % len(SLAB)]) for i in range(len(SLAB))]

# ---- 2. the slab ---------------------------------------------------------------------------------------
for i, sd in enumerate(SIDES):
    if i == 6:               # behind the stair tower
        piece_wall(sd, lambda p: STAIR_TOP, ROOF, 'white')
        coping(sd, ROOF + 0.5, ROOF)
        continue
    z_from = (lambda p: NBLOCK_TOP) if i == 12 else foot
    piece_wall(sd, z_from, ROOF, 'white')
    coping(sd, ROOF + 0.5, ROOF)
    if i not in (WEST_N, BUMP, WEST_S, EAST):
        continue             # the end walls are plain white
    # where the columns of rooms go along this side
    if i == BUMP:
        spans = [(1.0, STACK[0], False), (STACK[0], STACK[1], True), (STACK[1], sd.L - 1.0, False)]
        cols = []
        for s0, s1, dk in spans:
            n = 1 if dk else max(1, round((s1 - s0) / 3.6))
            cols += [(s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n, dk) for k in range(n)]
    else:
        n = max(1, round((sd.L - 0.8) / 3.6))
        w = (sd.L - 0.8) / n
        cols = [(0.4 + w * k, 0.4 + w * (k + 1), False) for k in range(n)]
    for s0, s1, dk in cols:
        column(sd, s0 + 0.15, s1 - 0.15, dk)
        g = ground(*sd.at((s0 + s1) / 2))
        ga, gb = sd.at(s0 + 0.3, 0.03), sd.at(s1 - 0.3, 0.03)
        M.quad((*ga, g + 0.4), (*gb, g + 0.4), (*gb, G_TOP - 0.5), (*ga, G_TOP - 0.5), 'door' if dk else lit())
    edges = sorted({round(c[0], 3) for c in cols} | {round(c[1], 3) for c in cols})
    for s in edges:
        wide = i == BUMP and (abs(s - STACK[0]) < 0.01 or abs(s - STACK[1]) < 0.01)
        fin(sd, s, foot(sd.at(s)), ROOF + 0.5, w=0.7 if wide else 0.3, out=0.8 if wide else 0.6)
    band(sd.a, sd.b, G_TOP - 0.45, G_TOP, 0.12, 'white', ends=False)
    n = max(1, int(math.ceil(sd.L / 6.0)))
    for k in range(n):       # the pale foot
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        p, q = sd.at(s0, 0.05), sd.at(s1, 0.05)
        gp, gq = ground(*sd.at(s0)), ground(*sd.at(s1))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, gq + 0.4), (*p, gp + 0.4), 'base')

# ---- 3. the stair tower, the north block and the roofs ---------------------------------------------------
for pts, top in ((STAIR, STAIR_TOP), (NBLOCK, NBLOCK_TOP)):
    for k in range(4):
        sd = Side(pts[k], pts[(k + 1) % 4])
        if (pts, k) == (STAIR, 2) or (pts, k) == (NBLOCK, 0):
            continue         # against the slab
        piece_wall(sd, foot, top, 'white')
        coping(sd, top + 0.4, top)
        if pts is STAIR and k == 0:      # a slot of glass up the stair
            ga, gb = sd.at(sd.L / 2 - 0.5, 0.04), sd.at(sd.L / 2 + 0.5, 0.04)
            M.quad((*ga, G_TOP), (*gb, G_TOP), (*gb, top - 1.5), (*ga, top - 1.5), 'glass')
        if pts is NBLOCK and k in (1, 3):
            for zf in (GL + 1.2, GL + 4.8, GL + 8.0):
                ga, gb = sd.at(1.2, 0.04), sd.at(sd.L - 1.2, 0.04)
                M.quad((*ga, zf), (*gb, zf), (*gb, zf + 1.8), (*ga, zf + 1.8), lit())
    flat(pts, top, 'roof')
flat(SLAB, ROOF, 'roof')
M.box(-6.0, 5.6, -4.0, 10.6, ROOF, PH1, 'white', skip=('B',))          # the plant room, as surveyed
M.box(-5.6, 5.4, -0.2, 4.4, PH1, PH2, 'white', skip=('B',))
for z in (ROOF + 1.0, ROOF + 1.8):                                   # its louvres, on its ends
    M.quad((-5.2, -4.03, z), (4.8, -4.03, z), (4.8, -4.03, z + 0.5), (-5.2, -4.03, z + 0.5), 'fascia')
    M.quad((4.8, 10.63, z), (-5.2, 10.63, z), (-5.2, 10.63, z + 0.5), (4.8, 10.63, z + 0.5), 'fascia')

# ---- 4. the entrance canopy under the stack, with ORTON HALL on its edge -----------------------------------
FONT = {
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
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


bump = SIDES[BUMP]
c0, c1, depth = STACK[0] - 1.6, STACK[1] + 1.6, 4.0
zc = G_TOP - 0.35
ga = ground(*bump.at((c0 + c1) / 2, depth))
A, B = bump.at(c0, depth), bump.at(c1, depth)
a, b = bump.at(c0, 0.8), bump.at(c1, 0.8)
M.quad((*a, zc), (*b, zc), (*B, zc), (*A, zc), 'white')                    # its top
M.quad((*A, zc - 0.55), (*B, zc - 0.55), (*b, zc - 0.55), (*a, zc - 0.55), 'white')   # its underside
wall(A, B, zc - 0.55, zc, 'fascia')
wall(a, A, zc - 0.55, zc, 'fascia')
wall(B, b, zc - 0.55, zc, 'fascia')
for s in (c0 + 0.4, c1 - 0.4):            # two posts
    p = bump.at(s, depth - 0.4)
    M.box(p.x - 0.12, p.x + 0.12, p.y - 0.12, p.y + 0.12, ground(*p) - 0.3, zc - 0.55, 'white', skip=('T', 'B'))
TEXT = 'ORTON HALL'
U = 0.07
length = sum(U * 3 if ch == ' ' else U * 6 for ch in TEXT) - U
st = (c0 + c1) / 2 - length / 2
zt = zc - 0.55 + (0.55 - 7 * U) / 2 + 7 * U
for ch in TEXT:
    if ch == ' ':
        st += U * 3
        continue
    for q0, q1, r0, r1 in glyph_rects(ch):
        p0, p1 = bump.at(st + q0 * U, depth + 0.02), bump.at(st + q1 * U, depth + 0.02)
        M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), 'letters')
    st += U * 6

# ---- 5. lamps along the west walk -------------------------------------------------------------------------
for side, s in ((SIDES[WEST_N], 6.0), (SIDES[WEST_N], 14.0), (SIDES[WEST_S], 6.0), (SIDES[WEST_S], 14.0)):
    p = side.at(s, 5.5)
    g = ground(*p)
    M.box(p.x - 0.07, p.x + 0.07, p.y - 0.07, p.y + 0.07, g - 0.3, g + 3.6, 'post', skip=('B',))
    M.sphere((p.x, p.y, g + 3.85), 0.22, 'lamp')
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
HI = 15.0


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
