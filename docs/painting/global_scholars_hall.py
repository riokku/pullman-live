# Builds Global Scholars Hall for Pullman Live (decision 0234): five storeys bent round a courtyard, with
# Northside Commons and its café under the south wing. To its true shape from the lidar survey, matched
# to photos, WSU's floor plans and the aerial view.
#
# From WSU Housing's winter photo and BNBuilders' photos (the north side, the terrace and the courtyard):
#   - red brick over a band of blue-grey ribbed metal, on round concrete columns with glass set back
#     behind them; the top floor stands back in blue-grey metal;
#   - each room's white window beside a dark panel and a pale one, in long strips, three floors of them;
#   - the south-east corner: a two-storey glass lounge cut into the brick over a high open porch, with
#     timber steps to sit on, the crimson banner and the Northside Commons wall;
#   - the north side's brick, its metal stair bay and the glass lounge at its corner;
#   - the terrace between the wings' west ends with its green umbrellas, both brick stair towers, and
#     the courtyard's ribbed metal walls with white windows and dark red panels under white ones;
#   - the courtyard's timber steps with the stair beside them, its benches and its three-cornered bed.
# From the lidar survey: the outline (the map's own is 2 to 4 m off here), every roof and the terrace.
# From WSU's floor plans: how many rooms each side has, the ground floor's walls and its columns.
# Worked out from the winter photo's perspective and the aerial view: where the banner and the wall stand.
# Estimates: the west side and most of the long south front's rhythm.
#
# usage: blender -b -P global_scholars_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Global Scholars Hall" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/global_scholars_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'wall': ('brick', rgb(172, 128, 114)),
    'blue': ('siding', rgb(126, 140, 154)),        # the ribbed metal of the top floor and the base band
    'panel_blue': ('trim', rgb(104, 114, 128)),
    'tan': ('siding', rgb(168, 160, 150)),        # the courtyard's ribbed metal
    'pale': ('trim', rgb(196, 200, 208)),
    'dark': ('trim', rgb(84, 88, 102)),
    'red': ('trim', rgb(132, 52, 50)),
    'white': ('trim', rgb(238, 238, 236)),
    'frame': ('trim', rgb(188, 194, 198)),
    'glass': ('glass', rgb(78, 108, 124)),
    'curtain': ('glass', rgb(112, 150, 154)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
    'concrete': ('trim', rgb(186, 182, 172)),
    'block': ('stone', rgb(120, 114, 108)),       # the ground floor's dark block
    'soffit': ('trim', rgb(150, 146, 146)),
    'roof': ('flat_roof', rgb(236, 237, 236)),
    'paver': ('flat_roof', rgb(150, 148, 146)),
    'timber': ('wood', rgb(146, 108, 88)),
    'rail': ('iron', rgb(96, 102, 110)),
    'kit': ('iron', rgb(176, 178, 176)),
    'line': ('iron', rgb(84, 88, 94)),
    'door': ('trim', rgb(108, 112, 118)),
    'green': ('trim', rgb(148, 170, 62)),
    'chair': ('trim', rgb(58, 98, 74)),
    'leaf': ('trim', rgb(92, 124, 66)),
    'crimson': ('trim', rgb(158, 30, 50)),
    'sign': ('trim', rgb(94, 82, 74)),            # the Northside Commons panel, weathered dark
    'letters': ('trim', rgb(226, 226, 220)),
    'soil': ('trim', rgb(112, 76, 56)),
    'cabinet': ('trim', rgb(74, 82, 62)),
    'yellow': ('trim', rgb(232, 190, 52)),
    'light': ('lamp', rgb(255, 236, 196)),
}
RNG = random.Random(2012)
V = lambda x, y: Vector((x, y))

BAND, F2, FLOOR, ROOF4, TOP4, ROOF5, TOP5 = 4.3, 5.45, 3.38, 15.6, 16.2, 18.9, 19.35
FLOORS = [F2 + k * FLOOR for k in range(3)]
PORCH = 7.3                                       # the high porch's ceiling at the south-east corner
FOOT[0] = 0.0

# Floors two to four, anticlockwise from the north-west corner (the lidar survey's roof edges).
P = [V(-13.2, 23.8), V(-11.6, 7.6), V(9.5, 7.6), V(26.3, -3.2), V(24.6, -10.6), V(27.0, -14.0), V(20.3, -15.6), V(13.5, -15.6),
     V(-1.0, -14.2), V(-12.3, -13.6), V(-12.5, -4.5), V(-26.9, -1.8), V(-28.3, -28.1), V(16.5, -30.6), V(49.8, -25.2),
     V(44.6, 0.9), V(42.2, 1.5), V(38.3, 6.6), V(19.2, 20.2), V(14.8, 23.6)]
SIDES = [Side(P[i], P[(i + 1) % len(P)]) for i in range(len(P))]
(N_END, N_COURT, D_COURT, LIFT_W, LIFT_S, KINK_A, KINK_B, S_COURT, S_COURT2, STAIR_E, W_LOUNGE, W_FACE, S_WEST, S_EAST, E_FACE,
 NE1, NE2, D_OUT, N_CORNER, N_FACE) = SIDES


def down(outline, z, mat):
    """A face over an outline, facing the ground."""
    k = len(FACES)
    spread(outline, z, mat)
    FACES[k:] = [(pts[::-1], m) for pts, m in FACES[k:]]


def pane():
    r = RNG.random()
    return 'glass_dark' if r < 0.2 else 'curtain' if r < 0.65 else 'glass'


def window(side, s0, s1, z0, z1, cols=2, rows=2, bar=0.07, out=0.04, glass=None, frame='white'):
    """A window flush in its wall: its frame, and the panes over it."""
    face(side, s0, s1, z0, z1, frame, out)
    w, h, g = (s1 - s0 - bar) / cols, (z1 - z0 - bar) / rows, glass or pane()
    for c in range(cols):
        for r in range(rows):
            face(side, s0 + bar + c * w, s0 + (c + 1) * w, z0 + bar + r * h, z0 + (r + 1) * h, g, out + 0.02)


