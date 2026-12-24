# Builds the Quality Inn Paradise Creek on Southeast Bishop Boulevard for Pullman Live (decision 0232): its true
# shape from its outline and the lidar ground, matched to six listing photos and the aerial view.
#
# From the photos:
#   - two storeys (not the three it had here) of golden lap siding with a white band between them;
#   - white windows two by two, each room's pale air unit under its window;
#   - the big drive-through canopy: a gable with a flat top, white edges, a boarded ceiling that rises in the
#     middle, two broad posts, and between them a white brick planter full of yellow flowers on a yellow curb;
#   - behind it the lobby's windows with slanting ones over them, and the doors set back in a white frame;
#   - the roof sloping down to the lower west end, and the pair of tall fins with the green sign between;
#   - the pool's black fence, yellow shed and umbrella.
# From the aerial view: the hipped roof, the chimney, the small porches on the south side.
# Estimates: the south side and east end, whose windows repeat the north side's, the west wall's windows; heights, from
# its two storeys.
# The sign has the name in plain letters, without the chain's emblem.
#
# usage: blender -b --python-exit-code 1 -P quality_inn.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Quality Inn" --grid 4 --margin 52
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/quality_inn.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hotel_kit import *

MATS = {
    'gold': ('siding', rgb(255, 200, 124)),
    'white': ('trim', rgb(242, 238, 228)),
    'soffit': ('siding', rgb(252, 246, 236)),
    'shingle': ('slate', rgb(96, 104, 110)),
    'ridge': ('trim', rgb(80, 87, 93)),
    'brick_white': ('brick', rgb(255, 254, 250)),
    'grille': ('trim', rgb(214, 208, 192)),
    'grille_dark': ('trim', rgb(150, 144, 130)),
    'yellow': ('trim', rgb(240, 196, 48)),
    'flower': ('trim', rgb(248, 206, 40)),
    'green': ('trim', rgb(30, 122, 112)),
    'word': ('lamp', rgb(250, 248, 240)),
    'word_gold': ('lamp', rgb(255, 214, 96)),
    'door': ('trim', rgb(84, 62, 48)),
    'frame': ('trim', rgb(236, 232, 222)),
    'bronze': ('trim', rgb(96, 74, 58)),
    'glass': ('glass', rgb(92, 116, 124)),
    'glass_dark': ('glass', rgb(56, 72, 80)),
    'kit': ('iron', rgb(196, 192, 184)),
    'line': ('iron', rgb(84, 88, 94)),
    'black': ('iron', rgb(50, 48, 48)),
    'concrete': ('trim', rgb(196, 190, 178)),
    'light': ('lamp', rgb(255, 238, 202)),
    'leaf': ('trim', rgb(74, 112, 58)),
}
H = Plan((1039.15, 1151.41), (1005.3, 1151.7), (1099.2, 1143.3))      # u along the north side from Bishop Boulevard, v south
L, D = 94.3, 19.9
F = 2.2                                  # the ground floor, level with the north lot
L2 = F + 2.72
EAVE = 7.3
SILL = [F + 0.95, L2 + 0.95]
FOOT[0] = 1.0
C0, C1 = 12.4, 28.1                      # the canopy


def inn_room(sd, s, z, k, raised=True, w=1.8, units=1):
    """A window with its panes and the air unit under it."""
    room(sd, s, z, w=w, h=1.22, frame='white', glass='glass' if k % 4 else 'glass_dark', rim=0.16, raised=raised, grid=2 if raised else 0)
    for j in range(units):
        c = s + (0.35 if units == 1 else (-0.55, 0.55)[j])
        box(sd, c - 0.48, c + 0.48, 0, 0.14, z - 0.6, z - 0.2, 'grille', skip='KB')
        face(sd, c - 0.4, c + 0.4, z - 0.5, z - 0.3, 'grille_dark', 0.15)


def band(sd, s0=0.0, s1=None, out=0.0):
    box(sd, s0, sd.L if s1 is None else s1, out, out + 0.07, L2 - 0.22, L2 + 0.14, 'white', skip='K')


# ---- 1. the long walls ----------------------------------------------------------------------------------------------------------
PAIRS = [29.7 + 6.9 * k + d for k in range(9) for d in (0, 2.6)] + [91.8]
north = H.side(L, 0, C1, 0)
holed(north, ZB, EAVE, (), 'gold')
band(north)
for k, u in enumerate(PAIRS):
    for z in SILL:
        inn_room(north, L - u, z, k + int(z), units=1)
