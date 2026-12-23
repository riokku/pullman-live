# Builds Dana Hall (WSU, 1949) for Pullman Live (decision 0220): its true shape, painted in the storybook style.
#
# It runs 105 m along NE Spokane Street, which climbs four metres from one end of it to the other. Its shape,
# floors and every window on its long sides come from WSU's own floor plans (its published reference drawings,
# 2023); the ground is the lidar survey's, the roof and south end from the aerial view, and its look from two
# photos on Wikimedia Commons (the street front, and the entrance's stone and steel close up):
#   - red brick over a concrete base, two storeys of big steel windows with a brick pier between each, and
#     the third storey a blank band of brick on the street side;
#   - two projecting entrance bays with a taller parapet: three doors under three bowed steel panels with
#     cut-out crests, tall narrow windows between stone piers above them, a plain stone frieze, a stone
#     roundel either side, and one window either side on each floor;
#   - the wider south half at the back, and a flat dark roof crowded with air handlers.
# Its north end is wall to wall with the Electrical and Mechanical Engineering building.
#
# Estimates, not seen in a photo: the look of the back's windows (their places are the floor plans').
#
# usage: blender -b --python-exit-code 1 -P dana_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Dana Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/dana_hall.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('dana_hall', GROUND, (615.23, 114.13), {
    'brick': ('brick', (0.51, 0.155, 0.085)),
    'pier': ('brick', (0.56, 0.175, 0.095)),
    'base': ('stone', (0.62, 0.57, 0.48)),
    'stone': ('stone', (0.86, 0.75, 0.56)),        # the sandstone round the doors
    'cap': ('trim', (0.78, 0.7, 0.55)),
    'steel': ('trim', (0.62, 0.61, 0.57)),
    'steel_dark': ('trim', (0.36, 0.35, 0.33)),
    'roof': ('flat_roof', (0.2, 0.23, 0.26)),
    'unit': ('trim', (0.72, 0.73, 0.71)),
    'unit_dark': ('trim', (0.32, 0.34, 0.34)),
    'frame': ('trim', (0.2, 0.2, 0.18)),
    'dark': ('trim', (0.07, 0.065, 0.06)),
    'glass': ('glass', (0.08, 0.19, 0.2)),
    'glass_dark': ('glass', (0.035, 0.1, 0.11)),
}, seed=49, high=9.0, low=0.75)
B = Block(K, (626.3, 62.9), 3.92)      # its north-east corner: u runs back from the street (negative), v along it
LENGTH = 105.2
BAY_N, BAY_S = (16.8, 29.4), (75.7, 88.4)   # the entrance bays
OUT = 2.1
W_N, W_S = -17.1, -19.5                # the back walls of the two halves
STEP = 54.7                            # where the back steps out
BASE, FIRST, SECOND, THIRD, TOP = 6.5, 5.9, 9.9, 13.9, 18.0
GRID = 4.22                            # the bays


def steel_window(side, s, w, h0, h1, cols=4, rows=3, sill='cap'):
    side.window(s - w / 2, s + w / 2, h0, h1, cols=cols, rows=rows, sill=sill, bar=0.055, trim=0.08)


def street_wall(v0, v1, n, piers):
    """A length of the street front: n bays of two tall windows, and the blank brick above."""
    s = B.side((0, v0), (0, v1), 'e')
    s.wall(None, TOP, 'brick')
    g = min(K.ground(*s.at(0)), K.ground(*s.at(s.L)))
    if g < BASE - 0.3:
        s.band(g - 1.0, BASE, 0.12, 'base', bottom=False, ends=False)
    bay = s.L / n
    for i in range(n):
        c = (i + 0.5) * bay
        steel_window(s, c, 2.75, FIRST + 1.05, FIRST + 3.35, rows=3)
        steel_window(s, c, 2.75, SECOND + 0.85, SECOND + 3.65, rows=4)
        if piers and i:
            s.band(BASE, THIRD + 0.15, 0.13, 'pier', i * bay - 0.36, i * bay + 0.36, bottom=False)
    coping(s, TOP, 'cap')


