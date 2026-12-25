# Builds the Grimes Way steam plant, its yard and the small building and round tank behind it, for Pullman Live
# (decision 0250).
#
# Its shape is measured from the 2024 lidar survey's own points: the tall boiler hall with its low gable, the lower strip
# along its north side, the three stacks (30 m tall) with the platform round them, the steel frame and three coolers
# beside them, the three tall tanks on the east side, the duct up the south wall, the two transformers, the small
# building and the big round tank. An aerial photo gave what each is and the colours: grey-green roofs, white walls.
# Estimates: no photo from the ground was found, so the doors and louvres are a guess, kept plain.
#
# usage: python -I grimes_way_steam_plant.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Grimes Way Steam Plant" --grid 3 --margin 36 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/grimes_way_steam_plant.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(1935.36, 253.09, 86.442)
MATS = {
    'wall': ('siding', rgb(236, 238, 234)),
    'rib': ('siding', rgb(210, 214, 212)),
    'base': ('stone', rgb(178, 176, 168)),
    'white': ('trim', rgb(248, 248, 244)),
    'roof': ('siding', rgb(168, 186, 180)),
    'seam': ('trim', rgb(142, 162, 156)),
    'fascia': ('trim', rgb(134, 152, 148)),
    'fascia2': ('trim', rgb(176, 194, 188)),
    'under': ('trim', rgb(190, 194, 190)),
    'green': ('siding', rgb(140, 164, 154)),
    'tank': ('trim', rgb(236, 236, 226)),
    'tank2': ('trim', rgb(206, 208, 200)),
    'steel': ('iron', rgb(186, 192, 194)),
    'kit': ('iron', rgb(166, 172, 170)),
    'line': ('iron', rgb(88, 96, 98)),
    'frame': ('iron', rgb(96, 104, 106)),
    'door': ('trim', rgb(132, 152, 146)),
    'grey': ('trim', rgb(158, 166, 164)),
    'pad': ('stone', rgb(206, 198, 180)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(74, 98, 108)),
}
P = turned(1924.0, 245.0, 1.9)            # east along the hall's north wall from its corner, and south
way = P(0, 1) - P(0, 0)
flat = Side(P(0, 0), P(1, 0))


def run(d0, h0, d1, h1):
    """A roof height going from h0 at d0 metres south to h1 at d1."""
    o = P(0, 0)
    return lambda x, y: up(h0 + (h1 - h0) * ((Vector((x, y)) - o).dot(way) - d0) / (d1 - d0))


def metal(sd, h, holes=(), foot=None, every=1.25, over=0.36):
    """White metal walls with their ribs on a concrete foot."""
    g = min(seen(sd, s) for s in (0, sd.L / 2, sd.L)) if foot is None else foot
    base = max(seen(sd, 0), seen(sd, sd.L)) + 0.7
    bands = [(99, 'wall')] if foot is not None else [(base, 'base'), (99, 'wall')]
    slope_wall(sd, bands, h, list(holes), foot=g - (0.8 if foot is None else 0), over=over)
    n = round(sd.L / every)
    for k in range(1, n):
        s = sd.L * k / n
        z0 = base if foot is None else foot
        for x in sorted(holes, key=lambda x: x[2]):
            if x[0] - 0.05 < s < x[1] + 0.05 and x[2] < z0 + 1.0: z0 = x[3]
        blocked = [x for x in holes if x[0] - 0.05 < s < x[1] + 0.05 and x[2] >= z0]
        top = min([x[2] for x in blocked] + [h(*sd.at(s)) - over])
        face(sd, s - 0.04, s + 0.04, z0, top, 'rib', 0.025)


def door(sd, s, w, h):
    z = seen(sd, s) + 0.04
    return (s - w / 2, s + w / 2, z, z + h)


# ---- The boiler hall ----
north, south = run(-0.35, 100.45, 13.7, 105.0), run(27.75, 100.15, 13.7, 105.0)
roof([P(-0.75, -0.35), P(39.95, -0.35), P(39.95, 13.7), P(-0.75, 13.7)], north, 0.42, seam=(tuple(way), 1.5))
roof([P(-0.75, 13.7), P(39.95, 13.7), P(39.95, 27.75), P(-0.75, 27.75)], south, 0.42, seam=(tuple(way), 1.5))
sd = Side(P(-0.4, 27.3), P(39.6, 27.3))
doors = [door(sd, 6.5, 4.0, 4.6), door(sd, 13.0, 4.0, 4.6), door(sd, 21.0, 3.2, 3.6)]
small = [door(sd, 17.0, 1.0, 2.15), door(sd, 32.0, 1.0, 2.15)]
vents = [(a, a + 1.9, up(98.3), up(99.1)) for a in (3.0, 10.6, 16.2, 20.4, 27.4, 34.6)]
metal(sd, south, doors + small + vents)
for h in doors: roll_door(sd, *h, mat='door', line='grey', depth=0.2)
for h in small: solid_door(sd, h[0], h[1], h[2], h[3] - h[2])
for h in vents:
    opening(sd, *h, 0.15, 'white')
    louvre(sd, *h, out=-0.15)
