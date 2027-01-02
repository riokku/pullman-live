# Builds Hotel McCoy, the 1959 motel on SE Paradise Street, for Pullman Live (decision 0387): two buildings round a parking lot.
#
# From the 2024 lidar survey: both outlines, every height and the sloping roof over the patio between them. From the aerial
# photo: the white roofs and the solar panels. From photos in WSU's news: charcoal block walls set with raised squares, black
# steel, the flowers and butterfly on black on the north wall, the bold shapes on another wall, and the girl in the rainy forest
# on the west side. The murals are our own simplified paintings on the same subjects, not the artists' drawings (as in decision
# 0237). The doors, walkways, signs, patio things and which wall two of the murals are on are a guess.
#
# usage: python -I hotel_mccoy.py <ground.json> <out.blend> <out.glb>      (the building: 'annex' in the output's name for the second)
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in src/buildingFixes.ts> --grid 4 --margin 20 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<the same name>.glb
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, tube, poly, ground, text, spread, shape

ANNEX = 'annex' in sys.argv[3]
# Their own frame: u runs along Paradise Street, up towards Main Street; v towards the street.
O, T = (-45, 228), math.radians(41)
def on_map(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] - u * math.sin(T) - v * math.cos(T))
MAIN = [(-13, -13), (13, -13), (13, -3), (3.2, -3), (3.2, 2.7), (-3, 2.7), (-3, 16.5), (-13, 16.5)]
SECOND = [(25.2, -12.9), (49.2, -12.9), (49.2, .9), (47, .9), (47, 4.9), (41.2, 4.9), (41.2, .9), (25.2, .9)]
RING = SECOND if ANNEX else MAIN
M = [on_map(*c) for c in RING]; MID = [round(sum(c[i] for c in M) / len(M), 2) for i in (0, 1)]
print('OUTLINE', ', '.join(f'{v:.2f}' for c in M for v in c), 'CENTRE', MID)
def at(u, v): x, z = on_map(u, v); return (x - MID[0], MID[1] - z)
def side(a, b): return Side(at(*a), at(*b))
def on(ring): return [at(*p) for p in ring]
def g(u, v): return ground(*at(u, v))

MATS = {
    'wall': ('stone', rgb(70, 72, 80)), 'boards': ('siding', rgb(66, 68, 76)), 'pale': ('stone', rgb(238, 234, 226)), 'cap': ('iron', rgb(44, 44, 48)),
    'flat': ('flat_roof', rgb(240, 237, 228)), 'frame': ('iron', rgb(48, 48, 52)), 'line': ('iron', rgb(40, 40, 44)), 'kit': ('iron', rgb(184, 186, 184)),
    'glass': ('glass', (0.06, 0.16, 0.2)), 'solar': ('glass', (0.02, 0.05, 0.14)), 'deck': ('stone', rgb(206, 198, 184)), 'wood': ('wood', rgb(186, 126, 74)),
    'trim': ('trim', rgb(248, 242, 228)), 'letter': ('lamp', rgb(255, 250, 236)), 'light': ('lamp', rgb(255, 232, 180)), 'fire': ('lamp', rgb(255, 160, 60)),
    'black': ('trim', rgb(40, 40, 46)), 'navy': ('trim', rgb(38, 58, 112)), 'blue': ('trim', rgb(40, 96, 142)), 'sky': ('trim', rgb(108, 184, 226)),
    'lilac': ('trim', rgb(158, 158, 204)), 'red': ('trim', rgb(206, 44, 46)), 'coral': ('trim', rgb(236, 112, 82)), 'brown': ('trim', rgb(136, 76, 68)),
    'lime': ('trim', rgb(196, 204, 48)), 'white': ('trim', rgb(244, 242, 238)), 'yellow': ('trim', rgb(246, 208, 76)), 'amber': ('trim', rgb(226, 166, 58)),
    'pink': ('trim', rgb(222, 128, 158)), 'plum': ('trim', rgb(140, 36, 66)), 'green': ('trim', rgb(64, 110, 84)), 'green2': ('trim', rgb(110, 152, 96)),
    'dark': ('trim', rgb(30, 62, 58)), 'cream': ('trim', rgb(232, 224, 190)), 'skin': ('trim', rgb(216, 160, 124)), 'teal': ('trim', rgb(44, 140, 142)),
}
R = random.Random(1959)

