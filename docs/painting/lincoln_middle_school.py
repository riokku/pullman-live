# Builds Lincoln Middle School, 315 SE Crestview Street, for Pullman Live (decision 0216), matched to
# its architects' photographs of the entrance and the classroom wing, the school district's floor and
# site plans, and aerial photos.
#
# From the photos and plans:
#   - cream split-face block with taller block piers, dark green corrugated panels over the windows,
#     green eaves, and long brown-grey standing-seam roofs that step up to the gym's ridge;
#   - the west entrance: a raised green canopy, LINCOLN MIDDLE SCHOOL on a grey panel over two pairs of
#     glass doors, ADMIN down the block beside them, and the blue message board on the wall;
#   - the classroom wing to the south-west (2021), its two slopes a little apart at the ridge, with green
#     panels in its west gable; and the white flat roof over the commons and science rooms.
# Estimated: every height (scaled off the photos against the doors), and the windows on the sides no
# photo shows (south, east and north), which repeat the pattern of the sides that one does.
#
# The building stands square to the map, so u is the map's x and v is minus its z.
#
# usage: blender -b --python-exit-code 1 -P lincoln_middle_school.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -88.05,1379.72 --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/lincoln_middle_school.glb
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint_kit import Ground, Kit, Side, arguments

GROUND, OUT_BLEND, OUT_GLB = arguments()
bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {
    'block': ('stone', (0.8, 0.69, 0.5), 0.5),             # cream split-face block
    'pier': ('stone', (0.92, 0.83, 0.65), 0.5),            # the paler, smoother piers
    'sill': ('trim', (0.74, 0.68, 0.56)),
    'green': ('siding', (0.03, 0.135, 0.085)),        # corrugated panels under the eaves
    'eave': ('trim', (0.03, 0.17, 0.11)),             # fascias, gutters and the canopy
    'soffit': ('trim', (0.04, 0.2, 0.13)),
    'roof': ('siding', (0.36, 0.325, 0.29), 'turn'),  # standing-seam roofs
    'rib': ('trim', (0.25, 0.225, 0.2)),
    'flat': ('flat_roof', (0.8, 0.8, 0.78)),          # the white roof over the commons
    'cap': ('trim', (0.5, 0.49, 0.46)),
    'kit': ('iron', (0.5, 0.5, 0.48)),
    'fan': ('trim', (0.1, 0.1, 0.1)),
    'frame': ('trim', (0.33, 0.29, 0.25)),            # the windows' taupe frames
    'silver': ('trim', (0.5, 0.49, 0.46)),            # the entrance's grey frame and panel
    'door': ('trim', (0.1, 0.2, 0.15)),
    'rollup': ('trim', (0.6, 0.57, 0.5)),
    'seam': ('trim', (0.35, 0.33, 0.3)),
    'board': ('trim', (0.02, 0.06, 0.4)),
    'paper': ('lamp', (0.85, 0.87, 0.86)),
    'ink': ('trim', (0.03, 0.03, 0.04)),
    'letters': ('lamp', (0.93, 0.94, 0.95)),
    'grey_letters': ('trim', (0.3, 0.33, 0.38)),
    'strip': ('lamp', (1.0, 0.9, 0.7)),
    'glass': ('glass', (0.06, 0.13, 0.17)),
    'glass_dark': ('glass', (0.035, 0.075, 0.1)),
}

K = Kit('lincoln_middle_school', MATS, Ground(GROUND), origin=(88.05, 1379.72), foot=-2.8, dark_share=0.45)
FL = 2.95                                    # the one floor, level with the plaza at the entrance
HEAD = FL + 2.75                             # where the block stops and the green panels start
OVER, THICK = 0.8, 0.32                      # the eaves' overhang and depth
RIDGE_X, RIDGE, SLOPE = -91.5, FL + 10.4, 0.197


def gym(x):
    """The gym roof's height, which every roof beside it follows a step or two lower."""
    return RIDGE - abs(x - RIDGE_X) * SLOPE


def side(x0, z0, x1, z1):
    return Side((x0, -z0), (x1, -z1))


def wall_top(s, h):
    return h(s.a.x, -s.a.y) - 0.05, h(s.b.x, -s.b.y) - 0.05


