# Builds Martin Stadium (Gesa Field) for Pullman Live, remade from photos (decision 0081): its true
# shape, painted in the storybook style.
#
# Measured from the 2024 aerial photo and drawn from WSU's game-day, lighting-work and press photos:
#   - the seating bowl: the tall 1975 north grandstand with its cross aisle and portals, curving round
#     the east end into the low horseshoe, and the south stands under the press box; a brick-faced
#     field wall with a black railing, concrete aisles, and seat rows painted with the lap-board tile;
#   - the 2012 south premium seating and press box: club seats behind a crimson ribbon board, two
#     levels of suites and the press box behind glass, WASHINGTON STATE letters and a deep grey
#     canopy roof with eight floodlight racks along its edge; the grey east tower with the cougar head;
#   - the low brick entry buildings along Stadium Way and the brick stair tower;
#   - the east video board (101 by 42 ft) on its black steel frame, the Gesa Field banner on its back
#     and MARTIN STADIUM on the beam, with the concourse buildings round the east end and three flags;
#   - the low west end bleachers either side of the players' tunnel, white goalposts on padded supports, the north
#     ribbon board, and the tall light poles (five-row racks, and a wide two-row rack in the south-east);
#   - the field itself is the stadium's own picture (martin_stadium_picture.py): Chris allowed the
#     real field words and logos for now.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The playing surface sits 1.8 m up, so
# the map's coarser ground never shows through the turf.
#
# Materials: the picture ('martin_stadium_picture'), tiles of the shared painted sheet
# ('..._paint_<tile>') with the painted light in the vertex colours, and the floodlights ('..._lamp'),
# which glow at night.
#
# usage: python -I martin_stadium.py <picture.png> <ground.json> <out.blend> <out.glb>
#   picture.png from martin_stadium_picture.py; ground.json from
#   node tools/landmark-footprint.mjs "Martin Stadium" --at 1273,-62 --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/martin_stadium.glb
import bpy, bmesh, sys, math, json
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
PICTURE, GROUND, OUT_BLEND, OUT_GLB = ARGS[:4]
STEM = 'martin_stadium'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

OUTLINE = [(-98.86, 90.06), (-97.96, 89.06), (-79.26, 61.16), (-79.96, -8.34), (-81.76, -17.94), (-82.46, -40.04), (-83.86, -39.64), (-84.16, -61.34), (-71.86, -61.34), (-71.46, -72.74), (-66.76, -72.64), (-66.76, -74.34), (-51.56, -73.94), (-51.66, -66.14), (-45.96, -66.24), (-46.26, -83.54), (-47.36, -84.94), (-47.26, -88.94), (-45.86, -90.14), (-42.56, -90.24), (-40.86, -88.94), (-39.96, -87.24), (-39.46, -76.74), (-40.76, -75.84), (-40.76, -74.34), (-40.66, -65.64), (22.44, -64.64), (22.34, -55.24), (51.54, -55.74), (51.54, -52.44), (75.74, -52.74), (75.64, -50.94), (75.64, -41.34), (70.74, -34.54), (79.64, -27.54), (87.14, -18.74), (92.64, -22.44), (96.04, 6.66), (99.14, 37.76), (102.14, 65.06), (96.64, 62.76), (90.44, 72.86), (94.54, 76.46), (83.74, 88.26), (85.04, 90.16), (78.34, 94.96), (74.14, 88.76), (63.24, 95.26), (64.64, 97.96), (59.24, 100.36), (51.64, 103.06), (42.54, 105.36), (29.14, 106.76), (-49.56, 107.06), (-49.66, 101.76), (-63.66, 101.36), (-77.26, 99.26), (-89.26, 95.66)]

# ---- the ground under the stadium (the lidar survey, metres above Z = 0) -------------------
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
MATS = {  # key: (tile, colour); tile 'picture' is the stadium's own picture, 'lamp' a floodlight
    'picture': ('picture', (1, 1, 1)),
    'seats': ('siding', (0.36, 0.385, 0.41)),          # aluminium bench rows
    'stairs': ('siding', (0.5, 0.47, 0.42)),          # concrete aisle steps
    'concrete': ('trim', (0.5, 0.47, 0.42)),
    'concrete_dark': ('trim', (0.3, 0.285, 0.27)),
    'brick': ('brick', (0.3, 0.085, 0.05)),
    'white': ('trim', (0.74, 0.74, 0.71)),
    'panel': ('trim', (0.36, 0.38, 0.4)),             # the grey metal panels of the press box and tower
    'roof': ('flat_roof', (0.74, 0.74, 0.72)),          # the canopy's light grey roof
    'roof_dark': ('flat_roof', (0.16, 0.16, 0.17)),
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms that stay dark at night
    'iron': ('iron', (0.025, 0.025, 0.03)),           # black rails, frames and the board's steel
    'steel': ('iron', (0.42, 0.43, 0.44)),            # the light poles
    'portal': ('trim', (0.02, 0.02, 0.025)),          # dark openings
    'post': ('trim', (0.86, 0.86, 0.83)),             # the white goalposts
    'pad': ('trim', (0.6, 0.6, 0.6)),                 # and the pads round their feet
    'lamp': ('lamp', (0.95, 0.93, 0.85)),
}

