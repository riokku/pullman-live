# Builds Wilson-Short Hall for Pullman Live, remade from photos (decision 0117): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its roof from the
# aerial view, and its look from WSU's photo of it. It is the red brick hall in the middle of campus,
# shaped like a U round a courtyard on its south side:
#   - four floors of red brick over a cream stone base, with tall white-framed windows in even rows,
#     a cream band over the ground floor and a cream cornice and parapet all round its flat roof;
#   - in the courtyard, a stone terrace and broad steps between low brick walls with cream copings,
#     up to a cream porch on four round columns, as in the photo;
#   - small plant rooms on the roof, and old-style lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I wilson_short_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Wilson-Short Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wilson_short_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'wilson_short_hall'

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
    'brick': ('brick', (0.32, 0.09, 0.06)),           # the red brick
    'stone': ('stone', (0.66, 0.58, 0.44)),           # the cream stone base, bands and copings
    'cornice': ('trim', (0.8, 0.77, 0.7)),            # the cream cornice and parapet
    'column': ('stone', (0.78, 0.74, 0.66)),          # the porch's round columns
    'white': ('trim', (0.86, 0.86, 0.84)),            # the white window frames
    'roof': ('flat_roof', (0.2, 0.21, 0.22)),         # the dark flat roofs
    'plant': ('flat_roof', (0.45, 0.46, 0.47)),       # the plant rooms
    'step': ('stone', (0.6, 0.58, 0.54)),             # the steps
    'rail': ('iron', (0.1, 0.1, 0.11)),               # handrails and lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('wood', (0.3, 0.12, 0.07)),              # the wooden doors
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
# ---- 1. the plan (OpenStreetMap's outline; heights from the lidar survey) ----------------------------
MAIN = list(reversed([(16.6, 11.2), (16.8, 14.3), (29.0, 13.5), (26.5, -19.8), (13.3, -18.9), (13.9, -9.0),
                      (-12.5, -7.1), (-13.2, -16.2), (-25.2, -15.4), (-24.1, 0.9), (-22.8, 17.5), (-9.3, 16.5),
                      (-9.5, 13.0)]))
ROOF = 21.4                          # the flat roof
PARAPET = 22.1                       # the top of the cream parapet
FLOORS = [3.4, 7.6, 11.8, 16.0]      # the four floors over the stone base
CORNICE = 20.2                       # the cornice's underside
TERRACE = (-11.0, 12.0, -13.0)       # the entrance terrace in the courtyard: from x, to x, its south edge
STEPS_TO = -17.5                     # the steps run down to here
PORCH = (-4.6, 4.6, 2.4)             # the porch in front of the door: from x, to x, how far it stands out


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(MAIN) > 0


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def foot(p):
    return ground(*p) - 0.6


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None, out=0.0):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 8.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n, out), side.at(s0 + (s1 - s0) * (i + 1) / n, out)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def sash(side, m, w, z0, z1, out=0.05):
    """A tall sash window: a white frame, its glass, the white bar where the sashes meet, and a
    cream stone sill."""
    fa, fb = side.at(m - w / 2 - 0.12, out - 0.02), side.at(m + w / 2 + 0.12, out - 0.02)
    M.quad((*fa, z0 - 0.12), (*fb, z0 - 0.12), (*fb, z1 + 0.12), (*fa, z1 + 0.12), 'white')
    ga, gb = side.at(m - w / 2, out), side.at(m + w / 2, out)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())
    zm = (z0 + z1) / 2 + 0.15
    ba, bb = side.at(m - w / 2, out + 0.02), side.at(m + w / 2, out + 0.02)
    M.quad((*ba, zm - 0.06), (*bb, zm - 0.06), (*bb, zm + 0.06), (*ba, zm + 0.06), 'white')
    band(side.at(m - w / 2 - 0.25), side.at(m + w / 2 + 0.25), z0 - 0.3, z0 - 0.12, 0.12, 'stone', ends=False)