def upper(s, h, z0, mat='green'):
    """The part of a wall over a level line, up to the roof."""
    K.wall(s.a, s.b, z0, wall_top(s, h), mat)


def roof(outline, h, ribs=None, drop=0.0, step=1.9, bare=()):
    """A metal roof over an outline (x, z pairs, anticlockwise from above), with its green edge and its seams.
    `ribs` is 'x' or 'z', the way the slope runs; `bare` lists the edges that meet something higher."""
    pts = [(x, -z) for x, z in outline]
    K.flat(pts, lambda u, v: h(u, -v) + THICK, 'roof')
    for i, (a, b) in enumerate(zip(pts, pts[1:] + pts[:1])):
        if i in bare: continue
        za, zb = h(a[0], -a[1]), h(b[0], -b[1])
        K.wall(a, b, (za - 0.12, zb - 0.12), (za + THICK, zb + THICK), 'eave')
        s = Side(a, b)
        c, d = s.at(0, -OVER), s.at(s.L, -OVER)      # the eave's underside
        K.quad((*c, h(c.x, -c.y) - 0.1), (*d, h(d.x, -d.y) - 0.1), (*b, zb - 0.12), (*a, za - 0.12), 'soffit')
    if ribs:
        xs, zs = [p[0] for p in outline], [p[1] for p in outline]
        lo, hi = (min(zs), max(zs)) if ribs == 'x' else (min(xs), max(xs))
        n = int((hi - lo) / step)
        for k in range(1, n):
            at = lo + (hi - lo) * k / n
            hits = []
            for (x0, z0), (x1, z1) in zip(outline, outline[1:] + outline[:1]):
                p, q, r, t = (z0, z1, x0, x1) if ribs == 'x' else (x0, x1, z0, z1)
                if (p < at) != (q < at): hits.append(r + (t - r) * (at - p) / (q - p))
            for a, b in zip(sorted(hits)[::2], sorted(hits)[1::2]):
                w, up = 0.06, THICK + 0.07
                if ribs == 'x': K.quad((a, -at - w, h(a, at) + up), (b, -at - w, h(b, at) + up), (b, -at + w, h(b, at) + up), (a, -at + w, h(a, at) + up), 'rib')
                else: K.quad((at - w, -b, h(at, b) + up), (at + w, -b, h(at, b) + up), (at + w, -a, h(at, a) + up), (at - w, -a, h(at, a) + up), 'rib')


WIDE, SLIM = 2.0, 0.62


def windows(s, h, groups, pipes=(), foot=None):
    """A classroom wall: groups of one wide window and two slim ones under green panels, with block piers between.
    `groups` are (start, turned): where along the wall one starts, and whether its slim windows come first."""
    lo, hi = FL + 0.95, FL + 2.5
    spots = []
    for at, turned in groups:
        order = [(0.3, SLIM), (1.35, SLIM), (2.6, WIDE)] if turned else [(0.0, WIDE), (2.65, SLIM), (3.7, SLIM)]
        spots += [(at + p, w) for p, w in order]
    K.holed(s, foot if foot is not None else K.foot, HEAD, [(p, p + w, lo, hi) for p, w in spots], 'block')
    upper(s, h, HEAD)
    for p, w in spots:
        K.glazing(s, p, p + w, lo, hi, [0.5, 1.5] if w == WIDE else 1, [lo + 0.45] if w == WIDE else [], deep=0.15, bar=0.08, glass=None if w == WIDE else 'glass')
    for at, _ in groups: K.panel(s, at - 0.15, at + 4.75, lo - 0.14, lo - 0.01, 'sill', out=0.08, skip='LRB')
    edges = [0.0] + [e for at, _ in groups for e in (at - 0.35, at + 4.95)] + [s.L]
    za, zb = wall_top(s, h)
    for a, b in zip(edges[::2], edges[1::2]):
        if b - a < 0.5: continue
        top = min(za + (zb - za) * a / s.L, za + (zb - za) * b / s.L)
        K.panel(s, a, b, foot if foot is not None else K.foot, top - 0.05, 'pier', out=0.14, skip='BT')
    for p in pipes: K.panel(s, p - 0.07, p + 0.07, FL - 0.1, wall_top(s, h)[0], 'eave', out=0.3, back=0.14, skip='BT')