box(sd, 15.6, 18.0, 0, 1.5, up(90.3), up(90.75), 'white', skip='K')
for s in (9.75, 19.0, 34.0): box(sd, s - 0.2, s + 0.2, 0, 0.3, up(92.9), up(93.15), 'light', skip='K')
for a, b, h in ((P(39.6, 27.3), P(39.6, 13.7), south), (P(39.6, 13.7), P(39.6, 0), north), (P(-0.4, 0), P(-0.4, 13.7), north), (P(-0.4, 13.7), P(-0.4, 27.3), south)):
    sd = Side(a, b)
    holes = [door(sd, 4.0, 3.0, 3.4)] if (a - P(39.6, 27.3)).length < 0.1 else [door(sd, 8.5, 1.0, 2.15)] if (b - P(-0.4, 27.3)).length < 0.1 else []
    metal(sd, h, holes)
    for x in holes: roll_door(sd, *x, mat='door', line='grey', depth=0.2) if x[1] - x[0] > 2 else solid_door(sd, x[0], x[1], x[2], x[3] - x[2])
metal(Side(P(39.6, 0), P(-0.4, 0)), north, foot=up(96.2))
for d, h in ((5.0, north), (12.9, north), (21.5, south)):         # the ventilators in a row on the roof
    p = P(11.0, d)
    tube(p, 0.62, h(*p) - 0.2, h(*p) + 0.75, 'kit', n=10, top=False)
    tube(p, 0.95, h(*p) + 0.75, h(*p) + 1.25, 'steel', n=10, r1=0.45)

# ---- The lower strip along the north side, with its three fans and their hoods ----
low = run(-13.5, 94.05, 0.0, 96.75)
roof([P(-0.3, -13.5), P(40.3, -13.5), P(40.3, 0.0), P(-0.3, 0.0)], low, 0.4, seam=(tuple(way), 1.5))
metal(Side(P(-0.05, -13.1), P(-0.05, 0)), low)
sd = Side(P(40.0, 0), P(40.0, -13.1))
g = door(sd, 6.5, 1.0, 2.15)
metal(sd, low, [g])
solid_door(sd, g[0], g[1], g[2], 2.15)
sd = Side(P(40.0, -13.1), P(-0.05, -13.1))
H = [door(sd, 7.0, 3.6, 4.0), door(sd, 20.0, 1.0, 2.15), door(sd, 26.0, 3.6, 4.0)]
V = [(a, a + 2.4, up(91.2), up(92.6)) for a in (11.6, 15.4, 30.4, 34.2)]
metal(sd, low, H + V)
for h in H: roll_door(sd, *h, mat='door', line='grey', depth=0.2) if h[1] - h[0] > 2 else solid_door(sd, h[0], h[1], h[2], h[3] - h[2])
for h in V:
    opening(sd, *h, 0.15, 'white')
    louvre(sd, *h, out=-0.15)
for e in (2.4, 6.1, 11.6):
    p = P(e, -8.6)
    s = Side(P(e - 1.6, -7.2), P(e + 1.6, -7.2))
    box(s, 0, 3.2, -2.9, 0, low(*p) - 0.4, up(96.7), 'green', skip='B')
    louvre(s, 0.2, 3.0, up(95.75), up(96.5), out=0.03)
    p = P(e + 0.1, -1.9)
    tube(p, 1.15, low(*p) - 0.2, up(98.4), 'kit', n=12, top=False)
    tube(p, 1.3, up(98.4), up(98.9), 'steel', n=12)
    tube(p, 0.8, up(98.9), up(98.95), 'line', n=10)


# ---- Beside the west wall: the stacks, their platform, the steel frame and three coolers ----
def bar(x0, x1, z0, z1, h0, h1, mat='steel', skip=''):
    """A box on the map's own axes, between survey heights (None: from the ground)."""
    s = Side(at(x0, z1), at(x1, z1))
    g = [ground(*at(a, b)) for a in (x0, (x0 + x1) / 2, x1) for b in (z0, (z0 + z1) / 2, z1)]
    lo = min(g) - 0.5 if h0 is None else up(h0)
    box(s, 0, x1 - x0, -(z1 - z0), 0, lo, up(h1) if h1 > 50 else max(g) + h1, mat, skip=skip)


