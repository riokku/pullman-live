# Builds Goertzen Hall for Pullman Live, remade from photos (decision 0108): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos of it. It is the Murrow College's brick hall just south of Thompson Hall, on
# ground that climbs about 5 m from west to east:
#   - orange-red brick walls on a pale concrete foot, with a cast-stone band over the ground
#     floor and a pale coping, and rows of dark-framed windows on its three floors;
#   - a tall glass front on its west side, three floors of glass between brick piers, with
#     its doors at the bottom, beside the brick corner with its tall slot of glass;
#   - a glass entrance at the back of the court on its high east side;
#   - the stair bay on its north side, and three low skylight ridges along its flat roof.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I goertzen_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Goertzen Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/goertzen_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'goertzen_hall'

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
    'brick': ('brick', (0.37, 0.115, 0.06)),          # the orange-red brick
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot
    'band': ('stone', (0.62, 0.58, 0.5)),             # the cast-stone band and sills
    'coping': ('trim', (0.6, 0.6, 0.58)),             # the parapet's capping
    'frame': ('trim', (0.09, 0.09, 0.1)),             # window frames
    'mullion': ('trim', (0.32, 0.33, 0.34)),          # the glass fronts' grey frames
    'slab': ('trim', (0.55, 0.56, 0.56)),             # the floor edges behind the glass
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the pale flat roof
    'metal': ('siding', (0.36, 0.38, 0.4)),           # the skylight ridges and the roof box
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
# ---- 1. the plan (OpenStreetMap's outline, anticlockwise) -------------------------------------------
PLAN = [(-17.87, 5.47), (-16.37, 5.37), (-17.47, -12.93), (-10.67, -13.33), (-10.87, -16.13),
        (15.43, -17.63), (15.83, -11.53), (10.23, -11.23), (11.13, 3.17), (14.03, 2.97),
        (14.43, 9.67), (6.33, 10.07), (6.43, 11.97), (-1.47, 12.47), (-1.57, 10.37), (-17.57, 11.27)]
ROOF, PARAPET = 13.8, 14.2        # from the lidar survey
BUMP_TOP = 12.9                   # the stair bay on the north side
FLOORS = [0.3, 4.6, 9.0]          # the three floors (the east side's ground is up at the second)
WEST, NW_MASS, COURT, BUMP_N = 1, 15, 7, 12     # sides with something of their own
FRONT = (1.0, 10.6)               # the west glass front, along side 1
BAY = 3.4


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(PLAN) > 0


def flat(pts, z, mat):
    """A flat roof over the polygon pts (anticlockwise), cut into triangles."""
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def window(side, s0, s1, z0, z1, mat=None):
    """A window: its dark frame, its glass and a stone sill."""
    fa, fb = side.at(s0 - 0.1, 0.03), side.at(s1 + 0.1, 0.03)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())
    band(side.at(s0 - 0.15), side.at(s1 + 0.15), z0 - 0.28, z0 - 0.1, 0.1, 'band')


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None):
    """A wall from s0 to s1 along side, up to z1, in pieces so that its foot follows the ground."""
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 4.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n), side.at(s0 + (s1 - s0) * (i + 1) / n)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def parapet(side, z_top, mat='coping'):
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), mat)
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), mat)
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, z_top), (*bi, z_top), 'brick')


def glass_front(side, s0, s1, z0, z1, out, doors=None):
    """A wall of glass from s0 to s1, `out` metres proud: grey mullions about every 1.6 m, the floor
    edges behind it, its top and ends, and dark doors at the bottom."""
    a, b = side.at(s0, out), side.at(s1, out)
    wall(a, b, z0, z1, 'glass')
    n = max(2, round((s1 - s0) / 1.6))
    for k in range(n + 1):
        s = s0 + (s1 - s0) * k / n
        pier(side, s, 0.14, out + 0.08, z0, z1, 'mullion')
    for zf in FLOORS[1:]:
        if z0 < zf < z1 - 0.5:
            band(side.at(s0), side.at(s1), zf - 0.15, zf + 0.35, out + 0.06, 'slab', ends=False)
    M.quad((*side.at(s0), z1), (*side.at(s1), z1), (*b, z1), (*a, z1), 'mullion')
    wall(side.at(s0), a, z0, z1, 'mullion')
    wall(b, side.at(s1), z0, z1, 'mullion')
    if doors:
        m, w = doors
        d0, d1 = side.at(m - w / 2, out + 0.03), side.at(m + w / 2, out + 0.03)
        M.quad((*d0, z0), (*d1, z0), (*d1, z0 + 2.5), (*d0, z0 + 2.5), 'door')


SIDES = [Side(PLAN[i], PLAN[(i + 1) % len(PLAN)]) for i in range(len(PLAN))]

