# Builds the building on Stadium Way that holds Minh's Restaurant for Pullman Live (decision 0141):
# its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a one-storey row of shops of about 45 m along its parking lot
# (south-west) and 40 m along Stadium Way (south-east), with a jagged north side cut into the hill.
# Minh's Restaurant is at its south corner, facing Stadium Way. Its look follows written notes
# taken from street-level photos (September 2025):
#   - cream painted concrete block walls with maroon trim along the roof edges; a white upper
#     storey with maroon trim set back above Minh's, with a dark red billboard on it;
#   - Minh's: a deep flat canopy on maroon steel posts with a maroon edge band and a long white
#     sign board, MINH'S RESTAURANT & CAFE on it in dark navy; a big corner window over a glass-block
#     panel under a rounded red awning with RESTAURANT & CAFE in white; a black banner in its
#     window with MINH'S in red-orange; punched windows with dark frames, and the door under the
#     canopy; a small cream sign standing out from its west end wall; blue planters by the corner;
#   - the other shops' fronts along the parking lot and Stadium Way, each shop's floor stepping
#     down with the ground, which falls about 2 m along the lot, in the same cream and maroon;
#     their names are not in the notes, so their sign boards are left plain;
#   - plain walls round the back, the hill rising against them, with back doors where the ground
#     is low enough, and a white flat roof with units dotted about, as in the aerial view.
# The letters are plain block capitals; no logos are copied.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The walls follow the outline's sides, so the
# building is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I minhs_restaurant.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 304.34,-1017.92 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/minhs_restaurant.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'minhs_restaurant'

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
    'wall': ('brick', (0.86, 0.78, 0.6)),             # the cream painted concrete block
    'brick': ('brick', (0.74, 0.66, 0.5)),            # the block foot under the shop windows
    'coping': ('trim', (0.36, 0.05, 0.05)),           # the maroon trim along the roof edges
    'sill': ('trim', (0.8, 0.77, 0.7)),               # the pale sills
    'band': ('siding', (0.36, 0.05, 0.05)),           # the maroon band along the top of the wall
    'awning': ('iron', (0.36, 0.05, 0.05)),           # the maroon canopies and posts
    'upper': ('stone', (0.9, 0.87, 0.78)),            # the white upper storey
    'glassblock': ('trim', (0.7, 0.78, 0.8)),         # the glass-block panel under the corner window
    'red_awning': ('wood', (0.6, 0.04, 0.03)),        # the rounded red fabric awning
    'banner': ('trim', (0.03, 0.03, 0.035)),          # the black window banner
    'hess': ('trim', (0.3, 0.02, 0.02)),              # the dark red billboard
    'hess_edge': ('trim', (0.03, 0.03, 0.03)),        # its black edge
    'planter': ('trim', (0.08, 0.2, 0.5)),            # the blue planters
    'shrub': ('wood', (0.12, 0.3, 0.08)),
    'flat': ('flat_roof', (0.76, 0.76, 0.74)),        # the white flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'door': ('siding', (0.42, 0.38, 0.3)),            # the back doors
    'board': ('trim', (0.86, 0.84, 0.78)),            # the other shops' plain sign boards
    'cream_sign': ('trim', (0.9, 0.84, 0.66)),        # the small sign on the west end wall
    'navy': ('trim', (0.02, 0.03, 0.12)),             # navy letters
    'board_lit': ('lamp', (1.0, 0.98, 0.94)),         # Minh's white sign board, lit after dark
    'white_lit': ('lamp', (1.0, 0.98, 0.94)),         # white letters, lit after dark
    'orange_lit': ('lamp', (1.0, 0.3, 0.06)),         # MINH'S in red-orange, lit after dark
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
    '&': ['.XX..', 'X..X.', '.XX..', '.X...', 'X.X.X', 'X..X.', '.XX.X'],
    '?': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.....', '..X..'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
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
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    "'": ['..X..', '..X..', '.X...', '.....', '.....', '.....', '.....'],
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


# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ------------------------
OUT = [(11.26, 5.28), (10.26, 3.08), (1.46, 7.08), (-0.14, 3.68), (-10.74, 8.58), (-20.04, 10.08),
       (-30.44, -11.32), (10.56, -31.02), (27.86, 4.58)]
SIDES = [Side(OUT[i], OUT[(i + 1) % len(OUT)]) for i in range(len(OUT))]
N1, N2, N3, N4, N5, NW, LOT, ST, NE = SIDES   # the jagged north side (five parts), the north-west end,
                                              # the parking-lot front, the Stadium Way front, the north-east end
WT = 6.1               # the parapet's top (Z = 0 is the lowest ground, at the south corner)
RF = 5.7               # the flat roof behind it
FL = 0.0               # the floor of the shop being built (set for each shop)


def inset(poly, d):
    """The outline moved d metres inwards (mitred corners)."""
    n = len(poly)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(poly[i - 1]), Vector(poly[i]), Vector(poly[(i + 1) % n])
        t0, t1 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n0, n1 = Vector((-t0.y, t0.x)), Vector((-t1.y, t1.x))     # inward normals (anticlockwise)
        m = (n0 + n1).normalized()
        out.append(p1 + m * d / max(0.3, m.dot(n0)))
    return [(p.x, p.y) for p in out]


def flat(poly, z, mat):
    """A flat face over a (possibly concave) outline, facing up."""
    verts = [Vector(p) for p in poly]
    ov, oe, of_, *_ = geometry.delaunay_2d_cdt(verts, [], [list(range(len(poly)))], 1, 1e-4, True)
    for f in of_:
        pts = [(ov[i].x, ov[i].y, z) for i in f]
        area = sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))
        M.poly(pts if area > 0 else list(reversed(pts)), mat)


def rbox(side, s0, s1, d0, d1, z0, z1, mat, skip_bottom=True):
    """A box square to a side: s0..s1 along it, d0..d1 in from it (negative d is outside)."""
    c = [side.at(s0, -d0), side.at(s1, -d0), side.at(s1, -d1), side.at(s0, -d1)]
    M.poly([(*p, z1) for p in reversed(c)], mat)
    if not skip_bottom:
        M.poly([(*p, z0) for p in c], mat)
    for k in range(4):
        a, b = c[k], c[(k + 1) % 4]
        M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), mat)


def side_ground(side, s0, s1):
    """The highest ground along a side between s0 and s1."""
    return max(ground(*side.at(s0 + (s1 - s0) * k / 6)) for k in range(7))


