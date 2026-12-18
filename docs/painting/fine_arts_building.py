# Builds the Fine Arts Building (the Fine Arts Center) for Pullman Live, remade from photos
# (decision 0112): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of its south front. It is WSU's concrete arts building of the 1970s on the east side
# of campus, by Northeast Stadium Way, set into a hill that climbs about 16 m from south to north:
#   - board-formed concrete walls with bands of windows over dark red brick spandrels on every
#     floor that stands clear of the ground, and concrete stair towers rising above the roof;
#   - a taller concrete box over the middle of the south half, a raised block at the west end,
#     and north-light skylights over the studios in the east half, with a glass spine between;
#   - two low wings on the south side, each round an open court: the east court is the old
#     museum's entrance, with MUSEUM OF ART and WSU over its glass, and a sign wall reading
#     FINE ARTS CENTER by the walk;
#   - the north entrance from the plaza at the top of the hill, and lamps along the south walk.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I fine_arts_building.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Fine Arts Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/fine_arts_building.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'fine_arts_building'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))


def world(u, v):   # built in the map's own frame
    return u, v


# ---- the ground round the building (the lidar survey, metres above Z = 0) -----------------
G = json.load(open(GROUND))


def ground(x, y):
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


def ground_l(u, v):
    return ground(u, v)

# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.06, 0.15, 0.18)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'concrete': ('trim', (0.5, 0.47, 0.41)),          # the board-formed concrete
    'concrete_dk': ('trim', (0.42, 0.4, 0.35)),       # the towers, a shade deeper
    'stone': ('stone', (0.46, 0.43, 0.37)),           # the sign wall and the court walls
    'brick': ('brick', (0.27, 0.075, 0.045)),         # the dark red brick spandrels and panels
    'coping': ('trim', (0.58, 0.56, 0.5)),            # the parapets' capping
    'frame': ('trim', (0.07, 0.06, 0.055)),           # dark bronze window frames
    'band': ('trim', (0.12, 0.08, 0.06)),             # the dark band over the museum's glass
    'letters': ('trim', (0.85, 0.84, 0.8)),           # white block letters
    'roof': ('flat_roof', (0.5, 0.5, 0.49)),          # the flat roofs
    'sky_roof': ('flat_roof', (0.42, 0.42, 0.42)),    # the skylights' sloping backs
    'planter': ('stone', (0.4, 0.38, 0.33)),
    'shrub': ('trim', (0.12, 0.2, 0.1)),              # the sagebrush in the planters
    'post': ('iron', (0.1, 0.1, 0.11)),               # lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.085, 0.1)),     # rooms left dark at night
    'door': ('glass', (0.03, 0.07, 0.09)),
    'lamp': ('lamp', (1.0, 0.88, 0.6)),
}
# ---- the mesh builder (in the hall's own frame) -------------------------------------------
class Mesh:
    def __init__(self):
        self.faces = []   # (points, material)

    def poly(self, pts, mat):
        self.faces.append(([Vector(p) for p in pts], mat))

    def quad(self, a, b, c, d, mat):
        self.poly([a, b, c, d], mat)

    def box(self, u0, u1, v0, v1, z0, z1, mat, skip=()):
        """A box; `skip` leaves out sides: T(op), B(ottom), S, E, N, W."""
        b = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        if 'T' not in skip: self.poly([(*p, z1) for p in b], mat)
        if 'B' not in skip: self.poly([(*p, z0) for p in reversed(b)], mat)
        for k, s in enumerate('SENW'):   # the sides facing -v, +u, +v, -u
            if s in skip:
                continue
            a, c = b[k], b[(k + 1) % 4]
            self.quad((*a, z0), (*c, z0), (*c, z1), (*a, z1), mat)

    def sphere(self, c, r, mat, rings=4, segs=6):
        pts = lambda i, j: Vector(c) + Vector((r * math.sin(math.pi * i / rings) * math.cos(2 * math.pi * j / segs),
                                               r * math.sin(math.pi * i / rings) * math.sin(2 * math.pi * j / segs),
                                               -r * math.cos(math.pi * i / rings)))
        for i in range(rings):
            for j in range(segs):
                a, b, cc, d = pts(i, j), pts(i, j + 1), pts(i + 1, j + 1), pts(i + 1, j)
                if i == 0:
                    self.poly([a, cc, d], mat)
                elif i == rings - 1:
                    self.poly([a, b, cc], mat)
                else:
                    self.quad(a, b, cc, d, mat)


