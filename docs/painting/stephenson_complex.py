# Builds the Stephenson Complex for Pullman Live (decision 0243): the low middle building between the
# three Stephenson towers, with the raised glass walkways out to them. To its true shape from the
# lidar survey, matched to photos and the aerial view.
#
# From photos by WSU Libraries (1966 to 1971; none newer shows it well, except from the air):
#   - red brick under a deep pale concrete band, with pale cut-off corners;
#   - the west wing's five tall openings on the highway side, each with a balcony whose pale concrete
#     railing has a row of oval holes, and outside stairs that double back at both ends;
#   - the taller middle block's windows over the wing's roof, and tall narrow pairs in its walls;
#   - the glass walkways on concrete beams, stepping up to Stephenson East between tall double posts;
#   - the stair towers' pale concrete ends.
# From the aerial view (April 2025): white roofs, the brown roof box and the air-conditioning unit, and
# the balconies' places.
# From the lidar survey: every wall's place, all the roofs, the walkways' lines, heights and posts.
# Estimates: the walls round the loading yard, the south and east sides' windows, and the doors.
#
# usage: blender -b -P stephenson_complex.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Stephenson Complex" --grid 2 --margin 24 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/stephenson_complex.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'brick': ('brick', rgb(184, 110, 92)),
    'stone': ('trim', rgb(208, 202, 190)),
    'shade': ('trim', rgb(168, 162, 152)),
    'frame': ('iron', rgb(70, 66, 62)),
    'glass': ('glass', rgb(78, 104, 118)),
    'glass_dark': ('glass', rgb(44, 56, 64)),
    'hole': ('trim', rgb(92, 88, 84)),
    'white': ('flat_roof', rgb(244, 252, 248)),
    'grey': ('flat_roof', rgb(150, 154, 154)),
    'brown': ('flat_roof', rgb(134, 104, 84)),
    'kit': ('iron', rgb(178, 180, 176)),
    'line': ('iron', rgb(60, 58, 58)),
    'dock': ('siding', rgb(196, 190, 178)),
    'door': ('trim', rgb(104, 92, 82)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random(1966)
LOW = -4.0
FOOT[0] = 0.0


def pane():
    return 'glass_dark' if RNG.random() < 0.55 else 'glass'


def cut(x0, y0, x1, y1, sw=0.0, se=0.0, ne=0.0, nw=0.0):
    """A rectangle with some corners cut off, anticlockwise from the south-west."""
    pts = []
    for (x, y), c, a, b in (((x0, y0), sw, (0, 1), (1, 0)), ((x1, y0), se, (-1, 0), (0, 1)), ((x1, y1), ne, (0, -1), (-1, 0)), ((x0, y1), nw, (1, 0), (0, -1))):
        pts += [(x + a[0] * c, y + a[1] * c), (x + b[0] * c, y + b[1] * c)] if c else [(x, y)]
    return pts


def block(outline, foot, top, roof, band=1.3, holes=None, bare=(), roof_mat='white', wall='brick'):
    """Brick walls under a pale concrete band and a parapet; the cut-off corners are pale all the way down.
    `holes` maps a side's number to its openings, `bare` lists sides hidden by another part."""
    holes, sides = holes or {}, []
    for i, (a, b) in enumerate(zip(outline, outline[1:] + outline[:1])):
        e = Side(a, b)
        sides.append(e)
        if i in bare:
            continue
        slant = abs(e.t.x) > 0.05 and abs(e.t.y) > 0.05
        holed(e, foot, top - band, holes.get(i, []), 'stone' if slant else wall)
        face(e, -0.03, e.L + 0.03, top - band, top - 0.05, 'stone', 0.06)      # a little long, to close the slanted corners
        quad((*e.at(0), top - band), (*e.at(e.L), top - band), (*e.at(e.L, 0.06), top - band), (*e.at(0, 0.06), top - band), 'shade')
    parapet([tuple(p) for p in outline], top, roof, 'stone', 'shade', w=0.3, over=0.1, lip=0.12, roof_mat=roof_mat)
    return sides


def slots(side, places, z0, z1, w=0.5):
    """Tall narrow windows in pairs, with a pale sill, drawn on the wall."""
    for s in places:
        for m in (-0.42, 0.42):
            face(side, s + m - w / 2 - 0.06, s + m + w / 2 + 0.06, z0 - 0.06, z1 + 0.06, 'frame', 0.03)
            face(side, s + m - w / 2, s + m + w / 2, z0, z1, pane(), 0.05)
        box(side, s - 0.85, s + 0.85, 0, 0.14, z0 - 0.3, z0 - 0.06, 'stone', skip='K')


# ---- the west wing ------------------------------------------------------------------------------------
TOP, UP1 = 10.25, 5.55                            # its top, and its upper floor
wing = cut(-36.6, -24.6, -18.6, 30.2, sw=1.6, se=1.6, ne=2.4, nw=1.6)
MIDS = [22.9, 13.2, 3.6, -6.3, -15.9]             # the five openings, from the north
WEST = Side((-36.6, 28.6), (-36.6, -23.0))
opens = [(28.6 - m - 2.6, 28.6 - m + 2.6, -0.6, TOP - 1.3) for m in MIDS]
i_west = 7
w = block(wing, LOW, TOP, 9.85, holes={i_west: opens})
assert abs(w[i_west].L - WEST.L) < 0.01
DEEP = 2.6
for k, (a, b, z0, z1) in enumerate(opens):
    opening(WEST, a, b, z0, z1, DEEP, 'brick', 'stone')
    back = WEST.part(a, b, -DEEP)
    for lo, hi in ((UP1 + 0.05, z1 - 0.1), (1.35, UP1 - 0.75)):
        glazing(back, 0.05, back.L - 0.05, lo, hi, 5, [0.72], 'frame', ['glass_dark', 'glass', 'glass_dark'], -0.05, reveal=False)
    face(back, 0, back.L, z0, 1.35, 'stone', 0.02)
    face(back, 0, back.L, UP1 - 0.75, UP1 + 0.05, 'stone', 0.02)
    face(back, 0, back.L, z1 - 0.1, z1, 'stone', 0.02)
    quad((*WEST.at(a, -DEEP), 1.3), (*WEST.at(a, 0), 1.3), (*WEST.at(b, 0), 1.3), (*WEST.at(b, -DEEP), 1.3), 'stone')
    face(WEST, a, b, z0, 1.3, 'stone', -0.02)
    box(WEST, a, b, -DEEP, 1.25, UP1 - 0.35, UP1, 'stone', skip='K')          # the balcony's floor
    for s in ((a + b) / 2 - 1.3, (a + b) / 2 + 1.3):
        c = WEST.at(s, -1.3)
        poly([(c.x + 0.16 * math.cos(-j * math.pi / 3), c.y + 0.16 * math.sin(-j * math.pi / 3), z1 - 0.01) for j in range(6)], 'light')


def pierced(p, q, zp, zq, h=1.0, thick=0.14):
    """A pale concrete railing with a row of oval holes, level or sloping, seen from both sides."""
    e = Side(p, q)
    for f, zs, zt in ((e.part(0, e.L, thick / 2), zp, zq), (e.flip().part(0, e.L, thick / 2), zq, zp)):
        at = lambda s: zs + (zt - zs) * s / f.L
        quad((*f.a, zs - 0.12), (*f.b, zt - 0.12), (*f.b, zt + h), (*f.a, zs + h), 'stone')
        n = max(1, round(f.L / 0.42))
        for k in range(n):
            s = f.L * (k + 0.5) / n
            poly([(*f.at(s + x, 0.012), at(s + x) + y) for x, y in ((0, 0.16), (0.11, 0.32), (0.11, 0.62), (0, 0.78), (-0.11, 0.62), (-0.11, 0.32))], 'hole')
    a, b, c, d = e.at(0, thick / 2), e.at(e.L, thick / 2), e.at(e.L, -thick / 2), e.at(0, -thick / 2)
    quad((*a, zp + h), (*b, zq + h), (*c, zq + h), (*d, zp + h), 'stone')
    for m, z in ((Side(d, a), zp), (Side(b, c), zq)):
        face(m, 0, m.L, z - 0.12, z + h, 'stone')


def flight(p, q, zp, zq, width):
    """An outside flight of steps between two points along its middle, on a sloping slab."""
    e = Side(p, q)
    n = max(2, round(abs(zp - zq) / 0.2))
    for k in range(n):
        s0, s1 = e.L * k / n, e.L * (k + 1) / n
        z = zp + (zq - zp) * (k + (0 if zq < zp else 1)) / n
        quad((*e.at(s0, width / 2), z), (*e.at(s1, width / 2), z), (*e.at(s1, -width / 2), z), (*e.at(s0, -width / 2), z), 'stone')
        r = Side(e.at(s1, -width / 2), e.at(s1, width / 2)) if zq < zp else Side(e.at(s0, width / 2), e.at(s0, -width / 2))
        face(r.flip() if r.n.dot(e.t if zq < zp else -e.t) < 0 else r, 0, width, z - abs(zp - zq) / n, z, 'shade')
    for f, zs, zt in ((e.part(0, e.L, width / 2), zp, zq), (e.flip().part(0, e.L, width / 2), zq, zp)):
        quad((*f.a, zs - 0.5), (*f.b, zt - 0.5), (*f.b, zt + 0.05), (*f.a, zs + 0.05), 'stone')
    a, b, c, d = e.at(0, width / 2), e.at(e.L, width / 2), e.at(e.L, -width / 2), e.at(0, -width / 2)
    quad((*d, zp - 0.5), (*c, zq - 0.5), (*b, zq - 0.5), (*a, zp - 0.5), 'shade')


for k, m in enumerate(MIDS):
    x = -36.6 - 1.2
    ends = [(-36.6, m + 2.6), (x, m + 2.6), (x, m - 2.6), (-36.6, m - 2.6)]
    skip = {0: 0, 4: 2}.get(k)                    # the end balconies open on to their stairs
    for j, (p, q) in enumerate(zip(ends, ends[1:])):
        if j != skip:
            pierced(p, q, UP1, UP1)
for m, way in ((MIDS[0], 1), (MIDS[4], -1)):      # out from the middle to a landing, then back down
    y0, y1 = m + way * 2.6, m + way * 5.4
    x0 = -36.6 - 0.62
    zl = UP1 - 1.6
    flight((x0, y0), (x0, y1), UP1, zl, 1.15)
    slab = Side((-39.2, min(y1, y1 + way * 1.4)), (-36.65, min(y1, y1 + way * 1.4)))
    box(slab, 0, slab.L, -1.4, 0, zl - 0.35, zl, 'stone')
    post = Side((-38.2, min(y1, y1 + way * 1.4) + 0.35), (-37.6, min(y1, y1 + way * 1.4) + 0.35))
    box(post, 0, post.L, -0.7, 0, LOW, zl - 0.35, 'stone', skip='TB')
    x1 = x0 - 1.35
    zg = ground(x1, m - way * 0.4) + 0.05
    flight((x1, y1), (x1, m - way * 0.4), zl, zg, 1.15)
    pierced((x1 - 0.62, y1), (x1 - 0.62, m - way * 0.4), zl, zg)
    pierced((x0 - 0.62, y0), (x0 - 0.62, y1), UP1, zl)
    far = y1 + way * 1.4
    pierced((-39.2, y1), (-39.2, far), zl, zl)
    pierced((-39.2, far), (-36.65, far), zl, zl)

E_WING = w[3]                                     # its east side over the yard, north of the stub
slots(E_WING, [E_WING.L - 1.4], 6.4, 8.6)
S_WING, N_WING = w[1], w[5]
slots(N_WING, [4.2, 9.0], 6.3, 8.6)
c = N_WING.at(12.0, 0.5)
solid_door(N_WING, 11.5, 12.5, ground(c.x, c.y), 2.2, wall_mat='brick')

# The two low stubs on its east side, and the strips of low roof either side of the block.
n_stub = cut(-18.95, 19.4, -12.2, 26.4, ne=1.9)
s_stub = cut(-18.95, -19.9, -11.8, -12.4, se=1.9)
sn = block(n_stub, 2.0, TOP, 9.85, bare=(0, 4))
ss = block(s_stub, 1.0, TOP, 9.85, bare=(3, 4))
slots(ss[2], [2.4], 6.2, 8.5)
slots(ss[0], [2.4], 6.2, 8.5)
strip_n = block([(-18.95, 16.4), (8.0, 16.4), (8.0, 19.6), (-18.95, 19.6)], 2.0, TOP, 9.85, bare=(0, 3))
strip_s = block([(-18.95, -12.4), (8.0, -12.4), (8.0, -9.5), (-18.95, -9.5)], 1.0, TOP, 9.85, bare=(2, 3))
slots(strip_s[0], [9.5, 13.5, 17.5, 21.5], 6.4, 8.7)
# The same low roof runs on between the wing and the block, and pale caps close the joints between the parts.
for x0, y0, x1, y1, z, mat in ((-19.3, -9.9, -16.2, 16.8, 9.86, 'white'), (-19.1, -19.9, -18.4, 26.4, TOP + 0.02, 'stone'), (-18.6, 19.0, -12.2, 19.9, TOP + 0.02, 'stone'), (-18.6, -12.9, -11.8, -12.0, TOP + 0.02, 'stone')):
    quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), mat)
