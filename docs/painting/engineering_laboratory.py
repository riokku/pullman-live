# Builds the Engineering Laboratory (WSU, 1947) for Pullman Live (decision 0224): its true shape, painted in the
# storybook style.
#
# Two long gabled brick wings side by side on the slope above College Avenue, the uphill one a little higher,
# with a flat-roofed range filling the space between. Its place comes from OpenStreetMap's outline, the ground
# from the lidar survey, the roofs from the aerial view, and its look from two photos: the back in 2007
# (Wikimedia Commons, "Old engineering labs") and the street side when it was new (WSU Libraries, 1947):
#   - gables with a square raised top, and on each a round brick arch over a wide many-paned window with a
#     narrow one either side, the same again below, and panels of patterned brick between;
#   - long walls of brick piers with a tall steel window between each pair on both floors, on a concrete base
#     that grows as the ground falls;
#   - at the back, a roll-up door in a pale frame on the lower wing and a loading dock on the upper one;
#   - green shingle roofs with pale copings, and a white roof between them.
#
# Estimates, not seen in a photo: the upper wing's east side, which is drawn like the west side.
#
# usage: blender -b --python-exit-code 1 -P engineering_laboratory.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Engineering Laboratory" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/engineering_laboratory.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit  # noqa: E402
from engineering_kit import Block, coping  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('engineering_laboratory', GROUND, (501.21, 146.41), {
    'brick': ('brick', (0.4, 0.135, 0.095)),
    'panel': ('brick', (0.29, 0.1, 0.08)),
    'arch': ('trim', (0.46, 0.17, 0.11)),
    'cream': ('trim', (0.9, 0.82, 0.62)),
    'cap': ('trim', (0.86, 0.83, 0.74)),
    'concrete': ('stone', (0.5, 0.48, 0.44)),
    'shingle': ('shingle', (0.2, 0.31, 0.29)),
    'white': ('flat_roof', (0.9, 0.89, 0.85)),
    'door': ('trim', (0.36, 0.44, 0.5)),
    'unit': ('trim', (0.62, 0.63, 0.61)),
    'glass': ('glass', (0.06, 0.2, 0.2)),
    'glass_dark': ('glass', (0.03, 0.12, 0.125)),
}, seed=47, high=10.0, low=0.75)
B = Block(K, (492.1, 108.8), 3.15)      # the lower wing's north-west corner
LONG = 68.0
WINGS = ((0.0, 11.5, 10.9), (19.1, 30.8, 13.6))     # each wing's two sides and its eaves
RISE = 3.3
UP, DOWN = 3.15, 7.55                   # how far below the eaves the two floors' window sills are


def steel(side, c, w, h, tall, cols, rows=3):
    if h + 0.4 > K.ground(*side.at(c)):
        side.window(c - w / 2, c + w / 2, h, h + tall, cols=cols, rows=rows, frame='cream', sill='panel', bar=0.06, trim=0.09)