def evenly(long, n, margin=0.9):
    """Where n window groups start along a wall, every second one turned round."""
    room = (long - margin * 2) / n
    return [(margin + room * k + (room - 4.6) / 2, k % 2 == 1) for k in range(n)]


# ---- 1. the south-west classroom wing: two slopes, the north one a little higher at the ridge -----------
WEST, EAST, NORTH, SOUTH, MIDZ = -170.0, -123.3, 1455.6, 1481.2, 1467.2
north_slope = lambda x, z: FL + 3.45 + (z - NORTH) * 0.275
south_slope = lambda x, z: FL + 3.45 + (SOUTH - z) * 0.186
roof([(WEST - 0.9, MIDZ), (EAST, MIDZ), (EAST, NORTH - OVER), (WEST - 0.9, NORTH - OVER)], north_slope, 'z', bare=(1,))
s = side(EAST + 1, NORTH, WEST, NORTH)
windows(s, north_slope, [(7.4, False), (13.6, True), (23.0, False), (29.4, True), (39.6, True)], pipes=(12.9, 28.6, 45.0))
W_N, W_S = side(WEST, NORTH, WEST, MIDZ), side(WEST + 2.0, MIDZ, WEST + 2.0, MIDZ + 2.6)
for s, h in ((W_N, north_slope), (side(WEST, MIDZ + 2.6, WEST, SOUTH), south_slope)):
    K.wall(s.a, s.b, K.foot, HEAD, 'pier')
    upper(s, h, HEAD)
    for k in range(1, 6):                    # the upright trims between the gable's green panels
        p = s.L * k / 6
        z = h(0, -s.at(p).y) - 0.1
        K.on(s, p - 0.05, p + 0.05, HEAD, z, 'eave', out=0.05)
# the recess between them, with the wing's west door under a small canopy
K.holed(W_S, K.foot, HEAD, [(0.4, 2.2, FL, FL + 2.3)], 'block')
upper(W_S, south_slope, HEAD)
K.glazing(W_S, 0.4, 2.2, FL, FL + 2.3, 2, [FL + 1.0], glass='glass')
K.wall((WEST, -MIDZ), (WEST + 2.0, -MIDZ), K.foot, north_slope(0, MIDZ), 'pier')
K.wall((WEST + 2.0, -MIDZ - 2.6), (WEST, -MIDZ - 2.6), K.foot, south_slope(0, MIDZ + 2.6), 'pier')
K.box(WEST - 0.8, WEST + 2.0, -MIDZ - 2.6, -MIDZ, FL + 2.75, FL + 2.95, 'eave')
K.box(WEST, WEST + 2.0, -MIDZ - 2.6, -MIDZ, K.foot, FL, 'sill')
K.wall((EAST, -MIDZ), (WEST, -MIDZ), south_slope(0, MIDZ), north_slope(0, MIDZ), 'green')   # (hidden from most sides)
K.wall((WEST - 0.9, -MIDZ), (EAST, -MIDZ), south_slope(0, MIDZ), north_slope(0, MIDZ) + THICK, 'green')
SE = -72.0                                   # the south slope runs on past the gym to here
roof([(WEST - 0.9, SOUTH + OVER), (SE, SOUTH + OVER), (SE, 1469.0), (EAST, 1469.0), (EAST, MIDZ), (WEST - 0.9, MIDZ)], south_slope, 'z', bare=(1, 2, 3, 4))
s = side(WEST, SOUTH, SE, SOUTH)
windows(s, south_slope, evenly(s.L, 11), pipes=(18.2, 45.0, 71.5))

