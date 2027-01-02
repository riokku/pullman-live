# Builds the 38 apartment buildings of Aspen Village (A to O, 1620 Northeast Northwood Drive) and Maple Valley (A to W,
# 2290 Northeast Westwood Drive), for Pullman Live (decisions 0363 and 0366).
#
# The 2024 lidar survey shows one family in three sizes: a wide three-floor block under a low gabled roof, cut in two by
# an open stairway with its own lower roof, with two small gables on each long side. Size 1 ends in low lean-to roofs,
# size 2 has a narrower wing at each end, and size 3 is longer, with a small gable over its end windows. The photos on the
# complexes' listings show all three from near the ground (Maple Valley's W and F and a size 2 building carry their
# letters): pale lap boards with a white belt over the first floor, green balconies with one post under white braced
# gables, green stairs in the dark gap, white corner boards, blank end walls, low concrete walls by the patios.
# Estimates: the sides no photo shows are taken to match those it does; the letters' places on the other buildings; which
# of Maple Valley's G to P and R carries which letter (I is known to be a size 2), given in order round the drive; the
# colour of Aspen Village M's paler roof (from the air).
#
# usage: python -I aspen_maple.py <ground.json> <out.blend> <out.glb> <aspen_village_a..o|maple_valley_a..w>
#   ground.json from node tools/landmark-footprint.mjs --at 2296.46,-1654.21 --grid 2 --margin 14 --around
#   (each building's spot is the first pair in its row below)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

