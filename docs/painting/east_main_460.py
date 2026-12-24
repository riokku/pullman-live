# Builds the single-storey shop beside 400 East Main Street, with the End Racism Now mural along its
# parking-lot side, for Pullman Live (decision 0237).
#
# Its outline is OpenStreetMap's: about 14 m by 23 m, its front on East Main Street and its back to
# the river. The long east wall follows the Pullman Arts Foundation's and Downtown Pullman
# Association's photos: board-marked concrete, white along its foot and top, the mural between, and a
# grey air-conditioning unit and a post at the river end. The mural is our own simplified painting of
# the real one's colours, words and layout (Jiemei Lin, 2021), not the artist's drawing.
# The three long strips of the roof and its pale east edge follow the aerial photo. The front and
# the windows in the back are estimates: no photo that we may use shows them.
#
# usage: blender -b -P east_main_460.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -92.5,134.2 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/east_main_460.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, glazing, glass_doors, solid_door, parapet, unit, tube, quad, poly, ground
import mural_kit as P
from mural_kit import hill, curve, round_, leaf, line, words

MURAL = P.paints({
    'e_sky': (164, 216, 228), 'e_lilac': (206, 206, 232), 'e_red': (212, 40, 44), 'e_orange': (240, 118, 42), 'e_yellow': (252, 218, 52),
    'e_blue': (38, 78, 172), 'e_violet': (156, 154, 214), 'e_black': (26, 24, 32), 'e_green': (142, 204, 92), 'e_brown': (98, 72, 72),
    'e_pink': (244, 170, 156), 'e_white': (244, 242, 236)})
