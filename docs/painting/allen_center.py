# Builds the Paul G. Allen Center for Global Animal Health for Pullman Live, remade from photos
# (decision 0115): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos of it. It is the College of Veterinary Medicine's research centre on the south-east
# of campus, with the animal disease laboratory (WADDL) joined to its south-west:
#   - tall blocks of orange-red brick with narrow full-height slits of glass: the main laboratory
#     wing, set at an angle about 22 degrees west of north, rising to about 24 m, and the WADDL
#     block on the west at about 21 m;
#   - a four-floor brick front block on the north, with a glass bay over its entrance and a dark
#     canopy carrying the words PAUL G. ALLEN CENTER FOR GLOBAL ANIMAL HEALTH;
#   - a glass link where the front block meets the main wing;
#   - WADDL's glass box over a set-back glass lobby, facing south to Olympia Avenue, and a low
#     brick wing with a grey-panelled upper part beside it;
#   - white exhaust stacks and a plant room on the main wing's roof.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map,
# apart from the main wing, which is built along its own angle.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I allen_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Allen Center for Global Animal Health" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/allen_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'allen_center'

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
    'brick': ('brick', (0.3, 0.085, 0.05)),           # the orange-red brick
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot
    'panel': ('siding', (0.5, 0.52, 0.54)),           # the grey panels on the low wing
    'coping': ('trim', (0.6, 0.6, 0.6)),              # the grey metal capping
    'frame': ('trim', (0.2, 0.21, 0.23)),             # window frames and mullions
    'white': ('trim', (0.82, 0.83, 0.83)),            # the glass box's white edge
    'canopy': ('trim', (0.16, 0.17, 0.19)),           # the dark entrance canopy
    'soffit': ('trim', (0.62, 0.63, 0.64)),           # the canopy's and the box's undersides
    'roof': ('flat_roof', (0.5, 0.5, 0.49)),          # the flat roofs
    'plant': ('flat_roof', (0.3, 0.31, 0.32)),        # the plant room
    'stack': ('trim', (0.88, 0.88, 0.86)),            # the white exhaust stacks
    'post': ('iron', (0.1, 0.1, 0.11)),               # lamp posts
    'crimson': ('trim', (0.35, 0.02, 0.05)),          # the crimson sign by the walk
    'letters': ('trim', (0.85, 0.84, 0.8)),           # the silver letters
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
U_ = Vector((-0.375, 0.927))     # the main wing's long axis, about 22 degrees west of north
N_ = Vector((0.927, 0.375))      # and across it, to the east


def st(s, t):
    p = U_ * s + N_ * t
    return (round(p.x, 3), round(p.y, 3))


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


def ccw(pts):
    return pts if area(pts) > 0 else list(reversed(pts))


WEST = ccw([(-41.4, -37.5), (-30.0, -37.6), (-30.0, 14.1), (-40.1, 14.1)])           # WADDL's tall block
MID = ccw([(-36.0, -40.4), (-14.2, -40.5), (-14.1, 6.7), (-16.2, 6.8), (-16.0, 14.2), (-30.0, 14.1),
           (-30.0, -37.6), (-36.0, -37.6)])
BOX = (-36.0, -16.3, -48.0, -40.4)        # WADDL's glass box, facing Olympia Avenue
LOW = ccw([(-14.2, -40.5), (13.8, -41.9), (14.35, -24.15), (7.7, -7.4), (-14.3, -6.9)])
RAISED = (-4.5, 14.0, -37.5, -22.0)       # the low wing's grey-panelled upper part
TALL = ccw([st(*p) for p in ((-31.2, 11.5), (-31.15, 24.4), (-27.1, 24.4), (-27.1, 27.0), (32.1, 27.0),
                             (32.1, 23.5), (36.0, 23.5), (36.0, 11.5))])
LOWB = ccw([st(*p) for p in ((-27.8, 4.3), (-27.9, 11.5), (36.0, 11.5), (35.8, 6.5), (26.7, 4.6))])
EAST = ccw([st(*p) for p in ((-27.1, 27.0), (-19.0, 27.0), (-17.1, 38.0), (24.7, 31.4), (24.7, 27.0))])
NORTH = ccw([(-26.16, 25.41), (-5.76, 26.51), (-7.36, 35.61), (-8.16, 41.61), (-28.06, 38.51)])

