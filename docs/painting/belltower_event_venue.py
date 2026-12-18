# Builds the BellTower Event Venue for Pullman Live, remade from photos (decision 0120): its true shape,
# painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from a
# photo of it. It is the old stone church on SE Spring Street, built of tan rough stone in the
# Gothic style:
#   - a square bell tower with arched windows and a crenellated top at the south-west corner, and a
#     smaller crenellated tower at the other end of the south front;
#   - the west wing's steep south gable with its rose window, the long nave crossing it, a gable on
#     the nave's south side, and a many-sided bay with its own hipped roof, all under dark grey
#     shingles, with stone copings along the gables;
#   - a dark stone base storey where the ground falls away to the west, white-framed windows (arched
#     on the main floors), and a flat-roofed porch along the nave's south side.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The church is built square in its own
# frame and turned 5 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I belltower_event_venue.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "BellTower Event Venue" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/belltower_event_venue.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'belltower_event_venue'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


# ---- the hall's own frame: u along (east), v across (north), turned 5 degrees ------------
TURN = math.radians(5.0)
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
    'stone': ('stone', (0.33, 0.27, 0.2)),            # the brown-grey rough stone walls
    'base': ('stone', (0.17, 0.16, 0.15)),            # the dark stone base
    'dress': ('trim', (0.55, 0.47, 0.36)),            # dressed stone: copings, sills and the rose window's ring
    'shingle': ('slate', (0.13, 0.125, 0.13)),        # the dark grey shingle roofs
    'white': ('trim', (0.85, 0.85, 0.82)),            # white window frames and tracery
    'door': ('wood', (0.34, 0.13, 0.08)),             # the wooden doors
    'rail': ('iron', (0.08, 0.08, 0.09)),             # railings and lamp posts
    'terrace': ('stone', (0.5, 0.48, 0.45)),          # the concrete terrace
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
OUT = 0.5        # how far the eaves stand out
VERGE = 0.0      # gables end in stone parapets, flush with the wall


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
    """The roof's shingled slopes and top, and the dark edge and underside of its eaves."""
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
        if len(poly) >= 3:
            M.poly([(p.x, p.y, gk.dot(p) + ck) for p in poly], 'shingle')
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
            M.quad((P0.x, P0.y, z0 - 0.25), (P1.x, P1.y, z1 - 0.25), (P1.x, P1.y, z1), (P0.x, P0.y, z0), 'base')
            M.quad((P1.x, P1.y, z1 - 0.25), (P0.x, P0.y, z0 - 0.25), (p0.x, p0.y, z0 - 0.25), (p1.x, p1.y, z1 - 0.25), 'base')


def exposed(blk, p, z):
    """Whether a point by blk's wall at height z is outside every other block."""
    for o in BLOCKS:
        if o is not blk and o.inside(p, 0.05) and o.z(p) > z:
            return False
    return True


def owner_earlier(blk, p):
    """Whether a point just inside blk's wall is inside a block listed before it (which builds that wall)."""
    for o in BLOCKS:
        if o is blk:
            return False
        if o.inside(p, 0.05):
            return True
    return False


def crossings(o, a, b):
    """Where the line a..b crosses o's outline, as fractions along it."""
    out = set()
    n = len(o.poly)
    d = b - a
    for i in range(n):
        p, q = o.poly[i], o.poly[(i + 1) % n]
        e = q - p
        den = d.x * e.y - d.y * e.x
        if abs(den) < 1e-9:
            continue
        s = ((p - a).x * e.y - (p - a).y * e.x) / den
        r = ((p - a).x * d.y - (p - a).y * d.x) / den
        if 0 < s < 1 and -1e-6 <= r <= 1 + 1e-6:
            out.add(s)
    return out


def cover(blk, q, qm):
    """The highest roof of another block over a point just outside blk's wall (-99 if none)."""
    zs = [o.z(q) for o in BLOCKS if o is not blk and o.inside(qm, 0.05)]
    return max(zs) if zs else -99.0