MATS = {
    'wall': ('stone', rgb(222, 212, 192)), 'white': ('trim', rgb(236, 234, 228)), 'back': ('stone', rgb(216, 212, 204)), 'foot': ('stone', rgb(150, 144, 134)),
    'cap': ('trim', rgb(226, 226, 222)), 'inner': ('stone', rgb(188, 184, 176)), 'flat': ('flat_roof', rgb(178, 176, 170)), 'seam': ('trim', rgb(138, 136, 132)),
    'frame': ('iron', rgb(70, 72, 74)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'dark': ('glass', (0.035, 0.09, 0.11)),
    'green': ('trim', rgb(34, 110, 74)), 'cream': ('trim', rgb(240, 230, 204)), 'door': ('iron', rgb(104, 106, 106)),
    'kit': ('iron', rgb(186, 188, 186)), 'line': ('iron', rgb(84, 86, 88)), 'post': ('iron', rgb(128, 128, 124)), **MURAL}

SW, SE, NE, NW = (-9.3, -12.66), (4.6, -13.66), (6.3, 9.64), (-7.6, 10.64)
OUT = [SW, SE, NE, NW]
FRONT, EAST, BACK, WEST = Side(SW, SE), Side(SE, NE), Side(NE, NW), Side(NW, SW)
FL = max(ground(*FRONT.at(s)) for s in (0, 7, 13)) + 0.1
TOP, ROOF = FL + 5.3, FL + 4.8
K.FOOT[0] = 0.0


def plant(s, z, h, petal, leaves='e_black'):
    """A big flower on a black stem, its dark leaves veined in blue."""
    out = [(line([(s, z), (s + .15, z + h * .5), (s - .05, z + h)], .13, .08), leaves)]
    for a, k in ((-38, .62), (32, .66)):
        out += [(leaf(s, z + h * .04, h * k, .5, a, -.05), leaves), (leaf(s, z + h * .1, h * k * .8, .1, a, -.05), 'e_blue')]
    return out + [(leaf(s - .05, z + h * .94, .85, .42, a), petal) for a in (-58, -20, 20, 58)] + [(round_(s - .05, z + h * .98, .2, .16, 6), leaves)]


def sprigs(s0, s1, z, h, colour, n):
    out = []
    for i in range(n):
        s = s0 + (s1 - s0) * i / max(n - 1, 1)
        out.append((line([(s, z), (s, z + h)], .06), colour))
        out += [(leaf(s, z + h * k, h * .3, .14, a), colour) for k in (.25, .5, .75) for a in (-42, 42)]
    return out


def mural(w, z0, z1):
    """Bright hills one behind another, with the mural's words riding on them."""
    y = lambda f: z0 + (z1 - z0) * f
    lay = lambda shapes, colour: [(t, colour) for t in shapes]
    L = [(P.box(-1, w + 1, z0 - 1, z1 + 1), 'e_sky'), ([(3.6, z1 + 1), (6.2, y(.55)), (10.6, y(.5)), (12.2, z1 + 1)], 'e_lilac'),
         (hill([(1.2, y(.62)), (4.8, y(.83)), (8.4, y(.66)), (11, y(.5))], z0), 'e_red'),
         (hill([(6.6, y(.48)), (8.4, y(.7)), (11, y(.6)), (13.5, y(.7)), (16.5, y(.62))], z0), 'e_orange'),
         (hill([(8.2, y(.3)), (11, y(.52)), (14, y(.46)), (17.4, y(.55)), (18.8, y(.4))], z0), 'e_brown'),
         (hill([(8.6, y(.05)), (11.4, y(.4)), (14.2, y(.46)), (16.6, y(.2))], z0), 'e_green'),
         (hill([(-1, y(.72)), (2.2, y(.72)), (5.4, y(.55)), (8.0, y(.22)), (9.2, y(-.1))], z0), 'e_yellow'),
         (hill([(-1, y(.5)), (2.4, y(.51)), (5.2, y(.36)), (7.6, y(-.1))], z0), 'e_blue'),
         (hill([(-1, y(.1)), (2.4, y(.12)), (5.2, y(-.1))], z0), 'e_red')]
    L += lay(words('PULLMAN, WA', 2.3, y(.615), .5, 3.6, -3), 'e_red') + lay(words('YOU ARE WELCOME', 2.2, y(.405), .42, 3.9, -4), 'e_lilac') + lay(words('HERE', 3.0, y(.24), .62, 2.5, -9), 'e_lilac')
    # the red spray of buds by the street
    for s1, f1 in ((1.7, .95), (2.3, .88), (.4, .97)):
        L += [(line([(.9, y(.78)), (s1, y(f1))], .1), 'e_red'), (round_(s1, y(f1), .24, .15, 7, .4), 'e_red')]
    L += [(round_(s, y(f), .08, n=6), 'e_red') for s, f in ((2.0, .82), (2.6, .84), (1.2, .9), (2.8, .95))]
    # the tall blue tree, and flowers either side of it
    L += [(curve([(10.4, y(.5)), (10.1, y(.85)), (10.7, y(.99)), (11.7, y(.97)), (12.0, y(.7)), (11.6, y(.45)), (11.0, y(.4))], 3, True), 'e_blue'),
          (line([(11.0, y(.08)), (11.05, y(.55)), (11.2, y(.96))], .3, .1), 'e_violet')]
    L += [(leaf(11.1, y(f), .7, .24, a), 'e_violet') for f in (.5, .64, .78) for a in (-48, 48)]
    L += [(hill([(9.8, y(-.1)), (11.6, y(.22)), (13.6, y(.27)), (15.2, y(-.1))], z0), 'e_blue')]
    L += plant(9.0, y(.05), 2.7, 'e_yellow') + plant(8.1, y(.2), 1.5, 'e_blue') + plant(13.0, y(.06), 2.6, 'e_violet')
    # the hill with END RACISM NOW, a rainbow of soft bands under it
    L += [(hill([(13.6, y(.55)), (15.0, y(.86)), (16.6, y(.88)), (18.4, y(.68)), (19.2, y(.4))], y(.3)), 'e_red')]
    for k, c in ((1.0, 'e_yellow'), (.78, 'e_pink'), (.52, 'e_orange')):
        L.append((hill([(16.4 - 1.8 * k, y(-.1)), (16.4 - 1.1 * k, y(.42 * k)), (16.4, y(.52 * k)), (16.4 + 1.1 * k, y(.4 * k)), (16.4 + 1.8 * k, y(-.1))], z0 - .5), c))
    L += lay(words('END RACISM', 16.1, y(.73), .58, 3.4, -4), 'e_white') + lay(words('NOW', 17.3, y(.585), .5, 1.4, -8), 'e_white')
    # the river end: a starry black cloud, BLACK LIVES MATTER on red, ferns and hills
    L += [(curve([(18.2, y(1.05)), (18.5, y(.82)), (19.6, y(.76)), (20.6, y(.9)), (20.9, y(1.05))], 3, True), 'e_black'),
          (hill([(19.2, y(.72)), (21, y(.84)), (22.6, y(.82)), (w + 1, y(.86))], y(.5)), 'e_yellow'),
          (hill([(18.1, y(.62)), (20, y(.71)), (22, y(.73)), (w + 1, y(.74))], y(.4)), 'e_red'),
          (hill([(17.6, y(.36)), (19.2, y(.5)), (21.4, y(.54)), (w + 1, y(.54))], z0), 'e_blue'),
          (hill([(17.8, y(-.1)), (19.4, y(.18)), (21, y(.1))], z0 - .5), 'e_brown'),
          (hill([(19.6, y(-.1)), (21.2, y(.2)), (w + 1, y(.27))], z0 - .5), 'e_green')]
    L += lay(words('BLACK LIVES MATTER', 20.95, y(.625), .42, 4.3, 1.5), 'e_black') + sprigs(18.8, 22.9, y(.26), .95, 'e_violet', 6)
    return L + [(round_(s, y(f), .05, n=5), 'e_white') for s, f in ((18.9, .93), (19.5, .86), (20.0, .95))]


# ---- the mural wall ------------------------------------------------------------------------------
M0, M1 = FL - 0.35, TOP - 0.45
holed(EAST, K.ZB, M0, [], 'white')
for pts, colour in P.paint((0, EAST.L, M0, M1), mural(EAST.L, M0, M1)):
    poly([(*EAST.at(s), z) for s, z in pts], colour)
holed(EAST, M1, TOP, [], 'white')
g = ground(*EAST.at(21.6, .7))
box(EAST, 21.0, 22.2, .25, .95, g + .15, g + 1.25, 'kit', 'B')                # the air-conditioning unit by the river end
box(EAST, 21.05, 22.15, .3, .9, g - .4, g + .15, 'foot', 'TB')
face(EAST, 21.15, 22.05, g + .3, g + 1.1, 'line', .97)
tube(EAST.at(23.0, .8), .09, g - .5, g + 1.1, 'post', 7)

# ---- the front on East Main Street (an estimate, kept as plain as its neighbours) -------------------
bays = [(.7, 4.0), (4.5, 7.8), (9.9, 13.2)]
doorway = (8.2, 9.6, FL, FL + 2.75)
holes = [(a, b, FL + .5, FL + 2.75) for a, b in bays] + [doorway]
holed(FRONT, K.ZB, FL + .5, holes, 'foot')
holed(FRONT, FL + .5, TOP, holes, 'wall')
for a, b in bays:
    glazing(FRONT, a, b, FL + .5, FL + 2.75, 2, 1)
glass_doors(FRONT, *doorway[:2], FL, 2.75)
n = 20                                                                  # the striped awning
for k in range(n):
    a, b = .5 + 12.9 * k / n, .5 + 12.9 * (k + 1) / n
    p, q, P2, Q2 = FRONT.at(a), FRONT.at(b), FRONT.at(a, 1.3), FRONT.at(b, 1.3)
    c = 'green' if k % 2 else 'cream'
    quad((*P2, FL + 2.85), (*Q2, FL + 2.85), (*q, FL + 3.5), (*p, FL + 3.5), c)
    quad((*P2, FL + 2.6), (*Q2, FL + 2.6), (*Q2, FL + 2.85), (*P2, FL + 2.85), c)
    quad((*p, FL + 3.46), (*q, FL + 3.46), (*Q2, FL + 2.81), (*P2, FL + 2.81), c)
    quad((*Q2, FL + 2.6), (*P2, FL + 2.6), (*P2, FL + 2.85), (*Q2, FL + 2.85), c)
for s, flip in ((.5, False), (13.4, True)):                             # its two ends
    tri = [(*FRONT.at(s), FL + 2.85), (*FRONT.at(s, 1.3), FL + 2.85), (*FRONT.at(s), FL + 3.5)]
    poly(tri, 'green'), poly(tri[::-1], 'green')

# ---- the back over the river: plain painted concrete, small windows (an estimate) -------------------
holes = [(s, s + 1.1, FL + 2.3, FL + 3.3) for s in (2.2, 6.3, 10.4)]
holed(BACK, K.ZB, FL - .5, [], 'foot')
holed(BACK, FL - .5, TOP, holes, 'back')
for h in holes:
    glazing(BACK, *h, 2, 1, 'frame', 'glass', wall_mat='back')
box(BACK, 13.2, 13.32, 0, .12, FL - 1.4, TOP - .2, 'line', 'KB')          # the downpipe
holed(WEST, K.ZB, TOP, [], 'back')

# ---- the roof: three long strips behind a parapet, a hatch and a few vents --------------------------
parapet(OUT, TOP, ROOF, 'cap', 'inner', .35)
for k in (.34, .67):
    a, b = FRONT.at(FRONT.L * k), BACK.at(BACK.L * (1 - k))
    s = Side(a, b)
    box(s, .4, s.L - .4, -.12, .12, ROOF - .1, ROOF + .14, 'seam', 'BLR')
ROOFSIDE = Side(FRONT.at(0, -9), FRONT.at(FRONT.L, -9))
unit(ROOFSIDE, 7.2, 0, 1.7, 1.4, ROOF, .8)
unit(ROOFSIDE, 6.9, -7.5, 1.1, 1.0, ROOF, .5)
for s, o in ((3.0, -3), (11.3, 3.5), (11.0, -9)):
    tube(ROOFSIDE.at(s, o), .13, ROOF, ROOF + .55, 'kit', 7)
K.finish('east_main_460', MATS, __file__, high=6.0)
