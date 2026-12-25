# Builds McEachern Hall North or South for Pullman Live (decision 0243; Walker & McGough, 1971): two
# halls of cast concrete and red brick on the hillside, to their true shape from the lidar survey and
# matched to photos, WSU's floor plans and the aerial view.
#
# From photos (WSU Housing's of North's long side, and the atrium in a WSU booklet):
#   - North: a grid of pale concrete with wide dark-framed windows; under it a row of tall sloping
#     concrete buttresses, one at every room's wall; blank red brick ends between concrete edges, a
#     thick concrete beam under the brick and an open space below it; a concrete stair tower beside;
#     inside, galleries round a garden under a long glass roof.
# From the plans: North's twenty rooms along the downhill side on four floors, and twenty to twenty-two
#   along the uphill side on three; the stair tower and the lift; South's sixteen rooms on each of three
#   floors, all facing downhill, with open galleries and two outside stairs behind.
# From the lidar survey: every wall's place, the glass roof, the lift's box, the commons at North's
#   foot, and the concrete ribs that stick out between South's rooms.
# Estimates: South's details (no photo shows it; it is made like North), the commons' walls, windows
#   and doors, and North's uphill side.
#
# usage: blender -b -P mceachern_halls.py -- <ground.json> <out.blend> <out.glb> north|south
#   ground.json from node tools/landmark-footprint.mjs "McEachern North" --grid 2 --margin 24 --json (or South)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/mceachern_<north|south>.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

