# Builds the Compton Union Building (the CUB) for Pullman Live, remade from photos (decision 0086):
# its true shape and heights, painted in the storybook style.
#
# Measured from the 2024 lidar survey, which lines up with the OpenStreetMap outline here, and drawn
# from photos of its Terrell Mall side and of its north side over the practice fields:
#   - the building steps down a hill: the Terrell Mall doors on the south are about 18 m above the
#     ground on the north side, so the north side shows five floors and the south side two;
#   - orange-red brick with long ribbon windows, floor over floor, and a white sill under each;
#   - the tall middle block (about 30 m) and the taller block behind Terrell Mall (about 35 m, with
#     sunshades over its windows and a dark plant room and a mast on its roof);
#   - the two-floor front on Terrell Mall: glass between cream stone piers, a glass floor above, and
#     the cream stone entrance with its sunshades;
#   - the cream east block, with its own entrance at the south-east corner;
#   - the lower west wings, and the glass bridge that runs north-east from the courtyard to a cream
#     stair tower above the practice fields.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Every block's walls stand on the OSM
# outline: each block is the outline cut to a box, with its roof height from the lidar survey.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and the lamps ('..._lamp'). No picture of its own.
#
# usage: python -I compton_union_building.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Compton Union Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/compton_union_building.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'compton_union_building'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the ground round the building (the lidar survey, metres above Z = 0) -----------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.45, 0.11, 0.05)),           # the orange-red brick
    'stone': ('trim', (0.92, 0.77, 0.54)),            # the cream stone of the entrances and east block
    'base': ('stone', (0.5, 0.49, 0.46)),             # concrete at the foot of the walls
    'cap': ('trim', (0.76, 0.77, 0.76)),              # the white sills, sunshades and coping
    'metal_dark': ('siding', (0.12, 0.13, 0.14)),     # the plant room on the roof
    'roof': ('flat_roof', (0.82, 0.81, 0.78)),         # the white roofs
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (0.95, 0.9, 0.75)),
}

