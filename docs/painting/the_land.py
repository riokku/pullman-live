# Builds The Land, the bar on Northeast Merman Drive, for Pullman Live (decision 0164): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 25 m by 19 m, turned about 35 degrees to the map, its front
# end facing Merman Drive and its parking lot along the north-east side. Its look follows street-level
# notes taken by hand from Street View pictures of July 2025 (decision 0164):
#   - tan split-face concrete block walls, with block pilasters dividing the front;
#   - a flat roof inside a deep mansard band of blue-grey shingle siding, with small black gooseneck
#     lamps over it;
#   - small dark punched windows and one grey steel door on the Merman Drive side, with the address
#     above it and a ramp with steel handrails along the front; no sign on the building;
#   - the pole sign by the sidewalk: THE in small gold capitals stacked upright and LAND in marquee
#     bulb letters on a black box, over a white reader board reading OPEN DAILY AT 1100.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# it towards Merman Drive, v across it towards the parking lot) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I the_land.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "The Land" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/the_land.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'the_land'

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
    'wall': ('stone', (0.58, 0.47, 0.31)),              # the tan split-face concrete block
    'pilaster': ('stone', (0.54, 0.44, 0.3)),         # the block pilasters dividing the front
    'wainscot': ('stone', (0.48, 0.4, 0.28)),        # the lowest courses
    'trim': ('trim', (0.36, 0.31, 0.23)),             # a darker course over them
    'mansard': ('shingle', (0.22, 0.26, 0.3)),        # the deep band of blue-grey shingle siding
    'soffit': ('trim', (0.55, 0.53, 0.5)),
    'coping': ('trim', (0.3, 0.31, 0.32)),            # the band's edges and the parapet's coping
    'parapet': ('stone', (0.5, 0.49, 0.46)),
    'roof': ('flat_roof', (0.8, 0.8, 0.78)),          # the white flat roof
    'seam': ('flat_roof', (0.6, 0.6, 0.58)),
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.05, 0.05, 0.05)),            # the dark window frames
    'door': ('iron', (0.42, 0.43, 0.44)),             # the grey steel doors
    'addr': ('trim', (0.62, 0.55, 0.42)),             # the faint address numbers
    'rail': ('iron', (0.04, 0.04, 0.04)),             # the handrails and the gooseneck lamps
    'step': ('stone', (0.6, 0.59, 0.55)),             # the concrete ramp
    'signbox': ('iron', (0.02, 0.02, 0.02)),          # the pole sign's black box and pole
    'reader': ('trim', (0.9, 0.9, 0.88)),             # its white reader board
    'ink': ('trim', (0.02, 0.02, 0.02)),              # the reader board's black letters
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'letters_lit': ('lamp', (1.0, 0.8, 0.35)),        # THE in gold, lit after dark
    'bulbs': ('lamp', (1.0, 0.6, 0.15)),              # LAND's gold-orange marquee bulbs
    'glass': ('glass', (0.03, 0.08, 0.1)),            # small dark windows
    'glass_dark': ('glass', (0.02, 0.05, 0.06)),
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
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    '2': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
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
CU, SU = 0.571, -0.821    # u runs along the building towards Merman Drive, v across it to the north-east


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -10.06, 15.14    # the back, at the north-west end, and the front, facing Merman Drive
V0, V1 = -9.8, 9.18       # the south-west side, towards Tin Tan Tacos, and the north-east side, on the lot
FL = max(ground_l(U1, v) for v in (V0, 0, V1)) + 0.12   # the floor, at the front
WS = FL + 0.45            # the foot's top
RF = FL + 4.1             # the flat roof
PZ = FL + 4.6             # the parapet's top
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
SW = Side((U0, V0), (U1, V0))        # towards Tin Tan Tacos
FRONT = Side((U1, V0), (U1, V1))     # facing Merman Drive
NE = Side((U1, V1), (U0, V1))        # on the parking lot
BACK = Side((U0, V1), (U0, V0))      # the north-west end
MZ0 = FL + 3.1            # the foot of the mansard band round the top
MO = 0.55                 # how far the band stands out at its foot
# Merman Drive: block pilasters dividing the front into bays, a small dark punched window in each,
# and one grey steel door with faint address numbers above it
NB = 6
bay = FRONT.L / NB
holes = []
for k in range(NB):
    c = bay * (k + 0.5)
    if k == 4:
        door(FRONT, c - 0.5, c + 0.5, 'door')
        holes.append((c - 0.5, c + 0.5, FL, FL + 2.25))
        letters(FRONT, c, 0.012, FL + 2.55, '1525', 0.03, 'addr')
    else:
        windows(FRONT, [(c - 0.45, c + 0.45)], holes, FL + 1.4, FL + 2.2)
