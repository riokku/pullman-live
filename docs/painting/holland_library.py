# Builds Holland Library for Pullman Live, remade from photos (decision 0088): its true shape and
# heights, painted in the storybook style.
#
# Measured from the 2024 lidar survey, which lines up with the OpenStreetMap outline here, and drawn
# from photos of its east side over the Terrell Library dome, its south side behind the granite
# entrance, and an old postcard of its west side:
#   - a long flat-roofed block, its roof about 14 m over the ground on the west and 20 m on the east,
#     where the ground falls away under Terrell Library's plaza;
#   - the two long sides: three floors of wide windows in bands, between cream piers and over cream
#     panels, with brick at each end and a deep brick band along the top;
#   - the two short ends in brick, with rows of white-framed windows;
#   - the brick blocks on the roof: the big one in the middle (about 27 m), the stair block on the
#     east edge (about 25 m) and the raised strips that cross the roof (about 22 m);
#   - the low granite entrance on the south side, with its glass doors and the glass roof behind it.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The library stands about 3.2 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I holland_library.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Holland Library" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/holland_library.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'holland_library'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the library's own frame: u across (east), v along (north), turned 3.2 degrees ---------
TURN = math.atan2(4.7, 84.7)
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
    'brick': ('brick', (0.36, 0.1, 0.06)),            # the red-brown brick
    'cream': ('trim', (0.86, 0.82, 0.7)),             # the cream piers and panels of the long sides
    'white': ('trim', (0.95, 0.94, 0.9)),             # window frames and sills
    'coping': ('trim', (0.78, 0.76, 0.7)),            # the parapet tops
    'stone': ('stone', (0.55, 0.52, 0.47)),           # the foot of the walls
    'granite': ('stone', (0.42, 0.33, 0.3)),          # the pink-grey granite of the entrance
    'roof': ('flat_roof', (0.26, 0.25, 0.25)),        # the dark roofs
    'louvre': ('siding', (0.3, 0.3, 0.31)),           # the vents on the roof blocks
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'teal': ('glass', (0.05, 0.22, 0.24)),            # the entrance's teal glass
}


# ---- the mesh builder (in the library's own frame) -------------------------------------------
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
RNG = random.Random(88)   # which windows stay dark at night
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




# ---- the outline (in the library's frame) and its heights -----------------------------------
OUTLINE = [(18.06, 47.83), (-25.86, 47.0), (-25.86, -37.83), (16.6, -37.78), (17.07, -19.22)]   # anticlockwise from the north-east corner
ROOF, TOP_P = 20.0, 21.0          # the main roof, and the top of its parapet
BAND = 17.8                       # the deep brick band along the top of the long sides
ROWS = (7.0, 10.5, 14.0)          # the window sills, floor over floor
WIN_H = 2.3
END = 5.0                         # the brick at each end of the long sides
PAVILION = (-25.0, 16.0, -46.5, -40.5, 10.7)   # the granite entrance: u0, u1, v0, v1, top
LINK_TOP = 9.4                    # the glass roof between the entrance and the library


def coping(a, b, n, roof, top, mat):
    """A parapet's cap and its inside face over the roof."""
    band(a, b, top - 0.25, top, 0.1, 'coping', ends=False)
    ai, bi = a - n * 0.3, b - n * 0.3
    wall(bi, ai, roof, top, mat)
    M.quad((*a, top), (*b, top), (*bi, top), (*ai, top), 'coping')


def foot(side, s0, s1):
    """The stone foot of a wall, stepping with the ground."""
    m = max(1, int((s1 - s0) / 6.0))
    for q in range(m):
        q0, q1 = s0 + (s1 - s0) * q / m, s0 + (s1 - s0) * (q + 1) / m
        g = ground_along(side, q0, q1)
        wall(side.at(q0, 0.03), side.at(q1, 0.03), ZB, g + 0.5, 'stone')


def framed(side, s0, s1, z0, z1):
    """A white-framed window with its sill, in a brick wall."""
    wall(side.at(s0 - 0.15, 0.04), side.at(s1 + 0.15, 0.04), z0 - 0.15, z1 + 0.15, 'white')
    wall(side.at(s0, 0.08), side.at(s1, 0.08), z0, z1, lit())
    band(side.at(s0 - 0.25), side.at(s1 + 0.25), z0 - 0.33, z0 - 0.15, 0.14, 'white')


