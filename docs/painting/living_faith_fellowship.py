# Builds Living Faith Fellowship, the church above Southwest State Street, for Pullman Live (decision 0250).
#
# Its shape is measured: the 2024 lidar survey's own points give the big tilted roof of the auditorium, the flat roof
# that wraps round its south and east sides a storey lower, the machines on it, the four white legs that lean together
# over the entrance with their cross on top, the drop-off's canopy, the two smaller canopies and the machine yard. An
# aerial photo gave what each of them is. The church calls itself a tent with its sides lifted, with a large glass foyer.
# Estimates: no photo of the walls from the ground was found, so their colour, windows and doors are a guess, kept plain;
# the glass foyer stands where the entrance is.
#
# usage: python -I living_faith_fellowship.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Living Faith Fellowship Church" --grid 3 --margin 30 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/living_faith_fellowship_church.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(-733.17, 1047.94, 54.16)
MATS = {
    'wall': ('flat_roof', rgb(236, 228, 210)),
    'base': ('stone', rgb(188, 172, 150)),
    'line': ('iron', rgb(84, 90, 96)),
    'joint': ('flat_roof', rgb(212, 202, 184)),
    'cap': ('trim', rgb(248, 248, 244)),
    'roof': ('flat_roof', rgb(246, 247, 246)),
    'flat': ('flat_roof', rgb(238, 240, 240)),
    'fascia': ('trim', rgb(232, 234, 232)),
    'fascia2': ('trim', rgb(250, 250, 248)),
    'under': ('trim', rgb(214, 212, 204)),
    'white': ('trim', rgb(252, 252, 250)),
    'silver': ('trim', rgb(206, 212, 214)),
    'frame': ('iron', rgb(176, 184, 188)),
    'kit': ('iron', rgb(168, 172, 170)),
    'door': ('trim', rgb(120, 108, 96)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(88, 118, 132)),
    'glass_dark': ('glass', rgb(46, 62, 74)),
}
LOW = up(65.5)
high = lambda x, y: up(68.2 - 0.036 * (x - 733.17 + 736) - 0.016 * (1047.94 - y - 1040))
ways = lambda pts: [at(*p) for p in pts]
lit = [0]


def windows(sd, places, rows, wide=2.4, tall=1.7):
    """Pairs of windows along a wall, left out where the bank would cover them."""
    out = []
    for z in rows:
        for s in places:
            if seen(sd, s) < z - 0.25: out.append((s - wide / 2, s + wide / 2, z, z + tall))
    return out


def wall(p, q, top, places=(), rows=(1.2, 5.3), extra=(), lines=0):
    """A pale wall under a white cap: a flat one, or one that follows the big roof."""
    sd = Side(p, q)
    foot = min(ZB, min(ground(*sd.at(s, 0.6)) for s in (0, sd.L / 2, sd.L)) - 1.5)
    hs = windows(sd, places, rows)
    base = max(0.9, max(seen(sd, s) for s in (0, sd.L)) + 0.8)
    if callable(top):
        slope_wall(sd, [(base, 'base'), (99, 'wall')], top, hs + list(extra), foot=foot, over=0.5)
    else:
        holed(sd, foot, base, hs + list(extra), 'base', step=12, lifts=False)
        holed(sd, base, top, hs + list(extra), 'wall', step=12)
    for k, h in enumerate(hs):
        lit[0] += 1
        glazing(sd, *h, 2, 1, glass='glass' if (lit[0] * 3) % 7 < 4 else 'glass_dark', depth=0.16, wall_mat='white')
    for k in range(1, lines):
        s = sd.L * k / lines
        if not any(h[0] - 0.1 < s < h[1] + 0.1 for h in hs + list(extra)): face(sd, s - 0.03, s + 0.03, base, (top(*sd.at(s)) - 0.5) if callable(top) else top, 'joint', 0.012)
    return sd


# ---- The lower building: a flat roof behind a parapet, round the south and east of the auditorium ----
E0, E1, E2, E3 = ways([(-702.3, 1058.2), (-702.8, 1049), (-705.2, 1025), (-706.3, 1014.3)])
N1, N2, N3 = ways([(-715.6, 1014.8), (-715.4, 1012.9), (-742.5, 1022.4)])
S0, S1, S2 = ways([(-744.6, 1074.4), (-738.5, 1083), (-708.2, 1063.3)])
TOP = LOW + 0.35
wall(E1, E2, TOP, [2.6 + 3.8 * k for k in range(6)], lines=6)
wall(E2, E3, TOP, [2.6, 6.4], lines=3)
wall(E3, N1, TOP, [2.6, 6.6], lines=3)
wall(N1, N2, TOP)
face(Side(N2, N1), 0, (N2 - N1).length, up(64.6), TOP, 'wall')
wall(N2, N3, up(64.7), [2.6 + 4.4 * k for k in range(6)], lines=7)
sd = wall(S1, S2, TOP, [8.4 + 3.9 * k for k in range(7)], lines=9, extra=[(2.0, 5.2, 0.05, 2.55)])
wall(S0, S1, TOP, [5.4], lines=3)
wall(at(-744.2, 1073.0), S0, TOP)
PORCH = sd
glass_doors(sd, 2.0, 5.2, 0.05, 2.5, 1, frame='silver')
walk = [E0, E1, E2, E3, N1, at(-717.2, 1016), at(-717, 1023), at(-715.8, 1039), at(-716.5, 1044), at(-720.5, 1051.5), at(-725, 1058.2), at(-744.4, 1073.6), S0, S1, S2]
rim(walk, TOP, LOW, cap='cap', back='wall', w=0.3, over=0.08, lip=0.4)
quad((*N2, up(64.7)), (*N3, up(64.7)), (*at(-742.3, 1024.2), up(64.7)), (*at(-715.4, 1014.9), up(64.7)), 'flat')
sweep([N2, N3], [(0, up(64.3)), (0.1, up(64.35)), (0.1, up(64.72)), (0, up(64.72))], ['cap'] * 3)

