# Builds RPM Express Wash on SE Brelsford Drive for Pullman Live (decision 0380): the long shed with a wash tunnel you
# can drive through, its ten vacuum bays and the two roofs where you pay.
#
# From the 2024 lidar survey: the walls, the roof that rises to the back, the porch over the way in, the vacuums' rail
# and its ten arms, and the two pay roofs. From the aerial photo: the red roofs and the red hoses.
# No street photo was used, so the walls, the windows, the sign and the checkers are a guess. Names are plain letters.
#
# usage: python -I rpm_express_wash.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at <its corrected centre> --grid 4 --margin 30 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/rpm_express_wash.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, tube, poly, ground, text

# Its own frame: u runs along the shed towards the way in (east), v towards the back (north).
O, T = (-90.5, 1830.5), math.radians(-10.1)
W, E, S, N = -20.6, 20.8, -6.6, 6.8
IN0, IN1, IN = -8.7, 9.2, 5.5                                                # the back wall is set in between these
TUN0, TUN1, WAY, CEIL = -1.8, 3.4, 4.35, 5.2                                 # the tunnel's walls, its doorways and its ceiling, high enough for the camera behind a car (src/drive/grime.ts has its middle)
def on_map(u, v): return (O[0] + u * math.cos(T) - v * math.sin(T), O[1] - u * math.sin(T) - v * math.cos(T))
CORNERS = [on_map(*c) for c in ((W, S), (E, S), (E, N), (IN1, N), (IN1, IN), (IN0, IN), (IN0, N), (W, N))]
MID = [round(sum(c[i] for c in CORNERS) / len(CORNERS), 2) for i in (0, 1)]
print('OUTLINE', ', '.join(f'{v:.2f}' for c in CORNERS for v in c), 'CENTRE', MID)
def at(u, v):
    x, z = on_map(u, v)
    return (x - MID[0], MID[1] - z)
def side(u0, v0, u1, v1): return Side(at(u0, v0), at(u1, v1))
def sides(u0, u1, v0, v1): return side(u0, v0, u1, v0), side(u1, v0, u1, v1), side(u1, v1, u0, v1), side(u0, v1, u0, v0)

