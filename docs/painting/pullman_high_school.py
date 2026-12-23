# Builds Pullman High School for Pullman Live from photos (decision 0215), painted in the storybook style.
#
# The school on Military Hill, rebuilt in 2014-2018 (NAC Architecture). Its plan follows
# OpenStreetMap's outline, the architect's published floor plan and the aerial view; its look comes
# from the architect's photos and two on Wikimedia Commons:
#   - three two-storey classroom wings of mixed buff brick on a concrete foot, bent like fingers to the
#     west, wide windows in pale frames, and pale metal roof rooms along their spines;
#   - at each wing's tip a "learning cube": a glass room held out over the path on a dark brick wall,
#     with a tall glazed landing behind it;
#   - the commons between them, all glass to the two courtyards under a white metal band, with the dark
#     brick library beside it;
#   - the south entrance: a glass lobby with four doors under a big sloping metal canopy, the outside
#     stairs up to the main floor, and the tall new gym with its leaning west edge and pale tall windows;
#   - the old gym's grey hipped roof, the theatre, the shops, and out by the drive the curved concrete
#     sign wall and the flagpole.
# Heights are worked out from the photos (against the doors) and from the aerial view's lean. The
# north and east sides aren't in any photo found: their windows are estimates.
#
# usage: blender -b --python-exit-code 1 -P pullman_high_school.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs --at -671.9,-1850.2 --grid 5 --margin 45
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/pullman_high_school.glb
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
from school_parts import School, Side

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
MATS = {  # key: (tile, colour, linear)
    'brick': ('brick', (0.74, 0.535, 0.31)),        # the mixed buff brick
    'brick_deep': ('brick', (0.56, 0.37, 0.195)),   # its darker courses
    'brick_pale': ('brick', (0.84, 0.64, 0.4)),     # its paler courses
    'dark': ('brick', (0.075, 0.07, 0.075)),         # the charcoal brick
    'concrete': ('trim', (0.56, 0.53, 0.47)),
    'white': ('trim', (0.74, 0.75, 0.75)),           # white metal panels
    'metal': ('siding', (0.6, 0.62, 0.63)),          # the roof rooms' cladding
    'silver': ('trim', (0.5, 0.54, 0.58)),           # the canopy and the copings
    'soffit': ('trim', (0.42, 0.38, 0.32)),
    'frame': ('trim', (0.62, 0.66, 0.67)),           # window frames
    'roof': ('flat_roof', (0.68, 0.69, 0.68)),       # white roofs
    'roof_grey': ('flat_roof', (0.33, 0.33, 0.34)),  # the old gym and the entrance canopy
    'blue': ('trim', (0.03, 0.13, 0.4)),             # the sign's letters
    'glass': ('glass', (0.075, 0.2, 0.22)),
    'glass_pale': ('glass', (0.5, 0.56, 0.55)),      # the gym's milky panels
    'glass_dark': ('glass', (0.045, 0.11, 0.13)),
    'door': ('glass', (0.03, 0.07, 0.09)),
    'flag_red': ('trim', (0.4, 0.03, 0.04)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}
S = School('pullman_high_school', GROUND, MATS, 215)
F1, F2 = 3.6, 7.8                     # the main floor and the upper floor
ROOF, PARAPET = 11.9, 12.4            # the wings' roofs
FOOT = 3.4                            # the concrete foot's top
BUFF = ('brick_deep', 'brick_deep', 'brick_pale')


def wide(side, m, w, z0, z1, lights=4):
    """The wide classroom window: tall panes with one low bar, as in the photos. None where the ground covers it."""
    if S.highest(side, m - w / 2, m + w / 2) > z0 - 0.35:
        return None
    S.window(side, m - w / 2, m + w / 2, z0, z1, lights, rows=(z0 + (z1 - z0) * 0.27,) if lights > 1 else ())
    return (m - w / 2, m + w / 2, z0, z1)


def brick_wall(side, upper=(), lower=(), below=(), count=9, foot=FOOT, top=PARAPET, coping=True):
    """A classroom wall: buff brick on its concrete foot, with windows (middle as a share of the wall, width) on each floor."""
    S.wall(side, top, 'brick', base='concrete', base_top=foot)
    boxes = []
    for row, z0, z1 in ((upper, F2 + 0.8, F2 + 2.9), (lower, F1 + 0.8, F1 + 2.8), (below, 1.2, 3.0)):
        for share, w in row:
            boxes.append(wide(side, share * side.L, w, z0, z1, 5 if w > 4.8 else 4 if w > 3.4 else 2 if w > 1.5 else 1))
    S.courses(side, foot, top - 0.4, BUFF, count=count, clear=[b for b in boxes if b])
    if coping:
        S.coping(side, top, 'silver', inside=ROOF)


def curtain(side, s0, s1, z0, z1, step=1.9, rows=(), braces=False, glass='glass', out=0.05):
    """A wall of glass: panes between upright bars, level bars, and the thin crossed braces that show through."""
    n = max(1, round((s1 - s0) / step))
    S.panel(side, s0, s1, z0, z1, out - 0.03, 'frame')
    zs = [z0, *rows, z1]
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n + 0.06, s0 + (s1 - s0) * (k + 1) / n - 0.06
        for lo, hi in zip(zs, zs[1:]):
            S.panel(side, a, b, lo + 0.06, hi - 0.06, out, S.lit(glass))
        if braces and k % 2 == 0 and k + 1 < n:
            lo, hi, e = zs[-2], z1, s0 + (s1 - s0) * (k + 2) / n
            for p, q in ((a, e), (e, a)):
                P, Q = side.at(p, out + 0.03), side.at(q, out + 0.03)
                S.poly([(*P, lo), (*side.at(p + 0.09, out + 0.03), lo), (*side.at(q + 0.09, out + 0.03), hi), (*Q, hi)] if p < q
                       else [(*side.at(p - 0.09, out + 0.03), lo), (*P, lo), (*Q, hi), (*side.at(q - 0.09, out + 0.03), hi)], 'frame')


def cube(tip, s0, s1):
    """The learning cube on a wing's tip: the glazed landing, the dark brick wall, and the glass room held out over the path."""
    top = PARAPET - 0.5
    link = 3.0
    for face in (Side(tip.at(s0), tip.at(s0, link)), Side(tip.at(s1, link), tip.at(s1))):
        S.wall(face, F1 - 0.2, 'concrete')
        curtain(face, 0.1, link - 0.1, F1 - 0.2, top - 0.9, 1.4, rows=(F1 + 1.6, F2 - 0.4, F2 + 1.6))
        S.panel(face, 0, link, top - 0.9, top, 0.05, 'white')
    pier = Side(tip.at(s0 - 0.25, link + 0.7), tip.at(s1 + 0.25, link + 0.7))
    S.wall(pier, top, 'dark')
    for e in (Side(tip.at(s0 - 0.25, link), pier.a), Side(pier.b, tip.at(s1 + 0.25, link))):
        S.wall(e, top, 'dark')
    m = pier.L / 2      # the door out to the path, under the room
    g = S.highest(pier, m - 1, m + 1)
    if g + 2.6 < F2 - 1:
        S.door(pier, m - 1, m + 1, g, g + 2.4)
    o0, o1, z0 = link + 0.7, link + 5.2, F2 - 0.9
    room = Side(tip.at(s0 - 0.25), tip.at(s1 + 0.25))
    S.slab(room, 0, room.L, o0, o1, z0, z0 + 0.85, 'white', under='soffit', skip='TK')
    S.slab(room, 0, room.L, o0, o1, top - 0.75, top, 'white', skip='TUK')
    for face in (Side(room.at(0, o0), room.at(0, o1)), Side(room.at(0, o1), room.at(room.L, o1)), Side(room.at(room.L, o1), room.at(room.L, o0))):
        curtain(face, 0, face.L, z0 + 0.85, top - 0.75, 1.45, rows=(F2 + 1.2,), out=0.0)
    a, b, c, d = room.at(0, o1), room.at(room.L, o1), room.at(room.L), room.at(0)
    S.poly([(*a, top), (*b, top), (*c, top), (*d, top)], 'roof')
    lamp = room.at(room.L / 2, (o0 + o1) / 2)
    S.box(lamp.x - 0.2, lamp.x + 0.2, lamp.y - 0.2, lamp.y + 0.2, z0 - 0.06, z0, 'lamp', skip='T')
    S.poly([(lamp.x - 0.2, lamp.y + 0.2, z0 - 0.06), (lamp.x + 0.2, lamp.y + 0.2, z0 - 0.06),
            (lamp.x + 0.2, lamp.y - 0.2, z0 - 0.06), (lamp.x - 0.2, lamp.y - 0.2, z0 - 0.06)], 'lamp')


def spine(line, w, z1):
    """The pale metal roof room that bends along a wing's middle."""
    pts = [Vector(p) for p in line]
    left, right = [], []
    for i, p in enumerate(pts):
        d = ((pts[min(i + 1, len(pts) - 1)] - p).normalized() + (p - pts[max(i - 1, 0)]).normalized()).normalized()
        n = Vector((d.y, -d.x)) * w / 2
        right.append(p + n)
        left.append(p - n)
    ring = right + left[::-1]
    for i, p in enumerate(ring):
        side = Side(p, ring[(i + 1) % len(ring)])
        S.panel(side, 0, side.L, ROOF, z1, 0, 'metal')
        S.panel(side, 0, side.L, z1 - 0.3, z1, 0.05, 'silver')
    for i in range(len(pts) - 1):
        S.poly([(*q, z1) for q in (right[i], right[i + 1], left[i + 1], left[i])], 'roof')


# ---- 1. the south wing (offices and classrooms) ---------------------------------------------------------
A, B, C, D, E, F = (-29.9, -56), (-12, -74.6), (1.8, -62.8), (18.6, -61.6), (10.2, -40), (-8.1, -40.6)
brick_wall(Side(B, C), upper=((0.25, 4.6), (0.72, 4.4)), lower=((0.17, 2.0), (0.38, 2.0), (0.6, 1.2), (0.74, 1.2), (0.9, 1.9)))
brick_wall(Side(C, D), upper=((0.26, 4.6), (0.73, 4.6)), lower=((0.13, 1.9), (0.33, 1.9), (0.62, 2.0), (0.79, 1.2), (0.93, 1.2)))
brick_wall(Side(E, F), upper=((0.22, 4.4), (0.6, 4.4), (0.87, 2.2)), lower=((0.22, 3.4), (0.6, 3.4)), below=((0.4, 3.0),))
brick_wall(Side(F, A), upper=((0.33, 5.2), (0.74, 5.2)), lower=((0.33, 5.2), (0.74, 5.2)))
tip = Side(A, B)
brick_wall(tip, count=3)
cube(tip, 13.0, 22.8)
S.flat([A, B, C, D, (14, -40), E, F], ROOF, 'roof')
spine([(-18.8, -61), (-2.1, -48.7), (14.6, -47.6)], 6.5, ROOF + 1.7)

# ---- 2. the middle wing (classrooms and the library) -----------------------------------------------------
A, A2, W1 = (-49.0, -15.4), (-32.3, -2.6), (-23.4, -2.0)
B, C, D = (-34.6, -38.1), (-19.4, -25.2), (9.7, -23.9)
brick_wall(Side(B, C), upper=((0.27, 5.0), (0.73, 5.0)), lower=((0.27, 5.0), (0.73, 5.0)), below=((0.27, 4.4), (0.73, 4.4)))
brick_wall(Side(C, D), upper=((0.16, 5.0), (0.42, 1.2), (0.5, 1.2), (0.72, 5.0), (0.92, 1.4)), lower=((0.16, 5.0), (0.42, 1.2), (0.5, 1.2), (0.72, 5.0)),
           below=((0.16, 3.4), (0.34, 3.4), (0.72, 3.4)), count=14)
brick_wall(Side(A2, A), upper=((0.3, 4.6), (0.72, 5.2)), lower=((0.3, 4.6), (0.72, 5.2)))
tip = Side(A, B)
brick_wall(tip, count=3)
cube(tip, 5.0, 15.0)
# The white glazed bay on the bend, two storeys of glass between white bands.
bay = Side((-28.4, -2.35), (-32.9, -3.0))
S.wall(bay, PARAPET, 'white', out=0.7)
for z0, z1 in ((F1 + 0.1, F1 + 3.3), (F2 + 0.2, F2 + 3.1)):
    S.window(bay, 0.5, bay.L - 0.3, z0, z1, 2, rows=(z0 + 0.8,), out=0.7)
for e in (Side(bay.at(0), bay.at(0, 0.7)), Side(bay.at(bay.L, 0.7), bay.at(bay.L))):
    S.wall(e, PARAPET, 'white')
S.poly([(*bay.at(0, 0.7), PARAPET), (*bay.at(bay.L, 0.7), PARAPET), (*bay.at(bay.L + 0.3, -0.6), PARAPET), (*bay.at(-0.3, -0.6), PARAPET)], 'white')
link = Side(W1, (-28.4, -2.35))
S.wall(link, PARAPET, 'white')
S.window(link, 0.6, link.L - 0.8, F2 + 0.2, F2 + 3.0, 2)
S.coping(link, PARAPET, 'silver', inside=ROOF)
# The library: charcoal brick, a tall corner of glass, and a low white bay with the reading room's windows.
L1, L2 = (-23.9, 6.2), (2.2, 8.0)
north, west = Side(L2, L1), Side(L1, W1)
for side in (north, west):
    S.wall(side, PARAPET, 'dark', base='concrete', base_top=FOOT)
    S.coping(side, PARAPET, 'silver', inside=ROOF)
curtain(west, 0.2, 2.2, F1 + 0.2, F2 + 1.6, 1.0, rows=(F2 - 0.3,))
S.slab(west, 2.6, west.L, 0, 1.4, FOOT - 1.6, F1 + 3.9, 'white', skip='U')
S.window(west, 3.0, west.L - 0.5, F1 + 0.2, F1 + 3.1, 4, rows=(F1 + 1.0,), out=1.4)
for m in (0.2, 0.5, 0.8):
    s = m * north.L
    curtain(north, s - 2.6, s + 2.6, F1 + 0.8, F2 + 2.6, 1.3, rows=(F1 + 2.8, F2 + 0.6))
S.flat([L1, W1, A2, A, B, C, D, (8.5, -10), L2], ROOF, 'roof')
spine([(-38.3, -23.5), (-27.8, -15), (4.6, -12.5)], 7.0, ROOF + 1.7)

# ---- 3. the north wing (science and classrooms) ----------------------------------------------------------
A, B, C, D = (-88.7, 21.8), (-68.0, 4.8), (-37.4, 28.2), (1.2, 30.2)
E, F = (-5.9, 56.0), (-49.5, 53.5)
hill = F2 - 0.5     # this wing's foot is concrete right up to the upper floor's sills
brick_wall(Side(B, C), upper=((0.13, 4.8), (0.37, 4.8), (0.62, 4.8), (0.87, 4.8)), foot=hill - 0.4, count=8)
brick_wall(Side(C, D), upper=((0.13, 4.8), (0.36, 4.8), (0.74, 9.5)), lower=((0.6, 3.4), (0.76, 3.4)), foot=hill - 0.4, count=8)
brick_wall(Side(E, F), upper=tuple((k / 6 + 1 / 12, 4.8) for k in range(6)), foot=hill + 0.3, count=8)
brick_wall(Side(F, A), upper=tuple((k / 6 + 1 / 12, 4.8) for k in range(6)), foot=hill + 0.3, count=8)
tip = Side(A, B)
brick_wall(tip, foot=hill - 0.4, count=3)
cube(tip, 14.6, 24.6)
S.flat([A, B, C, D, E, F], ROOF, 'roof')
spine([(-73.3, 14.5), (-45.3, 37.5), (0.0, 41.5)], 6.5, ROOF + 1.7)

# ---- 4. the commons, all glass to the two courtyards -----------------------------------------------------
for a, b, z0 in (((1.2, 30.2), (2.2, 8.0), F1 + 0.1), ((9.7, -23.9), (10.2, -40.0), 2.2)):
    side = Side(a, b)
    S.wall(side, PARAPET, 'white', base='concrete', base_top=z0)
    curtain(side, 0.2, side.L - 0.2, z0, F2 + 1.9, 1.85, rows=(F1 + 1.6, F1 + 3.4), braces=True)
    for z in (F2 + 2.9, F2 + 3.7):
        S.panel(side, 0, side.L, z, z + 0.06, 0.02, 'silver')
    S.coping(side, PARAPET, 'silver', inside=ROOF)
    m = side.L * 0.55
    g = max(z0 - 0.05, S.highest(side, m - 1, m + 1))
    S.slab(side, m - 1.5, m + 1.5, 0, 0.5, g, g + 3.0, 'white', skip='U')
    S.panel(side, m - 1.15, m + 1.15, g + 0.05, g + 2.6, 0.52, 'frame')
    S.panel(side, m - 1.0, m - 0.05, g + 0.25, g + 2.45, 0.54, 'door')
    S.panel(side, m + 0.05, m + 1.0, g + 0.25, g + 2.45, 0.54, 'door')
S.flat([(1.2, 30.2), (2.2, 8), (8.5, -10), (9.7, -23.9), (10.2, -40), (13, -40), (17.5, -61.0), (30.2, -60.2), (27, -5), (19, 3), (16.5, 35), (10.5, 58), (-5.9, 56)], ROOF, 'roof')
# Its east side steps down to the old gym and the low roofs round it.
for a, b in (((30.2, -60.2), (27, -5)), ((27, -5), (19, 3))):
    side = Side(a, b)
    S.wall(side, PARAPET, 'white')
    S.coping(side, PARAPET, 'silver', inside=ROOF)


# ---- 5. the big rooms on the east side -------------------------------------------------------------------
def block(ring, roof, mat='brick', cap='silver', foot=0.0, strata=5, open_sides=(), courses=BUFF):
    """A plain room: its walls (all but `open_sides`, hidden behind the next block), their caps and a flat roof."""
    sides = [Side(ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring))]
    for i, side in enumerate(sides):
        if i in open_sides:
            S.wall(side, roof + 0.45, mat, every=99)
        else:
            S.wall(side, roof + 0.45, mat, base='concrete', base_top=foot)
            if mat == 'brick':
                S.courses(side, max(foot, 1), roof - 0.2, courses, count=strata)
        S.coping(side, roof + 0.45, cap, inside=roof)
    S.flat(ring, roof, 'roof')
    return sides


