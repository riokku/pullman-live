# Builds McCroskey Hall for Pullman Live (decision 0243): a brick hall of about 1920 shaped like an H,
# to its true shape from the lidar survey, matched to photos, WSU's floor plans and the aerial view.
#
# From photos (Rolluda Architects' of the south side, SAH Archipedia's of a corner, WSU Housing's, and WSU
# Libraries' of 1956 and 1979):
#   - red brick on a pale base, a pale belt over the ground floor, tall first-floor windows under
#     cream panels, shorter second-floor ones, all many-paned and cream;
#   - a deep cream cornice with a row of small blocks, on brick pilasters with cream Ionic scrolls;
#   - the south block's middle bay standing forward, with a cream door and panels at its middle;
#   - cream dormers on the slate roof, and the tall chimney with its blind arch;
#   - the north wing's extra brick storey over the cornice, and its grand door between giant columns,
#     up a broad flight of steps (as in 1956: no newer photo shows the north side).
# From the plans: the windows on each side, the low porch along the link's west side, the steps.
# From the lidar survey: the outline and its slight turn, every roof, the dormers and the chimney.
# From the survey too: the terrace on the east side, level with the street (its paving is from the aerial view).
# Estimates: the window count on the inner sides, and whether the north steps have changed since 1956.
#
# usage: blender -b -P mccroskey_hall.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "McCroskey Hall" --grid 2 --margin 24 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/mccroskey_hall.glb
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'brick': ('brick', rgb(164, 88, 76)),
    'pilaster': ('brick', rgb(174, 96, 82)),
    'stone': ('trim', rgb(206, 194, 168)),
    'cream': ('trim', rgb(236, 224, 192)),
    'shade': ('trim', rgb(180, 166, 136)),
    'roof': ('slate', rgb(108, 112, 112)),
    'glass': ('glass', rgb(76, 98, 112)),
    'curtain': ('glass', rgb(140, 152, 150)),
    'glass_dark': ('glass', rgb(42, 52, 62)),
    'pipe': ('iron', rgb(66, 48, 44)),
    'rail': ('iron', rgb(42, 42, 44)),
    'step': ('stone', rgb(190, 184, 172)),
    'awning': ('siding', rgb(112, 40, 48)),
    'light': ('lamp', rgb(255, 226, 170)),
}
RNG = random.Random(1920)
A = math.radians(-3.2)
U, V = Vector((math.cos(A), math.sin(A))), Vector((-math.sin(A), math.cos(A)))
BELT, F1, F2, FRIEZE, EAVE = 3.8, 4.35, 7.65, 10.15, 11.65
FOOT[0] = 0.0


def P(u, v):
    return U * u + V * v


def S(u0, v0, u1, v1):
    return Side(P(u0, v0), P(u1, v1))


def pane():
    r = RNG.random()
    return 'glass_dark' if r < 0.5 else 'curtain' if r < 0.72 else 'glass'


def sash(side, s, z0, z1, w=1.15, out=0.0, panel=0.0):
    """A cream sash window with its bars, a pale sill, and for the tall ones a cream panel over it."""
    a, b, g = s - w / 2, s + w / 2, pane()
    face(side, a - 0.11, b + 0.11, z0 - 0.02, z1 + 0.1, 'cream', out + 0.03)
    face(side, a, b, z0 + 0.06, z1, g, out + 0.05)
    mid = z0 + (z1 - z0) * 0.5
    face(side, a, b, mid - 0.04, mid + 0.04, 'cream', out + 0.065)
    for f in (1 / 3, 2 / 3):
        face(side, a + w * f - 0.02, a + w * f + 0.02, z0 + 0.06, z1, 'cream', out + 0.06)
    box(side, a - 0.2, b + 0.2, out, out + 0.13, z0 - 0.17, z0 - 0.02, 'stone', skip='KB')
    if panel:
        face(side, a - 0.2, b + 0.2, z1 + 0.1, z1 + panel, 'cream', out + 0.045)


