# Builds Cougar Country Drive-In for Pullman Live (decision 0136): its true shape, painted in the
# storybook style.
#
# Cougar Country has stood on North Grand Avenue since 1973, a small square drive-in known for its
# Cub Burger and its milkshakes. Its outline is OpenStreetMap's; its look is read from the aerial
# view (no photo of its own was to hand, so the walls' colours and the sign's lettering are
# estimates, as decision 0136 says):
#   - a square, single-storey drive-in, turned about 48 degrees to the map, its glass front onto
#     Grand Avenue (north-west) and its door on the parking lot (south-west);
#   - cream walls over a red-brown brick foot;
#   - a red shingled mansard band all round the top, over a flat white roof with a row of
#     units on it, as in the aerial view;
#   - a drive-thru window under a little canopy on the north-east side, with a lit menu board;
#   - the tall pole sign by Grand Avenue: COUGAR COUNTRY in lit cream letters on a crimson box,
#     and DRIVE IN on a cream board under it.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The drive-in is built square in its
# own frame (u along its Grand Avenue front, to the north-east; v out of that front, to the
# north-west) and turned onto the map by world().
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and a sign that lights up ('..._lamp').
#
# usage: python -I cougar_country.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 136.3,-551.3 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/cougar_country.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'cougar_country'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the outline (OpenStreetMap's corners: north, west, south, east) and the drive-in's frame ---
CORNERS = [(0.2, 12.25), (-12.3, -1.65), (-0.2, -12.25), (12.3, 1.65)]
_wn = Vector(CORNERS[0]) - Vector(CORNERS[1])          # its Grand Avenue front, west to north
_ne = Vector(CORNERS[3]) - Vector(CORNERS[0])          # its drive-thru side, north to east
ANG = (math.atan2(_wn.y, _wn.x) + math.atan2(_ne.y, _ne.x) + math.pi / 2) / 2
CU, SU = math.cos(ANG), math.sin(ANG)
HU, HV = _wn.length / 2, _ne.length / 2                # half its length along the front, and its depth


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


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
CRIMSON = (0.31, 0.015, 0.033)
MATS = {  # key: (tile, colour)
    'cream': ('stone', (0.8, 0.68, 0.46)),            # the cream stucco walls
    'brick': ('brick', (0.3, 0.1, 0.06)),             # the red-brown brick foot
    'mansard': ('slate', (0.42, 0.075, 0.04)),        # the red shingled band round the top
    'coping': ('trim', (0.74, 0.72, 0.66)),           # the pale trim, soffits and coping
    'flat': ('flat_roof', (0.7, 0.7, 0.68)),          # the flat white roof
    'kit': ('iron', (0.5, 0.5, 0.49)),                # the units on the roof
    'frame': ('iron', (0.1, 0.09, 0.09)),             # the dark window frames
    'door': ('siding', (0.32, 0.05, 0.04)),           # the back doors, painted red
    'awning': ('trim', CRIMSON),                      # the crimson canopies over the door and the drive-thru
    'pole': ('iron', (0.42, 0.42, 0.42)),             # the sign's grey poles
    'signbox': ('trim', CRIMSON),                     # the crimson box of the pole sign
    'letters_lit': ('lamp', (0.95, 0.86, 0.62)),      # its cream letters, lit after dark
    'board_lit': ('lamp', (0.9, 0.85, 0.72)),         # the DRIVE IN board and the menu board, lit after dark
    'letters_red': ('trim', CRIMSON),                 # the crimson letters on the boards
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


# ---- 1. the heights ------------------------------------------------------------------------
FL = max(ground_l(u, v) for u in (-HU, HU) for v in (-HV, HV))   # the floor, at its highest corner
WT = FL + 3.0          # the walls' top, under the mansard's soffit
MB = FL + 3.2          # the mansard's foot
MT = FL + 4.6          # its top: the drive-in's height, from the aerial view's shadows
RF = FL + 4.3          # the flat roof inside it
SILL = FL + 0.85       # the brick foot's top and the windows' sills
HEAD = FL + 2.55       # the windows' heads


def rect(out):
    return [(-HU - out, -HV - out), (HU + out, -HV - out), (HU + out, HV + out), (-HU - out, HV + out)]


# the walls, sides anticlockwise: S (the back, to the south-east), E (the drive-thru, north-east),
# N (the glass front on Grand Avenue, north-west), W (the door on the lot, south-west)
R0 = rect(0)
SIDES = {k: Side(R0[i], R0[(i + 1) % 4]) for i, k in enumerate('SENW')}


def glass_wall(side, s0, s1, z0, z1, step=1.5):
    """A run of windows from s0 to s1, between dark mullions, set a little into the wall."""
    n = max(1, round((s1 - s0) / step))
    w = (s1 - s0) / n
    for k in range(n):
        a, b = side.at(s0 + k * w, -0.06), side.at(s0 + (k + 1) * w, -0.06)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    for k in range(n + 1):
        s = s0 + k * w
        a, b = side.at(s - 0.05, 0.02), side.at(s + 0.05, 0.02)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'frame')
    for z in (z0 + 0.04, z1 - 0.04):
        a, b = side.at(s0, 0.02), side.at(s1, 0.02)
        M.quad((*a, z - 0.04), (*b, z - 0.04), (*b, z + 0.04), (*a, z + 0.04), 'frame')
    # the reveals round the opening, back to the glass
    for s, sg in ((s0, 1), (s1, -1)):
        a, b = side.at(s, 0), side.at(s, -0.06)
        if sg > 0:
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), 'cream')
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, -0.06), side.at(s0, -0.06)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), 'coping')     # the sill
    M.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), 'cream')      # the head


