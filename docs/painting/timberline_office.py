# Builds the leasing office of Timberline on the Green at (1638,-1487), with its pool, for Pullman Live (decision 0366).
#
# A single floor under brown roofs: a long hipped one, a hipped wing to the east, and across the south end a gable whose
# west end is the open porch. Listing photos show the porch from in front (pale posts, a red cross beam with three red
# struts, a tall window under the peak, a red door and a red pair, concrete steps, a red rail along the ramp, big
# windows beside it) and the big white-framed windows by the pool. The 2024 lidar survey gives the roofs (the fit is
# within about 0.15 m), and the aerial photo the pool and its terrace.
# Estimates: the north and east sides' windows, and the exact spots of the chairs and lamps by the pool.
#
# usage: python -I timberline_office.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 1638,-1487 --grid 2 --margin 24 --around
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/timberline_office.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

MATS = {
    'lap': ('siding', rgb(158, 154, 146)),
    'white': ('trim', rgb(250, 246, 236)),
    'pale': ('trim', rgb(206, 200, 190)),
    'red': ('trim', rgb(192, 66, 50)),
    'roof': ('shingle', rgb(152, 118, 94)),
    'fascia': ('trim', rgb(112, 106, 100)),
    'under': ('wood', rgb(122, 110, 100)),
    'floor': ('stone', rgb(206, 202, 192)),
    'rail': ('trim', rgb(48, 48, 52)),
    'water': ('trim', rgb(92, 188, 206)),
    'bush': ('trim', rgb(92, 122, 58)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
place(1638.75, -1484.93, 90.023)
H = House(1638, -1487, 29.7)
K, E, R, T = 0.5, 92.88, 96.2, 0.26             # the slope, the eaves, the main ridge, the roof's thickness
G = 90.1                                        # the ground in front
F = G + 0.45                                    # the floor
N, W, O = -13.35, -3.98, 9.32                   # the main roof: its north, west and east eaves; its ridge is at u 2.67
TOP = E - 0.05
V, VR = 5.67, E + K * 6.35                      # the gable across: its ridge line and height
A, B = -5.4, 8.3                                # where it starts and ends


def pitched(points, h):
    """One slope of a roof over an outline in (u, v), its edges left to fascia()."""
    facing([(*H(*p), up(h(*p))) for p in points], UP, 'roof')


def fascia(p, q, h, out):
    """The board along a roof's edge from p to q, seen from the side `out` (along u, along v)."""
    a, b = H(*p), H(*q)
    way = H.along * out[0] + H.across * out[1]
    facing([(*a, up(h(*p)) - T), (*b, up(h(*q)) - T), (*b, up(h(*q))), (*a, up(h(*p)))], (*way, 0), 'fascia')


west, east = lambda u, v: E + K * (u - W), lambda u, v: E + K * (O - u)
north = lambda u, v: E + K * (v - N)
pitched([(W, N), (2.67, -6.7), (2.67, V), (W, V)], west)
pitched([(O, N), (2.67, -6.7), (2.67, V), (O, V)], east)
pitched([(W, N), (O, N), (2.67, -6.7)], north)
fascia((W, N), (O, N), north, (0, -1)); fascia((W, N), (W, 1.0), west, (-1, 0)); fascia((O, N), (O, -6.2), east, (1, 0))
# the east wing
n2, s2, e2 = lambda u, v: E + K * (v + 6.25), lambda u, v: E + K * (6.35 - v), lambda u, v: E + K * (11.6 - u)
pitched([(2.67, -6.25), (11.6, -6.25), (5.3, 0.05), (2.67, 0.05)], n2)
pitched([(2.67, 6.35), (11.6, 6.35), (5.3, 0.05), (2.67, 0.05)], s2)
pitched([(11.6, -6.25), (11.6, 6.35), (5.3, 0.05)], e2)
fascia((O, -6.25), (11.6, -6.25), n2, (0, -1)); fascia((11.6, -6.25), (11.6, 6.35), e2, (1, 0)); fascia((B, 6.35), (11.6, 6.35), s2, (0, 1))
# the gable across, longer to the south than to the north
g1, g2 = lambda u, v: VR - K * (V - v), lambda u, v: VR - K * (v - V)
LOW = 0.75
pitched([(A, V), (B, V), (B, -0.68), (W, -0.68), (W, LOW), (A, LOW)], g1)
pitched([(A, V), (B, V), (B, 12.02), (A, 12.02)], g2)
facing([(*H(*p), up(h(*p)) - T) for p, h in (((A, V), g1), ((-1.6, V), g1), ((-1.6, LOW), g1), ((A, LOW), g1))], -UP, 'under')
facing([(*H(*p), up(h(*p)) - T) for p, h in (((A, V), g2), ((B, V), g2), ((B, 12.02), g2), ((A, 12.02), g2))], -UP, 'under')
fascia((A, LOW), (W, LOW), g1, (0, -1)); fascia((A, 12.02), (B, 12.02), g2, (0, 1))
for u, way in ((A, (-1, 0)), (B, (1, 0))):
    fascia((u, V), (u, LOW), g1, way); fascia((u, V), (u, 12.02), g2, way)
facing([(*H(*p), up(E) - T) for p in ((W, N), (O, N), (O, -6.25), (11.6, -6.25), (11.6, 6.35), (B, 6.35), (W, 1.0))], -UP, 'under')


def wall(p, q, top=TOP, holes=()):
    """A wall from p to q with its windows, each (metres along, width, sill, height, panes)."""
    sd = H.side(p, q)
    panel(sd, 0, sd.L, [(top, 'lap')], step=14)
    for s in (0.07, sd.L - 0.07): face(sd, s - 0.07, s + 0.07, foot(sd) + 0.5, up(top), 'white', 0.02)
    for s, w, z, h, n in holes: window(sd, s, z, w, h, n, frame='white', rim=0.12)
    return sd


w0, w1, e0, n0, s1 = W + 0.65, 7.7, O - 0.65, N + 0.65, 11.35
wall((e0, n0), (w0, n0), holes=((3.0, 1.6, F + 0.8, 1.3, 2), (8.6, 1.6, F + 0.8, 1.3, 2)))
wall((w0, n0), (w0, LOW + 0.3), holes=((1.9, 2.0, F + 0.35, 1.8, 2), (5.0, 2.0, F + 0.35, 1.8, 2), (8.7, 2.0, F + 0.35, 1.8, 2), (11.3, 2.0, F + 0.35, 1.8, 2)))
wall((e0, -5.6), (e0, n0), holes=((3.4, 1.6, F + 0.8, 1.3, 2),))
wall((10.95, -5.6), (e0, -5.6))
wall((10.95, 5.7), (10.95, -5.6), holes=((3.0, 1.6, F + 0.8, 1.3, 2), (8.0, 1.6, F + 0.8, 1.3, 2)))
wall((w1, 5.7), (10.95, 5.7))
pool = wall((-4.8, s1), (w1, s1), holes=tuple((s, 1.9, F + 0.25, 1.95, 1) for s in (2.0, 4.6, 7.2, 9.8)) + ((11.75, 0.9, F + 0.25, 1.95, 1),))
for p, q in (((w1, s1), (w1, -0.05)),):                     # the gable's east end
    sd = wall(p, q, VR - K * (s1 - V) - T, ((2.4, 1.9, F + 0.25, 1.95, 1),))
    z = VR - K * (s1 - V) - T
    facing([(*H(w1, s1), up(z)), (*H(w1, V), up(VR) - T), (*H(w1, -0.05), up(z))], (*H.along, 0), 'lap')

# the porch: its back wall, the way in, and the wall south of it
IN = -1.7
z = VR - K * 3.9 - T
back = H.side((IN, LOW + 0.3), (IN, 9.3))
panel(back, 0, back.L, [(z, 'lap')], step=14)
c = V - LOW - 0.3
facing([(*H(IN, V - 3.9), up(z)), (*H(IN, V), up(VR) - T), (*H(IN, V + 3.9), up(z))], (*-H.along, 0), 'lap')
facing([(*H(IN, LOW + 0.3), up(z)), (*H(IN, V - 3.9), up(z)), (*H(IN, LOW + 0.3), up(g1(0, LOW + 0.3)) - T)], (*-H.along, 0), 'lap')
side = H.side((-4.8, 9.3), (-4.8, s1))
low = VR - K * (s1 - V) - T
panel(side, 0, side.L, [(low, 'lap')])
facing([(*H(-4.8, 9.3), up(low)), (*H(-4.8, s1), up(low)), (*H(-4.8, 9.3), up(VR - K * (9.3 - V) - T))], (*-H.along, 0), 'lap')
for p, q, way, v in (((w0, LOW + 0.3), (IN, LOW + 0.3), 1, LOW + 0.3), ((IN, 9.3), (-4.8, 9.3), -1, 9.3)):
    h = up(VR - K * abs(v - V) - T)
    facing([(*H(*p), up(G) - 0.8), (*H(*q), up(G) - 0.8), (*H(*q), h), (*H(*p), h)], (*(H.across * way), 0), 'lap')
f = up(F)
door(back, 2.35, 3.25, f, 2.15, 'red', 'red')
face(back, 2.5, 3.1, f + 0.35, f + 2.0, lit(), 0.06)
for s0 in (4.5, 5.45):
    door(back, s0, s0 + 0.9, f, 2.15, 'red', 'red')
    face(back, s0 + 0.15, s0 + 0.75, f + 0.35, f + 2.0, lit(), 0.06)
for s0 in (4.0, 6.5): face(back, s0, s0 + 0.35, f + 0.1, f + 2.1, 'glass', 0.05)
face(back, 3.9, 6.95, f - 0.02, f + 2.25, 'red', 0.015)
z0, zt = f + 2.75, up(VR) - T - 0.75                        # the tall window under the peak
ring = [(c - 0.85, z0), (c + 0.85, z0), (c + 0.85, zt - 0.42), (c, zt), (c - 0.85, zt - 0.42)]
for k, mat, o in ((1.13, 'red', 0.03), (1.0, 'glass', 0.05)):
    mz = (z0 + zt) / 2
    poly([(*back.at(c + (s - c) * k, o), mz + (y - mz) * k) for s, y in ring], mat)
face(back, c - 0.04, c + 0.04, z0, zt - 0.02, 'red', 0.06)
face(back, c - 0.85, c + 0.85, z0 + 0.75, z0 + 0.82, 'red', 0.06)
P0, P1 = V - 3.9, V + 3.3
deckd = H.side((-4.7, LOW + 0.3), (-4.7, 9.3))
box(deckd, 0, deckd.L, -3.1, 0, up(G) - 0.8, f - 0.02, 'floor', skip='KB')
for k in range(3): box(deckd, 2.4, 7.4, 0, 0.35 * (k + 1), up(G) - 0.8, f - 0.15 * (k + 1) + 0.02, 'floor', skip='KB')
bz = F + 2.45
for v in (P0, P1): post(H(-5.0, v), up(G) - 0.5, up(VR - K * abs(v - V)) - T, H.along, 0.24, 'pale')
beam((*H(-5.0, P0), up(bz)), (*H(-5.0, P1), up(bz)), 0.16, 0.3, 'red')
beam((*H(-5.0, V), up(bz)), (*H(-5.0, V), up(VR) - T), 0.14, 0.14, 'red')
for w in (-1, 1): beam((*H(-5.0, V + w * 0.15), up(bz) + 0.15), (*H(-5.0, V + w * 2.1), up(VR - K * 2.1) - T - 0.05), 0.13, 0.14, 'red')
# the ramp along the windows, with its red rail
r0, r1 = -7.5, LOW + 0.3
a = [H(u, v) for u, v in ((w0, r0), (w0, r1 + 1.3), (w0 - 1.4, r1 + 1.3), (w0 - 1.4, r0))]
hs = (up(G) + 0.05, f - 0.02, f - 0.02, up(G) + 0.05)
facing([(*p, h) for p, h in zip(a, hs)], UP, 'floor')
facing([(*a[3], up(G) - 0.6), (*a[2], up(G) - 0.6), (*a[2], hs[2]), (*a[3], hs[3])], (*-H.along, 0), 'floor')
for h in (0.55, 0.95): beam((*a[3], hs[3] + h), (*a[2], hs[2] + h), 0.05, 0.05, 'red')
for k in range(5):
    p = a[3].lerp(a[2], k / 4)
    post(p, hs[3] + (hs[2] - hs[3]) * k / 4, hs[3] + (hs[2] - hs[3]) * k / 4 + 0.97, H.across, 0.05, 'red')

# the pool, its edge and ladders, the black fence, tables and red chairs
M = turned(1630.3, -1468.9, -36.3)
wz = max(ground(*M(u, v)) for u in (-5, 0, 5) for v in (-2.5, 0, 2.5)) + 0.1
for u0, u1, v0, v1 in ((-5.4, 5.4, -2.9, -2.5), (-5.4, 5.4, 2.5, 2.9), (-5.4, -5.0, -2.5, 2.5), (5.0, 5.4, -2.5, 2.5)):
    facing([(*M(u, v), wz + 0.06) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))], UP, 'white')
