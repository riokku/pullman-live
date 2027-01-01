# Builds Buildings A, B, C and D and the office of The Flats at Terre View, 1880 Northeast Terre View Drive, for Pullman Live (decision 0342).
#
# Photos on the complex's own site show them: three floors in grey-green boards with white windows and white roof edges,
# charcoal shingles, and balconies fronted in ribbed steel with a black rail over it. Each has one colour of its own on
# the upright boards by its stairs, and its letter: A blue (with brick red bays), B sand, C brown, D red. The roofs are single slopes that
# pass each other at a step. C and D are one plan turned round: a wide half with three flats and a narrow half with two,
# a floor lower or higher on the hill. Floor plans on the same site give the walls, stairs and balconies; the 2024 lidar
# survey gives every roof, its step and the ground.
# The office, with its exercise rooms, follows the complex's own drawing of it, set to the lidar's roofs.
# Estimates: the back (north) windows of A and B, A's west and east windows and outer balconies, and D's north and east sides,
# which follow C's; the office's north and west windows, and its colours, which only the drawing shows.
#
# usage: python -I flats_terre_view.py <ground.json> <out.blend> <out.glb> <a|b|c|d|office>
#   ground.json from node tools/landmark-footprint.mjs "Building A" --at 1362.3,-1513.83 --grid 2 --margin 8 --around
#   (B 1389.7,-1551.35; C 1368.1,-1562.05; D 1386.35,-1573.48; "Office" 1368.7,-1480.75)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/flats_building_<letter>.glb (or flats_office.glb)
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

LETTER = sys.argv[-1].split('_')[-1].lower()
ACCENT = {'a': rgb(118, 148, 184), 'b': rgb(202, 172, 122), 'c': rgb(142, 118, 104), 'd': rgb(166, 72, 60), 'office': rgb(128, 54, 66)}[LETTER]
MATS = {
    'lap': ('siding', rgb(168, 178, 164)),
    'inside': ('siding', rgb(136, 146, 134)),
    'accent': ('trim', ACCENT),
    'joint': ('trim', tuple(c * 0.72 for c in ACCENT[:3])),
    'red': ('trim', rgb(166, 72, 60)),
    'steel': ('iron', rgb(206, 212, 214)),
    'steel2': ('iron', rgb(164, 172, 176)),
    'white': ('trim', rgb(250, 248, 242)),
    'roof': ('shingle', rgb(88, 92, 96)),
    'fascia': ('trim', rgb(244, 242, 234)),
    'under': ('trim', rgb(190, 184, 170)),
    'brown': ('siding', rgb(128, 108, 92)),
    'cream': ('siding', rgb(222, 218, 202)),
    'rock': ('stone', rgb(222, 200, 160)),
    'timber': ('wood', rgb(214, 162, 100)),
    'deck': ('stone', rgb(188, 184, 174)),
    'step': ('stone', rgb(200, 196, 186)),
    'stringer': ('trim', rgb(178, 184, 172)),
    'block': ('stone', rgb(176, 172, 164)),
    'rail': ('iron', rgb(48, 50, 54)),
    'dark': ('trim', rgb(60, 64, 62)),
    'door': ('trim', rgb(246, 244, 238)),
    'light': ('lamp', rgb(255, 232, 186)),
    'glass': ('glass', rgb(96, 128, 138)),
    'glass_dark': ('glass', rgb(52, 70, 80)),
}
FLOOR, CEIL = 2.75, 2.42


def dry(z, *spots):
    """A ground floor, lifted clear of the hill where the map's ground is higher than the survey's."""
    return max([z] + [ground(*p) + 0.06 for p in spots])


def floors(f):
    return [f, f + FLOOR, f + 2 * FLOOR]


def raked(sd, s0, s1, h, mat='lap', holes=(), out=0.0, z0=None, t=0.3):
    """A wall up to the underside of a sloping roof."""
    a, b = (h(*H.uv(*sd.at(s))) - t for s in (s0, s1))
    lo = min(a, b)
    panel(sd, s0, s1, [(lo, mat)], holes, z0=z0, out=out)
    if abs(a - b) > 0.02:
        P, Q = sd.at(s0, out), sd.at(s1, out)
        poly([(*P, up(lo)), (*Q, up(lo)), (*Q, up(b))] if b > a else [(*P, up(lo)), (*Q, up(lo)), (*P, up(a))], mat)


def boards(sd, s0, s1, z0, z1, every, out=0.012, skip=()):
    """The joints between upright boards."""
    n = max(1, round((s1 - s0) / every))
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        if not any(a < s < b for a, b in skip): face(sd, s - 0.025, s + 0.025, z0, z1, 'joint', out)


def front(sd, s0, s1, z, metal='steel', out=0.0):
    """A balcony's front: a ribbed sheet from the floor's edge up, and a black rail over it."""
    face(sd, s0, s1, z - 0.32, z - 0.2, 'white', out + 0.02)
    face(sd, s0, s1, z - 0.2, z + 0.78, metal, out + 0.02)
    face(sd.flip(), sd.L - s1, sd.L - s0, z, z + 0.78, 'steel2', -out + 0.02)
    for a in range(1, max(2, round((s1 - s0) / 0.45))):
        s = s0 + (s1 - s0) * a / max(2, round((s1 - s0) / 0.45))
        face(sd, s - 0.03, s + 0.03, z - 0.2, z + 0.78, 'steel2', out + 0.032)
    for side, a, b, o in ((sd, s0, s1, out), (sd.flip(), sd.L - s1, sd.L - s0, -out)):
        face(side, a, b, z + 1.02, z + 1.09, 'rail', o + 0.02)
        for k in range(1, 4): face(side, a + (b - a) * k / 4 - 0.02, a + (b - a) * k / 4 + 0.02, z + 0.78, z + 1.02, 'rail', o + 0.02)


