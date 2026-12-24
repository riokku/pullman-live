# Builds the shop block at 400 East Main Street, home of Mang's Sushi and Lilly Bee's, for Pullman
# Live (decision 0158): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 36 m by 23 m, its long south side on East Main Street, its
# west end on Spring Street, its back to the river. Its look is matched to written street-level
# notes taken from Street View pictures of July 2025:
#   - red brick under full glass shop fronts, "400" in grey on the corner pier;
#   - the corner shop's upper wall painted grey-blue, round the corner onto Spring Street, and the
#     rest painted white with two square diamond-lattice vents;
#   - a flat white metal canopy along the whole front with a slate-blue band and a thin teal edge,
#     hung on diagonal rods, with lamps under it;
#   - Lilly Bee's recessed glass door at the left of its windows, "LILY BEE'S" (one l, as on the
#     glass) in gold with a small bee, and a black A-frame with "LB" on the pavement;
#   - a flat roof behind a plain parapet.
# In July 2025 the corner shop was still Thomas Hammer Coffee, now closed. Mang's Sushi's sign
# wasn't up yet, so "MANG'S SUSHI" in plain white letters where the old name was is a guess
# (decision 0158).
#
# The back and the plaza side follow the Downtown Pullman Association's and Pullman Arts Foundation's
# photos (decision 0237): the Riverside Mural round two rows of windows over the old stone footing,
# and the bright mural on Pine Street Plaza round five windows and the glass entrance, between
# light-blue piers. mangs_murals.py holds the pictures. The roof follows the aerial photo.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The block is built in its own frame (u along East
# Main Street towards the east, v back from it towards the river) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I mangs_lilly_bees.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -121.4,131.4 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/mangs_lilly_bees.glb
import bpy, bmesh, sys, math, json, os, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'mangs_lilly_bees'
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mural_kit, mangs_murals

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
    'brick': ('brick', (0.42, 0.13, 0.09)),           # the red brick under the shop windows, and the back
    'white': ('stone', (0.86, 0.85, 0.82)),           # the upper wall, painted white (peeling in places)
    'blue': ('stone', (0.26, 0.33, 0.42)),            # the corner shop's grey-blue paint
    'wall': ('stone', (0.86, 0.85, 0.82)),            # the reveals round the windows and doors
    'wainscot': ('stone', (0.3, 0.28, 0.26)),
    'trim': ('trim', (0.22, 0.2, 0.18)),
    'coping': ('trim', (0.8, 0.78, 0.74)),
    'parapet': ('stone', (0.7, 0.69, 0.66)),
    'roof': ('flat_roof', (0.72, 0.72, 0.7)),         # the pale flat roof
    'canopy': ('trim', (0.88, 0.88, 0.86)),           # the white metal canopy
    'slate': ('trim', (0.16, 0.22, 0.32)),            # its slate-blue band
    'teal': ('trim', (0.05, 0.4, 0.38)),              # and the thin teal edge
    'rod': ('iron', (0.15, 0.15, 0.16)),
    'recess': ('stone', (0.7, 0.68, 0.64)),
    'vent': ('trim', (0.78, 0.77, 0.74)),             # the diamond-lattice vents
    'vent_dark': ('trim', (0.2, 0.2, 0.2)),
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.12, 0.12, 0.13)),
    'door': ('iron', (0.3, 0.3, 0.32)),
    'numbers': ('trim', (0.45, 0.45, 0.46)),          # 400 in grey on the corner pier
    'numbers_w': ('trim', (0.9, 0.9, 0.88)),
    'gold': ('trim', (0.85, 0.62, 0.18)),             # Lily Bee's in gold on the glass
    'bee': ('trim', (0.95, 0.75, 0.1)),
    'ink': ('trim', (0.02, 0.02, 0.02)),
    'step': ('stone', (0.55, 0.54, 0.5)),
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'letters_lit': ('lamp', (1.0, 0.97, 0.88)),
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'cap': ('trim', (0.85, 0.85, 0.83)),              # the white window frames and wall cap on the plaza
    'metal': ('iron', (0.5, 0.52, 0.53)),             # the entrance's grey metal
    'louvre': ('trim', (0.74, 0.77, 0.76)),           # the white slats over the back windows
    'slot': ('trim', (0.12, 0.16, 0.18)),             # the dark between them
    'footing': ('stone', (0.2, 0.19, 0.17)),          # the old stone footing by the river
    'pipe': ('iron', (0.2, 0.33, 0.24)),              # the pipe along the back, painted with the mural
    'pier': ('trim', (0.16, 0.5, 0.72)),              # the light-blue piers on the plaza
    **mangs_murals.RIVER, **mangs_murals.PLAZA, **mangs_murals.RACISM, **mangs_murals.RACISM,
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
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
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
CU, SU = 0.997, -0.0782   # u runs along East Main Street towards the east, v back towards the river


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -17.9, 17.9      # the west and east ends
V0, V1 = -11.6, 11.6      # the shop fronts on East Main Street and the back
FL = max(ground_l(u, V0) for u in (U0, -9, 0, 9, U1)) + 0.12   # the floor, at the street
WS = FL + 0.45            # the foot's top
RF = FL + 5.9             # the flat roof
PZ = FL + 6.4             # the parapet's top (the mural photo puts it about 6.8 m over the parking lot, the plaza doors a little lower)
CZ = FL + 3.3             # the canopy
CD = 1.8                  # how far it stands out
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


