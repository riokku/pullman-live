# Builds the Pullman Condominiums on NW State Street for Pullman Live (decision 0345), in two models: `west`, the two
# buildings on the uphill side with their long carport, and `east`, the building by the pool with its own.
#
# Every roof's outline and height is measured from the 2024 lidar survey. The faces follow the photos in an estate
# agent's listing (Coldwell Banker): the garden side of the north-west building from the drone and from the pool, in
# three steps, with stacked balconies between cream walls striped with brown window bands; the garden side of the east
# building, in cream brick with pebble-grey panels, wide windows, an air conditioner under each and balconies for two
# homes side by side under a deep roof; its street side above the carport; and the flat white carports on white posts.
# Estimates: the south-west building is behind trees in every photo, so it repeats the east building, which has the
# same balconies in the survey; the uphill sides, the doors under the covered ways and the ends out of sight repeat
# the east building's street side.
#
# usage: python -I pullman_condominiums.py <ground.json> <out.blend> <out.glb> west|east
#   ground.json from node tools/landmark-footprint.mjs --at -59.9,-949.2 (west) or --at -17.6,-938.2 (east)
#   --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_condominiums_<west|east>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

WEST = sys.argv[-1] == 'west'
place(*((-57.5, -947.85, 56.3) if WEST else (-22.09, -937.95, 54.3)))
MATS = {
    'wall': ('brick', rgb(226, 214, 190)),
    'pebble': ('stone', rgb(188, 180, 166)),
    'cream': ('trim', rgb(228, 202, 156)),
    'brown': ('siding', rgb(122, 96, 76)),
    'post': ('trim', rgb(92, 68, 54)),
    'rust': ('siding', rgb(164, 98, 68)),
    'fascia': ('trim', rgb(128, 106, 92)),
    'fascia2': ('trim', rgb(232, 224, 210)),
    'under': ('trim', rgb(206, 190, 162)),
    'roof': ('flat_roof', rgb(242, 240, 232)),
    'deck': ('trim', rgb(150, 124, 102)),
    'rail': ('iron', rgb(240, 238, 230)),
    'frame': ('trim', rgb(238, 232, 218)),
    'white': ('trim', rgb(246, 244, 236)),
    'door': ('trim', rgb(104, 74, 58)),
    'kit': ('iron', rgb(186, 184, 178)),
    'leaf': ('shingle', rgb(98, 138, 76)),
    'deep': ('shingle', rgb(66, 104, 66)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(0, 0, 0)                  # the map's own east and south
S = lambda x0, z0, x1, z1: Side(T(x0, z0), T(x1, z1))
STOREY = 2.65


def slab(x0, x1, z0, z1, top, t=0.45):
    roof([T(x0, z0), T(x1, z0), T(x1, z1), T(x0, z1)], lambda x, y: u(top), t=t)


def railing(sd, s0, s1, z, out, every=0.55):
    for h in (0.12, 1.0): face(sd, s0, s1, z + h - 0.03, z + h + 0.03, 'rail', out)
    k = max(2, round((s1 - s0) / every))
    for i in range(k + 1): face(sd, s0 + (s1 - s0) * i / k - 0.025, s0 + (s1 - s0) * i / k + 0.025, z, z + 1.0, 'rail', out)


def panes(sd, m, z, w, h, n, out=0.02):
    """A window in a pale frame, its panes side by side."""
    face(sd, m - w / 2 - 0.08, m + w / 2 + 0.08, z - 0.08, z + h + 0.08, 'frame', out + 0.03)
    for k in range(n):
        a = m - w / 2 + w * k / n
        face(sd, a + 0.03, a + w / n - 0.03, z, z + h, pick(3), out + 0.06)


def cooler(sd, m, z, out=0.02):
    box(sd, m - 0.36, m + 0.36, out, out + 0.28, z, z + 0.4, 'kit', skip='KB')


def glass_wall(sd, s0, s1, z, out):
    """The back of a balcony: a sliding glass door and a window beside it."""
    w = s1 - s0
    for a, b, lo in ((0.08, 0.5, 0.05), (0.6, 0.9, 0.9)):
        face(sd, s0 + w * a, s0 + w * b, z + lo, z + 2.15, 'frame', out + 0.03)
        mid = (a + b) / 2
        for c, d in ((a, mid), (mid, b)): face(sd, s0 + w * c + 0.07, s0 + w * d - 0.05, z + lo + 0.07, z + 2.08, pick(2), out + 0.06)


def striped(sd, top, balconies, bands):
    """The garden face of the north-west building: balconies let into it, and brown window bands on cream."""
    z0, z1 = foot(sd), u(top) - 0.4
    floors = [z1 + 0.05 - STOREY * k for k in (3, 2, 1)]
    holed(sd, z0, z1, [(a, b, z0 + 0.01, z1 - 0.01) for a, b in balconies], 'cream', step=14, lifts=False)
    for a, b in balconies:
        opening(sd, a, b, z0, z1, 1.7, 'brown')
        face(sd, a, b, z0, z1, 'brown', -1.7)
        for s in (a, b): box(sd, s - 0.16, s + 0.16, 0, 0.1, z0, z1, 'post', skip='KTB')
        for k, z in enumerate(floors):
            glass_wall(sd, a, b, max(z, seen(sd, a + 0.2)), -1.69)
            if not k: continue
            box(sd, a + 0.16, b - 0.16, -1.7, 0.08, z - 0.28, z, 'deck', skip='KLR')
            railing(sd, a + 0.2, b - 0.2, z, 0.02)
    for m in bands:
        face(sd, m - 0.75, m + 0.75, z0, z1, 'brown', 0.03)
        for z in floors:
            if z + 0.9 > seen(sd, m): panes(sd, m, z + 0.9, 1.05, 1.15, 2, 0.04)


def panel(sd, s0, s1, top, floors, windows, cool=True):
    """A pebbled panel in the brick with its windows, one above the other."""
    face(sd, s0, s1, foot(sd), top, 'pebble', 0.03)
    for s in (s0, s1): upright(sd, s, foot(sd), top, 'post', 0.07, 0.04)
    for m, w, n in windows:
        for z in floors:
            if z + 0.9 < seen(sd, m) + 0.1: continue
            panes(sd, m, z + 0.95, w, 1.15, n, 0.04)
            if cool and z + 0.3 > seen(sd, m): cooler(sd, m, z + 0.25, 0.04)


def bay(x, z0, z1, top, way, depth, floors):
    """Balconies for two homes side by side, standing out from the wall at `x` under the roof; `way` is -1 to the west."""
    wall = S(x, z0, x, z1) if way < 0 else S(x, z1, x, z0)
    L, low = wall.L, foot(wall)
    for k, z in enumerate(floors):
        face(wall, 0, L, max(z - 0.3, low), min(z + STOREY - 0.3, top), 'rust' if k % 2 else 'wall', 0.03)
        level = seen(wall, L / 2, depth)
        if z + 1.6 > level:
            for s0 in (0, L / 2): glass_wall(wall, s0 + 0.2, s0 + L / 2 - 0.2, z, 0.04)
        if z > level + 0.1: box(wall, 0, L, 0, depth, z - 0.28, z, 'deck', skip='K')
        if k:                                        # the ground floor is down behind a planted bank
            railing(wall, 0.1, L - 0.1, z, depth - 0.05)
            # the two ends, seen from outside
            railing(Side(wall.at(0, 0), wall.at(0, depth)), 0.05, depth - 0.1, z, 0.0, 0.7)
            railing(Side(wall.at(L, depth), wall.at(L, 0)), 0.1, depth - 0.05, z, 0.0, 0.7)
    for i in range(5): bush(wall.at(L * (i + 0.5) / 5, depth + 1.0), 1.25, seen(wall, L * (i + 0.5) / 5, depth + 1.0) - 0.15, 1.5 + 0.25 * (i % 2), 'deep' if i % 2 else 'leaf', seed=z0 + i)
    for s in (0.1, L / 2, L - 0.1): box(wall, s - 0.1, s + 0.1, depth - 0.22, depth - 0.02, low, top, 'post', skip='TB')
    box(wall, L / 2 - 0.06, L / 2 + 0.06, 0, depth - 0.25, floors[-1], top, 'post', skip='KTB')


def spout(sd, s, top):
    box(sd, s - 0.06, s + 0.06, 0, 0.12, foot(sd), top, 'white', skip='KTB')


def brick_block(x0, x1, z0, z1, top, way, bays, doors):
    """A cream brick building: `bays` of balconies on its garden side (`way`), doors on the other."""
    wall_top = u(top) - 0.43
    floors = [wall_top + 0.05 - STOREY * k for k in (3, 2, 1)]
    garden = S(x0, z0, x0, z1) if way < 0 else S(x1, z1, x1, z0)
    back = S(x1, z1, x1, z0) if way < 0 else S(x0, z0, x0, z1)
    along = (lambda z: z - z0) if way < 0 else (lambda z: z1 - z)
    behind = (lambda z: z1 - z) if way < 0 else (lambda z: z - z0)
    for sd in (garden, back, S(x0, z1, x1, z1), S(x1, z0, x0, z0)):
        holed(sd, foot(sd), wall_top, [], 'wall', step=14, lifts=False)
    spans = sorted(sorted((along(a), along(b))) for a, b in bays)
    edges = [0.0] + [s for span in spans for s in span] + [garden.L]
    for a, b in zip(edges[::2], edges[1::2]):
        if b - a < 2.4: continue
        wide = b - a > 3.4
        panel(garden, b - 3.0 if wide else a + 0.3, b - 0.15, wall_top, floors, [(b - 1.55 if wide else (a + b) / 2, min(2.3, b - a - 0.9), 3)])
        spout(garden, max(a + 0.4, b - 3.5), wall_top)
    for z in doors:                                  # a door, and a panel with two windows on both sides of it
        m = behind(z)
        g = max(seen(back, m), floors[0])
        for a, b in ((m - 6.4, m - 1.4), (m + 1.4, m + 6.4)):
            a, b = max(a, 0.3), min(b, back.L - 0.3)
            if b - a > 3: panel(back, a, b, wall_top, floors, [(a + (b - a) * 0.27, 1.7, 2), (a + (b - a) * 0.73, 1.7, 2)], cool=False)
        box(back, m - 0.75, m + 0.75, 0, 0.06, g - 0.1, g + 2.25, 'frame', skip='KB')
        face(back, m - 0.62, m + 0.05, g, g + 2.12, 'door', 0.08)
        face(back, m + 0.12, m + 0.62, g, g + 2.12, 'glass_dark', 0.08)
        panes(back, m, floors[2] + 0.6, 1.3, 1.5, 2)
    for a, b in bays:
        bay(x0 if way < 0 else x1, a, b, wall_top, way, 2.1, floors)
        edge = (x0 - 2.3, x0 - 0.3) if way < 0 else (x1 + 0.3, x1 + 2.3)
        slab(*edge, a - 0.15, b + 0.15, top)
    slab(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3, top)
    k = max(3, round((z1 - z0) / 11))
    for i in range(k):
        z = z0 + (z1 - z0) * (i + 0.5) / k
        crate(T, (x0 + x1) / 2 - 1.2, (x0 + x1) / 2 - 0.4, z, z + 0.8, u(top) - 0.05, u(top) + 0.4, 'kit')


def carport(x0, x1, z0, z1, top):
    slab(x0, x1, z0, z1, top, 0.36)
    k = max(1, round((z1 - z0) / 6.2))
    for i in range(k + 1):
        for x in (x0 + 0.7, x1 - 0.7):
            p = T(x, z0 + 0.5 + (z1 - z0 - 1.0) * i / k)
            tube(p, 0.08, ground(*p) - 0.3, u(top) - 0.34, 'white', n=4, top=False)


def shrubs(places):
    for x, z, r, h, m in places:
        p = T(x, z)
        bush(p, r, ground(*p) - 0.1, h, m, seed=z)


if WEST:
    # The north-west building, in three steps up the hill, from its south end.
    for x0, x1, z0, z1, top, balconies, bands in (
            (-64.0, -54.2, -971.6, -947.2, 64.05, ((0.35, 5.2), (19.3, 24.1)), (6.9, 10.4, 13.9, 17.4)),
            (-62.8, -52.9, -988.2, -971.6, 65.2, ((0.35, 5.1), (11.5, 16.2)), (6.9, 9.8)),
            (-61.2, -51.3, -999.3, -988.2, 66.65, ((0.35, 5.1),), (6.8, 9.5))):
        z = u(top) - 0.43
        striped(S(x1, z1, x1, z0), top, balconies, bands)
        rear = S(x0, z0, x0, z1)
        for sd in (rear, S(x0, z1, x1, z1), S(x1, z0, x0, z0)): holed(sd, foot(sd), z, [], 'wall', step=14, lifts=False)
        floors = [z + 0.05 - STOREY * k for k in (2, 1)]
        k = round(rear.L / 6)
        for i in range(k):
            m = rear.L * (i + 0.5) / k
            panel(rear, m - 2.0, m + 2.0, z, floors, [(m - 0.95, 1.5, 2), (m + 0.95, 1.5, 2)], cool=False)
        slab(x0 - 0.3, x1 + 0.35, z0 - 0.05, z1 + 0.05, top)
        for a, b in ((0.3, 0.35), (0.55, 0.6)):
            crate(T, x0 + 9 * a, x0 + 9 * a + 0.9, z0 + (z1 - z0) * b, z0 + (z1 - z0) * b + 0.9, u(top) - 0.05, u(top) + 0.45, 'kit')
    brick_block(-60.7, -48.7, -943.2, -897.2, 64.85, 1, ((-936.0, -923.6), (-917.5, -905.4)), (-929.8, -911.0))
    # The long carport and the three covered ways from it.
    carport(-74.7, -67.0, -984.0, -898.2, 61.75)
    carport(-74.7, -67.5, -994.2, -984.1, 62.9)
    carport(-70.9, -63.3, -1000.4, -994.6, 63.05)
    slab(-67.0, -64.1, -959.5, -956.3, 61.7, 0.3)
    slab(-67.0, -60.9, -931.3, -928.3, 61.7, 0.3)
    slab(-67.0, -60.9, -912.6, -909.4, 61.7, 0.3)
    shrubs(((-53.0, -954.2, 0.7, 0.8, 'leaf'), (-53.0, -958.7, 0.7, 0.8, 'deep'), (-53.0, -963.2, 0.7, 0.8, 'leaf'), (-52.8, -965.9, 0.55, 2.2, 'deep'), (-51.6, -977.0, 0.55, 2.2, 'deep')))
else:
    brick_block(-28.9, -15.6, -965.2, -909.2, 63.3, -1, ((-961.6, -949.4), (-943.6, -931.0), (-925.5, -913.1)), (-957.0, -937.0, -920.5))
    carport(-11.6, -4.5, -965.4, -909.4, 57.6)
    for z in (-957.0, -937.0, -920.5): slab(-15.6, -11.6, z - 1.5, z + 1.5, 57.55, 0.3)
    shrubs(((-30.2, -964.6, 0.6, 2.6, 'deep'), (-30.5, -947.9, 0.9, 1.0, 'leaf'), (-30.4, -945.2, 0.55, 2.4, 'deep'), (-30.5, -929.4, 0.9, 1.0, 'leaf'), (-30.4, -927.0, 0.55, 2.4, 'deep'), (-30.4, -911.0, 0.9, 1.0, 'leaf')))

finish('pullman_condominiums_' + ('west' if WEST else 'east'), MATS, __file__, high=8.5, floor=0.0)
