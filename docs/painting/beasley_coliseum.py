# Builds Beasley Coliseum for Pullman Live, remade from photos (decision 0082): its true shape,
# painted in the storybook style.
#
# Measured from the 2024 aerial photo and drawn from photos taken along Stadium Way:
#   - the long eight-sided hall (1973), its tall band of brown metal panels standing out over a
#     recessed pale concrete base, and a light edge flashing round the top;
#   - the flat white roof with the big crimson Cougar head and GO COUGS painted on it (the hall's own
#     picture, beasley_coliseum_picture.py; Chris allowed the logo for now), the four round vents in
#     the middle and the roof hatch;
#   - the glass doors under the band: the main entrance facing the south plaza, and the west doors
#     where the footbridge over Stadium Way comes in;
#   - the south plaza, a paved terrace along the whole south side with broad steps down to the lower
#     walk, and railings where there are no steps;
#   - the sign by Stadium Way: BEASLEY COLISEUM over a lit message board, on a stone base.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it).
#
# Materials: the picture ('beasley_coliseum_picture') and tiles of the shared painted sheet
# ('..._paint_<tile>'), with the painted light in the vertex colours.
#
# usage: python -I beasley_coliseum.py <picture.png> <ground.json> <out.blend> <out.glb>
#   picture.png from beasley_coliseum_picture.py; ground.json from
#   node tools/landmark-footprint.mjs "Beasley Coliseum" --at 1450,-480 --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/beasley_coliseum.glb
import bpy, bmesh, sys, math, json
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
PICTURE, GROUND, OUT_BLEND, OUT_GLB = ARGS[:4]
STEM = 'beasley_coliseum'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# The eight corners of the OpenStreetMap outline (its other corners lie on these sides), going
# anticlockwise from the west: W, SW, S, SE, E, NE, N, NW.
HALL = [(-71.34, -8.51), (-54.74, -53.11), (-23.54, -67.51), (38.56, -44.41),
        (53.06, -13.81), (36.86, 31.29), (5.26, 45.69), (-56.64, 22.69)]

# ---- the ground round the hall (the lidar survey, metres above Z = 0) ----------------------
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
MATS = {  # key: (tile, colour); tile 'picture' is the hall's own picture
    'picture': ('picture', (1, 1, 1)),
    'band': ('siding', (0.2, 0.115, 0.07)),           # the brown metal panels (the boards stand upright)
    'base': ('trim', (0.78, 0.68, 0.5)),                # the pale concrete base
    'joint': ('trim', (0.06, 0.035, 0.022)),          # the dark joints between the band's panels
    'soffit': ('trim', (0.5, 0.48, 0.43)),
    'cap': ('trim', (0.66, 0.65, 0.62)),              # the light edge flashing
    'paving': ('stone', (0.58, 0.56, 0.51)),          # the plaza's paving slabs
    'steps': ('siding', (0.56, 0.54, 0.49)),          # the plaza steps' treads and risers
    'concrete': ('trim', (0.5, 0.47, 0.42)),
    'glass': ('glass', GLASS),
    'white': ('trim', (0.74, 0.74, 0.71)),            # door frames
    'iron': ('iron', (0.025, 0.025, 0.03)),           # railings, the sign's posts
    'vent': ('iron', (0.4, 0.41, 0.42)),
    'stone': ('stone', (0.42, 0.38, 0.33)),           # the sign's base
}

# ---- the picture (see beasley_coliseum_picture.py) ----------------------------------------
PW, PH, ROOF_ROWS = 1024, 768, 704
RX0, RX1, RY0, RY1 = -71.4, 53.1, -67.6, 45.7
REGIONS = {'name': (0, 0, 448, 64), 'message': (448, 0, 608, 64)}   # in the sign strip's pixels


def roof_uv(x, y):
    return ((x - RX0) / (RX1 - RX0), 1 - (RY1 - y) / (RY1 - RY0) * ROOF_ROWS / PH)


def region_uv(name):
    """The four corners of a sign-strip region: bottom-left, bottom-right, top-right, top-left."""
    x0, y0, x1, y1 = REGIONS[name]
    x0, y0, x1, y1 = x0 + 1.5, y0 + 1.5, x1 - 1.5, y1 - 1.5   # keep clear of the neighbours
    u0, u1 = x0 / PW, x1 / PW
    vb, vt = 1 - (ROOF_ROWS + y1) / PH, 1 - (ROOF_ROWS + y0) / PH
    return [(u0, vb), (u1, vb), (u1, vt), (u0, vt)]


