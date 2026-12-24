# Builds Regency Pullman on Southwest Center Street for Pullman Live (decision 0232): the senior living building, to
# its true shape from its outline and the lidar ground, matched to photos of its front and its court and the aerial view.
#
# From the photos (the front from the northeast, and the garden court looking north):
#   - two storeys: dark brown lap siding below, pale boards and battens above, white windows over their air units;
#   - gables at the corners with a round vent, their dark ground storey flaring out at the foot;
#   - the two narrower dark gables either side of the entrance, brown to the top;
#   - the long shingled canopy over the drive, on dark posts standing on pale flared feet;
#   - in the court: the wide gable over three tall windows and a lean-to roof, and two hipped porches on tan posts.
# From the aerial view: the ring of hipped roofs round the court, the two sunken white roofs behind the front with
# their units, and where the small gables stand along the sides.
# Estimates: the east, west and south sides (windows and gables repeat the front's) and all heights.
#
# usage: blender -b --python-exit-code 1 -P regency_pullman.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Regency Pullman" --grid 4 --margin 24
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/regency_pullman.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hotel_kit import *

MATS = {
    'brown': ('siding', rgb(144, 131, 126)),
    'pale': ('trim', rgb(242, 235, 222)),
    'batten': ('trim', rgb(220, 212, 197)),
    'tan': ('siding', rgb(156, 144, 128)),
    'white': ('trim', rgb(240, 236, 226)),
    'frame': ('trim', rgb(240, 238, 230)),
    'grille': ('trim', rgb(198, 194, 184)),
    'fascia': ('trim', rgb(136, 118, 100)),
    'soffit': ('trim', rgb(206, 194, 172)),
    'shingle': ('slate', rgb(122, 129, 134)),
    'ridge': ('trim', rgb(88, 96, 98)),
    'flat': ('flat_roof', rgb(236, 234, 226)),
    'post': ('trim', rgb(88, 72, 62)),
    'post_tan': ('trim', rgb(176, 156, 130)),
    'glass': ('glass', rgb(92, 116, 124)),
    'glass_dark': ('glass', rgb(56, 72, 80)),
    'kit': ('iron', rgb(196, 194, 188)),
    'line': ('iron', rgb(84, 88, 94)),
    'black': ('iron', rgb(58, 54, 52)),
    'wood': ('wood', rgb(186, 132, 84)),
    'light': ('lamp', rgb(255, 240, 208)),
    'word': ('trim', rgb(240, 236, 226)),
    'leaf': ('trim', rgb(88, 132, 64)),
    'leaf2': ('trim', rgb(116, 144, 128)),
    'trunk': ('trim', rgb(118, 92, 70)),
}
H = Plan((-1905.09, 1064.29), (-1929.7, 1046.8), (-1879.5, 1048.5))   # u along the front from its west corner, v south
F = 0.42
L2 = F + 3.0                             # where the dark siding ends and the pale boards begin
E = F + 6.0                              # the eaves
RISE = 3.9
R = E + RISE
FOOT[0] = 0.0
SILL = [F + 0.85, L2 + 0.75]
W0, W1, X0, X1 = 0.0, 50.2, -4.4, 53.2   # the front half's sides, and the wider back half's
VS, VB = 37.2, 79.0                      # where it widens, and the back wall
C0, C1, D0, D1 = 17.2, 31.0, 11.7, 35.5  # the court: its narrow end and its wide one
VC, VD, VE = 30.0, 38.5, 60.0


def wall(side, low='brown', s0=0.0, s1=None, out=0.0, top=E):
    """Lap siding below, boards and battens above, a pale band between."""
    s1 = side.L if s1 is None else s1
    holed(side, ZB, L2, (), low, s0, s1, out=out)
    holed(side, L2, top, (), 'pale', s0, s1, out=out)
    face(side, s0, s1, L2 - 0.09, L2 + 0.09, 'batten', out + 0.03)
    n = max(1, round((s1 - s0) / 1.4))
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        face(side, s - 0.035, s + 0.035, L2 + 0.09, top, 'batten', out + 0.02)