def top_at(p_in, p):
    """The wall's top at p: the highest roof over the point just inside it."""
    return max(o.z(p) for o in BLOCKS if o.inside(p_in, -0.01))


# ---- 2. the walls: tan rough stone on a dark stone base, white-framed windows, stone copings ----------------
BASE_Z = 3.6     # the main floor: the dark base storey shows below it where the ground falls away
PAR = 0.4        # how far the gables' stone parapets stand above the roof


def foot(p):
    return ground_l(p.x, p.y) - 0.6


def base_top(p):
    return max(BASE_Z, ground_l(p.x, p.y) + 1.0)


def strip(a, b, z0a, z1a, z0b, z1b, mat, out):
    """A flat strip standing `out` proud of the wall from a to b (heights at each end): its face and top."""
    t = (b - a).normalized()
    nout = Vector((t.y, -t.x))
    A, B = a + nout * out, b + nout * out
    M.quad((A.x, A.y, z0a), (B.x, B.y, z0b), (B.x, B.y, z1b), (A.x, A.y, z1a), mat)
    M.quad((A.x, A.y, z1a), (B.x, B.y, z1b), (b.x, b.y, z1b), (a.x, a.y, z1a), mat)


def window(side, s, half, z0, z1, mat=None, out=0.0, arch=True, mullion=True):
    """A white-framed window, round-headed unless arch is False, with a white mullion."""
    mat = mat or lit()
    if arch:
        arched(side, s - half - 0.1, s + half + 0.1, z0 - 0.1, z1 + 0.1, out + 0.03, 'white')
        arched(side, s - half, s + half, z0, z1, out + 0.06, mat)
    else:
        a, b = side.at(s - half - 0.1, out + 0.03), side.at(s + half + 0.1, out + 0.03)
        M.quad((*a, z0 - 0.1), (*b, z0 - 0.1), (*b, z1 + 0.1), (*a, z1 + 0.1), 'white')
        a, b = side.at(s - half, out + 0.06), side.at(s + half, out + 0.06)
        M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
    if mullion:
        zt = z1 - (half if arch else 0)
        a, b = side.at(s - 0.05, out + 0.08), side.at(s + 0.05, out + 0.08)
        M.quad((*a, z0), (*b, z0), (*b, zt), (*a, zt), 'white')
    a, b = side.at(s - half - 0.18, out + 0.1), side.at(s + half + 0.18, out + 0.1)   # a stone sill
    M.quad((*a, z0 - 0.22), (*b, z0 - 0.22), (*b, z0 - 0.1), (*a, z0 - 0.1), 'dress')


def door(side, s, half, z0, z1, out=0.0):
    arched(side, s - half - 0.14, s + half + 0.14, z0, z1 + 0.14, out + 0.03, 'white')
    arched(side, s - half, s + half, z0, z1, out + 0.07, 'door')


