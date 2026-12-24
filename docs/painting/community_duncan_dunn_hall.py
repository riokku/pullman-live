# Builds Community and Duncan Dunn halls for Pullman Live (decision 0234): two brick halls round a
# courtyard, joined by newer links on the west and east. To their true shape from the lidar survey,
# matched to photos, WSU's floor plans and the aerial view.
#
# From WSU Housing's photos (Duncan Dunn's front door, and the west side from the lawn) and four by the
# builder, BNBuilders (the whole west front, its steps, the courtyard looking west, and the view from the deck):
#   - red brick over a pale belt course and a pale base; first-floor windows under blind brick arches with
#     pale keystones and springers, second-floor windows with keystones, then a deep cream cornice, a low
#     attic storey and a second cornice under a low grey roof; eight bays on Duncan Dunn's west side and
#     six on Community's, with dark sashes on the ground floor;
#   - Duncan Dunn's curved cream porch on paired columns, its name, lantern, six-panel door and fan,
#     its flight of brick steps between curved white rails, the three-part window over it, and the
#     eight-sided lantern on the roof; Community's lantern is taller, with a dome and a finial;
#   - the west link: an arched door at its foot on both sides, the three-part windows joined by cream panels,
#     a cream panelled frieze under its own higher cornice, and the set-back cream joints with paired windows;
#     the low curved concrete walls of its ramps and the long flight of steps between white rails;
#   - Community's courtyard side: the chimney up its wall, the French windows with little iron balconies
#     and the two long sided dormers with louvres;
#   - the deck on brick piers with its dark patterned railing, brown umbrellas and metal stair, and the paved
#     court with its raised bed.
# From the plans: the bays, the living room's wing with its sun porch.
# From the lidar survey: the outline, every roof, the dormers, the deck, the east annex and the raised front garden.
# Estimates: Community Hall's south door (WSU's history says only that it has a central portico up a long
# flight of steps; this one is made like Duncan Dunn's, without a name), the east side, and the east link.
#
# usage: blender -b -P community_duncan_dunn_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Community/Duncan Dunn Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/community_duncan_dunn_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('brick', rgb(178, 114, 102)),
    'arch': ('trim', rgb(150, 86, 78)),           # the blind arches' brick, laid the other way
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
    'dark_rail': ('iron', rgb(44, 58, 54)),
    'canvas': ('siding', rgb(150, 92, 52)),       # the brown umbrellas
    'timber': ('wood', rgb(176, 122, 74)),
    'line': ('trim', rgb(120, 62, 56)),          # the grooves in the links' ground floor
    'name': ('trim', rgb(44, 42, 40)),
    'lawn': ('trim', rgb(126, 156, 74)),
    'soil': ('trim', rgb(96, 68, 52)),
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


def sash(side, s, z0, z1, w=1.1, fine=True, out=0.0, frame='cream'):
    """A white sash window: its frame, the small panes above and the big one below, and its sill."""
    a, b, mid, g = s - w / 2, s + w / 2, z0 + (z1 - z0) * 0.5, pane()
    face(side, a - 0.1, b + 0.1, z0 - 0.02, z1 + 0.08, frame, out + 0.03)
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


