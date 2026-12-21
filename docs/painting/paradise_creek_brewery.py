# Builds Paradise Creek Brewery's building on SE Riverview Street, home of its Trailside Taproom, for
# Pullman Live (decision 0148): its true shape, matched to street-level notes and painted in the
# storybook style.
#
# Its outline is OpenStreetMap's: a long building of about 58 m by 16 m beside Riverview Street,
# turned about 45 degrees to the map, with a lower annex at its south-east end. Written notes taken by
# hand from Street View pictures of July 2025 describe it, and it builds:
#   - painted concrete block: the taproom's unit sky blue, the other units plain grey with roll-up
#     doors;
#   - the mural on the taproom: rows of green crops under golden rolling hills, and BREWERY in huge
#     black capitals with a hooked arrow pointing down to the door;
#   - the taproom's dark side door, green door with a window, small wood-framed window and glass
#     roll-up door, and the wooden plaque in the shape of the state beside the door;
#   - the low red-brown roof the aerial view shows, which reads as flat from the street, with a dark
#     edge and floodlights along the top of the wall;
#   - the fenced patio: a weathered board fence on a rounded-stone base with a gate, picnic tables,
#     a cable-spool table, a grey banner with GO COUGS! in pink, dog bowls, and café lights strung
#     from the wall to poles at the fence, which glow at night.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# it towards the south-east, v across it towards Riverview Street) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I paradise_creek_brewery.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 545.93,583.5 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/paradise_creek_brewery.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'paradise_creek_brewery'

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
GREEN = (0.03, 0.15, 0.07)
MATS = {  # key: (tile, colour)
    'wall': ('stone', (0.44, 0.45, 0.45)),            # the plain grey painted block of the other units
    'blue': ('stone', (0.28, 0.55, 0.8)),             # the taproom's sky-blue painted block
    'wainscot': ('stone', (0.4, 0.4, 0.39)),          # the concrete foot
    'trim': ('iron', (0.06, 0.06, 0.07)),             # the dark roof edge
    'coping': ('trim', (0.7, 0.7, 0.68)),             # the sills
    'roof': ('siding', (0.34, 0.1, 0.06)),            # the low red-brown metal roof the aerial view shows
    'annex_wall': ('stone', (0.44, 0.45, 0.45)),      # the annex's grey walls
    'annex_roof': ('iron', (0.56, 0.57, 0.57)),       # its grey lean-to roof
    'soffit': ('iron', (0.25, 0.25, 0.26)),
    'frame': ('iron', (0.1, 0.1, 0.1)),               # the dark window and door frames
    'door': ('iron', (0.12, 0.12, 0.13)),             # the dark side and back doors
    'green_door': ('wood', (0.05, 0.25, 0.1)),        # the taproom's green door
    'wood_frame': ('wood', (0.4, 0.25, 0.12)),        # the small window's wooden frame
    'rollup': ('siding', (0.66, 0.66, 0.64)),         # the other units' roll-up doors
    'mural_black': ('trim', (0.02, 0.02, 0.02)),      # BREWERY and its arrow
    'crop_a': ('trim', (0.1, 0.32, 0.06)),            # the mural's rows of green crops
    'crop_b': ('trim', (0.2, 0.45, 0.1)),
    'hill_a': ('trim', (0.78, 0.55, 0.14)),           # its golden rolling hills
    'hill_b': ('trim', (0.9, 0.72, 0.3)),
    'plaque': ('wood', (0.45, 0.28, 0.13)),           # the wood-look plaque by the door
    'patio': ('trim', (0.6, 0.6, 0.58)),              # the patio's concrete
    'stones': ('stone', (0.42, 0.39, 0.35)),          # the fence's rounded-stone base
    'boards': ('wood', (0.4, 0.36, 0.31)),            # its weathered boards
    'banner': ('trim', (0.42, 0.43, 0.45)),           # the grey banner on the fence
    'pink': ('trim', (0.85, 0.25, 0.5)),              # its pink letters
    'table': ('wood', (0.45, 0.3, 0.16)),             # the picnic tables and the cable-spool table
    'post': ('iron', (0.12, 0.12, 0.13)),             # the light poles and the wires
    'bowl': ('iron', (0.7, 0.7, 0.72)),               # the dogs' water bowls
    'lamp': ('lamp', (1.0, 0.9, 0.65)),               # the café lights and the floodlights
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
    '!': ['..X..', '..X..', '..X..', '..X..', '..X..', '.....', '..X..'],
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
CU, SU = 0.7126, -0.7022    # u runs along the building towards the south-east, v across it to Riverview Street


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, US, U1 = -29.1, 16.0, 29.1       # the north-west end, where the hall meets the annex, the south-east end
V0, V1 = -10.7, 5.36                 # the far side, the street side
VM = (V0 + V1) / 2                   # the hall's ridge
OUT = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.6          # the concrete foot's top
EZ = FL + 4.6          # the hall's eaves
RZ = FL + 5.6          # its ridge: a low roof, which looks flat from the street
AZ0, AZ1 = FL + 4.3, FL + 3.7        # the annex's lean-to roof, against the hall and at its far end
O = 0.45               # how far the roofs overhang
K = (RZ - EZ) / (V1 - VM)            # the hall roof's pitch
ZE = EZ - O * K        # the hall roof's eave edge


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
    """The concrete foot and the block wall above it, round the openings, with a dark line between."""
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


def garage(side, s0, s1, holes, z1=FL + 2.8):
    """A big glass roll-up door: glass panes in a dark grid, set into the wall."""
    a, b = side.at(s0, -0.08), side.at(s1, -0.08)
    M.quad((*a, ZB), (*b, ZB), (*b, z1), (*a, z1), lit())
    for k in range(5):
        s = s0 + (s1 - s0) * k / 4
        p, q = side.at(s - 0.05, -0.04), side.at(s + 0.05, -0.04)
        M.quad((*p, FL), (*q, FL), (*q, z1), (*p, z1), 'frame')
    for k in range(5):
        z = FL + (z1 - FL) * k / 4
        p, q = side.at(s0, -0.04), side.at(s1, -0.04)
        M.quad((*p, z - 0.04), (*q, z - 0.04), (*q, z + 0.04), (*p, z + 0.04), 'frame')
    for s, sg in ((s0, 1), (s1, -1)):      # the reveals and the head
        p, q = side.at(s, 0), side.at(s, -0.08)
        M.quad(*(((*q, ZB), (*p, ZB), (*p, z1), (*q, z1)) if sg > 0 else ((*p, ZB), (*q, ZB), (*q, z1), (*p, z1))), 'trim')
    M.quad((*side.at(s1, -0.08), z1), (*side.at(s0, -0.08), z1), (*side.at(s0, 0), z1), (*side.at(s1, 0), z1), 'trim')
    holes.append((s0, s1, FL, z1))


def barge(u, pts, face):
    """The green barge boards along a gable's sloping edges, facing +u (face 1) or -u (face -1)."""
    seq = pts if face < 0 else list(reversed(pts))
    for (va, za), (vb, zb) in zip(seq, seq[1:]):
        M.quad((u, va, za - 0.24), (u, vb, zb - 0.24), (u, vb, zb), (u, va, za), 'trim')


# ---- 2. the walls -----------------------------------------------------------------------------
UT0, UT1 = -16.0, 9.0                # the taproom's unit along the street side, under the mural
NE_S = Side((US, V1), (UT1, V1))     # the street side: a grey unit by the annex,
NE_T = Side((UT1, V1), (UT0, V1))    # the taproom,
NE_N = Side((UT0, V1), (U0, V1))     # and the grey units to the north-west end
NW = Side((U0, V1), (U0, V0))        # the north-west gable end
SW_H = Side((U0, V0), (US, V0))      # the hall's far side
SEH = Side((US, V0), (US, V1))       # the hall's south-east gable, over the annex
NE_B = Side((U1, V1), (US, V1))      # the annex's street side
SW_B = Side((US, V0), (U1, V0))      # its far side
SEA = Side((U1, V0), (U1, V1))       # its south-east end


def rollup(side, s0, s1, holes, z1=FL + 3.0):
    """A grey roll-up door set into a wall."""
    a, b = side.at(s0, -0.08), side.at(s1, -0.08)
    M.quad((*a, ZB), (*b, ZB), (*b, z1), (*a, z1), 'rollup')
    for k in range(1, 7):
        z = FL + (z1 - FL) * k / 7
        M.quad((*side.at(s0, -0.06), z - 0.02), (*side.at(s1, -0.06), z - 0.02), (*side.at(s1, -0.06), z + 0.02), (*side.at(s0, -0.06), z + 0.02), 'frame')
    holes.append((s0, s1, FL, z1))


def face(side, out, pts, mat):
    """A flat shape on a wall: pts are (s, z), anticlockwise as seen from outside."""
    M.poly([(*side.at(s, out), z) for s, z in pts], mat)


# the grey units either side of the taproom, with roll-up doors and plain doors
holes = []
rollup(NE_S, 1.5, 4.7, holes)
door(NE_S, 5.4, 6.4, 'door')
holes.append((5.4, 6.4, FL, FL + 2.25))
clad(NE_S, EZ, holes)
holes = []
for s0 in (1.2, 6.8):
    rollup(NE_N, s0, s0 + 3.2, holes)
door(NE_N, 11.0, 12.0, 'door')
holes.append((11.0, 12.0, FL, FL + 2.25))
clad(NE_N, EZ, holes)
# the taproom: a dark side door, the green door with a window, a small wood-framed window and a
# glass roll-up door at the right, on sky-blue block
holes = []
door(NE_T, 1.5, 2.5, 'door')
holes.append((1.5, 2.5, FL, FL + 2.25))
door(NE_T, 15.8, 16.8, 'green_door')
holes.append((15.8, 16.8, FL, FL + 2.25))
a, b = NE_T.at(16.05, -0.04), NE_T.at(16.55, -0.04)
M.quad((*a, FL + 1.2), (*b, FL + 1.2), (*b, FL + 1.95), (*a, FL + 1.95), 'glass')
windows(NE_T, [(18.0, 19.2)], holes, FL + 1.1, FL + 2.0)
for s0, s1, z0, z1 in ((17.9, 18.0, FL + 1.0, FL + 2.1), (19.2, 19.3, FL + 1.0, FL + 2.1),
                       (17.9, 19.3, FL + 2.0, FL + 2.1), (17.9, 19.3, FL + 1.0, FL + 1.1)):
    face(NE_T, 0.03, [(s0, z0), (s1, z0), (s1, z1), (s0, z1)], 'wood_frame')
garage(NE_T, 20.0, 23.4, holes)
clad(NE_T, EZ, holes, 'blue')
# the mural on the lower wall, round the openings: rows of green crops under golden rolling hills
cuts = sorted((h[0], h[1]) for h in holes if h[2] < FL + 2.3)
spans, s0 = [], 0.0
for c0, c1 in cuts + [(NE_T.L, NE_T.L)]:
    if c0 > s0 + 0.05:
        spans.append((s0, c0))
    s0 = max(s0, c1)


def hill(s, far):
    if far:
        return FL + 2.15 + 0.22 * math.sin(s * 0.45 + 1.0) + 0.1 * math.sin(s * 1.1)
    return FL + 1.75 + 0.25 * math.sin(s * 0.6) + 0.08 * math.sin(s * 1.7 + 2.0)


for s0, s1 in spans:
    for k in range(4):               # the crop rows
        z0, z1 = WS + 0.05 + k * 0.22, WS + 0.05 + (k + 1) * 0.22
        face(NE_T, 0.012, [(s0, z0), (s1, z0), (s1, z1), (s0, z1)], 'crop_a' if k % 2 else 'crop_b')
    zb = WS + 0.05 + 4 * 0.22
    n = max(1, round((s1 - s0) / 0.8))
    for j in range(n):
        a, b = s0 + (s1 - s0) * j / n, s0 + (s1 - s0) * (j + 1) / n
        face(NE_T, 0.01, [(a, zb), (b, zb), (b, hill(b, True)), (a, hill(a, True))], 'hill_b')
        face(NE_T, 0.014, [(a, zb), (b, zb), (b, hill(b, False)), (a, hill(a, False))], 'hill_a')
# BREWERY in huge black capitals, with a hooked arrow at its end pointing down to the green door
letters(NE_T, 11.3, 0.02, FL + 3.4, 'BREWERY', 0.16, 'mural_black')
t = 0.16
face(NE_T, 0.02, [(14.85, FL + 3.4 - t / 2), (16.3 + t / 2, FL + 3.4 - t / 2), (16.3 + t / 2, FL + 3.4 + t / 2), (14.85, FL + 3.4 + t / 2)], 'mural_black')
face(NE_T, 0.02, [(16.3 - t / 2, FL + 2.75), (16.3 + t / 2, FL + 2.75), (16.3 + t / 2, FL + 3.4 - t / 2), (16.3 - t / 2, FL + 3.4 - t / 2)], 'mural_black')
face(NE_T, 0.02, [(16.0, FL + 2.75), (16.3, FL + 2.4), (16.6, FL + 2.75)], 'mural_black')
# the wood-look plaque beside the door, cut out in a rough outline of the state
face(NE_T, 0.03, [(14.9, FL + 1.4), (15.65, FL + 1.4), (15.65, FL + 1.85), (15.15, FL + 1.85), (15.1, FL + 1.78), (14.98, FL + 1.8), (14.9, FL + 1.7)], 'plaque')
# floodlights along the top of the wall
for side in (NE_S, NE_T, NE_N):
    for k in range(int(side.L // 6) + 1):
        p = side.at(min(1.5 + 6 * k, side.L - 1.0), 0.15)
        M.box(p.x - 0.15, p.x + 0.15, p.y - 0.12, p.y + 0.12, EZ - 0.5, EZ - 0.3, 'lamp', skip=())
# the north-west end and the far side, in plain grey
holes = []
windows(NW, [(3.0, 5.5), (10.5, 13.0)], holes)
clad(NW, EZ, holes)
M.poly([(*NW.at(0), EZ), (*NW.at(NW.L), EZ), (U0, VM, RZ)], 'wall')
holes = []
windows(SW_H, [(4.0, 6.5), (10.0, 12.5), (16.0, 18.5), (22.0, 24.5), (28.0, 30.5), (34.0, 36.5)], holes)
door(SW_H, 40.0, 41.0, 'door')
holes.append((40.0, 41.0, FL, FL + 2.25))
clad(SW_H, EZ, holes)
# the hall's south-east gable, standing over the annex's roof
wall(SEH.a, SEH.b, AZ0 - 0.05, EZ, 'wall')
M.poly([(*SEH.at(0), EZ), (*SEH.at(SEH.L), EZ), (US, VM, RZ)], 'wall')
# the annex: grey walls stepping down with its lean-to roof, a roll-up door and back doors
holes = []
rollup(NE_B, 3.5, 7.0, holes)
door(NE_B, 9.0, 10.0, 'door')
holes.append((9.0, 10.0, FL, FL + 2.25))
clad(NE_B, AZ1, holes, 'annex_wall')
M.poly([(*NE_B.at(0), AZ1), (*NE_B.at(NE_B.L), AZ1), (*NE_B.at(NE_B.L), AZ0)], 'annex_wall')
holes = []
windows(SW_B, [(5.0, 7.5)], holes)
clad(SW_B, AZ1, holes, 'annex_wall')
M.poly([(*SW_B.at(0), AZ1), (*SW_B.at(SW_B.L), AZ1), (*SW_B.at(0), AZ0)], 'annex_wall')
door(SEA, 6.0, 7.0, 'door')
clad(SEA, AZ1, [(6.0, 7.0, FL, FL + 2.25)], 'annex_wall')

# ---- 3. the roofs ------------------------------------------------------------------------------
ue0, ue1 = U0 - O, US + O
ne = [(ue0, V1 + O, ZE), (ue1, V1 + O, ZE), (ue1, VM, RZ), (ue0, VM, RZ)]
sw = [(ue0, V0 - O, ZE), (ue1, V0 - O, ZE), (ue1, VM, RZ), (ue0, VM, RZ)]
M.poly(list(reversed(ne)), 'roof')
M.poly([(x, y, z - 0.04) for x, y, z in ne], 'soffit')
M.poly(sw, 'roof')
M.poly([(x, y, z - 0.04) for x, y, z in reversed(sw)], 'soffit')
wall(Vector((ue1, V1 + O)), Vector((ue0, V1 + O)), ZE - 0.2, ZE, 'trim')       # the fascias
wall(Vector((ue0, V0 - O)), Vector((ue1, V0 - O)), ZE - 0.2, ZE, 'trim')
gable = [(V1 + O, ZE), (VM, RZ), (V0 - O, ZE)]
barge(ue0, gable, -1)
barge(ue1, gable, 1)
M.box(ue0, ue1, VM - 0.16, VM + 0.16, RZ - 0.06, RZ + 0.12, 'trim', skip=('B',))   # the ridge cap
# the annex's lean-to roof, falling away from the hall
za = AZ1 - O * (AZ0 - AZ1) / (U1 - US)
an = [(US, V0 - O, AZ0), (U1 + O, V0 - O, za), (U1 + O, V1 + O, za), (US, V1 + O, AZ0)]
M.poly(an, 'annex_roof')
M.poly([(x, y, z - 0.04) for x, y, z in reversed(an)], 'soffit')
wall(Vector((U1 + O, V0 - O)), Vector((U1 + O, V1 + O)), za - 0.18, za, 'annex_roof')
for v in (V0 - O, V1 + O):    # its sloping edges
    p, q = (US, v), (U1 + O, v)
    if v > 0:
        M.poly([(*q, za - 0.18), (*p, AZ0 - 0.18), (*p, AZ0), (*q, za)], 'annex_roof')
    else:
        M.poly([(*p, AZ0 - 0.18), (*q, za - 0.18), (*q, za), (*p, AZ0)], 'annex_roof')

# ---- 4. the fenced patio in front of the taproom, between the building and Riverview Street ----------
PU0, PU1, PV = UT0 + 0.3, UT1 - 0.3, V1 + 3.6
GU0, GU1 = UT1 - 17.3, UT1 - 15.3    # the gate, in front of the green door
M.box(PU0, PU1, V1, PV, FL - 0.45, FL - 0.02, 'patio', skip=('B',))


def fence(u0, v0, u1, v1):
    """A weathered board fence on a rounded-stone base, along u or along v."""
    if abs(v1 - v0) < 1e-6:
        M.box(u0, u1, v0 - 0.15, v0 + 0.15, FL - 0.3, FL + 0.45, 'stones', skip=('B',))
        M.box(u0, u1, v0 - 0.03, v0 + 0.03, FL + 0.45, FL + 1.5, 'boards', skip=('B',))
    else:
        M.box(u0 - 0.15, u0 + 0.15, v0, v1, FL - 0.3, FL + 0.45, 'stones', skip=('B',))
        M.box(u0 - 0.03, u0 + 0.03, v0, v1, FL + 0.45, FL + 1.5, 'boards', skip=('B',))


fence(PU0, PV, GU0, PV)
fence(GU1, PV, PU1, PV)
fence(PU0, V1 + 0.2, PU0, PV - 0.15)
fence(PU1, V1 + 0.2, PU1, PV - 0.15)
# the grey banner on the fence, facing the street, with GO COUGS! in pink capitals
BS = Side((-2.2, PV + 0.04), (0.6, PV + 0.04))
BS = Side(BS.b, BS.a) if BS.n.y < 0 else BS
face(BS, 0.0, [(0, FL + 0.75), (BS.L, FL + 0.75), (BS.L, FL + 1.4), (0, FL + 1.4)], 'banner')
letters(BS, BS.L / 2, 0.01, FL + 1.07, 'GO COUGS!', 0.045, 'pink')
# picnic tables, and a table made from a cable spool
v = V1 + 1.9
for u in (-14.2, -10.6, -3.2, 0.6, 4.2):
    M.box(u - 0.9, u + 0.9, v - 0.38, v + 0.38, FL + 0.7, FL + 0.76, 'table', skip=())
    for dv in (-0.68, 0.68):
        M.box(u - 0.9, u + 0.9, v + dv - 0.14, v + dv + 0.14, FL + 0.4, FL + 0.45, 'table', skip=('B',))
    M.box(u - 0.6, u + 0.6, v - 0.05, v + 0.05, FL - 0.02, FL + 0.7, 'table', skip=('T', 'B'))
SU_, SV_ = 7.0, V1 + 1.8
for r, z0, z1 in ((0.55, FL + 0.68, FL + 0.76), (0.2, FL + 0.08, FL + 0.68), (0.5, FL - 0.02, FL + 0.08)):
    ring = [(SU_ + r * math.cos(k * math.pi / 4), SV_ + r * math.sin(k * math.pi / 4)) for k in range(8)]
    M.poly([(*p, z1) for p in ring], 'table')
    for k in range(8):
        p, q = ring[k], ring[(k + 1) % 8]
        M.quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), 'table')
# the dogs' water bowls by the wall, near the door
for u in (UT1 - 15.1, UT1 - 14.75):
    M.box(u - 0.13, u + 0.13, V1 + 0.25, V1 + 0.5, FL - 0.02, FL + 0.08, 'bowl', skip=('B',))
# strings of café lights over the patio: from the top of the wall out to poles at the fence, and
# along the poles
poles = [PU0 + 0.25, -10.8, -4.0, 2.4, PU1 - 0.25]
for u in poles:
    M.box(u - 0.05, u + 0.05, PV - 0.3, PV - 0.2, FL - 0.02, FL + 3.4, 'post', skip=('T', 'B'))


def strand(a, b, sag=0.35, bulbs=4):
    pts = [Vector(a).lerp(Vector(b), k / 6) - Vector((0, 0, sag * math.sin(math.pi * k / 6))) for k in range(7)]
    for p, q in zip(pts, pts[1:]):       # the wire, a thin dark ribbon
        M.quad(p - Vector((0, 0, 0.015)), q - Vector((0, 0, 0.015)), q + Vector((0, 0, 0.015)), p + Vector((0, 0, 0.015)), 'post')
        M.quad(q - Vector((0, 0, 0.015)), p - Vector((0, 0, 0.015)), p + Vector((0, 0, 0.015)), q + Vector((0, 0, 0.015)), 'post')
    for k in range(1, bulbs + 1):
        f = k / (bulbs + 1)
        c = Vector(a).lerp(Vector(b), f) - Vector((0, 0, sag * math.sin(math.pi * f) + 0.06))
        M.box(c.x - 0.05, c.x + 0.05, c.y - 0.05, c.y + 0.05, c.z - 0.05, c.z + 0.05, 'lamp', skip=())


for u in poles:
    strand((u, V1 + 0.1, EZ - 0.6), (u, PV - 0.25, FL + 3.35))
for u0, u1 in zip(poles, poles[1:]):
    strand((u0, PV - 0.25, FL + 3.35), (u1, PV - 0.25, FL + 3.35), sag=0.3, bulbs=5)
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
