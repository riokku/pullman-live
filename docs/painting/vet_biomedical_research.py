# Builds the Veterinary & Biomedical Research Building (SRG Partnership, 2013) for Pullman Live (decision 0238):
# its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground; the blocks and roofs are from the aerial
# view. Its look is from Andrew Gillreath-Brown's two photos of 2018 of its north side (WSU Buildings and
# Landscapes), the structural engineer MKA's evening photo of its north-west corner, and the aerial view, which
# looks down its south side:
#   - the laboratory block: on the north side four hanging bays of ribbed silver metal with curved tops, sheets of
#     glass over a concrete base between them, each with a strip of brick; on the south side brick with small
#     windows in threes, turn about with three glass walls under white sunshades;
#   - the long curved metal roof over its machinery, with the flues standing through it;
#   - the entrance end: a glass box of meeting rooms, a taller glass stair, and a silver box with coloured glass
#     fins held up on columns over the lobby, all under one thin roof that ends in an open frame.
#
# Estimates: the east end, the back of the entrance end, and the heights, which are read from the photos and from
# how far the roofs lean in the aerial view.
#
# usage: blender -b --python-exit-code 1 -P vet_biomedical_research.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Veterinary & Biomedical Research Building" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/vet_biomedical_research.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('vet_biomedical_research', GROUND, (1495.73, -205.03), {
    'brick': ('brick', (0.47, 0.15, 0.1)),
    'stone': ('stone', (0.76, 0.73, 0.66)),
    'concrete': ('stone', (0.56, 0.56, 0.54)),
    'ribbed': ('siding', (0.5, 0.53, 0.56)),
    'panel': ('trim', (0.58, 0.61, 0.64)),
    'grey': ('trim', (0.36, 0.39, 0.41)),
    'curved': ('trim', (0.62, 0.65, 0.68)),
    'cap': ('trim', (0.8, 0.8, 0.77)),
    'roof': ('flat_roof', (0.33, 0.35, 0.38)),
    'shade': ('trim', (0.9, 0.91, 0.9)),
    'frame': ('trim', (0.7, 0.74, 0.74)),
    'recess': ('trim', (0.1, 0.1, 0.1)),
    'slat': ('trim', (0.42, 0.44, 0.45)),
    'silver': ('trim', (0.82, 0.85, 0.87)),
    'wood': ('wood', (0.62, 0.4, 0.22)),
    'rose': ('trim', (0.6, 0.27, 0.36)),
    'teal': ('trim', (0.32, 0.52, 0.52)),

    'glass': ('glass', (0.09, 0.22, 0.24)),
    'glass_dark': ('glass', (0.045, 0.12, 0.14)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=13, seams=('ribbed',), high=13.0, low=0.72, dark=0.25)
B = Block(K, (0.0, 0.0), 0.0)           # it stands square to the map, so its places are the map's own

TOP = 25.6                              # the laboratory block's parapet
FLOORS = (7.0, 11.6, 16.2, 20.8)        # its floors, from the south side's ground up
E0, E1, NG, S = 1498.6, 1567.8, -218.4, -192.2      # west and east ends, the north side's glass, the south wall

def curtain(side, s0, s1, h0, h1, cols, heights, bar=0.07):
    """A wall of glass: its panes in one frame, each floor's band of it lit or dark on its own."""
    side.quad(s0, s1, h0, h1, 0.05, 'frame')
    w = (s1 - s0) / cols
    rows = [h0, *heights, h1]
    for a, b in zip(rows, rows[1:]):
        lit = K.lit()
        for i in range(cols):
            if K.rng.random() < 0.35:
                lit = K.lit()
            side.quad(s0 + i * w + bar, s0 + (i + 1) * w - bar, a + bar, b - bar, 0.09, lit)

# ---- the laboratory block ---------------------------------------------------------------------------------------------
lab = storey(B, E0, E1, NG, S, None, TOP, 'brick', 'roof', 'nesw', cap='cap')
south, north, east = lab['s'], lab['n'], lab['e']
GLASS = ((1506.5, 1516.5), (1526.5, 1536.5), (1546.5, 1556.5))
for a, b in GLASS:                      # the glass walls under their white sunshades
    curtain(south, a - E0, b - E0, 7.6, TOP - 1.2, 7, [11.2, 12.0, 15.8, 16.6, 20.4, 21.2])
    for f in FLOORS:
        south.band(f + 3.75, f + 3.95, 1.1, 'shade', a - E0 - 0.15, b - E0 + 0.15)
    south.band(TOP - 1.2, TOP - 0.95, 0.25, 'cap', a - E0 - 0.1, b - E0 + 0.1)
