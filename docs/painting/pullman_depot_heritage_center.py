# Builds the Pullman Depot Heritage Center for Pullman Live, remade from photos (decision 0119): its
# true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its roofs from the
# aerial view, and its look from a photo of it. It is Pullman's old Northern Pacific railway depot on
# North Grand Avenue, a long, low building of dark red brick that bends with the old line:
#   - steep red metal roofs with white eaves, the tall middle part crossed by two gables and topped
#     by tall brick chimneys;
#   - low red canopies along both long sides of the middle, on brackets, as at any railway platform;
#   - the hipped freight room at the south end, and the north wing with its gable and a station
#     name board facing North Grand Avenue;
#   - tall white-framed windows and doors on a grey stone base, and old-style lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). Each part is laid along its own line:
# the north wing turned 2.6 degrees from north and the rest 15.6 degrees, as the old line curves.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I pullman_depot_heritage_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Pullman Depot Heritage Center" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_depot_heritage_center.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'pullman_depot_heritage_center'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- built in the map's own frame (each part is laid along its own line below) -------------
TURN = 0.0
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
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.24, 0.075, 0.05)),          # the dark red brick
    'stone': ('stone', (0.5, 0.48, 0.44)),            # the grey stone base, sills and lintels
    'metal': ('trim', (0.42, 0.045, 0.04)),           # the red metal roofs
    'white': ('trim', (0.85, 0.85, 0.82)),            # the white eaves, soffits, frames and brackets
    'door': ('wood', (0.78, 0.78, 0.74)),             # the white doors
    'board': ('trim', (0.9, 0.88, 0.8)),              # the station name board
    'letters': ('iron', (0.08, 0.1, 0.09)),           # its black letters
    'iron': ('iron', (0.08, 0.08, 0.09)),             # the lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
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
# ---- 1. the plan: overlapping parts, each with its own roof (heights from the lidar survey) ------------
# Each part is a convex outline (anticlockwise). Its roof is the lowest of its slopes: each sloped side
# rises inwards from its eave at its pitch, and a flat top caps the slopes, so parts that overlap meet in
# real valleys. A side with no slope is a gable (if it has a verge) or meets a taller part (if it has none).
OUT = 0.6        # how far the eaves stand out
VERGE = 0.45     # how far a gable's roof stands out


class Block:
    def __init__(self, name, poly, slopes, cap, over=None, kind='body'):
        self.name, self.kind = name, kind
        self.poly = [Vector(p) for p in poly]
        n = len(self.poly)
        assert sum(self.poly[i].x * self.poly[(i + 1) % n].y - self.poly[(i + 1) % n].x * self.poly[i].y for i in range(n)) > 0, name
        self.planes = []                 # (inward normal, offset, eave, pitch)
        self.over = []
        for i in range(n):
            a, b = self.poly[i], self.poly[(i + 1) % n]
            t = (b - a).normalized()
            nin = Vector((-t.y, t.x))
            s = slopes.get(i)
            if s is not None:
                self.planes.append((nin, nin.dot(a), s[0], s[1]))
            o = (over or {}).get(i)
            self.over.append(o if o is not None else (OUT if s is not None else 0.0))
        self.cap = cap
        self.outer = self.offset(self.over)

    def offset(self, outs):
        n = len(self.poly)
        lines = []
        for i in range(n):
            a, b = self.poly[i], self.poly[(i + 1) % n]
            t = (b - a).normalized()
            nout = Vector((t.y, -t.x))
            lines.append((a + nout * outs[i], t))
        pts = []
        for i in range(n):
            (p1, t1), (p2, t2) = lines[i - 1], lines[i]
            den = t1.x * t2.y - t1.y * t2.x
            k = ((p2 - p1).x * t2.y - (p2 - p1).y * t2.x) / den
            pts.append(p1 + t1 * k)
        return pts

    def z(self, p):
        z = self.cap
        for nin, c, e, k in self.planes:
            z = min(z, e + k * (nin.dot(p) - c))
        return z

    def funcs(self):
        """The roof's pieces as linear functions (g, c): z = g.p + c; the flat top first."""
        fs = [(Vector((0, 0)), self.cap)]
        for nin, c, e, k in self.planes:
            fs.append((nin * k, e - k * c))
        return fs

    def inside(self, p, pad=0.0):
        n = len(self.poly)
        for i in range(n):
            a, b = self.poly[i], self.poly[(i + 1) % n]
            t = (b - a).normalized()
            if (p - a).dot(Vector((-t.y, t.x))) < pad:
                return False
        return True


