# Builds the Biotechnology/Life Sciences Building (LMN Architects, 2009) for Pullman Live (decision 0239): its true
# shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground. Its look is from WSU's photos: the College of
# Veterinary Medicine's of the whole south side (about 2012) and from the south-west (2024), one of the glass hall's
# north end (2010), and the architects' of the hall from the south-west and north-east (2021), beside Plant Sciences. The aerial view gives the roofs:
#   - orange brick with six bays of windows on four floors, each bay two strips of glass behind pale sunshades with a
#     grey metal panel between; the east end's lower floors stand forward in a brick box;
#   - the west end in a pale concrete frame: open balconies on the corner, glass behind hanging grey mesh screens;
#   - a dark ribbed screen round the plant on the roof, with crossed braces, an open well of machinery and fans;
#   - the glass hall at the east end: glazed stairs beside the brick, glazed rooms held up over the entrances, a
#     terrace, and a wide, thin roof on tall round columns.
#
# Estimates: the main block's north side, the hall's east side, and the heights, worked out from the photos by finding
# where each was taken from.
#
# usage: blender -b --python-exit-code 1 -P biotech_life_sciences.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Biotechnology/Life Sciences Building" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/biotech_life_sciences.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, storey  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('biotech_life_sciences', GROUND, (1466.14, -164.81), {
    'brick': ('brick', (0.54, 0.235, 0.165)),
    'stone': ('trim', (0.66, 0.65, 0.6)),
    'panel': ('trim', (0.47, 0.5, 0.5)),
    'mesh': ('trim', (0.5, 0.52, 0.51)),
    'rail': ('trim', (0.84, 0.87, 0.88)),
    'shade': ('trim', (0.78, 0.82, 0.8)),
    'sill': ('trim', (0.78, 0.77, 0.74)),
    'screen': ('siding', (0.27, 0.3, 0.33)),
    'screen_pale': ('siding', (0.44, 0.48, 0.52)),
    'steel': ('trim', (0.33, 0.36, 0.38)),
    'silver': ('trim', (0.7, 0.72, 0.73)),
    'white': ('trim', (0.88, 0.89, 0.88)),
    'roof': ('flat_roof', (0.82, 0.83, 0.82)),
    'green': ('trim', (0.42, 0.55, 0.16)),
    'soffit': ('trim', (0.16, 0.16, 0.17)),
    'recess': ('trim', (0.1, 0.1, 0.1)),
    'glass': ('glass', (0.13, 0.23, 0.24)),
    'glass_dark': ('glass', (0.06, 0.11, 0.12)),
    'mint': ('glass', (0.2, 0.36, 0.31)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=51, seams=('screen', 'screen_pale'), high=13.0, low=0.72)
B = Block(K, (1466.14, -164.81), 0.0)   # u east, v south, from the outline's centre

U0, UC, U1 = -45.94, -37.02, 15.66      # the west end, the concrete end's edge, the brick's east end
V0, V1 = -14.69, 7.81                   # the north and south walls
BASE, TOP, FLOOR = 2.5, 22.5, 4.76
SILLS = [3.26 + FLOOR * i for i in range(4)]
TALL = 3.9
BAYS = [-29.96 + 6.35 * i for i in range(6)]


def strip(side, a, b, h, tall, back=0.0, shades=True):
    """One strip of glass between metal frames, with its row of sunshades."""
    side.quad(a, b, h, h + tall, back + 0.03, 'steel')
    side.quad(a + 0.07, b - 0.07, h + 0.07, h + tall - 0.5, back + 0.06, K.lit())
    side.quad(a, b, h + tall - 0.42, h + tall, back + 0.06, 'panel')
    m = (a + b) / 2
    side.quad(m - 0.04, m + 0.04, h, h + tall - 0.45, back + 0.09, 'silver')
    if shades:
        for i in range(4):
            t = h + tall - 0.95 - i * 0.62
            side.quad(a + 0.05, b - 0.05, t, t + 0.13, back + 0.26, 'shade')
            K.up([(*side.at(a + 0.05, back + 0.26), t + 0.13), (*side.at(b - 0.05, back + 0.26), t + 0.13), (*side.at(b - 0.05, back + 0.08), t + 0.13), (*side.at(a + 0.05, back + 0.08), t + 0.13)], 'shade')


