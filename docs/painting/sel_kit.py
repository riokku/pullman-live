# The parts the Schweitzer Engineering Laboratories buildings share (decision 0233), on top of
# shop_kit.py: a building measured in its own square frame, its joined blocks with capped parapets,
# the concrete panels' joints and sunk squares, windows, roof units, vents and skylights.
# Not run on its own.
from shop_kit import *


class Frame:
    """A building's own square frame: `u` metres along its long side, `v` metres across it, from a corner."""
    def __init__(self, corner, turn):
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        self.o, self.t, self.s = Vector(corner), Vector((c, s)), Vector((s, -c))

    def at(self, u, v):
        return self.o + self.t * u + self.s * v

    def side(self, a, b):
        return Side(self.at(*a), self.at(*b))

    def back(self, p):
        """Where a point of the model lies in this frame."""
        d = Vector(p) - self.o
        return d.dot(self.t), d.dot(self.s)


def foot_at(side, s):
    """Where the ground meets a wall, for a door's sill."""
    p = side.at(s, 0.5)
    return ground(p.x, p.y) + 0.06


def wall(side, z0, z1, bands, holes=(), step=12.0):
    """A wall in level bands, [(up to, material), ...], with a painted foot of its own under the first band's top."""
    z = z0
    for top, mat in bands:
        if top > z + 1e-6:
            holed(side, z, min(top, z1), holes, mat, step=step)
        z = max(z, min(top, z1))


def rim(points, top, roof, cap='cap', back='wall', w=0.3, over=0.07, lip=0.34, mat='flat'):
    """The roof of one block, behind its parapet with a chunky painted cap."""
    pts = [tuple(p) for p in points]
    parapet(pts, top, roof, cap, back, w=w, over=over, lip=lip, roof_mat=mat)


def joints(side, z0, z1, every, mat='joint', level=(), skip=(), s0=0.0, s1=None):
    """The lines between the concrete panels: upright ones `every` so many metres and level ones at `level`,
    left out across the openings in `skip`."""
    s1 = side.L if s1 is None else s1
    n = max(1, round((s1 - s0) / every))
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        spans = [(z0, z1)]
        for h in skip:
            if h[0] - 0.05 < s < h[1] + 0.05:
                spans = [q for a, b in spans for q in ((a, min(b, h[2])), (max(a, h[3]), b)) if q[1] - q[0] > 0.1]
        for a, b in spans:
            face(side, s - 0.03, s + 0.03, a, b, mat, 0.012)
    for z in level:
        cuts = sorted((h[0], h[1]) for h in skip if h[2] < z < h[3])
        a = s0
        for lo, hi in cuts + [(s1, s1)]:
            if lo - a > 0.1:
                face(side, a, lo, z - 0.03, z + 0.03, mat, 0.012)
            a = max(a, hi)


def squares(side, s0, s1, z0, z1, cols, rows, skip=(), lit='lit', dark='shade', gap=0.2):
    """Panels cast with sunk squares: a shaded square with a lighter one set down and to the side of it."""
    w, h = (s1 - s0) / cols, (z1 - z0) / rows
    for i in range(cols):
        for j in range(rows):
            a, b, c, d = s0 + i * w + gap / 2, s0 + (i + 1) * w - gap / 2, z0 + j * h + gap / 2, z0 + (j + 1) * h - gap / 2
            if any(a < k[1] and b > k[0] and c < k[3] and d > k[2] for k in skip):
                continue
            face(side, a, b, c, d, dark, 0.01)
            face(side, a + 0.07, b, c, d - 0.09, lit, 0.02)


def window(side, s0, s1, z0, z1, cols=2, rows=2, wall_mat='wall', glass='glass', depth=0.16, frame='frame', bar=0.07):
    glazing(side, s0, s1, z0, z1, cols, rows, frame=frame, glass=glass, depth=depth, wall_mat=wall_mat, bar=bar)


def vent(p, z, h=1.5, r=0.3):
    """A galvanized flue with its cap."""
    tube(p, r, z, z + h * 0.72, 'kit', n=6, top=False)
    tube(p, r * 1.35, z + h * 0.72, z + h, 'line', n=6, r1=r * 0.7)


def plant(frame, u, v, w, d, z, h, mat='kit'):
    """A roof unit w metres along the building and d across it."""
    unit(frame.side((u, v), (u + 1, v)), 0, 0, w, d, z, h, mat, curb=0.25)


def skylight(frame, u, v, z, w=1.3, d=1.9):
    q = [frame.at(u + a * w / 2, v + b * d / 2) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    s = frame.side((u - w / 2, v + d / 2), (u + w / 2, v + d / 2))
    box(s, 0, w, -d, 0, z, z + 0.22, 'cap2', skip='TB')
    poly([(*p, z + 0.22) for p in q], 'sky')


def lamp(side, s, z):
    """A wall lamp: a dark hood over a light that comes on at night."""
    box(side, s - 0.16, s + 0.16, 0, 0.26, z, z + 0.22, 'line', skip='KB')
    box(side, s - 0.12, s + 0.12, 0.02, 0.22, z - 0.08, z, 'light', skip='KT')
