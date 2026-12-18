# Builds WSU's Veterinary Teaching Hospital for Pullman Live, remade from photos (decision 0125): its
# true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its plan from the
# aerial view, and its look from WSU's photos of its north front and its entrance. It is the animal
# hospital of the College of Veterinary Medicine, on the east side of campus:
#   - the long one-storey hospital of red brick on a pale granite base, with concrete copings;
#   - the two-storey block in its west half;
#   - the covered walk along the north front, a concrete canopy on brick piers with granite feet;
#   - the brick sign wall with the veterinary V and VETERINARY TEACHING HOSPITAL;
#   - the glass entrance, the loading doors on the south side, the pyramid skylight and the long
#     skylights over the wards, roof units and lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 24.2 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I veterinary_teaching_hospital.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "VeterinaryTeaching Hospital" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/veterinary_teaching_hospital.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'veterinary_teaching_hospital'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 24.2 degrees ---------------
TURN = math.radians(24.2)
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
    'brick': ('brick', (0.42, 0.13, 0.07)),            # the orange-red brick
    'base': ('stone', (0.56, 0.55, 0.53)),             # the pale granite base and pier feet
    'cast': ('stone', (0.68, 0.66, 0.6)),              # the concrete copings and canopy
    'soffit': ('stone', (0.6, 0.58, 0.53)),            # the underside of the canopy
    'white_roof': ('flat_roof', (0.66, 0.66, 0.64)),   # the white flat roofs
    'unit': ('flat_roof', (0.5, 0.51, 0.52)),          # roof units
    'frame': ('iron', (0.13, 0.13, 0.14)),             # window and door frames, lamp posts
    'door': ('trim', (0.5, 0.52, 0.53)),               # the grey loading doors
    'letter': ('iron', (0.3, 0.3, 0.32)),              # the sign's letters and the V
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


BASE_H = 1.2      # the granite base along the foot of the walls, as in the photo


def brick_side(side, top, step=6.0, base=True):
    """A wall from the ground up to `top`, stepped to follow the ground, on a granite base."""
    k = max(1, int(math.ceil(side.L / step)))
    for j in range(k):
        s0, s1 = side.L * j / k, side.L * (j + 1) / k
        p0, p1 = side.at(s0), side.at(s1)
        M.quad((*p0, foot(p0)), (*p1, foot(p1)), (*p1, top), (*p0, top), 'brick')
        if base:
            q0, q1 = side.at(s0, 0.06), side.at(s1, 0.06)
            M.quad((*q0, foot(p0)), (*q1, foot(p1)), (*q1, ground_l(*p1) + BASE_H), (*q0, ground_l(*p0) + BASE_H), 'base')
            M.quad((*q0, ground_l(*p0) + BASE_H), (*q1, ground_l(*p1) + BASE_H), (*p1, ground_l(*p1) + BASE_H), (*p0, ground_l(*p0) + BASE_H), 'base')


def window(side, s, w, z0, z1):
    """One window: its dark frame, its glass and a concrete sill, centred at s."""
    pane(side, s - w / 2 - 0.12, s + w / 2 + 0.12, z0 - 0.12, z1 + 0.12, 'frame', 0.04)
    pane(side, s - w / 2, s + w / 2, z0, z1, lit(), 0.07)
    proud(side, s - w / 2 - 0.2, s + w / 2 + 0.2, z0 - 0.3, z0 - 0.1, 0.1, 'cast')


def ground_of(side):
    return sum(ground_l(*side.at(side.L * k / 6)) for k in range(7)) / 7


OUTLINE = [(-44.6, 36.1), (-44.6, 25.9), (-44.7, 15.5), (-63.6, 15.6), (-63.8, -14.7), (-58.5, -14.7), (-58.5, -27.6),
           (-68.2, -27.5), (-68.2, -39.9), (-37.1, -40.0), (-37.1, -54.5), (60.9, -54.5), (61.0, -23.1), (43.3, -23.0),
           (43.4, -9.8), (32.8, -9.8), (32.8, 2.6), (51.2, 2.7), (51.2, 17.3), (35.1, 17.3), (35.2, 27.2), (28.3, 27.1),
           (28.3, 29.9), (24.0, 29.9), (24.0, 27.9), (18.6, 27.9), (18.7, 36.1)]

# ---- 1. the long one-storey hospital ------------------------------------------------------------------
TOP = 11.6
HS = flat_block(OUTLINE, TOP, parapet=0.6)
NORTH = HS[26]      # the north front, behind the covered walk
SOUTH = HS[10]      # the south side, with the loading doors
ENT_S = 24.0        # the entrance, along the north front from its east end

