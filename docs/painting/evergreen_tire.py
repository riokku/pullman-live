# Builds Evergreen Tire and Auto Repair on NE Stadium Way for Pullman Live (decision 0142): its true
# shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's: a long, narrow building of about 47 m by 12 m between the railway
# and its service yard, narrower for its last 8 m at the north-east end, its south-west end facing
# Stadium Way. Its look follows written notes taken from street-level photos (September 2025):
#   - white corrugated metal on the upper walls, the lower walls painted white over a blue base,
#     with a thin red stripe along the side walls; a low metal gable roof running back from the street;
#   - across the front, glass shop windows and a glass door under a mansard awning in segments, with
#     a red top band and faces printed with a black-and-white tyre-tread pattern, and a navy sign
#     panel set into its middle: EVERGREEN TIRE in white between white tread stripes, and FULL
#     SERVICE, AUTO REPAIR, TIRES under it; red, white and blue pennants along the awning, and red
#     and white banners in the windows;
#   - white roll-up doors for the service bays along the side, onto the yard, and a stars-and-stripes
#     tube man by them;
#   - a pole sign at the corner by Stadium Way: a white box with black tread stripes down its sides, a
#     black winged badge and SERVICE TIRES REPAIRS in black, over a dark message board, on a dark
#     steel pole with a small blue and white plate;
#   - a taller flat-roofed block at the north-east end, brighter in the aerial view, with its own
#     roll-up door.
# The letters are plain block capitals and the badge is a simple shape; no logos are copied.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# its length towards the north-east, v across it towards the railway) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and a sign and lights that come on after dark
# ('..._lamp').
#
# usage: python -I evergreen_tire.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 423.08,-982.7 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/evergreen_tire.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'evergreen_tire'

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
BLUE = (0.03, 0.09, 0.38)
RED = (0.58, 0.03, 0.02)
MATS = {  # key: (tile, colour)
    'wall': ('siding', (0.86, 0.86, 0.84)),           # the white corrugated metal on the upper walls
    'lower': ('stone', (0.84, 0.83, 0.8)),            # the lower walls, painted white
    'wainscot': ('trim', BLUE),                       # the blue base
    'stripe': ('trim', RED),                          # the thin red stripe along the side walls
    'trim': ('trim', (0.84, 0.84, 0.82)),             # the white corner and eave trims
    'roof': ('slate', (0.6, 0.62, 0.62)),             # the pale metal roof
    'flat': ('flat_roof', (0.78, 0.78, 0.76)),        # the north-east block's white roof
    'coping': ('trim', (0.78, 0.76, 0.7)),            # its coping, the sills
    'roller': ('siding', (0.88, 0.88, 0.86)),         # the white roll-up doors
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames, the doors' ribs
    'door': ('siding', (0.5, 0.5, 0.5)),              # the side doors
    'awning_red': ('trim', RED),                      # the awning's red top band
    'tread': ('trim', (0.05, 0.05, 0.055)),           # the awning's faces, black...
    'tread_white': ('trim', (0.9, 0.9, 0.88)),        # ...with the white tread marks printed on
    'board': ('trim', (0.02, 0.04, 0.16)),            # the navy sign panel
    'banner_red': ('trim', RED),                      # the window banners
    'banner_white': ('trim', (0.92, 0.92, 0.9)),
    'sign_white': ('trim', (0.94, 0.94, 0.92)),       # the pole sign's white box
    'black': ('trim', (0.03, 0.03, 0.03)),            # its tread stripes, badge and letters
    'pole': ('iron', (0.12, 0.12, 0.13)),             # the dark steel pole
    'plate_blue': ('trim', BLUE),                     # the small plate on the pole
    'pennant_red': ('trim', RED),
    'pennant_white': ('trim', (0.92, 0.92, 0.9)),
    'pennant_blue': ('trim', BLUE),
    'screen': ('lamp', (1.0, 0.55, 0.12)),            # the message board, lit
    'letters_lit': ('lamp', (1.0, 0.98, 0.94)),       # the white letters, lit after dark
    'sign_lit': ('lamp', (1.0, 0.98, 0.94)),          # the pole sign's box, lit from inside after dark
    'walllight': ('lamp', (1.0, 0.86, 0.6)),          # the lights over the bays
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the vents and the unit on the roof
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
    '*': ['.....', '.....', '.....', '..X..', '.....', '.....', '.....'],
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
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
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


# ---- 1. the frame, the outline (OpenStreetMap's) and the heights ------------------------------
CU, SU = 0.6036, 0.7973     # u runs along the building towards the north-east, v across it to the railway


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1, U2 = -28.85, 10.27, 18.57     # the south-west end, the step, the north-east end
V0, V1, V2 = -4.83, -2.63, 7.44       # the yard side, the north-east block's yard side, the railway side
OUT = [(U0, V0), (U1, V0), (U1, V1), (U2, V1), (U2, V2), (U0, V2)]
YARD = Side((U0, V0), (U1, V0))       # the service bays' side, onto the yard
STEP = Side((U1, V0), (U1, V1))
NEB = Side((U1, V1), (U2, V1))        # the north-east block's yard side
NEE = Side((U2, V1), (U2, V2))        # the north-east end
NWB = Side((U2, V2), (U1, V2))        # the north-east block's railway side
ROAD = Side((U1, V2), (U0, V2))       # the main block's railway side
SWE = Side((U0, V2), (U0, V0))        # the south-west end, by the parking spaces, towards Stadium Way
FL = max(ground_l(*p) for p in OUT)   # the floor, at the highest corner
WS = FL + 0.45         # the blue base's top
WL = FL + 2.4          # where the white corrugated metal starts above the painted lower walls
EH = FL + 4.6          # the main block's eaves
RH = FL + 6.0          # its ridge
VR = (V0 + V2) / 2     # where the ridge runs
BT = FL + 6.6          # the north-east block's parapet top
BR = FL + 6.3          # its flat roof


def roof_z(v):
    """The underside of the main block's roof above v (the gable's slope)."""
    return EH + (RH - EH) * (1 - abs(v - VR) / ((V2 - V0) / 2))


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


def clad(side, top, holes, stripe=False):
    """The blue base, the painted lower wall and the white corrugated metal above it, round the
    openings, with the thin red stripe along a side wall."""
    holed(side, ZB, WS, holes, 'wainscot')
    holed(side, WS, WL, holes, 'lower')
    holed(side, WL, top, holes, 'wall')
    if stripe:
        cuts = sorted((h[0], h[1]) for h in holes if h[2] < FL + 0.7)
        s0 = 0.0
        for c0, c1 in cuts + [(side.L, side.L)]:
            if c0 > s0:
                a, b = side.at(s0, 0.03), side.at(c0, 0.03)
                M.quad((*a, FL + 0.55), (*b, FL + 0.55), (*b, FL + 0.67), (*a, FL + 0.67), 'stripe')
            s0 = max(s0, c1)


def roller(side, s0, s1, h):
    """A white roll-up door with its ribs and a row of little windows, set into the wall."""
    a, b = side.at(s0, -0.12), side.at(s1, -0.12)
    M.quad((*a, ZB), (*b, ZB), (*b, FL + h), (*a, FL + h), 'roller')
    for k in range(1, 8):
        z = FL + h * k / 8
        p, q = side.at(s0, -0.1), side.at(s1, -0.1)
        M.quad((*p, z - 0.025), (*q, z - 0.025), (*q, z + 0.025), (*p, z + 0.025), 'frame')
    n = max(2, round((s1 - s0) / 0.9))
    for k in range(n):
        p, q = side.at(s0 + (s1 - s0) * (k + 0.15) / n, -0.09), side.at(s0 + (s1 - s0) * (k + 0.85) / n, -0.09)
        M.quad((*p, FL + h * 0.55), (*q, FL + h * 0.55), (*q, FL + h * 0.66), (*p, FL + h * 0.66), lit())
    for s, sg in ((s0, 1), (s1, -1)):      # the reveals and the head
        p, q = side.at(s, 0), side.at(s, -0.12)
        if sg > 0:
            M.quad((*q, ZB), (*p, ZB), (*p, FL + h), (*q, FL + h), 'trim')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, FL + h), (*p, FL + h), 'trim')
    M.quad((*side.at(s1, -0.12), FL + h), (*side.at(s0, -0.12), FL + h), (*side.at(s0), FL + h), (*side.at(s1), FL + h), 'trim')
    p, q = side.at(s0 - 0.12, 0.05), side.at(s1 + 0.12, 0.05)          # a white trim over it
    M.quad((*p, FL + h), (*q, FL + h), (*q, FL + h + 0.15), (*p, FL + h + 0.15), 'trim')


