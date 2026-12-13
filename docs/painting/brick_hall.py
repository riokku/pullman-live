# Paints a flat-coloured brick building in the approved storybook style (decision 0010) using the
# shared painted sheet (decision 0011), so it needs no picture of its own:
#
#   - storybook shapes: bigger windows with chunky frames and sills, taller spires, towers leaning
#     a degree or so as one solid piece, walls gently puffed and wonky, roofs that sag, reach out
#     further and have a thick cream edge, soft bevelled edges, and ivy climbing two walls;
#   - each surface repeats a tile of the shared sheet (brick, stone, trim, slate...), picked by
#     its material name ending in _paint_<tile>;
#   - the painted light lives in the vertex colours: warm tops, cool blue-violet shade in corners
#     and near the ground, damp at the foot of the walls and broad warm and cool washes;
#   - about a third of the panes are a darker teal, so those rooms stay dark at night.
#
# It reads the building's parts by name: objects with "window" in their name are windows, with
# "tower" towers; materials are read by the words in their names (brick, stone, roof, glass...).
# usage: python -I brick_hall.py <flat model .blend> <out.blend> <out.gltf> <stem> [grid across grid up]
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix, noise, kdtree
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, out_blend, out_gltf, STEM = ARGS[:4]
# Optional: a coarser bending grid (metres across, metres up) for big halls with hundreds of
# windows, to stay near the triangle budget. The first halls used the default, 7 and 4.
GRID_XY, GRID_Z = (float(ARGS[4]), float(ARGS[5])) if len(ARGS) >= 6 else (7.0, 4.0)
# SHOPFRONTS=1 in the environment: downtown shops, where ivy keeps off any wall with ground-floor windows.
SHOPFRONTS = __import__('os').environ.get('SHOPFRONTS') == '1'
WOBBLE_XY, WOBBLE_Z = 22 * max(1.0, GRID_XY / 7), 30 * max(1.0, GRID_Z / 4)
bpy.ops.wm.open_mainfile(filepath=src)
rand = random.Random(sum(map(ord, STEM)))
Z = Vector((0, 0, 1))

# Each tile's size in metres, as on the sheet (docs/painting/painted_sheet.py).
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6)}

# Storybook colours (linear), by what the old material was. None keeps the old colour, a little richer.
GLASS = (0.06, 0.16, 0.2)
ROLES = [  # (word in the old material's name, tile, colour)
    ('glass', 'glass', GLASS), ('window', 'glass', GLASS),
    ('door', 'wood', (0.2, 0.08, 0.035)),
    ('iron', 'iron', (0.05, 0.05, 0.06)),
    ('tile', 'slate', None),   # roof tiles: slate shapes in their own colour
    ('roof_dark', 'slate', (0.13, 0.14, 0.19)),
    ('roof', 'slate', (0.2, 0.22, 0.29)),
    ('brick_dark', 'brick', (0.24, 0.06, 0.035)), ('brick', 'brick', (0.33, 0.085, 0.05)),
    ('plinth', 'stone', (0.62, 0.52, 0.36)), ('stone', 'stone', (0.62, 0.52, 0.36)),
    ('light_flat', 'flat_roof', (0.56, 0.52, 0.45)), ('flat', 'flat_roof', (0.42, 0.39, 0.35)),   # a wing's flat roof
]
FALLBACK = ('trim', None)


def role_of(name):
    name = name.replace('_windowless', '')
    if name.startswith(STEM + '_'):   # only the part after the building's own name says what it is ("grand_arched_brick_trim" is trim)
        name = name[len(STEM) + 1:]
    for word, tile, colour in ROLES:
        if word in name:
            return tile, colour
    return FALLBACK


def tinted(c):
    """Clearly coloured rather than grey: the channels differ by more than a third of their mean."""
    mean = sum(c[:3]) / 3
    return mean > 0 and (max(c[:3]) - min(c[:3])) / mean > 0.35


