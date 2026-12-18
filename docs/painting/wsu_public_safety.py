# Builds the WSU Public Safety Building (the home of the WSU Police) for Pullman Live, remade from
# photos (decision 0113): its true shape, painted in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photos of it. It is a one-storey building on the east edge of campus by Southeast Olympia
# Avenue:
#   - red brick walls on a concrete base, with a band of grey metal siding above them up to the
#     eaves, small windows in the brick and strips of high windows in the siding;
#   - three sloping metal roofs with deep eaves lined in orange wood, as the survey shows: the north
#     and middle roofs meet in a valley, and the middle roof rises south to a high glass clerestory
#     over the lower south roof, with a raised clerestory box above that;
#   - the lobby's tall glass wall between concrete piers on the west front, under glulam beams
#     holding up the eaves, the entrance door and the PUBLIC SAFETY BUILDING sign on the brick;
#   - the radio mast on the roof, the flagpole with its flag, and lamps by the walk.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The building is square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I wsu_public_safety.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "WSU Public Safety Building" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/wsu_public_safety.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'wsu_public_safety'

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
    'brick': ('brick', (0.36, 0.085, 0.05)),          # the red brick
    'concrete': ('trim', (0.5, 0.49, 0.45)),          # the base and the piers
    'siding': ('siding', (0.4, 0.42, 0.43)),          # the grey metal siding
    'roof': ('flat_roof', (0.52, 0.53, 0.53)),        # the metal roofs
    'fascia': ('trim', (0.56, 0.57, 0.57)),           # the roofs' edges
    'soffit': ('wood', (0.5, 0.21, 0.06)),            # the orange wood under the eaves
    'glulam': ('wood', (0.6, 0.27, 0.07)),            # the glulam beams
    'frame': ('trim', (0.3, 0.31, 0.32)),             # grey window frames
    'letters': ('trim', (0.85, 0.85, 0.82)),          # the sign's white letters
    'pole': ('trim', (0.78, 0.78, 0.78)),             # the flagpole
    'red': ('trim', (0.45, 0.02, 0.03)),              # the flag
    'white': ('trim', (0.85, 0.85, 0.85)),
    'blue': ('trim', (0.03, 0.05, 0.2)),
    'mast': ('iron', (0.35, 0.36, 0.37)),             # the radio mast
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

# ---- 1. the plan (OpenStreetMap's outline) and the three roofs from the lidar survey -----------------
PLAN = [(-12.83, -6.52), (-17.23, -6.42), (-17.53, -16.72), (-10.93, -16.92), (-10.83, -20.92), (0.87, -21.62),
        (0.87, -20.42), (7.17, -20.72), (7.27, -19.42), (18.57, -19.72), (20.57, 25.68), (14.37, 26.08),
        (14.57, 31.68), (-2.03, 32.48), (-2.13, 26.68), (-10.83, 26.78)]
VALLEY, STEP, ANNEX = 8.0, -6.3, 26.4      # where the roofs meet: the valley, the clerestory step, the annex
EAVE = 1.5                                # the eaves' depth
BRICK_TOP = 3.3                           # the brick stops here; grey siding above


def roof_z(zone, y):
    """The top of each roof, sloping as the survey shows."""
    if zone == 'north':
        return 4.5 + (y - VALLEY) * (1.2 / 18.4)
    if zone == 'middle':
        return 4.5 + (VALLEY - y) * (1.6 / (VALLEY - STEP))
    if zone == 'south':
        return 4.7 - (STEP - y) * (0.5 / 14.6)
    return 4.8 + (y - ANNEX) * 0.05       # the low annex at the north end


def zone_at(y):
    return 'annex' if y > ANNEX else 'north' if y > VALLEY else 'middle' if y > STEP else 'south'