def room_strip(side, s0, s1, n, floor, dark='dark', pale='pale', end=True, lean=1):
    """One floor's strip of rooms: a white window, a dark panel and a pale one, over and over."""
    z0, z1 = floor + 0.7, floor + 2.75
    face(side, s0, s1, z0, z1, pale, 0.02)
    pitch = (s1 - s0 - (1.35 if end else 0)) / max(1, n - 1 if end else n)
    for k in range(n):
        a = s0 + k * pitch
        window(side, a, a + 1.35, z0, z1)
        if k < n - 1 or not end:
            face(side, a + 1.4, a + 2.15, z0, z1, dark, 0.035)


def joints(side, s0, s1):
    """The thin pale lines between the metal panels round the lounges' glass."""
    for floor in FLOORS:
        for z in (floor + 0.08, floor + 2.98):
            face(side, s0, s1, z, z + 0.05, 'pale', 0.02)
    for s in (s0, (s0 + s1) / 2, s1 - 0.08):
        face(side, s, s + 0.08, F2, TOP4 - 0.3, 'pale', 0.015)


def slope(a, b, za, zb, low, high, mat):
    """A thin sloping strip between two points, from `low` to `high` over the line, seen from both sides."""
    t = (b - a).normalized()
    w = Vector((t.y, -t.x)) * 0.02
    quad((*(a + w), za + low), (*(b + w), zb + low), (*(b + w), zb + high), (*(a + w), za + high), mat)
    quad((*(b - w), zb + low), (*(a - w), za + low), (*(a - w), za + high), (*(b - w), zb + high), mat)


def lounge_glass(side, s0, s1, z0, z1, cols, frame='frame'):
    """A floor of full glass between metal bars."""
    window(side, s0, s1, z0, z1, cols=cols, rows=1, bar=0.09, frame=frame, glass='glass' if RNG.random() < 0.7 else 'curtain')


def clad(side, z0, z1, mat, s0=0.0, s1=None, step=9.0):
    """A plain wall in lifts at the floors."""
    marks = [z0, *[z for z in (F2, FLOORS[1], FLOORS[2], ROOF4) if z0 + 0.3 < z < z1 - 0.3], z1]
    for lo, hi in zip(marks, marks[1:]):
        holed(side, lo, hi, [], mat, s0, s1, step, lifts=False)


# ---- the south-east corner's voids -----------------------------------------------------------------
C0 = P[14]
S_LEN, E_LEN = 11.5, 9.2                          # how far the porch opens along each front
LS, LE = 8.2, 7.8                                 # and the lounge's glass over it
SA, EA = S_EAST.at(S_EAST.L - S_LEN), E_FACE.at(E_LEN)
VI = SA + EA - C0
LOUNGE0, LOUNGE1 = 8.75, 15.2

# ---- floors two to four: the outer fronts ------------------------------------------------------------
# The long south front, in two straight halves that meet at a bend.
s_end = S_EAST.L - S_LEN
for side, a, b in ((S_WEST, 0, S_WEST.L), (S_EAST, 0, s_end), (E_FACE, E_LEN, E_FACE.L)):
    clad(side, F2, TOP4 - 0.25, 'wall', a, b)
for side, a, b, lounge in ((S_EAST, s_end, S_EAST.L, S_EAST.L - LS), (E_FACE, 0, E_LEN, LE)):
    clad(side, PORCH + 0.25, LOUNGE0, 'wall', a, b)                                  # the brick under and over the lounge
    clad(side, LOUNGE1, TOP4 - 0.25, 'wall', a, b)
    q = (a, lounge) if side is S_EAST else (lounge, b)
    clad(side, LOUNGE0, LOUNGE1, 'wall', *q)
    face(side, a, b, PORCH, PORCH + 0.27, 'panel_blue', 0.04)                         # the porch's metal edge
    quad((*side.at(a), PORCH), (*side.at(b), PORCH), (*side.at(b, 0.04), PORCH), (*side.at(a, 0.04), PORCH), 'soffit')
for floor in FLOORS:
    face(S_WEST, 0.9, 5.6, floor + 0.7, floor + 2.75, 'pale', 0.02)
    room_strip(S_WEST, 0.9, 5.6, 2, floor)
    window(S_WEST, 7.0, 8.6, floor + 0.2, floor + 2.9, cols=2, rows=1, frame='panel_blue', glass='glass')
    for s0, n in ((11.6, 3), (22.4, 3), (33.2, 4)):
        room_strip(S_WEST, s0, s0 + (n - 1) * 3.45 + 1.35, n, floor)
    for s0, n in ((1.6, 3), (12.4, 3)):
        room_strip(S_EAST, s0, s0 + (n - 1) * 3.45 + 1.35, n, floor)
    room_strip(E_FACE, E_FACE.L - 9.9, E_FACE.L - 1.0, 3, floor)
for floor in FLOORS[1:]:
    room_strip(E_FACE, 9.9, 12.6, 1, floor, end=False)
face(E_FACE, 9.7, 12.8, F2 + 0.6, F2 + 2.75, 'panel_blue', 0.03)                      # the framed window over the porch's side
window(E_FACE, 9.9, 12.6, F2 + 0.8, F2 + 2.55, cols=3, rows=1, frame='frame', out=0.05)
for side, s in ((E_FACE, 14.6), (S_WEST, 10.4), (S_WEST, 21.2), (S_WEST, 32.0), (S_EAST, 11.2)):
    box(side, s - 0.13, s + 0.13, 0, 0.1, BAND, TOP4 - 0.2, 'pale', skip='BK')         # the pale joints down the brick

# The lounge: glass set back round the corner between blue-grey frames.
g0, g1 = S_EAST.part(S_EAST.L - LS, S_EAST.L, -1.0), E_FACE.part(0, LE, -1.0)
gc = meet(g0, g1)
gs, ge = Side(g0.a, gc), Side(gc, g1.b)
floor_ = [tuple(S_EAST.at(S_EAST.L - LS)), tuple(C0), tuple(E_FACE.at(LE)), tuple(ge.b), tuple(gc), tuple(gs.a)]
spread(floor_, LOUNGE0, 'panel_blue')
down(floor_, LOUNGE1, 'soffit')
for a, b in ((S_EAST.at(S_EAST.L - LS), gs.a), (ge.b, E_FACE.at(LE))):
    face(Side(a, b), 0, (b - a).length, LOUNGE0, LOUNGE1, 'panel_blue')