# ---- The glass foyer across the corner, under the legs ----
for p, q in ((S2, E0), (E0, E1)):
    sd = Side(p, q)
    face(sd, 0, sd.L, ZB, 0.12, 'base')
    n = round(sd.L / 1.5)
    rows = [0.12, 2.6, 3.9, 5.2, 6.6, 8.0, 9.4, TOP - 0.6]
    for k, (a, b) in enumerate(zip(rows, rows[1:])): face(sd, 0, sd.L, a, b, 'glass_dark' if k == 3 else 'glass')
    for z in rows: face(sd, 0, sd.L, z - 0.05, z + 0.05, 'white', 0.04)
    for k in range(n + 1):
        s = min(max(sd.L * k / n, 0.06), sd.L - 0.06)
        face(sd, s - 0.055, s + 0.055, 0.12, TOP - 0.6, 'white', 0.035)
    face(sd, 0, sd.L, TOP - 0.6, TOP, 'white')
    if q is E0:
        for a in (1.1, 4.1): glass_doors(sd, a, a + 2.1, 0.12, 2.4, 1, frame='white', depth=-0.06, reveal=False)

# ---- The auditorium: tall walls and the big tilted roof ----
U = ways([(-752.4, 1024.5), (-746, 1021.9), (-742, 1024.2), (-716, 1015.4), (-716.6, 1023), (-715.4, 1039), (-716.1, 1044), (-720, 1051.4), (-724.6, 1058.4), (-744.5, 1074.2), (-746.2, 1071), (-752.6, 1054), (-754.6, 1048.8), (-758.7, 1046), (-759.7, 1042)])
roof(U, high, 0.6, mat='roof')
body = inset(anticlockwise(U), 0.35)
for sd in loop(body):
    mid = sd.at(sd.L / 2)
    x, z = mid.x - 733.17, 1047.94 - mid.y
    behind = x > -745 and not (x < -741 and z < 1026)          # a side that stands on the lower roof
    if behind:
        slope_wall(sd, [(99, 'wall')], high, foot=up(64.0), over=0.6)
        if sd.L > 5:
            n = round(sd.L / 2.4)
            for k in range(1, n): face(sd, sd.L * k / n - 0.03, sd.L * k / n + 0.03, LOW, high(*sd.at(sd.L * k / n)) - 0.6, 'joint', 0.012)
    else:
        wall(sd.a, sd.b, high, lines=max(1, round(sd.L / 4)))
p = at(-749.3, 1036.6)
ridge = Side(p - Vector((1.4, 3.3)), p + Vector((1.4, 3.3)))      # the long smoke vent on the big roof
box(ridge, 0, ridge.L, -0.65, 0.65, high(*p) - 0.2, high(*p) + 1.0, 'kit', skip='B')


