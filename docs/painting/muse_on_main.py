# Builds Muse on Main, the apartments at 455 E Main Street, for Pullman Live (decision 0386).
#
# From the 2024 lidar survey: three wings joined along the east side, two raised courtyards between them, the links across
# the courtyards' west ends, the stair slot up from the street, the lower roof deck at the north-east corner, and every height.
# From the aerial photo: the white roofs and their machines, and the pale framed bays along the south side.
# No street photo was used: the colours, windows, shopfronts, signs and everything in the courtyards are a guess.
#
# usage: python -I muse_on_main.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in public/data/map.json> --grid 4 --margin 20 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/muse_on_main.glb
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, tube, poly, ground, text, spread

# Its own frame: u runs east along Main Street, v north towards it. The middle is where the map seats it.
O, T, MID = (-104, 200), math.radians(-3.6), (-102.38, 217.99)
def at(u, v):
    return (O[0] + u * math.cos(T) - v * math.sin(T) - MID[0], MID[1] - (O[1] - u * math.sin(T) - v * math.cos(T)))
def side(a, b): return Side(at(*a), at(*b))
def around(ring): return [side(a, b) for a, b in zip(ring, ring[1:] + ring[:1])]
def on(ring): return [at(*p) for p in ring]

MATS = {
    'wall': ('siding', rgb(196, 188, 172)), 'brick': ('brick', rgb(168, 82, 62)), 'dark': ('siding', rgb(92, 98, 108)), 'gold': ('siding', rgb(214, 160, 78)),
    'foot': ('stone', rgb(150, 142, 130)), 'cap': ('trim', rgb(248, 242, 228)), 'flat': ('flat_roof', rgb(238, 234, 224)), 'frame': ('iron', rgb(56, 56, 58)),
    'line': ('iron', rgb(88, 88, 92)), 'kit': ('iron', rgb(184, 186, 184)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'blind': ('trim', rgb(240, 226, 196)),
    'deck': ('stone', rgb(214, 204, 186)), 'wood': ('wood', rgb(186, 126, 74)), 'awning': ('trim', rgb(52, 122, 122)), 'red': ('trim', rgb(206, 92, 58)),
    'sun': ('trim', rgb(236, 180, 72)), 'sign': ('trim', rgb(56, 62, 74)), 'letter': ('lamp', rgb(255, 250, 236)), 'light': ('lamp', rgb(255, 232, 180)),
    'leaf': ('trim', rgb(72, 122, 62)), 'leaf2': ('trim', rgb(112, 148, 70)), 'mulch': ('wood', rgb(132, 88, 66)), 'dock': ('iron', rgb(150, 152, 152)),
}
R = random.Random(455)
W, E, S, N = -32.8, 33.3, -30.6, 29.85
FL = ground(*at(W, N)) + .12
# the floors, from the survey: the courtyards 8 m above Main Street, the roof at 17.6, the north-east deck a floor lower
F2, F3, F4, F5, TOP = (FL + h for h in (4.6, 8.0, 11.2, 14.4, 17.6))
EDGE = TOP + .45
K.FOOT[0] = 0.0
B0, B1 = -25.0, -21.5                       # the links across the courtyards' west ends
C1, C2 = (7.2, 13.2), (-14.8, -8.6)         # the courtyards, south to north

def window(s, c, z, w=1.7, h=1.9, trim='cap', warm=True):
    """One flat's window: its pale surround, the glass and its bars, a sill, and sometimes a blind part way down."""
    a, b, lo, hi = c - w / 2, c + w / 2, z + .75, z + .75 + h
    face(s, a - .1, b + .1, lo - .1, hi + .12, trim, .03); face(s, a, b, lo, hi, 'glass', .05)
    face(s, c - .035, c + .035, lo, hi, 'frame', .07)
    k = R.random()
    if warm and k < .42: face(s, a, b, hi - h * (.28 + k), hi, 'blind', .06)
    box(s, a - .16, b + .16, 0, .16, lo - .16, lo - .08, trim, 'KB')
def row(s, s0, s1, floors, pitch=3.3, **kw):
    n = max(1, round((s1 - s0) / pitch))
    for z in floors:
        for k in range(n): window(s, s0 + (s1 - s0) * (k + .5) / n, z, **kw)
def bay(s, a, b, lo, hi, floors, mat='dark'):
    """A pale frame standing out from the wall round two windows a floor, as on the south side in the aerial photo."""
    o = .45
    box(s, a, a + .4, 0, o, lo, hi, 'cap', 'K'); box(s, b - .4, b, 0, o, lo, hi, 'cap', 'K')
    box(s, a + .4, b - .4, 0, o, hi - .4, hi, 'cap', 'KLR'); box(s, a + .4, b - .4, 0, o, lo, lo + .3, 'cap', 'KLR')
    holed(s, lo + .3, hi - .4, [], mat, a + .4, b - .4, out=.06)
    i = s.part(0, s.L, .07)
    row(i, a + .6, b - .6, floors, pitch=(b - a - 1.2) / 2, w=2.1, trim='cap')
    for z in floors[1:]: face(i, a + .4, b - .4, z - .12, z + .12, 'cap', .02)
def skin(s, lo, hi, mat, s0=0, s1=None):
    holed(s, lo, hi, [], mat, s0, s1)

UPPER = [(W, S), (7.5, S), (16.0, -27.1), (E, -9.8), (E, 22.6), (24.6, 22.6), (24.6, N), (W, N), (W, C1[1]), (B0, C1[1]), (B0, C1[0]), (W, C1[0]),
         (W, C2[1]), (B0, C2[1]), (B0, C2[0]), (W, C2[0])]
COURT1 = [(B1, C1[0]), (B1, C1[1]), (21, C1[1]), (21, C1[0])]
COURT2 = [(B1, C2[0]), (B1, C2[1]), (22.6, C2[1]), (16.4, C2[0])]
north, n_east, n_deck = side((24.6, N), (W, N)), side((E, 22.6), (24.6, 22.6)), side((24.6, 22.6), (24.6, N))
south, bend, slant, east = side((W, S), (7.5, S)), side((7.5, S), (16, -27.1)), side((16, -27.1), (E, -9.8)), side((E, -9.8), (E, 22.6))
W1, W2, W3 = side((W, N), (W, C1[1])), side((W, C1[0]), (W, C2[1])), side((W, C2[0]), (W, S))

# ---- the two street floors, in brick ------------------------------------------------------------------------------------
main = side((E, N), (W, N)); low_east = side((E, -9.8), (E, N))
shops, x = [], 1.0
while x < 62: shops.append((x, x + 4.3)); x += 5.05
lobby = 7
holes = [(a, b, FL + (.0 if k in (2, 5, lobby, 10) else .55), FL + 3.5) for k, (a, b) in enumerate(shops)]
holed(main, K.ZB, F3, holes, 'brick')
for k, (a, b) in enumerate(shops):
    if k in (2, 5, lobby, 10):
        m = (a + b) / 2
        for p, q in ((a, m - .95), (m + .95, b)): K.glazing(main, p, q, FL, FL + 3.5, 1, [.72], wall_mat='cap')
        K.glass_doors(main, m - .95, m + .95, FL, 2.5); K.glazing(main, m - .95, m + .95, FL + 2.5, FL + 3.5, 1, 1, wall_mat='cap')
    else: K.glazing(main, a, b, FL + .55, FL + 3.5, 3, [.72], sill='cap', wall_mat='cap')
    c = main.at((b + .375 if k < len(shops) - 1 else b - .2), .2)
    if k % 2: tube(c, .09, FL + 2.5, FL + 2.85, 'light', 7)
    if k != lobby:                          # a sloping awning, its valance cut in steps
        mat = ('awning', 'sun', 'awning', 'red')[k % 4]; P = lambda s, o, z: (*main.at(s, o), z)
        poly([P(a - .1, 1.3, FL + 3.0), P(b + .1, 1.3, FL + 3.0), P(b + .1, .05, FL + 3.75), P(a - .1, .05, FL + 3.75)], mat)
        poly([P(a - .1, .05, FL + 3.7), P(b + .1, .05, FL + 3.7), P(b + .1, 1.3, FL + 2.95), P(a - .1, 1.3, FL + 2.95)], mat)
        for j in range(7): w = (b - a + .2) / 7; face(main, a - .1 + j * w, a - .1 + (j + 1) * w, FL + (2.74 if j % 2 else 2.64), FL + 3.0, 'cap' if j % 2 else mat, 1.3)
a, b = shops[lobby]
box(main, a - .5, b + .5, 0, 2.2, FL + 3.65, FL + 3.9, 'sign', 'K'); text(main, (a + b) / 2, 2.1, FL + 4.26, 'MUSE ON MAIN', .56, 'letter', width=4.6)
box(main, a - .3, b + .3, 2.0, 2.08, FL + 3.9, FL + 4.6, 'sign', 'B')
box(main, 0, main.L, 0, .12, F2 - .3, F2 - .02, 'cap', 'K'); row(main, 1.2, main.L - 1.2, [F2], 3.3)
# the tall sign on the corner by the lights
q = main.part(main.L - 1.15, main.L - .85); box(q, 0, .3, .1, 1.5, F2 + .3, F4 + 1.9, 'sign')
for f in (side((W + .85, N + 1.5), (W + .85, N + .1)), side((W + 1.15, N + .1), (W + 1.15, N + 1.5))):
    for k, ch in enumerate('MUSE'): text(f, f.L / 2, .01, F4 + 1.1 - k * 1.45, ch, 1.0, 'letter')
# the east, south and west walls of these floors
skin(low_east, K.ZB, F3, 'brick'); row(low_east, 1.5, low_east.L - 1.5, [F2], 4.2, warm=False)
for s in (south, bend, slant):
    skin(s, K.ZB, F3, 'brick'); box(s, 0, s.L, 0, .12, F3 - .2, F3 + .05, 'cap', 'K')
garage = (W2.L / 2 - 2.9, W2.L / 2 + 2.9)
gz = ground(*W2.at(W2.L / 2, .5)) + .05
for s in (W1, W2, W3):
    cut = [(*garage, gz, gz + 3.1)] if s is W2 else []
    holed(s, K.ZB, F3, cut, 'brick'); box(s, 0, s.L, 0, .12, F3 - .2, F3 + .05, 'cap', 'K')
    if cut:
        K.roll_door(s, *garage, gz, gz + 3.1); box(s, garage[0] - .4, garage[1] + .4, 0, .5, gz + 3.1, gz + 3.75, 'sign', 'K')
        text(s, W2.L / 2, .52, gz + 3.43, 'PARKING', .36, 'letter')
    row(s, .8, s.L - .8, [F2], 3.3)
    for c in ([2.2, 5.4, s.L - 5.4, s.L - 2.2] if s is W2 else [s.L * f for f in (.2, .5, .8)]):   # slatted openings to the parking
        g = max(ground(*s.at(c, .5)) + .9, FL + 1.3); face(s, c - 1, c + 1, g, g + 1.6, 'frame', .03)
        for j in range(6): face(s, c - .95, c + .95, g + .08 + j * .26, g + .2 + j * .26, 'kit', .05)
skin(side((W, C1[1]), (W, C1[0])), K.ZB, F3 + .9, 'brick')
for s, sp in ((south, [(7.4, 14.9), (23, 30.6)]), (slant, [(1, 8.6), (16, 23)]), (bend, [(0, 9)])):    # the parking's openings on the south side
    for a, b in sp:
        for c in (a + 1.6, b - 1.6) if b - a > 5 else ((a + b) / 2,):
            g = ground(*s.at(c, .5)) + .8
            if g + 1.3 < F2 + .4:
                face(s, c - 1.1, c + 1.1, g, g + 1.3, 'frame', .03)
                for j in range(5): face(s, c - 1.05, c + 1.05, g + .07 + j * .25, g + .19 + j * .25, 'kit', .05)

# ---- the flats above ----------------------------------------------------------------------------------------------------
UP3 = [F3, F4, F5]
def long_wall(s, bays, mats=('wall',), low=F3, floors=UP3, top=TOP):
    """A street wall: framed bays where given, and painted boards with windows between."""
    p = 0
    for k, (a, b) in enumerate([*bays, (s.L, s.L)]):
        if a - p > .05:
            m = mats[k % len(mats)]; skin(s, low, top, m, p, a)
            if a - p > 2: row(s, p + .3, a - .3, floors, 3.3)
        if b > a: skin(s, low, top, 'wall', a, b); bay(s, a, b, low - .1, top + .45, floors, ('dark', 'gold')[k % 2])
        p = b
# (the brick reaches up to F3, so windows on the second floor of the south side go on it)
for s in (south, bend, slant): row(s, .6, s.L - .6, [F2], 3.3 if s is not bend else 4)
long_wall(south, [(.25, 7.0), (15.6, 22.9), (31.2, 38.0)])          # the three bays the aerial photo shows
long_wall(bend, []); long_wall(slant, [(8.8, 15.6)]); long_wall(east, [], low=F3)
long_wall(north, [(7, 13.6), (21.5, 28.1), (36, 42.6), (50.6, 57.2)])
long_wall(n_east, [], low=F5, floors=[F5]); long_wall(n_deck, [], low=F5, floors=[F5])
long_wall(W1, [(1.2, 8.0)]); long_wall(W2, [(4.4, 11.4)]); long_wall(W3, [(1.0, 8.0)])
deck_n, deck_e = side((E, N), (24.6, N)), side((E, 22.6), (E, N))
for s in (deck_n, deck_e): skin(s, F3, F5 + .25, 'dark'); row(s, .3, s.L - .3, [F3, F4], 3.3)
# the courtyards' own walls, and the sides of the gaps west of the links
inner = [Side(at(*a), at(*b)) for r in (COURT1, COURT2) for a, b in zip(r, r[1:] + r[:1])]
for k, s in enumerate(inner):
    link = k in (0, 4); lo = F4 if k == 4 else F3
    skin(s, lo, TOP, 'dark' if link else ('wall', 'gold')[k in (2, 6)])
    row(s, .4, s.L - .4, UP3[1:] if k == 4 else UP3, 3.1 if link else 3.5)
for v0, v1, lo in ((*C1, F3), (*C2, F4)):
    a, b, c = side((W, v1), (B0, v1)), side((B0, v1), (B0, v0)), side((B0, v0), (W, v0))
    skin(a, F3, TOP, 'wall'); skin(c, F3, TOP, 'wall'); skin(b, lo, TOP, 'dark')
    for s in (a, c): row(s, .6, s.L - .6, UP3, 3.5)
    row(b, .4, b.L - .4, [F5] if lo == F4 else UP3[1:], 3.1)
    if lo == F4: row(b, .4, b.L - .4, [F4], 3.1); poly([(*p, F4) for p in on([(B0, v0), (B0, v1), (B1, v1), (B1, v0)])], 'cap')

# ---- the roofs: white, edged, with the machines where the photo shows them --------------------------------------------------
def ring_cap(ring, top, drop):
    for s in around(ring): box(s, -.06, s.L + .06, -.32, .1, top - .3, top, 'cap', 'B'); face(s.flip(), 0, s.L, drop, top, 'foot', .32)
# a wall's top between the roof and its edge, then the edge itself
for ring in (UPPER, COURT1, COURT2):
    for s in around(ring): skin(s, TOP, EDGE - .28, 'wall')
    ring_cap(ring, EDGE, TOP + .05)
for r in ([(W, C1[1]), (21, C1[1]), (24.6, C1[1]), (24.6, N), (W, N)], [(W, C2[1]), (22.6, C2[1]), (22.6, C1[0]), (W, C1[0])], [(W, S), (7.5, S), (16, -27.1), (16.4, C2[0]), (W, C2[0])],
          [(16, -27.1), (E, -9.8), (E, C2[1]), (22.6, C2[1]), (16.4, C2[0])], [(22.6, C2[1]), (E, C2[1]), (E, C1[0]), (22.6, C1[0])], [(21, C1[0]), (E, C1[0]), (E, C1[1]), (21, C1[1])],
          [(24.6, C1[1]), (E, C1[1]), (E, 22.6), (24.6, 22.6)], [(B0, C1[0]), (B1, C1[0]), (B1, C1[1]), (B0, C1[1])], [(B0, C2[0]), (B1, C2[0]), (B1, C2[1]), (B0, C2[1])]):
    spread(on(r), TOP + .05, 'flat')
def block(u0, v0, u1, v1, z, h, mat='wall'):
    s = side((u0, v0), (u1, v0)); box(s, 0, s.L, -(v1 - v0), 0, z, z + h, mat, 'B'); box(s, -.12, s.L + .12, -(v1 - v0) - .12, .12, z + h, z + h + .15, 'cap', 'B')
for b in ((18.6, 14.2, 21.8, 20.6, 2.1), (16.8, 21.4, 21.8, 24, 3.2), (23.2, -2.6, 25.4, 1.4, 1.7), (7.6, -23.6, 10.6, -21.2, 1.7)): block(*b[:4], TOP, b[4], 'dark')
for px, py in ((135, 105), (225, 108), (370, 115), (425, 112), (478, 125), (130, 155), (105, 300), (200, 295), (195, 348), (342, 305), (340, 355), (485, 315), (482, 368),
               (635, 160), (632, 205), (607, 250), (620, 400), (85, 460), (75, 543), (235, 508), (350, 520), (205, 552), (283, 560), (483, 550), (550, 490)):
    u, v = W + (px - 45) * .104, N - (py - 18) * .1035
    for du, dv in ((-.95, .6), (.7, .75), (-.6, -.85), (1.0, -.7)):       # each a small cabinet with a fan on top
        c = at(u + du, v + dv); s = Side(c, at(u + du + .8, v + dv)); box(s, 0, .8, -.4, .4, TOP + .1, TOP + .95, 'kit', 'B')
        tube(s.at(.4), .28, TOP + .95, TOP + 1.0, 'line', 6)

# ---- the courtyards, the north-east deck and the stair up from the street ----------------------------------------------------
def lights(a, b, z, dip=.7, n=9):
    """A string of bulbs from wall to wall."""
    P = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, z - dip * 4 * (k / n) * (1 - k / n)) for k in range(n + 1)]
    for p, q in zip(P, P[1:]):
        s = Side(at(*p[:2]), at(*q[:2]))
        for f, e in ((s, (p, q)), (s.flip(), (q, p))): poly([(*f.a, e[0][2] - .02), (*f.b, e[1][2] - .02), (*f.b, e[1][2] + .02), (*f.a, e[0][2] + .02)], 'line')
    for p in P[1:-1]: tube(at(*p[:2]), .05, p[2] - .2, p[2], 'light', 5, r1=.07)
