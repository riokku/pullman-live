# Builds the Jordan Schnitzer Museum of Art for Pullman Live, remade from photos (decision 0100):
# its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos. It stands where the ground falls about 5 m from the plaza on its north-west side to
# the trees on its south-east side:
#   - the gallery, a tall box clad in shiny red and orange glass panels, floating on a dark glass
#     ground floor set back under it;
#   - the lower entrance block west of it, clad in dark grey panels, with glass garage-style doors
#     facing the plaza, a pale grey frame round the front doors and JORDAN SCHNITZER MUSEUM OF
#     ART | WSU in dark letters standing on its roof edge.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). It is built straight in the map's
# frame on the outline, which is turned about 9 degrees.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and windows that glow at night. No picture of its own.
#
# usage: python -I jordan_schnitzer_museum.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Jordan Schnitzer Museum of Art" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/jordan_schnitzer_museum.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'jordan_schnitzer_museum'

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
    'skin1': ('trim', (0.86, 0.26, 0.05)),            # the box's glass panels: orange
    'skin2': ('trim', (0.72, 0.13, 0.04)),            # red-orange
    'skin3': ('trim', (0.56, 0.055, 0.04)),           # red
    'skin4': ('trim', (0.4, 0.035, 0.06)),            # deep red, where the panels catch the sky
    'joint': ('trim', (0.07, 0.03, 0.03)),            # the dark lines between the panels
    'panel': ('siding', (0.07, 0.07, 0.075)),         # the entrance block's dark grey panels
    'portal': ('trim', (0.5, 0.5, 0.5)),              # the pale grey frame round the front doors
    'frame': ('iron', (0.05, 0.05, 0.055)),           # the dark window and door frames
    'flat': ('flat_roof', (0.62, 0.62, 0.6)),         # the pale flat roofs
    'cap': ('trim', (0.3, 0.06, 0.04)),               # the box's capping
    'kit': ('iron', (0.42, 0.42, 0.42)),              # the ducts and boxes on the roof
    'letters': ('trim', (0.04, 0.04, 0.045)),         # the dark letters on the roof edge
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
# ---- 1. the outline (OpenStreetMap's, anticlockwise) and the heights ----------------------
OUT = [(-22.07, 3.0), (-19.87, -10.3), (-2.27, -7.4), (-1.67, -11.0), (28.53, -6.1), (25.03, 15.3), (-4.17, 10.5), (-3.47, 6.0)]
BOX = [OUT[3], OUT[4], OUT[5], OUT[6]]          # the gallery: its south-west, south-east, north-east and north-west corners
ENT = [OUT[0], OUT[1], OUT[2], OUT[7]]          # the entrance block west of it
BZ = 2.8          # the box's underside, where it floats over its ground floor
TOPS = 13.8       # the top of its glass skin, from the lidar survey
ROOF = 12.4       # its roof, behind the skin
SET = 0.9         # how far the ground floor is set back under it
ET = 10.15        # the entrance block's parapet
EROOF = 9.8       # its roof
ROWS = 4          # rows of glass panels on the box


def inset(poly, d):
    """The polygon with every side moved d metres inwards (an anticlockwise polygon)."""
    n = len(poly)
    lines = []
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        t = (b - a).normalized()
        left = Vector((-t.y, t.x))
        lines.append((a + left * d, t))
    pts = []
    for i in range(n):
        (p, u), (q, v) = lines[i - 1], lines[i]
        den = u.x * v.y - u.y * v.x
        k = ((q.x - p.x) * v.y - (q.y - p.y) * v.x) / den
        pts.append(p + u * k)
    return pts


def skin_mat(face, s, z):
    """Which of the four glass tones a panel takes: orange high up, crimson low down, in soft drifts."""
    h = (z - BZ) / (TOPS - BZ)
    k = 0.05 + h * 0.6 + 0.2 * math.sin(s * 0.11 + face * 1.3) + 0.06 * math.sin(s * 0.37 + face)
    k = min(max(1 - k, 0), 0.999)
    return 'skin%d' % (1 + int(k * 4))


