# The West View Terrace Apartments, 1130 to 1146 NE Markley Drive (decision 0364): five brick buildings on the slope.
#   blender -b --python-exit-code 1 -P west_view.py -- <ground.json> <out.blend> <out.glb> <1130, 1134, 1138, 1142 or 1146>
# Photo (the complex's own picture on WSU's off-campus housing site), from the lot, over the court of 1142: orange-red
#   mottled brick; brown shingled hip roofs with white eaves; white sliding windows, one to a floor in each wing's end, near
#   the court's corner; brown board railings on the walkways and stairs round the court; a white concrete foundation.
# The complex's own plan of its flats (same page): which building has which number, two floors everywhere and a third
#   under the wings of 1138; the flats open onto the court, onto the west side of 1130 and the east side of 1134.
# Aerial view and lidar: each roof's place, turn, eaves and ridges, the lower roofs over the stairs in the courts' corners.
# In no photo: the backs, and both straight buildings (1130, 1134).
import os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('brick', rgb(236, 172, 146)), 'white': ('trim', rgb(252, 246, 234)), 'timber': ('wood', rgb(146, 100, 74)),
    'door': ('trim', rgb(112, 74, 56)), 'roof': ('shingle', rgb(150, 132, 124)), 'under': ('trim', rgb(228, 216, 198)),
    'pale': ('trim', rgb(236, 200, 172)), 'deck': ('wood', rgb(168, 140, 116)), 'stone': ('trim', rgb(206, 202, 194)), 'concrete': ('trim', rgb(222, 218, 208)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
STOREY = 2.6
DICE = random.Random(364)
# middle of the outline and seat; turn (v points west); ends of the roof; eaves; pitch; floors
COURTS = {
    '1146': dict(at=(362.91, -826.91, 34.76), turn=89.52, u=(-17.7, 19.2), v=(-13.5, 7.1), eave=43.05, floors=2),
    '1142': dict(at=(388.83, -809.86, 36.87), turn=89.52, u=(-17.7, 19.2), v=(-13.5, 7.2), eave=44.25, floors=2),
    '1138': dict(at=(364.23, -751.11, 37.18), turn=93.98, u=(-18.5, 19.1), v=(-13.5, 7.3), eave=45.1, floors=3),
}
HALF, PITCH = 6.0, 0.317


def slab(way, pts, t=0.24):
    """One sloping face of a roof: its eave is the line between the first two points, with its white board; `way` is where it faces."""
    skyward(pts, 'roof')
    (ax, ay, az), (bx, by, bz) = pts[:2]
    towards(way, [(ax, ay, az - t), (bx, by, bz - t), (bx, by, bz), (ax, ay, az)], 'white')


def soffit(pts, z):
    """The boards under an eave."""
    skyward([(*p, z) for p in pts], 'under')
    FACES[-1][0].reverse()


def rows(sd, mids, floors, w=1.5, h=1.25, sill=0.95):
    for z in floors:
        for m in mids:
            if z + sill > outside(sd, sd.L * m):
                window(sd, sd.L * m, z, w, h, sill=sill)


def brick(sd, top, f0):
    plain(sd, [(f0 - 0.1, 'concrete'), (top, 'wall')])
    for _ in range(round(sd.L * (top - f0) / 1.5)):                  # the pale bricks among the red
        s, z = DICE.uniform(0.1, sd.L - 0.6), f0 + 0.18 * DICE.randrange(1, int((top - f0) / 0.18) - 1)
        if z > outside(sd, s):
            face(sd, s, s + DICE.uniform(0.3, 0.6), z, z + 0.14, 'pale', 0.012)


def boards(sd, s0, s1, z, z1=None):
    """A railing of three level boards on posts; z1: its height at the far end, along a stair."""
    z1 = z if z1 is None else z1
    for h in (0.28, 0.6, 0.94):
        for s in (sd, sd.flip()):
            a, b, p, q = (s0, s1, z, z1) if s is sd else (sd.L - s1, sd.L - s0, z1, z)
            quad((*s.at(a, 0.02), p + h - 0.1), (*s.at(b, 0.02), q + h - 0.1), (*s.at(b, 0.02), q + h + 0.1), (*s.at(a, 0.02), p + h + 0.1), 'timber')


def post(p, z0, z1):
    sd = Side((p.x - 0.08, p.y - 0.08), (p.x + 0.08, p.y - 0.08))
    box(sd, 0, 0.16, -0.16, 0, z0, z1, 'timber', skip='TB')


def walkway(sd, z, top, deep=1.3, gaps=(), low=None):
    """An open walkway along a wall, its floor at z, posts up to the eaves, and railings but for the gaps (s0, s1)."""
    edge = sd.part(0, sd.L, deep)
    box(sd, 0, sd.L, 0, deep, z - 0.28, z, 'timber', skip='KT')
    skyward([(*sd.at(0), z + 0.01), (*sd.at(sd.L), z + 0.01), (*edge.at(sd.L), z + 0.01), (*edge.at(0), z + 0.01)], 'deck')
    s = 0
    for a, b in sorted(gaps) + [(sd.L, sd.L)]:
        if a - s > 0.3:
            boards(edge, s, a, z)
        s = b
    n = max(1, round(sd.L / 4.2))
    for k in range(n + 1):
        p = edge.at(0.1 + (sd.L - 0.2) * k / n, -0.1)
        post(p, ground(p.x, p.y) - 0.3, top)


def stairs(L, a, b, v0, v1, z0, z1):
    """A straight stair between u = a and b, from v0 (at z0) up to v1 (at z1)."""
    n = max(3, round((z1 - z0) / 0.37))
    for k in range(n):
        y0, y1 = v0 + (v1 - v0) * k / n, v0 + (v1 - v0) * (k + 1) / n
        t = z0 + (z1 - z0) * (k + 1) / n
        towards(L(0, v0) - L(0, v1), [(*L(a, y0), t - 0.16), (*L(b, y0), t - 0.16), (*L(b, y0), t), (*L(a, y0), t)], 'timber')
        skyward([(*L(a, y0), t), (*L(b, y0), t), (*L(b, y1), t), (*L(a, y1), t)], 'deck')
    for u in (a, b):
        sd = Side(L(u, v0), L(u, v1))
        boards(sd, 0, sd.L, z0, z1)
        for s in (sd, sd.flip()):
            p, q = (z0, z1) if s is sd else (z1, z0)
            quad((*s.at(0), p - 0.3), (*s.at(s.L), q - 0.3), (*s.at(s.L), q + 0.05), (*s.at(0), p + 0.05), 'timber')


def court(c):
    """A building round three sides of a court that opens to the west."""
    F, E, H = turned(*c['at'][:2], c['turn']), up(c['eave']), HALF
    (u0, u1), (v0, v1), o = c['u'], c['v'], F(0, 0)
    n, s, r, top = u0 + H, u1 - H, v0 + H, E + PITCH * H            # the three ridges
    W = lambda u, v: F(u, v) - o
    P = lambda u, v, z: (*F(u, v), z)
    slab(W(0, -1), [P(u0, v0, E), P(u1, v0, E), P(s, r, top), P(n, r, top)])
    slab(W(-1, 0), [P(u0, v0, E), P(u0, v1, E), P(n, v1 - H, top), P(n, r, top)])
    slab(W(1, 0), [P(u1, v0, E), P(u1, v1, E), P(s, v1 - H, top), P(s, r, top)])
    slab(W(0, 1), [P(u0, v1, E), P(n + H, v1, E), P(n, v1 - H, top)])
    slab(W(0, 1), [P(s - H, v1, E), P(u1, v1, E), P(s, v1 - H, top)])
    slab(W(1, 0), [P(n + H, v1, E), P(n + H, r + H, E), P(n, r, top), P(n, v1 - H, top)])
    slab(W(-1, 0), [P(s - H, v1, E), P(s - H, r + H, E), P(s, r, top), P(s, v1 - H, top)])
    slab(W(0, 1), [P(n + H, r + H, E), P(s - H, r + H, E), P(s, r, top), P(n, r, top)])
    for ring in ([(u0, v0), (u1, v0), (u1, r + H), (u0, r + H)], [(u0, r + H), (n + H, r + H), (n + H, v1), (u0, v1)], [(s - H, r + H), (u1, r + H), (u1, v1), (s - H, v1)]):
        soffit([F(*p) for p in ring], E - 0.22)
    # the lower bits of roof over the stairs, in the court's two corners
    for e, edge, wide in ((1, n + H, 1.9), (-1, s - H, 1.5)):
        a, b, z = r + H - 0.1, r + H + 3.3, E - PITCH * wide
        slab(W(e, 0), [P(edge + e * wide, b, z), P(edge + e * wide, a, z), P(edge, a, E), P(edge, b, E)])
        for v, w in ((b, 1), (a, -1)):
            towards(W(0, w), [P(edge, v, E - 0.24), P(edge + e * wide, v, z - 0.24), P(edge + e * wide, v, z), P(edge, v, E)], 'white')
        skyward([P(edge + e * wide, b, z - 0.24), P(edge + e * wide, a, z - 0.24), P(edge, a, E - 0.24), P(edge, b, E - 0.24)], 'under')
        FACES[-1][0].reverse()
    zt = E - 0.2
    fl = [zt - STOREY * (c['floors'] - i) for i in range(c['floors'])]
    f0, deep, lap = fl[0], 1.4, 0.55
    wn, ws, wb = n + H - deep, s - H + deep, r + H - deep             # the walls behind the walkways
    back = Side(F(u1 - lap, v0 + lap), F(u0 + lap, v0 + lap))
    north, south = Side(F(u0 + lap, v0 + lap), F(u0 + lap, v1 - lap)), Side(F(u1 - lap, v1 - lap), F(u1 - lap, v0 + lap))
    endn, ends = Side(F(u0 + lap, v1 - lap), F(wn, v1 - lap)), Side(F(ws, v1 - lap), F(u1 - lap, v1 - lap))
    inn, ins, bar = Side(F(wn, v1 - lap), F(wn, wb)), Side(F(ws, wb), F(ws, v1 - lap)), Side(F(wn, wb), F(ws, wb))
    for sd in (back, north, south, endn, ends, inn, ins, bar):
        brick(sd, zt, f0)
    rows(back, (0.07, 0.19, 0.31, 0.43, 0.57, 0.69, 0.81, 0.93), fl)
    for sd in (north, south):
        rows(sd, (0.14, 0.38, 0.62, 0.86), fl)
    rows(endn, (0.72,), fl)
    rows(ends, (0.28,), fl)
    for i, z in enumerate(fl):
        for sd, mids in ((inn, (0.16, 0.74)), (ins, (0.26, 0.84)), (bar, (0.12, 0.88))):
            for m in mids:
                if z + 0.5 > outside(sd, sd.L * m, 0.6):
                    door(sd, sd.L * m, max(z, outside(sd, sd.L * m, 0.6)) + 0.03)
        rows(inn, (0.42,), [z], 1.6)
        rows(ins, (0.58,), [z], 1.6)
        rows(bar, (0.34, 0.66), [z], 1.7)
    for i, z in enumerate(fl[1:], 1):
        if z < outside(bar, None, 1.0) + 0.5:
            continue
        walkway(inn, z, zt, gaps=[(inn.L - 2.9, inn.L)])
        walkway(ins, z, zt, gaps=[(0, 2.9)])
        walkway(bar, z, zt, gaps=[(0, 2.9), (bar.L - 2.9, bar.L)])
        if z - STOREY < outside(bar, None, 2.0) - 1.4:
            continue
        for a, b in ((wn + 1.4, wn + 2.6), (ws - 2.6, ws - 1.4)):        # down from the corner of the walkway towards the lot
            g = max(z - STOREY, ground(*F((a + b) / 2, wb + 6.0)))
            stairs(F, a, b, wb + 1.4 + (z - g) * 1.25, wb + 1.4, g, z)
    if c is COURTS['1142']:                                          # the slatted fences at the mouth of its court
        for a, b in ((wn, wn + 2.4), (ws - 2.4, ws)):
            sd = Side(F(a, v1 - lap - 0.3), F(b, v1 - lap - 0.3))
            z = max(outside(sd, s, o) for s in (0, sd.L) for o in (-0.5, 0.5)) + 0.5
            boards(sd, 0, sd.L, z)
            boards(sd, 0, sd.L, z + 0.16)
            for s in (0.1, sd.L - 0.1):
                post(sd.at(s), z - 1.4, z + 1.25)


def straight(at, turn, u, ridge, eaves, hip, floors, doors):
    """A straight building: ridge (v, height), eaves ((v, height) low side first), `hip` for sloping ends; `doors` is the
    side (1 or -1 along v) with the walkway."""
    place(*at)
    F = turned(*at[:2], turn)
    o, (u0, u1) = F(0, 0), u
    W = lambda a, b: F(a, b) - o
    vr, zr = ridge[0], up(ridge[1])
    P = lambda a, b, z: (*F(a, b), z)
    h = 5.3 if hip else 0
    for (v, z), e in zip(eaves, (-1, 1)):
        slab(W(0, e), [P(u0, v, up(z)), P(u1, v, up(z)), P(u1 - h, vr, zr), P(u0 + h, vr, zr)])
    low = up(min(z for _, z in eaves))
    (va, za), (vb, zb) = eaves
    zt = low - 0.18
    for e, a, b in ((-1, u0, u0 + h), (1, u1, u1 - h)):
        if hip:
            slab(W(e, 0), [P(a, va, up(za)), P(a, vb, up(zb)), P(b, vr, zr)])
        else:
            w = a - e * 0.35
            towards(W(e, 0), [P(w, va + 0.5, zt - 0.1), P(w, vb - 1.6, zt - 0.1), P(w, vb - 1.6, up(zb) + 0.1), P(w, vr, zr - 0.25), P(w, va + 0.5, up(za))], 'wall')
            for v, z in ((va, up(za)), (vb, up(zb))):
                towards(W(e, 0), [P(a, v, z - 0.24), P(a, vr, zr - 0.24), P(a, vr, zr), P(a, v, z)], 'white')
            for (v, z) in ((va, up(za)), (vb, up(zb))):
                skyward([P(w, v, z - 0.24), P(w, vr, zr - 0.24), P(a, vr, zr - 0.24), P(a, v, z - 0.24)], 'under')
                FACES[-1][0].reverse()
    soffit([F(u0 + 0.4, va), F(u1 - 0.4, va), F(u1 - 0.4, vb), F(u0 + 0.4, vb)], zt + 0.02)
    fl = [up(f) for f in floors]
    wa, wb = (va + 0.5, vb - 1.6) if doors > 0 else (va + 1.6, vb - 0.5)
    lap = 0.35 if not hip else 0.55
    a, b = u0 + lap, u1 - lap
    front, back = (Side(F(a, wb), F(b, wb)), Side(F(b, wa), F(a, wa)))
    e0, e1 = Side(F(a, wa), F(a, wb)), Side(F(b, wb), F(b, wa))
    if doors < 0:
        front, back = back, front
    for sd in (front, back, e0, e1):
        brick(sd, zt, fl[0])
    rows(back, (0.07, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.93), fl)
    rows(e0, (0.3,), fl)
    rows(e1, (0.7,), fl)
    for i, z in enumerate(fl):
        for m in ((0.1, 0.35, 0.6, 0.85) if i == 0 or hip else (0.16, 0.5, 0.84)):
            door(front, front.L * m, max(z, outside(front, front.L * m, 0.5)) + 0.03)
            rows(front, (m + 0.1,), [z], 1.6)
    z = fl[1]
    walkway(front, z, zt, gaps=[(0, 1.3)])
    edge = front.part(0, front.L, 1.3)
    L = lambda u, v: front.at(u, v)
    g = max(fl[0], ground(*L(-1.5, 0.7)))
    stairs(lambda p, q: front.at(q, p), 0.15, 1.3, -(z - g) * 1.25, 0.0, g, z)


if __name__ == '__main__':
    k = ARGS[3]
    if k in COURTS:
        place(*COURTS[k]['at'])
        court(COURTS[k])
    elif k == '1130':
        straight((425.49, -810.29, 43.57), 90.45, (-11.4, 13.6), (-4.9, 52.65), ((-10.3, 51.1), (2.2, 50.85)), False, (45.0, 47.7), 1)
    else:
        straight((396.0, -748.07, 42.18), 89.8, (-15.6, 14.6), (-0.7, 50.05), ((-6.1, 48.45), (5.4, 48.35)), True, (43.0, 45.6), -1)
    finish('west_view_' + k, MATS, __file__, high=6.0)
