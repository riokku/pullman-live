# Builds the empty drugstore at 1630 South Grand Avenue for Pullman Live (decision 0216): the former
# Rite Aid in the Wheatland Shopping Center, built in 1986, matched to its letting agent's photographs
# from the air and aerial photos.
#
# From the photos:
#   - a tall cream box standing out in the middle of the front, a darker line near its top, over a wide
#     dark glass shop front set back in its shade;
#   - on each side a sloped roof of terracotta tiles over a white fascia and a covered walk, the walls
#     behind in red-brown brick, and a cream wing wall where the neighbours' roofs begin;
#   - a white flat roof with two big air units on curbs and several small ones;
#   - tan block on the back and sides, with the walled loading ramp behind.
# Estimated: every height, the shop front's bars and doors, and the back's doors. The store is empty and
# no photo shows a sign, so it has none.
#
# usage: blender -b --python-exit-code 1 -P former_rite_aid.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -247.67,1814.3 --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/former_rite_aid.glb
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint_kit import Ground, Kit, Side, arguments

GROUND, OUT_BLEND, OUT_GLB = arguments()
bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {
    'cream': ('trim', (0.74, 0.65, 0.47)),        # the stucco box and wing walls
    'line': ('trim', (0.34, 0.29, 0.2)),          # the darker line near its top
    'cap': ('trim', (0.55, 0.5, 0.4)),
    'tan': ('stone', (0.66, 0.54, 0.36), 0.5),    # block on the back and sides
    'brick': ('brick', (0.3, 0.105, 0.07)),
    'tile': ('slate', (0.42, 0.17, 0.095)),       # the terracotta tiles
    'fascia': ('trim', (0.78, 0.76, 0.71)),
    'soffit': ('trim', (0.5, 0.47, 0.42)),
    'roof': ('flat_roof', (0.82, 0.82, 0.8)),
    'kit': ('iron', (0.5, 0.5, 0.48)),
    'fan': ('trim', (0.1, 0.1, 0.1)),
    'frame': ('trim', (0.09, 0.085, 0.08)),       # the shop front's dark bars
    'bulk': ('trim', (0.16, 0.13, 0.11)),
    'silver': ('trim', (0.45, 0.45, 0.44)),
    'case': ('trim', (0.7, 0.7, 0.68)),           # the empty poster cases
    'rollup': ('trim', (0.55, 0.53, 0.48)),
    'seam': ('trim', (0.3, 0.29, 0.27)),
    'door': ('trim', (0.3, 0.25, 0.19)),
    'concrete': ('stone', (0.5, 0.47, 0.42)),
    'rail': ('trim', (0.5, 0.36, 0.03)),
    'strip': ('lamp', (1.0, 0.9, 0.7)),
    'glass': ('glass', (0.04, 0.1, 0.13)),
    'glass_dark': ('glass', (0.03, 0.07, 0.09)),
}

# The centre is turned about 6 degrees off the map: u runs back (east) from the front wall, v north.
K = Kit('former_rite_aid', MATS, Ground(GROUND), origin=(-23.6, -22.3), turn=-5.78, foot=-1.6, dark_share=0.7)
FL = 0.75                                     # the floor, level with the walk at the doors
W, D = 36.2, 50.2
ROOF, PARAPET = FL + 5.7, FL + 6.0
BOX0, BOX1, OUT = 16.4, 38.4, 6.0             # the box: from and to along the front (from its north end), how far out
WALK = 2.9                                    # the covered walk's depth
FRONT = Side((0, D), (0, 0))                  # seen from the lot, from north (left) to south

# ---- 1. the main walls and the white roof ----------------------------------------------------------------
for s0, s1 in ((0.0, BOX0), (BOX1, D)):
    K.wall(FRONT.at(s0), FRONT.at(s1), K.foot, FL + 3.4, 'brick')
    K.wall(FRONT.at(s0), FRONT.at(s1), FL + 3.4, PARAPET, 'cream')
SOUTH, EAST, NORTH = Side((0, 0), (W, 0)), Side((W, 0), (W, D)), Side((W, D), (0, D))
east_holes = [(41.0, 44.6, FL + 0.9, FL + 4.2), (37.4, 38.5, FL + 0.9, FL + 3.1), (12.0, 13.1, FL, FL + 2.2)]
K.wall(SOUTH.a, SOUTH.b, K.foot, PARAPET, 'tan')
K.wall(NORTH.a, NORTH.b, K.foot, PARAPET, 'tan')
K.holed(EAST, K.foot, PARAPET, east_holes, 'tan')
K.rollup(EAST, *east_holes[0], 'rollup', 'line', 'seam', lights=False)
for h in east_holes[1:]:
    K.on(EAST, *h, 'door', out=-0.1)
    K.reveal(EAST, *h, 0.1, 'line')
