# Builds the Mobil station on North Grand Avenue for Pullman Live (decision 0137): the food mart to
# its true shape, and the fuel canopy and pumps in front of it, painted in the storybook style and
# matched to street-level notes.
#
# The food mart's outline is OpenStreetMap's. The canopy isn't mapped as a building, so its place
# and size are read from the aerial view: a bright white square of about 16 m, about 3 m in front
# of the shop, square to it. The look follows written notes taken from street-level photos (July
# 2025):
#   - a low, flat-roofed shop behind a deep fascia of two beige-tan bands; its walls beige ribbed
#     panels over a tan split-face block base, with split-face block piers;
#   - a glass front and doors facing the pumps and Grand Avenue, FOOD MART in white capitals on a
#     dark navy panel over them, and a blank panelled wall at the south end with a FREE poster;
#   - the fuel canopy: white, with a thick royal-blue band along its top edge, MOBIL on the white
#     end facing the street, red SYNERGY pennant boards on its square white columns, and lights
#     under it that glow after dark;
#   - two pump islands, the pumps white on top and blue below;
#   - a tan wooden shed with a gable roof just south-east of the shop. No pole sign.
# The letters are plain block capitals (the brand's own lettering and marks are not copied).
#
# 1 unit = 1 m, origin at the food mart's outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The station is built square in the
# shop's own frame (u along its front, to the north-north-east; v out of its front, towards the
# canopy and the street) and turned onto the map by world().
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and lamps that light up ('..._lamp').
#
# usage: python -I mobil_station.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 161.8,-576 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/mobil_station.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'mobil_station'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the outline (OpenStreetMap's corners: north, west, south, east) and the shop's frame ------
CORNERS = [(0.8, 9.7), (-7.5, -6.3), (-0.8, -9.7), (7.5, 6.3)]
_wn = Vector(CORNERS[0]) - Vector(CORNERS[1])          # its front, from the west corner to the north
_ne = Vector(CORNERS[3]) - Vector(CORNERS[0])          # its north end, from the north corner to the east
ANG = (math.atan2(_wn.y, _wn.x) + math.atan2(_ne.y, _ne.x) + math.pi / 2) / 2
CU, SU = math.cos(ANG), math.sin(ANG)
HU, HV = _wn.length / 2, _ne.length / 2                # half its length along the front, and its depth


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


# ---- the ground round the station (the lidar survey, metres above Z = 0) -------------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