RED = rgb(200, 44, 40)
MATS = {
    'wall': ('trim', rgb(226, 226, 222)), 'seam': ('iron', rgb(196, 198, 196)), 'foot': ('stone', rgb(108, 108, 112)), 'red': ('trim', RED),
    'dark': ('trim', rgb(54, 54, 60)), 'white': ('trim', rgb(252, 250, 244)), 'cap': ('trim', rgb(244, 242, 234)), 'roof': ('flat_roof', rgb(176, 180, 184)),
    'frame': ('iron', rgb(56, 56, 58)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'door': ('trim', rgb(122, 112, 102)), 'inside': ('trim', rgb(206, 224, 232)),
    'blue': ('trim', rgb(52, 116, 188)), 'post': ('iron', rgb(200, 44, 40)), 'hose': ('trim', rgb(214, 74, 52)), 'steel': ('iron', rgb(178, 182, 184)),
    'letter': ('lamp', rgb(255, 250, 238)), 'light': ('lamp', rgb(244, 250, 255)), 'go': ('lamp', rgb(110, 230, 120)), 'screen': ('lamp', rgb(150, 214, 255)),
    'glow blue': ('lamp', rgb(70, 150, 236)), 'glow pink': ('lamp', rgb(240, 92, 120)),
    'yellow': ('trim', rgb(240, 190, 60)), 'stone': ('stone', rgb(194, 188, 174))}
FL = max(ground(*at(u, v)) for u in (-18, 0, 18) for v in (S, 0)) + .04
K.FOOT[0] = 0.0
def R(v): return FL + 6.0 + .172 * v                                         # the top of the roof
def z_at(c): return ground(*c)

def checkers(s, a, b, z, h=.3, out=.04):
    """Two rows of black and white squares along a wall."""
    n = round((b - a) / h)
    w = (b - a) / n
    face(s, a, b, z, z + 2 * h, 'white', out)
    for k in range(n):
        face(s, a + k * w, a + (k + 1) * w, z + (k % 2) * h, z + (k % 2 + 1) * h, 'dark', out + .012)

# ---- the shed --------------------------------------------------------------------------------------------
FRONT, IN_END, _, OUT_END = sides(W, E, S, N)
def uu(u): return u - W
# the front, behind the vacuums: a tall window in each bay, an office at the end you come in by, checkers and the name
bays = [(-20.2 + 3.62 * k, -17.3 + 3.62 * k) for k in range(8)]
holes = [(uu(a), uu(b), FL + 1.0, FL + 3.3) for a, b in bays] + [(uu(9.7), uu(11.6), FL, FL + 2.5), (uu(12.4), uu(15.4), FL + 1.0, FL + 2.5), (uu(16.2), uu(19.6), FL + 1.0, FL + 2.5)]
top = R(S) - .3
holed(FRONT, K.ZB, FL + .85, holes, 'foot')
holed(FRONT, FL + .85, top, holes, 'wall')
for a, b in bays: K.glazing(FRONT, uu(a), uu(b), FL + 1.0, FL + 3.3, 3, [.6], sill='cap')
K.glass_doors(FRONT, uu(9.7), uu(11.6), FL, 2.5)
for a, b in ((12.4, 15.4), (16.2, 19.6)): K.glazing(FRONT, uu(a), uu(b), FL + 1.0, FL + 2.5, 2, [.74], sill='cap')
box(FRONT, uu(9.3), uu(20.2), 0, 1.1, FL + 2.75, FL + 3.0, 'red', 'K')
checkers(FRONT, 0, uu(8.9), FL + 3.5)
text(FRONT, uu(14.8), .05, FL + 3.75, 'RPM EXPRESS WASH', .72, 'dark', width=9.6)
# the back, which faces Bishop Boulevard: its name again, over a red stripe
for a, b, v in ((W, IN0, N), (IN0, IN1, IN), (IN1, E, N)):
    s = side(b, v, a, v)
    holed(s, K.ZB, FL + .85, [], 'foot')
    holed(s, FL + .85, R(v) - .3, [], 'wall')
    K.ribs(s, .6, s.L, FL + .9, R(v) - .35, 'seam', step=1.5)
    face(s, 0, s.L, FL + 4.3, FL + 4.6, 'red', .05)
for u in (IN0, IN1):
    s = side(u, N, u, IN) if u == IN0 else side(u, IN, u, N)
    holed(s if u == IN0 else Side(s.at(s.L, 0), s.at(0, 0)), K.ZB, R(IN) - .3, [], 'wall')
m = side(IN1, IN, IN0, IN)
text(m, m.L / 2, .1, FL + 5.45, 'RPM EXPRESS WASH', .95, 'red', width=13)
text(m, m.L / 2, .1, FL + 2.5, 'CAR WASH', 1.1, 'blue', width=8)
# the two ends, each with its way through
for s, way, u in ((IN_END, 'WASH', E), (OUT_END, 'THANK YOU', W)):
    L = s.L
    a, b = (TUN0 - S, TUN1 - S) if u == E else (N - TUN1, N - TUN0)
    hole = [(a, b, K.ZB, FL + WAY)]
    holed(s, K.ZB, FL + .85, hole, 'foot')
    holed(s, FL + .85, R(S) - .3, hole, 'wall')
    low, high = (s.at(0, 0), s.at(L, 0)) if u == E else (s.at(L, 0), s.at(0, 0))
    tri = [(*low, R(S) - .3), (*high, R(S) - .3), (*high, R(N) - .3)]
    poly(tri if u == E else tri[::-1], 'wall')
    for p, q in ((a - .3, a), (b, b + .3)): box(s, p, q, -.05, .12, K.ZB, FL + WAY, 'red', 'B')
    box(s, a - .3, b + .3, -.05, .12, FL + WAY, FL + WAY + .28, 'red', '')
    for k in range(4):                                                        # lamps over the way
        face(s, a + .5 + k * 1.2, a + 1.1 + k * 1.2, FL + WAY + .06, FL + WAY + .2, 'go' if u == E else 'light', .14)
    text(s, (a + b) / 2, .06, R((TUN0 + TUN1) / 2) - .97, way, .5, 'red')
# the tunnel: the inside of the end walls over its doorways, and pale walls with a blue and a red stripe, lamps along the ceiling
for s in (side(E - .02, TUN1, E - .02, TUN0), side(W + .02, TUN0, W + .02, TUN1)): face(s, 0, s.L, FL + WAY, FL + CEIL, 'dark')
for s in (side(E, TUN0, W, TUN0), side(W, TUN1, E, TUN1)):
    holed(s, K.ZB, FL + CEIL, [], 'inside', step=6.0)
    face(s, 0, s.L, FL + 1.1, FL + 1.35, 'glow blue', .03)
    face(s, 0, s.L, FL + 1.42, FL + 1.54, 'glow pink', .03)
    face(s, 0, s.L, FL + 2.9, FL + 3.0, 'glow blue', .03)
for k in range(7):
    a, b = W + k * (E - W) / 7, W + (k + 1) * (E - W) / 7
    poly([(*at(p, q), FL + CEIL) for p, q in ((a, TUN1), (b, TUN1), (b, TUN0), (a, TUN0))], 'dark')
    for v in (TUN0 + .7, TUN1 - .7): poly([(*at(p, q), FL + CEIL - .03) for p, q in ((a + .9, v + .2), (b - .9, v + .2), (b - .9, v - .2), (a + .9, v - .2))], 'light')
# the roof, one slope up to the back, with red edges
V = .3
for a, b, v1 in ((W - V, IN0 + .3, N + V), (IN0 + .3, IN1 - .3, IN + V), (IN1 - .3, E + V, N + V)):
    poly([(*at(a, S - V), R(S - V)), (*at(b, S - V), R(S - V)), (*at(b, v1), R(v1)), (*at(a, v1), R(v1))], 'roof')
    poly([(*at(a, v1), R(v1) - .3), (*at(b, v1), R(v1) - .3), (*at(b, S - V), R(S - V) - .3), (*at(a, S - V), R(S - V) - .3)], 'cap')
    face(side(b, v1, a, v1), 0, b - a, R(v1) - .32, R(v1) + .05, 'red')
face(side(W - V, S - V, E + V, S - V), 0, E - W + 2 * V, R(S - V) - .32, R(S - V) + .05, 'red')
for u, flip in ((E + V, 0), (W - V, 1), (IN0 + .3, 0), (IN1 - .3, 1)):
    v0 = S - V if abs(u) > 15 else IN + V
    p = [(*at(u, v0), R(v0) - .32), (*at(u, N + V), R(N + V) - .32), (*at(u, N + V), R(N + V) + .05), (*at(u, v0), R(v0) + .05)]
    poly(p[::-1] if flip else p, 'red')
for u in (-15, -5, 5, 15):
    c = at(u, 1.2)
    tube(c, .35, R(1.2) - .1, R(1.2) + .5, 'steel', 8)
# the porch over the way in: it slopes the other way
PV = [(20.8, -1.9, 5.25), (23.9, -1.9, 5.25), (23.9, 3.8, 4.5), (20.8, 3.8, 4.5)]
poly([(*at(u, v), FL + z) for u, v, z in PV], 'red')
poly([(*at(u, v), FL + z - .22) for u, v, z in PV[::-1]], 'white')
for (u0, v0, z0), (u1, v1, z1) in zip(PV, PV[1:] + PV[:1]):
    poly([(*at(u0, v0), FL + z0 - .22), (*at(u1, v1), FL + z1 - .22), (*at(u1, v1), FL + z1), (*at(u0, v0), FL + z0)], 'red')
for v in (-1.9, 3.8):
    c = at(23.6, v)
    tube(c, .11, z_at(c) - .4, FL + (5.1 if v < 0 else 4.4), 'dark', 7)

# ---- the vacuums: one long rail on posts, an arm over every bay and a red hose hanging from it ------------------
RAIL = -8.0
g = lambda u, v: z_at(at(u, v))
for a in range(-24, 15, 3):
    b = a + 3
    s = side(a, RAIL, b, RAIL)
    z = (g(a, RAIL) + g(b, RAIL)) / 2
    box(s, 0, s.L, -.09, .09, FL + 3.12, FL + 3.3, 'post', '')
for k in range(11):
    u = -22.4 + 3.64 * k
    c, tip = at(u, RAIL), at(u, -10.4)
    z = z_at(c)
    tube(c, .1, z - .4, FL + 3.15, 'post', 7)
    if k == 10: continue
    arm = Side(c, tip)
    box(arm, 0, arm.L, -.06, .06, FL + 2.72, FL + 2.84, 'post', '')
    box(arm, 0, .9, -.04, .04, FL + 2.84, FL + 3.12, 'post', '')
    z = z_at(tip)
    # (the hose: down from the arm's tip and looped back to its hook)
    path = [(2.36, 2.72), (2.4, 1.9), (2.1, 1.0), (1.55, .55), (1.05, .8), (.55, 1.45), (.1, 1.5)]
    for (s0, h0), (s1, h1) in zip(path, path[1:]):
        for d in (-.07, .07):
            q = [(*arm.at(s0, d), z + h0 - .06), (*arm.at(s1, d), z + h1 - .06), (*arm.at(s1, d), z + h1 + .08), (*arm.at(s0, d), z + h0 + .08)]
            poly(q if d < 0 else q[::-1], 'hose')
    can = at(u + .55, RAIL)                                                    # a bin for each bay
    tube(can, .27, z_at(can) - .2, z_at(can) + .85, 'dark', 8); tube(can, .3, z_at(can) + .85, z_at(can) + .95, 'red', 8)

# ---- where you pay: two lanes, each under a red roof, with a screen ----------------------------------------------
for v in (-23.6, -28.6):
    c = at(16.5, v)
    z = z_at(c)
    for s in sides(15.0, 18.0, v - 1.6, v + 1.6): face(s, 0, s.L, z + 2.75, z + 3.1, 'red')
    r = [at(15.0, v - 1.6), at(18.0, v - 1.6), at(18.0, v + 1.6), at(15.0, v + 1.6)]
    poly([(*p, z + 3.1) for p in r], 'red'); poly([(*p, z + 2.75) for p in r[::-1]], 'white')
    poly([(*at(p, q), z + 2.73) for p, q in ((15.8, v + .5), (17.2, v + .5), (17.2, v + .1), (15.8, v + .1))], 'light')
    s = sides(15.0, 18.0, v - 1.6, v + 1.6)[3]
    text(s, 1.6, .03, z + 2.92, 'PAY HERE', .2, 'letter')
    for u in (15.4, 17.6):
        p = at(u, v + 1.35)
        tube(p, .09, z - .4, z + 2.8, 'dark', 7)
    k = sides(16.1, 16.9, v + 1.05, v + 1.65)                                  # the screen, on the driver's side
    for s in k: box(s, 0, s.L, -.02, 0, z - .3, z + 1.55, 'dark', '')
    face(k[0], .12, .68, z + .95, z + 1.4, 'screen', .02)
    face(k[0], .3, .5, z + .7, z + .8, 'go', .02)
    poly([(*at(p, q), z + 1.55) for p, q in ((16.1, v + 1.05), (16.9, v + 1.05), (16.9, v + 1.65), (16.1, v + 1.65))], 'red')
# the sign by the street, where the survey has something low and wide
z = z_at(at(11.6, -32.9))
s = side(9.7, -32.9, 13.5, -32.9)
box(s, 0, s.L, -.3, .3, z - .4, z + .6, 'stone', 'B')
box(s, .15, s.L - .15, -.2, .2, z + .6, z + 2.5, 'red', 'B')
for f in (s, s.flip()):
    text(f, s.L / 2, .22, z + 1.95, 'RPM', .75, 'letter')
    text(f, s.L / 2, .22, z + 1.2, 'EXPRESS WASH', .34, 'letter', width=3.0)
    checkers(f, .15, s.L - .15, z + .62, .14, .21)
# the fence round the bins
for s in sides(-34.4, -31.6, -22.6, -19.6):
    p = s.at(s.L / 2, 0)
    box(s, 0, s.L, -.12, 0, z_at(p) - .5, z_at(p) + 1.9, 'stone', 'B')

K.finish('rpm_express_wash', MATS, __file__, high=6)
