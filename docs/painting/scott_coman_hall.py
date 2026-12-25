# Builds Scott Hall or Coman Hall (together Scott-Coman Hall, Paul Thiry, 1958) for Pullman Live
# (decision 0243): two sister halls north-west of Regents Hall, to their true shape from the lidar
# survey and matched to photos, WSU's floor plans and the aerial view.
#
# From photos (Wikipedia 2019, WSU Housing, WSU Libraries 1958 and 1959):
#   - smooth cream walls with faint joints, under a thin dark flat roof that sticks out a little;
#   - four floors of bedrooms with long low windows, over a taller ground floor set back behind
#     square cream columns, with big panes of glass;
#   - the south end's windows in the middle only, with a glass-railed balcony on the second of
#     those floors; "JOHN C. SCOTT HALL" in dark letters over the glass by the corner;
#   - Coman's flat canopy on square posts on its west side, and the long sloping wall beside the
#     walk up to it; the glazed link from that wall across to Scott.
# From the plans: eight rooms on each long side (in pairs between the columns), two at each end.
# From the lidar survey: both roofs with their plant rooms and vents, the balcony, Scott's terrace
# wall on the west and south, the canopy, the link's roof and the sloping wall's line and height.
# Estimates: the ground floor on Scott's west and north and on Coman's north and east, the north
# ends' windows (from the plan only), the doors' places, and where Coman's south steps start.
#
# usage: blender -b -P scott_coman_hall.py -- <ground.json> <out.blend> <out.glb> scott|coman
#   ground.json from node tools/landmark-footprint.mjs "Scott-Coman Hall" --at 980,-416 --grid 2 --margin 24 --json
#   (--at 1018,-413 for Coman)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<scott|coman>_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

