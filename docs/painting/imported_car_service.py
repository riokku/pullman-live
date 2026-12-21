# Builds Imported Car Service, the garage off Southeast Bishop Boulevard near Johnson Road, for
# Pullman Live (decision 0165): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: about 22 m by 13.5 m, turned about 6 degrees to the map, its long
# front facing south across the lot. Written notes taken by hand from Street View pictures of July
# 2025 describe it, and it builds:
#   - tan horizontal siding with brown corner boards and fascia, under a low grey shingle gable roof;
#   - the small office at the south-west corner (its flat roof is in the aerial view), with one
#     large picture window and the glass office door;
#   - a row of white roll-up doors with a strip of windows across each, in brown frames;
#   - a small white oval sign with a dark rim over the office door, with IMPORTED CAR SERVICE in
#     black block capitals;
#   - two white crossbucks where the service road to the boulevard crosses the old railway track.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# the front towards the east, v across it towards the back) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the sign that lights up ('..._lamp').
#
# usage: python -I imported_car_service.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Imported Car Service" --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/imported_car_service.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'imported_car_service'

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
    'wall': ('siding', (0.6, 0.45, 0.27)),            # the tan horizontal siding
    'wainscot': ('stone', (0.5, 0.49, 0.46)),         # the concrete foot
    'trim': ('wood', (0.2, 0.11, 0.05)),              # the brown trim
    'coping': ('wood', (0.2, 0.11, 0.05)),
    'roof': ('shingle', (0.2, 0.2, 0.21)),            # the grey shingles
    'flat': ('flat_roof', (0.8, 0.8, 0.78)),          # the office's white flat roof
    'soffit': ('trim', (0.55, 0.45, 0.33)),
    'rollup': ('siding', (0.86, 0.86, 0.84)),         # the white roll-up doors
    'frame': ('wood', (0.2, 0.11, 0.05)),             # brown frames
    'door': ('iron', (0.35, 0.35, 0.37)),
    'oval': ('trim', (0.88, 0.88, 0.86)),             # the small white oval sign
    'rim': ('iron', (0.06, 0.06, 0.07)),              # its dark rim
    'letters_dark': ('iron', (0.02, 0.02, 0.02)),     # its black letters
    'xbuck': ('trim', (0.9, 0.9, 0.88)),              # the crossbucks at the old rail crossing
    'xpole': ('iron', (0.5, 0.5, 0.52)),
    'step': ('stone', (0.55, 0.54, 0.5)),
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
CU, SU = 0.994, 0.109     # u runs along the front towards the east, v across it to the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -10.97, 10.97    # the west end and the east end, on the side lot
V0, V1 = -6.74, 6.74      # the front, on the lot facing south, and the back
VM = 0.0                  # the ridge
FL = max(ground_l(u, V0) for u in (U0, 0, U1)) + 0.1   # the floor, at the front
WS = FL + 0.35            # the foot's top
EZ = FL + 4.2             # the eaves
RZ = FL + 5.5             # the ridge
OV = 0.45                 # how far the eaves stand out
OZ = FL + 3.4             # the office's flat roof
OD = 2.6                  # how far the office stands out from the front
OU = U0 + 6.0             # the office's east side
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