for e in (gs, ge):
    face(e, 0, e.L, LOUNGE0, LOUNGE1, 'panel_blue')
    m = 0.95
    for s0, s1, cols in ((0.12, m, 1), (m + 0.35, e.L - m - 0.35, 4), (e.L - m, e.L - 0.12, 1)):
        window(e, s0, s1, LOUNGE0 + 0.15, LOUNGE1 - 0.15, cols=cols, rows=2, bar=0.09, frame='frame', glass='glass')
for side, a, b in ((S_EAST, S_EAST.L - LS - 0.18, S_EAST.L), (E_FACE, 0, LE + 0.18)):
    for z0, z1 in ((LOUNGE0 - 0.18, LOUNGE0 + 0.03), (LOUNGE1 - 0.03, LOUNGE1 + 0.2)):
        face(side, a, b, z0, z1, 'panel_blue', 0.05)
    s = a if side is S_EAST else b
    face(side, *((s, s + 0.2) if side is S_EAST else (s - 0.2, s)), LOUNGE0, LOUNGE1, 'panel_blue', 0.05)

# The porch: its ceiling, and the second floor's glass looking over it.
down([tuple(SA), tuple(C0), tuple(EA), tuple(VI)], PORCH, 'soffit')
for e in (Side(SA, VI), Side(VI, EA)):
    face(e, 0, e.L, BAND, F2 + 0.05, 'blue', 0.0)
    face(e, 0, e.L, F2 + 0.05, PORCH, 'panel_blue')
    window(e, 0.4, e.L - 0.4, F2 + 0.1, PORCH - 0.08, cols=max(3, round(e.L / 1.6)), rows=1, bar=0.09, frame='frame', glass='glass')
for q, r in ((0.3, 0.3), (0.55, 0.62), (0.78, 0.36)):                                # its hanging lamps
    c = VI + (SA - VI) * r + (EA - VI) * q
    tube(c, 0.03, PORCH - 1.3, PORCH, 'rail', n=4, top=False)
    tube(c, 0.3, PORCH - 1.55, PORCH - 1.3, 'white', n=8, r1=0.08)
    poly([(c.x + 0.26 * math.cos(-a * math.pi / 3), c.y + 0.26 * math.sin(-a * math.pi / 3), PORCH - 1.54) for a in range(6)], 'light')

# The north-east: the quiet lounges' glass, and the long slanting front.
for side in (NE1, NE2, D_OUT, N_CORNER):
    clad(side, F2, TOP4 - 0.25, 'wall' if side in (D_OUT, N_CORNER) else 'blue')
for floor in FLOORS:
    lounge_glass(NE2, 0.4, NE2.L - 0.4, floor + 0.3, floor + 2.9, 4)
    for s0, n in ((1.2, 3), (12.4, 3)):
        room_strip(D_OUT, s0, s0 + (n - 1) * 3.6 + 1.35, n, floor)
    window(D_OUT, D_OUT.L - 1.9, D_OUT.L - 0.6, floor + 0.7, floor + 2.75)
    room_strip(N_CORNER, 1.0, N_CORNER.L - 1.0, 1, floor, end=False)
box(D_OUT, 10.4, 10.66, 0, 0.1, BAND, TOP4 - 0.2, 'pale', skip='BK')

# The north front, from its east end: brick with four rooms to a floor, the metal stair bay, the glass lounge.
BRICK_N, BAY_N = N_FACE.L - 10.3, N_FACE.L - 7.0
clad(N_FACE, F2, TOP4 - 0.25, 'wall', 0, BRICK_N)
clad(N_FACE, F2, TOP4 - 0.25, 'blue', BRICK_N, BAY_N)
clad(N_FACE, F2, TOP4 - 0.25, 'panel_blue', BAY_N, N_FACE.L)
for floor in FLOORS:
    face(N_FACE, 0.8, 1.95, floor + 0.7, floor + 2.75, 'pale', 0.02)
    face(N_FACE, 0.85, 1.4, floor + 0.7, floor + 2.75, 'dark', 0.035)
    room_strip(N_FACE, 1.95, 14.5, 4, floor, end=False)
    face(N_FACE, BRICK_N - 2.7, BRICK_N - 1.6, floor + 0.8, floor + 1.35, 'line', 0.04)
    box(N_FACE, BRICK_N - 2.75, BRICK_N - 1.55, 0, 0.3, floor + 2.95, floor + 3.12, 'panel_blue', skip='BK')
    window(N_FACE, BRICK_N + 0.8, BAY_N - 0.5, floor + 0.7, floor + 2.75, cols=2, rows=2, frame='frame')
for floor, groups in zip(FLOORS, (((0.35, 1.2, 1), (1.7, 3.3, 2), (3.8, 6.6, 2)), ((0.35, 3.35, 3), (3.9, 6.6, 2)), ((0.55, 1.8, 2), (2.45, 4.0, 2), (4.7, 6.55, 2)))):
    for a, b, n in groups:
        lounge_glass(N_FACE, BAY_N + a, BAY_N + b, floor + 0.35, floor + 2.7, n)
joints(N_FACE, BAY_N, N_FACE.L)

# The west ends: a glass lounge and a brick stair tower on each wing.
T2 = N_END.L - 6.4
clad(N_END, F2, TOP4 - 0.25, 'panel_blue', 0, T2)
for floor in FLOORS:
    for a, b, n in ((0.4, 4.6, 3), (5.1, T2 - 0.5, 3)):
        lounge_glass(N_END, a, b, floor + (0.4 if floor > F2 else 0.25), floor + 2.75, n)
TS = 6.2                                          # the south wing's tower, along the lounge's slanted front
clad(W_LOUNGE, F2, TOP4 - 0.25, 'panel_blue', TS, W_LOUNGE.L)
for floor in FLOORS:
    for a, b, n in ((TS + 0.4, TS + 4.4, 3), (TS + 4.8, W_LOUNGE.L - 0.4, 2)):
        lounge_glass(W_LOUNGE, a, b, floor + (0.4 if floor > F2 else 0.25), floor + 2.75, n)