def gable(u0, u1, v, face, eave):
    """An end wall: shoulders, a coped slope each side and a square raised top, with the arch and its windows."""
    s = B.side((u0, v), (u1, v), face)
    L, m = s.L, s.L / 2
    peak = eave + RISE + 0.9
    line = [(0, eave + 0.35), (0.7, eave + 0.35), (m - 2.4, eave + RISE * 0.62 + 0.5), (m - 2.4, peak), (m + 2.4, peak),
            (m + 2.4, eave + RISE * 0.62 + 0.5), (L - 0.7, eave + 0.35), (L, eave + 0.35)]
    s.wall(None, eave, 'brick')
    s.quad(0, 0.7, eave, eave + 0.35, 0, 'brick')
    s.quad(L - 0.7, L, eave, eave + 0.35, 0, 'brick')
    for a, b in zip(line[1:-1], line[2:]):
        if b[0] > a[0]:
            for off, sign in ((0, 1), (-0.45, -1)):
                K.poly([(*s.at(a[0], off), eave - (0 if sign > 0 else 0.1)), (*s.at(b[0], off), eave - (0 if sign > 0 else 0.1)),
                        (*s.at(b[0], off), b[1]), (*s.at(a[0], off), a[1])], 'brick', (s.n.x * sign, s.n.y * sign, 0))
        else:
            continue
    for x, d in ((m - 2.4, -1), (m + 2.4, 1)):      # the raised top's two cheeks
        K.poly([(*s.at(x, 0), eave + RISE * 0.62 + 0.4), (*s.at(x, -0.45), eave + RISE * 0.62 + 0.4), (*s.at(x, -0.45), peak), (*s.at(x, 0), peak)],
               'brick', (s.t.x * d, s.t.y * d, 0))
    for a, b in ((line[0], line[1]), (line[1], line[2]), (line[3], line[4]), (line[5], line[6]), (line[6], line[7])):
        p, q = [(*s.at(x, o), h + 0.14) for x, h in (a, b) for o in (0.1,)]
        P, Q = [(*s.at(x, o), h + 0.14) for x, h in (a, b) for o in (-0.55,)]
        K.up([p, q, Q, P], 'cap')
        for y, z, sign in ((p, q, 1), (P, Q, -1)):
            K.poly([y, z, (*z[:2], z[2] - 0.26), (*y[:2], y[2] - 0.26)], 'cap', (s.n.x * sign, s.n.y * sign, 0))
    # The arch: a ring of brick on two flat piers, its head filled with patterned brick.
    foot = max(K.ground(*s.at(m)), eave - 9.6)
    r0, r1, spring = 2.05, 2.5, eave - 0.45
    ring = [(math.cos(math.pi * i / 10), math.sin(math.pi * i / 10)) for i in range(11)]
    K.poly([(*s.at(m + r0 * c, 0.04), spring + r0 * n) for c, n in ring], 'panel', (s.n.x, s.n.y, 0))
    for (c0, n0), (c1, n1) in zip(ring, ring[1:]):
        K.poly([(*s.at(m + r * c, 0.1), spring + r * n) for r, c, n in ((r0, c0, n0), (r1, c0, n0), (r1, c1, n1), (r0, c1, n1))], 'arch', (s.n.x, s.n.y, 0))
    for d in (-1, 1):
        a, b = sorted((m + d * r0, m + d * r1))
        s.quad(a, b, foot - 0.3, spring, 0.1, 'arch')
        for sill in (UP, DOWN):
            steel(s, m + d * 4.0, 1.05, eave - sill, 2.35, 2, 4)
        s.quad(m + d * 4.0 - 0.6, m + d * 4.0 + 0.6, eave - UP - 1.6, eave - UP - 0.35, 0.04, 'panel')
    steel(s, m, 3.7, eave - UP, 2.5, 6, 4)
    if face == 's':                     # at the back a door stands here instead
        steel(s, m, 3.7, eave - DOWN, 2.4, 6, 4)
    s.quad(m - 1.95, m + 1.95, eave - DOWN + 2.55, eave - UP - 0.35, 0.04, 'panel')
    return s, m


def long_wall(side, eave, bays=15, below=True, first=0):
    """Brick piers with a tall window between each pair on both floors."""
    side.wall(None, eave, 'brick')
    bay = side.L / bays
    for i in range(bays + 1):
        s = min(max(i * bay, 0.35), side.L - 0.35)
        side.band(eave - 8.0, eave - 0.45, 0.2, 'brick', s - 0.35, s + 0.35)
    side.band(eave - 0.4, eave - 0.02, 0.42, 'cream')
    for i in range(first, bays):
        c = (i + 0.5) * bay
        steel(side, c, 2.5, eave - UP, 2.35, 3)
        if below:
            steel(side, c, 2.5, eave - DOWN, 2.35, 3)


for n, (u0, u1, eave) in enumerate(WINGS):
    m = (u0 + u1) / 2
    for u, f in ((u0, 'w'), (u1, 'e')):
        s = B.side((u, 0), (u, LONG), f)
        if (n, f) in ((0, 'e'), (1, 'w')):          # the inner walls only show at the back yard and above the range
            s.wall(None, eave, 'brick')
            s.band(eave - 0.4, eave - 0.02, 0.42, 'cream')
            for i in range(2):
                for sill in (UP, DOWN):
                    steel(s, 2.4 + 4.0 * i, 2.7, eave - sill, 2.35, 4)
                s.quad(1.1 + 4.0 * i, 3.7 + 4.0 * i, eave - DOWN + 2.5, eave - UP - 0.35, 0.04, 'panel')
        else:
            long_wall(s, eave)
        a, b = B.at(u, 0.3), B.at(u, LONG - 0.3)
        o = 0.45 if f == 'e' else -0.45
        lo = eave - 0.45 * RISE / (m - u0)
        K.up([(*B.at(u + o, 0.3), lo), (*B.at(u + o, LONG - 0.3), lo), (*B.at(m, LONG - 0.3), eave + RISE), (*B.at(m, 0.3), eave + RISE)], 'shingle')
    K.ridge((*B.at(m, 0.4), eave + RISE), (*B.at(m, LONG - 0.4), eave + RISE), 'cap', w=0.3)
    # The concrete base under the street end and the long side, where the ground falls away.
    st, c = gable(u0, u1, LONG, 's', eave)
    st.wall(None, eave - 8.15, 'concrete', out=0.08)
    back, c = gable(u0, u1, 0, 'n', eave)
    g = max(K.ground(*back.at(c + d)) for d in (-1.7, 1.7)) + (0.15 if n == 0 else 1.2)
    top = eave - UP - 1.0
    back.quad(c - 1.95, c + 1.95, g, top, 0.12, 'cream')
    back.window(c - 1.7, c + 1.7, top - 0.75, top - 0.2, cols=6, frame='cream', trim=0.02)
    if n == 0:                                      # the roll-up door and the small door beside it
        for i in range(9):
            h = g + (top - 1.2 - g) * i / 9
            back.quad(c - 1.7, c + 0.75, h, h + (top - 1.2 - g) / 9 - 0.05, 0.17, 'door')
        back.quad(c + 0.85, c + 1.7, g, top - 1.2, 0.17, 'door')
    else:                                           # pale double doors onto a concrete dock with steps
        for d in (-1, 1):
            back.quad(c + d * 0.85 - 0.75, c + d * 0.85 + 0.75, g, top - 1.0, 0.17, 'cap')
            back.quad(c + d * 0.85 - 0.45, c + d * 0.85 + 0.45, g + 1.1, top - 1.3, 0.2, 'glass_dark')
        K.box([back.at(c - 5.2, 0.05), back.at(c + 3.6, 0.05), back.at(c + 3.6, 3.0), back.at(c - 5.2, 3.0)], None, g, 'concrete')
