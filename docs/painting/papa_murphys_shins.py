# Builds the shop building on South Grand Avenue that holds Papa Murphy's and Shin's Asian Market
# for Pullman Live (decision 0145): its true shape, matched to street-level notes and painted in
# the storybook style.
#
# Its outline is OpenStreetMap's: a box of about 27 m by 18 m, its long sides running a little
# west of north beside Grand Avenue. Written notes taken by hand from Street View pictures (the
# parking lot side September 2022, the Grand Avenue side September 2025) describe it, and it builds:
#   - white stucco walls up to a parapet round the flat roof and its five units, with a green metal
#     cap band along the top of the Grand Avenue side;
#   - charcoal split-face block at Papa Murphy's corner (north) end;
#   - on the parking lot side, Papa Murphy's glass shop front under a dark grey standing-seam shed
#     awning, the middle unit's glass front with a round window decal, and Shin's front with its
#     windows covered by white panels and a lit OPEN sign in one;
#   - Shin's covered windows and second doors at the south end;
#   - green standing-seam shed awnings along the Grand Avenue side, over Shin's street door (with
#     its notice) and windows and Papa Murphy's windows;
#   - Papa Murphy's red sign with a thin white border (the name over TAKE 'N' BAKE PIZZA) and Shin's
#     navy sign with a light border (SHIN'S over ASIAN MARKET in tall, narrow capitals) on both long
#     sides, lit after dark; the walks and bollards along the fronts.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u across
# it towards Grand Avenue, v along it towards the north) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I papa_murphys_shins.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -486.85,1520.08 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/papa_murphys_shins.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'papa_murphys_shins'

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
    'wall': ('trim', (0.8, 0.78, 0.71)),              # the white stucco
    'block': ('stone', (0.16, 0.16, 0.17)),           # the charcoal split-face block beside Papa Murphy's
    'coping': ('trim', (0.86, 0.85, 0.8)),            # the sills, the parapet's cap
    'cap_green': ('iron', (0.04, 0.2, 0.1)),          # the green metal cap band on the Grand Avenue side
    'awn_grey': ('iron', (0.055, 0.058, 0.062)),      # Papa Murphy's dark grey standing-seam awning
    'awn_green': ('iron', (0.04, 0.2, 0.1)),          # the green standing-seam awnings on Grand Avenue
    'seam': ('iron', (0.3, 0.31, 0.32)),              # the green awnings' seams catching the light
    'seam_grey': ('iron', (0.1, 0.105, 0.11)),        # the grey awning's seams
    'soffit': ('trim', (0.55, 0.55, 0.52)),           # the awnings' undersides
    'flat': ('flat_roof', (0.72, 0.72, 0.7)),         # the white flat roof
    'kit': ('iron', (0.55, 0.55, 0.54)),              # the units on the roof
    'frame': ('iron', (0.12, 0.12, 0.13)),            # the dark window frames
    'door': ('siding', (0.42, 0.4, 0.36)),            # the back doors
    'panel': ('trim', (0.86, 0.86, 0.84)),            # the white panels over Shin's windows, the notice on its door
    'pm_board': ('trim', (0.6, 0.03, 0.03)),          # Papa Murphy's red sign
    'shin_board': ('trim', (0.02, 0.04, 0.16)),       # Shin's navy sign
    'border': ('trim', (0.85, 0.85, 0.82)),           # the signs' light borders
    'decal_ring': ('trim', (0.55, 0.06, 0.05)),       # the ring of the martial-arts school's round window decal
    'walk': ('trim', (0.6, 0.6, 0.58)),               # the concrete walks
    'post': ('iron', (0.2, 0.2, 0.21)),               # the bollards
    'letters_lit': ('lamp', (1.0, 0.97, 0.9)),        # the white letters, lit after dark
    'open_lit': ('lamp', (0.95, 0.1, 0.06)),          # the OPEN sign in Shin's window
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
    'Z': ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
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


def letters(side, s_mid, out, z_mid, text, U, mat, tip=0.0, tall=1.0):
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
                    du, dz = (qq - 2.5) * U, (3.5 - rr) * U * tall
                    du, dz = du * math.cos(lean) - dz * math.sin(lean), du * math.sin(lean) + dz * math.cos(lean)
                    p = side.at(cx + du, out)
                    pts.append((*p, cz + dz))
                M.poly(pts, mat)
        st += U * 6


# ---- 1. the frame, the outline (OpenStreetMap's, anticlockwise) and the heights ---------------
CU, SU = 0.9606, 0.2782     # u runs across the building towards Grand Avenue, v along it towards the north


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -9.15, 9.15        # the parking-lot side (west), the Grand Avenue side (east)
V0, V1 = -13.45, 13.45      # the south end, the north end
OUT = [(U0, V0), (U1, V0), (U1, V1), (U0, V1)]
FL = max(ground_l(*p) for p in OUT) + 0.05
WS = FL + 0.5          # the brick foot's top, under the shop windows
WH = FL + 2.9          # the shop windows' heads
Z1 = FL + 4.7          # the parapet's top
ZR = FL + 4.4          # the flat roof behind it
AW = FL + 3.3          # where the awnings meet the wall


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


