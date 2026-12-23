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


__all__ = ['Kit', 'Block', 'Side', 'coping', 'sash', 'louvre', 'pipe', 'storey']
