# Emerald Downs Apartments, 910 NE Providence Court (decision 0340): the eleven biggest buildings, from one set of parts.
#   blender -b --python-exit-code 1 -P emerald_downs.py -- <ground.json> <out.blend> <out.glb> <letter>
# Photos (the complex's own listing pictures on WSU's off-campus housing site and on Rentable): building P and building M
# square on, one building's back lawn side, a two-storey end wing with its gabled bays, the deck and stone bay above
# Valley Road, and the entrance sign with the tower of a big building behind it. Seen in them:
#   cream lap boards; taupe upright boards on the bays' upper floors and the gables, with a white band under them; navy
#   balcony edges and store-room doors; white railings, corner boards and trim; tan shingles; a big blue letter; on the
#   Valley Road side, eight-sided bays and towers whose lowest floor is rough stone.
# Aerial view and lidar: how many blocks each building has, which ends have towers, ridge and eave heights, the floor the
# hill buries on the uphill side.
# x, z, turn, half length and ridge height of each block, then its wings.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('siding', rgb(232, 224, 202)), 'panel': ('siding', rgb(168, 152, 136)), 'white': ('trim', rgb(246, 244, 238)),
    'beam': ('trim', rgb(44, 56, 92)), 'door': ('trim', rgb(70, 92, 128)), 'letter': ('trim', rgb(38, 92, 176)),
    'roof': ('shingle', rgb(186, 164, 140)), 'under': ('trim', rgb(214, 206, 188)), 'deck': ('wood', rgb(172, 156, 138)),
    'stone': ('trim', rgb(196, 190, 180)), 'stonework': ('stone', rgb(168, 150, 138)), 'louvre': ('iron', rgb(120, 112, 106)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
OCT = dict(bays='eight', low='stonework')
# letter: at=(middle of the outline, seat), blocks [(x, z, turn, half, ridge, south face, north face)], wings [(block, end, kind, ...)]
BUILDINGS = {
    'B': dict(at=(830.03, -919.32, 57.10), blocks=[(818.13, -915.18, -21.05, 9.67, 68.00, OCT, dict(letter='B')), (835.88, -923.14, -21.05, 10.12, 68.93, OCT, {})],
              wings=[(1, 1, 'tower', 6.6, 67.90 - 0.84, 1), (0, -1, 'tower', 6.4, 66.98 - 0.84, 1)]),
}


def build(key):
    b = BUILDINGS[key]
    place(*b['at'])
    frames = []
    for x, z, turn, half, zr, south, north in b['blocks']:
        F = turned(x, z, turn)
        zr = up(zr)
        f0 = zr - K * WALL - 0.33 - 2 * FLOOR - 2.45
        frames.append((F, half, zr, f0))
        block(F, half, zr, f0, south, north)
    for i, e, kind, length, top, *more in b['wings']:
        F, half, zr, f0 = frames[i]
        top = up(top)
        if kind == 'tower':
            turret_wing(F, half, e, length, top, f0 + more[1] if len(more) > 1 else f0 - 0.8, more[0], v0=-0.2)
        elif kind == 'house':
            house_wing(F, half, e, length, top, f0)
        else:
            small_wing(F, half, e, length, top, f0)


if __name__ == '__main__':
    KEY = ARGS[3]
    build(KEY)
    finish('emerald_downs_' + KEY.lower(), MATS, __file__, high=9.0)
