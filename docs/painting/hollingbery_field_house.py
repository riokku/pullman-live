# Builds Hollingbery Field House for Pullman Live, remade from photos (decision 0084): its true
# shape, painted in the storybook style.
#
# Measured from the 2024 lidar survey (the eaves about 17 m up, the ridge about 26 m) and the aerial
# photo, and drawn from an old photo of its south end and a recent one of its long side:
#   - the long brick hall under one big gable roof running north to south, its grey roof with the
#     long strip of skylights over the ridge;
#   - the long sides: brick piers between the bays, two tiers of tall narrow windows in every bay,
#     a pale base;
#   - the two gable ends, their brick walls rising a little above the roof under stone coping,
#     corner piers with stone caps, a tall group of five pointed windows in the gable and the doors
#     under them.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it).
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and the door lamps ('..._lamp'). No picture of its own.
#
# usage: python -I hollingbery_field_house.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Hollingbery Field House" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/hollingbery_field_house.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'hollingbery_field_house'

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
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp that glows at night
    'brick': ('brick', (0.3, 0.085, 0.05)),
    'base': ('stone', (0.8, 0.68, 0.46)),            # the pale base along the foot of the walls
    'trim': ('trim', (0.7, 0.64, 0.52)),              # coping, caps, sills, the window surrounds
    'roof': ('flat_roof', (0.16, 0.17, 0.16)),        # the grey roof
    'skylight': ('trim', (0.72, 0.74, 0.72)),         # the strip of skylights over the ridge
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'iron': ('iron', (0.025, 0.025, 0.03)),
    'lamp': ('lamp', (0.95, 0.9, 0.75)),
}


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
RNG = random.Random(84)   # which windows stay dark at night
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


def edge(poly, i):
    """Side i of an anticlockwise polygon: its two ends, length, direction and outward normal."""
    a, b = v2(poly[i]), v2(poly[(i + 1) % len(poly)])
    t = (b - a).normalized()
    return a, b, (b - a).length, t, Vector((t.y, -t.x))


