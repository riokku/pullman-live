# Builds Steptoe Village, WSU's largest apartments, on NE Valley Road, for Pullman Live (decision 0362): eight rows of
# townhouses stepping down the hill (E, H, M, P, Q, S, X and the pair U) and fourteen blocks of flats, two or three
# floors high, of two kinds: nine with each stair in a bay of its own, lower than the roof (A, B, C, F, J, L, R, T, V),
# and five with the stairs set in and a slot of daylight between the decks behind (D, G, K, N, W).
#
# From the 2024 lidar survey's own points: every ridge's place and height, each step of the rows, the lower strips of roof
# over the stair bays, the slots, the eaves' steps, the decks and the canopies over the townhouses' doors. From the two photos on
# the university housing page: the front of G (grey-tan boards, white corners and windows, the open stair, its dark red
# board, the letter in a diamond) and the front of a two-floor block with its stair bays. From the floor plans there: where
# doors, windows and decks stand. Which roofs are pale and which brown: the aerial view.
# Estimates: no photo shows the townhouses or the backs, so their windows and doors follow the plans and their boards the
# flats'; the decks' railings; the doors' colour.
#
# usage: python -I steptoe_village.py <ground.json> <out.blend> <out.glb> <letter, with the half's number: C1> <seat> <x> <z>
#   ground.json from node tools/landmark-footprint.mjs --at <x,z> --grid 2 --margin 12 --around --json; x and z are that
#   piece's place, and the seat is the survey's height at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/steptoe_village_c1.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *
import village_kit

