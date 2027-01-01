# Builds the eleven terrace rows of Yakama Village, WSU's family housing off Forest Way, for Pullman Live (decision
# 0344): A to H and J to L, and the low wing at E's end (X), a building of its own on the map.
#
# From the 2024 lidar survey's own points: each section's gabled roof (12.4 metres across, one metre down in three), the
# small steep gables 8.5 metres apart along the front and where each one stands, the closets and decks behind, E's and
# L's low wings, and which rows step. From the university housing page's photo of L: beige lap boards with white trim,
# upper rooms standing out under each small gable with a round louvre, pairs of dark red doors beneath, two-pane
# windows, number plates, and steps with red-brown handrails.
# Estimates: the backs' doors and windows, the end walls, and the flats at the ends of G, H and K, which have no small
# gables and no photo; L's first small gable stands where the map's walk meets the row.
#
# usage: python -I yakama_village.py <ground.json> <out.blend> <out.glb> <A|B|C|D|E|F|G|H|J|K|L|X>
#   ground.json from node tools/landmark-footprint.mjs "Yakama Village - L" --grid 2 --margin 14 --around --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/yakama_village_l.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH = ARGS[3]
MATS = {
    'boards': ('siding', rgb(252, 248, 238)),
    'white': ('trim', rgb(252, 249, 242)),
    'foot': ('stone', rgb(196, 188, 174)),
    'roof': ('shingle', rgb(128, 112, 104)),
    'fascia': ('trim', rgb(214, 206, 192)),
    'fascia2': ('trim', rgb(250, 246, 236)),
    'under': ('trim', rgb(176, 166, 150)),
    'door': ('trim', rgb(112, 46, 48)),
    'plate': ('trim', rgb(92, 40, 44)),
    'rail': ('iron', rgb(128, 66, 54)),
    'deck': ('wood', rgb(176, 156, 130)),
    'pipe': ('trim', rgb(244, 240, 230)),
    'vent': ('iron', rgb(120, 112, 104)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
NE, SW = 228.8, 48.5
# The model's place and seat; the spot and turn of the row's own frame (east along the front, seen from the front); and its sections:
# from, to, where the ridge stands, its height, and the small gables' middles ('flats' for the ends without any, 'low' for a wing).
ROWS = {
    'A': ((997.91, 714, 56.42), (1017.7, 731.5, NE), [(1.0, 18.35, -4.2, 66.64, [5.75, 14.2]), (18.35, 35.4, -2.5, 66.65, [22.75, 31.2]), (35.4, 52.85, -0.8, 66.65, [39.8, 48.3])]),
    'B': ((1010.88, 756.1, 54.69), (1023.5, 762.1, NE), [(-0.45, 25.6, -4.5, 64.64, [4.05, 12.65, 21.15])]),
    'C': ((1020.58, 787.13, 53.20), (1033.2, 793.1, NE), [(-0.75, 25.3, -3.75, 63.27, [3.75, 12.3, 20.85])]),
    'D': ((952.01, 715.11, 51.19), (937.8, 704.4, SW), [(0.5, 35.1, -6.2, 59.41, [5.2, 13.6, 22.1, 30.6])]),
    'E': ((964.51, 749.28, 50.00), (952.9, 740.9, 48.2), [(0.2, 26.3, -5.65, 58.2, [4.85, 13.2, 21.75])]),
    'X': ((974.45, 760.1, 50.00), (952.9, 740.9, 48.2), [(26.3, 34.45, -3.7, 54.43, 'low')]),
    'F': ((980.59, 786.33, 49.35), (970.2, 779.2, 49), [(0, 26, -5.65, 57.58, [4.5, 13.0, 21.5])]),
    'G': ((994.37, 821.63, 48.82), (981.3, 805.4, 66), [(0.5, 26.1, -5.95, 56.93, [5.1, 13.6, 22.2]), (26.1, 35.4, -9.6, 56.59, 'flats')]),
    'H': ((1012.89, 855.93, 48.78), (1000.8, 841.4, 67.3), [(0.3, 9.8, -6.25, 56.57, 'flats'), (9.8, 26.7, -4.8, 56.87, [14.3, 22.8]), (26.7, 36.0, -6.8, 56.87, 'flats')]),
    'J': ((1025.41, 899.44, 49.45), (1014.4, 881.4, 66), [(0.4, 43.4, -6.05, 57.46, [4.9, 13.4, 22.0, 30.4, 38.8])]),
    'K': ((1044.56, 934.83, 49.25), (1036.8, 928.6, 67.9), [(-0.5, 8.7, -6.9, 56.95, 'flats'), (8.7, 17.7, -5.1, 56.95, [13.0])]),
    'L': ((1083.73, 939.68, 50.11), (1063.4, 951.3, -20), [(-1.6, 14.3, -6.0, 57.9, [1.5, 10.4]), (14.3, 32.3, -3.85, 58.58, [18.95, 27.6]), (32.3, 46.4, -4.54, 55.2, 'low')]),
}
SPOT_, FRAME, SECTIONS = ROWS[WHICH]
place(*SPOT_)
F = turned(*FRAME)
K = 0.33
EAVE, OVER = 6.2, 0.45       # from the ridge to the eaves, and from the wall to the eaves
SLAB = 0.24


def house_wall(p, q, rule, peak=None, foot_up=0.25):
    """A boarded wall on its concrete foot, with white corner boards."""
    sd = Side(F(*p), F(*q))
    g = max(seen(sd, s) for s in (0.2, sd.L / 2, sd.L - 0.2)) + foot_up
    wall(F(*p), F(*q), rule, [(g, 'foot'), (99, 'boards')], over=SLAB, peak=peak)
    for s in (0.07, sd.L - 0.07):
        box(sd, s - 0.07, s + 0.07, 0, 0.05, seen(sd, s) + 0.1, rule(*sd.at(s)) - SLAB, 'white', skip='KTB')
    return sd


def two_pane(sd, s, z, wide=1.5, high=1.35):
    window(sd, s - wide / 2, s + wide / 2, z, z + high, trim='white', edge=0.08)


def slider(sd, s, z):
    """A glass patio door."""
    window(sd, s - 0.85, s + 0.85, z + 0.05, z + 2.1, trim='white', edge=0.08)


def stoop(sd, s, z, half):
    """The landing at a door, and its steps and handrails where the ground falls away."""
    g = seen(sd, s, 1.4)
    box(sd, s - half, s + half, 0, 1.15, min(g, z) - 0.5, z, 'foot', skip='KB')
    reach = steps(sd, s - half + 0.3, s + half - 0.3, z - 0.17, mat='foot', out=1.15)
    if reach < 1.7:
        return
    for c in (s - half + 0.34, s + half - 0.34):
        low = ground(*sd.at(c, reach)) + 0.85
        box(sd, c - 0.03, c + 0.03, 1.02, 1.08, z, z + 0.88, 'rail', skip='TB')
        box(sd, c - 0.03, c + 0.03, reach - 0.06, reach, low - 0.9, low, 'rail', skip='TB')
        for a, b in ((-0.03, 0.03), (0.03, -0.03)):
            quad((*sd.at(c + a, 1.02), z + 0.84), (*sd.at(c + a, reach), low - 0.04), (*sd.at(c + a, reach), low + 0.03), (*sd.at(c + a, 1.02), z + 0.91), 'rail') if a < 0 else \
                quad((*sd.at(c + a, reach), low - 0.04), (*sd.at(c + a, 1.02), z + 0.84), (*sd.at(c + a, 1.02), z + 0.91), (*sd.at(c + a, reach), low + 0.03), 'rail')
        quad((*sd.at(c - 0.03, 1.02), z + 0.91), (*sd.at(c - 0.03, reach), low + 0.03), (*sd.at(c + 0.03, reach), low + 0.03), (*sd.at(c + 0.03, 1.02), z + 0.91), 'rail')


def small_gable(c, vr, hr, half, z0, out, lettered=False, k=K, eave=EAVE, drop=0.58):
    """The steep little gable over an upper room that stands out from the front: its roof runs back into the main one."""
    top = up(hr) - drop
    vf = vr + eave - OVER
    v1 = vf + out + 0.25
    w = half + 0.25
    at3 = lambda x, v, z: (*F(c + x, v), z)
    meet = min(up(hr) - k * eave, top)              # the main eaves' height
    for s in (-1, 1):
        ring = [(0, vr + drop / k, top), (s * (top - meet), vr + eave, meet), (s * w, vr + eave, top - w), (s * w, v1, top - w), (0, v1, top)]
        if top - meet > w:                           # the valley ends on the main roof, above its eaves
            ring = [(0, vr + drop / k, top), (s * w, vr + (drop + w) / k, top - w), (s * w, v1, top - w), (0, v1, top)]
        pts = [at3(*p) for p in ring]
        poly(pts if s < 0 else pts[::-1], 'roof')
        low = [at3(s * w, vf, top - w - 0.2), at3(s * w, v1, top - w - 0.2), at3(0, v1, top - 0.2), at3(0, vf, top - 0.2)]
        poly(low[::-1] if s < 0 else low, 'under')
        rake = [at3(s * w, v1, top - w - 0.2), at3(0, v1, top - 0.2), at3(0, v1, top), at3(s * w, v1, top - w)]
        poly(rake if s < 0 else rake[::-1], 'fascia2')
        side = [at3(s * w, vr + eave, top - w - 0.2), at3(s * w, v1, top - w - 0.2), at3(s * w, v1, top - w), at3(s * w, vr + eave, top - w)]
        poly(side if s < 0 else side[::-1], 'fascia2')
    sd = Side(F(c - half, vf + out), F(c + half, vf + out))
    if z0 is None:
        return sd, top
    hw = top - half - 0.2
    poly([(*sd.at(0), z0), (*sd.at(2 * half), z0), (*sd.at(2 * half), hw), (*sd.at(half), top - 0.2), (*sd.at(0), hw)], 'boards')
    for p, q in (((c - half, vf), (c - half, vf + out)), ((c + half, vf + out), (c + half, vf))):
        s = Side(F(*p), F(*q))
        face(s, 0, s.L, z0, hw, 'boards')
    quad(at3(-half, vf, z0), at3(half, vf, z0), at3(half, vf + out, z0), at3(-half, vf + out, z0), 'under')
    box(sd, -0.03, 2 * half + 0.03, -0.02, 0.04, z0, z0 + 0.14, 'white', skip='K')
    for s in (0.06, 2 * half - 0.06):
        box(sd, s - 0.06, s + 0.06, 0, 0.04, z0 + 0.14, hw, 'white', skip='KTB')
    for r, m, o in ((0.36, 'white', 0.03), (0.25, 'under', 0.045)):
        shape(sd, half, o, [(r * math.cos(a * math.pi / 5), top - 1.15 + r * math.sin(a * math.pi / 5)) for a in range(10)], m)
    if lettered:
        face(sd, half - 0.3, half + 0.3, z0 + 0.95, z0 + 1.7, 'plate', 0.04)
        text(sd, half, 0.055, z0 + 1.32, WHICH, 0.42, 'white')
    return sd, top


def row(i, u0, u1, vr, hr, gables):
    """One section: its roof, four walls, and what stands in front and behind."""
    low = gables == 'low'
    eave = 4.85 if low and WHICH == 'L' else EAVE
    first, last = i == 0, i == len(SECTIONS) - 1
    vf, vb = vr + eave - OVER, vr - eave + OVER
    rule = gable(F, u0 - (0.3 if first else 0), u1 + (0.3 if last else 0.02), vr - eave, vr, vr + eave, up(hr), K, t=SLAB)
    front = house_wall((u0, vf), (u1, vf), rule, foot_up=0.12)
    rear = house_wall((u1, vb), (u0, vb), rule, foot_up=0.12)
    right = house_wall((u1, vf), (u1, vb), rule, peak=vf - vr)
    left = house_wall((u0, vb), (u0, vf), rule, peak=vr - vb)
    f1 = up(hr) - K * (eave - OVER) - (2.6 if low else 5.35)
    f2 = f1 + 2.65
    s_ = lambda u: u - u0                         # along the front
    b_ = lambda u: u1 - u                         # along the back
    for s in (0.25, front.L - 0.25):
        pipe(front, s, seen(front, s), rule(*front.at(s)) - SLAB, 'pipe')
    for u in (u0 + 2.4, u1 - 3.2):
        c = F(u, vr - 2.0)
        tube(c, 0.07, rule(*c) - 0.1, rule(*c) + 0.4, 'vent', n=5)
    if low:
        wing(front, rear, u0, u1, vr, hr, f1, eave, s_, b_)
        return
    for sd in ([left] if first else []) + ([right] if last else []):
        two_pane(sd, sd.L * (0.3 if sd is left else 0.7), f2 + 1.0, 1.0, 1.1)
    if gables == 'flats':
        flats(front, rear, u0, u1, f1, f2, s_, b_)
        return
    for j, g in enumerate(gables):
        small_gable(g, vr, hr, 1.45, f2 - 0.12, 0.85, lettered=i == len(SECTIONS) // 2 and j == (len(gables) - 1) // 2)
        c = s_(g)
        for d in (c - 0.6, c + 0.6):
            door(front, d - 0.45, d + 0.45, f1 + 0.03, 2.05, out=0.03)
        for d in (c - 1.38, c + 1.38):
            face(front, d - 0.12, d + 0.12, f1 + 1.25, f1 + 1.8, 'plate', 0.03)
        box(front, c - 0.16, c + 0.16, 0.25, 0.5, f2 - 0.24, f2 - 0.12, 'light', skip='T')
        stoop(front, c, f1, 1.35)
        for u in (g - 3.1, g + 3.1):
            if u - u0 > 0.95 and u1 - u > 0.95:
                two_pane(front, s_(u), f1 + 0.9)
                two_pane(front, s_(u), f2 + 0.9)
    behind(rear, gables, u0, u1, f1, f2, b_)


def behind(rear, gables, u0, u1, f1, f2, b_):
    """The back: a pair of closets behind each small gable with a patio door either side, on a deck where the hill falls away."""
    deck = min(seen(rear, rear.L * k / 6) for k in range(7)) < f1 - 1.5
    if deck:
        box(rear, 0.05, rear.L - 0.05, 0, 1.6, f1 - 0.3, f1 - 0.05, 'deck', skip='K')
    for g in gables:
        c = b_(g)
        base = f1 - 0.05 if deck else seen(rear, c) - 0.4
        box(rear, c - 1.25, c + 1.25, 0, 1.5, base, f1 + 2.15, 'boards', skip='KBT')
        quad((*rear.at(c - 1.35, 1.62), f1 + 2.15), (*rear.at(c + 1.35, 1.62), f1 + 2.15), (*rear.at(c + 1.35), f1 + 2.5), (*rear.at(c - 1.35), f1 + 2.5), 'roof')
        face(rear, c - 1.35, c + 1.35, f1 + 2.0, f1 + 2.15, 'white', 1.62)
        for d, turn in ((c - 2.3, -1), (c + 2.3, 1)):
            if d < 0.95 or d > rear.L - 0.95: continue
            slider(rear, d, f1)
            two_pane(rear, d + turn * 0.3, f2 + 0.9)
            if deck:
                two_pane(rear, d, f1 - 1.75, 1.5, 1.1)
        two_pane(rear, c, f2 + 1.2, 0.9, 0.9)
        if deck:
            for a, b in ((c - 4.2, c - 1.25), (c + 1.25, c + 4.2)):
                a, b = max(a, 0.05), min(b, rear.L - 0.05)
                front = rear.part(a, b, 1.55)
                face(front, 0, front.L, f1 + 0.05, f1 + 0.85, 'boards')
                face(front.flip(), 0, front.L, f1 + 0.05, f1 + 0.85, 'boards', 0.05)
                box(front, 0, front.L, -0.06, 0.04, f1 + 0.85, f1 + 0.95, 'white', skip='BLR')
            for s in (c - 4.1, c, c + 4.1):
                if 0 < s < rear.L:
                    box(rear, s - 0.07, s + 0.07, 1.4, 1.54, seen(rear, s, 1.5) - 0.3, f1 - 0.3, 'white', skip='TB')


def flats(front, rear, u0, u1, f1, f2, s_, b_):
    """The flats at a row's end: one door in front between windows, and two balconies over two patios behind."""
    m = front.L / 2
    door(front, m - 0.45, m + 0.45, f1 + 0.03, 2.05)
    face(front, m + 0.68, m + 0.92, f1 + 1.25, f1 + 1.8, 'plate', 0.03)
    box(front, m - 0.9, m + 0.9, 0, 1.0, f1 + 2.35, f1 + 2.5, 'white', skip='K')
    stoop(front, m, f1, 0.95)
    for s in (m - 2.7, m, m + 2.7):
        two_pane(front, s, f2 + 0.9, 1.5 if s != m else 1.1)
        if s != m:
            two_pane(front, s, f1 + 0.9)
    for s in (1.9, rear.L - 1.9):
        slider(rear, s, f1)
        slider(rear, s, f2)
        a, b = s - 1.5, s + 1.5
        box(rear, a, b, 0, 1.4, f2 - 0.22, f2, 'deck', skip='K')
        for p, q in (((a, 1.4), (b, 1.4)), ((a, 0), (a, 1.4)), ((b, 1.4), (b, 0))):
            sd = Side(rear.at(*p), rear.at(*q))
            rail(sd, 0, sd.L, f2, 1.0, mat='boards', cap='white', gap=0.02)
        for c in (a + 0.07, b - 0.07):
            box(rear, c - 0.07, c + 0.07, 1.24, 1.38, seen(rear, c, 1.3) - 0.3, f2 - 0.22, 'white', skip='TB')
    two_pane(rear, rear.L / 2, f2 + 1.1, 0.9, 0.9)
    two_pane(rear, rear.L / 2, f1 + 1.1, 0.9, 0.9)


def wing(front, rear, u0, u1, vr, hr, f1, eave, s_, b_):
    """A one-storey wing: three windows beside its door."""
    if WHICH == 'L':
        c = 37.85
        small_gable(c, vr, hr, 1.3, None, 1.3, eave=eave, drop=0.2)
        for s in (-1.3, 1.3):
            p = front.at(s_(c + s), 1.2)
            tube(p, 0.09, ground(*p) - 0.2, up(hr) - 1.9, 'white', n=6, top=False)
        sd = Side(F(c - 1.3, vr + eave - OVER + 1.3), F(c + 1.3, vr + eave - OVER + 1.3))
        top = up(hr) - 0.4
        poly([(*sd.at(0), top - 1.3), (*sd.at(2.6), top - 1.3), (*sd.at(1.3), top)], 'boards')
        spots = (33.4, 34.9, 36.35, 40.6, 43.4)
    else:
        c = 29.0
        spots = (27.4, 31.0, 32.9)
    d = s_(c)
    door(front, d - 0.45, d + 0.45, f1 + 0.03, 2.05)
    stoop(front, d, f1, 1.0)
    for u in spots:
        two_pane(front, s_(u), f1 + 0.85, 1.15, 1.3)
        two_pane(rear, b_(u), f1 + 0.95, 1.15, 1.2)


for i, s in enumerate(SECTIONS):
    row(i, *s)
if WHICH == 'L':                                     # the store against the west end
    h = lambda x, y: up(53.15)
    ring = [F(-3.6, -2.4), F(-1.6, -2.4), F(-1.6, -9.8), F(-3.6, -9.8)]
    roof(ring, h, 0.2)
    for p, q in (((-3.5, -2.5), (-1.6, -2.5)), ((-3.5, -9.7), (-3.5, -2.5)), ((-1.6, -9.7), (-3.5, -9.7))):
        house_wall(p, q, h)

finish('yakama_village_' + ('e_wing' if WHICH == 'X' else WHICH.lower()), MATS, __file__, high=7.0, floor=0.0)
