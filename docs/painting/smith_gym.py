# Builds Smith Gym for Pullman Live, remade from photos (decision 0099): its true shape, painted in
# the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of its south front. It stands on ground that falls about 5 m from its south front to
# its north end:
#   - a tall gabled hall down the middle under a grey-green roof, with a band of high windows
#     along each side above the flat roofs of the lower wings either side;
#   - orange-red brick walls with white-framed windows in pairs, panels of patterned brick
#     between the floors and a pale stone band all the way round;
#   - the south front's big brick gable, edged by a frieze of little stepped brick arches and a
#     stone diamond, over the stone entrance bay with its carved panel, tall window, WOMEN'S
#     HEALTH AND PHYSICAL EDUCATION sign and lamps, reached over a short bridge with concrete rails.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Its walls run square to the map,
# so it is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I smith_gym.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Smith Gym" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/smith_gym.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'smith_gym'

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
MATS = {  # key: (tile, colour)
    'brick': ('brick', (0.45, 0.14, 0.07)),           # the orange-red brick
    'brick_dk': ('brick', (0.33, 0.1, 0.055)),        # the patterned brick panels between floors
    'stone': ('stone', (0.6, 0.57, 0.5)),             # the pale cast stone: bands, entrance, diamond
    'coping': ('trim', (0.3, 0.1, 0.06)),             # the red-brown metal capping the gables and walls
    'roof': ('slate', (0.24, 0.28, 0.25)),            # the hall's grey-green roof
    'flat': ('flat_roof', (0.2, 0.2, 0.21)),          # the wings' flat roofs
    'frame': ('trim', (0.82, 0.82, 0.78)),            # the white window frames
    'concrete': ('stone', (0.5, 0.49, 0.46)),         # the bridge's rails
    'sign': ('trim', (0.78, 0.76, 0.7)),              # the sign panel over the doors
    'letters': ('trim', (0.12, 0.11, 0.1)),           # its dark letters
    'dark': ('siding', (0.1, 0.1, 0.11)),             # the door frames
    'lamp': ('lamp', (1.0, 0.86, 0.55)),              # the lamps either side of the doors
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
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

# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ----------------------
OUT = [(-25.28, -17.15), (-23.18, -17.15), (-23.18, -23.55), (-15.58, -23.55), (-15.58, -24.65), (-3.78, -24.75),
       (8.92, -24.75), (8.92, -23.75), (17.32, -23.85), (17.32, -17.85), (19.52, -17.85), (19.52, -14.15),
       (20.52, -14.15), (20.52, -13.65), (20.62, 8.15), (20.72, 21.35), (15.82, 21.35), (15.92, 26.75),
       (12.72, 26.75), (12.72, 24.35), (9.72, 24.35), (9.82, 30.75), (-15.18, 30.85), (-15.18, 24.55),
       (-18.18, 24.55), (-18.18, 21.85), (-25.98, 21.95), (-26.18, -13.35), (-25.28, -13.35)]
N = len(OUT)
XW, XE = -15.15, 9.75          # the hall's side walls
XC = (XW + XE) / 2             # its ridge, the gable's peak and the entrance's middle
YS, YN = -24.7, 30.8           # its south front and north end
FLAT = 16.1                    # the wings' flat roofs
TOP = 18.4                     # their parapets
EAVE, RIDGE = 19.2, 23.6       # the hall's eaves and ridge, from the lidar survey
PEAK = RIDGE + 0.5             # the gables stand a little proud of the roof
GB = ground(XC, YS - 1.5)      # the bridge at the front door
B0, B1 = GB + 10.0, GB + 11.2  # the stone band round the building
SLOPE = (PEAK - (EAVE + 0.4)) / (XC - XW)


def foot(p):
    return ground(*p) - 0.6


def gable_top(x):
    return PEAK - abs(x - XC) * SLOPE


def window(side, s0, s1, z0, z1, mat=None):
    """A white-framed window from s0 to s1 and z0 to z1, with a mullion and a transom."""
    fa, fb = side.at(s0 - 0.1, 0.03), side.at(s1 + 0.1, 0.03)
    M.quad((*fa, z0 - 0.12), (*fb, z0 - 0.12), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())
    sm = (s0 + s1) / 2
    ma, mb = side.at(sm - 0.05, 0.07), side.at(sm + 0.05, 0.07)
    M.quad((*ma, z0), (*mb, z0), (*mb, z1), (*ma, z1), 'frame')
    zt = z0 + (z1 - z0) * 0.68
    ta, tb = side.at(s0, 0.07), side.at(s1, 0.07)
    M.quad((*ta, zt - 0.05), (*tb, zt - 0.05), (*tb, zt + 0.05), (*ta, zt + 0.05), 'frame')


def pair(side, sm, w, z0, z1):
    """Two windows side by side, centred at sm."""
    window(side, sm - 0.2 - w, sm - 0.2, z0, z1)
    window(side, sm + 0.2, sm + 0.2 + w, z0, z1)


def flat_wall(side, z_top):
    """A brick wall up to z_top with the stone band, in pieces so its foot follows the ground."""
    n = max(1, int(math.ceil(side.L / 4.0)))
    for i in range(n):
        p, q = side.at(side.L * i / n), side.at(side.L * (i + 1) / n)
        zt0 = min(B0, z_top)
        M.quad((*p, foot(p)), (*q, foot(q)), (*q, zt0), (*p, zt0), 'brick')
        if z_top > B1:
            wall(p, q, B0, B1, 'stone')
            wall(p, q, B1, z_top, 'brick')
    if z_top > B1:
        band(side.a, side.b, B0 + 0.15, B1 - 0.15, 0.1, 'stone', ends=False)


def parapet(side, z_top, z_roof):
    """The parapet's inside face down to the roof behind it, and its metal capping."""
    ai, bi = side.at(0, -0.35), side.at(side.L, -0.35)
    wall(bi, ai, z_roof, z_top, 'brick')
    M.quad((*side.a, z_top), (*side.b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    ao, bo = side.at(0, 0.06), side.at(side.L, 0.06)
    M.quad((*ao, z_top - 0.25), (*bo, z_top - 0.25), (*bo, z_top), (*ao, z_top), 'coping')


def bays(side, n, rows, piers=True, z_pier=None):
    """n window bays along a side: pilasters between them, windows in pairs on each row."""
    bw = side.L / n
    for k in range(n):
        sm = bw * (k + 0.5)
        w = min(1.35, bw / 2 - 0.55)
        for z0, z1 in rows:
            if z0 > ground(*side.at(sm)) + 0.5:
                pair(side, sm, w, z0, z1)
        # the patterned brick panel between the first two floors
        a, b = side.at(sm - w - 0.45, 0.02), side.at(sm + w + 0.45, 0.02)
        if GB + 4.6 > ground(*side.at(sm)) + 0.3:
            M.quad((*a, GB + 4.65), (*b, GB + 4.65), (*b, GB + 6.3), (*a, GB + 6.3), 'brick_dk')
    if piers:
        for k in range(1, n):
            g = ground(*side.at(bw * k))
            pier(side, bw * k, 0.6, 0.18, g - 0.3, z_pier or B0, 'brick')


ROWS = [(GB + 1.0, GB + 4.3), (GB + 6.6, GB + 9.6)]
BASEMENT = (GB - 3.4, GB - 1.0)

# ---- 2. the outside walls --------------------------------------------------------------------
P = [Vector(p) for p in OUT]


def side_of(i, j):
    return Side(P[i], P[j])


# the south front: the big gable
F = side_of(4, 6)
sc = (XC - F.a.x)                  # the peak's place along the front
for s0, s1 in ((0, sc), (sc, F.L)):
    a, b = F.at(s0), F.at(s1)
    M.quad((*a, foot(a)), (*b, foot(b)), (*b, gable_top(b.x)), (*a, gable_top(a.x)), 'brick')
band(F.a, F.b, B0 + 0.15, B1 - 0.15, 0.12, 'stone', ends=True)
# its coping and the frieze of little stepped arches under it
for s0, s1 in ((0, sc), (sc, F.L)):
    a, b = F.at(s0), F.at(s1)
    ai, bi = F.at(s0, -0.4), F.at(s1, -0.4)
    za, zb = gable_top(a.x), gable_top(b.x)
    M.quad((*a, za), (*b, zb), (*bi, zb), (*ai, za), 'coping')
    ao, bo = F.at(s0, 0.08), F.at(s1, 0.08)
    M.quad((*ao, za - 0.3), (*bo, zb - 0.3), (*bo, zb), (*ao, za), 'coping')
    M.quad((*bi, gable_top(b.x) - 4), (*ai, gable_top(a.x) - 4), (*ai, za), (*bi, zb), 'brick')
    fa, fb = F.at(s0, 0.14), F.at(s1, 0.14)
    M.quad((*fa, za - 1.0), (*fb, zb - 1.0), (*fb, zb - 0.7), (*fa, za - 0.7), 'brick_dk')
nt = int(F.L / 0.32)
DROPS = (0.8, 0.42, 0.26, 0.42)
for k in range(nt):
    s = (k + 0.5) * F.L / nt
    if abs(s - sc) < 0.9:
        continue
    zt = gable_top(F.at(s).x) - 1.0
    w = F.L / nt * 0.5
    a, b = F.at(s - w, 0.14), F.at(s + w, 0.14)
    drop = DROPS[k % 4]
    M.quad((*a, zt - drop), (*b, zt - drop), (*b, zt), (*a, zt), 'brick_dk')
# the stone diamond in the gable
zd = PEAK - 3.0
cd = F.at(sc, 0.07)
M.poly([(cd.x, cd.y, zd - 0.8), (cd.x + 0.8, cd.y, zd), (cd.x, cd.y, zd + 0.8), (cd.x - 0.8, cd.y, zd)], 'stone')
cd2 = F.at(sc, 0.1)
M.poly([(cd2.x, cd2.y, zd - 0.38), (cd2.x + 0.38, cd2.y, zd), (cd2.x, cd2.y, zd + 0.38), (cd2.x - 0.38, cd2.y, zd)], 'stone')

# the front's windows: two bays either side of the entrance, three rows; three windows over the door
EW = 2.6                           # half the entrance bay's width
for s0, s1 in ((0.0, sc - EW), (sc + EW, F.L)):
    bw = (s1 - s0) / 2
    for k in range(2):
        sm = s0 + bw * (k + 0.5)
        for z0, z1 in ROWS + [(GB + 11.5, GB + 13.5)]:
            pair(F, sm, 1.3, z0, z1)
        a, b = F.at(sm - 1.75, 0.02), F.at(sm + 1.75, 0.02)
        M.quad((*a, GB + 4.65), (*b, GB + 4.65), (*b, GB + 6.3), (*a, GB + 6.3), 'brick_dk')
        window(F, sm - 1.4, sm + 1.4, *BASEMENT)
    for s in (s0 + bw,):
        pier(F, s, 0.7, 0.2, ground(*F.at(s)) - 0.3, B0, 'brick')
for d in (-1.0, 0.0, 1.0):
    window(F, sc + d * 1.05 - 0.45, sc + d * 1.05 + 0.45, GB + 12.5, GB + 14.0)

# the stone entrance bay: pilasters, carved panel, tall window, sign, doors and lamps
for s in (sc - EW + 0.55, sc + EW - 0.55):
    pier(F, s, 1.1, 0.35, ground(*F.at(s)) - 0.3, GB + 11.2, 'stone')
a, b = F.at(sc - EW, 0.36), F.at(sc + EW, 0.36)
M.quad((*a, GB + 9.8), (*b, GB + 9.8), (*b, GB + 11.6), (*a, GB + 11.6), 'stone')
a2, b2 = F.at(sc - EW + 1.0, 0.36), F.at(sc + EW - 1.0, 0.36)
M.quad((*a2, GB + 11.6), (*b2, GB + 11.6), (*b2, GB + 12.2), (*a2, GB + 12.2), 'stone')
M.quad((*F.at(sc + EW, 0.36), GB + 11.6), (*F.at(sc + EW, 0), GB + 11.6), (*F.at(sc - EW, 0), GB + 11.6), (*F.at(sc - EW, 0.36), GB + 11.6), 'stone')
pa, pb = F.at(sc - 1.4, 0.4), F.at(sc + 1.4, 0.4)   # the carving, a shade paler
M.quad((*pa, GB + 10.1), (*pb, GB + 10.1), (*pb, GB + 11.3), (*pa, GB + 11.3), 'sign')
ga, gb = F.at(sc - 1.5, 0.06), F.at(sc + 1.5, 0.06)
M.quad((*ga, GB), (*gb, GB), (*gb, GB + 9.6), (*ga, GB + 9.6), 'glass')
for zz in (GB + 3.15, GB + 4.75, GB + 7.2):
    M.quad((*F.at(sc - 1.5, 0.09), zz), (*F.at(sc + 1.5, 0.09), zz), (*F.at(sc + 1.5, 0.09), zz + 0.12), (*F.at(sc - 1.5, 0.09), zz + 0.12), 'frame')
for s in (sc - 1.5, sc - 0.75, sc, sc + 0.75, sc + 1.5):
    M.quad((*F.at(s - 0.05, 0.09), GB), (*F.at(s + 0.05, 0.09), GB), (*F.at(s + 0.05, 0.09), GB + 9.6), (*F.at(s - 0.05, 0.09), GB + 9.6), 'frame')
sa, sb = F.at(sc - 1.3, 0.12), F.at(sc + 1.3, 0.12)
M.quad((*sa, GB + 3.35), (*sb, GB + 3.35), (*sb, GB + 4.6), (*sa, GB + 4.6), 'sign')
FONT = {   # 5 x 7 block letters, top row first
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    "'": ['..X..', '..X..', '.....', '.....', '.....', '.....', '.....'],
}


def glyph_rects(ch):
    """The letter as rectangles (col0, col1, row0, row1), rows counted from the top."""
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



# the sign's words, as on the real one: four centred lines of dark block letters
LINES = ["WOMEN'S HEALTH", 'AND', 'PHYSICAL', 'EDUCATION']
U = 0.026
top = GB + 4.43
for li, text in enumerate(LINES):
    cap = U * (5 if li == 1 else 7)
    u = cap / 7
    width = sum((u * 3 if ch in " '" else u * 6) for ch in text) - u
    st = sc - width / 2
    base = top - cap
    top = base - 0.08
    for ch in text:
        if ch == ' ':
            st += u * 3
            continue
        shift = -1.5 * u if ch == "'" else 0
        for c0, c1, r0, r1 in glyph_rects(ch):
            a, b = F.at(st + shift + c0 * u, 0.14), F.at(st + shift + c1 * u, 0.14)
            M.quad((*a, base + (7 - r1) * u), (*b, base + (7 - r1) * u), (*b, base + (7 - r0) * u), (*a, base + (7 - r0) * u), 'letters')
        st += u * 3 if ch == "'" else u * 6
for s in (sc - 1.95, sc + 1.95):
    c = F.at(s, 0.3)
    M.box(c.x - 0.13, c.x + 0.13, c.y - 0.13, c.y + 0.13, GB + 3.3, GB + 3.85, 'lamp')

# the bridge's concrete rails, following the walk down from the doors
def rail(x, ya, yb, za, zb, w=0.17, h=0.9):
    """A solid rail from ya down to yb, its top from za to zb."""
    W, E = x - w, x + w
    M.poly([(W, ya, za), (W, yb, zb), (E, yb, zb), (E, ya, za)], 'concrete')
    M.poly([(E, ya, za - h), (E, ya, za), (E, yb, zb), (E, yb, zb - h)], 'concrete')
    M.poly([(W, ya, za - h), (W, yb, zb - h), (W, yb, zb), (W, ya, za)], 'concrete')


for x in (sc + F.a.x - 2.15, sc + F.a.x + 2.15):
    y0, y1 = YS - 0.1, YS - 6.6
    ys = [y0] + [y0 - 0.35 - k * (y0 - y1 - 0.7) / 4 for k in range(5)]
    tops = [max(GB, ground(x, yy)) + 0.95 for yy in ys]
    for k in range(len(ys) - 1):
        rail(x, ys[k], ys[k + 1], tops[k], tops[k + 1])
    for yy, zt in zip(ys[1:], tops[1:]):
        M.box(x - 0.27, x + 0.27, yy - 0.27, yy + 0.27, ground(x, yy) - 0.6, zt + 0.3, 'concrete', skip=('B',))

# the north end: a plainer gable
NS = side_of(21, 22)
nc = NS.a.x - XC
for s0, s1 in ((0, nc), (nc, NS.L)):
    a, b = NS.at(s0), NS.at(s1)
    M.quad((*a, foot(a)), (*b, foot(b)), (*b, gable_top(b.x)), (*a, gable_top(a.x)), 'brick')
    ai, bi = NS.at(s0, -0.4), NS.at(s1, -0.4)
    za, zb = gable_top(a.x), gable_top(b.x)
    M.quad((*a, za), (*b, zb), (*bi, zb), (*ai, za), 'coping')
    ao, bo = NS.at(s0, 0.08), NS.at(s1, 0.08)
    M.quad((*ao, za - 0.3), (*bo, zb - 0.3), (*bo, zb), (*ao, za), 'coping')
    M.quad((*bi, zb - 4), (*ai, za - 4), (*ai, za), (*bi, zb), 'brick')
band(NS.a, NS.b, B0 + 0.15, B1 - 0.15, 0.12, 'stone', ends=True)
bays(NS, 5, ROWS + [BASEMENT, (GB + 11.5, GB + 13.5)])

# every other side
SPECIAL = {4, 5, 21}
for i in range(N):
    if i in SPECIAL:
        continue
    j = (i + 1) % N
    sd = side_of(i, j)
    if sd.L < 0.2:
        continue
    nave = i in (20, 22)
    z_top = EAVE + 0.3 if nave else TOP
    flat_wall(sd, z_top)
    if not nave:
        parapet(sd, z_top, FLAT)
    else:
        M.quad((*sd.a, z_top), (*sd.b, z_top), (*sd.at(sd.L, -0.35), z_top), (*sd.at(0, -0.35), z_top), 'coping')
    if sd.L > 6:
        nb = max(1, round(sd.L / 4.6))
        bays(sd, nb, ROWS + [BASEMENT])

# ---- 3. the roofs ----------------------------------------------------------------------------
verts = [Vector((p[0], p[1])) for p in OUT]
ov, oe, of_, *_ = geometry.delaunay_2d_cdt(verts, [], [list(range(N))], 1, 1e-4, True)
for f in of_:
    pts = [(ov[i].x, ov[i].y, FLAT) for i in f]
    area = sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))
    M.poly(pts if area > 0 else list(reversed(pts)), 'flat')

# the hall's high side walls with their band of windows, above the wings' roofs
for x, sgn in ((XW, -1), (XE, 1)):
    y0, y1 = YS + 0.2, 24.4
    a, b = (Vector((x, y1)), Vector((x, y0))) if sgn < 0 else (Vector((x, y0)), Vector((x, y1)))
    sd = Side(a, b)
    wall(sd.a, sd.b, FLAT - 0.1, EAVE, 'brick')
    nw = int(sd.L / 2.4)
    for k in range(nw):
        sm = (k + 0.5) * sd.L / nw
        window(sd, sm - 0.75, sm + 0.75, FLAT + 0.55, EAVE - 0.45)

# the hall's roof
OV = 0.4
zl = EAVE - OV * (RIDGE - EAVE) / (XC - XW)
for xa, xb in ((XW - OV, XC), (XC, XE + OV)):
    za = zl if xa < XC else RIDGE
    zb = RIDGE if xa < XC else zl
    M.quad((xa, YS + 0.1, za), (xb, YS + 0.1, zb), (xb, YN - 0.1, zb), (xa, YN - 0.1, za), 'roof')
    M.quad((xa, YN - 0.1, za - 0.25), (xb, YN - 0.1, zb - 0.25), (xb, YS + 0.1, zb - 0.25), (xa, YS + 0.1, za - 0.25), 'roof')
for x, z in ((XW - OV, zl), (XE + OV, zl)):   # the eaves' edges
    M.quad((x, YS + 0.1, z - 0.25), (x, YN - 0.1, z - 0.25), (x, YN - 0.1, z), (x, YS + 0.1, z), 'coping') if x > XC else \
        M.quad((x, YN - 0.1, z - 0.25), (x, YS + 0.1, z - 0.25), (x, YS + 0.1, z), (x, YN - 0.1, z), 'coping')
# where the roof's east eave runs past the end of the front gable, close it with a little brick end
x0, x1 = OUT[6][0], XE + OV
zr = lambda x: RIDGE - (x - XC) * (RIDGE - EAVE) / (XC - XW)
M.poly([(x0, YS + 0.05, TOP), (x1, YS + 0.05, TOP), (x1, YS + 0.05, zr(x1) - 0.25), (x0, YS + 0.05, zr(x0) - 0.25)], 'brick')
# a ridge cap and a row of roof vents, as in the aerial view
M.quad((XC - 0.25, YS + 0.1, RIDGE + 0.12 - 0.09), (XC + 0.25, YS + 0.1, RIDGE + 0.12 - 0.09), (XC + 0.25, YN - 0.1, RIDGE + 0.03), (XC - 0.25, YN - 0.1, RIDGE + 0.03), 'coping')
for y in (-18, -8, 2, 12, 22):
    z = RIDGE - 2.6 * (RIDGE - EAVE) / (XC - XW)
    M.box(XC - 2.9, XC - 2.3, y - 0.3, y + 0.3, z - 0.3, z + 0.45, 'coping', skip=('B',))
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
HI = 14.0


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
