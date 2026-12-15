# Builds Bryan Hall for Pullman Live, remade from photos (decision 0087): its true shape and
# heights, painted in the storybook style.
#
# Measured from the 2024 lidar survey, which lines up with the OpenStreetMap outline here, and drawn
# from photos of the clock tower and of the long brick sides:
#   - two tall floors of red-orange brick over a raised basement, with a cream water table, groups of
#     tall white-framed windows between brick piers (square-headed below, round-headed above) and a
#     cream frieze under the eaves;
#   - a low green-grey hipped roof (eaves about 12.6 m, flat top about 16.8 m, as the survey shows),
#     reaching out wide over cream brackets, with its cream edge;
#   - the clock tower in the middle of the west side, about 36 m to its corner balls and 41 m to the
#     top of its flagpole: a brick shaft with battered corner piers and tall recessed arched panels,
#     a cream band on brackets, the clock stage with a white clock on each side (they glow at night,
#     as the real ones do), a cream cornice and a parapet with a ball on each corner;
#   - the gabled cream entrance canopy at the foot of the tower, another in the middle of the east
#     side, two more over the doors in the corners, and the low entrance block on the south side.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 3.2 degrees off
# north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and the lamps ('..._lamp': the clock faces and the canopy lights). No picture of
# its own.
#
# usage: python -I bryan_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Bryan Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/bryan_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'bryan_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 3.25 degrees ----------
TURN = math.atan2(3.4, 59.9)
CT, ST = math.cos(TURN), math.sin(TURN)


def world(u, v):
    return u * CT + v * ST, -u * ST + v * CT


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
    return ground(*world(u, v))


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.4, 0.09, 0.045)),           # the red-orange brick
    'brick_deep': ('brick', (0.27, 0.06, 0.032)),     # the tower's recessed panels
    'cream': ('trim', (0.93, 0.85, 0.66)),            # the cream bands, cornice, brackets and canopies
    'white': ('trim', (0.95, 0.94, 0.9)),             # the window frames and sills
    'stone': ('stone', (0.62, 0.55, 0.45)),           # the water table and the foot of the walls
    'slate': ('slate', (0.2, 0.25, 0.23)),            # the green-grey roof
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'iron': ('iron', (0.04, 0.04, 0.05)),             # the clock hands and marks, the flagpole
    'clock': ('lamp', (0.93, 0.92, 0.86)),            # the clock faces, lit at night
    'lamp': ('lamp', (0.95, 0.9, 0.75)),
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
RNG = random.Random(87)   # which windows stay dark at night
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


def ground_along(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))


# ---- the outline (in the hall's frame), and the low entrance block on the south ------------
OUTLINE = [(-21.35, 37.69), (-21.35, -22.31), (-15.24, -22.31), (-15.24, -24.77), (-3.1, -24.77), (-3.1, -21.8),
           (3.07, -21.8), (3.07, -16.72), (9.78, -16.72), (9.78, -2.72), (12.9, -2.72), (12.9, 18.32),
           (10.2, 18.32), (10.2, 32.33), (3.7, 32.33), (3.7, 37.69)]   # anticlockwise from the north-west corner
PORCH_V = -22.31                 # south of this is the low entrance block
TOP, PORCH_TOP = 12.3, 7.05      # wall tops (under the eaves)
EAVE, PITCH, ROOF_TOP = 12.6, 0.45, 16.8

# the floors: basement windows, the water table, the square-headed and round-headed windows
BASEMENT = (0.7, 1.8)
WATER_TABLE = (2.2, 2.6)
FLOOR1 = (3.2, 6.6)
FLOOR2 = (7.8, 11.0)
FRIEZE = (11.55, TOP)

# the clock tower: its middle, half its width and its levels
TU, TV, TH = -18.65, 7.1, 4.0
SHAFT_TOP, BAND_TOP, STAGE_TOP, CORNICE_TOP, PARAPET_TOP = 25.0, 25.8, 31.6, 32.6, 34.0
CLOCK_Z, CLOCK_R = 28.7, 1.6
FLAG_TOP = 41.0
TOWER_SPAN = (TV - TH - 0.4, TV + TH + 0.4)   # along the west wall, no windows here

