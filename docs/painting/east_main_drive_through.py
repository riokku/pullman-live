# Builds the small drive-through restaurant beside the Armory on East Main Street for Pullman Live (decision 0373).
#
# Its walls, its lower back part, the canopy down its west side, the glass room at the front, the roof, and the
# canopy and lamp where you order are measured from the 2024 lidar survey, and the aerial photo shows the lane looping
# round behind it to a window on the east side. We don't know who is in it: no photo or listing was found. So it has
# no name on it, only words that say what it is, and its colours, doors and windows are a guess.
#
# usage: python -I east_main_drive_through.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --outline 53.04,136.7,63.12,137.34,61.94,156,51.86,155.36 --grid 5 --margin 10 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/east_main_drive_through.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, unit, tube, quad, poly, ground, text

MATS = {
    'wall': ('trim', rgb(244, 226, 190)), 'foot': ('brick', rgb(164, 92, 66)), 'cap': ('trim', rgb(250, 246, 234)),
    'green': ('trim', rgb(38, 104, 88)), 'green2': ('trim', rgb(26, 72, 64)), 'white': ('trim', rgb(252, 250, 242)),
    'frame': ('iron', rgb(58, 62, 62)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'door': ('trim', rgb(120, 110, 98)),
    'back': ('trim', rgb(208, 196, 172)), 'flat': ('flat_roof', rgb(230, 226, 214)), 'line': ('iron', rgb(92, 92, 94)),
    'kit': ('iron', rgb(184, 186, 184)), 'letter': ('lamp', rgb(255, 250, 232)), 'open': ('lamp', rgb(255, 96, 72)),
    'menu': ('lamp', rgb(255, 232, 186)), 'yellow': ('trim', rgb(240, 190, 60)), 'light': ('lamp', rgb(255, 244, 214)),
    'fence': ('wood', rgb(150, 110, 76)), 'tomato': ('trim', rgb(206, 74, 48)), 'stone': ('stone', rgb(190, 184, 170)),
    'leaf': ('trim', rgb(70, 120, 62)), 'bloom': ('trim', rgb(232, 96, 92))}

# u along the front towards the east, v away from East Main (north), from the outline's middle.
T = math.radians(-3.63)
def at(u, v): return (u * math.cos(T) - v * math.sin(T), u * math.sin(T) + v * math.cos(T))
def ring(u0, u1, v0, v1): return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
def sides(r): return [Side(p, q) for p, q in zip(r, r[1:] + r[:1])]                  # front, east, back, west

W, E, S, N, MID = -5.05, 5.05, -9.35, 9.35, 6.85
FL = max(ground(*at(u, v)) for u in (W, E) for v in (S, N)) + .06
ROOF, TOP = FL + 3.6, FL + 4.35
K.FOOT[0] = 0.0
def walls(side, holes, top=None):
    holed(side, K.ZB, FL + .85, holes, 'foot')
    holed(side, FL + .85, top or TOP - .1, holes, 'wall')
    box(side, 0, side.L, 0, .05, FL + .82, FL + .92, 'cap', 'BKLR') if not holes else None

# ---- the main part -----------------------------------------------------------------------------------
BODY = ring(W, E, S, MID)
FRONT, EAST, BACK, WEST = sides(BODY)
GU0, GU1 = 1.75, 8.25                                                                     # the glass room, along the front
for s0, s1 in ((0, GU0), (GU1, FRONT.L)): walls(FRONT.part(s0, s1), [])                         # open between them, where the glass room runs in
win = (5.0, 7.0)                                                                          # the drive-through window
east = [(9.2, 10.9, FL + 1.0, FL + 2.5), (*win, FL + 1.0, FL + 2.5)]
walls(EAST, [(a + 2.6, b + 2.6, c, d) for a, b, c, d in east])
w_east = (win[0] + 2.6, win[1] + 2.6)
K.glazing(EAST, *w_east, FL + 1.0, FL + 2.5, 2, [], sill='cap')
K.glazing(EAST, 11.8, 13.5, FL + 1.0, FL + 2.5, 2, [], sill='cap')
wd = (4.4, 6.2)                                                                           # the door to the parking, and windows either side
west = [(.9, 3.5, FL + 1.0, FL + 2.5), (*wd, FL, FL + 2.5), (7.1, 9.7, FL + 1.0, FL + 2.5), (10.6, 13.2, FL + 1.0, FL + 2.5)]
L = WEST.L
west = [(L - b, L - a, c, d) for a, b, c, d in west]
walls(WEST, west)
for a, b, c, d in west:
    if c == FL: K.glass_doors(WEST, a, b, FL, 2.5)
    else: K.glazing(WEST, a, b, c, d, 2, [], sill='cap')
walls(BACK, [])
V0, V1 = S - 1.05, S + 2.35                                                              # the glass roof climbs from V0 to V1, into a bay in the main roof
a, b = W + GU0, W + GU1
BAY = [at(a, S), at(a, V1), at(b, V1), at(b, S)]
K.parapet([BODY[0], *BAY, *BODY[1:]], TOP, ROOF, 'cap', 'back', w=.3, over=.1, lip=.18)
for p, q in zip(BAY, BAY[1:]):
    face(Side(p, q), 0, Side(p, q).L, FL + 2.6, TOP, 'wall')
for side in (FRONT.part(0, GU0), FRONT.part(GU1, FRONT.L), EAST, WEST):                                                            # a green band under the cap
    box(side, -.05, side.L + .05, 0, .05, TOP - .62, TOP - .2, 'green', 'KLR')
# the lower part at the back
LOW = ring(W, E, MID, N)
for side in sides(LOW)[1:]:
    walls(side, [], FL + 2.95)
K.solid_door(Side(at(E, N + .02), at(W, N + .02)), 2.2, 3.2, FL, 2.1, 'door', 'frame', depth=-.01)
K.parapet(LOW, FL + 3.05, FL + 2.95, 'cap', 'back', w=.2, over=.08, lip=.16)

# ---- the canopy down the west side --------------------------------------------------------------------
C0 = Side(at(W - 1.3, MID), at(W - 1.3, S - 1.0))
zc = FL + 2.75
can = ring(W - 1.3, W, S - 1.0, MID)
poly([(*p, zc - .22) for p in can[::-1]], 'cap')
poly([(*p, zc + .02) for p in can], 'green2')
for side in (C0, Side(at(W - 1.3, S - 1.0), at(W, S - 1.0)), Side(at(W, MID), at(W - 1.3, MID))):
    face(side, 0, side.L, zc - .22, zc + .02, 'green')
for s in (.15, 4.1, 8.1, 12.1, C0.L - .15):
    box(C0, s - .07, s + .07, -.2, -.06, 0, zc - .2, 'white', 'TB')
for s in (3, 7, 11, 15):
    poly([(*C0.at(s + a, -.65 + b), zc - .23) for a, b in ((-.25, -.1), (-.25, .1), (.25, .1), (.25, -.1))], 'light')
text(C0, C0.L / 2, .02, zc - .1, 'WELCOME', .17, 'letter')

# ---- the glass room at the front ------------------------------------------------------------------------
SF, SL, SR = Side(at(a, V0), at(b, V0)), Side(at(a, S), at(a, V0)), Side(at(b, V0), at(b, S))
for side, n in ((SF, 5), (SL, 1), (SR, 1)):
    face(side, 0, side.L, K.ZB, FL + .55, 'foot')
    box(side, -.03, side.L + .03, -.05, .05, FL + .55, FL + .65, 'cap', 'KB')
    face(side, 0, side.L, FL + .65, FL + 2.75, 'glass', -.03)
    for k in range(n + 1):
        s = side.L * k / n
        box(side, max(0, s - .05), min(side.L, s + .05), -.05, .03, FL + .65, FL + 2.75, 'white', 'TBK')
    box(side, 0, side.L, -.05, .04, FL + 2.7, FL + 2.85, 'white', 'K')
def roof_at(v): return FL + 2.85 + (v - V0) * .25
quad((*at(a, V0), roof_at(V0)), (*at(b, V0), roof_at(V0)), (*at(b, V1), roof_at(V1)), (*at(a, V1), roof_at(V1)), 'glass')
for side, p, q in ((SL, (a, S), (a, V0)), (SR, (b, V0), (b, S))):                        # the glass gables
    poly([(*at(*p), FL + 2.85), (*at(*q), FL + 2.85), (*at(*(p if p[1] == S else q)), roof_at(S))], 'glass')
for k in range(6):                                                                       # its white bars
    u = a + (b - a) * k / 5
    u0, u1 = max(a, u - .05), min(b, u + .05)
    quad((*at(u0, V0), roof_at(V0) + .04), (*at(u1, V0), roof_at(V0) + .04), (*at(u1, V1), roof_at(V1) + .04), (*at(u0, V1), roof_at(V1) + .04), 'white')
SIGN = ring(a - .2, b + .2, V1 + .05, V1 + .55)                                                   # the raised wall behind it, with the words
for side in sides(SIGN):
    face(side, 0, side.L, ROOF - .05, FL + 5.35, 'green')
K.parapet(SIGN, FL + 5.4, FL + 5.35, 'cap', 'cap', w=.1, over=.06, lip=.12, roof_mat='cap')
text(sides(SIGN)[0], (b - a) / 2 + .2, .03, FL + 4.85, 'DRIVE-THRU', .5, 'letter')
text(SF, SF.L * .7, .01, FL + 2.3, 'OPEN', .22, 'open')
# flower tubs by the front
for s in (.55, 9.35):
    c = FRONT.at(s, .55)
    g = ground(*c)
    tube(c, .36, g - .2, g + .5, 'tomato', 9, r1=.42)
    K.bush(c, .4, g + .4, .55, 'leaf', s)
    for k in range(5): tube((c[0] + .3 * math.cos(k * 1.26), c[1] + .3 * math.sin(k * 1.26)), .08, g + .62, g + .82, 'bloom', 5)

# ---- the window on the lane -------------------------------------------------------------------------------
zs = FL + 2.62
for s0, s1 in ((w_east[0] - .4, w_east[1] + .4),):                                       # its little roof
    box(EAST, s0, s1, 0, .95, zs, zs + .3, 'green', 'K')
    text(EAST, (s0 + s1) / 2, .97, zs + .15, 'PICK UP', .18, 'letter')
    box(EAST, w_east[0] + .1, w_east[1] - .1, 0, .3, FL + .9, FL + 1.0, 'cap', 'K')
for s in (w_east[0] - .7, w_east[1] + .7):
    c = EAST.at(s, .45)
    tube(c, .1, ground(*c) - .2, ground(*c) + .95, 'yellow', 7)

# ---- the roof ---------------------------------------------------------------------------------------------
unit(FRONT, 6.3, -11.3, 1.9, 2.6, ROOF, 1.05)
unit(FRONT, 6.2, -14.5, 2.0, 1.7, ROOF, 1.0)
unit(FRONT, 2.6, -12.8, .9, .9, ROOF, .7)
tube(at(3.2, 2.0), .22, ROOF, ROOF + .8, 'line', 8)

# ---- behind: the bins' fence, then where you order -----------------------------------------------------------
BIN = ring(-1.6, 4.2, N + 1.0, N + 3.3)
for side in sides(BIN):
    g = min(ground(*side.a), ground(*side.b))
    box(side, 0, side.L, -.08, 0, g - .3, g + 2.0, 'fence', 'B')
    n = round(side.L / .6)
    for k in range(1, n):
        face(side, side.L * k / n - .02, side.L * k / n + .02, g + .05, g + 1.95, 'line', .01)
o = (-.2, N + 4.3)
go = ground(*at(*o))
MENU = Side(at(1.4, o[1]), at(-1.0, o[1]))                                              # faces the lane, to the north
box(MENU, .5, 1.9, -.2, 0, go - .2, go + .7, 'stone', 'B')
box(MENU, 0, 2.4, -.25, .03, go + .7, go + 2.2, 'green2', '')
for k in range(3):
    face(MENU, .1 + .76 * k, .76 + .76 * k, go + .82, go + 2.08, 'menu', .04)
    for j in range(4):
        face(MENU, .18 + .76 * k, .18 + .76 * k + (.3, .42, .24, .36)[j], go + 1.0 + .2 * j, go + 1.06 + .2 * j, 'frame', .05)
    face(MENU, .18 + .76 * k, .68 + .76 * k, go + 1.82, go + 1.98, ('tomato', 'green', 'yellow')[k], .05)
COV = ring(-2.0, 2.2, o[1] - .1, o[1] + 1.9)                                             # the cover over the car that's ordering
for side in sides(COV):
    face(side, 0, side.L, go + 2.75, go + 3.0, 'green')
poly([(*p, go + 2.75) for p in COV[::-1]], 'cap')
poly([(*p, go + 3.0) for p in COV], 'green2')
text(sides(COV)[2], 2.1, .02, go + 2.87, 'ORDER HERE', .16, 'letter')
for u in (-1.8, 2.0):
    box(Side(at(u - .08, o[1]), at(u + .08, o[1])), 0, .16, -.16, 0, go - .2, go + 2.76, 'white', 'TB')
lp = at(.8, o[1] - .6)
tube(lp, .08, go - .2, go + 5.7, 'line', 7)
box(Side((lp[0] - .35, lp[1]), (lp[0] + .35, lp[1])), 0, .7, -.9, .15, go + 5.7, go + 5.82, 'line', 'B')
poly([(lp[0] + p, lp[1] + q, go + 5.69) for p, q in ((-.3, -.1), (-.3, .85), (.3, .85), (.3, -.1))], 'light')
K.finish('east_main_drive_through', MATS, __file__, high=5.0)
