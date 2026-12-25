# Builds Wegner Hall (Whitehouse and Price, 1941-43) for Pullman Live (decision 0239): its true shape, painted in
# the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground. Its look is from WSU's own photos: the
# College of Veterinary Medicine's of the north front (2024), the engineering college's of the front's east half,
# the classroom page's along the front, and the Libraries' postcard of 1947, which shows the whole front and the
# west side. The aerial view looks down the south and east sides:
#   - the front: orange-red brick, seven bays of three-pane bronze windows between brick piers, with grid-patterned
#     brick between the floors, a stone cornice and a plain brick parapet above it;
#   - a tower each side of them with a rounded stone top, a tall slit of glass and an arched stone doorway;
#   - end wings of three bays under a carved stone band;
#   - the later south half: smooth brick with small windows in three rows, white plant rooms on the roof, and
#     low brick wings on the east side by the yard.
#
# Estimates: the west side's south half, the east wing's windows, the yard doors, and the heights, which are read
# from the photos by the width of the bays.
#
# usage: blender -b --python-exit-code 1 -P wegner_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Wegner Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wegner_hall.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('wegner_hall', GROUND, (1196.63, 319.78), {
    'brick': ('brick', (0.62, 0.235, 0.125)),
    'grid': ('brick', (0.68, 0.31, 0.2)),
    'stone': ('stone', (0.84, 0.77, 0.62)),
    'cap': ('trim', (0.84, 0.8, 0.69)),
    'white': ('trim', (0.88, 0.89, 0.88)),
    'roof': ('flat_roof', (0.24, 0.28, 0.32)),
    'frame': ('trim', (0.16, 0.13, 0.11)),
    'soil': ('trim', (0.3, 0.2, 0.13)),
    'leaf': ('trim', (0.2, 0.34, 0.1)),
    'sage': ('trim', (0.3, 0.42, 0.31)),
    'lime': ('trim', (0.36, 0.47, 0.11)),
    'recess': ('trim', (0.1, 0.09, 0.08)),
    'slat': ('trim', (0.42, 0.42, 0.4)),
    'door': ('trim', (0.32, 0.3, 0.28)),
    'letter': ('trim', (0.9, 0.89, 0.84)),
    'glass': ('glass', (0.1, 0.145, 0.15)),
    'glass_dark': ('glass', (0.05, 0.08, 0.085)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=43, high=11.0, low=0.72)
B = Block(K, (1168.90, 292.40), 3.5)    # the front's west corner

W, FRONT, D = 47.5, 16.0, 38.9
DOOR = 2.45                             # the front doors' step
COURSE, TOP, WING = 3.75, 15.9, 15.0    # the stone course under the windows, the parapets
FLOORS = ((4.0, 2.35), (7.55, 2.25), (11.1, 2.15))      # each floor's sills, and its windows' heights
BAY = 2.55
T0, T1 = 10.85, 14.95                   # the towers, from each end


def pane(side, s, h, w, tall, out=0.0):
    """One bronze window: a pane across the top, two below."""
    side.quad(s - w / 2, s + w / 2, h, h + tall, out + 0.03, 'frame')
    lit, split = K.lit(), h + tall * 0.68
    side.quad(s - w / 2 + 0.08, s + w / 2 - 0.08, split + 0.05, h + tall - 0.08, out + 0.06, lit)
    side.quad(s - w / 2 + 0.08, s - 0.04, h + 0.08, split - 0.05, out + 0.06, lit)
    side.quad(s + 0.04, s + w / 2 - 0.08, h + 0.08, split - 0.05, out + 0.06, lit)


def bays(side, centres, cellar=()):
    """Windows one above the other between brick piers, patterned brick between them, stone sills."""
    for i, s in enumerate(centres):
        for f, (h, tall) in enumerate(FLOORS):
            pane(side, s, h, 1.5, tall)
            side.band(h - 0.16, h - 0.01, 0.12, 'stone', s - 0.8, s + 0.8, ends=False, bottom=False)
            if f:
                below = FLOORS[f - 1]
                side.quad(s - 0.75, s + 0.75, below[0] + below[1], h - 0.16, 0.03, 'grid')
        if i in cellar:
            g = K.ground(*side.at(s, 0.6))
            low = max(g + 0.25, 1.1)
            pane(side, s, low, 1.5, 3.1 - low)


