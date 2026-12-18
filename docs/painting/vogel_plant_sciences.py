# Builds Vogel Plant Sciences for Pullman Live, remade from photos (decision 0114): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of it (WSU calls it the Vogel Plant Biosciences Building). It is the long laboratory
# by Johnson Hall, running north and south:
#   - five floors under a flat roof at about 20.6 m: an orange-red brick ground floor, brick piers
#     up three floors with silver panels and tall strips of glass between them on its long sides,
#     white ledges at each floor, and a silver top floor with tall windows all the way round;
#   - a louvred screen round the plant on its roof, a silver plant room behind it, and a row of
#     four big white exhaust stacks with cone-shaped tops;
#   - a glass stair tower on its south end and a low entrance on its north-east corner.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I vogel_plant_sciences.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Vogel Plant Sciences" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/vogel_plant_sciences.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'vogel_plant_sciences'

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
    'brick': ('brick', (0.36, 0.11, 0.06)),           # the orange-red brick
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot
    'panel': ('trim', (0.64, 0.66, 0.68)),            # the silver panels between the windows
    'silver': ('siding', (0.66, 0.68, 0.7)),          # the top floor's silver cladding
    'coping': ('trim', (0.78, 0.79, 0.78)),           # the pale capping
    'frame': ('trim', (0.24, 0.25, 0.27)),            # window frames and mullions
    'louvre': ('siding', (0.6, 0.62, 0.64)),          # the louvred screens on the roof
    'roof': ('flat_roof', (0.5, 0.5, 0.49)),          # the flat roofs
    'plant': ('flat_roof', (0.3, 0.31, 0.32)),        # the plant inside the screens
    'stack': ('trim', (0.88, 0.88, 0.86)),            # the white exhaust stacks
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
# ---- 1. the plan (OpenStreetMap's outline, split where the survey's heights change) -----------------
MAIN = [(-3.75, -28.2), (10.6, -28.2), (10.6, -25.8), (13.4, -25.8), (13.85, 34.0), (20.85, 34.0),
        (20.95, 45.82), (12.55, 44.72), (12.45, 42.02), (-4.45, 42.02), (-4.45, 40.52), (-11.65, 40.52),
        (-10.75, 31.32), (-13.65, 31.02), (-13.45, -18.38),
        (-13.45, -20.18), (-12.15, -20.18), (-4.85, -20.48)]
LOBBY = (13.85, 20.9, 29.8, 34.0, 5.8)   # the low entrance on the north-east corner
TOWER = (-1.6, 3.0, -34.2, -28.2, 24.5)  # the glass stair tower on the south end
TOP = 20.6                               # the roof, from the lidar survey
FLOORS = [0.3, 4.4, 8.4, 12.4, 16.4]     # the top floor (16.4 up) is the silver one
TF = FLOORS[-1]
SCREEN = (-7.5, 7.6, -26.0, 38.5, 24.6)  # the louvred screen round the roof plant
PENT = (-4.5, 7.5, 1.5, 37.5, 26.2)      # the silver plant room behind it
PENT_S = (-4.5, 7.5, -13.5, -4.6, 25.4)  # and its lower south part


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(MAIN) > 0


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None, out=0.0):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 8.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n, out), side.at(s0 + (s1 - s0) * (i + 1) / n, out)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def foot(p):
    return ground(*p) - 0.6


def win(side, s0, s1, z0, z1, out=0.05):
    """A window: a dark frame and its glass."""
    fa, fb = side.at(s0 - 0.1, out - 0.02), side.at(s1 + 0.1, out - 0.02)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, out), side.at(s1, out)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())


def capping(side, z_top, z_roof):
    a, b = side.at(-0.06, 0.06), side.at(side.L + 0.06, 0.06)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), 'silver')


def concrete_foot(sd):
    n = max(1, int(math.ceil(sd.L / 8.0)))
    for k in range(n):
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        p, q = sd.at(s0, 0.06), sd.at(s1, 0.06)
        gp, gq = ground(*sd.at(s0)), ground(*sd.at(s1))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, gq + 0.5), (*p, gp + 0.5), 'concrete')


