# Builds the five buildings of Northwood Manor, 1590 Northeast Northwood Drive, for Pullman Live (decision 0347).
#
# Photos in the complex's sale brochure show one plan: cream boards with white belts between the floors, slate blue edges
# on the gables, grey-brown shingles. The side away from the parking has balconies stacked under small gables on corner
# posts, with patios below. The parking side has flat gables with a blue king post over pairs of windows, and between
# them the roof sweeps down over an open way in with the stairs. Each half of a building repeats that, its ridge a step
# aside from the other's; C is one half alone. A stands below its parking, with two railed bridges to its middle floor.
# The 2024 lidar survey gives every roof, ridge, gable, angle and height, and the lower, narrower pieces at the ends.
# With A stand the complex's carved sign and the brown fence round the reedy hollow below it, and with E the garden shed.
# Estimates: the end walls (the photos show bits of them, blank), the south faces of B and C and the east face of D, which
# follow the plan, the insides of the ways in, and the shed's door.
#
# usage: python -I northwood_manor.py <ground.json> <out.blend> <out.glb> <a|b|c|d|e>
#   ground.json from node tools/landmark-footprint.mjs "Apartments A" --at 2094.41,-1284.86 --grid 2 --margin 8 --around
#   (each building's spot is the first pair in its row below)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/northwood_manor_<letter>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

