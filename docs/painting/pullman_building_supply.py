# Builds Pullman Building Supply, 400 SE Fairmount Drive, for Pullman Live (decision 0216): the big
# metal store and its garden yard, matched to photographs of its front, sides, back and yard from its
# owners' listing (autumn 2024) and to the listing's floor plan.
#
# From the photos and the plan:
#   - the front: brown split-face block piers and foot, silver corrugated panels between them, a blue
#     band naming the departments, charcoal ribbed metal above, and strip lights under the band;
#   - the gabled entrance: silver panels behind blue timber-style trusses, PULLMAN BUILDING SUPPLY in
#     red, block piers with a dark alcove each side, and glass doors under a thin metal canopy;
#   - the smaller Rentals & Pro-Sales entrance under its own canopy, a roll-up door and two doors;
#   - pale grey ribbed sides with a blue stripe, four roll-up doors to the west, five drive-in bays and
#     two loading docks to the north, and the low metal roof, its ridge off centre, with its rows of smoke vents;
#   - the garden yard's open frame of white trusses (it has no cover), its fence and its stone wall.
# Estimated: all heights (scaled off the photos against the doors), the west side's door places, and
# the department names too small to read (FLOORING, PLUMBING, CABINETS, LUMBER).
#
# usage: blender -b --python-exit-code 1 -P pullman_building_supply.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -79.18,2043.44 --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_building_supply.glb
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint_kit import Ground, Kit, Side, arguments

GROUND, OUT_BLEND, OUT_GLB = arguments()
bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {
    'side': ('siding', (0.62, 0.6, 0.55), 'turn'),        # the pale ribbed metal of the sides
    'charcoal': ('siding', (0.095, 0.095, 0.11), 'turn'), # the dark ribbed metal along the front's top
    'silver': ('siding', (0.82, 0.82, 0.79)),             # the corrugated panels
    'block': ('stone', (0.25, 0.205, 0.16)),             # the brown split-face block
    'cap': ('trim', (0.5, 0.33, 0.22)),                   # the thin tan course on top of the foot
    'band': ('trim', (0.018, 0.095, 0.27)),               # the blue band and stripes
    'truss': ('trim', (0.025, 0.05, 0.36)),               # the gable's royal blue timbers
    'plate': ('trim', (0.6, 0.62, 0.66)),                 # their pale joint plates
    'navy': ('trim', (0.015, 0.04, 0.12)),                # the roof's edge
    'roof': ('siding', (0.52, 0.545, 0.56)),              # the metal roof, its seams running down the slope
    'rib': ('trim', (0.4, 0.425, 0.44)),                  # its standing seams
    'vent': ('trim', (0.78, 0.79, 0.78)),                 # the smoke vents
    'kit': ('iron', (0.5, 0.5, 0.48)),                    # the rooftop units
    'fan': ('trim', (0.1, 0.1, 0.1)),
    'frame': ('trim', (0.7, 0.71, 0.72)),                 # the doors' silver frames
    'frame_blue': ('trim', (0.025, 0.09, 0.3)),           # the side doors' blue frames
    'canopy': ('trim', (0.58, 0.59, 0.6)),
    'rollup': ('trim', (0.74, 0.74, 0.71)),
    'seam': ('trim', (0.4, 0.4, 0.4)),
    'door': ('trim', (0.36, 0.38, 0.4)),
    'void': ('trim', (0.05, 0.05, 0.06)),                 # the drive-in bays' dark inside
    'shade': ('trim', (0.2, 0.2, 0.21)),
    'rack': ('trim', (0.02, 0.05, 0.3)),                  # the blue lumber racks
    'lumber': ('wood', (0.6, 0.4, 0.2)),
    'dock': ('trim', (0.04, 0.04, 0.045)),
    'concrete': ('stone', (0.5, 0.47, 0.42)),
    'gabion': ('stone', (0.42, 0.4, 0.37)),               # the yard's wall of caged stone
    'white': ('trim', (0.8, 0.81, 0.8)),                  # the yard's white frame
    'fence': ('trim', (0.05, 0.05, 0.055)),
    'teal': ('trim', (0.02, 0.2, 0.25)),                  # the picture of paint pots
    'pot_r': ('trim', (0.55, 0.03, 0.03)),
    'pot_b': ('trim', (0.02, 0.1, 0.4)),
    'pot_w': ('trim', (0.75, 0.72, 0.62)),
    'patio': ('trim', (0.5, 0.2, 0.09)),                  # the picture of a patio
    'grill': ('trim', (0.2, 0.22, 0.24)),                 # the picture of a grill
    'glass': ('glass', (0.06, 0.16, 0.2)),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),
    'letters': ('lamp', (0.93, 0.94, 0.95)),
    'red': ('lamp', (0.72, 0.022, 0.028)),
    'strip': ('lamp', (1.0, 0.9, 0.7)),                   # the lights under the band and canopies
}