for u in (47.8, 75.4):                   # broad flat pilasters part the long wall
    box(north, L - u - 0.45, L - u + 0.45, 0, 0.18, 0.6, EAVE - 0.1, 'gold', skip='KTB')
south = H.side(0, D, L, D)
holed(south, ZB, 5.4, (), 'gold')
holed(south, 5.4, EAVE, (), 'gold', 6.1)
poly([(*south.a, 5.4), (*south.at(6.1), 5.4), (*south.at(6.1), EAVE)], 'gold')
band(south)
SP = [(9.0, 0), (11.6, 0)] + [(u, 0) for u in (22.8, 25.4)] + [(u, 0) for u in PAIRS]
for k, (u, _) in enumerate(SP):
    for z in SILL:
        inn_room(south, u, z, k * 3 + int(z), raised=False)
east = H.side(L, D, L, 0)
holed(east, ZB, EAVE, (), 'gold')
band(east)
for sd in (east,):
    for z in SILL:
        for s in (4.0, 16.0):
            room(sd, s, z, w=1.7, h=1.22, frame='white', rim=0.16)
    room(sd, 10, SILL[1], w=1.3, h=1.22, frame='white', rim=0.16, glass='glass_dark')
    zz = ground(*sd.at(10, 1.5))
    face(sd, 9.35, 10.65, F, F + 2.3, 'white', 0.03)
    face(sd, 9.5, 10.5, F, F + 2.15, 'door', 0.05)
    n = max(1, round((F - zz) / 0.2))
    for k in range(n):                   # the steps down to the ground
        box(sd, 8.9, 11.1, 0.32 * k, 0.32 * (k + 1) + 0.6 * (k == 0), zz - 0.6, F - 0.02 - 0.2 * k, 'concrete', skip='BK')
# the west end is lower: the roof comes down to it past the upper floor, and deep pilasters part its wall
P, O = 0.3, 0.8                          # the roof's slope and its eaves
UH = 6.1                                 # where the roof starts down
slope = lambda u: EAVE - P * max(0, UH - u)
west = H.side(0, 0, 0, D)
holed(west, ZB, slope(0), (), 'gold')
for k in range(8):
    s = 1.3 + 2.5 * k
    box(west, s - 0.22, s + 0.22, 0, 0.6, ZB, slope(0), 'gold', skip='KTB')
for s in (5.05, 10.05, 15.05):
    room(west, s, F + 0.95, w=1.1, h=1.3, frame='white', rim=0.14, grid=2)


def porch(sd, s, w, out, z, posts=True):
    """A small gabled roof over a side door."""
    p0, p1 = sd.at(s - w / 2, out), sd.at(s + w / 2, out)
    q0, q1 = sd.at(s - w / 2), sd.at(s + w / 2)
    pm, qm = sd.at(s, out), sd.at(s)
    r = w * 0.2
    up([(*p0, z), (*pm, z + r), (*qm, z + r), (*q0, z)], 'shingle')
    up([(*p1, z), (*pm, z + r), (*qm, z + r), (*q1, z)], 'shingle')
    f = sd.part(s - w / 2, s + w / 2, out)
    poly([(*f.a, z - 0.2), (*f.b, z - 0.2), (*f.b, z), (*f.at(f.L / 2), z + r), (*f.a, z)], 'white')
    for a, b in ((q0, p0), (p1, q1)):
        face(Side(a, b), 0, out, z - 0.2, z, 'white')
    poly([(*q0, z - 0.2), (*q1, z - 0.2), (*p1, z - 0.2), (*p0, z - 0.2)], 'soffit')
    if posts:
        for x in (s - w / 2 + 0.2, s + w / 2 - 0.2):
            p = sd.at(x, out - 0.2)
            post(p, ground(*p) - 0.5, z - 0.19, 0.24, 'gold', sd.t)


s = L - 61.95
porch(north, s, 3.4, 2.2, F + 2.6)
face(north, s - 0.95, s + 0.95, F - 0.05, F + 2.25, 'white', 0.03)
for a in (-0.82, 0.05):
    face(north, s + a, s + a + 0.77, F, F + 2.12, 'glass', 0.05)
