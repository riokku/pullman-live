# Builds Rosauers, the grocery store on North Grand Avenue, for Pullman Live (decision 0218): the
# store's outline and the lidar ground, with the front it was given when it was rebuilt from the
# old Dissmore's in 2023, matched to photos of that autumn and after.
#
# From the photos, south to north along the front:
#   - the corner tower in blue corrugated metal, its corners cut off, with a big window high up;
#   - the white lap-sided wing: two bays of windows in timber frames under a roof on timber rafters,
#     and a railed terrace in front;
#   - the white barn gable on brown boards: three bays in timber frames with black barn lamps, the
#     doors in the middle, ROSAUERS in red, and a raised cupola with timber braces and a lamp;
#   - the grey ribbed front with three white panels, each with a framed picture under a sloping
#     roof on rafters, over white piers.
# The arched middle roof, the ducts and the units are from the aerial view.
# Estimates: heights (scaled from the doors), the pictures (plain wheat hills of our own), the
# tower's top band and awnings (the photos show them unfinished), and the south, west and north walls.
#
# usage: python -I rosauers.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs Rosauers --grid 4 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/rosauers.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'white': ('trim', rgb(236, 233, 222)),         # the gable's white ribbed metal
    'rib': ('trim', rgb(204, 202, 192)),
    'lap': ('siding', rgb(238, 236, 228)),         # the white lap siding
    'brown': ('siding', rgb(162, 108, 82)),        # the gable's brown boards
    'timber': ('wood', rgb(214, 146, 82)),
    'timber_end': ('wood', rgb(178, 112, 60)),
    'steel': ('trim', rgb(122, 126, 130)),         # the grey ribbed metal
    'steel_rib': ('trim', rgb(92, 96, 101)),
    'blue': ('siding', rgb(98, 122, 148)),         # the corner tower
    'block': ('stone', rgb(116, 120, 120)),        # the dark grey block foot
    'tan': ('stone', rgb(196, 180, 150)),          # the old walls round the sides
    'red_roof': ('iron', rgb(112, 42, 42)),
    'cap': ('iron', rgb(72, 74, 78)),
    'flat': ('flat_roof', rgb(204, 198, 184)),
    'pale': ('trim', rgb(226, 226, 220)),          # the roof's white coating, and the upstands
    'vault': ('trim', rgb(158, 160, 156)),         # the arched roof's older grey half
    'kit': ('iron', rgb(190, 192, 188)),
    'duct': ('iron', rgb(150, 152, 150)),
    'line': ('iron', rgb(66, 68, 70)),
    'frame': ('iron', rgb(36, 36, 40)),
    'lamp_black': ('iron', rgb(30, 30, 32)),
    'door': ('trim', rgb(120, 122, 122)),
    'dock': ('siding', rgb(206, 204, 196)),
    'slab': ('trim', rgb(198, 194, 184)),
    'curb': ('trim', rgb(214, 210, 200)),
    'sky': ('trim', rgb(150, 190, 214)),           # the pictures: wheat hills
    'wheat': ('trim', rgb(222, 180, 92)),
    'hill': ('trim', rgb(126, 150, 82)),
    'word': ('lamp', rgb(190, 28, 48)),
    'word_edge': ('trim', rgb(92, 16, 26)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(72, 104, 116)),
    'glass_dark': ('glass', rgb(40, 56, 64)),
}

# ---- 1. the outline and the heights ------------------------------------------------------------------
W, S, N = -22.4, -36.3, 54.4            # the west, south and north walls (OpenStreetMap's outline)
GX, WX, UX, LX = 18.3, 17.3, 13.5, 12.4 # how far east the gable, the wing, the grey front and its lower wall stand
G0, G1 = -15.3, 5.7                     # the gable's south and north corners
T0 = -25.3                              # where the wing meets the tower
V0, V1 = G0, 17.7                       # the arched roof's edges
SX = -10.0                              # the higher strip along the back
FL = 0.95
FOOT[0] = 0.0
TOP, HIGH, LOW = FL + 7.1, FL + 8.9, FL + 6.8

GAB, WING = Side((GX, G0), (GX, G1)), Side((WX, T0), (WX, G0))
UP_, LOWER = Side((UX, G1), (UX, N)), Side((LX, G1), (LX, N))


