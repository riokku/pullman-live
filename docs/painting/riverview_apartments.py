# Builds the Riverview Apartments on the Bypass Drive hill for Pullman Live (decision 0344): the three apartment
# buildings (N, W and S), the office (O) and the maintenance shed (M).
#
# From the 2024 lidar survey's own points: every roof (five down in twelve, all to one line of eaves), the sections that
# step in towards the ends, the small gables over the stairs front and back, the stores at the corners, the office's
# porch, the shed's single slope, and the hill, which shows a fourth storey behind. From the photo of N's front on
# affordablehousingonline.com: tan lap boards on two storeys, olive upright boards above, white bands and corners, blue
# stair bays open from the second floor up, gabled porches, recessed blue balconies with dark railings.
# Estimates: W and S follow N's photo; the backs, the ends, the office and the shed have no photo of their walls.
#
# usage: python -I riverview_apartments.py <ground.json> <out.blend> <out.glb> <N|W|S|O|M>
#   ground.json from node tools/landmark-footprint.mjs "Riverview Apartments" --at 862.5,2296.9 --grid 2 --margin 16 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/riverview_n.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH = ARGS[3]
MATS = {
    'tan': ('siding', rgb(226, 214, 196)),
    'olive': ('siding', rgb(206, 202, 178)),
    'blue': ('siding', rgb(138, 148, 162)),
    'hall': ('trim', rgb(92, 98, 108)),
    'white': ('trim', rgb(250, 247, 240)),
    'foot': ('stone', rgb(192, 186, 174)),
    'roof': ('shingle', rgb(134, 134, 138)),
    'fascia': ('trim', rgb(214, 210, 202)),
    'fascia2': ('trim', rgb(248, 245, 238)),
    'under': ('trim', rgb(178, 174, 166)),
    'deck': ('stone', rgb(182, 178, 170)),
    'rail': ('iron', rgb(66, 66, 70)),
    'door': ('trim', rgb(236, 232, 222)),
    'vent': ('iron', rgb(84, 84, 88)),
    'line': ('trim', rgb(196, 192, 184)),
    'dock': ('trim', rgb(236, 232, 224)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
STAND.add('olive')
K, OVER, SLAB, STOREY = 0.417, 0.45, 0.28, 2.72


def boards(p, q, rule, f3, peak=None, tall=True):
    """A wall: concrete foot, tan boards, a white band at the top storey's floor and olive boards above."""
    sd = Side(p, q)
    g = max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + 0.15
    wall(p, q, rule, [(g, 'foot'), (f3 - 0.16, 'tan'), (f3 + 0.12, 'white'), (99, 'olive')] if tall else [(g, 'foot'), (99, 'tan')], over=SLAB, peak=peak)
    return sd


def corner(sd, s, z1, z0=None):
    box(sd, s - 0.08, s + 0.08, 0, 0.05, seen(sd, s) + 0.1 if z0 is None else z0, z1, 'white', skip='KTB')


def panes(sd, s, z, wide=1.5, high=1.4):
    window(sd, s - wide / 2, s + wide / 2, z, z + high, trim='white', edge=0.1)


def small_gable(sd, c, half, z0, rise, back, out, mat='blue', fall=0.22):
    """A gabled roof standing out from a wall, and its boarded front: `z0` its eaves, `back` how far in its ridge runs."""
    for s in (-1, 1):
        at3 = lambda u, o, z: (*sd.at(c + u, o), z)
        ring = [at3(0, -back, z0 + rise), at3(s * half, 0, z0), at3(s * half, out, z0), at3(0, out, z0 + rise)]
        poly(ring if s < 0 else ring[::-1], 'roof')
        low = [at3(s * half, 0, z0 - fall), at3(s * half, out, z0 - fall), at3(0, out, z0 + rise - fall), at3(0, 0, z0 + rise - fall)]
        poly(low[::-1] if s < 0 else low, 'under')
        rake = [at3(s * half, out, z0 - fall), at3(0, out, z0 + rise - fall), at3(0, out, z0 + rise), at3(s * half, out, z0)]
        poly(rake if s < 0 else rake[::-1], 'fascia2')
        edge = [at3(s * half, 0, z0 - fall), at3(s * half, out, z0 - fall), at3(s * half, out, z0), at3(s * half, 0, z0)]
        poly(edge if s < 0 else edge[::-1], 'fascia2')
    o = out - 0.3
    poly([(*sd.at(c - half + 0.1, o), z0 - fall), (*sd.at(c + half - 0.1, o), z0 - fall), (*sd.at(c, o), z0 + rise - fall)], mat)


def railing(sd, s0, s1, z, out=0.0):
    """Dark metal railings: a bar at the top and the bottom, and thin uprights between."""
    for h in (0.12, 0.98):
        box(sd, s0, s1, out - 0.03, out + 0.03, z + h, z + h + 0.06, 'rail', skip='LR')
    n = round((s1 - s0) / 0.3)
    for k in range(n + 1):
        s = s0 + 0.02 + (s1 - s0 - 0.04) * k / n
        face(sd, s - 0.02, s + 0.02, z + 0.18, z + 0.98, 'rail', out)


def balconies(sd, a, b, floors, top, deep=1.5):
    """A stack of balconies set back into the wall: blue boards, a window and a glass door on each, and dark railings."""
    inner = Side(sd.at(a, -deep), sd.at(b, -deep))
    low = min(seen(sd, a), seen(sd, b)) - 0.5
    for p, q in ((sd.at(a, 0), sd.at(a, -deep)), (sd.at(a, -deep), sd.at(b, -deep)), (sd.at(b, -deep), sd.at(b, 0))):
        wall(p, q, top, [(99, 'blue')], foot=low)
    quad(*[(*sd.at(s, o), top - 0.02) for s, o in ((a, -deep), (b, -deep), (b, 0), (a, 0))], 'under')
    face(sd, a, b, top - 0.3, top, 'white', 0.02)
    face(sd.flip(), sd.L - b, sd.L - a, top - 0.3, top, 'white', 0.0)
    for i, z in enumerate(floors):
        box(sd, a, b, -deep, 0.06, (z - 0.28) if i else low, z, 'white' if i else 'foot', skip='KTLR' if i else 'KTBLR')
        quad(*[(*sd.at(s, o), z) for s, o in ((a, 0.06), (b, 0.06), (b, -deep), (a, -deep))], 'deck')
        m = inner.L / 2
        panes(inner, m - 0.72, z + 0.75, 1.1, 1.35)
        door(inner, m + 0.35, m + 1.2, z + 0.02, 2.05, glass=0.25)
        if i:
            railing(sd, a + 0.08, b - 0.08, z)
    for s in (a, b):
        corner(sd, s, top)


def stair_bay(sd, c, floors, top, porch, half=2.1, out=0.12):
    """A stair: a blue bay under its own gable, open from the second floor up, with a gabled porch at its foot."""
    a, b, w = c - half, c + half, 1.3
    bay = sd.part(a, b, out)
    m = half
    low = seen(bay, m) - 0.5
    base = floors[0]
    holes = [(m - w, m + w, floors[1] + 0.2, top - 0.35), (m - 1.0, m + 1.0, base, base + 2.25)]
    holed(bay, low, top, holes, 'blue')
    for p, q in ((sd.at(a, 0), sd.at(a, out)), (sd.at(b, out), sd.at(b, 0))):
        s = Side(p, q)
        face(s, 0, s.L, low, top, 'blue')
    deep = 3.0
    for (s0, s1, z0, z1) in holes:                       # the stairwell seen through its openings
        face(bay, s0, s1, z0, z1, 'hall', -deep)
        for s, turn in ((s0, 1), (s1, -1)):
            pts = [(*bay.at(s, 0), z0), (*bay.at(s, -deep), z0), (*bay.at(s, -deep), z1), (*bay.at(s, 0), z1)]
            poly(pts if turn > 0 else pts[::-1], 'blue')
        quad(*[(*bay.at(s, o), z0) for s, o in ((s0, 0), (s1, 0), (s1, -deep), (s0, -deep))], 'deck')
        quad(*[(*bay.at(s, o), z1) for s, o in ((s0, -deep), (s1, -deep), (s1, 0), (s0, 0))], 'under')
    for z in floors[1:]:                                 # the landings and the flights between them
        if z > floors[1]:
            box(bay, m - w, m + w, -1.5, -0.3, z - 0.25, z, 'deck', skip='KLR')
            railing(bay, m - w, m + w, z, -0.3)
        t = min(z + STOREY * 0.8, top - 0.4)
        for o, mat in ((-1.9, 'deck'), (-1.85, 'rail')):
            h = 0.3 if mat == 'deck' else 0.06
            lift = 0 if mat == 'deck' else 0.95
            p = [(*bay.at(m - w, o), z + lift), (*bay.at(m + w, o), t + lift), (*bay.at(m + w, o), t + lift + h), (*bay.at(m - w, o), z + lift + h)]
            if t + lift + h < top: poly(p, mat)
    for s in (0.08, 2 * half - 0.08):
        corner(bay, s, top, z0=seen(bay, s) + 0.1)
    for s0, s1, z0, z1 in holes[:1]:
        for s in (s0, s1):
            box(bay, s - 0.07, s + 0.07, 0, 0.04, z0, z1, 'white', skip='KTB')
        for z in (z0, z1):
            box(bay, s0, s1, 0, 0.04, z - 0.07, z + 0.07, 'white', skip='KLR')
    for z in floors[1:2]:
        face(bay, 0, 2 * half, z - 0.14, z + 0.12, 'white', 0.02)
    small_gable(sd, c, half + 0.4, top + SLAB - 0.05, 1.95, 1.95 / K, out + 0.35)
    small_gable(bay, m, 1.75, base + 2.35, 1.2, 0, porch)
    for s in (m - 1.45, m + 1.45):
        g = ground(*bay.at(s, porch - 0.3))
        box(bay, s - 0.09, s + 0.09, porch - 0.48, porch - 0.3, g - 0.2, base + 2.15, 'white', skip='TB')
    box(bay, m - 1.6, m + 1.6, 0, porch - 0.1, min(ground(*bay.at(m, porch)), base) - 0.4, base, 'foot', skip='KB')
    steps(bay, m - 1.2, m + 1.2, base - 0.17, mat='foot', out=porch - 0.1)
    box(bay, m - 0.15, m + 0.15, 0.02, 0.18, base + 2.4, base + 2.65, 'light', skip='K')


def front_of(sd, cells, floors, top, f3, rule, porch, lower=False):
    """One side of a section, cell by cell along it: windows, balconies or a stair."""
    for kind, a, b, *at_ in cells:
        if kind == 'stair':
            stair_bay(sd, a + (b - a) / 2, floors, top, porch, (b - a) / 2)
        elif kind == 'balcony':
            balconies(sd, a, b, floors, top)
        else:
            part = boards(sd.at(a), sd.at(b), rule, f3)
            for s in at_[0]:
                for z in floors:
                    panes(part, s - a, z + 0.95)
            for s in (0.08, part.L - 0.08):
                corner(part, s, top)


def apartments(spot, frame, ridge, main, sections, sheds):
    """The three long buildings. `ridge` is where the ridges stand in the frame and `main` the front eaves' height;
    sections run from, to, ridge height, and the front's cells; they all keep one line of eaves."""
    place(*spot)
    F = turned(*frame)
    eaves = up(main)
    f1 = eaves - SLAB + OVER * K - 7.95
    floors = [f1, f1 + STOREY, f1 + 2 * STOREY]
    f3 = floors[2]
    for i, (u0, u1, hr, cells) in enumerate(sections):
        half = (up(hr) - eaves) / K
        vf, vb = ridge + half - OVER, ridge - half + OVER
        first, last = i == 0, i == len(sections) - 1
        rule = gable(F, u0 - (0.3 if first else 0), u1 + (0.3 if last else 0), ridge - half, ridge, ridge + half, up(hr), K, t=SLAB)
        top = eaves + OVER * K - SLAB
        front, rear = Side(F(u0, vf), F(u1, vf)), Side(F(u1, vb), F(u0, vb))
        front_of(front, [(k, a - u0, b - u0, *[[s - u0 for s in x] for x in r]) for k, a, b, *r in cells], floors, top, f3, rule, 1.5)
        behind = []
        for k, a, b, *r in reversed(cells):
            behind.append((k, u1 - b, u1 - a, *[[u1 - s for s in x] for x in r]))
        front_of(rear, behind, [f1 - STOREY] + floors, top, f3, rule, 1.3)
        for p, q, near, peak in (((u1, vf), (u1, vb), last, half - OVER), ((u0, vb), (u0, vf), first, half - OVER)):
            other = sections[i + 1] if p[0] == u1 and not last else sections[i - 1] if p[0] == u0 and not first else None
            if other and other[2] >= hr:
                continue
            sd = boards(F(*p), F(*q), rule, f3, peak=peak)
            if near:
                for s in (sd.L * 0.27, sd.L * 0.73):
                    for z in floors:
                        panes(sd, s, z + 0.95, 1.2)
                for s in (0.08, sd.L - 0.08):
                    corner(sd, s, rule(*sd.at(s)) - SLAB)
        for u in (u0 + (u1 - u0) * 0.2, u0 + (u1 - u0) * 0.75):
            if u1 - u0 < 4: continue
            c = F(u, ridge - 2.4)
            tube(c, 0.08, rule(*c) - 0.1, rule(*c) + 0.4, 'vent', n=5)
    for u0, u1, v0, v1, h in sheds:                      # the stores against the ends, each with a door
        drop = lambda x, y: up(h) + 0.35 - 0.3 * max(0, (Vector((x, y)) - F(u0, v0)).dot(F(0, 1) - F(0, 0)))
        roof([F(u0 - 0.15, v0), F(u1 + 0.15, v0), F(u1 + 0.15, v1 + 0.2), F(u0 - 0.15, v1 + 0.2)], drop, 0.18)
        for p, q in (((u0, v1), (u1, v1)), ((u1, v1), (u1, v0)), ((u0, v0), (u0, v1))):
            sd = boards(F(*p), F(*q), drop, f3, tall=False)
            if p[1] == q[1]:
                door(sd, sd.L / 2 - 0.45, sd.L / 2 + 0.45, max(seen(sd, 0.2), seen(sd, sd.L - 0.2)) + 0.05, 2.05)


def cells(c, a, b, left, right):
    """A section about a stair at c: a balcony each side of it where there's room, and windows beyond."""
    out, l, r = [], c - 2.1, c + 2.1
    if left:
        out += [('wall', a, l - 3.3, left), ('balcony', l - 3.3, l)]
    out.append(('stair', l, r))
    if right:
        out += [('balcony', r, r + 3.3), ('wall', r + 3.3, b, right)]
    elif b - r > 0.3:
        out.append(('balcony', r, b))
    return out


def office():
    """The office: one storey under a long gabled roof, with a gabled porch facing the lot."""
    place(821.75, 2301.3, 50.93)
    F = turned(829.5, 2308.1, -100.2)
    vr, hr, k, half = -6.05, up(57.77), 0.49, 7.3
    rule = gable(F, -0.95, 16.75, vr - half, vr, vr + half, hr, k, t=SLAB)
    vf, vb, z = vr + half - 0.5, vr - half + 0.5, up(51.0)
    top = hr - k * (half - 0.5) - SLAB
    front = boards(F(-0.6, vf), F(16.4, vf), rule, 0, tall=False)
    rear = boards(F(16.4, vb), F(-0.6, vb), rule, 0, tall=False)
    for p, q in (((16.4, vf), (16.4, vb)), ((-0.6, vb), (-0.6, vf))):
        sd = Side(F(*p), F(*q))
        wall(F(*p), F(*q), rule, [(seen(sd, sd.L / 2) + 0.15, 'foot'), (top - 0.1, 'tan'), (top + 0.14, 'white'), (99, 'olive')], over=SLAB, peak=half - 0.5)
        for s in (sd.L * 0.22, sd.L * 0.5, sd.L * 0.78):
            panes(sd, s, z + 0.85, 1.5, 1.4)
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, rule(*sd.at(s)) - SLAB)
    c = 8.9 + 0.6
    small_gable(front, c, 2.75, top + 0.2, 2.1, 3.4, 2.9)
    for s in (c - 2.3, c + 2.3):
        g = ground(*front.at(s, 2.5))
        box(front, s - 0.14, s + 0.14, 2.3, 2.58, g - 0.2, top, 'white', skip='TB')
        box(front, s - 0.24, s + 0.24, 2.2, 2.68, g - 0.2, g + 0.8, 'foot', skip='B')
    door(front, c - 0.95, c + 0.95, z, 2.15, glass=0.25)
    for s in (c - 7.6, c - 4.6, c + 4.3):
        panes(front, s, z + 0.85, 1.6, 1.4)
    small_gable(rear, 17 - 5.1, 1.7, top + 0.2, 1.0, 1.9, 1.5)
    for s in (17 - 5.1 - 1.4, 17 - 5.1 + 1.4):
        box(rear, s - 0.1, s + 0.1, 0.95, 1.15, ground(*rear.at(s, 1)) - 0.2, top, 'white', skip='TB')
    door(rear, 17 - 5.1 - 0.5, 17 - 5.1 + 0.5, z, 2.1, glass=1.1)
    for s in (2.2, 5.2, 8.4, 15.2):
        panes(rear, s, z + 0.95, 1.4, 1.2)
    for sd in (front, rear):
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, top)


