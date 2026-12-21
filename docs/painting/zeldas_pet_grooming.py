# Builds the shop with Zelda's Pet Grooming on South Grand Avenue, by Southwest Blaine Street, for
# Pullman Live (decision 0170): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: about 20.3 m along South Grand Avenue and 15.4 m deep, turned about
# 33 degrees to the map, the north-east end of a row of three shops. Written notes taken by hand from
# Street View pictures of July 2025 describe it, and it builds:
#   - charcoal-black walls over a foot that follows the ground, and a flat roof inside a parapet;
#   - a black sloped metal band across the top of the front with ZELDA'S PET GROOMING and a paw
#     print in white, lit after dark, and a string of lights along its foot;
#   - dark-framed punched windows and the door at the right;
#   - the shared pole sign by the street: CROSSFIT on a black box, a box with an emblem, a reader board.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built round its outline's corners
# as the map gives them.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I zeldas_pet_grooming.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -504,394 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/zeldas_pet_grooming.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'zeldas_pet_grooming'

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
    'wall': ('trim', (0.075, 0.075, 0.085)),          # the charcoal-black walls
    'trim': ('trim', (0.05, 0.05, 0.055)),            # the black trim
    'mansard': ('trim', (0.03, 0.03, 0.035)),         # the black sloped metal band across the top
    'seam': ('trim', (0.09, 0.09, 0.1)),              # its seams
    'roof': ('flat_roof', (0.66, 0.6, 0.5)),          # the pale tan flat roof, which the aerial view shows
    'letters_lit': ('lamp', (1.0, 1.0, 0.96)),        # the white letters and paw print, lit after dark
    'bulb': ('lamp', (1.0, 0.86, 0.55)),              # the string of lights along the eave
    'wainscot': ('stone', (0.3, 0.3, 0.3)),           # the concrete foot, following the ground
    'coping': ('trim', (0.2, 0.2, 0.21)),
    'parapet': ('stone', (0.4, 0.4, 0.4)),
    'unit': ('iron', (0.6, 0.6, 0.6)),
    'frame': ('iron', (0.04, 0.04, 0.05)),            # the dark window frames
    'door': ('iron', (0.35, 0.35, 0.37)),
    'step': ('stone', (0.6, 0.59, 0.55)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'pole': ('iron', (0.25, 0.25, 0.26)),
    'box_black': ('trim', (0.04, 0.04, 0.045)),       # the pole sign's black boxes
    'crossfit': ('lamp', (0.95, 0.15, 0.2)),          # CROSSFIT in pink-red, lit after dark
    'logo': ('lamp', (0.85, 0.85, 0.8)),              # the second box's plain emblem
    'reader': ('lamp', (0.95, 0.95, 0.92)),           # the reader board
    'ink': ('trim', (0.04, 0.04, 0.04)),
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
    'Z': ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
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


# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ----------------------------
CU, SU = 1.0, 0.0


def world(u, v):
    return u, v


def ground_l(u, v):
    return ground(u, v)


PTS = [(1.0, -12.7), (12.0, 4.4), (-1.0, 12.7), (-12.0, -4.4)]
FL = max(ground(*p) for p in PTS) + 0.12   # the floor
WS = FL + 0.45            # the foot's top
RF = FL + 4.2             # the flat roof
PZ = FL + 4.7             # the parapet's top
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


# ---- the outline's helpers: a stone foot that follows the ground, and the parapet's inner line -------
def foot_clad(side, top, holes, n=6):
    """A wall whose stone foot follows the ground, with the wall above it round its openings."""
    for k in range(n):
        s0, s1 = side.L * k / n, side.L * (k + 1) / n
        a, b = side.at(s0), side.at(s1)
        za = min(ground_l(*a) + 0.45, WS)
        zb = min(ground_l(*b) + 0.45, WS)
        M.quad((*a, ZB), (*b, ZB), (*b, zb), (*a, za), 'wainscot')
        if za < WS - 1e-3 or zb < WS - 1e-3:
            M.quad((*a, za), (*b, zb), (*b, WS), (*a, WS), 'wall')
        A, B = side.at(s0, 0.04), side.at(s1, 0.04)
        M.quad((*A, za - 0.04), (*B, zb - 0.04), (*B, zb + 0.06), (*A, za + 0.06), 'trim')
    holed(side, WS, top, holes, 'wall')


def inset(pts, d):
    """The outline moved in by d on every side (its corners where the moved sides cross)."""
    n = len(pts)
    lines = []
    for i in range(n):
        a, b = Vector(pts[i]), Vector(pts[(i + 1) % n])
        t = (b - a).normalized()
        m = Vector((-t.y, t.x))           # inwards, for an anticlockwise outline
        lines.append((a + m * d, t))
    out = []
    for i in range(n):
        (p, t), (q, u) = lines[i - 1], lines[i]
        den = t.x * u.y - t.y * u.x
        k = ((q.x - p.x) * u.y - (q.y - p.y) * u.x) / den
        out.append(tuple(p + t * k))
    return out


def flat_roof(pts, mat='roof'):
    """The flat roof inside its parapet, with the coping across the parapet's top."""
    inner = inset(pts, 0.3)
    M.poly([(*p, RF) for p in inner], mat)
    n = len(pts)
    for k in range(n):
        a, b = inner[k], inner[(k + 1) % n]
        M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
        A, B = pts[k], pts[(k + 1) % n]
        M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')


def top_band(side, z0, z1, mat):
    a, b = side.at(-0.08, 0.07), side.at(side.L + 0.08, 0.07)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    M.quad((*side.at(-0.08, 0), z0), (*side.at(side.L + 0.08, 0), z0), (*b, z0), (*a, z0), mat)


def lamp(side, s, z):
    p = side.at(s, 0.15)
    M.box(p.x - 0.11, p.x + 0.11, p.y - 0.11, p.y + 0.11, z, z + 0.28, 'lamp', skip=())


def awning(side, s0, s1, z, out, drop, mat='awning'):
    """A sloping awning along a wall, from z at the wall down by `drop` at `out` metres from it."""
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z - drop), (*B, z - drop), (*b, z), (*a, z), mat)
    M.quad((*a, z - 0.02), (*b, z - 0.02), (*B, z - drop - 0.02), (*A, z - drop - 0.02), mat)
    M.quad((*A, z - drop - 0.3), (*B, z - drop - 0.3), (*B, z - drop), (*A, z - drop), mat)
    M.poly([(*a, z), (*A, z - drop), (*A, z - drop - 0.3)], mat)
    M.poly([(*B, z - drop - 0.3), (*B, z - drop), (*b, z)], mat)