def breaks(blk, a, b):
    """Where the roof over the line a..b changes slope, as fractions along it."""
    fs = blk.funcs()
    ts = {0.0, 1.0}
    for i in range(len(fs)):
        for j in range(i + 1, len(fs)):
            ga, gc = fs[i][0] - fs[j][0], fs[i][1] - fs[j][1]
            fa, fb = ga.dot(a) + gc, ga.dot(b) + gc
            if (fa < 0) != (fb < 0) and abs(fa - fb) > 1e-9:
                ts.add(fa / (fa - fb))
    return sorted(t for t in ts if 0 <= t <= 1)


def clip(poly, g, c):
    """Keep the part of a convex polygon where g.p + c <= 0."""
    out = []
    n = len(poly)
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        fp, fq = g.dot(p) + c, g.dot(q) + c
        if fp <= 0:
            out.append(p)
        if (fp < 0) != (fq < 0) and abs(fp - fq) > 1e-12:
            out.append(p + (q - p) * (fp / (fp - fq)))
    return out


def roof(blk):
    """The roof's slopes and top (a canopy's top is hidden under the wall it leans on), and the white
    edge and underside of the eaves."""
    fs = blk.funcs()
    for k, (gk, ck) in enumerate(fs):
        poly = list(blk.outer)
        for j, (gj, cj) in enumerate(fs):
            if j == k:
                continue
            g, c = gk - gj, ck - cj
            if g.length < 1e-9:
                if c > 1e-9 or (abs(c) <= 1e-9 and j < k):
                    poly = []
                    break
                continue
            poly = clip(poly, g, c)
            if len(poly) < 3:
                break
        if len(poly) >= 3 and not (k == 0 and blk.kind == 'canopy'):
            M.poly([(p.x, p.y, gk.dot(p) + ck) for p in poly], 'metal')
    n = len(blk.poly)
    for i in range(n):
        if blk.over[i] <= 0.01:
            continue
        A, B = blk.outer[i], blk.outer[(i + 1) % n]
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        ts = breaks(blk, A, B)
        for t0, t1 in zip(ts, ts[1:]):
            P0, P1 = A.lerp(B, t0), A.lerp(B, t1)
            p0, p1 = a.lerp(b, t0), a.lerp(b, t1)
            z0, z1 = blk.z(P0), blk.z(P1)
            M.quad((P0.x, P0.y, z0 - 0.28), (P1.x, P1.y, z1 - 0.28), (P1.x, P1.y, z1), (P0.x, P0.y, z0), 'white')
            M.quad((P1.x, P1.y, z1 - 0.28), (P0.x, P0.y, z0 - 0.28), (p0.x, p0.y, z0 - 0.28), (p1.x, p1.y, z1 - 0.28), 'white')


def exposed(blk, p, z):
    """Whether a point by blk's wall at height z is outside every other block."""
    for o in BLOCKS:
        if o is not blk and o.kind != 'canopy' and o.inside(p, 0.05) and o.z(p) > z:
            return False
    return True


def part(c, ang, a0, a1, c0, c1):
    """A rectangle laid along a line turned `ang` degrees west of north: from a0 to a1 along it and
    c0 to c1 across it (east positive). Its sides: 0 south, 1 east, 2 north, 3 west."""
    r = math.radians(ang)
    d, e = Vector((-math.sin(r), math.cos(r))), Vector((math.cos(r), math.sin(r)))
    c = Vector(c)
    return [tuple(c + e * x + d * y) for x, y in ((c0, a0), (c1, a0), (c1, a1), (c0, a1))]


MID_C, MID_A = (1.7, -6.0), 15.6          # the tall middle and its canopies
NORTH_C, NORTH_A = (-3.2, 18.6), 2.6      # the north wing
EAVE = 5.6                                # the middle's eaves
BLOCKS = [
    Block('middle', part(MID_C, MID_A, -11, 11, -4.7, 4.7), {1: (EAVE, 0.85), 3: (EAVE, 0.85)}, 9.7,
          over={0: VERGE, 2: VERGE}),
    Block('gable_north', part(MID_C, MID_A, 3.0, 8.0, -4.7, 4.7), {0: (EAVE, 0.9), 2: (EAVE, 0.9)}, 8.0,
          over={1: VERGE, 3: VERGE}),
    Block('gable_south', part(MID_C, MID_A, -8.5, -3.5, -4.7, 4.7), {0: (EAVE, 0.9), 2: (EAVE, 0.9)}, 8.0,
          over={1: VERGE, 3: VERGE}),
    Block('canopy_east', part(MID_C, MID_A, -11, 11, 4.7, 6.9), {1: (3.9, 0.4)}, 4.78, over={0: 0.15, 1: 0.15, 2: 0.15},
          kind='canopy'),
    Block('canopy_west', part(MID_C, MID_A, -11, 11, -6.9, -4.7), {3: (3.9, 0.4)}, 4.78, over={0: 0.15, 2: 0.15, 3: 0.15},
          kind='canopy'),
    Block('north_wing', part(NORTH_C, NORTH_A, -13.5, 8.0, -4.0, 4.0), {1: (5.0, 0.6), 3: (5.0, 0.6)}, 7.45,
          over={2: 0.6}),
    Block('freight_room', [(1.7, -28.9), (11.8, -26.4), (8.9, -15.0), (-1.1, -17.5)],
          {0: (4.8, 0.55), 1: (4.8, 0.55), 3: (4.8, 0.55)}, 7.6, over={0: 0.7, 1: 0.7, 3: 0.7}),
]


