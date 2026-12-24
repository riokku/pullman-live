# What Pullman's hotels share (decision 0232), on top of shop_kit.py: a plan laid out along the building's own
# directions, long walls divided into coloured bays, light raised room windows, sloping roof slabs, posts and flagpoles.
import math
from shop_kit import *


class Plan:
    """The building's own directions: u along its long side from `a` towards `b` (map x, z), v to the right of
    that (as walked on the map). `centre` is the middle the map puts the model at."""
    def __init__(self, centre, a, b):
        self.o = Vector((a[0] - centre[0], centre[1] - a[1]))
        self.u = Vector((b[0] - a[0], a[1] - b[1])).normalized()
        self.v = Vector((self.u.y, -self.u.x))

    def __call__(self, u, v):
        return self.o + self.u * u + self.v * v

    def side(self, u0, v0, u1, v1):
        """A wall from one point to another, its outside on the right: +u on the v side, -u on the other."""
        return Side(self(u0, v0), self(u1, v1))

    def uv(self, p):
        d = Vector(p).to_2d() - self.o
        return d.dot(self.u), d.dot(self.v)

    def ring(self, u0, u1, v0, v1):
        return [tuple(self(*q)) for q in ((u0, v0), (u0, v1), (u1, v1), (u1, v0))]


def room(side, s, z, w=1.75, h=1.5, out=0.0, frame='white', glass='glass', panes=2, rim=0.13, raised=True, under=None, grid=0):
    """A room's window: its casing slopes up from the wall to the panes, so nothing need be cut out of the wall.
    `raised=False` keeps only the flat casing, for the sides few people see. `under` is the grille's height below it.
    `grid` is the number of thin bars across, with one upright bar in each pane."""
    a, b, c, d = s - w / 2, s + w / 2, z, z + h
    if under:
        face(side, a, b, c - under - 0.04, c - 0.04, 'grille', out + 0.03)
    if raised:
        o = lambda x, y, k: (*side.at(x, out + k), y)
        A, B, C, D = (o(a - rim, c - rim, 0), o(b + rim, c - rim, 0), o(b + rim, d + rim, 0), o(a - rim, d + rim, 0))
        p, q, r, t = o(a, c, 0.08), o(b, c, 0.08), o(b, d, 0.08), o(a, d, 0.08)
        for f in ((A, B, q, p), (B, C, r, q), (C, D, t, r), (D, A, p, t)):
            quad(*f, frame)
    else:
        face(side, a - rim, b + rim, c - rim, d + rim, frame, out + 0.02)
    k = 0.08 if raised else 0.04
    if panes == 1:
        return face(side, a, b, c, d, glass, out + k)
    m = 0.035
    for i in range(panes):
        x0, x1 = a + (b - a) * i / panes, a + (b - a) * (i + 1) / panes
        face(side, x0 + (m if i else 0), x1 - (m if i < panes - 1 else 0), c, d, glass, out + k)
        if i:
            face(side, x0 - m, x0 + m, c, d, frame, out + k)
        if grid:
            face(side, (x0 + x1) / 2 - 0.014, (x0 + x1) / 2 + 0.014, c, d, frame, out + k + 0.01)
    for i in range(grid):
        z_ = c + (d - c) * (i + 1) / (grid + 1)
        face(side, a, b, z_ - 0.014, z_ + 0.014, frame, out + k + 0.01)


def bays(side, spec, top, rows, base=None, line=None, z0=ZB, skip=None, raised=True, trim=None, win=None):
    """A long wall in upright bays: (width, material, lower material, how far back, [where its windows stand, 0 to 1]).
    `rows` are the sills' heights, `base` where the lower material ends, `line` the material of the band there.
    `skip(s, row)` leaves out windows hidden by something in front. The widths are stretched to fit the wall."""
    win = win or {}
    k = side.L / sum(b[0] for b in spec)
    s, last = 0.0, spec[0][3]
    i = 0
    for at, back, mat in ((0.0, spec[0][3], spec[0][1]), (side.L, spec[-1][3], spec[-1][1])):
        if back:                          # a bay set back at either end is closed off to the wall's line
            p, q = side.at(at), side.at(at, -back)
            if at:
                p, q = q, p
            quad((*p, z0), (*q, z0), (*q, top), (*p, top), mat)
    for width, mat, low, back, spots in spec:
        a, b = s, s + width * k
        if abs(back - last) > 1e-6:       # the cheek where one bay stands behind the next
            p, q = side.at(a, -last), side.at(a, -back)
            quad((*p, z0), (*q, z0), (*q, top), (*p, top), mat if back < last else side_mat)
        cut = base if low and base else z0
        if cut > z0:
            holed(side, z0, cut, (), low, a, b, out=-back)
        holed(side, cut, top, (), mat, a, b, out=-back)
        if line and low and base:
            face(side, a, b, base - 0.1, base + 0.1, line, -back + 0.04)
        if trim and a > 0:
            face(side, a - 0.08 if back <= last else a, a + 0.08 if back >= last else a, base or z0, top, trim, -min(back, last) + 0.05) if back != last else face(side, a - 0.08, a + 0.08, base or z0, top, trim, -back + 0.05)
        for f in spots:
            for r, z in enumerate(rows):
                at = a + (b - a) * f
                if skip and skip(at, r):
                    continue
                i += 1
                room(side, at, z, out=-back, raised=raised, glass='glass' if (i * 7) % 5 else 'glass_dark', **win)
        s, last, side_mat = b, back, mat


