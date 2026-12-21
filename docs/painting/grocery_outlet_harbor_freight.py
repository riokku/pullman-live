# Builds the building on South Grand Avenue that holds Grocery Outlet and Harbor Freight Tools for
# Pullman Live (decision 0144): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: a big box of about 82 m by 82 m, with a strip 4.4 m deep along
# most of its west front, onto the parking lot. Written notes taken by hand from Street View pictures
# from the car park (September 2022) describe it, and it builds:
#   - the front strip as part of the building, under the dark flat roof and its units;
#   - Grocery Outlet's front to the north: pale grey block with a red strip along its foot and a
#     darker grey band naming the departments, a row of windows full of posters, glass doors at its
#     south end, and its red GROCERY OUTLET panel with BARGAIN MARKET in yellow-gold;
#   - Harbor Freight's taller tan box to the south: square-scored panels with a thin navy stripe and
#     a navy cap, white-framed glass doors marked STE 3 and 1450 under a bright blue standing-seam
#     awning, HARBOR FREIGHT in red with a dark outline over a blue QUALITY TOOLS LOWEST PRICES band;
#   - the back and sides in plain grey block, with side doors and loading docks in the low ground
#     along the east side;
#   - cart corrals, soil bags on pallets and yellow bollards along the front.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The walls follow the outline's sides, so the
# building is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I grocery_outlet_harbor_freight.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -200.55,1551.84 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/grocery_outlet_harbor_freight.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'grocery_outlet_harbor_freight'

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
    'wall': ('stone', (0.6, 0.61, 0.6)),              # the pale grey block (Grocery Outlet's part and the back)
    'go_band': ('stone', (0.3, 0.31, 0.32)),          # the darker grey band across Grocery Outlet's front
    'red_strip': ('trim', (0.6, 0.04, 0.03)),         # the red strip along its foot
    'hf_wall': ('trim', (0.68, 0.56, 0.38)),          # Harbor Freight's tan square-scored panels
    'score': ('trim', (0.46, 0.37, 0.24)),            # the panels' scored lines
    'navy': ('trim', (0.02, 0.04, 0.14)),             # Harbor Freight's thin navy stripe and cap
    'coping': ('trim', (0.8, 0.79, 0.76)),            # the parapets' coping, the sills
    'flat': ('flat_roof', (0.17, 0.18, 0.19)),        # the dark main roof
    'kit': ('iron', (0.6, 0.6, 0.59)),                # the units on the roof
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'frame_white': ('trim', (0.9, 0.9, 0.88)),        # Harbor Freight's white door frames
    'door': ('siding', (0.5, 0.48, 0.44)),            # the side and back doors
    'dock': ('siding', (0.62, 0.62, 0.6)),            # the loading-dock doors
    'bumper': ('iron', (0.08, 0.08, 0.08)),           # the docks' black bumpers
    'step': ('trim', (0.6, 0.6, 0.58)),               # the concrete stoops
    'awn_blue': ('iron', (0.02, 0.18, 0.72)),         # the bright blue standing-seam awning over Harbor Freight's doors
    'seam_blue': ('iron', (0.08, 0.3, 0.85)),         # its seams
    'soffit': ('trim', (0.55, 0.55, 0.52)),           # its underside
    'go_board': ('trim', (0.6, 0.03, 0.03)),          # Grocery Outlet's red panel
    'hf_band': ('trim', (0.03, 0.14, 0.6)),           # Harbor Freight's blue band
    'outline': ('trim', (0.05, 0.04, 0.04)),          # the dark outline round Harbor Freight's red letters
    'poster_y': ('trim', (0.9, 0.68, 0.05)),          # the promotional posters in Grocery Outlet's windows
    'poster_r': ('trim', (0.72, 0.06, 0.04)),
    'poster_g': ('trim', (0.12, 0.42, 0.1)),
    'poster_w': ('trim', (0.86, 0.86, 0.82)),
    'rail': ('iron', (0.55, 0.55, 0.55)),             # the cart corrals' rails
    'pallet': ('wood', (0.45, 0.32, 0.18)),           # the pallets
    'bags': ('siding', (0.28, 0.19, 0.1)),            # the stacked bags of soil
    'bags_g': ('siding', (0.1, 0.26, 0.08)),
    'bollard': ('iron', (0.85, 0.62, 0.02)),          # the yellow bollards
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # the white letters, lit after dark
    'gold_lit': ('lamp', (1.0, 0.72, 0.1)),           # Grocery Outlet's yellow-gold 'bargain market'
    'red_lit': ('lamp', (0.9, 0.05, 0.04)),           # Harbor Freight's red letters
    'downlight': ('lamp', (1.0, 0.86, 0.62)),         # the lights over the loading docks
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


