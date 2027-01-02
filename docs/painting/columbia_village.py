# Builds Columbia Village, WSU's apartments on Forest Way, for Pullman Live (decision 0349): six pairs of flats and a single one (A) with a
# covered stair at each outer end, seven pairs of townhouses, and the small hall (F).
#
# From the 2024 lidar survey's own points: every roof's place, turn and height, the stairs' steep little roofs, the
# store rooms and sheds behind. From the photo on the university housing page (the front of a pair of flats, with the
# end of another): white lap boards, tan shingles, the open stairs under their roof, the window over it, the pairs of
# windows with a downpipe between, the vent high in the blank end wall, and the teal door under the stairs. From the two
# floor plans on that page: where the doors and windows of each kind stand, front and back.
# Estimates: the railings of the decks, the colour of the townhouses' doors, the ends of the townhouses, and F's doors
# and windows.
#
# usage: python -I columbia_village.py <ground.json> <out.blend> <out.glb> <A..Q, with the half's number: J1> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs "Columbia Village - J" --at 1319,629 --grid 2 --margin 12 --around --json;
#   x and z are that building's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/columbia_village_j1.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH, SEAT, X0, Z0 = ARGS[3].upper(), *map(float, ARGS[4:7])
MATS = {
    'boards': ('trim', rgb(255, 255, 255)),
    'line': ('trim', rgb(206, 208, 210)),
    'white': ('trim', rgb(253, 253, 250)),
    'foot': ('stone', rgb(188, 186, 180)),
    'roof': ('shingle', rgb(166, 136, 114)),
    'fascia': ('trim', rgb(226, 220, 210)),
    'fascia2': ('trim', rgb(250, 248, 242)),
    'under': ('trim', rgb(186, 184, 178)),
    'well': ('siding', rgb(206, 204, 198)),
    'teal': ('trim', rgb(44, 120, 108)),
    'pale': ('trim', rgb(236, 238, 234)),
    'tread': ('wood', rgb(128, 116, 104)),
    'deck': ('wood', rgb(190, 180, 164)),
    'vent': ('trim', rgb(206, 206, 202)),
    'kit': ('trim', rgb(238, 238, 234)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
STAND.add('well')
K, HALF, OVER, SLAB, STOREY = 0.33, 5.35, 0.45, 0.24, 2.6
LONG = 9.05                      # from the wall two halves share to the far edge of the roof
# Each building: flats or townhouses, its middle and turn (the front at +v), where the halves meet, the ridge's height,
# and how far across it stands on the first half (towards -u) and the second.
ROWS = {
    'A': ('flats', (1362.08, 580.7, 170.0), -2.5, 91.23, (None, 0.15)),
    'B': ('town', (1346.32, 582.13, 169.0), 2.0, 91.94, (0.84, -0.57)),
    'C': ('town', (1324.0, 585.4, 170.5), -0.8, 92.12, (2.4, 0.8)),
    'D': ('town', (1307.27, 582.27, -99.5), -0.15, 92.14, (-1.39, 0.2)),
    'E': ('town', (1311.12, 605.63, -99.0), 0.6, 89.38, (-1.38, 0.2)),
    'G': ('flats', (1352.57, 605.36, 170.0), 1.5, 88.52, (-0.42, -1.8)),
    'H': ('town', (1341.86, 627.92, 80.0), 0.55, 87.8, (3.01, 1.4)),
    'J': ('flats', (1322.93, 629.2, 171.0), 0.4, 87.87, (-0.2, 1.2)),
    'K': ('town', (1304.36, 626.92, -99.0), -1.85, 87.85, (-1.4, 0.2)),
    'L': ('town', (1305.14, 647.5, -99.5), -0.9, 86.6, (-0.21, -1.8)),
    'M': ('flats', (1309.4, 670.85, 169.0), 0.3, 84.23, (-0.17, -1.39)),
    'N': ('flats', (1328.87, 666.58, 169.5), 0.2, 84.2, (0.3, -1.0)),
    'P': ('flats', (1347.44, 653.55, 170.5), 0.6, 84.81, (0.2, -1.2)),
    'Q': ('flats', (1366.0, 644.07, 170.5), 0.4, 85.14, (0.2, -1.21)),
}
HIGH = ROWS[WHICH[0]][3] if WHICH != 'F' else 87.4
place(X0, Z0, SEAT)


def courses(low, mat):
    """White vinyl boards from `low` up: a shadow line every 40 cm, the lines level right round the building."""
    if mat != 'boards':
        return [(99, mat)]
    first = math.ceil((low - up(HIGH) + 8) / 0.4)
    lines = [up(HIGH) - 8 + 0.4 * k for k in range(first, 22)]
    return [b for z in lines for b in ((z, 'boards'), (z + 0.035, 'line'))] + [(99, 'boards')]


def under_gable(sd, rule, slab, ends):
    """The boards' shadow lines on the part of a wall above its lower end, as wide as the roof leaves them."""
    tops = [(s, rule(*sd.at(s)) - slab) for s in [sd.L * k / 60 for k in range(61)]]
    for a, b in ends:
        part = [(s, h) for s, h in tops if a - 1e-6 <= s <= b + 1e-6]
        low = min(part[0][1], part[-1][1])
        for z, m in courses(low + 0.05, 'boards')[:-1:2]:
            on = [s for s, h in part if h > z + 0.04]
            if len(on) > 1:
                face(sd, on[0], on[-1], z, z + 0.035, 'line', 0.015)


def boards(p, q, rule, slab, peak=None, corners=(True, True)):
    """A boarded wall on its concrete foot under a roof slab, with white corner boards."""
    sd = Side(p, q)
    g = max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + 0.12
    wall(p, q, rule, [(g, 'foot')] + courses(g + 0.05, 'boards'), over=slab, peak=peak)
    under_gable(sd, rule, slab, ((0, peak), (peak, sd.L)) if peak else ((0, sd.L),))
    for s, on in ((0.07, corners[0]), (sd.L - 0.07, corners[1])):
        if on:
            box(sd, s - 0.07, s + 0.07, 0, 0.05, seen(sd, s) + 0.1, rule(*sd.at(s)) - slab, 'white', skip='KTB')
    return sd


class Half:
    """One half of a building. Its points are (t, d): t metres from the wall the halves share, d across from the ridge
    (the front at +d); the two halves are mirror images."""
    def __init__(self, frame, split, hr, vr, hand):
        self.F, self.split, self.vr, self.hand, self.hr = turned(*frame), split, vr, hand, up(hr)
        self.f1 = self.hr - 6.85

    def at(self, t, d):
        return self.F(self.split + self.hand * t, self.vr + d)

    def side(self, p, q):
        """The two ends of a wall given anticlockwise for the second half, put right for either."""
        a, b = self.at(*p), self.at(*q)
        return (a, b) if self.hand > 0 else (b, a)

    def along(self, sd, s):
        """A place along a wall, measured from the end given first."""
        return s if self.hand > 0 else sd.L - s

    def main(self, x, y):
        return self.hr - K * abs(self.d(x, y))

    def d(self, x, y):
        o = self.F(0, 0)
        return (Vector((x, y)) - o).dot(self.F(0, 1) - o) - self.vr

    def slab(self, t0, t1, d0, d1, rule, thick=SLAB):
        roof([self.at(t0, d0), self.at(t1, d0), self.at(t1, d1), self.at(t0, d1)], rule, thick)

    def lap(self, p, q, rule=None, slab=SLAB, peak=None, corners=(False, False)):
        a, b = self.side(p, q)
        if self.hand < 0:
            corners = corners[::-1]
            peak = None if peak is None else Side(a, b).L - peak
        return boards(a, b, rule or self.main, slab, peak=peak, corners=corners)

    def part(self, p, q, low, high, mat='boards', rule=None):
        """A piece of wall between two heights (or up to a roof)."""
        a, b = self.side(p, q)
        sd = wall(a, b, rule or high, courses(low, mat), foot=low, over=SLAB if rule else 0.0)
        if rule and mat == 'boards':
            under_gable(sd, rule, SLAB, ((0, sd.L),))
        return sd


def vent(sd, s, z):
    louvre(sd, s - 0.28, s + 0.28, z, z + 0.62, 'vent')


def plate(sd, s, z):
    face(sd, s - 0.2, s + 0.2, z - 0.34, z + 0.34, 'pale', 0.04)
    text(sd, s, 0.055, z, WHICH[0], 0.36, 'teal')


def flats(h, lettered):
    """Two flats, one over the other: the stair to the upper one under its own steep roof at the far end, the door to
    the lower one beneath it."""
    f1, f2, hr = h.f1, h.f1 + STOREY, h.hr
    t1, t2, df, db = LONG - 0.3, LONG - 1.75, HALF - OVER, OVER - HALF   # far wall, front part's end, front, back
    top, fall = hr - 2.25, 0.67
    stair = lambda x, y: top - fall * (h.d(x, y) - 1.0)
    h.slab(0, LONG, -HALF, 0, h.main)
    h.slab(0, t2 + 0.3, 0, HALF, h.main)
    h.slab(t2 + 0.3, LONG, 0, 1.1, h.main)
    h.slab(t2 - 0.02, LONG - 0.1, 0.9, 5.15, stair, 0.18)
    # the front, its windows in two rows and the downpipe between
    front = h.lap((0, df), (t2, df), corners=(True, True))
    at = lambda s: h.along(front, s)
    for fz in (f1, f2):
        for s, w in ((2.3, 1.2), (4.35, 1.85)):
            lo = max(fz + 0.95, seen(front, at(s)) + 0.3)
            panes(front, at(s), lo, w, fz + 2.15 - lo)
    pipe(front, at(3.2), seen(front, at(3.2)), h.main(*front.at(0)) - SLAB)
    box(front, at(0.8) - 0.12, at(0.8) + 0.12, 0, 0.2, f2 + 1.9, f2 + 2.15, 'light', skip='KT')
    h.lap((0, db), (0, df), peak=-db)
    # the end of the front part, behind the stair, and the wall across the landing
    h.part((t2, df), (t2, -0.8), min(ground(*h.at(t2, d)) for d in (df, 0)) - 0.4, None, rule=h.main)
    h.part((t2, -0.8), (t1, -0.8), ground(*h.at(t2, -0.8)) - 0.4, hr - 0.5, 'well')
    # the far wall: whole behind the ridge; in front, only as high as the stair's roof, with the way in to the lower door
    low = max(ground(*h.at(t1 + 0.3, d)) for d in (0.9, 0, -0.6)) + 0.06
    a, b = 0.75, -0.55
    end = h.lap((t1, b), (t1, db), corners=(False, True))
    vent(end, h.along(end, 0.7), hr - 1.55)
    sd = h.part((t1, a), (t1, b), low + 2.15, None, rule=h.main)
    h.part((t1, 0.95), (t1, a), low - 0.5, None, rule=h.main)
    g = min(ground(*h.at(t1, d)) for d in (0.95, df)) - 0.5
    h.part((t1, df), (t1, 0.95), g, None, rule=lambda x, y: stair(x, y) + 0.06)
    f = h.part((t1 - 0.12, 0.95), (t1 - 0.12, df), g, None, 'well', rule=lambda x, y: stair(x, y) + 0.06)
    inner = Side(*h.side((t2, 0.85), (t2, -0.75)))
    door(inner, inner.L / 2 - 0.44, inner.L / 2 + 0.44, low + 0.02, 2.02, mat='teal', out=0.02)
    plate(end, h.along(end, 0.32), low + 1.6)
    quad(*[(*h.at(t, d), low) for t, d in (((t2, 0.9), (t1 + 0.9, 0.9), (t1 + 0.9, -0.8), (t2, -0.8)) if h.hand > 0 else ((t2, -0.8), (t1 + 0.9, -0.8), (t1 + 0.9, 0.9), (t2, 0.9)))], 'foot')
    # the window over the stair, looking out to the front
    over = h.part((t2, 0.95), (t1, 0.95), top - 0.2, None, rule=h.main)
    panes(over, over.L / 2, top + 0.45, 0.9, 0.9)
    # the stair: open treads up to the landing, and the post beside them
    way = Side(*h.side((t2, df), (t1 - 0.12, df)))
    foot = seen(way, way.L / 2, 0.3)
    n = 13
    for k in range(1, n):
        z, o = foot + (f2 - foot) * k / n, -(df - 0.95) * (k - 0.6) / n
        box(way, 0.03, way.L, o - 0.3, o, z - 0.06, z, 'tread', skip='KLR')
    lid = [(*way.at(s, o), f2) for s, o in ((0, -5.7), (way.L, -5.7), (way.L, 0.95 - df), (0, 0.95 - df))]
    quad(*reversed(lid), 'deck')
    quad(*[(x, y, z - 0.2) for x, y, z in lid], 'under')
    box(way, way.L - 0.02, way.L + 0.2, -0.14, 0.04, foot - 0.4, stair(*way.at(0)) - 0.15, 'white', skip='KTB')
    box(way, -0.06, way.L + 0.2, -0.06, 0.05, stair(*way.at(0)) - 0.34, stair(*way.at(0)) - 0.14, 'white', skip='KT')
    # behind: the store rooms under the roof's longer part, and a deck beside them
    w, out = 3.15, 1.85
    h.slab(-0.05, w + 0.3, -HALF - out + 0.15, -HALF, h.main)
    store = h.lap((w, db - out), (0, db - out), corners=(True, True))
    h.lap((0, db - out), (0, db))
    beside = h.lap((w, db), (w, db - out))
    rear = h.lap((t1, db), (w, db), corners=(True, False))
    at = lambda t: h.along(rear, t1 - t)
    for i, fz in enumerate((f1, f2)):
        door_at, lo = at(w + 1.5), max(fz, seen(rear, at(w + 1.5)) + 0.06) if i == 0 else fz
        panes(rear, at(w + 0.55), fz + 1.1, 0.65, 1.0)
        door(rear, door_at - 0.43, door_at + 0.43, lo + 0.03, 2.03, mat='teal', glass=0.35)
        panes(rear, at(6.6), fz + 0.8, 1.7, 1.35)
        m = beside.L / 2
        door(beside, m - 0.42, m + 0.42, lo + 0.03, 2.0, mat='teal')
    a, b = sorted((at(w + 0.02), at(w + 4.3)))
    box(rear, a, b, 0, out, f2 - 0.28, f2 - 0.03, 'deck', skip='K')
    edge = rear.part(a, b, out)
    bars(edge, 0.03, edge.L - 0.03, f2, 'white', every=0.26)
    e = Side(*h.side((w + 4.3, db), (w + 4.3, db - out)))
    bars(e, 0.03, e.L, f2, 'white', every=0.3)
    s = at(w + 4.2)
    box(rear, s - 0.07, s + 0.07, out - 0.16, out - 0.02, seen(rear, s, out) - 0.3, f2 + 1.05, 'white', skip='TB')
    z = max(seen(rear, s, o) for s in (a, b) for o in (0.3, out)) + 0.05
    box(rear, a, b, 0, out, z - 0.6, z, 'foot', skip='KB')


def town(h, lettered):
    """Two townhouses, mirror images: their doors set back under the upper floor at the two ends, their sheds side by
    side behind."""
    f1, f2 = h.f1, h.f1 + STOREY
    t1, df, db, deep, wide = LONG - 0.3, HALF - OVER, OVER - HALF, 1.05, 1.4
    h.slab(0, LONG, -HALF, 0, h.main)
    h.slab(0, LONG, 0, HALF, h.main)
    sill = f1 + 2.42                                     # the underside of the upper floor over the doors
    m = t1 / 2
    upper = h.part((0, df), (t1, df), sill, None, rule=h.main)
    lower = h.lap((wide, df), (t1 - wide, df), rule=lambda x, y: sill + 0.01, slab=0, corners=(True, True))
    for s in (0.07, upper.L - 0.07):
        box(upper, s - 0.07, s + 0.07, 0, 0.05, sill, h.main(*upper.at(s)) - SLAB, 'white', skip='KTB')
    face(upper, 0, upper.L, sill - 0.02, sill + 0.14, 'white', 0.02)
    for a, b, near in ((0, wide, 0), (t1 - wide, t1, 1)):
        back = h.lap((a, df - deep), (b, df - deep), rule=lambda x, y: sill + 0.01, slab=0)
        h.lap(*(((b, df - deep), (b, df)) if not near else ((a, df), (a, df - deep))), rule=lambda x, y: sill + 0.01, slab=0)
        under = [(*back.at(s, o), sill) for s, o in ((0, 0), (0, deep), (back.L, deep), (back.L, 0))]
        quad(*reversed(under), 'under')
        c = back.L / 2
        z = max(f1, seen(back, c, 0.5) + 0.08)
        door(back, c - 0.45, c + 0.45, z + 0.02, 2.03, mat='teal')
        box(back, 0, back.L, 0, deep + 0.3, min(seen(back, c, 1.4), z) - 0.5, z, 'foot', skip='KB')
        steps(back, 0.1, back.L - 0.1, z - 0.17, mat='foot', out=deep + 0.3)
    for side in (-1, 1):
        s = h.along(lower, m - wide + side * 0.85)
        panes(lower, s, max(f1 + 1.05, seen(lower, s) + 0.3), 0.95, 1.05)
        panes(upper, h.along(upper, m + side * 2.45), f2 + 0.95, 1.4, 1.2)
    pipe(upper, h.along(upper, m), seen(lower, lower.L / 2), h.main(*upper.at(0)) - SLAB)
    if lettered:
        plate(lower, h.along(lower, 0.45), f1 + 1.6)
    # the ends: blank, with the vent
    h.lap((0, db), (0, df - deep), peak=-db)
    h.part((0, df - deep), (0, df), sill, None, rule=h.main)
    end = h.lap((t1, df - deep), (t1, db), peak=df - deep, corners=(False, True))
    h.part((t1, df), (t1, df - deep), sill, None, rule=h.main)
    vent(end, h.along(end, df - deep), h.hr - 1.55)
    # behind
    rear = h.lap((t1, db), (0, db), corners=(True, True))
    at = lambda s: h.along(rear, t1 - m - s)
    for side in (-1, 1):
        s = at(side * 1.98)
        z = max(f1, seen(rear, s) + 0.06)
        door(rear, s - 0.43, s + 0.43, z + 0.03, 2.03, mat='teal', glass=0.35)
        panes(rear, at(side * 3.45), f1 + 0.8, 1.3, 1.35)
        panes(rear, at(side * 2.6), f2 + 0.95, 1.7, 1.2)
        a, b = sorted((at(side * 1.4), at(side * 4.0)))
        low = min(seen(rear, k, 2.2) for k in (a, b))
        if z - low < 0.6:
            box(rear, a, b, 0, 2.2, low - 0.4, z, 'foot', skip='KB')
            continue
        # where the hill falls away, a deck on posts
        box(rear, a, b, 0, 2.2, z - 0.25, z, 'deck', skip='K')
        bars(rear.part(a, b, 2.2), 0.03, b - a - 0.03, z, 'white', every=0.26)
        e = Side(rear.at(a, 0), rear.at(a, 2.2)) if at(side * 4.0) < s else Side(rear.at(b, 2.2), rear.at(b, 0))
        bars(e, 0.03, e.L, z, 'white', every=0.3)
        for k in (a + 0.08, b - 0.08):
            box(rear, k - 0.07, k + 0.07, 2.02, 2.16, seen(rear, k, 2.1) - 0.3, z + 1.05, 'white', skip='TB')
    shed = lambda x, y: f1 + 2.75 + 0.33 * (h.d(x, y) - db)
    w, out = 1.35, 2.35
    h.slab(m - w - 0.2, m + w + 0.2, db - out - 0.2, db, shed, 0.16)
    h.lap((m + w, db - out), (m - w, db - out), rule=shed, slab=0.16, corners=(True, True))
    for p, q in (((m + w, db), (m + w, db - out)), ((m - w, db - out), (m - w, db))):
        sd = h.lap(p, q, rule=shed, slab=0.16)
        z = max(f1, seen(sd, sd.L / 2) + 0.06)
        door(sd, sd.L / 2 - 0.4, sd.L / 2 + 0.4, z, 1.85, mat='teal')


def hall():
    """The small hall: one slope, high to the south, with a flat porch round that corner."""
    F = turned(1324.9, 610.35, -9.5)
    rule = lambda x, y: up(85.85) + K * (Vector((x, y)) - F(0, 0)).dot(F(0, 1) - F(0, 0))
    u0, u1, v0, v1 = -5.3, 4.75, -5.3, 4.75
    roof([F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], rule, SLAB)
    a, b, c, d = u0 + 0.3, u1 - 0.1, v0 + 0.4, v1 - 0.1
    for p, q in (((a, d), (b, d)), ((b, d), (b, c)), ((b, c), (a, c)), ((a, c), (a, d))):
        sd = boards(F(*p), F(*q), rule, SLAB)
        z = seen(sd, sd.L / 2) + 0.1
        if p == (a, d):
            z = seen(sd, 7.2) + 0.08
            door(sd, 6.5, 7.9, z, 2.1, mat='teal', glass=0.3)
            panes(sd, 2.6, z + 0.95, 1.8)
            for s in (2.0, 5.0, 8.0):
                panes(sd, s, z + 3.5, 1.7, 0.8)
        elif p != (b, c):
            for s in (sd.L * 0.3, sd.L * 0.7):
                panes(sd, s, z + 1.0, 1.3, 1.1)
    porch = lambda x, y: up(83.65)
    roof([F(-1, 4.65), F(4.75, 4.65), F(4.75, 6.4), F(-1, 6.4)], porch, 0.28)
    roof([F(4.65, -1.5), F(7, -1.5), F(7, 6.4), F(4.65, 6.4)], porch, 0.28)
    for u, v in ((-0.8, 6.2), (3.0, 6.2), (6.8, 6.2), (6.8, 2.4), (6.8, -1.3)):
        p = F(u, v)
        tube(p, 0.1, ground(*p) - 0.3, up(83.4), 'white', n=6, top=False)


if WHICH == 'F':
    hall()
else:
    kind, frame, split, hr, ridges = ROWS[WHICH[0]]
    for k, vr in enumerate(ridges):
        if vr is not None and (WHICH in 'AC' or WHICH[1] == str(k + 1)):
            (flats if kind == 'flats' else town)(Half(frame, split, hr, vr, 1 if k else -1), k == 1)

finish('columbia_village_' + WHICH.lower(), MATS, __file__, high=5.8, floor=0.0)