def bay(side, c, h, shades=True, left=True, right=True):
    """A bay: glass, grey metal panel, glass, over a pale sill."""
    a, b = c - 2.42 if left else c - 0.72, c + 2.42 if right else c + 0.72
    side.quad(c - 0.72, c + 0.72, h, h + TALL, 0.05, 'panel')
    if left:
        strip(side, c - 2.42, c - 0.72, h, TALL, shades=shades)
    if right:
        strip(side, c + 0.72, c + 2.42, h, TALL, shades=shades)
    side.band(h - 0.14, h, 0.12, 'sill', a - 0.05, b + 0.05, ends=False, bottom=False)


# ---- the brick block ---------------------------------------------------------------------------------
main = storey(B, U0, U1, V0, V1, None, TOP, 'brick', 'roof', 'ne', cap='brick', base=('stone', BASE))
south = B.side((UC, V1), (U1, V1), 's')
south.wall(None, BASE, 'stone')
south.wall(BASE, TOP, 'brick')
coping(south, TOP, 'steel', thick=0.12)
BX0, BX1, BV, BTOP = -4.6, 9.3, V1 + 2.2, 17.4      # the brick box that stands forward
for i, u in enumerate(BAYS):
    for f, h in enumerate(SILLS):
        if f < 3 and i == 5:
            continue                    # behind the box
        bay(south, u - UC, h, right=f == 3 or i < 4, left=True) if not (f < 3 and i == 4) else strip(south, u - UC - 2.42, u - UC - 0.85, h, TALL)
for f in (1, 2):                        # the slim windows beside the box
    strip(south, 9.75 - UC, 10.95 - UC, SILLS[f], TALL)
box = storey(B, BX0, BX1, V1, BV, None, BTOP, 'brick', 'roof', 'esw', cap='steel', base=('stone', BASE))
for h in SILLS[:3]:
    for a in (0.95, 4.5, 7.85):
        strip(box['s'], a, a + 1.95, h, TALL)
    for a, b in ((2.9, 4.5), (6.45, 7.85)):
        box['s'].quad(a, b, h, h + TALL, 0.05, 'panel')
    box['s'].band(h - 0.14, h, 0.12, 'sill', 0.9, 9.85, ends=False, bottom=False)
# The north side (estimated): the same bays, without the sunshades the sun never reaches.
north = main['n']
for i in range(7):
    for h in SILLS:
        bay(north, 11.0 + i * 6.35, h, shades=False)
g = K.ground(*north.at(5.0, 1.0)) + 0.1
north.quad(3.8, 6.2, g - 0.2, g + 2.6, 0.05, 'steel')
for a in (3.9, 5.05):
    north.quad(a, a + 1.05, g, g + 2.45, 0.09, 'glass')
north.band(g + 2.9, g + 3.1, 1.4, 'steel', 3.4, 6.6)

