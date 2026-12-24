# The three murals on 400 East Main Street (decisions 0237 and 0242), as shapes for mural_kit.paint. Both are our
# own simplified paintings: the real murals' colours, subjects and layout, not the artists' drawings.
#   riverside():  the back wall. After the Riverside Mural (2023), designed by Tori Shao and painted
#                 with Sarah Barnett, WSU students and volunteers.
#   plaza():      the wall on Pine Street Plaza. After Patrick Siler's mural.
#   racism():     the east wall, over the roof of the low building next door. After End Racism Now
#                 (2021), by Jiemei Lin.
import math, random
from mural_kit import paints, curve, hill, round_, leaf, line, box, words

RIVER = paints({
    'm_sky': (92, 178, 222), 'm_deep': (48, 140, 200), 'm_cloud': (226, 230, 224), 'm_mist': (178, 204, 220),
    'm_far': (112, 148, 172), 'm_butte': (52, 82, 88), 'm_wheat': (214, 178, 84), 'm_lime': (178, 212, 106),
    'm_field': (116, 178, 82), 'm_green': (66, 142, 66), 'm_dark': (28, 72, 56), 'm_water': (222, 240, 244),
    'm_reed': (92, 176, 128), 'm_sage': (180, 198, 156), 'm_black': (30, 32, 42), 'm_red': (200, 50, 44),
    'm_gold': (242, 190, 52), 'm_iris': (72, 98, 176)})
PLAZA = paints({
    'p_sea': (22, 146, 206), 'p_light': (92, 190, 226), 'p_navy': (24, 52, 110), 'p_red': (206, 62, 36), 'p_orange': (240, 134, 42),
    'p_yellow': (246, 196, 40), 'p_kelp': (52, 146, 134), 'p_foam': (222, 230, 226), 'p_plum': (170, 72, 148),
    'p_brown': (112, 58, 40), 'p_tan': (222, 182, 122), 'p_pink': (232, 148, 142), 'p_black': (34, 32, 42), 'p_green': (120, 176, 72)})


def bird(s, z, k, wing, flip=1):
    """A bird perched at (s, z), k metres long, with a bright shoulder."""
    p = lambda x, y: (s + flip * x * k, z + y * k)
    return [(curve([p(-0.12, -0.62), p(-0.2, 0.0), p(-0.02, 0.32), p(0.2, 0.22), p(0.24, -0.08), p(0.06, -0.4)], 2, True), 'm_black'),
            ([p(0.14, 0.3), p(0.42, 0.24), p(0.18, 0.16)], 'm_gold'),
            (round_(*p(-0.04, 0.0), 0.12 * k, 0.17 * k, 7), wing)]


def crow(s, z, k):
    return [([(s - k, z + 0.35 * k), (s - 0.3 * k, z + 0.2 * k), (s, z - 0.1 * k), (s + 0.5 * k, z + 0.6 * k), (s + 0.3 * k, z), (s + 0.9 * k, z - 0.2 * k), (s, z - 0.3 * k)], 'm_black')]


def cattails(s, z, h, rng, n=5):
    out = []
    for i in range(n):
        lean, tall = (i - (n - 1) / 2) * 9 + rng.uniform(-4, 4), h * rng.uniform(0.65, 1)
        out.append((leaf(s + (i - n / 2) * 0.13, z, tall, 0.17, lean, 0.12 * (1 if lean > 0 else -1)), 'm_dark' if i % 2 else 'm_green'))
    for x, t in ((-0.25, 0.95), (0.3, 1.1)):
        out += [(line([(s + x * 0.4, z), (s + x, z + h * t)], 0.05), 'm_dark'), (round_(s + x, z + h * t, 0.09, 0.3, 6), 'm_black')]
    return out


