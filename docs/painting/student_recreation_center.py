# Builds the Student Recreation Center for Pullman Live, remade from photos (decision 0122): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its plan from the
# aerial view, and its look from WSU's photos. It is WSU's big red-brick gym on the north-east edge
# of campus:
#   - three gyms and the pool hall side by side under grey metal roofs that step up in a saw-tooth,
#     each step a band of glass facing south;
#   - the long east wing under the same kind of roof, with a lower flat-roofed strip along its south
#     side, the main entrance on that side and a glass pavilion at its east end;
#   - the flat-roofed west block and its south wing, with a tall glass corner;
#   - ribbons of windows, roof units, doors, canopies and lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 27 degrees anticlockwise to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I student_recreation_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Student Recreation Center" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/student_recreation_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'student_recreation_center'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the building's own frame: u along its length, v across it, turned 27 degrees anticlockwise --
TURN = math.radians(-27.0)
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
    'brick': ('brick', (0.34, 0.1, 0.06)),            # the red-brown brick
    'base': ('stone', (0.42, 0.4, 0.37)),             # the concrete base along the foot of the walls
    'cast': ('stone', (0.62, 0.57, 0.48)),            # the cast-stone copings and sills
    'metal': ('flat_roof', (0.4, 0.42, 0.44)),        # the grey metal roofs
    'white_roof': ('flat_roof', (0.66, 0.66, 0.64)),  # the white flat roofs
    'fascia': ('trim', (0.86, 0.87, 0.87)),           # the white edges of the glass pavilion's roof
    'unit': ('flat_roof', (0.52, 0.53, 0.54)),        # roof units and the plant room
    'frame': ('iron', (0.13, 0.13, 0.14)),            # dark window frames, mullions, lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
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

def foot(p):
    return ground_l(p.x, p.y) - 0.6


def g_at(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))


