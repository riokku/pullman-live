# Builds Webster Hall for Pullman Live, remade from photos (decision 0121): its true shape, painted in
# the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its plan from the
# aerial view, and its look from WSU's photos. It is WSU's physical sciences tower, the tallest
# building on campus, with a raised plaza on its east side:
#   - the tower's flat roof about 63 m above the lowest ground round it, in pale concrete: deep
#     piers up every wall, a band in front of every floor and dark glass between them;
#   - solid concrete stair shafts at three corners, each with a slot of glass;
#   - the plaza on the low building to the east, with its two raised planters and a low wall, and
#     the two brown-roofed pavilions against the tower;
#   - glass doors onto the plaza and on the north side, roof units and lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 3.6 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I webster_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Webster Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/webster_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'webster_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 3.6 degrees ------------
TURN = math.radians(3.6)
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
    'concrete': ('trim', (0.6, 0.56, 0.48)),          # the pale precast concrete piers and bands
    'wall': ('stone', (0.5, 0.47, 0.41)),             # the concrete walls behind them and the shafts
    'base': ('stone', (0.36, 0.35, 0.33)),            # the podium's darker walls
    'paving': ('stone', (0.64, 0.62, 0.58)),          # the plaza
    'roof': ('flat_roof', (0.24, 0.24, 0.25)),        # the tower's dark roof
    'brown': ('flat_roof', (0.3, 0.15, 0.09)),        # the pavilions' brown roofs
    'plant': ('trim', (0.2, 0.3, 0.12)),              # the planters' beds
    'unit': ('flat_roof', (0.5, 0.51, 0.52)),         # roof units
    'frame': ('iron', (0.1, 0.1, 0.1)),               # door frames, lamp posts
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

# ---- 1. the tower: pale concrete piers and floor bands, dark glass between -----------------------------
TOP = 63.0                      # the tower's flat roof (the survey)
FLOOR0, FLOOR_H = 1.5, 4.0      # the floors' levels, from the lowest
FLOORS = [FLOOR0 + FLOOR_H * k for k in range(15)]   # up to 57.5; the top band runs to the roof
BAY = 3.2                       # the piers' spacing
PLAZA = 9.0                     # the plaza on the podium
P1 = (6.2, 12.5, 2.0, 12.0, 12.2)      # the north pavilion
P2 = (6.2, 12.2, -20.9, -5.5, 10.2)    # the south pavilion
PODIUM_PARTS = [P1, P2, (6.2, 42.8, -25.1, 18.0, PLAZA)]

TOWER = [(-40.0, -9.7), (-37.2, -9.7), (-37.2, -7.0), (-21.4, -7.0), (-21.4, -12.0), (-18.9, -12.0),
         (-18.9, -10.1), (6.2, -10.1), (6.2, 11.9), (-11.6, 11.9), (-11.6, 15.3), (-16.1, 15.3),
         (-16.1, 12.6), (-40.0, 12.6)]
ROOFS = [(-40.0, -21.4, -7.0, 12.6), (-21.4, 6.2, -10.1, 11.9), (-40.0, -37.2, -9.7, -7.0),
         (-21.4, -18.9, -12.0, -10.1), (-16.1, -11.6, 11.9, 15.3), (-21.4, -16.1, 11.9, 12.6)]


def foot(p):
    return ground_l(p.x, p.y) - 0.6


def covered(p):
    """The height up to which something low stands against the tower's wall at p (the podium or a pavilion)."""
    for u0, u1, v0, v1, z in PODIUM_PARTS:
        if u0 - 0.05 <= p.x <= u1 + 0.05 and v0 - 0.05 <= p.y <= v1 + 0.05:
            return z
    return -99.0