# the doors with gabled canopies: (corner of the outline the wall starts at, along it, width)
CANOPY_DOORS = [(10, 10.52, 2.4),   # the middle of the east side, as in the photos
                (7, 3.35, 2.2),     # the south-east corner's door, facing south
                (13, 3.25, 2.0)]    # the north-east corner's door, facing north


def bays(side, s0, s1, z_top, floors=True, doors=()):
    """Brick piers and groups of tall white-framed windows between them, floor over floor."""
    L = s1 - s0
    if L < 2.0:
        return
    n = max(1, round(L / 5.6))
    bw = L / n
    for k in range(n + 1):
        s = s0 + k * bw
        s = min(max(s, s0 + 0.5), s1 - 0.5)
        pier(side, s, 1.0 if k in (0, n) else 0.8, 0.3, ZB, FRIEZE[0], 'brick')
    if not floors:
        return
    for k in range(n):
        b0, b1 = s0 + k * bw + 0.85, s0 + (k + 1) * bw - 0.85
        if b1 - b0 < 1.0:
            continue
        g = ground_along(side, b0, b1)
        door = any(b0 - 0.85 <= d <= b1 + 0.85 for d in doors)   # a canopy's door in this bay
        count = max(1, int((b1 - b0 + 0.3) / 1.25))
        ww = 0.92
        gap = (b1 - b0 - count * ww) / (count + 1)
        # the basement: two low windows, where the ground leaves room
        if g < BASEMENT[0] - 0.3 and not door:
            for c in (0.3, 0.7):
                m = b0 + (b1 - b0) * c
                wall(side.at(m - 0.5, 0.04), side.at(m + 0.5, 0.04), BASEMENT[0], BASEMENT[1], lit())
        for z0, z1, round_head in ((FLOOR1[0], FLOOR1[1], False), (FLOOR2[0], FLOOR2[1], True)):
            if z1 > z_top - 0.4 or g > z0 - 0.3 or (door and not round_head):
                continue
            fa, fb = b0 + gap - 0.18, b1 - gap + 0.18
            wall(side.at(fa, 0.05), side.at(fb, 0.05), z0 - 0.15, z1 + 0.15, 'white')   # the frame
            band(side.at(fa - 0.1), side.at(fb + 0.1), z0 - 0.33, z0 - 0.15, 0.14, 'white')  # the sill
            for c in range(count):
                w0 = b0 + gap + c * (ww + gap)
                if round_head:
                    arched(side, w0, w0 + ww, z0, z1, 0.09, lit())
                else:
                    wall(side.at(w0, 0.09), side.at(w0 + ww, 0.09), z0, z1, lit())


# ---- 1. the walls, run by run ---------------------------------------------------------------
def in_porch(p):
    return p.y < PORCH_V - 0.05