K = [0]


def windows(side, spots, out=0.0, raised=True, w=1.7, ac=True):
    for s in spots:
        for z in SILL:
            K[0] += 1
            room(side, s, z, w=w, h=1.45, out=out, raised=raised, frame='frame', glass='glass' if K[0] % 4 else 'glass_dark')
            if ac:
                box(side, s - 0.5, s + 0.5, out, out + 0.16, z - 0.58, z - 0.2, 'grille', skip='KB') if raised else face(side, s - 0.5, s + 0.5, z - 0.58, z - 0.2, 'grille', out + 0.03)


def gable(side, s, w, out, back, rise, low='brown', high='pale', win=1.9, flare=0.0, vent=True, raised=True, over=0.55, hip=0.0):
    """A gable standing out from a wall: its front, cheeks and roof, which runs `back` metres into the main one.
    `hip` slopes its back end down over that many metres, where the main roof is too low to meet its ridge."""
    a, b = s - w / 2, s + w / 2
    f = side.part(a, b, out)
    mid = side.at(s, out)
    if flare:                            # the foot leans out all round
        lo = side.part(a - flare, b + flare, out + flare)
        g = min(ground(*lo.a), ground(*lo.b)) - 0.5
        quad((*lo.a, g), (*lo.b, g), (*f.b, F + 1.5), (*f.a, F + 1.5), low)
        p, q = side.at(a), side.at(b)
        quad((*side.at(a - flare, 0), g), (*lo.a, g), (*f.a, F + 1.5), (*p, F + 1.5), low)
        quad((*lo.b, g), (*side.at(b + flare, 0), g), (*q, F + 1.5), (*f.b, F + 1.5), low)
    foot = F + 1.5 if flare else ZB
    holed(f, foot, L2, (), low)
    holed(f, L2, E, (), high)
    slope = rise / (w / 2 + over)
    e = E + over * slope                 # the roof is already this high where it crosses the wall
    poly([(*f.a, E), (*f.b, E), (*f.b, e), (*mid, E + rise), (*f.a, e)], high)
    if high != low:
        face(f, 0, f.L, L2 - 0.09, L2 + 0.09, 'batten', 0.03)
        n = max(2, round(w / 1.3))
        for k in range(1, n):
            x = w * k / n
            face(f, x - 0.035, x + 0.035, L2 + 0.09, e + min(x, w - x) * slope * 0.98 - 0.05, 'batten', 0.02)
    for c in (Side(side.at(a), side.at(a, out)), Side(side.at(b, out), side.at(b))):
        holed(c, foot, L2, (), low)
        holed(c, L2, E, (), high)
    zr = E + rise
    n, tt = side.n, side.t
    at = lambda x, o, z: (*side.at(x, o), z)
    o1 = out + over
    for sg in (-1, 1):                   # the two slopes, their edges and undersides
        e = s + sg * (w / 2 + over)
        up([at(e, o1, E), at(s, o1, zr), at(s, hip - back, zr), at(e, -back if hip else -0.1, E)], 'shingle')
        v, k = (at(e, o1, E), at(s, o1, zr)) if sg < 0 else (at(s, o1, zr), at(e, o1, E))
        low_ = lambda p: (p[0], p[1], p[2] - 0.26)
        quad(low_(v), low_(k), k, v, 'fascia')
        i, j = [(p[0] - n.x * over, p[1] - n.y * over, p[2] - 0.26) for p in (v, k)]
        quad(i, j, low_(k), low_(v), 'soffit')
        p, q = (side.at(e, -0.1), side.at(e, o1)) if sg < 0 else (side.at(e, o1), side.at(e, -0.1))
        quad((*p, E - 0.26), (*q, E - 0.26), (*q, E), (*p, E), 'fascia')
        p, q = side.at(e, -0.1), side.at(e, o1)
        r, t_ = side.at(s + sg * w / 2, o1), side.at(s + sg * w / 2, -0.1)
        pts = [(*x, E - 0.26) for x in ((p, q, r, t_) if sg > 0 else (t_, r, q, p))]
        poly(pts, 'soffit')
    if hip:
        up([at(s - w / 2 - over, -back, E), at(s + w / 2 + over, -back, E), at(s, hip - back, zr)], 'shingle')
    if vent:
        z = E + rise * 0.38
        for rad, mt, o in ((0.52, 'white', 0.03), (0.38, 'grille', 0.05)):
            c = f.at(f.L / 2, o)
            poly([(*(c + f.t * rad * math.cos(2 * math.pi * k / 12)), z + rad * math.sin(2 * math.pi * k / 12)) for k in range(12)], mt)
    if win:
        for z in SILL:
            room(side, s, z, w=win, h=1.5, out=out, raised=raised, frame='frame', panes=3 if win > 2.1 else 2)


