# Builds the Chinook Student Center for Pullman Live, remade from photos (decision 0116): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its roof from the
# aerial view, and its look from WSU's photo of its crimson wall with the Cougar head and WSU's
# drawings of its new front. It is the student centre on the north side of campus, set into the hill
# by Northeast Stadium Way:
#   - a big flat-roofed block about 18 m tall on its low east side and only one storey above the
#     plaza on its high west side, clad in crimson metal panels over a brick base where the ground
#     falls away;
#   - a curved crimson spine running across the roof from corner to corner, with glass along its
#     sides, rising over the front at its south-west end;
#   - a glass front on the plaza under a thin white canopy, with a steel trellis of slim posts and
#     beams and low stone walls;
#   - WSU's Cougar head in white on its crimson wall facing Stadium Way.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own: the Cougar head is WSU's own
# drawing (brand.wsu.edu, icon.svg) turned into flat shapes, its curves cut into short straight lines.
#
# usage: python -I chinook_student_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Chinook Student Center" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/chinook_student_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'chinook_student_center'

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
    'crimson': ('siding', (0.34, 0.02, 0.045)),       # the crimson metal panels
    'brick': ('brick', (0.26, 0.09, 0.06)),           # the old brick base
    'concrete': ('stone', (0.55, 0.53, 0.48)),        # the walls' pale foot
    'stone': ('stone', (0.5, 0.44, 0.36)),            # the plaza's low stone walls
    'coping': ('trim', (0.55, 0.56, 0.57)),           # the grey metal capping
    'frame': ('trim', (0.2, 0.21, 0.23)),             # window frames and mullions
    'white': ('trim', (0.85, 0.86, 0.86)),            # the white canopy
    'steel': ('trim', (0.62, 0.63, 0.65)),            # the trellis's posts and beams
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the pale flat roofs
    'plant': ('flat_roof', (0.4, 0.41, 0.42)),        # roof units
    'post': ('iron', (0.1, 0.1, 0.11)),               # lamp posts
    'logo': ('trim', (0.9, 0.9, 0.9)),                # the white Cougar head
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
# ---- 1. the plan (OpenStreetMap's outline; the roof's height from the lidar survey) ------------------
MAIN = [(-50.3, -2.1), (-26.4, -37.5), (6.1, -16.1), (8.8, -20.2), (15.1, -16.1), (19.5, -22.7), (36.3, -11.7),
        (32.6, -6.1), (35.3, -4.3), (10.1, 33.3), (-7.9, 21.4), (-12.4, 28.1), (-20.1, 23.0), (-17.6, 19.4),
        (-29.6, 11.6)]
TOP = 18.4            # the flat roof
PLAZA = 13.4          # the plaza's level on the high west side: crimson panels above, brick below
FLOORS = [1.2, 5.3, 9.3, 13.6]
ARC_C, ARC_R = Vector((-97.16, 85.81)), 123.36     # the curved spine, a circle's arc on the aerial view
ARC_A0, ARC_A1 = -61.5, -24.8                      # from over the front (south-west) to the north-east corner
SPINE_W, SPINE_H, PROW_H = 3.6, 2.1, 4.3           # its width, its height over the roof, and at its front end
CANOPY_OUT = 5.0                                    # the white canopy over the glass front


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


def win(side, s0, s1, z0, z1, out=0.05, mat=None):
    """A window: a dark frame and its glass."""
    fa, fb = side.at(s0 - 0.1, out - 0.02), side.at(s1 + 0.1, out - 0.02)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, out), side.at(s1, out)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())


def capping(side, z_top, z_roof):
    a, b = side.at(-0.06, 0.06), side.at(side.L + 0.06, 0.06)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), 'crimson')


