# Builds Elmina White Honors Hall for Pullman Live, remade from photos (decision 0102): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of its west front. It is a cross of red-brick Georgian wings:
#   - a tall wing running north to south, with a slate roof, rows of white dormers and low white
#     gables at each end;
#   - a cross wing running west to east; its west end is lower, under a steep pediment gable
#     with a white cornice and an arched window, and stands in a sunken court reached by steps;
#     its east end matches the tall wing, with a chimney on its gable;
#   - white sash windows, round-headed windows with white fans along the ground floor, a white
#     band over the ground floor and a white cornice with dentils round the eaves;
#   - two brick chimneys, a small louvred lantern where the roofs cross, and WSU's crimson
#     ELMINA WHITE HONORS HALL sign by the walk.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Its walls are turned about 3 degrees
# from the map's grid, so it is built in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I elmina_white_honors_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Elmina White Honors Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/elmina_white_honors_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'elmina_white_honors_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 3 degrees ------------
TURN = math.radians(3.06)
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
    'brick': ('brick', (0.36, 0.085, 0.05)),          # the deep red brick
    'brick_dk': ('brick', (0.27, 0.06, 0.035)),       # the chimneys' caps and the court's walls
    'cream': ('trim', (0.9, 0.86, 0.74)),             # the white-painted cornice, bands and gables
    'white': ('trim', (0.95, 0.94, 0.9)),             # the window frames, sills and fans
    'stone': ('stone', (0.6, 0.56, 0.5)),             # the foot of the walls, steps and court
    'slate': ('slate', (0.17, 0.18, 0.2)),            # the dark slate roofs
    'lead': ('trim', (0.3, 0.31, 0.32)),              # the roof crests and the lantern's top
    'crimson': ('trim', (0.31, 0.015, 0.033)),        # WSU crimson: the sign
    'grey': ('trim', (0.33, 0.33, 0.35)),             # the sign's post
    'iron': ('iron', (0.03, 0.03, 0.035)),            # railings and lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (1.0, 0.9, 0.7)),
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
# ---- 1. the outline (OpenStreetMap's, squared up in the hall's frame) and the heights -------
UW, UA, UB, UE = -15.07, -9.1, 7.03, 19.3     # the west front, the tall wing's sides, the east end
VS, VN = -23.75, 23.63                        # the tall wing's south and north ends
VWS, VWN = -10.11, 10.52                      # the west cross wing's sides
VES, VEN = -10.06, 9.77                       # the east cross wing's sides
OUT = [(UA, VS), (UB, VS), (UB, VES), (UE, VES), (UE, VEN), (UB, VEN), (UB, VN), (UA, VN),
       (UA, VWN), (UW, VWN), (UW, VWS), (UA, VWS)]
O, OG = 0.45, 0.35       # the eaves' and the gables' overhang
TOP_T, ZE_T = 15.2, 15.85    # the tall wings: wall top, top of the cornice
TOP_W, ZE_W = 12.9, 13.47    # the lower west wing
RIDGE_W = 18.85              # the west wing's steep roof, from the lidar survey
G0 = 1.6                 # the ground floor, round the tall wings
RIDGE_T, RIDGE_E = 18.5, 18.95   # the tall wing's and the east wing's ridges
PITCH_W = (RIDGE_W - ZE_W) / ((VWN - VWS) / 2 + O)
UC, VCW, VCE = (UA + UB) / 2, (VWS + VWN) / 2, (VES + VEN) / 2
LU0, LU1, LV = 0.6, 7.6, 2.7     # the lantern where the roofs cross


def foot(p):
    return ground_l(*p) - 0.6


def face(pts, mat, out):
    """A polygon turned so that it faces `out`."""
    pts = [Vector(p) for p in pts]
    n = Vector((0, 0, 0))
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    if n.dot(Vector(out)) < 0:
        pts.reverse()
    M.poly(pts, mat)


