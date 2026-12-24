# Builds SEL's two Zocholl research and development buildings for Pullman Live (decision 0240): each to its
# true shape from its outline, the aerial view and the lidar ground, matched to photos of it. They're one
# design built twice, so one script holds both; the last argument says which.
#
# From the company's photos of the pair (the west sides from the air and nearly level, the south ends, the
# north ends) and a newspaper's drawing of the footbridge:
#   - three storeys: two of white panels with level bands of dark windows, over a grey ground floor with
#     large windows in twelve panes;
#   - the long west side of the first: four wide bays, a middle part a little proud of the wall with three
#     narrower windows over the white canopy and glass entrance, one narrow window, then three wide bays;
#   - the second the same, but for its middle: a dark tower as high as the roof with tall glass in it;
#   - six bays on the short ends, and what stands under them: doors, and slits where the ground is high;
#   - the stair house on each roof, at the north end of the first and the south end of the second.
# From the aerial view: the long roof machines, the canopies, the umbrellas, the footbridge and its towers' feet.
# From the drawing: the footbridge goes into the first building's top floor between two pairs of lattice
# masts made to look like power line towers.
# Estimates: heights (scaled from the photos, and the top floor from the bridge), the east sides' windows
# (taken to match the west ones, as in the drawing), and the masts' sizes.
#
# usage: python -I zocholl_buildings.py <ground.json> <out.blend> <out.glb> <zocholl_building | zocholl_2_building>
#   ground.json from node tools/landmark-footprint.mjs "Zocholl Building" --grid 4 --margin 28 --json
#   (or "Zocholl 2 Building")
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<stem>.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

