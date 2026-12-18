# Builds WSU Health & Wellness Services (Cougar Health Services) for Pullman Live, remade from
# photos (decision 0111): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos of its entrances. It stands on Northeast Stadium Way between The Spark and
# Stephenson North, on ground that climbs about 5 m from south to north:
#   - red brick walls with brick piers standing out between the columns of windows, the windows
#     set in dark frames with stone sills, and a brick band under the parapet;
#   - two entrances on its east side, each with a grey canopy and a WSU crimson column: NORTH,
#     a short canopy over the doors, and SOUTH, a long canopy over the drive on two columns;
#   - a lower block on its west side, a low wing to the north-east, a small entrance on the
#     west, a plant room on its flat roof, and two lamps by the drive.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I wsu_health_wellness.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "WSU Health & Wellness Services" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wsu_health_wellness.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'wsu_health_wellness'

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
    'brick': ('brick', (0.4, 0.1, 0.07)),             # the red brick
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot, sills
    'canopy': ('trim', (0.6, 0.61, 0.6)),             # the grey canopies
    'soffit': ('trim', (0.72, 0.72, 0.7)),            # their undersides
    'crimson': ('trim', (0.31, 0.015, 0.033)),        # WSU crimson: the columns and the letters
    'coping': ('trim', (0.55, 0.55, 0.53)),           # the parapet's capping
    'frame': ('trim', (0.08, 0.08, 0.09)),            # window frames
    'metal': ('siding', (0.5, 0.51, 0.52)),           # the plant room's cladding
    'louvre': ('trim', (0.2, 0.21, 0.22)),            # its louvres
    'roof': ('flat_roof', (0.55, 0.55, 0.54)),        # the flat roofs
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
MAIN = [(-14.31, -24.23), (-14.51, -27.53), (-11.71, -27.63), (-11.81, -30.73), (1.59, -31.33), (1.99, -23.13),
        (5.59, -23.33), (6.09, -13.43), (5.6, -3.0), (14.26, -3.0), (15.19, 16.97), (18.39, 16.87),
        (18.49, 20.57), (18.79, 28.27), (18.79, 30.07), (-22.21, 31.97), (-22.71, 21.07), (-20.01, 14.67),
        (-20.88, -3.0), (-14.0, -3.0)]
LOW = [(-21.91, -23.93), (-14.31, -24.23), (-14.0, -3.0), (-20.88, -3.0)]
WING = [(18.49, 20.57), (27.89, 20.17), (28.19, 27.87), (18.79, 28.27)]
ROOF, PARAPET = 15.6, 16.0          # the main block's roof, from the lidar survey
LOW_TOP, WING_TOP = 8.7, 9.6
PLANT = (-12.5, 9.5, -6.5, 16.5, 19.1)
FLOORS = [2.4, 6.6, 10.8]           # the ground climbs north, so the north side starts a floor up
BAY = 4.2
S_CANOPY = (5.85, 13.8, -13.3, -3.0, 5.2)    # the SOUTH canopy over the drive: x0, x1, y0, y1, top


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(MAIN) > 0 and area(LOW) > 0 and area(WING) > 0


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def foot(p):
    return ground(*p) - 0.6


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 5.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n), side.at(s0 + (s1 - s0) * (i + 1) / n)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def win(side, s0, s1, z0, z1):
    """A window: its dark frame, its glass and a stone sill."""
    fa, fb = side.at(s0 - 0.12, 0.03), side.at(s1 + 0.12, 0.03)
    M.quad((*fa, z0 - 0.12), (*fb, z0 - 0.12), (*fb, z1 + 0.12), (*fa, z1 + 0.12), 'frame')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())
    band(side.at(s0 - 0.15), side.at(s1 + 0.15), z0 - 0.3, z0 - 0.12, 0.1, 'concrete')


def parapet(side, z_top, z_roof):
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.15), (*b, z_top - 0.15), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), 'brick')