# ---- 2. windows, doors and the outside walls ----------------------------------------------
def sash(side, s0, s1, z0, z1):
    """A white sash window: its frame, glass, the middle bar and the meeting rail."""
    fa, fb = side.at(s0 - 0.11, 0.03), side.at(s1 + 0.11, 0.03)
    M.quad((*fa, z0 - 0.16), (*fb, z0 - 0.16), (*fb, z1 + 0.11), (*fa, z1 + 0.11), 'white')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())
    sm = (s0 + s1) / 2
    ma, mb = side.at(sm - 0.04, 0.07), side.at(sm + 0.04, 0.07)
    M.quad((*ma, z0), (*mb, z0), (*mb, z1), (*ma, z1), 'white')
    zm = (z0 + z1) / 2
    M.quad((*ga, zm - 0.05), (*gb, zm - 0.05), (*gb, zm + 0.05), (*ga, zm + 0.05), 'white')


def fanlight(side, s0, s1, z0, z1, mat=None):
    """A round-headed window or door: a white surround, glass below and a white fan in the arch,
    under a keystone."""
    r = (s1 - s0) / 2
    zc = z1 - r
    arched(side, s0 - 0.13, s1 + 0.13, z0 - 0.14, z1 + 0.13, 0.03, 'white', steps=5)
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, zc), (*ga, zc), mat or lit())
    if mat is None:
        sm = (s0 + s1) / 2
        ma, mb = side.at(sm - 0.04, 0.07), side.at(sm + 0.04, 0.07)
        M.quad((*ma, z0), (*mb, z0), (*mb, zc), (*ma, zc), 'white')
    pts = [(*side.at(s0 + 0.12, 0.06), zc), (*side.at(s1 - 0.12, 0.06), zc)]
    for k in range(1, 5):
        a = math.pi * k / 5
        pts.append((*side.at((s0 + s1) / 2 + (r - 0.12) * math.cos(a), 0.06), zc + (r - 0.12) * math.sin(a)))
    M.poly(pts, 'glass_dark' if mat else 'glass')
    hub = [(*side.at((s0 + s1) / 2 - 0.25, 0.08), zc), (*side.at((s0 + s1) / 2 + 0.25, 0.08), zc),
           (*side.at((s0 + s1) / 2, 0.08), zc + 0.25)]
    M.poly(hub, 'white')
    for k in (1, 2, 3):   # the fan's spokes
        a = math.pi * k / 4
        p, q = (s0 + s1) / 2 + 0.25 * math.cos(a), (s0 + s1) / 2 + (r - 0.12) * math.cos(a)
        zp, zq = zc + 0.25 * math.sin(a), zc + (r - 0.12) * math.sin(a)
        t = Vector((math.sin(a), -math.cos(a))) * 0.04
        M.quad((*side.at(p - t.x, 0.08), zp - t.y), (*side.at(p + t.x, 0.08), zp + t.y),
               (*side.at(q + t.x, 0.08), zq + t.y), (*side.at(q - t.x, 0.08), zq - t.y), 'white')
    k0, k1 = side.at((s0 + s1) / 2 - 0.17, 0.08), side.at((s0 + s1) / 2 + 0.22 - 0.05, 0.08)
    M.quad((*k0, z1 - 0.05), (*k1, z1 - 0.05), (*k1, z1 + 0.38), (*k0, z1 + 0.38), 'white')


def brick_wall(side, z_top, plinth):
    """A brick wall up to z_top in pieces, so that its foot follows the ground, on a stone plinth."""
    n = max(1, int(math.ceil(side.L / 4.0)))
    for i in range(n):
        p, q = side.at(side.L * i / n), side.at(side.L * (i + 1) / n)
        M.quad((*p, foot(p)), (*q, foot(q)), (*q, z_top), (*p, z_top), 'brick')
        pa, qa = side.at(side.L * i / n, 0.08), side.at(side.L * (i + 1) / n, 0.08)
        if plinth > min(foot(p), foot(q)) + 0.3:
            M.quad((*pa, foot(p)), (*qa, foot(q)), (*qa, plinth), (*pa, plinth), 'stone')
            M.quad((*pa, plinth), (*qa, plinth), (*q, plinth), (*p, plinth), 'stone')