def glass_wall(side, s0, s1, z0, z1, step=1.5, frame='frame'):
    """A run of windows from s0 to s1, between dark mullions, set a little into the wall."""
    n = max(1, round((s1 - s0) / step))
    w = (s1 - s0) / n
    for k in range(n):
        a, b = side.at(s0 + k * w, -0.06), side.at(s0 + (k + 1) * w, -0.06)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    for k in range(n + 1):
        s = s0 + k * w
        a, b = side.at(s - 0.05, 0.02), side.at(s + 0.05, 0.02)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), frame)
    for z in (z0 + 0.04, z1 - 0.04):
        a, b = side.at(s0, 0.02), side.at(s1, 0.02)
        M.quad((*a, z - 0.04), (*b, z - 0.04), (*b, z + 0.04), (*a, z + 0.04), frame)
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


def door(side, s0, s1, mat, glazed=False, frame='frame'):
    a, b = side.at(s0, -0.05), side.at(s1, -0.05)
    g = FL
    M.quad((*a, ZB), (*b, ZB), (*b, g + 2.25), (*a, g + 2.25), 'glass' if glazed else mat)
    if glazed:   # the frames of a pair of glass doors
        for s in (s0, (s0 + s1) / 2, s1):
            p, q = side.at(s - 0.05, 0.0), side.at(s + 0.05, 0.0)
            M.quad((*p, g), (*q, g), (*q, g + 2.25), (*p, g + 2.25), frame)
        for z in (g + 0.05, g + 1.05, g + 2.2):
            p, q = side.at(s0, 0.0), side.at(s1, 0.0)
            M.quad((*p, z - 0.05), (*q, z - 0.05), (*q, z + 0.05), (*p, z + 0.05), frame)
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
    '0': ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    '3': ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'K': ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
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


def outlined(side, s_mid, out, z_mid, text, U, mat, omat, e=0.35):
    """Block capitals with a dark outline: each stroke drawn again a little bigger just behind it."""
    width = U * (6 * len(text) - 1)
    st = s_mid - width / 2
    for ch in text:
        if ch != ' ':
            cx = st + 2.5 * U
            for q0, q1, r0, r1 in glyph_rects(ch):
                for m, ee, o in ((omat, e, out - 0.01), (mat, 0.0, out)):
                    pts = []
                    for qq, rr in ((q0 - ee, r1 + ee), (q1 + ee, r1 + ee), (q1 + ee, r0 - ee), (q0 - ee, r0 - ee)):
                        p = side.at(cx + (qq - 2.5) * U, o)
                        pts.append((*p, z_mid + (3.5 - rr) * U))
                    M.poly(pts, m)
        st += U * 6


# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ------------------------
OUT = [(-18.85, 40.64), (-18.95, 32.74), (-23.35, 32.74), (-24.05, -30.46), (-20.15, -30.56),
       (-20.35, -41.86), (62.35, -42.86), (63.35, 39.64)]