def wall(a, b, z0, z1, mat, za1=None):
    """A wall from a to b (the outside on the right, as for an anticlockwise polygon)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, za1 if za1 is not None else z1), mat)


def band(a, b, z0, z1, out, mat):
    """A course standing `out` metres proud of the wall from a to b: its face, top and underside."""
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a + n * out - t * out, b + n * out + t * out
    wall(a2, b2, z0, z1, mat)
    M.quad((*a2, z1), (*b2, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*b2, z0), (*a2, z0), mat)
    M.quad((*a, z0), (*a2, z0), (*a2, z1), (*a, z1), mat)      # the ends
    M.quad((*b2, z0), (*b, z0), (*b, z1), (*b2, z1), mat)


# ---- the hall (anticlockwise from the south-west corner; the OSM outline) -------------------
SW, SE, NE, NW = Vector((-24.18, -33.58)), Vector((17.62, -33.98)), Vector((18.52, 63.82)), Vector((-23.28, 64.12))
HALL = [SW, SE, NE, NW]
Z_EAVE, Z_RIDGE = 17.0, 25.9          # from the lidar survey
PAR = 0.6                             # how far the gable walls rise above the roof
OVER = 0.6                            # the eaves' overhang
LENGTH = (NW - SW).length
HALF = (SE - SW).length / 2


def west(v):
    return SW.lerp(NW, v)


def east(v):
    return SE.lerp(NE, v)


def ridge(v):
    return west(v).lerp(east(v), 0.5)


def roof_pt(u, v, lift=0.0):
    """A point of the roof: u across (-1 the west wall, 0 the ridge, 1 the east wall; beyond 1 on
    the eaves), v along the hall from the south end (0) to the north end (1)."""
    r = ridge(v)
    side = west(v) if u < 0 else east(v)
    p = r.lerp(side, abs(u))
    return Vector((p.x, p.y, Z_RIDGE - (Z_RIDGE - Z_EAVE) * abs(u) + lift))


def window(c, t, n, z0, z1, w, out=0.05, pointed=0.0):
    """One window centred at c on a wall running along t (outside towards n), with its sill and
    head; `pointed` adds a pointed top that many metres high."""
    p0, p1 = c - t * (w / 2) + n * out, c + t * (w / 2) + n * out
    mat = 'glass_dark' if RNG.random() < 0.25 else 'glass'
    M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), mat)
    cs = c + n * (out + 0.06)
    M.obox(cs.x, cs.y, n.x, n.y, w / 2 + 0.12, 0.1, z0 - 0.16, z0, 'trim', skip=('B', 'K', 'L', 'R'))
    if pointed:
        top = c + n * out
        M.poly([(*p0, z1), (*p1, z1), (*top, z1 + pointed)], mat)
        a, b, k = p0 + n * 0.08, p1 + n * 0.08, top + n * 0.08   # the stone arch round it
        M.quad((*a, z1), (*k, z1 + pointed), (*k, z1 + pointed + 0.25), (*a, z1 + 0.25), 'trim')
        M.quad((*k, z1 + pointed), (*b, z1), (*b, z1 + 0.25), (*k, z1 + pointed + 0.25), 'trim')
    else:
        M.obox(cs.x, cs.y, n.x, n.y, w / 2 + 0.16, 0.1, z1, z1 + 0.25, 'trim', skip=('B', 'K', 'L', 'R'))


# ---- 1. the long sides: brick, a pale base, piers between the bays and two tiers of windows --
BAYS = 18
for a, b in ((SE, NE), (NW, SW)):     # the east side, then the west side
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    ln = (b - a).length
    wall(a, b, ZB, Z_EAVE, 'brick')
    wall(a + n * 0.08 - t * 0.08, b + n * 0.08 + t * 0.08, ZB, 2.2, 'base')
    band(a, b, 2.2, 2.45, 0.1, 'trim')
    for k in range(1, BAYS):
        c = a + t * (ln * k / BAYS) + n * 0.2
        M.obox(c.x, c.y, n.x, n.y, 0.35, 0.2, ZB, Z_EAVE - 0.7, 'brick', skip=('B', 'K'))
        M.obox(c.x, c.y, n.x, n.y, 0.45, 0.28, Z_EAVE - 0.7, Z_EAVE - 0.4, 'trim', skip=('B', 'K'))
    for k in range(BAYS):
        for f in (0.32, 0.68):
            c = a + t * (ln * (k + f) / BAYS)
            if k in (0, BAYS - 1) and abs(f - 0.5) > 0 and ((k == 0 and f < 0.5) or (k == BAYS - 1 and f > 0.5)):
                continue                  # clear of the corner piers
            window(c, t, n, 3.2, 7.6, 0.95)
            window(c, t, n, 9.4, 15.2, 0.95)

# ---- 2. the roof: one big gable, the eaves, the skylights over the ridge ------------------
VS, VN = 0.5 / LENGTH, 1 - 0.5 / LENGTH          # inside the gable walls
UO = 1 + OVER / HALF
M.quad(roof_pt(-UO, VS), roof_pt(0, VS), roof_pt(0, VN), roof_pt(-UO, VN), 'roof')
M.quad(roof_pt(0, VS), roof_pt(UO, VS), roof_pt(UO, VN), roof_pt(0, VN), 'roof')
for u, (va, vb) in ((-UO, (VN, VS)), (UO, (VS, VN))):   # the fascia along each eave, facing out
    pa, pb = roof_pt(u, va), roof_pt(u, vb)
    M.quad(pa - Z * 0.35, pb - Z * 0.35, pb, pa, 'trim')
zs = roof_pt(UO, VS).z - 0.35                  # the soffits under the eaves
M.quad((*west(VS), zs), (*roof_pt(-UO, VS).xy, zs), (*roof_pt(-UO, VN).xy, zs), (*west(VN), zs), 'trim')
M.quad((*east(VS), zs), (*east(VN), zs), (*roof_pt(UO, VN).xy, zs), (*roof_pt(UO, VS).xy, zs), 'trim')
# The skylights: a long strip over the ridge, as in the aerial photo.
S0, S1 = (-16.2 - SW.y) / LENGTH, (60.3 - SW.y) / LENGTH
US = 4.5 / HALF
M.quad(roof_pt(-US, S0, 0.12), roof_pt(0, S0, 0.12), roof_pt(0, S1, 0.12), roof_pt(-US, S1, 0.12), 'skylight')
M.quad(roof_pt(0, S0, 0.12), roof_pt(US, S0, 0.12), roof_pt(US, S1, 0.12), roof_pt(0, S1, 0.12), 'skylight')
for v, sgn in ((S0, 1), (S1, -1)):            # the strip's low ends, facing along the roof
    for ua, ub in ((-US, 0), (0, US)):
        a, b = roof_pt(ua, v), roof_pt(ub, v)
        if sgn < 0:
            a, b = b, a
        M.quad(a, b, b + Z * 0.12, a + Z * 0.12, 'trim')
for u in (-US, US):                           # and its long edges
    a, b = roof_pt(u, S0), roof_pt(u, S1)
    if u > 0:
        a, b = b, a
    M.quad(b, a, a + Z * 0.12, b + Z * 0.12, 'trim')
r0, r1 = ridge(VS), ridge(VN)                 # the ridge cap
rd = (r1 - r0).normalized()
mid = r0.lerp(r1, 0.5)
M.obox(mid.x, mid.y, rd.y, -rd.x, (r1 - r0).length / 2, 0.3, Z_RIDGE + 0.05, Z_RIDGE + 0.3, 'trim', skip=('B',))


# ---- 3. the gable ends --------------------------------------------------------------------
def gable(a, b, v_in):
    """The gable wall along a -> b (an end of the hall), rising PAR above the roof under coping;
    `v_in` is where the roof meets its inside face."""
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    r = a.lerp(b, 0.5)
    ze, zr = Z_EAVE + PAR, Z_RIDGE + PAR
    M.poly([(*a, ZB), (*b, ZB), (*b, ze), (*r, zr), (*a, ze)], 'brick')
    wall(a + n * 0.08 - t * 0.08, b + n * 0.08 + t * 0.08, ZB, 2.2, 'base')
    ai = west(v_in) if (a - west(v_in)).length < (a - east(v_in)).length else east(v_in)
    bi = east(v_in) if ai == west(v_in) else west(v_in)
    ri = ridge(v_in)
    M.quad((*ri, Z_RIDGE), (*ai, Z_EAVE), (*ai, ze), (*ri, zr), 'brick')      # inside, over the roof
    M.quad((*bi, Z_EAVE), (*ri, Z_RIDGE), (*ri, zr), (*bi, ze), 'brick')
    M.quad((*a, ze), (*r, zr), (*ri, zr), (*ai, ze), 'trim')                # the coping
    M.quad((*r, zr), (*b, ze), (*bi, ze), (*ri, zr), 'trim')
    ao, bo, ro = a + n * 0.06, b + n * 0.06, r + n * 0.06                    # its face
    M.quad((*ao, ze - 0.35), (*ro, zr - 0.35), (*ro, zr), (*ao, ze), 'trim')
    M.quad((*ro, zr - 0.35), (*bo, ze - 0.35), (*bo, ze), (*ro, zr), 'trim')
    # The corner piers, rising above the eaves under stone caps.
    for c0, sgn in ((a, 1), (b, -1)):
        c = c0 + t * (0.55 * sgn) + n * 0.25
        M.obox(c.x, c.y, n.x, n.y, 0.95, 0.65, ZB, Z_EAVE + 1.6, 'brick', skip=('B',))
        M.obox(c.x, c.y, n.x, n.y, 1.08, 0.78, Z_EAVE + 1.6, Z_EAVE + 1.95, 'trim', skip=())
        M.obox(c.x, c.y, n.x, n.y, 0.7, 0.4, Z_EAVE + 1.95, Z_EAVE + 2.5, 'trim', skip=('B',))
    # The tall group of five pointed windows in the gable, in a stone surround with transoms.
    for k, (dx, ztop) in enumerate(((-3.8, 16.6), (-1.9, 18.4), (0.0, 19.6), (1.9, 18.4), (3.8, 16.6))):
        window(r + t * dx, t, n, 8.0, ztop, 1.35, out=0.08, pointed=0.9)
    for zt in (11.4, 14.6):
        c = r + n * 0.14
        M.obox(c.x, c.y, n.x, n.y, 4.6, 0.08, zt, zt + 0.18, 'trim', skip=('B', 'K'))
    for dx in (-4.85, 4.85):                  # the surround's sides and sill
        c = r + t * dx + n * 0.14
        M.obox(c.x, c.y, n.x, n.y, 0.22, 0.12, 7.6, 17.4 - abs(dx) * 0.2, 'trim', skip=('B', 'K'))
    c = r + n * 0.16
    M.obox(c.x, c.y, n.x, n.y, 5.1, 0.16, 7.5, 7.85, 'trim', skip=('B', 'K'))
    M.disc(Vector((*(r + n * 0.02), 22.3)), n, 0.8, 0.12, 'trim')            # a stone roundel near the top
    # The doors under the window group: double doors under a pointed stone arch, lamps beside them.
    g = max(ground(*(r + t * d - n * 1.0)) for d in (-2.0, 0.0, 2.0))
    zd = g + 0.15
    c = r + n * 0.1
    M.quad((*(c - t * 1.5), zd), (*(c + t * 1.5), zd), (*(c + t * 1.5), zd + 3.3), (*(c - t * 1.5), zd + 3.3), 'door')
    top = c + n * 0.04
    M.poly([(*(c - t * 1.5), zd + 3.3), (*(c + t * 1.5), zd + 3.3), (*top, zd + 4.4)], 'trim')
    for d in (-1.75, 1.75):
        cc = r + t * d + n * 0.2
        M.obox(cc.x, cc.y, n.x, n.y, 0.25, 0.2, zd, zd + 3.4, 'trim', skip=('B', 'K'))
    cc = c + n * 0.12
    a2, b2, k2 = cc - t * 2.0, cc + t * 2.0, cc
    M.quad((*a2, zd + 3.3), (*k2, zd + 4.7), (*k2, zd + 5.05), (*a2, zd + 3.65), 'trim')
    M.quad((*k2, zd + 4.7), (*b2, zd + 3.3), (*b2, zd + 3.65), (*k2, zd + 5.05), 'trim')
    M.box(min(a2.x, b2.x) - 0.2, max(a2.x, b2.x) + 0.2, *sorted(((r + n * 0.1).y, (r + n * 1.9).y)), ZB, zd, 'trim', skip=('B',))  # the step
    for d in (-2.6, 2.6):
        cc = r + t * d + n * 0.25
        M.obox(cc.x, cc.y, n.x, n.y, 0.18, 0.18, zd + 2.4, zd + 3.0, 'lamp', skip=('K',))
        M.obox(cc.x, cc.y, n.x, n.y, 0.24, 0.24, zd + 3.0, zd + 3.15, 'iron', skip=('K',))
    for d in (-6.5, 6.5, -10.0, 10.0):        # the low windows either side of the doors
        window(r + t * d, t, n, max(zd, 2.6) + 0.6, max(zd, 2.6) + 3.4, 1.2)
        window(r + t * d, t, n, 8.4, 13.4, 1.2)


gable(SW, SE, VS)       # the south end, facing Martin Stadium
gable(NE, NW, VN)       # the north end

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
                          export_materials='EXPORT')
