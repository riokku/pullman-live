# Builds Schweitzer Engineering Hall for Pullman Live, remade from photos (decision 0094): its true
# shape, painted in the storybook style.
#
# Drawn from WSU's photos of the new hall, which opened in 2026. The 2024 lidar survey shows only its
# building site, so its heights come from the photos. It is a two-storey engineering hall on ground
# that falls about 4 m from east to west:
#   - walls of red-orange brick with a soldier course along the top, and tall windows in bays, one
#     over the other with a dark grey panel between them;
#   - a two-storey box of tinted glass in a dark frame at the north-east corner, over a glass ground
#     floor with the front door and the hall's name in white letters on the east side;
#   - a glass stair corner at the north-west end, a dark grey base where the ground falls away, and
#     a flat roof with a screened box for the machinery.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall stands about 3.3 degrees
# off north, so it is built square in its own frame (u across, v along) and turned at the end.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours. No picture of its own.
#
# usage: python -I schweitzer_engineering_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Schweitzer Engineering Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/schweitzer_engineering_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'schweitzer_engineering_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u across (east), v along (north), turned 3.3 degrees ------------
TURN = math.radians(3.3)
CT, ST = math.cos(TURN), math.sin(TURN)


def world(u, v):
    return u * CT + v * ST, -u * ST + v * CT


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
    return ground(*world(u, v))


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour)
    'brick': ('brick', (0.45, 0.13, 0.065)),          # the red-orange brick
    'brick_top': ('brick', (0.36, 0.1, 0.055)),       # the soldier course along the top
    'panel': ('siding', (0.1, 0.11, 0.12)),           # the dark grey panels, frames and base
    'cap': ('siding', (0.32, 0.33, 0.34)),            # the grey metal copings
    'white': ('trim', (0.95, 0.95, 0.93)),            # the letters
    'roof': ('flat_roof', (0.62, 0.62, 0.6)),         # the flat roof
    'screen': ('siding', (0.42, 0.44, 0.45)),         # the machinery's screen
    'concrete': ('stone', (0.68, 0.67, 0.64)),        # the steps
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'curtain': ('glass', (0.13, 0.25, 0.29)),           # the glass box and the glass ground floor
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


def ground_along(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))





def arched(side, s0, s1, z0, z1, out, mat, steps=4):
    """A round-headed window from s0 to s1, its arch's crown at z1."""
    r = (s1 - s0) / 2
    zc = z1 - r
    pts = [(*side.at(s0, out), z0), (*side.at(s1, out), z0), (*side.at(s1, out), zc)]
    for k in range(1, steps):
        a = math.pi * k / steps
        pts.append((*side.at(s0 + r + r * math.cos(a), out), zc + r * math.sin(a)))
    pts.append((*side.at(s0, out), zc))
    M.poly(pts, mat)


def hip(u0, u1, v0, v1, eave, top, out, pitch, lift=0.0):
    """A hipped roof over the box u0..u1, v0..v1 with eaves `out` metres beyond it: its slopes,
    ridge (or flat top), cream edge and the underside of the eaves."""
    U0, U1, V0, V1 = u0 - out, u1 + out, v0 - out, v1 + out
    d = min((top - eave) / pitch, (U1 - U0) / 2 - 0.01, (V1 - V0) / 2 - 0.01)
    zt = eave + d * pitch + lift
    ze = eave + lift
    a, b, c, e = (U0, V0), (U1, V0), (U1, V1), (U0, V1)
    A, B, C, E = (U0 + d, V0 + d), (U1 - d, V0 + d), (U1 - d, V1 - d), (U0 + d, V1 - d)
    for p, q, Q, P in ((a, b, B, A), (b, c, C, B), (c, e, E, C), (e, a, A, E)):
        pts = [(*p, ze), (*q, ze), (*Q, zt), (*P, zt)]
        if (Vector(Q) - Vector(P)).length < 0.05:
            pts = pts[:3]
        M.poly(pts, 'slate')
    if (Vector(B) - Vector(A)).length > 0.05 and (Vector(E) - Vector(A)).length > 0.05:
        M.poly([(*A, zt), (*B, zt), (*C, zt), (*E, zt)], 'slate')
    zf = ze - 0.3   # the cream edge and the underside of the eaves
    for p, q in ((a, b), (b, c), (c, e), (e, a)):
        M.quad((*p, zf), (*q, zf), (*q, ze), (*p, ze), 'cream')
    M.poly([(*e, zf), (*c, zf), (*b, zf), (*a, zf)], 'cream')
    return zt
