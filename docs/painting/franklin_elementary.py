# Builds Franklin Elementary School on SE Klemgard Street for Pullman Live (decision 0345).
#
# One storey under big low shingle roofs. Every roof slope is a plane measured from the 2024 lidar survey, and the
# walls follow the map's outline. The entrance follows the school's own photo on the district's website: red brick,
# cream fascias, the tall gable with its gridded teal window, the lean-to porch, the teal glazing with cream doors, the
# bird shapes, and the brick sign with ivy. The long west side follows the architects' drawing of the 2018 classrooms:
# the pale base, the pale line in the brick, the paired white windows, the orange-brown doors and two roof pop-ups.
# Estimates: no photo shows the playground side or the east side, so they repeat the west side's windows and doors.
#
# usage: python -I franklin_elementary.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 474,1483.1 --grid 2 --margin 45 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/franklin_elementary.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(480.01, 1477.66, 60.63)
MATS = {
    'brick': ('brick', rgb(186, 92, 68)),
    'dark': ('brick', rgb(160, 76, 58)),
    'base': ('stone', rgb(206, 196, 178)),
    'line': ('trim', rgb(222, 196, 168)),
    'roof': ('shingle', rgb(182, 180, 172)),
    'fascia': ('trim', rgb(246, 238, 214)),
    'fascia2': ('trim', rgb(250, 244, 224)),
    'under': ('trim', rgb(228, 220, 200)),
    'frame': ('trim', rgb(250, 248, 240)),
    'teal': ('trim', rgb(112, 168, 154)),
    'rust': ('trim', rgb(206, 92, 56)),
    'cream': ('trim', rgb(240, 230, 204)),
    'door': ('trim', rgb(198, 104, 58)),
    'steel': ('iron', rgb(206, 208, 206)),
    'kit': ('iron', rgb(190, 192, 188)),
    'leaf': ('shingle', rgb(96, 132, 70)),
    'deep': ('shingle', rgb(70, 104, 66)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
K = 0.335
T = turned(474, 1500, 46.4)          # the plan's own square: e along the west wing to the south-east, d to the south-west
C, S_ = math.cos(math.radians(46.4)), math.sin(math.radians(46.4))


def ed(v):
    """The plan square's (e, d) of a spot in the model."""
    x, z = v[0] + 480.01 - 474, 1477.66 - v[1] - 1500
    return x * C + z * S_, -x * S_ + z * C


def M(x, z): return tuple(at(x, z))


def mx(v): return v[0] + 480.01


def mz(v): return 1477.66 - v[1]


PIECES = []


def piece(points, h):
    """One slope of the roof: its outline, and its survey height at a spot in the model."""
    ring = anticlockwise([tuple(p) for p in points])
    f = lambda x, y: u(h((x, y)))
    PIECES.append((ring, f))
    roof(ring, f, t=0.4)


def inside(ring, v):
    return all((q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]) > -1e-6 for p, q in zip(ring, ring[1:] + ring[:1])) if convex(ring) else winding(ring, v)


def convex(r):
    n = len(r)
    return all((r[(i + 1) % n][0] - r[i][0]) * (r[(i + 2) % n][1] - r[(i + 1) % n][1]) - (r[(i + 1) % n][1] - r[i][1]) * (r[(i + 2) % n][0] - r[(i + 1) % n][0]) > -1e-6 for i in range(n))


def winding(ring, v):
    c = False
    for p, q in zip(ring, ring[1:] + ring[:1]):
        if (p[1] > v[1]) != (q[1] > v[1]) and v[0] < (q[0] - p[0]) * (v[1] - p[1]) / (q[1] - p[1]) + p[0]: c = not c
    return c


def over(v):
    """The highest roof above a spot, or None."""
    hs = [f(*v) for r, f in PIECES if inside(r, v)]
    return max(hs) if hs else None


west_n = lambda v: 64.75 + K * (ed(v)[1] + 0.5)
west_s = lambda v: 64.6 + K * (26.6 - ed(v)[1])
west_hip = lambda v: 64.75 + K * (ed(v)[0] + 78.3)
mid_w = lambda v: 70.4 - K * (5 - ed(v)[0])
mid_e = lambda v: 70.4 - K * (ed(v)[0] - 5)
mid_n = lambda v: 65.6 + K * (ed(v)[1] + 12.5)
east_w = lambda v: 64.7 + K * (ed(v)[0] + 2.4)
# --- the west wing ---
piece([M(416.5, 1449.6), M(431.3, 1449.6), M(431.3, 1454.2), T(-11.9, -0.6), T(1.3, 12.7), T(-69.2, 12.7)], west_n)
piece([T(-64.9, 12.6), T(1.3, 12.7), T(5, 8.3), T(7.0, 10.3), T(7.0, 26.6), T(-78.3, 26.6)], west_s)
piece([T(-78.3, 13.3), T(-64.9, 13.3), T(-78.3, 26.6)], west_hip)
piece([M(433.8, 1458.5), M(449.0, 1458.5), M(440.5, 1468.2), M(428.0, 1468.2)], lambda v: 64.6 + 0.35 * (mz(v) - 1458.5))
piece([M(449.0, 1458.5), M(449.0, 1478.0), M(440.5, 1468.2)], lambda v: 64.6 + 0.4 * (449.0 - mx(v)))
piece([M(428.0, 1468.2), M(440.5, 1468.2), M(449.0, 1478.0), M(437.0, 1478.0)], lambda v: 68.0 - 0.34 * (mz(v) - 1468.2))
# --- the middle: the front rooms, and the library looking on to the playground ---
piece([T(1.3, 12.9), T(-12.5, -0.9), T(-5, -8.2), T(5, 1.8), T(5, 8.3)], mid_w)
piece([T(5, 1.8), T(9.8, -3.0), T(9.8, -7.7), T(23.0, -7.7), T(23.0, 10.3), T(7.0, 10.3), T(5, 8.3)], mid_e)
piece([T(5, 1.8), T(9.8, -3.0), T(9.8, -7.7), T(0.3, -12.5), M(481.5, 1488.6), M(477.5, 1488.6), M(474.0, 1492.0)], mid_n)
lib = lambda x: 69.2 - K * abs(x - 470.5)
piece([M(463.0, 1483.3), M(470.5, 1490.4), M(470.5, 1503.0), M(463.0, 1503.0)], lambda v: lib(mx(v)))
piece([M(478.0, 1483.3), M(478.0, 1503.0), M(470.5, 1503.0), M(470.5, 1490.4)], lambda v: lib(mx(v)))
piece([M(463.0, 1483.3), M(478.0, 1483.3), M(470.5, 1490.4)], lambda v: 66.7 + 0.35 * (mz(v) - 1483.3))
# --- the east wing with the gym ---
piece([M(530.2, 1443.2), M(539.4, 1443.2), T(11.7, -77.0), T(18.3, -67.9), T(21.2, -67.9), T(21.2, -37.5), T(18.3, -37.5), T(18.3, -7.3), T(-2.4, -7.3), T(-2.4, -60.5)], east_w)
piece([T(18.3, -37.5), T(38.2, -37.5), T(38.2, -7.3), T(18.3, -7.3)], lambda v: 71.55 - K * (ed(v)[0] - 18.3))
piece([T(21.2, -67.9), T(36.3, -67.9), T(36.3, -37.0), T(21.2, -37.0)], lambda v: 72.55 - K * (ed(v)[0] - 21.2))
piece([T(11.7, -77.0), T(14.7, -77.4), T(15.0, -67.5), T(11.7, -67.5)], lambda v: 69.4 - K * (ed(v)[0] - 11.7))
piece([M(497.0, 1460.3), M(511.5, 1460.3), M(520.0, 1470.5), M(505.5, 1470.5)], lambda v: 64.5 + 0.345 * (mz(v) - 1460.3))
piece([M(497.0, 1481.5), M(497.0, 1460.3), M(505.5, 1470.5)], lambda v: 64.6 + 0.4 * (mx(v) - 497.0))
piece([M(505.5, 1470.5), M(520.0, 1470.5), M(510.0, 1481.5), M(497.0, 1481.5)], lambda v: 68.0 - 0.31 * (mz(v) - 1470.5))
piece([M(516.0, 1443.2), M(530.8, 1443.2), M(537.0, 1452.6), M(524.3, 1452.6)], lambda v: 64.6 + 0.35 * (mz(v) - 1443.2))
piece([M(516.0, 1461.5), M(516.0, 1443.2), M(524.3, 1452.6)], lambda v: 64.6 + 0.4 * (mx(v) - 516.0))
piece([M(524.3, 1452.6), M(537.0, 1452.6), M(528.0, 1461.5), M(516.0, 1461.5)], lambda v: 67.9 - 0.32 * (mz(v) - 1452.6))


def tops(sd, dip=0.35, back=0.3, every=0.8):
    """The roof's height along a wall, as few points as carry its shape."""
    n = max(4, round(sd.L / every))
    pts = []
    for k in range(n + 1):
        s = min(max(sd.L * k / n, 0.05), sd.L - 0.05)
        h = next((h for h in (over(sd.at(s, o)) for o in (-back, 0.2, -1.0, -1.8)) if h), u(64.9))
        pts.append((sd.L * k / n, h - dip))
    for a, b in ((0, 1), (-1, -2)):              # an end that reads the next, taller roof would leave a spike
        if pts[a][1] > pts[b][1] + 1.2: pts[a] = (pts[a][0], pts[b][1])

    def thin(p):
        if len(p) < 3: return p
        (a, za), (b, zb) = p[0], p[-1]
        d = [abs(z - (za + (zb - za) * (s - a) / (b - a))) for s, z in p]
        i = max(range(len(p)), key=lambda i: d[i])
        return p if len(p) < 3 else thin(p[:i + 1])[:-1] + thin(p[i:]) if d[i] > 0.12 else [p[0], p[-1]]
    return thin(pts)


WALLS = []


def wall(sd, holes=(), low=None, mat='brick'):
    """A wall up to the roof's underside, with a pale base and a pale line in the brick."""
    tp = tops(sd)
    z0 = foot(sd) if low is None else low
    lo = min(z for _, z in tp)
    g = max(seen(sd, sd.L * k / 4, 0.3) for k in range(5))
    if low is None:
        holed(sd, z0, g + 0.75, [], 'base', step=20, lifts=False)
        z0 = g + 0.75
    if lo > z0: holed(sd, z0, lo, list(holes), mat, step=20, lifts=False)
    for (a, za), (b, zb) in zip(tp, tp[1:]):
        pts = [(*sd.at(a), lo), (*sd.at(b), lo)]
        if zb > lo + 1e-3: pts.append((*sd.at(b), zb))
        if za > lo + 1e-3: pts.append((*sd.at(a), za))
        if len(pts) > 2: poly(pts, mat)
    if low is None and lo > g + 2.9: line(sd, 0, sd.L, g + 2.75, 'line', 0.14, 0.02)
    return g


def door(sd, s, g, w=1.1):
    """An orange-brown door in a white frame, set on the wall."""
    box(sd, s - w / 2 - 0.1, s + w / 2 + 0.1, 0, 0.05, g - 0.3, g + 2.3, 'frame', skip='KB')
    face(sd, s - w / 2, s + w / 2, g, g + 2.2, 'door', 0.08)


def window2(sd, s, g, w=1.5, z0=1.0, z1=2.55):
    """Two white windows side by side, each with one upright bar."""
    for m in (-1, 1):
        a, b = s + m * (w / 2 + 0.15) - w / 2, s + m * (w / 2 + 0.15) + w / 2
        box(sd, a - 0.07, b + 0.07, 0, 0.06, g + z0 - 0.07, g + z1 + 0.07, 'frame', skip='KBLR')
        face(sd, a, a + w * 0.48, g + z0, g + z1, pick(6), 0.08)
        face(sd, a + w * 0.53, b, g + z0, g + z1, pick(6), 0.08)


OUT = [M(480.01 + x, 1477.66 - y) for x, y in (
    (-70.31, 24.86), (-79.21, 16.56), (-20.61, -45.04), (-12.71, -37.74), (-4.61, -37.74), (2.29, -45.24), (15.39, -33.34), (25.49, -44.34),
    (52.69, -19.54), (50.49, -17.14), (67.29, -1.84), (52.59, 14.06), (59.49, 20.36), (57.59, 22.36), (58.49, 32.56), (36.99, 34.36), (35.69, 20.16),
    (30.99, 16.56), (17.99, 17.26), (16.99, -3.54), (14.49, -6.14), (11.29, -3.04), (2.99, -11.34), (-1.11, -11.34), (-1.11, -7.54), (-14.61, -7.54),
    (-16.11, -11.24), (-27.11, -1.04), (-29.91, -4.04), (-32.71, -1.44), (-31.51, 18.16), (-45.01, 18.96), (-49.01, 23.56), (-49.71, 27.06), (-61.71, 27.26), (-62.01, 16.16))]
SIDES = loop(OUT)
ENTRY = 3
for i, sd in enumerate(SIDES):
    if i == ENTRY: continue
    g = wall(sd)
    if i == 1:                                   # the long west side, after the architects' drawing
        n = 6
        for k in range(n):
            c = sd.L * (k + 0.5) / n
            g1 = lambda s: seen(sd, s, 0.5)
            window2(sd, c - 1.2, g1(c))
            window2(sd, c + 3.2, g1(c))
            door(sd, c - (5.1 if k % 2 == 0 else -6.4), g1(c))
    elif sd.L > 7.5:                             # the other sides repeat its windows
        n = max(1, round(sd.L / 7.5))
        for k in range(n):
            c = sd.L * (k + 0.5) / n
            window2(sd, c, seen(sd, c, 0.5))
    elif sd.L < 4.6 and 20 < i < 30:
        door(sd, sd.L / 2, seen(sd, sd.L / 2, 0.5))


def step(a, b, low):
    """A bare wall standing up out of a lower roof."""
    wall(Side(a, b), low=u(low))


step(T(-77.9, 13.4), T(-65.0, 13.0), 64.0)
step(T(17.5, -37.4), T(36.0, -37.4), 66.0)                     # the gym's end above the next roof
step(T(5.5, -7.9), T(22.9, -7.9), 64.5)                        # the east wing's end above the front rooms
step(M(477.6, 1499.0), M(477.6, 1484.0), 64.5)                 # the library's sides
step(M(463.4, 1484.0), M(463.4, 1499.0), 64.5)

# The roof pop-ups on the west wing, with red cheeks.
for e in (-46.3, -26.8):
    a, b, c, d = T(e - 2.2, 12.9), T(e + 2.2, 12.9), T(e + 2.2, 18.6), T(e - 2.2, 18.6)
    z = lambda p, t: u(t)
    lo = lambda p: u(west_s(p)) - 0.1
    sd = Side(d, c)
    quad((*d, lo(d)), (*c, lo(c)), (*c, u(68.35)), (*d, u(68.35)), 'rust')
    face(sd, 0.3, sd.L - 0.3, u(67.45), u(68.2), 'glass', 0.03)
    poly([(*c, lo(c)), (*b, lo(b)), (*b, u(69.35)), (*c, u(68.35))], 'rust')
    poly([(*a, lo(a)), (*d, lo(d)), (*d, u(68.35)), (*a, u(69.35))], 'rust')
    roof([T(e - 2.6, 12.9), T(e + 2.6, 12.9), T(e + 2.6, 19.1), T(e - 2.6, 19.1)], lambda x, y: u(69.4) - 0.175 * (ed((x, y))[1] - 12.9), t=0.25, lit='fascia')

# --- the entrance ---
X = 471.3
front = Side(M(462, 1515.9), M(481, 1515.9))
P = lambda x: x - 462
G = ground(*at(X, 1517.5))
back = Side(M(467.3, 1515.95), M(475.4, 1515.95))
wall(Side(M(466.2, 1515.95), M(476.0, 1515.95)))
hw, eave, peak = 3.1, 69.35, 70.5                              # the tall gable
box(front, P(X - hw), P(X + hw), -6, 0, u(64.0), u(eave), 'brick', skip='TBK')
poly([(*front.at(P(X - hw)), u(eave)), (*front.at(P(X + hw)), u(eave)), (*front.at(P(X)), u(peak) - 0.1)], 'brick')
for m in (-1, 1):
    a, b = at(X, 1515.9 + 0.6), at(X, 1505.2)
    c, d = at(X + m * (hw + 0.6), 1501.5), at(X + m * (hw + 0.6), 1515.9 + 0.6)
    roof([tuple(a), tuple(b), tuple(c), tuple(d)], lambda x, y: u(peak + 0.15) - 0.33 * abs(x - (X - 480.01)), t=0.45)
    s = P(X + m * (hw + 0.25))
    box(front, s - 0.35, s + 0.35, -0.4, 0.6, u(68.2), u(69.2), 'fascia2')     # the fascia turning down at each side
roof([tuple(at(X - hw - 0.6, 1501.5)), tuple(at(X + hw + 0.6, 1501.5)), tuple(at(X, 1505.2))], lambda x, y: u(peak + 0.15) - 0.33 * (1505.2 - mz((x, y))), t=0.3)
w0, w1, z0, z1 = P(X - 1.9), P(X + 1.9), u(66.0), u(69.1)     # its gridded window
face(front, w0, w1, z0, z1, 'glass', 0.04)
for k in range(5):
    s = w0 + (w1 - w0) * k / 4
    face(front, s - 0.05, s + 0.05, z0, z1, 'teal', 0.07)
for r in (0, 0.5, 0.63, 0.75, 1):
    face(front, w0 - 0.05, w1 + 0.05, z0 + (z1 - z0) * r - 0.05, z0 + (z1 - z0) * r + 0.05, 'teal', 0.08)
box(front, w0 - 0.1, w1 + 0.1, 0, 0.12, z0 - 0.25, z0 - 0.05, 'rust', skip='K')
porch = [M(465.2, 1515.8), M(477.4, 1515.8), M(477.4, 1519.3), M(465.2, 1519.3)]      # the lean-to porch
roof(porch, lambda x, y: u(65.35) - 0.26 * (mz((x, y)) - 1515.8), t=0.32)
for x in (465.7, 476.9): tube(at(x, 1518.9), 0.11, G - 0.4, u(64.2), 'fascia', n=6, top=False)
q = lambda x: x - 466.2
bw = Side(M(466.2, 1515.95), M(476.0, 1515.95))                  # the teal glazing, with cream doors
face(bw, q(468.2), q(475.0), G + 0.02, G + 2.95, 'glass', 0.05)
for x in (468.2, 470.3, 471.6, 472.7, 473.9, 475.0): face(bw, q(x) - 0.05, q(x) + 0.05, G, G + 3.0, 'teal', 0.09)
for z in (0.06, 2.3, 2.95): face(bw, q(468.2), q(475.0), G + z - 0.05, G + z + 0.05, 'teal', 0.1)
for a, b in ((468.35, 469.2), (469.25, 470.1)):
    box(bw, q(a), q(b), 0, 0.13, G, G + 2.2, 'cream', skip='KB')
    face(bw, q(a) + 0.15, q(b) - 0.15, G + 1.0, G + 2.0, 'glass_dark', 0.15)
    face(bw, q(a) + 0.15, q(b) - 0.15, G + 0.2, G + 0.75, 'glass_dark', 0.15)
arm = SIDES[2]                                                 # steel birds on the brick, left of the entrance
for s, z in ((6.4, 67.1), (7.6, 66.6), (8.4, 67.3), (9.4, 67.8)):
    for m in (-1, 1):
        poly([(*arm.at(s, 0.1), u(z - 0.12)), (*arm.at(s + m * 0.45, 0.16), u(z + 0.2)), (*arm.at(s + m * 0.1, 0.1), u(z + 0.06))][::m], 'steel')

# The flagpole, and the brick sign with its ivy on the round lawn.
p = at(468.6, 1535.5)
tube(p, 0.07, ground(*p) - 0.2, ground(*p) + 9.0, 'steel', n=6)
sign = Side(M(466.6, 1551.5), M(473.6, 1551.5))
g = ground(*sign.at(3.5))
box(sign, 0, 7.0, -0.45, 0, g - 0.5, g + 0.25, 'base', skip='B')
box(sign, 0.1, 6.9, -0.4, -0.05, g + 0.25, g + 1.75, 'brick', skip='B')
text(sign, 3.0, 0.0, g + 1.3, 'FRANKLIN', 0.42, 'steel', width=3.6)
text(sign, 3.0, 0.0, g + 0.72, 'ELEMENTARY', 0.42, 'steel', width=4.6)
for s, r, z, h in ((0.5, 0.55, 1.45, 0.7), (1.6, 0.6, 1.6, 0.6), (2.9, 0.6, 1.62, 0.55), (4.2, 0.6, 1.6, 0.6), (5.4, 0.65, 1.4, 0.8), (6.2, 0.75, 0.9, 1.4), (6.6, 0.7, 0.1, 1.3)):
    bush(sign.at(s, -0.3), r, g + z, h, 'leaf', seed=s)
bush(sign.at(7.9, 0.2), 0.9, g - 0.1, 1.5, 'deep', seed=9)

# The boiler yard's units behind the gym, and two units on the gym roof, from the aerial photo.
P2 = T
for e, d, w, h in ((36.0, -46.6, 2.2, 1.9), (36.0, -41.6, 1.6, 1.4)):
    g = ground(*P2(e + 3.0, d))
    crate(P2, e + 1.2, e + 1.2 + w, d, d + 3.2, g - 0.3, g + h, 'kit')
for e, d, w in ((34.4, -25.0, 3.6), (34.8, -14.0, 1.4)):
    crate(P2, e, e + 1.8, d, d + w, u(65.5), u(67.9), 'kit')

finish('franklin_elementary', MATS, __file__, high=7.0, floor=0.0)
