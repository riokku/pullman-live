# Builds The Spark: Academic Innovation Hub for Pullman Live, remade from photos (decision 0096): its
# true shape, painted in the storybook style.
#
# Its shape and heights come from the 2024 lidar survey, and its look from WSU's photo of its
# south-east corner. It stands south of the Owen Science and Engineering Library, on ground that
# falls about 6 m from its north-east corner to its south-west:
#   - a four-storey block of red-brown terracotta with a raised box on its roof, and a three-storey
#     block on its south side, both with tall window bays running up through the floors;
#   - at the south-east corner, where the tall block stands out past the south block, a two-storey
#     glass lobby under a deep canopy, with a two-storey glass bay hung out over it;
#   - a lower wing at the north-west corner, a second canopy over the north-east door, and glass
#     bays standing out from the walls.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building stands about 3.9 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I the_spark.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "The Spark: Academic Innovation Hub" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/the_spark.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'the_spark'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the building's own frame: u across (east), v along (north), turned 3.9 degrees --------
TURN = math.radians(3.9)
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
    'brick': ('brick', (0.36, 0.1, 0.065)),           # the red-brown terracotta
    'frame': ('siding', (0.11, 0.12, 0.13)),          # the dark window frames and canopy edges
    'cap': ('siding', (0.24, 0.09, 0.06)),            # the copings, a shade darker than the walls
    'soffit': ('trim', (0.8, 0.79, 0.75)),            # the canopies' undersides
    'lamp': ('lamp', (1.0, 0.86, 0.55)),              # the canopies' lamps
    'concrete': ('stone', (0.66, 0.65, 0.62)),        # the base and the planter wall
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roofs
    'screen': ('siding', (0.45, 0.47, 0.48)),         # the machinery's screen
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'curtain': ('glass', (0.13, 0.25, 0.29)),         # the lobby and the glass bays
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

# ---- the plan (in the building's frame) and its heights ------------------------------------
# the OpenStreetMap outline, tidied to right angles, anticlockwise from the west side
OUTLINE = [(-28.7, -5.45), (-21.95, -5.45), (-21.95, -16.3), (-19.2, -16.3), (-19.2, -24.1), (19.5, -24.1),
           (19.5, -16.3), (25.5, -16.3), (25.5, 11.65), (19.3, 11.65), (19.3, 21.24), (-2.7, 21.24),
           (-2.7, 31.35), (-28.7, 31.35)]
B = 99.0
# the blocks: (u0, u1, v0, v1, top of the walls over Z = 0, what they are), from the lidar survey
BLOCKS = [
    (-B, -2.7, 21.24, B, 11.8, 'low'),         # the lower wing at the north-west corner
    (-B, B, -B, -16.3, 16.4, 'south'),         # the three-storey south block
    (-B, -19.2, -16.3, 21.24, 21.8, 'main'),   # the four-storey main block, in four so that each
    (-19.2, -2.7, -16.3, 21.24, 21.8, 'main'), # of its sides meets one neighbour
    (-2.7, 19.5, -16.3, 21.24, 21.8, 'main'),
    (19.5, B, -16.3, 21.24, 21.8, 'main'),
]
ROOF_DROP = 0.6                                # the roofs sit this far below the copings
FLOORS = [2.5, 7.4, 12.2, 17.0]                # the floors, from the south-east door's level
RAISED = (-20.0, 18.0, -4.5, 12.0, 26.9)       # the raised box on the main block's roof
MECH = (-10.0, 16.0, -10.5, -4.5, 24.0)        # the machinery's screened box beside it
CANOPIES = [(19.5, 26.2, -21.8, -16.3, 9.1),   # the deep canopy over the south-east door
            (19.3, 25.5, 11.65, 20.4, 9.2)]    # and the one over the north-east door


def clip(poly, u0, u1, v0, v1):
    """The part of a polygon inside the box u0..u1, v0..v1."""
    def cut(pts, inside, cross):
        out = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if inside(p):
                if not inside(q):
                    out.append(cross(q, p))
                out.append(p)
            elif inside(q):
                out.append(cross(q, p))
        return out

    def at_u(u):
        return lambda q, p: (u, q[1] + (p[1] - q[1]) * (u - q[0]) / (p[0] - q[0]))

    def at_v(v):
        return lambda q, p: (q[0] + (p[0] - q[0]) * (v - q[1]) / (p[1] - q[1]), v)

    pts = list(poly)
    for inside, cross in ((lambda p: p[0] >= u0, at_u(u0)), (lambda p: p[0] <= u1, at_u(u1)),
                          (lambda p: p[1] >= v0, at_v(v0)), (lambda p: p[1] <= v1, at_v(v1))):
        pts = cut(pts, inside, cross)
        if not pts:
            break
    # drop repeated corners, and corners in a straight line (or doubling back) with their neighbours
    changed = True
    while changed and len(pts) > 2:
        changed = False
        for i in range(len(pts)):
            a, p, q = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
            cr = (p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])
            if abs(cr) < 1e-6 or math.dist(a, p) < 1e-6:
                del pts[i]
                changed = True
                break
    return pts