H_WEST, H_MID, H_BOX, H_LOW, H_RAISED = 21.3, 16.4, 16.8, 6.0, 9.9
H_TALL, H_LOWB, H_EAST, H_NORTH = 24.2, 17.4, 6.0, 17.1
NORTH_FLOORS = [0.3, 4.5, 8.6, 12.7]
BOX_BASE = 5.0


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


def win(side, s0, s1, z0, z1, out=0.05, mat=None):
    """A window: a dark frame and its glass."""
    fa, fb = side.at(s0 - 0.1, out - 0.02), side.at(s1 + 0.1, out - 0.02)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, out), side.at(s1, out)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())


def capping(side, z_top, z_roof):
    """The parapet's grey metal capping and its inner face."""
    a, b = side.at(-0.06, 0.06), side.at(side.L + 0.06, 0.06)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.25), (*b, z_top - 0.25), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), 'brick')


def concrete_foot(sd, s0=0.0, s1=None):
    s1 = sd.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 8.0)))
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        p, q = sd.at(a, 0.06), sd.at(b, 0.06)
        gp, gq = ground(*sd.at(a)), ground(*sd.at(b))
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, gq + 0.45), (*p, gp + 0.45), 'concrete')


def curtain(sd, s0, s1, z0, z1, floors, pw=1.6, out=0.08, frame='frame'):
    """A glass curtain wall: glass panes between mullions, with a band at each floor."""
    n = max(1, round((s1 - s0) / pw))
    zs = [z0] + [f for f in floors if z0 + 0.5 < f < z1 - 0.5] + [z1]
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        for za, zb in zip(zs, zs[1:]):
            pa, pb = sd.at(a, out), sd.at(b, out)
            M.quad((*pa, za), (*pb, za), (*pb, zb), (*pa, zb), lit())
    for k in range(n + 1):     # the mullions
        s = s0 + (s1 - s0) * k / n
        w = 0.14 if 0 < k < n else 0.3
        pa, pb = sd.at(s - w / 2, out + 0.06), sd.at(s + w / 2, out + 0.06)
        M.quad((*pa, z0), (*pb, z0), (*pb, z1), (*pa, z1), frame)
    for z in zs:              # the floor bands and the head and sill
        pa, pb = sd.at(s0, out + 0.06), sd.at(s1, out + 0.06)
        h = 0.18 if z0 < z < z1 else 0.3
        M.quad((*pa, z - h / 2), (*pb, z - h / 2), (*pb, z + h / 2), (*pa, z + h / 2), frame)


def slits(sd, z0f, z1, s0=1.0, s1=None, pitch=4.2, w=0.7, pair=False, out=0.05):
    """The narrow full-height slits of glass in the tall brick walls, singly or in pairs."""
    s1 = sd.L - 1.0 if s1 is None else s1
    if s1 - s0 < 1.5:
        return
    n = max(1, round((s1 - s0) / pitch))
    for k in range(n):
        m = s0 + (s1 - s0) * (k + 0.5) / n
        z0 = max(z0f(sd.at(m)) + 1.1, 0.8)
        if z1 - z0 < 3.0:
            continue
        for d in ((-0.6, 0.6) if pair else (0.0,)):
            win(sd, m + d - w / 2, m + d + w / 2, z0, z1, out)


