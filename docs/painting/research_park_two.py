# Builds Building Two of WSU's Research & Technology Park on NE Eastgate Boulevard for Pullman Live (decision 0313):
# the three-cornered office building whose two long sides step in like saw teeth, and the solar panels on its lawn.
#
# The teeth, their fins, the roof's two slopes with the strip of high windows between them, the sunshades and the
# panels on the lawn are all measured from the 2024 lidar survey. WSU's photos of the park (researchpark.wsu.edu)
# give the cream concrete, the grid of raised squares in each bay, the brown caps, window frames and sunshades,
# the gravel beds with dark red bushes, the panels' frames on concrete drums and the red directory board.
# Estimates: the long back wall and the two porches, drawn from the published floor plan, as no photo shows
# them; and where exactly the directory board stands.
#
# usage: python -I research_park_two.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 1277,-1537 --grid 2 --margin 28 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/research_park_two.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(1271.73, -1530.25, 82.73)
MATS = {
    'cream': ('trim', rgb(255, 250, 226)),
    'square': ('trim', rgb(255, 255, 240)),
    'groove': ('trim', rgb(206, 190, 156)),
    'joint': ('trim', rgb(214, 200, 168)),
    'cap': ('trim', rgb(92, 70, 56)),
    'back': ('trim', rgb(214, 200, 170)),
    'flat': ('flat_roof', rgb(112, 118, 128)),
    'shade': ('iron', rgb(96, 74, 60)),
    'frame': ('iron', rgb(104, 80, 64)),
    'kit': ('iron', rgb(228, 228, 222)),
    'line': ('iron', rgb(108, 108, 108)),
    'panel': ('iron', rgb(62, 74, 118)),
    'grid': ('iron', rgb(196, 204, 214)),
    'drum': ('stone', rgb(206, 202, 192)),
    'gravel': ('stone', rgb(196, 148, 132)),
    'red': ('trim', rgb(206, 44, 52)),
    'white': ('trim', rgb(255, 252, 244)),
    'leaf': ('shingle', rgb(122, 62, 66)),
    'green': ('shingle', rgb(122, 146, 96)),
    'glass': ('glass', rgb(92, 104, 110)),
    'glass_dark': ('glass', rgb(52, 62, 70)),
    'light': ('lamp', rgb(255, 236, 196)),
}
P = turned(1248.37, -1568.26, 26.5)       # along the long back wall, and out towards the point
u = up
# The teeth: where each fin stands along the building on either side, and how far out each bay's wall is.
LEFT = [0.0, 6.7, 13.35, 20.1, 26.75, 33.5]
RIGHT = [82.7, 76.0, 69.35, 62.65, 55.95, 49.3]
OUT = [7.3, 13.8, 20.5, 27.15, 33.8, 40.5]
TOPS = [88.05, 88.35, 88.95, 89.3, 89.05, 88.8]
PORCH = (39.0, 43.4, 42.1)
FIN = 1.6
low = lambda d: u(87.42 + 0.0405 * d)
high = lambda d: u(89.28 - 0.0425 * (d - 19.4))


def side(a, b):
    return Side(P(*a), P(*b))