# ---- 2. the walls -----------------------------------------------------------------------------
def rollup(side, s0, s1, z1, holes):
    """A white roll-up door set into a wall, with a strip of windows and its brown frame."""
    a, b = side.at(s0, -0.08), side.at(s1, -0.08)
    M.quad((*a, FL), (*b, FL), (*b, z1), (*a, z1), 'rollup')
    for z in (FL + 0.9, FL + 1.8, FL + 2.7):
        p, q = side.at(s0, -0.07), side.at(s1, -0.07)
        M.quad((*p, z), (*q, z), (*q, z + 0.05), (*p, z + 0.05), 'frame')
    p, q = side.at(s0 + 0.15, -0.065), side.at(s1 - 0.15, -0.065)     # the strip of windows
    M.quad((*p, FL + 2.0), (*q, FL + 2.0), (*q, FL + 2.4), (*p, FL + 2.4), 'glass')
    for k in range(1, 4):
        p, q = side.at(s0 + (s1 - s0) * k / 4 - 0.04, -0.06), side.at(s0 + (s1 - s0) * k / 4 + 0.04, -0.06)
        M.quad((*p, FL + 2.0), (*q, FL + 2.0), (*q, FL + 2.4), (*p, FL + 2.4), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):      # the brown frame round it
        p, q = side.at(s - 0.12 * sg, 0.03), side.at(s, 0.03)
        if sg < 0:
            p, q = q, p
        M.quad((*p, FL), (*q, FL), (*q, z1), (*p, z1), 'frame')
    A, B = side.at(s0 - 0.12, 0.03), side.at(s1 + 0.12, 0.03)
    M.quad((*A, z1), (*B, z1), (*B, z1 + 0.15), (*A, z1 + 0.15), 'frame')
    holes.append((s0, s1, FL, z1))


def corners(side, top):
    """Brown corner boards at both ends of a wall."""
    for s in (0.0, side.L):
        a, b = side.at(s - 0.1, 0.03), side.at(s + 0.1, 0.03)
        M.quad((*a, WS), (*b, WS), (*b, top), (*a, top), 'trim')


FRONT = Side((OU, V0), (U1, V0))          # the shop's front east of the office: the roll-up doors
EAST = Side((U1, V0), (U1, V1))
BACK = Side((U1, V1), (U0, V1))
WEST = Side((U0, V1), (U0, V0 - OD))      # the west end, running on past the shop along the office
O_S = Side((U0, V0 - OD), (OU, V0 - OD))  # the office's front, at the left of the doors
O_E = Side((OU, V0 - OD), (OU, V0))       # the office's east side
holes = []
for s0 in (1.0, 5.2, 9.4):
    rollup(FRONT, s0, s0 + 3.4, FL + 3.4, holes)
clad(FRONT, EZ, holes)
holes = []
rollup(EAST, 4.8, 8.4, FL + 3.4, holes)
windows(EAST, [(1.4, 3.2), (10.0, 11.8)], holes, FL + 1.4, FL + 2.5)
clad(EAST, EZ, holes)
holes = []
windows(BACK, [(5.0, 6.6), (15.0, 16.6)], holes, FL + 1.6, FL + 2.5)
door(BACK, 10.0, 11.0, 'door')
holes.append((10.0, 11.0, FL, FL + 2.25))
clad(BACK, EZ, holes)
holes = []
windows(WEST, [(3.0, 5.0), (9.6, 11.6)], holes, FL + 1.2, FL + 2.4)
clad(WEST, OZ, holes)
# the office: one large picture window and the glass office door
holes = []
windows(O_S, [(0.4, 3.0)], holes, FL + 0.8, FL + 2.4)
door(O_S, 3.4, 4.6, 'glass', glazed=True)
holes.append((3.4, 4.6, FL, FL + 2.25))
clad(O_S, OZ, holes)
clad(O_E, OZ, [])
wall((U0, V0), (OU, V0), OZ, EZ, 'wall')                         # the shop's front above the office
wall(WEST.at(0), WEST.at(V1 - V0), OZ, EZ, 'wall')               # the west end above the office's height
for side, top in ((FRONT, EZ), (EAST, EZ), (BACK, EZ), (O_S, OZ), (O_E, OZ)):
    corners(side, top)
M.box(U0 + 2.8, U0 + 5.4, V0 - OD - 1.2, V0 - OD, ZB, FL - 0.02, 'step', skip=('B', 'N'))

# ---- 3. the low grey shingle gable roof and the office's flat roof ---------------------------------
a0, a1 = U0 - OV, U1 + OV
south = [(a0, V0 - OV, EZ), (a1, V0 - OV, EZ), (a1, VM, RZ), (a0, VM, RZ)]
north = [(a1, V1 + OV, EZ), (a0, V1 + OV, EZ), (a0, VM, RZ), (a1, VM, RZ)]
for pts in (south, north):
    M.poly(pts, 'roof')
    M.poly([(x, y, z - 0.05) for x, y, z in reversed(pts)], 'soffit')
