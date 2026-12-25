# Builds the three Stephenson towers for Pullman Live, remade a second time (decision 0243, after
# 0107): their true shape from the lidar survey and WSU's floor plan, matched to photos. Stephenson
# North, South and East are one design turned three ways, so one script builds whichever is asked for.
#
# From the floor plan (the same for floors 3 to 13): every side is five bays, each with one window,
# with a brick groove between bays and a stepped corner; the core in the middle.
# From photos (WSU Housing, and WSU Libraries 1966 to 1971):
#   - red-orange brick; up the middle of each bay a column of dark windows, with a pale concrete
#     panel between floors that leans out like a little hood over the window below;
#   - a pale concrete band over the ground floor, with dark windows under it;
#   - pale caps along the top of the brick, broken over each column of windows;
#   - a brick plant room on the roof, with pale upright strips, a dark louvre and a cooler on top.
# From the lidar survey: each tower's place, size and turn, the roof, the plant room and the cooler.
# From the aerial view (April 2025): white roofs on North and East, a dark one on South.
# Estimates: the ground floor's doors, and which panes have their blinds down.
#
# usage: blender -b -P stephenson_towers.py -- <ground.json> <out.blend> <out.glb> <north|south|east>
#   ground.json from node tools/landmark-footprint.mjs "Stephenson North" --grid 2 --margin 24 --json (or South, East)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/stephenson_<tower>.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

