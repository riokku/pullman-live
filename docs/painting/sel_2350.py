# Builds SEL's plant at 2350 NE Hopkins Court for Pullman Live (decision 0240): one tall storey in four
# joined blocks, to its true shape from its outline, the aerial views and the lidar ground.
#
# From aerial photos of it (a property listing's picture from the south-west and the company's of the campus):
#   - one tall storey of cream panels under a deep metal band: pale sky blue round the north blocks, a strong blue
#     round the south one; flat white roofs;
#   - three small windows high on the south wall over a planted strip, and the white roll door on the south
#     block's west side.
# From the aerial view: the rounded canopy over the west entrance, the door the street's walk leads to, the
# roof machines and skylights, the fenced yard with its stored stock, the curving wall round it, and the
# generator on its pad.
# Estimates: heights (from how far the roof leans in the aerial view), and the smaller doors.
#
# usage: python -I sel_2350.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "SEL 2350" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sel_2350.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(238, 231, 212)),
    'joint': ('trim', rgb(202, 190, 164)),
    'teal': ('siding', rgb(142, 188, 204)),
    'teal2': ('siding', rgb(112, 158, 176)),
    'blue': ('siding', rgb(44, 112, 154)),
    'blue2': ('siding', rgb(32, 84, 122)),
    'cap': ('trim', rgb(226, 228, 226)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(246, 247, 248)),
    'canopy': ('trim', rgb(206, 218, 220)),
    'under': ('trim', rgb(202, 202, 200)),
    'frame': ('iron', rgb(62, 66, 70)),
    'door': ('trim', rgb(172, 178, 176)),
    'dock': ('siding', rgb(238, 238, 234)),
    'kit': ('iron', rgb(176, 184, 190)),
    'line': ('iron', rgb(92, 96, 98)),
    'fence': ('iron', rgb(150, 156, 158)),
    'crate': ('wood', rgb(176, 138, 92)),
    'concrete': ('trim', rgb(196, 191, 180)),
    'sky': ('trim', rgb(200, 214, 220)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(78, 108, 124)),
    'glass_dark': ('glass', rgb(40, 54, 64)),
}
CX, CZ = 770.56, -2117.84
FOOT[0] = -0.4
FL = 0.4


def at(x, z):
    """A spot on the map, in the model's metres."""
    return Vector((x - CX, CZ - z))


def roof_at(x, z):
    """A spot on the roof as measured in the aerial view, which leans north-west."""
    return at(x + 1.9, z + 2.2)


def block(corners, top, band, dark, holes={}, skip=()):
    """One block: cream walls with panel joints under a deep metal band, and its roof. `holes` are by side."""
    pts = [Vector(c) for c in corners]
    low = top - 2.1
    for i in range(len(pts)):
        if i in skip: continue
        side, hs = Side(pts[i], pts[(i + 1) % len(pts)]), holes.get(i, [])
        holed(side, ZB, low, hs, 'wall', step=14)
        face(side, -0.1, side.L + 0.1, low, top - 0.25, band, 0.1)
        ribs(side, 0, side.L, low, top - 0.26, dark, step=2.4, w=0.06, out=0.115)
        quad((*side.at(0, 0), low), (*side.at(side.L, 0), low), (*side.at(side.L + 0.1, 0.1), low), (*side.at(-0.1, 0.1), low), dark)
        joints(side, FL, low, 6.0, skip=hs)
    rim(pts, top, top - 0.45, back=band, over=0.14, lip=0.26)


def side(a, b):
    return Side(Vector(a), Vector(b))