# ---- 2. the walls: full glass shop fronts over red brick, the upper wall painted ----------------
FRONT = Side((U0, V0), (U1, V0))     # on East Main Street
EAST = Side((U1, V0), (U1, V1))
BACK = Side((U1, V1), (U0, V1))      # towards the river
WEST = Side((U0, V1), (U0, V0))      # on Spring Street: the corner shop's side
GZ = FL + 0.6                        # the top of the brick under the shop windows
TZ = FL + 2.95                       # the top of the glass
SPLIT = 17.9                         # where the corner shop (Mang's, once the coffee shop) meets Lilly Bee's


def holed_by(side, z0, z1, holes, matfn):
    """A wall from z0 to z1 round its openings, painted by where along the side each piece is."""
    edges = sorted({0.0, side.L} | {h[0] for h in holes} | {h[1] for h in holes} | {SPLIT if side is FRONT else 0.0})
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
            wall(side.at(s0), side.at(s1), a, b, matfn((s0 + s1) / 2))


front_paint = lambda s: 'blue' if s < SPLIT else 'white'
# the front: the corner shop's glass front with its door, the pier between, Lilly Bee's glass front
# with its door recessed at the left
holes = []
windows(FRONT, [(0.8, 7.4), (9.6, 17.4)], holes, GZ, TZ)
door(FRONT, 7.6, 9.4, 'glass', glazed=True)
holes.append((7.6, 9.4, FL, FL + 2.25))
windows(FRONT, [(21.0, 35.2)], holes, GZ, TZ)
R0, R1, RD = 18.8, 20.8, 1.0          # Lilly Bee's recessed doorway
holes.append((R0, R1, FL - 0.02, TZ))
holed_by(FRONT, ZB, GZ, holes, lambda s: 'brick')
holed_by(FRONT, GZ, TZ, holes, lambda s: 'brick' if s < 0.8 or 17.4 < s < 21.0 else front_paint(s))
holed_by(FRONT, TZ, PZ, [], front_paint)
RB = Side(FRONT.at(R0, -RD), FRONT.at(R1, -RD))
door(RB, 0.2, 1.8, 'glass', glazed=True)
holed(RB, FL - 0.02, TZ, [(0.2, 1.8, FL, FL + 2.25)], 'recess')
wall(FRONT.at(R0, 0), FRONT.at(R0, -RD), FL - 0.02, TZ, 'recess')
wall(FRONT.at(R1, -RD), FRONT.at(R1, 0), FL - 0.02, TZ, 'recess')
M.quad((*FRONT.at(R0, -RD), TZ), (*FRONT.at(R1, -RD), TZ), (*FRONT.at(R1, 0), TZ), (*FRONT.at(R0, 0), TZ), 'recess')
M.box(U0 + R0, U0 + R1, V0, V0 + RD, ZB, FL - 0.02, 'step', skip=('B',))
letters(FRONT, 0.4, 0.02, FL + 2.1, '400', 0.028, 'numbers')          # 400 on the corner pier


def mural(side, layers, z0, z1, holes):
    """A painted wall: the mural's triangles, round its openings."""
    for pts, colour in mural_kit.paint((0, side.L, z0, z1), layers, holes):
        M.poly([(*side.at(s), z) for s, z in pts], colour)