for a, b in ((1498.6, 1506.5), (1516.5, 1526.5), (1536.5, 1546.5), (1556.5, 1567.8)):
    for f in FLOORS:
        for i in range(3):              # the small windows in threes
            c = (a + b) / 2 + (i - 1) * 2.55 - E0
            south.quad(c - 0.95, c + 0.95, f + 0.9, f + 3.1, 0.04, 'frame')
            south.quad(c - 0.85, c + 0.0, f + 1.0, f + 3.0, 0.08, K.lit())
            south.quad(c + 0.07, c + 0.85, f + 1.0, f + 3.0, 0.08, 'glass')
            south.band(f + 0.66, f + 0.86, 0.14, 'stone', c - 1.05, c + 1.05, ends=False, bottom=False)
            south.band(f + 3.12, f + 3.36, 0.1, 'stone', c - 1.05, c + 1.05, ends=False, bottom=False, top=False)
south.foot(0.5, 0.12, 'concrete')

# The north side: hanging silver bays, with glass on a concrete base between them.
BAYS = ((1499.5, 1506.7), (1518.4, 1525.8), (1537.4, 1545.0), (1556.2, 1563.4))
BASE, LOW, OUT = 7.7, 9.2, 3.0
north.wall(None, BASE, 'concrete', out=0.1)
north.band(BASE - 0.05, BASE + 0.12, 0.2, 'cap', bottom=False)
for (_, a), (b, _) in zip(BAYS, BAYS[1:]):
    curtain(north, a - E0 + 0.05, b - E0 - 1.35, BASE + 0.12, TOP - 1.1, 6, [9.3, 11.2, 12.4, 14.1, 15.8, 17.0, 18.7, 20.4, 21.6])
    north.band(TOP - 1.1, TOP - 0.3, 0.2, 'grey', a - E0, b - E0)
curtain(north, 65.2, 68.6, BASE + 0.12, TOP - 1.1, 2, [11.2, 12.0, 15.8, 16.6, 20.4, 21.2])
for u0, u1 in BAYS:
    f = B.side((u0, NG - OUT), (u1, NG - OUT), 'n')
    f.quad(0, u1 - u0, LOW, TOP - 1.3, 0.0, 'ribbed')
    arc = [(0.0, TOP - 1.3), (0.7, TOP - 0.55), (1.7, TOP - 0.05), (OUT, TOP + 0.2)]    # its top curves down to the front
    for u, sgn in ((u0, -1), (u1, 1)):  # the smooth grey sides
        pts = [(u, NG - OUT, LOW), (u, NG, LOW), *[(u, NG - OUT + d, h) for d, h in reversed(arc)]]
        K.poly(pts, 'grey', (sgn, 0, 0))
        for i in range(3):
            h = FLOORS[i + 1] + 0.6
            K.poly([(u + sgn * 0.03, NG - OUT + 0.9, h), (u + sgn * 0.03, NG - 0.3, h), (u + sgn * 0.03, NG - 0.3, h + 0.07), (u + sgn * 0.03, NG - OUT + 0.9, h + 0.07)], 'slat', (sgn, 0, 0))
    for (d0, h0), (d1, h1) in zip(arc, arc[1:]):
        K.poly([(u0 - 0.1, NG - OUT + d0, h0), (u1 + 0.1, NG - OUT + d0, h0), (u1 + 0.1, NG - OUT + d1, h1), (u0 - 0.1, NG - OUT + d1, h1)], 'curved', (0, -0.2, 1))
    K.down([(u0, NG - OUT, LOW), (u1, NG - OUT, LOW), (u1, NG, LOW), (u0, NG, LOW)], 'grey')
    B.rect_roof(u0 - 0.1, u1 + 0.1, NG, NG + 5.4, TOP + 0.2, 'roof')
    for a, b, g in (((u0 - 0.1, NG), (u0 - 0.1, NG + 5.4), 'w'), ((u1 + 0.1, NG), (u1 + 0.1, NG + 5.4), 'e')):
        B.side(a, b, g).wall(TOP - 0.4, TOP + 0.45, 'grey')
        B.side((a[0] + (0.15 if g == 'w' else -0.15), a[1]), (b[0] + (0.15 if g == 'w' else -0.15), b[1]), 'e' if g == 'w' else 'w').wall(TOP, TOP + 0.45, 'grey')
    for i in range(3):                  # the fat silver air pipes lying in the well behind it
        c = u0 + 1.6 + i * (u1 - u0 - 3.2) / 2
        B.unit(c, NG + 2.5, 1.1, 3.4, TOP - 0.1, TOP + 1.0, 'silver')

