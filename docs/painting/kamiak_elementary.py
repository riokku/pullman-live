# Builds Kamiak Elementary School for Pullman Live (decision 0250): two storeys of mottled red brick with a bright blue
# tile band, standing-seam roofs in two steps, a glass prow over the front door and a brown block gym with blue strips.
#
# The 2024 lidar survey's own points give every roof edge, slope and height. The architect's photos (Design West) and a
# 2019 news photo gave the walls: where each window, tile recess and glass slot stands was worked out from the roof's
# corners in them. The east side, the south end, the gym's south and east walls and the south half of the west side are
# all from photos.
# Estimates: the gym's north and west walls, the service end, the glazed commons on the west (the architect's drawing
# shows it) and the west walls north of it.
#
# usage: python -I kamiak_elementary.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Kamiak Elementary School" --grid 3 --margin 30 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/kamiak_elementary_school.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(-1368.34, -1997.77, 65.33)
MATS = {
    'brick': ('brick', rgb(178, 122, 106)),
    'basket': ('brick', rgb(140, 92, 82)),
    'block': ('brick', rgb(156, 128, 108)),
    'tile': ('slate', rgb(34, 138, 222)),
    'band': ('trim', rgb(40, 140, 224)),
    'metal': ('siding', rgb(78, 128, 164)),
    'metal2': ('siding', rgb(62, 104, 138)),
    'roof': ('siding', rgb(150, 164, 170)),
    'seam': ('siding', rgb(120, 134, 142)),
    'fascia': ('trim', rgb(104, 128, 140)),
    'fascia2': ('trim', rgb(130, 152, 162)),
    'under': ('trim', rgb(150, 160, 166)),
    'pale': ('flat_roof', rgb(232, 236, 232)),
    'paleline': ('trim', rgb(168, 180, 180)),
    'silver': ('trim', rgb(214, 218, 220)),
    'cement': ('trim', rgb(204, 198, 182)),
    'flat': ('flat_roof', rgb(236, 238, 236)),
    'frame': ('iron', rgb(226, 230, 232)),
    'door': ('trim', rgb(158, 168, 172)),
    'kit': ('iron', rgb(150, 160, 164)),
    'line': ('iron', rgb(48, 54, 60)),
    'letters': ('trim', rgb(246, 248, 248)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(86, 116, 132)),
    'glass_dark': ('glass', rgb(44, 58, 70)),
}
EAVE = 0.5
wing = lambda v, u: turned(-1363.8, -1960, -27.6)(v, u)       # v metres out from the ridge, u metres south along it


def in_wing(x, y):
    p = Vector((x, y)) - wing(0, 0)
    e, s = (wing(1, 0) - wing(0, 0)), (wing(0, 1) - wing(0, 0))
    return p.dot(e), p.dot(s)


east = lambda x: x + (-1368.34)
south = lambda y: -1997.77 - y
north_high = lambda x, y: up(77.0 + 0.2514 * (east(x) + 1376.25) + 0.0105 * (south(y) + 2040))
wing_high = lambda x, y: up(77.6 + 0.252 * in_wing(x, y)[0])
wing_low = lambda x, y: up(74.63 - 0.12 * in_wing(x, y)[0])
north_low = lambda x, y: up(74.45 - 0.13 * (east(x) + 1373.75))
porch_high = lambda x, y: up(75.4 + 0.07 * (east(x) + 1373.75))
gym_high = lambda x, y: up(77.0 - 0.125 * (east(x) + 1368.75))

BAND0, BAND1, BRICK = 4.72, 4.96, 7.08           # the blue band under the upper windows, and the brick's top
SILLS = ((0.68, 2.66), (4.99, 7.04))
lit = [0]


def glass():
    lit[0] += 1
    return 'glass' if (lit[0] * 5) % 7 < 4 else 'glass_dark'


def side(p, q):
    return Side(p, q)


