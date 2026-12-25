# Builds the Plant Biosciences Building (WSU's Plant Sciences Building, LMN Architects, 2020) for Pullman Live (decisions
# 0109 and 0239): its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground, with the survey's roof heights. Its look is from the
# architects' photos (2021) of the west end, the south side from the south-west and the north side, and WSU's of 2024;
# the aerial view gives the roofs and how far along the south side things stand:
#   - rosy brown brick, with upright strips of rougher bricks between the windows;
#   - a box two floors high held out over the lobby at the west end: dark navy panels and two rows of glass inside a pale
#     frame, crossed by eight upright silver fins, with braces behind the glass and a dark ceiling of slim lamps under it;
#   - a glass bay with a terrace on top, standing out from the south side above the ground;
#   - slim slits along the east half of the south side, past a notch with the metal plant room set back in it;
#   - three rows of seventeen windows along the lower north wing, with a white plant room and three silver flues in a rack.
#
# Estimates: the east end's windows and the roof's small units.
#
# usage: blender -b --python-exit-code 1 -P plant_biosciences.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Plant Biosciences Building" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/plant_biosciences.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, pipe  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('plant_biosciences', GROUND, (1507.13, -139.97), {
    'brick': ('brick', (0.4, 0.195, 0.165)),
    'rough': ('brick', (0.32, 0.15, 0.125)),
    'concrete': ('trim', (0.6, 0.59, 0.55)),
    'silver': ('trim', (0.72, 0.74, 0.75)),
    'fin': ('trim', (0.58, 0.6, 0.62)),
    'navy': ('trim', (0.035, 0.045, 0.085)),
    'soffit': ('trim', (0.07, 0.07, 0.08)),
    'brace': ('trim', (0.74, 0.78, 0.78)),
    'panel': ('siding', (0.68, 0.7, 0.71)),
    'roof': ('flat_roof', (0.8, 0.81, 0.8)),
    'wood': ('trim', (0.5, 0.36, 0.22)),
    'leaf': ('trim', (0.24, 0.36, 0.12)),
    'recess': ('trim', (0.09, 0.09, 0.1)),
    'slat': ('trim', (0.5, 0.52, 0.53)),
    'glass': ('glass', (0.11, 0.19, 0.2)),
    'glass_dark': ('glass', (0.05, 0.09, 0.1)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}, seed=37, seams=('panel',), high=13.0, low=0.72)
B = Block(K, (1507.13, -139.97), 0.0)   # u east, v south, from the outline's centre

W, E, N, S, WN = -39.68, 57.1, 0.35, 13.55, -14.15     # the west and east ends, the bar's north and south, the wing's north
TOP, WING = 20.4, 15.9                  # the roofs' edges
UNDER = 8.6                             # the box's underside
LOBBY = -27.0                           # the brick comes down to the ground from here on
NOTCH = (2.4, 13.6)                     # the plant room's notch in the bar
HE = 50.6                               # the high roof's east end
ROWS = (10.7, 15.45)                    # the upper windows' sills
TALL = 2.8


def window(side, s, h, w, tall=TALL, cols=2):
    """A window: a pale metal frame round tall panes."""
    side.quad(s - w / 2, s + w / 2, h, h + tall, 0.03, 'silver')
    p = (w - 0.08) / cols
    for i in range(cols):
        side.quad(s - w / 2 + 0.08 + i * p, s - w / 2 + (i + 1) * p, h + 0.08, h + tall - 0.08, 0.06, K.lit())


def rough(side, s, w, h0, h1):
    """A strip of rougher bricks."""
    side.quad(s - w / 2, s + w / 2, h0, h1, 0.02, 'rough')


def clear(side, s, h):
    """Whether a sill at h stands clear of the ground there."""
    return h > K.ground(*side.at(s, 0.6)) + 0.35


def curtain(side, h0, h1, across, levels, s0=0.0, s1=None):
    """A wall of glass in a grid of silver bars."""
    s1 = side.L if s1 is None else s1
    side.quad(s0, s1, h0, h1, 0.0, 'silver')
    w, hs = (s1 - s0) / across, [h0, *levels, h1]
    for lo, hi in zip(hs, hs[1:]):
        for i in range(across):
            side.quad(s0 + i * w + 0.05, s0 + (i + 1) * w - 0.05, lo + 0.06, hi - 0.06, 0.03, K.lit())


