# Parts the apartment complexes share (decision 0341), on top of slope_kit.py: buildings laid out in a frame of their
# own and measured in survey heights, gabled roofs, flush windows with their trim, slatted balconies, steps and plain
# letters, and boards that can run upright. Not run on its own.
import shop_kit
import slope_kit
from slope_kit import *

STAND = set()          # materials whose boards run up the wall instead of along it
SHINGLE = (2.4, 2.4)
_build = shop_kit.build_mesh


def build_mesh(keys, mats):
    """shop_kit's mesh, with shingles laid down from each roof's ridge (the map draws them itself, src/roofTiles.ts)
    and upright boards turned."""
    bm = _build(keys, mats)
    uvl = bm.loops.layers.uv.active
    for f in bm.faces:
        key = keys[f.material_index]
        shingle = mats[key][0] == 'shingle'
        if not shingle and (key not in STAND or abs(f.normal.z) > 0.9):
            continue
        tx = UP.cross(f.normal)
        tx = tx.normalized() if tx.length > 1e-4 else Vector((1, 0, 0))
        ty = f.normal.cross(tx).normalized()
        top = max(l.vert.co.dot(ty) for l in f.loops)
        for l in f.loops:
            a, b = l.vert.co.dot(tx), l.vert.co.dot(ty)
            l[uvl].uv = (a / SHINGLE[0] + 60, 1 - (top - b) / SHINGLE[1]) if shingle else (b / 2.4, a / 2.4)
    return bm


shop_kit.build_mesh = build_mesh


def wall(p, q, h, bands, holes=(), foot=None, over=0.0, peak=None, step=14.0):
    """A wall from p to q (outside on the right) in level bands, up to `h`: a height or a rule for a sloping top. `peak`
    is how far along a gable's ridge stands. `foot` None carries it into the ground."""
    sd = Side(p, q)
    rule = h if callable(h) else lambda x, y: h
    if foot is None:
        foot = min(seen(sd, sd.L * k / 4) for k in range(5)) - 0.5
    for a, b in ((0, peak), (peak, sd.L)) if peak else ((0, sd.L),):
        part = sd.part(a, b)
        slope_wall(part, [(max(t, foot), m) for t, m in bands], rule, [(x[0] - a, x[1] - a, *x[2:]) for x in holes if x[1] > a and x[0] < b], foot=foot, over=over, step=step)
    return sd


_lit = [0]


def glow():
    """The next window's glass: about one in three stays dark at night."""
    _lit[0] = (_lit[0] * 5 + 3) % 17
    return 'glass_dark' if _lit[0] % 3 == 0 else 'glass'


def window(sd, s0, s1, z0, z1, bars=(0.5,), trim='white', edge=0.11, glass=None, out=0.03, sill=False):
    """A window laid on the wall: its trim, its glass and upright bars at `bars` (0 to 1 across it)."""
    face(sd, s0 - edge, s1 + edge, z0 - edge, z1 + edge, trim, out)
    face(sd, s0, s1, z0, z1, glass or glow(), out + 0.02)
    for u in bars:
        s = s0 + (s1 - s0) * u
        face(sd, s - 0.035, s + 0.035, z0, z1, trim, out + 0.035)
    if sill:
        box(sd, s0 - edge - 0.05, s1 + edge + 0.05, 0, 0.12, z0 - edge - 0.08, z0 - edge, trim, skip='KBLR')


def door(sd, s0, s1, z0, h, mat='door', trim='white', out=0.03, glass=None):
    """A door laid on the wall in its trim, with a knob, or a pane of glass from `glass` up."""
    face(sd, s0 - 0.12, s1 + 0.12, z0, z0 + h + 0.12, trim, out)
    face(sd, s0, s1, z0 + 0.03, z0 + h, mat, out + 0.02)
    if glass is not None:
        face(sd, s0 + 0.16, s1 - 0.16, z0 + glass, z0 + h - 0.2, glow(), out + 0.035)


def gable(F, u0, u1, v0, vr, v1, hr, k, ends=(True, True), t=0.3, mat='roof'):
    """A gabled roof in frame F (gives the model's metres from u, v): the ridge along u at v = vr, `hr` high, falling
    k metres in one to v0 and v1. Each slope is a slab with its own edges."""
    o, axis = F(0, 0), F(0, 1) - F(0, 0)
    rule = lambda x, y: hr - k * abs((Vector((x, y)) - o).dot(axis) - vr)
    for a, b in ((v0, vr), (vr, v1)):
        roof([F(u0, a), F(u1, a), F(u1, b), F(u0, b)], rule, t, mat=mat)
    return rule


def pipe(sd, s, z0, z1, mat='white', r=0.06):
    """A gutter's downpipe."""
    box(sd, s - r, s + r, 0, r * 2, z0, z1, mat, skip='KTB')


def rail(sd, s0, s1, z, h, mat='rail', cap='cap', gap=0.12, back=True, lift=0.06):
    """A balcony's side: one slatted panel off the floor, seen from both sides, and its cap."""
    face(sd, s0, s1, z + gap, z + h, mat)
    if back:
        f = sd.flip()
        face(f, sd.L - s1, sd.L - s0, z + gap, z + h, mat, 0.03)
    box(sd, s0, s1, -0.07, 0.04, z + h, z + h + lift, cap, skip='BLR')