def bays(side, places, floors=(0, 1, 2), out=0.0):
    for s in places:
        c = side.at(s, 0.6)
        g = ground(c.x, c.y)
        if 0 in floors and g < 2.1:
            sash(side, s, max(1.55, g + 0.45), 3.25, 1.2, out)
        if 1 in floors:
            sash(side, s, F1 + 0.55, F1 + 2.7, 1.15, out, 0.62)
        if 2 in floors:
            sash(side, s, F2 + 0.5, F2 + 2.1, 1.15, out)


def even(side, n, a=0.0, b=None):
    b = side.L if b is None else b
    return [a + (b - a) * (k + 0.5) / n for k in range(n)]


def pilaster(side, s, w=0.62):
    """A flat brick pilaster over the belt, with a cream foot and Ionic scrolls."""
    face(side, s - w / 2, s + w / 2, BELT + 0.75, FRIEZE - 0.36, 'pilaster', 0.12)
    for x, flip in ((s - w / 2, True), (s + w / 2, False)):
        e = Side(side.at(x), side.at(x, 0.12))
        e = e if flip else e.flip()          # its two narrow edges
        face(e, 0, 0.12, BELT + 0.75, FRIEZE - 0.36, 'pilaster')
    box(side, s - w / 2 - 0.08, s + w / 2 + 0.08, 0, 0.19, BELT + 0.55, BELT + 0.78, 'cream', skip='KB')
    box(side, s - w / 2 - 0.05, s + w / 2 + 0.05, 0, 0.2, FRIEZE - 0.2, FRIEZE, 'cream', skip='KT')
    for m in (-1, 1):                             # the two scrolls
        c = s + m * (w / 2 - 0.02)
        poly([(*side.at(c + 0.17 * math.cos(k * math.pi / 3), 0.21), FRIEZE - 0.27 + 0.17 * math.sin(k * math.pi / 3)) for k in range(6)], 'cream')
        poly([(*side.at(c + 0.06 * math.cos(k * math.pi / 2), 0.22), FRIEZE - 0.27 + 0.06 * math.sin(k * math.pi / 2)) for k in range(4)], 'shade')


def walls(ring, skip=(), top=EAVE):
    sides = []
    for i, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        e = S(*a, *b)
        sides.append(e)
        if i in skip:
            continue
        for lo, hi, mat in ((ZB, 0.0, 'stone'), (0.0, 1.25, 'stone'), (1.25, BELT, 'brick'), (BELT, FRIEZE + 0.1, 'brick'), (FRIEZE + 0.1, top, 'brick')):
            holed(e, lo, hi, [], mat, step=9, lifts=False)
    return sides


def cornice(points, closed=False):
    """The belt over the ground floor, and the deep cream cornice with its row of small blocks."""
    pts = [P(*p) for p in points]
    sweep(pts, [(0.0, BELT - 0.02), (0.1, BELT), (0.16, BELT + 0.42), (0.08, BELT + 0.55), (0.0, BELT + 0.6)], ['shade', 'stone', 'stone', 'stone'], closed=closed)
    sweep(pts, [(0.0, FRIEZE), (0.07, FRIEZE), (0.07, FRIEZE + 0.72), (0.24, FRIEZE + 0.92), (0.62, FRIEZE + 1.06), (0.7, EAVE), (-0.2, EAVE + 0.06)],
          ['shade', 'cream', 'shade', 'shade', 'cream', 'cream'], closed=closed)
    for a, b in zip(pts, pts[1:] + (pts[:1] if closed else [])):
        e = Side(a, b)
        n = max(1, round(e.L / 0.62))
        for k in range(n):
            s = e.L * (k + 0.5) / n
            face(e, s - 0.13, s + 0.13, FRIEZE + 0.7, FRIEZE + 0.88, 'cream', 0.2)


def spout(side, s, top=FRIEZE + 0.9):
    c = side.at(s, 0.1)
    box(side, s - 0.06, s + 0.06, 0.02, 0.16, ground(c.x, c.y) - 0.3, top, 'pipe', skip='BKT')