def inside_outline(p):
    x, y = p
    hit = False
    for (ax, ay), (bx, by) in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            hit = not hit
    return hit


def block_at(p):
    if not inside_outline(p):
        return None
    for k, (u0, u1, v0, v1, top, kind) in enumerate(BLOCKS):
        if u0 <= p[0] < u1 and v0 <= p[1] < v1:
            return k
    return None


def g_at(side, s):
    return ground_l(*side.at(s))


def glass_wall(side, s0, s1, z0, z1, out, bay, rows=()):
    """A wall of tinted glass from s0 to s1 in a dark frame, with mullions about `bay` apart and
    transoms at the heights in `rows`."""
    wall(side.at(s0, out), side.at(s1, out), z0, z1, 'curtain')
    m = max(1, round((s1 - s0) / bay))
    for k in range(m + 1):
        pier(side, s0 + (s1 - s0) * k / m, 0.14, out + 0.08, z0, z1, 'frame')
    for z in (z0, *rows, z1 - 0.14):
        band(side.at(s0, out), side.at(s1, out), z, z + 0.14, 0.06, 'frame', ends=False)


def bay(side, s, w, top, floors, zmin=0.0):
    """A tall window bay running up through the floors: a dark frame, the glass, and a dark
    panel at each floor."""
    g = max(g_at(side, s - w / 2), g_at(side, s + w / 2))
    z0 = max(g + 0.7, zmin)
    z1 = top - 1.7
    if z1 - z0 < 2.0:
        return
    wall(side.at(s - w / 2 - 0.14, 0.04), side.at(s + w / 2 + 0.14, 0.04), z0 - 0.14, z1 + 0.14, 'frame')
    wall(side.at(s - w / 2, 0.07), side.at(s + w / 2, 0.07), z0, z1, lit())
    for f in floors:
        if z0 + 1.2 < f < z1 - 1.2:
            wall(side.at(s - w / 2, 0.1), side.at(s + w / 2, 0.1), f - 0.45, f + 0.25, 'frame')
    pier(side, s, 0.1, 0.12, z0, z1, 'frame')                       # its middle mullion


def bays(side, s0, s1, pitch, w, top, floors, zmin=0.0):
    m = max(1, round((s1 - s0) / pitch))
    for k in range(m):
        bay(side, s0 + (s1 - s0) * (k + 0.5) / m, w, top, floors, zmin)


def glass_box(side, s0, s1, z0, z1, out, rows=()):
    """A glass bay standing `out` metres out from a side, from s0 to s1 and z0 to z1, in a dark
    frame."""
    a, b = side.at(s0), side.at(s1)
    A, B2 = side.at(s0, out), side.at(s1, out)
    for p, q in ((a, A), (B2, b)):                              # its ends, glass
        wall(p, q, z0, z1, 'curtain')
    M.quad((*A, z1), (*B2, z1), (*b, z1), (*a, z1), 'frame')    # its top and underside
    M.quad((*a, z0), (*b, z0), (*B2, z0), (*A, z0), 'frame')
    glass_wall(side, s0, s1, z0, z1, out, 1.5, rows=rows)
    band(A, B2, z1 - 0.1, z1 + 0.25, 0.08, 'frame')              # its thick dark edge
    band(A, B2, z0 - 0.25, z0 + 0.1, 0.08, 'frame')