shop = block([(2.7, 75.3), (18.9, 81.2), (17.8, 99.6), (2.7, 98.8)], 13.9, foot=9.0)
for k, side in ((0.3, shop[2]), (0.7, shop[2])):         # the shops' roll-up doors to the drive
    m = k * side.L
    g = S.highest(side, m - 1.9, m + 1.9)
    S.panel(side, m - 2.0, m + 2.0, g - 0.3, g + 3.5, 0.04, 'silver')
    for r in range(5):
        S.panel(side, m - 1.8, m + 1.8, g + 0.05 + r * 0.66, g + 0.63 + r * 0.66, 0.07, 'white')
career = block([(-6.8, 74.8), (-5.7, 56), (10.5, 58), (12, 33), (35, 34), (32.3, 82.2), (18.9, 81.4), (3.98, 75.95)], 13.0, foot=8.6)
for m in (0.12, 0.3, 0.48, 0.66, 0.84):
    side = career[4]
    z0 = max(9.0, S.highest(side, m * side.L - 1.7, m * side.L + 1.7) + 0.7)
    S.window(side, m * side.L - 1.7, m * side.L + 1.7, z0, 11.6, 3, rows=(z0 + 0.6,))
for m in (0.3, 0.72):
    side = career[0]
    S.window(side, m * side.L - 2.0, m * side.L + 2.0, 9.0, 11.6, 3, rows=(9.7,))