# The store is square, turned a little clockwise off the map: u runs along the front from its west
# corner, v back into the building.
K = Kit('pullman_building_supply', MATS, Ground(GROUND), origin=(-79.4, -29.4), turn=-2.34)
FL = 1.15                                     # the floor, level with the lot along the front
W, D = 92.8, 99.0                             # the main hall
MID = (104.5, 22.6, 42.1)                     # the garden shop beside it: its east side, front and back
NE = (115.4, 42.1, 70.8)                     # and the warehouse behind that
RIDGE_U, RIDGE = 61.4, FL + 9.5
EAVE_W, SLOPE_E = FL + 7.7, (1.8 / 61.4)


def roof_z(u):
    return RIDGE - abs(u - RIDGE_U) * SLOPE_E


def sloped(side, z0, holes=(), mat='side', lift=0.0):
    """A wall up to the roof, which rises and falls along it, round its openings."""
    top = min(roof_z(side.a.x), roof_z(side.b.x)) - 0.6
    K.holed(side, z0, top, holes, mat)
    ends = [side.a, side.b]
    if (side.a.x - RIDGE_U) * (side.b.x - RIDGE_U) < 0: ends.insert(1, side.a.lerp(side.b, (RIDGE_U - side.a.x) / (side.b.x - side.a.x)))
    for a, b in zip(ends, ends[1:]):
        za, zb = roof_z(a.x) + lift, roof_z(b.x) + lift
        K.wall(a, b, top, (za, zb), mat)
        s = Side(a, b)
        A, B = s.at(-0.2, 0.22), s.at(s.L + 0.2, 0.22)     # the roof's dark edge
        K.quad((*A, za - 0.28), (*B, zb - 0.28), (*B, zb + 0.1), (*A, za + 0.1), 'navy')
        K.quad((*a, za - 0.28), (*b, zb - 0.28), (*B, zb - 0.28), (*A, za - 0.28), 'navy')


def stripe(side, z=FL + 5.3, high=0.4):
    K.panel(side, 0, side.L, z, z + high, 'band', out=0.04, skip='LR')


# ---- 1. the front ----------------------------------------------------------------------------------
FOOT, BAND0, BAND1 = FL + 1.15, FL + 4.75, FL + 6.0
GABLE = (48.0, 75.0, 4.4)                     # the entrance block: from, to, how far it stands out
PIERS = [0.85, 10.6, 20.5, 30.4, 40.3, 83.4, 91.95]
FRONT_HOLES = [(12.6, 15.8, FL, FL + 3.2), (16.8, 17.9, FL, FL + 2.3), (28.0, 29.1, FL, FL + 2.3), (32.9, 37.7, FL, FL + 3.2)]
for u0, u1 in ((0.0, GABLE[0]), (GABLE[1], W)):
    side = Side((u0, 0), (u1, 0))
    holes = [(a - u0, b - u0, c, d) for a, b, c, d in FRONT_HOLES if u0 <= a < u1]
    K.holed(side, K.foot, FOOT, holes, 'block')
    K.holed(side, FOOT, BAND0, holes, 'silver')
    K.panel(side, 0, side.L, BAND0, BAND1, 'band', out=0.1, skip='LR')
    sloped(side, BAND1, mat='charcoal')
    # The tan course on the foot, and the strip light under the band, between the piers.
    stops = [u0] + [p for p in PIERS if u0 < p < u1] + [u1]
    for a, b in zip(stops, stops[1:]):
        if b - a < 2: continue
        cuts = [(a + 0.9, b - 0.9)]
        for h in FRONT_HOLES:
            cuts = [q for p0, p1 in cuts for q in ((p0, min(p1, h[0])), (max(p0, h[1]), p1)) if q[1] - q[0] > 0.1]
        for p, q in cuts: K.on(side, p - u0, q - u0, FOOT - 0.06, FOOT + 0.06, 'cap', out=0.04)
        K.on(side, a + 1.2 - u0, b - 1.2 - u0, BAND0 - 0.14, BAND0 - 0.02, 'strip', out=0.06)
