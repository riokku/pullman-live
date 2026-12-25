# Builds Whitcom 911's building on Northeast Hopkins Court for Pullman Live, and the one behind it to the
# north (decision 0244): tan walls, white trim, blue corner towers and red-brown hipped roofs.
#
# Every roof's edges, ridge and height come from the 2024 lidar survey's own points. The west and south walls were
# read off the Port of Whitman's 2025 photo and its older one, both lined up with those roofs:
#   - the entrance set across the south-west corner, the two roller doors, the narrow window in each face of the
#     tower, the high windows and the small lower roof on the south side;
#   - the north building's own tower, its windows and its open gable to the south.
# (The teal-green roof in the Port's photo is another building, across the street at 2255.)
# Estimates: the walls facing east, north and into the little yard.
#
# usage: python -I whitcom_911.py <ground.json> <out.blend> <out.glb> <whitcom_911 | whitcom_north>
#   ground.json from node tools/landmark-footprint.mjs "Whitcom 911" --grid 3 --margin 28 --json (or --at 716.22,-2260.18)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

NAME = ARGS[3]
CX, CZ, SEAT = {'whitcom_911': (711.8, -2222.86, 61.52), 'whitcom_north': (716.22, -2260.18, 61.5)}[NAME]
MATS = {
    'wall': ('trim', rgb(236, 208, 170)),
    'base': ('stone', rgb(190, 164, 132)),
    'white': ('trim', rgb(240, 238, 230)),
    'tower': ('siding', rgb(132, 182, 208)),
    'tower2': ('siding', rgb(108, 158, 186)),
    'roof': ('slate', rgb(120, 82, 76)),
    'ridge': ('slate', rgb(136, 96, 88)),
    'under': ('trim', rgb(196, 188, 174)),
    'frame': ('iron', rgb(236, 234, 226)),
    'dark': ('iron', rgb(66, 64, 62)),
    'door': ('trim', rgb(108, 150, 172)),
    'dock': ('siding', rgb(222, 222, 218)),
    'line': ('iron', rgb(110, 112, 112)),
    'kit': ('iron', rgb(176, 182, 188)),
    'post': ('trim', rgb(228, 190, 62)),
    'shed': ('siding', rgb(238, 239, 238)),
    'bin': ('siding', rgb(62, 158, 142)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}


def at(x, z):
    return Vector((x - CX, CZ - z))


def up(h):
    """A height in the survey (metres above 696 m), in the model's metres."""
    return h - SEAT


def side(a, b):
    return Side(at(*a), at(*b))


def hip(x0, x1, z0, z1, eave, top, gables=''):
    """A hipped roof from its eaves' edges on the map. Its ridge runs the longer way; `gables` names the ends (N, S, E, W) left open."""
    a, b = at(x0, z1), at(x1, z0)
    X0, Y0, X1, Y1 = a.x, a.y, b.x, b.y
    e, t = up(eave), up(top)
    wide = X1 - X0 >= Y1 - Y0
    h = min(X1 - X0, Y1 - Y0) / 2
    if wide:
        ym = (Y0 + Y1) / 2
        p, q = Vector((X0 + (0 if 'W' in gables else h), ym)), Vector((X1 - (0 if 'E' in gables else h), ym))
        ends = (('W', p, (X0, Y1), (X0, Y0)), ('E', q, (X1, Y0), (X1, Y1)))
        long = (((X0, Y0), (X1, Y0), q, p), ((X1, Y1), (X0, Y1), p, q))
    else:
        xm = (X0 + X1) / 2
        p, q = Vector((xm, Y0 + (0 if 'S' in gables else h))), Vector((xm, Y1 - (0 if 'N' in gables else h)))
        ends = (('S', p, (X0, Y0), (X1, Y0)), ('N', q, (X1, Y1), (X0, Y1)))
        long = (((X1, Y0), (X1, Y1), q, p), ((X0, Y1), (X0, Y0), p, q))
    sag = 0.05                                 # the ridge dips a touch in the middle
    m = (p + q) / 2
    for A, B, Q, P in long:
        am = (Vector(A) + Vector(B)) / 2
        if (Vector(Q) - Vector(P)).length > 1.0:
            poly([(*A, e), (*am, e), (*m, t - sag), (*P, t)], 'roof')
            poly([(*am, e), (*B, e), (*Q, t), (*m, t - sag)], 'roof')
        elif (Vector(Q) - Vector(P)).length > 0.05:
            poly([(*A, e), (*B, e), (*Q, t), (*P, t)], 'roof')
        else:
            poly([(*A, e), (*B, e), (*Q, t)], 'roof')
    for name, r, A, B in ends:
        if name not in gables:
            poly([(*A, e), (*B, e), (*r, t)], 'roof')
        else:                                  # the gable's wall and its sloping white boards, set back under the eaves
            d = (Vector((0, 1)) if name == 'S' else Vector((0, -1)) if name == 'N' else Vector((1, 0)) if name == 'W' else Vector((-1, 0)))
            A2, B2, r2 = Vector(A) + d * 0.5, Vector(B) + d * 0.5, r + d * 0.5
            poly([(*A2, e - 0.1), (*B2, e - 0.1), (*r2, t - 0.1)], 'wall')
            for u, v, zu, zv in ((Vector(A), r, e, t), (r, Vector(B), t, e)):
                quad((*u, zu - 0.24), (*v, zv - 0.24), (*v, zv), (*u, zu), 'white')
                quad((*u, zu - 0.24), (*(u + d * 0.5), zu - 0.24), (*(v + d * 0.5), zv - 0.24), (*v, zv - 0.24), 'under')
    ring = [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]
    for k, name in enumerate('SENW'):
        if name in gables: continue
        A, B = ring[k], ring[(k + 1) % 4]
        quad((*A, e - 0.24), (*B, e - 0.24), (*B, e), (*A, e), 'white')
    poly([(x, y, e - 0.24) for x, y in ring[::-1]], 'under')


def walls(sd, top, wins=(), holes=(), mat='wall', base=True, shift=0):
    """A wall with white-framed windows, [(middle, sill, wide, high), ...], over a stone foot. Those the ground would cover are left out."""
    hs = [(s - w / 2, s + w / 2, z, z + h) for s, z, w, h in wins]
    hs = [h for h in hs if max(ground(*sd.at(s, 0.6)) for s in h[:2]) < h[2] + 0.1]
    holed(sd, ZB, top, hs + list(holes), mat, step=14)
    for k, h in enumerate(hs):
        casing(sd, h)
        glazing(sd, *h, 2 if h[1] - h[0] > 0.9 else 1, 1, glass='glass' if (k * 5 + shift) % 7 < 4 else 'glass_dark', depth=0.12, wall_mat='white', bar=0.08)
    if base:
        cuts = sorted((h[0], h[1]) for h in holes)
        s = 0.0
        for a, b in cuts + [(sd.L, sd.L)]:
            if a - s > 0.2:
                g = max(ground(*sd.at(q, 0.3)) for q in (s, a))
                face(sd, s, a, ZB, g + 0.55, 'base', 0.05)
                quad((*sd.at(s, 0.05), g + 0.55), (*sd.at(a, 0.05), g + 0.55), (*sd.at(a), g + 0.55), (*sd.at(s), g + 0.55), 'white')
            s = max(s, b)


def casing(sd, h, w=0.13):
    """The white boards round an opening."""
    s0, s1, z0, z1 = h
    for a, b, c, d in ((s0 - w, s1 + w, z1, z1 + w), (s0 - w, s1 + w, z0 - w, z0), (s0 - w, s0, z0, z1), (s1, s1 + w, z0, z1)):
        face(sd, a, b, c, d, 'white', 0.04)


def corner(x, z, z0, z1, mat='white', w=0.32):
    p = at(x, z)
    box(Side(p + Vector((-w / 2, 0)), p + Vector((w / 2, 0))), 0, w, -w / 2, w / 2, z0, z1, mat, skip='TB')


def doorway(sd, h, glass=True, mat='door'):
    casing(sd, h)
    if glass: glass_doors(sd, h[0], h[1], h[2], h[3] - h[2], pairs=1 if h[1] - h[0] > 1.4 else 1, wall_mat='white')
    else: solid_door(sd, h[0], h[1], h[2], h[3] - h[2], mat=mat, wall_mat='white')


def whitcom_911():
    f = up(61.7)
    sill = up(62.75)
    # ---- the wing across the back, with the roller doors
    e = up(64.8)
    W, S = side((709.3, -2243.1), (709.3, -2233.2)), side((709.3, -2233.2), (714.2, -2233.2))
    rolls = [(4.9, 7.05, 0.02, up(64.05)), (7.35, 9.5, 0.02, up(64.05))]
    walls(W, e, (), rolls)
    for r in rolls:
        casing(W, r)
        roll_door(W, *r, wall_mat='white')
    walls(S, e, [(1.2, sill, 1.1, 1.25), (3.3, sill, 1.1, 1.25)], shift=1)
    yard = side((714.2, -2233.2), (714.2, -2225.4))
    way = (1.4, 2.4, f, f + 2.15)
    walls(yard, e, [(4.6, sill, 1.2, 1.2)], [way])
    doorway(yard, way, glass=False)
    N = side((724.9, -2243.1), (709.3, -2243.1))
    walls(N, e, [(s, up(63.0) if s > 4 else up(63.7), 1.2, 1.1) for s in (3.0, 6.4, 9.8, 13.0)], shift=2)
    E = side((724.9, -2225.4), (724.9, -2243.1))
    walls(E, e, [(s, up(63.55), 1.3, 1.0) for s in (3.0, 6.2, 9.4, 14.6)], shift=1)
    hip(708.4, 725.4, -2243.7, -2232.6, 65.0, 66.2)
    hip(713.35, 725.38, -2238.4, -2224.5, 64.98, 66.12, gables='NS')
    hip(715.0, 722.4, -2243.72, -2237.0, 65.02, 65.85, gables='S')
    # ---- the tall block
    t = up(67.45)
    TW, TS = side((709.6, -2225.4), (709.6, -2216.4)), side((709.6, -2216.4), (724.9, -2216.4))
    TE, TN = side((724.9, -2216.4), (724.9, -2225.4)), side((724.9, -2225.4), (709.6, -2225.4))
    high = up(66.3)
    walls(TW, t, [(2.2, high, 1.2, 0.75), (4.9, high, 0.5, 0.6)], base=False)
    d = (12.6, 13.6, up(62.25), up(64.4))
    walls(TS, t, [(6.95, high, 1.9, 0.75), (10.3, high, 1.9, 0.75), (5.9, sill, 1.0, 1.15), (8.1, sill, 1.7, 1.15)], [d], shift=1)
    doorway(TS, d, glass=False)
    walls(TE, t, [(2.4, high, 1.4, 0.75), (6.4, high, 1.4, 0.75), (4.4, up(63.7), 1.6, 1.1)], shift=2)
    walls(TN, t, [(4.0, high, 1.4, 0.75), (8.0, high, 1.4, 0.75)], base=False, shift=3)
    hip(708.75, 725.5, -2226.0, -2215.8, 67.65, 68.85)
    for x, z in ((709.6, -2225.4), (724.9, -2216.4), (724.9, -2225.4)): corner(x, z, -0.5, t, 'tower')
    # the lower roof along its south side, on blue posts
    P = side((715.2, -2216.4), (725.1, -2216.4))
    a, b, A, B = P.at(0), P.at(P.L), P.at(0, 1.75), P.at(P.L, 1.75)
    z0, z1 = up(65.05), up(65.65)
    quad((*A, z0), (*B, z0), (*b, z1), (*a, z1), 'roof')
    quad((*A, z0 - 0.22), (*B, z0 - 0.22), (*B, z0), (*A, z0), 'white')
    quad((*a, z0 - 0.22), (*b, z0 - 0.22), (*B, z0 - 0.22), (*A, z0 - 0.22), 'under')
    poly([(*a, z0 - 0.22), (*A, z0 - 0.22), (*A, z0), (*a, z1)], 'white')
    poly([(*B, z0 - 0.22), (*b, z0 - 0.22), (*b, z1), (*B, z0)], 'white')
    for s in (0.3, 4.9, 9.6): box(P, s - 0.12, s + 0.12, 1.45, 1.69, -0.4, z0 - 0.2, 'tower', skip='TB')
    # ---- the blue tower
    q = [(708.4, -2217.2), (708.4, -2213.1), (713.5, -2213.1), (713.5, -2217.2)]
    ts = [side(q[i], q[(i + 1) % 4]) for i in range(4)]
    for i, w in ((0, [(2.05, up(65.6), 0.75, 1.55)]), (1, [(2.55, up(65.6), 0.8, 1.55)]), (2, [(2.0, up(65.6), 0.75, 1.55)]), (3, [])):
        walls(ts[i], t, w, mat='tower', base=False)
        for z in (up(64.9), up(65.05)): face(ts[i], 0, ts[i].L, z, z + 0.05, 'tower2', 0.012)
    for x, z in q: corner(x, z, -0.5, t)
    hip(707.75, 714.15, -2217.9, -2212.45, 67.66, 68.3)
    # ---- the low wing in front, its entrance set across the corner
    lw = [(701.9, -2225.3), (701.9, -2218.2), (700.2, -2216.4), (702.7, -2213.9), (703.6, -2214.8), (708.4, -2214.8)]
    L = [side(p, r) for p, r in zip(lw, lw[1:])]
    e = up(64.45)
    walls(L[0], e, [(1.0, sill, 1.1, 1.2), (4.1, sill, 1.3, 1.2)])
    walls(L[1], e)
    way = (0.55, L[2].L - 0.55, f - 0.02, f + 2.35)
    walls(L[2], e, (), [way], mat='white', base=False)
    glazing(L[2], *way, 3, [0.92], depth=0.12, wall_mat='white', glass='glass')
    walls(L[3], e, base=False)
    walls(L[4], e, [(1.2, sill, 1.3, 1.2), (3.4, sill, 1.2, 1.2)], shift=1)
    walls(side((709.6, -2225.3), (701.9, -2225.3)), e, [(2.6, sill, 1.2, 1.2), (5.6, sill, 1.2, 1.2)], shift=2)
    for x, z in (lw[0], lw[2], lw[3]): corner(x, z, -0.5, e)
    hip(701.1, 712.5, -2226.0, -2214.1, 64.62, 65.95, gables='E')
    A, B = at(699.5, -2216.35), at(702.75, -2213.1)            # the entrance's own eave, running back into the hip
    n = (B - A).normalized()
    n = Vector((-n.y, n.x))
    C, D = B + n * 2.9, A + n * 2.9
    lo, hi_ = up(64.62), up(65.06)
    quad((*A, lo), (*B, lo), (*C, hi_), (*D, hi_), 'roof')
    quad((*A, lo - 0.24), (*B, lo - 0.24), (*B, lo), (*A, lo), 'white')
    quad((*B, lo - 0.24), (*C, lo - 0.24), (*C, hi_), (*B, lo), 'white')
    quad((*D, lo - 0.24), (*A, lo - 0.24), (*A, lo), (*D, hi_), 'white')
    quad((*D, lo - 0.24), (*C, lo - 0.24), (*B, lo - 0.24), (*A, lo - 0.24), 'under')
    for sd, s, z in ((L[2], 0.3, 63.9), (L[2], L[2].L - 0.3, 63.9), (W, 4.6, 64.0), (W, 9.75, 64.0), (TS, 12.2, 64.6), (E, 11.8, 64.4), (yard, 0.9, 64.2)): lamp(sd, s, up(z))
    for z in (-2243.0, -2238.6, -2236.0, -2233.2):               # the yellow posts by the roller doors
        p = at(708.3, z)
        tube(p, 0.09, ground(*p) - 0.3, ground(*p) + 1.0, 'post', n=6)
    for x, z in ((713.2, -2239.6), (720.4, -2236.0)): vent(at(x, z), up(65.6), h=0.75, r=0.16)
    b = at(726.6, -2240.2)
    g = ground(*b)
    box(Side(b + Vector((-0.8, 0)), b + Vector((0.8, 0))), 0, 1.6, -0.9, 0.9, g - 0.3, g + 1.5, 'bin', skip='B')


def whitcom_north():
    f = 0.08
    sill = up(62.8)
    e, w = up(64.5), up(64.55)
    M = side((713.9, -2274.2), (713.9, -2259.9))
    d = (3.2, 4.3, f, f + 2.15)
    walls(M, e, [(1.4, sill, 0.9, 1.2), (6.9, sill, 1.6, 1.2), (10.6, sill, 1.3, 1.2)], [d])
    doorway(M, d, glass=False)
    lw = side((708.3, -2254.9), (708.3, -2249.9))
    walls(lw, w, [(2.3, sill, 1.3, 1.2)])
    S = side((708.3, -2249.9), (724.9, -2249.9))
    d = (10.7, 11.7, up(61.95), up(64.1))
    walls(S, e, [(2.0, sill, 1.1, 1.2), (5.1, sill, 1.7, 1.2), (8.5, sill, 1.1, 1.2), (13.6, up(63.1), 1.6, 1.1)], [d], shift=1)
    doorway(S, d, glass=False)
    walls(side((724.9, -2249.9), (724.9, -2274.2)), e, [(s, up(63.5), 1.4, 0.95) for s in (3.0, 7.4, 11.8, 16.2, 20.6)], shift=2)
    walls(side((724.9, -2274.2), (713.9, -2274.2)), e, [(3.2, up(63.3), 1.3, 1.0), (7.8, sill, 1.3, 1.2)], shift=3)
    for x, z in ((708.3, -2249.9), (724.9, -2249.9), (724.9, -2274.2), (713.9, -2274.2)): corner(x, z, -0.5, e)
    hip(713.2, 725.55, -2274.75, -2249.25, 64.75, 66.55, gables='NS')
    hip(707.4, 720.0, -2261.0, -2249.3, 64.78, 66.3, gables='E')
    # the blue tower
    q = [(708.4, -2259.9), (708.4, -2254.9), (713.2, -2254.9), (713.2, -2259.9)]
    ts = [side(q[i], q[(i + 1) % 4]) for i in range(4)]
    t = up(66.7)
    walls(ts[0], t, [(2.5, up(65.2), 1.1, 0.95), (2.5, sill, 1.6, 1.15)], mat='tower', base=False)
    walls(ts[1], t, mat='tower', base=False)
    walls(ts[2], t, mat='tower', base=False)
    walls(ts[3], t, [(2.4, up(65.2), 1.1, 0.95), (2.4, sill, 1.3, 1.15)], mat='tower', base=False)
    for sd in ts: face(sd, 0, sd.L, up(64.55), up(64.68), 'white', 0.03)
    for x, z in q: corner(x, z, -0.5, t)
    hip(707.75, 713.85, -2260.5, -2254.3, 66.88, 67.85)
    for sd, s, z in ((M, 2.8, 64.0), (S, 12.1, 64.2), (ts[0], 0.6, 64.0)): lamp(sd, s, up(z))
    for x, z in ((721.4, -2262.0), (721.6, -2259.6)): vent(at(x, z), up(65.8), h=0.75, r=0.16)
    # the white equipment shelter at the foot of the radio mast
    a = at(720.0, -2276.4)
    sd = Side(a, a + Vector((5.6, 0)))
    box(sd, 0, 5.6, -2.8, 0, -0.6, up(64.6), 'shed', skip='B')
    box(sd, -0.12, 5.72, -2.92, 0.12, up(64.6), up(64.78), 'kit', skip='B')
    face(sd, 0.8, 1.8, 0.1, 2.2, 'line', 0.02)


FOOT[0] = 0.0
globals()[NAME]()
finish(NAME, MATS, __file__, high=6.5, floor=0.1)