def beam(side, s0, s1, z0, z1, o=0.12, mat='timber'):
    """A timber standing proud of a wall."""
    box(side, s0, s1, -0.02, o, z0, z1, mat, skip='K')


def barn_lamp(side, s, z, out=0.12):
    """A black barn lamp on its bent arm, with its bulb."""
    for (o0, z0), (o1, z1) in (((out, z), (out + 0.3, z + 0.38)), ((out + 0.3, z + 0.38), (out + 0.62, z + 0.3)), ((out + 0.62, z + 0.3), (out + 0.66, z + 0.05))):
        for d in (-1, 1):
            q = [(*side.at(s - 0.025, o0), z0), (*side.at(s + 0.025, o0), z0), (*side.at(s + 0.025, o1), z1), (*side.at(s - 0.025, o1), z1)]
            poly(q if d > 0 else q[::-1], 'lamp_black')
    c = side.at(s, out + 0.66)
    tube(c, 0.3, z - 0.2, z + 0.08, 'lamp_black', n=8, r1=0.07)
    poly([(c.x + 0.27 * math.cos(-k * math.pi / 4), c.y + 0.27 * math.sin(-k * math.pi / 4), z - 0.19) for k in range(8)], 'light')


def rafter_roof(side, s0, s1, back, front, zb, zf, rafters):
    """A thin sloping roof, higher at its front edge, on timber rafters that show under it."""
    a, b, c, d = side.at(s0, front), side.at(s1, front), side.at(s1, back), side.at(s0, back)
    t = 0.14
    quad((*a, zf + t), (*b, zf + t), (*c, zb + t), (*d, zb + t), 'red_roof')
    quad((*d, zb), (*c, zb), (*b, zf), (*a, zf), 'timber_end')
    quad((*a, zf), (*b, zf), (*b, zf + t), (*a, zf + t), 'red_roof')
    quad((*b, zf), (*c, zb), (*c, zb + t), (*b, zf + t), 'red_roof')
    quad((*d, zb), (*a, zf), (*a, zf + t), (*d, zb + t), 'red_roof')
    quad((*c, zb), (*d, zb), (*d, zb + t), (*c, zb + t), 'red_roof')
    z = lambda o: zb + (zf - zb) * (o - back) / (front - back)
    for k in range(rafters):
        s = s0 + 0.25 + (s1 - s0 - 0.5) * k / (rafters - 1)
        o0, o1 = 0.0, front - 0.12
        for u, flip in ((s - 0.09, False), (s + 0.09, True)):
            q = [(*side.at(u, o0), z(o0) - 0.34), (*side.at(u, o1), z(o1) - 0.2), (*side.at(u, o1), z(o1)), (*side.at(u, o0), z(o0))]
            poly(q[::-1] if flip else q, 'timber')
        quad((*side.at(s - 0.09, o1), z(o1) - 0.2), (*side.at(s + 0.09, o1), z(o1) - 0.2), (*side.at(s + 0.09, o1), z(o1)), (*side.at(s - 0.09, o1), z(o1)), 'timber_end')
        quad((*side.at(s - 0.09, o0), z(o0) - 0.34), (*side.at(s + 0.09, o0), z(o0) - 0.34), (*side.at(s + 0.09, o1), z(o1) - 0.2), (*side.at(s - 0.09, o1), z(o1) - 0.2), 'timber_end')


# ---- 2. the barn gable ---------------------------------------------------------------------------------
BAYS = [(2.5, 6.75), (8.2, 12.9), (14.35, 18.5)]
Z1, Z2, Z3, Z4 = FL + 3.9, FL + 4.5, FL + 7.1, FL + 7.8     # the lower windows' top, the upper ones' foot and top, the white's foot
EAVE, KNEE, HALF = FL + 9.1, FL + 11.4, 3.7                 # the gable's eave, where its roof meets the cupola, and half its width
MID = GAB.L / 2
low = [(a, b, FL + 0.9, Z1) for a, b in BAYS]
low[1] = (BAYS[1][0], BAYS[1][1], FL, Z1)
high = [(a, b, Z2, Z3) for a, b in BAYS]
holed(GAB, ZB, FL + 0.6, low, 'block')
holed(GAB, FL + 0.6, Z4 - 0.7, low + high, 'brown')
holed(GAB, Z4 - 0.7, Z4, high, 'block')
for i, (a, b) in enumerate(BAYS):
    glazing(GAB, *high[i], 4 if i == 1 else 3, 2, wall_mat='timber', glass=['glass', 'glass_dark', 'glass'])
    if i == 1:
        glazing(GAB, a, b, FL + 2.35, Z1, 4, 1, wall_mat='timber', glass='glass')
        opening(GAB, a, b, FL, FL + 2.35, 0.12, 'timber', 'slab')
        glass_doors(GAB, a, b, FL, 2.35, pairs=2, reveal=False)
    else:
        glazing(GAB, *low[i], 3, 2, wall_mat='timber', glass=['glass', 'glass', 'glass_dark'])
        face(GAB, a, b, FL + 0.6, FL + 0.9, 'block', 0.02)
    for s in (a - 0.28, b):
        beam(GAB, s, s + 0.28, FL, Z4 - 0.62)
    beam(GAB, a, b, Z1, Z2)
    for f in (0.27, 0.73):
        barn_lamp(GAB, a + (b - a) * f, Z1 + 0.2)
