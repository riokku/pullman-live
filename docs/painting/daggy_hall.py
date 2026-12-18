# Builds Daggy Hall for Pullman Live, remade from photos (decision 0118): its true shape, painted in
# the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, its roofs from the
# aerial view, and its look from WSU's photo of it. It is the home of WSU's theatre and dance, on the
# hillside on the west of campus: a cluster of orange-red brick blocks stepping up the slope round
# the tall, flat-topped stage tower of its theatre:
#   - low hipped and lean-to roofs of dark grey shingles on deep eaves, with wooden soffits and
#     rafter ends showing under them, as in the photo;
#   - a cream concrete band round the blocks two floors under the eaves, and cream concrete piers
#     with tall slots of glass between them below it;
#   - rows of plain dark windows above the band, glass doors on the east, and lamps.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The hall is built square in its own
# frame and turned 2.8 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I daggy_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Daggy Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/daggy_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'daggy_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 2.8 degrees ------------
TURN = math.radians(2.8)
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
    'brick': ('brick', (0.42, 0.13, 0.065)),          # the orange-red brick
    'concrete': ('stone', (0.62, 0.58, 0.5)),         # the cream concrete band, piers and copings
    'shingle': ('slate', (0.13, 0.135, 0.14)),        # the dark grey shingle roofs
    'fascia': ('trim', (0.2, 0.13, 0.09)),            # the dark brown edge of the eaves
    'soffit': ('wood', (0.36, 0.2, 0.11)),            # the wooden underside of the eaves and the rafter ends
    'roof': ('flat_roof', (0.17, 0.17, 0.18)),        # the stage tower's flat roof
    'plant': ('flat_roof', (0.45, 0.46, 0.47)),       # units on the stage tower's roof
    'frame': ('iron', (0.12, 0.1, 0.09)),             # dark bronze window and door frames, lamp posts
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
# ---- 1. the plan: overlapping blocks, each with its own roof (heights from the lidar survey) ------------
# Each block is a convex outline in the hall's own frame (anticlockwise). Its roof is the lowest of its
# slopes: each sloped side rises inwards from its eave at its pitch, and a flat top caps the slopes, so
# blocks that overlap meet in real valleys. A side with no slope is a gable (if it has a verge) or meets a
# taller block (if it has none).
OUT = 1.6        # how far the eaves stand out
VERGE = 0.35     # how far a gable's roof stands out
BAND_DROP = 7.6  # the concrete band, this far under a block's eaves
BAY = 3.3        # the windows' spacing


class Block:
    def __init__(self, name, poly, slopes, cap, over=None, band=None, kind='hall'):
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
        self.band = band if band is not None else (min(p[2] for p in self.planes) - BAND_DROP if self.planes else None)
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
    """The roof's slopes and top, the dark edge of the eaves and their wooden underside."""
    fs = blk.funcs()
    flat_mat = 'roof' if blk.kind == 'tower' else 'shingle'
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
        if len(poly) >= 3:
            M.poly([(p.x, p.y, gk.dot(p) + ck) for p in poly], flat_mat if k == 0 else 'shingle')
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
            M.quad((P0.x, P0.y, z0 - 0.28), (P1.x, P1.y, z1 - 0.28), (P1.x, P1.y, z1), (P0.x, P0.y, z0), 'fascia')
            M.quad((P1.x, P1.y, z1 - 0.28), (P0.x, P0.y, z0 - 0.28), (p0.x, p0.y, z0 - 0.28), (p1.x, p1.y, z1 - 0.28), 'soffit')
        if blk.over[i] >= OUT - 0.01 and blk.kind == 'hall':      # rafter ends under the eaves
            L = (b - a).length
            t = (b - a).normalized()
            nout = Vector((t.y, -t.x))
            for m in range(1, int(L / 2.6)):
                s = L * m / int(L / 2.6)
                w = a + t * s
                zs = blk.z(w + nout * blk.over[i]) - 0.28
                if not exposed(blk, w + nout * 0.5, zs - 0.3):
                    continue
                p0, p1 = w - t * 0.08, w + t * 0.08
                q0, q1 = p0 + nout * (blk.over[i] - 0.12), p1 + nout * (blk.over[i] - 0.12)
                zb = zs - 0.24
                M.quad((p0.x, p0.y, zb), (q0.x, q0.y, zb), (q0.x, q0.y, zs), (p0.x, p0.y, zs), 'soffit')
                M.quad((q1.x, q1.y, zb), (p1.x, p1.y, zb), (p1.x, p1.y, zs), (q1.x, q1.y, zs), 'soffit')
                M.quad((q0.x, q0.y, zb), (q1.x, q1.y, zb), (q1.x, q1.y, zs), (q0.x, q0.y, zs), 'soffit')
                M.quad((p0.x, p0.y, zb), (p1.x, p1.y, zb), (q1.x, q1.y, zb), (q0.x, q0.y, zb), 'soffit')