def window(side, s0, s1, z0, z1):
    glass_wall(side, s0, s1, z0, z1, step=1.2)


def lamp_box(side, s, z):
    a, b = side.at(s - 0.15, 0.0), side.at(s + 0.15, 0.0)
    A, B = side.at(s - 0.15, 0.22), side.at(s + 0.15, 0.22)
    M.quad((*A, z), (*B, z), (*B, z + 0.25), (*A, z + 0.25), 'walllight')
    M.quad((*B, z), (*A, z), (*a, z), (*b, z), 'walllight')
    M.quad((*A, z + 0.25), (*B, z + 0.25), (*b, z + 0.25), (*a, z + 0.25), 'kit')


def L(u, v):
    """A point in the building's own frame (the mesh is built in it and turned to the map at the end)."""
    return u, v


# ---- 2. the yard side: a window by the front, three service bays, a side door further back -----
BAYS = [(8.5, 12.3), (13.5, 17.3), (18.5, 22.3)]
BH = 3.8               # the bays' height
SIDE_HOLES = [(1.0, 4.0, FL + 0.9, FL + 2.4), (30.0, 31.0, FL, FL + 2.25), (33.0, 35.0, FL + 1.2, FL + 2.4)]
clad(YARD, EH, [(s0, s1, FL, FL + BH) for s0, s1 in BAYS] + SIDE_HOLES, stripe=True)
for s0, s1 in BAYS:
    roller(YARD, s0, s1, BH)
    lamp_box(YARD, (s0 + s1) / 2, FL + BH + 0.35)