M = Mesh()
RNG = random.Random(37)   # which windows stay dark at night
ZB = -3.0          # the walls' foot, under the lowest ground round the building


def wall(a, b, z0, z1, mat):
    """A wall from a to b (the outside on the right, as for an anticlockwise outline)."""
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def band(a, b, z0, z1, out, mat, ends=True):
    """A course standing `out` metres proud of the wall from a to b: its face, top and underside."""
    t = (b - a).normalized()
    n = Vector((t.y, -t.x))
    a2, b2 = a + n * out - t * out, b + n * out + t * out
    wall(a2, b2, z0, z1, mat)
    M.quad((*a2, z1), (*b2, z1), (*b, z1), (*a, z1), mat)
    M.quad((*a, z0), (*b, z0), (*b2, z0), (*a2, z0), mat)
    if ends:
        M.quad((*a, z0), (*a2, z0), (*a2, z1), (*a, z1), mat)
        M.quad((*b2, z0), (*b, z0), (*b, z1), (*b2, z1), mat)


def lit():
    return 'glass_dark' if RNG.random() < 0.25 else 'glass'


class Side:
    """One side, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


def pier(side, s, w, out, z0, z1, mat):
    """An upright pier standing `out` metres proud of the wall at s: its front, ends and top."""
    a, b = side.at(s - w / 2), side.at(s + w / 2)
    A, B = side.at(s - w / 2, out), side.at(s + w / 2, out)
    wall(A, B, z0, z1, mat)
    wall(a, A, z0, z1, mat)
    wall(B, b, z0, z1, mat)
    M.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)


def ground_along(side, s0, s1):
    return max(ground_l(*side.at(s)) for s in (s0, (s0 + s1) / 2, s1))





def arched(side, s0, s1, z0, z1, out, mat, steps=4):
    """A round-headed window from s0 to s1, its arch's crown at z1."""
    r = (s1 - s0) / 2
    zc = z1 - r
    pts = [(*side.at(s0, out), z0), (*side.at(s1, out), z0), (*side.at(s1, out), zc)]
    for k in range(1, steps):
        a = math.pi * k / steps
        pts.append((*side.at(s0 + r + r * math.cos(a), out), zc + r * math.sin(a)))
    pts.append((*side.at(s0, out), zc))
    M.poly(pts, mat)


def hip(u0, u1, v0, v1, eave, top, out, pitch, lift=0.0):
    """A hipped roof over the box u0..u1, v0..v1 with eaves `out` metres beyond it: its slopes,
    ridge (or flat top), cream edge and the underside of the eaves."""
    U0, U1, V0, V1 = u0 - out, u1 + out, v0 - out, v1 + out
    d = min((top - eave) / pitch, (U1 - U0) / 2 - 0.01, (V1 - V0) / 2 - 0.01)
    zt = eave + d * pitch + lift
    ze = eave + lift
    a, b, c, e = (U0, V0), (U1, V0), (U1, V1), (U0, V1)
    A, B, C, E = (U0 + d, V0 + d), (U1 - d, V0 + d), (U1 - d, V1 - d), (U0 + d, V1 - d)
    for p, q, Q, P in ((a, b, B, A), (b, c, C, B), (c, e, E, C), (e, a, A, E)):
        pts = [(*p, ze), (*q, ze), (*Q, zt), (*P, zt)]
        if (Vector(Q) - Vector(P)).length < 0.05:
            pts = pts[:3]
        M.poly(pts, 'slate')
    if (Vector(B) - Vector(A)).length > 0.05 and (Vector(E) - Vector(A)).length > 0.05:
        M.poly([(*A, zt), (*B, zt), (*C, zt), (*E, zt)], 'slate')
    zf = ze - 0.3   # the cream edge and the underside of the eaves
    for p, q in ((a, b), (b, c), (c, e), (e, a)):
        M.quad((*p, zf), (*q, zf), (*q, ze), (*p, ze), 'cream')
    M.poly([(*e, zf), (*c, zf), (*b, zf), (*a, zf)], 'cream')
    return zt