def exposed(blk, p, z):
    """Whether a point by blk's wall at height z is outside every other block."""
    for o in BLOCKS:
        if o is not blk and o.inside(p, 0.05) and o.z(p) > z:
            return False
    return True


# the blocks, west to east (u east, v north, in metres)
BLOCKS = [
    # the stage tower: tall, flat-topped, plain brick
    Block('stage', [(7, 13), (21, 13), (21, 40.7), (7, 40.7)], {}, 33.4, kind='tower'),
    # the north-east wing, its roof sloping away from the stage tower
    Block('north_east', [(21, 13), (35.6, 13), (40.6, 21.6), (40.8, 30.8), (31.9, 38.8), (21, 38.8)],
          {0: (22.0, 0.25), 1: (19.8, 0.25), 2: (19.8, 0.25), 3: (19.8, 0.25), 4: (22.0, 0.25)}, 25.0, band=13.4),
    Block('east_porch', [(40.5, 21.5), (45.6, 21.5), (45.6, 30.7), (40.5, 30.7)], {0: (17.0, 0.35), 1: (17.0, 0.35), 2: (17.0, 0.35)}, 19.0, band=99),
    Block('east_link', [(19.5, 6.1), (32.5, 6.1), (32.5, 13), (19.5, 13)], {0: (16.2, 0.3), 1: (16.2, 0.3)}, 17.6, band=99),
    Block('lift', [(22, 7.2), (28.5, 7.2), (28.5, 10.8), (22, 10.8)], {}, 26.6, kind='tower'),
    # the long spine running east-west through the middle
    Block('spine', [(-27.6, 6), (19.5, 6), (19.5, 13.2), (-27.6, 13.2)], {0: (18.6, 0.4), 2: (18.6, 0.4)}, 19.9,
          over={0: 0.3, 2: 0.3, 3: VERGE}, band=11.0),
    Block('west_porch', [(-33.8, -2), (-27, -2), (-27, 13.2), (-33.8, 13.2)], {0: (7.8, 0.3), 2: (7.8, 0.3), 3: (7.8, 0.3)}, 9.6, band=99),
    # the north-west wing: two lean-to roofs stepping up towards the stage tower
    Block('north_west_low', [(-27.7, 13.2), (-7, 13.2), (-7, 42.3), (-27.7, 42.3)], {3: (8.8, 0.38)}, 16.7,
          over={2: VERGE}, band=99),
    Block('north_west_high', [(-7, 13.2), (7, 13.2), (7, 42.4), (-7, 42.4)], {3: (18.8, 0.35)}, 23.2,
          over={2: VERGE}, band=11.2),
    Block('north_west_tower', [(-26, 37), (-15, 37), (-15, 42.3), (-26, 42.3)],
          {0: (21.2, 0.45), 1: (21.2, 0.45), 2: (21.2, 0.45), 3: (21.2, 0.45)}, 24.8, band=99),
    # the west aisle beside the theatre's hall
    Block('aisle', [(-26.9, -9.9), (-13, -9.9), (-13, 6), (-26.9, 6)], {3: (10.5, 0.38)}, 15.8, band=99),
    Block('aisle_south', [(-24.1, -15), (-13, -15), (-13, -9.9), (-24.1, -9.9)], {3: (11.56, 0.38)}, 15.8, band=99),
    # the theatre's hall, with its ridge running north-south
    Block('hall', [(-13, -28.9), (13.2, -28.9), (13.2, 6), (-13, 6)], {1: (17.2, 0.2), 3: (17.8, 0.2)}, 21.0,
          over={0: VERGE}, band=9.8),
    Block('east_lobby', [(13.2, -3.4), (18.4, -3.4), (18.4, 6.1), (13.2, 6.1)], {0: (13.8, 0.3), 1: (13.8, 0.3), 2: (13.8, 0.3)}, 15.0, band=99),
    # the south-west block, in the photo
    Block('south_west', [(-35.1, -42.3), (-3.3, -42.3), (-3.3, -15), (-34.3, -15), (-36.2, -17.2), (-36.6, -39.7)],
          {0: (16.2, 0.28), 1: (16.0, 0.3), 2: (16.0, 0.33), 3: (16.0, 0.3), 4: (16.0, 0.3), 5: (16.0, 0.3)}, 20.2),
    Block('south_annex', [(-15.4, -44.8), (-3.3, -44.8), (-3.3, -38), (-15.4, -38)], {0: (12.6, 0.3), 1: (12.6, 0.3), 3: (12.6, 0.3)}, 13.8, band=99),
    Block('south_east_bit', [(-4.7, -36.8), (2, -36.8), (2, -28.9), (-4.7, -28.9)], {0: (15.5, 0.3), 1: (15.5, 0.3)}, 17.3, band=99),
    Block('west_door', [(-38.6, -27), (-37.2, -27), (-37.2, -23.7), (-38.6, -23.7)], {0: (6.0, 0.3), 2: (6.0, 0.3), 3: (6.0, 0.3)}, 7.0, band=99),
]