# ---- 1. the front ----------------------------------------------------------------------------------------------------------------
north = H.side(W1, 0, W0, 0)
s_ = lambda u: W1 - u
wall(north, s1=s_(33.4))
wall(north, s0=s_(18.2))
holed(north, ZB, E, (), 'brown', s_(28.4), s_(23.2), lifts=False)
gable(north, s_(46.6), 7.2, 0.7, 9.0, RISE, win=2.0, flare=0.45, hip=4.6)
gable(north, s_(3.6), 7.2, 0.7, 9.0, RISE, win=2.0, flare=0.45, hip=4.6)
windows(north, [s_(u) for u in (41.8, 38.2, 35.1, 16.0, 12.7, 9.0)])
for u in (30.9, 20.7):                 # the dark gables either side of the entrance
    gable(north, s_(u), 5.2, 2.5, 4.9, 2.75, high='brown', win=2.4, hip=1.6)
for u in (33.5, 18.1):
    sd = H.side(u, 0, u, -2.5) if u > 25 else H.side(u, -2.5, u, 0)
    room(sd, 1.25, SILL[0], w=0.8, h=1.4, panes=1, frame='frame')
# the way in, under the canopy
for u in (27.6, 24.0):
    room(north, s_(u), F + 0.5, w=0.95, h=1.75, panes=1, frame='frame')
a, b = s_(26.85), s_(24.75)
face(north, a - 0.14, b + 0.14, F - 0.3, F + 2.95, 'white', 0.03)
for k in range(2):
    x = a + (b - a) * k / 2
    face(north, x + 0.06, x + (b - a) / 2 - 0.06, F + 0.05, F + 2.15, 'glass', 0.05)
    face(north, x + 0.06, x + (b - a) / 2 - 0.06, F + 2.28, F + 2.82, 'glass_dark', 0.05)
text(north, s_(25.8), 0.05, F + 3.35, 'REGENCY PULLMAN', 0.34, 'word', width=4.2)

# ---- 2. the canopy --------------------------------------------------------------------------------------------------------------
CU0, CU1, CM, VF = 21.6, 30.0, 25.8, -16.2
CE, CR = F + 3.55, F + 6.15
for u, s in ((CU0, 1), (CU1, -1)):
    up([(*H(u, VF), CE), (*H(CM, VF), CR), (*H(CM, 0.6), CR), (*H(u, 0.6), CE)], 'shingle')
    sd = H.side(CU0, VF, CU0, 0) if s > 0 else H.side(CU1, 0, CU1, VF)
    face(sd, 0, sd.L, CE - 0.42, CE, 'fascia')
