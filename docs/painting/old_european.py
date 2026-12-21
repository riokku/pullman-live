# Builds Old European, the breakfast restaurant on South Grand Avenue, for Pullman Live
# (decision 0152): its true shape, matched to street-level notes and painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 17.5 m by 18.5 m, turned about 32 degrees to the map, one
# side facing Grand Avenue and one its parking lot. Written notes taken by hand from Street View
# pictures of July 2025 describe it, and it builds:
#   - teal lap siding with red corner boards over a concrete foot;
#   - a red standing-seam roof along the Grand Avenue and parking sides, round a white flat roof
#     inside a low parapet, with three cream gables facing the street, crossed by red half-timbers;
#   - white bay windows with divided panes, red frames, red flower boxes and little shingled hoods;
#   - the front door on the parking side, with lamps and potted plants, and a plain back;
#   - a white picket fence with potted plants along the Grand Avenue side;
#   - the pole sign by the street: a cream panel in a red frame (THE, OLD EUROPEAN, RESTAURANT,
#     BREAKFAST & LUNCH) over a white reader board, lit after dark.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the parking side towards Grand Avenue, v away from the lot) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I old_european.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -623.33,490.9 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/old_european.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'old_european'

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
    'wall': ('siding', (0.08, 0.34, 0.33)),           # the blue-green (teal) lap siding
    'wainscot': ('stone', (0.4, 0.38, 0.35)),         # the concrete foot
    'red': ('trim', (0.5, 0.05, 0.04)),               # the red corner boards, frames, half-timbers, flower boxes
    'coping': ('trim', (0.82, 0.8, 0.76)),            # the parapet's coping
    'parapet': ('trim', (0.7, 0.66, 0.58)),
    'roof': ('flat_roof', (0.78, 0.77, 0.74)),        # the white flat roof
    'metal': ('trim', (0.5, 0.07, 0.05)),             # the red standing-seam metal roof
    'seam': ('trim', (0.36, 0.04, 0.03)),             # its seams
    'gable': ('trim', (0.86, 0.78, 0.6)),             # the cream gable ends
    'hood': ('shingle', (0.36, 0.12, 0.07)),          # the little shingled hoods over the windows
    'white': ('trim', (0.88, 0.88, 0.85)),            # the white bay windows' frames and bars, the picket fence
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('trim', (0.88, 0.88, 0.85)),
    'door': ('wood', (0.24, 0.12, 0.05)),
    'step': ('stone', (0.55, 0.54, 0.5)),
    'pot': ('trim', (0.5, 0.2, 0.09)),                # the terracotta plant pots
    'leaf': ('trim', (0.1, 0.3, 0.07)),               # the plants and the flowers' leaves
    'flower': ('trim', (0.8, 0.25, 0.35)),            # the flowers
    'pole': ('iron', (0.3, 0.3, 0.3)),
    'cream_lit': ('lamp', (1.0, 0.92, 0.72)),         # the pole sign's cream panel, lit after dark
    'reader': ('lamp', (0.95, 0.95, 0.92)),           # the white reader board, lit after dark
    'sign_red': ('trim', (0.6, 0.04, 0.04)),          # the sign's frame and red lettering
    'sign_pink': ('trim', (0.85, 0.35, 0.5)),         # its pink THE and flourishes
    'sign_blue': ('trim', (0.15, 0.3, 0.7)),          # its blue flourishes
    'ink': ('trim', (0.04, 0.04, 0.04)),              # the reader board's black letters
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
    'X': ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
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
CU, SU = 0.8448, -0.5351    # u runs along the parking side towards Grand Avenue, v away from the lot


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -8.86, 8.86      # the north-west end and the side on Grand Avenue
V0, V1 = -9.35, 9.35      # the side on the parking lot and the back
FL = max(ground_l(u, V0) for u in (U0, 0, U1)) + 0.12   # the floor, at the parking side
WS = FL + 0.45            # the foot's top
EZ = FL + 3.0             # where the mansard starts
MO = 1.0                  # how far its foot stands out
MZ = FL + 4.5             # its top, at the wall line
RF = FL + 4.2             # the flat roof
PZ = MZ                   # the parapet's top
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
    """The concrete foot and the teal lap siding above it, round the openings (in courses at the
    window heights, so the painted light runs evenly up the wall)."""
    holed(side, ZB, WS, holes, 'wainscot')
    zs = [WS, FL + 0.68, FL + 2.15, top]
    for z0, z1 in zip(zs, zs[1:]):
        holed(side, z0, z1, holes, mat)