def pale_foot(side):
    n = max(1, int(math.ceil(side.L / 5.0)))
    for k in range(n):
        s0, s1 = side.L * k / n, side.L * (k + 1) / n
        p, q = side.at(s0, 0.06), side.at(s1, 0.06)
        gp, gq = ground(*side.at(s0)), ground(*side.at(s1))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, gq + 0.35), (*p, gp + 0.35), 'concrete')


def brick_block(pts, top, par, inner=(), floors=FLOORS, piers=True, skip_windows=(), above=None):
    """A brick block: walls following the ground, piers between the columns of windows, the windows on
    every floor that stands clear of the ground, a brick band under the parapet, and its flat roof."""
    sides = [Side(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    for i, sd in enumerate(sides):
        if i in inner:
            continue
        piece_wall(sd, foot, par - 0.15, 'brick')
        parapet(sd, par, top)
        pale_foot(sd)
        if sd.L < 2.5:
            continue
        band(sd.a, sd.b, par - 0.85, par - 0.6, 0.12, 'brick', ends=True)
        nb = max(1, round(sd.L / BAY))
        bw = sd.L / nb
        if piers and sd.L > 6:
            for k in range(nb + 1):
                s = min(max(k * bw, 0.4), sd.L - 0.4)
                pier(sd, s, 0.8, 0.3, foot(sd.at(s)), par - 0.6, 'brick')
        if i in skip_windows:
            continue
        for k in range(nb):
            m = (k + 0.5) * bw
            g = ground(*sd.at(m))
            w = min(1.7, bw - 1.6)
            for zf in floors:
                z0, z1 = zf + 1.0, min(zf + 3.0, top - 1.2)
                if z0 < max(g + 0.6, (above or {}).get(i, -99)) or z1 - z0 < 1.0:
                    continue
                win(sd, m - w / 2, m + w / 2, z0, z1)
    flat(pts, top, 'roof')
    return sides


# ---- 2. the blocks ---------------------------------------------------------------------------------------
MS = brick_block(MAIN, ROOF, PARAPET, skip_windows=(7, 8),
                 above={12: WING_TOP + 0.6, 18: LOW_TOP + 0.6, 19: LOW_TOP + 0.6})
brick_block(LOW, LOW_TOP, LOW_TOP + 0.4, inner=(1,), floors=[2.6])
brick_block(WING, WING_TOP, WING_TOP + 0.4, inner=(3,), floors=[6.2], piers=False)

# the plant room on the roof
x0, x1, y0, y1, zt = PLANT
M.box(x0, x1, y0, y1, ROOF, zt, 'metal', skip=('B',))
M.box(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, zt, zt + 0.2, 'coping', skip=('B',))
for z in (ROOF + 1.0, ROOF + 1.9):
    for (ax, ay), (bx, by) in (((x0 + 2, y0 - 0.02), (x1 - 2, y0 - 0.02)), ((x1 - 2, y1 + 0.02), (x0 + 2, y1 + 0.02))):
        M.quad((ax, ay, z), (bx, by, z), (bx, by, z + 0.6), (ax, ay, z + 0.6), 'louvre')

# ---- 3. the two east entrances, NORTH and SOUTH -----------------------------------------------------------
FONT = {
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
}


def glyph_rects(ch):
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


def letters(side, s_mid, out, z_mid, text, U=0.09):
    """Crimson block letters on a canopy's face, centred at s_mid."""
    length = sum(U * 6 for ch in text) - U
    st = s_mid - length / 2
    zt = z_mid + 3.5 * U
    for ch in text:
        for q0, q1, r0, r1 in glyph_rects(ch):
            p0, p1 = side.at(st + q0 * U, out), side.at(st + q1 * U, out)
            M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), 'crimson')
        st += U * 6