west = B.side((0, 0), (0, LONG), 'w')
west.wall(None, WINGS[0][2] - 8.15, 'concrete', out=0.08, s0=20.0)

# ---- the little brick room on the long side -------------------------------------------------------
A0, A1, ROOM = 40.6, 45.9, 6.4
for a, b, f in (((-2.4, A0), (0, A0), 'n'), ((-2.4, A1), (0, A1), 's'), ((-2.4, A0), (-2.4, A1), 'w')):
    s = B.side(a, b, f)
    s.wall(None, ROOM, 'brick')
    s.band(ROOM - 0.25, ROOM, 0.3, 'cream')
    if f == 's':
        s.window(0.8, 1.5, ROOM - 1.4, ROOM - 0.6, frame='cream', glass='glass_dark')
eave = [(*B.at(u, v), ROOM) for u, v in ((-2.7, A0 - 0.3), (-2.7, A1 + 0.3), (0, A1 + 0.3), (0, A0 - 0.3))]
r0, r1 = (*B.at(0, A0 + 1.6), ROOM + 1.3), (*B.at(0, A1 - 1.6), ROOM + 1.3)
K.up([eave[0], eave[1], r1, r0], 'shingle')
K.up([eave[1], eave[2], r1], 'shingle')
K.up([eave[3], eave[0], r0], 'shingle')

# ---- the range between the wings --------------------------------------------------------------------
U0, U1, V0, V1, TOP = 11.5, 19.1, 8.8, 64.6, 10.5
B.rect_roof(U0, U1, V0, V1, TOP, 'white')
n = B.side((U0, V0), (U1, V0), 'n')
n.wall(None, TOP + 0.4, 'brick')
coping(n, TOP + 0.4, 'cap')
for c in (2.0, 5.6):
    steel(n, c, 2.2, TOP - 2.8, 2.1, 3)
s = B.side((U0, V1), (U1, V1), 's')
s.wall(None, TOP + 0.4, 'brick')
s.band(TOP - 0.5, TOP + 0.45, 0.35, 'cream')
g = K.ground(*s.at(2.6)) + 0.2
steel(s, 2.6, 1.8, max(TOP - 2.9, g + 3.2), 2.0, 3)
steel(s, 5.6, 2.0, TOP - 2.9, 2.0, 3)
steel(s, 5.6, 2.0, g + 0.9, 1.9, 3)
s.quad(1.7, 3.5, g, g + 2.75, 0.08, 'cream')
s.quad(2.0, 3.2, g + 1.0, g + 2.1, 0.12, 'glass')
s.quad(2.0, 3.2, g + 2.25, g + 2.6, 0.12, 'glass')
s.band(g - 0.8, g, 1.4, 'concrete', 1.2, 4.0)
for u, v, w in ((14.0, 13.6, 0.9), (13.4, 36.5, 0.8), (15.0, 45.0, 0.9), (14.0, 47.6, 1.4), (17.2, 55.5, 0.8), (15.0, 60.6, 0.9)):
    B.unit(u, v, w, w, TOP - 0.05, TOP + 0.75, 'unit')
for u, v, e in ((8.0, 46.0, 1.7), (3.6, 61.5, 1.7), (22.6, 57.0, 1.7), (3.2, 5.0, 1.7)):      # vents through the roofs
    w = WINGS[0] if u < 12 else WINGS[1]
    h = w[2] + RISE * (1 - abs(u - (w[0] + w[1]) / 2) / ((w[1] - w[0]) / 2))
    B.unit(u, v, 0.55, 0.55, h - 0.4, h + 0.7, 'unit')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
