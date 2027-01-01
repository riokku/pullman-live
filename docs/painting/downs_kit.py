# The parts Emerald Downs, Churchill Downs and Pimlico share (decision 0340), on top of slope_kit.py. The three were
# built to one design: blocks of twelve flats on three floors, both long faces alike, each face being
#   gabled bay | recessed balcony | flush pier | open stair passage under a middle gable | pier | balcony | gabled bay
# with lower wings on their ends. Sizes come from the lidar survey, looks from photos. Not run on its own.
#
# A block's frame: u along it, v across it (v positive is its "S" side), from the middle of its ridge.
import shop_kit
from slope_kit import *

K = 0.333              # the main roofs' slope
GK = 0.667             # the gables' slope
WALL = 8.05            # from the ridge to the long walls
EAVE = 8.6
FLOOR = 2.68
T = 0.3                # a roof slab's thickness
STAND = {'panel', 'panel2', 'panel3'}     # boards that run up the wall
LOOK = dict(concrete=None, lower=None, band=False, ground=None, tops='wall', plain_bays=False)
# What a complex does its own way, set with `look`. concrete: what bare foundations are made of; lower: the boards of the
# ends' ground floor, with a white band over them if `band`; tops: the boards above; plain_bays: no white band on bays.
_build = shop_kit.build_mesh


def build_mesh(keys, mats):
    """shop_kit's mesh, with shingles laid down from each roof's ridge and upright boards turned."""
    bm = _build(keys, mats)
    uvl = bm.loops.layers.uv.active
    for f in bm.faces:
        key = keys[f.material_index]
        shingle = mats[key][0] == 'shingle'
        if not shingle and (key not in STAND or abs(f.normal.z) > 0.9):
            continue
        tx = UP.cross(f.normal)
        tx = tx.normalized() if tx.length > 1e-4 else Vector((1, 0, 0))
        ty = f.normal.cross(tx).normalized()
        top = max(l.vert.co.dot(ty) for l in f.loops)
        for l in f.loops:
            a, b = l.vert.co.dot(tx), l.vert.co.dot(ty)
            l[uvl].uv = (a / 2.4 + 60, 1 - (top - b) / 2.4) if shingle else (b / 2.4, a / 2.4)
    return bm


shop_kit.build_mesh = build_mesh


def look(wall=None, **ways):
    """Sets how deep the blocks are, from the ridge to the long walls, and what a complex does its own way."""
    global WALL, EAVE
    if wall:
        WALL, EAVE = wall, wall + 0.55
    LOOK.update(ways)


def facing(F, sg):
    """The frame seen from one long side: s runs left to right for someone looking at it, v out towards them."""
    return lambda s, v: F(s * sg, v * sg)


def skyward(pts, mat):
    """A face turned to look up."""
    a, b, c = (Vector(p) for p in pts[:3])
    poly(pts if (b - a).cross(c - a).z > 0 else pts[::-1], mat)


def towards(way, pts, mat):
    """A face turned to look the given way (x, y)."""
    a, b, c = (Vector(p) for p in pts[:3])
    poly(pts if (b - a).cross(c - a).to_2d().dot(way) > 0 else pts[::-1], mat)


_lit = [0]


def glow():
    """The next window's glass: about one in three stays dark at night."""
    _lit[0] = (_lit[0] * 5 + 3) % 17
    return 'glass_dark' if _lit[0] % 3 == 0 else 'glass'


def window(sd, mid, z, w=1.35, h=1.35, bars=1, sill=0.85):
    """A white-trimmed sliding window laid on the wall, its sill `sill` above the floor at z."""
    a, b, z0, z1 = mid - w / 2, mid + w / 2, z + sill, z + sill + h
    face(sd, a - 0.1, b + 0.1, z0 - 0.1, z1 + 0.1, 'white', 0.03)
    face(sd, a, b, z0, z1, glow(), 0.05)
    for k in range(bars):
        s = a + w * (k + 1) / (bars + 1)
        face(sd, s - 0.035, s + 0.035, z0, z1, 'white', 0.065)


def door(sd, mid, z, w=0.92, mat='door', h=2.05):
    face(sd, mid - w / 2 - 0.09, mid + w / 2 + 0.09, z, z + h + 0.09, 'white', 0.02)
    face(sd, mid - w / 2, mid + w / 2, z, z + h, mat, 0.04)


def bars(sd, s0, s1, z, out=0.0, every=0.27, h=1.0):
    """A white railing: two rails and thin upright bars."""
    box(sd, s0, s1, out - 0.03, out + 0.03, z + h - 0.06, z + h, 'white', skip='BLR')
    face(sd, s0, s1, z + 0.08, z + 0.14, 'white', out + 0.02)
    n = max(2, round((s1 - s0) / every))
    for k in range(n + 1):
        c = s0 + 0.03 + (s1 - s0 - 0.06) * k / n
        face(sd, c - 0.022, c + 0.022, z + 0.1, z + h - 0.05, 'white', out)