# ---- the picture (see martin_stadium_picture.py) -----------------------------------------
PW, PH, FIELD_ROWS = 1024, 2048, 896
FX0, FXM, FX1 = -73.0, -4.5, 64.0
FY0, FY1 = -9.4, 62.6
STRIP0 = 2 * FIELD_ROWS
REGIONS = {  # boxes in the boards strip, in its pixels (x0, y0, x1, y1)
    'screen': (0, 0, 512, 213), 'gesa': (512, 0, 768, 107), 'logo': (768, 0, 896, 128),
    'flag_us': (896, 0, 1024, 42), 'flag_wa': (896, 43, 1024, 85), 'flag_wsu': (896, 86, 1024, 128),
    'ribbon': (0, 213, 512, 256), 'north_ribbon': (512, 128, 1024, 160), 'letters': (512, 160, 1024, 192),
    'banner': (512, 192, 1024, 224), 'sign': (512, 224, 1024, 256),
}


def field_uv(x, y):
    """A point of the turf in the picture, as Blender texture positions (v up from the bottom)."""
    x = min(max(x, FX0 + 0.05), FX1 - 0.05)
    v = (FY1 - y) / (FY1 - FY0) * FIELD_ROWS
    if x < FXM:
        u = (x - FX0) / (FXM - FX0)
    else:
        u = (x - FXM) / (FX1 - FXM)
        v += FIELD_ROWS
    return (u, 1 - v / PH)


def region_uv(name):
    """The four corners of a boards-strip region: bottom-left, bottom-right, top-right, top-left."""
    x0, y0, x1, y1 = REGIONS[name]
    x0, y0, x1, y1 = x0 + 1.5, y0 + 1.5, x1 - 1.5, y1 - 1.5   # keep clear of the neighbours
    u0, u1 = x0 / PW, x1 / PW
    vb, vt = 1 - (STRIP0 + y1) / PH, 1 - (STRIP0 + y0) / PH
    return [(u0, vb), (u1, vb), (u1, vt), (u0, vt)]


# ---- the mesh builder ---------------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material, uvs or None)

    def poly(self, pts, mat, uv=None):
        self.faces.append(([Vector(p) for p in pts], mat, uv))

    def quad(self, a, b, c, d, mat, uv=None):
        self.poly([a, b, c, d], mat, uv)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip=(), sides=None):
        s = sides or {}
        if 'T' not in skip: self.quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), s.get('T', mat))
        if 'B' not in skip: self.quad((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), s.get('B', mat))
        if 'S' not in skip: self.quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), s.get('S', mat))
        if 'N' not in skip: self.quad((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), s.get('N', mat))
        if 'E' not in skip: self.quad((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), s.get('E', mat))
        if 'W' not in skip: self.quad((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), s.get('W', mat))

    def obox(self, cx, cy, fx, fy, half_w, half_d, z0, z1, mat, skip=(), sides=None):
        """A box turned to face (fx, fy): half_w across that direction, half_d along it. Its
        sides are named F (front, facing fx, fy), K (back), L, R, T, B."""
        s = sides or {}
        f = Vector((fx, fy, 0)).normalized()
        r = Vector((f.y, -f.x, 0))
        c = Vector((cx, cy, 0))
        p = lambda a, b, z: c + r * a + f * b + Vector((0, 0, z))
        w, d = half_w, half_d
        if 'T' not in skip: self.quad(p(-w, -d, z1), p(w, -d, z1), p(w, d, z1), p(-w, d, z1), s.get('T', mat))
        if 'B' not in skip: self.quad(p(-w, d, z0), p(w, d, z0), p(w, -d, z0), p(-w, -d, z0), s.get('B', mat))
        if 'F' not in skip: self.quad(p(w, d, z0), p(-w, d, z0), p(-w, d, z1), p(w, d, z1), s.get('F', mat), s.get('F_uv'))
        if 'K' not in skip: self.quad(p(-w, -d, z0), p(w, -d, z0), p(w, -d, z1), p(-w, -d, z1), s.get('K', mat), s.get('K_uv'))
        if 'R' not in skip: self.quad(p(w, -d, z0), p(w, d, z0), p(w, d, z1), p(w, -d, z1), s.get('R', mat))
        if 'L' not in skip: self.quad(p(-w, d, z0), p(-w, -d, z0), p(-w, -d, z1), p(-w, d, z1), s.get('L', mat))


M = Mesh()
F = 1.8            # the playing surface
ZF = F + 1.3       # the top of the brick field wall


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def ray_to_outline(p, d):
    """How far from p, going along d, until the outline's edge (None if it never meets it)."""
    best = None
    n = len(OUTLINE)
    for i in range(n):
        a, b = Vector(OUTLINE[i]), Vector(OUTLINE[(i + 1) % n])
        e = b - a
        den = d.x * e.y - d.y * e.x
        if abs(den) < 1e-9:
            continue
        w = a - p
        t = (w.x * e.y - w.y * e.x) / den
        u = (w.x * d.y - w.y * d.x) / den
        if t > 0 and 0 <= u <= 1:
            best = t if best is None else min(best, t)
    return best


# ---- 1. the seating bowl ------------------------------------------------------------------
# The field wall's line, from the north stands' west end, east along the north side, round the
# east end (a rounded curve measured from the aerial) and back west along the south side.
path = []
for i in range(13):
    path.append(Vector((-79.0 + (20.0 + 79.0) * i / 13, 62.6)))
CE, A_E, B_E, EXP = Vector((20.0, 26.6)), 44.0, 36.0, 2.6
for i in range(37):
    th = math.radians(90 - 5 * i)
    c, s = math.cos(th), math.sin(th)
    sp = lambda v: math.copysign(abs(v) ** (2 / EXP), v)
    path.append(Vector((CE.x + A_E * sp(c), CE.y + B_E * sp(s))))
