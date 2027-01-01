# Builds the Gladish Community and Cultural Center on State Street, the old Pullman High School, for Pullman Live
# (decision 0313). It is three buildings on the map, so this makes three models that meet: the school itself (main),
# the gym with its low entrance block (gym) and the north-east wing (annex).
#
# Edges and heights are the 2024 lidar survey's own points: parapets at 52.7 and 53.8, the front wing's crowned
# doorways, the gym's roof falling from 53.7 to 50, the low blocks at 45.9, the footbridge from the upper lot at 43.1.
# A photo from the corner of State and Olsen (Wikimedia Commons, 2013) gives the front's windows, counted and placed
# along the wall: five and five in the west block, a narrow one over each arched doorway, pairs and triples between
# brick buttresses in the wing; the cornice with its blocks, the white band, the painted foot, the quoined crowns, the
# gym's long window strip and the entrance block's signs. A second (Commons) shows a doorway close up, and a 2025
# newspaper photo the bridge door with its name. The centre closed in September 2025 and is for sale, still standing.
# Estimates: the back of the school, the gym's north side and most of the annex, which no photo shows.
#
# usage: python -I gladish_center.py <ground.json> <out.blend> <out.glb> main|gym|annex
#   ground.json from node tools/landmark-footprint.mjs --at -485,5 --grid 2 --margin 22 --around --json
#   (or "Early Learning Services" / "The Learning Center, Inc." with --margin 16)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<gladish_center|early_learning_services|the_learning_center>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

PART = ARGS[3]
place(*{'main': (-483.07, 10.33, 35.60), 'gym': (-509.05, 34.25, 38.57), 'annex': (-435.33, -24.07, 33.59)}[PART])
MATS = {
    'brick': ('brick', rgb(236, 186, 144)),
    'pier': ('brick', rgb(206, 150, 114)),
    'new': ('brick', rgb(224, 170, 130)),
    'white': ('trim', rgb(250, 244, 230)),
    'stone': ('stone', rgb(244, 236, 218)),
    'shade': ('trim', rgb(206, 194, 172)),
    'paint': ('trim', rgb(240, 236, 226)),
    'cap': ('trim', rgb(248, 242, 228)),
    'back': ('trim', rgb(206, 196, 180)),
    'flat': ('flat_roof', rgb(236, 230, 216)),
    'metal': ('siding', rgb(206, 208, 206)),
    'frame': ('trim', rgb(250, 248, 240)),
    'kit': ('iron', rgb(176, 178, 172)),
    'line': ('iron', rgb(92, 92, 92)),
    'dark': ('iron', rgb(60, 54, 52)),
    'door': ('trim', rgb(150, 78, 58)),
    'board': ('trim', rgb(104, 60, 44)),
    'gold': ('trim', rgb(246, 206, 74)),
    'blue': ('trim', rgb(58, 78, 112)),
    'glass': ('glass', rgb(98, 126, 136)),
    'glass_dark': ('glass', rgb(52, 68, 78)),
    'light': ('lamp', rgb(255, 236, 196)),
}
P = turned(-520.2, 16.2, 32.4)           # across the school towards State Street's corner, and south-west along it
u = up
# The floors, as heights on the survey: the top row of windows, the middle one and the ground floor's.
TOP, MID, LOW = (u(47.8), u(50.15)), (u(43.35), u(46.0)), (u(39.85), u(41.6))
BAND = (u(41.75), u(42.3))


def side(a, b):
    return Side(P(*a), P(*b))


def brick_wall(sd, top, wins, mat='brick', painted=False, ways=()):
    """A brick wall with its windows, given as (from, to, floor, top, panes across)."""
    holes = [w[:4] for w in wins] + list(ways)
    f = foot(sd)
    if painted:
        holed(sd, f, u(39.75), holes, 'paint', step=14, lifts=False)
        holed(sd, u(39.75), top, holes, mat, step=14, lifts=False)
    else:
        holed(sd, f, top, holes, mat, step=14, lifts=False)
    for a, b, z0, z1, cols in wins:
        tall = z1 - z0 > 2.0
        window(sd, a, b, z0, z1, cols, (0.68,) if tall else 1, 'white', 'frame', 0.14, 0.09)
        box(sd, a - 0.1, b + 0.1, 0, 0.12, z0 - 0.16, z0, 'white', skip='KB')
    return sd