fr = H.side(CU1, VF, CU0, VF)
poly([(*fr.a, CE - 0.42), (*fr.b, CE - 0.42), (*fr.b, CE), (*H(CM, VF), CR), (*fr.a, CE)], 'fascia')
poly([(*H(CU0 + 1.2, VF - 0.03), CE + 0.05), (*H(CM, VF - 0.03), CR - 0.55), (*H(CU1 - 1.2, VF - 0.03), CE + 0.05)], 'pale')
poly([(*H(*q), CE - 0.42) for q in ((CU1, VF), (CU1, 0), (CU0, 0), (CU0, VF))], 'soffit')
for u in (22.9, 28.7):
    for v in (-14.9, -4.2):
        p = H(u, v)
        g = ground(*p)
        for r0, z0, r1, z1 in ((0.78, g - 0.5, 0.5, g + 1.05),):               # the flared foot
            c = [(1, 1), (1, -1), (-1, -1), (-1, 1)]
            lo = [p + H.u * x * r0 + H.v * y * r0 for x, y in c]
            hi = [p + H.u * x * r1 + H.v * y * r1 for x, y in c]
            for i in range(4):
                j = (i + 1) % 4
                quad((*lo[i], z0), (*lo[j], z0), (*hi[j], z1), (*hi[i], z1), 'white')
            up([(*q, z1) for q in hi], 'white')
        for dx, dy in ((-0.24, -0.24), (0.24, -0.24), (-0.24, 0.24), (0.24, 0.24)):
            post(p + H.u * dx + H.v * dy, g + 1.0, CE - 0.7, 0.24, 'post', H.u)
        post(p, g + 1.0 + 1.55, CE - 0.4, 0.86, 'post', H.u)
for v in (-13, -8.5, -4):
    q = H(CM, v)
    poly([(q.x - .2, q.y + .2, CE - 0.44), (q.x + .2, q.y + .2, CE - 0.44), (q.x + .2, q.y - .2, CE - 0.44), (q.x - .2, q.y - .2, CE - 0.44)], 'light')

# ---- 3. the other outside walls ----------------------------------------------------------------------------------------------------
east0, east1 = H.side(W1, VS, W1, 0), H.side(X1, VB, X1, VS)
west0, west1 = H.side(W0, 0, W0, VS), H.side(X0, VS, X0, VB)
back = H.side(X0, VB, X1, VB)
for sd in (east0, east1, west0, west1, back, H.side(X1, VS, W1, VS), H.side(W0, VS, X0, VS)):
    wall(sd)
for sd, first, gs in ((east0, 32.9, (32.9, 14.5)), (west0, 4.3, (4.3, 22.7)), (east1, 0, (10.0, 28.5)), (west1, 0, (13.3, 31.8)), (back, 0, (10.5, 28.8, 47.1))):
    for g in gs:
        corner = first and g == first
        gable(sd, g, 7.6 if corner else 5.6, 0.7 if corner else 0.6, 9.0 if corner else 7.0, RISE if corner else 2.7, win=1.9, flare=0.45 if corner else 0, raised=False, hip=4.6 if corner else 0)
    n = int((sd.L - 2.4) / 3.35)
    spots = [1.9 + (sd.L - 3.8) * k / n for k in range(n + 1)]
    windows(sd, [s for s in spots if all(abs(s - g) > (5.1 if first and g == first else 4.0) for g in gs)], raised=False)
for sd, s in ((east1, 19.2), (west1, 22.5), (back, 19.6)):   # a door on each side
    face(sd, s - 0.6, s + 0.6, F - 0.3, F + 2.25, 'white', 0.05)
    face(sd, s - 0.48, s + 0.48, F - 0.3, F + 2.12, 'glass_dark', 0.07)

# ---- 4. the garden court ---------------------------------------------------------------------------------------------------------------
cn = H.side(C0, VC, C1, VC)
court = [H.side(C1, VC, C1, VD), H.side(C1, VD, D1, VD), H.side(D1, VD, D1, VE), H.side(D1, VE, D0, VE), H.side(D0, VE, D0, VD), H.side(D0, VD, C0, VD), H.side(C0, VD, C0, VC)]
for sd in court:
    wall(sd, low='tan')
wall(cn, low='tan')
for sd, spots in ((court[0], (2.4, 6.0)), (court[6], (2.5, 6.1)), (court[2], (3.4, 7.4, 11.4, 15.4, 18.6)), (court[4], (2.9, 6.1, 10.1, 14.1, 18.1)), (court[3], (3.2, 7.4, 16.4, 20.6))):
    windows(sd, spots)