window(YARD, 1.0, 4.0, FL + 0.9, FL + 2.4)
door(YARD, 30.0, 31.0, 'door')
window(YARD, 33.0, 35.0, FL + 1.2, FL + 2.4)
# the stars-and-stripes tube man by the bays: a wavy stack of red, white and blue, arms out
tx, ty = L(U0 + 25.0, V0 - 2.2)
g = ground_l(U0 + 25.0, V0 - 2.2)
M.box(tx - 0.3, tx + 0.3, ty - 0.3, ty + 0.3, g, g + 0.35, 'black', skip=('B',))
for k, (mat, dx) in enumerate((('pennant_blue', 0.0), ('pennant_white', 0.08), ('pennant_red', 0.16),
                               ('pennant_white', 0.1), ('pennant_red', 0.0), ('pennant_blue', -0.12))):
    z0 = g + 0.35 + k * 0.6
    M.box(tx + dx - 0.2, tx + dx + 0.2, ty - 0.2, ty + 0.2, z0, z0 + 0.6, mat, skip=('B',))
for sg in (1, -1):
    z = g + 2.9
    v0_, v1_ = sorted((ty + sg * 0.2, ty + sg * 1.0))
    M.box(tx - 0.08, tx + 0.08, v0_, v1_, z + 0.1 * sg, z + 0.25 + 0.3 * sg, 'pennant_red', skip=())
M.box(tx - 0.16, tx + 0.16, ty - 0.16, ty + 0.16, g + 3.95, g + 4.25, 'pennant_white', skip=('B',))

# ---- 3. the front, on Stadium Way: shop windows, a glass door, the tread awning and the sign -----
FRONT_HOLES = [(0.6, 4.9, FL + 0.6, FL + 2.7), (5.3, 7.1, FL, FL + 2.25), (7.5, 11.7, FL + 0.6, FL + 2.7)]
clad(SWE, EH, FRONT_HOLES)
window(SWE, 0.6, 4.9, FL + 0.6, FL + 2.7)
window(SWE, 7.5, 11.7, FL + 0.6, FL + 2.7)
door(SWE, 5.3, 7.1, 'glass', glazed=True)
M.quad((*SWE.at(5.3, -0.05), FL + 2.25), (*SWE.at(7.1, -0.05), FL + 2.25), (*SWE.at(7.1, -0.05), FL + 2.7), (*SWE.at(5.3, -0.05), FL + 2.7), 'glass')
for s0_, s1_, mat in ((1.0, 2.6, 'banner_red'), (2.8, 4.4, 'banner_white'), (8.0, 9.6, 'banner_white'), (9.8, 11.4, 'banner_red')):
    a, b = SWE.at(s0_, -0.03), SWE.at(s1_, -0.03)                # the banners inside the windows
    M.quad((*a, FL + 1.7), (*b, FL + 1.7), (*b, FL + 2.4), (*a, FL + 2.4), mat)
