# Builds the building on South Grand Avenue that holds Thai Ginger Restaurant & Bar, for Pullman
# Live (decision 0151): its true shape, matched to street-level notes and painted in the storybook
# style.
#
# Its outline is OpenStreetMap's: about 33 m by 28 m, turned about 33 degrees to the map, its west
# end facing South Grand Avenue, with a lower wing in its northern corner. Written notes taken by
# hand from Street View pictures of July 2025 describe it, and it builds:
#   - grey textured stucco walls, a low pale grey barrel vault over the main room with units on it,
#     and flat roofs inside parapets over the back and the wing;
#   - the entry by the front corner on Grand Avenue: a glass door with narrow side lights in a maroon
#     frame, with maroon trim round it;
#   - a coral-red fabric awning with a rounded top wrapping the front corner, with a cream panel on
#     its front (THAI GINGER in red, A RESTAURANT & BAR small and dark) and a small cream panel on its
#     side (AUTHENTIC THAI CUISINE);
#   - dark-tinted punched windows, one on Grand Avenue with a neon OPEN sign;
#   - a smaller coral awning over the wing's side door, and a blank maroon pole box at the street
#     edge of the car park.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). The building is built in its own frame (u along
# its length away from Grand Avenue, v across it) and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, windows that glow at night and signs that light up ('..._lamp').
#
# usage: python -I thai_ginger.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -460.12,332.15 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/thai_ginger.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'thai_ginger'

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
    'wall': ('trim', (0.47, 0.47, 0.46)),             # the grey textured stucco
    'maroon': ('trim', (0.26, 0.03, 0.04)),           # the maroon trim round the entry, the pole box
    'coping': ('trim', (0.7, 0.7, 0.68)),             # the sills, the parapets' coping, the vault's edge
    'parapet': ('trim', (0.44, 0.44, 0.43)),
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roofs at the back and on the wing
    'vault': ('flat_roof', (0.7, 0.7, 0.68)),         # the pale grey barrel-vaulted roof over the main room
    'unit': ('iron', (0.55, 0.55, 0.55)),
    'frame': ('iron', (0.1, 0.08, 0.06)),
    'frame_m': ('trim', (0.26, 0.03, 0.04)),          # the entry door's maroon frame
    'door': ('siding', (0.2, 0.19, 0.18)),
    'awning': ('trim', (0.85, 0.24, 0.16)),           # the coral-red fabric awnings
    'cream': ('trim', (0.86, 0.79, 0.62)),            # the cream sign panels on the awning
    'letters_red': ('lamp', (0.78, 0.06, 0.04)),      # THAI GINGER in red
    'letters_dark': ('trim', (0.1, 0.08, 0.07)),      # the small dark lettering
    'open_lit': ('lamp', (0.95, 0.1, 0.06)),          # the neon OPEN sign
    'open_blue': ('lamp', (0.1, 0.3, 0.95)),          # its blue border
    'post': ('iron', (0.12, 0.1, 0.08)),
    'step': ('trim', (0.55, 0.54, 0.5)),
    'tint': ('glass', (0.02, 0.035, 0.04)),           # the dark-tinted windows
    'glass': ('glass', (0.06, 0.16, 0.2)),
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
CU, SU = 0.8363, -0.5483    # u runs along the building away from Grand Avenue, v across it


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


U0, U1 = -16.33, 16.33    # the end on Grand Avenue and the far end
V0, V1 = -14.16, 14.16    # the south side and the north side
UW, VW = 0.0, 2.0         # the lower wing fills u U0..UW, v VW..V1
FL = ground_l(U0 + 2, 0) + 0.1   # the floor, at the Grand Avenue end
RF = FL + 4.8             # the walls' top under the vault, and the flat roof at the back
PZ = FL + 5.4             # the back's parapet top
UB = 4.0                  # where the vault over the main room ends and the flat back begins
RISE = 1.4                # how high the vault rises over its edges
RW = FL + 3.9             # the wing's roof
PW = FL + 4.4             # its parapet's top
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
    """The grey stucco from below the ground up to `top`, round the openings (in courses at the floor
    and the window heights, so the painted light runs evenly up the wall)."""
    zs = [ZB, FL, FL + 1.0, FL + 2.5, top]
    for z0, z1 in zip(zs, zs[1:]):
        holed(side, z0, z1, holes, mat)


