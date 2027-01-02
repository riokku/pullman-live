# Builds Gypsy Java, the coffee stand on SE Bishop Boulevard, for Pullman Live (decision 0384).
#
# From the 2024 lidar survey: the little gabled stand, the lower wing towards the north lane, and the peaked cover over
# the tables at its east end. From the aerial photo: the lanes on both sides and the parking.
# No street photo was used, so the colors, windows, menus and small things are a guess. The red walls were there already.
#
# usage: python -I gypsy_java.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in src/buildingFixes.ts> --grid 4 --margin 20 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/gypsy_java.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, tube, poly, quad, ground, text
K.TILE['shingle'] = (2.4, 2.4)

# Its own frame: u runs along the stand towards the boulevard (east), v towards the north lane.
O, T = (872.6, 1751.7), math.radians(24)
W, E, S, N, WING, WN = -3.7, 4.6, -2.7, 2.2, .1, 4.9
def on_map(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] - u * math.sin(T) - v * math.cos(T))
CORNERS = [on_map(*c) for c in ((W, S), (E, S), (E, N), (WING, N), (WING, WN), (W, WN))]
MID = [round(sum(c[i] for c in CORNERS) / len(CORNERS), 2) for i in (0, 1)]
print('OUTLINE', ', '.join(f'{v:.2f}' for c in CORNERS for v in c), 'CENTRE', MID)
def at(u, v):
    x, z = on_map(u, v)
    return (x - MID[0], MID[1] - z)
def side(u0, v0, u1, v1): return Side(at(u0, v0), at(u1, v1))

