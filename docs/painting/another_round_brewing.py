# Builds Another Round Brewing's building on North Grand Avenue for Pullman Live (decision 0139):
# its true shape, painted in the storybook style and matched to street-level notes.
#
# Its outline is OpenStreetMap's: a long block of about 54 m along Grand Avenue, its back wider at
# the south-west end, with a step in the back wall. Its look follows written notes taken from
# street-level photos (July 2025), with the back read from the aerial view:
#   - one tall storey with a flat roof behind a simple stucco parapet and a thin cornice line;
#   - tan stucco walls divided by red brick pilasters with stepped brick caps; the north (right-
#     hand) end a full red brick section with a soldier-course cornice and two small wall lamps;
#   - big dark punched windows between the pilasters; the brewery's four bays with its door on the
#     left and three dark forest-green shed awnings, the right one wider;
#   - ANOTHER ROUND BREWING CO. in black capitals on a long white board with a thin black border,
#     high on the stucco; LOCAL CRAFT BEER in white across the big right-hand window, and a round
#     white badge on a left window;
#   - a little patio of black bistro tables, beds of red bark with purple-leaved shrubs, and a
#     yellow FOR LEASE sign on posts;
#   - a dark green metal band sloping round the top of its back and north-east end, and a white
#     flat roof with a long skylight and units, as in the aerial view.
# The letters are plain block capitals standing in for the sign's serif ones.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The walls follow the outline's sides, so the
# building is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and lamps that light up ('..._lamp').
#
# usage: python -I another_round_brewing.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 85.2,-566.7 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/another_round_brewing.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'another_round_brewing'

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
GLASS = (0.045, 0.12, 0.19)          # big dark windows (still blue enough to glow at night)
GREEN = (0.03, 0.11, 0.08)
FOREST = (0.03, 0.14, 0.06)          # the forest-green awnings
MATS = {  # key: (tile, colour)
    'cream': ('stone', (0.94, 0.76, 0.5)),            # the tan stucco walls
    'brick': ('brick', (0.46, 0.14, 0.08)),           # the red brick pilasters, foot and north end
    'coping': ('trim', (0.8, 0.74, 0.62)),            # the cornice line, sills and coping
    'metal': ('slate', GREEN),                        # the dark green metal band round the back
    'flat': ('flat_roof', (0.74, 0.74, 0.72)),        # the white flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'sky': ('glass', (0.08, 0.14, 0.16)),             # the long skylight
    'frame': ('iron', (0.06, 0.06, 0.06)),            # the dark window frames
    'door': ('siding', (0.12, 0.2, 0.15)),            # the back doors, painted green
    'awning': ('trim', FOREST),                       # the fabric shed awnings
    'board': ('trim', (0.88, 0.88, 0.86)),            # the long white sign board, and the badge
    'ink': ('trim', (0.03, 0.03, 0.03)),              # black letters and the board's thin border
    'paint': ('trim', (0.92, 0.92, 0.9)),             # white lettering on the glass
    'lease': ('trim', (0.85, 0.6, 0.05)),             # the yellow FOR LEASE sign
    'post': ('iron', (0.3, 0.3, 0.3)),                # its posts
    'bark': ('stone', (0.36, 0.12, 0.06)),            # the red bark mulch in the beds
    'purple': ('trim', (0.26, 0.06, 0.18)),           # the purple-leaved shrubs
    'bistro': ('iron', (0.04, 0.04, 0.04)),           # the black bistro tables and chairs
    'lamp': ('lamp', (0.98, 0.85, 0.55)),             # the wall lamps, lit after dark
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.025, 0.06, 0.07)),     # rooms left dark at night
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
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), 'cream')
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, -0.06), side.at(s0, -0.06)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), 'coping')     # the sill
    M.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), 'cream')      # the head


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
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')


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
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.25), (*q, g + 2.25), 'cream')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.25), (*p, g + 2.25), 'cream')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.05), g + 2.25), (*side.at(s0, -0.05), g + 2.25), (*p, g + 2.25), (*q, g + 2.25), 'cream')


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
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    'K': ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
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
OUT = [(14.6, 26.8), (-9.0, -0.4), (-12.1, 2.3), (-23.6, -11.0), (-2.5, -29.1), (32.6, 11.4)]
SIDES = [Side(OUT[i], OUT[(i + 1) % len(OUT)]) for i in range(len(OUT))]
BACK, STEP, BACK2, LOT, FRONT, NE = SIDES       # the back, the step in it, the back of the wider
                                                # end, the lot end, the Grand Avenue front, the north-east end