def bays(side, places, fine=True, low=True, floors=(1, 2, 3), arches=True, base='cream'):
    """Windows on every floor over each place along a side; `low` adds the ground floor's where they show."""
    for s in places:
        c = side.at(s, 0.6)
        g = ground(c.x, c.y)
        if low and g < 1.6:
            sash(side, s, max(0.95, g + 0.35), 2.72, 1.1, False, frame=base)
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
west = n[0].L                                     # its bays and spouts as the west photo spaces them, from the north
bays(n[0], [west * (0.113 + 0.1093 * k) for k in range(8)], base='pipe')
face(n[0], 0, west, -1.2, 0.55, 'stone', 0.03)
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
for side, places, mat in ((FRONT, (0.35, FRONT.L - 0.35), 'pipe'), (n[0], (west * 0.068, west * 0.82), 'pipe'), (n[10], (0.5, n[10].L - 0.4), 'rail')):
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
south = c[0].L
bays(c[0], [south * (0.143 + 0.1428 * k) for k in range(6)], base='pipe')
face(c[0], 0, south, -1.2, 0.55, 'stone', 0.03)
bays(c[1], even(c[1], 3))
bays(c[2], even(c[2], 3), low=False, fine=False)
bays(c[4], even(c[4], 3), low=False, fine=False)
bays(c[5], even(c[5], 3))
bays(c[6], even(c[6], 7), fine=False)
COURT = c[7]                                      # looks north over the court; along it from the east
STACK = COURT.L - 21.7                            # the chimney's place on it, from the survey
for m in (-9.1, -6.7, -4.3, -1.9, 1.9, 4.3, 6.7, 9.1):
    s, french = STACK + m, abs(m) < 5
    bays(COURT, [s], floors=(2, 3) if french else (1, 2, 3))
    if french:                                    # tall French windows with a little iron balcony
        face(COURT, s - 0.75, s + 0.75, F1 + 0.05, F1 + 2.3, 'cream', 0.03)
        for k in (-0.34, 0.34):
            face(COURT, s + k - 0.28, s + k + 0.28, F1 + 0.2, F1 + 2.2, pane(), 0.05)
        blind_arch(COURT, s, F1 + 2.42, True)
        rail = [COURT.at(s - 0.85, 0.02), COURT.at(s - 0.85, 0.4), COURT.at(s + 0.85, 0.4), COURT.at(s + 0.85, 0.02)]
        fence(rail, F1, 0.95, 'dark_rail', step=0.6)
box(COURT, STACK - 0.75, STACK + 0.75, 0, 0.55, -0.6, F2 - 0.4, 'wall', skip='BKT')
box(COURT, STACK - 0.6, STACK + 0.6, 0, 0.42, F2 - 0.4, 15.0, 'wall', skip='BK')
box(COURT, STACK - 0.6, STACK + 0.6, -1.2, 0, EAVE, 15.0, 'wall', skip='BT')
box(COURT, STACK - 0.68, STACK + 0.68, -1.28, 0.5, 15.0, 15.25, 'stone')
SFRONT = c[3]
SMID = SFRONT.L / 2 + 0.3
for m in (-8.6, -5.75, -2.9, 2.9, 5.75, 8.6):
    bays(SFRONT, [SMID + m], low=False)
for m in (-0.62, 0.62):
    sash(SFRONT, SMID + m, F3 + 0.42, F3 + 1.75, 1.0)
for side, places, mat in ((SFRONT, (0.35, SFRONT.L - 0.35), 'pipe'), (c[0], (south * 0.072, south * 0.935), 'rail'), (c[6], (0.5, c[6].L - 0.5), 'rail')):
    for s in places:
        spout(side, s, mat)
hip(-20.6, -10.8, -28.95, -10.3, 2.6, False)
hip(11.5, 21.9, -28.95, -10.3, 2.75, False)
hip(-15.7, 16.7, -19.2, -10.3, 2.4, True, ends=(False, False))


def dormer(side, s0, s1, back, z0, z1, deep):
    """A long low dormer: boarded cream walls, a louvre at each end and a nearly flat grey roof."""
    front = side.part(s0, s1, -back)
    face(front, 0, front.L, z0, z1, 'cream')
    for k in (0.75, front.L - 0.75):
        face(front, k - 0.5, k + 0.5, z1 - 1.0, z1 - 0.25, 'shade', 0.03)
        for h in range(3):
            face(front, k - 0.46, k + 0.46, z1 - 0.94 + h * 0.23, z1 - 0.85 + h * 0.23, 'pipe', 0.04)
    a, b, c_, d = front.at(0), front.at(front.L), front.at(front.L, -deep), front.at(0, -deep)
    poly([(*a, z0), (*a, z1), (*d, z1 + 0.25), (*d, z0)], 'cream')
    poly([(*b, z1), (*b, z0), (*c_, z0), (*c_, z1 + 0.25)], 'cream')
    p = [front.at(-0.25, 0.3), front.at(front.L + 0.25, 0.3), front.at(front.L + 0.25, -deep), front.at(-0.25, -deep)]
    poly([(*p[0], z1 + 0.12), (*p[1], z1 + 0.12), (*p[2], z1 + 0.37), (*p[3], z1 + 0.37)], 'roof')
    face(Side(p[0], p[1]), 0, front.L + 0.5, z1 - 0.06, z1 + 0.12, 'cream')
    quad((*p[1], z1 - 0.06), (*p[0], z1 - 0.06), (*a, z1 - 0.06), (*b, z1 - 0.06), 'shade')
    for q0, q1 in ((p[1], p[2]), (p[3], p[0])):
        h0, h1 = (0, 0.25) if q0 is p[1] else (0.25, 0)
        quad((*q0, z1 - 0.06 + h0), (*q1, z1 - 0.06 + h1), (*q1, z1 + 0.12 + h1), (*q0, z1 + 0.12 + h0), 'cream')