# ---- Four white legs leaning together over the entrance, and the cross on top ----
def beam(p, q, w, mat='white'):
    """A square beam between two points in space."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    a = d.cross(UP)
    a = (a.normalized() if a.length > 0.01 else Vector((1, 0, 0))) * w / 2
    b = a.cross(d).normalized() * w / 2
    c = [a + b, b - a, -a - b, a - b]
    for k in range(4): quad(q + c[k], q + c[(k + 1) % 4], p + c[(k + 1) % 4], p + c[k], mat)
    poly([p + v for v in c], mat)
    poly([q + v for v in c[::-1]], mat)


APEX = Vector((*at(-701.5, 1058.1), up(75.2)))
for x, z, knee, foot in ((-701.8, 1048.5, 66.4, 65.6), (-693.8, 1052.9, 66.6, None), (-701.0, 1068.3, 66.2, None), (-708.9, 1064.4, 66.6, None)):
    k = Vector((*at(x, z), up(knee)))
    beam(k, APEX, 0.95)
    beam((k.x, k.y, up(foot) if foot else ground(k.x, k.y) - 0.6), k + Vector((0, 0, 0.25)), 0.95)
beam(APEX - Vector((0, 0, 0.5)), (APEX.x, APEX.y, up(80.8)), 0.34)
c = Vector((APEX.x, APEX.y, up(79.2)))
beam(c - Vector((1.15, 0, 0)), c + Vector((1.15, 0, 0)), 0.34)

# ---- The drop-off's canopy, the way in from the upper lot, the west porch and the south door's porch ----
def canopy(points, h, t, posts, mat='roof', r=0.3):
    roof(points, h, t, mat=mat)
    for x, z in posts:
        p = at(x, z)
        beam((p.x, p.y, ground(p.x, p.y) - 0.6), (p.x, p.y, h(p.x, p.y) - t), r, 'white')


canopy(ways([(-701.2, 1057), (-693.4, 1053.8), (-683.4, 1058.6), (-690, 1072.2), (-701.0, 1067.2)]), lambda x, y: up(59.45 + 0.03 * (x - 733.17 + 695)), 0.8,
       [(-694, 1055.2), (-684.6, 1059.2), (-690.4, 1070.9), (-699.6, 1066.4)], r=0.55)
for x, z in ((-697, 1059), (-691, 1062), (-694, 1066)):
    p = at(x, z)
    box(Side(p, p + Vector((1, 0))), 0, 0.5, -0.25, 0.25, up(59.45) - 0.95, up(59.45) - 0.72, 'light', skip='T')
canopy(ways([(-755.8, 1017.0), (-748.5, 1020.4), (-749.6, 1023.4), (-757.0, 1019.8)]), lambda x, y: up(64.8), 0.4, [(-755.5, 1017.8), (-756.3, 1019.6)])
sd = Side(at(-752.3, 1024.8), at(-746.1, 1022.3)).flip()
sill = seen(sd, 3.2) + 0.05
box(sd, 1.6, 4.4, 0, 0.12, sill - 0.6, sill + 2.5, 'silver', skip='KB')
glass_doors(sd, 1.8, 4.2, sill, 2.3, 1, frame='white', depth=-0.16, reveal=False)
canopy(ways([(-763.2, 1049.5), (-756.6, 1047.6), (-754.4, 1049), (-752.4, 1054.4), (-750.2, 1059.6), (-761.4, 1054.4)]), lambda x, y: up(61.4), 0.5, [(-762.5, 1050), (-761, 1053.6), (-752.4, 1058)])
mouth = PORCH
box(mouth, 0.6, 6.6, 0, 3.2, 3.0, 3.35, 'white')
for a in (0.6, 6.25): box(mouth, a, a + 0.35, 0.3, 3.1, ZB, 3.0, 'white', skip='TB')
box(mouth, 3.2, 4.0, 1.4, 1.8, 2.9, 3.0, 'light', skip='T')

# ---- The machines on the roof and in their yard behind ----
flat = Side((0, 0), (1, 0))
for x, z, w, d, h in ((-716.4 + 1.6, 1018.4, 1.7, 2.2, 1.1), (-713.9, 1022, 1.9, 1.8, 1.1), (-714.0, 1026.6, 1.9, 1.9, 1.1), (-713.8, 1030.2, 1.9, 1.9, 1.1), (-713.4, 1034, 1.9, 1.9, 1.1), (-713.0, 1038.6, 1.9, 1.9, 1.1),
                      (-715.0, 1047.4, 2.1, 1.9, 1.2), (-713.8, 1052.4, 3.0, 2.6, 1.5), (-718.8, 1055.6, 2.0, 1.8, 1.1), (-724.4, 1061.8, 1.9, 1.9, 1.3), (-728.2, 1064.4, 1.9, 1.9, 1.3),
                      (-731.6, 1066.8, 1.9, 1.8, 1.1), (-734.8, 1069.0, 1.9, 1.8, 1.1), (-737.6, 1070.9, 1.9, 1.8, 1.1), (-740.9, 1072.6, 1.9, 1.8, 1.1)):
    p = at(x, z)
    unit(flat, p.x, -p.y, w, d, LOW, h)
duct = Side(at(-727.6, 1064), at(-725, 1062.3))
box(duct, 0, duct.L, -0.35, 0.35, LOW + 0.5, LOW + 1.1, 'kit', skip='LRB')
yard = [(-761.0, 1020.6), (-765.6, 1022.8), (-770.0, 1031.6), (-770.2, 1034.4), (-767.6, 1038.8), (-762.4, 1041.2)]
pts = ways(yard)
for p, q in zip(pts, pts[1:]):
    sd = Side(p, q)
    z0, z1 = min(ground(*p), ground(*q)) - 1.2, max(ground(*p), ground(*q)) + 1.5
    box(sd, 0, sd.L, -0.2, 0, z0, z1, 'base', skip='B')
for x, z, w, d in ((-758.6, 1024.2, 2.4, 2.2), (-762.4, 1031.2, 2.2, 2.6), (-765.6, 1029.4, 1.8, 1.6), (-764.8, 1035.6, 3.2, 2.4), (-763.6, 1026.4, 2.0, 1.6)):
    p = at(x, z)
    g = ground(*p)
    unit(flat, p.x, -p.y, w, d, g, 1.5)

finish('living_faith_fellowship', MATS, __file__, high=11.0, floor=0.0)