def walls(blk, special=None):
    n = len(blk.poly)
    for i in range(n):
        a, b = blk.poly[i], blk.poly[(i + 1) % n]
        side = Side(a, b)
        L, t, nout = side.L, side.t, side.n
        gable = blk.over[i] <= 0.01 and not any(abs(nin.dot(a) - c) < 1e-6 and abs(nin.dot(b) - c) < 1e-6
                                                for nin, c, e, k in blk.planes)
        steps = max(1, int(math.ceil(L / 3.0)))
        ts = set(breaks(blk, a, b)) | {j / steps for j in range(steps + 1)}
        for o in BLOCKS:   # where other blocks begin and end along this wall, and where their roofs turn
            if o is blk:
                continue
            ts |= set(breaks(o, a + nout * 0.3, b + nout * 0.3)) | crossings(o, a, b)
        ts = sorted(ts)
        drawn = []
        for t0, t1 in zip(ts, ts[1:]):
            if (t1 - t0) * L < 0.02:
                continue
            p0, p1 = a.lerp(b, t0), a.lerp(b, t1)
            pm = (p0 + p1) / 2
            if owner_earlier(blk, pm - nout * 0.3):
                continue
            z0, z1 = top_at(pm - nout * 0.3, p0), top_at(pm - nout * 0.3, p1)
            c0, c1 = cover(blk, p0 + nout * 0.3, pm + nout * 0.3), cover(blk, p1 + nout * 0.3, pm + nout * 0.3)
            if c0 >= z0 - 0.05 and c1 >= z1 - 0.05:
                continue
            own0, own1 = blk.z(p0), blk.z(p1)
            par = gable and own0 >= z0 - 1e-6 and own1 >= z1 - 1e-6
            if par:
                z0 += PAR
                z1 += PAR
            open_ = c0 < -50 and c1 < -50
            b0, b1 = max(foot(p0), min(c0, z0)), max(foot(p1), min(c1, z1))
            M.quad((p0.x, p0.y, b0), (p1.x, p1.y, b1), (p1.x, p1.y, z1), (p0.x, p0.y, z0), 'stone')
            if open_:
                strip(p0, p1, foot(p0), base_top(p0), foot(p1), base_top(p1), 'base', 0.05)
                strip(p0, p1, base_top(p0), base_top(p0) + 0.14, base_top(p1), base_top(p1) + 0.14, 'dress', 0.09)
            if par:   # the coping: its top and its face towards the roof
                q0, q1 = p0 - nout * 0.45, p1 - nout * 0.45
                M.quad((p0.x, p0.y, z0), (p1.x, p1.y, z1), (q1.x, q1.y, z1), (q0.x, q0.y, z0), 'dress')
                M.quad((q0.x, q0.y, z0), (q1.x, q1.y, z1), (q1.x, q1.y, z1 - PAR - 0.05), (q0.x, q0.y, z0 - PAR - 0.05), 'stone')
            if not open_:
                continue
            drawn.append((t0 * L, t1 * L))
        if not drawn:
            continue
        if special and (blk.name, i) in special:
            special[(blk.name, i)](side)
            continue
        nb = int(L / 3.1)
        for k in range(nb):
            s = L * (k + 0.5) / nb
            if not any(s0 + 0.8 < s < s1 - 0.8 for s0, s1 in drawn):
                continue
            w = side.at(s)
            if not exposed(blk, w + nout * 0.4, 6.0) or blocked(w + nout * 0.4):
                continue
            g = ground_l(w.x, w.y)
            bt = base_top(w)
            top = top_at(w - nout * 0.3, w)
            z0 = bt + 0.8
            if z0 + 2.3 < top - 0.4:
                window(side, s, 0.45, z0, z0 + 2.3)
            z0 = bt + 4.0
            if z0 + 2.0 < top - 0.3:
                window(side, s, 0.42, z0, z0 + 2.0)
            if g < bt - 2.1:   # a basement window in the dark base
                window(side, s, 0.42, g + 0.6, bt - 0.45, out=0.05, arch=False, mullion=False)


TOWERS = []   # (u0, u1, v0, v1): the towers stand in front of the walls behind them


def blocked(p):
    return any(u0 - 0.05 < p.x < u1 + 0.05 and v0 - 0.05 < p.y < v1 + 0.05 for u0, u1, v0, v1 in TOWERS)