def windows(side, spans, holes, z0=FL + 1.0, z1=FL + 2.6):
    for s0, s1 in spans:
        glass_wall(side, s0, s1, z0, z1, step=1.3)
        holes.append((s0, s1, z0, z1))


def plank(a, b, z0, z1, mat):
    """A thin board standing proud on a face, from a to b (2D points), z0 to z1."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def corner_boards(side):
    """The red corner boards at both ends of a side."""
    for s0, s1 in ((0.0, 0.2), (side.L - 0.2, side.L)):
        plank(side.at(s0, 0.03), side.at(s1, 0.03), WS, EZ, 'red')


def bay(side, s0, s1, holes, z0=FL + 0.8, z1=FL + 2.15, out=0.45):
    """A white bay window with divided panes standing out from the wall, in a red frame, with a red
    flower box beneath and a little shingled hood above."""
    w = s1 - s0
    k = min(0.45, w / 4)
    pts = [side.at(s0, 0), side.at(s0 + k, out), side.at(s1 - k, out), side.at(s1, 0)]
    for (a, b) in zip(pts, pts[1:]):                       # the panes, and the white bars across them
        L = (b - a).length
        n = max(1, round(L / 0.5))
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
        t = (b - a) / L
        nn = Vector((t.y, -t.x)) * 0.02
        for i in range(n + 1):
            c = a + t * (L * i / n)
            p, q = c - t * 0.03 + nn, c + t * 0.03 + nn
            M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), 'white')
        for z in (z0 + (z1 - z0) * f for f in (0.0, 0.5, 1.0)):
            M.quad((*(a + nn), z - 0.03), (*(b + nn), z - 0.03), (*(b + nn), z + 0.03), (*(a + nn), z + 0.03), 'white')
    # its seat and top, and the red frame round it on the wall
    M.poly([(*p, z0) for p in reversed(pts)], 'white')
    M.poly([(*p, z0 - 0.12) for p in pts], 'white')
    M.poly([(*p, z1) for p in pts], 'white')
    for a, b in zip(pts, pts[1:]):
        M.quad((*b, z0 - 0.12), (*a, z0 - 0.12), (*a, z0), (*b, z0), 'white')
    for c0, c1, y0, y1 in ((s0 - 0.12, s0, z0 - 0.12, z1 + 0.1), (s1, s1 + 0.12, z0 - 0.12, z1 + 0.1)):
        plank(side.at(c0, 0.03), side.at(c1, 0.03), y0, y1, 'red')
    # the red flower box with flowers in it
    a, b, A, B = side.at(s0 + 0.1, 0), side.at(s1 - 0.1, 0), side.at(s0 + 0.1, out + 0.15), side.at(s1 - 0.1, out + 0.15)
    zb0, zb1 = z0 - 0.5, z0 - 0.18
    M.quad((*A, zb0), (*B, zb0), (*B, zb1), (*A, zb1), 'red')
    M.quad((*a, zb0), (*A, zb0), (*A, zb1), (*a, zb1), 'red')
    M.quad((*B, zb0), (*b, zb0), (*b, zb1), (*B, zb1), 'red')
    M.quad((*a, zb0), (*b, zb0), (*B, zb0), (*A, zb0), 'red')
    M.quad((*A, zb1 + 0.12), (*B, zb1 + 0.12), (*b, zb1 + 0.12), (*a, zb1 + 0.12), 'flower')
    M.quad((*A, zb1), (*B, zb1), (*B, zb1 + 0.12), (*A, zb1 + 0.12), 'leaf')
    # the shingled hood over it
    hz = z1 + 0.12
    h0, h1 = side.at(s0 - 0.25, 0), side.at(s1 + 0.25, 0)
    H0, H1 = side.at(s0 - 0.25, out + 0.4), side.at(s1 + 0.25, out + 0.4)
    M.quad((*H0, hz), (*H1, hz), (*h1, hz + 0.55), (*h0, hz + 0.55), 'hood')
    M.quad((*h0, hz + 0.53), (*h1, hz + 0.53), (*H1, hz - 0.02), (*H0, hz - 0.02), 'hood')
    M.poly([(*h0, hz), (*H0, hz), (*h0, hz + 0.55)], 'hood')
    M.poly([(*h1, hz), (*h1, hz + 0.55), (*H1, hz)], 'hood')
    holes.append((s0, s1, z0 - 0.12, z1))


def two_faced(x0, x1, v, z0, z1, mat, th=0.12):
    """A flat board across u, at v, both faces and its edges."""
    M.box(x0, x1, v - th / 2, v + th / 2, z0, z1, mat, skip=())


# ---- 2. the walls -----------------------------------------------------------------------------
LOT = Side((U0, V0), (U1, V0))       # on the parking lot, north-west to south-east
GRAND = Side((U1, V0), (U1, V1))     # on Grand Avenue
BACK = Side((U1, V1), (U0, V1))
WEST = Side((U0, V1), (U0, V0))
# the parking side: the front door between bay windows
holes = []
for s0, s1 in ((1.2, 3.6), (4.8, 7.2), (11.8, 14.2), (15.0, 16.8)):
    bay(LOT, s0, s1, holes)
door(LOT, 8.6, 10.4, 'glass', glazed=True)
holes.append((8.6, 10.4, FL, FL + 2.25))
clad(LOT, EZ, holes)
corner_boards(LOT)
for c0, c1, y0, y1 in ((8.45, 8.6, FL, FL + 2.4), (10.4, 10.55, FL, FL + 2.4), (8.45, 10.55, FL + 2.25, FL + 2.4)):
    plank(LOT.at(c0, 0.03), LOT.at(c1, 0.03), y0, y1, 'red')
M.box(U0 + 8.2, U0 + 10.8, V0 - 1.2, V0, ZB, FL - 0.02, 'step', skip=('B', 'N'))
# the Grand Avenue side: a row of bay windows
holes = []
for s0, s1 in ((1.6, 4.2), (5.8, 8.4), (10.2, 12.8), (14.4, 17.0)):
    bay(GRAND, s0, s1, holes)
clad(GRAND, EZ, holes)
corner_boards(GRAND)
# the back and the north-west end: plain, with a kitchen door
door(BACK, 3.0, 4.0, 'door')
holes = [(3.0, 4.0, FL, FL + 2.25)]
windows(BACK, [(9.0, 10.4)], holes, FL + 1.4, FL + 2.3)
clad(BACK, PZ, holes)
corner_boards(BACK)
holes = []
windows(WEST, [(12.0, 14.4)], holes, FL + 1.0, FL + 2.4)
clad(WEST, PZ, holes)
corner_boards(WEST)

# ---- 3. the red standing-seam roof along the parking and Grand Avenue sides, mitred at their corner,
#         and the row of half-timbered gables facing the street ----------------------------------
a0, a1 = (U0, V0 - MO), (U1 + MO, V0 - MO)     # its foot along the lot
b1 = (U1 + MO, V1)                             # its foot along Grand Avenue, to the back corner
M.poly([(*a0, EZ), (*a1, EZ), (U1, V0, MZ), (U0, V0, MZ)], 'metal')
M.poly([(*a1, EZ), (*b1, EZ), (U1, V1, MZ), (U1, V0, MZ)], 'metal')
M.poly([(U0, V0, MZ), (U0, V0, EZ), (*a0, EZ)], 'metal')         # its open ends
M.poly([(U1, V1, EZ), (U1, V1, MZ), (*b1, EZ)], 'metal')
M.poly([(U0, V0, EZ), (U1, V0, EZ), (*a1, EZ), (*a0, EZ)][::-1], 'red')     # its undersides
M.poly([(U1, V0, EZ), (U1, V1, EZ), (*b1, EZ), (*a1, EZ)][::-1], 'red')
for k in range(1, 18):                                  # the seams, running down the slope
    u = U0 + k * (U1 - U0) / 18
    M.quad((u - 0.03, V0 - MO, EZ + 0.04), (u + 0.03, V0 - MO, EZ + 0.04), (u + 0.03, V0, MZ + 0.04), (u - 0.03, V0, MZ + 0.04), 'seam')
for k in range(1, 19):
    v = V0 + k * (V1 - V0) / 19
    M.quad((U1 + MO, v + 0.03, EZ + 0.04), (U1 + MO, v - 0.03, EZ + 0.04), (U1, v - 0.03, MZ + 0.04), (U1, v + 0.03, MZ + 0.04), 'seam')
M.box(U0, U1 + MO, V0 - MO - 0.06, V0 - MO + 0.06, EZ - 0.2, EZ, 'red', skip=())   # the red fascias
M.box(U1 + MO - 0.06, U1 + MO + 0.06, V0 - MO, V1, EZ - 0.2, EZ, 'red', skip=())


def gable(vc, w=3.4, rise=2.0):
    """A cream gable end facing the street at the roof's foot, crossed by red half-timbers, under
    its own little red metal roof running back into the slope."""
    u = U1 + MO + 0.05
    v0, v1, za, zt = vc - w / 2, vc + w / 2, EZ, EZ + rise
    M.poly([(u, v1, za), (u, vc, zt), (u, v0, za)][::-1], 'gable')
    M.poly([(u - 0.02, v1, za), (u - 0.02, vc, zt), (u - 0.02, v0, za)], 'gable')
    f = u + 0.02
    def strut(p, q, t=0.09):
        d = Vector((0, q[0] - p[0], q[1] - p[1])).normalized()
        o = Vector((0, -d.z, d.y)) * t / 2
        P, Q = Vector((f, *p)), Vector((f, *q))
        M.quad(P - o, Q - o, Q + o, P + o, 'red')
    strut((v0 + 0.1, za + 0.06), (v1 - 0.1, za + 0.06))            # the tie
    strut((vc, za), (vc, zt - 0.15))                               # the king post
    strut((v0 + 0.35, za + 0.1), (vc, zt - 0.55))                  # the criss-cross
    strut((v1 - 0.35, za + 0.1), (vc, zt - 0.55))
    strut((vc - 0.75, za + 0.1), (vc + 0.55, za + rise * 0.55))
    strut((vc + 0.75, za + 0.1), (vc - 0.55, za + rise * 0.55))
    back = U1 - 0.6
    o = 0.3                                   # the eaves' overhang
    for sg in (-1, 1):                        # its roof's two slopes
        ve = vc + sg * (w / 2 + o)
        ze = za - o * rise / (w / 2)
        pts = [(u + 0.3, ve, ze), (back, ve, ze), (back, vc, zt + 0.12), (u + 0.3, vc, zt + 0.12)]
        M.poly(pts if sg > 0 else pts[::-1], 'metal')
        M.poly((pts[::-1] if sg > 0 else pts), 'metal')
    for sg in (-1, 1):                        # the cheeks under it, back to the slope
        ve = vc + sg * w / 2
        pts = [(u, ve, za), (U1 + 0.2, ve, za), (U1 + 0.2, vc + sg * 0.3, zt - 0.2), (u, vc, zt)]
        M.poly(pts if sg < 0 else pts[::-1], 'gable')


for vc in (-5.6, 0.0, 5.6):
    gable(vc)

# ---- 4. the flat roof inside its parapet ----------------------------------------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')
for u, v, w, d, h in ((-3.0, 1.0, 1.8, 1.4, 0.9), (2.0, 4.0, 1.4, 1.4, 0.7), (-1.0, -3.5, 1.2, 1.2, 0.6)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
for s in (8.0, 11.0):     # lamps by the door
    p = LOT.at(s, 0.15)
    M.box(p.x - 0.12, p.x + 0.12, p.y - 0.12, p.y + 0.12, FL + 2.1, FL + 2.45, 'lamp', skip=())

# ---- 5. round it: the white picket fence and potted plants, and the pole sign ----------------------
def picket_fence(a, b, z):
    """A low white picket fence from a to b (2D), standing on the ground."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    t = (b - a) / L
    n = Vector((t.y, -t.x))
    for zr in (0.3, 0.75):                    # its rails, both faces
        p, q = a + n * 0.02, b + n * 0.02
        M.quad((*p, z + zr), (*q, z + zr), (*q, z + zr + 0.07), (*p, z + zr + 0.07), 'white')
        p, q = a - n * 0.02, b - n * 0.02
        M.quad((*q, z + zr), (*p, z + zr), (*p, z + zr + 0.07), (*q, z + zr + 0.07), 'white')
    for i in range(int(L / 0.25) + 1):        # the pickets, each with a pointed top
        c = a + t * (i * 0.25)
        p, q = c - t * 0.04 + n * 0.04, c + t * 0.04 + n * 0.04
        P, Q = c - t * 0.04 - n * 0.04, c + t * 0.04 - n * 0.04
        M.poly([(*p, z - 0.1), (*q, z - 0.1), (*q, z + 0.9), (*(c + n * 0.04), z + 1.0), (*p, z + 0.9)], 'white')
        M.poly([(*Q, z - 0.1), (*P, z - 0.1), (*P, z + 0.9), (*(c - n * 0.04), z + 1.0), (*Q, z + 0.9)], 'white')


