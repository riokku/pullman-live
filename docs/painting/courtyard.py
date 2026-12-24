# Builds the Courtyard by Marriott on Northeast North Fairway Road for Pullman Live (decision 0232): its true
# shape from its outline and the lidar ground, matched to the hotel's own three photos of the road side, its patio
# photo and the aerial view.
#
# From the photos:
#   - four storeys of white panels with a flat roof, the rooms' windows in pairs, each over its pale grille;
#   - the taller cream tower by the doors with the name on it and strips of light up its side;
#   - left of it a bay set back under a deep band, with dark red panels between its windows;
#   - brick round the second floor right of the tower, over a glass front between brick piers;
#   - the grey ground storey beyond, and the dark red corner at the far end;
#   - the flat drive-through canopy on four white posts, dark boards under it, a lower one along the tower;
#   - the flagpole and the narrow evergreens.
# From the aerial view: the roof and its units, the raised stair blocks at both ends, the pool terrace's two shelters.
# Estimates: the back and both ends, whose windows repeat the front's; heights, from its four storeys.
#
# usage: blender -b --python-exit-code 1 -P courtyard.py -- <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Courtyard" --grid 4 --margin 30
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/courtyard.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hotel_kit import *

MATS = {
    'white': ('trim', rgb(240, 237, 228)),
    'joint': ('trim', rgb(208, 205, 196)),
    'cream': ('trim', rgb(210, 200, 184)),
    'cream_joint': ('trim', rgb(178, 168, 152)),
    'dark_red': ('trim', rgb(142, 34, 54)),
    'grey': ('trim', rgb(150, 150, 143)),
    'grey_joint': ('trim', rgb(118, 118, 112)),
    'brick': ('brick', rgb(172, 82, 62)),
    'cap': ('trim', rgb(214, 208, 196)),
    'frame': ('trim', rgb(222, 224, 222)),
    'grille': ('trim', rgb(176, 180, 182)),
    'flat': ('flat_roof', rgb(236, 234, 226)),
    'soffit': ('wood', rgb(110, 80, 62)),
    'glass': ('glass', rgb(92, 120, 132)),
    'glass_dark': ('glass', rgb(52, 70, 82)),
    'door': ('trim', rgb(180, 178, 172)),
    'kit': ('iron', rgb(188, 192, 192)),
    'line': ('iron', rgb(84, 88, 94)),
    'black': ('iron', rgb(48, 50, 54)),
    'pole': ('iron', rgb(196, 200, 202)),
    'concrete': ('trim', rgb(200, 192, 176)),
    'water': ('trim', rgb(92, 188, 206)),
    'word_dark': ('trim', rgb(44, 46, 48)),
    'light': ('lamp', rgb(255, 242, 214)),
    'red': ('trim', rgb(178, 44, 50)),
    'navy': ('trim', rgb(40, 54, 98)),
    'leaf': ('trim', rgb(64, 104, 62)),
    'leaf2': ('trim', rgb(92, 128, 66)),
}
H = Plan((2041.52, -987.89), (2034.6, -951.4), (2073.9, -1026.2))     # u along the road side from its south end, v towards the road
F = 0.2
L2, L3, L4, TOP = 4.1, 7.1, 10.1, 13.9
UPPER = [L2 + 0.75, L3 + 0.75, L4 + 0.75]
FOOT[0] = 0.0
WIN = dict(w=1.75, h=1.65, frame='frame', under=0.5, rim=0.09)
END = 84.5


def panels(side, s0, s1, z0, z1, out=0.02, step=3.7, mat='joint', levels=(L2, L3, L4)):
    """The joints between a wall's big panels: one line at each floor and uprights between."""
    for z in levels:
        if z0 < z < z1:
            face(side, s0, s1, z - 0.03, z + 0.03, mat, out)
    n = max(1, round((s1 - s0) / step))
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        face(side, s - 0.03, s + 0.03, z0, z1, mat, out)