# ---- the mesh builder ---------------------------------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material, uvs or None)

    def poly(self, pts, mat, uv=None):
        self.faces.append(([Vector(p) for p in pts], mat, uv))

    def quad(self, a, b, c, d, mat, uv=None):
        self.poly([a, b, c, d], mat, uv)

    def obox(self, cx, cy, fx, fy, half_w, half_d, z0, z1, mat, skip=()):
        """A box turned to face (fx, fy): half_w across that direction, half_d along it. Its
        sides are named F (front, facing fx, fy), K (back), L, R, T, B."""
        f = Vector((fx, fy, 0)).normalized()
        r = Vector((f.y, -f.x, 0))
        c = Vector((cx, cy, 0))
        p = lambda a, b, z: c + r * a + f * b + Vector((0, 0, z))
        w, d = half_w, half_d
        if 'T' not in skip: self.quad(p(-w, -d, z1), p(w, -d, z1), p(w, d, z1), p(-w, d, z1), mat)
        if 'B' not in skip: self.quad(p(-w, d, z0), p(w, d, z0), p(w, -d, z0), p(-w, -d, z0), mat)
        if 'F' not in skip: self.quad(p(w, d, z0), p(-w, d, z0), p(-w, d, z1), p(w, d, z1), mat)
        if 'K' not in skip: self.quad(p(-w, -d, z0), p(w, -d, z0), p(w, -d, z1), p(-w, -d, z1), mat)
        if 'R' not in skip: self.quad(p(w, -d, z0), p(w, d, z0), p(w, d, z1), p(w, -d, z1), mat)
        if 'L' not in skip: self.quad(p(-w, d, z0), p(-w, -d, z0), p(-w, -d, z1), p(-w, d, z1), mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip=()):
        self.obox((x0 + x1) / 2, (y0 + y1) / 2, 0, 1, (x1 - x0) / 2, (y1 - y0) / 2, z0, z1, mat, skip)

    def cylinder(self, cx, cy, r, z0, z1, mat, sides=8, cap=0.0):
        """An upright cylinder with a low cone of `cap` metres on top."""
        ring = [(cx + r * math.cos(2 * math.pi * k / sides), cy + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
            self.poly([(*a, z1), (*b, z1), (cx, cy, z1 + cap)], mat)

    def disc(self, c, n, r, depth, mat, sides=8):
        """A round plate on a wall: centre c (3D), facing n (2D), radius r, standing out `depth`."""
        t = Vector((-n.y, n.x, 0))   # along the wall, to the left seen from outside
        nn = Vector((n.x, n.y, 0))
        ring = [c + (t * math.cos(2 * math.pi * k / sides) + Z * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)]
        front = [p + nn * depth for p in ring]
        self.poly(front, mat)
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad(a, b, front[(k + 1) % sides], front[k], mat)



M = Mesh()
RNG = random.Random(86)   # which windows stay dark at night
ZB = -3.0          # the walls' foot, under the lowest ground round the building


def v2(p):
    return Vector((p[0], p[1]))


def inset(poly, d):
    """The polygon moved `d` metres inwards (its sides kept parallel)."""
    out = []
    for i in range(len(poly)):
        a, b, c = v2(poly[i - 1]), v2(poly[i]), v2(poly[(i + 1) % len(poly)])
        n1 = Vector((b.y - a.y, a.x - b.x)).normalized()   # outward, for an anticlockwise polygon
        n2 = Vector((c.y - b.y, b.x - c.x)).normalized()
        m = (n1 + n2).normalized()
        out.append(b - m * (d / max(m.dot(n1), 0.2)))
    return out


def wall(a, b, z0, z1, mat, uv=None):
    """A wall from a to b (the outside on the right, as for an anticlockwise polygon)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat, uv)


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


def pier(c, n, w, out, z0, z1, mat, top=True):
    """An upright pier standing `out` metres proud of the wall at c."""
    p = c + n * (out / 2)
    M.obox(p.x, p.y, n.x, n.y, w / 2, out / 2, z0, z1, mat, skip=('B', 'K') if top else ('B', 'K', 'T'))


class Side:
    """One side of the building, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


# ---- the outline, and the blocks cut from it ----------------------------------------------
OUTLINE = [(-60.36, 23.33), (-60.76, 14.23), (-60.96, 10.03), (-64.66, 10.13), (-65.76, -30.07), (-48.86, -31.07),
           (-48.66, -39.57), (26.14, -44.67), (26.24, -40.07), (45.54, -41.17), (50.04, -41.37), (53.04, 6.83),
           (31.54, 7.93), (30.94, -5.07), (10.84, -4.17), (29.64, 21.93), (33.14, 19.53), (41.84, 33.33),
           (34.14, 38.73), (24.64, 26.13), (26.64, 24.43), (6.14, -4.67), (-0.86, -4.17), (0.74, 22.63),
           (-60.26, 26.93)]   # anticlockwise from the north-west corner


def south_face(x):
    """The Terrell Mall front of the tallest block: 7 m back from the outline's south side."""
    return -39.57 + (x + 48.66) * (-5.1 / 74.8) + 7.0


def clip(poly, box):
    """The polygon cut to a convex anticlockwise box (Sutherland-Hodgman)."""
    out = [v2(p) for p in poly]
    for i in range(len(box)):
        a, b = v2(box[i]), v2(box[(i + 1) % len(box)])
        e = b - a
        inside = lambda p: e.x * (p.y - a.y) - e.y * (p.x - a.x) >= -1e-9
        src, out = out, []
        for j in range(len(src)):
            p, q = src[j - 1], src[j]
            if inside(q):
                if not inside(p):
                    out.append(cross(p, q, a, b))
                out.append(q)
            elif inside(p):
                out.append(cross(p, q, a, b))
    clean = []
    for p in out:   # drop repeated and in-line corners
        if clean and (p - clean[-1]).length < 0.05:
            continue
        clean.append(p)
    if len(clean) > 1 and (clean[0] - clean[-1]).length < 0.05:
        clean.pop()
    k = 0
    while k < len(clean) and len(clean) > 3:
        a, b, c = clean[k - 1], clean[k], clean[(k + 1) % len(clean)]
        if abs((b - a).x * (c - b).y - (b - a).y * (c - b).x) < 0.02:
            clean.pop(k)
        else:
            k += 1
    return clean


def cross(p, q, a, b):
    d1, d2 = q - p, b - a
    den = d1.x * d2.y - d1.y * d2.x
    t = ((a.x - p.x) * d2.y - (a.y - p.y) * d2.x) / den
    return p + d1 * t


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def under(x0, x1, y1, line):
    """A box from far south up to a sloping line (or to y1 where line is None)."""
    if line:
        return [(x0, -90), (x1, -90), (x1, line(x1)), (x0, line(x0))]
    return rect(x0, x1, -90, y1)


def between(x0, x1, line, y1):
    return [(x0, line(x0)), (x1, line(x1)), (x1, y1), (x0, y1)]


# name, box, roof, style ('brick' or 'stone'); the roofs from the lidar survey
BLOCKS = [
    ('far_west', rect(-90, -62, -90, 90), 20.3, 'brick'),
    ('west', rect(-62, -45, -31.2, 90), 23.2, 'brick'),
    ('sw_corner', rect(-62, -45, -90, -31.2), 21.0, 'stone'),
    ('spine', rect(-45, -37, -31.2, 19), 27.2, 'brick'),
    ('north', rect(-45, 3, 19, 90), 22.7, 'brick'),
    ('core_n', rect(-37, 3, -4, 19), 30.4, 'brick'),
    ('core_s', rect(-37, 0, -17, -4), 30.4, 'brick'),
    ('tall', between(-37, 32.5, south_face, -17), 34.6, 'brick'),
    ('front_w', rect(-45, -37, -90, -31.2), 27.2, 'stone'),
    ('front', under(-37, 32.5, None, south_face), 27.2, 'stone'),
    ('court_s', rect(0, 32.5, -17, -12.5), 23.0, 'brick'),
    ('court_n', rect(0, 32.5, -12.5, -4.0), 19.6, 'brick'),
    ('east_s', rect(32.5, 90, -90, -32), 25.2, 'stone'),
    ('east', rect(32.5, 90, -32, 2.5), 27.3, 'stone'),
    ('east_link', rect(30, 32.5, -4.0, 2.5), 27.3, 'stone'),
    ('east_n', rect(30, 90, 2.5, 9), 21.0, 'stone'),
]
POLYS = [clip(OUTLINE, box) for _, box, _, _ in BLOCKS]
ROOFS = [r for _, _, r, _ in BLOCKS]
PAR = 0.6          # the parapets stand this far over the roofs
FLOORS = [1.5 + 4.2 * k for k in range(8)]   # floor levels; Terrell Mall's doors are on the fifth (18.3)
TERRELL = 18.3


def inside(p, poly):
    c = False
    for i in range(len(poly)):
        a, b = poly[i - 1], poly[i]
        if (a.y > p.y) != (b.y > p.y) and p.x < a.x + (p.y - a.y) * (b.x - a.x) / (b.y - a.y):
            c = not c
    return c


def block_at(p):
    for j, poly in enumerate(POLYS):
        if len(poly) >= 3 and inside(p, poly):
            return j
    return -1


def ground_along(side, s0, s1):
    return max(ground(*side.at(s0)), ground(*side.at(s1)), ground(*side.at((s0 + s1) / 2)))


def ribbons(side, s0, s1, z_from, roof, fins=False):
    """Long ribbon windows, floor over floor, each with a white sill; only where clear of the
    ground (which falls along many of the walls) and of the lower roof in front."""
    for F in FLOORS:
        w0, w1 = F + 1.3, F + 3.1
        if w1 > roof - 0.5 or w0 < z_from + 0.6:
            continue
        # where along the wall the window clears the ground
        n = max(2, int((s1 - s0) / 1.0))
        ok = [ground(*side.at(s0 + (s1 - s0) * k / n)) < w0 - 0.3 for k in range(n + 1)]
        runs, start = [], None
        for k, v in enumerate(ok):
            if v and start is None:
                start = k
            if (not v or k == n) and start is not None:
                end = k if v else k - 1
                if end > start:
                    runs.append((s0 + (s1 - s0) * start / n, s0 + (s1 - s0) * end / n))
                start = None
        for r0, r1 in runs:
            r0, r1 = r0 + 0.6, r1 - 0.6
            if r1 - r0 < 1.5:
                continue
            # the glass in lengths of 4 to 9 m, some left dark at night
            s = r0
            while s < r1 - 0.1:
                e = min(r1, s + RNG.uniform(4.0, 9.0))
                if r1 - e < 2.0:
                    e = r1
                wall(side.at(s, 0.04), side.at(e, 0.04), w0, w1, lit())
                s = e
            band(side.at(r0), side.at(r1), w0 - 0.18, w0, 0.12, 'cap', ends=False)
            if fins:   # a sunshade over the window
                band(side.at(r0), side.at(r1), w1 + 0.05, w1 + 0.17, 0.75, 'cap', ends=False)


def terrell_front(side, s0, s1, roof):
    """The two floors on Terrell Mall: glass between cream stone piers, a glass floor above."""
    g = TERRELL
    wall(side.at(s0), side.at(s1), ZB, roof + PAR, 'stone')
    bays = max(1, round((s1 - s0) / 6.0))
    bw = (s1 - s0) / bays
    for i in range(bays):
        a, b = side.at(s0 + i * bw + 0.45, 0.04), side.at(s0 + (i + 1) * bw - 0.45, 0.04)
        wall(a, b, g + 0.1, g + 3.6, 'door' if i % 4 == 1 else lit())
    for i in range(bays + 1):
        pier(side.at(s0 + i * bw), side.n, 0.9, 0.35, ZB, g + 4.3, 'stone')
    band(side.at(s0), side.at(s1), g + 3.9, g + 4.3, 0.3, 'stone', ends=False)
    r0, r1 = s0 + 0.5, s1 - 0.5
    s = r0
    while s < r1 - 0.1:
        e = min(r1, s + RNG.uniform(5.0, 9.0))
        if r1 - e < 2.0:
            e = r1
        wall(side.at(s, 0.04), side.at(e, 0.04), g + 5.0, g + 8.0, lit())
        s = e
    band(side.at(r0), side.at(r1), g + 4.8, g + 5.0, 0.12, 'cap', ends=False)


def coping(a, b, n, roof, mat):
    """The parapet's top and its inside face over the roof."""
    top = roof + PAR
    band(a, b, top - 0.2, top, 0.08, 'cap', ends=False)
    ai, bi = a - n * 0.3, b - n * 0.3
    wall(bi, ai, roof, top, mat)
    M.quad((*a, top), (*b, top), (*bi, top), (*ai, top), 'cap')


# ---- 1. every block's walls: the outside walls from the ground, and the steps over lower roofs --
for i, poly in enumerate(POLYS):
    if len(poly) < 3:
        continue
    name, _, roof, style = BLOCKS[i]
    mat = 'brick' if style == 'brick' else 'stone'
    M.poly([(*p, roof) for p in poly], 'roof')
    for k in range(len(poly)):
        side = Side(poly[k], poly[(k + 1) % len(poly)])
        if side.L < 0.1:
            continue
        # split the side where what stands beyond it changes
        n = max(1, int(side.L / 0.5))
        who = [block_at(side.at((j + 0.5) * side.L / n, 0.4)) for j in range(n)]
        runs, j0 = [], 0
        for j in range(1, n + 1):
            if j == n or who[j] != who[j0]:
                runs.append((j0 * side.L / n, j * side.L / n, who[j0]))
                j0 = j
        for s0, s1, j in runs:
            if j >= 0 and ROOFS[j] >= roof - 0.05:
                continue                                    # a block as tall or taller beyond
            a, b = side.at(s0), side.at(s1)
            z_from = ZB if j < 0 else ROOFS[j] - 0.1
            south = side.n.y < -0.8
            if j < 0 and style == 'stone' and south and name in ('front', 'front_w'):
                terrell_front(side, s0, s1, roof)
            else:
                wall(a, b, z_from, roof + PAR, mat)
                if j < 0:   # the concrete foot, stepping with the ground
                    m = max(1, int((s1 - s0) / 6.0))
                    for q in range(m):
                        q0, q1 = s0 + (s1 - s0) * q / m, s0 + (s1 - s0) * (q + 1) / m
                        g = ground_along(side, q0, q1)
                        wall(side.at(q0, 0.03), side.at(q1, 0.03), ZB, g + 0.5, 'base')
                ribbons(side, s0, s1, z_from, roof, fins=(south and name == 'tall'))
            coping(a, b, side.n, roof, mat)

# ---- 2. the cream stone entrances and their sunshades -------------------------------------
def entrance(side, s0, s1, out, z0, z1, glass0, glass1, fins):
    """A cream stone frame standing out from the wall, glass inside it and sunshades across."""
    a, b = side.at(s0), side.at(s1)
    A, B = side.at(s0, out), side.at(s1, out)
    wall(A, B, ZB, z1, 'stone')
    wall(a, A, ZB, z1, 'stone')
    wall(B, b, ZB, z1, 'stone')
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), 'cap')
    fr = Side(A, B)
    wall(fr.at(1.0, 0.04), fr.at(fr.L - 1.0, 0.04), z0 + 0.1, z0 + 3.4, 'door')
    wall(fr.at(1.0, 0.04), fr.at(fr.L - 1.0, 0.04), glass0, glass1, lit())
    band(fr.at(0.6), fr.at(fr.L - 0.6), z0 + 3.4, z0 + 3.9, 1.6, 'stone', ends=True)   # the canopy
    for k in range(fins):
        z = glass0 + 0.8 + k * (glass1 - glass0 - 1.0) / max(fins - 1, 1)
        band(fr.at(1.0), fr.at(fr.L - 1.0), z, z + 0.1, 0.9, 'cap', ends=False)
    for s in (1.4, fr.L - 1.4):                                     # lamps under the canopy
        c = fr.at(s, 1.0)
        M.box(c.x - 0.25, c.x + 0.25, c.y - 0.25, c.y + 0.25, z0 + 3.32, z0 + 3.4, 'lamp', skip=('T',))


