# Builds WSU's Carpenter Hall for Pullman Live, remade from photos (decision 0126): its true shape,
# painted in the storybook style.
#
# Its plan and heights come from the 2024 lidar survey (OpenStreetMap's outline sits a few metres
# west of the real building, so the survey wins), and its look from WSU's photo of it. It is the
# 1909 engineering building on the west side of the campus core, a big C of four storeys:
#   - the pale stone ground storey and the red brick storeys above it, with brick piers between the
#     bays of paired windows, a stone band and a deep cornice;
#   - the low hipped roof behind the cornice, with its flat top, the stair house and a chimney;
#   - the two end pavilions on the west front, each with its shaped parapet;
#   - the stone entrance in the middle of the west front, up a flight of steps;
#   - the one-storey block that fills the courtyard on the east side.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 3.6 degrees to sit on the survey's walls.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I carpenter_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Carpenter Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/carpenter_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'carpenter_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 3.6 degrees ---------------
TURN = math.radians(3.6)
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
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.36, 0.11, 0.06)),            # the deep red brick
    'base': ('stone', (0.55, 0.5, 0.42)),              # the pale sandstone ground storey
    'cast': ('stone', (0.64, 0.6, 0.52)),              # the stone bands, sills, cornice and entrance
    'slate': ('slate', (0.2, 0.21, 0.23)),             # the dark roof slopes
    'white_roof': ('flat_roof', (0.6, 0.6, 0.58)),     # the flat roof tops
    'unit': ('flat_roof', (0.5, 0.51, 0.52)),          # roof units
    'frame': ('iron', (0.12, 0.12, 0.13)),             # window frames, lamp posts, railings
    'door': ('wood', (0.2, 0.12, 0.07)),               # the dark wooden doors
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),      # rooms left dark at night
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

def foot(p):
    return ground_l(p.x, p.y) - 0.6


def g_at(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))


