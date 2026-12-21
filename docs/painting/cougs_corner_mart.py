# Builds Cougs Corner Mart, the convenience store on the corner of Terre View Drive and Merman
# Drive, for Pullman Live (decision 0162): its true shape, matched to street-level notes and
# painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 18 m by 12.5 m, turned about 37 degrees to the map, its
# front facing the lot and Merman Drive. Its look follows written notes taken by hand from Street
# View pictures of September 2025 and August 2018 (decision 0162 says what is still a guess):
#   - white horizontal lap siding under a flat roof that keeps its units;
#   - a sloping red standing-seam metal mansard band all round, with a white trim strip along its
#     bottom edge, overhanging the shop front;
#   - a glass storefront with posters, the glass door near the right end, a step and a white ICE
#     freezer by the door, and lights under the overhang;
#   - a raised deck at the left end, with a door, a wooden step and a low white board fence;
#   - a white sign on the roof edge at the right end, COUGS / CORNER / MART in red and BEER WINE
#     SODA in dark letters, lit after dark (the cougar picture on the real sign isn't copied).
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the front towards the north-east, v across it towards the back) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the sign that lights up ('..._lamp').
#
# usage: python -I cougs_corner_mart.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Cougs Corner Mart" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/cougs_corner_mart.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'cougs_corner_mart'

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
    'wall': ('siding', (0.86, 0.86, 0.83)),           # the white horizontal lap siding
    'wainscot': ('siding', (0.8, 0.8, 0.77)),
    'trim': ('trim', (0.9, 0.9, 0.88)),
    'coping': ('trim', (0.85, 0.85, 0.82)),           # the sills
    'parapet': ('stone', (0.6, 0.58, 0.55)),
    'roof': ('flat_roof', (0.72, 0.7, 0.68)),
    'mansard': ('iron', (0.42, 0.035, 0.03)),         # the red standing-seam metal mansard band
    'seam': ('iron', (0.3, 0.025, 0.02)),             # its standing seams
    'white_trim': ('trim', (0.9, 0.9, 0.88)),         # the white trim strip along its foot
    'soffit': ('trim', (0.82, 0.82, 0.8)),
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.1, 0.1, 0.11)),
    'door': ('trim', (0.85, 0.85, 0.83)),             # the white door onto the deck
    'deck': ('wood', (0.42, 0.3, 0.18)),              # the deck and its wooden steps
    'fence': ('trim', (0.88, 0.88, 0.85)),            # the low white board fence
    'step': ('stone', (0.58, 0.57, 0.53)),
    'ice': ('trim', (0.88, 0.89, 0.9)),               # the white ICE freezer by the door
    'ice_blue': ('trim', (0.05, 0.2, 0.5)),
    'poster_r': ('trim', (0.6, 0.08, 0.05)),          # posters in the windows
    'poster_y': ('trim', (0.8, 0.6, 0.1)),
    'poster_b': ('trim', (0.1, 0.25, 0.55)),
    'signboard': ('lamp', (0.95, 0.95, 0.93)),        # the roof-edge sign's white board, lit after dark
    'signback': ('trim', (0.85, 0.85, 0.83)),
    'red': ('trim', (0.6, 0.03, 0.03)),               # its red letters
    'dark': ('trim', (0.06, 0.06, 0.07)),             # BEER WINE SODA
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
CU, SU = 0.797, 0.6035    # u runs along the store towards the north-east, v across it to the north-west


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -9.03, 9.03      # the south-west end and the north-east end
V0, V1 = -6.27, 6.27      # the front, on the forecourt, and the back
FL = max(ground_l(u, V0) for u in (U0, 0, U1)) + 0.12   # the floor, at the front
WS = FL + 0.4             # the foot's top
RF = FL + 3.9             # the flat roof
PZ = FL + 4.4             # the parapet's top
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
FRONT = Side((U0, V0), (U1, V0))     # on the lot, facing Merman Drive
NEND = Side((U1, V0), (U1, V1))      # the north-east end
BACK = Side((U1, V1), (U0, V1))      # on the bank behind
SEND = Side((U0, V1), (U0, V0))      # the south-west end
MZ0 = FL + 3.0            # the foot of the red metal mansard band


