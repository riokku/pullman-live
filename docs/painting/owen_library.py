# Builds the Owen Science and Engineering Library (Harris, Reed and Litzenberger, 1976-77) for Pullman Live
# (decision 0239): its true shape, painted in the storybook style.
#
# Its shape is OpenStreetMap's outline, on the lidar survey's ground. Its look is from three photos WSU Libraries keep
# from August 1976, as it was being finished: the south side, the north side, and the bridge over College Mall. The
# aerial view, today's, shows the same building in colour:
#   - orange brick; the south side stands forward in two blocks with a deep slot between them, twelve and eight
#     small deep windows to a floor on four floors, held up over an open, dark ground floor;
#   - plain brick walls east and west, with a thin joint at each floor and one tall slot of glass;
#   - the north side in the same way, eight windows and ten, beside a stack of large windows;
#   - a concrete bridge of glazed bays over College Mall to Fulmer Hall;
#   - a big white-walled plant room on the dark roof.
#
# Estimates: the west side, the ground floors' glass and doors, and the heights, read from the south photo with the
# map's own 24.8 m. The photos are fifty years old: anything small that has changed since won't show here.
#
# usage: blender -b --python-exit-code 1 -P owen_library.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Owen Science and Engineering Library" --grid 5 --margin 15 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/owen_library.glb
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from science_kit import Block, Kit, coping, louvre, punched  # noqa: E402

GROUND, OUT_BLEND, OUT_GLB = sys.argv[sys.argv.index('--') + 1:][:3]
K = Kit('owen_library', GROUND, (883.61, 232.97), {
    'brick': ('brick', (0.64, 0.31, 0.19)),
    'ribbed': ('siding', (0.6, 0.3, 0.19)),
    'joint': ('trim', (0.45, 0.23, 0.15)),
    'concrete': ('trim', (0.66, 0.63, 0.57)),
    'white': ('trim', (0.88, 0.89, 0.88)),
    'roof': ('flat_roof', (0.27, 0.32, 0.35)),
    'frame': ('trim', (0.15, 0.13, 0.12)),
    'recess': ('trim', (0.1, 0.09, 0.08)),
    'slat': ('trim', (0.5, 0.52, 0.52)),
    'grass': ('trim', (0.3, 0.42, 0.13)),
    'glass': ('glass', (0.1, 0.155, 0.18)),
    'glass_dark': ('glass', (0.05, 0.075, 0.08)),
    'lamp': ('lamp', (1.0, 0.86, 0.58)),
}, seed=57, seams=('ribbed',), high=14.0, low=0.7)
B = Block(K, (883.61, 232.97), 2.95)    # u along the front to the east, v to the south, from the outline's centre

TOP, FLOOR, SOFFIT = 26.0, 3.75, 9.2
ROWS = [(11.1 + FLOOR * i, 1.25) for i in range(4)]
UNDER = 5.0                             # how far the open ground floor runs back


def edge(side):
    coping(side, TOP, 'concrete', deep=0.35, out=0.04, thick=0.1)


def joints(side, s0=0.0, s1=None, low=SOFFIT - 1.6):
    """The thin joint at each floor of a plain wall."""
    s1 = side.L if s1 is None else s1
    for i in range(5):
        h = low + 1.6 + FLOOR * i
        if h < TOP - 1:
            side.quad(s0, s1, h, h + 0.09, 0.02, 'joint')


def plain(a, b, face, low=None):
    side = B.side(a, b, face)
    side.wall(low, TOP, 'brick')
    joints(side)
    edge(side)
    return side


