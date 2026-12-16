# Builds the Brelsford WSU Visitor Center for Pullman Live, remade from photos (decision 0101): its
# true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos. It stands on flat ground by the road into campus:
#   - a low crimson block on its north side under a pale flat roof;
#   - the glass hall on its south side under a wide roof that slopes gently down to the east, with
#     a thin pale edge and a warm wood ceiling, resting on wood posts and reaching out over the
#     crimson block;
#   - the giant grey WSU letters standing on a paved pad off its west corner.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Its walls run square to the map,
# so it is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and windows that glow at night. No picture of its own.
#
# usage: python -I brelsford_visitor_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Brelsford WSU Visitor Center" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/brelsford_visitor_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'brelsford_visitor_center'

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
    'crimson': ('stone', (0.31, 0.015, 0.033)),       # the crimson walls (WSU crimson)
    'coping': ('trim', (0.62, 0.62, 0.6)),            # the pale metal capping and the roof's edge
    'flat': ('flat_roof', (0.66, 0.66, 0.64)),        # the crimson block's pale roof
    'roof': ('flat_roof', (0.5, 0.45, 0.38)),         # the big roof's tan top
    'wood': ('wood', (0.5, 0.28, 0.12)),              # the wood ceiling under the big roof, and the posts
    'frame': ('iron', (0.06, 0.06, 0.065)),           # the dark window frames
    'dark': ('siding', (0.08, 0.08, 0.085)),          # doors and the units on the roof
    'kit': ('iron', (0.4, 0.4, 0.4)),                 # the units on the roof
    'letter': ('stone', (0.55, 0.56, 0.56)),          # the giant WSU letters, in grey
    'pad': ('stone', (0.5, 0.49, 0.46)),              # the paved pad and walks
    'sign': ('trim', (0.31, 0.015, 0.033)),            # the crimson sign panel on the glass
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
# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ----------------------
OUT = [(-11.49, 8.56), (-11.69, 1.16), (-11.69, -1.14), (-7.19, -1.24), (-7.39, -11.84), (19.71, -12.44),
       (19.91, 0.06), (9.91, 0.26), (10.11, 8.06), (-10.19, 8.56)]
BT = 4.05                       # the crimson block's parapet, from the lidar survey
BR = 3.85                       # its roof
RW, RE = -8.8, 20.3             # the big roof's west and east edges, from the aerial view
RS, RN = -13.0, 3.4             # its south and north edges (it reaches over the crimson block)
ZW, ZE = 6.15, 5.05             # its top at the west and east edges, from the lidar survey
RT = 0.45                       # its thickness


def roof_top(x):
    return ZW + (x - RW) * (ZE - ZW) / (RE - RW)


def soffit(x):
    return roof_top(x) - RT


def glass_wall(side, s0, s1, z0, z1, step=1.5, transom=2.7):
    """A glass wall from s0 to s1, between dark mullions, with a transom."""
    n = max(1, round((s1 - s0) / step))
    w = (s1 - s0) / n
    for k in range(n):
        a, b = side.at(s0 + k * w), side.at(s0 + (k + 1) * w)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    for k in range(n + 1):
        s = s0 + k * w
        a, b = side.at(s - 0.05, 0.04), side.at(s + 0.05, 0.04)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'frame')
    for z in (z0 + 0.05, z0 + transom, z1 - 0.05):
        a, b = side.at(s0, 0.04), side.at(s1, 0.04)
        M.quad((*a, z - 0.05), (*b, z - 0.05), (*b, z + 0.05), (*a, z + 0.05), 'frame')


# ---- 2. the crimson block on the north side --------------------------------------------------
BLOCK = [OUT[0], OUT[1], OUT[2], OUT[3], (-7.29, 0.0), (OUT[7][0], 0.0), OUT[7], OUT[8], OUT[9]]
for i in range(len(BLOCK)):
    a, b = Vector(BLOCK[i]), Vector(BLOCK[(i + 1) % len(BLOCK)])
    if b.y == 0.0 and a.y == 0.0:
        continue                                  # the side the glass hall stands against
    wall(a, b, ZB, BT, 'crimson')
    sd = Side(a, b)
    ai, bi = sd.at(0, -0.25), sd.at(sd.L, -0.25)
    M.quad((*sd.at(0, 0.05), BT), (*sd.at(sd.L, 0.05), BT), (*bi, BT), (*ai, BT), 'coping')
    M.quad((*sd.at(0, 0.05), BT - 0.25), (*sd.at(sd.L, 0.05), BT - 0.25), (*sd.at(sd.L, 0.05), BT), (*sd.at(0, 0.05), BT), 'coping')