def outside(sd, s=None, o=0.7):
    return ground(*sd.at(sd.L / 2 if s is None else s, o))


def plain(sd, tops, foot=None):
    """A level-topped wall in bands [(top, material), ...] from under the ground up."""
    z = min(outside(sd, 0.1), outside(sd), outside(sd, sd.L - 0.1)) - 0.5 if foot is None else foot
    if LOOK['concrete'] and LOOK['ground'] is not None:
        tops = [(LOOK['ground'] - 0.2, LOOK['concrete'])] + list(tops)
    for top, mat in tops:
        if top > z + 0.01:
            face(sd, 0, sd.L, z, top, mat)
            z = top


def corner(sd, s, z1, z0=None):
    """A white corner board."""
    face(sd, s - 0.08, s + 0.08, outside(sd, s) - 0.3 if z0 is None else z0, z1, 'white', 0.025)


def cross_gable(L, s0, hw, top, zr, front, face_v, base, mat='panel', main_v0=0.0, vent=True):
    """A gable over part of a long wall, its roof run back into the main slope: middle s0, half width hw with its eaves,
    ridge at `top`; its roof ends `front` out and its wall stands at face_v, up from `base`."""
    low = top - GK * hw
    back = lambda z: min(max((zr - z) / K, 0.05) + main_v0, front)
    for sg in (-1, 1):
        r0, r1 = (*L(s0, front), top), (*L(s0, back(top) - 0.1), top)
        e0, e1 = (*L(s0 + sg * hw, front), low), (*L(s0 + sg * hw, back(low) - 0.1), low)
        skyward([r0, r1, e1, e0], 'roof')
        dn = lambda p, d=T: (p[0], p[1], p[2] - d)
        board = [dn(r0), r0, e0, dn(e0)]
        towards(L(0, 1) - L(0, 0), board, 'white')
        w0, w1 = (*L(s0, face_v), top - T), (*L(s0 + sg * hw, face_v), low - T)
        und = [dn(r0), dn(e0), w1, w0]
        a, b, c = (Vector(p) for p in und[:3])
        poly(und if (b - a).cross(c - a).z < 0 else und[::-1], 'under')
        if back(low) < front - 0.05:
            edge = [e0, e1, dn(e1), dn(e0)]
            towards(L(sg, 0) - L(0, 0), edge, 'white')
    w = (top - T - base) / GK
    poly([(*L(s0 - w, face_v), base), (*L(s0 + w, face_v), base), (*L(s0, face_v), top - T)], mat)
    if vent:
        v, z1 = face_v + 0.03, top - T - 0.06
        for o, d, m in ((0.0, 0.78, 'white'), (0.02, 0.66, 'louvre')):
            poly([(*L(s0 - d / GK, v + o), z1 - d), (*L(s0 + d / GK, v + o), z1 - d), (*L(s0, v + o), z1)], m)
        for d in (0.34, 0.5):
            sd = Side(L(s0 - d / GK, v + 0.03), L(s0 + d / GK, v + 0.03))
            face(sd, 0, sd.L, z1 - d - 0.03, z1 - d + 0.03, 'white')


def bay_windows(L, a, b, zs, floors, low, eave, zr, drop):
    """An eight-sided bay under a side gable: three faces with a window each on every floor, and its skirt of roof."""
    c, hw, out, cant = (a + b) / 2, (b - a) / 2, WALL + 0.55, 1.05
    ring = [(a + 0.02, WALL - 0.45), (a + cant, out), (b - cant, out), (b - 0.02, WALL - 0.45)]
    top = zs - 0.02
    for k, (p, q) in enumerate(zip(ring, ring[1:])):
        sd = Side(L(*p), L(*q))
        plain(sd, [(floors[1] - 0.25, low), (floors[1], low if LOOK['plain_bays'] else 'white'), (top, 'panel')])
        corner(sd, 0.08, top)
        corner(sd, sd.L - 0.08, top)
        for z in floors:
            if z + 0.75 > outside(sd):
                window(sd, sd.L / 2, z, *((1.25, 1.4, 1) if k == 1 else (0.72, 1.4, 0)))
    wide = [(a - 0.25, WALL - 0.5), (a + cant - 0.2, out + 0.4), (b - cant + 0.2, out + 0.4), (b + 0.25, WALL - 0.5)]
    inner = [(c - hw * 0.75, WALL - 0.45), (c - hw * 0.35, WALL - 0.3), (c + hw * 0.35, WALL - 0.3), (c + hw * 0.75, WALL - 0.45)]
    e = zs + 0.05
    for i in range(3):
        skyward([(*L(*wide[i]), e), (*L(*wide[i + 1]), e), (*L(*inner[i + 1]), e + 0.55), (*L(*inner[i]), e + 0.55)], 'roof')
        sd = Side(L(*wide[i]), L(*wide[i + 1]))
        face(sd, 0, sd.L, e - 0.22, e, 'white')
        poly([(*L(*ring[i]), e - 0.2), (*L(*ring[i + 1]), e - 0.2), (*L(*wide[i + 1]), e - 0.2), (*L(*wide[i]), e - 0.2)], 'under')


