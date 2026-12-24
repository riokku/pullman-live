# Builds SEL's Event Center at 1825 NE Schweitzer Drive for Pullman Live (decision 0233): its true shape
# from its outline and the aerial view, matched to photos of it.
#
# From visitors' photos of the front (2015, when it was salmon and red) and the company's photo of the whole
# campus (2019, since when it has been white with a grey middle):
#   - the big flat roof tilted up over the front on six tapered beams, with a band of glass below it;
#   - the grey middle with two windows either side of a tall glass entrance, and the round flower pots;
#   - the low pale wings with their big corner windows, the narrow doors on the south side and the columnar
#     trees by the wall;
#   - the tall plain hall behind, all in smooth panels with fine joints.
# From the aerial view: the plan, the loading block at the back, the units in the gap between the two roofs,
# the terrace with its four tables, the planted bed, the walks and the two striped crossings.
# Estimates: heights (scaled from the doors), the hall's walls and the north and back sides' doors, which no
# photo shows.
#
# usage: python -I sel_event_center.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "SEL Event Center" --grid 4 --margin 28 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/sel_event_center.glb
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sel_kit import *

MATS = {
    'wall': ('trim', rgb(234, 233, 228)),
    'grey': ('trim', rgb(150, 156, 160)),          # the middle of the front
    'joint': ('trim', rgb(204, 204, 200)),
    'joint2': ('trim', rgb(128, 134, 140)),
    'cap': ('trim', rgb(222, 224, 224)),
    'cap2': ('trim', rgb(212, 212, 208)),
    'flat': ('flat_roof', rgb(244, 246, 247)),
    'beam': ('trim', rgb(228, 222, 206)),          # the tapered beams and the roof's underside
    'under': ('siding', rgb(222, 216, 200)),
    'white': ('iron', rgb(232, 236, 236)),         # the window frames
    'frame': ('iron', rgb(206, 212, 214)),
    'door': ('trim', rgb(208, 208, 204)),
    'dock': ('siding', rgb(212, 214, 212)),
    'kit': ('iron', rgb(190, 184, 174)),
    'line': ('iron', rgb(92, 96, 98)),
    'sky': ('trim', rgb(200, 214, 220)),
    'pot': ('trim', rgb(190, 172, 146)),
    'table': ('iron', rgb(70, 74, 78)),
    'bark': ('wood', rgb(104, 78, 58)),
    'leaf': ('trim', rgb(92, 124, 60)),
    'leaf2': ('trim', rgb(112, 142, 70)),
    'paint': ('trim', rgb(232, 230, 222)),
    'light': ('lamp', rgb(255, 238, 200)),
    'glass': ('glass', rgb(96, 128, 142)),
    'glass_dark': ('glass', rgb(52, 70, 82)),
}
CX, CZ = 750.48, -1815.87
FOOT[0] = -0.3
FL = 0.32
B = Frame((0, 0), -69.3)                 # u runs south along the front, v out towards the drive
VF, VW, VR = 16.5, 14.2, 19.4            # the middle of the front, the wings, and the roof's edge
C0, C1 = -7.75, 11.8                     # the middle's ends
NE, SE = -17.2, 24.9
HW, HM = FL + 5.0, FL + 4.55             # the wings' and the middle's tops
RF, RB = FL + 8.1, FL + 6.7              # the tilted roof at its front edge and at the back
HALL = FL + 9.0
H0, H1, HV0, HV1 = -11.0, 19.6, -24.0, -1.9    # the hall


def m(x, z):
    return Vector((x - CX, CZ - z))


def roof_z(v):
    return RB + (RF - RB) * (v - 2.8) / (VR - 2.8)


def panelled(side, z1, holes, every, mat='wall', line='joint', levels=(FL + 3.35,), z0=ZB):
    holed(side, z0, z1, holes, mat, lifts=z0 == ZB)
    joints(side, max(z0, FL), z1, every, line, level=levels, skip=holes)


def wide(side, h, cols=2, rows=(0.72,), wall_mat='wall', glass='glass_dark'):
    window(side, *h, cols, list(rows), wall_mat=wall_mat, frame='white', glass=glass)


# ---- 1. the middle of the front, with the glass band over it ---------------------------------------------------------
M = B.side((C0, VF), (C1, VF))
ML = M.L
ENT = (ML / 2 - 2.1, ML / 2 + 2.1, FL + 0.02, HM)
MW = [(1.5, 3.5, FL + 0.95, FL + 3.05), (4.4, 6.4, FL + 0.95, FL + 3.05), (ML - 6.4, ML - 4.4, FL + 0.95, FL + 3.05), (ML - 3.5, ML - 1.5, FL + 0.95, FL + 3.05)]
panelled(M, HM, [ENT, *MW], ML / 6, 'grey', 'joint2')
for k, h in enumerate(MW):
    wide(M, h, 2, (0.5,), 'grey', 'glass' if k == 1 else 'glass_dark')