def courses(side, belt, frieze, z_top, z_cornice):
    """The white band over the ground floor, the frieze and the cornice."""
    band(side.a, side.b, belt, belt + 0.3, 0.07, 'cream')
    band(side.a, side.b, frieze, z_top, 0.04, 'cream', ends=False)
    band(side.a, side.b, z_top, z_cornice, 0.4, 'cream')


def windows(side, n, rows, arch_row, skip=(), door=None):
    """n bays of sash windows on each row, with round-headed windows along the ground floor."""
    bw = side.L / n
    for k in range(n):
        if k in skip:
            continue
        sm = bw * (k + 0.5)
        g = ground_l(*side.at(sm))
        if door is not None and k == door:
            fanlight(side, sm - 0.85, sm + 0.85, max(g, arch_row[0] - 0.6), arch_row[1] + 0.2, mat='door')
        elif arch_row[0] > g + 0.25:
            fanlight(side, sm - 0.62, sm + 0.62, arch_row[0], arch_row[1])
        for z0, z1 in rows:
            if z0 > g + 0.4:
                sash(side, sm - 0.55, sm + 0.55, z0, z1)


ROWS_T = [(5.75, 7.85), (9.15, 11.25), (12.4, 14.35)]
ARCH_T = (2.3, 4.45)
ROWS_W = [(5.45, 7.3), (8.25, 10.1), (10.95, 12.3)]
ARCH_W = ARCH_T

P = [Vector(p) for p in OUT]
sides = [Side(P[i], P[(i + 1) % len(P)]) for i in range(len(P))]
west_wing = {8, 9, 10}           # the sides of the lower west wing
for i, sd in enumerate(sides):
    low = i in west_wing
    top, zc = (TOP_W, ZE_W) if low else (TOP_T, ZE_T)
    brick_wall(sd, top, G0 - 0.15)
    courses(sd, 4.75, 12.45 if low else 14.75, top, zc)
    n = max(2, int(round(sd.L / 2.75)))
    if i == 9:       # the west front: seven bays under the pediment, the door in the middle
        windows(sd, 7, ROWS_W, ARCH_W, door=3)
    elif low:
        windows(sd, 2, ROWS_W, ARCH_W)
    elif i == 3:     # the east end: the side door in the middle bay
        windows(sd, 7, ROWS_T, ARCH_T, skip=(3,))
    else:
        windows(sd, n, ROWS_T, ARCH_T)

# the west front's lamps either side of the door, and its dentils under the pediment
F = sides[9]
sc = F.L / 2
for s in (sc - 1.55, sc + 1.55):
    c = F.at(s, 0.25)
    M.box(c.x - 0.14, c.x + 0.14, c.y - 0.14, c.y + 0.14, 3.4, 3.85, 'lamp')
s = 0.35
while s < F.L - 0.3:
    a, b = F.at(s, 0.05), F.at(s + 0.2, 0.05)
    A, B = F.at(s, 0.27), F.at(s + 0.2, 0.27)
    M.quad((*A, TOP_W - 0.22), (*B, TOP_W - 0.22), (*B, TOP_W), (*A, TOP_W), 'white')
    M.quad((*a, TOP_W - 0.22), (*b, TOP_W - 0.22), (*B, TOP_W - 0.22), (*A, TOP_W - 0.22), 'white')
    wall(a, A, TOP_W - 0.22, TOP_W, 'white')
    wall(B, b, TOP_W - 0.22, TOP_W, 'white')
    s += 0.55

# the east end's door: a white surround with pilasters and a little pediment over it
E = sides[3]
sm = E.L / 2
gd = ground_l(*E.at(sm))
da, db = E.at(sm - 0.9, 0.06), E.at(sm + 0.9, 0.06)
M.quad((*da, gd), (*db, gd), (*db, gd + 2.7), (*da, gd + 2.7), 'door')
for s in (sm - 1.15, sm + 1.15):
    pier(E, s, 0.35, 0.16, gd, gd + 2.95, 'white')
