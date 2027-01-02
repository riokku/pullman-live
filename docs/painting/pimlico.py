# Pimlico Apartments, 1455 NE Brandi Way (decisions 0348 and 0350): its thirty apartment buildings, from one set of parts.
#   blender -b --python-exit-code 1 -P pimlico.py -- <ground.json> <out.blend> <out.glb> <letter>
# Photos (the complex's own listing pictures on WSU's off-campus housing site and on Rentable): buildings K and L from their
# lot, M from its corner, N across the lot, DD close up, a red row and a teal building from the grass behind them. Seen in them:
#   light grey lap boards, a darker ground floor on the ends (with a white band over it on the red ones); grey shingles;
#   white trim and railings; bare concrete foundations where the hill falls away, the lowest balconies railed above them;
#   single letters: teal shingled bays, green balcony edges; double letters: red shingled bays, red edges; grey upright
#   boards on the bays' ground floor and a pale upright-boarded middle gable; the blocks with a narrow end have flat bays,
#   the plain ones eight-sided bays. L: wide bays of red upright boards with two windows a floor, a red middle gable and
#   green edges. The letter stands on a pier beside the passage: left of it on K, L and DD, right of it on M and N.
# Aerial view and lidar: each building's place, turn, length, ridge and eave heights and narrow ends; red bays on J and JJ.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *
import downs_kit

