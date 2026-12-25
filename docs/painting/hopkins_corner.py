# Builds the three flat-roofed buildings at the west corner of Northeast Hopkins Court for Pullman Live
# (decision 0244): SEL University, the unnamed white building south of it, and 2345 NE Hopkins Court.
#
# Where everything stands was measured, not guessed. The 2024 lidar survey's own points give each roof's edges and
# height. The Port of Whitman's 2025 photo from the south-west and an older one from the west were lined up with
# those roofs, which gives the spot each was taken from, so every wall in them could be read off square on.
#   - SEL University: white walls between navy corners under a deep navy band; the west and south windows; the
#     white canopies and the four white fins; the roof's long rooflights and machines; the canopy at the upper
#     east door.
#   - the building south of it: two rows of small windows all along the west and south, the middle of the west
#     wall standing 1.2 m forward, the thin navy edge, the three navy awnings, the roof machines, the white tank.
#   - 2345: ribbed light blue walls under a deep teal band, the brick entrance, the blue doors, the pair of slim
#     evergreens, the two containers behind, the white wall along the bank.
# Estimates: the north and east walls (no photo shows them) and what is under the awnings.
#
# usage: python -I hopkins_corner.py <ground.json> <out.blend> <out.glb> <sel_university | hopkins_south | hopkins_2345>
#   ground.json from node tools/landmark-footprint.mjs "SEL University" --grid 3 --margin 28 --json
#   (or --at 711.95,-2102.8 and --at 754.17,-2234.77 for the other two)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