def block(pts, top, z_base=None, parapet=0.4, skip_sides=()):
    """A brick block: walls from the ground (or z_base) up, a capped parapet, a flat roof and a
    concrete foot. Returns its sides."""
    sides = [Side(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    for i, sd in enumerate(sides):
        if i in skip_sides:
            continue
        piece_wall(sd, (lambda p: z_base) if z_base is not None else foot, top + parapet, 'brick')
        capping(sd, top + parapet, top)
        if z_base is None:
            concrete_foot(sd)
    flat(pts, top, 'roof')
    return sides


# ---- 2. the tall brick blocks: the main wing and WADDL's west block ----------------------------------
tall = block(TALL, H_TALL)
for sd in tall:
    if sd.L < 4:
        continue
    if abs(sd.t.dot(U_)) > 0.9 and sd.n.dot(N_) < 0:      # the west side, above the west band
        slits(sd, lambda p: H_LOWB + 0.6 if Vector(p).dot(U_) > -27.5 else foot(p), H_TALL - 1.6, pitch=5.0, pair=True)
    elif abs(sd.t.dot(U_)) > 0.9 and sd.n.dot(N_) > 0:    # the east side, above the east strip
        slits(sd, lambda p: H_EAST + 0.6 if Vector(p).dot(U_) < 25.0 else foot(p), H_TALL - 1.6, pitch=5.0, pair=True)
    else:
        slits(sd, foot, H_TALL - 1.6, pitch=3.6)

west = block(WEST, H_WEST)
for sd in west:
    if abs(sd.t.x) > 0.9 and sd.n.y > 0:          # the north end: a tall glass slot and slits
        slits(sd, foot, H_WEST - 1.6, pitch=3.2)
    elif abs(sd.t.y) > 0.9 and sd.n.x < 0:         # the long west side
        slits(sd, foot, H_WEST - 1.6, pitch=6.5, pair=True)
    elif abs(sd.t.x) > 0.9 and sd.n.y < 0:         # the south end, beside the glass box
        slits(sd, foot, H_WEST - 1.6, s0=1.5, s1=sd.L - 1.5, pitch=4.0)
    else:                                         # above the middle block
        slits(sd, lambda p: H_MID + 0.4, H_WEST - 1.6, pitch=4.0)

# ---- 3. the middle block and WADDL's glass box over its lobby ------------------------------------------
mid = block(MID, H_MID)
for sd in mid:
    c = (sd.a + sd.b) / 2
    if sd.L < 3:
        continue
    if abs(sd.t.x) > 0.9 and sd.n.y > 0 and c.x > -31:     # the north side, to the courtyard
        for zf in (0.3, 4.4, 8.4, 12.4):
            nb = max(1, round(sd.L / 3.2))
            for k in range(nb):
                m = sd.L * (k + 0.5) / nb
                win(sd, m - 0.7, m + 0.7, max(zf + 1.0, ground(*sd.at(m)) + 0.9), zf + 3.2)
    elif abs(sd.t.y) > 0.9 and sd.n.x > 0 and c.y > -6:     # the east side above the low wing
        slits(sd, foot, H_MID - 1.4, pitch=3.5)
    elif abs(sd.t.y) > 0.9 and sd.n.x > 0:
        slits(sd, lambda p: H_LOW + 0.5, H_MID - 1.4, pitch=3.5)

x0, x1, y0, y1 = BOX
LOBBY_IN = 2.6
# the glass box: glass on its three free sides above BOX_BASE, a white edge, a pale underside
bs = [Side((x0, y0), (x1, y0)), Side((x1, y0), (x1, y1)), Side((x0, y1), (x0, y0))]
for sd in bs:
    curtain(sd, 0.0, sd.L, BOX_BASE + 0.3, H_BOX - 0.5, [9.0, 12.9], pw=2.45, out=0.0, frame='white')
    band(sd.a, sd.b, H_BOX - 0.5, H_BOX + 0.2, 0.12, 'white')
    band(sd.a, sd.b, BOX_BASE - 0.3, BOX_BASE + 0.3, 0.12, 'white')
M.poly([(x0, y0, H_BOX), (x1, y0, H_BOX), (x1, y1, H_BOX), (x0, y1, H_BOX)], 'roof')
yi = y0 + LOBBY_IN
M.poly([(x0, yi, BOX_BASE - 0.3), (x1, yi, BOX_BASE - 0.3), (x1, y0, BOX_BASE - 0.3), (x0, y0, BOX_BASE - 0.3)][::-1], 'soffit')
lob = Side((x0 + 3.0, yi), (x1 - 0.8, yi))       # the set-back glass lobby under it
g = ground(*lob.at(lob.L / 2))
curtain(lob, 0.0, lob.L, g + 0.05, BOX_BASE - 0.3, [], pw=2.2, out=0.0)
M.quad((*lob.at(lob.L / 2 - 1.6, 0.12), g), (*lob.at(lob.L / 2 + 1.6, 0.12), g),
       (*lob.at(lob.L / 2 + 1.6, 0.12), g + 2.6), (*lob.at(lob.L / 2 - 1.6, 0.12), g + 2.6), 'door')
M.box(x0, x0 + 3.0, y0 + 0.3, yi, foot((x0, y0)), BOX_BASE - 0.3, 'brick', skip=('T', 'B'))   # brick pier
for x in (x1 - 0.8, (x0 + x1) / 2 + 1.5):         # slim columns
    M.box(x - 0.2, x + 0.2, y0 + 0.5, y0 + 0.9, foot((x, y0)), BOX_BASE - 0.3, 'white', skip=('T', 'B'))
for sd in (Side((x1, yi), (x1, y1)),):            # the lobby's east end
    curtain(sd, 0.0, sd.L, g + 0.05, BOX_BASE - 0.3, [], pw=2.2, out=-0.8)

# ---- 4. the low wing and its grey-panelled upper part ------------------------------------------------
low = block(LOW, H_LOW, parapet=0.5)
for sd in low:
    if sd.L < 5:
        continue
    c = (sd.a + sd.b) / 2
    if abs(sd.t.x) > 0.9 and sd.n.y < 0:          # the south front: tall windows in pairs
        nb = max(1, round(sd.L / 3.0))
        for k in range(nb):
            m = sd.L * (k + 0.5) / nb
            g = ground(*sd.at(m))
            win(sd, m - 0.55, m + 0.55, g + 0.9, H_LOW - 1.0)
    elif abs(sd.t.x) > 0.9 and sd.n.y > 0:        # the north side, to the courtyard
        nb = max(1, round(sd.L / 3.4))
        for k in range(nb):
            m = sd.L * (k + 0.5) / nb
            win(sd, m - 0.8, m + 0.8, ground(*sd.at(m)) + 1.0, H_LOW - 1.2)
    else:
        nb = max(1, round(sd.L / 4.0))
        for k in range(nb):
            m = sd.L * (k + 0.5) / nb
            win(sd, m - 0.8, m + 0.8, ground(*sd.at(m)) + 1.0, H_LOW - 1.2)

x0, x1, y0, y1 = RAISED
rs = [Side((x0, y0), (x1, y0)), Side((x1, y0), (x1, y1)), Side((x1, y1), (x0, y1)), Side((x0, y1), (x0, y0))]
for sd in rs:
    wall(sd.a, sd.b, H_LOW, H_RAISED, 'panel')
    capping(sd, H_RAISED + 0.3, H_RAISED)
    if sd.L > 8:      # the band of glass along the grey panels
        curtain(sd, 1.2, sd.L - 1.2, H_LOW + 1.0, H_RAISED - 0.9, [], pw=2.0, out=0.06)
M.poly([(x0, y0, H_RAISED), (x1, y0, H_RAISED), (x1, y1, H_RAISED), (x0, y1, H_RAISED)], 'roof')

# ---- 5. the west band and the east strip of the main wing ---------------------------------------------
lowb = block(LOWB, H_LOWB)
for sd in lowb:
    c = (sd.a + sd.b) / 2
    if sd.L < 4:
        continue
    if abs(sd.t.dot(U_)) > 0.9:                   # the long west side: windows above the low wing
        for zf in (0.3, 4.6, 8.8, 13.0):
            nb = max(1, round(sd.L / 3.6))
            for k in range(nb):
                m = sd.L * (k + 0.5) / nb
                g = ground(*sd.at(m))
                lowest = H_LOW + 0.8 if c.y < 0 and sd.at(m).y < -6.5 else g + 0.9
                if zf + 1.0 < lowest:
                    continue
                win(sd, m - 0.65, m + 0.65, zf + 1.0, zf + 3.2)
    elif sd.n.dot(U_) > 0.5:                      # the north end: the glass link
        g = max(ground(*sd.a), ground(*sd.b))
        curtain(sd, 0.2, sd.L - 0.2, g + 0.05, H_LOWB - 0.2, NORTH_FLOORS[1:] + [16.0], pw=1.5)
        M.quad((*sd.at(sd.L / 2 - 1.4, 0.2), g), (*sd.at(sd.L / 2 + 1.4, 0.2), g),
               (*sd.at(sd.L / 2 + 1.4, 0.2), g + 2.5), (*sd.at(sd.L / 2 - 1.4, 0.2), g + 2.5), 'door')

east = block(EAST, H_EAST, parapet=0.5)
for sd in east:
    if sd.L < 5 or sd.n.dot(N_) < -0.5:
        continue
    nb = max(1, round(sd.L / 3.6))
    for k in range(nb):
        m = sd.L * (k + 0.5) / nb
        g = ground(*sd.at(m))
        if H_EAST - 1.1 - (g + 0.9) > 1.2:
            win(sd, m - 0.7, m + 0.7, g + 0.9, H_EAST - 1.1)
eside = max(east, key=lambda sd: sd.L if sd.n.dot(N_) > 0.5 else 0)   # the dark canopy on the east front
cm = eside.L * 0.3
gc = ground(*eside.at(cm))
a, b = eside.at(cm - 3.5), eside.at(cm + 3.5)
A, B = eside.at(cm - 3.5, 3.0), eside.at(cm + 3.5, 3.0)
M.quad((*a, gc + 3.6), (*b, gc + 3.6), (*B, gc + 3.6), (*A, gc + 3.6), 'soffit')
M.quad((*A, gc + 4.1), (*B, gc + 4.1), (*b, gc + 4.1), (*a, gc + 4.1), 'canopy')
wall(A, B, gc + 3.6, gc + 4.1, 'canopy')
wall(a, A, gc + 3.6, gc + 4.1, 'canopy')
wall(B, b, gc + 3.6, gc + 4.1, 'canopy')
win(eside, cm - 2.5, cm + 2.5, gc + 0.05, gc + 3.3, 0.08, 'door')

# ---- 6. the north front block: its glass bay, the entrance and its canopy of letters -------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '.XX..'],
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


def text_width(text, U):
    return sum((3 if ch == '.' else 6) * U for ch in text) - U


def letters(side, s_mid, out, z_mid, text, U, mat='letters'):
    """Block letters on a wall, centred at s_mid."""
    st_ = s_mid - text_width(text, U) / 2
    zt = z_mid + 3.5 * U
    for ch in text:
        if ch != ' ':
            for q0, q1, r0, r1 in glyph_rects(ch):
                p0, p1 = side.at(st_ + q0 * U, out), side.at(st_ + q1 * U, out)
                M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), mat)
        st_ += (3 if ch == '.' else 6) * U


