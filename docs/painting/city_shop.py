# Builds two buildings of the City of Pullman's equipment yard on NW Guy Street for Pullman Live (decision 0361):
# `shop`, where the city's trucks and machines are repaired, and `arch`, the long rounded storage building beside it.
#
# Every roof's outline and height is measured from the 2024 lidar survey. The shop follows the photos of its builder,
# Mark Guho Construction: the south end with its two tall doors, numbered 5 and 6, and the open bay beside them under the
# same roof; and the north end with its red strips, two storeys of windows and the front door under a small canopy. Tan
# ribbed metal, dark red panels, white roll-up doors with a row of panes, red posts at every corner. The low older wing
# has the numbered doors the photos catch the ends of; the aerial photo shows four along its south side. The rounded
# building shows in the second photo through the open bay: pale panels between red ribs. The rest of it is from the
# aerial photo, red at the street end and grey-blue beyond.
# Estimates: the wing's far end, its fourth door on the north side, and both ends of the rounded building.
#
# usage: python -I city_shop.py <ground.json> <out.blend> <out.glb> shop|arch
#   ground.json from node tools/landmark-footprint.mjs --at -945.4,-492.3 (shop) or --at -939.3,-427.9 (arch)
#   --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/city_shop.glb (or city_shop_arch.glb)
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

