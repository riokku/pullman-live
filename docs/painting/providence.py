# Providence Court, 880 NE Providence Court (decision 0350): its eighteen apartment buildings and three small ones.
#   blender -b --python-exit-code 1 -P providence.py -- <ground.json> <out.blend> <out.glb> <letter, OFFICE, COMMONS or LAUNDRY>
# Photos (the complex's own listing pictures on Rentable and on WSU's off-campus housing site): the back of the row along the
#   white fence, from its south end and straight on; building M from its corner; two views over the garden between F, G and H.
#   Seen in them: cream lap boards, white corners and gutters, grey-brown shingles, bare concrete foundations; dark green
#   doors, balconies and letters; an open truss of white boards in the top of every gable.
#   The row (A to E and O to R): three floors towards the slope; on that side two wide gables, each over a closet pier with
#   its own scrap of roof and a balcony on either hand, and a window beyond each; ends with a skirt of roof under the
#   gable; a low laundry against the south end of O; the fence has posts and three rails.
#   The garden buildings (F to N): gables side by side over balconies on green posts, the stairs between them, closets beside
#   the stairs; on F, G and H a small closed gable over the last window; the letter high on the end wall.
# Aerial view and lidar: each building's place, turn, length, every roof plane, the steps in the roofs of D and R.
# In no photo: the lot side of the row (its two steep porches are from the lidar; stairs and doors there are a guess), the far
#   ends, the three small buildings' walls.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *
import downs_kit