band(E.at(sm - 1.45), E.at(sm + 1.45), gd + 2.95, gd + 3.2, 0.25, 'white')
pa, pb, pc = E.at(sm - 1.45, 0.2), E.at(sm + 1.45, 0.2), E.at(sm, 0.2)
M.poly([(*pa, gd + 3.2), (*pb, gd + 3.2), (*pc, gd + 4.0)], 'white')
M.quad((*E.at(sm - 1.45, 0.0), gd + 3.2), (*pa, gd + 3.2), (*pc, gd + 4.0), (*E.at(sm, 0.0), gd + 4.0), 'white')
M.quad((*pb, gd + 3.2), (*E.at(sm + 1.45, 0.0), gd + 3.2), (*E.at(sm, 0.0), gd + 4.0), (*pc, gd + 4.0), 'white')
for s in (sm - 1.6, sm + 1.6):
    c = E.at(s, 0.25)
    M.box(c.x - 0.13, c.x + 0.13, c.y - 0.13, c.y + 0.13, gd + 2.2, gd + 2.65, 'lamp')

# where the tall wing stands over the west wing's roof: its wall, cornice and frieze
roof_w = lambda v: RIDGE_W - PITCH_W * abs(v - VCW)
vh = (RIDGE_W - TOP_T) / PITCH_W
J = Side((UA, VWN), (UA, VWS))   # facing west
for v0, v1 in ((VWN, VCW + vh), (VCW - vh, VWS)):
    a, b = J.at(VWN - v0), J.at(VWN - v1)
    M.poly([(*a, roof_w(v0) - 0.2), (*b, TOP_T), (*a, TOP_T)] if v0 == VWN else
           [(*a, TOP_T), (*b, roof_w(v1) - 0.2), (*b, TOP_T)], 'brick')
    band(a, b, TOP_T, ZE_T, 0.4, 'cream')
    band(a, b, 14.75, TOP_T, 0.04, 'cream', ends=False)


# ---- 3. the roofs ---------------------------------------------------------------------------
def L(axis, a, c, z):
    return (a, c, z) if axis == 'u' else (c, a, z)


CURB_D, CURB_Z = O + 1.6, 17.45    # the tall wings' roofs break from steep to shallow 1.6 m in


def profile(half, ze, zr, curb):
    """A roof's half section, from its eave (0, ze) to its ridge (half, zr), as (distance, height)."""
    return [(0, ze), (CURB_D, CURB_Z), (half, zr)] if curb else [(0, ze), (half, zr)]


def prof_z(pr, d):
    for (d0, z0), (d1, z1) in zip(pr, pr[1:]):
        if d <= d1:
            return z0 + (z1 - z0) * (d - d0) / (d1 - d0)
    return pr[-1][1]