# ---- 1. the plan (OpenStreetMap's outline, split where the survey's heights change) -----------------
MAIN = [(-6.11, 28.29), (-6.31, 25.69), (-6.51, 20.89), (-8.21, 20.99), (-9.11, 7.09), (-7.81, 6.99), (-8.21, 1.09),
        (-39.71, 3.09), (-39.81, 1.69), (-42.81, 1.89), (-47.11, 2.09), (-47.91, -9.91), (-46.21, -10.01),
        (-46.61, -16.41), (-40.01, -16.81), (-40.17, -19.3), (-12.31, -19.31), (-9.01, -19.51), (-2.51, -19.91),
        (-2.67, -22.5), (25.2, -22.5), (25.29, -21.11), (31.69, -21.61), (32.19, -14.21), (33.29, -14.21),
        (33.99, -3.21), (32.69, -3.11), (33.29, 6.59), (35.19, 6.49), (35.59, 12.39), (35.99, 18.59), (35.19, 18.69),
        (35.59, 25.99), (29.59, 26.39), (29.59, 27.49), (0.09, 29.29), (-0.01, 27.89)]
W_DECK = [(-40.17, -19.3), (-40.6, -26.0), (-12.77, -26.0), (-12.31, -19.31)]      # the low south-west wing
E_DECK = [(-2.67, -22.5), (-3.0, -27.8), (24.84, -27.8), (25.2, -22.5)]            # the low south-east wing
W_COURT = [(-40.6, -26.0), (-40.91, -30.81), (-13.21, -32.51), (-12.77, -26.0)]    # their open courts
E_COURT = [(-3.0, -27.8), (-3.31, -32.71), (24.39, -34.41), (24.84, -27.8)]
UPPER = [(-21.0, -15.2), (23.5, -15.2), (23.5, -7.5), (11.5, -7.5), (11.5, -4.5), (-21.0, -4.5)]
WEST = [(-47.2, -7.5), (-41.3, -7.5), (-41.3, 1.4), (-46.85, 1.65)]
ROOF, PARAPET = 26.6, 27.2          # the main roof, from the lidar survey
UPPER_TOP, WEST_TOP, DECK_TOP = 32.2, 29.1, 5.0
FLOORS = [0.3, 4.8, 9.3, 13.8, 18.3, 22.8]    # the hill climbs north, so the north side starts four floors up
PANE = 2.4
END_BAY = 3.6                       # the narrow brick bay at each end of a long wall


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


for _p in (MAIN, W_DECK, E_DECK, W_COURT, E_COURT, UPPER, WEST):
    assert area(_p) > 0