LETTER = sys.argv[-1].split('_')[-1].upper()
# letter: (outline's centre x, z), lowest ground, degrees clockwise from east, ridge, ground floor, floors, the side of
# the parking (+1 is to the right of the long axis), how far out the roof over the way in comes, and the halves:
# (ridge's line, roof from, to, balcony gables, parking gables, lower piece at its start, at its end)
SPOTS = {
    'A': ((2094.41, -1284.86), 85.682, 90.25, 96.25, 85.75, 3, -1, 7.9,
          ((-5.56, -17.5, -2.25, (-13.3, -6.2), (-13.9, -5.7), True, False), (-4.0, -2.5, 15.75, (4.4, 11.6), (3.9, 12.1), False, True))),
    'B': ((2153.64, -1275.4), 89.411, 0.5, 100.19, 89.72, 3, -1, 6.9,
          ((-3.3, -13.5, 2.0, (-9.2, -1.9), (-9.7, -1.3), True, False), (-1.76, 1.75, 20.0, (8.5, 16.0), (8.4, 16.6), False, True))),
    'C': ((2192.71, -1276.94), 90.271, 0.75, 98.09, 90.35, 2, -1, 6.4, ((-1.6, -5.0, 10.5, (-0.8, 6.3), (-1.3, 7.1), True, True),)),
    'D': ((2221.47, -1330.88), 91.03, 90.45, 101.3, 90.95, 3, 1, 6.5,
          ((-3.0, -19.25, -0.25, (-12.1, -4.2), (-12.6, -3.9), False, False), (-4.56, -1.0, 17.5, (3.3, 10.3), (2.7, 10.8), False, False))),
    'E': ((2145.95, -1330.82), 89.201, -54.65, 100.77, 90.5, 3, 1, 6.45,
          ((5.72, -6.25, 9.0, (-2.1, 4.9), (-2.7, 5.5), True, False), (4.22, 8.5, 23.9, (12.3, 19.4), (11.9, 20.3), False, True))),
}
MATS = {
    'lap': ('siding', rgb(255, 245, 214)),
    'inside': ('siding', rgb(226, 216, 194)),
    'blue': ('trim', rgb(138, 160, 186)),
    'white': ('trim', rgb(255, 253, 246)),
    'rail': ('trim', rgb(246, 239, 222)),
    'deck_edge': ('trim', rgb(226, 214, 190)),
    'door': ('trim', rgb(104, 126, 152)),
    'roof': ('shingle', rgb(120, 107, 100)),
    'fascia': ('trim', rgb(138, 160, 186)),
    'under': ('trim', rgb(214, 206, 188)),
    'deck': ('wood', rgb(186, 170, 148)),
    'floor': ('stone', rgb(196, 192, 182)),
    'step': ('wood', rgb(182, 164, 140)),
    'stringer': ('trim', rgb(214, 202, 178)),
    'fence': ('wood', rgb(216, 180, 142)),
    'sign': ('trim', rgb(206, 220, 214)),
    'vent': ('trim', rgb(150, 144, 134)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
CENTRE, SEAT, DEGREES, RIDGE, GROUND, FLOORS, LOT, WAY, HALVES = SPOTS[LETTER]
place(*CENTRE, SEAT)
H = House(*CENTRE, DEGREES)
K, WALL, EAVE, T = 0.42, 5.35, 5.8, 0.24       # the roof's slope, the walls and the eaves out from the ridge, the slab
LIFT = 2.65
FS = [GROUND + LIFT * i for i in range(FLOORS)]
TOP = RIDGE - K * WALL - T
BRIDGE = LETTER == 'A'


def faced(v, sg, u0, u1):
    """A long wall facing sg, and where a place along the building falls on it."""
    sd = H.side((u0, v), (u1, v)) if sg > 0 else H.side((u1, v), (u0, v))
    return sd, (lambda u: u - u0) if sg > 0 else (lambda u: u1 - u)


def bands(top):
    """Cream boards, with a white belt at each floor."""
    out = []
    for f in FS[1:]: out += [(f - 0.3, 'lap'), (f + 0.05, 'white')]
    return out + [(top, 'lap')]


def small_gable(c, v0, sg, wall, front, half=2.05, drop=0.92, king=False):
    """A gable across the eaves: two little slopes running back into the main roof, and its boarded front."""
    r, k = RIDGE - drop, 0.78
    back = lambda h: v0 + sg * (RIDGE - h) / K
    for s in (-1, 1):
        H.slab([(c, back(r)), (c, v0 + sg * front), (c + s * half, v0 + sg * front), (c + s * half, back(r - k * half))],
               lambda u, v: r - k * abs(u - c), 0.2, inner=(0, 3), edge='blue')
    w = half - 0.3
    sd, at = faced(v0 + sg * wall, sg, c - w, c + w)
    z = r - 0.2 - k * w
    peak(sd, 0, sd.L, z, k * w, 'lap', 0.03)
    if king:
        m = sd.L / 2
        face(sd, 0, sd.L, up(z) - 0.1, up(z) + 0.1, 'blue', 0.07)
        face(sd, m - 0.08, m + 0.08, up(z) + 0.1, up(z + k * w) - 0.1, 'blue', 0.07)
        for s in (-1, 1):
            p, q = m + s * w * 0.62, m + s * 0.1
            a, b = (p, q) if s < 0 else (q, p)
            za, zb = (0.1, 0.62) if s < 0 else (0.62, 0.1)
            quad((*sd.at(a, 0.07), up(z) + za), (*sd.at(b, 0.07), up(z) + zb), (*sd.at(b, 0.07), up(z) + zb + 0.14), (*sd.at(a, 0.07), up(z) + za + 0.14), 'blue')
    return z


def view(half, u0, u1):
    """The side away from the parking: balconies on posts under gables, and windows beyond them."""
    v0, _, _, decks, _, _, _ = half
    sg = -LOT
    sd, at = faced(v0 + sg * WALL, sg, u0, u1)
    panel(sd, 0, sd.L, bands(TOP), step=12)
    mid = sum(decks) / 2
    for c in decks:
        out = 1 if c > mid else -1
        z = small_gable(c, v0, sg, 6.8, 7.25)
        s0, s1 = at(c) - 1.7, at(c) + 1.7
        solid = s1 if (at(c + out) > at(c)) else s0      # the cheek towards the building's end is a wall
        lo = max(up(GROUND), min(ground(*sd.at(at(c), 1.4)), up(GROUND) + 0.3))
        crops(sd, s0, s1, lo + 0.03, 1.7, 'floor')
        for i, f in enumerate(FS):
            zf = up(f) + 0.03
            patio_door(sd, at(c) - 1.15, at(c) + 0.75, zf, 2.05)
            if i: deck(sd, s0, s1, 1.4, zf, 0.3, ends='L' if solid == s1 else 'R', every=0.3)
        cheek = Side(sd.at(solid, 0), sd.at(solid, 1.45)) if solid == s0 else Side(sd.at(solid, 1.45), sd.at(solid, 0))
        for w in (cheek, cheek.flip()): face(w, 0, w.L, lo - 0.6, up(z), 'lap')
        face(sd, solid - 0.09, solid + 0.09, lo - 0.5, up(z), 'white', 1.47)
        other = s0 if solid == s1 else s1
        post(sd.at(other + (0.09 if other == s0 else -0.09), 1.38), lo - 0.5, up(z), sd.t, 0.2, 'rail')
        box(sd, s0, s1, 1.3, 1.46, up(z) - 0.28, up(z) + 0.02, 'white', skip='KT')
    for u in (min(decks) - 2.55, max(decks) + 2.55):
        if u0 + 0.8 < u < u1 - 0.8:
            for f in FS: window(sd, at(u), f + 0.85, 1.15, 1.2, 2, rim=0.1)
    for f in FS[:-1]: face(sd, at(mid) - 0.5, at(mid) - 0.2, up(f) + 2.2, up(f) + 2.35, 'vent', 0.03)
    for u in (u0 + 2.4, u1 - 2.4):
        if abs(u - mid) > 8.2:
            for f in FS: window(sd, at(u), f + 0.85, 1.3, 1.2, 2, rim=0.1)


def parking(half, u0, u1):
    """The parking side: flat king-post gables over pairs of windows, and the way in between them."""
    v0, _, _, _, gs, _, _ = half
    sg, mid, w = LOT, sum(gs) / 2, 1.55
    sd, at = faced(v0 + sg * WALL, sg, u0, u1)
    s0, s1 = at(mid) - w, at(mid) + w
    base = FS[1] if BRIDGE else FS[0]
    roofline = RIDGE - K * (WAY - 0.35) - T
    panel(sd, 0, s0, bands(TOP), step=12); panel(sd, s1, sd.L, bands(TOP), step=12)
    # The way in: two cheek walls out to the low edge of the roof, and the dark passage with its stairs between them.
    o = WAY - 0.35 - WALL
    for s, inner in ((s0, False), (s1, True)):
        c = Side(sd.at(s, o), sd.at(s, -4.0)) if not inner else Side(sd.at(s, -4.0), sd.at(s, o))
        hi, lo = up(RIDGE - K * (WALL - 4.0) - T), up(roofline)
        za, zb = (hi, lo) if inner else (lo, hi)
        quad((*c.at(0), up(base)), (*c.at(c.L), up(base)), (*c.at(c.L), zb), (*c.at(0), za), 'inside')
        a = Side(sd.at(s, 0), sd.at(s, o)) if not inner else Side(sd.at(s, o), sd.at(s, 0))
        quad((*a.at(0, 0), foot(a)), (*a.at(a.L, 0), foot(a)), (*a.at(a.L, 0), up(TOP if inner else roofline)), (*a.at(0, 0), up(roofline if inner else TOP)), 'lap')
        post(sd.at(s, o), foot(a), up(roofline), sd.t, 0.26, 'blue')
        for f in FS[FS.index(base):]: door(c, c.L / 2 - 0.2, c.L / 2 + 0.7, up(f) + 0.03, 2.0)
    back = sd.part(s0, s1, -4.0)
    face(back, 0, back.L, up(base), up(RIDGE - K * (WALL - 4.0) - T), 'inside')
    if BRIDGE: face(sd, s0, s1, foot(sd), up(base), 'lap', o)
    for f in FS[FS.index(base):]:
        z = up(f) + 0.03
        front = o if f == base else 0.2
        p, q, P, Q = sd.at(s0, -4.0), sd.at(s1, -4.0), sd.at(s0, front), sd.at(s1, front)
        quad((*P, z), (*Q, z), (*q, z), (*p, z), 'floor')
        if f != base:
            quad((*p, z - 0.25), (*q, z - 0.25), (*Q, z - 0.25), (*P, z - 0.25), 'under')
            face(sd, s0, s1, z - 0.28, z, 'white', front)
            bars(sd, s0, s1, z, every=0.3, out=front)
        if f != FS[-1]: flight(back, 0.1, 1.4, 3.3, 0.5, z, z + LIFT, steps=7)
    # the roof carried down over it
    b = 2.0
    H.slab([(mid - b, v0 + sg * EAVE), (mid + b, v0 + sg * EAVE), (mid + b, v0 + sg * WAY), (mid - b, v0 + sg * WAY)],
           lambda u, v: RIDGE - K * abs(v - v0), T, inner=(0,))
    for c in gs:
        small_gable(c, v0, sg, WALL, EAVE + 0.1, king=True)
        for f in FS:
            for d in (-0.95, 0.95): window(sd, at(c + d), f + 0.85, 1.25, 1.2, 2, rim=0.1)
    for u in (min(gs) - 2.8, max(gs) + 2.8):
        if u0 + 0.75 < u < u1 - 0.75:
            for f in FS: window(sd, at(u), f + 0.85, 1.15, 1.2, 2, rim=0.1)
    if BRIDGE: bridge(sd, at(mid), o, 14.7 - abs(v0) - WALL)


def bridge(sd, m, o, far):
    """From the walk by the cars to the middle floor, with white rails, and the rail along the walk."""
    a, b, w = sd.at(m, o), sd.at(m, far), 0.95
    z0, z1 = up(FS[1]) + 0.03, max(ground(*b) + 0.08, up(FS[1]) + 0.03)
    p, q, P, Q = sd.at(m - w, o), sd.at(m + w, o), sd.at(m - w, far), sd.at(m + w, far)
    quad((*P, z1), (*Q, z1), (*q, z0), (*p, z0), 'floor')
    for s, e, turn in ((p, P, False), (q, Q, True)):
        for one, two, za, zb in ((s, e, z0, z1), (e, s, z1, z0)):
            quad((*one, za - 0.3), (*two, zb - 0.3), (*two, zb + 0.06), (*one, za + 0.06), 'white')
            quad((*one, za + 0.98), (*two, zb + 0.98), (*two, zb + 1.06), (*one, za + 1.06), 'rail')
            sdd = Side(one, two)
            for k in range(1, 7):
                s_ = sdd.L * k / 7; z = za + (zb - za) * k / 7
                face(sdd, s_ - 0.025, s_ + 0.025, z + 0.06, z + 0.98, 'rail')
    for x, y in ((-10.5, -w), (w, 8.2)):
        r = sd.part(m + x, m + y, far)
        for k in range(3):
            g = r.part(r.L * k / 3, r.L * (k + 1) / 3)
            z = ground(*g.at(g.L / 2, 0)) + 0.05
            bars(g, 0, g.L, z, 1.0, 'rail', every=0.42, both=True)


def lower(half, e, u_wall):
    """The narrower piece at an end, its ridge a metre lower, flush with the parking side."""
    v0 = half[0]
    r, mid, hw, n = RIDGE - 1.02, v0 + LOT * 1.8, 3.55, 2.95
    u1 = u_wall + e * n
    for s in (-1, 1):
        H.slab([(u_wall - e * 0.1, mid), (u1 + e * 0.3, mid), (u1 + e * 0.3, mid + s * (hw + 0.42)), (u_wall - e * 0.1, mid + s * (hw + 0.42))],
               lambda u, v: r - K * abs(v - mid), T, inner=(0, 3))
        sd, at = faced(mid + s * hw, s, min(u_wall, u1), max(u_wall, u1))
        panel(sd, 0, sd.L, bands(r - K * hw - T))
        for f in FS: window(sd, sd.L / 2, f + 0.85, 1.15, 1.2, 2, rim=0.1)
    w = H.side((u1, mid + e * hw), (u1, mid - e * hw))
    end_wall(w, r, hw)


def end_wall(w, r, hw, windows=False):
    panel(w, 0, w.L, bands(r - K * hw - T), step=12)
    peak(w, 0, w.L, r - K * hw - T, K * hw, 'lap')
    face(w, w.L / 2 - 0.3, w.L / 2 + 0.3, up(r) - 1.35, up(r) - 0.75, 'vent', 0.03)
    for s in (0.07, w.L - 0.07): face(w, s - 0.07, s + 0.07, foot(w) + 0.5, up(r - K * hw) - T, 'white', 0.02)


for n, half in enumerate(HALVES):
    v0, a, b, _, gs, low0, low1 = half
    free0, free1 = n == 0, n == len(HALVES) - 1
    u0, u1 = a + (0.3 if free0 else 0), b - (0.3 if free1 else 0)
    for s in (-1, 1):
        H.slab([(a, v0), (b, v0), (b, v0 + s * EAVE), (a, v0 + s * EAVE)], lambda u, v: RIDGE - K * abs(v - v0), T, inner=(0,))
    view(half, u0, u1)
    parking(half, u0, u1)
    for e, u in ((-1, u0), (1, u1)): end_wall(H.side((u, v0 + e * WALL), (u, v0 - e * WALL)), RIDGE, WALL)
    if low0: lower(half, -1, u0)
    if low1: lower(half, 1, u1)
def sign_and_fence():
    ring = [(2080.7, -1292.5), (2075.2, -1290), (2072.2, -1286), (2069.7, -1278), (2068.2, -1273.5), (2070.7, -1269),
            (2076.7, -1266.5), (2085.2, -1265.5), (2087.7, -1269), (2088.5, -1276), (2087.9, -1284), (2085.2, -1290.5)]
    at = lambda x, z: turned(x, z, 0)(0, 0)
    for p, q in zip(ring, ring[1:] + ring[:1]):
        a, b = at(*p), at(*q)
        za, zb = ground(*a), ground(*b)
        for (c, zc), (d, zd) in (((a, za), (b, zb)), ((b, zb), (a, za))):
            quad((*c, zc - 0.5), (*d, zd - 0.5), (*d, zd + 1.5), (*c, zc + 1.5), 'fence')
    sd = Side(at(2067.6, -1267.6), at(2070.4, -1265.0))
    if sd.n.x > 0: sd = sd.flip()
    z = min(ground(*sd.at(s)) for s in (0, sd.L)) + 0.3
    for s in (0.1, sd.L - 0.1): post(sd.at(s), z - 0.9, z + 1.85, sd.t, 0.24, 'white')
    box(sd, 0.1, sd.L - 0.1, -0.08, 0.08, z, z + 1.65, 'white')
    face(sd, 0.45, sd.L - 0.45, z + 0.3, z + 1.45, 'sign', 0.1)
    text(sd, sd.L / 2, 0.12, z + 0.86, 'NORTHWOOD', 0.4, 'blue', res=1)
    text(sd, sd.L / 2, 0.12, z + 0.46, 'MANOR', 0.27, 'blue', res=1)


def shed():
    S = House(2173, -1354.1, 40)
    g, r, hw, hl = up(90.95), 94.75, 2.3, 2.9
    for s in (-1, 1):
        S.slab([(-hl - 0.3, 0), (hl + 0.3, 0), (hl + 0.3, s * 2.65), (-hl - 0.3, s * 2.65)], lambda u, v: r - K * abs(v), 0.16, inner=(0,))
        sd = S.side((-s * hl, s * hw), (s * hl, s * hw))
        panel(sd, 0, sd.L, [(r - K * hw - 0.16, 'lap')])
        w = S.side((s * hl, s * hw), (s * hl, -s * hw))
        panel(w, 0, w.L, [(r - K * hw - 0.16, 'lap')])
        peak(w, 0, w.L, r - K * hw - 0.16, K * hw, 'lap')
        if s > 0: door(w, w.L / 2 - 0.9, w.L / 2 + 0.9, ground(*w.at(w.L / 2, 0.3)), 2.1)


if LETTER == 'A': sign_and_fence()
if LETTER == 'E':
    shed()
    sd, at = faced(HALVES[0][0] + LOT * WALL, LOT, -5.95, 9.0)
    door(sd, at(8.0) - 0.45, at(8.0) + 0.45, up(GROUND) + 0.03, 2.05)
finish('northwood_manor_' + LETTER.lower(), MATS, __file__, high=4.0, floor=0.0)