beam(GAB, BAYS[0][0] - 0.45, BAYS[2][1] + 0.45, Z4 - 0.62, Z4, 0.18)
shape(GAB, MID, 0.05, [(-MID, Z4), (MID, Z4), (MID, EAVE), (HALF, KNEE), (-HALF, KNEE), (-MID, EAVE)], 'white')
top_at = lambda d: EAVE + (KNEE - EAVE) * min(1, (MID - abs(d)) / (MID - HALF))     # the gable's edge, d metres off its middle
for k in range(35):
    s = 0.3 + (GAB.L - 0.6) * k / 34
    face(GAB, s - 0.03, s + 0.03, Z4, top_at(s - MID) - 0.02, 'rib', 0.07)
text(GAB, MID, 0.24, FL + 9.35, 'ROSAUERS', 1.6, 'word', width=9.3, res=2, edge=0.05, edge_mat='word_edge')

BACK = 6.0                                                  # how far back the gable's roof runs
SOUTH = Side((BACK, G0), (GX, G0))
NORTH_R = Side((GX, G1), (BACK, G1))
holed(SOUTH, FL + 5, EAVE, (), 'lap')
holed(SOUTH, ZB, FL + 5, (), 'lap', SOUTH.L - 1.1)
NW = [(1.3, 2.9, FL + 1.0, Z1), (1.3, 2.9, Z2, Z3)]
holed(NORTH_R, ZB, FL + 0.6, (), 'block', 0, GX - LX)
holed(NORTH_R, FL + 0.6, Z4, NW, 'lap', 0, GX - LX)
holed(NORTH_R, Z4, EAVE, (), 'white')
face(NORTH_R, GX - LX, NORTH_R.L, FL + 6, Z4, 'lap')
for w in NW:
    glazing(NORTH_R, *w, 1, 2, wall_mat='lap')


def roof_pair(y0, half, z0, z1, x0, x1, over, t=0.16, inner=0.0):
    """Two slopes of dark red metal meeting (or stopping `inner` metres short) at y0, on their timber edges."""
    slope = (z1 - z0) / (half - inner)
    for d in (-1, 1):
        lo, hi = y0 + d * (half + over), y0 + d * inner
        zl = z0 - over * slope
        q = [(x1, lo, zl + t), (x1, hi, z1 + t), (x0, hi, z1 + t), (x0, lo, zl + t)]
        poly(q if d < 0 else q[::-1], 'red_roof')
        q = [(x1, lo, zl), (x1, hi, z1), (x0, hi, z1), (x0, lo, zl)]
        poly(q[::-1] if d < 0 else q, 'timber_end')
        q = [(x1, lo, zl), (x1, hi, z1), (x1, hi, z1 + t), (x1, lo, zl + t)]
        poly(q if d < 0 else q[::-1], 'red_roof')
        q = [(x0, lo, zl), (x1, lo, zl), (x1, lo, zl + t), (x0, lo, zl + t)]
        poly(q if d < 0 else q[::-1], 'red_roof')