# ---- 2. the shops, along the parking lot and Stadium Way ---------------------------------------
def shop(side, s0, s1, door_at, sign=None, wide=False):
    """One shop between s0 and s1, its floor just above the highest ground along it: shop windows
    over a brick foot, a pair of glass doors at door_at (a fraction of its width; None for none),
    a maroon awning, and the wall above with the maroon band and a sign board."""
    global FL
    FL = side_ground(side, s0, s1) + 0.08
    sill, head = FL + 0.45, FL + 2.9
    a0, a1 = s0 + 0.35, s1 - 0.35
    m = None if door_at is None else a0 + (a1 - a0) * door_at
    gap = () if m is None else ((m - 1.0, m + 1.0),)
    # the brick foot, the window piers at the shop's ends, and the wall above the windows
    edges = sorted({s0, s1} | {g for gg in gap for g in gg})
    for p, q in zip(edges, edges[1:]):
        if not any(g[0] <= p + 1e-6 and g[1] >= q - 1e-6 for g in gap):
            wall(side.at(p), side.at(q), ZB, sill, 'brick')
    for p, q in ((s0, a0), (a1, s1)):
        wall(side.at(p), side.at(q), sill, head, 'wall')
    wall(side.at(s0), side.at(s1), head, WT, 'wall')
    c, d = side.at(s0, 0.04), side.at(s1, 0.04)
    M.quad((*c, sill - 0.04), (*d, sill - 0.04), (*d, sill + 0.03), (*c, sill + 0.03), 'sill')
    if m is None:
        glass_wall(side, a0, a1, sill, head, step=1.8)
    else:
        door(side, m - 1.0, m + 1.0, 'glass', glazed=True)
        p, q = side.at(m - 1.0, -0.05), side.at(m + 1.0, -0.05)
        M.quad((*p, FL + 2.25), (*q, FL + 2.25), (*q, head), (*p, head), lit())
        glass_wall(side, a0, m - 1.0, sill, head, step=1.8)
        glass_wall(side, m + 1.0, a1, sill, head, step=1.8)
    # the awning over the shop front
    rbox(side, s0 + 0.15, s1 - 0.15, -1.6, 0.0, FL + 3.0, FL + 3.18, 'awning', skip_bottom=False)
    # the maroon band along the top of the wall, and the sign board on it
    band(side.at(s0), side.at(s1), WT - 0.6, WT - 0.15, 0.08, 'band', ends=False)
    z0, z1 = FL + 3.55, min(FL + 4.55, WT - 0.35)
    mid = (s0 + s1) / 2
    if sign:
        half = min((s1 - s0) / 2 - 0.4, 0.09 * (6 * len(sign) - 1) / 2 + 0.6)
        rbox(side, mid - half, mid + half, -0.24, -0.1, z0, z1, 'minh')
        letters(side, mid, 0.26, (z0 + z1) / 2, sign, 0.09, 'letters_lit', tip=0.05)
    else:
        half = min(2.4, (s1 - s0) / 2 - 1.0)
        rbox(side, mid - half, mid + half, -0.22, -0.1, z0, z1, 'board')


LOT_CUTS = [0.0, 8.0, 16.0, 24.0, 31.0, LOT.L]
for k, (s0, s1) in enumerate(zip(LOT_CUTS, LOT_CUTS[1:4 + 1])):
    if k < 4:
        shop(LOT, s0, s1, [0.5, 0.35, 0.65, 0.5][k])
ST_CUTS = [0.0, 13.0, 26.0, ST.L]
for k, (s0, s1) in enumerate(zip(ST_CUTS, ST_CUTS[1:])):
    if k > 0:
        shop(ST, s0, s1, [None, 0.4, 0.6][k])
for sd, cuts in ((LOT, LOT_CUTS), (ST, ST_CUTS)):    # the piers between the shops, to the top
    for c in cuts[1:-1]:
        pier(sd, c, 0.6, 0.14, ZB, WT - 0.15, 'wall')


# ---- 2b. Minh's, at the south corner: its front on Stadium Way and its west end on the lot -----
def punched(side, s0, s1, z0, z1, banner=False):
    """A punched window with a dark frame and a pale sill (the wall round it is built separately)."""
    glass_wall(side, s0, s1, z0, z1, step=1.2)
    a, b = side.at(s0 - 0.05, 0.05), side.at(s1 + 0.05, 0.05)
    M.quad((*a, z0 - 0.08), (*b, z0 - 0.08), (*b, z0), (*a, z0), 'sill')


MF = side_ground(ST, 0.0, 13.0) + 0.08         # Minh's floor
FL = MF
CW = (0.25, 3.4)                               # the corner window, along Stadium Way
W1, DR, W2 = (4.2, 6.0), (6.6, 8.4), (9.0, 12.4)
CZ = MF + 3.0                                  # the canopy's underside
holes = [(CW[0], CW[1], MF + 0.9, MF + 2.8), (W1[0], W1[1], MF + 0.9, MF + 2.5),
         (DR[0], DR[1], MF, MF + 2.25), (W2[0], W2[1], MF + 0.9, MF + 2.5)]