def pot(p, z, r=0.25):
    M.box(p.x - r, p.x + r, p.y - r, p.y + r, z - 0.1, z + 0.45, 'pot', skip=('B',))
    M.sphere((p.x, p.y, z + 0.7), r * 1.3, 'leaf')


fz = lambda p: ground_l(p.x, p.y)
F0, F1 = GRAND.at(0.6, 1.6), GRAND.at(GRAND.L - 0.6, 1.6)      # along the Grand Avenue side
picket_fence(F0, F1, min(fz(F0), fz(F1)))
for s in (7.6, 11.4):                                          # the pots by the front door
    p = LOT.at(s, 0.9)
    pot(p, fz(p))
for s in (5.0, 9.4, 13.8):                                     # and along the fence
    p = GRAND.at(s, 1.1)
    pot(p, fz(p), 0.2)
# the pole sign at the street edge of the lot: a cream panel in a red frame, with the white reader
# board beneath, both faced to the traffic on Grand Avenue
PU, PV = U1 + 1.4, V0 - 7.5
PG = ground_l(PU, PV)
for du in (-1.1, 1.1):
    M.box(PU + du - 0.08, PU + du + 0.08, PV - 0.08, PV + 0.08, PG - 0.5, PG + 6.6, 'pole', skip=('B',))