FL = max(ground(*p) for p in OUT)               # the floor, at the highest corner
SILL = FL + 0.5        # the brick foot's top
HEAD = FL + 3.4        # the big windows' heads
WT = FL + 7.0          # the parapet's top
RF = FL + 6.6          # the flat roof behind it
CB = FL + 6.2          # the thin cornice line on the front and the lot end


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


def rbox(side, s0, s1, d0, d1, z0, z1, mat):
    """A box square to a side: s0..s1 along it, d0..d1 in from it."""
    c = [side.at(s0, -d0), side.at(s1, -d0), side.at(s1, -d1), side.at(s0, -d1)]
    M.poly([(*p, z1) for p in reversed(c)], mat)
    for k in range(4):
        a, b = c[k], c[(k + 1) % 4]
        M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), mat)


# ---- 2. the stucco fronts: Grand Avenue and the lot end ---------------------------------------
PW = 0.7                                         # the brick pilasters' width
BRICK_END = 9.6                                  # the full brick section at the north end of the front


def pilaster(side, s, w=PW):
    """A red brick pilaster standing proud of the stucco, with a stepped brick cap above the parapet."""
    s = min(max(s, w / 2), side.L - w / 2)
    pier(side, s, w, 0.2, ZB, WT - 0.35, 'brick')
    pier(side, s, w + 0.2, 0.3, WT - 0.35, WT, 'brick')
    pier(side, s, w - 0.1, 0.22, WT, WT + 0.3, 'brick')


def stucco_front(side, s_end, bays, door_at=None):
    """Tan stucco from 0 to s_end, divided into bays by brick pilasters, with a big dark window in
    each bay (and a door at the left of the bay door_at names). Returns the bays' (s0, s1)."""
    w = s_end / bays
    holes, gaps, spans = [], [], []
    for k in range(bays):
        s0, s1 = k * w + PW / 2 + 0.35, (k + 1) * w - PW / 2 - 0.35
        spans.append((s0, s1))
        if k == door_at:
            holes += [(s0, s0 + 1.8, FL, HEAD), (s0 + 2.0, s1, SILL, HEAD)]
            gaps.append((s0, s0 + 1.8))
        else:
            holes.append((s0, s1, SILL, HEAD))
    brick_foot(side, gaps=gaps)
    openings_wall(side, holes)
    for k, (s0, s1) in enumerate(spans):
        if k == door_at:
            door(side, s0, s0 + 1.8, 'glass', glazed=True)
            p, q = side.at(s0, -0.05), side.at(s0 + 1.8, -0.05)
            M.quad((*p, FL + 2.25), (*q, FL + 2.25), (*q, HEAD), (*p, HEAD), lit())
            glass_wall(side, s0 + 2.0, s1, SILL, HEAD, step=2.4)
        else:
            glass_wall(side, s0, s1, SILL, HEAD, step=2.4)
    for k in range(bays + 1):
        pilaster(side, k * w)
    band(side.at(0), side.at(s_end), CB, CB + 0.14, 0.08, 'coping', ends=False)     # the thin cornice line
    return spans


def shed_awning(side, s0, s1, z, out=1.3, drop=0.55):
    """A fabric shed awning sloping out from the wall at z, with a short valance."""
    a, b, A, B = side.at(s0, 0.02), side.at(s1, 0.02), side.at(s0, out), side.at(s1, out)
    M.quad((*a, z), (*A, z - drop), (*B, z - drop), (*b, z), 'awning')
    M.quad((*b, z - 0.02), (*B, z - drop - 0.02), (*A, z - drop - 0.02), (*a, z - 0.02), 'awning')
    M.quad((*A, z - drop - 0.28), (*B, z - drop - 0.28), (*B, z - drop), (*A, z - drop), 'awning')
    M.poly([(*a, z), (*A, z - drop - 0.28), (*A, z - drop)], 'awning')
    M.poly([(*b, z), (*B, z - drop), (*B, z - drop - 0.28)], 'awning')


# the Grand Avenue front: eight stucco bays, the brewery in bays 2 to 5, then the brick north end
BAYS = stucco_front(FRONT, FRONT.L - BRICK_END, 8, door_at=2)
# the full brick section at the north end, its soldier-course cornice and two wall lamps
be0 = FRONT.L - BRICK_END
p, q = FRONT.at(be0, 0.04), FRONT.at(FRONT.L, 0.04)
M.quad((*p, ZB), (*q, ZB), (*q, WT), (*p, WT), 'brick')
band(FRONT.at(be0 + 0.4), FRONT.at(FRONT.L), WT - 0.75, WT - 0.4, 0.14, 'brick')
for s_ in (be0 + 3.0, FRONT.L - 2.6):
    c = FRONT.at(s_, 0.04)
    M.box(c.x - 0.12, c.x + 0.12, c.y - 0.12, c.y + 0.12, FL + 2.7, FL + 3.1, 'lamp')
