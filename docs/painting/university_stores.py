# Builds WSU's University Stores on Dairy Road for Pullman Live (decision 0365).
#
# The long metal warehouse, its low-pitched roof, the sunken loading dock, the small building at its south-west corner
# and the round tank in front of that are measured from the 2024 lidar survey. The dock side follows WSU Facilities' own
# photo for delivery drivers: tan ribbed metal under a white eave, three roll-up doors, the plain doors between them,
# lamps, a concrete dock with black bumpers and a railed ladder, round roof vents, and the white liquid nitrogen tank
# on its legs inside yellow posts. The gas company's name on the tank is left off.
# Estimates: the other three sides, which no photo shows; the doors there stand where the aerial photo has concrete pads.
#
# usage: python -I university_stores.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 2355,502 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/university_stores.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(2358.4, 506.55, 84.133)
MATS = {
    'wall': ('siding', rgb(206, 194, 168)),
    'rib': ('trim', rgb(184, 170, 142)),
    'trim': ('trim', rgb(232, 232, 224)),
    'roof': ('flat_roof', rgb(246, 246, 240)),
    'seam': ('trim', rgb(222, 224, 220)),
    'fascia': ('trim', rgb(206, 210, 208)),
    'fascia2': ('trim', rgb(236, 238, 234)),
    'under': ('trim', rgb(168, 160, 142)),
    'dock': ('trim', rgb(216, 210, 192)),
    'line': ('trim', rgb(190, 184, 164)),
    'door': ('trim', rgb(214, 204, 180)),
    'frame': ('trim', rgb(150, 142, 124)),
    'hood': ('trim', rgb(126, 126, 124)),
    'slab': ('stone', rgb(200, 194, 180)),
    'black': ('iron', rgb(52, 52, 54)),
    'kit': ('iron', rgb(190, 196, 198)),
    'rail': ('iron', rgb(206, 210, 210)),
    'tank': ('trim', rgb(248, 248, 244)),
    'tank2': ('trim', rgb(222, 224, 222)),
    'yellow': ('trim', rgb(238, 200, 76)),
    'red': ('trim', rgb(204, 62, 58)),
    'blue': ('trim', rgb(70, 136, 196)),
    'ink': ('trim', rgb(48, 112, 78)),
    'dark': ('glass', rgb(44, 42, 40)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(2358.4, 506.55, -7.7)                      # e to the east, d to the south
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
rect = lambda e0, e1, d0, d1: [T(e0, d0), T(e1, d0), T(e1, d1), T(e0, d1)]
C0, S0 = math.cos(math.radians(-7.7)), math.sin(math.radians(-7.7))
back = lambda x, y: (x * C0 - y * S0, -x * S0 - y * C0)
W, E, N, F, MID = -12.7, 12.9, -28.0, 27.1, 0.1
big = lambda x, y: u(92.75) - 0.205 * abs(back(x, y)[0] - MID)
AW, AE, AN, AF, AM = -17.3, -12.75, 25.9, 33.3, -15.4
small = lambda x, y: u(88.0) - 0.36 * abs(back(x, y)[0] - AM)
g, low = u(84.33), u(83.2)
way = Vector(T(1, 0)) - Vector(T(0, 0))


def wall(sd, h, holes=(), over=0.3, gap=0.62, foot=None, base=None):
    """A ribbed metal wall up to its sloping roof."""
    slope_wall(sd, [(99, 'wall')], h, list(holes), over=over, foot=foot)
    s = max((sd.L * k / 200 for k in range(201)), key=lambda s: h(*sd.at(s)))
    if 0.2 < s < sd.L - 0.2: poly([(*sd.at(0), h(*sd.at(0)) - over), (*sd.at(sd.L), h(*sd.at(sd.L)) - over), (*sd.at(s), h(*sd.at(s)) - over)], 'wall')
    n = round(sd.L / gap)
    for k in range(1, n):
        s = sd.L * k / n
        z, t = g if base is None else base, h(*sd.at(s)) - over
        for a, b, lo, hi in sorted(holes, key=lambda q: q[2]):
            if a - 0.12 < s < b + 0.12: z = max(z, hi + 0.1)
        face(sd, s - 0.035, s + 0.035, z, t, 'rib', 0.02)


def rolling(sd, a, b, tall):
    roll_door(sd, a, b, g, g + tall, 'dock', 'line', 0.16, 'trim')
    for s in (a - 0.06, b + 0.06): box(sd, s - 0.09, s + 0.09, 0, 0.05, g, g + tall + 0.1, 'trim', skip='KB')
    box(sd, a - 0.15, b + 0.15, 0, 0.05, g + tall, g + tall + 0.14, 'trim', skip='K')


def plain(sd, a, b): solid_door(sd, a, b, g, 2.15, 'door', 'trim', wall_mat='trim')
def lamp_(sd, s, z): box(sd, s - 0.24, s + 0.24, 0, 0.3, g + z, g + z + 0.32, 'black', skip='K')
def spout(sd, s, h): box(sd, s - 0.06, s + 0.06, 0, 0.12, g, h(*sd.at(s)) - 0.35, 'rib', skip='KBT')


roof(rect(W - 0.35, MID, N - 0.25, F + 0.25), big, t=0.32, seam=(way, 2.4))
roof(rect(MID, E + 0.35, N - 0.25, F + 0.25), big, t=0.32, seam=(way, 2.4))

# --- the dock side; s runs from the far north end down to the tank ---
sd = S(W, N, W, F)
at_ = lambda s: sd.L - s                               # measured in the photo from the south end
rolls = [(at_(9.6), at_(6.9)), (at_(21.7), at_(19.0)), (at_(28.8), at_(26.2))]
men = [(at_(11.45), at_(10.45)), (at_(23.6), at_(22.6)), (at_(25.9), at_(24.95))]
bay = (at_(53.6), at_(50.2), g, g + 3.0)
wall(sd, big, [(a, b, g, g + 3.65) for a, b in rolls] + [(a, b, g, g + 2.15) for a, b in men] + [bay])
for a, b in rolls:
    rolling(sd, a, b, 3.65)
    lamp_(sd, (a + b) / 2, 4.35)
for a, b in men: plain(sd, a, b)
lamp_(sd, at_(10.9), 2.4)
lamp_(sd, at_(35.5), 3.9)
opening(sd, *bay, 0.5, 'hood')
face(sd, *bay, 'dark', -0.5)
box(sd, bay[0] - 0.25, bay[1] + 0.25, 0, 0.5, g + 3.0, g + 4.2, 'hood', skip='K')
for s in (12.3, 24.35, 33.6, 43.6): spout(sd, at_(s), big)
for s in (18.0, 30.0): box(sd, at_(s) - 0.35, at_(s) + 0.35, 0.05, 0.15, g + 3.05, g + 3.15, 'rail', skip='K')
# the dock itself
dock = S(-15.7, N + 1.0, -15.7, AN)
TOP = g + 0.1
ring = [(*T(-15.7, N + 1), TOP), (*T(-15.7, AN), TOP), (*T(W, AN), TOP), (*T(W, N + 1), TOP)]
poly(ring, 'slab')
face(dock, 0, dock.L, low - 0.6, TOP, 'slab')
face(S(W, N + 1, -15.7, N + 1), 0, 3.0, low - 0.6, TOP, 'slab')
face(dock, 0, dock.L, g - 0.16, g - 0.12, 'line', 0.012)
for s in (13.2, 14.6, 26.9, 28.3):
    k = dock.L - (s - (F - AN))
    box(dock, k - 0.45, k + 0.45, 0, 0.16, g - 0.42, g - 0.06, 'black', skip='K')
k = dock.L - 9.4
for s in (k - 0.35, k + 0.35):
    box(dock, s - 0.03, s + 0.03, 0.12, 0.18, low - 0.1, g + 1.0, 'rail', skip='B')
    box(dock, s - 0.03, s + 0.03, -0.7, 0.18, g + 0.95, g + 1.0, 'rail')
    box(dock, s - 0.03, s + 0.03, -0.7, -0.64, g, g + 1.0, 'rail', skip='B')
for z in (0.25, 0.55, 0.85): box(dock, k - 0.35, k + 0.35, 0.1, 0.2, low + z, low + z + 0.05, 'rail')

# --- the other sides ---
sd = S(W, F, E, F)
door = (14.3, 15.4, g, g + 2.15)
wall(sd, big, [door])
plain(sd, *door[:2])
lamp_(sd, 14.85, 2.5)
box(sd, 13.2, 16.6, 0, 1.9, g - 0.4, g + 0.02, 'slab', skip='KB')
sd = S(E, F, E, N)
spots = [(6.5, 9.9), (18.6, 22.0), (24.0, 27.4)]
wall(sd, big, [(a, b, g, g + 3.65) for a, b in spots] + [(13.3, 14.3, g, g + 2.15), (36.0, 37.0, g, g + 2.15)])
for a, b in spots:
    rolling(sd, a, b, 3.65)
    lamp_(sd, (a + b) / 2, 4.35)
plain(sd, 13.3, 14.3)
plain(sd, 36.0, 37.0)
for s in (11.8, 23.0, 33.6, 43.6): spout(sd, s, big)
for a, b in ((5.6, 11.0), (17.6, 28.6)): box(sd, a, b, 0, 3.2, g - 0.5, g + 0.02, 'slab', skip='KB')
sd = S(E, N, W, N)
wall(sd, big, [(21.0, 22.0, g, g + 2.15)])
plain(sd, 21.0, 22.0)
lamp_(sd, 21.5, 2.5)
for sd in (S(W, N, W, F), S(E, F, E, N)):
    for s in (0.08, sd.L - 0.08): box(sd, s - 0.08, s + 0.08, 0, 0.05, g, big(*sd.at(s)) - 0.3, 'trim', skip='KB')
for sd in (S(W, F, E, F), S(E, N, W, N)):
    for s in (0.08, sd.L - 0.08): box(sd, s - 0.08, s + 0.08, 0, 0.05, g, big(*sd.at(s)) - 0.3, 'trim', skip='KB')

# --- the small building at the corner, on its concrete foot ---
roof(rect(AW - 0.3, AM, AN - 0.2, AF + 0.3), small, t=0.25, seam=(way, 0.9))
roof(rect(AM, AE + 0.25, AN - 0.2, AF + 0.3), small, t=0.25, seam=(way, 0.9))
for sd in (S(AW, AN, AW, AF), S(AW, AF, AE, AF), S(AE, AF, AE, F), S(W, AN, AW, AN)):
    wall(sd, small, [(1.6, 2.6, g, g + 2.15)] if sd.L > 4.4 and sd.L < 5 else [], over=0.22, gap=0.5)
    if 4.4 < sd.L < 5 and sd.n.y < 0: plain(sd, 1.6, 2.6)
    face(sd, 0, sd.L, low - 0.5, g - 0.05, 'slab', 0.06)
    quad((*sd.at(0, 0.06), g - 0.05), (*sd.at(sd.L, 0.06), g - 0.05), (*sd.at(sd.L), g - 0.05), (*sd.at(0), g - 0.05), 'slab')

# --- the nitrogen tank ---
p = T(-19.2, 28.9)
z = min(ground(*p), low + 0.1)
tube(p, 1.62, z + 1.0, z + 4.75, 'tank', n=18, top=False)
tube(p, 1.62, z + 4.75, z + 5.02, 'tank', n=18, r1=1.1, top=False)
tube(p, 1.1, z + 5.02, z + 5.14, 'tank', n=18, r1=0.15)
tube(p, 0.9, z + 0.8, z + 1.0, 'tank2', n=18, r1=1.62, top=False)
for j in range(4):
    a = math.radians(20 + 90 * j)
    q = p + Vector((1.4 * math.cos(a), 1.4 * math.sin(a)))
    tube(q, 0.2, z - 0.2, z + 1.1, 'tank2', n=5, r1=0.32, top=False)
face_ = Side(p + (T(-1, 0.35) - T(0, 0)).normalized() * 1.68 + (T(-0.35, -1) - T(0, 0)).normalized() * 0.5, p + (T(-1, 0.35) - T(0, 0)).normalized() * 1.68 - (T(-0.35, -1) - T(0, 0)).normalized() * 0.5)
m, h = face_.L / 2, z + 4.0
r = 0.24
for dx, dz, mat in ((0, r, 'red'), (-r, 0, 'blue'), (r, 0, 'yellow'), (0, -r, 'tank2')): shape(face_, m + dx, 0.0, [(0, h + dz + r), (-r, h + dz), (0, h + dz - r), (r, h + dz)], mat)
text(face_, m, 0.0, z + 2.55, 'LIQUID NITROGEN', 0.2, 'ink', width=1.15)
for e, d in ((-21.9, 26.2), (-21.9, 28.0), (-21.9, 29.9), (-21.9, 31.7), (-20.1, 32.2), (-18.3, 32.2), (-19.3, 25.3)):
    q = T(e, d)
    tube(q, 0.13, ground(*q) - 0.2, ground(*q) + 1.25, 'yellow', n=7)

# --- the roof's round vents, and the small boxes beside them ---
for x, zz in ((2350.0, 502.7), (2351.2, 512.4), (2352.7, 524.5), (2363.9, 501.0), (2365.1, 510.6), (2366.7, 522.7), (2348.5, 482.5), (2349.5, 491), (2361.9, 481), (2362.9, 489.4)):
    p = at(x, zz)
    h = big(*p)
    tube(p, 0.26, h - 0.2, h + 0.55, 'tank2', n=7, top=False)
    tube(p, 0.3, h + 0.5, h + 0.78, 'kit', n=8, r1=0.43, top=False)
    tube(p, 0.43, h + 0.78, h + 1.1, 'kit', n=8, r1=0.16)
for x, zz in ((2352.3, 501.8), (2353.4, 511.6), (2354.9, 523.6), (2360.6, 500.8), (2361.8, 510.3), (2363.3, 522.3)):
    p = at(x, zz)
    e, d = back(*p)
    crate(T, e - 0.3, e + 0.3, d - 0.6, d + 0.6, big(*p) - 0.2, big(*p) + 0.45, 'kit')
finish('university_stores', MATS, __file__, high=8.0, floor=0.0)
