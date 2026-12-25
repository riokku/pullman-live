# Builds Village Centre Cinemas for Pullman Live (decision 0250).
#
# Its shape is measured from the 2024 lidar survey's own points: the hall's outline and flat roof, the curved front with
# its cornice in steps, the arched canopy over the doors, the awnings either side, the sign tower and the machines on the
# roof. Three photos (one from Cinema Treasures, two from the Daily Evergreen, 2024) gave the front: two rows of dark-framed
# glass round the curve, pale panels between grey-blue piers, the slate cornice, the canopy's nested arches with their
# neon and a green edge, yellow VILLAGE CENTRE letters along the arch, red CINEMAS letters down a white lattice, green
# metal awnings on brackets, poster cases, round wall lamps and diamond ornaments.
# Estimates: the ends and the back, kept to the same piers and panels, and the exit doors there.
#
# usage: python -I village_centre_cinemas.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Village Centre Cinemas" --grid 3 --margin 18 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/village_centre_cinemas.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(981.26, 2066.04, 30.91)
MATS = {
    'wall': ('flat_roof', rgb(250, 243, 228)),
    'pier': ('flat_roof', rgb(174, 180, 198)),
    'panel': ('flat_roof', rgb(250, 250, 246)),
    'joint': ('trim', rgb(200, 196, 188)),
    'block': ('stone', rgb(196, 184, 164)),
    'slate': ('siding', rgb(112, 124, 142)),
    'slate2': ('trim', rgb(142, 154, 170)),
    'flat': ('flat_roof', rgb(238, 238, 232)),
    'cream': ('flat_roof', rgb(236, 226, 210)),
    'cream2': ('flat_roof', rgb(214, 202, 186)),
    'green': ('trim', rgb(30, 116, 98)),
    'green2': ('siding', rgb(38, 128, 108)),
    'white': ('trim', rgb(248, 248, 246)),
    'yellow': ('lamp', rgb(250, 214, 60)),
    'red': ('lamp', rgb(214, 28, 56)),
    'gold': ('trim', rgb(214, 170, 72)),
    'neon_y': ('lamp', rgb(255, 208, 64)),
    'neon_r': ('lamp', rgb(255, 64, 56)),
    'neon_w': ('lamp', rgb(150, 190, 255)),
    'light': ('lamp', rgb(244, 248, 255)),
    'poster': ('lamp', rgb(226, 214, 190)),
    'poster2': ('trim', rgb(70, 92, 128)),
    'poster3': ('trim', rgb(150, 66, 56)),
    'frame': ('iron', rgb(52, 56, 64)),
    'kit': ('iron', rgb(170, 174, 172)),
    'line': ('iron', rgb(84, 90, 96)),
    'door': ('trim', rgb(150, 150, 156)),
    'glass': ('glass', rgb(92, 124, 146)),
    'glass_dark': ('glass', rgb(48, 66, 82)),
}
P = turned(987.0, 2070.0, 41.5)           # along the front from its north-west end, and back from it (the front faces -d)
G0 = up(31.05)                             # the walk in front
SILL, HEAD, TOP, STEP1, STEP2 = up(34.5), up(39.45), up(40.4), up(40.85), up(41.3)
flat = Side(P(0, 0), P(1, 0))


def cornice(points, top, lid=True):
    """The slate cornice: four overlapping bands, each a little prouder than the one below."""
    n = 3
    h = 0.95 / n
    prof = [(0.0, top - 0.95)]
    for k in range(n): prof += [(0.1 + 0.07 * k, top - 0.95 + h * k), (0.13 + 0.07 * k, top - 0.95 + h * (k + 1))]
    if lid: prof += [(0.0, top)]
    mats = []
    for k in range(len(prof) - 1): mats.append('slate' if k % 2 else 'slate2')
    sweep(points, prof, mats, ends='slate')


def grid(sd, s0, s1, z0, z1, every=1.6, level=2.2):
    """The fine joints between the panels."""
    n = max(1, round((s1 - s0) / every))
    for k in range(1, n): face(sd, s0 + (s1 - s0) * k / n - 0.02, s0 + (s1 - s0) * k / n + 0.02, z0, z1, 'joint', 0.012)
    m = max(1, round((z1 - z0) / level))
    for k in range(1, m): face(sd, s0, s1, z0 + (z1 - z0) * k / m - 0.02, z0 + (z1 - z0) * k / m + 0.02, 'joint', 0.012)