# windows: a few on each long side where the ground lets them, kept clear of the entrance and docks
for i, sd in enumerate(HS):
    if sd.L < 6.0 or i == 10:
        continue
    g = ground_of(sd)
    low_ground = g < 4.0                     # the north-west corner, where the ground falls away
    keep = (ENT_S - 6.0, ENT_S + 6.0) if i == 26 else (-1.0, -1.0)
    bay = 6.0 if not low_ground else 4.5
    n = int((sd.L - 2.0) // bay)
    pad = (sd.L - n * bay) / 2
    for k in range(n):
        s = pad + bay * (k + 0.5)
        if keep[0] < s < keep[1]:
            continue
        gs = g_at(sd, s - 1.0, s + 1.0)
        if gs + BASE_H + 0.4 > TOP - 2.5:
            continue
        window(sd, s, 1.8, gs + BASE_H + 0.5, gs + BASE_H + 2.5)
        if low_ground and gs + 6.4 < TOP - 1.0:
            window(sd, s, 1.8, gs + 5.0, gs + 7.0)

# ---- 2. the two-storey block in the west half -----------------------------------------------------------
AU0, AU1, AV0, AV1, AT = -45.0, -15.0, -30.5, 10.0, 19.2
AS = flat_block([(AU0, AV0), (AU1, AV0), (AU1, AV1), (AU0, AV1)], AT, parapet=0.6)
for sd in AS:
    n = int((sd.L - 2.0) // 4.0)
    pad = (sd.L - n * 4.0) / 2
    for k in range(n):
        window(sd, pad + 4.0 * (k + 0.5), 1.8, TOP + 2.2, TOP + 4.6)
    proud(sd, 0, sd.L, TOP + 0.6, TOP + 1.0, 0.12, 'cast')

# ---- 3. the covered walk along the north front: a concrete canopy on brick piers with granite feet --------
CU0, CU1 = -44.0, 26.0
CV0, CV1 = 36.1, 40.6
gw = max(ground_l(u, CV1) for u in (CU0, (CU0 + CU1) / 2, CU1))
CZ0, CZ1 = gw + 3.6, gw + 4.5
M.box(CU0, CU1, CV0, CV1, CZ0, CZ1, 'cast', skip=('B',))
M.quad((CU0, CV0, CZ0), (CU0, CV1, CZ0), (CU1, CV1, CZ0), (CU1, CV0, CZ0), 'soffit')
for k in range(12):
    u = CU0 + 1.0 + k * (CU1 - CU0 - 2.0) / 11
    g = ground_l(u, CV1 - 0.6)
    M.box(u - 0.45, u + 0.45, CV1 - 1.05, CV1 - 0.15, g + 1.1, CZ0, 'brick', skip=('B', 'T'))
    M.box(u - 0.5, u + 0.5, CV1 - 1.1, CV1 - 0.1, g - 0.3, g + 1.1, 'base', skip=('B',))

# ---- 4. the glass entrance under the walk ---------------------------------------------------------------
g = g_at(NORTH, ENT_S - 4.0, ENT_S + 4.0)
for d in (-1, 1):                      # brick piers either side, on granite feet
    pier(NORTH, ENT_S + d * 4.2, 1.2, 0.5, g + BASE_H, CZ0, 'brick')
    pier(NORTH, ENT_S + d * 4.2, 1.3, 0.55, g - 0.3, g + BASE_H, 'base')
pane(NORTH, ENT_S - 3.5, ENT_S + 3.5, g, g + 3.4, 'frame', 0.05)
for k in range(4):
    a = ENT_S - 3.3 + 1.65 * k
    pane(NORTH, a, a + 1.55, g + 0.05, g + 2.5, 'glass', 0.08)
    pane(NORTH, a, a + 1.55, g + 2.65, g + 3.3, lit(), 0.08)

# ---- 5. the brick sign wall with the veterinary V and the hospital's name --------------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
    ' ': ['.....'] * 7,
}


def glyph_rects(ch):
    runs = []
    for r, line in enumerate(FONT[ch]):
        c = 0
        while c < 5:
            if line[c] == 'X':
                c0 = c
                while c < 5 and line[c] == 'X':
                    c += 1
                runs.append([c0, c, r, r + 1])
            else:
                c += 1
    merged = []
    for run in runs:
        for m in merged:
            if m[0] == run[0] and m[1] == run[1] and m[3] == run[2]:
                m[3] = run[3]
                break
        else:
            merged.append(run)
    return merged


def letters(side, s_mid, out, z_mid, text, U=0.07):
    length = U * 6 * len(text) - U
    st = s_mid - length / 2
    zt = z_mid + 3.5 * U
    for ch in text:
        for q0, q1, r0, r1 in glyph_rects(ch):
            p0, p1 = side.at(st + q0 * U, out), side.at(st + q1 * U, out)
            M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), 'letter')
        st += U * 6