street_wall(0, BAY_N[0], 4, False)
street_wall(BAY_N[1], BAY_S[0], 11, True)
street_wall(BAY_S[1], LENGTH, 4, False)


def roundel(side, s, h, r, out, mat):
    pts = [(s + r * math.cos(2 * math.pi * i / 12), h + r * math.sin(2 * math.pi * i / 12)) for i in range(12)]
    face = (side.n.x, side.n.y, 0)
    K.poly([(*side.at(a, out), b) for a, b in pts], mat, face)
    for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1]):
        K.poly([(*side.at(a), b), (*side.at(c), d), (*side.at(c, out), d), (*side.at(a, out), b)], mat,
               (side.t.x * ((a + c) / 2 - s), side.t.y * ((a + c) / 2 - s), (b + d) / 2 - h))


def entrance(v0, v1):
    """One of the two entrance bays."""
    HIGH = TOP + 1.0
    f = B.side((OUT, v0), (OUT, v1), 'e')
    L, m = f.L, f.L / 2
    g = max(K.ground(*f.at(m - 2)), K.ground(*f.at(m + 2))) + 0.14    # the doors' floor
    f.wall(None, HIGH, 'brick')
    coping(f, HIGH, 'cap')
    lo = min(K.ground(*f.at(0)), K.ground(*f.at(L))) - 1.0
    for a, b in ((0, m - 2.5), (m + 2.5, L)):
        f.band(lo, BASE + 0.1, 0.12, 'base', a, b, bottom=False)
    for i, (a, b) in enumerate((((0, v0), (OUT, v0)), ((0, v1), (OUT, v1)))):
        s = B.side(a, b, 'n' if i == 0 else 's')
        s.wall(None, HIGH, 'brick')
        s.band(K.ground(*s.at(1)) - 1.0, BASE + 0.1, 0.12, 'base', bottom=False)
        coping(s, HIGH, 'cap')
        steel_window(s, 1.05, 0.95, THIRD + 1.0, THIRD + 2.3, cols=2, rows=2)
    back = B.side((-0.6, v0), (-0.6, v1), 'w')
    back.wall(TOP - 0.3, HIGH, 'brick')
    B.rect_roof(-0.6, OUT, v0, v1, HIGH - 0.2, 'roof')
    for c in (2.15, L - 2.15):
        steel_window(f, c, 2.35, FIRST + 1.15, FIRST + 3.35)
        steel_window(f, c, 2.35, SECOND + 0.85, SECOND + 3.65, rows=4)
        roundel(f, c, THIRD + 2.35, 0.58, 0.1, 'stone')
        roundel(f, c, THIRD + 2.35, 0.36, 0.16, 'cap')
    # The stone round the doors: a slab, three slots, four piers and the frieze.
    head = SECOND + 3.75
    f.band(g - 0.5, head + 3.0, 0.1, 'stone', m - 2.5, m + 2.5, bottom=False)
    f.band(head, head + 3.0, 0.3, 'stone', m - 2.35, m + 2.35)
    f.band(head + 2.86, head + 3.1, 0.42, 'cap', m - 2.5, m + 2.5)
    door, panel = g + 2.35, g + 4.2
    for i in range(3):
        c = m + (i - 1) * 1.48
        f.quad(c - 0.56, c + 0.56, g, door, 0.13, 'steel')
        f.quad(c - 0.34, c + 0.34, g + 0.14, door - 0.55, 0.16, 'glass')
        f.quad(c - 0.32, c + 0.32, door - 0.48, door - 0.06, 0.16, 'steel_dark')
        f.quad(c - 0.32, c + 0.32, panel + 0.35, head - 0.05, 0.13, K.lit())
        n = max(2, round((head - panel - 0.4) / 0.62))
        for j in range(n + 1):
            h = panel + 0.35 + (head - panel - 0.4) * j / n
            f.quad(c - 0.32, c + 0.32, h - 0.03, h + 0.03, 0.15, 'steel')
        # The bowed steel panel over the door, its carved picture and the crest along its top.
        arc = [(-0.62, 0.18), (-0.36, 0.42), (0.0, 0.5), (0.36, 0.42), (0.62, 0.18)]
        for (a, oa), (b, ob) in zip(arc, arc[1:]):
            pa, pb = f.at(c + a, oa), f.at(c + b, ob)
            K.poly([(*pa, door + 0.05), (*pb, door + 0.05), (*pb, panel), (*pa, panel)], 'steel', (f.n.x, f.n.y, 0))
            pa, pb = f.at(c + a * 0.72, oa + 0.075), f.at(c + b * 0.72, ob + 0.075)
            K.poly([(*pa, door + 0.35), (*pb, door + 0.35), (*pb, panel - 0.28), (*pa, panel - 0.28)], 'cap', (f.n.x, f.n.y, 0))
        K.up([(*f.at(c + a, o), panel) for a, o in arc] + [(*f.at(c + 0.62), panel), (*f.at(c - 0.62), panel)], 'steel')
        K.down([(*f.at(c + a, o), door + 0.05) for a, o in arc] + [(*f.at(c + 0.62), door + 0.05), (*f.at(c - 0.62), door + 0.05)], 'steel_dark')
        for j in range(5):
            a = -0.5 + j * 0.25
            o = 0.47 - 0.85 * a * a
            f.quad(c + a - 0.09, c + a + 0.09, panel, panel + (0.34 if j == 2 else 0.2), o, 'steel')
            K.poly([(*f.at(c + a - 0.09, o), panel), (*f.at(c + a + 0.09, o), panel), (*f.at(c + a + 0.09, o), panel + (0.34 if j == 2 else 0.2)),
                    (*f.at(c + a - 0.09, o), panel + (0.34 if j == 2 else 0.2))], 'steel', (-f.n.x, -f.n.y, 0))
    for i in range(4):
        c = m + (i - 1.5) * 1.48
        f.band(g - 0.5, head, 0.42, 'stone', c - 0.17, c + 0.17, top=False, bottom=False)
    f.band(g - 0.8, g, 1.5, 'base', m - 2.9, m + 2.9)