# ---- the box at the west end, and the bar behind it ------------------------------------------------------
south = B.side((W, S), (NOTCH[0], S), 's')
south.wall(UNDER, TOP, 'brick', 0.0, LOBBY - W)
south.wall(None, TOP, 'brick', LOBBY - W)
coping(south, TOP, 'silver', thick=0.15)
north = B.side((W, N), (1.4, N), 'n')
north.wall(UNDER, TOP, 'brick', 0.0, LOBBY - W)
north.wall(None, TOP, 'brick', LOBBY - W)
coping(north, TOP, 'silver', thick=0.15)
big, slim = [-36.4, -33.4, -30.4, -27.3], [-13.0, -9.75, -6.5, -3.25, 0.0]
for h in ROWS:
    for u in big:
        window(south, u - W, h, 1.8)
        window(north, u - W, h, 1.8)
    window(south, -23.9 - W, h, 1.2, cols=1)
    for u in slim:
        window(south, u - W, h, 0.95, cols=1)
for u in slim:
    for h, tall in ((6.1, 2.6), (2.4, 1.7)):
        if clear(south, u - W, h):
            window(south, u - W, h, 0.95, tall, 1)
window(south, -23.9 - W, 6.1, 1.2, 2.6, 1)
for u in (-34.9, -31.9, -28.85, -25.6, -11.4, -8.1, -4.9, -1.6):
    rough(south, u - W, 0.75, UNDER + 0.2 if u < LOBBY else 1.9, TOP - 0.4)
for u in (-20.0, -16.0, -12.0):
    for h in (6.1, *ROWS):
        window(north, u - W, h, 2.1)

# The box's end: a pale frame, dark panels, two rows of glass, and the fins.
west = B.side((W, N), (W, S), 'w')
west.wall(UNDER, TOP, 'navy')
for h, tall in ((10.65, 2.8), (15.5, 2.95)):
    west.quad(0.3, west.L - 0.3, h, h + tall, 0.03, 'silver')
    for i in range(9):
        a, b = max(0.34, -0.55 + i * 1.56), min(west.L - 0.34, 1.01 + i * 1.56)
        west.quad(a + 0.03, b - 0.03, h + 0.06, h + tall - 0.06, 0.05, K.lit())
for h, spots in ((10.65, ((4.4, 6.0), (9.0, 7.4))), (15.5, ((1.2, 2.8), (12.0, 10.4)))):
    for a, b in spots:                  # the braces behind the glass
        p, q = west.at(a, 0.08), west.at(b, 0.08)
        K.poly([(*p, h + 2.75), (*west.at(a + 0.3, 0.08), h + 2.75), (*west.at(b + 0.3, 0.08), h + 0.06), (*q, h + 0.06)], 'brace', (west.n.x, west.n.y, 0))
for s in (0.0, west.L - 0.28):
    west.band(UNDER - 0.05, TOP + 0.3, 0.3, 'concrete', s, s + 0.28)
west.band(TOP - 0.05, TOP + 0.12, 0.12, 'silver')
for i in range(8):
    s = 1.03 + i * 1.56
    west.band(UNDER + 0.15, TOP + 0.4, 0.7, 'fin', s - 0.05, s + 0.05)
B.side((W + 0.3, N), (W + 0.3, S), 'e').wall(TOP - 0.45, TOP + 0.1, 'silver')