YARD = strip_n[2]                                 # looks north over the loading yard; along it from the east
g = ground(0, 21)
for s in (9.0, 13.2):
    face(YARD, s - 0.12, s + 3.12, g - 0.1, g + 3.2, 'stone', 0.03)
    face(YARD, s, s + 3.0, g, g + 3.05, 'dock', 0.05)
    for k in range(1, 5):
        face(YARD, s, s + 3.0, g + k * 0.6 - 0.02, g + k * 0.6 + 0.02, 'line', 0.06)
face(YARD, 17.4, 18.4, g, g + 2.2, 'door', 0.04)

# ---- the taller block ---------------------------------------------------------------------------------
BT, BR = 14.65, 14.15
b = block(cut(-16.5, -9.7, 21.6, 16.6, sw=0.9, se=0.9, ne=0.9, nw=0.9), 3.0, BT, BR, band=1.15)
S_B, E_B, N_B, W_B = b[1], b[3], b[5], b[7]
for m in (W_B.L * 0.25, W_B.L * 0.5, W_B.L * 0.75):       # over the wing's roof, three groups of windows
    for d in (-1.35, 0, 1.35):
        face(W_B, m + d - 0.6, m + d + 0.6, 10.9, 13.0, 'frame', 0.03)
        face(W_B, m + d - 0.52, m + d + 0.52, 11.0, 12.9, pane(), 0.05)