def slab(outline, zf, mat, t=0.3, edge='white', under='soffit', inner=(), cells=1):
    """A sloping piece of roof with a thickness: its top, fascia and soffit. `inner` are the edges that meet another
    piece. A four-cornered one can have its top in `cells` x `cells` pieces, so a wall's shade beside it falls softly."""
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(outline, outline[1:] + outline[:1]))
    if area < 0:
        n = len(outline)
        outline = outline[::-1]
        inner = tuple((n - 2 - i) % n for i in inner)
    if cells > 1 and len(outline) == 4:
        P0, P1, P2, P3 = (Vector(p) for p in outline)
        at = lambda i, j: P0.lerp(P1, i / cells).lerp(P3.lerp(P2, i / cells), j / cells)
        for i in range(cells):
            for j in range(cells):
                quad(*((*p, zf(*p) + t) for p in (at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1))), mat)
    else:
        spread(outline, lambda x, y: zf(x, y) + t, mat)
    k = len(FACES)
    spread(outline, zf, under)
    FACES[k:] = [(pts[::-1], mt) for pts, mt in FACES[k:]]
    n = len(outline)
    for i in range(n):
        if i not in inner:
            a, b = outline[i], outline[(i + 1) % n]
            quad((*a, zf(*a)), (*b, zf(*b)), (*b, zf(*b) + t), (*a, zf(*a) + t), edge)


def up(pts, mat):
    """A roof face through these points, turned to face the sky whichever way they were given."""
    pts = [Vector(p) for p in pts]
    area = sum(p.x * q.y - q.x * p.y for p, q in zip(pts, pts[1:] + pts[:1]))
    poly(pts if area > 0 else pts[::-1], mat)


def wall_to(side, z0, zf, mat, s0=0.0, s1=None, out=0.0):
    """A plain wall whose top follows a sloping roof, `zf(x, y)`."""
    s1 = side.L if s1 is None else s1
    p, q = side.at(s0, out), side.at(s1, out)
    quad((*p, z0), (*q, z0), (*q, zf(*q)), (*p, zf(*p)), mat)


def post(p, z0, z1, w=0.3, mat='white', turn=None):
    """A square post, set along `turn` (a direction) if given."""
    t = Vector(turn or (1, 0)).normalized()
    s = Side(Vector(p) - t * w / 2, Vector(p) + t * w / 2)
    box(s, 0, w, -w / 2, w / 2, z0, z1, mat, skip='B')


def flagpole(p, height, direction=(1, -0.3), pole='pole'):
    """The Stars and Stripes on its pole, in its simplest form: stripes and a blue corner."""
    p, zf = Vector(p), ground(*p)
    tube(p, 0.22, zf - 0.3, zf + 0.1, 'concrete', n=8)
    tube(p, 0.07, zf, zf + height, pole, n=6, r1=0.045)
    tube(p, 0.1, zf + height, zf + height + 0.18, pole, n=6)
    far = p + Vector(direction).normalized() * 2.3
    top = zf + height - 0.4
    for back, f in enumerate((Side(p, far), Side(far, p))):
        for k in range(7):
            face(f, 0, f.L, top - 0.18 * (k + 1), top - 0.18 * k, 'red' if k % 2 == 0 else 'white', 0.0)
        face(f, *((f.L - 0.95, f.L) if back else (0, 0.95)), top - 0.72, top, 'navy', 0.012)