# ---- 3. the plan: the wing, the nave crossing it, the bay, the south gable and the chancel ------------------
WING_EAVE, WING_PITCH = 8.3, 0.8
TU0, TU1, TV0, TV1, TZ = -2.4, 10.8, -2.8, -0.4, 4.4   # the raised terrace
NAVE_EAVE, NAVE_PITCH = 9.4, 0.53
BLOCKS = [
    Block('wing', [(-19.1, -13.3), (-8.1, -13.3), (-8.1, 13.3), (-19.1, 13.3)],
          {1: (WING_EAVE, WING_PITCH), 3: (WING_EAVE, WING_PITCH)}, 12.7),
    Block('south_gable', [(-3.6, -1.0), (3.4, -1.0), (3.4, 6.0), (-3.6, 6.0)],
          {1: (NAVE_EAVE, 0.95), 3: (NAVE_EAVE, 0.95)}, 12.7, over={2: 0.0}),
    Block('nave', [(-13.6, -0.4), (10.9, -0.4), (10.9, 13.3), (-13.6, 13.3)],
          {0: (NAVE_EAVE, NAVE_PITCH), 2: (NAVE_EAVE, NAVE_PITCH), 3: (12.7, WING_PITCH)}, 13.0, over={3: 0.0}),
    Block('bay', [(-8.1, -8.6), (-6.5, -8.7), (-2.4, -4.6), (-2.4, -0.4), (-8.1, -0.4)],
          {0: (8.0, 0.9), 1: (8.0, 0.9), 2: (8.0, 0.9)}, 10.2),
    Block('chancel', [(10.9, 1.9), (14.0, 1.9), (14.0, 10.9), (10.9, 10.9)],
          {0: (10.35, 0.6), 2: (10.35, 0.6)}, 13.0, over={3: 0.0}),
]
BY = {b.name: b for b in BLOCKS}

BELL = (-19.7, -15.2, -13.7, -9.4)      # the bell tower
LITTLE = (-10.6, -7.4, -13.7, -10.5)    # the little tower
TOWERS += [BELL, LITTLE]


def rose_front(side):
    """The wing's south gable: the rose window between two arched windows, three windows below it, and a
    door into the base storey."""
    sc = -12.9 - side.a.x
    g = ground_l(*side.at(sc))
    bt = base_top(side.at(sc))
    for ds in (-1.1, 0.0, 1.1):
        window(side, sc + ds, 0.38, bt + 0.8, bt + 3.0)
    door(side, sc + 1.0, 0.5, g, g + 2.3, out=0.05)
    window(side, sc - 1.0, 0.4, g + 0.6, bt - 0.45, out=0.05, arch=False, mullion=False)
    zc, r = WING_EAVE + 0.35, 1.25
    rose(side, sc, zc, r)
    for ds in (-1.8, 1.8):
        window(side, sc + ds, 0.3, zc - 1.2, zc + 0.9, mullion=False)


def rose(side, s, zc, r, segs=12):
    ring = [(*side.at(s + r * 1.12 * math.cos(2 * math.pi * k / segs), 0.04), zc + r * 1.12 * math.sin(2 * math.pi * k / segs))
            for k in range(segs)]
    M.poly(ring, 'dress')
    glass = lit()
    disk = [(*side.at(s + r * math.cos(2 * math.pi * k / segs), 0.07), zc + r * math.sin(2 * math.pi * k / segs))
            for k in range(segs)]
    M.poly(disk, glass)
    for k in range(6):   # the white tracery: spokes and a hub
        a = math.pi * k / 6
        c, sn = math.cos(a), math.sin(a)
        p0 = side.at(s - c * r, 0.09)
        p1 = side.at(s + c * r, 0.09)
        d = 0.05
        M.quad((*side.at(s - c * r + sn * d, 0.09), zc - sn * r - c * d), (*side.at(s + c * r + sn * d, 0.09), zc + sn * r - c * d),
               (*side.at(s + c * r - sn * d, 0.09), zc + sn * r + c * d), (*side.at(s - c * r - sn * d, 0.09), zc - sn * r + c * d), 'white')
    hub = [(*side.at(s + 0.32 * math.cos(2 * math.pi * k / 6), 0.1), zc + 0.32 * math.sin(2 * math.pi * k / 6)) for k in range(6)]
    M.poly(hub, 'white')