def cloud(s, z, k):
    puffs = [(-1.5, 0, 0.7), (-0.6, 0.35, 0.95), (0.5, 0.3, 0.85), (1.4, 0, 0.65), (0, -0.2, 1.2)]
    out = [(round_(s + x * k, z + y * k, r * k, r * k * 0.72, 8), 'm_mist') for x, y, r in puffs]
    return out + [(round_(s + x * k + 0.1, z + y * k + 0.13 * k, r * k * 0.8, r * k * 0.55, 7), 'm_cloud') for x, y, r in puffs[:4]]


def flower(s, z, h, petal, lean=0.0):
    top = (s + lean, z + h)
    return [(line([(s, z), top], 0.07), 'm_green'), (leaf(s, z, h * 0.6, 0.18, -22), 'm_green'), (leaf(s, z, h * 0.7, 0.18, 24), 'm_field')] + \
           [(leaf(*top, 0.42, 0.2, a), petal) for a in range(0, 360, 72)] + [(round_(*top, 0.08, n=5), 'm_gold')]


def riverside(w, z0, z1):
    """The river's edge: sky, the hills and fields, the water, and big plants and birds in front."""
    rng = random.Random(23)
    H = z1 - z0
    y = lambda f: z0 + H * f          # f: 0 at the mural's foot, 1 at its top
    L = [(box(-1, w + 1, z0 - 1, z1 + 1), 'm_sky'), (hill([(-1, y(.93)), (6, y(.97)), (13, y(.91)), (22, y(.96)), (30, y(.9)), (w + 1, y(.95))], z1 + 1), 'm_deep')]
    for s, f, k in ((5.5, .78, 1.0), (12.5, .83, 1.25), (19.5, .77, 1.0), (27.5, .82, 1.1)):
        L += cloud(s, y(f), k)
    for s, f in ((8.8, .9), (16, .93), (23.4, .9), (32.5, .88)):       # quick white brush marks
        L += [(line([(s + d, y(f) - .12 * i), (s + d + 1.1, y(f) + .22 - .12 * i)], .07, .02), 'm_cloud') for i, d in enumerate((0, .25, .1))]
    L += [(hill([(-1, y(.55)), (5, y(.6)), (11, y(.56)), (18, y(.6)), (25, y(.55)), (w + 1, y(.6))], z0), 'm_far'),
          (hill([(16.9, y(.5)), (17.8, y(.63)), (18.8, y(.67)), (20.2, y(.61)), (21.6, y(.52))], y(.45), 3), 'm_butte'),
          (hill([(-1, y(.5)), (4, y(.55)), (10, y(.5)), (16, y(.56)), (24, y(.52)), (w + 1, y(.55))], z0), 'm_lime'),
          (hill([(-1, y(.51)), (5, y(.48)), (9, y(.52)), (13, y(.46))], y(.43)), 'm_wheat'),
          (hill([(21, y(.46)), (25, y(.5)), (30, y(.48)), (w + 1, y(.51))], y(.44)), 'm_wheat'),
          (hill([(-1, y(.45)), (6, y(.47)), (12, y(.44)), (19, y(.49)), (27, y(.44)), (w + 1, y(.47))], z0), 'm_field')]
    L += [(line([(s, y(.49)), (s + 1.2, y(.525))], .06, .03), 'm_green') for s in (12.6, 13.6, 14.6, 15.6)]
    L += [(hill([(-1, y(.36)), (5, y(.4)), (11, y(.36)), (18, y(.41)), (25, y(.36)), (w + 1, y(.39))], z0), 'm_green'),
          (hill([(-1, y(.28)), (4, y(.22)), (9, y(.27)), (14, y(.23)), (21, y(.26)), (27, y(.21)), (w + 1, y(.25))], z0), 'm_dark'),
          (hill([(-1, y(.24)), (4, y(.18)), (9, y(.23)), (14, y(.19)), (21, y(.22)), (27, y(.17)), (w + 1, y(.2))], z0), 'm_water'),
          (curve([(9.2, y(.13)), (11.5, y(.17)), (14.6, y(.13)), (12, y(.1))], 3, True), 'm_lime'),
          (curve([(18.5, y(.12)), (21, y(.155)), (23.6, y(.12)), (21, y(.095))], 3, True), 'm_field'),
          (hill([(-1, y(.07)), (6, y(.03)), (13, y(.06)), (21, y(.02)), (28, y(.07)), (w + 1, y(.1))], z0), 'm_dark')]
    for s in (5.2, 6.1, 9.7, 12.2, 16.2, 17.1, 20.3, 22.3, 23.2, 25.6):         # reeds along the water's edge
        L += [(leaf(s + d, y(.0), h, .15, a), 'm_reed') for d, h, a in ((-.2, .8, -16), (0, 1.1, 2), (.2, .75, 18))]
    for s, f, h in ((10.6, .16, 1.9), (15.2, .16, 2.3), (21.4, .14, 1.7)):
        L += cattails(s, y(f), h, rng)
    heron = [(line([(18.6, y(.12)), (18.65, y(.26))], .05), 'm_far'), (curve([(18.1, y(.26)), (18.5, y(.34)), (19, y(.3)), (18.7, y(.24))], 3, True), 'm_mist'),
             (line([(18.9, y(.31)), (19.15, y(.38)), (18.95, y(.43)), (19.2, y(.46))], .13, .1), 'm_mist'), ([(19.15, y(.475)), (19.6, y(.45)), (19.15, y(.445))], 'm_gold')]
    L += heron + crow(14.6, y(.67), .5) + crow(16.1, y(.74), .42) + crow(23.0, y(.7), .5)
    # the left end: tall cattails with a yellow-headed blackbird
    for s, h, a in ((.6, 5.2, 4), (1.4, 6.1, 7), (2.0, 4.6, -5), (3.9, 5.4, -4), (4.6, 4.2, 10)):
        L.append((leaf(s, z0, h, .42, a, .06), 'm_sage' if int(s * 10) % 2 else 'm_reed'))
    L += [(line([(4.5, z0), (4.9, y(.4)), (5.3, y(.78))], .12, .08), 'm_dark'), (round_(5.35, y(.8), .16, .55, 8, -.15), 'm_black'), (line([(.9, z0), (.8, y(.62))], .1), 'm_dark'), (round_(.8, y(.68), .15, .5, 8), 'm_black')]
    L += bird(4.8, y(.6), 1.5, 'm_cloud') + [(round_(5.0, y(.6) + .38, .27, .25, 8), 'm_gold')]
    # the right end: pale willow with a red-winged blackbird, camas and columbine at its foot
    for x0, x1, top in ((29.2, 27.4, .72), (30.2, 28.9, .92), (31.6, 32.6, .9), (32.6, 34.4, .74)):
        stem = [(x0, z0), ((x0 + x1) / 2 + .2, y(top * .55)), (x1, y(top))]
        L.append((line(stem, .13, .05), 'm_butte'))
        for i in range(6):
            t = .32 + i * .12
            s, zz = x0 + (x1 - x0) * t, z0 + H * top * t
            L.append((leaf(s, zz, 1.25, .5, -52 if i % 2 else 48, -.1), 'm_sage' if i % 3 else 'm_reed'))
    L += bird(29.3, y(.79), 1.5, 'm_red', -1)
    for s, h, lean in ((26.3, 1.7, -.1), (27.2, 2.2, .1), (28.1, 1.6, .15)):
        L += flower(s, y(.02), h, 'm_iris', lean)
    for s, h, lean in ((33.0, 2.0, -.2), (34.0, 2.7, .1), (35.0, 1.9, .1)):
        L += flower(s, y(.02), h, 'm_red', lean)
    return L