def piers(side, centres, h1, out=0.24):
    """The brick piers between the bays, up to the cornice."""
    edges = [centres[0] - BAY / 2, *[(a + b) / 2 for a, b in zip(centres, centres[1:])], centres[-1] + BAY / 2]
    for s in edges:
        w = BAY - 1.55
        a, b = s - w / 2, s + w / 2
        side.band(COURSE, h1, out, 'brick', a, b, top=False, bottom=False)


# ---- the front half ------------------------------------------------------------------------------
front = storey(B, 0, W, 0, FRONT, None, WING, 'brick', 'roof', 'new', cap='cap')
n = front['n']
middle = [W / 2 + (i - 3) * BAY for i in range(7)]
west, east = [2.75 + i * BAY for i in range(3)], [W - 7.85 + i * BAY for i in range(3)]
bays(n, middle)
bays(n, west, (0, 1, 2))
bays(n, east)
piers(n, middle, 13.5)
for s in middle[1::2]:                  # the low cellar lights behind the planting
    g = K.ground(*n.at(s, 0.6))
    if g < 2.6:
        n.quad(s - 0.75, s + 0.75, 2.75, 3.3, 0.04, 'frame')
        n.quad(s - 0.68, s + 0.68, 2.82, 3.23, 0.07, 'glass_dark')
for a, b in ((0, T0), (T1, W - T1), (W - T0, W)):
    n.band(COURSE - 0.22, COURSE, 0.3, 'stone', a, b)
# The middle's cornice: a plain stone band, small blocks, a projecting shelf, and the brick parapet over it.
n.quad(T1, W - T1, 13.42, 14.05, 0.27, 'stone')
for i in range(36):
    s = T1 + 0.25 + i * (W - 2 * T1 - 0.5) / 35
    n.band(14.05, 14.22, 0.4, 'stone', s - 0.12, s + 0.12, top=False)
n.band(14.22, 14.5, 0.62, 'stone', T1, W - T1)
m = B.side((T1, 0), (W - T1, 0), 'n')
m.wall(WING - 0.4, TOP, 'brick')
B.side((T1, 5.0), (W - T1, 5.0), 's').wall(WING - 0.4, TOP, 'brick')
B.rect_roof(T1, W - T1, 0, 5.0, TOP - 0.02, 'roof')
coping(m, TOP, 'cap')
# The end wings' carved stone band, with its pilasters.
for cs, a, b in ((west, 0, T0), (east, W - T0, W)):
    n.quad(cs[0] - 0.75, cs[2] + 0.75, 13.35, WING - 0.35, 0.06, 'stone')
    for c in ((cs[0] + cs[1]) / 2, (cs[1] + cs[2]) / 2):
        n.band(13.3, WING - 0.3, 0.16, 'stone', c - 0.35, c + 0.35)
    for c, d in ((a, cs[0] - 0.75), (cs[2] + 0.75, b)):
        n.band(13.35, 13.62, 0.06, 'stone', c, d, ends=False, bottom=False)