def two_sided(p, q, z0, z1, mat, gap=0.03):
    """A thin panel from p to q, with a face on each side."""
    t = (q - p).normalized()
    n = Vector((t.y, -t.x))
    wall(p, q, z0, z1, mat)
    wall(q - n * gap, p - n * gap, z0, z1, mat)


# the front: the raised deck at the left end with a door onto it, then the glass storefront, the
# glass door near the right end, and the white ICE freezer beside it
holes = []
door(FRONT, 1.5, 2.5, 'door')
holes.append((1.5, 2.5, FL, FL + 2.25))
windows(FRONT, [(4.4, 13.6)], holes, FL + 0.35, FL + 2.6)
door(FRONT, 14.2, 16.0, 'glass', glazed=True)
holes.append((14.2, 16.0, FL, FL + 2.3))
clad(FRONT, MZ0 + 0.1, holes)
for s0, s1, mat in ((5.0, 5.9, 'poster_r'), (8.2, 9.0, 'poster_y'), (11.4, 12.3, 'poster_b')):   # posters in the windows
    a, b = FRONT.at(s0, -0.045), FRONT.at(s1, -0.045)
    M.quad((*a, FL + 1.0), (*b, FL + 1.0), (*b, FL + 2.1), (*a, FL + 2.1), mat)
M.box(U0 + 13.9, U0 + 16.3, V0 - 1.2, V0, ZB, FL - 0.02, 'step', skip=('B', 'N'))
M.box(U0 + 16.4, U0 + 17.8, V0 - 0.8, V0 - 0.05, FL - 0.02, FL + 1.3, 'ice', skip=('B',))
letters(FRONT, 17.1, 0.81, FL + 0.95, 'ICE', 0.05, 'ice_blue')
# the deck: boards at the floor, a white board skirt, wooden steps up from the lot, and a low white
# board fence round its front and ends
DW, DD = 4.2, 2.4
dz = FL - 0.02
M.box(U0, U0 + DW, V0 - DD, V0, ZB, dz, 'deck', skip=('B', 'N'))
gz = ground_l(U0 + DW / 2, V0 - DD - 0.6)
nsteps = max(1, min(3, round((dz - gz) / 0.18)))
for k in range(nsteps):
    z = dz - (k + 1) * (dz - gz) / (nsteps + 1)
    M.box(U0 + 1.5, U0 + 2.7, V0 - DD - 0.3 * (k + 1), V0 - DD - 0.3 * k, ZB, z, 'deck', skip=('B', 'N'))
FZ = 0.9
runs = [((U0, V0), (U0, V0 - DD)), ((U0, V0 - DD), (U0 + 1.45, V0 - DD)),
        ((U0 + 2.75, V0 - DD), (U0 + DW, V0 - DD)), ((U0 + DW, V0 - DD), (U0 + DW, V0))]
for a, b in runs:
    a, b = Vector(a), Vector(b)
    two_sided(a, b, dz, dz + FZ, 'fence')
    for p in (a, b):
        M.box(p.x - 0.05, p.x + 0.05, p.y - 0.05, p.y + 0.05, dz, dz + FZ + 0.08, 'fence', skip=('B',))
holes = []
windows(NEND, [(1.4, 3.2)], holes, FL + 1.0, FL + 2.3)
clad(NEND, MZ0 + 0.1, holes)
door(BACK, 3.0, 4.0, 'door')
clad(BACK, MZ0 + 0.1, [(3.0, 4.0, FL, FL + 2.2)])
clad(SEND, MZ0 + 0.1, [])

