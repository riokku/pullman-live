# Builds Cougar Country Drive In for Pullman Live (decision 0136): its true shape, painted in the
# storybook style, matched to street-level notes.
#
# Cougar Country has stood on North Grand Avenue since 1973, a small drive-in known for its Cub
# Burger and its milkshakes. Its outline is OpenStreetMap's and its height is read from the aerial
# view; its look follows written notes taken from street-level photos (July 2025):
#   - a long, low drive-in, turned about 48 degrees to the map, its front onto Grand Avenue
#     (north-west);
#   - pale cream painted concrete-block walls, with square block piers between the windows;
#   - a flat top with a deep sloping skirt of bright red standing-seam metal all round;
#   - on the front, a row of six large dark windows on the north half and a single glass door
#     near the middle;
#   - at the south end, the red roof carries on as a flat drive-up canopy on thin grey posts over
#     the order and pick-up lane, with more glass under it and a CLEARANCE 8'-0" board;
#   - the pole sign at the south-west corner of the lot: a tall, narrow red box leaning back, with
#     a white border, a gold cougar's head in a roundel on top, COUGAR COUNTRY in cream letters
#     with a wobble and DRIVE IN in cream block capitals, and an electronic message screen under
#     it, all on one dark grey steel pole;
#   - two white sandwich boards with red tops by the windows, a red wooden fence screen at the
#     south end and a small white shed at the north end.
# The letters are plain block capitals (the real sign's script and the cougar are not copied).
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
GLASS = (0.05, 0.13, 0.17)
RED = (0.6, 0.025, 0.02)            # the bright red metal roof
SIGNRED = (0.5, 0.02, 0.02)         # the pole sign's red box
MATS = {  # key: (tile, colour)
    'block': ('brick', (1.0, 0.86, 0.58)),            # the pale cream painted concrete block
    'seam': ('siding', RED),                          # the red standing-seam metal skirt and canopy
    'coping': ('trim', (0.78, 0.76, 0.7)),            # the pale soffits and coping
    'flat': ('flat_roof', (0.7, 0.7, 0.68)),          # the flat white roof
    'kit': ('iron', (0.5, 0.5, 0.49)),                # the units on the roof
    'frame': ('iron', (0.1, 0.09, 0.09)),             # the dark window frames
    'door': ('siding', (0.32, 0.05, 0.04)),           # the back doors, painted red
    'post': ('iron', (0.45, 0.46, 0.47)),             # the canopy's thin grey posts
    'pole': ('iron', (0.1, 0.1, 0.11)),               # the sign's dark grey steel pole
    'signbox': ('trim', SIGNRED),                     # the red box of the pole sign
    'border': ('trim', (0.86, 0.85, 0.82)),           # its white border
    'gold': ('trim', (0.75, 0.48, 0.07)),             # the gold roundel
    'cougar': ('trim', (0.28, 0.13, 0.04)),           # the cougar's head on it
    'letters_lit': ('lamp', (0.96, 0.9, 0.72)),       # the cream letters, lit after dark
    'screen_lit': ('lamp', (0.85, 0.55, 0.3)),        # the message screen
    'screen_red': ('lamp', (0.8, 0.12, 0.06)),
    'screen_green': ('lamp', (0.25, 0.6, 0.2)),
    'board_lit': ('lamp', (0.9, 0.85, 0.72)),         # the menu board, lit after dark
    'board': ('trim', (0.85, 0.84, 0.8)),             # the pale CLEARANCE board and the sandwich boards
    'ink': ('trim', (0.08, 0.08, 0.08)),              # dark letters
    'fence': ('wood', (0.4, 0.05, 0.03)),             # the red wooden fence screen
    'shed': ('siding', (0.85, 0.85, 0.82)),           # the white shed
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.03, 0.08, 0.1)),       # rooms left dark at night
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



def prism(M_, pts, z0, z1, mat, top=True):
    """An upright prism over a ring of points (anticlockwise), its sides and top."""
    n = len(pts)
    for k in range(n):
        a, b = pts[k], pts[(k + 1) % n]
        M_.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    if top:
        M_.poly([(*p, z1) for p in pts], mat)


def cyl(cx, cy, r, z0, z1, mat, segs=8):
    prism(M, [(cx + r * math.cos(2 * math.pi * k / segs), cy + r * math.sin(2 * math.pi * k / segs)) for k in range(segs)],
          z0, z1, mat)