def cornice(sd, z, s0=0.0, s1=None, blocks=True):
    """The white cornice with its row of blocks."""
    s1 = sd.L if s1 is None else s1
    box(sd, s0, s1, 0, 0.42, z, z + 0.3, 'white', skip='K')
    box(sd, s0, s1, 0, 0.16, z - 0.5, z, 'shade', skip='KT')
    if blocks:
        n = max(1, round((s1 - s0) / 1.05))
        for k in range(n):
            s = s0 + (s1 - s0) * (k + 0.5) / n
            face(sd, s - 0.2, s + 0.2, z - 0.38, z, 'white', 0.33)
            quad((*sd.at(s - 0.2, 0.16), z - 0.38), (*sd.at(s + 0.2, 0.16), z - 0.38), (*sd.at(s + 0.2, 0.33), z - 0.38), (*sd.at(s - 0.2, 0.33), z - 0.38), 'shade')


def buttress(sd, s, top, w=0.62, out=0.32):
    box(sd, s - w / 2, s + w / 2, 0, out, foot(sd), top, 'pier', skip='KTB')
    a, b, A, B = sd.at(s - w / 2, out), sd.at(s + w / 2, out), sd.at(s - w / 2), sd.at(s + w / 2)
    quad((*a, top), (*b, top), (*B, top + 0.35), (*A, top + 0.35), 'white')


def crown(sd, s0, s1, z0, z1, out=0.4):
    """The tall panel over a doorway: brick between quoined white piers, under a stone cap."""
    box(sd, s0, s1, -0.35, out, z0, z1 - 0.22, 'pier', skip='B')
    box(sd, s0 - 0.12, s1 + 0.12, -0.42, out + 0.12, z1 - 0.24, z1, 'white', skip='')
    for a, way in ((s0, 1), (s1, -1)):
        n = 6
        for k in range(n):
            w = 0.62 if k % 2 else 0.42
            lo, hi = z0 + (z1 - 0.24 - z0) * k / n, z0 + (z1 - 0.24 - z0) * (k + 1) / n
            face(sd, *sorted((a, a + way * w)), lo, hi, 'stone', out + 0.04)
    m0, m1 = s0 + 1.0, s1 - 1.0
    for z in (z0 + 0.25, z1 - 0.62):
        face(sd, m0, m1, z, z + 0.16, 'white', out + 0.03)
    m = (m0 + m1) / 2
    face(sd, m - 0.32, m + 0.32, z1 - 1.05, z1 - 0.2, 'stone', out + 0.05)