def clad(side, holes, mat='wall'):
    """The stucco wall (or block) from below the ground up to the parapet's top, round the openings."""
    holed(side, ZB, Z1, holes, mat)


def shopfront(side, s0, d0, d1, s1):
    """Big windows from s0 to s1 round a pair of glass doors from d0 to d1, with a transom over them."""
    glass_wall(side, s0, d0, WS, WH, step=1.5)
    door(side, d0, d1, 'glass', glazed=True)
    glass_wall(side, d0, d1, FL + 2.25, WH, step=2.0)
    glass_wall(side, d1, s1, WS, WH, step=1.5)
    return [(s0, d0, WS, WH), (d0, d1, FL, WH), (d1, s1, WS, WH)]


def awning(side, s0, s1, mat, out=1.3, drop=0.5, seam='seam'):
    """A standing-seam metal shed awning from s0 to s1: its slope, seams, front edge, ends and underside."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    zt, zf = AW, AW - drop
    M.quad((*A, zf), (*B, zf), (*b, zt), (*a, zt), mat)
    M.quad((*a, zt - 0.04), (*b, zt - 0.04), (*B, zf - 0.04), (*A, zf - 0.04), 'soffit')
    M.quad((*A, zf - 0.18), (*B, zf - 0.18), (*B, zf), (*A, zf), mat)     # the front edge
    for p, q, P in ((a, A, 1), (B, b, 1)):
        M.poly([(*p, zt), (*q, zf), (*q, zf - 0.18)] if p is a else [(*p, zf - 0.18), (*p, zf), (*q, zt)], mat)
    k = s0 + 0.45
    while k < s1 - 0.2:   # the seams
        p, q = side.at(k - 0.025, 0.02), side.at(k + 0.025, 0.02)
        P, Q = side.at(k - 0.025, out), side.at(k + 0.025, out)
        M.quad((*P, zf + 0.03), (*Q, zf + 0.03), (*q, zt + 0.03), (*p, zt + 0.03), seam)
        k += 0.45


def board(side, s0, s1, z0, z1, mat, out=0.12):
    """A sign standing proud of the parapet: its face, ends, top and a light border round its face."""
    a, b, A, B = side.at(s0), side.at(s1), side.at(s0, out), side.at(s1, out)
    M.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
    M.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
    M.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)
    t = 0.06
    for (c0, c1, d0, d1) in ((s0, s1, z0, z0 + t), (s0, s1, z1 - t, z1), (s0, s0 + t, z0, z1), (s1 - t, s1, z0, z1)):
        p, q = side.at(c0, out + 0.01), side.at(c1, out + 0.01)
        M.quad((*p, d0), (*q, d0), (*q, d1), (*p, d1), 'border')


def pm_sign(side, m):
    """Papa Murphy's red sign with a thin white border: the name over TAKE 'N' BAKE PIZZA."""
    board(side, m - 3.2, m + 3.2, FL + 3.4, FL + 4.5, 'pm_board')
    letters(side, m, 0.14, FL + 4.12, "PAPA MURPHY'S", 0.068, 'letters_lit')
    letters(side, m, 0.14, FL + 3.66, "TAKE 'N' BAKE PIZZA", 0.026, 'letters_lit')


def shin_sign(side, m):
    """Shin's navy sign with a light border: SHIN'S over ASIAN MARKET in tall, narrow capitals."""
    board(side, m - 2.6, m + 2.6, FL + 3.4, FL + 4.5, 'shin_board')
    letters(side, m, 0.14, FL + 4.18, "SHIN'S", 0.06, 'letters_lit')
    letters(side, m, 0.14, FL + 3.7, 'ASIAN MARKET', 0.042, 'letters_lit', tall=1.6)


def covered(side, s0, s1, open_at=None):
    """Windows covered from inside with white panels, with a lit OPEN sign in one of them."""
    n = max(1, round((s1 - s0) / 1.5))
    w = (s1 - s0) / n
    for k in range(n):
        p, q = side.at(s0 + k * w + 0.08, -0.04), side.at(s0 + (k + 1) * w - 0.08, -0.04)
        M.quad((*p, WS + 0.08), (*q, WS + 0.08), (*q, WH - 0.08), (*p, WH - 0.08), 'panel')
    if open_at is not None:
        letters(side, open_at, -0.03, FL + 1.7, 'OPEN', 0.05, 'open_lit')


def decal(side, m, zc, r=0.55):
    """A round window decal: a dark red ring round a white disc."""
    n = 12
    M.poly([(*side.at(m + r * math.cos(2 * math.pi * k / n), 0.035), zc + r * math.sin(2 * math.pi * k / n)) for k in range(n)], 'decal_ring')
    M.poly([(*side.at(m + 0.75 * r * math.cos(2 * math.pi * k / n), 0.04), zc + 0.75 * r * math.sin(2 * math.pi * k / n)) for k in range(n)], 'panel')