for k in range(len(OUTLINE)):
    side = Side(OUTLINE[k], OUTLINE[(k + 1) % len(OUTLINE)])
    if side.L < 0.1:
        continue
    porch = in_porch(side.at(side.L / 2, -0.3))
    top = PORCH_TOP if porch else TOP
    # the main wall's stretch behind the porch, and the tower on the west side, have no windows
    spans = [(0.0, side.L)]
    if side.n.x < -0.9 and not porch:
        s_t0, s_t1 = side.a.y - TOWER_SPAN[1], side.a.y - TOWER_SPAN[0]   # the side runs north to south
        spans = [(0.0, s_t0), (s_t1, side.L)]
    wall(side.a, side.b, ZB, top, 'brick')
    # the foot of the walls, stepping with the ground, and the cream water table
    m = max(1, int(side.L / 6.0))
    for q in range(m):
        q0, q1 = side.L * q / m, side.L * (q + 1) / m
        g = ground_along(side, q0, q1)
        wall(side.at(q0, 0.03), side.at(q1, 0.03), ZB, g + 0.45, 'stone')
    band(side.a, side.b, WATER_TABLE[0], WATER_TABLE[1], 0.12, 'stone', ends=False)
    if porch:
        band(side.a, side.b, top - 0.6, top, 0.15, 'cream', ends=False)
        if side.L > 6:   # the porch front: its doors and a window either side
            c = side.L / 2
            g = ground_along(side, c - 1.4, c + 1.4)
            wall(side.at(c - 1.6, 0.05), side.at(c + 1.6, 0.05), g, g + 3.4, 'cream')
            wall(side.at(c - 1.25, 0.09), side.at(c + 1.25, 0.09), g + 0.15, g + 3.0, 'door')
            band(side.at(c - 1.8), side.at(c + 1.8), g + 3.4, g + 3.7, 0.25, 'cream')
            for s in (2.3, side.L - 2.3):
                wall(side.at(s - 1.0, 0.05), side.at(s + 1.0, 0.05), FLOOR1[0] - 0.15, 5.65, 'white')
                for d in (-0.5, 0.5):
                    wall(side.at(s + d - 0.4, 0.09), side.at(s + d + 0.4, 0.09), FLOOR1[0], 5.5, lit())
        continue
    band(side.a, side.b, FRIEZE[0], FRIEZE[1], 0.15, 'cream', ends=False)
    doors = [c[1] for c in CANOPY_DOORS if c[0] == k]
    for s0, s1 in spans:
        if s1 - s0 > 0.5:
            bays(side, s0, s1, top, doors=doors)
    # the brackets under the eaves
    nb = max(1, int(side.L / 2.4))
    for q in range(nb):
        c = side.at((q + 0.5) * side.L / nb)
        f = side.n
        p0, p1 = c - side.t * 0.11, c + side.t * 0.11
        P0, P1 = p0 + f * 0.95, p1 + f * 0.95
        z0, z1 = TOP - 0.55, EAVE - 0.34
        M.quad((*P0, z1 - 0.15), (*P1, z1 - 0.15), (*P1, z1), (*P0, z1), 'cream')   # the end
        M.quad((*p0, z0), (*P0, z1 - 0.15), (*P0, z1), (*p0, z1), 'cream')          # the sides
        M.quad((*P1, z1 - 0.15), (*p1, z0), (*p1, z1), (*P1, z1), 'cream')
        M.quad((*p0, z0), (*p1, z0), (*P1, z1 - 0.15), (*P0, z1 - 0.15), 'cream')   # the underside


# ---- 2. the roofs: low hips with flat tops, reaching out over the walls -----------------------
def hip(u0, u1, v0, v1, eave, top, out, lift=0.0):
    """A hipped roof over the box u0..u1, v0..v1 with eaves `out` metres beyond it: its slopes,
    flat top (or ridge), cream edge and the underside of the eaves."""
    U0, U1, V0, V1 = u0 - out, u1 + out, v0 - out, v1 + out
    d = min((top - eave) / PITCH, (U1 - U0) / 2 - 0.01, (V1 - V0) / 2 - 0.01)
    zt = eave + d * PITCH + lift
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
    zf = ze - 0.36   # the cream edge and the underside of the eaves
    for p, q in ((a, b), (b, c), (c, e), (e, a)):
        M.quad((*p, zf), (*q, zf), (*q, ze), (*p, ze), 'cream')
    M.poly([(*e, zf), (*c, zf), (*b, zf), (*a, zf)], 'cream')
    return zt


hip(-21.35, 9.78, -16.72, 32.33, EAVE, ROOF_TOP, 1.2)
hip(-21.35, 3.07, -22.31, 7.0, EAVE, ROOF_TOP, 1.2, lift=0.02)     # the west side, past the notches
hip(-21.35, 3.7, 7.0, 37.69, EAVE, ROOF_TOP, 1.2, lift=0.03)
hip(9.78, 12.9, -2.72, 18.32, EAVE, ROOF_TOP, 1.2, lift=-0.01)          # the east bay
hip(-15.24, -3.1, -24.77, -22.31, PORCH_TOP + 0.35, PORCH_TOP + 2.0, 0.8)   # the porch
# skylights on the flat top
for u0, v0, w, d in ((-9.0, -6.0, 3.0, 2.2), (-9.0, 14.0, 3.0, 2.2), (-3.0, 4.0, 2.4, 4.0), (-6.0, 24.0, 2.6, 2.0)):
    M.box(u0, u0 + w, v0, v0 + d, ROOF_TOP, ROOF_TOP + 0.6, 'cream', skip=('B', 'T'))
    M.box(u0 + 0.1, u0 + w - 0.1, v0 + 0.1, v0 + d - 0.1, ROOF_TOP + 0.6, ROOF_TOP + 0.75, 'glass', skip=('B',))


