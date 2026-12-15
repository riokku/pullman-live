# Builds the Football Operations Building for Pullman Live, remade from photos (decision 0085): its
# true shape, painted in the storybook style.
#
# Measured from the 2024 lidar survey (the main roof about 24 m up, the tall middle strip about 30 m)
# and drawn from photos of its field side and its north-west corner:
#   - the long block at the west end of Martin Stadium, four floors over the field-side concourse;
#   - the field side: brick piers with tall glass between them at the bottom, cream panels with pairs
#     of windows above, a long glass room on the first floor up, a grey cornice and the small camera
#     box on the roof's edge;
#   - the brick tower at the north-east corner, with WSU's Cougar head high on its field side (the
#     building's own picture, football_operations_building_picture.py; Chris asked for the logo);
#   - the west side over the practice field: tall brick piers two floors high with glass between,
#     grey panels with wide windows above, under a deep grey roof cap that wraps round to the north;
#   - the north front: a glass wall over the doors and their canopy, and the dark grey nose where
#     the tall middle strip comes down to the ground;
#   - the tall middle strip along the roof, dark grey panels with a row of high windows.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The walls stand on the OSM outline;
# the lidar survey's roofs sit about 4 m south and 1 m east of it, and are moved to match.
#
# Materials: the picture ('football_operations_building_picture'), tiles of the shared painted sheet
# ('..._paint_<tile>') with the painted light in the vertex colours, and the lamps ('..._lamp').
#
# usage: python -I football_operations_building.py <picture.png> <ground.json> <out.blend> <out.glb>
#   picture.png from football_operations_building_picture.py; ground.json from
#   node tools/landmark-footprint.mjs "Football Operations Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/football_operations_building.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
PICTURE, GROUND, OUT_BLEND, OUT_GLB = ARGS[:4]
STEM = 'football_operations_building'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the ground round the building (the lidar survey, metres above Z = 0) -----------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour); tile 'picture' is the building's own picture, 'lamp' a lamp
    'picture': ('picture', (1, 1, 1)),
    'brick': ('brick', (0.3, 0.085, 0.05)),
    'precast': ('trim', (0.9, 0.78, 0.58)),           # the cream panels of the field and south sides
    'base': ('stone', (0.5, 0.5, 0.48)),              # concrete at the foot of the walls
    'cap': ('trim', (0.58, 0.6, 0.62)),               # the grey cornice, roof cap, coping and sills
    'metal_light': ('siding', (0.5, 0.49, 0.46)),     # the grey panels of the west side
    'metal_dark': ('siding', (0.09, 0.1, 0.11)),      # the tall middle strip and its nose
    'roof': ('flat_roof', (0.11, 0.12, 0.12)),        # the dark roofs
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (0.95, 0.9, 0.75)),
}

# ---- the picture (see football_operations_building_picture.py) ------------------------------
PW, PH = 1024, 128
x0, x1 = 1.5, 126.5                    # the tower's patch, kept clear of its neighbour
LOGO_UV = [(x0 / PW, 0.01), (x1 / PW, 0.01), (x1 / PW, 0.99), (x0 / PW, 0.99)]

