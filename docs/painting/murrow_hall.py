# Builds Murrow Hall for Pullman Live, remade from photos (decision 0089): its true shape and
# heights, painted in the storybook style.
#
# Measured from the 2024 lidar survey (which sits about 2 m south of the OpenStreetMap outline
# here; the model keeps to the outline, where the map seats it) and drawn from photos of its east
# front by day and at night. Murrow Hall was built in 1898-1900 as Science Hall:
#   - red-orange brick, three floors over a raised basement, with grey stone bands at the first
#     and second floors' sills and a deep white cornice under the eaves;
#   - a low hipped roof of grey shingles, its ridge about 17.5 m over the lowest ground;
#   - a round tower at each end of the east front, under a cone roof;
#   - between them, a centre block standing a little forward under its own hipped roof, with two
#     groups of three tall windows, round-headed on the top floor, and a door with steps either
#     side of it;
#   - the flat-roofed wing on the west that joins it to Jackson Hall;
#   - the glass lean-to greenhouse against its south end.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 2.2 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I murrow_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Murrow Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/murrow_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'murrow_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 2.2 degrees -------------
TURN = math.radians(2.2)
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
MATS = {  # key: (tile, colour)
    'brick': ('brick', (0.42, 0.1, 0.045)),           # the red-orange brick
    'cream': ('trim', (0.9, 0.87, 0.78)),             # the deep cornice and the eaves
    'white': ('trim', (0.95, 0.94, 0.9)),             # window frames and sills
    'stone': ('stone', (0.56, 0.54, 0.5)),            # the grey stone bands and the foot of the walls
    'slate': ('slate', (0.17, 0.18, 0.2)),            # the grey shingle roofs
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the wing's pale flat roof
    'coping': ('trim', (0.78, 0.76, 0.7)),            # the wing's parapet tops
    'concrete': ('stone', (0.66, 0.64, 0.6)),         # the steps up to the doors
    'iron': ('iron', (0.05, 0.05, 0.06)),             # the greenhouse's glazing bars and the rails
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'greenhouse': ('glass', (0.2, 0.32, 0.3)),        # the greenhouse's pale green glass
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
RNG = random.Random(89)   # which windows stay dark at night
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


# ---- the plan (in the hall's frame) and its heights ----------------------------------------
EAST = 5.8                        # the east front, between the towers
CENTRE = (-6.0, 6.0, 6.7)         # the centre block standing forward: v0, v1, its face
TOWERS = (((4.26, -19.85), -90.0, 75.9), ((6.2, 19.5), -93.6, 90.0))   # middle, arc from, arc to
R_T = 6.3                         # the towers' radius
NORTH, SOUTH = 25.8, -26.15
WEST_N, WEST_M, WEST_S = -12.1, -10.4, -12.3     # the west side's three runs
STEP_N, STEP_S = 16.25, -13.3                    # where they change
WING = (-29.0, -10.4, 5.2, 16.25, 15.2)          # the wing to Jackson Hall: u0, u1, v0, v1, top
GREENHOUSE = (-11.0, 5.0, -32.0, 4.6, 2.8)       # u0, u1, its front, its top at the wall, at the front

WALL_TOP, EAVE, RIDGE, PITCH = 13.45, 13.8, 17.6, 0.437
CORNICE = 12.4                    # the deep white cornice's foot
BASEMENT = (2.4, 3.3)
WATER_TABLE = (3.55, 3.85)        # the stone band at the first floor's sills
STRING = (7.05, 7.25)             # and at the second floor's
FLOORS = ((4.1, 6.5), (7.45, 9.8), (10.3, 12.3))
WIN_W = 1.05


def window(side, s, z0, z1, round_head=False, w=WIN_W):
    """A tall white-framed window centred at s, with its sill."""
    a, b = s - w / 2, s + w / 2
    if round_head:
        arched(side, a - 0.13, b + 0.13, z0 - 0.13, z1 + 0.13, 0.04, 'white')
        arched(side, a, b, z0, z1, 0.08, lit())
    else:
        wall(side.at(a - 0.13, 0.04), side.at(b + 0.13, 0.04), z0 - 0.13, z1 + 0.13, 'white')
        wall(side.at(a, 0.08), side.at(b, 0.08), z0, z1, lit())
    band(side.at(a - 0.22), side.at(b + 0.22), z0 - 0.3, z0 - 0.13, 0.12, 'white')


def column(side, s, round_top=False, door=False, w=WIN_W, skip_below=None):
    """A column of windows at s, floor over floor, with a basement window where the ground leaves
    room; a door on the first floor in place of its window."""
    g = ground_l(*side.at(s))
    if g < BASEMENT[0] - 0.25 and not door and not (skip_below and BASEMENT[1] < skip_below):
        wall(side.at(s - 0.55, 0.05), side.at(s + 0.55, 0.05), max(BASEMENT[0], g + 0.15), BASEMENT[1], lit())
    for k, (z0, z1) in enumerate(FLOORS):
        if skip_below and z0 < skip_below:
            continue
        if g > z0 - 0.3:
            continue
        if k == 0 and door:
            wall(side.at(s - 0.85, 0.04), side.at(s + 0.85, 0.04), WATER_TABLE[1], z1 + 0.15, 'white')
            wall(side.at(s - 0.7, 0.08), side.at(s + 0.7, 0.08), WATER_TABLE[1], z1 - 0.7, 'door')
            wall(side.at(s - 0.7, 0.08), side.at(s + 0.7, 0.08), z1 - 0.55, z1, lit())   # the transom
            continue
        window(side, s, z0, z1, round_top and k == 2, w)


def foot_and_bands(side, s0=0.0, s1=None, top_band=True):
    s1 = side.L if s1 is None else s1
    m = max(1, int((s1 - s0) / 5.0))
    for q in range(m):   # the stone foot, stepping with the ground
        q0, q1 = s0 + (s1 - s0) * q / m, s0 + (s1 - s0) * (q + 1) / m
        g = ground_along(side, q0, q1)
        wall(side.at(q0, 0.03), side.at(q1, 0.03), ZB, g + 0.4, 'stone')
    a, b = side.at(s0), side.at(s1)
    band(a, b, WATER_TABLE[0], WATER_TABLE[1], 0.1, 'stone', ends=False)
    band(a, b, STRING[0], STRING[1], 0.07, 'stone', ends=False)
    if top_band:
        band(a, b, CORNICE, WALL_TOP, 0.2, 'cream', ends=False)


def brick_run(a, b, cols=(), top=WALL_TOP, bands=True, **kw):
    """A straight brick wall from a to b with its foot, bands, cornice and window columns; cols are
    (s, kind) with kind '', 'arch' or 'door'."""
    side = Side(a, b)
    wall(side.a, side.b, ZB, top, 'brick')
    if bands:
        foot_and_bands(side)
    for s, kind in cols:
        column(side, s, round_top=(kind == 'arch'), door=(kind == 'door'), **kw)
    return side


def spread(L, n, margin):
    """n window columns spread evenly along a run L long."""
    if n == 1:
        return [L / 2]
    return [margin + (L - 2 * margin) * k / (n - 1) for k in range(n)]


def triple(c):
    return [(c - 1.45, 'arch'), (c, 'arch'), (c + 1.45, 'arch')]


# ---- 1. the walls ---------------------------------------------------------------------------
# the east front: the stretch either side of the centre block, each with a door, and the block
s_link = brick_run((EAST, -13.75), (EAST, CENTRE[0]), cols=[(1.9, ''), (5.0, 'door')])
brick_run((EAST, CENTRE[0]), (CENTRE[2], CENTRE[0]))
centre = brick_run((CENTRE[2], CENTRE[0]), (CENTRE[2], CENTRE[1]), cols=triple(3.0) + triple(9.0))
brick_run((CENTRE[2], CENTRE[1]), (EAST, CENTRE[1]))
n_link = brick_run((EAST, CENTRE[1]), (EAST, 13.2), cols=[(2.2, 'door'), (5.4, '')])
# the north and south ends, and the west side
brick_run((6.2, NORTH), (WEST_N, NORTH), cols=[(s, '') for s in spread(18.3, 6, 1.8)])
brick_run((WEST_N, NORTH), (WEST_N, STEP_N), cols=[(s, '') for s in spread(9.55, 3, 1.6)])
brick_run((WEST_M, WING[2]), (WEST_M, STEP_S), cols=[(s, '') for s in spread(18.5, 6, 1.4)])
brick_run((WEST_M, STEP_S), (WEST_S, STEP_S))
brick_run((WEST_S, STEP_S), (WEST_S, SOUTH), cols=[(s, '') for s in spread(12.85, 4, 1.6)])
brick_run((WEST_S, SOUTH), (4.26, SOUTH), cols=[(s, '') for s in spread(16.56, 5, 1.8)],
          skip_below=GREENHOUSE[3] + 0.2)

# the towers: brick drums, three windows on each floor, a deep white cornice
for (cu, cv), t0, t1 in TOWERS:
    n = max(3, round((t1 - t0) / 12))
    pts = [Vector((cu + R_T * math.cos(math.radians(t0 + (t1 - t0) * k / n)),
                   cv + R_T * math.sin(math.radians(t0 + (t1 - t0) * k / n)))) for k in range(n + 1)]
    facets = [Side(pts[k], pts[k + 1]) for k in range(n)]
    for f in facets:
        wall(f.a, f.b, ZB, WALL_TOP, 'brick')
        foot_and_bands(f)
    mid = (t0 + t1) / 2
    for ang in (mid - 76, mid - 38, mid, mid + 38, mid + 76):   # the window columns, on the facets nearest these angles
        k = min(range(n), key=lambda q: abs(t0 + (t1 - t0) * (q + 0.5) / n - ang))
        column(facets[k], facets[k].L / 2)

# the wing to Jackson Hall: brick, two rows of windows, a flat roof behind a capped parapet
U0, U1, V0, V1, WT = WING
wn = brick_run((WEST_N, V1), (U0, V1), top=WT, bands=False)
ws = brick_run((U0, V0), (U1, V0), top=WT, bands=False)
for side in (wn, ws):
    foot_and_bands(side, top_band=False)
    band(side.a, side.b, WT - 0.35, WT, 0.08, 'coping', ends=False)
    for s in spread(side.L, max(2, round(side.L / 3.2)), 1.6):
        g = ground_l(*side.at(s))
        for z0, z1 in ((4.3, 6.4), (8.2, 10.3), (11.4, 13.3)):
            if g < z0 - 0.3:
                wall(side.at(s - 0.6, 0.04), side.at(s + 0.6, 0.04), z0 - 0.1, z1 + 0.1, 'white')
                wall(side.at(s - 0.5, 0.07), side.at(s + 0.5, 0.07), z0, z1, lit())
for side in (Side((U0, V1), (WEST_N, V1)), Side((U1, V0), (U0, V0))):   # the parapet's inside
    wall(side.a, side.b, WT - 0.6, WT, 'coping')
M.poly([(U0, V0, WT - 0.6), (U1, V0, WT - 0.6), (U1, V1, WT - 0.6), (U0, V1, WT - 0.6)], 'roof')
for u0, v0 in ((-22.5, 9.0), (-18.5, 9.0), (-14.5, 9.0)):   # skylights and a vent on its roof
    M.box(u0, u0 + 2.4, v0, v0 + 3.0, WT - 0.6, WT - 0.1, 'coping', skip=('B', 'T'))
    M.box(u0 + 0.1, u0 + 2.3, v0 + 0.1, v0 + 2.9, WT - 0.1, WT + 0.05, 'glass', skip=('B',))
M.box(-25.5, -24.0, 12.5, 14.0, WT - 0.6, WT + 0.5, 'coping', skip=('B',))


# ---- 2. the roofs: the long hip, the centre block's own, the towers' cones -------------------
hip(WEST_S, EAST, SOUTH, NORTH, EAVE, RIDGE, 0.6, PITCH)
hip(-6.5, CENTRE[2], CENTRE[0], CENTRE[1], EAVE, 17.9, 0.6, 0.6, lift=0.01)
for (cu, cv), t0, t1 in TOWERS:
    n, r, apex = 20, R_T + 0.6, 17.4
    ring = [(cu + r * math.cos(2 * math.pi * k / n), cv + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        p, q = ring[k], ring[(k + 1) % n]
        M.poly([(*p, EAVE), (*q, EAVE), (cu, cv, apex)], 'slate')
        M.quad((*p, EAVE - 0.3), (*q, EAVE - 0.3), (*q, EAVE), (*p, EAVE), 'cream')
    M.poly([(*p, EAVE - 0.3) for p in reversed(ring)], 'cream')
    M.box(cu - 0.12, cu + 0.12, cv - 0.12, cv + 0.12, apex - 0.3, apex + 0.9, 'iron', skip=('B',))   # the finial
# the chimneys
for cu, cv in ((-5.1, -22.0), (-3.0, 22.5)):
    M.box(cu - 0.55, cu + 0.55, cv - 0.75, cv + 0.75, 15.0, 19.6, 'brick', skip=('B',))
    M.box(cu - 0.7, cu + 0.7, cv - 0.9, cv + 0.9, 19.6, 19.9, 'stone', skip=())


# ---- 3. the steps up to the two east doors -------------------------------------------------
for side, s in ((s_link, 5.0), (n_link, 2.2)):
    g = ground_along(side, s - 1.2, s + 1.2)
    top = WATER_TABLE[1]
    if top - g < 0.3:
        continue
    a, b = side.at(s - 1.3), side.at(s + 1.3)
    M.box(min(a.x, b.x) + 0.0, min(a.x, b.x) + 1.5, min(a.y, b.y), max(a.y, b.y), ZB, top, 'concrete', skip=('B', 'W'))
    n = max(2, round((top - g) / 0.17))
    step = (top - g) / n
    for k in range(1, n):
        u0 = min(a.x, b.x) + 1.5 + (k - 1) * 0.3
        M.box(u0, u0 + 0.3, min(a.y, b.y) + 0.2, max(a.y, b.y) - 0.2, ZB, top - k * step, 'concrete', skip=('B', 'W'))
    for dv in (0.25, 2.35):   # the hand rails
        v = min(a.y, b.y) + dv
        u_a, u_b = min(a.x, b.x) + 0.2, min(a.x, b.x) + 1.5 + (n - 1) * 0.3
        M.quad((u_a, v, top + 0.95), (u_b, v, g + 0.95), (u_b, v, g + 1.0), (u_a, v, top + 1.0), 'iron')
        M.quad((u_a, v, top + 1.0), (u_b, v, g + 1.0), (u_b, v, g + 0.95), (u_a, v, top + 0.95), 'iron')


# ---- 4. the glass lean-to greenhouse against the south end ----------------------------------
GU0, GU1, GV, GTOP, GEAVE = GREENHOUSE
g_gh = min(ground_l(GU0, GV), ground_l(GU1, GV), ground_l(GU0, SOUTH), ground_l(GU1, SOUTH))
BASE = g_gh + 0.6
front = Side((GU0, GV), (GU1, GV))
wall(front.a, front.b, ZB, BASE, 'brick')
wall(front.a, front.b, BASE, GEAVE, 'greenhouse')
for side in (Side((GU1, GV), (GU1, SOUTH)), Side((GU0, SOUTH), (GU0, GV))):   # its ends
    wall(side.a, side.b, ZB, BASE, 'brick')
    za, zb = (GEAVE, GTOP) if side.a.y < side.b.y else (GTOP, GEAVE)
    M.poly([(*side.a, BASE), (*side.b, BASE), (*side.b, zb), (*side.a, za)], 'greenhouse')
M.poly([(GU0, GV, GEAVE), (GU1, GV, GEAVE), (GU1, SOUTH, GTOP), (GU0, SOUTH, GTOP)], 'greenhouse')
band(front.a, front.b, BASE - 0.12, BASE, 0.06, 'stone')
nb = round((GU1 - GU0) / 1.2)
for k in range(nb + 1):   # the glazing bars, up the front and over the roof
    u = GU0 + (GU1 - GU0) * k / nb
    M.quad((u - 0.04, GV - 0.03, BASE), (u + 0.04, GV - 0.03, BASE), (u + 0.04, GV - 0.03, GEAVE), (u - 0.04, GV - 0.03, GEAVE), 'iron')
    M.quad((u - 0.04, GV, GEAVE + 0.03), (u + 0.04, GV, GEAVE + 0.03), (u + 0.04, SOUTH, GTOP + 0.03), (u - 0.04, SOUTH, GTOP + 0.03), 'iron')
M.quad((GU0, GV - 0.04, GEAVE - 0.06), (GU1, GV - 0.04, GEAVE - 0.06), (GU1, GV - 0.04, GEAVE + 0.04), (GU0, GV - 0.04, GEAVE + 0.04), 'iron')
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