clad(W_FACE, F2, TOP4 - 0.25, 'panel_blue', 0, 7.0)
joints(N_END, 0, T2)
joints(W_LOUNGE, TS, W_LOUNGE.L)
joints(W_FACE, 0, 7.0)
clad(W_FACE, F2, TOP4 - 0.25, 'wall', 7.0, W_FACE.L)
for floor in FLOORS:
    lounge_glass(W_FACE, 0.4, 6.6, floor + 0.55, floor + 2.7, 4)
    room_strip(W_FACE, 9.0, 13.8, 2, floor)
    room_strip(W_FACE, 16.0, 24.4, 3, floor)


def tower(corner_side, s0, s1, depth, top, slot, high):
    """A brick stair tower a little proud of its wall, right up past the top floor: a slot of glass up its
    middle and a strip of windows under its roof."""
    r = rect(corner_side, s0, s1, -depth, 0.12)
    for k, (a, b) in enumerate(zip(r, r[1:] + r[:1])):
        e = Side(a, b)
        clad(e, F2 - 1.2, top - 0.25, 'wall')
    parapet(r, top, top - 0.4, 'panel_blue', 'blue', w=0.25, over=0.05, lip=0.25, roof_mat='roof')
    e = corner_side.part(s0, s1, 0.12)
    a, b = slot
    face(e, a, b, 5.75, 15.0, 'panel_blue', 0.03)
    for floor in FLOORS:
        window(e, a + 0.12, b - 0.12, floor + 0.35, floor + 2.6, cols=2, rows=1, frame='frame', out=0.045)
    window(e, a + 0.55, b - 0.12, 5.75, 7.75, cols=1, rows=1, frame='white', out=0.07, glass='glass_dark')      # the door to the terrace
    window(e, *high, 17.0, 18.5, cols=3, rows=1, frame='frame')
    return e


tower(W_LOUNGE, 0.15, TS, 5.6, 20.05, (3.9, 5.8), (0.6, 4.4))
tower(N_END, T2, N_END.L + 0.05, 4.2, 20.05, (0.5, 2.2), (2.6, 5.8))

# ---- the courtyard's walls -----------------------------------------------------------------------------
clad(STAIR_E, F2, TOP4 - 0.25, 'tan')
for side in (N_COURT, D_COURT, S_COURT, S_COURT2):
    clad(side, F2 - 1.15, TOP4 - 0.25, 'tan')
for side in (LIFT_W, LIFT_S):
    clad(side, BAND, TOP4 - 0.25, 'wall')
for side in (KINK_A, KINK_B):
    clad(side, BAND, TOP4 - 0.25, 'tan')


def court_rooms(side, s0, s1, n):
    """White windows with a dark red panel beside each, floor over floor."""
    pitch = (s1 - s0) / n
    for floor in FLOORS:
        for k in range(n):
            a = s0 + (k + 0.5) * pitch - 1.1
            face(side, a, a + 0.8, floor + 0.7, floor + 2.1, 'red', 0.03)
            face(side, a, a + 0.8, floor + 2.1, floor + 2.7, 'white', 0.03)
            window(side, a + 0.85, a + 2.2, floor + 0.7, floor + 2.7)


court_rooms(N_COURT, 4.6, N_COURT.L - 0.6, 5)
court_rooms(D_COURT, 0.8, D_COURT.L - 1.0, 6)
court_rooms(S_COURT, 0.5, S_COURT.L - 0.3, 4)
court_rooms(S_COURT2, 0.5, S_COURT2.L - 0.6, 3)
court_rooms(STAIR_E, 0.4, 3.4, 1)
court_rooms(KINK_A, 0.6, KINK_A.L - 0.4, 2)
for floor in FLOORS:
    lounge_glass(KINK_B, 1.0, KINK_B.L - 1.0, floor + 0.5, floor + 2.7, 4)
    window(LIFT_W, 1.0, 2.6, floor + 0.4, floor + 2.7, cols=2, rows=1, frame='frame')
    window(LIFT_W, 4.0, 6.2, floor + 0.7, floor + 2.6, cols=2, rows=1, frame='frame')

# ---- the fourth floor's roof, and the metal-clad fifth ---------------------------------------------------
parapet([tuple(p) for p in P], TOP4, ROOF4, 'panel_blue', 'blue', w=0.3, over=0.05, lip=0.3, roof_mat='roof')
Q = [V(*p) for p in ((-8.0, 22.7), (-8.0, 19.6), (-12.3, 19.6), (-11.3, 8.0), (-8.0, 8.0), (-8.0, 10.2), (-2, 10.2), (-2, 8.0), (6, 8.0), (6, 10.2), (9.9, 10.2), (26.7, -1.2),
     (26.0, -3.4), (24.95, -10.5), (27.3, -13.7), (27.3, -16.4), (20.3, -16.9), (4, -16.6), (4, -15.1), (-2, -14.6), (-2, -16.0), (-9.2, -15.8), (-9.2, -14.0), (-12.6, -13.9),
     (-12.8, -4.9), (-17.6, -4.0), (-17.9, -6.0), (-23.2, -6.2), (-23.3, -8.0), (-26.9, -8.0), (-27.9, -27.4), (15.8, -29.8), (15.8, -21), (18.4, -21), (18.4, -29.6),
     (33.4, -27.2), (34.5, -21.4), (41.6, -20.6), (41.6, -17.7), (47.8, -17.5), (44.2, 0.4), (41.9, 1.0), (37.9, 6.0), (19.6, 18.7), (18.3, 17.0), (13.6, 14.0), (13.6, 22.7))]
QS = [Side(Q[i], Q[(i + 1) % len(Q)]) for i in range(len(Q))]
for e in QS:
    holed(e, ROOF4 - 0.05, TOP5 - 0.2, [], 'blue', step=9, lifts=False)
parapet([tuple(p) for p in Q], TOP5, ROOF5, 'panel_blue', 'blue', w=0.25, over=0.04, lip=0.22, roof_mat='roof')