def shed():
    """The maintenance shed: one slope, high towards the lot, with two roll-up doors."""
    place(804.5, 2373.93, 52.2)
    F = turned(803.2, 2378.1, -32.3)
    o, axis = F(0, 0), F(0, 1) - F(0, 0)
    rule = lambda x, y: up(57.75) + 0.37 * (Vector((x, y)) - o).dot(axis)
    u0, u1, v0, v1 = 1.0, 8.8, -5.3, 2.4
    roof([F(u0 - 0.3, v0 - 0.3), F(u1 + 0.3, v0 - 0.3), F(u1 + 0.3, v1 + 0.3), F(u0 - 0.3, v1 + 0.3)], rule, SLAB)
    for p, q in (((u0, v1), (u1, v1)), ((u1, v1), (u1, v0)), ((u1, v0), (u0, v0)), ((u0, v0), (u0, v1))):
        sd = Side(F(*p), F(*q))
        g = max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + 0.1
        wall(F(*p), F(*q), rule, [(g, 'foot'), (up(55.9), 'tan'), (up(56.15), 'white'), (99, 'olive')], over=SLAB)
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, rule(*sd.at(s)) - SLAB)
        if p == (u0, v1):
            for c in (2.1, 5.6):
                face(sd, c - 1.45, c + 1.45, g - 0.1, g + 2.55, 'white', 0.03)
                face(sd, c - 1.3, c + 1.3, g - 0.1, g + 2.4, 'dock', 0.05)
                for j in range(1, 4):
                    face(sd, c - 1.3, c + 1.3, g - 0.1 + j * 0.62, g - 0.06 + j * 0.62, 'line', 0.06)
        elif p == (u1, v1):
            door(sd, 2.0, 2.9, g - 0.05, 2.05)


