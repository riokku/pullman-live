# Builds Chief Joseph Village, WSU's apartments on Chief Joseph Drive, for Pullman Live (decision 0368): six buildings
# (A to F) of sections that step back and forth along the drive, each with a glazed stair between its bedrooms.
#
# From the 2024 lidar survey's own points: every section's ridge, height and ends, the shallower pitch over the decks
# behind, the small gables over the stairs, the lean-tos at the ends, and the screens and long south wings of B, C, E
# and F. From the photo on the university housing page (E's front): grey boards, the brick red band under the eaves and
# the framed red panels, cream windows in dark trim, the stair's glass wall, its door and lettering. From the floor
# plans there (B to F): every wall, window, deck, store cupboard and stair, and which flats each stair serves.
# Estimates: no photo shows the south side, so its colours and railings follow the front; A has no plan, and follows D,
# whose balconies the survey shows on both.
#
# usage: python -I chief_joseph_village.py <ground.json> <out.blend> <out.glb> <building and section: E4> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs --at <x,z> --grid 2 --margin 12 --around --json; x and z are that
#   piece's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/chief_joseph_village_e4.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *
import village_kit

WHICH, SEAT, X0, Z0 = ARGS[3].upper(), *map(float, ARGS[4:7])
LETTER = WHICH[0]
MATS = {
    'boards': ('trim', rgb(150, 142, 146)),
    'line': ('trim', rgb(112, 104, 108)),
    'red': ('trim', rgb(172, 94, 86)),
    'foot': ('trim', rgb(168, 162, 156)),
    'dark': ('trim', rgb(78, 56, 58)),
    'cream': ('trim', rgb(236, 226, 210)),
    'white': ('trim', rgb(252, 250, 246)),
    'roof': ('shingle', rgb(122, 102, 90)),
    'fascia': ('trim', rgb(86, 68, 66)),
    'fascia2': ('trim', rgb(86, 68, 66)),
    'under': ('trim', rgb(176, 166, 158)),
    'floor': ('stone', rgb(172, 166, 158)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
LINES.update(boards='line')
K, KNEE, SLAB = 0.38, 5.0, 0.2
# Each building's turn and the middle of its frame, then its pieces. `whole`: a section from x a to b under a ridge at z
# and height h, over the ground g behind. `west`: the part with the long south wing, from its outer corner. `lean`: a
# lean-to from x a (high, at the building) to b (low). `ell`: a lower gabled part at the end.
B = {
    'A': (0.2, (1545, -1210), {
        1: [('whole', 1512.9, 1529.2, -1210.24, 89.07, 77.8, ''), ('lean', 1512.9, 1508.7, -1212.6, -1206.4, 85.3, 84.1)],
        2: [('whole', 1529.2, 1544.6, -1208.68, 89.07, 77.85, '')],
        3: [('whole', 1544.6, 1561.1, -1210.27, 89.68, 78.45, '')],
        4: [('whole', 1561.1, 1577.0, -1206.61, 89.68, 78.45, ''), ('lean', 1577.0, 1582.5, -1208.8, -1202.6, 86.5, 84.6)]}),
    'B': (0.5, (1615, -1205), {
        1: [('west', 1587.5, 1, -1204.47, 89.7, -1203.47, 89.34, 79.15, 1608.4, 'B 1-8')],
        2: [('whole', 1608.4, 1624.6, -1205.64, 90.28, 79.6, 'B 9-14')],
        3: [('whole', 1624.6, 1640.9, -1201.74, 90.88, 80.27, 'B 15-20'), ('ell', 1640.9, 1646.5, -1204.8, -1195.9, -1200.16, 89.85, None)]}),
    'C': (0.5, (1710, -1202), {
        0: [('west', 1681.5, 1, -1201.24, 94.14, -1200.37, 93.76, 83.25, 1702.5, 'C 1-8'),
            ('whole', 1702.5, 1718.3, -1204.74, 93.52, 83.03, 'C 9-14'),
            ('whole', 1718.3, 1734.8, -1202.92, 93.51, 83.03, 'C 15-20'),
            ('ell', 1734.8, 1740.2, -1205.6, -1197.5, -1201.46, 92.45, (-1191.5, 86.6))]}),
    'D': (0.5, (1765, -1200), {
        1: [('whole', 1750.2, 1766.3, -1201.18, 91.97, 81.26, 'D 1-6'), ('lean', 1750.2, 1746.2, -1203.6, -1197.1, 87.9, 86.8)],
        2: [('whole', 1766.3, 1782.7, -1199.35, 91.92, 81.5, 'D 7-12'), ('lean', 1782.7, 1786.8, -1201.6, -1195.2, 88.1, 86.6)]}),
    'E': (0.5, (1828, -1201), {
        1: [('west', 1791.6, 1, -1198.9, 91.91, -1197.81, 91.52, 81.2, 1812.4, 'E 1-8')],
        2: [('whole', 1812.4, 1828.4, -1202.48, 91.89, 81.4, 'E 9-14')],
        3: [('whole', 1828.4, 1844.6, -1200.66, 91.88, 81.4, 'E 15-20')],
        4: [('whole', 1844.6, 1860.9, -1202.29, 91.87, 81.42, 'E 21-26'), ('lean', 1860.9, 1864.8, -1204.8, -1198.3, 88.2, 86.7),
            ('lean', 1860.9, 1864.8, -1198.3, -1194.2, 85.8, 84.4)]}),
    'F': (-11.7, (1897.6, -1202), {0: [('fan',)]}),
}
ANGLE, (CX, CZ), PIECES = B[LETTER]
place(X0, Z0, SEAT)
F0 = turned(CX, CZ, ANGLE)
AXIS = F0(0, 1) - F0(0, 0)
OLD = LETTER in 'AD'


class Strip:
    """A length of building under one ridge: points are (u, d), d out from under the ridge, the drive at -d."""
    def __init__(self, r, h, g):
        self.r, self.top = r, up(h)
        self.f0 = up(g) + 0.15
        self.tall = (self.top - 2.65 - self.f0) / 3
        self.band = self.f0 + 2 * self.tall + 1.15

    def at(self, u, d):
        return F0(u, self.r + d)

    def main(self, x, y):
        d = (Vector((x, y)) - self.at(0, 0)).dot(AXIS)
        if d > KNEE and not OLD:
            return self.top - K * KNEE - 0.2 * (d - KNEE)
        return self.top - K * abs(d)

    def level(self, k):
        return self.f0 + self.tall * k

    def slab(self, u0, u1, d0, d1, rule=None, thick=SLAB):
        roof([self.at(u0, d0), self.at(u1, d0), self.at(u1, d1), self.at(u0, d1)], rule or self.main, thick)

    def clad(self, p, q, rule=None, over=SLAB, band=True, lines=True, foot=None):
        """A wall of grey boards, brick red from the band up, on a low concrete foot."""
        a, b = self.at(*p), self.at(*q)
        rule = rule or self.main
        sd = Side(a, b)
        g = max(seen(sd, s) for s in (0.1, sd.L / 2, sd.L - 0.1)) + 0.12
        tops = [rule(*sd.at(s)) - over for s in (0, sd.L)]
        bands = [(g, 'foot')] + ([(self.band, 'boards'), (99, 'red')] if band and max(tops) > self.band else [(99, 'boards')])
        wall(a, b, rule, bands, over=over, foot=foot)
        if lines:
            head = min(min(tops), self.band if band else 99)
            for z, _ in courses(g + 0.05, 'boards')[:-1:2]:
                if z + 0.04 < head:
                    face(sd, 0, sd.L, z, z + 0.035, 'line', 0.015)
        return sd

    def end(self, u, far, near, way, **more):
        """A whole end wall, from -near to far, seen from side `way`."""
        stops = [-near, 0, far] if OLD or far <= KNEE else [-near, 0, KNEE, far]
        for a, b in zip(stops, stops[1:]):
            self.clad(*(((u, b), (u, a)) if way > 0 else ((u, a), (u, b))), **more)


def pane(sd, s, z, w=1.25, h=1.45, low=True):
    """A cream sliding window in a dark surround, with the small lights along its foot."""
    face(sd, s - w / 2 - 0.16, s + w / 2 + 0.16, z - 0.16, z + h + 0.16, 'dark', 0.035)
    face(sd, s - w / 2 - 0.05, s + w / 2 + 0.05, z - 0.05, z + h + 0.05, 'cream', 0.045)
    face(sd, s - w / 2, s + w / 2, z, z + h, glow(), 0.055)
    face(sd, s - 0.035, s + 0.035, z, z + h, 'cream', 0.065)
    if low:
        face(sd, s - w / 2, s + w / 2, z + h * 0.34, z + h * 0.34 + 0.05, 'cream', 0.065)


def triple(sd, s, z, w=2.7, h=1.6):
    """Three big lights side by side in a dark frame."""
    face(sd, s - w / 2 - 0.12, s + w / 2 + 0.12, z - 0.12, z + h + 0.12, 'dark', 0.035)
    for k in range(3):
        a = s - w / 2 + k * w / 3
        face(sd, a + 0.05, a + w / 3 - 0.05, z, z + h, glow(), 0.055)


def front(st, u0, u1, near, spots):
    """The bedrooms' wall on the drive: windows in twos, the lower two floors' in a framed red panel."""
    sd = st.clad((u1, -near), (u0, -near))
    at = lambda u: u1 - u
    s0, s1 = sorted(at(u) for u in (spots[0], spots[-1]))
    gs = max(seen(sd, s) for s in (s0, (s0 + s1) / 2, s1))
    for k, mat, out in ((0.12, 'dark', 0.015), (0, 'red', 0.025)):
        face(sd, s0 - 0.95 - k, s1 + 0.95 + k, gs + 0.1, st.level(1) + 2.42 + k, mat, out)
    for u in spots:
        for k in range(3):
            z = st.level(k) + 0.78
            if k == 0 and gs + 0.2 > z:
                z = gs + 0.22
                if st.level(0) + 2.15 - z > 0.35:
                    pane(sd, at(u), z, h=st.level(0) + 2.15 - z, low=False)
                continue
            pane(sd, at(u), z)
    return sd


def overhang(st, u0, u1, near, back, spots):
    """Bedrooms whose top floor hangs out over the two below."""
    z = st.level(2) - 0.25
    edge = lambda x, y: z
    low = Strip(st.r, 99, 0)
    low.f0, low.tall, low.band = st.f0, st.tall, 99
    wall(st.at(u1, -near), st.at(u0, -near), st.main, [(st.band, 'boards'), (99, 'red')], foot=z, over=SLAB)
    top = Side(st.at(u1, -near), st.at(u0, -near))
    for k in range(3):
        face(top, 0, top.L, z + 0.3 + 0.4 * k, z + 0.335 + 0.4 * k, 'line', 0.015)
    quad(*[(*st.at(u, -d), z) for u, d in ((u0, near), (u1, near), (u1, near - back), (u0, near - back))], 'under')
    sd = low.clad((u1, -near + back), (u0, -near + back), edge, 0, band=False)
    at = lambda u: u1 - u
    s0, s1 = sorted(at(u) for u in spots)
    gs = max(seen(sd, s) for s in (s0, s1))
    for k, mat, out in ((0.12, 'dark', 0.015), (0, 'red', 0.025)):
        face(sd, s0 - 0.95 - k, s1 + 0.95 + k, gs + 0.1, st.level(1) + 2.1 + k, mat, out)
    for u in spots:
        pane(top, at(u), st.level(2) + 0.78)
        pane(sd, at(u), st.level(1) + 0.62)
        if st.level(0) + 1.85 > gs + 0.2:
            pane(sd, at(u), gs + 0.22, h=st.level(0) + 2.05 - gs, low=False)


def glazing(sd, s, z, top, words, wide=2.3):
    """The stair's glass wall: a door and its side light, and above them six panes in dark frames."""
    face(sd, s - wide / 2 - 0.1, s + wide / 2 + 0.1, z, top, 'dark', 0.03)
    w = wide / 2
    for a, b, lo in ((s - w + 0.05, s - 0.1, 0.12), (s + 0.14, s + w - 0.16, 0.25)):
        face(sd, a, b, z + lo, z + 2.1, glow(), 0.05)
    box(sd, s + 0.2, s + 0.26, 0.05, 0.1, z + 0.85, z + 1.25, 'cream', skip='KTB')
    rows = (top - 0.12 - (z + 2.5)) / 3
    for k in range(3):
        for a, b in ((s - w + 0.05, s - 0.05), (s + 0.05, s + w - 0.05)):
            face(sd, a, b, z + 2.5 + rows * k, z + 2.5 + rows * (k + 1) - 0.09, glow(), 0.05)
    if words:
        head, tail = words.split(' ')
        text(sd, s + 0.17, 0.08, z + 2.86, head, 0.44, 'white')
        text(sd, s + 0.76, 0.08, z + 2.78, tail, 0.2, 'white')


def stair(st, c, near, out, words, half=1.42):
    """The stair's bay with its own small gable, standing forward of the bedrooms."""
    far = near + out
    crest = st.top - 1.65
    gable_ = lambda x, y: crest - 0.4 * abs((Vector((x, y)) - st.at(c, 0)).dot(st.at(1, 0) - st.at(0, 0)))
    back = 1.65 / K
    for a, b in ((c - half - 0.62, c), (c, c + half + 0.62)):
        st.slab(a, b, -far - 0.75, -back, gable_, 0.18)
    sd = Side(st.at(c + half, -far), st.at(c - half, -far))
    g = max(seen(sd, s) for s in (0.3, half, 2 * half - 0.3))
    for p, q in (((c + half, -far), (c, -far)), ((c, -far), (c - half, -far))):
        st.clad(p, q, gable_, 0.18, lines=False)
    for p, q in (((c + half, -near + 0.1), (c + half, -far)), ((c - half, -far), (c - half, -near + 0.1))):
        st.clad(p, q, gable_, 0.18)
    z = g + 0.05
    glazing(sd, half, z, crest - 0.4 * 1.3 - 0.4, words)
    box(sd, half - 1.3, half + 1.3, 0, 1.2, min(seen(sd, s, 1.2) for s in (0.2, 2 * half - 0.2)) - 0.3, z, 'floor', skip='KB')
    for s in (half - 1.38, half + 1.38):
        box(sd, s - 0.07, s + 0.07, 0, 0.09, g - 0.1, crest - 0.4 * 1.45 - 0.2, 'dark', skip='KTB')


def railing(st, p, q, z):
    bars(Side(st.at(*p), st.at(*q)), 0, (st.at(*q) - st.at(*p)).length, z, 'dark', every=0.5)


def deck(st, a, b, far):
    """The south side of one stack of flats: each floor's deck set in between two store cupboards."""
    w, back = 1.4, far - 1.5
    for p, q in ((a, a + w), (b - w, b)):
        st.clad((p, far), (q, far))
    st.clad((a + w, far), (a + w, back), lines=False)
    st.clad((b - w, back), (b - w, far), lines=False)
    sd = Side(st.at(a + w, back), st.at(b - w, back))
    wall(st.at(a + w, back), st.at(b - w, back), st.main, [(99, 'red')], over=SLAB)
    edge = Side(st.at(a + w, far), st.at(b - w, far))
    for k in range(3):
        z = st.level(k)
        if not k:
            z = max([z] + [seen(sd_, s) + 0.06 for sd_ in (sd, edge) for s in (0, sd_.L / 2, sd_.L)])
        opening(sd, z)
        if k:
            box(edge, 0, edge.L, -1.5, 0.02, z - 0.24, z + 0.02, 'foot', skip='KLR')
            railing(st, (a + w, far - 0.05), (b - w, far - 0.05), z)
        else:
            box(edge, 0, edge.L, -1.5, 0.02, min(seen(edge, 0), seen(edge, edge.L)) - 0.3, z, 'floor', skip='KBLR')
            steps(edge, edge.L / 2 - 0.9, edge.L / 2 + 0.9, z - 0.17, mat='floor', out=0.02)


def opening(sd, z, mid=None):
    """A living room's sliding glass door and the window beside it."""
    s = sd.L / 2 if mid is None else mid
    face(sd, s - 2.25, s + 0.35, z + 0.03, z + 2.2, 'dark', 0.03)
    for a in (s - 2.15, s - 0.9):
        face(sd, a, a + 1.17, z + 0.12, z + 2.1, glow(), 0.05)
    pane(sd, s + 1.45, z + 0.7, 1.5, 1.35)


def balconies(st, a, b, far, spots, wide=4.2, deep=1.25):
    """A flat south wall with a balcony hung from each flat's upper floors."""
    sd = st.clad((a, far), (b, far))
    for c in spots:
        s = c - a
        for k in range(3):
            z = st.level(k)
            opening(sd, z, s)
            if not k:
                box(sd, s - wide / 2, s + wide / 2, 0, deep, min(seen(sd, s + m, deep) for m in (-2, 2)) - 0.3, max(z, seen(sd, s) + 0.06), 'floor', skip='KB')
                continue
            box(sd, s - wide / 2, s + wide / 2, 0, deep, z - 0.22, z, 'foot', skip='K')
            p, q = c - wide / 2, c + wide / 2
            railing(st, (p, far + deep - 0.05), (q, far + deep - 0.05), z)
            railing(st, (q - 0.03, far + deep), (q - 0.03, far), z)
            railing(st, (p + 0.03, far), (p + 0.03, far + deep), z)


def whole(a, b, r, h, g, words):
    """One whole section: two stacks of flats either side of a stair."""
    a, b, r = a - CX, b - CX, r - CZ
    st = Strip(r, h, g)
    c = (a + b) / 2
    near, far = 6.35, 6.1 if OLD else 7.1
    for p, q in ((-near - 0.65, 0),) + (((0, far + 0.5),) if OLD else ((0, KNEE), (KNEE, far + 1.1))):
        st.slab(a - 0.02, b + 0.02, p, q)
    set_back = 0.7 if WHICH == 'E4' else 0
    front(st, a, c - 1.42, near, (a + 2.3, a + 4.3))
    if set_back:
        # the flats east of this stair stand back under the top floor
        overhang(st, c + 1.42, b, near, set_back, (b - 4.3, b - 2.3))
    else:
        front(st, c + 1.42, b, near, (b - 4.3, b - 2.3))
    stair(st, c, near, 0.65, words)
    if OLD:
        balconies(st, a, b, far, (c - 3.9, c + 3.9))
    else:
        deck(st, a, c, far)
        deck(st, c, b, far)
    st.end(b, far, near, 1)
    st.end(a, far, near, -1)


def west(x, way, r, h, r0, h0, g, x1, words):
    """The end with the community room: a living room behind a tall screen, two bedrooms, the stair, and the long wing."""
    r, r0 = r - CZ, r0 - CZ
    wing(x - CX, way, Strip(r, h, g), Strip(r0, h0, g), 5.1, 5.2, 6.3, (11.6, 14.4), 2.6, x1 - CX, words)


def wing(x, m, st, low, near0, near1, near2, bay, out, x1, words):
    """The wing's outer corner is at u = x; t runs inward along the building from there, whichever way that is."""
    U = lambda t: x + m * t
    end = abs(x1 - x)

    def side(s, p, q, **more):
        p, q = (U(p[0]), p[1]), (U(q[0]), q[1])
        return s.clad(*((p, q) if m > 0 else (q, p)), **more)

    def pair(a, b):
        return tuple(sorted((U(a), U(b))))

    dr = low.r - st.r
    low.slab(*pair(-0.4, 5.0), -near0 - 0.6, 0)
    st.slab(*pair(-0.4, 5.02), dr, KNEE)
    st.slab(*pair(5.0, end), -near1 - 0.65, 0)
    st.slab(*pair(bay[1], end), -near2 - 0.65, -near1 - 0.6)
    st.slab(*pair(5.0, end), 0, KNEE)
    st.slab(*pair(-0.4, 14.1), KNEE, 15.0)
    st.slab(*pair(14.1, end), KNEE, 8.2)
    # the living room on the drive and the screen standing before it
    north = low.clad((max(U(0), U(5)), -near0), (min(U(0), U(5)), -near0))
    for k in range(3):
        triple(north, 2.5, max(low.level(k) + 0.6, seen(north, 2.5) + 0.2) if k else seen(north, 2.5) + 0.25, h=1.6 if k else 1.0)
    pts = [(-0.75, -0.05), (-1.2, -5.0), (0.6, -6.75), (2.65, -6.05), (4.5, -6.75), (4.97, -near1 - 0.02)]
    top = st.top - 4.75
    for p, q in zip(pts, pts[1:]):
        p, q = (U(p[0]), p[1]), (U(q[0]), q[1])
        sd = Side(st.at(*p), st.at(*q))
        foot = min(ground(*sd.at(s)) for s in (0, sd.L)) - 0.4
        box(sd, -0.06, sd.L + 0.06, -0.09, 0.09, foot, top, 'boards', skip='B')
        box(sd, -0.1, sd.L + 0.1, -0.14, 0.14, top, top + 0.12, 'dark', skip='')
    # the outer side
    a = side(low, (0, -near0), (0, 0))
    b = side(st, (0, dr), (0, KNEE))
    c = side(st, (0, KNEE), (0, 10.15))
    for sd, s, floors in ((a, 2.2, 3), (b, 2.6, 3), (c, 1.6, 2), (c, 3.9, 2)):
        for k in range(floors):
            pane(sd, sd.L - s if m < 0 else s, max(st.level(k) + 0.78, seen(sd, s) + 0.25))
    side(st, (0, 10.15), (1.3, 10.15))
    side(st, (1.3, 10.15), (1.3, 12.85))
    south = side(st, (1.3, 12.85), (11.2, 12.85))
    e = side(st, (11.2, 12.85), (11.2, 8.9))
    side(st, (11.2, 8.9), (12.7, 8.9))
    side(st, (12.7, 8.9), (12.7, 7.1))
    for k in range(2):
        for t in (1.7, 8.1):
            triple(south, south.L - t if m < 0 else t, st.level(k) + 0.55, 2.6, 1.7)
        triple(e, e.L / 2, st.level(k) + 0.55, 2.9, 1.7)
    mid = 4.6 if m > 0 else south.L - 4.6
    box(south, mid - 1.45, mid + 1.45, 0, 0.95, min(seen(south, mid + k, 1) for k in (-1.4, 1.4)) - 0.3, st.level(2) - 0.1, 'red', skip='KB')
    box(south, mid - 1.55, mid + 1.55, 0, 1.05, st.level(2) - 0.1, st.level(2) + 0.06, 'dark', skip='KB')
    for t in (0.6, 12.3):
        p = Side(st.at(U(t) - 0.11, 13.3), st.at(U(t) + 0.11, 13.3))
        box(p, 0, p.L, -0.22, 0, ground(*p.at(0)) - 0.3, st.main(*p.at(0)) - 0.1, 'dark', skip='TB')
    z = st.level(1)
    lo, hi = pair(11.2, 13.5)
    edge = Side(st.at(lo, 13.9), st.at(hi, 13.9))
    box(edge, 0, edge.L, -5.0, 0, z - 0.25, z, 'foot', skip='')
    railing(st, (lo, 13.87), (hi, 13.87), z)
    k = U(13.47)
    railing(st, *(((k, 13.9), (k, 8.9)) if m > 0 else ((k, 8.9), (k, 13.9))), z)
    # the bedrooms on the drive, the stair between them, and the decks behind
    lo, hi = pair(5.0, bay[0])
    front(st, lo, hi, near1, (lo + 2.2, lo + 4.2) if m > 0 else (hi - 4.2, hi - 2.2))
    st.clad(*(((U(5), -near1), (U(5), 0)) if m > 0 else ((U(5), 0), (U(5), -near1))))
    lo, hi = pair(bay[1], end)
    front(st, lo, hi, near2, (hi - 4.2, hi - 2.2) if m > 0 else (lo + 2.2, lo + 4.2))
    stair(st, U(sum(bay) / 2), near2, out, words)
    if m > 0:
        deck(st, U(12.7), U(end), 7.1)
        st.end(U(end), 7.1, near2, 1)


def lean(a, b, z0, z1, h0, h1):
    """A lean-to against an end: high at a, low at b."""
    a, b, z0, z1 = a - CX, b - CX, z0 - CZ, z1 - CZ
    k = (h1 - h0) / (b - a)
    o, ax = F0(a, 0), F0(1, 0) - F0(0, 0)
    rule = lambda x, y: up(h0) + k * (Vector((x, y)) - o).dot(ax)
    w = 0.35 if b > a else -0.35
    roof([F0(u, v) for u, v in ((a, z0 - 0.35), (b + w, z0 - 0.35), (b + w, z1 + 0.35), (a, z1 + 0.35))], rule, 0.18)
    st = Strip(0, 99, 80)
    lo, hi = min(a, b), max(a, b)
    n = st.clad((hi, z0), (lo, z0), rule, 0.18, band=False)
    s = st.clad((lo, z1), (hi, z1), rule, 0.18, band=False)
    o = st.clad((b, z1), (b, z0), rule, 0.18, band=False) if b > a else st.clad((b, z0), (b, z1), rule, 0.18, band=False)
    top = min(up(h0), up(h1)) - 0.3
    for sd in (n, s):
        z = top - 1.75
        while z > seen(sd, sd.L / 2) + 0.3:
            pane(sd, sd.L / 2, z, 1.35, 1.4)
            z -= 2.7


def ell(a, b, z0, z1, r, h, low):
    """The lower gabled part at an end, a bedroom on each floor, and the store with a flat roof south of C's."""
    a, b, r = a - CX, b - CX, r - CZ
    st = Strip(r, h, h - 9.6)
    near, far = r - (z0 - CZ), (z1 - CZ) - r
    st.slab(a, b + 0.4, -near - 0.4, 0)
    st.slab(a, b + 0.4, 0, far + 0.4)
    st.band = st.top - 3.6
    sides = st.clad((b, -near), (a, -near)), st.clad((a, far), (b, far))
    st.end(b, far, near, 1)
    for sd in sides:
        for k in range(3):
            z = st.top - 3.55 - 2.7 * k
            if z > seen(sd, sd.L / 2) + 0.3 and not (low and sd is sides[1] and k == 2):
                pane(sd, sd.L / 2, z, 1.35)
    if low:
        z2, h2 = low
        flat = lambda x, y: up(h2)
        roof([F0(u, v) for u, v in ((a, z1 - CZ), (b + 0.25, z1 - CZ), (b + 0.25, z2 - CZ + 0.25), (a, z2 - CZ + 0.25))], flat, 0.25, mat='foot')
        one = Strip(0, 99, 80)
        d = one.clad((a, z2 - CZ), (b, z2 - CZ), flat, 0.25, band=False)
        one.clad((b, z2 - CZ), (b, z1 - CZ), flat, 0.25, band=False)
        one.clad((a, z1 - CZ), (a, z2 - CZ), flat, 0.25, band=False)
        g = seen(d, d.L - 1.4) + 0.05
        door(d, d.L - 1.9, d.L - 0.95, g, 2.03, mat='dark', trim='cream')


def fan():
    """F, its half sections each a step further south, the stairs under low roofs between flared walls."""
    g = 82.4
    half = [Strip(-3.35, 93.31, g), Strip(-2.35, 93.5, g), Strip(0.1, 93.32, g)]
    spans = [(-16.0, -7.7), (-7.7, 0.44), (0.44, 8.9)]
    for i, (st, (a, b)) in enumerate(zip(half, spans)):
        near, far = 6.35, 7.15
        for p, q in ((-near - 0.6, 0), (0, KNEE), (KNEE, far + 0.35)):
            st.slab(a - (0.4 if not i else 0), b, p, q)
        lo = (a, -6.4, a)[i]
        hi = (-9.06, b, 7.54)[i]
        front(st, lo, hi, near, (lo + 2.1, lo + 4.9))
        balconies(st, a, b, far, (a + 3.3,), wide=5.6, deep=1.7)
        st.end(a, far, near, -1)
        st.end(b, far, near, 1)
    return Strip(1.6, 93.62, g)


def fan_end(st):
    """F's east end: the same wing as the others', the other way round, and no flat beyond its stair."""
    near = 6.35
    st.slab(8.9, 17.1, -near - 0.6, 0)
    st.slab(17.1, 22.3, -5.1, 0)
    st.slab(8.9, 22.3, 0, KNEE)
    st.slab(8.9, 22.3, KNEE, 14.6)
    front(st, 10.3, 17.1, near, (17.1 - 4.9, 17.1 - 2.1))
    st.clad((17.1, 0), (17.1, -near))
    for p, q in ((-near, 0), (0, KNEE), (KNEE, 8.6)):
        st.clad((8.9, p), (8.9, q), lines=False)
    north = st.clad((21.1, -4.5), (17.1, -4.5))
    for k in range(3):
        triple(north, 2.0, st.level(k) + 0.6)
    pts = [(17.1, -near), (17.4, -7.35), (19.1, -6.75), (21.2, -7.45), (22.8, -5.8), (22.5, -0.6)]
    top = st.top - 4.75
    for p, q in zip(pts, pts[1:]):
        sd = Side(st.at(*p), st.at(*q))
        box(sd, -0.06, sd.L + 0.06, -0.09, 0.09, min(ground(*sd.at(s)) for s in (0, sd.L)) - 0.4, top, 'boards', skip='B')
        box(sd, -0.1, sd.L + 0.1, -0.14, 0.14, top, top + 0.12, 'dark')
    east = [st.clad((21.9, b), (21.9, a)) for a, b in ((-4.5, 0), (0, KNEE), (KNEE, 9.9))]
    st.clad((21.1, 9.9), (21.9, 9.9))
    st.clad((21.1, 12.4), (21.1, 9.9))
    south = st.clad((10.4, 12.4), (21.1, 12.4))
    inner = st.clad((10.4, 8.6), (10.4, 12.4))
    st.clad((9.0, 8.6), (10.4, 8.6))
    st.clad((9.0, 5.0), (9.0, 8.6))
    for sd, s, floors in ((east[1], 2.4, 3), (east[2], 1.5, 2), (east[2], 3.6, 2)):
        for k in range(floors):
            pane(sd, s, st.level(k) + 0.78)
    for k in range(2):
        for s in (2.2, 8.9):
            triple(south, s, st.level(k) + 0.55, 2.6, 1.7)
        triple(inner, inner.L / 2, st.level(k) + 0.55, 2.8, 1.7)
    box(south, 4.3, 7.1, 0, 0.95, seen(south, 5.7, 1) - 0.4, st.level(2) - 0.1, 'red', skip='KB')
    box(south, 4.2, 7.2, 0, 1.05, st.level(2) - 0.1, st.level(2) + 0.06, 'dark', skip='KB')
    edge = Side(st.at(8.2, 13.4), st.at(10.4, 13.4))
    z = st.level(1)
    box(edge, 0, edge.L, -4.7, 0, z - 0.25, z, 'foot', skip='')
    railing(st, (8.2, 13.37), (10.4, 13.37), z)
    railing(st, (8.23, 8.7), (8.23, 13.4), z)


def fan_stair(a, b, v, hi, lo, reach, top):
    """One of F's stairs: glass above a low roof that slopes out between two flared walls."""
    st = Strip(v, 99, 82.4)
    rule = lambda x, y: up(hi) + (up(lo) - up(hi)) * (-(Vector((x, y)) - st.at(0, 0)).dot(AXIS)) / reach
    st.slab(a - 0.3, b + 0.3, -reach - 0.5, 0, rule, 0.2)
    sd = st.clad((b, -reach + 0.4), (a, -reach + 0.4), rule, 0.2, band=False)
    for p, q in (((b, 0), (b + 0.45, -reach)), ((a - 0.45, -reach), (a, 0))):
        w = Side(st.at(*p), st.at(*q))
        box(w, 0, w.L, -0.14, 0.14, min(ground(*w.at(s)) for s in (0, w.L)) - 0.3, up(lo) + 0.1, 'red', skip='B')
    g = seen(sd, sd.L / 2) + 0.06
    s = sd.L / 2
    face(sd, 0.15, sd.L - 0.15, g, g + 2.75, 'dark', 0.03)
    for p, q in ((0.25, s - 0.06), (s + 0.06, sd.L - 0.25)):
        face(sd, p, q, g + 0.15, g + 2.1, glow(), 0.05)
        face(sd, p, q, g + 2.2, g + 2.65, glow(), 0.05)
    up_ = st.clad((b, 0.02), (a, 0.02), lambda x, y: up(top), 0)
    face(up_, 0.25, up_.L - 0.25, up(hi) + 0.15, up(top) - 0.45, 'dark', 0.03)
    n = (up(top) - 0.55 - up(hi) - 0.25) / 2
    for k in range(2):
        for p, q in ((0.35, up_.L / 2 - 0.05), (up_.L / 2 + 0.05, up_.L - 0.35)):
            face(up_, p, q, up(hi) + 0.25 + n * k, up(hi) + 0.17 + n * (k + 1), glow(), 0.05)


section = int(WHICH[1]) if len(WHICH) > 1 else 0
village_kit.LIGHT[0] = True
village_kit.LEVEL[0] = up(SEAT) - 6
for kind, *rest in PIECES[section]:
    if kind == 'fan':
        fan_end(fan())
        fan_stair(-9.06, -6.4, -8.7, 88.0, 86.9, 4.0, 90.6)
        fan_stair(7.54, 10.3, -5.0, 88.0, 86.9, 4.2, 90.9)
    else:
        {'whole': whole, 'west': west, 'lean': lean, 'ell': ell}[kind](*rest)
finish('chief_joseph_village_' + WHICH.lower(), MATS, __file__, high=5.8, floor=0.0)
