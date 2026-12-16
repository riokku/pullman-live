# Builds Hulbert Hall for Pullman Live, remade from photos (decision 0104): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of it. It is a six-storey block of brown precast concrete:
#   - deep brown bands round every floor, with long ribbons of windows between them, split by
#     thin dark mullions;
#   - a ground floor set back behind square columns on its south and west sides, where the
#     ground falls away;
#   - a thicker band at the top, a flat roof and a tall plant room on the roof;
#   - broad steps and low walls on its plaza, and the crimson HULBERT HALL sign by the door.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Its walls follow the outline's
# angles, so it is built straight in the map's frame.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I hulbert_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Hulbert Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/hulbert_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'hulbert_hall'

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
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'band': ('trim', (0.2, 0.125, 0.07)),             # the brown precast bands
    'band_top': ('trim', (0.17, 0.105, 0.06)),        # their undersides, a shade darker
    'frame': ('trim', (0.06, 0.055, 0.05)),           # window frames and mullions
    'column': ('stone', (0.24, 0.16, 0.1)),           # the ground floor's square columns
    'concrete': ('stone', (0.5, 0.48, 0.44)),         # steps, plaza walls and the walls' foot
    'roof': ('flat_roof', (0.55, 0.54, 0.5)),         # the flat roof
    'box': ('trim', (0.36, 0.3, 0.24)),               # the plant room on the roof
    'louvre': ('iron', (0.22, 0.2, 0.18)),            # its louvres
    'sign': ('trim', (0.31, 0.015, 0.033)),           # WSU crimson, from brand.wsu.edu
    'letters': ('trim', (0.9, 0.9, 0.88)),            # the sign's white letters
    'rail': ('iron', (0.3, 0.3, 0.3)),                # the steps' handrails
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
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
# ---- 1. the plan: OpenStreetMap's outline, anticlockwise from the south-west corner -----------
PLAN = [Vector(p) for p in ((-18.53, -14.8), (18.07, -15.4), (18.57, 14.8), (-18.13, 15.4))]
SIDES = [Side(PLAN[i], PLAN[(i + 1) % 4]) for i in range(4)]
S_SIDE, E_SIDE, N_SIDE, W_SIDE = SIDES
OPEN = (S_SIDE, W_SIDE)          # where the ground floor stands back behind columns
TOP = 19.4                       # the top band's top (the survey's roof is about 19 m)
ROOF = 19.0
G_TOP = 3.4                      # the ground floor's ceiling, under the first band
RIBBONS = [(4.8 + 3.0 * k, 6.15 + 3.0 * k) for k in range(5)]   # five floors of windows
BANDS = [(G_TOP, RIBBONS[0][0])] + [(RIBBONS[k][1], RIBBONS[k + 1][0]) for k in range(4)] + [(RIBBONS[4][1], TOP)]
OUT = 0.3                        # how far the bands stand proud of the windows
BACK = 2.2                       # how far the ground floor stands back
MULLION = 1.5


def ribbon(side, z0, z1, s0=0.0, s1=None, out=0.0):
    """A ribbon of windows from s0 to s1 along side: one strip of glass, a dark sill and head, and
    thin mullions."""
    s1 = side.L if s1 is None else s1
    n = max(1, int(round((s1 - s0) / MULLION)))
    for k in range(n):       # the glass, in short runs so some rooms can stay dark at night
        if k % 4 == 0:
            ka = k
            kb = min(n, k + 4)
            a, b = side.at(s0 + (s1 - s0) * ka / n, out), side.at(s0 + (s1 - s0) * kb / n, out)
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), lit())
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        a, b = side.at(s - 0.05, out + 0.04), side.at(s + 0.05, out + 0.04)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'frame')
    for za, zb in ((z0, z0 + 0.1), (z1 - 0.1, z1)):
        a, b = side.at(s0, out + 0.03), side.at(s1, out + 0.03)
        M.quad((*a, za), (*b, za), (*b, zb), (*a, zb), 'frame')


def proud_band(side, z0, z1):
    """A brown band standing OUT proud, wrapping round the corners."""
    t, n = side.t, side.n
    a2, b2 = side.a + n * OUT - t * OUT, side.b + n * OUT + t * OUT
    wall(a2, b2, z0, z1, 'band')
    M.quad((*a2, z1), (*b2, z1), (*side.b, z1), (*side.a, z1), 'band')
    M.quad((*side.a, z0), (*side.b, z0), (*b2, z0), (*a2, z0), 'band_top')


# ---- 2. the walls ---------------------------------------------------------------------------------
for sd in SIDES:
    for z0, z1 in BANDS:
        proud_band(sd, z0, z1)
    for z0, z1 in RIBBONS:
        ribbon(sd, z0, z1)
    # the top band's inner face and the parapet's top, round the roof
    a, b = sd.at(0, -0.35), sd.at(sd.L, -0.35)
    M.quad((*b, ROOF), (*a, ROOF), (*a, TOP), (*b, TOP), 'band')
    M.quad((*sd.at(0, OUT), TOP), (*sd.at(sd.L, OUT), TOP), (*b, TOP), (*a, TOP), 'band')

