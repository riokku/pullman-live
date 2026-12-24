# Builds Johnson Tower (Maloney and Associates, 1966) for Pullman Live (decision 0238): its true shape, painted
# in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground. OpenStreetMap doesn't say which part is the
# tower: the aerial view does. Its look is from the WSU Libraries' photo of its north side and the aerial view,
# which looks down the south and east sides:
#   - an eight-storey brick slab at the west end: pale strips of windows between plain brick piers, four strips on
#     the north side, three of paired windows on the south and four down each long side;
#   - a windowless brick stair shaft standing a little proud at the north-east corner, with a slit of glass by it;
#   - a white roof with a brick plant room and a sunk yard of cooling units in the middle of it;
#   - the broad low lecture hall to the east, brick with a dark roof, and the glazed link west to Todd Hall.
#
# Estimates: the strips on the west side (only their edge shows in the photo), the lecture hall's doors, the
# canopies, and the heights, which are read from the photo and from how far the roof leans in the aerial view.
#
# usage: blender -b --python-exit-code 1 -P johnson_tower.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Johnson Tower" --at 1084.25,138.16 --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/johnson_tower.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('johnson_tower', GROUND, (1084.25, 138.16), {
    'brick': ('brick', (0.56, 0.22, 0.125)),
    'panel': ('trim', (0.86, 0.8, 0.68)),
    'concrete': ('stone', (0.72, 0.69, 0.62)),
    'cap': ('trim', (0.84, 0.82, 0.76)),
    'white': ('flat_roof', (0.86, 0.86, 0.84)),
    'roof': ('flat_roof', (0.3, 0.32, 0.34)),
    'unit': ('trim', (0.56, 0.58, 0.57)),
    'recess': ('trim', (0.1, 0.09, 0.08)),
    'slat': ('trim', (0.45, 0.45, 0.42)),
    'frame': ('trim', (0.9, 0.87, 0.78)),
    'door': ('trim', (0.3, 0.16, 0.1)),
    'glass': ('glass', (0.07, 0.17, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=66, high=14.0, low=0.7)
B = Block(K, (1063.9, 123.5), 3.0)      # the tower's north-west corner

W, D, TOP, FLOOR = 17.8, 27.0, 25.4, 2.8
ROWS = [TOP - 2.9 - FLOOR * i for i in range(8)]    # the sills, from the top floor down
HIGH = 1.4                                          # the windows' height


def strip(side, s, width, panes, floors=8, wide=1.15):
    """One pale strip from the coping down, with `panes` windows side by side on every floor."""
    foot = ROWS[floors - 1] - 0.65
    side.quad(s - width / 2, s + width / 2, foot, TOP - 0.55, 0.05, 'panel')
    for h in ROWS[:floors]:
        for i in range(panes):
            c = s + (i - (panes - 1) / 2) * (width / panes)
            side.quad(c - wide / 2 - 0.09, c + wide / 2 + 0.09, h - 0.09, h + HIGH + 0.09, 0.08, 'frame')
            side.quad(c - wide / 2, c + wide / 2, h, h + HIGH, 0.11, K.lit())
        side.band(h - 0.24, h - 0.1, 0.16, 'panel', s - width / 2, s + width / 2, ends=False, bottom=False)
    for e in (s - width / 2, s + width / 2):        # the thin edge that catches the light
        side.quad(e - 0.07, e + 0.07, foot, TOP - 0.55, 0.1, 'cap')


tower = storey(B, 0, W, 0, D, None, TOP, 'brick', 'white', cap='cap', parapet=0.35)
for s in (2.1, 4.7, 7.3, 9.9):
    strip(tower['n'], s, 1.6, 1, floors=7)
for s in (3.5, 9.1, 14.7):
    strip(tower['s'], s, 3.1, 2)
for f in 'ew':
    for s in (5.0, 10.3, 15.6, 20.9):
        strip(tower[f], s, 3.0, 2, floors=6 if f == 'e' else 7)
tower['n'].quad(11.1, 11.75, 6.2, TOP - 0.9, 0.06, 'glass')      # the slit of glass beside the shaft
for i in range(6):
    tower['n'].quad(11.1, 11.75, 8.6 + i * FLOOR, 8.95 + i * FLOOR, 0.09, 'panel')
for f, a, b in (('n', 0, 11.75), ('w', 0, D)):                   # a stone course under the strips
    tower[f].band(4.65, 5.05, 0.25, 'concrete', a, b)
tower['s'].foot(0.7, 0.12, 'concrete')

# ---- the stair shaft -----------------------------------------------------------------------------
shaft = storey(B, 11.8, 18.2, -1.0, 2.9, None, TOP + 0.75, 'brick', 'white', cap='cap')
shaft['n'].foot(1.0, 0.1, 'concrete')

# ---- on the tower's roof: the plant room and the sunk yard behind it ----------------------------------
pent = storey(B, 4.6, 10.6, 2.6, 9.6, TOP - 0.6, TOP + 3.6, 'brick', 'white', cap='cap')
louvre(pent['e'], 1.2, 4.2, TOP + 1.2, TOP + 2.8)
B.rect_roof(3.4, 11.4, 0.6, 21.5, TOP - 0.3, 'roof')
for a, b, f in (((3.4, 9.6), (3.4, 21.5), 'w'), ((11.4, 9.6), (11.4, 21.5), 'e'), ((3.4, 21.5), (11.4, 21.5), 's')):
    s = B.side(a, b, f)                 # the low screen round the cooling units, seen from both sides
    s.wall(TOP - 0.4, TOP + 1.0, 'unit')
    t = B.side(a, b, {'w': 'e', 'e': 'w', 's': 'n'}[f])
    t.wall(TOP - 0.4, TOP + 1.0, 'unit', out=0.2)
    t.band(TOP + 0.9, TOP + 1.05, 0.3, 'cap')
    s.band(TOP + 0.9, TOP + 1.05, 0.12, 'cap')
B.unit(7.4, 15.3, 3.0, 5.4, TOP - 0.5, TOP + 1.5, 'unit', 'recess')
for v in (13.7, 15.3, 16.9):
    B.post(7.4, v, 0.65, TOP + 1.4, TOP + 1.75, 'cap', 8)
    c = B.at(7.4, v)
    K.box([(c[0] - 0.5, c[1] - 0.5), (c[0] + 0.5, c[1] - 0.5), (c[0] + 0.5, c[1] + 0.5), (c[0] - 0.5, c[1] + 0.5)], TOP + 1.4, TOP + 1.7, 'recess')
B.post(7.6, 5.0, 0.07, TOP + 3.3, TOP + 7.5, 'cap', 5)           # the mast

# ---- the lecture hall ---------------------------------------------------------------------------------
H0, H1, HN, HS, HTOP = 22.8, 51.6, 0.0, 34.6, 10.8
hall = storey(B, H0, H1, HN, HS, None, HTOP, 'brick', 'roof', cap='cap')
join = storey(B, W, H0, HN + 0.6, 13.2, None, HTOP - 0.5, 'brick', 'roof', 'ns', cap='cap')
for side in hall.values():
    side.foot(0.9, 0.12, 'concrete')
joined = B.side((W, 13.2), (H0, 13.2), 's')                      # its south wall is pale panels over the little yard
joined.quad(0.25, 4.8, 5.2, HTOP - 0.9, 0.05, 'panel')
joined.window(0.8, 4.2, 6.6, 8.6, 3, 1)


def wide_window(side, s0, s1, h0, h1, n):
    """A pale panel with `n` windows in it, as on the hall's north side."""
    side.quad(s0 - 0.45, s1 + 0.45, h0 - 0.4, h1 + 0.4, 0.05, 'panel')
    w = (s1 - s0) / n
    for i in range(n):
        side.quad(s0 + i * w + 0.12, s0 + (i + 1) * w - 0.12, h0, h1, 0.09, K.lit())
    side.band(h0 - 0.5, h0 - 0.36, 0.15, 'cap', s0 - 0.5, s1 + 0.5, bottom=False)


n = B.side((W + 0.4, 0.6), (H0, 0.6), 'n')
wide_window(n, 0.7, 4.1, 7.0, 8.5, 2)
for a in (3.0, 10.4, 17.8):
    wide_window(hall['n'], a, a + 5.0, 7.0, 8.5, 3)


def doors(side, s, w, g, canopy=True):
    """Glass double doors in a pale surround, with a slab over them, a landing and a lamp each side."""
    side.quad(s - w / 2 - 0.4, s + w / 2 + 0.4, g - 0.5, g + 3.0, 0.06, 'concrete')
    side.quad(s - w / 2, s + w / 2, g, g + 2.7, 0.1, 'recess')
    n = max(2, round(w / 1.05))
    for i in range(n):
        a = s - w / 2 + w * i / n
        side.quad(a + 0.07, a + w / n - 0.07, g + 0.1, g + 2.15, 0.13, 'glass')
        side.quad(a + 0.07, a + w / n - 0.07, g + 2.27, g + 2.62, 0.13, 'glass')
    if canopy:
        side.band(g + 3.0, g + 3.35, 1.7, 'concrete', s - w / 2 - 0.9, s + w / 2 + 0.9)
        for a in (-w / 4, w / 4):
            c = side.at(s + a, 0.9)
            K.box([(c[0] - 0.22, c[1] - 0.22), (c[0] + 0.22, c[1] - 0.22), (c[0] + 0.22, c[1] + 0.22), (c[0] - 0.22, c[1] + 0.22)],
                  g + 2.93, g + 3.02, 'lamp', bottom=True)
    K.box([side.at(s - w / 2 - 0.6), side.at(s + w / 2 + 0.6), side.at(s + w / 2 + 0.6, 1.6), side.at(s - w / 2 - 0.6, 1.6)], None, g, 'concrete')


def level(side, s, out=0.9):
    return K.ground(*side.at(s, out)) + 0.12


doors(tower['n'], 6.0, 4.2, level(tower['n'], 6.0))
doors(hall['e'], 9.0, 3.2, level(hall['e'], 9.0))
s = hall['s']                           # the plain steel doors and vent by the car park
g = level(s, 20.0)
s.quad(18.9, 21.1, g, g + 2.3, 0.14, 'recess')
for a in (18.98, 20.05):
    s.quad(a, a + 0.97, g + 0.02, g + 2.2, 0.17, 'door')
louvre(s, 4.0, 7.0, 6.6, 8.0)

# ---- the covered yard between the tower and the hall --------------------------------------------------
yard = storey(B, W, H0, 13.2, 27.4, None, 4.4, 'concrete', 'roof', 's', cap='cap')
louvre(yard['s'], 0.5, 2.6, 1.3, 3.3)
g = level(yard['s'], 3.8)
yard['s'].quad(3.2, 4.4, g, g + 2.2, 0.08, 'door')

# ---- the link to Todd Hall --------------------------------------------------------------------------------
link = storey(B, -14.2, 0.0, 0.0, 8.8, None, 9.0, 'brick', 'roof', 'nsw', cap='cap')
for f in 'ns':
    side = link[f]
    for a in (0.7, 5.1, 9.5):           # tall glazed bays with a pale panel between the floors
        side.quad(a, a + 3.9, (4.6 if f == 'n' else 1.8), 8.4, 0.05, 'panel')
        for i in range(3):
            c = a + 0.2 + i * 1.2
            side.quad(c, c + 1.08, 6.3, 8.1, 0.09, K.lit())
            if f == 's' or a < 5:
                side.quad(c, c + 1.08, 2.3 if f == 's' else 4.7, 5.0 if f == 's' else 5.6, 0.09, K.lit())
    side.band(5.35, 5.6, 0.14, 'cap', bottom=False)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
