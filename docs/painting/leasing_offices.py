# Builds the leasing offices of Aspen Village (2208,-1533) and Maple Valley (2334,-1761), for Pullman Live (decision 0366).
#
# They are twins: two low wings with hipped roofs, set corner to corner, and a steep open gable over the way between them.
# Photos of both from the front show brick up to the sills, pale lap siding, white-framed windows, grey-green shingles, and
# the gable's white boards, king post and braces on white posts with brick feet, with LEASING OFFICE on a board across it.
# The 2024 lidar survey gives every roof (the fits are within about 0.1 m); Aspen Village's two wings are two outlines on
# the map, so its west wing is a model of its own.
# Estimates: the windows and doors of the backs, which no photo shows.
#
# usage: python -I leasing_offices.py <ground.json> <out.blend> <out.glb> <aspen_office|aspen_office_west|maple_office>
#   ground.json from node tools/landmark-footprint.mjs --at 2208,-1533 --grid 2 --margin 20 --around  (or 2334,-1761)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

NAME = sys.argv[-1]
WHICH = 'aspen' if 'aspen' in NAME else 'maple'
# centre on the map, lowest ground; the gable's middle and the way it looks (degrees clockwise from east), the floor, the
# gable's peak and half depth; the ridge of the roofs beside it; the wings: middle, degrees, length, width, ridge, and
# which way their front is (+1: to the right of the long axis) and which end looks at the gable
SPOTS = {
    'aspen': ((2206.05, -1532.15), 89.611, (2198.72, -1530.9), 90, 90.0, 94.4, 1.85, 93.5, (
        (2190.26, -1533.57, 46.9, 14.5, 7.9, 94.48, 1, 1), (2207.95, -1532.64, -42.3, 14.5, 7.9, 94.48, 1, -1))),
    'maple': ((2334.15, -1761.26), 97.486, (2334.34, -1759.08), 33, 97.75, 102.15, 2.3, 101.25, (
        (2329.69, -1754.31, -8.6, 11.4, 7.5, 102.0, 1, 1), (2336.9, -1764.49, 78.9, 10.5, 7.7, 102.0, -1, 1))),
}
CENTRE, SEAT, MID, LOOK, FLOOR, PEAK, DEEP, LINK, WINGS = SPOTS[WHICH]
MATS = {
    'lap': ('siding', rgb(250, 248, 240) if WHICH == 'aspen' else rgb(238, 226, 200)),
    'brick': ('brick', rgb(168, 92, 76)),
    'white': ('trim', rgb(255, 254, 248)),
    'roof': ('shingle', rgb(112, 130, 122)),
    'fascia': ('trim', rgb(252, 250, 242)),
    'under': ('trim', rgb(222, 214, 198)),
    'wood': ('wood', rgb(132, 92, 66)),
    'green': ('trim', rgb(38, 112, 92)),
    'floor': ('stone', rgb(200, 192, 180)),
    'door': ('trim', rgb(60, 92, 86)),
    'bush': ('trim', rgb(104, 132, 66)),
    'plum': ('trim', rgb(122, 62, 66)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
if 'west' in NAME: CENTRE, SEAT, WINGS = (2186.65, -1533.0), 89.627, WINGS[:1]
elif WHICH == 'aspen': WINGS = WINGS[1:]
place(*CENTRE, SEAT)
K, SILL, IN = 0.5, 0.95, 0.55                   # the roofs' slope, the height of the brick, the overhang


def wing(x, z, degrees, long, wide, ridge, front, toward):
    H = House(x, z, degrees)
    e, (a, b) = ridge - K * wide / 2, (long / 2, wide / 2)
    c = [(-a, -b), (a, -b), (a, b), (-a, b)]
    tops = [(-a + b, 0), (a - b, 0)]
    for ring in ((c[0], c[1], tops[1], tops[0]), (c[1], c[2], tops[1]), (c[2], c[3], tops[0], tops[1]), (c[3], c[0], tops[0])):
        facing([(*H(*p), up(ridge if p in tops else e)) for p in ring], UP, 'roof')
    for p, q in zip(c, c[1:] + c[:1]):
        sd = H.side(q, p)
        face(sd, 0, sd.L, up(e) - 0.24, up(e), 'fascia')
    facing([(*H(*p), up(e) - 0.24) for p in c], -UP, 'under')
    a, b = a - IN, b - IN
    top = e - 0.24

    def walls(p, q, holes):
        sd = H.side(p, q)
        panel(sd, 0, sd.L, [(FLOOR + SILL, 'brick'), (top, 'lap')], step=14)
        face(sd, 0, sd.L, up(FLOOR + SILL) - 0.02, up(FLOOR + SILL) + 0.08, 'white', 0.05)
        for s in (0.06, sd.L - 0.06): face(sd, s - 0.06, s + 0.06, up(FLOOR + SILL) + 0.08, up(top), 'white', 0.02)
        for s, w, n in holes: window(sd, s, FLOOR + SILL + 0.25, w, 1.15, n, frame='white', rim=0.1)
        return sd

    L = 2 * a
    ends = {1: ((a, b), (a, -b)), -1: ((-a, -b), (-a, b))}
    sides = {1: ((-a, b), (a, b)), -1: ((a, -b), (-a, -b))}
    near = lambda s: s if front * toward < 0 else L - s         # metres along the front from the end by the gable
    sd = walls(*ends[toward], [(wide / 2 - IN + (0.9 if front * toward > 0 else -0.9), 2.5, 3 if WHICH == 'maple' else 2)])
    walls(*ends[-toward], [(wide / 2 - IN, 1.6, 2)])
    sd = walls(*sides[front], [(near(1.2), 0.8, 1), (near(3.1), 1.5, 2), (near(L - 2.2), 1.5, 2)])
    s = near(L * 0.55)
    g = up(FLOOR) + 0.04
    door(sd, s - 0.48, s + 0.48, g, 2.05, 'door', 'white')
    crops(sd, s - 1.0, s + 1.0, g, 1.5, 'floor')
    sd = walls(*sides[-front], [(L * 0.25, 1.5, 2), (L * 0.72, 1.5, 2)])
    for k, (u, v) in enumerate(((toward * (a - 1.5), front * (b + 1.0)), (toward * (a - 4.2), front * (b + 1.1)), (-toward * (a - 1.6), front * (b + 1.0)), (toward * (a + 1.0), front * (b - 1.0)))):
        p = H(u, v)
        bush(p, 0.62 + 0.1 * (k % 3), ground(*p) - 0.1, 0.9 + 0.25 * (k % 2), 'plum' if k % 3 == 2 else 'bush', seed=k + x)


def gate():
    """The steep gable over the way through, open at both ends, and the low roofs that tie it to the wings."""
    G = House(*MID, LOOK)
    low = LINK - K * 2.1
    for sg in (-1, 1):                                      # the ties, their ridge across the way
        for w in (-1, 1):
            facing([(*G(0, w * 0.9), up(LINK)), (*G(0, w * 4.6), up(LINK)), (*G(sg * 2.1, w * 4.6), up(low)), (*G(sg * 2.1, w * 0.9), up(low))], UP, 'roof')
            sd = G.side((2.1, 0.9), (2.1, 4.6)) if sg > 0 else G.side((-2.1, 4.6), (-2.1, 0.9))
            if w < 0: sd = G.side((2.1, -4.6), (2.1, -0.9)) if sg > 0 else G.side((-2.1, -0.9), (-2.1, -4.6))
            face(sd.flip(), 0, sd.L, up(low) - 0.24, up(low), 'fascia'); face(sd, 0, sd.L, up(low) - 0.24, up(low), 'fascia')
    for w in (-1, 1):
        facing([(*G(-2.1, w * 0.9), up(low) - 0.1), (*G(2.1, w * 0.9), up(low) - 0.1), (*G(2.1, w * 4.6), up(low) - 0.1), (*G(-2.1, w * 4.6), up(low) - 0.1)], -UP, 'under')
    S, H2 = 1.12, 1.95                                      # its slope and half width
    for w in (-1, 1):
        G.slab([(-DEEP, 0), (DEEP, 0), (DEEP, w * H2), (-DEEP, w * H2)], lambda u, v: PEAK - S * abs(v), 0.16, under='wood', inner=(0,))
    beamz = PEAK - S * 1.5 - 0.1
    for e in (-1, 1):
        u = e * (DEEP - 0.12)
        sd = G.side((DEEP, 2.2), (DEEP, -2.2)) if e > 0 else G.side((-DEEP, -2.2), (-DEEP, 2.2))
        for side, o in ((sd, 0.03), (sd.flip(), 0.02)):     # the bargeboards
            m = 2.2
            for w in (-1, 1):
                at = lambda v, h: (*side.at(m + v, o), up(h))
                facing([at(0, PEAK + 0.04), at(w * (H2 + 0.05), PEAK - S * H2 - 0.02), at(w * (H2 + 0.05), PEAK - S * H2 - 0.3), at(0, PEAK - 0.26)], (*side.n, 0), 'white')
        for w in (-1, 1):
            p = G(u - e * 0.25, w * 1.42)
            g = ground(*p)
            post(p, g - 0.4, up(FLOOR) + 0.95, G.along, 0.5, 'brick')
            post(p, up(FLOOR) + 0.95, up(beamz), G.along, 0.24, 'white')
            beam((*G(u - e * 0.25, w * 0.95), up(PEAK - S * 0.95) - 0.25), (*G(u - e * 0.25, w * 0.08), up(beamz) + 0.1), 0.13, 0.13, 'white')
        beam((*G(u - e * 0.25, -1.5), up(beamz)), (*G(u - e * 0.25, 1.5), up(beamz)), 0.2, 0.24, 'white')
        beam((*G(u - e * 0.25, 0), up(beamz)), (*G(u - e * 0.25, 0), up(PEAK) - 0.3), 0.14, 0.14, 'white')
    # the board across the front
    sd = G.side((DEEP, 1.3), (DEEP, -1.3))
    z = up(beamz) + 0.22
    box(sd, 0.25, 2.35, -0.28, -0.2, z - 0.36, z + 0.38, 'white')
    for k, words in enumerate(('LEASING', 'OFFICE')): text(sd, 1.3, -0.18, z + 0.18 - 0.35 * k, words, 0.24, 'green', weight=0.012, res=1)


for w in WINGS: wing(*w)
if 'west' not in NAME: gate()
finish(NAME, MATS, __file__, high=3.0, floor=0.0)
