# Builds the Wil-Ru Apartments on Bleasner Drive for Pullman Live (decision 0346): four three-storey buildings, each
# round three sides of a lawn.
#
# From the 2024 lidar survey's own points: the flat white roofs' corners, turns and heights, and the places of the small
# porch roofs. From two photos of the front on the apartments' rental listing: cream lap boards with white corners and
# foot, the band of green standing-seam metal round the top, the green hoods over the three doors on the lawn, the glass
# doors, the pairs of tall stair windows with the number between, three rows of two-pane windows, and the end walls
# with their small bathroom windows and a pipe, and the white globe lamps along the walks.
# Estimates: the outer sides (the survey shows a hood there too) and the backs.
#
# usage: python -I wil_ru_apartments.py <ground.json> <out.blend> <out.glb> <A|B|C|D> <seat>
#   ground.json from node tools/landmark-footprint.mjs "" --at 1154,1255 --grid 2 --margin 12 --around --json; the seat is the survey's height
#   at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wil_ru_b.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH, SEAT = ARGS[3], float(ARGS[4])
MATS = {
    'boards': ('siding', rgb(255, 254, 234)),
    'white': ('trim', rgb(252, 251, 246)),
    'foot': ('trim', rgb(240, 238, 230)),
    'step': ('stone', rgb(196, 192, 184)),
    'green': ('trim', rgb(78, 116, 108)),
    'seam': ('trim', rgb(108, 144, 134)),
    'flat': ('trim', rgb(238, 238, 234)),
    'under': ('trim', rgb(196, 192, 178)),
    'door': ('trim', rgb(236, 234, 226)),
    'pipe': ('trim', rgb(206, 200, 184)),
    'vent': ('iron', rgb(128, 126, 122)),
    'light': ('lamp', rgb(255, 236, 196)),
    'globe': ('lamp', rgb(255, 250, 238)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
# The model's place, then the frame's middle and turn (the lawn at +v), the roof's height, the two arms' ends along u, and across: the arms'
# fronts and backs, and the middle's front and back.
BLOCKS = {
    'A': ((1116.31, 1276.36), (1116.28, 1276.5, 175.0), 35.5, (-14.7, -5.6, 7.7, 16.8), (9.9, -6.4, -1.9, -10.4)),
    'B': ((1155.11, 1257.27), (1153.27, 1255.4, 135.5), 36.0, (-16.2, -6.9, 6.3, 15.4), (7.1, -9.4, -4.5, -13.2)),
    'C': ((1186.09, 1227.42), (1184.2, 1225.6, 136.0), 36.2, (-14.8, -5.8, 7.4, 16.7), (7.1, -9.4, -4.5, -13.2)),
    'D': ((1215.37, 1195.94), (1213.1, 1194.6, 123.5), 35.9, (-14.6, -5.6, 7.8, 16.8), (6.9, -9.6, -4.6, -13.3)),
}
SPOT, FRAME, TOP, (A0, A1, B0, B1), (VF, VA, VC, VB) = BLOCKS[WHICH]
place(*SPOT, SEAT)
F = turned(*FRAME)
TOP = up(TOP)
BAND = 1.25
WALL = TOP - BAND + 0.05
BASE = TOP - 7.5                                            # the lawn's level; the three rows of windows count from here
ROWS = (BASE + 0.25, BASE + 2.65, BASE + 5.0)
RING = [F(*p) for p in ((A0, VF), (A1, VF), (A1, VC), (B0, VC), (B0, VF), (B1, VF), (B1, VA), (B0, VA), (B0, VB), (A1, VB), (A1, VA), (A0, VA))]
SIDES = [Side(a, b) for a, b in zip(RING, RING[1:] + RING[:1])]


def ring(out):
    """The outline moved out by so much, its corners still square."""
    return [Vector(p) + (SIDES[k - 1].n + SIDES[k].n) * out for k, p in enumerate(RING)]


def band():
    """The green metal band, leaning out to its foot, with its raised seams, and the flat white roof inside it."""
    low, high = ring(0.32), ring(0.06)
    for k in range(len(RING)):
        j = (k + 1) % len(RING)
        a, b, c, d = low[k], low[j], high[j], high[k]
        quad((*a, TOP - BAND), (*b, TOP - BAND), (*c, TOP + 0.08), (*d, TOP + 0.08), 'green')
        quad((*RING[j], WALL), (*RING[k], WALL), (*a, TOP - BAND), (*b, TOP - BAND), 'under')
        quad(*[(*p, z) for p, z in ((c, TOP + 0.08), (ring(-0.2)[j], TOP), (ring(-0.2)[k], TOP), (d, TOP + 0.08))], 'green')
        n = SIDES[k].n * 0.025
        L = (b - a).length
        m = round(L / 0.62)
        for i in range(1, m):
            t, w = i / m, 0.025 / L
            p, q = a.lerp(b, t - w) + n, a.lerp(b, t + w) + n
            r, s = d.lerp(c, t + w) + n, d.lerp(c, t - w) + n
            quad((*p, TOP - BAND), (*q, TOP - BAND), (*r, TOP + 0.08), (*s, TOP + 0.08), 'seam')
    poly([(*p, TOP) for p in ring(-0.2)], 'flat')


def hood(sd, s, z):
    """A green hood over a door: a steep skirt on three sides under a small gable."""
    w, deep, skirt = 1.45, 1.35, 0.95
    a, b, c, d = sd.at(s - w, 0), sd.at(s - w, deep), sd.at(s + w, deep), sd.at(s + w, 0)
    i, j, k, l = sd.at(s - w + 0.12, 0), sd.at(s - w + 0.12, deep - 0.12), sd.at(s + w - 0.12, deep - 0.12), sd.at(s + w - 0.12, 0)
    p, q = sd.at(s, 0), sd.at(s, deep - 0.12)
    e, r = z + skirt, z + skirt + 0.6
    quad((*a, z), (*b, z), (*j, e), (*i, e), 'green')
    quad((*c, z), (*d, z), (*l, e), (*k, e), 'green')
    poly([(*b, z), (*c, z), (*k, e), (*q, r), (*j, e)], 'green')
    quad((*i, e), (*j, e), (*q, r), (*p, r), 'seam')
    quad((*k, e), (*l, e), (*p, r), (*q, r), 'seam')
    quad((*a, z), (*d, z), (*c, z), (*b, z), 'under')
    for t in (-0.9, -0.45, 0, 0.45, 0.9):
        face(sd, s + t - 0.02, s + t + 0.02, z + 0.05, e - 0.02, 'seam', deep)


def entry(sd, s, number=None):
    """A glass door between two tall panes under its hood, and the stair's two tall windows above it."""
    z = max(BASE + 0.15, seen(sd, s, 0.5) + 0.12)
    box(sd, s - 1.3, s + 1.3, 0, 1.3, min(seen(sd, s, 1.3), z) - 0.4, z, 'step', skip='KB')
    steps(sd, s - 0.9, s + 0.9, z - 0.17, mat='step', out=1.3)
    door(sd, s - 0.46, s + 0.46, z + 0.02, 2.08, trim='white', glass=0.3)
    for t in (-0.92, 0.92):
        window(sd, s + t - 0.28, s + t + 0.28, z + 0.55, z + 2.05, bars=(0, 2), trim='white', edge=0.07)
    hood(sd, s, z + 2.3)
    for t in (-0.6, 0.6):
        window(sd, s + t - 0.27, s + t + 0.27, max(BASE + 4.35, z + 4.0), BASE + 6.0, bars=(0, 2), trim='white', edge=0.07)
    if number:
        text(sd, s, 0.03, BASE + 4.85, number, 0.3, 'vent')


def column(sd, s, wide=1.35):
    """A window in each of the three rows, wherever the hill leaves room."""
    for z in ROWS:
        lo = max(z, seen(sd, s) + 0.25)
        if z + 1.0 - lo > 0.4:
            panes(sd, s, lo, wide, z + 1.0 - lo)


for k, sd in enumerate(SIDES):
    g = max(max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + 0.1, BASE + 0.12)
    wall(sd.a, sd.b, WALL + 0.02, [(g, 'foot'), (99, 'boards')])
    for s, corner in ((0.08, k not in (2, 3, 7, 10)), (sd.L - 0.08, k not in (1, 2, 6, 9))):
        if corner:
            box(sd, s - 0.08, s + 0.08, 0, 0.05, g - 0.3, WALL, 'white', skip='KTB')
front_a, in_a, middle, in_b, front_b, out_b, back_b, jog_b, back, jog_a, back_a, out_a = SIDES
for sd, flip in ((front_a, True), (front_b, False)):
    at = (lambda s, L=sd.L: L - s) if flip else (lambda s: s)
    column(sd, at(2.0))
    column(sd, at(7.5), 1.15)
    for z in ROWS:
        panes(sd, at(5.85), max(z + 0.15, seen(sd, at(5.85)) + 0.25), 0.6, 0.75)
    pipe(sd, at(5.2), seen(sd, at(5.2)), WALL)
for sd, flip in ((in_a, False), (in_b, True), (out_a, True), (out_b, False)):
    at = (lambda s, L=sd.L: L - s) if flip else (lambda s: s)   # measured from the front
    for s in (2.0, 5.4):
        column(sd, at(s))
    entry(sd, at(8.6))
    column(sd, at(10.85), 0.9)
    if sd.L > 13:
        column(sd, at(13.9))
for s, w in ((1.15, 1.1), (3.9, 1.45), (8.95, 1.5), (middle.L - 1.3, 1.2)):
    column(middle, s, w)
entry(middle, 6.35)
for s in (1.8, 4.9, back.L - 4.9, back.L - 1.8):
    column(back, s)
for sd in (back_a, back_b):
    column(sd, 2.2)
    column(sd, sd.L - 2.2)
band()
for u, v in ((A0 + 4.5, VF - 4), (A0 + 4.5, VF - 11), (B0 + 4.5, VF - 4), (B0 + 4.5, VF - 11), ((A1 + B0) / 2 - 3, VC - 2.5), ((A1 + B0) / 2 + 3, VC - 2.5)):
    tube(F(u, v), 0.12, TOP, TOP + 0.45, 'vent', n=6)
# The lawn's globe lamps: one each side of the walk's end at the lot, and one nearer the door.
WALK, EDGE = A1 + 6.35, VF + (3.6 if WHICH == 'A' else 4.3)
for u, v in ((WALK - 1.35, EDGE), (WALK + 1.35, EDGE), (WALK - 1.3, VC + 4.5)):
    p = F(u, v)
    z = ground(*p)
    tube(p, 0.05, z - 0.3, z + 1.75, 'vent', n=6)
    for a, b, c, d in ((0.1, 1.72, 0.2, 1.84), (0.2, 1.84, 0.2, 2.0), (0.2, 2.0, 0.1, 2.12)):
        for k in range(8):
            g, h = math.tau * k / 8, math.tau * (k + 1) / 8
            quad(*[(p[0] + r * math.cos(w), p[1] + r * math.sin(w), z + y) for r, w, y in ((a, g, b), (a, h, b), (c, h, d), (c, g, d))], 'globe')
    poly([(p[0] + 0.1 * math.cos(math.tau * k / 8), p[1] + 0.1 * math.sin(math.tau * k / 8), z + 2.12) for k in range(8)], 'globe')

finish('wil_ru_' + WHICH.lower(), MATS, __file__, high=8.5, floor=0.0)
