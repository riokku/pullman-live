# Builds Thompson Hall for Pullman Live, remade from photos (decision 0090): its true shape and
# heights, painted in the storybook style.
#
# Heights from the 2024 lidar survey (which sits about 2 m south and 1-2 m east of the OpenStreetMap
# outline here, so the outline places it), drawn from WSU's photos of its west front and an aerial
# photo. Thompson Hall, finished in 1895, is the oldest building on campus:
#   - bright orange-red brick on a basement of grey rough-cut stone, three floors with cream stone
#     bands, round-headed windows on the first floor of the west front;
#   - a steep hipped roof of grey shingles, its ridge about 24 m over the lowest ground, with tall chimneys;
#   - on the west front, three steep stone-capped gables between two round turrets: the south one
#     under a pointed spire about 31 m high, the north one under a low pale cap at about 20 m;
#   - on the east, a gable-ended block with the arched main entrance up a flight of steps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 3.3 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I thompson_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Thompson Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/thompson_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'thompson_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 3.3 degrees -------------
TURN = math.radians(3.3)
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
MATS = {  # key: (tile, colour)
    'brick': ('brick', (0.64, 0.19, 0.065)),          # the bright orange-red brick
    'trim': ('trim', (0.86, 0.83, 0.75)),             # the cream stone bands, sills and gable copings
    'white': ('trim', (0.95, 0.94, 0.9)),             # window frames
    'stone': ('stone', (0.5, 0.5, 0.48)),             # the grey rough-cut stone of the basement
    'slate': ('slate', (0.27, 0.28, 0.3)),            # the grey shingle roofs and the spire
    'dome': ('iron', (0.55, 0.62, 0.66)),             # the north turret's pale metal dome
    'cream': ('trim', (0.86, 0.83, 0.75)),            # the eaves' edge and underside
    'iron': ('iron', (0.06, 0.06, 0.07)),             # finials and rails
    'concrete': ('stone', (0.66, 0.64, 0.6)),         # the steps
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'wood': ('wood', (0.3, 0.17, 0.09)),              # the entrance doors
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
RNG = random.Random(90)   # which windows stay dark at night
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


# ---- the plan (in the hall's frame) and its heights ----------------------------------------
EAVE, PITCH, WALL_TOP = 14.0, 1.05, 13.6
BASE_TOP = 2.8                    # the top of the grey stone basement (the first floor's level)
BANDS = ((3.25, 3.5), (6.9, 7.05), (13.15, 13.6))   # the cream stone bands
FLOORS = ((3.6, 6.0), (7.25, 9.6), (10.55, 12.8))
WIN_W = 1.05
CORE = (-6.8, 10.9, -24.95, 23.9)         # the long block under the main hip: u0, u1, v0, v1
WEST_M = -7.75                            # the west front between the turrets, a metre forward
GABLES_V = (8.18, -6.65)                  # the stretch of the west front under the three gables
GABLE_APEX = 19.9
SOUTH_TURRET = ((-7.42, -10.34), 3.7, 18.0, 30.8)    # middle, radius, wall top, spire's tip
NORTH_TURRET = ((-7.28, 11.6), 3.45, 18.6, 20.0)     # middle, radius, wall top, dome top
PAVILION = (13.77, 17.4, -9.74, 7.8, 21.0)           # the east block: u0, u1, v0, v1, gable's apex


def window(side, s, z0, z1, round_head=False, w=WIN_W):
    """A tall white-framed window centred at s, with a cream sill."""
    a, b = s - w / 2, s + w / 2
    if round_head:
        arched(side, a - 0.14, b + 0.14, z0 - 0.12, z1 + 0.14, 0.04, 'white')
        arched(side, a, b, z0, z1, 0.08, lit())
    else:
        wall(side.at(a - 0.13, 0.04), side.at(b + 0.13, 0.04), z0 - 0.12, z1 + 0.12, 'white')
        wall(side.at(a, 0.08), side.at(b, 0.08), z0, z1, lit())


def column(side, s, pair=False, arch1=False, skip=()):
    """Windows at s floor over floor (a pair when `pair`), round-headed on the first floor when
    `arch1`, and a low basement window in the stone where the ground leaves room."""
    g = ground_l(*side.at(s))
    offs = (-0.68, 0.68) if pair else (0.0,)
    if g < 0.9:
        for o in offs:
            wall(side.at(s + o - 0.45, 0.09), side.at(s + o + 0.45, 0.09), max(g + 0.2, 1.0), 2.3, lit())
    for k, (z0, z1) in enumerate(FLOORS):
        if k in skip or g > z0 - 0.3:
            continue
        for o in offs:
            window(side, s + o, z0, z1, round_head=(arch1 and k == 0), w=1.0 if pair else WIN_W)


def walls_of(side, top=WALL_TOP):
    """The brick wall from ZB to `top`, its grey stone basement and the cream bands."""
    wall(side.a, side.b, ZB, top, 'brick')
    m = max(1, int(side.L / 5.0))
    for q in range(m):
        q0, q1 = side.L * q / m, side.L * (q + 1) / m
        wall(side.at(q0, 0.05), side.at(q1, 0.05), ZB, BASE_TOP, 'stone')
    for z0, z1 in BANDS:
        if z1 <= top + 0.01:
            band(side.a, side.b, z0, z1, 0.1 if z1 < 13 else 0.18, 'trim', ends=False)


def spread(L, n, margin):
    if n == 1:
        return [L / 2]
    return [margin + (L - 2 * margin) * k / (n - 1) for k in range(n)]


def run(a, b, n=0, margin=1.6, **kw):
    side = Side(a, b)
    walls_of(side)
    for s in (spread(side.L, n, margin) if n else ()):
        column(side, s, **kw)
    return side


# ---- 1. the walls, anticlockwise from the south-west corner ---------------------------------
U0, U1, V0, V1 = CORE
run((U0, V0), (U1, V0), 5, 2.0)                         # the south end
run((U1, V0), (U1, -14.44), 3)                          # the south wing's east side
run((U1, -14.44), (13.77, -14.44), 1)
run((13.77, -14.44), (13.77, PAVILION[2]), 1)
P0, P1, PV0, PV1, PA = PAVILION
run((P0, PV0), (P1, PV0), 1)
front = Side((P1, PV0), (P1, PV1))                      # the east block's front, with the entrance
walls_of(front)
DOOR_S = front.L / 2
for s in (2.4, 5.4, front.L - 5.4, front.L - 2.4):
    column(front, s)
column(front, DOOR_S, pair=True, skip=(0,))
run((P1, PV1), (P0, PV1), 1)
run((P0, PV1), (14.06, 11.8), 1)
run((14.06, 11.8), (12.0, 11.8))
run((12.0, 11.8), (12.0, 14.1))
run((12.0, 14.1), (U1, 14.1))
run((U1, 14.1), (U1, V1), 3)                            # the north wing's east side
run((U1, V1), (U0, V1), 5, 2.0)                         # the north end
run((U0, V1), (U0, 15.02), 3)                           # the north wing's west side
west = Side((WEST_M, GABLES_V[0]), (WEST_M, GABLES_V[1]))   # the west front under the gables
walls_of(west)
HW = west.L / 6
for k in range(3):
    column(west, HW * (2 * k + 1), pair=True, arch1=True)
run((-6.75, -13.98), (-6.75, V0), 3)                    # the south wing's west side


# ---- 2. the turrets ---------------------------------------------------------------------------
def turret(c, r, top, a0, a1, n=11, m=18):
    """A round brick turret: below the eaves only its outward arc (a0..a1 degrees) shows, with the
    basement, bands and a window column on its west face; above the eaves a full ring rises to `top`,
    with a corbelled cream band under its roof."""
    cu, cv = c
    ring = lambda angs: [Vector((cu + r * math.cos(t), cv + r * math.sin(t))) for t in angs]
    arc = ring([math.radians(a0 + (a1 - a0) * k / n) for k in range(n + 1)])
    for k in range(n):
        f = Side(arc[k], arc[k + 1])
        walls_of(f)
        if k % 2 == 1:
            for z0, z1 in FLOORS:
                window(f, f.L / 2, z0, z1, w=0.75)
    full = ring([2 * math.pi * k / m for k in range(m + 1)])
    for k in range(m):
        f = Side(full[k], full[k + 1])
        wall(f.a, f.b, WALL_TOP - 0.6, top, 'brick')
        band(f.a, f.b, top - 0.75, top, 0.22, 'trim', ends=False)
        if top > 16.5 and (f.a.x + f.b.x) / 2 < cu and k % 2 == 0:
            window(f, f.L / 2, 14.6, 16.4, w=0.6)


def cone(c, r, z0, rings, mat, n=18):
    """A turret's roof: rings of (radius, height) up to its tip, with a cream eave under it."""
    cu, cv = c
    ring = lambda rr, zz: [(cu + rr * math.cos(2 * math.pi * k / n), cv + rr * math.sin(2 * math.pi * k / n), zz) for k in range(n)]
    levels = [ring(r, z0)] + [ring(rr, zz) for rr, zz in rings[:-1]]
    tip = (cu, cv, rings[-1][1])
    for lo, hi in zip(levels, levels[1:]):
        for k in range(n):
            M.quad(lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k], mat)
    top = levels[-1]
    for k in range(n):
        M.poly([top[k], top[(k + 1) % n], tip], mat)
    base = levels[0]
    M.poly([(p[0], p[1], z0 - 0.25) for p in reversed(base)], 'cream')
    for k in range(n):
        a, b = base[k], base[(k + 1) % n]
        M.quad((a[0], a[1], z0 - 0.25), (b[0], b[1], z0 - 0.25), b, a, 'cream')
    M.box(cu - 0.08, cu + 0.08, cv - 0.08, cv + 0.08, tip[2] - 0.4, tip[2] + 1.3, 'iron', skip=('B',))   # the finial
    M.sphere((cu, cv, tip[2] + 0.35), 0.18, 'iron')


