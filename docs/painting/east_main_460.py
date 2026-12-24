# Builds the former Mimosa restaurant at 460 East Main Street, the low building between Lilly Bee's
# and the parking lot, for Pullman Live (decision 0242). The End Racism Now mural is not on it: that
# is on the taller wall behind, seen over this roof (mangs_lilly_bees.py).
#
# Its outline is OpenStreetMap's, about 14 m by 23 m. The parking-lot side follows news photos of
# 2018 and 2021 (Pullman Radio, Moscow-Pullman Daily News, the Inlander): painted blocks, one long
# awning of louvred metal, tapering windows with round heads, two with flower boxes, a white door
# with a fanlight, a blocked-up door, a meter and a downpipe. The street front's awnings, windows and
# set-back entrance follow the Inlander's photo of the corner. The roof's step and machines follow
# the Pullman Arts Foundation's photo taken up there, and the aerial photo.
# The owners painted it crimson and grey in summer 2025 (Daily Evergreen, 29 September 2025). No
# photo of that was found, so which parts are crimson is a guess, as is leaving off the old sign.
# The river side is an estimate.
#
# usage: blender -b -P east_main_460.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -92.5,134.2 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/east_main_460.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, opening, unit, tube, quad, poly, shape, spread, ground

MATS = {
    'wall': ('trim', rgb(206, 207, 208)), 'trim': ('trim', rgb(128, 130, 134)), 'cap': ('trim', rgb(206, 206, 204)),
    'red': ('trim', rgb(158, 34, 52)), 'red2': ('trim', rgb(112, 22, 40)), 'soffit': ('trim', rgb(150, 150, 152)),
    'pane': ('iron', rgb(34, 38, 44)), 'door': ('trim', rgb(226, 226, 224)), 'soil': ('stone', rgb(92, 74, 58)),
    'slab': ('stone', rgb(176, 172, 164)), 'gravel': ('stone', rgb(150, 144, 134)), 'kerb': ('stone', rgb(112, 106, 98)),
    'flat': ('flat_roof', rgb(168, 160, 148)), 'step': ('stone', rgb(214, 196, 150)), 'rust': ('trim', rgb(186, 166, 142)),
    'kit': ('iron', rgb(176, 180, 180)), 'line': ('iron', rgb(84, 86, 88))}

SW, SE, NE, NW = (-9.3, -12.66), (4.6, -13.66), (6.3, 9.64), (-7.6, 10.64)
FRONT, EAST, BACK = Side(SW, SE), Side(SE, NE), Side(NE, NW)
FL = max(ground(*FRONT.at(s)) for s in (0, 7, 13)) + 0.1
TOP = FL + 4.0                      # the walls' top; the mural wall next door goes up 2.4 m more
HIGH, LOW = FL + 3.6, FL + 3.0      # the roof steps down 5.4 m from the mural
K.FOOT[0] = 0.0


def tapered(side, s, box_=False):
    """A window narrow and round at the top, spreading to its sill, its frame's legs running on down to the ground."""
    z0, spring, foot = FL + .95, FL + 2.12, FL + .02
    half = lambda z, g=0.0: .27 + g + .2 * (spring - z) / (spring - z0)
    arch = lambda r: [(r * math.cos(math.pi * k / 6), spring + r * math.sin(math.pi * k / 6)) for k in range(7)]
    shape(side, s, .03, [(-half(z0, .07), z0 - .07), (half(z0, .07), z0 - .07)] + arch(.34), 'trim')
    shape(side, s, .05, [(-half(z0), z0), (half(z0), z0)] + arch(.27), 'pane')
    for d in (-1, 1):
        a, b = d * half(foot, .07), d * half(z0, .07)
        pts = [(a - .03, foot), (a + .03, foot), (b + .03, z0 - .07), (b - .03, z0 - .07)]
        shape(side, s, .03, pts, 'trim')
    if box_:
        box(side, s - .52, s + .52, .02, .3, z0 - .3, z0 - .06, 'red', 'TK')
        quad(*[(*side.at(a, o), z0 - .1) for a, o in ((s - .52, .3), (s + .52, .3), (s + .52, .02), (s - .52, .02))], 'soil')


