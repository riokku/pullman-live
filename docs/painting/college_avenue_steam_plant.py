# Builds the College Avenue Steam Plant for Pullman Live, remade from photos (decision 0124): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its plan from the
# aerial view, and its look from WSU's photo of it from the railway crossing to its south-west and from
# Robert Ashworth's five photos of 2002 and 2013 on Wikimedia Commons (decision 0230). It is
# the old coal-fired heart of campus, beside the railway at the foot of College Avenue:
#   - the red-brick boiler halls with tall many-paned windows and pale concrete copings;
#   - the tall boiler house at the south-west corner, clad in cream ribbed metal, its end walls stepped, and
#     the lower cream storey beside it;
#   - the round tile coal silo on its red brick room, held up on red steel legs against the west side, with
#     the red coal lift beside it;
#   - the tall white chimney at the south-east corner and the rusty steel stack in the middle;
#   - the lower brick wing to the south-east, the ranges to the north (the last one a grey metal shed), doors, roof units
#     and lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is built square in its
# own frame and turned 3.7 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I college_avenue_steam_plant.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "College Avenue Steam Plant" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/college_avenue_steam_plant.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'college_avenue_steam_plant'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 3.7 degrees ---------------
TURN = math.radians(3.7)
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
    'brick': ('brick', (0.4, 0.12, 0.065)),            # the orange-red brick
    'base': ('stone', (0.5, 0.48, 0.44)),              # the concrete base along the foot of the walls
    'cast': ('stone', (0.7, 0.68, 0.62)),              # the pale concrete copings and bands
    'tan': ('siding', (0.78, 0.64, 0.33)),             # the cream ribbed-metal cladding of the boiler house
    'metal': ('siding', (0.55, 0.57, 0.58)),           # the grey metal shed at the north end
    'metal_roof': ('siding', (0.6, 0.62, 0.63)),
    'tan_roof': ('flat_roof', (0.72, 0.6, 0.36)),      # and its roof, the same cream from above
    'white': ('trim', (0.82, 0.83, 0.82)),             # the pale window frames
    'white_roof': ('flat_roof', (0.62, 0.62, 0.6)),    # the pale flat roofs
    'unit': ('flat_roof', (0.5, 0.51, 0.52)),          # roof units
    'frame': ('iron', (0.13, 0.13, 0.14)),             # the chimney's cap, lamp posts
    'rust': ('iron', (0.34, 0.08, 0.04)),              # the red-painted steel: the silo's stand, pipes
    'silo': ('brick', (0.27, 0.13, 0.09)),             # the brown glazed tile of the coal silo
    'stack': ('trim', (0.93, 0.93, 0.9)),              # the white chimney
    'rusty': ('iron', (0.55, 0.2, 0.07)),              # the steel stack in the middle, rusted orange
    'door': ('trim', (0.42, 0.44, 0.45)),              # grey steel doors
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),      # rooms left dark at night
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}
RIBBED = {'tan', 'metal', 'metal_roof'}   # their ribs run up the wall or down the slope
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


def rect(u0, u1, v0, v1):
    """An anticlockwise box outline: its sides are south, east, north, west in that order."""
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def ground_of(side):
    return sum(ground_l(*side.at(side.L * k / 6)) for k in range(7)) / 7


def tall(side, s, w, z0, z1, bar=1.5):
    """A tall many-paned steel window, the kind the boiler halls have: its pale frame, its glass, a
    middle upright, glazing bars every `bar` metres and a concrete sill."""
    pane(side, s - w / 2 - 0.15, s + w / 2 + 0.15, z0 - 0.1, z1 + 0.15, 'white', 0.04)
    pane(side, s - w / 2, s + w / 2, z0, z1, lit(), 0.07)
    pane(side, s - 0.05, s + 0.05, z0, z1, 'white', 0.1)
    n = max(1, int((z1 - z0) / bar))
    for k in range(1, n):
        z = z0 + (z1 - z0) * k / n
        pane(side, s - w / 2, s + w / 2, z - 0.05, z + 0.05, 'white', 0.1)
    proud(side, s - w / 2 - 0.25, s + w / 2 + 0.25, z0 - 0.3, z0 - 0.08, 0.12, 'cast')