def facing(a, b, c, along, sign):
    """The wall along one axis of the frame at c, from a to b, its outside towards `sign`."""
    lo, hi = min(a, b), max(a, b)
    if along == 'u':
        return H.side((lo, c), (hi, c)) if sign > 0 else H.side((hi, c), (lo, c))
    return H.side((c, hi), (c, lo)) if sign > 0 else H.side((c, lo), (c, hi))


def column(cu, cv, su, sv, z0, z1, w=0.62, mat='steel'):
    """A square ribbed corner post, its outer corner at (cu, cv)."""
    for sd in (facing(cu, cu + su * w, cv, 'u', -sv), facing(cu, cu + su * w, cv + sv * w, 'u', sv),
               facing(cv, cv + sv * w, cu, 'v', -su), facing(cv, cv + sv * w, cu + su * w, 'v', su)):
        face(sd, 0, w, z0, z1, mat)
        for s in (0.2, 0.42): face(sd, s - 0.025, s + 0.025, z0, z1, 'steel2', 0.012)


def corner(cu, cv, su, sv, a, b, fs, h):
    """Balconies cut into a corner of the building on every floor, a patio at the bottom: `a` along u, `b` along v."""
    U, V = facing(cu, cu + su * a, cv, 'u', -sv), facing(cv, cv + sv * b, cu, 'v', -su)
    top = fs[2] + CEIL
    for sd in (U, V): raked(sd, 0, sd.L, h, z0=top)
    back, cheek = facing(cu, cu + su * a, cv + sv * b, 'u', -sv), facing(cv, cv + sv * b, cu + su * a, 'v', -su)
    z = dry(up(fs[0]), *(H(cu + su * a * i / 2, cv + sv * b * k / 2) for i in range(3) for k in range(3)))
    for sd in (back, cheek): face(sd, 0, sd.L, z, up(top), 'inside')
    ring = [tuple(H(*q)) for q in ((cu, cv), (cu + su * a, cv), (cu + su * a, cv + sv * b), (cu, cv + sv * b))]
    if su * sv > 0: ring.reverse()                     # so it runs anticlockwise on the map
    spread(ring, lambda x, y: z, 'deck')
    for sd in (U, V): face(sd, 0, sd.L, foot(sd), z, 'block')
    for f in fs[1:] + [top + 0.32]:
        k = len(FACES)
        spread(ring, lambda x, y: up(f) - 0.32, 'under')
        for g in FACES[k:]: g[0].reverse()
    near0 = (back.at(0) - H(cu, cv + sv * b)).length < 0.05    # the back wall starts at the outer end
    for f in fs:
        if f > fs[0]:
            spread(ring, lambda x, y: up(f), 'deck')
            front(U, 0, U.L, up(f)); front(V, 0, V.L, up(f))
        L = back.L
        patio_door(back, *((0.75, 2.35) if near0 else (L - 2.35, L - 0.75)), up(f) + 0.02, 2.0)
        m = cheek.L / 2
        door(cheek, m - 0.38, m + 0.38, up(f) + 0.02, 1.98)
    column(cu, cv, su, sv, up(fs[0]) - 0.6, up(top) + 0.02)


def landings(sd, s0, s1, h, fs, back, mat='accent', letter=None, low=0, ends=(None, None), stairs=True):
    """The upright coloured strip over the stairs, set `back` into the wall: an open landing on each upper floor from
    `low` up, and the way in underneath."""
    in_ = sd.part(s0, s1, -back)
    w = in_.L
    o0, o1 = w / 2 - min(0.9, w / 2 - 0.3), w / 2 + min(0.9, w / 2 - 0.3)
    base = fs[1] - 0.3
    holes = [(o0, o1, up(f) + 0.12, up(f) + 1.5) for f in fs[1 + low:]]
    raked(in_, 0, w, h, mat, holes, z0=fs[1 + low] - 0.3)
    top = min(h(*H.uv(*in_.at(s))) for s in (0, w)) - 0.3
    marks = [up(fs[1 + low]) - 0.3] + [z for q in holes for z in q[2:]] + [up(top)]
    for lo, hi in zip(marks[::2], marks[1::2]): boards(in_, 0, w, lo, hi, 0.45)
    for a, b, lo, hi in holes:
        recess(in_, a, b, lo, hi, 1.5, 'dark', floor='dark', ceiling='dark')
        bars(in_, a, b, up(0) + lo - up(0) - 0.05, 0.62, every=0.3, out=0.02)
    for s, e in ((0, ends[0]), (w, ends[1])):          # the sides of the cut, up to the roof
        z1 = e or top
        p, q = in_.at(s), in_.at(s, back)
        f = [(*p, up(base)), (*q, up(base)), (*q, up(z1)), (*p, up(z1))]
        poly(f if s else f[::-1], 'lap')
    if stairs:
        z, hi = dry(up(fs[0]), *(in_.at(s, o) for s in (0.1, w / 2, w - 0.1) for o in (back, 0, -1.5, -3))), up(fs[1 + low]) - 0.3
        recess(in_, 0, w, z, hi, 4.0, 'inside', floor='deck', ceiling='under', front=back)
        flight(in_, 0.25, w / 2 - 0.05, -0.9, -3.4, z, z + 2.0, steps=8)
        if low:                                        # the next floor's landing crosses the opening
            box(in_, 0, w, -2.0, back, up(fs[1]) - 0.3, up(fs[1]), 'stringer', skip='KLR')
    if letter:
        text(in_, w / 2, 0.06, up(fs[1]) + 2.1, letter, 0.95, 'rail', res=3)