FRONT = Side((0, 0), (W, 0))
for p in PIERS:
    K.panel(FRONT, p - 0.85, p + 0.85, K.foot, BAND0, 'block', out=0.35, skip='B')
    # a black barn lamp on each pier
    K.panel(FRONT, p - 0.28, p + 0.28, FL + 2.9, FL + 3.15, 'fan', out=0.85, back=0.35)
    K.on(FRONT, p - 0.18, p + 0.18, FL + 2.78, FL + 2.9, 'strip', out=0.62)
K.rollup(FRONT, 12.6, 15.8, FL, FL + 3.2, 'rollup', 'frame', 'seam')
K.glazing(FRONT, 16.8, 17.9, FL, FL + 2.3, 1, [FL + 1.05], glass='glass')
K.glazing(FRONT, 28.0, 29.1, FL, FL + 2.3, 1, [FL + 1.05], glass='glass')
K.glazing(FRONT, 32.9, 37.7, FL, FL + 3.2, [1.2, 2.4, 3.6], [FL + 1.05, FL + 2.35], glass='glass')
K.letters(FRONT, 35.3, -0.03, FL + 2.8, 'PRO SALES', 0.28, 'letters')


def canopy(side, s0, s1, z, out, rods):
    """A thin metal canopy hung on rods, with a light under it."""
    K.panel(side, s0, s1, z, z + 0.22, 'canopy', out=out)
    K.poly([(*side.at(s0 + 0.4, out * 0.5), z - 0.01), (*side.at(s1 - 0.4, out * 0.5), z - 0.01), (*side.at(s1 - 0.4, out * 0.62), z - 0.01), (*side.at(s0 + 0.4, out * 0.62), z - 0.01)], 'strip')
    for k in range(rods):
        s = s0 + (s1 - s0) * (k + 0.5) / rods
        K.bar((*side.at(s, out * 0.85), z + 0.22), (*side.at(s, 0.02), z + 1.15), 0.07, 'canopy')


canopy(FRONT, 27.1, 42.3, FL + 3.75, 1.5, 6)
for at, words in ((3.6, 'FLOORING'), (8.0, 'ELECTRICAL'), (13.6, 'KITCHEN & BATH'), (18.4, 'PLUMBING'), (23.6, 'CABINETS'),
                  (27.6, 'LUMBER'), (35.3, 'RENTALS & PRO-SALES'), (44.0, 'HARDWARE'), (77.4, 'TOOLS'), (82.0, 'HOUSEWARES'),
                  (87.0, 'CLOTHING'), (90.6, 'PAINT')):
    K.letters(FRONT, at, 0.13, (BAND0 + BAND1) / 2, words, 0.72 if len(words) > 15 else 0.52, 'letters')


def picture(s0, s1, mat):
    K.panel(FRONT, s0, s1, FL + 1.5, FL + 4.1, 'frame', out=0.06)
    K.on(FRONT, s0 + 0.08, s1 - 0.08, FL + 1.58, FL + 4.02, mat, out=0.08)


def pot(s, z, r, mat):
    """A paint pot seen from above, in the picture."""

    for rr, m, o in ((r, 'pot_w', 0.09), (r * 0.76, mat, 0.1)):
        K.poly([(*FRONT.at(s + rr * math.cos(k * math.pi / 4), o), z + rr * math.sin(k * math.pi / 4)) for k in range(8)], m)


picture(42.6, 46.0, 'teal')
for s, dz, r, m in ((44.0, 1.95, 0.6, 'pot_b'), (45.25, 2.0, 0.65, 'pot_r'), (44.5, 0.75, 0.55, 'pot_w')):
    pot(s, FL + 1.35 + dz * 0.95, r, m)
picture(76.6, 79.6, 'grill')
K.on(FRONT, 77.4, 78.8, FL + 2.1, FL + 2.9, 'void', out=0.09)
K.on(FRONT, 77.2, 79.0, FL + 2.9, FL + 3.1, 'pot_w', out=0.09)
picture(87.4, 90.4, 'patio')
K.on(FRONT, 87.7, 90.1, FL + 1.9, FL + 2.5, 'pot_w', out=0.09)
K.on(FRONT, 88.2, 89.6, FL + 2.9, FL + 3.5, 'pot_r', out=0.09)