for m0, m1 in ((-10.4, -2.4), (3.0, 11.2)):       # Community's two, over the court
    dormer(COURT, STACK + m0, STACK + m1, 0.75, EAVE, 14.25, 3.5)


def cupola(x, y, z, h, dome=False):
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
    if dome:
        for (r0, z0), (r1, z1) in zip(((0.98, 0.95), (0.8, 1.35), (0.45, 1.72)), ((0.8, 1.35), (0.45, 1.72), (0.09, 1.86))):
            tube(p, r0, z + h + z0, z + h + z1, 'cream', n=8, r1=r1, turn=math.pi / 8, top=False)
        tube(p, 0.09, z + h + 1.86, z + h + 2.2, 'cream', n=5, r1=0.05)
        tube(p, 0.03, z + h + 2.2, z + h + 3.0, 'cream', n=4, r1=0.01)
    else:
        tube(p, 0.98, z + 0.95 + h, z + 1.55 + h, 'cream', n=8, r1=0.1, turn=math.pi / 8)


cupola(1.2, 21.7, EAVE + 2.3, 1.3)
cupola(1.6, -14.9, EAVE + 2.15, 1.7, dome=True)
for x, y, dx, dy in ((-6.5, -17.0, 0, -1), (6.8, -17.0, 0, -1), (19.4, -17, 1, 0), (-19.7, -16.6, -1, 0), (-7, 23.8, 0, 1), (8, 23.8, 0, 1)):
    e = Side(P(x + dy * 0.7 * -1, y + dx * -0.7), P(x + dy * 0.7, y + dx * 0.7))      # small louvred gables
    if e.n.dot(Vector((dx, dy))) < 0:
        e = e.flip()
    z = EAVE + 1.0
    if y < 0:                                     # Community's are half-round
        rim = [e.at(e.L / 2 - math.cos(k * math.pi / 5) * 0.95) for k in range(6)]
        up = [z + 0.3 + math.sin(k * math.pi / 5) * 0.62 for k in range(6)]
        poly([(*p, h) for p, h in zip(rim[::-1], up[::-1])], 'cream')
        for k in range(5):
            back = [q - e.n * 1.9 for q in (rim[k], rim[k + 1])]
            quad((*rim[k], up[k]), (*rim[k + 1], up[k + 1]), (*back[1], up[k + 1]), (*back[0], up[k]), 'roof')
        continue
    apex = e.at(e.L / 2)
    behind = e.at(e.L / 2, -1.9)
    poly([(*e.a, z), (*e.b, z), (*apex, z + 0.75)], 'shade')
    poly([(*e.b, z), (*e.at(e.L, -1.6), z), (*behind, z + 0.75), (*apex, z + 0.75)], 'roof')
    poly([(*e.at(0, -1.6), z), (*e.a, z), (*apex, z + 0.75), (*behind, z + 0.75)], 'roof')

for x in (-6.5, 10.0):                            # Duncan Dunn's two boarded gables over the court
    e = S(x - 1.5, 17.2, x + 1.5, 17.2)
    apex, z0, z1, z2 = e.at(1.5), EAVE + 0.1, 13.1, 14.0
    poly([(*e.a, z0), (*e.b, z0), (*e.b, z1), (*apex, z2), (*e.a, z1)], 'cream')
    face(e, 1.1, 1.9, 12.75, 13.35, 'shade', 0.03)
    for a, b in ((e.b, e.at(e.L, -3.0)), (e.at(0, -3.0), e.a)):
        quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'cream')
    lip, far = 0.25, -4.0
    for s, sign in ((-0.25, 1), (3.25, -1)):
        q = [(*e.at(s, lip), z1 - 0.09), (*e.at(1.5, lip), z2 + 0.08), (*e.at(1.5, far), z2 + 0.08), (*e.at(s, far), z1 - 0.09)]
        poly(q[::-1] if sign < 0 else q, 'roof')


