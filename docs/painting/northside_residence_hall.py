# Builds Northside Residence Hall for Pullman Live, remade from photos (decision 0103): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of it at dusk. It is a five-storey U of residence wings round a raised
# courtyard, with the Northside Commons at its south tip:
#   - dark red-brown brick walls with columns of windows on light grey panel strips, a top floor
#     clad in dark grey panels and a pale parapet;
#   - two-storey glass lounges at its corners, and rows of balconies with white rails on its
#     face to the road;
#   - the commons, two storeys with a glass ground floor on columns, under a flat roof;
#   - the courtyard deck over the commons' rooms, with planting beds and a small pavilion;
#   - the NORTHSIDE COMMONS sign on a low wall by the road, and lamps along the walk.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Its walls follow the outline's
# angles, so it is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I northside_residence_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Northside Residence Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/northside_residence_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'northside_residence_hall'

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
    'brick': ('brick', (0.26, 0.075, 0.05)),          # the dark red-brown brick
    'panel': ('trim', (0.5, 0.51, 0.52)),             # the light grey panel strips behind the windows
    'metal': ('siding', (0.11, 0.12, 0.13)),          # the top floor's dark grey cladding
    'frame': ('trim', (0.07, 0.07, 0.08)),            # window frames and mullions
    'coping': ('trim', (0.6, 0.6, 0.58)),             # the pale parapet capping
    'concrete': ('stone', (0.5, 0.48, 0.45)),         # the foot of the walls, columns, the sign's wall
    'deck': ('stone', (0.42, 0.4, 0.37)),             # the courtyard deck
    'plant': ('flat_roof', (0.1, 0.2, 0.06)),         # its planting beds
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the pale flat roofs
    'box': ('siding', (0.4, 0.41, 0.42)),             # the stair and lift towers on the roof
    'rail': ('trim', (0.85, 0.86, 0.84)),             # the balconies' white rails
    'slab': ('stone', (0.56, 0.55, 0.52)),            # the balconies' slabs
    'sign': ('trim', (0.12, 0.11, 0.1)),              # the sign's dark panel
    'letters': ('trim', (0.86, 0.83, 0.74)),          # its pale letters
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
# ---- 1. the plan (OpenStreetMap's outline, split where the survey's heights change) ---------
# The five-storey U, anticlockwise: its outer walls are the outline's, its inner walls face the
# courtyard deck and the commons, as the lidar survey shows them.
U_PLAN = [(-25.9, -12.7), (-18.3, -24.6), (-17.0, -23.4), (-13.4, -27.8), (-9.5, -21.0), (-6.0, -14.0),
          (-12.5, -6.0), (-13.0, 10.5), (21.0, 10.5), (5.0, -13.0), (5.0, -20.0), (8.5, -24.8),
          (36.6, -2.0), (45.2, 4.1), (33.8, 17.4), (26.7, 26.4), (5.2, 24.2), (5.3, 22.4),
          (-20.3, 19.9), (-20.5, 21.2), (-36.0, 19.4)]
COMMONS = [(-13.4, -27.8), (-7.7, -37.7), (6.0, -26.8), (8.5, -24.8), (5.0, -20.0), (5.0, -13.0),
           (-6.0, -14.0), (-9.5, -21.0)]
DECK = [(-13.0, 10.5), (-12.5, -6.0), (-6.0, -14.0), (5.0, -13.0), (21.0, 10.5)]
TOP, PARAPET = 20.0, 20.6        # the wings' roof and parapet, from the lidar survey
C_TOP, C_PAR = 9.4, 9.9          # the commons'
DECK_Z = 6.0                     # the courtyard deck
G0 = 1.2                         # the ground floor
FLOORS = [(G0, 5.0), (5.0, 8.6), (8.6, 12.2), (12.2, 15.8), (15.8, TOP)]   # five storeys
BAY = 3.6


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(U_PLAN) > 0 and area(COMMONS) > 0 and area(DECK) > 0


def foot(p):
    return ground(*p) - 0.6


def flat(pts, z, mat):
    """A flat roof or deck over the polygon pts (anticlockwise), cut into triangles."""
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def window(side, s0, s1, z0, z1, mat=None):
    """A window: its dark frame and its glass."""
    fa, fb = side.at(s0 - 0.09, 0.03), side.at(s1 + 0.09, 0.03)
    M.quad((*fa, z0 - 0.09), (*fb, z0 - 0.09), (*fb, z1 + 0.09), (*fa, z1 + 0.09), 'frame')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None):
    """A wall from s0 to s1 along side, up to z1, in pieces so that its foot (z0f(p)) follows the ground."""
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 4.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n), side.at(s0 + (s1 - s0) * (i + 1) / n)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def parapet(side, z_top, mat='coping'):
    """The parapet's capping along side, standing 0.05 proud."""
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.3), (*b, z_top - 0.3), (*b, z_top), (*a, z_top), mat)
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), mat)