# ---- 2. the gabled entrance ------------------------------------------------------------------------
G0, G1, GOUT = GABLE
GW = G1 - G0
GS = Side((G0, -GOUT), (G1, -GOUT))
CHORD, GEAVE, GPEAK = FL + 5.2, FL + 8.35, FL + 12.3
gable_z = lambda s: GEAVE + (GPEAK - GEAVE) * (1 - abs(s - GW / 2) / (GW / 2))
DOORS = (8.1, 19.1)
ALCOVES = [(1.7, 6.5), (20.7, 25.3)]
K.holed(GS, K.foot, FL + 3.55, [(a, b, K.foot, FL + 3.55) for a, b in ALCOVES] + [(*DOORS, FL, FL + 3.55)], 'block')
K.wall(GS.at(0), GS.at(GW), FL + 3.55, CHORD, 'charcoal')
for a, b in ALCOVES:                          # the dark alcoves beside the doors
    K.reveal(GS, a, b, FL, FL + 3.55, 1.6, 'block', sill='concrete')
    K.on(GS, a, b, FL, FL + 3.55, 'block', out=-1.6)
    K.on(GS, a, b, K.foot, FL, 'concrete', out=0.0)
for s in (0.8, 7.3, 19.9, 26.2):              # the block piers in front, up to the trusses
    K.panel(GS, s - 0.85, s + 0.85, K.foot, CHORD, 'block', out=0.4, skip='B')
    K.panel(GS, s - 0.28, s + 0.28, FL + 2.9, FL + 3.15, 'fan', out=0.9, back=0.4)
    K.on(GS, s - 0.18, s + 0.18, FL + 2.78, FL + 2.9, 'strip', out=0.66)
K.glazing(GS, *DOORS, FL, FL + 3.55, [1.35, 2.7, 4.05, 5.5, 6.95, 8.3, 9.65], [FL + 1.05, FL + 2.4], glass='glass', deep=0.2)
K.letters(GS, 9.7, 0.0, FL + 2.85, 'EXIT', 0.36, 'letters')
K.letters(GS, 17.4, 0.0, FL + 2.85, 'ENTER', 0.36, 'letters')
K.letters(GS, 13.6, 0.0, FL + 2.85, '400', 0.24, 'letters')
canopy(GS, 7.9, 19.3, FL + 3.75, 1.5, 5)
# the silver gable and its blue timbers
K.poly([(*GS.at(0), CHORD), (*GS.at(GW), CHORD), (*GS.at(GW), GEAVE), (*GS.at(GW / 2), GPEAK), (*GS.at(0), GEAVE)], 'silver')


def timber(a, b, w, out=0.16):
    """A flat blue timber on the gable, from a to b (metres along, height)."""
    dx, dz = b[0] - a[0], b[1] - a[1]
    long = (dx * dx + dz * dz) ** 0.5
    nx, nz = -dz / long * w / 2, dx / long * w / 2
    if nz < 0 or (nz == 0 and nx > 0): nx, nz = -nx, -nz
    low = [(a[0] - nx, a[1] - nz), (b[0] - nx, b[1] - nz)]
    high = [(b[0] + nx, b[1] + nz), (a[0] + nx, a[1] + nz)]
    pts = low + high
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
    if area < 0: pts.reverse()
    K.poly([(*GS.at(s, out), z) for s, z in pts], 'truss')
    for p, q in zip(pts, pts[1:] + pts[:1]):   # its edges, back to the panels
        if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** 0.5 > w * 1.2:
            K.quad((*GS.at(p[0]), p[1]), (*GS.at(q[0]), q[1]), (*GS.at(q[0], out), q[1]), (*GS.at(p[0], out), p[1]), 'truss')


V1, V2 = 7.3, GW - 7.3
timber((0, CHORD + 0.2), (GW, CHORD + 0.2), 0.42)
for s in (0.25, V1, V2, GW - 0.25): timber((s, CHORD + 0.4), (s, gable_z(s) - 0.35), 0.42)
for a, b in (((0.3, GEAVE - 0.4), (3.75, CHORD + 0.35)), ((V1 - 0.1, gable_z(V1) - 0.7), (3.75, CHORD + 0.35))):
    timber(a, b, 0.38, out=0.13)
    timber((GW - a[0], a[1]), (GW - b[0], b[1]), 0.38, out=0.13)
for m in (0, 1):
    a, b = (0.0, GW / 2) if m == 0 else (GW / 2, GW)
    timber((a, gable_z(a) - 0.25), (b, gable_z(b) - 0.25), 0.5, out=0.2)