# ---- painting on walls: flat shapes a hair proud of the block -----------------------------------------------------------------
class Wall:
    """A wall to paint on: x along it, y up from `z`, each new shape over the last."""
    def __init__(self, s, z, w, h): self.s, self.z, self.w, self.h, self.o = s, z, w, h, .02
    def put(self, pts, mat):
        for p, n in (((0, 0), (1, 0)), ((self.w, 0), (-1, 0)), ((0, 0), (0, 1)), ((0, self.h), (0, -1))): pts = K.clip(pts, p, n) if pts else pts
        pts = [p for k, p in enumerate(pts) if math.dist(p, pts[k - 1]) > .01]
        if len(pts) < 3: return
        self.o += .0035; shape(self.s, 0, self.o, [(x, self.z + y) for x, y in pts], mat)
    def spot(self, x, y, a, b, mat, turn=0, n=10):
        c, d = math.cos(turn), math.sin(turn)
        self.put([(x + a * math.cos(t) * c - b * math.sin(t) * d, y + a * math.cos(t) * d + b * math.sin(t) * c) for t in (2 * math.pi * k / n for k in range(n))], mat)
    def petal(self, x, y, long, wide, turn, mat):
        """A petal or leaf from its foot at x, y, pointing along `turn`."""
        c, d = math.cos(turn), math.sin(turn)
        P = [(0, 0), (.25, .32), (.6, .5), (.86, .3), (1, 0), (.86, -.3), (.6, -.5), (.25, -.32)]
        self.put([(x + long * p * c - wide * q * d, y + long * p * d + wide * q * c) for p, q in P[::-1]][::-1], mat)
    def band(self, line, w, mat):
        """A ribbon of paint along a line, smoothed."""
        L = line
        for _ in range(2): L = [L[0]] + [q for a, b in zip(L, L[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))] + [L[-1]]
        for k, (a, b) in enumerate(zip(L, L[1:])):
            t = math.dist(a, b)
            if t < .01: continue
            n = (-(b[1] - a[1]) / t * w / 2, (b[0] - a[0]) / t * w / 2); e = ((b[0] - a[0]) / t * w * .12, (b[1] - a[1]) / t * w * .12)
            o = self.o; self.put([(a[0] - n[0] - e[0], a[1] - n[1] - e[1]), (b[0] - n[0] + e[0], b[1] - n[1] + e[1]), (b[0] + n[0] + e[0], b[1] + n[1] + e[1]), (a[0] + n[0] - e[0], a[1] + n[1] - e[1])], mat)
            if k < len(L) - 2: self.o = o + .0004