def project_slope(n0, side, z0, z1, out, lift=0.03):
    """Lay the faces added since n0 (built flat on the wall) onto the sloping band, z0 to z1, whose
    foot stands `out` metres from the wall."""
    for k in range(n0, len(M.faces)):
        pts, mat = M.faces[k]
        for p in pts:
            o = (p.xy - side.a).dot(side.n)
            want = out * (z1 - p.z) / (z1 - z0) + lift
            q = p.xy + side.n * (want - o)
            p.x, p.y = q.x, q.y


def mansard(side, z0, z1, out, s0=None, s1=None):
    """The black sloped metal band: from its foot `out` metres from the wall at z0 up to the wall
    at z1, with seams down it and closed ends."""
    s0 = 0.0 if s0 is None else s0
    s1 = side.L if s1 is None else s1
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*b, z1), (*a, z1), 'mansard')
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), 'mansard')
    M.poly([(*a, z0), (*A, z0), (*a, z1)], 'mansard')
    M.poly([(*b, z0), (*b, z1), (*B, z0)], 'mansard')
    M.quad((*A, z0 - 0.15), (*B, z0 - 0.15), (*B, z0), (*A, z0), 'mansard')
    n = int((s1 - s0) / 0.6)
    for k in range(1, n):
        s = s0 + k * (s1 - s0) / n
        n0 = len(M.faces)
        p, q = side.at(s - 0.025), side.at(s + 0.025)
        M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), 'seam')
        project_slope(n0, side, z0, z1, out, lift=0.015)


def paw(side, s, z, r, mat):
    """A paw print: a round pad and four toes."""
    def blob(sc, zc, rr, k=8):
        M.poly([(*side.at(sc + rr * math.cos(2 * math.pi * i / k)), zc + rr * math.sin(2 * math.pi * i / k)) for i in range(k)], mat)
    blob(s, z - r * 0.3, r * 0.55)
    for ds, dz in ((-0.62, 0.38), (-0.22, 0.68), (0.22, 0.68), (0.62, 0.38)):
        blob(s + ds * r, z + dz * r, r * 0.22, 6)