for a, b in ((0.6, GW / 2 - 0.3), (GW / 2 + 0.3, GW - 0.6)):   # the strip of light under the roof's edge
    K.poly([(*GS.at(a, 0.24), gable_z(a) - 0.1), (*GS.at(b, 0.24), gable_z(b) - 0.1), (*GS.at(b, 0.24), gable_z(b) + 0.04), (*GS.at(a, 0.24), gable_z(a) + 0.04)], 'strip')
for s, z in ((V1, gable_z(V1) - 0.55), (V2, gable_z(V2) - 0.55), (3.75, CHORD + 0.35), (GW - 3.75, CHORD + 0.35), (0.3, CHORD + 0.3), (GW - 0.3, CHORD + 0.3), (V1, CHORD + 0.3), (V2, CHORD + 0.3)):
    K.on(GS, s - 0.42, s + 0.42, z - 0.16, z + 0.16, 'plate', out=0.23)
K.letters(GS, GW / 2, 0.24, FL + 8.55, 'PULLMAN', 1.25, 'red', width=7.4, chunky=0.25, round_=True)
K.letters(GS, GW / 2, 0.24, FL + 6.95, 'BUILDING SUPPLY', 0.92, 'red', width=9.1, chunky=0.25, round_=True)
# its sides, its roof and the gable behind
BACK = 3.6
for a, b in (((G0, 0.0), (G0, -GOUT)), ((G1, -GOUT), (G1, 0.0))):
    s = Side(a, b)
    K.wall(s.at(0), s.at(s.L), K.foot, FL + 3.55, 'block')
    K.wall(s.at(0), s.at(s.L), FL + 3.55, CHORD, 'charcoal')
    K.wall(s.at(0), s.at(s.L), CHORD, GEAVE, 'silver')
    K.panel(s, 0, s.L, CHORD, CHORD + 0.42, 'truss', out=0.12, skip='LR')
OVER, FWD = 1.6, 1.5
drop = (GPEAK - GEAVE) / (GW / 2) * OVER
mid = (G0 + G1) / 2
for u0, z0, flip in ((G0 - OVER, GEAVE - drop, False), (G1 + OVER, GEAVE - drop, True)):
    vf, vb = -GOUT - FWD, BACK
    top = [(u0, vf, z0 + 0.35), (mid, vf, GPEAK + 0.35), (mid, vb, GPEAK + 0.35), (u0, vb, z0 + 0.35)]
    under = [(x, y, z - 0.35) for x, y, z in top]
    if flip: top.reverse(); under.reverse()
    K.poly(top, 'roof'); K.poly(list(reversed(under)), 'navy')
    for v, turned in ((vf, flip), (vb, not flip)):      # the roof's thick blue front and back edges
        edge = [(u0, v, z0 - 0.05), (mid, v, GPEAK - 0.05), (mid, v, GPEAK + 0.4), (u0, v, z0 + 0.4)]
        K.poly(list(reversed(edge)) if turned else edge, 'band')
    e = Side((u0, vb), (u0, vf)) if not flip else Side((u0, vf), (u0, vb))
    K.wall(e.a, e.b, z0 - 0.05, z0 + 0.4, 'band')
for a, b in (((G0, BACK), (G0, 0.0)), ((G1, 0.0), (G1, BACK))): K.wall(a, b, FL + 7.5, GEAVE, 'charcoal')
K.poly([(G1, BACK, FL + 7.5), (G0, BACK, FL + 7.5), (G0, BACK, GEAVE), (mid, BACK, GPEAK), (G1, BACK, GEAVE)], 'charcoal')

# ---- 3. the walk along the front, its kerb and the concrete bollards --------------------------------
for u in (53.6, 55.9, 58.2, 60.5, 62.8, 65.1, 67.4): K.post(u, -6.4, 0.27, K.ground_at(u, -6.4) - 0.1, FL + 1.0, 'concrete')
for u in (28.0, 30.1, 32.2, 34.3, 36.4, 38.5): K.post(u, -2.3, 0.27, K.ground_at(u, -2.3) - 0.1, FL + 1.0, 'concrete')

