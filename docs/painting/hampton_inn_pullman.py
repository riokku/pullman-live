# Builds the Hampton Inn by Hilton Pullman for Pullman Live (decision 0214): its true shape, painted in
# the storybook style.
#
# The three-storey hotel at 1190 Southeast Bishop Boulevard was a Holiday Inn Express until its 2024
# conversion. The outline is OpenStreetMap's, the ground the lidar survey's, the roofs from the aerial
# view, and its look from the hotel's own 2024 photos of its north and south sides, by day and at night:
#   - an L of golden and brown lap siding over tan stone, under low charcoal shingle roofs;
#   - gabled bays in dark slate siding with white edges and timber trusses;
#   - white windows with small panes, each room's air unit under its window;
#   - the square tower at the east end with Hampton Inn on it, on a stone foot;
#   - the drive-through canopy on four stone columns, with 'welcome' on its beam;
#   - the bar's terrace on the north-east corner: timber pergola, stone planters full of flowers;
#   - the flagpole in the bed beside the canopy.
#
# Estimates, not seen in any photo: the west wing's west and south sides, and the exact number of windows.
#
# usage: blender -b --python-exit-code 1 -P hampton_inn_pullman.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 791,1662 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/hampton_inn_pullman.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit, Side, centre_of  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]

K = Kit('hampton_inn_pullman', GROUND, (792.37, 1662.4), {
    'gold': ('siding', (0.62, 0.4, 0.17)),         # the golden siding of the end walls
    'brown': ('siding', (0.36, 0.25, 0.145)),      # the long walls
    'slate': ('siding', (0.105, 0.1, 0.115)),      # the gabled bays
    'band': ('shingle', (0.2, 0.145, 0.105)),      # the shingled band between the white lines
    'stone': ('stone', (0.6, 0.41, 0.235)),        # the tan ledge stone
    'cap': ('trim', (0.66, 0.55, 0.4)),            # the stone's caps
    'white': ('trim', (0.82, 0.81, 0.77)),
    'roof': ('shingle', (0.085, 0.088, 0.1)),
    'ridge': ('trim', (0.16, 0.165, 0.18)),
    'soffit': ('trim', (0.5, 0.43, 0.33)),
    'timber': ('wood', (0.2, 0.075, 0.035)),
    'beam': ('trim', (0.115, 0.075, 0.05)),        # the canopy's brown beams
    'unit': ('trim', (0.2, 0.17, 0.14)),           # the rooms' air units
    'flat': ('flat_roof', (0.72, 0.71, 0.66)),
    'pole': ('trim', (0.75, 0.76, 0.76)),
    'red': ('trim', (0.5, 0.02, 0.03)),
    'blue': ('trim', (0.02, 0.03, 0.16)),
    'pink': ('trim', (0.72, 0.06, 0.32)),          # the terrace's petunias
    'leaf': ('trim', (0.09, 0.2, 0.05)),
    'glass': ('glass', (0.1, 0.17, 0.21)),
    'glass_dark': ('glass', (0.05, 0.09, 0.11)),
    'sign': ('lamp', (1.0, 0.95, 0.88)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=1190, high=10.0, dark=0.4)

F = 0.35                     # the ground floor
STOREY = 2.9
EAVE = F + 3 * STOREY - 0.1
PITCH = 0.34
OV = 0.8                     # how far the eaves stand out


def H(u, v):
    """The hotel's own directions: u along the main wing (a little south of east), v south, from its north-west corner."""
    return (750.5 + 0.9941 * u - 0.1085 * v, 1650.7 + 0.1085 * u + 0.9941 * v)


def ring(u0, u1, v0, v1):
    return [H(u0, v0), H(u1, v0), H(u1, v1), H(u0, v1)]


def side(u0, v0, u1, v1, inside):
    return Side(K, H(u0, v0), H(u1, v1), H(*inside))


def room(s, m, floor, w=1.55):
    """A room's window with its white frame, small panes and the air unit under it."""
    h = F + floor * STOREY + 0.95
    s.window(m - w / 2, m + w / 2, h, h + 1.45, cols=2, rows=2, frame='white', bar=0.06, trim=0.13)
    s.quad(m - 0.5, m + 0.5, h - 0.6, h - 0.24, 0.06, 'unit')


def face(s, spots, siding, floors=(0, 1, 2), lo=0.0, hi=None):
    """A long wall: siding over a stone foot, a white line between the storeys, and rooms at `spots`."""
    hi = s.L if hi is None else hi
    s.wall(None, EAVE - 0.2, siding, lo, hi)
    s.foot(0.75, 0.13, 'stone', lo, hi)
    s.quad(lo, hi, F + STOREY - 0.1, F + STOREY + 0.08, 0.05, 'white')
    for m in spots:
        for f in floors:
            room(s, m, f)


def corner(s, at, top=EAVE - 0.2):
    """A white corner board."""
    s.quad(at - 0.14, at + 0.14, K.ground(*s.at(at)) + 0.75, top, 0.07, 'white')


def bracket(s, at, top, out=0.95):
    """A timber knee brace under an eave: post, arm and strut."""
    a = s.at(at, 0.12)
    b = s.at(at, out)
    K.bar((*s.at(at, 0.0), top), (*b, top), 0.2, 0.2, 'timber')
    K.bar((*a, top - 1.15), (*b, top - 0.12), 0.18, 0.2, 'timber')
    s.band(top - 1.3, top - 0.2, 0.16, 'timber', at - 0.12, at + 0.12, top=False)


def gable(s, m, w, out):
    """A gabled bay standing `out` metres proud of the wall `s`, centred at m: slate siding, two rooms to a
    floor, white edges, and a timber truss under the point of its roof."""
    a, b = m - w / 2, m + w / 2
    inner = s.at(m, -5)
    front = Side(K, s.at(a, out), s.at(b, out), inner)
    face(front, (w * 0.27, w * 0.73), 'slate')
    for q in (a, b):
        cheek = Side(K, s.at(q, -0.05), s.at(q, out), s.at(m, 0))
        cheek.wall(None, EAVE - 0.2, 'slate')
    for q in (0.0, front.L):
        corner(front, min(max(q, 0.14), front.L - 0.14))
    rise = (w / 2 + 0.7) * 0.5
    top = EAVE + rise
    n = 0.55                                         # the bay's own eaves
    back = -(rise / PITCH) - 0.2 + OV
    peak = s.at(m, out + n)
    K.poly([(*front.at(0), EAVE - 0.2), (*front.at(w), EAVE - 0.2), (*front.at(w), EAVE + 0.1), (*front.at(w / 2), top - 0.12), (*front.at(0), EAVE + 0.1)],
           'slate', (s.n.x, s.n.y, 0))
    for sg in (-1, 1):
        e = m + sg * (w / 2 + 0.7)
        foot, far = s.at(e, out + n), s.at(e, OV - 0.05)
        K.up([(*foot, EAVE), (*peak, top), (*s.at(m, back), top), (*far, EAVE)], 'roof')
        K.poly([(*foot, EAVE - 0.24), (*peak, top - 0.24), (*peak, top + 0.03), (*foot, EAVE + 0.03)], 'white', (s.n.x, s.n.y, 0))
        K.down([(*foot, EAVE - 0.22), (*peak, top - 0.22), (*front.at(w / 2), top - 0.22), (*s.at(e, out), EAVE - 0.22)], 'soffit')
        K.poly([(*foot, EAVE - 0.24), (*s.at(e, 0), EAVE - 0.24), (*s.at(e, 0), EAVE), (*foot, EAVE)], 'white', (s.t.x * sg, s.t.y * sg, 0))
        # the truss: a sloping timber each side of a post
        K.bar((*s.at(m + sg * (w / 2 - 0.3), out + 0.3), EAVE + 0.12), (*s.at(m + sg * 0.1, out + 0.3), top - 0.5), 0.24, 0.24, 'timber')
        front.band(EAVE - 1.35, EAVE - 0.1, 0.35, 'timber', w / 2 + sg * (w / 2 - 0.3) - 0.13, w / 2 + sg * (w / 2 - 0.3) + 0.13, top=False)
    front.band(EAVE - 0.12, EAVE + 0.16, 0.4, 'timber', 0.1, w - 0.1)
    front.quad(w / 2 - 0.13, w / 2 + 0.13, EAVE + 0.1, top - 0.5, 0.36, 'timber')
    K.ridge((*peak, top), (*s.at(m, back), top), 'ridge', 0.3)


# ---- 1. the main wing -----------------------------------------------------------------------------------
N0, S0, W0, E0 = -3.7, 16.1, 0.8, 79.9
MID = (40, 6)
north = side(W0, N0, E0, N0, MID)
bays_n = [(17.0, 10.0, 1.4), (32.6, 9.6, 1.2), (48.1, 10.0, 1.2), (63.5, 10.0, 1.2)]        # middle (u), width, how far out
spots, taken = [], [(u - w / 2 - 0.6, u + w / 2 + 0.6) for u, w, _ in bays_n]
for u in (3.2, 7.2, 10.6, 24.7, 40.4, 55.8, 71.2, 74.7, 78.0):
    spots.append(u - W0)
face(north, spots, 'brown')
for u, w, out in bays_n:
    gable(north, u - W0, w, out)
south = side(W0, S0, E0, S0, MID)
face(south, [u - W0 for u in (25.4, 38.9, 42.3, 45.4)], 'brown', lo=22.3 - W0, hi=47 - W0)
face(south, [u - W0 for u in (59.4, 62.8, 66.4, 70.0, 73.6, 77.2)], 'brown', floors=(1, 2), lo=47 - W0)
gable(south, 32.6 - W0, 9.4, 1.0)
gable(south, 52.4 - W0, 9.4, 1.2)
west = side(W0, N0, W0, S0, MID)
face(west, (3.4, 7.2, 12.6, 16.4), 'gold')
east = side(E0, N0, E0, S0, MID)
# the east end: stone below, golden siding above, a shingled band between white lines
east.wall(None, F + STOREY + 0.1, 'stone')
east.wall(F + STOREY + 0.1, EAVE - 0.2, 'gold')
east.band(F + STOREY - 0.02, F + STOREY + 0.18, 0.12, 'cap', ends=False)
east.quad(0, east.L, F + 5.7, F + 6.7, 0.05, 'band')
for h in (F + 5.6, F + 6.7):
    east.quad(0, east.L, h, h + 0.12, 0.08, 'white')
for s in (2.0, 13.6, 17.6):
    east.window(s - 0.85, s + 0.85, F + 0.75, F + 2.35, cols=3, rows=3, frame='white', bar=0.05)
for s in (0.15, east.L - 0.15):
    corner(east, s)
for s in (1.0, 9.0, east.L - 1.0):
    bracket(east, s, EAVE - 0.35)
for s, m in ((north, 0.16), (north, north.L - 0.16), (south, south.L - 0.16), (west, 0.16)):
    corner(s, m)
bracket(north, north.L - 0.9, EAVE - 0.35)
bracket(south, south.L - 0.9, EAVE - 0.35)
half = (S0 - N0) / 2 + OV
RISE = half * PITCH
vm = (S0 + N0) / 2
main = [H(W0 - OV, N0 - OV), H(E0 + OV, N0 - OV), H(E0 + OV, S0 + OV), H(W0 - OV, S0 + OV)]
K.pyramid(main, EAVE, (H(W0 + 9.0, vm), H(E0 - 9.0, vm)), RISE, 'roof', 'ridge', depth=0.26, fascia='white')

# ---- 2. the west wing ------------------------------------------------------------------------------------
WU0, WU1, WV = 0.8, 23.0, 52.0
c = (12, 34)
w_w = side(WU0, S0, WU0, WV, c)
w_e = side(WU1, S0, WU1, WV, c)
w_s = side(WU0, WV, WU1, WV, c)
face(w_w, (2.6, 14.0, 17.8, 29.8, 33.6), 'brown')
gable(w_w, 8.3, 8.8, 0.8)
gable(w_w, 23.8, 8.8, 0.8)
face(w_e, (3.0, 6.5, 18.6, 22.2, 33.8), 'gold')
gable(w_e, 12.6, 8.8, 1.0)
gable(w_e, 28.0, 8.8, 1.0)
face(w_s, (2.6, 19.6), 'gold')
face(w_s, (6.6, 15.6), 'gold', floors=(1, 2), lo=5, hi=17)
w_s.window(9.6, 12.6, F + STOREY + 0.6, F + 2 * STOREY + 1.9, cols=3, rows=4, frame='white')
for s, m in ((w_w, w_w.L - 0.16), (w_e, w_e.L - 0.16), (w_s, 0.16), (w_s, w_s.L - 0.16)):
    corner(s, m)
wing = [H(WU0 - OV, S0 - 9.0), H(WU0 - OV, WV + OV), H(WU1 + OV, WV + OV), H(WU1 + OV, S0 - 9.0)]
um = (WU0 + WU1) / 2
wr = ((WU1 - WU0) / 2 + OV) * PITCH
K.pyramid(wing, EAVE - 0.02, (H(um, S0 - 6.0), H(um, WV - 9.6)), wr, 'roof', 'ridge', depth=0.24, fascia='white', skip=(3,))
# the door at its south end, under a little gabled porch
g = K.ground(*w_s.at(11.1, 1))
w_s.window(9.9, 12.3, g + 0.05, g + 2.3, cols=2, frame='white', glass='glass')
p0, p1, pm = w_s.at(8.6, 2.4), w_s.at(13.6, 2.4), w_s.at(11.1, 2.4)
q0, q1, qm = w_s.at(8.6, 0), w_s.at(13.6, 0), w_s.at(11.1, 0)
for p, q in ((p0, q0), (p1, q1)):
    K.up([(*p, g + 2.8), (*pm, g + 4.0), (*qm, g + 4.0), (*q, g + 2.8)], 'roof')
    K.down([(*p, g + 2.75), (*pm, g + 3.95), (*qm, g + 3.95), (*q, g + 2.75)], 'soffit')
K.poly([(*p0, g + 2.6), (*p1, g + 2.6), (*p1, g + 2.8), (*pm, g + 4.0), (*p0, g + 2.8)], 'slate', (w_s.n.x, w_s.n.y, 0))
for s in (9.0, 13.2):
    x, z = w_s.at(s, 2.1)
    K.box([(x - .28, z - .28), (x + .28, z - .28), (x + .28, z + .28), (x - .28, z + .28)], None, g + 2.6, 'stone', top=False)

# ---- 3. the low rooms along the garden --------------------------------------------------------------------
for u0, u1, v1 in ((47.2, 64.2, 18.7), (64.2, 78.0, 17.9)):
    f = side(u0, v1, u1, v1, (60, 10))
    f.wall(None, F + 2.8, 'stone')
    n = 4 if u0 < 60 else 3
    for i in range(n):
        m = f.L * (i + 0.5) / n
        f.window(m - 1.3, m + 1.3, F + 0.45, F + 2.35, cols=4, rows=2, frame='white', bar=0.05, glass='glass')
    for u in (u0, u1):
        side(u, S0, u, v1, ((u0 + u1) / 2, 10)).wall(None, F + 3.0, 'stone')
    r = [H(u0 - 0.4, S0), H(u1 + 0.4, S0), H(u1 + 0.4, v1 + 0.7), H(u0 - 0.4, v1 + 0.7)]
    K.up([(*r[0], F + 3.75), (*r[1], F + 3.75), (*r[2], F + 2.9), (*r[3], F + 2.9)], 'roof')
    e = Side(K, r[3], r[2], r[0])
    e.quad(0, e.L, F + 2.65, F + 2.92, 0.0, 'white')
    K.down([(*r[3], F + 2.66), (*r[2], F + 2.66), (*H(u1 + 0.4, S0), F + 2.66), (*H(u0 - 0.4, S0), F + 2.66)], 'soffit')

# ---- 4. the tower ---------------------------------------------------------------------------------------------
TU, TV0, TV1 = 81.3, -0.2, 6.4
TE = EAVE + 2.75
t = ring(74.6, TU, TV0, TV1)
tc = centre_of(t)
ts = [Side(K, p, q, tc) for p, q in zip(t, t[1:] + t[:1])]
for i, s in enumerate(ts):
    s.wall(EAVE - 1.0, TE - 0.1, 'brown')
    s.quad(0, s.L, TE - 0.85, TE - 0.7, 0.07, 'white')
for s in (ts[0], ts[1], ts[2]):
    s.wall(None, F + 6.4, 'stone') if s is ts[1] else s.wall(None, F + 6.4, 'stone', max(0, s.L - 1.6) if s is ts[0] else 0, s.L if s is ts[0] else 1.6)
    s.wall(F + 6.4, EAVE - 0.9, 'brown')
face_e = ts[1]
face_e.band(F + 6.3, F + 6.55, 0.16, 'cap', -0.1, face_e.L + 0.1)
face_e.quad(1.3, face_e.L - 1.3, F + 6.6, TE - 0.9, 0.07, 'gold')
for s in (1.3, face_e.L - 1.3, 0.14, face_e.L - 0.14):
    face_e.quad(s - 0.1, s + 0.1, F + 6.55, TE - 0.7, 0.11, 'white')
face_e.quad(1.7, face_e.L - 1.7, F + 4.5, F + 5.9, 0.06, 'gold')
for s in ts[:3]:
    for m in (0.7, s.L - 0.7):
        bracket(s, m, TE - 0.32, 0.8)
K.pyramid([H(74.6 - 0.95, TV0 - 0.95), H(TU + 0.95, TV0 - 0.95), H(TU + 0.95, TV1 + 0.95), H(74.6 - 0.95, TV1 + 0.95)], TE, (tc, tc), 1.7, 'roof', 'ridge',
          depth=0.28, fascia='white')
face_e.letters('Hampton', face_e.L / 2, F + 8.75, 1.15, 0.2, 'sign', shear=0.25, width=3.7)
face_e.letters('Inn', face_e.L / 2, F + 7.65, 1.15, 0.2, 'sign', shear=0.25, width=1.5)
for s in (0.72, face_e.L - 0.72):
    x, z = face_e.at(s, 0.25)
    K.ball(x, z, F + 7.2, 0.2, 'lamp', segs=5, rings=3)

# ---- 5. the drive-through canopy ---------------------------------------------------------------------------
CU0, CU1, CV0, CV1 = 81.4, 92.0, 1.4, 11.4
g = K.ground(*H(86, 6))
BOT, TOPB = g + 3.75, g + 4.6
can = ring(CU0, CU1, CV0, CV1)
cc = centre_of(can)
roof_c = ring(CU0 - 0.1, CU1 + 0.9, CV0 - 0.9, CV1 + 0.9)
K.pyramid(roof_c, TOPB + 0.05, (H(85.0, 6.4), H(88.6, 6.4)), 2.1, 'roof', 'ridge', depth=0.28, fascia='white', skip=())
K.flat(can, BOT + 0.35, 'soffit', up=False)
for i, (p, q) in enumerate(zip(can, can[1:] + can[:1])):
    b = Side(K, p, q, cc)
    b.wall(BOT, TOPB - 0.15, 'beam')
    inner = Side(K, b.at(0, -0.45), b.at(b.L, -0.45), b.at(b.L / 2, 5))
    inner.wall(BOT, BOT + 0.35, 'beam')
    K.down([(*b.at(0), BOT), (*b.at(b.L), BOT), (*b.at(b.L, -0.45), BOT), (*b.at(0, -0.45), BOT)], 'beam')
    if i == 0:                                        # the side that faces the way in
        b.letters('welcome', b.L * (0.62 if b.a.x < b.b.x else 0.38), BOT + 0.1, 0.62, 0.05, 'sign', width=1.9)
for u in (CU0 + 1.0, CU1 - 0.75):
    for v in (CV0 + 0.75, CV1 - 0.75):
        q = ring(u - 0.62, u + 0.62, v - 0.62, v + 0.62)
        K.box(q, None, BOT - 0.12, 'stone', top=False)
        K.box(ring(u - 0.7, u + 0.7, v - 0.7, v + 0.7), BOT - 0.14, BOT, 'cap', bottom=True)
        for du, dv in ((0.7, 0), (0, -0.7 if v < 6 else 0.7)):
            K.ball(*H(u + du, v + dv), g + 2.5, 0.17, 'lamp', segs=5, rings=3, squash=1.4)
for u, v in ((84.4, 6.4), (88.6, 6.4)):
    K.ball(*H(u, v), BOT + 0.3, 0.24, 'lamp', segs=5, rings=3, squash=0.5)
# the doors under it
door = side(E0, 4.6, E0, 11.2, (70, 7))
door.band(g + 2.75, g + 3.0, 0.5, 'beam')
door.window(0.6, 6.0, g + 0.05, g + 2.65, cols=4, rows=1, frame='white', glass='glass', bar=0.12)

# ---- 6. the bar's terrace: pergola, low room and flower planters ----------------------------------------------
b = side(60.0, N0, 80.0, N0, (70, 5))                 # along the north wall
g = K.ground(*H(72, -7))
low = [H(60.5, -4.6), H(66.0, -4.6), H(66.0, -8.2), H(60.5, -8.2)]
lc = centre_of(low)
for p, q in zip(low, low[1:] + low[:1]):
    s = Side(K, p, q, lc)
    s.wall(None, g + 3.1, 'gold')
    s.foot(0.75, 0.12, 'stone')
    s.band(g + 3.0, g + 3.35, 0.35, 'white', -0.35, s.L + 0.35, ends=False)
    if (s.a.y + s.b.y) / 2 < lc[1] - 1 or (s.a.x + s.b.x) / 2 > lc[0] + 1:
        for m in (s.L * 0.28, s.L * 0.72):
            s.window(m - 0.6, m + 0.6, g + 0.5, g + 2.5, cols=2, rows=3, frame='white', glass='glass', bar=0.06)
K.up([(*q, g + 3.35) for q in ring(60.15, 66.35, -8.55, -4.25)], 'flat')
posts = [(67.0, -8.4), (72.0, -8.4), (77.2, -8.4), (80.8, -8.4), (80.8, -1.6)]
for u, v in posts:
    K.box(ring(u - 0.42, u + 0.42, v - 0.42, v + 0.42), None, g + 1.05, 'stone', top='cap')
    K.box(ring(u - 0.14, u + 0.14, v - 0.14, v + 0.14), g + 1.05, g + 3.0, 'timber', top=False)
K.bar((*H(66.4, -8.4), g + 3.25), (*H(81.4, -8.4), g + 3.25), 0.24, 0.3, 'timber')
K.bar((*H(80.8, -8.8), g + 3.25), (*H(80.8, -1.1), g + 3.25), 0.24, 0.3, 'timber')
for i in range(14):                                   # rafters, rising to the wall
    u = 67.0 + i * 1.05
    K.bar((*H(u, -9.2), g + 3.4), (*H(u, N0 + 0.05 if u < 79.8 else -3.0), g + 4.0), 0.14, 0.24, 'timber')
for u0, u1, v0, v1 in ((66.8, 77.4, -9.3, -8.7), (77.4, 78.0, -9.3, -6.6)):
    q = ring(u0, u1, v0, v1)
    K.box(q, None, g + 0.95, 'stone', top='leaf')
n = 9
for i in range(n):                                    # petunias spilling over the planters
    u = 67.4 + i * 1.18
    K.ball(*H(u, -9.05), g + 1.05, 0.52, 'pink' if i % 3 else 'leaf', segs=5, rings=3, squash=0.62)
for u in (69.5, 74.6, 79.3):                          # hanging baskets
    K.ball(*H(u, -8.6), g + 2.3, 0.4, 'pink', segs=5, rings=3, squash=0.8)
for i in range(8):                                    # a string of bulbs under the pergola
    K.ball(*H(68 + i * 1.9, -6.6), g + 3.15, 0.09, 'lamp', segs=4, rings=2)

# ---- 7. the flagpole --------------------------------------------------------------------------------------------
fx, fz = H(94.6, 11.8)
g = K.ground(fx, fz)
r = 0.09
K.box([(fx - r, fz - r), (fx + r, fz - r), (fx + r, fz + r), (fx - r, fz + r)], None, g + 13.6, 'pole')
K.ball(fx, fz, g + 13.75, 0.2, 'cap', segs=5, rings=3)
FW, FH, FZ = 3.6, 2.0, g + 11.4
flag = Side(K, (fx + r, fz), (fx + r + FW, fz + 0.9), (fx, fz + 9))
for sgn in (1, -1):
    def panel(s0, s1, h0, h1, out, mat):
        p, q = flag.at(s0, out * sgn), flag.at(s1, out * sgn)
        K.poly([(*p, FZ + h0), (*q, FZ + h0), (*q, FZ + h1), (*p, FZ + h1)], mat, (flag.n.x * sgn, flag.n.y * sgn, 0))
    panel(0, flag.L, 0, FH, 0.01, 'white')
    for i in range(0, 13, 2):
        panel(0, flag.L, FH * i / 13, FH * (i + 1) / 13, 0.03, 'red')
    panel(0, flag.L * 0.4, FH * 6 / 13, FH, 0.05, 'blue')
    for i in range(4):
        for j in range(3):
            panel(0.16 + i * 0.36, 0.28 + i * 0.36, FH * 6 / 13 + 0.16 + j * 0.32, FH * 6 / 13 + 0.28 + j * 0.32, 0.07, 'white')

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