def crab(s, z, k):
    out = [(line([(s + d * .5 * k, z - .1 * k), (s + d * 1.15 * k, z + (.35 - .3 * i) * k), (s + d * (1.5 - .12 * i) * k, z - (.1 + .4 * i) * k)], .13 * k, .05 * k, 2), 'p_red') for d in (-1, 1) for i in range(3)]
    for d in (-1, 1):
        out += [(line([(s + d * .5 * k, z + .25 * k), (s + d * 1.0 * k, z + .75 * k), (s + d * .8 * k, z + 1.1 * k)], .17 * k, .12 * k, 2), 'p_red'),
                (leaf(s + d * .8 * k, z + 1.0 * k, .75 * k, .36 * k, -d * 38), 'p_red'), (leaf(s + d * .82 * k, z + 1.0 * k, .6 * k, .2 * k, d * 14), 'p_orange')]
    return out + [(curve([(s - .72 * k, z + .1 * k), (s, z + .52 * k), (s + .72 * k, z + .1 * k), (s, z - .5 * k)], 3, True), 'p_red'), (round_(s, z + .08 * k, .3 * k, .2 * k, 7), 'p_orange')]


def fish(s, z, k, body, fin, d=1):
    return [([(s - d * .45 * k, z), (s - d * .95 * k, z + .34 * k), (s - d * .95 * k, z - .34 * k)], fin), (leaf(s - .1 * k, z + .15 * k, .42 * k, .4 * k, -d * 30), fin),
            (round_(s, z, .58 * k, .3 * k, 8), body), (round_(s + d * .34 * k, z + .07 * k, .06 * k, n=5), 'p_black')]