g0 = court[3]
gable(g0, g0.L / 2, 5.6, 0.6, 5.6, 2.7, low='tan', win=1.9)
# its north end: the wide gable, the three tall windows, the lean-to roof and the doors
M = cn.L / 2
gable(cn, M, 9.6, 0.5, 7.4, 2.5, low='tan', win=0, vent=False)
for d in (-2.7, 0, 2.7):
    room(cn, M + d, L2 + 0.75, w=1.75, h=1.95, out=0.5, frame='frame')
lt = cn.part(M - 5.2, M + 5.2, 0.5)
up([(*lt.at(0), L2 + 0.5), (*lt.at(lt.L), L2 + 0.5), (*lt.at(lt.L, 1.7), L2 - 0.3), (*lt.at(0, 1.7), L2 - 0.3)], 'shingle')
fl = lt.part(0, lt.L, 1.7)
face(fl, 0, fl.L, L2 - 0.55, L2 - 0.3, 'fascia')
poly([(*lt.at(0), L2 - 0.55), (*lt.at(0, 1.7), L2 - 0.55), (*lt.at(lt.L, 1.7), L2 - 0.55), (*lt.at(lt.L), L2 - 0.55)][::-1], 'soffit')
for x0, sg in ((0, 1), (lt.L, -1)):
    p, q = lt.at(x0), lt.at(x0, 1.7)
    pts = [(*p, L2 - 0.55), (*q, L2 - 0.55), (*q, L2 - 0.3), (*p, L2 + 0.5)]
    poly(pts if sg > 0 else pts[::-1], 'fascia')
for d in (-3.1, 3.1):
    room(cn, M + d, F + 0.5, w=1.9, h=1.75, out=0.5, frame='frame')
face(cn, M - 1.15, M + 1.15, F - 0.3, F + 2.5, 'white', 0.53)
for k in range(2):
    face(cn, M - 1.02 + 1.05 * k, M - 0.03 + 1.05 * k, F, F + 2.05, 'glass_dark', 0.55)
    face(cn, M - 1.02 + 1.05 * k, M - 0.03 + 1.05 * k, F + 2.13, F + 2.42, 'glass', 0.55)
for x in (0.4, 3.2, lt.L - 3.2, lt.L - 0.4):
    post(lt.at(x, 1.5), ground(*lt.at(x, 1.5)) - 0.4, L2 - 0.5, 0.26, 'post_tan', lt.t)
for u0, u1 in ((D0 - 0.0, C0 - 0.6), (C1 + 0.6, D1 + 0.0)):   # the hipped porches in its two corners
    v0, v1 = VD, VD + 2.6
    z = F + 2.75
    r = [H(u0, v0), H(u1, v0), H(u1, v1), H(u0, v1)]
    m0, m1 = H((u0 + u1) / 2, v0), H((u0 + u1) / 2, v0 + 1.0)
    up([(*r[0], z), (*r[3], z), (*m1, z + 0.95), (*m0, z + 0.95)], 'shingle')
    up([(*r[1], z), (*r[2], z), (*m1, z + 0.95), (*m0, z + 0.95)], 'shingle')
    up([(*r[2], z), (*r[3], z), (*m1, z + 0.95)], 'shingle')
    for sd in (H.side(u0, v1, u1, v1), H.side(u1, v1, u1, v0), H.side(u0, v0, u0, v1)):
        face(sd, 0, sd.L, z - 0.28, z, 'fascia')
    poly([(*q, z - 0.28) for q in r], 'soffit')
    q = H((u0 + 0.35) if u0 > 20 else (u1 - 0.35), v1 - 0.35)
    post(q, ground(*q) - 0.4, z - 0.26, 0.55, 'post_tan', H.u)
    wd = H.side(u0, VD, u1, VD)
    face(wd, wd.L / 2 - 0.5, wd.L / 2 + 0.5, F - 0.2, F + 2.1, 'white', 0.05)
    face(wd, wd.L / 2 - 0.4, wd.L / 2 + 0.4, F - 0.2, F + 2.02, 'glass_dark', 0.07)

