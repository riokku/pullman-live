# Builds the baseball clubhouse and the gateway at WSU's Bailey-Brayton Field for Pullman Live (decision 0365).
#
# The outline, the flat white roof, the ticket booth, its two brick piers and the long beam over them are measured from
# the 2024 lidar survey. The looks follow four outside photos of the finished building (2021; architects SRG
# Partnership, builder Hoffman Construction): red brick towards the street with narrow dark windows between ribbed metal
# panels and the glass front doors in a dark recess; upright-ribbed dark grey metal and level-ribbed lighter metal with
# long windows towards the field; the tapered steel beam with its standing letters; the booth's two ticket windows; black
# iron gates; and black picnic tables under red umbrellas on the terrace. WSU's emblems on the gates and pier are left off.
# Estimates: the long street side past the front doors, and the north end, which no photo shows.
#
# usage: python -I baseball_clubhouse.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 1578,-422 --grid 2 --margin 20 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/baseball_clubhouse.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big_plain_kit import *

place(1579.51, -420.68, 81.184)
MATS = {
    'brick': ('brick', rgb(172, 84, 62)),
    'dark': ('siding', rgb(96, 104, 110)),
    'darkrib': ('trim', rgb(72, 80, 86)),
    'pale': ('siding', rgb(160, 164, 160)),
    'palerib': ('trim', rgb(134, 138, 136)),
    'cap': ('trim', rgb(172, 178, 180)),
    'flat': ('flat_roof', rgb(246, 244, 238)),
    'back': ('trim', rgb(214, 214, 208)),
    'steel': ('trim', rgb(92, 98, 102)),
    'steel2': ('trim', rgb(122, 128, 132)),
    'letters': ('trim', rgb(240, 242, 240)),
    'foot': ('stone', rgb(206, 200, 188)),
    'frame': ('trim', rgb(66, 72, 76)),
    'white': ('trim', rgb(244, 242, 234)),
    'blind': ('trim', rgb(232, 226, 208)),
    'iron': ('iron', rgb(44, 46, 50)),
    'kit': ('iron', rgb(184, 188, 188)),
    'red': ('trim', rgb(200, 44, 54)),
    'red2': ('trim', rgb(172, 34, 46)),
    'green': ('shingle', rgb(96, 128, 74)),
    'plum': ('shingle', rgb(140, 62, 66)),
    'glass': ('glass', rgb(104, 136, 150)),
    'glass_dark': ('glass', rgb(50, 64, 74)),
}
u = up
T = turned(1579.51, -420.68, 62.3)                    # e along the building towards the gateway, d out to the street
S = lambda e0, d0, e1, d1: Side(T(e0, d0), T(e1, d1))
TOP, ROOF = u(86.5), u(86.05)
taper = lambda e: 13.1 - (e - 16) * 0.25
E, F, N = 30.8, 9.4, -12.3
corners = [(-18, 13.1), (16, 13.1), (E, F), (E, N), (-3, N), (-3, -11.3), (-19.8, -11.3), (-19.8, 2), (-18, 2)]
g = 0.08


def metal(sd, a, b, z0, z1, kind, holes=(), out=0.05):
    """A stretch of ribbed metal: upright ribs on the dark, level ones on the pale."""
    holed(sd, z0, z1, list(holes), kind, a, b, out=out, lifts=False)
    clear = lambda s, z: not any(h[0] - 0.05 < s < h[1] + 0.05 and h[2] - 0.03 < z < h[3] + 0.03 for h in holes)
    if kind == 'dark':
        n = max(1, round((b - a) / 0.5))
        for k in range(n):
            s = a + (k + 0.5) * (b - a) / n
            if clear(s, (z0 + z1) / 2): face(sd, s - 0.07, s + 0.07, max(z0, g), z1, 'darkrib', out + 0.02)
    else:
        n = max(1, round((z1 - max(z0, g)) / 0.42))
        cuts = sorted({a, b} | {v for h in holes for v in h[:2]})
        for k in range(1, n):
            z = max(z0, g) + (z1 - max(z0, g)) * k / n
            for p, q in zip(cuts, cuts[1:]):
                if clear((p + q) / 2, z): face(sd, p, q, z - 0.05, z + 0.05, 'palerib', out + 0.02)