def slope(a, b, za, zb, low, high, mat):
    """A thin sloping strip between two points, from `low` to `high` over the line, seen from both sides."""
    t = (b - a).normalized()
    w = Vector((t.y, -t.x)) * 0.02
    quad((*(a + w), za + low), (*(b + w), zb + low), (*(b + w), zb + high), (*(a + w), za + high), mat)
    quad((*(b - w), zb + low), (*(a - w), za + low), (*(a - w), za + high), (*(b - w), zb + high), mat)


# ---- the links between them ------------------------------------------------------------------------------


def joint(x0, x1, y0, y1):
    """A set-back joint in cream panels, a pair of windows to a floor, on its two open sides."""
    for e in (S(x0, y1, x0, y0), S(x1, y0, x1, y1)):
        holed(e, ZB, EAVE - 0.1, [], 'cream', step=9, lifts=False)
        m = e.L / 2
        for z in (3.1, 3.75, 6.0, 6.75, 9.05, 9.75):
            face(e, 0, e.L, z, z + 0.07, 'shade', 0.02)
        for z0, z1, pair in ((0.9, 2.72, True), (F1 + 0.6, F1 + 2.2, True), (F2 + 0.6, F2 + 2.05, True), (F3 + 0.42, F3 + 1.75, False)):
            if ground(*e.at(m)) < z0:
                for k in (-0.55, 0.55) if pair else (0,):
                    sash(e, m + k, z0, z1, 0.88 if pair else 1.1, False, frame='pipe' if z0 < 1 and x0 < 0 else 'cream')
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
        for k in range(1, round(e.L / 0.8)):      # its boards' battens
            s = k * e.L / round(e.L / 0.8)
            face(e, s - 0.04, s + 0.04, 12.25, top - 0.4, 'shade', 0.045)
        for k in range(5):                        # the grooves in the brick at its foot
            face(e, 0, e.L, 0.75 + k * 0.45, 0.81 + k * 0.45, 'line', 0.015)
        out.append(e)
    cornices(ring, attic=8.95, top=top)
    hip(x0, x1, y0, y1, rise, (x1 - x0) > (y1 - y0), z=top)
    return out


WEST = link(-22.3, -8.1, -7.7, 2.5, 13.5, 1.9)
EAST = link(11.5, 19.1, -7.7, 2.5, 12.6, 1.2)
for e in (WEST[0], WEST[2], EAST[0], EAST[2]):
    m, part = e.L / 2, e.L * 0.29
    bays(e, [m - part, m + part], arches=False, base='pipe' if e is WEST[0] else 'cream')
    face(e, m - 1.8, m + 1.8, F1 + 0.32, F2 + 2.4, 'stone', 0.02)                     # floors one and two in one stone frame
    face(e, m - 1.62, m + 1.62, F1 + 0.42, F2 + 2.26, 'cream', 0.03)
    for s in (-0.54, 0.54):
        face(e, m + s - 0.03, m + s + 0.03, F1 + 2.35, F2 + 0.45, 'shade', 0.04)
    face(e, m - 1.62, m + 1.62, F3 + 0.2, F3 + 1.9, 'cream', 0.02)
    for z0, z1 in ((F1 + 0.6, F1 + 2.2), (F2 + 0.6, F2 + 2.05), (F3 + 0.42, F3 + 1.75)):
        for k, w in ((-1.12, 0.74), (0, 1.16), (1.12, 0.74)):
            sash(e, m + k, z0, z1, w, True, 0.02)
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
    face(e, m - 0.12, m + 0.12, z + 2.86, z + 3.2, 'stone', 0.1)                      # its keystone
    for h in (0.5, 0.85, 1.2):                    # the doors' small panes
        for k in (-0.58, 0.58):
            face(e, m + k - 0.42, m + k + 0.42, z + h, z + h + 0.03, 'cream', 0.11)
    for k in (-0.6, 0.0, 0.6):                    # and the fanlight's bars
        face(e, m + k - 0.02, m + k + 0.02, z + 1.56, z + (2.55 if k == 0 else 2.4), 'cream', 0.11)
    c = e.at(m, 0.35)
    tube(c, 0.1, z + 2.05, z + 2.35, 'light', n=6)
    tube(c, 0.13, z + 2.35, z + 2.42, 'pipe', n=6)
    tube(c, 0.015, z + 2.42, z + 2.6, 'pipe', n=4, top=False)