def flowers(w):
    """A bouquet in the old Dutch way on black, with a speckled butterfly."""
    w.put([(0, 0), (w.w, 0), (w.w, w.h), (0, w.h)], 'black'); X = w.w
    for a in ([(X * .5, 0), (X * .52, 3), (X * .8, 7.2)], [(X * .48, 0), (X * .42, 3), (X * .3, 6.8)], [(X * .5, 0), (X * .6, 2.2), (X * .88, 4)], [(X * .46, 0), (X * .3, 2.5), (X * .12, 4.6)]): w.band(a, .16, 'green')
    for x, y, l, t in ((.55, 1.5, 2.1, .9), (.45, 2.2, 2.0, 2.3), (.66, 4.4, 1.7, 1.9), (.38, 4.4, 1.9, 1.0), (.75, 2.6, 1.6, .2), (.25, 2.8, 1.7, 2.9)): w.petal(X * x, y, l, .55, t, ('green', 'green2')[int(y * 2) % 2])
    def tulip(x, y, s, a, b):
        for t, m in ((1.95, a), (1.2, a), (1.57, b)): w.petal(x, y, 2.5 * s, 1.15 * s, t, m)
        for t in (1.75, 1.57, 1.4): w.petal(x, y + .35 * s, 1.7 * s, .16 * s, t, a if t == 1.57 else b)
    def daffodil(x, y, s, turn=0):
        for k in range(6): w.petal(x, y, 1.25 * s, .75 * s, turn + k * math.pi / 3, ('yellow', 'amber')[k % 2] if k < 3 else 'yellow')
        w.spot(x, y, .5 * s, .46 * s, 'amber'); w.spot(x + .05, y + .05, .33 * s, .3 * s, 'yellow'); w.spot(x + .05, y + .05, .14 * s, .13 * s, 'amber')
    def lily(x, y, s, m, c):
        for k in range(7): w.petal(x, y, 1.1 * s, .55 * s, .2 + k * 2 * math.pi / 7, m)
        w.spot(x, y, .24 * s, .24 * s, c)
    tulip(X * .8, 5.4, 1.05, 'red', 'white'); tulip(X * .17, 4.7, .8, 'plum', 'pink')
    daffodil(X * .43, 6.3, 1.25, .2); daffodil(X * .56, 4.5, 1.05, .6); daffodil(X * .29, 3.3, .85)
    lily(X * .88, 3.5, 1.15, 'white', 'yellow'); lily(X * .68, 2.5, 1.0, 'pink', 'plum'); lily(X * .47, 1.7, 1.1, 'plum', 'amber'); lily(X * .9, 1.2, .95, 'white', 'yellow'); lily(X * .68, .8, .7, 'coral', 'yellow')
    x, y = X * .2, 1.5                                            # the butterfly
    for t, l, b in ((1.95, 2.3, 1.6), (2.75, 1.7, 1.3)): w.petal(x, y, l, b, t, 'cream'); w.petal(x, y, l * .84, b * .66, t, 'amber')
    for t, d in ((1.95, .8), (1.95, 1.3), (1.8, 1.65), (2.1, 1.7), (2.75, .7), (2.7, 1.15)): w.spot(x + d * math.cos(t), y + d * math.sin(t), .12, .12, 'black', n=7)
    w.petal(x - .25, y - .3, 1.4, .3, .75, 'cream'); w.spot(x + .62, y + .55, .17, .17, 'cream', n=8); w.spot(x + .68, y + .6, .06, .06, 'black', n=6)
    for t in (1.1, .7): w.band([(x + .7, y + .65), (x + .7 + .9 * math.cos(t), y + .65 + 1.0 * math.sin(t))], .04, 'cream')

def bold(w):
    """Ribbons, scallops and points in strong colours, and the wall's raised squares painted in turn."""
    w.put([(0, 0), (w.w, 0), (w.w, w.h), (0, w.h)], 'white'); X, Y = w.w, w.h
    w.put([(0, 0), (X * .2, 0), (X * .1, Y * .5), (0, Y * .6)], 'red'); w.put([(X * .28, 0), (X * .55, 0), (X * .42, Y * .55)], 'red'); w.put([(X * .5, Y), (X * .78, Y), (X * .58, Y * .5)], 'coral'); w.put([(X * .8, Y), (X, Y), (X, Y * .4)], 'sky')
    w.band([(-.5, Y * .95), (X * .12, Y * .7), (X * .1, Y * .4), (X * .24, Y * .3), (X * .3, -.4)], 1.5, 'navy'); w.band([(X * .1, Y + .4), (X * .2, Y * .62), (X * .33, Y * .5), (X * .36, Y * .24)], 1.25, 'brown')
    w.band([(X * .24, Y * .5), (X * .44, Y + .4)], 1.2, 'blue'); w.band([(X * .36, Y * .4), (X * .58, Y + .3)], .9, 'sky'); w.band([(X * .44, Y * .6), (X * .62, Y * .2), (X * .76, -.4)], 1.3, 'blue')
    w.band([(X * .6, Y * .1), (X * .68, Y * .55), (X * .82, Y * .62), (X * .9, Y * .25), (X, Y * .15)], 1.2, 'navy'); w.band([(X * .84, -.4), (X * .9, Y * .35), (X * .8, Y * .7), (X * .9, Y + .4)], 1.0, 'red'); w.band([(X * .14, -.3), (X * .2, Y * .2), (X * .4, Y * .12), (X * .46, -.3)], 1.0, 'lime')
    for cx, cy, r, m in ((.4, .32, .6, 'coral'), (.56, .72, .7, 'lilac'), (.72, .3, .65, 'lime'), (.07, .2, .6, 'lilac')):
        for k in range(5): w.spot(X * cx + r * math.cos(k * .8), Y * cy + r * math.sin(k * .8), r * .6, r * .6, m, n=9)
    cols = ('coral', 'sky', 'lilac', 'lime'); n, rows = int(X / 1.55), int((Y - .5) / 1.35)
    for i in range(n):
        for j in range(rows):
            s, y = (i + .5) * X / n, .9 + j * (Y - 1.1) / rows; box(w.s, s - .33, s + .33, 0, .2, w.z + y - .3, w.z + y + .3, cols[(i + j * 3) % 4], 'K')

