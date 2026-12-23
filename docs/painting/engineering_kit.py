# The parts WSU's engineering buildings share (Sloan Hall, Dana Hall and the Electrical and Mechanical
# Engineering building, decision 0220), on top of bishop_kit.py. The three join wall to wall a few degrees
# off the compass, so each is drawn in its own directions: u runs along its front to the east, v to the south.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Side, centre_of  # noqa: E402


class Block:
    """A building's own directions: `o` is the map place (x, z) of its corner, `deg` how far its front turns south of east."""
    def __init__(self, kit, o, deg):
        self.k, self.o = kit, o
        self.c, self.s = math.cos(math.radians(deg)), math.sin(math.radians(deg))

    def at(self, u, v):
        return (self.o[0] + u * self.c - v * self.s, self.o[1] + u * self.s + v * self.c)

    def ring(self, u0, u1, v0, v1):
        return [self.at(u0, v0), self.at(u1, v0), self.at(u1, v1), self.at(u0, v1)]

    def side(self, a, b, face):
        """The wall from a to b (u, v), facing 'n', 'e', 's' or 'w'."""
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        d = {'n': (0, 1), 's': (0, -1), 'e': (-1, 0), 'w': (1, 0)}[face]
        return Side(self.k, self.at(*a), self.at(*b), self.at(m[0] + d[0], m[1] + d[1]))

    def roof(self, outline, h, mat):
        self.k.flat([self.at(*p) for p in outline], h, mat)

    def rect_roof(self, u0, u1, v0, v1, h, mat):
        self.k.up([(*p, h) for p in self.ring(u0, u1, v0, v1)], mat)

    def unit(self, u, v, w, d, h0, h1, mat='unit', top=None):
        """A box on a roof: a plant room, an air handler or a rooflight, centred at u, v."""
        self.k.box(self.ring(u - w / 2, u + w / 2, v - d / 2, v + d / 2), h0, h1, mat, top=top)

    def post(self, u, v, r, h0, h1, mat, n=8):
        """A round column. h0 = None stands it in the ground."""
        c = self.at(u, v)
        h0 = self.k.ground(*c) - 0.4 if h0 is None else h0
        self.k.box([(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n)) for i in range(n)],
                   h0, h1, mat, top=False)


def coping(side, h, mat, deep=0.38, out=0.1, thick=0.28, s0=None, s1=None):
    """The cap along the top of a wall, standing a little above the roof behind it."""
    s0, s1 = -out if s0 is None else s0, side.L + out if s1 is None else s1
    side.quad(s0, s1, h - thick, h + 0.12, out, mat)
    a, b, c, d = side.at(s0, out), side.at(s1, out), side.at(s1, -deep), side.at(s0, -deep)
    k = side.k
    k.up([(*a, h + 0.12), (*b, h + 0.12), (*c, h + 0.12), (*d, h + 0.12)], mat)
    k.down([(*a, h - thick), (*b, h - thick), (*side.at(s1), h - thick), (*side.at(s0), h - thick)], mat)
    k.poly([(*d, h - thick), (*c, h - thick), (*c, h + 0.12), (*d, h + 0.12)], mat, (-side.n.x, -side.n.y, 0))


def ribbon(side, s0, s1, h0, h1, pairs, frame='frame', sill=None, some_dark=True):
    """A long low window of `pairs` pairs of panes, each pair lit or dark on its own."""
    k = side.k
    side.quad(s0 - 0.09, s1 + 0.09, h0 - 0.09, h1 + 0.09, 0.04, frame)
    w = (s1 - s0) / pairs
    for i in range(pairs):
        a, b = s0 + i * w + 0.07, s0 + (i + 1) * w - 0.07
        side.quad(a, b, h0, h1, 0.07, k.lit() if some_dark else 'glass')
        m = (a + b) / 2
        side.quad(m - 0.035, m + 0.035, h0, h1, 0.09, frame)
    if sill:
        side.band(h0 - 0.22, h0 - 0.09, 0.13, sill, s0 - 0.15, s1 + 0.15, bottom=False)


__all__ = ['Block', 'coping', 'ribbon', 'Side', 'centre_of']