def planter(u0, v0, u1, v1, z, n, tree=False):
    s = side((u0, v0), (u1, v0)); d = v1 - v0
    box(s, 0, s.L, -d, 0, z, z + .5, 'wood', 'TB'); poly([(*at(*p), z + .44) for p in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], 'mulch')
    for k in range(n): K.bush(at(u0 + (u1 - u0) * (k + .5) / n, v0 + d / 2), .42, z + .4, .7 + .25 * R.random(), ('leaf', 'leaf2')[k % 2], k + u0)
    if tree: c = at((u0 + u1) / 2, v0 + d / 2); tube(c, .09, z + .4, z + 2.0, 'wood', 6); K.bush(c, 1.15, z + 1.7, 2.1, 'leaf2', u0)
def table(u, v, z, shade=None, chairs=4):
    c = at(u, v); tube(c, .05, z, z + .72, 'line', 5); tube(c, .5, z + .72, z + .78, 'wood', 9)
    for k in range(chairs):
        t = k * 2 * math.pi / chairs + .6; p = at(u + .95 * math.cos(t), v + .95 * math.sin(t)); tube(p, .2, z, z + .45, ('red', 'awning', 'sun')[(k + int(u)) % 3], 6, r1=.23)
    if shade: tube(c, .04, z + .78, z + 2.5, 'line', 5); tube(c, 1.45, z + 2.15, z + 2.75, shade, 8, r1=0); tube(c, 1.45, z + 2.03, z + 2.15, 'cap', 8, top=False)
