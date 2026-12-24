# Builds the Fulmer Hall complex (WSU chemistry) for Pullman Live (decision 0230): its true shape, painted in
# the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground, which drops a storey from the plaza on
# the north to College Avenue on the south; the roofs are from the aerial view. The north side is from WSU's own
# photo of it, and the rest from the aerial view, which leans enough to show the south walls. Three buildings
# stand in a row:
#   - the original Fulmer Hall (1935) at the west end: red brick with two wings and a longer middle, big cream
#     sash windows between piers, a carved stone band, seven stone roundels under the parapet, a stone doorway,
#     a cream storey added on top, and a long row of silver fume pipes;
#   - Fulmer Annex in the middle: dark brick fins with tan panels between them, a small window in each on every
#     floor, and a tall grey ribbed-metal plant room;
#   - Fulmer Synthesis (1987) at the east end: a tall plain brick block with a few small windows.
# The concrete vent of the laboratory under the plaza stands by the north door. The roundels are plain ovals.
#
# Estimates, not seen clearly in a photo: Fulmer Synthesis's windows and doors, and the Annex's south doors.
#
# usage: blender -b --python-exit-code 1 -P fulmer_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Fulmer Hall" --grid 5 --margin 15
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/fulmer_hall.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, sash, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('fulmer_hall', GROUND, (989.18, 190.4), {
    'brick': ('brick', (0.48, 0.14, 0.08)),
    'fin': ('brick', (0.3, 0.095, 0.065)),
    'tower': ('brick', (0.49, 0.16, 0.085)),
    'stone': ('trim', (0.8, 0.72, 0.6)),
    'panel': ('stone', (0.68, 0.57, 0.37)),
    'cream': ('trim', (0.86, 0.78, 0.55)),
    'concrete': ('stone', (0.7, 0.68, 0.63)),
    'metal': ('siding', (0.58, 0.59, 0.58)),
    'roof': ('flat_roof', (0.74, 0.74, 0.72)),
    'dark_roof': ('flat_roof', (0.16, 0.19, 0.21)),
    'unit': ('trim', (0.66, 0.67, 0.66)),
    'recess': ('trim', (0.08, 0.06, 0.055)),
    'slat': ('trim', (0.36, 0.36, 0.35)),
    'frame': ('trim', (0.95, 0.93, 0.85)),
    'silver': ('trim', (0.72, 0.76, 0.84)),
    'glass': ('glass', (0.07, 0.17, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=35, seams=('metal',), high=13.0, low=0.7)
B = Block(K, (939.0, 171.6), 3.1)       # the outline's north-west corner
P = 5.4                                 # the plaza on the north side
ROWS = ((0.95, 2.0), (P + 0.3, 2.6), (P + 4.1, 3.0), (P + 8.4, 3.0))    # each floor's sill and window height
WING, MID = P + 14.7, P + 16.0


def rows_at(side, s):
    """The floors whose windows clear the ground at this place on the wall."""
    g = K.ground(*side.at(s))
    return [(h, t) for h, t in ROWS if h > g + 0.15 or (h + 0.9 > g + 0.15 and h > P)]


def windows(side, places, w, cols):
    for s in places:
        for h, t in rows_at(side, s):
            sash(side, s, w, h, h + t, cols, 3, bar=0.06)


def piers(side, places, w, h1, cap=None):
    """Brick piers between the windows, from the ground to h1, with carved stone blocks on top if `cap`."""
    for s in places:
        g = K.ground(*side.at(s)) - 0.5
        side.band(g, h1, 0.16, 'brick', s - w / 2, s + w / 2, bottom=False)
        if cap:
            side.band(h1 - 0.9, h1, 0.22, cap, s - w / 2 - 0.05, s + w / 2 + 0.05, top=False)


def even(length, n, margin):
    step = (length - 2 * margin) / n
    return [margin + step * (i + 0.5) for i in range(n)], [margin + step * i for i in range(1, n)]


# ---- the original hall's two wings ------------------------------------------------------------------------
for u0, u1, v1, faces in ((0.4, 10.65, 25.1, 'nesw'), (44.8, 55.2, 27.4, 'nesw')):
    w = storey(B, u0, u1, 0.0, v1, None, WING, 'brick', 'roof', faces, cap='stone')
    for f, side in w.items():
        side.band(P + 11.65, P + 12.25, 0.2, 'stone')
    for f in 'ns':
        at, gaps = even(w[f].L, 3, 1.55)
        windows(w[f], at, 1.6, 2)
        piers(w[f], gaps, 0.5, P + 11.6)
        w[f].band(P + 12.25, P + 14.4, 0.12, 'stone', w[f].L / 2 - 0.65, w[f].L / 2 + 0.65, top=False, bottom=False)
    if u0 < 1:
        at, gaps = even(w['w'].L, 8, 1.3)
        windows(w['w'], at, 1.5, 2)
        piers(w['w'], gaps, 0.55, P + 11.6)

# ---- its middle -------------------------------------------------------------------------------------------------
C0, C1, CN, CS = 10.65, 44.8, 1.0, 20.9
mid = storey(B, C0, C1, CN, CS, None, MID, 'brick', 'roof', cap='stone')
nook = storey(B, C0, 16.2, CS - 1, 23.4, None, WING, 'brick', 'roof', 'es', cap='stone')
windows(nook['s'], [nook['s'].L / 2], 1.3, 2)
n = mid['n']
at, gaps = even(n.L, 7, 4.1)
DOOR = 3                                # the doorway is in the middle bay
for i, s in enumerate(at):
    for h, t in rows_at(n, s):
        if not (i == DOOR and h < P + 1):
            sash(n, s, 2.75, h, h + t, 4, 3, bar=0.07)
piers(n, [4.1, *gaps, n.L - 4.1], 0.8, P + 11.5, 'stone')
n.band(P + 11.5, P + 12.3, 0.24, 'stone', 3.6, n.L - 3.6)
for s in (2.0, n.L - 2.0):
    for h, t in ROWS[2:]:
        sash(n, s, 1.0, h + 0.2, h + t, 2, 2)
for s in at:                            # the stone roundels
    c = n.at(s, 0.09)
    K.poly([(c[0] + n.t.x * 0.42 * math.cos(math.pi * k / 5), c[1] + n.t.y * 0.42 * math.cos(math.pi * k / 5),
             P + 14.0 + 0.66 * math.sin(math.pi * k / 5)) for k in range(10)], 'stone', (n.n.x, n.n.y, 0))
s = at[DOOR]                            # the stone doorway
g = K.ground(*n.at(s, 1.0)) + 0.12
n.band(g - 1.0, g + 3.7, 0.4, 'stone', s - 1.7, s + 1.7, bottom=False)
n.quad(s - 1.05, s + 1.05, g, g + 3.0, 0.43, 'recess')
for a in (-0.95, 0.05):
    n.quad(s + a, s + a + 0.9, g + 0.12, g + 2.2, 0.46, 'glass')
    n.quad(s + a, s + a + 0.9, g + 2.35, g + 2.92, 0.46, 'glass')
K.box([n.at(s - 2.1), n.at(s + 2.1), n.at(s + 2.1, 2.0), n.at(s - 2.1, 2.0)], None, g, 'concrete')
for a in (-1.38, 1.38):
    n.quad(s + a - 0.13, s + a + 0.13, g + 2.1, g + 2.6, 0.45, 'lamp')
b = mid['s']
at, gaps = even(b.L - 5.6, 8, 0.6)
windows(b, [a + 5.6 for a in at], 2.5, 4)
piers(b, [a + 5.6 for a in gaps], 0.6, P + 11.5, 'stone')
b.band(P + 11.5, P + 12.2, 0.22, 'stone', 5.6)
# The cream storey on top, and the fume pipes along its front.
top = storey(B, 13.2, 42.6, 5.2, 17.6, MID - 0.4, MID + 3.4, 'cream', 'roof', cap='unit')
for i in range(6):
    top['s'].window(2.2 + i * 4.6, 4.8 + i * 4.6, MID + 1.0, MID + 2.4, cols=2, frame='unit')
for i in range(20):
    pipe(B, 13.6 + i * 1.5, 4.0 + (i % 3) * 0.3, 0.17 if i % 3 else 0.23, MID - 0.4, MID + 4.6 + (i * 7 % 5) * 0.3)
for i in range(9):
    pipe(B, 28.0 + i * 1.5, 19.0, 0.17, MID - 0.4, MID + 3.2 + (i * 3 % 4) * 0.3)
for u, v in ((50.0, 8.0), (50.0, 15.5), (5.4, 12.0)):
    B.unit(u, v, 1.6, 1.4, WING - 0.3, WING + 0.7)

# ---- the Annex: brick fins and tan panels ----------------------------------------------------------------------
A0, A1, AN, AS, ATOP = 55.2, 104.0, 1.6, 27.0, 19.6
annex = storey(B, A0, A1, AN, AS, None, ATOP, 'fin', 'dark_roof', 'nes', cap='concrete')
FLOORS = (1.9, 6.4, 10.4, 14.4, 17.6)


def finned(side, s0, s1, bays):
    """Tan panels between standing brick fins, with one small sliding window in each on every floor."""
    step = (s1 - s0) / bays
    for i in range(bays + 1):
        s = s0 + i * step
        g = K.ground(*side.at(s)) - 0.5
        side.band(g, ATOP - 0.5, 0.55, 'fin', s - 0.36, s + 0.36, bottom=False)
        if i == bays:
            break
        a, b = s + 0.36, s + step - 0.36
        g = K.ground(*side.at(s + step / 2))
        side.quad(a, b, g + 0.6, ATOP - 0.35, 0.05, 'panel')
        for h in FLOORS:
            if h > g + 0.8:
                side.quad(a + 0.12, b - 0.12, h - 0.08, h + 1.03, 0.08, 'frame')
                m = (a + b) / 2
                side.quad(a + 0.2, m - 0.04, h, h + 0.95, 0.1, K.lit())
                side.quad(m + 0.04, b - 0.2, h, h + 0.95, 0.1, K.lit())


finned(annex['n'], 5.0, 41.4, 14)
finned(annex['s'], 1.6, 40.6, 15)
g = K.ground(*annex['s'].at(44.0)) + 0.1      # its south door, where the walk ends
annex['s'].window(42.8, 45.2, g, g + 2.6, cols=2, frame='frame', glass='glass')
annex['s'].band(g + 2.85, g + 3.1, 1.5, 'concrete', 42.2, 45.8)
plant = storey(B, 56.4, 68.6, 6.4, 21.4, ATOP - 0.4, ATOP + 5.6, 'metal', 'dark_roof', cap='unit')
louvre(plant['n'], 1.0, 3.4, ATOP + 0.6, ATOP + 2.4)
pipe(B, 66.4, 11.0, 0.62, ATOP + 5.2, ATOP + 7.9, 'unit', 10)
storey(B, 82.0, 95.0, 13.5, 22.5, ATOP - 0.4, ATOP + 2.7, 'metal', 'dark_roof', cap='unit')
for u, v in ((72.5, 8.0), (76.0, 15.0), (79.0, 9.0), (98.5, 8.0)):
    B.unit(u, v, 1.5, 1.3, ATOP - 0.3, ATOP + 0.9)

# ---- Fulmer Synthesis: the tall brick block ------------------------------------------------------------------------
T0, T1, TN, TJ, TS, TTOP = 104.0, 131.6, 2.4, 26.7, 34.0, 27.4
CAP = 'tower'
tall = storey(B, T0, T1, TN, TJ, None, TTOP, 'tower', 'dark_roof', 'new', cap=CAP)
front = storey(B, 109.0, T1, TJ, TS, None, TTOP, 'tower', 'dark_roof', 'esw', cap=CAP)
step = B.side((T0, TJ), (109.0, TJ), 's')
step.wall(None, TTOP, 'tower')
coping(step, TTOP, CAP)
SLOTS = (6.9, 10.9, 14.9, 18.9, 22.6)


def slot(side, s, h, w=1.5, t=1.3):
    side.quad(s - w / 2 - 0.08, s + w / 2 + 0.08, h - 0.08, h + t + 0.08, 0.03, 'recess')
    side.quad(s - w / 2, s + w / 2, h, h + t, 0.06, K.lit())
    side.band(h - 0.2, h - 0.06, 0.1, 'concrete', s - w / 2 - 0.1, s + w / 2 + 0.1, bottom=False, ends=False)


f = front['s']
for h in SLOTS[1:]:
    for s in (2.0, 11.5, 15.0, 18.5):
        slot(f, s, h)
f.band(K.ground(*f.at(6.6)) - 0.5, TTOP + 1.0, 1.0, 'tower', 4.9, 8.3, bottom=False)      # the shaft up its front
e = B.side((T1, TN), (T1, TS), 'e')
for i in range(8):                      # shallow fins and slots up the east side
    s = 2.0 + i * 3.9
    e.band(K.ground(*e.at(s)) - 0.5, TTOP - 1.2, 0.3, 'tower', s - 0.3, s + 0.3, bottom=False)
    if i < 7:
        for h in SLOTS:
            if h > K.ground(*e.at(s + 1.95)) + 0.8:
                slot(e, s + 1.95, h, 1.1)
north = tall['n']
for i in range(5):
    for h in SLOTS[:4]:
        slot(north, 3.0 + i * 5.4, h, 1.9)
for i in range(3):                      # the plant floor's louvres
    louvre(north, 3.0 + i * 8.0, 6.6 + i * 8.0, 23.6, 26.2)
louvre(tall['w'], 3.0, 6.4, 23.2, 26.2)
louvre(tall['w'], 7.4, 10.8, 23.2, 26.2)
for s, w in ((12.6, 3.4), (19.6, 2.4)):  # its street doors, under flat concrete canopies
    g = K.ground(*f.at(s, 1.0)) + 0.1
    f.window(s - w / 2, s + w / 2, g, g + 2.7, cols=3 if w > 3 else 2, frame='slat', glass='glass')
    f.band(g + 3.0, g + 3.35, 2.0, 'concrete', s - w / 2 - 0.8, s + w / 2 + 0.8)
    f.quad(s - 0.25, s + 0.25, g + 2.78, g + 2.92, 0.1, 'lamp')
B.unit(118.0, 14.0, 8.0, 7.0, TTOP - 0.3, TTOP + 1.6, 'unit', 'dark_roof')
B.unit(126.5, 27.0, 2.4, 2.4, TTOP - 0.3, TTOP + 1.1)
pipe(B, 112.0, 22.0, 0.55, TTOP - 0.3, TTOP + 2.4, 'unit', 10)
# The fat white duct that climbs the block's west wall from the Annex's roof.
for a, b, w, d, h0, h1 in ((102.8, 12.0, 1.0, 1.0, ATOP - 0.3, 24.6), (103.4, 12.0, 1.3, 1.0, 23.8, 24.8)):
    B.unit(a, b, w, d, h0, h1, 'frame')

# ---- the concrete vent on the plaza -----------------------------------------------------------------------------------
g = K.ground(987.6, 163.4)
ring = [(986.0, 162.7), (989.4, 162.9), (989.3, 164.2), (985.9, 164.0)]
K.box(ring, g - 0.5, g + 3.4, 'concrete', top=False)
hi = [g + 5.4, g + 3.4, g + 3.4, g + 5.4]
K.poly([(*q, h) for q, h in zip(ring, hi)], 'concrete', (0.5, 0, 1))
for a, b, out in ((0, 1, -1), (3, 2, 1)):
    K.poly([(*ring[a], g + 3.4), (*ring[b], g + 3.4), (*ring[a], hi[a])], 'concrete', (0, out, 0))
K.poly([(*ring[0], g + 3.4), (*ring[3], g + 3.4), (*ring[3], hi[3]), (*ring[0], hi[0])], 'concrete', (-1, 0, 0))

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