def hall(p, q, exits=(), piers=True):
    """A side of the hall: a block foot, pale panels between grey-blue piers, the cornice."""
    sd = Side(p, q)
    g = min(seen(sd, 0), seen(sd, sd.L)) - 0.8
    holes = [(s - 0.95, s + 0.95, seen(sd, s) + 0.04, seen(sd, s) + 2.3) for s in exits]
    holed(sd, g, up(32.6), holes, 'block', step=12, lifts=False)
    holed(sd, up(32.6), TOP, holes, 'wall', step=12)
    face(sd, 0, sd.L, TOP - 1.6, TOP - 0.9, 'pier', 0.01)
    n = max(1, round(sd.L / 6.6))
    for k in range(n + 1):
        s = sd.L * k / n
        a, b = max(0, s - 0.4), min(sd.L, s + 0.4)
        if piers and not any(a < h[1] and b > h[0] for h in holes): box(sd, a, b, 0, 0.14, g, TOP - 0.9, 'pier', skip='KTB')
    for k in range(n): grid(sd, sd.L * k / n + 0.4, sd.L * (k + 1) / n - 0.4, up(32.6), TOP - 1.6)
    for h in holes:
        solid_door(sd, h[0], (h[0] + h[1]) / 2, h[2], h[3] - h[2], wall_mat='pier')
        solid_door(sd, (h[0] + h[1]) / 2, h[1], h[2], h[3] - h[2], wall_mat='pier')
        m = (h[0] + h[1]) / 2
        box(sd, m - 0.2, m + 0.2, 0, 0.25, h[3] + 0.4, h[3] + 0.65, 'light', skip='K')
    return sd


# ---- The hall ----
R = [(27.2, -17.2), (27.2, 15.7), (18.1, 15.7), (18.1, 21.0), (-6.8, 21.0), (-6.8, 18.6), (-17.8, 18.6), (-17.8, 16.4), (-27.4, 16.4), (-27.4, 4.8), (-32.6, 4.8), (-32.6, -11.4), (-23.2, -11.4), (-23.2, -17.2)]
ring = [P(*p) for p in R]
ring_ccw = anticlockwise(ring)
exits = {0: (24.0,), 4: (6.0, 18.0), 7: (4.0,), 10: (5.0,)}
for k, (p, q) in enumerate(zip(R, R[1:])):
    a, b = P(*q), P(*p)                    # the list runs clockwise seen from above, so each side is turned round
    hall(a, b, [math.dist(p, q) - s for s in exits.get(k, ())])
cornice([P(*p) for p in R[::-1]], TOP, lid=False)
rim(ring_ccw, TOP, up(40.02), cap='slate2', back='slate2', w=0.36, over=0.33, lip=0.1)

# ---- The front's side walls: panels over a block foot, posters under a green awning on brackets, round lamps ----
lit = [0]