for u in (4.6, 17.9):                    # and the two on the south side, up their steps
    porch(south, u, 2.8, 1.9, F + 2.55)
    face(south, u - 0.62, u + 0.62, F - 0.02, F + 2.25, 'white', 0.03)
    face(south, u - 0.48, u + 0.48, F, F + 2.12, 'door', 0.05)
    g = ground(*south.at(u, 2.4))
    for k in range(5):
        box(south, u - 1.2, u + 1.2, 0.3 * k + (1.1 if k else 0), 0.3 * (k + 1) + 1.1, g - 0.5, F - 0.03 - 0.2 * k, 'concrete', skip='BK')

# ---- 2. the west end's front, its pilaster and the sign between its fins --------------------------------------------------------------
nw = H.side(C0, 0, 0, 0)
holed(nw, ZB, slope(0), (), 'gold')
poly([(*nw.at(0), slope(0)), (*nw.b, slope(0)), (*nw.at(C0 - UH), EAVE), (*nw.a, EAVE)], 'gold')
band(nw)
for u in (10.9, 8.5):
    inn_room(nw, C0 - u, SILL[1], int(u))
inn_room(nw, C0 - 9.5, SILL[0], 3, w=2.6, units=2)
room(nw, C0 - 3.95, F + 0.85, w=1.9, h=1.4, frame='white', rim=0.16, grid=2)
box(nw, C0 - 6.75, C0 - 6.15, 0, 0.3, ZB, EAVE - 0.05, 'gold', skip='KTB')
box(nw, C0 - 6.8, C0 - 6.1, 0.3, 0.36, L2 - 0.22, L2 + 0.14, 'white', skip='K')
face(nw, C0 - 5.9, C0 - 5.1, F, F + 2.05, 'door', 0.05)
box(nw, C0 - 7.4, C0 - 4.6, 0.0, 1.7, ZB, F + 1.05, 'gold', skip='BK')
FT = 7.65
for u0, u1, deep in ((1.95, 2.3, 1.25), (-0.55, 0.4, 0.45)):      # one narrow and deep, the other broad
    box(nw, C0 - u1, C0 - u0, -0.4, deep, ZB, FT, 'gold', skip='B')
    box(nw, C0 - u1 - 0.02, C0 - u0 + 0.02, deep, deep + 0.03, L2 - 0.22, L2 + 0.14, 'white', skip='K')
box(nw, C0 - 1.95, C0 - 0.4, -0.3, 0.25, ZB, FT - 0.45, 'gold', skip='BLR')
face(nw, C0 - 1.95, C0 - 0.4, L2 - 0.22, L2 + 0.14, 'white', 0.29)
sg = C0 - 0.95
box(nw, sg - 0.9, sg + 0.9, 0.75, 1.2, F + 2.5, F + 4.6, 'green', skip='')
tube(nw.at(sg - 0.4, 0.98), 0.07, F + 4.45, F + 4.62, 'black', n=5)
text(nw, sg, 1.23, F + 3.5, 'Quality', 0.46, 'word', width=1.4)
text(nw, sg, 1.23, F + 3.0, 'INN', 0.26, 'word', width=0.56)

# ---- 3. the roof ---------------------------------------------------------------------------------------------------------------------
half = (D + 2 * O) / 2
R = lambda u, v, z: (*H(u, v), z)
z0 = EAVE + 0.12
zw = z0 - P * (UH + O)                   # its west eaves
A, B = R(UH + half, D / 2, z0 + P * half), R(L + O - half, D / 2, z0 + P * half)
c = [R(UH, -O, z0), R(L + O, -O, z0), R(L + O, D + O, z0), R(UH, D + O, z0)]
w0, w1 = R(-O, -O, zw), R(-O, D + O, zw)
up([c[0], c[1], B, A], 'shingle')
up([c[1], c[2], B], 'shingle')
up([c[2], c[3], A, B], 'shingle')
up([w1, w0, c[0], A, c[3]], 'shingle')


def capping(pairs):
    for p, q in pairs:
        p, q = Vector(p), Vector(q)
        n = Vector((q.y - p.y, p.x - q.x, 0)).normalized() * 0.2
        for sg_ in (1, -1):
            up([p + UP * 0.07, q + UP * 0.07, q + n * sg_ - UP * 0.02, p + n * sg_ - UP * 0.02], 'ridge')


capping([(A, B), (A, c[0]), (A, c[3]), (B, c[1]), (B, c[2])])


