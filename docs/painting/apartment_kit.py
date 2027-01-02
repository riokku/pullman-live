# What the apartment buildings round Terre View Drive and Merman Drive share (decision 0342), on top of slope_kit.py:
# a building's own square frame on the map, floors given as survey heights, sided walls in upright and level bands,
# windows, balconies set into a wall or hung off it, open stairs, gables with their boards, and roof slabs.
# Not run on its own.
import shop_kit
from slope_kit import *

COUNT = [0]
SHINGLE = 2.4
_build = shop_kit.build_mesh


def build_mesh(keys, mats):
    """shop_kit's mesh, with shingles laid down from each slope's ridge: the map draws them itself (src/roofTiles.ts) and
    needs metres down from the ridge. Pieces of one slope share its ridge."""
    bm = _build(keys, mats)
    uvl = bm.loops.layers.uv.active
    slopes = {}
    for f in bm.faces:
        if mats[keys[f.material_index]][0] != 'shingle': continue
        tx = UP.cross(f.normal)
        tx = tx.normalized() if tx.length > 1e-4 else Vector((1, 0, 0))
        ty = f.normal.cross(tx).normalized()
        at = (*(round(x, 2) for x in f.normal), round(f.verts[0].co.dot(f.normal), 1))
        slopes.setdefault(at, []).append((f, tx, ty))
    for pieces in slopes.values():
        top = max(l.vert.co.dot(ty) for f, _, ty in pieces for l in f.loops)
        if pieces[0][0].normal.z < 0.3: top += 0.5          # shakes on a wall: no ridge caps along their top
        for f, tx, ty in pieces:
            for l in f.loops:
                l[uvl].uv = (l.vert.co.dot(tx) / SHINGLE + 60, 1 - (top - l.vert.co.dot(ty)) / SHINGLE)
    return bm


shop_kit.build_mesh = build_mesh


class House:
    """A building's own frame: `u` metres along its long side and `v` metres to the right of that (seen from above),
    from a corner of its walls on the map. `degrees` turns u clockwise from east."""
    def __init__(self, x, z, degrees):
        self.p = turned(x, z, degrees)
        self.along = (self.p(1, 0) - self.p(0, 0)).normalized()
        self.across = (self.p(0, 1) - self.p(0, 0)).normalized()

    def __call__(self, u, v):
        return self.p(u, v)

    def uv(self, x, y):
        d = Vector((x, y)) - self.p(0, 0)
        return d.dot(self.along), d.dot(self.across)

    def side(self, a, b):
        """A wall from a to b, its outside on the right: +u is a wall facing +v, -v one facing +u."""
        return Side(self.p(*a), self.p(*b))

    def rise(self, h):
        """A height rule of (u, v), in survey metres, as one of the model's x and y."""
        return lambda x, y: up(h(*self.uv(x, y)))

    def slab(self, ring, h, t=0.32, mat='roof', edge='fascia', under='under', inner=()):
        """A roof slab over an outline in (u, v), its top at `h(u, v)`. `inner` names edges that meet other roofs."""
        pts, top = [tuple(self.p(*q)) for q in ring], self.rise(h)
        n = len(pts)
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
        if area < 0:
            pts, inner = pts[::-1], tuple((n - 2 - i) % n for i in inner)
        spread(pts, top, mat)
        k = len(FACES)
        spread(pts, lambda x, y: top(x, y) - t, under)
        for f in FACES[k:]: f[0].reverse()
        for i, (p, q) in enumerate(zip(pts, pts[1:] + pts[:1])):
            if i in inner: continue
            a, b = top(*p), top(*q)
            quad((*p, a - t), (*q, b - t), (*q, b), (*p, a), edge)

    def gable(self, u0, u1, v0, v1, ridge, eave, along='v', mat='gable', **kw):
        """A pitched roof over a rectangle, its ridge down the middle running along `along`, as two slabs."""
        if along == 'v':
            m = (u0 + u1) / 2
            k = (ridge - eave) / (u1 - m)
            self.slab([(u0, v0), (m, v0), (m, v1), (u0, v1)], lambda u, v: ridge - k * (m - u), inner=(1,), **kw)
            self.slab([(m, v0), (u1, v0), (u1, v1), (m, v1)], lambda u, v: ridge - k * (u - m), inner=(3,), **kw)
        else:
            m = (v0 + v1) / 2
            k = (ridge - eave) / (v1 - m)
            self.slab([(u0, v0), (u1, v0), (u1, m), (u0, m)], lambda u, v: ridge - k * (m - v), inner=(2,), **kw)
            self.slab([(u0, m), (u1, m), (u1, v1), (u0, v1)], lambda u, v: ridge - k * (v - m), inner=(0,), **kw)