# ---- the mesh builder ---------------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material, uvs or None)

    def poly(self, pts, mat, uv=None):
        self.faces.append(([Vector(p) for p in pts], mat, uv))

    def quad(self, a, b, c, d, mat, uv=None):
        self.poly([a, b, c, d], mat, uv)

    def obox(self, cx, cy, fx, fy, half_w, half_d, z0, z1, mat, skip=()):
        """A box turned to face (fx, fy): half_w across that direction, half_d along it. Its
        sides are named F (front, facing fx, fy), K (back), L, R, T, B."""
        f = Vector((fx, fy, 0)).normalized()
        r = Vector((f.y, -f.x, 0))
        c = Vector((cx, cy, 0))
        p = lambda a, b, z: c + r * a + f * b + Vector((0, 0, z))
        w, d = half_w, half_d
        if 'T' not in skip: self.quad(p(-w, -d, z1), p(w, -d, z1), p(w, d, z1), p(-w, d, z1), mat)
        if 'B' not in skip: self.quad(p(-w, d, z0), p(w, d, z0), p(w, -d, z0), p(-w, -d, z0), mat)
        if 'F' not in skip: self.quad(p(w, d, z0), p(-w, d, z0), p(-w, d, z1), p(w, d, z1), mat)
        if 'K' not in skip: self.quad(p(-w, -d, z0), p(w, -d, z0), p(w, -d, z1), p(-w, -d, z1), mat)
        if 'R' not in skip: self.quad(p(w, -d, z0), p(w, d, z0), p(w, d, z1), p(w, -d, z1), mat)
        if 'L' not in skip: self.quad(p(-w, d, z0), p(-w, -d, z0), p(-w, -d, z1), p(-w, d, z1), mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip=()):
        self.obox((x0 + x1) / 2, (y0 + y1) / 2, 0, 1, (x1 - x0) / 2, (y1 - y0) / 2, z0, z1, mat, skip)

    def cylinder(self, cx, cy, r, z0, z1, mat, sides=8, cap=0.0):
        """An upright cylinder with a low cone of `cap` metres on top."""
        ring = [(cx + r * math.cos(2 * math.pi * k / sides), cy + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
            self.poly([(*a, z1), (*b, z1), (cx, cy, z1 + cap)], mat)

    def disc(self, c, n, r, depth, mat, sides=8):
        """A round plate on a wall: centre c (3D), facing n (2D), radius r, standing out `depth`."""
        t = Vector((-n.y, n.x, 0))   # along the wall, to the left seen from outside
        nn = Vector((n.x, n.y, 0))
        ring = [c + (t * math.cos(2 * math.pi * k / sides) + Z * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)]
        front = [p + nn * depth for p in ring]
        self.poly(front, mat)
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad(a, b, front[(k + 1) % sides], front[k], mat)


M = Mesh()
RNG = random.Random(85)   # which windows stay dark at night
ZB = -3.0          # the walls' foot, under the lowest ground round the building


def v2(p):
    return Vector((p[0], p[1]))


def inset(poly, d):
    """The polygon moved `d` metres inwards (its sides kept parallel)."""
    out = []
    for i in range(len(poly)):
        a, b, c = v2(poly[i - 1]), v2(poly[i]), v2(poly[(i + 1) % len(poly)])
        n1 = Vector((b.y - a.y, a.x - b.x)).normalized()   # outward, for an anticlockwise polygon
        n2 = Vector((c.y - b.y, b.x - c.x)).normalized()
        m = (n1 + n2).normalized()
        out.append(b - m * (d / max(m.dot(n1), 0.2)))
    return out


def wall(a, b, z0, z1, mat, uv=None):
    """A wall from a to b (the outside on the right, as for an anticlockwise polygon)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat, uv)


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


def window(c, t, n, z0, z1, w, out=0.04, sill=True):
    """One window centred at c on a wall running along t (outside towards n), with its sill."""
    p0, p1 = c - t * (w / 2) + n * out, c + t * (w / 2) + n * out
    M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), lit())
    if sill:
        cs = c + n * (out + 0.06)
        M.obox(cs.x, cs.y, n.x, n.y, w / 2 + 0.08, 0.1, z0 - 0.14, z0, 'cap', skip=('B', 'K', 'L', 'R'))


def pier(c, n, w, out, z0, z1, mat, top=True):
    """An upright pier standing `out` metres proud of the wall at c."""
    p = c + n * (out / 2)
    M.obox(p.x, p.y, n.x, n.y, w / 2, out / 2, z0, z1, mat, skip=('B', 'K') if top else ('B', 'K', 'T'))


class Side:
    """One side of the building, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


# ---- the building (the OSM outline, anticlockwise from the south-west corner) ----------------
SW, SE, NE, NW = Vector((-14.76, -46.6)), Vector((16.74, -47.5)), Vector((17.44, 22.0)), Vector((-13.96, 22.3))
HALL = [SW, SE, NE, NW]
ROOF, PAR = 24.0, 24.5                # the main roof and its parapet, from the lidar survey
F1, F2, F3, F4, F5 = 4.0, 9.0, 13.5, 18.0, 22.6   # the floors, from the field-side concourse up
WIN = ((10.0, 12.6), (14.5, 17.1), (19.0, 21.6))  # the upper three floors' windows
CAP_Z, CAP_OUT = 22.9, 1.6            # the deep roof cap over the west and north sides
TOWER_S = 57.5                        # where the brick tower starts along the east side
TOWER_X = 6.0                         # and its west side
TOWER_TOP, PROUD = 25.0, 0.4
NOSE_X0, NOSE_X1, NOSE_Y1 = -2.16, 4.9, 26.15
SPINE = [(-4.2, -39.2), (6.0, -39.2), (6.0, 22.0), (NOSE_X1, 22.0), (NOSE_X1, NOSE_Y1), (NOSE_X0, NOSE_Y1),
         (NOSE_X0, 22.2), (-4.2, 22.2)]
SPINE_ROOF, SPINE_PAR = 29.1, 29.9

east = Side(SE, NE)
west = Side(NW, SW)
south = Side(SW, SE)
north = Side(NE, NW)


def north_at_x(x):
    """The point of the north side at a given X."""
    return north.at((NE.x - x) / (NE.x - NW.x) * north.L)


def storefront(side, s0, s1, bays, pier_w=0.9):
    """The ground floor facing the field: brick piers with tall glass between them."""
    bw = (s1 - s0) / bays
    for i in range(bays):
        wall(side.at(s0 + i * bw), side.at(s0 + (i + 1) * bw), F1, F2 - 0.4, lit())
    for i in range(bays + 1):
        pier(side.at(s0 + i * bw), side.n, pier_w, 0.3, F1, F2, 'brick')


def punched(side, s0, s1, bays, rows=WIN, w=1.6, skip_row=None):
    """Pairs of windows in every bay, on the upper floors."""
    bw = (s1 - s0) / bays
    for i in range(bays):
        for r, (z0, z1) in enumerate(rows):
            if skip_row and skip_row(i, r):
                continue
            for k in (-1, 1):
                window(side.at(s0 + (i + 0.5) * bw + k * bw * 0.22), side.t, side.n, z0, z1, w)


# ---- 1. the east side, facing the field: brick and glass below, cream above, the brick tower --
wall(east.a, east.at(TOWER_S), ZB, F1, 'base')                 # behind the end-zone seats
storefront(east, 0.0, TOWER_S, 10)
wall(east.at(0), east.at(TOWER_S), F2 - 0.4, F5, 'precast')
RIBBON = range(3, 8)                                            # the long room behind glass on the first floor up
punched(east, 0.0, TOWER_S, 10, skip_row=lambda i, r: r == 0 and i in RIBBON)
bw = TOWER_S / 10
for i in RIBBON:
    wall(east.at(i * bw, 0.04), east.at((i + 1) * bw, 0.04), 9.6, 12.9, lit())
for i in range(RIBBON.start, RIBBON.stop + 1):
    pier(east.at(i * bw), east.n, 0.25, 0.12, 9.6, 12.9, 'cap')
band(east.at(RIBBON.start * bw), east.at(RIBBON.stop * bw), 9.45, 9.6, 0.12, 'cap')
band(east.at(0), east.at(TOWER_S), F5, PAR, 0.25, 'cap')

# The tower at the north-east corner: brick from the ground to above the roof, standing a little
# proud, with the Cougar head high on its field side.
P = east.at(TOWER_S)
T0 = P + east.n * PROUD
T1 = NE + east.n * PROUD + east.t * PROUD
Q = north_at_x(TOWER_X)
TN = Q + north.n * PROUD
I = Vector((TOWER_X, P.y))
tower = Side(T0, T1)
wall(P, T0, ZB, TOWER_TOP, 'brick')
wall(T0, T1, ZB, TOWER_TOP, 'brick')
wall(T1, TN, ZB, TOWER_TOP, 'brick')
wall(TN, Q, ZB, TOWER_TOP, 'brick')
wall(Q, I, ROOF, TOWER_TOP, 'brick')
wall(I, P, ROOF, TOWER_TOP, 'brick')
M.poly([(*p, TOWER_TOP) for p in (I, P, T0, T1, TN, Q)], 'cap')
for a, b in ((T0, T1), (T1, TN)):
    band(a, b, TOWER_TOP - 0.35, TOWER_TOP, 0.08, 'cap')
mid = tower.L / 2
LOGO = 9.0
wall(tower.at(mid - LOGO / 2, 0.03), tower.at(mid + LOGO / 2, 0.03), 14.6, 14.6 + LOGO, 'picture', LOGO_UV)
wall(tower.at(1.4, 0.04), tower.at(tower.L - 1.4, 0.04), F1, F2 - 0.6, lit())
band(tower.at(1.2), tower.at(tower.L - 1.2), F2 - 0.6, F2 - 0.35, 0.1, 'cap')
tn = Side(T1, TN)
wall(tn.at(2.0, 0.04), tn.at(tn.L - 2.0, 0.04), F1, F2 - 0.6, 'door')
band(tn.at(1.8), tn.at(tn.L - 1.8), F2 - 0.6, F2 - 0.35, 0.1, 'cap')
punched(tn, 1.0, tn.L - 1.0, 2, w=1.4)
for s in (1.5, tn.L - 1.5):                                     # lamps either side of the doors
    c = tn.at(s, 0.12)
    M.box(c.x - 0.18, c.x + 0.18, c.y - 0.12, c.y + 0.12, 6.4, 6.9, 'lamp')

# ---- 2. the west side, facing the practice field: tall brick piers, grey panels above -------
BAYS_W = 12
bw = west.L / BAYS_W
wall(west.a, west.b, ZB, F1, 'base')
for i in range(BAYS_W):
    a, b = west.at(i * bw), west.at((i + 1) * bw)
    wall(a, b, F1, 8.6, lit())
    wall(a, b, 9.4, 13.0, lit())
wall(west.a, west.b, 8.6, 9.4, 'metal_dark')
wall(west.a, west.b, 13.0, F3, 'metal_dark')
for i in range(BAYS_W + 1):
    c = west.at(i * bw)
    pier(c, west.n, 1.0, 0.35, F1, F3, 'brick')
    pier(c, west.n, 1.2, 0.45, F3, F3 + 0.25, 'cap')
wall(west.a, west.b, F3, CAP_Z, 'metal_light')
for i in range(BAYS_W):
    for z0, z1 in WIN[1:]:
        window(west.at((i + 0.5) * bw), west.t, west.n, z0 + 0.1, z1 - 0.2, 3.6)
band(west.a, west.b, CAP_Z, PAR, CAP_OUT, 'cap')

# ---- 3. the south side: like the field side, brick and glass below, cream above -------------
wall(south.a, south.b, ZB, F1, 'base')
storefront(south, 0.0, south.L, 5)
wall(south.a, south.b, F2 - 0.4, F5, 'precast')
punched(south, 0.0, south.L, 5)
band(south.a, south.b, F5, PAR, 0.25, 'cap')

# ---- 4. the north side: the glass front by the doors, the tall grey nose, the tower ---------
NW_A = north_at_x(NOSE_X0)
front = Side(NW_A, NW)
wall(front.a, front.b, ZB, F1, 'base')
PANELS = 3
pw = front.L / PANELS
for i in range(PANELS):
    a, b = front.at(i * pw), front.at((i + 1) * pw)
    wall(a, b, F1, 8.6, 'door' if i == 1 else lit())
    for z0, z1 in ((9.6, F3 - 0.5), (F3 + 0.5, F4 - 0.5), (F4 + 0.5, CAP_Z - 0.4)):
        wall(a, b, z0, z1, lit())
for z0, z1 in ((8.6, 9.6), (F3 - 0.5, F3 + 0.5), (F4 - 0.5, F4 + 0.5), (CAP_Z - 0.4, CAP_Z)):
    wall(front.a, front.b, z0, z1, 'metal_light')
for i in range(PANELS + 1):
    pier(front.at(i * pw), front.n, 0.22, 0.12, F1, CAP_Z, 'cap', top=False)
band(front.a, front.b, CAP_Z, PAR, CAP_OUT, 'cap')
# The entrance canopy on two posts, and its lamps.
ca, cb = front.at(0.6), front.at(front.L - 0.4)
cA, cB = ca + front.n * 4.0, cb + front.n * 4.0
M.quad((*ca, 8.9), (*cb, 8.9), (*cB, 8.9), (*cA, 8.9), 'cap')
M.quad((*cA, 8.5), (*cB, 8.5), (*cb, 8.5), (*ca, 8.5), 'cap')
wall(cB, cA, 8.5, 8.9, 'cap')
wall(ca, cA, 8.5, 8.9, 'cap')
wall(cB, cb, 8.5, 8.9, 'cap')
for s in (1.2, front.L - 1.0):
    c = front.at(s, 3.7)
    M.box(c.x - 0.12, c.x + 0.12, c.y - 0.12, c.y + 0.12, ZB, 8.5, 'metal_dark', skip=('B', 'T'))
for s in (2.5, front.L / 2, front.L - 2.5):
    c = front.at(s, 2.0)
    M.box(c.x - 0.25, c.x + 0.25, c.y - 0.25, c.y + 0.25, 8.42, 8.5, 'lamp', skip=('T',))
# The short wall between the nose and the tower.
wall(north_at_x(TOWER_X), north_at_x(NOSE_X1), ZB, PAR, 'metal_light')

# The nose: the north end of the tall middle strip, dark grey panels from the ground up, with a
# tall slot of glass on its north face and another on its west face.
nose_e = Side((NOSE_X1, 22.0), (NOSE_X1, NOSE_Y1))
nose_n = Side((NOSE_X1, NOSE_Y1), (NOSE_X0, NOSE_Y1))
nose_w = Side((NOSE_X0, NOSE_Y1), (NOSE_X0, 22.2))
for sd in (nose_e, nose_n, nose_w):
    wall(sd.a, sd.b, ZB, SPINE_PAR, 'metal_dark')
for sd, s0, s1 in ((nose_n, 2.4, 4.8), (nose_w, 0.8, 2.6)):
    for z0, z1 in ((F1 + 0.6, F2 - 0.3), (F2 + 0.3, F3 - 0.3), (F3 + 0.3, F4 - 0.3), (F4 + 0.3, F5 - 0.3), (F5 + 0.3, 28.6)):
        wall(sd.at(s0, 0.04), sd.at(s1, 0.04), z0, z1, lit())

# ---- 5. the roofs: the main roof, the tall middle strip, the camera box, the plant -----------
inner = inset(HALL, 0.3)
M.poly([(*p, ROOF) for p in inner], 'roof')
for i in range(4):
    a, b = inner[i], inner[(i + 1) % 4]
    wall(b, a, ROOF, PAR, 'cap')                                 # the parapet's inside
    M.quad((*HALL[i], PAR), (*HALL[(i + 1) % 4], PAR), (*b, PAR), (*a, PAR), 'cap')

sp_in = inset(SPINE, 0.3)
for i in range(len(SPINE)):
    a, b = v2(SPINE[i]), v2(SPINE[(i + 1) % len(SPINE)])
    if 3 <= i <= 5:
        continue                                                 # the nose's own walls, done above
    wall(a, b, ROOF, SPINE_PAR, 'metal_dark')
M.poly([(*p, SPINE_ROOF) for p in sp_in], 'roof')
for i in range(len(SPINE)):
    a, b = sp_in[i], sp_in[(i + 1) % len(SPINE)]
    wall(b, a, SPINE_ROOF, SPINE_PAR, 'metal_dark')
    M.quad((*SPINE[i], SPINE_PAR), (*SPINE[(i + 1) % len(SPINE)], SPINE_PAR), (*b, SPINE_PAR), (*a, SPINE_PAR), 'cap')
# A row of high windows along the tall strip's long sides.
for sd in (Side(SPINE[0], SPINE[1]), Side(SPINE[1], SPINE[2]), Side(SPINE[7], SPINE[0])):
    n_w = max(1, int(sd.L / 6.0))
    for k in range(n_w):
        window(sd.at((k + 0.5) * sd.L / n_w), sd.t, sd.n, 25.6, 27.6, 2.6, sill=False)

# The camera box at the roof's edge over the field, with its glass facing the field.
M.box(14.0, east.at(42.25).x - 0.1, -7.5, -3.0, ROOF, 27.0, 'precast', skip=('B',))
cb_side = Side(east.at(40.0, -0.1), east.at(44.5, -0.1))
wall(cb_side.at(0.3, 0.06), cb_side.at(cb_side.L - 0.3, 0.06), 25.0, 26.6, lit())
M.box(13.8, east.at(42.25).x + 0.1, -7.7, -2.8, 27.0, 27.2, 'cap', skip=('B',))
# The plant on the roof.
for x0, x1, y0, y1, h in ((8.5, 11.5, -26.0, -21.0, 1.6), (8.5, 11.0, 1.0, 5.0, 1.4), (-10.0, -7.0, 5.0, 8.5, 1.5),
                          (-10.5, -7.5, -30.0, -26.0, 1.3)):
    M.box(x0, x1, y0, y1, ROOF, ROOF + h, 'metal_light', skip=('B',))


# ---- 5. into a Blender mesh: texture positions and painted light -------------------------
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
keys = list(MATS)
own_uv = {}
for pts, mat, uv in M.faces:
    vs = [bm.verts.new(p) for p in pts]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        continue
    f.material_index = keys.index(mat)
    if uv:
        for l, tc in zip(f.loops, uv):
            l[uvl].uv = tc
        own_uv[f] = True
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bm.normal_update()
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
for f in bm.faces:
    if f in own_uv:
        continue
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
HI = 20.0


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
        h = min(max(p.z / HI, 0), 1)
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roofs, the landing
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
        if tile == 'picture':     # lit like the brick round it
            c = c.lerp(Vector((1, 1, 1)), 0.35)
        l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

me = bpy.data.meshes.new(STEM)
bm.to_mesh(me)
bm.free()
image = bpy.data.images.load(PICTURE)
image.pack()
for i, k in enumerate(keys):
    tile, colour = MATS[k]
    if tile == 'picture':
        m = bpy.data.materials.new(f'{STEM}_picture')
    elif tile == 'lamp':
        m = bpy.data.materials.new(f'{STEM}_{i}_lamp')
    else:
        m = bpy.data.materials.new(f'{STEM}_{i}_paint_{tile}')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    if tile == 'picture':
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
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