clad(FRONT, MZ0 + 0.1, holes)
for k in range(NB + 1):
    pier(FRONT, min(max(bay * k, 0.25), FRONT.L - 0.25), 0.5, 0.14, ZB, MZ0, 'pilaster')
# the ramp up to the door along the front, with steel handrails
DS = bay * 4.5            # the door's middle
RW = 1.4                  # the ramp's width
LZ = FL - 0.02            # the landing, at the floor
L0, L1 = DS - 0.9, DS + 0.9
R0 = L0 - 5.5             # the ramp's foot
RZ0 = ground_l(U1 + RW / 2, V0 + R0) + 0.03


def deck(s0, s1, z0, z1):
    a, b, c, d = FRONT.at(s0, 0), FRONT.at(s1, 0), FRONT.at(s1, RW), FRONT.at(s0, RW)
    M.quad((*a, z0), (*d, z0), (*c, z1), (*b, z1), 'step')
    wall(d, c, ZB, max(z0, z1), 'step')


deck(L0, L1, LZ, LZ)
wall(FRONT.at(L1, RW), FRONT.at(L1, 0), ZB, LZ, 'step')
deck(R0, L0, RZ0, LZ)
for o in (RW - 0.06,):
    for s0, s1, z0, z1 in ((R0, L0, RZ0, LZ), (L0, L1, LZ, LZ)):
        a, b = FRONT.at(s0, o), FRONT.at(s1, o)
        M.quad((*a, z0 + 0.86), (*b, z1 + 0.86), (*b, z1 + 0.92), (*a, z0 + 0.92), 'rail')
        M.quad((*b, z1 + 0.86), (*a, z0 + 0.86), (*a, z0 + 0.92), (*b, z1 + 0.92), 'rail')
    for s in (R0 + 0.05, R0 + 2.0, R0 + 3.8, L0, L1 - 0.05):
        p = FRONT.at(s, o)
        z = RZ0 + (LZ - RZ0) * min(max((s - R0) / (L0 - R0), 0), 1)
        M.box(p.x - 0.03, p.x + 0.03, p.y - 0.03, p.y + 0.03, z - 0.05, z + 0.92, 'rail', skip=('B',))
# the parking side, the side towards Tin Tan Tacos and the back: small punched windows, steel doors
holes = []
windows(NE, [(2.5, 3.4), (6.5, 7.4), (15.5, 16.4), (19.5, 20.4)], holes, FL + 1.4, FL + 2.2)
door(NE, 11.0, 12.0, 'door')
holes.append((11.0, 12.0, FL, FL + 2.25))
clad(NE, MZ0 + 0.1, holes)
holes = []
windows(SW, [(8.5, 9.4), (14.5, 15.4), (19.5, 20.4)], holes, FL + 1.4, FL + 2.2)
clad(SW, MZ0 + 0.1, holes)
door(BACK, 13.0, 14.0, 'door')
clad(BACK, MZ0 + 0.1, [(13.0, 14.0, FL, FL + 2.25)])

# ---- 3. the deep mansard band of blue-grey shingles all round the top, with gooseneck lamps over it ----
ring = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
out_ring = [(U0 - MO, V0 - MO), (U1 + MO, V0 - MO), (U1 + MO, V1 + MO), (U0 - MO, V1 + MO)]
for k in range(4):
    a, b = ring[k], ring[(k + 1) % 4]
    A, B = out_ring[k], out_ring[(k + 1) % 4]
    M.quad((*A, MZ0), (*B, MZ0), (*b, PZ), (*a, PZ), 'mansard')
    M.quad((*a, MZ0), (*b, MZ0), (*B, MZ0), (*A, MZ0), 'soffit')
    M.quad((*A, MZ0 - 0.1), (*B, MZ0 - 0.1), (*B, MZ0), (*A, MZ0), 'coping')
