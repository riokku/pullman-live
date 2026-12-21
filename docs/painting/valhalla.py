# Builds Valhalla Bar & Grill's building on NE Colorado Street at C Street, for Pullman Live
# (decision 0150): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: about 11 m along Colorado Street by 24 m along C Street, on ground
# that rises 1.5 m from the front to the back. Its look follows street-level notes taken by hand from
# Street View pictures of September 2025 (decision 0150):
#   - two storeys: white board-and-batten upstairs, a red-brown brick east end all the way up with a
#     tall metal exhaust duct up its side, and a flat roof with a thin dark edge;
#   - glass roll-up garage doors with white grids on the ground floor, under a deep grey-tan fascia
#     band with a dark red stripe at top and bottom and white panels;
#   - VALHALLA in dark brown on a cream panel with BAR & GRILL beneath, in the band on the front and
#     round the corner on C Street (plain block letters, not the sign's script);
#   - the brick entrance under a small dark red canopy at the east end;
#   - a balcony along the front with a black railing decorated with rings and black-framed glass doors;
#   - a patio fenced with grey mesh panels, lined with metal bar stools, with COCKTAILS in white on a
#     dark panel at the left.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# Colorado Street towards the east, v back from it) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I valhalla.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 785.13,-289.1 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/valhalla.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'valhalla'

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
    'wall': ('brick', (0.36, 0.13, 0.07)),            # the red-brown brick of the east end
    'siding': ('trim', (0.92, 0.91, 0.86)),            # the white board-and-batten upstairs
    'batten': ('trim', (0.97, 0.96, 0.92)),
    'block': ('stone', (0.52, 0.48, 0.42)),           # the painted ground floor
    'fascia': ('trim', (0.44, 0.39, 0.31)),           # the deep grey-tan fascia band
    'stripe': ('trim', (0.32, 0.04, 0.03)),           # its dark red stripes
    'panel': ('trim', (0.86, 0.85, 0.82)),            # its white panels, and COCKTAILS
    'cream': ('trim', (0.86, 0.76, 0.55)),            # the sign's cream panel
    'brown': ('trim', (0.12, 0.05, 0.02)),            # the sign's dark brown letters
    'gframe': ('trim', (0.9, 0.9, 0.88)),             # the garage doors' white grids
    'frame': ('iron', (0.03, 0.03, 0.03)),            # black frames, the railing, the fence frames
    'coping': ('trim', (0.07, 0.07, 0.07)),           # the roof's thin dark edge, the sills
    'roof': ('flat_roof', (0.66, 0.65, 0.62)),
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'duct': ('iron', (0.62, 0.63, 0.65)),             # the tall metal exhaust duct
    'mesh': ('iron', (0.42, 0.43, 0.44)),             # the patio's grey mesh panels
    'stool': ('iron', (0.3, 0.3, 0.31)),
    'deck': ('wood', (0.2, 0.19, 0.18)),
    'door': ('siding', (0.12, 0.08, 0.05)),
    'board': ('trim', (0.04, 0.04, 0.04)),            # the dark COCKTAILS panel
    'awning': ('trim', (0.32, 0.04, 0.03)),           # the small dark red canopy
    'step': ('stone', (0.55, 0.54, 0.5)),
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
CU, SU = 0.99893, -0.0462   # u runs along Colorado Street towards the east, v up C Street towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -5.4, 5.4        # the west side on C Street and the east side against the neighbour
V0, V1 = -12.06, 12.06    # the front on Colorado Street and the back
FL = ground_l(0, V0 + 1.0) + 0.12   # the floor, at the street: the ground rises 1.5 m to the back
RF = FL + 7.6             # the flat roof, over two storeys
PZ = RF + 0.25            # the top of its thin dark edge
# ---- 2. the walls -----------------------------------------------------------------------------
FRONT = Side((U0, V0), (U1, V0))     # on Colorado Street, west to east
EAST = Side((U1, V0), (U1, V1))      # against the neighbour
BACK = Side((U1, V1), (U0, V1))
WEST = Side((U0, V1), (U0, V0))      # on C Street, north to south
BR = 7.4                  # where the brick east end starts along the front (and ends along the back)