def doorway(sd, s0, s1, words=None):
    """The arched doorway in its white stone, with the narrow windows over it."""
    m, w = (s0 + s1) / 2, 1.45
    z0 = seen(sd, m) + 0.05
    z1, spring = u(43.35), z0 + 2.3
    top = min(z1 - 0.95, z0 + 3.05)
    arch = [(w * math.cos(math.pi * k / 8), spring + (top - spring) * math.sin(math.pi * k / 8)) for k in range(9)]
    half = (s1 - s0) / 2 - 0.05
    shape(sd, m, 0.42, [(-half, z0 + 2.0), (-w, z0 + 2.0)] + arch[::-1] + [(w, z0 + 2.0), (half, z0 + 2.0), (half, z1), (-half, z1)], 'stone')
    for a, b in ((-half, -w), (w, half)):
        face(sd, m + a, m + b, foot(sd), z0 + 2.0, 'pier', 0.42)
    for a, b in zip(arch, arch[1:]):          # the arch's own thickness
        quad((*sd.at(m + b[0], 0.42), b[1]), (*sd.at(m + a[0], 0.42), a[1]), (*sd.at(m + a[0], -0.5), a[1]), (*sd.at(m + b[0], -0.5), b[1]), 'shade')
    for x, flip in ((-w, 0), (w, 1)):
        q = [(*sd.at(m + x, 0.42), z0 - 0.4), (*sd.at(m + x, -0.5), z0 - 0.4), (*sd.at(m + x, -0.5), spring), (*sd.at(m + x, 0.42), spring)]
        poly(q[::-1] if flip else q, 'pier')
    q = [(*sd.at(m - half, 0.42), z1), (*sd.at(m + half, 0.42), z1), (*sd.at(m + half, 0), z1 + 0.1), (*sd.at(m - half, 0), z1 + 0.1)]
    poly(q, 'white')
    face(sd, m - w, m + w, z0 - 0.2, top, 'dark', -0.5)
    for a, b in ((-w + 0.12, -0.05), (0.05, w - 0.12)):
        face(sd, m + a, m + b, z0, z0 + 2.15, 'door', -0.46)
        face(sd, m + a + 0.2, m + b - 0.2, z0 + 0.95, z0 + 1.95, 'glass_dark', -0.44)
    face(sd, m - half + 0.5, m + half - 0.5, z1 - 0.72, z1 - 0.2, 'white', 0.45)
    if words:
        text(sd, m, 0.47, z1 - 0.46, words, 0.26, 'line', width=min(3.2, 2 * half - 1.2))
    for k in (-1, 1):
        face(sd, m + k * (half - 0.28) - 0.12, m + k * (half - 0.28) + 0.12, z0 + 2.3, z1 - 0.15, 'shade', 0.45)
    box(sd, m - 0.14, m + 0.14, 0.42, 0.62, z1 - 0.95, z1 - 0.75, 'light', skip='K')


def roof_unit(e, d, z, w=1.6, h=1.0):
    crate(P, e - w / 2, e + w / 2, d - w / 2, d + w / 2, z - 0.2, z + h, 'kit', 'line')


