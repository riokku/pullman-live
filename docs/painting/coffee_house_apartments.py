# Builds the Coffee House Apartments on SE Latah Street for Pullman Live (decision 0345).
#
# Three floors of flats over a concrete garage level. The roof, the eaves and the back's steps are measured from the
# 2024 lidar survey, which puts the building a little east of the map's outline. The street side and the west end
# follow the photo on WSU's off-campus housing site: grey lap siding with dark red bands between the floors, white
# windows, balconies on steel posts with thin black railings, tall bays ending in round white-edged tops, the garage
# door, and the white and red sign among its boulders.
# Estimates: no photo shows the back or the east end, so they repeat the west end's siding, bands and windows; the
# number of garage doors is a guess.
#
# usage: python -I coffee_house_apartments.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 694,604 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/coffee_house_apartments.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(693.8, 599.29, 24.79)
MATS = {
    'wall': ('siding', rgb(176, 184, 182)),
    'bay': ('siding', rgb(214, 218, 212)),
    'red': ('trim', rgb(166, 52, 54)),
    'base': ('stone', rgb(188, 184, 172)),
    'roof': ('shingle', rgb(110, 118, 122)),
    'fascia': ('trim', rgb(166, 52, 54)),
    'fascia2': ('trim', rgb(150, 46, 50)),
    'under': ('trim', rgb(206, 206, 198)),
    'frame': ('trim', rgb(250, 248, 240)),
    'deck': ('trim', rgb(150, 156, 156)),
    'rail': ('iron', rgb(52, 54, 58)),
    'post': ('trim', rgb(160, 168, 168)),
    'dock': ('trim', rgb(238, 236, 226)),
    'line': ('iron', rgb(186, 184, 176)),
    'rock': ('stone', rgb(176, 142, 110)),
    'leaf': ('shingle', rgb(132, 158, 92)),
    'ink': ('trim', rgb(34, 32, 34)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
K = 0.33
T = turned(694, 604, 52)             # e along the street to the south-east, d towards the street
W, E = -28.1, 30.6                   # the two ends
F, B, MID = 4.5, -13.9, -4.2         # the front wall, the back wall and the ridge
RIDGE = 40.0
FLOORS = (28.3, 31.15, 34.0, 36.75)
main = lambda v: 0
c, s = math.cos(math.radians(52)), math.sin(math.radians(52))


def ed(x, y):
    a, b = x + 693.8 - 694, 599.29 - y - 604
    return a * c + b * s, -a * s + b * c


top = lambda x, y: u(RIDGE - K * abs(ed(x, y)[1] - MID))
# --- the roof: a long ridge, the back half starting further east, and a low ridge across over every bay ---
roof([T(W - 0.5, MID), T(E + 0.5, MID), T(E + 0.5, F + 0.55), T(W - 0.5, F + 0.55)], top, t=0.3)
roof([T(-24.6, MID), T(E + 0.5, MID), T(E + 0.5, B - 0.5), T(-24.6, B - 0.5)], top, t=0.3)
FRONT = ((-17.7, 2.3), (-9.2, 3.0), (5.0, 3.5), (19.8, 3.3))           # the bays on the street: middle and half width
BACK = ((-14.9, 3.0), (-5.6, 3.0), (9.6, 3.2), (22.4, 3.2))
for m, half, d0, d1 in [(m, h, MID + 2.5, F + 0.55) for m, h in FRONT] + [(m, h, MID - 2.5, B - 0.6) for m, h in BACK]:
    for k in (-1, 1):
        roof([T(m, d0), T(m + k * (half + (0.05 if d0 > MID else 0.4)), d0 + (0.37 * half / K if d0 > MID else -0.37 * half / K)), T(m + k * (half + (0.05 if d0 > MID else 0.4)), d1), T(m, d1)],
             lambda x, y: u(39.1 - 0.37 * abs(ed(x, y)[0] - m)), t=0.25)


def banded_wall(sd, wins, bands=True, mat='wall', hi=None):
    """Siding over the concrete, a red band at every floor, and white windows: (middle, width) in every storey."""
    z0 = foot(sd)
    if z0 < u(FLOORS[0]): holed(sd, z0, u(FLOORS[0]), [], 'base', step=16, lifts=False)
    tops = [top(*sd.at(x, -0.05)) - 0.2 for x in (0, sd.L)]
    lo = min(tops) if hi is None else hi
    holed(sd, max(z0, u(FLOORS[0])), lo, [], mat, step=16, lifts=False)
    if hi is None and max(tops) - lo > 0.1:
        a = sd.L if tops[1] > tops[0] else 0
        poly([(*sd.at(0), lo), (*sd.at(sd.L), lo), (*sd.at(a), max(tops))], mat)
    for z in FLOORS:
        if bands and max(seen(sd, x) for x in (0.2, sd.L - 0.2)) < u(z): face(sd, 0, sd.L, u(z) - 0.17, u(z) + 0.17, 'red', 0.04)
    for z in FLOORS[:3]:
        for m, w in wins:
            if u(z) + 0.8 < seen(sd, m): continue
            pane2(sd, m, w, u(z) + 0.95, u(z) + 2.3)


def pane2(sd, m, w, z0, z1):
    box(sd, m - w / 2 - 0.08, m + w / 2 + 0.08, 0, 0.07, z0 - 0.08, z1 + 0.08, 'frame', skip='KBLR')
    if w > 1.2:
        for a, b in ((m - w / 2, m - 0.03), (m + 0.03, m + w / 2)): face(sd, a, b, z0, z1, pick(4), 0.09)
    else: face(sd, m - w / 2, m + w / 2, z0, z1, pick(4), 0.09)


S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
for z in (0,):
    west = S(W, MID, W, F)
    banded_wall(west, [(2.0, 1.5), (6.6, 1.0)])
    banded_wall(S(-24.1, MID, W, MID), [], hi=u(RIDGE) - 0.2)
    banded_wall(S(-24.1, B, -24.1, MID), [(3.0, 1.5), (7.0, 1.0)])
    banded_wall(S(E, F, E, MID), [(2.6, 1.0), (6.8, 1.5)])
    banded_wall(S(E, MID, E, B), [(3.0, 1.5), (7.2, 1.0)])
back = S(E, B, -24.1, B)
P = lambda e: E - e
banded_wall(back, [(P(e), 1.5) for m, h in BACK for e in (m - 1.4, m + 1.4)] + [(P(e), 1.0) for e in (-20.4, 2.0, 16.0, 28.0)], hi=top(*back.at(5)) - 0.2)
for m, h in BACK: shape(back, P(m), 0.02, [(-h, top(*back.at(5)) - 0.25), (h, top(*back.at(5)) - 0.25), (h, u(39.0 - 0.37 * h)), (0, u(38.95)), (-h, u(39.0 - 0.37 * h))], 'wall')
for k, e in enumerate((-10.3, 2.0, 16.0)):                                  # the doors off the upper lot
    g = seen(back, P(e), 0.5)
    box(back, P(e) - 0.6, P(e) + 0.6, 0.0, 0.1, g - 0.2, g + 2.25, 'frame', skip='KB')
    face(back, P(e) - 0.48, P(e) + 0.48, g, g + 2.1, 'red', 0.13)
street = S(W, F, E, F)
Q = lambda e: e - W
hi = top(*street.at(5)) - 0.2
banded_wall(street, [(Q(-26.5), 1.7)], hi=hi)
GAPS = ((-25.0, -20.3), (-15.2, -12.4), (-5.9, 1.3), (8.7, 16.3), (23.3, 27.6))       # the balconies between the bays
for a, b in GAPS:
    sd = street.part(Q(a), Q(b))
    L = sd.L
    for z in FLOORS[:3]:
        z = u(z)
        m = L / 2
        box(sd, m - 1.0, m + 1.0, 0, 0.06, z + 0.1, z + 2.25, 'frame', skip='KB')               # the sliding door
        for x in (m - 0.92, m + 0.04): face(sd, x, x + 0.88, z + 0.16, z + 2.17, pick(4), 0.09)
        box(sd, 0, L, 0, 1.75, z - 0.28, z, 'deck', skip='K')
        for s0, s1, o in ((0, L, 1.72),):
            for h in (0.12, 1.0): face(sd, s0, s1, z + h - 0.03, z + h + 0.03, 'rail', o)
            n = max(4, round(L / 0.6))
            for k in range(n + 1): face(sd, L * k / n - 0.02, L * k / n + 0.02, z, z + 1.0, 'rail', o)
    for x in ((0.15, L - 0.15) if L > 4 else (L / 2,)):
        g = seen(sd, x, 1.6)
        box(sd, x - 0.11, x + 0.11, 1.5, 1.72, g - 0.3, u(FLOORS[2]), 'post', skip='KTB')
for m, h in FRONT:                                                         # the bays and their round tops
    sd = street.part(Q(m - h), Q(m + h), 0.9)
    L, z0, g = sd.L, foot(sd), seen(sd, h)
    for side in (Side(sd.at(0, -0.9), sd.at(0)), sd, Side(sd.at(L), sd.at(L, -0.9))):
        holed(side, z0, u(FLOORS[0]), [], 'base', step=16, lifts=False)
        holed(side, u(FLOORS[0]), u(37.3), [], 'bay', step=16, lifts=False)
    n, r, zs = 10, h, u(37.3)
    arc = [(r * math.cos(math.pi * k / n), zs + 2.45 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    shape(sd, h, 0.0, arc, 'bay')
    shape(sd, h, -0.35, arc[::-1], 'bay')
    for (a, za), (b, zb) in zip(arc, arc[1:]):
        quad((*sd.at(h + a, 0.1), za + 0.1), (*sd.at(h + a, -0.4), za + 0.1), (*sd.at(h + b, -0.4), zb + 0.1), (*sd.at(h + b, 0.1), zb + 0.1), 'frame')
        quad((*sd.at(h + a, 0.1), za - 0.15), (*sd.at(h + a, 0.1), za + 0.1), (*sd.at(h + b, 0.1), zb + 0.1), (*sd.at(h + b, 0.1), zb - 0.15), 'frame')
    for x in (0.1, L - 0.1): face(sd, x - 0.1, x + 0.1, u(FLOORS[0]), zs, 'red', 0.03)
    face(sd, 0, L, u(FLOORS[0]) - 0.17, u(FLOORS[0]) + 0.17, 'red', 0.04)
    for z in FLOORS[:3]:
        for x in ((h - 1.1, h + 1.1) if h > 2.5 else (h,)): pane2(sd, x, 1.3, u(z) + 0.7, u(z) + 2.3)
    pane2(sd, h, 1.2, u(37.35), u(38.7))
    box(sd, h - 0.5, h + 0.5, 0, 0.06, g - 0.2, g + 2.15, 'red', skip='KB')
for e in (-26.6, -14.0, -4.2, -0.6, 10.5, 14.4, 25.4, 29.2):               # the garage doors in the concrete
    sd = street.part(Q(e) - 1.1, Q(e) + 1.1)
    g = seen(sd, 1.1)
    box(sd, 0, 2.2, 0, 0.05, g - 0.1, g + 2.2, 'dock', skip='KB')
    for k in range(1, 5): face(sd, 0, 2.2, g + k * 0.44 - 0.02, g + k * 0.44 + 0.02, 'line', 0.07)
for e in (W + 0.06,): face(street, 0, 0.14, u(FLOORS[0]), hi, 'red', 0.05)
face(west, west.L - 0.14, west.L, u(FLOORS[0]), hi, 'red', 0.05)

# The sign on its two posts, the boulders and the shrub at the corner.
sign = Side(at(661.6, 584.2), at(664.0, 586.6))
g = min(ground(*sign.at(x)) for x in (0, sign.L))
for x in (0.2, sign.L - 0.2): box(sign, x - 0.07, x + 0.07, -0.16, -0.02, g - 0.3, g + 0.8, 'frame', skip='TB')
box(sign, 0, sign.L, -0.1, 0, g + 0.55, g + 2.6, 'red')
face(sign, 0.1, sign.L - 0.1, g + 0.95, g + 2.5, 'frame', 0.015)
text(sign, sign.L / 2, 0.02, g + 2.1, 'COFFEE', 0.42, 'ink', width=2.1)
text(sign, sign.L / 2, 0.02, g + 1.6, 'HOUSE', 0.42, 'ink', width=1.8)
face(sign, 0.5, sign.L - 0.5, g + 1.03, g + 1.27, 'ink', 0.02)
text(sign, sign.L / 2, 0.03, g + 1.15, 'APARTMENTS', 0.15, 'frame', width=1.9)
for x, z, r, h, m in ((668.6, 580.0, 1.0, 1.0, 'rock'), (667.0, 581.2, 0.9, 0.8, 'rock'), (669.9, 582.2, 0.9, 0.9, 'rock'), (668.3, 583.6, 0.8, 0.6, 'rock'), (667.2, 586.0, 1.0, 1.1, 'leaf'), (665.0, 579.6, 1.1, 1.3, 'leaf')):
    p = at(x, z)
    bush(p, r, ground(*p) - 0.2, h + 0.2, m, seed=x)

finish('coffee_house_apartments', MATS, __file__, high=8.0, floor=0.0)