# ---- 2. the walls, the signs and the roof ----------------------------------------------------
BACK = Side(PTS[0], PTS[1])          # the south-east side, towards the river
NE = Side(PTS[1], PTS[2])            # the north-east end, on the lot
FRONT = Side(PTS[2], PTS[3])         # facing South Grand Avenue (s from left to right, seen from the street)
SW = Side(PTS[3], PTS[0])            # the south-west end, next door
# the front: dark-framed punched windows, and the door at the right
holes = []
windows(FRONT, [(2.4, 4.8), (6.6, 9.0), (10.8, 13.2), (15.0, 16.6)], holes, FL + 0.9, FL + 2.4)
door(FRONT, 17.4, 18.6, 'glass', glazed=True)
holes.append((17.4, 18.6, FL, FL + 2.25))
foot_clad(FRONT, PZ, holes)
holes = []
windows(NE, [(3.0, 5.4), (9.0, 11.4)], holes, FL + 1.0, FL + 2.4)
foot_clad(NE, PZ, holes)
holes = []
door(BACK, 4.0, 5.0, 'door')
holes.append((4.0, 5.0, FL, FL + 2.25))
windows(BACK, [(12.0, 13.6)], holes, FL + 1.4, FL + 2.3)
foot_clad(BACK, PZ, holes)
foot_clad(SW, PZ, [])
# the black sloped band across the top of the front, with the name and a paw print in white on it,
# and a string of lights along its foot
MZ0, MZ1, MO = FL + 3.0, PZ + 0.35, 0.7
mansard(FRONT, MZ0, MZ1, MO)
n0 = len(M.faces)
letters(FRONT, 10.6, 0, (MZ0 + MZ1) / 2, "ZELDA'S PET GROOMING", 0.075, 'letters_lit')
paw(FRONT, 2.1, (MZ0 + MZ1) / 2, 0.42, 'letters_lit')
project_slope(n0, FRONT, MZ0, MZ1, MO)
for k in range(int(FRONT.L / 0.45) + 1):
    s = 0.2 + k * 0.45
    if s > FRONT.L - 0.2:
        break
    sag = 0.12 * math.sin(math.pi * ((s % 2.4) / 2.4))
    p = FRONT.at(s, MO - 0.04)
    z = MZ0 - 0.2 - sag
    M.box(p.x - 0.05, p.x + 0.05, p.y - 0.05, p.y + 0.05, z - 0.1, z, 'bulb', skip=())
lamp(FRONT, 16.95, FL + 2.2)
flat_roof(PTS)
for x, y, w_, d, h in ((2.0, 2.0, 1.6, 1.4, 0.9), (-3.0, -3.0, 1.2, 1.2, 0.6)):
    M.box(x - w_ / 2, x + w_ / 2, y - d / 2, y + d / 2, RF, RF + h, 'unit', skip=('B',))

# ---- 3. the shared pole sign by the street: CROSSFIT, a box with an emblem and a reader board -------
PS = FRONT.at(3.0, 8.0)              # its foot, by the street in front of the lot
PG = ground_l(*PS)
ACROSS = Side(FRONT.at(3.0, 6.5), FRONT.at(3.0, 9.5))    # the sign runs out towards the street
for o in (0.25, 2.75):
    p = ACROSS.at(o)
    M.box(p.x - 0.08, p.x + 0.08, p.y - 0.08, p.y + 0.08, PG - 0.5, PG + 6.2, 'pole', skip=('B',))


def sign_box(z0, z1, mat, th=0.3):
    """A sign box spanning the two posts, and its two faces' sides as Sides (front, back)."""
    a, b = ACROSS.at(0.0), ACROSS.at(3.0)
    n = ACROSS.n * (th / 2)
    pts = [a + n, b + n, b - n, a - n]
    M.poly([(*p, z1) for p in pts], mat)
    M.poly([(*p, z0) for p in reversed(pts)], mat)
    for i in range(4):
        P, Q = pts[i], pts[(i + 1) % 4]
        M.quad((*Q, z0), (*P, z0), (*P, z1), (*Q, z1), mat)
    return (Side(b - n, a - n), Side(a + n, b + n))


for face in sign_box(PG + 5.0, PG + 6.2, 'box_black'):
    letters(face, 1.5, 0.01, PG + 5.6, 'CROSSFIT', 0.06, 'crossfit')
for face in sign_box(PG + 4.0, PG + 4.9, 'box_black'):
    a, b = face.at(1.1, 0.01), face.at(1.9, 0.01)
    M.quad((*a, PG + 4.2), (*b, PG + 4.2), (*b, PG + 4.7), (*a, PG + 4.7), 'logo')
for face in sign_box(PG + 2.8, PG + 3.9, 'box_black', th=0.2):
    a, b = face.at(0.08, 0.01), face.at(2.92, 0.01)
    M.quad((*a, PG + 2.88), (*b, PG + 2.88), (*b, PG + 3.82), (*a, PG + 3.82), 'reader')
    for z in (PG + 3.55, PG + 3.15):
        for c0, c1 in ((0.3, 1.1), (1.3, 2.0), (2.2, 2.7)):    # lines of letters, too small to read
            a, b = face.at(c0, 0.02), face.at(c1, 0.02)
            M.quad((*a, z - 0.07), (*b, z - 0.07), (*b, z + 0.07), (*a, z + 0.07), 'ink')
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