slots(N_B, [2.6, 6.2, 26.0, 31.0], 11.0, 13.2)
slots(S_B, [4, 9, 14, 19, 30, 34], 11.0, 13.2)
slots(S_B, [30, 34], 7.0, 9.2)
slots(N_B, [3.4, 7.4], 7.0, 9.2)
slots(E_B, [2.2, 5.6, 17.6, 21.6], 8.6, 12.6)
porch = Side((23.6, 0.9), (23.6, 5.2))            # the east door's projecting bay
gp = ground(24, 3)
for e, z0 in ((porch, gp), (Side((21.6, 0.9), (23.6, 0.9)), 0), (Side((23.6, 5.2), (21.6, 5.2)), 0)):
    if z0:
        holed(e, 3.0, 13.2, [(0.6, 3.7, gp, gp + 2.6), (0.6, 3.7, 10.2, 12.8)], 'brick')
        glass_doors(e, 0.6, 3.7, gp, 2.6, 1, 'frame', wall_mat='stone')
        glazing(e, 0.6, 3.7, 10.2, 12.8, 3, 1, 'frame', 'glass_dark', wall_mat='stone')
    else:
        holed(e, 3.0, 13.2, [], 'brick')
    face(e, 0, e.L, 13.2, 14.35, 'stone', 0.05)