def long_side(side, brick_a, brick_b):
    """Bands of wide windows between cream piers, over cream panels, with brick at the ends and a
    deep brick band along the top."""
    c0 = END if brick_a else 0.0
    c1 = side.L - END if brick_b else side.L
    for s0, s1 in ((0.0, c0), (c1, side.L)):          # the brick ends, a narrow window on each floor
        if s1 - s0 < 0.5:
            continue
        wall(side.at(s0), side.at(s1), ZB, TOP_P, 'brick')
        m = (s0 + s1) / 2
        g = ground_along(side, s0, s1)
        for f in ROWS:
            if g < f - 0.3:
                framed(side, m - 0.6, m + 0.6, f, f + WIN_H)
    wall(side.at(c0), side.at(c1), ZB, BAND, 'cream')
    wall(side.at(c0), side.at(c1), BAND, TOP_P, 'brick')
    band(side.at(c0), side.at(c1), BAND - 0.18, BAND, 0.08, 'coping', ends=False)
    n = max(1, round((c1 - c0) / 3.8))
    bw = (c1 - c0) / n
    for k in range(n + 1):                              # the cream piers
        s = min(max(c0 + k * bw, c0 + 0.3), c1 - 0.3)
        pier(side, s, 0.6, 0.25, ZB, BAND - 0.18, 'cream')
    for f in ROWS:
        for k in range(n):
            a, b = c0 + k * bw + 0.35, c0 + (k + 1) * bw - 0.35
            if ground_along(side, a, b) > f - 0.3:
                continue
            wall(side.at(a, 0.05), side.at(b, 0.05), f, f + WIN_H, lit())
            for q in (1, 2):                            # the mullions
                m = a + (b - a) * q / 3
                wall(side.at(m - 0.06, 0.08), side.at(m + 0.06, 0.08), f, f + WIN_H, 'white')
        band(side.at(c0), side.at(c1), f - 0.2, f, 0.1, 'white', ends=False)
    foot(side, 0.0, side.L)


def brick_side(side, hide=None):
    """A brick end with rows of white-framed windows; `hide` = (s0, s1, z): no windows below z there
    (behind the entrance)."""
    wall(side.a, side.b, ZB, TOP_P, 'brick')
    n = max(1, round(side.L / 4.4))
    bw = side.L / n
    for k in range(n):
        a, b = k * bw + 0.7, (k + 1) * bw - 0.7
        g = ground_along(side, a, b)
        for f in ROWS:
            if g > f - 0.3:
                continue
            if hide and hide[0] < b and a < hide[1] and f < hide[2]:
                continue
            framed(side, a, b, f, f + WIN_H)
    band(side.a, side.b, BAND - 0.18, BAND, 0.08, 'coping', ends=False)
    foot(side, 0.0, side.L)


# ---- 1. the walls -------------------------------------------------------------------------
SIDES = [Side(OUTLINE[k], OUTLINE[(k + 1) % len(OUTLINE)]) for k in range(len(OUTLINE))]
north, west, south, east_s, east_n = SIDES
brick_side(north)
long_side(west, True, True)
brick_side(south, hide=(0.0, south.L, PAVILION[4] + 0.3))
long_side(east_s, True, False)
long_side(east_n, False, True)
for side in SIDES:
    coping(side.a, side.b, side.n, ROOF, TOP_P, 'brick')
M.poly([(*p, ROOF) for p in OUTLINE], 'roof')


# ---- 2. on the roof: the brick blocks and the raised strips -----------------------------------
def roof_block(u0, u1, v0, v1, z0, top, parapet=0.6, louvres=()):
    """A brick block on the roof with a capped parapet; louvres = the sides ('S', 'E', 'N', 'W')
    with a grey vent."""
    pts = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    for k, s in enumerate('SENW'):
        sd = Side(pts[k], pts[(k + 1) % 4])
        if parapet:
            wall(sd.a, sd.b, z0, top + parapet, 'brick')
            coping(sd.a, sd.b, sd.n, top, top + parapet, 'brick')
        else:
            wall(sd.a, sd.b, z0, top, 'brick')
            band(sd.a, sd.b, top - 0.2, top, 0.06, 'coping', ends=False)
        if s in louvres:
            c = sd.L / 2
            w = min(4.0, sd.L - 2.0)
            wall(sd.at(c - w / 2, 0.04), sd.at(c + w / 2, 0.04), top - 2.6, top - 0.9, 'louvre')
    M.poly([(*p, top) for p in pts], 'roof')