BODY = OUT                             # the whole box, the strip along the front included
NWC = Side(OUT[0], OUT[1])            # the short west wall north of the front strip
SWC = Side(OUT[4], OUT[5])            # and south of it
ARC = Side(OUT[2], OUT[3])            # the front strip's face onto the parking lot: the shop fronts
ARN = Side(OUT[1], OUT[2])            # its north end
ARS = Side(OUT[3], OUT[4])            # its south end
SOUTH = Side(OUT[5], OUT[6])
EAST = Side(OUT[6], OUT[7])
NORTH = Side(OUT[7], OUT[0])
FL = max(ground(*p) for p in (OUT[1], OUT[2], OUT[3], OUT[4])) + 0.05   # the floor, at the west front
WT = FL + 7.0          # the parapet's top
RF = FL + 6.5          # the main roof
HT = FL + 9.2          # the top of Harbor Freight's taller box
SPLIT = 38.0           # where Grocery Outlet's front gives way to Harbor Freight's, along the front strip
XB = -6.0              # how far back Harbor Freight's taller box reaches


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


def clad(side, top, holes):
    """Plain pale grey block from below the ground up to `top`, round the openings."""
    holed(side, ZB, top, holes, 'wall')


def go_clad(side, holes):
    """Grocery Outlet's pale grey block, with the red strip along its foot and the darker grey band."""
    holed(side, ZB, FL + 0.5, holes, 'red_strip')
    holed(side, FL + 0.5, FL + 4.2, holes, 'wall')
    holed(side, FL + 4.2, FL + 5.0, holes, 'go_band')
    holed(side, FL + 5.0, WT, holes, 'wall')


def cut(s0, s1, z, holes, along):
    """The pieces of a scored line (along s at height z, or up at s from z0 to z1) that miss the openings."""
    if along:
        pieces = [(s0, s1)]
        for h in holes:
            if h[2] <= z <= h[3]:
                pieces = [q for p0, p1 in pieces for q in ((p0, min(p1, h[0])), (max(p0, h[1]), p1)) if q[1] - q[0] > 0.05]
        return pieces
    return [(s0, s1)]


def hf_clad(side, top, holes):
    """Harbor Freight's tan box of square-scored panels, with its thin navy stripe and navy cap."""
    holed(side, ZB, top, holes, 'hf_wall')
    k = 1.5
    while k < side.L - 0.3:              # the upright score lines, stopping at the openings
        z0 = FL
        for h in holes:
            if h[0] - 0.05 <= k <= h[1] + 0.05:
                z0 = max(z0, h[3])
        a, b = side.at(k - 0.025, 0.02), side.at(k + 0.025, 0.02)
        if top - 0.45 > z0:
            M.quad((*a, z0), (*b, z0), (*b, top - 0.45), (*a, top - 0.45), 'score')
        k += 1.5
    z = FL + 1.5
    while z < top - 0.6:                 # and the level ones
        if not (FL + 4.5 < z < FL + 4.9):
            for p0, p1 in cut(0.0, side.L, z, holes, True):
                a, b = side.at(p0, 0.02), side.at(p1, 0.02)
                M.quad((*a, z - 0.025), (*b, z - 0.025), (*b, z + 0.025), (*a, z + 0.025), 'score')
        z += 1.5
    band(side.at(0), side.at(side.L), FL + 4.62, FL + 4.78, 0.03, 'navy', ends=False)
    band(side.at(0), side.at(side.L), top - 0.4, top, 0.08, 'navy', ends=False)