(c, r, top, tip) = SOUTH_TURRET
turret(c, r, top, 95.1, 280.4)
cone(c, r + 0.35, top, [(0.25, tip - 0.6), (0.0, tip)], 'slate')
(c, r, top, tip) = NORTH_TURRET
turret(c, r, top, 82.0, 262.2)
cone(c, r + 0.3, top, [(r * 0.85, top + 0.65), (r * 0.45, top + 1.2), (0.0, tip)], 'dome')


# ---- 3. the roofs: the long hip, the gables, the east block -----------------------------------
hip(U0, U1, V0, V1, EAVE, 24.0, 0.5, PITCH)
hip(10.0, 13.77, -14.44, PAVILION[2], EAVE, 16.8, 0.4, PITCH, lift=0.01)
hip(10.0, 14.06, PAVILION[3], 14.1, EAVE, 16.8, 0.4, PITCH, lift=0.01)


def gable(side, s_c, hw, z0, apex, u_back):
    """A gable end in the wall `side` (facing ±u) at s_c, its stone-capped rakes, and the gabled roof
    running back from it to u_back, inside the main roof."""
    a, b, c = side.at(s_c - hw), side.at(s_c + hw), side.at(s_c)
    M.poly([(*a, z0), (*b, z0), (*c, apex)], 'brick')
    A, B, C = side.at(s_c - hw - 0.2, 0.14), side.at(s_c + hw + 0.2, 0.14), side.at(s_c, 0.14)
    Ai, Bi, Ci = side.at(s_c - hw - 0.2, -0.45), side.at(s_c + hw + 0.2, -0.45), side.at(s_c, -0.45)
    k = 0.32
    for P, Q, Pi, Qi, zp, zq in ((A, C, Ai, Ci, z0, apex), (C, B, Ci, Bi, apex, z0)):   # the copings
        M.quad((*P, zp), (*Q, zq), (*Q, zq + k), (*P, zp + k), 'trim')
        M.quad((*P, zp + k), (*Q, zq + k), (*Qi, zq + k), (*Pi, zp + k), 'trim')
    M.box(C.x - 0.25, C.x + 0.25, C.y - 0.25, C.y + 0.25, apex, apex + 0.9, 'trim', skip=('B',))   # the finial
    vc, uw = c.y, c.x
    out = side.n.x            # -1 on the west front, +1 on the east
    u_front = uw + out * 0.1
    lo_s, lo_n = (vc - hw, vc + hw)
    # the slopes: the south one faces -v and up, the north one +v and up
    pts_s = [(u_front, lo_s, z0), (u_back, lo_s, z0), (u_back, vc, apex), (u_front, vc, apex)]
    pts_n = [(u_front, lo_n, z0), (u_back, lo_n, z0), (u_back, vc, apex), (u_front, vc, apex)]
    if out < 0:
        M.poly(pts_s, 'slate')
        M.poly(list(reversed(pts_n)), 'slate')
    else:
        M.poly(list(reversed(pts_s)), 'slate')
        M.poly(pts_n, 'slate')