def wall_split(sd, all_crimson=False):
    """A wall in pieces: brick from the ground up to the plaza's level, crimson panels above it,
    and a concrete foot."""
    n = max(1, int(math.ceil(sd.L / 6.0)))
    for k in range(n):
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        p, q = sd.at(s0), sd.at(s1)
        gp, gq = foot(p), foot(q)
        if max(gp, gq) < PLAZA - 0.3 and not all_crimson:
            M.quad((*p, gp), (*q, gq), (*q, PLAZA), (*p, PLAZA), 'brick')
            M.quad((*p, PLAZA), (*q, PLAZA), (*q, TOP + 0.5), (*p, TOP + 0.5), 'crimson')
        else:
            M.quad((*p, gp), (*q, gq), (*q, TOP + 0.5), (*p, TOP + 0.5), 'crimson')
        a, b = sd.at(s0, 0.06), sd.at(s1, 0.06)
        M.quad((*a, gp), (*b, gq), (*b, gp + 1.05 if gp == gq else gq + 1.05), (*a, gp + 1.05), 'concrete')
    if min(foot(sd.a), foot(sd.b)) < PLAZA - 0.6 and not all_crimson:     # the grey band where the brick meets the panels
        band(sd.at(0), sd.at(sd.L), PLAZA - 0.12, PLAZA + 0.12, 0.1, 'coping', ends=False)


# ---- 2. the main block -----------------------------------------------------------------------------------
SIDES = [Side(MAIN[i], MAIN[(i + 1) % len(MAIN)]) for i in range(len(MAIN))]
FRONT = SIDES[0]                     # the glass front on the plaza, facing south-west
LOGO_SIDE = SIDES[8]                 # the long crimson wall facing Stadium Way
for i, sd in enumerate(SIDES):
    wall_split(sd, all_crimson=sd is LOGO_SIDE)
    capping(sd, TOP + 0.5, TOP)
    if sd is FRONT or sd.L < 4:
        continue
    nb = max(1, round(sd.L / 3.4))
    for k in range(nb):
        m = sd.L * (k + 0.5) / nb
        g = ground(*sd.at(m))
        if sd is LOGO_SIDE and abs(m - sd.L * 0.42) < 5.5:
            continue                 # leave the crimson clear round the Cougar head
        # the ribbon of windows in the crimson panels, under the roof
        if TOP - 1.4 - max(PLAZA + 0.9, g + 0.9) > 1.0:
            win(sd, m - 1.45, m + 1.45, max(PLAZA + 0.9, g + 0.9), TOP - 1.4)
        for zf in FLOORS[:3]:        # punched windows in the brick base
            z0 = zf + 1.1
            if z0 > g + 0.7 and zf + 3.3 < PLAZA - 0.4 and not (sd is LOGO_SIDE and abs(m - sd.L * 0.42) < 5.5):
                win(sd, m - 0.75, m + 0.75, z0, zf + 3.3)
flat(MAIN, TOP, 'roof')

# a glass entrance at the foot of the east wall, where the ground is lowest
sd = SIDES[6]
g = ground(*sd.at(sd.L / 2))
win(sd, 0.6, sd.L - 0.6, g + 0.05, g + 3.4, 0.08, 'door')
a, b, A, B = sd.at(0.2), sd.at(sd.L - 0.2), sd.at(0.2, 2.2), sd.at(sd.L - 0.2, 2.2)
M.quad((*a, g + 3.8), (*b, g + 3.8), (*B, g + 3.8), (*A, g + 3.8), 'white')
M.quad((*A, g + 4.1), (*B, g + 4.1), (*b, g + 4.1), (*a, g + 4.1), 'white')
wall(A, B, g + 3.8, g + 4.1, 'white')

# ---- 3. the glass front on the plaza, its white canopy, the trellis and the low stone walls --------------
sd = FRONT
gf = max(ground(*sd.a), ground(*sd.b))
zc = TOP - 1.2                       # the canopy, just under the parapet
nb = max(1, round(sd.L / 2.0))
for k in range(nb):                  # glass from the plaza to the canopy, between slim mullions
    s0, s1 = sd.L * k / nb, sd.L * (k + 1) / nb
    g0 = max(ground(*sd.at(s0)), ground(*sd.at(s1)))
    win(sd, s0 + 0.08, s1 - 0.08, g0 + 0.05, zc - 0.3, 0.08, 'door' if abs((s0 + s1) / 2 - sd.L * 0.62) < 2.2 else None)
