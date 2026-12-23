# Builds the Walmart Supercenter on SE Harvest Drive for Pullman Live (decision 0221): its true shape
# from its outline and the lidar ground, matched to photos of its front and the aerial view.
#
# From the photos (the builder's set from when it was new, and two later ones after it was repainted):
#   - the tall blue sign panel with its curved top and pale ends, over a low dark block front with
#     filled-in bays, drinks machines and a pergola on block pillars;
#   - the two entrances, now blue, on pale block bases: glass doors under a flat canopy and a metal
#     roof that curves down away from the sign panel;
#   - the dark block bays beside them, with windows under black slatted awnings;
#   - the taller block towers at both corners, and the garden centre behind block pillars and a black
#     fence, with its own gate wall.
# From the aerial view: the white roof with its skylights and units, the curb line, the crossings and
# yellow hatching, the truck docks and their walls, and the yard behind.
# Estimates: heights (scaled from the doors), the back and side walls' colours (seen only when new),
# how many dock doors there are, and what stands in the garden centre.
# The name is in plain letters: the yellow spark is Walmart's logo, so it's left out.
#
# usage: python -I walmart.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Walmart Supercenter" --grid 4 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/walmart_supercenter.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shop_kit import *

MATS = {
    'blue': ('trim', rgb(34, 104, 190)),           # the sign panel and the entrances
    'blue_line': ('trim', rgb(24, 82, 156)),
    'pale': ('trim', rgb(206, 204, 198)),          # the panel's ends
    'fblock': ('stone', rgb(172, 173, 174)),       # the front wall's block, stucco and band, repainted grey
    'fstucco': ('trim', rgb(160, 161, 163)),
    'fband': ('trim', rgb(200, 200, 199)),
    'dark': ('brick', rgb(112, 102, 96)),          # the dark block bays
    'filled': ('trim', rgb(178, 158, 134)),        # their filled-in windows
    'base': ('stone', rgb(204, 200, 190)),         # pale split-face block
    'block': ('stone', rgb(208, 196, 176)),        # the sides and back
    'stucco': ('trim', rgb(222, 211, 188)),
    'band': ('trim', rgb(154, 122, 98)),
    'tower': ('stone', rgb(190, 180, 170)),
    'cap': ('trim', rgb(196, 190, 180)),
    'metal': ('iron', rgb(142, 146, 150)),         # the entrances' curved roofs
    'seam': ('iron', rgb(172, 176, 180)),
    'canopy': ('trim', rgb(216, 217, 214)),
    'steel': ('iron', rgb(92, 95, 99)),
    'awning': ('iron', rgb(48, 48, 52)),
    'flat': ('flat_roof', rgb(240, 243, 248)),
    'white': ('trim', rgb(218, 217, 210)),
    'sky': ('trim', rgb(116, 126, 134)),
    'kit': ('iron', rgb(186, 184, 174)),
    'line': ('iron', rgb(76, 78, 80)),
    'frame': ('iron', rgb(208, 210, 210)),
    'door': ('trim', rgb(206, 202, 192)),
    'dock': ('siding', rgb(212, 210, 202)),
    'slab': ('trim', rgb(198, 194, 184)),
    'curb': ('trim', rgb(178, 174, 164)),
    'paint': ('trim', rgb(224, 222, 214)),
    'yellow': ('trim', rgb(226, 182, 66)),
    'bollard': ('trim', rgb(44, 110, 190)),
    'fence': ('iron', rgb(38, 38, 42)),
    'wire': ('iron', rgb(140, 144, 146)),
    'wood': ('wood', rgb(166, 130, 92)),
    'plants': ('trim', rgb(94, 134, 64)),
    'bloom': ('trim', rgb(206, 96, 104)),
    'red': ('trim', rgb(186, 44, 48)),
    'machine': ('trim', rgb(40, 60, 120)),
    'word': ('lamp', rgb(250, 250, 246)),
    'word_dark': ('trim', rgb(78, 74, 72)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(70, 100, 114)),
    'glass_dark': ('glass', rgb(42, 58, 68)),
}

# ---- 1. the outline (OpenStreetMap's) and the heights ------------------------------------------------
CX, CZ = 134.29, 2112.96                 # where the map puts the model
P = [(48.61, 59.16), (-94.19, 64.06), (-97.29, -26.54), (-57.59, -27.84), (-58.19, -44.14), (-24.99, -45.24), (-24.49, -29.54),
     (21.91, -31.04), (22.21, -20.44), (44.61, -21.24), (45.91, 17.36), (62.21, 16.86), (63.21, 44.06), (48.11, 44.56)]
FL = 1.15                                # the floor, a curb over the lot along the front
FOOT[0] = 0.2
TOP, TT, WT, LOW = FL + 7.4, FL + 9.0, FL + 6.4, FL + 4.7       # the main walls, the towers, the garden wing and the low bays
SIDES = [Side(a, b) for a, b in zip(P, P[1:] + P[:1])]
FRONT, WEST, S1, W2, S2, E2, S3, E3, S4, E4, S5, E5, N5, E1 = SIDES


