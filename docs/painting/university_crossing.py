# Builds University Crossing, the student apartments along North Fairway Road (2023-24), for Pullman Live (decision
# 0341): D, E and F, three buildings of one design and five storeys, and A, the long one with the shops, the leasing
# office and the gym along its ground floor.
#
# From the 2024 lidar survey's own points: each building's outline and true turn (the map's are up to 3 m off), its roof,
# the parapets' steps, the stair towers and the shops' low roofs. From the builder's two photos of the finished buildings:
# grey boards below and white upright boards above, meeting at a red band that steps up a floor towards the middle;
# charcoal bays with a wide window and an air conditioner on each floor between one or two narrow windows; red caps; the
# red stair tower beside the signed white end; the charcoal entry tower with its red strip, small windows, letter and
# number. The low front of A and the sign on D's north end follow
# the leasing agent's drawings: charcoal boards and tall shop windows under a red band.
# The carports and the sunk lane's wall are the survey's too; their posts are an estimate.
# Other estimates: the ends facing north, the notches in the east side, and A's back, lower doors and window count.
#
# usage: python -I university_crossing.py <ground.json> <out.blend> <out.glb> <A|D|E|F>
#   ground.json from node tools/landmark-footprint.mjs "University Crossing Apartments" --at 2109.7,-937.7 --grid 2 --margin 50 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/university_crossing_f.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH = ARGS[3]
MATS = {
    'white': ('trim', rgb(246, 243, 236)),
    'batten': ('trim', rgb(206, 201, 192)),
    'grey': ('siding', rgb(188, 185, 182)),
    'char': ('siding', rgb(112, 108, 106)),
    'red': ('siding', rgb(200, 86, 68)),
    'cap': ('trim', rgb(170, 68, 62)),
    'trim': ('trim', rgb(248, 246, 238)),
    'inner': ('trim', rgb(214, 208, 198)),
    'flat': ('flat_roof', rgb(250, 249, 244)),
    'foot': ('stone', rgb(186, 178, 164)),
    'unit': ('iron', rgb(206, 206, 202)),
    'kit': ('iron', rgb(186, 188, 184)),
    'line': ('iron', rgb(84, 86, 88)),
    'metal': ('iron', rgb(196, 196, 192)),
    'door': ('trim', rgb(150, 52, 48)),
    'steel': ('trim', rgb(120, 116, 112)),
    'shade': ('trim', rgb(74, 134, 190)),
    'navy': ('trim', rgb(48, 60, 84)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(96, 142, 152)),
    'glass_dark': ('glass', rgb(60, 88, 100)),
}
# The model's place and seat, then the spot and turn of the building's own frame, where that frame's corner lies, and the roof.
PLACES = {
    'F': ((2109.69, -937.67, 95.81), (2110.7, -972, 111.42), (-1.3, 0.1), 110.45),
    'E': ((2127.95, -1009.87, 95.267), (2119.5, -1048, 97.25), (4.75, -3.87), 110.45),
    'D': ((2129.88, -1085.69, 92.24), (2112.6, -1120.1, 84.35), (6.6, -3.0), 109.15),
    'A': ((2149.5, -1177.81, 90.57), (2149.5, -1223.4, 118.1), (0, 0), 103.5),
}
SPOT_, TURN, (DX, DY), ROOF_AT = PLACES[WHICH]
place(*SPOT_)
P = turned(*TURN)
F = lambda x, y: P(x + DX, y + DY)       # metres south along the street front, and metres west of it (less than 0: in from the street)
ROOF = up(ROOF_AT)
CAP = 0.5                                # the parapet over the roof


def parapet_run(sd, s0, s1, top, base=None, skin='white'):
    """The red cap of a wall and the parapet's back; a stretch that stands higher than its neighbours (`base`) shows its ends."""
    box(sd, s0, s1, -0.3, 0.09, top - 0.26, top, 'cap', skip='' if base is not None else 'LR')
    f = sd.flip()
    face(f, sd.L - s1, sd.L - s0, ROOF, top - 0.26, 'inner', 0.3)
    if base is not None:
        box(sd, s0, s1, -0.3, 0, base, top - 0.26, skin, skip='FKTB')