south = Side((-48.66, -39.57), (26.14, -44.67))
entrance(south, 49.0, 63.0, 1.6, TERRELL, 28.8, TERRELL + 4.8, 27.6, 4)       # the main doors
east_south = Side((26.24, -40.07), (45.54, -41.17))
entrance(east_south, 6.0, 15.0, 1.2, TERRELL, 27.0, TERRELL + 4.8, 26.0, 3)   # the south-east doors

# ---- 3. the glass bridge to the stair tower over the practice fields ----------------------
BRIDGE_A = Vector((8.49, -4.4))
BRIDGE_B = Vector((28.14, 23.18))
DECK, BRIDGE_TOP = 13.8, 18.6
d = BRIDGE_B - BRIDGE_A
f = d.normalized()
mid = (BRIDGE_A + BRIDGE_B) / 2
M.obox(mid.x, mid.y, f.x, f.y, 1.95, d.length / 2, DECK, BRIDGE_TOP, 'stone', skip=('F', 'K'))
r = Vector((f.y, -f.x))
for sgn in (1, -1):   # glass along both sides
    sd = Side(BRIDGE_A + r * 1.95 * sgn, BRIDGE_B + r * 1.95 * sgn) if sgn > 0 else Side(BRIDGE_B - r * 1.95, BRIDGE_A - r * 1.95)
    s = 2.5
    while s < sd.L - 1.0:
        e = min(sd.L - 0.5, s + 6.0)
        wall(sd.at(s, 0.04), sd.at(e, 0.04), DECK + 0.9, BRIDGE_TOP - 0.7, lit())
        s = e