STEM = sys.argv[-1]
ASPEN, LETTER = STEM.startswith('aspen'), STEM[-1].upper()
# name: (outline's centre x, z), lowest ground, size, the building's own centre x, z, degrees clockwise from east, ridge
SPOTS = {
    'aspen_village_a': ((2273.45, -1568.12), 92.565, 1, 2273.84, -1568.19, 40.4, 103.07),
    'aspen_village_b': ((2246.82, -1608.11), 92.911, 1, 2243.32, -1602.82, -43.4, 103.40),
    'aspen_village_c': ((2299.58, -1592.72), 94.394, 1, 2301.18, -1593.72, 38.9, 104.98),
    'aspen_village_d': ((2269.64, -1631.81), 93.883, 2, 2270.09, -1630.70, -37.4, 104.38),
    'aspen_village_e': ((2331.95, -1619.11), 96.422, 2, 2332.60, -1619.83, -43.3, 106.58),
    'aspen_village_f': ((2296.46, -1654.21), 95.328, 2, 2295.40, -1653.85, -26.9, 106.03),
    'aspen_village_g': ((2359.19, -1649.06), 97.795, 2, 2358.09, -1645.40, 45.0, 108.02),
    'aspen_village_h': ((2387.43, -1659.28), 98.989, 2, 2387.85, -1658.80, -48.8, 109.33),
    'aspen_village_i': ((2252.45, -1655.88), 93.942, 1, 2252.88, -1655.43, -38.2, 104.34),
    'aspen_village_j': ((2222.23, -1655.28), 93.347, 1, 2222.40, -1653.90, 45.5, 103.83),
    'aspen_village_k': ((2164.12, -1655.39), 93.327, 2, 2166.16, -1655.36, 0.3, 104.59),
    'aspen_village_l': ((2165.37, -1629.74), 92.672, 2, 2167.38, -1629.36, -28.7, 103.08),
    'aspen_village_m': ((2165.26, -1600.39), 92.155, 2, 2168.05, -1600.38, -39.9, 102.66),
    'aspen_village_n': ((2221.76, -1626.11), 92.686, 2, 2221.65, -1625.42, -42.1, 103.36),
    'aspen_village_o': ((2164.22, -1569.8), 91.162, 1, 2166.78, -1570.70, 47.2, 101.86),
    'maple_valley_a': ((2381.43, -1757.85), 97.494, 1, 2381.34, -1757.21, -80.4, 107.92),
    'maple_valley_b': ((2381.68, -1783.42), 98.004, 1, 2381.70, -1782.89, 83.2, 108.60),
    'maple_valley_c': ((2370.45, -1809.88), 98.313, 1, 2370.31, -1808.72, 55.3, 108.92),
    'maple_valley_d': ((2356.47, -1829.96), 98.724, 1, 2351.69, -1831.49, 41.5, 108.98),
    'maple_valley_e': ((2334, -1856.57), 99.289, 1, 2333.27, -1856.38, 58.3, 109.57),
    'maple_valley_f': ((2305.6, -1870.93), 99.71, 1, 2305.75, -1869.81, -10.3, 109.85),
    'maple_valley_g': ((2235.69, -1868.11), 100.642, 3, 2242.72, -1869.23, -3, 110.9),
    'maple_valley_h': ((2208.27, -1881.7), 101.163, 1, 2211.79, -1882.12, -37.1, 111.08),
    'maple_valley_i': ((2170.53, -1885.14), 101.983, 2, 2172.04, -1887.82, -37.1, 112.1),
    'maple_valley_j': ((2130.57, -1897.11), 103.288, 2, 2133.83, -1898.04, -21.7, 113.25),
    'maple_valley_k': ((2089.99, -1903.23), 105.825, 2, 2091.08, -1903.64, -28.5, 116.34),
    'maple_valley_l': ((2190.28, -1832.58), 100.946, 1, 2189.79, -1832.42, 37.3, 111.37),
    'maple_valley_m': ((2215.57, -1824.95), 100.797, 1, 2214.86, -1824.51, 88.6, 110.77),
    'maple_valley_n': ((2205.88, -1798.83), 101.445, 1, 2205.85, -1798.13, 86.9, 111.44),
    'maple_valley_o': ((2185.2, -1768.97), 101.273, 1, 2185.42, -1769.25, 18.9, 111.63),
    'maple_valley_p': ((2169.85, -1742.15), 100.265, 1, 2169.8, -1741.84, -0.9, 110.72),
    'maple_valley_q': ((2242.57, -1739.51), 97.475, 2, 2246.14, -1740.22, -25.8, 107.80),
    'maple_valley_r': ((2254.65, -1770.13), 99.384, 1, 2253.5, -1769.28, 45.5, 109.7),
    'maple_valley_s': ((2300.33, -1801.91), 98.262, 2, 2299.15, -1801.71, 78.9, 108.65),
    'maple_valley_t': ((2323.4, -1783.45), 97.692, 2, 2324.03, -1783.11, 79.1, 108.02),
    'maple_valley_u': ((2307.19, -1758.09), 97.299, 2, 2306.45, -1758.59, -11.6, 107.65),
    'maple_valley_v': ((2318.65, -1709.07), 96.463, 3, 2323.94, -1708.50, -15.4, 107.05),
    'maple_valley_w': ((2359.82, -1711.1), 98.036, 3, 2360.95, -1711.38, -15.5, 108.43),
}
MATS = {
    'lap': ('siding', rgb(255, 250, 234) if ASPEN else rgb(252, 242, 222)),
    'low': ('siding', rgb(246, 235, 212) if ASPEN else rgb(240, 228, 206)),
    'inside': ('siding', rgb(190, 180, 160)),
    'shade': ('trim', rgb(92, 92, 88)),
    'white': ('trim', rgb(255, 252, 242)),
    'green': ('trim', rgb(38, 104, 88)),
    'door': ('trim', rgb(36, 84, 74)),
    'roof': ('shingle', rgb(158, 160, 160) if STEM == 'aspen_village_m' else rgb(106, 118, 108)),
    'fascia': ('trim', rgb(252, 248, 236)),
    'under': ('trim', rgb(214, 205, 186)),
    'joist': ('wood', rgb(140, 118, 96)),
    'deck': ('wood', rgb(150, 138, 122)),
    'step': ('wood', rgb(128, 122, 110)),
    'stringer': ('trim', rgb(38, 104, 88)),
    'stone': ('stone', rgb(200, 196, 186)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
CENTRE, SEAT, SIZE, X, Z, DEGREES, RIDGE = SPOTS[STEM]
place(*CENTRE, SEAT)
H = House(X, Z, DEGREES)
K, T = 0.333, 0.2
WALL, EAVE, FRONT = 8.35, 8.9, 9.2              # the long walls, the eaves, and the front of the balconies' bays
GAP, BAY = 0.95, (2.05, 5.05)                   # half the open stairway; where the balconies start and stop
MID, TIP, G = 3.1, 1.13, 0.62                   # the small gables: their middle, how far under the ridge, their slope
LONG = {1: 6.8, 2: 8.55, 3: 12.45}[SIZE]        # the main roof's half length
END = {1: 8.85, 2: 8.15, 3: 12.05}[SIZE]        # the main walls'
FS = [RIDGE - 10.45 + 2.6 * i for i in range(3)]
TOP = RIDGE - K * WALL - T


def bands(top):
    return [(FS[1] - 0.2, 'low'), (FS[1] + 0.05, 'white'), (top, 'lap')]


def light(sd, s, i, w=1.35):
    """A window of floor i; the first floor's are set high and low, as the ground outside is."""
    sill, h = (1.2, 0.85) if i == 0 else (0.72, 1.25)
    low = ground(*sd.at(s, 0.5)) + 0.1 + SPOT[2]
    if FS[i] + sill + h - low < 0.4: return
    a = max(FS[i] + sill, low)
    window(sd, s, a, w, FS[i] + sill + h - a, 2, rim=0.09)


def boards(sd, top, both=(True, True)):
    for s, on in zip((0.07, sd.L - 0.07), both):
        if on: face(sd, s - 0.07, s + 0.07, foot(sd) + 0.5, up(top), 'white', 0.02)


main = lambda u, v: RIDGE - K * abs(v)
for s in (-1, 1):                               # the roofs
    H.slab([(-GAP, 0), (GAP, 0), (GAP, s * 9.8), (-GAP, s * 9.8)], lambda u, v: main(u, v) - 0.78, T, inner=(0, 1, 3))
    for e in (-1, 1):
        H.slab([(e * 0.75, 0), (e * LONG, 0), (e * LONG, s * 7.35), (e * 0.75, s * 7.35)], main, T, inner=(0, 2))
        H.slab([(e * BAY[1], s * 7.35), (e * LONG, s * 7.35), (e * LONG, s * EAVE), (e * BAY[1], s * EAVE)], main, T, inner=(0, 1) if SIZE == 1 else (0,))
        small = lambda u, v: RIDGE - TIP - G * abs(abs(u) - MID)
        for d in (-1, 1):
            H.slab([(e * MID, s * TIP / K), (e * (MID + d * 2.15), s * (TIP + G * 2.15) / K), (e * (MID + d * 2.15), s * 9.4), (e * MID, s * 9.4)], small, 0.18, inner=(0, 3))
        if SIZE == 1:
            H.slab([(e * LONG, s * 5.55), (e * 9.35, s * 8.1), (e * 9.35, s * EAVE), (e * LONG, s * EAVE)], main, T, inner=(0, 3))
        if SIZE == 3:
            tip = lambda u, v: RIDGE - 2.05 - G * abs(abs(u) - 10.3)
            for d in (-1, 1):
                H.slab([(e * 10.3, s * 2.05 / K), (e * (10.3 + d * 1.45), s * EAVE), (e * 10.3, s * EAVE)], tip, 0.14, inner=(0, 2))
for e in (-1, 1):
    # the lean-to roofs of the ends, with the gable's own wall over them
    u0, w, drop, run = {1: (6.8, 5.55, 1.85, 2.55), 2: (10.8, 2.3, 1.95, 2.3), 3: (12.45, 5.7, 1.92, 2.65)}[SIZE]
    w1 = {1: 8.1, 2: 4.75, 3: 5.7}[SIZE]
    lean = lambda u, v: RIDGE - drop - 0.33 * (abs(u) - u0)
    H.slab([(e * u0, -w), (e * (u0 + run), -w1), (e * (u0 + run), w1), (e * u0, w)], lean, T, inner=(0, 2, 3) if SIZE == 1 else (3,))
    if SIZE == 2:
        wing = lambda u, v: RIDGE - 1.17 - K * abs(v)
        for s in (-1, 1):
            H.slab([(e * (END - 0.1), 0), (e * u0, 0), (e * u0, s * 5.0), (e * (END - 0.1), s * 5.0)], wing, T, inner=(0, 3))
            H.slab([(e * u0, s * 2.34), (e * (u0 + run), s * 4.62), (e * (u0 + run), s * 5.0), (e * u0, s * 5.0)], wing, T, inner=(0, 3))

    def end(u, half, top, r, lo=None, trim=True):
        """An end wall with a gable on top, its ridge at r."""
        sd = H.side((e * u, e * half), (e * u, -e * half))
        panel(sd, 0, sd.L, bands(top) if lo is None else [(top, 'lap')], z0=lo, step=14)
        if r: peak(sd, 0, sd.L, top, r - top, 'lap')
        if trim: boards(sd, top)
        return sd

    if SIZE == 1:
        h = 5.5
        sd = H.side((e * (LONG - 0.12), e * h), (e * (LONG - 0.12), -e * h))
        peak(sd, 0, sd.L, RIDGE - T - K * h, K * h, 'lap')
        out = end(END, WALL, RIDGE - 1.85 - 0.33 * (END - LONG) - T, None)
    else:
        end(END, WALL, TOP, RIDGE - T)
        u1, half, r = (12.65, 4.5, RIDGE - 1.95 - 0.33 * 1.85 - T) if SIZE == 2 else (14.65, 5.25, RIDGE - 1.92 - 0.33 * 2.2 - T)
        if SIZE == 2:
            sd = H.side((e * (u0 - 0.1), e * 2.3), (e * (u0 - 0.1), -e * 2.3))
            peak(sd, 0, sd.L, RIDGE - 1.17 - T - K * 2.3, K * 2.3, 'lap')
        out = end(u1, half, r, None)
        for s in (-1, 1):
            a, b = sorted((e * END, e * u1))
            sd = H.side((a, s * half), (b, s * half)) if s > 0 else H.side((b, s * half), (a, s * half))
            t = RIDGE - 1.17 - K * half - T if SIZE == 2 else r
            panel(sd, 0, sd.L, bands(t))
            if SIZE == 3: peak(sd, 0, sd.L, t, 0.5, 'lap')
            if SIZE == 2:
                for i in range(3): light(sd, sd.L / 2, i)
    face(out, out.L / 2 - 0.2, out.L / 2 + 0.2, up(FS[2]) + 0.9, up(FS[2]) + 1.15, 'shade', 0.08)


def bay(s, e):
    """One of the four stacks of balconies, with the strip of wall between it and the stairs."""
    a, b = (e * BAY[0], e * BAY[1]) if s * e > 0 else (e * BAY[1], e * BAY[0])
    fr = H.side((a, s * FRONT), (b, s * FRONT))             # the line of the front, seen from outside
    near, far = (0.0, fr.L) if s * e > 0 else (fr.L, 0.0)
    gable = lambda u: RIDGE - TIP - G * abs(u - MID) - 0.18
    # the strip, out to the front, and its side to the stairs
    c, d = sorted((e * GAP, e * BAY[0]))
    st = H.side((c, s * FRONT), (d, s * FRONT)) if s > 0 else H.side((d, s * FRONT), (c, s * FRONT))
    t0, t1 = gable(GAP), gable(BAY[0])
    panel(st, 0, st.L, bands(t0))
    lo, hi = (0, st.L) if s * e > 0 else (st.L, 0)
    poly([(*st.at(lo), up(t0)), (*st.at(hi), up(t0)), (*st.at(hi), up(t1))], 'lap') if s * e > 0 else poly([(*st.at(hi), up(t0)), (*st.at(lo), up(t0)), (*st.at(hi), up(t1))], 'lap')
    boards(st, t0)
    ft = foot(st)
    p = lambda v, z: (*H(e * GAP, s * v), up(z))
    ring = [p(0, RIDGE - 0.1), p(7.3, RIDGE - K * 7.3 - 0.1), p(FRONT, t0), (*H(e * GAP, s * FRONT), ft), (*H(e * GAP, 0), ft)]
    facing(ring, (*(H.along * -e), 0), 'lap')
    # the hollow behind the balconies: back wall, cheeks, ceiling
    deep = 1.75
    back = fr.part(0, fr.L, -deep)
    roof = gable(BAY[1]) - 0.1
    z0 = up(FS[0])
    face(back, 0, back.L, ft, up(roof), 'inside')
    q = lambda u, v, z: (*H(e * u, s * v), z)
    inner = [q(BAY[0], FRONT, ft), q(BAY[0], FRONT - deep, ft), q(BAY[0], FRONT - deep, up(roof)), q(BAY[0], FRONT, up(roof))]
    outer = [q(BAY[1], WALL, ft), q(BAY[1], FRONT - deep, ft), q(BAY[1], FRONT - deep, up(roof)), q(BAY[1], WALL, up(roof))]
    along = (*(H.along * e), 0)
    facing(inner, along, 'lap')
    facing(outer, [-x for x in along], 'lap')
    ceil = [q(BAY[0], FRONT, up(roof)), q(BAY[1], FRONT, up(roof)), q(BAY[1], FRONT - deep, up(roof)), q(BAY[0], FRONT - deep, up(roof))]
    facing(ceil, (0, 0, -1), 'under')
    # over the top balcony: the gable's face, a green beam and the white braces
    tip = up(gable(MID))
    at = lambda u: abs(u - BAY[0]) if s * e > 0 else fr.L - abs(u - BAY[0])
    pts = [(at(BAY[0]), up(roof)), (at(BAY[1]), up(roof)), (at(BAY[1]), up(gable(BAY[1]))), (at(MID), tip), (at(BAY[0]), up(t1))]
    if s * e < 0: pts = pts[::-1]
    poly([(*fr.at(x), z) for x, z in pts], 'lap')
    m, r = at(MID), 0.1
    bar = tip - 0.78
    face(fr, m - 1.3, m + 1.3, bar - 0.16, bar, 'white', r)
    face(fr, m - 0.08, m + 0.08, bar, tip - 0.05, 'white', r)
    for x in (-1, 1):
        ends = [(m + x * 0.62, bar), (m + x * 0.8, bar), (m + x * 0.1, tip - 0.28), (m, tip - 0.28)]
        poly([(*fr.at(a_, r), z) for a_, z in (ends if x > 0 else ends[::-1])], 'white')
    box(fr, 0, fr.L, -0.08, 0.12, up(roof) - 0.22, up(roof), 'green', skip='KT')
    # its side over the main roof
    w = [q(BAY[1], 7.35, up(RIDGE - K * 7.35 - 0.1)), q(BAY[1], FRONT, up(RIDGE - K * 7.35 - 0.1)), q(BAY[1], WALL, up(RIDGE - K * WALL - T)), ]
    facing(w, along, 'lap')
    nose = [(WALL - 0.9, up(roof)), (FRONT, up(roof)), (FRONT, up(gable(BAY[1]))), (WALL - 0.9, up(gable(BAY[1])))]
    facing([q(BAY[1], v, z) for v, z in nose], along, 'lap')
    # balconies
    for i in (1, 2): deck(fr, -0.02, fr.L + 0.1, 0.35, up(FS[i]), 0.34, rail='green', mat='green', under='joist', o0=-deep, h=1.08, ends='', every=0.27)
    for i in (1, 2):
        for s0, end_ in ((-0.02, 'L'), (fr.L + 0.1, 'R')):
            a_, b_ = fr.at(s0, -0.85 if (end_ == 'R') == (s * e > 0) else 0.0), fr.at(s0, 0.35)
            sd = Side(a_, b_) if end_ == 'L' else Side(b_, a_)
            bars(sd, 0, sd.L, up(FS[i]), 1.08, 'green', 0.27)
            face(sd, 0, sd.L, up(FS[i]) - 0.34, up(FS[i]), 'green')
    post(fr.at(at(BAY[1]) + (0.1 if s * e < 0 else -0.1), 0.0), ft, up(roof), fr.t, 0.17, 'green')
    for i, f in enumerate(FS):
        z = up(f) + 0.02
        x = at(3.05)
        patio_door(back, x - 0.85, x + 0.85, z, 2.05)
        x = at(4.5)
        door(back, x - 0.38, x + 0.38, z, 2.0)
    g = max([z0] + [ground(*fr.at(fr.L * k, 0.5)) + 0.04 for k in (0.1, 0.5, 0.9)])
    quad((*fr.at(0, 0.5), g), (*fr.at(fr.L, 0.5), g), (*fr.at(fr.L, -deep), g), (*fr.at(0, -deep), g), 'stone')
    # the low concrete wall that holds the bank back from the patio
    for x, turn in ((BAY[1] + 0.03, 1), (BAY[1] + 0.25, -1)):
        r_ = [q(x, WALL, g - 1), q(x, 10.6, g - 1), q(x, 10.6, g + 0.15), q(x, WALL, g + 0.95)]
        facing(r_, [-turn * x for x in along], 'stone')
    r_ = [q(BAY[1] + 0.03, WALL, g + 0.95), q(BAY[1] + 0.25, WALL, g + 0.95), q(BAY[1] + 0.25, 10.6, g + 0.15), q(BAY[1] + 0.03, 10.6, g + 0.15)]
    facing(r_, (0, 0, 1), 'stone')
    r_ = [q(BAY[1] + 0.03, 10.6, g - 1), q(BAY[1] + 0.25, 10.6, g - 1), q(BAY[1] + 0.25, 10.6, g + 0.15), q(BAY[1] + 0.03, 10.6, g + 0.15)]
    facing(r_, (*(H.across * s), 0), 'stone')


def stairs(s):
    """The open stairway: a dark hall, the first flight climbing in from the front, and a landing with green rails."""
    sd = H.side((-GAP, s * FRONT), (GAP, s * FRONT)) if s > 0 else H.side((GAP, s * FRONT), (-GAP, s * FRONT))
    back = sd.part(0, sd.L, -5.2)
    face(back, 0, back.L, foot(sd), up(RIDGE - 0.78 - K * 4 - T), 'shade')
    z = max(up(FS[0]), ground(*sd.at(sd.L / 2, 0.4)) + 0.04)
    quad((*sd.at(0, 0.6), z), (*sd.at(sd.L, 0.6), z), (*sd.at(sd.L, -5.2), z), (*sd.at(0, -5.2), z), 'stone')
    flight(sd, 0.12, 1.12, 0.1, -3.9, z, up(FS[1]), steps=9)
    for s0 in (0.12, 1.12):
        a, b = sd.at(s0, 0.1), sd.at(s0, -3.9)
        beam((*a, z + 0.95), (*b, up(FS[1]) + 0.95), 0.07, 0.1, 'green')
        post(a, z, z + 1.0, sd.t, 0.1, 'green')
    mid = up(FS[1]) + 1.3
    deck(sd, 0, sd.L, 0.0, mid, 0.34, rail='green', mat='green', under='joist', o0=-1.5, h=1.08, ends='', every=0.27)
    box(sd, -0.25, sd.L + 0.25, 0.3, 0.45, up(RIDGE - 0.78 - K * 9.65 - T) - 0.18, up(RIDGE - 0.78 - K * 9.65 - T), 'white', skip='T')


def long_wall(s, e):
    """The wall outside the balconies, with its windows, and the letter at one end."""
    a, b = sorted((e * BAY[1], e * END))
    sd = H.side((a, s * WALL), (b, s * WALL)) if s > 0 else H.side((b, s * WALL), (a, s * WALL))
    at = lambda u: abs(e * u - a) if s > 0 else sd.L - abs(e * u - a)
    panel(sd, 0, sd.L, bands(TOP), step=12)
    boards(sd, TOP, (s * e < 0, s * e > 0))
    for u in {1: (7.1,), 2: (6.75,), 3: (7.0, 10.3)}[SIZE]:
        for i in range(3): light(sd, at(u), i)
    if SIZE == 3: poly([(*sd.at(at(10.3) + x), z) for x, z in ((-1.35, up(TOP)), (1.35, up(TOP)), (0, up(RIDGE - 2.19)))], 'lap')
    left = s * e < 0
    if left != (STEM == 'maple_valley_f'):
        text(sd, at(END - 0.6), 0.05, up(FS[1]) + 2.66, LETTER, 0.72, 'green', res=3 if LETTER in 'OQ' else 1)


for s in (-1, 1):
    stairs(s)
    for e in (-1, 1):
        bay(s, e)
        long_wall(s, e)
if STEM in ('maple_valley_g', 'maple_valley_q', 'maple_valley_s'):            # the small shed against one end, with its own hipped roof
    m, a, b, c = {'G': (2.0, -13.2, -18.2, -16.1), 'Q': (1.2, -12.6, -17.5, -15.4), 'S': (-2.1, -12.6, -17.5, -15.4)}[LETTER]
    r = RIDGE - 6.95
    for s in (-1, 1):
        H.slab([(a, m), (c, m), (b - 0.45, m + s * 3.5), (a, m + s * 3.5)], lambda u, v: r - 0.3 * abs(v - m), 0.16, inner=(0, 1, 3))
        sd = H.side((b, m + s * 3.05), (a, m + s * 3.05)) if s > 0 else H.side((a, m + s * 3.05), (b, m + s * 3.05))
        panel(sd, 0, sd.L, [(r - 1.1, 'lap')])
    H.slab([(c, m), (b - 0.45, m - 3.5), (b - 0.45, m + 3.5)], lambda u, v: r - 0.412 * (c - u), 0.16, inner=(0, 2))
    sd = H.side((b, m - 3.05), (b, m + 3.05))
    panel(sd, 0, sd.L, [(r - 1.1, 'lap')])
    door(sd, sd.L / 2 - 0.9, sd.L / 2 + 0.9, ground(*sd.at(sd.L / 2, 0.3)), 2.0)
finish(STEM, MATS, __file__, high=5.0, floor=0.0)