def richer(c):
    """A little more colour and warmth, and lighter to make up for the painted shade."""
    grey = sum(c[:3]) / 3
    rgb = [grey + (x - grey) * 1.25 for x in c[:3]]
    rgb = [rgb[0] * 1.06, rgb[1] * 1.0, rgb[2] * 0.92]
    return tuple(min(1.0, max(0.0, x * 1.18)) for x in rgb)


# ---- gather everything into one object, remembering where each face came from ----
for o in list(bpy.data.objects):
    if o.type != 'MESH' or 'guide' in o.name:
        bpy.data.objects.remove(o)
objects = [o for o in bpy.data.objects]
for o in objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = objects[0]
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# A roof with slopes keeps its flat top in slate too; only a wholly flat roof gets the flat-roof tile.
# Sloped tile awnings over a shop's windows don't count when the building's own roof is flat (Rancho Viejo).
def roof_word(name):
    name = name.replace('_windowless', '')
    if name.startswith(STEM + '_'):
        name = name[len(STEM) + 1:]
    return next((w for w, t, c in ROLES if w in name), None)


roof_words, sloped_words = set(), set()
for o in objects:
    o.data.calc_loop_triangles()
    for t in o.data.loop_triangles:
        m = o.data.materials[t.material_index] if o.data.materials else None
        if m and role_of(m.name)[0] == 'slate':
            roof_words.add(roof_word(m.name))
            if t.normal.z < 0.995:   # a shallow hip roof (Nye Street's is about 10 degrees) still counts as sloped
                sloped_words.add(roof_word(m.name))
HAS_SLOPES = bool(sloped_words - {'tile'}) or (bool(sloped_words) and roof_words <= {'tile'})
# The lowest roof edge of the main building (not its towers): flat caps above it are part of the roof.
ROOF_EAVE = 1e9
for o in objects:
    if 'tower' in o.name or not o.data.materials:
        continue
    for poly in o.data.polygons:
        if role_of(o.data.materials[poly.material_index].name)[0] == 'slate':
            ROOF_EAVE = min(ROOF_EAVE, min((o.matrix_world @ o.data.vertices[i].co).z for i in poly.vertices))

bm_all = bmesh.new()
new_materials = {}   # (tile, colour) -> index
mat_list = []
part_of_face = []    # 'body', 'window', 'tower'
for o in objects:
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(o.matrix_world)
    kind = 'window' if 'window' in o.name else 'tower' if ('tower' in o.name) else 'body'
    for f in bm.faces:
        old = me.materials[f.material_index] if me.materials else None
        old_name = old.name if old else 'trim'
        tile, colour = role_of(old_name)
        if tile == 'trim' and HAS_SLOPES and f.normal.z > 0.97 and f.calc_center_median().z > ROOF_EAVE + 0.5 and kind == 'body':   # a flat cap on top of a sloped roof is roof
            tile, colour = 'slate', ROLES[[r[0] for r in ROLES].index('roof')][2]
        if tile == 'slate' and f.normal.z > 0.97 and not HAS_SLOPES:
            tile, colour = 'flat_roof', (0.42, 0.39, 0.35)
        base = old.diffuse_color if old else (0.8, 0.75, 0.65, 1)
        try:
            base = old.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
        except Exception:
            pass
        if tile == 'slate' and (colour is None or tinted(base)):   # a green, brown or red roof keeps its colour, a little lighter
            colour = tuple(min(1.0, x * 1.15) for x in base[:3])
        elif colour is None:
            colour = richer(base)
        elif tile == 'brick' and base[1] > 0.4 * base[0]:   # tan or buff brick (more yellow than red) keeps its own colour
            if base[2] < 0.2 * base[0]:   # a strong orange: calm it a quarter of the way to grey first, or it glares
                grey = sum(base[:3]) / 3
                base = [x + (grey - x) * 0.25 for x in base[:3]]
            colour = richer(base)
        elif tile == 'wood' and sum(base[:3]) / 3 > 0.6:   # a white-painted door stays white
            colour = richer(base)
        key = (tile, tuple(round(x, 3) for x in colour))
        if key not in new_materials:
            new_materials[key] = len(mat_list)
            mat_list.append(key)
        f.material_index = new_materials[key]
    tmp = bpy.data.meshes.new('tmp')
    bm.to_mesh(tmp)
    bm.free()
    # append into bm_all, tagging parts
    before = len(bm_all.faces)
    bm_all.from_mesh(tmp)
    bm_all.faces.ensure_lookup_table()
    part_of_face += [kind] * (len(bm_all.faces) - before)
    bpy.data.meshes.remove(tmp)

