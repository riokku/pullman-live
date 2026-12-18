# Builds Cleveland Hall for Pullman Live, remade from photos (decision 0105): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of it. It is a long cream concrete hall, home of the College of Education:
#   - a deep pale green metal fascia round its roof, sloping out over a warm orange soffit, with
#     the top floor's windows tucked in under it between cream piers;
#   - deep cream sun-shade frames round the windows of the east half of its south front, and a
#     tall glass bay with white mullions in its middle;
#   - a glass ground floor under a broad canopy along the south front;
#   - a rounded green metal plant room on the roof, a low wing to the east and a wing to the
#     north at its west end.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). It's built square in its own frame
# (u along, v across) and turned about 2.9 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I cleveland_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Cleveland Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/cleveland_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'cleveland_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u along (east), v across (north), turned 2.9 degrees ------------
TURN = math.radians(2.85)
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
    'cream': ('trim', (0.6, 0.55, 0.42)),             # the cream concrete walls
    'cream_lo': ('trim', (0.5, 0.46, 0.35)),          # their undersides and returns, a shade darker
    'fascia': ('iron', (0.36, 0.42, 0.35)),             # the pale green metal fascia and plant room
    'soffit': ('wood', (0.55, 0.22, 0.06)),           # the warm orange soffit under the fascia
    'mullion': ('trim', (0.78, 0.78, 0.75)),          # the glass bay's white mullions
    'frame': ('trim', (0.08, 0.08, 0.08)),            # window frames
    'rail': ('iron', (0.45, 0.17, 0.04)),             # the orange rails in the sun-shade frames
    'roof': ('flat_roof', (0.55, 0.55, 0.52)),        # the flat roofs
    'concrete': ('stone', (0.45, 0.43, 0.39)),        # columns, steps and the walls' foot
    'post': ('iron', (0.12, 0.16, 0.12)),             # lamp posts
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
# ---- 1. the plan, in the hall's own frame (OpenStreetMap's outline, squared) ------------------
PLAN = [(-37.6, -18.6), (36.4, -18.6), (36.4, 0.9), (3.4, 0.9), (3.4, 5.5), (0.2, 5.5), (0.2, 0.9),
        (-7.3, 0.9), (-7.3, 13.1), (-37.6, 13.1)]
PV = [Vector(p) for p in PLAN]
SIDES = [Side(PV[i], PV[(i + 1) % len(PV)]) for i in range(len(PV))]
SOUTH, EAST = SIDES[0], SIDES[1]
G_TOP = 4.0                                   # the first floor, level with the canopy's top
FLOORS = [(G_TOP, 7.5), (7.5, 11.0), (11.0, 14.6)]
SOFFIT, ROOF, FASCIA_TOP = 14.7, 15.9, 16.25  # the survey's roof is about 16 m
FO = 1.1                                      # how far the fascia's foot reaches out
BAY = 3.6
SHADES = (6.5, 36.4)                          # where the sun-shade frames run along the south front
GLASS_BAY = (-6.0, 6.0)                       # the tall glass bay in the middle of the south front
EAST_TOP, TOWER_TOP = 4.2, 12.0


def u_of(side, s):
    return side.at(s).x


def window(side, s0, s1, z0, z1, out=0.03, mat=None):
    """A window: its dark frame and its glass."""
    fa, fb = side.at(s0 - 0.08, out), side.at(s1 + 0.08, out)
    M.quad((*fa, z0 - 0.08), (*fb, z0 - 0.08), (*fb, z1 + 0.08), (*fa, z1 + 0.08), 'frame')
    ga, gb = side.at(s0, out + 0.02), side.at(s1, out + 0.02)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def fascia(side):
    """The green metal fascia sloping out over the orange soffit, wrapping round the corners."""
    t, n = side.t, side.n
    a_lo, b_lo = side.a + n * FO - t * FO, side.b + n * FO + t * FO
    a_hi, b_hi = side.a + n * 0.15 - t * 0.15, side.b + n * 0.15 + t * 0.15
    M.quad((*a_lo, SOFFIT), (*b_lo, SOFFIT), (*b_hi, FASCIA_TOP), (*a_hi, FASCIA_TOP), 'fascia')
    M.quad((*a_lo, SOFFIT - 0.3), (*b_lo, SOFFIT - 0.3), (*b_lo, SOFFIT + 0.05), (*a_lo, SOFFIT + 0.05), 'soffit')   # its orange edge
    M.quad((*side.a, SOFFIT - 0.3), (*side.b, SOFFIT - 0.3), (*b_lo, SOFFIT - 0.3), (*a_lo, SOFFIT - 0.3), 'soffit')
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)          # the parapet's inner face and top
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, FASCIA_TOP), (*bi, FASCIA_TOP), 'fascia')
    M.quad((*a_hi, FASCIA_TOP), (*b_hi, FASCIA_TOP), (*bi, FASCIA_TOP), (*ai, FASCIA_TOP), 'fascia')


