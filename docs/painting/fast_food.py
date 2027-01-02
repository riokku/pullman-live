# Builds the three drive-through restaurants on NE Stadium Way for Pullman Live (decision 0378), McDonald's, Taco Bell
# and Jack in the Box, the McDonald's on Bishop Boulevard (decision 0379), and Starbucks and Chipotle on
# Brelsford Drive (decision 0381), one at a time. Two more that you drive up to are built the same way:
# Washington Trust Bank and Jiffy Lube on Bishop Boulevard (decision 0382).
# Pizza Hut, Golden Teriyaki and Starbucks on Grand Avenue came last (decision 0383).
#
# From the 2024 lidar survey: the walls, the roofs and the walls round them, the taller parts, the awnings, where the
# tall signs stand and how high they are, and McDonald's two yellow covers where you order. From the aerial photo: the lanes.
# No street photo was used, so the doors, the windows, the wall colours and the small things are a guess from how
# such restaurants usually look. Names are plain letters: no brand's own sign is copied.
#
# usage: python -I fast_food.py <ground.json> <out.blend> <out.glb> <mcdonalds_grand|taco_bell|jack_in_the_box|mcdonalds_bishop|starbucks_bishop|chipotle|washington_trust|jiffy_lube|pizza_hut|golden_teriyaki|starbucks_grand>
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in src/buildingFixes.ts> --grid 4 --margin 30 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, unit, tube, quad, poly, ground, text
WHICH = K.ARGS[3]
K.TILE['shingle'] = (2.4, 2.4)

# Each one's own frame: a point on the map, which way its long side runs (degrees from east towards north), and its walls there.
PLACE = {
    'mcdonalds_grand': dict(o=(438.4, -952.5), turn=63.05, body=(-14.4, 13.4, -7.6, 6.4)),
    'taco_bell': dict(o=(456.1, -854.96), turn=21.6, body=(-12.6, 12.6, -5.15, 5.15)),
    'jack_in_the_box': dict(o=(370.4, -984.4), turn=60.6, body=(-11.9, 10.6, -4.7, 6.6)),
    'mcdonalds_bishop': dict(o=(-356.1, 1792.3), turn=83.8, body=(-19.6, 19.5, -7.3, 5.2), bump=(-5.9, 14.6, 7.3)),   # bump: the part that stands out to the lane
    'starbucks_bishop': dict(o=(-22.0, 1855.2), turn=-9.9, body=(-10.7, 13.6, -5.5, 3.4)),
    'chipotle': dict(o=(-61.1, 1927.1), turn=-2.9, body=(-9.8, 11.6, -6.5, 5.4)),
    'washington_trust': dict(o=(211.45, 1822.25), turn=-16.5, body=(-7.9, 8.4, -11.6, 9.4)),
    'jiffy_lube': dict(o=(287.6, 1850.2), turn=-14.3, body=(-9.4, 11.2, -6.3, 5.7)),
    'pizza_hut': dict(o=(325.3, -1041.2), turn=-26.4, body=(-9.4, 12.6, -4.5, 8.2)),
    'golden_teriyaki': dict(o=(361.2, -1104.3), turn=-28.2, body=(-7.4, 8.6, -7.0, 7.9)),
    'starbucks_grand': dict(o=(502.55, -905.9), turn=-26.4, body=(-9.8, 12.2, -4.5, 4.4)),
}[WHICH]
T = math.radians(PLACE['turn'])
W, E, S, N = PLACE['body']
def on_map(u, v): return (PLACE['o'][0] + u * math.cos(T) - v * math.sin(T), PLACE['o'][1] - u * math.sin(T) - v * math.cos(T))
B0, B1, BN = PLACE.get('bump', (0, 0, 0))
CORNERS = [on_map(*c) for c in ((W, S), (E, S), (E, N), *(((B1, N), (B1, BN), (B0, BN), (B0, N)) if BN else ()), (W, N))]
MID = [round(sum(c[i] for c in CORNERS) / len(CORNERS), 2) for i in (0, 1)]                          # where the map puts the model
print('OUTLINE', ', '.join(f'{v:.2f}' for c in CORNERS for v in c), 'CENTRE', MID)
def spot(x, z): return (x - MID[0], MID[1] - z)                                          # a place on the map
def at(u, v): return spot(*on_map(u, v))
def ring(u0, u1, v0, v1): return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
def sides(r): return [Side(p, q) for p, q in zip(r, r[1:] + r[:1])]

COLOURS = {
    'mcdonalds_grand': dict(wall=rgb(206, 190, 166), foot=('brick', rgb(150, 92, 70)), band=rgb(78, 70, 66), main=rgb(250, 190, 40), dark=rgb(196, 138, 24), sign=rgb(196, 42, 38), word=rgb(255, 250, 236), wood=rgb(162, 112, 72)),
    'taco_bell': dict(wall=rgb(222, 200, 166), foot=('stone', rgb(150, 136, 120)), band=rgb(96, 84, 92), main=rgb(112, 58, 156), dark=rgb(74, 36, 108), sign=rgb(112, 58, 156), word=rgb(255, 250, 242), wood=rgb(176, 122, 78)),
    'jack_in_the_box': dict(wall=rgb(232, 224, 208), foot=('stone', rgb(128, 122, 118)), band=rgb(112, 108, 108), main=rgb(206, 48, 42), dark=rgb(140, 28, 32), sign=rgb(206, 48, 42), word=rgb(255, 250, 242), wood=rgb(150, 108, 74)),
}
COLOURS['mcdonalds_bishop'] = {**COLOURS['mcdonalds_grand'], 'wall': rgb(198, 178, 150), 'foot': ('stone', rgb(150, 134, 116)), 'band': rgb(92, 74, 64), 'wood': rgb(150, 98, 62)}
COLOURS['starbucks_bishop'] = dict(wall=rgb(176, 164, 148), foot=('stone', rgb(112, 106, 102)), band=rgb(74, 68, 64), main=rgb(38, 110, 80), dark=rgb(40, 62, 54), sign=rgb(38, 110, 80), word=rgb(252, 248, 238), wood=rgb(158, 104, 64))
COLOURS['chipotle'] = dict(wall=rgb(92, 84, 80), foot=('stone', rgb(120, 112, 106)), band=rgb(58, 52, 50), main=rgb(140, 40, 30), dark=rgb(70, 30, 26), sign=rgb(140, 40, 30), word=rgb(255, 248, 236), wood=rgb(176, 118, 70))
COLOURS['washington_trust'] = dict(wall=rgb(204, 182, 148), foot=('stone', rgb(150, 134, 114)), band=rgb(226, 212, 186), main=rgb(226, 120, 44), dark=rgb(120, 70, 40), sign=rgb(58, 74, 92), word=rgb(255, 250, 238), wood=rgb(150, 102, 66))
COLOURS['jiffy_lube'] = dict(wall=rgb(228, 220, 204), foot=('stone', rgb(132, 126, 122)), band=rgb(196, 44, 40), main=rgb(196, 44, 40), dark=rgb(70, 66, 64), sign=rgb(196, 44, 40), word=rgb(255, 250, 240), wood=rgb(150, 108, 74))
COLOURS['starbucks_grand'] = COLOURS['starbucks_bishop']
COLOURS['pizza_hut'] = dict(wall=rgb(168, 92, 66), foot=('brick', rgb(150, 82, 62)), band=rgb(96, 74, 60), main=rgb(196, 40, 36), dark=rgb(92, 66, 52), sign=rgb(196, 40, 36), word=rgb(255, 250, 240), wood=rgb(140, 92, 60))
COLOURS['golden_teriyaki'] = dict(wall=rgb(172, 88, 64), foot=('brick', rgb(150, 78, 60)), band=rgb(124, 122, 120), main=rgb(44, 128, 128), dark=rgb(80, 60, 50), sign=rgb(150, 40, 34), word=rgb(255, 214, 110), wood=rgb(120, 78, 52))
COLOURS = COLOURS[WHICH]
C = COLOURS
MATS = {
    'wall': ('trim', C['wall']), 'foot': C['foot'], 'band': ('trim', C['band']), 'main': ('trim', C['main']), 'dark': ('trim', C['dark']),
    'sign': ('trim', C['sign']), 'letter': ('lamp', C['word']), 'gold': ('lamp', rgb(255, 204, 64)), 'wood': ('wood', C['wood']),
    'cap': ('trim', rgb(246, 242, 232)), 'white': ('trim', rgb(252, 250, 242)), 'frame': ('iron', rgb(56, 56, 58)),
    'glass': ('glass', (0.06, 0.16, 0.2)), 'door': ('trim', rgb(122, 112, 102)), 'back': ('trim', rgb(208, 200, 184)),
    'flat': ('flat_roof', rgb(228, 224, 214)), 'line': ('iron', rgb(88, 88, 92)), 'kit': ('iron', rgb(184, 186, 184)),
    'light': ('lamp', rgb(255, 244, 214)), 'open': ('lamp', rgb(255, 96, 72)), 'menu': ('lamp', rgb(255, 232, 186)),
    'yellow': ('trim', rgb(240, 190, 60)), 'stone': ('stone', rgb(194, 188, 174)), 'fence': ('wood', rgb(150, 112, 80)),
    'leaf': ('trim', rgb(72, 122, 62)), 'leaf2': ('trim', rgb(104, 142, 66)), 'bloom': ('trim', rgb(238, 120, 96)), 'bloom2': ('trim', rgb(250, 206, 92)),
    'red': ('trim', rgb(200, 60, 52)), 'green': ('trim', rgb(70, 130, 88)), 'blue': ('trim', rgb(52, 76, 140)), 'sea': ('trim', rgb(60, 104, 150)), 'rubber': ('iron', rgb(40, 40, 42)), 'go': ('lamp', rgb(110, 230, 120)),
    'shingle': ('shingle', rgb(140, 126, 116)), 'lantern': ('lamp', rgb(255, 150, 90)), 'orange': ('trim', rgb(226, 112, 48))}
if WHICH in ('pizza_hut', 'golden_teriyaki'): MATS['wall'] = ('brick', C['wall'])

BODY = ring(W, E, S, N)
RIGHT, END, LEFT, FRONT = sides(BODY)                # the long side towards the lot or the slope, the far end, the other long side, the near end
FL = max(ground(*p) for p in BODY) + .06
K.FOOT[0] = 0.0
def z_at(c): return ground(*c)