# ---- 4. the west side: ribbed metal, a blue stripe, four roll-up doors and the lumber racks ----------
WEST = Side((0, D), (0, 0))
west_doors = [(D - b, D - a, FL, FL + 4.3) for a, b in ((7.6, 12.0), (17.6, 22.0), (29.4, 33.8), (36.6, 41.0))]
west_people = [(D - b, D - a, FL, FL + 2.3) for a, b in ((14.0, 15.1), (25.4, 26.5), (66.6, 67.7))]
sloped(WEST, K.foot, west_doors + west_people)
stripe(WEST)
for a, b, c, d in west_doors: K.rollup(WEST, a, b, c, d, 'rollup', 'frame_blue', 'seam')
for a, b, c, d in west_people:
    K.on(WEST, a, b, c, d, 'door', out=-0.1)
    K.reveal(WEST, a, b, c, d, 0.1, 'frame_blue')
for k in range(7):                            # the blue racks of lumber along the wall
    v = 46.0 + k * 2.6
    K.box(-0.45, -0.2, v - 0.1, v + 0.1, FL - 0.4, FL + 4.6, 'rack')
    if k < 6:
        for z, wide in ((FL + 0.5, 1.5), (FL + 1.9, 1.3), (FL + 3.3, 1.0)):
            if (k * 3 + int(z * 2)) % 4: K.box(-0.5 - wide, -0.45, v + 0.1, v + 2.5, z, z + 0.45, 'lumber', skip='')

# ---- 5. the back: five drive-in bays and the two loading docks --------------------------------------
NORTH = Side((W, D), (0, D))
BAYS = [(8.1, 17.2), (21.9, 31.0), (38.6, 47.8), (56.4, 65.5), (74.3, 83.4)]
bays = [(W - b, W - a, FL, FL + 5.4) for a, b in BAYS]
sloped(NORTH, K.foot, bays)
for i, (a, b, c, d) in enumerate(bays):
    K.reveal(NORTH, a, b, c, d, 3.0, 'shade', sill='concrete')
    K.on(NORTH, a, b, c, d, 'void', out=-3.0)
    if i in (1, 3):                           # stacked lumber in some of them
        for z in (0.0, 1.2, 2.4): K.panel(NORTH, a + 0.6, b - 0.6, c + z, c + z + 0.8, 'lumber', out=-1.4, back=-2.9, skip='B')
    K.panel(NORTH, (a + b) / 2 - 0.5, (a + b) / 2 + 0.5, FL + 6.0, FL + 7.0, 'rollup', out=0.06)
    K.letters(NORTH, (a + b) / 2, 0.08, FL + 6.5, str(i + 1), 0.6, 'seam')
    for s in (a, b): K.on(NORTH, s - 0.12, s + 0.12, c, d, 'seam', out=0.03)
EAST_N = Side((W, NE[2]), (W, D))
sloped(EAST_N, K.foot)
stripe(EAST_N)
DOCKS = Side((NE[0], NE[2]), (W, NE[2]))
L = DOCKS.L
dock_holes = [(L - 4.8, L - 1.9, FL, FL + 3.0), (L - 9.6, L - 6.7, FL, FL + 3.0), (L - 16.6, L - 12.6, FL, FL + 4.2)]
sloped(DOCKS, K.foot, dock_holes)
stripe(DOCKS)
for a, b, c, d in dock_holes[:2]:
    K.rollup(DOCKS, a, b, c, d, 'rollup', 'frame_blue', 'seam', deep=0.1)
    for p, q, z0, z1 in ((a - 0.6, a, c, d + 0.5), (b, b + 0.6, c, d + 0.5), (a, b, d, d + 0.5)): K.panel(DOCKS, p, q, z0, z1, 'dock', out=0.6)
    K.panel(DOCKS, a, b, c - 0.5, c - 0.1, 'dock', out=0.3)
K.on(DOCKS, *dock_holes[2], 'void', out=-2.0)
K.reveal(DOCKS, *dock_holes[2], 2.0, 'shade', sill='concrete')
K.box(MID[0] - 0.15, MID[0] + 0.15, NE[2], NE[2] + 21.0, K.foot, FL + 0.15, 'concrete')   # the ramp's wall and its rail
for z in (FL + 0.65, FL + 1.15): K.bar((MID[0], NE[2], z), (MID[0], NE[2] + 21.0, z), 0.08, 'band')
for k in range(8): K.bar((MID[0], NE[2] + 0.1 + k * 2.97, FL + 0.1), (MID[0], NE[2] + 0.1 + k * 2.97, FL + 1.15), 0.08, 'band')

