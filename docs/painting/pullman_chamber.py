# Builds the Pullman Chamber of Commerce and visitor center on North Grand Avenue for Pullman Live (decision 0385).
#
# From the 2024 lidar survey: the walls and the flat roof. From the aerial photo: the garden and the paths to the corner.
# No street photo was used, so the walls, windows, signs and garden things are a guess. The dark walls were there already.
#
# usage: python -I pullman_chamber.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in src/buildingFixes.ts> --grid 4 --margin 20 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_chamber.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, tube, poly, ground, text

# Its own frame: u runs along Grand Avenue up the hill, v away from the avenue.
O, T = (-210.2, -186.8), math.radians(51)
W, E, S, N = -8.7, 11.6, -5.9, 4.4
def on_map(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] - u * math.sin(T) - v * math.cos(T))
CORNERS = [on_map(*c) for c in ((W, S), (E, S), (E, N), (W, N))]
MID = [round(sum(c[i] for c in CORNERS) / len(CORNERS), 2) for i in (0, 1)]
print('OUTLINE', ', '.join(f'{v:.2f}' for c in CORNERS for v in c), 'CENTRE', MID)
def at(u, v):
    x, z = on_map(u, v)
    return (x - MID[0], MID[1] - z)
def side(u0, v0, u1, v1): return Side(at(u0, v0), at(u1, v1))

MATS = {
    'wall': ('siding', rgb(78, 84, 92)), 'foot': ('stone', rgb(150, 140, 128)), 'cap': ('trim', rgb(248, 242, 228)), 'wood': ('wood', rgb(186, 126, 74)),
    'under': ('wood', rgb(160, 106, 64)), 'flat': ('flat_roof', rgb(228, 224, 214)), 'frame': ('iron', rgb(56, 56, 58)), 'glass': ('glass', (0.06, 0.16, 0.2)),
    'door': ('trim', rgb(206, 92, 58)), 'sign': ('trim', rgb(250, 244, 230)), 'word': ('trim', rgb(60, 66, 76)), 'letter': ('lamp', rgb(255, 250, 236)),
    'rust': ('trim', rgb(206, 92, 58)), 'gold': ('trim', rgb(236, 180, 72)), 'blue': ('trim', rgb(58, 118, 168)), 'green': ('trim', rgb(110, 142, 72)),
    'hill': ('trim', rgb(206, 178, 92)), 'sky': ('trim', rgb(150, 196, 220)), 'light': ('lamp', rgb(255, 238, 196)), 'line': ('iron', rgb(88, 88, 92)),
    'kit': ('iron', rgb(184, 186, 184)), 'leaf': ('trim', rgb(72, 122, 62)), 'leaf2': ('trim', rgb(104, 142, 66)), 'bloom': ('trim', rgb(238, 120, 96)),
    'bloom2': ('trim', rgb(250, 206, 92)), 'bloom3': ('trim', rgb(150, 110, 190)), 'mulch': ('wood', rgb(132, 88, 66))}
FL = max(ground(*at(u, v)) for u in (W, 0, E) for v in (S, N)) + .1
K.FOOT[0] = 0.0
def z_at(c): return ground(*c)
TOP = FL + 3.0
FRONT, UP, BACK, CORNER = side(W, S, E, S), side(E, S, E, N), side(E, N, W, N), side(W, N, W, S)

def wall(s, holes):
    holed(s, K.ZB, FL + .5, [h for h in holes if h[2] < FL + .5], 'foot')
    holed(s, FL + .5, TOP, holes, 'wall')
    cuts = sorted((h[0], h[1]) for h in holes if h[2] < FL + .5)
    p = 0
    for a, b in cuts + [(s.L, s.L)]:
        if a - p > .1: box(s, p, a, 0, .07, FL + .46, FL + .55, 'cap', 'K')
        p = b
def window(s, a, b, lo=.8, hi=2.4, cols=2, high=.72):
    K.glazing(s, a, b, FL + lo, FL + hi, cols, [high], frame='cap', sill='cap')
    for p, q, r0, r1 in ((a - .1, a, lo - .05, hi + .1), (b, b + .1, lo - .05, hi + .1), (a, b, hi, hi + .1)): box(s, p, q, 0, .05, FL + r0, FL + r1, 'cap', 'K')

