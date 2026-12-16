# Builds Troy Hall for Pullman Live, remade from photos (decision 0092): its true shape and
# heights, painted in the storybook style.
#
# Heights from the 2024 lidar survey, drawn from WSU's photos of the renovated hall and of its old
# walls during the work, and an aerial photo. Troy Hall is an early twentieth-century brick hall,
# rebuilt inside its old walls and enlarged with a glass wing in 2017:
#   - a U of old walls: a long middle block between two end pavilions, three floors of red-brown
#     brick over a basement of cream stone, a cream band under the second floor, a cream cornice and
#     a brick parapet with cream coping that rises in low curves over the pavilions;
#   - tall white-framed windows between brick piers;
#   - the new three-storey wing of glass in a grey metal frame, filling the U on the north side;
#   - a flat roof with a big grey louvered housing for the machinery.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 2.7 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I troy_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Troy Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/troy_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'troy_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 2.7 degrees -------------
TURN = math.radians(2.7)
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
    'trim': ('trim', (0.8, 0.74, 0.6)),               # the cream stone base, bands, cornice and coping
    'stone': ('stone', (0.74, 0.68, 0.55)),           # the cream stone basement
    'white': ('trim', (0.95, 0.94, 0.9)),             # window frames
    'panel': ('siding', (0.2, 0.21, 0.23)),           # the new wing's grey metal panels
    'louvre': ('siding', (0.55, 0.57, 0.58)),         # the machinery housing's pale grey louvres
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roofs
    'iron': ('iron', (0.06, 0.06, 0.07)),             # rails
    'concrete': ('stone', (0.66, 0.64, 0.6)),         # the steps
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'curtain': ('glass', (0.09, 0.2, 0.24)),          # the new wing's glass walls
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
RNG = random.Random(27)   # which windows stay dark at night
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


# ---- the plan (in the hall's frame) and its heights ----------------------------------------
ROOF = 18.0                       # the flat roof, over the lowest ground
PARAPET = 19.4                    # the parapet's coping
BASE_TOP = 4.2                    # the top of the cream stone basement
BELT = (8.3, 8.9)                 # the cream band under the second floor
CORNICE = (16.5, 17.6)
FLOORS = ((4.9, 7.9), (9.5, 12.5), (13.2, 15.9))
WIN_W = 1.25
# the old walls, anticlockwise from the west pavilion's south-west corner (the OpenStreetMap outline)
OUTLINE = [(-21.55, -11.53), (-13.24, -11.54), (-13.24, -9.43), (13.69, -9.37), (13.72, -12.27),
           (22.43, -12.26), (22.42, 11.37), (12.21, 11.29), (12.28, 9.89), (-13.55, 9.77),
           (-13.55, 12.07), (-21.66, 11.99)]
WING = (-13.55, 12.25, 9.8, 16.0, 17.8)   # the new glass wing: u0, u1, v0, v1, roof
HOUSING = (-19.0, 20.0, -1.0, 9.0, 23.0)  # the machinery housing on the roof


def facing(pts, out, mat):
    """A face from pts, turned so that it faces `out` (a direction)."""
    p = [Vector(q) for q in pts]
    n = Vector((0.0, 0.0, 0.0))
    for a, b in zip(p, p[1:] + p[:1]):
        n += Vector((a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x))
    M.poly(p if n.dot(Vector(out)) >= 0 else list(reversed(p)), mat)


def window(side, s, z0, z1, w=WIN_W):
    """A white-framed window centred at s, with a cream sill."""
    a, b = s - w / 2, s + w / 2
    wall(side.at(a - 0.12, 0.04), side.at(b + 0.12, 0.04), z0 - 0.12, z1 + 0.12, 'white')
    wall(side.at(a, 0.08), side.at(b, 0.08), z0, z1, lit())
    band(side.at(a - 0.2), side.at(b + 0.2), z0 - 0.3, z0 - 0.12, 0.08, 'trim', ends=False)


def bay(side, s):
    """One bay of windows: a basement window in the stone where the ground leaves room, then the
    three floors, with a brick pier standing proud on each side."""
    g = ground_l(*side.at(s))
    if g < BASE_TOP - 1.6:
        wall(side.at(s - 0.55, 0.09), side.at(s + 0.55, 0.09), max(g + 0.35, 1.0), BASE_TOP - 0.8, lit())
    for z0, z1 in FLOORS:
        if g < z0 - 0.4:
            window(side, s, z0, z1)


def hump(side, s, w, rise=0.9):
    """A low curve in the parapet: the brick rising `rise` over w metres, with its cream coping."""
    k = 6
    pts = []
    for i in range(k + 1):
        t = i / k
        pts.append((s - w / 2 + w * t, PARAPET + rise * math.sin(math.pi * t) ** 0.6))
    for (s0, z0), (s1, z1) in zip(pts, pts[1:]):
        a, b = side.at(s0), side.at(s1)
        M.poly([(*a, PARAPET), (*b, PARAPET), (*b, z1), (*a, z0)], 'brick')
        A, B = side.at(s0, 0.12), side.at(s1, 0.12)
        Ai, Bi = side.at(s0, -0.45), side.at(s1, -0.45)
        M.quad((*A, z0), (*B, z1), (*B, z1 + 0.2), (*A, z0 + 0.2), 'trim')
        M.quad((*A, z0 + 0.2), (*B, z1 + 0.2), (*Bi, z1 + 0.2), (*Ai, z0 + 0.2), 'trim')
        M.poly([(*Bi, PARAPET), (*Ai, PARAPET), (*Ai, z0), (*Bi, z1)], 'brick')   # its back