def small_windows(e, n, s0=0.8, s1=None):
    s1 = e.L - 0.8 if s1 is None else s1
    for k in range(n):
        m = s0 + (k + 0.5) * (s1 - s0) / n
        window(e, m - 0.85, m + 0.85, 16.75, 18.35, cols=3, rows=1)


for i, n in ((7, 3), (9, 1), (10, 6), (17, 4), (18, 2), (20, 2), (22, 1), (30, 5), (31, 0), (34, 3), (39, 0), (43, 6), (45, 0), (len(Q) - 1, 0)):
    if n:
        small_windows(QS[i], n)
north5 = Side(Q[-1], Q[0])
for a, b in ((1.7, 3.3), (3.9, 5.9), (10.0, 12.2), (13.4, 15.6)):
    window(north5, a, b, 16.75, 18.35, cols=3, rows=1)
box(north5, 12.65, 12.95, 0, 0.35, ROOF4, TOP5 - 0.1, 'blue', skip='BK')
face(north5, 17.5, 19.3, 16.7, 18.4, 'line', 0.03)
for k in range(7):
    face(north5, 17.55, 19.25, 16.76 + k * 0.235, 16.86 + k * 0.235, 'pale', 0.05)
south5 = Side(Q[30], Q[31])
small_windows(south5, 11, 2.0, south5.L - 1.0)
e5 = Side(Q[39], Q[40])
face(e5, 8.0, 9.6, 16.6, 18.2, 'line', 0.05)
for k in range(6):
    face(e5, 8.05, 9.55, 16.7 + k * 0.25, 16.8 + k * 0.25, 'pale', 0.08)
box(e5, 9.9, 10.3, -0.2, 0.35, ROOF4, TOP5, 'blue', skip='B')
box(Side(V(26.6, -8.6), V(31.4, -4.6)), 0, 5.6, -0.2, 3.4, ROOF5 - 0.1, 21.1, 'blue', skip='B')      # the lift's head
FLAT = Side(V(-20, -20), V(40, -20))
for x, y, w, d, h in ((-6, -21, 3.4, 2.2, 1.1), (-22, -12, 3.2, 2.0, 1.1), (3, 16, 2.6, 2.4, 1.1), (30, 5, 2.8, 2.6, 1.1), (39, -9, 3, 2, 1.0)):
    unit(FLAT, x + 20, -(y + 20), w, d, ROOF5, h)
for x, y in ((-14, -24), (6, -25), (28, -20), (-3, 20), (24, 11)):
    tube(V(x, y), 0.2, ROOF5 - 0.1, ROOF5 + 0.8, 'kit', n=6)

# ---- the base: the ribbed band, its underside, and the ground floor behind the columns --------------------
for side, a, b in ((S_WEST, 0, S_WEST.L), (S_EAST, 0, s_end), (E_FACE, E_LEN, E_FACE.L), (NE1, 0, NE1.L), (NE2, 0, NE2.L), (D_OUT, 0, D_OUT.L),
                   (N_CORNER, 0, N_CORNER.L), (N_FACE, 0, N_FACE.L), (W_FACE, 0, W_FACE.L), (W_LOUNGE, W_LOUNGE.L - 2.6, W_LOUNGE.L)):
    holed(side, BAND, F2, [], 'blue', a, b, 9, 0.06, lifts=False)
    p, q = side.at(a, 0.06), side.at(b, 0.06)
    quad((*p, F2), (*q, F2), (*side.at(b), F2), (*side.at(a), F2), 'panel_blue')
    quad((*side.at(a), BAND), (*side.at(b), BAND), (*q, BAND), (*p, BAND), 'soffit')
    for m, n in ((side.at(a, -0.06), side.at(a, 0.06)), (side.at(b, 0.06), side.at(b, -0.06))):        # its ends
        quad((*m, BAND), (*n, BAND), (*n, F2), (*m, F2), 'blue')
down([tuple(p) for p in P[:14]] + [tuple(SA), tuple(VI), tuple(EA)] + [tuple(p) for p in P[15:]], BAND, 'soffit')


def plan(px, py):
    """A point on WSU's first-floor plan, as the model has it."""
    u, v = (px - 240) / 9.41, (520 - py) / 9.41
    c, s = math.cos(math.radians(-2.3)), math.sin(math.radians(-2.3))
    return V(-28.3 + u * c - v * s, -28.1 + u * s + v * c)


def glass_wall(e, z0, z1, pitch=1.75, doors=()):
    """The ground floor's tall glass on a low sill, down to the ground everywhere."""
    n = max(1, round(e.L / pitch))
    face(e, 0, e.L, ZB, z0 + 0.12, 'dark')
    face(e, 0, e.L, z0 + 0.12, z1, 'panel_blue')
    for k in range(n):
        a, b = e.L * k / n, e.L * (k + 1) / n
        g = 'glass' if RNG.random() < 0.75 else 'glass_dark'
        face(e, a + 0.05, b - 0.05, z0 + 0.2, z1 - 0.12, g, 0.02)
        if k in doors:
            face(e, a + 0.05, b - 0.05, z0 + 2.3, z0 + 2.42, 'frame', 0.04)
            face(e, (a + b) / 2 - 0.05, (a + b) / 2 + 0.05, z0 + 0.12, z0 + 2.3, 'frame', 0.04)
            for m in (-0.12, 0.12):
                face(e, (a + b) / 2 + m - 0.02, (a + b) / 2 + m + 0.02, z0 + 0.9, z0 + 1.5, 'white', 0.06)


def level(e):
    return max(ground(*e.a), ground(*e.b), ground(*e.at(e.L / 2)))


CAFE = [plan(*p) for p in ((258, 440), (258, 512), (535, 514), (650, 518), (708, 505), (697, 455), (690, 403), (580, 402), (578, 366), (345, 357))]
LOBBY = [plan(*p) if len(p) == 2 else V(*p[:2]) for p in ((585, 142), (700, 222), (655, 292), (735, 350), (808, 393), (922, 375), (893, 232), (865, 218), (805, 188), (770, 148), (705, 100), (700, 72), (612, 22), (-14.5, 23.1, 0), (-14.5, 8.6, 0), (500, 150))]   # its west end runs in under the terrace
for ring, glassy, doors in ((CAFE, (1, 2, 3, 4, 5), {1: (8,), 4: (1,)}), (LOBBY, (0, 1, 2, 3, 4, 5, 6, 7, 8, 9), {2: (2,), 0: (4,)})):
    for i, a in enumerate(ring):
        e = Side(a, ring[(i + 1) % len(ring)])
        if i in glassy:
            glass_wall(e, level(e), BAND, doors=doors.get(i, ()))
        else:
            holed(e, ZB, BAND, [], 'block', step=8, lifts=False)
