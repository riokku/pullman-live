# Builds Zoe Coffee and Kitchen, on East Main Street beside the Texaco, for Pullman Live (decision
# 0159): its true shape, matched to street-level notes and painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 23 m by 14 m, turned about 42 degrees to the map, its north
# end towards East Main Street, the patio along the north-west side and a drive lane round it. Its
# look follows written notes taken by hand from Street View pictures of July 2025 and 2022
# (decision 0159 says what is still a guess):
#   - a concrete foot, stained wood boards set upright, and a white fascia band on top with a thin
#     orange strip along the top edge, round a white flat roof with a few units;
#   - big red-framed windows on the street end and the patio side, a glass door onto the patio and
#     a red OPEN sign in a window;
#   - a dark charcoal canopy band under the fascia, with black barn lamps arching over it;
#   - a round charcoal ZOE badge high on the fascia of the street end (the small lettering round
#     its ring is a plain white ring here);
#   - a drive-through canopy on round white posts on the south-east side, over a grey wall with
#     the window and a red bollard;
#   - the patio with planters and red-and-white umbrellas;
#   - the pole sign by the road: a red box with the badge on both faces, over a full-colour screen.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along it
# towards the north-east, v across it towards the north-west) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the sign that lights up ('..._lamp').
#
# usage: python -I zoe_coffee.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Zoe Coffee and Kitchen" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/zoe_coffee.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'zoe_coffee'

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
    'white': ('trim', (0.95, 0.95, 0.93)),            # the white fascia band
    'wall': ('trim', (0.8, 0.8, 0.78)),               # the reveals round the windows and doors
    'coping': ('trim', (0.82, 0.8, 0.76)),            # the sills
    'boards': ('wood', (0.34, 0.18, 0.08)),           # the stained wood boards, set upright
    'batten': ('wood', (0.17, 0.08, 0.03)),           # the joints between the boards
    'wainscot': ('stone', (0.42, 0.42, 0.4)),         # the concrete foot
    'orange': ('trim', (0.8, 0.3, 0.05)),             # the thin orange strip along the top
    'charcoal': ('trim', (0.06, 0.06, 0.065)),        # the canopy band and the badge
    'grey': ('stone', (0.5, 0.5, 0.49)),              # the wall under the drive-through canopy
    'roof': ('flat_roof', (0.82, 0.82, 0.8)),         # the white flat roof
    'parapet': ('stone', (0.66, 0.67, 0.66)),
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.45, 0.03, 0.025)),           # the red window frames
    'door': ('iron', (0.3, 0.3, 0.32)),
    'black': ('iron', (0.035, 0.035, 0.04)),          # the barn lamps and the screen's case
    'post': ('iron', (0.85, 0.85, 0.83)),             # the round white posts
    'bollard': ('iron', (0.6, 0.04, 0.03)),
    'signred': ('trim', (0.55, 0.04, 0.03)),          # the red box on the pole sign
    'pole': ('iron', (0.2, 0.2, 0.2)),
    'patio': ('stone', (0.6, 0.58, 0.54)),
    'planter': ('stone', (0.3, 0.3, 0.3)),
    'shrub': ('trim', (0.12, 0.3, 0.08)),
    'table': ('wood', (0.4, 0.22, 0.1)),
    'umbrella': ('trim', (0.6, 0.06, 0.04)),          # the red-and-white umbrellas
    'umbrella_w': ('trim', (0.85, 0.85, 0.82)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'letters_lit': ('lamp', (1.0, 0.97, 0.88)),
    'neon': ('lamp', (0.95, 0.06, 0.04)),             # the OPEN sign in the window
    'screen': ('lamp', (0.25, 0.45, 0.85)),           # the full-colour screen on the pole sign
    'screen2': ('lamp', (0.95, 0.55, 0.15)),
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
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
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), 'wall')
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'wall')
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, -0.06), side.at(s0, -0.06)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), 'coping')     # the sill
    M.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), 'wall')      # the head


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
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.25), (*q, g + 2.25), 'wall')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.25), (*p, g + 2.25), 'wall')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.05), g + 2.25), (*side.at(s0, -0.05), g + 2.25), (*p, g + 2.25), (*q, g + 2.25), 'wall')