def front(e0, e1, posters):
    sd = Side(P(e0, -17.2), P(e1, -17.2))
    holed(sd, G0 - 0.8, up(32.0), [], 'block', step=12, lifts=False)
    face(sd, 0, sd.L, up(32.0), SILL, 'wall')
    holed(sd, SILL, TOP, [], 'wall', step=12)
    face(sd, 0, sd.L, TOP - 1.6, TOP - 0.9, 'pier', 0.01)
    n = max(1, round(sd.L / 6.4))
    for k in range(n + 1):
        s = sd.L * k / n
        a, b = max(0, s - 0.45), min(sd.L, s + 0.45)
        box(sd, a, b, 0, 0.16, G0 - 0.8, TOP - 0.9, 'pier', skip='KTB')
        if 0 < k < n:
            z = up(36.3)
            tube(sd.at(s, 0.34), 0.05, z, z + 0.5, 'line', n=5)
            tube(sd.at(s, 0.34), 0.26, z - 0.3, z + 0.05, 'light', n=8, r1=0.12)
            tube(sd.at(s, 0.34), 0.12, z - 0.5, z - 0.3, 'light', n=8, r1=0.26, top=False)
            face(sd, s - 0.05, s + 0.05, z + 0.3, z + 0.42, 'line', 0.33)
    for k in range(n): grid(sd, sd.L * k / n + 0.45, sd.L * (k + 1) / n - 0.45, up(32.0), TOP - 1.6)
    cornice([P(e0, -17.2), P(e1, -17.2)], TOP, lid=False)
    # the awning: green metal, falling away from the wall
    a, b = up(34.75), up(34.25)
    for s0, s1 in ((0, sd.L),):
        quad((*sd.at(s0, 2.2), b), (*sd.at(s1, 2.2), b), (*sd.at(s1, 0), a), (*sd.at(s0, 0), a), 'green2')
        quad((*sd.at(s0, 0), a - 0.2), (*sd.at(s1, 0), a - 0.2), (*sd.at(s1, 2.2), b - 0.2), (*sd.at(s0, 2.2), b - 0.2), 'cream2')
        quad((*sd.at(s0, 2.2), b - 0.24), (*sd.at(s1, 2.2), b - 0.24), (*sd.at(s1, 2.2), b), (*sd.at(s0, 2.2), b), 'green')
        poly([(*sd.at(s0, 0), a - 0.2), (*sd.at(s0, 2.2), b - 0.2), (*sd.at(s0, 2.2), b), (*sd.at(s0, 0), a)], 'green')
        poly([(*sd.at(s1, 2.2), b - 0.2), (*sd.at(s1, 0), a - 0.2), (*sd.at(s1, 0), a), (*sd.at(s1, 2.2), b)], 'green')
    for k in range(round(sd.L / 0.6)):
        s = 0.3 + 0.6 * k
        if s < sd.L: quad((*sd.at(s - 0.025, 2.2), b + 0.03), (*sd.at(s + 0.025, 2.2), b + 0.03), (*sd.at(s + 0.025, 0), a + 0.03), (*sd.at(s - 0.025, 0), a + 0.03), 'green')
    for k in range(n + 1):                 # brackets
        s = min(max(sd.L * k / n, 0.1), sd.L - 0.1)
        for t in (-0.05, 0.05):
            pts = [(*sd.at(s + t, 0.16), up(32.9)), (*sd.at(s + t, 0.34), up(32.9)), (*sd.at(s + t, 2.0), up(34.05)), (*sd.at(s + t, 1.75), up(34.12))]
            poly(pts if t < 0 else pts[::-1], 'green')
        quad((*sd.at(s - 0.05, 0.34), up(32.9)), (*sd.at(s + 0.05, 0.34), up(32.9)), (*sd.at(s + 0.05, 2.0), up(34.05)), (*sd.at(s - 0.05, 2.0), up(34.05)), 'green')
    for s in posters:                      # poster cases in pairs
        for t in (-0.75, 0.75):
            box(sd, s + t - 0.55, s + t + 0.55, 0, 0.1, up(32.15), up(33.75), 'frame', skip='K')
            lit[0] += 1
            face(sd, s + t - 0.45, s + t + 0.45, up(32.25), up(33.65), 'poster', 0.11)
            face(sd, s + t - 0.36, s + t + 0.36, up(32.62), up(33.5), 'poster2' if lit[0] % 2 else 'poster3', 0.12)
            face(sd, s + t - 0.3, s + t + 0.3, up(32.36), up(32.46), 'frame', 0.12)
    return sd


MID, HALF = 1.9, 8.6
near = front(27.2, MID + HALF, [2.6, 6.6, 12.2])     # north-east part, as listed from the street's left
far = front(MID - HALF, -23.2, [3.0, 7.2, 12.6])
for sd, s in ((near, near.L - 1.1), (far, 1.1)):      # the diamond ornaments beside the curve
    c, z, r = s, up(36.6), 0.42
    poly([(*sd.at(c, 0.2), z - r), (*sd.at(c + r, 0.2), z), (*sd.at(c, 0.2), z + r), (*sd.at(c - r, 0.2), z)], 'panel')
    for a, b in (((0, -r), (r, 0)), ((r, 0), (0, r)), ((0, r), (-r, 0)), ((-r, 0), (0, -r))):
        quad((*sd.at(c + a[0], 0.0), z + a[1]), (*sd.at(c + b[0], 0.0), z + b[1]), (*sd.at(c + b[0], 0.2), z + b[1]), (*sd.at(c + a[0], 0.2), z + a[1]), 'joint')

# ---- The curved front: glass in two rows round it, piers, pale panels, the cornice in steps ----
EDGE, SAG = -17.2, 3.1
RAD = (HALF * HALF + SAG * SAG) / (2 * SAG)
CEN = EDGE - SAG + RAD
SPAN = math.asin(HALF / RAD)


