# Builds Sunshine North Laundromat on North Grand Avenue for Pullman Live (decision 0138): its true
# shape, painted in the storybook style and matched to street-level notes.
#
# Its outline is OpenStreetMap's; its look follows written notes taken from street-level photos
# (July 2025):
#   - a long, low, single-storey laundromat, its long front onto Grand Avenue (north-west);
#   - red-brown brick at both ends and along the base under the windows, and a band of pale grey
#     panels above the windows;
#   - a low-pitched gable roof with wide overhanging eaves, a maroon fascia board and dark red beam
#     ends showing under the eaves, two air-conditioner boxes and a round onion-shaped vent;
#   - about six tall glass panes along the front on a low brick wall, and a single glass door with
#     a tall glass side panel at the right-hand end of the glass;
#   - no signboard: SUNSHINE NORTH (arched) over LAUNDROMAT in black capitals on the second window
#     from the left, and OPEN 24 HRS on the next;
#   - a small white-sided lean-to at the south end with a blue bin, and big concrete planters with
#     shrubs along the front walk.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). It's built square in its own frame (u along its
# front, to the north-east; v out of its front, towards the street) and turned onto the map by world().
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and windows that glow at night (it's open 24 hours, so all of them).
#
# usage: python -I sunshine_laundromat.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 107.6,-516 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sunshine_laundromat.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'sunshine_laundromat'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the outline (OpenStreetMap's corners: north, west, south, east) and the laundromat's frame ------
CORNERS = [(2.15, 13.15), (-12.35, -5.25), (-2.15, -13.15), (12.35, 5.25)]
_wn = Vector(CORNERS[0]) - Vector(CORNERS[1])          # its front, from the west corner to the north
_ne = Vector(CORNERS[3]) - Vector(CORNERS[0])          # its north end, from the north corner to the east
ANG = (math.atan2(_wn.y, _wn.x) + math.atan2(_ne.y, _ne.x) + math.pi / 2) / 2
CU, SU = math.cos(ANG), math.sin(ANG)
HU, HV = _wn.length / 2, _ne.length / 2                # half its length along the front, and its depth


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


# ---- the ground round the laundromat (the lidar survey, metres above Z = 0) -------------------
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
BRICK = (0.42, 0.15, 0.08)          # red-brown brick
MAROON = (0.25, 0.03, 0.03)
MATS = {  # key: (tile, colour)
    'cream': ('brick', BRICK),                        # the brick ends and walls (and the openings' reveals)
    'brick': ('brick', BRICK),                        # the brick base under the windows
    'panel': ('siding', (0.74, 0.75, 0.76)),          # the pale grey panels above the windows
    'coping': ('trim', (0.74, 0.72, 0.68)),           # the pale sills
    'roof': ('shingle', (0.22, 0.21, 0.21)),          # the low gable roof
    'soffit': ('trim', (0.62, 0.6, 0.57)),            # the underside of the eaves
    'fascia': ('trim', MAROON),                       # the maroon fascia board
    'beam': ('wood', (0.3, 0.05, 0.04)),              # the dark red beam ends under the eaves
    'kit': ('iron', (0.6, 0.6, 0.59)),                # the air-conditioners and the vent
    'frame': ('iron', (0.1, 0.09, 0.09)),             # the dark window frames
    'door': ('siding', (0.36, 0.36, 0.36)),           # the back door, painted grey
    'ink': ('trim', (0.04, 0.04, 0.04)),              # the black window lettering
    'leanto': ('siding', (0.86, 0.86, 0.84)),         # the white-sided lean-to
    'bin': ('iron', (0.06, 0.18, 0.5)),               # the blue bin
    'planter': ('stone', (0.62, 0.61, 0.58)),         # the concrete planters
    'shrub': ('trim', (0.16, 0.32, 0.1)),             # the shrubs in them
    'glass': ('glass', GLASS),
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
    return 'glass'   # open 24 hours: every window stays lit at night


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
WT = FL + 3.4          # the walls' top, under the eaves
SILL = FL + 0.5        # the low brick wall under the glass
HEAD = FL + 2.75       # the glass's head
EAVE = 1.1             # how far the eaves overhang the front and back
RAKE = 0.6             # and the ends
PITCH = math.radians(11)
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
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    '2': ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'],
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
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




# ---- 1. the walls and the glass front ------------------------------------------------------------
N = SIDES['N']
PANES = [(3.6 + 1.9 * k, 3.6 + 1.9 * (k + 1)) for k in range(6)]   # six tall panes, left to right
DOOR = (PANES[-1][1] + 0.15, PANES[-1][1] + 1.15)
SIDEP = (DOOR[1] + 0.1, DOOR[1] + 0.9)                              # the tall glass side panel
brick_foot(N, gaps=[DOOR])
openings_wall(N, [(PANES[0][0], PANES[-1][1], SILL, HEAD), (DOOR[0], DOOR[1], FL, HEAD), (SIDEP[0], SIDEP[1], SILL, HEAD)])
for a, b in PANES:
    glass_wall(N, a, b, SILL, HEAD, step=3.0)
door(N, *DOOR, 'glass', glazed=True)
a, b = N.at(DOOR[0], -0.05), N.at(DOOR[1], -0.05)                  # the glass over the door
M.quad((*a, FL + 2.25), (*b, FL + 2.25), (*b, HEAD), (*a, HEAD), lit())
glass_wall(N, SIDEP[0], SIDEP[1], SILL, HEAD, step=3.0)
# the pale grey panels above the glass, a touch proud of the brick
a, b = N.at(PANES[0][0] - 0.2, 0.03), N.at(SIDEP[1] + 0.2, 0.03)
M.quad((*a, HEAD + 0.02), (*b, HEAD + 0.02), (*b, WT), (*a, WT), 'panel')


def window_text(s_mid, z_mid, text, U, arch=0.0):
    """Black capitals painted on the glass, the line bowed up into an arch by `arch` metres."""
    n = len(text)
    for i, ch in enumerate(text):
        if ch == ' ':
            continue
        x = (i - (n - 1) / 2) / max((n - 1) / 2, 1)
        letters(N, s_mid + (i - (n - 1) / 2) * 6 * U, -0.03, z_mid + arch * (1 - x * x), ch, U, 'ink')


w2 = sum(PANES[1]) / 2
window_text(w2, FL + 2.05, 'SUNSHINE NORTH', 0.021, arch=0.12)
window_text(w2, FL + 1.8, 'LAUNDROMAT', 0.027)
window_text(sum(PANES[2]) / 2, FL + 1.95, 'OPEN 24 HRS', 0.024)

# the ends and the back: brick, with a high window at the north end and a grey back door
for k, holes in (('E', [(4.6, 6.4, FL + 1.5, HEAD)]), ('W', []), ('S', [(5.0, 6.0, FL, FL + 2.25), (15.0, 17.0, FL + 1.6, HEAD)])):
    sd = SIDES[k]
    gaps = [(h[0], h[1]) for h in holes if h[2] <= FL]
    brick_foot(sd, gaps=gaps)
    openings_wall(sd, holes)
    for h in holes:
        if h[2] <= FL:
            door(sd, h[0], h[1], 'door')
        else:
            glass_wall(sd, h[0], h[1], h[2], h[3], step=1.0)
# the dryers' vent hoods along the back wall
S_ = SIDES['S']
for s in (8.0, 10.0, 12.0):
    p0, p1, q0, q1 = S_.at(s - 0.3), S_.at(s + 0.3), S_.at(s - 0.3, 0.35), S_.at(s + 0.3, 0.35)
    z0, z1 = FL + 2.4, FL + 2.9
    M.quad((*q0, z0), (*q1, z0), (*q1, z1), (*q0, z1), 'kit')
    M.quad((*p0, z0), (*q0, z0), (*q0, z1), (*p0, z1), 'kit')
    M.quad((*q1, z0), (*p1, z0), (*p1, z1), (*q1, z1), 'kit')
    M.quad((*q0, z1), (*q1, z1), (*p1, z1), (*p0, z1), 'kit')

# ---- 2. the low gable roof with its deep eaves ------------------------------------------------
EZ = WT + 0.15                                   # the eaves' edge
RZ = EZ + (HV + EAVE) * math.tan(PITCH)          # the ridge, along the middle of the building


def roof_z(v):
    return EZ + (HV + EAVE - abs(v)) * math.tan(PITCH)


U0, U1 = -HU - RAKE, HU + RAKE
for sg in (1, -1):   # the two slopes, front and back
    ve = sg * (HV + EAVE)
    pts = [(U0, ve, EZ), (U1, ve, EZ), (U1, 0, RZ), (U0, 0, RZ)]
    M.poly(pts if sg < 0 else list(reversed(pts)), 'roof')
    T = 0.22   # its thickness at the edge
    und = [(U0, ve, EZ - T), (U0, 0, RZ - T), (U1, 0, RZ - T), (U1, ve, EZ - T)]
    M.poly(und if sg < 0 else list(reversed(und)), 'soffit')
    # the maroon fascia board along the eaves
    a, b = (U0, ve), (U1, ve)
    if sg > 0:
        M.quad((*b, EZ - T - 0.05), (*a, EZ - T - 0.05), (*a, EZ + 0.03), (*b, EZ + 0.03), 'fascia')
    else:
        M.quad((*a, EZ - T - 0.05), (*b, EZ - T - 0.05), (*b, EZ + 0.03), (*a, EZ + 0.03), 'fascia')
    # the dark red beam ends under the eaves, every 1.2 m
    n = int((2 * HU) / 1.2)
    for k in range(n + 1):
        u = -HU + 0.3 + k * (2 * HU - 0.6) / n
        v0, v1 = sorted((sg * HV, sg * (HV + EAVE - 0.08)))
        zt = roof_z(sg * HV) - T
        M.box(u - 0.08, u + 0.08, v0, v1, zt - 0.28, zt, 'beam', skip=('T',))
# the rakes' fascia boards and the gable ends (brick, up under the roof)
for u, sg in ((U0, -1), (U1, 1)):
    for vs in (1, -1):
        ve = vs * (HV + EAVE)
        pts = [(u, ve, EZ - 0.27), (u, 0, RZ - 0.27), (u, 0, RZ + 0.03), (u, ve, EZ + 0.03)]
        M.poly(pts if (sg * vs) < 0 else list(reversed(pts)), 'fascia')
    uw = sg * HU
    tri = [(uw, -HV, WT), (uw, HV, WT), (uw, 0, roof_z(0) - 0.22)]
    M.poly(tri if sg > 0 else list(reversed(tri)), 'cream')
# the roof's kit on the back slope: two air-conditioner boxes and the onion vent
for u in (-4.0, 3.5):
    v = -HV * 0.45
    z = roof_z(v)
    M.box(u - 0.6, u + 0.6, v - 0.5, v + 0.5, z - 0.3, z + 0.8, 'kit', skip=('B',))
ov, ou = -HV * 0.35, 8.0
oz = roof_z(ov)
M.box(ou - 0.08, ou + 0.08, ov - 0.08, ov + 0.08, oz - 0.2, oz + 0.35, 'kit', skip=('B', 'T'))
M.sphere((ou, ov, oz + 0.62), 0.3, 'kit', rings=5, segs=8)
M.poly([(ou - 0.08, ov - 0.08, oz + 0.85), (ou + 0.08, ov - 0.08, oz + 0.85), (ou, ov, oz + 1.15)], 'kit')
M.poly([(ou + 0.08, ov + 0.08, oz + 0.85), (ou - 0.08, ov + 0.08, oz + 0.85), (ou, ov, oz + 1.15)], 'kit')

# ---- 3. the lean-to at the south end, and the planters along the front walk -------------------
LV0, LV1 = -HV + 0.8, -HV + 4.8
lg = min(ground_l(-HU - d, v) for d in (0.0, 2.0) for v in (LV0, LV1))
M.box(-HU - 2.0, -HU, LV0, LV1, lg - 0.3, FL + 2.3, 'leanto', skip=('B', 'T', 'E'))
M.poly([(-HU, LV0 - 0.15, FL + 2.75), (-HU, LV1 + 0.15, FL + 2.75), (-HU - 2.2, LV1 + 0.15, FL + 2.25), (-HU - 2.2, LV0 - 0.15, FL + 2.25)], 'roof')
M.poly([(-HU - 2.2, LV0 - 0.15, FL + 2.15), (-HU - 2.2, LV1 + 0.15, FL + 2.15), (-HU, LV1 + 0.15, FL + 2.65), (-HU, LV0 - 0.15, FL + 2.65)], 'soffit')
bg = ground_l(-HU - 3.0, LV1 + 0.8)
M.box(-HU - 3.6, -HU - 2.8, LV1 + 0.3, LV1 + 1.3, bg - 0.2, bg + 1.2, 'bin', skip=('B',))
for s in (1.5, 9.0, 13.5, N.L - 2.0):
    c = N.at(s, 2.0)
    pg = ground(*world(c.x, c.y))
    M.box(c.x - 0.5, c.x + 0.5, c.y - 0.5, c.y + 0.5, pg - 0.2, pg + 0.6, 'planter', skip=('B',))
    M.sphere((c.x, c.y, pg + 0.95), 0.5, 'shrub', rings=4, segs=7)

# ---- 3. into a Blender mesh, turned to the map: texture positions and painted light --------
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
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4), 'shingle': (2.4, 2.4),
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
HI = 14.0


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