# ---- the mesh builder ---------------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material, uvs or None)

    def poly(self, pts, mat, uv=None):
        self.faces.append(([Vector(p) for p in pts], mat, uv))

    def quad(self, a, b, c, d, mat, uv=None):
        self.poly([a, b, c, d], mat, uv)

    def obox(self, cx, cy, fx, fy, half_w, half_d, z0, z1, mat, skip=(), sides=None):
        """A box turned to face (fx, fy): half_w across that direction, half_d along it. Its
        sides are named F (front, facing fx, fy), K (back), L, R, T, B."""
        s = sides or {}
        f = Vector((fx, fy, 0)).normalized()
        r = Vector((f.y, -f.x, 0))
        c = Vector((cx, cy, 0))
        p = lambda a, b, z: c + r * a + f * b + Vector((0, 0, z))
        w, d = half_w, half_d
        if 'T' not in skip: self.quad(p(-w, -d, z1), p(w, -d, z1), p(w, d, z1), p(-w, d, z1), s.get('T', mat))
        if 'B' not in skip: self.quad(p(-w, d, z0), p(w, d, z0), p(w, -d, z0), p(-w, -d, z0), s.get('B', mat))
        if 'F' not in skip: self.quad(p(w, d, z0), p(-w, d, z0), p(-w, d, z1), p(w, d, z1), s.get('F', mat), s.get('F_uv'))
        if 'K' not in skip: self.quad(p(-w, -d, z0), p(w, -d, z0), p(w, -d, z1), p(-w, -d, z1), s.get('K', mat), s.get('K_uv'))
        if 'R' not in skip: self.quad(p(w, -d, z0), p(w, d, z0), p(w, d, z1), p(w, -d, z1), s.get('R', mat))
        if 'L' not in skip: self.quad(p(-w, d, z0), p(-w, -d, z0), p(-w, -d, z1), p(-w, d, z1), s.get('L', mat))

    def cylinder(self, cx, cy, r, z0, z1, mat, sides=8, cap=0.0):
        """An upright cylinder with a low cone of `cap` metres on top."""
        ring = [(cx + r * math.cos(2 * math.pi * k / sides), cy + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
            self.poly([(*a, z1), (*b, z1), (cx, cy, z1 + cap)], mat)


M = Mesh()
ZB = -6.0          # the walls' foot, under the lowest ground round the hall
ZS = 7.0           # the underside of the panel band
ZT = 14.4          # the top of the panel band
ZC = 14.8          # the top of the edge flashing
ZR = 14.2          # the roof
INSET = 1.6        # how far the base stands back under the band
N = len(HALL)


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


def side(i):
    """Side i, from corner i to corner i + 1: its two ends, length, direction and outward normal."""
    a, b = v2(HALL[i]), v2(HALL[(i + 1) % N])
    t = (b - a).normalized()
    return a, b, (b - a).length, t, Vector((t.y, -t.x))


OUT = [v2(p) for p in HALL]
BASE = inset(HALL, INSET)
CAPIN = inset(HALL, 0.5)
LIP = inset(HALL, -0.08)

# ---- 1. the hall: base, soffit, panel band, flashing and roof ------------------------------
arc = 0.0
for i in range(N):
    j = (i + 1) % N
    a, b, ln, t, n = side(i)
    ba, bb = BASE[i], BASE[j]
    M.quad((*ba, ZB), (*bb, ZB), (*bb, ZS), (*ba, ZS), 'base')
    M.quad((*a, ZS), (*ba, ZS), (*bb, ZS), (*b, ZS), 'soffit')            # faces down
    # The band: the lap-board tile turned upright, a board every 4 m round the hall.
    u0, u1 = ZS / 7.4, ZT / 7.4
    uv = [(u0, arc / 48), (u0, (arc + ln) / 48), (u1, (arc + ln) / 48), (u1, arc / 48)]
    M.quad((*a, ZS), (*b, ZS), (*b, ZT), (*a, ZT), 'band', uv)
    arc += ln
    # The joints between the panels: upright about every 4.6 m, and one across the middle.
    off = n * 0.03
    k = max(2, round(ln / 4.6))
    for m in range(1, k):
        c = a + t * (ln * m / k) + off
        e0, e1 = c - t * 0.07, c + t * 0.07
        M.quad((*e0, ZS), (*e1, ZS), (*e1, ZT), (*e0, ZT), 'joint')
    zm = (ZS + ZT) / 2
    M.quad((*(a + off), zm - 0.06), (*(b + off), zm - 0.06), (*(b + off), zm + 0.06), (*(a + off), zm + 0.06), 'joint')
    la, lb, ca, cb = LIP[i], LIP[j], CAPIN[i], CAPIN[j]
    M.quad((*la, ZT - 0.05), (*lb, ZT - 0.05), (*lb, ZC), (*la, ZC), 'cap')
    M.quad((*la, ZT - 0.05), (*a, ZT - 0.05), (*b, ZT - 0.05), (*lb, ZT - 0.05), 'cap')   # its underside
    M.quad((*la, ZC), (*lb, ZC), (*cb, ZC), (*ca, ZC), 'cap')
    M.quad((*cb, ZR), (*ca, ZR), (*ca, ZC), (*cb, ZC), 'cap')            # the flashing's inner face
M.poly([(*p, ZR) for p in CAPIN], 'picture', [roof_uv(p.x, p.y) for p in CAPIN])

# On the roof: the four round vents in the middle and the hatch near the north side.
for dx, dy in ((-1.4, -1.4), (1.4, -1.4), (-1.4, 1.4), (1.4, 1.4)):
    M.cylinder(-5.2 + dx * 0.75, 2.3 + dy * 0.75, 0.75, ZR, ZR + 0.5, 'vent', 8, 0.35)
M.obox(-28.6, 35.5, 0.37, -0.93, 1.1, 0.9, ZR, ZR + 1.2, 'cap', skip=('B',))

# ---- 2. the glass doors under the band ----------------------------------------------------
def doors(i, t0, t1, z0, z1, mullion=3.0):
    """Glass doors along the base of side i, from t0 to t1 of its length, with white frames."""
    j = (i + 1) % N
    ba, bb = BASE[i], BASE[j]
    tt = (bb - ba).normalized()
    nn = Vector((tt.y, -tt.x))
    p0, p1 = ba.lerp(bb, t0) + nn * 0.06, ba.lerp(bb, t1) + nn * 0.06
    M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), 'glass')
    width = (p1 - p0).length
    k = max(1, round(width / mullion))
    for m in range(k + 1):
        c = p0.lerp(p1, m / k) + nn * 0.08
        M.obox(c.x, c.y, nn.x, nn.y, 0.1, 0.08, z0, z1, 'white', skip=('B', 'K'))
    c0, c1 = p0 + nn * 0.08, p1 + nn * 0.08
    mid = c0.lerp(c1, 0.5)
    M.obox(mid.x, mid.y, nn.x, nn.y, width / 2 + 0.1, 0.08, z1, z1 + 0.25, 'white', skip=('B', 'K'))   # the head
    M.obox(mid.x, mid.y, nn.x, nn.y, width / 2 + 0.1, 0.08, 2.4 + z0, 2.5 + z0, 'white', skip=('B', 'K'))  # the transom


