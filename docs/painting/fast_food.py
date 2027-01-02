# Builds the three drive-through restaurants on NE Stadium Way for Pullman Live (decision 0378), McDonald's, Taco Bell
# and Jack in the Box, and the McDonald's on Bishop Boulevard (decision 0379), one at a time.
#
# From the 2024 lidar survey: the walls, the roofs and the walls round them, the taller parts, the awnings, where the
# tall signs stand and how high they are, and McDonald's two yellow covers where you order. From the aerial photo: the lanes.
# No street photo was used, so the doors, the windows, the wall colours and the small things are a guess from how
# such restaurants usually look. Names are plain letters: no brand's own sign is copied.
#
# usage: python -I fast_food.py <ground.json> <out.blend> <out.glb> <mcdonalds_grand|taco_bell|jack_in_the_box|mcdonalds_bishop>
#   ground.json from node tools/landmark-footprint.mjs --outline <its outline in src/buildingFixes.ts> --grid 4 --margin 30 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, unit, tube, quad, poly, ground, text
WHICH = K.ARGS[3]

# Each one's own frame: a point on the map, which way its long side runs (degrees from east towards north), and its walls there.
PLACE = {
    'mcdonalds_grand': dict(o=(438.4, -952.5), turn=63.05, body=(-14.4, 13.4, -7.6, 6.4)),
    'taco_bell': dict(o=(456.1, -854.96), turn=21.6, body=(-12.6, 12.6, -5.15, 5.15)),
    'jack_in_the_box': dict(o=(370.4, -984.4), turn=60.6, body=(-11.9, 10.6, -4.7, 6.6)),
    'mcdonalds_bishop': dict(o=(-356.1, 1792.3), turn=83.8, body=(-19.6, 19.5, -7.3, 5.2), bump=(-5.9, 14.6, 7.3)),   # bump: the part that stands out to the lane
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
    'red': ('trim', rgb(200, 60, 52)), 'green': ('trim', rgb(70, 130, 88))}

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

K.finish(WHICH, MATS, __file__, high=HIGH)