def long_face(L, half, zr, f0, bays='flat', low='wall', wide=None, letter=None, pediment='panel', letter_on='bay', band=False):
    """One long face of a twelve-flat block. `bays`: flat or eight-sided; `low`: what the bays' ground floor is made of;
    `wide`: where the side gables of a longer block stand, and half their width; `band`: the white band crosses the piers."""
    zs = zr - K * WALL - 0.33
    fl = [f0, f0 + FLOOR, f0 + 2 * FLOOR]
    end = half - 0.3
    gc, gw = wide or (7.7, 2.3)
    for sg in (-1, 1):
        a, b = sorted((sg * 5.75, sg * end))
        if bays == 'flat':
            sd = Side(L(a, WALL), L(b, WALL))
            plain(sd, [(fl[1] - 0.25, low), (fl[1], low if LOOK['plain_bays'] else 'white'), (zs, 'panel')])
            corner(sd, 0.08, zs)
            corner(sd, sd.L - 0.08, zs)
            for z in fl:
                if z + 0.75 > outside(sd):
                    for m in ((0.27, 0.73) if wide else (0.5,)):
                        window(sd, sd.L * m, z)
            cross_gable(L, sg * gc, gw, zs + T + GK * gw - 0.02, zr, EAVE, WALL, zs)
        else:
            bay_windows(L, a, b, zs, fl, low, zs, zr, 0)
            cross_gable(L, sg * gc, gw, zs + T + GK * gw - 0.02, zr, EAVE - 0.25, WALL - 0.35, zs)
        # the pier beside the passage
        p0, p1 = sorted((sg * 1.45, sg * 2.75))
        sd = Side(L(p0, WALL), L(p1, WALL))
        plain(sd, [(fl[1] - 0.1, 'wall'), (fl[1] + 0.3, 'white'), (zs, 'wall')] if band else [(zs, 'wall')])
        if letter and letter_on == ('pier' if sg < 0 else 'right pier'):
            text(sd, 0.65, 0.05, fl[2] + 1.35, letter, 0.75 if len(letter) == 1 else 0.5, 'letter')
        corner(sd, 0.07, zs)
        corner(sd, sd.L - 0.07, zs)
        # the balconies, one over another
        n0, n1 = sorted((sg * 2.75, sg * 5.75))
        balcony_stack(L, n0, n1, fl, zs, sg)
    cross_gable(L, 0.0, 3.05, zs + T + GK * 3.05 - 0.02, zr, EAVE, WALL, zs, mat=pediment)
    # the stair passage's mouth
    sd = Side(L(-1.45, WALL), L(1.45, WALL))
    face(sd, 0, sd.L, zs - 0.38, zs, 'beam', 0.02)
    shut = outside(sd) > fl[0] + 1.0
    if shut:
        plain(sd, [(fl[1], 'wall')])
    elif LOOK['concrete'] and fl[0] - outside(sd) > 0.6:       # no way out on the downhill side: a railing over the foundation
        face(sd, 0, sd.L, outside(sd) - 0.5, fl[0] + 0.05, LOOK['concrete'])
        bars(sd, 0, sd.L, fl[0] + 0.05, 0.0)
    for z in fl[1:]:
        if z - outside(sd) < 0.5:
            continue
        box(sd, 0, sd.L, -0.3, 0.04, z - 0.34, z + 0.04, 'beam', skip='KLRB')
        bars(sd, 0, sd.L, z + 0.04, 0.0)
    if letter and letter_on == 'bay':
        sd = Side(L(-end, WALL), L(-5.75, WALL))
        text(sd, 0.75, 0.05, fl[2] + 0.05, letter, 0.85, 'letter')


