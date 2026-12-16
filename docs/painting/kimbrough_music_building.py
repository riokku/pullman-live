# Builds the Kimbrough Music Building for Pullman Live, remade from photos (decision 0093): its true
# shape and heights, painted in the storybook style.
#
# Heights from the 2024 lidar survey, drawn from WSU's photo of its south entrance and an aerial
# photo. Kimbrough is a modern brick music building, a group of flat-roofed blocks on ground that
# falls about 10 m from the south-west to the north-east:
#   - a low wing of red-orange brick on the west, its roofs stepping up to the north, with the
#     building's name in dark letters on its south wall and a half-round stair bay at its corner;
#   - a tall block on the east for the concert hall, brick with a cream top band and a cream box
#     on its roof, and a big cream drum at its south-west corner, beside the front door;
#   - a flat grey canopy over the entrance, hung from a mast by a cable, with a long low wall in
#     front where students sit;
#   - a lower block on the north whose walls step back in a saw-tooth, each step with a tall window.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building stands about 35 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I kimbrough_music_building.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Kimbrough Music Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/kimbrough_music_building.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'kimbrough_music_building'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the building's own frame: u across (north-east), v along (north-west), turned 35 degrees
TURN = math.radians(-35.0)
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
    'brick': ('brick', (0.42, 0.12, 0.065)),          # the red-orange brick
    'cream': ('trim', (0.88, 0.85, 0.76)),             # the cream panels: drum, top band, roof box
    'cap': ('siding', (0.3, 0.32, 0.32)),             # grey metal: copings, window frames, doors
    'panel': ('siding', (0.24, 0.29, 0.28)),          # the canopy and its mast, grey-green
    'slats': ('siding', (0.5, 0.55, 0.53)),           # the canopy's pale slatted edge
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roofs
    'iron': ('iron', (0.05, 0.05, 0.06)),             # the letters and the cable
    'concrete': ('stone', (0.66, 0.64, 0.6)),         # the low wall and the paving
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'curtain': ('glass', (0.09, 0.2, 0.24)),          # the glass entrance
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
RNG = random.Random(31)   # which windows stay dark at night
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
# ---- the plan (in the building's frame) and its heights ------------------------------------
# the OpenStreetMap outline, anticlockwise from the west wing's corner by the stair bay
OUTLINE = [(-16.73, 5.41), (-19.64, 5.62), (-19.5, -6.56), (-16.62, -6.63), (-16.52, -8.41),
           (-17.63, -9.82), (-18.2, -11.5), (-17.84, -13.95), (-17.09, -15.33), (-15.86, -16.19),
           (-16.23, -17.76), (-0.8, -19.78), (-0.53, -16.43), (5.04, -16.67), (5.33, -26.02),
           (20.84, -26.02), (21.14, -21.22), (25.78, -21.05), (25.35, 11.11), (20.84, 10.6),
           (20.56, 16.66), (15.46, 16.69), (15.63, 25.48), (11.77, 25.38), (11.45, 30.49),
           (6.06, 30.47), (5.86, 37.33), (-18.04, 38.07)]
B = 99.0
# the blocks: (u0, u1, v0, v1, top of the walls over Z = 0), from the lidar survey
BLOCKS = [
    (-B, -14.5, -B, -6.6, 13.8),      # the half-round stair bay
    (-B, -11.0, -6.6, 4.6, 13.2),     # the low west annex
    (-14.5, 2.5, -B, -6.6, 15.2),     # the west wing, its roof stepping up to the north
    (-11.0, 2.5, -6.6, 4.6, 16.2),
    (-B, 2.5, 4.6, 9.0, 16.2),
    (-B, 2.5, 9.0, 25.0, 17.2),
    (-B, 2.5, 25.0, B, 18.2),
    (2.5, 5.04, -B, 16.68, 15.6),     # the strip between the wing and the hall, over the entrance
    (5.04, B, -B, 16.68, 24.0),       # the concert hall
    (2.5, B, 16.68, B, 15.0),         # the saw-toothed north block
]
TALL = 8
CREAM_TOP = 5.0                        # the hall's cream top band
ROOF_DROP = 0.6                        # the roofs sit this far below the copings
DRUM = ((8.0, -23.3), 3.7, 22.6)       # the cream drum: centre, radius, top
CANOPY = (-4.6, 4.6, -22.6, -16.45)    # the entrance canopy, u0, u1, v0, v1