def tower(c):
    """A doorway tower centred at c: brick, a rounded stone top with its carved drop, a slit of glass and the arched door."""
    a, b, out, spring, crown = c - 2.05, c + 2.05, 0.75, 15.8, 16.7
    t = B.side((a, -out), (b, -out), 'n')
    arc = [(i / 8, spring + (crown - spring) * math.sin(math.pi * i / 8) ** 0.8) for i in range(9)]
    t.wall(None, spring, 'brick')
    p = lambda s, h, o=0.0: (*t.at(s * t.L, o), h)
    for (s0, h0), (s1, h1) in zip(arc, arc[1:]):
        K.poly([p(s0, spring), p(s1, spring), p(s1, h1), p(s0, h0)], 'stone', (t.n.x, t.n.y, 0))
        K.up([p(s0, h0, 0.12), p(s1, h1, 0.12), p(s1, h1, -3.5), p(s0, h0, -3.5)], 'cap')
        K.poly([p(s0, h0 - 0.26, 0.12), p(s1, h1 - 0.26, 0.12), p(s1, h1, 0.12), p(s0, h0, 0.12)], 'cap', (t.n.x, t.n.y, 0))
        K.poly([p(s0, WING - 0.4, -3.5), p(s1, WING - 0.4, -3.5), p(s1, h1, -3.5), p(s0, h0, -3.5)], 'brick', (-t.n.x, -t.n.y, 0))
    for u, f in ((a, 'w'), (b, 'e')):
        B.side((u, -out), (u, 3.5 - out), f).wall(None, spring + 0.02, 'brick')
    for s in (0.55, t.L - 0.55):        # the brick ribs up its edges
        t.band(DOOR - 0.6, 15.5, 0.2, 'brick', s - 0.55, s + 0.55, top=True, bottom=False)
    t.band(13.35, 13.62, 0.24, 'stone', 0, t.L, bottom=False)
    mid = t.L / 2
    t.band(14.1, 16.62, 0.24, 'stone', mid - 0.38, mid + 0.38)          # the carved drop
    t.band(14.35, 15.5, 0.34, 'cap', mid - 0.24, mid + 0.24)
    t.quad(mid - 0.55, mid + 0.55, 7.55, 13.3, 0.04, 'frame')           # the slit of glass
    for i in range(3):
        t.quad(mid - 0.46, mid + 0.46, 7.65 + i * 1.88, 9.45 + i * 1.88, 0.07, K.lit())
    # The doorway: stone, with a round-headed arch over the doors.
    g = DOOR
    t.band(g - 0.9, 7.35, 0.3, 'stone', mid - 1.75, mid + 1.75)
    t.band(7.2, 7.42, 0.42, 'cap', mid - 1.85, mid + 1.85)
    arch = [(mid + 1.3 * math.cos(math.pi * i / 10), 5.95 + 0.95 * math.sin(math.pi * i / 10)) for i in range(11)]
    for (s0, h0), (s1, h1) in zip(arch, arch[1:]):
        K.poly([(*t.at(s0, 0.33), h0), (*t.at(s1, 0.33), h1), (*t.at(mid, 0.33), 5.95)], 'cap', (t.n.x, t.n.y, 0))
        out0 = lambda s, h: (mid + (s - mid) * 1.13, 5.95 + (h - 5.95) * 1.16)
        q0, q1 = out0(s0, h0), out0(s1, h1)
        K.poly([(*t.at(s0, 0.4), h0), (*t.at(s1, 0.4), h1), (*t.at(q1[0], 0.4), q1[1]), (*t.at(q0[0], 0.4), q0[1])], 'stone', (t.n.x, t.n.y, 0))
    t.quad(mid - 1.1, mid + 1.1, g, 5.75, 0.34, 'recess')
    for i in (0, 1):
        s = mid - 1.02 + i * 1.04
        t.quad(s, s + 1.0, g + 0.05, g + 2.2, 0.38, 'glass')
    t.quad(mid - 1.02, mid + 1.02, g + 2.3, 5.68, 0.38, 'frame')        # the dark panel with the school's name
    for text, h in (('SCHOOL OF', 5.28), ('CHEMICAL ENGINEERING', 4.99), ('& BIOENGINEERING', 4.72)):
        t.letters(text, mid, h, 0.2, 0.41, 'letter', width=min(1.8, 0.105 * len(text)))
    t.band(5.82, 6.05, 0.55, 'frame', mid - 0.4, mid + 0.4)             # the lamp over it
    q = [t.at(mid - 0.3, 0.38), t.at(mid + 0.3, 0.38), t.at(mid + 0.3, 0.52), t.at(mid - 0.3, 0.52)]
    K.down([(*v, 5.8) for v in q], 'lamp')


tower((T0 + T1) / 2)
tower(W - (T0 + T1) / 2)

# ---- the planted terrace between the doors, behind its brick wall ---------------------------------------
WALL, BED, END = -5.0, DOOR - 0.5, 40.8        # the 2024 photo shows the wall running on past the east door
K.box(B.ring(32.6, END, -2.6, -0.02), None, DOOR - 0.02, 'stone')               # the east door's landing, reached from the east
K.box(B.ring(5.0, 14.9, -2.6, -0.02), None, DOOR - 0.02, 'stone')               # the west door's landing
n_steps = 8
low = K.ground(*B.at(7.0, WALL - 0.3)) + 0.05
for i in range(n_steps):                # the steps up to it, west of the wall
    v = WALL - 0.3 + i * 0.34
    K.box(B.ring(5.0, 8.6, v, v + 0.34 if i < n_steps - 1 else -2.6), None, low + (DOOR - 0.02 - low) * (i + 1) / (n_steps + 1), 'stone')
for u in (5.1, 8.5):
    K.bar((*B.at(u, WALL - 0.3), low + 0.95), (*B.at(u, -2.6), DOOR + 0.93), 0.07, 0.07, 'frame')
    for v, h in ((WALL - 0.25, low), (-2.6, DOOR)):
        B.post(u, v, 0.04, h, h + 0.93, 'frame', 4)