# ---- 6. the east side: the warehouse, the garden shop and the hall's own wall by the yard ------------
sloped(Side((NE[0], NE[1]), (NE[0], NE[2])), K.foot)
stripe(Side((NE[0], NE[1]), (NE[0], NE[2])))
NES = Side((MID[0], NE[1]), (NE[0], NE[1]))
sloped(NES, K.foot, [(1.6, 5.8, FL, FL + 4.0), (0.3, 1.3, FL, FL + 2.3)])
stripe(NES)
K.rollup(NES, 1.6, 5.8, FL, FL + 4.0, 'rollup', 'frame_blue', 'seam')
K.on(NES, 0.3, 1.3, FL, FL + 2.3, 'door', out=-0.1)
MIDE = Side((MID[0], MID[1]), (MID[0], MID[2]))
sloped(MIDE, K.foot, [(5.2, 8.8, FL, FL + 3.6), (12.6, 13.7, FL, FL + 2.3)])
stripe(MIDE)
K.glazing(MIDE, 5.2, 8.8, FL, FL + 3.6, 3, [FL + 0.9, FL + 1.8, FL + 2.7], 'frame_blue', reveal='frame_blue')
K.on(MIDE, 12.6, 13.7, FL, FL + 2.3, 'door', out=-0.1)
MIDS = Side((W, MID[1]), (MID[0], MID[1]))
mid_holes = [(0.7, 3.5, FL, FL + 3.4), (4.2, 7.6, FL, FL + 3.4), (8.3, 11.1, FL, FL + 3.4)]
sloped(MIDS, K.foot, mid_holes)
stripe(MIDS)
for i, h in enumerate(mid_holes): K.glazing(MIDS, *h, 2 if i != 1 else 4, [FL + 1.1, FL + 2.3], 'frame_blue', reveal='frame_blue')
MAINE = Side((W, 0), (W, MID[1]))
sloped(MAINE, K.foot, [(17.6, 21.4, FL, FL + 3.4)])
stripe(MAINE)
K.glazing(MAINE, 17.6, 21.4, FL, FL + 3.4, 4, [FL + 0.9, FL + 1.8, FL + 2.7], 'frame_blue', reveal='frame_blue')

# ---- 7. the roof, its vents and units ---------------------------------------------------------------
high = lambda u, v: roof_z(u) + 0.1
NEAR = 8.0                                    # the strip along the front, apart so the gable's shade stays near it
K.flat([(-0.2, -0.2), (G0, -0.2), (RIDGE_U, -0.2), (RIDGE_U, NEAR), (-0.2, NEAR)], high, 'roof')
K.flat([(-0.2, NEAR), (RIDGE_U, NEAR), (RIDGE_U, D + 0.2), (-0.2, D + 0.2)], high, 'roof')
K.flat([(RIDGE_U, -0.2), (W + 0.2, -0.2), (W + 0.2, NEAR), (RIDGE_U, NEAR)], high, 'roof')
K.flat([(RIDGE_U, NEAR), (W + 0.2, NEAR), (W + 0.2, MID[1] - 0.2), (MID[0] + 0.2, MID[1] - 0.2), (MID[0] + 0.2, NE[1] - 0.2), (NE[0] + 0.2, NE[1] - 0.2),
        (NE[0] + 0.2, NE[2] + 0.2), (W + 0.2, NE[2] + 0.2), (W + 0.2, D + 0.2), (RIDGE_U, D + 0.2)], high, 'roof')
n = 44                                        # its seams, from the ridge down to each edge
for k in range(1, n):
    v = D * k / n
    east = NE[0] if NE[1] < v < NE[2] else MID[0] if MID[1] < v <= NE[1] else W
    for a, b in ((0.0, RIDGE_U), (RIDGE_U, east)):
        if v < 3.6: a, b = (a, G0 - 1.6) if a == 0 else (G1 + 1.6, b)
        K.quad((a, v - 0.13, roof_z(a) + 0.16), (b, v - 0.13, roof_z(b) + 0.16), (b, v + 0.13, roof_z(b) + 0.16), (a, v + 0.13, roof_z(a) + 0.16), 'rib')
plan = lambda px, py: ((px - 322) / 9.35, (992 - py) / 9.35)     # from places on the listing's floor plan
VENTS = [(x, y) for y in (109, 201, 294, 384) for x in (455, 708, 918, 1071)] + [(542, 487), (455, 487)] \
    + [(x, y) for y in (487, 614, 737) for x in (662, 802, 991, 1118)] + [(542, 614), (542, 737)] \
    + [(x, 869) for x in (662, 802, 991, 1118)] + [(1300, 386), (1300, 467), (1300, 547)]