poly([(21.6, 0.85, 14.35), (23.65, 0.85, 14.35), (23.65, 5.25, 14.35), (21.6, 5.25, 14.35)], 'white')
box(porch, 0.3, 4.0, 0, 1.3, gp + 2.75, gp + 3.0, 'stone', skip='K')
# On its roof: the brown-topped box, the air-conditioning unit and its duct, and small vents.
rb = Side((-3.1, -2.4), (1.9, -2.4))
box(rb, 0, rb.L, -11.5, 0, BR, 17.05, 'brick', skip='TB')
parapet([(-3.1, -2.4), (1.9, -2.4), (1.9, 9.1), (-3.1, 9.1)], 17.25, 17.0, 'stone', 'shade', w=0.25, over=0.08, lip=0.3, roof_mat='brown')
ac = Side((-9.4, 4.3), (-6.0, 4.3))
unit(ac, 1.7, -1.2, 3.2, 2.3, BR, 1.75)
box(ac, 3.3, 6.3, -1.9, -0.8, BR + 0.5, BR + 1.3, 'kit', skip='BL')
for x, y in ((-6.5, 13.0), (11.0, 13.4), (10.0, 10.8), (11.4, -6.4), (15.6, 8.0)):
    tube((x, y), 0.4, BR, BR + 0.6, 'kit', n=7)