def openings_wall(side, holes):
    """The cream wall above the brick foot, round its openings (s0, s1, z0, z1)."""
    edges = sorted({0.0, side.L} | {h[0] for h in holes} | {h[1] for h in holes})
    for s0, s1 in zip(edges, edges[1:]):
        zs = [SILL, WT]
        cut = [h for h in holes if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6]
        spans = [(SILL, WT)]
        for h in cut:
            new = []
            for z0, z1 in spans:
                if h[3] <= z0 or h[2] >= z1:
                    new.append((z0, z1))
                    continue
                if h[2] > z0:
                    new.append((z0, h[2]))
                if h[3] < z1:
                    new.append((h[3], z1))
            spans = new
        a, b = side.at(s0), side.at(s1)
        for z0, z1 in spans:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')


def brick_foot(side, gaps=()):
    """The brick foot from below the ground up to the sills, with gaps for the doors."""
    edges = sorted({0.0, side.L} | {g[0] for g in gaps} | {g[1] for g in gaps})
    for s0, s1 in zip(edges, edges[1:]):
        if any(g[0] <= s0 + 1e-6 and g[1] >= s1 - 1e-6 for g in gaps):
            continue
        wall(side.at(s0), side.at(s1), ZB, SILL, 'brick')
    a, b = side.at(0, 0.04), side.at(side.L, 0.04)   # a pale cap along its top
    M.quad((*a, SILL - 0.04), (*b, SILL - 0.04), (*b, SILL + 0.03), (*a, SILL + 0.03), 'coping')


def door(side, s0, s1, mat, glazed=False):
    a, b = side.at(s0, -0.05), side.at(s1, -0.05)
    g = FL
    M.quad((*a, ZB), (*b, ZB), (*b, g + 2.25), (*a, g + 2.25), 'glass' if glazed else mat)
    if glazed:   # the frames of a pair of glass doors
        for s in (s0, (s0 + s1) / 2, s1):
            p, q = side.at(s - 0.05, 0.0), side.at(s + 0.05, 0.0)
            M.quad((*p, g), (*q, g), (*q, g + 2.25), (*p, g + 2.25), 'frame')
        for z in (g + 0.05, g + 1.05, g + 2.2):
            p, q = side.at(s0, 0.0), side.at(s1, 0.0)
            M.quad((*p, z - 0.05), (*q, z - 0.05), (*q, z + 0.05), (*p, z + 0.05), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):   # its reveals
        p, q = side.at(s, 0), side.at(s, -0.05)
        if sg > 0:
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.25), (*q, g + 2.25), 'cream')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.25), (*p, g + 2.25), 'cream')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.05), g + 2.25), (*side.at(s0, -0.05), g + 2.25), (*p, g + 2.25), (*q, g + 2.25), 'cream')