def balcony_stack(L, s0, s1, fl, zs, sg, deep=1.65):
    sd = Side(L(s0, WALL), L(s1, WALL))
    w = sd.L
    g = outside(sd)
    shut = g > fl[0] + 1.0
    z0 = fl[1] if shut else fl[0]
    if shut:
        plain(sd, [(fl[1] - 0.3, 'wall')])
    back = sd.part(0, w, -deep)
    face(back, 0, w, z0, zs, 'wall')
    for p, q in ((sd.at(0), sd.at(0, -deep)), (sd.at(w, -deep), sd.at(w))):
        cheek = Side(p, q)
        face(cheek, 0, cheek.L, z0, zs, 'wall')
    quad((*sd.at(0), zs), (*sd.at(0, -deep), zs), (*sd.at(w, -deep), zs), (*sd.at(w), zs), 'under')
    face(sd, 0, w, zs - 0.36, zs, 'beam', 0.02)
    inner = w - 0.62 if sg < 0 else 0.62         # the store-room door stands towards the passage
    for z in fl:
        if z < z0:
            continue
        if z - g > 0.5 and (z > fl[0] or LOOK['concrete']):
            if z == fl[0]:
                face(sd, 0, w, g - 0.5, z - 0.3, LOOK['concrete'], -0.1)
            box(sd, 0, w, -deep, 0.3, z - 0.36, z + 0.02, 'beam', skip='KTB')
            quad((*sd.at(0, 0.3), z + 0.02), (*sd.at(w, 0.3), z + 0.02), (*sd.at(w, -deep), z + 0.02), (*sd.at(0, -deep), z + 0.02), 'deck')
            quad((*sd.at(0, -deep), z - 0.3), (*sd.at(w, -deep), z - 0.3), (*sd.at(w, 0.3), z - 0.3), (*sd.at(0, 0.3), z - 0.3), 'under')
            bars(sd, 0, w, z + 0.02, 0.26)
            for s, f in ((0, False), (w, True)):
                e = Side(sd.at(s), sd.at(s, 0.28)) if f else Side(sd.at(s, 0.28), sd.at(s))
                face(e, 0, e.L, z + 0.96, z + 1.02, 'white')
        else:
            z = max([z] + [outside(sd, s, o) + 0.05 for s in (0.2, w - 0.2) for o in (0.3, -0.8, -deep)])   # a patio, clear of the hill
            quad((*sd.at(0, 0.5), z), (*sd.at(w, 0.5), z), (*sd.at(w, -deep), z), (*sd.at(0, -deep), z), 'stone')
            box(sd, 0, w, -0.2, 0.5, min(g, z) - 0.6, z, 'stone', skip='KTB')
            if g < z - 0.5:
                bars(sd, 0, w, z + 0.02, 0.44)
        slide = w / 2 + (-0.35 if sg < 0 else 0.35)
        window(back, slide, z, 1.7, 2.0, sill=0.05)
        door(back, inner, z + 0.02, 0.8)


def passage(F, f0, zs):
    """The open passage through a block: its walls, landings, stairs and the flats' front doors."""
    fl = [f0, f0 + FLOOR, f0 + 2 * FLOOR]
    z0 = fl[0]
    for sg in (-1, 1):
        L = facing(F, sg)
        sd = Side(L(1.45, -WALL), L(1.45, WALL))
        face(sd, 0, 5.2, z0, zs, 'wall')
        face(sd, 5.2, 10.9, z0, zs, 'wall')
        face(sd, 10.9, sd.L, z0, zs, 'wall')
        for z in fl:
            door(sd, 2.6, z + 0.04)
            door(sd, sd.L - 2.6, z + 0.04)
        for z in fl[1:]:
            skyward([(*L(-1.45, WALL), z + 0.04), (*L(1.45, WALL), z + 0.04), (*L(1.45, 3.0), z + 0.04), (*L(-1.45, 3.0), z + 0.04)], 'deck')
            poly([(*L(-1.45, 3.0), z - 0.3), (*L(1.45, 3.0), z - 0.3), (*L(1.45, WALL), z - 0.3), (*L(-1.45, WALL), z - 0.3)], 'under')
    steps = [-WALL + 2 * WALL * k / 6 for k in range(7)]
    lie = [ground(*F(0, v)) for v in steps]
    path = [max(h + 0.05, z0 if h < z0 + 1.0 else 0) for h in lie]          # the passage's floor follows the hill up
    for k in range(6):
        skyward([(*F(-1.45, steps[k]), path[k]), (*F(1.45, steps[k]), path[k]), (*F(1.45, steps[k + 1]), path[k + 1]), (*F(-1.45, steps[k + 1]), path[k + 1])], 'stone')
    poly([(*F(-1.45, WALL), zs), (*F(1.45, WALL), zs), (*F(1.45, -WALL), zs), (*F(-1.45, -WALL), zs)], 'under')
    for i, z in enumerate(fl[:2]):                # one flight a floor, seen from both mouths
        for a, b, v0, v1, h0, h1 in ((-1.3, -0.08, 3.0, -3.0, z, z + FLOOR),):
            a, b = (a, b) if i == 0 else (-b, -a)
            n = 7
            for k in range(n):
                y0, y1 = v0 + (v1 - v0) * k / n, v0 + (v1 - v0) * (k + 1) / n
                t0, t1 = h0 + (h1 - h0) * k / n, h0 + (h1 - h0) * (k + 1) / n
                sd = Side(F(a, y0), F(b, y0))
                face(sd, 0, sd.L, t0, t1, 'deck')
                skyward([(*F(a, y0), t1), (*F(b, y0), t1), (*F(b, y1), t1), (*F(a, y1), t1)], 'deck')
            skyward([(*F(a, v0), h0 - 0.25), (*F(a, v1), h1 - 0.25), (*F(b, v1), h1 - 0.25), (*F(b, v0), h0 - 0.25)], 'beam')
            FACES[-1][0].reverse()                # its underside


