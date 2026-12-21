# Builds Sella's, the calzone and pizza restaurant at 1115 East Main Street, for Pullman Live
# (decision 0167): its true shape, matched to street-level notes and painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 21.8 m by 12.8 m, turned about 49 degrees to the map, its
# long north-east side on the parking lot. The lidar ground falls about 5 m across it, from the lot
# down to a grass bank, so it is one storey on the lot and two on the bank. Its look follows written
# notes taken by hand from Street View pictures of May 2026 (decision 0167 says what is still a
# guess):
#   - grey horizontal siding over a low stone-block base, under a flat roof;
#   - a deep maroon entry block rising above the roof in a tall pointed gable, with a glass
#     triangle holding Sella's in red neon inside an oval and CALZONE PIZZA under it;
#   - the entry recessed into the block: glass double doors with glass side panels, up a few wide
#     steps with handrails, and 1115 in white running down beside the door;
#   - a white reader board left of the entry, and a long band of windows at the left;
#   - no awnings; stone-block planters along the front, and a patio at the right with a black
#     railing, small tables and black-and-white striped umbrellas.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the building towards the south-east, v across it towards the lot) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I sellas.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Sella's" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sellas.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'sellas'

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
    'wall': ('siding', (0.46, 0.48, 0.49)),           # the grey horizontal siding
    'wainscot': ('stone', (0.44, 0.42, 0.39)),        # the low stone-block base, following the slope
    'trim': ('trim', (0.12, 0.12, 0.13)),             # the dark cap and trim lines
    'coping': ('trim', (0.82, 0.8, 0.75)),            # the sills and the parapet's coping
    'maroon': ('trim', (0.28, 0.025, 0.035)),         # the deep maroon entry block
    'roof_m': ('slate', (0.17, 0.02, 0.03)),          # its pointed gable roof
    'parapet': ('stone', (0.62, 0.62, 0.62)),
    'roof': ('flat_roof', (0.82, 0.82, 0.8)),         # the white flat roof
    'unit': ('iron', (0.6, 0.6, 0.6)),
    'frame': ('iron', (0.1, 0.1, 0.11)),
    'door': ('wood', (0.25, 0.13, 0.06)),
    'numbers': ('trim', (0.9, 0.9, 0.88)),            # 1115 in white beside the door
    'reader': ('trim', (0.9, 0.9, 0.88)),             # the white reader board
    'readerframe': ('iron', (0.15, 0.15, 0.16)),
    'ink': ('trim', (0.02, 0.02, 0.02)),
    'neon': ('lamp', (0.95, 0.08, 0.06)),             # the red neon in the gable window
    'planter': ('stone', (0.52, 0.5, 0.46)),          # the stone-block planters
    'shrub': ('trim', (0.12, 0.3, 0.08)),
    'table': ('iron', (0.06, 0.06, 0.06)),
    'umb_b': ('trim', (0.04, 0.04, 0.04)),            # the black-and-white striped umbrellas
    'umb_w': ('trim', (0.86, 0.86, 0.84)),
    'step': ('stone', (0.6, 0.59, 0.55)),
    'rail': ('iron', (0.06, 0.06, 0.06)),             # the black handrails and patio railing
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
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
    'Z': ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
    '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    '!': ['..X..', '..X..', '..X..', '..X..', '..X..', '.....', '..X..'],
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
CU, SU = 0.656, -0.757    # u runs along the building towards the south-east, v across it to the lot


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -10.9, 10.9      # the north-west end and the south-east end
V0, V1 = -6.4, 6.4        # the south-west side, on the bank, and the north-east side, on the lot
FL = max(ground_l(u, V1) for u in (U0, 0, U1)) + 0.5    # the main floor, up a few steps from the lot
LF = max(ground_l(u, V0) for u in (U0, 0, U1)) + 0.12   # the lower floor, level with the bank
WS = FL + 0.45            # the foot's top on the lot
RF = FL + 3.8             # the flat roof
PZ = FL + 4.3             # the parapet's top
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


# ---- 2. the walls -----------------------------------------------------------------------------
SW = Side((U0, V0), (U1, V0))        # on the bank: two storeys
SE = Side((U1, V0), (U1, V1))        # the south-east end, across the slope
NE = Side((U1, V1), (U0, V1))        # the front, on the lot
NW = Side((U0, V1), (U0, V0))        # the north-west end, across the slope