def photo_front(sd, door_bay=None):
    """The long sides, as the photo shows: brick piers up to the top floor, and between each pair,
    silver panels with three tall strips of glass up three floors, white ledges at each floor,
    tall windows along the brick ground floor and three on the silver top floor."""
    bays = max(1, round(sd.L / 6.9))
    bw = sd.L / bays
    for k in range(bays + 1):
        s = k * bw
        w = 1.3 if 0 < k < bays else 1.7
        s = min(max(s, w / 2), sd.L - w / 2)
        pier(sd, s, w, 0.35, foot(sd.at(s)), TF + 0.1, 'brick')
    for k in range(bays):
        s0, s1 = k * bw + 0.95, (k + 1) * bw - 0.95
        g = ground(*sd.at((s0 + s1) / 2))
        M.quad((*sd.at(s0, 0.02), FLOORS[1] - 0.3), (*sd.at(s1, 0.02), FLOORS[1] - 0.3),
               (*sd.at(s1, 0.02), TF - 0.1), (*sd.at(s0, 0.02), TF - 0.1), 'panel')
        ws = (s1 - s0) / 3
        for j in range(3):
            a, b = s0 + ws * j + 0.3, s0 + ws * (j + 1) - 0.3
            win(sd, a, b, FLOORS[1] + 0.3, TF - 0.5, 0.06)
            win(sd, a, b, TF + 0.7, TOP - 0.9, 0.06)
        for zf in FLOORS[2:]:
            band(sd.at(s0), sd.at(s1), zf - 0.3, zf - 0.18, 0.45, 'coping', ends=False)
        band(sd.at(s0 - 0.6), sd.at(s1 + 0.6), TF - 0.05, TF + 0.15, 0.5, 'coping', ends=False)
        if k == door_bay:   # the entrance: glass doors across the bay
            win(sd, s0 + 0.2, s1 - 0.2, g + 0.02, FLOORS[1] - 0.7, 0.06)
            c = (s0 + s1) / 2
            M.quad((*sd.at(c - 1.5, 0.1), g), (*sd.at(c + 1.5, 0.1), g), (*sd.at(c + 1.5, 0.1), g + 2.5),
                   (*sd.at(c - 1.5, 0.1), g + 2.5), 'door')
        else:
            for j in range(2):
                a = s0 + (s1 - s0) * j / 2 + 0.35
                if max(g + 0.9, 1.2) < FLOORS[1] - 1.2:
                    win(sd, a, a + (s1 - s0) / 2 - 0.7, max(g + 0.9, 1.2), FLOORS[1] - 0.8)


def plain_front(sd):
    """The short walls: windows in pairs on the brick floors, and the top floor's windows."""
    nb = max(1, round(sd.L / 7.0))
    for k in range(nb):
        m = sd.L * (k + 0.5) / nb
        g = ground(*sd.at(m))
        for zf in FLOORS[:4]:
            if zf + 1.0 < g + 0.6:
                continue
            for d in ((-1.3, 1.3) if sd.L / nb > 5.0 else (0.0,)):
                win(sd, m + d - 0.9, m + d + 0.9, zf + 1.0, zf + 3.3)


