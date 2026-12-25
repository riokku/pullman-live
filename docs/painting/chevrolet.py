# Builds the Chevrolet dealership on Southeast Bishop Boulevard, with the two white buildings behind it, for Pullman
# Live (decision 0250).
#
# The shape is measured from the 2024 lidar survey's own points: the long workshop with its low gable, the block beside
# it, the lower strip behind that, the showroom in front and the small annex between; and the two sheds. Two photos the
# dealer put online gave the front: a bright blue panelled gateway round the entrance, taller than the roof, white
# lettering, a white ribbed band over dark glass whose end corners are round, a blue strip under the glass, and garage
# openings with round corners on the workshop. The carmaker's emblem and the university emblems on the glass are left out.
# Estimates: how many garage openings there are, the back and east walls, and the sheds' doors.
#
# usage: python -I chevrolet.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Chevrolet" --grid 3 --margin 48 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/chevrolet.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(-249.46, 1662.49, 53.62)
MATS = {
    'wall': ('siding', rgb(246, 248, 250)),
    'white': ('trim', rgb(248, 248, 246)),
    'pale': ('trim', rgb(222, 226, 228)),
    'rib': ('siding', rgb(204, 210, 214)),
    'roof': ('flat_roof', rgb(246, 247, 246)),
    'seam': ('trim', rgb(222, 226, 228)),
    'fascia': ('trim', rgb(214, 218, 220)),
    'fascia2': ('trim', rgb(248, 248, 246)),
    'under': ('trim', rgb(196, 198, 196)),
    'blue': ('trim', rgb(64, 146, 232)),
    'blue2': ('trim', rgb(40, 112, 194)),
    'letters': ('trim', rgb(255, 255, 255)),
    'letters2': ('trim', rgb(160, 180, 200)),
    'grey': ('trim', rgb(150, 156, 160)),
    'kit': ('iron', rgb(168, 172, 170)),
    'line': ('iron', rgb(96, 102, 106)),
    'frame': ('iron', rgb(48, 52, 56)),
    'door': ('trim', rgb(176, 180, 180)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(74, 98, 112)),
    'glass_dark': ('glass', rgb(44, 58, 68)),
}
lot = turned(-249.4, 1683.1, 9.6)         # east along the showroom's front from its west corner, and south


def fall(a, b, za, zb):
    """A roof height going from za at one spot to zb at another."""
    a, b = Vector(a), Vector(b)
    d = (b - a) / (b - a).length_squared
    return lambda x, y: za + (zb - za) * (Vector((x, y)) - a).dot(d)


def gable(f, e0, e1, d0, dr, d1, h0, hr, h1, over=0.35):
    """Two roof slopes meeting at a ridge along the frame's east; gives the height of the wall tops."""
    for a, b, za, zb in ((d0 - over, dr, h0, hr), (d1 + over, dr, h1, hr)):
        h = fall(f(0, a), f(0, b), up(za), up(zb))
        roof([f(e0 - over, a), f(e1 + over, a), f(e1 + over, b), f(e0 - over, b)], h, 0.32, seam=(tuple(f(0, 1) - f(0, 0)), 1.9))
    n, s = fall(f(0, d0 - over), f(0, dr), up(h0), up(hr)), fall(f(0, d1 + over), f(0, dr), up(h1), up(hr))
    return lambda x, y: min(n(x, y), s(x, y))


def corners(sd, s0, s1, z1, r, mat, out=0.0):
    """The two rounded upper corners of an opening, filled in with the wall's material."""
    for s, k in ((s0, 1), (s1, -1)):
        arc = [(s + k * r * (1 - math.sin(t * math.pi / 8)), z1 - r * (1 - math.cos(t * math.pi / 8))) for t in range(5)]
        pts = [(s, z1)] + (arc[::-1] if k == 1 else arc)
        poly([(*sd.at(a, out), z) for a, z in pts], mat)


def bays(sd, places, wide, top, mat='wall'):
    """Garage openings with round upper corners and grey doors, along a workshop wall."""
    out = []
    for s in places:
        z = seen(sd, s) + 0.03
        out.append((s - wide / 2, s + wide / 2, z, z + top))
    return out


def fill_bays(sd, holes, depth=0.7):
    for k, h in enumerate(holes):
        opening(sd, *h, depth, 'pale')
        face(sd, *h, 'door', -depth)
        n = 6
        for j in range(1, n):
            z = h[2] + (h[3] - h[2]) * j / n
            face(sd, h[0], h[1], z - 0.025, z + 0.025, 'grey', -depth + 0.02)
        w = h[1] - h[0]
        for j in range(3):
            a = h[0] + w * (0.12 + 0.28 * j)
            face(sd, a, a + w * 0.2, h[2] + 1.55, h[2] + 1.95, 'glass_dark', -depth + 0.03)
        corners(sd, h[0], h[1], h[3], 0.75, 'wall')