def slope_clad(side, top, holes, n=8):
    """An end wall across the slope: the stone foot follows the ground, then the stucco up to the
    main floor, then the wall round its openings above it."""
    for k in range(n):
        s0, s1 = side.L * k / n, side.L * (k + 1) / n
        a, b = side.at(s0), side.at(s1)
        za = min(max(ground_l(*a) + 0.45, LF + 0.45), WS)
        zb = min(max(ground_l(*b) + 0.45, LF + 0.45), WS)
        M.quad((*a, ZB), (*b, ZB), (*b, zb), (*a, za), 'wainscot')
        if za < WS - 1e-3 or zb < WS - 1e-3:
            M.quad((*a, za), (*b, zb), (*b, WS), (*a, WS), 'wall')
        A, B = side.at(s0, 0.04), side.at(s1, 0.04)
        M.quad((*A, za - 0.04), (*B, zb - 0.04), (*B, zb + 0.06), (*A, za + 0.06), 'trim')
    holed(side, WS, top, holes, 'wall')


# the front on the lot: a long band of windows at the left, the glass doors in the recess of the
# maroon entry block, and the patio at the right
holes = []
windows(NE, [(0.8, 9.6)], holes, FL + 0.8, FL + 2.5)
door(NE, 12.1, 13.5, 'glass', glazed=True)
holes.append((12.1, 13.5, FL, FL + 2.25))
for s0, s1 in ((11.5, 12.1), (13.5, 14.1)):                       # the glass side panels
    glass_wall(NE, s0, s1, FL + 0.05, FL + 2.25, step=0.6)
    holes.append((s0, s1, FL + 0.05, FL + 2.25))
clad(NE, PZ, holes)
# the side on the bank: the lower floor, a band at the main floor, and the upper windows
WS = LF + 0.45
holes = []
windows(SW, [(1.5, 4.5), (6.5, 9.5), (14.5, 17.5)], holes, LF + 0.9, LF + 2.4)
FL, _fl = LF, FL
door(SW, 11.2, 12.6, 'door')
FL = _fl
holes.append((11.2, 12.6, LF, LF + 2.25))
windows(SW, [(1.5, 4.5), (6.5, 9.5), (12.5, 15.5), (17.0, 20.0)], holes, FL + 0.9, FL + 2.4)
clad(SW, PZ, holes)
WS = FL + 0.45
a, b = SW.at(-0.05, 0.08), SW.at(SW.L + 0.05, 0.08)
M.quad((*a, FL - 0.1), (*b, FL - 0.1), (*b, FL + 0.15), (*a, FL + 0.15), 'trim')
# the ends
holes = []
windows(NW, [(1.5, 4.5), (7.5, 10.5)], holes, FL + 1.0, FL + 2.4)
slope_clad(NW, PZ, holes)
holes = []
windows(SE, [(2.0, 4.6)], holes, FL + 1.0, FL + 2.4)
door(SE, 8.0, 9.2, 'door')
holes.append((8.0, 9.2, FL, FL + 2.25))
slope_clad(SE, PZ, holes)
for side in (SW, SE, NE, NW):                                       # a thin dark cap round the top
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    M.quad((*a, PZ - 0.16), (*b, PZ - 0.16), (*b, PZ), (*a, PZ), 'trim')

# ---- 3. the maroon entry block: a tall pointed gable, the neon sign in its glass triangle --------
b0, b1, BO = 10.6, 15.0, 1.2          # its ends along the front and how far it stands out
E, AP = FL + 4.6, FL + 7.4            # where its gable starts and its peak
sm = (b0 + b1) / 2
r0, r1 = 11.3, 14.3                   # the recessed entry
P = lambda s, o, z: (*NE.at(s, o), z)
FB = Side(NE.at(b0, BO), NE.at(b1, BO))
holed(FB, ZB, E, [(r0 - b0, r1 - b0, FL - 0.02, FL + 2.8)], 'maroon')
M.poly([P(b0, BO, E), P(b1, BO, E), P(sm, BO, AP)], 'maroon')
wall(NE.at(b0, 0), NE.at(b0, BO), ZB, E, 'maroon')                 # its sides
wall(NE.at(b1, BO), NE.at(b1, 0), ZB, E, 'maroon')
wall(NE.at(b0, -2.0), NE.at(b0, 0), RF, E, 'maroon')               # and where it rises over the roof
wall(NE.at(b1, 0), NE.at(b1, -2.0), RF, E, 'maroon')
wall(NE.at(b1, -2.0), NE.at(b0, -2.0), RF, E, 'maroon')
M.poly([P(b1, -2.0, E), P(b0, -2.0, E), P(sm, -2.0, AP)], 'maroon')
k = (AP - E) / (sm - b0)
L0, L1, D0, D1 = b0 - 0.2, b1 + 0.2, -2.2, BO + 0.25
left = [P(L0, D1, E - 0.2 * k), P(sm, D1, AP), P(sm, D0, AP), P(L0, D0, E - 0.2 * k)]
right = [P(L1, D0, E - 0.2 * k), P(sm, D0, AP), P(sm, D1, AP), P(L1, D1, E - 0.2 * k)]
for slope in (left, right):
    M.poly(slope, 'roof_m')
    M.poly([(x, y, z - 0.05) for x, y, z in reversed(slope)], 'roof_m')
