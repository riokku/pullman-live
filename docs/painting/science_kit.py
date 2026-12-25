# The parts WSU's science buildings share (Abelson, Fulmer and Eastlick Halls, decision 0230), on top of
# engineering_kit.py: parapets you can't see through, sash windows, louvres and the silver fume pipes on the roofs.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit, Side  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402


def sash(side, s, w, h0, h1, cols=2, rows=3, frame='frame', sill='stone', bar=0.07):
    """A pale-framed window of small panes, centred at s, with its sill."""
    side.window(s - w / 2, s + w / 2, h0, h1, cols=cols, rows=rows, frame=frame, bar=bar, trim=0.1)
    if sill:
        side.band(h0 - 0.28, h0 - 0.1, 0.14, sill, s - w / 2 - 0.15, s + w / 2 + 0.15, ends=False, bottom=False)


def louvre(side, s0, s1, h0, h1, dark='recess', slat='slat', gap=0.42):
    """A dark opening with slats across it."""
    side.quad(s0, s1, h0, h1, 0.03, dark)
    n = max(2, round((h1 - h0) / gap))
    for i in range(n):
        h = h0 + (h1 - h0) * (i + 0.25) / n
        side.quad(s0, s1, h, h + gap * 0.45, 0.07, slat)


def pipe(block, u, v, r, h0, h1, mat='silver', n=6):
    """One upright pipe, open at the top as they are: a dark mouth."""
    block.post(u, v, r, h0, h1, mat, n)
    c = block.at(u, v)
    block.k.up([(c[0] + r * math.cos(2 * math.pi * i / n), c[1] + r * math.sin(2 * math.pi * i / n), h1) for i in range(n)], 'recess')


def storey(block, u0, u1, v0, v1, h0, h1, mat, roof, faces='nesw', cap=None, parapet=0.28, base=None):
    """A block's walls and roof: brick or metal walls on the named faces, a parapet with its cap, and the
    roof a little below (no lower than the cap's back reaches). Returns the walls by face. h0 = None stands it
    in the ground; `base` = (material, height) makes the wall's foot of something else."""
    k, sides = block.k, {}
    ends = {'n': ((u0, v0), (u1, v0)), 's': ((u0, v1), (u1, v1)), 'w': ((u0, v0), (u0, v1)), 'e': ((u1, v0), (u1, v1))}
    for f, (a, b) in ends.items():
        s = sides[f] = block.side(a, b, f)
        if f not in faces:
            continue
        if base:
            s.wall(h0, base[1], base[0])
        s.wall(base[1] if base else h0, h1, mat)
        if cap:
            coping(s, h1, cap)
    block.rect_roof(u0, u1, v0, v1, h1 - parapet, roof)
    return sides



def punched(side, centres, rows, w, h0, h1, mat, depth=0.5, s0=0.0, s1=None, lintel='stone', sill='stone', frame='frame', cols=1, glass=None):
    """A wall with its windows really cut into it: `rows` are (sill height, window height), `depth` how far back the
    glass stands. h0 = None stands the wall in the ground. Pale courses over and under each window if named."""
    k, s1 = side.k, side.L if s1 is None else s1
    low = h0
    for h, tall in rows:
        side.wall(low, h, mat, s0, s1)
        edges = [s0, *[c + d for c in centres for d in (-w / 2, w / 2)], s1]
        for a, b in zip(edges[::2], edges[1::2]):
            side.quad(a, b, h, h + tall, 0.0, mat)
        for c in centres:
            a, b, top = c - w / 2, c + w / 2, h + tall
            for s, d in ((a, 1), (b, -1)):
                k.poly([(*side.at(s), h), (*side.at(s, -depth), h), (*side.at(s, -depth), top), (*side.at(s), top)], mat, (side.t.x * d, side.t.y * d, 0))
            k.up([(*side.at(a), h), (*side.at(b), h), (*side.at(b, -depth), h), (*side.at(a, -depth), h)], sill or mat)
            k.down([(*side.at(a), top), (*side.at(b), top), (*side.at(b, -depth), top), (*side.at(a, -depth), top)], lintel or mat)
            side.quad(a, b, h, top, -depth, frame)
            pw = (w - 0.07) / cols
            for i in range(cols):
                side.quad(a + 0.07 + i * pw, a + (i + 1) * pw, h + 0.07, top - 0.07, 0.03 - depth, glass or k.lit())
            if sill:
                side.band(h - 0.22, h, 0.07, sill, a - 0.12, b + 0.12, ends=False, bottom=False)
            if lintel:
                side.band(top, top + 0.22, 0.07, lintel, a - 0.12, b + 0.12, ends=False, top=False)
        low = h + tall
    side.wall(low, h1, mat, s0, s1)


def facets(points, cuts):
    """A smooth curve through `points` (x, z), cut into straight pieces at the lengths `cuts` along it."""
    fine = []
    ends = [points[0], *points, points[-1]]
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for i in range(12):
            t = i / 12
            fine.append(tuple(0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - e) * t * t + (3 * q - p - 3 * r + e) * t ** 3) for p, q, r, e in zip(a, b, c, d)))
    fine.append(tuple(points[-1]))
    along = [0.0]
    for p, q in zip(fine, fine[1:]):
        along.append(along[-1] + math.dist(p, q))
    out = []
    for cut in [0.0, *cuts, along[-1]]:
        i = max(1, next((j for j, d in enumerate(along) if d >= cut), len(along) - 1))
        t = (cut - along[i - 1]) / max(along[i] - along[i - 1], 1e-9)
        out.append(tuple(p + (q - p) * t for p, q in zip(fine[i - 1], fine[i])))
    return out


__all__ = ['Kit', 'Block', 'Side', 'coping', 'sash', 'louvre', 'pipe', 'storey', 'punched', 'facets']