# ---- 1. the blocks: walls on the outside, a step of wall where a block rises over its neighbour,
#         copings and flat roofs ----------------------------------------------------------------
for k, (u0, u1, v0, v1, top, kind) in enumerate(BLOCKS):
    poly = clip(OUTLINE, u0, u1, v0, v1)
    if len(poly) < 3:
        continue
    roof = top - ROOF_DROP
    M.poly([(*p, roof) for p in poly], 'roof')
    for a, b in zip(poly, poly[1:] + poly[:1]):
        side = Side(a, b)
        if side.L < 0.05:
            continue
        nb = block_at(side.at(side.L / 2, 0.08))
        if nb is None:
            z0 = ZB
            g = min(g_at(side, 0), g_at(side, side.L))
            wall(side.a, side.b, ZB, g + 0.5, 'concrete')               # a concrete base
            wall(side.a, side.b, g + 0.5, top, 'brick')
        elif BLOCKS[nb][4] < top:
            wall(side.a, side.b, BLOCKS[nb][4] - ROOF_DROP, top, 'brick')  # a step above a lower neighbour's roof
        else:
            continue
        wall(side.at(side.L, -0.3), side.at(0, -0.3), roof, top, 'brick')     # the parapet's back
        M.quad((*side.at(0, 0.08), top), (*side.at(side.L, 0.08), top),
               (*side.at(side.L, -0.3), top), (*side.at(0, -0.3), top), 'cap')
        band(side.a, side.b, top - 0.3, top, 0.08, 'cap', ends=False)

sides = [Side(a, b) for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1])]
(s_notch, w_notch, s_step, w_south, south, e_south, s_main, east, n_ne, e_ne, north,
 e_wing, n_wing, west) = sides

# ---- 2. the south-east corner: the glass lobby, the deep canopy and the glass bay over it -----
glass_wall(e_south, 0.0, e_south.L, g_at(e_south, e_south.L) + 0.1, 9.1, 0.04, 1.6, rows=[5.6])
glass_wall(s_main, 0.0, s_main.L, g_at(s_main, 0.0) + 0.1, 9.1, 0.04, 1.6, rows=[5.6])
glass_box(s_main, 0.3, s_main.L - 0.3, 10.4, 19.8, 1.2, rows=[15.0, 15.25])
for u0, u1, v0, v1, z in CANOPIES:
    M.box(u0, u1, v0, v1, z, z + 0.8, 'frame', skip=('B',))                 # its thick dark edge
    M.poly([(u0 + 0.1, v0 + 0.1, z - 0.01), (u0 + 0.1, v1 - 0.1, z - 0.01), (u1 - 0.1, v1 - 0.1, z - 0.01),
            (u1 - 0.1, v0 + 0.1, z - 0.01)], 'soffit')
    cu, cv = u1 - 0.6, (v0 + 0.6 if v0 < 0 else v1 - 0.6)                   # its post at the outer corner
    M.box(cu - 0.2, cu + 0.2, cv - 0.2, cv + 0.2, ground_l(cu, cv) - 0.5, z, 'frame', skip=('B', 'T'))
    for i in range(3):                                                      # its lamps
        for j in range(2):
            lu = u0 + (u1 - u0) * (i + 0.5) / 3
            lv = v0 + (v1 - v0) * (j + 0.5) / 2
            M.poly([(lu - 0.14, lv - 0.14, z - 0.03), (lu - 0.14, lv + 0.14, z - 0.03),
                    (lu + 0.14, lv + 0.14, z - 0.03), (lu + 0.14, lv - 0.14, z - 0.03)], 'lamp')
# the north-east door: glass under its canopy
glass_wall(n_ne, 0.0, n_ne.L, g_at(n_ne, 0.0) + 0.1, 9.2, 0.04, 1.6)
glass_wall(e_ne, 0.0, e_ne.L * 0.45, g_at(e_ne, 0.0) + 0.1, 9.2, 0.04, 1.6)

# ---- 3. the tall window bays, and the glass bays standing out from the walls -----------------
SF = FLOORS[:3]
bays(south, 0.6, 27.6, 3.7, 1.7, 16.4, SF)                     # the south block's south side
glass_box(south, 29.2, 33.4, 6.8, 14.6, 0.9, rows=[11.2])      # its glass bay near the east end
bays(south, 34.6, south.L - 0.6, 3.7, 1.7, 16.4, SF)
bays(w_south, 0.6, w_south.L - 0.6, 3.7, 1.7, 16.4, SF)        # the south block's west end
bays(s_step, 0.6, s_step.L - 0.6, 3.0, 1.6, 21.8, FLOORS)
bays(w_notch, 0.6, w_notch.L - 0.6, 3.6, 1.7, 21.8, FLOORS)
bays(s_notch, 0.5, s_notch.L - 0.5, 3.4, 1.7, 21.8, FLOORS)
# the east side: glass at the foot of its south half, bays above, and glass bays near the top
glass_wall(east, 0.0, 12.0, g_at(east, 0.0) + 0.1, 9.1, 0.04, 1.6, rows=[5.6])
for k in range(3):
    s = 2.0 + 4.0 * k
    wall(east.at(s - 0.9 - 0.14, 0.04), east.at(s + 0.9 + 0.14, 0.04), 10.2, 20.1, 'frame')
    wall(east.at(s - 0.9, 0.07), east.at(s + 0.9, 0.07), 10.35, 19.95, lit())
    wall(east.at(s - 0.9, 0.1), east.at(s + 0.9, 0.1), FLOORS[3] - 0.45, FLOORS[3] + 0.25, 'frame')