for i in range(1, 14):
    path.append(Vector((20.0 - (20.0 + 80.0) * i / 13, -9.4)))
N = len(path)
arc = [0.0]
for i in range(1, N):
    arc.append(arc[-1] + (path[i] - path[i - 1]).length)

SIDES = {'N': (47.0, 23.5), 'E': (15.0, 10.8), 'S': (20.0, 12.5)}   # depth, top of the seats


def sample(i):
    """The stand behind path point i: where it points, how deep and how high it is."""
    p = path[i]
    t = (path[min(i + 1, N - 1)] - path[max(i - 1, 0)]).normalized()
    n = Vector((-t.y, t.x))
    phi = math.degrees(math.atan2(n.y, n.x))
    if phi >= 0:
        w = smooth((phi - 30) / 50)
        d, zb = [e + (nn - e) * w for e, nn in zip(SIDES['E'], SIDES['N'])]
    else:
        w = smooth((-phi - 30) / 50)
        d, zb = [e + (ss - e) * w for e, ss in zip(SIDES['E'], SIDES['S'])]
    off = n
    if i == 0:   # the north stands end on a slant, along the outline
        off = Vector((-20.0 / 45.6, 1.0))
    limit = ray_to_outline(p, off.normalized())
    if limit is not None:
        d = min(d, limit / off.length - 0.6)
    return p, off, d, zb


rings = []      # rings[i] = list of (Vector point, ring name)
aisle_w = []
for i in range(N):
    p, off, d, zb = sample(i)
    wa = smooth((d - 28) / 10)                  # a cross aisle only in the deep north stands
    a0 = min(14.0, 0.45 * d)
    rise = 2.4 * wa                             # the wall at the back of the cross aisle, with the portals in it
    k = (zb - ZF - 0.5 - rise) / (d - 1.2)      # the rake: metres up per metre back
    za = ZF + 0.5 + k * (a0 - 1.2)
    za2 = za + k * 2.4 * (1 - wa)               # the aisle's far edge: flat with an aisle, else on the rake
    back = p + off * d
    gb = min(ground(back.x, back.y), zb) - 1.0
    prof = [(0.0, F - 0.4), (0.0, ZF), (1.2, ZF), (1.2, ZF + 0.5), (a0, za), (a0 + 2.4, za2), (a0 + 2.4, za2 + rise),
            ((a0 + 2.4 + d) / 2, za2 + rise + (zb - za2 - rise) * 0.5), (d, zb), (d, zb + 1.1), (d + 0.3, zb + 1.1), (d + 0.3, gb)]
    rings.append([Vector((p.x + off.x * dd, p.y + off.y * dd, z)) for dd, z in prof])
    aisle_w.append(wa)
NR = len(rings[0])
# What each band between two rings is, going back from the field.
BANDS = ['brick', 'concrete', 'concrete', 'seats', 'aisle', 'riser', 'seats', 'seats', 'concrete', 'concrete', 'concrete_dark']
SEAT_BANDS = {3, 6, 7}


def slope_dist(i, j):
    """How far up the stand ring j is from the front of the seats, along the slope."""
    s = 0.0
    for m in range(3, j):
        s += (rings[i][m + 1] - rings[i][m]).length
    return s


for i in range(N - 1):
    wa = (aisle_w[i] + aisle_w[i + 1]) / 2
    for j, kind in enumerate(BANDS):
        a, b, c, d = rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]
        if kind == 'aisle':
            kind = 'concrete' if wa > 0.5 else 'seats'
        if kind == 'riser':
            if wa < 0.05:
                continue
            kind = 'concrete'
        uv = None
        if kind == 'seats':   # rows of benches: the lap-board tile, 12 rows to 10 m of slope
            uv = [(arc[i] / 6, -slope_dist(i, j) / 10), (arc[i + 1] / 6, -slope_dist(i + 1, j) / 10),
                  (arc[i + 1] / 6, -slope_dist(i + 1, j + 1) / 10), (arc[i] / 6, -slope_dist(i, j + 1) / 10)]
        M.quad(a, b, c, d, kind, uv)
# The ends of the bowl: the north stands' slanted west end and the south stands' west end.
M.poly([rings[0][j] for j in range(NR)], 'concrete_dark')
M.poly([rings[N - 1][j] for j in reversed(range(NR))], 'concrete_dark')
# The black railing along the top of the field wall, seen from both sides.
for i in range(N - 1):
    a, b = rings[i][1] + Vector((0, 0, 0.02)), rings[i + 1][1] + Vector((0, 0, 0.02))
    oa = (rings[i][2] - rings[i][1]).normalized() * 0.06
    ob = (rings[i + 1][2] - rings[i + 1][1]).normalized() * 0.06
    up = Vector((0, 0, 1.0))
    M.quad(a, b, b + up, a + up, 'iron')
    M.quad(b + ob, a + oa, a + oa + up, b + ob + up, 'iron')
    M.quad(a + up, b + up, b + ob + up, a + oa + up, 'iron')


def at_arc(s, j):
    """Ring j's point, and the path's direction, at distance s along the field wall."""
    for i in range(N - 1):
        if arc[i] <= s <= arc[i + 1]:
            f = (s - arc[i]) / max(arc[i + 1] - arc[i], 1e-6)
            p = rings[i][j].lerp(rings[i + 1][j], f)
            t = (rings[i + 1][j] - rings[i][j])
            t = Vector((t.x, t.y, 0)).normalized()
            return p, t, i, f
    return None


