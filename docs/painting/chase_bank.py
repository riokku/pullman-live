# Builds the Chase bank on North Grand Avenue, for Pullman Live (decision 0168): its true shape,
# painted in the storybook style and matched to street-level notes.
#
# Its outline is OpenStreetMap's: about 22.4 m by 15.4 m, turned about 31 degrees to the map, its
# south-east end facing North Grand Avenue, its long north-east side on the parking lot and its
# south-west side on the lawn by Northwest Davis Way. Its look follows written notes taken from
# street-level photos (August 2025):
#   - tan-brown brick walls, with grey ribbed metal panels round the entrance;
#   - a dark grey shingled hip roof with two steep, pointed gables facing Grand Avenue, their thick
#     off-white stucco fascias sweeping down and kicking outward at the bottom like upturned wings,
#     and their deep overhangs sheltering the front;
#   - tall gridded glass filling the left-hand gable end; the glass entry doors and a walk-up cash
#     machine with a small blue canopy under the right-hand one;
#   - CHASE in royal-blue capitals on the grey ribbed panel inside the right-hand gable;
#   - punched windows along the sides, a bed of white river rock along the front, parking to the
#     north-east.
# The letters are plain block capitals; the bank's octagon logo is left out.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the building towards North Grand Avenue, v across it towards the parking lot) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I chase_bank.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Chase" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/chase_bank.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'chase_bank'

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
BLUE = (0.02, 0.09, 0.5)            # royal blue
MATS = {  # key: (tile, colour)
    'wall': ('brick', (0.6, 0.4, 0.25)),              # the tan-brown brick walls
    'wainscot': ('brick', (0.52, 0.34, 0.21)),        # the brick foot, a shade darker
    'ribbed': ('siding', (0.55, 0.56, 0.58)),         # the grey ribbed metal panels (ribs upright)
    'stucco': ('stone', (0.9, 0.88, 0.82)),           # the gables' off-white stucco fascias
    'trim': ('trim', (0.78, 0.76, 0.7)),              # the pale sills and eave trim
    'roof': ('shingle', (0.2, 0.2, 0.21)),            # the dark grey shingled roof
    'soffit': ('trim', (0.72, 0.7, 0.66)),            # the undersides of the overhangs
    'frame': ('iron', (0.18, 0.18, 0.2)),
    'door': ('iron', (0.3, 0.3, 0.32)),
    'atm': ('iron', (0.06, 0.06, 0.08)),              # the cash machine's dark panel
    'atm_canopy': ('trim', BLUE),                     # its small blue canopy
    'coping': ('trim', (0.78, 0.76, 0.7)),
    'step': ('stone', (0.6, 0.59, 0.55)),
    'rock': ('stone', (0.88, 0.88, 0.85)),            # the white river rock bed
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'screen': ('lamp', (0.5, 0.75, 1.0)),
    'chase_lit': ('lamp', (0.05, 0.2, 0.75)),         # CHASE in royal blue, lit after dark
    'letters_lit': ('lamp', (1.0, 1.0, 0.96)),        # white letters on the cash machine, lit after dark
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
CU, SU = 0.857, -0.518    # u runs along the building towards North Grand Avenue, v across it to the lot


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -11.2, 11.2      # the north-west end and the south-east end, facing North Grand Avenue
V0, V1 = -7.7, 7.7        # the south-west side, on the lawn, and the north-east side, on the lot
FL = max(ground_l(u, v) for u in (U0, 0, U1) for v in (V0, V1)) + 0.12   # the floor
WS = FL + 0.5             # the foot's top
WT = FL + 3.0             # the walls' top, under the eaves
EZ = FL + 3.3             # the hip roof's eaves
OV = 0.7                  # how far they overhang
PITCH = math.radians(27)
GU = U1 + 1.8             # how far the two front gables reach out over the front
GZ = FL + 2.9             # the foot of their sloping edges
AZ = FL + 8.4             # their pointed tops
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
SW = Side((U0, V0), (U1, V0))        # on the lawn by Northwest Davis Way
SE = Side((U1, V0), (U1, V1))        # the front, facing North Grand Avenue (s = 0 at its left)
NE = Side((U1, V1), (U0, V1))        # on the parking lot
NW = Side((U0, V1), (U0, V0))        # the north-west end
VM = 0.0                             # where the two gables meet, over the middle of the front
HW = (V1 - V0) / 4 + OV / 2          # each gable's half-width at its foot
GC = ((V0 - OV + VM) / 2, (VM + V1 + OV) / 2)   # the two gables' middles


def gable_z(v, c):
    """The height of a gable's sloping edge above v (c is its middle)."""
    return AZ - (AZ - GZ) * min(abs(v - c) / HW, 1.0)


# the front: the left gable end filled with tall gridded glass, right up into its point; the right
# half brick round grey ribbed panels, with the doors and the cash machine
sL = VM - V0                          # the left half's width along the front
DOORS = (sL + 1.9, sL + 4.1)
ATM = (sL + 5.6, sL + 6.6)
clad(SE, WT, [(0.35, sL - 0.25, FL + 0.35, WT), (DOORS[0], DOORS[1], FL, FL + 2.25),
              (DOORS[0], DOORS[1], FL + 2.4, WT - 0.1)])
glass_wall(SE, 0.35, sL - 0.25, FL + 0.35, WT, step=1.2)
for z in (FL + 1.2, FL + 2.1):        # the grid's transoms
    a, b = SE.at(0.35, 0.02), SE.at(sL - 0.25, 0.02)
    M.quad((*a, z - 0.04), (*b, z - 0.04), (*b, z + 0.04), (*a, z + 0.04), 'frame')
# the glass in the left gable's point, a grid of panes
c = GC[0]
for k in range(6):
    v0_, v1_ = V0 + 0.35 + k * (sL - 0.6) / 6, V0 + 0.35 + (k + 1) * (sL - 0.6) / 6
    z0_, z1_ = gable_z(v0_, c) - 0.35, gable_z(v1_, c) - 0.35
    vm_ = (v0_ + v1_) / 2
    zm_ = gable_z(vm_, c) - 0.35 if abs(vm_ - c) > 1e-6 else AZ - 0.35
    pts = [(U1 - 0.06, v0_, WT), (U1 - 0.06, v1_, WT), (U1 - 0.06, v1_, z1_), (U1 - 0.06, v0_, z0_)]
    if v0_ < c < v1_:
        pts = [(U1 - 0.06, v0_, WT), (U1 - 0.06, v1_, WT), (U1 - 0.06, v1_, z1_), (U1 - 0.06, c, AZ - 0.35), (U1 - 0.06, v0_, z0_)]
    M.poly(pts, 'glass')
    M.box(U1 - 0.05, U1, v1_ - 0.04, v1_ + 0.04, WT, max(z1_, WT + 0.05), 'frame', skip=('B',))
for z in (WT + 1.2, WT + 2.4, WT + 3.6):   # its transoms, as far as they fit
    vs = [v for v in (V0 + 0.35 + k * 0.05 for k in range(int((sL - 0.6) / 0.05) + 1)) if gable_z(v, c) - 0.35 > z + 0.05]
    if vs:
        M.quad((U1, vs[0], z - 0.04), (U1, vs[-1], z - 0.04), (U1, vs[-1], z + 0.04), (U1, vs[0], z + 0.04), 'frame')
M.quad((U1, V0, WT - 0.05), (U1, VM, WT - 0.05), (U1, VM, WT + 0.05), (U1, V0, WT + 0.05), 'frame')

# the right half: the glass doors in the middle of a grey ribbed panel, the cash machine to their right
door(SE, *DOORS, 'glass', glazed=True)
glass_wall(SE, DOORS[0], DOORS[1], FL + 2.4, WT - 0.1, step=1.1)
# the grey ribbed metal round the entrance, a touch proud of the brick
for a0, a1 in ((sL + 0.9, DOORS[0]), (DOORS[1], ATM[0] - 0.3)):
    a, b = SE.at(a0, 0.03), SE.at(a1, 0.03)
    M.quad((*a, WS), (*b, WS), (*b, WT), (*a, WT), 'ribbed')
a, b = SE.at(sL + 0.9, 0.03), SE.at(ATM[0] - 0.3, 0.03)
M.quad((*a, FL + 2.25), (*b, FL + 2.25), (*b, FL + 2.4), (*a, FL + 2.4), 'ribbed')
# the walk-up cash machine: a dark panel with its screen and CHASE in white, under a small blue canopy
a, b = SE.at(ATM[0], 0.04), SE.at(ATM[1], 0.04)
M.quad((*a, FL + 0.6), (*b, FL + 0.6), (*b, FL + 2.3), (*a, FL + 2.3), 'atm')
a, b = SE.at(ATM[0] + 0.25, 0.05), SE.at(ATM[1] - 0.25, 0.05)
M.quad((*a, FL + 1.25), (*b, FL + 1.25), (*b, FL + 1.6), (*a, FL + 1.6), 'screen')
letters(SE, (ATM[0] + ATM[1]) / 2, 0.05, FL + 2.0, 'CHASE', 0.022, 'letters_lit')
p0, p1, q0, q1 = SE.at(ATM[0] - 0.2), SE.at(ATM[1] + 0.2), SE.at(ATM[0] - 0.2, 0.8), SE.at(ATM[1] + 0.2, 0.8)
M.quad((*p0, FL + 2.6), (*q0, FL + 2.45), (*q1, FL + 2.45), (*p1, FL + 2.6), 'atm_canopy')
M.quad((*p1, FL + 2.5), (*q1, FL + 2.35), (*q0, FL + 2.35), (*p0, FL + 2.5), 'atm_canopy')
M.quad((*q0, FL + 2.35), (*q1, FL + 2.35), (*q1, FL + 2.45), (*q0, FL + 2.45), 'atm_canopy')
# the right gable's point: a grey ribbed panel with CHASE in royal blue
c = GC[1]
M.poly([(U1, VM, WT), (U1, V1, WT), (U1, V1, gable_z(V1, c)), (U1, c, AZ), (U1, VM, gable_z(VM, c))], 'ribbed')
letters(SE, sL + (c - VM), 0.05, WT + 1.6, 'CHASE', 0.1, 'chase_lit')

# the sides and the back: brick with punched windows, and the side door on the lot
holes = []
windows(NE, [(1.5, 4.5), (5.5, 8.5), (13.5, 16.5)], holes, FL + 0.8, FL + 2.5)
door(NE, 18.4, 20.0, 'glass', glazed=True)
holes.append((18.4, 20.0, FL, FL + 2.25))
clad(NE, WT, holes)
holes = []
windows(SW, [(2.0, 5.0), (6.5, 9.5), (12.9, 15.9), (17.4, 20.4)], holes, FL + 0.8, FL + 2.5)
clad(SW, WT, holes)
holes = []
door(NW, 4.0, 5.1, 'door')
holes.append((4.0, 5.1, FL, FL + 2.25))
windows(NW, [(8.5, 12.0)], holes, FL + 1.2, FL + 2.5)
clad(NW, WT, holes)

# ---- 3. the hip roof, the two pointed front gables and their winged fascias -------------------
E0, E1, F0, F1 = U0 - OV, U1 + OV, V0 - OV, V1 + OV
RH = (F1 - F0) / 2 * math.tan(PITCH)
RZ = EZ + RH                              # the ridge
R0, R1 = E0 + (F1 - F0) / 2, E1 - (F1 - F0) / 2
ring = [(E0, F0), (E1, F0), (E1, F1), (E0, F1)]
M.poly([(E1, F0, EZ), (E1, F1, EZ), (R1, 0, RZ)], 'roof')                 # the hips at the ends
M.poly([(E0, F1, EZ), (E0, F0, EZ), (R0, 0, RZ)], 'roof')
M.poly([(E0, F0, EZ), (E1, F0, EZ), (R1, 0, RZ), (R0, 0, RZ)], 'roof')    # the long slopes
M.poly([(E1, F1, EZ), (E0, F1, EZ), (R0, 0, RZ), (R1, 0, RZ)], 'roof')
M.poly([(E0, F0, EZ - 0.02), (E0, F1, EZ - 0.02), (E1, F1, EZ - 0.02), (E1, F0, EZ - 0.02)], 'soffit')
for k in range(4):                        # a pale trim along the eaves
    a, b = ring[k], ring[(k + 1) % 4]
    d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
    n = Vector((d.y, -d.x)) * 0.02
    M.quad((a[0] + n.x, a[1] + n.y, EZ - 0.18), (b[0] + n.x, b[1] + n.y, EZ - 0.18), (b[0] + n.x, b[1] + n.y, EZ + 0.02), (a[0] + n.x, a[1] + n.y, EZ + 0.02), 'trim')

UB = U1 - 6.0                             # how far back the gables run into the hip roof
KICK = 1.1                                # how far their fascias kick out at the bottom
BW, BT = 0.6, 0.35                        # the fascias' depth and thickness
for gi, c in enumerate(GC):
    lo, hi = c - HW, c + HW
    for (va, za), (vb, zb) in (((lo, GZ), (c, AZ)), ((c, AZ), (hi, GZ))):   # the two slopes
        up = [(GU, va, za), (GU, vb, zb), (UB, vb, zb), (UB, va, za)]
        M.poly(up if va < vb else up, 'roof')
        dn = [(GU, va, za - 0.15), (UB, va, za - 0.15), (UB, vb, zb - 0.15), (GU, vb, zb - 0.15)]
        M.poly(dn, 'soffit')
    # the off-white fascia: up one slope to the point and down the other, kicking outward at the
    # outer foot (where the gables meet in the middle they simply meet)
    prof = [(c, AZ)]
    k_out = lo if gi == 0 else hi
    k_in = hi if gi == 0 else lo
    sg = -1 if gi == 0 else 1
    side_out = [(c + sg * HW * f, AZ - (AZ - GZ) * f) for f in (0.33, 0.66, 1.0)] + \
               [(k_out + sg * KICK * 0.55, GZ - 0.05), (k_out + sg * KICK, GZ + 0.3)]
    side_in = [(c - sg * HW, GZ)]
    for pts in (side_out, side_in):
        line = [(c, AZ)] + pts
        for (va, za), (vb, zb) in zip(line, line[1:]):
            # its front face, top and underside
            fr = [(GU + BT, va, za - BW), (GU + BT, vb, zb - BW), (GU + BT, vb, zb), (GU + BT, va, za)]
            M.poly(fr if vb > va else [fr[1], fr[0], fr[3], fr[2]], 'stucco')
            tp = [(GU + BT, va, za), (GU + BT, vb, zb), (GU, vb, zb), (GU, va, za)]
            M.poly(tp if vb > va else [tp[1], tp[0], tp[3], tp[2]], 'stucco')
            bt = [(GU, va, za - BW), (GU, vb, zb - BW), (GU + BT, vb, zb - BW), (GU + BT, va, za - BW)]
            M.poly(bt if vb > va else [bt[1], bt[0], bt[3], bt[2]], 'stucco')
        ve, ze = line[-1]                 # the end of the fascia
        dirn = sg if pts is side_out else -sg
        cap = [(GU, ve, ze - BW), (GU + BT, ve, ze - BW), (GU + BT, ve, ze), (GU, ve, ze)]
        M.poly(cap if dirn < 0 else cap[::-1], 'stucco')
    # the gable's back end, where it rises out of the hip roof
    M.poly([(UB, hi, GZ), (UB, lo, GZ), (UB, c, AZ)], 'ribbed')
# the walk and step in front of the doors, the step by the side door, and the white rock bed
M.box(U1, U1 + 2.6, VM + 1.4, VM + 5.0, ZB, FL - 0.02, 'step', skip=('B', 'W'))
M.box(U1 - 20.6, U1 - 17.8, V1, V1 + 1.8, ZB, FL - 0.02, 'step', skip=('B', 'S'))
rr = random.Random(8)
for k in range(16):
    v0_, v1_ = V0 + k * (VM + 1.2 - V0) / 16, V0 + (k + 1) * (VM + 1.2 - V0) / 16
    for u0_, u1_ in ((U1, U1 + 0.35), (U1 + 0.35, U1 + 0.7)):   # a narrow bed tight to the wall
        pts = [(u0_, v0_), (u1_, v0_), (u1_, v1_), (u0_, v1_)]
        M.poly([(x, y, FL - 0.07 + rr.uniform(0, 0.05)) for x, y in pts], 'rock')
    M.box(U1, U1 + 0.72, v0_, v1_, ZB, FL - 0.08, 'step', skip=('B', 'W', 'T'))
for v in (VM + 1.6, VM + 4.8):            # lamps either side of the doors
    M.box(U1 + 0.02, U1 + 0.2, v - 0.1, v + 0.1, FL + 2.3, FL + 2.55, 'lamp', skip=())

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
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4), 'shingle': (2.4, 2.4),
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