def windows(side, spans, holes, z0=FL + 1.0, z1=FL + 2.6):
    for s0, s1 in spans:
        glass_wall(side, s0, s1, z0, z1, step=1.3)
        holes.append((s0, s1, z0, z1))


def punched(side, s0, s1, z0, z1, holes):
    """A dark-tinted punched window, set into the stucco, with a pale sill."""
    a, b = side.at(s0, -0.12), side.at(s1, -0.12)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'tint')
    for s, sg in ((s0, 1), (s1, -1)):
        p, q = side.at(s, 0), side.at(s, -0.12)
        M.quad(*(((*q, z0), (*p, z0), (*p, z1), (*q, z1)) if sg > 0 else ((*p, z0), (*q, z0), (*q, z1), (*p, z1))), 'wall')
    p, q = side.at(s1, -0.12), side.at(s0, -0.12)
    M.quad((*q, z1), (*p, z1), (*side.at(s1, 0), z1), (*side.at(s0, 0), z1), 'wall')
    A, B = side.at(s0 - 0.08, 0.06), side.at(s1 + 0.08, 0.06)
    M.quad((*side.at(s0 - 0.08), z0), (*side.at(s1 + 0.08), z0), (*B, z0), (*A, z0), 'coping')
    M.quad((*A, z0 - 0.08), (*B, z0 - 0.08), (*B, z0), (*A, z0), 'coping')
    holes.append((s0, s1, z0, z1))


def round_awning(side, s0, s1, zt, depth=1.2, drop=0.9, val=0.35, n=4):
    """A fabric awning with a rounded top: a quarter-round from the wall out and down, a valance,
    and its two ends."""
    prof = [(depth * math.sin(math.pi / 2 * k / n), zt - drop * (1 - math.cos(math.pi / 2 * k / n))) for k in range(n + 1)]
    prof.append((depth, zt - drop - val))
    for (o0, z0), (o1, z1) in zip(prof, prof[1:]):
        a, b, A, B = side.at(s0, o0), side.at(s1, o0), side.at(s0, o1), side.at(s1, o1)
        M.quad((*A, z1), (*B, z1), (*b, z0), (*a, z0), 'awning')
        M.quad((*a, z0 - 0.03), (*b, z0 - 0.03), (*B, z1 - 0.03), (*A, z1 - 0.03), 'awning')
    for s, sg in ((s0, -1), (s1, 1)):
        pts = [(*side.at(s, o), z) for o, z in prof] + [(*side.at(s, 0), zt - drop - val)]
        M.poly(pts if sg > 0 else list(reversed(pts)), 'awning')


def cream_panel(side, s0, s1, z0, z1, out):
    a, b = side.at(s0, out), side.at(s1, out)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')
    c, d = side.at(s0, out - 0.06), side.at(s1, out - 0.06)
    M.quad((*c, z1), (*d, z1), (*b, z1), (*a, z1), 'cream')
    M.quad((*c, z0), (*a, z0), (*a, z1), (*c, z1), 'cream')
    M.quad((*b, z0), (*d, z0), (*d, z1), (*b, z1), 'cream')



def parapet(outline, rf, pz, mat_in='parapet', inset=0.3):
    """The inner faces and coping of a parapet round a flat roof: outline anticlockwise, open (no repeat)."""
    n = len(outline)
    for k in range(n):
        a, b = Vector(outline[k]), Vector(outline[(k + 1) % n])
        t = (b - a).normalized()
        nn = Vector((-t.y, t.x))        # inwards
        A, B = a + nn * inset, b + nn * inset
        M.quad((*B, rf), (*A, rf), (*A, pz), (*B, pz), mat_in)
        M.quad((*a, pz), (*b, pz), (*B, pz), (*A, pz), 'coping')