def flat(pts, z, mat):
    vs = [Vector((x, y, z)) for x, y in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    for tri in res[2]:
        M.poly([(*res[0][k], z) for k in tri], mat)


def foot(p):
    return ground(*p) - 0.6


def piece_wall(side, z0f, z1, mat, s0=0.0, s1=None):
    s1 = side.L if s1 is None else s1
    n = max(1, int(math.ceil((s1 - s0) / 5.0)))
    for i in range(n):
        p, q = side.at(s0 + (s1 - s0) * i / n), side.at(s0 + (s1 - s0) * (i + 1) / n)
        M.quad((*p, z0f(p)), (*q, z0f(q)), (*q, z1), (*p, z1), mat)


def parapet(side, z_top, z_roof, mat='concrete'):
    a, b = side.at(-0.05, 0.05), side.at(side.L + 0.05, 0.05)
    ai, bi = side.at(0, -0.3), side.at(side.L, -0.3)
    M.quad((*a, z_top - 0.15), (*b, z_top - 0.15), (*b, z_top), (*a, z_top), 'coping')
    M.quad((*a, z_top), (*b, z_top), (*bi, z_top), (*ai, z_top), 'coping')
    M.quad((*bi, z_roof), (*ai, z_roof), (*ai, z_top), (*bi, z_top), mat)


def glass_band(side, s0, s1, z0, z1, pane=PANE):
    """A band of windows: the dark bronze frame behind, the panes in front with the frame between them."""
    fa, fb = side.at(s0 - 0.1, 0.03), side.at(s1 + 0.1, 0.03)
    M.quad((*fa, z0 - 0.1), (*fb, z0 - 0.1), (*fb, z1 + 0.1), (*fa, z1 + 0.1), 'frame')
    n = max(1, round((s1 - s0) / pane))
    w = (s1 - s0) / n
    for k in range(n):
        ga, gb = side.at(s0 + k * w + 0.06, 0.05), side.at(s0 + (k + 1) * w - 0.06, 0.05)
        M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())


def ribbon(side, s0, s1, zf):
    """One floor's band of windows, shaded by a deep concrete hood over it."""
    glass_band(side, s0, s1, zf + 1.0, zf + 3.0)
    band(side.at(s0 - 0.35), side.at(s1 + 0.35), zf + 3.1, zf + 3.55, 0.3, 'concrete', ends=False)


def brick_panel(side, s0, s1, z0, z1):
    a, b = side.at(s0, 0.03), side.at(s1, 0.03)
    M.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), 'brick')


def block(pts, top, par, base=None, floors=FLOORS, inner=(), above=None, piers_every=None, ribbons=True,
          skip=(), mat='concrete'):
    """A concrete block: walls following the ground (or standing on `base`), concrete piers, a band of
    windows over brick on every floor that stands clear of the ground, a capped parapet, a flat roof."""
    sides = [Side(pts[i], pts[(i + 1) % len(pts)]) for i in range(len(pts))]
    z0f = foot if base is None else (lambda p: base)
    for i, sd in enumerate(sides):
        if i in inner:
            continue
        piece_wall(sd, z0f, par - 0.15, mat)
        parapet(sd, par, top, mat)
        if sd.L < 3.0:
            continue
        cuts = []
        if piers_every and sd.L > piers_every * 1.5:
            n = round(sd.L / piers_every)
            cuts = [END_BAY] + [sd.L * k / n for k in range(1, n)] + [sd.L - END_BAY]
            for c in cuts:
                pier(sd, c, 1.1, 0.35, z0f(sd.at(c)), par - 0.05, mat)
        if not ribbons or i in skip:
            continue
        edges = [0.0] + cuts + [sd.L]
        nseg = len(edges) - 1
        for k, (a, b) in enumerate(zip(edges, edges[1:])):
            s0 = a + (0.85 if a > 0 else 1.2)
            s1 = b - (0.85 if b < sd.L else 1.2)
            if s1 - s0 < 1.5:
                continue
            g = max(ground(*sd.at(s)) for s in (s0, (s0 + s1) / 2, s1))
            lim = max(g + 0.5, (above or {}).get(i, -99.0), (base if base is not None else -99.0) + 0.2)
            if (nseg >= 3 and k in (0, nseg - 1)) or (nseg == 1 and sd.L < 6.0):
                if top - 1.2 - lim > 2.0:            # solid brick at the ends, between the concrete piers
                    brick_panel(sd, s0 - 0.25, s1 + 0.25, lim - 0.3, top - 1.2)
                continue
            for zf in floors:
                if zf + 1.0 < lim or zf + 3.0 > top - 0.5:
                    continue
                ribbon(sd, s0, s1, zf)
    flat(pts, top, 'roof')
    return sides


