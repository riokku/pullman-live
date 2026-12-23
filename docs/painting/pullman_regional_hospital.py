# Builds Pullman Regional Hospital for Pullman Live (decision 0214): its true shape, painted in the
# storybook style.
#
# It stands on Southeast Bishop Boulevard, on ground that drops a whole storey from its west side to its
# front, so the west blocks are two storeys high at the front and one at the back. The outline is
# OpenStreetMap's, the ground the lidar survey's, the roofs from the aerial view, and its look from the
# hospital's own photos of its front entrance and from the air (south-west side):
#   - the main entrance on the north: a deep flat canopy on two banded block columns, a glass visor on
#     fins along its edge, PULLMAN REGIONAL HOSPITAL in white letters, and a glass lobby under it;
#   - the low lobby range with its sloping metal roofs, the tall bay and the higher entrance hall;
#   - two storeys of cream walls, rust-red panels and green-tinted windows under pale grey metal roofs:
#     the west block with its flat-topped roof and loading docks, and the medical offices beside it with
#     a lantern, dormers and a porch on brick posts;
#   - the flat white roofs in the middle with the helicopter pad and its cross;
#   - the two-storey south block with its red band, and the red EMERGENCY canopy for ambulances;
#   - the one-storey patients' wings on the east with their hipped roofs and flat end pavilions.
#
# Estimates, not seen in any photo: the wings' north and east windows, and the south block's east side.
#
# usage: blender -b --python-exit-code 1 -P pullman_regional_hospital.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at 566,2042 --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_regional_hospital.glb
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bishop_kit import Kit, Side, centre_of  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]