def frame_box(side, s0, s1, z0, z1, o0, o1, mat, skip=''):
    """A box on a side, from o0 to o1 metres out; `skip` leaves out T(op), B(ottom), L, R."""
    p, q, P, Q = side.at(s0, o0), side.at(s1, o0), side.at(s0, o1), side.at(s1, o1)
    M.quad((*P, z0), (*Q, z0), (*Q, z1), (*P, z1), mat)
    if 'L' not in skip: M.quad((*p, z0), (*P, z0), (*P, z1), (*p, z1), mat)
    if 'R' not in skip: M.quad((*Q, z0), (*q, z0), (*q, z1), (*Q, z1), mat)
    if 'T' not in skip: M.quad((*P, z1), (*Q, z1), (*q, z1), (*p, z1), mat)
    if 'B' not in skip: M.quad((*p, z0), (*q, z0), (*Q, z0), (*P, z0), mat)


def window(side, s0, s1, z0, z1, pane, bar='cap'):
    """One window in its white frame, set back in the wall."""
    a, b, A, B = side.at(s0, -0.12), side.at(s1, -0.12), side.at(s0), side.at(s1)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), pane)
    M.quad((*A, z0), (*a, z0), (*a, z1), (*A, z1), bar)
    M.quad((*b, z0), (*B, z0), (*B, z1), (*b, z1), bar)
    M.quad((*A, z0), (*B, z0), (*b, z0), (*a, z0), bar)
    M.quad((*a, z1), (*b, z1), (*B, z1), (*A, z1), bar)
    for p, q, y0, y1 in ((s0 - .09, s1 + .09, z1, z1 + .09), (s0 - .09, s1 + .09, z0 - .1, z0), (s0 - .09, s0, z0, z1), (s1, s1 + .09, z0, z1)):
        frame_box(side, p, q, y0, y1, 0, .05, bar)


def louvres(side, s0, s1, z0, z1, n=6):
    """White slats over a window."""
    window(side, s0, s1, z0, z1, 'slot', 'louvre')
    for k in range(n):
        z, h = z0 + (z1 - z0) * (k + .18) / n, (z1 - z0) / n * .62
        a, b = side.at(s0, -.1), side.at(s1, -.1)
        c, d = side.at(s1, -.03), side.at(s0, -.03)
        M.quad((*d, z), (*c, z), (*b, z + h), (*a, z + h), 'louvre')


# the wall on Pine Street Plaza: five windows high up, the glass entrance under its flat canopy,
# and two light-blue piers, all in the mural
D0, D1, DT = 8.9, 13.7, FL + 2.45
high = [(s - .72, s + .72, FL + 3.1, FL + 4.65) for s in (2.8, 7.2, 11.6, 16.0, 20.4)]
door_hole = (D0, D1, FL, DT)
WF = FL + 0.25                        # the white foot under the mural
mural(WEST, mangs_murals.plaza(WEST.L, WF, PZ), WF, PZ, high + [door_hole])
holed(WEST, ZB, WF, [door_hole], 'cap')
for h in high:
    window(WEST, *h, 'glass')
ENTRY = Side(WEST.at(D0, .7), WEST.at(D1, .7))       # the entrance stands out in front of the wall
for a, b in ((WEST.at(D0), ENTRY.a), (ENTRY.a, ENTRY.b), (ENTRY.b, WEST.at(D1))):
    s = Side(a, b)
    wall(s.a, s.b, ZB, FL + .12, 'metal')
    M.quad((*s.a, FL + .12), (*s.b, FL + .12), (*s.b, DT), (*s.a, DT), 'glass')
    for p in ((0, s.L) if s.L < 1 else (0, 1.2, 2.4, 3.6, s.L)):
        frame_box(s, max(p - .06, 0), min(p + .06, s.L), FL + .12, DT, -.02, .04, 'metal', 'TB')
for z in (FL + 1.05, FL + 2.1):
    frame_box(ENTRY, 1.26, 3.54, z - .04, z + .04, 0, .04, 'metal', 'LR')
frame_box(WEST, D0 - .35, D1 + .35, DT, DT + .28, 0, 1.25, 'cap')                 # its canopy, on two rods
for s in (D0 + .4, D1 - .4):
    p, q, t = WEST.at(s, .03), WEST.at(s, 1.1), WEST.t * .025
    for k in (1, -1):
        M.quad((*(p - t * k), FL + 3.6), (*(q - t * k), DT + .28), (*(q + t * k), DT + .28), (*(p + t * k), FL + 3.6), 'rod')