def sign(sd, s, z, out=0.0):
    """The red board with the flats' numbers."""
    face(sd, s - 0.45, s + 0.45, z, z + 0.85, 'red', out + 0.04)


def porch(sd, s0, s1, out, z, drop, posts=(), base=None, k0=0.0):
    """A little roof over the way in, sloping away from the wall, on white posts that stand on coloured piers."""
    p, q, P, Q = sd.at(s0, k0), sd.at(s1, k0), sd.at(s0, out), sd.at(s1, out)
    quad((*P, z - drop), (*Q, z - drop), (*q, z), (*p, z), 'roof')
    quad((*P, z - drop - 0.22), (*Q, z - drop - 0.22), (*Q, z - drop), (*P, z - drop), 'fascia')
    quad((*p, z - 0.22), (*q, z - 0.22), (*Q, z - drop - 0.22), (*P, z - drop - 0.22), 'under')
    poly([(*p, z - 0.22), (*P, z - drop - 0.22), (*P, z - drop), (*p, z)], 'fascia')
    poly([(*Q, z - drop - 0.22), (*q, z - 0.22), (*q, z), (*Q, z - drop)], 'fascia')
    for s in posts:
        o = out - 0.45
        box(sd, s - 0.35, s + 0.35, o - 0.35, o + 0.35, base - 0.5, base + 1.75, 'accent', skip='B')
        box(sd, s - 0.1, s + 0.1, o - 0.1, o + 0.1, base + 1.75, z - drop - 0.1, 'white', skip='TB')
        for d in (-0.7, 0.7):
            beam((*sd.at(s + d * 0.1, o), z - drop - 0.95), (*sd.at(s + d, o), z - drop - 0.2), 0.11, 0.11, 'white')


def windows(sd, places, fs, out=0.0):
    """(middle, kind) on every floor: s(mall square), d(ouble) or w(ide)."""
    for s, kind, *only in places:
        for i, f in enumerate(fs):
            if only and i not in only[0]: continue
            w, h, sill = {'s': (0.8, 0.85, 1.25), 'd': (1.1, 1.35, 0.85), 'w': (1.6, 1.35, 0.85)}[kind]
            window(sd, s, f + sill, w, h, 1 if kind == 's' else 2, out=out)


def red_bay(sd, s0, s1, fs, up_to, out=0.5, z1=None):
    """A red bay standing out from the wall over some of the floors, with its own little roof."""
    lo = foot(sd) if up_to[0] == 0 else up(fs[up_to[0]]) - 0.25
    hi = z1 if z1 is not None else up(fs[up_to[-1]]) + 2.5
    box(sd, s0, s1, 0, out, lo, hi, 'red', skip='KTB')
    k = len(FACES)
    box(sd, s0, s1, 0, out, lo, lo + 0.01, 'under', skip='KTLRF')
    for a in range(1, 5): 
        s = s0 + (s1 - s0) * a / 5
        if abs(s - (s0 + s1) / 2) > 0.7: face(sd, s - 0.025, s + 0.025, lo, hi, 'dark', out + 0.012)
    windows(sd, [((s0 + s1) / 2, 'd', up_to)], fs, out)
    if z1 is None: porch(sd, s0 - 0.25, s1 + 0.25, out + 0.3, hi + 0.35, 0.25)