def old_wall(side, bays=0, margin=1.6, humps=()):
    """An old wall: cream stone basement, brick to the parapet, the cream band, cornice and coping,
    its bays of windows and any curves in its parapet."""
    wall(side.a, side.b, ZB, BASE_TOP, 'stone')
    wall(side.a, side.b, BASE_TOP, PARAPET, 'brick')
    band(side.a, side.b, BASE_TOP - 0.3, BASE_TOP, 0.1, 'trim', ends=False)
    band(side.a, side.b, *BELT, 0.12, 'trim', ends=False)
    band(side.a, side.b, *CORNICE, 0.3, 'trim', ends=False)
    band(side.a, side.b, PARAPET - 0.2, PARAPET, 0.12, 'trim', ends=False)
    wall(side.at(side.L, -0.45), side.at(0, -0.45), ROOF, PARAPET, 'brick')     # the parapet's back
    M.quad((*side.at(0, 0.12), PARAPET), (*side.at(side.L, 0.12), PARAPET),
           (*side.at(side.L, -0.45), PARAPET), (*side.at(0, -0.45), PARAPET), 'trim')
    if bays:
        step = (side.L - 2 * margin) / max(bays - 1, 1)
        for k in range(bays):
            s = margin + step * k if bays > 1 else side.L / 2
            bay(side, s)
            if 0 < k:
                pier_s = s - step / 2
                pier(side, pier_s, 0.6, 0.12, BASE_TOP, CORNICE[0], 'brick')
    for s, w in humps:
        hump(side, s, w)


# ---- 1. the old walls (all but the middle block's north face, behind the new wing) ------------
sides = [Side(a, b) for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1])]
plan = {   # side index: (bays, margin, humps)
    0: (3, 1.5, ((4.15, 4.0),)),         # the west pavilion's south end
    1: (0, 0, ()),
    2: (9, 1.8, ((13.46, 5.0),)),        # the middle block's south front
    3: (0, 0, ()),
    4: (3, 1.5, ((4.35, 4.0),)),         # the east pavilion's south end
    5: (8, 1.8, ((11.8, 5.0),)),         # the east pavilion's east side
    6: (3, 1.5, ()),                     # its north end
    10: (3, 1.5, ()),                    # the west pavilion's north end
    11: (8, 1.8, ((11.76, 5.0),)),       # its west side
}
for i, (bays, margin, humps) in plan.items():
    old_wall(sides[i], bays, margin, humps)

# the flat roof inside the parapets, in three pieces
for u0, u1, v0, v1 in ((-21.66, -13.24, -11.54, 12.07), (-13.24, 13.7, -9.43, 9.8), (13.7, 22.43, -12.27, 11.37)):
    M.poly([(u0, v0, ROOF), (u1, v0, ROOF), (u1, v1, ROOF), (u0, v1, ROOF)], 'roof')

# the machinery housing: pale grey louvres, and a smaller box of units on the south half
H0, H1, HV0, HV1, HZ = HOUSING
M.box(H0, H1, HV0, HV1, ROOF, HZ, 'louvre', skip=('B',))
for z in (19.2, 20.4, 21.6):   # the louvres' shadow lines
    for p, q, n in (((H0, HV0), (H1, HV0), (0, -1)), ((H1, HV0), (H1, HV1), (1, 0)), ((H1, HV1), (H0, HV1), (0, 1)), ((H0, HV1), (H0, HV0), (-1, 0))):
        a = Vector(p) + Vector(n) * 0.05
        b = Vector(q) + Vector(n) * 0.05
        wall(a, b, z, z + 0.12, 'panel')
M.box(-7.0, 6.0, -5.2, -2.0, ROOF, 22.0, 'louvre', skip=('B',))


# ---- 2. the new glass wing on the north side ---------------------------------------------------
W0, W1, WV0, WV1, WZ = WING
for a, b in (((W1, 11.33), (W1, WV1)), ((W1, WV1), (W0, WV1)), ((W0, WV1), (W0, 12.07))):
    side = Side(a, b)
    wall(side.a, side.b, ZB, 1.2, 'panel')                       # the grey foot
    wall(side.a, side.b, 1.2, WZ - 1.0, 'curtain')               # glass, floor to roof
    wall(side.a, side.b, WZ - 1.0, WZ + 0.3, 'panel')            # the grey frame's top
    for z in (5.4, 9.8, 13.8):                                   # the floors behind the glass
        band(side.a, side.b, z, z + 0.5, 0.06, 'panel', ends=False)
    m = max(1, round(side.L / 1.6))
    for k in range(1, m):                                        # the mullions
        s = side.L * k / m
        pier(side, s, 0.1, 0.06, 1.2, WZ - 1.0, 'panel')
    pier(side, 0.4, 0.8, 0.25, ZB, WZ + 0.3, 'panel')            # the frame's grey corners
    pier(side, side.L - 0.4, 0.8, 0.25, ZB, WZ + 0.3, 'panel')
M.poly([(W0, WV0, WZ + 0.3), (W1, WV0, WZ + 0.3), (W1, WV1, WZ + 0.3), (W0, WV1, WZ + 0.3)], 'roof')
# the grey-clad stair tower against the west pavilion, a little taller than the wing
M.box(W0, W0 + 3.4, 12.07, WV1 + 0.3, ZB, WZ + 0.9, 'panel', skip=('B',))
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