def hip(u0, u1, v0, v1, z, rise, along_u, ends=(True, True), over=0.7):
    """A hipped roof over a rectangle; an end that runs into another roof is left square."""
    if along_u:
        u0, u1, v0, v1 = u0 - over * ends[0], u1 + over * ends[1], v0 - over, v1 + over
        h = (v1 - v0) / 2
        r0, r1 = (u0 + h * ends[0], (v0 + v1) / 2), (u1 - h * ends[1], (v0 + v1) / 2)
        c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        faces = [(c[0], c[1], r1, r0), (c[2], c[3], r0, r1)] + ([(c[3], c[0], r0)] if ends[0] else []) + ([(c[1], c[2], r1)] if ends[1] else [])
    else:
        u0, u1 = u0 - over, u1 + over
        m = (u0 + u1) / 2
        r0, r1 = (m, v0), (m, v1)
        c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        faces = [(c[1], c[2], r1, r0), (c[3], c[0], r0, r1)]
    for f in faces:
        poly([(*P(*p), z + (rise if p in (r0, r1) else 0)) for p in f], 'roof')


def dormer(u, v, du, dv, z0, z1, deep, w=1.5):
    """A cream boarded dormer with one window and a nearly flat grey roof; (du, dv) is the way it faces."""
    d = Vector((du, dv))
    t = Vector((-dv, du))
    a, b = Vector((u, v)) - t * w / 2, Vector((u, v)) + t * w / 2
    e = S(*a, *b)
    if e.n.dot(U * du + V * dv) < 0:
        e = e.flip()
    face(e, 0, w, z0, z1, 'cream')
    g = pane()
    face(e, 0.28, w - 0.28, z0 + 0.42, z1 - 0.2, 'shade', 0.02)
    for x0, x1 in ((0.33, w / 2 - 0.03), (w / 2 + 0.03, w - 0.33)):
        face(e, x0, x1, z0 + 0.47, z1 - 0.25, g, 0.04)
    p, q, r, s = e.at(0), e.at(w), e.at(w, -deep), e.at(0, -deep)
    poly([(*s, z0), (*p, z0), (*p, z1), (*s, z1)], 'cream')
    poly([(*q, z0), (*r, z0), (*r, z1), (*q, z1)], 'cream')
    o = 0.18
    p, q, r, s = e.at(-o, o), e.at(w + o, o), e.at(w + o, -deep), e.at(-o, -deep)
    quad((*p, z1 + 0.14), (*q, z1 + 0.14), (*r, z1 + 0.3), (*s, z1 + 0.3), 'roof')
    quad((*s, z1 + 0.05), (*r, z1 + 0.05), (*q, z1 - 0.04), (*p, z1 - 0.04), 'shade')
    f = Side(p, q)
    face(f, 0, f.L, z1 - 0.04, z1 + 0.14, 'cream')
    quad((*q, z1 - 0.04), (*r, z1 + 0.05), (*r, z1 + 0.3), (*q, z1 + 0.14), 'cream')
    quad((*s, z1 + 0.05), (*p, z1 - 0.04), (*p, z1 + 0.14), (*s, z1 + 0.3), 'cream')


# ---- the south block, its middle bay forward -----------------------------------------------------------
W0, W1, PV, SV, NV = -11.3, 14.9, -13.9, -11.0, -1.0
B0, B1, L0, L1 = -3.8, 6.9, -3.7, 6.9             # the middle bay's sides, and the link's
SB = [(W0, SV), (B0, SV), (B0, PV), (B1, PV), (B1, SV), (W1, SV), (W1, NV), (L1, NV), (L0, NV), (W0, NV)]
s = walls(SB, skip=(7,))
cornice([SB[8], SB[9]] + SB[:8])
wide = s[0].L
bays(s[0], [wide * 0.22, wide * 0.5], floors=(0, 1, 2))
bays(s[0], [wide * 0.8], floors=(1, 2))
bays(s[4], [wide * 0.2, wide * 0.5, wide * 0.8], floors=(0, 1, 2))
bays(s[1], [1.45], floors=(1, 2))
bays(s[3], [1.45], floors=(1, 2))
mid = s[2].L / 2
bays(s[2], [mid - 2.75, mid + 2.75], floors=(1, 2))
bays(s[2], [mid], floors=(1, 2))
face(s[2], mid - 0.75, mid + 0.75, F1 + 3.0, F2 + 0.34, 'cream', 0.06)   # the carved panel between the middle windows
shape(s[2], mid, 0.08, [(-0.5, F1 + 3.42), (-0.3, F1 + 3.2), (0.0, F1 + 3.12), (0.3, F1 + 3.2), (0.5, F1 + 3.42)], 'shade')
for k in (0.42, 1.32, s[2].L - 1.32, s[2].L - 0.42, mid - 1.35, mid + 1.35):
    pilaster(s[2], k)
