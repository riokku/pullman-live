# Builds the Conoco at 485 East Main Street, where Main and Paradise meet, for Pullman Live (decision 0372): the
# store, the pump canopy in front of it, the pumps and the price sign.
#
# The store's walls, its taller west end and its roof, the canopy's edges and height and where the pole sign stands are
# measured from the 2024 lidar survey. Conoco's and JMT Petroleum's own pages say what it is. No photo of it was found,
# so the rest is a guess: the store's doors and windows, the two rows of pumps, the prices, and how the brand's red is used.
# The names are plain letters: the brand's own sign isn't copied.
#
# usage: python -I conoco.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -60.55,192.63 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/conoco.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, unit, tube, quad, poly, spread, ground, text

MATS = {
    'wall': ('trim', rgb(240, 232, 212)), 'foot': ('stone', rgb(150, 142, 130)), 'cap': ('trim', rgb(228, 222, 208)),
    'red': ('trim', rgb(204, 38, 42)), 'red2': ('trim', rgb(140, 24, 34)), 'white': ('trim', rgb(250, 248, 240)),
    'frame': ('iron', rgb(74, 72, 72)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'door': ('trim', rgb(150, 146, 138)),
    'back': ('trim', rgb(206, 198, 182)), 'flat': ('flat_roof', rgb(228, 224, 212)), 'under': ('trim', rgb(236, 234, 226)),
    'light': ('lamp', rgb(255, 244, 214)), 'letter': ('lamp', rgb(255, 250, 238)), 'open': ('lamp', rgb(255, 96, 72)),
    'island': ('stone', rgb(190, 184, 170)), 'pump': ('trim', rgb(244, 242, 234)), 'hose': ('iron', rgb(48, 46, 48)),
    'screen': ('lamp', rgb(150, 206, 196)), 'yellow': ('trim', rgb(240, 190, 60)), 'line': ('iron', rgb(92, 92, 94)),
    'kit': ('iron', rgb(184, 186, 184)), 'ice': ('trim', rgb(236, 242, 246)), 'blue': ('trim', rgb(58, 110, 170)),
    'green': ('trim', rgb(74, 128, 84)), 'honey': ('trim', rgb(226, 160, 74))}

# u along the store towards the east, v towards East Main (north), from the store's middle.
T = math.radians(-3.9)
O = (-61 + 60.55, 192.63 - 192.5)
def at(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] + u * math.sin(T) + v * math.cos(T))
def ring(u0, u1, v0, v1): return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]       # anticlockwise from the south-west

W, E, S, N = -8.1, 8.45, -5.0, 5.0
SW, SE, NE, NW = ring(W, E, S, N)
BACK, EAST, FRONT, WEST = Side(SW, SE), Side(SE, NE), Side(NE, NW), Side(NW, SW)
FL = max(ground(*at(u, v)) for u in (W, 0, E) for v in (S, N)) + .08
ROOF, TOP = FL + 4.0, FL + 4.5
K.FOOT[0] = 0.0

# ---- the store ---------------------------------------------------------------------------------------
GLASS = [(1.0, 3.6), (6.0, 8.8)]                                            # on the front, measured from its east end
DOORS = (4.0, 5.7)
holes = [(a, b, FL + .7, FL + 2.75) for a, b in GLASS] + [(*DOORS, FL, FL + 2.75)]
holed(FRONT, K.ZB, FL + .5, holes, 'foot')
holed(FRONT, FL + .5, FL + 3.3, holes, 'wall')
for a, b in GLASS:
    K.glazing(FRONT, a, b, FL + .7, FL + 2.75, 2, [.74], sill='frame')
    box(FRONT, a - .08, b + .08, 0, .1, FL + .6, FL + .7, 'cap', 'KB')
K.glass_doors(FRONT, *DOORS, FL, 2.75)
side_glass = [(5.6, 8.9, FL + .7, FL + 2.75)]
holed(EAST, K.ZB, FL + .5, side_glass, 'foot')
holed(EAST, FL + .5, FL + 3.3, side_glass, 'wall')
K.glazing(EAST, 5.6, 8.9, FL + .7, FL + 2.75, 3, [.74], sill='frame')
for side in (BACK, WEST):
    holed(side, K.ZB, FL + .5, [], 'foot')
    holed(side, FL + .5, FL + 3.3, [], 'wall')