def area(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


assert area(PLAN) > 0


def clip_y(poly, lo, hi):
    """The part of a polygon between two lines of latitude."""
    def cut(pts, keep, yc):
        out = []
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            ia, ib = keep(a[1]), keep(b[1])
            if ia:
                out.append(a)
            if ia != ib:
                t = (yc - a[1]) / (b[1] - a[1])
                out.append((a[0] + (b[0] - a[0]) * t, yc))
        return out
    pts = cut(poly, lambda y: y >= lo, lo) if lo is not None else poly
    return cut(pts, lambda y: y <= hi, hi) if hi is not None else pts


def offset(poly, dist):
    """Each side pushed out by its own distance (dist(i) for the side from point i to i + 1)."""
    n = len(poly)
    lines = []
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        t = (b - a).normalized()
        nrm = Vector((t.y, -t.x))
        lines.append((a + nrm * dist(i), t))
    out = []
    for i in range(n):
        (p1, t1), (p2, t2) = lines[i - 1], lines[i]
        den = t1.x * t2.y - t1.y * t2.x
        if abs(den) < 1e-6:
            out.append(p2)
            continue
        s = ((p2.x - p1.x) * t2.y - (p2.y - p1.y) * t2.x) / den
        out.append(p1 + t1 * s)
    return out


def tris(pts):
    vs = [Vector((p[0], p[1], 0)) for p in pts]
    res = geometry.delaunay_2d_cdt([v.to_2d() for v in vs], [], [list(range(len(vs)))], 1, 1e-4, True)
    return res[0], res[2]


def roof(poly, zone, eave_of):
    """A sloping roof over its part of the plan: the metal top, the edge, and the wood underneath."""
    pts = offset(poly, eave_of)
    vs, faces = tris(pts)
    for tri in faces:
        M.poly([(vs[k].x, vs[k].y, roof_z(zone, vs[k].y)) for k in tri], 'roof')
        M.poly([(vs[k].x, vs[k].y, roof_z(zone, vs[k].y) - 0.35) for k in reversed(tri)], 'soffit')
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        za, zb = roof_z(zone, a.y), roof_z(zone, b.y)
        M.quad((a.x, a.y, za - 0.35), (b.x, b.y, zb - 0.35), (b.x, b.y, zb), (a.x, a.y, za), 'fascia')


# ---- 2. the roofs ----------------------------------------------------------------------------------
def on_cut(poly, i, y):
    a, b = poly[i], poly[(i + 1) % len(poly)]
    return abs(a[1] - y) < 1e-6 and abs(b[1] - y) < 1e-6


ZONES = {
    'south': clip_y(PLAN, None, STEP),
    'middle': clip_y(PLAN, STEP, VALLEY),
    'north': clip_y(PLAN, VALLEY, ANNEX),
    'annex': clip_y(PLAN, ANNEX, None),
}
for zone, poly in ZONES.items():
    def eave_of(i, poly=poly, zone=zone):
        if on_cut(poly, i, STEP):
            return 0.5 if zone == 'middle' else 0.0      # the middle roof's eave over the clerestory
        if on_cut(poly, i, VALLEY):
            return 0.0
        if on_cut(poly, i, ANNEX):
            return 0.6 if zone == 'north' else 0.0
        return EAVE
    roof(poly, zone, eave_of)


# ---- 3. the walls: concrete base, brick, grey siding up to the roofs -------------------------------
def top_at(p):
    return roof_z(zone_at(p.y), p.y) - 0.35


def wall_pieces(side):
    """The side split where it crosses from one roof to the next."""
    cuts = [0.0, side.L]
    for yc in (VALLEY, STEP, ANNEX):
        if (side.a.y - yc) * (side.b.y - yc) < 0:
            cuts.append((yc - side.a.y) / (side.b.y - side.a.y) * side.L)
    cuts.sort()
    return list(zip(cuts, cuts[1:]))


def wall_side(side):
    for s0, s1 in wall_pieces(side):
        mid = side.at((s0 + s1) / 2)
        zone = zone_at(mid.y)
        p, q = side.at(s0), side.at(s1)
        tp, tq = roof_z(zone, p.y) - 0.35, roof_z(zone, q.y) - 0.35
        gp, gq = ground(*p), ground(*q)
        M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, 0.6), (*p, 0.6), 'concrete')
        M.quad((*p, 0.6), (*q, 0.6), (*q, BRICK_TOP), (*p, BRICK_TOP), 'brick')
        M.quad((*p, BRICK_TOP), (*q, BRICK_TOP), (*q, tq), (*p, tp), 'siding')
    band(side.at(-0.05), side.at(side.L + 0.05), BRICK_TOP - 0.12, BRICK_TOP + 0.05, 0.06, 'fascia', ends=False)


def window(side, s0, s1, z0, z1, mat=None):
    fa, fb = side.at(s0 - 0.08, 0.03), side.at(s1 + 0.08, 0.03)
    M.quad((*fa, z0 - 0.08), (*fb, z0 - 0.08), (*fb, z1 + 0.08), (*fa, z1 + 0.08), 'frame')
    ga, gb = side.at(s0, 0.05), side.at(s1, 0.05)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), mat or lit())


SIDES = [Side(PLAN[i], PLAN[(i + 1) % len(PLAN)]) for i in range(len(PLAN))]
for sd in SIDES:
    wall_side(sd)

