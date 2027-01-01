# Builds the three apartment buildings of Valley Crest Village, WSU's family housing on Ellis Way, for Pullman Live
# (decision 0311): A (three sections), B (two) and C (three), and D, the small service building by the drive.
#
# From the 2024 lidar survey's own points: each section's gabled roof, its ridge 14 to 15 metres of roof wide and about
# a metre higher than the section downhill, the sheds at the buildings' ends and their chimneys, and which side the
# balconies are on (downhill, away from the lots). From the university housing pages' photos: taupe boards between
# white uprights, smooth panels over and under the windows, three floors on the balcony side with slatted balconies
# under green caps, and on the lot side two floors over a half-sunk one, an open stairwell with a slatted landing, and
# a top floor that steps out over the end of each building.
# Estimates: the middle sections' lot side, the end walls (one is seen, with no windows) and the sheds' doors, and all
# of D but its shape: one low floor under a shallow gable.
#
# usage: python -I valley_crest_village.py <ground.json> <out.blend> <out.glb> <A|B|C|D>
#   ground.json from node tools/landmark-footprint.mjs "Valley Crest Village - A" --grid 2 --margin 14 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/valley_crest_a.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH = ARGS[3]
MATS = {
    'boards': ('siding', rgb(206, 195, 184)),
    'smooth': ('trim', rgb(216, 206, 194)),
    'white': ('trim', rgb(240, 234, 220)),
    'foot': ('stone', rgb(178, 160, 142)),
    'stone': ('stone', rgb(206, 198, 184)),
    'roof': ('shingle', rgb(152, 134, 114)),
    'fascia': ('trim', rgb(206, 198, 184)),
    'fascia2': ('trim', rgb(244, 238, 224)),
    'under': ('trim', rgb(150, 136, 122)),
    'rail': ('siding', rgb(198, 185, 174)),
    'cap': ('trim', rgb(74, 124, 106)),
    'floor': ('wood', rgb(150, 126, 102)),
    'dim': ('siding', rgb(152, 138, 128)),
    'door': ('trim', rgb(92, 122, 112)),
    'pipe': ('trim', rgb(240, 234, 220)),
    'brick': ('stone', rgb(196, 186, 172)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
STAND.add('rail')
K = 0.385
P = turned(1975, -250, -15.6)
# Each section: from, to, the lot side's eaves, the ridge, the balcony side's eaves, the ridge's survey height, and whether its
# stepped-out top floor is at its start. Each shed: the wall it leans on, where it ends, its sides and its height there.
PLANS = {
    'A': ((2011.31, -237.8, 93.14), lambda u, v: P(-v, u),
          [(3.9, 20.4, -40.2, -32.9, -25.4, 104.6, True), (20.4, 35.9, -39.0, -31.45, -24.0, 104.7, True), (35.9, 53.0, -42.6, -35.1, -27.6, 105.3, False)],
          [(3.9, -2.0, -35.9, -27.0, 101.35), (53.0, 56.4, -38.0, -30.9, 101.35)], (4.0, -33.9)),
    'B': ((1973.62, -242.53, 90.01), lambda u, v: P(u, v),
          [(-18.7, -2.8, 0.2, 7.4, 14.2, 101.4, True), (-2.8, 14.6, -1.4, 5.5, 12.8, 102.1, False)],
          [(-18.7, -22.9, 4.9, 12.0, 97.55), (14.6, 18.9, 2.9, 10.0, 98.05)], None),
    'C': ((1953.66, -280.39, 87.63), lambda u, v: P(-u, -v),
          [(-14.6, 3.3, 30.0, 37.5, 45.1, 100.05, True), (3.3, 19.3, 28.4, 35.9, 43.3, 99.45, True), (19.3, 35.2, 30.0, 37.6, 45.2, 98.75, False)],
          [(-14.6, -19.4, 35.5, 43.3, 96.55), (35.2, 39.3, 34.9, 42.3, 95.05)], (-14.3, 36.8)),
    'D': ((1966.5, -211.86, 91.374), turned(1966.2, -218.4, 112.5), [], [], None),
}
SPOT_, F, SECTIONS, SHEDS, FLUE = PLANS[WHICH]
place(*SPOT_)
T = 0.3
STEP = 0.75            # how far the lot side's lower floors stand back under the top one


def panel(sd, s0, s1, z0, z1, floors, width=None):
    """A smooth panel between two white uprights, from one floor to the next, with a window at each of `floors`."""
    face(sd, s0, s1, z0, z1, 'smooth', 0.025)
    for s in (s0, s1):
        box(sd, s - 0.07, s + 0.07, 0, 0.07, z0, z1, 'white', skip='KTB')
    for a, b in floors:
        window(sd, s0 + 0.12, s1 - 0.12, a, b, trim='white', edge=0.05, out=0.05, bars=(0.36,) if s1 - s0 < 1.7 else (0.25, 0.75))


def section(i, u0, u1, v0, vr, v1, hr, first):
    """One section of a building: twelve flats' worth of roof, four walls, balconies and a stairwell."""
    end0, end1 = i == 0, i == len(SECTIONS) - 1
    ridge = up(hr)
    h = gable(F, u0, u1, v0, vr, v1, ridge, K, t=T)
    f3, f2, f1 = ridge - 5.5, ridge - 8.15, ridge - 10.8
    a, b = u0 + (0.45 if end0 else 0.0), u1 - (0.45 if end1 else 0.0)
    top, low, back = v0 + 0.35, v0 + 0.35 + STEP, v1 - 0.95
    L = b - a

    # ---- the balcony side: three floors
    sd = wall(F(a, back), F(b, back), h, [(f1 - 0.15, 'foot'), (99, 'boards')], over=T)
    eave = h(*sd.a) - T
    for m in (0.0, L):                   # its two flats, mirrored about the wall between them
        at_ = (lambda s: s) if m == 0 else (lambda s: L - s)
        w0, w1 = sorted((at_(5.0), at_(7.2)))
        panel(sd, w0, w1, f1 - 0.15, eave, [(f + 0.75, f + 2.2) for f in (f1, f2, f3)])
        w0, w1 = sorted((at_(0.25), at_(1.25)))
        panel(sd, w0, w1, f1 - 0.15, eave, [(f + 0.95, f + 2.2) for f in (f1, f2, f3)])
        c0, c1 = sorted((at_(1.45), at_(4.75)))
        for f in (f1, f2, f3):
            d0, d1 = sorted((at_(3.0), at_(4.5)))
            door(sd, d0, d1, f, 2.1, mat='glass' if f == f2 else 'glass_dark', out=0.02)
            box(sd, c0, c1, 0, 1.5, f - 0.22, f - 0.02, 'floor', skip='K')
            front = sd.part(c0, c1, 1.5)
            rail(front, 0, front.L, f, 1.0)
            for s, turn in ((c0, 1), (c1, 0)):
                side = Side(sd.at(s, 1.5), sd.at(s, 0)) if turn else Side(sd.at(s, 0), sd.at(s, 1.5))
                rail(side, 0, 1.5, f, 1.0)
        for s in (c0 + 0.08, c1 - 0.08):
            box(sd, s - 0.07, s + 0.07, 1.36, 1.5, ground(*sd.at(s, 1.4)) - 0.4, f3 + 1.0, 'white', skip='TB')

    # ---- the lot side: two floors over a half-sunk one, round an open stairwell
    sd = Side(F(b, low), F(a, low))
    side_ = (lambda s: L - s) if first else (lambda s: s)      # metres from the stepped-out end
    w0, w1 = sorted((side_(6.3), side_(9.5)))
    band = f2 - 0.15
    wall(F(b, low), F(a, low), h, [(f1 + 0.3, 'foot'), (band, 'smooth'), (99, 'boards')], [(w0, w1, -9, 99)], over=T)
    for s0, s1 in ((0, w0), (w1, sd.L)):
        box(sd, s0, s1, 0, 0.07, band - 0.1, band + 0.12, 'white', skip='KB')
    eave = h(*F(b, low)) - T
    over = h(*F(b, top)) - T
    o0, o1 = sorted((side_(0.0), side_(6.2)))
    # the top floor's step out
    face_ = sd.part(o0, o1, STEP)
    wall(face_.at(0), face_.at(face_.L), h, [(99, 'boards')], foot=f3 - 0.25, over=T)
    for s, flip in ((0, 0), (face_.L, 1)):
        p, q = face_.at(s, -STEP), face_.at(s)
        wall(p if not flip else q, q if not flip else p, h, [(99, 'boards')], foot=f3 - 0.25, over=T)
    p = [face_.at(0, -STEP), face_.at(face_.L, -STEP), face_.at(face_.L), face_.at(0)]
    poly([(*q, f3 - 0.25) for q in p], 'under')
    box(face_, 0, face_.L, 0, 0.07, f3 - 0.27, f3 - 0.02, 'white', skip='K')
    for s0, s1 in ((1.9, 3.15), (3.7, 4.95), (11.2, 12.3), (12.9, 14.0)):
        if s1 > L - 0.3: continue
        x0, x1 = sorted((side_(s0), side_(s1)))
        stepped = s1 < 6.2
        panel(sd, x0, x1, band + 0.12, f3 - 0.27 if stepped else eave, [(f2 + 0.95, f2 + 2.3)] + ([] if stepped else [(f3 + 0.95, f3 + 2.3)]))
        if stepped:
            panel(face_, x0 - o0, x1 - o0, f3 - 0.02, over, [(f3 + 0.95, f3 + 2.3)])
        window(sd, x0 - 0.1, x1 + 0.1, f1 + 1.35, f1 + 2.35, trim='white', edge=0.05, out=0.04)
    # the stairwell: a way in at the ground, a slatted landing over it, and the flight up between
    deep = 3.0
    g = min(max(seen(sd, (w0 + w1) / 2) + 0.12, f1), f2)
    well = [sd.at(w0), sd.at(w0, -deep), sd.at(w1, -deep), sd.at(w1)]
    for p, q in zip(well, well[1:]):
        wall(p, q, eave, [(99, 'dim')], foot=g - 0.4)
    poly([(*p, eave) for p in well], 'under')
    poly([(*p, g) for p in well[::-1]], 'stone')
    box(sd, w0, w1, 0, 1.1, g - 0.8, g, 'stone', skip='KB')
    box(sd, w0, w1, -1.3, 0.35, f3 - 0.22, f3, 'floor', skip='LRK')
    rail(sd.part(w0, w1, 0.35), 0, w1 - w0, f3, 1.0)
    for s, turn in ((w0, 1), (w1, 0)):
        q = Side(sd.at(s, 0.35), sd.at(s, 0))
        rail(q if turn else q.flip(), 0, 0.35, f3, 1.0, back=False)
    n = 7
    for k in range(n):                   # the flight, climbing across the back of the well
        x = w0 + 0.3 + (w1 - w0 - 0.6) * k / n
        z = g + (f2 + 1.3 - g) * (k + 1) / n
        box(sd, x, x + (w1 - w0 - 0.6) / n, -2.6, -1.5, z - 0.16, z, 'floor', skip='KB')
    box(sd, (w0 + w1) / 2 - 0.12, (w0 + w1) / 2 + 0.12, -0.9, -0.66, f3 - 0.34, f3 - 0.22, 'light', skip='T')
    inner = sd.part(w0, w1, -deep)
    for s in (0.35, inner.L - 1.25):
        door(inner, s, s + 0.9, f3, 2.05)
    for s in (w0, w1):
        box(sd, s - 0.1, s + 0.1, 0, 0.08, g, eave, 'white', skip='KTB')

    # ---- the end walls, and what shows where one section stands past the next
    for u, is_end, turn in ((a, end0, 0), (b, end1, 1)):
        p, q = (F(u, low), F(u, back)) if turn == 0 else (F(u, back), F(u, low))
        length = back - low
        foot = None if is_end else min(ground(*F(u, v)) for v in (low, vr, back)) - 0.5
        e = wall(p, q, h, [(f1 - 0.15, 'foot'), (99, 'boards')], over=T, foot=foot, peak=(vr - low) if turn == 0 else (back - vr))
        for s in (0.08, e.L - 0.08):
            box(e, s - 0.08, s + 0.08, 0, 0.05, f1 - 0.15, h(*e.at(s)) - T, 'white', skip='KTB')
        if is_end:
            box(e, 0, e.L, 0, 0.06, f2 - 0.3, f2 - 0.12, 'white', skip='KB')
            louvre(e, abs((vr - low) if turn == 0 else (back - vr)) - 0.35, abs((vr - low) if turn == 0 else (back - vr)) + 0.35, ridge - 1.75, ridge - 1.0, 'dim')
            corner = 0.3 if turn == 0 else e.L - 0.3
            pipe(e, corner, seen(e, corner), h(*e.at(corner)) - T - 0.1)
    # the gutters
    for v, s0, s1 in ((v0, u0, u1), (v1, u1, u0)):
        g_ = Side(F(s1, v), F(s0, v))
        box(g_, 0, g_.L, 0, 0.13, h(*g_.a) - T, h(*g_.a) - 0.06, 'fascia2', skip='K')
    for u in (u0 + (u1 - u0) * 0.3, u0 + (u1 - u0) * 0.72):
        c = F(u, vr + 1.6)
        tube(c, 0.09, h(*c) - 0.1, h(*c) + 0.45, 'white', n=5)


def shed(u0, u1, v0, v1, hw):
    """A shed leaning on an end wall: its roof falls away from the wall at u0 to u1."""
    way = 1 if u1 > u0 else -1
    o, axis = F(0, 0), F(1, 0) - F(0, 0)
    rule = lambda x, y: up(hw) - 0.36 * abs((Vector((x, y)) - o).dot(axis) - u0)
    roof([F(u0 - way * 0.5, v0), F(u1, v0), F(u1, v1), F(u0 - way * 0.5, v1)], rule, 0.24)
    e, y0, y1 = u1 - way * 0.35, v0 + 0.3, v1 - 0.3
    s0 = u0 - way * 0.5
    ring = [F(s0, y0), F(e, y0), F(e, y1), F(s0, y1)]
    if way > 0:
        pairs = [(ring[3], ring[2]), (ring[2], ring[1]), (ring[1], ring[0])]
    else:
        pairs = [(ring[0], ring[1]), (ring[1], ring[2]), (ring[2], ring[3])]
    for k, (p, q) in enumerate(pairs):
        sd = Side(p, q)
        g = min(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2))
        wall(p, q, rule, [(g + 0.25, 'foot'), (99, 'boards')], over=0.24)
        for s in (0.07, sd.L - 0.07):
            box(sd, s - 0.07, s + 0.07, 0, 0.05, g, rule(*sd.at(s)) - 0.24, 'white', skip='KTB')
        if k == 0:
            s = sd.L / 2
            door(sd, s - 0.45, s + 0.45, seen(sd, s, 0.4) + 0.05, 2.0)


def service():
    """D: one low floor under a shallow gable, its wide door to the drive."""
    L, D = 11.5, -7.0
    rule = gable(F, -0.35, L + 0.35, D - 0.45, D / 2, 0.45, up(95.35), 0.24, t=0.22)
    for p, q, peak in (((0, 0), (L, 0), None), ((L, 0), (L, D), -D / 2), ((L, D), (0, D), None), ((0, D), (0, 0), -D / 2)):
        sd = wall(F(*p), F(*q), rule, [(max(seen(Side(F(*p), F(*q)), s) for s in (0.3, 3)) + 0.2, 'foot'), (99, 'boards')], over=0.18, peak=peak)
        for s in (0.07, sd.L - 0.07):
            box(sd, s - 0.07, s + 0.07, 0, 0.05, seen(sd, s) - 0.2, rule(*sd.at(s)) - 0.2, 'white', skip='KTB')
        if p == (0, 0):
            z = min(seen(sd, s) for s in (1.2, 4.2)) + 0.05
            face(sd, 1.1, 4.3, z, z + 2.3, 'white', 0.03)
            for k in range(4):
                face(sd, 1.22, 4.18, z + 0.04 + 0.55 * k, z + 0.55 * (k + 1), 'smooth', 0.05)
            door(sd, 5.6, 6.5, seen(sd, 6) + 0.05, 2.0)
            window(sd, 7.8, 9.4, seen(sd, 8.6) + 1.0, seen(sd, 8.6) + 2.0)
            box(sd, 6.9, 7.1, 0, 0.16, seen(sd, 7) + 1.95, seen(sd, 7) + 2.15, 'light', skip='K')


for i, s in enumerate(SECTIONS):
    section(i, *s)
for s in SHEDS:
    shed(*s)
if WHICH == 'D':
    service()
if FLUE:
    c = F(*FLUE)
    s = Side(c - Vector((0.6, 0)), c + Vector((0.6, 0)))
    z = up(SECTIONS[0][5])
    box(s, 0, 1.2, -0.5, 0.5, z - 2.0, z + 1.0, 'brick', skip='B')
    box(s, -0.1, 1.3, -0.6, 0.6, z + 1.0, z + 1.16, 'white', skip='')

finish(f'valley_crest_{WHICH.lower()}', MATS, __file__, high=8.0, floor=0.0)
