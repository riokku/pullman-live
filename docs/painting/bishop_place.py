# Builds Bishop Place Senior Living on SE Klemgard Street for Pullman Live (decision 0343).
#
# A long run of gabled wings on a slope: two storeys in the east, three in the west. Every ridge, eave and wing is
# measured from the 2024 lidar survey. The front entrance follows the home's own photos (on Seniorly and CareListings):
# the big white drop-off canopy on square posts, the smaller gabled walk canopy behind it, the warm wooden door, the
# pale gables with their white chimney block, and the blue-grey wing with upright white trim. The roofs' blue-grey is
# from the aerial photo.
# Estimates: no photo shows the other sides, so they repeat the front's siding and windows; the west building's three
# rows of windows are a guess from its height.
#
# usage: python -I bishop_place.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 438.94,1750.84 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/bishop_place.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(438.94, 1750.84, 59.74)
MATS = {
    'grey': ('siding', rgb(158, 170, 184)),
    'pale': ('siding', rgb(242, 237, 222)),
    'brown': ('siding', rgb(128, 116, 108)),
    'white': ('trim', rgb(250, 248, 240)),
    'soffit': ('trim', rgb(226, 222, 212)),
    'roof': ('shingle', rgb(122, 132, 142)),
    'frame': ('trim', rgb(252, 250, 244)),
    'door': ('wood', rgb(214, 134, 58)),
    'flat': ('flat_roof', rgb(214, 208, 194)),
    'kit': ('iron', rgb(196, 196, 192)),
    'line': ('iron', rgb(96, 98, 100)),
    'leaf': ('shingle', rgb(104, 140, 78)),
    'deep': ('shingle', rgb(78, 112, 70)),
    'plum': ('shingle', rgb(148, 78, 92)),
    'pink': ('shingle', rgb(232, 120, 156)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
    'light': ('lamp', rgb(255, 232, 186)),
}
u = up
K = 0.42                # how steeply the roofs rise
LAP = 0.5               # how far the eaves reach past the walls
WINGS = []


def F(e, d):
    """The front's own square: e south-east along it, d into the building."""
    c = math.sqrt(0.5)
    return 480 + c * e - c * d, 1727 + c * e + c * d


class Wing:
    """A gabled wing under a ridge from p to q (on the map). Its ends are 'gable', 'hip' or 'in' (inside another wing)."""
    def __init__(self, p, q, half, ridge, ends=('in', 'in'), mat='grey', gmat='pale', k=K, rows=3, windows=True, end_windows=True, lap=LAP):
        self.p, self.q = Vector(at(*p)).to_2d(), Vector(at(*q)).to_2d()
        self.L = (self.q - self.p).length
        self.t = (self.q - self.p).normalized()
        self.n = Vector((self.t.y, -self.t.x))
        self.half, self.ridge, self.k, self.ends, self.mat, self.gmat = half, u(ridge), k, ends, mat, gmat
        self.eave = self.ridge - half * k
        self.rows, self.windows, self.end_windows, self.lap = rows, windows, end_windows, lap
        WINGS.append(self)

    def pt(self, s, o):
        return self.p + self.t * s + self.n * o

    def covers(self, v, z):
        """Whether a point is inside this wing, under its roof."""
        w = v - self.p
        s, o = w.dot(self.t), abs(w.dot(self.n))
        return 0.05 < s < self.L - 0.05 and o < self.half - self.lap - 0.05 and z < self.ridge - o * self.k

    def sides(self):
        a = self.half - self.lap
        yield Side(self.pt(0, a), self.pt(self.L, a)), self.mat, True
        yield Side(self.pt(self.L, -a), self.pt(0, -a)), self.mat, True
        if self.ends[0] != 'in': yield Side(self.pt(0, -a), self.pt(0, a)), self.gmat if self.ends[0] == 'gable' else self.mat, False
        if self.ends[1] != 'in': yield Side(self.pt(self.L, a), self.pt(self.L, -a)), self.gmat if self.ends[1] == 'gable' else self.mat, False

    def roof(self):
        h, r, e, t = self.half, self.ridge, self.eave, 0.32
        over = [0.45 if x == 'gable' else self.lap if x == 'hip' else 0.0 for x in self.ends]
        s0, s1 = -over[0], self.L + over[1]
        r0 = s0 + (h if self.ends[0] == 'hip' else 0)
        r1 = s1 - (h if self.ends[1] == 'hip' else 0)
        P = lambda s, o, z: (*self.pt(s, o), z)
        quad(P(s0, h, e), P(s1, h, e), P(r1, 0, r), P(r0, 0, r), 'roof')
        quad(P(s1, -h, e), P(s0, -h, e), P(r0, 0, r), P(r1, 0, r), 'roof')
        a = h - self.lap
        for m in (1, -1):
            x0, x1 = (s0, s1) if m == 1 else (s1, s0)
            quad(P(x0, m * h, e - t), P(x1, m * h, e - t), P(x1, m * h, e), P(x0, m * h, e), 'white')
            quad(P(x0, m * a, e - t), P(x1, m * a, e - t), P(x1, m * h, e - t), P(x0, m * h, e - t), 'soffit')
        for s, end, m in ((s0, self.ends[0], -1), (s1, self.ends[1], 1)):
            if end == 'in': continue
            x = 1 if m == -1 else -1
            if end == 'hip':
                poly([P(s, -x * h, e), P(s, x * h, e), P(r0 if m == -1 else r1, 0, r)], 'roof')
                quad(P(s, -x * h, e - t), P(s, x * h, e - t), P(s, x * h, e), P(s, -x * h, e), 'white')
                quad(P(s - m * self.lap, -x * a, e - t), P(s - m * self.lap, x * a, e - t), P(s, x * h, e - t), P(s, -x * h, e - t), 'soffit')
            else:
                w = s - m * 0.45
                quad(P(s, -x * h, e - t), P(s, 0, r - t), P(s, 0, r), P(s, -x * h, e), 'white')
                quad(P(s, 0, r - t), P(s, x * h, e - t), P(s, x * h, e), P(s, 0, r), 'white')
                quad(P(w, -x * h, e - t), P(w, 0, r - t), P(s, 0, r - t), P(s, -x * h, e - t), 'soffit')
                quad(P(w, 0, r - t), P(w, x * h, e - t), P(s, x * h, e - t), P(s, 0, r - t), 'soffit')


def hidden(v, z, own):
    return any(w is not own and w.covers(v, z) for w in WINGS)


def pair(sd, s, w, z0, z1):
    """A white-framed window in two halves, set on the siding."""
    box(sd, s - w / 2 - 0.12, s + w / 2 + 0.12, 0, 0.08, z0 - 0.12, z1 + 0.12, 'frame', skip='KBLR')
    for a, b in ((s - w / 2, s - 0.04), (s + 0.04, s + w / 2)):
        face(sd, a, b, z0, z1, pick(7), 0.1)


def walls(w):
    """A wing's walls where no other wing hides them, with their windows and upright trim."""
    for sd, mat, long in w.sides():
        top = w.eave - 0.2
        n = max(1, round(sd.L / 0.8))
        show = [not (hidden(sd.at(sd.L * (k + 0.5) / n, 0.15), top - 0.3, w) and hidden(sd.at(sd.L * (k + 0.5) / n, 0.15), ground(*sd.at(sd.L * (k + 0.5) / n, 0.5)) + 1.0, w)) for k in range(n)]
        k = 0
        while k < n:
            if not show[k]:
                k += 1
                continue
            j = k
            while j < n and show[j]: j += 1
            a, b = sd.L * k / n, sd.L * j / n
            part = sd.part(a, b)
            holed(part, foot(part), top, [], mat, step=14, lifts=False)
            k = j
        gable = not long and w.ends[0 if (sd.a - w.pt(0, 0)).length < w.half + 0.1 else 1] == 'gable'
        if gable:
            poly([(*sd.at(0), top), (*sd.at(sd.L), top), (*sd.at(sd.L), w.eave + 0.1), (*sd.at(sd.L / 2), w.ridge - 0.12), (*sd.at(0), w.eave + 0.1)], mat)
        if not w.windows or not (long or w.end_windows): continue
        m = max(1, round(sd.L / 3.9))
        gap = sd.L / m
        for i in range(m):
            s = gap * (i + 0.5)
            for row in range(w.rows):
                z1 = w.eave - 0.5 - 2.7 * row
                z0 = z1 - 1.4
                ends = [sd.at(s + x, 0.3) for x in (-1.0, 0, 1.0)]
                if z0 < max(ground(*v) for v in ends) + 0.1 or any(hidden(v, z, w) for v in ends for z in (z0, z1)): continue
                pair(sd, s, 1.75 if gap > 2.6 else 1.2, z0, z1)
        for i in range(0, m + 1, 2):
            s = min(max(gap * i, 0.1), sd.L - 0.1)
            v = sd.at(s, 0.2)
            if hidden(v, top - 0.3, w): continue
            z = max(ground(*v) - 0.3, *(x.ridge - abs((v - x.p).dot(x.n)) * x.k for x in WINGS if x is not w and x.covers(v, ground(*v) + 1)), -9)
            face(sd, s - 0.1, s + 0.1, z, top, 'white', 0.05)


# --- the two-storey building in the east ---
Wing((444.6, 1702.5), (444.6, 1733.0), 9.1, 69.6)                                                     # the north wing
Wing((452.3, 1696.3), (444.6, 1704.0), 4.7, 68.5, ('gable', 'in'), 'pale')
Wing((437.1, 1696.6), (444.6, 1704.1), 4.3, 67.4, ('gable', 'in'), 'pale', k=0.36)
Wing((435.7, 1709.2), (453.5, 1709.2), 5.6, 70.0, ('gable', 'gable'), 'pale', k=0.7)
Wing((407.0, 1754.0), (424.0, 1754.0), 9.2, 69.6, ('hip', 'in'))                                       # the south-west wing
Wing((420.4, 1754.1), (445.4, 1731.9), 8.9, 69.6)
Wing((441.0, 1733.8), (469.0, 1733.8), 9.0, 69.6)                                                      # the middle
Wing((465.5, 1730.2), (487.3, 1754.4), 8.9, 69.5)
Wing((484.0, 1754.7), (514.0, 1754.7), 9.3, 69.6)                                                      # the east wing
Wing((507.3, 1745.2), (507.3, 1764.4), 5.6, 70.0, ('gable', 'gable'), 'pale', k=0.62)
Wing((521.4, 1762.6), (513.0, 1754.4), 4.7, 68.6, ('gable', 'in'), 'pale')
Wing((519.6, 1748.0), (513.0, 1754.6), 4.3, 67.0, ('gable', 'in'), 'pale', k=0.36)
# the front: a two-storey gable with a smaller one before it, another facing the lot, and the one-storey room by the chimney
Wing(F(3.5, 2.0), F(3.5, 12.0), 6.3, 69.4, ('gable', 'in'), 'pale', windows=False, k=0.5)
Wing(F(2.3, 0.5), F(2.3, 8.0), 4.1, 68.1, ('gable', 'in'), 'pale', windows=False, k=0.5)
Wing((467.0, 1719.4), (467.0, 1732.0), 4.9, 68.1, ('gable', 'in'), 'pale', rows=1)
Wing((468.0, 1713.9), (468.0, 1722.0), 4.6, 64.9, ('gable', 'in'), 'pale', k=0.3, rows=1)
Wing(F(-5.0, -7.6), F(-5.0, 6.0), 5.4, 67.2, ('gable', 'in'), 'pale', windows=False, k=0.58)
Wing(F(-22.0, 2.5), F(0.5, 2.5), 5.6, 64.9, ('hip', 'in'), 'pale', k=0.3, rows=1)
Wing(F(0.5, 2.5), F(10.6, 2.5), 5.6, 64.9, ('in', 'hip'), 'pale', windows=False, k=0.3, lap=3.2)      # its eaves make the porch
# the dining room in the courtyard
Wing((459.0, 1745.6), (466.5, 1751.0), 5.2, 64.3, ('hip', 'hip'), 'pale', k=0.3, rows=1)
Wing((463.0, 1740.0), (463.0, 1748.0), 3.2, 63.9, ('in', 'in'), 'pale', k=0.3, rows=1)

# --- the three-storey building in the west ---
Wing((395.6, 1725.0), (395.6, 1752.0), 12.3, 75.4, k=0.33)
Wing((385.5, 1748.0), (385.5, 1789.0), 11.9, 75.3, k=0.33)
Wing((389.7, 1746.8), (389.7, 1754.9), 14.6, 76.4, ('gable', 'gable'), 'pale', k=0.33, end_windows=False)
Wing((386.0, 1730.3), (415.6, 1730.3), 7.0, 73.9, ('in', 'gable'), k=0.33)
Wing((369.0, 1788.4), (388.0, 1788.4), 6.6, 73.3, ('hip', 'in'), k=0.3)
Wing((384.0, 1791.0), (405.0, 1791.0), 7.9, 73.8, ('in', 'hip'), k=0.3)
Wing((402.0, 1789.6), (424.6, 1789.6), 10.2, 70.1, ('in', 'gable'), k=0.33, rows=1)
for p, q in (((382.6, 1731.4), (394, 1731.4)), ((382.6, 1741.8), (394, 1741.8)), ((373.0, 1752.9), (385, 1752.9)), ((373.0, 1765.8), (385, 1765.8)), ((373.0, 1777.3), (385, 1777.3)),
             ((406.6, 1740.9), (396, 1740.9)), ((406.4, 1751.2), (396, 1751.2)), ((398.0, 1759.2), (386, 1759.2)), ((398.0, 1769.5), (386, 1769.5)), ((397.6, 1781.0), (386, 1781.0)),
             ((398.3, 1721.8), (398.3, 1731)), ((408.3, 1722.4), (408.3, 1731))):
    Wing(p, q, 3.3, 73.9, ('gable', 'in'), 'pale', k=0.5)

for w in WINGS: w.roof()
for w in WINGS: walls(w)

# The low links in the courtyard between the two buildings, with a railed deck on top.
ring = [at(x, z) for x, z in ((397.0, 1755.0), (405.4, 1755.0), (405.4, 1768.4), (397.0, 1768.4))]
flat(ring, u(66.9), u(66.5), cap='white', back='pale', w=0.25, over=0.05, lip=0.3)
for a, b in (((397, 1768.4), (405.4, 1768.4)), ((405.4, 1768.4), (405.4, 1755.0))):
    sd = Side(at(*a), at(*b))
    holed(sd, foot(sd), u(66.9), [], 'pale', lifts=False)
    for k in range(round(sd.L / 4)): pair(sd, (k + 0.5) * sd.L / round(sd.L / 4), 1.6, u(64.3), u(65.9))
link = Side(at(405.4, 1757.6), at(408.2, 1757.6))
holed(link, foot(link), u(66.6), [], 'pale', lifts=False)
quad(*[(*at(x, z), u(66.6)) for x, z in ((405.0, 1757.6), (408.2, 1757.6), (408.2, 1750.0), (405.0, 1750.0))], 'flat')

# The chimney block on the front.
a, b = F(-6.2, -8.0), F(-9.9, -8.0)
ch = Side(at(*a), at(*b))
box(ch, 0, ch.L, -2.6, 0.5, u(59.5), u(68.9), 'pale', skip='B')
box(ch, -0.1, ch.L + 0.1, -2.7, 0.6, u(68.9), u(69.15), 'white')
for s in (0.06, ch.L - 0.06): face(ch, s - 0.08, s + 0.08, u(59.5), u(68.9), 'white', 0.53)
tube(ch.at(ch.L / 2, -1.0), 0.18, u(69.1), u(70.0), 'line', n=6)

# The front's windows: three in the nested gable, the tall one in the middle, and two big ones in the chimney room.
front = Side(at(*F(13, 0.5)), at(*F(-13, 0.5)))      # seen from the lot, so it runs the other way
S = lambda e: 13 - e
for e, w, z0, z1 in ((4.9, 1.0, 64.9, 66.4), (2.3, 1.2, 65.0, 67.2), (-0.3, 1.0, 64.9, 66.4)):
    pair(front, S(e), w, u(z0), u(z1))
back = front.part(0, front.L, -1.5)
pair(back, S(7.6), 1.1, u(64.9), u(66.3))
room = front.part(0, front.L, 8.1)
for e, w, z1 in ((-1.4, 1.5, 62.9), (-4.4, 1.9, 63.9)): pair(room, S(e), w, u(60.9), u(z1))

# The entrance under its low roof: a glazed side, the wooden door and white posts.
GE = ground(*at(*F(6, -2)))
low = front.part(0, front.L, 3.1)
for e in (1.6, 4.2, 9.2, 11.8):
    box(low, S(e) - 0.2, S(e) + 0.2, -0.4, 0, GE - 0.5, u(63.3), 'white', skip='TB')
porch = front.part(0, front.L, 0.44)
box(porch, S(8.1), S(6.3), 0, 0.06, GE - 0.1, GE + 2.45, 'white', skip='KB')
for a, b in ((7.96, 7.23), (7.17, 6.44)):
    box(porch, S(a), S(b), 0.06, 0.12, GE + 0.04, GE + 2.3, 'door', skip='KB')
    face(porch, S(a) + 0.16, S(b) - 0.16, GE + 1.25, GE + 2.05, 'glass', 0.13)
pair(porch, S(4.7), 1.7, GE + 0.35, GE + 2.2)
pair(porch, S(9.5), 1.3, GE + 0.5, GE + 2.2)


def canopy(e0, e1, d0, d1, eave, rise, hip, post, size, face_mat):
    """An open roof on square white posts, its ridge running out from the front."""
    m, t = (e0 + e1) / 2, 0.5
    P = lambda e, d, z: (*at(*F(e, d)), z)
    top, half = eave + rise, (e1 - e0) / 2
    r0, r1 = (d0 + half * 0.9, d1 - half * 0.9) if hip else (d0, d1)
    quad(P(e0, d1, eave), P(m, r1, top), P(m, r0, top), P(e0, d0, eave), 'roof')
    quad(P(e1, d0, eave), P(m, r0, top), P(m, r1, top), P(e1, d1, eave), 'roof')
    a, b = P(e1, d0, eave), P(e0, d0, eave)
    poly([a, b, P(m, r0, top)], 'roof' if hip else face_mat)
    if hip: poly([P(e0, d1, eave), P(e1, d1, eave), P(m, r1, top)], 'roof')
    else:
        for x, y in ((e1, m), (m, e0)):
            z0, z1 = (eave, top) if x == e1 else (top, eave)
            quad(P(x, d0 - 0.06, z0 - 0.02), P(y, d0 - 0.06, z1 - 0.02), P(y, d0 - 0.06, z1 + 0.25), P(x, d0 - 0.06, z0 + 0.25), 'white')
    ring = [P(e0, d0, 0), P(e0, d1, 0), P(e1, d1, 0), P(e1, d0, 0)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        sd = Side(q[:2], p[:2])
        box(sd, 0, sd.L, -0.35, 0.0, eave - t, eave, 'white', skip='T')
        box(sd, -0.12, sd.L + 0.12, 0, 0.14, eave - 0.16, eave + 0.02, 'white', skip='K')
    poly([(x, y, eave - 0.12) for x, y, _ in ring[::-1]], 'soffit')
    for e, d in post:
        c = at(*F(e, d))
        sd = Side(at(*F(e + size, d - size)), at(*F(e - size, d - size)))
        g = ground(*c)
        box(sd, 0, sd.L, -2 * size, 0, g - 0.5, eave - t, 'white', skip='TB')
        for z0, z1, o in ((g - 0.4, g + 0.5, 0.1), (eave - t - 0.35, eave - t, 0.08)):
            box(sd, -o, sd.L + o, -2 * size - o, o, z0, z1, 'white', skip='B')


canopy(-3.4, 5.4, -22.6, -10.6, u(65.1), 1.55, True, [(e, d) for e in (-2.7, 4.7) for d in (-21.8, -11.4)], 0.3, 'white')
canopy(0.6, 8.2, -10.4, 0.6, u(63.2), 1.35, False, [(e, d) for e in (1.1, 7.7) for d in (-9.8, -5.0)], 0.2, 'brown')
for e, d in ((-2.7, -21.8), (4.7, -21.8), (1.1, -9.8), (7.7, -9.8)):       # the hanging baskets
    c = at(*F(e, d - 0.75))
    bush(c, 0.38, ground(*c) + 2.1, 0.6, 'pink', seed=e)

# The west building's own front door, under the lean-to the survey shows on its south side.
sd = Side(at(396.6, 1803.0), at(407.2, 1803.0))
g = min(ground(*sd.at(s)) for s in (0, sd.L / 2, sd.L))
lo, hi = u(66.0), u(67.1)
a, b, c, d = (*sd.at(0), lo), (*sd.at(sd.L), lo), (*sd.at(sd.L, -5.0), hi), (*sd.at(0, -5.0), hi)
quad(a, b, c, d, 'roof')
quad(*((p[0], p[1], p[2] - 0.25) for p in (d, c, b, a)), 'soffit')
for p, q in ((a, b), (b, c), (d, a)): quad((p[0], p[1], p[2] - 0.3), (q[0], q[1], q[2] - 0.3), q, p, 'white')
for s in (0.4, 3.7, 7.0, sd.L - 0.4): box(sd, s - 0.17, s + 0.17, -0.5, -0.16, g - 0.5, lo - 0.1, 'white', skip='TB')
wall = Side(at(396.6, 1798.4), at(407.2, 1798.4))
g = ground(*wall.at(5.3, 0.6))
glass_doors(wall, 4.3, 6.5, g + 0.02, 2.3, 1, 'frame', wall_mat='grey')

# Roof equipment seen in the aerial photo, and the beds by the door and at the drop-off.
P = turned(460, 1734, 0)
crate(P, -3.4, 2.6, -2.4, 2.6, u(68.6), u(70.1), 'flat', 'white')
crate(P, -5.4, -1.6, -14.4, -12.0, u(66.0), u(67.6), 'white', 'kit')
for e, d, r, h, m in ((-3.6, -23.9, 0.8, 1.2, 'leaf'), (-2.2, -24.3, 0.9, 1.3, 'deep'), (-0.6, -24.6, 0.8, 0.9, 'plum'), (0.9, -25.2, 0.8, 1.0, 'leaf'), (2.2, -24.6, 0.8, 1.2, 'deep'),
                      (-3.0, -8.3, 0.5, 0.7, 'leaf'), (-1.2, -8.3, 0.45, 0.6, 'plum'), (0.0, -6.4, 0.7, 1.1, 'deep'), (-0.2, -3.6, 0.8, 1.2, 'leaf'),
                      (9.4, -7.8, 0.7, 1.6, 'plum'), (9.6, -5.0, 0.8, 1.0, 'leaf'), (11.0, -3.0, 0.7, 0.9, 'deep')):
    c = at(*F(e, d))
    bush(c, r, ground(*c) - 0.05, h, m, seed=e)

finish('bishop_place', MATS, __file__, high=8.0, floor=0.0)
