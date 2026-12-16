# Builds the PACCAR Environmental Technology Building for Pullman Live, remade from photos (decision
# 0095): its true shape, painted in the storybook style.
#
# Its shape and heights come from the 2024 lidar survey, and its look from WSU's photos and the
# architects' drawing. It stands on the south side of East Grimes Way, where Northeast Lincoln Drive
# meets it, on ground that rises to a grassy bank in the south-west:
#   - a five-storey laboratory block of dark red brick, its windows in tall strips with white
#     panels between the floors, a big window wall facing the street, a white penthouse on the
#     roof and two exhaust stacks;
#   - at the north-west corner, a glass box over the front door, held up on wooden posts, with a
#     wooden ceiling lit by small lamps, and finned glass beside it;
#   - behind it, a tall wing clad in white metal with a two-storey glass room hung out over its
#     west side, a lower white box with tall narrow windows, and a long low wing running south.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building stands about 3.35 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end. Its
# walls follow the lidar survey, which puts the laboratory block's south side about 4 m further
# south than the OpenStreetMap outline does.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I paccar.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "PACCAR Environmental Technology" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/paccar.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'paccar'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the building's own frame: u across (east), v along (north), turned 3.35 degrees -------
TURN = math.radians(3.35)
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
    'brick': ('brick', (0.3, 0.085, 0.05)),           # the dark red brick
    'strip': ('trim', (0.86, 0.87, 0.86)),            # the white panels between the strip windows
    'metal': ('trim', (0.93, 0.94, 0.94)),           # the white metal cladding
    'fin': ('trim', (0.74, 0.76, 0.77)),              # the metal fins
    'frame': ('siding', (0.34, 0.36, 0.38)),          # the window frames
    'cap': ('siding', (0.7, 0.71, 0.72)),             # the copings
    'wood': ('wood', (0.62, 0.36, 0.17)),             # the wooden posts and ceiling
    'lamp': ('lamp', (1.0, 0.86, 0.55)),              # the ceiling's small lamps
    'concrete': ('stone', (0.64, 0.63, 0.6)),         # the base, steps and stacks' feet
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roofs
    'stack': ('iron', (0.5, 0.52, 0.53)),             # the exhaust stacks
    'door': ('wood', (0.4, 0.22, 0.12)),              # the side door
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'curtain': ('glass', (0.13, 0.25, 0.29)),         # the glass box and window walls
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
# the walls as the lidar survey finds them, anticlockwise from the laboratory block's south-east
OUTLINE = [(54.8, -12.4), (54.8, 18.0), (-1.5, 18.0), (-1.5, 21.1), (-13.3, 21.1), (-13.3, 13.6),
           (-20.3, 13.6), (-20.3, -10.5), (-16.5, -10.5), (-16.5, -29.5), (-1.5, -29.5), (-1.5, -12.4)]
B = 99.0
# the blocks: (u0, u1, v0, v1, top of the walls over Z = 0, what they are), from the lidar survey
BLOCKS = [
    (-B, B, -B, -12.4, 11.4, 'low'),            # the long low wing running south
    (-B, -16.5, -12.4, -1.0, 7.6, 'low'),       # its foot on the west side
    (-B, -13.3, -1.0, B, 11.3, 'box'),          # the white box with tall narrow windows
    (-13.3, -1.5, 8.3, B, 15.2, 'glass'),       # the glass box over the front door
    (-16.5, -13.3, -12.4, 8.3, 22.4, 'tall'),   # the tall white wing (in two, so that its walls
    (-13.3, -1.5, -12.4, 8.3, 22.4, 'tall'),    # step down to the right neighbour)
    (-1.5, B, 8.3, B, 23.2, 'brick'),           # the laboratory block (likewise in two)
    (-1.5, B, -B, 8.3, 23.2, 'brick'),
]
ROOF_DROP = 0.6                                 # the roofs sit this far below the copings
FLOORS = [1.0, 5.2, 9.4, 13.6, 17.8]            # the laboratory block's five floors
DOOR_Z = 1.0                                    # the front door's floor, a few steps up from the street
SOFFIT = 4.6                                    # the wooden ceiling under the glass box
HANG = (-20.6, -15.4, 1.2, 11.4, 13.4, 22.3)    # the glass room hung out over the north-west corner


def facing(pts, out, mat):
    """A face from pts, turned so that it faces `out` (a direction)."""
    p = [Vector(q) for q in pts]
    n = Vector((0.0, 0.0, 0.0))
    for a, b in zip(p, p[1:] + p[:1]):
        n += Vector((a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x))
    M.poly(p if n.dot(Vector(out)) >= 0 else list(reversed(p)), mat)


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


