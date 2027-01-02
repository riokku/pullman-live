# Builds Nez Perce Village, WSU's apartments on Nez Perce Drive, for Pullman Live (decision 0362): fourteen rows of
# townhouses and four long single-storey rows of flats (A, B, D and F).
#
# From the 2024 lidar survey's own points: every roof's place, turn and height, the way its eave steps out over the
# doors, and the store sheds and patio screens behind. From the photos on the university housing page: a row of townhouses from
# its front left (white boards, taupe boxes of the upper floor over each pair of doors, the white wall between the
# doors, windows, downpipes, red-brown shingles), the front of flat D13 and the back of a flat. From the two floor
# plans there: where the doors, windows and sheds of each kind stand.
# Estimates: the back of the townhouses above the patios (their plan gives the windows), the ends of every row (taken
# as blank) and the door of the small room at the end of each row of flats.
#
# usage: python -I nez_perce_village.py <ground.json> <out.blend> <out.glb> <A..U> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs --at <x,z> --grid 2 --margin 12 --around --json; x and z are that
#   building's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/nez_perce_village_a.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *
import village_kit

WHICH, SEAT, X0, Z0 = ARGS[3].upper(), *map(float, ARGS[4:7])
MATS = {
    'boards': ('trim', rgb(250, 250, 252)),
    'line': ('trim', rgb(214, 216, 222)),
    'taupe': ('trim', rgb(208, 200, 199)),
    'line2': ('trim', rgb(176, 168, 166)),
    'edge': ('trim', rgb(178, 164, 158)),
    'white': ('trim', rgb(254, 254, 252)),
    'foot': ('stone', rgb(188, 186, 180)),
    'roof': ('shingle', rgb(148, 108, 96)),
    'fascia': ('trim', rgb(248, 248, 246)),
    'fascia2': ('trim', rgb(248, 248, 246)),
    'under': ('trim', rgb(206, 204, 202)),
    'door': ('trim', rgb(244, 243, 240)),
    'plaque': ('trim', rgb(120, 30, 44)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
LINES.update(boards='line', taupe='line2')
K, SLAB = 0.33, 0.2
# Each row: its middle and turn (the front at +v), where the ridge stands, the ridge's height, and for townhouses the
# places of the walls between two doors; for flats those of the walls between two kitchens, and the small room's
# ends, its roof's drop and how far it stands in.
TOWN = {
    'C': ((1889.15, -1063.43, -60), 2.6, 94, (-3.97, 4.67)),
    'G': ((1776.50, -991.17, 2.2), 0, 92.16, (-8.02, 0.62, 9.26)),
    'H': ((1762.15, -951.00, -177.8), 0.2, 93.82, (-8.80, -0.16, 8.48)),
    'J': ((1797.35, -954.58, 175.8), 0, 95.23, (-9.29, -0.65, 7.99)),
    'K': ((1831.60, -951.80, 169), -0.4, 95.93, (-9.09, -0.45, 8.19)),
    'L': ((1861.15, -947.15, 156.1), 0, 96.87, (-8.79, -0.15, 8.49)),
    'M': ((1889.83, -960.30, 140.6), -0.4, 97.06, (-8.52, 0.12, 8.76)),
    'N': ((1904.30, -948.17, 140.3), -1.2, 99.44, (-6.87, 1.77)),
    'P': ((1916.35, -990.50, -115.2), -0.2, 98.67, (-9.15, -0.51, 8.13)),
    'Q': ((1943.65, -973.45, 98.4), -1.4, 101.93, (-10.45, -1.81, 6.83)),
    'R': ((1960.53, -1006.90, 132.8), -0.2, 101.81, (-8.56, 0.08, 8.72)),
    'S': ((1946.75, -1026.67, -40.5), 0.6, 100.07, (-7.85, 0.79, 9.43)),
    'T': ((1932.10, -1045.30, 128.7), -0.2, 97.37, (-9.94, -1.30, 7.34)),
    'U': ((1958.85, -1068.85, 163.8), -0.2, 96.38, (-7.19, 1.45, 10.09)),
}
FLATS = {
    'A': ((1939.30, -1112.18, 4.6), -0.3, 89.9, (-16.8, -0.9, 15), None),
    'B': ((1908.30, -1088.80, -46.5), 1, 91.47, (-12.3, 3.6, 19.5), (-17.0, -12.3, 0.0, 0.0)),
    'D': ((1865.80, -1039.55, -41), 0.4, 92.76, (-13.3, 2.6, 18.5), (-16.9, -13.3, 0.3, 1.0)),
    'F': ((1813.08, -999.35, -7.3), 0.4, 90.94, (-17.7, -1.8, 14.1), (14.1, 18.6, 0.0, 0.0)),
}
place(X0, Z0, SEAT)
frame, VR, HR, *REST = (TOWN if WHICH in TOWN else FLATS)[WHICH]
F0 = turned(*frame)
F = lambda u, d: F0(u, VR + d)
TOP = up(HR)
o, axis = F(0, 0), F(0, 1) - F(0, 0)
main = lambda x, y: TOP - K * abs((Vector((x, y)) - o).dot(axis))


def slab(u0, u1, d0, d1, rule=main, thick=SLAB):
    roof([F(u0, d0), F(u1, d0), F(u1, d1), F(u0, d1)], rule, thick)


def plaque(sd, s, z):
    """The round dark red number plate on a door."""
    face(sd, s - 0.12, s + 0.12, z - 0.07, z + 0.07, 'plaque', 0.062)
    face(sd, s - 0.07, s + 0.07, z - 0.12, z + 0.12, 'plaque', 0.06)


def screen(rear, s, out, z, high):
    """The white wall between two patios, its top falling outward."""
    box(rear, s - 0.05, s + 0.05, 0, out, seen(rear, s, out / 2) - 0.3, z + high, 'white', skip='KB')


def town():
    """A row of townhouses: each pair's doors side by side under the box of the upper floor."""
    (walls,) = REST
    U, f1 = 4.32, TOP - 6.72
    f2 = f1 + 2.5
    u0, u1, df, db, out = walls[0] - U, walls[-1] + U, 4.8, -4.85, 0.85
    slab(u0 - 0.2, u1 + 0.2, -5.55, 0)
    slab(u0 - 0.2, u1 + 0.2, 0, 5.65)
    front = boarded(F(u0, df), F(u1, df), main, SLAB, corner='edge', corners=(True, True))
    boarded(F(u1, df), F(u1, db), main, SLAB, peak=df)
    rear = boarded(F(u1, db), F(u0, db), main, SLAB, corner='edge', corners=(True, True))
    boarded(F(u0, db), F(u0, df), main, SLAB, peak=-db)
    sill, w = f1 + 2.38, 2.1
    for c in walls:
        slab(c - w - 0.35, c + w + 0.35, 5.6, 6.1)
        s = c - u0
        bay = boarded(F(c - w, df + out), F(c + w, df + out), main, SLAB, low=sill, mat='taupe', corner='edge', corners=(True, True))
        for p, q in (((c + w, df + out), (c + w, df)), ((c - w, df), (c - w, df + out))):
            boarded(F(*p), F(*q), main, SLAB, low=sill, mat='taupe')
        quad(*[(*F(u, d), sill) for u, d in ((c - w, df), (c + w, df), (c + w, df + out), (c - w, df + out))], 'under')
        face(bay, 0, bay.L, sill - 0.01, sill + 0.1, 'white', 0.02)
        ground_at = max(seen(front, k, 0.4) for k in (s - 1.2, s + 1.2))
        z = max(f1, ground_at + 0.07)
        box(front, s - 0.07, s + 0.07, 0, out, z - 0.5, sill, 'white', skip='KTB')
        box(front, s - 1.5, s + 1.5, 0, out + 0.35, z - 0.6, z, 'foot', skip='KB')
        for k in (-1, 1):
            d = s + k * 0.72
            door(front, d - 0.45, d + 0.45, z, 2.03, trim='edge')
            plaque(front, d, z + 1.6)
            box(front, s + k * 1.42 - 0.07, s + k * 1.42 + 0.07, 0, 0.14, z + 1.85, z + 2.07, 'light', skip='KT')
            panes(bay, bay.L / 2 + k * 1.02, f2 + 0.92, 1.45, 1.12)
            g = s + k * 2.95
            panes(front, g, max(f1 + 0.75, seen(front, g) + 0.3), 1.35, 1.3)
        pipe(front, s - w - 0.14, seen(front, s - w - 0.14), main(*front.at(0)) - SLAB - 0.05, r=0.05)
    # behind: each pair's patios with the screen between, and the sheds two by two
    at = lambda u: u1 - u
    for c in walls:
        z = max(f1, max(seen(rear, at(c + k), 0.5) for k in (-2, 0, 2)) + 0.05)
        screen(rear, at(c), 1.7, z, 1.95)
        for k in (-1, 1):
            s = at(c + k * 1.4)
            window(rear, s - 0.85, s + 0.85, z + 0.03, z + 2.05, edge=0.09)
            panes(rear, at(c + k * 1.95), f2 + 0.92, 1.3, 1.12)
            a, b = sorted((at(c + k * 0.1), at(c + k * 2.85)))
            box(rear, a, b, 0, 2.0, min(seen(rear, a, 2), seen(rear, b, 2)) - 0.4, z, 'foot', skip='KB')
    low = lambda x, y: f1 + 2.45 + 0.1 * ((Vector((x, y)) - o).dot(axis) - db)
    for m in [u0] + [c + U for c in walls]:
        a, b = max(u0, m - 1.45), min(u1, m + 1.45)
        slab(a - 0.12, b + 0.12, -7.15, db, low, 0.14)
        boarded(F(b, -6.98), F(a, -6.98), low, 0.14)
        for side, p, q in ((1, (b, db), (b, -6.98)), (-1, (a, -6.98), (a, db))):
            sd = boarded(F(*p), F(*q), low, 0.14)
            if u0 < p[0] < u1:
                z = max(f1, seen(sd, sd.L / 2) + 0.05)
                door(sd, sd.L / 2 - 0.4, sd.L / 2 + 0.4, z, 1.9)


def flats():
    """A row of single-storey flats, mirror images two by two: kitchens and doors set back, bedrooms forward; behind,
    the store rooms and the patios between them."""
    walls, room = REST
    U, f1 = 7.95, TOP - 4.28
    fore, back, rear_at, store = 4.95, 4.2, -4.4, -5.8
    u0, u1 = min(walls), max(walls)
    # where the front stands forward, as (u, u, which side the kitchen is on)
    beds = [(c + 3.85, c + 2 * U - 3.85) for c in walls if c + U < u1 + 0.1]
    lo, hi = u0 - 0.2, u1 + 0.2
    slab(lo, hi, -5.45, 0)
    slab(lo, hi, 0, 4.85)
    cuts = [(c - 1.7, c + 1.7) for c in walls]
    edge = lo
    for a, b in cuts + [(hi, hi)]:
        if min(a, hi) - edge > 0.3:
            slab(edge, min(a, hi), 4.8, 5.7)
        edge = max(edge, b)
    for a, b in beds:
        m = (a + b) / 2
        slab(m - 2.5, m + 2.5, -6.35, -5.4)
    z0 = lambda sd, s, out=0.5: max(f1, seen(sd, s, out) + 0.07)
    # the front, piece by piece from left to right
    edge = u0
    for a, b in beds + [(u1, u1)]:
        sd = boarded(F(edge, back), F(a, back), main, SLAB)
        for c in walls:
            for k in (-1, 1):
                if not edge - 0.1 < c + k * 1.9 < a + 0.1:
                    continue
                s = c + k * 1.9 - edge
                panes(sd, s, max(f1 + 0.85, seen(sd, s) + 0.3), 1.35, 1.2)
                s = c + k * 3.27 - edge
                z = z0(sd, s)
                door(sd, s - 0.44, s + 0.44, z, 2.03, trim='edge')
                plaque(sd, s, z + 1.55)
                box(sd, s - 0.6, s + 0.6, 0, 1.15, z - 0.5, z, 'foot', skip='KB')
        if a >= u1:
            break
        bed = boarded(F(a, fore), F(b, fore), main, SLAB, corner='edge', corners=(True, True))
        for s in (2.13, bed.L - 2.13):
            panes(bed, s, max(f1 + 0.85, seen(bed, s) + 0.3), 1.05, 1.2)
        for p, q in (((a, back), (a, fore)), ((b, fore), (b, back))):
            sd = boarded(F(*p), F(*q), main, SLAB)
            box(sd, sd.L / 2 - 0.08, sd.L / 2 + 0.08, 0, 0.14, f1 + 1.9, f1 + 2.1, 'light', skip='KT')
        pipe(bed, bed.L / 2, seen(bed, bed.L / 2), main(*bed.at(0)) - SLAB - 0.05, r=0.05)
        edge = b
    # behind
    rear = boarded(F(u1, rear_at), F(u0, rear_at), main, SLAB)
    at = lambda u: u1 - u
    for c in walls:
        sides = [k for k in (-1, 1) if u0 - 0.1 < c + k * 2 < u1 + 0.1]
        z = z0(rear, min(max(at(c), 0.1), rear.L - 0.1))
        if len(sides) == 2:
            screen(rear, at(c), 1.9, z, 2.05)
        for k in sides:
            s = at(c + k * 1.85)
            window(rear, s - 0.85, s + 0.85, z + 0.03, z + 2.05, edge=0.09)
            panes(rear, at(c + k * 4.55), max(f1 + 0.9, seen(rear, at(c + k * 4.55)) + 0.3), 1.4, 1.15)
            a, b = sorted((at(c + k * 0.05), at(c + k * 5.7)))
            box(rear, a, b, 0, 1.9, min(seen(rear, a, 1.9), seen(rear, b, 1.9)) - 0.4, z, 'foot', skip='KB')
    for a, b in beds:
        m = (a + b) / 2
        boarded(F(m + 2.2, store), F(m - 2.2, store), main, SLAB, corner='edge', corners=(True, True))
        for p, q in (((m + 2.2, rear_at), (m + 2.2, store)), ((m - 2.2, store), (m - 2.2, rear_at))):
            sd = boarded(F(*p), F(*q), main, SLAB)
            door(sd, sd.L / 2 - 0.42, sd.L / 2 + 0.42, z0(sd, sd.L / 2), 2.0)
    # the ends, and the small room built on to one of them
    boarded(F(u1, back), F(u1, rear_at), main, SLAB, peak=back)
    boarded(F(u0, rear_at), F(u0, back), main, SLAB, peak=-rear_at)
    if not room:
        return
    a, b, drop, inset = room
    room_left = a < u0
    low = lambda x, y: main(x, y) - drop
    e0, e1 = (-5.45 + inset, 5.7 - inset)
    slab(a - (0.2 if room_left else 0), b + (0 if room_left else 0.2), e0, 0, low)
    slab(a - (0.2 if room_left else 0), b + (0 if room_left else 0.2), 0, e1, low)
    y0, y1 = e0 + 0.95, e1 - 0.75
    face_ = boarded(F(a, y1), F(b, y1), low, SLAB, corner='edge', corners=(room_left, not room_left))
    s = face_.L / 2
    z = z0(face_, s)
    door(face_, s - 0.45, s + 0.45, z, 2.03, trim='edge')
    box(face_, s - 0.7, s + 0.7, 0, 1.1, z - 0.5, z, 'foot', skip='KB')
    boarded(F(b, y0), F(a, y0), low, SLAB)
    if room_left:
        boarded(F(a, y0), F(a, y1), low, SLAB, peak=-y0)
    else:
        boarded(F(b, y1), F(b, y0), low, SLAB, peak=y1)


village_kit.LEVEL[0] = TOP - 12
town() if WHICH in TOWN else flats()
finish('nez_perce_village_' + WHICH.lower(), MATS, __file__, high=5.8, floor=0.0)