# ---- 1. the heights ------------------------------------------------------------------------
FL = max(ground_l(u, v) for u in (-HU, HU) for v in (-HV, HV))   # the floor, at its highest corner
WT = FL + 2.75         # the walls' top, under the skirt's soffit
MB = FL + 2.95         # the red skirt's foot
MT = FL + 4.5          # its top: the drive-in's height, from the aerial view's shadows
RF = FL + 4.2          # the flat roof inside it
SILL = FL + 0.7        # the windows' sills
HEAD = FL + 2.45       # the windows' heads
CW = 3.4               # the drive-up canopy's width, over the lane along the south-west end
UW = -HU + CW          # the shop's south-west wall, under the canopy
CT = MB - 0.02         # the canopy's top
CF = CT - 0.42         # its red fascia's foot (2.5 m clear, over the CLEARANCE 8'-0" board's 2.44)


def rect(out, u0=None):
    u0 = UW if u0 is None else u0
    return [(u0 - out, -HV - out), (HU + out, -HV - out), (HU + out, HV + out), (u0 - out, HV + out)]


# the walls, sides anticlockwise: S (the back, to the south-east), E (the north-east end),
# N (the front on Grand Avenue, north-west), W (the order windows, under the canopy)
R0 = rect(0)
SIDES = {k: Side(R0[i], R0[(i + 1) % 4]) for i, k in enumerate('SENW')}


def glass_wall(side, s0, s1, z0, z1, step=1.5):
    """A run of windows from s0 to s1, between dark mullions, set a little into the wall."""
    n = max(1, round((s1 - s0) / step))
    w = (s1 - s0) / n
    for k in range(n):
        a, b = side.at(s0 + k * w, -0.08), side.at(s0 + (k + 1) * w, -0.08)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    for k in range(n + 1):
        s = s0 + k * w
        a, b = side.at(s - 0.04, -0.06), side.at(s + 0.04, -0.06)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'frame')
    for z in (z0 + 0.03, z1 - 0.03):
        a, b = side.at(s0, -0.06), side.at(s1, -0.06)
        M.quad((*a, z - 0.03), (*b, z - 0.03), (*b, z + 0.03), (*a, z + 0.03), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):   # the reveals round the opening, back to the glass
        a, b = side.at(s, 0), side.at(s, -0.08)
        if sg > 0:
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), 'block')
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'block')
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, -0.08), side.at(s0, -0.08)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), 'coping')     # the sill
    M.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), 'block')      # the head


def block_wall(side, holes):
    """The block wall from below the ground to the soffit, round its openings (s0, s1, z0, z1)."""
    edges = sorted({0.0, side.L} | {h[0] for h in holes} | {h[1] for h in holes})
    for s0, s1 in zip(edges, edges[1:]):
        cut = [h for h in holes if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6]
        spans = [(ZB, WT)]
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
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'block')


def door(side, s0, s1, mat, glazed=False):
    a, b = side.at(s0, -0.06), side.at(s1, -0.06)
    g = FL
    M.quad((*a, ZB), (*b, ZB), (*b, g + 2.2), (*a, g + 2.2), 'glass' if glazed else mat)
    if glazed:   # the frame of a single glass door, and its push bar
        for s in (s0, s1):
            p, q = side.at(s - 0.05, -0.02), side.at(s + 0.05, -0.02)
            M.quad((*p, g), (*q, g), (*q, g + 2.2), (*p, g + 2.2), 'frame')
        for z in (g + 0.1, g + 1.0, g + 2.15):
            p, q = side.at(s0, -0.02), side.at(s1, -0.02)
            M.quad((*p, z - 0.05), (*q, z - 0.05), (*q, z + 0.05), (*p, z + 0.05), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):   # its reveals
        p, q = side.at(s, 0), side.at(s, -0.06)
        if sg > 0:
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.2), (*q, g + 2.2), 'block')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.2), (*p, g + 2.2), 'block')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.06), g + 2.2), (*side.at(s0, -0.06), g + 2.2), (*p, g + 2.2), (*q, g + 2.2), 'block')


def piers(side, at, w=0.42, out=0.16):
    for s in at:
        pier(side, s, w, out, ZB, WT, 'block')