def curve(t):
    """A spot on the curve, t from 1 (its left end from the street) to -1."""
    return P(MID + RAD * math.sin(SPAN * t), CEN - RAD * math.cos(SPAN * t))


LEN = RAD * SPAN                                          # half the curve's length
bays = []
for sgn in (1, -1):
    bays += [(sgn, LEN, 8.6, 'pier'), (sgn, 8.6, 5.7, 'small'), (sgn, 5.7, 5.0, 'pier'), (sgn, 5.0, 0.35, 'big'), (sgn, 0.35, 0.0, 'pier')]
order = [b for b in bays if b[0] == 1] + [(-1, b[2], b[1], b[3]) for b in bays if b[0] == -1][::-1]
W0, W1 = up(36.95), HEAD
for sgn, s0, s1, kind in order:
    n = {'pier': 1, 'small': 3, 'big': 4}[kind]
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        a, b = (a, b) if sgn == 1 else (-a, -b)
        sd = Side(curve(a / LEN), curve(b / LEN))
        t = STEP2 if abs(a + b) / 2 < 5.35 else STEP1
        L = sd.L
        face(sd, 0, L, HEAD, t, 'panel')
        face(sd, 0, L, HEAD + 0.52, HEAD + 0.56, 'joint', 0.012)
        face(sd, L - 0.02, L, HEAD, t, 'joint', 0.012)
        if kind == 'pier':
            face(sd, 0, L, G0 - 0.8, HEAD, 'pier', 0.06)
            continue
        face(sd, 0, L, SILL - 0.3, W0, 'panel')
        face(sd, L - 0.02, L, SILL, W0, 'joint', 0.012)
        face(sd, 0, L, up(35.7), up(35.74), 'joint', 0.012)
        lit[0] += 1
        face(sd, 0, L, W0, W1, 'glass' if lit[0] % 5 else 'glass_dark', -0.02)
        for z in (W0, W0 + (W1 - W0) / 3, W0 + (W1 - W0) * 2 / 3, W1 - 0.09): face(sd, 0, L, z, z + 0.09, 'frame', 0.03)
        for s in (0, L - 0.06): face(sd, s, s + 0.06, W0, W1, 'frame', 0.035)
        # the doors and glass underneath
        face(sd, 0, L, G0 - 0.6, G0 + 0.12, 'block')
        face(sd, 0, L, G0 + 0.1, SILL - 0.3, 'glass', -0.02)
        for z in (G0 + 0.1, G0 + 2.25, SILL - 0.4): face(sd, 0, L, z, z + 0.1, 'frame', 0.03)
        for s in (0, L - 0.06): face(sd, s, s + 0.06, G0 + 0.1, SILL - 0.3, 'frame', 0.035)
        if kind == 'big':
            face(sd, L / 2 - 0.04, L / 2 + 0.04, G0 + 0.1, G0 + 2.25, 'frame', 0.03)
            face(sd, 0, L, G0 + 1.05, G0 + 1.13, 'frame', 0.03)
arc = lambda s0, s1, n: [curve((s0 + (s1 - s0) * k / n) / LEN) for k in range(n + 1)]
cornice(arc(LEN, 5.35, 3), STEP1)
cornice(arc(5.35, -5.35, 8), STEP2)
cornice(arc(-5.35, -LEN, 3), STEP1)
drum = arc(LEN, -LEN, 16)
back = [P(MID - HALF, -16.4), P(MID + HALF, -16.4)]
cap = anticlockwise([tuple(p) for p in drum + back])
spread(cap, up(40.3), 'flat')
for line, t in ((arc(LEN, 5.35, 3), STEP1), (arc(5.35, -5.35, 8), STEP2), (arc(-5.35, -LEN, 3), STEP1)):
    for p, q in zip(line, line[1:]):                      # the parapet's inner face and top
        sd = Side(p, q)
        box(sd, 0, sd.L, -0.3, 0, up(40.2), t, 'slate2', skip='FB')
sd = Side(P(MID - HALF, -16.9), P(MID + HALF, -16.9))
box(sd, 0, sd.L, -0.3, 0.0, up(40.0), STEP1, 'slate2', skip='B')

# ---- The arched canopy with its nested arches, neon and letters ----
FD, W = -22.3, 8.1
C = Side(P(MID + W, FD), P(MID - W, FD))                  # seen from the street, left to right
CM = W
BASE, LEG = up(33.7), up(34.3)
outer = lambda s: up(34.35) + (up(36.6) - up(34.35)) * (1 - (s / W) ** 2)
STEPS = [(6.0, up(35.95)), (5.1, up(35.62)), (4.2, up(35.3)), (3.3, up(34.98))]