def north_gable(side):
    """The wing's north gable: two arched windows, one above them, and a round window under the apex."""
    s = side.L - 5.5
    bt = base_top(side.at(s))
    for ds in (-1.2, 1.2):
        window(side, s + ds, 0.42, bt + 0.8, bt + 3.1)
    window(side, s, 0.42, bt + 4.0, bt + 6.0)
    rose(side, s, 10.6, 0.65, segs=10)


def south_gable_face(side):
    """The nave's south gable over the terrace: a door, and a tall arched window between two shorter ones."""
    s = side.L / 2
    door(side, s, 0.7, TZ + 0.05, TZ + 2.9)
    window(side, s, 0.55, 7.6, 10.6)
    for ds in (-1.6, 1.6):
        window(side, s + ds, 0.35, 7.9, 9.9, mullion=False)


def chancel_end(side):
    s = side.L / 2
    window(side, s, 0.6, base_top(side.at(s)) + 1.0, base_top(side.at(s)) + 5.6)


def bay_face(side):
    """The bay's wide windows, three to a face where they fit."""
    n = max(1, int(side.L / 1.25))
    n = min(n, 3)
    bt = max(base_top(side.at(side.L / 2)), ground_l(*side.at(side.L / 2)) + 1.2)
    for k in range(n):
        s = side.L * (k + 0.5) / n
        if blocked(side.at(s, 0.4)):
            continue
        window(side, s, 0.34, bt + 0.6, bt + 2.7, arch=False)


SPECIAL = {('wing', 0): rose_front, ('wing', 2): north_gable, ('south_gable', 0): south_gable_face,
           ('chancel', 1): chancel_end, ('bay', 0): bay_face, ('bay', 1): bay_face, ('bay', 2): bay_face}

for blk in BLOCKS:
    roof(blk)
    walls(blk, SPECIAL)


# ---- 4. the towers: stone shafts with string courses, arched windows and crenellated tops ------------------
def tower(box, top, belfry, door_s=None):
    u0, u1, v0, v1 = box
    corners = [Vector((u0, v0)), Vector((u1, v0)), Vector((u1, v1)), Vector((u0, v1))]
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]
        side = Side(a, b)
        mid = side.at(side.L / 2)
        hidden = any(o.inside(mid + side.n * 0.3, 0.05) and o.z(mid + side.n * 0.3) > top - 0.5 for o in BLOCKS)
        if hidden:
            continue
        M.quad((*a, foot(a)), (*b, foot(b)), (*b, top), (*a, top), 'stone')
        strip(a, b, foot(a), base_top(a), foot(b), base_top(b), 'base', 0.05)
        strip(a, b, base_top(a), base_top(a) + 0.14, base_top(b), base_top(b) + 0.14, 'dress', 0.09)
        vis = not any(o.inside(mid + side.n * 0.3, 0.05) and o.z(mid + side.n * 0.3) > BASE_Z + 3 for o in BLOCKS)
        s = side.L / 2
        bt = base_top(mid)
        if vis:
            if door_s is not None and k == 0:
                door(side, s, 0.55, bt + 0.1, bt + 2.6)
            else:
                window(side, s, 0.38, bt + 0.8, bt + 2.9, mullion=False)
            window(side, s, 0.36, bt + 4.0, bt + 5.9, mullion=False)
        zb = top - 2.7
        if belfry:
            for ds in (-0.45, 0.45):
                window(side, s + ds, 0.24, zb, zb + 2.0, mat='glass_dark', mullion=False)
        else:
            window(side, s, 0.3, zb - 0.6, zb + 1.9, mullion=False)
        for z in (top - 3.2,):
            strip(a, b, z, z + 0.16, z, z + 0.16, 'dress', 0.08)
    # a corbelled band, the parapet and its merlons
    o = 0.16
    M.box(u0 - o, u1 + o, v0 - o, v1 + o, top, top + 0.45, 'stone', skip=())
    M.box(u0 - o - 0.04, u1 + o + 0.04, v0 - o - 0.04, v1 + o + 0.04, top + 0.45, top + 0.6, 'dress', skip=('B',))
    for (pa, pb) in (((u0 - o, v0 - o), (u1 + o, v0 - o)), ((u1 + o, v0 - o), (u1 + o, v1 + o)),
                     ((u1 + o, v1 + o), (u0 - o, v1 + o)), ((u0 - o, v1 + o), (u0 - o, v0 - o))):
        pa, pb = Vector(pa), Vector(pb)
        L = (pb - pa).length
        t = (pb - pa) / L
        nin = Vector((-t.y, t.x))
        for j in range(3):
            s = 0.35 + (L - 0.7) * j / 2
            c = pa + t * s + nin * 0.22
            M.box(c.x - 0.3, c.x + 0.3, c.y - 0.3, c.y + 0.3, top + 0.6, top + 1.25, 'stone', skip=('B',))


