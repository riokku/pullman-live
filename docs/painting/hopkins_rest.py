# Builds the rest of Northeast Hopkins Court for Pullman Live (decision 0245): 2255 NE Hopkins Court (on the map as
# Munir Daud + Association), SEL 2390, SEL 2535, SEL 2545 and the SEL Family Center.
#
# Where everything stands was measured, not guessed. The 2024 lidar survey's own points give each roof's edges, slopes,
# heights and machines. Port of Whitman photos from 2025 and earlier were lined up with those roofs, which gives the
# spot each was taken from, so every wall in them could be read off square on. SEL's own 2015 news photo gave the
# Family Center's west entrance, and an aerial photo the south walls' windows and the porches' shapes.
#   - 2255: a low building under a ribbed teal roof whose north half sits a step lower, with deep dark green ends, slim
#     white-framed windows, a pale concrete foot and a small porch on the south side.
#   - 2390: white walls under a thin dark edge, the west wall's middle 1.25 m forward, small windows, white canopies.
#   - 2535 and 2545: white twins, mirrored, each with a porch set across one south corner.
#   - the Family Center: pale corner blocks, blue between them, off-white towers with copper edges.
# Estimates: the north and east walls of all five (no photo shows them), 2255's south wall behind its tree, what is
# under the canopies, and the Family Center's east entrance.
#
# usage: python -I hopkins_rest.py <ground.json> <out.blend> <out.glb> <hopkins_2255 | sel_2390 | sel_2535 | sel_2545 | sel_family_center>
#   ground.json from node tools/landmark-footprint.mjs "SEL 2390" --grid 3 --margin 28 --json (2255's name is "Munir Daud + Association")
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

NAME = ARGS[3]
# The model's origin on the map, and the height of its Z = 0 in metres above 696 m, where the survey's heights below start.
CX, CZ, SEAT = {'hopkins_2255': (612.97, -2114.18, 54.8), 'sel_2390': (912.53, -2164.05, 75.59), 'sel_2535': (1235.84, -2412.4, 77.25),
                'sel_2545': (1311.82, -2408.25, 79.65), 'sel_family_center': (1445.76, -2305.12, 88.0)}[NAME]