# The east end: brick, with one tall strip of glass.
s = -209.0 - NG
curtain(east, s - 1.6, s + 1.6, 8.4, TOP - 1.4, 2, [11.2, 12.0, 15.8, 16.6, 20.4, 21.2])
for f in FLOORS:
    for a in (3.0, 19.5):
        east.quad(a - 0.95, a + 0.95, f + 0.9, f + 3.1, 0.04, 'frame')
        east.quad(a - 0.85, a + 0.85, f + 1.0, f + 3.0, 0.08, K.lit())
        east.band(f + 0.66, f + 0.86, 0.14, 'stone', a - 1.05, a + 1.05, ends=False, bottom=False)
g = K.ground(*east.at(23.2, 1.0)) + 0.1
east.quad(22.3, 24.1, g, g + 2.3, 0.08, 'grey')
east.band(g + 2.6, g + 2.8, 1.0, 'grey', 21.9, 24.5)

# ---- the curved roof over the machinery ---------------------------------------------------------------------------------------
P0, P1, PN, PS, SPRING, RISE = 1492.4, 1565.0, -213.2, -199.9, TOP + 2.0, 3.0
for a, b, f in (((P0, PN), (P1, PN), 'n'), ((P0, PS), (P1, PS), 's')):
    w = B.side(a, b, f)
    w.wall(TOP - 0.5, SPRING, 'ribbed')
    for i in range(6):
        louvre(w, 10.0 + i * 10.4, 15.0 + i * 10.4, TOP + 0.35, SPRING - 0.3)
N = 10
arch = [(PN + (PS - PN) * i / N, SPRING + RISE * math.sin(math.pi * (0.06 + 0.88 * i / N)) - RISE * math.sin(math.pi * 0.06)) for i in range(N + 1)]
for (z0, h0), (z1, h1) in zip(arch, arch[1:]):
    a, b = z0, z1
    K.up([(P0 - 0.5, a, h0 + 0.1), (P1 + 0.5, a, h0 + 0.1), (P1 + 0.5, b, h1 + 0.1), (P0 - 0.5, b, h1 + 0.1)], 'curved')
    K.down([(P0 - 0.5, a, h0 - 0.12), (P1 + 0.5, a, h0 - 0.12), (P1 + 0.5, b, h1 - 0.12), (P0 - 0.5, b, h1 - 0.12)], 'grey')
    for x, sgn in ((P0 - 0.5, -1), (P1 + 0.5, 1)):
        K.poly([(x, a, h0 - 0.12), (x, b, h1 - 0.12), (x, b, h1 + 0.1), (x, a, h0 + 0.1)], 'cap', (sgn, 0, 0))
for x, sgn in ((P0, -1), (P1, 1)):
    K.poly([(x, PN, TOP - 0.5), (x, PS, TOP - 0.5), *[(x, z, h) for z, h in reversed(arch)]], 'ribbed', (sgn, 0, 0))
for z, h, d in ((PN, SPRING, -1), (PS, SPRING, 1)):              # its edges
    K.poly([(P0 - 0.5, z, h - 0.12), (P1 + 0.5, z, h - 0.12), (P1 + 0.5, z, h + 0.1), (P0 - 0.5, z, h + 0.1)], 'cap', (0, d, 0))
for x in (1509.0, 1526.0, 1528.0, 1546.4):                       # the flues, in their frames
    pipe(B, x, -206.6, 0.5, SPRING + 1.5, SPRING + 7.4, 'silver', 8)
for x in (1509.0, 1527.0, 1546.4):
    for sgn in (-1, 1):
        K.bar((x + sgn * 2.5, -206.6, SPRING + 2.9), (x + sgn * 0.4, -206.6, SPRING + 5.6), 0.1, 0.1, 'slat')
    K.bar((x - 1.5, -206.6, SPRING + 5.7), (x + 1.5, -206.6, SPRING + 5.7), 0.12, 0.12, 'slat')