def slit(sd, s, w=0.85):
    """A narrow window in the brick, with a ribbed panel above and below it."""
    opening(sd, s, s + w, g + 0.05, 3.55, 0.16, 'darkrib')
    for a, b in ((g + 0.05, 0.75), (2.95, 3.55)):
        face(sd, s, s + w, a, b, 'dark', -0.16)
        n = 3
        for k in range(n): face(sd, s, s + w, a + (b - a) * (k + 0.3) / n, a + (b - a) * (k + 0.55) / n, 'darkrib', -0.14)
    glazing(sd, s, s + w, 0.75, 2.95, 1, (0.72,), frame='frame', glass=pick(), depth=0.16, reveal=False, bar=0.09)


def slits(sd, spots, more=(), w=0.85):
    holed(sd, ZB, TOP - 0.4, [(s, s + w, g + 0.05, 3.55) for s in spots] + list(more), 'brick')
    for s in spots: slit(sd, s, w)


# --- the building ---
flat([T(*c) for c in corners], TOP, ROOF, 'cap', 'back', 'flat', w=0.35, over=0.1, lip=0.4)
side = [S(*a, *b) for a, b in zip(corners, corners[1:] + corners[:1])]
slits(side[0], [s for m in (3.4, 9.6, 15.8, 22.0, 28.2) for s in (m, m + 1.7)])
way = (0.5, 4.9, g, 3.2)
slits(side[1], [8.1, 9.95, 11.8], [way])
opening(side[1], *way, 1.5, 'dark', 'foot')
glass_doors(side[1].part(0.5, 4.9, -1.5), 0.1, 3.3, g, 2.5, 2, frame='white', reveal=False, depth=0.0)
inner = side[1].part(0.5, 4.9, -1.5)
face(inner, 0, inner.L, g, 3.2, 'dark', -0.02)
face(inner, 3.45, 4.3, g + 0.1, 2.58, 'glass', 0.02)
face(inner, 0.1, 4.3, 2.62, 3.05, 'glass', 0.02)
box(side[1], 2.5, 2.9, -0.9, -0.5, 3.12, 3.2, 'white', skip='T')

sd = side[2]                                          # the end by the gateway
long = (8.6, 15.0, 1.0, 2.5)
metal(sd, 0, 7.6, ZB, TOP - 0.4, 'dark')
metal(sd, 7.6, 16.2, ZB, TOP - 0.4, 'pale', [long], out=0.0)
window(sd, *long, 5, (0.7,), mat='frame')
metal(sd, 16.2, sd.L, ZB, TOP - 0.4, 'dark', out=0.14)
box(sd, 18.6, 18.9, 0.14, 0.4, 2.9, 3.15, 'iron', skip='K')
sd = side[3]                                          # the terrace side
wins = [(4.9, 9.3, 1.0, 2.5), (11.0, 15.4, g, 2.5)]
doors = [(19.6, 20.7, g, 2.4), (24.2, 26.2, g, 2.5)]
metal(sd, 0, 3.9, ZB, TOP - 0.4, 'dark', out=0.14)
metal(sd, 3.9, 17.6, ZB, TOP - 0.4, 'pale', wins, out=0.0)
metal(sd, 17.6, sd.L, ZB, TOP - 0.4, 'dark', doors, out=0.06)
window(sd, *wins[0], 4, (0.7,), mat='frame')
window(sd, *wins[1], 4, (0.33, 0.8), mat='frame')
solid_door(sd, *doors[0][:2], g, 2.3, 'steel2', 'frame', wall_mat='frame')
glass_doors(sd, *doors[1][:2], g, 2.4, 1, wall_mat='frame')
for s in (10.2, 18.4, 22.5): box(sd, s - 0.15, s + 0.15, 0.06, 0.34, 2.85, 3.1, 'iron', skip='K')
for k, kind in ((4, 'dark'), (5, 'pale'), (6, 'dark'), (7, 'brick'), (8, 'brick')):
    if kind == 'brick': slits(side[k], [3.2, 5.0, 6.8] if k == 8 else [])
    else: metal(side[k], 0, side[k].L, ZB, TOP - 0.4, kind, out=0.0)
