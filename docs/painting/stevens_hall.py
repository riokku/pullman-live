# Builds Stevens Hall for Pullman Live, remade from photos (decision 0091): its true shape and
# heights, painted in the storybook style.
#
# Heights from the 2024 lidar survey, drawn from WSU's photos (old and new) and an aerial photo.
# Stevens Hall, built in the 1890s as the women's hall, is WSU's oldest residence hall:
#   - three blocks in a row from south to north: the south block and the north block, each with
#     steep gables, joined by a narrower middle wing with a long two-storey porch on its west side;
#   - dark red brick on the lower floors over a stone foot, grey shingles on the top floor and in
#     the gables, white-framed windows, and a stone-piered porch with white posts and a railing;
#   - steep grey shingle roofs, their ridges about 16 m over the lowest ground, with gables on
#     every side;
#   - entrances under a white pediment on the west porch and a white portico on the north front, and a
#     low stone arcade at the south-west corner.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 3.4 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I stevens_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Stevens Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/stevens_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'stevens_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 3.4 degrees -------------
TURN = math.radians(3.4)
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
    'brick': ('brick', (0.4, 0.11, 0.055)),           # the dark red brick of the lower floors
    'shingle': ('siding', (0.21, 0.23, 0.21)),        # the grey shingles of the top floor and gables
    'trim': ('trim', (0.86, 0.84, 0.78)),             # the bands and the gables' boards
    'white': ('trim', (0.95, 0.94, 0.9)),             # window frames, porch posts and porticoes
    'stone': ('stone', (0.42, 0.38, 0.33)),           # the rough brown-grey stone of the foot and piers
    'slate': ('slate', (0.2, 0.21, 0.23)),            # the dark grey shingle roofs
    'cream': ('trim', (0.86, 0.84, 0.78)),            # the eaves' edge and underside
    'iron': ('iron', (0.06, 0.06, 0.07)),             # rails
    'concrete': ('stone', (0.66, 0.64, 0.6)),         # the steps
    'deck': ('wood', (0.32, 0.3, 0.28)),              # the porch floor and roof
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'wood': ('wood', (0.3, 0.17, 0.09)),              # the entrance doors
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
RNG = random.Random(96)   # which windows stay dark at night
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
EAVE = 12.1                       # the walls' top and the roofs' eaves, over the lowest ground
RIDGE = 16.3                      # the three blocks' ridges
GABLE_TOP = 16.0                  # the cross-gables' tops
FOOT_TOP = 2.6                    # the top of the stone foot
BRICK_TOP = 9.2                   # brick below, grey shingles above
FLOORS = ((3.3, 5.3), (6.4, 8.4), (9.6, 11.3))
WIN_W = 0.95
SOUTH = (-6.0, 14.25, -16.85, -6.3)     # the south block: u0, u1, v0, v1
MIDDLE = (-3.62, 8.27, -6.3, 10.0)      # the middle wing
NORTH = (-12.9, 8.27, 10.0, 19.4)       # the north block
PORCH = (-5.6, -3.62, -6.3, 10.0)       # the two-storey porch on the middle wing's west side
DECK, PORCH_ROOF = 3.0, 6.7


def facing(pts, out, mat):
    """A face from pts, turned so that it faces `out` (a direction)."""
    p = [Vector(q) for q in pts]
    n = Vector((0.0, 0.0, 0.0))
    for a, b in zip(p, p[1:] + p[:1]):
        n += Vector((a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x))
    M.poly(p if n.dot(Vector(out)) >= 0 else list(reversed(p)), mat)


def window(side, s, z0, z1, w=WIN_W):
    """A white-framed window centred at s."""
    a, b = s - w / 2, s + w / 2
    wall(side.at(a - 0.12, 0.04), side.at(b + 0.12, 0.04), z0 - 0.14, z1 + 0.1, 'white')
    wall(side.at(a, 0.08), side.at(b, 0.08), z0, z1, lit())


def column(side, s, pair=False, floors=FLOORS):
    """Windows at s floor over floor (a pair when `pair`), and a low basement window in the stone
    where the ground leaves room."""
    g = ground_l(*side.at(s))
    offs = (-0.58, 0.58) if pair else (0.0,)
    if g < 1.2:
        for o in offs:
            wall(side.at(s + o - 0.4, 0.09), side.at(s + o + 0.4, 0.09), max(g + 0.25, 1.2), 2.3, lit())
    for z0, z1 in floors:
        if g > z0 - 0.3:
            continue
        for o in offs:
            window(side, s + o, z0, z1, w=0.82 if pair else WIN_W)