glass_doors(M, ENT[0], ENT[1], ENT[2], 2.45, pairs=2, frame='white')
glazing(M, ENT[0], ENT[1], ENT[2] + 2.45, HM, 4, 1, frame='white', glass=['glass', 'glass_dark', 'glass'], depth=0.1, wall_mat='grey', bar=0.07, sill=False)
for a, b in (((C0, VW - 3), (C0, VF)), ((C1, VF), (C1, VW - 3))):
    panelled(B.side(a, b), HM, (), 9, 'grey', 'joint2', ())
VC = VF - 0.7                            # the band of glass stands a little back from the wall below
poly([(*B.at(u, v), HM) for u, v in ((C0, VF), (C1, VF), (C1, 3.0), (C0, 3.0))], 'cap')
CL = B.side((C0, VC), (C1, VC))
glazing(CL, 0, CL.L, HM, roof_z(VC) - 0.32, 12, 1, frame='white', glass=['glass', 'glass_dark', 'glass_dark', 'glass'], depth=0.0, bar=0.08, sill=False)
for u, a, b in ((C0, 3.0, VC), (C1, VC, 3.0)):                    # and round both ends, under the sloping roof
    sd = B.side((u, a), (u, b))
    n = 5
    for k in range(n):
        s0, s1 = sd.L * k / n, sd.L * (k + 1) / n
        z0, z1 = (roof_z(B.back(sd.at(s))[1]) - 0.32 for s in (s0, s1))
        poly([(*sd.at(s0), HM), (*sd.at(s1), HM), (*sd.at(s1), z1), (*sd.at(s0), z0)], 'glass' if k % 2 else 'glass_dark')
        box(sd, s0 - 0.04, s0 + 0.04, 0, 0.05, HM, z0, 'white', skip='KTB')
R0, R1 = C0 - 1.7, C1 + 0.5
rf = [(R0, VR), (R1, VR), (R1, 2.8), (R0, 2.8)]
quad(*[(*B.at(u, v), roof_z(v)) for u, v in rf], 'flat')
quad(*[(*B.at(u, v), roof_z(v) - 0.32) for u, v in rf[::-1]], 'under')
for a, b in zip(rf, rf[1:] + rf[:1]):
    poly([(*B.at(*a), roof_z(a[1]) - 0.32), (*B.at(*b), roof_z(b[1]) - 0.32), (*B.at(*b), roof_z(b[1])), (*B.at(*a), roof_z(a[1]))], 'cap')
holed(B.side((C1, 2.85), (C0, 2.85)), HM, RB - 0.3, (), 'wall', lifts=False)
for k in range(6):                       # the tapered beams
    u = R0 + 0.9 + (R1 - R0 - 1.8) * k / 5
    v0, v1 = VC - 0.2, VR - 0.25
    zt0, zt1 = roof_z(v0) - 0.32, roof_z(v1) - 0.32
    l, r = [[(*B.at(uu, v0), zt0 - 0.85), (*B.at(uu, v1), zt1 - 0.18), (*B.at(uu, v1), zt1), (*B.at(uu, v0), zt0)] for uu in (u - 0.11, u + 0.11)]
    poly(l, 'beam')
    poly(r[::-1], 'beam')
    quad(l[1], r[1], r[2], l[2], 'beam')
    quad(l[0], r[0], r[1], l[1], 'beam')

# ---- 2. the wings --------------------------------------------------------------------------------------------------
SW = B.side((C1, VW), (SE, VW))
SWW = [(9.3, 11.9, FL + 0.75, FL + 3.05), (3.0, 4.0, FL + 0.75, FL + 3.05)]
panelled(SW, HW - 0.3, SWW[:1], 4.4)
wide(SW, SWW[0], 2)
SS = B.side((SE, VW), (SE, -2.6))
SSW = [(1.2, 3.6, FL + 0.75, FL + 3.05), (6.6, 7.6, FL + 0.02, FL + 3.05), (9.0, 10.0, FL + 0.02, FL + 3.05), (12.4, 15.0, FL + 0.75, FL + 3.05)]
panelled(SS, HW - 0.3, SSW, 4.2)
wide(SS, SSW[0], 2)
wide(SS, SSW[3], 2, glass='glass')
for h in SSW[1:3]:
    window(SS, *h, 1, [0.32, 0.76], frame='beam', glass='glass_dark')
