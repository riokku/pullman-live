# Builds Todd Hall for Pullman Live, remade from photos (decision 0123): its true shape, painted in the
# storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its plan from the
# aerial view, and its look from WSU's photo of its entrance. It is the home of WSU's Carson College
# of Business, in the middle of campus: red brick with cast-stone bands and white-framed windows,
#   - the five-storey west block and the main range, with a raised top floor in the middle;
#   - the six-storey east block, the five-storey wing north of it, and the south-east block under
#     a grey metal roof;
#   - the low wing along the south side, onto the lawn;
#   - the entrance with CARSON COLLEGE OF BUSINESS on its cast-stone canopy, doors, roof units and
#     lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 3.6 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I todd_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Todd Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/todd_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'todd_hall'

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
    'brick': ('brick', (0.36, 0.11, 0.065)),          # the red brick
    'base': ('stone', (0.5, 0.48, 0.44)),             # the concrete base along the foot of the walls
    'cast': ('stone', (0.66, 0.63, 0.56)),            # the pale cast-stone bands, sills, copings and canopy
    'white': ('trim', (0.86, 0.86, 0.84)),            # the white window frames
    'metal': ('flat_roof', (0.36, 0.38, 0.4)),        # the grey metal roof of the south-east block
    'white_roof': ('flat_roof', (0.64, 0.64, 0.62)),  # the pale flat roofs
    'unit': ('flat_roof', (0.5, 0.51, 0.52)),         # roof units
    'frame': ('iron', (0.13, 0.13, 0.14)),            # railings, lamp posts
    'door': ('trim', (0.46, 0.2, 0.09)),              # the copper-brown door frames
    'letter': ('iron', (0.15, 0.14, 0.13)),           # the letters cut in the canopy
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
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




def window(side, s, w, z0, z1):
    """One window: its white frame, its glass and its cast-stone sill, centred at s."""
    pane(side, s - w / 2 - 0.14, s + w / 2 + 0.14, z0 - 0.1, z1 + 0.14, 'white', 0.04)
    pane(side, s - w / 2, s + w / 2, z0, z1, lit(), 0.07)
    pane(side, s - w / 2 - 0.25, s + w / 2 + 0.25, z0 - 0.3, z0 - 0.08, 'cast', 0.1)


FL = 4.0          # the floors' height
ENT_S = 13.1      # the entrance, halfway along the west front
CLEAR = {         # stretches of wall kept clear of windows for doors: side's ends -> [(s0, s1, up to z)]
    ((-50.0, 18.1), (-50.0, -8.1)): [(ENT_S - 5.8, ENT_S + 5.8, 7.0)],
    ((-26.2, 18.1), (-50.0, 18.1)): [(23.8 * 0.35 - 2.6, 23.8 * 0.35 + 2.6, 4.5)],
    ((-32.2, -10.8), (8.6, -10.6)): [(40.8 * 0.55 - 2.6, 40.8 * 0.55 + 2.6, 4.5)],
}


