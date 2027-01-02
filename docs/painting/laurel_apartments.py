# Builds the Laurel Apartments on NW Turner Drive for Pullman Live (decision 0345).
#
# Two storeys round a garden court, under a flat white roof with a raised rim: the outline of the block and the court,
# and every height, are measured from the 2024 lidar survey. The court follows the photos on WSU's off-campus housing
# site: walls of rough grey-brown panels, a concrete walk round the upper floor with a thin black railing under the wide
# roof, tan doors, dark-framed windows, stairs in the corners, wooden planters and round garden lamps. The wide
# three-part windows are from the photos taken inside.
# Estimates: no photo shows the outside walls, so they use the court's panels and those windows, spaced evenly; the
# stair openings in the two short sides are where the aerial photo shows their landings.
#
# usage: python -I laurel_apartments.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 94,-1472 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/laurel_apartments.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(94.08, -1472.5, 63.5)
MATS = {
    'wall': ('stone', rgb(174, 162, 146)),
    'panel': ('siding', rgb(158, 146, 134)),
    'joint': ('trim', rgb(128, 118, 106)),
    'brown': ('trim', rgb(104, 76, 58)),
    'cap': ('trim', rgb(236, 232, 222)),
    'roof': ('flat_roof', rgb(238, 234, 224)),
    'soffit': ('trim', rgb(222, 212, 192)),
    'deck': ('trim', rgb(198, 192, 180)),
    'rail': ('iron', rgb(44, 44, 46)),
    'door': ('trim', rgb(216, 192, 156)),
    'dark': ('trim', rgb(74, 62, 54)),
    'wood': ('wood', rgb(206, 138, 78)),
    'leaf': ('shingle', rgb(112, 150, 86)),
    'kit': ('iron', rgb(190, 190, 186)),
    'light': ('lamp', rgb(255, 250, 236)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(94, -1472.5, 48)          # e along the block to the south-east, d to the south-west
W, E, N, D = -19.6, 20.5, -17.2, 18.4
w, e, n, d = -9.7, 11.1, -6.1, 7.4    # the court, wall to wall; the roof reaches 1.5 m out over it
RIM, ROOF, FLOOR, LOW = u(69.7), u(69.0), u(66.35), u(63.55)
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))

# --- the roof: a white ring with a rim on both edges, hanging over the court's walk ---
o, c = 0.45, 1.5
ring = lambda a: [T(W - a, N - a), T(E + a, N - a), T(E + a, D + a), T(W - a, D + a)]
hole = lambda a: [T(w + a, n + a), T(e - a, n + a), T(e - a, d - a), T(w + a, d - a)]
for outer, inner, z, mat, flip in ((ring(o - 0.28), hole(c - 0.28), ROOF, 'roof', False), (ring(o), hole(c), RIM - 0.95, 'soffit', True)):
    for k in range(4):
        j = (k + 1) % 4
        q = [(*outer[k], z), (*inner[k], z), (*inner[j], z), (*outer[j], z)]
        poly(q[::-1] if flip else q, mat)
for loop_, sign in ((ring(o), 1), (hole(c), -1)):
    for k in range(4):
        a, b = loop_[k], loop_[(k + 1) % 4]
        sd = Side(b, a) if sign == 1 else Side(a, b)
        face(sd, 0, sd.L, RIM - 0.95, RIM - 0.2, 'brown', 0)
        x = 0 if sign == 1 else 0.3
        box(sd, -x, sd.L + x, -0.3, 0.05, RIM - 0.2, RIM, 'cap', skip='B')
        poly([(*sd.at(sd.L + x, -0.3), ROOF), (*sd.at(-x, -0.3), ROOF), (*sd.at(-x, -0.3), RIM - 0.2), (*sd.at(sd.L + x, -0.3), RIM - 0.2)], 'cap')


def triple(sd, m, z, wide=2.3, h=1.3):
    """A wide window in a dark frame: a big pane between two narrow ones."""
    box(sd, m - wide / 2 - 0.09, m + wide / 2 + 0.09, 0, 0.06, z - 0.09, z + h + 0.09, 'dark', skip='KBLR')
    a = m - wide / 2
    for s0, s1 in ((0, 0.27), (0.3, 0.7), (0.73, 1)): face(sd, a + wide * s0, a + wide * s1, z, z + h, pick(4), 0.08)