# ---- 5. the roof: every eave at one height, every ridge at another -------------------------------------------------------------------
O = 0.6
P = lambda u, v, top=False: (*H(u, v), R if top else E)
RW, RE, SW, SE = 8.6, 40.6, 3.65, 44.35       # the ridges of the front half's wings, and of the back half's
NW, NE = P(W0 - O, -O), P(W1 + O, -O)
r1w, r2w, r1e, r2e = P(RW, VS - O, 1), P(SW, VS + 8.2, 1), P(RE, VS - O, 1), P(SE, VS + 8.2, 1)
rsw, rse = P(SW, 69.5, 1), P(SE, 69.5, 1)
e1w, e2w, e1e, e2e = P(W0 - O, VS - O), P(X0 - O, VS - O), P(W1 + O, VS - O), P(X1 + O, VS - O)
c1w, c2w, c1e, c2e = P(C0 + O, VD + O), P(D0 + O, VD + O), P(C1 - O, VD + O), P(D1 - O, VD + O)
d1, d2 = P(C0 + O, VC + O), P(C1 - O, VC + O)
c3w, c3e = P(D0 + O, VE - O), P(D1 - O, VE - O)
sw, se = P(X0 - O, VB + O), P(X1 + O, VB + O)
rmw, rme = P(RW, 22.3, 1), P(RE, 22.3, 1)
KF = RISE / (RW - W0 + O)                      # the front's slope, the same as the west side's
zf = lambda v: E + KF * (v + O)
WV0, WV1 = 4.9, 14.5                           # the sunken roofs, from front to back
WA0, WA1, WB0, WB1 = RW, 20.9, 27.0, RE
hv = RW - W0 + O - O
FACES_R = [
    [NW, P(RW, hv, 1), r1w, e1w], [NE, P(RE, hv, 1), r1e, e1e],
    [NW, NE, P(RE, hv, 1), (*H(RE, WV0), zf(WV0)), (*H(RW, WV0), zf(WV0)), P(RW, hv, 1)],
    [rmw, rme, P(RE, WV1, 1), P(RW, WV1, 1)],
    [d1, d2, rme, rmw], [d1, c1w, r1w, rmw], [d2, c1e, r1e, rme],
    [c1w, c2w, r1w], [c2w, r2w, r1w], [c1e, c2e, r1e], [c2e, r2e, r1e],
    [e1w, e2w, r2w], [e1w, r2w, r1w], [e1e, e2e, r2e], [e1e, r2e, r1e],
    [c2w, c3w, rsw, r2w], [c2e, c3e, rse, r2e], [c3w, c3e, rse, rsw],
    [e2w, sw, rsw, r2w], [e2e, se, rse, r2e], [sw, se, rse, rsw]]
for f in FACES_R:
    up(f, 'shingle')
for p, q in ((rmw, rme), (rmw, r1w), (rme, r1e), (r1w, r2w), (r1e, r2e), (r2w, rsw), (r2e, rse), (rsw, rse), (rsw, sw), (rse, se), (r2w, e2w), (r2e, e2e)):
    p, q = Vector(p), Vector(q)
    n = Vector((q.y - p.y, p.x - q.x, 0)).normalized() * 0.2
    for s in (1, -1):
        up([p + UP * 0.07, q + UP * 0.07, q + n * s - UP * 0.02, p + n * s - UP * 0.02], 'ridge')
outer = [NW, e1w, e2w, sw, se, e2e, e1e, NE]
inner = [d1, d2, c1e, c2e, c3e, c3w, c2w, c1w]


def eaves(loop, inside):
    """The fascia round a loop of eaves, and the soffit back to the wall."""
    pts = [Vector(p).to_2d() for p in loop]
    area = sum(p.x * q.y - q.x * p.y for p, q in zip(pts, pts[1:] + pts[:1]))
    if (area < 0) != inside:             # so that each side's outside is on its right
        pts = pts[::-1]
    line = [tuple(p) for p in pts]
    sides = [Side(a, b) for a, b in zip(line, line[1:] + line[:1])]
    for i, s in enumerate(sides):
        face(s, 0, s.L, E - 0.26, E + 0.01, 'fascia')
        quad((*s.at(0, -O - 0.05), E - 0.26), (*s.at(s.L, -O - 0.05), E - 0.26), (*s.b, E - 0.26), (*s.a, E - 0.26), 'soffit')


