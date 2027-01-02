# Builds Unify Family Dental, 1095 SE Bishop Boulevard, for Pullman Live (decision 0365).
#
# The hipped red roof, the gable over the front steps, the flat part sunk into its south side and the stone chimney are
# measured from the 2024 lidar survey. The looks follow five outside photos (the building's commercial listing and its
# flyer, whose floor plan also gives the doors, corner piers and the closets at the back): a red standing-seam roof with
# white fascias and small timber gablets, a timber truss on stone-footed posts, warm boards under the porch, cream
# board-and-batten walls over a brown foot, big dark windows along the front and white ones by the chimney, the dark
# name board, black rails and the basalt boulders beside the steps. The sign's emblem is left plain and its banners off.
# Estimates: the street (west) side and the back, which no photo shows beyond what the plan marks.
#
# usage: python -I unify_family_dental.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 944,1890 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/unify_family_dental.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(944, 1898.64, 32.888)
MATS = {
    'wall': ('siding', rgb(222, 208, 176)),
    'batten': ('trim', rgb(236, 224, 196)),
    'base': ('siding', rgb(128, 112, 98)),
    'stone': ('stone', rgb(158, 142, 126)),
    'stone2': ('stone', rgb(186, 170, 150)),
    'roof': ('flat_roof', rgb(184, 58, 62)),
    'seam': ('trim', rgb(150, 42, 50)),
    'fascia': ('trim', rgb(222, 216, 202)),
    'fascia2': ('trim', rgb(246, 242, 230)),
    'under': ('trim', rgb(196, 182, 156)),
    'ceiling': ('wood', rgb(206, 148, 92)),
    'timber': ('wood', rgb(128, 72, 56)),
    'timber2': ('trim', rgb(104, 84, 74)),
    'white': ('trim', rgb(246, 242, 232)),
    'frame': ('trim', rgb(66, 54, 48)),
    'board': ('trim', rgb(74, 70, 70)),
    'red': ('trim', rgb(196, 48, 54)),
    'letters': ('trim', rgb(248, 246, 240)),
    'slab': ('stone', rgb(212, 206, 194)),
    'rail': ('iron', rgb(50, 50, 54)),
    'rock': ('stone', rgb(104, 104, 110)),
    'flat': ('flat_roof', rgb(244, 242, 236)),
    'kit': ('iron', rgb(182, 186, 186)),
    'lamp': ('lamp', rgb(255, 226, 168)),
    'green': ('shingle', rgb(92, 124, 70)),
    'plum': ('shingle', rgb(158, 84, 72)),
    'pine': ('shingle', rgb(70, 108, 82)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
ANGLE = 21.4
T = turned(944, 1898.64, ANGLE)                       # e away from Bishop Boulevard, d towards the back
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
C0, S0 = math.cos(math.radians(ANGLE)), math.sin(math.radians(ANGLE))
back = lambda x, y: (x * C0 - y * S0, -x * S0 - y * C0)
W, E, N, F = -19.3, 14.4, -9.2, 14.2
g, eave = u(33.85), u(37.2)
EW, EE, EN, EF = -20.5, 15.7, -10.5, 15.5             # the eaves
K = 0.4
north = lambda x, y: eave + K * (back(x, y)[1] - EN)
south = lambda x, y: eave + K * (EF - back(x, y)[1])
west = lambda x, y: eave + K * (back(x, y)[0] - EW)
east = lambda x, y: eave + K * (EE - back(x, y)[0])
GE, GD = 4.6, -15.0
porch = lambda x, y: u(38.8) - 0.35 * abs(back(x, y)[0] - GE)
R0, R1, RD = EW + 13, EE - 13, 2.5                    # the ends of the ridge
across, along = Vector(T(0, 1)) - Vector(T(0, 0)), Vector(T(1, 0)) - Vector(T(0, 0))
P = lambda *pts: [T(*p) for p in pts]

# --- the roof ---
WELL = (-6.7, -0.4, 3.6, 13.6)
roof(P((EW, EN), (EE, EN), (R1, RD), (R0, RD)), north, t=0.32, seam=(across, 1.2))
roof(P((EW, EN), (R0, RD), (EW, EF)), west, t=0.32, seam=(along, 1.2))
roof(P((EE, EN), (EE, EF), (R1, RD)), east, t=0.32, seam=(along, 1.2))
roof(P((EW, EF), (WELL[0], EF), (WELL[0], RD), (R0, RD)), south, t=0.32, seam=(across, 1.2))
roof(P((WELL[1], EF), (EE, EF), (R1, RD), (WELL[1], RD)), south, t=0.32, seam=(across, 1.2))
roof(P((WELL[0], RD), (WELL[1], RD), (WELL[1], WELL[2]), (WELL[0], WELL[2])), south, t=0.3)
roof(P((WELL[0], WELL[3]), (WELL[1], WELL[3]), (WELL[1], EF), (WELL[0], EF)), south, t=0.32)
pan = u(39.0)
for a, b in zip([(WELL[0], WELL[2]), (WELL[1], WELL[2]), (WELL[1], WELL[3]), (WELL[0], WELL[3])], [(WELL[1], WELL[2]), (WELL[1], WELL[3]), (WELL[0], WELL[3]), (WELL[0], WELL[2])]):
    sd = S(*a, *b)
    top = lambda p: max(south(*p) + 0.05, pan + 0.2)
    quad((*sd.at(0), pan), (*sd.at(sd.L), pan), (*sd.at(sd.L), top(sd.b)), (*sd.at(0), top(sd.a)), 'flat')
    fl = sd.flip()
    quad((*fl.at(0), eave), (*fl.at(fl.L), eave), (*fl.at(fl.L), top(fl.b)), (*fl.at(0), top(fl.a)), 'white')
poly([(*p, pan) for p in anticlockwise(P((WELL[0], WELL[2]), (WELL[1], WELL[2]), (WELL[1], WELL[3]), (WELL[0], WELL[3])))], 'flat')
for e, d, a, b, h in ((-5.1, 5.4, 0.9, 0.7, 1.1), (-2.4, 6.2, 0.9, 1.1, 1.5), (-4.6, 8.4, 1.2, 0.8, 0.8), (-2.2, 9.6, 1.0, 1.0, 1.5), (-4.9, 11.3, 0.9, 1.0, 0.9)): crate(T, e - a, e + a, d - b, d + b, pan, pan + h, 'kit')


def gablet(e, d, way, h):
    """A little timber gable on the slope: its front at (e, d), `way` the direction up the slope in the building's frame."""
    z0 = h(*T(e, d))
    z1 = z0 + 1.0
    run = 1.0 / K
    side = (-way[1], way[0])
    pt = lambda a, b: T(e + side[0] * a + way[0] * b, d + side[1] * a + way[1] * b)
    l, r, f, bk = pt(2.1, 0), pt(-2.1, 0), pt(0, -0.25), pt(0, run)
    l2, r2 = pt(2.35, -0.25), pt(-2.35, -0.25)
    for pts in ([(*l2, z0), (*f, z1 + 0.05), (*bk, z1 + 0.05)], [(*f, z1 + 0.05), (*r2, z0), (*bk, z1 + 0.05)]):
        n_ = (Vector(pts[1]) - Vector(pts[0])).cross(Vector(pts[2]) - Vector(pts[0]))
        poly(pts if n_.z > 0 else pts[::-1], 'roof')
    fr = Side(l, r)
    if fr.n.dot(T(*[-c for c in way]) - T(0, 0)) < 0: fr = fr.flip()
    m = fr.L / 2
    poly([(*fr.at(0), z0), (*fr.at(fr.L), z0), (*fr.at(m), z1)], 'timber2')
    poly([(*fr.at(-0.25, 0.25), z0 - 0.12), (*fr.at(m, 0.25), z1 - 0.16), (*fr.at(m, 0.25), z1 + 0.05), (*fr.at(-0.25, 0.25), z0 + 0.05)][::-1], 'fascia2')
    poly([(*fr.at(m, 0.25), z1 - 0.16), (*fr.at(fr.L + 0.25, 0.25), z0 - 0.12), (*fr.at(fr.L + 0.25, 0.25), z0 + 0.05), (*fr.at(m, 0.25), z1 + 0.05)], 'fascia2')
    face(fr, m - 0.07, m + 0.07, z0 + 0.1, z1 - 0.1, 'fascia', 0.05)
    face(fr, 0.3, fr.L - 0.3, z0 + 0.02, z0 + 0.14, 'fascia', 0.05)
    for q in (-1, 1):
        pts = [(*fr.at(m, 0.05), z0 + 0.12), (*fr.at(m + q * 0.16, 0.05), z0 + 0.12), (*fr.at(m + q * 0.8, 0.05), z0 + 0.58), (*fr.at(m + q * 0.68, 0.05), z0 + 0.66)]
        poly(pts if q > 0 else pts[::-1], 'fascia')


for e in (-10.0, -3.0, 4.2): gablet(e, -2.3, (0, 1), north)
gablet(-12.6, 2.5, (1, 0), west)
gablet(7.9, 2.5, (-1, 0), east)


# --- the walls ---
def wall(sd, holes=(), stone=(), base='base'):
    top = eave + 0.32
    holed(sd, ZB, g - 0.02, [], 'slab', lifts=False)
    holed(sd, g - 0.02, g + 0.75, list(holes), base, lifts=False)
    holed(sd, g + 0.75, top, list(holes), 'wall', lifts=False)
    n = round(sd.L / 0.6)
    for k in range(1, n):
        s = sd.L * k / n
        spans = [(g + 0.75, top)]
        for a, b, lo, hi in holes:
            if a - 0.15 < s < b + 0.15: spans = [(p, q) for p, q in ((g + 0.75, lo - 0.12), (hi + 0.12, top)) if q - p > 0.1]
        for p, q in spans: face(sd, s - 0.03, s + 0.03, p, q, 'batten', 0.02)
    box(sd, 0, sd.L, 0, 0.05, g + 0.72, g + 0.8, 'batten', skip='KBLR')
    for s0, s1, z in stone: box(sd, s0, s1, 0, 0.28, -0.6, g + z, 'stone', skip='KB')


def trimmed(sd, a, b, z0, z1, cols, frame='frame', rows=1, glass=None):
    window(sd, a, b, z0, z1, cols, rows, mat='white', frame=frame, glass=glass)
    for s in (a, b): face(sd, s - 0.12 if s == a else s, s if s == a else s + 0.12, z0 - 0.1, z1 + 0.12, 'white', 0.035)
    for z, w in ((z1, 0.12), (z0 - 0.1, 0.1)): face(sd, a, b, z, z + w, 'white', 0.035)


sd = S(E, N, W, N)                                    # the front, s running west from the corner by the sign
big = [(15.3, 17.9), (19.3, 22.0), (25.3, 28.4), (29.7, 32.7)]
way = (8.0, 11.6, g, g + 2.8)
wall(sd, [(a, b, g + 0.65, g + 2.75) for a, b in big] + [way], [(5.6, 7.2, 3.3), (12.4, 13.8, 3.3), (23.25, 24.3, 2.7)])
for k, (a, b) in enumerate(big): trimmed(sd, a, b, g + 0.65, g + 2.75, 3, glass='glass_dark' if k % 2 else 'glass')
opening(sd, *way, 0.14, 'white')
face(sd, *way, 'glass', -0.14)
for s in (8.06, 8.75, 9.8, 10.85, 11.54): face(sd, s - 0.06, s + 0.06, g, g + 2.8, 'frame', -0.11)
for z in (0.1, 1.0, 2.2, 2.74): face(sd, 8.0, 11.6, g + z - 0.06, g + z + 0.06, 'frame', -0.1)
for a, b in ((7.86, 8.0), (11.6, 11.74)): face(sd, a, b, g, g + 2.94, 'white', 0.035)
face(sd, 8.0, 11.6, g + 2.8, g + 2.94, 'white', 0.035)
box(sd, 0.9, 4.5, 0.02, 0.14, g + 1.75, g + 2.5, 'board', skip='K')
face(sd, 1.0, 1.72, g + 1.83, g + 2.42, 'red', 0.15)
text(sd, 3.1, 0.155, g + 2.125, 'Unify Family Dental', 0.26, 'letters', width=2.5)
for s in (7.55,): box(sd, s - 0.1, s + 0.1, 0, 0.18, g + 1.85, g + 2.2, 'frame', skip='K')

sd = S(E, F, E, N)                                    # the side with the chimney
wins = [(1.7, 4.7, 3), (9.4, 11.8, 2), (14.8, 17.1, 2)]
wall(sd, [(a, b, g + 0.85, g + 2.45) for a, b, _ in wins], [(17.8, 18.7, 2.7)])
for a, b, c in wins: trimmed(sd, a, b, g + 0.85, g + 2.45, c, 'white', (0.5,))
box(sd, 5.9, 8.4, 0, 0.95, -0.6, u(39.75), 'stone', skip='KB')
box(sd, 5.8, 8.5, -0.9, 1.05, u(39.75), u(39.93), 'stone2')
box(sd, 5.9, 8.4, -0.85, 0, eave, u(39.75), 'stone', skip='BTF')
for s in (5.2, 12.5): box(sd, s - 0.09, s + 0.09, 0, 0.18, g + 1.9, g + 2.35, 'frame', skip='K')
box(sd, 0.0, 17.4, 0.0, 3.1, -1.6, g, 'slab', skip='KB')
for a, b in ((9.2, 11.6), (14.4, 16.6)):
    box(sd, a, b, 1.4, 1.8, g + 0.4, g + 0.46, 'white')
    for s in (a + 0.2, b - 0.2): box(sd, s - 0.05, s + 0.05, 1.45, 1.75, g, g + 0.4, 'white', skip='BT')
fence([sd.at(0.05, 3.0), sd.at(17.3, 3.0), sd.at(17.3, 0.35)], g, 1.05, 'rail', step=0.6)

sd = S(W, N, W, F)                                    # the street side
wins = [(2.2, 4.8), (6.6, 9.2), (14.2, 16.2), (18.6, 20.6)]
wall(sd, [(a, b, g + 0.75, g + 2.6) for a, b in wins] + [(11.6, 12.6, g, g + 2.15)], [(10.4, 11.2, 2.7)])
for a, b in wins: trimmed(sd, a, b, g + 0.75, g + 2.6, 2)
solid_door(sd, 11.6, 12.6, g, 2.15, 'base', 'white', wall_mat='white')
box(sd, 11.2, 13.0, 0, 1.4, -0.8, g - 0.02, 'slab', skip='KB')
sd = S(W, F, E, F)                                    # the back
wins = [(2.5, 4.9), (7.3, 9.1), (25.0, 27.4)]
wall(sd, [(a, b, g + 0.85, g + 2.45) for a, b in wins] + [(30.2, 31.2, g, g + 2.15)])
for a, b in wins: trimmed(sd, a, b, g + 0.85, g + 2.45, 2, 'white')
solid_door(sd, 30.2, 31.2, g, 2.15, 'base', 'white', wall_mat='white')
closet = sd.part(15.2, 22.4, 1.55)
twos = [(0.35, 2.15), (2.7, 4.5), (5.05, 6.85)]
holed(closet, ZB, u(36.6), [(a, b, g, g + 2.1) for a, b in twos], 'wall', lifts=False)
for a, b in twos:
    opening(closet, a, b, g, g + 2.1, 0.08, 'white')
    face(closet, a, b, g, g + 2.1, 'base', -0.08)
    face(closet, (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, g, g + 2.1, 'white', -0.06)
for q in (Side(sd.at(15.2), sd.at(15.2, 1.55)), Side(sd.at(22.4, 1.55), sd.at(22.4))): holed(q, ZB, u(36.6), [], 'wall', lifts=False)
box(sd, 15.1, 22.5, 0, 1.65, u(36.6), u(36.8), 'flat', skip='K')
for e, d, a, b in ((W, N, -1, -1), (E, N, 1, -1), (W, F, -1, 1), (E, F, 1, 1)):
    crate(T, e + a * 0.25 - 0.45, e + a * 0.25 + 0.45, d + b * 0.25 - 0.45, d + b * 0.25 + 0.45, -1.5, g + 2.55, 'stone', 'stone2')

# --- the porch ---
for pts in (((GE - 4.95, GD), (GE, GD), (GE, -6.5), (GE - 4.95, -10.8)), ((GE, GD), (GE + 4.95, GD), (GE + 4.95, -10.8), (GE, -6.5))):
    roof(P(*pts), porch, t=0.3, edge='fascia2', under='ceiling', seam=(along, 1.2))
wallface = S(E, N - 0.03, W, N - 0.03)
k = E - GE
poly([(*wallface.at(k - 4.6), eave), (*wallface.at(k + 4.6), eave), (*wallface.at(k), u(38.45))], 'wall')
crate(T, 0.3, 8.9, -14.9, N, -1.0, g + 0.1, 'slab')
ends = (1.3, 7.9)
DP = -14.0
for e in ends:
    for lo, hi, w in ((-1.0, g + 1.05, 0.52), (g + 1.05, g + 1.15, 0.6)): crate(T, e - w, e + w, DP - w, DP + w, lo, hi, 'stone2' if w < 0.6 else 'slab')
    crate(T, e - 0.19, e + 0.19, DP - 0.19, DP + 0.19, g + 1.15, u(36.35), 'timber')
    crate(T, e - 0.17, e + 0.17, GD + 0.3, N, u(36.35), u(36.75), 'timber')
    for q in (-1, 1):                                 # the braces along the eaves beam
        sd = S(e + 0.1 * q, DP, e + 0.1 * q, DP + q * 1.1)
        for s_ in (sd, sd.flip()):
            a, b = (0, sd.L) if s_ is sd else (sd.L, 0)
            pts = [(*s_.at(a), u(35.35)), (*s_.at(b), u(36.3)), (*s_.at(b), u(36.5)), (*s_.at(a), u(35.65))]
            poly(pts if s_ is sd else pts[::-1], 'timber')
truss = S(GE + 4.3, DP - 0.17, GE - 4.3, DP - 0.17)
m = truss.L / 2
box(truss, 0.7, truss.L - 0.7, -0.34, 0.0, u(36.5), u(36.85), 'timber')
box(truss, m - 0.15, m + 0.15, -0.3, 0.02, u(36.85), u(38.45), 'timber')
both = ((truss, 0.0), (truss.flip(), 0.34))
for sd, o in both:
    for q in (-1, 1):
        for pts in ([(m + q * 4.2, u(36.83)), (m + q * 4.2, u(37.1)), (m, u(38.52)), (m, u(38.2))], [(m + q * 0.1, u(36.95)), (m + q * 0.1, u(37.2)), (m + q * 1.45, u(37.95)), (m + q * 1.65, u(37.78))]):
            c = [Vector(p) for p in pts]
            area = sum(a.x * b.y - b.x * a.y for a, b in zip(c, c[1:] + c[:1]))
            poly([(*sd.at(s, o), z) for s, z in (pts if area > 0 else pts[::-1])], 'timber')
p = T(GE, -12.0)
tube(p, 0.02, u(36.9), u(38.4), 'rail', n=4, top=False)
tube(p, 0.17, u(36.35), u(36.85), 'lamp', n=6)
tube(p, 0.2, u(36.85), u(36.93), 'rail', n=6)

# the steps down to the lot, with their black rails
n, tread, e0, e1 = 8, 0.34, 1.95, 7.25
foot_z = max(ground(*T(e, -14.9 - n * tread)) for e in (e0, GE, e1)) + 0.03
rise = (g - foot_z) / n
for k in range(1, n): crate(T, e0, e1, -14.9 - k * tread, -14.9 - (k - 1) * tread, foot_z - 0.6, g - k * rise, 'slab')
for e in (e0 + 0.1, GE, e1 - 0.1):
    top, bot = T(e, -14.8), T(e, -14.9 - n * tread)
    for q in (Side(top, bot), Side(bot, top)):
        za, zb = (g, foot_z) if q.a == Side(top, bot).a else (foot_z, g)
        for h in (0.12, 0.38, 0.64, 0.92): quad((*q.at(0), za + h), (*q.at(q.L), zb + h), (*q.at(q.L), zb + h + 0.05), (*q.at(0), za + h + 0.05), 'rail')
    for k in range(4):
        v = top + (bot - top) * k / 3
        z = g + (foot_z - g) * k / 3
        tube(v, 0.035, z - 0.3, z + 0.98, 'rail', n=4)
fence([T(-0.9, -11.1), T(-18.5, -11.1)], g - 0.35, 1.0, 'rail', step=0.8)

# the boulders and planting either side of them
rocks = [(951.0, 1884.0), (949.4, 1883.2), (948.0, 1884.0), (947.4, 1885.6), (947.4, 1887.4), (957.3, 1886.7), (958.6, 1888.0), (959.8, 1889.6), (960.8, 1891.3), (961.6, 1893.0), (961.8, 1894.8), (950.3, 1885.2), (956.6, 1888.0)]
for k, (x, z) in enumerate(rocks):
    p = at(x, z)
    bush(p, 0.75 + 0.15 * (k % 3), ground(*p) - 0.25, 0.85 + 0.15 * (k % 2), 'rock', seed=k * 1.7)
for k, (x, z, r, h, m_) in enumerate(((949.3, 1885.4, 0.8, 1.0, 'green'), (949.0, 1887.3, 0.9, 1.3, 'green'), (957.9, 1889.9, 0.9, 1.1, 'plum'), (959.3, 1892.0, 0.9, 1.2, 'green'), (959.8, 1894.6, 1.1, 2.0, 'green'), (957.2, 1891.8, 0.7, 0.9, 'plum'), (958.4, 1897.4, 1.0, 1.9, 'green'))):
    p = at(x, z)
    bush(p, r, ground(*p) - 0.1, h, m_, seed=k)
# The game levels the ground for the street and the lot, which lowers the outline's lowest corner, where it seats the
# model, by this much. Without the lift the floors would sink into the grass.
LIFT = Vector((0, 0, 0.227))
FACES[:] = [([Vector(q) + LIFT for q in pts], m) for pts, m in FACES]
finish('unify_family_dental', MATS, __file__, high=3.83, floor=1.13)