def east_edge(v):
    """Where the east wall is, at v along the library."""
    if v < -19.22:
        return 16.6 + (v + 37.78) * (0.47 / 18.56)
    return 17.07 + (v + 19.22) * (0.99 / 67.05)


roof_block(-5.5, 2.5, -34.0, 44.0, ROOF, 21.9, parapet=0)       # the raised strip down the middle
roof_block(-11.5, 5.5, -20.0, -12.5, ROOF, 21.9, parapet=0)     # and the two that cross it
roof_block(-9.5, 6.5, 16.5, 23.5, ROOF, 21.9, parapet=0)
roof_block(-9.8, 3.6, -10.6, 11.4, ROOF, 26.2, louvres=('E', 'W'))   # the big block in the middle
roof_block(-4.1, -1.6, 0.6, 3.1, 26.2, 29.6, parapet=0, louvres=('N', 'S', 'E', 'W'))
e = min(east_edge(-3.6), east_edge(11.8)) - 0.05
roof_block(12.0, e, -3.6, 11.8, ROOF, 24.6, louvres=('N',))    # the stair block on the east edge


# ---- 3. the granite entrance on the south side, and the glass roof behind it ----------------------
U0, U1, V0, V1, PT = PAVILION
LINK = (-24.0, 15.0, V1, -37.6)
M.box(LINK[0], LINK[1], LINK[2], LINK[3], LINK_TOP - 0.3, LINK_TOP, 'granite', skip=('B', 'T', 'S', 'N'))
M.poly([(LINK[0], LINK[2], LINK_TOP), (LINK[1], LINK[2], LINK_TOP), (LINK[1], LINK[3], LINK_TOP), (LINK[0], LINK[3], LINK_TOP)], 'glass')
for u in (LINK[0], LINK[1]):   # its glass ends
    sd = Side((u, LINK[3]), (u, LINK[2])) if u < 0 else Side((u, LINK[2]), (u, LINK[3]))
    g = ground_along(sd, 0, sd.L)
    wall(sd.a, sd.b, ZB, g + 0.2, 'granite')
    wall(sd.a, sd.b, g + 0.2, LINK_TOP - 0.3, 'teal')
pv = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
front = Side(pv[0], pv[1])
OPEN = ((2.0, 12.0, False), (15.5, 25.5, True), (29.0, 39.0, False))   # the glass fronts; the middle one has the doors
s = 0.0
for a, b, _ in OPEN:   # the granite between them
    wall(front.at(s), front.at(a), ZB, PT, 'granite')
    s = b
wall(front.at(s), front.b, ZB, PT, 'granite')
for a, b, doors in OPEN:
    g = ground_along(front, a, b)
    top = g + 3.4      # the glass, under a deep granite band
    wall(front.at(a), front.at(b), top, PT, 'granite')
    back_a, back_b = front.at(a, -1.2), front.at(b, -1.2)
    wall(back_a, back_b, ZB, g + 0.15, 'granite')
    wall(back_a, back_b, g + 0.15, top, 'teal')
    for q in range(1, 5):   # the mullions
        m = a + (b - a) * q / 5
        wall(front.at(m - 0.05, -1.17), front.at(m + 0.05, -1.17), g + 0.15, top, 'white')
    if doors:
        for d in (-1.8, 0.0, 1.8):
            c = (a + b) / 2 + d
            wall(front.at(c - 0.8, -1.14), front.at(c + 0.8, -1.14), g + 0.15, g + 2.6, 'door')
    M.quad((*back_a, top), (*back_b, top), (*front.at(b), top), (*front.at(a), top), 'granite')   # the soffit
    wall(front.at(a), back_a, ZB, top, 'granite')   # the returns
    wall(back_b, front.at(b), ZB, top, 'granite')
for k in (1, 3):   # the ends
    sd = Side(pv[k], pv[(k + 1) % 4])
    wall(sd.a, sd.b, ZB, PT, 'granite')
sd = Side(pv[2], pv[3])   # the back, over the glass roof
wall(sd.a, sd.b, LINK_TOP - 0.3, PT, 'granite')
for k in (1, 2, 3, 0):
    sd = Side(pv[k], pv[(k + 1) % 4])
    coping(sd.a, sd.b, sd.n, PT - 0.5, PT, 'granite')
M.poly([(*p, PT - 0.5) for p in pv], 'roof')
foot(front, 0.0, front.L)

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