eaves(outer, False)
eaves(inner, True)
WZ = E + 0.7
UM = (WA1 + WB0) / 2
for u0, u1 in ((WA0, WA1), (WB0, WB1)):        # the two sunken white roofs with their units
    up([(*p, WZ) for p in H.ring(u0, u1, WV0, WV1)], 'flat')
    n_, s2 = H.side(u0, WV0, u1, WV0), H.side(RE if u1 == RE else UM, WV1, u0 if u0 == RW else UM, WV1)
    face(n_, 0, n_.L, WZ, zf(WV0), 'white')
    face(s2, 0, s2.L, WZ, R, 'white')
    for u in (u0, u1):
        if u in (RW, RE):                # the outer end follows the front slope up to the ridge
            pts = [(*H(u, WV0), WZ), (*H(u, WV1), WZ), (*H(u, WV1), R), (*H(u, hv), R), (*H(u, WV0), zf(WV0))]
            poly(pts[::-1] if u == RW else pts, 'white')
    for du, dv, w, h in ((2.4, 2.4, 1.4, 1.0), (5.2, 6.6, 1.7, 1.1), (8.2, 2.6, 1.5, 1.0), (10.6, 6.4, 1.3, 0.9), (2.6, 7.0, 1.2, 0.9)):
        q = H.side(u0 + du - 1, WV0 + dv, u0 + du + 1, WV0 + dv)
        unit(q, 1, 0, w, w * 0.85, WZ, h)
ZL, ZR = E + 2.7, E + 4.5                      # the ridged roof between them
V0, V1 = 3.4, 16.4
for u, s in ((WA1 - 0.25, 1), (WB0 + 0.25, -1)):
    up([(*H(u, V0), ZL), (*H(UM, V0), ZR), (*H(UM, V1), ZR), (*H(u, V1), ZL)], 'shingle')
    sd = H.side(WA1, V0, WA1, V1) if s > 0 else H.side(WB0, V1, WB0, V0)
    face(sd, 0, sd.L, WZ, ZL + 0.05, 'white')
for sd in (H.side(WB0 + 0.25, V0, WA1 - 0.25, V0), H.side(WA1 - 0.25, V1, WB0 + 0.25, V1)):
    poly([(*sd.a, E + 1.2), (*sd.b, E + 1.2), (*sd.b, ZL), (*sd.at(sd.L / 2), ZR), (*sd.a, ZL)], 'pale')
for u, v in ((5.6, 30), (6, 58), (1.6, 66), (43, 28), (47, 52), (20, 72), (33, 66), (12, 74)):
    q = H(u, v)
    tube(q, 0.16, E + 1.2, R + 0.2, 'kit', n=6)

# ---- 6. what grows and stands in the court --------------------------------------------------------------------------------------------------
def tree(p, h, r, seed):
    g = ground(*p)
    tube(p, 0.11, g - 0.2, g + 1.9, 'trunk', n=6, r1=0.08)
    for k, (f0, f1, w) in enumerate(((0.16, 0.6, 0.95), (0.36, 0.82, 0.85), (0.62, 1.0, 0.55))):      # loose clumps, one above another
        c = p + Vector((math.cos(seed + 2.2 * k), math.sin(seed + 2.2 * k))) * r * 0.22
        bush(c, r * w, g + h * f0, h * (f1 - f0), 'leaf', seed=seed + 3 * k)


for i, (u, v, h, r) in enumerate([(40.0, -2.1, 7.6, 1.15), (36.4, -2.1, 7.0, 1.2), (44.6, -3.0, 8.2, 1.3), (19.6, 35.5, 6.4, 1.2), (28.6, 35.5, 6.2, 1.2), (15.0, 44.5, 7.2, 1.15), (32.4, 44.5, 6.6, 1.15)]):
    tree(H(u, v), h, r, i * 2.3)