def turtle(s, z, k, shell):
    return [(leaf(s, z, .95 * k, .3 * k, a), 'p_green') for a in (45, 135, 225, 315)] + [(round_(s, z + .6 * k, .16 * k, .2 * k, 6), 'p_green'), (round_(s, z, .5 * k, .6 * k, 8), shell), (round_(s, z, .24 * k, .3 * k, 6), 'p_yellow')]


def seahorse(s, z, k, colour):
    return [(line([(s + .15 * k, z + .9 * k), (s - .1 * k, z + .4 * k), (s + .15 * k, z - .2 * k), (s, z - .8 * k), (s + .28 * k, z - .75 * k)], .38 * k, .08 * k), colour),
            (line([(s, z + .95 * k), (s + .55 * k, z + .85 * k)], .24 * k, .1 * k), colour), (leaf(s - .1 * k, z + .1 * k, .5 * k, .3 * k, -80), 'p_kelp')]


def player(s, z, k, coat, trousers, skin, horn, d=1):
    """A band player side on, k metres tall, leaning back with a horn."""
    p = lambda x, y: (s + d * x * k, z + y * k)
    return [([p(-.12, 0), p(-.02, 0), p(.04, .46), p(-.14, .46)], trousers), ([p(.1, 0), p(.22, 0), p(.12, .46), p(-.04, .46)], trousers),
            (curve([p(-.17, .42), p(-.22, .68), p(-.08, .82), p(.08, .78), p(.12, .44)], 2, True), coat), (round_(*p(0, .9), .085 * k, .1 * k, 8), skin),
            (curve([p(-.1, .92), p(-.05, 1.02), p(.07, 1.0), p(.02, .95)], 2, True), 'p_black'),
            (line([p(.1, .88), p(.2, .7), p(.26, .5), p(.36, .56), p(.4, .7)] if horn == 'sax' else [p(.08, .88), p(.5, .86)], .05 * k, .11 * k), 'p_yellow' if horn == 'sax' else 'p_foam'),
            (line([p(-.08, .74), p(.08, .6), p(.24, .68)], .09 * k, .06 * k), coat), (round_(*p(.25, .69), .04 * k, n=6), skin)]


def note(s, z, k):
    return [(line([(s + .1 * k, z), (s + .15 * k, z + .7 * k)], .07 * k), 'p_navy'), (round_(s, z, .15 * k, .11 * k, 6), 'p_navy'), (leaf(s + .13 * k, z + .72 * k, .4 * k, .16 * k, 110), 'p_navy')]