for sd in (E_SIDE, N_SIDE):
    # a solid brown wall down to the ground, with a ribbon where the ground leaves room for one
    n = max(1, int(math.ceil(sd.L / 4.0)))
    for i in range(n):
        p, q = sd.at(sd.L * i / n), sd.at(sd.L * (i + 1) / n)
        M.quad((*p, ground(*p) - 0.6), (*q, ground(*q) - 0.6), (*q, G_TOP), (*p, G_TOP), 'band')
        gm = max(ground(*p), ground(*q))
        if gm < 0.9:
            s0, s1 = sd.L * i / n + 0.3, sd.L * (i + 1) / n - 0.3
            ribbon(sd, max(gm + 0.6, 1.2), 2.7, s0, s1, out=0.02)

for sd in OPEN:
    # the glass wall standing back, the soffit over it and the columns at the old wall line
    lo = min(ground(*sd.at(sd.L * f, -BACK)) for f in (0, 0.25, 0.5, 0.75, 1)) - 0.6
    s0 = BACK if sd is S_SIDE else 0.0           # the west recess runs into the south one
    s1 = sd.L if sd is S_SIDE else sd.L - BACK
    a, b = sd.at(s0, -BACK), sd.at(s1, -BACK)
    M.quad((*a, lo), (*b, lo), (*b, G_TOP), (*a, G_TOP), 'band')
    ribbon(sd, max(0.4, ground(*sd.at(sd.L / 2, -BACK)) + 0.3), G_TOP - 0.3, s0 + 0.4, s1 - 0.4, out=-BACK + 0.02)
    M.quad((*sd.at(0, -BACK), G_TOP), (*sd.at(sd.L, -BACK), G_TOP), (*sd.b, G_TOP), (*sd.a, G_TOP), 'band_top')
    n = max(2, int(round(sd.L / 6.0)))
    for k in range(n + 1):
        s = min(max(sd.L * k / n, 0.35), sd.L - 0.35)
        c = sd.at(s, -0.35)
        g = ground(c.x, c.y)
        if g > G_TOP - 1.0:
            continue
        M.box(c.x - 0.35, c.x + 0.35, c.y - 0.35, c.y + 0.35, g - 0.4, G_TOP, 'column', skip=('T', 'B'))
# the ends of the recesses, where they meet the solid east and north walls
for p, q in ((S_SIDE.at(S_SIDE.L, -BACK), S_SIDE.b), (W_SIDE.b, W_SIDE.at(W_SIDE.L, -BACK))):
    lo = min(ground(*p), ground(*q)) - 0.6
    M.quad((*p, lo), (*q, lo), (*q, G_TOP), (*p, G_TOP), 'band')
    M.quad((*q, lo), (*p, lo), (*p, G_TOP), (*q, G_TOP), 'band')

# the doors: a darker pair in the south glass under the sign, and one in the west glass
for sd, s in ((S_SIDE, 24.0), (W_SIDE, 14.0)):
    g = ground(*sd.at(s, -BACK))
    a, b = sd.at(s - 1.0, -BACK + 0.05), sd.at(s + 1.0, -BACK + 0.05)
    M.quad((*a, g), (*b, g), (*b, g + 2.4), (*a, g + 2.4), 'door')
    c0, c1 = sd.at(s - 0.03, -BACK + 0.08), sd.at(s + 0.03, -BACK + 0.08)
    M.quad((*c0, g), (*c1, g), (*c1, g + 2.4), (*c0, g + 2.4), 'frame')
# a door on the north side, at the upper ground
g = ground(*N_SIDE.at(18.0))
a, b = N_SIDE.at(17.0, 0.02), N_SIDE.at(19.0, 0.02)
M.quad((*a, g), (*b, g), (*b, g + 2.5), (*a, g + 2.5), 'door')

# ---- 3. the roof and its plant room -----------------------------------------------------------------
M.poly([(*(p - p.normalized() * 0.5), ROOF) for p in PLAN], 'roof')
M.box(-7.5, -1.0, -9.5, 6.5, ROOF, 22.2, 'box', skip=('B',))
M.box(-7.6, -0.9, -9.6, 6.6, 22.2, 22.45, 'band', skip=('B',))
for x0, x1, y in ((-7.5, -1.0, -9.52), (-1.0, -7.5, 6.52)):
    a, b = Vector((x0, y)), Vector((x1, y))
    for k in range(4):
        z = 19.8 + k * 0.5
        M.quad((*a, z), (*b, z), (*b, z + 0.25), (*a, z + 0.25), 'louvre')
for x, y in ((8.0, -6.0), (12.0, 8.0), (-13.0, 9.0)):          # smaller units
    M.box(x - 1.0, x + 1.0, y - 0.8, y + 0.8, ROOF, ROOF + 1.2, 'box', skip=('B',))