verts = [Vector(p) for p in BLOCK]
ov, oe, of_, *_ = geometry.delaunay_2d_cdt(verts, [], [list(range(len(BLOCK)))], 1, 1e-4, True)
for f in of_:
    pts = [(ov[i].x, ov[i].y, BR) for i in f]
    area = sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))
    M.poly(pts if area > 0 else list(reversed(pts)), 'flat')
for x, y in ((-6.0, 5.5), (-1.0, 6.0), (4.0, 5.2), (7.5, 6.3)):   # the units on its roof, as in the aerial view
    M.box(x - 0.6, x + 0.6, y - 0.5, y + 0.5, BR, BR + 0.9, 'kit', skip=('B',))
# its doors on the north side and a slot window on the west
N = Side(OUT[8], OUT[9])
for s in (6.0, 15.5):
    g = ground(*N.at(s))
    a, b = N.at(s - 0.95, 0.03), N.at(s + 0.95, 0.03)
    M.quad((*a, g), (*b, g), (*b, g + 2.4), (*a, g + 2.4), 'dark')
Wd = Side(OUT[0], OUT[1])
a, b = Wd.at(2.0, 0.03), Wd.at(2.8, 0.03)
M.quad((*a, 0.8), (*b, 0.8), (*b, 3.2), (*a, 3.2), lit())
# under the big roof's overhang, a band of glass between the crimson walls and the wood ceiling
for x, sgn in ((-11.69, -1), (OUT[7][0], 1)):
    y0, y1 = 0.0, RN - 0.4
    a, b = (Vector((x, y1)), Vector((x, y0))) if sgn < 0 else (Vector((x, y0)), Vector((x, y1)))
    zt = soffit(x) if RW < x < RE else BT
    M.quad((*a, BT), (*b, BT), (*b, zt), (*a, zt), 'glass_dark')
for xa, xb in ((-11.69, OUT[7][0]),):            # and along the block's roof, facing north
    a, b = Vector((xb, RN - 0.4)), Vector((xa, RN - 0.4))
    M.quad((*a, BT), (*b, BT), (*b, soffit(xa)), (*a, soffit(xb)), 'glass_dark')

# ---- 3. the glass hall on the south side ----------------------------------------------------
HALL = [(-7.29, 0.0), OUT[4], OUT[5], OUT[6], (OUT[7][0], 0.0)]
for i in range(len(HALL) - 1):
    a, b = Vector(HALL[i]), Vector(HALL[i + 1])
    sd = Side(a, b)
    g = min(ground(*a), ground(*b))
    za, zb = soffit(a.x), soffit(b.x)
    top = min(za, zb)
    glass_wall(sd, 0, sd.L, g, top)
    if abs(za - zb) > 0.05:                       # a sliver of wall under the sloping ceiling
        M.quad((*a, top), (*b, top), (*b, zb), (*a, za), 'frame')
    wall(a, b, ZB, g, 'frame')
# the crimson sign panel on the glass, by the doors on the west side
Wh = Side(HALL[0], HALL[1])
a, b = Wh.at(6.4, 0.09), Wh.at(7.6, 0.09)
M.quad((*a, 1.0), (*b, 1.0), (*b, 2.2), (*a, 2.2), 'sign')
for s in (8.2, 9.2):                               # the doors
    a, b = Wh.at(s, 0.1), Wh.at(s + 0.95, 0.1)
    M.quad((*a, 0.0), (*b, 0.0), (*b, 2.3), (*a, 2.3), 'glass')
    M.quad((*Wh.at(s, 0.12), 2.3), (*Wh.at(s + 0.95, 0.12), 2.3), (*Wh.at(s + 0.95, 0.12), 2.4), (*Wh.at(s, 0.12), 2.4), 'frame')

# the big roof: a tan top, a thin pale edge and the wood ceiling, on wood posts
c = [(RW, RS), (RE, RS), (RE, RN), (RW, RN)]
M.poly([(x, y, roof_top(x)) for x, y in c], 'roof')
M.poly([(x, y, soffit(x)) for x, y in reversed(c)], 'wood')
for k in range(4):
    (xa, ya), (xb, yb) = c[k], c[(k + 1) % 4]
    M.quad((xa, ya, soffit(xa)), (xb, yb, soffit(xb)), (xb, yb, roof_top(xb)), (xa, ya, roof_top(xa)), 'coping')