for s in (SOUTH, EAST, NORTH): K.panel(s, 0, s.L, PARAPET - 0.25, PARAPET + 0.08, 'cap', out=0.08, back=-0.25)
for v in (4.0, 20.0, 34.0): K.panel(EAST, v - 0.08, v + 0.08, FL - 0.2, PARAPET - 0.25, 'cap', out=0.12, skip='BT')   # drainpipes
K.flat([(-0.1, 0), (W, 0), (W, D), (-0.1, D)], ROOF, 'roof')
K.wall((-0.1, 0), (-0.1, D), ROOF - 0.1, PARAPET, 'cap')     # the front parapet, seen from behind

# ---- 2. the sloped tile roofs over the walk --------------------------------------------------------------
F0, F1 = FL + 3.0, FL + 3.55
for s0, s1 in ((0.0, BOX0), (BOX1, D)):
    a, b, A, B = FRONT.at(s0, WALK), FRONT.at(s1, WALK), FRONT.at(s0, 0.0), FRONT.at(s1, 0.0)
    K.panel(FRONT, s0, s1, F0, F1, 'fascia', out=WALK + 0.12, back=WALK - 0.2, skip='')
    K.quad((*a, F1), (*b, F1), (*B, PARAPET + 0.1), (*A, PARAPET + 0.1), 'tile')
    K.quad((*A, F0 + 0.25), (*B, F0 + 0.25), (*b, F0 + 0.25), (*a, F0 + 0.25), 'soffit')
    n = 4 if s1 - s0 > 14 else 3
    for k in range(1, 9):                     # the tiles' courses, as shadow lines
        t = k / 9
        o, z = WALK * (1 - t) + 0.015, F1 + (PARAPET + 0.1 - F1) * t + 0.02
        K.quad((*FRONT.at(s0, o), z), (*FRONT.at(s1, o), z), (*FRONT.at(s1, o - 0.05), z + 0.05), (*FRONT.at(s0, o - 0.05), z + 0.05), 'line')
    for k in range(n):                        # brick posts carrying it, and the walk's lights
        s = s0 + 0.35 + (s1 - s0 - 0.7) * k / (n - 1)
        if (s0 == 0.0 and k == n - 1) or (s0 > 0 and k == 0): continue   # the box's own side is there
        c = FRONT.at(s, WALK - 0.3)
        K.box(c.x - 0.28, c.x + 0.28, c.y - 0.28, c.y + 0.28, K.foot, F0 + 0.1, 'brick', skip='BT')
    for k in range(n - 1):
        s = s0 + (s1 - s0) * (k + 0.5) / (n - 1)
        p, q, r, t = FRONT.at(s - 0.6, 1.3), FRONT.at(s + 0.6, 1.3), FRONT.at(s + 0.6, 1.5), FRONT.at(s - 0.6, 1.5)
        K.quad((*p, F0 + 0.24), (*q, F0 + 0.24), (*r, F0 + 0.24), (*t, F0 + 0.24), 'strip')
for s in (0.0, D - 0.3):                      # the cream wing walls at each end
    a, b = FRONT.at(s, 0), FRONT.at(s + 0.3, 0)
    prof = [(0.0, F0 - 0.2), (WALK + 0.35, F0 - 0.2), (WALK + 0.35, F1 + 0.5), (0.3, PARAPET + 0.45), (0.0, PARAPET + 0.45)]
    L, R = [(*FRONT.at(s, o), z) for o, z in prof], [(*FRONT.at(s + 0.3, o), z) for o, z in prof]
    K.poly(list(reversed(L)), 'cream')
    K.poly(R, 'cream')
    for k in range(1, 4): K.quad(L[k], R[k], R[k + 1], L[k + 1], 'cream')
for s in (5.0, 44.2):                         # an empty poster case on each brick wall
    K.panel(FRONT, s, s + 1.3, FL + 0.9, FL + 2.5, 'silver', out=0.08)
    K.on(FRONT, s + 0.08, s + 1.22, FL + 0.98, FL + 2.42, 'case', out=0.1)
K.on(FRONT, 12.4, 13.4, FL, FL + 2.15, 'door', out=0.03)

# ---- 3. the box over the entrance, and the dark shop front under it ---------------------------------------
TOP, LOW, DEEP = FL + 7.1, FL + 3.05, 1.6
BF = Side((-OUT, D - BOX0), (-OUT, D - BOX1))
BN, BS = Side((0, D - BOX0), (-OUT, D - BOX0)), Side((-OUT, D - BOX1), (0, D - BOX1))
K.wall(BF.a, BF.b, LOW, TOP, 'cream')
for s in (BN, BS): K.wall(s.a, s.b, K.foot, TOP, 'cream')
for s in (BF, BN, BS):
    K.panel(s, 0, s.L, TOP - 0.95, TOP - 0.7, 'line', out=0.05, skip='LRB')
    K.panel(s, 0, s.L, TOP - 0.12, TOP + 0.1, 'cap', out=0.1, back=-0.3)
    K.panel(s, 0, s.L, LOW, LOW + 0.18, 'cap', out=0.05, skip='LR')