# ---- 3. the clock tower --------------------------------------------------------------------
T0, T1, V0_, V1_ = TU - TH, TU + TH, TV - TH, TV + TH
g_t = min(ground_l(T0, V0_), ground_l(T0, V1_), ground_l(T1, V0_), ground_l(T1, V1_))
TS = [Side((T0, V1_), (T0, V0_)), Side((T0, V0_), (T1, V0_)), Side((T1, V0_), (T1, V1_)), Side((T1, V1_), (T0, V1_))]
CORE = 0.25   # the recessed panels sit this far back from the piers
for side in TS:
    a, b = side.at(0, -CORE), side.at(side.L, -CORE)
    wall(a, b, ZB, SHAFT_TOP, 'brick_deep')
    # the middle piers, and the arched heads of the three tall panels
    for s in (side.L / 2 - 1.0, side.L / 2 + 1.0):
        p0, p1 = side.at(s - 0.3, -CORE), side.at(s + 0.3, -CORE)
        P0, P1 = side.at(s - 0.3), side.at(s + 0.3)
        wall(P0, P1, ZB, SHAFT_TOP, 'brick')
        wall(p0, P0, ZB, SHAFT_TOP, 'brick')
        wall(P1, p1, ZB, SHAFT_TOP, 'brick')
    for c in (side.L / 2 - 2.0, side.L / 2, side.L / 2 + 2.0):
        r = 0.7
        zc = SHAFT_TOP - 1.6
        pts = [(*side.at(c + r), SHAFT_TOP), (*side.at(c - r), SHAFT_TOP), (*side.at(c - r), zc)]
        for q in range(1, 4):
            ang = math.pi - math.pi * q / 4
            pts.append((*side.at(c + r * math.cos(ang)), zc + r * math.sin(ang)))
        pts.append((*side.at(c + r), zc))
        M.poly(pts, 'brick')   # the brick over the arch
        for q in range(4):   # the arch's underside
            a0 = math.pi - math.pi * q / 4
            a1 = math.pi - math.pi * (q + 1) / 4
            s0_, z0_ = c + r * math.cos(a0), zc + r * math.sin(a0)
            s1_, z1_ = c + r * math.cos(a1), zc + r * math.sin(a1)
            M.quad((*side.at(s0_, -CORE), z0_), (*side.at(s1_, -CORE), z1_), (*side.at(s1_), z1_), (*side.at(s0_), z0_), 'brick')
    # small windows up the middle panel, on the sides that show over the roof or the lawn
    if side.n.x < 0.5:
        for z0 in (8.5, 14.5, 19.5):
            if side.n.x > -0.5 and z0 < ROOF_TOP:
                continue
            c = side.L / 2
            wall(side.at(c - 0.4, -CORE + 0.04), side.at(c + 0.4, -CORE + 0.04), z0, z0 + 2.0, lit())
            band(side.at(c - 0.5, -CORE), side.at(c + 0.5, -CORE), z0 - 0.18, z0, 0.12, 'cream')