def windows(side, z0, z1, w=2.2, bay=4.5, s0=0.0, s1=None, clear=1.2):
    """A row of windows, one in each bay from s0 to s1, wherever the ground is low enough and no door is."""
    s1 = side.L if s1 is None else s1
    n = max(1, int((s1 - s0) // bay))
    pad = (s1 - s0 - n * bay) / 2
    keep = CLEAR.get(((round(side.a.x, 2), round(side.a.y, 2)), (round(side.b.x, 2), round(side.b.y, 2))), [])
    for k in range(n):
        s = s0 + pad + bay * (k + 0.5)
        if any(a < s + w / 2 and s - w / 2 < b and z0 < zt for a, b, zt in keep):
            continue
        if g_at(side, s - w / 2, s + w / 2) + clear <= z0:
            window(side, s, w, z0, z1)


def ground_of(side):
    return sum(ground_l(*side.at(side.L * k / 6)) for k in range(7)) / 7


def storeys(side, top, low=-99.0, bay=3.9, w=1.9, s0=0.5, s1=None, skip=()):
    """Rows of windows up a side, one row a floor, above the ground and above anything built against it."""
    s1 = side.L - 0.5 if s1 is None else s1
    g = ground_of(side)
    k = 0
    while True:
        z0 = g + 1.1 + FL * k
        if z0 + 2.3 > top - 0.6:
            break
        if z0 > low + 0.8 and k not in skip:
            windows(side, z0, z0 + 2.3, w=w, bay=bay, s0=s0, s1=s1, clear=0.6)
        k += 1


def bands(side, top, low=-99.0):
    """The cast-stone band over the ground floor and the one under the parapet."""
    g = ground_of(side)
    if g + FL - 0.2 > low:
        proud(side, 0, side.L, g + FL - 0.35, g + FL + 0.05, 0.1, 'cast')
    proud(side, 0, side.L, top - 1.0, top - 0.7, 0.1, 'cast')


def block(poly, top, inside=(), lows=None, parapet=0.7):
    """A flat-roofed brick block with its bands and rows of windows; `lows` gives, for a side, the height
    of whatever is built against it, under which no windows go."""
    sides = flat_block(poly, top, inside=inside, parapet=parapet)
    lows = lows or {}
    for i, sd in enumerate(sides):
        if i in inside or sd.L < 2.0:
            continue
        low = lows.get(i, -99.0)
        bands(sd, top + parapet, low)
        storeys(sd, top, low)
    return sides


# ---- 1. the main range and the five-storey west block -------------------------------------------------
TOP = 20.2
MAIN = [(-50.0, 18.1), (-50.0, -8.1), (-26.2, -8.1), (-26.2, -2.0), (14.0, -2.0), (14.0, 15.8), (-26.2, 15.8),
        (-26.2, 18.1)]
MS = block(MAIN, TOP, inside=(4,), lows={2: 6.0, 3: 11.5})

# the raised top floor in the middle, with a ribbon of windows
RU0, RU1, RV0, RV1, RT = -10.0, 14.0, 1.0, 15.3, 25.6
for side in (Side((RU0, RV0), (RU1, RV0)), Side((RU1, RV1), (RU0, RV1)), Side((RU0, RV1), (RU0, RV0))):
    M.quad((*side.a, TOP), (*side.b, TOP), (*side.b, RT + 0.5), (*side.a, RT + 0.5), 'brick')
    band(side.a, side.b, RT + 0.2, RT + 0.55, 0.12, 'cast', ends=False)
    ribbon(side, TOP + 1.2, TOP + 3.6, seg=3.0, clear=-99)
M.quad((RU0, RV0, RT), (RU1, RV0, RT), (RU1, RV1, RT), (RU0, RV1, RT), 'white_roof')

# ---- 2. the six-storey east block, the wing north of it, the south-east block -----------------------------
D = [(14.0, -9.0), (35.6, -9.0), (35.6, 16.0), (14.0, 16.0)]
DS = block(D, 26.2, lows={0: 16.0, 2: 20.3, 3: 20.2})
E = [(35.5, 16.0), (35.5, 35.6), (14.0, 35.6), (14.0, 16.0)]
ES = block(E, 20.3, inside=(3,))

SE = [(14.7, -9.0), (14.7, -39.9), (35.7, -39.8), (35.7, -9.0)]
SS = block(SE, 11.2, inside=(3,))
# its grey metal roof over the north half, ridge running north and south
SU0, SU1, SV0, SV1, EAVE, RIDGE = 14.4, 36.0, -25.0, -9.0, 11.9, 16.0
um = 26.0
M.quad((SU0, SV0, EAVE), (um, SV0, RIDGE), (um, SV1, RIDGE), (SU0, SV1, EAVE), 'metal')
M.quad((um, SV0, RIDGE), (SU1, SV0, EAVE), (SU1, SV1, EAVE), (um, SV1, RIDGE), 'metal')
M.poly([(SU0 + 0.3, SV0 + 0.3, 11.2), (SU1 - 0.3, SV0 + 0.3, 11.2), (SU1 - 0.3, SV0 + 0.3, EAVE),
        (um, SV0 + 0.3, RIDGE - 0.1), (SU0 + 0.3, SV0 + 0.3, EAVE)], 'brick')   # its south gable
gs = Side((SU0 + 0.3, SV0 + 0.3), (SU1 - 0.3, SV0 + 0.3))
windows(gs, 12.3, 14.4, w=1.6, bay=3.2, s0=um - SU0 - 4.6, s1=um - SU0 + 3.4, clear=-99)

# ---- 3. the low wing along the south side, onto the lawn ---------------------------------------------------
LOW = [(-32.2, -8.1), (-32.2, -10.8), (8.6, -10.6), (8.6, -17.5), (14.7, -17.5), (14.7, -9.0), (14.0, -9.0),
       (14.0, -2.0), (-26.2, -2.0), (-26.2, -8.1)]
LS = flat_block(LOW, 5.4, inside=(4, 5, 6, 7, 8, 9), parapet=0.6)
for i in (0, 1, 2, 3):
    sd = LS[i]
    if sd.L > 2:
        windows(sd, ground_of(sd) + 1.1, ground_of(sd) + 3.6, w=2.4, bay=3.6, s0=0.4, s1=sd.L - 0.4, clear=0.6)
        proud(sd, 0, sd.L, 5.0, 5.3, 0.1, 'cast')
CU0, CU1, CV0, CV1, CTOP = -21.0, 3.0, -10.4, -2.0, 11.5   # its taller middle
CS = flat_block([(CU0, CV0), (CU1, CV0), (CU1, CV1), (CU0, CV1)], CTOP, inside=(2,), parapet=0.6)
for sd in CS[:2] + CS[3:]:
    windows(sd, 7.0, 9.6, w=1.9, bay=3.9, s0=0.4, s1=sd.L - 0.4, clear=-99)
    proud(sd, 0, sd.L, CTOP - 0.4, CTOP - 0.1, 0.1, 'cast')

# ---- 4. the entrance: CARSON COLLEGE OF BUSINESS on a cast-stone canopy over copper-brown doors -----------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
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


ent = MS[0]                                       # the west front of the west block
s = ENT_S
g = ground_l(*ent.at(s))
for d in (-1, 1):                                 # brick piers either side, banded like the photo
    a, b = s + d * 3.4, s + d * 5.0
    proud(ent, min(a, b), max(a, b), g - 0.3, g + 4.6, 0.45, 'brick')
    for z in (g + 0.6, g + 1.5, g + 2.4, g + 3.3):
        proud(ent, min(a, b) - 0.02, max(a, b) + 0.02, z, z + 0.12, 0.47, 'cast')
pane(ent, s - 3.2, s + 3.2, g, g + 4.0, 'door', 0.05)        # the doors and the glass over them
for k in range(3):
    a = s - 3.0 + 2.0 * k
    pane(ent, a, a + 1.9, g + 0.1, g + 2.6, 'glass', 0.08)
    pane(ent, a, a + 1.9, g + 2.8, g + 3.85, lit(), 0.08)
a, b = ent.at(s - 5.4, 0.0), ent.at(s + 5.4, 1.3)          # the canopy, with the letters on its face
M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 4.1, g + 5.0, 'cast')
letters(ent, s, 1.32, g + 4.55, 'CARSON COLLEGE OF BUSINESS', U=0.065)
for d in (-1, 1):                                 # the low concrete wall and railing in front
    p0, p1 = ent.at(s + d * 5.2, 0.2), ent.at(s + d * 5.2, 5.0)
    M.box(min(p0.x, p1.x) - 0.15, max(p0.x, p1.x) + 0.15, min(p0.y, p1.y), max(p0.y, p1.y), g - 0.3, g + 1.0, 'base')

# a door on the north side and one onto the lawn
for sd, s in ((MS[7], MS[7].L * 0.35), (LS[1], LS[1].L * 0.55)):
    g = ground_l(*sd.at(s))
    pane(sd, s - 1.8, s + 1.8, g, g + 2.9, 'door', 0.06)
    pane(sd, s - 1.6, s + 1.6, g + 0.05, g + 2.7, 'glass', 0.09)
    a, b = sd.at(s - 2.4, 0.0), sd.at(s + 2.4, 1.6)
    M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 3.0, g + 3.4, 'cast')

# ---- 5. roof units and lamps -----------------------------------------------------------------------------
for u0, u1, v0, v1, z, h in ((-44.0, -38.0, 4.0, 9.0, TOP, 1.8), (-20.0, -15.0, 6.0, 11.0, TOP, 1.5),
                              (20.0, 26.0, 2.0, 8.0, 26.2, 2.0), (28.0, 31.0, -4.0, 0.0, 26.2, 1.4),
                              (20.0, 24.0, 25.0, 29.0, 20.3, 1.6), (0.0, 6.0, 6.0, 10.0, RT, 1.4)):
    M.box(u0, u1, v0, v1, z, z + h, 'unit', skip=('B',))
for p in ((-53.0, 0.0), (-53.0, 12.0), (-10.0, -13.5), (5.0, -20.0), (25.0, 38.5), (-36.0, 21.0)):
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