Z_PLAZA = 0.3
doors(2, 0.2, 0.8, Z_PLAZA, Z_PLAZA + 3.6)            # the main entrance, onto the south plaza
doors(0, 0.42, 0.62, 0.3, 3.2)                        # the west doors, at the footbridge

# ---- 3. the south plaza and its steps -----------------------------------------------------
a, b, ln, t, n = side(2)
DEEP, STEP_D, STEPS = 6.0, 0.8, 10
s0, s1 = -3.0, ln + 3.0            # the terrace runs a little past both ends of the side
q0, q1 = 0.18 * ln, 0.82 * ln      # where the steps are
P = lambda s, d, z: (*(a + t * s + n * d), z)
M.quad(P(s0, 0, Z_PLAZA), P(s0, DEEP, Z_PLAZA), P(s1, DEEP, Z_PLAZA), P(s1, 0, Z_PLAZA), 'paving')
# The terrace's front wall beside the steps, and its ends.
for sa, sb in ((s0, q0), (q1, s1)):
    M.quad(P(sa, DEEP, ZB), P(sb, DEEP, ZB), P(sb, DEEP, Z_PLAZA), P(sa, DEEP, Z_PLAZA), 'concrete')
M.quad(P(s0, 0, ZB), P(s0, DEEP, ZB), P(s0, DEEP, Z_PLAZA), P(s0, 0, Z_PLAZA), 'concrete')
M.quad(P(s1, DEEP, ZB), P(s1, 0, ZB), P(s1, 0, Z_PLAZA), P(s1, DEEP, Z_PLAZA), 'concrete')
# The steps, down to the lower walk.
# Each step clears the ground under it everywhere along its width; the bottom one is lowest.
foot = sum(ground(*(a + t * s + n * (DEEP + STEPS * STEP_D))) for s in (q0, (q0 + q1) / 2, q1)) / 3
drop = (Z_PLAZA - foot + 0.15) / STEPS
for k in range(1, STEPS):
    d = DEEP + (k + 0.5) * STEP_D
    high = max(ground(*(a + t * (q0 + (q1 - q0) * m / 12) + n * d)) for m in range(13))
    drop = min(drop, (Z_PLAZA - high - 0.45) / k)   # the map's ground is finer than this 5 m grid