for o in objects:
    bpy.data.objects.remove(o)

bm = bm_all


# A many-sided face that bends inwards (a flat roof with the courtyards cut out of it) would fold
# the wrong way once it is cut and bent below, so split those into triangles first.
def is_concave(f):
    n = f.normal
    vs = [v.co for v in f.verts]
    return any((vs[i] - vs[i - 1]).cross(vs[(i + 1) % len(vs)] - vs[i]).dot(n) < -1e-6 for i in range(len(vs)))


bm.normal_update()
if any(len(f.verts) > 4 and is_concave(f) for f in bm.faces):
    KINDS = ['body', 'window', 'tower']
    kind_layer = bm.faces.layers.int.new('kind')   # the new triangles keep their face's kind
    bm.faces.ensure_lookup_table()
    for f, k in zip(bm.faces, part_of_face):
        f[kind_layer] = KINDS.index(k)
    concave = [f for f in bm.faces if len(f.verts) > 4 and is_concave(f)]
    bmesh.ops.triangulate(bm, faces=concave, quad_method='BEAUTY', ngon_method='EAR_CLIP')
    bm.faces.ensure_lookup_table()
    part_of_face = [KINDS[f[kind_layer]] for f in bm.faces]
bm.faces.ensure_lookup_table()
part = bm.faces.layers.int.new('part')   # 0 body, 1 window bits
rigid = bm.faces.layers.int.new('rigid') # 0 bends with the walls, i + 1: tower i, moved as a solid
bm.faces.ensure_lookup_table()
for f, k in zip(bm.faces, part_of_face):
    f[part] = 1 if k == 'window' else 0
tile_of = lambda f: mat_list[f.material_index][0]

# Loose pieces: windows (with their frames) and towers.
def loose_pieces(faces):
    faces = set(faces)
    pieces = []
    while faces:
        seed = faces.pop()
        stack, piece = [seed], [seed]
        while stack:
            f = stack.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g in faces:
                        faces.remove(g); stack.append(g); piece.append(g)
        pieces.append(piece)
    return pieces


def piece_box(piece):
    vs = {v for f in piece for v in f.verts}
    lo = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
    hi = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
    return vs, lo, hi


bm.verts.ensure_lookup_table()
all_v = bm.verts
LO = Vector((min(v.co.x for v in all_v), min(v.co.y for v in all_v), min(v.co.z for v in all_v)))
HI = Vector((max(v.co.x for v in all_v), max(v.co.y for v in all_v), max(v.co.z for v in all_v)))
CENTRE = (LO + HI) / 2
CENTRE.z = 0
SIZE = HI - LO

# Windows that already have trim round them (small trim pieces touching the pane) keep theirs.
TRIM_BOXES = []
for piece in loose_pieces([f for f in bm.faces if f[part] == 0 and tile_of(f) == 'trim']):
    _, lo, hi = piece_box(piece)
    if (hi - lo).length < 8:
        TRIM_BOXES.append((lo, hi))
def has_trim(lo, hi):
    m = 0.25
    return any(a.x - m < hi.x and lo.x - m < b.x and a.y - m < hi.y and lo.y - m < b.y and a.z - m < hi.z and lo.z - m < b.z
               for a, b in TRIM_BOXES)
# 1. Bigger windows: every small loose piece with glass grows 15% in its own wall's plane.
grown = 0
for piece in loose_pieces(bm.faces):
    if not any(tile_of(f) == 'glass' for f in piece):
        continue
    vs, lo, hi = piece_box(piece)
    if (hi - lo).length > 6 or has_trim(lo, hi):   # a window in its own trim stays the size of its frame
        continue
    n = sum((f.normal * f.calc_area() for f in piece if tile_of(f) == 'glass'), Vector())
    if n.length < 1e-6:
        continue
    n.normalize()
    mid = (lo + hi) / 2
    for v in vs:
        d = v.co - mid
        out = n * d.dot(n)
        v.co = mid + out + (d - out) * 1.15 + n * 0.03
    for f in piece:
        f[part] = 1
    grown += 1