def front(p, q, sections, floors, storey=2.75, foot=None, low='grey', cap=True):
    """One straight wall in sections from p to q (outside on the right): (metres, kind, first white floor, extra parapet).
    Kinds: a number of narrow windows, or 'ac' for a charcoal bay with a wide window and an air conditioner on each floor;
    a trailing word names the wall's own colour. Windows under the ground are left out."""
    sd = Side(p, q)
    k = sd.L / sum(s[0] for s in sections)
    s = 0
    for metres, kind, split, extra in sections:
        a, b = s, s + metres * k
        s = b
        part = sd.part(a, b)
        kind, _, own = str(kind).partition(' ')
        top = ROOF + CAP + extra
        upper = 'white' if not own else own
        line = floors[split] - 0.12 if split < len(floors) else top
        if kind == 'ac':
            bands = [(floors[-1] + 2.42, own or 'char'), (99, 'white' if split < len(floors) else low)]
        elif own:
            bands = [(99, own)]
        else:
            bands = [(line, low), (99, upper)] if line < top else [(99, low)]
        wall(part.at(0), part.at(part.L), top - (0.26 if cap else 0), bands, foot=foot)
        if kind != 'ac' and not own and line < top:          # the white boards' battens
            n = round(part.L / 0.8)
            for j in range(1, n):
                face(part, part.L * j / n - 0.03, part.L * j / n + 0.03, line, top - 0.26, 'batten', 0.02)
        if kind != 'ac' and not own and line < top and split > 0:
            box(sd, a, b, 0, 0.07, line - 0.16, line + 0.14, 'cap', skip='KBLR')
        if cap:
            parapet_run(sd, a, b, top, ROOF + CAP - 0.26 if extra else None, own or (upper if split < len(floors) else low))
        m = (a + b) / 2
        if kind == 'ac':
            spots = [(m - 0.95, m + 0.95)]
        elif kind == '2':
            w = b - a
            spots = [(a + w * 0.27 - 0.6, a + w * 0.27 + 0.6), (a + w * 0.73 - 0.6, a + w * 0.73 + 0.6)]
        else:
            spots = [(m - 0.6, m + 0.6)] if kind == '1' else []
        for z in floors:
            for c, d in spots:
                lo, hi = (z + 0.62, z + 2.25) if kind == 'ac' else (z + 0.85, z + 2.25)
                if lo < seen(sd, (c + d) / 2) + 0.25:
                    continue
                window(sd, c, d, lo, hi, trim='trim', edge=0.09)
                if kind == 'ac':
                    box(sd, m - 0.45, m + 0.45, 0, 0.2, lo - 0.55, lo - 0.12, 'unit', skip='KB')
    return sd


def roof_over(ring, z, mat='flat'):
    spread(anticlockwise([F(*p) for p in ring]), z, mat)


def vents(spots):
    """Fans and pipes on the flat roof."""
    for x, y, w, h in spots:
        s = Side(F(x, y), F(x + 1, y))
        box(s, 0, w, -w * 0.8, 0, ROOF, ROOF + h, 'kit', skip='B')