a, b = sd.at(-1.5), sd.at(sd.L + 1.5)
A, B = sd.at(-1.5, CANOPY_OUT), sd.at(sd.L + 1.5, CANOPY_OUT)
M.quad((*a, zc), (*b, zc), (*B, zc), (*A, zc), 'white')
M.quad((*A, zc + 0.35), (*B, zc + 0.35), (*b, zc + 0.35), (*a, zc + 0.35), 'white')
wall(A, B, zc, zc + 0.35, 'white')
wall(a, A, zc, zc + 0.35, 'white')
wall(B, b, zc, zc + 0.35, 'white')
for k in range(7):                   # the canopy's slim posts
    s = sd.L * (k + 0.5) / 7
    p = sd.at(s, CANOPY_OUT - 0.4)
    M.box(p[0] - 0.09, p[0] + 0.09, p[1] - 0.09, p[1] + 0.09, ground(*p) - 0.3, zc, 'steel', skip=('T', 'B'))


def arc_pt(a_deg, off=0.0):
    a = math.radians(a_deg)
    return ARC_C + Vector((math.cos(a), math.sin(a))) * (ARC_R + off)


# where the spine crosses the front: the trellis stands out in front of it
mid = None
for k in range(400):
    a = ARC_A0 + (ARC_A1 - ARC_A0) * k / 400
    p = arc_pt(a)
    if (p - sd.a).cross(sd.b - sd.a) < 0:      # inside the building
        mid = sd.t.dot(p - sd.a)
        break
mid = sd.L * 0.62 if mid is None else mid
for row in (CANOPY_OUT + 3.0, CANOPY_OUT + 6.5):   # the trellis: two rows of posts, beams and slats
    for k in range(5):
        s = mid - 6.0 + 3.0 * k
        p = sd.at(s, row)
        M.box(p[0] - 0.1, p[0] + 0.1, p[1] - 0.1, p[1] + 0.1, ground(*p) - 0.3, zc + 1.6, 'steel', skip=('B',))
    p, q = sd.at(mid - 6.6, row), sd.at(mid + 6.6, row)
    band(Vector(p), Vector(q), zc + 1.25, zc + 1.6, 0.0, 'steel')
for k in range(9):
    s = mid - 6.0 + 1.5 * k
    p, q = sd.at(s - 0.07, -0.5), sd.at(s + 0.07, -0.5)
    P_, Q_ = sd.at(s - 0.07, CANOPY_OUT + 7.2), sd.at(s + 0.07, CANOPY_OUT + 7.2)
    zz = zc + 1.6
    M.quad((*p, zz + 0.25), (*q, zz + 0.25), (*Q_, zz + 0.25), (*P_, zz + 0.25), 'steel')
    wall(Vector(P_), Vector(p), zz, zz + 0.25, 'steel')
    wall(Vector(q), Vector(Q_), zz, zz + 0.25, 'steel')
for s0, s1, out in ((1.0, mid - 7.5, CANOPY_OUT + 4.0), (mid + 7.5, sd.L - 1.0, CANOPY_OUT + 4.0)):   # low stone walls
    if s1 - s0 > 2:
        p, q = sd.at(s0, out), sd.at(s1, out)
        gp = ground(*p)
        band(Vector(p), Vector(q), gp - 0.4, gp + 0.75, 0.25, 'stone')