def letters_up(side, s_at, out, z0, text, U, mat='letters'):
    """Block letters reading upwards (the sign's words turned on their side), starting at z0."""
    zc = z0
    for ch in text:
        if ch != ' ':
            for q0, q1, r0, r1 in glyph_rects(ch):
                # the letter's left-right runs up the sign; its top points to the sign's left
                za, zb = zc + q0 * U, zc + q1 * U
                sa, sb = s_at - (3.5 - r0) * U, s_at - (3.5 - r1) * U
                p0, p1 = side.at(sa, out), side.at(sb, out)
                M.quad((*p0, za), (*p1, za), (*p1, zb), (*p0, zb), mat)
        zc += 6 * U


north = block(NORTH, H_NORTH, parapet=0.6)
for sd in north:
    c = (sd.a + sd.b) / 2
    if sd.L < 3:
        continue
    if sd.n.y > 0.9:                              # the north front
        front = sd
        g = ground(*sd.at(sd.L / 2))
        bay0, bay1 = 5.4, 14.0
        curtain(sd, bay0, bay1, g + 0.05, H_NORTH - 1.4, NORTH_FLOORS[1:], pw=1.45, out=0.1)
        for zf in NORTH_FLOORS:                   # windows in the brick each side
            for m in (2.4, 16.6, 18.6):
                if zf + 1.0 > g + 0.8:
                    win(sd, m - 0.5, m + 0.5, zf + 1.0, zf + 3.4)
        slits(sd, foot, H_NORTH - 1.4, s0=sd.L - 0.6, s1=sd.L - 0.1, pitch=1.0, w=0.5)
    elif sd.n.x < -0.9:                           # the west end
        for zf in NORTH_FLOORS:
            nb = max(1, round(sd.L / 4.0))
            for k in range(nb):
                m = sd.L * (k + 0.5) / nb
                win(sd, m - 0.6, m + 0.6, max(zf + 1.0, ground(*sd.at(m)) + 0.9), zf + 3.3)
    elif sd.n.y < -0.9:                           # the south side, to the courtyard
        slits(sd, foot, H_NORTH - 1.4, pitch=4.5, pair=True)
    else:                                         # the short east end beyond the glass link: glass
        g = max(ground(*sd.a), ground(*sd.b))
        curtain(sd, 0.3, sd.L - 0.3, g + 0.05, H_NORTH - 0.8, NORTH_FLOORS[1:], pw=1.5)