block([(11.4, 45.8), (15.4, 35.3), (18.4, 2.8), (35.9, 6), (35.9, 35), (24.4, 34), (22.9, 46.8)], 15.0, 'metal', strata=0)    # the theatre
skylit = block([(35.9, 6), (45.5, 6.4), (43.7, 34.8), (34.9, 34.3)], 10.4, foot=4.6)
g = S.highest(skylit[2], 3, 6)
S.door(skylit[2], 3.2, 5.6, g, g + 2.4)
stage = block([(45.5, 6.4), (64.7, 5.4), (63.3, 31.4), (43.7, 34.8)], 14.0, foot=5.2, strata=9)
low = block([(18.4, 2.8), (25.5, -5), (69.3, -2), (70.7, 5.6), (64.7, 5.4), (45.5, 6.4), (35.9, 6)], 9.0, foot=4.6)
east = block([(66.9, -37), (73, -36.6), (70.9, 3), (68.5, 3)], 8.6, foot=4.6, open_sides=(3,))
for m in (0.12, 0.88):
    g = S.highest(east[1], m * east[1].L - 1, m * east[1].L + 1)
    S.door(east[1], m * east[1].L - 1.1, m * east[1].L + 1.1, g, g + 2.4)
    S.slab(east[1], m * east[1].L - 1.7, m * east[1].L + 1.7, 0, 1.4, g + 2.9, g + 3.2, 'silver')
