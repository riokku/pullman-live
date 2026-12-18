# Builds the USDA-ARS Plant Bioscience Research Building for Pullman Live (decision 0127): the
# lab building USDA and WSU opened on 14 October 2026 where Johnson Hall's main wing stood, north
# of what is left of Johnson Hall on Wilson Road and against Vogel's north-east corner.
#
# OpenStreetMap doesn't map it yet, so its outline comes from WSU's September 2026 campus map and
# aerial photos (looked at only, never traced or shipped). Its look comes from the same photos and
# the news of its opening:
#   - four floors of orange-red brick, about 19 m to the roof, with rows of punched windows all
#     round and a grey metal band along the top;
#   - a tall cream plant room over the west half of the roof, a louvred screen round the plant
#     beside it, slim lab exhaust stacks and a few rooftop units;
#   - a two-storey glass entrance on the south side by Vogel, and service doors on the east end.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground
# under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I ars_plant_bioscience.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "USDA-ARS Plant Bioscience Research Building" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/ars_plant_bioscience.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'ars_plant_bioscience'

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
    'brick': ('brick', (0.37, 0.12, 0.065)),          # the orange-red brick
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot
    'panel': ('trim', (0.42, 0.44, 0.46)),            # the grey metal band along the top
    'cream': ('siding', (0.8, 0.77, 0.68)),           # the plant room's cream metal walls
    'coping': ('trim', (0.74, 0.74, 0.72)),           # the pale capping and sills
    'frame': ('trim', (0.2, 0.21, 0.23)),             # window frames and mullions
    'louvre': ('siding', (0.56, 0.58, 0.6)),          # the louvred screen on the roof
    'roof': ('flat_roof', (0.46, 0.47, 0.47)),        # the flat roofs
    'plant': ('flat_roof', (0.3, 0.31, 0.32)),        # the plant inside the screen
    'unit': ('trim', (0.82, 0.82, 0.8)),              # rooftop units and exhaust stacks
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




# ---- 1. the plan: WSU's campus map and the aerial photos, square to the map -------------------------
HX, HY = 38.25, 13.25
MAIN = [(-HX, -HY), (HX, -HY), (HX, HY), (-HX, HY)]   # anticlockwise: south, east, north, west
FLOORS = [0.3, 5.0, 9.6, 14.2]   # four floors of labs
TOP = 18.9                       # the main roof
PARAPET = TOP + 0.7
PENT = (-37.6, 1.0, -10.9, 6.9, 25.4)      # the tall cream plant room over the west half
SCREEN = (1.6, 17.2, -9.6, 8.4, TOP + 3.2)  # the louvred screen round the plant beside it
ENTRY = (4.0, 11.5)                        # the glass entrance on the south side, metres from the west end


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(MAIN) > 0


def flat(pts, z, mat):
    M.poly([(x, y, z) for x, y in pts], mat)


def foot(p):
    return ground(*p) - 0.6


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None, out=0.0):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 8.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n, out), side.at(s0 + (s1 - s0) * (i + 1) / n, out)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def win(side, s0, s1, z0, z1, out=0.05):
    """A window: a dark frame and its glass."""
    fa, fb = side.at(s0 - 0.1, out - 0.02), side.at(s1 + 0.1, out - 0.02)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, out), side.at(s1, out)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())


def capping(side, z_top, z_roof, wall_mat):
    a, b = side.at(-0.06, 0.06), side.at(side.L + 0.06, 0.06)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), wall_mat)


def concrete_foot(sd):
    n = max(1, int(math.ceil(sd.L / 8.0)))
    for k in range(n):
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        p, q = sd.at(s0, 0.06), sd.at(s1, 0.06)
        gp, gq = ground(*sd.at(s0)), ground(*sd.at(s1))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, gq + 0.5), (*p, gp + 0.5), 'concrete')


def door(sd, c, w, g, h=2.6, mat='door'):
    M.quad((*sd.at(c - w / 2, 0.1), g), (*sd.at(c + w / 2, 0.1), g), (*sd.at(c + w / 2, 0.1), g + h),
           (*sd.at(c - w / 2, 0.1), g + h), mat)