# ---- 2. the main block, the upper box and the raised west end --------------------------------------------
MS = block(MAIN, ROOF, PARAPET, piers_every=11.0, skip=(3,),
           above={15: DECK_TOP + 0.7, 19: DECK_TOP + 0.7})
block(UPPER, UPPER_TOP, UPPER_TOP + 0.45, base=ROOF, floors=[ROOF + 0.4], piers_every=11.0)
WS = block(WEST, WEST_TOP, WEST_TOP + 0.4, base=ROOF, ribbons=False)
sd = WS[3]                         # a brick panel on the raised west end, facing west
a, b = sd.at(1.6, 0.03), sd.at(sd.L - 1.6, 0.03)
M.quad((*a, ROOF + 0.4), (*b, ROOF + 0.4), (*b, WEST_TOP - 0.5), (*a, WEST_TOP - 0.5), 'brick')


# ---- 3. the concrete towers: stairs, lifts and flues rising above the roof ------------------------------
def tower(x0, x1, y0, y1, top, panel=True):
    g = min(ground(x, y) for x in (x0, x1) for y in (y0, y1))
    M.box(x0, x1, y0, y1, g - 0.6, top, 'concrete_dk', skip=('B', 'T'))
    M.box(x0 - 0.12, x1 + 0.12, y0 - 0.12, y1 + 0.12, top, top + 0.3, 'coping', skip=('B',))
    if not panel:
        return
    for k, (p, q) in enumerate((((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))):
        sd = Side(p, q)
        if sd.L < 2.8:
            continue
        zb = max(ground(*sd.at(0)), ground(*sd.at(sd.L))) + 3.0
        zb = max(zb, top - 11.0)
        a, b = sd.at(0.6, 0.03), sd.at(sd.L - 0.6, 0.03)
        M.quad((*a, zb), (*b, zb), (*b, top - 1.4), (*a, top - 1.4), 'brick')


tower(-9.2, -5.4, -20.4, -15.6, 30.0)          # on the south front, between the two wings
tower(27.8, 31.4, -22.0, -15.6, 30.0)          # at the south-east corner
tower(-47.1, -44.1, -16.9, -12.6, 30.0)        # on the west front
tower(-6.4, -0.6, 19.8, 28.7, 30.0)            # at the north-west corner of the studios
tower(-5.6, -0.9, 7.8, 10.6, 33.4, panel=False)    # the tall flue
tower(27.2, 32.2, 3.4, 8.0, 33.4, panel=False)     # the plant shaft at the skylights' east end
tower(20.6, 23.4, -10.4, -7.8, 34.9, panel=False)  # the flue on the upper box


# ---- 4. the studios' north-light skylights and the glass spine between them ---------------------------
def skylight(x0, x1, y0, y1, zs, zn):
    """A saw-tooth skylight: a low concrete back to the south, a sloping roof, glass facing north."""
    wall(Vector((x0, y0)), Vector((x1, y0)), ROOF, zs, 'concrete')
    M.quad((x0, y0, zs), (x1, y0, zs), (x1, y1, zn), (x0, y1, zn), 'sky_roof')
    M.poly([(x0, y1, ROOF), (x0, y0, ROOF), (x0, y0, zs), (x0, y1, zn)], 'concrete')
    M.poly([(x1, y0, ROOF), (x1, y1, ROOF), (x1, y1, zn), (x1, y0, zs)], 'concrete')
    glass_band(Side((x1, y1), (x0, y1)), 0.3, x1 - x0 - 0.3, ROOF + 0.4, zn - 0.3, pane=1.8)


skylight(-4.5, 27.2, 2.0, 7.5, 29.4, 31.3)
skylight(-3.0, 31.0, 13.5, 19.5, 27.6, 29.8)
M.box(0.5, 31.5, 22.5, 25.8, ROOF, 28.3, 'concrete', skip=('B',))       # a clerestory to the north
for sd in (Side((31.5, 25.8), (0.5, 25.8)), Side((0.5, 22.5), (31.5, 22.5))):
    glass_band(sd, 0.6, sd.L - 0.6, ROOF + 0.35, 27.9, pane=1.8)
for y0, y1 in ((-4.5, 2.0), (7.5, 13.5), (19.5, 22.5)):                 # the glass spine
    M.box(5.6, 8.4, y0, y1, ROOF, 29.3, 'concrete', skip=('B', 'E', 'W'))
    for sd in (Side((8.4, y0), (8.4, y1)), Side((5.6, y1), (5.6, y0))):
        glass_band(sd, 0.2, sd.L - 0.2, ROOF + 0.3, 29.0, pane=1.6)


# ---- 5. the two low wings on the south side, and their open courts ------------------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'W': ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
}