def awning(side, s0, s1, mat, seam, zt, out=1.6, drop=0.55):
    """A standing-seam metal shed awning from s0 to s1: its slope, seams, front edge, ends and underside."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    zf = zt - drop
    M.quad((*A, zf), (*B, zf), (*b, zt), (*a, zt), mat)
    M.quad((*a, zt - 0.04), (*b, zt - 0.04), (*B, zf - 0.04), (*A, zf - 0.04), 'soffit')
    M.quad((*A, zf - 0.2), (*B, zf - 0.2), (*B, zf), (*A, zf), mat)
    M.poly([(*a, zt), (*A, zf), (*A, zf - 0.2)], mat)
    M.poly([(*B, zf - 0.2), (*B, zf), (*b, zt)], mat)
    k = s0 + 0.45
    while k < s1 - 0.2:
        p, q = side.at(k - 0.03, 0.02), side.at(k + 0.03, 0.02)
        P, Q = side.at(k - 0.03, out), side.at(k + 0.03, out)
        M.quad((*P, zf + 0.03), (*Q, zf + 0.03), (*q, zt + 0.03), (*p, zt + 0.03), seam)
        k += 0.45


def panel(side, s0, s1, z0, z1, mat, out=0.15):
    """A sign panel standing proud of a wall: its face, ends, top and underside."""
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)


def ring(poly, top, roof, mat):
    """A parapet's coping and inner face round an outline, and the flat roof inside it."""
    IN = inset(poly, 0.3)
    for i in range(len(poly)):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
        c, d = Vector(IN[(i + 1) % len(poly)]), Vector(IN[i])
        M.quad((*a, top), (*b, top), (*c, top), (*d, top), 'coping')
        M.quad((*d, top), (*c, top), (*c, roof), (*d, roof), mat)
    flat(IN, roof, 'flat')


def stoop(side, s0, s1):
    """A concrete stoop up to the floor in front of a door, where the ground is lower."""
    a, b, A, B = side.at(s0 - 0.3, 0), side.at(s1 + 0.3, 0), side.at(s0 - 0.3, 1.4), side.at(s1 + 0.3, 1.4)
    M.poly([(*a, FL), (*A, FL), (*B, FL), (*b, FL)][::-1], 'step')
    for p, q in ((A, B), (a, A), (B, b)):
        M.quad((*p, ZB), (*q, ZB), (*q, FL), (*p, FL), 'step')


# ---- 2. the west front: Grocery Outlet to the north, Harbor Freight's taller box to the south ------
RNG_P = random.Random(11)
# Grocery Outlet: its row of windows full of posters, glass doors at its right (south) end
GO_HOLES = [(3.0, 27.0, FL + 0.9, FL + 3.0), (29.6, 36.4, FL, FL + 3.0)]
GOF = Side(ARC.a, ARC.at(SPLIT))
go_clad(GOF, GO_HOLES)
glass_wall(GOF, 3.0, 27.0, FL + 0.9, FL + 3.0, step=2.0)
for k in range(12):                       # the posters, filling most of the panes
    if RNG_P.random() < 0.8:
        s0 = 3.0 + k * 2.0 + 0.2
        h = RNG_P.uniform(1.1, 1.7)
        p, q = GOF.at(s0, -0.035), GOF.at(s0 + 1.6, -0.035)
        M.quad((*p, FL + 1.1), (*q, FL + 1.1), (*q, FL + 1.1 + h), (*p, FL + 1.1 + h), RNG_P.choice(['poster_y', 'poster_r', 'poster_g', 'poster_w']))
for a, b in ((29.8, 32.8), (33.2, 36.2)):  # two pairs of sliding glass doors
    door(GOF, a, b, 'glass', glazed=True)
