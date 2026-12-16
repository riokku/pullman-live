# Builds the Elson S. Floyd Cultural Center for Pullman Live, remade from photos (decision 0097):
# its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its roof's rise and fall come from the 2024 lidar survey, and its
# look from WSU's photos. It stands on a slope that climbs about 6 m from the street on its
# south-west side to the path on its north-east side:
#   - two rounded halls under one swelling roof of copper-coloured metal, with a row of long
#     rounded humps along its crest and big wooden beams fanning out past its wavy eaves;
#   - a curved wall of glass along the south-west side of the north-west hall, on a dark stone
#     base under a band of grey metal; dark stacked stone everywhere else;
#   - a tall drum of rusted steel panels at its west end, by a small plaza with a fire bowl and
#     boulders, a low planter wall along its south-west side, and the curved stone wall down by
#     the street that carries WASHINGTON STATE UNIVERSITY and the Cougar shield in raised letters.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is all curves, so it
# is built straight in the map's frame, not turned.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I elson_s_floyd_cultural_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Elson S. Floyd Cultural Center" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/elson_s_floyd_cultural_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'elson_s_floyd_cultural_center'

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
    'roof': ('trim', (0.44, 0.26, 0.2)),              # the copper-coloured metal roof
    'hump': ('trim', (0.5, 0.3, 0.23)),              # its humps, catching more light
    'wood': ('wood', (0.62, 0.36, 0.17)),             # the glued-wood beams, fascia and soffit
    'stone': ('stone', (0.13, 0.125, 0.12)),          # the dark stacked stone
    'metal': ('siding', (0.34, 0.35, 0.36)),          # the grey metal band over the glass
    'frame': ('siding', (0.1, 0.1, 0.11)),            # the window frames
    'rust': ('trim', (0.27, 0.07, 0.022)),            # the rusted steel drum and fire bowl
    'concrete': ('stone', (0.62, 0.61, 0.58)),        # the drum's base and the plaza
    'boulder': ('stone', (0.3, 0.29, 0.27)),          # the plaza's basalt boulders
    'letters': ('lamp', (0.92, 0.92, 0.9)),           # the sign's lit letters
    'crimson': ('trim', (0.38, 0.01, 0.03)),          # WSU crimson, for the shield
    'grey': ('trim', (0.55, 0.56, 0.57)),             # WSU grey, for the Cougar head
    'bed': ('stone', (0.1, 0.17, 0.06)),              # the planting behind the planter wall
    'lamp': ('lamp', (1.0, 0.86, 0.55)),              # the lamps under the eaves
    'fire': ('lamp', (1.0, 0.42, 0.1)),               # the fire in the fire bowl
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

# ---- the plan and its heights --------------------------------------------------------------
# the OpenStreetMap outline, anticlockwise from the north-west hall's north side
OUTLINE = [(-30.7, 27.4), (-33.5, 23.6), (-34.9, 20.5), (-34.9, 13.9), (-32.5, 10.5), (-29.5, 8.5),
           (-25.9, 7.2), (-23.0, 5.6), (-20.7, 4.2), (-18.6, 3.1), (-16.2, 1.2), (-14.4, -0.9),
           (-12.6, -4.8), (-11.3, -8.9), (-9.9, -11.5), (-7.9, -14.5), (-5.4, -17.1), (-3.4, -18.4),
           (-0.5, -19.2), (2.0, -20.0), (6.1, -19.8), (11.3, -21.0), (14.8, -22.2), (17.9, -23.2),
           (22.1, -23.8), (25.1, -23.7), (30.0, -22.8), (33.7, -20.2), (36.0, -17.0), (36.4, -13.4),
           (35.6, -9.1), (32.0, -6.6), (29.2, -5.4), (26.4, -5.5), (22.5, -5.3), (21.3, -2.4),
           (20.2, 1.0), (18.7, 3.9), (13.0, 8.7), (8.3, 10.8), (2.9, 12.1), (-2.6, 12.2), (-4.5, 12.4),
           (-6.3, 14.9), (-6.6, 17.5), (-7.1, 21.5), (-10.0, 25.4), (-13.9, 28.2), (-21.2, 31.3),
           (-26.8, 30.4)]