# ---- the concrete end with its corner balconies -------------------------------------------------------
NW, NV = 2.7, 3.6                       # the open corner: how far it goes in from the west and the south
west = B.side((U0, V0), (U0, V1 - NV), 'w')
west.wall(None, BASE, 'stone')
west.wall(BASE, TOP, 'brick')
coping(west, TOP, 'steel', thick=0.12)
west.quad(0.0, 1.1, BASE, TOP - 0.3, 0.04, 'soffit')                # the dark glazed slot at its north end
inner = B.side((U0, V1 - NV), (U0 + NW, V1 - NV), 's')              # the balconies' green back wall
inner.wall(None, TOP - 1.7, 'green')
glazed = B.side((U0 + NW, V1 - NV), (U0 + NW, V1), 'w')
glazed.wall(None, TOP - 1.7, 'steel')
face = B.side((U0 + NW, V1), (UC, V1), 's')
face.wall(None, BASE + 0.2, 'stone')
face.wall(BASE + 0.2, TOP - 1.7, 'stone')
head = B.side((U0, V1), (UC, V1), 's')
head.wall(TOP - 1.75, TOP, 'stone')
coping(head, TOP, 'steel', thick=0.12)
side_head = B.side((U0, V1 - NV), (U0, V1), 'w')
side_head.wall(TOP - 1.75, TOP, 'stone')
coping(side_head, TOP, 'steel', thick=0.12)
K.box(B.ring(U0, U0 + 0.85, V1 - 0.85, V1 - 0.01), None, TOP - 1.75, 'stone', top=False)       # the corner column
LEVELS = [2.0 + FLOOR * i for i in range(4)]
for i, h in enumerate(LEVELS):
    if i:
        K.box(B.ring(U0 + 0.02, U0 + NW, V1 - NV, V1 - 0.03), h - 0.55, h, 'stone', bottom=True)
        face.band(h - 0.1, h + 0.5, 0.05, 'stone', ends=False)
    top = h + FLOOR - 0.65 if i < 3 else TOP - 1.85
    for a, b in ((0.08, 1.58), (1.72, 4.22), (4.36, 6.14)):
        face.quad(a - 0.07, b + 0.07, max(h + 0.55, BASE + 0.2), top + 0.07, 0.02, 'steel')
        face.quad(a, b, max(h + 0.62, BASE + 0.3), top, 0.04, 'mint')
        face.quad((a + b) / 2 - 0.04, (a + b) / 2 + 0.04, max(h + 0.62, BASE + 0.3), top, 0.06, 'silver')
    for a in (0.12, 1.86):
        glazed.quad(a, a + 1.6, h + 0.1, top, 0.03, 'mint' if a < 1 else K.lit())
    # The hung rails of punched metal, one each way round the corner.
    for s in (B.side((U0 + 0.25, V1 + 0.22), (U0 + 2.2, V1 + 0.22), 's'), B.side((U0 - 0.22, V1 - NV + 0.1), (U0 - 0.22, V1 + 0.1), 'w')):
        s.wall(h - 0.45, h + 1.0, 'rail')
        s.quad(0, s.L, h - 0.45, h + 1.0, -0.06, 'rail')
        a, b, c, d = s.at(0), s.at(s.L), s.at(s.L, -0.06), s.at(0, -0.06)
        K.up([(*a, h + 1.0), (*b, h + 1.0), (*c, h + 1.0), (*d, h + 1.0)], 'rail')
        out = (-s.n.x, -s.n.y, 0)
        K.poly([(*d, h - 0.45), (*c, h - 0.45), (*c, h + 1.0), (*d, h + 1.0)], 'rail', out)
K.down([(*p, TOP - 1.75) for p in B.ring(U0, U0 + NW, V1 - NV, V1)], 'stone')
for a in (0.35, 3.45):                  # the grey mesh screens hanging down the front
    face.band(2.0, TOP - 1.2, 0.55, 'mesh', a, a + 1.25)
g = K.ground(*face.at(4.7, 1.0)) + 0.1  # the door by the asphalt walk
face.quad(4.6, 5.8, g, max(g + 2.5, 3.2), 0.08, 'silver')
face.quad(4.7, 5.7, g + 0.1, g + 2.4, 0.11, 'glass')

# ---- the plant on the roof, behind its ribbed screen ------------------------------------------------------
P0, P1, Q0, Q1, PTOP = -40.0, 13.6, -13.0, 2.4, 25.6
W0, W1 = -26.6, -8.7                    # the open well
for a, b, mat in ((P0, W0, 'screen'), (W1, P1, 'screen')):
    s = storey(B, a, b, Q0, Q1, TOP - 0.5, PTOP, mat, 'roof', 'nesw', cap='steel', parapet=-0.1)
for v, f in ((Q0, 'n'), (Q1, 's')):
    s = B.side((W0, v), (W1, v), f)
    s.wall(TOP - 0.5, PTOP, 'screen')
    coping(s, PTOP, 'steel', thick=0.15)
    d = 0.25 if f == 'n' else -0.25
    B.side((W0, v + d), (W1, v + d), 's' if f == 'n' else 'n').wall(TOP - 0.5, PTOP, 'steel')