# ---- 2. the gym and the classroom strips stepping down beside it ----------------------------------------
north_end, south_end = 1405.6, 1469.0
gym_h = lambda x, z: gym(x)
strip1, strip2 = (lambda x, z: gym(x) - 0.5), (lambda x, z: gym(x) - 0.92)
roof([(-107.0, south_end), (RIDGE_X, south_end), (RIDGE_X, north_end), (-107.0, north_end)], gym_h, 'x', bare=(1,))
roof([(RIDGE_X, south_end), (SE, south_end), (SE, SOUTH + 0.4), (-55.0, SOUTH + 0.4), (-55.0, 1418.6), (-72.0, 1418.6), (-72.0, north_end), (RIDGE_X, north_end)], gym_h, 'x', bare=(7,))
roof([(-117.0, 1435.2), (-107.0, 1435.2), (-107.0, 1425.2), (-117.0, 1425.2)], gym_h, 'x', bare=(1,))
roof([(-113.4, south_end), (-107.0, south_end), (-107.0, 1435.2), (-113.4, 1435.2)], strip1, 'x', bare=(0, 1, 2))
roof([(-113.4, 1425.2), (-107.0, 1425.2), (-107.0, 1408.4), (-113.4, 1408.4)], strip1, 'x', bare=(0, 1))
roof([(-123.4, south_end), (-113.4, south_end), (-113.4, 1435.2), (-117.0, 1435.2), (-117.0, 1425.2), (-113.4, 1425.2), (-113.4, 1418.4), (-123.4, 1418.4)], strip2, 'x', bare=(0, 1, 2, 3, 4, 5))
K.wall((-123.3, -MIDZ), (-123.3, -NORTH), FL + 2.6, (north_slope(0, MIDZ) + THICK, north_slope(0, NORTH)), 'green')   # where the wing meets them
K.wall((-107.0, -1469.0), (-123.4, -1469.0), (strip1(-107.0, 0) - 0.8, strip2(-123.4, 0) - 0.3), south_slope(0, 1469.0) + THICK, 'green')
K.wall((-113.4, -1469.0), (-107.0, -1469.0), south_slope(0, 1469.0), (strip1(-113.4, 0) + THICK, strip1(-107.0, 0) + THICK), 'green')
K.wall((SE, -1469.0), (SE, -SOUTH - 0.4), (south_slope(0, 1469.0), FL + 3.2), gym(SE) + THICK, 'green')
for x, z0, z1, lo, hi in ((-107.0, north_end, south_end, strip1, gym_h), (-113.4, 1408.4, south_end, strip2, strip1), (-117.0, 1425.2, 1435.2, strip2, gym_h)):
    K.wall((x, -z0), (x, -z1), lo(x, 0) - 0.3, hi(x, 0), 'green')      # the steps between the roofs
for z, h, x0, x1, turned in ((1425.2, gym_h, -117.0, -107.0, True), (1435.2, gym_h, -117.0, -107.0, False), (1408.4, strip1, -113.4, -107.0, True), (1418.4, strip2, -123.4, -113.4, True)):
    a, b = (x0, -z), (x1, -z)
    za, zb = h(x0, z), h(x1, z)
    if turned: K.wall(b, a, (zb - 1.6, za - 1.6), (zb, za), 'green')
    else: K.wall(a, b, (za - 1.6, zb - 1.6), (za, zb), 'green')
for z, turned in ((north_end + OVER, True), (south_end - 0.05, False)):  # the gym's two gables
    pts = [(-107.0, -z, FL + 5.0), (-72.4, -z, FL + 5.0), (-72.4, -z, gym(-72.4)), (RIDGE_X, -z, RIDGE), (-107.0, -z, gym(-107.0))]
    K.poly(list(reversed(pts)) if turned else pts, 'green')
    g = Side((-85.0, -z), (-98.0, -z)) if turned else Side((-98.0, -z), (-85.0, -z))
    K.on(g, 5.3, 7.7, FL + 7.0, FL + 9.0, 'eave', out=0.05)
s = side(-122.6, 1418.9, -122.6, 1456.0)
windows(s, strip2, evenly(s.L, 5), pipes=(7.9, 22.4, 36.6))
s = side(-55.8, SOUTH, -55.8, 1419.0)
windows(s, gym_h, evenly(s.L, 8), pipes=(15.5, 31.0, 46.5))
s = side(SE, SOUTH, -55.8, SOUTH)
K.wall(s.a, s.b, K.foot, HEAD, 'pier')
upper(s, gym_h, HEAD)