K.flat([(-OUT, D - BOX1), (0.1, D - BOX1), (0.1, D - BOX0), (-OUT, D - BOX0)], TOP - 0.35, 'roof')
K.wall((0.1, D - BOX1), (0.1, D - BOX0), ROOF, TOP, 'cream')  # its back, over the main roof
for a, b in ((0.0, 0.9), (BF.L - 0.9, BF.L)):                 # its corner piers
    K.wall(BF.at(a), BF.at(b), K.foot, LOW, 'cream')
IN = Side(BF.at(0, -DEEP), BF.at(BF.L, -DEEP))
for s, turned in ((0.9, False), (BF.L - 0.9, True)):
    p, q = BF.at(s), BF.at(s, -DEEP)
    K.wall(*((q, p) if turned else (p, q)), K.foot, LOW, 'cream')
K.quad((*IN.at(0.9), LOW), (*IN.at(IN.L - 0.9), LOW), (*BF.at(BF.L - 0.9), LOW), (*BF.at(0.9), LOW), 'soffit')
GLASS = [(0.9, 4.6), (4.9, 8.9), (13.2, 17.1), (17.4, BF.L - 0.9)]
K.holed(IN, K.foot, LOW, [(a, b, FL + 0.45, LOW - 0.1) for a, b in GLASS] + [(9.2, 12.9, FL, LOW - 0.1)], 'bulk')
for a, b in GLASS: K.glazing(IN, a, b, FL + 0.45, LOW - 0.1, 3, [], 'frame', reveal='frame', deep=0.1)
K.glazing(IN, 9.2, 12.9, FL, LOW - 0.1, [0.95, 1.85, 2.75], [FL + 2.2], 'silver', reveal='silver', deep=0.1, glass='glass')
for k in range(4):
    s = 2.6 + k * 5.6
    p, q, r, t = BF.at(s - 0.7, -0.7), BF.at(s + 0.7, -0.7), BF.at(s + 0.7, -0.95), BF.at(s - 0.7, -0.95)
    K.quad((*t, LOW - 0.02), (*r, LOW - 0.02), (*q, LOW - 0.02), (*p, LOW - 0.02), 'strip')

# ---- 4. the roof's units, placed from the aerial photo ------------------------------------------------------
turn = math.radians(5.78)


def on_roof(x, z):
    """A place on the map (x, z) in the building's own frame."""
    dx, dy = x + 247.67 + 23.6, 1814.3 - z + 22.3
    return dx * math.cos(turn) - dy * math.sin(turn), dx * math.sin(turn) + dy * math.cos(turn)


for x, z, a, b, h in ((-260.8, 1811.4, 2.1, 1.7, 1.6), (-242.0, 1813.0, 2.1, 1.7, 1.6), (-264.4, 1792.6, 1.2, 1.2, 1.1), (-260.4, 1790.6, 0.9, 0.9, 0.8),
                      (-241.8, 1796.6, 1.0, 1.1, 1.0), (-241.6, 1806.2, 1.0, 1.0, 0.9), (-251.0, 1799.6, 0.6, 0.6, 0.7), (-251.0, 1802.6, 0.5, 0.6, 0.7), (-251.4, 1813.8, 0.4, 0.4, 0.6)):
    u, v = on_roof(x, z)
    if h > 1.5: K.box(u - a - 0.7, u + a + 0.7, v - b - 0.7, v + b + 0.7, ROOF, ROOF + 0.3, 'cap')
    K.box(u - a, u + a, v - b, v + b, ROOF, ROOF + 0.3 + h, 'kit')
    if a > 0.9: K.box(u - a * 0.6, u + a * 0.6, v - b * 0.6, v + b * 0.6, ROOF + 0.3 + h, ROOF + 0.45 + h, 'fan')

# ---- 5. the loading platform and the walled ramp behind -----------------------------------------------------
K.box(W, W + 7.4, D - 7.0, D - 0.4, K.foot, FL + 0.9, 'concrete', skip='BW')
K.box(W + 7.0, W + 7.35, 14.5, D - 7.0, K.foot, FL + 0.9, 'concrete', skip='BN')
for z in (FL + 1.4, FL + 1.9): K.bar((W + 7.2, D - 0.6, z), (W + 7.2, 14.6, z), 0.08, 'rail')
for k in range(9):
    v = 14.7 + k * 4.35
    K.bar((W + 7.2, v, FL + 0.85), (W + 7.2, v, FL + 1.9), 0.08, 'rail')

K.finish(OUT_BLEND, OUT_GLB, os.path.abspath(__file__), high=6.0)