def storefront(side, s0, s1, z1, cols, out=0.0, wall='white'):
    """Tall ground-floor glass."""
    glazing(side, s0, s1, F + 0.1, z1, cols, [0.78], frame='frame', wall_mat=wall, bar=0.09)


def dark(k):
    return 'glass' if (k * 7) % 5 else 'glass_dark'


# ---- 1. the road side -------------------------------------------------------------------------------------------------
front = H.side(0, 0, END, 0)
# the south end, plain white
LOWS = [(1.0, 2.6, F + 0.5, F + 2.5), (6.0, 7.6, F + 0.5, F + 2.5)]
holed(front, ZB, TOP - 0.28, LOWS, 'white', 0, 8.0)
panels(front, 0, 8.0, F, TOP - 0.3)
for w in LOWS:
    glazing(front, *w, 2, 1, frame='frame', wall_mat='white')
for k, s in enumerate((1.8, 6.8)):
    for z in UPPER:
        room(front, s, z, glass=dark(k + int(z)), **WIN)
# the bay set back under its deep band
BK = 0.7
bay = H.side(8.0, -BK, 25.4, -BK)
LOWS = [(s - 0.8, s + 0.8, F + 0.4, F + 2.7) for s in (2.6, 7.2, 11.2)]
holed(bay, ZB, L4 + 2.7, LOWS, 'white')
panels(bay, 0, bay.L, F, L2 + 0.6, levels=(L2,))
for w in LOWS:
    glazing(bay, *w, 2, 1, frame='frame', wall_mat='white')
for k, s in enumerate((2.4, 7.0, 11.2, 15.6)):
    for j, z in enumerate(UPPER):
        room(bay, s, z, glass=dark(k * 3 + j), w=1.75, h=1.65, frame='frame', rim=0.09)
        if j < 2:
            face(bay, s - 1.05, s + 1.05, z + 1.78, z + 2.86, 'dark_red', 0.06)
box(bay, 0, bay.L, 0, BK + 0.35, L4 + 2.65, TOP - 0.2, 'cream', skip='K')
q, r = front.at(8.0), front.at(8.0, -BK)
quad((*q, ZB), (*r, ZB), (*r, TOP - 0.28), (*q, TOP - 0.28), 'white')
# the brick round the second floor, and the glass front under it
B0, B1 = 37.6, 55.7
holed(front, L3, TOP - 0.28, (), 'white', B0, B1)
panels(front, B0, B1, L3, TOP - 0.3)
holed(front, L2 - 0.15, L3, (), 'brick', B0, B1, lifts=False)
GL = [(B0 + 0.5, B0 + 3.2), (42.0, 44.9), (45.6, 48.5), (49.2, 52.1), (52.8, 55.3)]
holed(front, ZB, L2 - 0.15, [(a, b, F, F + 3.0) for a, b in GL], 'brick', B0, B1, lifts=False)
for k, (a, b) in enumerate(GL):
    if k == 0:                           # the way in
        glass_doors(front, a, b, F, 2.4, pairs=1, wall_mat='brick', reveal=False)
        opening(front, a, b, F, F + 3.0, 0.12, 'brick')
        glazing(front, a, b, F + 2.4, F + 3.0, 2, 1, reveal=False)
    else:
        glazing(front, a, b, F, F + 3.0, 3, [0.3], wall_mat='brick', glass=['glass', 'glass_dark', 'glass'])
box(front, 41.6, B1, 0, 1.5, F + 3.1, F + 3.45, 'cap', skip='K')
for s in (45.25, 48.85, 52.45):
    box(front, s - 0.09, s + 0.09, 0, 0.14, F + 1.7, F + 2.3, 'light', skip='KTB')