tower(BELL, 12.55, True)
tower(LITTLE, 11.0, False, door_s=True)
# a weather vane on the bell tower's south-west corner
vx, vy = BELL[0] + 0.15, BELL[2] + 0.15
M.box(vx - 0.05, vx + 0.05, vy - 0.05, vy + 0.05, 13.8, 15.4, 'rail', skip=('B',))
M.box(vx - 0.4, vx + 0.4, vy - 0.03, vy + 0.03, 14.8, 14.88, 'rail', skip=())

# ---- 5. the raised terrace along the nave's south side, with its iron railing ------------------------------
pts = [Vector((TU0, TV0)), Vector((TU1, TV0)), Vector((TU1, TV1))]
for a, b in zip(pts, pts[1:]):
    M.quad((*a, foot(a)), (*b, foot(b)), (*b, TZ), (*a, TZ), 'base')
M.quad((TU0, TV0, TZ), (TU1, TV0, TZ), (TU1, TV1, TZ), (TU0, TV1, TZ), 'terrace')
for a, b in zip(pts, pts[1:]):
    side = Side(a, b)
    for o in (0.06, -0.06):
        p0, p1 = side.at(0, -0.15 + o), side.at(side.L, -0.15 + o)
        if o < 0:
            p0, p1 = p1, p0
        M.quad((*p0, TZ + 0.85), (*p1, TZ + 0.85), (*p1, TZ + 0.95), (*p0, TZ + 0.95), 'rail')
    for j in range(int(side.L / 1.6) + 1):
        c = side.at(j * side.L / int(side.L / 1.6), -0.15)
        M.box(c.x - 0.04, c.x + 0.04, c.y - 0.04, c.y + 0.04, TZ, TZ + 0.9, 'rail', skip=('B', 'T'))
# doors from the terrace into the nave
nave_s = Side(Vector((-13.6, -0.4)), Vector((10.9, -0.4)))
for u in (5.6, 8.8):
    door(nave_s, u + 13.6, 0.6, TZ + 0.05, TZ + 2.7)

# ---- 6. chimneys and lamps -----------------------------------------------------------------------------------
for x, y, top in ((-9.6, 0.3, 13.6), (10.3, 12.4, 15.0), (-3.2, -3.4, 11.6)):
    zb = max(o.z(Vector((x, y))) for o in BLOCKS if o.inside(Vector((x, y)))) - 0.6
    M.box(x - 0.45, x + 0.45, y - 0.45, y + 0.45, zb, top, 'stone', skip=('B',))
    M.box(x - 0.58, x + 0.58, y - 0.58, y + 0.58, top, top + 0.3, 'dress', skip=())

for p in ((-1.8, -3.6), (10.0, -3.6), (-12.0, -14.6)):
    g = ground_l(*p)
    M.box(p[0] - 0.09, p[0] + 0.09, p[1] - 0.09, p[1] + 0.09, g - 0.3, g + 3.4, 'rail', skip=('B',))
    M.sphere((p[0], p[1], g + 3.75), 0.25, 'lamp')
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