entrance(*BAY_N)
entrance(*BAY_S)

# ---- the back -----------------------------------------------------------------------------------
def back_wall(u, v0, v1, n, third):
    """The back: windows on the ground, first and second floors in every bay, and the few on the third at `third` (v)."""
    s = B.side((u, v0), (u, v1), 'w')
    s.wall(None, TOP, 'brick')
    lo = min(K.ground(*s.at(0)), K.ground(*s.at(s.L)))
    s.band(lo - 1.0, 2.5, 0.1, 'base', bottom=False)
    bay = s.L / n
    for i in range(n):
        c = (i + 0.5) * bay
        if abs(v0 + c - 52.4) > 1.5:
            steel_window(s, c, 2.7, 3.1, 5.1, rows=2)
        steel_window(s, c, 2.7, FIRST + 1.05, FIRST + 3.35)
        steel_window(s, c, 2.7, SECOND + 0.85, SECOND + 3.65, rows=4)
    for v in third:
        steel_window(s, v - v0, 1.9, THIRD + 1.1, THIRD + 2.7, cols=3, rows=2)
    coping(s, TOP, 'cap', deep=0.8)
    return s


back_wall(W_N, 0, 16.8, 4, (10.6, 14.6))
s = back_wall(W_N - 0.2, 16.8, STEP, 9, (18.8, 22.8, 27.7, 31.5, 35.7, 39.8, 43.9, 48.1, 52.4))
c = 52.4 - 16.8                         # the double doors to the yard
g = K.ground(*s.at(c)) + 0.12
s.window(c - 1.0, c + 1.0, g, g + 2.3, cols=2, glass='glass_dark', trim=0.14)
s.band(g + 2.6, g + 2.8, 1.1, 'cap', c - 1.6, c + 1.6)
s.band(g - 0.8, g, 1.2, 'base', c - 1.5, c + 1.5)
back_wall(W_S, STEP, BAY_S[1], 8, (65.3, 74.7, 78.0))
back_wall(W_S + 0.3, BAY_S[1], LENGTH, 4, (90.8,))
for a, b, f in (((W_S, STEP), (W_N, STEP), 'n'), ((W_S, BAY_S[1]), (W_S + 0.3, BAY_S[1]), 's'), ((W_N - 0.2, 16.8), (W_N, 16.8), 'n')):
    s = B.side(a, b, f)
    s.wall(None, TOP, 'brick')
    coping(s, TOP, 'cap')