g = ground(*s[2].at(mid, 0.6))                    # the cream door in its surround, and the one to its left
face(s[2], mid - 1.15, mid + 1.15, g - 0.3, g + 2.95, 'cream', 0.06)
box(s[2], mid - 1.4, mid + 1.4, 0, 0.38, g + 2.75, g + 3.0, 'cream', skip='K')
for m in (-1, 1):
    box(s[2], mid + m * 1.05 - 0.14, mid + m * 1.05 + 0.14, 0, 0.3, g + 2.3, g + 2.75, 'cream', skip='KT')
face(s[2], mid - 0.6, mid + 0.6, g, g + 2.3, 'shade', 0.08)
face(s[2], mid - 0.52, mid + 0.52, g, g + 2.22, 'cream', 0.1)
face(s[2], mid - 0.36, mid + 0.36, g + 1.05, g + 2.0, 'glass_dark', 0.12)
face(s[2], mid - 0.3, mid + 0.3, g + 2.42, g + 2.62, 'light', 0.08)
d = wide * 0.8
g = ground(*s[0].at(d, 0.6))
face(s[0], d - 0.62, d + 0.62, g - 0.3, g + 2.75, 'cream', 0.04)
for a, b in ((-0.45, -0.03), (0.03, 0.45)):
    for z0, z1 in ((0.95, 1.4), (1.47, 1.92), (2.15, 2.6)):
        face(s[0], d + a, d + b, g + z0, g + z1, 'glass_dark', 0.06)
face(s[0], d - 1.5, d - 0.85, g + 2.3, g + 2.75, 'cream', 0.03)          # the little louvre beside it
WEST, EAST = s[9], s[5]
for e in (WEST, EAST):
    bays(e, even(e, 3, 0.7, e.L - 0.7))
    for k in (0.4, e.L * 0.355, e.L * 0.645, e.L - 0.4):
        pilaster(e, k)
bays(s[6], even(s[6], 2, 0.6, s[6].L - 0.6))
bays(s[8], even(s[8], 2, 0.6, s[8].L - 0.6))
for e, k in ((s[0], 0.35), (s[0], wide - 0.3), (s[4], 0.3), (s[4], wide - 0.35)):
    spout(e, k)
hip(W0, W1, SV, NV, EAVE, 3.35, True)
low = [(B0 - 0.7, SV - 0.6), (B0 - 0.7, PV - 0.7), (B1 + 0.7, PV - 0.7), (B1 + 0.7, SV - 0.6)]
quad(*[(*P(*p), z) for p, z in zip(low, (12.15, EAVE, EAVE, 12.15))], 'roof')
for a, b in ((low[0], low[1]), (low[2], low[3])):   # its little gable ends against the main roof
    za, zb = (12.15, EAVE) if a is low[0] else (EAVE, 12.15)
    poly([(*P(*a), EAVE), (*P(*b), EAVE), (*P(*(a if za > zb else b)), 12.15)], 'cream')
for u in (-5.3, -1.75, 1.55, 4.85, 8.4):
    dormer(u, SV + 0.55, 0, -1, 12.1, 13.75, 2.6, 1.75)
dormer(W0 + 0.55, -6.0, -1, 0, 12.1, 13.75, 2.6)
dormer(W1 - 0.55, -6.0, 1, 0, 12.1, 13.75, 2.6)

# ---- the link, its low porch and the chimney ----------------------------------------------------------
NS, NN, N0, N1 = 13.1, 23.0, -14.2, 17.4          # the north wing's sides
east, west = S(L1, NV, L1, NS), S(L0, NS, L0, NV)
for e in (east, west):
    for lo, hi, mat in ((ZB, 0.0, 'stone'), (0.0, 1.25, 'stone'), (1.25, BELT, 'brick'), (BELT, EAVE, 'brick')):
        holed(e, lo, hi, [], mat, step=9, lifts=False)
    cornice([(L1, NV), (L1, NS)] if e is east else [(L0, NS), (L0, NV)])
