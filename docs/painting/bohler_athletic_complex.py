# Builds the Bohler Athletic Complex (Bohler Gym) for Pullman Live, remade from photos (decision
# 0083): its true shape, painted in the storybook style.
#
# Measured from the 2024 lidar survey (the heights of every roof) and the aerial photo, and drawn
# from old photos of the gym:
#   - the 1929 gym: a tall brick block with a pale stone base storey, a stone cornice, an attic
#     storey with small windows and round windows near its ends, stone medallions with the Cougar's
#     head on the brick, and the main entrance in the middle of the south side under a stone
#     balcony, with three tall windows and their pediments above it;
#   - the hall's roof: a low light grey gable running east to west between two dark flat strips with
#     their roof vents, all behind the parapet;
#   - the lower brick wing along the west side, the low corner pavilion in the south-east and the
#     low strip along the east side;
#   - the later additions on the north: the brick band along the hall's north side, the tall block in
#     the north-east and the lower block wrapped round it, with ribbon windows between concrete
#     bands, and the fan-shaped hall facing the north-west, its curved glass wall under a light grey
#     roof that slopes down to the curve.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it).
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and the entrance lamps ('..._lamp'). No picture of its own.
#
# usage: python -I bohler_athletic_complex.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Bohler Athletic Complex" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/bohler_athletic_complex.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'bohler_athletic_complex'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the ground round the building (the lidar survey, metres above Z = 0) -----------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp that glows at night
    'brick': ('brick', (0.3, 0.085, 0.05)),
    'stone': ('stone', (0.78, 0.68, 0.5)),            # the pale stone base storey
    'trim': ('trim', (0.7, 0.64, 0.52)),              # cornices, sills, window heads, medallions
    'coping': ('trim', (0.6, 0.58, 0.54)),            # the parapets' caps
    'concrete': ('trim', (0.52, 0.5, 0.46)),          # the additions' bands
    'roof_light': ('flat_roof', (0.62, 0.63, 0.62)),  # the hall's gable and the fan's roof
    'roof_dark': ('flat_roof', (0.15, 0.155, 0.165)),
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'mullion': ('iron', (0.3, 0.31, 0.33)),           # the curved glass wall's frames
    'iron': ('iron', (0.025, 0.025, 0.03)),
    'vent': ('iron', (0.42, 0.43, 0.44)),
    'steps': ('siding', (0.56, 0.54, 0.49)),
    'paving': ('stone', (0.56, 0.54, 0.5)),
    'lamp': ('lamp', (0.95, 0.9, 0.75)),
}