def plaza(w, z0, z1):
    """Under the sea over a jazz band and its crowd; a street of bright houses at the Main Street end."""
    rng = random.Random(12)
    H = z1 - z0
    y = lambda f: z0 + H * f
    L = [(box(-1, w + 1, z0 - 1, z1 + 1), 'p_sea'), (hill([(14.2, y(.95)), (17, y(.9)), (20, y(.96)), (w + 1, y(.88))], y(.35)), 'p_light')]
    L += [(curve([(-1, y(.95)), (2.4, y(1.03)), (4.4, y(.82)), (3.6, y(.62)), (-1, y(.5))], 4, True), 'p_yellow'),
          (line([(-.2, y(.62)), (1.2, y(.82)), (2.9, y(.93)), (4.6, y(.95))], .95, .5), 'p_kelp')]
    L += [(round_(-.1 + i * .62, y(.62 + .38 * math.sin(min(1.45, i * .22))) - .02 * i, .22, .3, 6, -.3), 'p_orange') for i in range(8)]     # the sea serpent's scales
    for s, f, h in ((5.6, .42, 2.7), (9.4, .45, 2.9), (10.0, .45, 2.2), (13.2, .42, 2.9)):
        L += [(leaf(s, y(f), h * k, .34, a, .1), 'p_kelp') for k, a in ((1, -8), (.8, 12), (.6, -24))]
    # the crowd along the foot of the wall, behind a red rail
    L.append((box(-1, 13.9, y(0), y(.42)), 'p_navy'))
    for i in range(17):
        s, zz = .4 + i * .82, y(.36 if i % 2 else .27) + rng.uniform(-.08, .08)
        hair = rng.choice(['p_black', 'p_yellow', 'p_red', 'p_plum', 'p_orange'])
        L += [(round_(s, zz + .1, .34, .38, 8), hair), (round_(s, zz - .02, .24, .3, 8), rng.choice(['p_tan', 'p_brown', 'p_pink', 'p_foam']))]
    L += [(box(-1, 13.9, y(0), y(.17)), 'p_tan'), (line([(-1, y(.12)), (4, y(.17)), (9, y(.2)), (14, y(.18))], .3), 'p_red')]
    L += [(round_(.8 + i * 1.2, y(.135) + .03 * i, .07, n=6), 'p_light') for i in range(5)]
    L += player(4.0, y(.02), 2.9, 'p_plum', 'p_orange', 'p_brown', 'trumpet', -1) + player(6.6, y(.24), 2.5, 'p_yellow', 'p_navy', 'p_brown', 'sax')
    L += player(7.5, y(.02), 2.5, 'p_yellow', 'p_yellow', 'p_tan', 'sax') + player(9.6, y(.3), 2.2, 'p_yellow', 'p_navy', 'p_brown', 'sax')
    # the sea above
    L += crab(4.9, y(.8), 1.05) + crab(12.6, y(.79), .85)
    L += fish(8.3, y(.9), .95, 'p_red', 'p_orange') + fish(10.2, y(.87), 1.0, 'p_orange', 'p_yellow', -1) + fish(9.2, y(.72), .75, 'p_yellow', 'p_green') + fish(14.7, y(.9), .8, 'p_navy', 'p_yellow') + fish(13.6, y(.55), .7, 'p_green', 'p_kelp', -1)
    L += note(5.7, y(.63), .9) + note(8.7, y(.55), .8) + note(10.2, y(.6), .8)
    L += [(round_(s, y(f), r, r * .5, 8), 'p_foam') for s, f, r in ((16.7, .76, .7), (17.4, .8, .6), (19.0, .67, .6), (21.4, .8, .7), (22, .77, .5))]
    L += turtle(15.6, y(.86), .85, 'p_orange') + turtle(22.1, y(.7), .75, 'p_kelp') + seahorse(18.2, y(.74), 1.0, 'p_yellow') + seahorse(19.4, y(.84), .9, 'p_plum')
    # the street of houses, its dark road running away between them
    for s0, s1, f, c in ((14.1, 16.2, .5, 'p_pink'), (16.2, 17.1, .54, 'p_orange'), (17.1, 17.8, .46, 'p_yellow'), (19.0, 19.8, .5, 'p_green'), (19.8, 21.2, .55, 'p_yellow'), (21.2, w + 1, .5, 'p_kelp')):
        L.append((box(s0, s1, y(0), y(f)), c))
        L += [(box(s, s + .26, y(f) - 1.0, y(f) - .5), 'p_navy') for s in ([s0 + .25] if s1 - s0 < 1.2 else [s0 + .3, s0 + 1.0])]
    L += [([(14.1, y(0)), (w + 1, y(0)), (w + 1, y(.1)), (18.9, y(.4)), (18.0, y(.4)), (14.1, y(.12))], 'p_tan'), ([(15.2, y(0)), (22.2, y(0)), (18.75, y(.38)), (18.2, y(.38))], 'p_black')]
    L += seahorse(18.6, y(.17), .7, 'p_red') + [(round_(17.2, y(.1), .45, .16, 8), 'p_yellow'), (round_(20.0, y(.1), .45, .16, 8), 'p_orange')]
    for s, c in ((16.6, 'p_red'), (17.8, 'p_green'), (19.4, 'p_plum'), (20.6, 'p_light')):       # friends at the tables
        L += [(curve([(s - .2, y(.03)), (s - .18, y(.19)), (s + .18, y(.19)), (s + .2, y(.03))], 2, True), c), (round_(s, y(.225), .14, .17, 7), 'p_tan')]
    return L