def canopy(side, s0, s1, depth, z_top, thick=1.0):
    """A grey canopy standing out from the wall: its face, ends, top and underside."""
    a, b = side.at(s0, 0.0), side.at(s1, 0.0)
    A, B = side.at(s0, depth), side.at(s1, depth)
    z0 = z_top - thick
    wall(A, B, z0, z_top, 'canopy')
    wall(a, A, z0, z_top, 'canopy')
    wall(B, b, z0, z_top, 'canopy')
    M.quad((*a, z_top), (*b, z_top), (*B, z_top), (*A, z_top), 'canopy')
    M.quad((*A, z0), (*B, z0), (*b, z0), (*a, z0), 'soffit')


def column(p, g, z1, w=0.9):
    M.box(p.x - w / 2, p.x + w / 2, p.y - w / 2, p.y + w / 2, g - 0.3, z1, 'crimson', skip=('B',))


# NORTH: a short canopy over the doors on the east wall, a tall crimson column at its south end
east = MS[9]
gN = ground(*east.at(5.0))
zN = max(gN, FLOORS[0]) + 3.6
M.quad((*east.at(3.4, 0.06), gN), (*east.at(6.6, 0.06), gN), (*east.at(6.6, 0.06), gN + 2.6), (*east.at(3.4, 0.06), gN + 2.6), 'door')
canopy(east, 2.6, 9.6, 2.2, zN)
letters(east, 6.1, 2.22, zN - 0.5, 'NORTH')
column(east.at(2.2, 0.9), gN, zN + 2.6)

# SOUTH: a long canopy over the drive on two crimson columns, its doors in the corner of the wall
x0, x1, y0, y1, zS = S_CANOPY
M.box(x0, x1, y0, y1, zS - 0.9, zS, 'canopy', skip=('B', 'W', 'N'))
M.poly([(x0, y1, zS - 0.9), (x1, y1, zS - 0.9), (x1, y0, zS - 0.9), (x0, y0, zS - 0.9)], 'soffit')
south_face = Side((x0, y0), (x1, y0))
letters(south_face, south_face.L * 0.55, 0.02, zS - 0.45, 'SOUTH')
for y in (y0 + 0.6, y1 - 0.6):
    p = Vector((x1 - 0.6, y))
    column(p, ground(*p), zS + 1.0)
corner = MS[7]                   # the recess's east-facing wall
gS = ground(*corner.at(corner.L / 2))
M.quad((*corner.at(corner.L / 2 - 1.6, 0.06), gS), (*corner.at(corner.L / 2 + 1.6, 0.06), gS),
       (*corner.at(corner.L / 2 + 1.6, 0.06), gS + 2.6), (*corner.at(corner.L / 2 - 1.6, 0.06), gS + 2.6), 'door')
win(corner, 1.0, corner.L / 2 - 2.2, gS + 1.0, gS + 2.8)
win(corner, corner.L / 2 + 2.2, corner.L - 1.0, gS + 1.0, gS + 2.8)
over = MS[8]                     # the wall facing south over the canopy
for k in range(2):
    m = over.L * (k + 0.5) / 2
    for zf in FLOORS[1:]:
        win(over, m - 0.85, m + 0.85, zf + 1.0, zf + 3.0)

# the small west entrance: a canopy on two crimson columns
west = MS[16]
gW = ground(*west.at(west.L / 2))
M.quad((*west.at(west.L / 2 - 1.5, 0.06), gW), (*west.at(west.L / 2 + 1.5, 0.06), gW),
       (*west.at(west.L / 2 + 1.5, 0.06), gW + 2.6), (*west.at(west.L / 2 - 1.5, 0.06), gW + 2.6), 'door')
canopy(west, 0.3, west.L - 0.3, 3.0, gW + 3.4, thick=0.7)
for s in (0.8, west.L - 0.8):
    column(west.at(s, 2.6), ground(*west.at(s, 2.6)), gW + 3.9, w=0.6)

# ---- 4. two lamps by the drive, clear of the signs --------------------------------------------------------------------------------
for p in (Vector((21.0, -19.0)), Vector((21.0, 16.0))):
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
HI = 16.0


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