# ---- 4. the curved crimson spine across the roof, rising over the front ------------------------------------
N_SEG = 14
prev = None
for k in range(N_SEG + 1):
    a = ARC_A0 + (ARC_A1 - ARC_A0) * k / N_SEG
    f = k / N_SEG
    h = TOP + SPINE_H + (PROW_H - SPINE_H) * max(0.0, 1 - f / 0.28) ** 1.5
    L_, R_ = arc_pt(a, -SPINE_W / 2), arc_pt(a, SPINE_W / 2)
    cur = (L_, R_, h)
    if prev:
        (l0, r0, h0), (l1, r1, h1) = prev, cur
        M.quad((*l0, h0), (*r0, h0), (*r1, h1), (*l1, h1), 'crimson')                 # the top
        for (p0, p1, sgn) in ((l0, l1, 1), (r1, r0, 1)):
            ztop0 = h0 if p0 in (l0, r0) else h1
            M.quad((*p0, TOP), (*p1, TOP), (*p1, (h1 if p1 in (l1, r1) else h0)), (*p0, ztop0), 'crimson')
        for (p0, p1) in ((l0, l1), (r1, r0)):                                        # its strips of glass
            e = (p1 - p0).normalized()
            n = Vector((e.y, -e.x)) * 0.06
            z0g, z1g = TOP + 0.55, min(h0, h1) - 0.45
            if z1g - z0g > 0.4:
                M.quad((*(p0 + n), z0g), (*(p1 + n), z0g), (*(p1 + n), z1g), (*(p0 + n), z1g), lit())
    prev = cur
l, r, h = prev                     # its ends
M.quad((*r, TOP), (*l, TOP), (*l, h), (*r, h), 'crimson')
a = ARC_A0
l, r = arc_pt(a, -SPINE_W / 2), arc_pt(a, SPINE_W / 2)
M.quad((*l, TOP - 1.0), (*r, TOP - 1.0), (*r, TOP + PROW_H), (*l, TOP + PROW_H), 'crimson')
M.quad((*(l + (r - l) * 0.15), TOP - 0.2), (*(l + (r - l) * 0.85), TOP - 0.2), (*(l + (r - l) * 0.85), TOP + PROW_H - 0.6),
       (*(l + (r - l) * 0.15), TOP + PROW_H - 0.6), 'glass')

# ---- 5. the Cougar head in white on the crimson wall facing Stadium Way -----------------------------------
# WSU's own drawing (brand.wsu.edu, icon.svg, 512 x 508), its curves cut into short straight lines.
COUGAR = [[[(312,507),(316,505),(327,496),(340,480),(352,453),(359,473),(362,490),(362,502),(361,506),(349,507),(333,508),(318,507)]],[[(420,421),(375,402),(348,351),(335,298),(332,273),(337,286),(351,313),(376,340),(411,351),(441,336),(452,306),(453,276),(451,262),(458,285),(468,337),(461,391)]],[[(73,385),(50,391),(27,397),(8,401),(0,402),(7,395),(26,373),(50,332),(75,268),(107,297),(101,316),(103,319),(109,328),(115,340),(119,351),(122,345),(127,326),(127,300),(117,270),(113,282),(101,271),(80,252),(82,246),(89,230),(101,207),(119,178),(122,181),(146,209),(139,221),(147,230),(155,240),(162,250),(169,260),(170,254),(171,237),(171,214),(166,186),(155,196),(129,165),(157,140),(186,119),(215,103),(247,90),(245,93),(243,95),(241,97),(239,100),(228,119),(220,145),(217,178),(221,220),(223,227),(225,236),(227,246),(230,257),(235,278),(239,299),(243,319),(246,336),(248,365),(247,388),(242,406),(233,419),(225,426),(214,430),(202,432),(186,433),(187,430),(187,428),(187,425),(187,423),(186,410),(185,396),(183,383),(180,370),(175,350),(166,369),(149,398),(122,434),(85,466),(40,487),(59,450),(68,418),(72,394)]],[[(258,505),(257,505),(256,505),(255,505),(254,505),(253,505),(252,505),(251,505),(249,504),(247,504),(245,504),(243,504),(239,503),(234,502),(229,502),(224,501),(195,497),(161,492),(123,488),(82,486),(113,464),(138,438),(157,414),(169,395),(170,402),(171,409),(171,416),(171,423),(171,427),(171,432),(171,436),(170,439),(170,447),(177,448),(181,448),(185,448),(188,448),(191,448),(208,447),(222,444),(234,438),(244,430),(255,414),(262,393),(264,366),(261,334),(259,317),(255,296),(250,274),(245,253),(242,243),(240,233),(238,224),(237,216),(233,179),(235,149),(242,125),(252,109),(260,99),(270,90),(280,83),(292,78),(293,78),(318,0),(326,0),(309,75),(312,74),(316,74),(318,74),(321,73),(343,4),(351,4),(336,71),(353,69),(370,67),(390,65),(411,64),(415,66),(418,69),(421,73),(425,78),(496,56),(499,63),(430,90),(431,91),(431,92),(432,93),(432,95),(507,85),(508,93),(436,108),(436,109),(436,110),(436,111),(436,112),(512,114),(512,122),(437,126),(437,132),(436,139),(435,145),(433,152),(437,172),(437,186),(436,196),(435,199),(427,181),(420,169),(415,163),(413,162),(405,158),(397,156),(389,155),(381,154),(368,155),(356,159),(344,166),(334,175),(323,190),(315,208),(311,226),(311,244),(312,258),(314,273),(317,289),(321,307),(325,328),(329,351),(333,377),(337,405),(339,426),(337,445),(332,462),(324,476),(315,486),(304,494),(291,500),(277,503),(276,503),(275,504),(274,504),(270,504),(266,505),(262,505)],[(334,129),(321,130),(309,132),(298,135),(290,138),(282,146),(276,155),(273,163),(271,171),(271,176),(271,180),(271,183),(271,184),(275,177),(281,170),(288,163),(296,156),(308,149),(323,144),(338,140),(354,139),(355,139),(357,139),(359,139),(360,139),(361,139),(362,139),(363,139),(365,139),(366,139),(368,138),(368,137),(367,136),(366,135),(365,135),(359,132),(352,130),(344,129)]]]