def forest(w):
    """A girl in a yellow raincoat looking up in a tall green forest, in the rain."""
    X, Y = w.w, w.h; w.put([(0, 0), (X, 0), (X, Y), (0, Y)], 'dark')
    for k in range(9): w.spot(X * (k + .5) / 9, Y * .82 + .5 * (k % 3), X / 11, 1.0 + .3 * (k % 2), ('green', 'teal')[k % 2], n=9)
    w.spot(X * .56, Y * .74, 1.9, 1.2, 'green2'); w.spot(X * .56, Y * .76, 1.1, .7, 'cream')
    for k, f in enumerate((.04, .16, .3, .42, .7, .83, .95)):
        x, t = X * f, (.34, .22, .28)[k % 3]; w.put([(x - t * 1.7, 0), (x + t * 1.7, 0), (x + t, Y * .25), (x + t * .8, Y), (x - t * .8, Y), (x - t, Y * .25)], ('brown', 'black')[k % 2])
    w.band([(-.3, .25), (X * .3, .55), (X * .7, .3), (X + .3, .6)], 1.1, 'green')
    for k in range(int(X / .8)):                                   # ferns
        x = .4 + k * .8
        for t in (2.5, 2.0, 1.57, 1.1, .65): w.petal(x, .3 + .25 * (k % 2), .95 + .35 * (k % 3), .2, t, ('green2', 'green', 'teal')[(k + int(t * 2)) % 3])
    x = X * .56; w.put([(x - .75, .5), (x + .75, .5), (x + .42, 2.3), (x - .42, 2.3)], 'yellow'); w.petal(x - .3, 2.1, 1.2, .34, -2.2, 'amber'); w.petal(x + .3, 2.1, 1.25, .34, .9, 'amber')
    w.spot(x + 1.1, 3.1, .13, .13, 'skin', n=7); w.spot(x, 2.72, .5, .52, 'amber'); w.spot(x + .07, 2.76, .34, .37, 'brown'); w.spot(x + .12, 2.72, .25, .29, 'skin')
    for e in (.02, .22): w.spot(x + e, 2.78, .035, .045, 'black', n=6)
    w.spot(x + .13, 2.6, .06, .03, 'red', n=6); w.put([(x - .35, .05), (x - .08, .05), (x - .08, .5), (x - .35, .5)], 'red'); w.put([(x + .08, .05), (x + .35, .05), (x + .35, .5), (x + .08, .5)], 'red')
    for k in range(int(X * 2.2)): a, b = R.uniform(0, X), R.uniform(3, Y); w.put([(a, b), (a + .04, b), (a - .08, b + .5), (a - .12, b + .5)], 'sky')