def parapet(poly, top, roof, inset_d=0.25):
    """The roof's edge and inner face round a rectangle, and the flat roof inside it."""
    (u0, v0), (u1, v1) = poly
    c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    n = [(u0 + inset_d, v0 + inset_d), (u1 - inset_d, v0 + inset_d), (u1 - inset_d, v1 - inset_d), (u0 + inset_d, v1 - inset_d)]
    for i in range(4):
        a, b, d, e = c[i], c[(i + 1) % 4], n[(i + 1) % 4], n[i]
        M.poly([(*a, top), (*b, top), (*d, top), (*e, top)], 'coping')
        M.poly([(*e, top), (*d, top), (*d, roof), (*e, roof)], 'wall')
    M.poly([(*p, roof) for p in n], 'flat')


# ---- 2. the walls -----------------------------------------------------------------------------
WEST = Side((U0, V1), (U0, V0))      # the parking lot, from the north end to the south end
SOUTH = Side((U0, V0), (U1, V0))     # the wide walk, from the west to Grand Avenue
EAST = Side((U1, V0), (U1, V1))      # Grand Avenue, from the south end to the north end
NORTH = Side((U1, V1), (U0, V1))     # the north end, from Grand Avenue to the lot
# the parking lot side, from the north end: the charcoal block beside Papa Murphy's, Papa Murphy's
# glass shop front, the middle unit (a martial-arts school) and Shin's, its windows covered
clad(Side(WEST.at(0.0), WEST.at(1.4)), [], 'block')
REST = Side(WEST.at(1.4), WEST.b)          # s on it is 1.4 less than on WEST
holes = shopfront(REST, 0.4, 3.6, 5.6, 8.4) + shopfront(REST, 9.0, 11.2, 13.2, 15.2) + shopfront(REST, 15.9, 20.6, 22.6, 25.1)
clad(REST, holes)
decal(REST, 9.9, FL + 1.75)
covered(REST, 15.9, 20.6, open_at=19.6)
covered(REST, 22.6, 25.1)
# the south end: Shin's covered windows either side of its second pair of doors, the stock room's plain wall
holes = shopfront(SOUTH, 1.0, 6.4, 8.4, 13.0)
clad(SOUTH, holes)
covered(SOUTH, 1.0, 6.4)
covered(SOUTH, 8.4, 13.0)
# Grand Avenue: Shin's street door (with its notice) and windows at the south end, Papa Murphy's at the north
holes = [(2.0, 3.2, FL, FL + 2.25)]
door(EAST, 2.0, 3.2, 'glass', glazed=False)
p, q = EAST.at(2.3, 0.02), EAST.at(2.9, 0.02)
M.quad((*p, FL + 1.2), (*q, FL + 1.2), (*q, FL + 1.75), (*p, FL + 1.75), 'panel')     # THIS DOOR BLOCKED
for s0, s1, cov in ((4.2, 9.6, True), (10.6, 15.4, True), (17.2, 25.4, False)):
    glass_wall(EAST, s0, s1, WS, WH, step=1.5)
    holes.append((s0, s1, WS, WH))
    if cov:
        covered(EAST, s0, s1)
clad(EAST, holes)
# the north end: Papa Murphy's back door in the charcoal block
holes = [(3.0, 4.0, FL, FL + 2.25)]
door(NORTH, 3.0, 4.0, 'door')
clad(NORTH, holes, 'block')

# ---- 3. the awnings, the signs, the parapet and the roof --------------------------------------
awning(Side(WEST.at(1.4), WEST.b), 0.2, 8.6, 'awn_grey', seam='seam_grey')
for s0, s1 in ((1.6, 3.6), (4.0, 9.8), (10.4, 15.6), (17.0, 25.6)):
    awning(EAST, s0, s1, 'awn_green', out=1.1, drop=0.45)
pm_sign(REST, 4.6)
shin_sign(REST, 20.5)
shin_sign(EAST, 7.0)
pm_sign(EAST, 21.3)
parapet(((U0, V0), (U1, V1)), Z1, ZR)
band(EAST.at(-0.05), EAST.at(EAST.L + 0.05), Z1 - 0.3, Z1 + 0.05, 0.06, 'cap_green')      # the green cap band
for u, v, sz in ((-1.6, 7.6, 1.6), (-1.2, 4.2, 1.0), (-0.9, 0.6, 1.4), (-0.6, -3.4, 1.4), (-0.4, -7.0, 1.2)):
    M.box(u, u + sz, v, v + sz * 0.8, ZR, ZR + 0.9, 'kit', skip=('B',))

# ---- 4. the walks along the shop fronts and the south end, and bollards by the doors ------------
M.box(U0 - 2.4, U0, V0 - 3.6, V1, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
M.box(U0, U1 - 2.0, V0 - 3.6, V0, FL - 0.45, FL - 0.02, 'walk', skip=('B',))
for v in (V1 - 4.0, V1 - 10.0, V0 + 9.5, V0 + 3.5):
    M.box(U0 - 2.2, U0 - 2.0, v - 0.1, v + 0.1, FL - 0.02, FL + 0.9, 'post', skip=('B',))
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