def brick(p, q, h, wins=(), top=BRICK, metal='metal2', panels=True):
    """A brick wall with its blue band and dark metal under the eaves; `wins` are (from, to) along it, on both floors."""
    sd = side(p, q)
    holes = [(a, b, z0, z1) for a, b in wins for z0, z1 in SILLS]
    slope_wall(sd, [(BAND0, 'brick'), (BAND1, 'band'), (top, 'brick'), (99, metal)], h, holes, over=EAVE)
    for hole in holes:
        pane(sd, *hole, wall_mat='silver', glass=glass())
    if panels:
        for a, b in wins:
            face(sd, a, b, 2.72, BAND0 - 0.03, 'basket', 0.02)
            for k in range(1, 6): face(sd, a + (b - a) * k / 6 - 0.012, a + (b - a) * k / 6 + 0.012, 2.72, BAND0 - 0.03, 'brick', 0.028)
            for k in range(1, 4): face(sd, a, b, 2.72 + 1.97 * k / 4 - 0.012, 2.72 + 1.97 * k / 4 + 0.012, 'brick', 0.028)
    return sd


def slot(p, q, h, cols=2):
    """A tall strip of glass between two walls, with a pale panel at the floor."""
    sd = side(p, q)
    top = min(h(*sd.at(0)), h(*sd.at(sd.L))) - EAVE
    face(sd, 0, sd.L, ZB, 0.1, 'cement')
    slope_wall(sd, [(top, 'silver'), (99, 'silver')], h, foot=top, over=EAVE)
    rows = [0.1, 1.3, 2.95, 3.8, 5.0, 6.2, top]
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        face(sd, 0, sd.L, a, b, 'pale' if k == 2 else glass(), 0)
    for z in rows: face(sd, 0, sd.L, z - 0.04, z + 0.04, 'frame', 0.035)
    for k in range(cols + 1):
        s = min(max(sd.L * k / cols, 0.05), sd.L - 0.05)
        face(sd, s - 0.05, s + 0.05, 0.1, top, 'frame', 0.03)


def tiles(p, q, h, wins=()):
    """A wall of bright blue tile with small square windows."""
    sd = side(p, q)
    holes = [(s - 0.45, s + 0.45, z, z + 0.9) for s in wins for z in (1.35, 5.3)]
    slope_wall(sd, [(BRICK, 'tile'), (99, 'metal2')], h, holes, over=EAVE)
    for hole in holes: pane(sd, *hole, ups=(), rows=(), wall_mat='silver', glass=glass())
    return sd


def clerestory(p, q, low, high, foot=0.4):
    """The ribbed blue wall between the lower roof and the upper one."""
    sd = side(p, q)
    pts = [(*sd.at(0), low(*sd.at(0)) - foot), (*sd.at(sd.L), low(*sd.at(sd.L)) - foot)]
    n = max(1, round(sd.L / 11))
    for k in range(n):
        a, b = sd.at(sd.L * k / n), sd.at(sd.L * (k + 1) / n)
        quad((*a, low(*a) - foot), (*b, low(*b) - foot), (*b, high(*b) - EAVE), (*a, high(*a) - EAVE), 'metal')
    m = round(sd.L / 1.4)
    for k in range(1, m):
        s = sd.L * k / m
        c = sd.at(s)
        face(sd, s - 0.04, s + 0.04, low(*c), high(*c) - EAVE, 'metal2', 0.02)
    return sd


