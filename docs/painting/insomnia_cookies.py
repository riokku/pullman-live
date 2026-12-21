# Builds Insomnia Cookies' shop on NE Colorado Street, next door to The Coug, for Pullman Live
# (decision 0149): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 8 m along Colorado Street by 10 m deep, on ground that rises
# 2.3 m from the street to the back. Its look follows written notes taken from street-level photos
# (July 2025):
#   - two storeys of red-brown brick, the ground floor's base in a stone veneer of many-coloured
#     slate tiles, under a grey shingle gable roof with a white soffit and trim at the eaves;
#   - INSOMNIA COOKIES in purple-violet letters fixed straight to the brick over the shop front;
#   - a glass shop front with a glass door in the middle, a black-and-white wavy-stripe graphic
#     along the foot of its windows, WARM COOKIES in white on the right-hand window, a small teal
#     U UP? sign in the left-hand one, and 902 on the frame at the left; no awning;
#   - flats upstairs, with large white-framed windows.
# The letters are plain block capitals; the shop's round logo is not copied.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The shop is built in its own frame (u along
# Colorado Street towards the east, v back from it) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I insomnia_cookies.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Insomnia Cookies" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/insomnia_cookies.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'insomnia_cookies'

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
BLUE = (0.02, 0.05, 0.2)
MATS = {  # key: (tile, colour)
    'wall': ('brick', (0.42, 0.15, 0.08)),            # the red-brown brick
    'wainscot': ('stone', (0.34, 0.33, 0.33)),        # the slate-tile stone veneer at the foot
    'slate_a': ('stone', (0.42, 0.32, 0.24)),         # its many-coloured tiles
    'slate_b': ('stone', (0.26, 0.3, 0.34)),
    'trim': ('trim', (0.86, 0.86, 0.84)),             # the white soffit, fascias and window frames
    'coping': ('trim', (0.75, 0.74, 0.7)),            # the sills
    'roof': ('slate', (0.3, 0.3, 0.32)),              # the grey shingle roof
    'soffit': ('trim', (0.86, 0.86, 0.84)),
    'frame': ('iron', (0.1, 0.1, 0.1)),
    'door': ('siding', (0.08, 0.08, 0.09)),
    'stripe_black': ('trim', (0.03, 0.03, 0.03)),     # the wavy-stripe graphic on the windows
    'stripe_white': ('trim', (0.92, 0.92, 0.9)),
    'step': ('stone', (0.55, 0.54, 0.5)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'purple_lit': ('lamp', (0.42, 0.12, 0.7)),        # INSOMNIA COOKIES, lit after dark
    'teal_lit': ('lamp', (0.1, 0.8, 0.75)),           # the little U UP? neon
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # WARM COOKIES in white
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
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'wall')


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
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.25), (*q, g + 2.25), 'wall')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.25), (*p, g + 2.25), 'wall')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.05), g + 2.25), (*side.at(s0, -0.05), g + 2.25), (*p, g + 2.25), (*q, g + 2.25), 'wall')


# ---- the lettering: square block capitals ---------------------------------------------------
FONT = {
    '?': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.....', '..X..'],
    '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '...X.', '.XX..'],
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    '2': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'],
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
CU, SU = 0.99805, -0.0624   # u runs along Colorado Street towards the east, v back from it towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -4.0, 4.0        # the west end, against The Coug, and the east end
V0, V1 = -4.96, 4.96      # the shop front on Colorado Street and the back
FL = ground_l(0, V0 + 1.0) + 0.15   # the floor, at the street: the ground rises 2.3 m to the back
WS = FL + 0.6             # the stone veneer's top
EZ = FL + 6.4             # the eaves, over two storeys
RZ = EZ + 2.6             # the ridge, running back from the street
O = 0.4                   # the roof's overhang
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


def board(side, s0, s1, z0, z1, out=0.12):
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), 'board')
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), 'board')
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), 'board')
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), 'board')
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), 'board')