def foot(sd):
    """Well under the ground all along a wall."""
    return min(ground(*sd.at(sd.L * k / 6, 0.4)) for k in range(7)) - 0.7


def panel(sd, s0, s1, bands, holes=(), z0=None, out=0.0, step=9.0):
    """A stretch of wall in level bands, [(up to, material), ...], in survey heights, from under the ground up."""
    z = foot(sd) if z0 is None else up(z0)
    for top, mat in bands:
        if up(top) > z + 1e-3:
            holed(sd, z, up(top), holes, mat, s0=s0, s1=s1, step=step, out=out, lifts=False)
            z = up(top)


def peak(sd, s0, s1, z, h, mat, out=0.0):
    """The three-cornered top of a gable wall, `h` high over the level z."""
    poly([(*sd.at(s0, out), up(z)), (*sd.at(s1, out), up(z)), (*sd.at((s0 + s1) / 2, out), up(z + h))], mat)


def facing(pts, toward, mat):
    """A flat piece that is seen from the side the direction `toward` points to, whichever way its corners run."""
    pts = [Vector(p) for p in pts]
    n = sum(((p - pts[0]).cross(q - pts[0]) for p, q in zip(pts[1:], pts[2:])), Vector((0, 0, 0)))
    poly([tuple(p) for p in (pts if n.dot(Vector(toward)) > 0 else pts[::-1])], mat)


def lit():
    """Which glass the next window gets: some rooms stay dark at night."""
    COUNT[0] += 1
    return 'glass' if (COUNT[0] * 7) % 5 > 1 else 'glass_dark'


def window(sd, s, z, w=1.3, h=1.35, panes=2, out=0.0, raised=True, frame='white', rim=0.12, cross=False):
    """A window laid on its wall, its sill at the survey height z: a casing that slopes up to the glass, or a flat one."""
    a, b, c, d = s - w / 2, s + w / 2, up(z), up(z + h)
    k = 0.07 if raised else 0.05
    if raised:
        o = lambda x, y, g: (*sd.at(x, out + g), y)
        A, B, C, D = o(a - rim, c - rim, 0), o(b + rim, c - rim, 0), o(b + rim, d + rim, 0), o(a - rim, d + rim, 0)
        p, q, r, t = o(a, c, k), o(b, c, k), o(b, d, k), o(a, d, k)
        for f in ((A, B, q, p), (B, C, r, q), (C, D, t, r), (D, A, p, t)): quad(*f, frame)
    else:
        face(sd, a - rim, b + rim, c - rim, d + rim, frame, out + 0.02)
    g, m = lit(), 0.035
    for i in range(panes):
        x0, x1 = a + w * i / panes, a + w * (i + 1) / panes
        face(sd, x0 + (m if i else 0), x1 - (m if i < panes - 1 else 0), c, d, g, out + k)
        if i and raised: face(sd, x0 - m, x0 + m, c, d, frame, out + k)
    if cross: face(sd, a, b, (c + d) / 2 - m, (c + d) / 2 + m, frame, out + k + 0.01)


def bars(sd, s0, s1, z, h=1.05, mat='rail', every=0.42, out=0.0, w=0.045, both=False):
    """A railing: a top and a bottom rail with upright bars between, facing out (and in, if `both`)."""
    for side, a, b, o in ((sd, s0, s1, out), (sd.flip(), sd.L - s1, sd.L - s0, -out))[:2 if both else 1]:
        face(side, a, b, z + h - 0.09, z + h, mat, o)
        face(side, a, b, z + 0.06, z + 0.13, mat, o)
        n = max(2, round((b - a) / every))
        for k in range(n + 1):
            s = min(max(a + (b - a) * k / n, a + w / 2), b - w / 2)
            face(side, s - w / 2, s + w / 2, z + 0.13, z + h - 0.09, mat, o)


def patio_door(sd, s0, s1, z, h=2.1, frame='white', out=0.0, glass=None):
    """A sliding glass door in its casing, laid on the wall."""
    face(sd, s0 - 0.1, s1 + 0.1, z, z + h + 0.1, frame, out + 0.02)
    m, g = (s0 + s1) / 2, glass or lit()
    face(sd, s0, m - 0.04, z + 0.06, z + h, g, out + 0.04)
    face(sd, m + 0.04, s1, z + 0.06, z + h, g, out + 0.04)