def cougar(side, s_mid, z_mid, size, out=0.08, mat='logo'):
    """WSU's Cougar head, size metres wide, on a wall (filled even-odd, so the eye stays open)."""
    k = size / 512.0
    for path in COUGAR:
        vs, edges = [], []
        for sub in path:
            b = len(vs)
            vs += [Vector((x, y)) for x, y in sub]
            edges += [(b + j, b + (j + 1) % len(sub)) for j in range(len(sub))]
        res = geometry.delaunay_2d_cdt(vs, edges, [], 0, 1e-3, True)
        V = res[0]
        for tri in res[2]:
            c = (V[tri[0]] + V[tri[1]] + V[tri[2]]) / 3
            inside = False
            for sub in path:
                for j in range(len(sub)):
                    (x1, y1), (x2, y2) = sub[j], sub[(j + 1) % len(sub)]
                    if (y1 > c.y) != (y2 > c.y) and c.x < x1 + (c.y - y1) * (x2 - x1) / (y2 - y1):
                        inside = not inside
            if not inside:
                continue
            pts = []
            for t in tri:
                x, y = V[t]
                p = side.at(s_mid + (x - 256) * k, out)
                pts.append((p[0], p[1], z_mid + (254 - y) * k))
            a3, b3, c3 = (Vector(q) for q in pts)
            if (b3 - a3).cross(c3 - a3).dot(Vector((side.n.x, side.n.y, 0))) < 0:
                pts.reverse()
            M.poly(pts, mat)


cougar(LOGO_SIDE, LOGO_SIDE.L * 0.42, 13.6, 7.0)

# ---- 6. roof units and lamps ---------------------------------------------------------------------------------
for x0, y0, w, d in ((-30.0, -3.0, 5.0, 3.5), (-26.0, -12.0, 3.0, 2.5), (6.5, 4.0, 4.0, 3.0), (18.0, -6.0, 3.0, 3.0)):
    M.box(x0, x0 + w, y0, y0 + d, TOP, TOP + 1.5, 'plant', skip=('B',))
for p in ((-58.0, -12.0), (-34.0, -45.0), (42.0, -2.0), (24.0, 30.0)):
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
