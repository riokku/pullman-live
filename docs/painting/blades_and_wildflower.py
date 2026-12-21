# Builds the little shop building with the barbershop (now Epic Fades, which the map still calls
# Blades and Fades) and Wildflower Aesthetics on South Grand Avenue, by Southwest Blaine Street, for
# Pullman Live (decision 0170): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: about 10.7 m by 8.3 m, turned about 33 degrees to the map, the
# middle of a row of three shops. Written notes taken by hand from Street View pictures of July 2025
# describe it, and it builds:
#   - white painted walls with a white parapet edge round a flat roof;
#   - two dark-framed glass storefronts, S. 362 and S. 364 on their doors, and hanging baskets;
#   - over 362, a white panel with BARBERSHOP in heavy black capitals and a little barber pole;
#   - over 364, a square taupe panel with a white lotus and WILDFLOWER, lit after dark.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built round its outline's corners
# as the map gives them.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I blades_and_wildflower.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -513,405 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/blades_and_wildflower.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'blades_and_wildflower'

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
    'wall': ('trim', (0.8, 0.8, 0.77)),               # the white painted walls
    'trim': ('trim', (0.86, 0.86, 0.83)),             # the white parapet edge
    'roof': ('flat_roof', (0.84, 0.84, 0.82)),        # the white flat roof, which the aerial view shows
    'panel': ('trim', (0.9, 0.9, 0.88)),              # the barbershop's white panel
    'taupe': ('trim', (0.4, 0.33, 0.27)),             # Wildflower's square taupe panel
    'ink': ('trim', (0.03, 0.03, 0.03)),              # BARBERSHOP in heavy black capitals
    'letters_lit': ('lamp', (1.0, 1.0, 0.96)),        # Wildflower's white lotus and letters, lit after dark
    'decal': ('trim', (0.92, 0.92, 0.9)),             # the white numbers and lotus on the doors' glass
    'pole_red': ('trim', (0.7, 0.05, 0.05)),          # the little barber pole's stripes
    'pole_white': ('trim', (0.9, 0.9, 0.88)),
    'pole_blue': ('trim', (0.08, 0.15, 0.6)),
    'basket': ('wood', (0.3, 0.2, 0.1)),              # the hanging baskets
    'leaf': ('trim', (0.1, 0.32, 0.08)),
    'flower': ('trim', (0.85, 0.3, 0.5)),
    'wainscot': ('stone', (0.4, 0.38, 0.35)),         # the concrete foot, following the ground
    'coping': ('trim', (0.86, 0.86, 0.83)),
    'parapet': ('stone', (0.64, 0.63, 0.6)),
    'unit': ('iron', (0.6, 0.6, 0.6)),
    'frame': ('iron', (0.05, 0.05, 0.06)),            # the dark storefront frames
    'door': ('iron', (0.35, 0.35, 0.37)),
    'step': ('stone', (0.6, 0.59, 0.55)),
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
    '2': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'],
    '3': ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
    '6': ['.XXX.', 'X....', 'X....', 'XXXX.', 'X...X', 'X...X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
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


PTS = [(0.6, -6.72), (6.4, 2.28), (-0.6, 6.78), (-6.4, -2.32)]
FL = max(ground(*p) for p in PTS) + 0.12   # the floor
WS = FL + 0.45            # the foot's top
RF = FL + 3.5             # the flat roof
PZ = FL + 4.0             # the parapet's top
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
def panel(side, s0, s1, z0, z1, mat, out=0.06):
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)


def lotus(side, s, z, r, out, mat):
    """A simple lotus: three pointed petals over a base, flat on a face."""
    def petal(cs, cz, w, h, lean):
        tip = (cs + lean * h, cz + h)
        M.poly([(*side.at(cs, out), cz), (*side.at(cs + w / 2 + lean * h * 0.4, out), cz + h * 0.45),
                (*side.at(tip[0], out), tip[1]), (*side.at(cs - w / 2 + lean * h * 0.4, out), cz + h * 0.45)], mat)
    petal(s, z - r * 0.4, r * 0.55, r * 1.2, 0.0)
    petal(s - r * 0.25, z - r * 0.45, r * 0.5, r * 0.95, -0.55)
    petal(s + r * 0.25, z - r * 0.45, r * 0.5, r * 0.95, 0.55)
    a, b = side.at(s - r * 0.8, out), side.at(s + r * 0.8, out)
    M.quad((*a, z - r * 0.55), (*b, z - r * 0.55), (*b, z - r * 0.45), (*a, z - r * 0.45), mat)