def m(x, z):
    """A place given by its map position, as the model's own."""
    return Vector((x - CX, CZ - z))


def along(x):
    """How far along the front a map position east-west lies."""
    return (m(x, 2050) - FRONT.a).dot(FRONT.t)


def wall(side, top=None, holes=(), front=False, s0=0.0, s1=None):
    """The main walls: split-face block, stucco over it, and a painted band along the top."""
    top = top or TOP
    a, b, c = ('fblock', 'fstucco', 'fband') if front else ('block', 'stucco', 'band')
    banded(side, [(FL + 4.4, a), (top - 1.05, b), (top - 0.2, c)], holes, s0, s1)


def rail(side, s0, s1, z, mat='word_dark'):
    face(side, s0, s1, z - 0.03, z + 0.03, mat, 0.02)


def bay(s0, s1, o, top, mat, holes=(), step=9.0):
    """A low block bay standing out from the front wall, with its own flat roof."""
    f = FRONT.part(s0, s1, o)
    holed(f, ZB, top - 0.2, holes, mat, step=step)
    for e in (Side(FRONT.at(s0, 0), FRONT.at(s0, o)), Side(FRONT.at(s1, o), FRONT.at(s1, 0))):
        holed(e, ZB, top - 0.2, (), mat)
    parapet(rect(FRONT, s0, s1, 0, o), top, top - 0.5, 'cap', 'white', w=0.3, lip=0.2)
    return f


def awning(side, s0, s1, z0, z1, out):
    """A black slatted awning: sloping blades between its side arms."""
    n = 5
    for k in range(n):
        u, v = k / n, (k + 0.78) / n
        a, b = side.at(s0, out * (1 - u) + 0.05), side.at(s1, out * (1 - u) + 0.05)
        c, d = side.at(s1, out * (1 - v) + 0.05), side.at(s0, out * (1 - v) + 0.05)
        za, zc = z0 + (z1 - z0) * u, z0 + (z1 - z0) * v
        quad((*a, za), (*b, za), (*c, zc), (*d, zc), 'awning')
        quad((*d, zc), (*c, zc), (*b, za), (*a, za), 'awning')
    for s in (s0, s1):
        p, q = side.at(s, 0.02), side.at(s, out + 0.05)
        for t in ([(*p, z0), (*q, z0), (*p, z1)], [(*p, z1), (*q, z0), (*p, z0)]):
            poly(t, 'awning')


def windows(s0, s1, o, first, step, count):
    """A dark bay with its row of windows, each over a pale block panel and under an awning."""
    ws = [(first + k * step, first + k * step + 1.6) for k in range(count)]
    f = bay(s0, s1, o, LOW, 'dark', [(a, b, FL + 0.95, FL + 2.75) for a, b in ws])
    for a, b in ws:
        glazing(f, a, b, FL + 0.95, FL + 2.75, 3, [0.62], glass=['glass', 'glass_dark', 'glass'], wall_mat='dark')
        face(f, a, b, FL, FL + 0.88, 'base', 0.02)
        awning(f, a - 0.12, b + 0.12, FL + 2.85, FL + 4.05, 0.85)


# ---- 2. the walls -------------------------------------------------------------------------------------------
wall(FRONT, front=True)
DOCKS_W, DOCKS_E = [(1.6 + 4.7 * k, 4.4 + 4.7 * k) for k in range(3)], [(1.8 + 4.6 * k, 4.6 + 4.6 * k) for k in range(3)]
WD, S5D = [(22.0, 23.1), (64.0, 65.1)], (3.4, 9.6)
wall(WEST, holes=[(a, b, FL - 0.2, FL + 2.0) for a, b in WD])
for a, b in WD:
    solid_door(WEST, a, b, FL - 0.2, 2.2, wall_mat='block')