# the grey ground storey, standing a little proud, and the white above
holed(front, L2 - 0.1, TOP - 0.28, (), 'white', B1, 80.0)
panels(front, B1, 80.0, L2, TOP - 0.3, step=4.05)
low = H.side(B1, 0.55, 80.0, 0.55)
GW = [(0.5, 2.3, F + 0.1, F + 2.8), (2.9, 4.7, F + 0.1, F + 2.8)]
holed(low, ZB, L2, GW, 'grey', lifts=False)
for w in GW:
    glazing(low, *w, 2, 1, frame='frame', wall_mat='grey')
panels(low, 4.9, low.L, F, L2, step=2.4, mat='grey_joint', levels=())
box(low, 0, low.L, -0.55, 0.05, L2, L2 + 0.14, 'grey', skip='KBR')
for sd in (H.side(B1, 0, B1, 0.55), H.side(80.0, 0.55, 80.0, 0)):
    holed(sd, ZB, L2, (), 'grey', lifts=False)
MAIN = (41.6, 45.3, 50.0, 53.6, 58.3, 61.9, 66.5, 70.0, 74.6, 78.0)
for k, s in enumerate(MAIN):
    for j, z in enumerate(UPPER):
        room(front, s, z, glass=dark(k * 2 + j), **WIN)
# the dark red corner
holed(front, ZB, L4 - 0.1, (), 'dark_red', 80.0, END, out=0.12)
holed(front, L4 - 0.1, TOP - 0.28, (), 'white', 80.0, END)
face(front, 80.0, END, L4 - 0.1, L4 + 0.02, 'joint', 0.13)
for j, z in enumerate(UPPER):
    room(front, 82.5, z, glass=dark(j), out=0.12 if j < 2 else 0.0, **WIN)
for s, d in ((80.0, 1), (END, -1)):
    p, q = front.at(s), front.at(s, 0.12)
    quad(*(((*p, ZB), (*q, ZB), (*q, L4 - 0.1), (*p, L4 - 0.1)) if d > 0 else ((*q, ZB), (*p, ZB), (*p, L4 - 0.1), (*q, L4 - 0.1))), 'dark_red')

# ---- 2. the other sides (their windows are guessed from the front's) ----------------------------------------------------------
north = H.side(END, 0, END, -10.4)
holed(north, ZB, TOP - 0.28, (), 'white')
panels(north, 0, north.L, F, TOP - 0.3)
for j, z in enumerate(UPPER):
    room(north, 5.2, z, glass=dark(j + 1), raised=False, **WIN)
holed(H.side(END, -10.4, 83.2, -10.4), ZB, TOP - 0.28, (), 'white')
holed(H.side(83.2, -10.4, 83.2, -12.0), ZB, TOP - 0.28, (), 'white')
holed(H.side(80.1, -22.0, 80.1, -24.0), ZB, TOP - 0.28, (), 'white')
back = H.side(80.1, -24.0, 27.2, -24.0)
BW = [2.2 + 7.05 * k + d for k in range(8) for d in (0, 3.0) if 2.2 + 7.05 * k + d < 52]
BG = [(s - 0.9, s + 0.9, F + 0.7, F + 2.4) for s in BW[:9]] + [(BW[9] + 1.2 + 3.1 * k, BW[9] + 3.8 + 3.1 * k, F, F + 2.9) for k in range(4)]
holed(back, ZB, TOP - 0.28, BG, 'white')
panels(back, 0, back.L, F, TOP - 0.3, step=5.3)
for k, w in enumerate(BG):
    glazing(back, *w, 2, 1, frame='frame', wall_mat='white', glass=dark(k))
back2 = H.side(27.2, -19.6, -1.2, -19.6)
holed(H.side(27.2, -24.0, 27.2, -19.6), ZB, TOP - 0.28, (), 'white')
P2 = [(1.0 + 3.6 * k, 3.9 + 3.6 * k, F, F + 3.0) for k in range(5)]      # the pool room's glass
holed(back2, ZB, TOP - 0.28, P2, 'white')
panels(back2, 0, back2.L, F, TOP - 0.3, step=5.7)
for k, w in enumerate(P2):
    glazing(back2, *w, 3, [0.3], frame='frame', wall_mat='white', glass=dark(k + 1))
