# Builds Tokyo Seoul, the restaurant at 905 East Main Street in the Pullman Garden Inn building, for
# Pullman Live (decision 0160): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: about 35 m by 14 m, turned about 13 degrees to the map, its north
# end towards East Main Street. The ground falls about 3 m from the small lot on its east side to the
# big lot on its west. Its look follows written notes taken by hand from Street View pictures of
# May 2026 (decision 0160 says what is still a guess):
#   - two storeys of white horizontal lap siding, with dark brown posts and trim on the right-hand
#     part of the front, under a low-pitched gable roof of dark brown shingles with round vents;
#   - a small gabled porch with white trim over a single glass door, 905 beside it, and handrails
#     up two short sets of steps;
#   - left of the entry, TOKYO on five orange tiles in a black frame with SEOUL underneath, and
#     further left another tenant's pale panel with a top hat and MR. K;
#   - a wide ground-floor window at the right with a blue and red OPEN sign;
#   - the pole sign by the road, shared with the hotel: pullman GARDEN INN over a navy panel with
#     the TOKYO tiles, SUSHI & KOREAN BBQ and two red squares (their gold characters are plain
#     gold squares here);
#   - the lower kitchen at the south end under a white flat roof, from the aerial view.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along it
# towards the north, v across it towards the west) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I tokyo_seoul.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Tokyo Seoul" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/tokyo_seoul.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'tokyo_seoul'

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
    'wall': ('siding', (0.86, 0.86, 0.84)),           # the white horizontal lap siding
    'wainscot': ('stone', (0.36, 0.32, 0.28)),        # the stone foot, tall on the low west side
    'trim': ('wood', (0.16, 0.08, 0.04)),             # the dark brown posts and trim
    'coping': ('trim', (0.8, 0.78, 0.74)),            # the sills and the kitchen's coping
    'parapet': ('stone', (0.66, 0.6, 0.52)),
    'flat': ('flat_roof', (0.8, 0.79, 0.76)),         # the kitchen's white flat roof
    'roof': ('shingle', (0.15, 0.085, 0.05)),         # the dark brown shingles
    'soffit': ('trim', (0.78, 0.78, 0.76)),
    'fascia': ('wood', (0.16, 0.08, 0.04)),
    'white': ('trim', (0.88, 0.88, 0.86)),            # the porch's white trim and posts
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'vent': ('iron', (0.6, 0.6, 0.62)),               # the round metal roof vents
    'frame': ('wood', (0.16, 0.08, 0.04)),
    'door': ('wood', (0.2, 0.1, 0.05)),
    'black': ('iron', (0.03, 0.03, 0.035)),           # the TOKYO sign's frame and the handrails
    'orange': ('trim', (0.9, 0.42, 0.06)),
    'orange_lit': ('lamp', (0.95, 0.45, 0.08)),       # the orange tiles, lit after dark
    'ink': ('trim', (0.02, 0.02, 0.02)),              # the black letters on the tiles
    'pale': ('trim', (0.8, 0.78, 0.7)),               # the other tenant's panel
    'dark': ('trim', (0.07, 0.07, 0.08)),
    'neon': ('lamp', (0.95, 0.06, 0.04)),             # the OPEN sign: red letters, a blue frame
    'neon_blue': ('lamp', (0.1, 0.25, 0.95)),
    'greyblue': ('trim', (0.12, 0.16, 0.22)),         # the pole sign's top panel
    'navy': ('trim', (0.025, 0.04, 0.13)),            # and its lower panel
    'red': ('trim', (0.5, 0.03, 0.02)),
    'gold': ('trim', (0.85, 0.6, 0.15)),
    'pole': ('iron', (0.2, 0.2, 0.2)),
    'step': ('stone', (0.55, 0.54, 0.5)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'letters_lit': ('lamp', (1.0, 0.96, 0.86)),       # white letters, lit after dark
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


def pier(side, s, w, out, z0, z1, mat):
    """An upright pier standing `out` metres proud of the wall at s: its front, ends and top."""
    a, b = side.at(s - w / 2), side.at(s + w / 2)
    A, B = side.at(s - w / 2, out), side.at(s + w / 2, out)
    wall(A, B, z0, z1, mat)
    wall(a, A, z0, z1, mat)
    wall(B, b, z0, z1, mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)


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
    '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '...X.', '.XX..'],
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.XX..', '.XX..'],
    'p': ['.....', '.....', 'XXXX.', 'X...X', 'XXXX.', 'X....', 'X....'],
    'u': ['.....', '.....', 'X...X', 'X...X', 'X...X', 'X..XX', '.XX.X'],
    'l': ['.XX..', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'm': ['.....', '.....', 'XX.X.', 'X.X.X', 'X.X.X', 'X.X.X', 'X.X.X'],
    'a': ['.....', '.....', '.XXX.', '....X', '.XXXX', 'X...X', '.XXXX'],
    'n': ['.....', '.....', 'XXXX.', 'X...X', 'X...X', 'X...X', 'X...X'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'K': ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
    "'": ['..X..', '..X..', '.X...', '.....', '.....', '.....', '.....'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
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
CU, SU = -0.2303, 0.9732   # u runs along the building towards East Main Street, v across it to the west


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -17.36, 17.36    # the south end and the north end, towards East Main Street
V0, V1 = -7.0, 7.0        # the east side, on the small lot by the street, and the west side
UA = -10.8                # where the brown-roofed hall meets the white-roofed kitchen at the south end
FL = ground_l(0, V0) + 0.45   # the floor, at the middle of the east side, up two short flights
WS = FL + 0.4             # the foot's top on the east side
EZ = FL + 6.3             # the eaves, over two storeys
OV = 0.5                  # how far they stand out
RZ = EZ + 1.7             # the low-pitched gable's ridge
KZ = FL + 3.0             # the kitchen's flat roof
KP = FL + 3.3             # its parapet's top
BZ = FL - 0.5             # the top of the tall stone foot on the low west side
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


def clad(side, top, holes, mat='wall'):
    """The concrete foot and the board wall above it, round the openings, with a trim line between."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, top, holes, mat)
    cuts = sorted((h[0], h[1]) for h in holes if h[2] < WS)    # the trim stops at the doors
    s0 = 0.0
    for c0, c1 in cuts + [(side.L, side.L)]:
        if c0 > s0:
            a, b = side.at(s0, 0.04), side.at(c0, 0.04)
            M.quad((*a, WS - 0.04), (*b, WS - 0.04), (*b, WS + 0.06), (*a, WS + 0.06), 'trim')
        s0 = max(s0, c1)


def windows(side, spans, holes, z0=FL + 1.0, z1=FL + 2.6):
    for s0, s1 in spans:
        glass_wall(side, s0, s1, z0, z1, step=1.3)
        holes.append((s0, s1, z0, z1))


# ---- 2. the walls: white lap siding over two storeys ------------------------------------------
EAST_K = Side((U0, V0), (UA, V0))    # the kitchen's east side
EAST = Side((UA, V0), (U1, V0))      # the front, on the small lot: the entry porch
NORTH = Side((U1, V0), (U1, V1))     # the north end, facing East Main Street
WEST = Side((U1, V1), (UA, V1))      # the west side, above the big lower lot
WEST_K = Side((UA, V1), (U0, V1))
SOUTH = Side((U0, V1), (U0, V0))     # the kitchen's south end
UPPER = Side((UA, V1), (UA, V0))     # the hall's south wall, above the kitchen's roof


def board(side, s0, s1, z0, z1, out, mat):
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)


def upper_windows(side, ss, holes, w=1.2):
    windows(side, [(s - w / 2, s + w / 2) for s in ss], holes, FL + 4.1, FL + 5.4)


def post(u, v, z0, z1, r, mat, n=8):
    """A round post or roof vent."""
    ring = [(u + r * math.cos(2 * math.pi * k / n), v + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for k in range(n):
        a, b = ring[k], ring[(k + 1) % n]
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    M.poly([(*p, z1) for p in ring], mat)


def tiles(side, s0, z0, size, gap, out, text, lit=True):
    """The orange square tiles, one black letter on each."""
    for k, ch in enumerate(text):
        a = s0 + k * (size + gap)
        p, q = side.at(a, out), side.at(a + size, out)
        M.quad((*p, z0), (*q, z0), (*q, z0 + size), (*p, z0 + size), 'orange_lit' if lit else 'orange')
        letters(side, a + size / 2, out + 0.01, z0 + size / 2, ch, size * 0.11, 'ink')


# the front: the neighbour's panel, the TOKYO sign left of the entry, the porch, and the
# right-hand part with its dark brown posts and the wide window
holes = []
windows(EAST, [(1.0, 3.4), (4.5, 7.5), (9.0, 11.8)], holes, FL + 0.9, FL + 2.1)
windows(EAST, [(18.0, 25.0)], holes, FL + 0.8, FL + 2.5)
door(EAST, 13.5, 14.5, 'glass', glazed=True)
holes.append((13.5, 14.5, FL, FL + 2.25))
upper_windows(EAST, (2.2, 6.0, 10.4, 14.0, 17.8, 21.5, 25.2), holes)
clad(EAST, EZ, holes)
board(EAST, 4.2, 7.8, FL + 2.3, FL + 3.15, 0.08, 'pale')               # MR. K..., another tenant
letters(EAST, 6.6, 0.09, FL + 2.72, 'MR. K', 0.05, 'dark')
hat = EAST.at(4.9, 0.09), EAST.at(5.5, 0.09), EAST.at(4.75, 0.09), EAST.at(5.65, 0.09)
M.quad((*hat[0], FL + 2.62), (*hat[1], FL + 2.62), (*hat[1], FL + 2.98), (*hat[0], FL + 2.98), 'dark')   # the top hat
M.quad((*hat[2], FL + 2.55), (*hat[3], FL + 2.55), (*hat[3], FL + 2.63), (*hat[2], FL + 2.63), 'dark')
board(EAST, 8.7, 12.1, FL + 2.25, FL + 3.3, 0.1, 'black')              # TOKYO on orange tiles, SEOUL under
tiles(EAST, 8.85, FL + 2.68, 0.54, 0.08, 0.11, 'TOKYO')
a, b = EAST.at(8.85, 0.11), EAST.at(11.95, 0.11)
M.quad((*a, FL + 2.33), (*b, FL + 2.33), (*b, FL + 2.6), (*a, FL + 2.6), 'orange_lit')
letters(EAST, 10.4, 0.12, FL + 2.465, 'S E O U L', 0.022, 'letters_lit')
letters(EAST, 15.1, 0.02, FL + 2.0, '905', 0.035, 'dark')
letters(EAST, 23.6, -0.03, FL + 1.9, 'OPEN', 0.04, 'neon')               # the OPEN sign, blue round red
for z0, z1, s0, s1 in ((FL + 1.68, FL + 1.72, 22.7, 24.5), (FL + 2.08, FL + 2.12, 22.7, 24.5)):
    a, b = EAST.at(s0, -0.03), EAST.at(s1, -0.03)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'neon_blue')
for s in (16.0, 26.4, EAST.L - 0.12):
    pier(EAST, s, 0.24, 0.1, ZB, EZ, 'trim')
a, b = EAST.at(15.9, 0.08), EAST.at(EAST.L, 0.08)
M.quad((*a, FL + 3.05), (*b, FL + 3.05), (*b, FL + 3.35), (*a, FL + 3.35), 'trim')
# the kitchen's east side: a plain door
door(EAST_K, 2.0, 3.0, 'door')
holes = [(2.0, 3.0, FL, FL + 2.2)]
windows(EAST_K, [(4.2, 5.4)], holes, FL + 1.5, FL + 2.3)
clad(EAST_K, KP, holes)
# the north end, facing East Main Street: windows on both floors, a gable over them
holes = []
windows(NORTH, [(1.2, 5.2), (8.8, 12.8)], holes, FL + 0.9, FL + 2.3)
upper_windows(NORTH, (2.6, 5.6, 8.4, 11.4), holes)
clad(NORTH, EZ, holes)
for s in (0.12, NORTH.L - 0.12):
    pier(NORTH, s, 0.24, 0.1, ZB, EZ, 'trim')
vm = (V0 + V1) / 2
M.poly([(U1, V0, EZ), (U1, V1, EZ), (U1, vm, RZ)], 'wall')
M.poly([(UA, V1, EZ), (UA, V0, EZ), (UA, vm, RZ)], 'wall')


def tall_foot(side, top, holes, mat='wall'):
    """The low west side: a tall stone foot up to the floor, a trim line, and the wall above."""
    holed(side, ZB, BZ, [h for h in holes if h[2] < BZ], 'wainscot')
    holed(side, BZ, top, [h for h in holes if h[3] > BZ], mat)
    a, b = side.at(0, 0.04), side.at(side.L, 0.04)
    M.quad((*a, BZ - 0.04), (*b, BZ - 0.04), (*b, BZ + 0.06), (*a, BZ + 0.06), 'trim')


# the west side: windows on both floors, over the tall foot
holes = []
windows(WEST, [(2.0, 5.0), (7.0, 10.0), (12.0, 15.0), (17.0, 20.0), (22.0, 25.0)], holes, FL + 1.0, FL + 2.4)
upper_windows(WEST, (3.5, 8.5, 13.5, 18.5, 23.5), holes)
tall_foot(WEST, EZ, holes)
# the kitchen's west side and the south end: plain, with a back door at the low ground
g = ground_l(U0 + 2.0, V1)
holes = [(4.2, 5.2, g, g + 2.2)]
door(WEST_K, 4.2, 5.2, 'door')
tall_foot(WEST_K, KP, holes)
holes = []
windows(SOUTH, [(9.0, 10.6)], holes, FL + 1.4, FL + 2.3)
tall_foot(SOUTH, KP, holes)
# the hall's south wall above the kitchen's roof: two upper windows
holes = []
upper_windows(UPPER, (4.0, 10.0), holes)
holed(UPPER, KP - 0.05, EZ, holes, 'wall')

# ---- 3. the small gabled porch over the entry, with its steps and handrails ---------------------
a0, a1, PD = 12.5, 15.5, 2.0
PE, PR = FL + 2.75, FL + 3.55
sm = (a0 + a1) / 2
L0, L1, D2 = a0 - 0.15, a1 + 0.15, PD + 0.2
P = lambda s, o, z: (*EAST.at(s, o), z)
left = [P(L0, D2, PE), P(sm, D2, PR), P(sm, 0, PR), P(L0, 0, PE)]
right = [P(L1, 0, PE), P(sm, 0, PR), P(sm, D2, PR), P(L1, D2, PE)]
for slope in (left, right):
    M.poly(slope, 'roof')
    M.poly([(x, y, z - 0.04) for x, y, z in reversed(slope)], 'soffit')
M.poly([P(a0, PD, PE), P(a1, PD, PE), P(sm, PD, PR - 0.06)], 'white')    # the white gable
for s0, s1, z0, z1 in ((L0, sm, PE, PR), (sm, L1, PR, PE)):              # its white trim along the eaves
    M.quad(P(s0, D2, z0 - 0.14), P(s1, D2, z1 - 0.14), P(s1, D2, z1), P(s0, D2, z0), 'white')
for s in (a0 + 0.12, a1 - 0.12):
    p = EAST.at(s, PD - 0.12)
    post(p.x, p.y, FL - 0.02, PE, 0.08, 'white', n=6)
M.box(UA + a0, UA + a1, V0 - PD, V0, ZB, FL - 0.02, 'step', skip=('B', 'N'))
for k, top in enumerate((FL - 0.19, FL - 0.36)):                          # two short flights
    o0, o1 = PD + 0.36 * k, PD + 0.36 * (k + 1)
    M.box(UA + a0 + 0.4, UA + a1 - 0.4, V0 - o1, V0 - o0, ZB, top, 'step', skip=('B', 'N'))
for s in (a0 + 0.45, a1 - 0.45):                                          # the handrails
    for o, z in ((PD - 0.1, FL), (PD + 0.7, FL - 0.36)):
        p = EAST.at(s, o)
        M.box(p.x - 0.03, p.x + 0.03, p.y - 0.03, p.y + 0.03, z, z + 0.9, 'black', skip=('B',))
    p, q = EAST.at(s, PD - 0.1), EAST.at(s, PD + 0.7)
    for d in (-0.03, 0.03):
        A, B = Vector((p.x + d, p.y)), Vector((q.x + d, q.y))
        if d < 0:
            M.quad((*A, FL + 0.84), (*B, FL + 0.48), (*B, FL + 0.54), (*A, FL + 0.9), 'black')
        else:
            M.quad((*B, FL + 0.48), (*A, FL + 0.84), (*A, FL + 0.9), (*B, FL + 0.54), 'black')
for s in (a0 + 0.35, a1 - 0.35):
    p = EAST.at(s, 0.12)
    M.box(p.x - 0.1, p.x + 0.1, p.y - 0.1, p.y + 0.1, FL + 2.2, FL + 2.45, 'lamp', skip=())

# ---- 4. the low-pitched gable roof: dark brown shingles, round metal vents ----------------------
RO = 0.4
e0, e1 = UA - RO, U1 + RO
east = [(e0, V0 - OV, EZ), (e1, V0 - OV, EZ), (e1, vm, RZ), (e0, vm, RZ)]
west = [(e1, V1 + OV, EZ), (e0, V1 + OV, EZ), (e0, vm, RZ), (e1, vm, RZ)]
for slope in (east, west):
    M.poly(slope, 'roof')
    M.poly([(x, y, z - 0.05) for x, y, z in reversed(slope)], 'soffit')
for v in (V0 - OV, V1 + OV):                                             # the fascia along the eaves
    if v < vm:
        M.quad((e0, v, EZ - 0.22), (e1, v, EZ - 0.22), (e1, v, EZ), (e0, v, EZ), 'fascia')
    else:
        M.quad((e1, v, EZ - 0.22), (e0, v, EZ - 0.22), (e0, v, EZ), (e1, v, EZ), 'fascia')
for u, sg in ((e1, 1), (e0, -1)):                                        # the rake boards on the gables
    for (va, za), (vb, zb) in (((V0 - OV, EZ), (vm, RZ)), ((vm, RZ), (V1 + OV, EZ))):
        if sg > 0:
            M.quad((u, va, za - 0.22), (u, vb, zb - 0.22), (u, vb, zb), (u, va, za), 'fascia')
        else:
            M.quad((u, vb, zb - 0.22), (u, va, za - 0.22), (u, va, za), (u, vb, zb), 'fascia')
run = vm - (V0 - OV)
for u, v in ((-6.0, vm - 1.4), (0.5, vm + 1.4), (6.5, vm - 1.4), (12.0, vm + 1.4)):
    z = EZ + (RZ - EZ) * (1 - abs(v - vm) / run)
    post(u, v, z - 0.2, z + 0.4, 0.2, 'vent', n=8)

# ---- 5. the kitchen's white flat roof inside its parapet, with units ---------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (UA, V0 + IN), (UA, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (UA, V0), (UA, V1), (U0, V1)]
M.poly([(*p, KZ) for p in inner], 'flat')
for k in (0, 2, 3):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, KZ), (*a, KZ), (*a, KP), (*b, KP), 'parapet')
for k in (0, 2, 3):
    A, B = outer[k], outer[(k + 1) % 4]
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*A, KP), (*B, KP), (*b, KP), (*a, KP), 'coping')
for u, v, w, d, h in ((-15.0, -2.0, 1.8, 1.4, 0.9), (-13.6, 2.6, 1.4, 1.2, 0.7), (-15.6, 3.8, 1.0, 1.0, 1.2)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, KZ, KZ + h, 'unit', skip=('B',))

# ---- 6. the pole sign by East Main Street, shared with the hotel -----------------------------------
PU, PV = U1 + 6.0, V0 - 4.0
gz = ground_l(PU, PV)
for u in (PU - 1.2, PU + 1.2):
    M.box(u - 0.1, u + 0.1, PV - 0.1, PV + 0.1, gz - 0.5, gz + 3.0, 'pole', skip=('B', 'T'))
M.box(PU - 1.5, PU + 1.5, PV - 0.15, PV + 0.15, gz + 4.5, gz + 5.8, 'greyblue')
M.box(PU - 1.5, PU + 1.5, PV - 0.15, PV + 0.15, gz + 3.0, gz + 4.4, 'navy')
for side in (Side((PU + 1.5, PV + 0.15), (PU - 1.5, PV + 0.15)), Side((PU - 1.5, PV - 0.15), (PU + 1.5, PV - 0.15))):
    letters(side, 1.5, 0.01, gz + 5.38, 'pullman', 0.055, 'letters_lit')
    letters(side, 1.5, 0.01, gz + 4.85, 'GARDEN INN', 0.035, 'letters_lit')
    tiles(side, 0.15, gz + 3.85, 0.3, 0.04, 0.01, 'TOKYO')
    for s in (2.05, 2.5):                                                 # two red squares, a gold mark in each
        p, q = side.at(s, 0.01), side.at(s + 0.38, 0.01)
        M.quad((*p, gz + 3.82), (*q, gz + 3.82), (*q, gz + 4.2), (*p, gz + 4.2), 'red')
        p, q = side.at(s + 0.11, 0.02), side.at(s + 0.27, 0.02)
        M.quad((*p, gz + 3.93), (*q, gz + 3.93), (*q, gz + 4.09), (*p, gz + 4.09), 'gold')
    letters(side, 1.5, 0.01, gz + 3.4, 'SUSHI & KOREAN BBQ', 0.024, 'letters_lit')
# ---- 7. into a Blender mesh, turned to the map: texture positions and painted light --------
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
TILE = {'shingle': (2.4, 2.4), 'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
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