def chimney(F, u, v, z):
    """A boarded chimney on the roof, its foot at z, with its three steel flues."""
    sd = Side(F(u - 0.5, v + 0.35), F(u + 0.5, v + 0.35))
    box(sd, 0, 1.0, -0.7, 0, z - 0.6, z + 1.25, 'wall', skip='BT')
    box(sd, -0.06, 1.06, -0.76, 0.06, z + 1.25, z + 1.4, 'white', skip='B')
    for k in range(3):
        tube(sd.at(0.2 + 0.3 * k, -0.35), 0.09, z + 1.4, z + 2.0, 'louvre', n=5)


def ridge_roof(F, u0, u1, zr, vn, vs, v0=0.0, cut=()):
    """A plain two-sided roof along u, its ridge at v0 and its eaves at vn (negative) and vs. `cut` lists the corners,
    (end, side), cut off where a tower's own roof takes over."""
    o, axis = F(0, 0), F(0, 1) - F(0, 0)
    rule = lambda x, y: zr - K * abs((Vector((x, y)) - o).dot(axis) - v0)
    for a, b in ((vn, v0), (v0, vs)):
        ring = []
        for u, v, eu, ev in ((u0, a, -1, -1), (u1, a, 1, -1), (u1, b, 1, 1), (u0, b, -1, 1)):
            if v != v0 and (eu, ev) in cut:
                near_u, near_v = F(u - eu * 1.9, v), F(u, v - ev * 1.9)
                ring += [near_v, near_u] if eu == ev else [near_u, near_v]
            else:
                ring.append(F(u, v))
        roof(ring, rule, T, edge='white', lit='white')
    return rule


def end_wall(F, e, u, zr, wn, ws, v0=0.0, mat='wall', vents=()):
    """The gabled end of a block or wing, facing out along u (e = 1 or -1)."""
    top, boards = (lambda v: zr - K * abs(v - v0) - T), mat
    a, b = (ws, wn) if e > 0 else (wn, ws)
    sd = Side(F(u, a), F(u, b))
    lo = min(outside(sd, sd.L * k / 4) for k in range(5)) - 0.5
    for p, q in ((a, v0), (v0, b)):
        s = Side(F(u, p), F(u, q))
        m, mat = min(top(p), top(q)), boards
        low, rest = LOOK['ground'], lo
        if mat == 'wall' and low is not None:
            plain(s, [(low + FLOOR - 0.25, LOOK['lower'] or mat)] + [(low + FLOOR, 'white')] * LOOK['band'], foot=lo)
            rest, mat = low + FLOOR - 0.25 * (not LOOK['band']), LOOK['tops']
        face(s, 0, s.L, rest, max(rest, m - 2.6), mat)
        face(s, 0, s.L, max(rest, m - 2.6), m, mat)
        x = (*s.b, top(q)) if top(q) > top(p) else (*s.a, top(p))
        poly([(*s.a, m), (*s.b, m), x], mat)
    corner(sd, 0.08, top(a), lo)
    corner(sd, sd.L - 0.08, top(b), lo)
    for s, z in vents:                             # the dryers' little hoods
        if z > outside(sd, s) + 0.3:
            box(sd, s - 0.1, s + 0.1, 0, 0.14, z, z + 0.2, 'white', skip='KB')
    return sd


def block(F, half, zr, f0, south={}, north={}, wide=None):
    """Twelve flats: both long faces, the passage, the roof and the ends."""
    zs = zr - K * WALL - 0.33
    LOOK['ground'] = f0 if LOOK['concrete'] or LOOK['lower'] else None
    for sg, kw in ((1, south), (-1, north)):
        long_face(facing(F, sg), half, zr, f0, wide=wide, **kw)
    passage(F, f0, zs)
    ridge_roof(F, -half, half, zr, -EAVE, EAVE)
    for e in (-1, 1):
        hoods = [(WALL + d + o, f0 + FLOOR * i + 2.0) for i in (1, 2) for d in (-5.9, 5.9) for o in (0, 0.55)]
        end_wall(F, e, e * (half - 0.3), zr, -WALL, WALL, vents=hoods)