# the battered corner piers: wide at the foot, drawn in to the shaft above
P = 1.3
for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
    cu, cv = TU + su * TH, TV + sv * TH
    u0, u1 = sorted((cu, cu - su * P))
    v0, v1 = sorted((cv, cv - sv * P))
    bat = 0.4
    bu0, bu1 = (u0 - bat, u1) if su < 0 else (u0, u1 + bat)
    bv0, bv1 = (v0 - bat, v1) if sv < 0 else (v0, v1 + bat)
    # the foot, leaning in to the shaft by 6 m up
    lo = [(bu0, bv0), (bu1, bv0), (bu1, bv1), (bu0, bv1)]
    hi = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    for k in range(4):
        a, c = lo[k], lo[(k + 1) % 4]
        ta, tc = hi[k], hi[(k + 1) % 4]
        M.quad((*a, ZB), (*c, ZB), (*tc, g_t + 6.0), (*ta, g_t + 6.0), 'brick')
    M.box(u0, u1, v0, v1, g_t + 6.0, SHAFT_TOP, 'brick', skip=('B', 'T'))
# the stone foot and the water table round the tower
for side in TS:
    wall(side.at(-0.45, 0.45), side.at(side.L + 0.45, 0.45), ZB, g_t + 0.6, 'stone')
    band(side.at(-0.45, 0.45), side.at(side.L + 0.45, 0.45), WATER_TABLE[0], WATER_TABLE[1], 0.12, 'stone', ends=False)
# the cream band on its brackets
M.box(T0 - 0.35, T1 + 0.35, V0_ - 0.35, V1_ + 0.35, SHAFT_TOP, BAND_TOP, 'cream')
for side in TS:
    for s in (0.5, side.L / 2 - 1.0, side.L / 2 + 1.0, side.L - 0.5):
        p0, p1 = side.at(s - 0.25), side.at(s + 0.25)
        P0, P1 = side.at(s - 0.25, 0.32), side.at(s + 0.25, 0.32)
        zb = SHAFT_TOP - 1.1
        M.quad((*P0, zb + 0.5), (*P1, zb + 0.5), (*P1, SHAFT_TOP), (*P0, SHAFT_TOP), 'cream')
        M.quad((*p0, zb), (*P0, zb + 0.5), (*P0, SHAFT_TOP), (*p0, SHAFT_TOP), 'cream')
        M.quad((*P1, zb + 0.5), (*p1, zb), (*p1, SHAFT_TOP), (*P1, SHAFT_TOP), 'cream')
        M.quad((*p0, zb), (*p1, zb), (*P1, zb + 0.5), (*P0, zb + 0.5), 'cream')
# the clock stage: brick between cream corner pilasters, a white clock on each side
SH = TH - 0.1
M.box(TU - SH, TU + SH, TV - SH, TV + SH, BAND_TOP, STAGE_TOP, 'brick', skip=('B', 'T'))
for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
    cu, cv = TU + su * (SH + 0.05), TV + sv * (SH + 0.05)
    M.box(cu - 0.4, cu + 0.4, cv - 0.4, cv + 0.4, BAND_TOP, STAGE_TOP, 'cream', skip=('B', 'T'))


def disc(c, n, r, z, out, mat, sides):
    """A round plate standing `out` proud of a wall facing n, its middle at (c, z)."""
    t = Vector((-n.y, n.x))
    ring = [(c + t * (r * math.cos(2 * math.pi * k / sides)), z + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    front = [(*(p + n * out), zz) for p, zz in ring]
    M.poly(front, mat)
    for k in range(sides):
        (p, zp), (q, zq) = ring[k], ring[(k + 1) % sides]
        M.quad((*p, zp), (*q, zq), (*(q + n * out), zq), (*(p + n * out), zp), mat)


def flat(c, n, along0, along1, z0, z1, out, mat):
    """A flat strip on a wall facing n: from along0 to along1 across it, z0 to z1 up it."""
    t = Vector((-n.y, n.x))
    a, b = c + t * along0 + n * out, c + t * along1 + n * out
    M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), mat)