K.solid_door(BACK.part(0, BACK.L, .03), 2.4, 3.4, FL, 2.1, 'door', 'frame', depth=-.01)
for p, q, u in ((SW, SE, 0), (SE, NE, 0), (NE, NW, 0), (NW, SW, 0)):              # the red band round the top, white lines along it
    side = Side(p, q)
    box(side, -.12, side.L + .12, 0, .12, FL + 3.3, TOP, 'red', 'KLR')
    box(side, -.14, side.L + .14, 0, .15, FL + 3.3, FL + 3.42, 'white', 'KLR')
K.parapet([SW, SE, NE, NW], TOP + .1, ROOF, 'cap', 'back', w=.3, over=.17, lip=.15)
text(FRONT, 4.85, .16, FL + 3.95, 'CONOCO', .5, 'letter')
text(EAST, EAST.L / 2, .16, FL + 3.95, 'CONOCO', .42, 'letter')
TALL = ring(W - .02, W + 1.05, S - .02, N + .02)                                  # the taller wall along the hotel's side
for p, q in zip(TALL, TALL[1:] + TALL[:1]):
    side = Side(p, q)
    face(side, 0, side.L, K.ZB, FL + 5.05, 'wall')
K.parapet(TALL, FL + 5.16, FL + 5.1, 'cap', 'cap', w=.2, over=.06, lip=.16, roof_mat='cap')
# what stands along the front and in the windows
for s, mat, w in ((1.35, 'blue', .5), (2.0, 'honey', .5), (3.1, 'red', .55), (6.5, 'green', .55), (7.5, 'honey', .5), (8.3, 'blue', .45)):
    face(FRONT, s - w / 2, s + w / 2, FL + .85, FL + 1.55, mat, -.08)
    face(FRONT, s - w * .32, s + w * .32, FL + 1.1, FL + 1.3, 'white', -.07)
text(FRONT, 7.4, -.06, FL + 2.5, 'OPEN', .2, 'open')
box(FRONT, 9.5, 11.6, .05, .85, FL - .3, FL + 1.75, 'ice', 'KB')                     # the ice freezer
text(FRONT, 10.55, .87, FL + 1.25, 'ICE', .42, 'blue')
face(FRONT, 9.6, 11.5, FL + .2, FL + .26, 'blue', .87)
box(FRONT, 12.0, 13.3, .05, .7, FL - .3, FL + 1.5, 'line', 'KB')                     # the gas bottles' cage
for k in range(3):
    face(FRONT, 12.08, 13.22, FL + .1 + .47 * k, FL + .46 + .47 * k, 'pump', .72)
tube(FRONT.at(3.85, .45), .24, FL - .3, FL + .85, 'red2', 8)
unit(BACK, 4.9, -3.0, 1.7, 1.5, ROOF, 1.3)
unit(BACK, 10.2, -7.0, 1.6, 1.2, ROOF, .8)
unit(BACK, 13.3, -3.2, 1.2, 1.2, ROOF, .7)
tube(at(-4.4, .8), .14, ROOF, ROOF + 1.4, 'line', 7)
# the concrete walk along the front
g = min(ground(*FRONT.at(s, 1.3)) for s in (0, FRONT.L))
box(FRONT, 0, FRONT.L - 1.1, 0, 1.5, g - .6, FL, 'island', 'KB')