def main():
    # ---- The west block ----
    A, R = u(52.75), u(51.75)
    ring = [(-2.4, 0.0), (30.4, 0.0), (30.4, 0.9), (41.9, 0.9), (41.9, -18.4), (-2.4, -18.4)]
    flat([P(*p) for p in ring], A, R, w=0.35, over=0.1, lip=0.3)
    front = side((41.9, 0.9), (41.9, -18.4))
    xs = [1.4 + 1.66 * k for k in range(5)] + [10.5 + 1.62 * k for k in range(5)]
    brick_wall(front, A - 0.3, [(x, x + 1.28, *row, 1) for x in xs for row in (TOP, MID, LOW)], painted=True)
    cornice(front, u(50.75))
    box(front, 0, front.L, 0, 0.12, *BAND, 'white', skip='K')
    street = side((30.4, 0.9), (41.9, 0.9))
    brick_wall(street, A - 0.3, [(1.9, 3.3, u(47.6), u(49.5), 2), (1.9, 3.3, u(43.5), u(45.6), 2)])
    cornice(street, u(50.75), 5.2)
    cornice(street, u(50.75), 0.7, 4.6, blocks=False)
    for s in (0.35, 4.95): buttress(street, s, u(50.6), 0.7, 0.4)
    crown(street, 0.0, 5.3, u(51.05), u(54.0))
    for a, b in ((6.4, 6.9), (10.2, 10.7)):        # the darker brick lines and little stone squares
        face(street, a + 0.2, a + 0.32, u(42.5), u(49.8), 'pier', 0.012)
        for z in (42.6, 49.7): face(street, a + 0.12, a + 0.4, u(z), u(z) + 0.28, 'white', 0.02)
    brick_wall(side((-2.4, 0.0), (0.4, 0.0)), A - 0.3, [])
    face(side((0.4, 0.0), (30.4, 0.0)), 0, 30, u(45), A - 0.3, 'brick')
    west = side((-2.4, -18.4), (-2.4, 0.0))
    brick_wall(west, A - 0.3, [(a, a + 3.2, *row, 3) for a in (1.6, 7.4, 13.2) for row in ((u(47.6), u(49.4)),)])
    north = side((21.3, -18.4), (-2.4, -18.4))
    brick_wall(north, A - 0.3, [(a, a + 2.6, u(47.6), u(49.6), 2) for a in (1.2, 5.6, 10.0, 14.4, 18.8)])
    for sd in (west, north): line(sd, 0, sd.L, u(50.7), 'shade', 0.3, 0.03)

    # ---- The front wing with its two crowned doorways ----
    B = u(53.8)
    flat([P(*p) for p in [(30.0, -18.4), (42.7, -18.4), (42.7, -49.6), (30.0, -49.6)]], B, u(52.0), w=0.35, over=0.1, lip=0.3)
    sd = side((42.7, -18.4), (42.7, -49.6))
    wins = []
    at_ = lambda D: D - 18.4
    bays = [(at_(24.4), at_(27.6), 2, 2.1)] + [(at_(27.6 + 3.86 * k), at_(27.6 + 3.86 * (k + 1)), 3, 2.95) for k in range(5)] + [(at_(46.9), at_(49.6), 2, 2.0)]
    for a, b, n, w in bays:
        m = (a + b) / 2
        wins += [(m - w / 2, m + w / 2, *row, n) for row in (TOP, MID, LOW)]
    m1 = at_(21.6)
    wins += [(m1 - 0.55, m1 + 0.55, *row, 1) for row in ((u(48.0), u(49.9)), (u(44.0), u(45.8)))]
    way = [(m1 - 1.45, m1 + 1.45, foot(sd) + 0.1, seen(sd, m1) + 3.05)]
    brick_wall(sd, B - 0.3, wins, painted=True, ways=way)
    cornice(sd, u(50.9), at_(24.2))
    box(sd, at_(24.2), sd.L, 0, 0.12, *BAND, 'white', skip='K')
    for a, b, *_ in bays[1:]: buttress(sd, a, u(50.3))
    for D in (19.5, 23.9): buttress(sd, at_(D), u(51.0), 0.8, 0.5)
    crown(sd, at_(19.1), at_(24.3), u(51.1), u(54.6), 0.45)
    doorway(sd, at_(19.9), at_(23.5), 'PULLMAN HIGH SCHOOL')
    brick_wall(side((41.9, -18.4), (42.7, -18.4)), B - 0.3, [])
    face(side((30.0, -18.4), (42.7, -18.4)), 0, 12.7, u(51.5), B - 0.3, 'brick')
    # The wing's lower back half.
    flat([P(*p) for p in [(21.3, -18.4), (30.2, -18.4), (30.2, -57.5), (21.3, -57.5)]], u(51.0), u(50.7), w=0.3, over=0.1, lip=0.3)
    rear = side((21.3, -57.5), (21.3, -18.4))
    way = [(0.9, 3.7, u(43.15), u(46.2))]
    rows = ((u(47.6), u(49.6)), (u(43.9), u(46.0)))
    brick_wall(rear, u(50.7), [(a, a + 4.0, *row, 4) for a in (5.2, 10.4, 15.6, 20.8, 26.0, 31.2) for row in rows], ways=way)
    line(rear, 4.6, rear.L, u(46.9), 'white', 0.35, 0.03)
    face(side((30.0, -49.6), (30.0, -18.4)), 0, 31.2, u(50.7), B - 0.3, 'brick')
    face(side((42.7, -49.6), (30.0, -49.6)), 0, 12.7, u(51), B - 0.3, 'brick')

    # ---- The second doorway's bay, forward of the wing, and the end block ----
    D0, D1 = -49.6, -57.3
    C = u(54.3)
    flat([P(*p) for p in [(30.0, D0), (44.0, D0), (44.0, D1), (30.0, D1)]], u(53.0), u(52.3), w=0.35, over=0.1, lip=0.3)
    bay = side((44.0, D0), (44.0, D1))
    m = bay.L / 2
    ways = [(m - 1.45, m + 1.45, foot(bay) + 0.1, seen(bay, m) + 3.05)]
    brick_wall(bay, u(52.7), [(m - 0.55, m + 0.55, *row, 1) for row in ((u(48.0), u(49.9)), (u(44.0), u(45.8)))], ways=ways)
    for s in (0.45, 1.9, bay.L - 1.9, bay.L - 0.45): buttress(bay, s, u(51.0), 0.75, 0.5)
    crown(bay, 1.2, bay.L - 1.2, u(51.1), C, 0.45)
    doorway(bay, 2.0, bay.L - 2.0)
    brick_wall(side((42.7, D0), (44.0, D0)), u(52.7), [])
    brick_wall(side((44.0, D1), (43.7, D1)), u(52.7), [])
    face(side((44.0, D1), (30.0, D1)), 0, 14, u(51), u(52.7), 'brick')
    face(side((30.0, D1), (30.0, D0)), 0, 7.7, u(50.7), u(52.7), 'brick')
    flat([P(*p) for p in [(21.4, D1), (43.8, D1), (43.8, -68.0), (21.4, -68.0)]], u(51.7), u(51.1), w=0.35, over=0.1, lip=0.3)
    end = side((43.8, D1), (43.8, -68.0))
    brick_wall(end, u(51.4), [(a, a + 2.4, z0, z1, 2) for a in (1.6, 6.4) for z0, z1 in ((u(47.8), u(50.0)), (u(43.4), u(45.8)), (u(38.6), u(40.8)))])
    box(end, 0, end.L, 0, 0.12, *BAND, 'white', skip='K')
    cornice(end, u(50.75))
    brick_wall(side((21.4, -68.0), (21.4, -57.5)), u(51.4), [(a, a + 3.6, *row, 3) for a in (1.4, 6.2) for row in rows])

    # ---- The low rooms and the terrace behind, and the bridge from the upper lot to the back door ----
    low = [(0.0, -18.4), (11.7, -18.4), (11.7, -26.5), (0.0, -26.5)]
    flat([P(*p) for p in low], u(45.6), u(45.35), w=0.25, over=0.12, lip=0.35)
    brick_wall(side((11.7, -26.5), (0.0, -26.5)), u(45.3), [(a, a + 2.4, u(43.6), u(44.8), 2) for a in (2.0, 7.0)], 'new')
    brick_wall(side((0.0, -26.5), (0.0, -18.4)), u(45.3), [], 'new')
    brick_wall(side((11.7, -18.4), (11.7, -26.5)), u(45.3), [], 'new')
    flat([P(*p) for p in [(11.7, -18.4), (21.3, -18.4), (21.3, -26.8), (11.7, -26.8)]], u(43.45), u(43.2), w=0.2, over=0.1, lip=0.3)
    ter = side((21.3, -26.8), (11.7, -26.8))
    z = seen(ter, 5)
    brick_wall(ter, u(43.2), [(5.6, 8.6, z + 0.9, u(42.7), 2)], 'new', ways=[(1.6, 3.4, z, z + 2.15)])
    solid_door(ter, 1.6, 3.4, z, 2.15, wall_mat='white')
    deck = side((21.3, -54.9), (4.6, -54.9)).flip()
    zz = u(43.12)
    box(deck, 0, 16.7, 0, -3.3, zz - 0.4, zz, 'shade')
    for o in (0.0, -3.3):
        pts = [tuple(deck.at(s, o)) for s in (0, 15.6)]
        fence(pts, zz, 1.05, 'kit', 1.1)
    for s in (2.2, 9.0):
        for o in (-0.5, -2.8):
            p = deck.at(s, o)
            tube(p, 0.22, ground(*p) - 0.4, zz - 0.4, 'shade', n=6, top=False)
    for o in (0.35, -3.65):                    # brick piers at the door with their grey posts
        box(deck, 15.6, 16.7, o - 0.3, o + 0.3, ground(*deck.at(16, o)) - 0.4, zz + 1.5, 'pier', skip='B')
        box(deck, 15.5, 16.7, o - 0.38, o + 0.38, zz + 1.5, zz + 1.68, 'white')
        box(deck, 16.0, 16.25, o - 0.12, o + 0.12, zz + 1.68, zz + 3.9, 'kit', skip='B')
    opening(rear, 0.9, 3.7, u(43.15), u(46.2), 0.3, 'white')
    glazing(rear, 0.9, 3.7, u(45.35), u(46.2), 3, 2, 'frame', 'glass_dark', 0.3, reveal=False)
    for k in range(3):
        a = 0.9 + 0.933 * k
        face(rear, a + 0.02, a + 0.91, u(43.15), u(45.35), 'white', -0.28)
        face(rear, a + 0.18, a + 0.75, u(44.1), u(45.2), 'glass_dark', -0.26)
    box(rear, 0.3, 4.3, 0, 0.22, u(46.15), u(47.35), 'white', skip='K')
    text(rear, 2.3, 0.24, u(46.95), 'GLADISH COMMUNITY AND', 0.25, 'blue', width=3.3)
    text(rear, 2.3, 0.24, u(46.52), 'CULTURAL CENTER', 0.25, 'blue', width=2.5)
    for s in (0.45, 4.15): face(rear, s - 0.12, s + 0.12, u(45.5), u(45.74), 'white', 0.02)

    # ---- The brown board on the lawn at the corner ----
    p = P(69.6, 16.0)
    t = Vector((math.cos(math.radians(12)), math.sin(math.radians(12))))
    s = Side(p - t * 1.55, p + t * 1.55)
    gz = ground(*p)
    box(s, 0, 3.1, -0.06, 0.06, gz + 0.35, gz + 1.95, 'board')
    for a in (0.25, 2.85): box(s, a - 0.08, a + 0.08, -0.16, -0.06, gz - 0.4, gz + 1.9, 'board', skip='B')
    for k, words in enumerate(('GLADISH', 'COMMUNITY', '& CULTURAL', 'CENTER')):
        text(s, 1.55, 0.075, gz + 1.7 - 0.36 * k, words, 0.24, 'gold', width=(1.9, 2.6, 2.6, 1.7)[k])
    # Vents and units on the roofs.
    for e, d in ((3.5, -12.0), (14.0, -5.0), (17.5, -13.6), (28.0, -6.0), (34.0, -4.5), (26.8, -14.8)): roof_unit(e, d, R, 1.7)
    for e, d in ((36.5, -24.5), (36.0, -36.0), (38.0, -47.5)): roof_unit(e, d, u(52.0), 1.6)
    roof_unit(25.6, -48.0, u(50.7), 2.6, 1.6)
    finish('gladish_center', MATS, __file__, high=11.0, floor=0.0)