def span_wall(side, s0, s1, z0, z1, holes, mat):
    """A wall from s0 to s1 and z0 to z1, round the openings (s0, s1, z0, z1) in it."""
    edges = sorted({s0, s1} | {h[k] for h in holes for k in (0, 1) if s0 < h[k] < s1})
    for a, b in zip(edges, edges[1:]):
        spans = [(z0, z1)]
        for h in holes:
            if h[0] <= a + 1e-6 and h[1] >= b - 1e-6:
                new = []
                for p, q in spans:
                    if h[3] <= p or h[2] >= q:
                        new.append((p, q))
                        continue
                    if h[2] > p:
                        new.append((p, h[2]))
                    if h[3] < q:
                        new.append((h[3], q))
                spans = new
        for p, q in spans:
            wall(side.at(a), side.at(b), p, q, mat)


def battens(side, s0, s1, z0, z1, holes, step=0.5):
    """The battens of the white board-and-batten siding, stopping at the openings."""
    k = 0
    s = s0 + step / 2
    while s < s1 - 0.1:
        spans = [(z0, z1)]
        for h in holes:
            if h[0] - 0.08 <= s <= h[1] + 0.08:
                new = []
                for p, q in spans:
                    if h[3] <= p or h[2] >= q:
                        new.append((p, q))
                        continue
                    if h[2] > p:
                        new.append((p, h[2]))
                    if h[3] < q:
                        new.append((h[3], q))
                spans = new
        for p, q in spans:
            a, b = side.at(s - 0.035, 0.03), side.at(s + 0.035, 0.03)
            M.quad((*a, p), (*b, p), (*b, q), (*a, q), 'batten')
        s += step


def reveals(side, s0, s1, z0, z1, d, rev, sill='coping'):
    for s, sg in ((s0, 1), (s1, -1)):
        a, b = side.at(s, 0), side.at(s, -d)
        if sg > 0:
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), rev)
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), rev)
    a, b, c, e = side.at(s0, 0), side.at(s1, 0), side.at(s1, -d), side.at(s0, -d)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*e, z0), sill)
    M.quad((*e, z1), (*c, z1), (*b, z1), (*a, z1), rev)


def grid(side, s0, s1, z0, z1, cols, rows, mat, out=0.0, w=0.05):
    """A window's frame: the outer frame and its glazing bars, `cols` panes across and `rows` up."""
    for k in range(cols + 1):
        s = s0 + (s1 - s0) * k / cols
        a, b = side.at(max(s - w, s0), out), side.at(min(s + w, s1), out)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    for k in range(rows + 1):
        z = z0 + (z1 - z0) * k / rows
        a, b = side.at(s0, out + 0.005), side.at(s1, out + 0.005)
        M.quad((*a, max(z - w, z0)), (*b, max(z - w, z0)), (*b, min(z + w, z1)), (*a, min(z + w, z1)), mat)


def garage(side, s0, s1, z0, z1, holes, rev='block'):
    """A glass roll-up garage door: big panes in a white grid."""
    a, b = side.at(s0, -0.1), side.at(s1, -0.1)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    grid(side, s0, s1, z0, z1, 4, 4, 'gframe', out=-0.08)
    reveals(side, s0, s1, z0, z1, 0.1, rev, sill='fascia')
    holes.append((s0, s1, z0, z1))


def black_window(side, s0, s1, z0, z1, holes, rev, cols=2, rows=1, glass=None):
    """A black-framed window or glass door."""
    a, b = side.at(s0, -0.07), side.at(s1, -0.07)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), glass or lit())
    grid(side, s0, s1, z0, z1, cols, rows, 'frame', out=-0.05, w=0.045)
    reveals(side, s0, s1, z0, z1, 0.07, rev)
    holes.append((s0, s1, z0, z1))


def two_sided(p, q, z0, z1, mat, gap=0.025):
    """A thin panel from p to q, with a face on each side."""
    t = (q - p).normalized()
    n = Vector((t.y, -t.x))
    wall(p, q, z0, z1, mat)
    wall(q - n * gap, p - n * gap, z0, z1, mat)


def ring(side, s, out, zc, r, mat, segs=8, th=0.035):
    """A flat steel ring in the railing, facing out from the wall."""
    for k in range(segs):
        a0, a1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
        pts = []
        for ang, rr in ((a0, r - th), (a1, r - th), (a1, r), (a0, r)):
            p = side.at(s + rr * math.cos(ang), out)
            pts.append((*p, zc + rr * math.sin(ang)))
        M.poly(list(reversed(pts)), mat)
        M.poly([(x, y, z) for x, y, z in pts], mat)


