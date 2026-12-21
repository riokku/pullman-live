# Builds the shop building in the Wheatland Shopping Center off Bishop Boulevard that holds Dollar Tree
# and Pets Are People Too, beside South Fork Public House, for Pullman Live (decision 0147): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a box of about 42 m by 37 m in a row of shops, its long sides
# running a little east of north, with the parking lot on its west side. Its look is matched to
# written street-level notes taken from Street View pictures of July 2023, from the parking lot:
#   - a white stucco fascia with two thin maroon stripes, overhanging a covered walk along the shop
#     fronts on square columns clad in dark ribbed block;
#   - full glass shop fronts with glass doors set back behind the columns, and darker brown panels
#     where the shop fronts end;
#   - DOLLAR TREE in green slanted capitals straight on the fascia, lit after dark;
#   - to its left, Pets Are People Too's long charcoal panel, PETS and ARE PEOPLE TOO in gold, with a
#     tall grey cut-out of a sitting animal between them (here a sitting dog);
#   - a flat roof behind a parapet.
# The roof units, the back with its roll-up door and back doors, and the plain ends where the
# neighbours stand are guesses (decision 0147).
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u across
# it towards the east, v along it towards the north) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night, the walk's lights and DOLLAR TREE's letters ('..._lamp').
#
# usage: python -I pets_dollar_tree.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -257.85,1898.33 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pets_dollar_tree.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'pets_dollar_tree'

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
    'wall': ('stone', (0.78, 0.76, 0.7)),             # the pale walls
    'fascia': ('trim', (0.93, 0.93, 0.91)),          # the white stucco fascia over the covered walk
    'maroon': ('trim', (0.3, 0.04, 0.06)),            # its two thin maroon stripes
    'panel': ('trim', (0.2, 0.12, 0.07)),             # the darker brown panels where the shop fronts end
    'wainscot': ('stone', (0.24, 0.16, 0.1)),         # the brown kick under the glass
    'coping': ('trim', (0.84, 0.82, 0.76)),           # the copings, sills and the cap on the foot
    'flat': ('flat_roof', (0.72, 0.72, 0.7)),         # the white flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'door': ('siding', (0.42, 0.4, 0.36)),            # the back doors
    'rollup': ('siding', (0.66, 0.66, 0.64)),         # the roll-up door
    'soffit': ('trim', (0.66, 0.63, 0.57)),           # the covered walk's ceiling
    'column': ('stone', (0.2, 0.18, 0.17)),           # its square columns, clad in dark ribbed block
    'rib': ('stone', (0.13, 0.12, 0.11)),
    'downlight': ('lamp', (1.0, 0.92, 0.75)),         # the lights in its ceiling
    'dt_letters': ('lamp', (0.04, 0.42, 0.1)),        # DOLLAR TREE in green, lit after dark
    'pets_panel': ('trim', (0.07, 0.07, 0.08)),       # Pets Are People Too's long charcoal panel
    'gold': ('trim', (0.8, 0.58, 0.18)),              # its gold lettering
    'cutout': ('trim', (0.5, 0.5, 0.52)),             # the tall grey cut-out of a sitting animal
    'walk': ('trim', (0.6, 0.6, 0.58)),               # the concrete walk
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


def letters(side, s_mid, out, z_mid, text, U, mat, tip=0.0, slant=0.0):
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
                    du += slant * dz
                    p = side.at(cx + du, out)
                    pts.append((*p, cz + dz))
                M.poly(pts, mat)
        st += U * 6


# ---- 1. the frame, the outline (OpenStreetMap's, anticlockwise) and the heights ---------------
CU, SU = 0.9934, -0.1149    # u runs across the building towards the east, v along it towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -19.17, 17.97      # the parking-lot side (west), the back (east)
V0, V1 = -20.92, 20.92      # the south end, the north end
VS = 6.0                    # where Dollar Tree (south) meets Pets Are People Too (north)
OUT = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.3          # the brown kick's top, under the glass
WH = FL + 2.9          # the shop windows' heads
WT = FL + 6.5          # the parapet's top
RF = FL + 6.0          # the roof
CZ = FL + 3.4          # the covered walk's ceiling
CD = 2.6               # its depth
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