wall(S1, holes=[(8.0, 9.1, FL, FL + 2.2)]); solid_door(S1, 8.0, 9.1, FL, 2.2, wall_mat='block')
wall(S2, holes=[(3.0, 4.1, FL - 0.2, FL + 2.0)]); solid_door(S2, 3.0, 4.1, FL - 0.2, 2.2, wall_mat='block')
wall(S3, holes=[(30.0, 31.1, FL - 0.3, FL + 1.9)]); solid_door(S3, 30.0, 31.1, FL - 0.3, 2.2, wall_mat='block')
wall(E3); wall(S4, holes=[(16.0, 17.1, FL - 0.2, FL + 2.0)]); solid_door(S4, 16.0, 17.1, FL - 0.2, 2.2, wall_mat='block')
wall(E4, holes=[(20.0, 21.1, FL - 0.2, FL + 2.0)]); solid_door(E4, 20.0, 21.1, FL - 0.2, 2.2, wall_mat='block')
wall(S5, WT, [(*S5D, FL - 0.2, FL + 3.4)])
roll_door(S5, *S5D, FL - 0.2, FL + 3.4, wall_mat='block')
wall(E5, WT); wall(N5, WT)
wall(E1)
holed(Side(P[10], P[13]), WT - 1.0, TOP - 0.2, (), 'stucco')
for side, docks in ((W2, DOCKS_W), (E2, DOCKS_E)):
    wall(side, holes=[(a, b, FL, FL + 3.0) for a, b in docks])
    for a, b in docks:
        roll_door(side, a, b, FL, FL + 3.0, wall_mat='block')
        for q0, q1, z0, z1 in ((a - 0.35, a, FL, FL + 3.35), (b, b + 0.35, FL, FL + 3.35), (a - 0.35, b + 0.35, FL + 3.0, FL + 3.35)):
            box(side, q0, q1, 0, 0.45, z0, z1, 'line', skip='K')          # the black dock shelters
        box(side, a, b, 0, 0.2, FL - 0.6, FL - 0.15, 'line', skip='K')