def turret(F, u, v, r, eave, rise, floors, low, e, side):
    """An eight-sided corner tower with a pointed roof, on the corner of a wing at its end e (1 or -1) and side (1 = S)."""
    c = F(u, v)
    base = math.atan2(*(F(1, 0) - F(0, 0)).yx) + math.pi / 8
    ring = lambda q, z: [(c.x + q * math.cos(base + k * math.pi / 4), c.y + q * math.sin(base + k * math.pi / 4), z) for k in range(8)]
    wall, rim_, R = ring(r, 0), ring(r + 0.45, eave), r + 0.45
    for k in range(8):
        j = (k + 1) % 8
        sd = Side(wall[k][:2], wall[j][:2])
        poly([rim_[k], rim_[j], (c.x, c.y, eave + rise)], 'roof')
        brim = Side(rim_[k][:2], rim_[j][:2])
        face(brim, 0, brim.L, eave - 0.24, eave, 'white')
        quad((*wall[k][:2], eave - 0.2), (*wall[j][:2], eave - 0.2), (*rim_[j][:2], eave - 0.2), (*rim_[k][:2], eave - 0.2), 'under')
        if sd.n.dot(F(e, 0) - F(0, 0)) < 0.3 and sd.n.dot(F(0, side) - F(0, 0)) < 0.3:
            continue
        plain(sd, [(floors[1] - 0.25, low), (floors[1], 'white'), (eave - 0.1, 'panel')])
        corner(sd, 0.07, eave - 0.1)
        corner(sd, sd.L - 0.07, eave - 0.1)
        for z in floors:
            if z + 0.75 > outside(sd):
                window(sd, sd.L / 2, z, min(1.1, sd.L - 0.45), 1.4, 1)


def banded_end(sd, top, f0):
    """A wing's long wall, in the same bands as the block's ends."""
    if LOOK['ground'] is None:
        return plain(sd, [(top, 'wall')])
    plain(sd, [(f0 + FLOOR - 0.25, LOOK['lower'] or 'wall')] + [(f0 + FLOOR, 'white')] * LOOK['band'] + [(top, LOOK['tops'])])


def small_wing(F, half, e, length, zr, f0, wn=-4.5, ws=4.5, v0=0.0):
    """The narrow end of a block: its bedrooms, with a window on every floor of both long sides."""
    u0, u1 = e * (half - 0.3), e * (half + length - 0.3)
    ridge_roof(F, *sorted((u0, u1 + e * 0.3)), zr, wn - 0.5, ws + 0.5, v0)
    for sg, w in ((1, ws), (-1, -wn)):
        L = facing(F, sg)
        a, b = sorted((sg * u0, sg * u1))
        sd = Side(L(a, w), L(b, w))
        banded_end(sd, zr - K * abs(w * sg - v0) - T, f0)
        for i in range(3):
            z = f0 + FLOOR * i
            if z + 0.75 > outside(sd):
                window(sd, sd.L / 2, z, 1.05, 1.35)
    end_wall(F, e, u1, zr, wn, ws, v0)


def hipped(F, u0, u1, v0, v1, eave, k, against=0, t=0.28):
    """A low roof sloping down on every side, over a box of the frame (its eaves included), its ridge along u. `against`
    names the end (1 or -1) that stands against a taller wall, where the ridge runs on. Gives the ridge's height."""
    h, m = (v1 - v0) / 2, (v0 + v1) / 2
    a, b, z = u0 + (0 if against < 0 else h), u1 - (0 if against > 0 else h), eave + k * h
    skyward([(*F(u0, v1), eave), (*F(u1, v1), eave), (*F(b, m), z), (*F(a, m), z)], 'roof')
    skyward([(*F(u0, v0), eave), (*F(u1, v0), eave), (*F(b, m), z), (*F(a, m), z)], 'roof')
    for u, r, e in ((u0, a, -1), (u1, b, 1)):
        if e != against:
            skyward([(*F(u, v0), eave), (*F(u, v1), eave), (*F(r, m), z)], 'roof')
    o = F(0, 0)
    for p, q, way in ((F(u0, v1), F(u1, v1), F(0, 1) - o), (F(u0, v0), F(u1, v0), F(0, -1) - o), (F(u0, v0), F(u0, v1), F(-1, 0) - o), (F(u1, v0), F(u1, v1), F(1, 0) - o)):
        towards(way, [(*p, eave - t), (*q, eave - t), (*q, eave), (*p, eave)], 'white')
    under = [(*F(u0, v0), eave - t), (*F(u1, v0), eave - t), (*F(u1, v1), eave - t), (*F(u0, v1), eave - t)]
    skyward(under, 'under')
    FACES[-1][0].reverse()
    return z


