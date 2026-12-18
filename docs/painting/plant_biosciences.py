# Builds the Plant Biosciences Building (WSU's Plant Sciences Building of 2020) for Pullman Live,
# remade from photos (decision 0109): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos of it. It is the long laboratory on the east side of campus, joined by a glass link
# to its older neighbour at its north-west corner:
#   - a long four-storey bar of brown-red brick with tall windows in pairs on every floor and
#     shallow brick piers;
#   - at its west end, a glass box over the top three floors, screened with tall dark blue fins,
#     reaching out over the glass lobby beneath it;
#   - a glass stair tower standing out from the south front;
#   - a three-storey wing on its north-east side in the same brick, with a plant room and exhaust
#     stacks on the roofs.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I plant_biosciences.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Plant Biosciences Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/plant_biosciences.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'plant_biosciences'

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
GLASS = (0.06, 0.15, 0.18)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.23, 0.075, 0.05)),         # the brown-red brick
    'concrete': ('stone', (0.5, 0.49, 0.45)),         # the walls' pale foot
    'fin': ('trim', (0.05, 0.075, 0.12)),             # the dark blue fins on the glass box
    'spandrel': ('trim', (0.1, 0.12, 0.15)),          # the glass box's dark floor lines
    'soffit': ('trim', (0.72, 0.68, 0.6)),            # the underside of the glass box
    'coping': ('trim', (0.55, 0.56, 0.57)),           # the metal capping
    'frame': ('trim', (0.16, 0.17, 0.19)),            # window frames and mullions
    'panel': ('siding', (0.46, 0.48, 0.5)),           # the plant room's metal panels
    'roof': ('flat_roof', (0.5, 0.5, 0.49)),          # the flat roofs
    'stack': ('trim', (0.85, 0.85, 0.83)),            # exhaust stacks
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
BOX_X = -22.0                            # the glass box over the lobby stands west of here
BAR = [(BOX_X, -13.56), (57.17, -13.07), (57.08, -0.2), (1.47, -0.17), (-4.03, -0.27), (-8.33, -0.37),
       (BOX_X, -0.37)]
BOX = [(-39.63, -13.67), (BOX_X, -13.56), (BOX_X, -0.37), (-25.23, -0.37), (-39.73, -0.47)]
WING = [(1.47, -0.17), (57.08, -0.2), (56.97, 14.33), (1.37, 14.03)]
BAR_TOP, WING_TOP = 20.4, 15.6           # the roofs, from the lidar survey
BOX_BASE = 5.0                           # the glass box starts a floor up
LOBBY_IN = 2.6                           # how far the lobby's glass is set back under it
FLOORS = [0.3, 5.3, 10.3, 15.3]
BAY = 4.0                                # each bay holds a pair of tall windows


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(BAR) > 0 and area(WING) > 0 and area(BOX) > 0


def flat(pts, z, mat, down=False):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        t = list(reversed(tri)) if down else tri
        M.poly([(*res[0][k], z) for k in t], mat)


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


def capping(side, z_top, z_roof, inner='brick'):
    a, b = side.at(-0.06, 0.06), side.at(side.L + 0.06, 0.06)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), inner)


def curtain(side, s0, s1, z0, z1, pane=1.5, lines=True):
    """A glass wall: the dark frame behind, a pane per bay and floor, and dark bands at the floors."""
    fa, fb = side.at(s0, 0.02), side.at(s1, 0.02)
    M.quad((*fa, z0), (*fb, z0), (*fb, z1), (*fa, z1), 'frame')
    n = max(1, round((s1 - s0) / pane))
    w = (s1 - s0) / n
    zs = [z0] + [f for f in FLOORS if z0 + 0.8 < f < z1 - 0.8] + [z1]
    for za, zb in zip(zs, zs[1:]):
        for k in range(n):
            ga, gb = side.at(s0 + k * w + 0.05, 0.04), side.at(s0 + (k + 1) * w - 0.05, 0.04)
            M.quad((*ga, za + 0.08), (*gb, za + 0.08), (*gb, zb - 0.08), (*ga, zb - 0.08), lit())
    if lines:
        for f in zs[1:-1]:
            M.quad((*side.at(s0, 0.06), f - 0.4), (*side.at(s1, 0.06), f - 0.4), (*side.at(s1, 0.06), f + 0.1),
                   (*side.at(s0, 0.06), f + 0.1), 'spandrel')