YM = (G0 + G1) / 2
roof_pair(YM, MID, EAVE, KNEE, BACK, GX + 0.5, 0.55, inner=HALF)
CX0, CT, APEX = 11.0, FL + 12.75, FL + 14.2                 # the cupola: its back, its eave and its ridge
CF = Side((GX + 0.05, YM - HALF), (GX + 0.05, YM + HALF))
shape(CF, HALF, 0, [(-HALF, KNEE - 0.1), (HALF, KNEE - 0.1), (HALF, CT), (0, APEX), (-HALF, CT)], 'white')
for k in range(12):
    s = 0.3 + (2 * HALF - 0.6) * k / 11
    face(CF, s - 0.03, s + 0.03, KNEE, CT + (APEX - CT) * (1 - abs(s - HALF) / HALF) - 0.02, 'rib', 0.02)
CS, CN, CB = Side((CX0, YM - HALF), (GX + 0.05, YM - HALF)), Side((GX + 0.05, YM + HALF), (CX0, YM + HALF)), Side((CX0, YM + HALF), (CX0, YM - HALF))
for e in (CS, CN):
    holed(e, KNEE - 0.3, CT, (), 'white')
    ribs(e, 0, e.L, KNEE, CT, 'rib', 0.6, 0.06, 0.02)
    for s in (e.L * 0.25, e.L * 0.5, e.L * 0.75):
        face(e, s - 0.22, s + 0.22, KNEE + 0.45, KNEE + 1.05, 'line', 0.03)
shape(CB, HALF, 0, [(-HALF, KNEE - 0.3), (HALF, KNEE - 0.3), (HALF, CT), (0, APEX), (-HALF, CT)], 'white')
roof_pair(YM, HALF, CT, APEX, CX0 - 0.3, GX + 0.6, 0.5)
beam(CF, -0.12, 2 * HALF + 0.12, KNEE - 0.12, KNEE + 0.2, 0.16)
beam(CF, HALF - 0.12, HALF + 0.12, KNEE + 0.2, APEX - 0.05, 0.12)
for d in (-1, 1):                                           # the two braces
    p = [(d * 0.1, KNEE + 0.2), (d * 0.42, KNEE + 0.2), (d * 2.35, CT + 0.28), (d * 2.1, CT + 0.42)]
    shape(CF, HALF, 0.1, p if d > 0 else p[::-1], 'timber')
barn_lamp(CF, HALF, CT - 0.05, 0.12)
gb = Side((BACK, G1), (BACK, G0))                           # the gable's back, over the arched roof
shape(gb, MID, 0, [(-MID, TOP - 1), (MID, TOP - 1), (MID, EAVE), (HALF, KNEE), (-HALF, KNEE), (-MID, EAVE)], 'white')
quad((BACK, YM - HALF, KNEE + 0.1), (GX, YM - HALF, KNEE + 0.1), (GX, YM + HALF, KNEE + 0.1), (BACK, YM + HALF, KNEE + 0.1), 'red_roof')

# ---- 3. the white wing and its terrace -------------------------------------------------------------------------
WB = [(2.4, 5.6), (6.35, 9.55)]
wl, wh = [(a, b, FL + 0.9, FL + 3.2) for a, b in WB], [(a, b, FL + 3.8, FL + 5.7) for a, b in WB]
DOOR = (0.6, 1.6, FL, FL + 2.15)
holed(WING, ZB, FL + 0.6, wl + [DOOR], 'block')
holed(WING, FL + 0.6, FL + 7.4, wl + wh + [DOOR], 'lap')
glass_doors(WING, *DOOR[:3], 2.15, wall_mat='lap')
for i, (a, b) in enumerate(WB):
    glazing(WING, *wl[i], 3, 2, wall_mat='timber', glass=['glass', 'glass_dark', 'glass'])
    glazing(WING, *wh[i], 3, 2, wall_mat='timber')
    for s in (a - 0.24, b):
        beam(WING, s, s + 0.24, FL + 0.6, FL + 5.8)
    beam(WING, a, b, FL + 3.2, FL + 3.8)
beam(WING, WB[0][0] - 0.5, WING.L, FL + 5.8, FL + 6.45, 0.16)
for s in (2.0, 5.97):
    box(WING, s - 0.08, s + 0.08, 0, 0.2, FL + 4.4, FL + 4.9, 'lamp_black', skip='K')
rafter_roof(WING, 0.02, WING.L + 0.0, -7.5, 1.45, LOW + 0.1, FL + 7.45, 8)