def kind(w):
    w.put([(0, 0), (w.w, 0), (w.w, w.h), (0, w.h)], 'teal'); X, Y = w.w, w.h; c = (X / 2, Y * .36)
    for k in range(13): t = math.pi * k / 12; w.put([c, (c[0] + 9 * math.cos(t - .1), c[1] + 9 * math.sin(t - .1)), (c[0] + 9 * math.cos(t + .1), c[1] + 9 * math.sin(t + .1))], ('yellow', 'coral')[k % 2])
    w.spot(*c, 1.5, 1.5, 'amber', n=16); w.put([(0, 0), (X, 0), (X, Y * .36), (0, Y * .36)], 'plum')
    for k in range(5): w.petal(.6 + k * (X - 1.2) / 4, .15, 1.2, .5, 1.57, ('pink', 'lime')[k % 2])
    text(w.s, X / 2, w.o + .02, w.z + Y * .72, 'BE', .95, 'white', edge=.07, edge_mat='plum'); text(w.s, X / 2, w.o + .02, w.z + Y * .5, 'AMABLE', .85, 'white', width=X * .82, edge=.07, edge_mat='plum')

# ---- building -----------------------------------------------------------------------------------------------------------------
K.FOOT[0] = 0.0
DOORS = ('teal', 'yellow', 'coral', 'sky', 'lime', 'pink')
def raised(s, z0, z1, a=0, b=None):
    """The raised squares of the block walls."""
    b = s.L if b is None else b; n = max(1, int((b - a) / 1.55)); rows = max(1, int((z1 - z0) / 1.35))
    for i in range(n):
        for j in range(rows): c, z = a + (i + .5) * (b - a) / n, z0 + (j + .5) * (z1 - z0) / rows; box(s, c - .33, c + .33, 0, .13, z - .3, z + .3, 'wall', 'K')
def room(s, c, z, k):
    """A room's bright door, its number light, and a wide window beside it with curtains."""
    box(s, c - 1.62, c - .6, 0, .05, z, z + 2.12, 'cap', 'KB'); face(s, c - 1.54, c - .68, z + .02, z + 2.04, DOORS[k % 6], .07); face(s, c - .84, c - .76, z + .95, z + 1.05, 'kit', .09)
    tube(s.at(c - .38, .12), .07, z + 1.75, z + 1.98, 'light', 6)
    box(s, c - .2, c + 1.6, 0, .05, z + .62, z + 2.12, 'cap', 'K'); face(s, c - .12, c + 1.52, z + .7, z + 2.04, 'glass', .07); face(s, c + .66, c + .74, z + .7, z + 2.04, 'cap', .085)
    for a, b in ((c - .12, c + .18), (c + 1.22, c + 1.52)): face(s, a, b, z + .7, z + 2.04, 'trim', .08)
def rooms(s, z, a, b, k0=0):
    n = max(1, int((b - a) / 3.7))
    for k in range(n): room(s, a + (k + .5) * (b - a) / n, z, k + k0)
def walkway(s, a, b, z, top, d=1.5, rail=True):
    """A black steel walkway along an upper floor, on posts that go up to the eaves."""
    box(s, a, b, 0, d, z - .16, z, 'cap', 'K'); poly([(*p, z + .012) for p in K.rect(s, a, b, 0, d)], 'deck')
    n = max(1, round((b - a) / 3.6))
    for k in range(n + 1):
        c = s.at(a + .08 + (b - a - .16) * k / n, d - .08); tube(c, .07, ground(*c) - .3, top, 'line', 6)
    for r in (.5, 1.02): box(s, a, b, d - .1, d - .05, z + r, z + r + .05, 'line', '')
    for k in range(int((b - a) / .42)): p = a + .2 + k * .42; q = s.part(p, p + .05, d - .07); face(q, 0, .05, z, z + 1.02, 'line'); face(q.flip(), 0, .05, z, z + 1.02, 'line')