def residence(side, z_from=None, lounges=(), balconies=False):
    """A wing's wall: brick to the top floor, dark panels above, columns of windows on light grey
    strips, the ground floor's windows where the ground leaves room, glass lounges at the
    `lounges` ends ('a' or 'b') and balconies if asked."""
    zf = (lambda p: z_from) if z_from is not None else foot
    piece_wall(side, zf, FLOORS[-1][0], 'brick')
    piece_wall(side, lambda p: FLOORS[-1][0], PARAPET, 'metal')
    band(side.a, side.b, FLOORS[-1][0] - 0.25, FLOORS[-1][0], 0.06, 'coping', ends=False)
    if z_from is None:
        band(side.a, side.b, G0 - 0.6, G0 + 0.3, 0.05, 'concrete', ends=False)
        band(side.a, side.b, FLOORS[1][0] - 0.2, FLOORS[1][0] + 0.25, 0.08, 'metal', ends=False)   # the dark course over the ground floor
    parapet(side, PARAPET)
    n = max(1, int(side.L // BAY))
    m = (side.L - n * BAY) / 2
    for k in range(n):
        s0 = m + k * BAY
        sm = s0 + BAY / 2
        g = ground(*side.at(sm)) if z_from is None else z_from
        end = 'a' if k == 0 else 'b' if k == n - 1 else None
        if end in lounges and n > 2:      # a two-storey glass lounge at the corner
            a, b = side.at(s0 + 0.2, 0.06), side.at(s0 + BAY - 0.2, 0.06)
            za, zb = FLOORS[2][0] + 0.2, FLOORS[3][1] - 0.25
            M.quad((*side.at(s0 + 0.05, 0.03), za - 0.15), (*side.at(s0 + BAY - 0.05, 0.03), za - 0.15),
                   (*side.at(s0 + BAY - 0.05, 0.03), zb + 0.15), (*side.at(s0 + 0.05, 0.03), zb + 0.15), 'frame')
            M.quad((*a, za), (*b, za), (*b, zb), (*a, zb), 'glass')
            for f in (0.33, 0.66):
                c0, c1 = side.at(s0 + BAY * f - 0.04, 0.08), side.at(s0 + BAY * f + 0.04, 0.08)
                M.quad((*c0, za), (*c1, za), (*c1, zb), (*c0, zb), 'frame')
            M.quad((*a, FLOORS[3][0] - 0.06), (*b, FLOORS[3][0] - 0.06), (*b, FLOORS[3][0] + 0.06), (*a, FLOORS[3][0] + 0.06), 'frame')
            rows = [FLOORS[1], FLOORS[4]]
        else:
            if k % 2 == 0:                # the light grey strip up the brick floors
                a, b = side.at(sm - 1.05, 0.02), side.at(sm + 1.05, 0.02)
                z0s = max(FLOORS[1][0] + 0.25, g + 0.3)
                if z0s < FLOORS[3][1] - 0.4:
                    M.quad((*a, z0s), (*b, z0s), (*b, FLOORS[3][1] - 0.35), (*a, FLOORS[3][1] - 0.35), 'panel')
            rows = FLOORS[1:]
        for z0, z1 in rows:
            wz0, wz1 = z0 + 0.75, z1 - 0.75
            if wz0 > g + 0.3:
                window(side, sm - 0.7, sm + 0.7, wz0, wz1)
        z0, z1 = FLOORS[0]
        if z0 + 0.8 > g + 0.3 and z_from is None:
            window(side, sm - 0.7, sm + 0.7, z0 + 0.8, z1 - 0.9)
        if balconies and end is None:
            for z0, z1 in FLOORS[1:]:
                a, b = side.at(sm - 1.35), side.at(sm + 1.35)
                A, B = side.at(sm - 1.35, 1.4), side.at(sm + 1.35, 1.4)
                M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), 'slab')
                M.quad((*A, z0 - 0.2), (*B, z0 - 0.2), (*B, z0), (*A, z0), 'slab')
                M.quad((*b, z0 - 0.2), (*a, z0 - 0.2), (*A, z0 - 0.2), (*B, z0 - 0.2), 'slab')
                M.quad((*A, z0), (*B, z0), (*B, z0 + 1.05), (*A, z0 + 1.05), 'rail')
                wall(a, A, z0, z0 + 1.05, 'rail')
                wall(B, b, z0, z0 + 1.05, 'rail')