holed_wall = sorted({0.0, 13.0} | {h[0] for h in holes} | {h[1] for h in holes})
for p, q in zip(holed_wall, holed_wall[1:]):
    spans = [(ZB, WT)]
    for h in holes:
        if h[0] <= p + 1e-6 and h[1] >= q - 1e-6:
            spans = [(ZB, h[2]), (h[3], WT)]
    for z0, z1 in spans:
        wall(ST.at(p), ST.at(q), z0, z1, 'wall')
glass_wall(ST, CW[0], CW[1], MF + 0.9, MF + 2.8, step=1.0)
a, b = ST.at(CW[0], 0.02), ST.at(CW[1], 0.02)                  # the glass-block panel under it
M.quad((*a, MF + 0.12), (*b, MF + 0.12), (*b, MF + 0.85), (*a, MF + 0.85), 'glassblock')
for k in range(1, 8):
    p_ = ST.at(CW[0] + (CW[1] - CW[0]) * k / 8, 0.03)
    q_ = ST.at(CW[0] + (CW[1] - CW[0]) * k / 8 + 0.03, 0.03)
    M.quad((*p_, MF + 0.12), (*q_, MF + 0.12), (*q_, MF + 0.85), (*p_, MF + 0.85), 'sill')
punched(ST, *W1, MF + 0.9, MF + 2.5)
punched(ST, *W2, MF + 0.9, MF + 2.5)
door(ST, *DR, 'glass', glazed=True)
# the black banner inside the right-hand window: MINH'S in red-orange, the cuisine in white
a, b = ST.at(W2[0] + 0.15, -0.03), ST.at(W2[1] - 0.15, -0.03)
M.quad((*a, MF + 1.0), (*b, MF + 1.0), (*b, MF + 2.35), (*a, MF + 2.35), 'banner')
mid = (W2[0] + W2[1]) / 2
letters(ST, mid, -0.02, MF + 1.95, "MINH'S", 0.075, 'orange_lit')
letters(ST, mid, -0.02, MF + 1.45, 'VIETNAMESE & ASIAN', 0.026, 'white_lit')
letters(ST, mid, -0.02, MF + 1.2, 'FUSION CUISINE', 0.026, 'white_lit')
# the deep flat canopy along the rest of the front on maroon posts, its maroon edge band and the
# long white sign board with MINH'S RESTAURANT & CAFE in dark navy
CD = 2.4
rbox(ST, 3.7, 13.0, -CD, 0.0, CZ, CZ + 0.3, 'awning', skip_bottom=False)
for sp in (4.0, 8.5, 12.7):
    a = ST.at(sp, CD - 0.15)
    M.box(a.x - 0.09, a.x + 0.09, a.y - 0.09, a.y + 0.09, MF, CZ, 'awning', skip=('T', 'B'))
rbox(ST, 3.8, 12.9, -(CD + 0.12), -CD, CZ + 0.3, CZ + 1.05, 'board_lit')
letters(ST, 8.35, CD + 0.13, CZ + 0.67, "MINH'S RESTAURANT & CAFE", 0.06, 'navy')
# the rounded red awning over the corner window, with RESTAURANT & CAFE in white on its front
prof = [(0.0, CZ + 0.15), (0.45, CZ - 0.05), (0.8, CZ - 0.35), (1.0, CZ - 0.75), (1.05, CZ - 1.05)]
for (oa, za), (ob, zb) in zip(prof, prof[1:]):
    p0, p1, q0, q1 = ST.at(CW[0] - 0.1, oa), ST.at(CW[1] + 0.1, oa), ST.at(CW[0] - 0.1, ob), ST.at(CW[1] + 0.1, ob)
    M.quad((*p0, za), (*q0, zb), (*q1, zb), (*p1, za), 'red_awning')
    M.quad((*p1, za - 0.02), (*q1, zb - 0.02), (*q0, zb - 0.02), (*p0, za - 0.02), 'red_awning')