def glyph_rects(ch):
    runs = []
    for r, line in enumerate(FONT[ch]):
        c = 0
        while c < 5:
            if line[c] == 'X':
                c0 = c
                while c < 5 and line[c] == 'X':
                    c += 1
                runs.append([c0, c, r, r + 1])
            else:
                c += 1
    merged = []
    for run in runs:
        for m in merged:
            if m[0] == run[0] and m[1] == run[1] and m[3] == run[2]:
                m[3] = run[3]
                break
        else:
            merged.append(run)
    return merged


def letters(side, s_mid, out, z_mid, text, U, mat='letters'):
    """Block letters on a wall, centred at s_mid."""
    length = len(text) * U * 6 - U
    st = s_mid - length / 2
    zt = z_mid + 3.5 * U
    for ch in text:
        if ch != ' ':
            for q0, q1, r0, r1 in glyph_rects(ch):
                p0, p1 = side.at(st + q0 * U, out), side.at(st + q1 * U, out)
                M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), mat)
        st += U * 6


def wing(deck, front_letters=None):
    """A low wing: concrete walls with a band of windows, a glass front onto its court under a dark band."""
    sides = block(deck, DECK_TOP, DECK_TOP + 0.6, floors=[0.3], inner=(3,), skip=(1,))
    fr = sides[1]
    g = max(ground(*fr.at(s)) for s in (0, fr.L / 2, fr.L))
    a, b = fr.at(0.6, 0.03), fr.at(fr.L - 0.6, 0.03)
    M.quad((*a, 3.3), (*b, 3.3), (*b, DECK_TOP + 0.45), (*a, DECK_TOP + 0.45), 'band')
    glass_band(fr, 0.8, fr.L - 0.8, g + 0.05, 3.1, pane=2.2)
    m = fr.L * 0.42
    M.quad((*fr.at(m - 1.5, 0.07), g), (*fr.at(m + 1.5, 0.07), g), (*fr.at(m + 1.5, 0.07), g + 2.6),
           (*fr.at(m - 1.5, 0.07), g + 2.6), 'door')
    if front_letters:
        letters(fr, m, 0.05, 4.1, front_letters[0], 0.1)
        letters(fr, m + 6.0, 0.05, 4.1, front_letters[1], 0.1)
    return sides


wing(W_DECK)
wing(E_DECK, ('MUSEUM OF ART', 'WSU'))