# the front: big windows either side of the door, which has wood round it and a flat roof out over it
glass = [(.9, 3.9), (8.3, 11.1), (11.7, 14.5), (16.2, 19.0)]
door = (5.1, 6.9)
wall(FRONT, [(a, b, FL + .8, FL + 2.4) for a, b in glass] + [(*door, FL, FL + 2.3)])
for a, b in glass: window(FRONT, a, b, cols=3)
K.glass_doors(FRONT, *door, FL, 2.3, frame='cap')
for a, b in ((4.35, 5.0), (7.0, 7.65)):
    box(FRONT, a, b, 0, .1, FL, TOP, 'wood', 'KTB'); c = FRONT.at((a + b) / 2, .2); tube(c, .08, FL + 1.75, FL + 2.0, 'light', 7)
box(FRONT, 4.0, 8.0, 0, 1.9, FL + 2.55, FL + 2.75, 'wood', 'K'); box(FRONT, 3.95, 8.05, 0, 1.95, FL + 2.75, FL + 2.82, 'cap', 'K')
box(FRONT, 4.9, 7.1, 1.8, 1.9, FL + 2.82, FL + 3.36, 'rust', 'B'); text(FRONT, 6, 1.92, FL + 3.09, 'WELCOME', .34, 'letter')
for s in (4.2, 7.8): c = FRONT.at(s, 1.72); tube(c, .07, z_at(c) - .2, FL + 2.55, 'cap', 7)
# the name stands on the roof's edge
box(FRONT, 8.4, 19.6, .3, .42, FL + 3.25, FL + 4.1, 'word', ''); text(FRONT, 14, .44, FL + 3.67, 'PULLMAN CHAMBER OF COMMERCE', .5, 'letter', width=10.6)
wall(CORNER, [(a, b, FL + .8, FL + 2.4) for a, b in ((1.2, 4.2), (6.2, 9.2))])
for a, b in ((1.2, 4.2), (6.2, 9.2)): window(CORNER, a, b, cols=3)
box(CORNER, CORNER.L / 2 - 3.2, CORNER.L / 2 + 3.2, .3, .42, FL + 3.25, FL + 4.1, 'word', ''); text(CORNER, CORNER.L / 2, .44, FL + 3.67, 'VISITOR CENTER', .5, 'letter', width=5.6)
wall(UP, [(2.0, 4.2, FL + 1.0, FL + 2.2)]); window(UP, 2.0, 4.2, 1.0, 2.2)
wall(BACK, [(a, a + 1.9, FL + 1.1, FL + 2.2) for a in (1.6, 5.4, 12.8, 16.4)])
for a in (1.6, 5.4, 12.8, 16.4): window(BACK, a, a + 1.9, 1.1, 2.2)
K.solid_door(BACK.part(0, BACK.L, .03), 9.4, 10.4, FL, 2.1, 'door', 'cap', depth=-.01)
# the flat roof, reaching out past the walls, with wood under it
def grow(d): return [at(W - d, S - d), at(E + d, S - d), at(E + d, N + d), at(W - d, N + d)]
r = grow(.45)
poly([(*p, TOP - .02) for p in r[::-1]], 'under')
for a, b in zip(r, r[1:] + r[:1]): face(Side(a, b), 0, Side(a, b).L, TOP - .02, TOP + .2, 'rust'); box(Side(a, b), -.02, Side(a, b).L + .02, -.14, .03, TOP + .2, TOP + .3, 'cap', 'B')
poly([(*p, TOP + .22) for p in r], 'flat')
for u, v, w, d in ((-5.4, 1.6, 1.2, .9), (4.2, .6, 1.9, 1.5)):
    K.unit(FRONT, u - W, -(v - S), w, d, TOP + .22, .75)

# ---- the garden at the corner -------------------------------------------------------------------------------------
def flowers(u0, u1, v0, v1, n, k0):
    """A bed: dark mulch, clipped bushes and a row of flowers in front."""
    ring = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]; g = max(z_at(p) for p in ring)
    for a, b in zip(ring, ring[1:] + ring[:1]): box(Side(a, b), 0, Side(a, b).L, -.12, 0, g - .5, g + .14, 'foot', 'B')
    K.spread(K.inset(ring, .12), g + .1, 'mulch')
    long_u = u1 - u0 > v1 - v0
    for k in range(n):
        f = (k + .5) / n; c = at(u0 + (u1 - u0) * f, v0 + (v1 - v0) * .66) if long_u else at(u0 + (u1 - u0) * .6, v0 + (v1 - v0) * f)
        K.bush(c, .36, g + .05, .66, ('leaf', 'leaf2')[k % 2], k + k0)
        for j in (-.3, .1, .4):
            q = at(u0 + (u1 - u0) * f + j, v0 + (v1 - v0) * .25) if long_u else at(u0 + (u1 - u0) * .2, v0 + (v1 - v0) * f + j)
            mm = ('bloom', 'bloom2', 'bloom3')[(k + int(j * 10)) % 3]; tube(q, .025, g + .1, g + .32, 'leaf', 4); tube(q, .03, g + .32, g + .4, mm, 6, r1=.1, top=False); tube(q, .1, g + .4, g + .47, mm, 6, r1=.03)
