# Builds the four three-storey buildings of Yakama Village, WSU's family housing, south of its terraces, for Pullman Live
# (decision 0346): M, N, P and Q.
#
# From the 2024 lidar survey's own points: each section's gabled roof, the narrow stair bays whose roofs sit lower and
# further back, standing out behind, and the hill, which is a half-storey lower behind than in front. From the aerial
# view: the slatted white decks behind N and P. Colours, boards, windows and doors follow the university housing page's
# photo of building L, in the same complex; no photo of these four was found.
# Estimates: every door and window, and the ends.
#
# usage: python -I yakama_flats.py <ground.json> <out.blend> <out.glb> <M|N|P|Q> <seat>
#   ground.json from node tools/landmark-footprint.mjs "Yakama Village - N" --grid 2 --margin 14 --around --json; the seat is the survey's height
#   at that grid's zero
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/yakama_village_n.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from village_kit import *

WHICH, SEAT = ARGS[3], float(ARGS[4])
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
    'deck': ('trim', rgb(206, 198, 184)),
    'vent': ('iron', rgb(120, 112, 104)),
    'light': ('lamp', rgb(255, 236, 196)),
    'glass': ('glass', rgb(112, 138, 146)),
    'glass_dark': ('glass', rgb(70, 88, 98)),
}
K, OVER, SLAB, STOREY = 0.33, 0.45, 0.24, 2.6
# Place, the frame (fronts at +v), from the ridge to the eaves, whether there are decks behind, and the sections:
# from, to, where the ridge stands, its height; a stair bay's own eaves follow.
ROWS = {
    'M': ((1056.43, 985.53, -156.4), 5.7, False, [
        (-9.6, -4.8, -3.7, 58.35), (-4.8, -2.9, -4.6, 58.0, -9.4, 2.0), (-2.9, 1.6, -3.7, 58.35), (1.6, 5.6, -1.5, 58.33), (5.6, 7.7, -2.5, 58.0, -7.6, 4.2), (7.7, 12.6, -1.5, 58.33)]),
    'N': ((1084.13, 988.08, 158.7), 7.6, True, [
        (-10.1, -5.4, -0.2, 59.36), (-5.4, -3.2, -3.2, 58.95, -9.4, 7.2), (-3.2, 5.5, -0.2, 59.36), (5.5, 7.7, -3.2, 58.95, -9.4, 7.2), (7.7, 12.2, -0.2, 59.36)]),
    'P': ((1109.51, 979.13, 158.4), 7.6, True, [
        (-10.0, -5.4, 0.3, 60.0), (-5.4, -2.5, -2.7, 59.6, -8.9, 7.7), (-2.5, 1.9, 0.3, 60.0), (1.9, 5.9, -1.3, 60.0), (5.9, 8.6, -4.3, 59.6, -10.4, 6.1), (8.6, 12.5, -1.3, 60.0)]),
    'Q': ((1135.69, 964.87, 151.0), 5.6, False, [
        (-7.3, -3.2, 0.8, 60.02), (-3.2, -1.1, -0.1, 59.72, -4.9, 6.2), (-1.1, 3.3, 0.9, 60.02), (3.3, 8.0, 1.4, 60.02), (8.0, 10.0, 0.4, 59.72, -4.3, 6.8), (10.0, 14.4, 1.4, 60.02)]),
}
FRAME, HALF, DECKS, SECTIONS = ROWS[WHICH]
place(*FRAME[:2], SEAT)
F = turned(*FRAME)
EAVE = up(max(s[3] for s in SECTIONS)) - K * HALF
FLOORS = [EAVE - SLAB + OVER * K - 2.5 - STOREY * k for k in (2, 1, 0)]