def prism(axis, a0, a1, c0, c1, ze, zr, ends=(), rakes=(), curb=False):
    """A gabled roof along `axis` from a0 to a1, its eaves at c0 and c1 (height ze) and its ridge
    halfway (height zr), steeper near the eaves if `curb`: its slopes, the soffits, slate ends where
    it dies into another roof, white raking cornices on the gables named in `rakes`, a lead ridge."""
    cm = (c0 + c1) / 2
    pr = profile((c1 - c0) / 2, ze, zr, curb)
    up = Vector((0, 0, 1))
    for ce, sgn in ((c0, -1), (c1, 1)):
        cc = lambda d: ce - sgn * d
        for (d0, z0), (d1, z1) in zip(pr, pr[1:]):
            out = Vector(L(axis, 0, sgn * (z1 - z0), d1 - d0))
            face([L(axis, a0, cc(d0), z0), L(axis, a1, cc(d0), z0), L(axis, a1, cc(d1), z1), L(axis, a0, cc(d1), z1)], 'slate', out)
        face([L(axis, a0, ce, ze - 0.02), L(axis, a1, ce, ze - 0.02), L(axis, a1, cc(0.6), ze - 0.02),
              L(axis, a0, cc(0.6), ze - 0.02)], 'cream', -up)
    for a, sgn in ((a0, -1), (a1, 1)):
        out = Vector(L(axis, sgn, 0, 0))
        if a in ends:
            pts = [L(axis, a, c0 + d, z) for d, z in pr] + [L(axis, a, c1 - d, z) for d, z in reversed(pr[:-1])]
            face(pts, 'slate', out)
        if a in rakes:
            for ce, sg in ((c0, -1), (c1, 1)):
                cc = lambda d: ce - sg * d
                for (d0, z0), (d1, z1) in zip(pr, pr[1:]):
                    face([L(axis, a, cc(d0), z0 - 0.42), L(axis, a, cc(d1), z1 - 0.42), L(axis, a, cc(d1), z1 + 0.05),
                          L(axis, a, cc(d0), z0 + 0.05)], 'cream', out)
                    ai = a - sgn * (OG + 0.1)
                    face([L(axis, ai, cc(d0), z0 - 0.42), L(axis, a, cc(d0), z0 - 0.42), L(axis, a, cc(d1), z1 - 0.42),
                          L(axis, ai, cc(d1), z1 - 0.42)], 'cream', -up)
    for k in (-0.16, 0.16):
        face([L(axis, a0, cm, zr + 0.07), L(axis, a1, cm, zr + 0.07), L(axis, a1, cm + k, zr + 0.07 - abs(k) * 0.5),
              L(axis, a0, cm + k, zr + 0.07 - abs(k) * 0.5)], 'lead', Vector(L(axis, 0, k, 1)))


def tympanum(side, z_base, pr):
    """The brick gable over side, from z_base up under the roof's section pr."""
    a, b = side.a, side.b
    pts = [(*a, z_base), (*b, z_base)]
    for d, z in pr[1:]:
        if d > O:
            pts.append((*side.at(side.L - (d - O)), z - 0.03))
    for d, z in reversed(pr[1:-1]):
        if d > O:
            pts.append((*side.at(d - O), z - 0.03))
    M.poly(pts, 'brick')


# the tall wing, north to south, with low gables at both ends
HALF_T, HALF_E, HALF_W = (UB - UA) / 2 + O, (VEN - VES) / 2 + O, (VWN - VWS) / 2 + O
prism('v', VS - OG, VN + OG, UA - O, UB + O, ZE_T, RIDGE_T, rakes=(VS - OG, VN + OG), curb=True)
tympanum(sides[0], ZE_T, profile(HALF_T, ZE_T, RIDGE_T, True))
tympanum(sides[6], ZE_T, profile(HALF_T, ZE_T, RIDGE_T, True))
# the west wing's steep roof, its pediment, and the east wing's roof with its gable
prism('u', UW - OG, LU0, VWS - O, VWN + O, ZE_W, RIDGE_W, rakes=(UW - OG,), ends=(LU0,))
tympanum(sides[9], ZE_W, profile(HALF_W, ZE_W, RIDGE_W, False))
prism('u', LU0, UE + OG, VES - O, VEN + O, ZE_T, RIDGE_E, rakes=(UE + OG,), ends=(LU0,), curb=True)
tympanum(sides[3], ZE_T, profile(HALF_E, ZE_T, RIDGE_E, True))

# the pediment's arched window and its two small windows either side
F = sides[9]
fanlight(F, sc - 0.65, sc + 0.65, 14.1, 16.55)
for s in (sc - 2.6, sc + 2.6):
    sash(F, s - 0.42, s + 0.42, 14.2, 15.0)
# small half-round windows in the low gables
for sd, zr in ((sides[0], RIDGE_T), (sides[6], RIDGE_T), (sides[3], RIDGE_E)):
    m = sd.L / 2
    arched(sd, m - 0.75, m + 0.75, ZE_T + 0.35, ZE_T + 1.1, 0.04, 'white', steps=4)
    arched(sd, m - 0.62, m + 0.62, ZE_T + 0.42, ZE_T + 1.0, 0.06, 'glass_dark', steps=4)