def walls_of(side, brick_top=BRICK_TOP, top=EAVE):
    """The wall from ZB to `top`: stone foot, brick, then grey shingles, with a white band where the
    shingles begin and a cream cornice under the eaves."""
    wall(side.a, side.b, ZB, brick_top, 'brick')
    wall(side.a, side.b, brick_top, top, 'shingle')
    m = max(1, int(side.L / 5.0))
    for q in range(m):
        q0, q1 = side.L * q / m, side.L * (q + 1) / m
        wall(side.at(q0, 0.06), side.at(q1, 0.06), ZB, FOOT_TOP, 'stone')
    band(side.a, side.b, brick_top - 0.08, brick_top + 0.14, 0.08, 'white', ends=False)
    band(side.a, side.b, top - 0.35, top, 0.12, 'cream', ends=False)


def spread(L, n, margin):
    if n == 1:
        return [L / 2]
    return [margin + (L - 2 * margin) * k / (n - 1) for k in range(n)]


def run(a, b, n=0, margin=1.4, brick_top=BRICK_TOP, skip=(), **kw):
    side = Side(a, b)
    walls_of(side, brick_top)
    for k, s in enumerate(spread(side.L, n, margin) if n else ()):
        if k not in skip:
            column(side, s, **kw)
    return side


# ---- 1. the walls, anticlockwise from the south block's north-west corner --------------------
S0, S1, SV0, SV1 = SOUTH
M0, M1, MV0, MV1 = MIDDLE
N0, N1, NV0, NV1 = NORTH
run((S0, SV1), (S0, SV0), 3, 1.6)                       # the south block's west end
south = run((S0, SV0), (S1, SV0), 7, 1.3)               # the south front
run((S1, SV0), (S1, SV1), 3, 1.6)                       # the south block's east end
run((S1, SV1), (M1, SV1), 2)
east = run((M1, MV0), (M1, NV1), 9, 1.6)                # the long east side (middle wing and north block)
north = run((N1, NV1), (N0, NV1), 7, 1.4, skip=(4,))    # the north front, its door under the portico
run((N0, NV1), (N0, NV0), 3, 1.6)                       # the north block's west end
run((N0, NV0), (M0, NV0), 3)
west = run((M0, MV1), (M0, MV0), 6, 1.4, brick_top=PORCH_ROOF + 0.3, skip=(3,))   # behind the porch
run((M0, MV0), (S0, SV1), 1)


# ---- 2. the roofs ---------------------------------------------------------------------------
def ridge_roof(a0, a1, b0, b1, ridge, to_uv, ends=('gable', 'gable'), o=0.45, mat='slate'):
    """A roof over a0..a1 (along its ridge) by b0..b1 (across), its eaves at EAVE on the walls and
    `o` metres beyond them; each end is a 'gable' (with a shingled gable wall), a 'hip' or 'none'
    (hidden inside another roof)."""
    P = lambda a, b, z: (*to_uv(a, b), z)
    D = lambda a, b, z: (*to_uv(a, b), z)        # a direction (to_uv is linear about 0)
    bm, half = (b0 + b1) / 2, (b1 - b0) / 2
    pitch = (ridge - EAVE) / half
    ze = EAVE - o * pitch
    ra0 = a0 + half if ends[0] == 'hip' else a0 - (o if ends[0] == 'gable' else 0)
    ra1 = a1 - half if ends[1] == 'hip' else a1 + (o if ends[1] == 'gable' else 0)
    e0 = a0 - o if ends[0] != 'none' else a0
    e1 = a1 + o if ends[1] != 'none' else a1
    up = D(0, 0, 1)
    facing([P(e0, b0 - o, ze), P(e1, b0 - o, ze), P(ra1, bm, ridge), P(ra0, bm, ridge)], up, mat)
    facing([P(e0, b1 + o, ze), P(e1, b1 + o, ze), P(ra1, bm, ridge), P(ra0, bm, ridge)], up, mat)
    for b, sgn in ((b0 - o, -1), (b1 + o, 1)):   # the cream fascia along the eaves
        facing([P(e0, b, ze - 0.28), P(e1, b, ze - 0.28), P(e1, b, ze), P(e0, b, ze)], D(0, sgn, 0), 'cream')
    for end, a, ra, e, sgn in ((ends[0], a0, ra0, e0, -1), (ends[1], a1, ra1, e1, 1)):
        if end == 'hip':
            facing([P(e, b0 - o, ze), P(e, b1 + o, ze), P(ra, bm, ridge)], up, mat)
        elif end == 'gable':
            facing([P(a, b0, EAVE), P(a, b1, EAVE), P(a, bm, ridge)], D(sgn, 0, 0), 'shingle')
            for bb, zz in ((b0 - o, ze), (b1 + o, ze)):   # the white rake boards
                facing([P(e, bb, zz - 0.3), P(e, bm, ridge - 0.3), P(e, bm, ridge), P(e, bb, zz)], D(sgn, 0, 0), 'white')