for side, ss in ((FRONT, [bay * (k + 0.5) for k in range(NB)]), (NE, [2.95, 6.95, 11.5, 15.95, 19.95])):
    for s in ss:                                   # little black goosenecks reaching out over the band
        p, q = side.at(s, -0.05), side.at(s, MO + 0.35)
        lo, hi = Vector((min(p.x, q.x), min(p.y, q.y))), Vector((max(p.x, q.x), max(p.y, q.y)))
        w = Vector((0.03, 0.03))
        M.box(p.x - 0.03, p.x + 0.03, p.y - 0.03, p.y + 0.03, PZ - 0.05, PZ + 0.45, 'rail', skip=('B',))
        M.box(lo.x - 0.03, hi.x + 0.03, lo.y - 0.03, hi.y + 0.03, PZ + 0.39, PZ + 0.45, 'rail', skip=())
        M.box(q.x - 0.1, q.x + 0.1, q.y - 0.1, q.y + 0.1, PZ + 0.25, PZ + 0.39, 'lamp', skip=())

# ---- 3b. the pole sign by the Merman Drive sidewalk --------------------------------------------------
PU, PV = U1 + 10.5, V0 + 2.5
gz = ground_l(PU, PV)
M.box(PU - 0.11, PU + 0.11, PV - 0.11, PV + 0.11, gz - 0.5, gz + 4.4, 'signbox', skip=('B',))   # one black steel pole
SZ0, SZ1 = gz + 3.0, gz + 4.5        # the black box
HW, HD = 1.45, 0.2
M.box(PU - HD, PU + HD, PV - HW, PV + HW, SZ0, SZ1, 'signbox', skip=())
RZ1 = SZ0 - 0.08                     # the white reader board under it
M.box(PU - 0.14, PU + 0.14, PV - HW + 0.05, PV + HW - 0.05, RZ1 - 0.62, RZ1, 'reader', skip=())


def bulbs(side, s_mid, out, z_mid, text, U, mat):
    """Marquee letters, each pixel a little light bulb."""
    st = s_mid - U * (6 * len(text) - 1) / 2
    for ch in text:
        for r, line in enumerate(FONT[ch]):
            for c, x in enumerate(line):
                if x == 'X':
                    s = st + (c + 0.5) * U
                    z = z_mid + (3 - r) * U
                    a, b = side.at(s - 0.36 * U, out), side.at(s + 0.36 * U, out)
                    M.quad((*a, z - 0.36 * U), (*b, z - 0.36 * U), (*b, z + 0.36 * U), (*a, z + 0.36 * U), mat)
        st += 6 * U


for face in (1, -1):
    if face > 0:
        side = Side((PU + HD, PV - HW), (PU + HD, PV + HW))
        rside = Side((PU + 0.14, PV - HW), (PU + 0.14, PV + HW))
    else:
        side = Side((PU - HD, PV + HW), (PU - HD, PV - HW))
        rside = Side((PU - 0.14, PV + HW), (PU - 0.14, PV - HW))
    for k, ch in enumerate('THE'):              # THE in small gold capitals stacked upright on the left
        letters(side, 0.42, 0.01, SZ1 - 0.32 - k * 0.36, ch, 0.04, 'letters_lit')
    bulbs(side, 1.75, 0.01, (SZ0 + SZ1) / 2, 'LAND', 0.09, 'bulbs')
    letters(rside, HW, 0.01, RZ1 - 0.31, 'OPEN DAILY AT 1100', 0.021, 'ink')

# ---- 4. the white flat roof, in two parts, inside the mansard band ---------------------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
M.box(3.0, 3.3, V0 + IN, V1 - IN, RF, RF + 0.12, 'seam', skip=('B',))   # where its two parts meet
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')
for u, v, w, d, h in ((-5.0, 4.0, 2.0, 1.6, 1.0), (-1.0, -2.0, 1.6, 1.6, 0.8), (0.0, 4.5, 1.2, 1.2, 0.6), (8.0, 1.0, 1.4, 1.4, 0.7)):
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
        'flat_roof': (6.0, 6.0), 'shingle': (2.4, 2.4), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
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