def outside(sd, gaps=()):
    """An outer wall of panels, with two rows of windows and the stair openings."""
    z0 = foot(sd)
    holes = [(m - 1.3, m + 1.3, z0 + 0.01, RIM - 1.0) for m in gaps]
    holed(sd, z0, RIM - 0.95, holes, 'wall', step=14, lifts=False)
    face(sd, 0, sd.L, FLOOR - 0.3, FLOOR - 0.05, 'joint', 0.03)
    count = round(sd.L / 4.1)
    for k in range(count + 1): upright(sd, min(max(sd.L * k / count, 0.05), sd.L - 0.05), z0, RIM - 0.95, 'joint', 0.1, 0.03)
    for k in range(count):
        m = sd.L * (k + 0.5) / count
        if any(abs(m - g) < 2.7 for g in gaps): continue
        for z in (LOW + 0.95, FLOOR + 0.95):
            if z > seen(sd, m) + 0.1: triple(sd, m, z)
    for m in gaps:                                    # the way in, with the stairs and the landing's railing
        g = seen(sd, m, 0.4)
        opening(sd, m - 1.3, m + 1.3, z0, RIM - 1.0, 3.0, 'panel')
        face(sd, m - 1.3, m + 1.3, g - 0.1, RIM - 1.0, 'panel', -3.0)
        box(sd, m - 1.3, m + 1.3, -3.0, -3.0 + 1.5, FLOOR - 0.25, FLOOR, 'deck', skip='KLR')
        face(sd, m - 0.5, m + 0.45, FLOOR, FLOOR + 2.1, 'door', -2.95)
        bars(sd, m - 1.3, m + 1.3, FLOOR, -1.5)
        for k in range(9):
            a = g + (FLOOR - g) * (k + 1) / 10
            box(sd, m + 0.15, m + 1.2, -1.5 + 0.2 * (8 - k) - 1.5, -1.5 + 0.2 * (8 - k) - 1.2, a - 0.07, a, 'deck', skip='KB')


def bars(sd, s0, s1, z, out, every=0.55):
    for h in (0.1, 1.02): face(sd, s0, s1, z + h - 0.03, z + h + 0.03, 'rail', out)
    k = max(2, round((s1 - s0) / every))
    for i in range(k + 1): face(sd, s0 + (s1 - s0) * i / k - 0.02, s0 + (s1 - s0) * i / k + 0.02, z, z + 1.0, 'rail', out)


outside(S(W, D, E, D))
outside(S(E, D, E, N), gaps=(D - 8.2, D + 4.2))
outside(S(E, N, W, N))
outside(S(W, N, W, D), gaps=(-4.2 - N, 8.2 - N))

# --- the court: doors and windows on both floors, and the railed walk ---
for a, b in (((e, d), (w, d)), ((w, d), (w, n)), ((w, n), (e, n)), ((e, n), (e, d))):
    sd = S(*a, *b)
    mat = 'wall' if sd.L > 12 else 'panel'
    holed(sd, LOW - 0.8, RIM - 0.95, [], mat, step=14, lifts=False)
    count = 4 if sd.L > 12 else 2
    for k in range(count):
        m = sd.L * (k + 0.5) / count
        for z in (LOW, FLOOR):
            box(sd, m - 1.35, m - 0.3, 0, 0.05, z, z + 2.15, 'dark', skip='KB')
            face(sd, m - 1.27, m - 0.38, z, z + 2.07, 'door', 0.07)
            box(sd, m + 0.15, m + 1.55, 0, 0.05, z + 0.85, z + 2.15, 'dark', skip='KB')
            for s0 in (m + 0.22, m + 0.88): face(sd, s0, s0 + 0.6, z + 0.92, z + 2.08, pick(3), 0.07)
    walk = sd.part(0, sd.L, 1.35)
    poly([(*sd.at(0), FLOOR), (*walk.at(1.35), FLOOR), (*walk.at(sd.L - 1.35), FLOOR), (*sd.at(sd.L), FLOOR)], 'deck')
    poly([(*sd.at(sd.L), FLOOR - 0.28), (*walk.at(sd.L - 1.35), FLOOR - 0.28), (*walk.at(1.35), FLOOR - 0.28), (*sd.at(0), FLOOR - 0.28)], 'soffit')
    face(walk, 1.35, sd.L - 1.35, FLOOR - 0.28, FLOOR, 'deck')
    bars(walk, 1.35, sd.L - 1.35, FLOOR, 0.0)
    for s in (1.4, sd.L - 1.4): box(walk, s - 0.07, s + 0.07, -0.12, 0.02, LOW - 0.4, RIM - 0.95, 'rail', skip='TBK')
PP = lambda a, b: T(a, b)
for x, z in ((-3.5, 2.6), (5.2, -1.4)):               # the wooden planters
    g = ground(*T(x, z))
    crate(lambda a, b: T(x + a, z + b), -0.9, 0.9, -0.6, 0.6, g - 0.2, g + 0.85, 'wood')
    bush(T(x, z), 0.6, g + 0.75, 0.45, 'leaf', seed=x)
for x, z in ((-5.4, -2.2), (2.0, 3.6)):               # the round lamps
    p = T(x, z)
    g = ground(*p)
    tube(p, 0.05, g - 0.2, g + 2.0, 'rail', n=5)
    for r0, r1, z0, z1 in ((0.1, 0.24, 2.0, 2.14), (0.24, 0.24, 2.14, 2.34), (0.24, 0.08, 2.34, 2.48)): tube(p, r0, g + z0, g + z1, 'light', n=7, r1=r1)
for x, z in ((-13, -11), (2, -11.5), (14, -10), (-14, 12), (1, 12.5), (13, 12)):       # vents and boxes on the roof
    crate(lambda a, b: T(x + a, z + b), 0, 0.9, 0, 0.9, ROOF, ROOF + 0.45, 'kit')

finish('laurel_apartments', MATS, __file__, high=6.0, floor=0.0)