# ---- 4. the blue corner tower ----------------------------------------------------------------------------------------
TW = [(8.6, S + 0.02), (15.2, S + 0.02), (GX, S + 3.1), (GX, T0 - 1.3), (WX, T0), (8.6, T0)]
TT, BAND = FL + 9.3, FL + 7.9
for i, (a, b) in enumerate(zip(TW, TW[1:] + TW[:1])):
    e = Side(a, b)
    big = i in (0, 2)
    m, h = e.L / 2, min(2.2, e.L / 2 - 0.5)
    hole = [(m - h, m + h, FL + 4.3, FL + 7.0)] if big else []
    body = 'steel' if i in (0, 5) else 'blue'
    holed(e, ZB, FL + 0.5, (), 'block')
    holed(e, FL + 0.5, BAND, hole, body)
    holed(e, BAND, TT, (), 'steel')
    ribs(e, 0, e.L, BAND, TT, 'steel_rib', 0.45, 0.08, 0.02)
    if i < 5:
        box(e, -0.07, 0.07, -0.04, 0.05, FL + 0.5, BAND, 'pale', skip='BTK')     # the white strips down its corners
    if big:
        glazing(e, *hole[0], 4, 3, wall_mat='frame', glass=['glass', 'glass_dark', 'glass', 'glass'])
        box(e, m - h - 0.4, m + h + 0.4, 0, 1.3, FL + 7.45, FL + 7.6, 'cap', skip='K')     # its awning, on two struts
        for s in (m - h, m + h):
            q = [(*e.at(s - 0.04, 0.02), FL + 6.6), (*e.at(s + 0.04, 0.02), FL + 6.6), (*e.at(s + 0.04, 1.2), FL + 7.45), (*e.at(s - 0.04, 1.2), FL + 7.45)]
            poly(q, 'cap'); poly(q[::-1], 'cap')
box(Side(TW[2], TW[3]), 0.5, 0.75, 0, 0.18, FL + 2.7, FL + 3.1, 'light', skip='K')
parapet(TW, TT, TT - 0.8, 'cap', 'steel', w=0.25)

# ---- 5. the grey ribbed front with its three pictures ------------------------------------------------------------------
SHEDS, SH = [13.8, 25.3, 36.8], 2.9
LIN = FL + 3.45                                             # the white band over the lower front
win = [(3.4, 9.6, FL + 0.9, FL + 2.9)] + [(c - 2.3, c + 2.3 - (1.2 if i == 2 else 0), FL + 0.9, FL + 2.9) for i, c in enumerate(SHEDS)]
sd = (SHEDS[2] + 1.2, SHEDS[2] + 2.3, FL, FL + 2.9)
holed(LOWER, ZB, LIN, win + [sd], 'block')
ribs(LOWER, 0, 3.2, FL, LIN, 'line', 0.5, 0.03, 0.01)
for i, w in enumerate(win):
    glazing(LOWER, *w, 5 if i == 0 else 3, [0.7], glass=['glass_dark', 'glass'], wall_mat='block')
glazing(LOWER, sd[0], sd[1], FL + 2.15, FL + 2.9, 1, 1, wall_mat='block')
glass_doors(LOWER, sd[0], sd[1], FL, 2.15, wall_mat='block')
solid_door(LOWER, 43.0, 44.0, FL, 2.15, wall_mat='block')
quad((LX, G1, LIN), (LX, N, LIN), (UX, N, LIN), (UX, G1, LIN), 'pale')
face(UP_, 0, UP_.L, LIN, LIN + 0.35, 'pale', 0.05)
face(UP_, 0, UP_.L, LIN + 0.35, LIN + 0.36, 'pale', 0.05)
for c in SHEDS:
    for s in (c - SH, c + SH):
        box(UP_, s - 0.33, s + 0.33, -0.7, 0.1, ZB, LIN, 'pale', skip='BT')
box(UP_, UP_.L - 0.5, UP_.L, -1.1, 0.02, ZB, LIN, 'block', skip='BT')
s = 0.0
for c in SHEDS + [UP_.L + SH]:                              # the grey metal between the pictures
    holed(UP_, LIN + 0.35, TOP, (), 'steel', s, c - SH)
    ribs(UP_, s, c - SH, LIN + 0.35, TOP, 'steel_rib', 0.42, 0.1, 0.03)
    s = c + SH
