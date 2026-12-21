# Builds the fuel canopy at Sunset Mart, on Southeast Bishop Boulevard, for Pullman Live (decision
# 0161), with the store's car wash and vacuum stands, matched to street-level notes and painted in
# the storybook style.
#
# Its outline is OpenStreetMap's: about 11.5 m by 11.7 m, just north of the store and turned the
# same way. Written notes taken by hand from Street View pictures of July 2025 describe the canopy:
#   - a blue fascia with white top and bottom edges and a red strip at the end, with CHEVRON in
#     white letters (plain block letters, not the brand's own), on white columns over the pumps;
#   - a small car-wash building behind it, and a row of yellow-railed vacuum stands beside the lot.
# Where the pumps, the car wash and the vacuum stands stand is read from the aerial view, and is a
# guess, as decision 0161 says.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). Built in the store's frame and turned to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and the lights and letters that glow at night ('..._lamp').
#
# usage: python -I sunset_mart_canopy.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 916.35,994.6 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sunset_mart_canopy.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'sunset_mart_canopy'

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
MATS = {  # key: (tile, colour)
    'deck': ('flat_roof', (0.62, 0.62, 0.6)),
    'soffit': ('trim', (0.82, 0.82, 0.8)),
    'fascia_blue': ('trim', (0.02, 0.08, 0.4)),
    'fascia_white': ('trim', (0.86, 0.86, 0.84)),
    'fascia_red': ('trim', (0.55, 0.03, 0.02)),
    'column': ('trim', (0.86, 0.86, 0.84)),
    'island': ('stone', (0.55, 0.54, 0.5)),
    'pump': ('trim', (0.84, 0.84, 0.82)),
    'pump_top': ('trim', (0.03, 0.1, 0.42)),
    'screen': ('glass', (0.03, 0.05, 0.06)),
    'vacuum': ('iron', (0.5, 0.52, 0.55)),
    'vacuum_top': ('iron', (0.03, 0.1, 0.42)),
    'rail': ('iron', (0.85, 0.62, 0.02)),            # the yellow rails
    'hose': ('iron', (0.04, 0.04, 0.04)),
    'wash_wall': ('trim', (0.84, 0.83, 0.79)),
    'wash_base': ('stone', (0.5, 0.38, 0.24)),       # a tan block base, like the store's
    'wash_roof': ('flat_roof', (0.6, 0.6, 0.58)),
    'wash_inside': ('trim', (0.35, 0.36, 0.38)),
    'apron': ('stone', (0.58, 0.57, 0.53)),
    'lamp': ('lamp', (1.0, 0.97, 0.9)),
    'letters_white': ('lamp', (1.0, 1.0, 1.0)),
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


class Side:
    """One side, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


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
    '1': ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    '3': ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
    '4': ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
    '5': ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    '8': ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'],
    '9': ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '....X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..X..'],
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


# ---- 1. the frame and the outline (OpenStreetMap's) -----------------------------------------------
CU, SU = 0.523, -0.854     # the store's frame: u along the boulevard towards the store, v towards Bishop


def world(u, v):
    return u * CU - v * SU, u * SU + v * CU


def ground_l(u, v):
    return ground(*world(u, v))


HU, HV = 5.73, 5.85        # the canopy's half sizes along u and v (the outline is 11.5 m by 11.7 m)
FL = max(ground_l(u, v) for u in (-HU, HU) for v in (-HV, HV)) + 0.02
CZ = FL + 4.6              # the canopy's underside
TZ = FL + 5.7              # the top of its fascia


def face(side, out, pts, mat):
    """A flat shape on a face: pts are (s, z), anticlockwise as seen from outside."""
    M.poly([(*side.at(s, out), z) for s, z in pts], mat)


# ---- 2. the canopy: a deck on four white columns, the blue fascia with white edges and a red strip -
SIDES = [Side((-HU, -HV), (HU, -HV)), Side((HU, -HV), (HU, HV)), Side((HU, HV), (-HU, HV)), Side((-HU, HV), (-HU, -HV))]
M.poly([(-HU, -HV, TZ - 0.05), (HU, -HV, TZ - 0.05), (HU, HV, TZ - 0.05), (-HU, HV, TZ - 0.05)], 'deck')
M.poly([(-HU, HV, CZ), (HU, HV, CZ), (HU, -HV, CZ), (-HU, -HV, CZ)], 'soffit')
for side in SIDES:
    a, b = side.a, side.b
    wall(a, b, CZ, CZ + 0.14, 'fascia_white')
    wall(a, b, CZ + 0.14, TZ - 0.14, 'fascia_blue')
    wall(a, b, TZ - 0.14, TZ, 'fascia_white')
    # the inside of the fascia, above the soffit
    M.quad((*b, CZ), (*a, CZ), (*a, TZ), (*b, TZ), 'fascia_white')
    M.quad((*a, TZ), (*b, TZ), (*b, TZ - 0.05), (*a, TZ - 0.05), 'fascia_white')
    # the red strip at the end of each face
    face(side, 0.01, [(side.L - 0.9, CZ + 0.14), (side.L - 0.25, CZ + 0.14), (side.L - 0.25, TZ - 0.14), (side.L - 0.9, TZ - 0.14)], 'fascia_red')
    letters(side, side.L / 2 - 0.3, 0.02, (CZ + TZ) / 2, 'CHEVRON', 0.085, 'letters_white')
# the lights under the deck, which glow at night
for u in (-3.0, 0.0, 3.0):
    for v in (-3.4, 3.4):
        M.poly([(u - 0.5, v + 0.25, CZ - 0.02), (u + 0.5, v + 0.25, CZ - 0.02), (u + 0.5, v - 0.25, CZ - 0.02), (u - 0.5, v - 0.25, CZ - 0.02)], 'lamp')
# two pump islands along the boulevard, each with two pumps, and the white columns at their ends
for v in (-2.6, 2.6):
    M.box(-3.0, 3.0, v - 0.6, v + 0.6, FL - 1.0, FL + 0.18, 'island', skip=('B',))
    for u in (-2.6, 2.6):
        M.box(u - 0.2, u + 0.2, v - 0.2, v + 0.2, FL + 0.18, CZ, 'column', skip=('B', 'T'))
    for u in (-1.2, 1.2):
        M.box(u - 0.45, u + 0.45, v - 0.3, v + 0.3, FL + 0.18, FL + 1.5, 'pump', skip=('B',))
        M.box(u - 0.47, u + 0.47, v - 0.32, v + 0.32, FL + 1.5, FL + 1.85, 'pump_top', skip=('B',))
        for dv in (-0.31, 0.31):     # a little dark screen on each face
            p, q = (u - 0.25, v + dv), (u + 0.25, v + dv)
            if dv > 0:
                p, q = q, p
            M.quad((*p, FL + 1.05), (*q, FL + 1.05), (*q, FL + 1.35), (*p, FL + 1.35), 'screen')


# ---- 3. the row of yellow-railed vacuum stands beside the lot -------------------------------------
for k in range(3):
    u, v = -7.4 + k * 3.5, 10.2
    g = ground_l(u, v)
    M.box(u - 0.25, u + 0.25, v - 0.25, v + 0.25, g - 0.3, g + 1.2, 'vacuum', skip=('B',))
    M.box(u - 0.27, u + 0.27, v - 0.27, v + 0.27, g + 1.2, g + 1.32, 'vacuum_top', skip=('B',))
    for du in (-1.3, 1.3):    # the yellow rail arching over the bay, either side of the stand
        M.box(u + du - 0.05, u + du + 0.05, v - 0.05, v + 0.05, g - 0.3, g + 2.4, 'rail', skip=('B',))
    M.box(u - 1.35, u + 1.35, v - 0.05, v + 0.05, g + 2.4, g + 2.5, 'rail')
    M.box(u - 0.03, u + 0.03, v - 0.6, v + 0.03, g + 2.3, g + 2.4, 'hose')     # the hose hanging from the rail
    M.box(u - 0.03, u + 0.03, v - 0.63, v - 0.57, g + 0.6, g + 2.3, 'hose')


# ---- 4. the small car-wash building behind the canopy, open at both ends ---------------------------
WU, WV, WL, WW = -29.0, -7.1, 4.0, 2.2     # its centre and half sizes along u and v
g = min(ground_l(WU + du, WV + dv) for du in (-WL, WL) for dv in (-WW, WW))
WZ = g + 3.4
for v0, v1 in ((WV - WW, WV - WW + 0.2), (WV + WW - 0.2, WV + WW)):     # its long walls
    M.box(WU - WL, WU + WL, v0, v1, g - 1.0, WZ, 'wash_wall', skip=('B', 'T'))
    M.box(WU - WL - 0.03, WU + WL + 0.03, v0 - 0.03, v1 + 0.03, g - 1.0, g + 0.5, 'wash_base', skip=('B', 'T'))
for su in (WU - WL, WU + WL):                                              # a lintel over each open end
    M.box(su - 0.1, su + 0.1, WV - WW, WV + WW, WZ - 0.7, WZ, 'wash_wall', skip=('T',))
for side in (Side((WU - WL, WV - WW), (WU + WL, WV - WW)), Side((WU + WL, WV + WW), (WU - WL, WV + WW))):
    band(side.a, side.b, WZ - 0.6, WZ - 0.4, 0.02, 'fascia_blue', ends=False)
M.poly([(WU - WL - 0.2, WV - WW - 0.2, WZ), (WU + WL + 0.2, WV - WW - 0.2, WZ),
        (WU + WL + 0.2, WV + WW + 0.2, WZ), (WU - WL - 0.2, WV + WW + 0.2, WZ)], 'wash_roof')
M.poly([(WU - WL - 0.2, WV + WW + 0.2, WZ - 0.02), (WU + WL + 0.2, WV + WW + 0.2, WZ - 0.02),
        (WU + WL + 0.2, WV - WW - 0.2, WZ - 0.02), (WU - WL - 0.2, WV - WW - 0.2, WZ - 0.02)], 'wash_inside')
M.poly([(WU - WL - 1.5, WV - WW - 0.4, g + 0.02), (WU + WL + 1.5, WV - WW - 0.4, g + 0.02),
        (WU + WL + 1.5, WV + WW + 0.4, g + 0.02), (WU - WL - 1.5, WV + WW + 0.4, g + 0.02)], 'apron')


# ---- 5. into a Blender mesh, turned to the map: texture positions and painted light --------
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
