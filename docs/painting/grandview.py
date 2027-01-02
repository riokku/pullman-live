# Grandview Park, 955 NE Maple Street (decision 0364): one long building of 32 flats on the edge of the valley.
#   blender -b --python-exit-code 1 -P grandview.py -- <ground.json> <out.blend> <out.glb>
# Photos (the complex's own listing pictures on WSU's off-campus housing site and on Rentable): the valley side along its
#   whole length from the north-east corner, the middle stairs and walkways on the lot side, a balcony, the lot's far end.
#   Seen in them: blue-grey lap boards; dark red corner boards, window surrounds, doors and a red band across the ends above
#   the second and third floors; white windows; black railings. Valley side: four floors, stacks of three wooden balconies
#   over patio doors, a walk along the foot. Lot side: three floors of open walkways with bright red edges, each flat with
#   a wide window, a small one and a red door; in the middle an open stair under a gable on tall pale grey posts.
# Aerial view and lidar: every roof slope, its steps at both ends, three low gables over the valley side, the gable over the
#   stairs; the lot falls 2 m from end to end, so the lowest floors on that side stand in the ground. Across the lot, the
#   concrete retaining wall along the parking bay and round its corner.
# In no photo: both ends in full (windows a guess). One more photo has a basketball hoop on a concrete wall with a black
#   railing; which wall isn't clear, so the hoop is left out.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *
import downs_kit