def building_a():
    """Long and low-roofed in the middle, with a tall wing sloping in from either end."""
    global H
    place(1362.3, -1513.83, 83.965)
    H = House(1342.5, -1521.3, 0)
    W, D, C, RIDGE = 37.0, 14.4, 18.5, 7.6
    fs = floors(84.05)
    wing = lambda u, v: 92.2 + 0.325 * (u if u < C else W - u)
    mid = lambda u, v: 95.0 - 0.44 * abs(v - RIDGE)
    H.slab([(9.2, 1.4), (W - 9.2, 1.4), (W - 9.2, RIDGE), (9.2, RIDGE)], mid, inner=(1, 2, 3))
    H.slab([(9.2, RIDGE), (W - 9.2, RIDGE), (W - 9.2, 14.1), (9.2, 14.1)], mid, inner=(0, 1, 3))
    N = facing(0, W, 1.9, 'u', -1)
    for m in (False, True):
        r = (lambda u: W - u) if m else (lambda u: u)
        sgn = 1 if m else -1
        H.slab([(r(-0.5), -0.5), (r(9.2), -0.5), (r(9.2), 15.3), (r(-0.5), 15.3)], wing)
        raked(facing(r(0), r(8.9), 0, 'u', -1), 0, 8.9, wing)
        end = facing(0, 12.5, r(0), 'v', sgn)
        raked(end, 0, 12.5, wing)
        windows(end, [(s if not m else 12.5 - s, k) for s, k in ((2.0, 'd'), (5.0, 's'), (6.8, 's'), (10.0, 'd'))], fs)
        north = facing(r(0), r(8.9), 0, 'u', -1)
        windows(north, [(2.2, 'd'), (6.6, 'd')], fs)
        corner(r(0), D, 1 if not m else -1, -1, 4.1, 1.9, fs, wing)
        # The bay beside the stairs, its red boards, and the tall wall the wing shows to the middle.
        bay = facing(r(4.1), r(7.9), D, 'u', 1)
        raked(bay, 0, bay.L, wing)
        if m:
            windows(bay, [(1.9, 'd', (2,))], fs)
            red_bay(bay, 0.7, 3.1, fs, (0, 1))
        else:
            windows(bay, [(1.9, 'd', (0,))], fs)
            red_bay(bay, 0.7, 3.1, fs, (1, 2), 0.35, up(wing(6, D)) - 0.35)
        raked(facing(12.0, D, r(7.9), 'v', -sgn), 0, D - 12.0, wing)
        step = facing(-0.0, D, r(8.9), 'v', -sgn)
        face(step, 0, step.L, up(91.5), up(wing(r(8.9), 0)) - 0.3, 'lap')
        # The stairs, open at the front, and the slanting roof over them on its pier.
        st = facing(r(7.9), r(10.5), 13.0, 'u', 1)
        roof_ = lambda u, v: mid(u, v)
        landings(st, 0, st.L, roof_, fs, 0.9, 'red' if m else 'lap', low=1, ends=(92.2, 92.2))
        rise = lambda u, v: 89.5 - 0.335 * ((W - u if m else u) - 6.3)
        H.slab([(r(6.5), 12.9), (r(12.9), 12.9), (r(12.9), 16.2), (r(6.5), 16.2)], rise, 0.25)
        for u, v in ((11.6, 15.7), (7.2, 15.7)):
            x = facing(r(u) - 0.1, r(u) + 0.1, v, 'u', 1)
            box(x, 0, 0.2, -0.1, 0.1, up(85.6), up(rise(r(u), v)) - 0.2, 'white', skip='TB')
            box(x, -0.25, 0.45, -0.9, 0.3, up(83.4), up(85.6), 'block', skip='B')
        # The flat between the stairs and the middle, under a dormer that slopes back to the stairs.
        fl = facing(r(10.5), r(13.6), 13.0, 'u', 1)
        dorm = lambda u, v: 93.6 + 0.26 * ((W - u if m else u) - 9.6)
        raked(fl, 0, fl.L, dorm)
        windows(fl, [(1.55, 'd')], fs)
        sign(fl, 2.5 if m else 0.6, up(fs[0]) + 2.5)
        back = lambda u: RIDGE + (95.0 - dorm(u, 0)) / 0.44
        H.slab([(r(9.6), back(r(9.6))), (r(14.5), back(r(14.5))), (r(14.5), 13.45), (r(9.6), 13.45)], dorm, 0.26)
        side = H(r(14.1), 13.0), H(r(14.1), back(r(14.1)))
        tri = [(*side[0], up(mid(0, 13.0)) - 0.1), (*side[1], up(95.0)) , (*side[0], up(dorm(r(14.1), 0)) - 0.2)]
        tri[1] = (*side[1], up(dorm(r(14.1), 0)) - 0.25)
        poly(tri if not m else tri[::-1], 'lap')
    raked(N, 8.9, W - 8.9, mid)
    windows(N, [(s, 'd' if i % 2 else 's') for i, s in enumerate((11.0, 13.6, 16.4, 20.6, 23.4, 26.0))], fs)
    # The middle: blue balconies either side of a blue wall with the letter.
    F = facing(13.6, 23.2, 13.5, 'u', 1)
    top = fs[2] + CEIL
    face(F, 0, F.L, up(top), up(mid(0, 13.5)) - 0.25, 'lap')
    col = (3.75, 5.85)
    face(F, *col, foot(F), up(top), 'accent', 0.06)
    boards(F, *col, up(fs[0]), up(top), 0.42, 0.075)
    for a, b in ((0, col[0]), (col[1], F.L)):
        for i, f in enumerate(fs):
            bk = recess(F, a, b, up(f), up(f) + CEIL, 1.5, 'inside', ceiling='under')
            patio_door(bk, 1.2, 2.8, up(f) + 0.02, 2.0)
            if i:
                face(F, a, b, up(f) - 0.33, up(f), 'white', 0.02)
                front(F, a, b, up(f), 'accent')
    text(F, 4.8, 0.13, up(fs[1]) + 1.15, 'A', 1.15, 'rail', res=3)
    door(F, 4.3, 5.3, up(fs[0]), 2.05, out=0.07)
    porch(F, 3.5, 6.1, 0.9, up(fs[0]) + 2.75, 0.35)
    finish('flats_building_a', MATS, __file__, high=10.0, floor=0.0)