for k, z in enumerate((251.2, 254.5, 257.8)):
    c = at(1920.6, z)
    tube(c, 1.45, ground(*c) - 0.5, up(89.0), 'base', n=12)
    tube(c, 1.12, up(89.0), up(117.6), 'steel', n=14, top=False)
    tube(c, 1.0, up(117.6), up(118.2), 'line', n=14, top=False)
    tube(c, 0.9, up(118.0), up(118.05), 'line', n=10)
    for h in (96.0, 103.0, 110.0, 116.6): tube(c, 1.2, up(h), up(h + 0.25), 'kit', n=14)
    s = Side(at(1921.5, z + 0.6), at(1923.6, z + 0.6))
    box(s, 0, s.L, -1.2, 0, up(93.2), up(94.8), 'green')
bar(1919.0, 1923.2, 249.6, 260.4, 106.6, 106.85, 'kit')
for a, b in (((1919, 249.6), (1919, 260.4)), ((1919, 260.4), (1923.2, 260.4)), ((1923.2, 249.6), (1919, 249.6))):
    s = Side(at(*a), at(*b))
    for h in (107.35, 107.85): box(s, 0, s.L, -0.05, 0.0, up(h), up(h + 0.07), 'steel')
    for k in range(5): box(s, s.L * k / 4 - 0.03, s.L * k / 4 + 0.03, -0.05, 0.0, up(106.85), up(107.9), 'steel', skip='TB')
for x in (1919.2, 1922.9):
    for z in (249.8, 256.1, 260.2): bar(x - 0.13, x + 0.13, z - 0.13, z + 0.13, None, 106.6, skip='TB')
for z0, z1, h in ((249.67, 249.93, 97.5), (260.07, 260.33, 97.5)): bar(1919.2, 1922.9, z0, z1, h, h + 0.25)
for x in (1918.3, 1922.6):
    for z in (241.5, 245.5, 249.3): bar(x - 0.13, x + 0.13, z - 0.13, z + 0.13, None, 96.8, skip='TB')
    bar(x - 0.13, x + 0.13, 241.4, 249.4, 96.7, 97.0)
    bar(x - 0.1, x + 0.1, 241.4, 249.4, 92.0, 92.2)
for z in (241.5, 245.5, 249.3): bar(1918.3, 1922.6, z - 0.12, z + 0.12, 96.7, 97.0)
bar(1919.3, 1921.9, 242.3, 248.8, 89.4, 92.3, 'green')
bar(1919.7, 1921.5, 243.0, 248.4, None, 89.4, 'kit', skip='TB')
for z in (232.2, 236.2, 239.0):
    bar(1917.3, 1922.6, z, z + 2.6, None, 90.6, 'kit', skip='B')
    s = Side(at(1917.3, z), at(1917.3, z + 2.6))
    louvre(s, 0.2, 2.4, up(88.3), up(90.3), out=0.03)
    for x in (1918.7, 1921.2): tube(at(x, z + 1.3), 0.95, up(90.6), up(90.95), 'line', n=10)

# ---- The three tall tanks on the east side, with pipes between them and the hall ----
bar(1964.0, 1970.6, 245.6, 264.4, None, 87.75, 'pad', skip='B')
for z in (249.2, 255.2, 261.2):
    c = at(1966.7, z)
    tube(c, 2.3, up(87.6), up(99.7), 'tank', n=18, top=False)
    tube(c, 2.3, up(99.7), up(100.15), 'tank2', n=18, r1=0.5)
    for h in (91.5, 95.6, 99.4): tube(c, 2.35, up(h), up(h + 0.14), 'tank2', n=18, top=False)
    tube(c, 0.3, up(100.0), up(100.7), 'kit', n=6)
    s = Side(at(1969.0, z + 0.3), at(1969.0, z - 0.3))
    for o in (0.05, 0.5): box(s, o, o + 0.06, 0.05, 0.12, up(87.8), up(100.4), 'line', skip='TB')
    for k in range(12): face(s, 0.05, 0.56, up(88.6 + k), up(88.66 + k), 'line', 0.1)
bar(1970.0, 1970.35, 246.4, 264.0, 88.0, 88.3, 'steel')
bar(1970.5, 1970.8, 246.4, 262.0, 88.5, 88.75, 'green')
for z in (247, 252.2, 258.2, 263.6): bar(1970.3, 1970.5, z, z + 0.2, None, 88.6, 'line', skip='TB')
for z in (252.2, 258.2): bar(1963.4, 1970.3, z - 0.2, z + 0.2, 97.0, 97.4, 'steel')