def punched(sd, skip=None):
    """Rows of punched windows, one row a floor, with a pale sill under each row."""
    cols = max(1, round(sd.L / 2.5))
    pitch = sd.L / cols
    for k in range(cols):
        c = pitch * (k + 0.5)
        if skip and skip[0] - 0.6 < c < skip[1] + 0.6:
            continue
        g = ground(*sd.at(c))
        for i, zf in enumerate(FLOORS):
            z0, z1 = zf + (1.0 if i else 0.9), zf + 3.5
            if z0 < g + 0.5:
                z0 = g + 0.5
            if z1 - z0 < 1.0:
                continue
            win(sd, c - 0.65, c + 0.65, z0, z1)
    for i, zf in enumerate(FLOORS[1:]):
        a, b = sd.at(0.4), sd.at(sd.L - 0.4)
        band(a, b, zf + 0.78, zf + 0.9, 0.12, 'coping', ends=False)


# ---- 2. the brick block -----------------------------------------------------------------------------
SIDES = [Side(MAIN[i], MAIN[(i + 1) % 4]) for i in range(4)]
for i, sd in enumerate(SIDES):
    piece_wall(sd, foot, TOP - 1.3, 'brick')
    piece_wall(sd, lambda p: TOP - 1.3, PARAPET - 0.3, 'panel', out=0.08)   # the grey band along the top
    M.quad((*sd.at(0, 0.08), TOP - 1.3), (*sd.at(sd.L, 0.08), TOP - 1.3), (*sd.at(sd.L), TOP - 1.3), (*sd.at(0), TOP - 1.3), 'panel')
    capping(sd, PARAPET, TOP, 'panel')
    concrete_foot(sd)
    punched(sd, skip=ENTRY if i == 0 else None)
flat(MAIN, TOP, 'roof')

# ---- 3. the glass entrance on the south side, and the service doors on the east end ------------------
south, east = SIDES[0], SIDES[1]
s0, s1 = ENTRY
g = max(ground(*south.at(s0)), ground(*south.at(s1)))
e0, e1 = south.at(s0, 0.0), south.at(s1, 0.0)
E0, E1 = south.at(s0, 2.2), south.at(s1, 2.2)
zt = FLOORS[2] - 0.2
for a, b in ((e0, E0), (E0, E1), (E1, e1)):     # the glass box standing out from the wall
    sd = Side(a, b)
    n = max(1, round(sd.L / 1.5))
    piece_wall(sd, lambda p: g - 0.3, g + 0.1, 'concrete')
    for k in range(n):
        win(sd, sd.L * k / n + 0.05, sd.L * (k + 1) / n - 0.05, g + 0.1, FLOORS[1] - 0.15, 0.03)
        win(sd, sd.L * k / n + 0.05, sd.L * (k + 1) / n - 0.05, FLOORS[1] + 0.15, zt - 0.1, 0.03)
    band(sd.a, sd.b, FLOORS[1] - 0.15, FLOORS[1] + 0.15, 0.05, 'frame', ends=False)
    M.quad((*sd.a, zt - 0.1), (*sd.b, zt - 0.1), (*sd.b, zt + 0.5), (*sd.a, zt + 0.5), 'panel')
door(Side(E0, E1), 3.75, 3.2, g + 0.02, 2.7)
M.poly([(*e0, zt + 0.5), (*e1, zt + 0.5), (*E1, zt + 0.5), (*E0, zt + 0.5)][::-1], 'roof')
M.poly([(*e0, zt + 0.5), (*e1, zt + 0.5), (*E1, zt + 0.5), (*E0, zt + 0.5)], 'roof')
for c in (8.0, 18.5):                           # roll-up doors and a steel door on the east end
    gg = ground(*east.at(c))
    door(east, c, 3.6, gg + 0.02, 4.0, 'panel')
    for k in range(5):
        z = gg + 0.6 + k * 0.7
        M.quad((*east.at(c - 1.8, 0.13), z), (*east.at(c + 1.8, 0.13), z), (*east.at(c + 1.8, 0.13), z + 0.06),
               (*east.at(c - 1.8, 0.13), z + 0.06), 'frame')