def dormer(a, c_front, axis, sgn, w=1.3):
    """A dormer on a tall wing's steep lower roof: its white front and cheeks, its window and slate
    roof. `a` is its middle along the roof, `c_front` its front, `sgn` the way its front faces."""
    wall_c = (UA if sgn < 0 else UB) if axis == 'v' else (VES if sgn < 0 else VEN)
    pr = profile(HALF_T, ZE_T, RIDGE_T, True) if axis == 'v' else profile(HALF_E, ZE_T, RIDGE_E, True)
    d_front = O + abs(c_front - wall_c)
    z0 = prof_z(pr, d_front)
    z1 = CURB_Z - 0.05          # its front stops at the roof's break, its roof closes there
    zp = z1 + 0.45
    cb = cp = c_front - sgn * (CURB_D - d_front)
    out = Vector(L(axis, 0, sgn, 0))
    h = w / 2
    face([L(axis, a - h, c_front, z0), L(axis, a + h, c_front, z0), L(axis, a + h, c_front, z1),
          L(axis, a, c_front, zp), L(axis, a - h, c_front, z1)], 'white', out)
    for s in (-1, 1):
        face([L(axis, a + s * h, c_front, z0), L(axis, a + s * h, c_front, z1), L(axis, a + s * h, cb, z1)],
             'white', Vector(L(axis, s, 0, 0)))
        face([L(axis, a + s * (h + 0.12), c_front + sgn * 0.12, z1 - 0.06), L(axis, a, c_front + sgn * 0.12, zp + 0.04),
              L(axis, a, cp, zp + 0.04), L(axis, a + s * (h + 0.12), cb, z1 - 0.06)], 'slate', Vector(L(axis, s, 0, 1.2)))
    face([L(axis, a - h - 0.12, cb, z1 - 0.06), L(axis, a + h + 0.12, cb, z1 - 0.06), L(axis, a, cb, zp + 0.04)], 'slate', -out)
    cf = c_front + sgn * 0.03
    face([L(axis, a - h + 0.22, cf, z0 + 0.2), L(axis, a + h - 0.22, cf, z0 + 0.2), L(axis, a + h - 0.22, cf, z1 - 0.12),
          L(axis, a - h + 0.22, cf, z1 - 0.12)], lit(), out)
    cf = c_front + sgn * 0.05
    face([L(axis, a - 0.04, cf, z0 + 0.2), L(axis, a + 0.04, cf, z0 + 0.2), L(axis, a + 0.04, cf, z1 - 0.12),
          L(axis, a - 0.04, cf, z1 - 0.12)], 'white', out)


INSET = 0.1
for v0, v1 in ((VS + 1.2, VWS - 0.8), (VWN + 0.8, VN - 1.2)):     # the tall wing's west slope
    n = int(round((v1 - v0) / 2.6))
    for k in range(n):
        dormer(v0 + (v1 - v0) * (k + 0.5) / n, UA + INSET, 'v', -1)
for v0, v1 in ((VS + 1.2, VES - 0.8), (VEN + 0.8, VN - 1.2)):     # its east slope
    n = int(round((v1 - v0) / 2.6))
    for k in range(n):
        dormer(v0 + (v1 - v0) * (k + 0.5) / n, UB - INSET, 'v', 1)
for u0, u1 in ((UB + 0.8, UE - 1.0),):                              # the east wing's two slopes
    n = int(round((u1 - u0) / 2.6))
    for k in range(n):
        dormer(u0 + (u1 - u0) * (k + 0.5) / n, VES + INSET, 'u', -1)
        dormer(u0 + (u1 - u0) * (k + 0.5) / n, VEN - INSET, 'u', 1)