B.rect_roof(W0, W1, Q0, Q1, TOP - 0.3, 'panel')
frame = B.side((P0, Q1), (P1, Q1), 's')
frame.quad(44.6, frame.L, TOP - 0.3, PTOP - 0.2, 0.05, 'screen_pale')
for i in range(8):
    a = 0.1 + i * 5.55
    frame.band(TOP - 0.4, PTOP, 0.3, 'steel', a, a + 0.22, top=False, bottom=False)
for i in (0, 1):                        # the crossed braces
    a, b = 3.9 + i * 5.55 + 0.1, 9.2 + i * 5.55
    for p, q in ((a, b), (b, a)):
        p0, p1 = frame.at(p, 0.22), frame.at(q, 0.22)
        w = 0.1
        K.poly([(*p0, PTOP - 0.3 - w), (*p1, TOP - 0.6 - w), (*p1, TOP - 0.6 + w), (*p0, PTOP - 0.3 + w)], 'silver', (frame.n.x, frame.n.y, 0))
for i in range(4):                      # the fans
    B.post(-20.6 + i * 2.7, -8.6, 1.05, TOP - 0.3, PTOP + 0.6, 'white', 8)
    c = B.at(-20.6 + i * 2.7, -8.6)
    K.up([(c[0] + 1.05 * x, c[1] + 1.05 * z, PTOP + 0.6) for x, z in ((1, 0), (0.707, 0.707), (0, 1), (-0.707, 0.707), (-1, 0), (-0.707, -0.707), (0, -1), (0.707, -0.707))], 'steel')
B.unit(-17.8, -3.2, 7.4, 4.0, TOP - 0.3, PTOP - 0.6, 'white')
B.unit(-24.4, -4.4, 2.4, 5.0, TOP - 0.3, TOP + 1.6, 'panel')
B.unit(-10.6, -3.6, 2.2, 3.6, TOP - 0.3, TOP + 1.9, 'panel')
B.unit(2.6, -5.2, 3.6, 2.4, PTOP - 0.1, PTOP + 0.5, 'panel')
B.unit(-33.6, -5.0, 2.0, 3.2, PTOP - 0.1, PTOP + 0.5, 'panel')
for u in (-28.5, -27.8):                # two dark flues
    B.post(u, 0.6, 0.16, PTOP - 0.2, PTOP + 1.5, 'recess', 5)

# ---- the glass hall ----------------------------------------------------------------------------------------
R0, R1, S0, S1 = 15.76, 32.6, -21.99, 25.21         # its great roof, just as the map outlines it
SOFFIT, RTOP = 23.9, 25.1
H0, H1 = 19.8, 29.6                     # the glazed rooms' west and east walls


def curtain(side, h0, h1, across, levels, mat='silver', s0=0.0, s1=None):
    """A wall of glass in a grid of pale bars: each pane lit or dark on its own."""
    s1 = side.L if s1 is None else s1
    side.wall(h0, h1, 'steel', s0, s1)
    w, hs = (s1 - s0) / across, [h0 if h0 is not None else 0, *levels, h1]
    for lo, hi in zip(hs, hs[1:]):
        for i in range(across):
            side.quad(s0 + i * w + 0.05, s0 + (i + 1) * w - 0.05, lo + 0.06, hi - 0.06, 0.04, K.lit())
        if hi != h1:
            side.quad(s0, s1, hi - 0.09, hi + 0.09, 0.08, mat)
    for i in range(across + 1):
        c = min(max(s0 + i * w, s0 + 0.05), s1 - 0.05)
        side.quad(c - 0.05, c + 0.05, h0 if h0 is not None else 0, h1, 0.07, mat)


GF = 2.55                               # the ground under the hall is all but level
mid = [B.side((U1, 8.6), (H0, 8.6), 's'), B.side((H1, -8.6), (H1, 8.6), 'e'), B.side((U1, -8.6), (H0, -8.6), 'n')]
for s, n in zip(mid, (2, 8, 2)):
    s.wall(None, GF, 'stone')
    curtain(s, GF, SOFFIT, n, (7.0, 9.6, 12.2, 14.8, 17.4, 20.6))