def basket(side, s, z):
    """A hanging flower basket on a bracket from the wall."""
    p, q = side.at(s - 0.02), side.at(s + 0.02)
    P, Q = side.at(s - 0.02, 0.5), side.at(s + 0.02, 0.5)
    M.quad((*P, z + 0.42), (*Q, z + 0.42), (*q, z + 0.42), (*p, z + 0.42), 'frame')
    M.quad((*p, z + 0.38), (*q, z + 0.38), (*Q, z + 0.38), (*P, z + 0.38), 'frame')
    c = side.at(s, 0.5)
    M.box(c.x - 0.01, c.x + 0.01, c.y - 0.01, c.y + 0.01, z + 0.05, z + 0.4, 'frame', skip=('T', 'B'))
    M.sphere((c.x, c.y, z), 0.22, 'basket', rings=3, segs=6)
    M.sphere((c.x, c.y, z + 0.1), 0.24, 'leaf', rings=3, segs=6)
    for k in range(4):
        d = side.at(s + 0.16 * math.cos(k * 1.57), 0.5 + 0.16 * math.sin(k * 1.57))
        M.box(d.x - 0.05, d.x + 0.05, d.y - 0.05, d.y + 0.05, z + 0.18, z + 0.3, 'flower', skip=('B',))


# ---- 2. the walls, the signs and the roof ----------------------------------------------------
BACK = Side(PTS[0], PTS[1])          # the south-east side, towards the river
NE = Side(PTS[1], PTS[2])            # the north-east end, beside Zelda's
FRONT = Side(PTS[2], PTS[3])         # facing South Grand Avenue (362 on the left, 364 on the right)
SW = Side(PTS[3], PTS[0])            # the south-west end, beside AugyTek
holes = []
windows(FRONT, [(0.5, 3.2), (7.5, 10.2)], holes, FL + 0.5, FL + 2.5)    # the dark-framed storefronts
door(FRONT, 3.5, 4.7, 'glass', glazed=True)
door(FRONT, 6.1, 7.3, 'glass', glazed=True)
holes += [(3.5, 4.7, FL, FL + 2.25), (6.1, 7.3, FL, FL + 2.25)]
glass_wall(FRONT, 3.5, 4.7, FL + 2.25, FL + 2.5, step=2.0)
glass_wall(FRONT, 6.1, 7.3, FL + 2.25, FL + 2.5, step=2.0)
holes += [(3.5, 4.7, FL + 2.25, FL + 2.5), (6.1, 7.3, FL + 2.25, FL + 2.5)]
foot_clad(FRONT, PZ, holes)
letters(FRONT, 4.1, 0.03, FL + 1.75, 'S. 362', 0.022, 'decal')    # the numbers on the doors
letters(FRONT, 6.7, 0.03, FL + 1.75, 'S. 364', 0.022, 'decal')
lotus(FRONT, 6.7, FL + 1.35, 0.16, 0.03, 'decal')
holes = []
door(BACK, 5.0, 6.0, 'door')
holes.append((5.0, 6.0, FL, FL + 2.25))
foot_clad(BACK, PZ, holes)
foot_clad(NE, PZ, [])
holes = []
windows(SW, [(3.0, 5.0)], holes, FL + 1.2, FL + 2.2)
foot_clad(SW, PZ, holes)
for side in (FRONT, NE, BACK, SW):
    top_band(side, PZ - 0.2, PZ, 'trim')
# 362, the barbershop (now Epic Fades): a white panel with BARBERSHOP in heavy black capitals and a
# little barber pole at its left
panel(FRONT, 0.3, 5.1, FL + 2.75, FL + 3.55, 'panel')
letters(FRONT, 2.95, 0.07, FL + 3.15, 'BARBERSHOP', 0.06, 'ink')
for k in range(6):
    z0 = FL + 2.85 + k * 0.1
    a, b = FRONT.at(0.48, 0.07), FRONT.at(0.68, 0.07)
    M.quad((*a, z0), (*b, z0), (*b, z0 + 0.1), (*a, z0 + 0.1), ('pole_red', 'pole_white', 'pole_blue')[k % 3])
# 364, Wildflower: a square taupe panel with a white lotus and WILDFLOWER in small capitals
panel(FRONT, 7.2, 8.4, FL + 2.65, FL + 3.85, 'taupe')
lotus(FRONT, 7.8, FL + 3.4, 0.3, 0.07, 'letters_lit')
letters(FRONT, 7.8, 0.07, FL + 2.88, 'WILDFLOWER', 0.016, 'letters_lit')
for s_ in (0.9, 5.6, 9.8):
    basket(FRONT, s_, FL + 2.3)
for s_ in (3.3, 7.5):
    lamp(FRONT, s_, FL + 2.3)
flat_roof(PTS)
for x, y, w_, d, h in ((1.0, 0.5, 1.2, 1.2, 0.7), (-2.0, -1.0, 1.0, 1.0, 0.5)):
    M.box(x - w_ / 2, x + w_ / 2, y - d / 2, y + d / 2, RF, RF + h, 'unit', skip=('B',))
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