# ---- what they all have ----------------------------------------------------------------------------------
def walls(side, holes, top, band=None):
    """A wall on its foot; `band` is how much of the top is the darker colour."""
    holed(side, K.ZB, FL + .9, holes, 'foot')
    b = top - band if band else top
    holed(side, FL + .9, b, holes, 'wall')
    if band:
        holed(side, b, top, holes, 'band')
        box(side, 0, side.L, 0, .05, b - .05, b + .05, 'cap', 'KLR')
    cuts = sorted([(h[0], h[1]) for h in holes if h[2] < FL + .9])
    s = 0
    for a, b in cuts + [(side.L, side.L)]:                                                # the ledge along the top of the foot
        if a - s > .1: box(side, s, a, 0, .07, FL + .84, FL + .94, 'cap', 'KLR')
        s = b

def window(side, a, b, lo=.95, hi=2.7, cols=2): K.glazing(side, a, b, FL + lo, FL + hi, cols, [.74], sill='cap')

def awning(side, a, b, z, out, mat, drop=.3, lights=True):
    """A flat awning on the wall, with lamps under it."""
    box(side, a, b, 0, out, z, z + drop, mat, 'KT')
    box(side, a - .03, b + .03, 0, out + .04, z + drop - .07, z + drop, 'cap', 'K')
    if lights:
        n = max(1, round((b - a) / 2.2))
        for k in range(n):
            s = a + (k + .5) * (b - a) / n
            poly([(*side.at(s + p, out * .55 + q), z - .01) for p, q in ((-.16, -.12), (-.16, .12), (.16, .12), (.16, -.12))], 'light')

def tower(r, top, mat, cap='cap'):
    """A part of the front that stands out and up."""
    for side in sides(r): holed(side, K.ZB, top, [], mat)
    K.parapet(r, top + .08, top - .3, cap, mat, w=.2, over=.07, lip=.18)

def slats(side, s0, s1, z0, z1, mat='wood', out=.06):
    """Level boards on a wall."""
    face(side, s0, s1, z0, z1, 'dark', .015)
    n = round((z1 - z0) / .26)
    for k in range(n):
        z = z0 + (z1 - z0) * k / n
        box(side, s0, s1, .0, out, z + .02, z + (z1 - z0) / n - .03, mat, 'KB')

def pick_up(side, a, b, mat):
    """The window where the food's handed out: its ledge, its name and the posts that keep cars off it."""
    box(side, a + .05, b - .05, 0, .32, FL + .88, FL + .97, 'cap', 'K')
    for s in (a - .55, b + .55):
        c = side.at(s, .5)
        tube(c, .11, z_at(c) - .3, z_at(c) + 1.0, 'yellow', 7)

def menu(c, turn, cover=None):
    """A board to order from at c, facing `turn` (degrees): three lit panels, a speaker and a post."""
    g, t = z_at(c), math.radians(turn)
    d = (math.cos(t + math.pi / 2), math.sin(t + math.pi / 2))
    m = Side((c[0] - d[0] * 1.15, c[1] - d[1] * 1.15), (c[0] + d[0] * 1.15, c[1] + d[1] * 1.15))
    box(m, .35, 1.95, -.2, 0, g - .3, g + .65, 'stone', 'B')
    box(m, 0, 2.3, -.24, .03, g + .65, g + 2.1, 'band', '')
    box(m, -.04, 2.34, -.28, .06, g + 2.1, g + 2.2, 'main', '')
    for k in range(3):
        a = .08 + .73 * k
        face(m, a, a + .66, g + .76, g + 2.0, 'menu', .04)
        face(m, a + .08, a + .58, g + 1.62, g + 1.9, ('red', 'yellow', 'green')[k], .05)
        for j in range(4): face(m, a + .08, a + .08 + (.34, .46, .28, .4)[(j + k) % 4], g + .9 + .16 * j, g + .95 + .16 * j, 'frame', .05)
    p = m.at(2.9, .25)
    box(Side((p[0] - .15 * d[0], p[1] - .15 * d[1]), (p[0] + .15 * d[0], p[1] + .15 * d[1])), 0, .3, -.15, .1, g - .2, g + 1.25, 'frame', 'B')
    box(Side((p[0] - .1 * d[0], p[1] - .1 * d[1]), (p[0] + .1 * d[0], p[1] + .1 * d[1])), 0, .2, .1, .12, g + .85, g + 1.1, 'light', 'K')

def order_cover(c, turn, high, half=1.75):
    """The square roof over a car that's ordering, on one leg."""
    g, t = z_at(c), math.radians(turn)
    r = [(c[0] + math.cos(t) * a - math.sin(t) * b, c[1] + math.sin(t) * a + math.cos(t) * b) for a, b in ((-half, -half), (half, -half), (half, half), (-half, half))]
    for i, side in enumerate(sides(r)):
        face(side, 0, side.L, g + high - .42, g + high, 'main')
        if i % 2: text(side, side.L / 2, .03, g + high - .21, 'ORDER HERE', .22, 'frame')
    poly([(*p, g + high) for p in r], 'main')
    poly([(*p, g + high - .42) for p in r[::-1]], 'white')
    for a in (-.8, .8): poly([(c[0] + math.cos(t) * (a + p) - math.sin(t) * q, c[1] + math.sin(t) * (a + p) + math.cos(t) * q, g + high - .43) for p, q in ((-.25, -.2), (-.25, .2), (.25, .2), (.25, -.2))], 'light')
    leg = sides(r)[3].part(half - .16, half + .16)
    box(leg, 0, .32, -.4, -.08, g - .3, g + high - .4, 'band', 'TB')

def tall_sign(c, turn, high, wide, lines, extra=None):
    """The sign on its posts by the street, both faces lit: `lines` are the words from the top with their heights."""
    g, t = z_at(c), math.radians(turn)
    d = (math.cos(t), math.sin(t))
    s = Side((c[0] - d[0] * wide / 2, c[1] - d[1] * wide / 2), (c[0] + d[0] * wide / 2, c[1] + d[1] * wide / 2))
    for k in (.28, .72): box(s, wide * k - .16, wide * k + .16, -.16, .16, g - .4, g + high - 2.4, 'band', 'TB')
    box(s, -.5 + wide * .28, .5 + wide * .72, -.55, .55, g - .3, g + .55, 'stone', 'B')
    box(s, 0, wide, -.25, .25, g + high - 2.7, g + high, 'sign', '')
    box(s, -.06, wide + .06, -.3, .3, g + high, g + high + .1, 'cap', 'B')
    box(s, .15, wide - .15, -.2, .2, g + high - 3.75, g + high - 2.82, 'cap', '')
    for side in (s, s.flip()):
        for words, height, z, mat, w in lines: text(side, wide / 2, .28, g + high + z, words, height, mat, width=w)
        text(side, wide / 2, .22, g + high - 3.28, extra or 'OPEN LATE', .36, 'frame', width=min(wide - .7, 2.6))