# the front on Grand Avenue (N side runs from the north corner to the canopy): six big dark
# windows between block piers on the north half, then the single glass door near the middle
N = SIDES['N']
PS = [0.55 + 1.5 * k for k in range(7)]                       # the piers
WINS = [(PS[k] + 0.21, PS[k + 1] - 0.21) for k in range(6)]   # the six windows between them
DOOR = (PS[-1] + 0.65, PS[-1] + 1.65)
block_wall(N, [(a, b, SILL, HEAD) for a, b in WINS] + [(DOOR[0], DOOR[1], FL, FL + 2.2)])
for a, b in WINS:
    glass_wall(N, a, b, SILL, HEAD, step=2.0)
door(N, *DOOR, 'glass', glazed=True)
piers(N, PS + [DOOR[1] + 0.6, N.L - 0.21])
# a crimson-and-grey team roundel stuck on the window by the door
dc = N.at(WINS[-1][1] - 0.5, -0.07)
for k in range(10):
    a0, a1 = 2 * math.pi * k / 10, 2 * math.pi * (k + 1) / 10
    for r0, r1, mat in ((0.0, 0.2, 'signbox'), (0.2, 0.26, 'coping')):
        pts = [(r0, a0), (r1, a0), (r1, a1), (r0, a1)] if r0 else [(0, 0), (r1, a0), (r1, a1)]
        M.poly([(*(dc + N.t * (r * math.cos(t))), FL + 1.6 + r * math.sin(t)) for r, t in pts], mat)

# under the canopy (W side, from the front to the back): the order and pick-up windows, the lit
# menu board, and a staff door
W = SIDES['W']
OW = (1.6, 10.6)
MENU = (11.4, 13.4)
SD_ = (14.4, 15.3)
block_wall(W, [(OW[0], OW[1], FL + 0.95, HEAD), (SD_[0], SD_[1], FL, FL + 2.2)])
glass_wall(W, OW[0], OW[1], FL + 0.95, HEAD, step=1.5)
piers(W, [OW[0] - 0.21, (OW[0] + OW[1]) / 2, OW[1] + 0.21])
door(W, *SD_, 'door')
sh0, sh1 = W.at(OW[0]), W.at(OW[1])        # a pick-up shelf under the windows
sh2, sh3 = W.at(OW[1], 0.3), W.at(OW[0], 0.3)
M.quad((*sh0, FL + 0.95), (*sh1, FL + 0.95), (*sh2, FL + 0.95), (*sh3, FL + 0.95), 'coping')
M.quad((*sh3, FL + 0.88), (*sh2, FL + 0.88), (*sh2, FL + 0.95), (*sh3, FL + 0.95), 'coping')
a, b = W.at(MENU[0], 0.06), W.at(MENU[1], 0.06)
M.quad((*a, FL + 0.9), (*b, FL + 0.9), (*b, FL + 2.2), (*a, FL + 2.2), 'board_lit')
for s in (MENU[0], MENU[1]):
    p, q = W.at(s - 0.04, 0.08), W.at(s + 0.04, 0.08)
    M.quad((*p, FL + 0.85), (*q, FL + 0.85), (*q, FL + 2.25), (*p, FL + 2.25), 'signbox')

# the north-east end (E side): plain block, with two small high windows
E = SIDES['E']
block_wall(E, [(4.0, 5.4, FL + 1.6, HEAD), (10.7, 12.1, FL + 1.6, HEAD)])
glass_wall(E, 4.0, 5.4, FL + 1.6, HEAD, step=2.0)
glass_wall(E, 10.7, 12.1, FL + 1.6, HEAD, step=2.0)
piers(E, [0.21, E.L / 2, E.L - 0.21])

# the back (S side): the kitchen's red back door and a vent
S = SIDES['S']
BACK = (S.L - 3.2, S.L - 2.2)
block_wall(S, [(BACK[0], BACK[1], FL, FL + 2.2)])
door(S, *BACK, 'door')
piers(S, [0.21, S.L / 2, S.L - 0.21])
p0, p1 = S.at(5.4, 0.0), S.at(6.4, 0.0)
q0, q1 = S.at(5.4, 0.25), S.at(6.4, 0.25)
for z0, z1 in ((FL + 1.9, FL + 2.5),):
    M.quad((*q0, z0), (*q1, z0), (*q1, z1), (*q0, z1), 'kit')
    M.quad((*p0, z0), (*q0, z0), (*q0, z1), (*p0, z1), 'kit')
    M.quad((*q1, z0), (*p1, z0), (*p1, z1), (*q1, z1), 'kit')
    M.quad((*q0, z1), (*q1, z1), (*p1, z1), (*p0, z1), 'kit')
    M.quad((*p0, z0), (*p1, z0), (*q1, z0), (*q0, z0), 'kit')

