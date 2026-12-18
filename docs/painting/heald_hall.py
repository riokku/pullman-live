# Builds Heald Hall for Pullman Live, remade from photos (decision 0106): its true shape, painted
# in the storybook style.
#
# Its outline is OpenStreetMap's, its heights come from the 2024 lidar survey, and its look from
# WSU's photo of it. It is a tall block of tan panels between white fins, on a slope:
#   - white fins standing out from every wall from the ground to just above the roof;
#   - tan panels between them, each with a dark green window on every floor, the windows
#     stepping from side to side up the building;
#   - red brick round the bottom floor where the ground falls away;
#   - a pale coping round the flat roof and a plant room on top.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). It's built square in its own frame
# (u along, v across) and turned about 3 degrees to sit on the outline.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I heald_hall.py <ground.json> <out.blend> <out.glb>
#   ground.json from node tools/landmark-footprint.mjs "Heald Hall" --grid 5
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/heald_hall.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
STEM = 'heald_hall'

bpy.ops.wm.read_factory_settings(use_empty=True)
Z = Vector((0, 0, 1))

# ---- the hall's own frame: u along (east), v across (north), turned 3 degrees ------------
TURN = math.radians(2.98)
CT, ST = math.cos(TURN), math.sin(TURN)


def world(u, v):
    return u * CT + v * ST, -u * ST + v * CT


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
    return ground(*world(u, v))


# ---- colours (linear) and materials -------------------------------------------------------
GLASS = (0.05, 0.16, 0.18)   # dark green-teal, blue enough to glow at night
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'fin': ('trim', (0.78, 0.78, 0.75)),              # the white fins
    'fin_side': ('trim', (0.66, 0.66, 0.63)),         # their sides, a shade darker
    'panel': ('trim', (0.55, 0.42, 0.26)),             # the tan panels
    'brick': ('brick', (0.3, 0.085, 0.05)),           # the red brick round the bottom floor
    'coping': ('trim', (0.72, 0.72, 0.69)),           # the roof's coping
    'roof': ('flat_roof', (0.55, 0.55, 0.52)),        # the flat roof
    'box': ('trim', (0.6, 0.58, 0.54)),               # the plant room
    'louvre': ('iron', (0.25, 0.25, 0.24)),           # its louvres
    'frame': ('trim', (0.07, 0.08, 0.07)),            # window frames
    'concrete': ('stone', (0.5, 0.48, 0.44)),         # steps and walls
    'rail': ('iron', (0.15, 0.15, 0.15)),             # handrails and lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.025, 0.06, 0.05)),     # rooms left dark at night
    'door': ('glass', (0.02, 0.05, 0.05)),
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
# ---- 1. the plan, in the hall's own frame (OpenStreetMap's outline, squared) ------------------
UA, UE, VS, VN = -22.9, 17.45, -21.83, 8.01
PV = [Vector(p) for p in ((UA, VS), (UE, VS), (UE, VN), (UA, VN))]
SIDES = [Side(PV[i], PV[(i + 1) % 4]) for i in range(4)]
TOP = 23.0                         # the parapet's top (the survey's roof is about 23 m)
ROOF = 22.6
FIN_TOP = 23.5
STOREY = 3.35
ROWS = [1.15 + STOREY * k for k in range(7)]   # each floor's window sill
WIN_H = 1.25
BASE = 4.2                         # the brick round the bottom floor stops here
FIN_W, FIN_D = 0.36, 0.7
BAY = 3.7


def foot(p):
    return ground_l(p.x, p.y) - 0.6


def bays(side):
    n = max(1, int(round(side.L / BAY)))
    w = side.L / n
    return [(k * w, (k + 1) * w) for k in range(n)]


def window(side, s0, s1, z0, z1, out=0.03):
    fa, fb = side.at(s0 - 0.07, out), side.at(s1 + 0.07, out)
    M.quad((*fa, z0 - 0.07), (*fb, z0 - 0.07), (*fb, z1 + 0.07), (*fa, z1 + 0.07), 'frame')
    ga, gb = side.at(s0, out + 0.02), side.at(s1, out + 0.02)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())
    m0, m1 = side.at((s0 + s1) / 2 - 0.03, out + 0.04), side.at((s0 + s1) / 2 + 0.03, out + 0.04)
    M.quad((*m0, z0), (*m1, z0), (*m1, z1), (*m0, z1), 'frame')