door(east, 13.2, 1.1, ground(*east.at(13.2)) + 0.02, 2.3, 'frame')

# ---- 4. on the roof: the cream plant room, the louvred screen, stacks and units ----------------------


def louvres(x0, x1, y0, y1, z0, z1):
    """A louvred screen: its four walls, uprights every few metres, a frame along the top."""
    M.box(x0, x1, y0, y1, z0, z1, 'louvre', skip=('T', 'B'))
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        sd = Side(a, b)
        n = max(1, round(sd.L / 4.8))
        for k in range(1, n):
            pier(sd, sd.L * k / n, 0.2, 0.12, z0, z1, 'frame')
        for f in (0.3, 0.55, 0.8):
            zf = z0 + (z1 - z0) * f
            M.quad((*sd.at(0, 0.05), zf - 0.08), (*sd.at(sd.L, 0.05), zf - 0.08), (*sd.at(sd.L, 0.05), zf + 0.08),
                   (*sd.at(0, 0.05), zf + 0.08), 'frame')
    M.box(x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, z1, z1 + 0.15, 'frame', skip=('B',))
    M.poly([(x0 + 0.3, y0 + 0.3, z1 - 0.8), (x1 - 0.3, y0 + 0.3, z1 - 0.8), (x1 - 0.3, y1 - 0.3, z1 - 0.8),
            (x0 + 0.3, y1 - 0.3, z1 - 0.8)], 'plant')


x0, x1, y0, y1, zp = PENT
M.box(x0, x1, y0, y1, TOP, zp, 'cream', skip=('B', 'T'))
M.poly([(x0, y0, zp), (x1, y0, zp), (x1, y1, zp), (x0, y1, zp)], 'roof')
M.box(x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, zp, zp + 0.3, 'coping', skip=('B',))
for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
    sd = Side(a, b)
    n = max(1, round(sd.L / 3.2))
    for k in range(1, n):   # the seams between its metal panels
        pier(sd, sd.L * k / n, 0.12, 0.05, TOP, zp, 'coping')
    for c0 in range(2, int(sd.L) - 3, 9):   # wide louvres for the air intakes
        M.quad((*sd.at(c0, 0.07), zp - 3.6), (*sd.at(c0 + 3.4, 0.07), zp - 3.6), (*sd.at(c0 + 3.4, 0.07), zp - 1.2),
               (*sd.at(c0, 0.07), zp - 1.2), 'louvre')
louvres(*SCREEN[:4], TOP, SCREEN[4])


def stack(cx, cy, z0, h, r=0.35):
    pts = [(cx + r * math.cos(2 * math.pi * j / 8), cy + r * math.sin(2 * math.pi * j / 8)) for j in range(8)]
    for j in range(8):
        wall(pts[j], pts[(j + 1) % 8], z0, z0 + h, 'unit')
    M.poly([(*p, z0 + h) for p in pts], 'plant')


for k in range(5):                 # slim lab exhaust stacks on the plant room
    stack(-31.0 + k * 6.5, -1.5, zp + 0.3, 4.2)
for cx, cy, w, d, h in ((24.0, 6.5, 3.4, 2.2, 1.8), (29.5, 6.5, 3.4, 2.2, 1.8), (25.0, -8.0, 2.4, 2.4, 1.4),
                        (33.0, -1.0, 2.0, 3.0, 1.2)):
    M.box(cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2, TOP, TOP + h, 'unit', skip=('B',))

# ---- 5. lamps along the walk on the south side ------------------------------------------------------
for x in (-24.0, -6.0, 12.0, 30.0):
    p = (x, -HY - 4.0)
    g = ground(*p)
    M.box(p[0] - 0.07, p[0] + 0.07, p[1] - 0.07, p[1] + 0.07, g - 0.3, g + 3.6, 'post', skip=('B',))
    M.sphere((p[0], p[1], g + 3.85), 0.22, 'lamp')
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