def metal(p, q, h, holes=(), foot=None, every=1.0):
    """A white metal wall with its ribs, up to a flat or sloping top."""
    sd = Side(p, q)
    base = min(ground(*sd.at(s, 0.5)) for s in (0, sd.L / 2, sd.L)) - 0.8 if foot is None else foot
    peak = max((sd.L * k / 200 for k in range(201)), key=lambda s: h(*sd.at(s)))
    if h(*sd.at(peak)) > max(h(*sd.at(0)), h(*sd.at(sd.L))) + 0.05:      # an end wall: a piece each side of the ridge
        for a, b in ((0, peak), (peak, sd.L)):
            metal(sd.at(a), sd.at(b), h, [(x[0] - a, x[1] - a, *x[2:]) for x in holes if a <= x[0] and x[1] <= b], base, every)
        return sd
    slope_wall(sd, [(99, 'wall')], h, list(holes), foot=base, over=0.3)
    n = max(1, round(sd.L / every))
    for k in range(n):
        s = sd.L * (k + 0.5) / n
        t = h(*sd.at(s)) - 0.32
        z = base
        for x in sorted(holes, key=lambda x: x[2]):
            if x[0] - 0.05 < s < x[1] + 0.05: z = x[3]
        face(sd, s - 0.035, s + 0.035, z, t, 'rib', 0.02)
    return sd


# ---- The workshop ----
shop = gable(lot, -36.0, 1.6, -41.9, -29.6, -17.3, 60.7, 61.5, 60.7)
sd = Side(lot(-36.0, -17.3), lot(-7.1, -17.3))
B = bays(sd, [3.2 + 5.1 * k for k in range(5)], 4.0, 3.5)
metal(sd.a, sd.b, shop, B + [(27.0, 28.0, seen(sd, 27.5) + 0.05, seen(sd, 27.5) + 2.2)])
fill_bays(sd, B)
solid_door(sd, 27.0, 28.0, seen(sd, 27.5) + 0.05, 2.15)
metal(lot(-7.1, -17.3), lot(1.6, -17.3), shop, foot=up(59.5))
metal(lot(1.6, -17.3), lot(1.6, -41.9), shop, foot=up(53.0))
sd = Side(lot(1.6, -41.9), lot(-36.0, -41.9))
B = bays(sd, [5.0, 14.0, 23.0], 4.0, 3.5)
metal(sd.a, sd.b, shop, B)
fill_bays(sd, B)
metal(lot(-36.0, -41.9), lot(-36.0, -17.3), shop)

# ---- The block beside it, and the lower strip behind ----
main = gable(lot, 1.75, 22.4, -26.0, -17.4, -9.0, 60.75, 61.25, 60.75, over=0.2)
metal(lot(22.4, -9.0), lot(22.4, -26.0), main)
metal(lot(22.4, -26.0), lot(1.6, -26.0), main, foot=up(59.6))
metal(lot(0.2, -9.0), lot(22.4, -9.0), main, foot=up(58.2))
metal(lot(0.2, -17.3), lot(0.2, -9.0), lambda x, y: up(60.85))
roof([lot(-0.1, -17.3), lot(-0.1, -8.8), lot(1.6, -8.8), lot(1.6, -17.3)], lambda x, y: up(60.9), 0.3)
sd = Side(lot(0.2, -9.0), lot(22.4, -9.0))        # the pale round-cornered panels that stand above the showroom's roof
for k in range(5):
    a = 0.9 + 4.2 * k
    face(sd, a, a + 3.6, up(58.85), up(60.2), 'pale', 0.03)
    corners(sd, a, a + 3.6, up(60.2), 0.6, 'wall', 0.04)
strip_top = fall(lot(0, -33.5), lot(0, -26.0), up(59.35), up(60.05))
roof([lot(1.6, -33.5), lot(22.8, -33.5), lot(22.8, -26.0), lot(1.6, -26.0)], strip_top, 0.3, seam=(tuple(lot(0, 1) - lot(0, 0)), 1.9))
sd = Side(lot(22.5, -26.0), lot(22.5, -33.2))
metal(sd.a, sd.b, strip_top)
sd = Side(lot(22.5, -33.2), lot(1.6, -33.2))
B = bays(sd, [5.0, 11.5], 4.0, 3.2)
metal(sd.a, sd.b, strip_top, B)
fill_bays(sd, B)