def stair(front, rear, u0, u1):
    """A stair bay: a door between the floors in front under a small roof, a window over it, and small windows behind."""
    m = front.L / 2
    z = max(seen(front, m) + 0.1, FLOORS[0] + 0.3)
    door(front, m - 0.48, m + 0.48, z, 2.05, out=0.03)
    box(front, m - 0.75, m + 0.75, 0, 0.9, z + 2.35, z + 2.5, 'white', skip='K')
    box(front, m - 0.14, m + 0.14, 0.05, 0.25, z + 2.18, z + 2.35, 'light', skip='KT')
    box(front, m - 0.85, m + 0.85, 0, 1.2, min(seen(front, m, 1.2), z) - 0.4, z, 'foot', skip='KB')
    steps(front, m - 0.7, m + 0.7, z - 0.17, mat='foot', out=1.2)
    panes(front, m, FLOORS[2] + 0.5, 0.9, 1.2)
    for z in FLOORS:
        panes(rear, rear.L / 2, z + 1.1, 0.8, 0.9)


def decks(rear, left, right):
    """The decks behind a section: one on each upper floor between the stair bays, white-slatted, over a patio."""
    a, b, deep = 0.05 if left else 0.3, rear.L - (0.05 if right else 0.3), 1.45
    for z in FLOORS[1:]:
        box(rear, a, b, 0, deep, z - 0.25, z - 0.03, 'deck', skip='K')
        edge = rear.part(a, b, deep)
        bars(edge, 0, edge.L, z, 'white', every=0.24)
    posts = [b - 0.1] + ([a + 0.1] if b - a > 2 else []) + ([(a + b) / 2] if b - a > 6 else [])
    for s in posts:
        box(rear, s - 0.07, s + 0.07, deep - 0.15, deep - 0.01, seen(rear, s, deep) - 0.3, FLOORS[2] + 1.0, 'white', skip='TB')


for i, (u0, u1, vr, hr, *eaves) in enumerate(SECTIONS):
    first, last = i == 0, i == len(SECTIONS) - 1
    v0, v1 = eaves or (vr - HALF, vr + HALF)
    rule = gable(F, u0 - (0.3 if first else 0), u1 + (0.3 if last else 0), v0, vr, v1, up(hr), K, t=SLAB)
    vf, vb = v1 - OVER, v0 + OVER
    edge = not eaves
    front = lap(F(u0, vf), F(u1, vf), rule, SLAB, corners=(first or edge, last or edge))
    rear = lap(F(u1, vb), F(u0, vb), rule, SLAB)
    right = lap(F(u1, vf), F(u1, vb), rule, SLAB, peak=vf - vr, corners=(last, last))
    left = lap(F(u0, vb), F(u0, vf), rule, SLAB, peak=vr - vb, corners=(first, first))
    for sd in ([left] if first else []) + ([right] if last else []):
        for z in FLOORS:
            for s in (sd.L * 0.28, sd.L * 0.72):
                panes(sd, s, z + 0.95, 1.1)
    if eaves:
        stair(front, rear, u0, u1)
        continue
    n = max(1, round(front.L / 2.6))
    for k in range(n):
        s = front.L * (k + 0.5) / n
        for j, z in enumerate(FLOORS):
            low = max(z + 0.95, seen(front, s) + 0.35)   # the lowest windows sit close to the ground in front
            panes(front, s, low, 1.35, z + 2.2 - low)
    n = max(1, round(rear.L / 4.3))
    for k in range(n):
        m = rear.L * (k + 0.5) / n
        for j, z in enumerate(FLOORS):
            if DECKS or j == 0:
                window(rear, m - 1.75, m - 0.05, max(z, seen(rear, m) + 0.08) + 0.05, z + 2.1, trim='white', edge=0.08)
            else:
                panes(rear, m - 0.9, z + 0.95)
            panes(rear, m + 1.15, z + 0.95, 1.2)
    if DECKS:
        decks(rear, not last, not first)
    c = F((u0 + u1) / 2, vr - 2)
    tube(c, 0.07, rule(*c) - 0.1, rule(*c) + 0.4, 'vent', n=5)
    if i == 2:
        face(front, front.L / 2 - 0.3, front.L / 2 + 0.3, FLOORS[1] + 2.35, FLOORS[1] + 3.05, 'plate', 0.04)
        text(front, front.L / 2, 0.055, FLOORS[1] + 2.69, WHICH, 0.4, 'white')

finish(f'yakama_village_{WHICH.lower()}', MATS, __file__, high=8.5, floor=0.0)