MATS = {
    'wall': ('siding', rgb(176, 54, 44)), 'foot': ('stone', rgb(140, 130, 120)), 'cap': ('trim', rgb(250, 240, 214)), 'teal': ('trim', rgb(40, 132, 132)),
    'gold': ('trim', rgb(240, 180, 62)), 'shingle': ('shingle', rgb(128, 120, 116)), 'under': ('trim', rgb(150, 110, 78)), 'wood': ('wood', rgb(164, 112, 70)),
    'frame': ('iron', rgb(56, 56, 58)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'door': ('trim', rgb(40, 132, 132)), 'board': ('trim', rgb(44, 48, 48)),
    'canvas': ('trim', rgb(104, 132, 96)), 'canvas2': ('trim', rgb(196, 200, 168)), 'letter': ('lamp', rgb(255, 246, 220)), 'chalk': ('lamp', rgb(238, 228, 200)),
    'bulb': ('lamp', rgb(255, 214, 120)), 'open': ('lamp', rgb(255, 96, 72)), 'light': ('lamp', rgb(255, 244, 214)), 'coffee': ('trim', rgb(106, 66, 42)),
    'kit': ('iron', rgb(184, 186, 184)), 'line': ('iron', rgb(88, 88, 92)), 'yellow': ('trim', rgb(240, 190, 60)),
    'leaf': ('trim', rgb(72, 122, 62)), 'bloom': ('trim', rgb(238, 120, 96)), 'bloom2': ('trim', rgb(250, 206, 92)), 'pink': ('trim', rgb(222, 92, 140))}
FL = max(ground(*at(u, v)) for u in (W, E) for v in (S, N)) + .12
K.FOOT[0] = 0.0
def z_at(c): return ground(*c)
def R(v): return FL + 3.5 - .36 * abs(v + .25)                                 # the top of the roof, its ridge just south of the middle

# ---- the stand ---------------------------------------------------------------------------------------------
def wall(s, holes, top):
    holed(s, K.ZB, FL + .7, [h for h in holes if h[2] < FL + .7], 'foot')
    holed(s, FL + .7, top, holes, 'wall')
    for a in (0, s.L - .14): box(s, a, a + .14, 0, .04, FL + .7, top, 'cap', 'KTB')
    cuts = sorted((h[0], h[1]) for h in holes if h[2] < FL + .7)
    p = 0
    for a, b in cuts + [(s.L, s.L)]:
        if a - p > .1: box(s, p, a, 0, .06, FL + .66, FL + .76, 'cap', 'K')
        p = b

def window(s, a, b, z0, z1, cols=2):
    K.glazing(s, a, b, z0, z1, cols, 1, frame='cap')
    for p, q in ((a - .12, a), (b, b + .12)): box(s, p, q, 0, .05, z0 - .06, z1 + .06, 'teal', 'K')
    box(s, a - .12, b + .12, 0, .05, z1, z1 + .12, 'teal', 'K')

def serve(s, a, b):
    """A window to order from: its shelf, its striped awning, its OPEN light and the jar of straws."""
    window(s, a, b, FL + .95, FL + 2.0)
    box(s, a - .1, b + .1, 0, .36, FL + .84, FL + .93, 'wood', 'K')
    n = 8; w = (b - a + .5) / n; z, d = FL + 2.5, .85
    for k in range(n):
        p, q = a - .25 + k * w, a - .25 + (k + 1) * w; m = ('gold', 'cap')[k % 2]
        quad((*s.at(p, .03), z), (*s.at(p, d), z - .42), (*s.at(q, d), z - .42), (*s.at(q, .03), z), m)
        quad((*s.at(p, d), z - .42), (*s.at(p, d), z - .6), (*s.at(q, d), z - .6), (*s.at(q, d), z - .42), m)
        quad((*s.at(q, .03), z - .02), (*s.at(q, d), z - .44), (*s.at(p, d), z - .44), (*s.at(p, .03), z - .02), m)
    c = s.at(b - .15, .2); tube(c, .06, FL + .93, FL + 1.1, 'cap', 7); tube(c, .025, FL + 1.1, FL + 1.24, 'bloom', 5)

def menu(s, a, b, z0, z1, title):
    """A chalk board of drinks."""
    box(s, a, b, 0, .05, z0, z1, 'wood', 'K'); face(s, a + .06, b - .06, z0 + .06, z1 - .06, 'board', .06)
    text(s, (a + b) / 2, .07, z1 - .22, title, .15, 'chalk', width=(b - a) * .72)
    for k in range(int((z1 - z0 - .45) / .15)):
        z = z1 - .46 - .15 * k; w = (b - a) * (.34, .26, .4, .3, .36)[k % 5]
        face(s, a + .14, a + .14 + w, z, z + .045, 'chalk', .07); face(s, b - .28, b - .14, z, z + .045, 'bulb', .07)

SOUTH, EAST, NORTH, WEST = side(W, S, E, S), side(E, S, E, N), side(E, N, WING, N), side(W, N, W, S)
TOP = R(S) - .14
wall(SOUTH, [(1.6, 3.2, FL + .95, FL + 2.0), (5.9, 7.1, FL + 1.0, FL + 1.95)], TOP)
serve(SOUTH, 1.6, 3.2); window(SOUTH, 5.9, 7.1, FL + 1.0, FL + 1.95); menu(SOUTH, 3.85, 5.3, FL + .9, FL + 2.3, 'DRINKS')
# the east end, towards the tables, with the window you can walk up to
wall(EAST, [(1.5, 3.1, FL + .95, FL + 2.0)], R(N) - .14); serve(EAST, 1.5, 3.1); menu(EAST, .2, 1.1, FL + .9, FL + 2.1, 'TODAY')
wall(NORTH, [(.5, 1.7, FL + 1.0, FL + 1.95)], R(N) - .14); window(NORTH, .5, 1.7, FL + 1.0, FL + 1.95)
K.solid_door(NORTH.part(0, NORTH.L, .03), 2.7, 3.6, FL, 2.05, 'door', 'cap', depth=-.01)
wall(WEST, [(1.4, 2.6, FL + 1.0, FL + 1.95)], R(S) - .14); window(WEST, 1.4, 2.6, FL + 1.0, FL + 1.95)
# the gables, and the roof over them
for u, flip in ((W, True), (E, False)):
    pts = [(*at(u, S), TOP), (*at(u, N), R(N) - .14), (*at(u, -.25), R(-.25) - .14)]
    poly([(*at(u, S), TOP), (*at(u, N), TOP), (*at(u, N), R(N) - .14), (*at(u, -.25), R(-.25) - .14)] if not flip else [(*at(u, N), R(N) - .14), (*at(u, N), TOP), (*at(u, S), TOP), (*at(u, -.25), R(-.25) - .14)], 'wall')
def roof(u0, u1, v0, v1, z0, z1, mat='shingle', thick=.13):
    """One slope, from its foot at v0 to its top at v1: shingles above, boards below, and its edges."""
    a, b, c, d = at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)
    top = [(*a, z0), (*b, z0), (*c, z1), (*d, z1)]; low = [(x, y, z - thick) for x, y, z in top]
    if v0 > v1: top, low = top[::-1], low[::-1]
    poly(top, mat); poly(low[::-1], 'under')
    for i in range(4): j = (i + 1) % 4; quad(low[i], low[j], top[j], top[i], 'cap')
