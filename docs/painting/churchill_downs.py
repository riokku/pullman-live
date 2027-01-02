# Churchill Downs Apartments, 1365 NE Brandi Way (decisions 0340 and 0348): its fifteen lettered buildings, from one set of parts.
#   blender -b --python-exit-code 1 -P churchill_downs.py -- <ground.json> <out.blend> <out.glb> <letter>
# Photos (the complex's own listing pictures on WSU's off-campus housing site and on Rentable): building O from its walk,
# a building square on with a two-storey wing each side, three corner views of those wings with their eight-sided towers,
# one beside the entrance sign, and a long flat-fronted building with chimneys. Seen in them:
#   sage-grey lap boards; cream-white upright boards on the bays, all the way down, with a white band over the ground
#   floor; white middle gable; dark red balcony edges and store-room doors; white railings; grey shingles; white letters.
# Aerial view and lidar: each building's blocks, wings, towers, chimneys, ridge and eave heights.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'wall': ('siding', rgb(178, 182, 164)), 'panel': ('siding', rgb(250, 246, 236)), 'white': ('trim', rgb(255, 254, 250)),
    'beam': ('trim', rgb(128, 52, 52)), 'door': ('trim', rgb(112, 44, 44)), 'letter': ('trim', rgb(255, 255, 252)),
    'roof': ('shingle', rgb(138, 146, 152)), 'under': ('trim', rgb(226, 222, 208)), 'deck': ('wood', rgb(176, 160, 144)),
    'stone': ('trim', rgb(206, 200, 190)), 'louvre': ('iron', rgb(150, 150, 146)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}


def face_of(bays='flat', letter=None):
    return dict(bays=bays, letter=letter, low='panel', letter_on='pier', band=True)


EIGHT, FLAT = face_of('eight'), face_of()


def homes(left, right, length=9.4):
    """A two-storey wing of bigger flats, with its two towers, on each end."""
    return [(0, -1, 'house', length, left, 0), (0, 1, 'house', length, right, 0)]


def narrow(ridge):
    return [(0, e, 'narrow', 2.9, ridge - 1.25, 0) for e in (-1, 1)]