# ---- 2. the gallery box --------------------------------------------------------------------
WEST_S = (Vector(OUT[6]) - Vector(OUT[7])).length, (Vector(OUT[6]) - Vector(OUT[2])).length   # where the entrance block meets its west side
for f in range(4):
    sd = Side(BOX[f], BOX[(f + 1) % 4])
    nc = max(2, round(sd.L / 2.4))
    w = sd.L / nc
    rh = (TOPS - BZ) / ROWS
    for c in range(nc):
        s0, s1 = c * w, (c + 1) * w
        sm = (s0 + s1) / 2
        hidden = f == 3 and WEST_S[0] - 0.3 < sm < WEST_S[1] + 0.3
        foot = BZ
        for r in range(ROWS):
            z0, z1 = BZ + r * rh, BZ + (r + 1) * rh
            if r == 0:
                z0 = foot
            if hidden and z1 <= ET:
                continue
            if hidden and z0 < ET:
                z0 = ET - 0.05
            a, b = sd.at(s0), sd.at(s1)
            M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), skin_mat(f, s0 + sd.L * f, (z0 + z1) / 2))
        # the dark line down the panel's edge
        if c > 0:
            zl = ET if hidden else foot
            a, b = sd.at(s0 - 0.035, 0.03), sd.at(s0 + 0.035, 0.03)
            M.quad((*a, zl), (*b, zl), (*b, TOPS), (*a, TOPS), 'joint')
    # the dark lines across, between the rows
    for r in range(1, ROWS):
        z = BZ + r * rh
        segs = [(0, sd.L)]
        if f == 3 and z < ET:
            segs = [(0, WEST_S[0]), (WEST_S[1], sd.L)]
        for s0, s1 in segs:
            a, b = sd.at(s0, 0.03), sd.at(s1, 0.03)
            M.quad((*a, z - 0.035), (*b, z - 0.035), (*b, z + 0.035), (*a, z + 0.035), 'joint')
IN = inset(BOX, 0.3)
for f in range(4):
    a, b = Vector(BOX[f]), Vector(BOX[(f + 1) % 4])
    ai, bi = IN[f], IN[(f + 1) % 4]
    M.quad((*a, TOPS), (*b, TOPS), (*bi, TOPS), (*ai, TOPS), 'cap')
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, TOPS), (*bi, TOPS), 'skin3')
M.poly([(*p, ROOF) for p in IN], 'flat')

# the ground floor set back under the box: dark glass between dark mullions, and the box's underside
BASE = inset(BOX, SET)
for f in range(3):          # south, east and north (the entrance block stands against the west)
    a, b = Vector(BOX[f]), Vector(BOX[(f + 1) % 4])
    ai, bi = BASE[f], BASE[(f + 1) % 4]
    M.quad((*b, BZ), (*a, BZ), (*ai, BZ), (*bi, BZ), 'joint')   # the underside
    sd = Side(ai, bi)
    nc = max(2, round(sd.L / 2.4))
    w = sd.L / nc
    for c in range(nc):
        s0, s1 = c * w, (c + 1) * w
        g = min(ground(*sd.at(s0)), ground(*sd.at(s1)))
        if g > BZ - 0.4:
            continue
        a2, b2 = sd.at(s0), sd.at(s1)
        M.quad((*a2, g - 0.3), (*b2, g - 0.3), (*b2, BZ), (*a2, BZ), lit())
        m0, m1 = sd.at(s0 - 0.06, 0.04), sd.at(s0 + 0.06, 0.04)
        M.quad((*m0, g - 0.3), (*m1, g - 0.3), (*m1, BZ), (*m0, BZ), 'frame')
        t0, t1 = sd.at(s0, 0.04), sd.at(s1, 0.04)
        if BZ - g > 2.6:   # a transom where the ground floor is tall
            M.quad((*t0, g + 2.2), (*t1, g + 2.2), (*t1, g + 2.3), (*t0, g + 2.3), 'frame')

# a duct and two units on the box's roof, as in the aerial view
R = Side(BOX[0], BOX[1])
def roof_box(s, d, ln, wd, ht, z=ROOF):
    """A box on a roof, s metres along the box's south side and d metres in from it."""
    c = R.at(s, -d)
    t, n = R.t, R.n
    pts = [c - t * ln / 2 - n * wd / 2, c + t * ln / 2 - n * wd / 2, c + t * ln / 2 + n * wd / 2, c - t * ln / 2 + n * wd / 2]
    M.poly([(*p, z + ht) for p in pts], 'kit')
    for k in range(4):
        p, q = pts[k], pts[(k + 1) % 4]
        M.quad((*q, z), (*p, z), (*p, z + ht), (*q, z + ht), 'kit')