U0, U1 = W - .35, E + .35
roof(U0, U1, S - .38, -.25, R(S - .38), R(-.25)); roof(U0, U1, N + .3, -.25, R(N + .3), R(-.25))
box(side(U0, -.25, U1, -.25), 0, U1 - U0, -.1, .1, R(-.25) - .05, R(-.25) + .06, 'teal', '')
# the wing, whose roof falls to the north, with the other lane's window on its end
def RW(v): return FL + 2.62 - .13 * (v - N)
wn, we, ww = side(WING, WN, W, WN), side(WING, N, WING, WN), side(W, WN, W, N)
wall(wn, [(1.1, 2.7, FL + .95, FL + 2.0)], RW(WN) - .12); serve(wn, 1.1, 2.7)
for s, z in ((we, 1), (ww, 1)): wall(s, [], RW(WN) - .12); face(s, 0, s.L, RW(WN) - .13, RW(N) - .2, 'wall')
menu(we, .7, 2.0, FL + .9, FL + 2.2, 'DRINKS')
roof(W - .25, WING + .25, WN + .32, N + .1, RW(WN + .32), RW(N + .1))

# ---- on the roof: a big cup, and the name ----------------------------------------------------------------------
c = at(-1.9, -.25); z = R(-.25)
tube(c, .1, z - .1, z + .3, 'line', 6)
tube(c, .42, z + .25, z + 1.35, 'cap', 12, r1=.62); tube(c, .5, z + .62, z + 1.02, 'coffee', 12, r1=.585)
tube(c, .68, z + 1.35, z + 1.47, 'teal', 12); tube(c, .6, z + 1.47, z + 1.6, 'teal', 12, r1=.5)
for s in (side(-.9, -.3, 4.4, -.3), side(4.4, -.2, -.9, -.2)):
    box(s, 0, s.L, -.04, .04, z + .15, z + 1.05, 'teal', ''); box(s, -.06, s.L + .06, -.06, .06, z + 1.05, z + 1.13, 'gold', '')
    text(s, s.L / 2, .05, z + .6, 'GYPSY JAVA', .56, 'letter', width=4.7)
for u in (-.4, 3.9): tube(at(u, -.25), .05, z - .1, z + .2, 'line', 5)

# ---- the cover over the tables: four posts and a peaked top, with lights round its edge -------------------------------
P0, P1, Q0, Q1 = 5.3, 10.5, -1.75, 2.35
ring = [(P0, Q0), (P1, Q0), (P1, Q1), (P0, Q1)]; m = ((P0 + P1) / 2, (Q0 + Q1) / 2)
g = max(z_at(at(*q)) for q in ring)
for i in range(4):
    a, b = ring[i], ring[(i + 1) % 4]; s = Side(at(*a), at(*b))
    top = (*at(*m), g + 3.15)
    quad_ = [(*at(*a), g + 2.5), (*at(*b), g + 2.5), top]; poly(quad_, ('canvas', 'canvas2')[i % 2]); poly([(x, y, z_ - .03) for x, y, z_ in quad_[::-1]], 'canvas')
    n = 9
    for k in range(n):                                                          # its scalloped edge
        p, q = s.L * k / n, s.L * (k + 1) / n; mm = ('canvas', 'canvas2')[(k + i) % 2]
        for d, flip in ((.0, False), (-.01, True)):
            pts = [(*s.at(p, d), g + 2.5), (*s.at(p, d), g + 2.3), (*s.at((p + q) / 2, d), g + 2.22), (*s.at(q, d), g + 2.3), (*s.at(q, d), g + 2.5)]
            poly(pts[::-1] if flip else pts, mm)
    for k in range(7):
        c = s.at(s.L * (k + .5) / 7, -.12); tube(c, .05, g + 2.2, g + 2.32, 'bulb', 6)
    c = at(*a); tube(c, .06, z_at(c) - .2, g + 2.5, 'kit', 7); tube(c, .2, z_at(c) - .2, z_at(c) + .25, 'foot', 7)