def inner_arch(k):
    w, t = STEPS[k]
    return lambda s: LEG + (t - LEG) * (1 - (s / w) ** 2)


def spots(w, n=14): return [-w + 2 * w * k / n for k in range(n + 1)]


def between(lo, hi, cuts, out, mat):
    for a, b in zip(cuts, cuts[1:]):
        quad((*C.at(CM + a, out), lo(a)), (*C.at(CM + b, out), lo(b)), (*C.at(CM + b, out), hi(b)), (*C.at(CM + a, out), hi(a)), mat)


flat_base = lambda s: BASE
w0 = STEPS[0][0]
between(flat_base, outer, [-W + (W - w0) * k / 3 for k in range(4)], 0, 'cream')
between(flat_base, outer, [w0 + (W - w0) * k / 3 for k in range(4)], 0, 'cream')
between(inner_arch(0), outer, spots(w0), 0, 'cream')
for k, (w, t) in enumerate(STEPS):
    o, o2 = -0.42 * k, -0.42 * (k + 1)
    f = inner_arch(k)
    for a, b in zip(spots(w), spots(w)[1:]):              # the underside of this arch
        quad((*C.at(CM + a, o2), f(a)), (*C.at(CM + b, o2), f(b)), (*C.at(CM + b, o), f(b)), (*C.at(CM + a, o), f(a)), 'cream2')
    for s, sg in ((-w, 1), (w, -1)):                      # its two legs
        q = [(*C.at(CM + s, o), BASE + 0.25), (*C.at(CM + s, o2), BASE + 0.25), (*C.at(CM + s, o2), LEG), (*C.at(CM + s, o), LEG)]
        poly(q if sg == 1 else q[::-1], 'cream2')
    if k + 1 < len(STEPS):
        w2 = STEPS[k + 1][0]
        g = inner_arch(k + 1)
        base = lambda s: BASE + 0.25
        between(base, f, [-w + (w - w2) * j / 2 for j in range(3)], o2, 'cream')
        between(base, f, [w2 + (w - w2) * j / 2 for j in range(3)], o2, 'cream')
        between(g, f, spots(w2), o2, 'cream')
        # the neon tube that follows it
        tube_mat = ('neon_y', 'neon_r', 'neon_w')[k]
        r = lambda s, m: g(s * w2 / m) + (f(0) - g(0)) * 0.55
        m = w2 + (w - w2) * 0.5
        cuts = spots(m)
        for a, b in zip(cuts, cuts[1:]):
            for z0, z1, oo in ((-0.055, 0.055, 0.07),):
                quad((*C.at(CM + a, o2 + oo), r(a, m) + z0), (*C.at(CM + b, o2 + oo), r(b, m) + z0), (*C.at(CM + b, o2 + oo), r(b, m) + z1), (*C.at(CM + a, o2 + oo), r(a, m) + z1), tube_mat)
        for s in (-m, m): face(C, CM + s - 0.05, CM + s + 0.05, BASE + 0.35, r(m, m) + 0.05, tube_mat, o2 + 0.07)
    else:
        between(lambda s: BASE + 0.25, f, spots(w), o2, 'cream')
face(C, CM - w0, CM + w0, BASE, BASE + 0.25, 'cream')
quad((*C.at(CM + w0, 0), BASE + 0.25), (*C.at(CM + w0, -1.7), BASE + 0.25), (*C.at(CM - w0, -1.7), BASE + 0.25), (*C.at(CM - w0, 0), BASE + 0.25), 'cream2')
for a, b in zip(spots(W, 16), spots(W, 16)[1:]):          # its rounded roof and green edge
    quad((*C.at(CM + a, 0), outer(a)), (*C.at(CM + b, 0), outer(b)), (*C.at(CM + b, -5.0), outer(b)), (*C.at(CM + a, -5.0), outer(a)), 'green2')
    quad((*C.at(CM + a, 0.08), outer(a) - 0.05), (*C.at(CM + b, 0.08), outer(b) - 0.05), (*C.at(CM + b, 0.08), outer(b) + 0.09), (*C.at(CM + a, 0.08), outer(a) + 0.09), 'green')
    quad((*C.at(CM + a, 0.08), outer(a) + 0.09), (*C.at(CM + b, 0.08), outer(b) + 0.09), (*C.at(CM + b, -0.1), outer(b) + 0.09), (*C.at(CM + a, -0.1), outer(a) + 0.09), 'green')