for side in TS:
    n = side.n
    c = side.at(side.L / 2, -0.1)   # the stage's face
    disc(c, n, CLOCK_R + 0.35, CLOCK_Z, 0.12, 'cream', 16)
    disc(c, n, CLOCK_R, CLOCK_Z, 0.2, 'clock', 16)
    t = Vector((-n.y, n.x))
    for k in range(12):   # the hour marks
        a = 2 * math.pi * k / 12
        r0, r1 = CLOCK_R * (0.72 if k % 3 == 0 else 0.8), CLOCK_R * 0.92
        w = 0.07 if k % 3 == 0 else 0.045
        d = Vector((math.cos(a), math.sin(a)))
        side_v = Vector((-d.y, d.x)) * w
        p = lambda rr, sw: (*(c + n * 0.215 + t * (d.x * rr + side_v.x * sw)), CLOCK_Z + d.y * rr + side_v.y * sw)
        M.quad(p(r0, -1), p(r1, -1), p(r1, 1), p(r0, 1), 'iron')
    for ang, length, w in ((math.radians(150), 0.55, 0.09), (math.radians(78), 0.85, 0.06)):   # ten past ten... nearly
        d = Vector((math.cos(ang), math.sin(ang)))
        side_v = Vector((-d.y, d.x)) * w
        p = lambda rr, sw: (*(c + n * 0.23 + t * (d.x * rr + side_v.x * sw)), CLOCK_Z + d.y * rr + side_v.y * sw)
        M.quad(p(-0.12, -1), p(length, -1), p(length, 1), p(-0.12, 1), 'iron')
# the cream cornice in two steps, the parapet and its corner balls, the flagpole
M.box(TU - TH - 0.3, TU + TH + 0.3, TV - TH - 0.3, TV + TH + 0.3, STAGE_TOP, STAGE_TOP + 0.35, 'cream', skip=('T',))
M.box(TU - TH - 0.65, TU + TH + 0.65, TV - TH - 0.65, TV + TH + 0.65, STAGE_TOP + 0.35, CORNICE_TOP, 'cream')
PH = TH + 0.3
for side in [Side((TU - PH, TV + PH), (TU - PH, TV - PH)), Side((TU - PH, TV - PH), (TU + PH, TV - PH)),
             Side((TU + PH, TV - PH), (TU + PH, TV + PH)), Side((TU + PH, TV + PH), (TU - PH, TV + PH))]:
    wall(side.a, side.b, CORNICE_TOP, PARAPET_TOP, 'cream')
    wall(side.at(side.L, -0.3), side.at(0, -0.3), CORNICE_TOP, PARAPET_TOP, 'cream')
    M.quad((*side.a, PARAPET_TOP), (*side.b, PARAPET_TOP), (*side.at(side.L, -0.3), PARAPET_TOP), (*side.at(0, -0.3), PARAPET_TOP), 'white')
    band(side.at(0.6), side.at(side.L - 0.6), PARAPET_TOP - 0.9, PARAPET_TOP - 0.75, 0.06, 'white', ends=False)
for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
    cu, cv = TU + su * (PH - 0.25), TV + sv * (PH - 0.25)
    M.box(cu - 0.45, cu + 0.45, cv - 0.45, cv + 0.45, CORNICE_TOP, PARAPET_TOP + 0.45, 'cream', skip=('B',))
    M.box(cu - 0.55, cu + 0.55, cv - 0.55, cv + 0.55, PARAPET_TOP + 0.45, PARAPET_TOP + 0.6, 'white', skip=())
    M.sphere((cu, cv, PARAPET_TOP + 1.05), 0.45, 'white')
for k in range(6):   # the flagpole
    a0, a1 = 2 * math.pi * k / 6, 2 * math.pi * (k + 1) / 6
    p0 = (TU + 0.09 * math.cos(a0), TV + 0.09 * math.sin(a0))
    p1 = (TU + 0.09 * math.cos(a1), TV + 0.09 * math.sin(a1))
    M.quad((*p0, CORNICE_TOP), (*p1, CORNICE_TOP), (*p1, FLAG_TOP), (*p0, FLAG_TOP), 'white')
M.sphere((TU, TV, FLAG_TOP + 0.1), 0.16, 'white')
M.poly([(TU - PH + 0.3, TV - PH + 0.3, CORNICE_TOP + 0.02), (TU + PH - 0.3, TV - PH + 0.3, CORNICE_TOP + 0.02),
        (TU + PH - 0.3, TV + PH - 0.3, CORNICE_TOP + 0.02), (TU - PH + 0.3, TV + PH - 0.3, CORNICE_TOP + 0.02)], 'slate')


