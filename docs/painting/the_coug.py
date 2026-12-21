# Builds The Coug, the bar on NE Colorado Street at B Street, for Pullman Live (decision 0149): its
# true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 15.5 m along Colorado Street by 10 m deep, on ground that
# rises 3 m from the street to the back. Its look follows written notes taken from street-level
# photos (July 2025):
#   - a Tudor-style cottage: red-brown brick on the ground floor, the gables above in cream stucco
#     with dark brown half-timbering, upright posts and curved braces;
#   - a steep grey shingle roof with two large gables facing the street and a small gabled dormer
#     between them, and a brick chimney at the back;
#   - the door in the middle under the left-hand gable, with a small round-arched window either
#     side and 900 on the timber beam over it; larger dark-framed windows along the ground floor,
#     with neon beer signs and a round orange sticker; small multi-pane windows in each gable;
#   - no sign board: THE COUG is lettered in white on the glass door;
#   - a raised brick patio along the street with brick piers, black iron railings and high-top
#     tables, and brick steps with a concrete-capped wall at its west end.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# Colorado Street towards the east, v back from it) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I the_coug.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "The Coug" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/the_coug.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'the_coug'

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
WHITE = (0.82, 0.8, 0.74)
MATS = {  # key: (tile, colour)
    'wall': ('brick', (0.42, 0.15, 0.08)),            # the red-brown brick ground floor
    'wainscot': ('brick', (0.36, 0.13, 0.07)),        # its foot, a shade darker
    'stucco': ('stone', (0.86, 0.8, 0.64)),           # the cream stucco in the gables
    'timber': ('wood', (0.16, 0.08, 0.04)),           # the dark brown half-timbering
    'trim': ('trim', (0.2, 0.11, 0.06)),              # the dark fascias and barge boards
    'coping': ('trim', (0.74, 0.72, 0.66)),           # the concrete caps and sills
    'roof': ('slate', (0.26, 0.26, 0.28)),            # the grey shingle roof
    'soffit': ('wood', (0.45, 0.36, 0.26)),
    'frame': ('iron', (0.06, 0.06, 0.06)),            # the dark window frames
    'door': ('siding', (0.08, 0.08, 0.09)),           # the back door
    'patio': ('brick', (0.42, 0.15, 0.08)),           # the raised brick patio, its piers and steps
    'paving': ('stone', (0.55, 0.5, 0.45)),           # the patio's floor
    'iron': ('iron', (0.04, 0.04, 0.04)),             # the black iron railings
    'table': ('iron', (0.1, 0.1, 0.1)),               # the high-top tables
    'tabletop': ('wood', (0.4, 0.26, 0.14)),
    'sticker': ('trim', (0.9, 0.38, 0.04)),           # the round orange sticker
    'neon_red': ('lamp', (1.0, 0.15, 0.1)),           # the neon beer signs, lit
    'neon_blue': ('lamp', (0.25, 0.5, 1.0)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # THE COUG on the door, lit after dark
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
    '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '...X.', '.XX..'],
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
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
CU, SU = 0.9958, -0.0917    # u runs along Colorado Street towards the east, v back from it towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -7.65, 7.65      # the west and east ends
V0, V1 = -4.9, 4.9        # the front on Colorado Street and the back
FL = ground_l(0, 0) + 0.1  # the floor, set into the slope: the ground rises 3 m from the front to the back
WS = FL + 0.45            # the foot's top
EZ = FL + 3.0             # the eaves
RZ = EZ + 4.2             # the main ridge, along the building: a steep roof
O = 0.45                  # how far the roofs overhang
KM = (RZ - EZ) / V1       # the main roof's pitch
ZE = EZ - O * KM          # its eave edge
GC = (-3.8, 3.8)          # the two gables facing the street
GW = 3.0                  # their half-width
CZ = EZ + 3.6             # their ridges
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
FRONT = Side((U0, V0), (U1, V0))     # on Colorado Street, west to east
EAST = Side((U1, V0), (U1, V1))      # against Insomnia Cookies
BACK = Side((U1, V1), (U0, V1))
WEST = Side((U0, V1), (U0, V0))      # on B Street
# the front: the door under the left gable with an arched window either side, larger windows
# under the right gable and between the gables, and the gables above in stucco and half-timber
DS = GC[0] - U0                       # the door's middle, along the front
holes = []
windows(FRONT, [(0.6, 1.9), (6.4, 8.6), (9.3, 11.1), (11.9, 13.7)], holes, FL + 0.9, FL + 2.4)
for s0_ in (DS - 1.45, DS + 0.75):    # the small round-arched windows: a pane and a round head
    w = 0.7
    holes.append((s0_, s0_ + w, FL + 1.0, FL + 2.05))
    glass_wall(FRONT, s0_, s0_ + w, FL + 1.0, FL + 2.05, step=1.0)
    M.poly([(*FRONT.at(s0_ + w / 2 - w / 2 * math.cos(math.pi * k / 6), 0.01), FL + 2.05 + w / 2 * math.sin(math.pi * k / 6))
            for k in range(7)], 'glass')
door(FRONT, DS - 0.55, DS + 0.55, 'glass', glazed=True)
holes.append((DS - 0.55, DS + 0.55, FL, FL + 2.25))
letters(FRONT, DS, 0.01, FL + 1.85, 'THE COUG', 0.022, 'letters_lit')
clad(FRONT, EZ, holes)
# neon beer signs in the windows and a round orange sticker in the left one
for s_, mat in ((7.0, 'neon_red'), (8.0, 'neon_blue'), (10.2, 'neon_red'), (12.8, 'neon_blue')):
    a, b = FRONT.at(s_ - 0.3, -0.03), FRONT.at(s_ + 0.3, -0.03)
    M.quad((*a, FL + 1.55), (*b, FL + 1.55), (*b, FL + 1.85), (*a, FL + 1.85), mat)
M.poly([(*FRONT.at(1.25 + 0.15 * math.cos(2 * math.pi * k / 8), -0.03), FL + 1.3 + 0.15 * math.sin(2 * math.pi * k / 8)) for k in range(8)], 'sticker')


def timber_strip(side, pts, w=0.16, out=0.03):
    """A dark timber along a line of (s, z) points on a face, w wide."""
    for (sa, za), (sb, zb) in zip(pts, pts[1:]):
        d = Vector((sb - sa, zb - za)).normalized()
        n = Vector((-d.y, d.x)) * (w / 2)
        q = [(sa - n.x, za - n.y), (sb - n.x, zb - n.y), (sb + n.x, zb + n.y), (sa + n.x, za + n.y)]
        M.poly([(*side.at(sq, out), zq) for sq, zq in q], 'timber')


def gable_face(side, sc, half, z0, z1, window=True):
    """A stucco gable on a face, centred at sc, half wide at z0 and peaking at z1, with its
    half-timbering (a beam along its foot, upright posts, curved braces) and a small window."""
    M.poly([(*side.at(sc - half), z0), (*side.at(sc + half), z0), (*side.at(sc), z1)], 'stucco')
    top = lambda s_: z1 - (z1 - z0) * abs(s_ - sc) / half
    timber_strip(side, [(sc - half + 0.1, z0 + 0.1), (sc + half - 0.1, z0 + 0.1)], w=0.2)
    wz = (z0 + 0.55, z0 + 1.45)
    for ds in (-0.85, 0.85, -0.5 * half - 0.9, 0.5 * half + 0.9):
        if abs(ds) < half - 0.3 and top(sc + ds) > z0 + 0.4:
            timber_strip(side, [(sc + ds, z0 + 0.2), (sc + ds, top(sc + ds) - 0.05)])
    timber_strip(side, [(sc, wz[1] + 0.1 if window else z0 + 0.2), (sc, z1 - 0.1)])
    for sg in (-1, 1):                 # the curved braces, from the outer posts up towards the middle
        p0 = sc + sg * (0.5 * half + 0.9)
        if abs(p0 - sc) < half - 0.3:
            arc = [(p0 - sg * 0.9 * (1 - math.cos(math.pi / 2 * k / 4)), z0 + 0.2 + 0.9 * math.sin(math.pi / 2 * k / 4)) for k in range(5)]
            timber_strip(side, arc, w=0.13)
    if window:                         # the small multi-pane window, with its glazing bars
        a, b = side.at(sc - 0.5, 0.02), side.at(sc + 0.5, 0.02)
        M.quad((*a, wz[0]), (*b, wz[0]), (*b, wz[1]), (*a, wz[1]), lit())
        for k in range(1, 3):
            p_, q_ = side.at(sc - 0.5 + k / 3 - 0.02, 0.03), side.at(sc - 0.5 + k / 3 + 0.02, 0.03)
            M.quad((*p_, wz[0]), (*q_, wz[0]), (*q_, wz[1]), (*p_, wz[1]), 'frame')
        zm = (wz[0] + wz[1]) / 2
        M.quad((*side.at(sc - 0.5, 0.03), zm - 0.02), (*side.at(sc + 0.5, 0.03), zm - 0.02), (*side.at(sc + 0.5, 0.03), zm + 0.02), (*side.at(sc - 0.5, 0.03), zm + 0.02), 'frame')
        timber_strip(side, [(sc - 0.62, wz[0] - 0.06), (sc + 0.62, wz[0] - 0.06)], w=0.12)


for uc in GC:     # the two street gables over the eaves
    gable_face(FRONT, uc - U0, GW, EZ, CZ)
letters(FRONT, DS, 0.04, EZ + 0.1, '900', 0.02, 'coping')
# the west end on B Street: windows, the side door and the gable
holes = []
windows(WEST, [(2.0, 3.6), (6.2, 7.8)], holes, FL + 0.9, FL + 2.1)
clad(WEST, EZ, holes)
gable_face(WEST, WEST.L / 2, WEST.L / 2, EZ, RZ, window=True)
# the back, set into the slope, and the east end against the cookie shop
holes = []
windows(BACK, [(3.0, 4.4), (10.5, 11.9)], holes, FL + 1.2, FL + 2.1)
door(BACK, 7.0, 8.0, 'door')
holes.append((7.0, 8.0, FL, FL + 2.25))
clad(BACK, EZ, holes)
clad(EAST, EZ, [])
gable_face(EAST, EAST.L / 2, EAST.L / 2, EZ, RZ, window=False)

# ---- 3. the roofs: the main gable roof and the two gables facing the street ---------------------
ue0, ue1 = U0 - O, U1 + O
front = [(ue0, V0 - O, ZE), (ue1, V0 - O, ZE), (ue1, 0, RZ), (ue0, 0, RZ)]
back = [(ue1, V1 + O, ZE), (ue0, V1 + O, ZE), (ue0, 0, RZ), (ue1, 0, RZ)]
for r in (front, back):
    M.poly(r, 'roof')
    M.poly([(x, y, z - 0.04) for x, y, z in reversed(r)], 'soffit')
wall(Vector((ue0, V0 - O)), Vector((ue1, V0 - O)), ZE - 0.18, ZE, 'trim')     # the white fascias
wall(Vector((ue1, V1 + O)), Vector((ue0, V1 + O)), ZE - 0.18, ZE, 'trim')
gable = [(V1 + O, ZE), (0, RZ), (V0 - O, ZE)]
barge(ue0, gable, -1)
barge(ue1, gable, 1)
M.box(ue0, ue1, -0.13, 0.13, RZ - 0.05, RZ + 0.1, 'roof', skip=('B',))      # the ridge cap
VR = -(RZ - CZ) / KM      # where the gables' ridges meet the main roof
for uc in GC:
    A, B = (uc, V0 - O, CZ), (uc, VR, CZ)
    for sg in (-1, 1):
        C = (uc + sg * (GW + O), V0 - O, ZE)
        tri = [A, C, B] if sg > 0 else [A, B, C]
        M.poly(tri, 'roof')
        M.poly([(x, y, z - 0.04) for x, y, z in reversed(tri)], 'soffit')
        # the white barge board along its front edge
        a, c = Vector(A), Vector(C)
        M.poly(([(a.x, a.y, a.z - 0.2), (c.x, c.y, c.z - 0.2), (c.x, c.y, c.z), (a.x, a.y, a.z)] if sg > 0 else
                [(c.x, c.y, c.z - 0.2), (a.x, a.y, a.z - 0.2), (a.x, a.y, a.z), (c.x, c.y, c.z)]), 'trim')
    M.box(uc - 0.1, uc + 0.1, V0 - O, VR, CZ - 0.04, CZ + 0.08, 'roof', skip=('B',))

# the small gabled dormer between the two street gables, on the main roof
zr = ZE + 1.1                          # where its front meets the roof
VD = (zr - RZ) / KM                    # how far forward it stands (v at the roof there)
DW, DH, DP = 0.8, 1.0, 0.55            # its half-width, its wall height and its roof's rise
M.quad((-DW, VD, zr - 0.2), (DW, VD, zr - 0.2), (DW, VD, zr + DH), (-DW, VD, zr + DH), 'stucco')
M.quad((-0.45, VD - 0.02, zr + 0.15), (0.45, VD - 0.02, zr + 0.15), (0.45, VD - 0.02, zr + 0.8), (-0.45, VD - 0.02, zr + 0.8), lit())
M.quad((-0.02, VD - 0.03, zr + 0.15), (0.02, VD - 0.03, zr + 0.15), (0.02, VD - 0.03, zr + 0.8), (-0.02, VD - 0.03, zr + 0.8), 'frame')
M.poly([(-DW, VD, zr + DH), (DW, VD, zr + DH), (0, VD, zr + DH + DP)], 'stucco')
vb = VD + (DH + 0.2) / KM              # where its cheeks die into the roof
for sg in (-1, 1):
    q = [(sg * DW, VD, zr - 0.2), (sg * DW, vb, zr + DH), (sg * DW, VD, zr + DH)]
    M.poly(q if sg > 0 else q[::-1], 'stucco')
    vr = VD + (DH + DP + 0.2) / KM
    r = [(0, VD - 0.2, zr + DH + DP), (sg * (DW + 0.15), VD - 0.2, zr + DH - 0.1), (sg * (DW + 0.15), vr, zr + DH - 0.1), (0, vr, zr + DH + DP)]
    M.poly(r if sg < 0 else [r[1], r[0], r[3], r[2]], 'roof')

# the brick chimney at the back
M.box(1.6, 2.4, V1 - 1.0, V1 - 0.3, FL, RZ + 1.0, 'wall', skip=('B',))
M.box(1.5, 2.5, V1 - 1.1, V1 - 0.2, RZ + 1.0, RZ + 1.15, 'coping', skip=('B',))

# ---- 4. the raised brick patio along the street: brick piers, black iron railings, high-top
# tables, and brick steps with a concrete-capped wall at its west end
PV = V0 - 3.4             # the patio's front edge
PU0, PU1 = U0 - 1.6, U1 - 0.6
PZ = FL - 0.02            # its floor
M.box(PU0, PU1, PV, V0, ZB, PZ, 'patio', skip=('B', 'N', 'T'))
M.quad((PU0, PV, PZ), (PU1, PV, PZ), (PU1, V0, PZ), (PU0, V0, PZ), 'paving')
SU0, SU1 = PU0 + 0.45, PU0 + 2.25         # the steps, at the west end of the front edge
for k in range(7):
    z = PZ - (k + 1) * 0.17
    M.box(SU0, SU1, PV - (k + 1) * 0.3, PV - k * 0.3, ZB, z, 'patio', skip=('B', 'N'))
for k in range(3):                         # the capped wall beside them, stepping down
    v0_, v1_ = PV - (k + 1) * 0.7, PV - k * 0.7
    z = PZ + 0.45 - k * 0.36
    M.box(PU0, SU0, v0_, v1_, ZB, z, 'patio', skip=('B', 'N', 'T'))
    M.box(PU0 - 0.04, SU0 + 0.04, v0_, v1_, z, z + 0.08, 'coping', skip=('B',))
# brick piers round its edge, and black iron railings between them, open at the steps
RZT = PZ + 1.05
piers = [(PU0 + 0.2, PV + 0.2), (SU0 - 0.2, PV + 0.2), (SU1 + 0.2, PV + 0.2), (-2.5, PV + 0.2), (1.5, PV + 0.2),
         (PU1 - 0.2, PV + 0.2), (PU1 - 0.2, V0 - 0.2), (PU0 + 0.2, V0 - 0.2)]
for u, v in piers:
    M.box(u - 0.2, u + 0.2, v - 0.2, v + 0.2, PZ, RZT + 0.1, 'patio', skip=('B', 'T'))
    M.box(u - 0.24, u + 0.24, v - 0.24, v + 0.24, RZT + 0.1, RZT + 0.18, 'coping', skip=('B',))
runs = [(piers[2], piers[3]), (piers[3], piers[4]), (piers[4], piers[5]), (piers[5], piers[6]), (piers[7], piers[0])]
for (ua, va), (ub, vb_) in runs:
    a, b = Vector((ua, va)), Vector((ub, vb_))
    d = (b - a).normalized()
    a, b = a + d * 0.2, b - d * 0.2
    for z0, z1 in ((RZT - 0.06, RZT), (PZ + 0.12, PZ + 0.16)):
        if abs(d.x) > abs(d.y):
            M.box(min(a.x, b.x), max(a.x, b.x), a.y - 0.03, a.y + 0.03, z0, z1, 'iron', skip=())
        else:
            M.box(a.x - 0.03, a.x + 0.03, min(a.y, b.y), max(a.y, b.y), z0, z1, 'iron', skip=())
    n = max(1, int((b - a).length / 0.25))
    for k in range(n + 1):
        p = a + (b - a) * (k / n)
        M.box(p.x - 0.015, p.x + 0.015, p.y - 0.015, p.y + 0.015, PZ + 0.16, RZT - 0.06, 'iron', skip=('T', 'B'))
# high-top tables, each with two tall stools
for u in (-4.0, -1.5, 2.6, 5.4):
    v = (PV + V0) / 2
    M.box(u - 0.05, u + 0.05, v - 0.05, v + 0.05, PZ, PZ + 1.05, 'table', skip=('T', 'B'))
    M.poly([(u + 0.4 * math.cos(2 * math.pi * k / 8), v + 0.4 * math.sin(2 * math.pi * k / 8), PZ + 1.08) for k in range(8)], 'tabletop')
    M.poly([(u + 0.4 * math.cos(2 * math.pi * k / 8), v + 0.4 * math.sin(2 * math.pi * k / 8), PZ + 1.04) for k in range(8)][::-1], 'tabletop')
    for du in (-0.7, 0.7):
        M.box(u + du - 0.03, u + du + 0.03, v - 0.03, v + 0.03, PZ, PZ + 0.72, 'table', skip=('T', 'B'))
        M.box(u + du - 0.19, u + du + 0.19, v - 0.19, v + 0.19, PZ + 0.72, PZ + 0.78, 'tabletop', skip=())
# a lamp over the door
M.box(GC[0] - 0.2, GC[0] + 0.2, V0 - 0.25, V0, FL + 2.45, FL + 2.7, 'lamp', skip=())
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
HI = 7.0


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