ARCH = sys.argv[-1].endswith('arch')
place(*((-939.35, -427.87, 14.57) if ARCH else (-941.04, -493.1, 14.76)))
MATS = {
    'wall': ('siding', rgb(202, 190, 168)),
    'rib': ('trim', rgb(178, 162, 136)),
    'red': ('siding', rgb(158, 58, 54)),
    'redline': ('trim', rgb(118, 42, 42)),
    'roof': ('flat_roof', rgb(232, 224, 202)),
    'fascia': ('trim', rgb(84, 74, 68)),
    'fascia2': ('trim', rgb(104, 92, 84)),
    'under': ('trim', rgb(128, 120, 110)),
    'inside': ('siding', rgb(150, 142, 130)),
    'steel': ('trim', rgb(112, 62, 54)),
    'dock': ('trim', rgb(240, 238, 230)),
    'line': ('trim', rgb(196, 194, 188)),
    'door': ('trim', rgb(160, 142, 124)),
    'frame': ('trim', rgb(74, 62, 56)),
    'plate': ('trim', rgb(248, 246, 240)),
    'blue': ('trim', rgb(52, 74, 122)),
    'post': ('trim', rgb(196, 48, 44)),
    'kit': ('iron', rgb(168, 170, 170)),
    'slab': ('stone', rgb(206, 198, 184)),
    'pale': ('trim', rgb(226, 232, 228)),
    'blind': ('trim', rgb(208, 216, 214)),
    'sheet': ('siding', rgb(172, 188, 188)),
    'rust': ('siding', rgb(168, 84, 72)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up


def shop():
    T = turned(-941, -493, 0)                         # e to the east, d to the south
    S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
    east = lambda x: x - 941.04 + 941
    south = lambda y: -493.1 - y + 493
    RIDGE, W, BAY, E, N, BN, F = 11.7, -1.5, 16.4, 23.4, -13.7, -6.0, 15.5
    big = lambda x, y: u(25.25) - 0.1685 * abs(east(x) - RIDGE)
    low = lambda x, y: u(22.55) - 0.205 * abs(south(y) - 2.2)
    g = u(14.85)

    def rect(e0, e1, d0, d1): return [T(e0, d0), T(e1, d0), T(e1, d1), T(e0, d1)]

    def crest(sd, a, b, h):
        """Where a roof's ridge crosses a wall between two spots on it, if it does."""
        s = max((a + (b - a) * k / 200 for k in range(201)), key=lambda s: h(*sd.at(s)))
        return s if a + 0.2 < s < b - 0.2 else None

    def wall(sd, h, holes=(), over=0.3, gap=1.1):
        """A tan metal wall up to its sloping roof, with the seams between its sheets."""
        slope_wall(sd, [(99, 'wall')], h, list(holes), over=over)
        s = crest(sd, 0, sd.L, h)
        if s: poly([(*sd.at(0), h(*sd.at(0)) - over), (*sd.at(sd.L), h(*sd.at(sd.L)) - over), (*sd.at(s), h(*sd.at(s)) - over)], 'wall')
        n = max(2, round(sd.L / gap))
        for k in range(1, n):
            s = sd.L * k / n
            if any(a - 0.05 < s < b + 0.05 for a, b, *_ in holes): continue
            face(sd, s - 0.03, s + 0.03, g - 0.2, h(*sd.at(s)) - over, 'rib', 0.02)

    def panel(sd, a, b, z0, h, over=0.3, out=0.04):
        """A dark red panel from z0 up to the roof or to a level, with its level ribs."""
        t0, t1 = (h(*sd.at(a)) - over, h(*sd.at(b)) - over) if callable(h) else (h, h)
        s = crest(sd, a, b, h) if callable(h) else None
        poly([(*sd.at(a, out), z0), (*sd.at(b, out), z0), (*sd.at(b, out), t1)] + ([(*sd.at(s, out), h(*sd.at(s)) - over)] if s else []) + [(*sd.at(a, out), t0)], 'red')
        n = max(1, round((min(t0, t1) - z0) / 0.55))
        for k in range(1, n): face(sd, a, b, z0 + k * 0.55 - 0.025, z0 + k * 0.55 + 0.025, 'redline', out + 0.015)

    def rolling(sd, a, b, tall, number, ink='frame', plate='plate', rows=(1.25, 1.85)):
        """A white roll-up door with its row of panes and its number above."""
        roll_door(sd, a, b, g, g + tall, 'dock', 'line', 0.18, 'fascia')
        w = (b - a - 0.3) / 4
        for k in range(4): face(sd, a + 0.15 + k * w + 0.05, a + 0.15 + (k + 1) * w - 0.05, g + rows[0], g + rows[1], pick(3), -0.14)
        if number:
            m = (a + b) / 2
            face(sd, m - 0.17, m + 0.17, g + tall + 0.1, g + tall + 0.52, plate, 0.07)
            text(sd, m, 0.085, g + tall + 0.31, number, 0.26, ink)

    def posts(sd, spots, out=0.5):
        for s in spots: tube(sd.at(s, out), 0.11, seen(sd, s, out) - 0.2, seen(sd, s, out) + 1.05, 'post', n=6)

    # --- the roofs ---
    roof(rect(W - 0.2, RIDGE, N - 0.2, F + 0.2), big, t=0.3)
    roof(rect(RIDGE, BAY + 0.2, N - 0.2, BN), big, t=0.3)
    roof(rect(RIDGE, E + 0.2, BN - 0.2, F + 0.2), big, t=0.3)
    roof(rect(-31.7, W, -6.3, 2.2), low, t=0.28)
    roof(rect(-31.7, W, 2.2, 10.5), low, t=0.28)

    # --- the south end: doors 5 and 6, and the open bay ---
    sd = S(W, F, BAY, F)
    doors = [(3.9, 8.9), (11.1, 16.1)]
    man = (9.35, 10.35, g, g + 2.3)
    wall(sd, big, [(a, b, g, g + 5.1) for a, b in doors] + [man])
    for (a, b), n in zip(doors, '56'):
        rolling(sd, a, b, 5.1, n, rows=(1.35, 1.95))
        panel(sd, a, b, g + 5.16, big)
    solid_door(sd, man[0], man[1], g, 2.3, 'door', 'fascia', wall_mat='fascia')
    face(sd, 9.75, 10.15, g + 1.45, g + 2.05, 'glass', -0.04)
    box(sd, 0.35, 1.3, 0, 0.3, g + 0.95, g + 2.2, 'kit', skip='K')
    box(sd, 1.35, 2.0, 0, 0.25, g + 0.95, g + 1.75, 'kit', skip='K')
    for s in (0.5, 0.8, 1.1, 1.7): tube(sd.at(s, 0.12), 0.05, g - 0.2, g + 1.0, 'kit', n=5, top=False)
    for s in (1.0, 9.85, sd.L - 0.8): box(sd, s - 0.18, s + 0.18, 0, 0.22, g + (3.15 if 5 < s < 15 else 4.6), g + (3.3 if 5 < s < 15 else 4.95), 'frame', skip='K')
    posts(sd, (-0.25, 3.6, 9.05, 10.85, 16.4, 18.3, 24.6))
    sd = S(W, N, W, F)
    wall(sd, lambda x, y: big(x, y), over=0.3)
    # the bay: the shop's own wall, a clad wall on the far side, steel frames between
    sd = S(BAY, F, BAY, N)
    wall(sd, big, [(12.0, 13.0, g, g + 2.2), (24.4, 25.4, g, g + 2.2)])
    for a in (12.0, 24.4): solid_door(sd, a, a + 1.0, g, 2.2, 'door', 'fascia', wall_mat='fascia')
    box(sd, sd.L - 1.6, sd.L - 1.1, 0, 0.04, g + 4.0, g + 5.9, 'blue', skip='K')
    out_, in_ = S(E, F, E, BN), S(E - 0.18, BN, E - 0.18, F)
    wall(out_, big)
    slope_wall(in_, [(99, 'inside')], big, over=0.3)
    for s in (0.15, 5.5, 10.8, 16.1, in_.L - 0.15):
        box(in_, s - 0.14, s + 0.14, 0, 0.35, g - 0.3, big(*in_.at(0)) - 0.3, 'steel', skip='KB')
        a, b = in_.at(s, 0.0), S(BAY, F, BAY, N).at(in_.L - s + 0.0, 0.0)
        beam = Side(b, a)
        quad((*beam.at(0), big(*b) - 0.75), (*beam.at(beam.L), big(*a) - 0.75), (*beam.at(beam.L), big(*a) - 0.3), (*beam.at(0), big(*b) - 0.3), 'steel')
        back = beam.flip()
        quad((*back.at(0), big(*a) - 0.75), (*back.at(back.L), big(*b) - 0.75), (*back.at(back.L), big(*b) - 0.3), (*back.at(0), big(*a) - 0.3), 'steel')
    for z in (2.2, 4.4, 6.4): box(in_, 0, in_.L, 0, 0.16, g + z, g + z + 0.12, 'steel', skip='KLR')
    for d in (F, BN):
        end = S(E - 0.18, d, E, d) if d == F else S(E, d, E - 0.18, d)
        face(end, 0, end.L, g - 0.3, big(*end.at(0)) - 0.3, 'wall')

    # --- the north end: the offices ---
    sd = S(BAY, N, W, N)
    strips = [(2.35, 4.6), (7.25, 10.0)]
    wins = [(a, b, g + z0, g + z1) for a, b in strips for z0, z1 in ((0.95, 2.2), (4.75, 5.8))]
    way, wide = (5.3, 6.85, g, g + 2.35), (12.2, 14.6, g, g + 2.9)
    wall(sd, big, wins + [way, wide])
    for a, b in strips:
        panel(sd, a, b, g + 0.02, g + 0.9)
        panel(sd, a, b, g + 2.25, g + 4.7)
        panel(sd, a, b, g + 5.85, big)
    for k, w in enumerate(wins): window(sd, *w, 2, 1, mat='fascia', glass='glass' if k in (1, 2, 3) else 'glass_dark')
    panel(sd, 12.2, 14.6, g + 2.98, big)
    window(sd, *way, 2, (0.42, 0.9), mat='fascia', frame='door', bar=0.14, glass='glass')
    opening(sd, *wide, 0.1, 'fascia')
    face(sd, *wide, 'door', -0.1)
    face(sd, 13.38, 13.42, g, g + 2.9, 'rib', -0.08)
    a, b = sd.at(4.8), sd.at(8.1)
    a1, b1 = sd.at(4.8, 1.25), sd.at(8.1, 1.25)
    quad((*a1, g + 2.75), (*b1, g + 2.75), (*b, g + 3.35), (*a, g + 3.35), 'wall')
    quad((*b1, g + 2.55), (*a1, g + 2.55), (*a, g + 2.55), (*b, g + 2.55), 'under')
    quad((*a1, g + 2.53), (*b1, g + 2.53), (*b1, g + 2.77), (*a1, g + 2.77), 'fascia')
    for p, q in ((a, a1), (b1, b)):
        hi, lo = (g + 3.35, g + 2.77) if p is a else (g + 2.77, g + 3.35)
        quad((*p, g + 2.53), (*q, g + 2.53), (*q, lo), (*p, hi), 'wall')
    crate(lambda s, o: sd.at(s, o), 0.55, 1.75, 0.35, 1.35, g - 0.2, g + 1.15, 'kit')
    for s, z in ((1.4, 4.65), (17.0, 4.5)): box(sd, s - 0.2, s + 0.2, 0, 0.22, g + z, g + z + 0.35, 'frame', skip='K')
    posts(sd, (0.25, 1.75, 11.9, 14.9, 18.1))

    # --- the low wing ---
    bays = [(25.3, 29.0), (19.25, 22.95), (13.2, 16.9), (7.15, 10.85)]
    for sd, numbers in ((S(-31.5, 10.3, W, 10.3), '4   '), (S(W, -6.1, -31.5, -6.1), '321 ')):
        spots = bays if numbers[0] == '4' else [(30 - b, 30 - a) for a, b in bays]
        wall(sd, low, [(a, b, g, g + 4.0) for a, b in spots])
        for (a, b), n in zip(spots, numbers):
            rolling(sd, a, b, 4.0, n.strip(), rows=(1.3, 1.8), ink='plate' if numbers[0] == '3' else 'frame', plate='blue' if numbers[0] == '3' else 'plate')
            panel(sd, a, b, g + 4.06, low)
        posts(sd, [s for a, b in spots for s in (a - 0.3, b + 0.3)])
        s = 4.4 if numbers[0] == '4' else 26.0
        face(sd, s - 0.5, s + 0.5, g, g + 2.15, 'door', 0.03)
        for m in [(spots[k][0] + spots[k + 1][1]) / 2 for k in (0, 2)]: box(sd, m - 0.18, m + 0.18, 0, 0.2, g + 3.5, g + 3.8, 'frame', skip='K')
    wall(S(-31.5, -6.1, -31.5, 10.3), low)
    roof(rect(-34.3, -31.5, -1.7, 5.6), lambda x, y: u(21.15), t=0.25, mat='under')
    for d in (-1.5, 5.4): tube(T(-34.1, d), 0.1, g - 0.3, u(20.9), 'steel', n=6, top=False)
    crate(T, -30.9, -28.1, 10.5, 12.6, g - 0.3, u(17.0), 'wall', 'roof')
    for e in (-29.5, -17.2, -5.0): crate(T, e - 1.5, e + 1.5, 1.85, 2.55, u(22.3), u(22.75), 'kit')
    for e, d in ((1.6, -7), (3.3, -2.6), (11.0, -10), (15.0, -3), (17.0, 4.3), (15.1, 7.2), (16.9, 9.3)):
        p = T(e, d)
        tube(p, 0.16, big(*p) - 0.1, big(*p) + 0.75, 'kit', n=6)


def arch():
    T = turned(-939.35, -427.87, 25.9)                # e along it towards the street, d across it
    S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
    A, B, JOIN = -35.7, 36.2, 7.5
    # its curve across, from the survey: distance from the middle and height above the sea of the map
    curve = [(-9.0, 14.6), (-8.55, 16.9), (-7.85, 18.2), (-6.8, 19.4), (-5.3, 20.35), (-3.4, 21.05), (-1.15, 21.35), (1.1, 21.05), (3.0, 20.35), (4.5, 19.4), (5.55, 18.2), (6.25, 16.9), (6.7, 14.6)]
    n = 24
    cuts = [A + (B - A) * k / n for k in range(n + 1)]
    last = len(curve) - 2
    for k, (e0, e1) in enumerate(zip(cuts, cuts[1:])):
        street = (e0 + e1) / 2 > JOIN
        for j, ((d0, z0), (d1, z1)) in enumerate(zip(curve, curve[1:])):
            side = j < 3 or j > last - 3
            # the pale panels stand low on both sides, each between two ribs
            parts = ((0.0, 0.16, 'rust' if street else 'sheet'), (0.16, 0.84, 'pale' if street else 'blind'), (0.84, 1.0, 'rust' if street else 'sheet')) if side else ((0.0, 1.0, 'rust' if street else 'sheet'),)
            for a, b, mat in parts:
                p, q = e0 + (e1 - e0) * a, e0 + (e1 - e0) * b
                quad((*T(p, d1), u(z1)), (*T(q, d1), u(z1)), (*T(q, d0), u(z0)), (*T(p, d0), u(z0)), mat)
    for sd, turn in ((S(B, 6.7, B, -9.0), 1), (S(A, -9.0, A, 6.7), -1)):
        ring = [((6.7 - d) if turn > 0 else (d + 9.0), u(z)) for d, z in (curve if turn < 0 else curve[::-1])]
        g = min(seen(sd, 2.0), seen(sd, sd.L - 2.0))
        ring[0], ring[-1] = (ring[0][0], g - 0.4), (ring[-1][0], g - 0.4)
        shape(sd, 0, 0, ring, 'dock')
        m = 7.85
        box(sd, m - 2.6, m + 2.6, 0, 0.08, g - 0.1, g + 4.7, 'rust' if turn > 0 else 'sheet', skip='KB')
        face(sd, m - 2.4, m + 2.4, g - 0.1, g + 4.5, 'line', 0.1)
        for k in range(1, 7): face(sd, m - 2.4, m + 2.4, g + 0.65 * k - 0.025, g + 0.65 * k + 0.025, 'kit', 0.115)
        if turn > 0:
            face(sd, 11.6, 12.6, g - 0.1, g + 2.1, 'door', 0.04)


arch() if ARCH else shop()
finish('city_shop_arch' if ARCH else 'city_shop', MATS, __file__, high=8.0, floor=0.0)