lockers = block([(28.2, -47.8), (69.2, -44.6), (67.4, -32.8), (28, -34)], 9.0, foot=4.4)

# The old gym under its low grey hipped roof.
ring = [Vector(p) for p in ((25.6, -36), (67.8, -33), (69.2, -1.6), (27.4, -4.6))]
EAVE, RIDGE = 10.6, 13.2
for i in range(4):
    side = Side(ring[i], ring[(i + 1) % 4])
    S.wall(side, EAVE, 'brick', base='concrete', base_top=4.6)
    S.panel(side, -0.4, side.L + 0.4, EAVE - 0.35, EAVE + 0.1, 0.4, 'silver')
eaves = [Vector(p) for p in ((25.2, -36.5), (68.3, -33.4), (69.7, -1.1), (26.9, -4.1))]
r0, r1 = Vector((42.0, -19.8)), Vector((53.0, -19.0))
for pts in ((eaves[0], eaves[1], r1, r0), (eaves[1], eaves[2], r1), (eaves[2], eaves[3], r0, r1), (eaves[3], eaves[0], r0)):
    S.poly([(*p, RIDGE if p in (r0, r1) else EAVE + 0.1) for p in pts], 'roof_grey')

# ---- 6. the new gym: tall, with a leaning west edge and pale tall windows --------------------------------
GYM, SW, SE, NE, NW = 14.4, (31.9, -84.9), (71.9, -81.8), (69.2, -44.4), (29.0, -47.6)
LEAN = 2.2
south = Side(SW, SE)
CON = 3.7
g0, g1 = S.ground(*SW) - 0.9, S.ground(*SE) - 0.9
at_z = lambda z: south.at(LEAN * z / GYM)
S.poly([(*south.at(0), g0), (*south.at(south.L), g1), (*south.at(south.L), CON), (*at_z(CON), CON)], 'concrete')
S.poly([(*at_z(CON), CON), (*south.at(south.L), CON), (*south.at(south.L), GYM), (*at_z(GYM), GYM)], 'brick')
# The wedge between the commons and the gym's leaning side is roofed over.
S.flat([(30.2, -60.2), (33.5, -60), (33, -47.5), (29.3, -47.5)], 11.0, 'roof')
S.wall(Side((30.2, -60.2), (33.5, -60)), 11.0, 'white')
S.wall(Side((33, -47.5), (29.3, -47.5)), 11.0, 'white')
panes = []
for m, w in ((0.215, 1.7), (0.29, 1.7), (0.5, 3.3), (0.665, 3.3), (0.86, 1.6), (0.93, 1.6)):
    s = m * south.L
    S.window(south, s - w / 2, s + w / 2, 5.3, 10.7, 2 if w < 2 else 4, rows=(6.65, 8.0, 9.35), glass='glass_pale', bar=0.07)
    panes.append((s - w / 2, s + w / 2, 5.3, 10.7))