def study_block(u0, u1, v, face, n, back, high=0):
    """A block of small deep windows, `n` to a floor, standing over an open ground floor that runs back to `back`; the
    opening is `high` floors higher than usual."""
    soffit = SOFFIT + high * FLOOR
    side = B.side((u0, v), (u1, v), face)
    pitch = (side.L - 0.5) / n
    centres = [0.25 + pitch * (i + 0.5) for i in range(n)]
    punched(side, centres, ROWS[high:], pitch - 0.32, soffit, TOP - 2.4, 'brick', depth=0.38, lintel=None, sill='concrete')
    side.wall(TOP - 2.4, TOP, 'ribbed')
    edge(side)
    for i in range(2, n, 2):            # the joints between the panels
        c = 0.25 + pitch * i
        for f in range(high, 4):
            lo = soffit if f == high else ROWS[f - 1][0] + 1.3
            side.quad(c - 0.04, c + 0.04, lo, ROWS[f][0] - 0.25, 0.02, 'joint')
    lo, hi = min(v, back), max(v, back)
    K.down([(*p, soffit) for p in B.ring(u0, u1, lo, hi)], 'concrete')
    side.band(soffit, soffit + 0.35, 0.03, 'concrete', ends=False)
    deep = B.side((u0, back), (u1, back), face)
    g = min(K.ground(*deep.at(s)) for s in (0.5, deep.L / 2, deep.L - 0.5))
    deep.wall(None, soffit, 'recess')
    bays = max(2, round(deep.L / 4.2))
    for lo, h in ((g + 0.25, min(g + 3.1, soffit - 0.3)), (g + 3.75, soffit - 0.3)):
        if h - lo < 1:
            continue
        for i in range(bays):
            a, b = i * deep.L / bays + 0.35, (i + 1) * deep.L / bays - 0.35
            deep.quad(a, b, lo, h, 0.06, K.lit())
            deep.quad((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, lo, h, 0.09, 'frame')
        if h < soffit - 0.4:
            deep.band(h, h + 0.6, 0.35, 'concrete', ends=False)
    for i in range(bays + 1):
        c = min(max(i * deep.L / bays, 0.3), deep.L - 0.3)
        deep.band(g - 0.5, soffit, 0.25, 'concrete', c - 0.28, c + 0.28, top=False, bottom=False)
    for i in range(3):                  # lamps in its ceiling
        c = side.at(side.L * (i + 0.5) / 3, -1.8)
        K.down([(c[0] - 0.25, c[1] - 0.25, soffit - 0.03), (c[0] + 0.25, c[1] - 0.25, soffit - 0.03), (c[0] + 0.25, c[1] + 0.25, soffit - 0.03), (c[0] - 0.25, c[1] + 0.25, soffit - 0.03)], 'lamp')
    return side


# ---- the south side ------------------------------------------------------------------------------------
SV, SB = 46.0, 46.0 - UNDER
study_block(-6.8, 1.6, SV, 's', 8, SB)
study_block(2.7, 15.4, SV, 's', 12, SB)
slot = B.side((1.6, SV - 1.6), (2.7, SV - 1.6), 's')
slot.wall(SOFFIT, TOP, 'recess')
edge(slot)
for u, f in ((1.6, 'e'), (2.7, 'w')):
    side = B.side((u, SV - 1.6), (u, SV), f)
    side.wall(SOFFIT, TOP, 'brick')
    edge(side)
K.down([(*p, SOFFIT) for p in B.ring(1.6, 2.7, SB, SV - 1.6)], 'concrete')
B.side((1.6, SB), (2.7, SB), 's').wall(None, SOFFIT, 'concrete')
for u, f, g, v0 in ((-6.8, 'w', 'e', 42.6), (15.4, 'e', 'w', 39.3)):     # the blocks' side walls come down to the ground
    plain((u, v0), (u, SV), f)
    d = 0.5 if f == 'w' else -0.5
    B.side((u + d, SB), (u + d, SV), g).wall(None, SOFFIT, 'brick')
    B.side((min(u, u + d), SV), (max(u, u + d), SV), 's').wall(None, SOFFIT, 'brick')
# The lawn that runs in under the east block, behind its white kerb.
g = max(K.ground(*B.at(u, 46.4)) for u in (3.5, 9.0, 14.5)) + 0.3
K.box(B.ring(3.0, 15.2, SV - 2.6, SV + 0.45), None, g, 'white', top=False)
B.rect_roof(3.0, 15.2, SV - 2.6, SV + 0.45, g - 0.02, 'grass')
for a, b, f in (((3.0, SV + 0.2), (15.2, SV + 0.2), 'n'),):
    B.side(a, b, f).wall(g - 0.05, g + 0.12, 'white')
B.side((3.0, SV + 0.45), (15.2, SV + 0.45), 's').wall(g - 0.05, g + 0.12, 'white')
B.rect_roof(3.0, 15.2, SV + 0.2, SV + 0.45, g + 0.12, 'white')

# ---- the plain walls ---------------------------------------------------------------------------------------
plain((-14.1, 42.7), (-6.8, 42.7), 's')
plain((15.4, 39.3), (19.15, 39.3), 's')
for a, b, f, at in (((19.15, -0.6), (19.15, 39.3), 'e', 19.4), ((-14.05, 1.6), (-14.05, 42.7), 'w', 33.0)):
    side = plain(a, b, f)
    side.quad(at - 0.8, at + 0.8, 5.4, TOP - 0.2, 0.03, 'recess')   # the tall slot of glass
    for i in range(5):
        side.quad(at - 0.6, at + 0.6, 5.7 + i * FLOOR, 5.7 + i * FLOOR + 2.7, 0.06, K.lit())
east = B.side((19.15, -0.6), (19.15, 39.3), 'e')
g = K.ground(*east.at(23.0, 1.0)) + 0.12                             # a door by the walk, under a slab
east.quad(21.8, 24.2, g - 0.1, g + 2.6, 0.05, 'frame')
for a in (21.9, 23.05):
    east.quad(a, a + 1.05, g, g + 2.45, 0.09, 'glass')
east.band(g + 2.9, g + 3.2, 1.5, 'concrete', 21.2, 24.8)

# ---- the north side, with the main doors under it ------------------------------------------------------------
study_block(2.2, 11.6, -9.9, 'n', 8, -9.9 + UNDER, 1)
plain((-14.05, 1.6), (-10.1, 1.6), 'n')
plain((-10.1, -5.9), (-10.1, 1.6), 'w')
study_block(-10.1, 2.2, -5.9, 'n', 10, -5.9 + 3.0)
plain((2.2, -9.9), (2.2, -5.9), 'w', SOFFIT + FLOOR)
plain((11.6, -9.9), (11.6, -0.6), 'e')
for u, d, f, v0, v1, h in ((11.6, -0.5, 'w', -9.9, -4.9, SOFFIT + FLOOR), (-10.1, 0.5, 'e', -5.9, -2.9, SOFFIT)):   # the undercrofts' own sides
    B.side((u + d, v0), (u + d, v1), f).wall(None, h, 'brick')
    B.side((min(u, u + d), v0), (max(u, u + d), v0), 'n').wall(None, h, 'brick')
B.side((2.2, -4.9), (2.2, -2.9), 'w').wall(None, SOFFIT, 'recess')
B.side((2.2, -5.9), (2.2, -4.9), 'w').wall(SOFFIT, SOFFIT + FLOOR, 'brick')
corner = B.side((11.6, -9.9), (11.6, -0.6), 'e')                     # the low dark opening round the corner
c = 3.0 if abs(corner.at(0)[1] - B.at(11.6, -9.9)[1]) < 1 else corner.L - 3.0
g = K.ground(*corner.at(c, 0.8))
corner.quad(c - 1.85, c + 1.85, g, g + 2.5, 0.04, 'recess')
for i in range(3):
    corner.quad(c - 1.75 + i * 1.2, c - 0.65 + i * 1.2, g + 0.15, g + 2.4, 0.07, 'glass_dark')
stack = plain((11.6, -0.6), (19.15, -0.6), 'n')                      # the stack of large windows
for i in range(5):
    h = 6.6 + i * FLOOR
    stack.window(0.25, 2.5, h, h + 2.3, cols=2, rows=1 if i else 2, frame='concrete')

# ---- the roof and its plant room ------------------------------------------------------------------------------
B.roof([(-14.05, 1.6), (-10.1, 1.6), (-10.1, -5.9), (2.2, -5.9), (2.2, -9.9), (11.6, -9.9), (11.6, -0.6), (19.15, -0.6), (19.15, 39.3),
        (15.4, 39.3), (15.4, SV), (2.7, SV), (2.7, SV - 1.6), (1.6, SV - 1.6), (1.6, SV), (-6.8, SV), (-6.8, 42.7), (-14.05, 42.7)], TOP - 0.05, 'roof')


def plant(u0, u1, v0, v1, top, faces='nesw'):
    K.box(B.ring(u0, u1, v0, v1), TOP - 0.3, top, 'white', top='roof')
    for a, b, f in (((u0, v0), (u1, v0), 'n'), ((u0, v1), (u1, v1), 's'), ((u0, v0), (u0, v1), 'w'), ((u1, v0), (u1, v1), 'e')):
        if f in faces:
            side = B.side(a, b, f)
            side.band(top - 0.15, top + 0.06, 0.08, 'slat', ends=False)
            for i in range(1, round(side.L / 5)):
                c = i * side.L / round(side.L / 5)
                side.quad(c - 0.04, c + 0.04, TOP, top - 0.15, 0.03, 'slat')


plant(-5.2, 11.6, 6.6, 32.6, 30.0)
plant(-10.6, -5.2, 17.2, 25.2, 29.0, 'nsw')
plant(-13.4, -5.2, 5.2, 9.0, 27.6, 'nsw')
louvre(B.side((11.6, 6.6), (11.6, 32.6), 'e'), 8.0, 14.0, 27.0, 29.2)
for u, v in ((-3.5, 38.0), (6.0, 40.0), (15.5, 30.0), (15.6, 8.0)):
    B.unit(u, v, 1.0, 1.0, TOP - 0.1, TOP + 0.7, 'slat')

# ---- the bridge over College Mall ------------------------------------------------------------------------------
# In the photos it hangs lower still and is taller (5.2 to 10.3 m), but the survey's ground under it today is 2 m higher.
L0, L1, LS, LN, LOW, HIGH = -8.4, 2.25, -5.9, -36.0, 7.3, 10.95
for u, f in ((L0, 'w'), (L1, 'e')):
    ends = [LS, -12.6, -15.85, -21.7, -24.9, LN]
    for (v0, v1), gap in zip(zip(ends, ends[1:]), (None, (-12.9, -15.2), (-16.5, -21.1), (-22.3, -24.6), None)):
        part = B.side((u, min(v0, v1)), (u, max(v0, v1)), f)
        if gap:                         # an opening between plain piers
            at = B.at(u, sum(gap) / 2)
            c = min(range(0, 200), key=lambda i: (part.at(part.L * i / 200)[0] - at[0]) ** 2 + (part.at(part.L * i / 200)[1] - at[1]) ** 2) * part.L / 200
            w = abs(gap[1] - gap[0])
            punched(part, [c], ((LOW + 0.95, 1.95),), w, LOW, HIGH, 'concrete', depth=0.45, cols=max(2, round(w / 1.15)), lintel=None, sill=None)
        else:
            part.wall(LOW, HIGH, 'concrete')
        coping(part, HIGH, 'concrete', deep=0.35, out=0.03, thick=0.1)
end = B.side((L0, LN), (L1, LN), 'n')
end.wall(LOW, HIGH, 'concrete')
coping(end, HIGH, 'concrete', deep=0.35, out=0.03, thick=0.1)
K.down([(*p, LOW) for p in B.ring(L0, L1, LN, LS)], 'concrete')
B.rect_roof(L0, L1, LN, LS, HIGH - 0.02, 'roof')
B.side((L0, LS + 0.02), (L1, LS + 0.02), 'n').wall(LOW, HIGH, 'concrete')
for v in (-10.9, -26.9):                # its legs, either side of the road
    for u in (L0 + 1.4, L1 - 1.4):
        K.box(B.ring(u - 0.45, u + 0.45, v - 0.6, v + 0.6), None, LOW, 'concrete', top=False)
K.box(B.ring(L0 + 0.6, L1 - 0.6, LN + 0.3, LN + 4.0), None, LOW, 'brick', top=False)
K.box(B.ring(-7.15, -1.7, -41.5, LN), None, HIGH - 0.7, 'concrete', top='roof')     # the short neck into Fulmer Hall
K.save(os.path.abspath(__file__), OUT_BLEND, OUT_GLB)