# ---- the canopy ----------------------------------------------------------------------------------------
c0 = (-49.0 + 60.55, 192.63 - 181.45)
cu = (c0[0] - O[0]) * math.cos(T) + (c0[1] - O[1]) * math.sin(T)
cv = -(c0[0] - O[0]) * math.sin(T) + (c0[1] - O[1]) * math.cos(T)
CAN = ring(cu - 5.05, cu + 5.05, cv - 5.05, cv + 5.05)
g0 = max(ground(*at(cu + a, cv + b)) for a in (-4, 4) for b in (-4, 4))
LOW, HIGH = g0 + 4.25, g0 + 5.25
for p, q in zip(CAN, CAN[1:] + CAN[:1]):
    side = Side(p, q)
    face(side, 0, side.L, LOW + .2, HIGH - .1, 'red')
    face(side, 0, side.L, LOW, LOW + .2, 'white', .03)
    text(side, side.L / 2, .04, (LOW + HIGH) / 2 + .06, 'CONOCO', .46, 'letter')
K.parapet(CAN, HIGH + .04, LOW + .45, 'cap', 'back', w=.3, over=.06, lip=.14)
poly([(*p, LOW + .01) for p in CAN[::-1]], 'under')
for a in (-3.7, 0, 3.7):
    for b in (-3.4, 0, 3.4):
        poly([(*p, LOW - .01) for p in ring(cu + a - .4, cu + a + .4, cv + b - .4, cv + b + .4)[::-1]], 'light')
for a in (-2.4, 2.4):
    ISL = Side(at(cu + a + .55, cv - 3.6), at(cu + a + .55, cv + 3.6))              # a row of pumps, its east side
    gi = max(ground(*ISL.at(s, -.55)) for s in (0, ISL.L))
    box(ISL, 0, ISL.L, -1.1, 0, gi - .5, gi + .17, 'island', 'B')
    for s in (1.0, 6.2):                                                               # the columns at its ends
        box(ISL, s - .2, s + .2, -.75, -.35, gi + .1, LOW, 'white', 'TB')
        box(ISL, s - .24, s + .24, -.79, -.31, gi + .1, gi + .9, 'red', 'B')
    for s in (2.45, 4.75):                                                             # the pumps
        z = gi + .17
        box(ISL, s - .45, s + .45, -.82, -.28, z, z + 1.55, 'pump', 'B')
        box(ISL, s - .48, s + .48, -.85, -.25, z + 1.55, z + 1.95, 'red', 'B')
        for side, o in ((ISL, -.27), (ISL.flip(), .83)):
            m = s if side is ISL else ISL.L - s
            face(side, m - .24, m + .1, z + 1.08, z + 1.38, 'screen', o)
            face(side, m - .24, m + .24, z + .5, z + .92, 'red', o)
            for d in (.2, .36):
                face(side, m + d - .035, m + d + .035, z + .45, z + 1.4, 'hose', o + .01)
    for s in (-.35, ISL.L + .35):                                                      # a yellow post at either end
        tube(ISL.at(s, -.55), .11, gi - .3, gi + 1.0, 'yellow', 7)

# ---- the price sign by Paradise Street -------------------------------------------------------------------
sp = at(17.0, 1.6)
gs = ground(*sp)
d = (math.cos(math.radians(53)), math.sin(math.radians(53)))                            # square to the street
SIGN = Side((sp[0] - d[0] * 1.3, sp[1] - d[1] * 1.3), (sp[0] + d[0] * 1.3, sp[1] + d[1] * 1.3))
for s in (.55, 2.05):
    box(SIGN, s - .12, s + .12, -.12, .12, gs - .4, gs + 7.6, 'line', 'TB')
box(SIGN, 0, 2.6, -.22, .22, gs + 6.1, gs + 7.8, 'red', '')
box(SIGN, .1, 2.5, -.19, .19, gs + 3.4, gs + 5.95, 'white', '')
for side in (SIGN, SIGN.flip()):
    text(side, 1.3, .24, gs + 6.95, 'CONOCO', .52, 'letter', width=2.2)
    for k, (word, price, mat) in enumerate((('REGULAR', '3.89', 'red'), ('DIESEL', '4.29', 'green'))):
        z = gs + 5.55 - 1.2 * k
        text(side, 1.3, .2, z, word, .22, 'frame')
        text(side, 1.3, .2, z - .48, price, .56, mat)
K.finish('conoco', MATS, __file__, high=5.0)