roof_box(15.5, 10.5, 14.0, 0.7, 0.6)
roof_box(4.0, 14.0, 2.2, 1.6, 1.1)
roof_box(8.5, 6.0, 1.6, 1.6, 0.9)

# ---- 3. the entrance block -----------------------------------------------------------------
NW, SW, SE, NE = (Vector(p) for p in ENT)
EIN = inset(ENT, 0.25)
for a, b in ((NW, SW), (SW, SE)):                    # panel joints on its west and south sides
    sd = Side(a, b)
    nc = max(1, round(sd.L / 1.5))
    for c in range(nc + 1):                           # panel joints
        s = c * sd.L / nc
        if 0 < c < nc:
            p, q = sd.at(s - 0.03, 0.02), sd.at(s + 0.03, 0.02)
            M.quad((*p, ZB), (*q, ZB), (*q, ET), (*p, ET), 'frame')
for a, b in ((NW, SW), (SW, SE)):
    wall(a, b, ZB, ET, 'panel')
for a, b, ai, bi in ((NE, NW, EIN[3], EIN[0]), (NW, SW, EIN[0], EIN[1]), (SW, SE, EIN[1], EIN[2])):
    M.quad((*a, ET), (*b, ET), (*bi, ET), (*ai, ET), 'frame')
    M.quad((*bi, EROOF), (*ai, EROOF), (*ai, ET), (*bi, ET), 'panel')
M.poly([(*p, EROOF) for p in EIN], 'flat')
roof_box(-14.5, 6.0, 5.0, 0.5, 0.35, EROOF)   # the vent pipes the aerial view shows on its roof
roof_box(-13.0, 9.0, 4.0, 0.5, 0.35, EROOF)

# the north front on the plaza: garage-style glass doors, the pale grey frame round the front doors
F = Side(NE, NW)
GN = ground(*F.at(F.L / 2))
DH = 3.4                     # the doors' height
BAYS = [(1.0, 3.6), (8.2, 10.8), (11.1, 13.7), (14.0, 16.6)]
PORTAL = (3.9, 7.9)
cuts = sorted(BAYS + [PORTAL])
s = 0.0
for s0, s1 in cuts + [(F.L, F.L)]:
    if s0 > s:
        wall(F.at(s), F.at(s0), ZB, ET, 'panel')
    if s1 > s0:
        wall(F.at(s0), F.at(s1), GN + DH, ET, 'panel') if (s0, s1) != PORTAL else wall(F.at(s0), F.at(s1), GN + 4.6, ET, 'panel')
        wall(F.at(s0), F.at(s1), ZB, GN, 'panel')
    s = s1
for s0, s1 in BAYS:
    a, b = F.at(s0, -0.15), F.at(s1, -0.15)
    M.quad((*a, GN), (*b, GN), (*b, GN + DH), (*a, GN + DH), lit())
    for p, q in ((F.at(s0), F.at(s0, -0.15)), (F.at(s1, -0.15), F.at(s1))):   # the reveals
        M.quad((*q, GN), (*p, GN), (*p, GN + DH), (*q, GN + DH), 'frame')
    M.quad((*F.at(s0, -0.15), GN + DH), (*F.at(s1, -0.15), GN + DH), (*F.at(s1), GN + DH), (*F.at(s0), GN + DH), 'frame')
    for k in range(5):                                # the doors' grid of dark frames
        sm = s0 + k * (s1 - s0) / 4
        p, q = F.at(sm - 0.05, -0.12), F.at(sm + 0.05, -0.12)
        M.quad((*p, GN), (*q, GN), (*q, GN + DH), (*p, GN + DH), 'frame')
    for k in range(5):
        z = GN + k * DH / 4
        p, q = F.at(s0, -0.12), F.at(s1, -0.12)
        M.quad((*p, z - 0.05), (*q, z - 0.05), (*q, z + 0.05), (*p, z + 0.05), 'frame')