N = len(OUTLINE)
GLASS_RUN = (5, 20)      # the corners from (-29.5, 8.5) to (6.1, -19.8): the curved glass wall
DOOR_RUN = (42, 44)      # the corners from (-4.5, 12.4) to (-6.6, 17.5): the doors at the waist
FLOOR = 3.0              # the floor, level with the path at the waist
GLASS_TOP = 8.3          # the top of the glass, under the grey metal band
OVH = 1.3                # how far the eaves stand out past the walls
FASCIA = 0.75            # the depth of the wooden edge round the eaves

# the roof's height (metres over Z = 0) on a 4 m grid, from the lidar survey with the humps
# smoothed out; cells outside the outline repeat the nearest roof
ROOF = {"x0": -38, "y0": -26, "step": 4, "rows": [
    [9.6, 9.2, 9.0, 8.8, 8.3, 8.0, 7.8, 7.6, 7.6, 8.1, 8.6, 9.3, 9.4, 8.8, 8.4, 8.2, 7.9, 7.8, 7.8, 7.8],
    [9.6, 9.6, 9.3, 9.0, 9.0, 8.3, 8.0, 7.7, 7.6, 7.9, 8.6, 9.3, 9.4, 9.2, 8.6, 8.3, 8.0, 7.8, 7.8, 7.9],
    [9.8, 10.1, 10.0, 9.6, 9.3, 9.0, 8.5, 8.1, 7.6, 7.8, 8.8, 9.5, 9.9, 10.0, 9.9, 9.6, 9.0, 8.4, 8.0, 8.1],
    [9.3, 10.5, 10.6, 10.4, 10.0, 9.5, 9.2, 8.7, 8.5, 9.4, 10.4, 11.1, 11.4, 11.5, 11.4, 10.9, 10.1, 9.2, 8.5, 8.5],
    [8.9, 9.7, 10.9, 11.3, 10.6, 10.4, 10.1, 9.7, 10.5, 11.6, 12.4, 12.9, 13.0, 12.6, 12.4, 11.8, 10.8, 9.8, 9.0, 8.8],
    [8.6, 9.3, 10.5, 10.8, 10.7, 11.3, 11.3, 11.3, 12.3, 13.3, 14.1, 14.4, 14.1, 13.3, 12.8, 12.2, 10.9, 10.0, 9.3, 9.0],
    [8.4, 8.9, 10.2, 11.1, 10.6, 10.6, 11.5, 12.7, 13.8, 14.6, 15.1, 14.7, 14.1, 13.5, 12.8, 12.6, 11.0, 10.2, 9.6, 9.2],
    [8.1, 8.6, 9.3, 10.8, 11.1, 10.8, 12.1, 13.8, 14.6, 15.0, 15.0, 14.5, 13.9, 13.2, 12.6, 12.6, 12.6, 10.4, 9.9, 9.5],
    [8.0, 8.1, 9.1, 10.2, 11.1, 12.4, 13.6, 14.4, 14.8, 14.8, 14.6, 14.2, 13.5, 12.9, 12.6, 12.6, 12.6, 11.6, 10.0, 9.7],
    [7.9, 8.0, 8.6, 10.3, 11.9, 13.1, 14.0, 14.5, 14.7, 14.6, 14.3, 13.8, 13.3, 13.0, 12.7, 12.6, 12.6, 12.6, 11.1, 9.7],
    [7.9, 7.9, 9.2, 11.0, 12.4, 13.3, 13.9, 14.4, 14.5, 14.5, 14.2, 13.8, 13.5, 13.0, 12.9, 12.7, 12.6, 12.6, 12.6, 10.0],
    [8.3, 8.4, 9.8, 11.3, 12.4, 13.1, 13.5, 13.7, 13.9, 14.2, 14.3, 13.9, 13.6, 13.2, 13.0, 12.8, 12.7, 12.6, 12.6, 12.6],
    [8.8, 9.0, 10.0, 11.2, 12.1, 12.6, 12.8, 12.9, 13.1, 13.2, 13.7, 13.9, 13.6, 13.3, 13.1, 13.0, 12.8, 12.7, 12.6, 12.6],
    [9.1, 9.5, 10.0, 10.8, 11.5, 11.9, 12.1, 12.4, 12.8, 12.9, 13.0, 13.7, 13.7, 13.4, 13.2, 13.1, 13.0, 12.8, 12.7, 12.6],
    [9.7, 9.9, 10.2, 10.5, 10.9, 11.3, 11.8, 12.0, 12.4, 12.7, 12.9, 12.9, 13.6, 13.6, 13.3, 13.1, 13.0, 12.8, 12.8, 12.7],
    [10.0, 10.2, 10.4, 10.6, 10.8, 11.0, 11.7, 11.8, 12.1, 12.4, 12.6, 12.9, 12.9, 13.7, 13.3, 13.2, 13.1, 13.0, 12.8, 12.8]]}