# ---- 2. the walls: orange-red brick from the ground up to the roof, round every block ------------------------
def foot(p):
    return ground_l(p.x, p.y) - 0.6


def walls(blk):
    n = len(blk.poly)
    for i in range(n):
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        L = (b - a).length
        t = (b - a).normalized()
        nout = Vector((t.y, -t.x))
        ts = set(breaks(blk, a, b))
        k = max(1, int(math.ceil(L / 6.0)))
        ts |= {j / k for j in range(k + 1)}
        ts = sorted(ts)
        for t0, t1 in zip(ts, ts[1:]):
            if (t1 - t0) * L < 0.02:
                continue
            p0, p1 = a.lerp(b, t0), a.lerp(b, t1)
            z0, z1 = blk.z(p0), blk.z(p1)
            pm = (p0 + p1) / 2 + nout * 0.3
            if not exposed(blk, pm, max(z0, z1) + 0.1) and not exposed(blk, p0 + nout * 0.3, max(z0, z1) + 0.1) \
                    and not exposed(blk, p1 + nout * 0.3, max(z0, z1) + 0.1):
                continue
            M.quad((p0.x, p0.y, foot(p0)), (p1.x, p1.y, foot(p1)), (p1.x, p1.y, z1), (p0.x, p0.y, z0),
                   'brick')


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


def window(w, t, nout, z0, z1):
    """A plain window: a dark bronze frame and its glass."""
    pane(w, t, nout, 0.65, z0 - 0.08, z1 + 0.08, 'frame', 0.03)
    pane(w, t, nout, 0.55, z0, z1, lit(), 0.05)


def details(blk):
    """The concrete band, the piers and slots of glass under it, and rows of windows over it."""
    n = len(blk.poly)
    for i in range(n):
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        L = (b - a).length
        if L < 2.0:
            continue
        t = (b - a).normalized()
        nout = Vector((t.y, -t.x))
        nb = max(1, int(round(L / BAY)))
        zb = blk.band
        # the band, in runs where the wall shows and the ground is well below it
        run = None
        for k in range(nb + 1):
            ok = False
            if k < nb:
                w = a + t * (L * (k + 0.5) / nb)
                g = ground_l(w.x, w.y)
                ok = zb is not None and zb > g + 2.2 and zb + 0.6 < blk.z(w) and exposed(blk, w + nout * 0.4, zb + 0.6)
            if ok and run is None:
                run = k
            if not ok and run is not None:
                strip(a + t * (L * run / nb), a + t * (L * k / nb), zb, zb + 0.55, 'concrete', 0.15)
                run = None
        for k in range(nb):
            s = L * (k + 0.5) / nb
            w = a + t * s
            g = ground_l(w.x, w.y)
            top = min(blk.z(a + t * (L * k / nb)), blk.z(a + t * (L * (k + 1) / nb)))
            has_band = zb is not None and zb > g + 2.2 and zb + 0.6 < top
            # the piers and tall slots of glass under the band
            if has_band:
                if k % 2 == 0 and exposed(blk, a + t * (L * k / nb) + nout * 0.4, zb):
                    pw = a + t * (L * k / nb)
                    if k > 0:
                        p0, p1 = pw - t * 0.3, pw + t * 0.3
                        P0, P1 = p0 + nout * 0.18, p1 + nout * 0.18
                        gz = foot(pw)
                        M.quad((P0.x, P0.y, gz), (P1.x, P1.y, gz), (P1.x, P1.y, zb), (P0.x, P0.y, zb), 'concrete')
                        M.quad((p0.x, p0.y, gz), (P0.x, P0.y, gz), (P0.x, P0.y, zb), (p0.x, p0.y, zb), 'concrete')
                        M.quad((P1.x, P1.y, gz), (p1.x, p1.y, gz), (p1.x, p1.y, zb), (P1.x, P1.y, zb), 'concrete')
                s0, s1 = max(g + 0.45, zb - 4.4), zb - 0.5
                if s1 - s0 > 1.4 and exposed(blk, w + nout * 0.4, s1):
                    pane(w, t, nout, 0.5, s0 - 0.08, s1 + 0.08, 'frame', 0.03)
                    pane(w, t, nout, 0.42, s0, s1, lit(), 0.05)
                z = zb - 4.4 - 3.6     # floors further down the hill
                while z > g + 0.8:
                    if exposed(blk, w + nout * 0.4, z + 1.7):
                        window(w, t, nout, z, z + 1.7)
                    z -= 3.6
            # rows of windows over the band (or down the whole wall, where there is no band)
            rows = [top - 3.2, top - 6.6] if has_band else [top - 3.2 - 3.6 * j for j in range(4)]
            for z0 in rows:
                if z0 > g + 0.8 and z0 + 1.8 < top - 0.6 and exposed(blk, w + nout * 0.4, z0 + 1.8) \
                        and (not has_band or z0 > zb + 0.5):
                    window(w, t, nout, z0, z0 + 1.8)