def proud(side, s0, s1, z0, z1, out, mat):
    """A strip standing `out` proud of the wall from s0 to s1: its face, top and underside."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)


def pane(side, s0, s1, z0, z1, mat, out=0.06):
    a, b = side.at(s0, out), side.at(s1, out)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def brick_side(side, top, step=6.0, base=True):
    """A wall from the ground up to `top`, stepped to follow the ground, with a concrete base."""
    k = max(1, int(math.ceil(side.L / step)))
    for j in range(k):
        s0, s1 = side.L * j / k, side.L * (j + 1) / k
        p0, p1 = side.at(s0), side.at(s1)
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, top), (*p0, top), 'brick')
        if base:
            q0, q1 = side.at(s0, 0.04), side.at(s1, 0.04)
            M.quad((*q0, foot(p0)), (*q1, foot(p1)), (*q1, ground_l(*p1) + 0.7), (*q0, ground_l(*p0) + 0.7), 'base')


def window(side, s, w, z0, z1):
    """One window: its dark frame and its glass, centred at s."""
    pane(side, s - w / 2 - 0.15, s + w / 2 + 0.15, z0 - 0.15, z1 + 0.15, 'frame', 0.04)
    pane(side, s - w / 2, s + w / 2, z0, z1, lit(), 0.07)
    a, b = side.at(s - w / 2 - 0.25), side.at(s + w / 2 + 0.25)                  # the sill: its face and top
    A, B = side.at(s - w / 2 - 0.25, 0.14), side.at(s + w / 2 + 0.25, 0.14)
    M.quad((*A, z0 - 0.35), (*B, z0 - 0.35), (*B, z0 - 0.15), (*A, z0 - 0.15), 'cast')
    M.quad((*A, z0 - 0.15), (*B, z0 - 0.15), (*b, z0 - 0.15), (*a, z0 - 0.15), 'cast')


def windows(side, z0, z1, w=2.2, bay=4.5, s0=0.0, s1=None, clear=1.2):
    """A row of windows, one in each bay from s0 to s1, wherever the ground is low enough."""
    s1 = side.L if s1 is None else s1
    n = max(1, int((s1 - s0) // bay))
    pad = (s1 - s0 - n * bay) / 2
    for k in range(n):
        s = s0 + pad + bay * (k + 0.5)
        if g_at(side, s - w / 2, s + w / 2) + clear <= z0:
            window(side, s, w, z0, z1)


def ribbon(side, z0, z1, s0=0.0, s1=None, seg=3.0, clear=1.2):
    """A long band of glass with dark mullions every `seg` metres, a cast sill under it and a dark head."""
    s1 = side.L if s1 is None else s1
    n = max(1, round((s1 - s0) / seg))
    d = (s1 - s0) / n
    runs = []
    for k in range(n):
        a, b = s0 + k * d, s0 + (k + 1) * d
        if g_at(side, a, b) + clear > z0:
            continue
        pane(side, a, b, z0, z1, lit(), 0.05)
        pane(side, a - 0.08, a + 0.08, z0, z1, 'frame', 0.09)
        if runs and abs(runs[-1][1] - a) < 1e-6:
            runs[-1][1] = b
        else:
            runs.append([a, b])
    for a, b in runs:
        pane(side, b - 0.08, b + 0.08, z0, z1, 'frame', 0.09)
        proud(side, a, b, z0 - 0.25, z0, 0.12, 'cast')
        proud(side, a, b, z1, z1 + 0.2, 0.1, 'frame')


def flat_block(poly, top, inside=(), parapet=0.6):
    """A flat-roofed block on `poly` (anticlockwise): brick walls on its outer sides, a parapet with a
    coping, and its white roof. Sides listed in `inside` stand against another block and are left out."""
    sides = []
    n = len(poly)
    for i in range(n):
        side = Side(poly[i], poly[(i + 1) % n])
        sides.append(side)
        if i in inside:
            continue
        brick_side(side, top + parapet)
        band(side.a, side.b, top + parapet - 0.3, top + parapet + 0.05, 0.14, 'cast', ends=False)
    M.poly([(x, y, top) for x, y in poly], 'white_roof')
    return sides


def section(u0, u1, prof, roofs, caps=(True, True), over=0.4, eave=True):
    """A long block whose roof follows the profile `prof` [(v, z)...] from north to south across it,
    the same all along from u0 to u1: gable-shaped end walls, the roof (`roofs` gives each slope's
    material, or 'step' for an upright band of glass) and its overhang at the ends."""
    for k in range(len(prof) - 1):
        (va, za), (vb, zb) = prof[k], prof[k + 1]
        mat = roofs[k]
        if mat == 'step':
            n = max(1, round((u1 - u0) / 4.0))
            for j in range(n):
                a, b = u0 + (u1 - u0) * j / n, u0 + (u1 - u0) * (j + 1) / n
                M.quad((a, va - 0.05, zb + 0.25), (b, va - 0.05, zb + 0.25), (b, va - 0.05, za - 0.3), (a, va - 0.05, za - 0.3), lit())
                if j:
                    M.quad((a - 0.08, va - 0.1, zb + 0.25), (a + 0.08, va - 0.1, zb + 0.25), (a + 0.08, va - 0.1, za - 0.3), (a - 0.08, va - 0.1, za - 0.3), 'frame')
            M.quad((u0, va, za - 0.3), (u1, va, za - 0.3), (u1, va, za), (u0, va, za), 'fascia')
            M.quad((u0, va, zb), (u1, va, zb), (u1, va, zb + 0.25), (u0, va, zb + 0.25), 'fascia')
            continue
        M.quad((u0 - over, vb, zb), (u1 + over, vb, zb), (u1 + over, va, za), (u0 - over, va, za), mat)
    for u, keep in ((u0, caps[0]), (u1, caps[1])):
        if not keep:
            continue
        pts = [(u, v, z) for v, z in (prof[1:] if eave else prof)]
        vs, vn = pts[-1][1], pts[0][1]
        pts += [(u, vs, ZB), (u, vn, ZB)]
        if u == u1:
            M.poly(pts, 'brick')
        else:
            M.poly(list(reversed(pts)), 'brick')


# ---- 1. the gyms and the pool hall: a saw-tooth of grey metal roofs, each step a band of glass ------
GU0, GU1 = -41.0, -7.5
GYM = [(76.6, 10.25), (76.1, 10.5), (72.0, 14.5), (60.5, 20.7), (54.0, 19.3), (54.0, 16.2), (43.0, 20.7), (35.5, 19.2),
       (35.5, 16.4), (25.0, 20.7), (17.5, 19.1), (17.5, 16.2), (5.5, 20.9), (-25.0, 13.15)]
GYM_R = ['metal', 'metal', 'metal', 'metal', 'step', 'metal', 'metal', 'step', 'metal', 'metal', 'step', 'metal', 'metal']
section(GU0, GU1, GYM, GYM_R)
M.quad((GU0, -25.0, 11.2), (GU1, -25.0, 11.2), (GU1, -25.0, 13.15), (GU0, -25.0, 13.15), 'brick')   # its south end
north = Side((GU1, 76.1), (GU0, 76.1))
brick_side(north, 10.5)
ribbon(north, 7.2, 9.8)
M.quad((GU1 + 0.4, 76.6, 9.95), (GU0 - 0.4, 76.6, 9.95), (GU0 - 0.4, 76.6, 10.25), (GU1 + 0.4, 76.6, 10.25), 'fascia')
east = Side((GU1, 44.0), (GU1, 76.1))           # the gyms' east end, north of the low block
ribbon(east, 7.2, 9.8, s0=1.0, s1=31.0)
windows(east, 1.0 + ground_l(GU1, 60.0), 3.6 + ground_l(GU1, 60.0), w=2.6, bay=5.2, s0=2.0, s1=30.0, clear=0.8)
west = Side((GU0, 76.1), (GU0, 43.6))
ribbon(west, 7.2, 9.8, s0=1.0, s1=31.5)

# ---- 2. the long east wing, its glass clerestories, and the flat-roofed strip along its south side -------
WU0, WU1 = -7.5, 84.5
WING = [(23.6, 11.8), (23.2, 12.0), (5.0, 20.9), (-1.5, 19.4), (-1.5, 16.0), (-12.5, 13.6), (-12.5, 11.2)]
WING_R = ['metal', 'metal', 'metal', 'step', 'white_roof', 'step']
section(WU0, WU1, WING, WING_R, caps=(False, True))
wn = Side((WU1, 23.2), (WU0, 23.2))
brick_side(wn, 12.0)
M.quad((WU1 + 0.4, 23.6, 11.5), (WU0 - 0.4, 23.6, 11.5), (WU0 - 0.4, 23.6, 11.8), (WU1 + 0.4, 23.6, 11.8), 'fascia')
ribbon(wn, 8.9, 11.0, s0=0.5, s1=76.0)
windows(wn, 6.0, 7.9, w=2.4, bay=6.0, s0=1.0, s1=76.0, clear=0.9)
we = Side((WU1, 5.5), (WU1, 23.2))               # the wing's east end above the glass pavilion
windows(we, 6.0, 7.9, w=2.4, bay=5.0, s0=1.0, s1=17.0, clear=0.9)
ribbon(we, 8.9, 11.0, s0=1.0, s1=17.0)

STRIP = [(-10.5, -12.5), (-10.5, -25.0), (46.5, -25.0), (46.5, -22.9), (73.4, -22.9), (73.4, -19.5), (84.5, -19.5),
         (84.5, -12.5)]
SS = flat_block(STRIP, 11.2, inside=(0, 6, 7))
south = SS[1]                                    # the long south front
ENT = (40.5, 46.0)                               # the main entrance, by the drop-off loop
ribbon(south, 7.0, 10.0, s0=1.0, s1=ENT[0] + 10.5 - 1.0)
windows(south, 1.6, 4.4, w=3.0, bay=6.0, s0=1.0, s1=ENT[0] + 10.5 - 1.5, clear=0.6)
for sd in (SS[3], SS[5]):
    ribbon(sd, 7.0, 10.0, s0=0.8, s1=sd.L - 0.8)
    windows(sd, 1.6, 4.4, w=3.0, bay=6.0, s0=0.8, s1=sd.L - 0.8, clear=0.6)
for sd in (SS[2], SS[4]):
    ribbon(sd, 7.0, 10.0, s0=0.3, s1=sd.L - 0.3, seg=2.0)

# the main entrance: a tall glass front under a flat white canopy
s0, s1 = ENT[0] + 10.5, ENT[1] + 10.5
g = g_at(south, s0, s1)
n = 4
for k in range(n):
    a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
    pane(south, a, b, g, 10.2, 'glass' if k % 3 else lit(), 0.07)
    pane(south, a - 0.1, a + 0.1, g, 10.2, 'frame', 0.1)
pane(south, s1 - 0.1, s1 + 0.1, g, 10.2, 'frame', 0.1)
for z in (g + 3.2, 6.6):
    proud(south, s0, s1, z - 0.12, z + 0.12, 0.12, 'frame')
a, b = south.at(s0 - 1.5, 0.0), south.at(s1 + 1.5, 4.5)
M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 3.6, g + 4.1, 'fascia')
for s in (s0 - 0.5, s1 + 0.5):
    p = south.at(s, 4.0)
    M.box(p.x - 0.15, p.x + 0.15, p.y - 0.15, p.y + 0.15, g - 0.3, g + 3.6, 'frame', skip=('B', 'T'))

# the glass pavilion at the east end, under a white roof that overhangs it
PU0, PU1, PV0, PV1 = 84.5, 87.2, -19.5, 5.5
for side in (Side((PU1, PV0), (PU1, PV1)), Side((PU1, PV1), (PU0, PV1)), Side((PU0, PV0), (PU1, PV0))):
    k = max(1, round(side.L / 2.4))
    for j in range(k):
        a, b = side.L * j / k, side.L * (j + 1) / k
        p0, p1 = side.at(a), side.at(b)
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, 10.4), (*p0, 10.4), lit())
        M.quad((*side.at(a - 0.07, 0.04), foot(p0)), (*side.at(a + 0.07, 0.04), foot(p0)), (*side.at(a + 0.07, 0.04), 10.4), (*side.at(a - 0.07, 0.04), 10.4), 'frame')
    proud(side, 0, side.L, ground_l(*side.at(side.L / 2)) + 4.6, ground_l(*side.at(side.L / 2)) + 4.85, 0.08, 'frame')
M.box(PU0 - 0.2, PU1 + 1.0, PV0 - 1.0, PV1 + 1.0, 10.4, 11.4, 'fascia')

# ---- 3. the low block north of the wing, between it and the gyms -------------------------------------
B10 = [(8.4, 23.2), (8.4, 35.2), (0.5, 35.2), (0.5, 44.0), (-7.5, 44.0), (-7.5, 23.2)]
BS = flat_block(B10, 10.0, inside=(4, 5))
for sd in BS[:4]:
    windows(sd, 6.3, 8.6, w=2.2, bay=4.0, s0=0.4, s1=sd.L - 0.4, clear=1.0)
d = BS[2]                                        # a door on its east-facing step
s = d.L / 2
g = ground_l(*d.at(s))
pane(d, s - 1.6, s + 1.6, g, g + 2.9, 'frame', 0.05)
pane(d, s - 1.4, s + 1.4, g, g + 2.7, 'glass', 0.08)

# ---- 4. the flat-roofed west block and its south wing, with a tall glass corner ------------------------
FLAT = [(-63.5, 43.6), (-63.5, -19.0), (-56.0, -19.0), (-56.0, -30.0), (-60.5, -30.0), (-60.5, -39.5), (-49.0, -49.3),
        (-26.0, -49.3), (-26.0, -42.0), (-10.5, -42.0), (-10.5, -25.0), (GU0, -25.0), (GU0, 43.6)]
FS = flat_block(FLAT, 11.9, inside=(10, 11))
for i in (0, 1, 2, 3, 4, 7, 8, 9):
    sd = FS[i]
    windows(sd, 7.4, 10.2, w=2.4, bay=4.5, s0=0.6, s1=sd.L - 0.6, clear=1.2)
    if i == 8:
        windows(sd, 2.6, 5.4, w=2.4, bay=4.5, s0=0.6, s1=sd.L / 2 - 3.6, clear=1.0)
        windows(sd, 2.6, 5.4, w=2.4, bay=4.5, s0=sd.L / 2 + 3.6, s1=sd.L - 0.6, clear=1.0)
    elif i != 3:
        windows(sd, 2.6, 5.4, w=2.4, bay=4.5, s0=0.6, s1=sd.L - 0.6, clear=1.0)
for i in (6, 12):
    sd = FS[i]
    if i == 6:
        windows(sd, 7.4, 10.2, w=2.4, bay=4.5, s0=0.6, s1=sd.L - 0.6, clear=1.2)
        windows(sd, 2.6, 5.4, w=2.4, bay=4.5, s0=0.6, s1=sd.L - 0.6, clear=1.0)
    else:
        ribbon(sd, 7.2, 10.2, s0=0.6, s1=sd.L - 0.6)
sd = FS[5]                                       # the tall glass corner, cut across the south-west
k = 6
for j in range(k):
    a, b = sd.L * j / k, sd.L * (j + 1) / k
    p0, p1 = sd.at(a, 0.06), sd.at(b, 0.06)
    M.quad((*p0, ground_l(*p0) + 0.6), (*p1, ground_l(*p1) + 0.6), (*p1, 11.7), (*p0, 11.7), lit())
    pane(sd, a - 0.09, a + 0.09, ground_l(*sd.at(a)) + 0.6, 11.7, 'frame', 0.1)
for z in (4.6, 8.2):
    proud(sd, 0, sd.L, z - 0.1, z + 0.1, 0.1, 'frame')
# its south door, facing the brick plaza
d = FS[8]
s = d.L / 2
g = ground_l(*d.at(s))
pane(d, s - 2.2, s + 2.2, g, g + 3.0, 'frame', 0.05)
pane(d, s - 2.0, s + 2.0, g, g + 2.8, 'glass', 0.09)
a, b = d.at(s - 3.4, 0.0), d.at(s + 3.4, 3.2)
M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 3.3, g + 3.75, 'fascia')
# the west door in the notch
d = FS[3]
s = d.L / 2
g = ground_l(*d.at(s))
pane(d, s - 1.8, s + 1.8, g, g + 2.9, 'frame', 0.05)
pane(d, s - 1.6, s + 1.6, g, g + 2.7, 'glass', 0.09)

# ---- 5. the plant room and the units on the roofs ------------------------------------------------------
M.box(-49.0, GU0, -4.0, 23.5, 11.9, 15.5, 'unit', skip=('B', 'E'))
for z in (12.6, 13.4, 14.2, 15.0):                # its louvres
    M.quad((-49.06, 22.5, z), (-49.06, -3.0, z), (-49.06, -3.0, z + 0.35), (-49.06, 22.5, z + 0.35), 'frame')
for u0, u1, v0, v1, z, h in ((-48.0, -42.0, -37.0, -31.0, 11.9, 2.8), (-58.0, -53.0, 20.0, 26.0, 11.9, 1.8),
                              (-58.0, -54.0, -12.0, -6.0, 11.9, 1.6), (7.5, 10.5, -24.0, -19.5, 11.2, 3.0),
                              (30.0, 34.0, -21.0, -16.0, 11.2, 1.4), (60.0, 64.0, -21.0, -16.0, 11.2, 1.4),
                              (-3.0, 2.0, 28.0, 32.0, 10.0, 1.6)):
    M.box(u0, u1, v0, v1, z, z + h, 'unit', skip=('B',))

# ---- 6. lamps along the south front and by the doors -----------------------------------------------------
for p in ((20.0, -28.5), (35.0, -28.5), (58.0, -26.5), (78.0, -23.0), (-18.0, -45.5), (-40.0, -52.5), (-67.0, 10.0),
          (-67.0, 30.0)):
    g = ground_l(*p)
    M.box(p[0] - 0.09, p[0] + 0.09, p[1] - 0.09, p[1] + 0.09, g - 0.3, g + 3.6, 'frame', skip=('B',))
    M.sphere((p[0], p[1], g + 3.95), 0.25, 'lamp')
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