def bed(r, n, seed=0.0):
    """A planted bed: clipped bushes and flowers in rows."""
    a, b, c, d = r
    g = max(z_at(p) for p in r)
    for s in sides(r): box(s, 0, s.L, -.14, 0, g - .6, g + .16, 'stone', 'B')
    K.spread(K.inset(r, .14), g + .08, 'fence')
    for k in range(n):
        f = (k + .5) / n
        p = ((a[0] + d[0]) / 2 * (1 - f) + (b[0] + c[0]) / 2 * f, (a[1] + d[1]) / 2 * (1 - f) + (b[1] + c[1]) / 2 * f)
        if k % 2:
            for j in range(4): tube((p[0] + .26 * math.cos(j * 1.57 + k), p[1] + .26 * math.sin(j * 1.57 + k)), .12, g + .08, g + .42, ('bloom', 'bloom2')[(j + k) % 2], 5, r1=.05)
        else: K.bush(p, .42, g + .05, .8, ('leaf', 'leaf2')[k // 2 % 2], seed + k)

def table(c, turn, mat):
    """A round table under an umbrella, with its seats."""
    g = z_at(c)
    tube(c, .05, g, g + 2.3, 'line', 6)
    tube(c, .5, g + .7, g + .76, 'cap', 9)
    for k in range(4):
        a = math.radians(turn) + k * math.pi / 2
        tube((c[0] + .85 * math.cos(a), c[1] + .85 * math.sin(a)), .2, g, g + .45, 'band', 7)
    tube(c, 1.25, g + 2.0, g + 2.55, mat, 8, r1=.02)

def bins(r):
    """The fence round the bins."""
    g = min(z_at(p) for p in r)
    for side in sides(r):
        box(side, 0, side.L, -.1, 0, g - .3, g + 2.0, 'fence', 'B')
        box(side, -.04, side.L + .04, -.14, .04, g + 2.0, g + 2.1, 'band', 'B')

def walk(side, a, b, out):
    """Concrete along a wall."""
    g = min(z_at(side.at(s, out)) for s in (a, b))
    box(side, a, b, 0, out, g - .5, FL - .02, 'stone', 'KB')

# ---- McDonald's -------------------------------------------------------------------------------------------
if WHICH == 'mcdonalds_grand':
    ROOF, TOP = FL + 4.05, FL + 5.5
    # the near end, towards Stadium Way: glass most of the way across, and the name on a taller wall
    a, b = 1.3, FRONT.L - 1.3
    holes = [(a, a + 5.1, FL + .55, FL + 2.85), (b - 5.1, b, FL + .55, FL + 2.85)]
    walls(FRONT, holes, TOP, 1.7)
    for p, q, r0, r1 in holes: K.glazing(FRONT, p, q, r0, r1, 4, [.74], sill='cap')
    tower(ring(W - .55, W + .35, -6.9, 5.7), FL + 6.15, 'band')
    FACE = Side(at(W - .55, 5.7), at(W - .55, -6.9))
    L = FACE.L
    for s in (.6, 6.6): K.glazing(FACE, s, s + 5.4, FL + .55, FL + 2.85, 4, [.74], sill='cap', reveal=False, depth=-.03)
    slats(FACE, 6.05, 6.55, FL + .2, FL + 5.9)
    box(FACE, -.1, L + .1, 0, 1.0, FL + 3.1, FL + 3.35, 'main', 'K')
    text(FACE, L / 2 + .55, .1, FL + 4.6, "McDONALD'S", .95, 'letter')
    text(FACE, 1.15, .1, FL + 4.6, 'M', 1.35, 'gold', weight=.02)
    # the side towards the lot: the door under its awning, and windows
    wins = [(.9, 3.3), (3.9, 6.3), (9.6, 12.0), (12.7, 15.1)]
    door = (6.95, 8.85)
    holes = [(p, q, FL + .95, FL + 2.7) for p, q in wins] + [(*door, FL, FL + 2.6)]
    walls(RIGHT, holes, TOP, 1.7)
    for p, q in wins: window(RIGHT, p, q)
    K.glass_doors(RIGHT, *door, FL, 2.6)
    awning(RIGHT, .6, 12.3, FL + 2.95, 1.1, 'main')
    slats(RIGHT, 6.4, 6.9, FL + .95, FL + 2.9); slats(RIGHT, 8.9, 9.4, FL + .95, FL + 2.9)
    text(RIGHT, 4.4, .05, FL + 4.6, "McDONALD'S", .62, 'letter')
    text(RIGHT, 7.9, .05, FL + 4.6, 'M', .95, 'gold', weight=.02)
    walk(RIGHT, 0, 21, 1.6)
    K.solid_door(RIGHT.part(0, RIGHT.L, .03), 19.0, 20.0, FL, 2.1, 'door', 'frame', depth=-.01)
    # the lane's side: two windows, each under its own little roof, as the survey has them
    wins = [(LEFT.L - 15.6, LEFT.L - 13.7), (LEFT.L - 11.9, LEFT.L - 10.0), (LEFT.L - 3.0, LEFT.L - 1.4)]
    walls(LEFT, [(p, q, FL + .95, FL + 2.5) for p, q in wins], TOP, 1.7)
    for p, q in wins: window(LEFT, p, q, hi=2.5)
    for p, q, word in ((LEFT.L - 14.6 - 1.7, LEFT.L - 9.2, 'PICK UP'), (LEFT.L - 3.6, LEFT.L - .8, '')):
        awning(LEFT, p, q, FL + 3.25, 1.1, 'main', .5)
        if word: text(LEFT, (p + q) / 2, 1.13, FL + 3.48, word, .26, 'frame')
    pick_up(LEFT, *wins[0], 'main'); pick_up(LEFT, *wins[1], 'main')
    # the far end, and the low store room behind it
    walls(END, [], TOP, 1.7)
    LOW = ring(E, E + 3.9, -6.4, 1.3)
    for side in sides(LOW)[:3]: holed(side, K.ZB, FL + 2.75, [], 'wall')
    K.parapet(LOW, FL + 2.85, FL + 2.6, 'cap', 'back', w=.2, over=.06, lip=.16)
    K.solid_door(sides(LOW)[2].part(0, 3.9, .03), 1.3, 2.3, FL, 2.1, 'door', 'frame', depth=-.01)
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=1.5, over=.12, lip=.18)
    for s, o, w, d, h in ((4.5, 8.6, 2.2, 2.0, 1.5), (10.0, 10.3, 1.6, 1.6, 1.5), (15.5, 3.4, 1.0, 1.0, 1.0), (22.3, 3.2, 2.2, 1.8, 1.4), (23.0, 9.6, 2.4, 2.0, 1.5), (19.2, 9.8, .9, .9, .9)):
        unit(RIGHT, s, -o, w, d, ROOF, h)
    # where you order: two lanes, each under a yellow roof
    for c, t in ((spot(454.8, -972.4), 33), (spot(450.3, -967.2), 33)): order_cover(c, t, 3.75)
    menu(spot(452.6, -974.2), -27); menu(spot(447.9, -968.9), -27)
    tall_sign(spot(417.4, -940.7), 54, 10.3, 4.6, [("M", 1.5, -.95, 'gold', None), ("McDONALD'S", .52, -2.2, 'letter', 3.9)], 'DRIVE-THRU')
    bed([spot(*p) for p in ((436.6, -931.9), (424.3, -938.1), (425.0, -939.6), (437.3, -933.4))], 11, 2)
    HIGH = 6

# ---- Taco Bell ----------------------------------------------------------------------------------------------
if WHICH == 'taco_bell':
    ROOF, TOP = FL + 5.0, FL + 6.4
    # LEFT faces the lot and Stadium Way; it runs from the far (east) end to the near one
    M = 12.6
    def along(u0, u1): return (M - u1, M - u0)
    wins = [along(-11.6, -9.2), along(-8.6, -6.2), along(7.6, 9.6), along(10.1, 12.0), along(-2.2, .2)]
    walls(LEFT, [(p, q, FL + .95, FL + 2.8) for p, q in wins], TOP, 1.0)
    for p, q in wins: window(LEFT, p, q, hi=2.8)
    # the taller wooden front with the name, and the purple one with the door
    WOOD = ring(.9, 6.7, N - .3, N + .85)
    tower(WOOD, FL + 6.75, 'band')
    w = sides(WOOD)[2]
    K.glazing(w, .7, 5.1, FL + .6, FL + 2.8, 4, [.74], sill='cap', reveal=False, depth=-.03)
    slats(w, .15, w.L - .15, FL + 3.2, FL + 6.6)
    text(w, w.L / 2, .1, FL + 4.95, 'TACO BELL', .9, 'letter', width=5.0)
    DOOR = ring(-5.6, -2.6, N - .3, N + .75)
    tower(DOOR, FL + 6.75, 'main')
    w = sides(DOOR)[2]
    K.glass_doors(w, .5, 2.5, FL, 2.6, reveal=False, depth=-.03)
    awning(w, .2, 2.8, FL + 2.8, 1.1, 'dark')
    # a taco: its filling, then the shell in front
    for k, c in enumerate(('leaf2', 'red', 'bloom2', 'leaf2', 'red', 'leaf2')):
        a = math.pi * (.12 + .152 * k)
        K.shape(w, 1.5 + .78 * math.cos(a), .04, [(.3 * math.cos(h * math.pi / 4), FL + 4.35 + .78 * math.sin(a) + .3 * math.sin(h * math.pi / 4)) for h in range(8)], c)
    K.shape(w, 1.5, .06, [(.92 * math.cos(k * math.pi / 12), FL + 4.3 + .88 * math.sin(k * math.pi / 12)) for k in range(13)], 'gold')
    for p, q in (along(-11.9, -5.9), along(7.2, 12.3)): awning(LEFT, p, q, FL + 3.0, .8, 'main', .22)
    walk(LEFT, 0, LEFT.L, 1.9)
    # the ends
    ends = [(1.2, 3.6), (4.2, 6.6), (7.0, 9.4)]
    walls(END, [(p, q, FL + .95, FL + 2.8) for p, q in ends], TOP, 1.0)
    for p, q in ends: window(END, p, q, hi=2.8)
    awning(END, .9, 9.7, FL + 3.0, .8, 'main', .22)
    text(END, END.L / 2, .05, FL + 4.5, 'TACO BELL', .7, 'dark')
    walls(FRONT, [], TOP, 1.0)
    LOW = ring(W - 2.1, W, -3.6, 4.0)
    for side in (sides(LOW)[0], sides(LOW)[2], sides(LOW)[3]): holed(side, K.ZB, FL + 5.3, [], 'wall')
    K.parapet(LOW, FL + 5.4, FL + 5.0, 'cap', 'back', w=.2, over=.06, lip=.18)
    K.solid_door(sides(LOW)[3].part(0, 7.6, .03), 1.4, 2.4, FL, 2.1, 'door', 'frame', depth=-.01)
    w = sides(LOW)[3]                                                                     # a painting of hills and the sun where the lane comes in
    for h, c in ((1.5, 'bloom2'), (1.1, 'bloom'), (.75, 'main')):
        K.shape(w, w.L / 2 + .9, .03 + .01 * (1.5 - h), [(h * math.cos(k * math.pi / 10), FL + 2.7 + h * math.sin(k * math.pi / 10)) for k in range(11)], c)
    K.shape(w, w.L / 2 + .9, .05, [(-2.4, FL + 2.35), (2.4, FL + 2.35), (2.4, FL + 2.75), (1.5, FL + 3.05), (.5, FL + 2.72), (-.6, FL + 3.2), (-1.6, FL + 2.8), (-2.4, FL + 3.0)], 'dark')
    # the lane's side, against the slope
    win = (M + 1.9, M + 4.0)
    walls(RIGHT, [(*win, FL + .95, FL + 2.5)], TOP, 1.0)
    window(RIGHT, *win, hi=2.5)
    awning(RIGHT, M + 1.4, M + 4.6, FL + 2.95, 1.2, 'main', .5)
    text(RIGHT, M + 3.0, 1.24, FL + 3.18, 'PICK UP', .26, 'letter')
    pick_up(RIGHT, *win, 'main')
    K.solid_door(RIGHT.part(0, RIGHT.L, .03), 7.4, 8.4, FL, 2.1, 'door', 'frame', depth=-.01)
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.4, over=.1, lip=.2)
    for s, o, w_, d, h in ((4.2, 4.5, 3.2, 2.2, 1.4), (19.6, 6.6, 3.6, 2.6, 1.4), (12.2, 2.0, 1.0, 1.0, .8), (14.2, 2.0, .9, .9, .6)): unit(RIGHT, s, -o, w_, d, ROOF, h)
    menu(at(W - 5.6, -4.6), 200)
    tall_sign(spot(431.3, -846.6), -58, 10.3, 4.4, [('TACO', .78, -.78, 'letter', 3.0), ('BELL', .78, -1.9, 'letter', 3.0)], 'DRIVE-THRU')
    bed(ring(W - 5.0, W - 3.1, -2.6, 4.2), 4, 1)
    bed(ring(E + 1.2, E + 2.9, -4.6, 4.6), 5, 3)
    for c in (at(-7.4, N + 1.35), at(9.6, N + 1.35)): tube(c, .3, z_at(c) - .2, z_at(c) + .55, 'main', 8, r1=.36); K.bush(c, .34, z_at(c) + .45, .6, 'leaf', c[0])
    HIGH = 7