for s_, sg in ((CW[0] - 0.1, -1), (CW[1] + 0.1, 1)):           # its rounded ends
    pts = [(*ST.at(s_, o), z) for o, z in prof] + [(*ST.at(s_, 0.0), CZ - 1.05)]
    M.poly(pts if sg > 0 else pts[::-1], 'red_awning')
letters(ST, (CW[0] + CW[1]) / 2, 1.07, CZ - 0.86, 'RESTAURANT & CAFE', 0.028, 'white_lit')
# blue planters by the corner, each with a shrub
for sp in (0.6, 3.0):
    a = ST.at(sp, 1.0)
    g = ground(*a)
    M.box(a.x - 0.35, a.x + 0.35, a.y - 0.35, a.y + 0.35, g - 0.2, g + 0.55, 'planter', skip=('B',))
    M.sphere((a.x, a.y, g + 0.85), 0.42, 'shrub')

# Minh's west end, on the lot: block wall with the corner window turning onto it, a punched
# window, and the small cream sign standing out from the wall
L0 = LOT_CUTS[4]
FE = side_ground(LOT, L0, LOT.L) + 0.08
holes = [(LOT.L - 2.6, LOT.L - 0.25, MF + 0.9, MF + 2.8), (L0 + 4.0, L0 + 6.0, FE + 0.9, FE + 2.5)]
edges = sorted({L0, LOT.L} | {h[0] for h in holes} | {h[1] for h in holes})
for p, q in zip(edges, edges[1:]):
    spans = [(ZB, WT)]
    for h in holes:
        if h[0] <= p + 1e-6 and h[1] >= q - 1e-6:
            spans = [(ZB, h[2]), (h[3], WT)]
    for z0, z1 in spans:
        wall(LOT.at(p), LOT.at(q), z0, z1, 'wall')
glass_wall(LOT, LOT.L - 2.6, LOT.L - 0.25, MF + 0.9, MF + 2.8, step=1.0)
a, b = LOT.at(LOT.L - 2.6, 0.02), LOT.at(LOT.L - 0.25, 0.02)
M.quad((*a, MF + 0.12), (*b, MF + 0.12), (*b, MF + 0.85), (*a, MF + 0.85), 'glassblock')
punched(LOT, L0 + 4.0, L0 + 6.0, FE + 0.9, FE + 2.5)
sp = LOT.L - 4.2                                    # the small cream sign, sticking out from the wall
a, b = LOT.at(sp, 0.1), LOT.at(sp, 1.3)
for off, sgn in ((0.06, 1), (-0.06, -1)):
    t = LOT.t * off
    q = [(*(a + t), MF + 2.9), (*(b + t), MF + 2.9), (*(b + t), MF + 3.8), (*(a + t), MF + 3.8)]
    M.poly(q if sgn > 0 else q[::-1], 'cream_sign')
for sgn in (1, -1):
    blade = Side(a + LOT.t * 0.07 * sgn, b + LOT.t * 0.07 * sgn) if sgn > 0 else Side(b - LOT.t * 0.07, a - LOT.t * 0.07)
    letters(blade, 0.6, 0.0, MF + 3.45, "MINH'S", 0.032, 'navy')

# the corner pier where the two fronts meet
pier(ST, 0.12, 0.25, 0.1, ZB, WT - 0.15, 'wall')
# the band along the top of Minh's walls, in maroon
band(ST.at(0.0), ST.at(13.0), WT - 0.6, WT - 0.15, 0.08, 'band', ends=False)
band(LOT.at(L0), LOT.at(LOT.L), WT - 0.6, WT - 0.15, 0.08, 'band', ends=False)

# the white upper storey set back above Minh's, with maroon trim, two windows on Stadium Way and
# the dark red billboard on its front
UZ = RF + 3.0
rbox(ST, 1.5, 12.0, 3.0, 11.0, RF, UZ, 'upper')
c = [ST.at(1.4, -2.9), ST.at(12.1, -2.9), ST.at(12.1, -11.1), ST.at(1.4, -11.1)]
for k in range(4):
    a, b = c[k], c[(k + 1) % 4]
    M.quad((*b, UZ - 0.3), (*a, UZ - 0.3), (*a, UZ), (*b, UZ), 'coping')