K = Kit('pullman_regional_hospital', GROUND, (565.58, 2041.84), {
    'cream': ('trim', (0.97, 0.82, 0.57)),         # the painted walls
    'pale': ('trim', (0.96, 0.89, 0.73)),            # their bands, piers and caps
    'tan': ('trim', (0.62, 0.52, 0.36)),            # the roof boxes' ribbed panels
    'block': ('brick', (0.58, 0.36, 0.25)),        # the brown block along the walls' feet
    'block_pale': ('brick', (0.86, 0.62, 0.42)),    # the entrance columns' tan block
    'block_dark': ('stone', (0.6, 0.36, 0.24)),   # their rough bands
    'rust': ('trim', (0.42, 0.085, 0.05)),         # the panels under the windows
    'red': ('trim', (0.55, 0.075, 0.045)),         # the emergency canopy and the south block's band
    'concrete': ('stone', (0.5, 0.49, 0.46)),
    'metal': ('siding', (0.4, 0.45, 0.46)),        # the standing-seam roofs
    'cap': ('trim', (0.62, 0.66, 0.66)),           # their ridges
    'gutter': ('trim', (0.6, 0.6, 0.56)),
    'soffit': ('trim', (0.6, 0.55, 0.45)),
    'roof': ('flat_roof', (0.74, 0.73, 0.68)),     # the white membrane
    'pad': ('flat_roof', (0.3, 0.36, 0.42)),       # the helicopter pad
    'cross': ('trim', (0.72, 0.58, 0.42)),
    'white': ('trim', (1.0, 1.0, 0.98)),         # letters, lines, roll-up doors
    'unit': ('trim', (0.55, 0.57, 0.56)),          # roof units
    'dark': ('trim', (0.09, 0.09, 0.09)),
    'frame': ('trim', (0.05, 0.075, 0.07)),        # the dark green window frames
    'visor': ('trim', (0.42, 0.62, 0.68)),         # the entrance's glass visor
    'glass': ('glass', (0.08, 0.19, 0.18)),
    'glass_dark': ('glass', (0.035, 0.11, 0.1)),
    'sign': ('lamp', (1.0, 0.98, 0.92)),           # the names' letters, lit at night
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=214, seams=('metal',), high=11.0, low=0.85)
F = 2.4                # the front door's floor
UP = 6.3               # the floor above it, which meets the ground on the west side
EAVE = 10.0            # the two-storey roofs' eaves


def frame(o, t):
    """Points in a block's own directions: u along `t`, v to the right of it as the map is drawn (north up)."""
    L = math.hypot(*t)
    tx, tz = t[0] / L, t[1] / L
    return lambda u, v: (o[0] + tx * u - tz * v, o[1] + tz * u + tx * v)


def ring(f, u0, u1, v0, v1):
    return [f(u0, v0), f(u1, v0), f(u1, v1), f(u0, v1)]


def sides(r):
    c = centre_of(r)
    return [Side(K, p, q, c) for p, q in zip(r, r[1:] + r[:1])]


def clear(side, s, h):
    """Whether a window with its sill at h stands clear of the ground there."""
    return K.ground(*side.at(s)) < h - 0.45


def parapet(r, top, mat='pale', skip=(), h=0.35, out=0.12):
    """A flat roof's edge: a chunky cap round the top of the walls."""
    for i, s in enumerate(sides(r)):
        if i not in skip:
            s.band(top - h, top + 0.1, out, mat, -out, s.L + out, ends=False)
            s.quad(0, s.L, top - 0.4, top + 0.1, -0.3, mat)


def slab(r, tops, thick, fascia='pale', soffit='soffit', roof='roof'):
    """A flat or tilted roof plate with a height at each corner."""
    K.up([(*p, h) for p, h in zip(r, tops)], roof)
    K.down([(*p, h - thick) for p, h in zip(r, tops)], soffit)
    c = centre_of(r)
    for i in range(4):
        j = (i + 1) % 4
        m = ((r[i][0] + r[j][0]) / 2 - c[0], (r[i][1] + r[j][1]) / 2 - c[1], 0)
        K.poly([(*r[i], tops[i] - thick), (*r[j], tops[j] - thick), (*r[j], tops[j]), (*r[i], tops[i])], fascia, m)


def vent(x, z, h, r=0.35):
    K.box([(x - r, z - r), (x + r, z - r), (x + r, z + r), (x - r, z + r)], h, h + 0.8, 'unit')


# ---- 1. the west block: two storeys, a hipped metal roof with its top cut flat ----------------------
W = frame((475.4, 2019.7), (0.694, 0.719))          # u runs along the docks, south-east; v north-east... negative v is out over the lots
LA, LB = 51.7, 35.5
west = [W(0, 0), W(LA, 0), W(LA, -LB), W(0, -LB)]
dock, _, cafe, plaza = sides(west)
for s in (dock, _, cafe, plaza):
    s.wall(None, EAVE - 0.2, 'cream')
dock.foot(0.9, 0.12, 'block')
plaza.foot(0.9, 0.12, 'block')
cafe.foot(0.9, 0.12, 'block')
# the docks' side: green windows over red panels, in bays between pale piers
for s0, s1 in ((2.5, 8.0), (21.2, 26.4), (27.8, 31.4), (32.2, 35.6), (39.2, 42.6), (44.0, 47.4)):
    dock.quad(s0, s1, UP + 0.1, UP + 1.2, 0.05, 'rust')
    dock.window(s0, s1, UP + 1.35, UP + 3.05, cols=3)
for s in (1.6, 8.9, 20.4, 27.1, 31.8, 36.4, 43.3, 48.2):
    dock.quad(s - 0.3, s + 0.3, UP, EAVE - 0.3, 0.16, 'pale')
dock.band(UP - 0.35, UP, 0.18, 'pale', 14.0, LA, ends=False)
# the plaza side: big windows onto the lawn
for s0, s1 in ((3.0, 7.5), (26.5, 31.5)):
    if clear(plaza, (s0 + s1) / 2, UP + 0.9):
        plaza.window(s0, s1, UP + 0.9, UP + 2.9, cols=3)
for s0, s1 in ((12.0, 16.4), (18.2, 22.6)):
    plaza.window(s0, s1, UP + 0.3, UP + 3.1, cols=4, rows=2)
# the café side: a strip of windows high under the eaves, large ones below
for m in (33.5, 38.5, 43.5, 48.0):
    s = cafe.L - m
    cafe.window(s - 1.7, s + 1.7, EAVE - 1.6, EAVE - 0.75, cols=3)
# the roof: four slopes up to the flat top, with the two flat-lidded boxes cut into the plaza side
ov = 0.9
e = [W(-ov, ov), W(LA + ov, ov), W(LA + ov, -LB - ov), W(-ov, -LB - ov)]
t = [W(9.8, -10.0), W(38.0, -10.0), W(38.0, -24.2), W(9.8, -24.2)]
RISE = 3.2
for i in range(4):
    j = (i + 1) % 4
    K.up([(*e[i], EAVE), (*e[j], EAVE), (*t[j], EAVE + RISE), (*t[i], EAVE + RISE)], 'metal')
    K.ridge((*e[i], EAVE), (*t[i], EAVE + RISE), 'cap')
K.eaves(e, EAVE, 0.4, 'gutter', 'soffit')
TOP = EAVE + RISE + 1.0
K.box(t, EAVE + RISE - 0.5, TOP, 'tan', top='roof')
parapet(t, TOP)
for s0, s1 in ((17.5, 20.5), (21.2, 24.2)):          # the pale louvres low on the flat top's side
    sides(t)[0].quad(s0, s1, TOP - 0.95, TOP - 0.45, 0.04, 'white')
for v0, v1 in ((-17.2, -11.6), (-23.2, -17.8)):
    b = [W(-0.7, v0), W(9.7, v0), W(9.7, v1), W(-0.7, v1)]
    slab(b, (EAVE + 1.0, EAVE + 2.6, EAVE + 2.6, EAVE + 1.0), 0.35)
    K.box([W(0, v0 + 0.3), W(9.6, v0 + 0.3), W(9.6, v1 - 0.3), W(0, v1 - 0.3)], EAVE - 0.4, EAVE + 0.75, 'cream', top=False)
K.box([W(16, -16), W(18.4, -16), W(18.4, -18.2), W(16, -18.2)], TOP - 0.1, TOP + 0.8, 'unit', top='white')
for u, v in ((31, -13), (33, -15.5), (34.5, -21), (27, -19)):
    vent(*W(u, v), TOP - 0.1, 0.45)
# the docks: a long flat hood, the platform's canopy on two posts, roll-up doors and the ramp's wall
dock.band(5.7, 6.0, 2.2, 'tan', 22.5, 47.5)
plat = [W(27.5, 0.4), W(33.4, 0.4), W(33.4, 8.6), W(27.5, 8.6)]
slab(plat, (6.45, 6.45, 6.2, 6.2), 0.4)
for u in (28.1, 32.8):
    x, z = W(u, 8.0)
    K.box([(x - .16, z - .16), (x + .16, z - .16), (x + .16, z + .16), (x - .16, z + .16)], None, 5.8, 'white', top=False)
K.box([W(28, 0), W(33, 0), W(33, 6.8), W(28, 6.8)], None, 3.3, 'concrete')
for s0, s1 in ((34.2, 37.4), (39.6, 42.8), (28.6, 32.2)):
    dock.quad(s0 - 0.15, s1 + 0.15, F, F + 3.05, 0.04, 'dark')
    dock.quad(s0, s1, F + 0.05, F + 2.9, 0.08, 'white')
slab([W(16.0, 0.2), W(21.3, 0.2), W(21.3, 11.0), W(16.0, 11.0)], (6.1, 6.1, 5.9, 5.9), 0.3, fascia='concrete')
K.box([W(16.2, 0.2), W(21.1, 0.2), W(21.1, 10.8), W(16.2, 10.8)], None, 5.7, 'concrete', top=False)
# the arched red awning over the side door
door = K.ground(*dock.at(12.8))
dock.quad(11.8, 13.8, door, door + 2.5, 0.06, 'dark')
dock.band(door + 2.7, door + 3.15, 2.0, 'rust', 11.3, 14.3)

# ---- 2. the medical offices: a lantern, dormers and a porch ----------------------------------------------
T, R, B, L = (531.5, 1963.0), (554.8, 1985.5), (532.3, 2008.4), (508.8, 1986.2)
office = [T, R, B, L]
cc = centre_of(office)
walls = sides(office)          # north-east, south-east, south-west, north-west
for k, s in enumerate(walls):
    s.wall(None, EAVE - 0.2, 'cream')
    s.foot(1.0, 0.12, 'block')
    s.band(UP - 0.45, UP - 0.05, 0.22, 'pale', ends=False)
    if k == 2:
        continue
    n = 7 if k != 3 else 8
    w = (s.L - 1.6) / n
    for i in range(n):
        a, b = 0.8 + i * w + 0.35, 0.8 + (i + 1) * w - 0.35
        red = i % 3 == 1
        s.quad(a, b, UP + 0.05, UP + (1.5 if red else 1.1), 0.06, 'rust')
        s.window(a + 0.1, b - 0.1, UP + (1.75 if red else 1.3), UP + 3.15, cols=2)
        m = (a + b) / 2
        if clear(s, m, F + 1.1):
            for q in (m - 0.95, m + 0.95):
                s.window(q - 0.6, q + 0.6, F + 1.1, F + 2.9)
    for i in range(n + 1):
        q = 0.8 + i * w
        s.band(UP - 0.05, EAVE - 0.35, 0.3, 'pale', q - 0.28, q + 0.28, top=False, bottom=False)
bay = [(539.9, 1972.4), (542.2, 1970.1), (547.3, 1974.8), (545.0, 1977.4)]
K.box(bay, None, EAVE - 0.4, 'cream', top='metal')
sides(bay)[1].window(1.2, 5.6, UP + 0.6, UP + 2.9, cols=3, rows=2)
if clear(sides(bay)[1], 3.4, F + 0.8):
    sides(bay)[1].window(1.2, 5.6, F + 0.8, F + 2.8, cols=3)
# the pyramid roof with its lantern
ux, uz = (R[0] - T[0]) / 32.4, (R[1] - T[1]) / 32.4
vx, vz = (L[0] - T[0]) / 32.4, (L[1] - T[1]) / 32.4


def off(p, a, b):
    return (p[0] + ux * a + vx * b, p[1] + uz * a + vz * b)


eave = [off(T, -ov, -ov), off(R, ov, -ov), off(B, ov, ov), off(L, -ov, ov)]
PEAK = 4.9
K.pyramid(eave, EAVE, (cc, cc), PEAK, 'metal', 'cap', depth=0.4)
lantern = [off(cc, -2.4, -2.4), off(cc, 2.4, -2.4), off(cc, 2.4, 2.4), off(cc, -2.4, 2.4)]
K.box(lantern, EAVE + 3.7, EAVE + 5.1, 'cream', top=False)
for s in sides(lantern):
    s.window(0.5, s.L - 0.5, EAVE + 4.45, EAVE + 4.9, cols=4, trim=0.08)
lid = [off(cc, -3.0, -3.0), off(cc, 3.0, -3.0), off(cc, 3.0, 3.0), off(cc, -3.0, 3.0)]
K.pyramid(lid, EAVE + 5.1, (cc, cc), 1.3, 'metal', 'cap', depth=0.22)


def dormer(a, b, w=6.0, d=7.0):
    """A low hipped dormer at `d` metres in from the eave, facing along (a, b) in the offices' directions."""
    dist = 17.1 - d                                  # from the middle out to its front
    slope = PEAK / 17.1
    h = EAVE + slope * d
    px, pb = (0, 1) if a else (1, 0)
    at = lambda o, s: off(cc, a * o + px * s, b * o + pb * s)
    l, r = at(dist, -w / 2), at(dist, w / 2)
    hl = h + 0.75
    back = dist - 0.75 / slope                       # where its eave line meets the slope behind
    top_h = hl + 1.0
    f, g = at(dist - 1.8, 0), at(dist - 1.75 / slope, 0)
    fw = at(dist, 0)
    out = (fw[0] - cc[0], fw[1] - cc[1], 0)
    K.poly([(*l, h - 0.1), (*r, h - 0.1), (*r, hl), (*l, hl)], 'pale', out)
    K.up([(*l, hl), (*r, hl), (*f, top_h)], 'metal')
    for c in (-1, 1):
        q, m = at(dist, c * w / 2), at(back, c * w / 2)
        K.up([(*q, hl), (*f, top_h), (*g, top_h), (*m, hl)], 'metal')
        side = (at(0, c)[0] - cc[0], at(0, c)[1] - cc[1], 0)
        K.poly([(*q, h - 0.1), (*q, hl), (*m, hl)], 'pale', side)
        K.ridge((*q, hl), (*f, top_h), 'cap', 0.26)


dormer(1, 0)
dormer(0, -1)
dormer(0, 1, d=6.5)
dormer(-1, 0)
# the taller range on its south-west side: pale wall under a strip of windows
tall = [(513.2, 1990.3), (530.4, 2006.6), (525.9, 2010.4), (509.2, 1994.2)]
for i, s in enumerate(sides(tall)):
    s.wall(None, 11.5, 'cream')
    s.band(9.7, 9.95, 0.12, 'pale', ends=False)
    if i in (1, 2):
        s.window(0.5, s.L - 0.5, 10.1, 11.0, cols=max(2, round(s.L / 1.7)), trim=0.1)
end = sides(tall)[1]
for h in (F + 0.8, UP + 0.6):
    end.window(1.2, end.L - 1.2, h, h + 2.0, cols=2)
r = [off(p, a * 0.8, b * 0.8) for p, a, b in zip(tall, (-1, 1, 1, -1), (-1, -1, 1, 1))]
K.pyramid(r, 11.6, ((514.2, 1994.9), (525.2, 2005.7)), 1.5, 'metal', 'cap', depth=0.3)
# the porch on brick posts, by the turning circle
porch = [(504.4, 1989.9), (508.9, 1985.6), (513.7, 1990.4), (509.2, 1994.8)]
g = K.ground(507.5, 1990.5)
pc = centre_of(porch)
K.pyramid(porch, g + 3.3, (pc, pc), 1.3, 'metal', 'cap', depth=0.45)
for x, z in porch:
    x, z = x + (pc[0] - x) * 0.17, z + (pc[1] - z) * 0.17
    K.box([(x - .4, z - .4), (x + .4, z - .4), (x + .4, z + .4), (x - .4, z + .4)], None, g + 2.95, 'block', top=False)
K.ball(*pc, g + 2.6, 0.2, 'lamp', segs=5, rings=3)
# the link between the offices and the west block, under its own broad gable
link = [(507.2, 2001.2), (511.4, 1996.6), (525.9, 2010.4), (521.4, 2015.2)]
for i in (0, 2):
    sides(link)[i].wall(None, EAVE - 0.1, 'cream')
sides(link)[0].window(1.4, 4.9, UP + 0.1, UP + 2.6, cols=3, rows=2)
a, b = (518.0, 2003.0, 12.6), (509.6, 2011.4, 12.6)
K.up([a, b, (521.8, 2015.8, EAVE), (526.4, 2010.8, EAVE)], 'metal')
K.up([a, b, (506.6, 2001.4, EAVE), (511.0, 1996.2, EAVE)], 'metal')
K.ridge(a, b, 'cap')

# ---- 3. the flat white roofs in the middle, the docks' little garages and the helicopter pad ------------
MID = 7.6
G5 = frame((559.6, 2025.0), (0.995, 0.0995))         # the front range's directions: u east along it, v south
mid = [(529.0, 2024.5), G5(-20, 6.5), G5(51, 6.5), (616.5, 2050.5), (614.6, 2071.0), (590.0, 2070.0), (568.0, 2064.6),
       (535.5, 2062.0), (529.6, 2061.4), (525.1, 2066.3), (517.6, 2059.6), (513.3, 2064.6), (508.5, 2059.7), (511.3, 2056.9), (520.0, 2040.0)]
K.flat(mid, MID, 'roof')
yard = [Side(K, p, q, (528, 2050)) for p, q in zip(mid[7:13], mid[8:14])]
for s in yard:
    s.wall(None, MID + 0.1, 'cream')
    s.foot(0.7, 0.1, 'concrete')
    s.band(MID - 0.25, MID + 0.15, 0.12, 'pale', -0.1, s.L + 0.1, ends=False)
    s.quad(0, s.L, MID, MID + 0.15, -0.3, 'pale')
recess, _, bay2, _, bay1, _ = yard
for s, a, b in ((bay1, 1.6, 5.2), (bay2, 1.6, 5.8)):          # the roll-up doors
    g = K.ground(*s.at((a + b) / 2))
    s.quad(a - 0.15, b + 0.15, g, g + 3.15, 0.05, 'dark')
    s.quad(a, b, g + 0.05, g + 3.0, 0.09, 'white')
    for h in (0.8, 1.55, 2.3):
        s.quad(a, b, g + h, g + h + 0.06, 0.11, 'unit')
g = K.ground(*recess.at(3))
recess.quad(1.6, 4.0, g, g + 2.6, 0.05, 'unit')
recess.quad(2.78, 2.84, g, g + 2.6, 0.08, 'dark')
recess.window(4.5, 5.7, g + 0.9, g + 2.4)
# the pad: grey-blue, a pale line round it and the tan cross
pad = [(539.0, 2050.6), (552.7, 2051.3), (551.5, 2063.6), (537.9, 2062.3)]
PAD = MID + 0.9
K.box(pad, MID - 0.05, PAD, 'pale', top='pad')
fp = frame(pad[0], (pad[1][0] - pad[0][0], pad[1][1] - pad[0][1]))
for u0, u1, v0, v1 in ((0.7, 13.0, 0.7, 1.05), (0.7, 13.0, 10.75, 11.1), (0.7, 1.05, 1.05, 10.75), (12.65, 13.0, 1.05, 10.75)):
    K.up([(*q, PAD + 0.03) for q in ring(fp, u0, u1, v0, v1)], 'white')
for u0, u1, v0, v1 in ((5.35, 8.35, 2.0, 9.8), (2.95, 5.35, 4.4, 7.4), (8.35, 10.75, 4.4, 7.4)):
    K.up([(*q, PAD + 0.04) for q in ring(fp, u0, u1, v0, v1)], 'cross')
K.box([(552.4, 2055.4), (563.0, 2056.4), (562.8, 2059.0), (552.1, 2058.0)], MID, MID + 0.45, 'pale', top='pad')
for x, z in ((538.0, 2049.6), (553.6, 2050.2)):
    K.box([(x - .3, z - .3), (x + .3, z - .3), (x + .3, z + .3), (x - .3, z + .3)], MID, MID + 0.7, 'red')
# roof clutter, where the photos show it
K.box([(570.0, 2035.6), (572.2, 2035.8), (572.0, 2038.8), (569.8, 2038.6)], MID, MID + 1.7, 'unit', top='white')
K.box([(609.0, 2044.6), (611.8, 2044.8), (611.6, 2047.6), (608.8, 2047.4)], MID, MID + 1.5, 'unit', top='white')
K.box([(531.0, 2041.5), (533.2, 2040.4), (533.4, 2045.0), (531.2, 2044.4)], MID, MID + 1.0, 'cream', top='metal')
for x, z in ((541.5, 2042.0), (542.5, 2046.0), (556.0, 2045.5), (558.5, 2049.0), (561.0, 2046.0), (528.0, 2049.0), (524.0, 2056.0),
             (519.0, 2056.5), (514.0, 2059.5), (512.4, 2061.6), (578.0, 2039.0), (591.0, 2041.0), (606.5, 2042.5)):
    vent(x, z, MID)

# ---- 4. the main two-storey range: a long hipped roof ----------------------------------------------------
M = frame((563.9, 2042.6), (0.9925, 0.1222))
main = ring(M, 0.9, 51.7, 0.9, 21.2)
nm, em, sm, wm = sides(main)
EM = 10.7
for s in (nm, em, sm, wm):
    s.wall(5.0, EM - 0.2, 'cream')
sm.wall(None, 5.0, 'cream', 27.5, None)
for m in (5.0, 13.5, 22.0, 30.5, 39.0, 46.5):
    nm.window(m - 1.5, m + 1.5, 8.5, 9.8, cols=2)
wm.quad(6.0, 9.6, MID, EM - 0.4, 0.05, 'red')
wm.window(7.0, 8.6, 8.7, 10.0)
for m in (30.5, 35.0, 44.0):                          # its south side, where it looks over the wings
    s = sm.L - m if sm.a.x > sm.b.x else m
    sm.window(s - 1.3, s + 1.3, 8.4, 9.9, cols=2)
K.pyramid(ring(M, 0, 52.6, 0, 22.1), EM, (M(10.8, 11.05), M(41.0, 11.05)), 3.5, 'metal', 'cap', depth=0.4)
# the little cross gable, and the lift tower with its flat top in front of it
K.up([(*M(22.0, 15.0), 12.95), (*M(18.6, 22.1), EM + 0.05), (*M(22.0, 22.1), 12.95)], 'metal')
K.up([(*M(22.0, 15.0), 12.95), (*M(25.4, 22.1), EM + 0.05), (*M(22.0, 22.1), 12.95)], 'metal')
lift = ring(M, 16.4, 31.2, 20.0, 25.0)
K.box(lift, 6.0, 12.3, 'tan', top='roof')
parapet(lift, 12.3)
tower = ring(M, 25.4, 31.0, 20.4, 24.9)
for i in (1, 2):
    sides(tower)[i].wall(None, 10.0, 'cream')
sides(lift)[2].window(0.6, 4.6, 10.0, 11.2, cols=3, glass='white', frame='unit')
K.box(ring(M, 25.0, 27.0, 21.2, 23.0), 12.3, 13.2, 'unit', top='white')
K.box(ring(M, 21.6, 23.4, 21.2, 23.0), 12.3, 13.0, 'unit', top='white')

# ---- 5. the two-storey south block, with its red band ------------------------------------------------------
south = [(565.7, 2087.2), (587.0, 2090.0), (589.8, 2069.4), (568.4, 2066.6)]
ST = 10.5
s_s, s_e, _, s_w = sides(south)
for s in (s_s, s_e, s_w):
    s.wall(None, ST, 'cream')
    s.foot(2.0, 0.1, 'concrete')
K.flat(south, ST - 0.35, 'roof')
parapet(south, ST, 'red', skip=(2,), h=0.75, out=0.16)
for h in (3.5, 6.9):
    for i in range(4):
        s_s.window(4.7 + i * 3.05, 7.1 + i * 3.05, h, h + 1.75, cols=2, sill='pale')
    for i in range(4):
        s = 3.4 + i * 4.4
        s_e.window(s - 1.1, s + 1.1, h, h + 1.75, cols=2, sill='pale')
for f, h in ((0.1, 3.5), (0.1, 6.9), (0.46, 6.9), (0.64, 6.9), (0.8, 6.9)):
    s = s_w.L * (1 - f) if s_w.a.y < s_w.b.y else s_w.L * f
    s_w.window(s - 1.0, s + 1.0, h, h + 1.75, cols=2, sill='pale')
S5 = frame(south[3], (south[2][0] - south[3][0], south[2][1] - south[3][1]))
K.box(ring(S5, 6.2, 16.0, 9.0, 13.4), ST - 0.4, ST + 1.6, 'unit', top=None)
K.up([(*q, h) for q, h in zip(ring(S5, 5.9, 16.3, 8.7, 13.7), (ST + 2.1, ST + 2.1, ST + 1.7, ST + 1.7))], 'metal')
vent(*S5(5.0, 16.0), ST - 0.35, 0.45)

# ---- 6. the emergency department: one storey, and the ambulances' red canopy --------------------------
ER = 6.9
er = [(535.5, 2062.0), (533.6, 2082.9), (547.7, 2084.2), (555.9, 2082.4), (562.9, 2083.1), (563.2, 2078.8), (567.0, 2079.2), (568.4, 2066.6), (568.0, 2064.0)]
K.flat(er, ER, 'roof')
faces = [Side(K, p, q, (551, 2072)) for p, q in zip(er[:7], er[1:8])]
for s in faces:
    s.wall(None, ER + 0.15, 'cream')
    s.foot(0.9, 0.1, 'concrete')
    s.band(ER - 0.25, ER + 0.2, 0.12, 'pale', -0.1, s.L + 0.1, ends=False)
    s.quad(0, s.L, ER, ER + 0.2, -0.3, 'pale')
Side(K, er[0], er[8], (551, 2060)).wall(ER - 0.1, MID + 0.1, 'pale')
e_w, e_s, e_d, e_e = faces[:4]
for s in (15.2, 18.6):
    e_w.window(s, s + 1.6, F + 0.8, F + 2.6)
e_w.band(5.0, 5.35, 2.2, 'red', 1.0, 9.0)
e_s.window(0.7, 3.4, F + 0.6, F + 2.6, cols=2)
e_e.window(4.6, 6.4, F + 0.6, F + 2.6)
g = K.ground(*e_d.at(4))
e_d.window(1.2, 6.8, g + 0.05, g + 2.7, cols=4, glass='glass', trim=0.16)
can = [(546.4, 2083.4), (545.2, 2097.0), (554.6, 2098.0), (556.0, 2082.6)]
CT = 6.2
slab(can, (CT,) * 4, 0.95, fascia='red', soffit='pale')
K.up([(*q, CT + 0.02) for q in can], 'roof')
wall = [(546.3, 2095.2), (546.2, 2096.4), (553.9, 2097.2), (554.1, 2096.0)]
gw = K.ground(550, 2096)
K.box(wall, None, gw + 0.9, 'block_dark', top=False)
K.box(wall, gw + 0.9, gw + 2.3, 'block', top=False)
K.box(wall, gw + 2.3, CT - 0.9, 'cream', top=False)
cw, cs, ce, _ = sides(can)
cw.letters('EMERGENCY', cw.L / 2, CT - 0.78, 0.85, 0.05, 'sign', width=6.6)
ce.letters('EMERGENCY', ce.L / 2, CT - 0.78, 0.85, 0.05, 'sign', width=6.6)
for v in (2088.0, 2092.5):
    K.ball(550.8, v, CT - 1.1, 0.22, 'lamp', segs=5, rings=3, squash=0.6)

# ---- 7. the front: the low range with its sloping roofs, the tall bay, the entrance hall ------------------
LOW, HIGH = F + 3.5, F + 5.6
for u0, u1 in ((-20.0, 8.0), (23.0, 50.2)):
    r = ring(G5, u0, u1, 0, 6.6)
    front, e_, back, w_ = sides(r)
    front.wall(None, LOW - 0.1, 'cream')
    back.wall(MID - 0.2, HIGH + 0.05, 'tan')
    for u, o in ((u0, w_), (u1, e_)):
        s = Side(K, G5(u, 0), G5(u, 6.6), centre_of(r))
        s.wall(None, (LOW + 0.2, HIGH), 'cream')
    K.up([(*G5(u0, -0.9), LOW), (*G5(u1, -0.9), LOW), (*G5(u1, 6.9), HIGH + 0.15), (*G5(u0, 6.9), HIGH + 0.15)], 'metal')
    K.ridge((*G5(u0, 6.8), HIGH + 0.14), (*G5(u1, 6.8), HIGH + 0.14), 'cap')
    slot = Side(K, G5(u0, -0.9), G5(u1, -0.9), centre_of(r))
    slot.quad(0, slot.L, LOW - 0.4, LOW, 0.0, 'gutter')
    K.down([(*G5(u0, -0.9), LOW - 0.4), (*G5(u1, -0.9), LOW - 0.4), (*G5(u1, 0), LOW - 0.4), (*G5(u0, 0), LOW - 0.4)], 'soffit')
    # brown block with a paler course, between tall windows
    n = 5 if u0 > 0 else 3
    lo, hi = (3.0, front.L - 0.4) if u0 > 0 else (0.4, 11.6)
    w = (hi - lo) / n
    for i in range(n):
        a = lo + i * w
        front.wall(None, F + 2.85, 'block', a, a + w * 0.52, out=0.1)
        front.quad(a, a + w * 0.52, F + 1.5, F + 2.05, 0.13, 'block_pale')
        front.quad(a, a + w * 0.52, F + 2.85, F + 3.1, 0.13, 'pale')
        front.window(a + w * 0.52 + 0.25, a + w - 0.25, F + 0.55, F + 2.85, cols=2, rows=2)
# the tall bay, two storeys of glass between cream piers
b = ring(G5, -8.2, 0.0, -2.2, 5.6)
bn, _, bs, _ = sides(b)
for i, s in enumerate(sides(b)):
    s.wall(None, F + 5.9, 'cream')
slab(ring(G5, -9.0, 0.8, -3.2, 6.2), (F + 6.5, F + 6.5, F + 6.1, F + 6.1), 0.45, fascia='pale')
bn.window(1.4, bn.L - 1.4, F + 0.4, F + 5.2, cols=2, rows=4, glass='glass', bar=0.14, trim=0.18)
bn.quad(1.4, bn.L - 1.4, F + 3.6, F + 3.95, 0.13, 'frame')
bs.window(0.9, bs.L - 0.9, F + 5.05, F + 5.75, cols=5, trim=0.08)
# the entrance hall, higher than the rest, with windows looking back over the roofs
h = ring(G5, 7.4, 23.6, -1.0, 8.0)
hn, _, hs, _ = sides(h)
for s in sides(h):
    s.wall(None, F + 6.9, 'cream')
slab(ring(G5, 6.2, 24.8, -2.4, 9.2), (F + 7.9, F + 7.9, F + 7.1, F + 7.1), 0.5, fascia='pale')
hn.window(0.9, hn.L - 0.9, F + 5.3, F + 6.7, cols=6, trim=0.1)
hs.window(1.0, 5.4, F + 5.45, F + 6.45, cols=3, trim=0.1)
hs.window(8.2, 14.6, F + 5.45, F + 6.45, cols=5, trim=0.1)
hn.window(12.9, 15.6, F + 0.9, F + 2.8, cols=2, rows=2)
hn.window(0.6, 3.2, F + 0.9, F + 2.8, cols=2, rows=2)
# the glass lobby under the canopy, its doors in the middle
v = ring(G5, 11.4, 20.6, -4.2, -0.9)
vn, ve, _, vw = sides(v)
g = K.ground(*G5(16, -5))
VT = g + 3.3
for s in (ve, vw):
    s.wall(None, VT, 'frame')
    s.window(0.15, s.L - 0.15, g + 0.25, VT - 0.15, cols=2, rows=3, glass='glass', trim=0.0)
vn.wall(None, VT, 'frame')
vn.window(0.15, vn.L - 0.15, VT - 0.85, VT - 0.12, cols=6, glass='glass', trim=0.0)
for a, bb in ((0.15, 2.55), (vn.L - 2.55, vn.L - 0.15)):
    vn.window(a, bb, g + 0.25, VT - 1.0, cols=2, rows=2, glass='glass', trim=0.0)
vn.window(2.75, vn.L - 2.75, g + 0.05, VT - 1.0, cols=4, glass='glass', trim=0.0, bar=0.12)
K.up([(*q, VT) for q in v], 'roof')
# the canopy: a deep tilted plate on two banded block columns, its beam, letters and glass visor
c = ring(G5, 10.2, 25.8, -11.4, -0.6)
CN, CS = g + 6.05, g + 5.55
slab(c, (CN, CN, CS, CS), 0.75, fascia='gutter', soffit='soffit')
K.up([(*q, hh) for q, hh in zip(ring(G5, 16.8, 20.0, -7.0, -2.6), (CS + 0.36, CS + 0.36, CS + 0.15, CS + 0.15))], 'glass_dark')
cn = Side(K, c[0], c[1], centre_of(c))
for u in (12.6, 23.4):
    col = lambda du, dv: ring(G5, u - du, u + du, -9.0 - dv, -9.0 + dv)
    q = col(1.15, 0.6)
    K.box(q, None, g + 1.05, 'block_dark', top=False)
    K.box(q, g + 1.05, g + 1.75, 'block', top=False)
    K.box(q, g + 1.75, g + 2.5, 'block_pale', top=False)
    K.box(q, g + 2.5, g + 3.0, 'block_dark', top=False)
    K.box(q, g + 3.0, g + 3.55, 'block_pale', top=False)
    K.box(col(1.25, 0.7), g + 3.55, g + 3.85, 'pale', bottom=True)
    for du in (-1.3, 1.3):
        K.box(ring(G5, u + du - 0.22, u + du + 0.22, -9.3, -8.7), None, g + 3.4, 'block', top='pale')
K.box(ring(G5, 11.2, 24.8, -9.45, -8.55), g + 3.85, g + 4.45, 'soffit', bottom=True)
sign = Side(K, G5(10.2, -10.9), G5(25.8, -10.9), G5(18, 0))
sign.letters('PULLMAN REGIONAL HOSPITAL', sign.L / 2, g + 4.42, 0.92, 0.0, 'sign', back=True, width=12.6)
sign.band(g + 4.28, g + 4.4, 0.08, 'pale', 1.3, 14.3)
for s in (1.8, 5.8, 9.8, 13.8):
    sign.quad(s - 0.04, s + 0.04, g + 4.4, g + 5.1, -0.1, 'unit')
for i in range(11):
    s = 0.4 + i * (cn.L - 0.8) / 10
    K.bar((*cn.at(s, -0.7), CN + 0.12), (*cn.at(s, 1.25), CN + 0.62), 0.16, 0.22, 'gutter')
a, bb, cq, d = cn.at(0.1, 0.1), cn.at(cn.L - 0.1, 0.1), cn.at(cn.L - 0.1, 1.5), cn.at(0.1, 1.5)
vis = [(*a, CN + 0.37), (*bb, CN + 0.37), (*cq, CN + 0.72), (*d, CN + 0.72)]
K.up(vis, 'visor')
K.down(vis, 'visor')
for u in (12.6, 18.0, 23.4):
    for vv in (-10.4, -6.2):
        K.ball(*G5(u, vv), CS - 0.52 + (0.35 if vv < -8 else 0.2), 0.2, 'lamp', segs=5, rings=3, squash=0.5)
# the café's low curved front and its porch
curve = [(522.2, 2016.6), (524.6, 2012.4), (528.3, 2015.9), (533.8, 2018.9), (540.2, 2022.5), (540.4, 2030.0), (533.0, 2034.0)]
CV = F + 4.4
K.flat(curve, CV, 'roof')
for p, q in zip(curve[:4], curve[1:5]):
    s = Side(K, p, q, (531, 2027))
    s.wall(None, CV + 0.1, 'cream')
    s.band(CV - 0.3, CV + 0.15, 0.14, 'pale', -0.1, s.L + 0.1, ends=False)
    if s.L > 4.9:
        s.window(1.0, s.L - 1.0, F + 0.5, F + 2.7, cols=3, rows=2)
po = [(530.0, 2013.4), (537.6, 2017.6), (536.0, 2020.4), (528.4, 2016.2)]
K.up([(*q, hh) for q, hh in zip(po, (F + 2.9, F + 2.9, F + 3.5, F + 3.5))], 'metal')
K.down([(*q, hh - 0.2) for q, hh in zip(po, (F + 2.9, F + 2.9, F + 3.5, F + 3.5))], 'soffit')
s = Side(K, po[0], po[1], po[2])
s.quad(0, s.L, F + 2.65, F + 2.92, 0.0, 'gutter')
for x, z in (po[0], po[1]):
    x, z = x - 0.1, z + 0.5
    K.box([(x - .18, z - .18), (x + .18, z - .18), (x + .18, z + .18), (x - .18, z + .18)], None, F + 2.8, 'block', top=False)

# ---- 8. the patients' wings on the east ------------------------------------------------------------------
WE = F + 3.3


def ward(s, lo=0.0, hi=None, bay=4.9):
    """One wall of a wing: cream over brown block, wide green-framed windows with a rust panel beside each."""
    hi = s.L if hi is None else hi
    s.wall(None, WE - 0.2, 'cream', lo, hi)
    s.foot(0.95, 0.12, 'block', lo, hi)
    n = max(1, round((hi - lo) / bay))
    w = (hi - lo) / n
    for i in range(n):
        a = lo + i * w
        base = max(K.ground(*s.at(a + w * 0.3)), K.ground(*s.at(a + w * 0.7)), F - 0.5)
        s.quad(a + 0.35, a + 0.35 + w * 0.26, base + 0.95, WE - 0.45, 0.06, 'rust')
        s.window(a + 0.6 + w * 0.26, a + w - 0.4, base + 1.05, WE - 0.55, cols=3)


def pavilion(r, tops, fronts):
    """A wing's end: a flat white roof tilted up over cream corners, a rust panel and windows."""
    ss = sides(r)
    for i, s in enumerate(ss):
        s.wall(None, min(tops) - 0.3, 'cream')
        s.foot(0.9, 0.12, 'block')
    c = centre_of(r)
    slab([(q[0] + (0.7 if q[0] > c[0] else -0.7), q[1] + (0.7 if q[1] > c[1] else -0.7)) for q in r], tops, 0.4, fascia='pale')
    for i in fronts:
        s = ss[i]
        base = K.ground(*s.at(s.L / 2)) if K.ground(*s.at(s.L / 2)) > 0.5 else 1.0
        m = s.L / 2
        s.band(base + 0.9, min(tops) - 0.45, 0.25, 'rust', m - s.L * 0.17, m + s.L * 0.17)
        for a, b in ((0.7, m - s.L * 0.17 - 0.3), (m + s.L * 0.17 + 0.3, s.L - 0.7)):
            if b - a > 0.8:
                s.window(a, b, base + 1.2, min(tops) - 0.9, cols=2 if b - a > 2 else 1)


north = [(616.0, 2027.0), (656.7, 2025.4), (657.4, 2049.6), (616.0, 2050.9)]
n_n, n_e, n_s, _ = sides(north)
ward(n_n, 11.4)
ward(n_e, 0, 9.0)
ward(n_e, 15.2)
ward(n_s, 0, 30.7)
K.pyramid([(615.4, 2026.1), (657.5, 2024.4), (658.3, 2050.5), (615.8, 2051.8)], WE, ((623.0, 2038.8), (645.4, 2037.6)), 4.0, 'metal', 'cap')
hat = [(614.9, 2032.6), (630.4, 2032.2), (630.8, 2040.0), (615.2, 2040.6)]
K.box(hat, 5.5, 8.9, 'tan', top=False)
K.pyramid([(614.3, 2032.0), (631.1, 2031.5), (631.4, 2040.6), (614.6, 2041.3)], 9.0, ((619.0, 2036.6), (626.6, 2036.2)), 1.7, 'metal', 'cap', depth=0.3)
pavilion([(654.0, 2034.7), (660.2, 2034.7), (660.3, 2040.1), (654.0, 2040.2)], (6.3, 6.9, 6.9, 6.3), (1,))
entry = [(612.6, 2024.9), (627.4, 2024.6), (627.4, 2028.4), (612.6, 2029.4)]
en, ee, _, ew = sides(entry)
for s in (en, ee, ew):
    s.wall(None, 6.0, 'cream')
    s.foot(0.9, 0.12, 'block')
slab([(611.9, 2023.9), (628.2, 2023.6), (628.2, 2029.2), (611.9, 2030.2)], (6.6, 6.6, 6.2, 6.2), 0.4, fascia='pale')
g = K.ground(*en.at(3))
en.window(1.0, 5.6, g + 0.1, g + 2.6, cols=4, glass='glass')
en.band(g + 0.9, 5.6, 0.2, 'rust', 6.4, 9.4)
en.window(10.2, 13.8, g + 0.9, g + 2.8, cols=3)
# the roof that joins the wings, sloping east from the main range
K.up([(615.8, 2049.6, 8.7), (627.4, 2049.6, WE), (626.0, 2063.4, WE), (614.0, 2068.5, 8.7)], 'metal')
cj = Side(K, (626.7, 2050.8), (625.3, 2062.4), (615, 2056))
ward(cj, 0.3, cj.L - 0.3, 5.5)
se = [(612.5, 2061.5), (646.9, 2064.9), (644.7, 2081.3), (612.5, 2078.3)]
a_n, a_e, a_s, _ = sides(se)
ward(a_n, 13.2)
ward(a_e)
ward(a_s, 0, 21.2)
K.pyramid([(611.8, 2060.7), (647.8, 2064.2), (645.4, 2082.2), (611.6, 2079.0)], WE, ((618.0, 2070.0), (637.6, 2072.4)), 2.95, 'metal', 'cap')
pavilion([(643.6, 2068.8), (651.2, 2069.9), (650.5, 2077.2), (642.8, 2076.4)], (6.2, 6.8, 6.8, 6.2), (1,))
icu = [(600.2, 2070.2), (598.1, 2086.2), (622.5, 2088.7), (623.6, 2079.3), (624.0, 2071.5)]
for p, q in zip(icu[:3], icu[1:4]):
    ward(Side(K, p, q, (611, 2079)))
K.pyramid([(599.6, 2068.8), (597.3, 2087.0), (623.2, 2089.6), (624.8, 2071.2)], WE + 0.1, ((612.2, 2070.8), (610.6, 2078.6)), 3.7, 'metal', 'cap')
K.box([(616.5, 2071.8), (618.3, 2072.0), (618.1, 2073.4), (616.3, 2073.2)], WE + 2.0, WE + 3.3, 'unit', top='white')
pavilion([(603.9, 2087.0), (617.3, 2088.1), (616.4, 2097.0), (603.2, 2095.7)], (6.3, 6.3, 6.9, 6.9), (2, 1))

# ---- 9. round it: the yard's retaining wall, the oxygen tank and chillers, benches by the doors -----------
yw = Side(K, (490.6, 2037.6), (468.6, 2061.8), (500, 2060))
for i in range(6):
    s0, s1 = yw.L * i / 6, yw.L * (i + 1) / 6
    top = max(K.ground(*yw.at(s0, 0.6)), K.ground(*yw.at(s1, 0.6))) + 0.75
    K.box([yw.at(s0, 0.18), yw.at(s1, 0.18), yw.at(s1, -0.18), yw.at(s0, -0.18)], None, top, 'concrete')
g = K.ground(506, 2078)
K.box([(501.6, 2074.6), (507.6, 2074.4), (508.0, 2081.6), (502.0, 2081.8)], None, g + 2.7, 'unit')
for x, z in ((504.0, 2076.4), (505.8, 2076.3), (504.2, 2079.6), (506.0, 2079.5)):
    K.box([(x - .7, z - .7), (x + .7, z - .7), (x + .7, z + .7), (x - .7, z + .7)], g + 2.7, g + 3.0, 'dark')
g = K.ground(507, 2070)
K.box([(505.8, 2068.8), (508.2, 2068.8), (508.2, 2071.2), (505.8, 2071.2)], None, g + 0.4, 'concrete')
K.box([(506.2, 2069.0), (507.8, 2069.0), (508.2, 2070.0), (507.8, 2071.0), (506.2, 2071.0), (505.8, 2070.0)], g + 0.9, g + 4.2, 'white')
K.ball(507.0, 2070.0, g + 4.2, 1.2, 'white', squash=0.6)
for u in (28.5, 36.0):
    x = Side(K, G5(u - 1.1, -1.6), G5(u + 1.1, -1.6), G5(u, 5))
    g = K.ground(*x.at(1))
    x.band(g + 0.55, g + 0.7, 0.55, 'concrete')
    for q in (0.3, 1.9):
        x.band(g - 0.2, g + 0.55, 0.45, 'concrete', q - 0.12, q + 0.12, top=False, bottom=False)
    x.band(g + 0.7, g + 1.15, 0.12, 'concrete', bottom=False)

K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