WHICH, SEAT, X0, Z0 = ARGS[3].upper(), *map(float, ARGS[4:7])
LETTER = WHICH[0]
BROWN = LETTER in 'EMNPQRSWX'
MATS = {
    'boards': ('trim', rgb(236, 226, 212)),
    'line': ('trim', rgb(196, 185, 172)),
    'white': ('trim', rgb(254, 254, 252)),
    'foot': ('trim', rgb(176, 170, 162)),
    'roof': ('shingle', rgb(112, 98, 90) if BROWN else rgb(188, 184, 178)),
    'fascia': ('trim', rgb(244, 242, 238)),
    'fascia2': ('trim', rgb(244, 242, 238)),
    'under': ('trim', rgb(170, 162, 154)),
    'well': ('trim', rgb(182, 170, 156)),
    'band': ('trim', rgb(84, 80, 80)),
    'floor': ('stone', rgb(170, 166, 160)),
    'tread': ('trim', rgb(120, 114, 108)),
    'black': ('trim', rgb(52, 50, 50)),
    'door': ('trim', rgb(214, 208, 198)),
    'red': ('trim', rgb(122, 26, 46)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
LINES.update(boards='line')
K, SLAB, STOREY = 0.42, 0.22, 2.58
# The blocks with stair bays: middle and turn (the stairs at +v), floors, the ridge's height, where the halves meet (a
# short piece where both sides stand back), and for each half its far end, its stair's middle and its ridge's place.
BAYS = {
    'A': ((1280.03, -1214.38, -177.5), 3, 101.42, (0.1, 1.6), ((-13.7, -7.9, -0.6), (13.7, 7.9, -1.63))),
    'B': ((1241.56, -1218.01, -177.5), 2, 98.78, (-1.4, -0.1), ((-13.5, -7.75, -1.8), (13.7, 8.1, -0.8))),
    'C': ((1218.46, -1200.16, -177.5), 3, 98.97, (1.1, 2.4), ((-12.7, -7.0, 0.25), (14.5, 8.8, -0.8))),
    'F': ((1161.85, -1169.91, -177.5), 2, 94.5, (-1.1, 0.4), ((-13.4, -7.6, -0.23), (14.1, 8.3, 0.78))),
    'J': ((1113.03, -1147.90, -177.5), 2, 92.07, (-2.4, -1.1), ((-14.5, -8.75, -2.1), (12.8, 7.0, -1.1))),
    'L': ((1170.16, -1149.30, -177.5), 3, 94.08, (0.6, 1.9), ((-13.3, -7.6, -0.05), (13.8, 8.35, -1.1))),
    'R': ((1023.68, -1157.46, -177.5), 3, 94.67, (-4.9, -3.6), ((-17.0, -11.4, 2.13), (10.3, 4.5, 3.15))),
    'T': ((1069.20, -1125.13, -177.5), 2, 87.31, (-0.1, 0.1), ((-11.1, -5.75, 1.9), (11.3, 5.6, 0.85))),
    'V': ((1060.34, -1098.83, -177.5), 3, 86.96, (0.3, 1.6), ((-12.0, -6.25, 1.9), (15.3, 9.6, 2.93))),
}
# The blocks with slots: middle and turn, floors, and each stair's middle with its ridge's place and height.
SLOTS = {
    'D': ((1190.84, -1220.70, -177.5), 3, ((-7.35, -0.69, 100.89), (8.35, -0.69, 100.89))),
    'G': ((1121.28, -1178.88, -177.5), 3, ((-8.35, -0.8, 98.45), (7.35, -0.8, 98.45))),
    'K': ((1142.64, -1151.53, 2.5), 3, ((-0.62, 1.49, 95.42),)),
    'N': ((1230.56, -1162.12, 2.5), 2, ((-9.1, -0.79, 90.94), (6.9, 2.39, 90.93))),
    'W': ((1022.64, -1097.81, 2.5), 3, ((-6.85, 1.43, 85.66), (8.85, 1.43, 85.66))),
}
# The rows of townhouses: middle and turn (the doors at +v), and each pair's middle, ridge's place and height.
TOWN = {
    'E': ((1159.94, -1213.72, 92.5), ((-13.2, 1.06, 97.98), (-3.45, -3.81, 97.98), (6.25, 1.04, 96.78), (15.95, -0.8, 96.77))),
    'H': ((1086.08, -1165.58, -87.5), ((-6.85, 1.99, 93.68), (2.95, -1.09, 94.9), (12.6, -1.09, 94.9))),
    'M': ((1200.98, -1165.56, 92.5), ((-14.1, -3.01, 91.85), (-4.5, 0.0, 90.63), (5.25, 0.0, 90.63), (14.9, 3.0, 90.62))),
    'P': ((1259.38, -1166.14, 92.5), ((-22.6, -2.5, 94.4), (-12.9, -2.51, 93.18), (-3.1, 2.31, 91.96), (6.5, 2.3, 90.73), (16.1, -0.74, 89.49))),
    'Q': ((1001.19, -1145.02, -87.5), ((-11.7, -0.31, 87.29), (-2.1, 2.6, 88.51), (7.5, -2.3, 89.72), (17.1, -2.3, 90.95))),
    'S': ((1047.92, -1141.32, 92.5), ((-19.4, -4.09, 92.78), (-9.6, -4.1, 91.57), (0.0, -1.2, 90.34), (9.65, 1.7, 89.13), (19.4, 1.7, 87.9))),
    'U': ((1085.08, -1110.92, 92.5), ((0.35, 0.0, 85.51),)),
    'X': ((998.47, -1109.74, -87.5), ((-12.25, -1.69, 83.36), (-2.6, -1.66, 84.57), (7.1, 2.59, 85.78))),
}
place(X0, Z0, SEAT)
FRAME = {**BAYS, **SLOTS, **TOWN}[LETTER][0]
F0 = turned(*FRAME)
AXIS = F0(0, 1) - F0(0, 0)


class Part:
    """A piece of a building under one ridge: points are (u, d), d measured from the ridge, the stairs or doors at +d."""
    def __init__(self, vr, hr):
        self.vr, self.top = vr, up(hr)

    def at(self, u, d):
        return F0(u, self.vr + d)

    def main(self, x, y):
        return self.top - K * abs((Vector((x, y)) - self.at(0, 0)).dot(AXIS))

    def slab(self, u0, u1, d0, d1, rule=None, thick=SLAB):
        if u1 - u0 > 0.05:
            roof([self.at(u0, d0), self.at(u1, d0), self.at(u1, d1), self.at(u0, d1)], rule or self.main, thick)

    def lap(self, p, q, top=None, **more):
        return boarded(self.at(*p), self.at(*q), top if top is not None else self.main, 0.0 if top is not None else SLAB, **more)

    def level(self, u0, u1, d0, d1, z, top, under='under', thick=0.2):
        """A level floor with its edges, seen from above and below."""
        pts = [self.at(u0, d0), self.at(u1, d0), self.at(u1, d1), self.at(u0, d1)]
        sd = Side(self.at(u0, d1), self.at(u1, d1))
        box(sd, 0, sd.L, d0 - d1, 0, z - thick, z, top, skip='KB')
        quad(*[(*p, z - thick) for p in pts], under)


def rising(sd, s0, s1, o0, z0, o1, z1):
    """A flight of stairs as a slope between two landings, with its dark side boards."""
    a, b, c, d = sd.at(s0, o0), sd.at(s1, o0), sd.at(s1, o1), sd.at(s0, o1)
    quad((*a, z0), (*d, z1), (*c, z1), (*b, z0), 'tread')
    quad((*b, z0 - 0.12), (*c, z1 - 0.12), (*d, z1 - 0.12), (*a, z0 - 0.12), 'black')
    for p, q in ((a, d), (b, c)):
        pts = [(*p, z0 - 0.26), (*q, z1 - 0.26), (*q, z1 + 0.06), (*p, z0 + 0.06)]
        quad(*pts, 'black')
        quad(*reversed(pts), 'black')


def stairwell(part, s, f0, floors, front, entry):
    """The open stair in the middle of a pair of flats: dark walls, two doors on each floor at the back, landings and the
    flights between. `entry` is the height one walks in at, at the front."""
    w, deep = 1.26, 0.3
    back = Side(part.at(s - w, deep), part.at(s + w, deep))
    low = f0 - 0.3
    wall(part.at(s - w, deep), part.at(s + w, deep), part.main, [(99, 'well')], foot=low, over=SLAB + 0.45)
    top = f0 + STOREY * floors - 0.4
    for p, q in (((s - w, front), (s - w, deep)), ((s + w, deep), (s + w, front))):
        sd = wall(part.at(*p), part.at(*q), part.main, [(99, 'well')], foot=low - 0.8, over=SLAB + 0.45)
        for k in range(1, floors):
            face(sd, 0, sd.L, f0 + STOREY * k - 0.3, f0 + STOREY * k, 'band', 0.02)
    for k in range(floors):
        z = f0 + STOREY * k
        part.level(s - w, s + w, deep, deep + 1.45, z, 'floor')
        for m in (-1, 1):
            door(back, w + m * 0.62 - 0.41, w + m * 0.62 + 0.41, z + 0.01, 2.0, trim='white')
    half = f0 + STOREY / 2
    reach = front - deep - 1.3
    part.level(s - w, s + w, front - 1.3 if entry > f0 + 0.3 else deep, front, entry, 'floor', thick=0.5)
    for k in range(floors - 1):
        mid = entry if entry > f0 + 0.3 and k == 0 else half + STOREY * k
        if mid != entry:
            part.level(s - w, s + w, front - 1.3, front, mid, 'floor')
            edge = Side(part.at(s - w, front), part.at(s + w, front))
            bars(edge, 0.05, edge.L - 0.05, mid, 'black', every=0.32, out=-0.06)
        rising(back, 0.06, w - 0.05, 1.45, f0 + STOREY * k, reach, mid)
        rising(back, w + 0.05, 2 * w - 0.06, 1.45, f0 + STOREY * (k + 1), reach, mid)


def deck(part, a, b, back, out, z, ends=(True, True)):
    """One deck behind: a floor and white railings on posts, or a slab where the ground is right there."""
    g = min(ground(*part.at(u, back - out)) for u in (a, b))
    if z - g < 0.55:
        part.level(a, b, back - out, back, z, 'floor', thick=max(0.3, z - g + 0.4))
        return
    part.level(a, b, back - out, back, z, 'foot')
    sd = Side(part.at(b, back - out), part.at(a, back - out))
    face(sd, 0, sd.L, z - 0.24, z + 0.02, 'white', 0.02)
    bars(sd, 0.05, sd.L - 0.05, z, 'white', every=0.36)
    for u, on in ((a, ends[0]), (b, ends[1])):
        if on:
            e = Side(part.at(a, back - out), part.at(a, back)) if u == a else Side(part.at(b, back), part.at(b, back - out))
            bars(e, 0.03, e.L, z, 'white', every=0.36)


def rear_of_flat(part, rear, at, s, m, f0, floors, back, deck_from, deck_to):
    """Windows and the deck's door behind one stack of flats, on side m of the stair."""
    for k in range(floors):
        z = f0 + STOREY * k
        for t, wide in ((1.45 + deck_from, 1.25), (deck_to + 1.15, 1.1)):
            g = at(s + m * t)
            panes(rear, g, max(z + 0.85, seen(rear, g) + 0.25), wide, 1.25)
        d = at(s + m * (deck_from + 2.65))
        if z + 0.1 > seen(rear, d) - 0.25:
            door(rear, d - 0.42, d + 0.42, max(z, seen(rear, d)) + 0.03, 2.02, glass=0.3)
        a, b = sorted((s + m * deck_from, s + m * deck_to))
        deck(part, a, b, back, 1.35, z, ends=(m < 0 or deck_from > 0.2, m > 0 or deck_from > 0.2))


def diamond(sd, s, z, r):
    """The building's letter in a dark red diamond."""
    for k, mat, out in ((r + 0.05, 'white', 0.03), (r, 'red', 0.045)):
        quad(*[(*sd.at(s + x * k * 0.72, out), z + y * k) for x, y in ((0, -1), (1, 0), (0, 1), (-1, 0))], mat)
    text(sd, s, 0.06, z, LETTER, r * 0.95, 'white')


def bays(which):
    """Half a block whose stairs stand in bays of their own (the first half brings the short piece in the middle)."""
    _, floors, hr, (m0, m1), halves = BAYS[LETTER]
    front, rear_d = 5.05, -5.05
    for i, (far, s, vr) in enumerate(halves):
        if which is not None and i != which:
            continue
        part = Part(vr, hr)
        a, b = (far, m0) if i == 0 else (m1, far)
        f0 = part.top - 2.2 - STOREY * floors
        foot = f0 - 0.28
        sill = lambda sd, g, z: max(z + 0.85, seen(sd, g) + 0.28)
        # the roof, its strip over the stair lower and longer
        part.slab(a, b, -5.45, 0)
        w, low = 1.42, lambda x, y: part.main(x, y) - 0.44
        part.slab(a, s - w, 0, 5.45)
        part.slab(s + w, b, 0, 5.45)
        part.slab(s - w, s + w, -0.02, 6.5, rule=low)
        for u in (s - w, s + w):
            pts = [(*part.at(u, d), part.main(*part.at(u, d)) - k) for d, k in ((0, 0.5), (5.3, 0.5), (5.3, 0.1), (0, 0.1))]
            quad(*pts, 'boards')
            quad(*reversed(pts), 'boards')
        ridge = [(*part.at(u, 0.01), part.top - k) for u, k in ((s + w, 0.6), (s - w, 0.6), (s - w, 0.05), (s + w, 0.05))]
        quad(*ridge, 'boards')
        quad(*reversed(ridge), 'boards')
        # the front
        for p, q in ((a, s - 1.3), (s + 1.3, b)):
            sd = part.lap((p, front), (q, front), foot=foot, corners=(p == a, q == b))
            m = -1 if q < s else 1
            spots = (3.45,) if sd.L < 5 else (3.15, 6.35)
            for k in range(floors):
                for t in spots:
                    g = s + m * t - p
                    panes(sd, g, sill(sd, g, f0 + STOREY * k), 1.15, 1.25)
        for p, q in (((s - 1.3, front), (s - 1.3, 6.05)), ((s + 1.3, 6.05), (s + 1.3, front))):
            part.lap(*((p, q) if p[0] > s else (p, q)), top=lambda x, y: low(x, y) - SLAB, foot=foot)
        mouth = Side(part.at(s - 1.3, 6.05), part.at(s + 1.3, 6.05))
        entry = max(f0 + 0.35, min(seen(mouth, mouth.L / 2) + 0.08, f0 + STOREY / 2))
        stairwell(part, s, f0, floors, 6.02, entry)
        head = low(*part.at(s, 6.05)) - SLAB
        for k in (0.0, mouth.L - 0.16):
            box(mouth, k, k + 0.16, -0.1, 0.05, seen(mouth, k) - 0.3, head, 'white', skip='TB')
        box(mouth, 0, mouth.L, -0.08, 0.05, head - 0.22, head, 'white', skip='KT')
        steps(mouth, 0.1, mouth.L - 0.1, entry - 0.17, mat='floor', out=0.0)
        # behind
        rear = part.lap((b, rear_d), (a, rear_d), foot=foot, corners=(True, True))
        at = lambda u: b - u
        for m in (-1, 1):
            rear_of_flat(part, rear, at, s, m, f0, floors, rear_d, 0.06, 3.3)
        for u in (s - 3.25, s, s + 3.25):
            g = at(u)
            box(rear, g - 0.06, g + 0.06, 1.24, 1.36, seen(rear, g, 1.3) - 0.3, f0 + STOREY * (floors - 1) + 1.0, 'white', skip='TB')
        # the two ends
        part.lap((b, front), (b, rear_d), peak=front, foot=foot)
        part.lap((a, rear_d), (a, front), peak=-rear_d, foot=foot)
        if i == 0 and m1 - m0 > 0.5:
            other = halves[1][2]
            gap = abs(other - vr) / 2
            mid = Part((vr + other) / 2, hr - K * gap)
            mid.slab(m0, m1, -5.45 + gap, 0)
            mid.slab(m0, m1, 0, 5.45 - gap)
            mid.lap((m0, front - gap), (m1, front - gap), foot=foot)
            mid.lap((m1, rear_d + gap), (m0, rear_d + gap), foot=foot)


def slots(which):
    """A block whose stairs are set into it, with a slot of daylight between the decks behind each."""
    _, floors, stairs = SLOTS[LETTER]
    for i, (s, vr, hr) in enumerate(stairs):
        if which is not None and i != which:
            continue
        part = Part(vr, hr)
        f0 = part.top - 2.2 - STOREY * floors
        foot = f0 - 0.28
        U, near, far_d, back, slot = 7.855, 4.25, 5.2, -4.95, 0.8
        a, b = s - U, s + U
        joined = len(stairs) > 1 and LETTER != 'N'
        ends = (not joined or i == 0, not joined or i == len(stairs) - 1)
        # the roof: forward over the bedrooms and the stair, back over the walls between, and open over the slot
        part.slab(a, s - slot, -5.35, 0)
        part.slab(s + slot, b, -5.35, 0)
        part.slab(s - slot, s + slot, -3.0, 0)
        part.slab(a, b, 0, 4.65)
        for p, q, d in ((a, s - 4.0, 5.65), (s - 1.4, s + 1.4, 5.4), (s + 4.0, b, 5.65)):
            part.slab(p, q, 4.6, d)
        # the front
        for m in (-1, 1):
            p, q = sorted((s + m * 1.3, s + m * 4.05))
            sd = part.lap((p, near), (q, near), foot=foot, corners=(m > 0, m < 0))
            p, q = sorted((s + m * 4.05, s + m * U))
            fore = part.lap((p, far_d), (q, far_d), foot=foot, corners=(m > 0 or ends[0], m < 0 or ends[1]))
            for k in range(floors):
                z = f0 + STOREY * k + 0.85
                panes(sd, sd.L / 2, max(z, seen(sd, sd.L / 2) + 0.28), 1.2, 1.3)
                g = 1.75 if m > 0 else fore.L - 1.75
                panes(fore, g, max(z, seen(fore, g) + 0.28), 1.05, 1.3)
            c = s + m * 4.05
            part.lap(*(((c, near), (c, far_d)) if m > 0 else ((c, far_d), (c, near))), foot=foot)
        stairwell(part, s, f0, floors, near - 0.02, f0)
        mouth = Side(part.at(s - 1.3, near), part.at(s + 1.3, near))
        steps(mouth, 0.05, mouth.L - 0.05, f0 - 0.17, mat='floor', out=0.0)
        box(mouth, 0, mouth.L, 0, 0.05, min(seen(mouth, 0), seen(mouth, mouth.L)) - 0.4, f0, 'floor', skip='KB')
        # the board with the letter across the stair, and the letter on the wall between two stairs
        z = f0 + STOREY * 1.5
        box(mouth, 0.02, mouth.L - 0.02, -0.02, 0.05, z - 0.3, z + 0.48, 'red', skip='K')
        diamond(mouth.part(0, mouth.L, 0.04), 0.62, z + 0.09, 0.33)
        if joined and i == 0:
            wide = Side(part.at(s + 4.05, far_d), part.at(s + 2 * U - 4.05, far_d))
            diamond(wide, wide.L / 2, f0 + STOREY * (floors - 1) + 0.5, 0.8)
        # behind: the wall in two pieces, and the slot's own walls
        for m in (-1, 1):
            p, q = sorted((s + m * slot, s + m * U))
            rear = part.lap((q, back), (p, back), foot=foot, corners=(m < 0 or ends[1], m > 0 or ends[0]))
            rear_of_flat(part, rear, lambda u, q=q: q - u, s, m, f0, floors, back, slot, slot + 3.4)
            c = s + m * slot
            part.lap(*(((c, back), (c, -2.9)) if m > 0 else ((c, -2.9), (c, back)))[::-1 if m > 0 else 1], foot=foot)
            for t in (slot + 0.06, slot + 3.34):
                u = s + m * t
                post = Side(part.at(u + 0.06, back - 1.3), part.at(u - 0.06, back - 1.3))
                box(post, 0, post.L, -0.06, 0.06, seen(post, 0.06) - 0.3, f0 + STOREY * (floors - 1) + 1.0, 'white', skip='TB')
        part.lap((s + slot, -2.9), (s - slot, -2.9), foot=foot)
        for on, p, q, peak in ((ends[1], (b, far_d), (b, back), far_d), (ends[0], (a, back), (a, far_d), -back)):
            if on:
                part.lap(p, q, peak=peak, foot=foot)


def town():
    """A row of townhouses, two to each step of the roof: their doors side by side under a canopy between white-edged
    walls, and a terrace behind each under the upper floor."""
    _, pairs = TOWN[LETTER]
    U, e = 4.85, 3.45
    for c, vr, hr in pairs:
        part = Part(vr, hr)
        f0 = part.top - 7.42
        f1 = f0 + 2.62
        a, b = c - U, c + U
        part.slab(a, b, -4.65, 0)
        part.slab(a, b, 0, 4.65)
        part.slab(c - e - 0.1, c + e + 0.1, -5.4, -4.6)
        part.slab(a, c - e, 4.6, 5.3)
        part.slab(c + e, b, 4.6, 5.3)
        # the front
        near, far_d = 4.25, 4.9
        mid = part.lap((c - e, near), (c + e, near), foot=f0 - 0.2)
        g = max(seen(mid, mid.L / 2 + k, 0.5) for k in (-1.4, 1.4))
        z = max(f0, g + 0.06)
        hood = lambda x, y: f0 + 2.78 - 0.12 * ((Vector((x, y)) - part.at(0, near)).dot(AXIS))
        part.slab(c - 2.45, c + 2.45, near - 0.02, near + 1.25, hood, 0.16)
        for t in (-2.3, 0, 2.3):
            s = mid.L / 2 + t
            box(mid, s - 0.07, s + 0.07, 0, 1.08, min(seen(mid, s), seen(mid, s, 1)) - 0.3, hood(*mid.at(s, 1.08)) - 0.15, 'boards', skip='KTB')
            face(mid.part(s - 0.08, s + 0.08, 1.085), 0, 0.16, seen(mid, s, 1) - 0.2, hood(*mid.at(s, 1.08)) - 0.15, 'white', 0.01)
        box(mid, mid.L / 2 - 2.25, mid.L / 2 + 2.25, 0, 1.3, min(seen(mid, mid.L / 2 + k, 1.3) for k in (-2, 2)) - 0.4, z, 'floor', skip='KB')
        for m in (-1, 1):
            s = mid.L / 2 + m * 1.3
            door(mid, s - 0.45, s + 0.45, z + 0.02, 2.03)
            p, q = sorted((c + m * e, c + m * U))
            sd = part.lap((p, far_d), (q, far_d), foot=f0 - 0.2, corners=(True, True))
            panes(sd, sd.L / 2, max(f0 + 1.05, seen(sd, sd.L / 2) + 0.28), 0.95, 1.1)
            panes(sd, sd.L / 2, f1 + 0.95, 0.95, 1.2)
            panes(mid, mid.L / 2 + m * 1.9, f1 + 0.95, 1.1, 1.2)
            k = c + m * e
            part.lap(*(((k, near), (k, far_d)) if m > 0 else ((k, far_d), (k, near))), foot=f0 - 0.2)
        # the ends, whole: the next pair's roof hides what it covers
        sill, lower, mid_d, end_d = f1 - 0.25, -2.9, -5.05, -4.3
        part.lap((b, far_d), (b, lower), peak=far_d, foot=f0 - 0.2)
        part.lap((a, lower), (a, far_d), peak=-lower, foot=f0 - 0.2)
        part.lap((b, lower), (b, end_d), foot=f0 - 0.2)
        part.lap((a, end_d), (a, lower), foot=f0 - 0.2)
        # behind: the upper floor over the terraces
        up_mid = part.lap((c + e, mid_d), (c - e, mid_d), low=sill, corners=(True, True))
        rear = part.lap((b, lower), (a, lower), top=sill + 0.02, foot=f0 - 0.2)
        quad(*[(*part.at(u, d), sill) for u, d in ((c - e, mid_d), (c + e, mid_d), (c + e, lower), (c - e, lower))], 'under')
        for m in (-1, 1):
            p, q = sorted((c + m * e, c + m * U))
            part.lap((q, end_d), (p, end_d), low=sill)
            quad(*[(*part.at(u, d), sill) for u, d in ((p, end_d), (q, end_d), (q, lower), (p, lower))], 'under')
            k = c + m * e
            part.lap(*(((k, end_d), (k, mid_d)) if m > 0 else ((k, mid_d), (k, end_d))), low=sill)
            panes(up_mid, up_mid.L / 2 + m * 1.9, f1 + 0.95, 1.2, 1.2)
            s = rear.L / 2 + m * 3.3
            zt = max(f0, max(seen(rear, rear.L / 2 + m * t, 1.5) for t in (1, 4)) + 0.05)
            panes(rear, s, zt + 0.75, 1.7, 1.25)
            d = rear.L / 2 + m * 1.4
            door(rear, d - 0.42, d + 0.42, zt + 0.02, 2.0, glass=0.3)
            p, q = sorted((c, c + m * U))
            low = min(ground(*part.at(u, mid_d)) for u in (p, q))
            part.level(p, q, mid_d, lower, zt, 'floor', thick=max(0.3, zt - low + 0.4))
            p, q = sorted((c + m * 1.15, c + m * e))
            edge = Side(part.at(q, mid_d + 0.08), part.at(p, mid_d + 0.08))
            bars(edge, 0, edge.L, zt, 'white', every=0.3)
            post = Side(part.at(k + 0.07, mid_d + 0.02), part.at(k - 0.07, mid_d + 0.02))
            box(post, 0, post.L, -0.14, 0, zt - 0.3, sill, 'white', skip='TB')
        fin = Side(part.at(c + 0.07, mid_d + 0.02), part.at(c - 0.07, mid_d + 0.02))
        box(fin, 0, fin.L, mid_d - lower, 0, f0 - 0.6, sill, 'boards', skip='KTB')


highest = BAYS[LETTER][2] if LETTER in BAYS else max(p[-1] for p in {**SLOTS, **TOWN}[LETTER][-1])
village_kit.LIGHT[0] = True
village_kit.LEVEL[0] = up(highest) - 18
half = int(WHICH[1]) - 1 if len(WHICH) > 1 else None
if LETTER in TOWN:
    town()
elif LETTER in SLOTS:
    slots(half)
else:
    bays(half)
finish('steptoe_village_' + WHICH.lower(), MATS, __file__, high=5.8, floor=0.0)