STEM = ARGS[3]
FIRST = STEM == 'zocholl_building'
MATS = {
    'wall': ('trim', rgb(228, 235, 242)),
    'joint': ('trim', rgb(205, 204, 200)),
    'base': ('trim', rgb(146, 153, 166)),
    'joint2': ('trim', rgb(122, 125, 132)),
    'dark': ('trim', rgb(110, 113, 121)),
    'cap': ('trim', rgb(222, 226, 228)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(242, 245, 247)),
    'stair': ('siding', rgb(176, 188, 197)),
    'canopy': ('trim', rgb(244, 243, 238)),
    'under': ('trim', rgb(200, 200, 196)),
    'frame': ('iron', rgb(58, 62, 68)),
    'pale': ('iron', rgb(206, 210, 212)),
    'door': ('trim', rgb(196, 198, 196)),
    'kit': ('iron', rgb(172, 182, 194)),
    'line': ('iron', rgb(92, 96, 98)),
    'steel': ('iron', rgb(188, 194, 198)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'umbrella': ('trim', rgb(72, 96, 138)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
WIDE = (0.19, 0.5, 0.81)                  # a wide window's upright bars: narrow, wide, wide, narrow

if FIRST:
    B, LONG, DEEP = Frame((0, 43.32), -68.64), 79.9, 39.4         # u runs south from the north-east corner, v west
    FL, OUT = 1.5, 0.5
    WEST = [(1.6, 7.4), (10.4, 16.2), (19.3, 25.1), (28.1, 33.9), (53.3, 59.2), (62.5, 68.4), (71.8, 77.7)]
    NARROW = (48.8, 50.4)
    MID = (35.5, 47.7)
    ENDS = [(1.1 + 6.56 * k, 4.9 + 6.56 * k) for k in range(6)]
else:
    B, LONG, DEEP = Frame((9.46, 47.92), -69.37), 82.6, 42.9
    FL, OUT = 0.95, 1.3
    WEST = [(1.6, 7.7), (10.8, 16.9), (20.1, 26.2), (29.4, 35.5), (55.7, 61.8), (65.0, 71.1), (74.5, 80.6)]
    NARROW = (50.9, 52.5)
    MID = (36.8, 49.8)
    ENDS = [(1.7 + 7.1 * k, 5.7 + 7.1 * k) for k in range(6)]
F2, F3 = FL + 4.45, FL + 8.75             # the floors above; the footbridge comes in level with the top one
BAND = F2 + 0.1                           # where the grey ends
W2, W3 = (F2 + 1.15, F2 + 2.75), (F3 + 1.15, F3 + 2.75)
GW = (FL + 0.45, FL + 3.55)
TOP = F3 + 4.75
FOOT[0] = -0.4


def m(x, z):
    """A spot of the aerial view, measured on the roof as it leans in the picture, as (u, v)."""
    nw, ne, sw = ((764.8, -1725.5), (803.0, -1739.3), (793.3, -1651.5)) if FIRST else ((854.5, -1760.0), (893.9, -1774.2), (883.0, -1685.5))
    ux, uz, vx, vz = sw[0] - nw[0], sw[1] - nw[1], nw[0] - ne[0], nw[1] - ne[1]
    dx, dz, k = x - ne[0], z - ne[1], ux * vz - uz * vx
    return (dx * vz - dz * vx) / k * LONG, (ux * dz - uz * dx) / k * DEEP


def pane(side, h, wall_mat, marks=(), rows=(), glass='glass_dark', frame='frame', depth=0.18):
    """A window in its hole, with its bars where `marks` and `rows` say (0 to 1)."""
    s0, s1, z0, z1 = h
    glazing(side, s0, s1, z0, z1, 1, list(rows), wall_mat=wall_mat, glass=glass, depth=depth, bar=0.08, frame=frame)
    for k in marks:
        s = s0 + (s1 - s0) * k
        face(side, s - 0.04, s + 0.04, z0, z1, frame, -depth + 0.03)


def wide(side, h, k, low=False):
    """One of the wide windows, three panes high on the ground floor."""
    big = h[1] - h[0] > 3
    pane(side, h, 'base' if low else 'wall', WIDE if big else (), (0.34, 0.67) if low else (), 'glass' if k * 7 % 5 == 1 else 'glass_dark')


def door_in(side, h, at):
    """A pale door frame standing in a large window."""
    s = h[0] + (h[1] - h[0]) * at
    for a, b, z0, z1 in ((s - 0.55, s - 0.45, h[2] - 0.4, h[2] + 1.95), (s + 0.45, s + 0.55, h[2] - 0.4, h[2] + 1.95), (s - 0.55, s + 0.55, h[2] + 1.87, h[2] + 1.97)):
        face(side, a, b, z0, z1, 'pale', -0.1)


def seen(side, h, by=0.25):
    """Whether a ground-floor window stands clear of the ground outside."""
    return max(ground(*side.at(s, 0.6)) for s in h[:2]) < h[2] - by


def windows(side, ups, lows, lines, extra=(), cut=None):
    """One side: the two upper rows, the ground floor's windows, [hole, ...], the lines between the panels,
    and `extra` holes filled in by hand. `cut` leaves out the stretch covered by the middle part."""
    upper = [(a, b, *z) for z in (W3, W2) for a, b in ups]
    lows = [h for h in lows if seen(side, h)]
    holes = upper + lows + list(extra)
    for s0, s1 in ([(0, side.L)] if not cut else [(0, cut[0]), (cut[1], side.L)]):
        holed(side, ZB, BAND, holes, 'base', s0=s0, s1=s1, step=16)
        holed(side, BAND, TOP - 0.3, holes, 'wall', s0=s0, s1=s1, step=16)
    for k, h in enumerate(upper): wide(side, h, k)
    for k, h in enumerate(lows): wide(side, h, k + 2, True)
    skip = holes + ([(cut[0], cut[1], -9, 99)] if cut else [])
    joints(side, 0, 0, 99, level=[F3 - 0.05], skip=skip)
    joints(side, 0, 0, 99, 'joint2', level=[BAND - 0.03], skip=skip)
    for s in lines:
        face(side, s - 0.03, s + 0.03, BAND, TOP - 0.32, 'joint', 0.012)
        g = max(FOOT[0], ground(*side.at(s, 0.4)))
        if g < BAND - 0.4: face(side, s - 0.03, s + 0.03, g, BAND, 'joint2', 0.012)
        if g < FL + 1.5: lamp(side, s, GW[1] + 0.35)
    return lows


def mirror(bays):
    return [(LONG - b, LONG - a) for a, b in bays[::-1]]


def middle(side, s0, s1, out, top, mat, band):
    """The walls of the middle part, proud of the side: its two ends (the front is each building's own)."""
    for a, b in ((side.at(s0, 0), side.at(s0, out)), (side.at(s1, out), side.at(s1, 0))):
        r = Side(a, b)
        face(r, 0, r.L, ZB, band, 'base' if mat == 'wall' else mat)
        face(r, 0, r.L, band, top - 0.3, mat)
    return side.part(s0, s1, out)


def canopy(side, s0, s1, o0, o1, z, posts=()):
    box(side, s0, s1, o0, o1, z, z + 0.4, 'canopy', skip='B')
    quad(*[(*side.at(s, o), z) for s, o in ((s0, o0), (s1, o0), (s1, o1), (s0, o1))], 'under')
    for s in posts:
        p = side.at(s, o1 - 0.35)
        tube(p, 0.13, ground(p.x, p.y) - 0.4, z, 'pale', n=6, top=False)


def entrance(side, s0, s1, z0, z1, wall_mat, cols):
    """A glass front with a pair of doors in its middle."""
    mid = (s0 + s1) / 2
    glazing(side, s0, s1, z0, z1, cols, [2.35 / (z1 - z0)], frame='pale', wall_mat=wall_mat, depth=0.35, bar=0.09)
    glass_doors(side, mid - 1.0, mid + 1.0, z0, 2.3, pairs=1, frame='pale', depth=0.3, reveal=False)


# ---- the west side ----------------------------------------------------------------------------------------------------
W = B.side((0, DEEP), (LONG, DEEP))
panel = [(a[1] + b[0]) / 2 for a, b in zip(WEST, WEST[1:])]
lines = [panel[0], panel[1], panel[2], WEST[4][0] - 1.5, panel[4], panel[5]]
low = windows(W, WEST[:4] + [NARROW] + WEST[4:], [(a, b, *GW) for a, b in WEST[:4] + [NARROW] + WEST[4:]], lines, cut=MID)
door_in(W, (*WEST[3], *GW), 0.78)
mid = middle(W, *MID, OUT, TOP, 'wall' if FIRST else 'dark', BAND + 0.75)
c = (MID[1] - MID[0]) / 2
if FIRST:
    trio = [(c - 4.9, c - 3.3), (c - 1.9, c + 1.9), (c + 3.2, c + 4.8)]
    ups = [(a, b, *z) for z in (W3, W2) for a, b in trio]
    E0 = (c - 4.4, c + 4.4, FL - 0.02, FL + 3.4)
    ups = [(a, b, max(z0, BAND + 1.0), z1) for a, b, z0, z1 in ups]
    holed(mid, ZB, BAND + 0.75, [E0], 'dark')
    holed(mid, BAND + 0.75, TOP - 0.3, ups, 'wall')
    for k, h in enumerate(ups): pane(mid, h, 'wall', (0.3, 0.7) if h[1] - h[0] > 3 else ())
    entrance(mid, *E0, 'dark', 6)
    canopy(W, MID[0] + 1.6, MID[1] - 1.1, OUT, OUT + 3.0, FL + 3.75)
    joints(mid, 0, 0, 99, level=[F3 - 0.05])
else:
    hi, two, low_ = (c - 3.2, c + 3.2, F3 + 0.35, F3 + 3.45), (c - 3.2, c + 3.2, F2 + 0.75, F2 + 2.75), (c - 3.2, c + 3.2, FL - 0.02, FL + 3.75)
    holed(mid, ZB, TOP - 0.3, [hi, two, low_], 'dark')
    for h, rows in ((hi, (0.36, 0.68)), (two, (0.5,))):
        pane(mid, h, 'dark', (0.17, 0.39, 0.61, 0.83), rows, 'glass', 'pale', 0.3)
        for k in (0.17, 0.83):            # the pale piers between the middle glass and its side strips
            s = h[0] + (h[1] - h[0]) * k
            box(mid, s - 0.16, s + 0.16, -0.28, 0.0, h[2], h[3], 'pale', skip='KTB')
    entrance(mid, *low_, 'dark', 6)
    canopy(W, 38.6, 46.6, OUT, OUT + 3.4, FL + 3.95, (39.0, 46.2))
# the roof follows the middle part out
inner = [B.at(0, 0), B.at(0, DEEP), B.at(MID[0], DEEP), B.at(MID[0], DEEP + OUT), B.at(MID[1], DEEP + OUT), B.at(MID[1], DEEP), B.at(LONG, DEEP), B.at(LONG, 0)]
RT = TOP - 0.45
rim(inner, TOP, RT, w=0.32)
if not FIRST:                             # the tower stands a little over the roof
    t = [B.at(MID[0], DEEP - 1.6), B.at(MID[0], DEEP + OUT), B.at(MID[1], DEEP + OUT), B.at(MID[1], DEEP - 1.6)]
    for i in range(4):
        sd = Side(t[i], t[(i + 1) % 4])
        face(sd, 0, sd.L, TOP - 0.45, TOP + 0.4, 'dark', 0.07)
    poly([(*p, TOP + 0.4) for p in inset([tuple(p) for p in t], -0.07)], 'dark')

# ---- the east side: the same bays; the footbridge or the upper entrance in the middle -----------------------------------
E_ = B.side((LONG, 0), (0, 0))
eb = mirror(WEST)
small = [(LONG - s1, LONG - s0) for s0, s1 in ((NARROW[0], NARROW[1]), (MID[0] + 1.2, MID[0] + 2.8), (MID[1] - 2.8, MID[1] - 1.2))]
cm = LONG - (MID[0] + MID[1]) / 2
elines = [LONG - s for s in lines]
if FIRST:
    HIGH = 42.3                            # where the footbridge meets the wall
    sB = LONG - HIGH
    door = (sB - 1.0, sB + 1.0, F3 + 0.0, F3 + 2.75)
    back = (sB - 1.9, sB + 1.9, FL + 0.02, FL + 3.5)
    ups = [u for u in eb + small]
    mid2 = (sB - 1.9, sB + 1.9, *W2)
    windows(E_, ups, [(a, b, *GW) for a, b in eb + small[:1]], elines, extra=[door, mid2, back])
    pane(E_, mid2, 'wall', (0.3, 0.7))
    glass_doors(E_, door[0], door[1], door[2], 2.35, pairs=1)
    glazing(E_, door[0], door[1], door[2] + 2.35, door[3], 2, 1, depth=0.12, sill=False)
    entrance(E_, *back, 'base', 4)
else:
    hall = (cm - 2.6, cm + 2.6, F2 + 0.05, F2 + 3.1)
    windows(E_, eb + small, [(a, b, *GW) for a, b in eb], elines, extra=[hall, (cm - 1.9, cm + 1.9, *W3)])
    pane(E_, (cm - 1.9, cm + 1.9, *W3), 'wall', (0.3, 0.7))
    entrance(E_, *hall, 'wall', 4)
    box(E_, cm - 3.6, cm + 3.6, 0, 2.6, F2 - 2.4, F2 + 0.03, 'concrete', skip='KB')
    canopy(E_, cm - 3.3, cm + 3.3, 0, 2.7, F2 + 3.4, (cm - 2.9, cm + 2.9))

# ---- the ends ---------------------------------------------------------------------------------------------------------
N, S = B.side((0, 0), (0, DEEP)), B.side((LONG, DEEP), (LONG, 0))
gaps = [(a[1] + b[0]) / 2 for a, b in zip(ENDS, ENDS[1:])]
slit = (GW[1] - 0.75, GW[1])
if FIRST:                                  # three large windows, the way in, and slits over the planted bank
    way = (ENDS[3][0] - 0.3, ENDS[3][1] + 0.3, FL + 0.02, GW[1])
    windows(N, ENDS, [(a, b, *GW) for a, b in ENDS[:3]] + [(a, b, *slit) for a, b in ENDS[4:]], gaps, extra=[way])
    entrance(N, *way, 'base', 4)
    door_in(N, (*ENDS[2], *GW), 0.8)
    windows(S, ENDS, [(a, b, *GW) for a, b in ENDS], gaps)
    door_in(S, (*ENDS[2], *GW), 0.5)
else:                                      # the ground is up to the windows at the east end
    windows(N, ENDS, [(a, b, *GW) for a, b in ENDS[1:]], gaps)
    door_in(N, (*ENDS[1], *GW), 0.12)
    door_in(N, (*ENDS[2], *GW), 0.88)
    way = (ENDS[4][0] + 0.6, ENDS[4][1] - 0.6, FL + 0.02, FL + 2.75)
    windows(S, ENDS, [(a, b, *GW) for a, b in ENDS[:4] + ENDS[5:]], gaps, extra=[way])
    glass_doors(S, way[0], way[1], way[2], way[3] - way[2], pairs=1, frame='pale', wall_mat='base')


# ---- the roof ---------------------------------------------------------------------------------------------------------
def machine(x, z, w, d, h, fans=0):
    """A roof machine at a spot of the aerial view, w metres along the building; `fans` in pairs at its end."""
    u, v = m(x, z)
    plant(B, u, v, w, d, RT, h)
    for k in range(abs(fans)):
        for o in (-0.7, 0.7):
            p = B.at(u + math.copysign(w / 2 - 0.9 - 1.35 * k, fans), v + o)
            tube(p, 0.5, RT + 0.25 + h, RT + 0.25 + h + 0.35, 'line', n=8)


if FIRST:
    machine(795.0, -1698.0, 13.4, 2.9, 2.0, -3)
    machine(805.3, -1692.0, 12.6, 2.9, 2.0, 3)
    machine(806.8, -1683.0, 2.6, 3.6, 1.8)
    machine(802.0, -1725.0, 3.2, 2.0, 1.4)
    machine(816.8, -1668.3, 4.4, 2.8, 1.5)
    PENT, spots = (0.35, 5.0, 12.2, 19.6), ((801, -1706), (812, -1702), (801, -1667), (811, -1663.5), (794, -1723))
else:
    machine(893.0, -1734.0, 15.0, 3.2, 2.1, -2)
    machine(889.5, -1719.0, 14.4, 3.2, 2.1, 3)
    machine(900.3, -1711.0, 3.4, 5.4, 1.8)
    PENT, spots = (LONG - 5.6, LONG - 0.35, 14.6, 21.8), ((884.8, -1750.5), (880.7, -1736), (888.2, -1729.5), (898.8, -1717))
u0, u1, v0, v1 = PENT                      # the stair house
q = [B.at(u0, v0), B.at(u0, v1), B.at(u1, v1), B.at(u1, v0)]
for i in range(4):
    sd = Side(q[i], q[(i + 1) % 4])
    face(sd, 0, sd.L, RT, RT + 3.0, 'stair')
rim(q, RT + 3.15, RT + 2.95, cap='cap2', back='stair', w=0.2, over=0.05, lip=0.2)
for x, z in spots:
    vent(B.at(*m(x, z)), RT, 0.9, 0.2)


# ---- the footbridge's towers ---------------------------------------------------------------------------------------------
def bar(a, b, r=0.055, mat='steel'):
    """A thin steel member from a to b, three-sided."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    x = d.cross(UP if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
    y = d.cross(x)
    ring = [(x * math.cos(k * 2.0944) + y * math.sin(k * 2.0944)) * r for k in range(3)]
    for k in range(3):
        j = (k + 1) % 3
        quad(a + ring[k], a + ring[j], b + ring[j], b + ring[k], mat)


def lattice(lo, hi, n):
    """A braced mast or beam between two square ends (four corners each), with a zigzag on every face."""
    lo, hi = [Vector(p) for p in lo], [Vector(p) for p in hi]
    for a, b in zip(lo, hi):
        bar(a, b, 0.08)
    for i in range(4):
        j = (i + 1) % 4
        for k in range(n):
            p, r = (i, j) if (k + i) % 2 else (j, i)
            bar(lo[p].lerp(hi[p], k / n), lo[r].lerp(hi[r], (k + 1) / n), 0.04)


def tower(along):
    """A pair of masts leaning in, one each side of the bridge, with a braced beam across the top."""
    foot = Vector((820.1 - 804.7, 1696.3 - 1692.38))
    t = Vector((851.0 - 820.1, 1707.6 - 1696.3)).normalized()
    n = Vector((-t.y, t.x))
    mid, high = foot + t * along, F3 + 5.6
    square = lambda c, r, z: [(*(c + t * r * a + n * r * b), z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for sgn in (-1, 1):
        base, neck = mid + n * sgn * 4.4, mid + n * sgn * 2.7
        g = ground(base.x, base.y)
        box(Side(base - t * 1.1, base + t * 1.1), 0, 2.2, -1.1, 1.1, g - 0.8, g + 0.25, 'concrete', skip='B')
        lattice(square(base, 0.85, g + 0.2), square(neck, 0.35, F3 + 0.6), 5)
        lattice(square(neck, 0.35, F3 + 0.6), square(mid + n * sgn * 3.4, 0.6, high - 0.9), 3)
    a, b = mid - n * 4.6, mid + n * 4.6
    lattice(*[[(*(e + t * 0.6 * x), high - 0.9 + z) for x, z in ((-1, 0), (1, 0), (1, 0.9), (-1, 0.9))] for e in (a, b)], 8)
    edge = lambda o: foot + t * along + n * o
    bar((*edge(-3.0), F3 - 0.75), (*edge(3.0), F3 - 0.75), 0.14)      # the beam the deck lies on


if FIRST:
    tower(14.6)
    tower(26.2)


def umbrella_table(x, z):
    """A round table under a blue umbrella, at a spot on the map."""
    p = Vector((x - 886.94, -1722.28 - z))
    g = ground(p.x, p.y) + 0.12
    tube(p, 0.04, g, g + 2.5, 'pale', n=4, top=False)
    tube(p, 0.55, g + 0.7, g + 0.76, 'pale', n=8)
    rim_ = [(p.x + 1.35 * math.cos(k * math.pi / 4), p.y + 1.35 * math.sin(k * math.pi / 4), g + 2.05) for k in range(8)]
    for k in range(8):
        face3 = [rim_[k], rim_[(k + 1) % 8], (p.x, p.y, g + 2.6)]
        poly(face3, 'umbrella')
        poly(face3[::-1], 'umbrella')


if not FIRST:
    for spot in ((852.6, -1710.9), (854.9, -1706.2), (890.0, -1676.9), (895.6, -1678.7)):
        umbrella_table(*spot)

finish(STEM, MATS, __file__, high=10.0, floor=FL)