# letter: at=(middle of the outline, seat), blocks [(x, z, turn, half length, ridge, south face, north face)],
# A carport standing near a building goes with its model: (x, z, turn, length).
# wings [(block, end, kind, length, ridge, how far past the block it starts)],
# laundry (end, where it starts and stops past the block, ridge, its middle line, half width, side its door is on)
BUILDINGS = {
    'O': dict(at=(676.92, -1146.96, 59.12), blocks=[(676.75, -1145.48, -18.59, 10.05, 70.18, face_of('eight', 'O'), EIGHT)], wings=homes(66.99, 67.62)),
    'M': dict(carports=[(684.1, -1069.6, -88, 22), (693.5, -1077.8, -88, 16.7)],
              at=(658.58, -1062.94, 58.31), blocks=[(658.14, -1061.95, -87.69, 10.05, 69.27, face_of('eight', 'M'), EIGHT)], wings=homes(66.10, 66.10)),
    'D': dict(carports=[(823.8, -1103.8, -63.7, 16.3), (827, -1083.8, 45.7, 11.1)],
              at=(843.69, -1098.85, 67.99), blocks=[(845.27, -1100.36, -86.26, 10.05, 79.19, face_of('eight', 'D'), EIGHT)], wings=homes(77.09, 76.18)),
    'A': dict(carports=[(882.9, -1069, -86.5, 11.2)],
              at=(911.55, -1064.27, 70.21), blocks=[(911.76, -1065.17, -87.74, 10.05, 81.13, EIGHT, face_of('eight', 'A'))], wings=homes(78.63, 77.96)),
    'B': dict(at=(912.3, -1123.53, 72.43), blocks=[(913.57, -1123.91, -87.74, 10.05, 83.51, EIGHT, face_of('eight', 'B'))], wings=homes(81.56, 80.08)),
    'G': dict(carports=[(762.9, -1049.5, 35.9, 21.6)],
              at=(729.77, -1048.28, 61.12), blocks=[(729.58, -1047.34, 2.35, 10.05, 72.35, face_of('flat', 'G'), FLAT)],
              wings=narrow(72.35) + [(0, -1, 'house', 8.3, 69.12, 2.9), (0, 1, 'tower', 9.4, 69.39, 2.9)]),
    'H': dict(carports=[(786.3, -1076.3, -62, 21.7)],
              at=(765.9, -1091.49, 64.60), blocks=[(764.46, -1090.81, -64.04, 10.05, 75.74, face_of('flat', 'H'), FLAT)], wings=narrow(75.74)),
    'I': dict(carports=[(780.2, -1138.4, 2.5, 22)],
              at=(779.52, -1119.34, 65.48), blocks=[(778.00, -1118.63, -63.99, 10.05, 76.80, face_of('flat', 'I'), FLAT)], wings=narrow(76.80)),
    'F': dict(at=(815.84, -1055.34, 66.06), blocks=[(815.46, -1054.92, 25.81, 10.05, 77.85, face_of('flat', 'F'), FLAT)], wings=narrow(77.85)),
    'K': dict(at=(725.06, -1119.95, 61.35), blocks=[(724.26, -1118.69, -87.68, 13.01, 72.26, FLAT, face_of('flat', 'K'))], wings=narrow(72.26),
              wide=(10.5, 2.3), chimneys=[(u, v) for u in (-1.9, 1.9) for v in (-7.2, 7.2)]),
    'L': dict(at=(731.5, -1090.23, 61.93), blocks=[(730.14, -1089.59, 2.56, 13.09, 72.96, face_of('flat', 'L'), FLAT)], wings=narrow(72.96),
              wide=(10.5, 2.3), chimneys=[(u, v) for u in (-1.9, 1.9) for v in (-7.2, 7.2)]),
    'N': dict(at=(661.48, -1108.67, 58.29), blocks=[(659.96, -1108.04, -87.99, 13.0, 69.32, face_of('flat', 'N'), FLAT)], wings=narrow(69.32),
              wide=(10.5, 2.3), chimneys=[(u, v) for u in (-1.9, 1.9) for v in (-7.2, 7.2)], laundry=(-1, 2.9, 8.6, 63.15, 0.0, 5.7, 1)),
    'C': dict(at=(867.92, -1123.05, 70.42), blocks=[(869.08, -1123.76, -41.83, 10.09, 81.81, face_of('flat', 'C'), FLAT)], wings=narrow(81.81)),
    'E': dict(at=(866.26, -1072.41, 68.6), blocks=[(866.81, -1070.73, 46.78, 10.04, 79.51, face_of('flat', 'E'), FLAT)], wings=narrow(79.51)),
    'J': dict(at=(753.09, -1120.24, 63.61), blocks=[(752.55, -1119.94, -63.94, 10.04, 74.59, face_of('flat', 'J'), FLAT)], wings=narrow(74.59),
              laundry=(-1, 2.9, 8.9, 68.45, 0.0, 5.7, 1)),
}


def build(key):
    b = BUILDINGS[key]
    place(*b['at'])
    x, z, turn, half, zr, south, north = b['blocks'][0]
    F, zr = turned(x, z, turn), up(zr)
    block(F, half, zr, zr - K * WALL - 0.33 - 2 * FLOOR - 2.45, south, north, wide=b.get('wide'))
    for _, e, kind, length, top, gap in b['wings']:
        top = up(top)
        f0 = top - K * 5.15 - 0.33 - 2 * FLOOR - 2.45
        if kind == 'house':
            house_wing(F, half + gap, e, length, top, f0, corners='tower', low='panel')
        elif kind == 'tower':
            turret_wing(F, half + gap, e, length, top, f0, -1, low='panel')
        else:
            small_wing(F, half, e, length, top, f0)
        if gap and kind != 'narrow':             # a narrower link joins it to the block, so its inner end shows too
            end_wall(F, -e, e * (half + gap - 0.3), top, *((-7.35, 7.35) if kind == 'house' else (-5.15, 4.75)))
    if 'laundry' in b:
        e, start, length, top, *more = b['laundry']
        laundry(F, half, e, start, length, up(top), *more, k=0.4)
    for u, v in b.get('chimneys', ()):
        chimney(F, u, v, zr - K * abs(v))


if __name__ == '__main__':
    KEY = ARGS[3]
    build(KEY)
    for c in BUILDINGS[KEY].get('carports', ()):
        carport(*c)
    finish('churchill_downs_' + KEY.lower(), MATS, __file__, high=9.0)