# the brewery's three forest-green awnings: over the door bay, the next, and a wider one over two
zA = HEAD + 0.55
shed_awning(FRONT, BAYS[2][0] - 0.2, BAYS[2][1] + 0.2, zA)
shed_awning(FRONT, BAYS[3][0] - 0.2, BAYS[3][1] + 0.2, zA)
shed_awning(FRONT, BAYS[4][0] - 0.2, BAYS[5][1] + 0.2, zA)
# its sign: black capitals on a long white board with a thin black border, high on the stucco
sm = (BAYS[2][0] + BAYS[5][1]) / 2
bz0, bz1 = FL + 4.5, FL + 5.6
for (o, d, mat) in ((0.22, 0.0, 'ink'), (0.24, 0.07, 'board')):
    p, q = FRONT.at(sm - 8.4 + d, o), FRONT.at(sm + 8.4 - d, o)
    M.quad((*p, bz0 + d), (*q, bz0 + d), (*q, bz1 - d), (*p, bz1 - d), mat)
for s0_, s1_ in ((sm - 8.4, sm + 8.4),):   # the board's ends, back to the wall
    for ss, sg in ((s0_, 1), (s1_, -1)):
        p, q = FRONT.at(ss, 0.0), FRONT.at(ss, 0.22)
        pts = [(*p, bz0), (*q, bz0), (*q, bz1), (*p, bz1)]
        M.poly(pts if sg > 0 else list(reversed(pts)), 'ink')
letters(FRONT, sm, 0.26, (bz0 + bz1) / 2, 'ANOTHER ROUND BREWING CO.', 0.105, 'ink')
# LOCAL CRAFT BEER in white across the big right-hand window, and the round badge on a left one
letters(FRONT, (BAYS[5][0] + BAYS[5][1]) / 2, -0.03, FL + 2.3, 'LOCAL CRAFT BEER', 0.042, 'paint')
bc = FRONT.at((BAYS[3][0] + BAYS[3][1]) / 2, -0.03)
for k in range(14):
    t0, t1 = 2 * math.pi * k / 14, 2 * math.pi * (k + 1) / 14
    for r0, r1, mat in ((0.0, 0.32, 'board'), (0.32, 0.38, 'ink'), (0.38, 0.46, 'board')):
        ring = [(r0, t0), (r1, t0), (r1, t1), (r0, t1)] if r0 else [(0, 0), (r1, t0), (r1, t1)]
        M.poly([(*(bc + FRONT.t * (r * math.cos(t))), FL + 2.0 + r * math.sin(t)) for r, t in ring], mat)

# the lot end: stucco bays with windows, under the same cornice line
stucco_front(LOT, LOT.L, 5)

# the beds of red bark with purple shrubs along the front, the patio and the FOR LEASE sign
PATIO = (BAYS[2][0] - 0.4, BAYS[3][1] + 0.4)
for k, (s0, s1) in enumerate(BAYS + [(be0 + 0.4, FRONT.L - 0.4)]):
    if s1 > PATIO[0] and s0 < PATIO[1]:
        continue
    pts = [FRONT.at(s0, 0.25), FRONT.at(s1, 0.25), FRONT.at(s1, 1.5), FRONT.at(s0, 1.5)]
    M.poly([(*p, ground(*p) + 0.05) for p in pts], 'bark')
    for j in range(2):
        c = FRONT.at(s0 + (j + 0.5) * (s1 - s0) / 2, 0.85)
        M.sphere((c.x, c.y, ground(*c) + 0.4), 0.45, 'purple', rings=3, segs=6)
for j in range(3):   # three black bistro tables, each with two chairs
    c = FRONT.at(PATIO[0] + 1.4 + j * 2.6, 2.4)
    g = ground(*c)
    M.box(c.x - 0.04, c.x + 0.04, c.y - 0.04, c.y + 0.04, g, g + 0.72, 'bistro', skip=('B', 'T'))
    M.poly([(*(c + Vector((0.35 * math.cos(2 * math.pi * k / 8), 0.35 * math.sin(2 * math.pi * k / 8)))), g + 0.74) for k in range(8)], 'bistro')
    for sg in (-1, 1):
        q = c + FRONT.t * (sg * 0.6)
        M.box(q.x - 0.2, q.x + 0.2, q.y - 0.2, q.y + 0.2, g + 0.42, g + 0.46, 'bistro', skip=())
        b = q + FRONT.t * (sg * 0.2)
        M.box(b.x - 0.03, b.x + 0.03, b.y - 0.2, b.y + 0.2, g, g + 0.85, 'bistro', skip=('B',))