N, M, S, W = 7.6, 8.0, 7.7, 6.6            # the four blocks' heights
NW, NE = (-4.86, 51.66), (26.24, 51.46)
north = [(-4.86, 18.26), (26.2, 18.26), NE, NW]
door_n = 26.24 - at(787.0, 0).x             # along the north wall, from its east corner
entry = 51.66 - at(0, -2162.0).y            # along the north block's west wall, from its north corner
hN = [(door_n - 0.55, door_n + 0.55, FL, FL + 2.2)]
hW = [(entry - 1.9, entry + 1.9, FL, FL + 2.7)]
block(north, N, 'teal', 'teal2', {2: hN, 3: hW}, skip=(0,))
n_side, w_side = side(NE, NW), side(NW, (-4.86, 18.26))
solid_door(n_side, hN[0][0], hN[0][1], FL, 2.2)
glazing(w_side, *hW[0], 4, [2.3 / 2.7], depth=0.3)
glass_doors(w_side, entry - 0.95, entry + 0.95, FL, 2.25, pairs=1, depth=0.26, reveal=False)
for k in range(8):                         # the canopy's rounded front, bowed out over the doors
    a, b = (math.pi * k / 8, math.pi * (k + 1) / 8)
    p, q = [(entry - 3.0 * math.cos(t), 1.2 + 1.3 * math.sin(t)) for t in (a, b)]
    P, Q, C = w_side.at(*p), w_side.at(*q), w_side.at(entry, 0)
    face(Side(P, Q), 0, (Q - P).length, FL + 2.95, FL + 3.4, 'canopy')
    poly([(*C, FL + 3.4), (*P, FL + 3.4), (*Q, FL + 3.4)], 'canopy')
    poly([(*C, FL + 2.95), (*Q, FL + 2.95), (*P, FL + 2.95)], 'under')
for s in (-3.0, 3.0):
    r = side(w_side.at(entry + s, 0), w_side.at(entry + s, 1.2)) if s < 0 else side(w_side.at(entry + s, 1.2), w_side.at(entry + s, 0))
    face(r, 0, r.L, FL + 2.95, FL + 3.4, 'canopy')
    e = [(*w_side.at(entry, 0), FL + 3.4), (*w_side.at(entry + s, 0), FL + 3.4), (*w_side.at(entry + s, 1.2), FL + 3.4)]
    poly(e if s < 0 else e[::-1], 'canopy')
    e = [(x, y, FL + 2.95) for x, y, _ in e]
    poly(e[::-1] if s < 0 else e, 'under')

middle = [(-7.76, -12.84), (26.14, -12.84), (26.2, 18.26), (-7.76, 18.26)]
patio = 18.26 - at(0, -2127.5).y
block(middle, M, 'teal', 'teal2', {3: [(patio - 0.55, patio + 0.55, FL, FL + 2.2)], 1: [(26.0, 28.6, 1.75, 4.9)]})
solid_door(side((-7.76, 18.26), (-7.76, -12.84)), patio - 0.55, patio + 0.55, FL, 2.2)
roll_door(side((26.14, -12.84), (26.2, 18.26)), 26.0, 28.6, 1.75, 4.9)

wing = [(-23.16, -9.94), (-7.76, -9.94), (-7.76, 3.0), (-23.16, 3.06)]
hs = [(13.2, 14.3, FL, FL + 2.2)]
block(wing, W, 'teal', 'teal2', {0: hs}, skip=(1,))
solid_door(side(wing[0], wing[1]), *hs[0][:2], FL, 2.2)

south = [(-3.76, -37.14), (21.64, -37.24), (21.64, -12.84), (-3.76, -12.84)]
slots = [(s - 0.95, s + 0.95, 4.0, 4.9) for s in (at(772.4, 0).x + 3.76, at(781.2, 0).x + 3.76, at(787.4, 0).x + 3.76)]
roll = at(0, -2105.0).y - at(0, -2096.0).y
west = [(roll - 1.9, roll + 1.9, FL - 0.2, 4.5), (2.0, 3.1, FL - 0.2, FL + 2.0), (17.4, 18.5, FL - 0.2, FL + 2.0)]
yard_door = (10.0, 13.0, 0.75, 4.2)
block(south, S, 'blue', 'blue2', {0: slots, 1: [yard_door], 3: west}, skip=(2,))
s_side, e_side, sw = side(south[0], south[1]), side(south[1], south[2]), side(south[3], south[0])
for h in slots: window(s_side, *h, 3, 1, glass='glass_dark')
roll_door(sw, *west[0])
for h in west[1:]: solid_door(sw, h[0], h[1], h[2], 2.2)
roll_door(e_side, *yard_door)
for sd, spots, z in ((w_side, (entry - 2.6, entry + 2.6), 3.7), (s_side, (6.0, 20.0), 5.2), (sw, (roll - 3.0, roll + 3.0), 4.6), (n_side, (door_n,), 3.2)):
    for s in spots: lamp(sd, s, z)