g = max(ground(*WEST[0].at(WEST[0].L / 2 + m, o)) for m in (-3, 0, 3) for o in (0.5, 2.0, 3.2)) + 0.2
archway(WEST[0], WEST[0].L / 2, g + 0.35)
archway(WEST[2], WEST[2].L / 2, 0.15)
box(WEST[0], WEST[0].L / 2 - 2.2, WEST[0].L / 2 + 2.2, 0, 1.6, g - 1.2, g + 0.33, 'concrete', skip='BK')

# The two ramps' low walls curve out from the building either side of a long flight of steps (from the photos;
# where they stand and how high is the lidar survey's).
DOOR = WEST[0].at(WEST[0].L / 2)


def low_wall(points, top0, top1, thick=0.3):
    """A concrete wall along a curve, its level top falling from `top0` to `top1`."""
    pts = [V(p) for p in points]
    n_ = len(pts) - 1
    along = [(pts[min(i + 1, n_)] - pts[max(i - 1, 0)]).normalized() for i in range(n_ + 1)]
    outer = [p + Vector((t.y, -t.x)) * thick for p, t in zip(pts, along)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        h0, h1 = top0 + (top1 - top0) * i / n_, top0 + (top1 - top0) * (i + 1) / n_
        lo = min(ground(*a), ground(*b)) - 1.0
        quad((*outer[i], lo), (*outer[i + 1], lo), (*outer[i + 1], h1), (*outer[i], h0), 'concrete')
        quad((*b, lo), (*a, lo), (*a, h0), (*b, h1), 'concrete')
        quad((*outer[i], h0), (*outer[i + 1], h1), (*b, h1), (*a, h0), 'concrete')
    for p, o, h in ((pts[0], outer[0], top0), (pts[-1], outer[-1], top1)):
        ends = (p, o) if p is pts[0] else (o, p)
        quad((*ends[0], ground(*p) - 1.0), (*ends[1], ground(*p) - 1.0), (*ends[1], h), (*ends[0], h), 'concrete')


V = lambda p: Vector(p)
low_wall([(-29.0, DOOR.y + 1.75), (-28.7, 2.8), (-27.9, 5.4), (-26.4, 8.0)][::-1], 0.95, 1.05)
low_wall([(-29.0, DOOR.y - 1.75), (-28.9, -5.6), (-28.3, -8.4), (-27.3, -11.0), (-25.9, -13.6)], 1.05, 0.7)
climb = Side(V((-36.8, DOOR.y + 1.5)), V((-36.8, DOOR.y - 1.5)))                      # the foot of the steps, looking west
foot, head, STEPS = ground(-36.8, DOOR.y) + 0.02, 0.22, 8


def tread(k):
    """How high step `k` is: an even climb, but never under the lawn."""
    lawn = max(ground(*climb.at(s, -0.95 * (k + d))) for s in (0, 1.5, 3) for d in (0, 1))
    return min(head, max(foot + (head - foot) * (k + 1) / STEPS, lawn + 0.08))


for k in range(STEPS):
    box(climb, 0, 3.0, -7.8, -0.95 * k, foot - 0.6, tread(k), 'concrete', skip='BK')
for s in (-0.35, 3.0):                            # the sloping cheeks, and two white rails on each side
    a, b = climb.at(s, 0.2), climb.at(s, -7.8)
    A, B = climb.at(s + 0.35, 0.2), climb.at(s + 0.35, -7.8)
    z0, z1 = foot + 0.12, head + 0.25
    quad((*a, z0), (*A, z0), (*B, z1), (*b, z1), 'concrete')
    quad((*b, foot - 0.6), (*a, foot - 0.6), (*a, z0), (*b, z1), 'concrete')
    quad((*A, foot - 0.6), (*B, foot - 0.6), (*B, z1), (*A, z0), 'concrete')
    quad((*a, foot - 0.6), (*A, foot - 0.6), (*A, z0), (*a, z0), 'concrete')
for s in (0.1, 2.9):
    a, b = climb.at(s, -0.1), climb.at(s, -7.8)
    for h in (0.98, 0.2):
        slope(a, b, foot, head, h - 0.03, h + 0.04, 'rail')
    for k in range(9):
        p, z = a.lerp(b, k / 8), foot + (head - foot) * k / 8
        tube(p, 0.03, z - 0.4, z + 0.98, 'rail', n=4, top=False)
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
    face(e, 0, e.L, 3.4, 3.75, 'concrete')
    fence([e.at(0.05, -0.1), e.at(e.L - 0.05, -0.1)], 3.75, 1.05, 'dark_rail', step=0.8)
for x, y in ((-4.1, 2.2), (-1.0, 2.2), (2.1, 2.2), (5.2, 2.2), (8.2, 2.2), (8.2, 7.4), (8.2, 12.2)):
    e = S(x - 0.32, y, x + 0.32, y)
    box(e, 0, e.L, -0.32, 0.32, 0.55, 3.4, 'wall', skip='TB')
    box(e, -0.06, e.L + 0.06, -0.38, 0.38, -0.8, 0.55, 'concrete', skip='B')
liv = n[5]                                        # the living room's glass doors on to it
for m in (2.2, 4.9, 7.6):
    face(liv, m - 0.9, m + 0.9, 3.75, 6.2, 'cream', 0.03)
    for h in (-0.42, 0.42):
        face(liv, m + h - 0.34, m + h + 0.34, 3.95, 6.05, pane(), 0.05)
for k in range(10):                               # the steps from the deck down to the court
    e = S(-7.4, 5.4 - 0.33 * k, -4.4, 5.4 - 0.33 * k)
    z = 3.75 - 0.36 * (k + 1)
    box(e, 1.2, e.L, 0, 0.36, z - 0.08, z, 'pipe', skip='')
landing = S(-6.2, 7.5, -4.4, 7.5)
box(landing, 0, 1.8, 0, 2.1, 3.55, 3.75, 'pipe', skip='')
for x in (-6.2, -4.4):                            # the metal stair's strings and rails
    a, b = P(x, 5.4), P(x, 2.1)
    for low, high in ((-0.12, 0.14), (0.5, 0.55), (0.98, 1.03)):
        slope(a, b, 3.6, 0.0, low, high, 'dark_rail')
    for k in range(6):
        p = a.lerp(b, k / 5)
        tube(p, 0.025, 3.6 - 0.72 * k, 4.6 - 0.72 * k, 'dark_rail', n=4, top=False)
for x, y in ((-1.6, 4.4), (2.6, 5.0), (6.6, 4.2), (7.0, 11.0)):                       # brown umbrellas and round tables
    p = P(x, y)
    tube(p, 0.62, 4.42, 4.5, 'timber', n=8)
    tube(p, 0.05, 3.75, 6.1, 'pipe', n=4, top=False)
    tube(p, 1.35, 5.75, 6.25, 'canvas', n=8, r1=0.06)
    tube(p, 1.35, 5.62, 5.75, 'canvas', n=8, top=False)
    for k in range(4):
        q = p + Vector((math.cos(k * math.pi / 2 + 0.6), math.sin(k * math.pi / 2 + 0.6))) * 1.05
        tube(q, 0.22, 3.75, 4.2, 'timber', n=5)
bed = COURT.part(COURT.L - 31.2, COURT.L - 13.0)   # the raised bed along Community's wall, behind a concrete wall
box(bed, 0, bed.L, 1.9, 2.2, -0.8, 0.95, 'concrete', skip='BK')
box(bed, bed.L, bed.L + 0.3, 0, 2.2, -0.8, 0.95, 'concrete', skip='B')
box(bed, -0.3, 0, 0, 2.2, -0.8, 0.95, 'concrete', skip='B')
spread(rect(bed, 0, bed.L, 0, 1.9), 0.85, 'soil')
for k in range(5):
    shrub(bed.at(1.4 + k * (bed.L - 2.8) / 4, 1.15), 0.6, 0.85, 0.7 + 0.25 * (k % 3), 'leaf', k)

finish('community_duncan_dunn_hall', MATS, os.path.abspath(__file__), high=9.0)