# ---- the mesh builder ---------------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material, uvs or None)

    def poly(self, pts, mat, uv=None):
        self.faces.append(([Vector(p) for p in pts], mat, uv))

    def quad(self, a, b, c, d, mat, uv=None):
        self.poly([a, b, c, d], mat, uv)

    def obox(self, cx, cy, fx, fy, half_w, half_d, z0, z1, mat, skip=()):
        """A box turned to face (fx, fy): half_w across that direction, half_d along it. Its
        sides are named F (front, facing fx, fy), K (back), L, R, T, B."""
        f = Vector((fx, fy, 0)).normalized()
        r = Vector((f.y, -f.x, 0))
        c = Vector((cx, cy, 0))
        p = lambda a, b, z: c + r * a + f * b + Vector((0, 0, z))
        w, d = half_w, half_d
        if 'T' not in skip: self.quad(p(-w, -d, z1), p(w, -d, z1), p(w, d, z1), p(-w, d, z1), mat)
        if 'B' not in skip: self.quad(p(-w, d, z0), p(w, d, z0), p(w, -d, z0), p(-w, -d, z0), mat)
        if 'F' not in skip: self.quad(p(w, d, z0), p(-w, d, z0), p(-w, d, z1), p(w, d, z1), mat)
        if 'K' not in skip: self.quad(p(-w, -d, z0), p(w, -d, z0), p(w, -d, z1), p(-w, -d, z1), mat)
        if 'R' not in skip: self.quad(p(w, -d, z0), p(w, d, z0), p(w, d, z1), p(w, -d, z1), mat)
        if 'L' not in skip: self.quad(p(-w, d, z0), p(-w, -d, z0), p(-w, -d, z1), p(-w, d, z1), mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip=()):
        self.obox((x0 + x1) / 2, (y0 + y1) / 2, 0, 1, (x1 - x0) / 2, (y1 - y0) / 2, z0, z1, mat, skip)

    def cylinder(self, cx, cy, r, z0, z1, mat, sides=8, cap=0.0):
        """An upright cylinder with a low cone of `cap` metres on top."""
        ring = [(cx + r * math.cos(2 * math.pi * k / sides), cy + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
            self.poly([(*a, z1), (*b, z1), (cx, cy, z1 + cap)], mat)

    def disc(self, c, n, r, depth, mat, sides=8):
        """A round plate on a wall: centre c (3D), facing n (2D), radius r, standing out `depth`."""
        t = Vector((-n.y, n.x, 0))   # along the wall, to the left seen from outside
        nn = Vector((n.x, n.y, 0))
        ring = [c + (t * math.cos(2 * math.pi * k / sides) + Z * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)]
        front = [p + nn * depth for p in ring]
        self.poly(front, mat)
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad(a, b, front[(k + 1) % sides], front[k], mat)


M = Mesh()
RNG = random.Random(83)   # which windows stay dark at night
ZB = -3.0          # the walls' foot, under the lowest ground round the building


def v2(p):
    return Vector((p[0], p[1]))


def inset(poly, d):
    """The polygon moved `d` metres inwards (its sides kept parallel)."""
    out = []
    for i in range(len(poly)):
        a, b, c = v2(poly[i - 1]), v2(poly[i]), v2(poly[(i + 1) % len(poly)])
        n1 = Vector((b.y - a.y, a.x - b.x)).normalized()   # outward, for an anticlockwise polygon
        n2 = Vector((c.y - b.y, b.x - c.x)).normalized()
        m = (n1 + n2).normalized()
        out.append(b - m * (d / max(m.dot(n1), 0.2)))
    return out


def edge(poly, i):
    """Side i of an anticlockwise polygon: its two ends, length, direction and outward normal."""
    a, b = v2(poly[i]), v2(poly[(i + 1) % len(poly)])
    t = (b - a).normalized()
    return a, b, (b - a).length, t, Vector((t.y, -t.x))


def wall(a, b, z0, z1, mat, za1=None):
    """A wall from a to b (the outside on the right, as for an anticlockwise polygon)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, za1 if za1 is not None else z1), mat)


def band(a, b, z0, z1, out, mat):
    """A course standing `out` metres proud of the wall from a to b: its face, top and underside."""
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a + n * out - t * out, b + n * out + t * out
    wall(a2, b2, z0, z1, mat)
    M.quad((*a2, z1), (*b2, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*b2, z0), (*a2, z0), mat)
    M.quad((*a, z0), (*a2, z0), (*a2, z1), (*a, z1), mat)      # the ends
    M.quad((*b2, z0), (*b, z0), (*b, z1), (*b2, z1), mat)


def block(poly, top, mat, parapet=0.6, skip=(), z0s=None, roof='roof_dark', bands=()):
    """A flat-roofed block on an anticlockwise outline: walls up to its parapet, the roof `parapet`
    metres below the parapet's cap, and courses `bands` ((z0, z1, out, mat), ...) round it.
    `skip` lists the sides hidden inside a neighbour, `z0s` the sides that start higher up."""
    z0s = z0s or {}
    capt = top + parapet
    inner = inset(poly, 0.35)
    n = len(poly)
    for i in range(n):
        a, b, ln, t, nn = edge(poly, i)
        ia, ib = inner[i], inner[(i + 1) % n]
        if i not in skip:
            wall(a, b, z0s.get(i, ZB), capt - 0.3, mat)
            band(a, b, capt - 0.3, capt, 0.1, 'coping')
            for z0, z1, out, bm in bands:
                if z1 > z0s.get(i, ZB):
                    band(a, b, max(z0, z0s.get(i, ZB)), z1, out, bm)
        M.quad((*ib, top), (*ia, top), (*ia, capt), (*ib, capt), 'coping')   # the parapet's inside
        M.quad((*a, capt), (*b, capt), (*ib, capt), (*ia, capt), 'coping')
    if roof:
        M.poly([(*p, top) for p in inner], roof)
    return inner


def windows(a, b, z0, z1, w, spacing, margin=1.6, frame='trim', keep=lambda s: True, mullion=False, out=0.04):
    """A row of windows along the wall from a to b, evenly spread, with sills and heads.
    `keep(s)` says whether to put one at s metres along the wall; `out` is how far the glass
    stands out (clear of the stone base, on the ground floor)."""
    ln = (b - a).length
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    k = max(1, int((ln - 2 * margin) / spacing) + 1)
    step = (ln - 2 * margin) / max(k - 1, 1)
    spots = [margin + step * m for m in range(k)] if k > 1 else [ln / 2]
    for s in spots:
        if not keep(s):
            continue
        c = a + t * s
        p0, p1 = c - t * (w / 2) + n * out, c + t * (w / 2) + n * out
        M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), 'glass_dark' if RNG.random() < 0.25 else 'glass')
        cs = c + n * (out + 0.06)
        # Only the faces seen from the ground: their fronts and tops.
        M.obox(cs.x, cs.y, n.x, n.y, w / 2 + 0.14, 0.1, z0 - 0.16, z0, frame, skip=('B', 'K', 'L', 'R'))
        M.obox(cs.x, cs.y, n.x, n.y, w / 2 + 0.18, 0.1, z1, z1 + 0.28, frame, skip=('B', 'K', 'L', 'R'))
        if mullion:
            cm = c + n * (out + 0.03)
            M.obox(cm.x, cm.y, n.x, n.y, 0.05, 0.03, z0, z1, frame, skip=('B', 'K', 'T', 'L', 'R'))
    return spots


def ribbon(a, b, z0, z1, margin=1.0):
    """A long window between concrete bands, as on the additions, with a frame every 1.8 m."""
    ln = (b - a).length
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    p0, p1 = a + t * margin + n * 0.04, b - t * margin + n * 0.04
    M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), 'glass')
    band(a + t * margin, b - t * margin, z0 - 0.45, z0, 0.12, 'concrete')
    band(a + t * margin, b - t * margin, z1, z1 + 0.45, 0.12, 'concrete')
    k = max(1, round((ln - 2 * margin) / 1.8))
    for m in range(1, k):
        c = p0.lerp(p1, m / k) + n * 0.03
        M.obox(c.x, c.y, n.x, n.y, 0.05, 0.03, z0, z1, 'mullion', skip=('B', 'K', 'T', 'L', 'R'))


# ---- the outlines (anticlockwise; measured from the lidar survey and the OSM outline) -------
WING = [(-28.3, -59.5), (-21.0, -59.45), (-21.0, -4.0), (-26.0, -4.0), (-26.0, -8.1), (-28.5, -8.1)]
HALL = [(-21.0, -59.45), (31.6, -59.3), (31.6, -7.0), (-21.0, -7.0)]
PAVILION = [(31.6, -59.3), (34.54, -59.24), (35.14, -47.54), (31.6, -47.5)]
STRIP = [(31.6, -47.5), (32.24, -47.44), (33.24, -9.74), (31.6, -9.7)]
LINK = [(-21.0, -7.0), (-17.0, -7.0), (-17.0, 1.2), (-19.86, 1.16), (-26.16, 1.36), (-26.0, -4.0), (-21.0, -4.0)]
NBAND = [(-17.0, -7.0), (12.5, -7.0), (12.5, 3.5), (-17.0, 3.5)]
CORE = [(12.5, -7.0), (26.5, -7.0), (26.5, 26.5), (12.5, 26.5)]
LBLOCK = [(26.5, -1.0), (33.24, -1.04), (33.74, 37.76), (12.74, 37.86), (12.64, 26.5), (26.5, 26.5)]
ARC = [(12.64, 29.36), (8.54, 28.16), (4.74, 26.86), (0.34, 25.36), (-3.96, 23.56), (-8.96, 20.96),
       (-13.06, 18.06), (-16.26, 15.76), (-19.16, 13.16), (-22.66, 9.46), (-25.66, 6.76)]
FAN = [(-19.86, 1.2), (-17.0, 1.2), (-17.0, 3.5), (12.6, 3.5)] + ARC

# Heights above Z = 0 (the roofs, from the lidar survey).
Z_HALL, Z_RIDGE = 22.0, 23.5      # the hall's flat strips and its gable's ridge
Z_WING, Z_PAV, Z_STRIP, Z_LINK = 18.1, 16.0, 12.0, 7.5
Z_NBAND, Z_CORE, Z_L = 15.2, 19.7, 15.8


def fan_roof(y):
    """The fan's roof slopes down from the north band to the curved wall."""
    return 10.5 - 0.115 * (y - 3.5)


# Storeys of the 1929 gym: the stone base, two brick storeys, the cornice and the attic.
Z_BASE, Z_CORNICE = 6.5, 16.2
OLD_BANDS = ((Z_BASE - 0.35, Z_BASE, 0.12, 'trim'), (Z_CORNICE, Z_CORNICE + 0.6, 0.3, 'trim'))


def stone_base(poly, sides, top=Z_BASE):
    """The pale stone base storey, standing a little proud of the brick."""
    for i in sides:
        a, b, ln, t, n = edge(poly, i)
        a2, b2 = a + n * 0.06, b + n * 0.06
        wall(a2, b2, ZB, top - 0.35, 'stone')


# ---- 1. the 1929 gym: the hall, its west wing, the south-east pavilion, the east strip ------
hall_in = block(HALL, Z_HALL, 'brick', skip=(2,), z0s={1: Z_STRIP + 0.4, 3: Z_WING + 0.4},
                roof=None, bands=OLD_BANDS)
# The hall's north wall stands over the additions at different heights; the block left it out.
a, b = v2(HALL[2]), v2(HALL[3])          # from the north-east corner to the north-west
for x0, x1, z0 in ((31.6, 26.5, ZB), (26.5, 12.5, Z_CORE + 0.4), (12.5, -17.0, Z_NBAND + 0.6), (-17.0, -21.0, Z_LINK + 0.3)):
    pa, pb = Vector((x0, -7.0)), Vector((x1, -7.0))
    wall(pa, pb, z0, Z_HALL + 0.3, 'brick')
    band(pa, pb, Z_HALL + 0.3, Z_HALL + 0.6, 0.1, 'coping')
    if z0 < Z_CORNICE:
        band(pa, pb, max(z0, Z_CORNICE), Z_CORNICE + 0.6, 0.3, 'trim')
stone_base(HALL, (0,))
block(WING, Z_WING, 'brick', skip=(1,), z0s={2: Z_LINK - 0.5}, bands=OLD_BANDS)
stone_base(WING, (0, 3, 4, 5))
block(PAVILION, Z_PAV, 'brick', skip=(3,), bands=OLD_BANDS[:1] + ((Z_PAV - 1.2, Z_PAV - 0.7, 0.2, 'trim'),))
stone_base(PAVILION, (0, 1, 2))
block(STRIP, Z_STRIP, 'brick', skip=(3,), bands=OLD_BANDS[:1])
stone_base(STRIP, (1,))

# The hall's roof: a low gable running east to west between two dark flat strips.
X0, X1 = hall_in[3].x, hall_in[1].x
YS, YN = max(hall_in[0].y, hall_in[1].y), hall_in[2].y
Y_GS, Y_GN, Y_RIDGE = -49.0, -15.0, -32.0
M.quad((X0, YS, Z_HALL), (X1, YS, Z_HALL), (X1, Y_GS, Z_HALL), (X0, Y_GS, Z_HALL), 'roof_dark')
M.quad((X0, Y_GN, Z_HALL), (X1, Y_GN, Z_HALL), (X1, YN, Z_HALL), (X0, YN, Z_HALL), 'roof_dark')
M.quad((X0, Y_GS, Z_HALL), (X1, Y_GS, Z_HALL), (X1, Y_RIDGE, Z_RIDGE), (X0, Y_RIDGE, Z_RIDGE), 'roof_light')
M.quad((X1, Y_GN, Z_HALL), (X0, Y_GN, Z_HALL), (X0, Y_RIDGE, Z_RIDGE), (X1, Y_RIDGE, Z_RIDGE), 'roof_light')
M.poly([(X0, Y_GS, Z_HALL), (X0, Y_RIDGE, Z_RIDGE), (X0, Y_GN, Z_HALL)], 'coping')   # the gable's ends
M.poly([(X1, Y_GS, Z_HALL), (X1, Y_GN, Z_HALL), (X1, Y_RIDGE, Z_RIDGE)], 'coping')
M.box(X0, X1, Y_RIDGE - 0.25, Y_RIDGE + 0.25, Z_RIDGE - 0.1, Z_RIDGE + 0.12, 'coping', skip=('B',))   # the ridge cap
# The roof vents along the flat strips (three on each, as in the aerial photo).
for x in (-13.5, 5.7, 19.9):
    for y in (-54.0, -11.0):
        M.box(x - 0.8, x + 0.8, y - 0.8, y + 0.8, Z_HALL, Z_HALL + 0.7, 'vent', skip=('B',))
        M.box(x - 0.95, x + 0.95, y - 0.95, y + 0.95, Z_HALL + 0.7, Z_HALL + 0.85, 'vent', skip=('B',))

# ---- 2. the south front: windows, the entrance, its balcony and the medallions -------------
X_DOOR = 5.3                              # the middle of the hall, where the entrance is
ENTRANCE = (X_DOOR - 4.3, X_DOOR + 4.3)
F1 = (7.6, 11.4)                          # the first brick storey's windows
F2 = (12.4, 15.3)
GF = (3.2, 5.6)
ATTIC = (18.0, 19.8)


def south_x(a, s):
    return a.x + s


a, b = v2(HALL[0]), v2(HALL[1])
off = lambda s: not (ENTRANCE[0] - 0.6 < a.x + s < ENTRANCE[1] + 0.6)
windows(a, b, *GF, 1.3, 3.6, keep=off, out=0.1)
windows(a, b, *F1, 1.5, 3.6, keep=off, mullion=True)
windows(a, b, *F2, 1.5, 3.6, mullion=True)
attic = windows(a, b, *ATTIC, 1.1, 3.6, margin=4.6)
for i, (x, z) in enumerate(((-18.6, 18.9), (29.0, 18.9))):   # the round windows near the attic's ends
    c = Vector((x, -59.45 + (x + 21) * 0.15 / 52.6, z))
    M.disc(c, Vector((0, -1)), 0.95, 0.12, 'trim')
    M.disc(c + Vector((0, -0.12, 0)), Vector((0, -1)), 0.68, 0.03, 'glass')
# The stone medallions with the Cougar's head, between the attic windows.
for k in (2, 5, 8, 11):
    if k + 1 < len(attic):
        x = a.x + (attic[k] + attic[k + 1]) / 2
        c = Vector((x, -59.45 + (x + 21) * 0.15 / 52.6, 18.9))
        M.disc(c, Vector((0, -1)), 0.62, 0.12, 'trim')
        M.obox(c.x, c.y - 0.3, 0, -1, 0.26, 0.18, c.z - 0.3, c.z + 0.22, 'trim', skip=('K',))   # the head
        M.obox(c.x, c.y - 0.52, 0, -1, 0.14, 0.08, c.z - 0.24, c.z - 0.02, 'trim', skip=('K',))  # its muzzle

# The entrance: three tall doors in a stone surround, a landing and steps down to the walk.
y_face = -59.45 + (X_DOOR + 21) * 0.15 / 52.6
g_land = max(ground(X_DOOR + dx, y_face - dy) for dx in (-4.5, 0, 4.5) for dy in (0.5, 2.5))
Z_LAND = g_land + 0.5
LAND_D = 3.0
M.box(ENTRANCE[0] - 0.7, ENTRANCE[1] + 0.7, y_face - LAND_D, y_face, ZB, Z_LAND, 'paving', skip=('B', 'F'))
foot = sum(ground(X_DOOR + dx, y_face - LAND_D - 2.0) for dx in (-3, 0, 3)) / 3
n_steps = max(2, round((Z_LAND - foot) / 0.16))
rise = (Z_LAND - foot) / n_steps
for k in range(n_steps):
    y1 = y_face - LAND_D - k * 0.4
    M.box(ENTRANCE[0] - 0.3, ENTRANCE[1] + 0.3, y1 - 0.4, y1, ZB, Z_LAND - (k + 1) * rise, 'steps', skip=('B', 'F'))
for m, dx in enumerate((-2.6, 0.0, 2.6)):
    x = X_DOOR + dx
    yd = y_face - 0.1
    M.quad((x - 0.8, yd, Z_LAND), (x + 0.8, yd, Z_LAND), (x + 0.8, yd, Z_LAND + 3.2), (x - 0.8, yd, Z_LAND + 3.2), 'door')
    M.obox(x - 0.95, yd - 0.12, 0, -1, 0.17, 0.14, Z_LAND, Z_LAND + 3.5, 'trim', skip=('B', 'K'))
    M.obox(x + 0.95, yd - 0.12, 0, -1, 0.17, 0.14, Z_LAND, Z_LAND + 3.5, 'trim', skip=('B', 'K'))
    M.obox(x, yd - 0.12, 0, -1, 1.12, 0.14, Z_LAND + 3.2, Z_LAND + 3.7, 'trim', skip=('B', 'K'))
    M.obox(x, yd - 0.1, 0, -1, 0.8, 0.06, Z_LAND + 2.35, Z_LAND + 2.45, 'iron', skip=('B', 'K'))   # the transom bar
# The lamps either side of the doors.
for dx in (-4.1, 4.1):
    M.obox(X_DOOR + dx, y_face - 0.25, 0, -1, 0.2, 0.2, Z_LAND + 2.5, Z_LAND + 3.1, 'lamp', skip=('K',))
    M.obox(X_DOOR + dx, y_face - 0.25, 0, -1, 0.26, 0.26, Z_LAND + 3.1, Z_LAND + 3.25, 'iron', skip=('K',))
# The stone balcony over the entrance, on brackets, with a solid balustrade.
BAL_D, ZBAL = 1.4, Z_BASE + 0.1
bx0, bx1 = ENTRANCE[0], ENTRANCE[1]
M.box(bx0, bx1, y_face - BAL_D, y_face, ZBAL - 0.35, ZBAL, 'trim', skip=('F',))
M.box(bx0, bx1, y_face - BAL_D, y_face - BAL_D + 0.25, ZBAL, ZBAL + 1.0, 'trim', skip=('B',))
M.box(bx0, bx0 + 0.25, y_face - BAL_D + 0.25, y_face, ZBAL, ZBAL + 1.0, 'trim', skip=('B', 'F'))
M.box(bx1 - 0.25, bx1, y_face - BAL_D + 0.25, y_face, ZBAL, ZBAL + 1.0, 'trim', skip=('B', 'F'))
M.box(bx0 - 0.08, bx1 + 0.08, y_face - BAL_D - 0.08, y_face - BAL_D + 0.33, ZBAL + 1.0, ZBAL + 1.15, 'trim', skip=('B',))
for x in (bx0 + 0.6, X_DOOR, bx1 - 0.6):
    M.box(x - 0.2, x + 0.2, y_face - 1.0, y_face, ZBAL - 1.1, ZBAL - 0.35, 'trim', skip=('F',))
# Three tall windows over the balcony, each under a stone pediment.
for dx in (-2.6, 0.0, 2.6):
    x = X_DOOR + dx
    yw = y_face - 0.04
    M.quad((x - 0.8, yw, ZBAL + 0.3), (x + 0.8, yw, ZBAL + 0.3), (x + 0.8, yw, F1[1]), (x - 0.8, yw, F1[1]), 'glass')
    M.obox(x - 0.95, yw - 0.1, 0, -1, 0.15, 0.12, ZBAL, F1[1] + 0.3, 'trim', skip=('B', 'K'))
    M.obox(x + 0.95, yw - 0.1, 0, -1, 0.15, 0.12, ZBAL, F1[1] + 0.3, 'trim', skip=('B', 'K'))
    M.obox(x, yw - 0.1, 0, -1, 1.15, 0.14, F1[1], F1[1] + 0.3, 'trim', skip=('B', 'K'))
    yp0, yp1 = yw - 0.02, yw - 0.32
    z0, z1 = F1[1] + 0.3, F1[1] + 1.0
    M.poly([(x - 1.25, yp1, z0), (x + 1.25, yp1, z0), (x, yp1, z1)], 'trim')            # the pediment's face
    M.quad((x - 1.25, yp0, z0), (x - 1.25, yp1, z0), (x, yp1, z1), (x, yp0, z1), 'trim')   # its sloping tops
    M.quad((x + 1.25, yp1, z0), (x + 1.25, yp0, z0), (x, yp0, z1), (x, yp1, z1), 'trim')

# ---- 3. the other sides of the 1929 gym ---------------------------------------------------
# The west wing: its long west side and the short sides at its north end.
a, b, ln, t, n = edge(WING, 5)
windows(a, b, *GF, 1.3, 3.6, out=0.1)
windows(a, b, *F1, 1.5, 3.6, mullion=True)
windows(a, b, *F2, 1.5, 3.6, mullion=True)
a, b, *_ = edge(WING, 0)
for z in (GF, F1, F2):
    windows(a, b, *z, 1.4, 3.6, margin=1.8, mullion=z != GF, out=0.1 if z == GF else 0.04)
for i in (3, 4):
    a, b, *_ = edge(WING, i)
    windows(a, b, *F1, 1.3, 3.6, margin=0.9)
    windows(a, b, *F2, 1.3, 3.6, margin=0.9)
# The hall's attic over the wing (west) and over the east strip, and its north-east corner.
a, b, *_ = edge(HALL, 3)
windows(a, b, 19.4, 21.0, 1.1, 3.6, margin=2.4)
a, b, *_ = edge(HALL, 1)
windows(Vector((31.6, -47.0)), Vector((31.6, -10.2)), 13.2, 15.3, 1.5, 3.6, mullion=True)
windows(a, b, *ATTIC, 1.1, 3.6, margin=3.0)
pa, pb = Vector((31.6, -7.0)), Vector((26.5, -7.0))
for z in (GF, F1, F2, ATTIC):
    windows(pa, pb, *z, 1.3, 3.0, margin=1.2)
# The pavilion and the east strip.
for i in (0, 1, 2):
    a, b, *_ = edge(PAVILION, i)
    for z in (GF, F1, (12.4, 14.6)):
        windows(a, b, *z, 1.3, 3.4, margin=1.1, out=0.1 if z == GF else 0.04)
a, b, *_ = edge(STRIP, 1)
windows(a, b, *GF, 1.3, 3.6, out=0.1)
windows(a, b, 7.6, 10.8, 1.5, 3.6, mullion=True)

# ---- 4. the additions on the north --------------------------------------------------------
block(LINK, Z_LINK, 'brick', skip=(0, 1, 5, 6), bands=((Z_LINK - 1.4, Z_LINK - 1.0, 0.1, 'concrete'),))
for i in (3, 4):
    a, b, *_ = edge(LINK, i)
    ribbon(a, b, 2.4, 4.6, margin=0.8)
block(NBAND, Z_NBAND, 'brick', skip=(0, 1), z0s={2: 9.0, 3: Z_LINK - 0.5})
a, b, *_ = edge(NBAND, 2)
ribbon(a, b, 11.6, 13.8, margin=1.4)
a, b, *_ = edge(NBAND, 3)
ribbon(a, b, 11.6, 13.8, margin=1.4)
block(CORE, Z_CORE, 'brick', skip=(0,), z0s={2: Z_L - 0.5})
a, b, *_ = edge(CORE, 1)                  # east: free to the ground north of the hall, then over the low block
ribbon(a, a + (b - a).normalized() * 6.0, 2.2, 4.6, margin=0.8)
ribbon(a, a + (b - a).normalized() * 6.0, 7.0, 9.4, margin=0.8)
ribbon(a, a + (b - a).normalized() * 6.0, 11.8, 14.2, margin=0.8)
for i in (1, 2, 3):
    a, b, *_ = edge(CORE, i)
    ribbon(a, b, 16.8, 18.6, margin=1.2)
a, b, *_ = edge(CORE, 3)                  # west, over the fan
ribbon(a, a.lerp(b, 0.672), 11.8, 14.2, margin=1.2)
block(LBLOCK, Z_L, 'brick', skip=(4, 5))
for i in (0, 1, 2, 3):
    a, b, *_ = edge(LBLOCK, i)
    for z0 in (2.2, 7.0, 11.8):
        if i == 3 and z0 < 9:
            continue
        if i == 2 and z0 < 5:             # the ground floor on the north, either side of the door
            ribbon(a, Vector((26.2, 37.79)), z0, z0 + 2.4, margin=1.2)
            ribbon(Vector((18.8, 37.83)), b, z0, z0 + 2.4, margin=1.2)
            continue
        ribbon(a, b, z0, z0 + 2.4, margin=1.2)
# The north-east block's entrance, facing north: a glass door under a canopy.
dx0, dx1 = 20.0, 25.0
yN = 37.81
M.quad((dx1, yN + 0.05, 0.4), (dx0, yN + 0.05, 0.4), (dx0, yN + 0.05, 3.0), (dx1, yN + 0.05, 3.0), 'door')
M.box(dx0 - 0.8, dx1 + 0.8, yN, yN + 2.4, 3.2, 3.55, 'concrete', skip=())
for x in (dx0 - 0.5, dx1 + 0.5):
    M.box(x - 0.12, x + 0.12, yN + 2.0, yN + 2.24, ZB, 3.2, 'iron', skip=('B',))

# The fan: a curved glass wall under a light grey roof that slopes down to the curve.
NF = len(FAN)
FAN_OUT = inset(FAN, -0.9)                # the roof's overhang
a, b, *_ = edge(FAN, 0)                   # over the low link, up to the roof
wall(a, b, Z_LINK, fan_roof(b.y), 'brick', fan_roof(a.y))
for i in range(4, NF):                    # the curved wall and the short south-west wall
    a, b, ln, t, n = edge(FAN, i)
    za, zb = fan_roof(a.y), fan_roof(b.y)
    if i == NF - 1:
        wall(a, b, ZB, zb, 'brick', za)
        continue
    zg = max(ground(*a), ground(*b), 0.4) + 0.6   # a low brick base, clear of the ground
    wall(a, b, ZB, zg, 'brick')
    pa, pb = a + n * 0.02, b + n * 0.02
    M.quad((*pa, zg), (*pb, zg), (*pb, zb - 0.5), (*pa, za - 0.5), 'glass')
    band(a, b, zg - 0.2, zg + 0.05, 0.1, 'concrete')
    k = max(1, round(ln / 2.4))
    for m in range(k + 1):
        c = a.lerp(b, m / k) + n * 0.1
        zc = fan_roof(c.y)
        M.obox(c.x, c.y, n.x, n.y, 0.07, 0.07, zg, zc - 0.5, 'mullion', skip=('B', 'K', 'T', 'L', 'R'))
    for zm in (4.0, 7.0):                 # the transoms across the glass
        if zm < min(za, zb) - 0.8:
            M.quad((*(a + n * 0.06), zm), (*(b + n * 0.06), zm), (*(b + n * 0.06), zm + 0.12), (*(a + n * 0.06), zm + 0.12), 'mullion')
M.poly([(*p, fan_roof(p.y)) for p in FAN_OUT], 'roof_light')
for i in range(4, NF):                    # the roof's edge and its underside, round the overhang
    a, b = FAN_OUT[i], FAN_OUT[(i + 1) % NF]
    ia, ib = v2(FAN[i]), v2(FAN[(i + 1) % NF])
    za, zb = fan_roof(a.y), fan_roof(b.y)
    M.quad((*a, za - 0.5), (*b, zb - 0.5), (*b, zb + 0.05), (*a, za + 0.05), 'coping')
    M.quad((*ia, fan_roof(ia.y) - 0.5), (*ib, fan_roof(ib.y) - 0.5), (*b, zb - 0.5), (*a, za - 0.5), 'coping')
# Its doors, in the middle of the curve.
a, b, ln, t, n = edge(FAN, 8)
c = a.lerp(b, 0.5) + n * 0.12
M.obox(c.x, c.y, n.x, n.y, 2.2, 0.08, 0.3, 3.0, 'door', skip=('B', 'K'))
M.obox(c.x + n.x * 1.1, c.y + n.y * 1.1, n.x, n.y, 3.0, 1.2, 3.1, 3.4, 'concrete')

# Rooftop odds and ends on the additions.
for x, y in ((3.0, -1.6), (5.4, -1.6)):
    M.cylinder(x, y, 0.55, Z_NBAND, Z_NBAND + 0.8, 'vent', 8, 0.3)
M.box(16.0, 20.0, 8.0, 11.0, Z_CORE, Z_CORE + 1.6, 'vent', skip=('B',))
M.box(15.5, 18.5, 30.0, 33.0, Z_L, Z_L + 1.2, 'vent', skip=('B',))

# ---- 5. into a Blender mesh: texture positions and painted light -------------------------
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
keys = list(MATS)
own_uv = {}
for pts, mat, uv in M.faces:
    vs = [bm.verts.new(p) for p in pts]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        continue
    f.material_index = keys.index(mat)
    if uv:
        for l, tc in zip(f.loops, uv):
            l[uvl].uv = tc
        own_uv[f] = True
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bm.normal_update()
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
for f in bm.faces:
    if f in own_uv:
        continue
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
HI = 20.0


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
        h = min(max(p.z / HI, 0), 1)
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roofs, the landing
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
                          export_materials='EXPORT')
