# Builds the 17 buildings (18 blocks) of Timberline on the Green between Northeast Terre View Drive and Northeast Merman
# Drive, for Pullman Live (decision 0363).
#
# The 2024 lidar survey shows one plan throughout: a plain gabled block of three floors, 21 m by 13 m, with a stair hall
# under the roof carried down over it on one long side, and two stacks of balconies on the other. The hillside hides the
# lowest floor of some. The photos on the complex's listings show its look: white boards, slate blue ones on some parts,
# dark trim round the windows on white and white trim on blue, brown-grey shingles, and balconies with red edges. These
# buildings themselves show only through the windows of their own flats and clubhouse: white gable ends, balconies with
# white rails, and slate blue walls beside them; the outside photos are of the same complex's buildings across Terre View
# Drive.
# Checked again against the clear photos of its sister buildings (decision 0366): two rooms between each pair of balconies,
# a narrow window beside each balcony's door, and the balconies' side slate blue from end to end.
# Estimates: the blue on the sides the glimpses miss, the windows' places, and the door and window of the stair hall.
#
# usage: python -I timberline.py <ground.json> <out.blend> <out.glb> <a|b1..b4|c1|c3|c4|d1|d2|e|f1|f2|g1..g4>
#   ground.json from node tools/landmark-footprint.mjs --at 1478.2,-1275.99 --grid 2 --margin 14 --around
#   (each building's spot is the first pair in its row below; c1 is two blocks on one outline)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/timberline_<name>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