def stairs_front(sd, L, h, fs, letter, back, strip, ends, roof_z=3.15):
    """The narrow end with the stairs in the middle: balconies at both corners, a window beside each, the coloured strip."""
    a, b = strip
    raked(sd, 3.05, a, h); raked(sd, b, L - 3.05, h)
    windows(sd, [((3.05 + a) / 2 + 0.5, 'd'), ((b + L - 3.05) / 2 - 0.5, 'd')], fs)
    landings(sd, a, b, h, fs, back, letter=letter, ends=ends)
    porch(sd, a - 1.7, b + 1.7, 1.3, up(fs[0]) + roof_z, 0.55, posts=(a - 0.75, b + 0.75), base=up(fs[0]), k0=-0.05)
    face(sd, a, b, up(fs[1]) - 0.3, up(fs[0]) + roof_z + 0.1, 'accent', -back + 0.02)


def building_b():
    """Two slopes that pass each other over the stairs, facing the parking."""
    global H
    place(1389.7, -1551.35, 86.338)
    H = House(1380.1, -1555.9, 0)
    W, D, X = 17.4, 10.0, 6.9
    fs = floors(86.1)
    west = lambda u, v: 94.38 + 0.338 * u
    east = lambda u, v: 97.8 - 0.325 * (u - X)
    H.slab([(-0.5, -0.5), (7.6, -0.5), (7.6, D + 0.5), (-0.5, D + 0.5)], west)
    H.slab([(X, -0.5), (W + 0.5, -0.5), (W + 0.5, D + 0.5), (9.95, D + 0.5), (9.95, 9.1), (X, 9.1)], east)
    st = facing(-0.5, 9.1, X + 0.25, 'v', -1)
    face(st, 0.3, st.L - 0.2, up(96.4), up(97.5), 'lap')
    S = facing(0, W, D, 'u', 1)
    h = lambda u, v: west(u, v) if u < 7.55 else east(u, v)
    strip = (7.5, 10.1)
    a, b = strip
    raked(S, 3.05, a, west); raked(S, b, W - 3.05, east)
    windows(S, [(5.8, 'd'), (11.85, 'd')], fs)
    landings(S, a + 0.01, b, east, fs, 1.1, letter='B', ends=(96.5, 96.5))
    porch(S, a - 1.7, b + 1.7, 1.3, up(fs[0]) + 3.2, 0.55, posts=(a - 0.75, b + 0.75), base=up(fs[0]), k0=-0.05)
    face(S, a, b, up(fs[1]) - 0.3, up(fs[0]) + 3.3, 'accent', -1.08)
    for cu, su, k in ((0, 1, west), (W, -1, east)): corner(cu, D, su, -1, 3.05, 2.0, fs, k)
    for u, sgn, k in ((0, -1, west), (W, 1, east)):
        sd = facing(0, D - 2.0, u, 'v', sgn)
        raked(sd, 0, sd.L, k)
        windows(sd, [(s if sgn < 0 else sd.L - s, q) for s, q in ((2.4, 'w'), (5.0, 's'), (6.7, 's'))], fs)
    N = facing(0, W, 0, 'u', -1)
    raked(N, 0, W - X, east); raked(N, W - X, W, west)
    windows(N, [(3.2, 'd', (1, 2)), (W - 3.2, 'd', (1, 2)), (8.7, 's', (1, 2))], fs)
    finish('flats_building_b', MATS, __file__, high=10.0, floor=0.0)