TOWER = ARGS[3]
# Its middle, its turn (the side with the walkway faces the middle building), and its roof.
C, TURN, ROOF_COLOUR = {
    'north': ((2.82, 2.4), 0, rgb(218, 218, 212)),
    'south': ((-0.65, -4.2), 180, rgb(108, 112, 116)),
    'east': ((5.65, -0.85), -90, rgb(218, 218, 212)),
}[TOWER]
MATS = {
    'brick': ('brick', rgb(190, 112, 92)),
    'groove': ('brick', rgb(162, 92, 76)),
    'plant': ('brick', rgb(196, 118, 96)),
    'panel': ('trim', rgb(196, 194, 186)),
    'hood': ('trim', rgb(214, 212, 204)),
    'under': ('trim', rgb(140, 138, 134)),
    'frame': ('iron', rgb(66, 64, 62)),
    'glass': ('glass', rgb(70, 92, 104)),
    'glass_dark': ('glass', rgb(44, 56, 64)),
    'blind': ('glass', rgb(150, 160, 158)),
    'roof': ('flat_roof', ROOF_COLOUR),
    'back': ('trim', rgb(170, 160, 150)),
    'line': ('iron', rgb(58, 56, 56)),
    'kit': ('iron', rgb(150, 150, 146)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random({'north': 7, 'south': 11, 'east': 13}[TOWER])
C, A = Vector(C), math.radians(TURN)
U, V = Vector((math.cos(A), math.sin(A))), Vector((-math.sin(A), math.cos(A)))
H = 11.8                                          # half its width
PITCH, HALF_BAY, WIN = 4.07, 1.62, 0.56           # the bays' spacing, half a bay, half a window
F2, STOREY = 3.66, 2.62                           # the second floor, and one storey
BAND0, BAND1, CAPS, ROOF = 2.85, 4.1, 36.0, 35.1
FOOT[0] = min(ground(*(C + U * a * H + V * b * H)) for a in (-1, 0, 1) for b in (-1, 0, 1))
LOW = FOOT[0] - 2.5
LEVELS = [LOW, FOOT[0], BAND0, BAND1, 18.0, 34.4, CAPS]


def P(u, v):
    return C + U * u + V * v


def S(u0, v0, u1, v1):
    return Side(P(u0, v0), P(u1, v1))


SIDES = [S(-H, -H, H, -H), S(H, -H, H, H), S(H, H, -H, H), S(-H, H, -H, -H)]


def lifts(a, b, brick, z0=LOW, z1=CAPS):
    """A strip of wall between two points, brick with the concrete band across it, in lifts so the light can change."""
    e = Side(a, b)
    marks = [z for z in LEVELS if z0 < z < z1]
    for lo, hi in zip([z0, *marks], [*marks, z1]):
        face(e, 0, e.L, lo, hi, 'panel' if lo == BAND0 else brick)


def pane():
    r = RNG.random()
    return 'blind' if r < 0.3 else 'glass_dark' if r < 0.62 else 'glass'


def column(side, s):
    """One column of windows: on each floor a dark window, and the pale panel leaning out under it."""
    a, b, d = s - WIN, s + WIN, -0.14
    for k in range(12):
        z = F2 + STOREY * k
        w0, w1 = z + 0.76, z + 2.12
        face(side, a, b, w0, w1, 'frame', d)
        for x0, x1 in ((a + 0.06, s - 0.03), (s + 0.03, b - 0.06)):
            face(side, x0, x1, w0 + 0.06, w1 - 0.05, pane(), d + 0.03)
        # The panel over this window: flat, then flaring out to a hood at its foot.
        p1 = z + STOREY + 0.76 if k < 11 else CAPS - 0.55
        g, o0, o1 = 0.14, 0.02, 0.36
        lo0, lo1 = side.at(a - g, o1), side.at(b + g, o1)
        hi0, hi1 = side.at(a, o0), side.at(b, o0)
        m = w1 + 0.5
        quad((*lo0, w1), (*lo1, w1), (*hi1, m), (*hi0, m), 'hood')
        quad((*hi0, m), (*hi1, m), (*hi1, p1), (*hi0, p1), 'panel')
        in0, in1 = side.at(a - g, d), side.at(b + g, d)
        quad((*in0, w1), (*in1, w1), (*lo1, w1), (*lo0, w1), 'under')
        for q, hi, edge in ((in0, hi0, lo0), (in1, hi1, lo1)):
            pts = [(*q, w1), (*edge, w1), (*hi, m)]
            poly(pts if q is in0 else pts[::-1], 'panel')
        t0, t1 = side.at(a, d), side.at(b, d)
        quad((*hi0, p1), (*hi1, p1), (*t1, p1), (*t0, p1), 'hood')
    face(side, a, b, CAPS - 0.55, ROOF + 0.2, 'under', d)
    for x, flip in ((a, False), (b, True)):       # the brick's returns either side
        p, q = side.at(x), side.at(x, d)
        for lo, hi in ((BAND1, 18.0), (18.0, CAPS)):
            pts = [(*p, lo), (*q, lo), (*q, hi), (*p, hi)]
            poly(pts[::-1] if flip else pts, 'groove')
    face(side, a, b, BAND1, F2 + 0.76, 'panel', d)
    quad((*side.at(a), BAND1), (*side.at(b), BAND1), (*side.at(b, d), BAND1), (*side.at(a, d), BAND1), 'hood')


def foot(side, s, door):
    """The ground floor of a bay: a dark window, or a pair of glass doors, where the ground lets it show."""
    c = side.at(s, 0.5)
    g = ground(c.x, c.y)
    if g > BAND0 - 0.9:
        holed(side, LOW, BAND0, [], 'brick', s - WIN, s + WIN)
        return
    if door:
        z0, z1 = g + 0.05, min(g + 2.25, BAND0 - 0.08)
    else:
        z0, z1 = max(0.75, g + 0.3), BAND0 - 0.1
    holed(side, LOW, BAND0, [(s - WIN, s + WIN, z0, z1)], 'brick', s - WIN, s + WIN, lifts=False)
    glazing(side, s - WIN, s + WIN, z0, z1, 2, 1, 'frame', 'glass_dark', 0.14, 'groove')


ring = []                                         # the brick's outline, for the caps and the roof
for i, side in enumerate(SIDES):
    mid = side.L / 2
    for k in range(-2, 3):
        s = mid + k * PITCH
        lifts(side.at(s - HALF_BAY), side.at(s - WIN), 'brick')
        lifts(side.at(s + WIN), side.at(s + HALF_BAY), 'brick')
        face(side, s - WIN, s + WIN, BAND0, BAND1, 'panel')
        foot(side, s, i == 0 and k == -1)
        column(side, s)
        ring += [side.at(s - HALF_BAY), side.at(s + HALF_BAY)]
        if k < 2:                                 # the groove to the next bay
            g = s + PITCH / 2
            pts = [side.at(s + HALF_BAY), side.at(g - 0.17, -0.55), side.at(g + 0.17, -0.55), side.at(s + PITCH - HALF_BAY)]
            for a, b in zip(pts, pts[1:]):
                lifts(a, b, 'groove')
            ring += pts[1:3]
    # The stepped corner on to the next side.
    n, e = SIDES[(i + 1) % 4], mid + 2 * PITCH + HALF_BAY
    r = n.L / 2 - 2 * PITCH - HALF_BAY
    pts = [side.at(e), side.at(e + 0.2, -0.62), side.at(side.L - 0.72, -0.72), n.at(r - 0.2, -0.62), n.at(r)]
    for j, (a, b) in enumerate(zip(pts, pts[1:])):
        lifts(a, b, 'groove' if j in (0, 3) else 'brick')
    ring += pts[1:4]

# The pale caps along the brick, broken at every column of windows, and the roof behind them.
CAP0, CAP1 = CAPS, CAPS + 0.22
inner = inset([(p.x, p.y) for p in ring], 0.0)
runs, pos = [], {(round(p.x, 3), round(p.y, 3)): i for i, p in enumerate(ring)}
for i, side in enumerate(SIDES):
    mid = side.L / 2
    n = SIDES[(i + 1) % 4]
    for k in range(-2, 3):
        s = mid + k * PITCH + WIN
        first = side.at(s)
        line = [first, side.at(mid + k * PITCH + HALF_BAY)]
        if k < 2:
            g = mid + (k + 0.5) * PITCH
            line += [side.at(g - 0.17, -0.55), side.at(g + 0.17, -0.55), side.at(mid + (k + 1) * PITCH - HALF_BAY), side.at(mid + (k + 1) * PITCH - WIN)]
        else:
            r = n.L / 2 - 2 * PITCH - HALF_BAY
            line += [side.at(mid + 2 * PITCH + HALF_BAY + 0.2, -0.62), side.at(side.L - 0.72, -0.72), n.at(r - 0.2, -0.62), n.at(r), n.at(r + HALF_BAY - WIN)]
        runs.append((side, n, line, k == 2))
IN = 1.0                                          # the caps' inner edge, square round the roof
for side, n, line, corner in runs:
    for a, b in zip(line, line[1:]):              # its lip, over the brick below
        e = Side(a, b)
        face(e, 0, e.L, CAP0 - 0.12, CAP1, 'hood', 0.05)
    s0 = (line[0] - side.a).dot(side.t)
    if corner:
        inside = [side.at(s0, -IN), side.at(side.L - IN, -IN), n.at((line[-1] - n.a).dot(n.t), -IN)]
    else:
        inside = [side.at(s0, -IN), side.at((line[-1] - side.a).dot(side.t), -IN)]
    spread([tuple(p) for p in line] + [tuple(p) for p in inside[::-1]], CAP1, 'hood')
    for a, b in zip(inside, inside[1:]):
        e = Side(b, a)
        face(e, 0, e.L, ROOF, CAP1, 'back')
    for a, b in ((inside[0], line[0]), (line[-1], inside[-1])):
        e = Side(a, b)
        face(e, 0, e.L, ROOF, CAP1, 'back')
for side in SIDES:                                # the low sills in the breaks between them
    for k in range(-2, 3):
        s = side.L / 2 + k * PITCH
        z = ROOF + 0.2
        quad((*side.at(s - WIN, -0.14), z), (*side.at(s + WIN, -0.14), z), (*side.at(s + WIN, -IN), z), (*side.at(s - WIN, -IN), z), 'hood')
        e = Side(side.at(s + WIN, -IN), side.at(s - WIN, -IN))
        face(e, 0, e.L, ROOF, z, 'back')
poly([(*P(a * (H - IN), b * (H - IN)), ROOF) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'roof')

# The plant room, its pale strips, louvres and cap, and the cooler on its roof.
PU, PV, PT = 3.25, 5.75, 42.05
for u0, v0, u1, v1, strips in ((-PU, -PV, PU, -PV, (0.32,)), (PU, -PV, PU, PV, (0.24, 0.5, 0.76)), (PU, PV, -PU, PV, (0.68,)), (-PU, PV, -PU, -PV, (0.24, 0.5, 0.76))):
    e = S(u0, v0, u1, v1)
    for lo, hi in ((ROOF, ROOF + 2.2), (ROOF + 2.2, PT)):
        face(e, 0, e.L, lo, hi, 'plant')
    for f in strips:
        face(e, e.L * f - 0.13, e.L * f + 0.13, ROOF, PT, 'panel', 0.03)
    f = 0.62 if len(strips) == 1 else 0.38
    face(e, e.L * f - 0.75, e.L * f + 0.75, ROOF + 0.3, ROOF + 1.7, 'line', 0.03)
    for h in range(4):
        face(e, e.L * f - 0.7, e.L * f + 0.7, ROOF + 0.42 + h * 0.32, ROOF + 0.52 + h * 0.32, 'kit', 0.05)
    if len(strips) == 3:
        face(e, e.L * 0.62 - 0.3, e.L * 0.62 + 0.3, ROOF + 4.5, ROOF + 5.3, 'line', 0.03)
box_ring = [(p.x, p.y) for p in (P(-PU, -PV), P(PU, -PV), P(PU, PV), P(-PU, PV))]
parapet(box_ring, PT + 0.12, ROOF + 6.3, 'hood', 'back', w=0.3, over=0.04, lip=0.2, roof_mat='roof')
cool = S(-0.95, 2.2, 1.55, 2.2)
box(cool, 0, cool.L, -2.5, 0, ROOF + 6.3, 43.55, 'kit', skip='B')
face(cool, 0.2, cool.L - 0.2, ROOF + 6.9, 43.1, 'line', 0.03)
face(cool.flip(), 0.2, cool.L - 0.2, ROOF + 6.9, 43.1, 'line', 2.53)
fan = P(0.3, 3.45)
poly([(fan.x + 0.9 * math.cos(k * math.pi / 4), fan.y + 0.9 * math.sin(k * math.pi / 4), 43.57) for k in range(8)], 'line')
for u, v, h in ((-2.4, 4.6, 3.4), (2.3, -4.4, 2.2), (-1.8, -2.6, 1.6)):   # aerials and vents
    tube(P(u, v), 0.05, ROOF + 6.3, PT + h, 'line', n=4)
for u, v in ((-7, -6), (7.5, 5), (-6.5, 7), (6, -8)):
    tube(P(u, v), 0.2, ROOF, ROOF + 0.7, 'kit', n=6)

finish('stephenson_' + TOWER, MATS, __file__, high=20.0, floor=FOOT[0])