MATS = {
    'wall': ('siding', rgb(188, 186, 182)), 'top': ('siding', rgb(222, 222, 222)), 'panel': ('siding', rgb(100, 148, 142)),
    'panel2': ('siding', rgb(206, 205, 202)), 'panel3': ('siding', rgb(232, 231, 228)), 'white': ('trim', rgb(255, 254, 250)),
    'beam': ('trim', rgb(82, 124, 114)), 'door': ('trim', rgb(88, 118, 110)), 'letter': ('trim', rgb(150, 36, 44)),
    'roof': ('shingle', rgb(146, 148, 148)), 'under': ('trim', rgb(228, 226, 220)), 'deck': ('wood', rgb(178, 164, 148)),
    'stone': ('trim', rgb(206, 202, 194)), 'concrete': ('trim', rgb(204, 200, 190)), 'louvre': ('iron', rgb(150, 150, 148)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
RED, RED_EDGE = ('siding', rgb(198, 100, 94)), ('trim', rgb(176, 86, 80))


def one(at, x, z, turn, half, zr, kind, side, on='pier', red=False, letter=True, **more):
    """A building: its block, which kind it is (flat bays and narrow ends, eight-sided bays, or long with wide flat bays),
    and the side and pier its letter is on. `at` is the middle of its outline and its seat."""
    return dict(at=at, block=(x, z, turn, half, zr), kind=kind, side=side, on=on, red=red, letter=letter, **more)


BUILDINGS = {
    'G': one((859.14, -1168.64, 73.16), 858.01, -1168.63, 2.02, 10.1, 84.49, 'flat', -1, 'right pier', carports=[(860.9, -1197.4, 2, 11.3)]),
    'H': one((828.17, -1170.62, 71.42), 826.28, -1170.37, 4.58, 10.06, 82.60, 'flat', -1, 'right pier', carports=[(829.3, -1198.7, 2, 22)]),
    'K': one((686.96, -1197.68, 60.8), 687.21, -1197.76, -88.58, 10.03, 72.61, 'flat', 1),
    'N': one((811.09, -1226.94, 65.86), 811.21, -1226.39, 0.53, 10.05, 77.18, 'flat', -1, 'right pier', carports=[(809.4, -1254.9, 0.5, 11.3)]),
    'O': one((842.24, -1225.78, 66.88), 842.22, -1225.08, 0.52, 10.03, 78.11, 'flat', -1, 'right pier', carports=[(844.1, -1254.7, 0.5, 11.3)]),
    'B': one((903.03, -1294.71, 74.39), 901.61, -1294.21, -75.55, 10.07, 85.39, 'flat', 1, carports=[(929.2, -1283.7, -75.8, 21)]),
    'F': one((889.6, -1167.48, 74.39), 886.0, -1167.35, 1.15, 10.05, 85.41, 'eight', -1, 'right pier'),
    'F2': one((910.25, -1182.37, 75.37), 909.56, -1182.58, -17.33, 10.06, 86.48, 'eight', -1, letter=False),
    'M': one((779.3, -1218.15, 62.87), 778.56, -1217.92, 1.43, 10.02, 74.22, 'eight', -1, 'right pier'),
    'I': one((783.2, -1188.12, 67.18), 781.57, -1188.04, 4.14, 10.09, 78.27, 'eight', 1),
    'C': one((895.95, -1267.99, 74.87), 894.70, -1267.25, -76.98, 10.04, 85.91, 'eight', 1, carports=[(885.8, -1250.4, 1, 15.2)]),
    'D': one((884.77, -1222.14, 75.26), 883.87, -1222.08, -89.73, 10.06, 86.30, 'eight', 1, carports=[(901.9, -1230.5, -78, 11.3), (916.6, -1239.9, -84, 11)]),
    'L': one((706.58, -1228.59, 60.73), 704.83, -1227.35, -35.27, 13.07, 71.98, 'long', 1, red=True, green=True, carports=[(736.8, -1240.9, -24.5, 14.8), (740.9, -1233.8, -25, 22.6)]),
    'J': one((738.27, -1195.28, 61.5), 736.56, -1196.03, -38.52, 13.09, 72.51, 'long', -1, red=True, green=True, carports=[(748.9, -1222.2, -28, 21.8)]),
    'JJ': one((747.1, -1274.98, 60.55), 746.69, -1275.04, -28.04, 13.03, 73.50, 'long', 1, red=True, carports=[(751.8, -1248.9, -26, 15.2), (762.1, -1245.8, -26.5, 21.6)]),
    'LL': one((711.26, -1271.83, 55.54), 711.48, -1271.16, -87.37, 13.01, 66.64, 'long', -1, red=True),
    'OO': one((670.68, -1270.43, 54.09), 670.15, -1269.78, -86.88, 9.96, 66.32, 'flat', 1, red=True),
    'CC': one((860.87, -1272.46, 67.21), 860.55, -1272.44, -74.08, 9.96, 78.36, 'flat', -1, red=True),
    'NN': one((671.15, -1298.17, 53.12), 670.28, -1297.70, -87.99, 10.04, 65.61, 'eight', 1, red=True),
    'FF': one((819.45, -1289.78, 65.9), 818.91, -1289.16, -85.96, 10.04, 78.05, 'eight', 1, red=True, carports=[(811.1, -1261.0, 0.5, 19.7), (835.2, -1294.2, -77, 11.7)]),
    'GG': one((794.06, -1294.05, 62.29), 794.20, -1293.76, 82.73, 10.04, 73.55, 'eight', 1, red=True, carports=[(798.8, -1273.5, 0.5, 27)]),
    'A': one((911.21, -1321.14, 73.51), 909.44, -1321.47, -74.9, 10.04, 84.66, 'eight', 1, carports=[(937.0, -1307.0, -76, 22.5)]),
    'AA': one((879.12, -1332.81, 65.8), 877.81, -1332.58, -69.92, 9.97, 76.93, 'flat', -1, red=True),
    'BB': one((868.89, -1302.94, 66.6), 868.59, -1302.59, -74.55, 9.98, 77.71, 'flat', -1, red=True),
    'DD': one((831.59, -1339.9, 63.58), 831.67, -1339.31, -8.86, 10.03, 76.06, 'eight', 1, red=True, carports=[(849.0, -1344.2, -77, 11.8)]),
    'EE': one((826.15, -1314.12, 65.07), 826.27, -1313.77, -85.25, 10.02, 77.15, 'eight', 1, red=True, carports=[(842.5, -1317.3, -76, 11.5)]),
    'HH': one((797.61, -1318.36, 61.83), 797.68, -1317.91, -7.72, 10.01, 73.19, 'flat', -1, 'right pier', red=True, carports=[(781.9, -1342.0, -7.5, 20.3), (803.6, -1344.5, -7.5, 20.3), (809.9, -1332.8, -7.5, 11.5)]),
    'II': one((750.03, -1311.96, 59.65), 749.97, -1311.45, -7.73, 10.02, 71.86, 'eight', 1, red=True, carports=[(746.8, -1337.4, -7.5, 10.4), (762.1, -1339.4, -7.5, 15.6), (762.7, -1327.0, -5, 10.2)]),
    'KK': one((716.4, -1314.52, 54.35), 716.24, -1313.71, -1.5, 10.02, 65.63, 'flat', 1, red=True, carports=[(703.3, -1338.4, -7, 10.2), (717.4, -1339.6, -6, 15.2)]),
    'MM': one((670.95, -1322.6, 52.51), 670.55, -1322.56, -87.99, 10.0, 65.0, 'eight', 1, red=True),
}


if __name__ == '__main__':
    KEY = ARGS[3]
    b = BUILDINGS[KEY]
    place(*b['at'])
    x, z, turn, half, zr = b['block']
    F, zr, long = turned(x, z, turn), up(zr), b['kind'] == 'long'
    look(concrete='concrete', lower='wall', band=b['red'], tops='top', plain_bays=not long)
    if b['red']:
        MATS['panel'] = RED
        if not b.get('green'):
            MATS.update(beam=RED_EDGE, door=RED_EDGE, letter=('trim', rgb(52, 50, 54)))
    if not long:                                    # shingled bays, their courses level; the long ones have upright boards
        downs_kit.STAND.discard('panel')
    face_ = dict(bays='eight' if b['kind'] == 'eight' else 'flat', low='wall' if long else 'panel2',
                 pediment='panel' if long else 'panel3', letter_on=b['on'])
    named = dict(face_, letter=KEY if b['letter'] else None)
    south, north = (named, face_) if b['side'] > 0 else (face_, named)
    f0 = zr - K * WALL - 0.33 - 2 * FLOOR - 2.45
    block(F, half, zr, f0, south, north, wide=(9.2, 3.75) if long else None)
    if b['kind'] != 'eight':
        for e in (-1, 1):
            small_wing(F, half, e, 2.4 if long else 2.9, zr - 1.25, f0)
    for c in b.get('carports', ()):
        carport(*c)
    finish('pimlico_' + KEY.lower(), MATS, __file__, high=9.0)