# ---- the roofs -------------------------------------------------------------------------------------------------------
flat = Frame((0, 0), 0)


def roof_plant(x, z, top, w=1.5, d=2.4, h=1.1):
    p = roof_at(x, z)
    plant(flat, p.x, -p.y, w, d, top - 0.45, h)


for x, z in ((778.3, -2166.3), (780.2, -2162.0), (778.3, -2149.3), (780.2, -2145.1)): roof_plant(x, z, N)
roof_plant(791.6, -2156.2, N, 3.2, 1.8, 0.9)
for x, z in ((776.6, -2134.0), (774.8, -2125.7), (764.5, -2122.8), (780.5, -2122.5), (790.9, -2122.7)): roof_plant(x, z, M)
roof_plant(753.3, -2118.4, W, 2.0, 1.8, 1.0)
for x, z in ((772.8, -2095.8), (782.1, -2094.8)): roof_plant(x, z, S)
for spots, top in ((((764.4, -2135.0), (787.7, -2133.0), (768.0, -2122.7), (777.8, -2122.6), (787.7, -2122.3), (768.1, -2113.0), (777.7, -2112.8), (787.5, -2112.6)), M),
                   (((770.4, -2103.2), (778.7, -2103.1), (770.3, -2095.0), (778.7, -2095.0), (785.0, -2094.9), (770.3, -2087.0), (778.7, -2087.0), (784.9, -2086.7)), S),
                   (((775.1, -2161.1), (777.6, -2161.1)), N)):
    for x, z in spots:
        p = roof_at(x, z)
        skylight(flat, p.x, -p.y, top - 0.45, w=2.0, d=1.0)

# ---- the yard, the wall round it and the generator ---------------------------------------------------------------------
curve = [at(*p) for p in ((796.4, -2097.6), (799.6, -2091.6), (801.0, -2086.5), (801.3, -2080.6), (801.3, -2071.2))]
for a, b in zip(curve, curve[1:]):
    sd = Side(a, b)
    z = max(ground(*sd.at(s, 0.6)) for s in (0, sd.L)), min(ground(*sd.at(s, -0.6)) for s in (0, sd.L))
    box(sd, -0.05, sd.L + 0.05, -0.15, 0.15, min(z) - 0.6, max(z) + 0.35, 'concrete', skip='B')
gate = [at(792.2, -2080.6), at(801.1, -2080.6)]
fence(gate, ground(*gate[0]) + 0.05, 2.1, 'fence', step=0.5)
for x, z, w, d, h, mat in ((793.4, -2102.6, 1.4, 2.6, 1.6, 'crate'), (793.4, -2098.8, 1.4, 2.2, 1.1, 'cap2'), (795.6, -2101.6, 1.3, 3.4, 1.9, 'fence'),
                           (795.4, -2097.0, 1.2, 1.8, 1.2, 'crate'), (793.4, -2086.2, 1.3, 2.6, 1.3, 'cap2'), (799.0, -2088.4, 1.5, 2.6, 1.5, 'crate'), (799.6, -2084.0, 1.2, 1.6, 1.0, 'fence')):
    p = at(x, z)
    g = ground(p.x, p.y)
    box(Side(p + Vector((-w / 2, 0)), p + Vector((w / 2, 0))), 0, w, -d / 2, d / 2, g - 0.2, g + h, mat, skip='B')
for x, z, w, d, h in ((799.6, -2166.3, 1.9, 5.0, 2.3), (797.9, -2167.6, 0.9, 2.2, 1.6)):
    p = at(x, z)
    unit(flat.side((p.x, -p.y), (p.x + 1, -p.y)), 0, 0, w, d, ground(p.x, p.y), h)

finish('sel_2350', MATS, __file__, high=7.0, floor=FL)