# ---- Jack in the Box ------------------------------------------------------------------------------------------
if WHICH == 'jack_in_the_box':
    ROOF, TOP = FL + 4.35, FL + 5.8
    # the near end, towards Stadium Way, with its taller wall
    walls(FRONT, [], TOP, 1.2)
    HEAD = ring(W - .55, W + 1.2, -2.5, 3.5)
    tower(HEAD, FL + 7.15, 'main')
    w = sides(HEAD)[3]
    K.glazing(w, .7, 5.3, FL + .6, FL + 2.8, 4, [.74], sill='cap', reveal=False, depth=-.03)
    awning(w, .3, 5.7, FL + 2.95, 1.0, 'dark', .25)
    text(w, 3, .05, FL + 5.9, 'JACK', .95, 'letter', width=3.9)
    text(w, 3, .05, FL + 4.5, 'IN THE BOX', .62, 'letter', width=4.5)
    for p, q in ((.5, 2.4), (FRONT.L - 1.7, FRONT.L - .4)): K.glazing(FRONT, p, q, FL + .95, FL + 2.8, 2, [.74], sill='cap', reveal=False, depth=-.02)
    # the side towards the lot: the door in its red tower
    wins = [(.8, 3.2), (3.8, 6.0), (14.2, 16.0)]
    walls(RIGHT, [(p, q, FL + .95, FL + 2.8) for p, q in wins], TOP, 1.2)
    for p, q in wins: window(RIGHT, p, q, hi=2.8)
    GATE = ring(W + 6.5, W + 13.2, S - .9, S + .6)
    tower(GATE, FL + 7.15, 'main')
    w = sides(GATE)[0]
    K.glass_doors(w, 2.1, 4.1, FL, 2.6, reveal=False, depth=-.03)
    for p in (.35, 4.6): K.glazing(w, p, p + 1.5, FL + .95, FL + 2.6, 1, [.74], sill='cap', reveal=False, depth=-.03)
    awning(w, .3, 6.4, FL + 2.95, 1.3, 'dark', .3)
    text(w, w.L / 2, .05, FL + 5.85, 'JACK', .9, 'letter', width=3.9)
    text(w, w.L / 2, .05, FL + 4.5, 'IN THE BOX', .62, 'letter', width=4.5)
    awning(RIGHT, .5, 6.3, FL + 3.0, .8, 'main', .22)
    walk(RIGHT, 0, RIGHT.L, 2.6)
    # the lane's side: the window in the little tower the survey shows
    walls(LEFT, [], TOP, 1.2)
    HATCH = ring(-2.7, -.3, N - .5, N + .75)
    tower(HATCH, FL + 7.05, 'main')
    w = sides(HATCH)[2]
    K.glazing(w, .35, 2.05, FL + .95, FL + 2.5, 2, [.74], sill='cap', reveal=False, depth=-.03)
    awning(w, .05, 2.35, FL + 2.8, .9, 'dark', .4)
    text(w, 1.2, .93, FL + 2.99, 'PICK UP', .22, 'letter')
    pick_up(w, .35, 2.05, 'main')
    for p, q in ((LEFT.L - 4.2, LEFT.L - 1.6), (LEFT.L - 7.4, LEFT.L - 4.8)): K.glazing(LEFT, p, q, FL + .95, FL + 2.8, 2, [.74], sill='cap', reveal=False, depth=-.02)
    # the far end and the low part behind it
    walls(END, [], TOP, 1.2)
    LOW = ring(E, E + 1.9, -4.4, 5.6)
    for side in sides(LOW)[:3]: holed(side, K.ZB, FL + 3.15, [], 'wall')
    K.parapet(LOW, FL + 3.25, FL + 3.0, 'cap', 'back', w=.2, over=.06, lip=.16)
    K.solid_door(sides(LOW)[1].part(0, 10, .03), 2.0, 3.0, FL, 2.1, 'door', 'frame', depth=-.01)
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.4, over=.1, lip=.2)
    for s, o, w_, d, h in ((4.6, 6.3, 1.5, 1.3, .9), (8.0, 7.2, 2.6, 2.2, 1.3), (18.2, 5.7, 3.2, 2.0, 1.3), (17.2, 9.3, 1.3, 1.3, .9), (12.6, 2.2, 1.0, 1.0, .8)): unit(RIGHT, s, -o, w_, d, ROOF, h)
    menu(at(13.9, 5.4), 100)
    tall_sign(spot(357.9, -968.9), 42, 10.4, 4.0, [('JACK', .95, -.85, 'letter', 3.1), ('IN THE BOX', .52, -2.05, 'letter', 3.3)], 'DRIVE-THRU')
    for u in (-9.6, -6.6): table(at(u, S - 1.7), 20, 'main')
    bed(ring(3.0, 9.8, S - 2.5, S - 1.0), 7, 4)
    HIGH = 7

# ---- McDonald's on Bishop Boulevard --------------------------------------------------------------------------------
if WHICH == 'mcdonalds_bishop':
    FL += .12
    ROOF, TOP = FL + 4.1, FL + 5.45
    # the south end: the dining room's glass, and the name over a yellow awning
    a = [(.7, 3.9), (4.5, 7.7), (8.3, 11.7)]
    walls(FRONT, [(p, q, FL + .6, FL + 2.8) for p, q in a], TOP, 1.7)
    for p, q in a: window(FRONT, p, q, lo=.6, hi=2.8, cols=3)
    awning(FRONT, .3, FRONT.L - .3, FL + 3.0, .9, 'main')
    text(FRONT, FRONT.L / 2 + .9, .05, FL + 4.6, "McDONALD'S", .85, 'letter')
    text(FRONT, 2.0, .05, FL + 4.6, 'M', 1.2, 'gold', weight=.02)
    # the side towards the big lot: windows under yellow awnings, and the taller entrance that stands out
    def along(u0, u1): return (u0 - W, u1 - W)
    wins = [along(-19.0, -16.6), along(-15.8, -13.4), along(-12.6, -10.2), along(-9.4, -7.0), along(.1, 2.3), along(6.2, 8.2)]
    walls(RIGHT, [(p, q, FL + .95, FL + 2.7) for p, q in wins], TOP, 1.7)
    for p, q in wins: window(RIGHT, p, q)
    for p, q in (along(-19.5, -5.3), along(-.3, 2.7), along(5.8, 8.6)): awning(RIGHT, p, q, FL + 3.0, 1.0, 'main')
    text(RIGHT, along(-12.2, 0)[0], .05, FL + 4.6, "McDONALD'S", .7, 'letter')
    DOOR = ring(-5.1, -.9, S - 1.0, S + .5)
    tower(DOOR, FL + 6.1, 'band')
    w = sides(DOOR)[0]
    K.glass_doors(w, 1.1, 3.1, FL, 2.6, reveal=False, depth=-.03)
    for p in (.15, 3.35): slats(w, p, p + .7, FL + .2, FL + 5.9)
    awning(w, .0, 4.2, FL + 2.85, .9, 'main')
    text(w, 2.1, .05, FL + 4.5, 'M', 1.3, 'gold', weight=.02)
    K.solid_door(RIGHT.part(0, RIGHT.L, .03), *along(11.6, 12.6), FL, 2.1, 'door', 'frame', depth=-.01)
    # the lane's side, and the part that stands out with the two windows
    wins = [(LEFT.L - 4.0, LEFT.L - 1.2), (LEFT.L - 7.6, LEFT.L - 4.8), (LEFT.L - 11.2, LEFT.L - 8.4)]
    walls(LEFT, [(p, q, FL + .95, FL + 2.7) for p, q in wins], TOP, 1.7)
    for p, q in wins: window(LEFT, p, q)
    awning(LEFT, LEFT.L - 11.5, LEFT.L - .9, FL + 3.0, .8, 'main')
    OUT = ring(B0, B1, N - .3, BN)
    near, lane, far = sides(OUT)[3], sides(OUT)[2], sides(OUT)[1]
    hatch = [(B1 - 13.9, B1 - 12.1, 'PAY HERE'), (B1 - .9, B1 + .9, 'PICK UP')]
    walls(lane, [(p, q, FL + .95, FL + 2.5) for p, q, _ in hatch], TOP, 1.7)
    walls(near, [], TOP, 1.7); walls(far, [], TOP, 1.7)
    for p, q, word in hatch:
        window(lane, p, q, hi=2.5)
        awning(lane, p - .6, q + .6, FL + 3.1, 1.1, 'main', .5)
        text(lane, (p + q) / 2, 1.13, FL + 3.33, word, .26, 'frame')
        pick_up(lane, p, q, 'main')
    slats(lane, B1 - 9.6, B1 - 3.2, FL + 1.1, FL + 3.5)
    K.parapet(OUT, TOP + .1, FL + 5.1, 'cap', 'back', w=.3, over=.08, lip=.18)
    # the north end and the low store room behind it
    walls(END, [], TOP, 1.7)
    LOW = ring(E, E + 3.0, -7.1, 3.6)
    for side in sides(LOW)[:3]: holed(side, K.ZB, FL + 2.55, [], 'wall')
    K.parapet(LOW, FL + 2.65, FL + 2.4, 'cap', 'back', w=.2, over=.06, lip=.16)
    K.solid_door(sides(LOW)[1].part(0, 10.7, .03), 2.0, 3.0, FL, 2.1, 'door', 'frame', depth=-.01)
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=1.2, over=.1, lip=.18)
    for u, o, w_, d, h in ((-3.0, 1.1, 1.8, 2.6, 1.5), (-3.0, -3.9, 1.8, 2.4, 1.5), (-11.4, .1, 2.2, 1.8, 1.4), (9.2, .6, 2.4, 1.8, 1.6), (9.4, -4.0, 2.4, 2.6, 1.4), (4.2, .3, .9, 2.2, .8), (14.2, -1.6, 1.2, 2.6, .5)): unit(RIGHT, u - W, -(o - S), w_, d, ROOF, h)
    # where you order: two boards, on the driver's side, with a little roof over the car, and the bars that say how high a car may be
    for c, turn in ((spot(-354.2, 1755.5), 62), (spot(-350.4, 1759.3), 70)):
        menu(c, turn)
        g = z_at(c); m = math.radians(turn)
        r_ = [(c[0] + math.cos(m) * p - math.sin(m) * q, c[1] + math.sin(m) * p + math.cos(m) * q) for p, q in ((-.4, -1.3), (2.4, -1.3), (2.4, 1.3), (-.4, 1.3))]
        for side in sides(r_): face(side, 0, side.L, g + 3.2, g + 3.5, 'main')
        poly([(*q, g + 3.5) for q in r_], 'main'); poly([(*q, g + 3.2) for q in r_[::-1]], 'white')
        tube((c[0] - math.cos(m) * .1, c[1] - math.sin(m) * .1), .1, g + 2.1, g + 3.25, 'band', 7)
    for c in (spot(-342.6, 1750.2), spot(-342.6, 1757.2)):
        g = z_at(c)
        tube(c, .09, g - .3, g + 3.3, 'band', 7)
        bar = Side((c[0], c[1]), (c[0], c[1] - 2.7)) if c[1] > spot(0, 1753)[1] else Side((c[0], c[1]), (c[0], c[1] + 2.7))
        box(bar, 0, 2.7, -.08, .08, g + 3.1, g + 3.3, 'yellow', '')
    bins([spot(*p) for p in ((-350.2, 1765.9), (-342.8, 1766.4), (-342.4, 1760.6), (-349.8, 1760.1))])
    # the big letter by the avenue, as high as the survey has it
    c = spot(-375.2, 1756.0); g = z_at(c)
    s = Side((c[0] - 3.0, c[1] - .5), (c[0] + 3.0, c[1] + .5))
    for p in (1.5, 4.5): box(s, p - .17, p + .17, -.17, .17, g - .4, g + 6.1, 'band', 'TB')
    box(s, .7, 5.3, -.55, .55, g - .3, g + .5, 'stone', 'B')
    box(s, .1, 5.9, -.24, .24, g + 5.1, g + 6.3, 'sign', ''); box(s, .04, 5.96, -.28, .28, g + 6.3, g + 6.4, 'cap', 'B')
    for side in (s, s.flip()):
        text(side, 3, .28, g + 5.7, "McDONALD'S", .66, 'letter', width=5.2)
        for k in range(6): text(side, 3, -.14 + .06 * k, g + 8.55, 'M', 4.1, 'gold', weight=.01)
    bed([at(u, v) for u, v in ((3.1, S - 1.35), (11.0, S - 1.35), (11.0, S - .15), (3.1, S - .15))], 8, 6)
    bed([spot(*p) for p in ((-359.2, 1765.2), (-352.4, 1765.8), (-352.2, 1762.0), (-357.6, 1762.4))], 7, 7)
    HIGH = 7

