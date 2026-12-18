# Builds the three Stephenson towers for Pullman Live, remade from photos (decision 0107): their
# true shape, painted in the storybook style. Stephenson North, South and East are the same
# design, so one script builds whichever is asked for.
#
# Their outlines are OpenStreetMap's, their heights come from the 2024 lidar survey, and their
# look from WSU's photo of them. Each is a square brick residence tower:
#   - orange-red brick, with deep brick piers running up every wall and standing above the
#     roof like a crown;
#   - between the piers, a column of windows, each with a grey concrete panel under it;
#   - a grey concrete band over the ground floor, which has its doors and dark windows;
#   - a flat roof with a long plant room in the middle.
#
# 1 unit = 1 m, origin at the OpenStreetMap outline's centre, +X east, +Y north, Z = 0 at the lowest
# ground under the outline's corners (where the map seats it). The towers are square to the map.
#
# Materials: tiles of the shared painted sheet ('..._paint_<tile>') with the painted light in the
# vertex colours, and lamps that glow at night. No picture of its own.
#
# usage: python -I stephenson_towers.py <ground.json> <out.blend> <out.glb> <north|south|east>
#   ground.json from node tools/landmark-footprint.mjs "Stephenson North" --grid 5 (or South, East)
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/stephenson_<tower>.glb
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB, TOWER = ARGS[:4]
STEM = 'stephenson_' + TOWER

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
GLASS = (0.06, 0.16, 0.2)
MATS = {  # key: (tile, colour); tile 'lamp' is a lamp
    'brick': ('brick', (0.44, 0.105, 0.05)),          # the orange-red brick
    'brick_lo': ('brick', (0.36, 0.085, 0.04)),       # the piers' sides, a shade darker
    'panel': ('trim', (0.42, 0.42, 0.4)),             # the grey concrete panels and band
    'panel_top': ('trim', (0.55, 0.55, 0.52)),        # their tops, catching the light
    'frame': ('trim', (0.08, 0.08, 0.08)),            # window frames
    'roof': ('flat_roof', (0.55, 0.55, 0.52)),        # the flat roof
    'box': ('trim', (0.46, 0.45, 0.42)),              # the plant room
    'louvre': ('iron', (0.22, 0.22, 0.22)),           # its louvres
    'post': ('iron', (0.12, 0.12, 0.12)),             # lamp posts
    'glass': ('glass', GLASS),
    'glass_dark': ('glass', (0.035, 0.09, 0.11)),     # rooms left dark at night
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
# ---- 1. the tower asked for: its square from OpenStreetMap's outline, its plant room from the survey
TOWERS = {   # x0, x1, y0, y1 of the tower; x0, x1, y0, y1 of the plant room on its roof
    'north': ((-10.1, 13.4, -8.7, 14.1), (-1.5, 5.5, -1.5, 9.5)),
    'south': ((-12.7, 9.7, -14.5, 8.4), (-3.5, 2.0, -10.0, 1.5)),
    'east': ((-6.5, 16.3, -11.4, 11.8), (-1.5, 9.5, -4.5, 2.5)),
}
(X0, X1, Y0, Y1), (PX0, PX1, PY0, PY1) = TOWERS[TOWER]
PV = [Vector(p) for p in ((X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1))]
SIDES = [Side(PV[i], PV[(i + 1) % 4]) for i in range(4)]
ROOF = 35.6
SLOT_TOP = 36.1                   # the window columns' tops, between the piers
PIER_TOP = 37.0                   # the piers rise above them (the survey's 37 m)
G_TOP = 4.4                       # the grey band over the ground floor
STOREY = 2.62
FLOORS = [G_TOP + 0.35 + STOREY * k for k in range(12)]
COLS = 7                          # window columns on each wall
PIER_W, PIER_D = 1.3, 0.55
PLANT_TOP = 43.0


def foot(p):
    return ground(p.x, p.y) - 0.6


def window(side, s0, s1, z0, z1, out):
    fa, fb = side.at(s0 - 0.07, out), side.at(s1 + 0.07, out)
    M.quad((*fa, z0 - 0.07), (*fb, z0 - 0.07), (*fb, z1 + 0.07), (*fa, z1 + 0.07), 'frame')
    ga, gb = side.at(s0, out + 0.02), side.at(s1, out + 0.02)
    M.quad((*ga, z0), (*gb, z0), (*gb, z1), (*ga, z1), lit())


# ---- 2. the walls ------------------------------------------------------------------------------------
for sd in SIDES:
    pitch = sd.L / COLS
    piers = [pitch * k for k in range(COLS + 1)]
    # the wall itself, set back between the piers: brick, the grey band, the ground floor
    n = max(1, int(math.ceil(sd.L / 4.0)))
    for i in range(n):
        p, q = sd.at(sd.L * i / n), sd.at(sd.L * (i + 1) / n)
        M.quad((*p, foot(p)), (*q, foot(q)), (*q, G_TOP - 0.5), (*p, G_TOP - 0.5), 'brick')
    band(sd.a, sd.b, G_TOP - 0.5, G_TOP + 0.4, PIER_D + 0.12, 'panel', ends=True)
    M.quad((*sd.a, G_TOP + 0.4), (*sd.b, G_TOP + 0.4), (*sd.b, SLOT_TOP), (*sd.a, SLOT_TOP), 'brick')
    # the slots' tops: a grey cap between the piers
    band(sd.a, sd.b, SLOT_TOP - 0.25, SLOT_TOP, 0.12, 'panel', ends=False)
    # the window columns: a window on every floor with its grey panel below
    for k in range(COLS):
        m = pitch * (k + 0.5)
        for z in FLOORS:
            window(sd, m - 0.55, m + 0.55, z + 0.8, z + 2.25, 0.02)
            a, b = sd.at(m - 0.62, 0.0), sd.at(m + 0.62, 0.0)
            A, B = sd.at(m - 0.62, 0.22), sd.at(m + 0.62, 0.22)
            M.quad((*A, z), (*B, z), (*B, z + 0.72), (*A, z + 0.72), 'panel')
            M.quad((*A, z + 0.72), (*B, z + 0.72), (*b, z + 0.72), (*a, z + 0.72), 'panel_top')
        # the ground floor: a dark window or a door under every other column
        g = ground(*sd.at(m))
        if g < G_TOP - 2.2:
            if k == COLS // 2:
                a, b = sd.at(m - 0.9, 0.03), sd.at(m + 0.9, 0.03)
                M.quad((*a, g), (*b, g), (*b, g + 2.4), (*a, g + 2.4), 'door')
            elif k % 2 == 1:
                window(sd, m - 0.8, m + 0.8, max(g + 0.8, 0.9), G_TOP - 0.9, 0.02)
    # the piers, from the band up to above the roof, their tops stepped back
    for k, s in enumerate(piers):
        w = PIER_W * (1.4 if k in (0, COLS) else 1.0)
        pier(sd, s, w, PIER_D, G_TOP + 0.4, PIER_TOP - 0.45, 'brick')
        pier(sd, s, w, PIER_D - 0.25, PIER_TOP - 0.45, PIER_TOP, 'brick')
        a, b = sd.at(s - w / 2, -0.34), sd.at(s + w / 2, -0.34)      # its back, above the roof
        M.quad((*b, ROOF), (*a, ROOF), (*a, PIER_TOP), (*b, PIER_TOP), 'brick')
        M.quad((*sd.at(s - w / 2), PIER_TOP), (*sd.at(s + w / 2), PIER_TOP), (*b, PIER_TOP), (*a, PIER_TOP), 'panel_top')
    d0, d1 = PIER_D - 0.24, 0.35                          # one cap over the corner, where two piers overlap
    M.poly([(*sd.at(-d0, d0), PIER_TOP + 0.01), (*sd.at(d1, d0), PIER_TOP + 0.01),
            (*sd.at(d1, -d1), PIER_TOP + 0.01), (*sd.at(-d0, -d1), PIER_TOP + 0.01)], 'panel_top')
    ai, bi = sd.at(0, -0.3), sd.at(sd.L, -0.3)          # the parapet's inner face
    M.quad((*bi, ROOF), (*ai, ROOF), (*ai, SLOT_TOP), (*bi, SLOT_TOP), 'brick')
    M.quad((*sd.a, SLOT_TOP), (*sd.b, SLOT_TOP), (*bi, SLOT_TOP), (*ai, SLOT_TOP), 'panel_top')

# ---- 3. the roof and its plant room -----------------------------------------------------------------
M.poly([(X0 + 0.3, Y0 + 0.3, ROOF), (X1 - 0.3, Y0 + 0.3, ROOF), (X1 - 0.3, Y1 - 0.3, ROOF), (X0 + 0.3, Y1 - 0.3, ROOF)], 'roof')
M.box(PX0, PX1, PY0, PY1, ROOF, PLANT_TOP, 'brick', skip=('B',))
M.box(PX0 - 0.1, PX1 + 0.1, PY0 - 0.1, PY1 + 0.1, PLANT_TOP, PLANT_TOP + 0.3, 'panel', skip=('B',))
long_x = (PX1 - PX0) > (PY1 - PY0)
for k in range(4):
    z = 38.0 + k * 1.1
    if long_x:
        for y in (PY0 - 0.02, PY1 + 0.02):
            a, b = (PX0 + 1.0, y), (PX1 - 1.0, y)
            if y > PY0:
                a, b = b, a
            M.quad((*a, z), (*b, z), (*b, z + 0.5), (*a, z + 0.5), 'louvre')
    else:
        for x in (PX0 - 0.02, PX1 + 0.02):
            a, b = (x, PY1 - 1.0), (x, PY0 + 1.0)
            if x > PX0:
                a, b = b, a
            M.quad((*a, z), (*b, z), (*b, z + 0.5), (*a, z + 0.5), 'louvre')

# ---- 4. lamps by the doors -----------------------------------------------------------------------------
for sd in SIDES:
    m = sd.L * (COLS // 2 + 0.5) / COLS
    c = sd.at(m)
    if ground(c.x, c.y) > G_TOP - 2.2:
        continue
    for ds in (-3.0, 3.0):
        p = sd.at(m + ds, 3.5)
        g = ground(p.x, p.y)
        M.box(p.x - 0.07, p.x + 0.07, p.y - 0.07, p.y + 0.07, g, g + 3.6, 'post')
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
HI = 15.0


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