# the long rounded humps along the crest, where the survey finds them: (x, y, length, width, height)
HUMPS = [(-21.0, 24.5, 8.0, 3.4, 1.3), (-11.0, 14.0, 9.0, 3.6, 1.4), (-5.5, 4.5, 9.4, 3.6, 1.5),
         (2.0, -0.5, 9.4, 3.6, 1.5), (9.5, -6.5, 9.0, 3.6, 1.4), (19.0, -10.5, 8.0, 3.4, 1.3)]
HUMP_AXIS = Vector((0.51, 0.86))   # they run across the building, from the street up the slope
DRUM = (-29.0, 3.0, 3.4, 9.5)      # the rusted steel drum: centre, radius, height over its ground
# the terrace in front of the glass, between the drum and the planter wall
TERRACE = [(-25.9, 7.2), (-25.2, 1.0), (-21.0, -1.9), (-16.6, -4.2), (-14.4, -0.9), (-16.2, 1.2),
           (-18.6, 3.1), (-20.7, 4.2), (-23.0, 5.6)]
# the curved stone wall down by the street that carries the sign
SIGN_WALL = [(-20.0, -22.0), (-14.0, -26.0), (-8.0, -29.0), (0.0, -31.0), (10.0, -32.0), (20.0, -32.0),
             (26.0, -31.4)]