for x, y in ((-20.4, 11.6), (-23.2, 8.2), (-34.6, 20.0), (-34.6, 1.0)):
    tube((x, y), 0.35, 9.85, 10.5, 'kit', n=7)

# ---- the stair towers, and the short links to them ----------------------------------------------------
for y0, y1, link0, link1 in ((19.7, 25.2, 16.5, 19.8), (-18.0, -12.9, -13.0, -9.6)):
    t = block(cut(1.6, y0, 12.9, y1, sw=0.7, se=0.7, ne=0.7, nw=0.7), 1.0, 16.05, 15.2, band=0.9)
    for e in (t[3], t[7]):                        # their ends: pale concrete slabs with a tall dark slot
        face(e, 0, e.L, 1.0, 15.2, 'stone', 0.04)
        face(e, e.L / 2 - 0.45, e.L / 2 + 0.45, 7.0, 14.6, 'glass_dark', 0.06)
    out = t[5] if y0 > 0 else t[1]
    slots(out, [2.6], 11.0, 13.6)
    for x, flip in ((8.0, False), (10.95, True)):
        e = Side((x, link1), (x, link0)) if not flip else Side((x, link0), (x, link1))
        holed(e, 2.0, 14.3, [], 'brick')
    quad((7.95, link0, 14.3), (11.0, link0, 14.3), (11.0, link1, 14.3), (7.95, link1, 14.3), 'white')

# ---- the raised walkways ------------------------------------------------------------------------------