# ---- the ends -----------------------------------------------------------------------------------
end = B.side((W_S + 0.3, LENGTH), (0, LENGTH), 's')     # measured from the back corner
end.wall(None, TOP, 'brick')
end.band(min(K.ground(*end.at(0)), K.ground(*end.at(end.L))) - 1.0, 2.6, 0.12, 'base', bottom=False)
for c in (5.4, 15.4):
    steel_window(end, c, 2.6, 3.0, 5.0, rows=2)
    steel_window(end, c, 2.6, FIRST + 1.05, FIRST + 3.35)
    steel_window(end, c, 2.6, SECOND + 0.85, SECOND + 3.65, rows=4)
for h in (FIRST + 1.6, SECOND + 1.6):   # the stairs' two dark grilles
    end.quad(9.2, 11.2, h, h + 0.6, 0.05, 'dark')
    end.band(h - 0.16, h, 0.1, 'cap', 9.1, 11.3)
coping(end, TOP, 'cap')
north = B.side((W_N, 0), (0, 0), 'n')
north.wall(None, TOP, 'brick')
coping(north, TOP, 'cap')

# ---- the roof -----------------------------------------------------------------------------------
B.rect_roof(W_N - 0.2, 0, 0, STEP, TOP - 0.2, 'roof')
B.rect_roof(W_S, 0, STEP, LENGTH, TOP - 0.2, 'roof')
R = TOP - 0.2
for u, v, w, d, h in ((-3.6, 6.4, 1.9, 3.0, 1.6), (-3.2, 10.6, 2.2, 2.0, 1.2), (-3.2, 15.0, 1.9, 2.4, 1.5), (-11.6, 16.0, 5.0, 2.4, 1.7),
                      (-11.6, 23.8, 1.5, 2.6, 1.3), (-12.4, 29.2, 4.4, 2.0, 1.6), (-3.2, 32.0, 1.5, 1.4, 0.9), (-3.4, 39.5, 4.6, 3.0, 1.9),
                      (-4.2, 56.0, 1.8, 3.6, 1.5), (-4.2, 61.0, 1.6, 3.0, 1.4), (-4.6, 66.5, 3.6, 2.4, 1.6), (-5.0, 78.6, 2.6, 2.4, 1.2),
                      (-5.2, 88.6, 1.8, 3.6, 1.5), (-15.0, 72.6, 1.6, 1.0, 0.8), (-14.4, 100.5, 1.2, 1.2, 0.9), (-12.6, 99.0, 0.9, 0.9, 0.7), (-4.4, 102.4, 1.4, 1.2, 1.0)):
    B.unit(u, v, w, d, R, R + h)
    B.unit(u, v, w * 0.6, d * 0.6, R + h, R + h + 0.18, 'unit_dark')
for u, v, w, d, h in ((-10.6, 55.2, 5.2, 4.6, 3.0), (-10.8, 62.2, 2.6, 4.2, 2.4)):    # the lift's head and the plant room
    B.unit(u, v, w, d, R, R + h, 'brick', 'roof')
    B.unit(u, v, w + 0.2, d + 0.2, R + h - 0.2, R + h + 0.08, 'cap', 'roof')
B.unit(-17.2, 88.0, 4.2, 1.6, R, R + 0.9, 'unit_dark')     # the big duct that comes up the back wall
B.unit(-15.6, 85.6, 1.4, 5.0, R, R + 0.9, 'unit_dark')
B.unit(W_S - 0.45, 88.0, 0.9, 1.5, 2.6, R + 0.9, 'unit_dark')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