def ground_l(u, v):
    return ground(*world(u, v))


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
BLUE = (0.015, 0.07, 0.42)          # royal blue
RED = (0.55, 0.03, 0.03)
MATS = {  # key: (tile, colour)
    'panel': ('siding', (0.94, 0.8, 0.56)),           # the beige ribbed wall panels (ribs upright)
    'split': ('stone', (0.8, 0.62, 0.41)),           # the tan split-face block base and piers
    'fascia_hi': ('trim', (0.93, 0.81, 0.6)),          # the fascia's upper band, beige
    'fascia_lo': ('trim', (0.78, 0.64, 0.45)),         # its lower band, tan
    'navy': ('trim', (0.02, 0.03, 0.12)),             # the FOOD MART panel
    'coping': ('trim', (0.74, 0.72, 0.68)),           # the pale sills and coping
    'flat': ('flat_roof', (0.5, 0.5, 0.49)),          # the shop's grey flat roof
    'kit': ('iron', (0.5, 0.5, 0.49)),                # the units on the roof
    'frame': ('iron', (0.1, 0.09, 0.09)),             # the dark window frames
    'door': ('siding', (0.5, 0.44, 0.34)),            # the back door, painted to match
    'band': ('trim', BLUE),                           # the canopy's blue band and the pumps' blue bodies
    'stripe': ('trim', RED),                          # the red pennant boards
    'white': ('trim', (0.82, 0.82, 0.8)),             # the canopy's white edge
    'canroof': ('flat_roof', (0.78, 0.78, 0.76)),     # the canopy's white roof
    'post': ('iron', (0.8, 0.8, 0.79)),               # its square white columns
    'island': ('stone', (0.55, 0.54, 0.5)),           # the concrete pump islands
    'pad': ('stone', (0.46, 0.45, 0.42)),             # the concrete forecourt under the canopy
    'pump': ('trim', (0.82, 0.82, 0.8)),              # the pumps' white tops
    'bollard': ('iron', (0.6, 0.45, 0.05)),           # the yellow bollards
    'poster': ('trim', (0.85, 0.85, 0.83)),           # the FREE poster
    'shed': ('wood', (0.6, 0.44, 0.27)),              # the tan wooden shed
    'shedroof': ('shingle', (0.25, 0.2, 0.16)),       # its roof
    'lamp': ('lamp', (0.95, 0.93, 0.85)),             # the lights under the canopy, lit after dark
    'letters_lit': ('lamp', (0.95, 0.95, 0.92)),      # the white letters, lit after dark
    'mobil_lit': ('lamp', (0.05, 0.16, 0.62)),        # MOBIL in blue, lit after dark
    'mobil_o': ('lamp', (0.75, 0.06, 0.04)),          # its red O
    'letters_red': ('trim', RED),                     # FREE in red
    'screen': ('lamp', (0.3, 0.5, 0.6)),              # the pumps' little screens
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


# ---- 1. the heights ------------------------------------------------------------------------
FL = max(ground_l(u, v) for u in (-HU, HU) for v in (-HV, HV))   # the floor, at its highest corner
WT = FL + 4.2          # the fascia's top
FB = FL + 3.0          # its foot: two bands, tan below and beige above
FM = FL + 3.6
RF = FL + 3.9          # the flat roof behind it
SILL = FL + 0.6        # the split-face base's top
HEAD = FL + 2.7        # the glass's head
def rect(out):
    return [(-HU - out, -HV - out), (HU + out, -HV - out), (HU + out, HV + out), (-HU - out, HV + out)]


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
            M.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), 'panel')
        else:
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'panel')
    a, b, c, d = side.at(s0, 0), side.at(s1, 0), side.at(s1, -0.06), side.at(s0, -0.06)
    M.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), 'coping')     # the sill
    M.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), 'panel')      # the head


def openings_wall(side, holes):
    """The ribbed panels above the split-face base, up to the fascia, round its openings (s0, s1, z0, z1)."""
    edges = sorted({0.0, side.L} | {h[0] for h in holes} | {h[1] for h in holes})
    for s0, s1 in zip(edges, edges[1:]):
        zs = [SILL, WT]
        cut = [h for h in holes if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6]
        spans = [(SILL, FB)]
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
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'panel')


def brick_foot(side, gaps=()):
    """The brick foot from below the ground up to the sills, with gaps for the doors."""
    edges = sorted({0.0, side.L} | {g[0] for g in gaps} | {g[1] for g in gaps})
    for s0, s1 in zip(edges, edges[1:]):
        if any(g[0] <= s0 + 1e-6 and g[1] >= s1 - 1e-6 for g in gaps):
            continue
        wall(side.at(s0), side.at(s1), ZB, SILL, 'split')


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
            M.quad((*q, ZB), (*p, ZB), (*p, g + 2.25), (*q, g + 2.25), 'panel')
        else:
            M.quad((*p, ZB), (*q, ZB), (*q, g + 2.25), (*p, g + 2.25), 'panel')
    p, q = side.at(s0, 0), side.at(s1, 0)
    M.quad((*side.at(s1, -0.05), g + 2.25), (*side.at(s0, -0.05), g + 2.25), (*p, g + 2.25), (*q, g + 2.25), 'panel')