box(back2, 0.4, 19.4, 0, 1.6, F + 3.15, F + 3.5, 'cap', skip='K')
for sd, spots in ((back, BW), (back2, [2.4 + 7.0 * k + d for k in range(4) for d in (0, 3.2)])):
    for k, s in enumerate(spots):
        for j, z in enumerate(UPPER):
            room(sd, s, z, glass=dark(k * 3 + j), raised=False, **WIN)
south = H.side(-1.2, -19.6, -1.2, -3.5)
holed(south, ZB, TOP - 0.28, (), 'white')
panels(south, 0, south.L, F, TOP - 0.3)
for k, s in enumerate((2.0, 5.6)):
    for j, z in enumerate(UPPER):
        room(south, s, z, glass=dark(k + j), raised=False, **WIN)
holed(H.side(-1.2, -3.5, 0, -3.5), ZB, TOP - 0.28, (), 'white')
holed(H.side(0, -3.5, 0, 0), ZB, TOP - 0.28, (), 'white')


def block(u0, u1, v0, v1, top, mat='white', joints='joint', foot=ZB, skip=''):
    """A taller block with its own capped parapet. `skip` leaves out sides: S(outh), R(oad), N(orth), B(ack)."""
    for key, sd in (('S', H.side(u0, v0, u0, v1)), ('R', H.side(u0, v1, u1, v1)), ('N', H.side(u1, v1, u1, v0)), ('B', H.side(u1, v0, u0, v0))):
        if key not in skip:
            holed(sd, foot, top - 0.28, (), mat)
            panels(sd, 0, sd.L, max(foot, F), top - 0.3, mat=joints)
    parapet(H.ring(u0, u1, v0, v1), top, top - 0.55, 'cap', mat, w=0.3, roof_mat='flat')


# the stair blocks at the two ends, each with its door
block(-4.8, 0.2, -11.5, -3.5, 14.7)
block(80.1, 83.6, -22.3, -12.0, 15.2)
for sd, s in ((H.side(-4.8, -11.5, -4.8, -3.5), 4.0), (H.side(83.6, -12.0, 83.6, -22.3), 5.0)):
    face(sd, s - 1.0, s + 1.0, F, F + 2.5, 'frame', 0.03)
    for a, b in ((s - 0.93, s - 0.04), (s + 0.04, s + 0.93)):
        face(sd, a, b, F + 0.1, F + 2.42, 'glass_dark', 0.05)
    box(sd, s - 1.6, s + 1.6, 0, 1.4, F + 2.75, F + 3.0, 'cap', skip='K')
    for z in (L2 + 1.0, L3 + 1.0, L4 + 1.0):
        room(sd, s, z, w=1.2, h=1.5, frame='frame', glass='glass')

# ---- 3. the roof ----------------------------------------------------------------------------------------------------------
ring = [(-1.2, -19.6), (-1.2, -3.5), (0, -3.5), (0, 0), (END, 0), (END, -10.4), (83.2, -10.4), (83.2, -22.0), (80.1, -22.0), (80.1, -24.0), (27.2, -24.0), (27.2, -19.6)]
RT = TOP - 0.65
parapet([tuple(H(*q)) for q in ring], TOP, RT, 'cap', 'white', w=0.3, over=0.05, roof_mat='flat')
for u, v, w, h in ((8, -9, 1.5, 0.9), (13, -13, 1.3, 0.9), (20, -7, 1.5, 0.9), (43, -9, 1.6, 1.0), (47, -14, 1.4, 0.9), (54, -7, 1.6, 1.0),
                   (60, -15, 1.4, 0.9), (66, -10, 1.6, 1.0), (71, -14, 1.4, 0.9), (75, -7, 1.4, 0.9)):
    unit(H.side(u - 1, v, u + 1, v), 1, 0, w, w * 0.8, RT, h)