def wall_piece(side, s0, s1, z0f, z1, mat='cream'):
    n = max(1, int(math.ceil((s1 - s0) / 4.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n), side.at(s0 + (s1 - s0) * (i + 1) / n)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def foot(p):
    return ground_l(p.x, p.y) - 0.6


def bays(side, s0, s1):
    n = max(1, int(round((s1 - s0) / BAY)))
    w = (s1 - s0) / n
    return [(s0 + k * w, s0 + (k + 1) * w) for k in range(n)]


def top_floor(side, s0, s1):
    """The top floor's tall windows tucked under the soffit, between cream piers."""
    for b0, b1 in bays(side, s0, s1):
        window(side, b0 + 0.45, b1 - 0.45, FLOORS[2][0] + 0.7, SOFFIT - 0.1)
    band(side.at(s0), side.at(s1), FLOORS[2][0] + 0.35, FLOORS[2][0] + 0.6, 0.12, 'cream_lo', ends=False)


def plain(side, z_from=None, s0=0.0, s1=None, punched=True):
    """A cream wall: punched windows on the middle floors, the top floor under the fascia, and
    ground-floor windows where the ground leaves room."""
    s1 = side.L if s1 is None else s1
    zf = foot if z_from is None else (lambda p: z_from)
    wall_piece(side, s0, s1, zf, SOFFIT)
    top_floor(side, s0, s1)
    for b0, b1 in bays(side, s0, s1):
        m = (b0 + b1) / 2
        g = ground_l(*side.at(m)) if z_from is None else z_from
        if punched:
            for z0, z1 in FLOORS[:2]:
                if z0 + 0.9 > g + 0.4:
                    window(side, m - 0.8, m + 0.8, z0 + 0.9, z1 - 0.75)
        if z_from is None and g + 0.5 < G_TOP - 1.4:
            window(side, m - 0.8, m + 0.8, max(g + 0.5, 0.9), G_TOP - 0.8)


# ---- 2. the walls -----------------------------------------------------------------------------------
for i, sd in enumerate(SIDES):
    fascia(sd)
    if i == 0:
        continue
    if i == 1:
        plain(sd, z_from=EAST_TOP)
    elif i in (3, 4, 5):          # the stair bump on the north side: plain, a slot of glass
        wall_piece(sd, 0, sd.L, foot, SOFFIT)
        if sd.L > 3.0:
            window(sd, sd.L / 2 - 0.5, sd.L / 2 + 0.5, 1.0, SOFFIT - 1.0)
    elif i == 9:                  # the west end: mostly blank, as the photo's left end
        plain(sd, punched=False)
    else:
        plain(sd)

# the south front: a glass ground floor under the canopy, the glass bay, the sun-shade frames
S = SOUTH
wall_piece(S, 0, S.L, foot, G_TOP - 0.3, 'concrete')        # a low foot under the glass
for b0, b1 in bays(S, 0, S.L):
    g = max(ground_l(*S.at(b0)), ground_l(*S.at(b1)))
    window(S, b0 + 0.15, b1 - 0.15, g + 0.15, G_TOP - 0.45)
for s in (12.0, 30.0, 52.0):                                  # doors
    g = ground_l(*S.at(s))
    a, b = S.at(s - 1.0, 0.07), S.at(s + 1.0, 0.07)
    M.quad((*a, g), (*b, g), (*b, g + 2.4), (*a, g + 2.4), 'door')
s_bay0, s_bay1 = GLASS_BAY[0] - S.a.x, GLASS_BAY[1] - S.a.x
s_sh0, s_sh1 = SHADES[0] - S.a.x, SHADES[1] - S.a.x
wall_piece(S, 0, S.L, lambda p: G_TOP - 0.3, SOFFIT)
top_floor(S, 0, S.L)
# the plain west part of the front: a few windows only, as in the photo
for b0, b1 in bays(S, 0, s_bay0 - 0.6):
    m = (b0 + b1) / 2
    if int(m / BAY) % 3 == 1:
        window(S, m - 0.7, m + 0.7, FLOORS[1][0] + 0.9, FLOORS[1][1] - 0.75)
# the glass bay: a grid of white mullions in a cream frame
a, b = S.at(s_bay0, 0.05), S.at(s_bay1, 0.05)
z0, z1 = G_TOP + 0.3, FLOORS[1][1] - 0.2
M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'glass')
for k in range(9):
    s = s_bay0 + (s_bay1 - s_bay0) * k / 8
    c0, c1 = S.at(s - 0.09, 0.12), S.at(s + 0.09, 0.12)
    M.quad((*c0, z0), (*c1, z0), (*c1, z1), (*c0, z1), 'mullion')
for z in (z0, z0 + 1.8, FLOORS[0][1], FLOORS[0][1] + 1.8, z1):
    M.quad((*S.at(s_bay0, 0.12), z - 0.08), (*S.at(s_bay1, 0.12), z - 0.08), (*S.at(s_bay1, 0.12), z + 0.08), (*S.at(s_bay0, 0.12), z + 0.08), 'mullion')
for s in (s_bay0 - 0.5, s_bay1):                              # the frame's piers
    pier(S, s + 0.25, 0.5, 0.45, G_TOP, z1 + 0.4, 'cream')
band(S.at(s_bay0 - 0.5), S.at(s_bay1 + 0.5), z1, z1 + 0.4, 0.45, 'cream', ends=True)
# between the glass bay and the frames: punched windows
for b0, b1 in (bays(S, s_bay1 + 0.6, s_sh0) if s_sh0 - s_bay1 > 2.5 else []):
    m = (b0 + b1) / 2
    for z0f, z1f in FLOORS[:2]:
        window(S, m - 0.8, m + 0.8, z0f + 0.9, z1f - 0.75)
# the sun-shade frames: fins and shelves standing out a metre, windows set in, orange rails low down
OUT = 1.0
bl = bays(S, s_sh0, s_sh1)
for b0, b1 in bl:
    for (z0f, z1f), rail in zip(FLOORS[:2], (True, False)):
        window(S, b0 + 0.3, b1 - 0.3, z0f + 0.35, z1f - 0.35)
        if rail:
            ra, rb = S.at(b0 + 0.12, OUT - 0.05), S.at(b1 - 0.12, OUT - 0.05)
            M.quad((*ra, z0f + 0.12), (*rb, z0f + 0.12), (*rb, z0f + 1.05), (*ra, z0f + 1.05), 'rail')
            M.quad((*rb, z0f + 0.12), (*ra, z0f + 0.12), (*ra, z0f + 1.05), (*rb, z0f + 1.05), 'rail')
for s in [b0 for b0, b1 in bl] + [bl[-1][1]]:
    pier(S, s, 0.24, OUT, G_TOP, FLOORS[1][1] + 0.12, 'cream')
for z in (G_TOP, FLOORS[0][1], FLOORS[1][1]):
    band(S.at(s_sh0), S.at(s_sh1), z - 0.12, z + 0.12, OUT, 'cream', ends=True)

# ---- 3. the canopy along the south front -----------------------------------------------------------
C1 = -3.2                         # how far its front edge stands out from the wall
fa, fb = S.at(-0.2, -C1), S.at(S.L + 0.2, -C1)
M.quad((*S.at(-0.2, 0), G_TOP + 0.15), (*S.at(S.L + 0.2, 0), G_TOP + 0.15), (*fb, G_TOP + 0.15), (*fa, G_TOP + 0.15), 'roof')
M.quad((*fb, G_TOP - 0.3), (*S.at(S.L + 0.2, 0), G_TOP - 0.3), (*S.at(-0.2, 0), G_TOP - 0.3), (*fa, G_TOP - 0.3), 'cream_lo')
wall(fa, fb, G_TOP - 0.3, G_TOP + 1.0, 'cream')                 # its front edge and parapet
M.quad((*S.at(-0.2, -C1 + 0.25), G_TOP + 1.0), (*S.at(S.L + 0.2, -C1 + 0.25), G_TOP + 1.0), (*fb, G_TOP + 1.0), (*fa, G_TOP + 1.0), 'cream')
wall(S.at(S.L + 0.2, -C1 + 0.25), S.at(-0.2, -C1 + 0.25), G_TOP + 0.15, G_TOP + 1.0, 'cream')
for e, sgn in ((-0.2, -1), (S.L + 0.2, 1)):
    p, q = S.at(e, 0), S.at(e, -C1)
    if sgn < 0:
        wall(p, q, G_TOP - 0.3, G_TOP + 1.0, 'cream')
    else:
        wall(q, p, G_TOP - 0.3, G_TOP + 1.0, 'cream')
for k in range(11):
    s = 0.6 + (S.L - 1.2) * k / 10
    c = S.at(s, -C1 - 0.4)
    g = ground_l(c.x, c.y)
    M.box(c.x - 0.22, c.x + 0.22, c.y - 0.22, c.y + 0.22, g - 0.4, G_TOP - 0.3, 'concrete', skip=('T', 'B'))

# ---- 4. the roofs, the plant room, the east wing and its stair tower --------------------------------
flat(PLAN, ROOF, 'roof')
R0 = 2.4                                    # the plant room, with rounded ends
pts = []
for cx, cy, a0 in ((1.5 - R0, -16.0 + R0, -90), (1.5 - R0, -8.0 - R0, 0), (-7.0 + R0, -8.0 - R0, 90), (-7.0 + R0, -16.0 + R0, 180)):
    for k in range(4):
        a = math.radians(a0 + k * 30)
        pts.append(Vector((cx + R0 * math.cos(a), cy + R0 * math.sin(a))))
for i in range(len(pts)):
    p, q = pts[i], pts[(i + 1) % len(pts)]
    M.quad((*p, ROOF), (*q, ROOF), (*q, 19.2), (*p, 19.2), 'fascia')
M.poly([(*p, 19.2) for p in pts], 'roof')
for x, y in ((14.0, -6.0), (22.0, -12.0), (-22.0, -4.0), (-28.0, 6.0)):     # smaller roof units
    M.box(x - 1.1, x + 1.1, y - 0.8, y + 0.8, ROOF, ROOF + 1.1, 'concrete', skip=('B',))

EW = [Vector(p) for p in ((36.4, -20.5), (42.8, -20.5), (42.8, 0.5), (36.4, 0.5))]
for i in range(3):                           # the east wing's south, east and north walls
    sd = Side(EW[i], EW[i + 1])
    wall_piece(sd, 0, sd.L, foot, EAST_TOP)
    band(sd.a, sd.b, EAST_TOP - 0.35, EAST_TOP + 0.25, 0.08, 'fascia', ends=False)
    for b0, b1 in bays(sd, 0.4, sd.L - 0.4):
        m = (b0 + b1) / 2
        g = ground_l(*sd.at(m))
        if g + 0.6 < EAST_TOP - 1.2:
            window(sd, m - 1.1, m + 1.1, max(g + 0.6, 0.8), EAST_TOP - 0.8)
wall_piece(Side(EW[0], Vector((36.4, -18.6))), 0, 1.9, foot, EAST_TOP)
M.poly([(p.x, p.y, EAST_TOP - 0.1) for p in EW], 'roof')
M.box(38.5, 42.8, -4.5, 0.5, EAST_TOP - 0.1, TOWER_TOP, 'cream', skip=('B',))
band(Vector((38.5, -4.5)), Vector((42.8, -4.5)), TOWER_TOP - 0.6, TOWER_TOP, 0.12, 'fascia', ends=True)

# ---- 5. lamps along the south walk ------------------------------------------------------------------
for u in (-30.0, -12.0, 8.0, 26.0):
    v = -25.0
    g = ground_l(u, v)
    M.box(u - 0.07, u + 0.07, v - 0.07, v + 0.07, g, g + 3.8, 'post')
    M.sphere((u, v, g + 4.05), 0.24, 'lamp')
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