north = Side(LOBBY[12], LOBBY[13])                # the north side's doors and windows, as BNBuilders' photo shows them
under = Side(V(-13.25, 24.4), V(-20.6, 24.4))     # and its last ones, in the wall under the terrace


def low_opening(x, w, kind):
    """A window, door or glass double door of the ground floor, centred `x` metres east."""
    e = under if x < -13.3 else north
    s, z = (V(x, 24) - e.a).dot(e.t), level(e)
    if kind == 'w':
        window(e, s - w / 2, s + w / 2, z + 0.65, z + 2.75, cols=1, rows=1, frame='frame', glass='curtain')
    elif kind == 'g':
        window(e, s - w / 2, s + w / 2, z + 0.05, z + 2.9, cols=2, rows=1, frame='white', glass='glass', bar=0.14)
        face(e, s - w / 2, s + w / 2, z + 2.35, z + 2.47, 'white', 0.08)
    else:
        face(e, s - w / 2, s + w / 2, z, z + 2.5, 'door', 0.04)


for x, w, kind in ((4.9, 0.85, 'w'), (3.6, 0.85, 'w'), (2.3, 0.85, 'w'), (-1.5, 1.0, 'd'), (-3.3, 1.1, 'w'), (-5.1, 1.1, 'w'), (-8.6, 2.2, 'g'),
                   (-11.9, 0.9, 'w'), (-14.1, 1.2, 'w'), (-15.9, 1.3, 'd'), (-18.6, 1.3, 'w')):
    low_opening(x, w, kind)
for s0, s1, h in ((6.0, 9.0, 2.0), (9.4, 12.9, 2.4), (13.1, 15.9, 1.9)):              # the green power cabinets outside
    z = min(ground(*N_FACE.at(s, 4)) for s in (s0, s1))
    box(N_FACE, s0, s1, 3.2, 4.7, z - 0.5, z + h, 'cabinet', skip='B')
    face(N_FACE.part(s0, s1, 4.7), (s1 - s0) / 2 - 0.03, (s1 - s0) / 2 + 0.03, z + 0.1, z + h - 0.1, 'line', 0.02)
for p in (V(-21.4, 25.6), V(-24.0, 24.6)):        # and two yellow bollards at the drive's corner
    tube(p, 0.12, ground(*p) - 0.4, ground(*p) + 1.15, 'yellow', n=6)


def inside(p, ring):
    c = False
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a.y > p.y) != (b.y > p.y) and p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x:
            c = not c
    return c


porch = [SA, C0, EA, VI]
for px, py in ((320, 519), (404, 520), (487, 522), (571, 523), (650, 522), (729, 505), (808, 488), (886, 463), (957, 449), (765, 440), (949, 376), (932, 300), (915, 230),
               (848, 176), (789, 138), (731, 100), (669, 60), (607, 19), (443, 17), (337, 17), (252, 284), (248, 350), (245, 408), (243, 516), (693, 395), (870, 412)):
    c = plan(px, py)
    if inside(c, P):
        tube(c, 0.34, ground(*c) - 0.8, PORCH if inside(c, porch) else BAND, 'concrete', n=10, top=False)

for s in (0.4, 6.9, 14.9, 21.7):                  # the north side's columns, from the photo
    c = N_FACE.at(s, -0.28)
    tube(c, 0.34, ground(*c) - 0.8, BAND, 'concrete', n=10, top=False)

# Timber steps to sit on, round the living room's corner.
seat = [LOBBY[4], LOBBY[5], LOBBY[5] + (LOBBY[6] - LOBBY[5]) * 0.62]
g = level(Side(seat[0], seat[1]))
STEPS = [(2.9, g - 1.5), (2.9, g + 0.32), (1.9, g + 0.32), (1.9, g + 0.64), (0.9, g + 0.64), (0.9, g + 0.96), (0.0, g + 0.96), (0.0, g - 1.5)]
sweep(seat, STEPS, ['concrete', 'timber', 'concrete', 'timber', 'concrete', 'timber', 'concrete'])
for e, s in ((Side(seat[0], seat[1]), 0.0), (Side(seat[1], seat[2]), (seat[2] - seat[1]).length)):       # their stepped ends
    for lo, hi, o0, o1 in ((-1.5, 0.32, 0.0, 2.9), (0.32, 0.64, 0.0, 1.9), (0.64, 0.96, 0.0, 0.9)):
        m, n = (e.at(s, o1), e.at(s, o0)) if s else (e.at(s, o0), e.at(s, o1))
        quad((*m, g + lo), (*n, g + lo), (*n, g + hi), (*m, g + hi), 'concrete')

# ---- the low roof along the south wing's courtyard side, and the bridge over the way in -------------------
DECK = 5.7
low = [V(13.0, -13.2), V(13.2, -15.7), V(-1.0, -14.3), V(-12.2, -13.7), V(-12.2, -11.4), V(5, -11.9)][::-1]
bridge = [V(17.4, -2.6), V(12.9, -12.0), V(13.3, -15.6), V(20.2, -15.6), V(26.9, -14.0), V(24.7, -10.5), V(26.2, -3.3), V(23.2, -1.3)]
for ring, solid in ((low, True), (bridge, False)):
    pts = [tuple(p) for p in ring]
    if sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    for a, b in zip(pts, pts[1:] + pts[:1]):
        e = Side(a, b)
        if solid:
            holed(e, ZB, BAND, [], 'block', step=8, lifts=False)
        holed(e, BAND, 6.5, [], 'blue', step=8, lifts=False)
    parapet(pts, 6.75, DECK, 'panel_blue', 'blue', w=0.22, over=0.04, lip=0.26, roof_mat='paver')
    if not solid:
        down(pts, BAND, 'soffit')