for px, py in VENTS:
    u, v = plan(px, py)
    K.box(u - 1.25, u + 1.25, v - 0.7, v + 0.7, roof_z(u) - 0.1, roof_z(u) + 0.6, 'vent')
for u, v, a, b, h in ((45, 41.5, 1.9, 1.7, 1.7), (76.5, 41, 1.9, 1.7, 1.7), (44, 16.5, 1.9, 1.7, 1.7), (75.6, 15.4, 1.9, 1.7, 1.7),
                      (40, 5.4, 1.2, 0.9, 1.0), (56.6, 5.4, 1.2, 0.9, 1.0), (71.5, 5.4, 1.2, 0.9, 1.0), (98.5, 28.5, 1.1, 1.1, 1.0)):
    z = roof_z(u)
    K.box(u - a, u + a, v - b, v + b, z - 0.1, z + h, 'kit')
    K.box(u - a * 0.6, u + a * 0.6, v - b * 0.6, v + b * 0.6, z + h, z + h + 0.18, 'fan')

# ---- 8. the garden yard: the white frame, the fence and the wall of caged stone -----------------------
US, VS = (93.2, 97.2, 103.0, 108.7), [19.8 - 5.85 * k for k in range(8)]
LOW, HIGH = FL + 4.0, FL + 4.6
PEAK_U = 101.0
top_z = lambda u: HIGH + 1.0 * (1 - abs(u - PEAK_U) / 7.8)
for v in VS:
    for u in US: K.post(u, v, 0.09, K.ground_at(u, v) - 0.3, LOW, 'white', sides=3)
    K.bar((US[0], v, LOW), (US[-1], v, LOW), 0.14, 'white')
    K.bar((US[0], v, HIGH), (PEAK_U, v, top_z(PEAK_U)), 0.14, 'white')
    K.bar((PEAK_U, v, top_z(PEAK_U)), (US[-1], v, HIGH), 0.14, 'white')
    n = 10
    for k in range(n):
        a, b = US[0] + (US[-1] - US[0]) * k / n, US[0] + (US[-1] - US[0]) * (k + 1) / n
        lo, hi = (a, b) if k % 2 else (b, a)
        K.bar((lo, v, LOW), (hi, v, max(top_z(hi), HIGH)), 0.09, 'white')
for u in US:
    for z in (LOW, HIGH): K.bar((u, VS[0], z), (u, VS[-1], z), 0.12, 'white')


def fence(points, high, step, solid=False):
    """A dark metal fence following the ground: posts, two rails and upright pickets."""
    for a, b in zip(points, points[1:]):
        s = Side(a, b)
        n = max(1, round(s.L / 3.0))
        for k in range(n):
            p, q = s.at(s.L * k / n), s.at(s.L * (k + 1) / n)
            zp, zq = K.ground_at(*p), K.ground_at(*q)
            K.box(p.x - 0.06, p.x + 0.06, p.y - 0.06, p.y + 0.06, zp - 0.4, zp + high + 0.1, 'fence')
            for z in (0.15, high - 0.05): K.bar((*p, zp + z), (*q, zq + z), 0.08, 'fence')
            m = round((s.L / n) / step)
            for j in range(1, m):
                c = p.lerp(q, j / m)
                zc = zp + (zq - zp) * j / m
                d = s.t * 0.025
                K.both([(*(c - d), zc + 0.1), (*(c + d), zc + 0.1), (*(c + d), zc + high), (*(c - d), zc + high)], 'fence')


EASTLINE = 114.0
fence([(91.0, -0.3), (91.0, -40.4), (EASTLINE, -40.4)], 2.3, 0.36)
n = 11                                        # the stone wall holding back the hill, stepped with the ground above it
for k in range(n):
    v0, v1 = -39.0 + 83.0 * k / n, -39.0 + 83.0 * (k + 1) / n
    top = max(FL + 1.0, max(K.ground_at(EASTLINE + 1.6, v) for v in (v0, v1)) + 0.25)
    K.box(EASTLINE, EASTLINE + 1.1, v0, v1, K.foot, top, 'gabion', skip='BNS' if 0 < k < n - 1 else 'B')

for v0, v1 in ((-26.7, -25.2), (-34.6, -32.0), (-39.7, -38.3)):   # the low benches for plants at the yard's end
    K.box(99.0, 113.2, v0, v1, K.ground_at(106, v0) - 0.2, K.ground_at(106, v0) + 0.65, 'lumber', top='canopy')

K.finish(OUT_BLEND, OUT_GLB, os.path.abspath(__file__))