def patio_cover(u0, u1, v0, v1, z, posts):
    """A slatted roof over the tables, on thin posts at `posts`."""
    for s in sides(ring(u0, u1, v0, v1)): box(s, 0, s.L, -.14, 0, z - .22, z, 'band', 'K')
    n = round((u1 - u0) / .5)
    for k in range(n):
        u = u0 + (k + .5) * (u1 - u0) / n
        s = Side(at(u, v0), at(u, v1))
        box(s, 0, s.L, -.05, .05, z - .14, z - .02, 'wood', '')
    for c in posts: tube(at(*c), .08, z_at(at(*c)) - .3, z - .1, 'band', 6)

def cup(side, s, z, h, out=0):
    """A picture of a hot drink on a wall: the cup, its lid and sleeve, and steam."""
    K.shape(side, s, out + .04, [(.66 * h * math.cos(a * math.pi / 10), z + .5 * h + .66 * h * math.sin(a * math.pi / 10)) for a in range(20)], 'main')
    K.shape(side, s, out + .05, [(-.27 * h, z + .62 * h), (-.2 * h, z), (.2 * h, z), (.27 * h, z + .62 * h)], 'letter')
    K.shape(side, s, out + .06, [(-.25 * h, z + .46 * h), (-.222 * h, z + .18 * h), (.222 * h, z + .18 * h), (.25 * h, z + .46 * h)], 'wood')
    K.shape(side, s, out + .06, [(-.31 * h, z + .62 * h), (.31 * h, z + .62 * h), (.26 * h, z + .74 * h), (-.26 * h, z + .74 * h)], 'cap')
    for d in (-.1, .1): K.shape(side, s + d * h, out + .05, [(-.03 * h, z + .8 * h), (.03 * h, z + .8 * h), (.07 * h, z + .9 * h), (.02 * h, z + h), (-.03 * h, z + h), (.01 * h, z + .9 * h)], 'letter')

# ---- Starbucks on Brelsford Drive ---------------------------------------------------------------------------------
if WHICH == 'starbucks_bishop':
    FL += .1
    SPLIT, ROOF = 5.3, FL + 4.4
    TALL, LOW = ring(W, SPLIT, S, N), ring(SPLIT, E, S, N)
    HI, LO = FL + 6.1, FL + 4.95
    s_, _, n_, w_ = sides(TALL)
    # the cafe, towards the lot: glass under the long patio cover, and the name above it
    glass = [(.5, 3.5), (4.0, 7.0), (7.5, 9.1), (11.6, 15.5)]
    walls(s_, [(p, q, FL + .5, FL + 2.8) for p, q in glass] + [(9.35, 11.3, FL, FL + 2.8)], HI, 2.6)
    for p, q in glass: window(s_, p, q, lo=.5, hi=2.8, cols=max(2, round((q - p) / 1.1)))
    K.glass_doors(s_, 9.35, 11.3, FL, 2.8)
    slats(s_, .2, 4.6, FL + 3.7, FL + 5.9)
    text(s_, 9.9, .05, FL + 4.7, 'STARBUCKS', .85, 'letter')
    cup(s_, 2.4, FL + 4.0, 1.55, .12)
    patio_cover(W, SPLIT + 1.1, S - 2.15, S - .02, FL + 3.3, [(u, S - 2.0) for u in (-10.5, -6.4, -2.3, 1.8, 6.2)])
    # the side towards Chipotle's street corner, with a second cover over its tables
    glass = [(.9, 4.1), (4.7, 7.9)]
    walls(w_, [(p, q, FL + .5, FL + 2.8) for p, q in glass], HI, 2.6)
    for p, q in glass: window(w_, p, q, lo=.5, hi=2.8, cols=3)
    cup(w_, w_.L / 2, FL + 4.0, 1.55)
    patio_cover(W - 3.4, W - .02, -4.3, 2.3, FL + 3.3, [(W - 3.25, v) for v in (-4.15, -1.0, 2.15)])
    # the kitchen end, lower
    k_s, k_e, k_n, _ = sides(LOW)
    walls(k_s, [(2.6, 4.4, FL + .95, FL + 2.7)], LO, 1.4); window(k_s, 2.6, 4.4)
    K.solid_door(k_s.part(0, k_s.L, .03), 6.2, 7.2, FL, 2.1, 'door', 'frame', depth=-.01)
    walls(k_e, [], LO, 1.4); walls(k_n, [], LO, 1.4)
    slats(k_e, 1.2, k_e.L - 1.2, FL + 1.1, FL + 3.3)
    text(k_e, k_e.L / 2, .05, FL + 4.25, 'DRIVE THRU', .55, 'letter')
    # the lane's side, and the little tower where you pick up
    walls(n_, [(1.0, 3.4, FL + .95, FL + 2.6), (11.6, 14.6, FL + .95, FL + 2.6)], HI, 2.6)
    window(n_, 1.0, 3.4, hi=2.6); window(n_, 11.6, 14.6, hi=2.6, cols=3)
    HATCH = ring(-3.6, -.6, N - .4, N + 1.2)
    tower(HATCH, HI, 'main')
    h = sides(HATCH)[2]
    K.glazing(h, .55, 2.45, FL + .95, FL + 2.5, 2, [.74], sill='cap', reveal=False, depth=-.03)
    awning(h, .05, 2.95, FL + 2.85, 1.0, 'band', .4)
    text(h, 1.5, 1.03, FL + 3.04, 'PICK UP', .24, 'letter')
    cup(h, 1.5, FL + 3.8, 1.7)
    pick_up(h, .55, 2.45, 'main')
    K.parapet(TALL, HI + .1, ROOF, 'cap', 'back', w=.4, over=.1, lip=.2)
    K.parapet(LOW, LO + .1, ROOF, 'cap', 'back', w=.35, over=.1, lip=.2)
    step = sides(TALL)[1]
    holed(step, ROOF, HI, [], 'band', lifts=False)
    for u, v, w, d, hh in ((-5.3, -2.0, 3.0, 2.8, 1.1), (9.9, -.4, 3.0, 1.8, 1.1), (-.4, .6, 1.0, 1.0, .6)): unit(RIGHT, u - W, -(v - S), w, d, ROOF, hh)
    menu(at(16.1, -1.6), PLACE['turn'])
    c = at(16.1, 1.9); g = z_at(c)
    tube(c, .09, g - .3, g + 2.9, 'band', 7); box(Side(c, at(19.2, 1.9)), 0, 3.1, -.07, .07, g + 2.7, g + 2.9, 'yellow', '')
    for c in ((-12.4, -2.9), (-12.4, .7), (-9.3, S - 1.2), (-5.0, S - 1.2)): table(at(*c), 20, 'main')
    for c in ((3.2, S - 1.1), (7.0, S - .7)): c = at(*c); tube(c, .3, z_at(c) - .2, z_at(c) + .55, 'band', 8, r1=.36); K.bush(c, .34, z_at(c) + .45, .6, 'leaf', c[0])
    bins(ring(10.9, 16.0, -11.5, -8.0))
    bed(ring(-15.9, -14.6, -5.2, 2.2), 7, 2)
    tall_sign(spot(-45.0, 1877.4), -12, 5.6, 2.9, [('STARBUCKS', .42, -.6, 'letter', 2.5)], 'DRIVE-THRU')
    HIGH = 7