lc = (BAYS[6][0] + BAYS[6][1]) / 2
lg = ground(*FRONT.at(lc, 0.9))
for d in (-0.5, 0.5):
    pp = FRONT.at(lc + d, 0.9)
    M.box(pp.x - 0.04, pp.x + 0.04, pp.y - 0.04, pp.y + 0.04, lg - 0.2, lg + 1.6, 'post', skip=('B',))
p, q = FRONT.at(lc - 0.65, 0.96), FRONT.at(lc + 0.65, 0.96)
M.quad((*p, lg + 0.95), (*q, lg + 0.95), (*q, lg + 1.6), (*p, lg + 1.6), 'lease')
M.quad((*q, lg + 0.95), (*p, lg + 0.95), (*p, lg + 1.6), (*q, lg + 1.6), 'lease')
letters(Side(FRONT.at(lc - 0.65, 0.96), FRONT.at(lc + 0.65, 0.96)), 0.65, 0.01, lg + 1.27, 'FOR LEASE', 0.022, 'ink')

# ---- 3. the back, the north-east end, the green metal band and the roof ------------------------
for sd, holes in ((NE, [(4.0, 6.0, FL, FL + 2.25), (9.0, 12.0, FL + 1.2, HEAD), (14.0, 17.0, FL + 1.2, HEAD)]),
                  (BACK, [(6.0, 7.0, FL, FL + 2.25), (20.0, 23.0, FL, FL + 3.0)]),
                  (STEP, []),
                  (BACK2, [(6.0, 7.0, FL, FL + 2.25)])):
    gaps = [(h[0], h[1]) for h in holes if h[2] <= FL]
    brick_foot(sd, gaps=gaps)
    openings_wall(sd, holes)
    for h in holes:
        if h[2] <= FL:
            door(sd, h[0], h[1], 'door')
        else:
            glass_wall(sd, h[0], h[1], h[2], h[3], step=1.5)
    # the green metal band, sloping out from the parapet's top to below the wall's top
    a0, b0 = sd.at(-0.9, 0.9), sd.at(sd.L + 0.9, 0.9)
    if sd is STEP:
        a0, b0 = sd.at(0.9, 0.9), sd.at(sd.L - 0.9, 0.9)
    a1, b1 = sd.at(0, 0.05), sd.at(sd.L, 0.05)
    M.quad((*a0, WT - 1.6), (*b0, WT - 1.6), (*b1, WT + 0.05), (*a1, WT + 0.05), 'metal')
    M.quad((*sd.at(0), WT - 1.6), (*sd.at(sd.L), WT - 1.6), (*b0, WT - 1.6), (*a0, WT - 1.6), 'coping')
# the parapet's top and inner face, and the white roof
IN = inset(OUT, 0.3)
for i in range(len(OUT)):
    a, b = Vector(OUT[i]), Vector(OUT[(i + 1) % len(OUT)])
    c, d = Vector(IN[(i + 1) % len(OUT)]), Vector(IN[i])
    M.quad((*a, WT), (*b, WT), (*c, WT), (*d, WT), 'coping')
    M.quad((*d, WT), (*c, WT), (*c, RF), (*d, RF), 'cream')
flat(IN, RF, 'flat')
# the long skylight near the front, and the units on the roof, as in the aerial view
rbox(FRONT, 22.0, 44.0, 4.2, 5.4, RF, RF + 0.7, 'sky')
for s, d, sz in ((8.0, 6.0, 1.4), (14.0, 9.0, 1.2), (20.0, 8.5, 1.4), (30.0, 9.0, 1.2), (37.0, 10.5, 1.4), (46.0, 12.0, 1.6), (45.0, 18.0, 1.2), (50.0, 19.0, 1.4)):
    rbox(FRONT, s, s + sz, d, d + sz, RF, RF + 1.0, 'kit')
rbox(LOT, 8.0, 10.0, 6.0, 8.0, RF, RF + 1.2, 'kit')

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
HI = 9.0             # a one-storey block: its walls get most of the warm daylight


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
