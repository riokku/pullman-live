# Builds the DQ Grill & Chill on South Grand Avenue for Pullman Live (decision 0143): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a box of about 23 m by 10 m along Grand Avenue, with the
# drive-thru window's bump on its west side. Its look is read from the aerial view and the outline
# (no photo of it could be fetched from the sites this project can reach, so the colours and the
# signs are estimates, as decision 0143 says):
#   - a dark flat roof in two parts behind a pale parapet, as in the aerial view: the kitchen at the
#     north end and the dining room, a little taller, at the south end;
#   - beige walls over a brown stone foot, a red band round the dining room, big windows and glass
#     doors onto Grand Avenue and the patio at the south end;
#   - a taller corner tower with DQ on red boards, and GRILL & CHILL along the front, lit after
#     dark;
#   - the drive-thru window under a little canopy on the west side, a lit menu board along the
#     drive-thru lane, and the patio's tables and umbrellas at the south end.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# its length towards the south-south-east, v across it towards Grand Avenue) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I dq_grill_chill.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -475.7,1569 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/dq_grill_chill.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'dq_grill_chill'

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
RED = (0.55, 0.03, 0.03)
MATS = {  # key: (tile, colour)
    'wall': ('stone', (0.68, 0.57, 0.42)),            # the beige walls
    'wainscot': ('brick', (0.3, 0.19, 0.12)),         # the brown stone foot
    'band': ('trim', RED),                            # the red band round the dining room
    'coping': ('trim', (0.82, 0.8, 0.74)),            # the pale parapet coping, the sills
    'flat': ('flat_roof', (0.2, 0.2, 0.21)),          # the dark flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'door': ('siding', (0.5, 0.46, 0.38)),            # the back door
    'cooler': ('siding', (0.82, 0.82, 0.8)),          # the white walk-in cooler
    'canopy': ('trim', RED),                          # the drive-thru canopy
    'board': ('trim', RED),                           # the red sign boards
    'post': ('iron', (0.2, 0.2, 0.21)),               # the menu board's and umbrellas' posts
    'patio': ('trim', (0.6, 0.6, 0.58)),              # the patio's concrete
    'table': ('iron', (0.15, 0.15, 0.16)),            # the patio tables
    'umbrella': ('trim', RED),                        # their umbrellas
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # the white letters, lit after dark
    'menu': ('lamp', (0.95, 0.85, 0.6)),              # the menu board's lit face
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
CU, SU = 0.454, -0.891      # u runs along the building towards the south-south-east, v across it to Grand Avenue


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


def L(u, v):
    """A point in the building's own frame (the mesh is built in it and turned to the map at the end)."""
    return u, v


UN, US, UK = -11.7, 11.65, 3.0        # the north end, the south end, where the kitchen meets the dining room
VW, VE = -1.9, 8.08                   # the west side, the Grand Avenue side
BW0, BW1, BV = -1.95, 1.97, -4.37     # the drive-thru window's bump on the west side
OUT = [(UN, VW), (BW0, VW), (BW0, BV), (BW1, BV), (BW1, VW), (US, VW), (US, VE), (UN, VE)]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.9          # the stone foot's top
KT, KR = FL + 5.0, FL + 4.6           # the kitchen's parapet top and roof
DT, DR = FL + 5.5, FL + 5.1           # the dining room's
TT = FL + 7.0          # the corner tower's top
T_U0, T_V0 = 8.4, 4.8  # the tower's inner corner (it stands in the south-east corner)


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


def clad(side, top, holes):
    """The stone foot and the beige wall above it, round the openings."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, top, holes, 'wall')
    a, b = side.at(0, 0.04), side.at(side.L, 0.04)
    M.quad((*a, WS - 0.03), (*b, WS - 0.03), (*b, WS + 0.04), (*a, WS + 0.04), 'coping')


def window(side, s0, s1, z0, z1, step=1.4):
    glass_wall(side, s0, s1, z0, z1, step=step)


def board(side, s0, s1, z0, z1, out=0.12):
    """A red sign board standing proud of a wall: its face, ends and top."""
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), 'board')
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), 'board')
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), 'board')
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), 'board')
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), 'board')


def parapet(poly, top, roof, inset_d=0.25):
    """The coping and inner face of a parapet round a rectangle, and the flat roof inside it."""
    (u0, v0), (u1, v1) = poly
    c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    n = [(u0 + inset_d, v0 + inset_d), (u1 - inset_d, v0 + inset_d), (u1 - inset_d, v1 - inset_d), (u0 + inset_d, v1 - inset_d)]
    for i in range(4):
        a, b, d, e = c[i], c[(i + 1) % 4], n[(i + 1) % 4], n[i]
        M.poly([(*a, top), (*b, top), (*d, top), (*e, top)], 'coping')
        M.poly([(*e, top), (*d, top), (*d, roof), (*e, roof)], 'wall')
    M.poly([(*p, roof) for p in n], 'flat')


# ---- 2. the walls -----------------------------------------------------------------------------
# the Grand Avenue side, from the south end to the north end: the dining room's big windows and
# doors, then the kitchen's plain wall
EAST_D = Side((US, VE), (UK, VE))
EAST_K = Side((UK, VE), (UN, VE))
clad(EAST_D, DT, [(0.4, 2.6, FL, FL + 2.25), (3.0, 8.2, FL + 0.9, FL + 2.7)])
door(EAST_D, 0.4, 2.6, 'glass', glazed=True)
window(EAST_D, 3.0, 8.2, FL + 0.9, FL + 2.7)
clad(EAST_K, KT, [(3.0, 5.0, FL + 1.2, FL + 2.4)])
window(EAST_K, 3.0, 5.0, FL + 1.2, FL + 2.4)
# the south end, onto the patio: windows either side of a pair of glass doors
SOUTH = Side((US, VW), (US, VE))
clad(SOUTH, DT, [(0.6, 3.4, FL + 0.9, FL + 2.7), (3.9, 5.9, FL, FL + 2.25), (6.4, 9.4, FL + 0.9, FL + 2.7)])
window(SOUTH, 0.6, 3.4, FL + 0.9, FL + 2.7)
door(SOUTH, 3.9, 5.9, 'glass', glazed=True)
window(SOUTH, 6.4, 9.4, FL + 0.9, FL + 2.7)
# the west side: the dining room's windows, the drive-thru bump, the kitchen with its back door
WEST_D = Side((BW1, VW), (US, VW))
clad(WEST_D, DT, [(2.0, 8.6, FL + 0.9, FL + 2.7)])
window(WEST_D, 2.0, 8.6, FL + 0.9, FL + 2.7)
BUMP = [Side((BW0, VW), (BW0, BV)), Side((BW0, BV), (BW1, BV)), Side((BW1, BV), (BW1, VW))]
clad(BUMP[0], KT, [])
clad(BUMP[1], KT, [(1.0, 2.9, FL + 1.0, FL + 2.2)])
window(BUMP[1], 1.0, 2.9, FL + 1.0, FL + 2.2, step=1.0)
clad(BUMP[2], KT, [])
WEST_K = Side((UN, VW), (BW0, VW))
clad(WEST_K, KT, [(2.0, 3.0, FL, FL + 2.25)])
door(WEST_K, 2.0, 3.0, 'door')
# the north end, the kitchen's back
NORTH = Side((UN, VE), (UN, VW))
clad(NORTH, KT, [(4.0, 5.0, FL, FL + 2.25)])
door(NORTH, 4.0, 5.0, 'door')
# the step in the parapet where the dining room rises over the kitchen
M.poly([(UK, VW, KT), (UK, VE, KT), (UK, VE, DT), (UK, VW, DT)], 'wall')
M.poly([(UK, VE, KT), (UK, VW, KT), (UK, VW, DT), (UK, VE, DT)], 'wall')

# ---- 3. the red band, the parapets and roofs, the corner tower --------------------------------
for sd in (EAST_D, SOUTH, WEST_D):
    band(sd.a, sd.b, FL + 3.3, FL + 3.75, 0.1, 'band', ends=False)
parapet(((UN, VW), (UK, VE)), KT, KR)
parapet(((BW0, BV), (BW1, VW)), KT, KR, inset_d=0.2)
parapet(((UK, VW), (US, VE)), DT, DR)
# the corner tower: beige, a red top with DQ on its Grand Avenue and patio faces
TE = Side((US, VE), (T_U0, VE))
TS = Side((US, T_V0), (US, VE))
TN = Side((T_U0, VE), (T_U0, T_V0))
TW = Side((T_U0, T_V0), (US, T_V0))
for sd in (TE, TS):
    wall(sd.a, sd.b, DT, TT, 'wall')
    band(sd.a, sd.b, TT - 1.5, TT - 0.15, 0.08, 'band', ends=False)
for sd in (TN, TW):
    wall(sd.a, sd.b, DR, TT, 'wall')
parapet(((T_U0, T_V0), (US, VE)), TT, TT - 0.3, inset_d=0.2)
for sd in (TE, TS):
    m = sd.L / 2
    letters(sd, m, 0.12, TT - 0.82, 'DQ', 0.15, 'letters_lit')
# GRILL & CHILL on a red board along the front, over the dining room's windows
board(EAST_D, 3.0, 8.2, FL + 3.9, FL + 4.9)
letters(EAST_D, 5.6, 0.14, FL + 4.4, 'GRILL & CHILL', 0.065, 'letters_lit')

# ---- 4. the drive-thru window's canopy, the menu board, the cooler, the patio -------------------
a, b, A, B = BUMP[1].at(0.3, 0.0), BUMP[1].at(3.6, 0.0), BUMP[1].at(0.3, 1.2), BUMP[1].at(3.6, 1.2)
zc = FL + 2.6
M.quad((*a, zc + 0.25), (*A, zc + 0.1), (*B, zc + 0.1), (*b, zc + 0.25), 'canopy')
M.quad((*b, zc), (*B, zc), (*A, zc), (*a, zc), 'coping')
M.quad((*A, zc), (*B, zc), (*B, zc + 0.1), (*A, zc + 0.1), 'canopy')
# the menu board, on two posts beside the drive-thru lane north of the window
for u in (-8.6, -7.4):
    M.box(u - 0.06, u + 0.06, -5.6, -5.48, FL - 0.5, FL + 1.0, 'post', skip=('T', 'B'))
M.box(-9.0, -7.0, -5.65, -5.45, FL + 1.0, FL + 2.3, 'board')
M.quad((-8.9, -5.7, FL + 1.1), (-7.1, -5.7, FL + 1.1), (-7.1, -5.7, FL + 2.2), (-8.9, -5.7, FL + 2.2), 'menu')   # faces the lane
# the white walk-in cooler against the north end
M.box(UN - 2.6, UN, -0.6, 3.0, ZB, FL + 2.8, 'cooler', skip=('B',))
# the patio: concrete, three tables with red umbrellas
M.box(US, US + 3.6, VW + 0.3, VE - 0.3, FL - 0.3, FL + 0.08, 'patio', skip=('B',))
for v in (0.2, 3.1, 6.0):
    u = US + 1.9
    M.box(u - 0.45, u + 0.45, v - 0.45, v + 0.45, FL + 0.72, FL + 0.78, 'table', skip=())
    M.box(u - 0.04, u + 0.04, v - 0.04, v + 0.04, FL + 0.08, FL + 2.2, 'post', skip=('T', 'B'))
    tip = (u, v, FL + 2.55)
    rim = [(u + 1.1 * math.cos(k * math.pi / 3), v + 1.1 * math.sin(k * math.pi / 3), FL + 2.1) for k in range(6)]
    for k in range(6):
        M.poly([rim[k], rim[(k + 1) % 6], tip], 'umbrella')
        M.poly([rim[(k + 1) % 6], rim[k], (u, v, FL + 2.15)], 'umbrella')
# the units on the kitchen's roof
for u, v, s in ((-9.0, 2.0, 1.4), (-5.5, 5.0, 1.2), (-3.0, 1.0, 1.6), (0.5, 4.5, 1.0), (6.0, 2.0, 1.2)):
    z = KR if u < UK else DR
    M.box(u, u + s, v, v + s * 0.8, z, z + 0.9, 'kit', skip=('B',))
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