# ---- The annex between the workshop and the showroom ----
annex = lambda x, y: up(59.8)
roof([lot(-7.3, -17.3), lot(-7.3, -10.8), lot(0.2, -10.8), lot(0.2, -17.3)], annex, 0.3)
metal(lot(-7.1, -17.3), lot(-7.1, -11.0), annex)
sd = Side(lot(-7.1, -11.0), lot(0.2, -11.0))
B = bays(sd, [3.0], 4.0, 3.3)
metal(sd.a, sd.b, annex, B)
fill_bays(sd, B)

# ---- The showroom: a white ribbed band over dark glass, and the blue gateway ----
F = [lot(0, 0), lot(22.4, 0), lot(22.4, -9.0), lot(0, -9.0)]
front = fall(lot(0, -9.0), lot(0, 0), up(58.75), up(58.3))
roof(F, front, 0.12, seam=(tuple(lot(0, 1) - lot(0, 0)), 1.9))
BAND = up(57.1)


def showroom(p, q, glass):
    sd = Side(p, q)
    g = min(seen(sd, s) for s in (0, sd.L / 2, sd.L))
    holes = [(a, b, g + 0.12, BAND) for a, b in glass]
    top = lambda x, y: front(x, y)
    slope_wall(sd, [(99, 'white')], top, holes, foot=g - 0.8, over=0.12)
    n = round(sd.L / 0.36)
    for k in range(1, n):                                   # the band's ribs
        s = sd.L * k / n
        face(sd, s - 0.02, s + 0.02, BAND + 0.12, front(*sd.at(s)) - 0.2, 'rib', 0.02)
    box(sd, 0, sd.L, 0, 0.12, BAND, BAND + 0.1, 'pale', skip='K')
    for a, b, z0, z1 in holes:
        opening(sd, a, b, z0, z1, 0.45, 'white')
        face(sd, a, b, z0, z0 + 0.5, 'blue', -0.38)
        n = max(1, round((b - a) / 1.7))
        for k in range(n):
            face(sd, a + (b - a) * k / n, a + (b - a) * (k + 1) / n, z0 + 0.5, z1, 'glass' if k % 3 else 'glass_dark', -0.45)
        for k in range(n + 1):
            s = min(max(a + (b - a) * k / n, a + 0.05), b - 0.05)
            face(sd, s - 0.05, s + 0.05, z0 + 0.5, z1, 'frame', -0.41)
        face(sd, a, b, z1 - 0.12, z1, 'frame', -0.4)
        corners(sd, a, b, z1, 0.8, 'white')
    return sd, g


sd, G0 = showroom(lot(0, 0), lot(22.4, 0), [(0.9, 18.6)])
showroom(lot(22.4, 0), lot(22.4, -9.0), [(1.2, 7.8)])
showroom(lot(0, -9.0), lot(0, 0), [(1.2, 7.8)])
A, B1, T0, T1 = 7.0, 14.7, up(57.85), up(59.45)
for a, b in ((A, A + 1.4), (B1 - 1.4, B1)):
    box(sd, a, b, -0.3, 1.1, G0 - 0.6, T0, 'blue', skip='TB')
    for z in (G0 + 0.95, G0 + 1.85, G0 + 2.75, G0 + 3.65): face(sd, a, b, z - 0.018, z + 0.018, 'blue2', 1.115)
box(sd, A, B1, -0.3, 1.1, T0, T1, 'blue')
for k in range(1, 7):
    s = A + 1.3 + (B1 - A - 2.6) * (k - 1) / 5
    face(sd, s - 0.018, s + 0.018, T0, T1, 'blue2', 1.115)
face(sd, A, B1, T0 + 0.78, T0 + 0.82, 'blue2', 1.115)
face(sd, A, B1, T0 - 0.015, T0 + 0.02, 'blue2', 1.115)
box(sd, A + 1.4, B1 - 1.4, 0.0, 0.5, BAND, T0, 'white', skip='KLR')
text(sd, (A + B1) / 2 + 0.95, 1.2, T0 + 0.82, 'CHEVROLET', 0.62, 'letters', weight=0.012, width=4.5, edge=0.035, edge_mat='letters2')
glass_doors(sd, 9.9, 11.8, G0 + 0.12, 2.3, 1, frame='frame', depth=0.36, reveal=False)
for s in (A + 2.2, (A + B1) / 2, B1 - 2.2): box(sd, s - 0.2, s + 0.2, 0.6, 0.9, T0 - 0.08, T0, 'light', skip='TK')
for e, d, w, t in ((5.0, -21, 2.0, 1.6), (13.0, -14.5, 1.8, 1.8), (18, -22, 0.7, 0.7), (-11, -26.5, 1.6, 1.6), (-24, -35, 0.7, 0.7)):
    p = lot(e, d)
    z = (main if e > 1 else shop)(*p) - 0.15
    unit(Side(lot(0, 0), lot(1, 0)), *((p - lot(0, 0)).dot(Side(lot(0, 0), lot(1, 0)).t), (p - lot(0, 0)).dot(Side(lot(0, 0), lot(1, 0)).n)), w, t, z, 1.0)