# ---- 2. the red metal skirt round the top, and the flat roof inside it ------------------------
LO, HI_ = rect(0.85), rect(0.12)
IN = rect(-0.2)
for k in range(4):
    a, b = Vector(LO[k]), Vector(LO[(k + 1) % 4])
    c, d = Vector(HI_[(k + 1) % 4]), Vector(HI_[k])
    M.quad((*a, MB), (*b, MB), (*c, MT), (*d, MT), 'seam')                           # the sloping red metal
    M.quad((*a, MB - 0.12), (*b, MB - 0.12), (*b, MB), (*a, MB), 'seam')              # its drip edge
    e, f = Vector(R0[k]), Vector(R0[(k + 1) % 4])
    if k != 3:   # the soffits underneath (on the canopy side the skirt sits on the canopy)
        M.quad((*e, WT), (*f, WT), (*b, MB - 0.12), (*a, MB - 0.12), 'coping')
    g, h = Vector(IN[k]), Vector(IN[(k + 1) % 4])
    M.quad((*d, MT), (*c, MT), (*h, MT), (*g, MT), 'coping')                         # the coping along its top
    M.quad((*g, MT), (*h, MT), (*h, RF), (*g, RF), 'block')                          # the parapet's inner face
M.poly([(*p, RF) for p in IN], 'flat')
# the row of units on the roof, as in the aerial view, and the kitchen's exhaust hood
for u in (-1.5, 0.5, 2.5, 4.5):
    M.box(u - 0.75, u + 0.75, -2.1, -0.3, RF, RF + 0.95, 'kit', skip=('B',))
M.box(-4.6, -3.6, -5.4, -4.4, RF, RF + 1.4, 'kit', skip=('B',))
M.box(-4.8, -3.4, -5.6, -4.2, RF + 1.4, RF + 1.55, 'kit', skip=('B',))
M.box(5.8, 6.4, 4.2, 4.8, RF, RF + 0.7, 'kit', skip=('B',))

# ---- 3. the drive-up canopy over the lane, on thin grey posts ---------------------------------
C0, C1 = -HV - 0.3, HV + 0.3            # its ends, a touch past the shop's back and front
CU0 = -HU                               # its outer edge
M.poly([(CU0, C0, CT), (UW, C0, CT), (UW, C1, CT), (CU0, C1, CT)], 'seam')        # its red top
M.poly([(CU0, C1, CF), (UW, C1, CF), (UW, C0, CF), (CU0, C0, CF)], 'coping')       # its underside
M.quad((CU0, C1, CF), (CU0, C0, CF), (CU0, C0, CT + 0.06), (CU0, C1, CT + 0.06), 'seam')   # the fascia, outer side
M.quad((CU0, C0, CF), (UW, C0, CF), (UW, C0, CT + 0.06), (CU0, C0, CT + 0.06), 'seam')     # the back end
M.quad((UW, C1, CF), (CU0, C1, CF), (CU0, C1, CT + 0.06), (UW, C1, CT + 0.06), 'seam')     # the front end
for v in (C0 + 0.25, 0.0, C1 - 0.25):
    M.box(CU0 + 0.12, CU0 + 0.24, v - 0.06, v + 0.06, ZB, CF, 'post', skip=('B', 'T'))


# ---- 4. the lettering: square block capitals ---------------------------------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    '8': ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'],
    '-': ['.....', '.....', '.....', 'XXXXX', '.....', '.....', '.....'],
    "'": ['..X..', '..X..', '.....', '.....', '.....', '.....', '.....'],
    '"': ['.X.X.', '.X.X.', '.....', '.....', '.....', '.....', '.....'],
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


# the CLEARANCE 8'-0" board on the canopy's front fascia, over the lane
cl = Side((UW, C1), (CU0, C1))
a, b = cl.at(0.15, 0.02), cl.at(cl.L - 0.15, 0.02)
M.quad((*a, CF + 0.06), (*b, CF + 0.06), (*b, CT - 0.02), (*a, CT - 0.02), 'board')
letters(cl, cl.L / 2, 0.035, (CF + CT) / 2 + 0.02, 'CLEARANCE 8\'-0"', 0.028, 'ink')