def roof_h(x, y):
    s, rows = ROOF['step'], ROOF['rows']
    fx = min(max((x - ROOF['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - ROOF['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


P = [Vector(p) for p in OUTLINE]
EDGE_N = []
for i in range(N):
    t = (P[(i + 1) % N] - P[i]).normalized()
    EDGE_N.append(Vector((t.y, -t.x)))
VERT_N = []       # each corner's outward direction, scaled so the eaves keep their width
for i in range(N):
    n = (EDGE_N[i - 1] + EDGE_N[i]).normalized()
    VERT_N.append(n / max(n.dot(EDGE_N[i]), 0.6))
ARC = [0.0]
for i in range(1, N + 1):
    ARC.append(ARC[-1] + (P[i % N] - P[i - 1]).length)


def wave(s):      # the eaves rise and fall gently along their length
    return 0.35 * math.sin(2 * math.pi * s / 11.0)


WALL_TOP = [roof_h(*P[i]) - 0.35 for i in range(N)]                 # under the eaves' underside
RING = [P[i] + VERT_N[i] * OVH for i in range(N)]                    # the eaves' edge
RING_Z = [roof_h(*P[i]) - 0.3 + wave(ARC[i]) for i in range(N)]      # the roof's height there


def in_run(i, run):
    return run[0] <= i < run[1]


def inside(x, y):
    c = False
    for k in range(N):
        a, b = P[k], P[(k + 1) % N]
        if (a.y > y) != (b.y > y) and x < a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y):
            c = not c
    return c


def edge_dist(x, y):
    q = Vector((x, y))
    best = 1e9
    for k in range(N):
        a, b = P[k], P[(k + 1) % N]
        ab = b - a
        t = min(max((q - a).dot(ab) / ab.length_squared, 0), 1)
        best = min(best, (a + ab * t - q).length)
    return best


# ---- 1. the roof: one swelling surface over both halls, its eaves, beams and humps ----------
INNER = [P[i] - VERT_N[i] * 1.0 for i in range(N)]                  # a metre in from the walls
INNER_Z = [roof_h(*P[i]) + 0.1 for i in range(N)]
for i in range(N):       # the roof's edge: a strip from the eaves to a metre inside the walls
    j = (i + 1) % N
    M.quad((*RING[i], RING_Z[i]), (*RING[j], RING_Z[j]), (*INNER[j], INNER_Z[j]), (*INNER[i], INNER_Z[i]), 'roof')
pts2 = [INNER[i].to_tuple() for i in range(N)]
zs = list(INNER_Z)
for gx in range(-36, 38, 3):
    for gy in range(-25, 33, 3):
        x, y = gx + 0.5 * (gy % 2), gy
        if inside(x, y) and edge_dist(x, y) > 2.4:
            pts2.append((x, y))
            zs.append(roof_h(x, y))
cdt = geometry.delaunay_2d_cdt([Vector(p) for p in pts2], [], [list(range(N))], 1, 1e-4)
cverts, _, cfaces, corig = cdt[0], cdt[1], cdt[2], cdt[3]
cz_ = []
for k, v in enumerate(cverts):
    o = corig[k]
    cz_.append(zs[o[0]] if o else roof_h(v.x, v.y))
for f in cfaces:
    M.poly([(cverts[k].x, cverts[k].y, cz_[k]) for k in f], 'roof')

for i in range(N):       # the fascia round the eaves and the wooden underside back to the walls
    j = (i + 1) % N
    a, b = RING[i], RING[j]
    M.quad((*a, RING_Z[i] - FASCIA), (*b, RING_Z[j] - FASCIA), (*b, RING_Z[j] + 0.02), (*a, RING_Z[i] + 0.02), 'wood')
    M.quad((*P[i], WALL_TOP[i]), (*P[j], WALL_TOP[j]), (*b, RING_Z[j] - FASCIA), (*a, RING_Z[i] - FASCIA), 'wood')


def soffit_z(i, f):
    return WALL_TOP[i] + (RING_Z[i] - FASCIA - WALL_TOP[i]) * f


# the glued-wood beams fanning out past the eaves, about 2.3 m apart all the way round
s = 1.0
while s < ARC[-1] - 1.0:
    i = max(k for k in range(N) if ARC[k] <= s)
    f = (s - ARC[i]) / (ARC[i + 1] - ARC[i])
    j = (i + 1) % N
    p = P[i].lerp(P[j], f)
    n = VERT_N[i].lerp(VERT_N[j], f).normalized()
    t = Vector((-n.y, n.x))
    ze = (RING_Z[i] - FASCIA) * (1 - f) + (RING_Z[j] - FASCIA) * f   # the fascia's foot
    L1 = OVH + 2.6
    zt0 = ze - OVH * 0.25                        # running just under the eaves,
    zt1 = ze + (L1 - OVH) * 0.25                 # rising a little past the fascia
    w, d = 0.2, 0.75
    A0, B0 = p - t * w, p + t * w
    A1, B1 = A0 + n * L1, B0 + n * L1
    A2, B2 = A0 + n * (L1 - 0.6), B0 + n * (L1 - 0.6)    # the foot of the slanted cut
    zb0, zb2 = zt0 - d, zt0 - d + (zt1 - zt0) * (L1 - 0.6) / L1
    M.quad((*A0, zb0), (*A2, zb2), (*A1, zt1), (*A0, zt0), 'wood')          # one side
    M.quad((*B0, zt0), (*B1, zt1), (*B2, zb2), (*B0, zb0), 'wood')          # the other
    M.quad((*A0, zb0), (*B0, zb0), (*B2, zb2), (*A2, zb2), 'wood')          # its underside
    M.quad((*A2, zb2), (*B2, zb2), (*B1, zt1), (*A1, zt1), 'wood')          # the slanted cut
    PA, PB = A0 + n * OVH, B0 + n * OVH                                     # its top, past the fascia
    zp = zt0 + (zt1 - zt0) * OVH / L1
    M.quad((*PA, zp), (*A1, zt1), (*B1, zt1), (*PB, zp), 'wood')
    s += 2.3


def hump(x, y, ln, wd, ht):
    """A long rounded hump on the roof, its rim sunk into the roof."""
    ax = HUMP_AXIS.normalized()
    bx = Vector((-ax.y, ax.x))
    segs, rings = 12, 3
    base = [roof_h(x + ax.x * ln / 2 * math.cos(2 * math.pi * k / segs) + bx.x * wd / 2 * math.sin(2 * math.pi * k / segs),
                   y + ax.y * ln / 2 * math.cos(2 * math.pi * k / segs) + bx.y * wd / 2 * math.sin(2 * math.pi * k / segs))
            for k in range(segs)]
    z0 = min(base) - 0.15
    zc = roof_h(x, y) + ht

    def pt(r, k):
        a = 2 * math.pi * k / segs
        q = Vector((x, y)) + ax * (ln / 2 * r * math.cos(a)) + bx * (wd / 2 * r * math.sin(a))
        zb = base[k % segs] - 0.15
        return (q.x, q.y, zb + (zc - zb) * (1 - r * r) ** 0.85)
    rs = [1.0, 0.82, 0.6, 0.32]
    for ri in range(len(rs) - 1):
        for k in range(segs):
            M.quad(pt(rs[ri], k), pt(rs[ri], k + 1), pt(rs[ri + 1], k + 1), pt(rs[ri + 1], k), 'hump')
    for k in range(segs):
        M.poly([pt(rs[-1], k), pt(rs[-1], k + 1), (x, y, zc)], 'hump')


for h in HUMPS:
    hump(*h)

# ---- 2. the walls: the curved glass wall, the doors at the waist, dark stone elsewhere ------
for i in range(N):
    j = (i + 1) % N
    a, b = P[i], P[j]
    ta, tb = WALL_TOP[i], WALL_TOP[j]
    if in_run(i, GLASS_RUN):
        M.quad((*a, ZB), (*b, ZB), (*b, FLOOR), (*a, FLOOR), 'stone')                     # the stone base
        mid = FLOOR + 2.9
        ga, gb = min(GLASS_TOP, ta - 0.7), min(GLASS_TOP, tb - 0.7)                        # the glass's top
        wall(a, b, FLOOR, mid, lit())                                                      # two rows of glass
        M.quad((*a, mid), (*b, mid), (*b, gb), (*a, ga), lit())
        M.quad((*a, ga), (*b, gb), (*b, tb), (*a, ta), 'metal')                             # the grey band
        side = Side(a.to_tuple(), b.to_tuple())
        band(a, b, FLOOR - 0.12, FLOOR + 0.05, 0.08, 'frame', ends=False)
        band(a, b, mid - 0.06, mid + 0.06, 0.08, 'frame', ends=False)
        gt = min(ga, gb)
        band(a, b, gt - 0.1, gt + 0.04, 0.08, 'frame', ends=False)
        k = max(1, round(side.L / 1.8))
        for m in range(k + 1):
            pier(side, side.L * m / k if 0 < m < k else (0.06 if m == 0 else side.L - 0.06), 0.12, 0.09,
                 FLOOR, gt, 'frame')
    elif in_run(i, DOOR_RUN):
        dt = FLOOR + 3.2
        M.quad((*a, ZB), (*b, ZB), (*b, FLOOR), (*a, FLOOR), 'stone')
        wall(a, b, FLOOR, dt, 'glass')
        M.quad((*a, dt), (*b, dt), (*b, tb), (*a, ta), 'stone')
        side = Side(a.to_tuple(), b.to_tuple())
        band(a, b, dt - 0.1, dt + 0.05, 0.1, 'frame', ends=False)
        k = max(1, round(side.L / 1.3))
        for m in range(1, k):
            pier(side, side.L * m / k, 0.1, 0.1, FLOOR, dt, 'frame')
    else:
        M.quad((*a, ZB), (*b, ZB), (*b, tb), (*a, ta), 'stone')

# the lamps under the eaves over the glass wall and the doors
for i in list(range(*GLASS_RUN)) + list(range(*DOOR_RUN)):
    j = (i + 1) % N
    for f in (0.5,):
        p = P[i].lerp(P[j], f) + EDGE_N[i] * (OVH * 0.45)
        z = soffit_z(i, 0.45) * (1 - f) + soffit_z(j, 0.45) * f - 0.03
        M.poly([(p.x - 0.18, p.y - 0.18, z), (p.x - 0.18, p.y + 0.18, z), (p.x + 0.18, p.y + 0.18, z),
                (p.x + 0.18, p.y - 0.18, z)], 'lamp')

# ---- 3. the drum of rusted steel panels at the west end --------------------------------------
cx_, cy_, R, DH = DRUM
g0 = ground(cx_, cy_)
segs = 14
for k in range(segs):      # its concrete base
    a0, a1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
    p0 = (cx_ + (R + 0.2) * math.cos(a0), cy_ + (R + 0.2) * math.sin(a0))
    p1 = (cx_ + (R + 0.2) * math.cos(a1), cy_ + (R + 0.2) * math.sin(a1))
    M.quad((*p0, g0 - 1.0), (*p1, g0 - 1.0), (*p1, g0 + 0.9), (*p0, g0 + 0.9), 'concrete')
    M.poly([(*p0, g0 + 0.9), (*p1, g0 + 0.9), (cx_, cy_, g0 + 0.9)], 'concrete')
for k in range(segs):      # the panels, each a little apart and stepped in and out
    a0 = 2 * math.pi * (k + 0.06) / segs
    a1 = 2 * math.pi * (k + 0.94) / segs
    r = R + (0.12 if k % 2 else 0.0)
    top = g0 + DH - (0.6 if k % 3 == 1 else 0.0)
    o0 = (cx_ + r * math.cos(a0), cy_ + r * math.sin(a0))
    o1 = (cx_ + r * math.cos(a1), cy_ + r * math.sin(a1))
    i0 = (cx_ + (r - 0.14) * math.cos(a0), cy_ + (r - 0.14) * math.sin(a0))
    i1 = (cx_ + (r - 0.14) * math.cos(a1), cy_ + (r - 0.14) * math.sin(a1))
    zb = g0 + 0.9
    M.quad((*o0, zb), (*o1, zb), (*o1, top), (*o0, top), 'rust')
    M.quad((*i1, zb), (*i0, zb), (*i0, top), (*i1, top), 'rust')
    M.quad((*o0, top), (*o1, top), (*i1, top), (*i0, top), 'rust')
    M.quad((*i0, zb), (*o0, zb), (*o0, top), (*i0, top), 'rust')
    M.quad((*o1, zb), (*i1, zb), (*i1, top), (*o1, top), 'rust')

# ---- 4. the terrace in front of the glass, its fire bowl and boulders ------------------------
TZ = FLOOR - 0.05
M.poly([(x, y, TZ) for x, y in TERRACE], 'concrete')
for k in range(4):                          # its stone edge, from the drum round to the planter wall
    a, b = Vector(TERRACE[k]), Vector(TERRACE[k + 1])
    M.quad((*a, ground(*a) - 0.4), (*b, ground(*b) - 0.4), (*b, TZ), (*a, TZ), 'stone')
fb = Vector((-21.3, 1.0))                  # the fire bowl, with its fire glowing at night
for k in range(10):
    a0, a1 = 2 * math.pi * k / 10, 2 * math.pi * (k + 1) / 10
    q = lambda a, r, z: (fb.x + r * math.cos(a), fb.y + r * math.sin(a), TZ + z)
    M.quad(q(a0, 0.3, 0.0), q(a1, 0.3, 0.0), q(a1, 0.75, 0.55), q(a0, 0.75, 0.55), 'rust')
    M.poly([q(a0, 0.68, 0.5), q(a1, 0.68, 0.5), (fb.x, fb.y, TZ + 0.5)], 'fire')


def boulder(x, y, sx, sy, sz, turn):
    rings, sg = 3, 6
    c, s_ = math.cos(turn), math.sin(turn)

    def pt(i, k):
        th = math.pi * i / rings
        a = 2 * math.pi * k / sg + (0.3 if i % 2 else 0)
        lx, ly = sx * math.sin(th) * math.cos(a), sy * math.sin(th) * math.sin(a)
        return (x + lx * c - ly * s_, y + lx * s_ + ly * c, TZ - 0.2 + sz * (1 - math.cos(th)) * 0.5 * 1.15)
    for i in range(rings):
        for k in range(sg):
            if i == 0:
                M.poly([pt(0, 0), pt(1, k + 1), pt(1, k)], 'boulder')
            elif i == rings - 1:
                M.poly([pt(i, k), pt(i, k + 1), pt(rings, 0)], 'boulder')
            else:
                M.quad(pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k), 'boulder')


boulder(-19.2, 0.0, 0.9, 0.6, 0.8, 0.4)
boulder(-17.4, -1.4, 1.3, 0.7, 0.7, 0.9)
boulder(-23.4, -0.3, 0.8, 0.6, 0.7, 2.0)

# ---- 5. the planter wall along the south-west side --------------------------------------------
PL = [P[i] + VERT_N[i] * 2.3 for i in range(11, 28)]   # from the terrace to the south-east end
for k in range(len(PL) - 1):
    a, b = PL[k], PL[k + 1]
    za, zb = ground(*a) + 1.1, ground(*b) + 1.1
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a - n * 0.45, b - n * 0.45
    M.quad((*a, ground(*a) - 0.5), (*b, ground(*b) - 0.5), (*b, zb), (*a, za), 'stone')      # its face
    M.quad((*a, za), (*b, zb), (*b2, zb), (*a2, za), 'stone')                                 # its top
for k in range(len(PL) - 1):            # the planting behind it, back to the building
    i = 11 + k
    a, b = PL[k] - (PL[k] - P[i]).normalized() * 0.45, PL[k + 1] - (PL[k + 1] - P[i + 1]).normalized() * 0.45
    za, zb = ground(*PL[k]) + 0.95, ground(*PL[k + 1]) + 0.95
    M.quad((*a, za), (*b, zb), (*P[i + 1], zb), (*P[i], za), 'bed')

# ---- 6. the sign wall by the street, with WASHINGTON STATE UNIVERSITY and the Cougar shield ---
SW_ = [Vector(p) for p in SIGN_WALL]
SARC = [0.0]
for k in range(1, len(SW_)):
    SARC.append(SARC[-1] + (SW_[k] - SW_[k - 1]).length)


def sign_at(s, out=0.0):
    s = min(max(s, 0), SARC[-1] - 1e-4)
    k = max(i for i in range(len(SW_) - 1) if SARC[i] <= s)
    t = (SW_[k + 1] - SW_[k]).normalized()
    n = Vector((t.y, -t.x))
    return SW_[k] + t * (s - SARC[k]) + n * out


def sign_top(s):
    p = sign_at(s)
    return ground(*p) + 2.2


for k in range(len(SW_) - 1):
    a, b = SW_[k], SW_[k + 1]
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a - n * 0.6, b - n * 0.6
    za, zb = sign_top(SARC[k]), sign_top(SARC[k + 1])
    M.quad((*a, ground(*a) - 0.6), (*b, ground(*b) - 0.6), (*b, zb), (*a, za), 'stone')
    M.quad((*b2, ground(*b2) - 0.6), (*a2, ground(*a2) - 0.6), (*a2, za), (*b2, zb), 'stone')
    M.quad((*a, za + 0.12), (*b, zb + 0.12), (*b2, zb + 0.12), (*a2, za + 0.12), 'stone')
    M.quad((*a, za), (*b, zb), (*b, zb + 0.12), (*a, za + 0.12), 'stone')
for p, q in ((SW_[0], SW_[0] + (lambda t: Vector((-t.y, t.x)))((SW_[1] - SW_[0]).normalized()) * 0.6),):
    M.quad((*q, ground(*q) - 0.6), (*p, ground(*p) - 0.6), (*p, sign_top(0) + 0.12), (*q, sign_top(0) + 0.12), 'stone')
pe = SW_[-1]
te = (SW_[-1] - SW_[-2]).normalized()
qe = pe - Vector((te.y, -te.x)) * 0.6
M.quad((*pe, ground(*pe) - 0.6), (*qe, ground(*qe) - 0.6), (*qe, sign_top(SARC[-1]) + 0.12), (*pe, sign_top(SARC[-1]) + 0.12), 'stone')

FONT = {   # 5 x 7 block letters, top row first
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'N': ['X...X', 'XX..X', 'XX..X', 'X.X.X', 'X..XX', 'X..XX', 'X...X'],
    'G': ['.XXX.', 'X...X', 'X....', 'X.XXX', 'X...X', 'X...X', '.XXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
}


def glyph_rects(ch):
    """The letter as rectangles (col0, col1, row0, row1), rows counted from the top."""
    rows = FONT[ch]
    runs = []
    for r, line in enumerate(rows):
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


def face_quad(s0, s1, z0, z1, out, mat):
    a, b = sign_at(s0, out), sign_at(s1, out)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


WORDS = ['WASHINGTON', 'STATE', '#', 'UNIVERSITY']
CAP, SMALL = 0.78, 0.62           # the first letter of each word stands taller, as on the real sign
SPACE = 0.34


def word_len(w):
    if w == '#':
        return 1.0
    return sum((CAP if k == 0 else SMALL) / 7 * 6 for k in range(len(w))) - SMALL / 7


total = sum(word_len(w) for w in WORDS) + SPACE * (len(WORDS) - 1)
s = SARC[3] + 3.0 - total / 2          # centred a little east of the wall's middle
base = min(sign_top(s), sign_top(s + total)) - 1.35
for w in WORDS:
    if w == '#':
        # the Cougar shield: a silver edge, the crimson shield and the grey Cougar head on it
        cs = s + 0.5

        def shield(scale, out, mat):
            pts = [(-0.45, 1.0), (-0.45, 0.35), (-0.3, 0.1), (0, -0.06), (0.3, 0.1), (0.45, 0.35), (0.45, 1.0)]
            M.poly([(*sign_at(cs + x * scale, out), base + 0.06 + (y - 0.47) * scale + 0.47) for x, y in pts], mat)
        shield(1.12, 0.05, 'letters')
        shield(1.0, 0.07, 'crimson')
        head = list(reversed([(0.3, 0.7), (0.3, 0.5), (0.24, 0.32), (0.1, 0.22), (-0.08, 0.25), (-0.22, 0.34), (-0.28, 0.46),
                (-0.36, 0.5), (-0.3, 0.62), (-0.12, 0.78), (0.05, 0.82), (0.15, 0.92), (0.25, 0.85)]))
        M.poly([(*sign_at(cs + x, 0.09), base + 0.06 + y) for x, y in head], 'grey')
        s += 1.0 + SPACE
        continue
    for k, ch in enumerate(w):
        h = CAP if k == 0 else SMALL
        u = h / 7
        for c0, c1, r0, r1 in glyph_rects(ch):
            face_quad(s + c0 * u, s + c1 * u, base + (7 - r1) * u, base + (7 - r0) * u, 0.06, 'letters')
        s += u * 6
    s += SPACE - SMALL / 7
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
HI = 12.0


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