profile = []
for k in range(STEPS):
    d0, d1 = DEEP + k * STEP_D, DEEP + (k + 1) * STEP_D
    z_top = Z_PLAZA - k * drop
    z_next = z_top - drop
    M.quad(P(q1, d0, z_top), P(q0, d0, z_top), P(q0, d1, z_top), P(q1, d1, z_top), 'steps',
           [(0, 0), (1.8 * (q1 - q0) / 2.4, 0), (1.8 * (q1 - q0) / 2.4, 1 / 12), (0, 1 / 12)])
    M.quad(P(q0, d1, z_next), P(q1, d1, z_next), P(q1, d1, z_top), P(q0, d1, z_top), 'steps',
           [(0, 0), (1.8 * (q1 - q0) / 2.4, 0), (1.8 * (q1 - q0) / 2.4, 1 / 12), (0, 1 / 12)])
    profile += [(d0, z_top), (d1, z_top)]
end = DEEP + STEPS * STEP_D
z_last = Z_PLAZA - STEPS * drop      # the front of the bottom step, down into the ground
M.quad(P(q0, end, ZB), P(q1, end, ZB), P(q1, end, z_last), P(q0, end, z_last), 'concrete')
for s, flip in ((q0, True), (q1, False)):         # the cheek walls at the ends of the flight
    pts = [P(s, DEEP, ZB)] + [P(s, d, z) for d, z in profile] + [P(s, end, ZB)]
    M.poly(pts if not flip else pts[::-1], 'concrete')
# Railings along the terrace edge where there are no steps: a top rail and posts.
for sa, sb in ((s0 + 0.3, q0 - 0.3), (q1 + 0.3, s1 - 0.3)):
    for d_off, flip in ((DEEP - 0.15, False), (DEEP - 0.19, True)):
        pts = [P(sa, d_off, Z_PLAZA + 1.0), P(sb, d_off, Z_PLAZA + 1.0), P(sb, d_off, Z_PLAZA + 1.06), P(sa, d_off, Z_PLAZA + 1.06)]
        M.poly(pts if not flip else [pts[1], pts[0], pts[3], pts[2]], 'iron')
    k = max(1, round((sb - sa) / 2.5))
    for m in range(k + 1):
        c = a + t * (sa + (sb - sa) * m / k) + n * (DEEP - 0.17)
        M.obox(c.x, c.y, n.x, n.y, 0.03, 0.03, Z_PLAZA, Z_PLAZA + 1.0, 'iron', skip=('B', 'T'))

# ---- 4. the sign by Stadium Way -----------------------------------------------------------
SX_, SY_ = -80.0, -16.0                   # beside the hall's west corner, facing the road
f = Vector((-0.905, -0.426))
g0 = ground(SX_, SY_)
M.obox(SX_, SY_, f.x, f.y, 3.6, 0.5, g0 - 1.0, g0 + 1.2, 'stone', skip=('B',))
for o in (-2.7, 2.7):
    c = Vector((SX_, SY_)) + Vector((f.y, -f.x)) * o
    M.obox(c.x, c.y, f.x, f.y, 0.14, 0.14, g0 + 1.2, g0 + 6.1, 'iron', skip=('B',))
M.obox(SX_, SY_, f.x, f.y, 3.3, 0.16, g0 + 1.6, g0 + 4.4, 'iron',
       sides={'F': 'picture', 'F_uv': region_uv('message')})
M.obox(SX_, SY_, f.x, f.y, 3.3, 0.16, g0 + 4.6, g0 + 5.6, 'iron',
       sides={'F': 'picture', 'F_uv': region_uv('name'), 'K': 'picture', 'K_uv': region_uv('name')})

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
        key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
        if key not in cache:
            cache[key] = occlusion(p, f.normal)
        ao = cache[key]
        h = min(max(p.z / HI, 0), 1)
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roof, the plaza
            s = max(s, 0.8)
        light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
        shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
        c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
        wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
        tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
        c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
        if tile in ('trim', 'stone') and p.z < ground(p.x, p.y) + 1.2 and f.normal.z < 0.5:   # damp at the foot of the walls
            dd = min(max(1 - (p.z - ground(p.x, p.y)) / 1.2, 0), 1)
            c = Vector((c.x * (1 - 0.2 * dd), c.y * (1 - 0.12 * dd), c.z * (1 - 0.2 * dd)))
        if kind == 'soffit':      # deep in the band's shadow
            c = c * 0.7
        if tile == 'glass':
            c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
        if tile == 'picture':     # the roof keeps a little shade; the sign is lit
            c = c.lerp(Vector((1, 1, 1)), 0.45 if f.normal.z > 0.6 else 0.8)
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