# ---- 5. the pole sign at the south-west corner of the lot --------------------------------------
PU, PV = HU - 12.8, HV + 4.9          # where its shadow falls in the aerial view
pg = ground_l(PU, PV)
SW_, SD = 1.0, 0.3                    # the red box's half-width (its faces look along Grand: v) and depth
BZ0, BZ1 = pg + 5.2, pg + 8.4         # the red box
TZ0, TZ1 = pg + 3.7, pg + 4.95        # the message screen under it
RZ = BZ1 + 0.85                       # the roundel's centre
RR = 0.8                              # and its radius
LEAN = 0.1                            # the box leans back from the street: this much sideways per metre up
cyl(PU, PV, 0.16, pg - 0.3, BZ0 + 0.2, 'pole')
SIGN0 = len(M.faces)                  # (from here, everything leans with the box)
M.box(PU - SD, PU + SD, PV - SW_, PV + SW_, BZ0, BZ1, 'border')
M.box(PU - 0.06, PU + 0.06, PV - 0.12, PV + 0.12, BZ1, RZ - RR + 0.1, 'border', skip=('B', 'T'))   # the roundel's neck
faces = (Side((PU + SD, PV - SW_), (PU + SD, PV + SW_)), Side((PU - SD, PV + SW_), (PU - SD, PV - SW_)))
for face in faces:
    a, b = face.at(0.12, 0.01), face.at(face.L - 0.12, 0.01)
    M.quad((*a, BZ0 + 0.12), (*b, BZ0 + 0.12), (*b, BZ1 - 0.12), (*a, BZ1 - 0.12), 'signbox')
    letters(face, face.L / 2, 0.03, BZ0 + 2.45, 'COUGAR', 0.045, 'letters_lit', tip=0.22)
    letters(face, face.L / 2, 0.03, BZ0 + 1.72, 'COUNTRY', 0.039, 'letters_lit', tip=0.22)
    letters(face, face.L / 2, 0.03, BZ0 + 0.7, 'DRIVE IN', 0.033, 'letters_lit')
# the roundel: a gold disc with a white rim, both faces, and a simple cougar's head on it
for sx in (1, -1):
    def rp(r, t, out, sx=sx):
        return (PU + sx * (SD * 0.5 + out), PV + sx * r * math.cos(t), RZ + r * math.sin(t))
    segs = 16
    for k in range(segs):
        t0, t1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
        M.poly([rp(0, 0, 0.0), rp(RR - 0.1, t0, 0.0), rp(RR - 0.1, t1, 0.0)], 'gold')
        M.poly([rp(RR - 0.1, t0, -0.01), rp(RR, t0, -0.01), rp(RR, t1, -0.01), rp(RR - 0.1, t1, -0.01)], 'border')
    head = [(0.0, -0.42), (0.26, -0.24), (0.34, 0.08), (0.3, 0.36), (0.18, 0.22), (0.0, 0.26),
            (-0.18, 0.22), (-0.3, 0.36), (-0.34, 0.08), (-0.26, -0.24)]   # chin, cheeks, ears
    M.poly([(PU + sx * (SD * 0.5 + 0.02), PV + sx * x, RZ + y) for x, y in head], 'cougar')
    for ex in (-0.12, 0.12):   # its eyes
        M.poly([(PU + sx * (SD * 0.5 + 0.03), PV + sx * (ex + dx), RZ + 0.06 + dy)
                for dx, dy in ((-0.05, 0), (0.0, -0.025), (0.05, 0), (0.0, 0.025))], 'gold')
# the disc's edge, between the two faces
for k in range(16):
    t0, t1 = 2 * math.pi * k / 16, 2 * math.pi * (k + 1) / 16
    p0 = (PV + RR * math.cos(t0), RZ + RR * math.sin(t0))
    p1 = (PV + RR * math.cos(t1), RZ + RR * math.sin(t1))
    M.quad((PU - SD * 0.5 - 0.01, *p0), (PU + SD * 0.5 + 0.01, *p0), (PU + SD * 0.5 + 0.01, *p1), (PU - SD * 0.5 - 0.01, *p1), 'border')
for i in range(SIGN0, len(M.faces)):   # lean the box and its roundel back, away from the street
    pts, mat = M.faces[i]
    M.faces[i] = ([Vector((p.x, p.y - LEAN * max(p.z - BZ0, 0), p.z)) for p in pts], mat)