# the glass triangle in the gable, with Sella's in red neon inside an oval and CALZONE PIZZA under it
c = sm - b0
M.poly([(*FB.at(c - 1.6, 0.02), FL + 4.9), (*FB.at(c + 1.6, 0.02), FL + 4.9), (*FB.at(c, 0.02), FL + 7.0)], 'glass_dark')
for kk in range(20):
    a0, a1 = 2 * math.pi * kk / 20, 2 * math.pi * (kk + 1) / 20
    pts = [(0.92, 0.25, a0), (1.0, 0.31, a0), (1.0, 0.31, a1), (0.92, 0.25, a1)]
    M.poly([(*FB.at(c + rx * math.cos(aa), 0.03), FL + 5.55 + rz * math.sin(aa)) for rx, rz, aa in pts], 'neon')
letters(FB, c, 0.03, FL + 5.55, "SELLA'S", 0.04, 'neon')
letters(FB, c, 0.03, FL + 5.08, 'CALZONE PIZZA', 0.018, 'neon')
for kk, ch in enumerate('1115'):                                     # 1115 running down beside the door
    letters(FB, 0.35, 0.01, FL + 2.45 - kk * 0.32, ch, 0.035, 'numbers')
# the recess: its sides, its ceiling with two lights, its floor, and the steps with handrails
wall(NE.at(r0, BO), NE.at(r0, 0), FL - 0.02, FL + 2.8, 'maroon')
wall(NE.at(r1, 0), NE.at(r1, BO), FL - 0.02, FL + 2.8, 'maroon')
M.quad(P(r0, 0, FL + 2.8), P(r1, 0, FL + 2.8), P(r1, BO, FL + 2.8), P(r0, BO, FL + 2.8), 'maroon')
for s in (r0 + 0.8, r1 - 0.8):
    M.quad(P(s - 0.15, 0.45, FL + 2.78), P(s + 0.15, 0.45, FL + 2.78), P(s + 0.15, 0.75, FL + 2.78), P(s - 0.15, 0.75, FL + 2.78), 'lamp')
M.box(U1 - r1, U1 - r0, V1, V1 + BO, ZB, FL - 0.02, 'step', skip=('B', 'S'))
for kk, top in enumerate((FL - 0.17, FL - 0.32)):
    M.box(U1 - (r1 + 0.4), U1 - (r0 - 0.4), V1 + BO + 0.3 * kk, V1 + BO + 0.3 * (kk + 1), ZB, top, 'step', skip=('B',))
for s in (r0 - 0.25, r1 + 0.25):
    for o, z in ((BO - 0.1, FL), (BO + 0.6, FL - 0.47)):
        p = NE.at(s, o)
        M.box(p.x - 0.03, p.x + 0.03, p.y - 0.03, p.y + 0.03, z, z + 0.9, 'rail', skip=('B',))
    p, q = NE.at(s, BO - 0.1), NE.at(s, BO + 0.6)
    for d in (-0.03, 0.03):
        A, B = Vector((p.x + d, p.y)), Vector((q.x + d, q.y))
        if d < 0:
            M.quad((*A, FL + 0.84), (*B, FL + 0.37), (*B, FL + 0.43), (*A, FL + 0.9), 'rail')
        else:
            M.quad((*B, FL + 0.37), (*A, FL + 0.84), (*A, FL + 0.9), (*B, FL + 0.43), 'rail')