M.obox(mid.x, mid.y, f.x, f.y, 2.1, d.length / 2, BRIDGE_TOP, BRIDGE_TOP + 0.25, 'cap', skip=('B', 'F', 'K'))
for s in (0.45, 0.75):   # the piers down to the ground
    c = BRIDGE_A + d * s
    M.obox(c.x, c.y, f.x, f.y, 0.9, 0.5, ZB, DECK, 'stone', skip=('B', 'T'))

# The stair tower: cream stone, a tall glass slot over the stairs, a smaller top storey.
TOWER = [Vector(p) for p in ((24.64, 26.13), (33.14, 19.53), (41.84, 33.33), (34.14, 38.73))]
TOWER_ROOF, TOWER_TOP = 21.2, 24.6
for k in range(4):
    sd = Side(TOWER[k], TOWER[(k + 1) % 4])
    wall(sd.a, sd.b, ZB, TOWER_ROOF + PAR, 'stone')
    coping(sd.a, sd.b, sd.n, TOWER_ROOF, 'stone')
    m = max(1, int(sd.L / 6.0))
    for q in range(m):
        q0, q1 = sd.L * q / m, sd.L * (q + 1) / m
        g = ground_along(sd, q0, q1)
        wall(sd.at(q0, 0.03), sd.at(q1, 0.03), ZB, g + 0.5, 'base')
    if k in (2, 3):   # the slots of glass facing the fields
        c = sd.L / 2
        g = ground_along(sd, c - 1.5, c + 1.5)
        wall(sd.at(c - 1.3, 0.04), sd.at(c + 1.3, 0.04), g + 0.6, TOWER_ROOF - 1.0, lit())
        band(sd.at(c - 1.5), sd.at(c + 1.5), TOWER_ROOF - 1.0, TOWER_ROOF - 0.8, 0.2, 'cap')