letters(SWE, 1.8, -0.02, FL + 2.05, 'TIRES', 0.04, 'banner_white')
letters(SWE, 3.6, -0.02, FL + 2.05, 'TIRES', 0.04, 'banner_red')
letters(SWE, 8.8, -0.02, FL + 2.05, 'ALIGN', 0.04, 'banner_red')
letters(SWE, 10.6, -0.02, FL + 2.05, 'ALIGN', 0.04, 'banner_white')
# the gable over the front
M.poly([(*SWE.at(0), EH), (*SWE.at(SWE.L), EH), (*SWE.at(V2 - VR), RH)], 'wall')
# the mansard awning in segments: black faces with white tread marks, a red band along the top
AD, A0, A1 = 0.9, FL + 2.9, FL + 4.0      # its depth, its foot and its top
mid = SWE.L / 2
SEGS = [(0.1, 3.0), (3.1, mid - 2.6), (mid + 2.6, SWE.L - 3.1), (SWE.L - 3.0, SWE.L - 0.1)]


def on_face(s, t, lift=0.01):
    """A point on the awning's sloping face: s along the front, t from its foot (0) to its top (1)."""
    p = SWE.at(s, AD * (1 - t) + lift)
    return (*p, A0 + (A1 - A0) * t + lift * 0.5)


for s0_, s1_ in SEGS:
    M.quad(on_face(s0_, 0, 0), on_face(s1_, 0, 0), on_face(s1_, 1, 0), on_face(s0_, 1, 0), 'tread')
    for sx, sg in ((s0_, -1), (s1_, 1)):                       # its ends
        q = [(*SWE.at(sx, 0.0), A0), (*SWE.at(sx, AD), A0), (*SWE.at(sx, 0.0), A1)]
        M.poly(q if sg > 0 else q[::-1], 'tread')
    M.quad((*SWE.at(s1_, AD), A0), (*SWE.at(s0_, AD), A0), (*SWE.at(s0_, 0.0), A0), (*SWE.at(s1_, 0.0), A0), 'tread')
    n = int((s1_ - s0_) / 0.36)
    for k in range(n):                                         # the tread: little white chevrons
        sc = s0_ + (s1_ - s0_) * (k + 0.5) / n
        for t0, t1, dx in ((0.12, 0.45, 0.1), (0.55, 0.88, -0.1)):
            M.quad(on_face(sc - 0.07, t0), on_face(sc + 0.07, t0), on_face(sc + 0.07 + dx, t1), on_face(sc - 0.07 + dx, t1), 'tread_white')
    a, b = SWE.at(s0_, 0.02), SWE.at(s1_, 0.02)                # the red band along its top
    M.quad((*a, A1), (*b, A1), (*b, A1 + 0.32), (*a, A1 + 0.32), 'awning_red')
# the navy sign panel set into its middle: EVERGREEN TIRE between white tread stripes, the services under
rbox_pts = [SWE.at(mid - 2.55, 0.15), SWE.at(mid + 2.55, 0.15)]
a, b = rbox_pts
M.quad((*a, FL + 2.75), (*b, FL + 2.75), (*b, A1 + 0.32), (*a, A1 + 0.32), 'board')
for sx in (mid - 2.55, mid + 2.55):
    M.quad((*SWE.at(sx, 0.0), FL + 2.75), (*SWE.at(sx, 0.15), FL + 2.75), (*SWE.at(sx, 0.15), A1 + 0.32), (*SWE.at(sx, 0.0), A1 + 0.32), 'board')
letters(SWE, mid, 0.17, FL + 3.85, 'EVERGREEN TIRE', 0.052, 'letters_lit')
letters(SWE, mid, 0.17, FL + 3.2, 'FULL SERVICE * AUTO REPAIR * TIRES', 0.021, 'letters_lit')
for sx in (mid - 2.35, mid + 2.2):                             # the white tread stripes either side
    for k in range(5):
        z = FL + 2.95 + k * 0.27
        M.quad((*SWE.at(sx, 0.16), z), (*SWE.at(sx + 0.15, 0.16), z), (*SWE.at(sx + 0.15, 0.16), z + 0.15), (*SWE.at(sx, 0.16), z + 0.15), 'letters_lit')
