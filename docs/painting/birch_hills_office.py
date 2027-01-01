# Builds the office of Birch Hills, 2200 Northeast Westwood Drive, for Pullman Live (decision 0342).
#
# Two photos on the complex's rental listing show it from the road to the south-east: one floor, two wings in an L,
# tan boards, low grey hipped roofs, broad white windows, and the door under the roof in the corner between the wings.
# The 2024 lidar survey gives both roofs: ridges 109.1, slope 0.45, eaves 107.1, on ground at 104.5.
# Estimates: the windows on the north and west sides, which no photo shows, and the west wing's, which is behind trees.
#
# usage: python -I birch_hills_office.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Office" --at 2171.1,-1968.64 --grid 2 --margin 8 --around
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/birch_hills_office.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apartment_kit import *

MATS = {
    'lap': ('siding', rgb(212, 198, 160)),
    'inside': ('siding', rgb(188, 174, 140)),
    'base': ('stone', rgb(178, 172, 160)),
    'white': ('trim', rgb(252, 250, 244)),
    'rail': ('trim', rgb(250, 249, 245)),
    'roof': ('shingle', rgb(150, 146, 138)),
    'fascia': ('trim', rgb(250, 248, 242)),
    'under': ('trim', rgb(214, 206, 188)),
    'door': ('trim', rgb(74, 52, 46)),
    'deck_edge': ('trim', rgb(116, 54, 50)),
    'deck': ('stone', rgb(198, 194, 184)),
    'floor': ('stone', rgb(198, 194, 184)),
    'step': ('stone', rgb(200, 196, 186)),
    'glass': ('glass', rgb(112, 142, 150)),
    'glass_dark': ('glass', rgb(64, 82, 92)),
}
place(2171.10, -1968.64, 104.238)
H = House(2156.0, -1983.0, 0)
RIDGE, K, FLOOR, T = 109.1, 0.45, 104.6, 0.22


def hipped(u0, v0, u1, v1):
    """A hipped roof over an oblong, its ridge along the longer way."""
    h = min(u1 - u0, v1 - v0) / 2
    c = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    if u1 - u0 > v1 - v0: a, b = (u0 + h, v0 + h), (u1 - h, v0 + h); sides = ((c[0], c[1], b, a), (c[1], c[2], b), (c[2], c[3], a, b), (c[3], c[0], a))
    else: a, b = (u0 + h, v0 + h), (u0 + h, v1 - h); sides = ((c[0], c[1], a), (c[1], c[2], b, a), (c[2], c[3], b), (c[3], c[0], a, b))
    top = lambda u, v: RIDGE - K * (h - min(u - u0, u1 - u, v - v0, v1 - v))
    for s in sides: H.slab(list(s), top, T, inner=tuple(range(1, len(s))))
    return RIDGE - K * h - T


def wall(a, b, top, glass=(), doors=()):
    """A wall of boards with its broad white windows."""
    sd = H.side(a, b)
    panel(sd, 0, sd.L, [(FLOOR + 0.12, 'base'), (top + 0.25, 'lap')], step=6)
    for s in (0, sd.L - 0.1): face(sd, s, s + 0.1, up(FLOOR), up(top + 0.25), 'white', 0.02)
    for s, w in glass: window(sd, s, FLOOR + 0.75, w, 1.25, 2 if w < 2 else 3)
    for s in doors: door(sd, s - 0.5, s + 0.5, max(up(FLOOR), ground(*sd.at(s, 0.3)) + 0.03), 2.05)


north, west = hipped(18.0, 2.0, 26.5, 18.0), hipped(3.5, 14.0, 18.3, 23.0)
# The wing along the road: its east side faces the street, its south end the entry.
wall((25.9, 17.4), (25.9, 2.6), north, glass=((2.4, 2.1), (7.2, 2.1), (11.8, 1.5)))
wall((25.9, 2.6), (18.6, 2.6), north, glass=((3.6, 1.6),))
wall((18.6, 2.6), (18.6, 14.6), north, glass=((3.0, 1.6), (8.0, 1.6)))
wall((20.4, 17.4), (25.9, 17.4), north, glass=((2.9, 2.1),))
# The wing to the west.
wall((18.6, 14.6), (4.1, 14.6), west, glass=((5.0, 1.6), (10.5, 1.6)))
wall((4.1, 14.6), (4.1, 22.4), west, glass=((3.9, 1.6),))
wall((4.1, 22.4), (17.0, 22.4), west, glass=((2.6, 2.1), (6.6, 2.1), (10.6, 2.1)))
wall((17.0, 22.4), (17.0, 17.4), west, glass=((2.0, 1.5),))
# The entry, under a roof across the corner.
z = max(up(FLOOR), *(ground(*H(u, v)) + 0.04 for u in (17.2, 18.8, 20.2) for v in (17.0, 19.0, 20.2)))
quad((*H(17.0, 20.4), z), (*H(21.0, 20.4), z), (*H(21.0, 15.8), z), (*H(17.0, 15.8), z), 'floor')
for a, b in (((17.0, 20.4), (21.0, 20.4)), ((21.0, 20.4), (21.0, 17.4))):
    sd = H.side(a, b); face(sd, 0, sd.L, foot(sd), z, 'base')
back_ = H.side((17.0, 15.8), (20.4, 15.8))
face(back_, 0, back_.L, z, up(north + 0.4), 'inside')
door(back_, 1.0, 1.95, z, 2.05); window(back_, 2.6, FLOOR + 0.5, 0.8, 1.6, 1)
for a, b in (((20.4, 15.8), (20.4, 17.4)), ((17.0, 17.4), (17.0, 15.8))):
    sd = H.side(a, b); face(sd, 0, sd.L, z, up(north + 0.4), 'inside')
H.slab([(16.6, 15.0), (21.3, 15.0), (21.3, 20.7), (16.6, 20.7)], lambda u, v: 107.95 - 0.18 * (v - 15), 0.2, inner=(0,))
for u in (17.4, 20.6):
    p = H.side((u, 20.2), (u + 0.25, 20.2))
    box(p, 0, 0.25, -0.25, 0, z, up(106.8), 'white', skip='TB')
finish('birch_hills_office', MATS, __file__, high=4.0, floor=0.0)