def slab():
    """D, E and F: five storeys, 66 metres long."""
    L = 65.75
    fl = [ROOF - 13.95 + 2.77 * k for k in range(5)]
    A = 1.15
    go = lambda p, q, *s, **k: front(F(*p), F(*q), s, fl, **k)
    # the street side, from the north
    go((0, 0), (31, 0), (3.6, 1, 2, 0), (3.7, 'ac', 2, 0), (3.2, 1, 3, 0), (3.6, 1, 3, A), (3.2, 'ac', 3, A), (6.4, 2, 4, 0), (3.2, 'ac', 4, 0), (4.1, '0 char', 9, 2.2))
    go((31, 0), (31, -2.3), (2.3, '0 char', 9, 2.2))
    go((31, -2.3), (34.3, -2.3), (3.3, '1 char', 9, 0))
    go((34.3, -2.3), (34.3, 0), (2.3, 0, 9, 2.2))
    go((34.3, 0), (L, 0), (4.7, 1, 9, 2.2), (3.2, 'ac', 4, 0), (6.2, 2, 4, 0), (3.2, 'ac', 3, A), (3.6, 1, 3, A), (3.2, 1, 3, 0), (3.7, 'ac', 2, 0), (3.6, 1, 2, 0))
    # the south end: the white wall for the sign, and the red stair tower
    end = go((L, 0), (L, -8.6), (8.6, 0, 2, 0))
    go((L, -8.6), (L + 0.95, -8.6), (0.95, '0 red', 9, 0.95))
    red = go((L + 0.95, -8.6), (L + 0.95, -14.3), (5.7, '0 red', 9, 0.95))
    go((L + 0.95, -14.3), (63, -14.3), (3.7, '0 red', 9, 0.95))
    go((63, -14.3), (63, -17.8), (3.5, 0, 2, 0))
    # the lot side, from the south
    go((63, -17.8), (51.6, -17.8), (3.6, 1, 2, 0), (3.6, 'ac', 2, 0), (4.2, 1, 3, A))
    go((51.6, -17.8), (51.6, -16), (1.8, 0, 3, A))
    go((51.6, -16), (47.6, -16), (4, 1, 9, A))
    go((47.6, -16), (47.6, -17.8), (1.8, 0, 4, A))
    go((47.6, -17.8), (37, -17.8), (3.7, 1, 4, A), (3.5, 'ac', 4, 0), (3.4, 1, 9, A))
    go((37, -17.8), (37, -16.6), (1.2, 0, 9, A))
    go((28.8, -16.6), (28.8, -17.8), (1.2, 0, 9, A))
    go((28.8, -17.8), (17.7, -17.8), (3.6, 1, 9, A), (3.6, 'ac', 4, 0), (3.9, 1, 4, A))
    go((17.7, -17.8), (17.7, -16), (1.8, 0, 4, A))
    go((17.7, -16), (13.8, -16), (3.9, 1, 9, A))
    go((13.8, -16), (13.8, -17.8), (1.8, 0, 3, A))
    go((13.8, -17.8), (2.4, -17.8), (4.2, 1, 3, A), (3.6, 'ac', 2, 0), (3.6, 1, 2, 0))
    go((2.4, -17.8), (2.4, -14.2), (3.6, 0, 2, 0))
    # the north end
    go((2.4, -14.2), (-1, -14.2), (3.4, '0 red', 9, 0.95))
    go((-1, -14.2), (-1, -8.3), (5.9, '0 red', 9, 0.95))
    go((-1, -8.3), (0, -8.3), (1, '0 red', 9, 0.95))
    north = go((0, -8.3), (0, 0), (8.3, 0, 2, 0))
    roof_over([(0, 0), (31, 0), (31, -2.3), (34.3, -2.3), (34.3, 0), (L, 0), (L, -8.6), (L + 0.95, -8.6), (L + 0.95, -14.3), (63, -14.3), (63, -17.8), (51.6, -17.8),
               (51.6, -16), (47.6, -16), (47.6, -17.8), (37, -17.8), (37, -16.6), (28.8, -16.6), (28.8, -17.8), (17.7, -17.8), (17.7, -16), (13.8, -16), (13.8, -17.8),
               (2.4, -17.8), (2.4, -14.2), (-1, -14.2), (-1, -8.3), (0, -8.3)], ROOF)
    entry(28.8, 37, -16.6, -10, ROOF + 3.75, fl)
    # the red tower's door, and the wall that holds back the higher ground beside it
    z = seen(red, 0.95) + 0.06
    door(red, 0.45, 1.4, z, 2.1)
    box(red, 1.75, red.L + 0.5, 0, 0.45, z - 0.8, max(seen(red, red.L) + 0.5, z + 2.6), 'foot', skip='B')
    signed = {'F': end, 'D': north}.get(WHICH)      # the two ends people drive up to
    if signed:
        for z, words, w in ((ROOF - 1.35, 'UNIVERSITY', 6.6), (ROOF - 2.5, 'CROSSING', 5.4)):
            text(signed, signed.L / 2 - (6.6 - w) / 2, 0.06, z, words, 0.82, 'navy', width=w)
    vents([(9, -9, 0.9, 0.7), (21, -8, 0.7, 0.6), (31, -7.2, 2.2, 1.1), (46, -9, 0.9, 0.7), (57, -8, 0.7, 0.6)])