# Concrete aisles up the stands every 15 m, and portals into the north stands at the cross aisle.
LIFT = Vector((0, 0, 0.06))
s = 7.0
while s < arc[-1] - 4:
    i0 = at_arc(s, 3)[2]
    wa = aisle_w[i0]
    pairs = [(3, 4), (6, 7), (7, 8)] + ([] if wa > 0.5 else [(4, 5), (5, 6)])
    for j0, j1 in pairs:
        p0, t0, i, f = at_arc(s, j0)
        p1, t1, _, _ = at_arc(s, j1)
        if (p1 - p0).length < 0.3:
            continue
        d0 = slope_dist(i, j0) * (1 - f) + slope_dist(i + 1, j0) * f
        d1 = slope_dist(i, j1) * (1 - f) + slope_dist(i + 1, j1) * f
        h0, h1 = t0 * 0.7, t1 * 0.7
        M.quad(p0 - h0 + LIFT, p0 + h0 + LIFT, p1 + h1 + LIFT, p1 - h1 + LIFT, 'stairs',
               [(0, -d0 / 4.8), (1, -d0 / 4.8), (1, -d1 / 4.8), (0, -d1 / 4.8)])
    if wa > 0.9:   # a portal half way to the next aisle
        q, t, i, f = at_arc(s + 7.5, 5)
        q = q - Vector((-t.y, t.x, 0)) * 0.08    # just in front of the aisle's back wall
        w = t * 1.6
        top = Vector((0, 0, 2.1))
        M.quad(q - w, q + w, q + w + top, q - w + top, 'portal')
    s += 15.0

# The concrete ribs down the back of the north grandstand, and the ribbon board along its top.
for i in range(1, 13):
    p, o = rings[i][11], Vector((0, 1, 0))
    top = rings[i][10].z
    M.box(p.x - 0.5, p.x + 0.5, p.y, p.y + 0.8, p.z, top, 'concrete_dark', skip=('B',))
for i in range(1, 12):
    a, b = rings[i][9], rings[i + 1][9]
    lo, hi = a.z + 0.3, a.z + 2.3
    back = Vector((0, 0.4, 0))
    M.quad(Vector((a.x, a.y, lo)), Vector((b.x, b.y, lo)), Vector((b.x, b.y, hi)), Vector((a.x, a.y, hi)), 'picture', region_uv('north_ribbon'))
    M.quad(Vector((b.x, b.y, lo)) + back, Vector((a.x, a.y, lo)) + back, Vector((a.x, a.y, hi)) + back, Vector((b.x, b.y, hi)) + back, 'iron')
    M.quad(Vector((a.x, a.y, hi)), Vector((b.x, b.y, hi)), Vector((b.x, b.y, hi)) + back, Vector((a.x, a.y, hi)) + back, 'iron')
    if i == 1:
        M.quad(Vector((a.x, a.y, lo)) + back, Vector((a.x, a.y, lo)), Vector((a.x, a.y, hi)), Vector((a.x, a.y, hi)) + back, 'iron')
    if i == 11:
        M.quad(Vector((b.x, b.y, lo)), Vector((b.x, b.y, lo)) + back, Vector((b.x, b.y, hi)) + back, Vector((b.x, b.y, hi)), 'iron')

# ---- 2. the field -------------------------------------------------------------------------
xs = [-73.0, -61.0, -49.0, -37.0, -25.0, -13.0, FXM, 5.0, 15.0, 25.0, 35.0, 45.0, 55.0, 64.0]
ys = [-9.4, 0.0, 10.0, 20.0, 30.0, 40.0, 50.0, 62.6]
for a in range(len(xs) - 1):
    for b in range(len(ys) - 1):
        x0, x1, y0, y1 = xs[a], xs[a + 1], ys[b], ys[b + 1]
        pts = [(x0, y0, F), (x1, y0, F), (x1, y1, F), (x0, y1, F)]
        uv = [field_uv(x0 + 0.001 if x0 == FXM else x0, y0), field_uv(x1 - 0.001 if x1 == FXM else x1, y0),
              field_uv(x1 - 0.001 if x1 == FXM else x1, y1), field_uv(x0 + 0.001 if x0 == FXM else x0, y1)]
        M.quad(*pts, 'picture', uv)

# The goalposts, as in WSU's 2024 and 2025 photos: white, held up by two padded supports set in from
# the uprights. Each support stands 2 m behind the end line and curves forward to the crossbar, 10 ft
# up over the line; the uprights, 18 ft 6 in apart, rise 30 ft from the crossbar's ends.
def pipe(points, r, mat, sides=6):
    """A round bar through `points`, joined at its bends."""
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        along = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = Vector((0, 1, 0)) if abs(along.y) < 0.9 else Vector((1, 0, 0))
        up = along.cross(side).normalized()
        side = up.cross(along).normalized()
        rings.append([p + (side * math.cos(t) + up * math.sin(t)) * r for t in (2 * math.pi * k / sides for k in range(sides))])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            M.quad(a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k], mat)
    M.poly(list(reversed(rings[0])), mat)
    M.poly(rings[-1], mat)