bays(east, [1.6, 4.2, 10.0, 12.6])
bays(west, even(west, 6, 0.3, west.L - 0.3), floors=(2,))
hip(L0, L1, NV - 5.0, NS + 5.0, EAVE, 3.45, False)
PU = -6.9
porch = [(L0, NS), (PU, NS), (PU, NV), (L0, NV)]
e = S(PU, NS, PU, NV)
for lo, hi, mat in ((ZB, 0.0, 'stone'), (0.0, 1.25, 'stone'), (1.25, 7.6, 'brick')):
    holed(e, lo, hi, [], mat, step=9, lifts=False)
for k in even(e, 6, 0.3, e.L - 0.3):
    c = e.at(k, 0.6)
    sash(e, k, 1.6, 3.25, 1.2)
    sash(e, k, F1 + 0.35, F1 + 2.55, 1.35)
pts = [P(PU, NS), P(PU, NV)]
sweep(pts, [(0.0, BELT - 0.02), (0.1, BELT), (0.16, BELT + 0.42), (0.0, BELT + 0.6)], ['shade', 'stone', 'stone'])
sweep(pts, [(0.0, 7.3), (0.3, 7.5), (0.3, 7.75), (0.05, 7.8), (0.05, 8.3), (-0.3, 8.3)], ['shade', 'cream', 'cream', 'cream', 'cream'])
face(S(PU + 0.3, NV, PU + 0.3, NS), 0, NS - NV, 7.75, 8.3, 'cream')
quad((*P(PU, NV), 7.75), (*P(L0, NV), 7.75), (*P(L0, NS), 7.75), (*P(PU, NS), 7.75), 'roof')
CH = S(6.9, 4.9, 6.9, 7.3)
box(CH, 0, 2.4, 0, 0.6, ZB, 10.6, 'brick', skip='BKT')
box(CH, 0.15, 2.25, -1.0, 0.45, 10.6, 16.5, 'brick', skip='B')
quad((*CH.at(0, 0.6), 10.6), (*CH.at(2.4, 0.6), 10.6), (*CH.at(2.25, 0.45), 10.61), (*CH.at(0.15, 0.45), 10.61), 'stone')
box(CH, 0.05, 2.35, -1.1, 0.55, 16.3, 16.5, 'stone', skip='')
box(CH, 0.1, 2.3, -1.05, 0.5, 16.5, 16.85, 'brick', skip='B')
arch = [(-0.5, 12.6), (0.5, 12.6), (0.5, 14.9)] + [(0.5 * math.cos(k * math.pi / 5), 14.9 + 0.5 * math.sin(k * math.pi / 5)) for k in range(1, 5)] + [(-0.5, 14.9)]
shape(CH, 1.2, 0.47, arch, 'pilaster')
for v in (0.9, 6.0, 11.1):
    dormer(L0 + 0.5, v, -1, 0, 12.0, 13.6, 2.2, 1.6)
for v in (1.0, 11.2):
    dormer(L1 - 0.5, v, 1, 0, 12.0, 13.6, 2.2, 1.6)

# ---- the north wing, with its extra storey -------------------------------------------------------------
NB = [(N0, NS), (PU, NS), (L1, NS), (N1, NS), (N1, NN), (N0, NN)]
n = walls(NB)
cornice(NB, closed=True)
attic = [P(*p) for p in inset(NB[:1] + NB[3:], 0.12)]
for a, b in zip(attic, attic[1:] + attic[:1]):
    f = Side(a, b)
    holed(f, EAVE, 13.6, [], 'brick', step=9, lifts=False)
    m = max(3, round(f.L / 2.9))
    for k in even(f, m, 0.5, f.L - 0.5):
        sash(f, k, 12.1, 13.3, 1.05)