# ---- 4. the gabled cream canopies over the doors ---------------------------------------------
def canopy(side, s, width, depth, z0, eave_h=3.3):
    """A Craftsman canopy: two cream posts, a beam, a gable with its own little roof, a door and
    a light under it."""
    h = width / 2 + 0.35
    ze = z0 + eave_h
    zr = ze + h * 0.62
    L0, L1 = side.at(s - h), side.at(s + h)                        # at the wall
    F0, F1 = side.at(s - h, depth + 0.3), side.at(s + h, depth + 0.3)
    R0, R1 = side.at(s), side.at(s, depth + 0.3)
    M.quad((*F0, ze), (*R1, zr), (*R0, zr), (*L0, ze), 'slate')
    M.quad((*R0, zr), (*R1, zr), (*F1, ze), (*L1, ze), 'slate')
    M.quad((*L0, ze - 0.12), (*F0, ze - 0.12), (*R1, zr - 0.12), (*R0, zr - 0.12), 'cream')   # its underside
    M.quad((*L1, ze - 0.12), (*F1, ze - 0.12), (*R1, zr - 0.12), (*R0, zr - 0.12), 'cream')
    for a, za, b, zb in ((F0, ze, R1, zr), (R1, zr, F1, ze)):   # the bargeboards
        M.quad((*a, za - 0.25), (*b, zb - 0.25), (*b, zb + 0.02), (*a, za + 0.02), 'cream')
    G0, G1, GR = side.at(s - h + 0.2, depth + 0.15), side.at(s + h - 0.2, depth + 0.15), side.at(s, depth + 0.15)
    M.poly([(*G0, ze), (*G1, ze), (*GR, zr - 0.15)], 'cream')                                  # the gable
    band(side.at(s - h + 0.1, depth - 0.1), side.at(s + h - 0.1, depth - 0.1), ze - 0.45, ze, 0.25, 'cream')  # the beam
    for e in (-1, 1):
        p = side.at(s + e * (h - 0.35), depth - 0.05)
        M.box(p.x - 0.17, p.x + 0.17, p.y - 0.17, p.y + 0.17, z0, ze - 0.45, 'cream', skip=('B', 'T'))
    wall(side.at(s - width / 2 - 0.15, 0.03), side.at(s + width / 2 + 0.15, 0.03), z0, z0 + 2.95, 'white')
    wall(side.at(s - width / 2, 0.06), side.at(s + width / 2, 0.06), z0, z0 + 2.8, 'door')
    c = side.at(s, depth / 2)
    M.box(c.x - 0.18, c.x + 0.18, c.y - 0.18, c.y + 0.18, zr - 0.6, zr - 0.3, 'lamp', skip=('T',))
    st0, st1 = side.at(s - width / 2 - 0.6, 0.0), side.at(s + width / 2 + 0.6, 0.0)   # the step
    band(st0, st1, ZB, z0 + 0.15, depth - 0.2, 'stone')


west = Side((TU - TH, TV + TH), (TU - TH, TV - TH))
canopy(west, TH, 2.2, 2.6, ground_l(TU - TH - 1, TV) + 0.15, eave_h=3.6)
for k, s, w in CANOPY_DOORS:
    sd = Side(OUTLINE[k], OUTLINE[(k + 1) % len(OUTLINE)])
    canopy(sd, s, w, 1.9, ground_along(sd, s - 1.5, s + 1.5) + 0.15)

# the main wall behind the porch, over its roof, and the short piece where the porch meets it
back = Side((-15.24, PORCH_V), (-3.1, PORCH_V))
wall(back.a, back.b, PORCH_TOP - 0.5, TOP, 'brick')
band(back.a, back.b, FRIEZE[0], FRIEZE[1], 0.15, 'cream', ends=False)
wall(Vector((-3.1, PORCH_V)), Vector((-3.1, -21.8)), ZB, TOP, 'brick')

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