YD = 0.9144
BAR, WIDE, APART = F + 3.05, 2.82, 1.57
for way in (-1, 1):
    gx, mid = -10.0 + way * 60 * YD, 27.6
    pipe([(gx, mid - WIDE - 0.05, BAR), (gx, mid + WIDE + 0.05, BAR)], 0.09, 'post')
    for side in (-1, 1):
        pipe([(gx, mid + side * WIDE, BAR), (gx, mid + side * WIDE, BAR + 9.14)], 0.065, 'post')
        y, back = mid + side * APART, gx + way * 2.0
        pipe([(back, y, F), (back, y, F + 2.35), (back - way * 0.22, y, F + 2.8), (back - way * 0.75, y, BAR), (gx, y, BAR)], 0.1, 'post')
        pipe([(back, y, F), (back, y, F + 2.0)], 0.25, 'pad', 8)

# ---- 3. the west end: low bleachers either side of the players' tunnel ---------------------
def bleacher(y0, y1):
    prof = [(0.0, F - 0.4), (0.0, F + 1.0), (0.6, F + 1.0), (6.0, F + 4.2), (6.0, F + 5.1), (6.3, F + 5.1), (6.3, F - 0.4)]
    mats = ['brick', 'concrete', 'seats', 'concrete', 'concrete', 'concrete_dark']
    pt = lambda y, dd, z: Vector((-73.0 - dd, y, z))
    for j, m in enumerate(mats):
        (d0, z0), (d1, z1) = prof[j], prof[j + 1]
        uv = None
        if m == 'seats':
            L = math.hypot(d1 - d0, z1 - z0)
            uv = [(y0 / 6, 0), (y1 / 6, 0), (y1 / 6, -L / 10), (y0 / 6, -L / 10)]
        M.quad(pt(y0, d0, z0), pt(y1, d0, z0), pt(y1, d1, z1), pt(y0, d1, z1), m, uv)
    M.poly([pt(y0, dd, z) for dd, z in prof], 'concrete_dark')
    M.poly([pt(y1, dd, z) for dd, z in reversed(prof)], 'concrete_dark')


bleacher(-6.0, 24.4)
bleacher(30.8, 59.0)
M.quad((-79.2, 24.4, F - 0.4), (-79.2, 30.8, F - 0.4), (-79.2, 30.8, F + 3.4), (-79.2, 24.4, F + 3.4), 'portal')   # the tunnel's mouth

# ---- 4. the south premium seating and press box -------------------------------------------
PX0, PX1 = -84.0, 44.0
YF = -29.4          # the front of the club level, over the back of the south stands
ZC = SIDES['S'][1]  # its floor
# The club seats behind a crimson ribbon board.
for k in range(5):
    xa, xb = PX0 + (PX1 - PX0) * k / 5, PX0 + (PX1 - PX0) * (k + 1) / 5
    M.quad((xb, YF, ZC), (xa, YF, ZC), (xa, YF, ZC + 1.5), (xb, YF, ZC + 1.5), 'picture', region_uv('ribbon'))
M.quad((PX0, YF - 0.3, ZC + 1.5), (PX1, YF - 0.3, ZC + 1.5), (PX1, YF, ZC + 1.5), (PX0, YF, ZC + 1.5), 'concrete')
M.quad((PX0, -33.5, ZC + 2.5), (PX1, -33.5, ZC + 2.5), (PX1, YF - 0.3, ZC + 0.6), (PX0, YF - 0.3, ZC + 0.6), 'seats',
       [(PX0 / 6, -0.45), (PX1 / 6, -0.45), (PX1 / 6, 0), (PX0 / 6, 0)])
# Glass walls stepping back storey by storey, with white floor slabs and black balcony rails.
LEVELS = [  # (glass wall y, bottom, top, slab front y, slab top)
    (-33.5, ZC + 2.5, 18.6, -30.2, 19.4),
    (-32.6, 19.4, 22.6, -30.6, 23.3),
]
for gy, z0, z1, sy, st in LEVELS:
    n = 16
    for k in range(n):
        xa, xb = PX0 + (PX1 - PX0) * k / n, PX0 + (PX1 - PX0) * (k + 1) / n
        mat = 'glass_dark' if (k * 7 + int(z0)) % 5 == 0 else 'glass'
        M.quad((xb, gy, z0), (xa, gy, z0), (xa, gy, z1), (xb, gy, z1), mat)
    for k in range(n + 1):   # white columns between the panes
        x = PX0 + (PX1 - PX0) * k / n
        M.box(x - 0.25, x + 0.25, gy, gy + 0.35, z0, z1, 'white', skip=('B', 'T', 'S'))
    M.box(PX0, PX1, gy, sy, z1, st, 'white', skip=('S', 'E', 'W'))
    M.quad((PX0, sy, st), (PX1, sy, st), (PX1, sy, st + 1.0), (PX0, sy, st + 1.0), 'iron')
    M.quad((PX1, sy - 0.05, st), (PX0, sy - 0.05, st), (PX0, sy - 0.05, st + 1.0), (PX1, sy - 0.05, st + 1.0), 'iron')
# The press box: glass leaning out at the top, then the band with the WASHINGTON STATE letters.
# Two rows of seats on each suite balcony.
for gy, z0, z1, sy, st in LEVELS[:1]:
    M.quad((PX0, gy + 0.9, st + 0.9), (PX1, gy + 0.9, st + 0.9), (PX1, sy - 0.3, st + 0.2), (PX0, sy - 0.3, st + 0.2), 'seats',
           [(PX0 / 6, -0.2), (PX1 / 6, -0.2), (PX1 / 6, 0), (PX0 / 6, 0)])