for (v0, v1), end in ((C1, 21), (C2, 16.4)):
    deck = on([(W if v0 == C1[0] else B1 + 1.2, v0), (end, v0), (end if v0 == C1[0] else 22.6, v1), (W if v0 == C1[0] else B1 + 1.2, v1)])
    spread(deck, F3 + .03, 'deck')
    for k, u in enumerate((-16.5, -7.5, 1.5, 10.5)):
        planter(u - 2, v0 + .35, u + 2, v0 + 1.25, F3, 4, k % 2 == 0); lights((u - 4, v0 + .1), (u + 3, v1 - .1), F3 + 3.6)
        table(u + 2.4, v1 - 1.9, F3, ('red', None, 'sun', None)[k])
    planter(-12.5, v1 - 1.15, -9, v1 - .3, F3, 4); planter(5, v1 - 1.15, 8.6, v1 - .3, F3, 4)
# a grill and a cornhole game
for s in [side((13.4, C1[1] - 1.0), (14.9, C1[1] - 1.0))]: box(s, 0, 1.5, -.35, .35, F3, F3 + .85, 'line', 'B'); box(s, .1, 1.4, -.35, .3, F3 + .85, F3 + 1.25, 'red', 'B')
for u, d in ((-4.5, 1), (4.0, -1)):
    P = [(*at(u, -11.9), F3 + .1), (*at(u, -11.3), F3 + .1), (*at(u - d * 1.1, -11.3), F3 + .42), (*at(u - d * 1.1, -11.9), F3 + .42)]
    poly(P if d < 0 else P[::-1], 'awning'); poly(P[::-1] if d < 0 else P, 'awning')