for i, (u, v, r, h, mt) in enumerate([(18.4, 37.2, .9, 2.8, 'leaf2'), (29.9, 37.2, .9, 2.8, 'leaf2'), (13.2, 48.5, 1.1, 2.9, 'leaf2'), (13.2, 55.5, .8, 1.0, 'leaf'), (34.1, 49.6, 1.1, 2.9, 'leaf2'), (34.2, 55, .8, 1.0, 'leaf'),
                                      (19.0, 32.4, .6, .8, 'leaf'), (29.4, 32.4, .6, .8, 'leaf'), (14.5, 58.6, .8, 1.0, 'leaf'), (32.6, 58.6, .8, 1.0, 'leaf')]):
    q = H(u, v)
    bush(q, r, ground(*q) - 0.12, h, mt, seed=i * 1.7)
pb = H.side(17.0, 47.4, 20.4, 47.4)            # the raised wooden bed
z = ground(*pb.a)
box(pb, 0, 3.4, -0.9, 0, z - 0.2, z + 0.62, 'wood', skip='B')
for k in range(3):
    bush(pb.at(0.6 + 1.1 * k, -0.45), 0.4, z + 0.55, 0.5, 'leaf', seed=k * 2.1)
for u, v in ((19.4, 50.6), (29.2, 47.6), (29.8, 52.2)):       # tables with two chairs each
    q = H(u, v)
    z = ground(*q) + 0.1
    tube(q, 0.42, z + 0.62, z + 0.68, 'black', n=8)
    tube(q, 0.05, z - 0.1, z + 0.64, 'black', n=4, top=False)
    for d in (-1.0, 1.0):
        c = H.side(u + d - 0.33, v, u + d + 0.33, v)
        box(c, 0, 0.66, -0.33, 0.33, z - 0.1, z + 0.42, 'black', skip='B')
        box(c, 0, 0.66, -0.4, -0.33, z + 0.3, z + 0.85, 'black', skip='B')
for i, (u, v, r, h) in enumerate([(49.0, -1.9, .8, .8), (46.2, -1.9, .6, .6), (33.9, -1.4, .7, 1.3), (17.6, -1.6, .8, 1.2), (8.9, -1.6, .6, .7), (28.0, -3.2, .6, 1.0), (31.6, -3.2, .4, .5)]):
    q = H(u, v)
    bush(q, r, ground(*q) - 0.12, h, 'leaf', seed=i * 1.3)

for u in (36.9, 30.2):                   # the two benches by the front walk
    b = H.side(u + 0.8, -3.4 if u < 32 else -1.1, u - 0.8, -3.4 if u < 32 else -1.1)
    z = ground(*b.a) + 0.1
    box(b, 0, 1.6, -0.5, 0, z + 0.4, z + 0.46, 'grille', skip='')
    box(b, 0, 1.6, -0.56, -0.5, z + 0.5, z + 0.95, 'grille', skip='')
    for x in (0.08, 1.52):
        box(b, x - 0.04, x + 0.04, -0.5, 0, z - 0.2, z + 0.42, 'black', skip='TB')
for u, mt in ((48.1, 'pale'), (47.4, 'leaf2')):      # the two utility boxes at the corner
    b = H.side(u + 0.25, -2.3, u - 0.25, -2.3)
    z = ground(*b.a)
    box(b, 0, 0.5, -0.4, 0, z - 0.3, z + 1.05, mt, skip='B')
b = H.side(4.9, 37.0, 6.5, 37.0)         # the square roof vent over the west wing
box(b, 0, 1.6, -0.8, 0.8, E + 2.2, R + 0.45, 'kit', skip='B')
box(b, -0.25, 1.85, -1.05, 1.05, R + 0.45, R + 0.62, 'line', skip='')

finish('regency_pullman', MATS, __file__, high=6.5, floor=0.3)