M.poly([(*p_, UZ + 0.001) for p_ in reversed(c)], 'coping')
for w0, w1 in ((2.2, 3.6), (10.0, 11.4)):
    a, b = ST.at(w0, -2.98), ST.at(w1, -2.98)
    M.quad((*a, RF + 1.0), (*b, RF + 1.0), (*b, RF + 2.3), (*a, RF + 2.3), lit())
rbox(ST, 4.0, 9.6, 2.75, 3.0, RF + 0.6, RF + 2.4, 'hess_edge')
rbox(ST, 4.1, 9.5, 2.73, 2.75, RF + 0.7, RF + 2.3, 'hess')
letters(ST, 6.8, -2.71, RF + 1.85, 'IN A MESS?', 0.06, 'white_lit')
letters(ST, 6.8, -2.71, RF + 1.2, 'CALL HESS.', 0.06, 'white_lit')

# ---- 3. the back: plain walls, the hill against them, back doors where the ground allows -------
for sd in (N1, N2, N3, N4, N5, NW):
    wall(sd.a, sd.b, ZB, WT, 'wall')
NE_DOORS = (3.0, 9.0)
edges = sorted({0.0, NE.L} | {s for d in NE_DOORS for s in (d, d + 1.0)})
for s0, s1 in zip(edges, edges[1:]):
    if any(d <= s0 + 1e-6 and d + 1.0 >= s1 - 1e-6 for d in NE_DOORS):
        FL = ground(*NE.at((s0 + s1) / 2)) + 0.08
        wall(NE.at(s0), NE.at(s1), FL + 2.25, WT, 'wall')
        door(NE, s0, s1, 'door')
    else:
        wall(NE.at(s0), NE.at(s1), ZB, WT, 'wall')
for sd in (N1, N2, N3, N4, N5, NW, NE):
    band(sd.a, sd.b, WT - 0.3, WT, 0.08, 'coping', ends=False)
for sd, s in ((NW, 6.0), (NW, 18.0), (N4, 4.0), (NE, 14.0)):     # downpipes
    a = sd.at(s, 0.12)
    M.box(a.x - 0.07, a.x + 0.07, a.y - 0.07, a.y + 0.07, ZB, WT - 0.3, 'kit', skip=('T', 'B'))

# ---- 4. the parapet and the white roof ----------------------------------------------------------
IN = inset(OUT, 0.3)
for i in range(len(OUT)):
    a, b = Vector(OUT[i]), Vector(OUT[(i + 1) % len(OUT)])
    c, d = Vector(IN[(i + 1) % len(OUT)]), Vector(IN[i])
    M.quad((*a, WT), (*b, WT), (*c, WT), (*d, WT), 'coping')
    M.quad((*d, WT), (*c, WT), (*c, RF), (*d, RF), 'wall')
flat(IN, RF, 'flat')
# the seams between the roof's sections, and the units dotted over it, as in the aerial view
rbox(LOT, 16.0, 16.4, 1.0, 22.0, RF, RF + 0.15, 'coping')
rbox(LOT, 31.0, 31.4, 1.0, 30.0, RF, RF + 0.15, 'coping')
for s, d, sz in ((5.0, 6.0, 1.4), (10.0, 12.0, 1.2), (13.0, 5.0, 1.6), (20.0, 8.0, 1.2), (24.0, 15.0, 1.4),
                 (28.0, 22.0, 1.2), (35.0, 6.0, 1.6), (38.0, 14.0, 1.2), (40.0, 24.0, 1.4), (34.0, 30.0, 1.2)):
    rbox(LOT, s, s + sz, d, d + sz * 0.8, RF, RF + 0.9, 'kit')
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