def barge(u, pts, face):
    """The green barge boards along a gable's sloping edges, facing +u (face 1) or -u (face -1)."""
    seq = pts if face < 0 else list(reversed(pts))
    for (va, za), (vb, zb) in zip(seq, seq[1:]):
        M.quad((u, va, za - 0.24), (u, vb, zb - 0.24), (u, vb, zb), (u, va, za), 'trim')


# ---- 2. the walls -----------------------------------------------------------------------------
FRONT = Side((U0, V0), (U1, V0))
EAST = Side((U1, V0), (U1, V1))
BACK = Side((U1, V1), (U0, V1))
WEST = Side((U0, V1), (U0, V0))
# the shop front: glass either side of a glass door, the wavy stripes along the windows' foot,
# the window lettering, and INSOMNIA COOKIES in purple on the brick above; no awning
holes = []
windows(FRONT, [(0.6, 3.5), (4.6, 7.4)], holes, FL + 0.5, FL + 2.9)
door(FRONT, 3.55, 4.55, 'glass', glazed=True)
M.quad((*FRONT.at(3.55, -0.05), FL + 2.25), (*FRONT.at(4.55, -0.05), FL + 2.25), (*FRONT.at(4.55, -0.05), FL + 2.9), (*FRONT.at(3.55, -0.05), FL + 2.9), 'glass')
holes.append((3.55, 4.55, FL, FL + 2.9))
upper = [(1.0, 3.2, FL + 4.0, FL + 5.7), (4.8, 7.0, FL + 4.0, FL + 5.7)]
holes += upper
clad(FRONT, EZ, holes)
for s0_, s1_ in ((0.6, 3.5), (4.6, 7.4)):              # the black band with its white waves
    a, b = FRONT.at(s0_ + 0.05, -0.03), FRONT.at(s1_ - 0.05, -0.03)
    M.quad((*a, FL + 0.55), (*b, FL + 0.55), (*b, FL + 0.95), (*a, FL + 0.95), 'stripe_black')
    n = int((s1_ - s0_) / 0.3)
    for row in (0.67, 0.83):
        pts = [(s0_ + 0.05 + (s1_ - s0_ - 0.1) * k / (2 * n), FL + row + (0.05 if k % 2 else -0.05)) for k in range(2 * n + 1)]
        for (sa, za), (sb, zb) in zip(pts, pts[1:]):
            q = [(*FRONT.at(sa, -0.02), za - 0.025), (*FRONT.at(sb, -0.02), zb - 0.025), (*FRONT.at(sb, -0.02), zb + 0.025), (*FRONT.at(sa, -0.02), za + 0.025)]
            M.poly(q, 'stripe_white')
letters(FRONT, 6.0, -0.02, FL + 2.2, 'WARM', 0.05, 'letters_lit')
letters(FRONT, 6.0, -0.02, FL + 1.7, 'COOKIES', 0.05, 'letters_lit')
letters(FRONT, 2.0, -0.02, FL + 1.9, 'U UP?', 0.03, 'teal_lit')
letters(FRONT, 0.35, 0.03, FL + 2.6, '902', 0.016, 'letters_lit')
letters(FRONT, 4.0, 0.04, FL + 3.4, 'INSOMNIA COOKIES', 0.055, 'purple_lit')
# the slate-tile veneer's coloured tiles, scattered over the foot
rr = random.Random(902)
for k in range(26):
    s_ = rr.uniform(0.1, FRONT.L - 0.5)
    if any(h[0] - 0.4 < s_ < h[1] and h[2] < WS for h in holes):
        continue
    z = FL + rr.uniform(-0.3, 0.35)
    a, b = FRONT.at(s_, 0.015), FRONT.at(s_ + rr.uniform(0.25, 0.45), 0.015)
    M.quad((*a, z), (*b, z), (*b, z + 0.16), (*a, z + 0.16), rr.choice(('slate_a', 'slate_b')))