# ---- the plan (in the hall's frame) and its heights ----------------------------------------
HU, HV = 22.85, 23.6                      # half the outline across and along
OUTLINE = [(-HU, -HV), (HU, -HV), (HU, HV), (-HU, HV)]
FL = 4.2                                  # the ground floor, level with the plaza on the east side
TOP = FL + 15.0                           # the top of the brick walls
ROOF = TOP - 0.6
STORE = (FL, FL + 4.4)                    # the glass ground floor under the box
SPANDREL = (FL + 4.4, FL + 6.4)           # the dark band under the box's glass
BOX_TOP = FL + 14.2
LOWER = (FL + 0.5, FL + 3.6)              # the brick walls' windows, one over the other,
PANEL = (FL + 3.6, FL + 8.2)              # with a dark grey panel between them
UPPER = (FL + 8.2, FL + 12.8)
BOX_EAST = 16.5                           # the glass box's length along the east face
BOX_NORTH = 16.0                          # and along the north face
NAME = 'SCHWEITZER ENGINEERING HALL'
DOOR_V = 13.7                             # the front door, on the east side


def facing(pts, out, mat):
    """A face from pts, turned so that it faces `out` (a direction)."""
    p = [Vector(q) for q in pts]
    n = Vector((0.0, 0.0, 0.0))
    for a, b in zip(p, p[1:] + p[:1]):
        n += Vector((a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x))
    M.poly(p if n.dot(Vector(out)) >= 0 else list(reversed(p)), mat)


def g_at(side, s):
    return ground_l(*side.at(s))


def window(side, s, w, z0, z1, mat=None):
    """A window at s on a side: a dark frame and its glass."""
    a, b = s - w / 2, s + w / 2
    wall(side.at(a - 0.12, 0.04), side.at(b + 0.12, 0.04), z0 - 0.12, z1 + 0.12, 'panel')
    wall(side.at(a, 0.07), side.at(b, 0.07), z0, z1, mat or lit())
    for k in (1, 2):                               # its mullions
        if w > 1.5:
            pier(side, a + w * k / 3, 0.06, 0.1, z0, z1, 'panel')


def glass_wall(side, s0, s1, z0, z1, out, bay, frame_from=None):
    """A wall of tinted glass from s0 to s1 in a dark frame, with mullions about `bay` apart
    (running down to frame_from, if given)."""
    wall(side.at(s0, out), side.at(s1, out), z0, z1, 'curtain')
    m = max(1, round((s1 - s0) / bay))
    for k in range(m + 1):
        pier(side, s0 + (s1 - s0) * k / m, 0.12, out + 0.08, z0 if frame_from is None else frame_from, z1, 'panel')
    band(side.at(s0, out), side.at(s1, out), z1 - 0.12, z1, 0.06, 'panel', ends=False)


def bay(side, s, w):
    """One bay of a brick wall: a lower-level window where the ground falls away, the ground
    floor's window, a dark grey panel and the upper floor's tall window."""
    g = g_at(side, s)
    if g < FL - 3.2:
        window(side, s, w, max(g + 0.4, FL - 3.4), FL - 0.9)
    if g < LOWER[1] - 1.2:
        window(side, s, w, max(LOWER[0], g + 0.4), LOWER[1])
    wall(side.at(s - w / 2 - 0.12, 0.03), side.at(s + w / 2 + 0.12, 0.03), PANEL[0] + 0.12, PANEL[1] - 0.12, 'panel')
    window(side, s, w, *UPPER)


# ---- 1. the walls: brick over a dark grey base, the soldier course and coping, the roof ----------
sides = [Side(a, b) for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1])]
for side in sides:
    wall(side.a, side.b, ZB, FL - 0.3, 'panel')
    wall(side.a, side.b, FL - 0.3, TOP, 'brick')
    band(side.a, side.b, TOP - 1.0, TOP - 0.25, 0.04, 'brick_top', ends=False)
    band(side.a, side.b, TOP - 0.25, TOP, 0.08, 'cap', ends=False)
    wall(side.at(side.L, -0.3), side.at(0, -0.3), ROOF, TOP, 'brick')     # the parapet's back
    M.quad((*side.at(0, 0.08), TOP), (*side.at(side.L, 0.08), TOP),
           (*side.at(side.L, -0.3), TOP), (*side.at(0, -0.3), TOP), 'cap')
M.poly([(*p, ROOF) for p in OUTLINE], 'roof')
south, east, north, west = sides

# ---- 2. the glass box at the north-east corner, over the glass ground floor --------------------
for side, s0, s1 in ((east, east.L - BOX_EAST, east.L), (north, 0.0, BOX_NORTH)):
    wall(side.at(s0, 0.1), side.at(s1, 0.1), *SPANDREL, 'panel')                  # the dark band
    band(side.at(s0, 0.1), side.at(s1, 0.1), SPANDREL[1] - 0.15, SPANDREL[1], 0.05, 'panel', ends=False)
    glass_wall(side, s0, s1, SPANDREL[1], BOX_TOP, 0.1, 1.45, frame_from=SPANDREL[0])
    band(side.at(s0, 0.1), side.at(s1, 0.1), BOX_TOP - 1.9, BOX_TOP - 1.78, 0.06, 'panel', ends=False)   # the transom