# Where the towers are (from the *tower* objects), so their rounded walls get no flat frames.
TOWER_BOXES = []
for piece in loose_pieces([f for f, k in zip(bm.faces, part_of_face) if k == 'tower']):
    _, lo, hi = piece_box(piece)
    TOWER_BOXES.append((lo, hi))
def on_tower(c):
    # within the tower's round outline (with a little room for the window sitting proud of it)
    for lo, hi in TOWER_BOXES:
        mid = (lo + hi) / 2
        r = max(hi.x - lo.x, hi.y - lo.y) / 2
        if lo.z < c.z < hi.z and Vector((c.x - mid.x, c.y - mid.y)).length < r + 0.3:
            return True
    return False

# Some rooms dark at night: about a third of the panes are painted a darker teal, which the map
# leaves unlit (LIT_GLASS_BLUE in src/paintedSheet.ts).
DARK_GLASS = ('glass', (0.03, 0.08, 0.1))
if DARK_GLASS not in new_materials:
    new_materials[DARK_GLASS] = len(mat_list); mat_list.append(DARK_GLASS)
for pane in loose_pieces([f for f in bm.faces if tile_of(f) == 'glass']):
    if rand.random() < 0.35:
        for f in pane:
            f.material_index = new_materials[DARK_GLASS]

# 1b. Chunky frames and sills for bare windows (a glass pane with nothing round it).
FRAME_COLOUR = (0.72, 0.6, 0.42)
fkey = ('trim', FRAME_COLOUR)
if fkey not in new_materials:
    new_materials[fkey] = len(mat_list); mat_list.append(fkey)