def steps(sd, s0, s1, z, mat='stone', tread=0.32, rise=0.17, out=0.0, least=0):
    """Steps down from a sill at height z to the ground out in front of a wall; returns how far out they reach."""
    k, o = 0, out
    while k < 14 and (k < least or z - rise * k > ground(*sd.at((s0 + s1) / 2, o + 0.2)) + 0.08):
        top = z - rise * k
        low = min(ground(*sd.at(s, o + tread)) for s in (s0, s1)) - 0.3
        box(sd, s0, s1, o, o + tread, low, top, mat, skip='KB')
        o += tread
        k += 1
    return o


def lap(p, q, rule, slab, peak=None, foot_up=0.12, mat='boards', corners=(True, True)):
    """A boarded wall on a concrete foot under a roof slab, with white corner boards."""
    sd = Side(p, q)
    g = max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + foot_up
    wall(p, q, rule, [(g, 'foot'), (99, mat)], over=slab, peak=peak)
    for s, on in ((0.07, corners[0]), (sd.L - 0.07, corners[1])):
        if on:
            box(sd, s - 0.07, s + 0.07, 0, 0.05, seen(sd, s) + 0.1, rule(*sd.at(s)) - slab, 'white', skip='KTB')
    return sd


def panes(sd, s, z, wide=1.4, high=1.3):
    """A two-pane sliding window in white trim, its middle at s."""
    window(sd, s - wide / 2, s + wide / 2, z, z + high, trim='white', edge=0.08)


def bars(sd, s0, s1, z, mat, out=0.0, every=0.3, high=0.98):
    """Metal railings: a bar at the top and the bottom, and thin uprights between."""
    for h in (0.1, high):
        box(sd, s0, s1, out - 0.03, out + 0.03, z + h, z + h + 0.06, mat, skip='LR')
    n = max(1, round((s1 - s0) / every))
    for k in range(n + 1):
        s = s0 + 0.02 + (s1 - s0 - 0.04) * k / n
        face(sd, s - 0.02, s + 0.02, z + 0.16, z + high, mat, out)


# Vinyl boards on a wall too pale for the painted board sheet (decision 0362): each such paint and its shadow line, and
# the height every line of a building is counted from.
LINES = {}
LEVEL = [0.0]
# On big buildings the lines lie on a wall of one piece, which takes half the triangles.
LIGHT = [False]


def courses(low, mat):
    """Bands for a wall of vinyl boards from `low` up: a shadow line every 40 cm, level right round the building."""
    if mat not in LINES:
        return [(99, mat)]
    lines = [LEVEL[0] + 0.4 * k for k in range(math.ceil((low - LEVEL[0]) / 0.4), 40)]
    return [b for z in lines for b in ((z, mat), (z + 0.035, LINES[mat]))] + [(99, mat)]


def under_gable(sd, rule, slab, ends, mat='boards'):
    """The boards' shadow lines on the part of a wall above its lower end, as wide as the roof leaves them."""
    tops = [(s, rule(*sd.at(s)) - slab) for s in [sd.L * k / 60 for k in range(61)]]
    for a, b in ends:
        part = [(s, h) for s, h in tops if a - 1e-6 <= s <= b + 1e-6]
        low = min(part[0][1], part[-1][1])
        for z, m in courses(low + 0.05, mat)[:-1:2]:
            on = [s for s, h in part if h > z + 0.04]
            if len(on) > 1:
                face(sd, on[0], on[-1], z, z + 0.035, LINES[mat], 0.015)


def boarded(p, q, top, slab=0.0, peak=None, low=None, mat='boards', corner='white', corners=(False, False), foot=None):
    """A wall of vinyl boards from p to q up to `top` (a height, or a rule less a roof slab): on a concrete foot in the
    ground (as high as `foot`, if given), or from the height `low`. `corners` are its two corner boards."""
    sd = Side(p, q)
    rule = top if callable(top) else lambda x, y: top
    bands = (lambda z: [(99, mat)]) if LIGHT[0] else (lambda z: courses(z, mat))
    start = low
    if low is None:
        g = max(seen(sd, s) for s in (0.1, sd.L / 2, sd.L - 0.1)) + 0.1
        if foot is not None:
            g = max(g, min(foot, g + 1.6))
        wall(p, q, rule, [(g, 'foot')] + bands(g + 0.05), over=slab, peak=peak)
        start = g
    else:
        wall(p, q, rule, bands(low + 0.05), foot=low, over=slab, peak=peak)
    if LIGHT[0]:
        head = min(rule(*p), rule(*q)) - slab
        for z, _ in courses(start + 0.05, mat)[:-1:2]:
            if z + 0.04 < head:
                face(sd, 0, sd.L, z, z + 0.035, LINES[mat], 0.015)
    if callable(top):
        under_gable(sd, rule, slab, ((0, peak), (peak, sd.L)) if peak else ((0, sd.L),), mat)
    for s, on in ((0.06, corners[0]), (sd.L - 0.06, corners[1])):
        if on:
            z = seen(sd, s) + 0.1 if low is None else low
            box(sd, s - 0.06, s + 0.06, 0, 0.05, z, rule(*sd.at(s)) - slab, corner, skip='KTB')
    return sd