def laundry(F, half, e, start, length, top, v0, hw, side, k=0.47):
    """The one-storey laundry against the end e of a block: its roof's middle line at v0, its ridge at `top`, half width hw
    with its eaves. Its door stands back under the roof at the outer corner on the `side` the view is (1 = S)."""
    a, b = e * (half - 0.3 + start), e * (half + length)
    eave = top - k * hw
    hipped(F, *sorted((a, b)), v0 - hw, v0 + hw, eave, k, against=-e)
    L = facing(F, side)
    w, far, c = hw - 0.5, b - e * 0.5, side * v0            # v seen from this side
    zt = eave - 0.25
    S = lambda p, q: Side(L(*p), L(*q)) if side * e > 0 else Side(L(*q), L(*p))
    u = lambda x: side * x
    nook = far - e * 2.0
    front = S((u(a), c + w), (u(nook), c + w))
    cheek = S((u(nook), c + w), (u(nook), c + w - 1.3))
    shop = S((u(nook), c + w - 1.3), (u(far), c + w - 1.3))
    end = S((u(far), c + w - 1.3), (u(far), c - w))
    back = S((u(far), c - w), (u(a), c - w))
    for sd in (front, cheek, shop, end, back):
        plain(sd, [(zt, 'wall')])
    for sd in (front, end, back):
        corner(sd, 0.08, zt)
        corner(sd, sd.L - 0.08, zt)
    z = outside(shop, None, 0.4) + 0.06
    door(shop, shop.L / 2, z, 0.95)
    skyward([(*shop.at(0), z), (*shop.at(shop.L), z), (*shop.at(shop.L, 1.5), z), (*shop.at(0, 1.5), z)], 'stone')
    box(Side(*(shop.at(s, 1.3) for s in ((shop.L - 0.12, shop.L) if side * e > 0 else (0, 0.12)))), 0, 0.12, -0.12, 0, z - 0.4, zt, 'white', skip='TB')
    window(end, end.L * 0.25 if side * e > 0 else end.L * 0.75, z, 0.9, 1.0, sill=1.0)
    for i in range(5):
        s = front.L * 0.45 + 0.42 * i - 0.9
        box(front, s - 0.1, s + 0.1, 0, 0.12, z + 0.55, z + 0.78, 'white', skip='KB')


def turret_wing(F, half, e, length, zr, f0, side, low='stonework', v0=0.0):
    """A bigger end wing with an eight-sided tower on its outer corner, on the `side` the view is (1 = S, -1 = N), and a
    wooden deck between the tower and the block."""
    u0, u1 = e * (half - 0.3), e * (half + length)
    near, far = 5.15, 4.75
    wn, ws = (-far, near) if side > 0 else (-near, far)
    ridge_roof(F, *sorted((u0, u1 + e * 0.3)), zr, wn - 0.55, ws + 0.55, v0, cut=((e, side),))
    fl = [f0, f0 + FLOOR, f0 + 2 * FLOOR]
    lawn = outside(Side(facing(F, side)(side * (u0 + u1) / 2, near), facing(F, side)(side * (u0 + u1) / 2 + 1, near)), 0)
    fl = [z for z in fl if z + 0.8 > lawn]
    tu, tv = u1 - e * 1.9, side * 3.45
    for sg, w in ((1, ws), (-1, -wn)):
        L = facing(F, sg)
        a, b = sorted((sg * u0, sg * (u1 if sg != side else u1 - e * 2.9)))
        sd = Side(L(a, w), L(b, w))
        zt = zr - K * abs(w * sg - v0) - T
        plain(sd, [(zt, 'wall')])
        if sg != side:
            for z in fl:
                if z + 0.75 > outside(sd):
                    for m in (0.27, 0.73):
                        window(sd, sd.L * m, z, 1.2)
            continue
        mid = sd.L / 2
        for z in fl[1:]:
            window(sd, mid, z, 1.5)
        sunk = lawn > fl[0] + 0.25
        window(sd, mid, fl[0], *((1.5, 1.35) if sunk else (1.8, 2.0)), sill=0.85 if sunk else 0.05)
        if sunk:
            continue
        out = 1.75
        g = min(outside(sd, 0.3, out), outside(sd, sd.L - 0.3, out))
        z = fl[0]
        if z - g < 0.45:                  # the hill comes up to it: a patio instead
            h = max([z] + [outside(sd, s, o) + 0.05 for s in (0.3, sd.L - 0.3) for o in (0.2, out)])
            box(sd, 0, sd.L, 0, out, min(g, h) - 0.6, h, 'stone', skip='KB')
            continue
        box(sd, 0, sd.L, 0, out, z - 0.36, z + 0.02, 'beam', skip='KT')
        face(sd, 0, sd.L, z - 0.36, z, 'beam', out)
        quad((*sd.at(0, out), z + 0.02), (*sd.at(sd.L, out), z + 0.02), (*sd.at(sd.L), z + 0.02), (*sd.at(0), z + 0.02), 'deck')
        bars(sd, 0, sd.L, z + 0.02, out - 0.05)
        for s in (0.15, sd.L - 0.15):
            box(sd, s - 0.09, s + 0.09, out - 0.25, out - 0.07, g - 0.5, z - 0.3, 'wall', skip='TBK')
    end_wall(F, e, u1, zr, *((wn, tv) if side > 0 else (tv, ws)), v0)
    turret(F, tu, tv, 2.15, zr - 1.75, 1.7, fl, low, e, side)