# the heights of the two storeys
BZ0, BZ1 = FL + 3.5, FL + 4.4     # the deep fascia band along the ground floor
DK = BZ1 + 0.1                    # the balcony's deck and the upstairs floor
GZ = FL + 3.2                     # the garage doors' heads

# -- the front on Colorado Street: two glass garage doors under the fascia band, the brick entrance
holes = []
garage(FRONT, 0.45, 3.55, FL, GZ, holes)
garage(FRONT, 3.85, 6.95, FL, GZ, holes)
span_wall(FRONT, 0.0, BR, ZB, BZ0, holes, 'block')
# the brick east end: its glass entrance under a small dark red canopy, a window upstairs
bh = []
black_window(FRONT, 8.4, 9.8, FL, FL + 2.4, bh, 'wall', cols=2, rows=2, glass='glass')
span_wall(FRONT, BR, FRONT.L, ZB, PZ, bh + [(8.4, 9.8, DK + 0.8, DK + 2.4)], 'wall')
black_window(FRONT, 8.4, 9.8, DK + 0.8, DK + 2.4, [], 'wall', cols=2)
M.box(8.2 + U0, 10.0 + U0, V0 - 1.0, V0, FL + 2.6, FL + 2.75, 'awning', skip=('N',))
M.quad((8.2 + U0, V0 - 1.0, FL + 2.75), (10.0 + U0, V0 - 1.0, FL + 2.75), (10.0 + U0, V0 - 1.04, FL + 2.95), (8.2 + U0, V0 - 1.04, FL + 2.95), 'awning')
M.box(8.0 + U0, 10.2 + U0, V0 - 0.9, V0, ZB, FL - 0.02, 'step', skip=('B', 'N'))
p = FRONT.at(9.1, 0.1)
M.box(p.x - 0.1, p.x + 0.1, p.y - 0.1, p.y + 0.05, FL + 2.42, FL + 2.58, 'lamp')
# upstairs: white board-and-batten, three black-framed glass doors onto the balcony
uh = []
for s0 in (0.6, 3.0, 5.4):
    black_window(FRONT, s0, s0 + 1.5, DK, DK + 2.3, uh, 'siding', cols=2, rows=1)
span_wall(FRONT, 0.0, BR, BZ1, PZ, uh, 'siding')
battens(FRONT, 0.0, BR, BZ1, RF, uh)

# -- C Street: three more garage doors at the front, the kitchen behind, white boards upstairs
wh = []
for s0, s1 in ((15.9, 18.5), (18.8, 21.4), (21.7, 23.85)):
    garage(WEST, s0, s1, FL + 0.4, GZ, wh)
door(WEST, 7.0, 8.1, 'door')
dz = ground_l(U0, V1 - 7.55) + 0.1
wh.append((7.0, 8.1, ZB, FL + 2.25))
black_window(WEST, 2.4, 3.8, dz + 1.0, dz + 2.0, wh, 'block', cols=2)
black_window(WEST, 11.0, 12.6, dz - 0.3 if dz > FL + 1.4 else FL + 1.4, FL + 2.8, wh, 'block', cols=2)
span_wall(WEST, 0.0, WEST.L, ZB, BZ0, wh, 'block')
uh = []
for k in range(8):
    s0 = 1.2 + 2.95 * k
    black_window(WEST, s0, s0 + 1.3, DK + 0.8, DK + 2.4, uh, 'siding', cols=2)
span_wall(WEST, 0.0, WEST.L, BZ1, PZ, uh, 'siding')
battens(WEST, 0.0, WEST.L, BZ1, RF, uh)

# -- the deep fascia band: grey-tan, a dark red stripe at top and bottom, white panels, the sign
OB = 0.25
band(FRONT.at(0), FRONT.at(BR), BZ0, BZ1, OB, 'fascia')
band(WEST.at(0), WEST.at(WEST.L), BZ0, BZ1, OB, 'fascia')
for side, s0, s1 in ((FRONT, -OB - 0.01, BR + OB + 0.01), (WEST, -OB - 0.01, WEST.L + OB + 0.01)):
    a, b = side.at(s0, OB + 0.01), side.at(s1, OB + 0.01)
    for z0, z1 in ((BZ0, BZ0 + 0.14), (BZ1 - 0.14, BZ1)):
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'stripe')


