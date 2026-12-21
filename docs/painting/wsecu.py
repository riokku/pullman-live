# Builds the WSECU building on the corner of SE Brelsford Drive, by Bishop Boulevard, for Pullman
# Live (decision 0146): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 43 m by 29 m, made of three parts, a west block, a longer
# east block and a wing standing out to the south into the parking lot; its east end faces Brelsford
# Drive. Its look is matched to written street-level notes taken from Street View pictures of July
# 2025, from Brelsford Drive:
#   - tan-beige lap siding with white trim over a stacked stone base, and a flat roof with a plain
#     edge;
#   - punched windows in pairs with dark frames, each under a brown standing-seam metal shed awning
#     on dark brackets;
#   - a green box sign with WSECU in white capitals high on the end facing Brelsford Drive, lit
#     after dark;
#   - the glass entry at that end's right-hand corner, under a porch with a pitched brown metal roof
#     on square stacked-stone pillars, with a smaller green sign on its gable;
#   - gravel beds and shrubs along the street.
# The other sides weren't in view: their doors and windows, the gabled porch on the north side (from
# the aerial view, perhaps the drive-through) and the awning over the wing's doors are guesses.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# it, a little south of east, v across it towards the north) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and the signs' letters that light up ('..._lamp').
#
# usage: python -I wsecu.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -173.86,1820.44 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wsecu.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'wsecu'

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
    'wall': ('siding', (0.6, 0.5, 0.36)),             # the tan-beige lap siding
    'wainscot': ('stone', (0.4, 0.36, 0.31)),         # the stacked stone base and pillars
    'coping': ('trim', (0.84, 0.83, 0.8)),            # the white trim: corner boards, the roof's edge, the cap on the stone
    'flat': ('flat_roof', (0.72, 0.72, 0.7)),         # the flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'metal': ('siding', (0.24, 0.13, 0.06)),          # the brown standing-seam metal of the porch roofs and the awnings
    'soffit': ('trim', (0.62, 0.6, 0.55)),            # the porch ceilings
    'bracket': ('iron', (0.08, 0.08, 0.09)),          # the dark awning brackets
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'door': ('siding', (0.42, 0.4, 0.36)),            # the service door
    'green': ('trim', (0.02, 0.22, 0.1)),             # the green WSECU signs
    'walk': ('trim', (0.6, 0.6, 0.58)),               # the concrete walks
    'gravel': ('stone', (0.5, 0.48, 0.44)),           # the gravel beds
    'shrub': ('stone', (0.1, 0.22, 0.07)),
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # the white letters, lit after dark
    'lamp': ('lamp', (1.0, 0.9, 0.65)),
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
CU, SU = 0.9937, -0.1122    # u runs along the building a little south of east, v across it towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


OUT = [(-22.15, 13.25), (-22.15, -3.26), (-3.4, -3.26), (-3.45, -5.1), (1.38, -5.1), (1.38, -15.5),
       (11.85, -15.5), (11.85, -4.85), (20.94, -4.85), (20.94, 8.4), (-2.9, 8.4), (-2.9, 7.05),
       (-5.67, 7.05), (-5.67, 13.25)]
SIDES = [Side(OUT[i], OUT[(i + 1) % len(OUT)]) for i in range(len(OUT))]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.7          # the stone foot's top
WL, WH = FL + 0.9, FL + 2.5          # the office windows' sills and heads
ZT = FL + 4.4          # the flat roof's plain edge, where the walls stop