MATS = {
    'wall': ('siding', rgb(206, 218, 224)), 'red': ('trim', rgb(140, 44, 52)), 'edge': ('trim', rgb(206, 58, 54)),
    'white': ('trim', rgb(255, 254, 250)), 'door': ('trim', rgb(140, 40, 46)), 'roof': ('shingle', rgb(140, 148, 146)),
    'under': ('trim', rgb(226, 234, 250)), 'rail': ('iron', rgb(52, 54, 58)), 'deck': ('wood', rgb(150, 142, 134)),
    'post': ('trim', rgb(206, 212, 216)), 'stone': ('trim', rgb(206, 202, 194)), 'louvre': ('iron', rgb(150, 150, 148)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
place(363.29, -679.52, 39.67)
F = turned(363.29, -679.52, -52.96)               # v positive faces the lot, negative the valley
O = F(0, 0)
K = downs_kit.K = 0.345
downs_kit.GK = 0.36
S = 2.68
FL = [up(42.5) + S * i for i in range(4)]
EAVE = up(52.85)
VALLEY = -9.65
# the roof's parts: from u to u, and how far it reaches over the lot side
PARTS = ((-37.2, -34.9, 4.7), (-34.9, 7.7, 7.35), (7.7, 13.7, 4.7), (13.7, 18.0, -0.1))
WV = VALLEY + 0.6                                  # the valley wall
WL = {7.35: 5.3, 4.7: 4.1, -0.1: -0.7}
BUMPS = ((-26.2, 2.9), (-13.2, 4.2), (0.7, 2.9))   # the low gables on the valley side: middle, half width with eaves
BALCONIES = ((-31.8, -29.4), (-23.0, -20.5), (-19.9, -17.6), (-8.8, -6.2), (-5.0, -2.5), (3.9, 6.4), (9.6, 13.2))
STAIR = -13.3


def red_window(sd, mid, z, w=1.4, h=1.3, sill=0.85, bars=1):
    face(sd, mid - w / 2 - 0.2, mid + w / 2 + 0.2, z + sill - 0.2, z + sill + h + 0.2, 'red', 0.015)
    window(sd, mid, z, w, h, bars, sill)


def red_door(sd, mid, z, w=0.92):
    face(sd, mid - w / 2 - 0.12, mid + w / 2 + 0.12, z, z + 2.17, 'red', 0.02)
    face(sd, mid - w / 2, mid + w / 2, z, z + 2.05, 'door', 0.04)


def board(sd, s, z0, z1):
    face(sd, s - 0.09, s + 0.09, z0, z1, 'red', 0.02)


def rail(sd, s0, s1, z, every=0.3, back=True):
    """A black railing."""
    for s in (sd, sd.flip()) if back else (sd,):
        a, b = (s0, s1) if s is sd else (sd.L - s1, sd.L - s0)
        face(s, a, b, z + 0.98, z + 1.05, 'rail', 0.01)
        face(s, a, b, z + 0.1, z + 0.15, 'rail', 0.01)
        n = max(1, round((s1 - s0) / every))
        for k in range(n + 1):
            c = a + 0.02 + (b - a - 0.04) * k / n
            face(s, c - 0.02, c + 0.02, z + 0.12, z + 1.0, 'rail')


def ridge(vs):
    m = (VALLEY + vs) / 2
    return m, EAVE + K * (vs - m)


def roofs():
    for i, (a, b, vs) in enumerate(PARTS):
        m, zr = ridge(vs)
        a -= 0.3 if i == 0 else 0
        b += 0.3 if i == 3 else 0
        ridge_roof(F, a, b, zr, VALLEY, vs, m)
    # the steps between them: the taller roof's open end
    for u, e, hi, lo in ((-34.9, -1, 7.35, 4.7), (7.7, 1, 7.35, 4.7), (13.7, 1, 4.7, -0.1)):
        (m0, z0), (m1, z1) = ridge(hi), ridge(lo)
        cross = (VALLEY + lo) / 2
        towards(F(e, 0) - O, [(*F(u - e * 0.02, VALLEY + 0.6), EAVE), (*F(u - e * 0.02, WL[hi]), EAVE - 0.2), (*F(u - e * 0.02, WL[hi]), z0 - K * (WL[hi] - m0) - 0.1), (*F(u - e * 0.02, m0), z0 - 0.1), (*F(u - e * 0.02, VALLEY + 0.6), EAVE + K * 0.6 - 0.1)], 'wall')
    V = facing(F, -1)
    for u, hw in BUMPS:
        m, zr = ridge(7.35)
        cross_gable(V, -u, hw, EAVE + 0.36 * hw + 0.05, zr, -VALLEY + 0.95, -WV + 0.55, EAVE - 0.35, mat='wall', main_v0=-m, vent=False)
    m, zr = ridge(7.35)
    cross_gable(F, STAIR, 2.7, up(54.7), zr, 6.0, 5.7, up(53.15), mat='under', main_v0=m, vent=False)


def valley_side():
    V, zt = facing(F, -1), EAVE - 0.05
    ends = sorted((u + e * (hw - 0.35), (u, hw)) for u, hw in BUMPS for e in (-1, 1))
    line, u = [], -36.9
    for x, _ in ends:
        line.append((u, x))
        u = x
    line.append((u, 17.7))
    for i, (a, b) in enumerate(line):
        out = -WV + (0.6 if i % 2 else 0)
        sd = Side(V(-b, out), V(-a, out))
        for p, q in ((0, sd.L / 2), (sd.L / 2, sd.L)) if sd.L > 9 else ((0, sd.L),):
            part = sd.part(p, q)
            plain(part, [(zt, 'wall')])
        board(sd, 0.09, outside(sd, 0) - 0.3, zt)
        board(sd, sd.L - 0.09, outside(sd, sd.L) - 0.3, zt)
        if i % 2:
            for u in (a, b):
                e = -1 if u == a else 1
                ck = Side(V(-u, -WV), V(-u, out))
                ck = ck if ck.n.dot(F(e, 0) - O) > 0 else ck.flip()
                plain(ck, [(zt, 'wall')])
            n = 3 if sd.L > 6 else 2
            for z in FL:
                for k in range(n):
                    red_window(sd, sd.L * (k + 0.5) / n, z, 1.35)
    wall = Side(V(-17.7, -WV), V(36.9, -WV))
    s = lambda u: 17.7 - u
    for z in FL:
        red_window(wall, s(15.5), z, 1.7)
        red_window(wall, s(-34.3), z, 1.5)
    for a, b in BALCONIES:
        part = wall.part(s(b), s(a))
        for i, z in enumerate(FL):
            g = outside(part)
            h = max(z, g) + 0.03
            face(part, part.L * 0.1 - 0.15, part.L * 0.1 + 1.85, h, h + 2.2, 'red', 0.012)
            window(part, part.L * 0.1 + 0.85, h, 1.6, 2.0, sill=0.03)
            if i == 0:
                red_door(part, part.L - 0.1, h)
                continue
            box(part, 0, part.L, 0, 1.5, z - 0.3, z, 'under', skip='KT')
            skyward([(*part.at(0), z), (*part.at(part.L), z), (*part.at(part.L, 1.5), z), (*part.at(0, 1.5), z)], 'deck')
            edge = part.part(0, part.L, 1.47)
            rail(edge, 0, edge.L, z, 0.34)
            for p, q in ((0, 0), (part.L, 1)):
                sd = Side(part.at(p), part.at(p, 1.47))
                sd = sd if sd.n.dot(part.t if q else -part.t) > 0 else sd.flip()
                rail(sd, 0, sd.L, z, 0.4, back=False)
    walk = Side(V(-16.5, -WV + 1.0), V(36.0, -WV + 1.0))                # the walk along the foot of the building
    n = 9
    for k in range(n):
        a, b = walk.L * k / n, walk.L * (k + 1) / n
        z = lambda s, o: ground(*walk.at(s, o)) + 0.07
        skyward([(*walk.at(a, 0), z(a, 0)), (*walk.at(b, 0), z(b, 0)), (*walk.at(b, 1.4), z(b, 1.4)), (*walk.at(a, 1.4), z(a, 1.4))], 'stone')


def lot_side():
    zt = EAVE + 0.1
    for i, (a, b, vs) in enumerate(PARTS):
        a, b = (-36.9 if i == 0 else a), (17.7 if i == 3 else b)
        sd = Side(F(a, WL[vs]), F(b, WL[vs]))
        for k in range(4 if i == 1 else 1):
            m = 4 if i == 1 else 1
            plain(sd.part(sd.L * k / m, sd.L * (k + 1) / m), [(zt, 'wall')])
        if i != 1:
            e = sd.L - 0.09 if i else 0.09
            board(sd, e, outside(sd, e) - 0.3, zt)
            for z in FL[2], FL[3]:
                face(sd, 0, sd.L, z - 0.3, z - 0.05, 'red', 0.015)
            for z in FL:
                if z + 0.85 > outside(sd) and sd.L > 3:
                    red_window(sd, sd.L * 0.55, z, 1.3)
    for a, b, u, e in ((4.1, 5.3, -34.9, -1), (4.1, 5.3, 7.7, 1), (-0.7, 4.1, 13.7, 1)):       # the short walls at the steps
        ck = Side(F(u, a), F(u, b))
        ck = ck if ck.n.dot(F(e, 0) - O) > 0 else ck.flip()
        plain(ck, [(EAVE + 0.1, 'wall')])
        board(ck, 0.09 if e < 0 else ck.L - 0.09, outside(ck) - 0.3, EAVE)
    sd = Side(F(-34.9, 5.3), F(7.7, 5.3))
    s = lambda u: u + 34.9
    doors = [STAIR - 2.9 - 5.95 * k for k in (0, 1, 2)], [STAIR + 2.9 + 5.95 * k for k in (0, 1, 2)]
    for z in FL[1:]:
        for side, us in zip((-1, 1), doors):
            for u in us:
                u += side * 4.2
                spots = (u, u - side * 1.35, u - side * 3.4)
                if z + 0.9 > outside(sd, s(u), 1.0):
                    red_door(sd, s(spots[0]), max(z, outside(sd, s(u), 0.9)) + 0.03)
                if z + 0.9 > outside(sd, s(spots[1]), 1.0):
                    red_window(sd, s(spots[1]), z, 0.7, 1.2, 0.9, 0)
                    red_window(sd, s(spots[2]), z, 1.5, 1.3, 0.85)
    edge = Side(F(-34.9, 6.9), F(7.7, 6.9))
    for z in FL[1:]:
        for a, b in ((-34.9, STAIR - 1.6), (STAIR + 1.6, 7.7)):
            n = 6
            us = [a + (b - a) * k / n for k in range(n + 1)]
            keep = [k for k in range(n) if z > max(ground(*F(us[k], 7.2)), ground(*F(us[k + 1], 7.2))) + 0.25]
            if not keep:
                continue
            p, q = us[keep[0]], us[keep[-1] + 1]
            box(edge, s(p), s(q), -1.6, 0, z - 0.32, z, 'edge', skip='KTB')
            skyward([(*F(p, 5.3), z), (*F(q, 5.3), z), (*F(q, 6.9), z), (*F(p, 6.9), z)], 'deck')
            skyward([(*F(p, 5.3), z - 0.3), (*F(q, 5.3), z - 0.3), (*F(q, 6.88), z - 0.3), (*F(p, 6.88), z - 0.3)], 'under')
            FACES[-1][0].reverse()
            rail(edge, s(p) + 0.03, s(q) - 0.03, z, 0.34)
    for a, b in ((-34.6, STAIR - 1.7), (STAIR + 1.7, 7.4)):
        for k in range(5):
            p = F(a + (b - a) * k / 4, 6.95)
            tube(p, 0.06, ground(*p) - 0.3, EAVE - 0.1, 'rail', n=5, top=False)
    stair()


def stair():
    """The open stair in the middle: two flights a floor between tall pale posts."""
    a, b, c = STAIR - 1.6, STAIR + 1.6, STAIR
    for u in (a, b):
        for v in (6.95, 8.9):
            p = F(u, v)
            sd = Side((p.x - 0.13, p.y - 0.13), (p.x + 0.13, p.y - 0.13))
            box(sd, 0, 0.26, -0.26, 0, ground(*p) - 0.3, EAVE + 0.25, 'post', skip='TB')
    g = ground(*F(c, 8.0))
    for z in FL[1:]:
        if z < g + 0.3:
            continue
        skyward([(*F(a, 5.3), z), (*F(b, 5.3), z), (*F(b, 6.9), z), (*F(a, 6.9), z)], 'deck')
        lip = Side(F(a, 6.9), F(b, 6.9))
        box(lip, 0, lip.L, -0.2, 0, z - 0.32, z, 'edge', skip='KT')
    floors = [g] + [z for z in FL[1:] if z > g + 0.3]
    for z0, z1 in zip(floors, floors[1:]):
        h = (z0 + z1) / 2
        out = Side(F(a, 8.9), F(b, 8.9))
        box(out, 0, out.L, -0.9, 0, h - 0.28, h, 'edge', skip='T')
        skyward([(*F(a, 8.0), h), (*F(b, 8.0), h), (*F(b, 8.9), h), (*F(a, 8.9), h)], 'deck')
        rail(out, 0, out.L, h)
        for u0, u1, v0, v1, lo, hi in ((c + 0.1, b - 0.1, 6.9, 8.0, z0, h), (a + 0.1, c - 0.1, 8.0, 6.9, h, z1)):
            n = max(2, round((hi - lo) / 0.34))
            for k in range(n):
                y0, y1 = v0 + (v1 - v0) * k / n, v0 + (v1 - v0) * (k + 1) / n
                t = lo + (hi - lo) * (k + 1) / n
                towards(F(0, v0) - F(0, v1), [(*F(u0, y0), t - 0.14), (*F(u1, y0), t - 0.14), (*F(u1, y0), t), (*F(u0, y0), t)], 'deck')
                skyward([(*F(u0, y0), t), (*F(u1, y0), t), (*F(u1, y1), t), (*F(u0, y1), t)], 'deck')
    # its own roof, carried out from the gable over the walkway
    top, hw = up(54.7), 2.7
    for e in (-1, 1):
        skyward([(*F(c, 5.9), top), (*F(c, 9.3), top), (*F(c + e * hw, 9.3), top - 0.36 * hw), (*F(c + e * hw, 5.9), top - 0.36 * hw)], 'roof')


def gable_ends():
    for u, e, vs in ((-36.9, -1, 4.7), (17.7, 1, -0.1)):
        m, zr = ridge(vs)
        sd = end_wall(F, e, u, zr, WV, WL[vs], m)
        z0 = min(outside(sd, s) for s in (0, sd.L)) - 0.4
        for s in (0.09, sd.L - 0.09):
            board(sd, s, z0, EAVE + 0.1)
            FACES[-1] = ([p + Vector((*(sd.n * 0.015), 0)) for p in FACES[-1][0]], 'red')
        for z in FL[2], FL[3]:
            face(sd, 0, sd.L, z - 0.3, z - 0.05, 'red', 0.03)
        for z in FL:
            for f in (0.25, 0.75):
                if z + 0.85 > outside(sd, sd.L * f):
                    red_window(sd, sd.L * f, z, 1.1, 1.35, bars=0)
        c = sd.L / 2                                                 # the round vent in the gable
        for r, mat, o in ((0.42, 'red', 0.02), (0.31, 'louvre', 0.035)):
            poly([(*sd.at(c + r * math.cos(math.pi * k / 5), o), zr - 1.25 + r * math.sin(math.pi * k / 5)) for k in range(10)], mat)


def handrail(points, tops, h=0.95, every=2.2):
    """A black handrail of two bars on posts, along map points; tops: what it stands on at each."""
    for p, q, z0, z1 in zip(points, points[1:], tops, tops[1:]):
        for sd, a, b in ((Side(p, q), z0, z1), (Side(q, p), z1, z0)):
            for d in (h, h * 0.5):
                quad((*sd.at(0, 0.02), a + d - 0.03), (*sd.at(sd.L, 0.02), b + d - 0.03), (*sd.at(sd.L, 0.02), b + d + 0.03), (*sd.at(0, 0.02), a + d + 0.03), 'rail')
        n = max(1, round((q - p).length / every))
        for k in range(n):
            tube(p.lerp(q, (k + 0.02) / n), 0.03, z0 + (z1 - z0) * k / n - 0.1, z0 + (z1 - z0) * k / n + h, 'rail', n=4, top=False)


def lot():
    """The curb and handrail between the lot and the building, and the retaining wall across the lot."""
    for a, b in ((-33.5, -15.2), (-11.4, 5.5)):
        n = 5
        ps = [F(a + (b - a) * k / n, 8.15) for k in range(n + 1)]
        zs = [ground(*p) + 0.16 for p in ps]
        handrail(ps, zs)
        for p, q, y, z in zip(ps, ps[1:], zs, zs[1:]):
            for sd, i, j in ((Side(p, q), y, z), (Side(q, p), z, y)):
                quad((*sd.at(0, 0.12), i - 0.5), (*sd.at(sd.L, 0.12), j - 0.5), (*sd.at(sd.L, 0.12), j), (*sd.at(0, 0.12), i), 'stone')
            sd = Side(p, q)
            skyward([(*sd.at(0, 0.12), y), (*sd.at(sd.L, 0.12), z), (*sd.at(sd.L, -0.12), z), (*sd.at(0, -0.12), y)], 'stone')
    ps = [at(386.4, -684.0), at(386.4, -675.0), at(386.3, -666.6), at(390.6, -662.3)]
    zs = [up(48.6), up(49.45), up(50.0), up(51.0)]
    for p, q, y, z in zip(ps, ps[1:], zs, zs[1:]):
        for sd, i, j in ((Side(p, q), y, z), (Side(q, p), z, y)):
            g0, g1 = (min(ground(*sd.at(s, 1.0)), ground(*sd.at(s, -1.0))) - 0.6 for s in (0, sd.L))
            quad((*sd.at(0, 0.14), g0), (*sd.at(sd.L, 0.14), g1), (*sd.at(sd.L, 0.14), j), (*sd.at(0, 0.14), i), 'stone')
        sd = Side(p, q)
        skyward([(*sd.at(0, 0.14), y), (*sd.at(sd.L, 0.14), z), (*sd.at(sd.L, -0.14), z), (*sd.at(0, -0.14), y)], 'stone')
    handrail(ps, zs)


roofs()
FACES[:] = [(pts, 'red' if m == 'white' else m) for pts, m in FACES]       # the red gutters and edge boards
valley_side()
lot_side()
gable_ends()
lot()
finish('grandview_park', MATS, __file__, high=8.0)