def awning(side, s0, s1, reach=.95):
    """A steep awning of louvred metal with sloping ends, a band along its foot and a closed underside."""
    z0, z1, n = FL + 2.62, FL + 3.82, 9
    row = lambda k: (z0 + (z1 - z0) * k / n, reach * (1 - k / n) + .04, .42 * k / n)
    for k in range(n):
        (za, oa, ia), (zb, ob, ib) = row(k), row(k + 1)
        lip = za + (zb - za) * .28
        for lo, hi, mat in ((0, .28, 'red2'), (.28, 1, 'red')):
            z, o, i = (lambda t: (za + (zb - za) * t, oa + (ob - oa) * t, ia + (ib - ia) * t))(lo)
            Z, O, I = (lambda t: (za + (zb - za) * t, oa + (ob - oa) * t, ia + (ib - ia) * t))(hi)
            quad((*side.at(s0 + i, o), z), (*side.at(s1 - i, o), z), (*side.at(s1 - I, O), Z), (*side.at(s0 + I, O), Z), mat)
    z, o, i = row(n)
    for s, S, flip in ((s0, s0 + i, False), (s1, s1 - i, True)):         # the ends
        tri = [(*side.at(s), z0), (*side.at(s, reach + .04), z0), (*side.at(S, o), z1), (*side.at(S), z1)]
        poly(tri[::-1] if flip else tri, 'red')
    box(side, s0, s1, 0, reach + .06, z0 - .14, z0, 'cap', 'KB')
    quad(*[(*side.at(a, b), z0 - .14) for a, b in ((s0, 0), (s1, 0), (s1, reach + .06), (s0, reach + .06))], 'soffit')


# ---- the parking-lot side, measured along from the street in the 2021 photo -------------------------
doorway = (8.9, 9.88, FL, FL + 2.05)
holed(EAST, K.ZB, TOP, [doorway], 'wall')
for s, boxed in ((4.3, True), (6.9, True), (11.9, False), (14.5, False), (17.1, False)):
    tapered(EAST, s, boxed)
opening(EAST, *doorway, .1, 'trim')
face(EAST, *doorway, 'door', -.1)
face(EAST, 9.12, 9.66, FL + .3, FL + 1.85, 'pane', -.07)
for s0, s1, z0, z1 in ((8.82, 8.9, FL, FL + 2.13), (9.88, 9.96, FL, FL + 2.13), (8.9, 9.88, FL + 2.05, FL + 2.13)):
    box(EAST, s0, s1, 0, .05, z0, z1, 'trim', 'KB')
half = lambda r: [(r * math.cos(math.pi * k / 6), r * math.sin(math.pi * k / 6)) for k in range(7)]
shape(EAST, 9.39, .03, [(x, z + FL + 2.13) for x, z in half(.36)], 'trim')            # the fanlight
shape(EAST, 9.39, .05, [(x, z + FL + 2.15) for x, z in half(.28)], 'pane')
awning(EAST, 2.3, 19.3)
for s0, s1, z1 in ((19.1, 20.15, 2.0),):                                                # a door blocked up and painted over
    for a, b, p, q in ((s0, s0 + .05, 0, z1), (s1 - .05, s1, 0, z1), (s0, s1, z1, z1 + .05)):
        box(EAST, a, b, 0, .03, FL + p, FL + q, 'trim', 'KB')
box(EAST, 20.85, 21.1, 0, .14, FL + 1.35, FL + 1.75, 'kit', 'K')
box(EAST, 20.95, 21.0, 0, .05, FL + 1.75, FL + 2.7, 'kit', 'KB')
tube(EAST.at(21.6, .09), .06, FL - .4, TOP - .05, 'kit', 7)
box(EAST, 22.25, 23.1, 0, .04, FL - .05, FL + 2.0, 'trim', 'KB')                         # the steel door at the river end
for a, b in ((8.2, 11.4), (11.4, 14.6), (14.6, 18.0)):                                  # the concrete strip along the wall
    box(EAST, a, b, 0, 1.5, FL - 1, max(ground(*EAST.at(s, o)) for s in (a, b) for o in (.1, 1.5)) + .07, 'slab', 'KB')