def picnic(u, v):
    c0, c1 = at(u - .85, v), at(u + .85, v); gg = max(z_at(c0), z_at(c1)); s = Side(c0, c1)
    box(s, 0, s.L, -.38, .38, gg + .7, gg + .77, 'wood', '')
    for o in (-.72, .72): box(s, 0, s.L, o - .14, o + .14, gg + .42, gg + .48, 'wood', '')
    for p in (.25, s.L - .33): box(s, p, p + .08, -.8, .8, gg + .34, gg + .41, 'under', ''); box(s, p, p + .08, -.05, .05, gg - .1, gg + .7, 'under', 'TB')
    c = s.at(s.L * .6, .1); tube(c, .05, gg + .77, gg + .92, 'cap', 7, r1=.065); tube(c, .07, gg + .92, gg + .95, 'coffee', 7)
picnic(6.9, 1.2); picnic(9.1, -.5)
# a string of little flags from the stand's gable to the cover
a, b = (*at(E + .35, -.25), R(-.25) - .1), (*at(*m), g + 3.15)
def rope(t): return tuple(a[i] + (b[i] - a[i]) * t - (.35 * math.sin(math.pi * t) if i == 2 else 0) for i in range(3))
for k in range(8):
    p, q = rope(k / 8 + .01), rope((k + 1) / 8 - .01); low = tuple((p[i] + q[i]) / 2 - (.26 if i == 2 else 0) for i in range(3))
    mm = ('pink', 'gold', 'teal', 'bloom')[k % 4]; poly([p, low, q], mm); poly([q, low, p], mm)

# ---- small things --------------------------------------------------------------------------------------------------
def pot(u, v, k):
    c = at(u, v); gg = z_at(c); tube(c, .22, gg - .15, gg + .42, 'teal', 9, r1=.3)
    K.bush(c, .3, gg + .34, .42, 'leaf', k)
    for j in range(6):
        r, h = (.2, .56) if j % 2 else (.11, .68)
        d = (c[0] + r * math.cos(j * 1.05 + k), c[1] + r * math.sin(j * 1.05 + k)); mm = ('bloom', 'bloom2', 'pink')[(j + k) % 3]
        tube(d, .03, gg + h, gg + h + .07, mm, 6, r1=.085, top=False); tube(d, .085, gg + h + .07, gg + h + .14, mm, 6, r1=.03)
for k, (u, v) in enumerate(((5.0, -2.5), (5.0, 2.0), (-.0, -3.15), (-4.1, -2.4), (.5, 4.9), (10.6, 2.9))): pot(u, v, k)
def a_board(u, v, turn, words):
    c = at(u, v); t = T + math.radians(turn); d = (math.cos(t), math.sin(t)); gg = z_at(c)
    s = Side((c[0] - d[0] * .36, c[1] - d[1] * .36), (c[0] + d[0] * .36, c[1] + d[1] * .36))
    for r in (s, s.flip()):
        box(r, 0, .72, .02, .07, gg, gg + 1.1, 'wood', 'K'); face(r, .05, .67, gg + .16, gg + 1.05, 'board', .08)
        for j, w in enumerate(words): text(r, .36, .09, gg + .86 - .24 * j, w, .13, ('bulb', 'chalk', 'chalk')[j], width=.5)
a_board(11.4, 3.4, 62, ('OPEN', 'HOT', 'COFFEE')); a_board(-5.0, 3.4, -30, ('ICED', 'OR', 'HOT'))
for u, v in ((-4.2, -3.3), (1.0, -3.4), (-4.3, 5.3), (.7, 5.4)): c = at(u, v); tube(c, .1, z_at(c) - .3, z_at(c) + .95, 'yellow', 7)
s = side(W, 1.9, W, .6); gg = z_at(at(W - .5, 1.2)); box(s, .1, 1.1, .1, .75, gg, gg + .75, 'kit', 'B'); box(s, .2, 1.0, .2, .65, gg + .75, gg + .8, 'line', 'B')     # the cooler outside
c = at(W - .55, .1); tube(c, .28, z_at(c) - .1, z_at(c) + .85, 'line', 9); tube(c, .31, z_at(c) + .85, z_at(c) + .93, 'kit', 9)

K.finish('gypsy_java', MATS, __file__, high=5)
