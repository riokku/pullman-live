# Builds the buildings of Timberline on the Green north of Northeast Terre View Drive, for Pullman Live (decision 0366):
# A to N on the complex's own plan, 35 in all. timberline.py builds the 17 on the other side of the street.
#
# The 2024 lidar survey shows two plans of three floors. Most are blocks about 22 m long: a stair hall under the roof
# carried down over it on one long side; on the other two stacks of balconies, and ends set back a metre and a half.
# A, B and the end of D are rows of stair halls 10.8 m apart, each with balconies to its left and right on the far side.
# Listing photos of A to D show their look from near the ground: white boards with slate trim round the windows, slate
# blue ends with white trim, balconies with red edges and slate rails on slate posts, patios and clipped shrubs. I to N
# have grey roofs in the aerial photo, and a view from a flat's window shows the colours the other way round there.
# Estimates: the colours of E to H, which follow A to D by their roofs; the stair halls' doors and windows, and the walls
# beside them, whose white boards show only from the air.
#
# usage: python -I timberline_north.py <ground.json> <out.blend> <out.glb> <name, one of SPOTS>
#   ground.json from node tools/landmark-footprint.mjs --at 1628.32,-1452.03 --grid 2 --margin 16 --around
#   (each building's spot is the first pair in its row below)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/timberline_<name>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