def planters(court, gap_s):
    """Low concrete planters with sagebrush round a court's open sides, with a gap for the walk in."""
    for i in (0, 1, 2):
        sd = Side(court[i], court[i + 1])
        spans = [(0.0, sd.L)] if i != 1 else [(0.0, gap_s - 2.0), (gap_s + 2.0, sd.L)]
        for s0, s1 in spans:
            n = max(1, int(math.ceil((s1 - s0) / 6.0)))
            for k in range(n):
                p0, p1 = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
                q = [sd.at(p0, 0.0), sd.at(p1, 0.0), sd.at(p1, -1.2), sd.at(p0, -1.2)]
                g = min(ground(*v) for v in q)
                gt = max(ground(*v) for v in q) + 0.9
                wall(q[0], q[1], g - 0.3, gt, 'planter')
                wall(q[1], q[2], g - 0.3, gt, 'planter')
                wall(q[2], q[3], g - 0.3, gt, 'planter')
                wall(q[3], q[0], g - 0.3, gt, 'planter')
                M.quad(*[(*v, gt) for v in q], 'planter')
                c = (q[0] + q[1] + q[2] + q[3]) / 4
                M.box(c.x - 0.7, c.x + 0.7, c.y - 0.7, c.y + 0.7, gt, gt + 0.8, 'shrub', skip=('B',))


planters(W_COURT, Side(W_COURT[1], W_COURT[2]).L * 0.5)
planters(E_COURT, Side(E_COURT[1], E_COURT[2]).L * 0.42)

# the sign wall by the walk, south of the east court: FINE ARTS CENTER over MUSEUM OF ART
sw = Side((-1.0, -37.6), (8.0, -38.1))
sg = min(ground(*sw.at(s)) for s in (0, sw.L))
p, q = sw.at(0), sw.at(sw.L)
P, Q = sw.at(0, -0.6), sw.at(sw.L, -0.6)
wall(p, q, sg - 0.3, sg + 1.5, 'stone')
wall(q, Q, sg - 0.3, sg + 1.5, 'stone')
wall(Q, P, sg - 0.3, sg + 1.5, 'stone')
wall(P, p, sg - 0.3, sg + 1.5, 'stone')
M.quad((*p, sg + 1.5), (*q, sg + 1.5), (*Q, sg + 1.5), (*P, sg + 1.5), 'coping')
letters(sw, sw.L / 2, 0.02, sg + 1.05, 'FINE ARTS CENTER', 0.075, 'frame')
letters(sw, sw.L / 2, 0.02, sg + 0.45, 'MUSEUM OF ART', 0.055, 'frame')


# ---- 6. the north entrance from the plaza at the top of the hill -----------------------------------
ent = MS[3]
gE = ground(*ent.at(ent.L / 2))
for s0, s1 in ((2.0, 6.2), (7.8, 12.0)):
    glass_band(ent, s0, s1, gE + 0.05, gE + 3.4, pane=1.4)
M.quad((*ent.at(6.3, 0.07), gE), (*ent.at(7.7, 0.07), gE), (*ent.at(7.7, 0.07), gE + 2.6), (*ent.at(6.3, 0.07), gE + 2.6), 'door')
a, b, A, B = ent.at(1.2), ent.at(ent.L - 1.2), ent.at(1.2, 3.2), ent.at(ent.L - 1.2, 3.2)
zc = gE + 4.4
wall(A, B, zc - 0.6, zc, 'concrete')
wall(a, A, zc - 0.6, zc, 'concrete')
wall(B, b, zc - 0.6, zc, 'concrete')
M.quad((*a, zc), (*b, zc), (*B, zc), (*A, zc), 'coping')
M.quad((*A, zc - 0.6), (*B, zc - 0.6), (*b, zc - 0.6), (*a, zc - 0.6), 'concrete')
for s in (1.6, ent.L - 1.6):
    c = ent.at(s, 2.8)
    M.box(c.x - 0.25, c.x + 0.25, c.y - 0.25, c.y + 0.25, ground(*c) - 0.3, zc - 0.6, 'concrete', skip=('B', 'T'))

# ---- 7. lamps along the south walk ---------------------------------------------------------------
for p in (Vector((-30.0, -36.5)), Vector((-9.0, -36.0)), Vector((22.0, -38.0))):
    g = ground(*p)
    M.box(p.x - 0.07, p.x + 0.07, p.y - 0.07, p.y + 0.07, g - 0.3, g + 3.6, 'post', skip=('B',))
    M.sphere((p.x, p.y, g + 3.85), 0.22, 'lamp')