# the north-east roof deck
spread(on([(24.6, 22.6), (E, 22.6), (E, N), (24.6, N)]), F5 + .03, 'deck')
for s in (deck_n, deck_e):
    box(s, -.05, s.L + .05, -.2, .08, F5 + .2, F5 + .32, 'cap', ''); box(s, 0, s.L, -.1, -.04, F5 + 1.1, F5 + 1.17, 'line', '')
    for k in range(int(s.L / .5) + 1): face(s, k * .5, k * .5 + .05, F5 + .3, F5 + 1.12, 'line', -.07); face(s.flip(), s.L - k * .5 - .05, s.L - k * .5, F5 + .3, F5 + 1.12, 'line', .07)
table(27.2, 27.2, F5, 'awning'); table(30.8, 25.0, F5, 'sun'); planter(25.2, 23.1, 29.0, 23.9, F5, 4); lights((24.8, 22.8), (E - .2, N - .2), F5 + 3.0, .5)
tube(at(E - .2, N - .2), .06, F5, F5 + 3.1, 'line', 6)
# the stair: from the street, under the link, and out into the south courtyard
v0, v1, u0, u1 = C2[0], C2[1], W + .7, B1 + 1.2
g0 = ground(*at(W - .3, (v0 + v1) / 2)) + .05; n = 30
skin(side((W, v1), (u1, v1)), K.ZB, F3, 'brick'); skin(side((u1, v0), (W, v0)), K.ZB, F3, 'brick')
poly([(*p, g0 + .02) for p in on([(W, v0), (u0, v0), (u0, v1), (W, v1)])], 'deck')
rise = (F3 + .03 - g0) / n; run = (u1 - u0) / n
for k in range(n):
    s = side((u0 + k * run, v1), (u0 + k * run, v0)); z = g0 + k * rise
    face(s, 0, s.L, z, z + rise, 'foot'); poly([(*p, z + rise) for p in on([(u0 + k * run, v0), (u0 + (k + 1) * run, v0), (u0 + (k + 1) * run, v1), (u0 + k * run, v1)])], 'deck')