box(UP_, 0, UP_.L, -0.3, 0.07, TOP - 0.12, TOP, 'cap', skip='B')
for i, c in enumerate(SHEDS):
    zb, zf = FL + 7.0, FL + 8.3
    wall_top = zb + (zf - zb) * 3.2 / 4.9
    box(UP_, c - SH, c + SH, -3.0, 0.1, LIN + 0.35, wall_top, 'lap', skip='BKT')
    rafter_roof(UP_, c - SH - 0.35, c + SH + 0.35, -3.2, 1.7, zb, zf, 7)
    p, q0, q1 = UP_.part(c - 1.75, c + 1.75, 0.16), LIN + 1.0, LIN + 3.1      # the picture in its dark frame
    box(UP_, c - 1.87, c + 1.87, 0.1, 0.15, q0 - 0.12, q1 + 0.12, 'frame', skip='K')
    face(p, 0, 3.5, q0, q1, 'sky')
    wave = lambda x, h, f, u: q0 + h + 0.22 * math.sin(f * x + u + i * 1.7)
    for h, f, u, mat, o in ((1.15, 1.5, 0.4, 'hill', 0.01), (0.7, 1.9, 2.2, 'wheat', 0.02)):
        for k in range(8):
            x0, x1 = 3.5 * k / 8, 3.5 * (k + 1) / 8
            quad((*p.at(x0, o), q0), (*p.at(x1, o), q0), (*p.at(x1, o), wave(x1, h, f, u)), (*p.at(x0, o), wave(x0, h, f, u)), mat)

# ---- 6. the old walls round the sides --------------------------------------------------------------------------------------
SW, WW, NN = Side((W, S), (8.6, S)), Side((W, N), (W, S)), Side((UX, N), (W, N))
dk = [(21.0, 24.0, FL - 0.4, FL + 2.6)]
holed(SW, ZB, FL + 3.4, dk + [(27.0, 28.0, FL - 0.4, FL + 1.75)], 'tan')
holed(SW, FL + 3.4, LOW + 0.4, (), 'steel')
ribs(SW, 0, SW.L, FL + 3.4, LOW + 0.4, 'steel_rib', 0.6, 0.1, 0.03)
roll_door(SW, *dk[0], wall_mat='tan')
solid_door(SW, 27.0, 28.0, FL - 0.4, 2.15, wall_mat='tan')
cut = N - V1
holed(WW, ZB, HIGH, (), 'tan', 0, cut)
holed(WW, ZB, LOW + 0.4, (), 'tan', cut, WW.L)
east_of = UX - SX
holed(NN, ZB, TOP, (), 'tan', 0, east_of)
holed(NN, ZB, HIGH, (), 'tan', east_of, NN.L)
for sd_, s0_, s1_, z in ((WW, 0, cut, HIGH), (WW, cut, WW.L, LOW + 0.4), (NN, 0, east_of, TOP), (NN, east_of, NN.L, HIGH), (SW, 0, SW.L, LOW + 0.4)):
    box(sd_, s0_, s1_, -0.3, 0.08, z - 0.22, z, 'pale', skip='B')
holed(Side((SX, V1), (SX, N)), TOP - 1, HIGH, (), 'tan')
holed(Side((W, V1), (SX, V1)), LOW - 0.5, HIGH, (), 'tan')

# ---- 7. the roofs: flat to the north and south, arched in the middle ----------------------------------------------------------
R1 = TOP - 0.7


def deck(x0, x1, y0, y1, z, mat='flat', n=4):
    """A flat roof in a few pieces, so the painted light can change across it."""
    for i in range(n):
        for j in range(n):
            xa, xb, ya, yb = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * j / n, y0 + (y1 - y0) * (j + 1) / n
            quad((xa, ya, z), (xb, ya, z), (xb, yb, z), (xa, yb, z), mat)


deck(SX, UX - 0.2, V1, N, R1)
deck(W, SX, V1, N, HIGH - 0.35, 'pale')
deck(W, 8.6, S, V0, LOW, 'pale')
deck(8.6, WX, T0, V0, LOW, 'pale', 1)
RISE, K = 3.1, 14
YV, HV = (V0 + V1) / 2, (V1 - V0) / 2
arc = [(YV - HV * math.cos(math.pi * k / K), LOW + RISE * math.sin(math.pi * k / K) ** 0.9) for k in range(K + 1)]
VE = UX - 0.3
for (y0, z0), (y1, z1) in zip(arc, arc[1:]):
    for xa, xb, mat in ((W, SX - 0.6, 'vault'), (SX - 0.6, 2.0, 'pale'), (2.0, VE, 'pale')):
        quad((xa, y0, z0), (xb, y0, z0), (xb, y1, z1), (xa, y1, z1), mat)
    quad((VE, y0, LOW - 1), (VE, y1, LOW - 1), (VE, y1, z1), (VE, y0, z0), 'pale')
    quad((W, y1, LOW - 1), (W, y0, LOW - 1), (W, y0, z0), (W, y1, z1), 'tan')