# ---- the lettering: square block capitals ---------------------------------------------------
FONT = {
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'K': ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
    "'": ['..X..', '..X..', '.X...', '.....', '.....', '.....', '.....'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'J': ['..XXX', '...X.', '...X.', '...X.', '...X.', 'X..X.', '.XX..'],
    'X': ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
    'Z': ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'Q': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X.X.X', 'X..X.', '.XX.X'],
    '&': ['.XX..', 'X..X.', '.XX..', '.X...', 'X.X.X', 'X..X.', '.XX.X'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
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


# ---- 1. the frame, the outline (OpenStreetMap's) and the heights --------------------------------
CU, SU = 0.7414, 0.6708   # u runs along the building towards the north-east, v towards the north-west


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -11.35, 11.35    # the south-west end and the north-east end, towards East Main Street
V0, V1 = -6.95, 6.95      # the south-east side and the north-west side, on the lot and the patio
FL = max(ground_l(u, v) for u in (U0, 0, U1) for v in (V0, V1)) + 0.12
WS = FL + 0.45            # the foot's top
WT = FL + 3.3             # the boards' top, under the white fascia band
RF = FL + 4.3             # the flat roof
PZ = FL + 4.8             # the parapet's top
def holed(side, z0, z1, holes, mat):
    """A wall from z0 to z1 round its openings (s0, s1, z0, z1)."""
    edges = sorted({0.0, side.L} | {h[0] for h in holes} | {h[1] for h in holes})
    for s0, s1 in zip(edges, edges[1:]):
        spans = [(z0, z1)]
        for h in holes:
            if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6:
                new = []
                for a, b in spans:
                    if h[3] <= a or h[2] >= b:
                        new.append((a, b))
                        continue
                    if h[2] > a:
                        new.append((a, h[2]))
                    if h[3] < b:
                        new.append((h[3], b))
                spans = new
        for a, b in spans:
            wall(side.at(s0), side.at(s1), a, b, mat)


# ---- 2. the walls: a concrete foot, stained upright boards, the white fascia band on top --------
SE = Side((U0, V0), (U1, V0))        # the drive-through side
NE = Side((U1, V0), (U1, V1))        # the end towards East Main Street
NW = Side((U1, V1), (U0, V1))        # on the patio
SW = Side((U0, V1), (U0, V0))


def windows(side, spans, holes, z0, z1):
    for s0, s1 in spans:
        glass_wall(side, s0, s1, z0, z1, step=1.3)
        holes.append((s0, s1, z0, z1))


def battens(side, holes, skip=()):
    """Dark joints between the upright boards, every 0.9 m, stopping at the openings."""
    k = 1
    while k * 0.9 < side.L - 0.2:
        s = k * 0.9
        k += 1
        if any(a <= s <= b for a, b in skip):
            continue
        spans = [(WS, WT)]
        for h in holes:
            if h[0] - 0.05 <= s <= h[1] + 0.05:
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
        a, b = side.at(s - 0.025, 0.02), side.at(s + 0.025, 0.02)
        for z0, z1 in spans:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'batten')


def clad(side, holes, skip=()):
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, WT, holes, 'boards')
    holed(side, WT, PZ, holes, 'white')
    battens(side, holes, skip)
    a, b = side.at(-0.03, 0.03), side.at(side.L + 0.03, 0.03)     # the thin orange strip along the top
    M.quad((*a, PZ - 0.12), (*b, PZ - 0.12), (*b, PZ), (*a, PZ), 'orange')


def disc(side, s, zc, r, out, mat, n=16):
    """A round badge standing `out` metres proud of a face: its front and its rim."""
    ring = [(s + r * math.cos(2 * math.pi * k / n), zc + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    M.poly([(*side.at(q, out), z) for q, z in ring], mat)
    for k in range(n):
        (q0, z0), (q1, z1) = ring[k], ring[(k + 1) % n]
        M.quad((*side.at(q0, 0), z0), (*side.at(q1, 0), z1), (*side.at(q1, out), z1), (*side.at(q0, out), z0), mat)


def badge(side, s, zc, r, out=0.1):
    """The round charcoal ZOE badge: white ZOE in the middle and a thin white ring for the words round it."""
    disc(side, s, zc, r, out, 'charcoal')
    n, ri, ro = 16, r * 0.76, r * 0.86
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        pts = [(ri, a0), (ro, a0), (ro, a1), (ri, a1)]
        M.poly([(*side.at(s + rr * math.cos(aa), out + 0.01), zc + rr * math.sin(aa)) for rr, aa in pts], 'umbrella_w')
    letters(side, s, out + 0.01, zc, 'ZOE', r * 0.066, 'letters_lit')


def barn_lamp(side, s):
    """A black gooseneck barn lamp arching out over the white fascia band, lit underneath."""
    a, b = side.at(s - 0.03, 0.0), side.at(s + 0.03, 0.0)
    A, B = side.at(s - 0.03, 0.08), side.at(s + 0.03, 0.08)
    wall(A, B, PZ - 0.35, PZ + 0.3, 'black')                     # the riser up the wall
    M.quad((*A, PZ + 0.3), (*B, PZ + 0.3), (*b, PZ + 0.3), (*a, PZ + 0.3), 'black')
    p, q = side.at(s - 0.03, 0.55), side.at(s + 0.03, 0.55)
    M.quad((*A, PZ + 0.3), (*B, PZ + 0.3), (*q, PZ + 0.22), (*p, PZ + 0.22), 'black')   # the arm out
    c = side.at(s, 0.55)
    for k in range(6):                                           # the shade, a low cone
        a0, a1 = 2 * math.pi * k / 6, 2 * math.pi * (k + 1) / 6
        r0 = Vector((c.x + 0.2 * math.cos(a0), c.y + 0.2 * math.sin(a0)))
        r1 = Vector((c.x + 0.2 * math.cos(a1), c.y + 0.2 * math.sin(a1)))
        M.poly([(*r0, PZ - 0.02), (*r1, PZ - 0.02), (c.x, c.y, PZ + 0.24)], 'black')
    M.poly([(c.x + 0.18 * math.cos(-2 * math.pi * k / 6), c.y + 0.18 * math.sin(-2 * math.pi * k / 6), PZ - 0.01) for k in range(6)], 'lamp')


def post(u, v, z0, z1, r, mat, n=6):
    """A round post or bollard."""
    ring = [(u + r * math.cos(2 * math.pi * k / n), v + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        a, b = ring[k], ring[(k + 1) % n]
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    M.poly([(*p, z1) for p in ring], mat)


# the end towards East Main Street: a row of big red-framed windows, the badge on the fascia
holes = []
windows(NE, [(0.8, 6.5), (7.4, 13.1)], holes, FL + 0.5, FL + 2.6)
clad(NE, holes)
letters(NE, 3.6, -0.03, FL + 1.9, 'OPEN', 0.035, 'neon')
badge(NE, 6.95, (WT + PZ) / 2, 0.66)
# the patio side: big windows and a glass door, all framed in red
holes = []
windows(NW, [(0.6, 7.6), (10.6, 15.0)], holes, FL + 0.5, FL + 2.6)
door(NW, 8.2, 10.0, 'glass', glazed=True)
holes.append((8.2, 10.0, FL, FL + 2.25))
clad(NW, holes)
# the dark charcoal canopy band under the white fascia, along both, with the barn lamps above
band(NE.a, NE.b, FL + 2.95, WT, 0.8, 'charcoal')
band(NW.a, NW.b + Vector((7.0, 0)), FL + 2.95, WT, 0.8, 'charcoal')
for side, ss in ((NE, (1.8, 5.2, 8.7, 12.1)), (NW, (1.6, 5.0, 8.4, 11.8, 15.2))):
    for s in ss:
        barn_lamp(side, s)
# the drive-through side: a grey wall with its window under a deep flat canopy on round white posts
D0, D1, DD = 9.0, 16.0, 3.2
holes = []
windows(SE, [(3.0, 8.0)], holes, FL + 0.8, FL + 2.6)
holes_dt = [(11.6, 13.2, FL + 0.9, FL + 2.1)]
glass_wall(SE, 11.6, 13.2, FL + 0.9, FL + 2.1, step=1.6)
clad(SE, holes + holes_dt, skip=((D0, D1),))
for s0, s1 in ((D0, 11.6), (13.2, D1)):
    a, b = SE.at(s0, 0.025), SE.at(s1, 0.025)
    M.quad((*a, WS), (*b, WS), (*b, WT), (*a, WT), 'grey')
for z0, z1 in ((WS, FL + 0.9), (FL + 2.1, WT)):
    a, b = SE.at(11.6, 0.025), SE.at(13.2, 0.025)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'grey')
cu0, cu1 = U0 + D0, U0 + D1
M.box(cu0, cu1, V0 - DD, V0, FL + 3.0, FL + 3.4, 'white', skip=('N',))
a, b = SE.at(D0 - 0.01, 0.0), SE.at(D1 + 0.01, 0.0)
M.quad((*a, FL + 3.32), (*b, FL + 3.32), (*b, FL + 3.4), (*a, FL + 3.4), 'orange')
for u in (cu0 + 2.0, cu1 - 2.0):
    M.poly([(u - 0.3, V0 - 1.3, FL + 2.99), (u - 0.3, V0 - 1.9, FL + 2.99), (u + 0.3, V0 - 1.9, FL + 2.99), (u + 0.3, V0 - 1.3, FL + 2.99)], 'lamp')
for u in (cu0 + 0.3, cu1 - 0.3):
    post(u, V0 - DD + 0.3, ZB, FL + 3.0, 0.14, 'post', n=8)
post(U0 + 11.0, V0 - 0.45, ZB, FL + 1.0, 0.11, 'bollard')
# the back end: a plain door
holes = [(2.0, 3.0, FL, FL + 2.25)]
door(SW, 2.0, 3.0, 'door')
clad(SW, holes)

# ---- 3. the pole sign by East Main Street: a red box with the badge, over a full-colour screen ----
PU, PV = U1 + 7.3, V1 + 2.0
gz = ground_l(PU, PV)
M.box(PU - 0.12, PU + 0.12, PV - 0.12, PV + 0.12, gz - 0.5, gz + 4.3, 'pole', skip=('B', 'T'))
M.box(PU - 1.1, PU + 1.1, PV - 0.15, PV + 0.15, gz + 3.0, gz + 4.2, 'black')
for v, sg in ((PV + 0.16, 1), (PV - 0.16, -1)):
    for z0, z1, mat in ((gz + 3.62, gz + 4.1, 'screen'), (gz + 3.1, gz + 3.58, 'screen2')):
        if sg > 0:
            M.quad((PU + 1.0, v, z0), (PU - 1.0, v, z0), (PU - 1.0, v, z1), (PU + 1.0, v, z1), mat)
        else:
            M.quad((PU - 1.0, v, z0), (PU + 1.0, v, z0), (PU + 1.0, v, z1), (PU - 1.0, v, z1), mat)
M.box(PU - 1.2, PU + 1.2, PV - 0.22, PV + 0.22, gz + 4.3, gz + 6.2, 'signred')
badge(Side((PU + 1.2, PV + 0.22), (PU - 1.2, PV + 0.22)), 1.2, gz + 5.25, 0.78, out=0.06)
badge(Side((PU - 1.2, PV - 0.22), (PU + 1.2, PV - 0.22)), 1.2, gz + 5.25, 0.78, out=0.06)

# ---- 4. the front patio along the north-west side: planters and red-and-white umbrellas ----------
P0, P1, PV2 = U0 + 12.6, U1 + 1.2, V1 + 4.0
pz = max(ground_l(u, v) for u in (P0, P1) for v in (V1, PV2)) + 0.05
M.box(P0, P1, V1, PV2, ZB, pz, 'patio', skip=('B', 'S'))
for u in (P0 + 0.6, P0 + 5.9, P1 - 0.6):
    M.box(u - 0.4, u + 0.4, PV2 - 0.85, PV2 - 0.05, pz, pz + 0.55, 'planter', skip=('B',))
    M.box(u - 0.32, u + 0.32, PV2 - 0.77, PV2 - 0.13, pz + 0.55, pz + 0.95, 'shrub', skip=('B',))
for k, (u, v) in enumerate(((P0 + 2.0, V1 + 1.5), (P0 + 4.4, V1 + 2.7), (P0 + 7.6, V1 + 1.5), (P0 + 10.2, V1 + 2.6))):
    M.box(u - 0.45, u + 0.45, v - 0.45, v + 0.45, pz + 0.7, pz + 0.76, 'table', skip=())
    M.box(u - 0.06, u + 0.06, v - 0.06, v + 0.06, pz, pz + 2.3, 'pole', skip=('B', 'T'))
    r, top, rim = 1.3, pz + 2.6, pz + 2.1
    ring = [(u + r * math.cos(a * math.pi / 4), v + r * math.sin(a * math.pi / 4)) for a in range(8)]
    for i in range(8):
        a, b = ring[i], ring[(i + 1) % 8]
        mat = 'umbrella' if i % 2 == 0 else 'umbrella_w'
        M.poly([(*a, rim), (*b, rim), (u, v, top)], mat)
        M.poly([(u, v, rim + 0.2), (*b, rim), (*a, rim)], mat)

# ---- 5. the flat roof inside its parapet ----------------------------------------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'orange')
for u, v, w, d, h in ((-1.5, -1.0, 1.8, 1.4, 0.9), (2.5, 2.0, 1.2, 1.2, 0.6), (-5.0, 2.0, 1.4, 1.2, 0.7)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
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
HI = 8.0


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