def bay(a, b, d, top, way):
    """One tooth's wall: the grid of raised squares over a row of windows under the sunshade."""
    sd = side((a, d), (b, d))
    g = seen(sd, sd.L / 2)
    s0, s1 = (0.95, sd.L - 0.55) if way > 0 else (0.55, sd.L - 0.95)
    hole = (s0, s1, g + 0.55, g + 1.95)
    holed(sd, g - 0.8, u(top) - 0.25, [hole], 'cream', step=14, lifts=False)
    ribbon(sd, *hole, 3, 'cream', depth=0.22, bar=0.1, every=4)
    box(sd, 0.0, sd.L, -0.35, 0.07, u(top) - 0.25, u(top), 'cap', skip='')
    # The sunshade: a dark shelf that slopes a little, on a thin arm at its open end.
    z = u(85.32)
    q = [(*sd.at(0, 0), z + 0.1), (*sd.at(0, 1.35), z - 0.06), (*sd.at(sd.L, 1.35), z - 0.06), (*sd.at(sd.L, 0), z + 0.1)]
    poly(q, 'shade')
    poly([(x, y, h - 0.1) for x, y, h in q[::-1]], 'shade')
    face(sd, 0, sd.L, z - 0.26, z - 0.05, 'shade', 1.35)
    # The squares.
    c0, c1, r0, r1 = s0 - 0.1, s1 + 0.1, z + 0.55, u(top) - 0.75
    cols, rows, gap = 7, 3, 0.1
    face(sd, c0, c1, r0, r1, 'groove', 0.015)
    w, h = (c1 - c0) / cols, (r1 - r0) / rows
    for i in range(cols):
        for j in range(rows):
            face(sd, c0 + i * w + gap / 2, c0 + (i + 1) * w - gap / 2, r0 + j * h + gap / 2, r0 + (j + 1) * h - gap / 2, 'square', 0.06)
    # Gravel and bushes between the fins.
    f = [sd.at(s, o) for s, o in ((0.1, 0.05), (0.1, 1.9), (sd.L - 0.1, 1.9), (sd.L - 0.1, 0.05))]
    poly([(*p, ground(*p) + 0.13) for p in f], 'gravel')
    for k, (s, o, r) in enumerate(((sd.L * 0.28, 1.05, 0.72), (sd.L * 0.62, 1.15, 0.6))):
        p = sd.at(s, o)
        bush(p, r, ground(*p) + 0.05, r * 2.0, 'leaf' if (k + round(a)) % 3 else 'green', seed=a + k)


def fin(e0, e1, d0, d1, top):
    g = min(ground(*P(e, d)) for e in (e0, e1) for d in (d0, d1)) - 0.8
    crate(P, e0, e1, d0, d1, g, u(top) - 0.22, 'cream')
    crate(P, e0 - 0.05, e1 + 0.05, d0, d1 + 0.05, u(top) - 0.22, u(top), 'cap')


for i in range(6):
    d0 = 0.0 if i == 0 else OUT[i - 1] - 0.3
    a1 = LEFT[i + 1] if i < 5 else PORCH[0]
    b1 = RIGHT[i + 1] if i < 5 else PORCH[1]
    bay(LEFT[i] + 0.45, a1, OUT[i], TOPS[i], 1)
    bay(b1, RIGHT[i] - 0.45, OUT[i], TOPS[i], -1)
    fin(LEFT[i], LEFT[i] + 0.45, d0, OUT[i] + FIN, TOPS[i] + 0.25)
    fin(RIGHT[i] - 0.45, RIGHT[i], d0, OUT[i] + FIN, TOPS[i] + 0.25)

# The porch at the point, and the tall blade wall that stands in front of it.
p0, p1, pd = PORCH
porch = side((p0, pd), (p1, pd))
g = seen(porch, 2)
top = u(88.5)
holed(porch, g - 0.8, top - 0.25, [(0.5, 3.9, g, g + 2.7)], 'cream', lifts=False)
glazing(porch, 0.5, 3.9, g + 2.1, g + 2.7, 4, 1, 'frame', 'glass', 0.5, 'cream')
glass_doors(porch, 0.5, 3.9, g, 2.1, 2, 'frame', 0.5, 'cream')
box(porch, 0, porch.L, -0.35, 0.07, top - 0.25, top, 'cap', skip='')
for a, b in (((p0, OUT[5]), (p0, pd)), ((p1, pd), (p1, OUT[5]))):
    sd = side(a, b)
    face(sd, 0, sd.L, g - 0.8, top, 'cream')
fin(41.15, 41.65, pd + 0.9, pd + 4.3, 87.35)

# The long back wall: bays between joints, each with a window or a door, and the porch in the middle.
back = side((82.7, 0), (0, 0))
g = min(seen(back, s) for s in (2, 40, 80))
n = 12
w = back.L / n
wins = []
for k in range(n):
    if k == n // 2 - 1 or k == n // 2: continue
    wins.append((k * w + 1.2, (k + 1) * w - 1.2, g + 0.95, g + 2.3))