AX = Side((0, S), (0, N))                                   # along the building, south to north; out is east


def on_roof(x, y, w, d, h, z, mat='kit'):
    unit(AX, y - S, x, w, d, z, h, mat)


for x, y, w, d, h in ((-6, 51, 2.4, 2.4, 1.2), (1, 46, 2.0, 1.6, 0.9), (4.5, 40.5, 3.4, 2.2, 1.5), (-4, 37, 1.6, 2.4, 1.0), (3, 29.5, 1.4, 1.4, 0.7),
                      (-3.5, 23.5, 4.2, 2.4, 1.3), (8.5, 47, 1.2, 1.6, 0.8), (9, 34, 1.2, 1.4, 0.7), (6, 22, 1.6, 1.4, 0.8)):
    on_roof(x, y, w, d, h, R1)
for x, y, w, d, h in ((-19, 50, 1.8, 1.4, 0.8), (-17.5, 38, 3.6, 1.8, 1.0), (-14, 29, 1.4, 1.6, 0.8), (-19, 22, 1.4, 1.4, 0.7)):
    on_roof(x, y, w, d, h, HIGH - 0.35)
for x, y, w, d, h in ((-5.8, -26, 2.4, 2.6, 1.3), (-6, -33, 2.0, 3.4, 1.2), (-18.5, -30, 1.4, 2.0, 0.8), (6.5, -20, 1.4, 1.8, 0.9), (3.5, -31, 1.6, 1.6, 0.9)):
    on_roof(x, y, w, d, h, LOW)
for x0, x1, y0, y1 in ((-11.0, -9.9, -30.4, -16.5), (3.4, 4.5, -29.2, -16.5), (-9.9, 9.0, -30.4, -29.3)):     # the big ducts
    box(AX, y0 - S, y1 - S, x0, x1, LOW + 0.3, LOW + 1.1, 'duct')
tube((-2.7, -5.5), 0.45, LOW + 2.6, LOW + 4.0, 'kit')

# ---- 8. the walk along the front, down to the lot, and the railed terrace --------------------------------------------------------


def walk(x0, x1, y0, y1, level=False, n=6):
    """Concrete from the wall (x0) out to its curb (x1), sloping to the lot unless it is a level terrace."""
    edge = lambda y: FL if level else max(ground(x1, y), ground(x1 + 0.6, y)) + 0.15
    for k in range(n):
        a, b = y0 + (y1 - y0) * k / n, y0 + (y1 - y0) * (k + 1) / n
        ea, eb = edge(a), edge(b)
        quad((x0, a, FL), (x1 - 0.2, a, ea), (x1 - 0.2, b, eb), (x0, b, FL), 'slab')
        quad((x1 - 0.2, a, ea), (x1, a, ea), (x1, b, eb), (x1 - 0.2, b, eb), 'curb')
        quad((x1, a, -0.9), (x1, b, -0.9), (x1, b, eb), (x1, a, ea), 'curb')
    for y, d in ((y0, 1), (y1, -1)):
        q = [(x0, y, -0.9), (x1, y, -0.9), (x1, y, edge(y)), (x0, y, FL)]
        poly(q if d > 0 else q[::-1], 'curb')


EX = 21.3
walk(LX, 17.0, G1 + 0.0, N - 0.2, n=10)
walk(GX - 0.1, EX, G0, G1 + 1.0, n=6)
walk(WX - 0.1, EX, T0, G0, True, 3)
walk(GX - 0.1, EX, S + 3.1, T0, True, 3)
fence([(EX - 0.15, S + 3.3), (EX - 0.15, G0 - 0.1), (WX + 2.2, G0 - 0.1)], FL, 1.0, 'lamp_black', step=1.0)
fence([(GX, S + 3.3), (EX - 0.15, S + 3.3)], FL, 1.0, 'lamp_black', step=1.0)

finish('rosauers', MATS, __file__)