for v in (v0 + .15, (v0 + v1) / 2, v1 - .15):
    for f, (ua, za, ub, zb) in ((1, (u0, g0, u1, F3)), (-1, (u1, F3, u0, g0))): poly([(*at(ua, v), za + .95), (*at(ub, v), zb + .95), (*at(ub, v), zb + 1.03), (*at(ua, v), za + 1.03)], 'line')
    for k in range(7): f = k / 6; tube(at(u0 + (u1 - u0) * f, v), .03, g0 + (F3 - g0) * f, g0 + (F3 - g0) * f + 1.0, 'line', 5)
for v in (v0, v1):                          # lamps either side of its foot
    c = at(W - .12, v + (.5 if v == v1 else -.5)); tube(c, .1, g0 + 2.3, g0 + 2.7, 'light', 7)
# a rail across the front of the north courtyard
s = side((W, C1[1]), (W, C1[0])); box(s, 0, s.L, -.2, .08, F3 + .85, F3 + 1.0, 'cap', '')
# a banner for the students
c = south.part(8.2, 14.4, .06); face(c, 0, 6.2, F3 - 1.2 + .35, F3 + .1 + .35, 'red', .1); text(c, 3.1, .12, F3 - .22, 'WELCOME HOME COUGS', .42, 'letter', width=5.5)

K.finish('muse_on_main', MATS, __file__, high=19)
