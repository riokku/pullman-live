# Builds McCoy Hall (WSU's veterinary clinic of 1942, by Henry Bertelsen, with its additions of 1961 to 1964) for
# Pullman Live (decision 0238): its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground; the blocks and roofs are from the aerial
# view. Its look is from Andrew Gillreath-Brown's five photos of 2018 (WSU Buildings and Landscapes):
#   - the old clinic to the west: two storeys of orange-red brick with tall steel windows, and the front door in a
#     surround banded in brick and cream stone under VETERINARY CLINIC, a carved panel and a tall window;
#   - the 1960s wing to the north: white piers and panels with two rows of wide windows on the car park side, blank
#     brick on its end, and a white stair tower with one glass side;
#   - the white ranges round the inner roofs: a loading dock under a long brown canopy, green-edged canopies on
#     the west yard, white plant rooms on the roofs;
#   - the bridge to Bustad Hall over the north range and the lane: cream panels and dark windows in brown frames.
#
# Estimates: the west and north walls of the old clinic away from the door, the west side of the north wing, the
# east side, and the heights, which are read from the photos and from the aerial view.
#
# usage: blender -b --python-exit-code 1 -P mccoy_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "McCoy" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/mccoy.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('mccoy', GROUND, (1267.92, 282.7), {
    'brick': ('brick', (0.52, 0.17, 0.1)),
    'stone': ('stone', (0.84, 0.79, 0.67)),
    'cap': ('trim', (0.84, 0.8, 0.71)),
    'white': ('trim', (0.87, 0.84, 0.81)),
    'whiteroof': ('flat_roof', (0.92, 0.89, 0.82)),
    'roof': ('flat_roof', (0.31, 0.33, 0.35)),
    'tan': ('flat_roof', (0.62, 0.55, 0.44)),
    'dark': ('trim', (0.25, 0.17, 0.13)),
    'green': ('trim', (0.1, 0.27, 0.17)),
    'unit': ('trim', (0.62, 0.64, 0.62)),
    'recess': ('trim', (0.1, 0.09, 0.08)),
    'slat': ('trim', (0.42, 0.44, 0.43)),
    'frame': ('trim', (0.82, 0.82, 0.76)),
    'panel': ('trim', (0.86, 0.8, 0.64)),
    'concrete': ('stone', (0.68, 0.66, 0.6)),
    'steel': ('trim', (0.66, 0.68, 0.68)),
    'glass': ('glass', (0.07, 0.17, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=42, high=9.0, low=0.72)
B = Block(K, (1252.0, 221.6), 3.5)      # the north wing's north-west corner


def window(side, s, w, h0, h1, cols=2, rows=2, frame='frame', sill='cap'):
    side.window(s - w / 2, s + w / 2, h0, h1, cols=cols, rows=rows, frame=frame, bar=0.07, trim=0.09)
    if sill:
        side.band(h0 - 0.27, h0 - 0.1, 0.13, sill, s - w / 2 - 0.12, s + w / 2 + 0.12, ends=False, bottom=False)


def level(side, s, out=1.0):
    return K.ground(*side.at(s, out)) + 0.12


def slab(side, s0, s1, h, out, fascia, top='roof', thick=0.4, posts=0, post='steel'):
    """A flat canopy standing out from a wall, on `posts` thin posts."""
    side.quad(s0, s1, h, h + thick, out, fascia)
    for a, sgn in ((s0, -1), (s1, 1)):
        p, q = side.at(a), side.at(a, out)
        K.poly([(*p, h), (*q, h), (*q, h + thick), (*p, h + thick)], fascia, (side.t.x * sgn, side.t.y * sgn, 0))
    ring = [side.at(s0), side.at(s1), side.at(s1, out), side.at(s0, out)]
    K.up([(*p, h + thick) for p in ring], top)
    K.down([(*p, h) for p in ring], 'cap')
    for i in range(posts):
        c = side.at(s0 + 0.3 + (s1 - s0 - 0.6) * i / max(1, posts - 1), out - 0.25)
        r = 0.09
        K.box([(c[0] - r, c[1] - r), (c[0] + r, c[1] - r), (c[0] + r, c[1] + r), (c[0] - r, c[1] + r)], K.ground(*c) - 0.4, h, post, top=False)


# ---- the north wing of the 1960s -----------------------------------------------------------------------------------
AT = 9.3
wing = storey(B, 0, 15.2, 0, 30.6, None, AT, 'brick', 'whiteroof', 'nw', cap='dark')
east = wing['e']
east.wall(None, AT, 'white')
coping(east, AT, 'dark')
BAYS, STEP = 10, 30.2 / 10
for i in range(BAYS + 1):               # white piers, with the windows between them
    s = 0.2 + i * STEP
    east.wall(None, AT - 0.35, 'white', max(0, s - 0.2), min(30.6, s + 0.2), out=0.3)
    for e, sgn in ((max(0, s - 0.2), -1), (min(30.6, s + 0.2), 1)):
        p, q = east.at(e), east.at(e, 0.3)
        g = K.ground(*q) - 0.4
        K.poly([(*p, g), (*q, g), (*q, AT - 0.35), (*p, AT - 0.35)], 'white', (east.t.x * sgn, east.t.y * sgn, 0))
    if i < BAYS:
        window(east, s + STEP / 2, 2.35, 5.7, 7.6, 4, 1)
        window(east, s + STEP / 2, 1.9, 2.75, 4.05, 3, 1)
        if i % 3 != 1:                  # the air conditioners in the lower windows
            c = s + STEP / 2 + 0.5
            K.box([east.at(c - 0.35, 0.05), east.at(c + 0.35, 0.05), east.at(c + 0.35, 0.5), east.at(c - 0.35, 0.5)], 2.4, 2.95, 'unit', bottom=True)
for i in range(8):
    window(wing['w'], 2.6 + i * 3.1, 1.7, 5.7, 7.6, 2, 2)
    window(wing['w'], 2.6 + i * 3.1, 1.7, 2.5, 4.2, 2, 2)
tower = storey(B, 3.5, 11.0, -3.2, 0.0, None, AT - 0.5, 'white', 'whiteroof', 'nw', cap='cap')
glass = tower['e']                      # the stair's glass side
glass.wall(None, 2.0, 'white')
glass.quad(0, 3.2, 2.0, AT - 0.5, 0.0, 'dark')
for i in range(5):
    for j in range(3):
        glass.quad(0.14 + j * 0.99, 1.02 + j * 0.99, 2.1 + i * 1.26, 3.26 + i * 1.26, 0.05, K.lit())
coping(glass, AT - 0.5, 'cap')
for u, v, w, d in ((8.0, 6.5, 1.6, 1.4), (6.0, 14.5, 2.4, 2.0), (5.0, 24.0, 2.4, 6.6), (9.5, 19.0, 1.3, 1.3)):
    B.unit(u, v, w, d, AT - 0.6, AT + 0.75, 'unit', 'whiteroof')

# ---- the old clinic -------------------------------------------------------------------------------------------------------
BT = 10.2
old = storey(B, -10.0, 8.2, 30.6, 71.4, None, BT, 'brick', 'whiteroof', 'nwe', cap='cap')
south = storey(B, -11.2, 23.5, 71.4, 81.2, None, BT, 'brick', 'whiteroof', 'nwse', cap='cap')
porch = storey(B, -11.5, -9.6, 33.0, 43.2, None, BT + 0.5, 'brick', 'whiteroof', 'nsw', cap='cap')
for side in (old['n'], old['w'], south['w'], south['s'], south['n'], porch['w']):
    side.band(5.2, 5.4, 0.08, 'brick', bottom=False)
    side.band(BT - 0.95, BT - 0.75, 0.1, 'stone', bottom=False)
    side.foot(0.45, 0.1, 'concrete')
for i in range(8):
    s = 14.6 + i * 3.2
    for h in (2.3, 6.2):
        window(old['w'], s, 1.7, h, h + 2.15, 3, 4)
for s in (2.6, 6.0):
    for h in (2.3, 6.2):
        window(old['n'], s, 1.6, h, h + 2.15, 3, 4)
for s in (2.6, 5.0, 7.4):
    for h in (2.3, 6.2):
        window(south['w'], s, 1.5, h, h + 2.15, 3, 4)
for i in range(11):                     # the row over the west yard, in its brick reveals
    window(south['s'], 2.2 + i * 2.9, 1.6, 6.3, 8.4, 2, 2)
    if i < 4:
        window(south['s'], 2.2 + i * 2.9, 1.6, 2.2, 3.9, 2, 2)

# The front door, banded in brick and stone, with the clinic's old name over it.
d = porch['w']
c, g = d.L / 2, level(d, d.L / 2) + 0.45
d.quad(c - 1.35, c + 1.35, g + 5.0, BT - 1.1, 0.05, 'frame')        # the tall window
for i in range(3):
    for j in range(4):
        d.quad(c - 1.26 + i * 0.86, c - 0.46 + i * 0.86, g + 5.1 + j * 0.88, g + 5.9 + j * 0.88, 0.09, K.lit() if i != 1 else 'glass')
for sgn in (-1, 1):
    a, b = sorted((c + sgn * 1.2, c + sgn * 2.2))
    for i in range(8):                  # cream stone and brick, turn about
        d.band(g - (1.0 if i == 0 else 0) + i * 0.42, g + (i + 1) * 0.42, 0.42 - 0.04 * (i % 2), 'stone' if i % 2 == 0 else 'brick', a, b, top=i == 7, bottom=False)
    a, b = sorted((c + sgn * 1.2, c + sgn * 1.8))
    d.band(g + 3.36, g + 4.5, 0.42, 'stone', a, b, bottom=False)
    s = c + sgn * 1.5                   # the staff carved on each side, as plain shapes
    d.quad(s - 0.04, s + 0.04, g + 3.55, g + 4.35, 0.46, 'cap')
    d.quad(s - 0.17, s + 0.17, g + 4.05, g + 4.15, 0.46, 'cap')
d.band(g + 2.95, g + 4.25, 0.38, 'stone', c - 1.2, c + 1.2)
d.band(g + 4.25, g + 4.85, 0.3, 'cap', c - 1.45, c + 1.45, bottom=False)
for s in (c - 0.8, c, c + 0.8):
    d.quad(s - 0.3, s + 0.3, g + 4.36, g + 4.74, 0.33, 'stone')
d.letters('VETERINARY', c, g + 3.72, 0.38, 0.41, 'dark', width=1.95)
d.letters('CLINIC', c, g + 3.2, 0.38, 0.41, 'dark', width=1.15)
d.quad(c - 1.2, c + 1.2, g, g + 2.95, 0.06, 'recess')
for a in (-1.08, 0.04):
    d.quad(c + a, c + a + 1.04, g + 0.05, g + 2.1, 0.09, 'frame')
    for j in range(3):
        d.quad(c + a + 0.16, c + a + 0.88, g + 0.35 + j * 0.57, g + 0.84 + j * 0.57, 0.12, 'glass')
d.quad(c - 1.08, c + 1.08, g + 2.2, g + 2.88, 0.09, 'glass')
d.quad(c - 0.3, c + 0.3, g + 2.72, g + 2.9, 0.13, 'lamp')
for i in range(3):                      # the steps, between their iron rails
    K.box([d.at(c - 2.3, 0.0), d.at(c + 2.3, 0.0), d.at(c + 2.3, 1.7 + i * 0.4), d.at(c - 2.3, 1.7 + i * 0.4)], None, g - i * 0.16, 'concrete')
for sgn in (-1, 1):
    p, q = d.at(c + sgn * 2.1, 0.45), d.at(c + sgn * 2.1, 2.3)
    K.bar((*p, g + 0.95), (*q, g + 0.75), 0.07, 0.07, 'dark')
    for t in (0.0, 0.5, 1.0):
        x, z = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t
        K.box([(x - 0.035, z - 0.035), (x + 0.035, z - 0.035), (x + 0.035, z + 0.035), (x - 0.035, z + 0.035)], g - 0.5, g + 0.93 - 0.2 * t, 'dark', top=False)
for s in (1.5, d.L - 1.5):
    for h in (2.3, 6.2):
        window(d, s, 1.3, h, h + 2.15, 2, 4)

side = B.side((-10.0, 26.5), (0.0, 26.5), 'n')                  # the little cellar stair by the north wing
area = storey(B, -9.4, -0.05, 26.3, 30.7, None, 3.0, 'brick', 'whiteroof', 'nw', cap='cap')
B.unit(-4.0, 41.5, 6.0, 9.8, BT - 0.5, BT + 1.9, 'white', 'whiteroof')     # the plant on its roof
B.unit(4.8, 46.5, 4.2, 6.6, BT - 0.5, BT + 3.3, 'white', 'whiteroof')
B.unit(1.6, 34.0, 5.6, 2.6, BT - 0.5, BT + 1.0, 'unit', 'tan')
B.unit(-1.0, 54.0, 3.6, 3.2, BT - 0.5, BT + 1.7, 'unit', 'recess')
B.unit(-7.0, 76.6, 7.2, 2.6, BT - 0.5, BT + 0.9, 'unit', 'tan')
B.unit(8.7, 75.6, 11.6, 5.8, BT - 0.5, BT + 2.6, 'white', 'whiteroof')
for v in (57.0, 61.0, 65.0):
    pipe(B, -4.0 + (v % 4), v, 0.25, BT - 0.4, BT + 1.5, 'steel')
B.unit(4.0, 62.0, 1.3, 8.0, BT - 0.5, BT + 0.55, 'steel')

# ---- the white ranges -----------------------------------------------------------------------------------------------------------
NT, ET, ST = 8.8, 9.6, 9.0
north = storey(B, 8.2, 44.0, 30.6, 45.4, None, NT, 'white', 'whiteroof', 'nes', cap='cap')
n = north['n']                          # s runs west to east; the photo looks at it from the car park
L = n.L
for a in (1.6, 4.3, 7.1):
    window(n, L - a, 0.9, 6.7, 7.8, 1, 1, frame='dark')
for a, b, cols in ((8.5, 14.3, 5), (14.7, 20.2, 5), (20.8, 24.0, 3)):
    window(n, L - (a + b) / 2, b - a, 6.6, 7.9, cols, 1, frame='frame', sill=None)
slab(n, 7.6, L - 3.4, 5.0, 2.8, 'dark', posts=9)
g = level(n, 20)
K.box([n.at(7.6), n.at(L - 8.0), n.at(L - 8.0, 2.2), n.at(7.6, 2.2)], None, g + 0.95, 'concrete')      # the dock
for a, w in ((L - 13.0, 2.4), (L - 24.6, 1.5), (L - 18.5, 2.6)):
    n.quad(a - w / 2, a + w / 2, g + 0.95, g + 3.4, 0.05, 'recess')
for a in (L - 16.5, L - 13.5, L - 10.5, 9.4):                   # the stock gates
    p, q = n.at(a - 1.4, 2.1), n.at(a + 1.4, 2.1)
    for h in (1.25, 1.65, 2.05, 2.45):
        K.bar((*p, g + h), (*q, g + h), 0.05, 0.06, 'steel')
    for e in (p, q):
        K.box([(e[0] - 0.05, e[1] - 0.05), (e[0] + 0.05, e[1] - 0.05), (e[0] + 0.05, e[1] + 0.05), (e[0] - 0.05, e[1] + 0.05)], g + 0.9, g + 2.6, 'steel')
for u, v, w, d in ((14.0, 40.5, 2.0, 1.6), (24.0, 42.5, 2.6, 1.4), (32.0, 42.8, 1.6, 1.4), (39.0, 34.0, 1.6, 1.6)):
    B.unit(u, v, w, d, NT - 0.6, NT + 0.55, 'unit', 'whiteroof')

court = storey(B, 8.2, 36.6, 45.4, 71.4, None, 6.2, 'white', 'roof', '')
B.rect_roof(8.3, 36.5, 45.4, 50.2, 6.6, 'tan')
B.side((8.3, 50.2), (36.5, 50.2), 's').wall(5.8, 6.6, 'cap')
B.unit(28.0, 68.6, 11.0, 4.4, 5.5, 7.9, 'white', 'whiteroof')
for u, v in ((22.0, 55.0), (31.0, 56.0), (21.0, 60.5), (26.0, 63.0)):
    B.unit(u, v, 1.3, 1.3, 5.5, 6.6, 'unit')

rng = storey(B, 36.6, 51.2, 40.0, 124.6, None, ET, 'white', 'whiteroof', 'nesw', cap='cap')
e = rng['e']
for i in range(8):
    window(e, 3.6 + i * 4.0, 1.5, 7.0, 8.2, 2, 1, frame='dark')
for i in range(4):
    window(e, 69.0 + i * 4.0, 1.5, 7.2, 8.4, 2, 1, frame='dark')
for u, v in ((44, 48), (41, 54), (45, 60), (42, 66), (46, 79), (43, 86), (46, 93), (42, 101), (45, 109), (43, 115), (46, 119)):
    B.unit(u, v, 1.2, 1.2, ET - 0.6, ET + 0.6, 'unit', 'whiteroof')
B.rect_roof(36.8, 51.0, 74.6, 74.9, ET + 0.05, 'cap')
shed = storey(B, 51.2, 54.9, 75.2, 106.0, None, ET - 0.6, 'white', 'whiteroof', 'nes', cap='cap')
for i in range(5):                      # roll-up doors on the east lane
    s = 3.2 + i * 6.1
    g = level(shed['e'], s)
    shed['e'].quad(s - 1.5, s + 1.5, g, g + 2.6, 0.05, 'cap')
    shed['e'].quad(s - 1.38, s + 1.38, g, g + 2.48, 0.08, 'slat')
    for j in range(1, 4):
        shed['e'].quad(s - 1.38, s + 1.38, g + j * 0.62 - 0.025, g + j * 0.62 + 0.025, 0.1, 'recess')

# ---- the west yard: the low roof, the canopy over the pens, and the white block at the end --------------------------------------------
HT = 5.0
low = storey(B, 11.7, 36.6, 81.2, 124.6, None, HT, 'white', 'roof', 'wn', cap='cap')
plant = storey(B, 16.0, 28.0, 90.0, 104.6, HT - 0.6, 8.0, 'white', 'whiteroof', cap='cap')
B.unit(29.0, 76.4, 10.6, 9.4, HT - 0.4, 9.2, 'white', 'whiteroof')       # the white rooms at the clinic's end
for u, v in ((21.0, 86.0), (32.0, 95.0), (22.0, 112.0), (31.0, 110.0)):
    B.unit(u, v, 1.4, 1.4, HT - 0.7, HT + 0.5, 'unit')
B.unit(24.0, 114.5, 9.0, 0.5, HT - 0.7, HT + 0.3, 'steel')
w = low['w']
slab(w, 13.6, 43.2, 4.1, 4.5, 'green', posts=8, post='green')
for s, wide, m in ((16.6, 2.4, 'recess'), (21.6, 1.3, 'green'), (26.2, 3.0, 'recess'), (32.2, 2.6, 'recess'), (38.4, 2.8, 'recess')):
    g = level(w, s)
    w.quad(s - wide / 2, s + wide / 2, g, g + 2.5, 0.06, m)
for s in (5.0, 9.5):
    window(w, s, 1.6, 2.6, 3.7, 2, 1, frame='dark')
end = storey(B, 11.1, 51.2, 124.6, 138.5, None, ST, 'white', 'whiteroof', 'nsew', cap='cap')
f = end['w']
window(f, 6.6, 2.0, 6.7, 7.8, 2, 1, frame='frame')
slab(f, 3.0, 10.8, 5.0, 1.2, 'dark', thick=0.25)
g = level(f, 6.8) + 0.9
f.quad(5.7, 7.9, g, g + 2.2, 0.06, 'green')                      # its green doors, up a step
f.quad(6.78, 6.82, g, g + 2.2, 0.08, 'recess')
K.box([f.at(4.6), f.at(10.6), f.at(10.6, 1.8), f.at(4.6, 1.8)], None, g, 'concrete')
window(f, 3.2, 1.6, g + 1.0, g + 1.9, 2, 1, frame='frame')
for i in range(6):
    window(end['s'], 6.0 + i * 5.6, 1.6, 7.0, 8.0, 2, 1, frame='dark')
B.unit(45.0, 131.0, 8.4, 3.6, ST - 0.5, ST + 1.1, 'unit', 'tan')
side = B.side((-9.2, 86.2), (11.7, 86.2), 's')                    # the white wall of the yard behind the clinic
side.wall(None, 3.6, 'white')
B.side((-9.2, 85.9), (11.7, 85.9), 'n').wall(None, 3.6, 'white')
B.side((-9.2, 85.9), (-9.2, 86.2), 'w').wall(None, 3.6, 'white')
B.rect_roof(-9.2, 11.7, 85.9, 86.2, 3.6, 'cap')

# ---- the bridge to Bustad Hall ---------------------------------------------------------------------------------------------------------------
U0, U1, V0, V1, FLOOR, HEAD = 17.0, 66.6, 36.6, 40.2, 10.4, 13.7
for f in 'ns':
    v = V0 if f == 'n' else V1
    b = B.side((U0, v), (U1, v), f)
    b.wall(FLOOR, HEAD, 'panel')
    n_bays = 36
    step = b.L / n_bays
    i = 0
    while i < n_bays:
        dark = i % 6 in (1, 2)
        if dark and i % 6 == 1:                                  # a pair of dark windows with their crossed braces
            a = i * step
            b.quad(a, a + 2 * step, FLOOR + 0.35, HEAD - 0.4, 0.03, 'dark')
            for j in range(2):
                b.quad(a + j * step + 0.09, a + (j + 1) * step - 0.09, FLOOR + 1.3, HEAD - 0.5, 0.07, K.lit())
                b.quad(a + j * step + 0.09, a + (j + 1) * step - 0.09, FLOOR + 0.45, FLOOR + 1.18, 0.07, 'glass_dark')
        elif not dark:
            b.quad(i * step - 0.05, i * step + 0.05, FLOOR + 0.3, HEAD - 0.35, 0.05, 'dark')
        i += 1
    b.band(HEAD - 0.35, HEAD, 0.12, 'dark')
    b.band(FLOOR - 0.1, FLOOR + 0.3, 0.12, 'dark')
B.rect_roof(U0, U1, V0, V1, HEAD, 'whiteroof')
K.down([(*p, FLOOR - 0.05) for p in B.ring(U0, U1, V0, V1)], 'dark')
B.side((U1, V0), (U1, V1), 'e').wall(FLOOR, HEAD, 'panel')
head = storey(B, 11.6, U0 + 0.1, 33.4, 41.2, NT - 0.6, HEAD + 0.25, 'white', 'whiteroof', cap='cap')    # its stair on the roof
for u, foot in ((24.0, NT - 0.5), (33.0, NT - 0.5), (42.0, NT - 0.5), (53.6, None)):
    for v in (V0 + 0.35, V1 - 0.35):
        c = B.at(u, v)
        h0 = K.ground(*c) - 0.5 if foot is None else foot
        K.box([(c[0] - 0.16, c[1] - 0.16), (c[0] + 0.16, c[1] - 0.16), (c[0] + 0.16, c[1] + 0.16), (c[0] - 0.16, c[1] + 0.16)], h0, FLOOR, 'dark', top=False)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