# ---- 3. the sloping red standing-seam metal mansard band all round, white trim along its foot ------
def mansard(bot, top, wallr, z0, z1, seam=0.6):
    """A sloping band from the ring `bot` at z0 up to the ring `top` at z1, with its seams, the
    soffit under its overhang back to `wallr`, and a white trim strip along its foot."""
    n = len(bot)
    for k in range(n):
        b0, b1 = Vector(bot[k]), Vector(bot[(k + 1) % n])
        t0, t1 = Vector(top[k]), Vector(top[(k + 1) % n])
        w0, w1 = Vector(wallr[k]), Vector(wallr[(k + 1) % n])
        M.quad((*b0, z0), (*b1, z0), (*t1, z1), (*t0, z1), 'mansard')
        M.quad((*w1, z0), (*b1, z0), (*b0, z0), (*w0, z0), 'soffit')
        e = (b1 - b0).normalized()
        o = Vector((e.y, -e.x)) * 0.03
        M.quad((*(b0 + o), z0 - 0.16), (*(b1 + o), z0 - 0.16), (*(b1 + o), z0 + 0.02), (*(b0 + o), z0 + 0.02), 'white_trim')
        fn = Vector((*(b1 - b0), 0)).cross(Vector((*(t0 - b0), z1 - z0))).normalized() * 0.02
        L = (b1 - b0).length
        m = int(L / seam)
        for j in range(1, m):
            f = j / m
            p, q = b0.lerp(b1, f), t0.lerp(t1, f)
            pts = [(*(p - e * 0.025), z0), (*(p + e * 0.025), z0), (*(q + e * 0.025), z1), (*(q - e * 0.025), z1)]
            M.poly([tuple(Vector(x) + fn) for x in pts], 'seam')


IN = 0.3
mansard([(U0 - 0.5, V0 - 1.2), (U1 + 0.5, V0 - 1.2), (U1 + 0.5, V1 + 0.5), (U0 - 0.5, V1 + 0.5)],
        [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)],
        [(U0, V0), (U1, V0), (U1, V1), (U0, V1)], MZ0, PZ)
for s in (3.0, 9.0, 12.5):     # lights under the overhang
    p = FRONT.at(s, 0.6)
    M.poly([(p.x - 0.2, p.y - 0.2, MZ0 - 0.02), (p.x - 0.2, p.y + 0.2, MZ0 - 0.02),
            (p.x + 0.2, p.y + 0.2, MZ0 - 0.02), (p.x + 0.2, p.y - 0.2, MZ0 - 0.02)], 'lamp')
# the roof-edge sign at the right end of the front: a white board with COUGS / CORNER / MART in red
# and BEER WINE SODA in dark letters along the bottom (the cougar picture beside them isn't copied)
SO, S0, S1 = 1.28, 13.3, 17.6
z0, z1 = MZ0 + 0.15, PZ + 1.0
p0, p1, q0, q1 = FRONT.at(S0, SO), FRONT.at(S1, SO), FRONT.at(S0, SO - 0.12), FRONT.at(S1, SO - 0.12)
M.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), 'signboard')
M.quad((*q1, z0), (*q0, z0), (*q0, z1), (*q1, z1), 'signback')
M.quad((*q0, z0), (*p0, z0), (*p0, z1), (*q0, z1), 'signback')
M.quad((*p1, z0), (*q1, z0), (*q1, z1), (*p1, z1), 'signback')
M.quad((*p0, z1), (*p1, z1), (*q1, z1), (*q0, z1), 'signback')
sm = (S0 + S1) / 2
for k, w in enumerate(('COUGS', 'CORNER', 'MART')):
    letters(FRONT, sm, SO + 0.01, z1 - 0.38 - k * 0.5, w, 0.055, 'red')
letters(FRONT, sm, SO + 0.01, z0 + 0.2, 'BEER WINE SODA', 0.026, 'dark')

# ---- 4. the flat roof inside the band ----------------------------------------------------------------
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
for u, v, w, d, h in ((-3.0, 2.0, 1.8, 1.4, 0.9), (3.0, 3.0, 1.4, 1.4, 0.7), (5.5, -1.0, 1.2, 1.2, 0.6)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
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