def tower(blk, bands):
    """The stage tower's cream bands, its coping, and the units on its roof."""
    n = len(blk.poly)
    for i in range(n):
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        for zb in bands:
            mid = (a + b) / 2
            t = (b - a).normalized()
            if exposed(blk, mid + Vector((t.y, -t.x)) * 0.4, zb + 0.5):
                strip(a, b, zb, zb + 0.5, 'concrete', 0.12)
        t = (b - a).normalized()
        nin = Vector((-t.y, t.x))
        A, B = a - nin * 0.08, b - nin * 0.08
        ai, bi = a + nin * 0.4, b + nin * 0.4
        zt = blk.cap
        M.quad((A.x, A.y, zt - 0.3), (B.x, B.y, zt - 0.3), (B.x, B.y, zt + 0.7), (A.x, A.y, zt + 0.7), 'concrete')
        M.quad((A.x, A.y, zt + 0.7), (B.x, B.y, zt + 0.7), (bi.x, bi.y, zt + 0.7), (ai.x, ai.y, zt + 0.7), 'concrete')
        M.quad((bi.x, bi.y, zt), (ai.x, ai.y, zt), (ai.x, ai.y, zt + 0.7), (bi.x, bi.y, zt + 0.7), 'concrete')


for blk in BLOCKS:
    roof(blk)
    walls(blk)
    if blk.kind == 'tower':
        tower(blk, [18.6, 26.0] if blk.name == 'stage' else [])
    else:
        details(blk)

for u0, v0, du, dv, h in ((9.5, 17, 1.6, 1.6, 1.2), (9.5, 23, 1.6, 1.6, 1.2), (9.5, 29, 1.6, 1.6, 1.2), (9.5, 35, 1.6, 1.6, 1.2),
                          (15.5, 18, 1.6, 1.6, 1.2), (15.5, 26, 2.4, 2.0, 1.0), (15.5, 32, 1.6, 1.6, 1.2), (15.5, 37, 1.6, 1.6, 1.2)):
    M.box(u0, u0 + du, v0, v0 + dv, 33.4, 33.4 + h, 'plant', skip=('B',))


# ---- 3. glass doors on the east and west, under small concrete canopies -----------------------------------------
def door(blk, i, s, width=2.4):
    a, b = blk.poly[i], blk.poly[(i + 1) % len(blk.poly)]
    t = (b - a).normalized()
    nout = Vector((t.y, -t.x))
    w = a + t * s
    g = ground_l(w.x, w.y)
    pane(w, t, nout, width / 2 + 0.3, g - 0.3, g + 3.3, 'concrete', 0.06)
    pane(w, t, nout, width / 2 + 0.1, g, g + 3.0, 'frame', 0.08)
    pane(w, t, nout, width / 2, g + 0.05, g + 2.3, 'glass', 0.1)
    pane(w, t, nout, width / 2, g + 2.42, g + 2.92, 'glass', 0.1)
    p0, p1 = w - t * (width / 2 + 0.9), w + t * (width / 2 + 0.9)
    strip(p0, p1, g + 3.3, g + 3.6, 'concrete', 1.6)


BY = {b.name: b for b in BLOCKS}
door(BY['east_lobby'], 1, 4.75)
door(BY['east_porch'], 1, 4.6)
door(BY['west_porch'], 3, 7.6)
door(BY['west_door'], 3, 1.65, 2.0)

# ---- 4. lamps on the walks round the hall ---------------------------------------------------------------------
for p in ((-42.0, -31.0), (-38.0, 2.0), (17.0, -12.0), (24.0, 0.5), (48.0, 18.0), (-20.0, -48.0)):
    g = ground_l(*p)
    M.box(p[0] - 0.08, p[0] + 0.08, p[1] - 0.08, p[1] + 0.08, g - 0.3, g + 3.6, 'frame', skip=('B',))
    M.box(p[0] - 0.2, p[0] + 0.2, p[1] - 0.2, p[1] + 0.2, g + 3.6, g + 3.7, 'frame', skip=('B',))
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