sweep(attic, [(0.0, 13.55), (0.1, 13.55), (0.12, 13.75), (0.38, 13.85), (0.42, 14.0)], ['shade', 'cream', 'shade', 'cream'], closed=True)
quad_over = 0.3
hip(N0 + 0.12, N1 - 0.12, NS + 0.12, NN - 0.12, 14.0, 3.0, True, over=quad_over)
bays(n[0], even(n[0], 3, 0.4, n[0].L))
bays(n[2], even(n[2], 4, 0.3, n[2].L - 0.4)[1:], floors=(1, 2))        # the ground floor is behind the terrace
bays(n[2], even(n[2], 4, 0.3, n[2].L - 0.4)[:1], floors=(2,))
for e in (n[3], n[5]):
    places = even(e, 3, 0.7, e.L - 0.7)
    bays(e, places if e is n[5] else places[::2])
    if e is n[3]:                                 # the street end's door up at the first floor, cream panels over it (1979)
        m = places[1]
        gd = ground(*e.at(m, 1.2))
        face(e, m - 0.85, m + 0.85, 3.7, F2 + 2.3, 'cream', 0.06)
        for z0, z1 in ((6.75, 7.75),):
            face(e, m - 0.62, m + 0.62, z0, z1, 'shade', 0.08)
        sash(e, m, F2 + 0.5, F2 + 2.1, 1.15, 0.05)
        face(e, m - 0.56, m + 0.56, 3.85, 6.2, 'shade', 0.08)
        for a, c in ((-0.46, -0.04), (0.04, 0.46)):
            face(e, m + a, m + c, 4.7, 6.0, 'glass_dark', 0.1)
        box(e, m - 1.2, m + 1.2, 0, 0.8, min(gd, 3.0) - 0.6, 3.82, 'step', skip='KB')
        for k in range(max(0, round((3.82 - gd) / 0.18) - 1)):
            box(e, m - 1.2, m + 1.2, 0.8 + 0.34 * k, 1.14 + 0.34 * k, gd - 0.8, 3.64 - 0.18 * k, 'step', skip='KB')
    for k in (0.4, e.L * 0.355, e.L * 0.645, e.L - 0.4):
        pilaster(e, k)
FRONT, C = n[4], n[4].L / 2                       # looks north; along it from the east
for m in (-13.6, -10.8, -8.0, 8.0, 10.8, 13.6):
    bays(FRONT, [C + m])
for k in (0.4, C - 5.9, C + 5.9, FRONT.L - 0.4):
    pilaster(FRONT, k)
DOOR = F1 + 0.05
for m in (-1.9, 1.9, -5.0, 5.0):                  # the four giant columns
    c = FRONT.at(C + m, 0.42)
    tube(c, 0.36, DOOR + 0.25, FRIEZE - 0.35, 'cream', n=10, r1=0.31, top=False)
    b0 = FRONT.part(C + m - 0.46, C + m + 0.46)
    box(b0, 0, b0.L, 0, 0.88, DOOR - 0.15, DOOR + 0.27, 'cream', skip='KB')
    box(b0, -0.04, b0.L + 0.04, 0, 0.86, FRIEZE - 0.36, FRIEZE + 0.02, 'cream', skip='K')
    for x in (-0.36, 0.36):
        poly([(*b0.at(0.46 + x + 0.2 * math.cos(j * math.pi / 3), 0.9), FRIEZE - 0.33 + 0.2 * math.sin(j * math.pi / 3)) for j in range(6)], 'cream')
box(FRONT, C - 5.6, C + 5.6, 0, 1.0, FRIEZE, FRIEZE + 0.8, 'cream', skip='K')
box(FRONT, C - 5.9, C + 5.9, 0, 1.45, FRIEZE + 0.8, EAVE + 0.05, 'cream', skip='K')
for m in (-3.45, 3.45):                           # French windows, cream swags and windows over them
    sash(FRONT, C + m, DOOR + 0.1, DOOR + 2.7, 1.4, 0.0, 0.85)
    sash(FRONT, C + m, F2 + 0.65, F2 + 2.15, 1.2)
    shape(FRONT, C + m, 0.07, [(-0.5, DOOR + 3.4), (-0.3, DOOR + 3.16), (0, DOOR + 3.06), (0.3, DOOR + 3.16), (0.5, DOOR + 3.4)], 'shade')