# ---- Chipotle -----------------------------------------------------------------------------------------------------
if WHICH == 'chipotle':
    FL += .1
    ROOF, TOP = FL + 4.6, FL + 5.65
    # the north side, towards the street and most of the lot
    glass = [(.8, 3.6), (4.2, 7.0), (7.6, 10.4)]
    walls(LEFT, [(p, q, FL + .6, FL + 2.8) for p, q in glass], TOP, 1.9)
    for p, q in glass: window(LEFT, p, q, lo=.6, hi=2.8, cols=3)
    awning(LEFT, .5, 10.7, FL + 2.95, .9, 'main', .18)
    slats(LEFT, 13.2, 20.2, FL + 1.1, FL + 3.4)
    text(LEFT, 5.7, .05, FL + 4.65, 'CHIPOTLE', .95, 'letter')
    # a red pepper beside the name
    def pepper(side, s, z, h):
        pts = [(h * (.5 * math.cos(a) - .1), z + h * .42 * math.sin(a)) for a in (x * math.pi / 8 for x in range(-1, 9))] + [(h * (.34 * math.cos(a) - .12), z + h * (.2 * math.sin(a) - .1)) for a in (x * math.pi / 8 for x in range(8, -2, -1))]
        K.shape(side, s, .05, pts, 'red'); K.shape(side, s + .4 * h, .06, [(-.1 * h, z - .22 * h), (.12 * h, z - .22 * h), (.06 * h, z - .06 * h), (-.06 * h, z - .06 * h)], 'green')
    pepper(LEFT, 10.6, FL + 4.6, 1.5)
    # the east end: the way in, under the flat awning, and the tables outside
    d = (4.6, 6.6)
    glass = [(.7, 3.9), (7.3, 11.1)]
    walls(END, [(p, q, FL + .6, FL + 2.8) for p, q in glass] + [(*d, FL, FL + 2.6)], TOP, 1.9)
    for p, q in glass: window(END, p, q, lo=.6, hi=2.8, cols=3)
    K.glass_doors(END, *d, FL, 2.6)
    awning(END, 3.9, 11.4, FL + 2.85, 1.3, 'main', .2)
    text(END, END.L / 2, .05, FL + 4.65, 'CHIPOTLE', .95, 'letter')
    # the lane's side: the tower with the window, as the survey has it
    walls(RIGHT, [(1.2, 3.4, FL + .95, FL + 2.6)], TOP, 1.9); window(RIGHT, 1.2, 3.4, hi=2.6)
    K.solid_door(RIGHT.part(0, RIGHT.L, .03), 6.0, 7.0, FL, 2.1, 'door', 'frame', depth=-.01)
    HATCH = ring(4.2, 8.7, S - 1.1, S + .5)
    tower(HATCH, FL + 6.15, 'wall')
    h = sides(HATCH)[0]
    slats(h, .2, 4.3, FL + 3.5, FL + 5.9)
    K.glazing(h, 1.3, 3.2, FL + .95, FL + 2.5, 2, [.74], sill='cap', reveal=False, depth=-.03)
    awning(h, .5, 4.0, FL + 2.9, 1.8, 'main', .35)
    text(h, 2.25, 1.83, FL + 3.07, 'PICK UP', .24, 'letter')
    pick_up(h, 1.3, 3.2, 'main')
    # the west end, towards the bins
    walls(FRONT, [], TOP, 1.9)
    text(FRONT, FRONT.L / 2, .05, FL + 4.65, 'CHIPOTLE', .95, 'letter')
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.35, over=.1, lip=.2)
    for u, v, w, d_, hh in ((-4.8, 1.3, 3.4, 2.2, 1.3), (-1.8, 1.8, 2.2, 1.6, 1.3), (5.2, -3.6, 1.8, 1.4, 1.1), (.9, -4.6, 1.2, 1.2, 1.1)): unit(RIGHT, u - W, -(v - S), w, d_, ROOF, hh)
    for c in ((14.6, 2.6), (16.9, .2), (14.7, -3.4)): table(at(*c), 15, 'main')
    for a, b in (((13.2, 4.6), (18.2, 4.6)), ((18.2, 4.6), (18.2, -5.2)), ((18.2, -5.2), (13.6, -5.2))):  # a low rail round them
        f = Side(at(*a), at(*b)); g = min(z_at(at(*a)), z_at(at(*b)))
        box(f, 0, f.L, -.03, .03, g + .88, g + .95, 'band', '')
        for k in range(round(f.L / 1.2) + 1): c = f.at(f.L * k / round(f.L / 1.2), 0); tube(c, .04, z_at(c) - .2, g + .9, 'band', 5)
    bins(ring(-32.3, -25.5, 13.7, 19.7))
    bed(ring(-12.2, -10.9, -3.0, 5.0), 7, 5)
    bed(ring(-3.4, 2.4, N + .15, N + 1.15), 5, 8)
    HIGH = 7

# ---- Washington Trust Bank ----------------------------------------------------------------------------------------
if WHICH == 'washington_trust':
    FL += .1
    ROOF, TOP = FL + 5.1, FL + 6.25
    # the front, towards Bishop Boulevard: a flat roof along the left and the taller way in on the right
    glass = [(.8, 3.7), (4.3, 7.2)]
    walls(RIGHT, [(p, q, FL + .5, FL + 2.9) for p, q in glass], TOP, 1.2)
    for p, q in glass: window(RIGHT, p, q, lo=.5, hi=2.9, cols=3)
    awning(RIGHT, .2, 8.2, FL + 3.1, 1.4, 'main', .25)
    PORCH = ring(.7, 8.9, -13.8, -11.2)
    f, e_, _, w_ = sides(PORCH)
    wide = (2.0, 6.2)
    for s in (f, e_, w_): holed(s, K.ZB, FL + 6.45, [(*wide, FL, FL + 3.3)] if s is f else [], 'foot')
    K.parapet(PORCH, FL + 6.55, FL + 6.2, 'cap', 'foot', w=.25, over=.08, lip=.2)
    K.glazing(f, *wide, FL + 2.45, FL + 3.3, 4, 1, depth=.3)
    K.glazing(f, wide[0], 3.1, FL, FL + 2.45, 1, 1, depth=.3); K.glazing(f, 5.1, wide[1], FL, FL + 2.45, 1, 1, depth=.3)
    K.glass_doors(f, 3.1, 5.1, FL, 2.45, depth=.3)
    awning(f, 1.6, 6.6, FL + 3.4, .9, 'main', .22)
    text(f, f.L / 2, .05, FL + 4.95, 'WASHINGTON TRUST', .6, 'letter', width=6.6)
    for s in (.7, 7.5): box(f.part(s - .12, s + .12, .0), 0, .24, 0, .16, FL + 2.0, FL + 2.45, 'light', 'K')
    # the two long sides
    glass = [(2.2, 4.6), (6.6, 9.0), (11.0, 13.4), (15.4, 17.8)]
    for side in (END, FRONT):
        walls(side, [(p, q, FL + .8, FL + 2.9) for p, q in glass], TOP, 1.2)
        for p, q in glass: window(side, p, q, lo=.8, hi=2.9, cols=2); awning(side, p - .15, q + .15, FL + 3.0, .6, 'main', .2, lights=False)
    text(END, END.L / 2, .05, FL + 5.55, 'WASHINGTON TRUST', .55, 'letter', width=6.2)
    text(FRONT, FRONT.L / 2, .05, FL + 5.55, 'WASHINGTON TRUST', .55, 'letter', width=6.2)
    # the back: the tellers' big window, and three lanes under the cover the survey has
    walls(LEFT, [(5.0, 10.2, FL + .95, FL + 2.7)], TOP, 1.2)
    window(LEFT, 5.0, 10.2, cols=4)
    K.solid_door(LEFT.part(0, LEFT.L, .03), 1.2, 2.2, FL, 2.1, 'door', 'frame', depth=-.01)
    CU0, CU1, CV1 = -4.6, 5.0, 21.1
    COVER = ring(CU0, CU1, N + .02, CV1)
    Z = FL + 4.25
    poly([(*p, Z) for p in COVER], 'flat'); poly([(*p, Z - .8) for p in COVER[::-1]], 'white')
    for k, s in enumerate(sides(COVER)):
        if k == 0: continue
        face(s, 0, s.L, Z - .8, Z, 'main'); box(s, -.03, s.L + .03, 0, .05, Z - .08, Z + .03, 'cap', 'K')
    LANES = ((N + .1, 12.7), (13.5, 16.3), (17.1, 19.9))
    # drivers come up with the window on their left, from the west here: each lane has its number, its light and its way under
    for s, flip in ((sides(COVER)[3], True), (sides(COVER)[1], False)):
        for k, (a, b) in enumerate(LANES):
            m = (a + b) / 2 - N
            text(s, s.L - m if flip else m, .03, Z - .4, str(k + 1), .46, 'letter')
            if flip: face(s, s.L - m + .55, s.L - m + .85, Z - .54, Z - .24, 'go', .03)
    for k, (v, high) in enumerate(((13.1, 1), (16.7, 1), (20.5, 0))):
        isle = ring(-4.2, 4.6, v - .36, v + .36)
        g = max(z_at(p) for p in isle)
        for s in sides(isle): box(s, 0, s.L, -.1, 0, g - .6, g + .15, 'stone', 'B')
        K.spread(K.inset(isle, .08), g + .14, 'stone')
        for u in (-3.6, 4.0): s = Side(at(u - .17, v), at(u + .17, v)); box(s, 0, .34, -.17, .17, g, Z - .75, 'foot', 'TB')
        for u in (-4.6, 5.0): c = at(u, v); tube(c, .1, z_at(c) - .3, z_at(c) + 1.0, 'yellow', 7)
        if high:                                                                          # the tube that carries your money in, and its screen
            s = Side(at(-.5, v), at(.5, v))
            box(s, 0, 1.0, -.25, .25, g + .1, g + 1.75, 'kit', 'B')
            for d in (s, s.flip()): face(d, .2, .8, g + 1.05, g + 1.5, 'menu', .27 if d is s else .27)
            c = at(.9, v); tube(c, .09, g + .1, Z - .75, 'kit', 7)
    for a, b in LANES:
        for u in (-2.6, 0.2, 3.0): poly([(*at(u + p, (a + b) / 2 + q), Z - .81) for p, q in ((-.25, -.2), (-.25, .2), (.25, .2), (.25, -.2))], 'light')
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.4, over=.12, lip=.22)
    for u, v, w, d, hh in ((-4.0, -5.0, 2.2, 2.8, 1.2), (4.6, -6.0, 1.6, 2.6, 1.0), (-2.4, 4.0, 1.4, 1.2, .9), (5.0, 3.6, 1.6, 2.4, 1.0)): unit(RIGHT, u - W, -(v - S), w, d, ROOF, hh)
    bed(ring(-7.4, -.6, S - 2.6, S - 1.55), 9, 3)
    bed(ring(E + .2, E + 1.3, -8.6, 4.4), 11, 6)
    bed(ring(W - 1.25, W - .15, -9.6, 5.0), 11, 9)
    c = at(-1.2, -14.9); g = z_at(c); tube(c, .07, g - .2, g + 7.5, 'kit', 7); tube(c, .12, g + 7.5, g + 7.65, 'yellow', 7)
    s = Side(c, at(1.2, -15.1))
    for d in (s, s.flip()):                                                                # the flag
        L = d.L; f0, f1 = (.08, L) if d is s else (0, L - .08)
        for k in range(7): face(d, f0, f1, g + 6.0 + .19 * k, g + 6.19 + .19 * k, 'red' if k % 2 == 0 else 'white', .01)
        a, b = (f0, f0 + .95) if d is s else (f1 - .95, f1)
        face(d, a, b, g + 6.57, g + 7.33, 'blue', .02)
    tall_sign(spot(206.4, 1854.8), -16.5, 5.0, 3.0, [('WASHINGTON', .36, -.75, 'letter', 2.5), ('TRUST BANK', .36, -1.4, 'letter', 2.5)], 'DRIVE-UP BANKING')
    HIGH = 7