def proud(side, s0, s1, z0, z1, out, mat, ends=True):
    """A strip standing `out` proud of the wall from s0 to s1: its face, top, underside and ends."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)
    if ends:
        M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
        M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)


def pier(side, s, w, z0, z1, out, mat):
    a, b = side.at(s - w / 2), side.at(s + w / 2)
    A, B = side.at(s - w / 2, out), side.at(s + w / 2, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)


def facade(side):
    """A long wall: piers every bay, a band in front of every floor, glass between them in groups of bays."""
    L = side.L
    nb = max(1, round(L / BAY))
    bay = L / nb
    for k in range(nb + 1):
        s = min(max(k * bay, 0.45), L - 0.45)
        g = max(foot(side.at(s)), covered(side.at(s, 0.5)))
        pier(side, s, 0.9 if 0 < k < nb else 1.6, g, TOP - 0.6, 0.5, 'concrete')
    for zf in FLOORS:
        k = 0
        while k < nb:
            n = min(3, nb - k)
            s0, s1 = k * bay, (k + n) * bay
            mid = side.at((s0 + s1) / 2)
            low = max(ground_l(*side.at(s0)), ground_l(*side.at(s1)), ground_l(*mid), covered(side.at((s0 + s1) / 2, 0.5)))
            if zf >= low + 0.2:
                pa, pb = side.at(s0, 0.05), side.at(s1, 0.05)
                M.quad((*pa, zf + 1.2), (*pb, zf + 1.2), (*pb, zf + FLOOR_H), (*pa, zf + FLOOR_H), lit())
            k += n
        segs = []
        for k in range(nb):
            s0, s1 = k * bay, (k + 1) * bay
            low = max(ground_l(*side.at(s0)), ground_l(*side.at(s1)), covered(side.at((s0 + s1) / 2, 0.5)))
            if zf >= low + 0.2:
                if segs and abs(segs[-1][1] - s0) < 1e-6:
                    segs[-1][1] = s1
                else:
                    segs.append([s0, s1])
        for s0, s1 in segs:
            proud(side, s0, s1, zf, zf + 1.2, 0.3, 'concrete', ends=False)


def shaft(side):
    """A short wall of a stair shaft: solid concrete with one tall slot of glass."""
    s = side.L / 2
    z0 = max(ground_l(*side.at(s)) + 1.0, covered(side.at(s, 0.5)) + 1.0)
    pa, pb = side.at(s - 0.35, 0.04), side.at(s + 0.35, 0.04)
    M.quad((*pa, z0), (*pb, z0), (*pb, TOP - 3.0), (*pa, TOP - 3.0), lit())


n = len(TOWER)
for i in range(n):
    a, b = Vector(TOWER[i]), Vector(TOWER[(i + 1) % n])
    side = Side(a, b)
    steps = max(1, int(math.ceil(side.L / 4.0)))
    for j in range(steps):                 # the wall behind, down to the ground (or the podium's roof)
        p0, p1 = side.at(side.L * j / steps), side.at(side.L * (j + 1) / steps)
        z0, z1 = max(foot(p0), covered(side.at(side.L * (j + 0.5) / steps, 0.5)) - 0.2), \
            max(foot(p1), covered(side.at(side.L * (j + 0.5) / steps, 0.5)) - 0.2)
        M.quad((*p0, z0), (*p1, z1), (*p1, TOP), (*p0, TOP), 'wall')
    proud(side, 0, side.L, TOP - 0.6, TOP + 0.3, 0.12, 'concrete', ends=False)   # the coping
    if side.L > 6:
        facade(side)
    else:
        shaft(side)
for u0, u1, v0, v1 in ROOFS:
    M.quad((u0, v0, TOP), (u1, v0, TOP), (u1, v1, TOP), (u0, v1, TOP), 'roof')
for u0, u1, v0, v1, h in ((-32, -26, -2, 6, 2.4), (-12, -4, 0, 7, 2.0), (-2, 2, -6, -2, 1.5)):   # roof units
    M.box(u0, u1, v0, v1, TOP, TOP + h, 'unit', skip=('B',))

# ---- 2. the podium and its plaza, the pavilions against the tower ---------------------------------------
PODIUM = [(6.2, -25.1), (42.8, -25.1), (42.8, 16.5), (37.5, 16.5), (37.5, 18.0), (17.1, 18.0), (17.1, 16.5),
          (6.2, 16.5)]
n = len(PODIUM)
for i in range(n):
    a, b = Vector(PODIUM[i]), Vector(PODIUM[(i + 1) % n])
    side = Side(a, b)
    steps = max(1, int(math.ceil(side.L / 5.0)))
    for j in range(steps):
        s0, s1 = side.L * j / steps, side.L * (j + 1) / steps
        p0, p1 = side.at(s0), side.at(s1)
        if abs(a.x - 6.2) < 0.01 and abs(b.x - 6.2) < 0.01:
            continue                                    # against the tower
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, PLAZA + 1.0), (*p0, PLAZA + 1.0), 'base')
        q0, q1 = side.at(s0, -0.3), side.at(s1, -0.3)    # the low wall round the plaza: its top and inner face
        M.quad((*p0, PLAZA + 1.0), (*p1, PLAZA + 1.0), (*q1, PLAZA + 1.0), (*q0, PLAZA + 1.0), 'concrete')
        M.quad((*q1, PLAZA + 1.0), (*q0, PLAZA + 1.0), (*q0, PLAZA), (*q1, PLAZA), 'base')
        g = max(ground_l(*p0), ground_l(*p1))
        if g < PLAZA - 3.2:                             # windows where the podium stands tall
            M.quad((*side.at(s0 + 0.4, 0.04), g + 1.0), (*side.at(s1 - 0.4, 0.04), g + 1.0),
                   (*side.at(s1 - 0.4, 0.04), PLAZA - 1.0), (*side.at(s0 + 0.4, 0.04), PLAZA - 1.0), lit())
M.quad((6.2, -25.1, PLAZA), (42.8, -25.1, PLAZA), (42.8, 16.5, PLAZA), (6.2, 16.5, PLAZA), 'paving')
M.quad((17.1, 16.5, PLAZA), (37.5, 16.5, PLAZA), (37.5, 18.0, PLAZA), (17.1, 18.0, PLAZA), 'paving')
for u0, u1, v0, v1 in ((18.0, 37.5, 4.5, 11.0), (19.0, 33.0, -13.0, -1.5)):   # the raised planters
    M.box(u0, u1, v0, v1, PLAZA, PLAZA + 0.8, 'concrete', skip=('B', 'T'))
    M.quad((u0, v0, PLAZA + 0.75), (u1, v0, PLAZA + 0.75), (u1, v1, PLAZA + 0.75), (u0, v1, PLAZA + 0.75), 'plant')

for u0, u1, v0, v1, top in (P1, P2):
    g = min(ground_l(u0, v0), ground_l(u1, v1))
    M.box(u0, u1, v0, v1, g - 0.6, top, 'wall', skip=('W',))
    M.box(u0 - 0.3, u1 + 0.4, v0 - 0.3, v1 + 0.3, top, top + 0.35, 'brown', skip=())
    side = Side(Vector((u1, v0)), Vector((u1, v1)))     # its glass front onto the plaza
    M.quad((*side.at(0.6, 0.04), PLAZA + 0.1), (*side.at(side.L - 0.6, 0.04), PLAZA + 0.1),
           (*side.at(side.L - 0.6, 0.04), top - 0.5), (*side.at(0.6, 0.04), top - 0.5), lit())

# ---- 3. doors: onto the plaza between the pavilions, and on the north side -----------------------------
east = Side(Vector((6.2, -10.1)), Vector((6.2, 11.9)))
for s in (5.6, 8.6):
    M.quad((*east.at(s - 1.3, 0.6), PLAZA), (*east.at(s + 1.3, 0.6), PLAZA), (*east.at(s + 1.3, 0.6), PLAZA + 2.8),
           (*east.at(s - 1.3, 0.6), PLAZA + 2.8), 'frame')
    M.quad((*east.at(s - 1.15, 0.62), PLAZA + 0.05), (*east.at(s + 1.15, 0.62), PLAZA + 0.05),
           (*east.at(s + 1.15, 0.62), PLAZA + 2.65), (*east.at(s - 1.15, 0.62), PLAZA + 2.65), 'glass')
north = Side(Vector((6.2, 11.9)), Vector((-11.6, 11.9)))
s = 9.0
g = ground_l(*north.at(s))
M.quad((*north.at(s - 1.6, 0.6), g), (*north.at(s + 1.6, 0.6), g), (*north.at(s + 1.6, 0.6), g + 2.9),
       (*north.at(s - 1.6, 0.6), g + 2.9), 'frame')
M.quad((*north.at(s - 1.45, 0.62), g + 0.05), (*north.at(s + 1.45, 0.62), g + 0.05),
       (*north.at(s + 1.45, 0.62), g + 2.75), (*north.at(s - 1.45, 0.62), g + 2.75), 'glass')
a, b = north.at(s - 2.4, 0.5), north.at(s + 2.4, 2.4)
M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 3.0, g + 3.35, 'concrete', skip=())

# ---- 4. lamps on the plaza and along the north walk ---------------------------------------------------
for p, z in (((15.0, -18.0), PLAZA), ((15.0, 14.0), PLAZA), ((40.0, 0.0), PLAZA), ((-25.0, 15.5), None), ((-2.0, 15.0), None)):
    g = ground_l(*p) if z is None else z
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