def bridge(points, half, roof_mat):
    """A glass walkway through (x, y, roof height) points: a pale beam, mullioned glass and a thin roof."""
    pts = [Vector(p[:2]) for p in points]
    for (p, zp), (q, zq) in zip(zip(pts, [p[2] for p in points]), list(zip(pts, [p[2] for p in points]))[1:]):
        e = Side(p, q)
        left, right = e.part(0, e.L, half), e.flip().part(0, e.L, half)
        for f, a, c in ((left, zp, zq), (right, zq, zp)):
            band = lambda lo, hi, mat, out=0.0, s0=0.0, s1=None: quad(
                (*f.at(s0, out), a + (c - a) * s0 / f.L + lo), (*f.at(f.L if s1 is None else s1, out), a + (c - a) * (1 if s1 is None else s1 / f.L) + lo),
                (*f.at(f.L if s1 is None else s1, out), a + (c - a) * (1 if s1 is None else s1 / f.L) + hi), (*f.at(s0, out), a + (c - a) * s0 / f.L + hi), mat)
            band(-3.75, -2.25, 'stone', 0.05)
            band(-2.25, -0.2, 'glass')
            n = max(1, round(f.L / 1.15))
            for k in range(n + 1):
                s = min(max(f.L * k / n, 0.04), f.L - 0.04)
                band(-2.25, -0.2, 'frame', 0.03, s - 0.04, s + 0.04)
            band(-0.95, -0.87, 'frame', 0.035)
            band(-0.22, 0.0, 'line', 0.12)
        o = half + 0.12
        a0, b0, c0, d0 = e.at(0, o), e.at(e.L, o), e.at(e.L, -o), e.at(0, -o)
        quad((*a0, zp), (*b0, zq), (*c0, zq), (*d0, zp), roof_mat)
        quad((*d0, zp - 3.75), (*c0, zq - 3.75), (*b0, zq - 3.75), (*a0, zp - 3.75), 'shade')


def posts(x, y, along, top, half):
    """A pair of tall flat concrete posts either side of a walkway, joined over it, each with a square hole."""
    t = Vector(along).normalized()
    n = Vector((t.y, -t.x))
    for sign in (-1, 1):
        m = Vector((x, y)) + n * sign * (half + 0.32)
        e = Side(m - t * 0.55 + n * 0.22, m + t * 0.55 + n * 0.22)
        box(e, 0, 1.1, -0.44, 0, LOW + 3, top, 'stone', skip='B')
        for f in (e, e.flip().part(0, e.L, 0.44)):
            face(f, 0.48, 0.62, LOW + 3, top - 1.1, 'shade', 0.012)
            face(f, 0.36, 0.74, top - 0.85, top - 0.42, 'hole', 0.012)
    a = Vector((x, y))
    e = Side(a - t * 0.3 - n * (-half - 0.1), a + t * 0.3 - n * (-half - 0.1))
    box(e, 0, e.L, -2 * half - 0.2, 0, top - 0.32, top, 'stone')


slots(sn[3], [2.4], 6.4, 8.7)
bridge([(9.55, 25.2, 12.75), (9.55, 45.5, 12.75)], 1.5, 'white')
posts(9.55, 27.0, (0, 1), 14.15, 1.5)
posts(9.55, 44.6, (0, 1), 14.15, 1.5)
bridge([(10.35, -18.0, 12.7), (11.1, -24.0, 12.7), (11.9, -32.6, 12.7), (13.55, -43.3, 12.7)], 1.5, 'grey')
bridge([(13.3, -32.6, 12.7), (16.4, -32.6, 12.75), (21.8, -32.6, 13.95), (24.6, -32.6, 14.05), (29.2, -32.6, 15.1), (31.3, -32.6, 15.1)], 1.6, 'white')
for x, top in ((14.7, 14.1), (22.7, 15.35), (30.0, 16.45)):
    posts(x, -32.6, (1, 0), top, 1.6)
posts(13.35, -42.0, (0.15, -1), 14.05, 1.5)
posts(10.7, -20.8, (0.12, -1), 14.05, 1.5)

finish('stephenson_complex', MATS, __file__, high=11.0, floor=0.0)