for e, d, a, b, h in ((-14, -6, 1.1, 0.8, 0.8), (-8, -9, 1.0, 0.8, 0.6), (-2, 6, 2.6, 0.9, 0.9), (-15.5, -9, 1.6, 1.0, 0.7), (4, -9.5, 0.8, 0.8, 0.5)):
    crate(T, e - a, e + a, d - b, d + b, ROOF, ROOF + h, 'kit')

# --- the gateway: booth, piers and gates on one line with the brick front ---
G0 = S(E, F, 50, taper(50))
P1, P2 = (8.7, 9.55), (13.0, 13.9)
for a, b in (P1, P2):
    box(G0, a, b, -2.0, 0.0, 0.35, 4.9, 'brick', skip='B')
    box(G0, a - 0.05, b + 0.05, -2.05, 0.05, -1.0, 0.36, 'foot', skip='B')
    box(G0, a - 0.03, b + 0.03, -2.03, 0.03, 4.9, 4.98, 'cap')
booth = G0.part(P1[1], P2[0], -0.3)
tills = [(0.45, 1.5, 1.05, 2.4), (1.9, 2.95, 1.05, 2.4)]
holed(booth, 0.3, 3.2, tills, 'pale', lifts=False)
face(booth, 0, booth.L, -0.8, 0.3, 'foot', 0.06)
quad((*booth.at(0, 0.06), 0.3), (*booth.at(booth.L, 0.06), 0.3), (*booth.at(booth.L), 0.3), (*booth.at(0), 0.3), 'foot')
for k in range(1, 7):
    z = 0.3 + 2.9 * k / 7
    for a, b in ((0, 0.45), (1.5, 1.9), (2.95, booth.L)) if 1.05 < z < 2.4 else ((0, booth.L),): face(booth, a, b, z - 0.05, z + 0.05, 'palerib', 0.02)
for a, b, z0, z1 in tills:
    glazing(booth, a, b, z0, z1, 1, 1, frame='white', glass='blind', depth=0.1, wall_mat='white', bar=0.1)
    box(booth, a - 0.08, b + 0.08, 0, 0.28, z0 - 0.1, z0, 'white', skip='K')
box(booth, 0.35, 3.05, 0, 0.5, 2.48, 2.54, 'frame', skip='K')
ring = [G0.at(P1[1] - 0.4, -0.3), G0.at(P2[1] + 0.35, -0.3), G0.at(P2[1] + 0.35, -3.7), G0.at(P1[1] - 0.4, -3.7)]
ring[0], ring[1] = G0.at(P1[1], -0.3), G0.at(P2[0], -0.3)
ring = [ring[0], ring[1], G0.at(P2[0], -1.99), G0.at(P2[1] + 0.3, -1.99), ring[2], ring[3], G0.at(P1[1] - 0.4, -1.99), G0.at(P1[1], -1.99)]
for p, q in zip(ring[2:7], ring[3:8]): metal(Side(p, q), 0, Side(p, q).L, -1.0, 3.2, 'pale', out=0.0)
flat(ring, 3.3, 3.12, 'cap', 'back', 'flat', w=0.15, over=0.06, lip=0.14)


def gate(a, b, leaves, out=-0.9, h=2.15):
    """Black iron gates between posts."""
    w = (b - a) / leaves
    for k in range(leaves + 1):
        s = a + k * w
        box(G0, s - 0.05, s + 0.05, out - 0.05, out + 0.05, -0.2, h + 0.08, 'iron', skip='B')
    fence([G0.at(a, out), G0.at(b, out)], 0.08, h - 0.08, 'iron', step=0.3)
    for sd_, p, q in ((G0, a, b), (G0.flip(), G0.L - b, G0.L - a)): face(sd_, p, q, h - 0.42, h - 0.37, 'iron', out + 0.02 if sd_ is G0 else -out + 0.02)


gate(0.15, 4.4, 2)
gate(4.4, P1[0] - 0.05, 2)
gate(P2[1] + 0.05, 16.0, 1)