# ---- Jiffy Lube ---------------------------------------------------------------------------------------------------
if WHICH == 'jiffy_lube':
    FL += .04
    ROOF, TOP = FL + 4.35, FL + 5.25
    BAYS = [(-8.6, -5.4), (-4.8, -1.6), (-1.0, 2.2)]                                       # three lanes that go right through: the map has them
    def bay(side, a, b, n):
        z = FL + 3.05
        K.opening(side, a, b, FL - .3, z, .15, 'wall')
        face(side, a, b, FL - .3, z, 'kit', -.15)
        h = (z - FL + .06) / 5
        for k in range(5):
            if k in (2, 3):
                for j in range(4): face(side, a + .1 + j * (b - a - .1) / 4, a + (j + 1) * (b - a - .1) / 4, FL - .06 + h * k + .07, FL - .06 + h * (k + 1) - .07, 'glass', -.13)
            face(side, a, b, FL - .06 + h * k - .02, FL - .06 + h * k + .02, 'line', -.13)
        for s in (a, b): box(side, s - .11, s + .11, 0, .05, FL - .3, z + .1, 'main', 'KB')
        box(side, a - .11, b + .11, 0, .05, z, z + .14, 'main', 'K')
        text(side, (a + b) / 2, .03, z + .5, n, .42, 'band')
        for s in (a - .28, b + .28): c = side.at(s, .55); tube(c, .1, z_at(c) - .3, z_at(c) + .95, 'yellow', 7)
    front = [(a - W, b - W) for a, b in BAYS]
    glass = [(13.0, 15.4), (18.0, 20.0)]
    door = (15.8, 17.6)
    walls(RIGHT, [(a, b, K.ZB, FL + 3.05) for a, b in front] + [(p, q, FL + .7, FL + 2.6) for p, q in glass] + [(*door, FL, FL + 2.5)], TOP, 1.15)
    for k, (a, b) in enumerate(front): bay(RIGHT, a, b, str(k + 1))
    for p, q in glass: window(RIGHT, p, q, lo=.7, hi=2.6)
    K.glass_doors(RIGHT, *door, FL, 2.5)
    awning(RIGHT, 12.4, 20.4, FL + 2.8, 1.5, 'main', .3)
    text(RIGHT, 16.4, .05, FL + 4.68, 'JIFFY LUBE', .72, 'letter')
    text(RIGHT, 6.2, .05, FL + 4.68, 'OIL CHANGE', .55, 'letter')
    # the back, where cars come out
    back = [(E - b, E - a) for a, b in BAYS[::-1]]
    walls(LEFT, [(a, b, K.ZB, FL + 3.05) for a, b in back] + [(2.0, 4.0, FL + 1.3, FL + 2.6)], TOP, 1.15)
    for k, (a, b) in enumerate(back): bay(LEFT, a, b, str(3 - k))
    window(LEFT, 2.0, 4.0, lo=1.3, hi=2.6)
    K.solid_door(LEFT.part(0, LEFT.L, .03), 5.4, 6.4, FL, 2.1, 'door', 'frame', depth=-.01)
    text(LEFT, LEFT.L / 2, .05, FL + 4.68, 'JIFFY LUBE', .72, 'letter')
    walls(END, [(2.2, 4.6, FL + .7, FL + 2.6), (7.0, 9.4, FL + .7, FL + 2.6)], TOP, 1.15)
    for p, q in ((2.2, 4.6), (7.0, 9.4)): window(END, p, q, lo=.7, hi=2.6)
    text(END, END.L / 2, .05, FL + 4.68, 'JIFFY LUBE', .72, 'letter')
    walls(FRONT, [], TOP, 1.15)
    text(FRONT, FRONT.L / 2, .05, FL + 4.68, 'OIL CHANGE', .6, 'letter')
    slats(FRONT, 3.2, 8.8, FL + 1.2, FL + 3.4, 'kit')
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.35, over=.1, lip=.2)
    for u, v, w, d, hh in ((3.6, -1.2, 1.6, 1.4, 1.2), (6.6, -2.4, 2.4, 1.6, 1.1), (6.2, 1.2, 1.1, 1.0, 1.2), (-7.4, 2.4, 1.0, 1.0, 1.1)): unit(RIGHT, u - W, -(v - S), w, d, ROOF, hh)
    # the small things: tires, drums of old oil, a bench, a board with the day's price
    for k, (u, n) in enumerate(((3.05, 4), (3.05, 3))):
        c = at(u + .0, S - .5 - .0) if k == 0 else at(u - .0, N + .5); g = z_at(c)
        for j in range(n): tube(c, .32, g + .2 * j, g + .2 * j + .18, 'rubber', 10)
    for k in range(3): c = at(8.2 + .68 * k, N + .6); tube(c, .29, z_at(c) - .2, z_at(c) + .88, ('sea', 'main', 'sea')[k], 10)
    b = Side(at(9.0, S - .9), at(10.6, S - .9)); g = FL - .04
    box(b, 0, 1.6, -.22, .2, g + .4, g + .47, 'wood', ''); box(b, 0, 1.6, -.28, -.22, g + .55, g + .92, 'wood', '')
    for s in (.2, 1.4): box(b, s - .05, s + .05, -.2, .18, g - .2, g + .4, 'frame', 'TB')
    c = at(3.9, S - 2.6); g = z_at(c); s = Side(c, at(4.7, S - 2.6))
    for d in (s, s.flip()): box(d, 0, .8, 0, .05, g, g + 1.15, 'frame', 'KB'); face(d, .06, .74, g + .12, g + 1.07, 'menu', .06); text(d, .4, .07, g + .78, 'OIL', .2, 'main'); text(d, .4, .07, g + .42, 'TODAY', .14, 'frame')
    tall_sign(spot(297.0, 1876.5), -14.3, 6.2, 3.0, [('JIFFY', .6, -.75, 'letter', 2.2), ('LUBE', .6, -1.6, 'letter', 2.2)], 'NO WAITING')
    HIGH = 7

def slope(r0, z0, r1, z1, mat):
    """A roof sloping in on every side, from the ring r0 up to r1."""
    for i in range(4):
        j = (i + 1) % 4
        quad((*r0[i], z0), (*r0[j], z0), (*r1[j], z1), (*r1[i], z1), mat)

def eaves(r0, z0, r_wall, z_wall, mat='cap', deep=.22):
    """The board round the foot of a roof, and the boards under it back to the wall."""
    for s in sides(r0): face(s, 0, s.L, z0 - deep, z0, mat)
    for i in range(4):
        j = (i + 1) % 4
        quad((*r_wall[i], z_wall), (*r_wall[j], z_wall), (*r0[j], z0 - deep), (*r0[i], z0 - deep), 'band')

# ---- Pizza Hut ----------------------------------------------------------------------------------------------------
if WHICH == 'pizza_hut':
    EDGE, HAT = ring(W - .9, E + .9, S - .9, N + .9), ring(-6.3, 9.5, -1.4, 4.9)
    LO, MI, UP = FL + 2.85, FL + 4.35, FL + 6.55
    TOP = FL + 3.0
    eaves(EDGE, LO, BODY, TOP)
    slope(EDGE, LO, HAT, MI, 'shingle')
    # the hat: the survey has it, 2.2 m high and sunk in the middle where the machines stand
    CROWN = ring(-5.5, 8.7, -.6, 4.1)
    slope(HAT, MI - .02, CROWN, UP, 'main')
    for s in sides(HAT): box(s, 0, s.L, -.05, .07, MI - .1, MI + .1, 'cap', 'K')
    K.parapet(CROWN, UP + .1, MI + .5, 'cap', 'back', w=.3, over=.08, lip=.16)
    for u, v, w, d in ((-3.9, .6, 2.0, 1.8), (-.4, .6, 2.2, 1.6), (4.4, .6, 2.4, 1.9)): unit(RIGHT, u - W, -(v - S), w, d, MI + .5, .9)
    for v, flip in ((-1.0, False), (4.5, True)):                                            # its name on both long slopes, standing off it
        s = Side(at(-5.6, v - .12), at(8.8, v - .12)) if not flip else Side(at(8.8, v + .12), at(-5.6, v + .12))
        box(s, 3.2, 11.2, -.2, .02, MI + .55, MI + 1.75, 'sign', '')
        text(s, 7.2, .05, MI + 1.15, 'PIZZA HUT', .8, 'letter')
    # walls of brick, with the windows that lean in at the top
    def lean(side, a, b):
        z0, z1 = FL + .9, FL + 2.7
        face(side, a - .1, b + .1, z0 - .1, z1 + .1, 'dark', .012)
        K.shape(side, (a + b) / 2, .03, [(-(b - a) / 2, z0), ((b - a) / 2, z0), ((b - a) / 2 - .28, z1), (-(b - a) / 2 + .28, z1)], 'glass')
        for x in (-.28, .28): K.shape(side, (a + b) / 2, .05, [(x - .03, z0), (x + .03, z0), (x + .03, z1), (x - .03, z1)], 'frame')
        box(side, a - .15, b + .15, 0, .14, z0 - .16, z0 - .06, 'cap', 'K')
    for side, wins in ((RIGHT, (1.2, 4.2, 7.2, 10.2, 13.2, 16.2, 19.2)), (END, (1.4, 4.9, 8.4)), (LEFT, (1.2, 4.2, 15.6, 18.6)), (FRONT, ())):
        holed(side, K.ZB, TOP, [], 'wall')
        for s in wins: lean(side, s, s + 1.9)
    # the way in from the lot, under its own flat-topped gable
    PORCH = ring(.2, 5.2, N - .6, N + 1.1)
    for k, s in enumerate(sides(PORCH)): holed(s, K.ZB, FL + 4.5, [(1.1, 3.9, FL, FL + 2.5)] if k == 2 else [], 'wall')
    f = sides(PORCH)[2]
    K.glass_doors(f, 1.5, 3.5, FL, 2.5); K.glazing(f, 1.1, 1.5, FL, FL + 2.5, 1, 1); K.glazing(f, 3.5, 3.9, FL, FL + 2.5, 1, 1)
    awning(f, .5, 4.5, FL + 2.65, .9, 'main', .22)
    face(f, .3, 4.7, FL + 3.1, FL + 4.3, 'sign', .03); text(f, 2.5, .06, FL + 3.7, 'PIZZA HUT', .58, 'letter')
    K.parapet(PORCH, FL + 4.6, FL + 4.4, 'cap', 'wall', w=.2, over=.1, lip=.2)
    # the low kitchen on the end, with its door
    LOW = ring(-12.2, W + .02, -4.0, 6.4)
    for k, s in enumerate(sides(LOW)):
        if k != 1: holed(s, K.ZB, FL + 2.75, [], 'wall')
    K.parapet(LOW, FL + 2.9, FL + 2.65, 'cap', 'back', w=.2, over=.08, lip=.18)
    K.solid_door(sides(LOW)[3].part(0, 10.4, .03), 2.0, 3.0, FL, 2.1, 'door', 'frame', depth=-.01)
    face(sides(LOW)[3], 5.6, 8.6, FL + 1.0, FL + 2.3, 'sign', .03); text(sides(LOW)[3], 7.1, .06, FL + 1.65, 'DELIVERY', .42, 'letter')
    bed(ring(-8.6, -.6, N + 1.0, N + 1.9), 9, 4); bed(ring(6.0, 12.0, N + 1.0, N + 1.9), 7, 8)
    for c in ((-2.0, S - 1.5), (4.5, S - 1.5), (11.0, S - 1.5)): K.bush(at(*c), .55, z_at(at(*c)) - .1, 1.0, 'leaf', c[0])
    tall_sign(spot(341.4, -1034.6), 62, 6.4, 3.0, [('PIZZA', .6, -.75, 'letter', 2.3), ('HUT', .6, -1.65, 'letter', 1.7)], 'OPEN LATE')
    HIGH = 7