WHICH = ARGS[3]
NORTH = WHICH == 'north'
MATS = {
    'concrete': ('flat_roof', rgb(204, 212, 210)),
    'shade': ('flat_roof', rgb(162, 168, 166)),
    'under': ('flat_roof', rgb(128, 130, 128)),
    'brick': ('brick', rgb(186, 108, 88)),
    'frame': ('iron', rgb(56, 52, 48)),
    'glass': ('glass', rgb(84, 116, 138)),
    'curtain': ('glass', rgb(164, 176, 180)),
    'glass_dark': ('glass', rgb(44, 58, 70)),
    'skylight': ('glass', rgb(112, 134, 130)),
    'bar': ('iron', rgb(150, 156, 152)),
    'roof': ('flat_roof', rgb(244, 252, 248)),
    'grey_roof': ('flat_roof', rgb(132, 146, 158)),
    'door': ('trim', rgb(58, 54, 50)),
    'rail': ('iron', rgb(52, 50, 48)),
    'kit': ('iron', rgb(186, 188, 184)),
    'bin': ('iron', rgb(44, 78, 66)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random(1971)
A = math.radians(60 if NORTH else 37.7)           # its long side's direction
U, V = Vector((math.cos(A), math.sin(A))), Vector((-math.sin(A), math.cos(A)))
LOW = -7.0


def P(u, v):
    """A point in the hall's own directions: u along it to the north-east, v downhill to the north-west."""
    return U * u + V * v


def S(u0, v0, u1, v1):
    return Side(P(u0, v0), P(u1, v1))


def pane():
    r = RNG.random()
    return 'curtain' if r < 0.36 else 'glass_dark' if r < 0.62 else 'glass'


def grid(side, n, floors, storey, foot, top, skip=lambda k, f: False, blocks=True, doors=False):
    """A concrete grid of rooms: `n` bays, a wide three-light window in each on every floor."""
    w = side.L / n
    m, d = 0.27, -0.32                            # half the concrete between windows, and their depth
    rows = [(f + 0.56, f + 2.18) for f in floors]
    step = max(1, n // 6)
    marks = [foot] + [z for r in rows for z in r] + [top]
    for lo, hi in zip(marks[::2], marks[1::2]):   # the level bands
        for k in range(0, n, step):
            face(side, k * w, min(k + step, n) * w, lo, hi, 'concrete')
    for f, (z0, z1) in zip(floors, rows):
        for k in range(n + 1):                    # the uprights between
            face(side, max(k * w - m, 0), min(k * w + m, side.L), z0, z1, 'concrete')
            if blocks and 0 < k < n:
                box(side, k * w - 0.13, k * w + 0.13, 0, 0.1, z1 - 0.1, z1 + 0.3, 'shade', skip='KB')
        for k in range(n):
            a, b = k * w + m, (k + 1) * w - m
            if skip(k, f):
                face(side, a, b, z0, z1, 'concrete')
                continue
            z = z0
            if doors and f == floors[0]:          # a black door beside a tall curtain window
                z = f + 0.1
            opening(side, a, b, z0, z1, -d, 'shade', 'concrete')
            face(side, a, b, z0, z1, 'frame', d)
            one = pane()
            if doors and f == floors[0]:
                left = k % 2 == 0
                s0, s1 = (b - 0.95, b - 0.08) if left else (a + 0.08, a + 0.95)
                face(side, s0, s1, z0, z1 - 0.08, 'door', d + 0.02)
                g0, g1 = (a + 0.08, b - 1.05) if left else (a + 1.05, b - 0.08)
                face(side, g0, g1, z0 + 0.08, z1 - 0.08, one, d + 0.03)
                continue
            c = a + (b - a) * 0.5
            face(side, a + 0.08, c - 0.04, z0 + 0.08, z1 - 0.08, one, d + 0.03)
            face(side, c + 0.04, b - 0.08, z0 + 0.08, z1 - 0.08, one if RNG.random() < 0.6 else pane(), d + 0.03)


def end_wall(side, foot, top, beam=0.8):
    """A blank brick end between concrete edges, over a thick concrete beam."""
    holed(side, foot + beam, top - 0.35, [], 'brick', 0.5, side.L - 0.5)
    for s0, s1 in ((0, 0.5), (side.L - 0.5, side.L)):
        face(side, s0, s1, foot, top, 'concrete')
    face(side, 0.5, side.L - 0.5, foot, foot + beam, 'concrete')
    face(side, 0.5, side.L - 0.5, top - 0.35, top, 'concrete')


def rim(ring, top, roof):
    parapet([tuple(P(*p)) for p in ring], top, roof, 'concrete', 'shade', w=0.35, over=0.04, lip=0.3, roof_mat='roof')


def railing(side, z, h=1.05, step=1.6):
    """A thin dark railing with uprights, seen from both sides."""
    for f in (side, side.flip()):
        for dz in (0.35, 0.7, h):
            face(f, 0, f.L, z + dz - 0.025, z + dz + 0.025, 'rail', 0.01)
        n = max(1, round(f.L / step))
        for k in range(n + 1):
            s = min(max(f.L * k / n, 0.03), f.L - 0.03)
            face(f, s - 0.03, s + 0.03, z, z + h, 'rail', 0.012)


def upright(u, v, w, d, z0, z1, mat='concrete', skip='TB'):
    e = S(u - w / 2, v - d / 2, u + w / 2, v - d / 2)
    box(e, 0, w, -d, 0, z0, z1, mat, skip=skip)


if NORTH:
    U0, U1, U2 = -3.2, 52.2, 57.6                 # the south-west end, and the two wings' north-east ends
    N0, N1, S0, S1 = -1.2, 6.7, -6.4, -15.3       # the downhill wing's sides, then the uphill wing's
    ROOF, TOP, F2, STOREY, BASE = 16.4, 17.0, 5.45, 2.75, 4.9
    FOOT[0] = 0.0
    floors = [F2 + STOREY * k for k in range(4)]
    # The downhill side, on its row of sloping buttresses.
    front = S(U1, N1, U0, N1)
    grid(front, 20, floors, STOREY, BASE, TOP)
    back = 1.3
    wall = front.part(0, front.L, -back)
    holed(wall, LOW, BASE, [], 'concrete')
    for k in range(20):                           # the wall behind them, with a narrow band of glass on top
        s = front.L * k / 20
        face(wall, s + 0.4, s + front.L / 20 - 0.4, BASE - 0.75, BASE - 0.2, 'glass_dark', 0.02)
    a, b = front.at(0), front.at(front.L)
    c, d = front.at(front.L, -back), front.at(0, -back)
    quad((*d, BASE), (*c, BASE), (*b, BASE), (*a, BASE), 'under')
    for k in range(21):
        s = min(max(front.L * k / 20, 0.16), front.L - 0.16)
        knee = 2.15
        side_pts = [(-back, LOW), (1.9, LOW), (1.9, knee), (0.0, BASE), (-back, BASE)]
        for off, flip in ((-0.16, False), (0.16, True)):
            pts = [(*front.at(s + off, o), z) for o, z in side_pts]
            poly(pts if flip is False else pts[::-1], 'concrete')
        for (o0, z0), (o1, z1) in zip(side_pts[1:3], side_pts[2:4]):
            quad((*front.at(s - 0.16, o0), z0), (*front.at(s + 0.16, o0), z0), (*front.at(s + 0.16, o1), z1), (*front.at(s - 0.16, o1), z1), 'concrete')
        for off, sign in ((-0.17, 1), (0.17, -1)):   # the line cast across it
            p, q = front.at(s + off, 0.1), front.at(s + off, 1.9)
            pts = [(*p, knee - 0.03), (*q, knee - 0.03), (*q, knee + 0.03), (*p, knee + 0.03)]
            poly(pts if sign > 0 else pts[::-1], 'shade')
    # The uphill side: three floors over the bank, the last without its two south-west rooms.
    rear = S(U0, S1, U2, S1)
    grid(rear, 22, floors[1:], STOREY, LOW, TOP, skip=lambda k, f: k < 2 and f < floors[3] - 0.1)
    # The ends: blank brick over a beam, with the open space for the bins under the north-east one.
    ne = S(U1, N0, U1, N1)
    end_wall(ne, BASE, TOP)
    under = S(U1 - 6.0, N0, U1 - 6.0, N1 - back)
    face(under, 0, under.L, LOW, BASE, 'under')
    quad((*P(U1, N0), BASE), (*P(U1 - 6, N0), BASE), (*P(U1 - 6, N1), BASE), (*P(U1, N1), BASE), 'under')
    side = S(U1, N0, U1 - 6.0, N0)
    face(side, 0, side.L, LOW, BASE, 'under')
    cut_wall = S(U1 - 6.0, N1 - back, U1, N1 - back)
    face(cut_wall, 0, cut_wall.L, LOW, BASE, 'under', 0.02)
    g = ground(*P(U1 - 2.5, 1.5))
    e = S(U1 - 3.6, 0.4, U1 - 1.8, 0.4)
    box(e, 0, e.L, -2.4, 0, g - 0.3, g + 1.35, 'bin', skip='B')
    end_wall(S(U0, N1, U0, N0), BASE, TOP)
    face(S(U0, N1, U0, N0), 0, N1 - N0, LOW, BASE, 'concrete')
    end_wall(S(U2, S1, U2, S0), BASE, TOP)
    face(S(U2, S1, U2, S0), 0, S0 - S1, LOW, BASE, 'concrete')
    end_wall(S(U0, S0, U0, S1), BASE, TOP)
    face(S(U0, S0, U0, S1), 0, S0 - S1, LOW, BASE, 'concrete')
    rim([(U0, N0), (U1, N0), (U1, N1), (U0, N1)], TOP, ROOF)
    rim([(U0, S1), (U2, S1), (U2, S0), (U0, S0)], TOP, ROOF)
    # The long glass roof between the wings, a low ridge with its bars.
    g0, g1, vm, eave, ridge = 0.3, U1 - 0.4, (N0 + S0) / 2, 16.75, 17.75
    for v, sign in ((N0, 1), (S0, -1)):
        lo0, lo1, hi0, hi1 = (*P(g0, v), eave), (*P(g1, v), eave), (*P(g0, vm), ridge), (*P(g1, vm), ridge)
        for k in range(6):
            t0, t1 = k / 6, (k + 1) / 6
            pts = [Vector(lo0).lerp(Vector(lo1), t0), Vector(lo0).lerp(Vector(lo1), t1), Vector(hi0).lerp(Vector(hi1), t1), Vector(hi0).lerp(Vector(hi1), t0)]
            poly(pts[::-1] if sign > 0 else pts, 'skylight')
        n = 34
        for k in range(n + 1):
            u = g0 + (g1 - g0) * k / n
            pts = [(*P(u - 0.05, v), eave + 0.03), (*P(u + 0.05, v), eave + 0.03), (*P(u + 0.05, vm), ridge + 0.03), (*P(u - 0.05, vm), ridge + 0.03)]
            poly(pts[::-1] if sign > 0 else pts, 'bar')
        curb = S(g1, v - 0.02 * sign, g0, v - 0.02 * sign) if sign > 0 else S(g0, v + 0.02, g1, v + 0.02)
        face(curb.flip(), 0, curb.L, ROOF - 0.1, eave, 'shade')
        face(curb, 0, curb.L, ROOF - 0.1, eave, 'shade', 0.03)
    for u, flip in ((g0, True), (g1, False)):
        pts = [(*P(u, S0), eave), (*P(u, N0), eave), (*P(u, vm), ridge)]
        poly(pts[::-1] if flip else pts, 'skylight')
    e = S(U1, S0, U1, N0)                         # the glazed gap beside the stair tower, and the other end
    holed(e, LOW, eave, [(4.0, 5.0, 5.6, 16.0)], 'concrete')
    glazing(e, 4.0, 5.0, 5.6, 16.0, 1, 5, 'frame', 'glass_dark', wall_mat='shade')
    e = S(U0, N0, U0, S0)
    holed(e, LOW, eave, [], 'concrete')
    quad((*P(U0, S0), ROOF), (*P(g0, S0), ROOF), (*P(g0, N0), ROOF), (*P(U0, N0), ROOF), 'roof')
    # The lift's box and the stair tower, both plain concrete.
    tower = [(U0 - 0.05, S0 - 0.1), (0.3, S0 - 0.1), (0.3, -1.6), (U0 - 0.05, -1.6)]
    for a, b in zip(tower, tower[1:] + tower[:1]):
        e = Side(P(*a), P(*b))
        face(e, 0, e.L, ROOF - 1.0, 19.4, 'concrete')
    rim(tower, 19.45, 19.2)
    stair = [(U1, S0 - 0.15), (U2 + 0.05, S0 - 0.15), (U2 + 0.05, -2.5), (U1, -2.5)]
    for k, (a, b) in enumerate(zip(stair, stair[1:] + stair[:1])):
        e = Side(P(*a), P(*b))
        if k == 1:                                # a tall slot of windows up its end
            holed(e, LOW, 19.5, [(1.5, 2.6, 4.4, 18.2)], 'concrete')
            glazing(e, 1.5, 2.6, 4.4, 18.2, 1, 6, 'frame', 'glass_dark', 0.3, 'shade')
        else:
            holed(e, LOW if k != 3 else ROOF - 0.5, 19.5, [], 'concrete')
        for z in (BASE, 8.0, 10.75, 13.5, 16.25):
            if k in (1, 2):
                face(e, 0, e.L, z - 0.03, z + 0.03, 'shade', 0.012)
    rim(stair, 19.5, 18.9)
    e = S(U2 - 1.0, -2.5, U2 - 2.1, -2.5)         # its door, at the foot of the slope
    gd = ground(*P(U2 - 1.5, -2.0))
    face(e, 0, e.L, gd, gd + 2.1, 'door', 0.03)
    for u, v in ((9.6, 1.4), (43.6, 1.4), (14.8, -9.6), (40.0, -10.0)):
        tube(P(u, v), 0.55, ROOF, ROOF + 0.45, 'kit', n=8)
        tube(P(u, v), 0.3, ROOF + 0.45, ROOF + 0.8, 'kit', n=8)
    # The commons at its foot: one floor of brick and glass under a deep concrete edge.
    ring = [(U0, -9.6), (U0, 0.4), (-7.6, 0.4), (-7.6, 9.6), (-17.8, 9.6), (-18.4, 7.9), (-22.8, 5.8), (-22.8, 1.6), (-27.9, -1.4), (-25.6, -5.6), (-20.4, -5.0), (-17.0, -9.6)]
    CT, CR, F = 12.4, 11.3, 6.0
    for k, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        e = Side(P(*a), P(*b))
        if k == 0:
            continue
        if k in (3, 5, 7, 10, 11, 9) and e.L > 3:
            n = max(1, round(e.L / 3.2))
            gmax = max(ground(*e.at(e.L * f, 0.5)) for f in (0.1, 0.5, 0.9))
            sill = max(F + 0.5, gmax + 0.5)
            holes = [(e.L * (j + 0.14) / n, e.L * (j + 0.86) / n, sill, CT - 1.8) for j in range(n)]
        elif k == 8:                              # the doors, on the plaza
            g8 = max(ground(*e.at(e.L * f, 0.5)) for f in (0.1, 0.5, 0.9))
            holes = [(0.5, e.L - 0.5, g8, CT - 1.7)]
        else:
            holes = []
        holed(e, LOW, CT - 1.4, holes, 'brick')
        for h in holes:
            if k == 8:
                glazing(e, h[0], h[1], h[2] + 2.3, h[3], 4, 1, 'frame', 'glass', 0.25, 'shade')
                glass_doors(e, h[0], h[1], h[2], 2.3, 2, 'frame', 0.25, 'shade')
            else:
                glazing(e, *h, 2, 1, 'frame', ['glass_dark', 'glass'], 0.2, 'shade', sill='concrete')
        face(e, 0, e.L, CT - 1.4, CT, 'concrete', 0.08)
        quad((*e.at(0), CT - 1.4), (*e.at(e.L), CT - 1.4), (*e.at(e.L, 0.08), CT - 1.4), (*e.at(0, 0.08), CT - 1.4), 'under')
        tops = [e.at(0, 0.08), e.at(e.L, 0.08), e.at(e.L, -0.3), e.at(0, -0.3)]
        quad(*[(*p, CT) for p in tops], 'concrete')
        face(e.flip(), 0, e.L, CR, CT, 'shade', 0.3)
    spread([tuple(P(*p)) for p in ring], CR, 'roof')
    for u, v in ((-12, 4), (-14, -4), (-20, 0)):
        tube(P(u, v), 0.4, CR, CR + 0.6, 'kit', n=7)
else:
    U0, U1, V0, V1 = -21.6, 23.6, -4.5, 3.5       # its ends, and its uphill and downhill sides
    ROOF, TOP, F1, STOREY = 7.9, 8.45, -0.3, 2.72
    FOOT[0] = -0.6
    floors = [F1 + STOREY * k for k in range(3)]
    front = S(U1, V1, U0, V1)
    grid(front, 16, floors, STOREY, LOW, TOP, blocks=False, doors=True)
    for k in range(17):                           # the concrete ribs between the rooms
        s = min(max(front.L * k / 16, 0.12), front.L - 0.12)
        box(front, s - 0.12, s + 0.12, 0, 0.85, LOW, TOP - 0.05, 'concrete', skip='KB')
    end_wall(S(U1, V0 + 2.0, U1, V1), floors[0] - 0.4, TOP)
    end_wall(S(U0, V1, U0, V0 + 2.0), floors[0] - 0.4, TOP)
    face(S(U1, V0 + 2.0, U1, V1), 0, V1 - V0 - 2, LOW, floors[0] - 0.4, 'concrete')
    face(S(U0, V1, U0, V0 + 2.0), 0, V1 - V0 - 2, LOW, floors[0] - 0.4, 'concrete')
    rim([(U0, V0), (U1, V0), (U1, V1), (U0, V1)], TOP, ROOF)
    # The uphill side: two open galleries of concrete, brick walls and dark doors behind.
    inner, edge = S(U0, V0 + 2.0, U1, V0 + 2.0), S(U0, V0, U1, V0)
    w = inner.L / 16
    for z in floors[1:]:
        holed(inner, z, z + STOREY - 0.25, [], 'brick')
        for k in range(16):
            s = k * w + (w - 0.55 if k % 2 == 0 else 0.55)
            face(inner, s - 0.48, s + 0.48, z, z + 2.1, 'frame', 0.03)
            face(inner, s - 0.42, s + 0.42, z, z + 2.05, 'door', 0.05)
        for k in range(1, 8, 2):
            c = inner.at(k * 2 * w, 1.0)
            poly([(c.x + 0.14 * math.cos(-j * math.pi / 3), c.y + 0.14 * math.sin(-j * math.pi / 3), z + STOREY - 0.29) for j in range(6)], 'light')
        top = z + STOREY
        face(edge, 0, edge.L, z - 0.45, z + 0.05, 'concrete')
        quad((*edge.at(0), z), (*edge.at(edge.L), z), (*inner.at(edge.L), z), (*inner.at(0), z), 'concrete')
        quad((*inner.at(0), top - 0.27), (*inner.at(edge.L), top - 0.27), (*edge.at(edge.L), top - 0.27), (*edge.at(0), top - 0.27), 'under')
        for u, back_side in ((U0, True), (U1, False)):   # the galleries' ends
            e = S(u, V0, u, V0 + 2.0)
            face(e.flip() if back_side else e, 0, 2.0, z - 0.45, z + 0.05, 'concrete')
        for f in (S(U0 + 0.05, V0 + 2.0, U0 + 0.05, V0), S(U1 - 0.05, V0, U1 - 0.05, V0 + 2.0)):
            railing(f, z)
    face(edge, 0, edge.L, LOW, floors[1] - 0.45, 'concrete')
    for u, back_side in ((U0, True), (U1, False)):
        e = S(u, V0, u, V0 + 2.0)
        e = e.flip() if back_side else e
        face(e, 0, 2.0, LOW, floors[1] - 0.45, 'concrete')
        face(e, 0, 2.0, floors[2] + STOREY - 0.3, TOP, 'concrete')
    face(edge, 0, edge.L, floors[2] + STOREY - 0.3, TOP, 'concrete')
    stairs = [(-18.5, -15.2), (18.4, 21.7)]       # where the two outside stairs stand
    for k in range(9):
        s = min(max(edge.L * k / 8, 0.2), edge.L - 0.2)
        box(edge, s - 0.2, s + 0.2, -0.35, 0.03, floors[1], TOP - 0.7, 'concrete', skip='TB')
    for k in range(17):                           # the roof's beams stick out over them
        s = min(max(edge.L * k / 16, 0.13), edge.L - 0.13)
        box(edge, s - 0.13, s + 0.13, 0, 0.85, TOP - 0.65, TOP - 0.05, 'concrete', skip='K')
    for k, z in enumerate(floors[1:]):
        marks = [U0] + ([m for a, b in stairs for m in (a, b)] if k else []) + [U1]
        for u0, u1 in zip(marks[::2], marks[1::2]):
            if k:
                railing(S(u0, V0 + 0.12, u1, V0 + 0.12), z)
    for u0, u1 in stairs:                         # two flights each, folded back, inside concrete rails
        z0, z1 = floors[1], floors[2]
        zm, v1 = (z0 + z1) / 2, V0 - 3.4
        for a, b, lo, hi, va, vb in ((u0 + 0.15, u0 + 1.55, z0, zm, V0, v1 + 1.1), (u1 - 1.55, u1 - 0.15, zm, z1, v1 + 1.1, V0)):
            n = 7
            for j in range(n):
                t0, t1 = va + (vb - va) * j / n, va + (vb - va) * (j + 1) / n
                z = lo + (hi - lo) * (j + 1) / n
                lo_v, hi_v = min(t0, t1), max(t0, t1)
                e = S(a, lo_v, b, lo_v)
                box(e, 0, e.L, -(hi_v - lo_v), 0, z - 0.42, z, 'concrete', skip='')
        e = S(u0, v1, u1, v1)
        box(e, 0, e.L, -1.15, 0, zm - 0.3, zm, 'concrete')
        for u, out in ((u0, -1), (u1, 1)):        # the solid concrete sides
            va, vb = V0, v1
            f = S(u, vb, u, va) if out > 0 else S(u, va, u, vb)
            box(f, 0, f.L, -0.14, 0, LOW + 6, z1 + 1.0 if out > 0 else zm + 1.0, 'concrete', skip='B')
        f = S(u0, v1, u1, v1)
        box(f, 0, f.L, -0.14, 0, LOW + 6, zm + 1.05, 'concrete', skip='B')
    # Its south-west part has newer grey-blue roofing, with a pale strip left at the end.
    ends = [P(-17.5, V0 + 0.36), P(-5.6, V0 + 0.36), P(-5.6, V1 - 0.36), P(-17.5, V1 - 0.36)]
    quad(*[(*p, ROOF + 0.02) for p in ends], 'grey_roof')
    for u, v in ((-14, 1.0), (-2, 1.0), (10, 1.0), (18, 1.0)):
        tube(P(u, v), 0.35, ROOF, ROOF + 0.55, 'kit', n=7)

finish('mceachern_' + WHICH, MATS, __file__, high=12.0 if NORTH else 7.0, floor=FOOT[0])
