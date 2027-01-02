# Builds Pullman Care (once the Avalon Care Center), the nursing home on NW Deane Street, for Pullman Live (decision 0345).
#
# One storey: two long flat-roofed wings with taller rooms between them. Every roof's outline and height is measured
# from the 2024 lidar survey. The walls follow the home's own photos on Seniorly: beige stucco with a flat post between
# the windows, wide dark-framed windows with a brown blind in the middle, a red brick sill on the south wing, deep cream
# roof edges, the glass front doors under a striped awning, and the brick pier by the big panes at the garden.
# Estimates: no photo shows the east side of the north wing, the north end or the kitchen side, so they repeat the
# photographed windows.
#
# usage: python -I pullman_care.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 311,-1216 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_care.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(311.08, -1216.22, 49.25)
MATS = {
    'wall': ('trim', rgb(226, 210, 178)),
    'post': ('trim', rgb(214, 198, 166)),
    'brick': ('brick', rgb(190, 96, 68)),
    'fascia': ('trim', rgb(244, 234, 208)),
    'fascia2': ('trim', rgb(250, 242, 220)),
    'under': ('trim', rgb(222, 210, 184)),
    'roof': ('flat_roof', rgb(238, 232, 220)),
    'grey': ('flat_roof', rgb(164, 172, 176)),
    'dark': ('trim', rgb(72, 62, 56)),
    'blind': ('trim', rgb(178, 104, 62)),
    'frame': ('trim', rgb(250, 248, 240)),
    'door': ('trim', rgb(196, 178, 148)),
    'stripe': ('trim', rgb(120, 112, 104)),
    'kit': ('iron', rgb(192, 192, 188)),
    'leaf': ('shingle', rgb(104, 142, 76)),
    'deep': ('shingle', rgb(74, 108, 68)),
    'stone': ('stone', rgb(196, 164, 132)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(311, -1216, 9.5)          # e across to the east, d along to the south
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))


def slab(e0, e1, d0, d1, top, mat='roof', t=0.42):
    roof([T(e0, d0), T(e1, d0), T(e1, d1), T(e0, d1)], (lambda x, y: top) if not callable(top) else top, t=t, mat=mat)


def bay(sd, m, g, w=2.7, brick=False):
    """A wide window: two dark side panes and a brown blind in the middle."""
    z0, z1 = g + 0.8, g + 2.25
    box(sd, m - w / 2 - 0.08, m + w / 2 + 0.08, 0, 0.06, z0 - 0.08, z1 + 0.08, 'dark', skip='KBLR')
    a = m - w / 2
    for s0, s1, mat in ((0, 0.25, 'glass_dark'), (0.28, 0.72, 'blind'), (0.75, 1, pick(2))): face(sd, a + w * s0, a + w * s1, z0, z1, mat, 0.08)
    if brick: box(sd, m - w / 2 - 0.3, m + w / 2 + 0.3, 0, 0.1, g - 0.4, z0 - 0.1, 'brick', skip='KB')


def wall(sd, top, every=0, brick=False, skip=(), first=0.0):
    """A stucco wall with its row of windows and the flat posts between them."""
    z0 = foot(sd)
    holed(sd, z0, top, [], 'wall', step=16, lifts=False)
    if not every: return
    count = round(sd.L / every)
    for k in range(count + 1):
        s = min(max(sd.L * k / count, 0.15), sd.L - 0.15)
        box(sd, s - 0.14, s + 0.14, 0, 0.16, z0, top, 'post', skip='KTB')
    for k in range(count):
        if k in skip: continue
        m = sd.L * (k + 0.5) / count
        bay(sd, m, max(seen(sd, m), LEVEL), min(2.7, sd.L / count - 0.9), brick)


LEVEL = u(49.35)
LOW = u(52.4)
# --- the south wing ---
slab(-11.8, 10.8, 0.8, 35.4, LOW)
wall(S(-10.9, 0.0, -10.9, 34.6), LOW - 0.4, 3.85)
wall(S(-10.9, 34.6, 9.9, 34.6), LOW - 0.4)
wall(S(9.9, 34.6, 9.9, 7.0), LOW - 0.4, 3.9, brick=True)
# --- the north wing ---
slab(-9.9, 13.7, -37.4, -14.0, LOW)
wall(S(12.8, -6.0, 12.8, -36.5), LOW - 0.4, 3.85)
wall(S(12.8, -36.5, -9.0, -36.5), LOW - 0.4, 5.4)
wall(S(-9.0, -36.5, -9.0, -14.0), LOW - 0.4, 3.75)
# --- the rooms between them, a little taller ---
slab(-11.9, 3.6, -16.4, 1.6, u(53.4), 'grey')
slab(-9.5, 6.0, -9.4, 0.9, u(53.95), 'roof')
for a in ((-11.3, -16.0, -11.3, -8.0), (3.2, -5.0, 3.2, -16.0), (3.2, -16.0, -11.3, -16.0), (-11.3, 1.2, 3.2, 1.2)):
    wall(S(*a), u(53.1))