# ---- 5. into a Blender mesh, turned to the map: texture positions and painted light --------
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
keys = list(MATS)
for pts, mat in M.faces:
    vs = [bm.verts.new((*world(p.x, p.y), p.z)) for p in pts]
    try:
        f = bm.faces.new(vs)
    except ValueError:
        continue
    f.material_index = keys.index(mat)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
bm.normal_update()
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}
for f in bm.faces:
    tile = MATS[keys[f.material_index]][0]
    if tile not in TILE:
        for l in f.loops:
            l[uvl].uv = (0.5, 0.5)
        continue
    tw, th = TILE[tile]
    n = f.normal
    if abs(n.z) > 0.97:
        tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        tx = Z.cross(n).normalized()
        ty = n.cross(tx).normalized()
    for l in f.loops:
        p = l.vert.co
        l[uvl].uv = (p.dot(tx) / tw, p.dot(ty) / th)

tree = BVHTree.FromBMesh(bm)
col = bm.loops.layers.float_color.new('Col')
DIRS = []
for i in range(24):
    zc = 1 - (i + 0.5) / 24
    r = math.sqrt(1 - zc * zc)
    ang = i * 2.39996
    DIRS.append(Vector((r * math.cos(ang), r * math.sin(ang), zc)))
HI = 16.0


def occlusion(p, n):
    t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
    t2 = n.cross(t1)
    hits = 0
    for d in DIRS:
        w = t1 * d.x + t2 * d.y + n * d.z
        if w.z < -0.2 and p.z < ground(p.x, p.y) + 0.5:
            hits += 1
            continue
        loc, *_ = tree.ray_cast(p + n * 0.05, w, 6.0)
        if loc is not None:
            hits += 1
    return 1 - hits / len(DIRS)


cache = {}
for f in bm.faces:
    kind = keys[f.material_index]
    tile = MATS[kind][0]
    for l in f.loops:
        p = l.vert.co
        if tile == 'lamp':
            l[col] = (1, 1, 1, 1)
            continue
        key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
        if key not in cache:
            cache[key] = occlusion(p, f.normal)
        ao = cache[key]
        h = min(max((p.z - ground(p.x, p.y)) / HI, 0), 1)   # height over the ground there
        s = h * h * (3 - 2 * h)
        if f.normal.z > 0.6:      # open to the sky: the roofs
            s = max(s, 0.8)
        light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
        shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
        c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
        wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
        tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
        c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
        if tile in ('brick', 'stone') and p.z < ground(p.x, p.y) + 1.2 and f.normal.z < 0.5:   # damp at the foot of the walls
            dd = min(max(1 - (p.z - ground(p.x, p.y)) / 1.2, 0), 1)
            c = Vector((c.x * (1 - 0.2 * dd), c.y * (1 - 0.12 * dd), c.z * (1 - 0.2 * dd)))
        if tile == 'glass':
            c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
        l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

me = bpy.data.meshes.new(STEM)
bm.to_mesh(me)
bm.free()
for i, k in enumerate(keys):
    tile, colour = MATS[k]
    if tile == 'lamp':
        m = bpy.data.materials.new(f'{STEM}_{i}_lamp')
    else:
        m = bpy.data.materials.new(f'{STEM}_{i}_paint_{tile}')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
obj = bpy.data.objects.new(STEM, me)
bpy.context.scene.collection.objects.link(obj)
me.color_attributes.active_color = me.color_attributes['Col']
me.calc_loop_triangles()
by = {}
for tri in me.loop_triangles:
    k = keys[tri.material_index]
    by[k] = by.get(k, 0) + 1
print('BY MATERIAL', by)
print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))

# Keep the build script inside the .blend, as the other landmarks do.
txt = bpy.data.texts.new(f'{STEM}_build.py')
txt.write(open(__file__).read())
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_normals=False, export_texcoords=True,
                          export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                          export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')
