# Builds the Washington State Crop Improvement Association's office at 2575 Northeast Hopkins Court for Pullman Live
# (decision 0250).
#
# Its five sloping roofs are measured from the 2024 lidar survey's own points: a west wing rising to the south with a
# lower lean-to in front of it, a north wing whose slope runs on through the middle and out over the entrance, and an
# east wing falling to the south behind a tall strip of glass. The Port of Whitman's 2025 picture from the air gave the
# colours: taupe roofs with white edges, a cream end wall with two tall windows over two small ones, dark brown walls
# along the front, a pinkish block foot.
# Estimates: the windows of the north, east and front walls, which no photo shows closely, and the doors.
#
# usage: python -I crop_improvement.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Washington State Crop Improvement Association" --grid 2 --margin 24 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/crop_improvement.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slope_kit import *

place(1459.43, -2404.95, 88.63)
MATS = {
    'cream': ('trim', rgb(250, 244, 230)),
    'brown': ('siding', rgb(112, 94, 82)),
    'board': ('trim', rgb(90, 76, 68)),
    'block': ('stone', rgb(190, 168, 154)),
    'white': ('trim', rgb(250, 248, 242)),
    'roof': ('shingle', rgb(140, 128, 126)),
    'fascia': ('trim', rgb(214, 208, 198)),
    'fascia2': ('trim', rgb(250, 248, 242)),
    'under': ('trim', rgb(172, 150, 126)),
    'frame': ('iron', rgb(70, 64, 60)),
    'kit': ('iron', rgb(160, 164, 162)),
    'line': ('iron', rgb(88, 90, 90)),
    'door': ('trim', rgb(116, 84, 62)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(86, 110, 120)),
    'glass_dark': ('glass', rgb(48, 62, 70)),
}
P = turned(1460, -2400, -24.5)           # east along the building, and south
axis = P(0, 1) - P(0, 0)


def slope(h0, k):
    """A roof height: h0 at the frame's own line and k metres more for each metre south."""
    o = P(0, 0)
    return lambda x, y: up(h0) + k * (Vector((x, y)) - o).dot(axis)


WEST, NORTH, EAST, LEAN = slope(96.93, 0.24), slope(96.42, 0.24), slope(97.8, -0.325), slope(97.45, -0.36)
T = 0.38
for e0, e1, d0, d1, h in ((-10.7, 0.55, -5.7, 3.0, WEST), (0.55, 14.0, -5.1, -0.9, NORTH), (12.9, 14.0, -0.9, 1.6, NORTH), (-0.75, 4.3, -0.9, 7.0, NORTH),
                          (2.4, 3.85, -1.35, 2.5, EAST), (3.85, 12.9, -1.35, 6.9, EAST), (-8.9, -0.4, 2.6, 6.6, LEAN)):
    roof([P(e0, d0), P(e1, d0), P(e1, d1), P(e0, d1)], h, T)
FLOOR = up(92.15)
CUT = up(91.95)
lit = [0]


def side(p, q, h, windows=(), mat='brown', foot=None, extra=(), trim=True):
    """A wall under a slope: a block foot, boards or stucco over it, and windows (from, to, floor, top)."""
    sd = Side(P(*p), P(*q))
    holes = [w[:4] for w in windows] + list(extra)
    if foot is None:
        slope_wall(sd, [(CUT, 'block'), (99, mat)], h, holes, foot=min(seen(sd, s) for s in (0, sd.L / 2, sd.L)) - 0.8, over=T - 0.02)
        if trim: box(sd, 0, sd.L, 0, 0.06, CUT - 0.05, CUT + 0.07, 'white' if mat == 'cream' else 'board', skip='KB')
    else:
        slope_wall(sd, [(99, mat)], h, holes, foot=foot, over=T - 0.02)
    for w in windows:
        lit[0] += 1
        g = 'glass' if lit[0] % 3 else 'glass_dark'
        glazing(sd, *w[:4], *(w[4] if len(w) > 4 else (1, 1)), glass=g, depth=0.14, wall_mat='white', frame='frame', bar=0.08)
        box(sd, w[0] - 0.08, w[1] + 0.08, 0, 0.08, w[2] - 0.1, w[2], 'white', skip='KB')
    if mat == 'brown':
        n = max(1, round(sd.L / 1.3))
        base = foot if foot is not None else CUT + 0.07
        for k in range(1, n):
            s = sd.L * k / n
            if any(w[0] - 0.1 < s < w[1] + 0.1 for w in holes): continue
            face(sd, s - 0.035, s + 0.035, base, h(*sd.at(s)) - T, 'board', 0.02)
    return sd


