# Builds Jin's Mart, the shop of the Texaco station on South Grand Avenue, for Pullman Live
# (decision 0154): its true shape, matched to street-level notes and painted in the storybook style.
# The pump canopy in front of it is texaco.py.
#
# Its outline is OpenStreetMap's: about 19 m by 6.7 m, turned about 60 degrees to the map, its long
# front facing the canopy and the road, its back set into the slope. Written notes taken by hand
# from Street View pictures of July 2025 describe it, and it builds:
#   - a small box with grey siding and white corner boards under a red standing-seam gable roof;
#   - a few small windows with posters and a glass door under a little red flat porch roof;
#   - a white ICE chest and a blue propane cage out front;
#   - on the slope behind, the billboard with MTN DEW on green and PEPSI on blue over a white strip
#     with JIN'S MART in red, and a MONSTER billboard further along, lit after dark.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The shop is built in its own frame (u along its
# front towards the north-north-east, v out of its front) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I jins_mart.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -595.7,541.25 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/jins_mart.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'jins_mart'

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
    'wall': ('siding', (0.5, 0.5, 0.5)),              # the grey siding
    'wainscot': ('stone', (0.3, 0.28, 0.26)),         # the concrete foot
    'trim': ('trim', (0.82, 0.82, 0.8)),              # the white corner and eave trim
    'metal': ('trim', (0.55, 0.05, 0.03)),            # the red standing-seam roof and porch roof
    'seam': ('trim', (0.38, 0.03, 0.02)),             # its seams
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.15, 0.15, 0.16)),
    'door': ('iron', (0.35, 0.35, 0.37)),
    'posters': ('trim', (0.75, 0.6, 0.25)),           # the posters in the windows
    'posters2': ('trim', (0.2, 0.4, 0.75)),
    'coping': ('trim', (0.82, 0.8, 0.76)),            # the window sills
    'step': ('stone', (0.55, 0.54, 0.5)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'ice': ('trim', (0.9, 0.9, 0.9)),                 # the white ICE chest
    'ice_blue': ('trim', (0.08, 0.25, 0.7)),          # its blue letters
    'cage': ('trim', (0.1, 0.3, 0.75)),               # the blue propane-exchange cage
    'tank': ('trim', (0.85, 0.85, 0.83)),             # the propane tanks in it
    'post': ('iron', (0.3, 0.3, 0.3)),
    'board_blue': ('lamp', (0.05, 0.25, 0.8)),        # the billboard: PEPSI on blue...
    'board_green': ('lamp', (0.1, 0.6, 0.15)),        # ...MTN DEW on green...
    'board_white': ('lamp', (0.95, 0.95, 0.92)),      # ...over a white strip with JIN'S MART in red
    'letters_lit': ('lamp', (1.0, 1.0, 1.0)),
    'letters_red': ('trim', (0.7, 0.04, 0.03)),
    'monster': ('trim', (0.04, 0.04, 0.04)),          # the Monster billboard further along
    'monster_green': ('lamp', (0.35, 0.95, 0.15)),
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
    'J': ['..XXX', '...X.', '...X.', '...X.', '...X.', 'X..X.', '.XX..'],
    'X': ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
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
CU, SU = 0.507, 0.862     # u runs along the shop front towards the north-north-east, v out of it


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -9.45, 9.45      # the south-south-west and north-north-east ends
V0, V1 = -3.36, 3.36      # the back, set into the slope, and the shop front
FL = max(ground_l(u, V1) for u in (U0, 0, U1)) + 0.12   # the floor, at the shop front
WS = FL + 0.45            # the foot's top
RF = FL + 4.3             # the flat roof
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


# ---- 2. the walls: a small grey box under a red gable roof --------------------------------------
EZ = FL + 3.0             # the eaves
RZ = FL + 4.4             # the ridge, along the shop's length
FRONT = Side((U1, V1), (U0, V1))     # facing the pumps and Grand Avenue
BACK = Side((U0, V0), (U1, V0))
NEND = Side((U1, V0), (U1, V1))
SEND = Side((U0, V1), (U0, V0))
holes = []
for s0, s1 in ((3.0, 4.4), (5.6, 7.0), (12.6, 14.0), (15.2, 16.6)):    # small windows with posters
    windows(FRONT, [(s0, s1)], holes, FL + 1.0, FL + 2.2)
    a, b = FRONT.at(s0 + 0.15, -0.04), FRONT.at(s0 + (s1 - s0) * 0.55, -0.04)
    M.quad((*a, FL + 1.1), (*b, FL + 1.1), (*b, FL + 2.0), (*a, FL + 2.0), 'posters' if s0 < 9 else 'posters2')
door(FRONT, 8.9, 10.0, 'glass', glazed=True)
holes.append((8.9, 10.0, FL, FL + 2.25))
clad(FRONT, EZ, holes)
clad(BACK, EZ, [])
door(NEND, 2.0, 3.0, 'door')
clad(NEND, EZ, [(2.0, 3.0, FL, FL + 2.25)])
holes = []
windows(SEND, [(2.6, 4.0)], holes, FL + 1.2, FL + 2.2)
clad(SEND, EZ, holes)
for u, sg in ((U0, -1), (U1, 1)):     # the gable ends, in siding
    pts = [(u, V0, EZ), (u, V1, EZ), (u, 0.0, RZ)]
    M.poly(pts if sg > 0 else pts[::-1], 'wall')
for side in (FRONT, BACK, NEND, SEND):   # white corner boards
    for s0, s1 in ((0.0, 0.15), (side.L - 0.15, side.L)):
        a, b = side.at(s0, 0.03), side.at(s1, 0.03)
        M.quad((*a, WS), (*b, WS), (*b, EZ), (*a, EZ), 'trim')
M.box(U0 + 8.6, U0 + 10.3, V1, V1 + 1.2, ZB, FL - 0.02, 'step', skip=('B', 'S'))

# ---- 3. the red standing-seam roof, and the little flat porch roof over the door -------------------
O = 0.4                   # the eaves' overhang
dz = (RZ - EZ) * O / V1
for v_e, sg in ((V1 + O, 1), (V0 - O, -1)):
    pts = [(U0 - O, v_e, EZ - dz), (U1 + O, v_e, EZ - dz), (U1 + O, 0.0, RZ), (U0 - O, 0.0, RZ)]
    M.poly(pts if sg > 0 else pts[::-1], 'metal')
    M.poly(pts[::-1] if sg > 0 else pts, 'metal')
    M.quad(*(((U0 - O, v_e, EZ - dz - 0.15), (U1 + O, v_e, EZ - dz - 0.15), (U1 + O, v_e, EZ - dz), (U0 - O, v_e, EZ - dz))
             if sg > 0 else ((U1 + O, v_e, EZ - dz - 0.15), (U0 - O, v_e, EZ - dz - 0.15), (U0 - O, v_e, EZ - dz), (U1 + O, v_e, EZ - dz))), 'trim')
    n = int((U1 - U0 + 2 * O) / 0.6)
    for k in range(1, n):            # the seams
        u = U0 - O + k * (U1 - U0 + 2 * O) / n
        q = [(u - 0.03, v_e, EZ - dz + 0.03), (u + 0.03, v_e, EZ - dz + 0.03), (u + 0.03, 0.0, RZ + 0.03), (u - 0.03, 0.0, RZ + 0.03)]
        M.poly(q if sg > 0 else q[::-1], 'seam')
PZ0 = FL + 2.7
M.box(U0 + 8.2, U0 + 10.7, V1, V1 + 1.4, PZ0, PZ0 + 0.18, 'metal', skip=())
M.box(U0 + 8.3, U0 + 8.42, V1 + 1.22, V1 + 1.34, FL, PZ0, 'post', skip=('B',))
M.box(U0 + 10.48, U0 + 10.6, V1 + 1.22, V1 + 1.34, FL, PZ0, 'post', skip=('B',))
p = FRONT.at(9.45, 0.12)
M.box(p.x - 0.12, p.x + 0.12, p.y - 0.12, p.y + 0.12, FL + 2.3, FL + 2.55, 'lamp', skip=())

# ---- 4. out front: the white ICE chest and the blue propane cage --------------------------------
GI = ground_l(U0 + 13.0, V1 + 0.6)
M.box(U0 + 12.0, U0 + 14.0, V1 + 0.15, V1 + 1.05, GI - 0.2, GI + 1.2, 'ice', skip=('B',))
letters(Side((U0 + 14.0, V1 + 1.051), (U0 + 12.0, V1 + 1.051)), 1.0, 0.0, GI + 0.75, 'ICE', 0.07, 'ice_blue')
GP = ground_l(U0 + 4.5, V1 + 0.7)
M.box(U0 + 3.2, U0 + 5.8, V1 + 0.15, V1 + 1.25, GP - 0.2, GP + 1.6, 'cage', skip=('B',))
for k in range(4):                   # the tanks showing through its front
    u = U0 + 3.55 + k * 0.6
    M.box(u - 0.2, u + 0.2, V1 + 1.26, V1 + 1.28, GP + 0.15, GP + 1.1, 'tank', skip=('B', 'T', 'E', 'W', 'N'))

# ---- 5. on the hillside behind: the big billboard, and the Monster one further along -------------
def billboard(u0, u1, v, gz, z0, z1):
    """A billboard's back and frame on two posts, facing the road (+v); returns its face."""
    for u in (u0 + 0.6, u1 - 0.6):
        M.box(u - 0.15, u + 0.15, v - 0.35, v - 0.05, gz - 0.5, z0, 'post', skip=('B',))
    M.box(u0, u1, v - 0.3, v, z0, z1, 'post', skip=())
    return Side((u1, v + 0.005), (u0, v + 0.005))


BV = V0 - 7.0
BG = max(ground_l(u, BV) for u in (-4.0, 0.0, 4.0))
BZ = max(BG + 3.0, RZ + 1.0)
F = billboard(-4.0, 4.0, BV, BG, BZ, BZ + 4.2)
a, b, c = F.at(0.0), F.at(4.0), F.at(8.0)
M.quad((*a, BZ + 1.1), (*b, BZ + 1.1), (*b, BZ + 4.2), (*a, BZ + 4.2), 'board_green')   # MTN DEW (on the right, seen from the road)
M.quad((*b, BZ + 1.1), (*c, BZ + 1.1), (*c, BZ + 4.2), (*b, BZ + 4.2), 'board_blue')    # PEPSI
M.quad((*a, BZ), (*c, BZ), (*c, BZ + 1.1), (*a, BZ + 1.1), 'board_white')
letters(F, 6.0, 0.01, BZ + 2.65, 'PEPSI', 0.11, 'letters_lit')
letters(F, 2.0, 0.01, BZ + 2.65, 'MTN DEW', 0.085, 'letters_lit')
letters(F, 4.0, 0.01, BZ + 0.55, "JIN'S MART", 0.08, 'letters_red')
MV = V0 - 5.0
MG = max(ground_l(u, MV) for u in (U1 + 6.0, U1 + 10.0))
F = billboard(U1 + 5.5, U1 + 11.5, MV, MG, MG + 2.5, MG + 5.5)
a, b = F.at(0.0), F.at(6.0)
M.quad((*a, MG + 2.5), (*b, MG + 2.5), (*b, MG + 5.5), (*a, MG + 5.5), 'monster')
letters(F, 3.0, 0.01, MG + 4.0, 'MONSTER', 0.09, 'monster_green')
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
