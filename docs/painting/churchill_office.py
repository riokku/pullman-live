# The leasing office of Churchill Downs (decision 0348): two low pavilions turned to each other, joined by an open porch.
#   blender -b --python-exit-code 1 -P churchill_office.py -- <ground.json> <out.blend> <out.glb> <N or S>
# Photos (two of the complex's own listing pictures on Rentable, both from its parking lot, east of it): cream-white upright
#   boards over a low brown stone base; wide white-framed windows; grey hipped shingle roofs; between the pavilions a steep
#   little gable on dark red timber posts with stone feet, a "Leasing Office" board hung in it; a dark red door at the far
#   end of the south pavilion. The garden side is not in any photo.
# Aerial view and lidar: both hipped roofs (eaves 2.5 m up, ridges 4.2), the roof between them (3.6) and the gable over the
#   way through (4.2).
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from downs_kit import *

MATS = {
    'panel': ('siding', rgb(250, 246, 236)), 'white': ('trim', rgb(255, 254, 250)), 'beam': ('trim', rgb(128, 58, 50)),
    'door': ('trim', rgb(122, 46, 44)), 'roof': ('shingle', rgb(138, 146, 152)), 'under': ('trim', rgb(226, 222, 208)),
    'stonework': ('stone', rgb(160, 138, 122)), 'letter': ('trim', rgb(30, 120, 96)),
    'glass': ('glass', rgb(150, 172, 190)), 'glass_dark': ('glass', rgb(112, 130, 150)),
}
FLOOR_AT = 70.62
# middle of the outline and seat; frame; roof box u0, u1, v0, v1; windows and doors on each wall: (place along it, width)
PAVILIONS = {
    'N': dict(at=(873.35, -1103.65, 70.61), turn=46.59, box=(-4.0, 6.7, -4.6, 3.2),
              S=dict(windows=[(0.2, 1.3), (0.5, 1.3)], doors=[(0.86, 'white')]), E=dict(windows=[(0.5, 2.7)]),
              N=dict(windows=[(0.2, 1.7), (0.62, 1.7)]), W=dict(windows=[(0.5, 1.5)])),
    'S': dict(at=(872.93, -1091.0, 70.31), turn=-43.41, box=(-5.9, 6.6, -3.1, 4.9),
              S=dict(windows=[(0.42, 1.9), (0.78, 1.9)], doors=[(0.1, 'door')]), E=dict(windows=[(0.34, 1.8)]),
              N=dict(windows=[(0.5, 1.3), (0.8, 1.3)], doors=[(0.16, 'white')]), W=dict(windows=[(0.5, 1.5)])),
}


def gabled(F, u0, u1, hw, top, k, t=0.24, edge='white'):
    """A plain two-sided roof with its ridge along u and boards on its open ends."""
    low, o = top - k * hw, F(0, 0)
    for s in (-1, 1):
        skyward([(*F(u0, 0), top), (*F(u1, 0), top), (*F(u1, s * hw), low), (*F(u0, s * hw), low)], 'roof')
        skyward([(*F(u0, 0), top - t), (*F(u1, 0), top - t), (*F(u1, s * hw), low - t), (*F(u0, s * hw), low - t)], 'under')
        FACES[-1][0].reverse()
        towards(F(0, s) - o, [(*F(u0, s * hw), low - t), (*F(u1, s * hw), low - t), (*F(u1, s * hw), low), (*F(u0, s * hw), low)], edge)
        for u, e in ((u0, -1), (u1, 1)):
            towards(F(e, 0) - o, [(*F(u, 0), top - t), (*F(u, s * hw), low - t), (*F(u, s * hw), low), (*F(u, 0), top)], edge)


def porch():
    """The way through: a low roof from one pavilion to the other, and a steep gable over the walk on four timber posts."""
    F, z = turned(875.4, -1097.6, 0), up(FLOOR_AT)
    gabled(turned(875.4, -1097.6, 90), -5.2, 3.8, 2.2, z + 3.62, 0.43)
    gabled(F, -2.9, 2.7, 2.1, z + 4.35, 0.8)
    eave = z + 2.62
    for e in (-1, 1):
        L = (lambda s, v: F(v, -s)) if e > 0 else (lambda s, v: F(-v, s))
        for s in (-1.6, 1.6):
            g = ground(*L(s, 2.25)) - 0.3
            box(Side(L(s - 0.32, 2.57), L(s + 0.32, 2.57)), 0, 0.64, -0.64, 0, g, z + 0.85, 'stonework', skip='B')
            box(Side(L(s - 0.12, 2.37), L(s + 0.12, 2.37)), 0, 0.24, -0.24, 0, z + 0.85, eave, 'beam', skip='TB')
        sd = Side(L(-1.9, 2.4), L(1.9, 2.4))
        box(sd, 0, sd.L, -0.24, 0, eave - 0.12, eave + 0.14, 'beam')
        box(sd, 1.8, 2.0, -0.2, -0.03, eave + 0.14, z + 4.1, 'beam', skip='TB')
    sd = Side(F(2.5, 1.25), F(2.5, -1.25))                       # the board faces the parking lot
    box(sd, 0, sd.L, -0.06, 0, eave - 0.62, eave + 0.2, 'white')
    text(sd, sd.L / 2, 0.03, eave - 0.02, 'LEASING', 0.3, 'letter')
    text(sd, sd.L / 2, 0.03, eave - 0.4, 'OFFICE', 0.3, 'letter')


if __name__ == '__main__':
    p = PAVILIONS[ARGS[3]]
    place(*p['at'])
    F, z = turned(*p['at'][:2], p['turn']), up(FLOOR_AT)
    u0, u1, v0, v1 = p['box']
    hipped(F, u0, u1, v0, v1, z + 2.5, 0.43)
    u0, u1, v0, v1 = u0 + 0.6, u1 - 0.6, v0 + 0.6, v1 - 0.6
    corners = [F(u0, v1), F(u1, v1), F(u1, v0), F(u0, v0)]
    for name, a, b in zip('SENW', corners, corners[1:] + corners[:1]):
        sd, has = Side(a, b), p[name]
        plain(sd, [(z + 0.75, 'stonework'), (z + 0.83, 'white'), (z + 2.24, 'panel')])
        corner(sd, 0.08, z + 2.24, z + 0.83)
        corner(sd, sd.L - 0.08, z + 2.24, z + 0.83)
        for m, w in has.get('windows', ()):
            window(sd, sd.L * m, z, w, 1.12, sill=0.95)
        for m, mat in has.get('doors', ()):
            door(sd, sd.L * m, max(z, outside(sd, sd.L * m, 0.1)) + 0.02, 0.95, mat, h=2.0)
    if ARGS[3] == 'N':
        porch()
    finish('churchill_office_' + ARGS[3].lower(), MATS, __file__, high=4.0)