u = up
# The cream end wall: a tall window over a small one near each corner.
ends = [(a, a + 0.95, z0, z1) for a in (0.9, 5.75) for z0, z1 in ((u(92.75), u(93.35)), (u(93.65), u(95.1)))]
side((-10.1, -5.0), (-10.1, 2.6), WEST, ends, 'cream')
side((-10.1, 2.6), (-8.4, 2.6), WEST, (), 'cream')
side((-8.4, 2.6), (-8.4, 6.0), LEAN, [(2.1, 3.0, u(92.8), u(94.6))])
side((-8.4, 6.0), (-0.3, 6.0), LEAN, [(1.0, 2.6, u(92.9), u(94.6), (2, 1)), (3.4, 5.0, u(92.9), u(94.6), (2, 1)), (5.8, 7.4, u(92.9), u(94.6), (2, 1))])
sd = side((-0.3, 6.4), (3.8, 6.4), NORTH, [(0.35, 3.75, u(95.35), u(96.7), (4, 1))], extra=[(0.6, 3.5, FLOOR, u(94.75))], trim=False)
face(sd, 0.6, 1.1, FLOOR, u(94.75), 'glass', -0.12)
face(sd, 3.0, 3.5, FLOOR, u(94.75), 'glass', -0.12)
glass_doors(sd, 1.1, 3.0, FLOOR, 2.3, 1)
face(sd, 1.1, 3.0, FLOOR + 2.3, u(94.75), 'glass_dark', -0.12)
opening(sd, 0.6, 3.5, FLOOR, u(94.75), 0.12, 'white')
side((3.8, 6.2), (12.3, 6.2), EAST, [(a, a + 1.6, u(92.9), u(94.8), (2, 1)) for a in (1.0, 3.5, 6.0)])
sd = side((12.3, 6.2), (12.3, -0.9), EAST, [(1.2, 2.8, u(92.9), u(94.8), (2, 1))], extra=[(4.6, 5.6, FLOOR, FLOOR + 2.15)])
solid_door(sd, 4.6, 5.6, FLOOR, 2.1, wall_mat='white')
side((12.3, 1.0), (13.4, 1.0), NORTH)
side((13.4, 1.0), (13.4, -4.5), NORTH, [(2.6, 4.2, u(93.1), u(94.7), (2, 1))])
side((13.4, -4.5), (0.35, -4.5), NORTH, [(a, a + 1.7, u(93.0), u(94.7), (2, 1)) for a in (1.0, 4.1, 7.2, 10.3)] + [(a, a + 1.5, u(89.9), u(91.2), (2, 1)) for a in (4.2, 7.3)])
side((0.35, -4.5), (0.35, -5.0), WEST)
side((0.35, -5.0), (-10.1, -5.0), WEST, [(a, a + 1.7, u(93.0), u(94.8), (2, 1)) for a in (1.0, 4.2, 7.4)] + [(a, a + 1.5, u(89.9), u(91.2), (2, 1)) for a in (1.1, 4.3)])
# The walls that stand up between the roofs.
side((-8.4, 2.6), (0.35, 2.6), WEST, (), 'cream', foot=u(95.4))
sd = side((12.3, -0.95), (2.7, -0.95), EAST, [(0.4 + 1.5 * k, 1.75 + 1.5 * k, u(96.55), u(97.55)) for k in range(6)], foot=u(95.6))
side((2.7, -0.95), (2.7, 2.4), EAST, foot=u(95.6))
side((3.8, 6.4), (3.8, 2.2), NORTH, foot=u(95.0))
side((3.8, 6.4), (3.8, 6.2), NORTH, trim=False)
side((-0.3, 6.0), (-0.3, 6.4), NORTH, trim=False)
side((-0.3, 2.6), (-0.3, 6.4), NORTH, foot=u(94.0))
side((0.35, 2.6), (0.35, -5.0), WEST, foot=u(94.6))

# ---- The entrance's low roof on its posts, the steps' landing and lamps ----
roof([P(-0.8, 6.3), P(4.4, 6.3), P(4.4, 8.6), P(-0.8, 8.6)], slope(95.55, -0.07), 0.28)
for e in (-0.5, 4.1):
    p = P(e, 8.3)
    s = Side(P(e - 0.15, 8.3), P(e + 0.15, 8.3))
    gz = ground(*p)
    box(s, 0, s.L, -0.15, 0.15, gz - 0.5, gz + 0.9, 'block', skip='B')
    box(s, 0.04, s.L - 0.04, -0.11, 0.11, gz + 0.9, up(94.7), 'white', skip='TB')
mouth = Side(P(-0.3, 6.4), P(3.8, 6.4))
box(mouth, 0, 4.1, 0, 2.0, up(91.2), FLOOR, 'block', skip='KB')
box(mouth, 1.8, 2.3, 0.8, 1.2, up(94.65), up(94.75), 'light', skip='T')
back = Side(P(12.3, 6.2), P(12.3, -0.9))
box(back, 4.2, 6.0, 0, 1.3, up(91.2), FLOOR, 'block', skip='KB')
box(back, 5.0, 5.2, 0, 0.2, up(94.5), up(94.72), 'light', skip='K')
for e, d, h in ((-5, -1.5, WEST), (8, 3.0, EAST)):
    p = P(e, d)
    tube(p, 0.12, h(*p) - 0.1, h(*p) + 0.55, 'kit', n=6)

finish('crop_improvement', MATS, __file__, high=8.0, floor=0.0)