# the louvred lantern where the roofs cross
z_l0, z_l1 = 17.3, 19.85
M.box(LU0, LU1, -LV, LV, z_l0, z_l1, 'white', skip=('T', 'B'))
for sd in (Side((LU0, -LV), (LU1, -LV)), Side((LU1, -LV), (LU1, LV)), Side((LU1, LV), (LU0, LV)), Side((LU0, LV), (LU0, -LV))):
    n = max(1, int(round(sd.L / 1.4)))
    for k in range(n):
        s0, s1 = sd.L * k / n + 0.2, sd.L * (k + 1) / n - 0.2
        a, b = sd.at(s0, 0.02), sd.at(s1, 0.02)
        M.quad((*a, z_l0 + 1.0), (*b, z_l0 + 1.0), (*b, z_l1 - 0.3), (*a, z_l1 - 0.3), 'lead')
        for zz in (z_l0 + 1.35, z_l0 + 1.75, z_l0 + 2.15):
            a2, b2 = sd.at(s0, 0.06), sd.at(s1, 0.06)
            M.quad((*a2, zz), (*b2, zz), (*b2, zz + 0.1), (*a2, zz + 0.1), 'white')
hip(LU0, LU1, -LV, LV, z_l1, z_l1 + 0.9, 0.25, 0.45)


def chimney(u0, u1, v0, v1, z0, z1):
    """A brick chimney with a dark cap and two pots."""
    M.box(u0, u1, v0, v1, z0, z1 - 0.3, 'brick', skip=('B',))
    M.box(u0 - 0.12, u1 + 0.12, v0 - 0.12, v1 + 0.12, z1 - 0.3, z1, 'brick_dk', skip=())
    for f in (0.3, 0.7):
        c = Vector((u0 + (u1 - u0) * 0.5, v0 + (v1 - v0) * f))
        M.box(c.x - 0.17, c.x + 0.17, c.y - 0.17, c.y + 0.17, z1, z1 + 0.45, 'brick_dk', skip=('B',))


chimney(-4.9, -3.1, -1.9, 1.7, 16.5, 21.5)
chimney(16.9, 18.6, -2.0, 0.5, 16.0, 21.9)


# ---- 4. the court's lamp posts and WSU's crimson sign by the walk ---------------------------
for v in (-12.2, 12.6):
    u = -18.6
    g = ground_l(u, v)
    M.box(u - 0.07, u + 0.07, v - 0.07, v + 0.07, g, g + 3.3, 'iron')
    M.box(u - 0.15, u + 0.15, v - 0.15, v + 0.15, g, g + 0.5, 'iron')
    M.sphere((u, v, g + 3.55), 0.26, 'lamp')

FONT = {   # 5 x 7 block letters, top row first
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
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


SU, SV = -29.0, 15.4          # the sign, just north of the walk in from Spokane Street
gs = ground_l(SU, SV)
PW, PT = 0.72, 0.14           # the crimson panel's width and thickness
Z0S, Z1S = gs + 0.35, gs + 3.55
M.box(SU - 0.09, SU + 0.09, SV - PW / 2 - 0.2, SV - PW / 2, gs, gs + 3.8, 'grey')
M.box(SU - PT / 2, SU + PT / 2, SV - PW / 2, SV + PW / 2, Z0S, Z1S, 'crimson')
TEXT = 'ELMINA WHITE HONORS HALL'
U = 0.0215
cap = 7 * U
length = sum(U * 3 if ch == ' ' else U * 6 for ch in TEXT) - U
for sgn in (-1, 1):      # both faces: the words read upwards, as on the real sign
    uf = SU + sgn * (PT / 2 + 0.01)
    st = (Z0S + Z1S) / 2 - length / 2
    for ch in TEXT:
        if ch == ' ':
            st += U * 3
            continue
        for c0, c1, r0, r1 in glyph_rects(ch):
            za, zb = st + c0 * U, st + c1 * U
            if sgn < 0:      # seen from the west: the letters' tops point north
                va, vb = SV + cap / 2 - r1 * U, SV + cap / 2 - r0 * U
            else:            # seen from the east: their tops point south
                va, vb = SV - cap / 2 + r0 * U, SV - cap / 2 + r1 * U
            face([(uf, va, za), (uf, vb, za), (uf, vb, zb), (uf, va, zb)], 'white', (sgn, 0, 0))
        st += U * 6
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
HI = 15.0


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
