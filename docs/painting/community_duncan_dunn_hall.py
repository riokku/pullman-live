# Builds Community and Duncan Dunn halls for Pullman Live (decision 0234): two brick halls round a
# courtyard, joined by newer links on the west and east. To their true shape from the lidar survey,
# matched to photos, WSU's floor plans and the aerial view.
#
# From WSU Housing's two photos (Duncan Dunn's front door, and the west side from the lawn):
#   - dark red brick over a pale belt course; first-floor windows under blind brick arches with pale
#     keystones and springers, second-floor windows with keystones, then a deep cream cornice, a low
#     attic storey and a second cornice under a low grey roof;
#   - white sash windows, small panes over one big one;
#   - Duncan Dunn's curved cream porch on paired columns, its name, lantern, six-panel door and fan,
#     its flight of brick steps between curved white rails, the three-part window over it, and the
#     eight-sided cream lantern on the roof;
#   - the west link: an arched way in, a cream frieze under its own higher cornice, and the set-back
#     cream joints either side.
# From the plans: the bays, the living room's wing with its sun porch, and the court's deck on square posts.
# From the lidar survey: the outline, every roof, the deck, the east annex and the raised front garden.
# Estimates: Community Hall's front door (made like Duncan Dunn's, without a name, as no photo shows it),
# the courtyard's walls, the east side and the steps up to the front garden.
#
# usage: blender -b -P community_duncan_dunn_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Community/Duncan Dunn Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/community_duncan_dunn_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('brick', rgb(150, 84, 72)),
    'arch': ('trim', rgb(128, 66, 58)),           # the blind arches' brick, laid the other way
    'stone': ('trim', rgb(214, 204, 186)),
    'cream': ('trim', rgb(238, 230, 206)),
    'shade': ('trim', rgb(186, 174, 148)),        # the shadow lines under the cornices
    'roof': ('slate', rgb(128, 130, 122)),
    'glass': ('glass', rgb(78, 108, 124)),
    'curtain': ('glass', rgb(118, 146, 150)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
    'door': ('trim', rgb(240, 238, 230)),
    'panel': ('trim', rgb(214, 210, 198)),
    'steps': ('brick', rgb(140, 72, 60)),
    'concrete': ('trim', rgb(190, 186, 176)),
    'rail': ('iron', rgb(240, 240, 236)),
    'pipe': ('iron', rgb(52, 52, 54)),
    'name': ('trim', rgb(44, 42, 40)),
    'lawn': ('trim', rgb(126, 156, 74)),
    'leaf': ('trim', rgb(78, 112, 58)),
    'bloom': ('trim', rgb(196, 112, 164)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random(1926)
F1, F2, F3, EAVE = 3.6, 6.6, 9.65, 12.25          # the floors, and the eaves
FOOT[0] = 0.0


def P(x, y):
    """A point in the halls' own directions, turned as the survey has them."""
    return Vector((x + (y - 15) * 0.0447, y - 0.0398 * x))


def S(x0, y0, x1, y1):
    return Side(P(x0, y0), P(x1, y1))


def pane():
    r = RNG.random()
    return 'glass_dark' if r < 0.25 else 'curtain' if r < 0.6 else 'glass'


def sash(side, s, z0, z1, w=1.1, fine=True, out=0.0):
    """A white sash window: its frame, the small panes above and the big one below, and its sill."""
    a, b, mid, g = s - w / 2, s + w / 2, z0 + (z1 - z0) * 0.5, pane()
    face(side, a - 0.1, b + 0.1, z0 - 0.02, z1 + 0.08, 'cream', out + 0.03)
    face(side, a, b, z0 + 0.06, mid - 0.04, g, out + 0.05)
    n = 3 if fine else 1
    for k in range(n):
        face(side, a + w * k / n + (0.02 if k else 0), a + w * (k + 1) / n - (0.02 if k < n - 1 else 0), mid + 0.04, z1, g, out + 0.05)
    face(side, a - 0.2, b + 0.2, z0 - 0.16, z0 - 0.01, 'stone', out + 0.07)


def blind_arch(side, s, z, springers):
    """The brick arch over a first-floor window, its keystone and its two springers."""
    pts = [(-0.72, 0)] + [(-0.72 * math.cos(a), 0.62 * math.sin(a)) for a in (math.pi / 4, math.pi / 2, 3 * math.pi / 4)] + [(0.72, 0)]
    poly([(*side.at(s + x, 0.02), z + y) for x, y in pts[::-1]], 'arch')
    face(side, s - 0.11, s + 0.11, z + 0.55, z + 0.86, 'stone', 0.05)
    for m in (-0.84, 0.84) if springers else ():
        face(side, s + m - 0.14, s + m + 0.14, z - 0.1, z + 0.08, 'stone', 0.05)


def bays(side, places, fine=True, low=True, floors=(1, 2, 3), arches=True):
    """Windows on every floor over each place along a side; `low` adds the ground floor's where they show."""
    for s in places:
        c = side.at(s, 0.6)
        g = ground(c.x, c.y)
        if low and g < 1.6:
            sash(side, s, max(1.0, g + 0.35), 2.7, 1.0, False)
        if 1 in floors:
            sash(side, s, F1 + 0.6, F1 + 2.2, fine=fine)
            if arches:
                blind_arch(side, s, F1 + 2.42, fine)
        if 2 in floors:
            sash(side, s, F2 + 0.6, F2 + 2.05, fine=fine)
            if arches:
                face(side, s - 0.1, s + 0.1, F2 + 2.12, F2 + 2.36, 'stone', 0.05)
        if 3 in floors:
            sash(side, s, F3 + 0.42, F3 + 1.75, 1.05, fine=fine)


def even(side, n, a=0.0, b=None):
    b = side.L if b is None else b
    return [a + (b - a) * (k + 0.5) / n for k in range(n)]


def hip(x0, x1, y0, y1, rise, along_x, z=EAVE, over=0.6, ends=(True, True), mat='roof'):
    """A hipped roof over a rectangle; an end that runs into another roof is left square."""
    x0, x1, y0, y1 = x0 - over * (ends[0] or not along_x), x1 + over * (ends[1] or not along_x), y0 - over * (ends[0] or along_x), y1 + over * (ends[1] or along_x)
    h = ((y1 - y0) if along_x else (x1 - x0)) / 2
    if along_x:
        r0, r1 = (x0 + (h if ends[0] else 0), (y0 + y1) / 2), (x1 - (h if ends[1] else 0), (y0 + y1) / 2)
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        slopes = [(c[0], c[1], r1, r0), (c[2], c[3], r0, r1)]
        caps = [(c[3], c[0], r0) if ends[0] else None, (c[1], c[2], r1) if ends[1] else None]
    else:
        r0, r1 = ((x0 + x1) / 2, y0 + (h if ends[0] else 0)), ((x0 + x1) / 2, y1 - (h if ends[1] else 0))
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        slopes = [(c[1], c[2], r1, r0), (c[3], c[0], r0, r1)]
        caps = [(c[0], c[1], r0) if ends[0] else None, (c[2], c[3], r1) if ends[1] else None]
    top = (r0, r1)
    for f in slopes + [k for k in caps if k]:
        poly([(*P(*p), z + (rise if p in top else 0)) for p in f], mat)


def cornices(ring, attic=9.05, top=EAVE):
    """The deep cornice over the second floor and the one under the roof, right round a hall."""
    pts = [P(*p) for p in ring]
    a = attic
    sweep(pts, [(0.0, a - 0.35), (0.05, a - 0.35), (0.05, a + 0.05), (0.12, a + 0.15), (0.4, a + 0.27), (0.4, a + 0.42), (0.0, a + 0.52)],
          ['shade', 'cream', 'shade', 'cream', 'cream', 'cream'], closed=True)
    t = top
    sweep(pts, [(0.0, t - 0.42), (0.06, t - 0.42), (0.06, t - 0.24), (0.6, t - 0.14), (0.6, t)], ['shade', 'cream', 'cream', 'cream'], closed=True)
    sweep(pts, [(0.0, 2.95), (0.06, 2.95), (0.06, 3.3), (0.0, 3.34)], ['shade', 'stone', 'stone'], closed=True)


def walls(ring):
    sides = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        e = S(*a, *b)
        for lo, hi in ((ZB, 0.0), (0.0, 3.0), (3.0, 8.9), (8.9, EAVE - 0.3)):
            holed(e, lo, hi, [], 'wall', step=9, lifts=False)
        sides.append(e)
    return sides


def spout(side, s, mat='rail'):
    """A downspout with its box, from the upper cornice to the ground."""
    c = side.at(s, 0.1)
    box(side, s - 0.05, s + 0.05, 0.02, 0.14, ground(c.x, c.y) - 0.3, EAVE - 0.5, mat, skip='BKT')


# ---- Duncan Dunn, on the north ------------------------------------------------------------------------
NORTH = [(-20.4, 29.7), (-20.4, 4.7), (-10.6, 4.7), (-10.6, 16.6), (-4.4, 16.6), (-4.4, 7.6), (5.4, 7.6), (5.4, 16.6),
         (11.6, 16.6), (11.6, 4.7), (21.4, 4.7), (21.4, 29.7), (11.6, 29.7), (11.6, 26.2), (-10.6, 26.2), (-10.6, 29.7)]
n = walls(NORTH)
cornices(NORTH)
bays(n[0], even(n[0], 10))
bays(n[1], [8.4], fine=False)
for i, k in ((2, 4), (3, 2), (7, 2), (8, 4)):
    bays(n[i], even(n[i], k), fine=False, arches=False)
bays(n[4], even(n[4], 3), fine=False, arches=False, floors=(2, 3), low=False)
bays(n[5], [2.0, 7.8], fine=False, arches=False, floors=(2, 3), low=False)
bays(n[6], even(n[6], 3), fine=False, arches=False)
bays(n[10], even(n[10], 10), fine=False)
bays(n[11], even(n[11], 3))
bays(n[15], even(n[15], 3))
FRONT = n[13]                                     # looks north; along it from the east
MID = FRONT.L / 2 - 0.35
for m in (-8.6, -5.75, -2.9, 2.9, 5.75, 8.6):
    bays(FRONT, [MID + m], low=False)
for m in (-0.62, 0.62):
    sash(FRONT, MID + m, F3 + 0.42, F3 + 1.75, 1.0)
for side, places, mat in ((FRONT, (0.35, FRONT.L - 0.35), 'pipe'), (n[0], (0.4, n[0].L - 0.6), 'rail'), (n[10], (0.5, n[10].L - 0.4), 'rail')):
    for s in places:
        spout(side, s, mat)
hip(-20.4, -10.6, 4.7, 29.7, 2.6, False)
hip(11.6, 21.4, 4.7, 29.7, 2.6, False)
hip(-15.5, 16.5, 16.6, 26.2, 2.55, True, ends=(False, False))
hip(-4.4, 5.4, 7.6, 21.4, 2.6, False, ends=(True, False))

# ---- Community Hall, on the south ---------------------------------------------------------------------
SOUTH = [(-20.6, -10.3), (-20.6, -28.95), (-10.8, -28.95), (-10.8, -19.2), (11.5, -19.2), (11.5, -28.95), (21.9, -28.95), (21.9, -10.3)]
c = walls(SOUTH)
cornices(SOUTH)
bays(c[0], even(c[0], 7, 1.0))
bays(c[1], even(c[1], 3))
bays(c[2], even(c[2], 3), low=False, fine=False)
bays(c[4], even(c[4], 3), low=False, fine=False)
bays(c[5], even(c[5], 3))
bays(c[6], even(c[6], 7), fine=False)
bays(c[7], even(c[7], 7, 10.6, 32.6), fine=False, arches=False)
SFRONT = c[3]
SMID = SFRONT.L / 2 + 0.3
for m in (-8.6, -5.75, -2.9, 2.9, 5.75, 8.6):
    bays(SFRONT, [SMID + m], low=False)
for m in (-0.62, 0.62):
    sash(SFRONT, SMID + m, F3 + 0.42, F3 + 1.75, 1.0)
for side, places, mat in ((SFRONT, (0.35, SFRONT.L - 0.35), 'pipe'), (c[0], (0.5, c[0].L - 0.5), 'rail'), (c[6], (0.5, c[6].L - 0.5), 'rail')):
    for s in places:
        spout(side, s, mat)
hip(-20.6, -10.8, -28.95, -10.3, 2.6, False)
hip(11.5, 21.9, -28.95, -10.3, 2.75, False)
hip(-15.7, 16.7, -19.2, -10.3, 2.4, True, ends=(False, False))


def cupola(x, y, z, h):
    """The eight-sided cream lantern with its louvres and its little dome."""
    p = P(x, y)
    tube(p, 0.95, z, z + 0.7, 'cream', n=8, turn=math.pi / 8)
    tube(p, 0.72, z + 0.7, z + 0.7 + h, 'cream', n=8, turn=math.pi / 8, top=False)
    for k in range(8):
        a = k * math.pi / 4
        d, t = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
        e = Side(p + d * 0.69 - t * 0.17, p + d * 0.69 + t * 0.17)
        face(e, 0, e.L, z + 0.9, z + 0.5 + h, 'shade', 0.02)
    tube(p, 0.98, z + 0.7 + h, z + 0.95 + h, 'cream', n=8, turn=math.pi / 8, top=False)
    poly([(p.x + 0.98 * math.cos(math.pi / 8 - k * math.pi / 4), p.y + 0.98 * math.sin(math.pi / 8 - k * math.pi / 4), z + 0.7 + h) for k in range(8)], 'cream')
    tube(p, 0.98, z + 0.95 + h, z + 1.55 + h, 'cream', n=8, r1=0.1, turn=math.pi / 8)


cupola(0.3, 21.4, EAVE + 2.3, 1.3)
cupola(0.6, -14.75, EAVE + 2.15, 1.8)
stack = S(-0.6, 8.9, 1.2, 8.9)                    # the living room's chimney
box(stack, 0, stack.L, -0.9, 0, EAVE, 15.6, 'wall', skip='B')
box(stack, -0.08, stack.L + 0.08, -0.98, 0.08, 15.6, 15.8, 'stone')
for x, y, dx, dy in ((-6.5, -17.0, 0, -1), (6.8, -17.0, 0, -1), (19.4, -17, 1, 0), (-18.2, -20, -1, 0), (-7, 23.8, 0, 1), (8, 23.8, 0, 1)):
    e = Side(P(x + dy * 0.7 * -1, y + dx * -0.7), P(x + dy * 0.7, y + dx * 0.7))      # small louvred gables
    if e.n.dot(Vector((dx, dy))) < 0:
        e = e.flip()
    z = EAVE + 1.0
    apex = e.at(e.L / 2)
    behind = e.at(e.L / 2, -1.9)
    poly([(*e.a, z), (*e.b, z), (*apex, z + 0.75)], 'shade')
    poly([(*e.b, z), (*e.at(e.L, -1.6), z), (*behind, z + 0.75), (*apex, z + 0.75)], 'roof')
    poly([(*e.at(0, -1.6), z), (*e.a, z), (*apex, z + 0.75), (*behind, z + 0.75)], 'roof')

# ---- the links between them ------------------------------------------------------------------------------


def joint(x0, x1, y0, y1):
    """A set-back joint in cream panels, a pair of windows to a floor, on its two open sides."""
    for e in (S(x0, y1, x0, y0), S(x1, y0, x1, y1)):
        holed(e, ZB, EAVE - 0.1, [], 'cream', step=9, lifts=False)
        m = e.L / 2
        for z0, z1 in ((0.9, 2.6), (F1 + 0.6, F1 + 2.2), (F2 + 0.6, F2 + 2.05), (F3 + 0.42, F3 + 1.75)):
            if ground(*e.at(m)) < z0:
                sash(e, m, z0, z1, min(1.5, e.L - 0.5), False)
    pts = [P(x0 - 0.3, y0), P(x1 + 0.3, y0), P(x1 + 0.3, y1), P(x0 - 0.3, y1)]
    spread([tuple(p) for p in pts], EAVE + 0.25, 'roof')
    for a, b in ((3, 0), (1, 2)):
        e = Side(pts[a], pts[b])
        face(e, 0, e.L, EAVE - 0.15, EAVE + 0.25, 'cream')
        q = [e.at(0, -0.35), e.at(e.L, -0.35)]
        quad((*q[0], EAVE - 0.15), (*q[1], EAVE - 0.15), (*e.b, EAVE - 0.15), (*e.a, EAVE - 0.15), 'shade')


for x0, x1 in ((-19.7, -11.4), (12.2, 18.6)):
    joint(x0, x1, 2.4, 4.8)
    joint(x0, x1, -10.4, -7.6)


def link(x0, x1, y0, y1, top, rise):
    ring = [(x0, y1), (x0, y0), (x1, y0), (x1, y1)]
    out = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        e = S(*a, *b)
        for lo, hi in ((ZB, 0.0), (0.0, 3.0), (3.0, 8.9), (8.9, 12.2)):
            holed(e, lo, hi, [], 'wall', step=9, lifts=False)
        face(e, -0.03, e.L + 0.03, 12.2, top - 0.2, 'cream', 0.03)
        out.append(e)
    cornices(ring, attic=8.95, top=top)
    hip(x0, x1, y0, y1, rise, (x1 - x0) > (y1 - y0), z=top)
    return out


WEST = link(-22.3, -8.1, -7.7, 2.5, 13.5, 1.9)
EAST = link(11.5, 19.1, -7.7, 2.5, 12.6, 1.2)
for e in (WEST[0], WEST[2], EAST[0], EAST[2]):
    m = e.L / 2
    bays(e, [m - 3.4, m + 3.4], arches=False)
    for z0, z1 in ((F1 + 0.6, F1 + 2.2), (F2 + 0.6, F2 + 2.05), (F3 + 0.42, F3 + 1.75)):
        face(e, m - 1.75, m + 1.75, z0 - 0.25, z1 + 0.2, 'cream', 0.02)
        for k in (-1.1, 0, 1.1):
            sash(e, m + k, z0, z1, 0.9, False, 0.01)
for e in (WEST[1], WEST[3]):                      # small square vents on the west link's ends, as in the photo
    for z in (2.0, 4.9, 7.6, 10.6):
        face(e, 1.3 if e is WEST[1] else e.L - 2.0, 2.0 if e is WEST[1] else e.L - 1.3, z, z + 0.6, 'glass_dark', 0.03)


def archway(e, m, z):
    """The arched way in under the west link: a pale stone surround and glass doors deep in it."""
    for w, h, mat, o in ((1.55, 1.45, 'stone', 0.06), (1.2, 1.15, 'glass_dark', 0.09)):
        pts = [(-w, 0), (w, 0)] + [(w * math.cos(k * math.pi / 8), 1.5 + h * math.sin(k * math.pi / 8)) for k in range(9)]
        poly([(*e.at(m + x, o), z + y) for x, y in pts], mat)
    for k in (-1.0, 0.0, 1.0):
        face(e, m + k * 1.16 - 0.04, m + k * 1.16 + 0.04, z, z + 1.5, 'cream', 0.11)
    face(e, m - 1.2, m + 1.2, z + 1.46, z + 1.56, 'cream', 0.11)


g = max(ground(*WEST[0].at(WEST[0].L / 2 + m, o)) for m in (-3, 0, 3) for o in (0.5, 2.0, 3.2)) + 0.2
archway(WEST[0], WEST[0].L / 2, g + 0.35)
archway(WEST[2], WEST[2].L / 2, 0.15)
ramp = WEST[0]                                    # its raised landing and ramp behind a low concrete wall
box(ramp, 0.4, ramp.L + 1.5, 0, 2.6, g - 1.8, g + 0.33, 'concrete', skip='BK')
box(ramp, 0.4, ramp.L * 0.36, 2.35, 2.6, g + 0.3, g + 1.1, 'concrete', skip='B')
box(ramp, ramp.L * 0.64, ramp.L + 1.5, 2.35, 2.6, g + 0.3, g + 1.1, 'concrete', skip='B')
for k in range(2):
    box(ramp, ramp.L * 0.36, ramp.L * 0.64, 2.6, 3.0 + 0.35 * (1 - k), g - 1.8, g + 0.12 + 0.12 * k, 'concrete', skip='BK')
an = [(19.1, -9.3), (23.7, -9.3), (23.7, 1.8), (19.1, 1.8)]     # the low annex by the east drive
for a, b in zip(an[:3], an[1:]):
    e = S(*a, *b)
    holed(e, ZB, 4.3, [], 'wall', step=6, lifts=False)
parapet([tuple(P(*p)) for p in an], 4.6, 4.3, 'stone', 'wall', w=0.3, over=0.06, lip=0.3, roof_mat='roof')
e = S(*an[1], *an[2])
roll_door(e, 6.4, 9.6, ground(*e.at(8)) , ground(*e.at(8)) + 2.2, mat='panel', line='shade', depth=0.0)


def shrub(c, r, z, h, mat, turn=0.0):
    """Two rounded shrubs grown together, one taller."""
    for k, m in enumerate((0.68, 0.54)):
        a = turn + k * 2.1
        p, w, top = c + Vector((math.cos(a), math.sin(a))) * r * 0.5, r * m, h * (0.85 - 0.14 * k)
        for (r0, z0), (r1, z1) in zip(((0.9, 0.0), (0.92, 0.6)), ((0.92, 0.6), (0.35, 1.0))):
            tube(p, w * r0, z + top * z0, z + top * z1, mat, n=6, r1=w * r1, turn=a, top=z1 == 1.0)


# ---- the front doors ----------------------------------------------------------------------------------------
def arc(side, m, half, base, bulge, n=6):
    """Points bowing out from a wall, left to right along it: `half` wide each way, `base` out at the ends."""
    return [side.at(m + half * (2 * k / n - 1), base + bulge * (1 - (2 * k / n - 1) ** 2)) for k in range(n + 1)]


def portico(side, m, words=None):
    """The bowed cream porch on two pairs of columns, and the white door with its fan of plaster behind."""
    z0, z1, z2 = F1, F1 + 2.75, F1 + 3.55
    face(side, m - 1.5, m + 1.5, z0, z1 + 0.2, 'cream', 0.04)
    face(side, m - 0.52, m + 0.52, z0, z0 + 2.1, 'door', 0.09)
    for r, (h0, h1) in enumerate(((0.2, 0.75), (0.85, 1.5), (1.58, 1.95))):
        for k in (-0.24, 0.24):
            face(side, m + k - 0.17, m + k + 0.17, z0 + h0, z0 + h1, 'panel', 0.11)
    for k in (-0.86, 0.86):
        face(side, m + k - 0.14, m + k + 0.14, z0 + 0.8, z0 + 2.0, 'glass_dark', 0.08)
    fan = [(-0.75, 2.2)] + [(-0.75 * math.cos(k * math.pi / 6), 2.2 + 0.52 * math.sin(k * math.pi / 6)) for k in range(1, 6)] + [(0.75, 2.2)]
    poly([(*side.at(m + x, 0.08), z0 + y) for x, y in fan[::-1]], 'panel')
    for k in (-1.62, -1.18, 1.18, 1.62):
        o = 1.55 if abs(k) < 1.4 else 1.25
        tube(side.at(m + k, o), 0.17, z0, z1, 'cream', n=8, r1=0.14, top=False)
        tube(side.at(m + k, o), 0.23, z0, z0 + 0.14, 'cream', n=6)
        tube(side.at(m + k, o), 0.22, z1 - 0.14, z1, 'cream', n=6, top=False)
    pts = [side.at(m - 1.95, 0)] + arc(side, m, 1.95, 1.45, 0.55) + [side.at(m + 1.95, 0)]
    sweep(pts, [(0.0, z1), (0.0, z1 + 0.42), (0.18, z1 + 0.5), (0.26, z1 + 0.66), (0.26, z2), (-0.1, z2 + 0.06)], ['cream', 'shade', 'cream', 'cream', 'cream'])
    top = [tuple(p) for p in pts]
    spread(top, z2 + 0.05, 'cream')
    k = len(FACES)
    spread(top, z1, 'cream')
    FACES[k:] = [(q[::-1], mat) for q, mat in FACES[k:]]
    if words:
        text(side, m, 2.03, z1 + 0.22, words, 0.2, 'name', width=1.9)
    c = side.at(m, 0.95)
    tube(c, 0.02, z1 - 0.3, z1, 'pipe', n=4, top=False)
    tube(c, 0.13, z1 - 0.72, z1 - 0.34, 'light', n=6)
    tube(c, 0.17, z1 - 0.34, z1 - 0.26, 'pipe', n=6)
    for k, w in ((-1.0, 0.5), (0, 1.1), (1.0, 0.5)):                       # the three-part window over it
        sash(side, m + k * 1.02, F2 + 0.75, F2 + 2.05, w, False, 0.01)


portico(FRONT, MID, 'DUNCAN DUNN')
RISERS = 9
low_ = ground(*FRONT.at(MID, 5.2))
rise = (F1 - low_) / RISERS
prev = [FRONT.at(MID - 1.7, 0.0)] + arc(FRONT, MID, 1.7, 1.75, 0.45) + [FRONT.at(MID + 1.7, 0.0)]
spread([tuple(p) for p in prev], F1, 'steps')
edge = arc(FRONT, MID, 1.7, 1.75, 0.45)
for k in range(RISERS):                           # bowed brick steps, wider towards the foot
    z = F1 - rise * k
    nxt = arc(FRONT, MID, 1.7 + 0.11 * (k + 1), 1.75 + 0.33 * (k + 1), 0.45 + 0.03 * k)
    for a, b in zip(edge, edge[1:]):
        quad((*a, z - rise), (*b, z - rise), (*b, z), (*a, z), 'steps')
    if k < RISERS - 1:
        for a, b, p, q in zip(edge, edge[1:], nxt[1:], nxt):
            quad((*q, z - rise), (*p, z - rise), (*b, z - rise), (*a, z - rise), 'steps')
        edge = nxt


def flank(side, m, sign):
    """The low brick wall and the curved white rail down one side of the bowed steps."""
    line = [(1.75, 0.2, F1), (1.75, 1.75, F1)] + [(1.75 + 0.11 * k, 1.75 + 0.33 * k, F1 - rise * k) for k in (3, 6, 9)]
    for (s0, o0, z0), (s1, o1, z1) in zip(line, line[1:]):
        a, b = side.at(m + sign * s0, o0), side.at(m + sign * s1, o1)
        A, B = side.at(m + sign * (s0 + 0.35), o0), side.at(m + sign * (s1 + 0.35), o1)
        w = lambda p, q, r, t, mat: quad(p, q, r, t, mat) if sign > 0 else quad(t, r, q, p, mat)
        w((*a, z0 + 0.25), (*b, z1 + 0.25), (*B, z1 + 0.25), (*A, z0 + 0.25), 'stone')
        w((*B, low_ - 1.2), (*A, low_ - 1.2), (*A, z0 + 0.25), (*B, z1 + 0.25), 'wall')
        w((*a, low_ - 1.2), (*b, low_ - 1.2), (*b, z1 + 0.25), (*a, z0 + 0.25), 'wall')
        for p, q, h0, h1 in ((a, b, z0, z1), (b, a, z1, z0)):
            quad((*p, h0 + 1.0), (*q, h1 + 1.0), (*q, h1 + 1.08), (*p, h0 + 1.08), 'rail')
        for p, z in ((a, z0), (a.lerp(b, 0.5), (z0 + z1) / 2)):
            tube(p, 0.025, z + 0.2, z + 1.05, 'rail', n=4, top=False)
    s, o, z = line[-1]
    a, b = side.at(m + sign * s, o), side.at(m + sign * (s + 0.35), o)
    e = Side(b, a) if sign > 0 else Side(a, b)
    if e.n.dot(side.n) < 0:
        e = e.flip()
    face(e, 0, e.L, low_ - 1.2, z + 0.25, 'wall')
    tube(side.at(m + sign * s, o), 0.04, low_, low_ + 1.1, 'rail', n=4)


flank(FRONT, MID, 1)
flank(FRONT, MID, -1)

# Community Hall's door stands over the raised garden, down one straight flight.
portico(SFRONT, SMID)
GARDEN = 2.4                                      # the garden's height, from the survey
box(SFRONT, SMID - 1.95, SMID + 1.95, 0, 2.1, GARDEN - 0.3, F1, 'steps', skip='BK')
for k in range(5):
    z = F1 - 0.2 * (k + 1)
    box(SFRONT, SMID - 1.5, SMID + 1.5, 2.1 + 0.36 * k, 2.1 + 0.36 * (k + 1), GARDEN - 0.3, z + 0.02, 'steps', skip='BK')
for m in (-1.6, 1.6):
    pts = [(1.0, F1), (2.1, F1), (4.3, GARDEN)]
    for (o0, z0), (o1, z1) in zip(pts, pts[1:]):
        a, b = SFRONT.at(SMID + m, o0), SFRONT.at(SMID + m, o1)
        for p, q, h0, h1 in ((a, b, z0, z1), (b, a, z1, z0)):
            quad((*p, h0 + 0.95), (*q, h1 + 0.95), (*q, h1 + 1.03), (*p, h0 + 1.03), 'rail')
        for t in (0, 0.5, 1):
            tube(a.lerp(b, t), 0.025, z0 + (z1 - z0) * t, z0 + (z1 - z0) * t + 1.0, 'rail', n=4, top=False)
OUT = 12.0                                        # how far the garden runs from the hall's front
yard = SFRONT.part(0, SFRONT.L)
gap0, gap1 = SMID - 1.7, SMID + 1.7
for a, b in ((0.02, gap0), (gap1, yard.L - 0.02)):
    spread(rect(yard, a, b, 0, OUT - 0.3), GARDEN, 'lawn')
    face(yard, a, b, ZB, GARDEN + 0.3, 'wall', OUT)
    face(yard.flip(), yard.L - b, yard.L - a, GARDEN - 0.1, GARDEN + 0.3, 'wall', -(OUT - 0.3))
    box(yard, a - 0.03, b + 0.03, OUT - 0.34, OUT + 0.04, GARDEN + 0.3, GARDEN + 0.42, 'stone', skip='B')
spread(rect(yard, gap0, gap1, 0, OUT), GARDEN + 0.02, 'concrete')
for s, flip in ((0.02, True), (yard.L - 0.02, False)):                  # the garden's ends past the pavilions
    e = Side(yard.at(s, 9.0), yard.at(s, OUT))
    e = e if (e.n.dot(yard.t) > 0) != flip else e.flip()
    face(e, 0, e.L, ZB, GARDEN + 0.3, 'wall')
    face(e.flip(), 0, e.L, GARDEN - 0.1, GARDEN + 0.42, 'wall', 0.06)
g = ground(*yard.at(SMID, OUT + 3.4))
RISE = max(6, round((GARDEN - g) / 0.17))
for k in range(RISE):
    z = GARDEN - (GARDEN - g) * (k + 1) / RISE
    box(yard, gap0 + 0.35, gap1 - 0.35, OUT + 0.33 * k, OUT + 0.33 * (k + 1), g - 1.0, z + 0.03, 'concrete', skip='BK')
for s0 in (gap0, gap1 - 0.35):
    box(yard, s0, s0 + 0.35, OUT - 0.1, OUT + 0.33 * RISE, g - 1.0, g + 0.7, 'wall', skip='BK')
    box(yard, s0, s0 + 0.35, OUT - 0.34, OUT + 0.9, g - 1.0, GARDEN + 0.42, 'wall', skip='BK')
face(yard, gap0, gap1, ZB, GARDEN, 'concrete', OUT - 0.05)
for s, o, r, h, m in ((3.0, 8.5, 0.9, 1.5, 'leaf'), (5.2, 10.4, 1.0, 1.9, 'leaf'), (7.0, 9.0, 0.8, 1.2, 'bloom'), (15.6, 10.2, 0.9, 1.4, 'bloom'), (17.8, 9.2, 1.1, 1.9, 'leaf'), (19.8, 10.6, 0.8, 1.3, 'leaf')):
    shrub(yard.at(s, o), r, GARDEN - 0.1, h, m, s)
for m, r, h, mat in ((-3.6, 0.8, 1.3, 'bloom'), (3.7, 0.8, 1.3, 'bloom'), (-5.6, 0.9, 1.5, 'leaf'), (5.4, 0.9, 1.4, 'leaf'), (-7.6, 0.8, 1.2, 'leaf'), (7.6, 0.8, 1.2, 'leaf')):
    p = FRONT.at(MID + m, 1.4)
    shrub(p, r, ground(*p) - 0.1, h, mat, m)

# ---- the courtyard: the sun porch, and the living room's deck on its square posts ------------------------------
porch = [(-7.5, 16.6), (-7.5, 7.6), (-4.4, 7.6)]
for a, b in zip(porch, porch[1:]):
    e = S(*a, *b)
    face(e, 0, e.L, ZB, F1 - 0.3, 'wall')
    face(e, 0, e.L, F1 - 0.3, 6.5, 'cream')
    k = max(2, round(e.L / 1.5))
    for i in range(k):
        face(e, (i + 0.08) * e.L / k, (i + 0.92) * e.L / k, F1 + 0.4, 6.1, pane(), 0.03)
top = [tuple(P(*p)) for p in ((-7.7, 16.6), (-7.7, 7.4), (-4.4, 7.4), (-4.4, 16.6))]
spread(top, 6.7, 'roof')
for a, b in ((0, 1), (1, 2)):
    e = Side(top[a], top[b])
    face(e, 0, e.L, 6.4, 6.7, 'cream')
deck = [(-4.4, 7.6), (-4.4, 1.9), (8.5, 1.9), (8.5, 16.6), (5.4, 16.6), (5.4, 7.6)]
pts = [P(*p) for p in deck]
spread([tuple(p) for p in pts], 3.75, 'concrete')
k = len(FACES)
spread([tuple(p) for p in pts], 3.4, 'shade')
FACES[k:] = [(q[::-1], m) for q, m in FACES[k:]]
for a, b in zip(pts[:3], pts[1:4]):
    e = Side(a, b)
    face(e, 0, e.L, 3.4, 3.75, 'cream')
    fence([e.at(0.05, -0.1), e.at(e.L - 0.05, -0.1)], 3.75, 1.0, 'rail', step=1.2)
for x, y in ((-4.1, 2.2), (-1.0, 2.2), (2.1, 2.2), (5.2, 2.2), (8.2, 2.2), (8.2, 7.4), (8.2, 12.2)):
    e = S(x - 0.22, y, x + 0.22, y)
    box(e, 0, e.L, -0.22, 0.22, -0.8, 3.4, 'cream', skip='TB')
liv = n[5]                                        # the living room's glass doors on to it
for m in (2.2, 4.9, 7.6):
    face(liv, m - 0.9, m + 0.9, 3.75, 6.2, 'cream', 0.03)
    for h in (-0.42, 0.42):
        face(liv, m + h - 0.34, m + h + 0.34, 3.95, 6.05, pane(), 0.05)
for k in range(10):                               # the steps from the deck down to the court
    e = S(-7.4, 5.4 - 0.33 * k, -4.4, 5.4 - 0.33 * k)
    box(e, 1.2, e.L, 0, 0.33, -0.8, 3.75 - 0.36 * (k + 1), 'concrete', skip='BK')
box(S(-6.2, 7.5, -4.4, 7.5), 0, 1.8, 0, 2.1, -0.8, 3.75, 'concrete', skip='BK')

finish('community_duncan_dunn_hall', MATS, os.path.abspath(__file__), high=9.0)