# The dark ceiling under it with its slim lamps, the lobby's glass, and the terrace of benches before it.
K.down([(*p, UNDER) for p in B.ring(W, LOBBY, N, S)], 'soffit')
for i in range(9):
    u, v = -38.0 + (i % 3) * 3.6 + (i // 3) * 0.6, 2.4 + (i // 3) * 4.3
    K.down([(*p, UNDER - 0.03) for p in B.ring(u - 0.75, u + 0.75, v - 0.07, v + 0.07)], 'lamp')
GLASS_W = -30.6
g = min(K.ground(*B.at(GLASS_W, v)) for v in (1, 7, 12))
for side, n in ((B.side((GLASS_W, N), (GLASS_W, S - 0.5), 'w'), 8), (B.side((GLASS_W, S - 0.5), (LOBBY, S - 0.5), 's'), 3), (B.side((GLASS_W, N), (LOBBY, N), 'n'), 3)):
    side.wall(None, g + 0.15, 'concrete')
    curtain(side, g + 0.15, UNDER, n, (g + 2.7, g + 4.4, g + 6.2))
door = B.side((GLASS_W, N), (GLASS_W, S - 0.5), 'w')
door.quad(1.6, 3.7, g + 0.15, g + 2.55, 0.06, 'navy')
for a in (1.7, 2.68):
    door.quad(a, a + 0.92, g + 0.2, g + 2.45, 0.09, 'glass')
door.quad(4.6, 6.0, g + 0.15, UNDER, 0.08, 'navy')      # the dark pier between its panes
B.side((LOBBY, S - 0.5), (LOBBY, S), 'w').wall(None, UNDER, 'brick')
B.post(-35.6, 1.6, 0.36, None, UNDER, 'concrete', 8)
for ring in ([(-39.4, -1.0), (-36.9, -2.7), (-36.2, -0.6), (-38.9, 3.0)], [(-39.3, 5.0), (-37.0, 4.7), (-36.6, 8.6), (-38.5, 10.8)], [(-33.6, 5.2), (-31.4, 5.2), (-31.0, 11.0), (-33.4, 12.4)]):
    pts = [B.at(*p) for p in ring]
    base = max(K.ground(*p) for p in pts)
    K.box(pts, None, base + 0.42, 'soffit', top='wood')
pts = [B.at(*p) for p in ((-47.2, 9.0), (-42.7, 6.0), (-41.1, 10.4), (-42.7, 12.6), (-47.6, 11.6))]
base = max(K.ground(*p) for p in pts)
K.box(pts, None, base + 0.45, 'soffit', top='leaf')      # the planted one
for u, v in ((-45.4, 10.0), (-44.0, 9.0), (-43.0, 10.6)):
    K.ball(*B.at(u, v), base + 0.5, 0.45, 'leaf', segs=6, rings=3, squash=0.7)

# ---- the glass bay on the south side, with its terrace -----------------------------------------------------
B0, B1, OUT, LOW, HIGH = -22.0, -14.6, 2.2, 5.3, 14.6
for side, n in ((B.side((B0, S + OUT), (B1, S + OUT), 's'), 5), (B.side((B0, S), (B0, S + OUT), 'w'), 2), (B.side((B1, S), (B1, S + OUT), 'e'), 2)):
    curtain(side, LOW + 0.3, HIGH - 0.2, n, (7.6, 10.0, 12.3))
    side.band(LOW, LOW + 0.3, 0.06, 'silver', ends=False)
    side.band(HIGH - 0.2, HIGH, 0.06, 'silver', ends=False)
    side.quad(0, side.L, HIGH + 1.0, HIGH + 1.08, 0.0, 'silver')
    for i in range(n + 1):
        c = min(max(side.L * i / n, 0.04), side.L - 0.04)
        side.quad(c - 0.03, c + 0.03, HIGH, HIGH + 1.05, 0.0, 'silver')
B.rect_roof(B0, B1, S, S + OUT, HIGH, 'concrete')
K.down([(*p, LOW) for p in B.ring(B0, B1, S, S + OUT)], 'soffit')
curtain(south, HIGH + 0.05, 18.35, 4, (17.0,), B0 - W, B1 - W - 0.9)
bed = B.side((-20.6, S + 1.5), (-9.0, S + 1.5), 's')    # the long planter by the walk
g = max(K.ground(*bed.at(s)) for s in (0, bed.L / 2, bed.L))
K.box(B.ring(-20.6, -9.0, S, S + 1.5), None, g + 0.5, 'concrete', top='leaf')
for i in range(6):
    K.ball(*B.at(-19.6 + i * 1.75, S + 0.75), g + 0.55, 0.5, 'leaf', segs=6, rings=3, squash=0.8)

# ---- the east half: the notch with its metal plant room, and the slits ---------------------------------------
low = B.side((NOTCH[0], S), (NOTCH[1], S), 's')
low.wall(None, 10.2, 'brick')
coping(low, 10.2, 'silver', thick=0.12)
B.rect_roof(*NOTCH, S - 3.2, S, 9.9, 'roof')
B.side((NOTCH[0], S - 3.2), (NOTCH[1], S - 3.2), 's').wall(9.7, TOP - 0.6, 'panel')
B.side((NOTCH[0], S - 3.2), (NOTCH[0], S), 'e').wall(9.7, TOP, 'brick')
B.side((NOTCH[1], S - 3.2), (NOTCH[1], S), 'w').wall(9.7, TOP, 'brick')
east = B.side((NOTCH[1], S), (HE, S), 's')
east.wall(None, TOP, 'brick')
coping(east, TOP, 'silver', thick=0.15)
for i in range(11):                     # the slits
    s = 16.25 + i * 3.25 - NOTCH[1]
    rough(east, s - 1.62, 0.8, 2.0 if i < 5 else 3.4, TOP - 0.4)
    for h, tall in ((15.45, TALL), (10.7, TALL), (6.1, 2.6)):
        if clear(east, s, h):
            window(east, s, h, 0.55, tall, 1)
for u in (6.5, 9.75):
    for h in (6.1, 2.6):
        window(low, u - NOTCH[0], h, 0.55, 2.4, 1)
end = {'e': B.side((E, N), (E, S), 'e'), 's': B.side((HE, S), (E, S), 's')}      # the lower east end
for f, spots in (('s', (1.9, 4.9)), ('e', (3.6, 6.6, 9.6))):
    end[f].wall(None, WING, 'brick')
    coping(end[f], WING, 'silver', thick=0.15)
    for s in spots:
        for h in (6.15, 11.05):
            window(end[f], s, h, 1.8)
B.side((HE, N), (HE, S), 'e').wall(WING - 0.5, TOP, 'brick')
coping(B.side((HE, N), (HE, S), 'e'), TOP, 'silver', thick=0.15)
B.side((1.4, N), (HE, N), 'n').wall(WING - 0.5, TOP, 'brick')
coping(B.side((1.4, N), (HE, N), 'n'), TOP, 'silver', thick=0.15)
B.roof([(W + 0.3, N), (HE, N), (HE, S), (NOTCH[1], S), (NOTCH[1], S - 3.2), (NOTCH[0], S - 3.2), (NOTCH[0], S), (W + 0.3, S)], TOP - 0.4, 'roof')
B.rect_roof(HE, E, N, S, WING - 0.4, 'roof')

# ---- the lower north wing ------------------------------------------------------------------------------------
wing = {f: B.side(a, b, f) for f, a, b in (('n', (1.4, WN), (E, WN)), ('w', (1.4, WN), (1.4, N)), ('e', (E, WN), (E, N)))}
for f, s in wing.items():
    s.wall(None, WING, 'brick')
    coping(s, WING, 'silver', thick=0.15)
B.rect_roof(1.4, E, WN, N, WING - 0.4, 'roof')
n = wing['n']
for i in range(17):
    s = 2.07 + i * 3.219
    for h in (1.35, 6.15, 11.05):
        if h > 2 or i < 12:
            window(n, s, h, 1.85 if i in (0, 16) else 2.15)
    if i:
        rough(n, s - 1.61, 0.7, 1.2 if i < 12 else 3.2, WING - 0.35)
louvre(n, 42.4, 44.7, 3.9, 4.6, gap=0.24)
for h in (1.35, 6.15, 11.05):           # wide windows where it joins the older hall
    window(north, -0.7 - W, h, 3.5, 2.2, 4)
for s in (4.0, 9.6):
    for h in (6.15, 11.05):
        window(wing['e'], s, h, 2.15)

# ---- on the roofs: the plant room, and three silver flues in their rack ----------------------------------------
u0, u1, v0, v1 = 9.4, 23.4, -7.6, N + 0.1      # it runs into the high roof
K.box(B.ring(u0, u1, v0, v1), WING - 0.5, TOP - 0.3, 'panel', top='roof')
for a, b, f in (((u0, v0), (u1, v0), 'n'), ((u0, v0), (u0, v1), 'w'), ((u1, v0), (u1, v1), 'e')):
    B.side(a, b, f).band(TOP - 0.45, TOP - 0.25, 0.06, 'silver', ends=False)
for u in (31.4, 33.4, 35.3):
    B.post(u, -8.6, 0.52, WING - 0.5, 18.2, 'silver', 8)
    pipe(B, u, -8.6, 0.4, 18.2, 23.2, 'silver', 8)
for h in (17.6, 19.6):
    for v in (-9.7, -7.6):
        K.bar((*B.at(29.2, v), h), (*B.at(37.4, v), h), 0.22, 0.22, 'silver')
for u in (29.2, 37.4):
    for v in (-9.7, -7.6):
        B.post(u, v, 0.13, WING - 0.5, 19.7, 'silver', 4)
for u, v, w, d in ((-14.0, 7.0, 6.0, 4.0), (14.0, 6.0, 5.0, 4.0), (44.0, 7.0, 6.0, 5.0)):
    B.unit(u, v, w, d, TOP - 0.5, TOP + 1.3, 'panel')
K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