glass_wall(GOF, 29.6, 36.4, FL + 2.25, FL + 3.0, step=3.4)
go_clad(NWC, [])
go_clad(ARN, [])
# Grocery Outlet's red panel, and the departments on the darker band under it
panel(GOF, 9.0, 25.0, FL + 5.15, FL + 6.85, 'go_board')
letters(GOF, 17.0, 0.17, FL + 6.32, 'GROCERY OUTLET', 0.15, 'letters_lit')
letters(GOF, 17.0, 0.17, FL + 5.55, 'BARGAIN MARKET', 0.05, 'gold_lit')
letters(GOF, 17.0, 0.02, FL + 4.6, 'PRODUCE DAIRY MEAT ORGANICS WINE', 0.045, 'letters_lit')
# Harbor Freight: the taller tan box, its white-framed glass doors under the blue awning
HFF = Side(ARC.at(SPLIT), ARC.b)          # s on it is SPLIT less than along the front
HF_DOOR = (11.0, 13.4)
HF_HOLES = [(10.2, 14.2, FL, FL + 3.0)]
hf_clad(HFF, HT, HF_HOLES)
door(HFF, *HF_DOOR, 'glass', glazed=True, frame='frame_white')
glass_wall(HFF, 10.2, 11.0, FL, FL + 2.25, step=0.8, frame='frame_white')
glass_wall(HFF, 13.4, 14.2, FL, FL + 2.25, step=0.8, frame='frame_white')
glass_wall(HFF, 10.2, 14.2, FL + 2.25, FL + 3.0, step=4.0, frame='frame_white')
letters(HFF, 11.6, 0.01, FL + 2.62, 'STE 3', 0.035, 'letters_lit')
letters(HFF, 13.2, 0.01, FL + 2.62, '1450', 0.035, 'letters_lit')
awning(HFF, 9.4, 15.0, 'awn_blue', 'seam_blue', FL + 3.55)
outlined(HFF, 12.6, 0.06, FL + 7.6, 'HARBOR FREIGHT', 0.15, 'red_lit', 'outline')
panel(HFF, 6.0, 19.2, FL + 5.7, FL + 6.55, 'hf_band', out=0.1)
letters(HFF, 12.6, 0.12, FL + 6.12, 'QUALITY TOOLS LOWEST PRICES', 0.062, 'letters_lit')
hf_clad(ARS, HT, [])
hf_clad(SWC, HT, [])
# the box's other faces, standing above the main roof, and its own roof
YS = HFF.a.y
P_S = Vector((XB, OUT[5][1] + (OUT[6][1] - OUT[5][1]) * (XB - OUT[5][0]) / (OUT[6][0] - OUT[5][0])))
hf_clad(Side((XB, YS), HFF.a), HT, [])
hf_clad(Side(P_S, (XB, YS)), HT, [])
ring([tuple(HFF.a), OUT[3], OUT[4], OUT[5], tuple(P_S), (XB, YS)], HT, HT - 0.4, 'hf_wall')

# ---- along the front (on the map's own paving): the cart corrals, the soil on pallets and the yellow bollards
for s0 in (25.6, 37.0):                   # two cart corrals by Grocery Outlet's doors
    corners = [GOF.at(s0, 0.9), GOF.at(s0 + 2.6, 0.9), GOF.at(s0 + 2.6, 2.1), GOF.at(s0, 2.1)] if s0 < 30 else \
              [ARC.at(s0, 0.9), ARC.at(s0 + 2.6, 0.9), ARC.at(s0 + 2.6, 2.1), ARC.at(s0, 2.1)]
    for c in corners:
        M.box(c.x - 0.03, c.x + 0.03, c.y - 0.03, c.y + 0.03, FL, FL + 1.0, 'rail', skip=('B', 'T'))
    for i, j in ((0, 1), (2, 3), (1, 2)):
        for z in (FL + 0.5, FL + 0.97):
            p, q = corners[i], corners[j]
            M.quad((*p, z - 0.03), (*q, z - 0.03), (*q, z + 0.03), (*p, z + 0.03), 'rail')
            M.quad((*q, z - 0.03), (*p, z - 0.03), (*p, z + 0.03), (*q, z + 0.03), 'rail')
for k, s0 in enumerate((4.0, 6.6, 9.2, 14.0, 16.6, 21.0)):   # stacked bags of soil on pallets
    p0, p1, p2 = GOF.at(s0, 0.4), GOF.at(s0 + 1.2, 0.4), GOF.at(s0, 1.4)
    u0, u1 = min(p0.x, p1.x, p2.x), max(p0.x, p1.x, p2.x)
    v0, v1 = min(p0.y, p1.y, p2.y), max(p0.y, p1.y, p2.y)
    M.box(u0, u1, v0, v1, FL, FL + 0.14, 'pallet', skip=('B',))
    M.box(u0 + 0.05, u1 - 0.05, v0 + 0.05, v1 - 0.05, FL + 0.14, FL + 0.14 + (0.7 if k % 2 else 0.95), 'bags_g' if k % 3 == 1 else 'bags', skip=('B',))