def window(side, s, w, z0, z1, mat=None, frame='frame'):
    """A window at s on a side: a frame and its glass."""
    a, b = s - w / 2, s + w / 2
    wall(side.at(a - 0.1, 0.04), side.at(b + 0.1, 0.04), z0 - 0.1, z1 + 0.1, frame)
    wall(side.at(a, 0.07), side.at(b, 0.07), z0, z1, mat or lit())


def glass_wall(side, s0, s1, z0, z1, out, bay, rows=(), frame_from=None):
    """A wall of tinted glass from s0 to s1 in a grey frame, with mullions about `bay` apart and
    transoms at the heights in `rows`."""
    wall(side.at(s0, out), side.at(s1, out), z0, z1, 'curtain')
    m = max(1, round((s1 - s0) / bay))
    for k in range(m + 1):
        pier(side, s0 + (s1 - s0) * k / m, 0.12, out + 0.08, z0 if frame_from is None else frame_from, z1, 'frame')
    for z in (z0, *rows, z1 - 0.12):
        band(side.at(s0, out), side.at(s1, out), z, z + 0.12, 0.06, 'frame', ends=False)


def fins(side, s0, s1, z0, z1, n, depth=0.55, mat='fin'):
    """Upright metal fins standing out from a side, n of them from s0 to s1, turned a little."""
    for k in range(n):
        s = s0 + (s1 - s0) * (k + 0.5) / n
        a, b = side.at(s - 0.2, 0.08), side.at(s + 0.2, depth)
        c, d = side.at(s + 0.26, depth - 0.04), side.at(s - 0.14, 0.04)
        for p, q in ((a, b), (b, c), (c, d), (d, a)):
            wall(p, q, z0, z1, mat)
        M.poly([(*a, z1), (*b, z1), (*c, z1), (*d, z1)], mat)


def strips(side, s0, s1, pitch, w=1.1):
    """The laboratory block's windows: tall strips, a white panel the whole height with a window
    for each floor."""
    m = max(1, int((s1 - s0) / pitch))
    for k in range(m):
        s = s0 + (s1 - s0) * (k + 0.5) / m
        g = max(g_at(side, s - w / 2), g_at(side, s + w / 2))
        z0 = max(FLOORS[0] + 0.5, g + 0.4)
        wall(side.at(s - w / 2, 0.04), side.at(s + w / 2, 0.04), z0, FLOORS[-1] + 3.4, 'strip')
        for f in FLOORS:
            w0 = max(f + 0.9, z0 + 0.1)
            if f + 3.3 - w0 > 1.0:
                wall(side.at(s - w / 2 + 0.12, 0.08), side.at(s + w / 2 - 0.12, 0.08), w0, f + 3.3, lit())


# ---- 1. the blocks: walls on the outside, a step of wall where a block rises over its neighbour,
#         copings and flat roofs ----------------------------------------------------------------
WALL = {'brick': 'brick', 'tall': 'metal', 'box': 'metal', 'low': 'metal', 'glass': 'curtain'}
faces = {}       # each block's outside sides: kind -> [(Side, z0, top)]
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
            z0 = ZB                                  # an outside wall
        elif BLOCKS[nb][4] < top:
            z0 = BLOCKS[nb][4] - ROOF_DROP           # a step above a lower neighbour's roof
        else:
            continue
        faces.setdefault(kind, []).append((side, z0, top))
        mat = WALL[kind]
        if kind == 'glass':
            wall(side.a, side.b, max(z0, SOFFIT), top, 'frame')     # behind the glass, set in below
        elif kind != 'brick' and z0 == ZB:
            wall(side.a, side.b, ZB, g_at(side, side.L / 2) + 0.6, 'concrete')   # a concrete base
            wall(side.a, side.b, g_at(side, side.L / 2) + 0.6, top, mat)
        else:
            wall(side.a, side.b, z0, top, mat)
        cap = 'cap' if kind == 'brick' else 'metal'
        wall(side.at(side.L, -0.3), side.at(0, -0.3), roof, top, mat if kind != 'glass' else 'frame')
        M.quad((*side.at(0, 0.08), top), (*side.at(side.L, 0.08), top),
               (*side.at(side.L, -0.3), top), (*side.at(0, -0.3), top), cap)
        band(side.a, side.b, top - 0.3, top, 0.08, cap, ends=False)

sides = [Side(a, b) for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1])]
east, north, glass_e, glass_n, glass_w, box_n, west, low_n, low_w, low_s, low_e, _ = sides


# ---- 2. the laboratory block: strip windows, the window wall to the street, the side door ------
# the north side, along Grimes Way (s runs from the east end to the west)
strips(north, 0.0, 31.0, 2.3)
glass_wall(north, 32.4, 43.6, FLOORS[0] + 0.6, FLOORS[3] + 4.0, 0.06, 1.9,
           rows=[f + 0.05 for f in FLOORS[1:4]] + [f + 2.1 for f in FLOORS[0:4]])