# ---- 3. the west side by the entrance -------------------------------------------------------------------
offices = lambda x, z: FL + 3.4 + (x + 121.6) * 0.187
roof([(-121.7, 1418.4), (-104.6, 1418.4), (-104.6, 1374.6), (-116.6, 1374.6), (-116.6, 1381.6), (-121.7, 1381.6)], offices, 'x', bare=(0, 1, 2, 3))
s = side(-120.9, 1381.6, -120.9, 1418.6)
windows(s, offices, [(7.4, False), (16.0, True), (24.4, False), (31.4, True)], pipes=(1.0, 14.0, 22.9))
admin = lambda x, z: FL + 3.45 + (x + 126.6) * 0.145
roof([(-126.6, 1349.0), (-126.6, 1360.2), (-124.0, 1374.6), (-104.6, 1374.6), (-104.6, 1349.0)], admin, 'x', bare=(2, 3))
s = side(-125.8, 1349.8, -125.8, 1360.2)
windows(s, admin, [(2.8, False)])
s = side(-125.8, 1360.2, -123.3, 1374.4)
windows(s, admin, [(1.0, True), (8.2, False)])
s = side(-104.6, 1349.8, -125.8, 1349.8)
K.wall(s.a, s.b, K.foot, HEAD, 'pier')
upper(s, admin, HEAD)
K.wall((-123.3, -1374.4), (-121.2, -1374.4), K.foot, FL + 4.4, 'block')

# the entrance, seen from the lot: s runs from north (left) to south
IN = side(-121.2, 1374.4, -121.2, 1381.8)
D0, D1, S1 = 1.6, 5.45, 6.4
K.holed(IN, K.foot, FL + 4.6, [(D0, S1, FL, FL + 2.6), (D0 + 0.08, D1 - 0.08, FL + 3.24, FL + 3.66)], 'green')
K.panel(IN, 0, D0 - 0.05, K.foot, FL + 2.55, 'pier', out=0.18, skip='B')
K.panel(IN, S1 + 0.05, IN.L, K.foot, FL + 2.3, 'block', out=0.1, skip='B')
K.glazing(IN, D0, S1, FL + 2.12, FL + 2.6, [1.84, 2.1, 3.85], [], 'silver', reveal='silver', glass='glass')
K.glazing(IN, D0 + 3.85, S1, FL, FL + 2.12, 1, [FL + 0.8], 'silver', reveal='silver', glass='glass')
K.glazing(IN, D0 + 1.84, D0 + 2.1, FL, FL + 2.12, 1, [], 'silver', reveal='silver', glass='glass')
K.on(IN, D0, D0 + 3.85, FL, FL + 2.12, 'silver', out=-0.13)
for d in (0.0, 0.92, 2.1, 2.97):              # the four door leaves, each with its bar
    a, b = D0 + d, D0 + d + 0.9
    K.on(IN, a, b, FL, FL + 2.12, 'silver', out=-0.1)
    K.on(IN, a + 0.14, b - 0.14, FL + 0.28, FL + 1.98, 'glass', out=-0.08)
    K.on(IN, a + 0.02, a + 0.04, FL, FL + 2.12, 'frame', out=-0.07)
    K.on(IN, a + 0.14, b - 0.14, FL + 0.95, FL + 1.0, 'letters', out=-0.06)
K.glazing(IN, D0 + 0.08, D1 - 0.08, FL + 3.24, FL + 3.66, 2, [], 'silver', reveal='silver', glass='glass')
K.panel(IN, D0, D1, FL + 2.6, FL + 3.24, 'silver', out=0.06)
K.letters(IN, (D0 + D1) / 2, 0.09, FL + 2.92, 'LINCOLN MIDDLE SCHOOL', 0.3, 'letters', width=3.45)
for k, ch in enumerate('ADMIN'): K.letters(IN, 1.2, 0.2, FL + 2.0 - k * 0.23, ch, 0.18, 'grey_letters')
for x0, x1, z0, z1, lo, hi, m in ((-124.6, -116.8, 1374.9, 1381.5, 4.3, 4.85, 'eave'), (-123.9, -121.2, 1375.6, 1380.8, 3.95, 4.3, 'soffit')):   # the raised canopy
    K.box(x0, x1, -z1, -z0, FL + lo, FL + hi, m, skip='', top='flat')