def eaves(points):
    """The white edge along the roof, and the soffit back to the wall, following its slope."""
    for p, q in zip(points, points[1:]):
        p, q = Vector(p), Vector(q)
        n = Vector((p.y - q.y, q.x - p.x, 0)).normalized() * (O + 0.4)      # inwards
        quad(p - UP * 0.28, q - UP * 0.28, q + UP * 0.01, p + UP * 0.01, 'white')
        quad(p + n - UP * 0.28, q + n - UP * 0.28, q - UP * 0.28, p - UP * 0.28, 'soffit')


eaves([c[3], w1, w0, c[0], R(C0 - 0.7, -O, z0)][::-1])
sweep([tuple(H(*q)) for q in ((C1, -O), (L + O, -O), (L + O, D + O), (UH, D + O))][::-1],
      [(-O - 0.4, EAVE - 0.16), (0, EAVE - 0.16), (0, EAVE + 0.13)], ['soffit', 'white'])
q = H.side(24.6, 3.4, 23.4, 3.4)         # the chimney over the lobby
box(q, 0, 1.2, -0.45, 0.45, 8.0, 10.7, 'white', skip='B')
box(q, 0.1, 1.1, -0.35, 0.35, 10.7, 10.85, 'line', skip='B')
for u, v in ((40, 7), (58, 13.5), (77, 6.5), (87, 12)):
    zt = z0 + P * (min(v, D - v) + O)
    tube(H(u, v), 0.14, zt - 0.2, zt + 0.6, 'kit', n=6)

# ---- 4. the lobby's front, under the canopy -------------------------------------------------------------------------------------------
SL, SH = 5.55, 6.5                       # the canopy's ceiling: at its sides, and in the middle
UA, UB = 16.8, 23.7                      # where it is level


def ceiling(u):
    return SL + (SH - SL) * min(1, max(0, (u - C0) / (UA - C0)), max(0, (C1 - u) / (C1 - UB)))


lob = H.side(C1, 0, C0, 0)
S_ = lambda u: C1 - u
RC = (S_(20.3), S_(14.5), F, F + 2.65)
W1, W2 = (S_(25.7), S_(23.4), F + 0.75, F + 2.3), (S_(23.0), S_(20.7), F + 0.75, F + 2.3)
holed(lob, ZB, SH + 0.9, [RC, W1, W2], 'gold', lifts=False)
for w in (W1, W2):
    glazing(lob, *w, 2, 1, frame='white', wall_mat='white', bar=0.11)
    box(lob, w[1] - 1.1, w[1] - 0.05, 0, 0.12, F + 0.2, F + 0.62, 'grille', skip='KB')
for u0, u1, h0, h1 in ((25.7, 23.4, 0.42, 1.0), (23.0, 20.7, 1.0, 0.42)):      # the slanting windows over them
    a, b, z = S_(u0), S_(u1), F + 2.62
    for grow, mt, o in ((0.13, 'white', 0.03), (0, 'glass_dark', 0.06)):
        p, q = lob.at(a - grow, o), lob.at(b + grow, o)
        quad((*p, z - grow), (*q, z - grow), (*q, z + h1 + grow), (*p, z + h0 + grow), mt)
opening(lob, *RC, 1.7, 'gold', sill='concrete')
for a, b, c_, d in ((RC[0] - 0.12, RC[0] + 0.02, F, F + 2.77), (RC[1] - 0.02, RC[1] + 0.12, F, F + 2.77), (RC[0], RC[1], F + 2.63, F + 2.77)):
    face(lob, a, b, c_, d, 'white', 0.05)
inner = H.side(20.3, 1.7, 14.5, 1.7)
holed(inner, F, F + 2.65, (), 'gold', lifts=False)
slant = Side(lob.at(RC[0], -0.15), inner.at(2.7, 0.05))
holed(slant, F, F + 2.65, [(0.3, slant.L - 0.2, F + 0.75, F + 2.3)], 'gold', lifts=False)
glazing(slant, 0.3, slant.L - 0.2, F + 0.75, F + 2.3, 3, 1, frame='white', wall_mat='white')
glazing(inner, 2.95, 4.85, F, F + 2.2, 2, [0.45], frame='bronze', reveal=False, depth=-0.03, glass='glass')
face(inner, 4.95, 5.6, F + 0.1, F + 2.2, 'glass_dark', 0.05)
box(lob, S_(13.9), S_(13.0), 0, 0.35, ZB, SL + 0.4, 'gold', skip='KTB')
for u in (15.6, 17.4, 19.2):
    q = H(u, 0.8)
    poly([(q.x - .12, q.y + .12, F + 2.63), (q.x + .12, q.y + .12, F + 2.63), (q.x + .12, q.y - .12, F + 2.63), (q.x - .12, q.y - .12, F + 2.63)], 'light')