if WHICH == 'N':
    apartments((862.55, 2296.93, 47.86), (849.2, 2281.3, 79.7), -12.1, 58.9, [
        (-0.65, 0.55, 61.19, [('wall', -0.65, 0.55, [])]),
        (0.55, 18.3, 62.77, cells(12.9, 0.55, 18.3, [2.4, 5.4], None)),
        (18.3, 22.5, 62.31, [('wall', 18.3, 22.5, [20.9])]),
        (22.5, 33.6, 62.83, cells(24.6, 22.5, 33.6, None, [31.6])),
        (33.6, 36.5, 61.93, [('wall', 33.6, 36.5, [])]),
        (36.5, 38.3, 61.21, [('wall', 36.5, 38.3, [])])], [(34.2, 36.9, -5.15, -3.5, 53.7)])
elif WHICH == 'W':
    apartments((837.6, 2370.45, 50.09), (821.5, 2371.5, 30.4), -9.1, 61.0, [
        (-1.35, 0.3, 63.27, [('wall', -1.35, 0.3, [])]),
        (0.3, 24.8, 64.89, cells(12.55, 0.3, 24.8, [2.2, 5.2], [19.9, 22.9])),
        (24.8, 26.6, 63.25, [('wall', 24.8, 26.6, [])])], [(24.8, 26.6, -4.05, -1.0, 55.3)])
elif WHICH == 'S':
    apartments((878.93, 2381.0, 49.31), (859, 2390.7, -1.3), -8.5, 60.0, [
        (0.5, 1.8, 62.29, [('wall', 0.5, 1.8, [])]),
        (1.8, 19.4, 63.87, cells(14.2, 1.8, 19.4, [3.8, 6.8], None)),
        (19.4, 26.8, 63.4, [('wall', 19.4, 26.8, [21.4, 24.8])]),
        (26.8, 37.8, 63.88, cells(28.9, 26.8, 37.8, None, [36.0])),
        (37.8, 41.2, 63.07, [('wall', 37.8, 41.2, [39.5])]),
        (41.2, 42.9, 62.31, [('wall', 41.2, 42.9, [])])], [(0.4, 1.8, -3.45, -0.9, 54.6)])
elif WHICH == 'O':
    office()
else:
    shed()

finish(f'riverview_{WHICH.lower()}', MATS, __file__, high=6.0 if WHICH in 'OM' else 11.0, floor=0.0)
