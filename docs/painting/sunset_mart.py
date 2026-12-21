# Builds Sunset Mart, the convenience store on Southeast Bishop Boulevard, for Pullman Live
# (decision 0161): its true shape, matched to street-level notes and painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 21 m by 15 m, turned about 31 degrees to the map, with its
# east corner cut off to face Bishop Boulevard and a wider part along the parking side. Written notes
# taken by hand from Street View pictures of July 2025 describe it, and it builds:
#   - cream-white stucco walls over a tan split-face block base, with a red stripe and a blue stripe
#     running round under the roof edge;
#   - a green standing-seam metal roof edge on every side but the back, round the flat roof the
#     aerial view shows, with a few units;
#   - a tall white gable over the cut corner, rising above the roof with its own green metal edge,
#     with a red half-sun behind SUNSET in blue and MARTS in red (block capitals stand in for the
#     script), the blue band with 1455 over the glass double doors, windows, a step and bollards;
#   - the row of large windows along the parking side and a white ICE freezer between them;
#   - round it: the Chevron pole sign by the boulevard (a grey frame with a white panel, a plain
#     two-chevron badge, blue TECHRON, gasoline-with-price and ATM panels and a small Sunset Marts
#     badge), two picnic tables and three rental scooters on the corner.
# The fuel canopy, the car wash and the vacuum stands are in sunset_mart_canopy.py.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the back towards the south, v across it towards Bishop Boulevard) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs that light up ('..._lamp').
#
# usage: python -I sunset_mart.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Sunset Mart" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sunset_mart.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'sunset_mart'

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
    'wall': ('trim', (0.8, 0.76, 0.62)),              # the cream-white stucco
    'wainscot': ('stone', (0.5, 0.38, 0.24)),         # the tan split-face block base
    'gable': ('trim', (0.88, 0.87, 0.82)),            # the tall white entry gable
    'trim': ('iron', (0.035, 0.17, 0.07)),            # the green metal edges
    'coping': ('trim', (0.8, 0.78, 0.74)),            # the sills, the cap on the base, the back wall's coping
    'stripe_red': ('trim', (0.5, 0.03, 0.02)),        # the red and blue stripes under the roof edge
    'stripe_blue': ('trim', (0.02, 0.07, 0.36)),
    'band_blue': ('trim', (0.02, 0.07, 0.36)),        # the blue band over the doors
    'roof': ('flat_roof', (0.32, 0.32, 0.31)),        # the flat roof inside the green edge
    'mansard': ('iron', (0.045, 0.2, 0.085)),         # the green standing-seam metal roof edge
    'seam': ('iron', (0.03, 0.14, 0.06)),             # its standing seams
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('wood', (0.08, 0.08, 0.08)),
    'door': ('wood', (0.55, 0.53, 0.48)),
    'step': ('stone', (0.58, 0.57, 0.53)),
    'post': ('iron', (0.75, 0.6, 0.05)),              # the yellow bollards by the front
    'freezer': ('trim', (0.86, 0.87, 0.87)),          # the white ICE freezer
    'pole': ('iron', (0.34, 0.35, 0.36)),             # the grey frame of the pole sign
    'led_box': ('iron', (0.03, 0.03, 0.03)),          # the dark box round the price
    'table': ('wood', (0.36, 0.22, 0.12)),            # the picnic tables
    'scooter': ('iron', (0.12, 0.45, 0.18)),          # the rental scooters
    'tyre': ('iron', (0.03, 0.03, 0.03)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'sun': ('lamp', (0.8, 0.07, 0.03)),               # the red half-sun on the gable, lit after dark
    'letters_blue': ('lamp', (0.04, 0.16, 0.8)),      # lit letters
    'letters_red': ('lamp', (0.8, 0.05, 0.03)),
    'letters_white': ('lamp', (1.0, 1.0, 1.0)),
    'letters_dark_blue': ('trim', (0.02, 0.07, 0.36)),   # unlit letters on the freezer
    'panel_white': ('lamp', (0.95, 0.95, 0.92)),      # the pole sign's lit panels
    'panel_blue': ('lamp', (0.03, 0.1, 0.45)),
    'led': ('lamp', (1.0, 0.3, 0.05)),                # the price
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
    '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    '3': ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    '8': ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'],
    '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '....X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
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
CU, SU = 0.523, -0.854     # u runs along the back towards the south, v across it towards Bishop Boulevard


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