# the front doors, deep inside the pale grey frame
s0, s1 = PORTAL
PD = 0.8
for sa, sb in ((s0, s0 + 0.4), (s1 - 0.4, s1)):   # the frame's two sides
    A, B = F.at(sa, PD), F.at(sb, PD)
    a, b = F.at(sa), F.at(sb)
    M.quad((*A, GN), (*B, GN), (*B, GN + 4.6), (*A, GN + 4.6), 'portal')
    M.quad((*a, GN), (*A, GN), (*A, GN + 4.6), (*a, GN + 4.6), 'portal')
    M.quad((*B, GN), (*b, GN), (*b, GN + 4.6), (*B, GN + 4.6), 'portal')
A, B = F.at(s0, PD), F.at(s1, PD)
M.quad((*A, GN + 4.0), (*B, GN + 4.0), (*B, GN + 4.6), (*A, GN + 4.6), 'portal')   # its head
M.quad((*F.at(s0), GN + 4.6), (*F.at(s1), GN + 4.6), (*B, GN + 4.6), (*A, GN + 4.6), 'portal')
M.quad((*A, GN + 4.0), (*F.at(s0 + 0.4), GN + 4.0), (*F.at(s1 - 0.4), GN + 4.0), (*B, GN + 4.0), 'portal')
for sa, sb in ((s0 + 0.4, s1 - 0.4),):
    for k, (za, zb) in enumerate(((GN, GN + 3.0), (GN + 3.0, GN + 4.0))):
        M.quad((*F.at(sa, -0.1), za), (*F.at(sb, -0.1), za), (*F.at(sb, -0.1), zb), (*F.at(sa, -0.1), zb), 'glass')
    for sm in (s0 + 0.4, (s0 + s1) / 2, s1 - 0.4):
        p, q = F.at(sm - 0.06, -0.06), F.at(sm + 0.06, -0.06)
        M.quad((*p, GN), (*q, GN), (*q, GN + 4.0), (*p, GN + 4.0), 'frame')
    p, q = F.at(sa, -0.06), F.at(sb, -0.06)
    M.quad((*p, GN + 2.95), (*q, GN + 2.95), (*q, GN + 3.05), (*p, GN + 3.05), 'frame')
    for sm in ((s0 + s1) / 2 - 0.25, (s0 + s1) / 2 + 0.25):   # the door handles
        p, q = F.at(sm - 0.03, -0.02), F.at(sm + 0.03, -0.02)
        M.quad((*p, GN + 0.8), (*q, GN + 0.8), (*q, GN + 1.9), (*p, GN + 1.9), 'portal')
    for p, q in ((F.at(sa), F.at(sa, -0.1)), (F.at(sb, -0.1), F.at(sb))):
        M.quad((*q, GN), (*p, GN), (*p, GN + 4.0), (*q, GN + 4.0), 'portal')

# the letters standing on the roof edge
FONT = {   # 5 x 7 block letters, top row first
    'J': ['..XXX', '...X.', '...X.', '...X.', '...X.', 'X..X.', '.XX..'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'Z': ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    '|': ['..X..', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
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


TEXT = 'JORDAN SCHNITZER MUSEUM OF ART | WSU'
CAPH = 0.5
U = CAPH / 7
SPACE = U * 4
total = sum((SPACE if ch == ' ' else U * 6) for ch in TEXT) - U
s = F.L / 2 - total / 2
base = ET + 0.02
for ch in TEXT:
    if ch == ' ':
        s += SPACE
        continue
    for c0, c1, r0, r1 in glyph_rects(ch):
        z0, z1 = base + (7 - r1) * U, base + (7 - r0) * U
        if ch == '|':
            z0, z1 = base - 0.08, base + CAPH + 0.08
        a, b = F.at(s + c0 * U, 0.06), F.at(s + c1 * U, 0.06)
        ai, bi = F.at(s + c0 * U, -0.02), F.at(s + c1 * U, -0.02)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'letters')       # the face
        M.quad((*bi, z0), (*ai, z0), (*ai, z1), (*bi, z1), 'letters')   # the back, seen from the roof
        M.quad((*a, z1), (*b, z1), (*bi, z1), (*ai, z1), 'letters')     # the top
    s += U * 6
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