S.courses(south, CON + 0.2, GYM - 0.5, BUFF, s0=2.6, count=26, clear=panes)
nw = Side(NW, SW)   # the west side leans back towards the top
for z0, z1, mat in ((-0.8, CON, 'concrete'), (CON, GYM, 'brick')):
    a0, a1 = (Vector(NW) + south.t * LEAN * z / GYM for z in (z0, z1))
    b0, b1 = at_z(max(z0, 0)), at_z(z1)
    S.poly([(*a0, z0), (*b0, z0), (*b1, z1), (*a1, z1)], mat)
gym_east = Side(SE, NE)
S.wall(gym_east, GYM, 'brick', base='concrete', base_top=CON)
S.courses(gym_east, CON + 0.2, GYM - 0.5, BUFF, count=18)
g = S.highest(gym_east, 3, 6)
S.door(gym_east, 3.4, 5.8, g, g + 2.4)
S.poly([(*NE, -0.8), (*NW, -0.8), (*(Vector(NW) + south.t * LEAN), GYM), (*NE, GYM)], 'brick')
top_w = [at_z(GYM), Vector(SE), Vector(NE), Vector(NW) + south.t * LEAN]
for i in range(4):
    S.coping(Side(top_w[i], top_w[(i + 1) % 4]), GYM + 0.1, 'silver', h=0.4, inside=GYM - 0.35)