for e in (Side(V(13.0, -13.2), V(5, -11.9)), Side(V(5, -11.9), V(-12.2, -11.4))):
    z = level(e)
    n = max(2, round(e.L / 4.3))
    for k in range(n):
        window(e, (k + 0.5) * e.L / n - 1.1, (k + 0.5) * e.L / n + 1.1, z + 0.9, z + 2.9, cols=2, rows=1, frame='frame', glass='glass')
for c in (V(16.0, -6.5), V(19.6, -4.0)):
    tube(c, 0.3, ground(*c) - 0.8, BAND, 'concrete', n=10, top=False)

# ---- the terrace between the west ends, and the broad steps down from it -----------------------------------
T = [V(-20.6, 24.4), V(-24.3, 11.0), V(-24.6, -2.25), V(-12.55, -4.5), V(-12.4, -11.4), V(-8.8, -11.45), V(-8.6, -4.2), V(-5.0, -4.0), V(-5.0, 7.55), V(-11.65, 7.55), V(-13.25, 24.4)]
spread([tuple(p) for p in T], DECK, 'paver')
for i, (a, b) in enumerate(zip(T, T[1:] + T[:1])):
    if i in (2, 3, 8, 9):                         # against the building
        continue
    e = Side(a, b)
    holed(e, ZB, 4.5, [], 'block', step=7, lifts=False)
    face(e, 0, e.L, 4.5, DECK, 'blue' if i in (0, 1, 10) else 'concrete', 0.04)
    if i != 7:
        fence([e.at(0.05, -0.1), e.at(e.L - 0.05, -0.1)], DECK, 1.05, 'rail', step=1.0)
    if i in (0, 1, 10):
        quad((*e.at(0, 0.04), DECK), (*e.at(e.L, 0.04), DECK), (*e.at(e.L), DECK), (*e.at(0), DECK), 'panel_blue')
bike = Side(T[1], T[2])                           # the doors to the bicycle store under it
for s, w in ((2.0, 2.2), (8.6, 2.6)):
    z = level(bike)
    face(bike, s, s + w, z, z + 2.4, 'frame', 0.03)
    face(bike, s + 0.1, s + w - 0.1, z, z + 2.3, 'door', 0.05)
FAR = 4.6                                         # broad timber steps to sit on, down to the courtyard, and a stair beside them
foot = ground(FAR, 1.5) + 0.05


def flight(y0, y1, count, mat):
    """Steps down eastwards from the terrace, between two lines."""
    run = Side(V(0, y0), V(0, y1))
    rise = (DECK - foot) / (count + 1)
    for k in range(count):
        x0, x1 = -5.0 + (FAR + 5.0) * k / count, -5.0 + (FAR + 5.0) * (k + 1) / count
        z1 = DECK - rise * (k + 1)
        if k == 0:
            face(run, 0, run.L, z1, DECK, 'concrete', x0)
        quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), mat)
        face(run, 0, run.L, z1 - rise if k < count - 1 else ZB, z1, 'concrete', x1)
        for y, flip in ((y0, False), (y1, True)):
            e = Side(V(x0, y), V(x1, y))
            face(e.flip() if flip else e, 0, e.L, ZB, z1, 'concrete')


flight(-2.3, 4.9, 12, 'timber')
slope(V(-5.0, 4.9), V(FAR, 4.9), DECK, foot + 0.45, -0.9, 0.1, 'concrete')                 # a planted bank between them and the wall
quad((-5.0, 4.9, DECK), (FAR, 4.9, foot + 0.45), (FAR, 7.6, foot + 1.0), (-5.0, 7.6, DECK), 'soil')
quad((FAR, 4.9, ZB), (FAR, 7.6, ZB), (FAR, 7.6, foot + 1.0), (FAR, 4.9, foot + 0.45), 'concrete')
for k in range(5):
    x = -4.0 + k * 1.9
    tube(V(x, 6.3), 0.4, DECK - (DECK - foot - 0.7) * (x + 5) / (FAR + 5) - 0.1, DECK - (DECK - foot - 0.7) * (x + 5) / (FAR + 5) + 0.45, 'leaf', n=6, r1=0.2, turn=k)
flight(-4.0, -2.3, 24, 'concrete')
slope(V(-5.0, -4.0), V(FAR, -4.0), DECK, foot, -0.5, 0.55, 'concrete')                  # the stair's solid side and timber rail
slope(V(-5.0, -4.0), V(FAR, -4.0), DECK, foot, 0.95, 1.1, 'timber')

# The benches that run on from the steps, along the foot of the north wing, with a planted bed behind them.
g = foot
bank = [V(4.6, 7.6), P[2], P[2] + (P[3] - P[2]) * 0.47]
sweep(bank, [(3.5, g - 1.2), (3.5, g + 0.45), (2.6, g + 0.45), (2.6, g + 0.9), (1.7, g + 0.9), (1.7, g + 1.2), (0.0, g + 1.7), (0.0, g - 1.2)],
      ['concrete', 'timber', 'concrete', 'timber', 'concrete', 'soil', 'concrete'])
e = Side(bank[1], bank[2])
for lo, hi, o0, o1 in ((-1.2, 0.45, 0.0, 3.5), (0.45, 0.9, 0.0, 2.6), (0.9, 1.2, 0.0, 1.7)):
    m, n = e.at(e.L, o1), e.at(e.L, o0)
    quad((*m, g + lo), (*n, g + lo), (*n, g + hi), (*m, g + hi), 'concrete')
quad((*e.at(e.L, 1.7), g + 1.2), (*e.at(e.L), g + 1.2), (*e.at(e.L), g + 1.7), (*e.at(e.L, 1.7), g + 1.2), 'concrete')
for k in range(6):
    p = e.at(0.6 + k * (e.L - 1.4) / 5, 0.95)
    tube(p, 0.42, g + 1.3, g + 1.75 + 0.2 * (k % 2), 'leaf', n=6, r1=0.2, turn=k)