K.box(-123.0, -122.8, -1379.6, -1376.8, FL + 3.89, FL + 3.95, 'strip', skip='')
K.box(-121.2, -116.6, -1381.6, -1374.6, FL + 3.0, FL + 4.6, 'green', skip='BW', top='flat')
BOARD = side(-120.9, 1381.6, -120.9, 1418.6)                              # the message board
K.panel(BOARD, 2.2, 4.9, FL + 1.05, FL + 2.85, 'board', out=0.4, back=0.14)
K.on(BOARD, 2.3, 4.8, FL + 1.13, FL + 2.12, 'paper', out=0.42)
K.letters(BOARD, 3.65, 0.42, FL + 2.6, 'LINCOLN', 0.28, 'letters', width=1.9)
K.letters(BOARD, 3.65, 0.42, FL + 2.3, 'MIDDLE SCHOOL', 0.17, 'letters', width=1.9)
K.letters(BOARD, 3.55, 0.44, FL + 1.75, 'WELCOME', 0.2, 'ink')

# ---- 4. the commons, kitchen and science rooms under the white roof -------------------------------------
FLAT = FL + 6.55
for x0, x1, z0, z1, top in ((-104.6, -76.3, 1336.4, 1407.0, FLAT), (-90.0, -76.4, 1327.4, 1336.4, FL + 5.0)):
    K.flat([(x0, -z1), (x1, -z1), (x1, -z0), (x0, -z0)], top, 'flat')
    ring = [(x0, -z1), (x1, -z1), (x1, -z0), (x0, -z0)]
    for a, b in zip(ring, ring[1:] + ring[:1]): K.panel(Side(a, b), 0, Side(a, b).L, top - 0.35, top + 0.22, 'cap', out=0.08, back=-0.2, skip='LRB')
s = side(-76.4, 1327.4, -90.0, 1327.4)
windows(s, lambda x, z: FL + 5.0, evenly(s.L, 2))
K.wall((-90.0, -1327.4), (-90.0, -1336.4), K.foot, FL + 5.0, 'block')
s = side(-76.4, 1336.4, -104.8, 1336.4)
K.holed(s, K.foot, FLAT, [(16.0, 19.0, FL, FL + 3.0), (21.0, 22.0, FL, FL + 2.2)], 'block')
K.rollup(s, 16.0, 19.0, FL, FL + 3.0, 'rollup', 'eave', 'seam', lights=False)
K.on(s, 21.0, 22.0, FL, FL + 2.2, 'door', out=-0.1)
K.wall((-104.8, -1336.4), (-104.8, -1404.8), FL + 3.0, FLAT, 'green')
K.wall((-76.4, -1404.8), (-76.4, -1327.4), FL + 3.0, FLAT, 'green')
stores = lambda x, z: FL + 3.5 + (x + 111.0) * 0.17
roof([(-111.0, 1353.0), (-104.8, 1353.0), (-104.8, 1332.6), (-111.0, 1332.6)], stores, 'x', bare=(0, 1))
for s in (side(-104.8, 1333.4, -110.3, 1333.4), side(-110.3, 1333.4, -110.3, 1353.0)):
    K.wall(s.a, s.b, K.foot, HEAD, 'block')
    upper(s, stores, HEAD)
K.on(side(-110.3, 1333.4, -110.3, 1353.0), 6.0, 7.1, FL, FL + 2.2, 'door', out=0.03)
for x, z, a, h in ((-103, 1340.5, 0.5, 0.7), (-86.5, 1341, 0.6, 0.8), (-82, 1341, 0.6, 0.8), (-93, 1350, 0.6, 0.8), (-87.3, 1350, 0.6, 0.8), (-82, 1350, 0.6, 0.8), (-103, 1361, 0.6, 0.8),
                   (-98, 1398.5, 0.6, 0.8), (-94, 1398.5, 0.6, 0.8), (-81.3, 1398.5, 0.6, 0.8), (-78, 1375, 1.0, 1.2), (-78, 1384.4, 1.0, 1.2)):
    K.box(x - a, x + a, -z - a, -z + a, FLAT, FLAT + h, 'kit')