EW = lambda a, b: (a, b)       # ridge along u
NS = lambda a, b: (b, a)       # ridge along v
ridge_roof(S0, S1, SV0, SV1, RIDGE, EW)
ridge_roof(N0, N1, NV0, NV1, RIDGE, EW, ends=('hip', 'gable'))
ridge_roof((SV0 + SV1) / 2, (NV0 + NV1) / 2, M0, M1, RIDGE, NS, ends=('none', 'none'))


def gable(side, s_c, hw, depth, apex=GABLE_TOP, attic=2):
    """A gable in the wall `side` at s_c: its shingled triangle with white rake boards and attic
    windows, and its roof running back `depth` metres into the main roof."""
    o = 0.4
    pitch = (apex - EAVE) / hw
    ze = EAVE - o * pitch
    a, b = side.at(s_c - hw), side.at(s_c + hw)
    M.poly([(*a, EAVE), (*b, EAVE), (*side.at(s_c), apex)], 'shingle')
    n3 = (side.n.x, side.n.y, 0)
    L = lambda out: (*side.at(s_c - hw - o, out), ze)
    R = lambda out: (*side.at(s_c + hw + o, out), ze)
    A = lambda out: (*side.at(s_c, out), apex)
    facing([L(o), A(o), A(-depth), L(-depth)], (0, 0, 1), 'slate')
    facing([R(o), A(o), A(-depth), R(-depth)], (0, 0, 1), 'slate')
    for P in (L, R):   # the rake boards
        p, q = P(o), A(o)
        facing([(p[0], p[1], p[2] - 0.3), (q[0], q[1], q[2] - 0.3), q, p], n3, 'white')
    if attic:
        zw = EAVE + 0.5
        offs = (0.0,) if attic == 1 else (-0.58, 0.58) if attic == 2 else (-1.05, 0.0, 1.05)
        for d in offs:
            window(side, s_c + d, zw, zw + 1.5, w=0.8)


gable(south, -0.5 - S0, 3.0, (SV1 - SV0) / 2)          # the south front's two gables
gable(south, 6.2 - S0, 3.2, (SV1 - SV0) / 2)
for u_c in (-7.4, -1.0, 5.4):                            # the north front's three gables
    gable(north, N1 - u_c, 2.5, (NV1 - NV0) / 2, attic=2 if u_c == -1.0 else 1)
gable(west, MV1 - 1.5, 3.0, (M1 - M0) / 2, attic=3)     # the porch front's gables
gable(west, MV1 - 7.2, 2.0, (M1 - M0) / 2, apex=15.2, attic=1)
gable(east, 2.0 - MV0, 3.0, (M1 - M0) / 2, attic=2)
for side_u, sgn in ((S0, -1), (S1, 1)):                   # attic windows in the south block's gable ends
    side = Side((side_u, SV1), (side_u, SV0)) if sgn < 0 else Side((side_u, SV0), (side_u, SV1))
    for d in (-0.58, 0.58):
        window(side, side.L / 2 + d, EAVE + 0.5, EAVE + 2.0, w=0.8)
side = Side((N1, NV0), (N1, NV1))
for d in (-0.58, 0.58):
    window(side, side.L / 2 + d, EAVE + 0.5, EAVE + 2.0, w=0.8)


# ---- 3. the porches -------------------------------------------------------------------------
def post(u, v, z0, z1, w, mat):
    M.box(u - w / 2, u + w / 2, v - w / 2, v + w / 2, z0, z1, mat, skip=('B',))


def railing(a, b, z, mat='white'):
    """A porch railing from a to b (two-sided), its top rail at z."""
    a, b = Vector(a), Vector(b)
    for p, q in ((a, b), (b, a)):
        M.quad((*p, z - 0.85), (*q, z - 0.85), (*q, z - 0.1), (*p, z - 0.1), 'white')
    t = (b - a).normalized(); n = Vector((t.y, -t.x)) * 0.07
    M.quad((*(a + n), z), (*(b + n), z), (*(b - n), z), (*(a - n), z), mat)
    M.quad((*(a + n), z - 0.1), (*(b + n), z - 0.1), (*(b + n), z), (*(a + n), z), mat)
    M.quad((*(b - n), z - 0.1), (*(a - n), z - 0.1), (*(a - n), z), (*(b - n), z), mat)


P0, P1, PV0, PV1 = PORCH
n = 7
vs = [PV0 + 0.4 + (PV1 - PV0 - 0.8) * k / (n - 1) for k in range(n)]
for v in vs:                                              # stone piers below, white posts above
    post(P0 + 0.35, v, ZB, DECK - 0.25, 0.7, 'stone')
    post(P0 + 0.35, v, DECK, PORCH_ROOF, 0.26, 'white')
