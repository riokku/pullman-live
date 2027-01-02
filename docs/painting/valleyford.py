# The Valleyford Apartments, 1205 NE Valley Road (decision 0364).
#   blender -b --python-exit-code 1 -P valleyford.py -- <ground.json> <out.blend> <out.glb>
# Photos (two of the building's own listing pictures on Rentable, from its sign by the road and from the lot's west end):
#   three floors; a deep green metal mansard round the top floor, cut away over two sets of open walkways; end bays and a
#   middle pier of pinkish split blocks, the end bays with two narrow windows one over another; cream lap boards, white
#   sliding windows and dark green doors behind the walkways; black railings and posts, brown beams under the walkways;
#   a white retaining wall along the lot; the sign on two green posts ("1205 VALLEYFORD") in a bed of river stones, with
#   three columns of basalt beside it.
# Aerial view and lidar: the flat roof (8 m over the lot's side), the mansard's lower edge at the top floor's sill and where
#   it stops; the squared-off bit in the middle of both ends; a chase on the back wall.
# In no photo: the back and the east end (windows a guess). The manager's logo on the sign is left out.
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('siding', rgb(252, 240, 204)), 'white': ('trim', rgb(255, 254, 250)), 'block': ('stone', rgb(250, 224, 196)),
    'green': ('trim', rgb(38, 132, 112)), 'line': ('trim', rgb(28, 104, 88)), 'door': ('trim', rgb(40, 84, 72)),
    'beam': ('trim', rgb(112, 74, 56)), 'under': ('wood', rgb(150, 104, 78)), 'rail': ('iron', rgb(56, 58, 60)),
    'deck': ('wood', rgb(150, 128, 110)), 'stone': ('trim', rgb(206, 202, 194)), 'flat': ('flat_roof', rgb(120, 124, 128)),
    'basalt': ('stone', rgb(206, 170, 134)), 'pebble': ('trim', rgb(168, 172, 172)), 'river': ('trim', rgb(206, 208, 204)), 'reed': ('wood', rgb(214, 196, 138)), 'letter': ('trim', rgb(34, 100, 76)), 'concrete': ('trim', rgb(214, 210, 200)), 'yellow': ('trim', rgb(236, 176, 62)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
place(896.81, -869.86, 58.35)
F = turned(896.81, -869.86, -22.32)
O = F(0, 0)
FL = [up(59.05), up(61.6), up(64.15)]
TOP, LIP = up(66.95), up(64.05)
W0, W1, FRONT, REC, BACK = -21.4, 10.9, -6.0, -4.3, 4.9     # the walls: west and east ends, bays, behind the walkways, back
BAYS = ((4.7, W1), (W0, -15.1))
PIER = (-6.5, -3.9)
EDGE = -5.75                                                  # the walkways' outer edge


def mansard(a, b, c, d, way, t=0.18):
    """A green metal slope: a, b its foot and d, c its top, with its seams, and boards under its foot."""
    towards(way, [a, b, c, d], 'green')
    A, B, C, D = (Vector(p) for p in (a, b, c, d))
    n = max(1, round((B - A).length / 1.1))
    nrm = Vector((*way.normalized(), 0.5)).normalized() * 0.03
    for k in range(1, n):
        p, q = A.lerp(B, k / n) + nrm, D.lerp(C, k / n) + nrm
        w = (B - A).normalized() * 0.035
        towards(way, [p - w, p + w, q + w, q - w], 'line')
    low = [(*A.to_2d(), A.z - t), (*B.to_2d(), B.z - t)]
    towards(way, [low[0], low[1], tuple(B), tuple(A)], 'line')


def under(pts, z):
    skyward([(*F(*p), z) for p in pts], 'under')
    FACES[-1][0].reverse()


def rail(sd, s0, s1, z):
    """A black railing."""
    for s in (sd, sd.flip()):
        a, b = (s0, s1) if s is sd else (sd.L - s1, sd.L - s0)
        face(s, a, b, z + 0.98, z + 1.05, 'rail', 0.01)
        face(s, a, b, z + 0.1, z + 0.15, 'rail', 0.01)
    n = max(2, round((s1 - s0) / 0.36))
    for k in range(n + 1):
        c = s0 + (s1 - s0) * k / n
        for s, m in ((sd, c), (sd.flip(), sd.L - c)):
            face(s, m - 0.018, m + 0.018, z + 0.12, z + 1.0, 'rail')


def walls():
    z3 = TOP - 0.25
    for a, b in BAYS + (PIER,):
        sd = Side(F(b, FRONT), F(a, FRONT))                 # the front looks north: left is east
        plain(sd, [(LIP + 0.3, 'block')])
        for u, e in ((a, -1), (b, 1)):
            if u in (W0, W1):
                continue
            ck = Side(F(u, FRONT), F(u, REC)) if e > 0 else Side(F(u, REC), F(u, FRONT))
            if ck.n.dot(F(e, 0) - O) < 0:
                ck = ck.flip()
            plain(ck, [(z3, 'block')])
    for (a, b), s in zip(BAYS, (1, 0)):                     # the narrow windows, near the walkways
        sd = Side(F(b, FRONT), F(a, FRONT))
        m = sd.L - 0.9 if s else 0.9
        for z in FL[:2]:
            face(sd, m - 0.27, m + 0.27, z + 0.55, z + 1.95, 'white', 0.03)
            face(sd, m - 0.19, m + 0.19, z + 0.63, z + 1.87, 'glass_dark', 0.05)
    for a, b in ((BAYS[1][1], PIER[0]), (PIER[1], BAYS[0][0])):
        recess(a, b, z3)
    for u, e in ((W0, -1), (W1, 1)):
        ends(u, e, z3)
    sd = Side(F(W0, BACK), F(W1, BACK))
    plain(sd, [(z3, 'wall')])
    for z in FL:
        for m in (0.06, 0.17, 0.28, 0.39, 0.61, 0.72, 0.83, 0.94):
            if z + 0.9 > outside(sd, sd.L * m):
                window(sd, sd.L * m, z, 1.3, 1.15, sill=0.95)
    chase = Side(F(-6.1, BACK + 0.9), F(-4.4, BACK + 0.9))
    box(chase, 0, chase.L, -0.9, 0, outside(chase) - 0.5, TOP - 0.12, 'wall', skip='KB')


def recess(a, b, z3):
    """The open walkways between two bays: each flat's door by the bay or the pier, and its windows."""
    sd, edge = Side(F(b, REC), F(a, REC)), Side(F(b, EDGE), F(a, EDGE))
    plain(sd, [(z3, 'wall')])
    for z in FL:
        for m in (0.55, sd.L - 0.55):
            door(sd, m, z + 0.03, 0.9)
        for m in (0.27, 0.43, 0.6, 0.76):
            window(sd, sd.L * m, z, 1.15, 1.15, sill=0.95)
    for z in FL[1:]:
        skyward([(*F(a, REC), z), (*F(b, REC), z), (*F(b, EDGE), z), (*F(a, EDGE), z)], 'deck')
        under([(a, REC), (b, REC), (b, EDGE), (a, EDGE)], z - 0.2)
        face(edge, 0, edge.L, z - 0.24, z, 'rail', 0.02)
        rail(edge, 0, edge.L, z)
        for k in range(3):
            s = edge.L * (k + 0.5) / 3
            box(Side(sd.at(s - 0.1, 0.1), sd.at(s + 0.1, 0.1)), 0, 0.2, 0, 1.45, z - 0.42, z - 0.2, 'beam', skip='KT')
    skyward([(*F(a, REC), FL[0]), (*F(b, REC), FL[0]), (*F(b, EDGE), FL[0]), (*F(a, EDGE), FL[0])], 'stone')
    face(edge, 0, edge.L, min(outside(edge, s, 0.1) for s in (0, edge.L)) - 0.4, FL[0], 'stone')
    for k in range(4):
        p = edge.at(0.9 + (edge.L - 1.8) * k / 3, -0.06)
        tube(p, 0.055, FL[0], z3, 'rail', n=5, top=False)
    # the green edge over the top walkway, and the slanted cuts at its two ends
    face(edge, 0, edge.L, z3 - 0.3, TOP, 'green', 0.06)
    under([(a, REC), (b, REC), (b, EDGE), (a, EDGE)], z3 - 0.02)
    for s, e in ((0, 1), (edge.L, -1)):
        towards(edge.n, [(*edge.at(s, 0.06), LIP), (*edge.at(s + e * 0.05, 0.06), LIP), (*edge.at(s + e * 1.0, 0.06), z3 - 0.3), (*edge.at(s, 0.06), z3 - 0.3)], 'green')
        k = edge.part(0, edge.L, 0.05).flip()
        towards(-edge.n, [(*edge.at(s, 0.04), LIP), (*edge.at(s + e * 0.05, 0.04), LIP), (*edge.at(s + e * 1.0, 0.04), z3 - 0.3), (*edge.at(s, 0.04), z3 - 0.3)], 'line')


def ends(u, e, z3):
    """An end: cream boards, the mansard on either side of a squared-off middle."""
    a, b = (F(u, BACK), F(u, FRONT))
    sd = Side(a, b) if e > 0 else Side(b, a)
    plain(sd, [(z3, 'wall')])
    at_ = lambda v: (BACK - v) if e > 0 else (v - FRONT)
    for z in FL[:2]:
        for v in (2.9, -3.6):
            if z + 0.9 > outside(sd, at_(v)):
                window(sd, at_(v), z, 1.0, 1.15, sill=0.95)
    mid = [F(u, 0.55), F(u, -1.5)] if e > 0 else [F(u, -1.5), F(u, 0.55)]
    m = Side(*mid)
    box(m, 0, m.L, 0, 1.05, outside(m) - 0.5, TOP - 0.02, 'wall', skip='KB')
    out, way = u + e * 1.15, F(e, 0) - O
    for v0, v1, c0, c1 in ((FRONT - 1.0, -1.5, 1.0, 0), (0.55, BACK + 0.3, 0, 0)):
        mansard((*F(out, v0), LIP), (*F(out, v1), LIP), (*F(u + e * 0.05, v1), TOP), (*F(u + e * 0.05, v0 + c0), TOP), way)
        under([(u, v0), (out, v0), (out, v1), (u, v1)], LIP - 0.18)
    back = BACK + 0.3
    towards(F(0, 1) - O, [(*F(u, back), LIP - 0.18), (*F(out, back), LIP - 0.18), (*F(out, back), LIP), (*F(u + e * 0.05, back), TOP), (*F(u, back), TOP)], 'green')


def roof_top():
    ring = [F(W0, FRONT + 0.3), F(W1, FRONT + 0.3), F(W1, BACK + 0.3), F(W0, BACK + 0.3)]
    spread(anticlockwise(ring), TOP, 'flat')
    sd = Side(F(W0, BACK + 0.3), F(W1, BACK + 0.3))
    face(sd, 0, sd.L, TOP - 0.3, TOP, 'green')
    under([(W0, BACK), (W1, BACK), (W1, BACK + 0.3), (W0, BACK + 0.3)], TOP - 0.3)
    way = F(0, -1) - O
    for a, b in BAYS:
        oa, ob = a - (1.15 if a == W0 else 0), b + (1.15 if b == W1 else 0)
        mansard((*F(oa, FRONT - 1.0), LIP), (*F(ob, FRONT - 1.0), LIP), (*F(b, FRONT + 0.3), TOP), (*F(a, FRONT + 0.3), TOP), way)
        under([(oa, FRONT - 1.0), (ob, FRONT - 1.0), (ob, FRONT), (oa, FRONT)], LIP - 0.18)
        for u, e in ((a, -1), (b, 1)):                       # the closed side towards the walkways
            if u not in (W0, W1):
                towards(F(e, 0) - O, [(*F(u, FRONT - 1.0), LIP - 0.18), (*F(u, FRONT + 0.3), LIP - 0.18), (*F(u, FRONT + 0.3), TOP), (*F(u, FRONT - 1.0), LIP)], 'green')
    a, b = PIER
    mansard((*F(a, FRONT - 0.2), LIP), (*F(b, FRONT - 0.2), LIP), (*F(b, FRONT + 0.2), TOP), (*F(a, FRONT + 0.2), TOP), way)
    for u, e in ((a, -1), (b, 1)):
        towards(F(e, 0) - O, [(*F(u, FRONT - 0.2), LIP - 0.18), (*F(u, FRONT + 0.3), LIP - 0.18), (*F(u, FRONT + 0.3), TOP), (*F(u, FRONT - 0.2), LIP)], 'green')


def grounds():
    """The white retaining wall along the lot, the steps through it, and the sign by the road."""
    for a, b in ((10.9, -2.3), (-3.7, -21.5)):                # 1.1 m over the lot, by the survey; a gap for the steps
        sd = Side(F(a, -10.5), F(b, -10.5))
        box(sd, 0, sd.L, -0.25, 0, up(56.3), up(58.2), 'white', skip='B')
    post = Side(F(-21.5, -10.45), F(-21.9, -10.45))
    box(post, 0, 0.4, -0.35, 0, up(56.3), up(58.25), 'yellow', skip='B')
    n = 6
    for k in range(n):
        z = up(57.1) + (up(58.25) - up(57.1)) * (k + 1) / n
        sd = Side(F(-2.3, -11.4 + 0.3 * k), F(-3.7, -11.4 + 0.3 * k))
        box(sd, 0, sd.L, -0.3, 0, z - 0.6, z, 'stone', skip='BK')
    ring = [at(x, z) for x, z in ((883.5, -899.4), (884.6, -897.6), (889.5, -898.2), (893.0, -899.4), (893.6, -901.6), (892.6, -904.0), (890.4, -904.6), (886.5, -902.4))]
    mid = sum(ring, Vector((0, 0))) / len(ring)               # the bed of river stones, on its curb
    for p, q in zip(ring, ring[1:] + ring[:1]):
        skyward([(*mid, ground(*mid) + 0.42), (*p, ground(*p) + 0.34), (*q, ground(*q) + 0.34)], 'pebble')
        sd = Side(p, q)
        sd = sd if sd.n.dot(p - mid) > 0 else sd.flip()
        i, j = ground(*sd.a) + 0.38, ground(*sd.b) + 0.38
        quad((*sd.at(0), i - 0.9), (*sd.at(sd.L), j - 0.9), (*sd.at(sd.L), j), (*sd.at(0), i), 'concrete')
    dice = random.Random(1205)
    for k in range(46):
        p = mid.lerp(ring[k % 8].lerp(ring[(k + 1) % 8], dice.random()), 0.93 * math.sqrt(dice.random()))
        r, z = dice.uniform(0.1, 0.24), ground(*p) + 0.34
        tube(p, r, z, z + r * 0.75, 'river' if k % 3 else 'pebble', n=5, r1=r * 0.55)
    for x, z, h in ((889.9, -901.5, 1.5), (889.0, -901.3, 1.35), (888.0, -901.6, 1.45)):      # tall ornamental grass
        p = at(x, z)
        for k in range(15):
            a = k * 2.4
            r, w = 0.18 + 0.3 * (k % 3) / 2, 0.045
            top = p + Vector((math.cos(a), math.sin(a))) * r * 1.7
            base, t = p + Vector((math.cos(a), math.sin(a))) * 0.12, Vector((-math.sin(a), math.cos(a))) * w
            g = ground(*p) + 0.34
            for s in (1, -1):
                poly([(*(base - t * s * 1.5), g), (*(base + t * s * 1.5), g), (*(top + t * s), g + h * (0.8 + 0.1 * (k % 3))), (*(top - t * s), g + h * (0.72 + 0.1 * (k % 3)))], 'reed')
    c = at(888.6, -902.6)
    way = at(894.0, -908.0) - c
    t = Vector((-way.y, way.x)).normalized()
    sd = Side(c - t * 1.35, c + t * 1.35)
    g = outside(sd, None, 0)
    for s in (0.3, 2.4):
        box(sd, s - 0.06, s + 0.06, -0.14, -0.02, g - 0.3, g + 1.5, 'letter', skip='B')
    box(sd, 0, 2.7, -0.02, 0.06, g + 0.75, g + 1.4, 'white')
    text(sd, 1.35, 0.075, g + 1.08, '1205 VALLEYFORD', 0.26, 'letter', width=2.35)
    text(sd.flip(), 1.35, 0.15, g + 1.08, '1205 VALLEYFORD', 0.26, 'letter', width=2.35)
    for x, z, h, r in ((891.4, -900.9, 1.5, 0.4), (890.7, -900.5, 1.1, 0.42), (891.2, -900.2, 0.75, 0.36)):
        p = at(x, z)
        tube(p, r, ground(*p) - 0.3, ground(*p) + h, 'basalt', n=6, r1=r * 0.92)


walls()
roof_top()
grounds()
finish('valleyford', MATS, __file__, high=7.0)
