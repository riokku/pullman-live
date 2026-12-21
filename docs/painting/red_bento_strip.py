# Builds the Red Bento building on NE Stadium Way for Pullman Live (decision 0140): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a one-storey row of shops of about 52 m by 39 m, cut into the
# hill behind it, with two steps in its back wall. Its look follows written notes taken from
# street-level photos (the front from August 2018, the back from September 2025):
#   - smooth grey-beige stucco walls with a faint joint line, the parapet stepping up a little at
#     the ends of the row; the back in grey painted concrete block with a dark grey metal band;
#   - glass shop fronts in aluminium frames across every unit, each with a glass door, under one
#     continuous flat blue-grey metal canopy with a row of small white teeth along its top edge,
#     held up by square grey piers between the units;
#   - Red Bento in the west end unit: RED BENTO in big red letters on the wall, SUSHI & ASIAN
#     FUSION in white on a dark band under it with a little white fish, red panels with white
#     words inside its windows and a red OPEN sign;
#   - the next unit east: a dark navy badge and NUTRITION in red; one more red sign further east;
#   - a white flat roof with units dotted about, as in the aerial view.
# The letters are plain block capitals; the shops' own logos are not copied.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The walls follow the outline's sides, so the
# building is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and lights that come on after dark ('..._lamp').
#
# usage: python -I red_bento_strip.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 388.55,-850.79 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/red_bento_strip.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'red_bento_strip'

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
    'wall': ('stone', (0.66, 0.59, 0.47)),             # the smooth grey-beige stucco
    'brick': ('stone', (0.5, 0.46, 0.39)),            # the stucco foot under the shop windows
    'block': ('brick', (0.46, 0.46, 0.44)),           # the grey painted block at the back
    'band': ('iron', (0.2, 0.21, 0.22)),              # the dark grey metal band along the back's top
    'coping': ('trim', (0.74, 0.71, 0.64)),           # the coping, sills and joint line
    'canopy': ('iron', (0.3, 0.37, 0.45)),            # the blue-grey metal canopy
    'teeth': ('trim', (0.9, 0.9, 0.88)),              # the white teeth along its top
    'soffit': ('trim', (0.66, 0.68, 0.7)),            # its underside
    'pier': ('stone', (0.46, 0.46, 0.45)),            # the square grey piers
    'walk': ('trim', (0.56, 0.56, 0.54)),             # the concrete walk
    'flat': ('flat_roof', (0.76, 0.76, 0.74)),        # the white flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'frame': ('iron', (0.55, 0.56, 0.58)),            # the aluminium shop-window frames
    'door': ('siding', (0.4, 0.4, 0.4)),              # the back doors
    'roller': ('siding', (0.56, 0.56, 0.54)),         # the loading door
    'dark_band': ('trim', (0.06, 0.06, 0.07)),        # the dark band under RED BENTO
    'panel_red': ('trim', (0.5, 0.03, 0.02)),         # the red panels inside its windows
    'navy': ('trim', (0.03, 0.04, 0.14)),             # the round navy badge
    'red_lit': ('lamp', (0.85, 0.06, 0.04)),          # the red letters, lit after dark
    'letters_lit': ('lamp', (1.0, 0.97, 0.92)),       # white letters, lit after dark
    'downlight': ('lamp', (1.0, 0.86, 0.62)),         # the lights under the canopy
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
    'J': ['..XXX', '...X.', '...X.', '...X.', '...X.', 'X..X.', '.XX..'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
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
OUT = [(-31.25, 6.41), (-8.35, -5.79), (-10.05, -8.99), (6.25, -17.69), (8.15, -14.19),
       (14.65, -17.59), (33.15, 16.81), (-12.55, 41.01)]
SIDES = [Side(OUT[i], OUT[(i + 1) % len(OUT)]) for i in range(len(OUT))]
BACK, STEP1, BACK2, STEP2, BACK3, SE, FRONT, NW = SIDES   # the back (in three parts, with two steps),
                                                         # the south-east end, the north-east front,
                                                         # the north-west side
FL = max(ground(*p) for p in (OUT[0], OUT[6], OUT[7]))   # the floor, at the front's highest corner
SILL = FL + 0.35       # the stucco foot's top
HEAD = FL + 2.9        # the shop windows' heads
CZ = FL + 3.2          # the walk's ceiling
D = 2.6                # how far the canopy reaches out from the wall
WT = FL + 6.0          # the parapet's top
RF = FL + 5.6          # the flat roof behind it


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


# ---- 2. the shop fronts, along the front and the north-west side ------------------------------
def shop_fronts(side, cuts, door_at):
    """Shops side by side between the cuts: each a run of shop windows over a brick foot, with a
    pair of glass doors at door_at (a fraction of the shop's width) and a pier between shops."""
    holes, gaps, doors = [], [], []
    for k, (c0, c1) in enumerate(zip(cuts, cuts[1:])):
        s0, s1 = c0 + 0.35, c1 - 0.35
        m = s0 + (s1 - s0) * door_at[k]
        holes += [(s0, m - 1.0, SILL, HEAD), (m - 1.0, m + 1.0, FL, HEAD), (m + 1.0, s1, SILL, HEAD)]
        gaps.append((m - 1.0, m + 1.0))
        doors.append((s0, m, s1))
    brick_foot(side, gaps=gaps)
    openings_wall(side, holes)
    for s0, m, s1 in doors:
        door(side, m - 1.0, m + 1.0, 'glass', glazed=True)
        p, q = side.at(m - 1.0, -0.05), side.at(m + 1.0, -0.05)
        M.quad((*p, FL + 2.25), (*q, FL + 2.25), (*q, HEAD), (*p, HEAD), lit())
        glass_wall(side, s0, m - 1.0, SILL, HEAD, step=1.8)
        glass_wall(side, m + 1.0, s1, SILL, HEAD, step=1.8)
    for c in cuts[1:-1]:                         # the piers between the shops
        pier(side, c, 0.7, 0.2, ZB, CZ, 'pier')


FRONT_CUTS = [0.0, 9.0, 17.0, 25.0, 34.0, 43.0, FRONT.L]
NW_CUTS = [0.0, 9.5, 19.0, 28.5, NW.L]
shop_fronts(FRONT, FRONT_CUTS, [0.5, 0.3, 0.7, 0.5, 0.3, 0.55])
shop_fronts(NW, NW_CUTS, [0.4, 0.6, 0.5, 0.35])


# ---- 3. the walk and the canopy: one flat blue-grey canopy along the whole front, white teeth on top
CT = CZ + 0.35         # the canopy's top


def walk(side, s0, s1, e0, e1, end0=False, end1=False):
    """The walk and the canopy along a side from s0 to s1 at the wall; e0, e1 are where the
    canopy's outer edge starts and ends (past the wall's ends at a corner)."""
    w0, w1 = side.at(s0), side.at(s1)
    o0, o1 = side.at(e0, D + 0.3), side.at(e1, D + 0.3)
    zt = FL + 0.12
    M.quad((*w0, zt), (*o0, zt), (*o1, zt), (*w1, zt), 'walk')               # the concrete walk
    M.quad((*o0, ZB), (*o1, ZB), (*o1, zt), (*o0, zt), 'walk')               # its kerb
    if end0:
        M.quad((*w0, ZB), (*o0, ZB), (*o0, zt), (*w0, zt), 'walk')
    if end1:
        M.quad((*o1, ZB), (*w1, ZB), (*w1, zt), (*o1, zt), 'walk')
    c0, c1 = side.at(e0, D), side.at(e1, D)
    M.quad((*w1, CZ), (*c1, CZ), (*c0, CZ), (*w0, CZ), 'soffit')            # its underside
    M.quad((*w0, CT), (*c0, CT), (*c1, CT), (*w1, CT), 'canopy')            # its top
    M.quad((*c0, CZ), (*c1, CZ), (*c1, CT), (*c0, CT), 'canopy')            # its fascia
    for e, at_end, w, c in ((e0, end0, w0, c0), (e1, end1, w1, c1)):
        if at_end:
            q = [(*w, CZ), (*c, CZ), (*c, CT), (*w, CT)]
            M.quad(*(q if e is e1 else q[::-1]), 'canopy')
    # the row of small white teeth along its top edge
    n = int((e1 - e0) / 0.55)
    for k in range(n):
        sa, sb = e0 + (e1 - e0) * k / n, e0 + (e1 - e0) * (k + 1) / n
        a, b, m = side.at(sa, D + 0.01), side.at(sb, D + 0.01), side.at((sa + sb) / 2, D + 0.01)
        M.poly([(*a, CT), (*b, CT), (*m, CT + 0.26)], 'teeth')
        M.poly([(*b, CT), (*a, CT), (*m, CT + 0.26)], 'teeth')
    # the lights under it
    for k in range(int((s1 - s0) / 4.4)):
        s = s0 + 2.2 + 4.4 * k
        p, q, r, u = side.at(s - 0.2, 1.1), side.at(s + 0.2, 1.1), side.at(s + 0.2, 1.5), side.at(s - 0.2, 1.5)
        M.quad((*u, CZ - 0.02), (*r, CZ - 0.02), (*q, CZ - 0.02), (*p, CZ - 0.02), 'downlight')


walk(FRONT, 0.0, FRONT.L, -0.3, FRONT.L + D, end0=True)       # it turns the north corner
walk(NW, 0.0, NW.L, -D, NW.L + 0.3, end1=True)
for sd, cuts in ((FRONT, FRONT_CUTS), (NW, NW_CUTS)):          # the faint joint line in the stucco
    a, b = sd.at(0, 0.02), sd.at(sd.L, 0.02)
    M.quad((*a, WT - 1.0), (*b, WT - 1.0), (*b, WT - 0.96), (*a, WT - 0.96), 'coping')

# Red Bento, in the west end unit: RED BENTO in big red letters, SUSHI & ASIAN FUSION in white on a
# dark band under it with a little white fish, red panels with white words inside the windows and
# a red OPEN sign
c0, c1 = FRONT_CUTS[-2], FRONT_CUTS[-1]
rb = (c0 + c1) / 2
letters(FRONT, rb, 0.06, CT + 1.75, 'RED BENTO', 0.13, 'red_lit')
a, b = FRONT.at(rb - 3.4, 0.04), FRONT.at(rb + 3.4, 0.04)
M.quad((*a, CT + 0.62), (*b, CT + 0.62), (*b, CT + 1.08), (*a, CT + 1.08), 'dark_band')
letters(FRONT, rb + 0.35, 0.06, CT + 0.85, 'SUSHI & ASIAN FUSION', 0.045, 'letters_lit')
fx = rb - 2.95                                     # the fish: a diamond body and a tail
f = [FRONT.at(fx - 0.22, 0.06), FRONT.at(fx, 0.06), FRONT.at(fx + 0.22, 0.06), FRONT.at(fx + 0.34, 0.06)]
M.poly([(*f[0], CT + 0.85), (*f[1], CT + 0.75), (*f[2], CT + 0.85), (*f[1], CT + 0.95)], 'letters_lit')
M.poly([(*f[2], CT + 0.85), (*f[3], CT + 0.77), (*f[3], CT + 0.93)], 'letters_lit')
for k, (s0_, s1_) in enumerate(((c0 + 0.6, c0 + 2.2), (c1 - 2.2, c1 - 0.6))):
    a, b = FRONT.at(s0_, -0.03), FRONT.at(s1_, -0.03)
    M.quad((*a, HEAD - 0.75), (*b, HEAD - 0.75), (*b, HEAD - 0.15), (*a, HEAD - 0.15), 'panel_red')
    letters(FRONT, (s0_ + s1_) / 2, -0.02, HEAD - 0.45, 'JAPANESE' if k == 0 else 'SUSHI', 0.028, 'letters_lit')
letters(FRONT, c0 + 1.4, -0.02, SILL + 1.1, 'OPEN', 0.05, 'red_lit')

# the next unit east: a round navy badge with a white ring, and NUTRITION in red
c0, c1 = FRONT_CUTS[-3], FRONT_CUTS[-2]
m = (c0 + c1) / 2
bx = m - 3.0
for r_, mat, out in ((0.55, 'navy', 0.05), (0.38, 'letters_lit', 0.06), (0.3, 'navy', 0.07)):
    M.poly([(*FRONT.at(bx + r_ * math.cos(2 * math.pi * k / 12), out), CT + 1.4 + r_ * math.sin(2 * math.pi * k / 12))
            for k in range(12)], mat)
letters(FRONT, m + 0.6, 0.06, CT + 1.4, 'NUTRITION', 0.09, 'red_lit')
# one more red sign further east, too far off in the photos to read: a plain red board
m = (FRONT_CUTS[2] + FRONT_CUTS[3]) / 2
rbox(FRONT, m - 2.2, m + 2.2, -0.12, 0.0, CT + 1.0, CT + 1.8, 'panel_red')

# ---- 4. the back and the south-east end: plain walls, the hill against them --------------------
for sd in (BACK, STEP1, BACK2, STEP2, BACK3):
    wall(sd.a, sd.b, ZB, WT, 'block')
# the south-east end: a loading door and two back doors near its low (front) end
SE_HOLES = [(21.0, 22.0, FL, FL + 2.25), (26.0, 27.0, FL, FL + 2.25), (30.5, 34.0, FL, FL + 3.4)]
edges = sorted({0.0, SE.L} | {h[0] for h in SE_HOLES} | {h[1] for h in SE_HOLES})
for s0, s1 in zip(edges, edges[1:]):
    hole = next((h for h in SE_HOLES if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6), None)
    a, b = SE.at(s0), SE.at(s1)
    if hole:
        wall(a, b, hole[3], WT, 'block')
    else:
        wall(a, b, ZB, WT, 'block')
for s0, s1, z0, z1 in SE_HOLES:
    if z1 - z0 > 3:   # the loading door: a roller door with its ribs, and a concrete apron
        a, b = SE.at(s0, -0.1), SE.at(s1, -0.1)
        M.quad((*a, ZB), (*b, ZB), (*b, z1), (*a, z1), 'roller')
        for k in range(1, 8):
            z = z0 + (z1 - z0) * k / 8
            p, q = SE.at(s0, -0.07), SE.at(s1, -0.07)
            M.quad((*p, z - 0.03), (*q, z - 0.03), (*q, z + 0.03), (*p, z + 0.03), 'frame')
        for s, sg in ((s0, 1), (s1, -1)):
            p, q = SE.at(s, 0), SE.at(s, -0.1)
            if sg > 0:
                M.quad((*q, ZB), (*p, ZB), (*p, z1), (*q, z1), 'wall')
            else:
                M.quad((*p, ZB), (*q, ZB), (*q, z1), (*p, z1), 'wall')
        M.quad((*SE.at(s1, -0.1), z1), (*SE.at(s0, -0.1), z1), (*SE.at(s0), z1), (*SE.at(s1), z1), 'wall')
    else:
        door(SE, s0, s1, 'door')
        p, q = SE.at(s0 - 0.3, 0.0), SE.at(s1 + 0.3, 0.0)           # a little hood over it
        P, Q = SE.at(s0 - 0.3, 0.8), SE.at(s1 + 0.3, 0.8)
        M.quad((*p, FL + 2.75), (*q, FL + 2.75), (*Q, FL + 2.55), (*P, FL + 2.55), 'band')
        M.quad((*P, FL + 2.48), (*Q, FL + 2.48), (*q, FL + 2.48), (*p, FL + 2.48), 'soffit')
        M.quad((*P, FL + 2.48), (*Q, FL + 2.48), (*Q, FL + 2.55), (*P, FL + 2.55), 'band')
# the parapet's coping round the back and the south-east end, a band proud of the wall
for sd in (BACK, STEP1, BACK2, STEP2, BACK3, SE):
    band(sd.a, sd.b, WT - 0.5, WT, 0.08, 'band', ends=False)
# downpipes down the back
for sd, s in ((BACK, 8.0), (BACK, 18.0), (BACK2, 9.0), (SE, 6.0), (SE, 18.0), (SE, 36.0)):
    a = sd.at(s, 0.12)
    M.box(a.x - 0.07, a.x + 0.07, a.y - 0.07, a.y + 0.07, ZB, WT - 0.3, 'kit', skip=('T', 'B'))

# ---- 5. the parapet and the white roof ----------------------------------------------------------
IN = inset(OUT, 0.3)
for i in range(len(OUT)):
    a, b = Vector(OUT[i]), Vector(OUT[(i + 1) % len(OUT)])
    c, d = Vector(IN[(i + 1) % len(OUT)]), Vector(IN[i])
    M.quad((*a, WT), (*b, WT), (*c, WT), (*d, WT), 'coping')
    M.quad((*d, WT), (*c, WT), (*c, RF), (*d, RF), 'wall')
flat(IN, RF, 'flat')
# the parapet steps up a little at the ends of the row: a raised block at each end of the front
for s0_, s1_ in ((0.0, 5.0), (FRONT.L - 6.0, FRONT.L)):
    rbox(FRONT, s0_, s1_, -0.06, 0.3, WT, WT + 0.6, 'wall')
    a, b = FRONT.at(s0_, 0.1), FRONT.at(s1_, 0.1)
    rbox(FRONT, s0_ - 0.05, s1_ + 0.05, -0.1, 0.35, WT + 0.6, WT + 0.72, 'coping')
# the seams between the roof's sections, and the units dotted over it, as in the aerial view
rbox(FRONT, 22.0, 22.4, 1.0, 37.0, RF, RF + 0.15, 'coping')
rbox(NW, 1.0, 26.0, 21.0, 21.4, RF, RF + 0.15, 'coping')
for s, d, sz in ((5.0, 6.0, 1.6), (12.0, 5.5, 1.2), (17.0, 9.0, 1.4), (27.0, 7.0, 1.2), (31.0, 9.5, 1.6),
                 (38.0, 6.0, 1.4), (44.0, 9.0, 1.2), (41.0, 15.0, 1.6), (8.0, 15.0, 1.2), (14.0, 22.0, 1.6),
                 (26.0, 19.0, 1.2), (34.0, 24.0, 1.4), (20.0, 30.0, 1.6), (30.0, 32.0, 1.2), (46.0, 24.0, 1.4),
                 (10.0, 28.0, 1.2)):
    rbox(FRONT, s, s + sz, d, d + sz * 0.8, RF, RF + 0.9, 'kit')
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