for side, step in ((WEST, 22.0), (S1, 13.0), (S2, 11.0), (S3, 15.0), (S4, 11.0), (E4, 13.0), (E5, 13.0)):
    for k in range(int(side.L // step)):
        s = step * (k + 0.5)
        box(side, s - 0.2, s + 0.2, 0, 0.25, FL + 4.6, FL + 4.85, 'light', skip='K')
BODY = P[:11] + [P[13]]
parapet(BODY, TOP, FL + 6.7, 'cap', 'white', lip=0.2)
parapet([P[10], P[11], P[12], P[13]], WT, FL + 5.8, 'cap', 'white', lip=0.2)


def tower(s0, s1, depth, side_out):
    """A taller block corner, standing a little proud of the walls either side."""
    r = rect(FRONT, s0, s1, -depth, 0.45)
    for i, (a, b) in enumerate(zip(r, r[1:] + r[:1])):
        sd = Side(a, b)
        low = ZB if i == 0 or i == side_out else TOP - 1.0
        holed(sd, low, TT - 0.45, (), 'tower')
        if low == ZB:
            rail(sd, 0, sd.L, FL + 4.4, 'cap')
        else:                            # its short return down to the ground beside the front wall
            c = sd.part(0, 0.46) if i == 3 else sd.part(sd.L - 0.46, sd.L)
            holed(c, ZB, TOP - 1.0, (), 'tower')
    sweep(r, [(0, TT - 0.45), (0.12, TT - 0.4), (0.22, TT - 0.2), (0.22, TT), (-0.35, TT)], ['cap'] * 4, True)
    spread(inset(r, 0.3), TT - 0.06, 'white')


tower(-0.4, 16.4, 14.8, 3)
tower(128.4, FRONT.L + 0.4, 11.0, 1)

# ---- 3. the sign panel and the low bays along the front ----------------------------------------------------------
A0, A1 = 80.6, 100.4                     # the panel's ends
N = 12
arch = lambda u: FL + 9.35 + 0.9 * (1 - (2 * u - 1) ** 2)
for k in range(N):
    u0, u1 = k / N, (k + 1) / N
    s0, s1 = A0 + (A1 - A0) * u0, A0 + (A1 - A0) * u1
    a, b, c, d = FRONT.at(s0, 0.45), FRONT.at(s1, 0.45), FRONT.at(s1, -1.6), FRONT.at(s0, -1.6)
    f = 'pale' if k == 0 or k == N - 1 else 'blue'
    quad((*a, FL + 4.4), (*b, FL + 4.4), (*b, FL + 7.4), (*a, FL + 7.4), f)
    quad((*a, FL + 7.4), (*b, FL + 7.4), (*b, arch(u1)), (*a, arch(u0)), f)
    quad((*a, arch(u0)), (*b, arch(u1)), (*c, arch(u1)), (*d, arch(u0)), 'cap')
    quad((*c, TOP - 1), (*d, TOP - 1), (*d, arch(u0)), (*c, arch(u1)), 'fstucco')
    q0, q1 = FRONT.at(s0, 0.52), FRONT.at(s1, 0.52)
    quad((*q0, arch(u0) - 0.22), (*q1, arch(u1) - 0.22), (*q1, arch(u1) + 0.03), (*q0, arch(u0) + 0.03), 'cap')
    if 1 < k < N - 1:
        face(FRONT, s0 - 0.02, s0 + 0.02, FL + 4.4, arch(u0) - 0.25, 'blue_line', 0.465)
for z in (FL + 6.1, FL + 7.7):
    face(FRONT, A0 + (A1 - A0) / N, A1 - (A1 - A0) / N, z - 0.02, z + 0.02, 'blue_line', 0.467)
for e, z in ((Side(FRONT.at(A0, -1.6), FRONT.at(A0, 0.45)), arch(0)), (Side(FRONT.at(A1, 0.45), FRONT.at(A1, -1.6)), arch(1))):
    holed(e, FL + 4.4, z, (), 'pale')
quad((*FRONT.at(A1, 0), FL + 4.4), (*FRONT.at(A1, 0.45), FL + 4.4), (*FRONT.at(A0, 0.45), FL + 4.4), (*FRONT.at(A0, 0), FL + 4.4), 'cap')
text(FRONT, (A0 + A1) / 2, 0.55, FL + 7.55, 'Walmart', 1.55, 'word', weight=0.012, width=7.4, res=2)

B0, B1, BO = 85.4, 101.9, 4.6            # the dark bay under it
FILLED = [(0.6, 2.2), (3.0, 4.6), (7.6, 9.3), (10.0, 11.4), (13.6, 15.2)]
f = bay(B0, B1, BO, LOW, 'dark', [(a, b, FL + 0.95, FL + 2.85) for a, b in FILLED] + [(5.7, 6.7, FL, FL + 2.2)])
for a, b in FILLED:
    opening(f, a, b, FL + 0.95, FL + 2.85, 0.1, 'dark')
    face(f, a, b, FL + 0.95, FL + 2.85, 'filled', -0.1)
solid_door(f, 5.7, 6.7, FL, 2.2, wall_mat='dark')
for s, c in ((8.4, 'red'), (10.7, 'machine')):                    # the drinks machines
    box(f, s - 0.48, s + 0.48, 0.02, 0.85, FL, FL + 1.85, 'machine', skip='KB')
    face(f, s - 0.4, s + 0.2, FL + 0.55, FL + 1.7, c if c == 'red' else 'bollard', 0.87)
    face(f, s + 0.24, s + 0.4, FL + 0.8, FL + 1.5, 'line', 0.87)
for s in (7.4, 11.9):                    # blue benches
    box(FRONT, B0 + s - 0.8, B0 + s + 0.8, 7.0, 7.4, FL + 0.42, FL + 0.5, 'bollard')
    for x in (-0.7, 0.7):
        box(FRONT, B0 + s + x - 0.04, B0 + s + x + 0.04, 7.0, 7.4, FL, FL + 0.42, 'bollard', skip='BT')
bay(along(118.5), along(106.5), 4.6, FL + 4.4, 'fblock')          # the plain low wall behind the tree
fd = FRONT.part(along(118.5), along(106.5), 4.6)
face(fd, 9.4, 10.5, FL, FL + 2.2, 'frame', 0.02); face(fd, 9.5, 10.4, FL, FL + 2.1, 'door', 0.03)

# ---- 4. the two entrances ---------------------------------------------------------------------------------------------
EO, RO = 8.0, 9.35                       # how far out their fronts and their roofs' edges stand


def entrance(s0, s1, high_first, words):
    """An entrance: its glass doors, blue front, flat canopy and the roof curving down to one side."""
    L = s1 - s0
    z = lambda u: FL + 5.75 + 1.15 * (1 - u) + 0.42 * 4 * u * (1 - u) * 0.8
    h = lambda s: z((s - s0) / L if high_first else (s1 - s) / L)
    f = FRONT.part(s0, s1, EO)
    g0, g1 = L * 0.19, L * 0.81
    hole = [(g0, g1, FL, FL + 3.7)]
    holed(f, ZB, FL + 1.25, hole, 'base')
    holed(f, FL + 1.25, FL + 1.4, hole, 'cap')
    holed(f, FL + 1.4, FL + 5.3, hole, 'blue', lifts=False)
    n = 8
    for k in range(n):
        a, b = s0 + L * k / n, s0 + L * (k + 1) / n
        p, q = FRONT.at(a, EO), FRONT.at(b, EO)
        quad((*p, FL + 5.3), (*q, FL + 5.3), (*q, h(b)), (*p, h(a)), 'blue')
    for e, zt in ((Side(FRONT.at(s0, 0), FRONT.at(s0, EO)), h(s0)), (Side(FRONT.at(s1, EO), FRONT.at(s1, 0)), h(s1))):
        holed(e, ZB, FL + 1.25, (), 'base'); holed(e, FL + 1.25, FL + 1.4, (), 'cap'); holed(e, FL + 1.4, zt, (), 'blue')
    glazing(f, g0, g1, FL + 2.4, FL + 3.7, 8, 1, wall_mat='blue', glass=['glass', 'glass', 'glass_dark'])
    glass_doors(f, g0, g1, FL, 2.4, pairs=4, wall_mat='base')
    r0, r1 = s0 - 0.7, s1 + 0.7          # the curved metal roof
    n = 12
    for k in range(n):
        a, b = r0 + (r1 - r0) * k / n, r0 + (r1 - r0) * (k + 1) / n
        p, q, c, d = FRONT.at(a, RO), FRONT.at(b, RO), FRONT.at(b, 0), FRONT.at(a, 0)
        za, zb = h(a), h(b)
        quad((*p, za + 0.3), (*q, zb + 0.3), (*c, zb + 0.3), (*d, za + 0.3), 'metal')
        quad((*p, za), (*q, zb), (*q, zb + 0.3), (*p, za + 0.3), 'metal')
        p2, q2 = FRONT.at(a, EO - 0.1), FRONT.at(b, EO - 0.1)
        quad((*q, zb), (*p, za), (*p2, za), (*q2, zb), 'steel')
        for t in (0.0, 0.5):
            s = a + (b - a) * t
            zs = za + (zb - za) * t + 0.33
            quad((*FRONT.at(s - 0.03, RO), zs), (*FRONT.at(s + 0.03, RO), zs), (*FRONT.at(s + 0.03, 0), zs), (*FRONT.at(s - 0.03, 0), zs), 'seam')
    for s, out in ((r0, True), (r1, False)):
        p, q = (FRONT.at(s, 0), FRONT.at(s, RO)) if out else (FRONT.at(s, RO), FRONT.at(s, 0))
        quad((*p, h(s)), (*q, h(s)), (*q, h(s) + 0.3), (*p, h(s) + 0.3), 'metal')
        w = FRONT.at(s0 if out else s1, 0), FRONT.at(s0 if out else s1, RO)
        i, o_ = (FRONT.at(s, 0), FRONT.at(s, RO))
        quad(*([(*w[0], h(s)), (*w[1], h(s)), (*o_, h(s)), (*i, h(s))][::1 if out else -1]), 'steel')
    text(FRONT, (s0 + s1) / 2 + (-0.4 if high_first else 0.4), EO + 0.1, FL + 5.42, words, 0.66, 'word', weight=0.01, width=8.6 if len(words) > 14 else 6.4)
    for x in (L * 0.09, L * 0.91):       # the lamps on its piers
        box(f, x - 0.13, x + 0.13, 0, 0.2, FL + 2.5, FL + 3.0, 'light', skip='K')
    for k in range(6):                   # blue posts along its curb
        c = FRONT.at(s0 + 0.8 + (L - 1.6) * k / 5, 10.2)
        tube(c, 0.1, FL, FL + 1.05, 'bollard', n=6)
    for s in (s0 + 1.2, s1 - 1.2):       # flowers for sale by the doors
        box(FRONT, s - 0.7, s + 0.7, EO + 0.25, EO + 0.85, FL, FL + 0.55, 'wood', skip='BK')
        box(FRONT, s - 0.62, s + 0.62, EO + 0.3, EO + 0.8, FL + 0.55, FL + 0.8, 'plants', skip='BK')
        for x in (-0.4, 0.0, 0.4):
            box(FRONT, s + x - 0.12, s + x + 0.12, EO + 0.42, EO + 0.68, FL + 0.8, FL + 0.93, 'bloom', skip='B')


def canopy(s0, s1, o0, o1, back):
    """A flat ribbed canopy on steel arms."""
    z = FL + 4.35
    box(FRONT, s0, s1, o0, o1, z, z + 0.16, 'canopy')
    n = round((s1 - s0) / 0.8)
    for k in range(1, n):
        s = s0 + (s1 - s0) * k / n
        quad((*FRONT.at(s - 0.05, o1), z + 0.18), (*FRONT.at(s + 0.05, o1), z + 0.18), (*FRONT.at(s + 0.05, o0), z + 0.18), (*FRONT.at(s - 0.05, o0), z + 0.18), 'wire')
    for k in range(max(2, round((s1 - s0) / 3.2)) + 1):
        s = s0 + 0.3 + (s1 - s0 - 0.6) * k / max(2, round((s1 - s0) / 3.2))
        box(FRONT, s - 0.07, s + 0.07, back, o1 - 0.1, z - 0.24, z, 'steel', skip='T')


G0, G1, H0, H1 = along(81.2), along(68.6), along(141.4), along(128.6)
entrance(G0, G1, True, 'Grocery & Pharmacy')
entrance(H0, H1, False, 'Home & Living')
canopy(G0 - 0.1, G1 - 0.4, EO, RO + 0.35, EO); canopy(H0 + 0.4, H1 + 0.1, EO, RO + 0.35, EO)
canopy(along(93.6), G0 - 0.1, 7.9, 10.0, 7.2)
for x in (84.4, 87.1, 89.8, 92.5):       # the pergola's block pillars, with a steel post leaning out of each
    s = along(x)
    box(FRONT, s - 0.45, s + 0.45, 6.6, 7.5, ZB, FL + 2.35, 'base', skip='BT')
    box(FRONT, s - 0.52, s + 0.52, 6.53, 7.57, FL + 2.35, FL + 2.5, 'cap', skip='B')
    a, b = FRONT.at(s - 0.13, 0), FRONT.at(s + 0.13, 0)
    n_ = FRONT.n
    for q0, q1, w0, w1, r in ((7.25, 7.75, FL + 2.5, FL + 4.2, 1), (6.95, 7.45, FL + 2.5, FL + 4.2, 0)):
        p = [(*(a + n_ * q0), w0), (*(b + n_ * q0), w0), (*(b + n_ * q1), w1), (*(a + n_ * q1), w1)]
        quad(*(p if r else p[::-1]), 'steel')
    for e, r in ((a, 1), (b, 0)):
        p = [(*(e + n_ * 6.95), FL + 2.5), (*(e + n_ * 7.25), FL + 2.5), (*(e + n_ * 7.75), FL + 4.2), (*(e + n_ * 7.45), FL + 4.2)]
        quad(*(p if r else p[::-1]), 'steel')
windows(G1, along(57.0), 6.9, 1.2, 2.3, 4)
windows(along(151.6), H0, 6.9, 2.6, 2.4, 3)
windows(H1, along(118.5), 4.6, 1.4, 2.7, 3)

# ---- 5. the walk along the front, its curb, the crossings and the hatching ---------------------------------------------------
CO = 10.8


def slab(s0, s1, o0, o1, z=FL, ends=''):
    n = max(1, round((s1 - s0) / 12))
    for k in range(n):
        a, b = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
        quad((*FRONT.at(a, o1 - 0.18), z), (*FRONT.at(b, o1 - 0.18), z), (*FRONT.at(b, o0), z), (*FRONT.at(a, o0), z), 'slab')
        quad((*FRONT.at(a, o1), z), (*FRONT.at(b, o1), z), (*FRONT.at(b, o1 - 0.18), z), (*FRONT.at(a, o1 - 0.18), z), 'curb')
        face(FRONT, a, b, -0.6, z, 'curb', o1)
    if 'L' in ends: face(Side(FRONT.at(s0, o0), FRONT.at(s0, o1)), 0, o1 - o0, -0.6, z, 'curb')
    if 'R' in ends: face(Side(FRONT.at(s1, o1), FRONT.at(s1, o0)), 0, o1 - o0, -0.6, z, 'curb')


SE, TB0, TB1 = along(152.4), along(118.5), along(106.5)
slab(5.4, SE, 0, 5.4)
slab(SE, TB0, 0, CO, ends='L'); slab(TB0, TB1, 7.4, CO)            # the planting bed behind it is in src/sites/walmart.ts
slab(TB1, FRONT.L + 1.5, 0, CO, ends='R')


def stripe(a, b, w, mat):
    """A painted line on the asphalt between two map points, laid just over the drive (which the map draws 25 cm up) in short lengths."""
    p, q = m(*a), m(*b)
    sd, n = Side(p, q), max(1, round((q - p).length / 5))
    for k in range(n):
        c = [sd.at(sd.L * k / n, w / 2), sd.at(sd.L * (k + 1) / n, w / 2), sd.at(sd.L * (k + 1) / n, -w / 2), sd.at(sd.L * k / n, -w / 2)]
        quad(*[(v.x, v.y, ground(v.x, v.y) + 0.31) for v in c], mat)


for x0, x1, z0, z1 in ((62.6, 83.9, 2030.4, 2038.6), (120.6, 143.9, 2031.6, 2040.4)):
    for k in range(9):
        z = z0 + (z1 - z0) * k / 8
        stripe((x0, z), (x1, z + 0.035 * (x1 - x0)), 0.3, 'paint')
for k in range(14):                      # the yellow hatching where nobody may stop
    x = 154.6 + 1.6 * k
    stripe((x, 2046.6), (x - 1.9 if k else x - 1.0, 2042.6), 0.16, 'yellow')
stripe((152.8, 2042.5), (175.6, 2043.3), 0.16, 'yellow')

c = FRONT.at(TB1 + 1.6, 8.6)              # the flagpole
tube(c, 0.07, FL, FL + 10.5, 'frame', n=6)
fl = Side(c, c + FRONT.t)
for sd, k0 in ((fl, 1), (fl.flip(), -1)):
    for k in range(7):
        a, b = (0.1, 2.3) if k0 > 0 else (sd.L - 2.3, sd.L - 0.1)
        face(sd, a, b, FL + 9.0 + 0.19 * k, FL + 9.19 + 0.19 * k, 'red' if k % 2 == 0 else 'white', 0.01)
    a, b = (0.1, 1.0) if k0 > 0 else (sd.L - 1.0, sd.L - 0.1)
    face(sd, a, b, FL + 9.57, FL + 10.33, 'machine', 0.02)

# ---- 6. the garden centre: its gate wall, block pillars, black fence and rows of plants ----------------------------------------------
GZ = 0.95                                # its floor
g0, g1, g2, g3 = m(177.6, 2045.6), m(188.0, 2045.9), m(207.0, 2046.4), m(206.4, 2070.6)
quad(*[(*q, GZ) for q in (m(207, 2070.6), m(207, 2045.8), m(182.4, 2045.4), m(181.8, 2070.6))], 'slab')
gate = Side(g1, g0)                      # seen from the lot, left to right
box(gate, 0, gate.L, -0.8, 0, ZB, FL + 4.3, 'base', skip='BF')
GD = [(3.6, 6.6, GZ, FL + 2.5)]
holed(gate, ZB, FL + 4.3, GD, 'base')
opening(gate, *GD[0], 0.7, 'base'); face(gate, 3.6, 6.6, GZ, FL + 2.5, 'glass_dark', -0.7)
for k in range(9):
    s = 3.6 + 3.0 * k / 8
    face(gate, s - 0.03, s + 0.03, GZ, FL + 2.5, 'fence', -0.5)
box(gate, -0.1, gate.L + 0.1, -0.9, 0.1, FL + 4.3, FL + 4.5, 'cap')
text(gate, 5.1, 0.04, FL + 3.35, 'Outdoor Living', 0.5, 'word_dark', width=4.6)
back = Side(g0, m(177.9, 2053.6))        # its return to the store
box(back, 0, back.L, -0.5, 0, ZB, FL + 4.3, 'base', skip='B')
gs = Side(m(188.0, 2041.6), m(177.2, 2041.2))        # the walk outside the gate and the fence
for a, b in ((m(178.6, 2043.4), m(188, 2043.7)), (m(188, 2043.7), m(207.4, 2044.4))):
    sd = Side(b, a)
    quad((*sd.at(0, 0), GZ + 0.02), (*sd.at(sd.L, 0), GZ + 0.02), (*sd.at(sd.L, -2.4), GZ + 0.02), (*sd.at(0, -2.4), GZ + 0.02), 'slab')
    face(sd, 0, sd.L, -0.4, GZ + 0.02, 'curb')


def pillared(a, b, n):
    """A stretch of block pillars with a low wall and black railings between them."""
    sd = Side(a, b)
    for k in range(n + 1):
        s = sd.L * k / n
        if k < n:
            box(sd, s + 0.45, s + sd.L / n - 0.45, -0.15, 0.15, ZB, GZ + 1.05, 'stucco', skip='BLR')
            box(sd, s + 0.45, s + sd.L / n - 0.45, -0.2, 0.2, GZ + 1.05, GZ + 1.15, 'cap', skip='BLR')
            fence([tuple(sd.at(s + 0.45)), tuple(sd.at(s + sd.L / n - 0.45))], GZ + 1.15, 1.85, 'fence', step=0.42)
        box(sd, s - 0.45, s + 0.45, -0.45, 0.45, ZB, GZ + 3.1, 'tower', skip='B')
        box(sd, s - 0.52, s + 0.52, -0.52, 0.52, GZ + 3.1, GZ + 3.28, 'cap')


pillared(g2, g1, 4)
pillared(g3, g2, 5)
for x in (185.5, 190.5, 195.5, 200.5):   # tables of plants in rows, as the aerial view shows
    for z in (2050.5, 2056.0, 2061.5, 2066.5):
        t = Side(m(x - 1.6, z), m(x + 1.6, z))
        box(t, 0, t.L, -0.7, 0.7, GZ + 0.5, GZ + 0.62, 'wood')
        k = round(x + z) % 4
        for a in (0.1, 1.15, 2.2):
            box(t, a, a + 0.9, -0.55, 0.55, GZ + 0.62, GZ + 0.95 + 0.12 * ((k + round(a)) % 3), 'bloom' if (k + round(a * 2)) % 4 == 0 else 'plants', skip='B')
yard = [tuple(m(206.4, 2070.6)), tuple(m(205.6, 2092.5)), tuple(m(196.4, 2092.8))]          # the wire-fenced yard behind it
fence(yard, 0.75, 2.4, 'wire', step=1.5)
for z in (2074.5, 2080.5, 2086.5):       # its racks
    t = Side(m(198.6, z), m(204.2, z))
    for h in (0.75, 1.85):
        box(t, 0, t.L, -0.6, 0.6, h + 0.05, h + 0.16, 'line')
        for a in (0.2, 2.0, 3.8):
            box(t, a, a + 1.5, -0.5, 0.5, h + 0.16, h + 0.75, ('wood', 'plants', 'filled')[round(a + z) % 3], skip='B')

# ---- 7. the back: the truck wells' walls, the bale room and the yard's bin store --------------------------------------------------------


def low_wall(points, h, mat='base', w=0.35):
    for a, b in zip(points, points[1:]):
        sd = Side(m(*a), m(*b))
        z = max(ground(*sd.a), ground(*sd.b))
        box(sd, -w / 2, sd.L + w / 2, -w / 2, w / 2, ZB, z + h, mat, skip='B')


low_wall([(48.5, 2157.4), (75.9, 2158.4)], 1.4)
low_wall([(62.4, 2169.4), (62.2, 2174.2), (90.8, 2175.4), (91.0, 2170.4)], 2.0)
for x, w, h, c in ((68.5, 3.0, 1.5, 'line'), (74.0, 4.5, 1.7, 'wood'), (81.0, 4.0, 1.5, 'kit'), (86.8, 3.0, 1.8, 'line')):
    v = m(x, 2172.3)
    sd = Side(v - Vector((w / 2, 0)), v + Vector((w / 2, 0)))
    box(sd, 0, w, -1.1, 1.1, ground(v.x, v.y) - 0.2, ground(v.x, v.y) + h, c, skip='B')
br = Side(S2.at(9.5, 0), S2.at(14.0, 0))
box(br, 0, br.L, 0, 5.0, ZB, FL + 3.4, 'stucco', skip='KB')
box(br, -0.12, br.L + 0.12, 0, 5.12, FL + 3.4, FL + 3.6, 'cap', skip='KB')
box(br, br.L, br.L + 8.0, 4.6, 5.0, ZB, FL + 1.6, 'base', skip='B')
box(E2, 14.2, 15.8, 1.8, 5.2, 0.2, FL + 1.7, 'kit', skip='B')     # the generator by the east dock
box(S4, 7.0, 12.6, 0, 3.0, ZB, FL + 2.6, 'block', skip='KB')      # the plant room at the south-east

# ---- 8. the white roof: skylights in staggered rows, and the units -----------------------------------------------------------------------
RZ = FL + 6.7
ax, ay = FRONT.t, -FRONT.n
for j in range(13):
    for i in range(14):
        s, o = 11.0 + 9.75 * i + (4.9 if j % 2 else 0), 13.0 + 5.4 * j
        c = FRONT.a + ax * s + ay * o
        if s > 137 or c.x > 43:
            continue
        poly([(*(c + ax * u + ay * v), RZ + 0.4) for u, v in ((-0.8, 0.8), (-0.8, -0.8), (0.8, -0.8), (0.8, 0.8))][::-1], 'sky')
B_ = Side(P[1], P[0])                    # along the front from west to east, so -o is into the roof


def on_roof(x, z, w, d, h=1.0, mat='kit'):
    v = m(x + 1.7, z + 2.3) - B_.a
    s, o = v.dot(B_.t), v.dot(B_.n)
    if h > 1.2:
        unit(B_, s, o, w, d, RZ, h, mat, curb=0.25)
    else:                                # the small ones plainer: a box with its fan
        box(B_, s - w / 2, s + w / 2, o - d / 2, o + d / 2, RZ, RZ + h + 0.2, mat, skip='B')
        box(B_, s - 0.55, s + 0.55, o - 0.55, o + 0.55, RZ + h + 0.2, RZ + h + 0.24, 'line', skip='BFKLR')


for x, z, w, d, h in ((59, 2070, 5.5, 3.4, 1.7), (83, 2064, 3.3, 4, 1.5), (121.5, 2065, 2.8, 4.5, 1.5), (156, 2072, 2.6, 4.5, 1.5), (135.5, 2093, 5, 3.3, 1.7),
                      (110.5, 2107.5, 2.6, 4.5, 1.5), (57.5, 2114.5, 5.5, 3.5, 1.7), (154.5, 2115, 2.6, 4.5, 1.5), (71.5, 2095, 2.4, 2.8, 1), (82, 2098.8, 2.4, 2, .9),
                      (81, 2118, 2.6, 2.8, 1), (45, 2053.6, 2.6, 2.8, 1), (42, 2081.8, 2.6, 2.6, 1), (41, 2119, 2.4, 2, .9), (77, 2147, 2.6, 4.2, 1.4),
                      (89.6, 2138.5, 2.7, 2.5, 1), (80, 2151.5, 2, 2, .9), (91, 2152, 2, 2, .9), (128, 2131, 2.6, 3, 1), (127, 2137.6, 2.4, 2.2, 1),
                      (151.5, 2131.5, 2.4, 2.2, 1), (151.5, 2135.2, 2.4, 2, .9)):
    on_roof(x, z, w, d, h)
for x in (72.5, 78.4, 85.8, 92, 98.4, 106, 119.6, 124.4, 138.4, 149):     # the row along the front parapet
    on_roof(x, 2051.4 + (x - 79) * 0.034, 2.3, 2.1, 0.95)

finish('walmart_supercenter', MATS, __file__, high=8.0, floor=0.8)