face(FRONT, C - 1.05, C + 1.05, DOOR, DOOR + 3.0, 'cream', 0.08)
box(FRONT, C - 1.25, C + 1.25, 0, 0.35, DOOR + 2.95, DOOR + 3.2, 'cream', skip='K')
text(FRONT, C, 0.1, DOOR + 2.72, 'McCROSKEY HALL', 0.14, 'pipe', width=1.6)
for a, b in ((-0.72, -0.03), (0.03, 0.72)):
    face(FRONT, C + a, C + b, DOOR, DOOR + 2.4, 'shade', 0.1)
    face(FRONT, C + a + 0.12, C + b - 0.1, DOOR + 0.75, DOOR + 2.25, 'glass_dark', 0.12)
sash(FRONT, C, F2 + 0.5, F2 + 2.15, 1.3)
# The landing, the broad steps between their stone walls, and the dark railings.
box(FRONT, C - 5.6, C + 5.6, 0, 1.7, ZB, DOOR - 0.12, 'step', skip='KB')
gs = ground(*FRONT.at(C, 5.0))
count = max(4, round((DOOR - gs) / 0.17))
for k in range(count):
    z = DOOR - 0.12 - (DOOR - 0.12 - gs) * (k + 1) / (count + 1)
    half = 2.2 if k < count * 0.55 else 3.4
    box(FRONT, C - half, C + half, 1.7 + 0.34 * k, 1.7 + 0.34 * (k + 1), z - 1.6, z, 'step', skip='KB')
for m in (-2.5, 2.5):
    box(FRONT, C + m - 0.3, C + m + 0.3, 1.7, 1.7 + 0.34 * count * 0.55, ZB, DOOR - 0.3, 'step', skip='KB')
for a, b in ((C - 5.5, C - 2.3), (C + 2.3, C + 5.5)):
    fence([FRONT.at(a, 1.6), FRONT.at(b, 1.6)], DOOR - 0.12, 0.95, 'rail', step=0.5)
for m in (-2.5, 2.5):                             # the lamps at the top of the steps
    p = FRONT.at(C + m, 1.95)
    tube(p, 0.05, DOOR - 0.3, DOOR + 1.9, 'rail', n=5, top=False)
    tube(p, 0.17, DOOR + 1.9, DOOR + 2.35, 'light', n=6, r1=0.12)
for e, k in ((FRONT, 0.9), (FRONT, FRONT.L - 0.9), (n[2], 0.25), (n[0], n[0].L - 0.3)):
    spout(e, k)
# The terrace on the east side, level with the street, with a railing over the sunken way along the link.
T = 3.72
terrace = [(9.2, NV + 0.3), (14.6, NV + 0.3), (14.6, 9.9), (18.4, 9.9), (18.4, NS - 0.05), (9.2, NS - 0.05)]
for i, (a, b) in enumerate(zip(terrace, terrace[1:] + terrace[:1])):
    if i != 4:
        f = S(*a, *b)
        face(f, 0, f.L, ZB, T, 'stone')
spread([tuple(P(*p)) for p in terrace], T, 'step')
fence([P(9.3, NS - 0.2), P(9.3, NV + 0.5)], T, 1.0, 'rail', step=0.5)
f = n[2]                                          # the door on to it, at the corner of the north wing
face(f, 1.9, 3.3, T, T + 2.75, 'cream', 0.07)
face(f, 2.1, 3.1, T + 0.1, T + 2.2, 'shade', 0.09)
face(f, 2.25, 2.95, T + 0.95, T + 2.05, 'glass_dark', 0.11)
# The west side's door under its dark red awning, by the corner (seen at the left of the south photo).
e = n[0]
aw = S(PU, NV + 0.4, PU, NV + 2.2).flip()
box(aw, 0, aw.L, 0, 1.5, 3.05, 3.2, 'awning', skip='K')
quad((*aw.at(0, 1.5), 3.2), (*aw.at(aw.L, 1.5), 3.2), (*aw.at(aw.L, 0), 3.75), (*aw.at(0, 0), 3.75), 'awning')

finish('mccroskey_hall', MATS, __file__, high=9.0, floor=0.0)