for a, b, f in (((8.6, WALL), (END, WALL), 'n'), ((8.6, WALL), (8.6, -2.6), 'w'), ((END, WALL), (END, -2.6), 'e')):
    t = B.side(a, b, f)
    t.wall(None, BED + 0.35, 'brick')
    coping(t, BED + 0.37, 'brick', deep=0.36, out=0.03, thick=0.1)
B.side((8.6, WALL + 0.36), (END, WALL + 0.36), 's').wall(BED - 0.1, BED + 0.35, 'brick')
B.roof([(8.6, WALL), (END, WALL), (END, -2.6), (32.6, -2.6), (32.6, -0.02), (14.9, -0.02), (14.9, -2.6), (8.6, -2.6)], BED, 'soil')
for i in range(19):                     # its shrubs: low ones between the doors, tall ones before the east door
    u = 10.0 + i * 1.62
    tall = u > 28
    v = -3.8 if u < 15.4 or tall else -4.0 + 2.7 * K.rng.random()
    r = (0.85 if tall else 0.42) + 0.3 * K.rng.random()
    K.ball(*B.at(u, v), BED + r * (0.8 if tall else 0.6), r, ('lime', 'sage', 'leaf')[i % 3], segs=6, rings=4, squash=1.05 if tall else 0.85)

# The west side's tall bays (the postcard), and the same on the east side clear of the low wing.
w = front['w']
bays(w, [2.6 + i * BAY for i in range(5)], (0, 1, 2, 3, 4))
piers(w, [2.6 + i * BAY for i in range(5)], 13.35, 0.18)
w.band(13.35, 13.62, 0.2, 'stone', bottom=False)
bays(front['e'], [3.4])
for f in 'we':
    front[f].band(COURSE - 0.22, COURSE, 0.2, 'stone', 0, 6.7 if f == 'e' else None)
back = B.side((0, FRONT), (5.9, FRONT), 's')        # the step back on the west side
back.wall(None, WING, 'brick')
coping(back, WING, 'cap')
for h, tall in FLOORS:
    pane(back, 2.8, h, 1.3, tall)

# ---- the later south half ----------------------------------------------------------------------------
U0, U1 = 5.9, 47.6
south = storey(B, U0, U1, FRONT, D, None, WING, 'brick', 'roof', 'esw', cap='cap')


def small(side, centres, floors=((4.3, 1.35), (7.85, 1.35), (11.4, 1.35)), wide=1.45):
    for s in centres:
        for h, tall in floors:
            side.quad(s - wide / 2, s + wide / 2, h, h + tall, 0.03, 'frame')
            lit = K.lit()
            side.quad(s - wide / 2 + 0.07, s - 0.03, h + 0.07, h + tall - 0.07, 0.06, lit)
            side.quad(s + 0.03, s + wide / 2 - 0.07, h + 0.07, h + tall - 0.07, 0.06, lit)
            side.band(h - 0.15, h, 0.08, 'stone', s - wide / 2 - 0.08, s + wide / 2 + 0.08, ends=False, bottom=False)


s = south['s']
small(s, [1.6 + i * 2.85 for i in range(14)])
s.foot(0.6, 0.1, 'stone')
small(south['w'], [2.8 + i * 2.85 for i in range(4)])
small(south['e'], [2.4, 5.0, 9.0, 11.6], ((11.4, 1.35),))
for c in (6.0, 23.5):                   # steel doors to the south court
    g = K.ground(*s.at(c, 0.8)) + 0.12
    s.quad(c - 1.05, c + 1.05, g - 0.1, g + 2.4, 0.13, 'frame')
    for a in (-0.97, 0.03):
        s.quad(c + a, c + a + 0.94, g, g + 2.25, 0.16, 'door')
    s.band(g + 2.7, g + 2.9, 1.3, 'stone', c - 1.6, c + 1.6)
louvre(s, 33.6, 37.6, 1.2, 3.1)

# The stair at the south-west corner.
stair = storey(B, 0.2, U0, 29.7, 36.6, None, WING + 0.5, 'brick', 'roof', 'nws', cap='cap')
stair['w'].quad(2.6, 4.1, 4.2, 14.0, 0.04, 'frame')
for i in range(4):
    stair['w'].quad(2.7, 4.0, 4.3 + i * 2.42, 6.6 + i * 2.42, 0.07, K.lit())
g = K.ground(*stair['w'].at(3.3, 0.8)) + 0.12
stair['w'].quad(2.3, 4.4, g, g + 2.35, 0.05, 'frame')
for a in (2.38, 3.38):
    stair['w'].quad(a, a + 0.94, g + 0.05, g + 2.2, 0.09, 'glass')
