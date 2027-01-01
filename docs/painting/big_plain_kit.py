# Parts the big plain buildings share (decision 0343), on top of slope_kit.py: long rows of windows,
# flat roofs behind a chunky cap, roof boxes, and lines on a wall.
# Not run on its own.
from slope_kit import *

LIT = [0]


def pick(every=4):
    """Glass for the next window: one in `every` stays dark at night."""
    LIT[0] += 1
    return 'glass_dark' if (LIT[0] * 7) % (every * 3) < 3 else 'glass'


def ribbon(sd, s0, s1, z0, z1, parts, mat, depth=0.16, frame='frame', bar=0.08, curtain=None, every=4):
    """A long level row of windows in one slot of the wall, split at `parts` upright bars. With `curtain`,
    a paler strip hangs down one side of each window."""
    opening(sd, s0, s1, z0, z1, depth, mat)
    w = (s1 - s0) / parts
    for k in range(parts):
        a, b = s0 + k * w, s0 + (k + 1) * w
        if curtain:
            c = a + w * (0.42 if (k * 5 + LIT[0]) % 3 else 0.62)
            face(sd, a, c, z0, z1, curtain, -depth)
            face(sd, c, b, z0, z1, pick(every), -depth)
        else:
            face(sd, a, b, z0, z1, pick(every), -depth)
    for k in range(1, parts):
        s = s0 + k * w
        face(sd, s - bar / 2, s + bar / 2, z0, z1, frame, -depth + 0.03)
    for z in (z0 + bar / 2, z1 - bar / 2):
        face(sd, s0, s1, z - bar / 2, z + bar / 2, frame, -depth + 0.035)


def window(sd, s0, s1, z0, z1, cols=1, rows=1, mat='wall', frame='frame', depth=0.14, bar=0.08, sill=None, every=4, glass=None):
    glazing(sd, s0, s1, z0, z1, cols, rows, frame=frame, glass=glass or pick(every), depth=depth, wall_mat=mat, bar=bar)
    if sill:
        box(sd, s0 - 0.1, s1 + 0.1, 0, 0.1, z0 - 0.14, z0, sill, skip='KB')


def flat(points, top, roof, cap='cap', back='wall', mat='flat', w=0.35, over=0.12, lip=0.45):
    """A flat roof behind its parapet, for a block given by its outline (either way round)."""
    parapet(anticlockwise(points), top, roof, cap, back, w=w, over=over, lip=lip, roof_mat=mat)


def crate(P, e0, e1, d0, d1, z0, z1, mat, top=None):
    """A plain block on a roof, square to a building's own frame."""
    ring = anticlockwise([P(e0, d0), P(e1, d0), P(e1, d1), P(e0, d1)])
    for p, q in zip(ring, ring[1:] + ring[:1]):
        quad((*p, z0), (*q, z0), (*q, z1), (*p, z1), mat)
    poly([(*p, z1) for p in ring], top or mat)


def line(sd, s0, s1, z, mat='joint', w=0.06, out=0.012):
    face(sd, s0, s1, z - w / 2, z + w / 2, mat, out)


def upright(sd, s, z0, z1, mat='joint', w=0.06, out=0.012):
    face(sd, s - w / 2, s + w / 2, z0, z1, mat, out)


def foot(sd, extra=0.8):
    """A height safely under the ground all along a wall."""
    n = max(2, round(sd.L / 4))
    return min(seen(sd, sd.L * k / n, 0.3) for k in range(n + 1)) - extra