# ---- The shed at the lot's west end: a long gable with a notch out of its corner ----
W = turned(-324.0, 1602.5, 0.6)
ridge = W(10.6, 0).x


def shed(x, y):
    return up(59.6) - (0.075 * (ridge - x) if x < ridge else 0.11 * (x - ridge))


roof([W(-0.3, 5.5), W(-0.3, 24.5), W(10.6, 24.5), W(10.6, -0.3), W(4.7, -0.3), W(4.7, 5.5)], shed, 0.3, seam=((1, 0), 2.0))
roof([W(10.6, -0.3), W(10.6, 24.5), W(16.6, 24.5), W(16.6, -0.3)], shed, 0.3, seam=((1, 0), 2.0))
metal(W(0, 5.8), W(0, 24.2), shed)
sd = Side(W(0, 24.2), W(16.3, 24.2))
B = [(a, a + 3.2, seen(sd, a + 1.6) + 0.03, seen(sd, a + 1.6) + 3.3) for a in (1.6, 6.4, 11.4)]
metal(W(0, 24.2), W(10.6, 24.2), shed, B[:2])
metal(W(10.6, 24.2), W(16.3, 24.2), shed, [(B[2][0] - 10.6, B[2][1] - 10.6, B[2][2], B[2][3])])
for h in B: roll_door(sd, *h, mat='door', line='grey', depth=0.2)
sd = Side(W(16.3, 24.2), W(16.3, 0))
B = [(a, a + 3.0, seen(sd, a + 1.5) + 0.03, seen(sd, a + 1.5) + 3.0) for a in (3.0, 8.6, 14.2)]
g = seen(sd, 20)
metal(sd.a, sd.b, shed, B + [(19.6, 20.6, g + 0.04, g + 2.2)])
for h in B: roll_door(sd, *h, mat='door', line='grey', depth=0.2)
solid_door(sd, 19.6, 20.6, g + 0.04, 2.16)
metal(W(16.3, 0), W(10.6, 0), shed)
metal(W(10.6, 0), W(5, 0), shed)
metal(W(5, 0), W(5, 5.8), shed)
metal(W(5, 5.8), W(0, 5.8), shed)

# ---- The shed behind the workshop, its ridge set back and a lean-to on its west end ----
E = turned(-255.9, 1602.5, 10.8)
etop = gable(E, 0.3, 22.6, 0.3, 8.6, 13.0, 57.9, 61.3, 58.5, over=0.3)
sd = Side(E(0.3, 13.0), E(22.6, 13.0))
B = [(a, a + 3.4, seen(sd, a + 1.7) + 0.03, seen(sd, a + 1.7) + 3.2) for a in (2.0, 7.4, 12.8)]
g = seen(sd, 19)
metal(sd.a, sd.b, etop, B + [(18.4, 19.4, g + 0.04, g + 2.2)])
for h in B: roll_door(sd, *h, mat='door', line='grey', depth=0.2)
solid_door(sd, 18.4, 19.4, g + 0.04, 2.16)
for a, b in ((E(22.6, 13.0), E(22.6, 8.6)), (E(22.6, 8.6), E(22.6, 0.3)), (E(22.6, 0.3), E(0.3, 0.3)), (E(0.3, 0.3), E(0.3, 8.6)), (E(0.3, 8.6), E(0.3, 13.0))): metal(a, b, etop)
lean = fall(E(-1.9, 0), E(0.3, 0), up(57.3), up(57.7))
roof([E(-2.0, 0.6), E(-2.0, 13.0), E(0.3, 13.0), E(0.3, 0.6)], lean, 0.2)
for a, b in ((E(-1.8, 0.8), E(-1.8, 12.8)), (E(-1.8, 12.8), E(0.3, 12.8)), (E(0.3, 0.8), E(-1.8, 0.8))): metal(a, b, lean)

finish('chevrolet', MATS, __file__, high=7.5, floor=0.0)