# ---- 2. the main block ------------------------------------------------------------------------------
SIDES = [Side(MAIN[i], MAIN[(i + 1) % len(MAIN)]) for i in range(len(MAIN))]
for i, sd in enumerate(SIDES):
    piece_wall(sd, foot, TF, 'brick')
    piece_wall(sd, lambda p: TF, TOP, 'silver')
    capping(sd, TOP + 0.4, TOP)
    concrete_foot(sd)
    if sd.L < 2.5:
        continue
    band(sd.a, sd.b, TF - 0.1, TF + 0.2, 0.1, 'coping', ends=True)
    if sd.L > 20:
        photo_front(sd, door_bay=(round(sd.L / 6.9) // 2 if i == 13 else None))
        continue
    nw_ = max(1, int(sd.L / 2.6))
    for k in range(nw_):
        m = sd.L * (k + 0.5) / nw_
        win(sd, m - 0.75, m + 0.75, TF + 0.7, TOP - 0.9)
    plain_front(sd)
flat(MAIN, TOP, 'roof')

# ---- 3. the low entrance and the glass stair tower ------------------------------------------------
x0, x1, y0, y1, zt = LOBBY
pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
for a, b in ((pts[0], pts[1]), (pts[1], pts[2])):
    sd = Side(a, b)
    piece_wall(sd, foot, zt, 'brick')
    capping(sd, zt + 0.35, zt)
    g = max(ground(*sd.a), ground(*sd.b))
    win(sd, 0.8, sd.L - 0.8, g + 0.1, zt - 1.0, 0.06)
sd = Side(pts[0], pts[1])
g = ground(*sd.at(sd.L / 2))
M.quad((*sd.at(sd.L / 2 - 1.5, 0.1), g), (*sd.at(sd.L / 2 + 1.5, 0.1), g), (*sd.at(sd.L / 2 + 1.5, 0.1), g + 2.5),
       (*sd.at(sd.L / 2 - 1.5, 0.1), g + 2.5), 'door')
M.poly([(*p, zt) for p in pts], 'roof')

x0, x1, y0, y1, zt = TOWER
pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
for a, b in ((pts[3], pts[0]), (pts[0], pts[1]), (pts[1], pts[2])):
    sd = Side(a, b)
    piece_wall(sd, foot, zt, 'frame')
    g = max(ground(*sd.a), ground(*sd.b))
    n = max(1, round(sd.L / 1.4))
    for k in range(n):
        for za, zb in ((g + 0.3, FLOORS[1]), ) + tuple((f, f + 4.0) for f in FLOORS[1:]):
            win(sd, sd.L * k / n + 0.06, sd.L * (k + 1) / n - 0.06, za + 0.08, min(zb, zt - 0.5) - 0.08, 0.04)
    capping(sd, zt + 0.35, zt)
M.poly([(*p, zt) for p in pts], 'roof')

# ---- 4. on the roof: the louvred screen, the silver plant room and the stacks ------------------------


def louvres(x0, x1, y0, y1, z0, z1):
    """A louvred screen: its four walls, uprights every few metres, a frame along the top."""
    M.box(x0, x1, y0, y1, z0, z1, 'louvre', skip=('T', 'B'))
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        sd = Side(a, b)
        n = max(1, round(sd.L / 4.8))
        for k in range(1, n):
            pier(sd, sd.L * k / n, 0.2, 0.12, z0, z1, 'frame')
        for f in (0.3, 0.55, 0.8):       # dark lines between the rows of slats
            zf = z0 + (z1 - z0) * f
            M.quad((*sd.at(0, 0.05), zf - 0.08), (*sd.at(sd.L, 0.05), zf - 0.08), (*sd.at(sd.L, 0.05), zf + 0.08),
                   (*sd.at(0, 0.05), zf + 0.08), 'frame')
    M.box(x0 - 0.08, x1 + 0.08, y0 - 0.08, y1 + 0.08, z1, z1 + 0.15, 'frame', skip=('B',))
    M.poly([(x0 + 0.3, y0 + 0.3, z1 - 0.6), (x1 - 0.3, y0 + 0.3, z1 - 0.6), (x1 - 0.3, y1 - 0.3, z1 - 0.6),
            (x0 + 0.3, y1 - 0.3, z1 - 0.6)], 'plant')


louvres(*SCREEN[:4], TOP, SCREEN[4])
for x0, x1, y0, y1, zt in (PENT, PENT_S):
    M.box(x0, x1, y0, y1, SCREEN[4] - 0.6, zt, 'silver', skip=('B',))
    M.box(x0 - 0.06, x1 + 0.06, y0 - 0.06, y1 + 0.06, zt, zt + 0.15, 'coping', skip=('B',))


def cone_stack(cx, cy, z0):
    """A big white exhaust stack: a square base, a round drum and a cone-shaped top."""
    M.box(cx - 0.9, cx + 0.9, cy - 0.9, cy + 0.9, z0, z0 + 1.4, 'stack', skip=('B',))
    ring = lambda rr: [(cx + rr * math.cos(2 * math.pi * j / 8), cy + rr * math.sin(2 * math.pi * j / 8)) for j in range(8)]
    a, b, c = ring(0.55), ring(0.55), ring(0.85)
    z1, z2, z3 = z0 + 1.4, z0 + 2.6, z0 + 4.0
    for j in range(8):
        k = (j + 1) % 8
        M.quad((*a[j], z1), (*a[k], z1), (*b[k], z2), (*b[j], z2), 'stack')
        M.quad((*b[j], z2), (*b[k], z2), (*c[k], z3), (*c[j], z3), 'stack')
    M.poly([(*p, z3 - 0.3) for p in c], 'plant')


for k in range(4):
    cone_stack(-3.0 + k * 2.6, -3.0, SCREEN[4] - 0.6)
for k in range(3):               # a cluster of slim stacks at the north end
    cx = 4.4 + k * 1.1
    pts = [(cx + 0.3 * math.cos(2 * math.pi * j / 6), 36.0 + 0.3 * math.sin(2 * math.pi * j / 6)) for j in range(6)]
    for j in range(6):
        wall(pts[j], pts[(j + 1) % 6], PENT[4], 29.0, 'stack')
    M.poly([(*p, 29.0) for p in pts], 'plant')
M.box(-10.1, -9.9, 20.9, 21.1, TOP, TOP + 3.6, 'post', skip=('B',))      # the siren mast in the photo
M.box(-10.6, -9.4, 20.75, 21.25, TOP + 3.6, TOP + 4.1, 'stack', skip=('B',))

# ---- 5. lamps along the long west side -----------------------------------------------------------------
for y in (-14.0, 2.0, 18.0, 34.0):
    p = (-18.0, y)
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