# the outline in the building's own frame, anticlockwise from the west corner
P = [(-9.9, -10.27), (11.37, -10.27), (11.37, 0.3), (5.36, 5.6), (-4.15, 5.6), (-4.15, 4.51), (-9.9, 4.51)]
FL = max(ground_l(*p) for p in P) + 0.12   # the floor
WS = FL + 0.8             # the split-face base's top
EZ = FL + 3.4             # where the green roof edge starts
MO = 0.9                  # how far its foot stands out
MZ = FL + 4.6             # its top, at the wall line, where the flat roof is
GO = 1.1                  # how far the entry gable stands out from the cut corner
GE = MZ + 0.2             # the gable's eaves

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
    """The split-face base and the stucco above it, round the openings, with a pale cap between."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, top, holes, mat)
    cuts = sorted((h[0], h[1]) for h in holes if h[2] < WS)    # the trim stops at the doors
    s0 = 0.0
    for c0, c1 in cuts + [(side.L, side.L)]:
        if c0 > s0:
            a, b = side.at(s0, 0.04), side.at(c0, 0.04)
            M.quad((*a, WS - 0.04), (*b, WS - 0.04), (*b, WS + 0.06), (*a, WS + 0.06), 'coping')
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


# ---- 2. the walls -----------------------------------------------------------------------------
BACK = Side(P[0], P[1])       # the back, by the trail
SOUTH = Side(P[1], P[2])      # the south end, on the side lot
FRONT = Side(P[2], P[3])      # the cut corner facing Bishop Boulevard, behind the entry gable
NE = Side(P[3], P[4])         # the row of large windows on the parking lot
STEP = Side(P[4], P[5])
NE2 = Side(P[5], P[6])
NW = Side(P[6], P[0])         # the north-west end
GF = Side(FRONT.at(0, GO), FRONT.at(FRONT.L, GO))   # the entry gable's face
# the row of large windows along the parking side, with room for the ICE freezer between them
holes = []
windows(NE, [(0.8, 3.8), (5.6, 8.7)], holes, FL + 0.8, FL + 2.6)
clad(NE, MZ, holes)
clad(STEP, MZ, [])
holes = []
windows(NE2, [(1.4, 4.4)], holes, FL + 1.0, FL + 2.4)
clad(NE2, MZ, holes)
# the plain back, the south end and the north-west end
door(BACK, 15.0, 16.0, 'door')
holes = [(15.0, 16.0, FL, FL + 2.2)]
windows(BACK, [(4.0, 5.2)], holes, FL + 1.5, FL + 2.3)
clad(BACK, MZ, holes)
door(SOUTH, 2.0, 3.0, 'door')
holes = [(2.0, 3.0, FL, FL + 2.2)]
clad(SOUTH, MZ, holes)
holes = []
windows(NW, [(9.0, 11.0)], holes, FL + 1.2, FL + 2.3)
clad(NW, MZ, holes)
M.quad((*BACK.at(0, 0.08), MZ - 0.12), (*BACK.at(BACK.L, 0.08), MZ - 0.12),
       (*BACK.at(BACK.L, 0.08), MZ + 0.08), (*BACK.at(0, 0.08), MZ + 0.08), 'coping')
# the red stripe and the blue stripe running round under the roof edge
for side in (BACK, SOUTH, NE, STEP, NE2, NW):
    band(side.a, side.b, FL + 2.85, FL + 3.0, 0.02, 'stripe_red', ends=False)
    band(side.a, side.b, FL + 3.08, FL + 3.23, 0.02, 'stripe_blue', ends=False)


# ---- 3. the green standing-seam metal roof edge on every side but the back, mitred at the corners -
def offset_corner2(a, b, c, d1, d2):
    """Where the line a-b moved out by d1 meets the line b-c moved out by d2."""
    def outn(p, q):
        dx, dy = q[0] - p[0], q[1] - p[1]
        L = math.hypot(dx, dy)
        return dy / L, -dx / L
    n1, n2 = outn(a, b), outn(b, c)
    p1 = (a[0] + n1[0] * d1, a[1] + n1[1] * d1)
    p2 = (b[0] + n2[0] * d2, b[1] + n2[1] * d2)
    e1 = (b[0] - a[0], b[1] - a[1])
    e2 = (c[0] - b[0], c[1] - b[1])
    den = e1[0] * e2[1] - e1[1] * e2[0]
    t = ((p2[0] - p1[0]) * e2[1] - (p2[1] - p1[1]) * e2[0]) / den
    return p1[0] + e1[0] * t, p1[1] + e1[1] * t


def seams(b0, b1, t0, t1, z0, z1, step=0.6):
    """Standing seams up a sloping face from the edge b0-b1 at z0 to t0-t1 at z1."""
    b0, b1, t0, t1 = Vector(b0), Vector(b1), Vector(t0), Vector(t1)
    e = (b1 - b0).normalized()
    fn = Vector((*(b1 - b0), 0)).cross(Vector((*(t0 - b0), z1 - z0))).normalized() * 0.02
    m = int((b1 - b0).length / step)
    for j in range(1, m):
        f = j / m
        p, q = b0.lerp(b1, f), t0.lerp(t1, f)
        pts = [(*(p - e * 0.025), z0), (*(p + e * 0.025), z0), (*(q + e * 0.025), z1), (*(q - e * 0.025), z1)]
        M.poly([tuple(Vector(x) + fn) for x in pts], 'seam')


n = len(P)
dist = [0.0] + [MO] * (n - 1)          # side k runs P[k] to P[k+1]; the back (side 0) has none
off = [offset_corner2(P[k - 1], P[k], P[(k + 1) % n], dist[k - 1], dist[k]) for k in range(n)]
for k in range(1, n):
    a, b = P[k], P[(k + 1) % n]
    A, B = off[k], off[(k + 1) % n]
    M.poly([(*A, EZ), (*B, EZ), (*b, MZ), (*a, MZ)], 'mansard')
    if k != 2:          # the cut corner's is hidden behind the gable
        seams(A, B, a, b, EZ, MZ)
    M.poly([(*a, EZ - 0.04), (*b, EZ - 0.04), (*B, EZ - 0.04), (*A, EZ - 0.04)], 'trim')    # underside
    M.quad((*A, EZ - 0.2), (*B, EZ - 0.2), (*B, EZ), (*A, EZ), 'trim')                         # fascia
    M.quad((*B, EZ - 0.2), (*A, EZ - 0.2), (*A, EZ - 0.04), (*B, EZ - 0.04), 'trim')
# its open ends against the back wall
M.poly([(*P[1], MZ), (*P[1], EZ), (*off[1], EZ)], 'mansard')
M.poly([(*P[0], EZ), (*P[0], MZ), (*off[0], EZ)], 'mansard')

# ---- 4. the flat roof, with units ----------------------------------------------------------------
Q = (6.62, 4.51)    # where the cut corner crosses the line of the narrower north-east wall
M.poly([(*p, MZ) for p in (P[0], P[1], P[2], Q, P[6])], 'roof')
M.poly([(*p, MZ) for p in (Q, P[3], P[4], P[5])], 'roof')
for u, v, w, d, h in ((-3.0, -4.0, 2.0, 1.4, 0.9), (0.5, -2.0, 1.4, 1.4, 0.7), (-6.5, 0.5, 1.2, 1.2, 0.6)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, MZ, MZ + h, 'unit', skip=('B',))


# ---- 5. the tall white entry gable over the cut corner, with its own green metal edge -------------
def face(side, out, pts, mat):
    """A flat shape on a face: pts are (s, z), anticlockwise as seen from outside."""
    M.poly([(*side.at(s, out), z) for s, z in pts], mat)


def half_sun(side, s, out, zc, r, mat, segs=12):
    face(side, out, [(s + r * math.cos(math.pi * k / segs), zc + r * math.sin(math.pi * k / segs)) for k in range(segs + 1)], mat)


L = FRONT.L
GA = GE + L / 2 * 0.7      # the gable's peak
BK = -4.0                  # how far back into the building its roof runs
holes = []
windows(GF, [(0.5, 2.6), (5.4, 7.5)], holes, FL + 0.8, FL + 2.3)
door(GF, 2.9, 5.1, 'glass', glazed=True)
holes.append((2.9, 5.1, FL, FL + 2.3))
clad(GF, GE, holes, 'gable')
face(GF, 0, [(0, GE), (L, GE), (L / 2, GA)], 'gable')
for s, sg in ((0, 1), (L, -1)):    # the gable's two short side walls, out from the cut corner
    a, b = FRONT.at(s, 0), FRONT.at(s, GO)
    if sg > 0:
        wall(a, b, ZB, WS, 'wainscot'); wall(a, b, WS, GE, 'gable')
    else:
        wall(b, a, ZB, WS, 'wainscot'); wall(b, a, WS, GE, 'gable')
# its roof: two green metal slopes running back over the roof edge, with a white back end
OV = 0.35
for s_e, s_r in ((-OV, L / 2), (L + OV, L / 2)):
    e0, e1 = FRONT.at(s_e, GO + OV), FRONT.at(s_e, BK)
    r0, r1 = FRONT.at(s_r, GO + OV), FRONT.at(s_r, BK)
    ze, zr = GE - OV * 0.7, GA + 0.12
    pts = [(*e0, ze), (*e1, ze), (*r1, zr), (*r0, zr)]
    if s_e > 0:
        pts.reverse()
    M.poly(pts, 'mansard')
    M.poly(list(reversed(pts)), 'trim')       # its underside
    if s_e > 0:
        seams(e1, e0, r1, r0, ze, zr)
    else:
        seams(e0, e1, r0, r1, ze, zr)
for s0, s1, z0, z1 in ((-OV, L / 2, GE - OV * 0.7, GA + 0.12), (L / 2, L + OV, GA + 0.12, GE - OV * 0.7)):
    a, b = FRONT.at(s0, GO + OV), FRONT.at(s1, GO + OV)    # the green metal edge along the gable's slopes
    M.quad((*a, z0 - 0.22), (*b, z1 - 0.22), (*b, z1), (*a, z0), 'trim')
M.poly([(*FRONT.at(L, BK), MZ), (*FRONT.at(0, BK), MZ), (*FRONT.at(L / 2, BK), GA)], 'gable')
# the signs on the gable: a red half-sun behind SUNSET in blue, MARTS in red underneath (block
# letters stand in for the script), all lit after dark; the blue band over the doors with 1455
half_sun(GF, L / 2, 0.03, FL + 4.25, 2.0, 'sun')
letters(GF, L / 2, 0.06, FL + 4.72, 'SUNSET', 0.095, 'letters_blue')
letters(GF, L / 2, 0.04, FL + 3.68, 'MARTS', 0.075, 'letters_red')
a, b, A, B = GF.at(0.3, 0), GF.at(L - 0.3, 0), GF.at(0.3, 0.06), GF.at(L - 0.3, 0.06)
M.quad((*A, FL + 2.5), (*B, FL + 2.5), (*B, FL + 3.1), (*A, FL + 3.1), 'band_blue')
M.quad((*A, FL + 3.1), (*B, FL + 3.1), (*b, FL + 3.1), (*a, FL + 3.1), 'band_blue')
M.quad((*a, FL + 2.5), (*b, FL + 2.5), (*B, FL + 2.5), (*A, FL + 2.5), 'band_blue')
letters(GF, L / 2, 0.08, FL + 2.8, '1455', 0.055, 'letters_white')
# the front step and the yellow bollards
a, b = GF.at(2.4, 0.0), GF.at(5.6, 0.0)
A, B = GF.at(2.4, 1.4), GF.at(5.6, 1.4)
M.poly([(*a, FL - 0.02), (*b, FL - 0.02), (*B, FL - 0.02), (*A, FL - 0.02)][::-1], 'step')
for s in (1.0, 7.0):
    p = GF.at(s, 1.2)
    M.box(p.x - 0.1, p.x + 0.1, p.y - 0.1, p.y + 0.1, ZB, FL + 0.9, 'post', skip=('B',))
# the white ICE freezer against the parking side, between the windows
f0, f1 = 3.95, 5.45
a, b, A, B = NE.at(f0, 0), NE.at(f1, 0), NE.at(f0, 0.8), NE.at(f1, 0.8)
for p, q in ((A, B), (a, A), (B, b)):
    wall(p, q, FL, FL + 1.3, 'freezer')
M.quad((*A, FL + 1.3), (*B, FL + 1.3), (*b, FL + 1.3), (*a, FL + 1.3), 'freezer')
letters(NE, (f0 + f1) / 2, 0.81, FL + 0.95, 'ICE', 0.06, 'letters_dark_blue')


# ---- 6. round the store: the pole sign by Bishop Boulevard, picnic tables and scooters --------------
def box_on_ground(u, v, w, d, h, mat, z0=None):
    g = ground_l(u, v) if z0 is None else z0
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, g, g + h, mat, skip=('B',))


# the pole sign: a tall grey frame with lit panels facing both ways along the boulevard
PU, PV = -9.4, 16.4
g = ground_l(PU, PV)
for dv in (-1.18, 1.18):
    M.box(PU - 0.16, PU + 0.16, PV + dv - 0.16, PV + dv + 0.16, g - 0.4, g + 7.85, 'pole', skip=('B',))
M.box(PU - 0.2, PU + 0.2, PV - 1.36, PV + 1.36, g + 7.85, g + 8.05, 'pole')
PANELS = [(6.15, 7.65, 'panel_white'), (5.5, 6.05, 'panel_blue'), (4.05, 5.4, 'panel_blue'),
          (3.35, 3.9, 'panel_blue'), (2.65, 3.2, 'panel_white')]
for z0, z1, mat in PANELS:
    w = 1.02 if z1 > 3.3 else 0.5
    M.box(PU - 0.14, PU + 0.14, PV - w, PV + w, g + z0, g + z1, mat)
for side in (Side((PU + 0.14, PV - 1), (PU + 0.14, PV + 1)), Side((PU - 0.14, PV + 1), (PU - 0.14, PV - 1))):
    m = 1.0
    # a simple chevron badge (two stacked V shapes, blue over red) over CHEVRON in blue
    for zt, mat in ((g + 7.45, 'letters_blue'), (g + 7.17, 'letters_red')):
        w2, h, t = 0.4, 0.26, 0.12
        face(side, 0.01, [(m - w2, zt - t), (m, zt - h - t), (m, zt - h), (m - w2, zt)], mat)
        face(side, 0.01, [(m, zt - h - t), (m + w2, zt - t), (m + w2, zt), (m, zt - h)], mat)
    letters(side, m, 0.01, g + 6.45, 'CHEVRON', 0.038, 'letters_blue')
    letters(side, m, 0.01, g + 5.78, 'TECHRON', 0.045, 'letters_white')
    letters(side, m, 0.01, g + 5.17, 'GASOLINE', 0.03, 'letters_white')
    letters(side, m, 0.01, g + 4.9, 'SELF SERVE', 0.026, 'letters_white')
    a, b, A, B = side.at(m - 0.7, 0), side.at(m + 0.7, 0), side.at(m - 0.7, 0.02), side.at(m + 0.7, 0.02)
    M.quad((*A, g + 4.18), (*B, g + 4.18), (*B, g + 4.68), (*A, g + 4.68), 'led_box')
    letters(side, m, 0.03, g + 4.43, '3.89', 0.048, 'led')
    letters(side, m, 0.01, g + 3.62, 'ATM', 0.05, 'letters_white')
    # the small Sunset Marts badge at the bottom
    half_sun(side, m, 0.01, g + 2.75, 0.3, 'sun', segs=8)
    letters(side, m, 0.02, g + 2.95, 'SUNSET', 0.018, 'letters_blue')

# two picnic tables on the corner by the south end
for tu, tv in ((12.9, -2.2), (12.9, -5.2)):
    g = ground_l(tu, tv)
    M.box(tu - 0.38, tu + 0.38, tv - 0.9, tv + 0.9, g + 0.72, g + 0.77, 'table')           # the top
    for du in (-0.68, 0.68):
        M.box(tu + du - 0.13, tu + du + 0.13, tv - 0.9, tv + 0.9, g + 0.42, g + 0.46, 'table')   # the benches
    for dv in (-0.7, 0.7):
        M.box(tu - 0.8, tu + 0.8, tv + dv - 0.04, tv + dv + 0.04, g + 0.0, g + 0.72, 'table', skip=('B', 'T'))
# three rental scooters parked beside them
for k in range(3):
    su, sv = 13.4, -7.4 - k * 0.55
    g = ground_l(su, sv)
    M.box(su - 0.45, su + 0.45, sv - 0.08, sv + 0.08, g + 0.08, g + 0.16, 'scooter', skip=('B',))
    M.box(su - 0.5, su - 0.42, sv - 0.03, sv + 0.03, g + 0.16, g + 1.05, 'scooter', skip=('B',))
    M.box(su - 0.52, su - 0.44, sv - 0.24, sv + 0.24, g + 1.0, g + 1.06, 'tyre')
    for du in (-0.42, 0.42):
        M.box(su + du - 0.09, su + du + 0.09, sv - 0.03, sv + 0.03, g, g + 0.18, 'tyre', skip=('B',))
# ---- 7. into a Blender mesh, turned to the map: texture positions and painted light --------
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