for s in (5.0, 14.15):
    frame_box(WEST, s - .3, s + .3, ZB, FL + 4.3, 0, .22, 'pier', 'B')
    frame_box(WEST, s - .2, s + .2, FL + 4.3, FL + 4.85, 0, .14, 'pier', 'B')
M.quad((*WEST.at(17.5, .02), FL + 4.95), (*WEST.at(18.3, .02), FL + 4.95), (*WEST.at(18.3, .02), FL + 5.3), (*WEST.at(17.5, .02), FL + 5.3), 'vent')

# the end wall: the End Racism Now mural, above the roof of the lower building next door (decision
# 0242). Its foot is that roof's height; plain white shows along the wall's top.
EF, ET = PZ - 2.78, PZ - 0.26
holed(EAST, ZB, EF, [], 'white')
mural(EAST, mangs_murals.racism(EAST.L, EF, ET), EF, ET, [])
holed(EAST, ET, PZ, [], 'white')
frame_box(EAST, EAST.L - 1.0, EAST.L - .1, PZ, PZ + .5, -.75, 0, 'white', 'B')     # the block on its river corner

# the back: the Riverside Mural round two rows of windows, over the old stone footing. The upper
# windows by the plaza have dark glass and the rest white slats; most of the lower ones are boarded
# and painted over, so only their frames show.
MF = FL - 1.35
SPOTS = (2.6, 8.1, 13.6, 19.1, 24.8, 30.7)
upper = [(s - .5, s + .5, FL + 3.25, FL + 4.9) for s in SPOTS]
lower = [(s - .5, s + .5, FL - .3, FL + 1.35) for s in SPOTS]
real = lower[:1] + lower[4:]
mural(BACK, mangs_murals.riverside(BACK.L, MF, PZ), MF, PZ, upper + real)
holed(BACK, ZB, MF, [], 'footing')
frame_box(BACK, 0, BACK.L, MF - .18, MF, 0, .12, 'footing', 'BLR')
for i, h in enumerate(upper):
    window(BACK, *h, 'glass') if i > 3 else louvres(BACK, *h)
for h in real:
    louvres(BACK, *h)
for s0, s1, z0, z1 in lower[1:4]:
    for p, q, y0, y1 in ((s0 - .06, s1 + .06, z1, z1 + .06), (s0 - .06, s1 + .06, z0 - .06, z0), (s0 - .06, s0, z0, z1), (s1, s1 + .06, z0, z1)):
        frame_box(BACK, p, q, y0, y1, 0, .03, 'm_green')
for z in (FL + 1.95, FL + 2.12):       # two pipes along the wall
    frame_box(BACK, 0, BACK.L, z, z + .07, .05, .14, 'pipe', 'LR')

# two square diamond-lattice vents on the white upper wall over Lilly Bee's
for s in (24.0, 31.5):
    zc = FL + 4.35
    a, b = FRONT.at(s - 0.38, 0.02), FRONT.at(s + 0.38, 0.02)
    M.quad((*a, zc - 0.38), (*b, zc - 0.38), (*b, zc + 0.38), (*a, zc + 0.38), 'vent')
    for k in range(3):
        for j in range(3):
            cs, cz = s - 0.24 + 0.24 * j, zc - 0.24 + 0.24 * k
            M.poly([(*FRONT.at(cs, 0.03), cz - 0.1), (*FRONT.at(cs + 0.1, 0.03), cz), (*FRONT.at(cs, 0.03), cz + 0.1), (*FRONT.at(cs - 0.1, 0.03), cz)], 'vent_dark')

# ---- 3. the flat metal canopy along the whole front, hung on diagonal rods -----------------------
CZ = FL + 3.15
M.box(U0 + 0.1, U1 - 0.1, V0 - CD, V0, CZ, CZ + 0.3, 'canopy', skip=('N',))
M.quad((U0 + 0.08, V0 - CD - 0.01, CZ + 0.06), (U1 - 0.08, V0 - CD - 0.01, CZ + 0.06),
       (U1 - 0.08, V0 - CD - 0.01, CZ + 0.3), (U0 + 0.08, V0 - CD - 0.01, CZ + 0.3), 'slate')     # the slate-blue band
