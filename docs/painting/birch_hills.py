# Builds the twenty-two apartment buildings of Birch Hills, 2200 Northeast Westwood Drive, for Pullman Live (decision 0342).
#
# Photos on the complex's rental listing show one plan in two paints. Both long sides are alike: an open passage with the
# stairs in the middle under a gable, a strip of boards either side of it (one with the building's letter), balconies
# on dark red beams with white rails, and a bay of wooden shakes at each end under its own small gable, over upright boards and a
# white belt. Buildings A to K are cream shakes and sage boards with maroon beams; L to V, built later up the hill, are
# tan shakes and grey boards over barn red. The 2024 lidar survey shows three shapes of end, and gives every roof, angle and height:
#   plain (D K M N S T V): angled bays, blank ends;
#   shoulder (A C E G H I L P Q R U): flat bays, and a narrower three-floor piece at each end, its ridge 1.2 m lower;
#   wing (B F J O): angled bays, and a two-floor wing at each end with a round-cornered turret at both corners.
# A, H and I also have a one-floor piece past one end, and M and Q a small shed.
# Estimates: the windows in the end walls (one photo shows four small ones high and low), the one-floor pieces' doors, and
# the sides of each building that no photo shows, which follow the plan.
#
# usage: python -I birch_hills.py <ground.json> <out.blend> <out.glb> <a..v>
#   ground.json from node tools/landmark-footprint.mjs "Building A" --at 2185.72,-2009.67 --grid 2 --margin 8 --around
#   (each building's spot is the first pair in its row below)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/birch_hills_<letter>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

LETTER = sys.argv[-1].split('_')[-1].upper()
# letter: (outline's centre x, z), lowest ground, (roof's middle x, z), degrees clockwise from east, ridge, the side of the
# parking (+1 is to the right of the long axis)
SPOTS = {
    'A': ((2185.72, -2009.67), 107.595, (2186.84, -2008.69), 21.2, 119.28, -1),
    'B': ((2152.9, -1990.72), 108.711, (2153.83, -1989.42), -39.1, 119.54, -1),
    'C': ((2119.42, -1966.95), 109.845, (2117.56, -1965.56), 117.8, 121.47, 1),
    'D': ((2070.27, -1968.28), 111.528, (2070.87, -1968.15), 92.2, 122.25, -1),
    'E': ((2038.12, -1971.67), 112.628, (2043.32, -1970.45), 51.3, 123.85, -1),
    'F': ((1997.95, -1952.67), 116.519, (1998.99, -1952.56), -10.5, 127.53, -1),
    'G': ((1990.36, -2012.48), 115.223, (1987.94, -2011.41), -12.9, 127.15, 1),
    'H': ((2021.51, -2014.19), 113.955, (2025.12, -2015.8), -7.9, 125.19, 1),
    'I': ((2057.46, -2016.61), 112.389, (2056.64, -2016.98), -2, 123.97, 1),
    'J': ((2103.55, -2018.1), 109.985, (2102.68, -2017.86), -15.2, 121.46, 1),
    'K': ((2138.2, -2021.9), 108.765, (2139.42, -2022.51), -9.4, 119.54, 1),
    'L': ((2252.23, -1980.18), 111.25, (2252.35, -1980.27), -81.5, 123.14, 1),
    'M': ((2265.27, -2024.83), 111.715, (2264.81, -2024), -2.5, 122.86, 1),
    'N': ((2289.97, -2028.28), 112.486, (2289.92, -2027.37), -2.6, 123.54, 1),
    'O': ((2321.47, -2026.02), 113.469, (2325.86, -2024.3), 4.1, 124.56, 1),
    'P': ((2360.78, -2012.91), 114.465, (2362.43, -2012.42), 9.7, 125.76, 1),
    'Q': ((2392.62, -2007.88), 115.58, (2393.29, -2007.65), 10.2, 126.63, 1),
    'R': ((2394.42, -1929.58), 115.72, (2394.86, -1929.03), 6.4, 127.11, -1),
    'S': ((2366.35, -1936.1), 115.202, (2366.86, -1935.51), 9, 126.28, -1),
    'T': ((2341.75, -1940.65), 114.483, (2342.08, -1940.8), 9.6, 125.5, -1),
    'U': ((2313.94, -1945.59), 113.726, (2313.71, -1945.43), 10.4, 124.73, -1),
    'V': ((2286, -1950.5), 112.781, (2285.8, -1950.03), 12, 123.82, -1),
}
KIND = 'plain' if LETTER in 'DKMNSTV' else 'wing' if LETTER in 'BFJO' else 'shoulder'
NEW = LETTER >= 'L'
# one-floor pieces past an end: (which end, from, to, half its width, ridge over the ground floor)
ANNEX = {'A': (-1, 13.0, 20.3, 4.0, 3.65), 'H': (-1, 13.0, 20.5, 4.1, 3.65), 'I': (1, 13.0, 20.5, 4.4, 3.65),
         'M': (-1, 9.6, 13.0, 4.2, 3.0), 'Q': (1, 13.0, 16.0, 4.2, 3.0)}.get(LETTER)