B.side((U1 + 0.1, V0), (U1 + 0.1, 8.6), 'w').wall(TOP - 0.5, SOFFIT, 'screen_pale')      # over the brick block's roof


def rooms(v0, v1, out, end, top, terrace):
    """The rooms at one end, held up over the paving: from v0 by the hall to v1, facing `end`."""
    lo, hi = min(v0, v1), max(v0, v1)
    under = 7.0
    levels = [h for h in (9.6, 12.2, 14.8, 17.4, 20.6) if h < top - 1]
    curtain(B.side((H0, v1), (H1, v1), end), under, top, 5, levels)
    curtain(B.side((H0, lo), (H0, hi), 'w'), under, top, 5, levels)
    curtain(B.side((H1, lo), (H1, hi), 'e'), under, top, 5, levels)
    K.down([(*p, under) for p in B.ring(H0, H1, lo, hi)], 'soffit')
    for u in (H0, H1):
        for v, f in ((v1, end),):
            B.side((H0, v), (H1, v), f).band(under - 0.02, under + 0.45, 0.1, 'panel', ends=False)
    # The entrance beneath, set well back, and the square columns that hold the rooms up.
    door = B.side((H0, v0), (H1, v0), end)
    door.wall(None, GF, 'stone')
    curtain(door, GF, under, 5, ())
    door.quad(3.2, 6.6, GF, GF + 2.7, 0.12, 'silver')
    for d in (3.3, 4.95):
        door.quad(d, d + 1.55, GF + 0.08, GF + 2.6, 0.15, 'glass')
    door.band(under - 0.7, under - 0.6, 0.12, 'lamp', 1.0, door.L - 1.0, top=False)
    for u in (H0 + 1.0, H1 - 1.0):
        c = B.at(u, v1 - out * 1.2)
        K.box([(c[0] - 0.4, c[1] - 0.4), (c[0] + 0.4, c[1] - 0.4), (c[0] + 0.4, c[1] + 0.4), (c[0] - 0.4, c[1] + 0.4)], None, under, 'stone', top=False)
    if terrace:                         # the terrace on top, its glass rail, and the room set back behind it
        B.rect_roof(H0, H1, lo, hi, top, 'stone')
        back = v1 - out * 3.8
        for a, b, f in (((H0 + 0.05, v1 - out * 0.05), (H1 - 0.05, v1 - out * 0.05), end), ((H0 + 0.05, back), (H0 + 0.05, v1 - out * 0.05), 'w'), ((H1 - 0.05, back), (H1 - 0.05, v1 - out * 0.05), 'e')):
            r = B.side(a, b, f)
            for o in (0.0, -0.05):
                r.quad(0, r.L, top + 1.05, top + 1.12, o, 'silver')
            n = max(2, round(r.L / 1.9))
            for i in range(n + 1):
                c = min(max(r.L * i / n, 0.04), r.L - 0.04)
                r.quad(c - 0.035, c + 0.035, top, top + 1.08, 0.0, 'silver')
                K.poly([(*r.at(c - 0.035, -0.02), top), (*r.at(c + 0.035, -0.02), top), (*r.at(c + 0.035, -0.02), top + 1.08), (*r.at(c - 0.035, -0.02), top + 1.08)], 'silver', (-r.n.x, -r.n.y, 0))
        curtain(B.side((H0, back), (H1, back), end), top, SOFFIT, 5, (20.6,))
        curtain(B.side((H0, min(v0, back)), (H0, max(v0, back)), 'w'), top, SOFFIT, 4, (20.6,))
        curtain(B.side((H1, min(v0, back)), (H1, max(v0, back)), 'e'), top, SOFFIT, 4, (20.6,))


rooms(8.6, 21.8, 1, 's', 17.2, True)
rooms(-8.6, -18.8, -1, 'n', SOFFIT, False)