# red, white and blue pennants strung along the awning's foot
cols = ('pennant_red', 'pennant_white', 'pennant_blue')
n = int((SWE.L - 0.4) / 0.45)
for k in range(n):
    sa = 0.2 + k * 0.45
    for out, flip in ((AD + 0.03, False), (AD + 0.01, True)):    # a face each way, a hair apart
        a, b, c = SWE.at(sa, out), SWE.at(sa + 0.36, out), SWE.at(sa + 0.18, out)
        tri = [(*b, A0 - 0.02), (*a, A0 - 0.02), (*c, A0 - 0.38)]
        M.poly(tri[::-1] if flip else tri, cols[k % 3])

# the pole sign at the corner by Stadium Way: a white box with black tread stripes and a badge,
# SERVICE TIRES REPAIRS in black, a dark message board under it, on a dark steel pole
PU, PV = U0 - 5.0, V0 - 1.0
gp = ground_l(PU, PV)
x, y = L(PU, PV)
M.box(x - 0.13, x + 0.13, y - 0.13, y + 0.13, gp - 0.5, gp + 3.0, 'pole', skip=('B', 'T'))
M.box(PU - 0.1, PU + 0.1, PV - 1.1, PV + 1.1, gp + 3.0, gp + 3.75, 'pole', skip=())
M.box(PU - 0.15, PU + 0.15, PV - 1.3, PV + 1.3, gp + 3.85, gp + 5.55, 'sign_white', skip=())
for face in (Side((PU, PV + 1.3), (PU, PV - 1.3)), Side((PU, PV - 1.3), (PU, PV + 1.3))):   # both faces
    out = 0.11
    a, b = face.at(0.15, out), face.at(2.45, out)
    M.quad((*a, gp + 3.1), (*b, gp + 3.1), (*b, gp + 3.65), (*a, gp + 3.65), 'screen')
    for s0_ in (0.05, 2.15):                                   # the black tread stripes down its sides
        a, b = face.at(s0_, out + 0.06), face.at(s0_ + 0.4, out + 0.06)
        M.quad((*a, gp + 3.95), (*b, gp + 3.95), (*b, gp + 5.45), (*a, gp + 5.45), 'black')
        for k in range(6):
            z = gp + 4.0 + k * 0.24
            a, b = face.at(s0_ + 0.08, out + 0.065), face.at(s0_ + 0.32, out + 0.065)
            M.quad((*a, z), (*b, z), (*b, z + 0.1), (*a, z + 0.1), 'sign_white')
    c = face.at(1.3, out + 0.06)                               # the winged badge: a disc and two wings
    M.poly([(*face.at(1.3 + 0.28 * math.cos(2 * math.pi * k / 10), out + 0.06), gp + 5.0 + 0.28 * math.sin(2 * math.pi * k / 10)) for k in range(10)], 'black')
    for sg in (1, -1):
        w = [face.at(1.3 + sg * 0.25, out + 0.06), face.at(1.3 + sg * 0.75, out + 0.06)]
        q = [(*w[0], gp + 4.92), (*w[1], gp + 5.12), (*w[1], gp + 5.22), (*w[0], gp + 5.18)]
        M.poly(q if sg > 0 else [q[1], q[0], q[3], q[2]], 'black')
    letters(face, 1.3, out + 0.06, gp + 4.3, 'SERVICE TIRES REPAIRS', 0.013, 'black')
M.quad((*Side((PU, PV + 0.12), (PU, PV - 0.12)).at(0.0, 0.14), gp + 2.0), (*Side((PU, PV + 0.12), (PU, PV - 0.12)).at(0.24, 0.14), gp + 2.0),
       (*Side((PU, PV + 0.12), (PU, PV - 0.12)).at(0.24, 0.14), gp + 2.3), (*Side((PU, PV + 0.12), (PU, PV - 0.12)).at(0.0, 0.14), gp + 2.3), 'plate_blue')

# ---- 4. the railway side: plain metal with a side door and the red stripe ----------------------
clad(ROAD, EH, [(12.0, 13.0, FL, FL + 2.25)], stripe=True)
door(ROAD, 12.0, 13.0, 'door')