# the entrance: doors at the foot of the bay and the dark canopy carrying the centre's name
sd = front
g = ground(*sd.at(9.7))
for d in (-1.6, 1.6):
    M.quad((*sd.at(9.7 + d - 0.9, 0.2), g), (*sd.at(9.7 + d + 0.9, 0.2), g), (*sd.at(9.7 + d + 0.9, 0.2), g + 2.6),
           (*sd.at(9.7 + d - 0.9, 0.2), g + 2.6), 'door')
c0, c1, depth = 2.6, 17.4, 3.2
zc0, zc1 = g + 4.0, g + 4.55
a, b, A, B = sd.at(c0), sd.at(c1), sd.at(c0, depth), sd.at(c1, depth)
M.quad((*a, zc0), (*b, zc0), (*B, zc0), (*A, zc0), 'soffit')
M.quad((*A, zc1), (*B, zc1), (*b, zc1), (*a, zc1), 'canopy')
wall(A, B, zc0, zc1, 'canopy')
wall(a, A, zc0, zc1, 'canopy')
wall(B, b, zc0, zc1, 'canopy')
for s in (c0 + 0.4, c1 - 0.4):                   # its slim posts
    p = sd.at(s, depth - 0.3)
    M.box(p[0] - 0.09, p[0] + 0.09, p[1] - 0.09, p[1] + 0.09, ground(*p) - 0.3, zc0, 'canopy', skip=('T', 'B'))