# ---- The south wing's east side, from its far end north to the front door ----
E, S0 = 9.3, 54.1
W = wing
brick(W(-0.4, S0), W(E, S0), wing_low, metal='metal')
brick(W(E, S0), W(E, 45.3), wing_low, [(2.4, 5.9)])
brick(W(E, 45.3), W(6.3, 45.3), wing_low)
slot(W(6.3, 45.3), W(6.3, 42.2), wing_low)
brick(W(6.3, 42.2), W(E, 42.2), wing_low)
brick(W(E, 42.2), W(E, 25.4), wing_low, [(2.8, 6.2), (11.1, 14.6)])
brick(W(E, 25.4), W(6.5, 25.4), wing_low)
slot(W(6.5, 25.4), W(6.5, 22.2), wing_low)
brick(W(6.5, 22.2), W(E, 22.2), wing_low)
brick(W(E, 22.2), W(E, 14.0), wing_low, [(2.6, 6.0)])
brick(W(E, 14.0), W(5.5, 14.0), wing_low)
tiles(W(5.5, 14.0), W(5.5, 8.2), wing_low, (1.6, 4.2))
brick(W(5.5, 8.2), W(E, 8.2), wing_low)
brick(W(E, 8.2), W(E, 0), wing_low, [(2.4, 5.8)])
brick(W(E, 0), W(6.8, 0), wing_low)
slot(W(6.8, 0), W(6.8, -2.9), wing_low)
brick(W(6.8, -2.9), W(E, -2.9), wing_low)
brick(W(E, -2.9), W(E, -11.1), wing_low, [(2.3, 5.8)])
brick(W(E, -11.1), W(8.4, -11.1), wing_low)
tiles(W(8.4, -11.1), W(8.4, -13.0), wing_low, (0.95,))
brick(W(8.4, -13.0), W(E, -13.0), wing_low)
brick(W(E, -13.0), W(E, -22.6), wing_low, [(2.5, 5.9)])

# ---- The glass prow and its raised roof ----
F1, F0, FB = at(-1363.9, -1985.2), at(-1364.9, -1989.2), at(-1366.1, -1988.95)


def prow(p, q, cols, door=False):
    sd = side(p, q)
    top = min(porch_high(*p), porch_high(*q)) - EAVE - 0.35
    face(sd, 0, sd.L, ZB, 0.12, 'cement')
    rows = [0.12, 2.45, 3.6, 4.35, 5.4, 6.3, 7.1, 8.0, 8.9, top]
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        face(sd, 0, sd.L, a, b, 'silver' if k == 2 else 'glass' if k % 3 else glass(), 0)
    for z in rows: face(sd, 0, sd.L, z - 0.04, z + 0.04, 'frame', 0.035)
    for s, w in [(0.09, 0.09), (sd.L - 0.09, 0.09)] + [(sd.L * c, 0.05) for c in cols]:
        face(sd, s - w, s + w, 0.12, top, 'frame', 0.03)
    if door:
        glass_doors(sd, 0.9, 2.9, 0.12, 2.25, 1, frame='silver', depth=-0.05, reveal=False)
    slope_wall(sd, [(top + 0.01, 'silver'), (99, 'silver')], porch_high, foot=top, over=EAVE)


prow(W(E, -22.6), F1, ())
prow(F1, F0, (0.4, 0.6), door=True)
prow(F0, FB, ())
for p, q, low in ((W(0.2, -22.7), W(E, -22.7), wing_low), (at(-1366.1, -1989.0), at(-1375.9, -1989.0), north_low)):
    clerestory(p, q, low, porch_high)

# ---- The north block's east side, to the gym ----
X = -1366.1
brick(FB, at(X, -1997.2), north_low, [(2.6, 6.1)])
brick(at(X, -1997.2), at(-1369.9, -1997.2), north_low)
slot(at(-1369.9, -1997.2), at(-1369.9, -2000.3), north_low)
brick(at(-1369.9, -2000.3), at(X, -2000.3), north_low)
brick(at(X, -2000.3), at(X, -2008.7), north_low, [(2.6, 6.0)])
brick(at(X, -2008.7), at(-1369.9, -2008.7), north_low)
tiles(at(-1369.9, -2008.7), at(-1369.9, -2013.3), north_low)
sd = side(at(-1369.9, -2013.3), at(-1369.9, -2017.4))
slot(sd.a, sd.b, north_low, 3)
glass_doors(sd, 1.5, 3.3, 0.12, 2.2, 1, frame='silver', depth=-0.05, reveal=False)

# ---- The gym: brown block with strips of blue tile, a pale glowing band under the roof ----
G0, G1, GS, GN = -1371.4, -1349.2, -2017.4, -2046.4
BLOCK = up(73.1)