def door(sd, s0, s1, z, h=2.05, mat='door', frame='white', out=0.0):
    face(sd, s0 - 0.09, s1 + 0.09, z, z + h + 0.09, frame, out + 0.02)
    face(sd, s0, s1, z, z + h, mat, out + 0.04)


def recess(sd, s0, s1, z0, z1, depth, wall='wall', floor='deck', ceiling='under', back=None, out=0.0, front=0.0):
    """A room-sized hollow in a wall (cut it out of the wall too): floor, ceiling, cheeks and back. Gives its back wall."""
    o0, o1 = out - depth, out + front
    p, q, P, Q = sd.at(s0, o0), sd.at(s1, o0), sd.at(s0, o1), sd.at(s1, o1)
    quad((*P, z0), (*Q, z0), (*q, z0), (*p, z0), floor)
    quad((*p, z1), (*q, z1), (*Q, z1), (*P, z1), ceiling)
    quad((*P, z0), (*p, z0), (*p, z1), (*P, z1), wall)
    quad((*q, z0), (*Q, z0), (*Q, z1), (*q, z1), wall)
    face(sd, s0, s1, z0, z1, back or wall, o0)
    return sd.part(s0, s1, o0)


def deck(sd, s0, s1, o1, z, t=0.3, rail='rail', mat='deck_edge', top='deck', under='under', o0=0.0, h=1.05, ends='LR', every=0.42):
    """A balcony hung off a wall, from o0 to o1 metres out, its floor at z: the slab with its deep edge and the railing."""
    box(sd, s0, s1, o0, o1, z - t, z, mat, skip='KTB')
    p, q, P, Q = sd.at(s0, o0), sd.at(s1, o0), sd.at(s0, o1), sd.at(s1, o1)
    quad((*P, z), (*Q, z), (*q, z), (*p, z), top)
    quad((*p, z - t), (*q, z - t), (*Q, z - t), (*P, z - t), under)
    front = Side(P, Q)
    bars(front, 0, front.L, z, h, rail, every, out=-0.03)
    if 'L' in ends:
        s = Side(p, P); bars(s, 0, s.L, z, h, rail, every, out=-0.03)
    if 'R' in ends:
        s = Side(Q, q); bars(s, 0, s.L, z, h, rail, every, out=-0.03)


def post(p, z0, z1, along, w=0.18, mat='white'):
    """A square post at a point, set along a direction."""
    t = Vector(along).normalized()
    s = Side(Vector(p) - t * w / 2, Vector(p) + t * w / 2)
    box(s, 0, w, -w / 2, w / 2, z0, z1, mat, skip='TB')


def beam(a, b, w, h, mat):
    """A square-cut timber between two points in the air, for braces and roof brackets."""
    a, b = Vector(a), Vector(b)
    t = (b - a).normalized()
    n = t.cross(UP)
    n = n.normalized() * w / 2 if n.length > 1e-3 else Vector((w / 2, 0, 0))
    m = n.cross(t).normalized() * h / 2
    A, B = [a - n - m, a + n - m, a + n + m, a - n + m], [b - n - m, b + n - m, b + n + m, b - n + m]
    for i in range(4):
        j = (i + 1) % 4
        quad(A[i], A[j], B[j], B[i], mat)


def flight(sd, s0, s1, o0, o1, z0, z1, mat='step', side='stringer', steps=8):
    """Stairs that climb away from whoever faces the wall, from o0 (low, further out) to o1 (high): risers and treads
    between two boards."""
    for k in range(steps):
        a, b = o0 + (o1 - o0) * k / steps, o0 + (o1 - o0) * (k + 1) / steps
        lo, hi = z0 + (z1 - z0) * k / steps, z0 + (z1 - z0) * (k + 1) / steps
        face(sd, s0, s1, lo, hi, side, a)
        p, q, P, Q = sd.at(s0, b), sd.at(s1, b), sd.at(s0, a), sd.at(s1, a)
        quad((*P, hi), (*Q, hi), (*q, hi), (*p, hi), mat)
    for s, turn in ((s0, False), (s1, True)):
        lo, hi = sd.at(s, o0), sd.at(s, o1)
        pts = [(*lo, z0 - 0.25), (*hi, z1 - 0.25), (*hi, z1 + 0.12), (*lo, z0 + 0.12)]
        poly(pts if turn else pts[::-1], side)
        poly(pts[::-1] if turn else pts, side)


def crops(sd, s0, s1, z, out, mat='ground', w=0.0):
    """A low bed or slab against a wall."""
    box(sd, s0, s1, 0, out, z - 1.2, z, mat, skip='KB')