def entry(x0, x1, y0, y1, top, fl):
    """The charcoal entry tower: a red strip with small windows, the building's letter, and the way in under a red beam."""
    sd = Side(F(x1, y0), F(x0, y0))
    wall(F(x1, y0), F(x0, y0), top - 0.3, [(99, 'char')])
    for p, q in (((x1, y1), (x1, y0)), ((x0, y0), (x0, y1)), ((x0, y1), (x1, y1))):
        wall(F(*p), F(*q), top - 0.3, [(99, 'char')], foot=ROOF - 0.05)
    ring = [F(x1, y0), F(x0, y0), F(x0, y1), F(x1, y1)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        s = Side(p, q)
        box(s, 0, s.L, -0.3, 0.09, top - 0.3, top, 'cap', skip='')
        face(s.flip(), 0, s.L, top - 1.0, top - 0.3, 'inner', 0.3)
    spread(anticlockwise(ring), top - 1.0, 'flat')
    m = sd.L / 2
    g = max(seen(sd, m), min(fl)) + 0.05
    face(sd, m - 1.05, m + 1.05, g, top - 0.9, 'red', 0.05)
    for z in fl[1:] + [fl[-1] + 2.77]:
        if z < g + 1.0: continue
        window(sd, m - 0.36, m + 0.36, z + 0.95, z + 1.75, bars=(), trim='trim', edge=0.07, out=0.07)
    for z in fl:
        if z + 0.85 < g + 0.4: continue
        for c in (m - 2.4, m + 2.4):
            window(sd, c - 0.6, c + 0.6, z + 0.85, z + 2.25, trim='trim', edge=0.09)
    door(sd, m - 0.85, m + 0.85, g, 2.2, mat='steel', trim='trim', out=0.07, glass=0.3)
    box(sd, m - 1.3, m + 1.3, 0, 1.3, g + 2.6, g + 2.9, 'cap', skip='K')
    box(sd, m - 0.2, m + 0.2, 0.4, 0.8, g + 2.5, g + 2.6, 'light', skip='T')
    box(sd, m - 1.6, m + 1.6, 0, 1.6, g - 0.9, g, 'foot', skip='KB')
    text(sd, m, 0.09, fl[2] + 2.98, WHICH, 0.72, 'trim')
    if WHICH == 'F':
        text(sd, m, 0.09, fl[2] + 2.2, '2255', 0.4, 'trim')


def shops():
    """A: a floor of shops with three floors of flats over it, a wing across its south end, and the low roof behind."""
    fl = [ROOF - 8.4 + 2.8 * k for k in range(3)]
    ledge = up(95.05)
    A = 0.9
    go = lambda p, q, *s, **k: front(F(*p), F(*q), s, fl, **{'foot': ledge - 0.1, **k})
    N, S, W, E = -1.4, 93.7, -1.0, -19.1
    bay = [(3.6, 1, 1, 0), (3.5, 'ac red', 1, 0), (6.4, 2, 1, A), (3.4, 'ac', 1, 0), (3.6, 1, 2, 0)]
    # over the shops, from the north; the wall steps back twice beside the tower
    go((N, W), (52, W), *bay, (6.0, 2, 2, A), (3.4, 'ac', 2, 0), (6.0, 2, 1, 0), (3.5, 'ac red', 1, 0), (6.2, 2, 1, A), (3.6, 1, 2, 0))
    go((52, W), (52, -2.6), (1.6, 0, 2, 0))
    go((52, -2.6), (55.2, -2.6), (3.2, 1, 2, 0))
    go((55.2, -2.6), (55.2, W), (1.6, 0, 1, 0))
    go((55.2, W), (58, W), (2.8, 1, 1, 0))
    t = go((58, W), (74, W), (4.6, '1 char', 9, 2.7), (2.2, '0 char', 9, 2.7), (2.4, '0 char', 9, 2.9), (2.2, '0 char', 9, 2.7), (4.6, '1 char', 9, 2.7))
    face(t, 6.7, 9.3, ledge + 0.2, ROOF + 2.4, 'red', 0.05)
    for z in fl:
        for c in (7.35, 8.65):
            window(t, c - 0.36, c + 0.36, z + 0.85, z + 2.2, bars=(), trim='trim', edge=0.07, out=0.07)
    go((74, W), (79.3, W), (5.3, 1, 1, 0))
    go((79.3, W), (79.3, -2.6), (1.6, 0, 1, 0))
    go((79.3, -2.6), (82.2, -2.6), (2.9, 0, 1, 0))
    go((82.2, -2.6), (82.2, W), (1.6, 0, 2, 0))
    go((82.2, W), (S, W), (3.8, 1, 2, A), (3.6, 'ac red', 2, 0), (4.1, 1, 2, A))
    # the south end over the square
    end = go((S, W), (S, -9), (8, 0, 1, 0))
    red = go((S, -9), (S, -15.5), (6.5, '0 red', 9, 2.75))
    for z in fl:
        for c in (2.0, 4.5):
            window(red, c - 0.6, c + 0.6, z + 0.85, z + 2.25, trim='trim', edge=0.09)
    go((S, -15.5), (S, -37.5), (3.6, 1, 2, 0), (3.5, 'ac', 2, 0), (6.4, 2, 1, A), (3.5, 'ac', 1, 0), (5.0, 1, 1, 0), foot=None, low='grey')
    go((S, -37.5), (89.5, -37.5), (4.2, 0, 1, 0), foot=None)
    go((89.5, -37.5), (89.5, -41), (3.5, '0 red', 9, 0.6), foot=None)
    go((89.5, -41), (83, -41), (6.5, '0 red', 9, 0.6), foot=None)
    go((83, -41), (83, -37.5), (3.5, '0 red', 9, 0.6), foot=None)
    go((83, -37.5), (75.6, -37.5), (4, 1, 1, 0), (3.4, 'ac', 1, 0), foot=None)
    go((75.6, -37.5), (75.6, -20.5), (3.6, 1, 1, 0), (3.5, 'ac', 1, 0), (6.4, 2, 2, A), (3.5, 'ac', 2, 0))
    go((75.6, -20.5), (77.6, -18.8), (2.6, '0 char', 9, A))
    go((77.6, -18.8), (74.8, -16), (4, '1 char', 9, A))
    go((74.8, -16), (72.5, -16), (2.3, '0 char', 9, A))
    go((72.5, -16), (72.5, E), (3.1, '0', 9, 0))
    # the back, from the south
    go((72.5, E), (39.8, E), (3.6, 1, 2, 0), (3.4, 'ac', 2, 0), (6.2, 2, 1, A), (3.4, 'ac', 1, 0), (6.2, 2, 2, 0), (3.4, 'ac', 2, A), (6.2, 2, 1, 0))
    go((39.8, E), (N, E), (3.4, 'ac', 1, 0), (6.2, 2, 2, A), (3.4, 'ac', 2, 0), (6.2, 2, 1, 0), (3.4, 'ac', 1, A), (6.2, 2, 2, 0), (3.4, 'ac', 2, 0), (6.2, 2, 1, A), (3.4, 'ac', 1, 0))
    go((N, E), (N, -15), (4.1, 0, 1, 0))
    go((N, -15), (-4.9, -15), (3.5, '0 red', 9, 0.6), foot=None)
    go((-4.9, -15), (-4.9, -8.6), (6.4, '0 red', 9, 0.6), foot=None)
    go((-4.9, -8.6), (N, -8.6), (3.5, '0 red', 9, 0.6), foot=None)
    go((N, -8.6), (N, W), (7.6, 0, 1, 0))
    ring = [(N, W), (52, W), (52, -2.6), (55.2, -2.6), (55.2, W), (79.3, W), (79.3, -2.6), (82.2, -2.6), (82.2, W), (S, W), (S, -37.5), (89.5, -37.5), (89.5, -41), (83, -41), (83, -37.5),
            (75.6, -37.5), (75.6, -20.5), (77.6, -18.8), (74.8, -16), (72.5, -16), (72.5, E), (N, E), (N, -15), (-4.9, -15), (-4.9, -8.6), (N, -8.6)]
    roof_over(ring, ROOF)
    # the red tower's sides and back, over the roof
    for p, q in (((S, -15.5), (89.5, -15.5)), ((89.5, -15.5), (89.5, -9)), ((89.5, -9), (S, -9))):
        wall(F(*p), F(*q), ROOF + CAP + 2.75 - 0.26, [(99, 'red')], foot=ROOF - 0.05)
        s = Side(F(*p), F(*q))
        box(s, 0, s.L, -0.3, 0.09, ROOF + CAP + 2.49, ROOF + CAP + 2.75, 'cap')
    roof_over([(S - 0.1, -9.1), (S - 0.1, -15.4), (89.6, -15.4), (89.6, -9.1)], ROOF + 2.6)
    storefront(ledge, N, S)
    back(ledge)
    text(end, end.L / 2, 0.06, ROOF - 0.75, 'UNIVERSITY', 0.78, 'navy', width=6.4)
    text(end, end.L / 2 - 0.55, 0.06, ROOF - 1.85, 'CROSSING', 0.78, 'navy', width=5.3)
    vents([(12, -9, 0.9, 0.7), (30, -10, 0.9, 0.7), (47, -8, 0.7, 0.6), (66, -10, 0.9, 0.8), (83, -16.5, 1.2, 0.9), (84, -28, 0.9, 0.7)])


def storefront(ledge, N, S):
    """The shops' charcoal front, 2 m out from the flats: tall windows with doors among them, and the red band over all."""
    Y = 1.0
    runs = (((N, Y), (S + 0.6, Y), 17), ((S + 0.6, Y), (S + 0.6, -15.5), 3))
    band = lambda sd: box(sd, 0, sd.L, 0, 0.12, ledge - 0.35, ledge + 0.1, 'cap', skip='KLR')
    for p, q, n in runs:
        sd = Side(F(*p), F(*q))
        w = sd.L / n
        bays = [(w * k + 0.7, w * (k + 1) - 0.7) for k in range(n)]
        g = [max(seen(sd, (a + b) / 2), up(90.5)) + 0.08 for a, b in bays]
        wall(F(*p), F(*q), ledge + 0.1, [(99, 'char')])
        for k, ((a, b), z) in enumerate(zip(bays, g)):
            face(sd, a - 0.1, b + 0.1, z, z + 3.0, 'metal', 0.03)
            m = 4
            for j in range(m):
                c, d = a + (b - a) * j / m, a + (b - a) * (j + 1) / m
                way_in = k % 2 == 0 and j == m - 1
                if not way_in:
                    face(sd, c + 0.06, d - 0.06, z + 0.12, z + 0.7, 'glass_dark', 0.05)
                face(sd, c + 0.06, d - 0.06, z + (0.1 if way_in else 0.8), z + 2.15, 'glass', 0.05)
                face(sd, c + 0.06, d - 0.06, z + 2.25, z + 2.9, 'glass' if (k + j) % 3 else 'glass_dark', 0.05)
        band(sd)
        for k in range(0, n + 1, 2):
            s = min(max(w * k, 0.12), sd.L - 0.12)
            box(sd, s - 0.09, s + 0.09, 0, 0.14, ledge - 1.0, ledge - 0.7, 'light', skip='K')
    west = Side(F(N, Y), F(S + 0.6, Y))
    w = west.L / 17
    text(west, w * 16.5, 0.06, ledge - 0.85, 'LEASING', 0.5, 'trim')
    text(west, w * 13.5, 0.06, ledge - 0.85, 'UC CAFE', 0.42, 'trim')
    south = Side(F(S + 0.6, Y), F(S + 0.6, -15.5))
    text(south, 4.6, 0.06, ledge - 0.8, 'COURTYARD', 0.42, 'trim')
    roof_over([(N, Y), (S + 0.6, Y), (S + 0.6, -15.5), (S - 0.2, -15.5), (S - 0.2, -1.2), (N, -1.2)], ledge + 0.06)
    for p, q in (((S + 0.6, -15.5), (S, -15.5)), ((N, -1.0), (N, Y))):
        sd = Side(F(*p), F(*q))
        wall(F(*p), F(*q), ledge + 0.1, [(99, 'char')])
    for p, q in (((82.2, -2.6), (79.3, -2.6)), ((55.2, -2.6), (52, -2.6))):
        roof_over([p, q, (q[0], -0.9), (p[0], -0.9)], ledge + 0.05)


def back(ledge):
    """The ground floor's other walls: the north end, the sunk lane behind, and the low wing under its flat roof."""
    N, E = -1.4, -19.1
    top = ledge + 0.1
    for p, q in (((N, -8.6), (N, -1.0)), ((N, E), (N, -15))):
        wall(F(*p), F(*q), top, [(99, 'grey')])
    lane = Side(F(39.8, E), F(N, E))
    wall(lane.at(0), lane.at(lane.L), top, [(99, 'grey')])
    for s in (6, 16, 26, 36):
        z = seen(lane, s) + 0.06
        door(lane, s - 0.5, s + 0.5, z, 2.1, mat='steel', trim='trim')
        window(lane, s + 1.6, s + 4.6, z + 1.2, z + 2.8, bars=(0.33, 0.67), trim='trim')
        box(lane, s - 0.12, s + 0.12, 0, 0.2, z + 2.5, z + 2.66, 'light', skip='K')
    low = up(95.7)
    ring = [(39.8, -37.9), (39.8, E), (75.6, E), (75.6, -37.9)]
    for p, q in ((ring[0], ring[1]), (ring[3], ring[0])):
        sd = Side(F(*p), F(*q))
        wall(F(*p), F(*q), low - 0.22, [(99, 'char')])
        box(sd, 0, sd.L, -0.3, 0.09, low - 0.22, low, 'cap', skip='')
        face(sd.flip(), 0, sd.L, up(95.2), low - 0.22, 'inner', 0.3)
    side = Side(F(39.8, -37.9), F(39.8, E))
    z = seen(side, 12) + 0.06
    roll_door(side, 9.4, 14.6, z, z + 3.0, mat='metal', wall_mat='char', depth=-0.03)
    roof_over(ring, up(95.2))


# The carports in the lot, as the survey found their roofs: a corner, the turn, length, width and height.
CARPORTS = {
    'A': [(2187.46, -1199.38, 117.75, 22.0, 96.03), (2189.66, -1176.52, 118, 43.4, 97.48), (2200.16, -1196.04, 118.25, 11.2, 95.77)],
    'D': [(2157.7, -1088.81, 84.25, 22.0, 100.56)],
    'F': [(2152.05, -971.37, 111.5, 32.8, 101.79)],
}


def carport(x, z, turn, length, top, wide=5.8):
    """A long pale roof on two rows of posts."""
    c = turned(x, z, turn)
    top = up(top)
    ring = [c(0, 0), c(0, wide), c(length, wide), c(length, 0)]
    for p, q in zip(ring, ring[1:] + ring[:1]):
        s = Side(p, q)
        face(s, 0, s.L, top - 0.35, top, 'metal')
    spread(anticlockwise(ring), top, 'metal')
    quad(*[Vector((*p, top - 0.35)) for p in reversed(anticlockwise(ring))], 'kit')
    n = max(2, round(length / 5.5))
    for k in range(n + 1):
        for d in (1.0, wide - 1.0):
            s = Side(c(0.4 + (length - 0.8) * k / n - 0.08, d), c(0.4 + (length - 0.8) * k / n + 0.08, d))
            box(s, 0, s.L, -0.08, 0.08, ground(*s.at(0)) - 0.2, top - 0.35, 'line', skip='TB')


def grounds():
    """Beside A: the wall that holds the bank back from the sunk lane, and the blue shade over the square."""
    sd = Side(at(2158.6, -1175.6), at(2178.8, -1218.6))
    n = 9
    for k in range(n):
        a, b = sd.L * k / n, sd.L * (k + 1) / n
        top = max(ground(*sd.at(s, o)) for s in (a, b) for o in (-1.5, 1.5)) + 0.35
        box(sd, a, b, -0.2, 0.2, min(ground(*sd.at(s, o)) for s in (a, b) for o in (-1, 1)) - 0.6, top, 'foot', skip='B')
    spots = [at(2098.2, -1138.2), at(2096.3, -1134.2), at(2099, -1131.6), at(2101.2, -1135.8)]
    z = [ground(*p) + h for p, h in zip(spots, (3.0, 3.4, 3.0, 3.4))]
    sail = [Vector((*p, h)) for p, h in zip(spots, z)]
    poly(sail, 'shade')
    poly(sail[::-1], 'shade')
    for p, h in zip(spots, z):
        tube(p, 0.07, ground(*p) - 0.2, h + 0.1, 'line', n=6)


(shops if WHICH == 'A' else slab)()
for c in CARPORTS.get(WHICH, []):
    carport(*c)
if WHICH == 'A':
    grounds()
finish(f'university_crossing_{WHICH.lower()}', MATS, __file__, high=12.0, floor=0.0)