def gym_wall(p, q, strips, squares=(1.95, 5.65), doors=(), step=None):
    """`strips` are the middles of the tile strips along the wall; `step` is where the block rises (its west part)."""
    sd = side(p, q)
    parts = [(0, sd.L, BLOCK)] if step is None else [(0, step, BLOCK + 1.0), (step, sd.L, BLOCK)] if step > 0 else [(0, sd.L + step, BLOCK), (sd.L + step, sd.L, BLOCK + 1.0)]
    holes = [(a, b, 0.02, 2.3) for a, b in doors]
    for a, b, top in parts:
        part = sd.part(a, b)
        slope_wall(part, [(top, 'block'), (99, 'pale')], gym_high, [(h[0] - a, h[1] - a, *h[2:]) for h in holes], over=0.4)
        for k in range(1, round((b - a) / 1.25)):
            s = (b - a) * k / round((b - a) / 1.25)
            face(part, s - 0.025, s + 0.025, top, gym_high(*part.at(s)) - 0.4, 'paleline', 0.02)
        face(part, 0, part.L, top - 0.03, top + 0.05, 'line', 0.03)
        if top + 1 < min(gym_high(*part.at(0)), gym_high(*part.at(part.L))) - 0.4:
            face(part, 0, part.L, top + 0.95, top + 1.0, 'paleline', 0.02)
    cuts = [0.0] + [e for s in strips for e in (s - 0.9, s + 0.9)] + [sd.L]
    for a, b in zip(cuts[::2], cuts[1::2]):
        if b > a: face(sd, a, b, 4.78, 5.0, 'band', 0.02)
    for s in strips:
        holed(sd, FOOT[0] - 0.4, BLOCK - 0.04, [(s - 0.38, s + 0.38, z - 0.38, z + 0.38) for z in squares], 'tile', s - 0.9, s + 0.9, out=0.04, lifts=False)
    for a, b in doors:
        solid_door(sd, a, b, 0.02, 2.28, 'door', 'kit', wall_mat='kit')
        face(sd, (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, 0.05, 2.2, 'line', -0.03)
        lamp(sd, (a + b) / 2, 2.9)
    return sd


L = G1 - G0
gym_wall(at(G0, GS), at(G1, GS), [L - 16.55, L - 11.0, L - 5.45], doors=[(L - 3.1, L - 1.1)], step=L - 17.45)
gs = gym_wall(at(G1, GS), at(G1, GN), [4.55 + 4.9 * k for k in range(5)])
for k, c in enumerate('KAMIAK'): text(gs, 1.75, 0.09, 7.25 - 0.92 * k, c, 0.62, 'letters', weight=0.004)
gym_wall(at(G1, GN), at(G0, GN), [4.6, 11.1, 17.6], doors=[(7.0, 9.0)])
sd = side(at(G0, GN), at(G0, GS))
slope_wall(sd, [(BLOCK + 1.0, 'block'), (99, 'pale')], gym_high, over=0.4)
for a, b in ((0.35, 0.0), (0.0, 0.35)):          # the downpipes at the two front corners
    p = at(G1 + 0.12, GS - 0.12 if a else GN + 0.12)
    tube(p, 0.11, 0, gym_high(*p) - 0.4, 'fascia', n=6, top=False)

# ---- The flat link and the service end ----
LK = [at(*p) for p in ((-1383, -2042), (-1383, -2050.5), (-1370.6, -2050.5), (-1370.6, -2046.4))]
for p, q in zip(LK[::-1], LK[::-1][1:]):
    sd = side(p, q)
    holed(sd, ZB, up(74.05), [], 'block', step=12)
    face(sd, 0, sd.L, 4.78, 5.0, 'band', 0.02)
dock = side(LK[2], LK[1])
for s, w, h in ((2.2, 1.0, 2.15), (6.2, 2.6, 2.7), (10.4, 1.0, 2.15)):
    box(dock, s - w / 2 - 0.08, s + w / 2 + 0.08, 0, 0.05, 0.02, h + 0.1, 'kit', skip='KB')
    face(dock, s - w / 2, s + w / 2, 0.02, h, 'door', 0.065)
    lamp(dock, s, h + 0.45)
box(dock, 0.8, 11.4, 0, 1.5, 3.3, 3.5, 'fascia')
ring = anticlockwise([at(*p) for p in ((-1383, -2050.5), (-1370.6, -2050.5), (-1370.6, -2041), (-1383, -2041))])
parapet(ring, up(74.05), up(73.4), 'fascia', 'block')
quad(*[(*at(x, z), up(73.7)) for x, z in ((-1376, -2041.3), (-1376, -2017.4), (-1371.3, -2017.4), (-1371.3, -2041.3))], 'flat')
for x, z, w, d, h in ((-1373, -2044.4, 2.6, 1.8, 1.3), (-1379, -2048, 1.6, 1.2, 0.9), (-1378.4, -2044, 1.5, 1.1, 0.7), (-1373.4, -2022, 1.4, 1.2, 1.0)):
    p = at(x, z)
    unit(Side(p, p + Vector((1, 0))), 0, 0, w, d, up(73.5), h)
sd = side(at(-1376, -2018.0), at(-1371.4, -2018.0))     # the pale screen in front of the machines
box(sd, 0, sd.L, -0.08, 0, up(73.4), up(76.0), 'pale', skip='TBLR')
box(sd, 0, sd.L, -0.15, 0.15, up(76.0), up(76.6), 'metal', skip='LR')
for k in range(1, 5): face(sd, sd.L * k / 5 - 0.025, sd.L * k / 5 + 0.025, up(74), up(76), 'paleline', 0.02)

# ---- The west side, from the service end south to the playground's corner ----
hn = north_high
brick(at(-1375.9, -2041.3), at(-1394.5, -2041.3), hn, metal='metal')
brick(at(-1394.5, -2041.3), at(-1394.5, -2019.3), hn, [(2.6, 6.1), (9.2, 12.8), (15.9, 19.4)])
brick(at(-1394.5, -2019.3), at(-1385.7, -2019.3), hn, metal='metal')
sd = tiles(at(-1385.7, -2019.3), at(-1385.7, -2009.7), hn, (7.2, 8.6))
box(sd, 1.6, 4.4, 0, 0.05, 0.05, 2.5, 'silver', skip='KB')
glass_doors(sd, 1.7, 4.3, 0.05, 2.3, 1, frame='silver', depth=-0.07, reveal=False)
brick(at(-1385.7, -2009.7), at(-1390.4, -2009.7), hn, metal='metal')
brick(at(-1390.4, -2009.7), at(-1390.4, -2001.3), hn, [(2.5, 6.0)])
brick(at(-1390.4, -2001.3), at(-1387.2, -2001.3), hn)
slot(at(-1387.2, -2001.3), at(-1387.2, -1998.2), hn)
brick(at(-1387.2, -1998.2), at(-1390.4, -1998.2), hn)
brick(at(-1390.4, -1998.2), at(-1390.4, -1989.8), hn, [(2.5, 6.0)])
tiles(at(-1390.4, -1989.8), at(-1381.4, -1989.8), hn)
commons = lambda x, y: up(69.5 + 0.075 * (east(x) + 1388.75))
turn_ = at(-1381.4, -1981.2)
high = lambda x, y: min(north_high(x, y), wing_high(x, y))
for p, q in ((at(-1381.4, -1989.8), turn_), (turn_, W(-6.0, -22.4))):      # high windows over the commons' roof
    sd = side(p, q)
    slope_wall(sd, [(up(70.0), 'metal'), (up(75.2), 'metal'), (99, 'metal')], high, [(0.3, sd.L - 0.3, up(70.9), up(75.0))], foot=up(69.2), over=EAVE)
    pane(sd, 0.3, sd.L - 0.3, up(70.9), up(75.0), ups=[k / round(sd.L / 1.5) for k in range(1, round(sd.L / 1.5))], rows=(0.25, 0.5, 0.75), wall_mat='silver', glass='glass')
ring = [at(-1389.9, -1989.8), at(-1389.9, -1979.3), W(-14.4, -22.4)]
for p, q in zip(ring, ring[1:]):
    sd = side(p, q)
    n = max(2, round(sd.L / 1.5))
    slope_wall(sd, [(0.15, 'cement'), (99, 'silver')], commons, [(0.1, sd.L - 0.1, 0.15, 3.7)], over=0.35)
    pane(sd, 0.1, sd.L - 0.1, 0.15, 3.7, ups=[k / n for k in range(1, n)], rows=(0.24, 0.62), wall_mat='silver', glass=glass())
    if sd.L > 8: glass_doors(sd, 6.6, 8.5, 0.15, 2.2, 1, frame='silver', depth=0.08, reveal=False)

V = -14.4
hw = wing_high
tiles(W(-6.0, -22.4), W(V, -22.4), hw)
brick(W(V, -22.4), W(V, -3.0), hw, [(3.0, 6.5), (12.6, 16.1)])
brick(W(V, -3.0), W(-11.2, -3.0), hw)
slot(W(-11.2, -3.0), W(-11.2, 0), hw)
brick(W(-11.2, 0), W(V, 0), hw)
brick(W(V, 0), W(V, 8.2), hw, [(2.4, 5.8)])
brick(W(V, 8.2), W(-10.8, 8.2), hw)
tiles(W(-10.8, 8.2), W(-10.8, 14.0), hw, (1.6, 4.2))
brick(W(-10.8, 14.0), W(V, 14.0), hw)
brick(W(V, 14.0), W(V, 22.2), hw, [(2.6, 6.0)])
brick(W(V, 22.2), W(-11.2, 22.2), hw)
slot(W(-11.2, 22.2), W(-11.2, 25.4), hw)
brick(W(-11.2, 25.4), W(V, 25.4), hw)
brick(W(V, 25.4), W(V, 42.2), hw, [(2.6, 6.1), (11.0, 14.4)])
brick(W(V, 42.2), W(-11.2, 42.2), hw)
slot(W(-11.2, 42.2), W(-11.2, 45.3), hw)
brick(W(-11.2, 45.3), W(V, 45.3), hw)
brick(W(V, 45.3), W(V, 53.9), hw, [(2.6, 6.1)])

# ---- The south end: brick under blue metal, the glass stair tower on its corner ----
END, GLASS = 59.1, up(74.7)
brick(W(V, 53.9), W(-10.5, 53.9), hw, metal='metal')
brick(W(-10.5, 53.9), W(-10.5, END), hw, metal='metal')


def tower(p, q, a, b, ups, louvres, door=None):
    """An end wall with its strip of stair glass from `a` to `b`, and black louvres."""
    sd = side(p, q)
    slope_wall(sd, [(BAND0, 'brick'), (BAND1, 'band'), (BRICK, 'brick'), (99, 'metal')], hw, [(a, b, 0.1, GLASS)], over=EAVE)
    opening(sd, a, b, 0.1, GLASS, 0.1, 'silver')
    rows = [0.1, 1.2, 2.35, 3.5, 4.3, 5.2, 6.2, 7.0, 7.9, GLASS]
    for k, (y0, y1) in enumerate(zip(rows, rows[1:])): face(sd, a, b, y0, y1, 'pale' if k in (3, 7) else glass(), -0.1)
    for z in rows: face(sd, a, b, z - 0.04, z + 0.04, 'frame', -0.06)
    for u in ups: face(sd, a + (b - a) * u - 0.05, a + (b - a) * u + 0.05, 0.1, GLASS, 'frame', -0.065)
    for k in louvres: louvre(sd, *k)
    if door: glass_doors(sd, *door, 0.1, 2.25, 1, frame='silver', depth=0.04, reveal=False)
    return sd


w0 = -0.4
sd = tower(W(-10.5, END), W(w0, END), 10.1 - 3.7, 10.1 - 0.25, (0, 0.4, 0.6, 1), [(6.6, 9.8, GLASS + 0.15, up(76.6))], door=(6.95, 8.85))
lamp(sd, 5.6, 2.7)
face(sd, sd.L - 0.25, sd.L, 0.1, GLASS, 'silver', 0.02)
sd = tower(W(w0, END), W(w0, S0), 0.25, 2.5, (0, 0.5, 1), [(2.7, 4.6, 7.3, 9.6)])
face(sd, 0, 0.25, 0.1, GLASS, 'silver', 0.02)

# ---- The blue walls between the two steps of roof ----
sd = clerestory(W(w0, S0), W(w0, -25.4), wing_low, hw)
sd = clerestory(W(w0, -25.4), at(-1375.9, -2041.3), lambda x, y: up(73.8), high)
for z in (-2004.2, -2010.0): louvre(sd, -1982.3 - z, -1982.3 - z + 1.9, up(74.75), up(76.5))

# ---- The roofs ----
fold = lambda x, z: north_high(*at(x, z)) - wing_high(*at(x, z))


def crossing(x):
    """Where the two high roofs meet along a line running south."""
    a, b = -1990.0, -1970.0
    for _ in range(40):
        m = (a + b) / 2
        if fold(x, m) < 0: a = m
        else: b = m
    return a


xe, xw = -1375.3, -1382.2
ce, cw = max(crossing(xe), -1986.0), crossing(xw)
SEAMS = 1.25
bump = lambda x0, x1, cuts, z: [(x1 if k % 2 else x0, c) for c in cuts for k in ((0, 1) if z else (1, 0))]
north = [(-1395.3, -2042), (-1395.3, -2018.5), (-1386.5, -2018.5), (-1386.5, -2010.5), (-1391.2, -2010.5), (-1391.2, -2000.5), (-1388, -2000.5), (-1388, -1999),
         (-1391.4, -1999), (-1391.4, -1989), (xw, -1989), (xw, cw), (xe, ce), (xe, -1998), (xe - 0.55, -1998), (xe - 0.55, -2000.5), (xe, -2000.5), (xe, -2009.5), (xe - 0.55, -2009.5), (xe - 0.55, -2042)]
roof([at(*p) for p in north], north_high, 0.5, seam=((1, 0), SEAMS))
rim_ = []
for u0, u1 in ((45.0, 43.2), (24.9, 23.0), (13.3, 9.0), (-0.7, -2.4)):
    rim_ += [(0.65, u0), (0.1, u0), (0.1, u1), (0.65, u1)]
west_ = []
for u0, u1, v in ((-2.4, -0.8, -12), (9, 13.2, -11.6), (23, 24.6, -12), (43, 44.5, -12)):
    west_ += [(-15.3, u0), (v, u0), (v, u1), (-15.3, u1)]
ring = [tuple(at(xe, ce)), tuple(at(xw, cw)), W(-6.1, -23.2), W(-15.3, -23.2)] + [W(*p) for p in west_] + [W(-15.3, 54.7), W(-11.4, 54.7), W(-11.4, 59.9), W(0.65, 59.9)] + [W(*p) for p in rim_]
roof(ring, wing_high, 0.5, seam=(wing(1, 0) - wing(0, 0), SEAMS))

cut = []
for u0, u1, v in ((44.5, 43, 7.2), (24.6, 23, 7.4), (13.2, 9, 6.3), (-0.8, -2.3, 7.7)):
    cut += [(10.2, u0), (v, u0), (v, u1), (10.2, u1)]
roof([W(-0.45, 55.0), W(10.2, 55.0)] + [W(*p) for p in cut] + [W(10.2, -22.6), W(-0.45, -22.6)], wing_low, 0.5, seam=(wing(1, 0) - wing(0, 0), SEAMS))
roof([at(*p) for p in ((-1376, -1989), (-1365.2, -1989), (-1365.2, -1998), (-1369.2, -1998), (-1369.2, -1999.5), (-1365.2, -1999.5), (-1365.2, -2009.5), (-1369, -2009.5), (-1369, -2017.5), (-1376, -2017.5))],
     north_low, 0.5, seam=((1, 0), SEAMS))
porch = [at(-1376, -1990), at(-1363.9, -1990), at(-1362.6, -1985.0), W(0.0, -21.8), at(-1376, -1982.4)]
roof(porch, porch_high, 0.5, mat='flat')
roof([at(*p) for p in ((-1371.7, -2047.0), (-1371.7, -2017.0), (-1348.4, -2017.0), (-1348.4, -2047.0))], gym_high, 0.45, seam=((1, 0), SEAMS))
roof([at(-1390.7, -1989.6), at(-1390.7, -1979.0), W(-15.2, -22.5), W(-5.9, -22.5), at(-1381.3, -1981.2), at(-1381.3, -1989.6)], commons, 0.4, seam=((1, 0), SEAMS))


def deep(ring, h, inner, drop):
    """The box beam set back under a canopy."""
    for sd in loop(inset(anticlockwise(ring), inner)): slope_wall(sd, [(99, 'under')], lambda x, y: h(x, y) - 0.4, foot=h(*sd.at(0)) - 0.4 - drop)
    spread_down(inset(anticlockwise(ring), inner), h(*sd.at(0)) - 0.4 - drop, 'under')


def spread_down(ring, z, mat):
    first = len(FACES)
    spread(ring, z, mat)
    for f in FACES[first:]: f[0].reverse()


# ---- The front canopy, with the school's name standing on its edge ----
CAN = up(70.05)
level = lambda x, y: CAN
canopy = [at(-1366.3, -1991), at(-1360.2, -1991), at(-1358.7, -1985.4), at(-1364.3, -1982.5), at(-1366.2, -1984.0)]
roof(canopy, level, 0.45, mat='flat')
low = anticlockwise([at(-1366, -1990), at(-1361.1, -1990), at(-1359.9, -1985.8), at(-1364.4, -1983.6), at(-1366, -1984.4)])
for sd in loop(low): face(sd, 0, sd.L, CAN - 0.95, CAN - 0.45, 'under')
spread_down(low, CAN - 0.95, 'under')
front = side(at(-1358.7, -1985.4), at(-1360.2, -1991))
for s in (1.05, 4.75):
    box(front, s - 0.42, s + 0.42, -1.75, -0.91, ZB, 2.75, 'brick', skip='TB')
    box(front, s - 0.45, s + 0.45, -1.78, -0.88, 0.02, 0.2, 'cement', skip='B')
    box(front, s - 0.45, s + 0.45, -1.78, -0.88, 2.75, 3.0, 'cement', skip='B')
    box(front, s - 0.09, s + 0.09, -1.42, -1.24, 3.0, CAN - 0.95, 'fascia', skip='TB')
    face(front, s - 0.12, s + 0.12, 0.2, 2.75, 'tile', -0.89)
box(front, 0.25, 5.1, -0.32, -0.22, CAN + 0.05, CAN + 0.12, 'line')
text(front, 2.05, -0.2, CAN + 0.95, 'KAMIAK', 0.78, 'letters', weight=0.006)
text(front, 3.45, -0.16, CAN + 0.33, 'ELEMENTARY', 0.36, 'letters', weight=0.004)
for s in (1.6, 3.0, 4.4):
    p = front.at(s, -3.2)
    box(Side(p, p + front.t), -0.5, 0.5, -0.1, 0.1, CAN - 1.0, CAN - 0.95, 'light', skip='T')

# ---- The two smaller canopies ----
for ring, posts in (([(-1370, -2017.3), (-1364.0, -2017.3), (-1364.0, -2014.4), (-1370, -2014.4)], ()),
                    ([(-1393.2, -2018.9), (-1385.7, -2018.9), (-1385.7, -2014.4), (-1393.2, -2014.4)], ((-1392.6, -2014.9),))):
    roof([at(*p) for p in ring], lambda x, y: up(69.45), 0.4, mat='flat')
    for p in posts: tube(at(*p), 0.12, ground(*at(*p)) - 0.2, up(69.05), 'fascia', n=8, top=False)

# ---- The bike racks by the gym, and the bench ----
for x, z in ((-1364.4, -2017.9), (-1360, -2017.7), (-1355.2, -2017.5)):
    p = at(x, z + 1.6)
    g = ground(*p)
    sd = Side(p, p + Vector((3.0, 0)))
    for k in range(6):
        box(sd, k * 0.52, k * 0.52 + 0.06, -0.03, 0.03, g - 0.1, g + 0.9, 'silver', skip='TB')
        if k < 5: box(sd, k * 0.52, k * 0.52 + 0.58, -0.03, 0.03, g + 0.84 if k % 2 else g + 0.12, g + 0.9 if k % 2 else g + 0.18, 'silver', skip='BLR')

finish('kamiak_elementary', MATS, __file__, high=9.0, floor=0.0)