SB, ST = PG + 4.0, PG + 6.4                     # the cream panel
two_faced(PU - 1.5, PU + 1.5, PV, SB, ST, 'sign_red', th=0.24)
for sg in (-1, 1):
    vf = PV + sg * 0.125
    face = Side((PU - 1.5, vf), (PU + 1.5, vf)) if sg < 0 else Side((PU + 1.5, vf), (PU - 1.5, vf))
    a, b = face.at(0.12, 0), face.at(2.88, 0)
    M.quad((*a, SB + 0.12), (*b, SB + 0.12), (*b, ST - 0.12), (*a, ST - 0.12), 'cream_lit')
    letters(face, 1.5, 0.01, ST - 0.36, 'THE', 0.035, 'sign_pink')
    letters(face, 1.5, 0.01, ST - 0.95, 'OLD EUROPEAN', 0.033, 'sign_red')
    letters(face, 1.5, 0.01, ST - 1.4, 'RESTAURANT', 0.022, 'sign_red')
    letters(face, 1.5, 0.01, ST - 1.85, 'BREAKFAST & LUNCH', 0.022, 'sign_red')
    for s, z, mat in ((0.35, ST - 0.35, 'sign_blue'), (2.65, ST - 0.35, 'sign_pink'), (0.35, SB + 0.35, 'sign_pink'), (2.65, SB + 0.35, 'sign_blue')):
        p, q = face.at(s - 0.14, 0.01), face.at(s + 0.14, 0.01)
        M.quad((*p, z - 0.1), (*q, z - 0.1), (*q, z + 0.1), (*p, z + 0.1), mat)
        p, q = face.at(s - 0.06, 0.01), face.at(s + 0.06, 0.01)
        M.quad((*p, z - 0.18), (*q, z - 0.18), (*q, z + 0.18), (*p, z + 0.18), 'sign_red' if mat == 'sign_blue' else 'sign_blue')
RB, RT = PG + 2.6, PG + 3.8                     # the reader board
two_faced(PU - 1.4, PU + 1.4, PV, RB, RT, 'ink', th=0.2)
for sg in (-1, 1):
    vf = PV + sg * 0.105
    face = Side((PU - 1.4, vf), (PU + 1.4, vf)) if sg < 0 else Side((PU + 1.4, vf), (PU - 1.4, vf))
    a, b = face.at(0.06, 0), face.at(2.74, 0)
    M.quad((*a, RB + 0.06), (*b, RB + 0.06), (*b, RT - 0.06), (*a, RT - 0.06), 'reader')
    letters(face, 1.4, 0.01, RT - 0.38, 'FREE KID HOTCAKES', 0.022, 'ink')
    letters(face, 1.4, 0.01, RB + 0.38, 'MONDAY THRU SUNDAY', 0.022, 'ink')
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
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4), 'shingle': (2.4, 2.4)}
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