def clad(side, holes):
    """The brick foot and the cream wall above it, round the openings."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, WT, holes, 'wall')
    a, b = side.at(0, 0.04), side.at(side.L, 0.04)
    M.quad((*a, WS - 0.03), (*b, WS - 0.03), (*b, WS + 0.04), (*a, WS + 0.04), 'coping')


def shopfront(side, s0, d0, d1, s1):
    """Big windows from s0 to s1 round a pair of glass doors from d0 to d1, with a transom over them."""
    glass_wall(side, s0, d0, WS, WH, step=1.5)
    door(side, d0, d1, 'glass', glazed=True)
    glass_wall(side, d0, d1, FL + 2.25, WH, step=2.0)
    glass_wall(side, d1, s1, WS, WH, step=1.5)
    return [(s0, d0, WS, WH), (d0, d1, FL, WH), (d1, s1, WS, WH)]


def slab(c, z0, z1, mat, top=True, bottom=True):
    """A thin flat slab over the four corners c (anticlockwise): its top, underside and edges."""
    if top:
        M.poly([(*p, z1) for p in c], mat)
    if bottom:
        M.poly([(*p, z0) for p in reversed(c)], mat)
    for k in range(4):
        p, q = c[k], c[(k + 1) % 4]
        M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), mat)


def board(side, s0, s1, z0, z1, mat, out):
    """A sign board standing proud of a wall: its face, ends, top and underside."""
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)


def cutout_dog(side, s0, out, z0, h, mat):
    """A flat cut-out of a sitting dog seen from the side, facing towards s = 0, h metres tall."""
    shape = [(0.15, 0.0), (0.95, 0.0), (1.4, 0.05), (1.45, 0.16), (1.08, 0.24), (1.05, 0.75), (0.8, 1.15),
             (0.62, 1.5), (0.6, 1.75), (0.55, 1.97), (0.45, 1.8), (0.25, 1.82), (0.0, 1.62), (0.05, 1.5),
             (0.3, 1.45), (0.32, 1.1), (0.25, 0.5), (0.25, 0.08)]
    k = h / 2.0
    pts = [(*side.at(s0 + x * k, out), z0 + y * k) for x, y in shape]
    for tri in geometry.tessellate_polygon([[Vector((x, y, 0)) for x, y in shape]]):
        f = [pts[i] for i in tri]
        M.poly(f, mat)
        M.poly(list(reversed(f)), mat)


# ---- 2. the walls -----------------------------------------------------------------------------
WEST = Side((U0, V1), (U0, V0))      # the parking lot, from the north end to the south end
SOUTH = Side((U0, V0), (U1, V0))     # against the neighbour to the south
EAST = Side((U1, V0), (U1, V1))      # the back, from the south end to the north end
NORTH = Side((U1, V1), (U0, V1))     # against South Fork's building to the north
SP = V1 - VS                         # where the two shops meet, along the front
# the front: Pets Are People Too's windows and doors at the north end, Dollar Tree's at the south
holes = shopfront(WEST, 1.5, 6.5, 8.5, 13.4)
holes += shopfront(WEST, SP + 2.0, SP + 11.4, SP + 13.4, SP + 15.4)
door(WEST, SP + 15.4, SP + 17.4, 'glass', glazed=True)
glass_wall(WEST, SP + 15.4, SP + 17.4, FL + 2.25, WH, step=2.0)
glass_wall(WEST, SP + 17.4, SP + 24.5, WS, WH, step=1.5)
holes += [(SP + 15.4, SP + 17.4, FL, WH), (SP + 17.4, SP + 24.5, WS, WH)]
clad(WEST, holes)
# the back: Dollar Tree's roll-up door and back door, Pets Are People Too's back door
holes = [(6.0, 9.2, FL, FL + 3.2), (12.0, 13.0, FL, FL + 2.25), (32.5, 33.5, FL, FL + 2.25)]
a, b = EAST.at(6.0, -0.08), EAST.at(9.2, -0.08)
M.quad((*a, ZB), (*b, ZB), (*b, FL + 3.2), (*a, FL + 3.2), 'rollup')
for k in range(1, 8):
    z = FL + 3.2 * k / 8
    M.quad((*EAST.at(6.0, -0.06), z - 0.02), (*EAST.at(9.2, -0.06), z - 0.02), (*EAST.at(9.2, -0.06), z + 0.02), (*EAST.at(6.0, -0.06), z + 0.02), 'frame')
door(EAST, 12.0, 13.0, 'door')
door(EAST, 32.5, 33.5, 'door')
clad(EAST, holes)
# the ends, where the neighbours stand against it
clad(SOUTH, [])
clad(NORTH, [])
# the parapet's coping and inner face, and the roof
IN = [(U0 + 0.3, V0 + 0.3), (U1 - 0.3, V0 + 0.3), (U1 - 0.3, V1 - 0.3), (U0 + 0.3, V1 - 0.3)]
for i in range(4):
    a, b, c, d = OUT[i], OUT[(i + 1) % 4], IN[(i + 1) % 4], IN[i]
    M.poly([(*a, WT), (*b, WT), (*c, WT), (*d, WT)], 'coping')
    M.poly([(*d, WT), (*c, WT), (*c, RF), (*d, RF)], 'wall')
M.poly([(*p, RF) for p in IN], 'flat')
for u, v, s in ((-9.0, 9.0, 1.6), (-1.5, 9.5, 1.4), (5.0, 8.5, 1.6), (-8.0, -7.0, 1.8), (-1.0, -6.0, 1.4), (6.5, -4.0, 1.6), (9.5, 14.0, 1.0)):
    M.box(u, u + s, v, v + s * 0.8, RF, RF + 0.9, 'kit', skip=('B',))

# ---- 3. the covered walk under the white fascia, on dark ribbed columns -------------------------
L = WEST.L
M.quad((*WEST.at(0, 0), CZ), (*WEST.at(L, 0), CZ), (*WEST.at(L, CD), CZ), (*WEST.at(0, CD), CZ), 'soffit')
M.quad((*WEST.at(0, CD), WT), (*WEST.at(L, CD), WT), (*WEST.at(L, 0), WT), (*WEST.at(0, 0), WT), 'coping')
wall(WEST.at(0, CD), WEST.at(L, CD), CZ, WT, 'fascia')
wall(WEST.at(0, 0), WEST.at(0, CD), CZ, WT, 'fascia')
wall(WEST.at(L, CD), WEST.at(L, 0), CZ, WT, 'fascia')
for z0, z1 in ((WT - 0.32, WT - 0.24), (CZ, CZ + 0.1)):       # the two thin maroon stripes
    wall(WEST.at(-0.01, CD + 0.015), WEST.at(L + 0.01, CD + 0.015), z0, z1, 'maroon')
n = 8
for k in range(n + 1):
    s_ = 0.4 + (L - 0.8) * k / n
    p = WEST.at(s_, CD - 0.35)
    M.box(p.x - 0.25, p.x + 0.25, p.y - 0.25, p.y + 0.25, FL - 0.05, CZ, 'column', skip=('T', 'B'))
    for zz in (FL + 0.7, FL + 1.5, FL + 2.3):                   # the ribs in the block
        M.box(p.x - 0.27, p.x + 0.27, p.y - 0.27, p.y + 0.27, zz, zz + 0.08, 'rib', skip=('B',))
    if k < n:
        q = WEST.at(s_ + (L - 0.8) / n / 2, CD / 2)
        M.box(q.x - 0.15, q.x + 0.15, q.y - 0.15, q.y + 0.15, CZ - 0.06, CZ, 'downlight', skip=('T',))
for s0, s1 in ((0.0, 1.5), (SP - 1.5, SP + 2.0), (SP + 24.5, L)):   # the brown panels where the shop fronts end
    wall(WEST.at(s0, 0.02), WEST.at(s1, 0.02), WS, CZ, 'panel')

# ---- 4. the signs on the fascia ----------------------------------------------------------------
FM = (CZ + WT) / 2
O = CD + 0.03
# Pets Are People Too: the long charcoal panel, PETS and ARE PEOPLE TOO in gold, the dog between
a, b, A, B = WEST.at(1.2, CD), WEST.at(13.4, CD), WEST.at(1.2, CD + 0.1), WEST.at(13.4, CD + 0.1)
z0, z1 = FM - 0.6, FM + 0.6
M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), 'pets_panel')
M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), 'pets_panel')
M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), 'pets_panel')
M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), 'pets_panel')
letters(WEST, 3.55, CD + 0.12, FM, 'PETS', 0.1, 'gold')
cutout_dog(WEST, 5.3, CD + 0.14, FM - 0.75, 2.1, 'cutout')
letters(WEST, 9.9, CD + 0.12, FM, 'ARE PEOPLE TOO', 0.05, 'gold')
# DOLLAR TREE in green slanted capitals straight on the fascia
letters(WEST, SP + 14.4, O, FM, 'DOLLAR TREE', 0.15, 'dt_letters', slant=0.25)

# ---- 5. the walk along the front, raised where the ground falls away to the south --------------
c = [WEST.at(0.0, 0.0), WEST.at(0.0, CD + 0.6), WEST.at(WEST.L, CD + 0.6), WEST.at(WEST.L, 0.0)]
slab(c, ZB + 2.0, FL - 0.02, 'walk', bottom=False)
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