# ---- 2. the walls: a stone base, red brick, a cream band, the cornice and the parapet -------------------
SIDES = [Side(MAIN[i], MAIN[(i + 1) % len(MAIN)]) for i in range(len(MAIN))]
for sd in SIDES:
    piece_wall(sd, foot, FLOORS[0], 'stone')
    piece_wall(sd, lambda p: FLOORS[0], CORNICE, 'brick')
    piece_wall(sd, lambda p: CORNICE, PARAPET, 'cornice')
    band(sd.at(0), sd.at(sd.L), FLOORS[0] - 0.05, FLOORS[0] + 0.3, 0.12, 'stone', ends=False)      # the water table
    band(sd.at(0), sd.at(sd.L), FLOORS[1] - 0.45, FLOORS[1] - 0.15, 0.08, 'stone', ends=False)     # the band over the ground floor
    band(sd.at(0), sd.at(sd.L), CORNICE, CORNICE + 0.55, 0.45, 'cornice', ends=True)               # the cornice
    a, b = sd.at(0, 0.04), sd.at(sd.L, 0.04)
    ai, bi = sd.at(0, -0.35), sd.at(sd.L, -0.35)
    M.quad((*a, PARAPET), (*b, PARAPET), (*bi, PARAPET), (*ai, PARAPET), 'cornice')
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, PARAPET), (*bi, PARAPET), 'cornice')
flat(MAIN, ROOF, 'roof')

# ---- 3. the windows, in even bays, and the small windows in the base where the ground falls away --------
DOOR_SIDE = None
for sd in SIDES:
    if abs(sd.t.y) < 0.2 and sd.n.y < 0 and abs((sd.a.y + sd.b.y) / 2 + 8.0) < 1.5:
        DOOR_SIDE = sd               # the middle of the U, facing the courtyard
for sd in SIDES:
    if sd.L < 2.5:
        continue
    nb = max(1, int(sd.L / 3.3))
    for k in range(nb):
        m = sd.L * (k + 0.5) / nb
        if sd is DOOR_SIDE and abs(m - sd.L / 2) < 3.4:
            continue                 # the doorway and its porch
        for zf in FLOORS:
            z0 = zf + (1.0 if zf == FLOORS[0] else 0.9)
            sash(sd, m, 1.25, z0, z0 + 2.65)
        g = ground(*sd.at(m))
        if FLOORS[0] - 0.4 - (g + 0.5) > 0.7:
            M.quad((*sd.at(m - 0.6, 0.05), g + 0.5), (*sd.at(m + 0.6, 0.05), g + 0.5),
                   (*sd.at(m + 0.6, 0.05), FLOORS[0] - 0.4), (*sd.at(m - 0.6, 0.05), FLOORS[0] - 0.4), lit())

# ---- 4. the entrance: a terrace, broad steps between low brick walls, and the porch on round columns -----
sd = DOOR_SIDE
x0, x1, ys = TERRACE
yw = (sd.a.y + sd.b.y) / 2
gt = FLOORS[0] - 0.15
M.box(x0, x1, ys, yw, -0.5, gt, 'step', skip=('B', 'N'))
n_steps = 10
for k in range(n_steps):             # the steps, down from the terrace to the courtyard's walk
    y_hi = ys - (ys - STEPS_TO) * k / n_steps
    y_lo = ys - (ys - STEPS_TO) * (k + 1) / n_steps
    z = gt - (gt - ground(0, STEPS_TO)) * (k + 1) / n_steps
    M.box(x0 + 2.0, x1 - 2.0, y_lo, y_hi, -0.5, z, 'step', skip=('B', 'N', 'E', 'W'))
for xa, xb in ((x0, x0 + 2.0), (x1 - 2.0, x1)):          # the low brick walls each side, with cream copings
    M.box(xa, xb, STEPS_TO, ys, -0.5, gt + 0.9, 'brick', skip=('B', 'T'))
    M.box(xa - 0.1, xb + 0.1, STEPS_TO - 0.1, ys + 0.05, gt + 0.9, gt + 1.15, 'stone', skip=('B',))
for xa in (x0, x1):                  # the terrace's own low walls back to the wings
    M.box(xa - 0.2 if xa == x0 else xa - 0.4, xa + 0.4 if xa == x0 else xa + 0.2, ys, yw - 0.1, gt, gt + 0.9, 'brick', skip=('B',))