for k in range(6):                                     # the top floor's square windows over it
    window(north, 31.6 + 2.6 * k, 1.1, FLOORS[4] + 0.9, FLOORS[4] + 2.9)
for s in (47.4, 50.6):
    window(north, s, 1.1, FLOORS[4] + 0.9, FLOORS[4] + 2.9)
# the side door, under the wooden canopy
ds = 54.8 - 2.2
wall(north.at(ds - 0.65, 0.05), north.at(ds + 0.65, 0.05), DOOR_Z, DOOR_Z + 2.6, 'frame')
wall(north.at(ds - 0.5, 0.09), north.at(ds + 0.5, 0.09), DOOR_Z, DOOR_Z + 2.45, 'door')
# the east and south sides
strips(east, 1.0, east.L - 1.0, 2.6)
south = Side((-1.5, -12.4), (54.8, -12.4))
strips(south, 0.6, south.L - 0.6, 2.6)
# the west side, above the glass box: brick with a few windows
wb = Side((-1.5, 18.0), (-1.5, 8.3))
for s in (2.6, 6.4):
    window(wb, s, 1.1, FLOORS[4] + 0.9, FLOORS[4] + 2.9)

# ---- 3. the white penthouse and the exhaust stacks on the laboratory block's roof ------------
RB = 23.2 - ROOF_DROP
PT = 26.3
pent = [(-0.6, 0.0), (47.6, 0.0), (47.6, 11.0), (34.0, 11.0), (34.0, 16.5), (-0.6, 16.5)]
M.poly([(*p, PT) for p in pent], 'roof')
for a, b in zip(pent, pent[1:] + pent[:1]):
    side = Side(a, b)
    wall(side.a, side.b, RB, PT, 'metal')
    band(side.a, side.b, PT - 0.3, PT, 0.08, 'metal', ends=False)
SEGS = 8
for cu, cv, top in ((40.6, 13.4, 29.2), (42.4, 13.4, 29.2)):
    M.box(cu - 0.9, cu + 0.9, cv - 0.9, cv + 0.9, RB, RB + 1.2, 'concrete', skip=('B',))
    r = 0.62
    for i in range(SEGS):
        a0, a1 = 2 * math.pi * i / SEGS, 2 * math.pi * (i + 1) / SEGS
        p = (cu + r * math.cos(a0), cv + r * math.sin(a0))
        q = (cu + r * math.cos(a1), cv + r * math.sin(a1))
        M.quad((*p, RB + 1.2), (*q, RB + 1.2), (*q, top), (*p, top), 'stack')
        M.quad((*p, top), (*q, top), (*q, top - 0.4), (*p, top - 0.4), 'frame')   # the dark inside
    band(Vector((cu - 0.66, cv - 0.66)), Vector((cu + 0.66, cv - 0.66)), top - 0.9, top - 0.75, 0.02, 'frame')

# ---- 4. the glass box over the front door, on wooden posts with a lit wooden ceiling ---------
GT = 15.2
GN = 21.1
# its glass faces, from the wooden ceiling up
for side in (glass_e, glass_n, glass_w):
    glass_wall(side, 0.0, side.L, SOFFIT, GT - 0.3, 0.06, 1.95, rows=[SOFFIT + 1.0, 8.6, 12.0])
# its ground floor: glass doors set back under the wooden ceiling, the posts and the ceiling
SET = 3.1                                              # how far the ground floor is set back
gf = Side((-1.5, GN - SET), (-13.3, GN - SET))
glass_wall(gf, 0.0, gf.L, DOOR_Z, SOFFIT, 0.0, 1.9, rows=[DOOR_Z + 2.5])
glass_wall(glass_w, SET, glass_w.L, DOOR_Z, SOFFIT, 0.0, 1.9, rows=[DOOR_Z + 2.5])
for side, s0 in ((gf, 0.0), (glass_w, SET)):
    wall(side.at(s0), side.at(side.L), ZB, DOOR_Z, 'concrete')
for u in (-2.6, -7.4, -12.2):                          # the wooden posts
    M.box(u - 0.2, u + 0.2, GN - 0.55, GN - 0.15, DOOR_Z, SOFFIT, 'wood', skip=('B', 'T'))
# the wooden ceiling, carried east over the steps as a canopy
CAN = (-13.3, 4.0, GN - SET, 23.5)
for u0, u1, v1 in ((CAN[0], -1.5, GN), (-1.5, CAN[1], CAN[3])):
    M.poly([(u0, 18.0, SOFFIT), (u0, v1, SOFFIT), (u1, v1, SOFFIT), (u1, 18.0, SOFFIT)], 'wood')