WHICH = sys.argv[-1].split('_')[-1]
# name: (outline's centre x, z), lowest ground, and its blocks: (roof's centre x, z, degrees clockwise from east, ridge,
# the side of the stairs: +1 is to the right of the long axis)
SPOTS = {
    'b1': ((1486.02, -1315.41), 87.409, ((1483.98, -1314.88, 89.1, 99.16, -1),)),
    'b2': ((1481.39, -1337.29), 85.974, ((1480.29, -1334.07, 90, 97.79, -1),)),
    'b3': ((1493.2, -1347.1), 85.951, ((1495.93, -1345.59, 0.7, 97.79, 1),)),
    'b4': ((1504.17, -1325.95), 88.213, ((1505.21, -1326.36, 91.1, 96.29, 1),)),
    'g1': ((1487.29, -1406.29), 84.235, ((1484.91, -1407.2, 89.9, 95.79, -1),)),
    'g2': ((1482.59, -1387.87), 83.957, ((1481.12, -1387.59, 90.3, 95.49, -1),)),
    'g3': ((1493.68, -1380.19), 84.49, ((1496.3, -1376.21, 1.2, 95.47, -1),)),
    'g4': ((1501.15, -1395.94), 86.001, ((1505.99, -1395.29, 91.1, 94.33, 1),)),
    'f1': ((1528.49, -1405.92), 86.146, ((1529.2, -1401.26, 0.5, 96.92, -1),)),
    'f2': ((1549.92, -1400.65), 86.911, ((1548.7, -1396.93, 0, 97.54, -1),)),
    'e': ((1572.53, -1387.15), 88.362, ((1572.87, -1384.71, 38.9, 99.98, -1),)),
    'd1': ((1587.61, -1351.22), 91.191, ((1588, -1355.03, -36.5, 102.22, 1),)),
    'd2': ((1608, -1361.45), 91.947, ((1605.93, -1363.77, -36.5, 102.83, 1),)),
    'c1': ((1536.91, -1348.52), 87.822, ((1538.23, -1336.2, 90.3, 99.72, -1), (1534.78, -1355.75, 90.1, 99.14, -1),)),
    'c3': ((1550.19, -1364.89), 88.264, ((1551.4, -1366.98, 0.6, 98.98, 1),)),
    'c4': ((1556.17, -1348.76), 89.506, ((1559.75, -1347.9, 90.4, 97.82, 1),)),
    'a': ((1478.2, -1275.99), 88.084, ((1480.45, -1272.34, -26, 96.74, -1),)),
}
MATS = {
    'lap': ('siding', rgb(255, 254, 248)),
    'blue': ('siding', rgb(122, 130, 142)),
    'dark': ('trim', rgb(74, 84, 102)),
    'white': ('trim', rgb(255, 253, 246)),
    'red': ('trim', rgb(188, 62, 56)),
    'roof': ('shingle', rgb(132, 118, 106)),
    'fascia': ('trim', rgb(250, 246, 234)),
    'under': ('trim', rgb(206, 198, 180)),
    'joist': ('wood', rgb(150, 128, 104)),
    'deck': ('wood', rgb(178, 164, 146)),
    'floor': ('stone', rgb(196, 192, 182)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
CENTRE, SEAT, BLOCKS = SPOTS[WHICH]
place(*CENTRE, SEAT)
K, T = 0.508, 0.24                              # the roof's slope and thickness
HALF, WALL, LONG, EAVE = 10.3, 5.95, 10.75, 6.6 # the walls' half length and depth, the roof's
OUT, HALL = 9.1, 2.6                            # how far out the stair hall comes, and its half width
LIFT = 2.7


def light(sd, s, sill, w, h=1.25, mat='dark', panes=2, out=0.0):
    """A window, cut short or left out where the hill stands in front of it."""
    low = ground(*sd.at(s, out + 0.5)) + 0.12 + SPOT[2]
    if sill + h - low < 0.45: return
    a = max(sill, low)
    window(sd, s, a, w, sill + h - a, panes, out=out, frame=mat, rim=0.1)


def block(x, z, degrees, ridge, sg):
    H = House(x, z, degrees)
    fs = [ridge - 10.75 + LIFT * i for i in range(3)]
    top = ridge - K * WALL - T
    for s in (-1, 1):
        H.slab([(-LONG, 0), (LONG, 0), (LONG, s * EAVE), (-LONG, s * EAVE)], lambda u, v: ridge - K * abs(v), T, inner=(0,))

    def faced(v, way, u0, u1):
        sd = H.side((u0, v), (u1, v)) if way > 0 else H.side((u1, v), (u0, v))
        return sd, (lambda u: u - u0) if way > 0 else (lambda u: u1 - u)

    # the balconies' side
    sd, at = faced(-sg * WALL, -sg, -HALF, HALF)
    panel(sd, 0, sd.L, [(top, 'blue')], step=14)
    for c in (-5.3, 5.3):
        inner = 1 if c < 0 else -1
        s0, s1 = at(c) - 2.3, at(c) + 2.3
        lo = ground(*sd.at(at(c), 1.2))
        for i, f in enumerate(fs):
            zf = up(f)
            if zf < lo - 0.9: continue
            zf = max(zf, lo + 0.05) if i == 0 else zf
            patio_door(sd, at(c) - 1.0, at(c) + 1.0, zf + 0.03, 1.95, 'white')
            light(sd, at(c - inner * 1.75), f + 0.75, 0.6, 1.2, 'white', 1)
            if i == 0 or zf - lo < 0.5:
                crops(sd, s0, s1, lo + 0.05, 1.9, 'floor')
                continue
            deck(sd, s0, s1, 1.75, zf, 0.3, rail='white', mat='red', under='joist', h=1.08, every=0.3)
        for s in (s0 + 0.12, s1 - 0.12): post(sd.at(s, 1.62), ground(*sd.at(s, 1.62)) - 0.4, up(fs[2]) - 0.3, sd.t, 0.15, 'dark')
    for u in (-9.0, -1.4, 1.4, 9.0):
        for f in fs: light(sd, at(u), f + 0.75, 1.4, 1.2, 'white')

    # the stairs' side, and the hall under the roof carried down
    sd, at = faced(sg * WALL, sg, -HALF, HALF)
    h0, h1 = sorted((at(-HALL), at(HALL)))
    for a, b in ((0, h0), (h1, sd.L)): panel(sd, a, b, [(top, 'lap')], step=14)
    for u in (-8.5, -4.7, 4.7, 8.5):
        for f in fs: light(sd, at(u), f + (0.75 if abs(u) > 6 else 0.95), 1.5 if abs(u) > 6 else 0.95, 1.2 if abs(u) > 6 else 1.0, panes=2 if abs(u) > 6 else 1)
    H.slab([(-HALL - 0.4, sg * EAVE), (HALL + 0.4, sg * EAVE), (HALL + 0.4, sg * (OUT + 0.5)), (-HALL - 0.4, sg * (OUT + 0.5))],
           lambda u, v: ridge - K * abs(v), T, inner=(0,))
    low = ridge - K * OUT - T
    fr = sd.part(h0, h1, OUT - WALL)
    panel(fr, 0, fr.L, [(low, 'blue')])
    for s, (a, b) in ((h0, (OUT - WALL, 0)), (h1, (0, OUT - WALL))):      # its cheeks, climbing with the roof
        p, q = sd.at(s, a), sd.at(s, b)
        za, zb = (low, top) if a > b else (top, low)
        ft = min(ground(*p), ground(*q)) - 0.7
        facing([(*p, ft), (*q, ft), (*q, up(zb)), (*p, up(za))], (*(sd.t * (-1 if s == h0 else 1)), 0), 'blue')
    g = ground(*fr.at(fr.L / 2, 0.6)) + 0.08
    patio = g + SPOT[2]
    face(fr, fr.L / 2 - 1.0, fr.L / 2 + 1.0, g, g + 2.25, 'white', 0.02)
    face(fr, fr.L / 2 - 0.9, fr.L / 2 + 0.1, g, g + 2.1, 'red', 0.04)
    face(fr, fr.L / 2 + 0.2, fr.L / 2 + 0.85, g + 0.1, g + 2.1, lit(), 0.04)
    if low - patio > 4.0: window(fr, fr.L / 2, patio + 2.9, 1.5, min(1.3, low - patio - 3.3), 2, frame='white', rim=0.1)
    crops(fr, fr.L / 2 - 1.3, fr.L / 2 + 1.3, g, 1.4, 'floor')

    # the gable ends
    for e in (-1, 1):
        w = H.side((e * HALF, e * WALL), (e * HALF, -e * WALL))
        panel(w, 0, w.L, [(top, 'lap')], step=14)
        peak(w, 0, w.L, top, K * WALL, 'lap')
        for s in (0.08, w.L - 0.08): face(w, s - 0.08, s + 0.08, foot(w) + 0.4, up(top), 'dark', 0.02)
        face(w, w.L / 2 - 0.3, w.L / 2 + 0.3, up(ridge) - 1.6, up(ridge) - 0.95, 'dark', 0.03)
        for s in (w.L / 2 - 2.9, w.L / 2 + 2.9):
            for f in fs: light(w, s, f + 0.85, 1.35)


for b in BLOCKS: block(*b)
finish('timberline_' + WHICH, MATS, __file__, high=5.0, floor=0.0)