MATS = {
    'wall': ('siding', rgb(255, 253, 246)), 'white': ('trim', rgb(255, 254, 250)), 'beam': ('trim', rgb(44, 122, 102)),
    'door': ('trim', rgb(36, 100, 84)), 'letter': ('trim', rgb(30, 112, 88)), 'roof': ('shingle', rgb(142, 142, 136)),
    'under': ('trim', rgb(232, 226, 208)), 'deck': ('wood', rgb(168, 146, 122)), 'stone': ('trim', rgb(206, 202, 194)),
    'concrete': ('trim', rgb(198, 194, 184)), 'louvre': ('iron', rgb(150, 150, 148)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}


def garden(at, x, z, turn, zr, left, right, letter_end=-1, side=1):
    """A garden building: the middle of its ridge, its turn and ridge height; each end is (half length, what stands against
    it, small gable?). The letter is on the `letter_end`, towards the `side` the photo or the walk is on."""
    return dict(at=at, kind='garden', x=x, z=z, turn=turn, zr=zr, ends={-1: left, 1: right}, letter=(letter_end, side))


def row(at, x, z, turn, zr, front, step=0.0, half=12.3, laundry=0):
    """A building of the row; front: the side its lot is on; step: how much higher its right half stands."""
    return dict(at=at, kind='row', x=x, z=z, turn=turn, zr=zr, front=front, step=step, half=half, laundry=laundry)


LONG, MID = (12.25, 'shed', True), (8.58, 'hip', False)
BUILDINGS = {
    'A': row((645.21, -868.91, 44.98), 645.42, -863.59, 4.2, 55.85, -1),
    'B': row((610.32, -875.56, 43.97), 608.58, -869.77, 25.9, 54.60, -1),
    'C': row((579.01, -891.72, 43.84), 576.77, -887.10, 32.2, 54.61, -1),
    'D': row((559.82, -931.69, 44.58), 555.44, -932.0, 90, 56.47, -1, step=-1.25, half=11.9),
    'E': row((559.57, -968.75, 46.24), 555.44, -968.38, 90, 57.02, -1),
    'O': row((582.61, -1145.43, 43.68), 584.13, -1145.87, -83.6, 54.57, 1, laundry=-1),
    'P': row((582.82, -1180.64, 43.89), 583.15, -1181.55, 75.6, 54.61, -1),
    'Q': row((587.49, -1211.24, 43.47), 589.77, -1214.15, -43.7, 54.60, 1),
    'R': row((617.5, -1225.95, 44.49), 619.7, -1229.0, 0.5, 55.15, 1, step=1.2),
    'F': garden((627.36, -920.77, 49.99), 628.07, -920.67, -45.74, 59.85, LONG, LONG, 1, 1),
    'G': garden((600.88, -939.98, 49.23), 601.29, -938.98, -90.5, 59.165, LONG, LONG, 1, 1),
    'H': garden((615.4, -968.77, 50.7), 614.35, -968.25, -0.9, 60.445, LONG, LONG, -1, 1),
    'I': garden((562.71, -1004.77, 48.47), 560.93, -1004.37, 59.8, 58.565, MID, MID, -1, -1),
    'J': garden((564.56, -1037.83, 48.43), 563.39, -1037.93, -51.0, 58.58, MID, MID, 1, 1),
    'K': garden((592.5, -1014.5, 50.3), 592.0, -1014.8, 90.57, 60.31, (8.9, '', False), (6.65, 'skirt', False), -1, -1),
    'L': garden((594.58, -1078.5, 49.22), 595.1, -1078.0, 89.5, 59.68, (6.65, 'skirt', False), (8.9, '', False), 1, -1),
    'M': garden((619.71, -1058.43, 50.66), 619.42, -1059.03, -51.0, 61.0, MID, MID, -1, 1),
    'N': garden((617.48, -1101.8, 49.81), 617.19, -1101.08, 0, 60.435, MID, MID, -1, 1),
}


def truss(L, s0, top, face_v, front, drop=0.95):
    """The open truss in a gable's top: a white tie board and its king post, standing under the edge of the roof."""
    gk = downs_kit.GK
    sd = Side(L(s0 - drop / gk, front - 0.05), L(s0 + drop / gk, front - 0.05))
    z = top - T - drop
    face(sd, 0, sd.L, z - 0.1, z + 0.1, 'white')
    face(sd, sd.L / 2 - 0.08, sd.L / 2 + 0.08, z + 0.1, top - T + 0.02, 'white')


def rails(sd, s0, s1, z, out=0.0, h=1.0):
    """A green balcony front: its deep floor board, close upright boards and a rail."""
    face(sd, s0, s1, z - 0.3, z + 0.16, 'beam', out)
    box(sd, s0, s1, out - 0.09, out + 0.02, z + h - 0.1, z + h, 'beam', skip='BLR')
    n = max(2, round((s1 - s0) / 0.3))
    for k in range(n):
        c = s0 + (s1 - s0) * (k + 0.5) / n
        face(sd, c - 0.07, c + 0.07, z + 0.16, z + h - 0.1, 'beam', out)


def wall(sd, top, f0, boards='wall'):
    """A lap-boarded wall on its concrete foundation."""
    plain(sd, [(f0 - 0.15, 'concrete'), (top, boards)])


def windows(sd, mids, floors, w=1.35, h=1.3):
    for z in floors:
        for m in mids:
            if z + 0.85 > outside(sd, m):
                window(sd, m, z, w, h, sill=0.85)


def balcony(L, a, b, back, out, fl, top, door_to, open_side=0, post=False):
    """Balconies one over another from a to b: their back wall at `back`, their railings at `out`; the closet's door is in
    the cheek on the `door_to` side; open_side: the side with a railing instead of a wall, and a green post at its corner."""
    sd, rear = Side(L(a, out), L(b, out)), Side(L(a, back), L(b, back))
    w, deep = b - a, out - back
    face(rear, 0, w, min(outside(rear), fl[0]) - 0.5, top, 'wall')
    low = outside(rear, None, 0.5)
    skyward([(*L(a, out), top), (*L(b, out), top), (*L(b, back), top), (*L(a, back), top)], 'under')
    FACES[-1][0].reverse()
    for e, s in ((-1, a), (1, b)):
        if e == open_side:
            continue
        cheek = Side(L(s, out), L(s, back)) if e < 0 else Side(L(s, back), L(s, out))
        face(cheek, 0, deep, min(low, fl[0]) - 0.5, top, 'wall')
        if e == door_to:
            for z in fl:
                if z + 0.6 > low:
                    door(cheek, deep / 2, max(z, low) + 0.03, 0.8)
    for z in fl:
        if z + 0.6 < low:
            continue
        slide = w / 2 - 0.25 * door_to
        window(rear, slide, max(z, low), 1.6, 1.95, sill=0.08)
        if z - low > 0.7:
            skyward([(*L(a, out), z + 0.02), (*L(b, out), z + 0.02), (*L(b, back), z + 0.02), (*L(a, back), z + 0.02)], 'deck')
            skyward([(*L(a, out), z - 0.28), (*L(b, out), z - 0.28), (*L(b, back), z - 0.28), (*L(a, back), z - 0.28)], 'beam')
            FACES[-1][0].reverse()
            rails(sd, 0, w, z, 0.02)
            if open_side:
                s = a if open_side < 0 else b
                e = Side(L(s, back), L(s, out)) if open_side < 0 else Side(L(s, out), L(s, back))
                e = Side(e.b, e.a) if (e.n.dot(L(open_side, 0) - L(0, 0)) < 0) else e
                rails(e, 0, e.L, z, 0.0)
        else:
            g = max(low, z) + 0.05
            skyward([(*L(a, out + 0.2), g), (*L(b, out + 0.2), g), (*L(b, back), g), (*L(a, back), g)], 'stone')
            face(Side(L(a, out + 0.2), L(b, out + 0.2)), 0, w, min(g, outside(sd)) - 0.6, g, 'stone')
    if post:
        s = a + 0.1 if open_side < 0 else b - 0.1
        p = Side(L(s - 0.1, out), L(s + 0.1, out))
        box(p, 0, p.L, -0.2, 0, outside(p) - 0.3, top, 'beam', skip='TB')


def skirt(F, e, u0, u1, v0, v1, high, k, main=None):
    """A lean-to roof against an end, sloping away from it; `main` cuts its corners along a roof sloping the other way."""
    at_u = lambda u: high - k * abs(u - u0)
    o, axis = F(0, 0), (F(1, 0) - F(0, 0))
    rule = lambda x, y: at_u((Vector((x, y)) - o).dot(axis))
    if main:
        lo0, lo1 = -main(at_u(u0)), -main(at_u(u1))
        edge = lambda v, m: max(v, m) if v < 0 else min(v, -m)
        ring = [(u0, edge(v0, lo0)), (u1, edge(v0, lo1)), (u1, edge(v1, lo1)), (u0, edge(v1, lo0))]
    else:
        ring = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    roof([F(*p) for p in ring], rule, 0.25, edge='white', lit='white')
    return at_u


# The garden buildings

def garden_side(L, zr, f0, ends, W=8.35):
    """One long side; `ends` gives, for the left and the right hand, how long the block is and if it has a small gable."""
    downs_kit.GK, gw = 0.74, 2.35
    zs = zr - K * W - 0.3
    fl, out = [f0 + FLOOR * i for i in range(3)], W + 1.15
    for e in (-1, 1):
        half, small = ends[e]
        end = half - 0.3
        S = lambda a, b: tuple(sorted((e * a, e * b)))
        top = zr - 1.15
        ceiling = top - 0.74 * gw - 0.28
        # the gable, its closet beside the stairs and its balconies
        cross_gable(L, e * 3.2, gw, top, zr, out + 0.4, out, ceiling, 'wall', vent=False)
        truss(L, e * 3.2, top, out, out + 0.4)
        a, b = S(1.45, 2.75)
        sd = Side(L(a, out), L(b, out))
        wall(sd, ceiling, f0)
        for s in (0.07, sd.L - 0.07):
            corner(sd, s, ceiling)
        inner = Side(L(e * 1.45, out), L(e * 1.45, W - 0.1)) if e > 0 else Side(L(e * 1.45, W - 0.1), L(e * 1.45, out))
        inner = Side(inner.b, inner.a) if inner.n.dot(L(-e, 0) - L(0, 0)) < 0 else inner
        wall(inner, ceiling, f0)
        a, b = S(2.75, 5.15)
        balcony(L, a, b, W - 0.9, out, fl, ceiling, -e, open_side=e, post=True)
        # the wall beyond
        a, b = S(5.15, end)
        sd = Side(L(a, W), L(b, W))
        cheek = Side(L(e * 5.15, W), L(e * 5.15, W - 0.9))
        cheek = Side(cheek.b, cheek.a) if cheek.n.dot(L(-e, 0) - L(0, 0)) < 0 else cheek
        wall(cheek, zs, f0)
        wall(sd, zs, f0)
        s = lambda u: e * u - a
        for m in (0.08, sd.L - 0.08):
            corner(sd, m, zs)
        windows(sd, [s(6.8), s(10.15)] if small else [s((5.15 + end) / 2)], fl)
        if small:
            cross_gable(L, e * 10.15, 1.72, zr - 1.55, zr, W + 0.5, W, zs, 'wall', vent=False)


def stairs(F, f0, zr, W=8.35):
    """The open stairwell through a garden building: front doors on its landings, and a flight up from either mouth."""
    fl = [f0 + FLOOR * i for i in range(3)]
    out, low = W + 1.1, lambda v: zr - 0.85 - K * abs(v) - 0.3
    for sg in (-1, 1):
        L = facing(F, sg)
        sd = Side(L(1.45, -W + 0.1), L(1.45, W - 0.1))
        for i in range(4):
            a, b = sd.L * i / 4, sd.L * (i + 1) / 4
            m = min(low(-W + a), low(-W + b))
            face(sd, a, b, f0 - 0.5, m, 'wall')
            poly([(*sd.at(a), m), (*sd.at(b), m), (*sd.at(b), low(-W + b)), (*sd.at(a), low(-W + a))], 'wall') if abs(low(-W + a) - low(-W + b)) > 0.01 else None
        for z in fl:
            for s in (4.2, sd.L - 4.2):
                door(sd, s, z + 0.04)
        g = outside(Side(L(-1.45, out), L(1.45, out)), None, 0.1)
        for i in (1, 2):
            z = fl[i]
            if z - g < 0.6:
                continue
            v = 4.9 if i == 1 else out - 0.1
            skyward([(*L(-1.45, 0), z), (*L(1.45, 0), z), (*L(1.45, v), z), (*L(-1.45, v), z)], 'deck')
            skyward([(*L(-1.45, 0), z - 0.28), (*L(1.45, 0), z - 0.28), (*L(1.45, v), z - 0.28), (*L(-1.45, v), z - 0.28)], 'beam')
            FACES[-1][0].reverse()
            rail = Side(L(-1.45 if i == 2 else 0.05, v), L(1.45, v))
            rails(rail, 0, rail.L, z)
        skyward([(*L(-1.45, 0), f0 + 0.03), (*L(1.45, 0), f0 + 0.03), (*L(1.45, out), max(f0, g) + 0.03), (*L(-1.45, out), max(f0, g) + 0.03)], 'stone')
        # the flight from the walk up to the middle floor
        start, top, n = max(g, f0), fl[1], 9
        if top - start < 0.8:
            continue
        v0, v1 = out - 0.1, 4.9
        for k in range(n):
            p, q = v0 + (v1 - v0) * k / n, v0 + (v1 - v0) * (k + 1) / n
            h0, h1 = start + (top - start) * k / n, start + (top - start) * (k + 1) / n
            sd = Side(L(-1.35, p), L(-0.05, p))
            face(sd, 0, sd.L, h0, h1, 'deck')
            skyward([(*L(-1.35, p), h1), (*L(-0.05, p), h1), (*L(-0.05, q), h1), (*L(-1.35, q), h1)], 'deck')
        for s in (-1.38, 0.0):
            for d0, d1 in ((-0.3, 0.05), (0.85, 0.97)):
                band = [(*L(s, v0), start + d0), (*L(s, v1), top + d0), (*L(s, v1), top + d1), (*L(s, v0), start + d1)]
                towards(L(1, 0) - L(0, 0), band, 'beam')
                towards(L(-1, 0) - L(0, 0), list(band), 'beam')
            p = Side(L(s - 0.07, v0 + 0.07), L(s + 0.07, v0 + 0.07))
            box(p, 0, p.L, -0.14, 0, start - 0.3, start + 1.1, 'beam', skip='B')


def garden_building(b, key):
    F, zr, W = turned(b['x'], b['z'], b['turn']), up(b['zr']), 8.35
    zs = zr - K * W - 0.3
    f0 = zs - 2.3 - 2 * FLOOR
    LOOK.update(concrete='concrete', ground=None)
    for sg in (1, -1):
        garden_side(facing(F, sg), zr, f0, {e: b['ends'][e * sg][::2] for e in (-1, 1)})
    stairs(F, f0, zr)
    ridge_roof(F, -0.95, 0.95, zr - 0.85, -W - 1.75, W + 1.75)                # the lower strip over the stairs
    for e in (-1, 1):
        half, what, _ = b['ends'][e]
        ridge_roof(F, *sorted((e * 0.85, e * half)), zr, -W - 0.5, W + 0.5)
        step = Side(F(e * 0.87, -e * W), F(e * 0.87, e * W))
        step = Side(step.b, step.a) if step.n.dot(F(-e, 0) - F(0, 0)) < 0 else step
        for p, q in ((0, step.L / 2), (step.L / 2, step.L)):
            z = lambda s: zr - K * abs(s - step.L / 2)
            poly([(*step.at(p), z(p) - 1.0), (*step.at(q), z(q) - 1.0), (*step.at(q), z(q) - 0.2), (*step.at(p), z(p) - 0.2)], 'wall')
        u0 = e * (half - 0.3)
        end = end_wall(F, e, u0, zr, -W, W)
        if b['letter'][0] == e:
            text(end, end.L / 2 + b['letter'][1] * e * -6.6, 0.05, zs - 0.9, key, 0.95, 'letter')
        fl = [f0 + FLOOR * i for i in range(3)]
        if what == 'hip':
            length, hw = 4.95, 5.35
            u1 = u0 + e * length
            hipped(F, *sorted((u0, u1 + e * 0.45)), -hw, hw, zr - 3.0, 0.333, against=-e)
            walls(F, e, u0, u1, -hw + 0.45, hw - 0.45, zr - 3.25, zr - 3.25, f0, fl, 1.5)
        elif what:
            length, hw, high = 2.45, (W + 0.05 if what == 'skirt' else 5.1), zr - 1.95
            u1 = u0 + e * length
            skirt(F, e, u0, u1 + e * 0.45, -hw - 0.45, hw + 0.45, high, 0.32)
            walls(F, e, u0, u1, -hw, hw, high - 0.3, high - 0.3 - 0.32 * length, f0, fl, 1.2)


def walls(F, e, u0, u1, vn, vs, near, far, f0, fl, w):
    """The walls of a lower wing: its two short sides, under a roof that falls from `near` to `far`, and its end."""
    for sg, v in ((1, vs), (-1, -vn)):
        L = facing(F, sg)
        a, b = sorted((sg * u0, sg * u1))
        sd = Side(L(a, v), L(b, v))
        wall(sd, far, f0)
        if near > far + 0.02:
            at_block = sd.at(0) if sg * e > 0 else sd.at(sd.L)
            poly([(*sd.at(0), far), (*sd.at(sd.L), far), (*at_block, near)], 'wall')
        out = sd.L - 0.08 if sg * e > 0 else 0.08
        corner(sd, out, far)
        windows(sd, [sd.L / 2], [z for z in fl if z + 2.3 < far + 0.25], w)
    sd = Side(F(u1, vs), F(u1, vn)) if e > 0 else Side(F(u1, vn), F(u1, vs))
    wall(sd, far, f0)
    corner(sd, 0.08, far)
    corner(sd, sd.L - 0.08, far)
    for z in fl[1:]:
        box(sd, sd.L * 0.3, sd.L * 0.3 + 0.22, 0, 0.14, z + 2.0, z + 2.2, 'white', skip='KB')


# The row

RK, RW, RF = 0.5, 6.05, 6.4          # the row's roof slope; from the ridge to its back wall and to its front wall


def slab(F, ring, top, k=RK, v0=0.0):
    """A roof plane falling both ways from v0, over a ring of the frame that stays on one side of it."""
    o, axis = F(0, 0), F(0, 1) - F(0, 0)
    roof([F(*p) for p in ring], lambda x, y: top - k * abs((Vector((x, y)) - o).dot(axis) - v0), T, edge='white', lit='white')


def row_building(b, key):
    F, front, half = turned(b['x'], b['z'], b['turn']), b['front'], b['half']
    tops = {-1: up(b['zr']), 1: up(b['zr']) + b['step']}
    back = facing(F, -front)
    lot = facing(F, front)
    downs_kit.K = RK
    LOOK.update(concrete='concrete', ground=None)
    for e in (-1, 1):                                    # the two halves, e: along the frame
        zr = tops[e]
        zs = zr - RK * RW - 0.3
        f0 = zs - 2.3 - 2 * 2.62
        fl = [f0 + 2.62 * i for i in range(3)]
        half_back(back, -front * e, zr, zs, fl, half)
        half_front(lot, front * e, zr, fl, half)
        # the roof: the main planes, and the skirt that wraps round the end
        u0, u1, cut = e * half, e * (half + 3.0), 2.9
        bv, fv = -front * (RW + 0.55), front * (RF + 0.5)
        slab(F, [(e * 2.3, 0), (u0, 0), (u0, -front * cut), (u1, -front * (cut + 3.0)), (u1, bv), (e * 2.3, bv)], zr)
        slab(F, [(e * 2.3, 0), (u0, 0), (u0, fv), (e * 2.3, fv)], zr)
        lim = lambda z: (zr - z) / RK
        ends = sorted((bv, front * 5.1))
        skirt(F, e, u0, u1, *ends, zr - RK * cut, RK, main=lambda z: lim(z))
        # the end: the gable over the skirt, and the wing under it
        ue = e * (half - 0.15)
        gable = Side(F(ue, 3.1), F(ue, -3.1)) if e > 0 else Side(F(ue, -3.1), F(ue, 3.1))
        poly([(*gable.at(0), zr - RK * 3.1 - T), (*gable.at(gable.L), zr - RK * 3.1 - T), (*gable.at(gable.L / 2), zr - T)], 'wall')
        wing = e * (half + 2.55)
        far = zr - RK * (cut + 2.55) - 0.25
        vb, vf = -front * RW, front * 4.7
        sd = Side(F(wing, max(vb, vf)), F(wing, min(vb, vf))) if e > 0 else Side(F(wing, min(vb, vf)), F(wing, max(vb, vf)))
        wall(sd, far, f0)
        corner(sd, 0.08, far)
        corner(sd, sd.L - 0.08, far)
        ss = sorted((front * e * (half - 0.3), front * e * (half + 2.55)))
        sd = Side(lot(ss[0], 4.7), lot(ss[1], 4.7))
        wall(sd, far, f0)
        windows(sd, [sd.L * 0.55], fl, 1.1)
        cheek = Side(F(e * (half - 0.3), front * 4.7), F(e * (half - 0.3), front * RF))
        cheek = Side(cheek.b, cheek.a) if cheek.n.dot(F(e, 0) - F(0, 0)) < 0 else cheek
        wall(cheek, zr - RK * RF - 0.3, f0)
    # the middle: its roof sits lower towards the lot
    zr = min(tops.values())
    zs = zr - RK * RW - 0.3
    f0 = zs - 2.3 - 2 * 2.62
    fl = [f0 + 2.62 * i for i in range(3)]
    slab(F, [(-2.4, -front * 0.65), (2.4, -front * 0.65), (2.4, -front * (RW + 0.55)), (-2.4, -front * (RW + 0.55))], zr)
    slab(F, [(-2.4, -front * 0.65), (2.4, -front * 0.65), (2.4, front * 5.5), (-2.4, front * 5.5)], zr - 0.65)
    sd = Side(back(-2.45, RW), back(2.45, RW))
    wall(sd, zs, f0)
    windows(sd, [0.75, sd.L - 0.75], fl, 1.15)
    box(sd, sd.L / 2 - 0.06, sd.L / 2 + 0.06, 0, 0.1, outside(sd), zs + 0.1, 'white', skip='KTB')
    sd = Side(lot(-2.45, 4.95), lot(2.45, 4.95))
    wall(sd, zr - 0.65 - RK * 4.95 - 0.3, f0)
    windows(sd, [sd.L * 0.28, sd.L * 0.72], fl, 1.15, 1.2)
    for e in (-1, 1):
        ztop = max(tops[e], zr)
        cheek = Side(F(e * 2.42, front * 4.9), F(e * 2.42, front * RF))
        cheek = Side(cheek.b, cheek.a) if cheek.n.dot(F(-e, 0) - F(0, 0)) < 0 else cheek
        wall(cheek, ztop - RK * RF - 0.3, f0)
        for v in (-1, 1):                                # where the higher half stands over the middle
            drop = ztop - zr + (0.65 if v == front else 0)
            if drop > 0.3:
                band = [(*F(e * 2.33, 0), ztop - 0.25), (*F(e * 2.33, v * 6.3), ztop - RK * 6.3 - 0.25), (*F(e * 2.33, v * 6.3), ztop - RK * 6.3 - drop - 0.1), (*F(e * 2.33, 0), ztop - drop - 0.1)]
                towards(F(-e, 0) - F(0, 0), band, 'wall')
    if b['laundry']:
        e = b['laundry']
        LOOK['concrete'] = 'concrete'
        u0, u1 = e * (half + 2.5), e * (half + 9.2)
        v0, hw, eave = front * -1.7, 3.75, up(49.45)
        hipped(F, *sorted((u0, u1)), v0 - hw, v0 + hw, eave, 0.47, against=-e)
        walls(F, e, u0, u1 - e * 0.45, v0 - hw + 0.45, v0 + hw - 0.45, eave - 0.25, eave - 0.25, eave - 2.75, [], 1)
        sd = Side(back(-front * u0, 1.7 + hw - 0.45), back(-front * (u1 - e * 0.45), 1.7 + hw - 0.45))
        for z in (eave - 0.75, eave - 2.2):
            s = -front * (u1 - e * 1.2)
            p = Side(back(s - 0.3, 1.7 + hw - 0.45), back(s + 0.3, 1.7 + hw - 0.45))
            face(p, 0, 0.6, z, z + 0.3, 'louvre', 0.03)
        for u, v in ((u0 + e * 2.0, -2.6), (u0 + e * 2.6, -3.6)):
            tube(F(u, front * v), 0.11, eave + 0.4, eave + 1.5, 'louvre', n=6)
    if key == 'O':
        fence()


def half_back(L, d, zr, zs, fl, half):
    """Half of the back, as in the photo: window, balcony, closet pier, balcony, window under one wide gable."""
    c, f0 = d * 7.4, fl[0]
    downs_kit.GK = 0.47
    for side in (-1, 1):                                 # towards the middle or the end, whichever it is
        a, b = sorted((c + side * 0.85, c + side * 3.25))
        balcony(L, a, b, RW - 1.5, RW, fl, zs, -side)
        proud = Side(L(a, RW), L(b, RW))
        for z in fl[1:]:
            if z - outside(proud) > 0.7:                 # the railing stands a little proud of the wall
                rails(proud, 0, proud.L, z, 0.35)
                for s, f in ((0, 1), (proud.L, -1)):
                    p, q = proud.at(s), proud.at(s, 0.35)
                    e = Side(p, q) if f < 0 else Side(q, p)
                    e = Side(e.b, e.a) if e.n.dot(proud.t * -f) < 0 else e
                    face(e, 0, e.L, z - 0.3, z + 1.0, 'beam')
        x0, x1 = sorted((c + side * 3.25, d * 2.4 if side == -d else d * (half + 2.55)))
        sd = Side(L(x0, RW), L(x1, RW))
        wall(sd, zs, f0)
        for s in ((0.08,) if x0 > c else (sd.L - 0.08,)) + (((sd.L - 0.08) if d > 0 else 0.08,) if side == d else ()):
            corner(sd, s, zs)
        m = (d * 4.6 if side != d else None)
        if side == d:
            windows(sd, [sd.L * 0.42 if d > 0 else sd.L * 0.58], fl, 1.45, 1.35)
    pier = Side(L(c - 0.85, RW + 0.3), L(c + 0.85, RW + 0.3))
    wall(pier, zs - 0.1, f0)
    for s in (0.07, pier.L - 0.07):
        corner(pier, s, zs - 0.1)
    for p, q in ((L(c - 0.85, RW - 0.1), L(c - 0.85, RW + 0.3)), (L(c + 0.85, RW + 0.3), L(c + 0.85, RW - 0.1))):
        wall(Side(p, q), zs, f0)
    lid = [(*L(c - 1.0, RW + 0.55), zs - 0.12), (*L(c + 1.0, RW + 0.55), zs - 0.12), (*L(c + 1.0, RW), zs + 0.3), (*L(c - 1.0, RW), zs + 0.3)]
    skyward(lid, 'roof')
    brim = Side(L(c - 1.0, RW + 0.55), L(c + 1.0, RW + 0.55))
    face(brim, 0, brim.L, zs - 0.32, zs - 0.12, 'white')
    skyward([(*L(c - 1.0, RW + 0.55), zs - 0.32), (*L(c + 1.0, RW + 0.55), zs - 0.32), (*L(c + 1.0, RW), zs - 0.32), (*L(c - 1.0, RW), zs - 0.32)], 'under')
    FACES[-1][0].reverse()
    top = zs + T + 0.47 * 4.1 - 0.02
    cross_gable(L, c, 4.1, top, zr, RW + 0.75, RW, zs, 'wall', vent=False)
    truss(L, c, top, RW, RW + 0.75, 0.75)


def half_front(L, d, zr, fl, half):
    """Half of the side towards the lot: a boarded wall with windows, and a steep-gabled stair porch standing out from it."""
    c, f0, W, out = d * 7.4, fl[0], RF, 9.0
    zs = zr - RK * W - 0.3
    a, b = sorted((d * 2.4, d * (half - 0.3)))
    sd = Side(L(a, W), L(b, W))
    wall(sd, zs, f0)
    for s in (0.08, sd.L - 0.08):
        corner(sd, s, zs)
    windows(sd, [d * u - a for u in (3.65, 11.05)], fl, 1.3)
    downs_kit.GK, hw = 0.8, 2.6
    top = zr - 0.85
    brow = top - 0.8 * hw - 0.28
    cross_gable(L, c, hw, top, zr, out + 0.4, out, brow, 'wall', vent=False)
    truss(L, c, top, out, out + 0.4)
    mouth = Side(L(c - 2.05, out), L(c + 2.05, out))
    g = outside(mouth)
    for s in (c - 1.95, c + 1.95):
        p = Side(L(s - 0.12, out), L(s + 0.12, out))
        box(p, 0, p.L, -0.24, 0, outside(p) - 0.3, brow + 0.05, 'beam', skip='TB')
    skyward([(*L(c - 2.05, W), brow), (*L(c + 2.05, W), brow), (*L(c + 2.05, out), brow), (*L(c - 2.05, out), brow)], 'under')
    FACES[-1][0].reverse()
    face(mouth, 0, mouth.L, brow - 0.2, brow + 0.05, 'beam', 0.02)
    near = outside(sd, c - a)
    skyward([(*L(c - 2.05, W), near + 0.06), (*L(c + 2.05, W), near + 0.06), (*L(c + 2.05, out + 0.3), g + 0.06), (*L(c - 2.05, out + 0.3), g + 0.06)], 'stone')
    for z in fl:
        if z + 0.9 < near:
            continue
        for s in (-1, 1):
            door(sd, c + s * 1.45 - a, max(z, near) + 0.05)
        if z - near < 0.9:
            continue
        v = W + 1.45                                   # the landing, and a flight down from it to the walk
        skyward([(*L(c - 2.0, W), z), (*L(c + 2.0, W), z), (*L(c + 2.0, v), z), (*L(c - 2.0, v), z)], 'deck')
        skyward([(*L(c - 2.0, W), z - 0.28), (*L(c + 2.0, W), z - 0.28), (*L(c + 2.0, v), z - 0.28), (*L(c - 2.0, v), z - 0.28)], 'beam')
        FACES[-1][0].reverse()
        rail = Side(L(c - 2.0, v), L(c + 2.0, v))
        rails(rail, 0, rail.L, z)
        for s, p, q in ((-1, L(c - 2.0, W), L(c - 2.0, v)), (1, L(c + 2.0, v), L(c + 2.0, W))):
            rails(Side(p, q), 0, v - W, z)
    z = next((z for z in fl if z - g > 0.9), None)
    if z and z - g < 3.4:
        n = 8
        for k in range(n):
            s0, s1 = c - 1.7 + 3.2 * k / n, c - 1.7 + 3.2 * (k + 1) / n
            h = g + (z - g) * (k + 1) / n
            skyward([(*L(s0, W + 1.5), h), (*L(s1, W + 1.5), h), (*L(s1, out - 0.15), h), (*L(s0, out - 0.15), h)], 'deck')
            face(Side(L(s0, out - 0.15), L(s1, out - 0.15)), 0, s1 - s0, g - 0.2, h, 'beam')


def fence():
    """The white fence round the lawn behind O, P and Q, along the top of the slope: posts and three rails."""
    line = [(563, -1107.5), (565, -1123), (565.5, -1139), (565, -1151), (560.5, -1162), (557.2, -1173), (557.2, -1182), (560, -1189), (564.5, -1194), (569.8, -1196)]
    pts = []
    for p, q in zip(line, line[1:]):
        n = max(1, round(math.dist(p, q) / 2.45))
        pts += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
    pts = [at(*p) for p in pts + [line[-1]]]
    for p, q in zip(pts, pts[1:]):
        hp, hq = ground(*p), ground(*q)
        sd = Side(p, q)
        post = Side(sd.at(-0.06), sd.at(0.06))
        box(post, 0, 0.12, -0.06, 0.06, hp - 0.3, hp + 1.25, 'white', skip='B')
        for h in (0.35, 0.7, 1.05):
            a, b = [(*sd.at(0, o), hp + h) for o in (0.03, -0.03)], [(*sd.at(sd.L, o), hq + h) for o in (0.03, -0.03)]
            lift = lambda v: (v[0], v[1], v[2] + 0.15)
            quad(a[0], b[0], lift(b[0]), lift(a[0]), 'white')
            quad(b[1], a[1], lift(a[1]), lift(b[1]), 'white')


# The three small buildings: roofs from the lidar, walls a guess

def office():
    """The office, a low hipped house."""
    F, eave = turned(648.3, -910.85, 89), up(51.75)
    low_house(F, (-5.3, 5.3, -3.9, 3.9), eave, 0.72, {'N': ([(0.3, 1.5), (0.72, 1.5)], [0.5]), 'S': ([(0.3, 1.3), (0.7, 1.3)], []), 'E': ([(0.5, 1.5)], []), 'W': ([(0.5, 1.5)], [])})


def commons():
    """The hipped building across the corner from the office."""
    F, eave = turned(638.9, -902.15, 0), up(51.7)
    low_house(F, (-6.2, 6.2, -4.1, 4.1), eave, 0.62, {'S': ([(0.28, 1.6), (0.72, 1.6)], []), 'E': ([(0.3, 1.2)], [0.7]), 'N': ([(0.3, 1.2), (0.75, 1.2)], []), 'W': ([(0.5, 1.2)], [])})


def low_house(F, size, eave, k, has):
    u0, u1, v0, v1 = size
    hipped(F, u0, u1, v0, v1, eave, k)
    u0, u1, v0, v1 = u0 + 0.5, u1 - 0.5, v0 + 0.5, v1 - 0.5
    top, z = eave - 0.25, eave - 2.35
    cs = [F(u0, v1), F(u1, v1), F(u1, v0), F(u0, v0)]
    for name, a, b in zip('SENW', cs, cs[1:] + cs[:1]):
        sd = Side(a, b)
        plain(sd, [(z, 'concrete'), (top, 'wall')])
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, top, z)
        for m, w in has[name][0]:
            if outside(sd, sd.L * m) < z + 0.9:
                window(sd, sd.L * m, z, w, 1.1, sill=0.9)
        for m in has[name][1]:
            door(sd, sd.L * m, max(z, outside(sd, sd.L * m, 0.1)) + 0.03, 0.95, h=min(2.0, top - max(z, outside(sd, sd.L * m, 0.1)) - 0.15))