# ---- 2. the walls: tan panels between white fins -----------------------------------------------------
for si, sd in enumerate(SIDES):
    for k, (b0, b1) in enumerate(bays(sd)):
        p, q = sd.at(b0), sd.at(b1)
        gp, gq = ground_l(p.x, p.y), ground_l(q.x, q.y)
        g = max(gp, gq)
        # the panel, brick below BASE where the ground leaves the bottom floor showing
        if min(gp, gq) < BASE - 0.4:
            M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, BASE), (*p, BASE), 'brick')
            M.quad((*p, BASE), (*q, BASE), (*q, TOP), (*p, TOP), 'panel')
        else:
            M.quad((*p, gp - 0.6), (*q, gq - 0.6), (*q, TOP), (*p, TOP), 'panel')
        w = b1 - b0
        for r, z0 in enumerate(ROWS):
            if z0 < g + 0.5:
                continue
            left = (r + k + si) % 2 == 0          # the windows step from side to side up the wall
            s0 = b0 + FIN_W / 2 + 0.25 if left else b0 + w * 0.42
            s1 = s0 + w * 0.5
            s1 = min(s1, b1 - FIN_W / 2 - 0.25)
            window(sd, s0, s1, z0, z0 + WIN_H)
    # the fins, at every bay line and both corners
    for k, (b0, b1) in enumerate(bays(sd)):
        s = b0
        c = sd.at(s)
        g = ground_l(c.x, c.y)
        a, b = sd.at(s - FIN_W / 2, 0), sd.at(s + FIN_W / 2, 0)
        A, B = sd.at(s - FIN_W / 2, FIN_D), sd.at(s + FIN_W / 2, FIN_D)
        M.quad((*A, g - 0.6), (*B, g - 0.6), (*B, FIN_TOP), (*A, FIN_TOP), 'fin')
        M.quad((*a, g - 0.6), (*A, g - 0.6), (*A, FIN_TOP), (*a, FIN_TOP), 'fin_side')
        M.quad((*B, g - 0.6), (*b, g - 0.6), (*b, FIN_TOP), (*B, FIN_TOP), 'fin_side')
        M.quad((*a, FIN_TOP), (*A, FIN_TOP), (*B, FIN_TOP), (*b, FIN_TOP), 'fin')
        inner_a, inner_b = sd.at(s - FIN_W / 2, -0.3), sd.at(s + FIN_W / 2, -0.3)
        M.quad((*b, TOP), (*inner_b, TOP), (*inner_b, FIN_TOP), (*b, FIN_TOP), 'fin_side')
        M.quad((*inner_a, TOP), (*a, TOP), (*a, FIN_TOP), (*inner_a, FIN_TOP), 'fin_side')
        M.quad((*inner_b, TOP), (*inner_a, TOP), (*inner_a, FIN_TOP), (*inner_b, FIN_TOP), 'fin_side')
    # the coping and the parapet's inner face
    ai, bi = sd.at(0, -0.3), sd.at(sd.L, -0.3)
    M.quad((*sd.a, TOP), (*sd.b, TOP), (*bi, TOP), (*ai, TOP), 'coping')
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, TOP), (*bi, TOP), 'coping')
    band(sd.a, sd.b, TOP - 0.35, TOP, 0.06, 'coping', ends=False)

# the corner fins: a wider white post at each corner
for p in PV:
    g = ground_l(p.x, p.y)
    M.box(p.x - 0.4, p.x + 0.4, p.y - 0.4, p.y + 0.4, g - 0.6, FIN_TOP, 'fin', skip=('B',))

# ---- 3. the roof and its plant room ---------------------------------------------------------------
M.poly([(*p, ROOF) for p in (Vector((UA + 0.3, VS + 0.3)), Vector((UE - 0.3, VS + 0.3)), Vector((UE - 0.3, VN - 0.3)), Vector((UA + 0.3, VN - 0.3)))], 'roof')
M.box(-8.0, 10.0, -12.0, 6.0, ROOF, 26.6, 'box', skip=('B',))
M.box(-8.1, 10.1, -12.1, 6.1, 26.6, 26.85, 'coping', skip=('B',))
for (x0, y0), (x1, y1) in (((-8.0, -12.02), (10.0, -12.02)), ((10.0, 6.02), (-8.0, 6.02))):
    for k in range(5):
        z = 23.4 + k * 0.6
        M.quad((x0, y0, z), (x1, y1, z), (x1, y1, z + 0.3), (x0, y0, z + 0.3), 'louvre')

# ---- 4. the door on the low west side, with steps, and lamps ----------------------------------------
W = SIDES[3]                       # the west side runs north to south
s_door = W.L / 2
c = W.at(s_door)
g = ground_l(c.x, c.y)
a, b = W.at(s_door - 1.2, 0.05), W.at(s_door + 1.2, 0.05)
M.quad((*a, g), (*b, g), (*b, g + 2.6), (*a, g + 2.6), 'door')
M.box(UA - 2.2, UA, c.y - 2.0, c.y + 2.0, g - 0.4, g + 0.15, 'concrete', skip=('B',))
band(W.at(s_door - 1.8), W.at(s_door + 1.8), g + 2.8, g + 3.05, 1.6, 'fin', ends=True)
for v in (VS - 4.0, VN + 4.0):     # lamp posts at the west corners
    u = UA - 4.0
    gl = ground_l(u, v)
    M.box(u - 0.07, u + 0.07, v - 0.07, v + 0.07, gl, gl + 3.8, 'rail')
    M.sphere((u, v, gl + 4.05), 0.24, 'lamp')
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