ZP0, ZP1, ZL = 23.3, 26.0, 27.4
M.quad((PX1, -32.2, ZP0), (PX0, -32.2, ZP0), (PX0, -30.8, ZP1), (PX1, -30.8, ZP1), 'glass')
for k in range(17):
    x = PX0 + (PX1 - PX0) * k / 16
    M.quad((x + 0.2, -32.1, ZP0), (x - 0.2, -32.1, ZP0), (x - 0.2, -30.7, ZP1), (x + 0.2, -30.7, ZP1), 'white')
LX0, LX1 = -46.0, 6.0
M.quad((LX0, -30.8, ZP1), (PX0, -30.8, ZP1), (PX0, -30.8, ZL), (LX0, -30.8, ZL), 'panel')
M.quad((LX1, -30.8, ZP1), (LX0, -30.8, ZP1), (LX0, -30.8, ZL), (LX1, -30.8, ZL), 'picture', region_uv('letters'))
M.quad((PX1, -30.8, ZP1), (LX1, -30.8, ZP1), (LX1, -30.8, ZL), (PX1, -30.8, ZL), 'panel')
# The canopy: a deep overhang, its sloping grey edge, and the roof.
CY0, CY1, CZ0, CZ1 = -52.5, -21.5, ZL, 29.4
CX0, CX1 = PX0 - 2.0, PX1
M.quad((CX0, CY1, CZ0), (CX1, CY1, CZ0), (CX1, -30.8, CZ0), (CX0, -30.8, CZ0), 'white')       # underside, seen from the field
M.quad((CX0, -30.8, CZ0), (CX1, -30.8, CZ0), (CX1, CY0, CZ0), (CX0, CY0, CZ0), 'white')
M.quad((CX0, CY1, CZ0), (CX0, CY1 + 0.6, CZ1), (CX1, CY1 + 0.6, CZ1), (CX1, CY1, CZ0), 'panel')    # the sloping edge (faces north)
M.quad((CX0, CY1 + 0.6, CZ1), (CX0, CY0, CZ1 - 0.4), (CX1, CY0, CZ1 - 0.4), (CX1, CY1 + 0.6, CZ1), 'roof')
M.quad((CX0, CY0, CZ0), (CX1, CY0, CZ0), (CX1, CY0, CZ1 - 0.4), (CX0, CY0, CZ1 - 0.4), 'panel')
M.poly([(CX0, CY1, CZ0), (CX0, CY0, CZ0), (CX0, CY0, CZ1 - 0.4), (CX0, CY1 + 0.6, CZ1)], 'panel')
M.poly([(CX1, CY1 + 0.6, CZ1), (CX1, CY0, CZ1 - 0.4), (CX1, CY0, CZ0), (CX1, CY1, CZ0)], 'panel')
# Eight floodlight racks along the canopy's edge (from the aerial and the lighting-work photos).
for rx in (-63.0, -49.2, -35.5, -22.2, -9.2, 4.0, 17.5, 30.3):
    for px_ in (rx - 1.9, rx + 1.9):
        M.box(px_ - 0.1, px_ + 0.1, -23.0, -22.8, CZ1 - 0.1, CZ1 + 4.2, 'iron', skip=('B',))
    for zr in (CZ1 + 1.4, CZ1 + 2.5, CZ1 + 3.6):
        M.box(rx - 2.2, rx + 2.2, -22.9, -22.3, zr, zr + 0.55, 'lamp', skip=('B',))
# The building's back to Stadium Way and its west end: brick below, white panels and windows above.
gb = min(ground(x, -52.0) for x in range(int(PX0), int(PX1) + 1, 4)) - 1.0
YB = -52.0
for (xa, ya), (xb, yb) in (((PX0, YB), (PX1, YB)), ((PX0, -33.5), (PX0, YB))):
    M.quad((xa, ya, gb), (xb, yb, gb), (xb, yb, 17.5), (xa, ya, 17.5), 'brick')
    M.quad((xa, ya, 17.5), (xb, yb, 17.5), (xb, yb, 18.6), (xa, ya, 18.6), 'white')
    M.quad((xa, ya, 18.6), (xb, yb, 18.6), (xb, yb, 21.4), (xa, ya, 21.4), 'glass')
    M.quad((xa, ya, 21.4), (xb, yb, 21.4), (xb, yb, 22.4), (xa, ya, 22.4), 'white')
    M.quad((xa, ya, 22.4), (xb, yb, 22.4), (xb, yb, 25.2), (xa, ya, 25.2), 'glass_dark' if ya == -33.5 else 'glass')
    M.quad((xa, ya, 25.2), (xb, yb, 25.2), (xb, yb, CZ0), (xa, ya, CZ0), 'white')
# Brick piers up the back wall, in front of the windows.
for k in range(9):
    x = PX0 + 8 + k * (PX1 - PX0 - 16) / 8
    M.box(x - 1.2, x + 1.2, YB - 0.8, YB, gb, 25.2, 'brick', skip=('N', 'B'))

# The grey east tower, with the cougar head high on its field side.
TX0, TX1, TY0, TY1, TZ0, TZ1 = 44.0, 57.0, -37.0, -22.0, 9.0, 36.5
M.box(TX0, TX1, TY0, TY1, TZ0, TZ1, 'panel', skip=('B', 'N'), sides={'T': 'roof'})
M.quad((TX1, TY1, TZ0), (TX0, TY1, TZ0), (TX0, TY1, 23.0), (TX1, TY1, 23.0), 'panel')
M.quad((TX1, TY1, 23.0), (TX0, TY1, 23.0), (TX0, TY1, 23.0 + 13.0), (TX1, TY1, 23.0 + 13.0), 'picture', region_uv('logo'))
M.quad((TX1, TY1, 36.0), (TX0, TY1, 36.0), (TX0, TY1, TZ1), (TX1, TY1, TZ1), 'panel')