M.quad((U0 + 0.08, V0 - CD - 0.015, CZ), (U1 - 0.08, V0 - CD - 0.015, CZ),
       (U1 - 0.08, V0 - CD - 0.015, CZ + 0.06), (U0 + 0.08, V0 - CD - 0.015, CZ + 0.06), 'teal')  # its thin teal edge
for u in [U0 + 1.0 + 3.2 * k for k in range(12)]:                       # the diagonal rods
    p, q = (V0, CZ + 1.45), (V0 - CD + 0.15, CZ + 0.3)
    M.quad((u, p[0], p[1]), (u, q[0], q[1]), (u, q[0], q[1] + 0.05), (u, p[0], p[1] + 0.05), 'rod')
    M.quad((u, p[0], p[1] + 0.05), (u, q[0], q[1] + 0.05), (u, q[0], q[1]), (u, p[0], p[1]), 'rod')
for u in (-12.0, -4.0, 4.0, 12.0):           # its lights underneath
    M.poly([(u - 0.25, V0 - 0.6, CZ - 0.02), (u + 0.25, V0 - 0.6, CZ - 0.02),
            (u + 0.25, V0 - 1.1, CZ - 0.02), (u - 0.25, V0 - 1.1, CZ - 0.02)][::-1], 'lamp')

# ---- 4. the signs ------------------------------------------------------------------------------------
letters(FRONT, 8.9, 0.02, FL + 4.3, "MANG'S SUSHI", 0.08, 'letters_lit')   # on the grey-blue upper wall
letters(FRONT, 27.6, -0.03, FL + 1.95, "LILY BEE'S", 0.05, 'gold')          # gold on Lilly Bee's window
a, b = FRONT.at(29.6, -0.03), FRONT.at(29.85, -0.03)                          # the little bee beside it
M.quad((*a, FL + 2.0), (*b, FL + 2.0), (*b, FL + 2.16), (*a, FL + 2.16), 'bee')
for s in (29.68, 29.77):
    a, b = FRONT.at(s, -0.025), FRONT.at(s + 0.035, -0.025)
    M.quad((*a, FL + 2.0), (*b, FL + 2.0), (*b, FL + 2.16), (*a, FL + 2.16), 'ink')
u, g = U0 + 22.2, ground_l(U0 + 22.2, V0 - 1.0)                              # the black A-frame with LB
M.quad((u - 0.3, V0 - 1.15, g), (u + 0.3, V0 - 1.15, g), (u + 0.3, V0 - 0.95, g + 0.9), (u - 0.3, V0 - 0.95, g + 0.9), 'ink')
M.quad((u + 0.3, V0 - 0.75, g), (u - 0.3, V0 - 0.75, g), (u - 0.3, V0 - 0.95, g + 0.9), (u + 0.3, V0 - 0.95, g + 0.9), 'ink')
letters(Side((u - 0.3, V0 - 1.08), (u + 0.3, V0 - 1.08)), 0.3, 0.0, g + 0.55, 'LB', 0.035, 'numbers_w')

# ---- 5. the flat roof inside its parapet ----------------------------------------------------------
IN = 0.3
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'parapet')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')
# the roof as the aerial photo shows it: a row of vents and small units down the east part, a hatch
# and two units in the corner shop's part, and the low walls between them
for u, v, w, d, h in ((9.4, 5.6, 1.3, 1.5, .8), (9.6, 2.0, 1.2, .8, .5), (9.4, -.6, 1.4, 1.0, .7), (7.2, -.4, .5, .5, .6), (3.6, 3.0, 1.0, .7, .5),
                      (-11.0, -2.8, 2.2, 2.0, 1.0), (-7.0, -3.6, 1.2, 1.4, .8), (-9.4, 5.0, .6, .6, .5)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
    if w > 1.1:
        M.quad((u - w * .35, v - d / 2 - .02, RF + h * .25), (u + w * .35, v - d / 2 - .02, RF + h * .25), (u + w * .35, v - d / 2 - .02, RF + h * .8), (u - w * .35, v - d / 2 - .02, RF + h * .8), 'slot')
M.box(-4.6, -4.35, -5.0, V1 - IN, RF, RF + .25, 'coping', skip=('B', 'N'))
M.box(-14.0, 1.5, -5.2, -5.0, RF, RF + .3, 'coping', skip=('B',))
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