# the box's ends, where it meets the brick
for side, s in ((east, east.L - BOX_EAST), (north, BOX_NORTH)):
    pier(side, s, 0.3, 0.22, SPANDREL[0], BOX_TOP, 'panel')
# the glass ground floor: under the box on the east side and round the corner
glass_wall(east, east.L - BOX_EAST - 1.5, east.L, *STORE, 0.06, 1.6)
glass_wall(north, 0.0, 6.0, *STORE, 0.06, 1.6)
# the front door: a pair of glass doors in a dark frame
ds = DOOR_V + HV
wall(east.at(ds - 1.3, 0.12), east.at(ds + 1.3, 0.12), FL, FL + 2.8, 'panel')
wall(east.at(ds - 1.15, 0.16), east.at(ds - 0.03, 0.16), FL + 0.05, FL + 2.6, 'curtain')
wall(east.at(ds + 0.03, 0.16), east.at(ds + 1.15, 0.16), FL + 0.05, FL + 2.6, 'curtain')
# the name in white letters along the top of the glass, over the door
FONT = {   # a small block font, five rows from the top
    'S': ('.XXX', 'X...', '.XX.', '...X', 'XXX.'), 'C': ('.XXX', 'X...', 'X...', 'X...', '.XXX'),
    'H': ('X..X', 'X..X', 'XXXX', 'X..X', 'X..X'), 'W': ('X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'),
    'E': ('XXXX', 'X...', 'XXX.', 'X...', 'XXXX'), 'I': ('XXX', '.X.', '.X.', '.X.', 'XXX'),
    'T': ('XXX', '.X.', '.X.', '.X.', '.X.'), 'Z': ('XXXX', '...X', '.XX.', 'X...', 'XXXX'),
    'R': ('XXX.', 'X..X', 'XXX.', 'X.X.', 'X..X'), 'N': ('X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X'),
    'G': ('.XXX', 'X...', 'X.XX', 'X..X', '.XXX'), 'A': ('.XX.', 'X..X', 'XXXX', 'X..X', 'X..X'),
    'L': ('X...', 'X...', 'X...', 'X...', 'XXXX'),
}
PX = 0.075
width = sum((len(FONT[ch][0]) + 1) if ch != ' ' else 2 for ch in NAME) - 1
zt = STORE[1] - 0.25
col = ds - width * PX / 2
for ch in NAME:
    if ch == ' ':
        col += 2 * PX
        continue
    rows = FONT[ch]
    for r, line in enumerate(rows):
        c = 0
        while c < len(line):
            if line[c] != 'X':
                c += 1
                continue
            e = c
            while e < len(line) and line[e] == 'X':
                e += 1
            wall(east.at(col + c * PX, 0.2), east.at(col + e * PX, 0.2), zt - (r + 1) * PX, zt - r * PX, 'white')
            c = e
    col += (len(rows[0]) + 1) * PX

# ---- 3. the glass stair corner at the north-west end -------------------------------------------
glass_wall(north, north.L - 2.4, north.L, FL - 0.3, TOP - 1.1, 0.06, 1.2)
glass_wall(west, 0.0, 2.4, FL - 0.3, TOP - 1.1, 0.06, 1.2)

# ---- 4. the brick walls' bays of windows ----------------------------------------------------
for s in (3.0, 8.5, 14.0, 19.5, 25.0):                     # the east side, south of the box
    bay(east, s, 2.0)
for s in (19.5, 24.5, 29.5, 34.5, 39.5):                   # the north side, along College Avenue
    bay(north, s, 1.6)
for k in range(8):                                         # the south side
    bay(south, 3.6 + 5.5 * k, 1.8)
for k in range(8):                                         # the west side, along Spokane Street
    bay(west, 5.2 + 5.6 * k, 1.8)

# ---- 5. on the roof: the screened box for the machinery -------------------------------------
M.box(-6.0, 10.0, -14.0, 0.0, ROOF, TOP + 2.8, 'screen', skip=('B',))
for u in (-2.0, 2.0, 6.0):
    M.box(u - 0.06, u + 0.06, -14.06, -14.0, ROOF, TOP + 2.6, 'panel', skip=('B', 'T', 'N'))
band(Vector((-6.0, -14.0)), Vector((10.0, -14.0)), TOP + 2.55, TOP + 2.8, 0.05, 'cap', ends=False)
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