# the beam: an I of steel, cut aslant at both ends, on short stubs
A, B, LO, HI, O = -3.4, 17.3, 5.4, 5.98, -0.55
cut = 0.75
for sd_, a0, a1, b1, b0, o in ((G0, A, A + cut, B, B - cut, O + 0.22),):
    poly([(*sd_.at(a0, o - 0.1), LO), (*sd_.at(b0, o - 0.1), LO), (*sd_.at(b1, o - 0.1), HI), (*sd_.at(a1, o - 0.1), HI)], 'steel')
    poly([(*sd_.at(b0, O - 0.12), LO), (*sd_.at(a0, O - 0.12), LO), (*sd_.at(a1, O - 0.12), HI), (*sd_.at(b1, O - 0.12), HI)], 'steel')
box(G0, A, B - cut, O - 0.24, O + 0.24, LO - 0.07, LO, 'steel2')
box(G0, A + cut, B, O - 0.24, O + 0.24, HI, HI + 0.07, 'steel2')
for s, z in ((-0.6, TOP - 0.1), (sum(P1) / 2, 4.9), (sum(P2) / 2, 4.9)): tube(G0.at(s, O), 0.08, z, LO, 'steel2', n=6, top=False)
first = len(FACES)
text(G0, 6.5, O + 0.1, HI + 0.42, 'BAILEY-BRAYTON FIELD', 0.62, 'letters', width=11.4)
deep = Vector((*G0.n, 0)) * 0.14                     # their backs, read the wrong way round from the field as the real ones are
for pts, m_ in FACES[first:]: poly([p - deep for p in pts][::-1], m_)


# --- the terrace: round tables, most with a red umbrella, and the bed by the walk down ---
def table(x, z, red=True, turn=0.0):
    p = at(x, z)
    z0 = ground(*p)
    top = [(p.x + 0.62 * math.cos(turn + k * math.pi / 4), p.y + 0.62 * math.sin(turn + k * math.pi / 4)) for k in range(8)]
    poly([(*c, z0 + 0.76) for c in top], 'kit')
    poly([(*c, z0 + 0.72) for c in top[::-1]], 'iron')
    tube(p, 0.06, z0 - 0.1, z0 + (2.5 if red else 0.74), 'iron', n=5, top=False)
    for k in range(4):
        c = Vector((p.x + 1.0 * math.cos(turn + k * math.pi / 2), p.y + 1.0 * math.sin(turn + k * math.pi / 2)))
        tube(c, 0.2, z0 + 0.38, z0 + 0.45, 'iron', n=6)
        tube(c, 0.04, z0 - 0.1, z0 + 0.38, 'iron', n=3, top=False)
    if red:
        rim_ = [(p.x + 1.4 * math.cos(turn + k * math.pi / 4), p.y + 1.4 * math.sin(turn + k * math.pi / 4)) for k in range(8)]
        for k in range(8):
            a, b = rim_[k], rim_[(k + 1) % 8]
            poly([(*a, z0 + 2.15), (*b, z0 + 2.15), (*p, z0 + 2.65)], 'red' if k % 2 else 'red2')
            poly([(*b, z0 + 2.14), (*a, z0 + 2.14), (*p, z0 + 2.6)], 'red2')


for k, (x, z, red) in enumerate(((1596.5, -424.3, True), (1600, -420, True), (1603.3, -417.6, False), (1606.5, -413.6, True), (1604, -410.5, True), (1608.3, -409.6, True), (1605.5, -406.8, False), (1609.6, -406.3, True), (1601.5, -414.6, True), (1610, -399.6, True))):
    table(x, z, red, k * 0.37)
bed = Side(at(1617.0, -391.2), at(1599.0, -384.4))
for k in range(11):
    p = bed.at(bed.L * (k + 0.5) / 11, 0.35 * (-1) ** k)
    bush(p, 0.75, ground(*p) - 0.1, 0.8 + 0.15 * (k % 3), 'plum' if k % 3 == 1 else 'green', seed=k)
# The game levels the ground for the street and the lot, which lowers the outline's lowest corner, where it seats the
# model, by this much. Without the lift the floors would sink into the grass.
LIFT = Vector((0, 0, 0.4))
FACES[:] = [([Vector(q) + LIFT for q in pts], m) for pts, m in FACES]
finish('baseball_clubhouse', MATS, __file__, high=5.7, floor=0.4)