NAME = 'PAUL G. ALLEN CENTER FOR GLOBAL ANIMAL HEALTH'
U = (c1 - c0 - 0.6) / (text_width(NAME, 1.0))
letters(sd, (c0 + c1) / 2, depth - 0.35, zc1 + 3.5 * U + 0.05, NAME, U)

# the crimson sign by the walk, as in the photo, with ALLEN CENTER reading upwards
sp = sd.at(4.5, 11.0)
sgn = Side((sp[0] - 0.45 * sd.t.x, sp[1] - 0.45 * sd.t.y), (sp[0] + 0.45 * sd.t.x, sp[1] + 0.45 * sd.t.y))
gs = ground(*sp)
M.box(sp[0] - 0.08, sp[0] + 0.08, sp[1] - 0.08, sp[1] + 0.08, gs - 0.3, gs + 0.8, 'frame', skip=('T', 'B'))
q0, q1 = sgn.at(0, 0.08), sgn.at(sgn.L, 0.08)
r0, r1 = sgn.at(0, -0.08), sgn.at(sgn.L, -0.08)
for a, b in ((q0, q1), (q1, r1), (r1, r0), (r0, q0)):
    wall(a, b, gs + 0.8, gs + 4.8, 'crimson')
M.poly([(*q0, gs + 4.8), (*q1, gs + 4.8), (*r1, gs + 4.8), (*r0, gs + 4.8)][::-1], 'crimson')
UL = 3.3 / (12 * 6 - 1)
letters_up(sgn, sgn.L / 2, 0.1, gs + 1.25, 'ALLEN CENTER', UL)

# ---- 7. on the roofs: the plant room and the white stacks -------------------------------------------------
pr = [st(4.0, 14.5), st(4.0, 21.5), st(20.0, 21.5), st(20.0, 14.5)]
pr = ccw(pr)
for i in range(4):
    sd = Side(pr[i], pr[(i + 1) % 4])
    wall(sd.a, sd.b, H_TALL, H_TALL + 3.2, 'panel')
    capping(sd, H_TALL + 3.4, H_TALL + 3.2)
flat(pr, H_TALL + 3.2, 'plant')


def stack(c, z0, z1, r=0.55):
    pts = [(c[0] + r * math.cos(2 * math.pi * j / 8), c[1] + r * math.sin(2 * math.pi * j / 8)) for j in range(8)]
    for j in range(8):
        wall(pts[j], pts[(j + 1) % 8], z0, z1, 'stack')
    M.poly([(*p, z1) for p in pts], 'plant')


for k in range(3):
    stack(st(24.0 + k * 2.4, 18.0), H_TALL, H_TALL + 6.5)
for k in range(2):
    stack(st(-20.0 + k * 2.2, 18.0), H_TALL, H_TALL + 4.5, r=0.4)
M.box(-38.5, -33.0, -20.0, -12.0, H_WEST, H_WEST + 1.6, 'panel', skip=('B',))   # WADDL's roof unit
M.box(-26.0, -20.0, -20.0, -8.0, H_MID, H_MID + 1.4, 'panel', skip=('B',))

# ---- 8. lamps along the north walk and Olympia Avenue -----------------------------------------------------
for p in ((-32.0, 44.0), (-25.5, 46.0), (-1.0, 45.0), (-30.0, -51.5), (-14.0, -51.5), (4.0, -46.0)):
    g = ground(*p)
    M.box(p[0] - 0.07, p[0] + 0.07, p[1] - 0.07, p[1] + 0.07, g - 0.3, g + 4.2, 'post', skip=('B',))
    M.sphere((p[0], p[1], g + 4.45), 0.24, 'lamp')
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