for xs in (-3.5, 3.5):               # black handrails down the steps, on a post at each end
    ya, yb = STEPS_TO + 0.3, ys - 0.1
    za, zb = ground(xs, STEPS_TO) + 0.9, gt + 0.9
    for dx in (-0.04, 0.04):
        M.quad((xs + dx, ya, za), (xs + dx, yb, zb), (xs + dx, yb, zb + 0.08), (xs + dx, ya, za + 0.08), 'rail')
    M.quad((xs - 0.04, ya, za + 0.08), (xs + 0.04, ya, za + 0.08), (xs + 0.04, yb, zb + 0.08), (xs - 0.04, yb, zb + 0.08), 'rail')
    for y, z in ((ya, za), (yb, zb)):
        M.box(xs - 0.04, xs + 0.04, y - 0.04, y + 0.04, z - 1.0, z, 'rail', skip=('B', 'T'))

px0, px1, pout = PORCH
dz0, dz1 = gt + 0.15, gt + 3.3       # the double doors and the fanlight over them
M.quad((*sd.at(sd.L / 2 - 1.1, 0.06), dz0), (*sd.at(sd.L / 2 + 1.1, 0.06), dz0),
       (*sd.at(sd.L / 2 + 1.1, 0.06), dz1 - 0.9), (*sd.at(sd.L / 2 - 1.1, 0.06), dz1 - 0.9), 'door')
M.quad((*sd.at(sd.L / 2 - 1.1, 0.06), dz1 - 0.8), (*sd.at(sd.L / 2 + 1.1, 0.06), dz1 - 0.8),
       (*sd.at(sd.L / 2 + 1.1, 0.06), dz1), (*sd.at(sd.L / 2 - 1.1, 0.06), dz1), 'glass')
zc1 = FLOORS[1] + 0.2                # the columns' tops
yo = yw - pout
for x in (-3.9, -1.5, 1.5, 3.9):     # four round columns, with a square base and top
    M.box(x - 0.42, x + 0.42, yo - 0.42, yo + 0.42, gt, gt + 0.35, 'column', skip=('B',))
    ring = [(x + 0.3 * math.cos(2 * math.pi * j / 8), yo + 0.3 * math.sin(2 * math.pi * j / 8)) for j in range(8)]
    for j in range(8):
        M.quad((*ring[j], gt + 0.35), (*ring[(j + 1) % 8], gt + 0.35), (*ring[(j + 1) % 8], zc1 - 0.35), (*ring[j], zc1 - 0.35), 'column')
    M.box(x - 0.42, x + 0.42, yo - 0.42, yo + 0.42, zc1 - 0.35, zc1, 'column', skip=('B',))
M.box(px0 - 0.2, px1 + 0.2, yo - 0.6, yw, zc1, zc1 + 0.9, 'cornice', skip=('N',))      # the entablature
M.box(px0 - 0.35, px1 + 0.35, yo - 0.75, yw, zc1 + 0.9, zc1 + 1.15, 'cornice', skip=('N',))

# ---- 5. on the roof: three small plant rooms -----------------------------------------------------------------
for x0_, x1_, y0_, y1_, zt in ((-10.0, -6.0, -6.5, -1.5, 23.4), (3.5, 6.5, -6.5, -2.0, 24.8), (13.5, 17.5, -6.5, -2.0, 23.4),
                               (-19.0, -16.5, 11.0, 13.5, 22.8)):
    M.box(x0_, x1_, y0_, y1_, ROOF, zt, 'plant', skip=('B',))
    M.box(x0_ - 0.05, x1_ + 0.05, y0_ - 0.05, y1_ + 0.05, zt, zt + 0.12, 'cornice', skip=('B',))

# ---- 6. old-style lamps round the courtyard, as in the photo (none at the east corner: it stood in the middle of Troy Mall) ----
for p in ((-12.5, -19.5), (12.5, -19.5), (-28.0, -6.0)):
    g = ground(*p)
    M.box(p[0] - 0.1, p[0] + 0.1, p[1] - 0.1, p[1] + 0.1, g - 0.3, g + 3.8, 'rail', skip=('B',))
    M.box(p[0] - 0.22, p[0] + 0.22, p[1] - 0.22, p[1] + 0.22, g + 3.8, g + 3.9, 'rail', skip=('B',))
    M.sphere((p[0], p[1], g + 4.2), 0.28, 'lamp')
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