FRAME = new_materials[fkey]
framed = 0
for piece in loose_pieces([f for f in bm.faces if f[part] == 1]):
    if not all(tile_of(f) == 'glass' for f in piece):
        continue
    vs, lo, hi = piece_box(piece)
    n = sum((f.normal * f.calc_area() for f in piece), Vector())
    if n.length < 1e-6 or abs(n.normalized().z) > 0.3:
        continue
    n = n.normalized()
    side = Z.cross(n).normalized()
    mid = (lo + hi) / 2
    if on_tower(mid) or has_trim(lo, hi):
        continue
    half_w = max(abs((v.co - mid).dot(side)) for v in vs)
    half_h = (hi.z - lo.z) / 2
    if half_w < 0.2 or half_h < 0.2:
        continue
    back = mid - n * 0.015
    fw, fh = half_w + 0.16, half_h + 0.16
    corners = [back + side * a * fw + Z * b * fh for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    vv = [bm.verts.new(c) for c in corners]
    f = bm.faces.new(vv); f.material_index = FRAME; f[part] = 1
    if (f.normal - n).length > 1: f.normal_flip()
    # sill: a chunky ledge under the window, sticking out and tipped a little forward
    sw = half_w + 0.3
    z0 = mid.z - fh
    a0 = mid - n * 0.03 + Z * (z0 - mid.z)
    sill = [a0 - side * sw, a0 + side * sw, a0 + side * sw + n * 0.24 - Z * 0.09, a0 - side * sw + n * 0.24 - Z * 0.09]
    front = [sill[3], sill[2], sill[2] - Z * 0.12, sill[3] - Z * 0.12]
    for quad in (sill,):
        vv = [bm.verts.new(c) for c in quad]
        g = bm.faces.new(vv); g.material_index = FRAME; g[part] = 1
        g.normal_update()
        want = Z if quad is sill else n
        if g.normal.dot(want) < 0: g.normal_flip()
    framed += 1
bm.faces.ensure_lookup_table()

# 2. Towers: each loose cluster from a *tower* object becomes rigid; its pointed roof gets taller.
tower_faces = [f for f, k in zip(bm.faces, part_of_face) if k == 'tower' and f[part] != 1]
window_pieces = [p for p in loose_pieces([f for f in bm.faces if f[part] == 1])]
# Pieces whose footprints touch belong to the same tower; merge until nothing changes.
clusters = []
for piece in loose_pieces(tower_faces):
    _, lo, hi = piece_box(piece)
    clusters.append({'lo': lo, 'hi': hi, 'faces': list(piece)})
merged = True
while merged:
    merged = False
    for a in range(len(clusters)):
        for b in range(a + 1, len(clusters)):
            A, B = clusters[a], clusters[b]
            if A['lo'].x - 1 < B['hi'].x and B['lo'].x - 1 < A['hi'].x and A['lo'].y - 1 < B['hi'].y and B['lo'].y - 1 < A['hi'].y:
                A['faces'] += B['faces']
                A['lo'] = Vector(map(min, A['lo'], B['lo'])); A['hi'] = Vector(map(max, A['hi'], B['hi']))
                del clusters[b]; merged = True; break
        if merged:
            break
towers = []
for i, cl in enumerate(clusters):
    vs, lo, hi = piece_box(cl['faces'])
    # A spire (a roof piece that narrows to a point) gets 30% taller. Flat or boxy tower roofs stay.
    for spire in loose_pieces([f for f in cl['faces'] if tile_of(f) == 'slate']):
        svs, slo, shi = piece_box(spire)
        top = [v for v in svs if v.co.z > shi.z - 0.3]
        spread = max(max(v.co.x for v in top) - min(v.co.x for v in top), max(v.co.y for v in top) - min(v.co.y for v in top))
        if shi.z - slo.z > 2.0 and spread < 0.6:
            for v in svs:
                v.co.z = slo.z + (v.co.z - slo.z) * 1.3
    vs, lo, hi = piece_box(cl['faces'])
    for f in cl['faces']:
        f[rigid] = i + 1
    for wp in window_pieces:   # windows on the tower lean with it
        _, wlo, whi = piece_box(wp)
        c = (wlo + whi) / 2
        if lo.x - 0.6 < c.x < hi.x + 0.6 and lo.y - 0.6 < c.y < hi.y + 0.6 and lo.z < c.z < hi.z:
            for f in wp:
                f[rigid] = i + 1
    height = hi.z - lo.z
    angle = min(math.radians(1.6), 0.55 / max(height, 1))
    towers.append({'faces': cl['faces'], 'verts': vs, 'anchor': Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)),
                   'lean': Matrix.Rotation(angle, 4, Vector((rand.uniform(-1, 1), rand.uniform(-1, 1), 0)).normalized())})

# 2b. Chunky roofs: the eaves reach out further, and every roof gets a thick edge, painted cream.
EAVE_KEY = ('trim', (0.7, 0.58, 0.4))
if EAVE_KEY not in new_materials:
    new_materials[EAVE_KEY] = len(mat_list); mat_list.append(EAVE_KEY)
EAVE = new_materials[EAVE_KEY]
roof_faces = [f for f in bm.faces if f[part] == 0 and f[rigid] == 0 and tile_of(f) == 'slate']
edges = [e for e in {e for f in roof_faces for e in f.edges} if any(g not in roof_faces for g in e.link_faces)]
bmesh.ops.split_edges(bm, edges=edges)
roof_set = set(roof_faces)
for piece in loose_pieces(roof_faces):
    vs, lo, hi = piece_box(piece)
    for v in vs:
        if v.co.z > lo.z + 0.3:
            continue
        hn = sum((Vector((f.normal.x, f.normal.y, 0)) for f in v.link_faces if f in roof_set), Vector())
        if hn.length > 0.2:
            v.co += hn.normalized() * 0.5 - Z * 0.12
roof_before = {v: v.co.copy() for f in roof_faces for v in f.verts}
made = bmesh.ops.solidify(bm, geom=roof_faces, thickness=0.3)
# The tip of a cone roof can be thrown far out by the thickening: keep every new corner within
# the roof's thickness of the roof it came from.
kd = kdtree.KDTree(len(roof_before))
for i, co in enumerate(roof_before.values()):
    kd.insert(co, i)