for s, sg in ((-W, 1), (W, -1)):
    q = [(*C.at(CM + s, -5.0), BASE), (*C.at(CM + s, 0), BASE), (*C.at(CM + s, 0), outer(s)), (*C.at(CM + s, -5.0), outer(s))]
    poly(q if sg == 1 else q[::-1], 'cream')
quad((*C.at(0, -5.0), BASE), (*C.at(2 * W, -5.0), BASE), (*C.at(2 * W, 0), BASE), (*C.at(0, 0), BASE), 'cream2')
for s in (-5, -1.7, 1.7, 5):
    face_at = C.at(CM + s, -1.6)
    tube(face_at, 0.2, BASE - 0.05, BASE - 0.01, 'light', n=8, top=False)
    ring_ = [(face_at.x + 0.2 * math.cos(k * math.pi / 4), face_at.y + 0.2 * math.sin(k * math.pi / 4), BASE - 0.05) for k in range(8)]
    poly(ring_[::-1], 'light')
for word, s0, s1 in (('VILLAGE', -6.55, -1.65), ('CENTRE', 1.35, 6.35)):
    for k, ch in enumerate(word):
        s = s0 + (s1 - s0) * k / (len(word) - 1)
        lift = outer(s) - 0.42
        slope_ = math.atan(-2 * (up(36.6) - up(34.35)) * s / W ** 2) * 0.55
        text(C, CM + s, 0.12, lift, ch, 0.46, 'yellow', weight=0.02, edge=0.05, edge_mat='green', turn=slope_)

# ---- The sign tower: a white lattice with red letters on both of its street faces ----
B0, B1 = up(36.85), up(43.35)
c = P(MID, -20.9)
half = 0.62
right, out = C.t, C.n
posts = {'l': c - right * half, 'r': c + right * half, 'f': c + out * 1.05}
for p in posts.values(): box(Side(p - right * 0.06, p + right * 0.06), 0, 0.12, -0.06, 0.06, B0, B1 if p is not posts['f'] else B1 - 0.3, 'white', skip='B')


def stick(p, q, w=0.07, mat='white'):
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    a = d.cross(UP)
    a = (a.normalized() if a.length > 0.01 else Vector((1, 0, 0))) * w / 2
    b = a.cross(d).normalized() * w / 2
    cs = [a + b, b - a, -a - b, a - b]
    for k in range(4): quad(q + cs[k], q + cs[(k + 1) % 4], p + cs[(k + 1) % 4], p + cs[k], mat)


names = [('l', 'f'), ('f', 'r'), ('r', 'l')]
for i, (a, b) in enumerate(names):
    for k in range(8):
        z0, z1 = B0 + 0.05 + k * 0.78, B0 + 0.05 + (k + 1) * 0.78
        stick((*posts[a], z0), (*posts[b], z0), 0.06)
        if k < 7: stick((*posts[a if k % 2 else b], z0), (*posts[b if k % 2 else a], z1), 0.05)
for v in posts.values(): stick((*v, B0), (*(c - out * 0.0), up(36.3)), 0.08)
for a, b in (('l', 'f'), ('f', 'r')):
    sd = Side(posts[a], posts[b])
    for k, ch in enumerate('CINEMAS'):
        z = B1 - 0.72 - k * 0.83
        for o, m in ((0.1, 'gold'), (0.28, 'red')):
            text(sd, sd.L / 2, o, z, ch, 0.62, m, weight=0.02)

# ---- The machines on the roof ----
for e, d, w, t in ((-29.6, 1.3, 2.6, 1.9), (-24.9, 3.6, 2.4, 2.2), (-17.0, 1.2, 3.0, 2.3), (-11.0, 3.8, 2.6, 2.0), (-5.6, 1.7, 2.2, 2.8), (3.0, 0.3, 2.2, 2.8), (1.0, 3.4, 3.0, 2.2), (13.5, 2.9, 3.0, 2.2), (19.1, 1.1, 2.8, 2.2), (24.6, 2.6, 2.6, 1.8)):
    s = Side(P(0, d), P(-1, d))
    unit(s, -e, 0, w, t, up(40.02), 1.6)

finish('village_centre_cinemas', MATS, __file__, high=10.5, floor=0.0)