def facing(pts, out, mat):
    """A face from pts, turned so that it faces `out` (a direction)."""
    p = [Vector(q) for q in pts]
    n = Vector((0.0, 0.0, 0.0))
    for a, b in zip(p, p[1:] + p[:1]):
        n += Vector((a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x))
    M.poly(p if n.dot(Vector(out)) >= 0 else list(reversed(p)), mat)


def clip(poly, u0, u1, v0, v1):
    """The part of a polygon inside the box u0..u1, v0..v1."""
    def cut(pts, inside, cross):
        out = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if inside(p):
                if not inside(q):
                    out.append(cross(q, p))
                out.append(p)
            elif inside(q):
                out.append(cross(q, p))
        return out

    def at_u(u):
        return lambda q, p: (u, q[1] + (p[1] - q[1]) * (u - q[0]) / (p[0] - q[0]))

    def at_v(v):
        return lambda q, p: (q[0] + (p[0] - q[0]) * (v - q[1]) / (p[1] - q[1]), v)

    pts = list(poly)
    for inside, cross in ((lambda p: p[0] >= u0, at_u(u0)), (lambda p: p[0] <= u1, at_u(u1)),
                          (lambda p: p[1] >= v0, at_v(v0)), (lambda p: p[1] <= v1, at_v(v1))):
        pts = cut(pts, inside, cross)
        if not pts:
            break
    return pts


def inside_outline(p):
    x, y = p
    hit = False
    for (ax, ay), (bx, by) in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            hit = not hit
    return hit


def block_at(p):
    if not inside_outline(p):
        return None
    for k, (u0, u1, v0, v1, top) in enumerate(BLOCKS):
        if u0 <= p[0] < u1 and v0 <= p[1] < v1:
            return k
    return None


def window(side, s, w, z0, z1, mat=None):
    """A tall window at s on a side: a grey frame and its glass."""
    a, b = s - w / 2, s + w / 2
    wall(side.at(a - 0.1, 0.04), side.at(b + 0.1, 0.04), z0 - 0.1, z1 + 0.1, 'cap')
    wall(side.at(a, 0.07), side.at(b, 0.07), z0, z1, mat or lit())


def g_at(side, s):
    return ground_l(*side.at(s))


# ---- 1. the blocks: walls on the outside, a step of wall where a block rises over its neighbour,
#         copings and flat roofs ----------------------------------------------------------------
for k, (u0, u1, v0, v1, top) in enumerate(BLOCKS):
    poly = clip(OUTLINE, u0, u1, v0, v1)
    if len(poly) < 3:
        continue
    roof = top - ROOF_DROP
    M.poly([(*p, roof) for p in poly], 'roof')
    for a, b in zip(poly, poly[1:] + poly[:1]):
        side = Side(a, b)
        if side.L < 0.05:
            continue
        nb = block_at(side.at(side.L / 2, 0.08))
        if nb is None:
            z0 = ZB                                  # an outside wall
        elif BLOCKS[nb][4] < top:
            z0 = BLOCKS[nb][4] - ROOF_DROP           # a step above a lower neighbour's roof
        else:
            continue
        if k == TALL:
            zc = max(top - CREAM_TOP, z0)
            if zc > z0:
                wall(side.a, side.b, z0, zc, 'brick')
            wall(side.a, side.b, zc, top, 'cream')
            band(side.a, side.b, zc - 0.25, zc, 0.06, 'cap', ends=False)    # the joint under the band
            coping = 'cream'
        else:
            wall(side.a, side.b, z0, top, 'brick')
            coping = 'cap'
        # the parapet's back, and its coping
        wall(side.at(side.L, -0.3), side.at(0, -0.3), roof, top, 'brick' if k != TALL else 'cream')
        M.quad((*side.at(0, 0.08), top), (*side.at(side.L, 0.08), top),
               (*side.at(side.L, -0.3), top), (*side.at(0, -0.3), top), coping)
        band(side.a, side.b, top - 0.25, top, 0.08, coping, ends=False)

sides = [Side(a, b) for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1])]