# The stair beside the brick, glass from the ground up on its west side with a grey metal end: the 2021 photos show the
# one to the south, and the 2010 photo the grey end of the one to the north.
STAIR, GLASSTOP = 17.2, 21.7
for v0, v1, end in ((V1 - 0.02, 13.8, 's'), (V0 + 0.02, -18.4, 'n')):
    lo, hi = min(v0, v1), max(v0, v1)
    s = B.side((STAIR, lo), (STAIR, hi), 'w')
    s.wall(None, GF, 'stone')
    s.wall(GF, GLASSTOP, 'steel')
    hs = [GF, 5.4, 8.5, 11.6, 14.7, 17.8, GLASSTOP]
    n = 5 if end == 's' else 3
    for lo_h, hi_h in zip(hs, hs[1:]):
        for i in range(n):
            s.quad(i * s.L / n + 0.05, (i + 1) * s.L / n - 0.05, lo_h + 0.12, hi_h - 0.12, 0.04, 'mint' if i else K.lit())
    e = B.side((STAIR, v1), (H0, v1), end)
    e.wall(None, GLASSTOP, 'screen_pale')
    B.side((H0, lo), (H0, hi), 'e').wall(None, 7.1, 'steel')
    B.rect_roof(STAIR, H0, lo, hi, GLASSTOP, 'steel')


def slab_edges(side, q):
    """The underside and the outer edges of a thin tilted brim whose top is q."""
    d = [(p[0], p[1], p[2] - 0.08) for p in q]
    K.down(d, 'mesh')
    for (i, j), out in (((2, 3), (side.n.x, side.n.y, 0)), ((3, 0), (-side.t.x, -side.t.y, 0)), ((1, 2), (side.t.x, side.t.y, 0))):
        K.poly([q[i], q[j], d[j], d[i]], 'panel', out)


# The great roof: thin edges, a dark underside, and a slatted silver brim along its west side.
ring = B.ring(R0, R1, S0, S1)
K.box(ring, SOFFIT + 0.35, RTOP, 'steel', top='roof')
K.flat(ring, SOFFIT, 'soffit', up=False)
for a, b, f in (((R0, S0), (R1, S0), 'n'), ((R0, S1), (R1, S1), 's'), ((R0, S0), (R0, S1), 'w'), ((R1, S0), (R1, S1), 'e')):
    s = B.side(a, b, f)
    s.wall(SOFFIT, SOFFIT + 0.35, 'soffit')
    s.band(RTOP - 0.45, RTOP + 0.05, 0.12, 'silver', ends=False)
s = B.side((R0, V1 + 0.4), (R0, S1 - 0.2), 'w')     # the brim, clear of the brick block's roof
low, high, wide = RTOP - 0.15, RTOP + 0.35, 1.9
q = [(*s.at(0, 0), low), (*s.at(s.L, 0), low), (*s.at(s.L, wide), high), (*s.at(0, wide), high)]
K.up(q, 'panel')
slab_edges(s, q)
for i in range(7):
    c = min(max(s.L * i / 6, 0.05), s.L - 0.05)
    K.down([(*s.at(c - 0.05, 0), low - 0.1), (*s.at(c + 0.05, 0), low - 0.1), (*s.at(c + 0.05, wide), high - 0.1), (*s.at(c - 0.05, wide), high - 0.1)], 'steel')
s = B.side((R1, S0), (R1, S1), 'e')
q = [(*s.at(0, 0), RTOP - 0.15), (*s.at(s.L, 0), RTOP - 0.15), (*s.at(s.L, 1.6), RTOP + 0.3), (*s.at(0, 1.6), RTOP + 0.3)]
K.up(q, 'panel')
slab_edges(s, q)
# The tall round columns.
for u, v in ((16.4, 9.0), (16.4, 18.9), (31.4, 23.6), (16.4, -19.8), (31.4, -20.2), (31.4, 1.0)):
    B.post(u, v, 0.42, None, 21.8, 'stone', 10)
    B.post(u, v, 0.24, 21.8, SOFFIT, 'steel', 6)
K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
