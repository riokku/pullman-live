# Emerald Downs Apartments, 910 NE Providence Court (decisions 0340 and 0348): its eighteen lettered buildings, from one set of parts.
#   blender -b --python-exit-code 1 -P emerald_downs.py -- <ground.json> <out.blend> <out.glb> <letter>
# Photos (the complex's own listing pictures on WSU's off-campus housing site and on Rentable): building P and building M
# square on, one building's back lawn side, a two-storey end wing with its gabled bays, the deck and stone bay above
# Valley Road, and the entrance sign with the tower of a big building behind it. Seen in them:
#   cream lap boards; taupe upright boards on the bays' upper floors and the gables, with a white band under them; navy
#   balcony edges and store-room doors; white railings, corner boards and trim; tan shingles; a big blue letter; on the
#   Valley Road side, eight-sided bays and towers whose lowest floor is rough stone.
#   M's laundry: a low room under a hipped roof against its end, its door set back at the outer corner, five dryer hoods.
# Aerial view and lidar: how many blocks each building has, which ends have towers, ridge and eave heights, the floor the
# hill buries on the uphill side.
# x, z, turn, half length and ridge height of each block, then its wings.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('siding', rgb(252, 246, 228)), 'panel': ('siding', rgb(206, 190, 172)), 'white': ('trim', rgb(255, 254, 250)),
    'beam': ('trim', rgb(54, 68, 110)), 'door': ('trim', rgb(82, 106, 146)), 'letter': ('trim', rgb(40, 100, 190)),
    'roof': ('shingle', rgb(192, 178, 160)), 'under': ('trim', rgb(232, 224, 206)), 'deck': ('wood', rgb(190, 174, 156)),
    'stone': ('trim', rgb(206, 200, 190)), 'stonework': ('stone', rgb(190, 176, 168)), 'louvre': ('iron', rgb(150, 142, 134)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
OCT = dict(bays='eight', low='stonework')
# letter: at=(middle of the outline, seat), blocks [(x, z, turn, half, ridge, south face, north face)], wings [(block, end, kind, ...)],
# laundry (end, where it starts and stops past the block, ridge, its middle line, half width, side its door is on)
# A carport standing near a building goes with its model: (x, z, turn, length).
T20, LET = {}, lambda k: dict(letter=k)
BUILDINGS = {
    'A': dict(at=(783, -902.36, 55.01), blocks=[(781.49, -902.38, -21.19, 10.03, 66.32, OCT, LET('A'))],
              wings=[(0, -1, 'tower', 6.6, 65.28 - 0.84, 1), (0, 1, 'tower', 6.6, 65.28, 1)]),
    'B': dict(carports=[(808.7, -929.9, -20.5, 21.9)],
              at=(830.03, -919.32, 57.10),
              blocks=[(818.13, -915.18, -21.05, 9.67, 68.00, OCT, {}), (835.88, -923.14, -21.05, 10.12, 68.93, OCT, LET('B'))],
              wings=[(1, 1, 'tower', 6.6, 67.90, 1), (0, -1, 'tower', 6.4, 66.98, 1)]),
    'C': dict(carports=[(885.2, -959.6, -20.5, 21.9)],
              at=(884.33, -939.83, 59.44),
              blocks=[(872.49, -936.40, -21.21, 9.66, 70.80, OCT, {}), (890.87, -943.00, -21.21, 10.11, 71.69, OCT, LET('C'))],
              wings=[(1, 1, 'tower', 6.6, 69.82, 1), (0, -1, 'tower', 6.4, 68.94, 1)]),
    'D': dict(carports=[(922.4, -1000.5, -85.5, 16.5)],
              at=(951.47, -985.77, 63.22), blocks=[(949.90, -984.95, -51.19, 10.04, 74.41, OCT, LET('D'))],
              wings=[(0, 1, 'tower', 6.6, 72.55, 1), (0, -1, 'tower', 6.6, 72.53, 1)]),
    'F': dict(at=(878.85, -1005.51, 65.75), blocks=[(877.73, -1005.45, 2.32, 10.08, 76.74, LET('F'), T20)], wings='narrow'),
    'G': dict(at=(847.22, -1006.87, 64.44), blocks=[(846.78, -1006.64, 2.55, 10.06, 76.17, LET('G'), T20)], wings='narrow'),
    'H': dict(at=(814.74, -1006.84, 61.91), blocks=[(815.02, -1006.79, -22.25, 10.08, 73.01, LET('H'), T20)], wings='narrow'),
    'I': dict(carports=[(813.6, -978.1, 48.7, 22.5)],
              at=(835.87, -977.6, 61.45), blocks=[(834.89, -977.12, 48.41, 10.02, 72.25, LET('I'), T20)], wings='narrow'),
    'J': dict(at=(870.93, -981.92, 63.24), blocks=[(869.63, -980.77, -21.17, 10.05, 74.85, LET('J'), T20)], wings='narrow'),
    'K': dict(carports=[(740.9, -940.7, 38, 22.7)],
              at=(777.42, -945.41, 57.91), blocks=[(778.13, -945.52, -21.05, 10.11, 69.49, LET('K'), T20)],
              wings=[(0, 1, 'house', 9.4, 66.94), (0, -1, 'house', 9.4, 66.02)]),
    'Q': dict(carports=[(688.1, -1003.6, -86.6, 22), (709.4, -981, -86.4, 22)],
              at=(666.93, -986.25, 55.68), blocks=[(667.72, -988.21, -87.83, 10.04, 66.70, LET('Q'), OCT)],
              wings=[(0, -1, 'tower', 6.6, 64.74, -1), (0, 1, 'tower', 6.6, 64.74, -1)]),
    # The plain twelves, less deep than the rest, two of them with the laundry against one end.
    'P': dict(at=(678.72, -957.57, 57.37), deep=7.45, blocks=[(682.44, -955.05, 21.84, 10.09, 68.84, T20, LET('P'))], laundry=(-1, 0, 5.9, 62.25, -5.1, 3.75, -1)),
    'M': dict(at=(751.38, -1001.2, 61.77), deep=7.45, blocks=[(751.06, -1000.61, 2.13, 10.06, 72.71, T20, LET('M'))], laundry=(1, 0, 5.9, 66.10, -5.1, 3.75, -1)),
    'O': dict(at=(749.45, -957.75, 57.7), deep=7.45, blocks=[(750.19, -957.19, -22.09, 10.11, 68.39, LET('O'), T20)]),
    'R': dict(at=(661.9, -1021.37, 58.66), deep=7.45, blocks=[(661.47, -1021.09, 2.2, 10.07, 69.59, LET('R'), T20)]),
    'L': dict(at=(777.14, -975.96, 61.29), blocks=[(778.06, -976.03, 49.46, 10.12, 72.71, T20, LET('L'))], wings='narrow'),
    'N': dict(at=(730.35, -973.46, 57.9), blocks=[(730.29, -973.33, -22.28, 10.06, 68.74, LET('N'), T20)], wings='narrow'),
    'E': dict(at=(908.28, -1000.91, 65.62), blocks=[(906.7, -999.93, -55.73, 10.08, 76.84, LET('E'), T20)], wings='narrow', laundry=(-1, 2.9, 7.6, 70.0, -1.6, 4.2, 1)),
}


def build(key):
    b = BUILDINGS[key]
    place(*b['at'])
    look(b.get('deep'))
    frames = []
    for x, z, turn, half, zr, south, north in b['blocks']:
        F = turned(x, z, turn)
        zr = up(zr)
        f0 = zr - K * WALL - 0.33 - 2 * FLOOR - 2.45
        frames.append((F, half, zr, f0))
        block(F, half, zr, f0, south, north)
    if b.get('wings') == 'narrow':
        b['wings'] = [(0, e, 'narrow', 2.9, b['blocks'][0][4] - 1.25) for e in (-1, 1)]
    for i, e, kind, length, top, *more in b.get('wings', ()):
        F, half, zr, f0 = frames[i]
        top = up(top)
        if kind == 'tower':
            turret_wing(F, half, e, length, top, top - K * 5.15 - 0.33 - 2 * FLOOR - 2.45, more[0])
        elif kind == 'house':
            house_wing(F, half, e, length, top, f0)
        else:
            small_wing(F, half, e, length, top, f0)
    if 'laundry' in b:
        e, start, length, top, *more = b['laundry']
        laundry(F, half, e, start, length, up(top), *more)


if __name__ == '__main__':
    KEY = ARGS[3]
    build(KEY)
    for c in BUILDINGS[KEY].get('carports', ()):
        carport(*c)
    finish('emerald_downs_' + KEY.lower(), MATS, __file__, high=9.0)