# ---- Golden Teriyaki ------------------------------------------------------------------------------------------------
if WHICH == 'golden_teriyaki':
    FL += .04
    EDGE, RIM = ring(W - 1.1, E + 1.1, S - 1.1, N + 1.1), ring(W + .15, E - .15, S + .15, N - .15)
    LO, UP = FL + 2.85, FL + 4.1
    eaves(EDGE, LO, BODY, FL + 2.95, 'main')
    slope(EDGE, LO, RIM, UP, 'shingle')
    for s in sides(RIM): box(s, -.06, s.L + .06, -.1, .1, UP - .06, UP + .12, 'orange', '')
    K.spread(K.inset(RIM, .1), UP - .45, 'flat')
    for s in sides(K.inset(RIM, .1)): quad((*s.at(s.L, 0), UP - .45), (*s.at(0, 0), UP - .45), (*s.at(0, 0), UP + .1), (*s.at(s.L, 0), UP + .1), 'back')
    for u, v, w, d in ((-.9, -.4, 1.6, 2.0), (2.4, -.6, 1.6, 2.4), (-4.0, -2.2, .9, 2.2)): unit(RIGHT, u - W, -(v - S), w, d, UP - .45, 1.2)
    unit(RIGHT, -3.6 - W, -(-5.6 - S), 2.6, 1.2, UP - .45, .95)
    def posts(side, n):
        for k in range(n + 1): box(side, side.L * k / n - (.3 if k == n else 0), side.L * k / n + (0 if k == n else .3), 0, .12, K.ZB, FL + 2.95, 'main', 'KTB')
    # the end and the long side by the lot have the windows and the way in; a string of paper lanterns under the eaves
    def eating(side, n, doors=()):
        w = side.L / n
        holes = [(k * w + .55, (k + 1) * w - .25, FL if k in doors else FL + .75, FL + 2.5) for k in range(n)]
        walls(side, holes, FL + 2.95)
        posts(side, n)
        for k, (a, b, z0, z1) in enumerate(holes):
            if k in doors: K.glass_doors(side, a, b, FL, 2.5)
            else: K.glazing(side, a, b, z0, z1, 2, [.74], sill='cap')
        for k in range(n):
            for f in (.25, .75):
                c = side.at((k + f) * w, .62); z = FL + 2.34
                tube(c, .1, z, z + .1, 'lantern', 8, r1=.17); tube(c, .17, z + .1, z + .24, 'lantern', 8); tube(c, .17, z + .24, z + .34, 'lantern', 8, r1=.08)
                tube(c, .015, z + .34, z + .62, 'frame', 4)
    eating(RIGHT, 5, (2,)); eating(FRONT, 5); eating(LEFT, 5)
    walls(END, [], FL + 2.95); posts(END, 4)
    K.solid_door(END.part(0, END.L, .03), 5.2, 6.2, FL, 2.1, 'door', 'frame', depth=-.01)
    for side, n in ((RIGHT, 'GOLDEN TERIYAKI'), (END, 'GOLDEN TERIYAKI'), (FRONT, 'TERIYAKI')):       # boards standing on the roof's slope
        L = side.L / 2; w = 7.4 if len(n) > 9 else 4.6
        box(side, L - w / 2, L + w / 2, .3, .5, FL + 3.5, FL + 4.7, 'sign', '')
        box(side, L - w / 2 - .06, L + w / 2 + .06, .28, .54, FL + 4.7, FL + 4.78, 'orange', '')
        text(side, L, .53, FL + 4.1, n, .62, 'letter', width=w - .6)
        for s in (L - w / 2 + .4, L + w / 2 - .4): box(side, s - .05, s + .05, -.6, .3, FL + 4.2, FL + 4.3, 'frame', '')
    bed(ring(E + .15, E + 1.0, S + .6, S + 4.6), 5, 2)
    for c in ((W - .7, S - .7), (W - .7, N + .7)): c = at(*c); tube(c, .3, z_at(c) - .2, z_at(c) + .5, 'band', 8, r1=.38); K.bush(c, .36, z_at(c) + .4, .9, 'leaf', c[0])
    b = Side(at(3.0, S - .75), at(4.8, S - .75)); g = z_at(at(3.9, S - .75))
    box(b, 0, 1.8, -.22, .2, g + .42, g + .48, 'wood', ''); [box(b, s - .05, s + .05, -.2, .18, g - .2, g + .42, 'frame', 'TB') for s in (.2, 1.6)]
    tall_sign(spot(375.3, -1111.2), 62, 5.4, 2.8, [('GOLDEN', .42, -.75, 'letter', 2.3), ('TERIYAKI', .42, -1.5, 'letter', 2.4)], 'EAT IN - TAKE OUT')
    HIGH = 7

# ---- Starbucks on Grand Avenue --------------------------------------------------------------------------------------
if WHICH == 'starbucks_grand':
    FL += .06
    ROOF, TOP = FL + 4.35, FL + 5.65
    # the side by the lot, with its taller way in
    wins = [(1.2, 3.6), (4.2, 6.6), (17.2, 20.8)]                                          # measured from the patio end
    walls(LEFT, [(p, q, FL + .6, FL + 2.8) for p, q in wins], TOP, 1.9)
    for p, q in wins: window(LEFT, p, q, lo=.6, hi=2.8, cols=2)
    IN = ring(-4.1, 2.2, N - 1.2, N + 1.1)
    f = sides(IN)[2]
    for k, s in enumerate(sides(IN)):
        if k: holed(s, K.ZB, FL + 6.15, [(1.6, 4.7, FL, FL + 2.8)] if k == 2 else [], 'band')
    K.glass_doors(f, 2.15, 4.15, FL, 2.8); K.glazing(f, 1.6, 2.15, FL, FL + 2.8, 1, 1); K.glazing(f, 4.15, 4.7, FL, FL + 2.8, 1, 1)
    K.parapet(IN, FL + 6.25, FL + 5.95, 'cap', 'band', w=.25, over=.08, lip=.2)
    awning(f, .9, 5.4, FL + 2.95, 1.1, 'wood', .22)
    text(f, 3.15, .05, FL + 4.75, 'STARBUCKS', .72, 'letter', width=5.2)
    cup(LEFT, 19.0, FL + 3.75, 1.5)
    # the patio end: the taller wall, glass, and the slatted roof over the tables
    TALL = ring(9.4, E + .3, S - .1, 3.6)
    tower(TALL, FL + 6.15, 'band')
    g_ = sides(TALL)[1]
    for a in (.7, 4.5): K.glazing(g_, a, a + 2.9, FL + .5, FL + 2.8, 3, [.74], sill='cap', reveal=False, depth=-.03)
    slats(g_, .3, g_.L - .3, FL + 3.5, FL + 5.9)
    cup(g_, g_.L / 2, FL + 3.9, 1.6, .12)
    patio_cover(E + .32, E + 3.1, -4.2, 3.3, FL + 3.1, [(E + 2.95, v) for v in (-4.05, -.45, 3.15)])
    for c in ((13.9, -2.6), (13.9, 1.4)): table(at(*c), 20, 'main')
    # the lane's side: the tower with the pick-up window
    walls(RIGHT, [(3.0, 5.6, FL + .95, FL + 2.6)], TOP, 1.9); window(RIGHT, 3.0, 5.6, hi=2.6)
    HATCH = ring(1.6, 5.3, S - .9, S + 1.2)
    tower(HATCH, FL + 6.15, 'main')
    h = sides(HATCH)[0]
    K.glazing(h, .9, 2.8, FL + .95, FL + 2.5, 2, [.74], sill='cap', reveal=False, depth=-.03)
    awning(h, .2, 3.5, FL + 2.85, .9, 'band', .36)
    text(h, 1.85, .93, FL + 3.02, 'PICK UP', .24, 'letter')
    cup(h, 1.85, FL + 3.8, 1.6)
    pick_up(h, .9, 2.8, 'main')
    text(RIGHT, 6.2, .05, FL + 4.7, 'STARBUCKS', .8, 'letter')
    text(RIGHT, 17.4, .05, FL + 4.7, 'DRIVE THRU', .42, 'letter')
    walls(FRONT, [], TOP, 1.9); slats(FRONT, 1.5, 7.4, FL + 1.1, FL + 3.4)
    text(FRONT, FRONT.L / 2, .05, FL + 4.7, 'STARBUCKS', .8, 'letter')
    K.parapet(BODY, TOP + .1, ROOF, 'cap', 'back', w=.35, over=.1, lip=.2)
    for u, v, w, d, hh in ((-6.0, -1.2, 2.9, 3.0, 1.3), (3.0, .6, 2.9, 2.6, 1.3)): unit(RIGHT, u - W, -(v - S), w, d, ROOF, hh)
    menu(at(-15.9, 6.2), PLACE['turn'] + 180)
    c = at(-16.8, 3.2); g = z_at(c); tube(c, .1, g - .3, g + 2.9, 'band', 7); box(Side(c, at(-20.8, 3.2)), 0, 4.0, -.07, .07, g + 2.7, g + 2.9, 'yellow', '')
    bins(ring(8.6, 13.4, 16.6, 20.8))
    HIGH = 7

K.finish(WHICH, MATS, __file__, high=HIGH)