# the message screen: a dark frame round a bright, many-coloured face
M.box(PU - 0.2, PU + 0.2, PV - 1.0, PV + 1.0, TZ0, TZ1, 'pole')
for face in (Side((PU + 0.2, PV - 1.0), (PU + 0.2, PV + 1.0)), Side((PU - 0.2, PV + 1.0), (PU - 0.2, PV - 1.0))):
    a, b = face.at(0.08, 0.01), face.at(face.L - 0.08, 0.01)
    M.quad((*a, TZ0 + 0.08), (*b, TZ0 + 0.08), (*b, TZ1 - 0.08), (*a, TZ1 - 0.08), 'screen_lit')
    for s0, s1, z0, z1, mat in ((0.25, 0.85, 0.2, 0.75, 'screen_red'), (1.1, 1.75, 0.3, 0.9, 'screen_green')):
        a, b = face.at(s0, 0.02), face.at(s1, 0.02)
        M.quad((*a, TZ0 + z0), (*b, TZ0 + z0), (*b, TZ0 + z1), (*a, TZ0 + z1), mat)

# ---- 6. round the lot: sandwich boards, the fence screen and the shed ------------------------
for s in (2.0, 5.0):   # two white A-frame boards with red tops, out by the windows
    c = N.at(s, 1.3)
    cg = ground(*world(c.x, c.y))
    for sg in (1, -1):
        f0, f1 = N.at(s - 0.3, 1.3 + sg * 0.03), N.at(s + 0.3, 1.3 + sg * 0.03)
        g0, g1 = N.at(s - 0.3, 1.3 + sg * 0.3), N.at(s + 0.3, 1.3 + sg * 0.3)
        pts = [(*g0, cg), (*g1, cg), (*f1, cg + 0.95), (*f0, cg + 0.95)]
        M.poly(pts if sg > 0 else list(reversed(pts)), 'board')
        h0, h1 = N.at(s - 0.3, 1.3 + sg * 0.06), N.at(s + 0.3, 1.3 + sg * 0.06)
        top = [(*h0, cg + 0.75), (*h1, cg + 0.75), (*f1, cg + 0.96), (*f0, cg + 0.96)]
        M.poly([(x, y, z) for x, y, z in (top if sg > 0 else list(reversed(top)))], 'signbox')
# the red wooden fence screen at the south end, past the canopy's back
fg = min(ground_l(u, -HV - 0.6) for u in (-HU - 4.2, -HU - 2.3, -HU - 0.4))
M.box(-HU - 4.2, -HU - 0.4, -HV - 0.7, -HV - 0.6, fg - 0.3, fg + 2.0, 'fence', skip=('B',))
for u in (-HU - 4.2, -HU - 2.3, -HU - 0.4):
    M.box(u - 0.06, u + 0.06, -HV - 0.76, -HV - 0.54, fg - 0.3, fg + 2.1, 'fence', skip=('B',))
# the small white shed at the north end
sg_ = min(ground_l(HU + 1.4, v) for v in (-1.0, 1.0))
M.box(HU + 1.2, HU + 3.0, -1.2, 1.2, sg_ - 0.3, sg_ + 2.0, 'shed', skip=('B', 'T'))
M.quad((HU + 1.05, -1.35, sg_ + 2.0), (HU + 3.15, -1.35, sg_ + 2.25), (HU + 3.15, 1.35, sg_ + 2.25), (HU + 1.05, 1.35, sg_ + 2.0), 'kit')
M.quad((HU + 1.05, 1.35, sg_ + 2.0), (HU + 3.15, 1.35, sg_ + 2.25), (HU + 3.15, -1.35, sg_ + 2.25), (HU + 1.05, -1.35, sg_ + 2.0), 'kit')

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
SIZE = {'block': (5.4, 7.7)}   # the concrete block: the brick tile, drawn larger
for f in bm.faces:
    kind = keys[f.material_index]
    tile = MATS[kind][0]
    if tile not in TILE:
        for l in f.loops:
            l[uvl].uv = (0.5, 0.5)
        continue
    tw, th = SIZE.get(kind, TILE[tile])
    n = f.normal
    if abs(n.z) > 0.97:
        tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        tx = Z.cross(n).normalized()
        ty = n.cross(tx).normalized()
    if kind == 'seam':   # the siding's boards turned to run down the slope: standing seams
        tx, ty = ty, tx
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
HI = 5.0            # a low building: its walls get most of the warm daylight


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