def pair(spot, origin, degrees, small, big, step, low, high, depth, strip, letter, tall):
    """C and D: a narrow half (v from 0) with the stairs at its end, a wide half behind (to `depth`), a way in where they
    meet. `low` and `high` are the ground floors of the narrow and the wide half."""
    global H
    place(*spot)
    H = House(*origin, degrees)
    W, S, E, j = 16.6, 10.2, 18.1, -0.65
    fl, fh = floors(low), floors(high)
    H.slab([(-0.45, -0.5), (W + 0.45, -0.5), (W + 0.45, step), (-0.45, step)], small)
    H.slab([(j - 0.3, step), (W + 0.5, step), (W + 0.5, strip[1]), (E + 0.5, strip[1]), (E + 0.5, depth + 0.5), (j + 0.25, depth + 0.5), (j + 0.25, 15.2), (j - 0.3, 15.2)], big)
    # The wall between the two roofs, in the building's own colour.
    c = facing(0, W, step - 0.45 if tall == 'small' else step + 0.4, 'u', 1 if tall == 'small' else -1)
    lo, hi = sorted((small(0, step), big(0, step)))
    face(c, -0.1, W + 0.1, up(lo) - 0.3, up(hi) - 0.25, 'accent')
    boards(c, 0, W, up(lo), up(hi) - 0.25, 1.1)
    # The narrow half's end, with the stairs.
    N = facing(0, W, 0, 'u', -1)
    a, b = 7.0, 9.6
    stairs_front(N, W, small, fl, None, 1.2, (a, b), (None, None))
    for cu, su in ((0, 1), (W, -1)): corner(cu, 0, su, 1, 3.05, 2.0, fl, small)
    w = facing(2.0, S, 0, 'v', -1)
    raked(w, 0, w.L, small)
    windows(w, [(1.3, 's'), (2.7, 's'), (6.0, 'd')], fl)
    e = facing(2.0, strip[0], W, 'v', 1)
    raked(e, 0, e.L, small)
    windows(e, [(e.L - 1.3, 's'), (e.L - 2.7, 's'), (1.6, 'w')], fl)
    # The way in at the side: the coloured strip, the steel columns and the roof they carry.
    P = facing(strip[0], strip[1], W, 'v', 1)
    m = P.L
    ht = lambda u, v: min(small(u, step), big(u, step))
    landings(P, 0, m, ht, fh, 0.0, low=1)
    box(P, 0, m, 0, 1.45, up(fh[0]) - 1.0, up(fh[0]), 'deck', skip='KB')
    box(P, 0.5, m - 0.5, 0.0, 1.3, up(fh[1]) - 0.3, up(fh[1]), 'stringer', skip='K')
    f = P.part(0.55, m - 0.55, 1.3)
    front(f, 0, f.L, up(fh[1]))
    for q in (strip[0] + 0.1, strip[1] - 0.7): column(E - 0.05, q, -1, 1, up(fh[0]) - 0.5, up(fh[1]) + 2.45)
    porch(P, -0.6, m + 0.7, 2.0, up(fh[0]) + 5.75, 0.6)
    bars(P.part(0, m, 1.45), m * 0.45, m, up(fh[0]), every=0.3)
    # The wide half: the side by the way in, with the letter.
    r = facing(strip[1], depth, E, 'v', 1)
    raked(r, 0, r.L, big)
    windows(r, [(r.L - 1.3, 'd'), (r.L - 5.6, 's'), (r.L - 7.4, 's')], fh)
    text(r, r.L - 4.6, 0.05, up(fh[1]) + 0.55, letter, 1.1, 'rail', res=3)
    sign(r, r.L - 1.3, up(fh[0]) + 2.45)
    poly_ = facing(W, E, strip[1], 'u', -1)
    raked(poly_, 0, poly_.L, big, z0=fh[0] - 1)
    # Its other side: the coloured strip stands out, then balconies set into the wall, then the corner.
    l = facing(S, 14.9, j, 'v', -1)
    raked(l, 0, l.L, big, 'accent')
    boards(l, 0, l.L, up(fh[0]), up(big(0, 14.9)) - 0.35, 1.55, skip=[(2.0, 3.6)])
    windows(l, [(2.8, 'd')], fh)
    for v, sg in ((S, -1), (14.9, 1)):
        q = facing(j, 0, v, 'u', sg)
        raked(q, 0, q.L, big, 'accent')
    x = facing(14.9, depth, 0, 'v', -1)
    d0, d1 = 0.15, 3.1
    raked(x, 0, x.L, big, holes=[(d0, d1, up(f), up(f) + CEIL) for f in fh])
    for i, f in enumerate(fh):
        bk = recess(x, d0, d1, up(f), up(f) + CEIL, 1.8, 'inside')
        patio_door(bk, 1.25, 2.8, up(f) + 0.02, 2.0)
        door(bk, 0.2, 0.95, up(f) + 0.02, 1.98)
        if i:
            o = x.part(d0, d1, 0.35)
            box(x, d0, d1, 0, 0.35, up(f) - 0.3, up(f), 'stringer', skip='K')
            front(o, 0, o.L, up(f))
            for s, t in ((d0, 1), (d1, 0)):
                y = Side(x.at(s, 0), x.at(s, 0.35)) if t else Side(x.at(s, 0.35), x.at(s, 0))
                face(y, 0, y.L, up(f), up(f) + 0.78, 'steel')
    windows(x, [(4.7, 'w')], fh)
    steel = (x.L - 1.5, x.L)
    face(x, *steel, foot(x), up(big(0, depth)) - 0.3, 'steel', 0.03)
    for k in range(1, 6): face(x, x.L - 1.5 + k * 0.25 - 0.03, x.L - 1.5 + k * 0.25 + 0.03, up(high) - 1, up(big(0, depth)) - 0.3, 'steel2', 0.042)
    # The far end: steel round the corner, a red bay under its own roof, balconies and windows.
    y = facing(0, E, depth, 'u', 1)
    raked(y, 0, E, big, holes=[(10.6, 14.0, up(f), up(f) + CEIL) for f in fh])
    face(y, 0, 1.5, foot(y), up(big(0, depth)) - 0.3, 'steel', 0.03)
    for k in range(1, 6): face(y, k * 0.25 - 0.03, k * 0.25 + 0.03, up(high) - 1, up(big(0, depth)) - 0.3, 'steel2', 0.042)
    windows(y, [(2.7, 's'), (4.9, 'd'), (8.5, 'd', (2,)), (16.0, 'w')], fh)
    red_bay(y, 7.0, 10.0, fh, (0, 1))
    for i, f in enumerate(fh):
        bk = recess(y, 10.6, 14.0, up(f), up(f) + CEIL, 1.7, 'inside')
        patio_door(bk, 1.5, 3.1, up(f) + 0.02, 2.0)
        door(bk, 0.25, 1.0, up(f) + 0.02, 1.98)
        if i: front(y, 10.6, 14.0, up(f))
    finish('flats_building_' + letter.lower(), MATS, __file__, high=11.0, floor=0.0)