if NEW:
    PAINT = dict(lap=(178, 178, 176), shake=(182, 160, 134), base=(178, 66, 54), trim=(160, 62, 48), door=(184, 58, 46), roof=(92, 100, 112))
else:
    PAINT = dict(lap=(146, 156, 122), shake=(242, 229, 198), base=(240, 234, 218), trim=(116, 54, 50), door=(104, 48, 46), roof=(110, 117, 126))
MATS = {
    'lap': ('siding', rgb(*PAINT['lap'])),
    'inside': ('siding', rgb(*(c * 0.86 for c in PAINT['lap']))),
    'shake': ('shingle', rgb(*PAINT['shake'])),
    'base': ('trim', rgb(*PAINT['base'])),
    'joint': ('trim', rgb(*(c * 0.8 for c in PAINT['base']))),
    'deck_edge': ('trim', rgb(*PAINT['trim'])),
    'door': ('trim', rgb(*PAINT['door'])),
    'letter': ('trim', rgb(170, 44, 44)),
    'white': ('trim', rgb(252, 250, 244)),
    'rail': ('trim', rgb(250, 249, 245)),
    'roof': ('shingle', rgb(*PAINT['roof'])),
    'fascia': ('trim', rgb(250, 248, 242)),
    'under': ('trim', rgb(204, 196, 182)),
    'vent': ('trim', rgb(120, 116, 108)),
    'deck': ('wood', rgb(178, 164, 146)),
    'floor': ('stone', rgb(196, 192, 182)),
    'step': ('stone', rgb(200, 196, 186)),
    'stringer': ('trim', rgb(150, 144, 134)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
CENTRE, SEAT, MID, DEGREES, RIDGE, FRONT = SPOTS[LETTER]
place(*CENTRE, SEAT)
H = House(*MID, DEGREES)
K, U0, V0, EAVE = 0.322, 9.6, 7.7, 8.25        # the roof's slope, the walls' half length and depth, the eaves'
GROUND = RIDGE - 10.6
FS = [GROUND, GROUND + 2.75, GROUND + 5.5]
CEIL = 2.4
BELT = (2.62, 3.12)                            # the white band over the ground floor
main = lambda u, v: RIDGE - K * abs(v)
T = 0.26


def wall(sd, s0, s1, top, mats=('lap', 'lap'), holes=(), out=0.0, floors=3):
    """A wall in its paint: one kind below the white belt, one above."""
    panel(sd, s0, s1, [(GROUND + BELT[0], mats[0]), (GROUND + BELT[1], 'white'), (top, mats[1])], holes, out=out, step=12)


def upright(sd, s0, s1, lo, hi, every=0.55, out=0.012, clear=()):
    """The joints between the ground floor's upright boards."""
    n = max(1, round((s1 - s0) / every))
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        if not any(a < s < b for a, b in clear): face(sd, s - 0.02, s + 0.02, up(lo), up(hi), 'joint', out)


def small_gable(at_u, at_v, half, drop, ridge, turn, back, mat, sg, eave_cut=None, beam_=False):
    """A dormer's gable facing out: two small slopes running back into the main roof, its front of boards, and the vent."""
    k = drop / half
    f = at_v + 0.45
    for s in (-1, 1):
        H.slab([(at_u, sg * back(ridge)), (at_u, sg * f), (at_u + s * half, sg * f), (at_u + s * half, sg * back(ridge - drop))],
               lambda u, v: ridge - k * abs(u - at_u), 0.2, inner=(0, 3))
    sd = H.side((at_u - sg * (half - 0.35), sg * at_v), (at_u + sg * (half - 0.35), sg * at_v))
    L, h = sd.L, k * (half - 0.35)
    peak(sd, 0, L, ridge - 0.2 - h, h, mat)
    peak(sd, L * 0.28, L * 0.72, ridge - 0.25 - h * 0.44, h * 0.42, 'vent', 0.03)
    return ridge - 0.2 - h


def behind(h):
    """How far down the main roof has fallen to a height."""
    return (RIDGE - h) / K


def balcony(sd, s0, s1, closet):
    """The balconies over a patio: a hollow in the wall, the beam, the rail, the glass door and the closet's door."""
    for i, f in enumerate(FS):
        z = up(f) + 0.02
        back_ = recess(sd, s0, s1, z, up(f) + CEIL, 1.5, 'inside', floor='deck' if i else 'floor')
        L = back_.L
        patio_door(back_, *((1.0, 2.6) if closet == 'L' else (L - 2.6, L - 1.0)), z, 2.0)
        door(back_, *((0.12, 0.84) if closet == 'L' else (L - 0.84, L - 0.12)), z, 1.95)
        if i: deck(sd, s0, s1, 0.5, z, 0.34, every=0.34)


def passage(sd, m, half=1.35):
    """The open way through with the stairs, landings with rails on the upper floors, doors on both sides."""
    s0, s1 = m - half, m + half
    for i, f in enumerate(FS):
        z, hi = up(f) + 0.02, up(f + 2.75) - (0.0 if i == 2 else 0.3)
        back_ = recess(sd, s0, s1, z, hi, 4.2, 'inside', floor='floor')
        if i < 2: flight(back_, 0.15, 1.3, 2.9, 0.3, z, hi, steps=7)
        for c in (Side(sd.at(s0, 0), sd.at(s0, -4.2)), Side(sd.at(s1, -4.2), sd.at(s1, 0))):
            door(c, c.L / 2 - 0.45, c.L / 2 + 0.45, z, 2.0)
        if i:
            box(sd, s0, s1, -0.25, 0.04, z - 0.32, z, 'deck_edge', skip='K')
            bars(sd, s0, s1, z, every=0.34, out=0.02)


def bay(sd, m, sg):
    """An end bay of shakes over upright boards: flat, or with angled sides like a bay window."""
    lo, belt0, belt1, hi = GROUND, GROUND + BELT[0], GROUND + BELT[1], GROUND + 8.0
    if KIND == 'shoulder':
        pts = [(m - 1.85, 0.0), (m - 1.85, 0.42), (m + 1.85, 0.42), (m + 1.85, 0.0)]
    else:
        pts = [(m - 1.85, 0.0), (m - 1.0, 0.85), (m + 1.0, 0.85), (m + 1.85, 0.0)]
    for k, (p, q) in enumerate(zip(pts, pts[1:])):
        w = Side(sd.at(*p), sd.at(*q))
        for z0, z1, mat in ((None, belt0, 'base'), (belt0, belt1, 'white'), (belt1, hi, 'shake')):
            face(w, 0, w.L, foot(w) if z0 is None else up(z0), up(z1), mat)
        flat = KIND == 'shoulder'
        if k == 1 or not flat:
            wide = 1.5 if flat else 1.25 if k == 1 else 0.72
            for f in FS: window(w, w.L / 2, f + 0.8, wide, 1.35, 2 if k == 1 else 1, rim=0.1)
            upright(w, 0, w.L, lo, belt0, clear=[(w.L / 2 - wide / 2 - 0.12, w.L / 2 + wide / 2 + 0.12)])
        if k: face(w, 0, 0.1, up(lo - 0.3), up(hi), 'white', 0.02)
        else: face(w, w.L - 0.1, w.L, up(lo - 0.3), up(hi), 'white', 0.02)
    return max(o for _, o in pts)


def side_of(sg):
    """One long side: passage, balconies, bays and their gables."""
    sd = H.side((-sg * U0, sg * V0), (sg * U0, sg * V0))
    L, m = sd.L, sd.L / 2
    holes = []
    for a, b in ((m - 1.35, m + 1.35),):
        holes += [(a, b, up(f) + 0.02, up(f + 2.75) - (0.0 if i == 2 else 0.3)) for i, f in enumerate(FS)]
    decks = ((m - 5.95, m - 2.75), (m + 2.75, m + 5.95))
    holes += [(a, b, up(f) + 0.02, up(f) + CEIL) for a, b in decks for f in FS]
    wall(sd, 0, L, main(0, V0) - T, holes=holes)
    passage(sd, m)
    balcony(sd, *decks[0], 'R'); balcony(sd, *decks[1], 'L')
    for s in (m - 2.75, m - 1.42, m + 1.35, m + 2.68): face(sd, s, s + 0.07, foot(sd) + 0.5, up(main(0, V0)) - T, 'white', 0.02)
    # The gables: the wide one over the passage, and one over each bay.
    z = small_gable(0, V0 + 0.1, 3.05, 1.85, RIDGE - 0.72, 0, behind, 'base' if NEW else 'base', sg)
    face(sd, m - 1.5, m + 1.5, up(GROUND + 8.2), up(GROUND + 8.45), 'deck_edge', 0.12)
    for s in (-1, 1):
        o = bay(sd, m + s * 7.75, sg)
        small_gable(sg * s * 7.75, V0 + o - 0.02, 2.05, 1.27, RIDGE - 1.33, 0, behind, 'shake', sg)
        # the little roof edge under the gable, where the bay meets the eaves
        u = sg * s * 7.75
        face_ = [(u - 2.05, sg * (V0 - 0.1)), (u + 2.05, sg * (V0 - 0.1)), (u + 2.05, sg * (V0 + o + 0.3)), (u - 2.05, sg * (V0 + o + 0.3))]
        if KIND != 'shoulder': H.slab(face_, lambda u_, v_: GROUND + 8.14 - 0.25 * (abs(v_) - V0 - o), 0.16)
    if sg == FRONT: text(sd, m - 2.05, 0.05, up(FS[2] + 1.55), LETTER, 0.72, 'letter', res=2)


def ends():
    """The two end walls of the tall middle, up to the ridge."""
    for e in (-1, 1):
        w = H.side((e * U0, e * V0), (e * U0, -e * V0))
        wall(w, 0, w.L, main(0, V0) - T)
        peak(w, 0, w.L, main(0, V0) - T, K * V0, 'lap')
        if KIND == 'plain':
            for f in (FS[0] + 1.35, FS[2] + 1.35):
                for k in range(4): window(w, w.L / 2 - 1.2 + k * 0.8, f, 0.42, 0.42, 1, rim=0.08)


def shoulder(e):
    """The narrower three-floor piece at an end."""
    u1, v, r = 12.75, 4.8, RIDGE - 1.2
    roof_ = lambda u, q: r - K * abs(q)
    for s in (-1, 1):
        H.slab([(e * U0, 0), (e * (u1 + 0.3), 0), (e * (u1 + 0.3), s * (v + 0.35)), (e * U0, s * (v + 0.35))], roof_, T, inner=(0, 3))
        f = H.side((e * U0, s * v), (e * u1, s * v)) if e * s > 0 else H.side((e * u1, s * v), (e * U0, s * v))
        wall(f, 0, f.L, r - K * v - T)
        for z in FS: window(f, f.L / 2, z + 0.85, 1.25, 1.3, 2)
    w = H.side((e * u1, e * v), (e * u1, -e * v))
    wall(w, 0, w.L, r - K * v - T)
    peak(w, 0, w.L, r - K * v - T, K * v, 'lap')
    skip = ANNEX and ANNEX[0] == e
    for z in FS[1 if skip else 0:]:
        for s in (2.4, w.L - 2.4): window(w, s, z + 0.85, 1.25, 1.3, 2)


def turret(u, v):
    """A corner turret: eight sides, shakes over upright boards, a window in each side that shows, and a pointed roof."""
    c, R = (u, v), 2.15
    ring = [(u + R * math.cos(math.pi * (k + 0.5) / 4), v + R * math.sin(math.pi * (k + 0.5) / 4)) for k in range(8)]
    e, s = (1 if u > 0 else -1), (1 if v > 0 else -1)
    top = GROUND + 5.95
    for k in range(8):
        p, q = ring[k], ring[(k + 1) % 8]
        mx, mz = (p[0] + q[0]) / 2 - u, (p[1] + q[1]) / 2 - v
        if mx * e < -0.5 and mz * s < 0.5 or mz * s < -1.4 or mx * e < -1.4: continue      # inside the wing
        w = H.side(q, p)
        face(w, 0, w.L, foot(w), up(GROUND + BELT[0]), 'base')
        face(w, 0, w.L, up(GROUND + BELT[0]), up(GROUND + BELT[1]), 'white')
        face(w, 0, w.L, up(GROUND + BELT[1]), up(top), 'shake')
        for f in FS[:2]: window(w, w.L / 2, f + 0.85, 1.0, 1.3, 1, rim=0.09)
        face(w, -0.05, 0.05, up(GROUND - 0.3), up(top), 'white', 0.03)
    tip = (*H(u, v), up(GROUND + 8.15))
    eave = [(*H(u + 2.72 / R * (a - u), v + 2.72 / R * (b - v)), up(GROUND + 5.95)) for a, b in ring]
    for k in range(8):
        p, q = eave[k], eave[(k + 1) % 8]
        poly([q, p, tip], 'roof')
        quad((q[0], q[1], q[2] - 0.2), (p[0], p[1], p[2] - 0.2), p, q, 'fascia')
    poly([(x, y, z - 0.2) for x, y, z in eave], 'under')


def wing(e):
    """The two-floor wing at an end, its corner turrets and the door beside the tall part."""
    u1, v, r = 18.6, 7.3, RIDGE - 3.1
    roof_ = lambda u, q: r - K * abs(q)
    for s in (-1, 1):
        H.slab([(e * U0, 0), (e * (u1 + 0.45), 0), (e * (u1 + 0.45), s * (v + 0.45)), (e * U0, s * (v + 0.45))], roof_, T, inner=(0, 3))
        f = H.side((e * U0, s * v), (e * u1, s * v)) if e * s > 0 else H.side((e * u1, s * v), (e * U0, s * v))
        near = (lambda a, b: (a, b)) if e * s > 0 else (lambda a, b: (f.L - b, f.L - a))
        a, b = near(0.5, 3.0)
        wall(f, 0, f.L, r - K * v - T, holes=[(a, b, up(GROUND) + 0.02, up(GROUND) + 2.35)])
        k = recess(f, a, b, up(GROUND) + 0.02, up(GROUND) + 2.35, 1.3, 'inside', floor='floor')
        door(k, 1.35, 2.25, up(GROUND) + 0.02); window(k, 0.65, GROUND + 0.5, 0.8, 1.5, 1)
        window(f, (a + b) / 2, FS[1] + 0.85, 1.3, 1.3, 2)
        turret(e * 17.3, s * 5.75)
    w = H.side((e * u1, e * v), (e * u1, -e * v))
    wall(w, 0, w.L, r - K * v - T)
    peak(w, 0, w.L, r - K * v - T, K * v, 'lap')
    for s in (w.L / 2 - 1.9, w.L / 2 + 1.9):
        window(w, s, FS[1] + 0.85, 1.0, 1.3, 2)
        patio_door(w, s - 0.85, s + 0.85, up(GROUND) + 0.02, 2.05)
    a = w.part(w.L / 2 - 3.2, w.L / 2 + 3.2)
    box(a, 0, a.L, 0, 1.6, foot(a), up(GROUND), 'floor', skip='KB')


def annex(e, a, b, v, ridge):
    """A one-floor piece past the end."""
    r = GROUND + ridge
    k = 0.25
    for s in (-1, 1):
        H.slab([(e * a, 0), (e * (b + 0.3), 0), (e * (b + 0.3), s * (v + 0.3)), (e * a, s * (v + 0.3))], lambda u, q: r - k * abs(q), 0.2, inner=(0, 3))
        f = H.side((e * a, s * v), (e * b, s * v)) if e * s > 0 else H.side((e * b, s * v), (e * a, s * v))
        panel(f, 0, f.L, [(r - k * v - 0.2, 'lap')])
        if b - a > 5:
            window(f, f.L * 0.3, GROUND + 0.9, 1.25, 1.15, 2)
            door(f, f.L * 0.65, f.L * 0.65 + 0.9, max(up(GROUND), ground(*f.at(f.L * 0.7, 0.3))), 2.0)
    w = H.side((e * b, e * v), (e * b, -e * v))
    panel(w, 0, w.L, [(r - k * v - 0.2, 'lap')])
    peak(w, 0, w.L, r - k * v - 0.2, k * v, 'lap')
    if b - a > 5: window(w, w.L / 2, GROUND + 0.9, 1.5, 1.15, 2)
    else: door(w, w.L / 2 - 0.9, w.L / 2 + 0.9, max(up(GROUND), ground(*w.at(w.L / 2, 0.3))), 1.9)


for s in (-1, 1):
    H.slab([(-U0 - 0.35, 0), (U0 + 0.35, 0), (U0 + 0.35, s * EAVE), (-U0 - 0.35, s * EAVE)], main, T, inner=(0,))
    side_of(s)
ends()
for e in (-1, 1):
    if KIND == 'shoulder': shoulder(e)
    if KIND == 'wing': wing(e)
if ANNEX: annex(*ANNEX)
finish('birch_hills_' + LETTER.lower(), MATS, __file__, high=10.0, floor=0.0)