K.box(-95.4, -93.6, -1360.2, -1356.4, FLAT, FLAT + 1.7, 'kit')                # the big air unit
for x, z in ((-81, 1428), (-81, 1431), (-77, 1429), (-77, 1433), (-79, 1457), (-110, 1452)): K.box(x - 0.2, x + 0.2, -z - 0.2, -z + 0.2, gym(x) - 0.6, gym(x) + 1.0, 'kit')
for x, z in ((-153.5, 1471.5), (-143, 1470.8), (-133.5, 1471.2)): K.box(x - 0.7, x + 0.7, -z - 0.5, -z + 0.5, south_slope(x, z), south_slope(x, z) + 1.1, 'kit')

# ---- 5. the library and classrooms on the east side -----------------------------------------------------
rooms = lambda x, z: FL + 6.5 + (-76.4 - x) * 0.152
library = lambda x, z: FL + 7.7 + (-76.4 - x) * 0.139
east = lambda x, z: gym(x) - 0.35
roof([(-76.4, 1356.6), (-55.6, 1356.6), (-55.6, 1324.4), (-76.4, 1324.4)], rooms, 'x', bare=(0, 3))
s = side(-56.4, 1356.6, -56.4, 1325.2)
windows(s, rooms, evenly(s.L, 4), pipes=(8.2, 23.2))
s = side(-56.4, 1325.2, -76.4, 1325.2)
windows(s, rooms, evenly(s.L, 2))
roof([(-76.4, 1382.0), (-45.2, 1382.0), (-45.2, 1356.2), (-76.4, 1356.2)], library, 'x', bare=(3,))
s = side(-46.0, 1381.2, -46.0, 1357.0)
windows(s, library, evenly(s.L, 3), pipes=(8.4, 16.0))
s = side(-46.0, 1357.0, -76.4, 1357.0)
K.wall(s.a, s.b, K.foot, HEAD, 'pier')
upper(s, library, HEAD)
s = side(-76.4, 1381.2, -46.0, 1381.2)                                      # its south wall, with the east entrance
K.holed(s, K.foot, HEAD, [(18.6, 23.0, FL, FL + 2.6)], 'pier')
upper(s, library, HEAD)
K.glazing(s, 18.6, 23.0, FL, FL + 2.6, [1.1, 2.2, 3.3], [FL + 1.05, FL + 2.15], 'silver', reveal='silver', glass='glass')
K.panel(s, 17.6, 24.0, FL + 2.95, FL + 3.3, 'eave', out=2.4)
roof([(-76.4, 1418.6), (-57.8, 1418.6), (-57.8, 1391.0), (-65.4, 1391.0), (-65.4, 1381.2), (-76.4, 1381.2)], east, 'x', bare=(0, 4, 5))
s = side(-66.2, 1391.8, -66.2, 1381.2)
windows(s, east, [(3.0, False)])
s = side(-58.6, 1391.8, -66.2, 1391.8)
K.wall(s.a, s.b, K.foot, HEAD, 'pier')
upper(s, east, HEAD)
s = side(-58.6, 1419.0, -58.6, 1391.8)
windows(s, east, evenly(s.L, 3), pipes=(9.2, 18.0))

for z0, z1, h in ((1356.2, 1382.0, library), (1381.2, 1418.6, east)):     # where they stand above the white roof
    K.wall((-76.4, -z0), (-76.4, -z1), FLAT - 0.4, h(-76.4, 0) + THICK, 'green')
K.wall((-120.9, -1418.9), (-122.6, -1418.9), K.foot, (strip2(-120.9, 0), strip2(-122.6, 0)), 'pier')

# ---- 6. the walled machine yard north of the offices ----------------------------------------------------
K.box(-125.4, -119.4, -1348.4, -1335.6, K.ground_at(-122, -1342) - 0.8, FL + 2.2, 'pier', skip='B', top='cap')
K.box(-122.8, -120.4, -1345.6, -1336.6, FL + 2.2, FL + 2.9, 'kit')
for k in range(7): K.box(-122.4, -120.8, -1337.9 - k * 1.2, -1337.1 - k * 1.2, FL + 2.9, FL + 2.98, 'fan')

K.finish(OUT_BLEND, OUT_GLB, os.path.abspath(__file__), high=6.0)