NAME = ARGS[3]
# The model's origin on the map, and the height of its Z = 0 in metres above 696 m, where the survey's heights below start.
CX, CZ, SEAT = {'sel_university': (712.78, -2145.42, 62.1), 'hopkins_south': (711.95, -2102.8, 62.23), 'hopkins_2345': (754.17, -2234.77, 65.76)}[NAME]
MATS = {
    'wall': ('flat_roof', rgb(238, 250, 255)),
    'joint': ('flat_roof', rgb(214, 224, 228)),
    'white': ('flat_roof', rgb(240, 252, 255)),
    'navy': ('siding', rgb(28, 62, 140)),
    'navy2': ('siding', rgb(20, 46, 108)),
    'cap': ('trim', rgb(36, 68, 136)),
    'awning': ('siding', rgb(48, 84, 138)),
    'pale': ('siding', rgb(170, 214, 228)),
    'pale2': ('siding', rgb(142, 192, 208)),
    'teal': ('siding', rgb(78, 142, 158)),
    'teal2': ('siding', rgb(60, 118, 134)),
    'brick': ('brick', rgb(142, 120, 116)),
    'flat': ('flat_roof', rgb(236, 248, 255)),
    'cap2': ('trim', rgb(214, 214, 210)),
    'under': ('trim', rgb(204, 204, 200)),
    'frame': ('iron', rgb(62, 66, 70)),
    'door': ('trim', rgb(214, 216, 214)),
    'blue': ('trim', rgb(58, 122, 176)),
    'kit': ('iron', rgb(176, 182, 188)),
    'line': ('iron', rgb(92, 96, 98)),
    'concrete': ('trim', rgb(206, 201, 190)),
    'sky': ('trim', rgb(196, 204, 206)),
    'cypress': ('trim', rgb(74, 104, 62)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}


def at(x, z):
    """A spot on the map, in the model's metres."""
    return Vector((x - CX, CZ - z))


def up(h):
    """A height in the survey, in the model's metres."""
    return h - SEAT


def side(a, b):
    return Side(at(*a), at(*b))


def above(sd, s0, s1):
    """The highest ground along a stretch of wall."""
    return max(ground(*sd.at(s, 0.6)) for s in (s0, (s0 + s1) / 2, s1))


def walls(sd, top, wins=(), holes=(), every=4.65, low='wall', shift=0):
    """A wall up to `top` with small windows, [(middle, sill, wide, high), ...]; `holes` are filled in by hand.
    Windows the ground would cover are left out, and about half are lit at night."""
    hs = [(s - w / 2, s + w / 2, z, z + h) for s, z, w, h in wins]
    hs = [h for h in hs if above(sd, *h[:2]) < h[2] + 0.1]
    holed(sd, ZB, top, hs + list(holes), low, step=14)
    for k, h in enumerate(hs):
        window(sd, *h, 2 if h[1] - h[0] > 1.1 else 1, 1, wall_mat='white', glass='glass' if (k * 5 + shift) % 7 < 4 else 'glass_dark', depth=0.2)
    if every: joints(sd, max(0, above(sd, 0, sd.L) - 4), top, every, skip=hs + list(holes))


def slab(sd, s0, s1, out, z, mat, t=0.22, drop=0.0, props=0.0):
    """A canopy: a slab `out` metres deep, `drop` lower at its front, on two side panels `props` tall if given."""
    a, b, A, B = sd.at(s0), sd.at(s1), sd.at(s0, out), sd.at(s1, out)
    y = z - drop
    quad((*A, y), (*B, y), (*b, z), (*a, z), mat)
    quad((*A, y - t), (*B, y - t), (*B, y), (*A, y), mat)
    quad((*a, z - t), (*b, z - t), (*B, y - t), (*A, y - t), 'under')
    quad((*a, z - t), (*A, y - t), (*A, y), (*a, z), mat)
    quad((*B, y - t), (*b, z - t), (*b, z), (*B, y), mat)
    if props:
        for s in (s0 + 0.05, s1 - 0.05):
            tri = [(*sd.at(s, 0), z - t - props), (*sd.at(s, out - 0.1), y - t), (*sd.at(s, 0), z - t)]
            poly(tri, mat)
            poly([(*(Vector(p[:2]) + sd.t * 0.02), p[2]) for p in tri[::-1]], mat)


flat = Frame((0, 0), 0)


def machines(top, spots):
    for x, z, w, d, h in spots:
        p = at(x, z)
        plant(flat, p.x, -p.y, w, d, top, h)


def rooflights(top, spots):
    for x, z, w, d in spots:
        p = at(x, z)
        skylight(flat, p.x, -p.y, top, w=w, d=d)


def on_ground(x, z, w, d, h, mat):
    """A box standing on the ground."""
    p = at(x, z)
    g = min(ground(p.x + i, p.y + j) for i in (-w / 2, w / 2) for j in (-d / 2, d / 2))
    box(Side(p + Vector((-w / 2, 0)), p + Vector((w / 2, 0))), 0, w, -d / 2, d / 2, g - 0.3, ground(p.x, p.y) + h, mat, skip='B')


# ---- SEL University ----------------------------------------------------------------------------------------------------
def sel_university():
    X0, X1, Z0, Z1 = 699.4, 723.95, -2157.9, -2134.65
    top, band = up(70.55), up(69.0)
    NW, SW, SE, NE = (X0, Z0), (X0, Z1), (X1, Z1), (X1, Z0)
    W, S, E, N = side(NW, SW), side(SW, SE), side(SE, NE), side(NE, NW)
    f, low, high = 0.05, up(63.15), up(67.2)
    door = (10.65, 12.55, f, f + 2.35)
    south_door = (6.4, 8.3, 0.12, 2.42)
    upper = up(66.2) + 0.06
    east_door = (6.4, 8.2, upper, upper + 2.25)
    walls(W, band, [(3.35, high, 1.7, 1.1), (8.35, high, 1.7, 1.1), (11.6, high, 1.7, 1.1), (14.8, high, 1.7, 1.1), (21.55, high, 1.4, 1.1),
                    (4.2, low, 0.65, 1.05), (8.35, low, 1.7, 1.05), (14.8, low, 1.7, 1.05), (21.55, low, 1.4, 1.05)], [door], every=0)
    walls(S, band, [(7.85, high, 1.6, 1.1), (12.5, high, 1.6, 1.1), (17.2, high, 1.6, 1.1), (12.5, up(63.8), 1.5, 1.0), (17.2, up(64.9), 1.5, 0.75)], [south_door], every=0, shift=2)
    walls(E, band, [(s, high, 1.6, 1.1) for s in (3.6, 11.4, 15.6, 19.8)], [east_door], every=4.65, shift=1)
    walls(N, band, [(s, high, 1.6, 1.1) for s in (4.8, 9.5, 14.2, 18.9)], every=4.65, shift=3)
    glass_doors(W, *door[:2], f, 2.3, pairs=1)
    glass_doors(S, *south_door[:2], south_door[2], 2.25, pairs=1)
    glass_doors(E, *east_door[:2], upper, 2.2, pairs=1)
    # the navy corners stand a hand proud of the white walls, open where a window is
    for sd, s0, s1, hs in ((W, -0.12, 2.45, []), (W, 20.75, W.L + 0.12, [(20.85, 22.25, high, high + 1.1), (20.85, 22.25, low, low + 1.05)]),
                           (S, -0.12, 1.75, []), (S, 21.1, S.L + 0.12, []), (E, -0.12, 2.4, []), (E, E.L - 2.4, E.L + 0.12, []), (N, -0.12, 2.4, []), (N, N.L - 2.4, N.L + 0.12, [])):
        holed(sd, ZB, band, hs, 'navy', s0, s1, step=14, out=0.12)
        for s, turned in ((s0, True), (s1, False)):
            if 0 < s < sd.L:
                a, b = (*sd.at(s, 0), ZB), (*sd.at(s, 0.12), ZB)
                q = [a, b, (*b[:2], band), (*a[:2], band)]
                poly(q if turned else q[::-1], 'navy2')
    for sd in (W, S, E, N):                    # the deep band round the top
        o = 0.22
        for k in range(2):
            face(sd, -o + k * (sd.L / 2 + o), sd.L / 2 + k * (sd.L / 2 + o), band, top - 0.2, 'navy', o)
        quad((*sd.at(-o, o), band), (*sd.at(0, 0), band), (*sd.at(sd.L, 0), band), (*sd.at(sd.L + o, o), band), 'navy2')
        ribs(sd, 0, sd.L, band, top - 0.22, 'navy2', step=3.0, w=0.05, out=o + 0.012)
    ring = [tuple(at(*p)) for p in (NW, SW, SE, NE)]
    parapet(ring, top, up(69.9), 'navy', 'white', w=0.3, over=0.26, lip=0.24, roof_mat=None)
    IN = inset(ring, 0.3)
    ridge = [(at(711.6, 0).x, IN[0][1]), (at(711.6, 0).x, IN[1][1])]      # a low ridge down the middle, as surveyed
    e, r = up(70.0), up(70.5)
    poly([(*IN[1], e), (*ridge[1], r), (*ridge[0], r), (*IN[0], e)], 'flat')
    poly([(*IN[2], e), (*IN[3], e), (*ridge[0], r), (*ridge[1], r)], 'flat')
    for s in (4.7, 18.3): box(W, s - 0.2, s + 0.2, 0, 0.16, -0.6, band, 'white', skip='BTK')
    for s in (4.3, 9.0, 13.7, 18.35): box(S, s - 0.24, s + 0.24, 0, 0.75, -1.0, band, 'white', skip='BTK')
    slab(W, 9.1, 13.2, 2.1, up(65.3), 'white', drop=0.15, props=2.0)
    slab(S, 4.75, 9.5, 2.35, up(65.15), 'white')
    for s in (5.0, 9.25): tube(S.at(s, 2.2), 0.07, -0.4, up(64.95), 'white', n=6, top=False)
    slab(E, 5.0, 9.4, 2.1, up(69.2), 'white')
    for s in (5.2, 9.2): tube(E.at(s, 1.95), 0.07, up(65.8), up(69.0), 'white', n=6, top=False)
    for sd, s, z in ((W, 10.0, 66.2), (W, 12.9, 66.2), (W, 20.2, 65.6), (W, 2.7, 65.8), (S, 10.2, 65.6), (E, 10.0, 68.6), (N, 12.0, 66.6)): lamp(sd, s, up(z))
    # the blue picnic table under the south canopy, and the white cabinet by the corner
    t = at(706.9, -2131.9)
    ts = Side(t + Vector((-0.9, 0)), t + Vector((0.9, 0)))
    g = ground(*t)
    box(ts, 0, 1.8, -0.35, 0.35, g + 0.7, g + 0.78, 'awning')
    for o in (-0.75, 0.75): box(ts, 0, 1.8, o - 0.14, o + 0.14, g + 0.42, g + 0.48, 'awning')
    for s in (0.3, 1.4): box(ts, s, s + 0.08, -0.7, 0.7, g, g + 0.42, 'line', skip='TB')
    on_ground(700.9, -2131.8, 0.9, 1.7, 1.75, 'cap2')
    rooflights(up(70.12), [(702.9, -2149.1, 2.8, 0.85), (702.9, -2144.2, 2.8, 0.85)])
    rooflights(up(70.25), [(706.0, -2149.1, 2.8, 0.85), (706.0, -2144.2, 2.8, 0.85)])
    rooflights(up(70.38), [(709.2, -2149.1, 2.8, 0.85), (709.2, -2144.2, 2.8, 0.85), (715.2, -2146.7, 1.3, 0.8), (718.3, -2152.1, 1.5, 0.8)])
    machines(up(70.3), [(711.6, -2153.1, 1.1, 1.3, 0.6), (714.7, -2151.6, 1.7, 1.6, 0.8), (714.2, -2143.2, 1.3, 1.9, 0.7)])


# ---- the white building south of it ------------------------------------------------------------------------------------
def hopkins_south():
    top, roof = up(70.3), up(69.9)
    P = [(698.55, -2122.0), (698.55, -2113.1), (697.3, -2113.1), (697.3, -2094.0), (698.4, -2094.0), (698.4, -2085.1), (726.2, -2085.1), (726.2, -2122.0)]
    s = [side(P[i], P[(i + 1) % 8]) for i in range(8)]
    hi, lo, w, h = up(67.5), up(63.9), 1.45, 1.0
    f = 0.1
    two = lambda spots, hi=hi, h=h: [(k, hi, w, h) for k in spots] + [(k, lo, w, h) for k in spots]
    walls(s[0], top - 0.3, two((1.6, 4.7, 7.7)), every=4.5)
    walls(s[1], top - 0.3, every=0)
    entry = (10.1, 11.9, f, f + 2.3)                       # measured along the wall that stands forward
    walls(s[2], top - 0.3, [(k, hi, w, h) for k in (1.95, 5.0, 8.1, 11.2, 14.2, 17.25)] + [(k, lo, w, h) for k in (1.95, 5.0, 14.2, 17.25)], [entry, (6.9, 9.7, f, f + 2.3)], every=6.4, shift=1)
    walls(s[3], top - 0.3, every=0)
    walls(s[4], top - 0.3, two((1.5, 4.6, 7.6)), every=4.5, shift=3)
    small, main, side_glass = (7.9, 9.0, f, f + 2.2), (16.6, 18.4, f, f + 2.3), (13.9, 15.9, f + 0.8, f + 2.3)
    S = s[5]
    walls(S, top - 0.3, [(k, up(66.95), 1.45, 1.35) for k in (1.7, 4.9, 11.0, 14.05, 17.15, 20.2, 23.35)] + [(11.0, up(63.5), 1.2, 1.35), (23.35, up(63.8), 1.2, 0.95)], [small, main, side_glass], every=3.1, shift=2)
    E, N = s[6], s[7]
    upper = up(66.05) + 0.06
    ed = (22.0, 23.1, upper, upper + 2.2)
    walls(E, top - 0.3, [(3.0 + 3.4 * k, hi, w, h) for k in range(10) if k != 6], [ed], every=6.2)
    walls(N, top - 0.3, [(3.0 + 3.6 * k, hi, w, h) for k in range(7)] + [(3.0 + 3.6 * k, lo, w, h) for k in range(7)], every=5.55, shift=2)
    solid_door(E, *ed[:2], upper, 2.15)
    glass_doors(s[2], *entry[:2], f, 2.25, pairs=1)
    glazing(s[2], 6.9, 9.7, f, f + 2.3, 3, [0.3], depth=0.12, glass='glass_dark')
    solid_door(S, *small[:2], f, 2.15)
    glass_doors(S, *main[:2], f, 2.25, pairs=1)
    window(S, *side_glass, 2, 1)
    slab(s[2], 6.3, 12.5, 1.6, up(65.35), 'awning', drop=0.55)
    slab(S, 7.4, 9.6, 1.2, up(65.1), 'awning', drop=0.4)
    slab(S, 13.5, 19.1, 1.7, up(65.35), 'awning', drop=0.5)
    parapet([tuple(at(*p)) for p in P], top, roof, 'cap', 'white', w=0.3, over=0.1, lip=0.34)
    for sd, k, z in ((s[0], 1.5, 66.4), (s[2], 4.6, 66.3), (s[2], 13.8, 66.3), (s[4], 7.4, 66.4), (S, 12.6, 65.6), (S, 20.6, 65.6), (E, 21.4, 68.5), (N, 13.0, 66.6)): lamp(sd, k, up(z))
    machines(roof, [(718.1, -2117.9, 2.3, 1.9, 1.0), (718.1, -2108.7, 2.3, 1.9, 1.0), (707.4, -2100.1, 2.3, 1.9, 1.0), (712.4, -2095.1, 2.5, 2.0, 1.1), (718.6, -2089.9, 2.3, 1.9, 1.0),
                    (724.0, -2095.0, 1.2, 1.2, 0.8), (707.9, -2095.9, 1.0, 0.7, 0.3)])
    rooflights(roof, [(708.1, -2104.6, 1.3, 0.7), (710.6, -2104.6, 1.3, 0.7), (703.5, -2099.4, 0.8, 1.4), (703.3, -2093.0, 0.8, 1.3)])
    for x, z in ((708.7, -2120.3), (709.6, -2119.7), (717.3, -2104.6), (721.3, -2104.6), (723.7, -2104.6)): vent(at(x, z), roof, h=0.8, r=0.2)
    # the white tank on its pad behind, 5.7 m tall in the survey, and the transformer by the south doors
    c = at(730.4, -2094.0)
    g = ground(*c)
    on_ground(730.2, -2094.0, 4.0, 4.4, 0.25, 'concrete')
    tube(c, 1.05, g, g + 5.2, 'white', n=10, top=False)
    tube(c, 1.05, g + 5.2, g + 5.65, 'white', n=10, r1=0.4)
    on_ground(717.4, -2081.4, 1.5, 1.2, 1.1, 'cap2')


# ---- 2345 NE Hopkins Court ---------------------------------------------------------------------------------------------
def hopkins_2345():
    west, east, band = up(70.5), up(69.75), up(68.95)
    P = [(749.0, -2248.9), (749.0, -2238.6), (746.7, -2238.6), (746.7, -2228.3), (749.0, -2228.3), (749.0, -2217.4), (768.05, -2217.4), (768.05, -2248.9)]
    ring = [tuple(at(*p)) for p in P]
    IN = [Vector(p) for p in inset(ring, 0.35)]
    s = [Side(IN[i], IN[(i + 1) % 8]) for i in range(8)]
    f = 0.08
    height = lambda x: west + (east - west) * min(max((x - at(749.0, 0).x) / 19.05, 0), 1)
    holes = {i: [] for i in range(8)}
    holes[0] = [(3.1, 5.1, up(67.2), up(68.3))]
    # the brick entrance: a window, the door set back beside it, and another window
    holes[2] = [(1.9, 3.1, up(66.9), up(68.2)), (4.3, 5.5, f, f + 2.35), (6.4, 7.6, up(66.9), up(68.2))]
    holes[4] = [(1.3, 3.3, f, f + 2.35), (4.4, 5.5, f, f + 2.25)]
    holes[5] = [(10.7, 11.9, f, f + 2.25)]
    holes[6] = [(6.0, 7.2, f, f + 2.2), (18.0, 20.0, up(67.0), up(68.2)), (24.0, 26.0, up(67.0), up(68.2))]
    holes[7] = [(12.0, 14.6, f, f + 2.7)]
    for i, sd in enumerate(s):
        brick = i in (1, 2, 3)
        m = 'brick' if brick else 'pale'
        holed(sd, ZB, band, holes[i], m, step=14)
        if not brick:
            for a, b in zip([0] + [h[1] for h in holes[i]], [h[0] for h in holes[i]] + [sd.L]):
                if b - a > 0.5: ribs(sd, a, b, 0, band, 'pale2', step=0.8, w=0.05, out=0.02)
    lit = lambda i, k, **kw: window(s[i], *holes[i][k], 2, 1, wall_mat='white', frame='white', **kw)
    lit(0, 0); lit(2, 0); lit(2, 2, glass='glass_dark'); lit(6, 1); lit(6, 2, glass='glass_dark')
    glass_doors(s[2], *holes[2][1][:2], f, 2.25, pairs=1, depth=0.5, wall_mat='brick')
    solid_door(s[4], *holes[4][0][:2], f, 2.3, mat='blue', wall_mat='pale2')
    solid_door(s[4], *holes[4][1][:2], f, 2.2, mat='teal', wall_mat='pale2')
    solid_door(s[5], *holes[5][0][:2], f, 2.2, mat='blue', wall_mat='pale2')
    face(s[5], 11.05, 11.55, f + 1.2, f + 1.9, 'glass', -0.05)
    solid_door(s[6], *holes[6][0][:2], f, 2.15, mat='blue', wall_mat='pale2')
    roll_door(s[7], *holes[7][0], mat='white', wall_mat='pale2')
    # the deep band, its top following the roof's one slope down to the east
    for i in range(8):
        a, b = Vector(ring[i]), Vector(ring[(i + 1) % 8])
        sd = Side(a, b)
        za, zb = height(a.x), height(b.x)
        quad((*a, band), (*b, band), (*b, zb), (*a, za), 'teal')
        quad((*IN[i], band), (*IN[(i + 1) % 8], band), (*b, band), (*a, band), 'teal2')
        n = max(1, round(sd.L / 2.4))
        for k in range(1, n):
            q = sd.L * k / n
            z = za + (zb - za) * k / n
            face(sd, q - 0.03, q + 0.03, band, z - 0.02, 'teal2', 0.012)
        o = [sd.at(-0.06, 0.06), sd.at(sd.L + 0.06, 0.06)]                 # its white edge
        quad((*o[0], za - 0.12), (*o[1], zb - 0.12), (*o[1], zb + 0.05), (*o[0], za + 0.05), 'cap2')
        quad((*o[0], za + 0.05), (*o[1], zb + 0.05), (*b, zb + 0.05), (*a, za + 0.05), 'cap2')
    spread(ring, lambda x, y: height(x) + 0.05, 'flat')
    machines(up(70.1), [(759.6, -2243.0, 1.9, 1.7, 0.9), (759.0, -2230.8, 1.9, 1.7, 1.0), (756.9, -2222.9, 1.9, 1.7, 1.0)])
    for x, z in ((759.4, -2238.4), (759.3, -2237.5)): vent(at(x, z), up(70.05), h=0.8, r=0.18)
    for i, k, z in ((2, 5.9, 68.5), (4, 3.85, 68.5), (5, 10.2, 68.4), (5, 2.0, 68.4), (6, 7.8, 68.3), (7, 11.2, 68.4)): lamp(s[i], k, up(z))
    # the two light blue containers behind it
    for z0, z1 in ((-2252.75, -2250.25), (-2256.2, -2253.35)):
        c = [at(757.4, z1), at(769.8, z1)]
        sd = Side(*c)
        box(sd, 0, sd.L, z0 - z1, 0, -0.3, up(68.65), 'pale', skip='B')
        ribs(sd, 0, sd.L, 0.1, up(68.55), 'pale2', step=0.9)
        ribs(Side(at(769.8, z0), at(757.4, z0)), 0, sd.L, 0.1, up(68.55), 'pale2', step=0.9)
    # the white wall along the foot of the bank to the east
    line = [at(769.1, -2249.5 + 4.35 * k) for k in range(13)]
    for a, b in zip(line[::-1], line[-2::-1]):
        top = [max(ground(p.x + 0.9, p.y) + 0.4, ground(p.x - 0.4, p.y) + 0.9) for p in (a, b)]     # it slopes with the bank
        A, B, C, D = ((p.x + o, p.y) for p, o in ((a, -0.16), (b, -0.16), (b, 0.16), (a, 0.16)))
        lo = min(ground(p.x - 0.4, p.y) for p in (a, b)) - 0.6
        quad((*B, lo), (*A, lo), (*A, top[0]), (*B, top[1]), 'white')
        quad((*D, lo), (*C, lo), (*C, top[1]), (*D, top[0]), 'white')
        quad((*A, top[0]), (*D, top[0]), (*C, top[1]), (*B, top[1]), 'white')
        for p, q, z in ((A, D, top[0]), (C, B, top[1])): quad((*p, lo), (*q, lo), (*q, z), (*p, z), 'white')
    # the pair of slim evergreens at the corner, and the small sign on the lawn
    for x in (764.5, 766.6):
        p = at(x, -2216.3)
        bush(p, 0.85, ground(*p) - 0.2, 4.5, 'cypress', seed=x)
    p = at(757.9, -2197.6)
    sg = Side(p + Vector((-0.9, 0)), p + Vector((0.9, 0)))
    g = ground(*p)
    box(sg, 0, 1.8, -0.09, 0.09, g + 0.35, g + 1.15, 'white')
    for q in (0.15, 1.55): box(sg, q, q + 0.1, -0.05, 0.05, g - 0.3, g + 0.35, 'line', skip='TB')


globals()[NAME]()
FOOT[0] = 0.0
finish(NAME, MATS, __file__, high=8.0 if NAME != 'hopkins_2345' else 5.0, floor=0.1)