for k in range(3):   # the three gables of the west front, each with a pair of round-headed attic windows
    s = HW * (2 * k + 1)
    gable(west, s, HW, EAVE - 0.4, GABLE_APEX, -1.0)
    for o in (-0.55, 0.55):
        window(west, s + o, 14.6, 16.9, round_head=True, w=0.75)
gable(front, DOOR_S, front.L / 2, EAVE - 0.4, PA, 4.0)
window(front, DOOR_S, 15.0, 17.6, round_head=True, w=1.2)

# the chimneys
for cu, cv, top in ((3.1, -14.05, 25.6), (5.0, 12.0, 25.2)):
    M.box(cu - 0.6, cu + 0.6, cv - 0.8, cv + 0.8, 17.0, top, 'brick', skip=('B',))
    M.box(cu - 0.75, cu + 0.75, cv - 0.95, cv + 0.95, top, top + 0.3, 'trim')


# ---- 4. the entrance: a round-arched doorway in a stone surround, up a flight of steps ------------
g = ground_along(front, DOOR_S - 1.6, DOOR_S + 1.6)
arched(front, DOOR_S - 1.75, DOOR_S + 1.75, BASE_TOP, 7.0, 0.05, 'trim', steps=6)
arched(front, DOOR_S - 1.3, DOOR_S + 1.3, BASE_TOP + 0.5, 6.6, 0.09, lit(), steps=6)
wall(front.at(DOOR_S - 1.1, 0.12), front.at(DOOR_S + 1.1, 0.12), BASE_TOP + 0.5, 5.4, 'wood')
if BASE_TOP + 0.5 - g > 0.3:
    top = BASE_TOP + 0.5
    n = max(2, round((top - g) / 0.17))
    step = (top - g) / n
    v0, v1 = front.at(DOOR_S - 2.2).y, front.at(DOOR_S + 2.2).y
    M.box(P1, P1 + 1.4, v0, v1, ZB, top, 'concrete', skip=('B', 'W'))
    for k in range(1, n):
        u0 = P1 + 1.4 + (k - 1) * 0.32
        M.box(u0, u0 + 0.32, v0 + 0.3, v1 - 0.3, ZB, top - k * step, 'concrete', skip=('B', 'W'))
    for vv in (v0 + 0.35, v1 - 0.35):   # the hand rails
        ua, ub = P1 + 0.3, P1 + 1.4 + (n - 1) * 0.32
        M.quad((ua, vv, top + 0.95), (ub, vv, g + 0.95), (ub, vv, g + 1.0), (ua, vv, top + 1.0), 'iron')
        M.quad((ua, vv, top + 1.0), (ub, vv, g + 1.0), (ub, vv, g + 0.95), (ua, vv, top + 0.95), 'iron')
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