door = (back.L / 2 - 1.9, back.L / 2 + 1.9, g, g + 2.5)
holed(back, g - 0.9, u(87.42) - 0.1, wins + [door], 'cream', step=20, lifts=False)
for a in wins: ribbon(back, *a, 3, 'cream', every=4)
for k in range(1, n): upright(back, k * w, g, u(87.3), 'joint', 0.08)
glass_doors(back, *door[:3], 2.5, 2, 'frame', 0.5, 'cream')
box(back, door[0] - 0.8, door[1] + 0.8, 0, 2.2, g + 2.75, g + 3.0, 'shade', skip='K')
for s in (door[0] - 0.6, door[1] + 0.6): tube(back.at(s, 2.0), 0.1, g - 0.4, g + 2.75, 'shade', n=6, top=False)
box(back, 0, back.L, -0.35, 0.09, u(87.42) - 0.14, u(87.42) + 0.12, 'cap', skip='')

# The two roofs, and the strip of high windows where the front one rises above the back.
step = [(62.65, 19.4), (48.3, 19.4), (41.3, 12.3), (34.3, 19.4), (20.1, 19.4)]
ring = [(0, 0), (0, OUT[0]), (LEFT[1], OUT[0]), (LEFT[1], OUT[1]), (LEFT[2], OUT[1]), (LEFT[2], OUT[2]), (LEFT[3], OUT[2])] + step[::-1]
ring += [(RIGHT[3], OUT[2]), (RIGHT[2], OUT[2]), (RIGHT[2], OUT[1]), (RIGHT[1], OUT[1]), (RIGHT[1], OUT[0]), (RIGHT[0], OUT[0]), (RIGHT[0], 0)]
poly([(*P(e, d), low(d)) for e, d in ring], 'flat')
ring = [(LEFT[3], 19.4), (LEFT[3], OUT[3]), (LEFT[4], OUT[3]), (LEFT[4], OUT[4]), (LEFT[5], OUT[4]), (LEFT[5], OUT[5]), (p0, OUT[5]), (p0, pd), (p1, pd), (p1, OUT[5])]
ring += [(RIGHT[5], OUT[5]), (RIGHT[5], OUT[4]), (RIGHT[4], OUT[4]), (RIGHT[4], OUT[3]), (RIGHT[3], OUT[3])] + step
poly([(*P(e, d), high(d)) for e, d in ring], 'flat')
for a, b in zip(step, step[1:]):
    sd = side(a, b)
    za, zb = high(a[1]), high(b[1])
    ya, yb = low(a[1]), low(b[1])
    quad((*sd.at(0), ya), (*sd.at(sd.L), yb), (*sd.at(sd.L), zb), (*sd.at(0), za), 'frame')
    m = max(1, round(sd.L / 2.4))
    for k in range(m):
        t0, t1 = (k + 0.04) / m, (k + 0.96) / m
        f = lambda t, v: (*sd.at(sd.L * t, 0.03), (ya + (yb - ya) * t) * (1 - v) + (za + (zb - za) * t) * v)
        quad(f(t0, 0.2), f(t1, 0.2), f(t1, 0.82), f(t0, 0.82), pick(4))
for e0, e1, d in ((20.1, 20.1, 0), (62.65, 62.65, 0)):
    a = side((e0, 19.4), (e0, OUT[2])) if e0 < 40 else side((e0, OUT[2]), (e0, 19.4))
    face(a, 0, a.L, low(19), high(19.4), 'cream')

# Rows of solar panels lying on the front roof.
for k in range(11):
    d = 20.6 + 1.62 * k
    half = 20.2 if d < 26.2 else 13.4 if d < 32.6 else 6.6
    for e0, e1 in ((41.3 - half, 40.4), (43.0, 41.3 + half * 0.82)):
        q = [(*P(e0, d), high(d) + 0.1), (*P(e0, d + 1.15), high(d) + 0.1), (*P(e1, d + 1.15), high(d) + 0.1), (*P(e1, d), high(d) + 0.1)]
        q = [(x, y, z + (0.28 if i in (0, 3) else 0.02)) for i, (x, y, z) in enumerate(q)]
        poly(q, 'panel')
        for t in (1 / 3, 2 / 3):
            e = e0 + (e1 - e0) * t
            a = lambda x, y, z: (*P(x, y), z + high(d) + 0.13)
            quad(a(e - 0.05, d, 0.28), a(e - 0.05, d + 1.15, 0.02), a(e + 0.05, d + 1.15, 0.02), a(e + 0.05, d, 0.28), 'grid')