q = H.side(48, -12.5, 57, -12.5)         # the big unit and its ducts
box(q, 0, 2.6, -1.2, 1.2, RT, RT + 1.7, 'kit', skip='B')
box(q, 2.6, 7.4, -0.4, 0.4, RT + 0.2, RT + 0.9, 'kit', skip='B')
box(q, 6.6, 7.4, 0.4, 4.2, RT + 0.2, RT + 0.9, 'kit', skip='B')

# ---- 4. the tower and its name -------------------------------------------------------------------------------------------------
T0, T1, TV, TT = 25.4, 37.6, 2.2, 15.2
tf = H.side(T0, TV, T1, TV)
GT = [(1.4, 3.1, F + 0.4, F + 2.9), (4.0, 5.7, F + 0.4, F + 2.9)]
holed(tf, ZB, TT - 0.28, GT, 'cream')
for w in GT:
    glazing(tf, *w, 2, 1, frame='frame', wall_mat='cream')
panels(tf, 0, tf.L, F, TT - 0.3, mat='cream_joint', step=3.05)
for k, s in enumerate((5.2, 9.4)):
    for j, z in enumerate(UPPER):
        room(tf, s, z, glass=dark(k + 2 * j), **WIN)
block(T0, T1, -4.0, TV, TT, 'cream', 'cream_joint', skip='R')
ts = H.side(T1, TV, T1, 0)
for s, z0, z1 in ((0.75, 10.7, 12.7), (1.45, 12.0, 14.0), (1.45, 6.6, 8.8)):
    face(ts, s - 0.06, s + 0.06, z0, z1, 'light', 0.05)
text(tf, 7.3, 0.12, 14.1, 'COURTYARD', 0.78, 'word_dark', width=6.0)
text(tf, 7.9, 0.12, 13.15, 'Marriott', 0.56, 'word_dark', width=2.6)

# ---- 5. the drive-through canopy ----------------------------------------------------------------------------------------------
def flat_canopy(u0, u1, v0, v1, z0, z1, under='soffit'):
    """A flat roof with a pale edge, dark boards beneath."""
    r = H.ring(u0, u1, v0, v1)
    for a, b in zip(r, r[1:] + r[:1]):
        face(Side(a, b), 0, Side(a, b).L, z0, z1, 'cap')
    up([(*p, z1) for p in r], 'flat')
    poly([(*p, z0) for p in r[::-1]], under)


CU0, CU1, CV0, CV1 = 35.4, 43.8, 2.9, 16.6
CZ = 4.35
flat_canopy(CU0, CU1, CV0, CV1, CZ, CZ + 0.75)
flat_canopy(24.6, 43.0, TV - 0.05, 4.6, 3.45, 3.95)
flat_canopy(T1, 41.6, -0.05, TV + 0.1, 3.45, 3.95)
for u, v in ((36.4, 4.9), (42.8, 4.9), (36.4, 14.9), (42.8, 14.9)):
    p = H(u, v)
    g = ground(*p)
    post(p, g - 0.8, g + 0.75, 0.95, 'concrete', H.u)
    post(p, g + 0.75, CZ + 0.02, 0.42, 'white', H.u)
p = H(25.4, 4.2)
post(p, ground(*p) - 0.5, 3.46, 0.3, 'white', H.u)
for u in (37.6, 39.6, 41.6):
    for v in (6.8, 9.8, 12.8):
        q = H(u, v)
        poly([(q.x - .13, q.y + .13, CZ - 0.02), (q.x + .13, q.y + .13, CZ - 0.02), (q.x + .13, q.y - .13, CZ - 0.02), (q.x - .13, q.y - .13, CZ - 0.02)], 'light')