M.poly([(*p, TOWER_ROOF) for p in TOWER], 'roof')
top = inset(TOWER, 2.6)
for k in range(4):
    a, b = top[k], top[(k + 1) % 4]
    wall(a, b, TOWER_ROOF, TOWER_TOP, 'stone')
    band(a, b, TOWER_TOP - 0.2, TOWER_TOP, 0.08, 'cap', ends=False)
M.poly([(*p, TOWER_TOP) for p in top], 'roof')

# ---- 4. on the roofs: the dark plant room, the mast, the smaller plant ---------------------
M.box(5.0, 17.0, -23.0, -17.4, 34.6, 38.8, 'metal_dark', skip=('B',))
M.box(4.8, 17.2, -23.2, -17.2, 38.8, 39.0, 'cap', skip=('B',))
M.cylinder(13.0, -28.0, 0.18, 34.6, 49.0, 'cap', sides=4)
for x0, x1, y0, y1, h, z in ((-26.0, -20.0, 2.0, 6.0, 1.8, 30.4), (-12.0, -8.0, 10.0, 13.0, 1.5, 30.4),
                             (-30.0, -25.0, -26.0, -22.0, 1.6, 34.6), (38.0, 43.0, -18.0, -14.0, 1.6, 27.3),
                             (-56.0, -52.0, -12.0, -8.0, 1.4, 23.2), (14.0, 18.0, -10.0, -7.0, 1.3, 19.6)):
    M.box(x0, x1, y0, y1, z, z + h, 'metal_dark', skip=('B',))

# ---- 5. into a Blender mesh: texture positions and painted light -------------------------
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
keys = list(MATS)
own_uv = {}
for pts, mat, uv in M.faces:
    vs = [bm.verts.new(p) for p in pts]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        continue
    f.material_index = keys.index(mat)
    if uv:
        for l, tc in zip(f.loops, uv):
            l[uvl].uv = tc
        own_uv[f] = True
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bm.normal_update()
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
for f in bm.faces:
    if f in own_uv:
        continue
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
HI = 20.0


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
        h = min(max((p.z - ground(p.x, p.y)) / HI, 0), 1)   # height over the ground there (it falls 18 m)
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roofs, the landing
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