def proud(side, s0, s1, z0, z1, out, mat):
    """A strip standing `out` proud of the wall from s0 to s1: its face, top and underside."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)


def pane(side, s0, s1, z0, z1, mat, out=0.06):
    a, b = side.at(s0, out), side.at(s1, out)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def brick_side(side, top, step=6.0, base=True):
    """A wall from the ground up to `top`, stepped to follow the ground, with a concrete base."""
    k = max(1, int(math.ceil(side.L / step)))
    for j in range(k):
        s0, s1 = side.L * j / k, side.L * (j + 1) / k
        p0, p1 = side.at(s0), side.at(s1)
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, top), (*p0, top), 'brick')
        if base:
            q0, q1 = side.at(s0, 0.04), side.at(s1, 0.04)
            M.quad((*q0, foot(p0)), (*q1, foot(p1)), (*q1, ground_l(*p1) + 0.7), (*q0, ground_l(*p0) + 0.7), 'base')


def window(side, s, w, z0, z1):
    """One window: its dark frame and its glass, centred at s."""
    pane(side, s - w / 2 - 0.15, s + w / 2 + 0.15, z0 - 0.15, z1 + 0.15, 'frame', 0.04)
    pane(side, s - w / 2, s + w / 2, z0, z1, lit(), 0.07)
    a, b = side.at(s - w / 2 - 0.25), side.at(s + w / 2 + 0.25)                  # the sill: its face and top
    A, B = side.at(s - w / 2 - 0.25, 0.14), side.at(s + w / 2 + 0.25, 0.14)
    M.quad((*A, z0 - 0.35), (*B, z0 - 0.35), (*B, z0 - 0.15), (*A, z0 - 0.15), 'cast')
    M.quad((*A, z0 - 0.15), (*B, z0 - 0.15), (*b, z0 - 0.15), (*a, z0 - 0.15), 'cast')


def windows(side, z0, z1, w=2.2, bay=4.5, s0=0.0, s1=None, clear=1.2):
    """A row of windows, one in each bay from s0 to s1, wherever the ground is low enough."""
    s1 = side.L if s1 is None else s1
    n = max(1, int((s1 - s0) // bay))
    pad = (s1 - s0 - n * bay) / 2
    for k in range(n):
        s = s0 + pad + bay * (k + 0.5)
        if g_at(side, s - w / 2, s + w / 2) + clear <= z0:
            window(side, s, w, z0, z1)


def ribbon(side, z0, z1, s0=0.0, s1=None, seg=3.0, clear=1.2):
    """A long band of glass with dark mullions every `seg` metres, a cast sill under it and a dark head."""
    s1 = side.L if s1 is None else s1
    n = max(1, round((s1 - s0) / seg))
    d = (s1 - s0) / n
    runs = []
    for k in range(n):
        a, b = s0 + k * d, s0 + (k + 1) * d
        if g_at(side, a, b) + clear > z0:
            continue
        pane(side, a, b, z0, z1, lit(), 0.05)
        pane(side, a - 0.08, a + 0.08, z0, z1, 'frame', 0.09)
        if runs and abs(runs[-1][1] - a) < 1e-6:
            runs[-1][1] = b
        else:
            runs.append([a, b])
    for a, b in runs:
        pane(side, b - 0.08, b + 0.08, z0, z1, 'frame', 0.09)
        proud(side, a, b, z0 - 0.25, z0, 0.12, 'cast')
        proud(side, a, b, z1, z1 + 0.2, 0.1, 'frame')


def flat_block(poly, top, inside=(), parapet=0.6):
    """A flat-roofed block on `poly` (anticlockwise): brick walls on its outer sides, a parapet with a
    coping, and its white roof. Sides listed in `inside` stand against another block and are left out."""
    sides = []
    n = len(poly)
    for i in range(n):
        side = Side(poly[i], poly[(i + 1) % n])
        sides.append(side)
        if i in inside:
            continue
        brick_side(side, top + parapet)
        band(side.a, side.b, top + parapet - 0.3, top + parapet + 0.05, 0.14, 'cast', ends=False)
    M.poly([(x, y, top) for x, y in poly], 'white_roof')
    return sides


def section(u0, u1, prof, roofs, caps=(True, True), over=0.4, eave=True):
    """A long block whose roof follows the profile `prof` [(v, z)...] from north to south across it,
    the same all along from u0 to u1: gable-shaped end walls, the roof (`roofs` gives each slope's
    material, or 'step' for an upright band of glass) and its overhang at the ends."""
    for k in range(len(prof) - 1):
        (va, za), (vb, zb) = prof[k], prof[k + 1]
        mat = roofs[k]
        if mat == 'step':
            n = max(1, round((u1 - u0) / 4.0))
            for j in range(n):
                a, b = u0 + (u1 - u0) * j / n, u0 + (u1 - u0) * (j + 1) / n
                M.quad((a, va - 0.05, zb + 0.25), (b, va - 0.05, zb + 0.25), (b, va - 0.05, za - 0.3), (a, va - 0.05, za - 0.3), lit())
                if j:
                    M.quad((a - 0.08, va - 0.1, zb + 0.25), (a + 0.08, va - 0.1, zb + 0.25), (a + 0.08, va - 0.1, za - 0.3), (a - 0.08, va - 0.1, za - 0.3), 'frame')
            M.quad((u0, va, za - 0.3), (u1, va, za - 0.3), (u1, va, za), (u0, va, za), 'fascia')
            M.quad((u0, va, zb), (u1, va, zb), (u1, va, zb + 0.25), (u0, va, zb + 0.25), 'fascia')
            continue
        M.quad((u0 - over, vb, zb), (u1 + over, vb, zb), (u1 + over, va, za), (u0 - over, va, za), mat)
    for u, keep in ((u0, caps[0]), (u1, caps[1])):
        if not keep:
            continue
        pts = [(u, v, z) for v, z in (prof[1:] if eave else prof)]
        vs, vn = pts[-1][1], pts[0][1]
        pts += [(u, vs, ZB), (u, vn, ZB)]
        if u == u1:
            M.poly(pts, 'brick')
        else:
            M.poly(list(reversed(pts)), 'brick')



# ---- the plan, from the lidar survey (in the hall's own frame) ------------------------------------
PW = -12.3         # the west face of the two end pavilions
SW_ = -9.8         # the west face of the long range between them
EE = 22.0          # the east ends of the two wings
SE_ = 13.2         # the east face of the long range, on the courtyard
VS, VSN = -28.7, -15.3     # the south wing, south face and courtyard face
VN, VNS = 23.2, 9.5        # the north wing, north face and courtyard face
PSN, PNS = -14.8, 10.0     # where the pavilions meet the long range on the west front
CE = 21.3          # the east face of the courtyard block

PLAN = [(PW, VS), (EE, VS), (EE, VSN), (SE_, VSN), (SE_, VNS), (EE, VNS), (EE, VN), (PW, VN),
        (PW, PNS), (SW_, PNS), (SW_, PSN), (PW, PSN)]

CORNICE = 20.4     # the top of the cornice
EAVE = 20.8        # where the roof slopes start, just behind it
ROOF_TOP = 24.6    # the flat top of the roof
INSET = 2.4        # how far in the roof's flat top starts
COURT_TOP = 6.0    # the flat roof of the courtyard block


def g_line(side):
    return min(ground_l(*side.at(side.L * k / 8)) for k in range(9))


G0 = min(ground_l(*p) for p in PLAN)
BASE_TOP = G0 + 5.2          # the top of the stone ground storey
FLOORS = [(G0 + 1.6, G0 + 3.9), (G0 + 6.4, G0 + 9.0), (G0 + 10.2, G0 + 12.8), (G0 + 14.0, G0 + 16.2)]
FRIEZE = (G0 + 17.6, G0 + 18.0)


def stone_side(side, z_top):
    """The stone ground storey from the foot of the wall to z_top, with its grooved courses."""
    k = max(1, int(math.ceil(side.L / 6.0)))
    for j in range(k):
        s0, s1 = side.L * j / k, side.L * (j + 1) / k
        p0, p1 = side.at(s0), side.at(s1)
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, z_top), (*p0, z_top), 'base')


def brick_wall(side, z0, z1):
    M.quad((*side.a, z0), (*side.b, z0), (*side.b, z1), (*side.a, z1), 'brick')


def paired(side, s, z0, z1, w=2.0):
    """A pair of tall windows under one stone head, with a dark mullion between them."""
    pane(side, s - w / 2 - 0.12, s + w / 2 + 0.12, z0 - 0.1, z1 + 0.1, 'frame', 0.04)
    pane(side, s - w / 2, s - 0.08, z0, z1, lit(), 0.07)
    pane(side, s + 0.08, s + w / 2, z0, z1, lit(), 0.07)
    proud(side, s - w / 2 - 0.25, s + w / 2 + 0.25, z0 - 0.32, z0 - 0.1, 0.1, 'cast')
    pane(side, s - w / 2 - 0.2, s + w / 2 + 0.2, z1 + 0.1, z1 + 0.42, 'cast', 0.08)


def bays(side, s0, s1, bay=3.6):
    n = max(1, round((s1 - s0) / bay))
    d = (s1 - s0) / n
    return [s0 + d * (k + 0.5) for k in range(n)], d


def facade(side, s0, s1, low=0.0, bay=3.6, piers=True, corner=(True, True)):
    """The storeys of one face from s0 to s1: paired windows in each bay, brick piers between the
    bays and wider piers at the corners. Windows below `low` are left out (behind the courtyard block)."""
    ss, d = bays(side, s0, s1, bay)
    g = g_line(side)
    for s in ss:
        for z0, z1 in FLOORS:
            if z0 < low or z0 < g + 1.0:
                continue
            paired(side, s, z0, z1, min(2.0, d - 1.0))
    if piers:
        for k in range(1, len(ss)):
            pier(side, s0 + d * k, 0.6, 0.22, max(BASE_TOP, low), FRIEZE[0], 'brick')
        for end, s in ((corner[0], s0 + 0.6), (corner[1], s1 - 0.6)):
            if end:
                pier(side, s, 1.2, 0.3, max(BASE_TOP, low), FRIEZE[0], 'brick')


def trim(side, s0, s1, low=0.0):
    """The bands along one face: the stone band over the ground storey, the frieze and the cornice."""
    a, b = side.at(s0), side.at(s1)
    if low < BASE_TOP:
        band(a, b, BASE_TOP - 0.1, BASE_TOP + 0.35, 0.18, 'cast')
    band(a, b, FRIEZE[0], FRIEZE[1], 0.12, 'cast')
    band(a, b, CORNICE - 0.8, CORNICE - 0.45, 0.32, 'cast')
    band(a, b, CORNICE - 0.45, CORNICE, 0.6, 'cast')


# ---- 1. the walls: stone ground storey, brick above ----------------------------------------------
SIDES = [Side(PLAN[i], PLAN[(i + 1) % len(PLAN)]) for i in range(len(PLAN))]
COURT = {2, 3, 4}            # the faces that stand behind the courtyard block, up to its roof
for i, sd in enumerate(SIDES):
    low = COURT_TOP if i in COURT else 0.0
    if i in COURT:
        brick_wall(sd, COURT_TOP - 0.5, CORNICE - 0.4)
    else:
        stone_side(sd, BASE_TOP)
        brick_wall(sd, BASE_TOP, CORNICE - 0.4)
    trim(sd, 0.0, sd.L, low)

# windows and piers on each face
for i, sd in enumerate(SIDES):
    low = COURT_TOP + 0.5 if i in COURT else 0.0
    if i == 9:          # the long west front: the entrance in its middle
        mid = sd.L / 2
        facade(sd, 0.0, mid - 2.4, corner=(False, False))
        facade(sd, mid + 2.4, sd.L, corner=(False, False))
        for z0, z1 in FLOORS[2:]:
            paired(sd, mid, z0, z1, 1.6)
    elif sd.L < 3.0:    # the short returns where the pavilions stand forward
        continue
    else:
        facade(sd, 0.0, sd.L, low)

# ground-storey windows in the stone, between the piers above
for i, sd in enumerate(SIDES):
    if i in COURT or sd.L < 3.0:
        continue
    ss, d = bays(sd, 0.0, sd.L)
    for s in ss:
        if i == 9 and abs(s - sd.L / 2) < 2.6:
            continue
        z0, z1 = FLOORS[0]
        if g_line(sd) + 0.8 < z0:
            window(sd, s, min(1.8, d - 1.2), z0, z1)

# ---- 2. the roof: low hipped slopes behind the cornice and a flat top ------------------------------
n = len(PLAN)
IN = []
for i in range(n):
    p, a, b = Vector(PLAN[i]), Vector(PLAN[i - 1]), Vector(PLAN[(i + 1) % n])
    t1, t2 = (p - a).normalized(), (b - p).normalized()
    n1, n2 = Vector((-t1.y, t1.x)), Vector((-t2.y, t2.x))
    IN.append(p + (n1 + n2) * INSET)
for i in range(n):
    j = (i + 1) % n
    M.quad((*PLAN[i], EAVE - 0.4), (*PLAN[j], EAVE - 0.4), (*IN[j], ROOF_TOP), (*IN[i], ROOF_TOP), 'slate')
M.poly([(*q, ROOF_TOP) for q in IN], 'white_roof')

# the stair house, its chimney, a roof hatch and units
M.box(-2.5, 6.5, 5.5, 12.5, ROOF_TOP - 0.2, 28.0, 'brick', skip=('B',))
M.box(-2.7, 6.7, 5.3, 12.7, 27.7, 28.2, 'cast', skip=('B',))
M.box(3.4, 4.8, 9.2, 10.6, 28.0, 31.0, 'brick', skip=('B',))
M.box(3.25, 4.95, 9.05, 10.75, 31.0, 31.3, 'cast', skip=('B',))
M.box(-6.5, 2.5, -4.5, -1.5, ROOF_TOP - 0.1, 25.9, 'unit', skip=('B',))
for u, v, w, d, h in ((6.0, -14.0, 2.4, 1.8, 1.8), (-4.0, 16.0, 2.2, 2.2, 1.4), (12.0, -22.0, 2.6, 2.0, 1.5),
                      (8.0, 18.0, 1.8, 1.8, 1.2)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, ROOF_TOP - 0.1, ROOF_TOP + h, 'unit', skip=('B',))
stair = Side((6.5, 5.5), (6.5, 12.5))   # a dark window in the stair house's east side
pane(stair, 2.0, 5.5, 25.6, 27.2, 'glass_dark', 0.05)

# ---- 3. the end pavilions' shaped parapets ------------------------------------------------------
def shaped_parapet(side, s0, s1, z0, h, t=0.45):
    """A parapet from s0 to s1 rising from z0, with curved shoulders up to a level top h above it."""
    w = s1 - s0
    sh = min(1.6, w / 5)
    prof = [(s0, z0), (s0, z0 + 0.9)]
    for k in range(1, 5):
        a = math.pi / 2 * k / 4
        prof.append((s0 + sh * (1 - math.cos(a)) + 0.4, z0 + 0.9 + (h - 0.9) * math.sin(a)))
    right = [(s0 + s1 - s, z) for s, z in reversed(prof)]
    prof = prof + right
    front = [(*side.at(s, 0.0), z) for s, z in prof]
    back = [(*side.at(s, -t), z) for s, z in prof]
    M.poly(front, 'brick')
    M.poly(list(reversed(back)), 'brick')
    for k in range(len(prof) - 1):
        (sa, za), (sb, zb) = prof[k], prof[k + 1]
        if k == 0 or k == len(prof) - 2:
            continue
        a, b = side.at(sa, 0.08), side.at(sb, 0.08)
        A, B = side.at(sa, -t - 0.08), side.at(sb, -t - 0.08)
        M.quad((*a, za), (*b, zb), (*B, zb + 0.0), (*A, za + 0.0), 'cast')
        M.quad((*a, za - 0.18), (*b, zb - 0.18), (*b, zb), (*a, za), 'cast')


for i in (11, 7):            # the pavilions' west fronts
    sd = SIDES[i]
    shaped_parapet(sd, 0.4, sd.L - 0.4, CORNICE, 2.2)
shaped_parapet(SIDES[0], 0.4, 11.8, CORNICE, 2.0)          # and on their outer ends
shaped_parapet(SIDES[6], SIDES[6].L - 11.8, SIDES[6].L - 0.4, CORNICE, 2.0)

# ---- 4. the stone entrance in the middle of the west front, up its steps -------------------------
WF = SIDES[9]
MID = WF.L / 2
ge = g_at(WF, MID - 3, MID + 3)
zf = ge + 1.2                       # the entrance floor, up the steps
EH = G0 + 9.6                       # the top of the entrance's stone surround
pier(WF, MID, 5.0, 0.7, foot(WF.at(MID)), EH, 'cast')              # the stone surround
proud(Side(WF.at(MID - 2.9, 0.7), WF.at(MID + 2.9, 0.7)), 0, 5.8, EH - 0.5, EH + 0.1, 0.35, 'cast')
for s in (MID - 1.9, MID + 1.9):                                      # its pilasters
    pier(Side(WF.at(0, 0.7), WF.at(WF.L, 0.7)), s, 0.55, 0.25, zf, EH - 0.5, 'cast')
door_side = Side(WF.at(0, 0.7), WF.at(WF.L, 0.7))
pane(door_side, MID - 1.15, MID + 1.15, zf, zf + 3.4, 'door', 0.04)
pane(door_side, MID - 1.0, MID + 1.0, zf + 3.6, zf + 4.6, 'glass', 0.05)
pane(door_side, MID - 0.9, MID + 0.9, zf + 5.6, zf + 7.6, lit(), 0.05)
pane(door_side, MID - 0.06, MID + 0.06, zf + 0.0, zf + 3.4, 'frame', 0.06)
# the steps, coming out towards the lawn
for k in range(4):
    out = 0.7 + 3.2 - k * 0.8
    a = WF.at(MID - 3.0 + k * 0.2, 0.7)
    b = WF.at(MID + 3.0 - k * 0.2, out)
    u0, u1 = sorted((a.x, b.x))
    v0, v1 = sorted((a.y, b.y))
    M.box(u0, u1, v0, v1, foot(a), ge + 0.3 * (k + 1), 'cast', skip=('B',))
# the railings either side of the steps and two lamps on posts
for s in (MID - 2.7, MID + 2.7):
    p0, p1 = WF.at(s, 0.8), WF.at(s, 3.9)
    M.quad((*p1, ge + 0.3), (*p0, zf), (*p0, zf + 1.0), (*p1, ge + 1.3), 'frame')
    M.quad((*p0, zf), (*p1, ge + 0.3), (*p1, ge + 1.3), (*p0, zf + 1.0), 'frame')
for s in (MID - 3.6, MID + 3.6):
    p = WF.at(s, 4.6)
    M.box(p.x - 0.08, p.x + 0.08, p.y - 0.08, p.y + 0.08, ge, ge + 3.2, 'frame', skip=('B',))
    M.box(p.x - 0.22, p.x + 0.22, p.y - 0.22, p.y + 0.22, ge + 3.2, ge + 3.7, 'lamp', skip=('B',))
for s in (MID - 2.3, MID + 2.3):                                     # lamps by the door
    p = WF.at(s, 0.95)
    M.box(p.x - 0.18, p.x + 0.18, p.y - 0.18, p.y + 0.18, zf + 3.0, zf + 3.6, 'lamp')

# ---- 5. the one-storey block in the courtyard ---------------------------------------------------
CP = [(SE_, VSN), (CE, VSN), (CE, VNS), (SE_, VNS)]
CS = flat_block(CP, COURT_TOP, inside=(0, 2, 3), parapet=0.5)
cs = CS[1]
windows(cs, G0 + 1.4, G0 + 3.4, w=1.8, bay=4.2, s0=1.0, s1=cs.L - 1.0, clear=0.5)
pane(cs, cs.L / 2 - 1.6, cs.L / 2 + 1.6, ground_l(*cs.at(cs.L / 2)), ground_l(*cs.at(cs.L / 2)) + 3.2, 'door', 0.05)
p = cs.at(cs.L / 2, 0.3)
M.box(p.x - 0.15, p.x + 0.15, p.y - 0.15, p.y + 0.15, G0 + 3.6, G0 + 4.0, 'lamp')
M.box(CE - 4.0, CE - 1.5, -8.0, -5.0, COURT_TOP, COURT_TOP + 1.2, 'unit', skip=('B',))

# ---- 6. doors on the other sides and a few lamps round the building -----------------------------
for i, s in ((0, 22.0), (6, 12.0), (1, 6.5), (5, 6.5)):
    sd = SIDES[i]
    gz = ground_l(*sd.at(s))
    pier(sd, s, 3.2, 0.3, foot(sd.at(s)), gz + 3.8, 'cast')
    pane(Side(sd.at(0, 0.3), sd.at(sd.L, 0.3)), s - 1.0, s + 1.0, gz + 0.1, gz + 3.0, 'door', 0.04)
    p = sd.at(s + 2.0, 0.4)
    M.box(p.x - 0.15, p.x + 0.15, p.y - 0.15, p.y + 0.15, gz + 2.6, gz + 3.1, 'lamp')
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