SB = B.side((SE, -2.6), (H1, -2.6))      # its end on the terrace
SBD = (1.5, 3.6, FL + 0.02, FL + 2.4)
panelled(SB, HW - 0.3, [SBD], 9)
glass_doors(SB, SBD[0], SBD[1], SBD[2], 2.38, pairs=1, frame='white')
NW = B.side((NE, VW), (C0, VW))
NWH = [(0.9, 3.5, FL + 0.75, FL + 3.05), (5.4, 8.0, FL + 0.75, FL + 3.05)]
panelled(NW, HW - 0.3, NWH, 4.7)
for h in NWH: wide(NW, h, 2)
N1 = B.side((NE, 3.0), (NE, VW))         # the step where the staff door is
N1D = (2.2, 3.3, FL + 0.02, FL + 2.25)
panelled(N1, HW - 0.3, [N1D, (6.6, 9.2, FL + 0.75, FL + 3.05)], 4)
solid_door(N1, N1D[0], N1D[1], N1D[2], 2.23, 'door')
wide(N1, (6.6, 9.2, FL + 0.75, FL + 3.05), 2)
NN = -21.6
N2 = B.side((NN, 3.0), (NE, 3.0))
panelled(N2, HW - 0.3, (), 9)
N3 = B.side((NN, HV0), (NN, 3.0))
N3H = [(5.2, 8.2, FL + 0.02, FL + 3.1), (10.6, 11.7, FL + 0.02, FL + 2.25), (15.0, 17.4, FL + 0.95, FL + 3.05), (20.4, 22.8, FL + 0.95, FL + 3.05)]
panelled(N3, HW - 0.3, N3H, 4.5)
roll_door(N3, *N3H[0])
solid_door(N3, N3H[1][0], N3H[1][1], N3H[1][2], 2.23, 'door')
for h in N3H[2:]: wide(N3, h, 2)
N4 = B.side((H0, HV0), (NN, HV0))
panelled(N4, HW - 0.3, (), 9)
K = [(-13.0, HV0), (-13.0, -32.6), (-19.6, -32.6), (-19.6, HV0)]          # the loading block at the back
KS = [B.side(K[i], K[i + 1]) for i in range(3)]
KH = [[(1.6, 4.6, FL + 0.3, FL + 3.2)], [], [(4.6, 5.7, FL + 0.02, FL + 2.25)]]
for sd, hs in zip(KS, KH):
    panelled(sd, FL + 4.2, hs, 4.5, levels=())
roll_door(KS[0], *KH[0][0])
solid_door(KS[2], KH[2][0][0], KH[2][0][1], KH[2][0][2], 2.23, 'door')
rim([B.at(*p) for p in K], FL + 4.5, FL + 4.2)
for s in (1.0, 5.2):                     # bumpers by the dock door
    box(KS[0], s, s + 0.35, 0, 0.3, FL + 0.1, FL + 0.7, 'line', skip='K')

# ---- 3. the hall -------------------------------------------------------------------------------------------------------
HS = B.side((H1, HV1), (H1, HV0))
HSD = [(3.2, 5.6, FL + 0.02, FL + 2.5), (9.6, 12.0, FL + 0.02, FL + 2.5), (15.8, 18.2, FL + 0.02, FL + 2.5)]
panelled(HS, HALL - 0.3, HSD, 5.5, levels=(FL + 3.35, FL + 6.3))
for h in HSD:
    glass_doors(HS, h[0], h[1], h[2], 2.48, pairs=1, frame='white')
box(HS, 8.9, 12.7, 0, 1.5, FL + 2.9, FL + 3.15, 'cap', skip='K')          # a small canopy over the middle doors
HE = B.side((H1, HV0), (H0, HV0))
HED = [(3.0, 4.1, FL + 0.02, FL + 2.25), (24.0, 25.1, FL + 0.02, FL + 2.25)]
panelled(HE, HALL - 0.3, HED, 5.1, levels=(FL + 3.35, FL + 6.3))
for h in HED:
    solid_door(HE, h[0], h[1], h[2], 2.23, 'door')
    lamp(HE, (h[0] + h[1]) / 2, FL + 2.8)
HN = B.side((H0, HV0), (H0, HV1))
panelled(HN, HALL - 0.3, (), 5.5, levels=(FL + 6.3,), z0=HW - 0.7)
HWW = B.side((H0, HV1), (H1, HV1))
panelled(HWW, HALL - 0.3, (), 5.1, levels=(FL + 6.3,), z0=HW - 0.7)
rim([B.at(H0, HV0), B.at(H0, HV1), B.at(H1, HV1), B.at(H1, HV0)], HALL, HALL - 0.45)