def panel(side, s0, s1, mat='panel', m=0.22):
    a, b = side.at(s0, OB + 0.012), side.at(s1, OB + 0.012)
    M.quad((*a, BZ0 + m), (*b, BZ0 + m), (*b, BZ1 - m), (*a, BZ1 - m), mat)


def sign(side, s_mid):
    """The cream panel: Valhalla in dark brown, BAR & GRILL in small capitals beneath."""
    panel(side, s_mid - 2.4, s_mid + 2.4, 'cream', m=0.16)
    letters(side, s_mid, OB + 0.02, BZ0 + 0.53, 'VALHALLA', 0.055, 'brown', tip=0.05)
    letters(side, s_mid, OB + 0.02, BZ0 + 0.25, 'BAR & GRILL', 0.021, 'brown')


sign(FRONT, 3.7)
for s0 in (-0.1, 6.5):
    panel(FRONT, s0, s0 + 0.85)
sign(WEST, 20.9)
for s0 in (0.4, 2.9, 5.4, 7.9, 10.4, 12.9, 15.4):
    panel(WEST, s0, s0 + 2.1)
for s, side in ((2.0, FRONT), (5.4, FRONT), (19.4, WEST), (22.4, WEST)):   # little lamps over the sign
    q = side.at(s, OB + 0.18)
    M.box(q.x - 0.08, q.x + 0.08, q.y - 0.08, q.y + 0.08, BZ1 - 0.08, BZ1 + 0.02, 'lamp')

# -- the balcony along the front: a dark deck and a black steel railing decorated with rings
BD = 1.45
M.box(U0 - 0.02, U0 + BR, V0 - BD, V0 + 0.01, BZ1 - 0.06, DK, 'deck', skip=('N',))
RL = Side((U0, V0 - BD + 0.06), (U0 + BR - 0.05, V0 - BD + 0.06))
RW = Side((U0 + 0.04, V0), (U0 + 0.04, V0 - BD + 0.06))
RE = Side((U0 + BR - 0.05, V0 - BD + 0.06), (U0 + BR - 0.05, V0))
for side in (RL, RW, RE):
    for z in (DK + 0.06, DK + 1.02):    # the rails
        two_sided(side.at(0), side.at(side.L), z - 0.035, z + 0.035, 'frame')
    n = max(1, round(side.L / 1.85))
    for k in range(n + 1):                # the posts
        s = side.L * k / n
        two_sided(side.at(max(s - 0.03, 0)), side.at(min(s + 0.03, side.L)), DK, DK + 1.06, 'frame')
    m = max(1, int(side.L / 0.62))
    for k in range(m):                    # the rings
        ring(side, side.L * (k + 0.5) / m, 0.0, DK + 0.54, 0.26, 'frame')

# -- the east wall against the neighbour, brick all the way up, with the tall metal exhaust duct
span_wall(EAST, 0.0, EAST.L, ZB, PZ, [], 'wall')
M.box(U1 + 0.04, U1 + 0.56, V0 + 3.6, V0 + 4.12, FL + 1.0, RF + 1.5, 'duct', skip=('B',))
M.box(U1 - 0.7, U1 + 0.56, V0 + 3.6, V0 + 4.12, RF + 1.0, RF + 1.5, 'duct', skip=('B',))
M.box(U1 - 0.02, U1 + 0.62, V0 + 3.54, V0 + 4.18, RF + 1.5, RF + 1.62, 'duct', skip=())
for z in (FL + 2.5, FL + 4.5, RF - 0.4):   # its brackets
    M.box(U1, U1 + 0.6, V0 + 3.56, V0 + 4.16, z, z + 0.06, 'frame', skip=())

# -- the back: brick at the east end, the painted ground floor and white boards above at the west
bz = ground_l(0, V1) + 0.1
door(BACK, 1.0, 2.1, 'door')
span_wall(BACK, 0.0, BACK.L - BR, ZB, PZ, [(1.0, 2.1, ZB, FL + 2.25)], 'wall')
bh = []
black_window(BACK, 5.0, 6.4, bz + 1.0, bz + 2.0, bh, 'block', cols=2)
span_wall(BACK, BACK.L - BR, BACK.L, ZB, BZ0, bh, 'block')
uh = []
for s0 in (4.2, 7.6):
    black_window(BACK, s0, s0 + 1.3, DK + 0.8, DK + 2.4, uh, 'siding', cols=2)