# ---- 2. the five-storey wings -----------------------------------------------------------------
UP = [Vector(p) for p in U_PLAN]
U_SIDES = [Side(UP[i], UP[(i + 1) % len(UP)]) for i in range(len(UP))]
ON_COMMONS = {3, 4, 9, 10}        # sides standing on the commons' roof
ON_DECK = {5, 6, 7, 8}            # sides standing on the courtyard deck
LOUNGES = {2: ('a', 'b'), 12: ('a', 'b'), 0: ('b',), 20: ('a',), 13: ('a',), 19: ('b',)}
for i, sd in enumerate(U_SIDES):
    if sd.L < 2.5:
        piece_wall(sd, foot, FLOORS[-1][0], 'brick')
        piece_wall(sd, lambda p: FLOORS[-1][0], PARAPET, 'metal')
        parapet(sd, PARAPET)
        continue
    if i in ON_COMMONS:
        residence(sd, z_from=C_TOP)
    elif i in ON_DECK:
        residence(sd, z_from=DECK_Z)
    else:
        residence(sd, lounges=LOUNGES.get(i, ()), balconies=(i == 11))
flat(U_PLAN, TOP, 'roof')
# the stair and lift towers on the roof, where the survey shows them
for x0, x1, y0, y1, zt in ((-21.0, -15.5, 1.0, 13.5, 22.8), (5.5, 10.0, 15.5, 22.5, 22.9), (24.0, 30.0, 1.0, 9.5, 22.8)):
    M.box(x0, x1, y0, y1, TOP, zt, 'box', skip=('B',))
    M.box(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, zt, zt + 0.2, 'coping', skip=('B',))