def brick_walls(pts, top, floors, inner=(), skip=(), from_z=None):
    """Brick walls following the ground, shallow piers every three bays, and tall windows in pairs
    on every floor that stands clear of the ground (from_z: side -> lowest window floor)."""
    from_z = from_z or {}
    sides = [Side(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    for i, sd in enumerate(sides):
        if i in inner:
            continue
        zw0 = from_z.get(i, -99)
        piece_wall(sd, foot, top + 0.3, 'brick', out=0.0) if zw0 < 0 else piece_wall(sd, lambda p: zw0 - 0.6, top + 0.3, 'brick')
        capping(sd, top + 0.5, top)
        n = max(1, int(sd.L // BAY))
        w = sd.L / n
        if sd.L > 10:
            for k in range(0, n + 1, 3):
                s = min(max(k * w, 0.35), sd.L - 0.35)
                z0 = foot(sd.at(s)) if zw0 < 0 else zw0 - 0.6
                pier(sd, s, 0.7, 0.15, z0, top + 0.2, 'brick')
        if i in skip or sd.L < 3.0:
            continue
        for k in range(n):
            m = (k + 0.5) * w
            g = max(ground(*sd.at(m - 1.4)), ground(*sd.at(m + 1.4)))
            for zf in floors:
                z0, z1 = zf + 1.1, zf + 3.7
                if z0 < g + 0.5 or z1 > top - 0.4 or z0 < zw0 + 0.3:
                    continue
                for c in (m - 0.85, m + 0.85):
                    win(sd, c - 0.55, c + 0.55, z0, z1)
        gl = ground(*sd.at(0)), ground(*sd.at(sd.L))       # a pale concrete foot
        if zw0 < 0:
            M.quad((*sd.at(0, 0.03), gl[0] - 0.5), (*sd.at(sd.L, 0.03), gl[1] - 0.5),
                   (*sd.at(sd.L, 0.03), max(gl) + 0.6), (*sd.at(0, 0.03), max(gl) + 0.6), 'concrete')
    flat(pts, top, 'roof')
    return sides


# ---- 2. the long brick bar and the wing ----------------------------------------------------------------
# the bar's sides: 0 south, 1 east, 2 north above the wing, 3-5 north west of the wing, 6 the box's side
BS = brick_walls(BAR, BAR_TOP, FLOORS, inner=(6,), from_z={2: WING_TOP})
WS = brick_walls(WING, WING_TOP, FLOORS[:3], inner=(0,))
sd = BS[0]                               # a door on the south front
m = sd.L * 0.66
gd = ground(*sd.at(m))
M.quad((*sd.at(m - 1.6, 0.07), gd), (*sd.at(m + 1.6, 0.07), gd), (*sd.at(m + 1.6, 0.07), gd + 2.7),
       (*sd.at(m - 1.6, 0.07), gd + 2.7), 'door')

# ---- 3. the glass box with its dark blue fins, over the glass lobby ----------------------------------
XS = [Side(BOX[i], BOX[(i + 1) % len(BOX)]) for i in range(len(BOX))]
# sides: 0 south, 1 shared with the bar, 2 and 3 north, 4 west
for i, sd in enumerate(XS):
    if i == 1:
        continue
    if i == 4:                                         # the west face: glass behind the fins
        curtain(sd, 0.0, sd.L, BOX_BASE, BAR_TOP)
    else:                                              # brick, with big windows in threes
        piece_wall(sd, lambda q: BOX_BASE - 0.6, BAR_TOP + 0.3, 'brick')
        n = max(1, round(sd.L / 5.6))
        w = sd.L / n
        for k in range(n):
            m = (k + 0.5) * w
            for zf in FLOORS[1:]:
                for c in (m - 1.55, m, m + 1.55):
                    win(sd, c - 0.6, c + 0.6, zf + 0.9, zf + 3.9)
        if sd.L > 10:
            for k in range(n + 1):
                s = min(max(k * w, 0.35), sd.L - 0.35)
                pier(sd, s, 0.6, 0.12, BOX_BASE - 0.6, BAR_TOP + 0.2, 'brick')
    capping(sd, BAR_TOP + 0.5, BAR_TOP, inner='coping' if i == 4 else 'brick')
    M.quad((*sd.at(0, 0.14), BOX_BASE - 0.75), (*sd.at(sd.L, 0.14), BOX_BASE - 0.75),
           (*sd.at(sd.L, 0.14), BOX_BASE - 0.35), (*sd.at(0, 0.14), BOX_BASE - 0.35), 'coping')
flat(BOX, BAR_TOP, 'roof')
flat(BOX, BOX_BASE - 0.75, 'soffit', down=True)


def fins(side, s0, s1, every=1.5, depth=0.8, slant=0.45):
    """Tall dark blue fins standing out from the glass, each turned a little."""
    n = max(1, round((s1 - s0) / every))
    z0, z1 = BOX_BASE - 0.75, BAR_TOP + 0.5
    for k in range(n + 1):
        s = s0 + (s1 - s0) * k / n
        a, b = side.at(s, 0.08), side.at(s + slant, depth)
        a2, b2 = side.at(s + 0.12, 0.08), side.at(s + slant + 0.12, depth)
        wall(a, b, z0, z1, 'fin')
        wall(b2, a2, z0, z1, 'fin')
        wall(b, b2, z0, z1, 'fin')


fins(XS[4], 0.5, XS[4].L - 0.5)                       # the west face

# the lobby underneath, its glass set back from the south and west
X0, Y0 = -39.7 + LOBBY_IN, -13.65 + LOBBY_IN
LOBBY = [(X0, Y0), (BOX_X, Y0), (BOX_X, -0.4), (X0, -0.43)]
for p, q in ((LOBBY[0], LOBBY[1]), (LOBBY[3], LOBBY[0])):
    sd = Side(p, q)
    g = min(ground(*sd.at(0)), ground(*sd.at(sd.L)))
    M.quad((*sd.at(0), g - 0.5), (*sd.at(sd.L), g - 0.5), (*sd.at(sd.L), g + 0.4), (*sd.at(0), g + 0.4), 'concrete')
    curtain(sd, 0.0, sd.L, g + 0.4, BOX_BASE - 0.6, pane=1.8, lines=False)
sd = Side(LOBBY[0], LOBBY[1])
gl = ground(*sd.at(sd.L * 0.45))
M.quad((*sd.at(sd.L * 0.45 - 1.5, 0.08), gl), (*sd.at(sd.L * 0.45 + 1.5, 0.08), gl),
       (*sd.at(sd.L * 0.45 + 1.5, 0.08), gl + 2.7), (*sd.at(sd.L * 0.45 - 1.5, 0.08), gl + 2.7), 'door')
sd = Side((-39.73, -0.47), (X0, -0.43))               # the strip of north wall under the box
g = ground(*sd.at(0))
M.quad((*sd.at(LOBBY_IN), g - 0.5), (*sd.at(0), g - 0.5), (*sd.at(0), BOX_BASE - 0.6), (*sd.at(LOBBY_IN), BOX_BASE - 0.6), 'frame')
for p in ((X0 - 1.6, Y0 - 1.6), (X0 - 1.6, -2.0), (-30.0, Y0 - 1.6)):   # slim columns under the box
    M.box(p[0] - 0.22, p[0] + 0.22, p[1] - 0.22, p[1] + 0.22, ground(*p) - 0.3, BOX_BASE - 0.6, 'coping', skip=('B', 'T'))

# ---- 4. the glass stair tower on the south front --------------------------------------------------
sf = BS[0]
s0, s1 = 0.4, 6.9
a, b = sf.at(s0), sf.at(s1)
A, B = sf.at(s0, 2.0), sf.at(s1, 2.0)
for p, q in ((a, A), (A, B), (B, b)):
    sd = Side(p, q)
    g = min(ground(*sd.a), ground(*sd.b))
    M.quad((*sd.at(0), g - 0.5), (*sd.at(sd.L), g - 0.5), (*sd.at(sd.L), g + 0.3), (*sd.at(0), g + 0.3), 'concrete')
    curtain(sd, 0.0, sd.L, g + 0.3, BAR_TOP + 0.9, pane=1.3, lines=False)
    band(sd.at(0), sd.at(sd.L), BAR_TOP + 0.9, BAR_TOP + 1.25, 0.08, 'coping', ends=False)
M.quad((*a, BAR_TOP + 1.25), (*A, BAR_TOP + 1.25), (*B, BAR_TOP + 1.25), (*b, BAR_TOP + 1.25), 'coping')

# ---- 5. on the roofs: the plant room, units and exhaust stacks ----------------------------------------
M.box(8.0, 16.0, 1.5, 6.5, WING_TOP, 20.8, 'panel', skip=('B',))
M.box(7.9, 16.1, 1.4, 6.6, 20.8, 21.0, 'coping', skip=('B',))


def stack(cx, cy, z0, z1, r=0.4):
    pts = [(cx + r * math.cos(2 * math.pi * j / 6), cy + r * math.sin(2 * math.pi * j / 6)) for j in range(6)]
    for j in range(6):
        wall(pts[j], pts[(j + 1) % 6], z0, z1, 'stack')
    M.poly([(*p, z1) for p in pts], 'frame')


for k in range(3):
    stack(29.0 + k * 1.2, 4.0, WING_TOP, 22.8)
for k in range(2):
    stack(27.6 + k * 1.2, -2.5, BAR_TOP, 24.6)
for x0, x1, y0, y1 in ((-14.0, -8.0, -9.0, -5.0), (20.0, 25.0, -10.0, -6.0), (40.0, 46.0, -9.5, -4.5)):
    M.box(x0, x1, y0, y1, BAR_TOP, BAR_TOP + 1.8, 'panel', skip=('B',))

# ---- 6. lamps along the south front ----------------------------------------------------------------
for x in (-34.0, -8.0, 26.0, 48.0):
    p = (x, -17.5)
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