for u in (28, 31.5, 39.6):
    q = H(u, 3.4 if u < 37 else 1.0)
    poly([(q.x - .13, q.y + .13, 3.43), (q.x + .13, q.y + .13, 3.43), (q.x + .13, q.y - .13, 3.43), (q.x - .13, q.y - .13, 3.43)], 'light')

# ---- 6. the pool terrace's two shelters and its fence -----------------------------------------------------------------------------
m = lambda x, z: (x - 2041.52, -987.89 - z)
for c in ([(2003.8, -967.6), (2001.7, -963.8), (2005.9, -961.4), (2008.1, -965.2)], [(2024.0, -1000.6), (2021.9, -996.9), (2023.9, -995.8), (2026.0, -999.5)]):
    r = [m(*q) for q in c]
    area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(r, r[1:] + r[:1]))
    r = r if area > 0 else r[::-1]
    g = ground(*r[0])
    for i, (a, b) in enumerate(zip(r, r[1:] + r[:1])):
        s = Side(a, b)
        box(s, -0.35, s.L + 0.35, -0.2, 0.35, g + 2.7, g + 3.1, 'white', skip='TBK')
        post(s.at(0.15, -0.15), g - 0.5, g + 2.75, 0.24, 'white', s.t)
        if i == 1:                       # its one wall, with three strips of light
            box(s, 0, s.L, -0.24, -0.06, g - 0.5, g + 2.72, 'white', skip='TB')
            for z in (0.7, 1.4, 2.1):
                face(s.flip(), s.L * 0.25, s.L * 0.75, g + z, g + z + 0.12, 'light', 0.26)
    o = inset(r, -0.35)
    up([(*p, g + 3.1) for p in o], 'flat')
    poly([(*p, g + 2.7) for p in o[::-1]], 'soffit')
gate = [m(*q) for q in ((2008.6, -962.2), (2002.4, -969.6), (2015.6, -993.4), (2021.4, -994.8))]
fence(gate, max(ground(*p) for p in gate) - 0.05, 1.35, 'black', step=1.0)

# the pool, in its pale edge
g = max(ground(*H(u, v)) for u in (7, 17) for v in (-33, -27)) + 0.44       # above the terrace, which stands a curb's height over the ground
up([(*p, g) for p in H.ring(7.0, 17.0, -32.4, -27.2)], 'concrete')
up([(*p, g + 0.02) for p in H.ring(7.5, 16.5, -31.9, -27.7)], 'water')
sw = H.ring(7.0, 17.0, -32.4, -27.2)
for a, b in zip(sw, sw[1:] + sw[:1]):
    face(Side(a, b), 0, Side(a, b).L, g - 0.6, g, 'concrete')

# ---- 7. the flag and the planting ---------------------------------------------------------------------------------------------------
flagpole(H(54.2, 4.4), 10.4, H.u)
i = 0
for u, v, r, h, mt in [(16.8, 2.2, 0.62, 3.8, 'leaf'), (20.8, 2.6, 0.66, 4.0, 'leaf'), (8.6, 2.0, 0.5, 2.2, 'leaf'), (51.6, 3.8, 0.62, 3.8, 'leaf'), (53.2, 5.6, 0.62, 3.7, 'leaf'), (55.4, 5.4, 0.66, 4.0, 'leaf'),
                       (66, 2.6, 0.4, 2.0, 'leaf'), (74, 2.6, 0.42, 2.1, 'leaf'),
                       *[(12 + 1.8 * k, 1.6, 0.42, 0.55, 'leaf2') for k in range(5)], *[(58 + 3.3 * k, 1.9, 0.42, 0.55, 'leaf2') for k in range(7)],
                       (1.5, 1.6, 0.6, 1.0, 'leaf2'), (4.2, 1.6, 0.6, 0.9, 'leaf2')]:
    q = H(u, v)
    bush(q, r, ground(*q) - 0.1, h, mt, seed=i * 1.9)
    i += 1

finish('courtyard', MATS, __file__, high=11.0, floor=0.0)