RACISM = paints({
    'e_sky': (150, 212, 228), 'e_lilac': (212, 208, 234), 'e_red': (214, 38, 42), 'e_orange': (238, 104, 38), 'e_yellow': (252, 218, 44),
    'e_blue': (36, 80, 176), 'e_navy': (34, 50, 116), 'e_violet': (158, 152, 216), 'e_black': (26, 24, 32), 'e_green': (140, 200, 92), 'e_lime': (178, 224, 58),
    'e_brown': (100, 74, 72), 'e_pink': (246, 158, 128), 'e_peach': (250, 192, 122), 'e_white': (246, 244, 238)})


def racism(w, z0, z1):
    """Hills one behind another with the words riding on them. Laid out from the Pullman Arts
    Foundation's photo of the whole wall, in that photo's own points: the wall runs from 30 to 1790
    across it, and the picture from 515 at its foot to 308 at its top."""
    KS, KZ = w / 1760, (z1 - z0) / 207
    at = lambda x, y: ((x - 30) * KS, z0 + (515 - y) * KZ)
    P = lambda *xy: [at(*p) for p in xy]
    L = [(box(-1, w + 1, z0 - 1, z1 + 1), 'e_sky')]
    land = lambda colour, *xy: L.append((hill(P(*xy), z0 - .5), colour))
    flat = lambda colour, *xy: L.append((P(*xy), colour))
    blob = lambda colour, x, y, rx, ry, n=9, turn=0.0: L.append((round_(*at(x, y), rx * KS, ry * KZ, n, turn), colour))
    stroke = lambda colour, wide, thin, *xy: L.append((line(P(*xy), wide, thin), colour))
    frond = lambda colour, x, y, long, wide, turn, bend=0.0: L.append((leaf(*at(x, y), long, wide, turn, bend), colour))
    say = lambda colour, text, x, y, tall, wide, turn=0.0: L.extend((t, colour) for t in words(text, *at(x, y), tall * KZ, wide * KS, turn, .03))

    def sprig(x, y, tall, colour, pairs=3):
        stroke(colour, .05, .03, (x, y), (x + 1, y - tall))
        for i in range(pairs):
            for turn in (-42, 42):
                frond(colour, x, y - tall * (.15 + .3 * i), tall * KZ * .42, .13, turn)

    # the sky and the far hills
    flat('e_lilac', (484, 300), (796, 300), (735, 366), (700, 430), (600, 420), (556, 360))
    land('e_red', (430, 385), (470, 356), (515, 348), (560, 360), (610, 388), (670, 412), (700, 440))
    land('e_orange', (500, 392), (580, 384), (650, 408), (715, 388), (745, 372), (800, 372), (860, 362), (940, 362), (1040, 380))
    land('e_red', (690, 378), (735, 358), (790, 352), (850, 338), (920, 328), (990, 321), (1050, 325), (1120, 341), (1180, 353), (1250, 358), (1330, 368))
    land('e_orange', (690, 392), (760, 374), (850, 368), (950, 372), (1040, 392), (1110, 420), (1200, 400), (1300, 362), (1380, 372), (1470, 366))
    blob('e_red', 1100, 380, 40, 36)
    land('e_red', (1130, 400), (1180, 372), (1240, 384), (1300, 402), (1340, 420))
    land('e_brown', (640, 420), (720, 398), (800, 402), (870, 396), (930, 384), (1010, 400), (1080, 440))
    land('e_green', (640, 500), (690, 432), (750, 415), (830, 412), (890, 424), (930, 470))
    land('e_blue', (655, 515), (705, 471), (762, 448), (830, 441), (880, 462), (915, 520))
    land('e_violet', (790, 520), (840, 476), (880, 468), (915, 482), (940, 520))
    # the rainbow of soft bands, the lime hill beside it and the red peak in front
    land('e_pink', (900, 420), (945, 384), (985, 379), (1030, 388), (1080, 416), (1130, 440), (1185, 470), (1200, 520))
    land('e_peach', (880, 420), (915, 392), (955, 388), (1010, 402), (1070, 436), (1110, 470), (1130, 520))
    land('e_yellow', (858, 432), (892, 394), (930, 398), (985, 422), (1050, 432), (1090, 470), (1112, 520))
    land('e_lime', (838, 460), (858, 424), (880, 416), (905, 430), (925, 470), (930, 520))
    land('e_violet', (800, 520), (846, 474), (890, 470), (925, 520))
    land('e_red', (866, 520), (905, 484), (935, 452), (955, 442), (972, 447), (990, 443), (1012, 474), (1040, 500), (1048, 520))
    land('e_sky', (1118, 520), (1132, 488), (1180, 482), (1196, 520))
    # the street end: yellow, blue and red bands sweeping down, with the welcome on them
    land('e_yellow', (20, 306), (120, 316), (190, 328), (262, 344), (340, 354), (415, 354), (478, 366), (530, 388), (574, 426), (612, 476), (640, 520))
    land('e_blue', (20, 322), (100, 330), (165, 356), (232, 385), (305, 397), (380, 393), (440, 396), (498, 412), (540, 442), (582, 484), (606, 520))
    land('e_red', (170, 420), (240, 426), (340, 432), (420, 434), (480, 455), (528, 490), (548, 520))
    land('e_black', (20, 340), (70, 352), (130, 384), (185, 416), (260, 434), (330, 466), (395, 505), (412, 520))
    flat('e_navy', (196, 300), (270, 300), (252, 325), (228, 334), (200, 322))
    say('e_red', 'PULLMAN, WA', 355, 382, 24, 186, -1)
    say('e_lilac', 'YOU ARE WELCOME', 290, 422, 31, 250, -3)
    say('e_lilac', 'HERE', 484, 449, 33, 92, -14)
    for (x, y), (x1, y1) in (((262, 344), (306, 322)), ((300, 352), (344, 330)), ((338, 358), (378, 338)), ((388, 356), (466, 330))):
        stroke('e_red', .07, .05, (x, y), ((x + x1) / 2, (y + y1) / 2 + 3), (x1, y1))
        blob('e_red', x1, y1, 11 if x1 < 400 else 7, 9 if x1 < 400 else 5, 7, .3)
        frond('e_red', (x + x1) / 2, (y + y1) / 2 + 3, .3, .11, -10)
    for x, y in ((328, 324), (362, 322), (398, 334), (436, 340), (452, 348)):
        blob('e_red', x, y, 3, 3, 5)
    # the blue tree, and the big flowers on black stems either side of it
    L.append((curve(P((660, 300), (648, 330), (664, 362), (654, 398), (676, 418), (718, 408), (734, 380), (722, 352), (736, 326), (724, 300)), 2, True), 'e_blue'))
    stroke('e_violet', .27, .12, (693, 480), (692, 400), (686, 306))
    for y in (398, 366, 338):
        for turn in (-44, 44):
            frond('e_violet', 691, y, .5, .2, turn)
    for x, y, stem, petal, big in ((632, 372, (652, 500), 'e_yellow', .56), (597, 398, (648, 480), 'e_violet', .3), (790, 366, (795, 512), 'e_violet', .54), (811, 398, (800, 480), 'e_violet', .26)):
        stroke('e_black', .11, .07, stem, ((x + stem[0]) / 2 - 4, (y + stem[1]) / 2), (x, y))
        for turn in (-62, -22, 22, 62):
            frond(petal, x, y + 4, big, big * .55, turn)
        blob('e_black', x, y + 2, 6, 5, 6)
    for x, y, long, turn, bend in ((648, 496, .98, -44, .1), (650, 492, 1.2, 0, .06), (792, 504, 1.12, -16, .1), (796, 500, .95, 46, .22)):
        frond('e_black', x, y, long, .32, turn, bend)
        frond('e_blue', x, y - 5, long * .8, .07, turn, bend)
    sprig(870, 490, 70, 'e_navy')
    sprig(899, 488, 50, 'e_navy')
    say('e_white', 'END', 887, 387, 50, 95, 2)
    say('e_white', 'RACISM', 1061, 395, 50, 210, -12)
    # the river end: a starry black cloud, the words on red, and leaves marching over the hills
    land('e_blue', (1185, 480), (1240, 436), (1310, 402), (1400, 394), (1500, 382), (1620, 362), (1810, 346))
    land('e_yellow', (1400, 372), (1446, 348), (1505, 318), (1580, 300), (1810, 294))
    land('e_red', (1360, 372), (1450, 348), (1520, 333), (1600, 318), (1700, 307), (1810, 300))
    land('e_blue', (1300, 408), (1400, 400), (1500, 389), (1620, 371), (1810, 355))
    land('e_violet', (1430, 440), (1490, 424), (1570, 402), (1660, 390), (1810, 386))
    land('e_brown', (1185, 512), (1270, 444), (1370, 430), (1450, 429), (1510, 440), (1545, 470))
    land('e_lime', (1468, 480), (1530, 441), (1600, 425), (1690, 417), (1810, 426))
    land('e_blue', (1440, 505), (1510, 472), (1580, 462), (1650, 466), (1710, 492), (1745, 520))
    L.append((curve(P((1262, 298), (1282, 338), (1328, 362), (1392, 368), (1446, 352), (1492, 298)), 3, True), 'e_black'))
    for x, y in ((1308, 336), (1330, 338), (1390, 311), (1408, 342), (1440, 312), (1380, 356), (1430, 336)):
        for d in (-1, 1):
            stroke('e_white', .035, .035, (x - 5, y - 5 * d), (x + 5, y + 5 * d))
    say('e_white', 'NOW', 1248, 432, 56, 108, 7)
    say('e_black', 'BLACK LIVES MATTER', 1592, 361, 34, 306, 7)
    for i, x in enumerate(range(1328, 1770, 44)):
        sprig(x, 434 - i * 4.6, 26, 'e_violet', 2)
    for i, x in enumerate(range(1530, 1770, 40)):
        sprig(x, 430 - i * 1.4, 24, 'e_navy', 2)
    for x, y, tall in ((1119, 478, 36), (1143, 486, 62), (1166, 482, 40)):
        sprig(x, y, tall, 'e_navy')
    stroke('e_black', .06, .06, (1782, 515), (1782, 340))
    for y in (340, 402):
        for x, dy in ((-10, -10), (10, -10), (-11, 9), (11, 9)):
            blob('e_orange', 1781 + x * .8, y + dy, 13, 14, 7)
        blob('e_black', 1781, y, 10, 11, 8)
    return L