span_wall(BACK, BACK.L - BR, BACK.L, BZ0, PZ, uh, 'siding')
battens(BACK, BACK.L - BR, BACK.L, BZ0, RF, uh)

# -- the patio along the front, under the balcony: concrete underfoot, grey mesh fence panels with the
#    COCKTAILS panel on them at the left, and metal bar stools along a rail inside the fence
PO = 1.35
PZ0 = FL - 0.03
M.box(U0, U0 + BR, V0 - PO, V0, ZB, PZ0, 'step', skip=('B', 'N'))


def fence_run(p_of, L, gaps=()):
    """Mesh panels in a frame along a run of length L, p_of(s) giving the points, leaving gaps."""
    n = max(1, round(L / 1.5))
    for k in range(n):
        s0, s1 = L * k / n, L * (k + 1) / n
        if any(g0 <= (s0 + s1) / 2 <= g1 for g0, g1 in gaps):
            continue
        p, q = p_of(s0 + 0.04), p_of(s1 - 0.04)
        two_sided(p, q, PZ0 + 0.06, PZ0 + 1.02, 'mesh')
        for s in (s0, s1):
            r = p_of(s)
            M.box(r.x - 0.04, r.x + 0.04, r.y - 0.04, r.y + 0.04, PZ0, PZ0 + 1.1, 'frame', skip=('B',))


PF = Side((U0, V0 - PO), (U0 + BR, V0 - PO))    # the fence's front line, west to east
fence_run(lambda s: PF.at(s), BR, gaps=[(6.0, BR)])
fence_run(lambda s: Vector((U0, V0 - s)), PO)
fence_run(lambda s: Vector((U0 + BR, V0 - PO + s)), PO)
p0, p1 = PF.at(0.25, 0.04), PF.at(2.75, 0.04)
M.quad((*p0, PZ0 + 0.3), (*p1, PZ0 + 0.3), (*p1, PZ0 + 0.9), (*p0, PZ0 + 0.9), 'board')
letters(PF, 1.5, 0.05, PZ0 + 0.6, 'COCKTAILS', 0.042, 'panel')
M.box(U0 + 0.05, U0 + 5.95, V0 - PO + 0.04, V0 - PO + 0.3, PZ0 + 1.04, PZ0 + 1.1, 'deck', skip=())   # the rail
for k in range(7):
    q = PF.at(0.7 + 0.8 * k, -0.45)
    M.box(q.x - 0.03, q.x + 0.03, q.y - 0.03, q.y + 0.03, PZ0, PZ0 + 0.72, 'stool', skip=('B', 'T'))
    M.box(q.x - 0.19, q.x + 0.19, q.y - 0.19, q.y + 0.19, PZ0 + 0.72, PZ0 + 0.78, 'stool', skip=())
    M.box(q.x - 0.17, q.x + 0.17, q.y - 0.17, q.y + 0.17, PZ0 + 0.3, PZ0 + 0.33, 'stool', skip=())

# ---- 3. the flat roof inside its thin dark edge ----------------------------------------------------
IN = 0.2
inner = [(U0 + IN, V0 + IN), (U1 - IN, V0 + IN), (U1 - IN, V1 - IN), (U0 + IN, V1 - IN)]
outer = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
M.poly([(*p, RF) for p in inner], 'roof')
for k in range(4):
    a, b = inner[k], inner[(k + 1) % 4]
    M.quad((*b, RF), (*a, RF), (*a, PZ), (*b, PZ), 'coping')
    A, B = outer[k], outer[(k + 1) % 4]
    M.quad((*A, PZ), (*B, PZ), (*b, PZ), (*a, PZ), 'coping')
    t = (Vector(B) - Vector(A)).normalized()
    nn = Vector((t.y, -t.x)) * 0.05
    M.quad((*(Vector(A) + nn), PZ - 0.22), (*(Vector(B) + nn), PZ - 0.22), (*(Vector(B) + nn), PZ + 0.02), (*(Vector(A) + nn), PZ + 0.02), 'coping')
for u, v, w, d, h in ((-2.5, 2.0, 1.6, 1.4, 0.9), (1.5, -4.0, 1.2, 1.2, 0.7), (0.5, 7.5, 2.0, 1.4, 0.8)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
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