# ---- 2. the walls: the main block (an L round the wing) and the lower wing ----------------------
GRAND = Side((U0, VW), (U0, V0))     # the main room's end on Grand Avenue (s from the wing to the front corner)
SOUTH = Side((U0, V0), (U1, V0))     # the car park side (s from the front corner)
EAST = Side((U1, V0), (U1, V1))
NORTH_E = Side((U1, V1), (UW, V1))   # the main block's north side, east of the wing
WING_N = Side((UW, V1), (U0, V1))    # the wing's north side
WING_W = Side((U0, V1), (U0, VW))    # the wing's end on Grand Avenue
C = GRAND.L                          # the front corner, along GRAND
# Grand Avenue: two dark-tinted punched windows (an OPEN sign in one) and the entry by the corner,
# its glass door and narrow side lights in a maroon frame
holes = []
punched(GRAND, 4.0, 5.8, FL + 1.0, FL + 2.5, holes)
punched(GRAND, 7.6, 9.4, FL + 1.0, FL + 2.5, holes)
E0, E1 = C - 4.6, C - 2.0            # the entry: side light, door, side light
holes.append((E0, E1, FL, FL + 2.6))
door(GRAND, E0 + 0.45, E1 - 0.45, 'glass', glazed=True, frame='frame_m')
glass_wall(GRAND, E0, E0 + 0.45, FL, FL + 2.25, step=0.45)
glass_wall(GRAND, E1 - 0.45, E1, FL, FL + 2.25, step=0.45)
glass_wall(GRAND, E0, E1, FL + 2.25, FL + 2.6, step=3.0)
clad(GRAND, RF, holes)
for (c0, c1, z0, z1) in ((E0 - 0.3, E0, FL, FL + 2.9), (E1, E1 + 0.3, FL, FL + 2.9), (E0 - 0.3, E1 + 0.3, FL + 2.6, FL + 2.9)):
    a, b = GRAND.at(c0, 0.05), GRAND.at(c1, 0.05)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'maroon')                       # the maroon trim round it
letters(GRAND, 8.5, -0.1, FL + 1.95, 'OPEN', 0.04, 'open_lit')                  # the neon OPEN sign
for (c0, c1, z0, z1) in ((7.85, 9.15, FL + 1.6, FL + 1.64), (7.85, 9.15, FL + 2.26, FL + 2.3), (7.85, 7.89, FL + 1.6, FL + 2.3), (9.11, 9.15, FL + 1.6, FL + 2.3)):
    a, b = GRAND.at(c0, -0.1), GRAND.at(c1, -0.1)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'open_blue')
# the car park side: tinted windows along the main room, a plain back with a door
holes = []
punched(SOUTH, 6.5, 8.3, FL + 1.0, FL + 2.5, holes)
punched(SOUTH, 10.5, 12.3, FL + 1.0, FL + 2.5, holes)
punched(SOUTH, 14.5, 16.3, FL + 1.0, FL + 2.5, holes)
door(SOUTH, 26.0, 27.0, 'door')
holes.append((26.0, 27.0, FL, FL + 2.25))
VA = UB - U0                          # where the vault ends, along SOUTH
clad(Side(SOUTH.a, SOUTH.at(VA)), RF, holes)
clad(Side(SOUTH.at(VA), SOUTH.b), PZ, [(h[0] - VA, h[1] - VA, h[2], h[3]) for h in holes if h[0] >= VA])
# the far end and the north side east of the wing
door(EAST, 4.0, 5.0, 'door')
clad(EAST, PZ, [(4.0, 5.0, FL, FL + 2.25)])
holes = []
punched(NORTH_E, 4.0, 5.6, FL + 1.2, FL + 2.4, holes)
punched(NORTH_E, 9.0, 10.6, FL + 1.2, FL + 2.4, holes)
clad(NORTH_E, PZ, holes)
# the wing: a side door under its own coral awning, near the Grand Avenue corner, and windows
holes = []
punched(WING_N, 3.0, 4.8, FL + 1.0, FL + 2.5, holes)
punched(WING_N, 7.0, 8.8, FL + 1.0, FL + 2.5, holes)
door(WING_N, 11.8, 13.6, 'glass', glazed=True)
holes.append((11.8, 13.6, FL, FL + 2.25))
clad(WING_N, PW, holes)
round_awning(WING_N, 11.2, 14.2, FL + 3.4, depth=1.1, drop=0.8)
holes = []
punched(WING_W, 3.0, 4.8, FL + 1.0, FL + 2.5, holes)
punched(WING_W, 7.0, 8.8, FL + 1.0, FL + 2.5, holes)
clad(WING_W, PW, holes)
# where the main block stands over the wing's roof, and the back's taller walls over the vault's edges
wall(Vector((UW, V1)), Vector((UW, VW)), RW, PZ, 'wall')
wall(Vector((UW, VW)), Vector((U0, VW)), RW, RF, 'wall')
wall(Vector((UW, VW)), Vector((UB, VW)), RF, PZ, 'wall')
wall(Vector((UB, VW)), Vector((UB, V0)), RF, PZ, 'wall')