def roof(ring, top, over=.5):
    """The flat white roof with its thin black edge, reaching out over the walls."""
    out = K.inset(on(ring), -over); n = len(out)
    for a, b in zip(out, out[1:] + out[:1]): face(Side(a, b), 0, Side(a, b).L, top - .28, top, 'cap')
    spread(out, top, 'flat'); IN = on(ring)
    for i in range(n): j = (i + 1) % n; poly([(*out[i], top - .28), (*IN[i], top - .28), (*IN[j], top - .28), (*out[j], top - .28)], 'trim')
def stair(a, b, z0, z1, w=1.1):
    """Open black steps from a (foot) to b (head)."""
    n = max(3, round((z1 - z0) / .2)); m = Side(a, b); run = m.L / n
    for k in range(n): box(m, k * run, (k + 1) * run + .04, -w / 2, w / 2, z0 + (k + 1) * (z1 - z0) / n - .06, z0 + (k + 1) * (z1 - z0) / n, 'deck', '')
    for o in (-w / 2, w / 2):
        p, q = m.at(0, o), m.at(m.L, o)
        for lo, hi in ((-.1, .1), (.95, 1.02)): P = [(*p, z0 + lo), (*q, z1 + lo), (*q, z1 + hi), (*p, z0 + hi)]; poly(P, 'line'); poly(P[::-1], 'line')
def unit(u, v, top):
    s = side((u, v), (u + 1.1, v)); box(s, 0, 1.1, -.5, .5, top, top + .8, 'kit', 'B'); tube(s.at(.55), .36, top + .8, top + .85, 'line', 8)