# The three-cornered bed with timber benches round it, in the middle of the court.
ring = [V(6.8, -4.6), V(15.0, -5.1), V(15.0, -2.6), V(11.4, -0.9), V(6.8, -3.4)]
edges = [Side(a, b) for a, b in zip(ring, ring[1:] + ring[:1])]
ins = [Side(e.at(0, -0.8), e.at(e.L, -0.8)) for e in edges]
ins[4] = Side(edges[4].at(0, -1.6), edges[4].at(edges[4].L, -1.6))                    # (its narrow end)
soil = [meet(ins[i - 1], ins[i]) for i in range(5)]
for i, e in enumerate(edges):
    face(e, 0, e.L, g - 0.8, g + 0.48, 'concrete')
    a, b = soil[i], soil[(i + 1) % 5]
    quad((*e.a, g + 0.48), (*e.b, g + 0.48), (*b, g + 0.48), (*a, g + 0.48), 'timber')
spread([tuple(p) for p in soil], g + 0.44, 'soil')
for x, y, h in ((9.9, -3.4, 0.5), (11.6, -2.9, 0.9), (13.2, -3.8, 0.6)):
    tube(V(x, y), 0.45, g + 0.44, g + 0.44 + h, 'leaf', n=6, r1=0.2, turn=x)

# The terrace's floor of timber tiles, its umbrellas, tables, chairs, planters and strung lamps.
spread([(-22.6, 4.0), (-10.2, 4.0), (-12.6, 14.0), (-21.0, 14.0)], DECK + 0.02, 'timber')


def round_table(x, y, umbrella):
    """A round table with four white chairs, some under a green umbrella."""
    c = V(x, y)
    tube(c, 0.55, DECK + 0.7, DECK + 0.76, 'pale', n=8)
    tube(c, 0.05, DECK, DECK + (2.3 if umbrella else 0.7), 'kit', n=4, top=False)
    if umbrella:
        tube(c, 1.45, DECK + 2.1, DECK + 2.65, 'green', n=8, r1=0.0)
        poly([(c.x + 1.44 * math.cos(-a * math.pi / 4), c.y + 1.44 * math.sin(-a * math.pi / 4), DECK + 2.1) for a in range(8)], 'green')
    for a in (0.4, 1.97, 3.54, 5.11):
        d = V(math.cos(a), math.sin(a))
        s = Side(c + d * 1.2 + V(d.y, -d.x) * 0.22, c + d * 1.2 - V(d.y, -d.x) * 0.22)
        box(s, 0, 0.44, -0.42, 0, DECK + 0.4, DECK + 0.46, 'white', skip='B')
        slope(s.a, s.b, DECK, DECK, 0.46, 0.85, 'white')


for x, y, u in ((-19.5, 1.4, True), (-15.2, 0.6, False), (-11.0, -0.6, True), (-9.0, 4.4, False)):
    round_table(x, y, u)
for x, y, turn in ((-20.4, 7.0, 0.3), (-18.4, 9.8, 2.4), (-15.0, 7.4, 1.2), (-14.8, 11.8, 4.0), (-18.8, 12.6, 5.2)):   # low green garden chairs
    d = V(math.cos(turn), math.sin(turn))
    s = Side(V(x, y), V(x, y) + d * 0.7)
    box(s, 0, 0.7, 0, 0.7, DECK + 0.02, DECK + 0.36, 'chair', skip='B')
    slope(s.a, s.b, DECK, DECK, 0.36, 0.95, 'chair')
for x, y in ((-22.6, 14.6), (-23.4, 5.2), (-14.4, 20.8), (-12.0, 4.6), (-7.0, 6.6)):
    s = Side(V(x - 0.8, y), V(x + 0.8, y))
    box(s, 0, 1.6, -0.4, 0.4, DECK, DECK + 0.65, 'line', skip='B')
    for d in (0.4, 1.2):
        tube(s.at(d), 0.42, DECK + 0.6, DECK + 1.3, 'leaf', n=6, r1=0.2, turn=x + d)
posts = [V(-9.2, -3.4), V(-23.6, 1.6), V(-8.6, 6.8), V(-22.4, 13.0)]
for c in posts:
    tube(c, 0.09, DECK, DECK + 4.6, 'kit', n=6)
for a, b in zip(posts, posts[1:]):
    slope(a, b, DECK + 4.5, DECK + 4.5, 0.0, 0.03, 'line')
    for k in (0.3, 0.7):
        c = a.lerp(b, k)
        tube(c, 0.3, DECK + 3.95, DECK + 4.25, 'white', n=6, r1=0.1)
        tube(c, 0.03, DECK + 4.25, DECK + 4.5, 'rail', n=3, top=False)
        poly([(c.x + 0.26 * math.cos(-j * math.pi / 3), c.y + 0.26 * math.sin(-j * math.pi / 3), DECK + 3.96) for j in range(6)], 'light')

# ---- the signs: the banner by the porch, and the Northside Commons wall --------------------------------------
b = V(59.8, -22.0)
g = ground(*b)
post = Side(b + V(0, -0.65), b + V(0, 0.65))      # its broad faces look east and west
box(post, 0, 1.3, -0.1, 0.1, g + 0.3, g + 6.3, 'crimson', skip='')
tube(post.at(1.42), 0.09, g - 0.5, g + 4.6, 'line', n=6)
for e in (post.part(0, 1.3, 0.1), post.flip().part(0, 1.3, 0.1)):
    text(e, 0.65, 0.02, g + 4.2, 'GLOBAL SCHOLARS HALL', 0.36, 'letters', turn=math.pi / 2, width=3.9)
wall = Side(V(1097.0 - 1028.63, 280.6 - 296.65), V(1105.3 - 1028.63, 286.8 - 296.65))    # looks south-east, over the street
g = max(ground(*wall.a), ground(*wall.b))
box(wall, 0, 7.6, -0.3, 0.3, g - 1.5, g + 0.5, 'concrete', skip='B')
box(wall, 7.6, wall.L, -0.4, 0.4, g - 1.5, g + 1.75, 'concrete', skip='B')
box(wall, 0.05, 7.6, -0.12, 0.12, g + 0.5, g + 1.75, 'sign', skip='B')
text(wall, 3.8, 0.14, g + 1.12, 'NORTHSIDE COMMONS', 0.5, 'letters', width=6.6)

finish('global_scholars_hall', MATS, os.path.abspath(__file__), high=9.0)