def gym():
    E0, E1 = 0.8, 28.8
    fall = lambda x, y: u(53.72) - 0.252 * ((P(0, 0) - Vector((x, y))).dot(P(0, 0) - P(0, 1)))
    # The hall's own roof, falling to the street, and the grey wall that stands up beside it.
    roof([P(4.0, 0.0), P(25.9, 0.0), P(25.9, 14.9), P(4.0, 14.9)], fall, 0.35, 'flat', 'metal', 'back', lit='cap')
    for a, b in (((25.9, 14.9), (25.9, 0.0)), ((4.0, 0.0), (4.0, 14.9))):
        slope_wall(side(a, b), [(99, 'metal')], fall, foot=u(49.6), over=0.33)
    B = u(50.55)
    for a, b in ((E0, 4.0), (25.9, E1)):
        ring = [(a, 0.0), (b, 0.0), (b, 14.0), (a, 14.0)]
        flat([P(*p) for p in ring], B, B - 0.12, w=0.25, over=0.05, lip=0.22)
    low = u(50.05)
    flat([P(*p) for p in [(E0, 14.0), (E1, 14.0), (E1, 16.4), (E0, 16.4)]], low, low - 0.12, w=0.25, over=0.05, lip=0.22)
    street = side((E0, 16.4), (E1, 16.4))
    zs = seen(street, 20)
    strip = [(3.0, 22.6, u(46.7), u(47.9))]
    small = [(14.6, 19.4, u(42.0), u(43.1)), (21.0, 25.4, u(41.0), u(42.1))]
    holed(street, foot(street), low - 0.2, strip + small, 'new', step=7, lifts=False)
    ribbon(street, *strip[0], 15, 'white', every=6)
    line(street, 3.0, 22.6, u(47.3), 'frame', 0.07, -0.12)
    for w in small: ribbon(street, *w, 5, 'white', every=6)
    for a, b in (((E1, 16.4), (E1, 14.0)),): brick_wall(side(a, b), low - 0.2, [], 'new')
    brick_wall(side((E1, 14.0), (E1, 0.0)), B - 0.2, [], 'new')
    brick_wall(side((E0, 0.0), (E0, 14.0)), B - 0.2, [], 'new')
    brick_wall(side((E0, 14.0), (E0, 16.4)), low - 0.2, [], 'new')
    # The low rooms up the hill.
    flat([P(*p) for p in [(-7.0, 1.6), (E0, 1.6), (E0, 16.0), (-7.0, 16.0)]], u(46.0), u(45.8), w=0.25, over=0.2, lip=0.4)
    sd = side((-7.0, 1.6), (-7.0, 16.0))
    brick_wall(sd, u(45.7), [(a, a + 2.4, u(44.4), u(45.3), 2) for a in (2.0, 6.0, 10.0)], 'new')
    brick_wall(side((-7.0, 16.0), (E0, 16.0)), u(45.7), [(2.2, 5.6, u(44.3), u(45.3), 3)], 'new')
    brick_wall(side((E0, 1.6), (-7.0, 1.6)), u(45.7), [], 'new')
    # The entrance block below, with its white bands and boards.
    H = u(46.05)
    flat([P(*p) for p in [(E1, 7.6), (36.0, 7.6), (36.0, 16.4), (E1, 16.4)]], H, H - 0.25, w=0.3, over=0.35, lip=0.6)
    brick_wall(side((E1, 16.4), (36.0, 16.4)), H - 0.5, [(4.6, 5.5, u(41.3), u(45.0), 1)], 'new')
    f = side((36.0, 16.4), (36.0, 7.6))
    brick_wall(f, H - 0.5, [(2.1, 7.4, u(44.0), u(45.0), 4), (1.5, 4.0, u(41.1), u(42.1), 2), (5.9, 7.4, u(41.1), u(42.1), 2)], 'new')
    box(f, 2.4, 7.6, 0.05, 0.14, u(45.02), u(45.42), 'white', skip='K')
    text(f, 5.0, 0.16, u(45.22), 'GLADISH COMMUNITY & CULTURAL CENTER', 0.2, 'blue', width=4.8)
    box(f, 3.3, 5.9, 0, 0.1, u(42.5), u(43.8), 'white', skip='K')
    for z in (42.0, 43.1, 44.2, 45.1): face(f, 8.15, 8.6, u(z), u(z) + 0.45, 'stone', 0.02)
    flat([P(*p) for p in [(29.0, 0.9), (34.4, 0.9), (34.4, 7.6), (29.0, 7.6)]], u(45.95), u(45.8), w=0.25, over=0.15, lip=0.35)
    g = side((34.4, 7.6), (34.4, 0.9))
    zd = seen(g, 3) + 0.05
    brick_wall(g, u(45.6), [(0.5, 1.4, u(43.6), u(44.6), 1), (2.2, 3.1, u(43.6), u(44.6), 1)], 'new', ways=[(0.6, 4.2, zd, zd + 2.35)])
    face(g, 3.9, 5.1, u(43.6), u(44.6), 'white', 0.03)
    opening(g, 0.6, 4.2, zd, zd + 2.35, 0.5, 'white')
    for k in range(4):
        a = 0.6 + 0.9 * k
        face(g, a, a + 0.9, zd, zd + 2.35, 'door', -0.5)
        face(g, a + 0.16, a + 0.74, zd + 0.35, zd + 2.1, 'glass_dark', -0.47)
    face(g, 4.3, 6.4, zd, zd + 2.3, 'white', 0.02)
    box(g, 0.0, 6.6, 0, 2.2, u(42.35), u(42.75), 'white', skip='K')
    box(g, 2.2, 2.6, 0.9, 1.3, u(42.27), u(42.35), 'light', skip='T')
    # The white rails of the steps up from the street.
    walk = side((38.2, 17.6), (38.2, 13.0))
    for o in (0.0, 1.7):
        fence([tuple(walk.at(s, o)) for s in (0, walk.L)], max(seen(walk, 0), seen(walk, walk.L)), 1.0, 'white', 0.9)
    finish('early_learning_services', MATS, __file__, high=9.0, floor=0.0)