def tall_row(side, z0, z1, w=2.0, bay=4.0, s0=0.6, s1=None, bar=1.5, clear=0.6, skip=()):
    """A row of tall windows, one a bay, wherever the ground is low enough."""
    s1 = side.L - 0.6 if s1 is None else s1
    n = max(1, int((s1 - s0) // bay))
    pad = (s1 - s0 - n * bay) / 2
    for k in range(n):
        s = s0 + pad + bay * (k + 0.5)
        if any(a < s + w / 2 and s - w / 2 < b for a, b in skip):
            continue
        if g_at(side, s - w / 2, s + w / 2) + clear <= z0:
            tall(side, s, w, z0, z1, bar)


def coping(side, top):
    """The pale concrete coping along the top of a parapet."""
    band(side.a, side.b, top - 0.35, top + 0.05, 0.14, 'cast', ends=False)


def parapet_back(side, roof, top, mat='brick', thick=0.4):
    """The inner face of a parapet and the top across it. The map draws only front faces, so without
    this you would look through a parapet from behind, and between two halls you would see grass."""
    a, b = side.at(-0.05), side.at(side.L + 0.05)
    A, B = side.at(-0.05, -thick), side.at(side.L + 0.05, -thick)
    M.quad((*B, roof - 0.05), (*A, roof - 0.05), (*A, top), (*B, top), mat)
    M.quad((*a, top), (*b, top), (*B, top), (*A, top), 'cast')


def hall(poly, top, inside=(), parapet=0.6, roof='white_roof'):
    """A flat-roofed brick hall with a coping; returns its sides. The sides in `inside` stand against
    another hall: they are walled all the same, since the hall beside them may be lower or stop short."""
    sides = []
    for i in range(len(poly)):
        sd = Side(poly[i], poly[(i + 1) % len(poly)])
        sides.append(sd)
        brick_side(sd, top + parapet, base=i not in inside)
        coping(sd, top + parapet)
        parapet_back(sd, top, top + parapet + 0.05)
    M.poly([(x, y, top) for x, y in poly], roof)
    return sides


def cyl(cu, cv, r0, r1, z0, z1, mat, segs=12, top=None):
    """An upright round tower from z0 to z1, tapering from r0 to r1; `top` caps it in that material."""
    ring = [(math.cos(2 * math.pi * k / segs), math.sin(2 * math.pi * k / segs)) for k in range(segs)]
    for k in range(segs):
        (ca, sa), (cb, sb) = ring[k], ring[(k + 1) % segs]
        M.quad((cu + r0 * ca, cv + r0 * sa, z0), (cu + r0 * cb, cv + r0 * sb, z0),
               (cu + r1 * cb, cv + r1 * sb, z1), (cu + r1 * ca, cv + r1 * sa, z1), mat)
    if top:
        M.poly([(cu + r1 * c, cv + r1 * s, z1) for c, s in ring], top)


# ---- 1. the two-storey ranges to the north -----------------------------------------------------------
NORTH = rect(-10.0, 11.2, 28.0, 44.1)
SHED_EAVE, SHED_RIDGE = 11.6, 13.6     # a grey metal shed under one low gable, its west end wall in brick
NS = [Side(NORTH[i], NORTH[(i + 1) % 4]) for i in range(4)]
SM = (28.0 + 44.1) / 2


def gable_end(sd, mat):
    k = 5
    for j in range(k):
        s0, s1 = sd.L * j / k, sd.L * (j + 1) / k
        h = [SHED_RIDGE - abs(s - sd.L / 2) / (sd.L / 2) * (SHED_RIDGE - SHED_EAVE) for s in (s0, s1)]
        p0, p1 = sd.at(s0), sd.at(s1)
        pts = [(*p0, foot(p0)), (*p1, foot(p1)), (*p1, h[1])]
        if s0 < sd.L / 2 < s1:
            pts.append((*sd.at(sd.L / 2), SHED_RIDGE))
        M.poly(pts + [(*p0, h[0])], mat)


gable_end(NS[1], 'metal')
gable_end(NS[3], 'brick')
for i in (0, 2):
    a, b = NS[i].a, NS[i].b
    for j in range(4):
        p, q = a.lerp(b, j / 4), a.lerp(b, (j + 1) / 4)
        M.quad((*p, foot(p)), (*q, foot(q)), (*q, SHED_EAVE), (*p, SHED_EAVE), 'metal')
O = 0.35                                # its eaves
drop = O * (SHED_RIDGE - SHED_EAVE) / (SM - 28.0)
U0, U1, V0, V1, E = -10.0 - O, 11.2 + O, 28.0 - O, 44.1 + O, SHED_EAVE - drop
M.quad((U0, V0, E), (U1, V0, E), (U1, SM, SHED_RIDGE), (U0, SM, SHED_RIDGE), 'metal_roof')
M.quad((U0, SM, SHED_RIDGE), (U1, SM, SHED_RIDGE), (U1, V1, E), (U0, V1, E), 'metal_roof')
M.quad((U1, V0, E - 0.02), (U0, V0, E - 0.02), (U0, SM, SHED_RIDGE - 0.02), (U1, SM, SHED_RIDGE - 0.02), 'metal')
M.quad((U1, SM, SHED_RIDGE - 0.02), (U0, SM, SHED_RIDGE - 0.02), (U0, V1, E - 0.02), (U1, V1, E - 0.02), 'metal')
sd = NS[3]                              # the west end: tall glazed doors and a round vent over them
for s in (4.2, 8.05, 11.9):
    g = ground_l(*sd.at(s))
    pane(sd, s - 1.45, s + 1.45, g, g + 4.6, 'white', 0.04)
    for a in range(3):
        for b in range(4):
            pane(sd, s - 1.3 + a * 0.9, s - 0.5 + a * 0.9, g + 0.15 + b * 1.1, g + 1.1 + b * 1.1, lit(), 0.07)
c, z = sd.at(sd.L / 2, 0.08), 10.6
M.poly([(c.x, c.y - 0.55 * math.cos(math.pi * k / 4), z + 0.55 * math.sin(math.pi * k / 4)) for k in range(8)], 'frame')
sd = NS[1]                              # louvres in the metal end
for s in (4.0, 12.0):
    pane(sd, s - 0.7, s + 0.7, SHED_EAVE - 2.0, SHED_EAVE - 0.8, 'white', 0.05)

MID = [(-12.3, 9.2), (11.3, 9.2), (11.3, 28.0), (-12.3, 28.0)]
MS = hall(MID, 10.6, inside=(0,))
for i in (1, 3):
    sd = MS[i]
    g = ground_of(sd)
    tall_row(sd, g + 1.4, min(g + 7.6, 9.6), w=2.2, bay=4.2, bar=1.3)

# ---- 2. the boiler halls: the 16 m strip, the tall hall and the blocks south of it ------------------------
STRIP = rect(-12.3, 15.6, -0.8, 9.2)
SS = hall(STRIP, 16.5, inside=(0,))
for i in (1, 3):
    sd = SS[i]
    g = ground_of(sd)
    tall_row(sd, g + 2.0, 14.6, w=2.2, bay=3.6, bar=1.4)
# its north side shows above the middle range's roof: clerestory windows
sd = SS[2]
tall_row(sd, 11.8, 15.2, w=2.0, bay=3.6, s0=0.6, s1=sd.L - 0.6, bar=1.2, clear=-99)

HALL = rect(-11.6, 15.5, -9.5, -0.8)
HS = hall(HALL, 22.5, inside=())
for i, low in ((0, 16.8), (1, -99), (2, 16.8), (3, -99)):
    sd = HS[i]
    g = ground_of(sd)
    if low > 0:
        tall_row(sd, low + 1.0, 21.0, w=2.0, bay=3.6, bar=1.3, clear=-99, skip=((5.6, 17.6),) if i == 0 else ())
    else:
        tall_row(sd, max(g + 2.0, 7.0) if i == 3 else g + 2.0, 20.6, w=2.0, bay=3.6, bar=1.5)
    proud(sd, 0, sd.L, 16.4, 16.7, 0.1, 'cast')

WEST = rect(-11.6, -5.0, -20.5, -9.5)
WS = hall(WEST, 16.5, inside=(0, 1, 2))
sd = WS[3]   # its west side, with the tall windows in the photo
g = ground_of(sd)
tall_row(sd, g + 3.6, 14.4, w=2.0, bay=4.2, s0=0.9, bar=1.5)
for z in (g + 7.0, g + 10.6):                # the cream bars across them
    for s in (3.55, 7.75):
        proud(sd, s - 1.15, s + 1.15, z, z + 0.3, 0.12, 'cast')
proud(sd, 0, sd.L, g - 0.6, g + 2.8, 0.05, 'base')   # its deep concrete foot
proud(sd, 0, sd.L, 15.0, 15.3, 0.12, 'cast')

MIDB = rect(-5.0, 5.0, -20.5, -9.5)     # the cream storey over the middle of the halls, a strip of windows under its roof
MB = hall(MIDB, 16.0, parapet=0.0)
for i in range(4):
    sd = Side(MIDB[i], MIDB[(i + 1) % 4])
    M.quad((*sd.a, 16.0), (*sd.b, 16.0), (*sd.b, 22.9), (*sd.a, 22.9), 'tan')
    parapet_back(sd, 22.5, 22.95, 'tan', 0.25)
    if i in (1, 3):
        for s in (1.9, 4.3, 6.7, 9.1):
            pane(sd, s - 1.0, s + 1.0, 20.7, 21.9, 'frame', 0.04)
            pane(sd, s - 0.9, s + 0.9, 20.8, 21.8, lit(), 0.07)
M.poly([(x, y, 22.5) for x, y in MIDB], 'tan_roof')
# the round steel stack over it, rusted orange
cyl(1.0, -14.0, 0.95, 0.95, 22.4, 33.0, 'rusty', segs=12)
cyl(1.0, -14.0, 1.05, 1.05, 32.6, 33.1, 'rust', segs=12, top='frame')
cyl(1.0, -14.0, 1.6, 1.6, 22.5, 22.9, 'rust', segs=12, top='rust')

EAST = rect(5.0, 15.5, -20.0, -9.5)
ES = hall(EAST, 16.5, inside=(2, 3))
sd = ES[1]
tall_row(sd, ground_of(sd) + 2.0, 14.6, w=2.0, bay=3.4, bar=1.4)

# ---- 3. the tall cream-clad boiler house, its end walls stepped ---------------------------------------------
TU0, TU1, TV0, TV1 = -11.5, 4.5, -30.5, -20.5
SPLIT, EAVE, RIDGE = 10.6, 22.2, 24.0
TS = [Side(*e) for e in (((TU0, TV0), (TU1, TV0)), ((TU1, TV0), (TU1, TV1)), ((TU1, TV1), (TU0, TV1)), ((TU0, TV1), (TU0, TV0)))]
for i, sd in enumerate(TS):
    if i == 2:          # its north side stands against the blocks behind it, up to their roofs
        M.quad((*sd.a, SPLIT), (*sd.b, SPLIT), (*sd.b, EAVE + 0.6), (*sd.a, EAVE + 0.6), 'tan')
        coping(sd, EAVE + 0.6)
        parapet_back(sd, EAVE, EAVE + 0.65, 'tan')
        continue
    if i == 1:          # its east side: the lower wing covers the brick part
        M.quad((*sd.a, SPLIT - 1), (*sd.b, SPLIT - 1), (*sd.b, EAVE), (*sd.a, EAVE), 'tan')
    else:
        brick_side(sd, SPLIT)
        M.quad((*sd.a, SPLIT), (*sd.b, SPLIT), (*sd.b, EAVE), (*sd.a, EAVE), 'tan')
        proud(sd, 0, sd.L, SPLIT - 0.2, SPLIT + 0.2, 0.14, 'cast')
    if i == 0:
        coping(sd, EAVE + 0.6)
        M.quad((*sd.a, EAVE), (*sd.b, EAVE), (*sd.b, EAVE + 0.6), (*sd.a, EAVE + 0.6), 'tan')
        parapet_back(sd, EAVE, EAVE + 0.65, 'tan')
STEPS = [(0.0, EAVE + 0.6), (1.6, EAVE + 1.5), (3.4, RIDGE + 0.6)]   # the stepped end walls: (from the corner, height)


def stepped_end(sd):
    """The stepped top of an end wall over its eaves, and a coping on each step."""
    L, n = sd.L, len(STEPS)
    pts = [(0.0, EAVE)]
    for k, (d, z) in enumerate(STEPS):
        pts += [(d, z), (STEPS[k + 1][0] if k + 1 < n else L - d, z)]
    for k in range(n - 2, -1, -1):
        d, z = STEPS[k]
        pts += [(L - STEPS[k + 1][0], z), (L - d, z)]
    pts.append((L, EAVE))
    M.poly([(*sd.at(s), z) for s, z in reversed(pts)], 'tan')
    M.poly([(*sd.at(s, -0.3), z) for s, z in pts], 'tan')          # its back, seen over the roof
    for (s0, z0), (s1, z1) in zip(pts, pts[1:]):                    # and its thickness: the top and side of each step
        A, B, C, D = sd.at(s0), sd.at(s1), sd.at(s1, -0.3), sd.at(s0, -0.3)
        M.quad((*A, z0 + 0.05), (*B, z1 + 0.05), (*C, z1 + 0.05), (*D, z0 + 0.05), 'cast')
    for k, (d, z) in enumerate(STEPS):
        if k + 1 < n:
            nd = STEPS[k + 1][0]
            proud(sd, d - 0.1, nd + 0.1, z - 0.3, z + 0.05, 0.14, 'cast')
            proud(sd, L - nd - 0.1, L - d + 0.1, z - 0.3, z + 0.05, 0.14, 'cast')
        else:
            proud(sd, d - 0.1, L - d + 0.1, z - 0.3, z + 0.05, 0.14, 'cast')


stepped_end(TS[1])
stepped_end(TS[3])
TM = (TV0 + TV1) / 2     # its low roof, ridge east and west, hidden behind the stepped ends
M.quad((TU0, TV0, EAVE), (TU1, TV0, EAVE), (TU1, TM, RIDGE), (TU0, TM, RIDGE), 'tan_roof')
M.quad((TU0, TM, RIDGE), (TU1, TM, RIDGE), (TU1, TV1, EAVE), (TU0, TV1, EAVE), 'tan_roof')
# windows: two rows in the brick part, a small window high in each end
for i in (0, 3):
    sd = TS[i]
    g = ground_of(sd)
    tall_row(sd, g + 1.3, g + 4.0, w=2.0, bay=3.6, bar=1.0, skip=((1.0, 4.0),) if i == 0 else ())
    if i == 0:                                      # the door the walk from College Avenue leads to
        d = ground_l(*sd.at(2.6)) + 0.1
        pane(sd, 1.4, 3.8, d - 0.6, d + 3.2, 'white', 0.05)
        for q in (1.55, 2.65):
            pane(sd, q, q + 1.0, d, d + 2.2, 'door', 0.08)
            pane(sd, q, q + 1.0, d + 2.35, d + 3.05, lit(), 0.08)
            pane(sd, q + 0.15, q + 0.85, d + 1.1, d + 2.0, 'glass', 0.1)
    tall_row(sd, max(g + 5.2, 5.4), SPLIT - 0.9, w=2.0, bay=3.6, bar=1.2, clear=-99)
for sd in (TS[1], TS[3]):
    window_s = sd.L / 2
    pane(sd, window_s - 0.6, window_s + 0.6, 19.6, 21.0, 'white', 0.04)
    pane(sd, window_s - 0.5, window_s + 0.5, 19.7, 20.9, lit(), 0.07)

# ---- 4. the lower brick wing to the south-east ---------------------------------------------------------------
LOWW = [(4.5, -30.5), (18.0, -30.5), (18.0, -20.0), (4.5, -20.0)]
LS = hall(LOWW, 10.6, inside=(3,))
for i in (0, 1):
    sd = LS[i]
    g = ground_of(sd)
    tall_row(sd, g + 1.3, g + 3.9, w=2.0, bay=3.4, bar=1.0)
    tall_row(sd, max(g + 5.2, 5.6), 9.6, w=2.0, bay=3.4, bar=1.1, clear=-99)
    proud(sd, 0, sd.L, max(g + 4.6, 5.0), max(g + 4.9, 5.3), 0.1, 'cast')
sd = LS[2]   # its north side: only above the east block's foot it shows, so no windows

# ---- 5. the tall white chimney at the south-east corner, on its base ------------------------------------------
CU, CV = 17.0, -16.6
g = ground_l(CU, CV)
M.box(15.3, 19.0, -18.6, -14.6, g - 0.6, g + 2.0, 'brick', skip=('B',))
M.box(15.1, 19.2, -18.8, -14.4, g + 2.0, g + 3.0, 'stack')
cyl(CU, CV, 1.95, 1.5, g + 3.0, 45.4, 'stack', segs=16)
cyl(CU, CV, 1.56, 1.52, 45.4, 47.2, 'frame', segs=16, top='frame')
# the flue from the hall to it
M.box(15.5, 16.0, -17.2, -15.9, 18.0, 19.6, 'rust', skip=())

# ---- 6. the round tile coal silo on its red steel stand ------------------------------------------------------
SU0, SU1, SV0, SV1 = -21.0, -11.9, -8.2, -1.8
ROOM, TOP = 5.2, 9.0                       # the brick room it stands on, held up on steel legs over the coal yard
M.box(SU0, SU1, SV0, SV1, ROOM, TOP, 'brick')
M.box(SU0 - 0.15, SU1, SV0 - 0.15, SV1 + 0.15, TOP - 0.25, TOP + 0.05, 'rust')
M.box(SU0 - 0.1, SU1, SV0 - 0.1, SV1 + 0.1, ROOM - 0.35, ROOM + 0.05, 'rust')
for u in (SU0 + 0.2, (SU0 + SU1) / 2, SU1 - 0.3):
    for v in (SV0 + 0.2, SV1 - 0.2):
        g = ground_l(u, v)
        M.box(u - 0.18, u + 0.18, v - 0.18, v + 0.18, g - 0.5, ROOM - 0.3, 'rust', skip=('B',))
        M.box(u - 0.4, u + 0.4, v - 0.4, v + 0.4, g - 0.5, g + 0.25, 'base', skip=('B',))
for i, s in ((0, 6.6), (3, 3.2)):          # its little window and its cream door
    sd = Side(*[((SU0, SV0), (SU1, SV0)), None, None, ((SU0, SV1), (SU0, SV0))][i])
    if i == 0:
        pane(sd, s - 0.55, s + 0.55, ROOM + 1.5, ROOM + 2.7, 'white', 0.04)
        pane(sd, s - 0.45, s + 0.45, ROOM + 1.6, ROOM + 2.6, lit(), 0.07)
    else:
        pane(sd, s - 0.6, s + 0.6, ROOM + 0.4, ROOM + 2.6, 'tan', 0.04)
QU, QV, QR = -16.7, -5.0, 3.15
cyl(QU, QV, QR, QR, TOP, 25.0, 'silo', segs=18, top='frame')
for z in (17.6, 24.8):                                                      # its steel hoops
    cyl(QU, QV, QR + 0.06, QR + 0.06, z, z + 0.25, 'frame', segs=18)
# the red coal lift between the silo and the hall, with its platform and head
M.box(-13.3, -12.3, -5.6, -4.4, TOP, 28.0, 'rust')
M.box(-14.4, -11.7, -6.3, -3.7, 26.6, 26.8, 'frame')
for u, v in ((-14.3, -6.2), (-11.8, -6.2), (-14.3, -3.8), (-11.8, -3.8)):
    M.box(u - 0.05, u + 0.05, v - 0.05, v + 0.05, 26.8, 27.9, 'frame', skip=('B',))
for v in (-6.2, -3.8):
    M.box(-14.3, -11.8, v - 0.04, v + 0.04, 27.8, 27.9, 'frame')
M.box(-14.9, -13.2, -5.3, -4.7, 25.2, 26.4, 'rust')                        # its chute into the silo
for v in (-9.4, -8.9):
    g = ground_l(-11.8, v)
    M.box(-11.95, -11.7, v - 0.12, v + 0.12, g - 0.3, 21.8, 'rust', skip=('B',))

# ---- 7. doors, roof units and lamps ----------------------------------------------------------------------------
for sd, s in ((LS[0], LS[0].L * 0.65), (MS[3], MS[3].L * 0.5)):
    g = ground_l(*sd.at(s))
    pane(sd, s - 1.9, s + 1.9, g, g + 3.6, 'door', 0.06)
    a, b = sd.at(s - 2.3, 0.0), sd.at(s + 2.3, 1.2)
    M.box(min(a.x, b.x), max(a.x, b.x), min(a.y, b.y), max(a.y, b.y), g + 3.8, g + 4.1, 'cast')
for u0, u1, v0, v1, z, h in ((-6.0, -1.0, 14.0, 18.0, 10.6, 1.4), (4.0, 8.0, 20.0, 24.0, 10.6, 1.4),
                              (6.0, 10.0, -8.0, -4.0, 22.5, 1.6), (8.0, 12.0, -27.0, -23.0, 10.6, 1.3)):
    M.box(u0, u1, v0, v1, z, z + h, 'unit', skip=('B',))
for p in ((-15.0, -14.0), (-15.0, 14.0), (6.0, -33.5), (20.5, -24.0)):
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
        l[uvl].uv = (p.dot(ty) / 3.4, p.dot(tx) / 3.4) if keys[f.material_index] in RIBBED else (p.dot(tx) / tw, p.dot(ty) / th)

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