for s0, s1 in ((14.0, 26.0),):
    glass_box(east, s0, s1, 12.4, 19.9, 0.6, rows=[16.8, 17.05])
bays(east, 12.6, 26.4, 3.5, 1.7, 21.8 - 9.6, FLOORS)           # under the glass bay, its lower floors
bays(e_ne, e_ne.L * 0.5, e_ne.L - 0.5, 3.4, 1.7, 21.8, FLOORS)
bays(north, 0.6, north.L - 0.6, 3.7, 1.7, 21.8, FLOORS)        # the main block's north side
bays(e_wing, 0.6, e_wing.L - 0.6, 3.4, 1.7, 11.8, FLOORS)      # the lower wing
bays(n_wing, 0.6, n_wing.L - 0.6, 3.7, 1.7, 11.8, FLOORS)
bays(west, 0.6, 9.6, 3.2, 1.7, 11.8, FLOORS)
bays(west, 10.4, west.L - 0.6, 3.6, 1.7, 21.8, FLOORS)
# the main block's walls over the lower wing
for a, b in (((-2.7, 21.24), (-28.7, 21.24)),):
    bays(Side(a, b), 0.6, 26.0 - 0.6, 3.7, 1.7, 21.8, [17.0], zmin=12.8)

# ---- 4. on the roof: the raised box with a band of high windows, and the machinery's screen ----
RB = 21.8 - ROOF_DROP
u0, u1, v0, v1, top = RAISED
M.box(u0, u1, v0, v1, RB, top - ROOF_DROP, 'brick', skip=('B', 'T'))
M.poly([(u0, v0, top - ROOF_DROP), (u1, v0, top - ROOF_DROP), (u1, v1, top - ROOF_DROP), (u0, v1, top - ROOF_DROP)], 'roof')
for a, b in (((u0, v0), (u1, v0)), ((u1, v0), (u1, v1)), ((u1, v1), (u0, v1)), ((u0, v1), (u0, v0))):
    side = Side(a, b)
    band(side.a, side.b, top - ROOF_DROP - 0.3, top - ROOF_DROP, 0.08, 'cap', ends=False)
    if side.L > 20:                                             # its long sides' band of high windows
        glass_wall(side, 0.8, side.L - 0.8, RB + 1.2, top - ROOF_DROP - 0.8, 0.04, 2.4)
u0, u1, v0, v1, top = MECH
M.box(u0, u1, v0, v1, RB, top, 'screen', skip=('B', 'N'))
band(Vector((u0, v0)), Vector((u1, v0)), top - 0.25, top, 0.05, 'frame', ends=False)

# ---- 5. the planter wall in front of the south-east door ------------------------------------
for k in range(4):
    a, b = 4.0 + 3.4 * k, 4.0 + 3.4 * (k + 1)
    za, zb = ground_l(a, -27.6) + 1.0, ground_l(b, -27.6) + 1.0
    pa, pb = (a, -27.6), (b, -27.6)
    M.quad((*pa, ZB), (*pb, ZB), (*pb, zb), (*pa, za), 'concrete')
    M.quad((b, -27.0, ZB), (a, -27.0, ZB), (a, -27.0, za), (b, -27.0, zb), 'concrete')
    M.quad((a, -27.6, za), (b, -27.6, zb), (b, -27.0, zb), (a, -27.0, za), 'concrete')
M.quad((4.0, -27.0, ZB), (4.0, -27.6, ZB), (4.0, -27.6, ground_l(4.0, -27.6) + 1.0), (4.0, -27.0, ground_l(4.0, -27.6) + 1.0), 'concrete')
M.quad((17.6, -27.6, ZB), (17.6, -27.0, ZB), (17.6, -27.0, ground_l(17.6, -27.6) + 1.0), (17.6, -27.6, ground_l(17.6, -27.6) + 1.0), 'concrete')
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