sides = [side(a, b) for a, b in zip(RING, RING[1:] + RING[:1])]
if not ANNEX:
    G = g(-8, 16.5) + .05; F2, F3, TOP = G + 2.85, G + 5.7, G + 8.55
    back, end, rear, turn, lobby, lot, street, west = sides
    for s in sides: holed(s, K.ZB, TOP - .28, [], 'boards' if s in (turn, rear) else 'wall')
    flowers(Wall(street, G + .02, street.L, 8.2))
    # the west side: bold shapes at the street end, the forest behind
    bold(Wall(west.part(0, 15.4), max(g(-13, 1), g(-13, 16)) - .6, 15.4, TOP - .3 - max(g(-13, 1), g(-13, 16)) + .6)); w0 = g(-13, -13) + .05
    forest(Wall(west.part(15.6, west.L), w0, west.L - 15.6, TOP - .3 - w0))
    for z in (F2, F3): rooms(lot, z, .3, lot.L - .5, 1 if z == F2 else 4); rooms(rear, z, .3, rear.L - .2, 2 if z == F2 else 0)
    room(lot, lot.L - 2.1, G + .15, 3)
    walkway(lot, .0, lot.L + .2, F3, TOP - .28); walkway(rear, 0, rear.L, F3, TOP - .28); walkway(lot, 1.5, lot.L + .2, F2, F3)
    stair(at(-.7, 8.2), at(-.7, 4.4), g(-.7, 8.4), F2)
    stair(at(8.4, -.9), at(4.6, -.9), g(8.4, -.9), F3); box(rear, rear.L - 1.4, rear.L, 1.4, 2.7, F3 - .16, F3, 'cap', '')
    # the lobby, under its sign
    zl = max(g(0, 3.2), g(3, 3)) + .08
    a, b = .7, lobby.L - .7; face(lobby, a - .1, b + .1, zl, zl + 2.75, 'cap', .03); face(lobby, a, b, zl + .05, zl + 2.65, 'glass', .05)
    for k in range(5): c = a + (b - a) * k / 4; face(lobby, c - .05, c + .05, zl, zl + 2.7, 'cap', .07)
    box(lobby, a - .3, b + .3, 0, 1.5, zl + 2.75, zl + 2.95, 'cap', 'K')
    face(lobby, .1, lobby.L - .1, zl + 3.1, TOP - .35, 'coral', .04); text(lobby, 2.3, .07, zl + 4.55, 'HOTEL', .55, 'letter'); text(lobby, 2.3, .07, zl + 3.7, 'McCOY', .8, 'letter', width=3.2)
    for s in (back, end):
        raised(s, F3 + .5, TOP - .4)
        for k in range(int(s.L / 4)):
            c = (k + .5) * s.L / int(s.L / 4)
            z = F3 - .05; box(s, c - .8, c + .8, 0, .05, z - 1.9, z - .7, 'trim', 'K'); face(s, c - .7, c + .7, z - 1.8, z - .8, 'glass', .07)
    roof(MAIN, TOP)
    for k in range(4):                                                # the solar panels, in four rows
        for j in range(4):
            u0, v0 = -10.6 + k * 1.75, 4.2 + j * 1.9
            P = [(*at(u0, v0), TOP + .12), (*at(u0 + 1.25, v0), TOP + .5), (*at(u0 + 1.25, v0 + 1.8), TOP + .5), (*at(u0, v0 + 1.8), TOP + .12)]; poly(P, 'solar')
            poly(P[::-1], 'line'); tube(at(u0 + 1.2, v0 + .9), .04, TOP, TOP + .46, 'line', 5)
    for u, v in ((-8, -7), (1, -9), (8, -8), (-1, 0)): unit(u, v, TOP)
    # the tall sign by the street
    c = at(4.2, 14.9); gz = ground(*c)
    for d in (-.55, .55): tube(at(4.2, 14.9 + d), .07, gz - .3, gz + 6.3, 'line', 6)
    b = side((4.2, 16.3), (4.2, 13.5)); L = b.L
    box(b, 0, L, -.16, .16, gz + 4.5, gz + 6.2, 'teal', ''); box(b, .25, L - .25, -.14, .14, gz + 3.0, gz + 4.4, 'trim', ''); box(b, .7, L - .7, -.14, .14, gz + 2.3, gz + 2.9, 'coral', '')
    for s in (b, b.flip()):
        text(s, L / 2, .18, gz + 5.72, 'HOTEL', .42, 'letter'); text(s, L / 2, .18, gz + 5.02, 'McCOY', .62, 'letter', width=2.3)
        for k, t in enumerate(('REST!', 'RELAX!', 'REFRESH!')): text(s, L / 2, .16, gz + 4.16 - k * .43, t, .27, 'plum')
        text(s, L / 2, .16, gz + 2.6, 'OPEN', .26, 'letter')
    tube(c, .05, gz + 6.2, gz + 6.95, 'line', 5)
    for k in range(3): s = Side(at(4.2 - .6 * math.cos(k * 1.047), 14.9 - .6 * math.sin(k * 1.047)), at(4.2 + .6 * math.cos(k * 1.047), 14.9 + .6 * math.sin(k * 1.047))); box(s, 0, 1.2, -.03, .03, gz + 6.9, gz + 6.97, 'light', '')
    tube(c, .2, gz + 6.8, gz + 7.1, 'light', 8)
    # the moon deck: a covered patio with fire pits, Adirondack chairs and a telescope, under a sloping black roof
    u0, u1, v0, v1 = 13.5, 19, -12.4, -4.6; zd = max(g(u, v) for u in (u0, u1) for v in (v0, v1)) + .12
    r = on([(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for a, b in zip(r, r[1:] + r[:1]): box(Side(a, b), 0, Side(a, b).L, -.12, .02, zd - 1.6, zd, 'wood', 'B')
    spread(r, zd + .01, 'deck')
    h0, h1 = TOP - 2.4, TOP - 2.85
    R0 = [(*at(u0 - .3, v0 - .3), h0), (*at(u1 + .4, v0 - .3), h1), (*at(u1 + .4, v1 + .4), h1), (*at(u0 - .3, v1 + .4), h0)]
    poly(R0, 'cap'); poly([(x, y, z - .18) for x, y, z in R0][::-1], 'wood')
    for a, b in zip(R0, R0[1:] + R0[:1]): poly([(a[0], a[1], a[2] - .2), (b[0], b[1], b[2] - .2), b, a], 'cap')
    for u, v in ((u0 + .2, v0 + .2), (u1 - .1, v0 + .2), (u1 - .1, v1 - .1), (u0 + .2, v1 - .1)): tube(at(u, v), .08, zd - .2, h0 - .2 if u < 15 else h1 - .15, 'line', 6)
    for cu, cv in ((15.0, -6.8), (17.3, -10.4)):
        c = at(cu, cv); tube(c, .5, zd, zd + .4, 'wall', 10); tube(c, .36, zd + .4, zd + .43, 'black', 10)
        for k in range(5): q = at(cu + .17 * math.cos(k * 1.26), cv + .17 * math.sin(k * 1.26)); tube(q, .1, zd + .42, zd + .68 + .1 * (k % 2), 'fire', 5, r1=0)
        for k in range(4):                                            # chairs, facing the fire
            t = .5 + k * math.pi / 2; m = (cu + 1.35 * math.cos(t), cv + 1.35 * math.sin(t)); e = (-math.sin(t) * .32, math.cos(t) * .32)
            s = Side(at(m[0] + e[0], m[1] + e[1]), at(m[0] - e[0], m[1] - e[1])); mm = DOORS[(k + int(cu)) % 6]
            box(s, 0, .64, -.3, .3, zd + .26, zd + .33, mm, ''); box(s, .03, .61, -.36, -.28, zd + .3, zd + 1.02, mm, '')
            for p in (0, .58): box(s, p, p + .07, -.3, .32, zd + .5, zd + .55, mm, ''); box(s, p, p + .07, .2, .28, zd, zd + .5, mm, 'TB')
    c = at(18.2, -5.4)
    for k in range(3): t = k * 2.094; q = Side(c, (c[0] + .4 * math.cos(t), c[1] + .4 * math.sin(t))); P = [(*q.a, zd + 1.1), (*q.b, zd), (*q.b, zd + .05), (*q.a, zd + 1.16)]; poly(P, 'wood'); poly(P[::-1], 'wood')
    q = Side(c, (c[0] + .7, c[1] + .5))
    for s in (q, q.flip()): a, b = (0, .55) if s is q else (.55, 0); P = [(*s.a, zd + 1.05 + a), (*s.b, zd + 1.05 + b), (*s.b, zd + 1.25 + b), (*s.a, zd + 1.25 + a)]; poly(P, 'white')
    for k in range(7): tube(at(u0 + .5 + k * .8, v1 - .05), .06, h0 - .5 - k * .06, h0 - .36 - k * .06, 'light', 5)
    K.finish('hotel_mccoy', MATS, __file__, high=10)
else:
    G = max(g(u, 1.3) for u in (26, 33, 40)) + .08; F2, TOP = G + 2.85, G + 5.85
    back, east, n1, in1, wing, in2, lot, west = sides
    for s in sides: holed(s, K.ZB, TOP - .28, [], 'boards' if s is lot else 'wall')
    for z, k in ((G, 0), (F2, 3)): rooms(lot, z, .4, lot.L - .3, k)
    walkway(lot, 0, lot.L, F2, TOP - .28); stair(at(29.9, 3.0), at(26.1, 3.0), g(29.9, 3), F2); box(lot, lot.L - 1.5, lot.L, 1.45, 2.8, F2 - .16, F2, 'cap', '')
    zw = g(44, 5.2) + .05; kind(Wall(wing, zw, wing.L, TOP - .3 - zw)); raised(west, G + .4, TOP - .4); raised(in2, G + .4, TOP - .4); raised(east, G + .8, TOP - .4)
    for k in range(6):
        c = (k + .5) * back.L / 6
        box(back, c - .8, c + .8, 0, .05, F2 + .8, F2 + 2.0, 'trim', 'K'); face(back, c - .7, c + .7, F2 + .9, F2 + 1.9, 'glass', .07)
    roof(SECOND, TOP)
    for u, v in ((29, -6), (36, -8), (44, -5)): unit(u, v, TOP)
    K.finish('hotel_mccoy_annex', MATS, __file__, high=8)