def annex():
    H, L = u(51.7), u(47.4)
    flat([P(*p) for p in [(21.4, -68.0), (49.2, -68.0), (49.2, -89.3), (21.4, -89.3)]], H, u(51.1), w=0.35, over=0.1, lip=0.35)
    flat([P(*p) for p in [(49.2, -68.4), (77.0, -68.4), (77.0, -90.6), (49.2, -90.6)]], L, u(46.9), w=0.35, over=0.1, lip=0.35)
    south = side((43.8, -68.0), (49.2, -68.0))
    brick_wall(south, H - 0.3, [(1.2, 4.2, z0, z1, 3) for z0, z1 in ((u(48.6), u(50.4)), (u(44.4), u(46.2)))], 'new')
    hi = side((49.2, -68.0), (49.2, -89.3))
    holed(hi, u(46.8), H - 0.3, [(1.5, 19.8, u(48.7), u(50.3))], 'new', lifts=False)
    ribbon(hi, 1.5, 19.8, u(48.7), u(50.3), 14, 'white', every=5)
    brick_wall(side((49.2, -68.0), (49.2, -68.4)), H - 0.3, [], 'new')
    brick_wall(side((49.2, -90.6), (49.2, -89.3)), L - 0.3, [], 'new')
    west = side((21.4, -89.3), (21.4, -68.0))
    brick_wall(west, H - 0.3, [(a, a + 3.6, z0, z1, 3) for a in (1.4, 6.4, 11.4, 16.4) for z0, z1 in ((u(48.0), u(50.0)), (u(44.0), u(46.0)))], 'new')
    north = side((49.2, -89.3), (21.4, -89.3))
    brick_wall(north, H - 0.3, [(a, a + 3.6, z0, z1, 3) for a in (2.0, 8.4, 14.8, 21.2) for z0, z1 in ((u(48.0), u(50.0)), (u(44.0), u(46.0)), (u(40.0), u(42.0)))], 'new')
    for a, b, wins in (((49.2, -68.4), (77.0, -68.4), 5), ((77.0, -68.4), (77.0, -90.6), 4), ((77.0, -90.6), (49.2, -90.6), 5)):
        sd = side(a, b)
        w = sd.L / wins
        ws = [(k * w + 0.9, (k + 1) * w - 0.9, u(44.4), u(46.0), 3) for k in range(wins)] + [(k * w + 0.9, (k + 1) * w - 0.9, u(40.0), u(41.6), 3) for k in range(wins)]
        ways = []
        if wins == 4:
            z = seen(sd, sd.L / 2) + 0.05
            ways = [(sd.L / 2 - 1.1, sd.L / 2 + 1.1, z, z + 2.3)]
        brick_wall(sd, L - 0.3, ws, 'new', ways=ways)
        for c in ways: glass_doors(sd, *c[:3], 2.3, 1, wall_mat='white')
        line(sd, 0, sd.L, u(42.9), 'white', 0.3, 0.03)
    for e, d in ((28.0, -74.0), (31.0, -80.0), (38.0, -82.0), (33.0, -85.0), (42.0, -73.0)): roof_unit(e, d, u(51.1), 1.7)
    for e, d in ((56.0, -76.0), (66.0, -82.0)): roof_unit(e, d, u(46.9), 1.9)
    finish('the_learning_center', MATS, __file__, high=11.0, floor=0.0)


{'main': main, 'gym': gym, 'annex': annex}[PART]()
