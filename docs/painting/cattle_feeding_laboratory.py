# Builds WSU's Cattle Feeding Laboratory on Grimes Way for Pullman Live (decision 0365).
#
# The long barn, the low wing joined to it, their ridges and eaves, and the row of round feed bins are measured from the
# 2024 lidar survey. The street side follows the Department of Animal Sciences' own photo: cream lap siding under a
# blue-grey metal roof, the grey roll-up door in the gable with a lamp over it, the white board beside it, the wing's
# band of dark windows under a deep eave with a red board and a white door, the brick chimney and the white roof unit.
# The open side with its braced posts follows a 2018 photo of the sister barn next door (WSU Buildings and Landscapes).
# Estimates: the barn's far end and open side, the wing's back and the shapes of the bins, known only from above.
#
# usage: python -I cattle_feeding_laboratory.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 2523,125 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/cattle_feeding_laboratory.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(2522.57, 131.7, 69.767)
MATS = {
    'wall': ('siding', rgb(238, 228, 202)),
    'lap': ('trim', rgb(206, 194, 166)),
    'shadow': ('siding', rgb(206, 198, 176)),
    'roof': ('flat_roof', rgb(140, 160, 178)),
    'seam': ('trim', rgb(120, 140, 160)),
    'fascia': ('trim', rgb(96, 92, 90)),
    'fascia2': ('trim', rgb(122, 118, 114)),
    'under': ('trim', rgb(190, 180, 158)),
    'flash': ('trim', rgb(226, 234, 238)),
    'inside': ('siding', rgb(120, 108, 92)),
    'dock': ('trim', rgb(206, 212, 218)),
    'line': ('trim', rgb(170, 178, 186)),
    'white': ('trim', rgb(246, 244, 236)),
    'red': ('trim', rgb(172, 40, 44)),
    'frame': ('trim', rgb(88, 84, 80)),
    'brick': ('brick', rgb(176, 92, 68)),
    'bin': ('iron', rgb(196, 202, 204)),
    'bin2': ('iron', rgb(168, 176, 180)),
    'kit': ('iron', rgb(178, 182, 180)),
    'pipe': ('iron', rgb(150, 150, 146)),
    'post': ('wood', rgb(214, 200, 172)),
    'cow': ('trim', rgb(60, 62, 66)),
    'green': ('shingle', rgb(92, 124, 66)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(2522.57, 131.7, 3.6)                       # e to the east, d down to Grimes Way
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
rect = lambda e0, e1, d0, d1: [T(e0, d0), T(e1, d0), T(e1, d1), T(e0, d1)]
W, E, N, F, RIDGE = 3.1, 17.5, -46.5, 31.2, 9.2       # the barn
WW, WN, WF, WR = -20.0, 13.3, 29.7, 21.6              # the wing
C0, S0 = math.cos(math.radians(3.6)), math.sin(math.radians(3.6))


def back(x, y):
    """A spot of the model in the building's own frame."""
    return x * C0 - y * S0, -x * S0 - y * C0


barn = lambda x, y: u(76.3) - 0.35 * abs(back(x, y)[0] - RIDGE)
wing = lambda x, y: u(75.55) - 0.37 * abs(back(x, y)[1] - WR)
g = u(69.95)


def laps(sd, a, b, z0, z1, holes=(), step=0.5):
    """The shadow lines of wide lap siding, left out across the openings."""
    z = z0 + step
    while z < z1 - 0.1:
        s = a
        for h in sorted(h for h in holes if h[2] - 0.05 < z < h[3] + 0.05) + [(b, b)]:
            if h[0] - s > 0.1: face(sd, s, h[0], z - 0.03, z + 0.03, 'lap', 0.012)
            s = max(s, h[1])
        z += step


# --- roofs: the wing's runs into the barn's in two valleys ---
way = Vector(T(1, 0)) - Vector(T(0, 0))
across = Vector(T(0, 1)) - Vector(T(0, 0))
roof(rect(W - 0.45, RIDGE, N - 0.4, F + 0.4), barn, t=0.3, seam=(way, 3.1))
roof(rect(RIDGE, E + 0.6, N - 0.4, F + 0.4), barn, t=0.3, seam=(way, 3.1))
top = RIDGE - (76.3 - 75.55) / 0.35
cut = (75.55 - (76.3 - 0.35 * (RIDGE - W + 0.45))) / 0.37
for d0, sign in ((WF + 0.5, 1), (WN - 0.5, -1)):
    roof([T(WW - 0.4, WR), T(top, WR), T(W - 0.45, WR + sign * cut), T(W - 0.45, d0), T(WW - 0.4, d0)], lambda x, y: wing(x, y) + 0.02, t=0.3, seam=(across, 3.1))
a, b = T(W - 1.0, WR + 4.4), T(W - 1.0, WF + 0.5)
strip_ = Side(a, b)
quad((*strip_.at(0, 0.0), wing(*a) + 0.06), (*strip_.at(strip_.L, 0.0), wing(*b) + 0.06), (*strip_.at(strip_.L, -0.5), wing(*b) + 0.06), (*strip_.at(0, -0.5), wing(*a) + 0.06), 'flash')

# --- the gable on Grimes Way ---
sd = S(W, F, E, F)
door = (3.75, 7.35, g, g + 3.85)
OVER = 0.28


def gable(sd, holes=()):
    slope_wall(sd, [(99, 'wall')], barn, list(holes), over=OVER)
    s = max((sd.L * k / 200 for k in range(201)), key=lambda s: barn(*sd.at(s)))
    poly([(*sd.at(0), barn(*sd.at(0)) - OVER), (*sd.at(sd.L), barn(*sd.at(sd.L)) - OVER), (*sd.at(s), barn(*sd.at(s)) - OVER)], 'wall')
    laps(sd, 0, sd.L, g, g + 3.4, holes)
    for k in range(5):
        z = g + 3.5 + 0.5 * k
        lo = [s_ for s_ in (sd.L * j / 150 for j in range(151)) if barn(*sd.at(s_)) - OVER > z + 0.05]
        if lo:
            hs = [h for h in holes if h[2] < z < h[3] + 0.05]
            for p, q in ([(lo[0], hs[0][0]), (hs[0][1], lo[-1])] if hs else [(lo[0], lo[-1])]): face(sd, p, q, z - 0.03, z + 0.03, 'lap', 0.012)


gable(sd, [door])
roll_door(sd, *door, 'dock', 'line', 0.2, 'frame')
box(sd, 5.95, 6.25, 0, 0.35, g + 4.75, g + 5.25, 'frame', skip='K')
box(sd, 2.35, 3.45, 0, 0.12, g + 1.5, g + 2.25, 'white', skip='K')
box(sd, 0.25, 0.75, 0, 0.05, g + 1.95, g + 2.15, 'cow', skip='K')
box(sd, 8.3, 10.2, 0, 0.08, g + 2.55, g + 3.7, 'white', skip='K')
cow = [(-0.42, 0.05), (-0.42, -0.28), (-0.33, -0.28), (-0.31, -0.04), (0.12, -0.04), (0.14, -0.28), (0.23, -0.28), (0.25, 0.02), (0.36, 0.0), (0.5, 0.1), (0.38, 0.26), (0.2, 0.2), (-0.38, 0.2)]
shape(sd, 9.1, 0.1, [(x, g + 3.12 + z) for x, z in cow], 'cow')
for k in range(5): bush(sd.at(12.3 + 1.45 * k, 1.7 + 0.3 * (k % 2)), 1.35, seen(sd, min(12.3 + 1.45 * k, sd.L), 1.7) - 0.15, 2.3 + 0.25 * (k % 3), 'green', seed=k)

# --- the barn's long sides and far end ---
sd = S(E, N, W, N)
far = (5.3, 10.3, g, g + 3.6)
gable(sd, [far])
opening(sd, *far, 0.1, 'white')
face(sd, *far, 'white', -0.06)
for s in (6.55, 7.8, 9.05): face(sd, s - 0.03, s + 0.03, g, g + 3.6, 'lap', -0.045)
box(sd, 4.6, 14.0, 0, 0.14, g + 3.6, g + 3.75, 'frame', skip='K')
sd = S(W, N, W, F)
slope_wall(sd, [(99, 'wall')], barn, [], over=0.2)
laps(sd, 0, WN - N, g, g + 3.6, step=0.6)
laps(sd, WF - 1.0 - N, sd.L, g, g + 3.9)
# the open side: posts with braces, and a dim wall within
end = 6.0                                             # closed in beside the roll-up door
sd = S(E, F, E, F - end)
slope_wall(sd, [(99, 'wall')], barn, [], over=0.2)
laps(sd, 0, sd.L, g, g + 2.9)
edge = S(E, F - end, E, N)
n = 24
for k in range(n + 1):
    s = edge.L * k / n
    z = barn(*edge.at(s)) - 0.3
    box(edge, max(s - 0.1, 0), min(s + 0.1, edge.L), -0.2, 0.0, g - 0.5, z, 'post', skip='BT')
    if k % 2 == 0:
        for q in (-1, 1):
            if 0 < s + q * 0.8 < edge.L:
                p0, p1 = s + q * 0.08, s + q * 0.8
                pts = [(*edge.at(p0, 0.0), z - 0.95), (*edge.at(p0 + q * 0.02, 0.0), z - 0.75), (*edge.at(p1, 0.0), z - 0.02), (*edge.at(p1 + q * 0.16, 0.0), z - 0.02)]
                poly(pts if q > 0 else pts[::-1], 'post')
inner = S(12.2, F - end, 12.2, N)
face(inner, 0, inner.L, g - 0.4, u(74.9), 'inside')
side_ = S(12.2, F - end, E, F - end).flip()
quad((*side_.at(0), g - 0.4), (*side_.at(side_.L), g - 0.4), (*side_.at(side_.L), u(74.9)), (*side_.at(0), u(73.2)), 'inside')
# the feed bunk's rails under the eave, and the yard's fence
for z in (0.55, 1.0, 1.4): box(edge, 0, edge.L, -0.14, -0.06, g + z - 0.03, g + z + 0.03, 'pipe', skip='BLR')
yard = [T(E + 0.3, N + 1), T(28.4, N + 1), T(28.4, F - 1.5), T(E + 0.3, F - 1.5)]
for a, b in zip(yard, yard[1:]):
    s_ = Side(a, b)
    m = max(2, round(s_.L / 4))
    for k in range(m + 1): tube(s_.at(s_.L * k / m), 0.07, ground(*s_.at(s_.L * k / m)) - 0.2, ground(*s_.at(s_.L * k / m)) + 1.5, 'pipe', n=4)
    for k in range(m):
        p, q = s_.at(s_.L * k / m), s_.at(s_.L * (k + 1) / m)
        for z in (0.5, 0.95, 1.4):
            for i, j in ((p, q), (q, p)): quad((*i, ground(*i) + z - 0.035), (*j, ground(*j) + z - 0.035), (*j, ground(*j) + z + 0.035), (*i, ground(*i) + z + 0.035), 'pipe')

# --- the wing ---
mid = 10.7                                            # where its front steps back under the eave
sd = S(WW, WF, WW + mid, WF)
eave = wing(*sd.at(0)) - 0.25
holed(sd, ZB, eave, [], 'wall', lifts=False)
laps(sd, 0, sd.L, g, eave, step=0.42)
box(sd, -0.35, sd.L + 0.05, 0.0, 0.52, eave - 0.1, eave + 0.16, 'fascia', skip='K')
step = S(WW + mid, WF, WW + mid, WF - 1.0)
holed(step, ZB, eave + 0.1, [], 'wall', lifts=False)
sd = S(WW + mid, WF - 1.0, W, WF - 1.0)
wins = [(0.5, 1.0), (2.85, 4.25), (4.55, 5.95), (6.2, 7.5), (10.5, 11.7)]
holes = [(a, b, g + 1.2, g + 2.2) for a, b in wins]
white = (8.55, 9.45, g, g + 2.1)
holed(sd, ZB, g + 1.05, [white], 'wall', lifts=False)
holed(sd, g + 1.05, eave + 0.35, holes + [white], 'shadow', lifts=False)
laps(sd, 0, sd.L, g, g + 1.0, [white], step=0.42)
for (a, b), c in zip(wins, (1, 3, 2, 2, 3)): window(sd, a, b, g + 1.2, g + 2.2, c, 1, mat='frame', bar=0.07, glass='glass' if c == 3 else 'glass_dark')
solid_door(sd, *white[:2], g, 2.05, 'white', 'dock', wall_mat='lap')
box(sd, 6.3, 7.45, 0.05, 0.13, g + 0.3, g + 2.0, 'red', skip='K')
for a, b, z in ((6.45, 7.2, 1.78), (6.45, 7.0, 1.62)): face(sd, a, b, g + z - 0.04, g + z + 0.04, 'white', 0.14)
for s, h in ((3.0, 0.5), (4.1, 0.6), (9.9, 1.0), (11.4, 0.6)): bush(sd.at(s, 0.55), 0.38, g - 0.1, h + 0.1, 'green', seed=s)
sd = S(W, WN, WW, WN)
backs = [(k, k + 1.5, g + 1.1, g + 2.1) for k in (3.5, 9.0, 14.5, 19.0)]
holed(sd, ZB, wing(*sd.at(0)) - 0.25, backs, 'wall', lifts=False)
laps(sd, 0, sd.L, g, g + 2.3, backs)
for w in backs: window(sd, *w, 2, 1, mat='frame')
sd = S(WW, WN, WW, WF)
hole = [(9.8, 11.4, g + 0.9, g + 2.1), (12.9, 13.9, g, g + 2.1)]
slope_wall(sd, [(99, 'wall')], wing, hole, over=OVER)
s = WR - WN
poly([(*sd.at(0), wing(*sd.at(0)) - OVER), (*sd.at(sd.L), wing(*sd.at(sd.L)) - OVER), (*sd.at(s), wing(*sd.at(s)) - OVER)], 'wall')
laps(sd, 0, sd.L, g, g + 2.3, hole)
window(sd, *hole[0], 2, 1, mat='frame')
solid_door(sd, *hole[1][:2], g, 2.05, 'dock', 'frame', wall_mat='frame')

# --- on the roofs ---
crate(T, -14.3, -13.35, 26.5, 27.1, u(72.6), u(75.3), 'brick')
crate(T, -14.38, -13.27, 26.42, 27.18, u(75.2), u(75.32), 'fascia2')
crate(T, -16.1, -12.9, 20.6, 22.4, u(75.75), u(76.85), 'white')
crate(T, -15.9, -13.1, 20.8, 22.2, u(75.1), u(75.76), 'frame')
for e, d in ((-11.9, 28.3), (-9.4, 27.9)): tube(T(e, d), 0.1, wing(*T(e, d)) - 0.1, wing(*T(e, d)) + 0.7, 'frame', n=5)
p = T(-0.6, 21.6)
tube(p, 0.32, u(75.3), u(76.1), 'kit', n=8, top=False)
tube(p, 0.5, u(76.05), u(76.45), 'kit', n=8, r1=0.18)

# --- the feed bins along the barn, on their legs ---
for k in range(9):
    p = T(0.15, -25.5 + 3.12 * k)
    z = ground(*p)
    tube(p, 1.38, z + 1.75, z + 4.35, 'bin' if k % 2 else 'bin2', n=12, top=False)
    tube(p, 1.45, z + 4.35, z + 5.05, 'bin', n=12, r1=0.3)
    tube(p, 0.3, z + 0.65, z + 1.75, 'bin2', n=12, r1=1.38, top=False)
    for j in range(4):
        q = p + Vector((1.25 * math.cos(0.8 + j * math.pi / 2), 1.25 * math.sin(0.8 + j * math.pi / 2)))
        tube(q, 0.07, z - 0.2, z + 1.9, 'pipe', n=4, top=False)
for d in (4.2, 6.9, 8.9): crate(T, -0.2, 0.95, d - 0.6, d + 0.6, g - 0.4, g + 1.5, 'bin')
crate(T, -3.2, 2.3, 9.3, 12.6, g - 0.4, u(72.0), 'bin2', 'bin')
crate(T, 0.6, 1.9, 9.9, 12.2, u(71.9), u(76.5), 'bin', 'bin2')
finish('cattle_feeding_laboratory', MATS, __file__, high=6.3, floor=0.0)
