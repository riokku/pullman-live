# Pimlico's leasing office and the maintenance building beside it (decision 0350).
#   blender -b --python-exit-code 1 -P pimlico_office.py -- <ground.json> <out.blend> <out.glb> <LEASING or MAINTENANCE>
# Photos (the complex's own listing pictures on Rentable and on WSU's off-campus housing site): one view of the office, from
#   the drive north of it. Two low pavilions turned to each other: pale grey lap boards over a knee-high brown stone base,
#   white corners and wide white-framed windows, grey hipped shingle roofs; between them a lower roof and a steep little
#   gable with dark red edges on dark red posts, which stand on stone piers, a "Leasing Office" board hung in it; a red door
#   in the shade of the passage. Its south side and the whole maintenance building are in no photo.
# Aerial view and lidar: every roof's place, turn, eaves (2.6 m up) and ridge (5.1; 4.2 between the pavilions; 4.5 on the
#   maintenance building, which has a plain two-sided roof and a concrete apron along its south side).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from churchill_office import *
import downs_kit

MATS = {
    'wall': ('siding', rgb(226, 226, 228)), 'white': ('trim', rgb(255, 254, 250)), 'beam': ('trim', rgb(136, 52, 48)),
    'door': ('trim', rgb(128, 46, 44)), 'roof': ('shingle', rgb(138, 142, 148)), 'under': ('trim', rgb(228, 224, 214)),
    'stonework': ('stone', rgb(162, 142, 122)), 'letter': ('trim', rgb(28, 92, 84)), 'stone': ('trim', rgb(206, 202, 194)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)), 'louvre': ('iron', rgb(150, 150, 148)),
}
FLOOR_AT = 73.1


def pavilion(x, z, turn, hu, hv, walls):
    """One hipped pavilion; walls: for each side S, E, N, W the windows (place along it, width) and the doors."""
    F, z = turned(x, z, turn), up(FLOOR_AT)
    hipped(F, -hu, hu, -hv, hv, z + 2.62, 0.5)
    u, v = hu - 0.55, hv - 0.55
    corners = [F(-u, v), F(u, v), F(u, -v), F(-u, -v)]
    for name, a, b in zip('SENW', corners, corners[1:] + corners[:1]):
        sd = Side(a, b)
        plain(sd, [(z + 0.9, 'stonework'), (z + 0.98, 'white'), (z + 2.36, 'wall')])
        for s in (0.08, sd.L - 0.08):
            corner(sd, s, z + 2.36, z + 0.98)
        windows, doors = walls[name]
        for m, w in windows:
            window(sd, sd.L * m, z, w, 1.1, sill=1.12)
        for m in doors:
            door(sd, sd.L * m, max(z, outside(sd, sd.L * m, 0.1)) + 0.02, 0.95, 'door', h=2.0)


def way_through():
    """The roof from one pavilion to the other, and the steep gable over the walk on its four posts."""
    x, zz, z = 975.9, -1332.5, up(FLOOR_AT)
    gabled(turned(x, zz, 0), -4.6, 4.8, 2.7, z + 4.05, 0.5)
    F = turned(x, zz, 90)
    gabled(F, -3.5, 3.3, 2.05, z + 4.35, 0.95, edge='beam')
    eave = z + 2.5
    for e in (-1, 1):
        L = (lambda s, v: F(v, -s)) if e > 0 else (lambda s, v: F(-v, s))
        for s in (-1.5, 1.5):
            g = ground(*L(s, 2.7)) - 0.3
            box(Side(L(s - 0.35, 3.05), L(s + 0.35, 3.05)), 0, 0.7, -0.7, 0, g, z + 0.9, 'stonework', skip='B')
            box(Side(L(s - 0.12, 2.82), L(s + 0.12, 2.82)), 0, 0.24, -0.24, 0, z + 0.9, eave, 'beam', skip='TB')
        sd = Side(L(-1.85, 2.85), L(1.85, 2.85))
        box(sd, 0, sd.L, -0.24, 0, eave - 0.1, eave + 0.16, 'beam')
        box(sd, sd.L / 2 - 0.1, sd.L / 2 + 0.1, -0.2, -0.03, eave + 0.16, z + 4.05, 'beam', skip='TB')
    sd = Side(F(-3.0, -1.15), F(-3.0, 1.15))                     # the board faces the drive
    if sd.n.y < 0:
        sd = Side(sd.b, sd.a)
    box(sd, 0, sd.L, -0.06, 0, eave + 0.02, eave + 0.82, 'white')
    text(sd, sd.L / 2, 0.03, eave + 0.62, 'LEASING', 0.27, 'letter')
    text(sd, sd.L / 2, 0.03, eave + 0.24, 'OFFICE', 0.27, 'letter')


def maintenance():
    """A plain long shed in the office's boards; its garage doors, on the apron's side, are a guess."""
    downs_kit.K = 0.47
    F, z = turned(948.3, -1331.45, 3), up(72.95)
    zr, w, u = z + 4.5, 3.35, 7.5
    ridge_roof(F, -u - 0.45, u + 0.45, zr, -w - 0.5, w + 0.5)
    top = zr - 0.47 * w - 0.3
    for sg in (1, -1):
        L = facing(F, sg)
        sd = Side(L(-u, w), L(u, w))
        plain(sd, [(top, 'wall')])
        if sg > 0:
            for m in (0.24, 0.6):
                face(sd, sd.L * m - 1.6, sd.L * m + 1.6, z, z + 2.3, 'white', 0.02)
                for h in (0.58, 1.16, 1.74):
                    face(sd, sd.L * m - 1.5, sd.L * m + 1.5, z + h - 0.02, z + h + 0.02, 'louvre', 0.03)
            door(sd, sd.L * 0.87, z + 0.02, 0.95)
        else:
            for m in (0.25, 0.75):
                window(sd, sd.L * m, z, 1.3, 1.0, sill=1.15)
    for e in (-1, 1):
        end_wall(F, e, e * u, zr, -w, w)


if __name__ == '__main__':
    if ARGS[3] == 'LEASING':
        place(975.65, -1331.98, 72.96)
        # each end that faces the drive has one wide window; the doors open on the passage
        pavilion(968.37, -1331.02, -41.9, 7.15, 4.88, dict(S=([(0.3, 1.5)], [0.8]), E=([(0.4, 2.6)], []), N=([(0.25, 1.9), (0.75, 1.9)], []), W=([(0.5, 1.9)], [])))
        pavilion(983.57, -1330.05, 48.1, 7.15, 4.88, dict(S=([(0.7, 1.5)], [0.2]), E=([(0.5, 1.9)], []), N=([(0.25, 1.9), (0.75, 1.9)], []), W=([(0.6, 2.6)], [])))
        way_through()
        finish('pimlico_office_leasing', MATS, __file__, high=5.0)
    else:
        place(948.05, -1329.57, 72.55)
        maintenance()
        finish('pimlico_office_maintenance', MATS, __file__, high=5.0)