kd.balance()
for v in {v for g in made['geom'] if isinstance(g, bmesh.types.BMFace) for v in g.verts}:
    if v in roof_before:
        continue
    near, _, dist = kd.find(v.co)
    if dist > 0.45:
        v.co = near + (v.co - near).normalized() * 0.3
for f in [g for g in made['geom'] if isinstance(g, bmesh.types.BMFace)]:
    if f not in roof_set:
        f[part] = 0
        if abs(f.normal.z) < 0.5:   # the edge band; the underside keeps the roof's own colour
            f.material_index = EAVE
bm.faces.ensure_lookup_table()

# 3. Cut the body into a grid, so the painted light has corners to sit on.
body = [f for f in bm.faces if f[part] == 0 and f.calc_area() > 3.0]
geom = list(body) + list({e for f in body for e in f.edges}) + list({v for f in body for v in f.verts})
def cut(co, no):
    global geom
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
    geom = [g for g in geom if g.is_valid] + [g for g in r['geom'] if g.is_valid]
    geom = list(set(geom))
step_z = GRID_Z
for k in range(1, int(HI.z / step_z) + 1):
    cut(Vector((0, 0, k * step_z)), Z)
for axis, size in ((Vector((1, 0, 0)), SIZE.x), (Vector((0, 1, 0)), SIZE.y)):
    n = max(2, int(size / GRID_XY))
    for k in range(1, n):
        co = LO + axis * (size * k / n)
        cut(co, axis)
bm.faces.ensure_lookup_table()

# 4. Soft edges: bevel the sharp edges of walls, roofs and trim (not windows).
sharp = [e for e in bm.edges if len(e.link_faces) == 2 and all(f[part] != 1 and f.calc_area() > 1.0 for f in e.link_faces)
         and e.calc_face_angle(0) > math.radians(40) and e.calc_length() > 0.8]
bevelled = bmesh.ops.bevel(bm, geom=sharp, offset=0.07, segments=1, affect='EDGES', profile=0.5, clamp_overlap=True)
# each new edge face takes the colour of its biggest neighbour, not whichever colour came first in the model
new_faces = set(bevelled['faces'])
for f in new_faces:
    around = [g for e in f.edges for g in e.link_faces if g not in new_faces]
    if around:
        f.material_index = max(around, key=lambda g: g.calc_area()).material_index
bm.faces.ensure_lookup_table()

# 5. Bend: walls wonky and gently puffed, leaning in a little; roofs sag between their ends.
roof_vs = {v for f in bm.faces if f[part] == 0 and tile_of(f) in ('slate',) for v in f.verts}
R_LO = min((v.co.z for v in roof_vs), default=HI.z)
R_HI = max((v.co.z for v in roof_vs), default=HI.z)
SAG = 0.012 * max(SIZE.x, SIZE.y)


def bend(p, on_roof=False):
    q = p.copy()
    h = max(q.z, 0) / max(HI.z, 1)
    # lean in a touch towards the top
    q.x = CENTRE.x + (q.x - CENTRE.x) * (1 - 0.02 * h)
    q.y = CENTRE.y + (q.y - CENTRE.y) * (1 - 0.02 * h)
    # wonky, puffed walls: a slow wobble that grows from the ground up
    # (on a coarser grid the wobble is wider too, so the windows stay on the walls between cuts)
    w = noise.noise_vector(Vector((q.x / WOBBLE_XY, q.y / WOBBLE_XY, q.z / WOBBLE_Z + 7.3)))
    q.x += w.x * 0.45 * min(1, h * 2.5)
    q.y += w.y * 0.45 * min(1, h * 2.5)
    # roof sag: most along the middle of the building, most at the ridge
    if on_roof and R_HI - R_LO > 0.5:
        tx = (q.x - LO.x) / max(SIZE.x, 1)
        ty = (q.y - LO.y) / max(SIZE.y, 1)
        up = (q.z - R_LO) / (R_HI - R_LO)
        q.z -= SAG * math.sin(math.pi * min(max(tx, 0), 1)) * math.sin(math.pi * min(max(ty, 0), 1)) * up
    return q