M.box(P0, P1, PV0, PV1, DECK - 0.25, DECK, 'deck', skip=('E',))
M.box(P0 - 0.15, P1, PV0 - 0.15, PV1 + 0.15, PORCH_ROOF, PORCH_ROOF + 0.35, 'white', skip=('E',))
for v_a, v_b in zip(vs, vs[1:]):                          # railings round the deck and on the roof
    if abs((v_a + v_b) / 2 - 1.5) > 1.0:
        railing((P0 + 0.35, v_a + 0.15), (P0 + 0.35, v_b - 0.15), DECK + 0.95)
    railing((P0 + 0.1, v_a), (P0 + 0.1, v_b), PORCH_ROOF + 1.25)
for v in (PV0 + 0.1, PV1 - 0.1):
    railing((P1, v), (P0 + 0.1, v), PORCH_ROOF + 1.25)
# the entrance: a small white pediment on the porch's edge over the steps, and the steps down
pv = 1.5
pa, pb = Vector((P0 - 0.2, pv - 1.6)), Vector((P0 - 0.2, pv + 1.6))
M.poly([(*pb, PORCH_ROOF + 0.35), (*pa, PORCH_ROOF + 0.35), (P0 - 0.2, pv, PORCH_ROOF + 1.45)], 'white')
M.poly([(*pa, PORCH_ROOF + 0.35), (*pb, PORCH_ROOF + 0.35), (P0 - 0.2, pv, PORCH_ROOF + 1.45)], 'white')
g = ground_l(P0 - 1.0, pv)
nsteps = max(2, round((DECK - g) / 0.18))
step = (DECK - g) / nsteps
for k in range(1, nsteps + 1):
    u1 = P0 - (k - 1) * 0.3
    M.box(u1 - 0.3, u1, pv - 1.2, pv + 1.2, ZB, DECK - k * step + 0.02, 'concrete', skip=('B', 'E'))
wall(Vector((M0 - 0.1, pv + 0.8)), Vector((M0 - 0.1, pv - 0.8)), DECK, DECK + 2.3, 'wood')   # the doors

# the low stone arcade on the south block's west end, a railed terrace on its roof
T0, T1, TV0, TV1, TZ = S0 - 3.6, S0, SV0 + 0.8, SV1 - 0.5, 3.7
for side in (Side((T1, TV0), (T0, TV0)), Side((T0, TV0), (T0, TV1)), Side((T0, TV1), (T1, TV1))):
    wall(side.a, side.b, ZB, TZ, 'stone')
    m = max(1, round(side.L / 2.4))
    for k in range(m):
        s0 = side.L * (k + 0.5) / m
        g = ground_l(*side.at(s0))
        arched(side, s0 - 0.7, s0 + 0.7, max(g, 0.0) + 0.6, TZ - 0.55, 0.05, 'glass_dark')
M.box(T0 - 0.12, T1, TV0 - 0.12, TV1 + 0.12, TZ, TZ + 0.3, 'white', skip=('E',))
railing((T0 + 0.1, TV0 + 0.1), (T0 + 0.1, TV1 - 0.1), TZ + 1.25)
railing((T1, TV0 + 0.1), (T0 + 0.1, TV0 + 0.1), TZ + 1.25)
railing((T0 + 0.1, TV1 - 0.1), (T1, TV1 - 0.1), TZ + 1.25)

# the north front's portico: white columns, a pediment and steps up to the door
pu = north.at(spread(north.L, 7, 1.4)[4]).x
q0, q1, qv = pu - 1.5, pu + 1.5, NV1 + 2.0
for u in (q0 + 0.2, q1 - 0.2):
    post(u, qv - 0.2, DECK, 6.0, 0.3, 'white')
M.box(q0, q1, NV1, qv, DECK - 0.3, DECK, 'concrete', skip=('S',))
M.box(q0 - 0.1, q1 + 0.1, NV1, qv + 0.1, 6.0, 6.35, 'white', skip=('S',))
M.poly([(q1 + 0.1, qv + 0.1, 6.35), (q0 - 0.1, qv + 0.1, 6.35), (pu, qv + 0.1, 7.4)], 'white')
for sgn, ue in ((1, q1 + 0.1), (-1, q0 - 0.1)):
    facing([(ue, qv + 0.1, 6.35), (pu, qv + 0.1, 7.4), (pu, NV1, 7.4), (ue, NV1, 6.35)], (sgn, 0, 1), 'slate')
wall(Vector((pu + 0.75, NV1 + 0.1)), Vector((pu - 0.75, NV1 + 0.1)), DECK, DECK + 2.3, 'wood')
g = ground_l(pu, qv + 1.0)
nsteps = max(2, round((DECK - g) / 0.18))
step = (DECK - g) / nsteps
for k in range(1, nsteps + 1):
    v0 = qv + (k - 1) * 0.3
    M.box(q0 + 0.2, q1 - 0.2, v0, v0 + 0.3, ZB, DECK - k * step + 0.02, 'concrete', skip=('B', 'S'))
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