facing([(*M(u, v), wz) for u, v in ((-5, -2.5), (5, -2.5), (5, 2.5), (-5, 2.5))], UP, 'water')
for p, q in (((-5.4, 2.9), (5.4, 2.9)), ((5.4, 2.9), (5.4, -2.9)), ((5.4, -2.9), (-5.4, -2.9)), ((-5.4, -2.9), (-5.4, 2.9))):
    sd = Side(M(*p), M(*q))
    face(sd, 0, sd.L, wz - 0.5, wz + 0.06, 'white')
for v in (-0.9, 0.9): beam((*M(5.2, v), wz + 0.06), (*M(5.0, v), wz + 0.95), 0.05, 0.05, 'pale'); beam((*M(5.0, v), wz + 0.95), (*M(4.5, v), wz), 0.05, 0.05, 'pale')
P = turned(0, 0, 0)
ring = [(1626.6, -1478.2), (1622.3, -1471.0), (1621.9, -1462.6), (1623.9, -1459.9), (1641.6, -1472.4), (1642.6, -1475.3)]
for p, q in zip(ring, ring[1:]):
    sd = Side(P(*p), P(*q))
    n = max(1, round(sd.L / 3))
    for k in range(n):                                      # in lengths, each on its own ground
        part = sd.part(sd.L * k / n, sd.L * (k + 1) / n)
        g = ground(*part.at(part.L / 2))
        for w in (part, part.flip()): bars(w, 0, w.L, g, 1.45, every=0.5, w=0.05, out=0.015)