WHICH = ARGS[3]
SCOTT = WHICH == 'scott'
MATS = {
    'wall': ('trim', rgb(222, 212, 194)),
    'joint': ('trim', rgb(200, 188, 166)),
    'under': ('trim', rgb(206, 196, 176)),
    'frame': ('trim', rgb(224, 224, 216)),
    'glass': ('glass', rgb(84, 112, 126)),
    'curtain': ('glass', rgb(168, 184, 184)),
    'blue': ('glass', rgb(122, 164, 172)),        # the ground floor's pale blue curtains
    'glass_dark': ('glass', rgb(46, 58, 66)),
    'rail': ('iron', rgb(60, 62, 62)),
    'edge': ('trim', rgb(74, 66, 58)),
    'roof': ('flat_roof', rgb(72, 76, 78)),
    'plant': ('trim', rgb(204, 194, 174)),
    'kit': ('iron', rgb(196, 196, 190)),
    'door': ('trim', rgb(96, 88, 78)),
    'name': ('trim', rgb(56, 50, 44)),
    'deck': ('stone', rgb(196, 188, 172)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random(1958)
C, TURN, DROP = (Vector((1.75, -0.45)), 0.0, 0.0) if SCOTT else (Vector((0.8, -1.0)), math.radians(9), 1.9)
U, V = Vector((math.cos(TURN), math.sin(TURN))), Vector((-math.sin(TURN), math.cos(TURN)))
HW, HL = 9.9, 18.15                               # half the walls' width and length
FLOORS = [6.25 - DROP + 2.6 * k for k in range(4)]
SOFFIT, TOP = FLOORS[0] - 0.75, 16.65 - DROP      # under the bedrooms, and under the roof
GF = 2.35 - DROP                                  # the ground floor
FOOT[0] = GF - 2.4
BACK = 1.5                                        # how far the ground floor stands back


def P(u, v):
    """A point in the hall's own directions, from its middle."""
    return C + U * u + V * v


def S(u0, v0, u1, v1):
    return Side(P(u0, v0), P(u1, v1))


def pane():
    r = RNG.random()
    return 'glass_dark' if r < 0.18 else 'curtain' if r < 0.72 else 'glass'


def room(side, s0, s1, z, casement):
    """One room's long window: a wide pane with its curtains and a narrow casement at one end."""
    z0, z1, o = z + 0.62, z + 1.64, -0.12
    opening(side, s0, s1, z0, z1, 0.12, 'under', 'frame')
    cut = s0 + 0.62 if casement == 'L' else s1 - 0.62
    face(side, s0, s1, z0, z1, 'frame', o)
    a, b = (cut + 0.05, s1 - 0.07) if casement == 'L' else (s0 + 0.07, cut - 0.05)
    mid = a + (b - a) * 0.52
    face(side, a, mid - 0.03, z0 + 0.07, z1 - 0.07, pane(), o + 0.03)
    face(side, mid + 0.03, b, z0 + 0.07, z1 - 0.07, pane(), o + 0.03)
    c, d = (s0 + 0.07, cut - 0.05) if casement == 'L' else (cut + 0.05, s1 - 0.07)
    face(side, c, d, z0 + 0.07, z1 - 0.07, 'glass_dark', o + 0.03)
    if RNG.random() < 0.3:                        # a casement standing open
        hinge = c if casement == 'L' else d
        for back in (False, True):
            e = Side(side.at(hinge, 0.02), side.at(hinge + (0.1 if casement == 'L' else -0.1), 0.52))
            face(e.flip() if back else e, 0, e.L, z0 + 0.05, z1 - 0.05, 'frame', 0.012)


def upper(side, rooms):
    """The bedroom floors of one side: `rooms` as (start, end, casement end) on every floor."""
    holes = [(a, b, z + 0.62, z + 1.64) for a, b, _ in rooms for z in FLOORS]
    if side is SOUTH:                             # the lounge's tall glass behind the balcony
        holes = [h for h in holes if abs(h[2] - FLOORS[1] - 0.62) > 0.1] + [(rooms[0][0], rooms[-1][1], FLOORS[1] + 0.08, FLOORS[1] + 1.95)]
    holed(side, SOFFIT, TOP, holes, 'wall', step=9.1)
    for k, z in enumerate(FLOORS):
        if side is SOUTH and k == 1:
            glazing(side, rooms[0][0], rooms[-1][1], z + 0.08, z + 1.95, 6, 1, glass=['glass_dark', 'glass', 'glass_dark', 'glass'], wall_mat='under')
            continue
        for a, b, c in rooms:
            room(side, a, b, z, c)
        face(side, 0, side.L, z - 0.02, z + 0.02, 'joint', 0.012)
    for k in range(1, 4) if side.L > 25 else (1, 3):
        s = side.L * k / 4
        face(side, s - 0.02, s + 0.02, SOFFIT, TOP, 'joint', 0.012)


SOUTH, EAST = S(-HW, -HL, HW, -HL), S(HW, -HL, HW, HL)
NORTH, WEST = S(HW, HL, -HW, HL), S(-HW, HL, -HW, -HL)
W, LEN = 2 * HW, 2 * HL
long_rooms = [(LEN * k / 8 + (0.36 if k % 2 == 0 else 0.1), LEN * (k + 1) / 8 - (0.1 if k % 2 == 0 else 0.36), 'L' if k % 2 == 0 else 'R') for k in range(8)]
end_rooms = [(W * 0.27, W * 0.5 - 0.08, 'L'), (W * 0.5 + 0.08, W * 0.735, 'R')]
for side in (SOUTH, EAST, NORTH, WEST):
    upper(side, long_rooms if side.L > 25 else end_rooms)

# The overhang's underside, and the flat roof with its thin dark edge.
RING = [P(-HW, -HL), P(HW, -HL), P(HW, HL), P(-HW, HL)]
poly([(*p, SOFFIT) for p in RING[::-1]], 'under')
OVER = inset(RING, -0.36)
sweep(OVER, [(0.0, TOP), (0.0, TOP + 0.27)], ['edge'], closed=True)
poly([(*p, TOP) for p in OVER[::-1]], 'edge')
poly([(*p, TOP + 0.27) for p in OVER], 'roof')
ROOF = TOP + 0.27
plant = S(-2.3, -1.5, 4.65, -1.5)
box(plant, 0, plant.L, -15.0, 0, ROOF, ROOF + 2.55, 'plant', skip='BT')
box(plant, -0.2, plant.L + 0.2, -15.2, 0.2, ROOF + 2.55, ROOF + 2.72, 'edge', skip='T')
poly([(*p, ROOF + 2.72) for p in rect(plant, -0.2, plant.L + 0.2, -15.2, 0.2)], 'roof')
for k in range(3):                                # louvres on its long sides
    face(S(4.65, -1.5, 4.65, 13.5), 2.2 + k * 4.2, 4.2 + k * 4.2, ROOF + 0.9, ROOF + 1.9, 'joint', 0.02)
vent = S(0.1, -5.9, 1.3, -5.9)
box(vent, 0, vent.L, -1.8, 0, ROOF, ROOF + 2.5, 'kit', skip='B')
for u, v in ((-5.2, 8.0), (6.2, 12.4), (-0.4, -9.0), (2.6, 15.6)):
    tube(P(u, v), 0.16, ROOF, ROOF + 0.55, 'kit', n=6)

# The ground floor: square columns at each quarter, and walls and glass set back behind them.
for side in (SOUTH, NORTH):
    for k in range(5):
        s = min(max(side.L * k / 4, 0.3), side.L - 0.3)
        box(side, s - 0.3, s + 0.3, -0.62, -0.02, FOOT[0] - 1.5, SOFFIT, 'wall', skip='BT')
for side in (EAST, WEST):
    for k in (1, 2, 3):
        s = side.L * k / 4
        box(side, s - 0.3, s + 0.3, -0.62, -0.02, FOOT[0] - 1.5, SOFFIT, 'wall', skip='BT')


def bay(side, k):
    """The part of a set-back wall between columns k and k + 1."""
    return max(side.L * k / 4, 0.02), min(side.L * (k + 1) / 4, side.L - 0.02)


def ground_floor(side, kinds):
    """A side's set-back ground floor, one kind for each bay: glass, blue, door, wall or windows."""
    holes, h = [], SOFFIT - 0.12
    for k, kind in enumerate(kinds):
        a, b = bay(side, k)
        if kind in ('glass', 'blue'): holes.append((a + 0.35, b - 0.35, GF + 0.1, h, kind))
        if kind == 'door': holes.append(((a + b) / 2 - 1.0, (a + b) / 2 + 1.0, GF, GF + 2.3, kind))
        if kind == 'windows': holes += [(a + (b - a) * f - 0.6, a + (b - a) * f + 0.6, GF + 0.9, GF + 2.1, kind) for f in (0.3, 0.7)]
    holed(side, FOOT[0] - 1.5, SOFFIT, [q[:4] for q in holes], 'wall', step=9.1)
    for a, b, z0, z1, kind in holes:
        if kind == 'door':
            glass_doors(side, a, b, z0, z1 - z0, 1, 'rail', wall_mat='under')
        elif kind == 'windows':
            glazing(side, a, b, z0, z1, 2, 1, glass='glass_dark', wall_mat='under')
        else:
            n = max(2, round((b - a) / 1.7))
            glazing(side, a, b, z0, z1, n, 1, glass=['blue', 'curtain'] if kind == 'blue' else ['glass_dark', 'glass', 'glass_dark'], wall_mat='under')


g0 = 0.62                                         # the glass by the corners stands just behind the columns
i_s, i_e = S(-HW + BACK, -HL + g0, HW - g0, -HL + g0), S(HW - g0, -HL + g0, HW - g0, HL - g0)
i_n, i_w = S(HW - g0, HL - g0, -HW + BACK, HL - g0), S(-HW + BACK, HL - g0, -HW + BACK, -HL + g0 + (3.2 if SCOTT else 0))
if SCOTT:
    ground_floor(i_e, ['glass', 'wall', 'windows', 'wall'])
    ground_floor(i_n, ['wall', 'door', 'windows', 'wall'])
    ground_floor(i_w, ['wall', 'windows', 'windows', 'glass'])
else:
    ground_floor(i_e, ['glass', 'windows', 'windows', 'wall'])
    ground_floor(i_n, ['wall', 'door', 'windows', 'wall'])
    ground_floor(i_w, ['windows', 'door', 'blue', 'blue'])
# The south: glass by the south-east corner, and a deep porch in the middle with a door at its back.
q = [i_s.L * k / 4 for k in range(5)]
deep = 3.2
first, last = (q[0], q[3]) if SCOTT else (q[1], q[3])
porch = i_s.part(first, last, -deep)
glass_parts = [(q[3], q[4])] if SCOTT else [(q[0], q[1]), (q[3], q[4])]
for a, b in glass_parts:
    e = i_s.part(a, b)
    holed(e, FOOT[0] - 1.5, SOFFIT, [(0.3, e.L - 0.3, GF + 0.05, SOFFIT - 0.12)], 'wall')
    glazing(e, 0.3, e.L - 0.3, GF + 0.05, SOFFIT - 0.12, 3, 1, 'rail', ['glass_dark', 'glass', 'glass_dark'], wall_mat='under')
doors = [(porch.L * 0.55, porch.L * 0.55 + 0.95, GF, GF + 2.15)]
wide = (porch.L * 0.72, porch.L - 0.3, GF + 0.05, SOFFIT - 0.12)
holed(porch, FOOT[0] - 1.5, SOFFIT, doors + [wide], 'under')
solid_door(porch, doors[0][0], doors[0][1], GF, 2.15, wall_mat='under')
glazing(porch, *wide, 2, 1, 'rail', 'glass_dark', wall_mat='under')
for s, turn in ((first, False), (last, True)):
    a, b = i_s.at(s), i_s.at(s, -deep)
    if SCOTT and not turn:
        continue                                  # its porch runs round to the terrace on the west
    e = Side(b, a) if turn else Side(a, b)
    face(e, 0, e.L, FOOT[0] - 1.5, SOFFIT, 'under')
floor_ring = [P(-HW, -HL), P(HW, -HL), P(HW, HL), P(-HW, HL)]
poly([(*p, GF) for p in floor_ring], 'deck')
for side in (SOUTH, EAST, NORTH, WEST):
    face(side, 0, side.L, FOOT[0] - 1.5, GF, 'wall')
for side, places in ((SOUTH, (0.3, 0.5, 0.7)), (WEST, (0.15, 0.4, 0.65, 0.9))):
    for f in places:                              # the small round lights under the overhang
        c = side.at(side.L * f, -0.9)
        poly([(c.x + 0.13 * math.cos(-a * math.pi / 3), c.y + 0.13 * math.sin(-a * math.pi / 3), SOFFIT - 0.015) for a in range(6)], 'light')

# The balcony on the second bedroom floor, with its glass railing.
mid, half, deckz = SOUTH.L / 2, 5.3, FLOORS[1]
box(SOUTH, mid - half, mid + half, 0, 1.3, deckz - 0.3, deckz, 'under')
face(SOUTH, mid - half, mid + half, deckz - 0.3, deckz, 'edge', 1.31)
edge = [SOUTH.at(mid - half, 0.0), SOUTH.at(mid - half, 1.25), SOUTH.at(mid + half, 1.25), SOUTH.at(mid + half, 0.0)]
for a, b in zip(edge, edge[1:]):
    e = Side(a, b)
    for f in (e, e.flip()):
        n = max(1, round(e.L / 1.75))
        for k in range(n):
            face(f, e.L * k / n + 0.05, e.L * (k + 1) / n - 0.05, deckz + 0.08, deckz + 0.92, 'glass', 0.008)
        for k in range(n + 1):
            s = min(max(e.L * k / n, 0.03), e.L - 0.03)
            face(f, s - 0.03, s + 0.03, deckz, deckz + 1.0, 'rail', 0.015)
        face(f, 0, e.L, deckz + 0.92, deckz + 1.02, 'rail', 0.02)

if SCOTT:
    text(SOUTH, SOUTH.L - 2.95, 0.03, 5.86, 'JOHN C. SCOTT HALL', 0.26, 'name', width=3.0)
    # The terrace on the west and south, behind its low wall.
    line = [P(-HW - 1.3, HL), P(-HW - 1.3, -HL - 1.1), P(5.4, -HL - 1.1), P(5.4, -HL)]
    for a, b in zip(line, line[1:]):
        e = Side(a, b)
        holed(e, FOOT[0] - 2.5, 3.4, [], 'wall', step=9.1, lifts=False)
        box(e, -0.05, e.L + 0.05, -0.27, 0.05, 3.4, 3.5, 'frame')
        face(e.flip(), 0, e.L, GF, 3.4, 'under', -0.22)
    poly([(*p, GF + 0.005) for p in (P(-HW - 1.3, HL), P(-HW - 1.3, -HL - 1.1), P(-HW, -HL - 1.1), P(-HW, HL))], 'deck')
    poly([(*p, GF + 0.005) for p in (P(-HW, -HL - 1.1), P(5.4, -HL - 1.1), P(5.4, -HL), P(-HW, -HL))], 'deck')
    end = Side(line[0] + V * 0 + U * 1.3, line[0])
    face(end, 0, end.L, FOOT[0] - 2.5, 3.4, 'wall')
else:
    # The flat canopy over the west door, on four square posts.
    cz = 3.72
    can = S(-17.3, -1.0, -HW - 0.02, -1.0)
    box(can, 0, can.L, -6.2, 0, cz, cz + 0.36, 'edge', skip='TB')
    poly([(*p, cz + 0.36) for p in rect(can, 0, can.L, -6.2, 0)], 'roof')
    poly([(*p, cz) for p in rect(can, 0, can.L, -6.2, 0)[::-1]], 'under')
    for u in (-16.6, -12.6):
        for v in (-0.5, 4.7):
            e = S(u - 0.19, v - 0.19, u + 0.19, v - 0.19)
            box(e, 0, e.L, -0.38, 0, -0.6, cz, 'wall', skip='BT')
    for u in (-15.4, -13.0, -11.0):
        c = P(u, 2.1)
        poly([(c.x + 0.16 * math.cos(-a * math.pi / 3), c.y + 0.16 * math.sin(-a * math.pi / 3), cz - 0.015) for a in range(6)], 'light')

    # The long sloping wall beside the walk up to it, its walk, and the glazed link across to Scott Hall.
    def wall_x(y):
        return -17.5 + (-0.6 - y) * 0.13
    line = [(9.4, 1.4), (-5.6, 1.35), (-9.6, 0.95), (-13.6, 0.45), (-19.0, -0.25), (-25.8, -1.15)]   # y and top, from the survey
    for (y0, t0), (y1, t1) in zip(line, line[1:]):
        a, b = Vector((wall_x(y0), y0)), Vector((wall_x(y1), y1))
        side = Side(a, b)                         # looks west, over the lower ground by Scott Hall
        L, back = side.L, [side.at(0, -0.3), side.at(side.L, -0.3)]
        quad((*a, -5.0), (*b, -5.0), (*b, t1), (*a, t0), 'wall')
        quad((*back[1], t1 - 1.6), (*back[0], t0 - 1.6), (*back[0], t0), (*back[1], t1), 'wall')
        quad((*a, t0), (*b, t1), (*back[1], t1), (*back[0], t0), 'frame')
        far = [side.at(0, -3.9), side.at(L, -3.9)]
        quad((*back[0], t0 - 0.9), (*back[1], t1 - 0.9), (*far[1], t1 - 0.9), (*far[0], t0 - 0.9), 'deck')
    y, t = line[-1]
    e = Side((wall_x(y), y), (wall_x(y) + 0.3, y))
    face(e, 0, e.L, -5.0, t, 'wall')
    y, t = line[0]
    e = Side((wall_x(y) + 4.2, y), (wall_x(y), y))
    face(e, 0, e.L, -5.0, t - 0.9, 'wall')
    face(e, 3.9, e.L, t - 0.9, t, 'wall')
    lx0, lx1 = -25.9, wall_x(6.9) + 0.02          # from Scott's wall to the sloping wall
    south_l, north_l = Side((lx0, 4.4), (wall_x(4.4), 4.4)), Side((wall_x(9.4), 9.4), (lx0, 9.4))
    for e in (south_l, north_l):
        holed(e, -5.0, 0.15, [(0.5, e.L - 0.5, -3.0, -0.35)], 'wall', lifts=False)
        glazing(e, 0.5, e.L - 0.5, -3.0, -0.35, 5, 3, 'frame', 'glass', wall_mat='under')
        face(e, 0, e.L, 0.15, 0.5, 'edge', 0.12)
    quad((lx0, 4.28, 0.5), (wall_x(4.4), 4.28, 0.5), (wall_x(9.4), 9.52, 0.5), (lx0, 9.52, 0.5), 'roof')
    quad((lx0, 9.52, 0.15), (wall_x(9.4), 9.52, 0.15), (wall_x(4.4), 4.28, 0.15), (lx0, 4.28, 0.15), 'edge')

    # The steps up from the turning circle to the south terrace, between their dark handrails.
    st = Side(Vector((-8.6, -28.4)), Vector((-5.6, -29.0)))
    lo, hi, n = ground(*st.at(1.5, 0.2)), 0.62, 8
    for k in range(n):
        z = lo + (hi - lo) * (k + 1) / n
        o = -k * 0.62
        box(st, 0, st.L, o - 0.62, o, z - 0.9, z, 'deck', skip='BK')
    for s in (0.05, st.L - 0.05):
        for f in (Side(st.at(s, 0.2), st.at(s, -n * 0.62)), Side(st.at(s, -n * 0.62), st.at(s, 0.2))):
            up = f.a == st.at(s, 0.2)
            a, b = (lo, hi) if up else (hi, lo)
            quad((*f.a, a + 0.86), (*f.b, b + 0.86), (*f.b, b + 0.94), (*f.a, a + 0.94), 'rail')
            for g, z in ((0.03, a), (f.L / 2, (a + b) / 2), (f.L - 0.03, b)):
                face(f, g - 0.03, g + 0.03, z - 0.2, z + 0.9, 'rail', 0.005)

finish(WHICH + '_hall', MATS, __file__, high=12.0, floor=GF)