for sd, ss in ((GOF, (29.6, 31.2, 32.8, 34.4, 36.0)), (HFF, (9.6, 11.2, 12.8, 14.4))):   # the yellow bollards
    for s_ in ss:
        c = sd.at(s_, 2.7)
        M.box(c.x - 0.1, c.x + 0.1, c.y - 0.1, c.y + 0.1, FL - 0.2, FL + 0.95, 'bollard', skip=('B',))

# ---- 3. the south side, the east side (loading docks) and the north side ----------------------
SOUTH_DOORS = [(62.0, 64.0), (74.0, 75.0)]
SOUTH_A = Side(OUT[5], P_S)
SOUTH_B = Side(P_S, OUT[6])
SO = SOUTH_A.L
hf_clad(SOUTH_A, HT, [])
clad(SOUTH_B, WT, [(a - SO, b - SO, FL, FL + 2.25) for a, b in SOUTH_DOORS])
door(SOUTH, 62.0, 64.0, 'glass', glazed=True)
door(SOUTH, 74.0, 75.0, 'door')
for a, b in SOUTH_DOORS:
    stoop(SOUTH, a, b)
DOCKS = [(28.0, 31.0), (34.0, 37.0), (40.0, 43.0)]
clad(EAST, WT, [(a, b, FL, FL + 3.0) for a, b in DOCKS] + [(48.0, 49.0, FL, FL + 2.25)])
for a, b in DOCKS:
    p, q = EAST.at(a, -0.1), EAST.at(b, -0.1)
    M.quad((*p, FL), (*q, FL), (*q, FL + 3.0), (*p, FL + 3.0), 'dock')
    for k in range(1, 6):
        z = FL + 3.0 * k / 6
        M.quad((*EAST.at(a, -0.08), z - 0.025), (*EAST.at(b, -0.08), z - 0.025), (*EAST.at(b, -0.08), z + 0.025), (*EAST.at(a, -0.08), z + 0.025), 'frame')
    wall(EAST.at(a), EAST.at(b), ZB, FL, 'wall')
    for s in (a + 0.2, b - 0.2):                                  # the black bumpers
        c = EAST.at(s, 0.12)
        M.box(c.x - 0.15, c.x + 0.15, c.y - 0.15, c.y + 0.15, FL - 1.0, FL - 0.2, 'bumper', skip=('B',))
    lp = EAST.at((a + b) / 2, 0.0)
    M.box(lp.x - 0.15, lp.x + 0.15, lp.y - 0.15, lp.y + 0.15, FL + 3.4, FL + 3.65, 'downlight', skip=())
door(EAST, 48.0, 49.0, 'door')
stoop(EAST, 48.0, 49.0)
clad(NORTH, WT, [(30.0, 31.0, FL, FL + 2.25)])
door(NORTH, 30.0, 31.0, 'door')

# ---- 4. the parapet and the dark main roof with its units -------------------------------------
IN = inset(BODY, 0.3)
for i in range(len(BODY)):
    a, b = Vector(BODY[i]), Vector(BODY[(i + 1) % len(BODY)])
    c, d = Vector(IN[(i + 1) % len(BODY)]), Vector(IN[i])
    M.quad((*a, WT), (*b, WT), (*c, WT), (*d, WT), 'coping')
    M.quad((*d, WT), (*c, WT), (*c, RF), (*d, RF), 'wall')
flat(IN, RF, 'flat')
for x, y, sz in ((-6, 22, 2.0), (6, 22, 1.6), (20, 22, 1.8), (34, 22, 1.6), (44, 20, 1.6), (-10, 14, 1.4),
                 (-12, 4, 1.6), (12, 10, 2.4), (24, 6, 1.6), (38, 10, 1.6), (48, 14, 1.4), (-4, -4, 1.8),
                 (8, -6, 1.6), (22, -6, 1.6), (36, -8, 1.6), (48, -2, 1.4), (-8, -20, 1.4), (14, -22, 1.6),
                 (30, -22, 1.6), (46, -20, 1.4)):
    M.box(x, x + sz, y, y + sz * 0.8, RF, RF + 1.0, 'kit', skip=('B',))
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