# ---- 3. the commons at the south tip ------------------------------------------------------------
CP = [Vector(p) for p in COMMONS]
C_SIDES = [Side(CP[i], CP[(i + 1) % len(CP)]) for i in range(len(CP))]
for i, sd in enumerate(C_SIDES):
    if i in (3, 4, 6, 7):             # against the wings
        continue
    if i == 5:                         # facing the deck: glass between brick piers
        piece_wall(sd, lambda p: DECK_Z, C_PAR, 'brick')
        n = max(1, int(sd.L // 3.0))
        for k in range(n):
            sm = sd.L * (k + 0.5) / n
            window(sd, sm - 1.1, sm + 1.1, DECK_Z + 0.4, C_TOP - 0.5)
        parapet(sd, C_PAR)
        continue
    # the road sides: a glass ground floor set back behind concrete columns, brick above
    piece_wall(sd, foot, G0, 'concrete')
    ga, gb = sd.at(0, -1.2), sd.at(sd.L, -1.2)
    wall(ga, gb, G0, 5.0, 'glass')
    n = max(1, int(sd.L // 2.0))
    for k in range(n + 1):
        s = sd.L * k / n
        c0, c1 = sd.at(s - 0.06, -1.15), sd.at(s + 0.06, -1.15)
        M.quad((*c0, G0), (*c1, G0), (*c1, 5.0), (*c0, 5.0), 'frame')
    M.quad((*sd.a, 5.0), (*sd.b, 5.0), (*gb, 5.0), (*ga, 5.0), 'concrete')   # the soffit over the glass
    for k in range(int(sd.L // 5.0) + 1):
        c = sd.at(min(max(sd.L * k / max(1, int(sd.L // 5.0)), 0.3), sd.L - 0.3), -0.3)
        M.box(c.x - 0.22, c.x + 0.22, c.y - 0.22, c.y + 0.22, ground(c.x, c.y) - 0.4, 5.0, 'concrete', skip=('T', 'B'))
    piece_wall(sd, lambda p: 5.0, C_PAR, 'brick')
    band(sd.a, sd.b, 4.8, 5.2, 0.06, 'concrete', ends=False)
    n = max(1, int(sd.L // 3.0))
    for k in range(n):
        sm = sd.L * (k + 0.5) / n
        window(sd, sm - 1.05, sm + 1.05, 5.8, C_TOP - 0.45)
    parapet(sd, C_PAR)
flat(COMMONS, C_TOP, 'roof')
for x, y in ((-4.0, -30.0), (1.0, -25.5)):     # its rooftop units
    M.box(x - 1.2, x + 1.2, y - 0.9, y + 0.9, C_TOP, C_TOP + 1.3, 'box', skip=('B',))

# ---- 4. the courtyard deck, its planting beds and pavilion --------------------------------------
flat(DECK, DECK_Z, 'deck')
for x, y, w, d in ((-8.0, 4.0, 6.0, 3.0), (2.0, 6.5, 7.0, 2.5), (13.0, 6.0, 4.0, 2.5), (-7.0, -5.0, 3.0, 4.0)):
    M.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, DECK_Z, DECK_Z + 0.5, 'concrete', skip=('B', 'T'))
    M.poly([(x - w / 2, y - d / 2, DECK_Z + 0.5), (x + w / 2, y - d / 2, DECK_Z + 0.5), (x + w / 2, y + d / 2, DECK_Z + 0.5),
            (x - w / 2, y + d / 2, DECK_Z + 0.5)], 'plant')
PAV = [(1.0, -10.0), (8.0, -6.5), (8.0, -1.0), (2.5, -1.0)]
PV = [Vector(p) for p in PAV]
for i in range(len(PV)):
    sd = Side(PV[i], PV[(i + 1) % len(PV)])
    piece_wall(sd, lambda p: DECK_Z, 12.0, 'brick')
    n = max(1, int(sd.L // 2.6))
    for k in range(n):
        sm = sd.L * (k + 0.5) / n
        window(sd, sm - 0.9, sm + 0.9, DECK_Z + 0.5, DECK_Z + 2.9)
        window(sd, sm - 0.9, sm + 0.9, DECK_Z + 3.7, 11.4)
    parapet(sd, 12.0)
flat(PAV, 11.7, 'roof')

# ---- 5. the sign by the road and the lamps along the walk ---------------------------------------
FONT = {   # 5 x 7 block letters, top row first
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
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


# the low concrete wall with its dark panel, square to the road face, 9 m out from it
ROAD = U_SIDES[11]
sc = 8.0
base = ROAD.at(sc, 9.0)
SG = Side(ROAD.at(sc - 3.2, 9.0), ROAD.at(sc + 3.2, 9.0))     # facing the road
gs = min(ground(*SG.a), ground(*SG.b))
back = Side(SG.b + ROAD.n * -0.5, SG.a + ROAD.n * -0.5)
M.quad((*SG.a, gs - 0.3), (*SG.b, gs - 0.3), (*SG.b, gs + 1.3), (*SG.a, gs + 1.3), 'concrete')
M.quad((*back.a, gs - 0.3), (*back.b, gs - 0.3), (*back.b, gs + 1.3), (*back.a, gs + 1.3), 'concrete')
M.quad((*SG.a, gs + 1.3), (*SG.b, gs + 1.3), (*back.a, gs + 1.3), (*back.b, gs + 1.3), 'concrete')
wall(back.b, SG.a, gs - 0.3, gs + 1.3, 'concrete')
wall(SG.b, back.a, gs - 0.3, gs + 1.3, 'concrete')
pa, pb = SG.at(0.25, 0.03), SG.at(SG.L - 0.25, 0.03)
M.quad((*pa, gs + 0.25), (*pb, gs + 0.25), (*pb, gs + 1.1), (*pa, gs + 1.1), 'sign')
TEXT = 'NORTHSIDE COMMONS'
U = 0.05
length = sum(U * 3 if ch == ' ' else U * 6 for ch in TEXT) - U
st = SG.L / 2 - length / 2
zb = gs + 0.675 - 3.5 * U
for ch in TEXT:
    if ch == ' ':
        st += U * 3
        continue
    for c0, c1, r0, r1 in glyph_rects(ch):
        a, b = SG.at(st + c0 * U, 0.05), SG.at(st + c1 * U, 0.05)
        M.quad((*a, zb + (7 - r1) * U), (*b, zb + (7 - r1) * U), (*b, zb + (7 - r0) * U), (*a, zb + (7 - r0) * U), 'letters')
    st += U * 6
for s in (2.0, 14.0, 26.0, 34.0):     # lamp posts along the walk by the road face
    c = ROAD.at(s, 5.0)
    g = ground(c.x, c.y)
    M.box(c.x - 0.07, c.x + 0.07, c.y - 0.07, c.y + 0.07, g, g + 4.0, 'frame')
    M.sphere((c.x, c.y, g + 4.25), 0.24, 'lamp')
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