S.flat(top_w, GYM - 0.35, 'roof')
for row in range(4):        # its eight skylights and two roof units
    for u in (0.3, 0.74):
        p = Vector(NW).lerp(Vector(NE), u + 0.01).lerp(Vector(SW).lerp(Vector(SE), u + 0.01), 0.14 + row * 0.24)
        S.turned_box(p, south.t, 2.4, 1.5, GYM - 0.35, GYM + 0.25, 'silver')
        S.poly([(*(p + south.t * a + south.n * b), GYM + 0.27) for a, b in ((-1.05, 0.6), (1.05, 0.6), (1.05, -0.6), (-1.05, -0.6))], 'glass_pale')
for f in (0.2, 0.72):
    S.turned_box(Vector(NW).lerp(Vector(SW), f) + south.t * 5.2, south.t, 3.2, 6.2, GYM - 0.35, GYM + 1.3, 'metal')

# ---- 7. the south entrance: the lobby, its canopy and the outside stairs ---------------------------------
Q0, Q1 = Vector((24.6, -81.9)), Vector((32.6, -81.3))     # the glass front
front = Side(Q0, Q1)
CT = lambda x, y: 9.6 + 0.045 * (x - 18.9) + 0.012 * (-60 - y)   # the canopy's top, rising to the gym
top = CT(28, -82) - 0.95
S.panel(front, 0, front.L, -0.5, top, 0, 'frame')
curtain(front, 0.1, front.L - 0.1, 4.4, top - 0.1, 1.6, rows=())
for z0, z1 in ((2.75, 3.5), (3.55, 4.35)):
    curtain(front, 0.1, front.L - 0.1, z0, z1, 1.6)