# ---- 5. the low entry buildings along Stadium Way and the brick stair tower ----------------
LOW = [(-84.0, -52.0), (44.0, -52.0), (44.0, -37.5), (57.5, -37.5), (75.6, -41.3), (75.7, -52.7), (51.5, -52.4),
       (51.5, -55.7), (22.3, -55.2), (22.4, -64.6), (-40.7, -65.6), (-51.7, -66.1), (-51.6, -73.9), (-66.8, -74.3),
       (-71.5, -72.7), (-71.9, -61.3), (-84.2, -61.3)]
LOW_TOP = 25.4
for k in range(len(LOW)):
    (xa, ya), (xb, yb) = LOW[k], LOW[(k + 1) % len(LOW)]
    if ya == -52.0 and yb == -52.0 and xa < xb and xa == -84.0:
        continue   # the side under the press box
    g = min(ground(xa, ya), ground(xb, yb)) - 1.0
    for z0, z1, m in ((g, 20.6, 'brick'), (20.6, 23.4, 'glass'), (23.4, LOW_TOP, 'white')):
        if z1 <= g:
            continue
        M.quad((xb, yb, max(z0, g)), (xa, ya, max(z0, g)), (xa, ya, z1), (xb, yb, z1), m)
M.poly([(x, y, LOW_TOP) for x, y in reversed(LOW)], 'roof_dark')
# The brick stair tower by Stadium Way, with a tall slot of glass and a white top.
g = ground(-43.0, -82.0) - 1.0
M.box(-46.3, -39.6, -89.5, -74.5, g, 32.4, 'brick', skip=('T', 'B'), sides={'E': 'brick'})
M.box(-46.5, -39.4, -89.7, -74.3, 32.4, 34.0, 'white', skip=('B',))
M.quad((-39.55, -84.0, 22.0), (-39.55, -79.0, 22.0), (-39.55, -79.0, 31.8), (-39.55, -84.0, 31.8), 'glass')

# ---- 6. the east end: video board, concourse buildings and flags ---------------------------
BX, BY = 83.0, 27.6
BW, BZ0, BZ1 = 30.8, 15.5, 28.3          # 101 ft wide, 42 ft tall
gb = ground(BX, BY) - 1.0
for cy in (BY - BW / 2 - 1.8, BY + BW / 2 + 1.8):
    M.box(BX - 0.8, BX + 0.8, cy - 0.8, cy + 0.8, gb, 30.5, 'iron', skip=('B',))
M.box(BX - 1.0, BX + 1.0, BY - BW / 2 - 2.6, BY + BW / 2 + 2.6, 29.0, 30.5, 'iron', skip=('W',))
M.quad((BX - 1.0, BY + BW / 2 + 2.6, 29.0), (BX - 1.0, BY - BW / 2 - 2.6, 29.0), (BX - 1.0, BY - BW / 2 - 2.6, 30.5), (BX - 1.0, BY + BW / 2 + 2.6, 30.5), 'iron')
M.quad((BX - 1.05, BY + 8.6, 29.05), (BX - 1.05, BY - 8.6, 29.05), (BX - 1.05, BY - 8.6, 30.45), (BX - 1.05, BY + 8.6, 30.45), 'picture', region_uv('sign'))
M.box(BX - 0.8, BX + 0.8, BY - BW / 2, BY + BW / 2, BZ0, BZ1, 'iron', skip=('W', 'E'))
M.quad((BX - 0.8, BY + BW / 2, BZ0), (BX - 0.8, BY - BW / 2, BZ0), (BX - 0.8, BY - BW / 2, BZ1), (BX - 0.8, BY + BW / 2, BZ1), 'picture', region_uv('screen'))
M.quad((BX + 0.8, BY - BW / 2, BZ0), (BX + 0.8, BY + BW / 2, BZ0), (BX + 0.8, BY + BW / 2, BZ1), (BX + 0.8, BY - BW / 2, BZ1), 'picture', region_uv('gesa'))
M.box(BX - 0.6, BX + 0.6, BY - 5.0, BY + 5.0, 30.5, 32.2, 'iron', skip=('B',))
M.box(BX - 1.2, BX + 1.2, BY - BW / 2, BY + BW / 2, BZ0 - 1.2, BZ0, 'iron', skip=('T',))
# The concourse buildings round the east end (brick, a white band, dark flat roofs), each with a
# crimson banner facing the field.
for cx, cy, w, d, ang in ((76.0, 90.0, 7.5, 5.0, 35), (86.0, 81.0, 6.0, 4.5, 35), (95.0, 54.0, 5.0, 14.0, -6),
                          (71.0, 5.0, 5.0, 8.0, 25), (79.0, -10.0, 5.0, 7.0, 45)):
    fx, fy = -math.cos(math.radians(ang)), math.sin(math.radians(ang))
    g = ground(cx, cy)
    if ang == -6:
        fx, fy = -1.0, -0.1
    M.obox(cx, cy, fx, fy, d, w, g - 1.0, g + 4.4, 'brick', skip=('B', 'T'))
    M.obox(cx, cy, fx, fy, d + 0.2, w + 0.2, g + 4.4, g + 5.4, 'white', skip=('B',), sides={'T': 'roof_dark'})
    f = Vector((fx, fy, 0)).normalized()
    r = Vector((f.y, -f.x, 0))
    c = Vector((cx, cy, g + 3.0)) + f * (w + 0.25)
    hw = min(d - 0.5, 6.0)
    M.quad(c + r * hw, c - r * hw, c - r * hw + Z * 1.2, c + r * hw + Z * 1.2, 'picture', region_uv('banner'))