def laundry_house():
    """The gabled little building by the lot west of L, with a skirt of roof at either end like the row's."""
    downs_kit.K = 0.45
    F, zr = turned(554.35, -1069.85, 90), up(53.6)
    LOOK.update(concrete='concrete', ground=None)
    w, top = 3.3, zr - 0.45 * 3.3 - 0.3
    z = top - 2.3
    ridge_roof(F, -4.5, 4.5, zr, -w - 0.5, w + 0.5)
    for sg in (1, -1):
        L = facing(F, sg)
        sd = Side(L(-5.1, w), L(5.1, w))
        plain(sd, [(z, 'concrete'), (top, 'wall')])
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, top)
        if sg < 0:                                      # towards the lot
            g = max(z, outside(sd, None, 0.2))
            door(sd, sd.L * 0.5, g + 0.03, 0.95, h=2.0)
            for m in (0.24, 0.76):
                window(sd, sd.L * m, z, 1.3, 1.1, sill=0.95)
    for e in (-1, 1):
        end_wall(F, e, e * 4.35, zr, -w, w)
        skirt(F, e, e * 4.35, e * 5.6, -w - 0.5, w + 0.5, top + 0.75, 0.5)
        sd = Side(F(e * 5.1, e * w), F(e * 5.1, -e * w))
        plain(sd, [(z, 'concrete'), (top, 'wall')])
        corner(sd, 0.08, top)
        corner(sd, sd.L - 0.08, top)


SMALL = {'OFFICE': (office, (647.22, -911.45, 49.21)), 'COMMONS': (commons, (638.45, -902.4, 48.64)), 'LAUNDRY': (laundry_house, (553.7, -1069.75, 46.55))}

if __name__ == '__main__':
    KEY = ARGS[3]
    if KEY in SMALL:
        make, spot = SMALL[KEY]
        place(*spot)
        make()
    else:
        b = BUILDINGS[KEY]
        place(*b['at'])
        (garden_building if b['kind'] == 'garden' else row_building)(b, KEY)
    finish('providence_' + KEY.lower(), MATS, __file__, high=9.0 if KEY not in SMALL else 4.0)