# ---- the entrance end ------------------------------------------------------------------------------------------------------------
W0, C0 = 1476.3, 1482.6
core = storey(B, C0, 1499.4, -216.4, -186.8, None, TOP, 'panel', 'roof', 'nwse')
curtain(core['n'], 9.4, 16.6, 1.6, TOP - 0.4, 4, [4.6, 7.0, 9.4, 11.6, 14.0, 16.2, 18.6, 20.8, 23.2])
curtain(core['e'], 24.6, 29.3, 7.4, TOP - 0.4, 3, [9.6, 11.6, 14.0, 16.2, 18.6, 20.8, 23.2])
curtain(core['w'], 20.8, 29.2, 8.0, TOP - 0.4, 5, [11.6, 14.0, 16.2, 18.6, 20.8, 23.2])

# The glass box of meeting rooms, over a lower glass room set a little back.
X0, X1, Z0, Z1 = 1484.0, 1492.0, -223.4, -216.4
for a, b, f in (((X0, Z0), (X1, Z0), 'n'), ((X0, Z0), (X0, Z1), 'w'), ((X1, Z0), (X1, Z1), 'e')):
    up = B.side(a, b, f)
    n = 5 if f == 'n' else 4
    up.quad(0, up.L, 7.9, 8.7, 0.0, 'panel')
    curtain(up, 0, up.L, 8.6, 20.6, n, [11.2, 12.0, 14.1, 15.8, 16.6, 18.7])
    up.band(20.55, 20.85, 0.14, 'grey')
    up.quad(0, up.L, 20.95, 21.95, 0.02, 'teal')                 # the terrace's glass rail
    inner = {'n': 's', 'w': 'e', 'e': 'w'}[f]
    B.side(a, b, inner).quad(0, up.L, 20.7, 21.95, 0.0, 'teal')
    up.band(21.95, 22.05, 0.05, 'silver')
B.rect_roof(X0, X1, Z0, Z1, 20.75, 'stone')
K.down([(X0, Z0, 7.9), (X1, Z0, 7.9), (X1, Z1, 7.9), (X0, Z1, 7.9)], 'panel')
for a, b, f in (((X0 + 0.7, Z0 + 0.8), (X1 - 0.7, Z0 + 0.8), 'n'), ((X0 + 0.7, Z0 + 0.8), (X0 + 0.7, Z1), 'w'), ((X1 - 0.7, Z0 + 0.8), (X1 - 0.7, Z1), 'e')):
    lowbox = B.side(a, b, f)
    lowbox.wall(None, 1.4, 'concrete')
    curtain(lowbox, 0, lowbox.L, 1.4, 7.9, 4, [3.9, 5.9])

# The taller glass stair.
T0, T1, TN, TS = 1479.2, C0 + 1.4, -219.0, -212.2
for a, b, f in (((T0, TN), (T1, TN), 'n'), ((T0, TN), (T0, TS), 'w'), ((T1, TN), (T1, -216.4), 'e')):
    t = B.side(a, b, f)
    t.wall(None, 6.6, 'concrete')
    curtain(t, 0, t.L, 6.6, TOP + 0.6, max(2, round(t.L / 1.7)), [9.0, 11.4, 13.8, 16.2, 18.6, 21.0, 23.4])
B.rect_roof(T0, T1, TN, TS, TOP + 0.6, 'roof')
B.side((T0, TS), (T1, TS), 's').wall(TOP - 1, TOP + 0.6, 'panel')

# The silver box with the coloured fins, on columns over the lobby.
BX, BN, BS, B0, B1 = 1475.0, -212.2, -196.2, 9.4, 26.2
box = storey(B, BX, C0 + 0.1, BN, BS, B0, B1, 'panel', 'roof', 'nws', cap='cap')
K.down([(BX, BN, B0), (C0, BN, B0), (C0, BS, B0), (BX, BS, B0)], 'wood')
w = box['w']
for h in (13.0, 16.4, 19.8, 23.2):      # the joints between its panels
    w.quad(0, w.L, h, h + 0.06, 0.03, 'slat')
w.quad(0.8, w.L - 0.8, 10.4, 11.9, 0.05, 'frame')                # the low window along its foot
for i in range(9):
    w.quad(0.95 + i * 1.6, 2.42 + i * 1.6, 10.5, 11.8, 0.09, K.lit())
for i in range(9):
    s, mat = 1.4 + i * 1.65, ('rose', 'teal')[i % 2]
    w.band(12.4, B1 + 0.6, 0.45, 'frame', s - 0.05, s + 0.05)
    w.band(20.6, B1 + 0.7, 0.5, mat, s - 0.08, s + 0.08)