z = max(ground(*EAST.at(s, o)) for s in (.3, 3.6) for o in (.1, 1.7))
box(EAST, .3, 3.6, 0, 1.7, FL - 1, z + .1, 'kerb', 'KB')                                 # the gravel bed at the corner
quad(*[(*EAST.at(s, o), z + .115) for s, o in ((.42, 1.58), (3.48, 1.58), (3.48, .02), (.42, .02))], 'gravel')

# ---- the front on East Main Street: an entrance set back between two awnings ------------------------
way = (6.0, 8.0, FL, FL + 2.55)
holed(FRONT, K.ZB, TOP, [way], 'wall')
opening(FRONT, *way, 1.2, 'wall', 'slab')
IN = FRONT.part(6.0, 8.0, -1.2)
holed(IN, FL, FL + 2.55, [(.5, 1.5, FL, FL + 2.1)], 'wall')
face(IN, .5, 1.5, FL, FL + 2.1, 'door', -.05)
face(IN, .68, 1.32, FL + .3, FL + 1.9, 'pane', -.02)
for s in (1.7, 4.3, 9.6, 12.2):
    tapered(FRONT, s, True)
awning(FRONT, .5, 5.7)
awning(FRONT, 8.3, 13.45)

# ---- the river side (an estimate) -------------------------------------------------------------------
holed(BACK, K.ZB, TOP, [], 'wall')
box(BACK, 4.0, 5.0, 0, .04, FL - .6, FL + 1.4, 'trim', 'KB')
tube(BACK.at(12.9, .09), .06, FL - 1.4, TOP - .05, 'kit', 7)

# ---- the roof: walls standing a little above it on three sides, and the step down from the mural ----
for side in (FRONT, EAST, BACK):
    box(side, 0, side.L, -.28, .05, TOP - .16, TOP, 'cap', 'KLR')
    face(side.flip(), 0, side.L, LOW, TOP, 'wall', .28)
A, B = FRONT.at(5.4), BACK.at(BACK.L - 5.4)
spread([tuple(FRONT.at(-.15)), tuple(A), tuple(B), tuple(BACK.at(BACK.L + .15))], HIGH, 'flat')
spread([tuple(A), SE, NE, tuple(B)], LOW, 'flat')
STEP = Side(A, B)
box(STEP, .28, STEP.L - .28, -.3, 0, LOW, HIGH + .1, 'step', 'KBLR')
box(STEP, .28, STEP.L - .28, -.3, .06, HIGH + .02, HIGH + .14, 'rust', 'BLR')
drum = STEP.at(13.6, -.9)
tube(drum, .34, HIGH, HIGH + .5, 'line', 8)
tube(drum, .55, HIGH + .5, HIGH + .85, 'kit', 12)
box(STEP, 15.3, 16.0, -1.4, -.7, HIGH, HIGH + .75, 'kit', 'B')
box(STEP, 16.0, 17.3, -1.6, -.5, HIGH + .1, HIGH + 1.1, 'kit', 'B')
box(STEP, 17.4, 18.5, -1.6, -.6, HIGH + .1, HIGH + 1.0, 'cap', 'B')
face(STEP, 17.5, 18.4, HIGH + .2, HIGH + .9, 'line', -.58)
tube(STEP.at(16.6, -1.0), .16, HIGH + 1.1, HIGH + 1.7, 'kit', 8)
tube(STEP.at(17.3, -.35), .07, HIGH, HIGH + 2.2, 'kit', 6)                               # the tall aerial
tube(STEP.at(17.3, -.35), .035, HIGH + 2.2, HIGH + 7.2, 'kit', 5)
tube(STEP.at(21.6, -.8), .11, HIGH, HIGH + 3.0, 'kit', 7)                                # the pipe the wires come to
unit(STEP, 3.4, 2.2, 1.9, 1.5, LOW, .9)
K.finish('east_main_460', MATS, __file__, high=5.0)