MATS = {
    'wall': ('flat_roof', rgb(238, 250, 255)),
    'joint': ('flat_roof', rgb(214, 224, 228)),
    'white': ('flat_roof', rgb(240, 252, 255)),
    'cap': ('trim', rgb(84, 112, 136)),
    'flat': ('flat_roof', rgb(236, 248, 255)),
    'teal': ('siding', rgb(88, 136, 130)),
    'teal2': ('siding', rgb(66, 110, 106)),
    'green': ('siding', rgb(42, 92, 82)),
    'green2': ('siding', rgb(32, 74, 66)),
    'slate': ('siding', rgb(92, 104, 122)),
    'base': ('trim', rgb(204, 200, 190)),
    'blue': ('flat_roof', rgb(134, 182, 226)),
    'blue2': ('flat_roof', rgb(110, 154, 200)),
    'pale': ('flat_roof', rgb(218, 224, 234)),
    'pale2': ('flat_roof', rgb(192, 198, 208)),
    'tower': ('flat_roof', rgb(238, 246, 246)),
    'copper': ('trim', rgb(208, 144, 104)),
    'under': ('trim', rgb(204, 204, 200)),
    'cap2': ('trim', rgb(214, 214, 210)),
    'frame': ('iron', rgb(62, 66, 70)),
    'silver': ('trim', rgb(222, 224, 224)),
    'door': ('trim', rgb(214, 216, 214)),
    'dark': ('trim', rgb(70, 76, 82)),
    'kit': ('iron', rgb(176, 182, 188)),
    'line': ('iron', rgb(92, 96, 98)),
    'pad': ('trim', rgb(158, 160, 160)),
    'red': ('trim', rgb(196, 58, 48)),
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


def loop(points):
    """The sides of an outline given on the map, anticlockwise."""
    return [side(p, q) for p, q in zip(points, points[1:] + points[:1])]


def above(sd, s0, s1, out=0.6):
    """The highest ground along a stretch of wall."""
    return max(ground(*sd.at(s, out)) for s in (s0, (s0 + s1) / 2, s1))


def walls(sd, top, wins=(), holes=(), every=0, mat='wall', joint='joint', level=(), frame='frame', shift=0, trim='white', bars=0, foot=ZB, out=0.0):
    """A wall up to `top` with windows, [(middle, sill, wide, high), ...]; `holes` are filled in by hand.
    Windows the ground would cover are left out, and about half are lit at night."""
    hs = [(s - w / 2, s + w / 2, z, z + h) for s, z, w, h in wins]
    hs = [h for h in hs if above(sd, *h[:2]) < h[2] + 0.05]
    holed(sd, foot, top, hs + list(holes), mat, step=14)
    for k, h in enumerate(hs):
        window(sd, *h, bars or (2 if h[1] - h[0] > 1.1 else 1), 1, wall_mat=trim, frame=frame, glass='glass' if (k * 5 + shift) % 7 < 4 else 'glass_dark', depth=0.18)
    if every: joints(sd, max(foot, above(sd, 0, sd.L) - 4), top, every, joint, level=level, skip=hs + list(holes))


def slab(sd, s0, s1, out, z, mat, t=0.25, drop=0.0, posts=0.0):
    """A canopy: a slab `out` metres deep, `drop` lower at its front, on two posts from `posts` up if given."""
    a, b, A, B = sd.at(s0), sd.at(s1), sd.at(s0, out), sd.at(s1, out)
    y = z - drop
    quad((*A, y), (*B, y), (*b, z), (*a, z), mat)
    quad((*A, y - t), (*B, y - t), (*B, y), (*A, y), mat)
    quad((*a, z - t), (*b, z - t), (*B, y - t), (*A, y - t), 'under')
    quad((*a, z - t), (*A, y - t), (*A, y), (*a, z), mat)
    quad((*B, y - t), (*b, z - t), (*b, z), (*B, y), mat)
    if posts:
        for s in (s0 + 0.15, s1 - 0.15): box(sd, s - 0.07, s + 0.07, out - 0.25, out - 0.11, posts, y - t, mat, skip='TB')


def plate(points, t, mat, under='under'):
    """A roof slab `t` metres thick over corners [(x, z, height), ...] on the map, anticlockwise."""
    top = [(*at(x, z), up(h)) for x, z, h in points]
    low = [(x, y, z - t) for x, y, z in top]
    n = len(top)
    for k in range(1, n - 1):
        poly([top[0], top[k], top[k + 1]], mat)
        poly([low[0], low[k + 1], low[k]], under)
    for k in range(n):
        j = (k + 1) % n
        quad(low[k], low[j], top[j], top[k], mat)


def rod(p, q, r, mat):
    """A thin square bar between two points."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    a = d.cross(UP).normalized() * r
    b = a.cross(d).normalized() * r
    c = [a + b, b - a, -a - b, a - b]
    for k in range(4):
        u, v = c[k], c[(k + 1) % 4]
        quad(q + u, q + v, p + v, p + u, mat)


flat = Frame((0, 0), 0)


def machines(top, spots):
    for x, z, w, d, h in spots:
        p = at(x, z)
        plant(flat, p.x, -p.y, w, d, top, h)


def on_ground(x, z, w, d, h, mat):
    """A box standing on the ground."""
    p = at(x, z)
    g = min(ground(p.x + i, p.y + j) for i in (-w / 2, w / 2) for j in (-d / 2, d / 2))
    box(Side(p + Vector((-w / 2, 0)), p + Vector((w / 2, 0))), 0, w, -d / 2, d / 2, g - 0.3, ground(p.x, p.y) + h, mat, skip='B')


# ---- 2255 NE Hopkins Court ---------------------------------------------------------------------------------------------
def hopkins_2255():
    turn = math.radians(30.87)
    c, s = math.cos(turn), math.sin(turn)
    q = lambda u, v: at(603.2 + u * c + v * s, -2107.9 + u * s - v * c)      # u along the ridge from the west end, v northwards
    back = lambda x, y: (lambda dx, dz: dx * s - dz * c)(x + CX - 603.2, CZ - y + 2107.9)       # v of a spot on the model
    south = lambda v: up(58.01 + 0.248 * v)
    north = lambda v: up(62.04 - 0.263 * v)
    R = 9.9                                                                # the ridge, where the north half sits a metre lower
    soffit, sill = up(57.0), up(56.1)
    eaves = [(-1.65, 0.9), (10.9, 0.9), (10.9, R), (12.65, R), (12.65, 17.7), (3.25, 17.7), (3.25, 14.15), (-1.9, 14.15), (-1.9, R), (-1.65, R)]
    slope = [south, south, north, north, north, north, north, north, north, south]
    ring = [tuple(q(*p)) for p in eaves]
    n = len(ring)
    for k in range(n):                                                     # the deep dark green boards under the roof's edge
        a, b = ring[k], ring[(k + 1) % n]
        za, zb = slope[k](eaves[k][1]), slope[k](eaves[(k + 1) % n][1])
        sd = Side(a, b)
        quad((*a, soffit), (*b, soffit), (*b, zb), (*a, za), 'green')
        m = round(sd.L / 0.9)
        for j in range(1, m):
            t = j / m
            face(sd, sd.L * t - 0.03, sd.L * t + 0.03, soffit, za + (zb - za) * t - 0.03, 'green2', 0.012)
    spread(ring, soffit, 'under')
    for k in range(len(FACES) - 1, -1, -1):                                # the soffit faces down
        if FACES[k][1] != 'under': break
        FACES[k][0].reverse()
    quad((*q(10.9, R), north(R)), (*q(-1.65, R), north(R)), (*q(-1.65, R), south(R)), (*q(10.9, R), south(R)), 'green')
    # the roof's two slopes, a hand past the boards, with their raised seams
    o = 0.1
    A = lambda u, v: (*q(u, v), south(v) + 0.05)
    B = lambda u, v: (*q(u, v), north(v) + 0.05)
    quad(A(-1.65 - o, 0.9 - o), A(10.9 + o, 0.9 - o), A(10.9 + o, R + o), A(-1.65 - o, R + o), 'teal')
    quad(B(-1.9 - o, R), B(12.65 + o, R), B(12.65 + o, 14.15 + o), B(-1.9 - o, 14.15 + o), 'teal')
    quad(B(3.25 - o, 14.15 + o), B(12.65 + o, 14.15 + o), B(12.65 + o, 17.7 + o), B(3.25 - o, 17.7 + o), 'teal')
    quad(A(4.4, -2.6), A(7.6, -2.6), A(7.6, 0.9 - o), A(4.4, 0.9 - o), 'teal')
    lift = lambda p, h: (p[0], p[1], p[2] + h)
    def edge(F, a, b):                                                     # the roof sheet's thin edge, seen from outside
        quad(lift(F(*a), -0.12), lift(F(*b), -0.12), F(*b), F(*a), 'teal2')
    for F, a, b in ((A, (-1.65 - o, 0.9 - o), (4.4, 0.9 - o)), (A, (7.6, 0.9 - o), (10.9 + o, 0.9 - o)), (A, (10.9 + o, 0.9 - o), (10.9 + o, R + o)), (A, (10.9 + o, R + o), (-1.65 - o, R + o)), (A, (-1.65 - o, R + o), (-1.65 - o, 0.9 - o)),
                    (B, (12.65 + o, R), (12.65 + o, 17.7 + o)), (B, (12.65 + o, 17.7 + o), (3.25 - o, 17.7 + o)), (B, (3.25 - o, 17.7 + o), (3.25 - o, 14.15 + o)), (B, (3.25 - o, 14.15 + o), (-1.9 - o, 14.15 + o)), (B, (-1.9 - o, 14.15 + o), (-1.9 - o, R))):
        edge(F, a, b)
    for F, u0, u1, v0, v1 in ((A, -1.65, 10.9, 0.85, R), (A, 4.4, 7.6, -2.6, 0.8), (B, -1.9, 3.1, R, 14.2), (B, 3.3, 12.65, R, 17.75)):
        m = round((u1 - u0) / 0.62)
        for j in range(m + 1):
            u = u0 + (u1 - u0) * j / m
            quad(lift(F(u - 0.035, v0), 0.03), lift(F(u + 0.035, v0), 0.03), lift(F(u + 0.035, v1), 0.03), lift(F(u - 0.035, v1), 0.03), 'teal2')
    # the walls, set back under the eaves: blue-grey above a pale concrete foot
    IN = inset(ring, 0.35)
    W = [Side(IN[k], IN[(k + 1) % n]) for k in range(n)]
    f = 0.06
    slim = lambda m, z=56.16, w=0.5: (m - w / 2, m + w / 2, up(z), soffit - 0.06)
    door = (5.75, 6.65, f, f + 2.0)
    notch = (1.3, 2.3, f + 0.1, f + 2.1)
    side_door = (2.6, 3.5, 0.95, 2.14)
    holes = {k: [] for k in range(n)}
    holes[9] = [slim(m) for m in (1.4, 3.3, 4.1, 5.4, 6.8, 7.5)]
    holes[7] = [slim(3.65)]
    holes[0] = [slim(1.2), slim(3.1), slim(3.75), slim(8.9), slim(10.6)]
    holes[1] = [slim(2.0), slim(4.6), slim(7.2)]
    holes[3] = [slim(2.0), slim(5.4)]
    holes[4] = [slim(m) for m in (1.6, 4.0, 6.4)]
    for k, sd in enumerate(W):
        extra = [door] if k == 0 else [notch] if k == 5 else []
        cut = holes[k] + extra
        low = 'slate' if k == 7 else 'base'                                # the bay at the north end has no concrete foot
        holed(sd, ZB, sill, cut, low, step=14, lifts=False)
        holed(sd, sill, soffit, cut, 'slate', step=14, lifts=False)
        for j, h in enumerate(holes[k]):
            glazing(sd, *h, 1, 1, frame='white', glass='glass' if (j + k) % 2 else 'glass_dark', depth=0.1, wall_mat='white', bar=0.08)
            box(sd, h[0] - 0.1, h[1] + 0.1, 0, 0.08, h[2] - 0.09, h[2], 'white', skip='K')
        if k != 7: ribs(sd, 0, sd.L, sill, soffit, 'line', step=2.4, w=0.03, out=0.012)
    solid_door(W[0], *door[:2], f, 1.95, mat='green', frame='white', wall_mat='slate')
    solid_door(W[5], *notch[:2], notch[2], 1.95, mat='green', frame='white', wall_mat='slate')
    # the porch: the same roof carried on down over the door, on two posts
    P = [q(4.4, 0.9), q(4.4, -2.6), q(7.6, -2.6), q(7.6, 0.9)]
    zs = [south(0.9), south(-2.6), south(-2.6), south(0.9)]
    for k in range(3):
        a, b = P[k], P[k + 1]
        quad((*a, zs[k] - 0.42), (*b, zs[k + 1] - 0.42), (*b, zs[k + 1] + 0.05), (*a, zs[k] + 0.05), 'green')
    quad(*[(*P[k], zs[k] - 0.42) for k in (0, 3, 2, 1)], 'under')
    for u in (4.6, 7.4):
        p = q(u, -2.35)
        tube(p, 0.09, ground(*p) - 0.4, south(-2.35) - 0.42, 'white', n=6, top=False)
    for sd, k, z in ((W[0], 5.4, 56.75), (W[5], 1.0, 56.75), (W[7], 1.6, 56.75), (W[9], 8.2, 56.75)): lamp(sd, k, up(z))
    # the low red rails along the lot's far edge, above the bank
    line = [at(*p) for p in ((582.5, -2101.0), (592.0, -2120.8), (603.4, -2140.6), (611.6, -2157.6))]
    for a, b in zip(line, line[1:]):
        whole = Side(b, a)
        m = round(whole.L / 5.0)
        for j in range(m):
            sd = whole.part(whole.L * j / m + 0.35, whole.L * (j + 1) / m - 0.35)
            e = [(*sd.at(k), ground(*sd.at(k)) + 0.55) for k in (0, sd.L)]
            rod(*e, 0.06, 'red')
            for x, y, z in e: tube((x, y), 0.06, z - 0.95, z + 0.05, 'red', n=5)
    # the white unit by the south wall
    box(W[0], 2.5, 3.2, 0.15, 0.55, -0.2, 0.75, 'cap2', skip='B')


# ---- SEL 2390 ----------------------------------------------------------------------------------------------------------
def sel_2390():
    top, roof = up(83.6), up(83.1)
    X0, X1, Z0, Z1 = 898.65, 926.4, -2183.1, -2146.05
    P = [(X0, Z0), (X0, -2174.7), (897.4, -2174.7), (897.4, -2155.3), (X0, -2155.3), (X0, Z1), (X1, Z1), (X1, Z0)]
    NW, n1, M, n2, SW, S, E, N = loop(P)
    f, t = 0.05, top - 0.15
    hi, lo = up(80.15), up(76.45)
    both = lambda spots, w=1.5, h=1.1: [(k, hi, w, h) for k in spots] + [(k, lo, w, h) for k in spots]
    pairs = [(k, hi, 0.72, h) for k in (4.2, 5.15, 7.2, 8.25, 10.5, 11.45, 13.6, 14.55) for h in (1.1,)]
    walls(NW, t, both((1.7, 4.6, 7.4)), every=4.2)
    walls(n1, t)
    entry = (9.6, 11.6, f, f + 2.35)
    walls(M, t, both((1.6, 17.2)) + pairs + [(k, lo, 1.5, 1.1) for k in (4.5, 7.4, 14.0)], [entry], every=4.85, shift=1)
    glass_doors(M, *entry[:2], f, 2.3, pairs=1)
    walls(n2, t)
    walls(SW, t, both((1.5, 4.6, 7.8)), every=4.6, shift=2)
    cols = (1.15, 4.3, 7.5, 10.6, 13.75, 16.85, 20.0, 23.2, 26.3)
    doors = [(6.3, 7.3, f, f + 2.15), (12.5, 13.9, f, f + 2.25), (14.9, 16.3, f, f + 2.25)]
    walls(S, t, [(k, up(80.4), 1.5, 1.2) for k in cols] + [(k, up(76.7), 1.5, 1.2) for k in (1.15, 4.3, 10.6, 20.0)], doors, every=4.6, shift=3)
    solid_door(S, *doors[0][:2], f, 2.1, mat='dark')
    for d in doors[1:]: glass_doors(S, *d[:2], f, 2.2, pairs=1)
    e = up(79.2) + 0.08
    ed = [(14.4, 15.5, e, e + 2.1), (5.4, 6.5, e, e + 2.1)]
    walls(E, t, [(k, hi, 1.5, 1.1) for k in (2.6, 9.0, 11.8, 18.5, 21.6, 24.7, 27.8, 30.9, 34.0)], ed, every=4.63, shift=1)
    for d in ed: solid_door(E, *d[:2], e, 2.05)
    walls(N, t, [(k, hi, 1.5, 1.1) for k in cols] + [(k, lo, 1.5, 1.1) for k in cols], every=4.6, shift=4)
    ring = [tuple(at(*p)) for p in P]
    parapet(ring, top, roof, 'cap', 'white', w=0.32, over=0.06, lip=0.17)
    slab(M, 6.7, 13.3, 1.35, up(78.6), 'white', t=0.3)
    slab(S, 5.9, 7.8, 1.2, up(78.3), 'white')
    slab(S, 12.3, 16.7, 1.3, up(78.3), 'white')
    for d in ed: slab(E, d[0] - 0.5, d[1] + 0.5, 2.0, e + 2.6, 'white')
    for k in (5.8, 14.0, 22.0): box(S, k - 0.12, k + 0.12, 0, 0.45, up(82.45), up(82.6), 'line', skip='K')      # the spouts that let the rain off the roof
    for sd, k, z in ((M, 8.9, 78.0), (M, 12.4, 78.0), (NW, 3.1, 78.7), (SW, 3.0, 78.7), (S, 8.9, 78.6), (S, 18.4, 78.6), (E, 13.2, 81.6), (E, 7.7, 81.6), (N, 6.0, 81.9), (N, 21.6, 81.9)): lamp(sd, k, up(z))
    machines(roof, [(905.9, -2160.9, 2.1, 1.7, 0.95), (907.8, -2163.9, 2.2, 1.5, 1.5), (910.8, -2155.9, 2.1, 1.7, 0.85), (917.0, -2150.9, 2.6, 1.8, 1.6), (917.2, -2169.2, 2.1, 1.8, 0.95), (917.3, -2178.2, 2.2, 1.8, 1.0),
                    (922.4, -2170.6, 1.7, 1.7, 0.9)])
    for x, z, h in ((920.3, -2158.0, 1.6), (920.9, -2174.6, 1.8), (920.2, -2173.4, 1.3), (904.1, -2160.7, 0.8), (908.7, -2172.6, 0.6)): vent(at(x, z), roof, h=h, r=0.2)
    # the stone planter at the south-east corner
    on_ground(922.6, -2143.6, 3.0, 2.6, 0.7, 'base')
    for x, z in ((921.8, -2144.1), (923.3, -2143.4), (922.4, -2142.8)):
        p = at(x, z)
        bush(p, 0.8, ground(*p) + 0.5, 0.95, 'cypress', seed=x)


# ---- SEL 2535 and SEL 2545, a mirrored pair ----------------------------------------------------------------------------
def twin(corners, top, roof, upper, lower, floor, bump, west, south, east, shift=0):
    """White walls with a thin blue edge; the middle of the south wall (`bump`: from, to) stands 1.2 m forward.
    `west`, `south` and `east` are (windows, doors) for those walls. Gives the sides back, south as one line."""
    NW, SW, SE, NE = corners
    line = side(SW, SE)
    b0, b1 = bump
    pts = [at(*NW), at(*SW), line.at(b0), line.at(b0, 1.2), line.at(b1, 1.2), line.at(b1), at(*SE), at(*NE)]
    s = [Side(p, q) for p, q in zip(pts, pts[1:] + pts[:1])]
    t = top - 0.15
    high = lambda ks, w=1.45, h=1.2: [(k, upper, w, h) for k in ks]
    low = lambda ks, w=1.45, h=1.2: [(k, lower, w, h) for k in ks]
    walls(s[0], t, high(west[0]) + low(west[1]), west[2], every=5.5, shift=shift)
    up_w, up_m, up_e, lo_w, lo_m, lo_e, holes_w, holes_e = south
    walls(s[1], t, high(up_w) + low(lo_w), holes_w, shift=shift + 1)
    walls(s[2], t)
    walls(s[3], t, high([k - b0 for k in up_m]) + low([k - b0 for k in lo_m]), every=6.0, shift=shift)
    walls(s[4], t)
    walls(s[5], t, high([k - b1 for k in up_e]) + low([k - b1 for k in lo_e]), holes_e, shift=shift + 2)
    walls(s[6], t, high(east[0]) + low(east[1]), east[2], every=5.5, shift=shift + 3)
    walls(s[7], t, high([3.2 + 3.4 * k for k in range(10)]) + low([3.2 + 6.8 * k for k in range(5)]), every=6.2, shift=shift + 4)
    parapet([tuple(p) for p in pts], top, roof, 'cap', 'white', w=0.32, over=0.06, lip=0.17)
    return s, line


def fin(a, b, ha, hb, opening, floor, w=0.45):
    """A free-standing white wall from a to b, its top sloping from ha to hb, open from s0 to s1 up to a height."""
    p, q = at(*a), at(*b)
    s0, s1, z = opening
    for sd, za, zb, k in ((Side(p, q), ha, hb, (s0, s1)), (Side(q, p), hb, ha, None)):
        L = sd.L
        lo, hi = k or (L - s1, L - s0)
        rise = lambda s: za + (zb - za) * s / L
        pt = lambda s, h: (*sd.at(s, w / 2), h)
        for i, j, foot in ((0, lo, -1.0), (lo, hi, z), (hi, L, -1.0)):
            quad(pt(i, foot), pt(j, foot), pt(j, rise(j)), pt(i, rise(i)), 'white')
        quad((*sd.at(0, -w / 2), -1), (*sd.at(0, w / 2), -1), (*sd.at(0, w / 2), za), (*sd.at(0, -w / 2), za), 'white')
        quad((*sd.at(lo, w / 2), -1), (*sd.at(lo, -w / 2), -1), (*sd.at(lo, -w / 2), z), (*sd.at(lo, w / 2), z), 'white')
    sd = Side(p, q)
    L = sd.L
    quad((*sd.at(0, w / 2), ha), (*sd.at(L, w / 2), hb), (*sd.at(L, -w / 2), hb), (*sd.at(0, -w / 2), ha), 'white')
    quad((*sd.at(s0, -w / 2), z), (*sd.at(s1, -w / 2), z), (*sd.at(s1, w / 2), z), (*sd.at(s0, w / 2), z), 'under')


def post(x, z, top, r=0.13):
    p = at(x, z)
    tube(p, r, ground(*p) - 0.4, up(top), 'white', n=8, top=False)


def sel_2535():
    f = up(78.12) + 0.03
    FOOT[0] = 0.8
    w = [(5.4, 8.7, f, f + 3.0), (14.9, 16.5, f, f + 2.3)]
    d = [(29.6, 35.6, f, f + 2.45)]
    e = up(78.35) + 0.04
    ed = [(10.6, 11.7, e, e + 2.15), (17.9, 19.0, e, e + 2.15)]
    s, line = twin([(1225.5, -2426.6), (1224.4, -2399.2), (1261.3, -2397.8), (1262.6, -2425.0)], up(86.8), up(86.4), up(83.4), up(79.4), f, (9.5, 27.4),
                   ((2.1, 5.1, 8.1, 11.2, 15.6, 20.2, 23.2, 26.0), (2.1, 11.2, 20.2, 23.2, 26.0), w),
                   ((4.7, 7.7), [10.8 + 3.06 * k for k in range(6)], (28.95, 32.0), (4.7, 7.7), (10.8, 16.92, 19.98, 26.1), (), [], [(a - 27.4, b - 27.4, y, z) for a, b, y, z in d]),
                   ((3.0, 6.2, 9.4, 12.8, 16.2, 20.4, 23.8), (3.0, 6.2, 14.4, 23.8), ed))
    roll_door(s[0], *w[0], mat='door')
    glass_doors(s[0], *w[1][:2], f, 2.25, pairs=1)
    glazing(s[5], d[0][0] - 27.4, d[0][1] - 27.4, f, f + 2.45, 5, [0.85], depth=0.12)
    for k in ed: solid_door(s[6], *k[:2], e, 2.1)
    slab(s[0], 4.7, 9.2, 2.1, up(82.2), 'white', t=0.35)
    slab(s[0], 14.2, 17.1, 1.6, up(80.75), 'white', t=0.3)
    for k in ed: slab(s[6], k[0] - 1.1, k[1] + 1.0, 1.6, up(80.85), 'white', t=0.3, posts=0.5)
    box(line, 0.1, 2.1, 0, 1.75, up(80.35), up(80.85), 'white', skip='K')
    # the porch set across the south-east corner: a low roof, a strip tilting up behind it, and a tall white wall beside
    plate([(1255.5, -2390.6, 81.3), (1262.5, -2396.9, 81.3), (1260.9, -2399.0, 81.35), (1258.4, -2398.0, 81.35), (1254.0, -2392.9, 81.35)], 0.4, 'white')
    plate([(1254.0, -2392.9, 81.4), (1258.4, -2398.0, 81.4), (1256.4, -2398.0, 83.1), (1252.9, -2394.3, 83.1)], 0.25, 'white')
    fin((1251.9, -2396.9), (1255.6, -2390.3), up(83.2), up(81.4), (3.6, 6.4, f + 2.5), f)
    for x, z in ((1258.9, -2394.0), (1261.8, -2396.8)): post(x, z, 80.95)
    for sd, k, z in ((s[0], 12.9, 81.4), (s[0], 18.4, 81.4), (s[1], 6.2, 81.7), (s[3], 9.0, 81.7), (s[6], 9.0, 81.6), (s[6], 20.6, 81.6), (s[7], 11.6, 81.9), (s[7], 26.0, 81.9)): lamp(sd, k, up(z))
    machines(up(86.4), [(1228.8, -2407.9, 2.2, 2.4, 1.3), (1233.8, -2413.1, 2.1, 1.8, 1.0), (1242.4, -2413.9, 2.4, 2.4, 1.1), (1244.2, -2407.5, 2.4, 2.4, 1.1), (1252.5, -2407.4, 2.4, 2.4, 1.2), (1252.2, -2422.6, 2.4, 2.4, 1.2),
                        (1255.4, -2421.2, 1.3, 2.4, 0.9), (1254.7, -2413.3, 1.8, 2.1, 1.0), (1257.8, -2422.4, 1.6, 1.8, 0.5)])
    for x, z in ((1231.4, -2411.0), (1257.9, -2414.7), (1258.6, -2403.2), (1234.6, -2403.8)): vent(at(x, z), up(86.4), h=0.9, r=0.2)
    FOOT[0] = 0.0


def sel_2545():
    f = up(79.7) + 0.04
    w = [(1.0, 3.0, f, f + 2.9), (3.6, 7.6, f, f + 2.9), (9.6, 10.7, f, f + 2.2)]
    d = [(1.2, 7.4, f, f + 2.5)]
    e = up(80.0) + 0.06
    ed = [(13.4, 14.5, e, e + 2.15), (22.0, 23.1, e, e + 2.15)]
    s, line = twin([(1293.5, -2424.0), (1292.2, -2396.4), (1329.5, -2394.9), (1330.6, -2422.1)], up(88.35), up(87.95), up(84.8), up(80.35), f, (9.2, 27.1),
                   ((2.7, 5.8, 8.8, 16.4, 21.0, 24.0, 26.6), (16.4,), w),
                   ((4.3, 7.2), [10.5 + 3.06 * k for k in range(6)], (28.6, 31.6), (), (10.5, 16.62, 19.68, 25.8), (28.6, 31.6), d, [(7.9, 9.0, f + 0.1, f + 2.2)]),
                   ((3.0, 6.2, 9.4, 12.8, 17.8, 21.2, 24.6), (3.0, 6.2, 17.8, 25.2), ed), shift=2)
    for k in w[:2]: roll_door(s[0], *k, mat='door')
    solid_door(s[0], *w[2][:2], f, 2.15)
    glazing(s[1], *d[0], 5, [0.85], depth=0.12)
    solid_door(s[5], 7.9, 9.0, f + 0.1, 2.05)
    for k in ed: solid_door(s[6], *k[:2], e, 2.1)
    # the deep white roof over the loading doors on the west side
    box(s[0], 0.2, 9.0, 0, 3.4, up(83.05), up(84.0), 'white', skip='K')
    for k in (0.4, 3.3, 8.6): box(s[0], k, k + 0.3, 3.0, 3.3, -0.4, up(83.05), 'white', skip='TB')
    for k in ed: slab(s[6], k[0] - 1.0, k[1] + 1.0, 2.0, up(82.3), 'white', t=0.3, posts=0.0)
    box(line, 34.7, 36.7, 0, 1.75, up(81.8), up(82.3), 'white', skip='K')
    on_ground(1283.2, -2437.6, 1.6, 4.6, 2.0, 'cap2')                      # the generator on its pad to the north
    # the porch set across the south-west corner
    plate([(1289.0, -2396.4, 82.8), (1295.7, -2389.0, 82.8), (1298.0, -2391.7, 82.8), (1294.4, -2396.1, 82.8), (1290.5, -2397.8, 82.8)], 0.45, 'white')
    fin((1296.2, -2388.9), (1301.2, -2394.6), up(82.9), up(84.5), (1.6, 4.4, f + 2.5), f, w=0.7)
    for x, z in ((1289.8, -2396.2), (1292.7, -2393.0)): post(x, z, 82.4)
    for sd, k, z in ((s[0], 11.6, 82.9), (s[0], 19.0, 82.9), (s[3], 9.0, 83.1), (s[5], 3.2, 83.1), (s[6], 11.6, 83.2), (s[6], 20.2, 83.2), (s[7], 11.6, 83.4), (s[7], 26.0, 83.4)): lamp(sd, k, up(z))
    machines(up(87.95), [(1300.3, -2412.1, 1.8, 2.2, 1.0), (1301.3, -2405.3, 2.5, 2.3, 1.2), (1302.0, -2421.1, 2.4, 2.4, 1.2), (1298.2, -2420.2, 1.3, 1.6, 0.8), (1310.4, -2411.1, 2.4, 2.3, 1.1), (1312.3, -2404.5, 2.3, 2.3, 1.1),
                         (1320.7, -2410.6, 2.4, 2.4, 1.1), (1325.8, -2404.4, 1.7, 2.2, 1.1), (1295.4, -2421.3, 1.6, 1.8, 0.5)])
    for x, z, h in ((1295.5, -2401.6, 2.0), (1325.7, -2419.3, 2.0), (1303.5, -2408.0, 0.8), (1316.0, -2407.6, 0.8), (1323.6, -2407.4, 0.8), (1307.4, -2408.2, 0.8)): vent(at(x, z), up(87.95), h=h, r=0.2)


# ---- SEL Family Center -------------------------------------------------------------------------------------------------
def tower(sd, s0, s1, out, deep, top, holes, fall=0.0):
    """An off-white tower standing `out` metres proud of a side and running `deep` metres back over the roof, which falls `fall` metres to its back."""
    ring = rect(sd, s0, s1, -deep, out)
    s = [Side(ring[k], ring[(k + 1) % 4]) for k in range(4)]
    walls(s[0], top, (), holes, mat='tower', every=(s1 - s0) / 3.0, joint='pale2', level=(up(92.0), up(95.3)))
    level = top - fall
    for k in (1, 3): walls(s[k], level, mat='tower', every=0)
    walls(s[2], level, mat='tower', foot=up(95.5))
    IN, OUT = inset(ring, 0.3), inset(ring, -0.08)
    h = [top, top, level, level]
    if fall:                                                               # the sides' tops slope back
        poly([(*ring[1], level), (*ring[2], level), (*ring[1], top)], 'tower')
        poly([(*ring[3], level), (*ring[0], level), (*ring[0], top)], 'tower')
    for k in range(4):
        j = (k + 1) % 4
        quad((*OUT[k], h[k] - 0.05), (*OUT[j], h[j] - 0.05), (*OUT[j], h[j] + 0.05), (*OUT[k], h[k] + 0.05), 'copper')
        quad((*OUT[k], h[k] + 0.05), (*OUT[j], h[j] + 0.05), (*IN[j], h[j] + 0.05), (*IN[k], h[k] + 0.05), 'copper')
        quad((*IN[j], h[j] - 0.25), (*IN[k], h[k] - 0.25), (*IN[k], h[k] + 0.05), (*IN[j], h[j] + 0.05), 'tower')
    quad(*[(*IN[k], h[k] - 0.25) for k in range(4)], 'flat')
    return s[0]


def sel_family_center():
    corner, between, deck = up(96.6), up(96.15), up(95.75)
    C = [(1435.9, -2332.1), (1433.85, -2288.9), (1464.95, -2288.0), (1466.6, -2331.0)]
    W, S, E, N = loop(C)
    hi, lo, h = up(93.1), up(89.1), 1.7
    f = 0.06
    lv = (up(91.95), up(95.0))
    def stretch(sd, s0, s1, kind, wins, holes=(), shift=0, wide=1.7):
        """A length of one wall: a pale corner block, or the blue wall set back between two."""
        blue = kind == 'blue'
        o, top = (-0.18, between) if blue else (0.0, corner)
        p = sd.part(s0, s1, o)
        spots = [w if isinstance(w, tuple) else (w, wide) for w in wins]
        ws = [(k - s0, z, w, h) for k, w in spots for z in (hi, lo)]
        ws = [w for w in ws if not any(q[0] - s0 < w[0] < q[1] - s0 and w[1] < q[3] for q in holes)]
        walls(p, top, ws, [(a - s0, b - s0, y, z) for a, b, y, z in holes], every=3.1, mat=kind, joint=kind + '2', level=lv, frame='silver', trim='silver', shift=shift, bars=1)
        box(p, 0, p.L, -0.35, 0, deck, top - 0.05, kind, skip='FBT')                   # the parapet's back and ends
        e0, e1 = (0.07 if s0 < 0.1 else 0), (0.07 if s1 > sd.L - 0.1 else 0)             # round the building's corners
        box(p, -e0, p.L + e1, -0.4, 0.05, top - 0.07, top + 0.04, 'copper', skip='B')
        if not blue:                                                                  # the block's end, where the blue is set back
            for s, turned in ((0, s0 > 0.1), (p.L, s1 < sd.L - 0.1)):
                if turned:
                    a, b = p.at(s, -0.4), p.at(s)
                    if s: a, b = b, a
                    quad((*a, ZB), (*b, ZB), (*b, top - 0.08), (*a, top - 0.08), kind)
        return p
    # west: pale, blue, the entrance tower, blue, pale
    stretch(W, 0, 8.4, 'pale', (1.05, 3.9, 6.8))
    stretch(W, 8.4, 17.6, 'blue', ((10.7, 2.2), (14.1, 1.8)), shift=1)
    stretch(W, 25.0, 33.6, 'blue', ((28.2, 1.8), (31.7, 2.0)), shift=2)
    stretch(W, 33.6, W.L, 'pale', (35.9, 39.1, 42.2), shift=3)
    # south: pale, blue with the doors to the patio, pale
    door_w, door_b, door_e = (6.0, 7.8, f, up(90.9)), (14.5, 16.1, f, f + 2.35), (22.95, 24.7, f, up(90.9))
    a = stretch(S, 0, 9.5, 'pale', (1.05, 3.9, 6.9), [door_w])
    b = stretch(S, 9.5, 21.3, 'blue', ((11.8, 2.2), 15.3, (18.7, 2.2)), [door_b], shift=1)
    c = stretch(S, 21.3, S.L, 'pale', (23.8, 26.9, S.L - 1.05), [door_e], shift=2)
    for p, d, s0, left in ((a, door_w, 0, False), (c, door_e, 21.3, True)):               # a glass door beside a window
        x0, x1 = d[0] - s0, d[1] - s0
        m = x0 + 0.85 if left else x1 - 0.85
        lo_, hi_ = (x0, m) if left else (m, x1)
        glass_doors(p, lo_, hi_, f, up(90.9) - f, pairs=1, frame='frame', wall_mat='silver')
        lo_, hi_ = (m, x1) if left else (x0, m)
        glazing(p, lo_, hi_, up(89.1), up(90.9), 1, 1, frame='silver', wall_mat='silver')
        face(p, lo_, hi_, ZB, up(89.1), 'pale', 0)
    glass_doors(b, door_b[0] - 9.5, door_b[1] - 9.5, f, 2.3, pairs=1, wall_mat='silver')
    # east (only the upper storey stands above the bank) and north
    stretch(E, 0, 9.0, 'pale', (1.05, 3.9, 6.8), shift=4)
    stretch(E, 9.0, 17.6, 'blue', ((10.9, 2.0), (14.2, 1.8)), shift=5)
    stretch(E, 25.6, 34.0, 'blue', ((28.6, 1.8), (31.9, 2.0)), shift=6)
    stretch(E, 34.0, E.L, 'pale', (36.2, 39.1, E.L - 1.05), shift=1)
    stretch(N, 0, 10.0, 'pale', (1.05, 3.9, 6.9), shift=2)
    stretch(N, 10.0, 21.2, 'blue', ((12.2, 2.2), 15.6, (19.0, 2.2)), shift=3)
    stretch(N, 21.2, N.L, 'pale', (23.8, 26.8, N.L - 1.05), shift=4)
    spread(inset([tuple(at(*p)) for p in C], 0.3), deck, 'flat')
    # the west tower: three tall windows over the glazed entrance, with its copper canopy hung on two rods
    cols = [(2.55, 3.8), (4.2, 5.9), (6.3, 7.55)]
    t0, t1 = up(92.35), up(95.0)
    T = tower(W, 16.6, 25.9, 2.2, 9.2, up(97.75), fall=0.75, holes=[(x0, x1, t0, t1) for x0, x1 in cols] + [(cols[0][0], cols[0][1], f, up(91.0)), (cols[1][0], cols[1][1], f, up(91.0)), (cols[2][0], cols[2][1], f, up(91.0))])
    for x0, x1 in cols: glazing(T, x0, x1, t0, t1, 1, [0.36, 0.72], frame='silver', wall_mat='tower', depth=0.25)
    for x0, x1 in (cols[0], cols[2]): glazing(T, x0, x1, f, up(91.0), 1, [0.36, 0.72], frame='silver', wall_mat='tower', depth=0.25)
    x0, x1 = cols[1]
    opening(T, x0, x1, f, up(91.0), 0.25, 'tower')
    glass_doors(T, x0, x1, f, 2.2, pairs=1, frame='silver', depth=0.25, reveal=False)
    glazing(T, x0, x1, f + 2.2, up(91.0), 1, 1, frame='silver', glass='glass_dark', depth=0.25, reveal=False)
    text(T, (x0 + x1) / 2, -0.2, (f + 2.2 + up(91.0)) / 2, '2560', 0.24, 'white')
    slab(T, 2.2, 7.9, 2.1, up(91.95), 'copper', t=0.3)
    for k in (4.0, 6.1): rod((*T.at(k, 0.02), up(93.6)), (*T.at(k, 1.8), up(91.97)), 0.045, 'copper')
    for k in (1.6, 8.5): lamp(T, k, up(90.8))
    # the east tower, its door at the upper storey's floor (an estimate: no photo shows this side)
    e = up(91.95) + 0.05
    T2 = tower(E, 16.5, 26.2, 1.8, 11.7, up(97.3), [(x0 + 0.2, x1 + 0.2, e, e + 2.7) for x0, x1 in cols])
    for x0, x1 in (cols[0], cols[2]): glazing(T2, x0 + 0.2, x1 + 0.2, e, e + 2.7, 1, [0.36, 0.72], frame='silver', wall_mat='tower', depth=0.25)
    x0, x1 = cols[1][0] + 0.2, cols[1][1] + 0.2
    opening(T2, x0, x1, e, e + 2.7, 0.25, 'tower')
    glass_doors(T2, x0, x1, e, 2.2, pairs=1, frame='silver', depth=0.25, reveal=False)
    glazing(T2, x0, x1, e + 2.2, e + 2.7, 1, 1, frame='silver', glass='glass_dark', depth=0.25, reveal=False)
    slab(T2, 2.4, 8.1, 1.7, e + 3.1, 'copper', t=0.25)
    for k in (1.6, 8.8): lamp(T2, k, e + 2.3)
    for sd, s, z in ((W, 12.5, 91.4), (W, 29.9, 91.4), (W, 37.5, 91.4), (S, 5.4, 91.4), (S, 13.5, 91.4), (S, 20.2, 91.4), (S, 25.6, 91.4)): lamp(sd.part(0, sd.L, -0.18 if 9 < s < 33 and sd is W or 9.5 < s < 21.3 else 0), s, up(z))
    # the machines on the roof, each on its grey pad
    for x, z, w, d, k in ((1439.8, -2319.2, 2.1, 1.7, 1.3), (1441.0, -2295.0, 2.1, 1.7, 1.2), (1444.5, -2298.2, 2.1, 1.7, 1.2), (1445.6, -2327.0, 2.0, 1.7, 1.1), (1447.1, -2317.5, 2.0, 2.2, 1.7), (1450.9, -2306.8, 2.2, 2.5, 1.9),
                          (1454.6, -2326.9, 2.0, 1.7, 1.3), (1460.6, -2299.2, 1.9, 1.7, 1.5), (1461.4, -2318.2, 2.0, 1.7, 1.3)):
        p = at(x, z)
        box(Side(p + Vector((-w / 2 - 0.7, 0)), p + Vector((w / 2 + 0.7, 0))), 0, w + 1.4, -d / 2 - 0.6, d / 2 + 0.6, deck, deck + 0.05, 'pad', skip='B')
        plant(flat, p.x, -p.y, w, d, deck, k - 0.45)
    for p, q in (((1447.2, -2325.5), (1447.2, -2296.5)), ((1439.5, -2317.9), (1461.0, -2317.2)), ((1448.0, -2298.0), (1460.0, -2297.4))):   # the walkways between them
        a, b = at(*p), at(*q)
        box(Side(a, b), 0, (b - a).length, -0.35, 0.35, deck, deck + 0.04, 'pad', skip='B')
    p = at(1438.6, -2312.2)
    plant(flat, p.x, -p.y, 1.6, 1.6, up(97.05), 0.6)
    # the red post by the door, and the little weeping conifers in the gravel beds
    p = T.at(9.0, 0.9)
    tube(p, 0.09, -0.3, 1.0, 'red', n=6)
    for s, o in ((15.4, 1.1), (27.4, 1.3), (39.6, 1.3)):
        p = W.at(s, o)
        bush(p, 0.5, ground(*p) - 0.1, 2.0, 'cypress', seed=s)


globals()[NAME]()
FOOT[0] = 0.0
finish(NAME, MATS, __file__, high={'hopkins_2255': 3.0, 'sel_family_center': 7.0}.get(NAME, 8.0), floor=0.8 if NAME == 'sel_2535' else 0.1)