# ---- The duct up the south wall, and what stands beside it ----
s = Side(at(1947.2, 277.0), at(1950.1, 277.1))
box(s, 0, s.L, -4.2, 0, up(88.9), up(101.6), 'green', skip='B')
for h in range(91, 102, 2): box(s, -0.06, s.L + 0.06, -2.9, 0.06, up(h), up(h + 0.18), 'kit', skip='K')
for o in (0.3, s.L - 0.3): box(s, o - 0.14, o + 0.14, -0.5, -0.2, ground(*s.a) - 0.5, up(88.9), 'steel', skip='TB')
bar(1951.2, 1954.4, 275.4, 277.4, None, 1.3, 'kit', skip='B')
bar(1944.0, 1946.0, 275.0, 278.6, None, 1.1, 'grey', skip='B')

# ---- The transformers in their walled yard, and the generator on its slab to the north ----
for a, b in (((1966.0, 231.6), (1980.6, 232.0)), ((1980.6, 232.0), (1980.4, 242.4)), ((1980.4, 242.4), (1968.0, 242.2))):
    s = Side(at(*b), at(*a))
    gs = [ground(*s.at(t)) for t in (0, s.L / 2, s.L)]
    box(s, 0, s.L, -0.12, 0.12, min(gs) - 0.5, max(gs) + 0.45, 'base', skip='B')
for x in (1972.9, 1978.8):
    bar(x - 2.2, x + 2.2, 235.6, 239.4, None, 0.3, 'pad', skip='B')
    bar(x - 1.5, x + 1.5, 236.2, 238.8, None, 2.3, 'green', skip='B')
    for k in range(6): bar(x - 1.4 + 0.5 * k, x - 1.2 + 0.5 * k, 238.8, 239.2, None, 1.9, 'kit', skip='B')
    for k in range(3):
        c = at(x - 0.8 + 0.8 * k, 237.4)
        tube(c, 0.1, ground(*c) + 2.2, ground(*c) + 2.85, 'white', n=6)
bar(1973.6, 1982.0, 213.0, 219.4, None, 0.2, 'pad', skip='B')
bar(1974.2, 1981.6, 214.4, 216.6, None, 2.6, 'white', skip='B')
s = Side(at(1974.2, 216.6), at(1981.6, 216.6))
z = ground(*s.at(3.7))
for k in range(5): louvre(s, 0.4 + 1.35 * k, 1.5 + 1.35 * k, z + 0.6, z + 2.1)
bar(1968.0, 1982.6, 221.0, 229.6, None, 0.18, 'pad', skip='B')
for x, z, r, h in ((1972.6, 224.4, 0.5, 1.4), (1976.6, 224.0, 0.45, 1.0), (1978.0, 224.0, 0.45, 1.0), (1980.4, 224.4, 0.35, 0.9), (1978.6, 227.4, 0.35, 0.8), (1973.2, 227.0, 0.4, 0.8)):
    c = at(x, z)
    tube(c, r, ground(*c), ground(*c) + h, 'steel', n=8)
bar(1973.4, 1977.6, 261.4, 265.4, None, 1.0, 'grey', skip='B')

# ---- The small building and the big round tank behind ----
Q = turned(1955.7, 291.3, 1.6)
top = lambda x, y: up(93.05) + 0.02 * (y - at(1955.7, 291.3).y + 11) - 0.1
roof([Q(-0.2, -0.2), Q(18.3, -0.2), Q(18.3, 11.0), Q(-0.2, 11.0)], top, 0.35, seam=((0, 1), 1.5))
for a, b in (((0, 0), (0, 10.8)), ((0, 10.8), (18.1, 10.8)), ((18.1, 10.8), (18.1, 0)), ((18.1, 0), (0, 0))):
    sd = Side(Q(*a), Q(*b))
    holes = [door(sd, 3.6, 3.4, 3.6), door(sd, 9.0, 3.4, 3.6), door(sd, 13.6, 1.0, 2.15)] if a == (18.1, 0) else []
    metal(sd, top, holes, over=0.3)
    for h in holes: roll_door(sd, *h, mat='door', line='grey', depth=0.2) if h[1] - h[0] > 2 else solid_door(sd, h[0], h[1], h[2], h[3] - h[2])
c = at(1982.3, 308.2)
g = ground(*c)
tube(c, 6.6, g - 1.2, g + 0.25, 'pad', n=28)
tube(c, 6.25, g + 0.2, up(96.8), 'tank', n=28, top=False)
tube(c, 6.35, up(96.65), up(96.85), 'tank2', n=28, top=False)
tube(c, 6.3, up(96.8), up(97.9), 'tank', n=28, r1=0.5)
tube(c, 0.45, up(97.8), up(98.3), 'kit', n=8)
for h in (g + 3.0, g + 6.0): tube(c, 6.29, h, h + 0.12, 'tank2', n=28, top=False)

finish('grimes_way_steam_plant', MATS, __file__, high=16.0, floor=0.0)