# ---- 2. the cream drum at the hall's south-west corner, beside the entrance ------------------
(DU, DV), DR, DTOP = DRUM
SEGS = 18


def ring(r, z0, z1, mat, a0=0.0, a1=2 * math.pi, segs=SEGS):
    for i in range(segs):
        t0 = a0 + (a1 - a0) * i / segs
        t1 = a0 + (a1 - a0) * (i + 1) / segs
        p = (DU + r * math.cos(t0), DV + r * math.sin(t0))
        q = (DU + r * math.cos(t1), DV + r * math.sin(t1))
        M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), mat)


gd = ground_l(DU - DR, DV)                            # the ground at the drum's front
ring(DR, ZB, gd + 3.7, 'cream')
ring(DR - 0.3, gd + 3.7, gd + 4.5, 'curtain')         # a glass band, set back under a ledge
ring(DR, gd + 4.5, DTOP, 'cream')
# the ledge, standing out under the glass band, facing the plaza (the outside half)
for i in range(SEGS // 2 + 2):
    t0 = math.radians(95) + math.radians(185) * i / (SEGS // 2 + 2)
    t1 = math.radians(95) + math.radians(185) * (i + 1) / (SEGS // 2 + 2)
    p0 = (DU + DR * math.cos(t0), DV + DR * math.sin(t0))
    p1 = (DU + DR * math.cos(t1), DV + DR * math.sin(t1))
    q0 = (DU + (DR + 0.7) * math.cos(t0), DV + (DR + 0.7) * math.sin(t0))
    q1 = (DU + (DR + 0.7) * math.cos(t1), DV + (DR + 0.7) * math.sin(t1))
    z = gd + 3.7
    M.quad((*q0, z - 0.25), (*q1, z - 0.25), (*q1, z), (*q0, z), 'cap')
    M.quad((*q0, z), (*q1, z), (*p1, z), (*p0, z), 'cap')
    M.quad((*p0, z - 0.25), (*p1, z - 0.25), (*q1, z - 0.25), (*q0, z - 0.25), 'cap')
    # the panels' joints: thin rings standing proud of the cream
    for zj in (gd + 7.3, gd + 10.0):
        if zj < DTOP - 0.6:
            a0 = (DU + (DR + 0.03) * math.cos(t0), DV + (DR + 0.03) * math.sin(t0))
            a1 = (DU + (DR + 0.03) * math.cos(t1), DV + (DR + 0.03) * math.sin(t1))
            M.quad((*a0, zj), (*a1, zj), (*a1, zj + 0.08), (*a0, zj + 0.08), 'cap')
M.poly([(DU + DR * math.cos(2 * math.pi * i / SEGS), DV + DR * math.sin(2 * math.pi * i / SEGS), DTOP)
        for i in range(SEGS)], 'roof')
ring(DR + 0.06, DTOP - 0.3, DTOP, 'cap')              # its grey top edge
# a grey door in the drum's foot, facing the plaza
t = math.radians(250)
dn = Vector((math.cos(t), math.sin(t)))
dt = Vector((-dn.y, dn.x))
c = Vector((DU, DV)) + dn * (DR + 0.04)
facing([(*(c - dt * 0.6), gd), (*(c + dt * 0.6), gd), (*(c + dt * 0.6), gd + 2.4), (*(c - dt * 0.6), gd + 2.4)],
       (*dn, 0), 'cap')

# ---- 3. the entrance: the glass doors under the canopy, the canopy and its mast ---------------
cu0, cu1, cv0, cv1 = CANOPY
gc = ground_l(0.0, -20.0)
CZ = gc + 4.0                                         # the canopy's underside
# the glass entrance in the recess's back wall and in the wing's wall under the canopy
for side, s0, s1 in ((sides[12], 0.3, sides[12].L - 0.3), (sides[10], sides[10].L - 4.2, sides[10].L - 0.4)):
    g = min(g_at(side, s0), g_at(side, s1))
    wall(side.at(s0, 0.06), side.at(s1, 0.06), g, g + 3.3, 'curtain')
    band(side.at(s0), side.at(s1), g + 3.3, g + 3.55, 0.08, 'cap', ends=False)
    m = max(1, round((s1 - s0) / 1.5))
    for i in range(m + 1):
        pier(side, s0 + (s1 - s0) * i / m, 0.1, 0.1, g, g + 3.3, 'cap')
# the canopy: a thin grey-green slab with a pale slatted edge
M.box(cu0, cu1, cv0, cv1, CZ, CZ + 0.3, 'panel')
for a, b in (((cu0, cv0), (cu1, cv0)), ((cu0, cv1), (cu0, cv0))):
    band(Vector(a), Vector(b), CZ - 0.1, CZ + 0.55, 0.12, 'slats', ends=False)
for k in range(1, 7):                                 # the slats' shadow lines on its front
    u = cu0 + (cu1 - cu0) * k / 7
    M.box(u - 0.04, u + 0.04, cv0 - 0.16, cv0 - 0.1, CZ - 0.1, CZ + 0.55, 'panel', skip=('B', 'T'))
# the mast at the canopy's west end, and the cable that holds the canopy's front
MU, MV = cu0 + 0.6, -20.8
gm = ground_l(MU, MV)
M.box(MU - 0.18, MU + 0.18, MV - 0.18, MV + 0.18, gm, CZ + 5.2, 'panel', skip=('B',))
M.box(MU + 0.3, MU + 0.5, MV - 0.1, MV + 0.1, CZ + 0.3, CZ + 4.6, 'panel', skip=('B',))
for (u1, v1) in ((cu0 + 5.5, cv0 + 0.1), (cu0 + 5.5, cv1 - 1.5)):
    a = Vector((MU, MV, CZ + 5.0))
    b = Vector((u1, v1, CZ + 0.3))
    d = (b - a).normalized()
    side_n = d.cross(Z).normalized() * 0.04
    up = side_n.cross(d).normalized() * 0.04
    M.quad(a - side_n, b - side_n, b + side_n, a + side_n, 'iron')
    M.quad(a - up, a + up, b + up, b - up, 'iron')

# ---- 4. the low wall in front of the wing, where students sit, and the name over it --------
south = sides[10]
for s0, s1 in ((1.0, 5.6), (5.6, 10.2), (10.2, 14.4)):
    a, b = south.at(s0, 2.4), south.at(s1, 2.4)
    A, Bq = south.at(s0, 2.9), south.at(s1, 2.9)
    za, zb = ground_l(*south.at(s0, 2.65)) + 0.75, ground_l(*south.at(s1, 2.65)) + 0.75   # its top follows the ground
    M.quad((*A, ZB), (*Bq, ZB), (*Bq, zb), (*A, za), 'brick')
    M.quad((*b, ZB), (*a, ZB), (*a, za), (*b, zb), 'brick')
    M.quad((*a, ZB), (*A, ZB), (*A, za), (*a, za), 'brick')
    M.quad((*Bq, ZB), (*b, ZB), (*b, zb), (*Bq, zb), 'brick')
    M.quad((*south.at(s0, 2.33), za), (*south.at(s1, 2.33), zb),
           (*south.at(s1, 2.97), zb), (*south.at(s0, 2.97), za), 'concrete')
NAME = 'KIMBROUGH MUSIC BUILDING'
FONT = {   # a small block font, five rows from the top
    'K': ('X..X', 'X.X.', 'XX..', 'X.X.', 'X..X'), 'I': ('XXX', '.X.', '.X.', '.X.', 'XXX'),
    'M': ('X...X', 'XX.XX', 'X.X.X', 'X...X', 'X...X'), 'B': ('XXX.', 'X..X', 'XXX.', 'X..X', 'XXX.'),
    'R': ('XXX.', 'X..X', 'XXX.', 'X.X.', 'X..X'), 'O': ('.XX.', 'X..X', 'X..X', 'X..X', '.XX.'),
    'U': ('X..X', 'X..X', 'X..X', 'X..X', '.XX.'), 'G': ('.XXX', 'X...', 'X.XX', 'X..X', '.XXX'),
    'H': ('X..X', 'X..X', 'XXXX', 'X..X', 'X..X'), 'S': ('.XXX', 'X...', '.XX.', '...X', 'XXX.'),
    'C': ('.XXX', 'X...', 'X...', 'X...', '.XXX'), 'L': ('X...', 'X...', 'X...', 'X...', 'XXXX'),
    'D': ('XXX.', 'X..X', 'X..X', 'X..X', 'XXX.'), 'N': ('X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X'),
}
PX = 0.065                                            # one block of the font, in metres
width = sum((len(FONT[ch][0]) + 1) if ch != ' ' else 2 for ch in NAME) - 1
s_mid = 8.3
gn = g_at(south, s_mid)
zt = gn + 4.7                                         # the top of the letters
col = s_mid - width * PX / 2
for ch in NAME:
    if ch == ' ':
        col += 2 * PX
        continue
    rows = FONT[ch]
    for r, line in enumerate(rows):
        c = 0
        while c < len(line):
            if line[c] != 'X':
                c += 1
                continue
            e = c
            while e < len(line) and line[e] == 'X':
                e += 1
            wall(south.at(col + c * PX, 0.04), south.at(col + e * PX, 0.04), zt - (r + 1) * PX, zt - r * PX, 'iron')
            c = e
    col += (len(rows[0]) + 1) * PX

# ---- 5. windows ---------------------------------------------------------------------------
# a tall window over the canopy, in the strip beside the drum
gs = g_at(sides[12], sides[12].L - 1.1)
window(sides[12], sides[12].L - 1.1, 0.8, CZ + 0.9, CZ + 2.3)
# the half-round stair bay: a dark slot in each face, and a grey ledge round it
for i in range(3, 10):
    side = sides[i]
    if side.L > 1.4:
        g = g_at(side, side.L / 2)
        window(side, side.L / 2, 0.5, g + 0.8, g + 4.3, 'glass_dark' if i % 2 else lit())
    g = g_at(side, 0)
    band(side.a, side.b, g + 2.4, g + 2.6, 0.25, 'cap', ends=False)
# the low annex: a long window under a grey ledge
side = sides[1]
g = max(g_at(side, 1.5), g_at(side, side.L - 1.5))
for s in (2.5, 6.0, 9.5):
    window(side, s, 2.4, g + 1.0, g + 3.2)
band(side.at(1.0), side.at(side.L - 1.0), g + 3.5, g + 3.7, 0.4, 'cap')
# the west wing's west face and north face: tall windows in pairs of floors
for side, ss in ((sides[27], (4.0, 9.5, 15.0, 20.5, 26.0)), (sides[26], (3.0, 7.5, 12.0, 16.5, 21.0))):
    for s in ss:
        g = g_at(side, s)
        window(side, s, 1.0, g + 1.0, g + 3.4)
        window(side, s, 1.0, g + 4.6, g + 7.0)
# the north block's saw-tooth: a tall window in each face that looks north-east
for i in (21, 23, 25):
    side = sides[i]
    for k, s in enumerate((side.L * 0.3, side.L * 0.7) if side.L > 6 else (side.L / 2,)):
        g = g_at(side, s)
        window(side, s, 1.2, g + 1.0, min(g + 9.5, 15.0 - 1.4))
# the hall's long north-east face, high above the falling ground: windows to its low floors
side = sides[17]
for s in (5.0, 9.0, 13.0, 17.0, 21.0, 25.0, 29.0):
    g = g_at(side, s)
    window(side, s, 1.4, g + 1.0, g + 3.2)
    if g < 3.0:
        window(side, s, 1.4, g + 4.4, g + 6.6)

# ---- 6. on the hall's roof: the cream box over the drum, a brick panel on it, and the machinery
M.box(6.5, 16.0, -25.2, -19.0, 24.0 - ROOF_DROP, 26.6, 'cream', skip=('B',))
band(Vector((6.5, -25.2)), Vector((16.0, -25.2)), 26.35, 26.6, 0.06, 'cap', ends=False)
M.box(11.0, 15.0, -25.26, -25.2, 24.6, 25.9, 'brick', skip=('B', 'N'))
M.box(9.0, 15.0, 8.0, 16.0, 24.0 - ROOF_DROP, 26.0, 'cap', skip=('B',))
for u in (10.0, 12.0, 14.0):   # the machinery's louvre lines
    M.box(u - 0.05, u + 0.05, 7.94, 8.0, 24.0, 25.6, 'panel', skip=('B', 'T', 'N'))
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