flowers(-7.9, -5.0, S - 1.05, S - .1, 4, 2); flowers(-.3, 11.2, S - 1.05, S - .1, 13, 5); flowers(W - 1.1, W - .15, -5.2, 3.6, 10, 9)
# a board with a picture of the town's hills and a map, under its own little roof
c = at(-9.6, -9.3); g = z_at(c); t = T - math.radians(38); d = (math.cos(t), math.sin(t))
m = Side((c[0] - d[0] * 1.05, c[1] - d[1] * 1.05), (c[0] + d[0] * 1.05, c[1] + d[1] * 1.05))
for s in (.06, 2.04): box(m, s - .07, s + .07, -.07, .07, g - .3, g + 2.35, 'wood', 'B')
box(m, .13, 1.97, -.03, .03, g + .8, g + 2.1, 'sign', ''); box(m, -.15, 2.25, -.4, .4, g + 2.35, g + 2.43, 'rust', '')
for f in (m, m.flip()):
    face(f, .2, 1.9, g + 1.02, g + 1.76, 'sky', .04)
    for x, w, h, mm in ((.55, .7, .3, 'hill'), (1.15, .75, .4, 'green'), (1.5, .8, .24, 'hill')):
        a0, a1 = max(.2, x - w / 2), min(1.9, x + w / 2)
        K.shape(f, 0, .05 + .004 * (x > 1), [(a0, g + 1.02), (a1, g + 1.02), (a1, g + 1.08), ((a0 + a1) / 2 + .1, g + 1.02 + h), (a0, g + 1.1)], mm)
    face(f, 1.5, 1.64, g + 1.52, g + 1.66, 'gold', .05)
    text(f, 1.05, .05, g + 1.92, 'PULLMAN', .17, 'word'); text(f, 1.05, .05, g + .91, 'TOWN MAP', .1, 'word')
# a bench, a rack of leaflets by the door, and three banners by the avenue
b = Side(at(-7.4, S - 1.6), at(-5.6, S - 1.6)); g = z_at(at(-6.5, S - 1.6))
box(b, 0, 1.8, -.22, .22, g + .42, g + .48, 'wood', ''); box(b, 0, 1.8, -.28, -.22, g + .56, g + .92, 'wood', '')
for s in (.2, 1.6): box(b, s - .04, s + .04, -.24, .2, g - .2, g + .42, 'line', 'TB')
q = FRONT.part(7.8, 8.25, .0); box(q, 0, .45, .05, .3, FL - .2, FL + 1.35, 'wood', 'KB')
for k in range(4): face(q, .05, .4, FL + .22 + .28 * k, FL + .42 + .28 * k, ('blue', 'gold', 'rust', 'green')[k], .31)
for k, (u, mm) in enumerate(((1.6, 'rust'), (5.4, 'gold'), (9.2, 'blue'))):
    c = at(u, S - 2.3); g = z_at(c); tube(c, .05, g - .3, g + 3.3, 'kit', 6); tube(c, .08, g + 3.3, g + 3.4, 'gold', 6)
    f = Side(c, at(u + .8, S - 2.3))
    for s in (f, f.flip()):
        a0, a1 = (.05, .72) if s is f else (f.L - .72, f.L - .05)
        face(s, a0, a1, g + 1.3, g + 3.15, mm, .01); text(s, (a0 + a1) / 2, .02, g + 2.2, ('HELLO', 'SHOP', 'EAT')[k], .2, 'letter', width=.52)
c = at(-4.2, S - 2.1); tube(c, .25, z_at(c) - .2, z_at(c) + .45, 'rust', 9, r1=.34); K.bush(c, .33, z_at(c) + .36, .6, 'leaf2', 3)

K.finish('pullman_chamber', MATS, __file__, high=5)