# ---- 5. the main block's roof: a low gable along its length, with eaves and green trims ---------
O = 0.4                # the overhang
for v0, v1 in ((V0 - O, VR), (V2 + O, VR)):
    z0 = EH - O * (RH - EH) / ((V2 - V0) / 2)
    pts = [(U0 - O, v0, z0), (U1, v0, z0), (U1, v1, RH + 0.12), (U0 - O, v1, RH + 0.12)]
    if v0 > v1:
        pts = [pts[1], pts[0], pts[3], pts[2]]
    M.poly([(*L(u, v), z + 0.12) for u, v, z in pts], 'roof')
    M.poly([(*L(u, v), z) for u, v, z in reversed(pts)], 'roof')
    a, b = L(U0 - O, v0), L(U1, v0)                          # the green eave trim
    if v0 > v1:
        a, b = b, a
    M.quad((*a, z0 - 0.1), (*b, z0 - 0.1), (*b, z0 + 0.15), (*a, z0 + 0.15), 'trim')
# the gable-end trims at the south-west end
for v0 in (V0 - O, V2 + O):
    z0 = EH - O * (RH - EH) / ((V2 - V0) / 2)
    a, b = L(U0 - O, v0), L(U0 - O, VR)
    M.quad((*a, z0 - 0.1), (*b, RH - 0.1), (*b, RH + 0.25), (*a, z0 + 0.25), 'trim')
    M.quad((*b, RH - 0.1), (*a, z0 - 0.1), (*a, z0 + 0.25), (*b, RH + 0.25), 'trim')
# the gable at the step, where the main block meets the taller north-east block, and its corner
M.poly([(*STEP.at(0), EH), (*STEP.at(STEP.L), roof_z(V1)), (*STEP.at(STEP.L), EH)], 'wall')
clad(STEP, EH, [])
# corner trims, green, at the main block's corners
for u, v in ((U0, V0), (U0, V2), (U1, V0)):
    x, y = L(u, v)
    M.box(x - 0.12, x + 0.12, y - 0.12, y + 0.12, ZB, EH, 'trim', skip=('T', 'B'))
# vents along the ridge
for u in (-22.0, -12.0, -2.0, 6.0):
    x, y = L(u, VR)
    M.box(x - 0.35, x + 0.35, y - 0.35, y + 0.35, RH, RH + 0.7, 'kit', skip=('B',))

# ---- 6. the taller north-east block: a roll-up door, a window and a flat roof -------------------
clad(NEB, BT, [(2.0, 5.6, FL, FL + 3.8), (6.6, 7.6, FL, FL + 2.25)])
roller(NEB, 2.0, 5.6, 3.8)
door(NEB, 6.6, 7.6, 'door')
lamp_box(NEB, 3.8, FL + 4.15)
clad(NEE, BT, [(3.5, 6.5, FL + 1.0, FL + 2.4)])
window(NEE, 3.5, 6.5, FL + 1.0, FL + 2.4)
clad(NWB, BT, [])
# its wall rises above the main block's roof on the step side, over the gable
M.poly([(*L(U1, V2), EH), (*L(U1, VR), RH), (*L(U1, V1), roof_z(V1)), (*L(U1, V1), BT), (*L(U1, V2), BT)], 'wall')
for sd in (NEB, NEE, NWB):
    band(sd.a, sd.b, BT - 0.25, BT, 0.06, 'coping', ends=False)
BIN = [(U1 + 0.25, V1 + 0.25), (U2 - 0.25, V1 + 0.25), (U2 - 0.25, V2 - 0.25), (U1 + 0.25, V2 - 0.25)]
c = [(U1, V1), (U2, V1), (U2, V2), (U1, V2)]
for i in range(4):
    a, b, d, e = c[i], c[(i + 1) % 4], BIN[(i + 1) % 4], BIN[i]
    M.poly([(*L(*a), BT), (*L(*b), BT), (*L(*d), BT), (*L(*e), BT)], 'coping')
    M.poly([(*L(*e), BT), (*L(*d), BT), (*L(*d), BR), (*L(*e), BR)], 'wall')
M.poly([(*L(*p), BR) for p in BIN], 'flat')
x, y = L(14.5, 2.5)
M.box(x - 0.8, x + 0.8, y - 0.6, y + 0.6, BR, BR + 1.0, 'kit', skip=('B',))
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