# ---- 4. the low roofs and the units in the gap ------------------------------------------------------------------------------
LOW = HW - 0.42
rim([B.at(*p) for p in ((NN, HV0), (NN, 3.0), (NE, 3.0), (NE, VW), (C0, VW), (C0, 2.9), (C1, 2.9), (C1, VW), (SE, VW), (SE, -2.6), (H1, -2.6), (H1, HV1), (H0, HV1), (H0, HV0))], HW, LOW)
for px, py, w, d, h in ((662, 575, 2.0, 1.6, 1.3), (684, 636, 3.4, 2.0, 1.7), (714, 712, 4.6, 2.2, 2.0), (745, 795, 2.6, 1.7, 1.5), (768, 848, 2.6, 1.7, 1.5), (882, 332, 2.0, 1.8, 1.3), (943, 310, 2.0, 1.8, 1.4)):
    u, v = B.back(m(710 + (px - 35) / 16.65 + 0.7, -1850 + (py - 133) / 16.65 + 1.9))
    plant(B, u, min(v, HV0 + 21) if px > 850 else 0.55, w, d, LOW, h)
for px, py in ((665, 335), (748, 322), (678, 409), (517, 447)):
    u, v = B.back(m(710 + (px - 35) / 16.65 + 0.7, -1850 + (py - 133) / 16.65 + 1.9))
    vent(B.at(u, v), LOW, 0.9, 0.22)

# ---- 5. outside: the pots and small trees, the tables, the crossings, the trees and shrubs by the walls ------------------------------
for i, s in enumerate((1.0, 4.0, ENT[0] - 1.0, ENT[1] + 1.0, ML - 4.0)):
    p = M.at(s, 1.25)
    z = ground(p.x, p.y) + 0.2
    tube(p, 0.42, z, z + 0.75, 'pot', n=9, r1=0.56)
    if i in (2, 3):
        tube(p, 0.05, z + 0.7, z + 1.7, 'bark', n=5, top=False)
        bush(p, 0.62, z + 1.5, 1.5, 'leaf2', seed=i)
    else:
        bush(p, 0.5, z + 0.7, 0.55, 'leaf', seed=i)
for s in (ENT[0] - 0.5, ENT[1] + 0.5, 0.4, ML - 0.4):
    lamp(M, s, FL + 3.35)
for u, r in ((13.4, 0.6), (15.6, 0.6)):  # the two columnar trees by the south wing
    p = B.at(u, VW + 1.3)
    z = ground(p.x, p.y)
    tube(p, 0.08, z - 0.2, z + 0.7, 'bark', n=5, top=False)
    bush(p, r, z + 0.4, 3.6, 'leaf', seed=int(u))
for i, (u, v) in enumerate(((17.4, 15.2), (19.0, 15.3), (20.6, 15.1), (22.4, 15.3), (-16.4, 15.3), (-14.2, 15.4), (-12.0, 15.2), (-10.0, 15.3))):
    p = B.at(u, v)
    bush(p, 0.6, ground(p.x, p.y) - 0.05, 0.75, 'leaf2' if i % 3 else 'leaf', seed=i + 30)
for px, py in ((903, 985), (952, 1010), (1010, 990), (1065, 965)):         # the terrace tables, each with four stools
    p = m(710 + (px - 35) / 16.65, -1850 + (py - 133) / 16.65)
    z = ground(p.x, p.y) + 0.2
    tube(p, 0.06, z, z + 0.7, 'table', n=5, top=False)
    tube(p, 0.6, z + 0.7, z + 0.77, 'table', n=8)
    for a in range(4):
        q = p + Vector((math.cos(a * math.pi / 2 + 0.4), math.sin(a * math.pi / 2 + 0.4))) * 0.95
        tube(q, 0.2, z, z + 0.45, 'table', n=5)


def stripes(a, b, n, half):
    """A crossing's painted stripes, from one curb to the other."""
    sd = Side(m(*a), m(*b))
    for k in range(n):
        s = sd.L * (k + 0.5) / n
        c = [sd.at(s + x, o) for x, o in ((-0.28, half), (0.28, half), (0.28, -half), (-0.28, -half))]
        poly([(p.x, p.y, ground(p.x, p.y) + 0.31) for p in c], 'paint')


stripes((722.2, -1801.6), (734.2, -1806.0), 10, 0.95)
stripes((708.0, -1796.0), (719.6, -1800.2), 10, 0.95)

finish('sel_event_center', MATS, __file__, high=8.0, floor=0.3)