slab(-19.1, -11.0, -9.6, 0.4, LOW)
slab(-19.1, -9.9, -0.3, 6.4, u(53.3), 'grey')
wall(S(-18.4, -9.0, -18.4, 5.8), LOW - 0.3, 3.7)
wall(S(-18.4, 5.8, -10.6, 5.8), u(53.0), 3.9)
wall(S(-10.6, -9.0, -18.4, -9.0), LOW - 0.3, 3.9)
wall(S(-18.4, 0.0, -18.4, 5.8), u(53.0))
# the east rooms, under a low ridge
ridge = lambda x, y: u(54.0) - 0.11 * abs((x + 311.08 - 311) * -math.sin(math.radians(9.5)) + (-1216.22 - y + 1216) * math.cos(math.radians(9.5)))
for d0, d1 in ((-8.7, 0.0), (0.0, 8.6)): slab(3.4, 17.4, d0, d1, ridge, 'grey')
east = S(16.6, 7.9, 16.6, -8.0)
wall(east, u(52.95), 3.9)
poly([(*east.at(0), u(52.95)), (*east.at(east.L), u(52.95)), (*east.at(east.L / 2), u(53.75))], 'wall')
wall(S(16.6, -8.0, 4.2, -8.0), u(52.8))
front = S(9.9, 7.9, 16.6, 7.9)
wall(front, u(52.8))

# --- the front door, in its awning ---
g = seen(front, 3.0, 0.5)
box(front, 0.0, 0.9, 0, 0.35, g - 0.5, u(52.7), 'brick', skip='KB')
box(front, 5.6, 6.7, 0, 0.35, g - 0.5, u(52.7), 'brick', skip='KB')
box(front, 1.0, 5.5, 0, 0.06, g - 0.1, g + 2.55, 'frame', skip='KB')
for k in range(4): face(front, 1.12 + k * 1.09, 2.1 + k * 1.09, g + 0.1, g + 2.42, pick(5), 0.09)
for s in (3.2, 3.36): face(front, s - 0.03, s + 0.03, g + 0.9, g + 1.3, 'dark', 0.12)
a, b = (*front.at(0.8, 1.7), g + 2.65), (*front.at(5.7, 1.7), g + 2.65)
c, e = (*front.at(5.7, 0), g + 3.2), (*front.at(0.8, 0), g + 3.2)
quad(a, b, c, e, 'frame')
quad(e, c, b, a, 'under')
for k in range(15):
    s = 0.8 + 4.9 * k / 15
    face(front, s, s + 4.9 / 15, g + 2.25, g + 2.68, 'frame' if k % 2 else 'stripe', 1.7)
for s in (0.95, 5.55): tube(front.at(s, 1.6), 0.05, g - 0.2, g + 2.6, 'frame', n=5, top=False)

# The garden corner: a brick pier and big panes beside the west rooms.
garden = S(-10.6, -9.0, -18.4, -9.0)
g = max(seen(garden, 3.0), LEVEL)
box(garden, 7.0, 7.8, 0, 0.3, g - 0.6, LOW - 0.35, 'brick', skip='KB')
box(garden, 0.6, 6.9, 0, 0.1, g - 0.1, g + 2.5, 'frame', skip='KB')
for k in range(4): face(garden, 0.72 + k * 1.55, 2.13 + k * 1.55, g + 0.1, g + 2.38, pick(4), 0.13)

# Boxes and vents on the roofs, from the aerial photo.
for x, z, w, d, h, t in ((-4.2, 31.0, 1.4, 1.8, 0.9, 52.4), (1.6, 12.6, 1.0, 1.0, 0.6, 52.4), (1.0, -27.5, 1.3, 1.7, 0.8, 52.4), (-2.0, -22.0, 1.0, 1.0, 0.5, 52.4), (-6.0, -12.0, 1.4, 1.2, 0.8, 53.4), (0.2, -3.2, 1.6, 1.6, 0.9, 53.95)):
    crate(lambda a, b: T(x + a, z + b), 0, w, 0, d, u(t) - 0.1, u(t) + h, 'kit')

# Shrubs and rocks along the front wing, and under the west windows.
front2 = S(9.9, 34.6, 9.9, 7.0)
for s, r, h, m in ((1.5, 0.8, 0.9, 'deep'), (5.0, 0.7, 0.8, 'leaf'), (9.5, 0.8, 0.9, 'deep'), (14.0, 0.7, 0.8, 'leaf'), (19.0, 0.8, 0.9, 'deep'), (23.5, 0.7, 0.7, 'leaf')):
    p = front2.at(s, 1.3)
    bush(p, r, ground(*p) - 0.1, h, m, seed=s)
west = S(-9.0, -36.5, -9.0, -14.0)
for s, r, h, m in ((1.9, 0.7, 1.7, 'deep'), (5.6, 0.6, 0.8, 'leaf'), (9.4, 0.7, 1.6, 'deep'), (13.1, 0.6, 0.9, 'leaf'), (16.9, 0.9, 1.3, 'deep')):
    p = west.at(s, 1.2)
    bush(p, r, ground(*p) - 0.1, h, m, seed=s)
for e_, d_, r in ((12.2, 31.5, 0.6), (12.6, 28.6, 0.5), (11.9, 33.6, 0.5)):
    p = T(e_, d_)
    bush(p, r, ground(*p) - 0.15, 0.6, 'stone', seed=r)
pole = T(21.0, 1.0)
tube(pole, 0.06, ground(*pole) - 0.2, ground(*pole) + 7.5, 'frame', n=5)

finish('pullman_care', MATS, __file__, high=5.0, floor=0.0)
