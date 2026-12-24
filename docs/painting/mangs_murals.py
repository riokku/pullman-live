# The two murals on 400 East Main Street (decision 0237), as shapes for mural_kit.paint. Both are our
# own simplified paintings: the real murals' colours, subjects and layout, not the artists' drawings.
#   riverside():  the back wall. After the Riverside Mural (2023), designed by Tori Shao and painted
#                 with Sarah Barnett, WSU students and volunteers.
#   plaza():      the wall on Pine Street Plaza. After Patrick Siler's mural.
import math, random
from mural_kit import paints, curve, hill, round_, leaf, line, box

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