def house_wing(F, half, e, length, zr, f0, wv=7.35, v0=0.0, corners='gable', low='wall'):
    """A two-storey end wing of bigger flats: a gabled bay (or an eight-sided one) at each outer corner, a front door and
    a window beside it."""
    u0, u1 = e * (half - 0.3), e * (half + length - 0.3)
    ridge_roof(F, *sorted((u0, u1 + e * 0.3)), zr, -wv - 0.5, wv + 0.5, v0, cut=((e, 1), (e, -1)) if corners == 'tower' else ())
    zs = zr - K * wv - 0.33
    fl = [zs - 2 * FLOOR + 0.25, zs - FLOOR + 0.25]
    for sg in (1, -1):
        L = facing(F, sg)
        out = sg * e                                  # which way the outer corner lies, seen from this side
        m = sg * (u1 - e * 2.0)
        a, b = sorted((sg * u0, sg * u1))
        ia, ib = (a, m - 2.0) if out > 0 else (m + 2.0, b)
        if corners == 'tower':
            ia, ib = (a, b - 3.05) if out > 0 else (a + 3.05, b)
        sd = Side(L(ia, wv), L(ib, wv))
        plain(sd, [(zs, 'wall')])
        if corners == 'tower':
            face(sd, 0, sd.L, fl[1] - 0.25, fl[1] + 0.05, 'white', 0.015)
        for z in fl:
            if z + 0.75 > outside(sd):
                window(sd, sd.L * (0.3 if out < 0 else 0.7), z, 1.1)
        if fl[0] + 0.9 > outside(sd):
            door(sd, sd.L * (0.72 if out < 0 else 0.28), fl[0] + 0.02)
        if corners == 'gable':
            bay = Side(L(m - 2.0, wv + 0.25), L(m + 2.0, wv + 0.25))
            plain(bay, [(fl[1] - 0.25, low), (fl[1], 'white'), (zs, 'panel')])
            for s in (0.08, bay.L - 0.08): corner(bay, s, zs)
            for z in fl:
                if z + 0.75 > outside(bay):
                    window(bay, bay.L / 2, z, 2.1, 1.4, 1)
            for p, q in ((L(m - 2.0, wv - 0.1), L(m - 2.0, wv + 0.25)), (L(m + 2.0, wv + 0.25), L(m + 2.0, wv - 0.1))):
                plain(Side(p, q), [(zs, 'panel')])
            cross_gable(L, m, 2.35, zs + T + GK * 2.35 - 0.02, zr, wv + 0.75, wv + 0.25, zs)
    w = wv - 1.85 if corners == 'tower' else wv
    sd = end_wall(F, e, u1, zr, -w, w, v0, vents=[(w + d, fl[1] + 2.0) for d in (-0.3, 0.3)])
    if corners == 'tower':
        face(sd, 0, sd.L, fl[1] - 0.25, fl[1] + 0.05, 'white', 0.015)
    for s in (w - 2.2, w + 2.2):
        for z in fl:
            if z + 0.75 > outside(sd, s):
                window(sd, s, z, 1.0)
    if corners == 'tower':
        for sg in (1, -1):
            turret(F, u1 - e * 2.05, sg * (wv - 1.85), 2.3, zs + 0.3, 2.35, fl, low, e, sg)


def carport(x, z, turn, length, width=5.3):
    """A carport in the lot: a white roof on steel posts. Given by its middle on the map, its turn and its length."""
    F = turned(x, z, turn)
    a, b, w = -length / 2, length / 2, width / 2
    top = max(ground(*F(u, v)) for u in (a, 0, b) for v in (-w, w)) + 2.75
    sd = Side(F(a, w), F(b, w))
    box(sd, 0, length, -width, 0, top - 0.32, top, 'white')
    n = max(2, round(length / 5.5))
    for k in range(n + 1):
        s = 0.5 + (length - 1.0) * k / n
        low = ground(*sd.at(s, -1.1)) - 0.3
        box(sd, s - 0.08, s + 0.08, -1.2, -1.04, low, top - 0.3, 'white', skip='TB')