def office():
    """The office and exercise rooms: a brown wing whose roof climbs east, a cream one across its end, a glazed maroon
    stair, and a porch round the corner to a tall stone sign."""
    global H
    place(1368.7, -1480.75, 81.534)
    H = House(1352.0, -1496.0, 0)
    F0, F1 = 83.2, 86.3
    west = lambda u, v: 89.05 + 0.345 * (u - 7.5)
    mid = lambda u, v: 90.85 - 0.33 * (u - 16)
    gable = lambda u, v: 91.1 - 0.35 * abs(v - 8.6)
    low = lambda u, v: 86.4 + 0.35 * (v - 2.3)
    stair = lambda u, v: 89.4 + 0.32 * (v - 11.3)
    porch_ = lambda u, v: min(88.2 - 0.36 * (u - 21.3), 87.0 - 0.36 * (v - 20.3))
    H.slab([(7.5, 7.1), (16.1, 7.1), (16.1, 20.6), (7.5, 20.6)], west)
    H.slab([(16.0, 8.6), (21.1, 8.6), (21.1, 20.1), (16.0, 20.1)], mid, inner=(3,))
    H.slab([(12.0, 2.0), (27.1, 2.0), (27.1, 8.6), (12.0, 8.6)], gable, inner=(2,))
    H.slab([(16.0, 8.6), (27.1, 8.6), (27.1, 9.0), (24.0, 11.0), (24.0, 15.1), (16.0, 15.1)], gable, inner=(0,))
    H.slab([(4.2, 2.0), (12.0, 2.0), (12.0, 7.7), (4.2, 7.7)], low, inner=(1, 2))
    H.slab([(23.5, 11.0), (27.3, 11.0), (27.3, 15.4), (23.5, 15.4)], stair)
    # The porch roof, hipped at the corner.
    hip = (21.3 + (88.2 - 87.0) / 0.36, 20.3)
    corner_ = (27.2, hip[1] + 27.2 - hip[0])
    H.slab([(20.6, 15.1), (27.2, 15.1), corner_, hip, (20.6, 20.3)], lambda u, v: min(88.2 - 0.36 * (u - 21.3), 88.4), 0.24, inner=(0, 2, 3, 4))
    H.slab([(7.5, 20.0), (hip[0], 20.0), corner_, (7.5, corner_[1])], lambda u, v: 87.0 - 0.36 * (v - 20.3), 0.24, inner=(0, 1))
    # Walls. The brown wing, with its maroon corner over the porch.
    S = facing(8.0, 15.6, 20.0, 'u', 1)
    raked(S, 0, 4.6, west, 'brown'); raked(S, 4.6, S.L, west, 'accent', out=0.05)
    for s in (0.9, 2.2, 3.5): window(S, s, F1 + 1.2, 0.6, 0.8, 1)
    for s in (5.4, 6.8): window(S, s, F1 + 0.9, 0.95, 1.25, 2, out=0.05)
    face(S, 0, S.L, up(F0), up(86.9), 'cream', 0.07)
    for s in (1.5, 4.0): window(S, s, F0 + 0.7, 1.2, 1.5, 2, out=0.07)
    patio_door(S, 5.5, 7.3, up(F0), 2.15, out=0.08)
    w = facing(7.6, 20.0, 8.0, 'v', -1)
    raked(w, 0, w.L, west, 'brown')
    windows(w, [(2.5, 'd'), (6.2, 'd'), (9.9, 'd')], [F0, F1])
    face(facing(7.1, 20.5, 15.8, 'v', 1), 0, 13.4, up(89.2), up(91.6), 'brown')
    n = facing(8.0, 15.6, 7.6, 'u', -1)
    raked(n, 0, n.L, west, 'brown', z0=86)
    m = facing(15.6, 20.6, 19.5, 'u', 1)
    raked(m, 0, m.L, mid, 'cream')
    windows(m, [(2.5, 'd')], [F0, F1])
    e = facing(14.6, 19.5, 20.6, 'v', 1)
    raked(e, 0, e.L, mid, 'cream')
    for s in (1.0, 3.6): window(e, s, F0 + 1.1, 0.8, 0.9, 1)
    # The cream wing across the north end, grey-brown below on the street side.
    N = facing(12.0, 26.6, 2.6, 'u', -1)
    raked(N, 0, N.L, gable, 'cream')
    windows(N, [(2.0, 'd'), (5.6, 'd'), (9.2, 'd'), (12.6, 'd')], [F0, F1])
    E_ = facing(2.6, 9.0, 26.6, 'v', 1)
    raked(E_, 0, 0.4, gable, 'cream'); raked(E_, 0.4, E_.L, gable, 'cream')
    face(E_, 0, E_.L, up(82.2), up(86.2), 'brown', 0.05)
    window(E_, 3.0, F1 + 0.6, 1.0, 1.5, 2); window(E_, 3.0, F0 + 0.8, 1.9, 1.5, 3, out=0.05)
    raked(facing(2.6, 7.7, 12.0, 'v', -1), 0, 5.1, gable, 'cream', z0=86)
    face(facing(24.0, 26.6, 9.0, 'u', 1), 0, 2.6, up(87.3), up(90.6), 'cream')
    nw = facing(4.7, 12.0, 2.6, 'u', -1)
    raked(nw, 0, nw.L, low, 'brown'); windows(nw, [(2.0, 'd'), (5.2, 'd')], [F0])
    ww = facing(2.6, 7.6, 4.7, 'v', -1)
    raked(ww, 0, ww.L, low, 'brown')
    sw = facing(4.7, 8.0, 7.6, 'u', 1)
    raked(sw, 0, sw.L, low, 'brown'); door(sw, 1.2, 2.15, up(F0))
    # The low dark bay and the stone pier beside the stairs.
    b = facing(9.0, 11.6, 26.8, 'v', 1)
    panel(b, 0, b.L, [(87.4, 'brown')]); window(b, 1.1, F0 + 0.6, 1.0, 2.9, 2)
    H.slab([(24.0, 9.0), (27.0, 9.0), (27.0, 11.7), (24.0, 11.7)], lambda u, v: 87.55, 0.2, inner=(0, 3))
    box(b, 2.0, 2.7, -0.3, 0.4, foot(b), up(88.4), 'rock', skip='B')
    # The glazed stairs.
    for a_, z_ in ((facing(11.7, 15.0, 26.8, 'v', 1), 0), (facing(24.0, 26.8, 15.0, 'u', 1), 1)):
        raked(a_, 0, a_.L, stair, 'accent')
        window(a_, a_.L / 2, 86.9, a_.L - 1.1, 2.1, 3, cross=True)
        if z_: door(a_, 0.9, 1.9, up(F0), 2.1, 'glass')
        else: window(a_, a_.L / 2, F0 + 0.35, a_.L - 1.1, 2.6, 3, cross=True)
    raked(facing(11.7, 15.0, 24.0, 'v', -1), 0, 3.3, stair, 'accent', z0=88)
    # The porch: its floor, stone piers, timber beams and low wall, and the terrace on its retaining wall.
    z = dry(up(F0), *(H(u, v) for u in (9, 14, 19, 24) for v in (20.5, 22.5)))
    quad(*((*H(*q), z) for q in ((3.5, 23.3), (26.9, 23.3), (26.9, 15.0), (3.5, 15.0))), 'deck')
    R_ = facing(3.5, 26.9, 23.3, 'u', 1)
    panel(R_, 0, R_.L, [(83.1, 'rock')]); face(R_, 0, R_.L, up(83.1), z, 'deck')
    bars(R_, 0, 19.0, z, every=0.55, out=-0.05, both=False)
    for u in (8.4, 12.4, 16.4, 20.4):
        p = facing(u, u + 0.6, 22.9, 'u', 1)
        box(p, 0, 0.6, -0.6, 0, z, up(86.05), 'rock', skip='TB')
    box(facing(7.6, 23.4, 22.8, 'u', 1), 0, 15.8, -0.25, 0, up(85.85), up(86.1), 'timber', skip='K')
    q = facing(15.2, 20.6, 26.6, 'v', 1)
    for s in (0.7, 4.0): box(q, s, s + 0.65, -0.65, 0, up(82.4), up(86.1), 'rock', skip='TB')
    box(q, 0.0, q.L, -0.3, 0, up(82.4), up(84.1), 'rock', skip='B')
    box(q, 0, q.L, -0.25, 0.05, up(85.9), up(86.2), 'timber', skip='K')
    # The stone sign.
    z0, z1 = up(80.6), lambda u: up(89.95 - 0.3 * (u - 23.5) - 0.24)
    for s_, flip in ((23.9, True), (26.9, False)):
        pts = [(*H(s_, 23.0), z0), (*H(s_, 20.0), z0), (*H(s_, 21.3), z1(s_)), (*H(s_, 23.0), z1(s_))]
        poly(pts[::-1] if flip else pts, 'rock')
    quad((*H(23.9, 23.0), z0), (*H(26.9, 23.0), z0), (*H(26.9, 23.0), z1(26.9)), (*H(23.9, 23.0), z1(23.9)), 'rock')
    quad((*H(26.9, 20.0), z0), (*H(23.9, 20.0), z0), (*H(23.9, 21.3), z1(23.9)), (*H(26.9, 21.3), z1(26.9)), 'rock')
    H.slab([(23.2, 20.5), (27.4, 20.5), (27.4, 23.6), (23.2, 23.6)], lambda u, v: 89.95 - 0.3 * (u - 23.5), 0.26)
    sg = facing(23.9, 26.9, 23.0, 'u', 1)
    text(sg, 1.5, 0.06, up(88.0), 'THE', 0.5, 'rail', res=2); text(sg, 1.5, 0.06, up(87.25), 'FLATS', 0.5, 'rail', res=2)
    for v in (21.0, 21.9): beam((*H(23.9, v), up(87.2)), (*H(23.3, v), up(89.6)), 0.16, 0.16, 'timber')
    finish('flats_office', MATS, __file__, high=8.0, floor=0.0)


if LETTER == 'office': office()
if LETTER == 'a': building_a()
if LETTER == 'b': building_b()
if LETTER == 'c':
    pair((1368.1, -1562.05, 88.174), (1355.4, -1573.5), 0, lambda u, v: 100.67 + 0.343 * v, lambda u, v: 102.05 - 0.339 * (v - 11.3),
         11.05, 92.7, 90.0, 22.5, (9.0, 12.4), 'C', 'small')
if LETTER == 'd':
    pair((1386.35, -1573.48, 88.513), (1396.6, -1562.5), 180, lambda u, v: 97.65 + 0.335 * v, lambda u, v: 104.35 - 0.32 * (v - 9.4),
         9.5, 89.5, 92.0, 22.9, (9.6, 13.4), 'D', 'big')