# ---- 3. the lettering: square block capitals ---------------------------------------------------
FONT = {
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'V': ['X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '.X.X.', '..X..'],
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


R0 = rect(0)
# the sides, anticlockwise: S (the back, away from the street), E (the north end), N (the glass
# front, towards the canopy and Grand Avenue), W (the south end)
SIDES = {k: Side(R0[i], R0[(i + 1) % 4]) for i, k in enumerate('SENW')}


# ---- 2. the food mart ------------------------------------------------------------------------
N = SIDES['N']
BLANK = 4.6                                    # the blank panelled wall at the south end of the front
FRONT = (1.0, N.L - BLANK)
DOORS = (6.2, 8.2)
brick_foot(N, gaps=[DOORS])
openings_wall(N, [(FRONT[0], DOORS[0], SILL, HEAD), (DOORS[0], DOORS[1], FL, HEAD), (DOORS[1], FRONT[1], SILL, HEAD)])
glass_wall(N, FRONT[0], DOORS[0], SILL, HEAD)
glass_wall(N, DOORS[1], FRONT[1], SILL, HEAD)
door(N, *DOORS, 'glass', glazed=True)
a, b = N.at(DOORS[0], -0.05), N.at(DOORS[1], -0.05)            # the glass over the doors
M.quad((*a, FL + 2.25), (*b, FL + 2.25), (*b, HEAD), (*a, HEAD), lit())
# FOOD MART in white capitals on a dark navy panel over the doors, on the fascia's lower band
nm = (DOORS[0] + DOORS[1]) / 2
p0, p1 = N.at(nm - 1.9, 0.2), N.at(nm + 1.9, 0.2)
M.quad((*p0, FB + 0.04), (*p1, FB + 0.04), (*p1, FM - 0.04), (*p0, FM - 0.04), 'navy')
letters(N, nm, 0.22, (FB + FM) / 2, 'FOOD MART', 0.055, 'letters_lit')
# the FREE poster on the blank wall
pc = N.L - BLANK / 2
p0, p1 = N.at(pc - 0.45, 0.02), N.at(pc + 0.45, 0.02)
M.quad((*p0, FL + 0.9), (*p1, FL + 0.9), (*p1, FL + 2.2), (*p0, FL + 2.2), 'poster')
letters(N, pc, 0.03, FL + 1.85, 'FREE', 0.03, 'letters_red')
# the split-face block piers
for k, at in (('N', [0.25, FRONT[1] + 0.25, N.L - 0.25]), ('S', [0.25, 8.5, 16.75]), ('E', [0.25, 7.6]), ('W', [7.6])):
    sd = SIDES[k]
    for s0 in at:
        if s0 <= sd.L:
            pier(sd, min(max(s0, 0.25), sd.L - 0.25), 0.5, 0.12, ZB, FB, 'split')

for k, holes in (('E', [(2.6, 4.6, FL + 1.4, HEAD)]), ('W', []), ('S', [(13.6, 14.6, FL, FL + 2.25)])):
    sd = SIDES[k]
    gaps = [(h[0], h[1]) for h in holes if h[2] <= FL]
    brick_foot(sd, gaps=gaps)
    openings_wall(sd, holes)
    for h in holes:
        if h[2] <= FL:
            door(sd, h[0], h[1], 'door')
        else:
            glass_wall(sd, h[0], h[1], h[2], h[3], step=1.0)
# the deep fascia all round: two bands, tan below and beige above, standing a little proud
for k in 'SENW':
    sd = SIDES[k]
    band(sd.at(0), sd.at(sd.L), FB, FM, 0.2, 'fascia_lo')
    band(sd.at(0), sd.at(sd.L), FM, WT, 0.17, 'fascia_hi')
# the coping along the fascia's top, and its inner face
for k in 'SENW':
    sd = SIDES[k]
    M.quad((*sd.at(-0.05, 0.05), WT), (*sd.at(sd.L + 0.05, 0.05), WT), (*sd.at(sd.L, -0.25), WT), (*sd.at(0, -0.25), WT), 'coping')
    M.quad((*sd.at(-0.05, 0.05), WT - 0.2), (*sd.at(sd.L + 0.05, 0.05), WT - 0.2), (*sd.at(sd.L + 0.05, 0.05), WT), (*sd.at(-0.05, 0.05), WT), 'coping')
    M.quad((*sd.at(sd.L, -0.25), RF), (*sd.at(0, -0.25), RF), (*sd.at(0, -0.25), WT), (*sd.at(sd.L, -0.25), WT), 'fascia_hi')
M.poly([(*p, RF) for p in rect(-0.25)], 'flat')
M.box(-4.5, -2.9, -1.8, -0.4, RF, RF + 0.9, 'kit', skip=('B',))
M.box(2.0, 3.2, -1.6, -0.6, RF, RF + 0.7, 'kit', skip=('B',))
M.box(5.5, 6.1, 0.8, 1.4, RF, RF + 0.6, 'kit', skip=('B',))
# an ice chest by the doors
M.box(N.at(3.0)[0], N.at(1.6)[0], HV + 0.05, HV + 0.85, FL - 0.2, FL + 1.3, 'pump', skip=('B',))

# ---- 3. the fuel canopy ----------------------------------------------------------------------
CU0, CU1, CV0, CV1 = -4.5, 11.5, 6.7, 22.7     # its edges, from the aerial view
cg = max(ground_l(u, v) for u in (CU0, CU1) for v in (CV0, CV1))
CZ0, CZ1 = cg + 4.8, cg + 5.9                  # its underside and top
M.box(CU0, CU1, CV0, CV1, CZ0, CZ1, 'white', skip=('T',))
M.poly([(CU0, CV0, CZ1), (CU1, CV0, CZ1), (CU1, CV1, CZ1), (CU0, CV1, CZ1)], 'canroof')
csides = {'S': Side((CU0, CV0), (CU1, CV0)), 'E': Side((CU1, CV0), (CU1, CV1)),
          'N': Side((CU1, CV1), (CU0, CV1)), 'W': Side((CU0, CV1), (CU0, CV0))}
for k, sd in csides.items():   # the thick royal-blue band along its top edge
    a, b = sd.at(-0.03, 0.03), sd.at(sd.L + 0.03, 0.03)
    M.quad((*a, CZ1 - 0.45), (*b, CZ1 - 0.45), (*b, CZ1 + 0.02), (*a, CZ1 + 0.02), 'band')
# MOBIL on the white end facing the street, in blue with a red O
sd = csides['N']
U = 0.062
x0 = sd.L / 2 - U * (6 * 5 - 1) / 2
for i, ch in enumerate('MOBIL'):
    letters(sd, x0 + U * (6 * i + 2.5), 0.05, (CZ0 + CZ1 - 0.45) / 2, ch, U, 'mobil_o' if ch == 'O' else 'mobil_lit')
# the lights under it
for i in range(4):
    for j in range(4):
        u = CU0 + (i + 0.5) * (CU1 - CU0) / 4
        v = CV0 + (j + 0.5) * (CV1 - CV0) / 4
        M.poly([(u - 0.45, v - 0.45, CZ0 - 0.03), (u - 0.45, v + 0.45, CZ0 - 0.03), (u + 0.45, v + 0.45, CZ0 - 0.03), (u + 0.45, v - 0.45, CZ0 - 0.03)], 'lamp')

# the concrete forecourt under the canopy, from the shop's front to beyond the canopy, following the
# ground (the map has no paving here)
PU0, PU1, PV0, PV1 = CU0 - 1.5, CU1 + 1.5, HV, CV1 + 1.5
nu, nv = 10, 10
for i in range(nu):
    for j in range(nv):
        u0, u1 = PU0 + (PU1 - PU0) * i / nu, PU0 + (PU1 - PU0) * (i + 1) / nu
        v0, v1 = PV0 + (PV1 - PV0) * j / nv, PV0 + (PV1 - PV0) * (j + 1) / nv
        M.poly([(u, v, ground_l(u, v) + 0.06) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], 'pad')

# the pump islands, the posts holding the canopy up, the pumps and the bollards
for iv in (11.2, 18.2):
    ig = ground_l(2.5, iv)
    M.box(-0.8, 6.8, iv - 0.6, iv + 0.6, ig - 0.3, ig + 0.2, 'island', skip=('B',))
    for pu in (-0.2, 5.8):
        M.box(pu - 0.2, pu + 0.2, iv - 0.2, iv + 0.2, ig + 0.2, CZ0, 'post', skip=('B', 'T'))
        # a red SYNERGY pennant board on the column, facing the street
        pv = iv + 0.22
        z0 = ig + 2.3
        M.poly([(pu - 0.3, pv, z0 + 0.25), (pu, pv, z0), (pu + 0.3, pv, z0 + 0.25), (pu + 0.3, pv, z0 + 1.3), (pu - 0.3, pv, z0 + 1.3)], 'stripe')
        letters(Side((pu - 0.3, pv), (pu + 0.3, pv)), 0.3, -0.01, z0 + 0.85, 'SYNERGY', 0.012, 'letters_lit')
    for pu in (1.6, 4.0):
        M.box(pu - 0.45, pu + 0.45, iv - 0.28, iv + 0.28, ig + 0.2, ig + 0.95, 'band', skip=('B', 'T'))   # blue below
        M.box(pu - 0.45, pu + 0.45, iv - 0.28, iv + 0.28, ig + 0.95, ig + 1.8, 'pump', skip=('B',))      # white on top
        for sg in (-1, 1):
            yv = iv + sg * 0.29
            pts = [(pu - 0.22, yv, ig + 1.05), (pu + 0.22, yv, ig + 1.05), (pu + 0.22, yv, ig + 1.35), (pu - 0.22, yv, ig + 1.35)]
            M.poly(pts if sg < 0 else list(reversed(pts)), 'screen')
    for bu in (-1.2, 7.2):
        M.box(bu - 0.1, bu + 0.1, iv - 0.1, iv + 0.1, ig - 0.3, ig + 1.0, 'bollard', skip=('B',))
# the tan wooden shed with a gable roof, just south-east of the shop
SU0, SU1, SV0, SV1 = -HU - 3.4, -HU - 1.0, -HV + 0.2, -HV + 2.4
sg = min(ground_l(u, v) for u in (SU0, SU1) for v in (SV0, SV1))
EZ, RZ_ = sg + 2.0, sg + 2.7
M.box(SU0, SU1, SV0, SV1, sg - 0.5, EZ, 'shed', skip=('B', 'T'))
for u0, sgn in ((SU0, 1), (SU1, -1)):   # its gable ends
    pts = [(u0, SV0, EZ), (u0, SV1, EZ), (u0, (SV0 + SV1) / 2, RZ_)]
    M.poly(pts if sgn < 0 else list(reversed(pts)), 'shed')
for v0, v1 in ((SV0 - 0.2, (SV0 + SV1) / 2), (SV1 + 0.2, (SV0 + SV1) / 2)):
    e = EZ - 0.12
    pts = [(SU0 - 0.2, v0, e), (SU1 + 0.2, v0, e), (SU1 + 0.2, v1, RZ_ + 0.05), (SU0 - 0.2, v1, RZ_ + 0.05)]
    M.poly(pts if v0 < v1 else list(reversed(pts)), 'shedroof')
    M.poly(list(reversed(pts)) if v0 < v1 else pts, 'shedroof')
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
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4),
        'shingle': (2.4, 2.4)}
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
    if keys[f.material_index] == 'panel':   # the siding's lines turned upright: ribbed panels
        tx, ty = ty, tx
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
HI = 6.0             # a low building: its walls get most of the warm daylight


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