for x, y in ((-8.25, -12.4), (-8.25, -6.2), (-8.25, -0.6), (6.0, -12.6), (19.8, -12.6)):
    M.box(x - 0.18, x + 0.18, y - 0.18, y + 0.18, ground(x, y) - 0.3, soffit(x), 'wood', skip=('T', 'B'))

# ---- 4. the giant WSU letters off the west corner ----------------------------------------
def offset_line(pts, w):
    """The outline of a stroke of width w along the polyline pts (mitred corners)."""
    left, right = [], []
    n = len(pts)
    for i in range(n):
        p = Vector(pts[i])
        d0 = (p - Vector(pts[i - 1])).normalized() if i > 0 else None
        d1 = (Vector(pts[i + 1]) - p).normalized() if i < n - 1 else None
        if d0 is None:
            d0 = d1
        if d1 is None:
            d1 = d0
        t = (d0 + d1).normalized()
        nrm = Vector((-t.y, t.x))
        m = w / 2 / max(0.35, nrm.dot(Vector((-d1.y, d1.x))))
        left.append(p + nrm * m)
        right.append(p - nrm * m)
    return left + list(reversed(right))


def arc(cx, cy, r, a0, a1, steps):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / steps)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / steps))) for k in range(steps + 1)]


def letter_outline(ch, h):
    """The letter's outline in its own plane: u across, v up, base at v = 0."""
    if ch == 'W':
        a = h * 0.22
        return offset_line([(-2 * a, h), (-a, 0.35), (0, h * 0.72), (a, 0.35), (2 * a, h)], h * 0.17)
    if ch == 'U':
        a = h * 0.27
        r = a
        line = [(-a, h)] + arc(0, r + 0.2, r, 180, 360, 8) + [(a, h)]
        return offset_line(line, h * 0.17)
    if ch == 'S':
        r = h * 0.24
        top = arc(0, h - r - 0.12, r, 30, 270, 8)
        bot = arc(0, r + 0.12, r, 90, -150, 8)
        return offset_line(top + bot[1:], h * 0.16)


def stand_letter(ch, base, h, th, turn=0.0, lean=0.0):
    """A thick letter standing at base (x, y), facing west, turned and leant a little."""
    outline = letter_outline(ch, h)
    area = sum(outline[i].x * outline[(i + 1) % len(outline)].y - outline[(i + 1) % len(outline)].x * outline[i].y for i in range(len(outline)))
    if area < 0:
        outline = list(reversed(outline))
    ca, sa = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    across = Vector((-sa, -ca))            # reading direction, seen from the west: north to south
    face = Vector((-ca, sa))               # out of the letter's face, towards the west
    bx, by = base

    def to3(p, d):
        u, v = p.x + v_lean(p.y), p.y
        q = Vector((bx, by)) + across * u + face * d
        return (q.x, q.y, ground(bx, by) + v - 0.1)

    def v_lean(v):
        return v * lean

    ov, oe, of_, *_ = geometry.delaunay_2d_cdt(outline, [], [list(range(len(outline)))], 1, 1e-5, True)
    for f in of_:
        pts2 = [ov[i] for i in f]
        ar = sum(pts2[k].x * pts2[(k + 1) % len(pts2)].y - pts2[(k + 1) % len(pts2)].x * pts2[k].y for k in range(len(pts2)))
        if ar < 0:
            pts2 = list(reversed(pts2))
        # seen from the west the letter's u axis runs to the viewer's right, so the front face winds
        # the same way as the outline, and the back face the other way
        M.poly([to3(p, th / 2) for p in pts2], 'letter')
        M.poly([to3(p, -th / 2) for p in reversed(pts2)], 'letter')
    for i in range(len(outline)):
        p, q = outline[i], outline[(i + 1) % len(outline)]
        M.quad(to3(q, th / 2), to3(p, th / 2), to3(p, -th / 2), to3(q, -th / 2), 'letter')


PAD = [(-22.5, 9.5), (-22.5, -4.0), (-13.0, -4.0), (-13.0, 9.5)]
M.poly([(x, y, ground(x, y) + 0.04) for x, y in PAD], 'pad')
stand_letter('W', (-17.0, 6.4), 5.0, 0.7, turn=8)
stand_letter('S', (-17.6, 1.4), 4.0, 0.7, turn=4, lean=0.1)
stand_letter('U', (-17.3, -2.0), 4.4, 0.7, turn=-4)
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