for s0_, s1_, z0_, z1_ in upper:                       # the flats' big white-framed windows
    glass_wall(FRONT, s0_, s1_, z0_, z1_, step=1.1)
    for z in (z0_ - 0.06, z1_):
        a, b = FRONT.at(s0_ - 0.1, 0.03), FRONT.at(s1_ + 0.1, 0.03)
        M.quad((*a, z), (*b, z), (*b, z + 0.08), (*a, z + 0.08), 'trim')
    for sx in (s0_ - 0.1, s1_):
        a, b = FRONT.at(sx, 0.03), FRONT.at(sx + 0.1, 0.03)
        M.quad((*a, z0_ - 0.06), (*b, z0_ - 0.06), (*b, z1_ + 0.08), (*a, z1_ + 0.08), 'trim')
M.box(U0 + 0.3, U1 - 0.3, V0 - 1.4, V0, ZB, FL - 0.02, 'step', skip=('B', 'N'))   # the concrete step at the door
# the gable over the front, in brick, with a small attic window
M.poly([(*FRONT.at(0), EZ), (*FRONT.at(FRONT.L), EZ), (*FRONT.at(FRONT.L / 2), RZ)], 'wall')
a, b = FRONT.at(3.5, 0.02), FRONT.at(4.5, 0.02)
M.quad((*a, EZ + 0.5), (*b, EZ + 0.5), (*b, EZ + 1.3), (*a, EZ + 1.3), lit())
# the ends stand against the neighbours: plain brick, with upstairs windows on the east; the back
# has a door, set into the slope, and the gable
clad(EAST, EZ, [(3.0, 4.4, FL + 4.0, FL + 5.5), (6.5, 7.9, FL + 4.0, FL + 5.5)])
for s0_ in (3.0, 6.5):
    glass_wall(EAST, s0_, s0_ + 1.4, FL + 4.0, FL + 5.5, step=1.4)
clad(WEST, EZ, [])
door(BACK, 5.5, 6.5, 'door')
clad(BACK, EZ, [(5.5, 6.5, FL, FL + 2.25), (2.0, 3.4, FL + 4.0, FL + 5.5)])
glass_wall(BACK, 2.0, 3.4, FL + 4.0, FL + 5.5, step=1.4)
M.poly([(*BACK.at(0), EZ), (*BACK.at(BACK.L), EZ), (*BACK.at(BACK.L / 2), RZ)], 'wall')

# ---- 3. the grey shingle gable roof, its ridge running back from the street, white at the eaves --
KR = (RZ - EZ) / (U1 - U0) * 2
ZE = EZ - O * KR
for sg in (-1, 1):
    ue = sg * ((U1 - U0) / 2 + O)
    r = [(ue, V0 - O, ZE), (0, V0 - O, RZ), (0, V1 + O, RZ), (ue, V1 + O, ZE)]
    if sg > 0:
        r = [r[1], r[0], r[3], r[2]]
    M.poly(r, 'roof')
    M.poly([(x, y, z - 0.05) for x, y, z in reversed(r)], 'soffit')
    M.quad((ue, V1 + O, ZE - 0.2), (ue, V0 - O, ZE - 0.2), (ue, V0 - O, ZE), (ue, V1 + O, ZE), 'trim') if sg < 0 else \
        M.quad((ue, V0 - O, ZE - 0.2), (ue, V1 + O, ZE - 0.2), (ue, V1 + O, ZE), (ue, V0 - O, ZE), 'trim')
for v, face in ((V0 - O, -1), (V1 + O, 1)):             # the white barge boards on the gables
    pts = [(U0 - O, ZE), (0, RZ), (U1 + O, ZE)]
    seq = pts if face < 0 else pts[::-1]
    for (ua, za), (ub, zb) in zip(seq, seq[1:]):
        M.quad((ua, v, za - 0.22), (ub, v, zb - 0.22), (ub, v, zb), (ua, v, za), 'trim')
M.box(-0.1, 0.1, V0 - O, V1 + O, RZ - 0.04, RZ + 0.08, 'roof', skip=('B',))
M.box(-0.2, 0.2, V0 - 0.22, V0, FL + 3.0, FL + 3.15, 'lamp', skip=())
# ---- 4. into a Blender mesh, turned to the map: texture positions and painted light --------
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