tower_verts = {}
for i, t in enumerate(towers):
    a = t['anchor']; moved = bend(a)
    m = Matrix.Translation(moved) @ t['lean'] @ Matrix.Translation(-a)
    for v in {v for f in bm.faces if f[rigid] == i + 1 for v in f.verts}:
        tower_verts[v] = m
roof_now = {v for f in bm.faces if f[part] == 0 and tile_of(f) == 'slate' for v in f.verts}
for v in bm.verts:
    if v in tower_verts:
        v.co = tower_verts[v] @ v.co
    else:
        v.co = bend(v.co, v in roof_now)
bm.normal_update()

# 6. Texture positions: each face counts tiles across its own plane (walls: along and up; roofs: along the eave and up the slope).
uv = bm.loops.layers.uv.new('UVMap')
for f in bm.faces:
    n = f.normal
    tile = tile_of(f)
    tw, th = TILE[tile]
    if abs(n.z) > 0.97:
        t, b = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        t = Z.cross(n).normalized()
        b = n.cross(t).normalized()
    for l in f.loops:
        p = l.vert.co
        l[uv].uv = (p.dot(t) / tw, p.dot(b) / th)

# 7. Painted light in the vertex colours.
tree = BVHTree.FromBMesh(bm)
col = bm.loops.layers.float_color.new('Col')
DIRS = []
for i in range(24):  # cosine-ish hemisphere directions (golden spiral)
    zc = 1 - (i + 0.5) / 24
    r = math.sqrt(1 - zc * zc)
    a = i * 2.39996
    DIRS.append(Vector((r * math.cos(a), r * math.sin(a), zc)))


def occlusion(p, n):
    t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
    t2 = n.cross(t1)
    hits = 0
    for d in DIRS:
        w = t1 * d.x + t2 * d.y + n * d.z
        if w.z < -0.2 and p.z < 0.3:   # the ground
            hits += 1; continue
        loc, *_ = tree.ray_cast(p + n * 0.05, w, 3.5)
        if loc is not None:
            hits += 1
    return 1 - hits / len(DIRS)

cache = {}
for f in bm.faces:
    tile = tile_of(f)
    for l in f.loops:
        p = l.vert.co
        key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
        if key not in cache:
            cache[key] = occlusion(p, f.normal)
        ao = cache[key]
        h = min(max(p.z / max(HI.z, 1), 0), 1)
        s = h * h * (3 - 2 * h)
        light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
        shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
        c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
        wash = noise.noise(p / 7.0 + Vector((3.1, 0, 0)))
        tone = 1 + 0.08 * noise.noise(p / 4.0 + Vector((0, 9.7, 0)))
        c = Vector((c.x * (1 + 0.12 * wash), c.y, c.z * (1 - 0.12 * wash))) * tone
        if tile in ('brick', 'stone', 'trim') and p.z < 1.2:   # damp at the foot of the walls
            d = 1 - p.z / 1.2
            c = Vector((c.x * (1 - 0.25 * d), c.y * (1 - 0.15 * d), c.z * (1 - 0.25 * d)))
        if tile == 'glass':
            c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
        l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