gd = max(S.ground(*front.at(1)), S.ground(*front.at(7)))
S.door(front, 1.5, 6.4, gd, 2.6, leaves=4, frame='white')
curtain(front, 0.1, 1.3, gd + 0.1, 2.7, 1.3)
curtain(front, 6.6, front.L - 0.1, gd + 0.1, 2.7, 1.3)
lobby = Side((25.8, -62), Q0)
S.panel(lobby, 0, lobby.L, -0.5, top + 0.2, 0, 'frame')
curtain(lobby, 0.2, lobby.L - 0.9, 4.4, top - 0.1, 1.9, rows=(6.9,))
curtain(lobby, 8.0, lobby.L - 0.9, 1.6, 4.35, 1.9)
S.box(24.0, 25.0, -82.6, -81.6, -0.6, 5.0, 'dark', skip='U')
upper = Side((18.6, -66.5), (25.7, -66.0))                # the main floor's door at the head of the stairs
S.wall(upper, top + 0.2, 'dark')
S.door(upper, 2.6, 4.8, F1, F1 + 2.5, frame='white')
curtain(upper, 0.3, 6.8, F2 - 1.0, top - 0.2, 1.6)
curtain(upper, 0.3, 2.3, F1 + 0.1, F2 - 1.2, 1.9)
S.slab(Side((18.6, -61.0), (18.6, -66.5)), 0, 5.5, -0.4, 0, -0.5, PARAPET, 'brick', skip='U')
S.poly([(19.0, -66.5, 5), (19.0, -61.0, 5), (19.0, -61.0, PARAPET), (19.0, -66.5, PARAPET)], 'brick')     # seen over the canopy
STEPS, y0, y1 = 18, -83.4, -69.5
xl, xr = 19.7, 24.1
z = lambda k: 0.35 + (F1 - 0.35) * k / STEPS
for k in range(STEPS):
    ya, yb = y0 + (y1 - y0) * k / STEPS, y0 + (y1 - y0) * (k + 1) / STEPS
    S.poly([(xl, ya, z(k)), (xr, ya, z(k)), (xr, ya, z(k + 1)), (xl, ya, z(k + 1))], 'concrete')
    S.poly([(xl, ya, z(k + 1)), (xr, ya, z(k + 1)), (xr, yb, z(k + 1)), (xl, yb, z(k + 1))], 'concrete')
S.poly([(xl, y1, F1), (xr, y1, F1), (25.4, -66.2, F1), (18.7, -66.6, F1)], 'concrete')
for x in (xl, xr):          # the stairs' side walls and rails
    S.poly([(x + 0.3, y0 - 0.3, -0.6), (x + 0.3, -66.6, -0.6), (x + 0.3, -66.6, F1 + 0.9), (x + 0.3, y1, F1 + 0.9), (x + 0.3, y0 - 0.3, 1.1)], 'concrete')
    S.poly([(x - 0.1, -66.6, -0.6), (x - 0.1, y0 - 0.3, -0.6), (x - 0.1, y0 - 0.3, 1.1), (x - 0.1, y1, F1 + 0.9), (x - 0.1, -66.6, F1 + 0.9)], 'concrete')
    S.poly([(x - 0.1, y0 - 0.3, -0.6), (x + 0.3, y0 - 0.3, -0.6), (x + 0.3, y0 - 0.3, 1.1), (x - 0.1, y0 - 0.3, 1.1)], 'concrete')
    S.poly([(x - 0.1, y0 - 0.3, 1.1), (x + 0.3, y0 - 0.3, 1.1), (x + 0.3, y1, F1 + 0.9), (x - 0.1, y1, F1 + 0.9)], 'concrete')
    S.poly([(x - 0.1, y1, F1 + 0.9), (x + 0.3, y1, F1 + 0.9), (x + 0.3, -66.6, F1 + 0.9), (x - 0.1, -66.6, F1 + 0.9)], 'concrete')
C0, C1, C2, C3 = (18.7, -86.2), (33.4, -85.2), (30.2, -60.2), (18.3, -61.0)   # the canopy, one sloping sheet
S.poly([(*p, CT(*p)) for p in (C0, C1, C2, C3)], 'roof_grey')
S.poly([(*p, CT(*p) - 0.95) for p in (C3, C2, C1, C0)], 'soffit')
for p, q in ((C0, C1), (C3, C0)):
    S.poly([(*p, CT(*p) - 0.95), (*q, CT(*q) - 0.95), (*q, CT(*q)), (*p, CT(*p))], 'silver')
    S.poly([(*p, CT(*p) - 0.12), (*q, CT(*q) - 0.12), (*q, CT(*q)), (*p, CT(*p))], 'white')