def convex(i):
    """Whether the outline turns left (outwards) at corner i."""
    a, b, c = Vector(OUT[i - 1]), Vector(OUT[i]), Vector(OUT[(i + 1) % len(OUT)])
    t0, t1 = b - a, c - b
    return t0.x * t1.y - t0.y * t1.x > 0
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
    """The brick foot and the cream wall above it, up to the mansard, round the openings."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, ZT, holes, 'wall')
    a, b = side.at(0, 0.04), side.at(side.L, 0.04)
    M.quad((*a, WS - 0.03), (*b, WS - 0.03), (*b, WS + 0.04), (*a, WS + 0.04), 'coping')


def shopfront(side, s0, d0, d1, s1):
    """Big windows from s0 to s1 round a pair of glass doors from d0 to d1, with a transom over them."""
    glass_wall(side, s0, d0, WS, WH, step=1.5)
    door(side, d0, d1, 'glass', glazed=True)
    glass_wall(side, d0, d1, FL + 2.25, WH, step=2.0)
    glass_wall(side, d1, s1, WS, WH, step=1.5)
    return [(s0, d0, WS, WH), (d0, d1, FL, WH), (d1, s1, WS, WH)]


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



def pairs(spans):
    """Each wide opening as a pair of windows with a strip of wall between."""
    out = []
    for s0, s1 in spans:
        m = (s0 + s1) / 2
        out += [(s0, m - 0.15), (m + 0.15, s1)]
    return out


def shed_awning(side, s0, s1, z, out=0.75, drop=0.35):
    """A brown metal shed awning over a window, on two dark brackets."""
    a, b = side.at(s0 - 0.12, 0), side.at(s1 + 0.12, 0)
    A, B = side.at(s0 - 0.12, out), side.at(s1 + 0.12, out)
    M.quad((*A, z - drop), (*B, z - drop), (*b, z), (*a, z), 'metal')
    M.quad((*a, z - 0.03), (*b, z - 0.03), (*B, z - drop - 0.03), (*A, z - drop - 0.03), 'metal')
    wall(A, B, z - drop - 0.1, z - drop, 'metal')
    for q in (s0, s1):
        tri = [(*side.at(q, 0), z - 0.5), (*side.at(q, out * 0.85), z - drop * 0.9), (*side.at(q, 0), z - 0.05)]
        M.poly(tri, 'bracket')
        M.poly(list(reversed(tri)), 'bracket')


def porch(side, g0, g1, gd, ze, zr, pillars=True):
    """A porch standing out from a wall, its gable facing out, under a brown metal roof on stone pillars."""
    L1, R1 = side.at(g0, gd), side.at(g1, gd)
    m0, m1 = side.at((g0 + g1) / 2, 0), side.at((g0 + g1) / 2, gd + 0.3)
    L1o, R1o = side.at(g0 - 0.3, gd + 0.3), side.at(g1 + 0.3, gd + 0.3)
    L0o, R0o = side.at(g0 - 0.3, 0), side.at(g1 + 0.3, 0)
    M.poly([(*L0o, ze), (*L1o, ze), (*m1, zr), (*m0, zr)], 'metal')
    M.poly([(*R1o, ze), (*R0o, ze), (*m0, zr), (*m1, zr)], 'metal')
    M.poly([(*m0, zr), (*m1, zr), (*L1o, ze), (*L0o, ze)], 'soffit')
    M.poly([(*m1, zr), (*m0, zr), (*R0o, ze), (*R1o, ze)], 'soffit')
    mg = side.at((g0 + g1) / 2, gd)
    M.poly([(*L1, ze), (*R1, ze), (*mg, zr - 0.15)], 'wall')        # the gable's face, in siding
    M.poly([(*R1, ze), (*L1, ze), (*mg, zr - 0.15)], 'soffit')
    wall(L1, R1, ze - 0.25, ze, 'coping')                          # a white beam along its foot
    wall(R1, L1, ze - 0.25, ze, 'coping')
    if pillars:
        for q in (g0 + 0.3, g1 - 0.3):
            p = side.at(q, gd - 0.3)
            M.box(p.x - 0.28, p.x + 0.28, p.y - 0.28, p.y + 0.28, FL - 0.6, ze - 0.25, 'wainscot', skip=('B',))
    return mg


# ---- 2. the walls, side by side round the outline ------------------------------------------------
WINDOWS = {   # side: office windows (s0, s1), each a pair
    0: [(2.0, 5.0), (6.75, 9.75), (11.5, 14.5)],                 # the west block's west end
    1: [(1.5, 4.5), (6.0, 9.0), (10.5, 13.5)],                   # its south side, by the lot
    3: [(1.0, 3.8)],
    4: [(1.5, 4.5), (6.0, 9.0)],                                 # the wing's west side
    6: [(1.65, 4.65), (6.15, 9.15)],                             # its east side
    7: [(1.5, 4.0), (5.0, 7.5)],
    8: [(1.4, 4.4), (5.6, 8.6)],                                 # the east end, facing Brelsford Drive
    9: [(1.5, 4.5), (6.0, 9.0), (10.5, 13.0), (19.0, 22.0)],     # the north side
    12: [(1.5, 4.7)],
    13: [(1.5, 4.5), (6.0, 9.0), (10.5, 13.5)],                  # the west block's north side
}
holes = {i: [] for i in range(len(SIDES))}
for i, ws in WINDOWS.items():
    for s0, s1 in pairs(ws):
        glass_wall(SIDES[i], s0, s1, WL, WH, step=1.5)
        holes[i].append((s0, s1, WL, WH))
        shed_awning(SIDES[i], s0, s1, WH + 0.5)
# the glass entry under the porch at the right-hand corner of the end facing Brelsford Drive
E8 = SIDES[8]
glass_wall(E8, 10.0, 10.7, WS, WH, step=1.0)
door(E8, 10.9, 12.7, 'glass', glazed=True)
glass_wall(E8, 10.9, 12.7, FL + 2.25, WH, step=2.0)
holes[8] += [(10.0, 10.7, WS, WH), (10.9, 12.7, FL, WH)]
# the doors at the south end of the wing, on the parking lot, in a wall of windows
holes[5] += shopfront(SIDES[5], 1.0, 4.24, 6.24, 9.47)
# a glass side door by the west block's south-east corner, the north door, a service door
door(SIDES[1], 15.25, 17.25, 'glass', glazed=True)
holes[1].append((15.25, 17.25, FL, FL + 2.25))
door(SIDES[9], 14.94, 16.94, 'glass', glazed=True)
holes[9].append((14.94, 16.94, FL, FL + 2.25))
door(SIDES[0], 15.0, 16.0, 'door')
holes[0].append((15.0, 16.0, FL, FL + 2.25))
for i, sd in enumerate(SIDES):
    clad(sd, holes[i])
    for q in ((0.0, 0.16), (sd.L - 0.16, sd.L)):               # the white corner boards
        a, b = sd.at(q[0], 0.03), sd.at(q[1], 0.03)
        M.quad((*a, WS), (*b, WS), (*b, ZT - 0.3), (*a, ZT - 0.3), 'coping')
    a, b = sd.at(-0.05, 0.05), sd.at(sd.L + 0.05, 0.05)        # the plain white edge round the roof
    M.quad((*a, ZT - 0.3), (*b, ZT - 0.3), (*b, ZT), (*a, ZT), 'coping')
    M.quad((*sd.at(-0.05, 0), ZT - 0.3), (*sd.at(sd.L + 0.05, 0), ZT - 0.3), (*b, ZT - 0.3), (*a, ZT - 0.3), 'coping')

# ---- 3. the flat roof and its units ------------------------------------------------------------
IN = inset(OUT, 0.25)
for i in range(len(OUT)):
    a, b, c, d = OUT[i], OUT[(i + 1) % len(OUT)], IN[(i + 1) % len(OUT)], IN[i]
    M.poly([(*a, ZT), (*b, ZT), (*c, ZT), (*d, ZT)], 'coping')
    M.poly([(*d, ZT), (*c, ZT), (*c, ZT - 0.3), (*d, ZT - 0.3)], 'coping')
flat(IN, ZT - 0.3, 'flat')
for u, v, s_ in ((-17.0, 5.0, 1.6), (-10.5, 3.5, 1.4), (-1.0, 1.0, 1.2), (5.5, 2.0, 1.6), (13.5, 0.5, 1.4), (11.0, 5.0, 1.0), (5.5, -10.5, 1.2)):
    M.box(u, u + s_, v, v + s_ * 0.8, ZT - 0.3, ZT + 0.6, 'kit', skip=('B',))

# ---- 4. the signs, the porches and the awnings over the doors --------------------------------------
# the green box sign high on the end facing Brelsford Drive
z0, z1 = WH + 0.95, ZT - 0.4
a, b, A, B = E8.at(2.4, 0), E8.at(7.6, 0), E8.at(2.4, 0.16), E8.at(7.6, 0.16)
M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), 'green')
M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), 'green')
M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), 'green')
M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), 'green')
M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), 'green')
letters(E8, 5.0, 0.18, (z0 + z1) / 2, 'WSECU', 0.105, 'letters_lit')
# the entry porch at the right-hand corner, with a smaller green sign on its gable
ze, zr = FL + 3.0, FL + 4.2
mg = porch(E8, 9.7, 13.25, 2.8, ze, zr)
wall(E8.at(10.6, 2.84), E8.at(12.35, 2.84), ze + 0.08, ze + 0.48, 'green')
letters(E8, 11.475, 2.86, ze + 0.28, 'WSECU', 0.045, 'letters_lit')
p = E8.at(11.8, 1.2)
M.box(p.x - 0.12, p.x + 0.12, p.y - 0.12, p.y + 0.12, ze - 0.42, ze - 0.3, 'lamp', skip=('T',))
# the gabled porch over the north door, on four stone pillars
N9 = SIDES[9]
porch(N9, 12.94, 18.94, 4.0, FL + 3.0, FL + 4.3, pillars=False)
for q, o in ((13.24, 3.7), (18.64, 3.7), (13.24, 0.5), (18.64, 0.5)):
    p = N9.at(q, o)
    M.box(p.x - 0.28, p.x + 0.28, p.y - 0.28, p.y + 0.28, FL - 0.6, FL + 2.75, 'wainscot', skip=('B',))
# a brown metal awning over the doors at the south end of the wing
shed_awning(SIDES[5], 3.2, 7.28, WH + 0.6, out=1.4, drop=0.45)

# ---- 5. the walks round the doors, and the gravel beds and shrubs along Brelsford Drive ------------
M.box(-22.15, -3.4, -5.6, -3.26, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
M.box(-1.0, 14.5, -18.5, -15.5, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
M.box(1.6, 8.6, 8.4, 12.8, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
M.box(20.94, 24.2, 4.5, 8.4, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
for v0, v1 in ((-4.85, 4.3),):
    M.box(20.94, 22.2, v0, v1, FL - 0.45, FL - 0.06, 'gravel', skip=('B',))
for v in (-3.6, -1.0, 2.6):
    M.sphere((21.6, v, FL + 0.15), 0.45, 'shrub')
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