M.box(-1.5, CAN[1], 18.0, CAN[3], SOFFIT, SOFFIT + 0.55, 'frame', skip=('B',))   # the canopy's edge
for u in range(-12, 4, 2):                            # its small lamps
    for v in (GN - 1.6, GN + 1.2) if u >= -1 else (GN - 1.6, GN - 0.6):
        M.poly([(u - 0.12, v - 0.12, SOFFIT - 0.03), (u + 0.12, v - 0.12, SOFFIT - 0.03),
                (u + 0.12, v + 0.12, SOFFIT - 0.03), (u - 0.12, v + 0.12, SOFFIT - 0.03)][::-1], 'lamp')
# the finned glass on its west end
fins(glass_n, glass_n.L - 5.6, glass_n.L, SOFFIT + 0.2, GT - 0.4, 6, mat='frame')
fins(glass_w, 0.0, glass_w.L, SOFFIT + 0.2, GT - 0.4, 7, mat='frame')
# the steps up to the door
gs = max(ground_l(u, 24.5) for u in (-6.0, 1.0, 4.0))
n = max(1, round((DOOR_Z - gs) / 0.16))
for k in range(n):
    z = gs + (DOOR_Z - gs) * (k + 1) / n
    M.box(-10.0, 4.0, GN - SET, 24.6 - k * 0.35, ZB, z, 'concrete', skip=('B',))

# ---- 5. the tall white wing and the glass room hung out over its west side --------------------
for side, z0, top in faces['tall']:
    if abs(side.t.y) > 0.9 and side.a.x < -16:          # the west side, above the white box
        continue
    if side.a.y > 8 and side.b.y > 8 and side.L > 8:     # the north side, above the glass box
        for s, z1, z2 in ((3.2, 16.0, 19.4), (7.0, 15.6, 21.0)):
            window(side, s, 1.4, z1, z2)
    elif side.L > 10:                                    # the south side, above the low wing
        for k in range(4):
            window(side, side.L * (k + 0.5) / 4, 1.2, 13.4, 20.8)
hu0, hu1, hv0, hv1, hz0, hz1 = HANG
M.box(hu0, hu1, hv0, hv1, hz0, hz0 + 0.5, 'metal')                     # its white underside
M.box(hu0, hu1, hv0, hv1, hz1 - 0.4, hz1, 'metal')                     # and top
hs = [Side((hu0, hv1), (hu0, hv0)), Side((hu1, hv1), (hu0, hv1)), Side((hu0, hv0), (hu1, hv0)),
      Side((hu1, 8.3), (hu1, hv1))]
for side in hs:
    glass_wall(side, 0.0, side.L, hz0 + 0.5, hz1 - 0.4, 0.0, 1.6, rows=[hz0 + 4.6, hz0 + 5.0])
fins(hs[0], 0.4, hs[0].L - 0.4, hz0 + 0.3, hz1 + 0.6, 6, depth=0.9)   # the tall fins on its west face
# the wing's west face, round the glass room
for side, z0, top in faces['tall']:
    if abs(side.t.y) > 0.9 and side.a.x < -16:
        for s in (10.0, 14.0, 18.0):
            window(side, s, 1.2, 13.4, 20.8)

# ---- 6. the white box with its tall narrow windows, and the long low wing --------------------
for k in range(5):                                     # the box's west side
    window(west, 1.6 + (14.0 - 1.6) * (k + 0.5) / 5, 1.2, 1.4, 10.2)
glass_wall(box_n, 1.2, box_n.L - 1.2, 1.4, 10.2, 0.06, 2.3, rows=[5.6])   # its big north window
# the low wing's foot on the west side: glass over a concrete base, with fins
wf = Side((-20.3, -1.0), (-20.3, -10.5))
glass_wall(wf, 0.4, wf.L - 0.4, 2.2, 7.0, 0.06, 1.8, rows=[4.6])
fins(wf, 0.4, wf.L - 0.4, 1.8, 7.3, 6)
band(wf.at(0.4, 0.06), wf.at(wf.L - 0.4, 0.06), 4.4, 4.55, 0.25, 'frame', ends=False)   # a railing's rail
# the low wing proper: a band of windows along each side, above the bank where the ground rises
for side, s0, s1 in ((low_w, 0.6, low_w.L - 0.6), (low_s, 0.8, low_s.L - 0.8), (low_e, 0.8, low_e.L - 0.8)):
    m = max(1, round((s1 - s0) / 2.4))
    for k in range(m):
        s = s0 + (s1 - s0) * (k + 0.5) / m
        g = g_at(side, s)
        z0 = max(g + 1.0, 6.4)
        if z0 < 9.6:
            window(side, s, 1.7, z0, 10.0)
        if g < 3.4:
            window(side, s, 1.7, g + 0.9, min(5.2, 6.0))
fins(low_w, 0.6, low_w.L - 0.6, 6.0, 10.6, 8)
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