# ---- 2. the walls: dark red brick on a grey stone base, up to the roofs -----------------------------------
def foot(p):
    return ground(p.x, p.y) - 0.6


def wall_foot(blk, p):
    """The cross gables' walls start at the eaves, over the middle's own walls."""
    return EAVE - 0.3 if blk.name.startswith('gable') else foot(p)


def strip(a, b, z0, z1, mat, out):
    """A flat strip standing `out` proud of the wall from a to b: its face, top and underside."""
    t = (b - a).normalized()
    nout = Vector((t.y, -t.x))
    A, B = a + nout * out, b + nout * out
    M.quad((A.x, A.y, z0), (B.x, B.y, z0), (B.x, B.y, z1), (A.x, A.y, z1), mat)
    M.quad((A.x, A.y, z1), (B.x, B.y, z1), (b.x, b.y, z1), (a.x, a.y, z1), mat)
    M.quad((a.x, a.y, z0), (b.x, b.y, z0), (B.x, B.y, z0), (A.x, A.y, z0), mat)


def pane(w, t, nout, half, z0, z1, mat, out=0.04):
    p0, p1 = w - t * half + nout * out, w + t * half + nout * out
    M.quad((p0.x, p0.y, z0), (p1.x, p1.y, z0), (p1.x, p1.y, z1), (p0.x, p0.y, z1), mat)


def walls(blk):
    """The brick walls, the stone base, and tall white-framed windows (and doors on the east) in bays."""
    n = len(blk.poly)
    for i in range(n):
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        L = (b - a).length
        t = (b - a).normalized()
        nout = Vector((t.y, -t.x))
        ts = set(breaks(blk, a, b)) | {j / max(1, int(math.ceil(L / 6.0))) for j in range(int(math.ceil(L / 6.0)) + 1)}
        ts = sorted(ts)
        for t0, t1 in zip(ts, ts[1:]):
            if (t1 - t0) * L < 0.02:
                continue
            p0, p1 = a.lerp(b, t0), a.lerp(b, t1)
            z0, z1 = blk.z(p0), blk.z(p1)
            if not any(exposed(blk, q + nout * 0.3, 0.3) for q in (p0, (p0 + p1) / 2, p1)):
                continue
            M.quad((p0.x, p0.y, wall_foot(blk, p0)), (p1.x, p1.y, wall_foot(blk, p1)), (p1.x, p1.y, z1), (p0.x, p0.y, z0), 'brick')
        if blk.name.startswith('gable'):
            if i in (1, 3):                              # windows high in the cross gables' ends
                for s in (L / 2 - 1.0, L / 2 + 1.0):
                    w = a + t * s
                    pane(w, t, nout, 0.42, EAVE + 0.15, EAVE + 1.45, 'white', 0.03)
                    pane(w, t, nout, 0.32, EAVE + 0.25, EAVE + 1.35, lit(), 0.06)
            continue
        if not exposed(blk, (a + b) / 2 + nout * 0.3, 0.3) and not exposed(blk, a.lerp(b, 0.2) + nout * 0.3, 0.3):
            continue
        strip(a, b, foot(a), ground(*((a + b) / 2)) + 0.6, 'stone', 0.06)
        nb = int(L / 3.2)
        for k in range(nb):
            s = L * (k + 0.5) / nb
            w = a + t * s
            g = ground(w.x, w.y)
            top = blk.z(w)
            if not exposed(blk, w + nout * 0.4, 2.0) or top < g + 3.6:
                continue
            east = nout.x > 0.7 and blk.kind == 'body'
            if east and k % 3 == 1:                       # a white door with a glass top light
                pane(w, t, nout, 0.75, g + 0.05, g + 2.95, 'white', 0.03)
                pane(w, t, nout, 0.6, g + 0.1, g + 2.2, 'door', 0.06)
                pane(w, t, nout, 0.6, g + 2.32, g + 2.82, 'glass', 0.06)
            else:                                        # a tall sash window
                pane(w, t, nout, 0.62, g + 0.92, g + 3.38, 'white', 0.03)
                pane(w, t, nout, 0.5, g + 1.0, g + 3.3, lit(), 0.06)
                pane(w, t, nout, 0.5, g + 2.1, g + 2.2, 'white', 0.08)
                strip(w - t * 0.7, w + t * 0.7, g + 3.38, g + 3.6, 'stone', 0.06)