# ---- 3. the coral awning round the front corner, with its cream signs ------------------------------
ZA = FL + 3.5
round_awning(GRAND, E0 - 1.6, C + 1.2, ZA)
round_awning(SOUTH, -1.2, 4.2, ZA)
cream_panel(GRAND, E0 - 1.3, C - 0.6, ZA - 1.3, ZA - 0.45, 1.26)
letters(GRAND, (E0 - 1.3 + C - 0.6) / 2, 1.27, ZA - 0.78, 'THAI GINGER', 0.06, 'letters_red')
letters(GRAND, (E0 - 1.3 + C - 0.6) / 2, 1.27, ZA - 1.13, 'A RESTAURANT & BAR', 0.022, 'letters_dark')
cream_panel(SOUTH, 0.6, 3.8, ZA - 1.2, ZA - 0.82, 1.26)
letters(SOUTH, 2.2, 1.27, ZA - 1.01, 'AUTHENTIC THAI CUISINE', 0.02, 'letters_dark')

# ---- 4. the roofs: the barrel vault over the main room, the flat back and the wing -----------------
N = 10
PROF = [(V0 - 0.15 + (VW - V0 + 0.15) * k / N, RF + RISE * math.sin(math.pi * k / N)) for k in range(N + 1)]
UV0, UV1 = U0 - 0.15, UB - 0.3
for (v0, z0), (v1, z1) in zip(PROF, PROF[1:]):
    M.quad((UV0, v0, z0), (UV1, v0, z0), (UV1, v1, z1), (UV0, v1, z1), 'vault')
    M.quad((UV0, v1, z1 - 0.05), (UV1, v1, z1 - 0.05), (UV1, v0, z0 - 0.05), (UV0, v0, z0 - 0.05), 'vault')
for u, sg in ((U0, -1), (UV1, 1)):    # the arched ends
    pts = [(u, v, z) for v, z in PROF]
    M.poly(pts if sg > 0 else list(reversed(pts)), 'wall')
    M.poly(list(reversed(pts)) if sg > 0 else pts, 'wall')
M.quad((UV0, PROF[0][0], RF - 0.2), (UV1, PROF[0][0], RF - 0.2), (UV1, PROF[0][0], RF), (UV0, PROF[0][0], RF), 'coping')   # its edge
M.poly([(UV1, V0, RF), (UB, V0, RF), (UB, VW, RF), (UV1, VW, RF)], 'roof')
for v in (-7.5, -3.0):                # units on the vault
    k = (v - PROF[0][0]) / (VW - PROF[0][0]) * N
    zt = RF + RISE * math.sin(math.pi * k / N)
    M.box(-9.0, -7.2, v - 0.8, v + 0.8, zt - 0.2, zt + 0.8, 'unit', skip=('B',))
M.poly([(UB, V0, RF), (U1, V0, RF), (U1, VW, RF), (UB, VW, RF)], 'roof')
M.poly([(UW, VW, RF), (U1, VW, RF), (U1, V1, RF), (UW, V1, RF)], 'roof')
parapet([(UB, V0), (U1, V0), (U1, V1), (UW, V1), (UW, VW), (UB, VW)], RF, PZ)
M.poly([(U0, VW, RW), (UW, VW, RW), (UW, V1, RW), (U0, V1, RW)], 'roof')
parapet([(U0, VW), (UW, VW), (UW, V1), (U0, V1)], RW, PW)
for u, v, w, d, h in ((8.0, -6.0, 2.2, 1.6, 1.0), (12.0, 6.0, 2.4, 1.8, 1.0), (11.0, -10.0, 1.4, 1.4, 0.7)):
    M.box(u - w / 2, u + w / 2, v - d / 2, v + d / 2, RF, RF + h, 'unit', skip=('B',))
M.box(-9.0, -7.6, 8.0, 9.4, RW, RW + 0.7, 'unit', skip=('B',))
# the tall, narrow maroon pole box at the street edge of the car park (blank)
M.box(-18.0, -17.6, -24.9, -24.3, FL - 1.0, FL + 4.2, 'maroon', skip=('B',))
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