for e, d in ((13.0, 4.3), (28.0, 13.5), (33.8, 23.0), (36.5, 31.6), (67.5, 4.2), (64.6, 15.4)):
    z = low(d) if d < 19 else high(d)
    crate(P, e - 1.1, e + 1.1, d - 0.9, d + 0.9, z - 0.1, z + 1.25, 'kit', 'line')

# The three rows of panels on the lawn.
def array(x0, x1, z0, z1, drop):
    """Panels tilted to the south on posts in concrete drums. `drop` is how much further south the row's east end is."""
    a, b = at(x0, z0), at(x1, z0 + drop)
    c, d = at(x1, z1 + drop), at(x0, z1)
    gz = sum(ground(*p) for p in (a, b, c, d)) / 4
    hi, lo = gz + 3.35, gz + 1.5
    A, B, C, D = (*a, hi), (*b, hi), (*c, lo), (*d, lo)
    poly([D, C, B, A], 'panel')
    poly([(x, y, z - 0.09) for x, y, z in (A, B, C, D)], 'line')
    mix = lambda s, t, l=0.02: tuple((A[i] * (1 - s) + B[i] * s) * (1 - t) + (D[i] * (1 - s) + C[i] * s) * t + (l if i == 2 else 0) for i in range(3))
    for t in (0.0, 0.25, 0.5, 0.75, 1.0):
        w = 0.012
        quad(mix(0, min(1, t + w)), mix(1, min(1, t + w)), mix(1, max(0, t - w)), mix(0, max(0, t - w)), 'grid')
    n = round((x1 - x0) / 1.9)
    for k in range(n + 1):
        s, w = k / n, 0.05 / (x1 - x0)
        quad(mix(max(0, s - w), 1), mix(min(1, s + w), 1), mix(min(1, s + w), 0), mix(max(0, s - w), 0), 'grid')
    m = max(2, round((x1 - x0) / 5))
    for k in range(m):
        q = mix((k + 0.5) / m, 0.5, -0.1)
        gg = ground(*q[:2])
        tube(Vector(q[:2]), 0.38, gg - 0.3, gg + 0.75, 'drum', n=7)
        tube(Vector(q[:2]), 0.1, gg + 0.75, q[2], 'line', n=5, top=False)


array(1296.0, 1308.6, -1511.0, -1506.9, 0.7)
array(1309.6, 1321.5, -1510.2, -1506.1, 0.7)
array(1271.8, 1295.0, -1502.0, -1497.9, 1.2)
array(1297.6, 1320.8, -1500.7, -1496.6, 1.2)
array(1278.5, 1303.0, -1492.2, -1488.1, 1.2)

# The red directory board by the walk.
p = at(1247.5, -1502.5)
t = Vector((math.cos(math.radians(-20)), math.sin(math.radians(-20))))
s = Side(p - t * 0.85, p + t * 0.85)
gz = ground(*p)
box(s, 0.0, 1.7, -0.05, 0.05, gz + 0.75, gz + 2.5, 'red')
for a in (0.0, 1.7): box(s, a - 0.07, a + 0.07, -0.08, 0.08, gz - 0.4, gz + 2.6, 'white', skip='B')
text(s, 0.85, 0.06, gz + 2.25, 'BUILDING TWO', 0.2, 'white', width=1.3)
text(s, 0.85, 0.06, gz + 1.96, 'DIRECTORY', 0.17, 'white', width=1.0)
for k in range(4): face(s, 0.25, 1.1 + 0.12 * (k % 3), gz + 1.55 - 0.18 * k, gz + 1.62 - 0.18 * k, 'white', 0.06)

finish('research_park_two', MATS, __file__, high=6.5, floor=0.0)