# ---- 5. the canopy --------------------------------------------------------------------------------------------------------------------
VF, VO = -10.3, -11.0                    # its front wall, and the front edge of its roof
CE, CT = EAVE, 9.05                      # its eaves and its flat top
E0, E1 = C0 - 0.75, C1 + 0.75
prof = [(E0, CE), (UA, CT), (UB, CT), (E1, CE)]
for (a, za), (b, zb) in zip(prof, prof[1:]):
    va, vb = ((za - EAVE) / P - O if za > CE else -O), ((zb - EAVE) / P - O if zb > CE else -O)
    up([R(a, VO, za + 0.12), R(b, VO, zb + 0.12), R(b, vb + 0.4, zb + 0.12), R(a, va + 0.4, za + 0.12)], 'shingle')
    p, q = Vector(R(b, VO, zb)), Vector(R(a, VO, za))        # the white edge along its front
    quad(p - UP * 0.3, q - UP * 0.3, q + UP * 0.13, p + UP * 0.13, 'white')
    n = H.v * (VF - VO)
    quad(Vector((*(q.to_2d() + n), q.z - 0.3)), q - UP * 0.3, p - UP * 0.3, Vector((*(p.to_2d() + n), p.z - 0.3)), 'soffit')
roof_at = lambda u: CE + (CT - CE) * min(1, max(0, (u - E0) / (UA - E0)), max(0, (E1 - u) / (E1 - UB)))
fr = H.side(C1, VF, C0, VF)
us = [C1, UB, UA, C0]
for a, b in zip(us, us[1:]):             # its front: boards between the roof and the ceiling, white along the ceiling
    p, q = H(a, VF), H(b, VF)
    quad((*p, ceiling(a) + 0.32), (*q, ceiling(b) + 0.32), (*q, roof_at(b) - 0.2), (*p, roof_at(a) - 0.2), 'gold')
    o = -H.v * 0.06
    quad((*(p + o), ceiling(a)), (*(q + o), ceiling(b)), (*(q + o), ceiling(b) + 0.34), (*(p + o), ceiling(a) + 0.34), 'white')
    quad((*H(a, VF - 0.06), ceiling(a)), (*H(a, 0), ceiling(a)), (*H(b, 0), ceiling(b)), (*H(b, VF - 0.06), ceiling(b)), 'soffit')
for sd in (H.side(C1, 0, C1, VF), H.side(C0, VF, C0, 0)):
    face(sd, 0, sd.L, SL + 0.32, CE - 0.1, 'gold')
    face(sd, 0, sd.L, SL, SL + 0.34, 'white', 0.05)
for u, s in ((E0, 1), (E1, -1)):         # its side eaves
    a, b = (H(u, VO), H(u, -O)) if s > 0 else (H(u, -O), H(u, VO))
    e = Side(a, b)
    face(e, 0, e.L, CE - 0.16, CE + 0.13, 'white')
    w = 0.8
    quad((*e.at(0, -w), CE - 0.16), (*e.at(e.L, -w), CE - 0.16), (*e.b, CE - 0.16), (*e.a, CE - 0.16), 'soffit')
g0 = min(ground(*H(u, -9.4)) for u in (13, 20, 27))
g1 = max(ground(*H(u, -9.4)) for u in (13, 20, 27))
for u in (14.2, 26.3):                   # its two broad posts
    q = H.side(u + 0.6, -9.9, u - 0.6, -9.9)
    box(q, 0, 1.2, -1.2, 0, g0 - 0.6, SL + 0.32, 'gold', skip='TB')
yb = H.side(27.3, -10.3, 13.2, -10.3)
box(yb, 0, yb.L, -2.0, 0, g0 - 0.6, g1 + 0.16, 'yellow', skip='B')
pl = H.side(25.7, -9.95, 14.8, -9.95)
box(pl, 0, pl.L, -0.95, 0, g1, g1 + 1.05, 'brick_white', skip='TB')
up([(*p, g1 + 1.0) for p in H.ring(14.8, 25.7, -9.95, -9.0)], 'leaf')
for k in range(12):                      # the yellow flowers in it
    q = H(15.4 + 0.88 * k, -9.55 + 0.12 * (k % 2))
    tube(q, 0.36, g1 + 0.98, g1 + 1.3, 'flower' if k % 5 else 'leaf', n=5, r1=0.16, turn=k)