def brackets(blk, side_out):
    """Diagonal white brackets under a canopy, from its wall up to its eave."""
    a, b = (blk.poly[0], blk.poly[3]) if side_out == 1 else (blk.poly[2], blk.poly[1])
    L = (b - a).length
    t = (b - a).normalized()
    nout = Vector((t.y, -t.x))
    for k in range(1, int(L / 3.0)):
        w = a + t * (L * k / int(L / 3.0))
        zw = blk.z(w) - 0.3
        q = w + nout * 1.7
        zq = blk.z(q) - 0.3
        for dt in (-0.05, 0.05):
            p0, p1 = w + t * dt, q + t * dt
            M.quad((p0.x, p0.y, zw - 1.9), (p1.x, p1.y, zq - 0.1), (p1.x, p1.y, zq), (p0.x, p0.y, zw - 1.75), 'white')
        p0, p1, p2, p3 = w - t * 0.05, w + t * 0.05, q + t * 0.05, q - t * 0.05
        M.quad((p0.x, p0.y, zw - 1.9), (p3.x, p3.y, zq - 0.1), (p2.x, p2.y, zq - 0.1), (p1.x, p1.y, zw - 1.9), 'white')


for blk in BLOCKS:
    roof(blk)
    if blk.kind == 'body':
        walls(blk)
BY = {b.name: b for b in BLOCKS}
brackets(BY['canopy_east'], 1)
brackets(BY['canopy_west'], 3)

# ---- 3. tall brick chimneys on the middle, with corbelled tops --------------------------------------------
for x, y in ((0.2, 3.6), (2.3, -4.2), (3.6, -15.2)):
    zb = BY['middle'].z(Vector((x, y))) - 0.6
    M.box(x - 0.45, x + 0.45, y - 0.45, y + 0.45, zb, 10.6, 'brick', skip=('B',))
    M.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 10.6, 10.95, 'brick', skip=())

# ---- 4. the station name board on the north wing's gable ---------------------------------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '.XX..'],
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


def text_width(text, U):
    return sum((3 if ch == '.' else 6) * U for ch in text) - U


def letters(side, s_mid, out, z_mid, text, U, mat='letters'):
    """Block letters on a wall, centred at s_mid."""
    st_ = s_mid - text_width(text, U) / 2
    zt = z_mid + 3.5 * U
    for ch in text:
        if ch != ' ':
            for q0, q1, r0, r1 in glyph_rects(ch):
                p0, p1 = side.at(st_ + q0 * U, out), side.at(st_ + q1 * U, out)
                M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), mat)
        st_ += (3 if ch == '.' else 6) * U

nw = BY['north_wing']
a, b = nw.poly[2], nw.poly[3]
side = Side(a, b)
zc = 5.65
side_mid = side.L / 2
M.quad((*side.at(side_mid - 1.9, 0.12), zc - 0.5), (*side.at(side_mid + 1.9, 0.12), zc - 0.5),
       (*side.at(side_mid + 1.9, 0.12), zc + 0.5), (*side.at(side_mid - 1.9, 0.12), zc + 0.5), 'board')
letters(side, side_mid, 0.15, zc, 'PULLMAN', 0.08)

# ---- 5. old-style lamps along the platform --------------------------------------------------------------
for p in ((10.0, -6.0), (6.5, 8.0), (-11.0, -12.0), (4.0, 22.0)):
    g = ground(*p)
    M.box(p[0] - 0.1, p[0] + 0.1, p[1] - 0.1, p[1] + 0.1, g - 0.3, g + 3.6, 'iron', skip=('B',))
    M.box(p[0] - 0.2, p[0] + 0.2, p[1] - 0.2, p[1] + 0.2, g + 3.6, g + 3.7, 'iron', skip=('B',))
    M.sphere((p[0], p[1], g + 4.0), 0.26, 'lamp')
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
HI = 16.0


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