# 8. Ivy climbing a couple of brick walls: clumps of little leafy lumps, never over the windows.
IVY = len(mat_list); mat_list.append(('ivy', (0.1, 0.24, 0.05)))
walls = [f for f in bm.faces if f[part] == 0 and f[rigid] == 0 and tile_of(f) == 'brick' and abs(f.normal.z) < 0.2 and f.calc_area() > 2]
bm.faces.ensure_lookup_table()
faces_then = list(bm.faces)
tree = BVHTree.FromBMesh(bm)
# The windows and their frames, so a leafy lump never spills over a window's edge.
bm.verts.index_update()
window_faces = [f for f in faces_then if f[part] == 1 or tile_of(f) == 'glass']
window_tree = BVHTree.FromPolygons([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in window_faces]) if window_faces else None
lumps = 0
seeds = []
if walls:
    big = sorted(walls, key=lambda f: -f.calc_area())
    if SHOPFRONTS:   # a shop's street walls keep their windows clear: ivy only on blind and back walls
        low_glass = [f for f in bm.faces if tile_of(f) == 'glass' and f.calc_center_median().z < 4 and abs(f.normal.z) < 0.2]
        big = [f for f in big if not any(g.normal.dot(f.normal) > 0.9 and abs((g.calc_center_median() - f.calc_center_median()).dot(f.normal)) < 1.5 for g in low_glass)]
    for f in big:
        c = f.calc_center_median()
        if c.z < 4 and all((c - s_).length > 12 for s_, _ in seeds):
            seeds.append((Vector((c.x, c.y, 0)), f.normal.copy()))
        if len(seeds) >= 2:
            break
for base, n in seeds:
    side = Z.cross(n).normalized()
    width = rand.uniform(3.0, 4.5)
    height = rand.uniform(5, 8)
    placed = 0
    for _ in range(260):
        if placed >= 90:
            break
        a = rand.uniform(-1, 1)
        up = rand.random() ** 0.7
        if abs(a) > 1 - 0.55 * up * up:   # a rounded top, narrowing as it climbs
            continue
        target = base + side * a * width + Z * (0.2 + up * height)
        hit, normal, index, dist = tree.ray_cast(target + n * 2.0, -n, 3.0)
        if hit is None:
            continue
        face = faces_then[index] if index < len(faces_then) else None
        if face is None or face[part] == 1 or tile_of(face) != 'brick':
            continue
        r = rand.uniform(0.4, 0.75)
        if window_tree and window_tree.find_nearest(hit, r + 0.2)[0] is not None:
            continue
        t2 = normal.cross(Z).normalized() if abs(normal.z) < 0.9 else Vector((1, 0, 0))
        b2 = normal.cross(t2)
        centre = hit + normal * 0.08
        tips = [centre + t2 * r, centre + b2 * r * 0.9, centre - t2 * r, centre - b2 * r * 0.9]
        front = centre + normal * r * 0.6
        back = centre - normal * 0.04
        vt = [bm.verts.new(p_) for p_ in tips]
        vf = bm.verts.new(front)
        shade = rand.uniform(0.65, 1.0) * (0.75 + 0.25 * up)
        tint = rand.uniform(-0.08, 0.08)
        for k in range(4):
            for apex, flip in ((vf, False),):
                tri = [vt[k], vt[(k + 1) % 4], apex] if not flip else [vt[(k + 1) % 4], vt[k], apex]
                g = bm.faces.new(tri)
                g.material_index = IVY
                g[part] = 2
                for l in g.loops:
                    l[uv].uv = (0, 0)
                    lit = shade * (1.0 if l.vert is vf else 0.75)
                    l[col] = (min(1, lit * (1 + tint)), min(1, lit), min(1, lit * (1 - tint)), 1)
        lumps += 1
        placed += 1

# ---- back to a Blender object, materials named for the map ----
me = bpy.data.meshes.new(STEM)
bm.to_mesh(me)
bm.free()
for i, (tile, colour) in enumerate(mat_list):
    m = bpy.data.materials.new(f'{STEM}_{i}_ivy_windowless' if tile == 'ivy' else f'{STEM}_{i}_paint_{tile}')
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    me.materials.append(m)
obj = bpy.data.objects.new(STEM, me)
bpy.context.scene.collection.objects.link(obj)
me.color_attributes.active_color = me.color_attributes['Col']
me.calc_loop_triangles()
by_tile = {}
for t in me.loop_triangles:
    k = mat_list[t.material_index][0]; by_tile[k] = by_tile.get(k, 0) + 1
print('BY TILE', by_tile)
print('TRIS', STEM, len(me.loop_triangles), 'windows grown', grown, 'framed', framed, 'ivy lumps', lumps, 'towers', len(towers))

bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=out_gltf, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_normals=False, export_texcoords=True,
                          export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False, export_image_format='NONE', export_materials='EXPORT')