for x, zz in ((1625.6, -1473.6), (1637.2, -1470.6)):
    p = P(x, zz)
    g = ground(*p) + 0.08
    tube((p.x, p.y), 0.5, g + 0.68, g + 0.74, 'rail')
    post(p, g, g + 0.7, (1, 0), 0.08, 'rail')
    for k in range(3):
        d = Vector((math.cos(2.1 * k + 0.5), math.sin(2.1 * k + 0.5)))
        q = p + d * 0.95
        s = Side(q - Vector((-d.y, d.x)) * 0.25, q + Vector((-d.y, d.x)) * 0.25)
        box(s, 0, 0.5, -0.25, 0.25, g + 0.38, g + 0.46, 'red')
        box(s, 0, 0.5, 0.2, 0.26, g + 0.46, g + 0.95, 'rail')
        for a_ in (0.05, 0.45): post(s.at(a_, 0.2), g, g + 0.4, d, 0.05, 'rail'); post(s.at(a_, -0.2), g, g + 0.4, d, 0.05, 'rail')
for k, (u, v) in enumerate(((-7.2, 10.4), (-6.3, 12.6), (-8.4, 12.0), (-7.4, -3.5))):
    p = H(u, v)
    bush(p, 0.7 + 0.1 * (k % 2), ground(*p) - 0.1, 1.0, 'bush', seed=k)
finish('timberline_office', MATS, __file__, high=3.5, floor=0.0)