for u, v in ((13.0, -10.6), (27.6, -10.6), (27.6, -8.4)):
    q = H(u, v)
    tube(q, 0.1, ground(*q) - 0.3, ground(*q) + 1.1, 'yellow', n=6)
for u in (18.2, 22.4):
    for v in (-7.6, -3.4):
        q = H(u, v)
        poly([(q.x - .16, q.y + .16, SH - 0.02), (q.x + .16, q.y + .16, SH - 0.02), (q.x + .16, q.y - .16, SH - 0.02), (q.x - .16, q.y - .16, SH - 0.02)], 'light')
dp = H.side(27.0, -9.9, 26.9, -9.9)      # the rainwater pipe down the near post
box(dp, 0, 0.12, 0, 0.1, g0, SL + 0.4, 'white', skip='KTB')

# ---- 6. the bench and the shrubs ---------------------------------------------------------------------------------------------------------
bn = H.side(25.4, -0.7, 23.8, -0.7)
z = ground(*bn.a) + 0.12
box(bn, 0, 1.6, -0.45, 0, z + 0.4, z + 0.46, 'black', skip='')
box(bn, 0, 1.6, -0.5, -0.45, z + 0.5, z + 0.95, 'black', skip='')
for s in (0.1, 1.5):
    box(bn, s - 0.04, s + 0.04, -0.48, 0, z - 0.2, z + 0.42, 'black', skip='TB')
for i, (u, v, r, h) in enumerate([(29.4, -0.95, 0.7, 1.2), (31.3, -1.0, 0.95, 1.6), (34.4, -1.0, 1.0, 1.5), (38, -0.9, 0.6, 0.9), (45, -0.9, 0.7, 1.0), (54.5, -0.9, 0.7, 1.0),
                                  (69, -0.9, 0.7, 1.0), (82, -0.9, 0.7, 1.1), (-3.0, -1.6, 1.5, 3.3), (-3.4, 2.6, 1.4, 2.2), (-2.6, 7, 1.0, 1.4)]):
    q = H(u, v)
    bush(q, r, ground(*q) - 0.15, h, 'leaf', seed=i * 1.9)

# ---- 7. the pool's yellow shed, its umbrella and the black fence round it --------------------------------------------------------------
m = lambda x, z: (x - 1039.15, 1151.41 - z)
sh = [m(*q) for q in ((1095.2, 1124.4), (1095.4, 1126.2), (1097.9, 1126.0), (1097.7, 1124.2))]
g = ground(*sh[1]) + 0.1
for k, (a, b) in enumerate(zip(sh, sh[1:] + sh[:1])):
    sd = Side(a, b)
    face(sd, 0, sd.L, g - 0.6, g + 2.0, 'gold')
    if k % 2:                            # its two gables; the door is in the one by the water
        poly([(*a, g + 2.0), (*b, g + 2.0), (*sd.at(sd.L / 2), g + 2.6)], 'gold')
        if k > 1:
            continue
        face(sd, 0.55, 1.35, g, g + 1.85, 'white', 0.03)
        face(sd, 1.4, 2.2, g, g + 1.85, 'yellow', 0.03)
f_, b_ = Side(sh[1], sh[2]), Side(sh[0], sh[3])
r0, r1 = f_.at(f_.L / 2, 0.2), b_.at(b_.L / 2, -0.2)
for e, o in ((-0.15, 0), (f_.L + 0.15, 0)):
    up([(*r0, g + 2.7), (*r1, g + 2.7), (*b_.at(e, -0.2), g + 1.98), (*f_.at(e, 0.2), g + 1.98)], 'shingle')
p = Vector(m(1099.2, 1126.6))
tube(p, 0.04, g - 0.1, g + 2.4, 'black', n=5)
tube(p, 1.35, g + 2.0, g + 2.5, 'soffit', n=8, r1=0.05)
yard = [m(1091.5, 1140.8), m(1091.2, 1124.3), m(1100.1, 1123.3), m(1101.4, 1139.0), m(1099.7, 1141.4)]
fence(yard, max(ground(*q) for q in yard) - 0.02, 1.7, 'black', step=0.6)

finish('quality_inn', MATS, __file__, high=7.0, floor=0.5)
