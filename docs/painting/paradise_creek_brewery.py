# Builds Paradise Creek Brewery's building on SE Riverview Street, home of its Trailside Taproom, for
# Pullman Live (decision 0148): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a long building of about 58 m by 16 m beside Riverview Street,
# turned about 45 degrees to the map. Its look is read from the aerial view and the outline (no photo
# of it could be fetched from the sites this project can reach, so the colours and the signs are
# estimates, as decision 0148 says):
#   - the long hall under a red-brown metal gable roof with its ridge along its length, and at its
#     south-east end a lower annex under a grey metal lean-to roof, as in the aerial view;
#   - cream board walls with dark green trim over a concrete foot;
#   - along the street side, the taproom's big glass roll-up doors and a glass front door, with
#     PARADISE CREEK BREWERY on a long green board under the eaves, and TRAILSIDE TAPROOM on the
#     north-west gable, lit after dark;
#   - a patio between the building and the street, with picnic tables, umbrellas, lamp posts and a low fence;
#   - the annex's roll-up door, and windows and back doors on the far side.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# it towards the south-east, v across it towards Riverview Street) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I paradise_creek_brewery.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 545.93,583.5 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/paradise_creek_brewery.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'paradise_creek_brewery'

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
GREEN = (0.03, 0.15, 0.07)
MATS = {  # key: (tile, colour)
    'wall': ('siding', (0.78, 0.7, 0.54)),            # the cream board walls
    'wainscot': ('stone', (0.5, 0.49, 0.46)),         # the concrete foot
    'trim': ('trim', GREEN),                          # the dark green trim
    'coping': ('trim', (0.84, 0.82, 0.76)),           # the sills
    'roof': ('siding', (0.34, 0.1, 0.06)),            # the hall's red-brown metal roof
    'annex_wall': ('siding', (0.52, 0.52, 0.5)),      # the annex's grey metal walls
    'annex_roof': ('iron', (0.56, 0.57, 0.57)),       # its grey lean-to roof
    'soffit': ('wood', (0.5, 0.36, 0.22)),            # the wooden undersides of the eaves
    'frame': ('iron', (0.1, 0.12, 0.1)),              # the dark window and door frames
    'door': ('siding', (0.12, 0.2, 0.13)),            # the back doors
    'rollup': ('siding', (0.66, 0.66, 0.64)),         # the annex's roll-up door
    'board': ('trim', GREEN),                         # the sign boards
    'patio': ('trim', (0.6, 0.6, 0.58)),              # the patio's concrete
    'table': ('wood', (0.45, 0.3, 0.16)),             # the picnic tables
    'umbrella': ('trim', (0.6, 0.12, 0.05)),          # the umbrellas
    'post': ('iron', (0.12, 0.12, 0.13)),             # the umbrella and lamp posts, the fence
    'lamp': ('lamp', (1.0, 0.9, 0.65)),               # the patio lamps
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # the white letters, lit after dark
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


# ---- 1. the frame, the outline (OpenStreetMap's, anticlockwise) and the heights ---------------
CU, SU = 0.7126, -0.7022    # u runs along the building towards the south-east, v across it to Riverview Street


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, US, U1 = -29.1, 16.0, 29.1       # the north-west end, where the hall meets the annex, the south-east end
V0, V1 = -10.7, 5.36                 # the far side, the street side
VM = (V0 + V1) / 2                   # the hall's ridge
OUT = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.6          # the concrete foot's top
EZ = FL + 4.2          # the hall's eaves
RZ = FL + 7.0          # its ridge
AZ0, AZ1 = FL + 3.9, FL + 3.3        # the annex's lean-to roof, against the hall and at its far end
O = 0.45               # how far the roofs overhang
K = (RZ - EZ) / (V1 - VM)            # the hall roof's pitch
ZE = EZ - O * K        # the hall roof's eave edge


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
    """The concrete foot and the board wall above it, round the openings, with a green trim between."""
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


def garage(side, s0, s1, holes, z1=FL + 2.8):
    """A big glass roll-up door: glass panes in a dark grid, set into the wall."""
    a, b = side.at(s0, -0.08), side.at(s1, -0.08)
    M.quad((*a, ZB), (*b, ZB), (*b, z1), (*a, z1), lit())
    for k in range(5):
        s = s0 + (s1 - s0) * k / 4
        p, q = side.at(s - 0.05, -0.04), side.at(s + 0.05, -0.04)
        M.quad((*p, FL), (*q, FL), (*q, z1), (*p, z1), 'frame')
    for k in range(5):
        z = FL + (z1 - FL) * k / 4
        p, q = side.at(s0, -0.04), side.at(s1, -0.04)
        M.quad((*p, z - 0.04), (*q, z - 0.04), (*q, z + 0.04), (*p, z + 0.04), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):      # the reveals and the head
        p, q = side.at(s, 0), side.at(s, -0.08)
        M.quad(*(((*q, ZB), (*p, ZB), (*p, z1), (*q, z1)) if sg > 0 else ((*p, ZB), (*q, ZB), (*q, z1), (*p, z1))), 'trim')
    M.quad((*side.at(s1, -0.08), z1), (*side.at(s0, -0.08), z1), (*side.at(s0, 0), z1), (*side.at(s1, 0), z1), 'trim')
    holes.append((s0, s1, FL, z1))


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
NE_H = Side((US, V1), (U0, V1))      # the hall's street side, from the annex to the north-west end
NW = Side((U0, V1), (U0, V0))        # the north-west gable end
SW_H = Side((U0, V0), (US, V0))      # the hall's far side
SEH = Side((US, V0), (US, V1))       # the hall's south-east gable, over the annex
NE_B = Side((U1, V1), (US, V1))      # the annex's street side
SW_B = Side((US, V0), (U1, V0))      # its far side
SEA = Side((U1, V0), (U1, V1))       # its south-east end
# the street side: the brewhouse windows, then the taproom's glass roll-up doors and front door
holes = []
windows(NE_H, [(2.5, 5.0), (7.0, 9.5), (38.0, 41.0)], holes)
for s0 in (14.0, 18.7, 23.4, 28.1):
    garage(NE_H, s0, s0 + 3.2, holes)
door(NE_H, 34.0, 36.0, 'glass', glazed=True)
holes.append((34.0, 36.0, FL, FL + 2.25))
clad(NE_H, EZ, holes)
board(NE_H, 13.0, 32.4, FL + 2.95, FL + 3.75)
letters(NE_H, 22.7, 0.14, FL + 3.35, 'PARADISE CREEK BREWERY', 0.1, 'letters_lit')
# the north-west end: windows, its gable and the TRAILSIDE TAPROOM board on it
holes = []
windows(NW, [(3.0, 5.5), (10.5, 13.0)], holes)
clad(NW, EZ, holes)
M.poly([(*NW.at(0), EZ), (*NW.at(NW.L), EZ), (U0, VM, RZ)], 'wall')
board(NW, 4.2, 11.86, FL + 4.75, FL + 5.35)
letters(NW, 8.03, 0.14, FL + 5.05, 'TRAILSIDE TAPROOM', 0.072, 'letters_lit')
# the far side: a row of windows and a back door
holes = []
windows(SW_H, [(4.0, 6.5), (10.0, 12.5), (16.0, 18.5), (22.0, 24.5), (28.0, 30.5), (34.0, 36.5)], holes)
door(SW_H, 40.0, 41.0, 'door')
holes.append((40.0, 41.0, FL, FL + 2.25))
clad(SW_H, EZ, holes)
# the hall's south-east gable, standing over the annex's roof
wall(SEH.a, SEH.b, AZ0 - 0.05, EZ, 'wall')
M.poly([(*SEH.at(0), EZ), (*SEH.at(SEH.L), EZ), (US, VM, RZ)], 'wall')
# the annex: grey metal walls stepping down with its lean-to roof, a roll-up door and back doors
holes = [(3.5, 7.0, FL, FL + 3.0), (9.0, 10.0, FL, FL + 2.25)]
a, b = NE_B.at(3.5, -0.08), NE_B.at(7.0, -0.08)
M.quad((*a, ZB), (*b, ZB), (*b, FL + 3.0), (*a, FL + 3.0), 'rollup')
for k in range(1, 7):
    z = FL + 3.0 * k / 7
    M.quad((*NE_B.at(3.5, -0.06), z - 0.02), (*NE_B.at(7.0, -0.06), z - 0.02), (*NE_B.at(7.0, -0.06), z + 0.02), (*NE_B.at(3.5, -0.06), z + 0.02), 'frame')
door(NE_B, 9.0, 10.0, 'door')
clad(NE_B, AZ1, holes, 'annex_wall')
M.poly([(*NE_B.at(0), AZ1), (*NE_B.at(NE_B.L), AZ1), (*NE_B.at(NE_B.L), AZ0)], 'annex_wall')
holes = []
windows(SW_B, [(5.0, 7.5)], holes)
clad(SW_B, AZ1, holes, 'annex_wall')
M.poly([(*SW_B.at(0), AZ1), (*SW_B.at(SW_B.L), AZ1), (*SW_B.at(0), AZ0)], 'annex_wall')
door(SEA, 6.0, 7.0, 'door')
clad(SEA, AZ1, [(6.0, 7.0, FL, FL + 2.25)], 'annex_wall')

# ---- 3. the roofs ------------------------------------------------------------------------------
ue0, ue1 = U0 - O, US + O
ne = [(ue0, V1 + O, ZE), (ue1, V1 + O, ZE), (ue1, VM, RZ), (ue0, VM, RZ)]
sw = [(ue0, V0 - O, ZE), (ue1, V0 - O, ZE), (ue1, VM, RZ), (ue0, VM, RZ)]
M.poly(list(reversed(ne)), 'roof')
M.poly([(x, y, z - 0.04) for x, y, z in ne], 'soffit')
M.poly(sw, 'roof')
M.poly([(x, y, z - 0.04) for x, y, z in reversed(sw)], 'soffit')
wall(Vector((ue1, V1 + O)), Vector((ue0, V1 + O)), ZE - 0.2, ZE, 'trim')       # the fascias
wall(Vector((ue0, V0 - O)), Vector((ue1, V0 - O)), ZE - 0.2, ZE, 'trim')
gable = [(V1 + O, ZE), (VM, RZ), (V0 - O, ZE)]
barge(ue0, gable, -1)
barge(ue1, gable, 1)
M.box(ue0, ue1, VM - 0.16, VM + 0.16, RZ - 0.06, RZ + 0.12, 'trim', skip=('B',))   # the ridge cap
# the annex's lean-to roof, falling away from the hall
za = AZ1 - O * (AZ0 - AZ1) / (U1 - US)
an = [(US, V0 - O, AZ0), (U1 + O, V0 - O, za), (U1 + O, V1 + O, za), (US, V1 + O, AZ0)]
M.poly(an, 'annex_roof')
M.poly([(x, y, z - 0.04) for x, y, z in reversed(an)], 'soffit')
wall(Vector((U1 + O, V0 - O)), Vector((U1 + O, V1 + O)), za - 0.18, za, 'annex_roof')
for v in (V0 - O, V1 + O):    # its sloping edges
    p, q = (US, v), (U1 + O, v)
    if v > 0:
        M.poly([(*q, za - 0.18), (*p, AZ0 - 0.18), (*p, AZ0), (*q, za)], 'annex_roof')
    else:
        M.poly([(*p, AZ0 - 0.18), (*q, za - 0.18), (*q, za), (*p, AZ0)], 'annex_roof')

# ---- 4. the patio: a strip between the building and Riverview Street, whose edge is only 4 m away ---
PU0, PU1, PV = -27.0, 12.0, V1 + 3.0
M.box(PU0, PU1, V1, PV, FL - 0.45, FL - 0.02, 'patio', skip=('B',))
v = V1 + 1.6
for i, u in enumerate((-24.0, -19.0, -14.0, -9.0, 4.0, 9.0)):
    M.box(u - 0.9, u + 0.9, v - 0.38, v + 0.38, FL + 0.7, FL + 0.76, 'table', skip=())
    for dv in (-0.68, 0.68):
        M.box(u - 0.9, u + 0.9, v + dv - 0.14, v + dv + 0.14, FL + 0.4, FL + 0.45, 'table', skip=('B',))
    M.box(u - 0.6, u + 0.6, v - 0.05, v + 0.05, FL - 0.02, FL + 0.7, 'table', skip=('T', 'B'))
    if i % 2 == 0:      # an umbrella over every other table
        M.box(u - 0.04, u + 0.04, v - 0.04, v + 0.04, FL + 0.76, FL + 2.3, 'post', skip=('T', 'B'))
        tip = (u, v, FL + 2.65)
        rim = [(u + 1.2 * math.cos(k * math.pi / 3), v + 1.2 * math.sin(k * math.pi / 3), FL + 2.2) for k in range(6)]
        for k in range(6):
            M.poly([rim[k], rim[(k + 1) % 6], tip], 'umbrella')
            M.poly([rim[(k + 1) % 6], rim[k], (u, v, FL + 2.25)], 'umbrella')
# lamp posts at its corners and a low fence along its street edge, with a gap for the gate
for u in (PU0 + 0.3, PU1 - 0.3, -3.5):
    M.box(u - 0.06, u + 0.06, PV - 0.36, PV - 0.24, FL - 0.02, FL + 3.0, 'post', skip=('T', 'B'))
    M.box(u - 0.18, u + 0.18, PV - 0.48, PV - 0.12, FL + 3.0, FL + 3.35, 'lamp', skip=())
for f0, f1 in ((PU0, -3.0), (-1.0, PU1)):
    M.box(f0, f1, PV - 0.05, PV + 0.05, FL + 0.85, FL + 0.95, 'post', skip=())
    n = max(1, round((f1 - f0) / 3.0))
    for k in range(n + 1):
        u = f0 + (f1 - f0) * k / n
        M.box(u - 0.05, u + 0.05, PV - 0.05, PV + 0.05, FL - 0.02, FL + 0.95, 'post', skip=('T', 'B'))
M.box(PU0 - 0.05, PU0 + 0.05, V1, PV, FL + 0.85, FL + 0.95, 'post', skip=())   # and down its north-west end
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
