# Builds Chinook Village, WSU's apartments along Chinook Drive, for Pullman Live (decision 0346): the twelve buildings of
# flats, the rows and pairs of townhouses, and the small hall (O) and the tall one (I).
#
# From the 2024 lidar survey's own points: every roof's place, turn and height, the corners of the flats where the top
# storey steps back over a small lower roof (one storey up at one end, two at the other), their decks, and each row's
# steps. From the two photos on the university housing page (the front and the back of a building of flats, with L behind):
# pale blue-grey lap boards in white trim, an open stair with boarded rails in the middle of the front, pairs of decks
# with white railings behind and teal doors onto them; and the townhouses' doors under small dark roofs.
# Estimates: the backs and ends of the townhouses, the flats' end walls, and both halls' doors and windows.
#
# usage: python -I chinook_village.py <ground.json> <out.blend> <out.glb> <A..Z, with the unit's number in a row: K2> <seat>
#   ground.json from node tools/landmark-footprint.mjs "Chinook Village - U" --grid 2 --margin 12 --around --json; the seat is the survey's height
#   at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/chinook_village_u.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH, SEAT = ARGS[3].upper(), float(ARGS[4])
MATS = {
    'boards': ('siding', rgb(222, 234, 244)),
    'white': ('trim', rgb(252, 251, 248)),
    'foot': ('stone', rgb(190, 188, 182)),
    'roof': ('shingle', rgb(118, 98, 92)),
    'fascia': ('trim', rgb(212, 212, 208)),
    'fascia2': ('trim', rgb(250, 248, 244)),
    'under': ('trim', rgb(172, 172, 168)),
    'well': ('siding', rgb(150, 162, 160)),
    'teal': ('trim', rgb(48, 122, 110)),
    'pale': ('trim', rgb(236, 238, 234)),
    'door': ('trim', rgb(96, 72, 62)),
    'plate': ('trim', rgb(246, 246, 244)),
    'ink': ('trim', rgb(58, 84, 128)),
    'deck': ('wood', rgb(190, 180, 164)),
    'vent': ('iron', rgb(110, 106, 102)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
STAND.add('well')
K, OVER, SLAB, STOREY = 0.33, 0.45, 0.24, 2.55
# The flats: place, turn (the front, up the hill, at +v), where the roof starts along the front, the ridge's place and
# height, and how far under it the lower roofs at the corners stand, left and right, seen from the front.
FLATS = {
    'A': (1358.8, 739.2, 171.7, -10.2, -0.4, 76.86, 4.1, 4.1), 'B': (1336.0, 742.35, 171.5, -9.35, -0.4, 77.63, 6.8, 4.2),
    'C': (1312.58, 745.85, 172.0, -8.8, -0.4, 78.43, 6.95, 4.2), 'E': (1355.0, 764.3, 171.2, -9.9, 0.0, 73.8, 6.75, 4.05),
    'F': (1355.6, 790.35, 171.5, -7.7, 0.0, 70.47, 6.9, 4.1), 'S': (1102.9, 899.8, -162.6, -8.4, -0.2, 61.9, 4.05, 4.1),
    'T': (1077.03, 894.97, -163.3, -9.3, -0.6, 63.1, 6.95, 4.2), 'U': (1060.92, 875.05, -163.1, -8.8, -0.4, 62.79, 6.95, 4.2),
    'V': (1065.8, 851.8, -163.1, -9.4, -0.4, 64.31, 6.9, 4.2), 'X': (1109.05, 864.68, -163.3, -8.9, -0.6, 67.06, 6.9, 4.25),
    'Z': (1148.9, 876.58, -163.3, -8.7, -0.6, 66.48, 7.0, 4.2),
}
# The townhouses, a row at a time: the row's place and turn, and each unit's map building (x, z), its two ends, and its
# ridge's place and height.
ROWS = {
    'R': ((1176.5, 901.3, 171.4), [(1170.65, 901.77, 0.7, 12.3, 0.2, 60.17), (1182.3, 900.9, -10.5, 0.7, -1.0, 60.17)]),
    'Q': ((1208, 899.3, 171.6), [(1196.25, 899.45, 6.25, 17.4, 1.6, 59.27), (1219.8, 899.13, -15.5, -4.75, -0.8, 58.06), (1208.0, 899.27, -4.75, 6.25, 0.4, 58.67)]),
    'P': ((1246, 893.7, 172.1), [(1236.14, 897.32, 6.5, 17.5, -0.96, 57.77), (1246.05, 893.67, -4.3, 6.5, 0.39, 57.77), (1255.92, 889.94, -15.5, -4.3, 1.79, 57.77)]),
    'N': ((1324.9, 853.2, 173), [(1320.56, 855.52, 1.0, 12.0, -0.71, 59.29), (1329.16, 850.88, -10.0, 1.0, 0.65, 59.3)]),
    'M': ((1350.5, 849.6, 172.1), [(1346.16, 851.92, 2.0, 13.0, -0.7, 59.22), (1354.8, 847.26, -9.0, 2.0, 0.52, 59.22)]),
    'L': ((1351.3, 819, 171.6), [(1356.9, 817.27, -9.5, 1.5, 0.4, 63.58), (1345.7, 820.73, 1.5, 12.5, -0.79, 63.59)]),
    'K': ((1320, 824.2, 171.1), [(1331.4, 822.07, -16.0, -5.0, 0.79, 64.25), (1319.75, 823.27, -5.0, 6.0, -0.4, 64.25), (1308.65, 827.2, 6.0, 17.0, -1.6, 64.25)]),
    'G': ((1324.5, 792.7, 171.1), [(1314.5, 795.9, 6.5, 17.5, -1.0, 68.75), (1324.5, 792.68, -4.5, 6.5, 0.2, 68.75), (1334.48, 789.52, -15.5, -4.5, 1.25, 68.75)]),
    'J': ((1293.8, 840, -98.4), [(1293.1, 834.23, 0.25, 12.0, -0.22, 63.63), (1294.5, 845.88, -11.0, 0.25, -1.48, 62.4)]),
    'H': ((1294.4, 804, -98.4), [(1294.3, 798.13, -0.5, 11.0, 0.02, 68.44), (1294.5, 809.92, -11.5, -0.5, -1.2, 67.23)]),
    'D': ((1298.8, 773, -98.4), [(1299.54, 768.14, 0.25, 12.0, -1.6, 72.68), (1298.0, 777.66, -10.5, 0.25, -2.8, 71.46)]),
    'W': ((1084.05, 872.92, -73.2), [(1084.05, 872.92, -11.9, -0.75, 0.4, 61.36), (0, 0, -0.75, 11.4, -0.8, 62.56)]),
    'Y': ((1124.55, 884.2, -73), [(1124.55, 884.2, -12.0, -0.75, -0.24, 62.6), (0, 0, -0.75, 11.0, -1.52, 63.81)]),
}


def sign(sd, s, z, letter):
    """A white plate with the building's letter."""
    face(sd, s - 0.34, s + 0.34, z - 0.36, z + 0.36, 'plate', 0.05)
    text(sd, s, 0.065, z, letter, 0.42, 'ink')


def downpipe(sd, s, top):
    pipe(sd, s, seen(sd, s), top)


def flats(x, z, turn, u0, vr, h, low_left, low_right):
    """A building of flats, three storeys behind and two and a half in front (S, two behind)."""
    place(x, z, SEAT)
    F = turned(x, z, turn)
    hr, half = up(h), 7.0
    rule = lambda px, py: hr - K * abs((Vector((px, py)) - F(0, 0)).dot(F(0, 1) - F(0, 0)) - vr)
    u1, a, b, step = u0 + 19.3, u0 + 2.6, u0 + 16.5, 2.55     # the ends, the full-depth middle, and where the corners begin
    for v0, v1, c, d in ((vr - half, vr, u0, u1), (vr, step, u0, u1), (step, vr + half, a, b)):
        roof([F(c, v0), F(d, v0), F(d, v1), F(c, v1)], rule, SLAB)
    wu0, wu1, vb, vf, vs = u0 + 0.3, u1 - 0.3, vr - half + OVER, vr + half - OVER, step - OVER
    wa, wb = a + 0.3, b - 0.3
    floors = [hr - 10.15 + STOREY * k for k in range(3)]
    if WHICH == 'S':
        floors = floors[1:]
    top = rule(*F(0, vb)) - SLAB
    # behind: the decks, a wall between the two flats, and a wide window beyond each
    rear = lap(F(wu1, vb), F(wu0, vb), rule, SLAB)
    m, deep, wide = rear.L / 2, 1.55, 4.75
    for i, fz in enumerate(floors):
        for side in (-1, 1):
            panes(rear, m + side * 1.9, fz + 0.95, 1.2, 1.3)
            s = m + side * 3.95
            lo = max(fz, seen(rear, s) + 0.06) if i == 0 else fz
            door(rear, s - 0.45, s + 0.45, lo + 0.03, 2.05, mat='teal')
            face(rear, s - 0.3, s + 0.3, lo + 0.35, lo + 1.9, 'pale', 0.07)
            panes(rear, m + side * 6.2, fz + 0.75, 1.9, 1.5)
            box(rear, m + side * 3.2 - 0.09, m + side * 3.2 + 0.09, 0, 0.15, fz + 1.95, fz + 2.15, 'light', skip='KT')
        if i:
            box(rear, m - wide, m + wide, 0, deep, fz - 0.28, fz - 0.02, 'deck', skip='KF')
            edge = rear.part(m - wide, m + wide, deep)
            face(edge, 0, edge.L, fz - 0.28, fz - 0.02, 'white')
            for c, d in ((0.05, wide - 0.1), (wide + 0.1, 2 * wide - 0.05)):
                bars(edge, c, d, fz, 'white', every=0.28)
            for p, q in ((rear.at(m - wide, 0), rear.at(m - wide, deep)), (rear.at(m + wide, deep), rear.at(m + wide, 0))):
                sd = Side(p, q)
                bars(sd, 0.05, sd.L, fz, 'white', every=0.3)
    for s, r in ((m, 0.07), (m - wide + 0.08, 0.08), (m + wide - 0.08, 0.08)):
        back = 0 if s == m else deep - 0.18
        box(rear, s - r, s + r, back, deep + 0.02, min(seen(rear, s, deep), seen(rear, s, 0.3)) - 0.3, floors[-1] + (2.1 if s == m else 1.05), 'white', skip='B' if s == m else 'TB')
    # the ends
    for p, q, peak in (((wu1, vs), (wu1, vb), vs - vr), ((wu0, vb), (wu0, vs), vr - vb)):
        sd = lap(F(*p), F(*q), rule, SLAB, peak=peak)
        for fz in floors:
            panes(sd, sd.L * (0.32 if p[0] == wu1 else 0.68), fz + 1.3, 0.75, 0.75)
    # the front: the middle with its open stair, and the corners
    well = 1.3
    mid = (wa + wb) / 2
    for p, q, c in ((wa, mid - well, (True, False)), (mid + well, wb, (False, True))):
        sd = lap(F(p, vf), F(q, vf), rule, SLAB, corners=c)
        for i, fz in enumerate(floors):
            for f in (0.25, 0.72):
                s = sd.L * f
                lo = max(fz + 0.95, seen(sd, s) + 0.3)
                if fz + 2.15 - lo > 0.35:
                    panes(sd, s, lo, 1.35, fz + 2.15 - lo)
        downpipe(sd, 0.25 if p == wa else sd.L - 0.25, rule(*sd.at(0)) - SLAB)
        if p != wa:
            sign(sd, 0.55, floors[-1] + 0.3, WHICH)
    for p, q, r in ((F(wa, vs), F(wa, vf), (True, True)), (F(wb, vf), F(wb, vs), (True, True))):
        lap(p, q, rule, SLAB, corners=(False, False))
    stairs(F, mid - well, mid + well, vf, floors, rule)
    for c, d, lowered, right in ((wu0, wa, low_left, False), (wb, wu1, low_right, True)):
        face_wall = lap(F(c, vs), F(d, vs), rule, SLAB, corners=(not right, right))
        base = hr - lowered + K * (4 - vs)                    # the small roof, falling away from the set-back wall
        lean = lambda px, py, base=base: base - K * ((Vector((px, py)) - F(0, 0)).dot(F(0, 1) - F(0, 0)) - vs)
        e0, e1 = (c - 0.3, d) if not right else (c, d + 0.3)
        roof([F(e0, vs), F(e1, vs), F(e1, vf + OVER), F(e0, vf + OVER)], lean, 0.2)
        sd = lap(F(c, vf), F(d, vf), lean, 0.2, corners=(not right, right))
        p, q = (F(d, vf), F(d, vs)) if right else (F(c, vs), F(c, vf))
        lap(p, q, lean, 0.2, corners=(right, not right))
        for fz in floors:
            lo = max(fz + 0.95, seen(sd, sd.L / 2) + 0.3)
            if lean(*sd.at(0)) - 0.2 > fz + 2.25:
                panes(sd, sd.L / 2, lo, 1.3, fz + 2.15 - lo)
    for u in (u0 + 5, u0 + 14):
        c = F(u, vr - 2.5)
        tube(c, 0.07, rule(*c) - 0.1, rule(*c) + 0.4, 'vent', n=5)


def stairs(F, u0, u1, vf, floors, rule):
    """The open stair in the middle of the front: its three walls, the landings with boarded rails, and the flights."""
    deep = 4.2
    sd = Side(F(u0, vf), F(u1, vf))
    top = rule(*sd.at(0)) - SLAB
    low = seen(sd, sd.L / 2) - 0.5
    for p, q in ((sd.at(0, 0), sd.at(0, -deep)), (sd.at(0, -deep), sd.at(sd.L, -deep)), (sd.at(sd.L, -deep), sd.at(sd.L, 0))):
        wall(p, q, top + 0.1, [(99, 'well')], foot=low)
    quad(*[(*sd.at(s, o), top) for s, o in ((0, -deep), (sd.L, -deep), (sd.L, 0), (0, 0))], 'under')
    face(sd, 0, sd.L, top - 0.25, top + 0.02, 'white', 0.01)
    g = seen(sd, sd.L / 2) + 0.06
    quad(*[(*sd.at(s, o), g) for s, o in ((0, 0.6), (sd.L, 0.6), (sd.L, -deep), (0, -deep))], 'foot')
    back = Side(sd.at(0, -deep), sd.at(sd.L, -deep))
    for z in floors:
        for s in (0.62, sd.L - 0.62):
            if z + 2.05 > g:
                door(back, s - 0.42, s + 0.42, max(z, g) + 0.02, 2.0, mat='teal')
    for z in floors[1:]:
        if z < g + 0.5: continue
        box(sd, 0, sd.L, -1.2, 0.02, z - 0.28, z, 'white', skip='KLR')
        quad(*[(*sd.at(s, o), z + 0.01) for s, o in ((0, 0), (sd.L, 0), (sd.L, -1.2), (0, -1.2))], 'deck')
        face(sd, 0.02, sd.L - 0.02, z, z + 1.0, 'well', 0.03)
        box(sd, 0, sd.L, -0.05, 0.06, z + 1.0, z + 1.08, 'white', skip='KLR')
    for a, b in zip([g] + [f for f in floors[1:] if f > g + 0.5], [f for f in floors[1:] if f > g + 0.5]):
        poly([(*sd.at(0.1, -1.6), a), (*sd.at(sd.L - 0.1, -1.6), b - 0.25), (*sd.at(sd.L - 0.1, -1.6), b + 0.05), (*sd.at(0.1, -1.6), a + 0.3)], 'deck')
    for s in (-0.07, sd.L + 0.07):
        box(sd, s - 0.07, s + 0.07, 0, 0.05, low, top, 'white', skip='KTB')


def townhouse(F, u0, u1, vr, h, first, last, above_left, above_right, letter=None):
    """A unit of two townhouses, two storeys: doors at its two ends under small dark roofs."""
    hr, half = up(h), 5.55
    rule = gable(F, u0 - (0.3 if first else 0), u1 + (0.3 if last else 0), vr - half, vr, vr + half, hr, K, t=SLAB)
    vf, vb = vr + half - OVER, vr - half + OVER
    f1 = hr - 6.95
    f2 = f1 + 2.6
    front, rear = lap(F(u0, vf), F(u1, vf), rule, SLAB), lap(F(u1, vb), F(u0, vb), rule, SLAB)
    for p, q, end, shown in (((u1, vf), (u1, vb), last, above_right), ((u0, vb), (u0, vf), first, above_left)):
        if shown:
            sd = lap(F(*p), F(*q), rule, SLAB, peak=half - OVER, corners=(end, end))
            if end:
                panes(sd, sd.L * 0.3, f2 + 1.0, 1.0, 1.1)
                panes(sd, sd.L * 0.7, f2 + 1.0, 1.0, 1.1)
    L = front.L
    for side in (0, 1):
        at = (lambda s: s) if side == 0 else (lambda s: L - s)
        d = at(1.75)
        z = max(f1, seen(front, d) + 0.06)
        door(front, d - 0.46, d + 0.46, z + 0.02, 2.05)
        roof([front.at(d - 0.95, 0), front.at(d + 0.95, 0), front.at(d + 0.95, 1.0), front.at(d - 0.95, 1.0)],
             lambda x, y, z=z: z + 2.75 - 0.35 * (Vector((x, y)) - front.at(0)).dot(front.at(0, 1) - front.at(0)), 0.14)
        box(front, d - 0.8, d + 0.8, 0, 1.15, min(seen(front, d, 1.2), z) - 0.4, z, 'foot', skip='KB')
        steps(front, d - 0.7, d + 0.7, z - 0.17, mat='foot', out=1.15)
        for s in (3.45,):
            panes(front, at(s), max(f1 + 0.95, seen(front, at(s)) + 0.3), 1.3, 1.2)
        panes(front, at(1.9), f2 + 0.95, 1.4, 1.25)
        e = at(2.0)                                       # behind: a patio door, and windows over it
        y = max(f1, seen(rear, e) + 0.08)
        window(rear, e - 0.85, e + 0.85, y + 0.05, y + 2.05, trim='white', edge=0.08)
        box(rear, e - 1.3, e + 1.3, 0, 1.7, min(seen(rear, e, 1.7), y) - 0.4, y - 0.02, 'foot', skip='KB')
        panes(rear, at(4.2), f1 + 0.95, 1.2, 1.2)
        for s in (1.7, 4.2):
            panes(rear, at(s), f2 + 0.95, 1.3, 1.2)
    box(rear, L / 2 - 0.05, L / 2 + 0.05, 0, 1.9, seen(rear, L / 2, 1) - 0.4, max(f1, seen(rear, L / 2)) + 1.8, 'boards', skip='KB')
    downpipe(front, 0.25, rule(*front.at(0)) - SLAB)
    if letter:
        sign(front, L / 2, f2 + 1.0, letter)
    c = F((u0 + u1) / 2 + 1.5, vr - 2)
    tube(c, 0.07, rule(*c) - 0.1, rule(*c) + 0.4, 'vent', n=5)


def hall_o():
    """The small hall: one slope, high at the front, with a flat porch round that corner."""
    place(1149.42, 901.68, SEAT)
    F = turned(1149.42, 901.68, -163.3)
    rule = lambda x, y: up(58.84) + K * (Vector((x, y)) - F(0, 0)).dot(F(0, 1) - F(0, 0))
    u0, u1, v0, v1 = -5.35, 3.2, -5.6, 3.1
    roof([F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], rule, SLAB)
    a, b, c, d = u0 + 0.3, u1 - 0.1, v0 + 0.4, v1 - 0.1
    for p, q in (((a, d), (b, d)), ((b, d), (b, c)), ((b, c), (a, c)), ((a, c), (a, d))):
        sd = lap(F(*p), F(*q), rule, SLAB)
        if p == (a, d):
            z = seen(sd, 5.6) + 0.08
            door(sd, 4.9, 6.3, z, 2.1, mat='teal', glass=0.3)
            panes(sd, 2.2, z + 0.95, 1.6)
            for s in (1.6, 4.1, 6.6):
                panes(sd, s, z + 3.5, 1.5, 0.75)
        else:
            z = seen(sd, sd.L / 2) + 0.1
            for s in (sd.L * 0.3, sd.L * 0.7):
                if p != (b, c): panes(sd, s, z + 1.0, 1.3, 1.1)
    porch = lambda x, y: up(57.5)
    roof([F(-2, 3.0), F(3.2, 3.0), F(3.2, 5.2), F(-2, 5.2)], porch, 0.28)
    roof([F(3.1, -2.5), F(5.6, -2.5), F(5.6, 5.2), F(3.1, 5.2)], porch, 0.28)
    for u, v in ((-1.8, 5.0), (1.8, 5.0), (5.4, 5.0), (5.4, 1.2), (5.4, -2.3)):
        p = F(u, v)
        tube(p, 0.1, ground(*p) - 0.3, up(57.25), 'white', n=6, top=False)


def hall_i():
    """The tall hall: three storeys under one long slope falling south, with a raised light at its high corner."""
    place(1334.0, 769.35, SEAT)
    F = turned(1334.0, 769.35, -8.7)
    rule = lambda x, y: up(72.66) - K * (Vector((x, y)) - F(0, 0)).dot(F(0, 1) - F(0, 0))
    u0, u1, v0, v1 = -9.0, 4.2, -6.8, 6.1
    roof([F(u0, v0), F(u1, v0), F(u1, v1), F(u0, v1)], rule, SLAB)
    a, b, c, d = u0 + 0.3, u1 - 0.3, v0 + 0.3, v1 - 0.45
    floors = [up(70.4) - 2.55 * k for k in (3, 2, 1)]
    for p, q in (((a, d), (b, d)), ((b, d), (b, c)), ((b, c), (a, c)), ((a, c), (a, d))):
        sd = lap(F(*p), F(*q), rule, SLAB)
        n = round(sd.L / 3.2)
        for k in range(n):
            s = sd.L * (k + 0.5) / n
            for j, z in enumerate(floors):
                g = seen(sd, s) + 0.3
                if z + 2.1 < g + 0.5: continue
                if p == (b, c) and k == 1 and j == 1:
                    door(sd, s - 0.9, s + 0.9, max(z, g - 0.25), 2.1, mat='teal', glass=0.3)
                    box(sd, s - 1.4, s + 1.4, 0, 1.4, max(z, g - 0.25) + 2.4, max(z, g - 0.25) + 2.58, 'white', skip='K')
                else:
                    lo = max(z + 0.95, g)
                    panes(sd, s, lo, 1.5, z + 2.2 - lo)
    light = lambda x, y: up(76.5) - 0.5 * ((Vector((x, y)) - F(0, 0)).dot(F(0, 1) - F(0, 0)) + 6.5)
    roof([F(0.6, -6.6), F(4.0, -6.6), F(4.0, -2.9), F(0.6, -2.9)], light, 0.2)
    for p, q in (((0.8, -3.1), (3.8, -3.1)), ((3.8, -3.1), (3.8, -6.4)), ((3.8, -6.4), (0.8, -6.4)), ((0.8, -6.4), (0.8, -3.1))):
        wall(F(*p), F(*q), light, [(99, 'white')], foot=up(72.5), over=0.2)
    sd = Side(F(3.8, -6.4), F(0.8, -6.4))
    panes(sd, sd.L / 2, up(75.1), 2.2, 0.9)


if WHICH in FLATS:
    flats(*FLATS[WHICH])
elif WHICH == 'O':
    hall_o()
elif WHICH == 'I':
    hall_i()
else:
    frame, units = ROWS[WHICH[0]]
    alone = WHICH[0] in 'WY'
    k = 0 if alone else int(WHICH[1]) - 1
    place(units[k][0], units[k][1], SEAT)
    F = turned(*frame)
    lo, hi = min(u[2] for u in units), max(u[3] for u in units)
    for j, (_, _, u0, u1, vr, h) in enumerate(units):
        if alone or j == k:
            middle = len(units) == 3 and abs(u0 + u1 - lo - hi) < 3 or len(units) == 2 and u1 == hi
            # a wall between two units shows only where this one's roof stands over its neighbour's
            over = lambda e: not any(abs(n[2 if e == u1 else 3] - e) < 0.1 and abs(n[4] - vr) < 0.1 and n[5] >= h for n in units if n[2] != u0)
            townhouse(F, u0, u1, vr, h, u0 == lo, u1 == hi, over(u0), over(u1), WHICH[0] if middle else None)

finish('chinook_village_' + WHICH.lower(), MATS, __file__, high=8.5 if WHICH in FLATS or WHICH == 'I' else 5.5, floor=0.0)