# ---- 2. the walls --------------------------------------------------------------------------------------
for i, sd in enumerate(SIDES):
    top = BUMP_TOP if i in (11, 12, 13) else ROOF
    foot = lambda p: ground(*p) - 0.6
    piece_wall(sd, foot, top, 'brick')
    # the pale concrete foot, standing a little proud, following the ground
    n = max(1, int(math.ceil(sd.L / 4.0)))
    for k in range(n):
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        p, q = sd.at(s0, 0.06), sd.at(s1, 0.06)
        gp, gq = ground(*sd.at(s0)), ground(*sd.at(s1))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, max(gq + 0.6, FLOORS[0] + 0.6)), (*p, max(gp + 0.6, FLOORS[0] + 0.6)), 'concrete')
    # the cast-stone band over the ground floor, where that floor stands clear of the ground
    if ground_along(sd, 0, sd.L) < FLOORS[1] - 1.0:
        band(sd.a, sd.b, FLOORS[1] - 0.2, FLOORS[1] + 0.15, 0.08, 'band')
    if i in (11, 12, 13):
        parapet(sd, BUMP_TOP + 0.3)
    else:
        parapet(sd, PARAPET)

    # windows in bays, on every floor that stands clear of the ground
    if sd.L < 2.4 or i == COURT:
        continue
    nb = max(1, round(sd.L / BAY))
    for k in range(nb):
        m = sd.L * (k + 0.5) / nb
        if i == WEST and m < FRONT[1] + 0.8:
            continue
        if i == NW_MASS or i == BUMP_N:
            continue
        w = min(1.9, sd.L / nb - 1.2)
        g = ground(*sd.at(m))
        for zf in FLOORS:
            z0, z1 = zf + 0.95, zf + 3.25
            if zf == FLOORS[-1]:
                z1 = min(z1, ROOF - 1.1)
            if z0 < g + 0.7:
                continue
            window(sd, m - w / 2, m + w / 2, z0, z1)

# ---- 3. the glass fronts --------------------------------------------------------------------------------
west = SIDES[WEST]
glass_front(west, FRONT[0], FRONT[1], FLOORS[0], ROOF - 0.9, 0.35, doors=((FRONT[0] + FRONT[1]) / 2, 3.2))
for s in FRONT:   # brick piers either side of it
    pier(west, s + (-0.6 if s == FRONT[0] else 0.6), 1.2, 0.9, ground(*west.at(s)) - 0.6, ROOF + 0.4, 'brick')

# the brick corner north of it: a tall slot of glass
nw = SIDES[NW_MASS]
glass_front(nw, nw.L / 2 - 0.8, nw.L / 2 + 0.8, FLOORS[0] + 1.0, ROOF - 1.0, 0.08)

# the entrance at the back of the east court, at the high ground
court = SIDES[COURT]
gc = ground_along(court, 0, court.L)
glass_front(court, 2.0, court.L - 2.0, max(FLOORS[1], gc - 0.2), ROOF - 0.9, 0.25, doors=(court.L / 2, 3.0))
band(court.at(court.L / 2 - 2.5, 0.25), court.at(court.L / 2 + 2.5, 0.25), FLOORS[1] + 2.9, FLOORS[1] + 3.15, 1.8, 'slab')

# the stair bay on the north side: a tall glass slot
bump = SIDES[BUMP_N]
glass_front(bump, bump.L / 2 - 1.0, bump.L / 2 + 1.0, ground(*bump.at(bump.L / 2)) + 0.6, BUMP_TOP - 0.8, 0.08)

# ---- 4. the roof, its skylight ridges and the roof box -----------------------------------------------------
flat(PLAN[:11] + [(6.33, 10.07), (-1.57, 10.37), (-17.57, 11.27)], ROOF, 'roof')
flat([(6.33, 10.07), (6.43, 11.97), (-1.47, 12.47), (-1.57, 10.37)], BUMP_TOP, 'roof')
for xc in (-10.0, -2.0, 6.0):   # three low ridges running north and south, as the survey shows
    x0, x1, y0, y1, ze, zr = xc - 3.9, xc + 3.9, -12.0, 6.0, ROOF + 0.2, 16.0
    M.box(x0, x1, y0, y1, ROOF, ze, 'metal', skip=('T', 'B'))
    M.quad((x1, y0, ze), (x1, y1, ze), (xc, y1, zr), (xc, y0, zr), 'metal')
    M.quad((x0, y1, ze), (x0, y0, ze), (xc, y0, zr), (xc, y1, zr), 'metal')
    for x, d in ((x1, -1), (x0, 1)):   # a band of skylight glass along each slope
        xa, xb = x + d * 1.2, x + d * 2.6
        za, zb = ze + (zr - ze) * 1.2 / 3.9, ze + (zr - ze) * 2.6 / 3.9
        if d < 0:
            M.quad((xa, y0 + 0.6, za + 0.03), (xa, y1 - 0.6, za + 0.03), (xb, y1 - 0.6, zb + 0.03), (xb, y0 + 0.6, zb + 0.03), 'glass')
        else:
            M.quad((xa, y1 - 0.6, za + 0.03), (xa, y0 + 0.6, za + 0.03), (xb, y0 + 0.6, zb + 0.03), (xb, y1 - 0.6, zb + 0.03), 'glass')
    M.poly([(x0, y0, ze), (x1, y0, ze), (xc, y0, zr)], 'metal')
    M.poly([(x1, y1, ze), (x0, y1, ze), (xc, y1, zr)], 'metal')
M.box(7.0, 9.4, -15.6, -13.0, ROOF, 15.7, 'metal', skip=('B',))

# ---- 5. lamps by the west and east doors -------------------------------------------------------------------
for side, s, o in ((west, FRONT[0] - 2.5, 4.0), (west, FRONT[1] + 2.5, 4.0), (court, 1.0, 3.0), (court, court.L - 1.0, 3.0)):
    p = side.at(s, o)
    g = ground(*p)
    M.box(p.x - 0.07, p.x + 0.07, p.y - 0.07, p.y + 0.07, g - 0.3, g + 3.6, 'post', skip=('B',))
    M.sphere((p.x, p.y, g + 3.85), 0.22, 'lamp')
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
HI = 15.0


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