LOBBY = 15                    # the west front, its south end the lobby
SIGN = 0                      # the brick wall beside the lobby, facing north
lobby = SIDES[LOBBY]
lobby_s0 = (lobby.a.y - VALLEY) / (lobby.a.y - lobby.b.y) * lobby.L     # where the middle roof begins

for i, sd in enumerate(SIDES):
    if sd.L < 4.0 or i == SIGN:
        continue
    s_end = lobby_s0 if i == LOBBY else sd.L
    n = int((s_end - 2.0) // 5.5)
    for k in range(n):                              # small windows in the brick
        m = 2.0 + (s_end - 4.0) * (k + 0.5) / n
        window(sd, m - 0.7, m + 0.7, 1.1, 2.6)
    for s0, s1 in wall_pieces(sd):                   # strips of high windows in the siding
        if i == LOBBY and s1 > lobby_s0 + 0.1:
            continue
        lo = min(top_at(sd.at(s0)), top_at(sd.at(s1)))
        if lo - BRICK_TOP < 1.2 or s1 - s0 < 4.0:
            continue
        nseg = max(1, round((s1 - s0) / 7.0))
        w = (s1 - s0) / nseg
        for k in range(nseg):
            window(sd, s0 + k * w + 1.0, s0 + (k + 1) * w - 1.0, BRICK_TOP + 0.35, lo - 0.3)

# the lobby: tall glass between concrete piers, the door, glulam beams under the eaves
n = 5
w = (lobby.L - lobby_s0) / n
for k in range(n):
    s0, s1 = lobby_s0 + k * w + 0.45, lobby_s0 + (k + 1) * w - 0.45
    if k == n - 1:
        window(lobby, s0, s0 + 0.6, 0.6, top_at(lobby.at(s1)) - 0.25)
        M.quad((*lobby.at(s0 + 0.7, 0.06), ground(*lobby.at(s1))), (*lobby.at(s1, 0.06), ground(*lobby.at(s1))),
               (*lobby.at(s1, 0.06), 2.6), (*lobby.at(s0 + 0.7, 0.06), 2.6), 'door')
        window(lobby, s0 + 0.7, s1, 2.8, top_at(lobby.at(s1)) - 0.25)
        continue
    window(lobby, s0, s1, 0.6, top_at(lobby.at(s1)) - 0.25)
for k in range(n + 1):
    s = lobby_s0 + k * w
    pier(lobby, min(max(s, 0.3), lobby.L - 0.3), 0.8, 0.35, ground(*lobby.at(s)) - 0.3, top_at(lobby.at(s)), 'concrete')


def glulam(side, s, depth=EAVE + 0.35):
    """A glulam beam reaching out under the eave and past it, its end cut on a slant."""
    a, b = side.at(s - 0.16, 0.35), side.at(s + 0.16, 0.35)
    A, B = side.at(s - 0.16, depth), side.at(s + 0.16, depth)
    zt = top_at(side.at(s, depth))
    zb = zt - 0.75
    wall(A, B, zb + 0.45, zt, 'glulam')
    wall(a, A, zb, zt, 'glulam')
    wall(B, b, zb, zt, 'glulam')
    M.quad((*A, zb + 0.45), (*a, zb), (*b, zb), (*B, zb + 0.45), 'glulam')
    M.quad((*a, zt), (*A, zt), (*B, zt), (*b, zt), 'glulam')


for sd in (lobby, SIDES[9]):
    s_lo, s_hi = sorted(((sd.a.y - VALLEY) / (sd.a.y - sd.b.y) * sd.L, (sd.a.y - STEP) / (sd.a.y - sd.b.y) * sd.L))
    for k in range(6):
        glulam(sd, s_lo + (s_hi - s_lo) * (k + 0.5) / 6)

# the clerestory step between the middle and south roofs, facing south
x_w, x_e = (lobby.at(lobby.L * (lobby.a.y - STEP) / (lobby.a.y - lobby.b.y))).x, SIDES[9].at(SIDES[9].L * (STEP - SIDES[9].a.y) / (SIDES[9].b.y - SIDES[9].a.y)).x
step = Side((x_w, STEP), (x_e, STEP))
z_lo, z_hi = roof_z('south', STEP) - 0.05, roof_z('middle', STEP) - 0.35
wall(step.a, step.b, z_lo, z_hi, 'siding')
nseg = round(step.L / 4.0)
for k in range(nseg):
    s0, s1 = step.L * k / nseg + 0.3, step.L * (k + 1) / nseg - 0.3
    window(step, s0, s1, z_lo + 0.2, z_hi - 0.15)
# the step from the north roof down to the annex, facing north
a_w, a_e = ZONES['annex'][0], ZONES['annex'][-1]
xs = sorted(p[0] for p in ZONES['annex'] if abs(p[1] - ANNEX) < 1e-6)
wall(Vector((xs[-1], ANNEX)), Vector((xs[0], ANNEX)), roof_z('annex', ANNEX) - 0.05, roof_z('north', ANNEX) - 0.35, 'siding')

# the raised clerestory box over the south roof
CB = (-2.5, 8.5, -11.2, -7.0, 7.7)
x0, x1, y0, y1, zt = CB
zb = roof_z('south', y0) - 0.1
M.box(x0, x1, y0, y1, zb, zt, 'siding', skip=('B', 'T'))
M.box(x0 - 0.5, x1 + 0.5, y0 - 0.5, y1 + 0.5, zt, zt + 0.3, 'fascia', skip=())
for sd in (Side((x0, y0), (x1, y0)), Side((x1, y1), (x0, y1))):
    for k in range(3):
        window(sd, sd.L * k / 3 + 0.4, sd.L * (k + 1) / 3 - 0.4, zb + 1.0, zt - 0.4)
M.box(-6.5, -2.5, -10.6, -7.4, zb, 6.6, 'siding', skip=('B',))


# ---- 4. the sign by the lobby: PUBLIC SAFETY BUILDING in white block letters ------------------------
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'B': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'I': ['.XXX.', '..X..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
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


def letters(side, s_left, out, z_mid, text, U, mat='letters'):
    st = s_left
    zt = z_mid + 3.5 * U
    for ch in text:
        if ch != ' ':
            for q0, q1, r0, r1 in glyph_rects(ch):
                p0, p1 = side.at(st + q0 * U, out), side.at(st + q1 * U, out)
                M.quad((*p0, zt - r1 * U), (*p1, zt - r1 * U), (*p1, zt - r0 * U), (*p0, zt - r0 * U), mat)
        st += U * 6


sg = SIDES[SIGN]
M.quad((*sg.at(0.85, 0.04), 2.3), (*sg.at(1.15, 0.04), 2.3), (*sg.at(1.15, 0.04), 2.8), (*sg.at(0.85, 0.04), 2.8), 'red')
letters(sg, 1.3, 0.04, 2.68, 'PUBLIC SAFETY', 0.036)
letters(sg, 1.3, 0.04, 2.38, 'BUILDING', 0.028)


# ---- 5. the radio mast, the flagpole and the lamps ----------------------------------------------------
mx, my = 14.0, 16.0
zr = roof_z('north', my)
M.box(mx - 0.18, mx + 0.18, my - 0.18, my + 0.18, zr - 0.2, 10.4, 'mast', skip=('B',))
for z in (7.0, 9.0):
    M.box(mx - 0.9, mx + 0.9, my - 0.05, my + 0.05, z, z + 0.08, 'mast')
fx, fy = -19.5, 7.0
fg = ground(fx, fy)
M.box(fx - 0.07, fx + 0.07, fy - 0.07, fy + 0.07, fg - 0.3, fg + 11.0, 'pole', skip=('B',))
M.sphere((fx, fy, fg + 11.1), 0.12, 'pole', rings=3, segs=5)
FW, FH = 2.6, 1.4            # the flag, flying north from the pole


def flag_quad(u0, u1, v0, v1, mat, out):
    p0, p1 = (fx + out, fy + 0.1 + u0), (fx + out, fy + 0.1 + u1)
    zt = fg + 10.8
    if out > 0:
        M.quad((*p0, zt - v1), (*p1, zt - v1), (*p1, zt - v0), (*p0, zt - v0), mat)
    else:
        M.quad((*p1, zt - v1), (*p0, zt - v1), (*p0, zt - v0), (*p1, zt - v0), mat)


for out in (0.01, -0.01):
    flag_quad(0, FW, 0, FH, 'white', out * 0.5)
    for k in range(7):
        v0 = FH * 2 * k / 13
        u0 = FW * 0.4 if k < 4 else 0
        flag_quad(u0, FW, v0, v0 + FH / 13, 'red', out)
    flag_quad(0, FW * 0.4, 0, FH * 7 / 13, 'blue', out * 1.5)

for p in (Vector((-21.0, 1.5)), Vector((-20.0, 18.0))):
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