# Three flags on tall poles at the north-east corner of the concourse: the US, Washington and WSU.
for k, flag in enumerate(('flag_us', 'flag_wa', 'flag_wsu')):
    fx, fy = 79.0, 50.0 + 4.0 * k
    g = ground(fx, fy) - 0.5
    M.box(fx - 0.1, fx + 0.1, fy - 0.1, fy + 0.1, g, 26.0, 'steel', skip=('B',))
    a, b = Vector((fx, fy + 0.1, 24.0)), Vector((fx, fy + 3.7, 24.0))
    M.quad(a, b, b + Z * 1.4, a + Z * 1.4, 'picture', region_uv(flag))
    uv = region_uv(flag)
    o = Vector((0.03, 0, 0))
    M.quad(b + o, a + o, a + o + Z * 1.4, b + o + Z * 1.4, 'picture', [uv[1], uv[0], uv[3], uv[2]])

# ---- 7. the light poles --------------------------------------------------------------------
def light_pole(x, y, top, rows, width):
    g = ground(x, y) - 1.0
    f = Vector((-10.0 - x, 27.6 - y, 0)).normalized()
    r = Vector((f.y, -f.x, 0))
    c = Vector((x, y, 0))
    pts = lambda h, z: [c + r * -h + f * -h + Z * z, c + r * h + f * -h + Z * z, c + r * h + f * h + Z * z, c + r * -h + f * h + Z * z]
    lo, hi = pts(0.6, g), pts(0.3, top - 1.0)
    for k in range(4):
        M.quad(lo[k], lo[(k + 1) % 4], hi[(k + 1) % 4], hi[k], 'steel')
    M.poly(hi, 'steel')
    rz0 = top - 1.0 - (rows - 1) * 1.0
    for side in (-1, 1):   # the rack's frame
        M.obox(*(c + r * side * (width / 2 + 0.1) + f * 0.5).xy, f.x, f.y, 0.08, 0.08, rz0 - 0.4, top + 0.4, 'iron', skip=('B',))
    for k in range(rows):
        z = rz0 + k * 1.0
        cc = c + f * 0.7
        M.obox(cc.x, cc.y, f.x, f.y, width / 2, 0.3, z, z + 0.6, 'lamp', skip=('B',))


light_pole(-32.0, 114.0, 46.0, 5, 4.6)
light_pole(0.0, 114.0, 46.0, 5, 4.6)
light_pole(80.0, 98.0, 42.0, 5, 4.6)
light_pole(-97.0, 93.0, 42.0, 5, 4.6)
light_pole(-88.0, -24.0, 44.0, 5, 4.6)
light_pole(70.0, -40.0, 38.0, 2, 8.5)

# ---- 8. into a Blender mesh: texture positions and painted light -------------------------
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
        for l, t in zip(f.loops, uv):
            l[uvl].uv = t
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
        t, b = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        t = Z.cross(n).normalized()
        b = n.cross(t).normalized()
    for l in f.loops:
        p = l.vert.co
        l[uvl].uv = (p.dot(t) / tw, p.dot(b) / th)

tree = BVHTree.FromBMesh(bm)
col = bm.loops.layers.float_color.new('Col')
DIRS = []
for i in range(24):
    zc = 1 - (i + 0.5) / 24
    r = math.sqrt(1 - zc * zc)
    a = i * 2.39996
    DIRS.append(Vector((r * math.cos(a), r * math.sin(a), zc)))
HI = 30.0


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
        if f.normal.z > 0.6:      # open to the sky: the turf, the seats, the roofs
            s = max(s, 0.8)
        light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
        shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
        c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
        wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
        tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
        c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
        if tile in ('brick', 'trim') and p.z < ground(p.x, p.y) + 1.2 and f.normal.z < 0.5:   # damp at the foot of the walls
            dd = 1 - (p.z - ground(p.x, p.y)) / 1.2
            dd = min(max(dd, 0), 1)
            c = Vector((c.x * (1 - 0.2 * dd), c.y * (1 - 0.12 * dd), c.z * (1 - 0.2 * dd)))
        if tile == 'glass':
            c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
        if tile == 'picture':   # the turf keeps some shade; the boards and letters are lit signs
            c = c.lerp(Vector((1, 1, 1)), 0.35 if f.normal.z > 0.6 else 0.8)
        l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

me = bpy.data.meshes.new(STEM)
bm.to_mesh(me)
bm.free()
image = bpy.data.images.load(PICTURE)
image.pack()
for i, k in enumerate(keys):
    tile, colour = MATS[k]
    if tile == 'picture':
        m = bpy.data.materials.new(f'{STEM}_picture')
    elif tile == 'lamp':
        m = bpy.data.materials.new(f'{STEM}_{i}_lamp')
    else:
        m = bpy.data.materials.new(f'{STEM}_{i}_paint_{tile}')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    if tile == 'picture':
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    me.materials.append(m)
obj = bpy.data.objects.new(STEM, me)
bpy.context.scene.collection.objects.link(obj)
me.color_attributes.active_color = me.color_attributes['Col']
me.calc_loop_triangles()
by = {}
for t in me.loop_triangles:
    k = keys[t.material_index]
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