WHICH = sys.argv[-1].split('_')[-1]
# a plan: the roof's ends along the ridge, the stair halls' middles and half width, the balconies' middles, ends set back?
BROWN = GREY = (-11.1, 11.1, (0,), 2.55, (-4.85, 4.85), True)
PAIRS = (-12.9, 11.2, (-5.9, 4.9), 2.1, (-10.5, -1.9, 1.0, 9.4), False)
PAIRS_B = (-7.8, 14.9, (-2.9, 7.9), 2.1, (-6.2, 1.1, 4.0, 12.3), False)
ONE_STAIR = (-6.0, 6.8, (0.4,), 2.1, (-4.2, 4.9), False)
D_END = (-4.4, 7.2, (1.2,), 2.1, (-2.9, 5.5), False)
# name: (outline's centre x, z), lowest ground, and its blocks: (ridge's middle x, z, degrees clockwise from east, ridge,
# the side of the stairs: +1 is to the right of the ridge, plan)
SPOTS = {
    'nc1': ((1628.32, -1452.03), 90.192, ((1628.9, -1449.97, -36.3, 100.57, 1, BROWN),)),
    'nc2': ((1648.32, -1464.97), 90.216, ((1647.21, -1461.43, -36.3, 100.58, 1, BROWN),)),
    'nc3': ((1620.95, -1431.3), 90.275, ((1623.14, -1431.38, 53.2, 100.58, -1, BROWN),)),
    'ne1': ((1571.74, -1465.71), 89.957, ((1575.48, -1464.52, 2, 100.51, -1, BROWN),)),
    'ne2': ((1565.06, -1482.54), 89.172, ((1564.06, -1480.68, 92, 99.93, -1, BROWN),)),
    'ne3': ((1564.83, -1502.64), 88.793, ((1566.38, -1503.18, 91.6, 99.31, -1, BROWN),)),
    'nf1': ((1578.29, -1484.25), 89.635, ((1584.9, -1486.71, 91.6, 99.92, 1, BROWN),)),
    'nf2': ((1579.67, -1506.86), 89.211, ((1587.2, -1508.74, 92, 99.33, 1, BROWN),)),
    'nf3': ((1568.85, -1520.66), 88.775, ((1576.66, -1524.33, 2, 99.3, 1, BROWN),)),
    'ng1': ((1512.34, -1494.39), 86.793, ((1516.1, -1492.79, 1.6, 97.78, -1, BROWN),)),
    'ng2': ((1533.42, -1496.09), 87.541, ((1537.66, -1493.68, 1.6, 98.71, -1, BROWN),)),
    'nh1': ((1502.89, -1520.4), 86.742, ((1507.73, -1524.94, 2, 96.89, 1, BROWN),)),
    'nh2': ((1523.63, -1521.11), 86.716, ((1529.72, -1525.84, 2, 97.8, 1, BROWN),)),
    'nh3': ((1538, -1510.85), 88.364, ((1545.04, -1513.99, 92, 98.72, 1, BROWN),)),
    'nh4': ((1498.65, -1503.8), 85.827, ((1501.02, -1504.85, 91.6, 96.86, -1, BROWN),)),
    'i1': ((1499.45, -1549.61), 86.727, ((1505.85, -1548.94, 1.6, 97.22, -1, GREY),)),
    'i2': ((1521.08, -1548.01), 86.667, ((1527.96, -1546.73, 1.6, 97.2, -1, GREY),)),
    'i3': ((1535.92, -1558.54), 87.479, ((1543.43, -1557.94, 91.6, 97.81, 1, GREY),)),
    'j1': ((1563.21, -1548.71), 87.477, ((1568.08, -1547.09, 1.6, 97.79, -1, GREY),)),
    'j2': ((1584.87, -1546.2), 87.696, ((1589.97, -1544.76, 2, 98.44, -1, GREY),)),
    'j3': ((1599.88, -1555.82), 88.096, ((1606.17, -1555.74, 92, 98.42, 1, GREY),)),
    'k1': ((1496.89, -1575.45), 89.219, ((1504.14, -1574.05, 0, 99.63, -1, GREY),)),
    'k2': ((1520.16, -1577.72), 88.64, ((1526.38, -1576.31, 0.4, 99.07, -1, GREY),)),
    'l1': ((1565.08, -1575), 87.643, ((1570.79, -1573.59, 0.4, 98.13, -1, GREY),)),
    'l2': ((1588.99, -1577.72), 87.848, ((1592.7, -1575.93, 0.4, 98.75, -1, GREY),)),
    'm1': ((1489.29, -1616.14), 94.623, ((1495.5, -1616.11, 0.8, 107.11, -1, GREY),)),
    'm2': ((1508.87, -1616.6), 93.231, ((1517.62, -1616, 0, 106.05, -1, GREY),)),
    'm3': ((1530.76, -1618.41), 93.529, ((1538.97, -1618.35, 0.8, 104.85, -1, GREY),)),
    'n1': ((1561.84, -1618.65), 92.304, ((1569.09, -1618.25, 0, 103, -1, GREY),)),
    'n2': ((1585.77, -1617.29), 91.154, ((1590.99, -1615.68, 0.4, 101.8, -1, GREY),)),
    'na1': ((1643.17, -1431.78), 91.521, ((1646.5, -1432.73, -36.3, 102.24, 1, PAIRS),)),
    'na2': ((1655.45, -1444.33), 91.71, ((1658.61, -1444.66, -36.3, 102.24, 1, ONE_STAIR),)),
    'nb1': ((1673.02, -1453.17), 91.771, ((1677.53, -1455.49, -36.3, 102.22, 1, PAIRS),)),
    'nb2': ((1695.08, -1467.37), 91.839, ((1694.81, -1465.2, -36.3, 102.23, 1, PAIRS_B),)),
    'nd': ((1667.65, -1486.72), 90.294, ((1665.07, -1487.79, 21.4, 101.15, -1, BROWN), (1679.53, -1481.85, 21.4, 101.3, -1, D_END),)),
}
CENTRE, SEAT, BLOCKS = SPOTS[WHICH]
COOL = WHICH[0] != 'n' or WHICH in ('n1', 'n2')             # I to N: grey roofs, and the colours the other way round
MATS = {
    'lap': ('siding', rgb(255, 254, 248)),
    'blue': ('siding', rgb(104, 114, 130)),
    'dark': ('trim', rgb(74, 84, 102)),
    'white': ('trim', rgb(255, 253, 246)),
    'red': ('trim', rgb(188, 62, 56)),
    'roof': ('shingle', rgb(112, 122, 132) if COOL else rgb(140, 122, 106)),
    'fascia': ('trim', rgb(250, 246, 234)),
    'under': ('trim', rgb(206, 198, 180)),
    'joist': ('wood', rgb(150, 128, 104)),
    'deck': ('wood', rgb(178, 164, 146)),
    'floor': ('stone', rgb(196, 192, 182)),
    'bush': ('trim', rgb(92, 122, 58)),
    'plum': ('trim', rgb(118, 56, 62)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
place(*CENTRE, SEAT)
K, T = 0.5, 0.24                                # the roof's slope and thickness
BACK, BACK_EAVE = 5.15, 5.85                    # the balconies' side: the wall's depth and the roof's
SET, SET_EAVE, CORNER = 3.65, 4.3, 8.5          # the ends set back there, and where they start
FRONT, FRONT_EAVE, HALL = 5.1, 5.65, 7.0        # the stairs' side, and how far out the halls come
BODY, BODY_TRIM, END, END_TRIM, RAIL = ('blue', 'white', 'lap', 'dark', 'white') if COOL else ('lap', 'dark', 'blue', 'white', 'dark')


def light(sd, s, sill, w, h=1.25, mat='dark', panes=2, out=0.0):
    """A window, cut short or left out where the hill stands in front of it."""
    low = ground(*sd.at(s, out + 0.5)) + 0.12 + SPOT[2]
    if sill + h - low < 0.45: return
    a = max(sill, low)
    window(sd, s, a, w, sill + h - a, panes, out=out, frame=mat, rim=0.1)


def block(x, z, degrees, ridge, sg, plan):
    U0, U1, halls, wide, decks, stepped = plan
    H = House(x, z, degrees)
    fs = [ridge - 10.3 + 2.63 * i for i in range(3)]
    under = lambda v: ridge - K * abs(v) - T
    a, b = U0 + 0.5, U1 - 0.5                               # the walls' ends

    def faced(v, way, u0, u1):
        sd = H.side((u0, v), (u1, v)) if way > 0 else H.side((u1, v), (u0, v))
        return sd, (lambda u: u - u0) if way > 0 else (lambda u: u1 - u)

    def cheek(u, v0, v1, way, mat):
        """A piece of wall across the block, its top climbing with the roof, seen from the side `way` along the ridge."""
        p, q = H(u, v0), H(u, v1)
        ft = min(ground(*p), ground(*q)) - 0.7
        facing([(*p, ft), (*q, ft), (*q, up(under(v1))), (*p, up(under(v0)))], (*(H.along * way), 0), mat)

    roof = lambda u, v: ridge - K * abs(v)
    H.slab([(U0, 0), (U1, 0), (U1, sg * FRONT_EAVE), (U0, sg * FRONT_EAVE)], roof, T, inner=(0,))
    back = SET_EAVE if stepped else BACK_EAVE
    H.slab([(U0, 0), (U1, 0), (U1, -sg * back), (U0, -sg * back)], roof, T, inner=(0,))
    if stepped:
        H.slab([(-CORNER - 0.3, -sg * back), (CORNER + 0.3, -sg * back), (CORNER + 0.3, -sg * BACK_EAVE), (-CORNER - 0.3, -sg * BACK_EAVE)], roof, T, inner=(0,))

    # the balconies' side
    c0, c1 = (-CORNER, CORNER) if stepped else (a, b)
    sd, at = faced(-sg * BACK, -sg, c0, c1)
    panel(sd, 0, sd.L, [(under(BACK), BODY)], step=14)
    for s in (0.08, sd.L - 0.08): face(sd, s - 0.08, s + 0.08, foot(sd) + 0.4, up(under(BACK)), 'dark' if stepped else BODY_TRIM, 0.02)
    for c in decks:
        s0, s1 = at(c) - 1.5, at(c) + 1.5
        lo = ground(*sd.at(at(c), 1.2))
        outer = 1 if c > (halls[0] if stepped else min(halls, key=lambda h: abs(h - c))) else -1
        for i, f in enumerate(fs):
            zf = up(f)
            if zf < lo - 0.9: continue
            zf = max(zf, lo + 0.05) if i == 0 else zf
            patio_door(sd, at(c) - 0.95, at(c) + 0.95, zf + 0.03, 1.95, BODY_TRIM)
            if stepped: light(sd, at(c + outer * 2.25), f + 0.75, 0.6, 1.25, BODY_TRIM, 1)
            if i == 0 or zf - lo < 0.5:
                crops(sd, s0, s1, lo + 0.05, 1.7, 'floor')
                continue
            deck(sd, s0, s1, 1.6, zf, 0.3, rail=RAIL, mat='red', under='joist', h=1.05, every=0.3)
        for s in (s0 + 0.12, s1 - 0.12): post(sd.at(s, 1.48), ground(*sd.at(s, 1.48)) - 0.4, up(fs[2]) - 0.3, sd.t, 0.14, 'dark')
    for h in halls:                                         # two rooms between each pair of balconies
        for u in (h - 1.5, h + 1.5):
            for f in fs: light(sd, at(u), f + 0.8, 1.5, 1.2, BODY_TRIM)
        for k, u in enumerate((h - 2.1, h - 0.5, h + 1.9)):
            p = sd.at(at(u), 1.1)
            bush(p, 0.65 + 0.12 * k, ground(*p) - 0.1, 1.0 + 0.2 * (k % 2), 'plum' if k == 1 else 'bush', seed=u + x)
    if stepped:
        for e in (-1, 1):
            u0, u1 = sorted((e * CORNER, b if e > 0 else a))
            w, wat = faced(-sg * SET, -sg, u0, u1)
            panel(w, 0, w.L, [(under(SET), END)], step=14)
            for s in (0.07, w.L - 0.07): face(w, s - 0.07, s + 0.07, foot(w) + 0.4, up(under(SET)), END_TRIM, 0.02)
            for f in fs: light(w, w.L / 2, f + 0.75, 1.3, 1.25, END_TRIM)
            cheek(e * CORNER, -sg * SET, -sg * BACK, e, BODY)

    # the stairs' side, and the halls under the roof carried down
    sd, at = faced(sg * FRONT, sg, a, b)
    edges = [0.0] + sorted(at(h + d * wide) for h in halls for d in (-1, 1)) + [sd.L]
    for s0, s1 in zip(edges[::2], edges[1::2]):
        panel(sd, s0, s1, [(under(FRONT), 'lap')], step=14)
        n = max(1, int((s1 - s0) / 2.6))
        for k in range(n):
            for f in fs: light(sd, s0 + (s1 - s0) * (k + 0.5) / n, f + 0.8, 1.4, 1.2, 'dark')
    low = under(HALL)
    for h in halls:
        H.slab([(h - wide - 0.35, sg * FRONT_EAVE), (h + wide + 0.35, sg * FRONT_EAVE), (h + wide + 0.35, sg * (HALL + 0.5)), (h - wide - 0.35, sg * (HALL + 0.5))], roof, T, inner=(0,))
        fr, _ = faced(sg * HALL, sg, h - wide, h + wide)
        panel(fr, 0, fr.L, [(low, 'blue')])
        for e in (-1, 1): cheek(h + e * wide, sg * FRONT, sg * HALL, e, 'blue')
        g, m = ground(*fr.at(fr.L / 2, 0.6)) + 0.08, fr.L / 2
        face(fr, m - 1.0, m + 1.0, g, g + 2.25, 'white', 0.02)
        face(fr, m - 0.9, m + 0.1, g, g + 2.1, 'red', 0.04)
        face(fr, m + 0.2, m + 0.85, g + 0.1, g + 2.1, lit(), 0.04)
        room = low - g - SPOT[2]
        if room > 4.0: window(fr, m, g + SPOT[2] + 2.9, 1.5, min(1.3, room - 3.3), 2, frame='white', rim=0.1)
        crops(fr, m - 1.3, m + 1.3, g, 1.4, 'floor')

    # the gable ends
    deep = SET if stepped else BACK
    for e in (-1, 1):
        u = b if e > 0 else a
        v0, v1 = (max(sg * FRONT, -sg * deep), min(sg * FRONT, -sg * deep)) if e > 0 else (min(sg * FRONT, -sg * deep), max(sg * FRONT, -sg * deep))
        w = H.side((u, v0), (u, v1))
        line = min(under(FRONT), under(deep))
        panel(w, 0, w.L, [(line, END)], step=14)
        mid = abs(v0)
        poly([(*w.at(0), up(line)), (*w.at(w.L), up(line)), (*w.at(w.L), up(under(v1))), (*w.at(mid), up(under(0))), (*w.at(0), up(under(v0)))], END)
        for s, v in ((0.08, v0), (w.L - 0.08, v1)): face(w, s - 0.08, s + 0.08, foot(w) + 0.4, up(under(v)) - 0.04, END_TRIM, 0.02)
        face(w, mid - 0.3, mid + 0.3, up(ridge) - 1.6, up(ridge) - 0.95, END_TRIM, 0.03)
        for s in (mid - 2.2, mid + 2.2):
            for f in fs: light(w, s, f + 0.8, 1.35, 1.25, END_TRIM)


for b in BLOCKS: block(*b)
finish('timberline_' + WHICH, MATS, __file__, high=5.0, floor=0.0)