SU0, SU1, SV0, SV1 = -52.0, -44.0, 37.6, 40.6      # the sign wall, at the west end of the walk
gs = min(ground_l(SU0, SV1), ground_l(SU1, SV1))
ST_TOP = gs + 7.4
sw = [Side(*e) for e in (((SU1, SV1), (SU0, SV1)), ((SU0, SV1), (SU0, SV0)), ((SU0, SV0), (SU1, SV0)), ((SU1, SV0), (SU1, SV1)))]
for sd in sw:
    brick_side(sd, ST_TOP, step=8.0)
    band(sd.a, sd.b, ST_TOP - 0.35, ST_TOP + 0.05, 0.14, 'cast', ends=False)
M.quad((SU0, SV0, ST_TOP), (SU1, SV0, ST_TOP), (SU1, SV1, ST_TOP), (SU0, SV1, ST_TOP), 'cast')
face = sw[0]                                          # its north face, onto the path
mid = face.L / 2
for row, word in enumerate(('VETERINARY', 'TEACHING', 'HOSPITAL')):
    letters(face, mid, 0.05, gs + 3.9 - row * 0.85, word, U=0.085)
vb = gs + 5.0                                         # the veterinary V with its staff and snake
for s0b, s1b, s0t, s1t in ((mid - 0.1, mid + 0.06, mid - 0.58, mid - 0.38), (mid - 0.06, mid + 0.1, mid + 0.38, mid + 0.58)):
    pb0, pb1, pt1, pt0 = face.at(s0b, 0.06), face.at(s1b, 0.06), face.at(s1t, 0.06), face.at(s0t, 0.06)
    M.quad((*pb0, vb), (*pb1, vb), (*pt1, vb + 1.0), (*pt0, vb + 1.0), 'letter')
pane(face, mid - 0.04, mid + 0.04, vb - 0.3, vb + 1.5, 'letter', 0.07)
pane(face, mid - 0.3, mid + 0.3, vb + 1.12, vb + 1.22, 'letter', 0.07)

# ---- 6. loading doors on the south side ----------------------------------------------------------------------
for s in (30.0, 36.0, 42.0, 60.0, 66.0):
    gd = g_at(SOUTH, s - 1.8, s + 1.8)
    pane(SOUTH, s - 1.8, s + 1.8, gd + 0.9, gd + 4.4, 'door', 0.06)
    a, b = SOUTH.at(s - 2.4, 0.0), SOUTH.at(s + 2.4, 1.6)
    M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), gd + 4.6, gd + 4.9, 'cast')
    a, b = SOUTH.at(s - 2.2, 0.0), SOUTH.at(s + 2.2, 1.8)       # the dock in front
    M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), gd - 0.3, gd + 0.9, 'base', skip=('B',))

# ---- 7. the pyramid skylight, the long skylights, roof units and lamps ----------------------------------------
PU, PV, PR = 31.0, 21.5, 2.8
pts = [(PU - PR, PV - PR), (PU + PR, PV - PR), (PU + PR, PV + PR), (PU - PR, PV + PR)]
for k in range(4):
    a, b = pts[k], pts[(k + 1) % 4]
    M.poly([(*a, TOP), (*b, TOP), (PU, PV, TOP + 3.0)], 'glass')
for u0, v0, u1, v1 in ((-8.0, -20.0, -3.0, -18.5), (2.0, -20.0, 7.0, -18.5), (12.0, -20.0, 17.0, -18.5),
                       (-8.0, -34.0, -3.0, -32.5), (2.0, -34.0, 7.0, -32.5), (12.0, -34.0, 17.0, -32.5),
                       (30.0, -38.0, 35.0, -36.5), (42.0, -38.0, 47.0, -36.5), (30.0, -46.0, 35.0, -44.5),
                       (42.0, -46.0, 47.0, -44.5)):
    M.box(u0, u1, v0, v1, TOP, TOP + 0.6, 'cast', skip=('B', 'T'))
    M.quad((u0, v0, TOP + 0.6), (u1, v0, TOP + 0.6), (u1, v1, TOP + 0.6), (u0, v1, TOP + 0.6), 'glass')
for u0, u1, v0, v1, z, h in ((-38.0, -32.0, -38.0, -34.5, TOP, 2.4), (-40.0, -34.0, -20.0, -15.0, AT, 1.6),
                              (-26.0, -21.0, 0.0, 4.0, AT, 1.4), (5.0, 10.0, 5.0, 9.0, TOP, 1.4),
                              (20.0, 25.0, -5.0, -1.0, TOP, 1.3), (48.0, 53.0, -30.0, -26.0, TOP, 1.4),
                              (-58.0, -53.0, -5.0, 0.0, TOP, 1.2)):
    M.box(u0, u1, v0, v1, z, z + h, 'unit', skip=('B',))
for p in ((-30.0, 44.0), (0.0, 44.0), (30.0, 44.0), (20.0, -58.0), (50.0, -58.0), (-70.0, -10.0)):
    g = ground_l(*p)
    M.box(p[0] - 0.09, p[0] + 0.09, p[1] - 0.09, p[1] + 0.09, g - 0.3, g + 3.6, 'frame', skip=('B',))
    M.sphere((p[0], p[1], g + 3.95), 0.25, 'lamp')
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
