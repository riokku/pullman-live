# Willow Place, 1125 NE Valley Road (decision 0367): the six white apartment buildings round its one lot and lane.
#   blender -b --python-exit-code 1 -P willow_place.py -- <ground.json> <out.blend> <out.glb> <KEY>
# Photos (its page on WSU's off-campus housing site; one more on Rentable): white lapped boards, white trim and sliding
#   windows, grey shingles, plain gables with a round vent. Towards the lot each building has open landings and stairs behind
#   boarded walls capped in dusty red, with slant-cornered openings; posts red on that side, white elsewhere; some balconies
#   have railings of level black bars; bare concrete at the foot. At the entrance, a grey sign between white posts.
# UPPER: the two stepping up the hill at the lane's end, seen from the lane looking east. LOWER: across the lane, with three
#   gables towards it. Aerial view and lidar: every ridge, eave, gable and step.
# Guessed: the sides away from the lot (rows of the same windows), and FRONT, GATE and END beyond their shapes.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import downs_kit as dk
from downs_kit import *

KEY = sys.argv[-1]
MATS = {
    'wall': ('siding', rgb(252, 250, 246)), 'panel': ('siding', rgb(252, 250, 246)), 'white': ('trim', rgb(255, 253, 248)),
    'roof': ('shingle', rgb(158, 162, 160)), 'under': ('trim', rgb(206, 208, 216)), 'louvre': ('trim', rgb(206, 206, 204)),
    'red': ('trim', rgb(166, 72, 78)), 'rail': ('iron', rgb(58, 56, 60)), 'deck': ('wood', rgb(198, 184, 164)),
    'shade': ('siding', rgb(206, 208, 212)), 'concrete': ('trim', rgb(188, 184, 176)), 'door': ('trim', rgb(238, 232, 220)),
    'sign': ('trim', rgb(150, 162, 176)), 'letter': ('trim', rgb(252, 250, 246)), 'fence': ('wood', rgb(150, 104, 74)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
S, T_ = 2.7, dk.T
dk.K, dk.GK = 0.4, 0.5
LOOK.update(concrete='concrete')


def top_at(F, v, zr, vr, k):
    return zr - k * abs(v - vr) - T_


def storeys(top, low):
    """The floors of a wall, from the top one down to the ground."""
    z, out = top - 2.45, []
    while z + 1.3 > low:
        out.append(z)
        z -= S
    return out


def wall_to(sd, top, windows, w=1.5):
    """A boarded wall, bare concrete at its foot, with a column of windows at each share of its length."""
    fl = storeys(top, outside(sd))
    LOOK['ground'] = fl[-1]
    plain(sd, [(top, 'wall')])
    LOOK['ground'] = None
    for z in fl:
        for m in windows:
            if z + 0.7 > outside(sd, sd.L * m):
                window(sd, sd.L * m, z, w, 1.2, sill=0.95)
    return fl


def part(F, u0, u1, vn, vs, vr, zr, en, es, north=(), south=(), ends=(), lap=(1, 1)):
    """A stretch of building under one ridge along u: walls at vn and vs, the ridge at vr, its eaves at heights en and es."""
    a, b = u0 - 0.35 * lap[0], u1 + 0.35 * lap[1]
    o = 0.5
    for v, e, sg in ((vn - o, en, -1), (vs + o, es, 1)):
        way = F(0, sg) - F(0, 0)
        skyward([(*F(a, v), e), (*F(b, v), e), (*F(b, vr), zr), (*F(a, vr), zr)], 'roof')
        towards(way, [(*F(a, v), e - 0.24), (*F(b, v), e - 0.24), (*F(b, v), e), (*F(a, v), e)], 'white')
        skyward([(*F(a, v), e - 0.22), (*F(b, v), e - 0.22), (*F(b, v - sg * (o + 0.05)), e - 0.2), (*F(a, v - sg * (o + 0.05)), e - 0.2)], 'under')
        FACES[-1][0].reverse()
        for u, s in ((a, -1), (b, 1)):                                    # the gable boards
            towards(F(s, 0) - F(0, 0), [(*F(u, v), e - 0.26), (*F(u, vr), zr - 0.26), (*F(u, vr), zr), (*F(u, v), e)], 'white')
            skyward([(*F(u, v), e - 0.25), (*F(u, vr), zr - 0.25), (*F(u - s * 0.4, vr), zr - 0.25), (*F(u - s * 0.4, v), e - 0.25)], 'under')
            FACES[-1][0].reverse()
    if north is not None:
        wall_to(Side(F(u1, vn), F(u0, vn)), en - 0.1, north)
    if south is not None:
        wall_to(Side(F(u0, vs), F(u1, vs)), es - 0.1, south)
    kn, ks = (zr - en) / (vr - vn + o), (zr - es) / (vs + o - vr)
    for e, wins in ends:
        u = u0 if e < 0 else u1
        for p, q, k in ((vn, vr, kn), (vr, vs, ks)):
            lo = zr - k * (vr - vn if p == vn else vs - vr) - 0.24
            sd = Side(F(u, p), F(u, q)) if e < 0 else Side(F(u, q), F(u, p))
            wall_to(sd, lo, wins, 1.3)
            hi = sd.b if (q == vr) == (e < 0) else sd.a
            poly([(*sd.a, lo), (*sd.b, lo), (*hi, zr - 0.24)], 'wall')
        sd = Side(F(u, vr - 0.5), F(u, vr + 0.5)) if e < 0 else Side(F(u, vr + 0.5), F(u, vr - 0.5))
        round_vent(sd, 0.5, zr - 1.25)


def round_vent(sd, s, z, r=0.36):
    for q, m, o in ((r, 'white', 0.04), (r * 0.72, 'louvre', 0.06)):
        poly([(*sd.at(s + q * math.cos(k * math.pi / 5), o), z + q * math.sin(k * math.pi / 5)) for k in range(10)], m)


def bars_(sd, s0, s1, z, z1=None):
    """A railing of level black bars."""
    z1 = z if z1 is None else z1
    for h in (0.2, 0.4, 0.6, 0.8, 1.0):
        for s in (sd, sd.flip()):
            a, b, p, q = (s0, s1, z, z1) if s is sd else (sd.L - s1, sd.L - s0, z1, z)
            quad((*s.at(a, 0.01), p + h - 0.025), (*s.at(b, 0.01), q + h - 0.025), (*s.at(b, 0.01), q + h + 0.025), (*s.at(a, 0.01), p + h + 0.025), 'rail')
    n = max(1, round((s1 - s0) / 1.5))
    for k in range(n + 1):
        t = k / n
        s, h = s0 + (s1 - s0) * t, z + (z1 - z) * t
        tube(sd.at(s), 0.03, h, h + 1.03, 'rail', n=4, top=False)


def cut(sd, s0, s1, z0, z1, slant):
    """Finishes an opening in a boarded wall: its slanted corners filled in, a red edge round it, its depth in shade.
    slant: which corners are cut off, from tl, tr, bl, br."""
    c = min(0.42 * (s1 - s0), 0.6 * (z1 - z0), 0.95)
    d = c * 0.72
    pts = []
    for name, s, z, es, ez in (('bl', s0, z0, 1, 1), ('br', s1, z0, -1, 1), ('tr', s1, z1, -1, -1), ('tl', s0, z1, 1, -1)):
        if name in slant:
            p, q = (s + es * c, z), (s, z + ez * d)
            tri = [(*sd.at(x), y) for x, y in ((s, z), p, q)]
            for way, mat in ((sd.n, 'wall'), (-sd.n, 'shade')):
                towards(way, tri, mat)
            pts += [q, p] if name in ('bl', 'tr') else [p, q]
        else:
            pts.append((s, z))
    mid = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    for p, q in zip(pts, pts[1:] + pts[:1]):
        g = lambda r: (r[0] + (0.09 if r[0] > mid[0] else -0.09), r[1] + (0.09 if r[1] > mid[1] else -0.09))
        a, b = g(p), g(q)
        towards(sd.n, [(*sd.at(p[0], 0.025), p[1]), (*sd.at(q[0], 0.025), q[1]), (*sd.at(b[0], 0.025), b[1]), (*sd.at(a[0], 0.025), a[1])], 'red')


def landing(F, sg, c, hw, face_v, back_v, zs, floors, holes, post_mat='red', bars=(), steps=()):
    """An open landing in front of the flats: a boarded wall out at face_v with openings, floors behind it back to the
    doors at back_v, and posts up to zs. holes: (floor number, from, to, slants) in shares of its width; the top floor is
    open above its wall. bars: the floors whose wall is a railing of bars instead."""
    L = facing(F, sg)
    s0, s1 = c * sg - hw, c * sg + hw
    sd = Side(L(s0, face_v), L(s1, face_v))
    back = Side(L(s0, back_v), L(s1, back_v))
    w, deep = sd.L, face_v - back_v
    g = outside(sd)
    top = floors[0]
    low = floors[-1]
    face(back, 0, w, g - 0.5, zs, 'wall')
    rim = top if 0 in bars else top + 1.05
    cuts, shapes = [], []
    for i, a, b, sl in holes:
        z = floors[i]
        z0 = max(z + (1.0 if i < len(floors) - 1 or 'b' in ''.join(sl) else 0.05), outside(sd, w * a) + 0.05)
        z1 = z + 2.3
        if z1 - z0 > 0.7:
            cuts.append((w * a, w * b, z0, z1))
            shapes.append((w * a, w * b, z0, z1, sl))
    holed(sd, max(low - 0.1, g - 0.4), rim, cuts, 'wall', step=20, lifts=False)
    holed(sd.flip(), max(low - 0.1, g - 0.4), rim, [(w - b, w - a, p, q) for a, b, p, q in cuts], 'shade', step=20, lifts=False)
    if low - 0.1 > g - 0.4:
        face(sd, 0, w, g - 0.5, low - 0.1, 'concrete', 0.03)
    for s in shapes:
        cut(sd, *s)
    if 0 in bars:
        bars_(sd, 0.05, w - 0.05, top)
    else:
        box(sd, -0.04, w + 0.04, -0.1, 0.06, rim, rim + 0.08, 'red')
    for p, q in ((sd.at(0), sd.at(0, -deep)), (sd.at(w, -deep), sd.at(w))):
        ck = Side(q, p)
        for s in (ck, ck.flip()):
            face(s, 0, s.L, g - 0.4, rim, 'wall')
            face(s, 0, s.L, rim, rim + 0.08, 'red')
    for i, z in enumerate(floors):
        if z + 1.6 < g:
            continue
        h = max(z, g - 0.02)
        skyward([(*sd.at(0), h), (*sd.at(w), h), (*sd.at(w, -deep), h), (*sd.at(0, -deep), h)], 'deck')
        if i < len(floors) - 1:
            skyward([(*sd.at(0), z - 0.25), (*sd.at(w), z - 0.25), (*sd.at(w, -deep), z - 0.25), (*sd.at(0, -deep), z - 0.25)], 'under')
            FACES[-1][0].reverse()
        door(back, w * 0.3, h)
        window(back, w * 0.7, h, 1.4, 1.2, sill=0.9)
        face(back, w * 0.3 + 0.75, w * 0.3 + 0.9, h + 1.75, h + 2.0, 'glass', 0.1)
    for s in (0.1, w - 0.1) + ((w / 2,) if w > 5.2 else ()):
        box(sd, s - 0.08, s + 0.08, -0.12, 0.04, top if 0 in bars else rim, zs, post_mat, skip='TB')
    for i in steps:                                                       # the flight seen through the openings
        flight(sd, 0.3, w - 0.3, -deep * 0.55, floors[i + 1], floors[i])
    return sd


def flight(sd, s0, s1, o, z0, z1, wide=0.95):
    n = 9
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        z = z0 + (z1 - z0) * (k + 1) / n
        quad((*sd.at(a, o), z), (*sd.at(b, o), z), (*sd.at(b, o - wide), z), (*sd.at(a, o - wide), z), 'deck')
        if (sd.at(b) - sd.at(a)).length:
            skyward([FACES[-1][0][i] for i in range(4)], 'deck')
            FACES.pop(-2)
    for s, t in ((sd, 1), (sd.flip(), -1)):
        p, q = (s0, s1) if t > 0 else (sd.L - s1, sd.L - s0)
        zp, zq = (z0, z1) if t > 0 else (z1, z0)
        quad((*s.at(p, o * t + 0.01), zp - 0.15), (*s.at(q, o * t + 0.01), zq - 0.15), (*s.at(q, o * t + 0.01), zq + 0.15), (*s.at(p, o * t + 0.01), zp + 0.15), 'red')


def gable(F, sg, c, hw, top, zr, front, face_v, vr, open_=False, mat='panel'):
    """A gable towards one long side, over a wall at face_v or over an open landing; gives the height of its wall's top."""
    L = facing(F, sg)
    base = top - dk.GK * hw - T_ + 0.02
    w = (top - T_ - base) / dk.GK
    cross_gable(L, c * sg, hw, top, zr, front, face_v, base, mat, main_v0=vr * sg, vent=False)
    sd = Side(L(c * sg - 0.5, face_v), L(c * sg + 0.5, face_v))
    round_vent(sd, 0.5, top - 1.15, 0.33)
    if open_:
        skyward([(*L(c * sg - w, face_v), base), (*L(c * sg + w, face_v), base), (*L(c * sg + w, 0), base), (*L(c * sg - w, 0), base)], 'under')
        FACES[-1][0].reverse()
        sd = Side(L(c * sg - w, face_v), L(c * sg + w, face_v))
        face(sd, 0, sd.L, base - 0.18, base + 0.02, 'white', 0.02)
    return base


def bay(F, sg, c, hw, face_v, back_v, top, windows, w=1.4):
    """A closed bay under a gable: its front and two cheeks."""
    L = facing(F, sg)
    a, b = c * sg - hw, c * sg + hw
    fl = wall_to(Side(L(a, face_v), L(b, face_v)), top, windows, w)
    for p, q in (((a, back_v), (a, face_v)), ((b, face_v), (b, back_v))):
        wall_to(Side(L(*p), L(*q)), top, ())
    for s in (a, b):
        sd = Side(L(a, face_v), L(b, face_v))
        corner(sd, 0.07 if s == a else sd.L - 0.07, top)
    return fl


WHOLE = [(0, 0.06, 0.94, ('tl',))]


def lower():
    """Across the lane (5288): three open gables towards the lot, stepping up to the east."""
    F = turned(865, -806, -9.5)
    place(863.49, -807.45, 61.47)
    u = [-19, -7.5, 1, 15]
    zr, es = [72.0, 73.3, 74.5], [70.6, 71.7, 73.0]
    south = [(0.16, 0.38, 0.62, 0.84), (0.25, 0.7), (0.12, 0.35, 0.6, 0.85)]
    for i in range(3):
        part(F, u[i], u[i + 1], -2.6, 4.2, 0.5, up(zr[i]), up(zr[i] - 1.45), up(es[i]), (0.14,) if i == 0 else (0.13, 0.3) if i == 2 else (), south[i], ((-1, (0.5,)),) if i == 0 else ((1, (0.5,)),) if i == 2 else ((-1, ()),), (i == 0 or 1, i == 2))
    wall_to(Side(F(1, 4.2), F(1, -2.6)), up(71.2), ())
    for i, (c, hw) in enumerate(((-11, 3.5), (-3.2, 3.2), (5.6, 3.3))):
        base = gable(F, -1, c, hw + 0.25, up(zr[i]), up(zr[i]), 6.3, 5.6, 0.5, True)
        fl = [base - 2.3 - S * k for k in range(3)]
        low = [(1, 0.08, 0.42, ('tl', 'tr')), (1, 0.55, 0.92, ('tr', 'bl')), (2, 0.06, 0.36, ('tl',)), (2, 0.5, 0.94, ('tr',))] if i != 1 else \
              [(1, 0.06, 0.46, ('tl',)), (1, 0.54, 0.94, ('tl', 'br')), (2, 0.08, 0.32, ()), (2, 0.5, 0.86, ('tr',))]
        landing(F, -1, c, hw, 5.6, 2.6, base, fl, low, bars=(0,) if i == 1 else (), steps=(0, 1) if i != 1 else ())
    # a flight of steps and a ramp along the concrete, by the middle gable
    L = facing(F, -1)
    for c, hw in ((3.2, 1.2),):
        sd = Side(L(c - hw, 5.66), L(c + hw, 5.66))
        g, z = outside(sd, None, 2.2), up(63.75)
        n = max(3, round((z - g) / 0.18))
        for k in range(n):
            box(sd, 0, 2 * hw, 0, 0.3 * (n - k), g - 0.3, g + (z - g) * (k + 1) / n, 'concrete', skip='KB')
        for s in (0.05, 2 * hw - 0.05):
            e = Side(sd.at(s, 0.1), sd.at(s, 0.3 * n))
            bars_(e, 0, e.L, z, g)


def front():
    """By the entrance to the lot (5122): landings between two gables towards the lot."""
    F = turned(804, -799, -9.5)
    place(804.53, -800.25, 54.64)
    for u0, u1, vn, vr, zr, en, es, nw, sw, ends in (
            (-17, -8.5, -4.9, 2, 65.6, 63.0, 62.8, (), (0.2, 0.5, 0.8), ((-1, (0.3, 0.7)),)),
            (-8.5, -1.5, -1.7, 4, 65.7, 63.3, 63.7, (0.2, 0.5, 0.8), (0.3, 0.7), ()),
            (-1.5, 6, -1.7, 4, 66.6, 64.2, 64.6, (0.25, 0.75), (0.25, 0.7), ((-1, ()),)),
            (6, 15, -4.9, 2, 68.4, 65.7, 65.6, (), (0.2, 0.5, 0.8), ((-1, ()), (1, (0.3, 0.7))))):
        part(F, u0, u1, vn, 8.4, vr, up(zr), up(en), up(es), nw, sw, ends, (1, u1 == 15))
    for c, top, zr, w in ((-13, 64.8, 65.6, (0.3, 0.7)), (10.3, 67.5, 68.4, (0.28, 0.72))):
        base = gable(F, -1, c, 3.3, up(top), up(zr), 6.9, 6.3, 2)
        bay(F, -1, c, 3.05, 6.3, 4.9, base, w)
        L = facing(F, -1)
        for a, b in ((c * -1 - 4.3, c * -1 - 3.05), (c * -1 + 3.05, c * -1 + 4.3)):
            wall_to(Side(L(a, 4.9), L(b, 4.9)), base, ())
    gable(F, -1, -1.2, 2.2, up(65.9), up(66.6), 5.6, 5.0, 4, True)
    for c, hw, z, bars in ((-5.2, 3.2, 60.75, ()), (2.2, 3.6, 61.65, (0,))):
        fl = [up(z) - S * k for k in range(3)]
        g = outside(Side(facing(F, -1)(-c - hw, 4.9), facing(F, -1)(-c + hw, 4.9)))
        fl = [f for f in fl if f + 1.5 > g]
        landing(F, -1, c, hw, 4.9, 1.7, up(63.0 if c < 0 else 63.9), fl,
                [(1, 0.06, 0.42, ('tl', 'tr')), (1, 0.55, 0.94, ('tr', 'bl')), (2, 0.1, 0.4, ('tl',)), (2, 0.55, 0.92, ('tr',))], bars=bars, steps=(0,))
        L = facing(F, -1)                                                 # the roof over the landing
        z = up(63.3 if c < 0 else 64.2)
        skyward([(*L(-c - hw, 5.3), z - 0.7), (*L(-c + hw, 5.3), z - 0.7), (*L(-c + hw, 2.1), z + 0.05), (*L(-c - hw, 2.1), z + 0.05)], 'roof')
        towards(L(0, 1) - L(0, 0), [(*L(-c - hw, 5.3), z - 0.92), (*L(-c + hw, 5.3), z - 0.92), (*L(-c + hw, 5.3), z - 0.7), (*L(-c - hw, 5.3), z - 0.7)], 'white')
        skyward([(*L(-c - hw, 5.3), z - 0.9), (*L(-c + hw, 5.3), z - 0.9), (*L(-c + hw, 1.7), z - 0.2), (*L(-c - hw, 1.7), z - 0.2)], 'under')
        FACES[-1][0].reverse()


def porch():
    """Below the lane (5057): one floor towards the lot, with two gabled porches, and three down the hill behind."""
    F = turned(861, -833, -9.5)
    place(863.8, -833.0, 57.27)
    part(F, -11, 15.5, -3.6, 3.0, 1.3, up(68.3), up(66.35), up(67.35), (0.08, 0.2, 0.33, 0.66, 0.78, 0.92), (0.05, 0.38, 0.5, 0.62), ((-1, (0.5,)), (1, (0.5,))))
    base = gable(F, -1, 2, 3.0, up(68.2), up(68.3), 5.0, 4.4, 1.3)
    bay(F, -1, 2, 2.75, 4.4, 3.6, base, (0.3, 0.7))
    z = up(63.85)
    for c in (-7, 11.5):
        base = gable(F, 1, c, 3.5, up(68.3), up(68.3), 6.9, 6.2, 1.3, True)
        fl = [f for f in (z, z - S) if f + 1.5 > outside(Side(F(c - 3, 6.2), F(c + 3, 6.2)))]
        landing(F, 1, c, 3.2, 6.2, 3.0, base, fl, [(1, 0.1, 0.45, ('tl',)), (1, 0.55, 0.9, ('tr',))], 'white')
    # the walk between the porches, railed towards the lot
    sd = Side(F(-3.8, 5.0), F(8.3, 5.0))
    box(sd, 0, sd.L, -2.0, 0, z - 0.3, z, 'white', skip='KT')
    skyward([(*sd.at(0), z), (*sd.at(sd.L), z), (*sd.at(sd.L, -2), z), (*sd.at(0, -2), z)], 'deck')
    bars_(sd, 0.05, sd.L - 0.05, z)
    skyward([(*F(-3.6, 5.4), up(66.5)), (*F(8.1, 5.4), up(66.5)), (*F(8.1, 2.9), up(67.5)), (*F(-3.6, 2.9), up(67.5))], 'roof')
    face(Side(F(-3.6, 5.4), F(8.1, 5.4)), 0, 11.7, up(66.26), up(66.5), 'white')
    skyward([(*F(-3.6, 5.4), up(66.3)), (*F(8.1, 5.4), up(66.3)), (*F(8.1, 2.9), up(67.3)), (*F(-3.6, 2.9), up(67.3))], 'under')
    FACES[-1][0].reverse()
    for s in (4.0, 8.1):
        box(sd, s - 0.08, s + 0.08, -0.16, 0, z, up(66.35), 'white', skip='TB')


def upper():
    """At the top of the lane (5285): four steps up the hill; the lane's side has closed bays, stairs and balconies between."""
    F = turned(895, -842, -9.5)
    place(895.9, -839.18, 61.79)
    for u0, u1, vs, vr, zr, en, es, nw, sw, ends in (
            (-15, -7.5, 4.8, -1, 73.7, 70.9, 71.0, (0.25, 0.7), (), ((-1, (0.3, 0.7)),)),
            (-7.5, 1, 2.2, -2.5, 73.9, 71.9, 71.8, (0.25, 0.7), (0.15, 0.5, 0.82), ((-1, ()),)),
            (1, 8, 2.2, -2.5, 74.8, 72.8, 72.7, (0.25, 0.7), (0.3, 0.75), ((-1, ()),)),
            (8, 17, 4.8, -1, 76.4, 73.7, 73.8, (0.2, 0.5, 0.8), (), ((-1, (0.75,)), (1, (0.3, 0.7))))):
        part(F, u0, u1, -7.4, vs, vr, up(zr), up(en), up(es), nw, sw, ends, (1, u1 == 17))
    for c, hw, top, zr, v, vb, vr, w in ((-9.9, 3.0, 72.9, 73.7, 6.9, 4.8, -1, (0.22, 0.75)), (1.2, 1.9, 73.7, 74.8, 5.4, 2.2, -2.5, (0.5,)), (12.6, 3.2, 75.6, 76.4, 6.9, 4.8, -1, (0.25, 0.72))):
        base = gable(F, 1, c, hw + 0.3, up(top), up(zr), v + 0.55, v, vr)
        bay(F, 1, c, hw, v, vb, base, w, 1.15)
    wall_to(Side(F(-15, 4.8), F(-12.9, 4.8)), up(70.9), ())
    wall_to(Side(F(15.8, 4.8), F(17, 4.8)), up(73.7), ())
    for c, hw, z, e in ((-3.7, 3.0, 69.35, 71.9), (5.4, 2.3, 70.2, 72.8)):
        fl = [up(z) - S * k for k in range(3)]
        g = outside(Side(F(c - hw, 5), F(c + hw, 5)))
        fl = [f for f in fl if f + 1.5 > g]
        landing(F, 1, c, hw, 5.0, 2.2, up(e) - 1.0, fl, [(1, 0.08, 0.44, ('tl', 'tr')), (1, 0.56, 0.94, ('tr', 'bl')), (2, 0.1, 0.45, ('tl',)), (2, 0.55, 0.92, ('tr',))], 'white', steps=(0, 1))
        z = up(e)
        ring = [(c - hw, 5.5), (c + hw, 5.5), (c + hw, 2.4), (c - hw, 2.4)]
        skyward([(*F(*ring[0]), z - 1.0), (*F(*ring[1]), z - 1.0), (*F(*ring[2]), z), (*F(*ring[3]), z)], 'roof')
        face(Side(F(*ring[0]), F(*ring[1])), 0, 2 * hw, z - 1.24, z - 1.0, 'white')
        skyward([(*F(*ring[0]), z - 1.2), (*F(*ring[1]), z - 1.2), (*F(*ring[2]), z - 0.2), (*F(*ring[3]), z - 0.2)], 'under')
        FACES[-1][0].reverse()


def balconies(F, sg, c, hw, v, top, deep=1.6):
    """Boarded balconies one over another on a gabled end, on white posts."""
    L = facing(F, sg)
    sd = Side(L(c * sg - hw, v + deep), L(c * sg + hw, v + deep))
    back = Side(L(c * sg - hw, v), L(c * sg + hw, v))
    fl = storeys(top, outside(sd))
    for z in fl:
        g = outside(sd)
        door(back, hw * 0.6, max(z, g + 0.05))
        if z < g + 0.5:
            continue
        box(sd, 0, 2 * hw, -deep, 0, z - 0.25, z + 0.02, 'white', skip='KT')
        skyward([(*sd.at(0), z + 0.02), (*sd.at(2 * hw), z + 0.02), (*sd.at(2 * hw, -deep), z + 0.02), (*sd.at(0, -deep), z + 0.02)], 'deck')
        for a, b in ((sd.at(0), sd.at(2 * hw)), (sd.at(0, -deep), sd.at(0)), (sd.at(2 * hw), sd.at(2 * hw, -deep))):
            e = Side(a, b)
            box(e, 0, e.L, -0.08, 0, z, z + 1.0, 'wall', skip='BT')
            box(e, 0, e.L, -0.11, 0.03, z + 1.0, z + 1.08, 'red')
    for s in (0.08, 2 * hw - 0.08):
        box(sd, s - 0.08, s + 0.08, -0.14, 0.02, outside(sd) - 0.3, top - 0.1, 'white', skip='TB')


def end():
    """South of the lane, end on to it (5056): the ridge runs north and south."""
    c = turned(835, -803, -9.5)
    F = lambda u, v: c(-v, u)                                             # u now runs south, v west
    place(836.92, -801.66, 59.23)
    part(F, -8.6, -1, -5.2, 3.3, -1, up(69.5), up(67.6), up(67.7), (0.25, 0.75), (0.25, 0.75), ((-1, (0.5,)),), (1, 0))
    part(F, -1, 7, -5.2, 3.3, -1, up(69.8), up(67.8), up(67.9), (0.25, 0.75), (0.25, 0.75), ((-1, ()), (1, (0.5,))), (0, 1))
    for u, top, zr in ((-4.5, 68.4, 69.5), (2, 68.7, 69.8)):
        base = gable(F, -1, u, 2.0, up(top), up(zr), 6.6, 6.0, -1)
        bay(F, -1, u, 1.75, 6.0, 5.2, base, (0.5,))
    Q = lambda u, v: F(v, -u)
    balconies(Q, 1, 1.0, 2.6, 7, up(67.5))


def gate():
    """At the entrance from Valley Road (5126): a wing end on to the lane, a wider part behind, and the sign."""
    c = turned(817, -835, -9.5)
    F = lambda u, v: c(-v, u)
    place(815.87, -836.03, 53.14)
    part(F, -9.6, -2, -6.0, 2.0, -2, up(63.4), up(61.6), up(61.6), (0.25, 0.75), (0.2, 0.5), ((-1, (0.5,)),), (1, 0))
    part(F, -2, 11.6, -6.3, 1.5, -2.5, up(64.4), up(62.5), up(62.4), (0.12, 0.35, 0.6, 0.85), (0.12, 0.35, 0.6), ((-1, ()), (1, (0.5,))), (1, 1))
    part(c, -6.6, 0.5, -7.4, -2.0, -4.5, up(63.2), up(61.85), up(62.0), (0.3, 0.7), (0.3, 0.7), ((-1, (0.5,)),), (1, 0))
    base = gable(F, -1, 9, 2.0, up(64.0), up(64.4), 7.5, 6.9, -2.5)
    bay(F, -1, 9, 1.75, 6.9, 6.3, base, (0.5,))
    L = facing(F, 1)
    Q = lambda u, v: F(v, -u)
    balconies(Q, 1, 2.6, 2.3, 11.6, up(62.1))
    # the sign in its bed by the entrance: a grey board between white posts, its name in plain letters
    sd = Side(at(803.9, -850.4), at(809.1, -852.7))
    sd = sd if sd.n.dot(at(800, -868) - at(806, -851)) > 0 else sd.flip()
    g = max(outside(sd, s, 0.3) for s in (0.1, sd.L / 2, sd.L - 0.1))
    box(sd, 0.3, sd.L - 0.3, -0.12, 0.06, g + 0.25, g + 1.35, 'sign')
    for s in (0.15, sd.L - 0.15):
        box(sd, s - 0.2, s + 0.2, -0.22, 0.18, g - 0.6, g + 1.55, 'white', skip='B')
        box(sd, s - 0.26, s + 0.26, -0.28, 0.24, g + 1.55, g + 1.65, 'white')
    text(sd, sd.L / 2, 0.09, g + 0.95, 'WILLOW PLACE', 0.42, 'letter')
    text(sd, sd.L / 2, 0.09, g + 0.48, 'APARTMENTS', 0.22, 'letter')
    for k, d in enumerate('1125'):
        text(sd, 0.15, 0.21, g + 1.32 - 0.33 * k, d, 0.26, 'rail')


{'LOWER': lower, 'FRONT': front, 'PORCH': porch, 'UPPER': upper, 'END': end, 'GATE': gate}[KEY]()
finish('willow_place_' + KEY.lower(), MATS, __file__, high=9.0)