# ---- 4. the walk, the reader board, the planters and the patio --------------------------------------
WK = FL - 0.47
M.box(U0, U1, V1, V1 + 3.0, ZB, WK, 'step', skip=('B', 'S'))
a, b = NE.at(7.0, 0.1), NE.at(10.2, 0.1)                            # the white reader board, left of the entry
M.box(U1 - 10.2, U1 - 7.0, V1, V1 + 0.1, FL + 2.62, FL + 3.62, 'readerframe', skip=('S',))
M.quad((*NE.at(7.08, 0.11), FL + 2.7), (*NE.at(10.12, 0.11), FL + 2.7), (*NE.at(10.12, 0.11), FL + 3.54), (*NE.at(7.08, 0.11), FL + 3.54), 'reader')
letters(NE, 8.6, 0.12, FL + 3.3, 'THANK YOU!', 0.028, 'ink')
letters(NE, 8.6, 0.12, FL + 2.92, 'GO COUGS!', 0.028, 'ink')
for s in (1.6, 4.6, 7.6):                                           # stone-block planters along the front
    u = U1 - s
    M.box(u - 0.5, u + 0.5, V1 + 2.0, V1 + 2.7, WK, WK + 0.6, 'planter', skip=('B',))
    M.box(u - 0.42, u + 0.42, V1 + 2.08, V1 + 2.62, WK + 0.6, WK + 1.0, 'shrub', skip=('B',))
p0, p1, PO = 15.8, 21.4, 3.6                                        # the patio at the right
M.box(U1 - p1, U1 - p0, V1 + 3.0, V1 + PO, ZB, WK, 'step', skip=('B', 'S'))
rail_runs = [((p0 + 1.0, PO), (p1, PO)), ((p1, PO), (p1, 0.0))]
for (sa, oa), (sb, ob) in rail_runs:
    n = max(1, round(math.hypot(sb - sa, ob - oa) / 1.2))
    for kk in range(n + 1):
        p = NE.at(sa + (sb - sa) * kk / n, oa + (ob - oa) * kk / n)
        M.box(p.x - 0.03, p.x + 0.03, p.y - 0.03, p.y + 0.03, WK, WK + 1.0, 'rail', skip=('B',))
    pa, pb = NE.at(sa, oa), NE.at(sb, ob)
    for z in (WK + 0.95, WK + 0.5):
        M.box(min(pa.x, pb.x) - 0.025, max(pa.x, pb.x) + 0.025, min(pa.y, pb.y) - 0.025, max(pa.y, pb.y) + 0.025, z, z + 0.05, 'rail', skip=('B',))
for s, o in ((17.2, 1.4), (19.0, 2.5), (20.4, 1.2)):
    p = NE.at(s, o)
    u, v = p.x, p.y
    M.box(u - 0.35, u + 0.35, v - 0.35, v + 0.35, WK + 0.7, WK + 0.75, 'table', skip=())
    M.box(u - 0.04, u + 0.04, v - 0.04, v + 0.04, WK, WK + 2.2, 'rail', skip=('B', 'T'))
    r, top, rim = 1.0, WK + 2.45, WK + 2.0
    ring = [(u + r * math.cos(a * math.pi / 4), v + r * math.sin(a * math.pi / 4)) for a in range(8)]
    for i in range(8):
        a, b = ring[i], ring[(i + 1) % 8]
        mat = 'umb_b' if i % 2 == 0 else 'umb_w'
        M.poly([(*a, rim), (*b, rim), (u, v, top)], mat)
        M.poly([(u, v, rim + 0.15), (*b, rim), (*a, rim)], mat)

# a flight of steps down the bank past the south-east end, with a rail
n = 10
for k in range(n):
    v0 = V1 - (V1 - V0) * k / n
    v1 = V1 - (V1 - V0) * (k + 1) / n
    z = FL - (FL - LF) * (k + 1) / n
    M.box(U1 + 0.3, U1 + 1.5, v1, v0, ZB, z, 'step', skip=('B',))
M.box(U1 + 0.3, U1 + 1.5, V0 - 1.6, V0, ZB, LF - 0.02, 'step', skip=('B',))
for p0, p1 in (((U1 + 1.45, V1), (U1 + 1.45, V0)),):
    M.poly([(p0[0], p0[1], FL + 0.95), (p1[0], p1[1], LF + 0.95), (p1[0], p1[1], LF + 1.0), (p0[0], p0[1], FL + 1.0)], 'rail')
    M.poly([(p0[0], p0[1], FL + 1.0), (p1[0], p1[1], LF + 1.0), (p1[0], p1[1], LF + 0.95), (p0[0], p0[1], FL + 0.95)], 'rail')

# ---- 5. the white flat roof inside its parapet ---------------------------------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')
for u, v, w, d, h in ((-8.5, 2.5, 1.4, 1.4, 0.8), (-8.5, -1.0, 1.4, 1.4, 0.8), (-6.0, 4.0, 1.2, 1.2, 0.6), (3.0, 0.0, 1.8, 1.4, 0.9)):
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