# ---- 4. the plaza: broad steps up beside the west side, between low walls ----------------------------
XS0, XS1 = -26.0, -21.5          # the steps' west and east edges
Y0, Y1, NSTEP = -11.0, -3.0, 7
g_lo = min(ground(XS0, Y0), ground(XS1, Y0))
g_hi = max(ground(XS0, Y1), ground(XS1, Y1))
rise = max(0.12, (g_hi - g_lo) / NSTEP)
tread = (Y1 - Y0) / NSTEP
for k in range(NSTEP):
    y0 = Y0 + k * tread
    M.box(XS0, XS1, y0, Y1 + 1.5, g_lo - 0.4, g_lo + (k + 1) * rise, 'concrete', skip=('B',) if k == 0 else ('B', 'N', 'E', 'W'))
for x in (XS0 - 0.25, XS1):      # the low walls either side, their tops following the steps
    a0, a1 = x, x + 0.25
    za, zb = g_lo + 0.9, g_lo + NSTEP * rise + 0.9
    prof = [(Y0 - 0.3, g_lo - 0.4), (Y1 + 1.5, g_lo - 0.4), (Y1 + 1.5, zb), (Y0 - 0.3, za)]
    M.poly([(a1, y, z) for y, z in prof], 'concrete')                     # its east face
    M.poly([(a0, y, z) for y, z in reversed(prof)], 'concrete')           # its west face
    M.quad((a0, Y0 - 0.3, za), (a1, Y0 - 0.3, za), (a1, Y1 + 1.5, zb), (a0, Y1 + 1.5, zb), 'concrete')
    M.quad((a0, Y0 - 0.3, g_lo - 0.4), (a1, Y0 - 0.3, g_lo - 0.4), (a1, Y0 - 0.3, za), (a0, Y0 - 0.3, za), 'concrete')
rx = (XS0 + XS1) / 2              # a handrail up the middle
for y in (Y0, (Y0 + Y1) / 2, Y1):
    zt = g_lo + rise * min(NSTEP, max(1, int(round((y - Y0) / tread)) + 1)) + 0.95
    M.box(rx - 0.03, rx + 0.03, y - 0.03, y + 0.03, zt - 0.95, zt, 'rail', skip=('B', 'T'))
z_a, z_b = g_lo + rise + 0.95, g_lo + NSTEP * rise + 0.95
M.quad((rx - 0.03, Y0, z_a), (rx + 0.03, Y0, z_a), (rx + 0.03, Y1, z_b), (rx - 0.03, Y1, z_b), 'rail')
M.quad((rx + 0.03, Y0, z_a), (rx - 0.03, Y0, z_a), (rx - 0.03, Y1, z_b), (rx + 0.03, Y1, z_b), 'rail')

# ---- 5. the crimson sign by the south door, and lamps ---------------------------------------------------
FONT = {   # 5 x 7 block letters, top row first
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
}


def glyph_rects(ch):
    """The letter as rectangles (col0, col1, row0, row1), rows counted from the top."""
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


def words(face, text, mid, zc, U):
    """White block letters centred at mid along face, their middle at height zc."""
    length = len(text) * 6 * U - U
    st = mid - length / 2
    zb = zc - 3.5 * U
    for ch in text:
        for c0, c1, r0, r1 in glyph_rects(ch):
            a, b = face.at(st + c0 * U, 0.02), face.at(st + c1 * U, 0.02)
            M.quad((*a, zb + (7 - r1) * U), (*b, zb + (7 - r1) * U), (*b, zb + (7 - r0) * U), (*a, zb + (7 - r0) * U), 'letters')
        st += 6 * U


c = S_SIDE.at(27.0, 3.5)
gs = ground(c.x, c.y)
t, n = S_SIDE.t, S_SIDE.n
W2, D2, H = 0.5, 0.1, 2.1
corners = [c - t * W2 - n * D2, c + t * W2 - n * D2, c + t * W2 + n * D2, c - t * W2 + n * D2]
for i in range(4):
    p, q = corners[i], corners[(i + 1) % 4]
    M.quad((*p, gs - 0.3), (*q, gs - 0.3), (*q, gs + H), (*p, gs + H), 'sign')
M.poly([(*p, gs + H) for p in corners], 'sign')
front = Side(corners[3], corners[2])           # facing south, out from the building
back = Side(corners[1], corners[0])            # facing the building
for face in (front, back):
    words(face, 'HULBERT', face.L / 2, gs + 1.55, 0.024)
    words(face, 'HALL', face.L / 2, gs + 1.3, 0.024)
for s in (6.0, 18.0, 30.0):     # lamp posts along the south walk
    p = S_SIDE.at(s, 6.5)
    g = ground(p.x, p.y)
    M.box(p.x - 0.07, p.x + 0.07, p.y - 0.07, p.y + 0.07, g, g + 3.8, 'frame')
    M.sphere((p.x, p.y, g + 4.05), 0.24, 'lamp')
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
HI = 15.0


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