for x, y in ((22, -84), (27, -83.9), (30.5, -83.7), (22, -78), (22, -72)):    # lights in its underside
    h = CT(x, y) - 1.0
    S.poly([(x - 0.25, y + 0.25, h), (x + 0.25, y + 0.25, h), (x + 0.25, y - 0.25, h), (x - 0.25, y - 0.25, h)], 'lamp')

S.wall(Side((18.6, -61.0), (30.2, -60.2)), PARAPET, 'white')     # the commons' end wall above the canopy
S.coping(Side((18.6, -61.0), (30.2, -60.2)), PARAPET, 'silver', inside=ROOF)

# ---- 8. what stands on the roofs ---------------------------------------------------------------------------
E1 = Vector((0.997, 0.06))
for x, y, w, d, h, base in ((9.5, 93.5, 1.6, 4.6, 0.7, 13.9), (10.5, 85.5, 1.6, 4.6, 0.7, 13.9), (31, 60, 1.4, 4.2, 0.7, 13.0),
                            (15, 66, 3.0, 2.4, 1.2, 13.0), (18.6, 40.5, 2.6, 3.6, 1.0, 15.0), (31, 20, 2.4, 2.4, 1.0, 15.0),
                            (14, -20, 4.0, 5.0, 1.5, ROOF), (8, 45, 3.0, 4.0, 1.4, ROOF), (57, 20, 3.0, 2.4, 1.1, 14.0),
                            (22, -12, 2.2, 6.0, 0.9, ROOF), (55, -39.5, 4.4, 2.8, 1.3, 9.0)):
    S.turned_box((x, y), E1, w, d, base, base + h, 'metal')
for k in range(6):       # the skylights over the theatre's lobby
    p = Vector((39.4, 31 - k * 3.0 - (3.0 if k > 2 else 0)))
    S.turned_box(p, E1, 2.6, 1.3, 10.4, 10.9, 'silver')
    S.poly([(p.x + a, p.y + b, 10.92) for a, b in ((-1.1, -0.5), (1.1, -0.5), (1.1, 0.5), (-1.1, 0.5))], 'glass_pale')

# ---- 9. out in front: the curved sign wall in its bed, and the flagpole ----------------------------------------
CURVE = [Vector(p) for p in ((15.4, -115.2), (20.9, -120.0), (27.2, -122.8), (33.9, -122.6), (39.9, -118.9))]


def on_curve(t):
    """A point along the sign wall's curve (Catmull-Rom through its points), t from 0 to 1."""
    x = min(max(t, 0), 0.9999) * (len(CURVE) - 1)
    i, f = int(x), x - int(x)
    p0, p1, p2, p3 = (CURVE[min(max(j, 0), len(CURVE) - 1)] for j in (i - 1, i, i + 1, i + 2))
    return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)


arc = [on_curve(k / 12) for k in range(13)]
sign_top = max(S.ground(*p) for p in arc) + 1.35
for i, (p, q) in enumerate(zip(arc, arc[1:])):
    seg = Side(p, q)
    S.wall(seg, sign_top, 'concrete', every=99)
    back = Side(seg.at(seg.L, -0.45), seg.at(0, -0.45))
    S.wall(back, sign_top, 'concrete', every=99)
    S.poly([(*p, sign_top), (*q, sign_top), (*seg.at(seg.L, -0.45), sign_top), (*seg.at(0, -0.45), sign_top)], 'concrete')
for a, b in ((Side(arc[0], arc[1]).at(0, -0.45), arc[0]), (arc[-1], Side(arc[-2], arc[-1]).at((arc[-1] - arc[-2]).length, -0.45))):
    S.wall(Side(a, b), sign_top, 'concrete')
WORDS, length = 'PULLMAN HIGH SCHOOL', sum((b - a).length for a, b in zip(arc, arc[1:]))
unit = 0.1
for k, ch in enumerate(WORDS):     # each letter faces out from its own spot on the curve
    if ch != ' ':
        t = 0.45 + (k - (len(WORDS) - 1) / 2) * 6 * unit / length
        spot = Side(on_curve(t - 0.01), on_curve(t + 0.01))
        S.letters(spot, spot.L / 2, 0.06, sign_top - 0.6, ch, 'blue', unit)
pole = Vector((10.1, -89.5))
g = S.ground(*pole)
S.box(pole.x - 0.09, pole.x + 0.09, pole.y - 0.09, pole.y + 0.09, g - 0.3, g + 9.5, 'silver', skip='UT')
S.box(pole.x - 0.16, pole.x + 0.16, pole.y - 0.16, pole.y + 0.16, g + 9.5, g + 9.8, 'silver')
S.flag(pole, g + 7.4, 'flag_red', 'white', 'blue')

S.finish(OUT_BLEND, OUT_GLB, 11.0)