M.poly([(U0, V1, EZ), (U0, V0, EZ), (U0, VM, RZ)], 'wall')          # the gables
M.poly([(U1, V0, EZ), (U1, V1, EZ), (U1, VM, RZ)], 'wall')
# the brown fascia along the eaves and up the gables' edges
for (pa, pb) in (((a0, V0 - OV), (a1, V0 - OV)), ((a1, V1 + OV), (a0, V1 + OV))):
    M.quad((*pa, EZ - 0.22), (*pb, EZ - 0.22), (*pb, EZ), (*pa, EZ), 'trim')
for u, face in ((a0, -1), (a1, 1)):
    pts = [(V0 - OV, EZ), (VM, RZ), (V1 + OV, EZ)]
    seq = pts if face > 0 else list(reversed(pts))
    for (va, za), (vb, zb) in zip(seq, seq[1:]):
        M.quad((u, va, za - 0.22), (u, vb, zb - 0.22), (u, vb, zb), (u, va, za), 'trim')
M.poly([(U0, V0 - OD, OZ), (OU, V0 - OD, OZ), (OU, V0, OZ), (U0, V0, OZ)], 'flat')
for side in (O_S, O_E):
    p, q = side.at(0, 0.03), side.at(side.L, 0.03)
    M.quad((*p, OZ - 0.2), (*q, OZ - 0.2), (*q, OZ + 0.15), (*p, OZ + 0.15), 'coping')
p, q = WEST.at(V1 - V0, 0.03), WEST.at(WEST.L, 0.03)
M.quad((*p, OZ - 0.2), (*q, OZ - 0.2), (*q, OZ + 0.15), (*p, OZ + 0.15), 'coping')


# ---- 4. the small white oval sign over the office door ----------------------------------------------
def oval(side, s, out, zc, a, b, mat, segs=16):
    M.poly([(*side.at(s + a * math.cos(2 * math.pi * k / segs), out), zc + b * math.sin(2 * math.pi * k / segs)) for k in range(segs)], mat)


SC, SZ = 4.0, FL + 2.85
oval(O_S, SC, 0.03, SZ, 1.2, 0.46, 'rim')
oval(O_S, SC, 0.05, SZ, 1.12, 0.39, 'oval')
letters(O_S, SC, 0.07, SZ + 0.12, 'IMPORTED', 0.022, 'letters_dark')
letters(O_S, SC, 0.07, SZ - 0.14, 'CAR SERVICE', 0.022, 'letters_dark')


# ---- 5. the crossbucks where the service road to the boulevard crosses the old railway, north-east of the garage -----------------
def crossbuck(u, v):
    g = ground_l(u, v)
    M.box(u - 0.06, u + 0.06, v - 0.06, v + 0.06, g - 1.5, g + 3.4, 'xpole', skip=('B',))
    zc, h, w = g + 3.0, 0.6, 0.11
    for sgn in (1, -1):        # two white boards crossed at 45 degrees, facing along the drive
        t = 0.07 if sgn > 0 else 0.08      # one board just in front of the other
        for du in (t, -t):
            pts = [(u + du, v - h - w * sgn, zc - h * sgn + w), (u + du, v + h - w * sgn, zc + h * sgn + w),
                   (u + du, v + h + w * sgn, zc + h * sgn - w), (u + du, v - h + w * sgn, zc - h * sgn - w)]
            if du > 0:          # as listed, a board faces -u
                pts.reverse()
            M.poly(pts, 'xbuck')


crossbuck(21.4, 14.94)      # west of the track, for cars heading out to the boulevard
crossbuck(26.72, 21.19)     # east of it, for cars coming in
# ---- 6. into a Blender mesh, turned to the map: texture positions and painted light --------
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