box['s'].quad(1.4, 6.0, 12.0, 24.6, 0.05, 'frame')
for i in range(4):
    box['s'].quad(1.5, 5.9, 12.1 + i * 3.1, 14.95 + i * 3.1, 0.09, K.lit())
lobby = B.side((1479.4, BN), (1479.4, BS), 'w')                  # the lobby's glass front, on a low concrete wall up the slope
lobby.wall(None, B0, 'concrete')
for i in range(8):
    a, b = i * lobby.L / 8, (i + 1) * lobby.L / 8
    g = max(K.ground(*lobby.at(a, 0.5)), K.ground(*lobby.at(b, 0.5))) + (0.1 if i > 4 else 0.7)
    if B0 - g > 1:
        lobby.quad(a + 0.05, b - 0.05, g, B0 - 0.1, 0.05, 'frame')
        lobby.quad(a + 0.12, b - 0.12, g + 0.07, B0 - 0.2, 0.09, 'glass')
for a, b, f in (((1479.4, BN), (C0, BN), 'n'), ((1479.4, BS), (C0, BS), 's')):
    B.side(a, b, f).wall(None, B0, 'concrete')
for v in (-211.2, -206.4, -201.6, -197.0):
    B.post(1475.7, v, 0.3, None, B0, 'concrete', 8)
for v in (-208.0, -203.0, -198.6):      # lights in the wooden ceiling
    K.down([(1477.0, v - 0.35, B0 - 0.03), (1477.7, v - 0.35, B0 - 0.03), (1477.7, v + 0.35, B0 - 0.03), (1477.0, v + 0.35, B0 - 0.03)], 'lamp')

# The thin roof over it all, rising to the north, and the open frame it ends in.
R0, R1, RS, RN, RF = 1478.4, 1495.0, -185.6, -225.0, -231.0
rise = lambda z: 27.6 + 1.5 * (RS - z) / (RS - RF)
ring = [(R0, RN), (R1, RN), (R1, RS), (R0, RS)]
K.up([(x, z, rise(z) + 0.55) for x, z in ring], 'roof')
K.down([(x, z, rise(z)) for x, z in ring], 'panel')
for (p, q), d in zip(zip(ring, ring[1:] + ring[:1]), ((0, -1), (1, 0), (0, 1), (-1, 0))):
    K.poly([(*p, rise(p[1])), (*q, rise(q[1])), (*q, rise(q[1]) + 0.55), (*p, rise(p[1]) + 0.55)], 'grey', (*d, 0))
for x in (R0 + 0.25, R1 - 0.25):
    K.bar((x, RN + 0.2, rise(RN) + 0.55), (x, RF, rise(RF) + 0.55), 0.5, 0.55, 'grey')
K.bar((R0, -228.6, rise(-228.6) + 0.5), (R1, -228.6, rise(-228.6) + 0.5), 0.3, 0.4, 'grey')
for x, z in ((1493.6, -222.6), (1482.0, -222.8), (1479.6, -188.4)):      # its tall columns
    B.post(x, z, 0.36, None, rise(z) + 0.05, 'silver', 10)
for a, b, f in (((C0 + 0.6, -215.8), (1494.0, -215.8), 'n'), ((C0 + 0.6, -215.8), (C0 + 0.6, -187.4), 'w'), ((1494.0, -215.8), (1494.0, -187.4), 'e'), ((C0 + 0.6, -187.4), (1494.0, -187.4), 's')):
    c = B.side(a, b, f)                 # the glass between the block and the roof
    c.wall(TOP - 0.4, (rise(a[1]), rise(b[1])), 'grey')
    n = max(3, round(c.L / 2.4))
    for i in range(n):
        s0, s1 = i * c.L / n + 0.1, (i + 1) * c.L / n - 0.1
        c.quad(s0, s1, TOP + 0.35, 27.4, 0.05, K.lit())

# The front door, up the slope from the street, beside the lobby.
door = B.side((C0, BS), (C0, -186.8), 'w')
g = K.ground(*door.at(3.0, 1.2)) + 0.15
door.quad(0.8, 5.2, g, g + 3.2, 0.12, 'frame')
for i in range(4):
    door.quad(0.9 + i * 1.07, 1.87 + i * 1.07, g + 0.05, g + 2.4, 0.16, 'glass')
    door.quad(0.9 + i * 1.07, 1.87 + i * 1.07, g + 2.5, g + 3.1, 0.16, 'glass')
door.band(g + 3.3, g + 3.55, 2.4, 'grey', 0.2, 5.8)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