def canopy(side, s0, s1, z, out, mat='awning'):
    """A little flat canopy standing out from the wall, with a crimson edge."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    M.quad((*a, z + 0.3), (*A, z + 0.3), (*B, z + 0.3), (*b, z + 0.3), mat)          # its top (sloping a touch)
    M.quad((*b, z), (*B, z), (*A, z), (*a, z), 'coping')                              # its underside
    M.quad((*A, z), (*B, z), (*B, z + 0.3), (*A, z + 0.3), mat)                      # its front edge
    M.quad((*a, z), (*A, z), (*A, z + 0.3), (*a, z + 0.3), mat)
    M.quad((*B, z), (*b, z), (*b, z + 0.3), (*B, z + 0.3), mat)


# the front on Grand Avenue (N side runs from the north corner to the west corner): the dining
# room's big windows over most of it, the kitchen's end blank
N = SIDES['N']
FRONT = (6.2, N.L - 0.9)
brick_foot(N)
openings_wall(N, [(FRONT[0], FRONT[1], SILL, HEAD), (2.2, 3.4, FL + 1.5, HEAD)])
glass_wall(N, FRONT[0], FRONT[1], SILL, HEAD)
glass_wall(N, 2.2, 3.4, FL + 1.5, HEAD, step=1.2)          # a small kitchen window

# the lot side (W side, from the west corner to the south corner): the glass doors under a canopy
# by the west corner, then a run of windows
W = SIDES['W']
DOOR = (1.4, 3.4)
brick_foot(W, gaps=[DOOR])
openings_wall(W, [(DOOR[0], DOOR[1], FL, FL + 2.25), (4.4, 10.4, SILL, HEAD)])
door(W, *DOOR, 'glass', glazed=True)
glass_wall(W, 4.4, 10.4, SILL, HEAD)
canopy(W, DOOR[0] - 0.6, DOOR[1] + 0.6, FL + 2.6, 1.4)

# the drive-thru side (E side, from the south corner to the north corner): the drive-thru window
# under its canopy, and a high window
E = SIDES['E']
DT = (5.0, 6.6)
brick_foot(E)
openings_wall(E, [(DT[0], DT[1], FL + 1.0, FL + 2.2), (10.5, 12.5, FL + 1.6, HEAD)])
glass_wall(E, DT[0], DT[1], FL + 1.0, FL + 2.2, step=0.8)
# the drive-thru window's little shelf
sh0, sh1, sh2, sh3 = E.at(DT[0] - 0.1), E.at(DT[1] + 0.1), E.at(DT[1] + 0.1, 0.35), E.at(DT[0] - 0.1, 0.35)
M.quad((*sh0, FL + 1.0), (*sh1, FL + 1.0), (*sh2, FL + 1.0), (*sh3, FL + 1.0), 'coping')
M.quad((*sh3, FL + 0.92), (*sh2, FL + 0.92), (*sh2, FL + 1.0), (*sh3, FL + 1.0), 'coping')
glass_wall(E, 10.5, 12.5, FL + 1.6, HEAD, step=1.0)
canopy(E, DT[0] - 1.6, DT[1] + 1.6, FL + 2.7, 1.6)

# the back (S side): the kitchen's red back door and a vent
S = SIDES['S']
BACK = (12.6, 13.6)
brick_foot(S, gaps=[BACK])
openings_wall(S, [(BACK[0], BACK[1], FL, FL + 2.25)])
door(S, *BACK, 'door')
p0, p1 = S.at(5.4, 0.0), S.at(6.4, 0.0)
q0, q1 = S.at(5.4, 0.25), S.at(6.4, 0.25)
for z0, z1 in ((FL + 1.9, FL + 2.6),):
    M.quad((*q0, z0), (*q1, z0), (*q1, z1), (*q0, z1), 'kit')
    M.quad((*p0, z0), (*q0, z0), (*q0, z1), (*p0, z1), 'kit')
    M.quad((*q1, z0), (*p1, z0), (*p1, z1), (*q1, z1), 'kit')
    M.quad((*q0, z1), (*q1, z1), (*p1, z1), (*p0, z1), 'kit')
    M.quad((*p0, z0), (*p1, z0), (*q1, z0), (*q0, z0), 'kit')

# ---- 2. the red mansard band round the top, and the flat roof inside it ----------------------
LO, HI_ = rect(0.75), rect(0.12)
IN = rect(-0.22)
for k in range(4):
    a, b = Vector(LO[k]), Vector(LO[(k + 1) % 4])
    c, d = Vector(HI_[(k + 1) % 4]), Vector(HI_[k])
    M.quad((*a, MB), (*b, MB), (*c, MT), (*d, MT), 'mansard')                        # the shingled slope
    M.quad((*a, WT), (*b, WT), (*b, MB), (*a, MB), 'coping')                         # the pale fascia at its foot
    e, f = Vector(R0[k]), Vector(R0[(k + 1) % 4])
    M.quad((*e, WT), (*f, WT), (*b, WT), (*a, WT), 'coping')                         # the soffit underneath
    g, h = Vector(IN[k]), Vector(IN[(k + 1) % 4])
    M.quad((*d, MT), (*c, MT), (*h, MT), (*g, MT), 'coping')                         # the coping along its top
    M.quad((*g, MT), (*h, MT), (*h, RF), (*g, RF), 'cream')                          # the parapet's inner face
M.poly([(*p, RF) for p in IN], 'flat')
# the row of units on the roof, as in the aerial view, and the kitchen's exhaust hood
for u in (-3.0, -1.0, 1.0, 3.0, 5.0):
    M.box(u - 0.75, u + 0.75, -2.1, -0.3, RF, RF + 0.95, 'kit', skip=('B',))
M.box(-6.6, -5.6, -5.4, -4.4, RF, RF + 1.4, 'kit', skip=('B',))
M.box(-6.8, -5.4, -5.6, -4.2, RF + 1.4, RF + 1.55, 'kit', skip=('B',))
M.box(5.8, 6.4, 4.2, 4.8, RF, RF + 0.7, 'kit', skip=('B',))


# ---- 3. the lettering: square block capitals ---------------------------------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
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


def letters(side, s_mid, out, z_mid, text, U, mat, tip=0.0):
    """A line of block capitals centred at s_mid, z_mid on a face, each a little tipsy."""
    width = U * (6 * len(text) - 1)
    st = s_mid - width / 2
    rng = random.Random(text)
    for ch in text:
        if ch != ' ':
            bob = (rng.random() - 0.5) * tip * U * 7
            lean = (rng.random() - 0.5) * tip
            cx, cz = st + 2.5 * U, z_mid + bob
            for q0, q1, r0, r1 in glyph_rects(ch):
                pts = []
                for qq, rr in ((q0, r1), (q1, r1), (q1, r0), (q0, r0)):
                    du, dz = (qq - 2.5) * U, (3.5 - rr) * U
                    du, dz = du * math.cos(lean) - dz * math.sin(lean), du * math.sin(lean) + dz * math.cos(lean)
                    p = side.at(cx + du, out)
                    pts.append((*p, cz + dz))
                M.poly(pts, mat)
        st += U * 6


# ---- 4. the pole sign by Grand Avenue -------------------------------------------------------
PU, PV = HU - 12.8, HV + 4.9          # where its shadow falls in the aerial view
pg = ground_l(PU, PV)
SW_, SD = 2.5, 0.35                   # the box's half-width (along Grand Avenue's traffic: v) and depth
BZ0, BZ1 = pg + 6.4, pg + 8.4         # the crimson box
DZ0, DZ1 = pg + 5.2, pg + 6.1         # the DRIVE IN board
for dv in (-1.7, 1.7):                # the two poles
    M.box(PU - 0.13, PU + 0.13, PV + dv - 0.13, PV + dv + 0.13, pg - 0.3, BZ0, 'pole', skip=('B', 'T'))
M.box(PU - SD, PU + SD, PV - SW_, PV + SW_, BZ0, BZ1, 'signbox')
M.box(PU - SD - 0.04, PU + SD + 0.04, PV - SW_ - 0.04, PV + SW_ + 0.04, BZ1, BZ1 + 0.1, 'coping')
M.box(PU - 0.22, PU + 0.22, PV - 2.1, PV + 2.1, DZ0, DZ1, 'board_lit')
# the faces look up and down Grand Avenue, to the north-east (+u) and the south-west (-u)
for face in (Side((PU + SD, PV - SW_), (PU + SD, PV + SW_)), Side((PU - SD, PV + SW_), (PU - SD, PV - SW_))):
    letters(face, face.L / 2, 0.03, BZ0 + 1.47, 'COUGAR', 0.1, 'letters_lit', tip=0.12)
    letters(face, face.L / 2, 0.03, BZ0 + 0.55, 'COUNTRY', 0.1, 'letters_lit', tip=0.12)
for face in (Side((PU + 0.22, PV - 2.1), (PU + 0.22, PV + 2.1)), Side((PU - 0.22, PV + 2.1), (PU - 0.22, PV - 2.1))):
    letters(face, face.L / 2, 0.03, (DZ0 + DZ1) / 2, 'DRIVE IN', 0.075, 'letters_red', tip=0.1)

# the name over the glass front, on a cream board on the mansard
nb0, nb1 = N.at(N.L / 2 - 4.4, 0.62), N.at(N.L / 2 + 4.4, 0.62)
zb0, zb1 = MB + 0.12, MB + 1.02
M.quad((*nb0, zb0), (*nb1, zb0), (*nb1, zb1), (*nb0, zb1), 'board_lit')
p, q = N.at(N.L / 2 - 4.4, 0.62), N.at(N.L / 2 - 4.4, 0.3)   # its ends
M.quad((*q, zb0), (*p, zb0), (*p, zb1), (*q, zb1), 'coping')
p, q = N.at(N.L / 2 + 4.4, 0.62), N.at(N.L / 2 + 4.4, 0.3)
M.quad((*p, zb0), (*q, zb0), (*q, zb1), (*p, zb1), 'coping')
M.quad((*N.at(N.L / 2 - 4.4, 0.3), zb1), (*N.at(N.L / 2 + 4.4, 0.3), zb1), (*nb1, zb1), (*nb0, zb1), 'coping')
letters(N, N.L / 2, 0.65, (zb0 + zb1) / 2, 'COUGAR COUNTRY', 0.085, 'letters_red', tip=0.1)

# ---- 5. the drive-thru's menu board in the lot ------------------------------------------------
MU, MV = HU + 4.4, 3.6
mg = ground_l(MU, MV)
M.box(MU - 0.08, MU + 0.08, MV - 0.7, MV - 0.56, mg - 0.3, mg + 1.0, 'pole', skip=('B', 'T'))
M.box(MU - 0.08, MU + 0.08, MV + 0.56, MV + 0.7, mg - 0.3, mg + 1.0, 'pole', skip=('B', 'T'))
M.box(MU - 0.12, MU + 0.12, MV - 0.95, MV + 0.95, mg + 1.0, mg + 2.4, 'signbox')
face = Side((MU - 0.12, MV + 0.85), (MU - 0.12, MV - 0.85))
a, b = face.at(0, 0.02), face.at(face.L, 0.02)
M.quad((*a, mg + 1.1), (*b, mg + 1.1), (*b, mg + 2.2), (*a, mg + 2.2), 'board_lit')
# ---- 6. into a Blender mesh, turned to the map: texture positions and painted light --------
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