stair['w'].band(g + 2.6, g + 2.85, 1.2, 'stone', 1.9, 4.8)

# ---- the white plant rooms on the roof -----------------------------------------------------------------
P = (9.6, 37.3, 5.9, 32.3)
plant = storey(B, *P, WING - 0.5, 18.0, 'white', 'roof', cap='white', parapet=0.15)
for f in 'nesw':
    side = plant[f]
    for i in range(1, round(side.L / 4)):
        a = i * side.L / round(side.L / 4)
        side.quad(a - 0.04, a + 0.04, WING - 0.2, 17.7, 0.03, 'slat')
louvre(plant['e'], 3.0, 9.0, 15.7, 17.3)
louvre(plant['s'], 4.0, 12.0, 15.7, 17.3)
for u, v in ((14.0, 9.0), (22.0, 27.0), (31.0, 14.0)):
    B.unit(u, v, 1.6, 1.6, 17.8, 18.7, 'slat')
B.unit(42.0, 28.0, 1.2, 1.2, WING - 0.4, WING + 0.7, 'white')
low = B.side((38.4, 0.4), (38.4, 5.9), 'w')         # the white screen that runs on north from them
low.wall(WING - 0.4, WING + 0.9, 'white')
B.side((38.6, 0.4), (38.6, 5.9), 'e').wall(WING - 0.4, WING + 0.9, 'white')
B.rect_roof(38.4, 38.6, 0.4, 5.9, WING + 0.9, 'white')
B.side((38.4, 0.4), (38.6, 0.4), 'n').wall(WING - 0.4, WING + 0.9, 'white')

# ---- the low wings by the yard ---------------------------------------------------------------------------
EASTTOP = 9.4
wing = storey(B, 47.4, 61.0, 6.8, 22.3, None, EASTTOP, 'brick', 'roof', 'nes', cap='brick')
for f, cs in (('n', [2.4, 6.8, 11.2]), ('e', [2.6, 7.7, 12.8])):
    for c in cs:
        for h in (4.0, 6.9):
            pane(wing[f], c, h, 2.0, 1.5)
            wing[f].band(h - 0.16, h, 0.1, 'stone', c - 1.1, c + 1.1, ends=False, bottom=False)
yard = wing['s']
g = K.ground(*yard.at(8.8, 1.0)) + 0.1
yard.quad(7.2, 10.4, g, g + 3.0, 0.05, 'frame')
for i in range(6):
    yard.quad(7.3, 10.3, g + 0.05 + i * 0.48, g + 0.5 + i * 0.48, 0.08, 'door')
for c in (8.8, 12.0):
    pane(yard, c, 6.9, 1.5, 1.4)
shed = storey(B, 48.0, 53.4, 28.6, 37.0, None, 6.6, 'brick', 'roof', 'nes', cap='brick')
join = storey(B, 47.6, 53.0, 22.3, 28.6, None, 5.6, 'brick', 'roof', 'e', cap='brick')
e = shed['e']
g = K.ground(*e.at(4.4, 1.0)) + 0.12
e.quad(3.2, 5.6, g, g + 2.4, 0.05, 'frame')
for a in (3.28, 4.44):
    e.quad(a, a + 1.08, g + 0.05, g + 2.25, 0.08, 'door')
e.band(g + 2.7, g + 2.9, 1.2, 'stone', 2.8, 6.0)
louvre(join['e'], 1.6, 4.6, 3.6, 5.0)

# ---- the brick wall and the raised slab in the south court ---------------------------------------------------
M = Block(K, (0.0, 0.0), 0.0)           # the map's own directions
for f, d in (('s', 0.2), ('n', -0.2)):
    q = M.side((1171.6, 342.0 + d), (1227.6, 344.7 + d), f)
    q.wall(None, 2.05, 'brick')
    q.band(1.95, 2.13, 0.05, 'cap', bottom=False, top=False)
K.up([(1171.5, 341.75, 2.13), (1227.7, 344.45, 2.13), (1227.7, 344.95, 2.13), (1171.5, 342.25, 2.13)], 'cap')
for x, z, f in ((1171.6, 342.0, 'w'), (1227.6, 344.7, 'e')):
    M.side((x, z - 0.2), (x, z + 0.2), f).wall(None, 2.13, 'brick')
K.box([(1181.9, 335.6), (1202.8, 336.6), (1202.5, 342.2), (1181.6, 341.2)], None, 1.45, 'stone')
K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
