# Version 2 of the painted Audian Theater: the same building, pushed much further into the storybook
# style (decision 0010). Recognisable, but bolder: a puffed, leaning body, a chunky stepped cornice,
# a tall marquee ringed with light bulbs and bigger tipsy letters, roof clutter, and lived-in paint
# (streaks, cracks, ivy, damp at the base).
# usage: python -I paint_theater_v2.py <in.blend> <out.blend> <out.glb> [texture size]
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix

args = sys.argv[1:]
src, out_blend, out_glb = args[:3]
SIZE = int(args[3]) if len(args) > 3 else 1024
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene
rand = random.Random(11)

body = bpy.data.objects['audian_theater']
parts = bpy.data.objects['audian_theater_windows']
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); parts.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
me = body.data

def new_material(name, colour):
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = colour
    me.materials.append(m)
    return len(me.materials) - 1

# The marquee's light bulbs and the wall lanterns: a plain colour, no picture. The map makes any
# material ending in _lamp glow warm at night.
LAMP = new_material('audian_theater_lamp', (1.0, 0.72, 0.22, 1))
HVAC = new_material('audian_theater_hvac', (0.5, 0.53, 0.55, 1))
BOARD = new_material('audian_theater_board_windowless', (0.09, 0.05, 0.08, 1))
mat_index = {m.name: i for i, m in enumerate(me.materials)}
BRICK, STONE, ROOF = mat_index['audian_theater_brick'], mat_index['audian_theater_stone'], mat_index['audian_theater_roof']
WHITE, SILVER, LETTER = mat_index['audian_theater_white'], mat_index['audian_theater_silver'], mat_index['audian_theater_letter']
TRIM, WINDOW = mat_index['audian_theater_trim'], mat_index['audian_theater_window']
Z = Vector((0, 0, 1))

bm = bmesh.new(); bm.from_mesh(me)
# Which piece each face belongs to. 0: the body, which bends. Anything else (the marquee, the crown,
# each thing on the roof) moves as one solid piece, so it never bends into or away from what it sits on.
PART = bm.faces.layers.int.new('part')
BODY, MARQUEE, CROWN = 0, 1, 2
next_part = [3]
def new_part():
    next_part[0] += 1
    return next_part[0]

def pieces(faces):
    """The faces split into joined-up pieces."""
    left, out = set(faces), []
    while left:
        piece, todo = set(), [left.pop()]
        while todo:
            f = todo.pop()
            if f in piece: continue
            piece.add(f); left.discard(f)
            todo += [g for v in f.verts for g in v.link_faces if g in left]
        out.append(piece)
    return out

# The underside is never seen: leave it out, so the painted picture isn't spent on it.
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9 and f.calc_area() > 40], context='FACES')
# The old top trim band, the stone panel just under it and the brick block on the parapet: the new
# stepped cornice takes their place (they would crowd or cut into it).
for piece in pieces(bm.faces):
    zs = [v.co.z for f in piece for v in f.verts]
    mats = {f.material_index for f in piece}
    if (mats == {STONE} and min(zs) > 6.72 and max(zs) < 7.6) or (mats == {BRICK} and min(zs) > 7.7):
        bmesh.ops.delete(bm, geom=list(piece), context='FACES')

roof_face = max((f for f in bm.faces if f.material_index == ROOF), key=lambda f: f.calc_area())
ROOF_Z = roof_face.calc_center_median().z
outline = [v.co.xy.copy() for v in roof_face.verts]
if roof_face.normal.z < 0: outline.reverse()
TOP = max(v.co.z for v in bm.verts)

# The building sits a few degrees off north: everything we add lines up with its own walls.
edges = [(outline[i], outline[(i + 1) % len(outline)]) for i in range(len(outline))]
edges = [(a, b) for a, b in edges if (b - a).length > 0.01]
front_a, front_b = max(edges, key=lambda e: (e[0] + e[1]).y)
ALONG = (front_b - front_a).normalized()
if ALONG.x < 0: ALONG = -ALONG
OUT = Vector((-ALONG.y, ALONG.x))  # out of the front wall (towards Main Street)
if OUT.y < 0: OUT = -OUT
ANGLE = math.atan2(ALONG.y, ALONG.x)
# The middle of the building and its half-sizes, measured along its own walls.
pa = [p.dot(ALONG) for p in outline]; po = [p.dot(OUT) for p in outline]
CENTRE = ALONG * (min(pa) + max(pa)) / 2 + OUT * (min(po) + max(po)) / 2
CX, CY = CENTRE
HALF_ALONG, HALF_OUT = (max(pa) - min(pa)) / 2, (max(po) - min(po)) / 2

def nearest_wall(p):
    """For a point (x, y): how far along its nearest wall (0 to 1), that wall's outward direction, and the distance."""
    best = None
    for a, b in edges:
        e = b - a
        t = min(max((p - a).dot(e) / e.length_squared, 0.0), 1.0)
        d = (p - (a + e * t)).length
        if best is None or d < best[2]:
            best = (t, Vector((e.y, -e.x)).normalized(), d)
    return best

def faces_of(verts):
    vs = set(verts)
    return list({f for v in vs for f in v.link_faces if all(w in vs for w in f.verts)})

def tag(faces, mat, part):
    for f in faces:
        f.material_index = mat; f[PART] = part

def box(centre, size, mat, part, angle=ANGLE, shear=0.0):
    """A box turned to line up with the building; `shear` leans its top along the front."""
    m = Matrix.Translation(centre) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Diagonal((size[0], size[1], size[2], 1))
    verts = bmesh.ops.create_cube(bm, size=1.0, matrix=m)['verts']
    for v in verts:
        v.co.xy += ALONG * shear * (v.co.z - (centre[2] - size[2] / 2))
    tag(faces_of(verts), mat, part)
    return verts

def offset(poly, d):
    """The outline pushed out by d metres (corners mitred)."""
    out = []
    for i in range(len(poly)):
        a, b, c = poly[i - 1], poly[i], poly[(i + 1) % len(poly)]
        e1 = (b - a).normalized(); e2 = (c - b).normalized()
        n1 = Vector((e1.y, -e1.x)); n2 = Vector((e2.y, -e2.x))
        mid = n1 + n2; mid = mid.normalized() if mid.length > 1e-6 else n1
        out.append(b + mid * (d / max(mid.dot(n1), 0.3)))
    return out

def ring(inner_d, outer_d, z0, z1, mat):
    """A band all round the building, from inner_d to outer_d metres out from the roof edge, z0 to z1 high."""
    inner, outer = offset(outline, inner_d), offset(outline, outer_d)
    rows = [[bm.verts.new((p.x, p.y, z)) for p in poly] for poly, z in ((inner, z0), (outer, z0), (outer, z1), (inner, z1))]
    made = []
    for r in range(4):
        a, b = rows[r], rows[(r + 1) % 4]
        for i in range(len(outline)):
            j = (i + 1) % len(outline)
            made.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    tag(made, mat, BODY)
    bmesh.ops.recalc_face_normals(bm, faces=made)

# --- 1. The marquee: taller, ringed with bulbs, with a letter board and bigger AUDIAN letters --
for f in bm.faces:
    lo = min(v.co.z for v in f.verts); hi = max(v.co.z for v in f.verts)
    if f.material_index in (SILVER, LETTER) or (f.material_index == WHITE and lo >= 3.3 and f.calc_center_median().y > 20) \
            or (f.material_index == TRIM and lo >= 3.3 and hi <= 3.6):
        f[PART] = MARQUEE
RAISE = 0.5
for v in {v for f in bm.faces if f[PART] == MARQUEE and f.material_index in (SILVER, WHITE) for v in f.verts}:
    if v.co.z > 3.9: v.co.z += RAISE
MARQUEE_TOP = max(v.co.z for f in bm.faces if f.material_index == SILVER for v in f.verts)
sides = [f for f in bm.faces if f.material_index == SILVER and abs(f.normal.z) < 0.2 and f.normal.dot(OUT.to_3d()) > -0.9]
front = max(sides, key=lambda f: f.normal.dot(OUT.to_3d()))
FRONT_N = front.normal.copy()
fz0 = min(v.co.z for v in front.verts); fz1 = max(v.co.z for v in front.verts)

# The letters: each one bigger, the gaps between them opened up, each tipped a few degrees and
# standing on the marquee's top (none sunk into it, none floating).
A3 = ALONG.to_3d()
letters = pieces([f for f in bm.faces if f.material_index == LETTER])
word_mid = sum((sum((v.co for f in p for v in f.verts), Vector()) / sum(len(f.verts) for f in p) for p in letters), Vector()) / len(letters)
for piece in sorted(letters, key=lambda p: sum(v.co.dot(A3) for f in p for v in f.verts)):
    verts = {v for f in piece for v in f.verts}
    mid = sum((v.co for v in verts), Vector()) / len(verts)
    shift = A3 * ((mid - word_mid).dot(A3) * 0.45)
    turn = Matrix.Rotation(math.radians(rand.uniform(-4.5, 4.5)), 3, FRONT_N)
    for v in verts:
        d = v.co - mid
        along = d.dot(A3)
        v.co = mid + shift + turn @ (A3 * along * 1.3 + (d - A3 * along - Z * d.z) + Z * d.z * 1.3)
    lift = MARQUEE_TOP - 0.03 - min(v.co.z for v in verts)
    for v in verts: v.co.z += lift

# Bulbs along the top and bottom of the marquee's front and sides, like an old picture house.
for f in sides:
    a, b = (v.co.copy() for v in sorted(f.verts, key=lambda v: v.co.z)[:2])
    count = max(1, int((b - a).length / 0.5))
    for row_z in (fz0 + 0.2, fz1 - 0.2):
        for i in range(count + 1):
            p = a + (b - a) * (0.06 + 0.88 * i / count) + f.normal * 0.09
            verts = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.13, matrix=Matrix.Translation((p.x, p.y, row_z)))['verts']
            tag(faces_of(verts), LAMP, MARQUEE)
# The letter board: two rows of dark letters in words, standing just proud of the marquee's front.
a, b = (v.co.copy() for v in sorted(front.verts, key=lambda v: v.co.z)[:2])
right = (b - a).normalized()
if right.cross(Z).dot(FRONT_N) < 0: a, b, right = b, a, -right
length = (b - a).length
for zc in (4.11, 4.51):
    s = 0.5
    while s < length - 0.7:
        for _ in range(rand.randint(2, 6)):
            if s > length - 0.65: break
            base = a + right * s + FRONT_N * 0.035
            quad = [base + Z * (zc - 0.12 - base.z), base + right * 0.15 + Z * (zc - 0.12 - base.z),
                    base + right * 0.15 + Z * (zc + 0.12 - base.z), base + Z * (zc + 0.12 - base.z)]
            tag([bm.faces.new([bm.verts.new(q) for q in quad])], BOARD, MARQUEE)
            s += 0.21
        s += 0.3
# A lantern hanging under each front corner of the marquee.
for s in (0.06, 0.94):
    c = a + (b - a) * s - FRONT_N * 0.45
    lz = fz0 - 0.62
    box(Vector((c.x, c.y, lz)), (0.3, 0.3, 0.44), LAMP, MARQUEE)
    box(Vector((c.x, c.y, lz + 0.27)), (0.42, 0.42, 0.1), TRIM, MARQUEE)
    box(Vector((c.x, c.y, lz - 0.26)), (0.36, 0.36, 0.08), TRIM, MARQUEE)
    box(Vector((c.x, c.y, (lz + 0.32 + fz0) / 2)), (0.05, 0.05, fz0 - lz - 0.32), TRIM, MARQUEE)
MARQUEE_ANCHOR = sum((v.co for f in bm.faces if f.material_index == SILVER for v in f.verts), Vector()) / \
    sum(len(f.verts) for f in bm.faces if f.material_index == SILVER)
MARQUEE_ANCHOR.z = 4.6  # about where it meets the wall, so it moves out with the wall behind it

# --- 2. A chunky, stepped cornice all round -----------------------------------------------------
ring(-0.12, 1.05, TOP - 0.55, TOP + 0.35, STONE)
ring(0.0, 0.62, TOP - 1.0, TOP - 0.55, BRICK)

# --- 3. A rounded brick crown over the entrance, with a stone coping, a round window and a pier
# at each end where it meets the cornice. (Our addition; the real parapet is straight.)
m2 = MARQUEE_ANCHOR.xy
CROWN_O = front_a + ALONG * (m2 - front_a).dot(ALONG)
def at(s, d, z):
    p = CROWN_O + ALONG * s + OUT * d
    return Vector((p.x, p.y, z))
W = 6.5
def hump(lift, n=17):
    return [(-W + 2 * W * k / (n - 1), TOP + 0.3 + lift + 2.0 * max(0.0, 1 - ((-W + 2 * W * k / (n - 1)) / W) ** 2) ** 0.7) for k in range(n)]
def slab(curve, z_bottom, d0, d1, mat):
    pts = [(-W, z_bottom)] + curve + [(W, z_bottom)]
    back = [bm.verts.new(at(s, d0, z)) for s, z in pts]; fore = [bm.verts.new(at(s, d1, z)) for s, z in pts]
    made = [bm.faces.new(fore), bm.faces.new(list(reversed(back)))]
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        made.append(bm.faces.new((back[i], back[j], fore[j], fore[i])))
    tag(made, mat, CROWN); bmesh.ops.recalc_face_normals(bm, faces=made)
def band(hi, lo, d0, d1, mat):
    rows = [[bm.verts.new(at(s, d, z)) for s, z in curve] for curve, d in ((hi, d1), (lo, d1), (lo, d0), (hi, d0))]
    made = []
    for r in range(4):
        p, q = rows[r], rows[(r + 1) % 4]
        for i in range(len(hi) - 1):
            made.append(bm.faces.new((p[i], p[i + 1], q[i + 1], q[i])))
    made += [bm.faces.new([row[0] for row in rows]), bm.faces.new([row[-1] for row in rows])]
    tag(made, mat, CROWN); bmesh.ops.recalc_face_normals(bm, faces=made)
slab(hump(0.0)[1:-1], TOP - 0.6, -0.05, 0.55, BRICK)
band(hump(0.32), hump(-0.04), -0.1, 0.72, STONE)
for s in (-W, W):
    box(at(s, 0.39, TOP + 0.5), (0.95, 1.05, 1.0), STONE, CROWN)
    box(at(s, 0.39, TOP + 1.08), (1.15, 1.25, 0.16), STONE, CROWN)
for radius, depth, mat, d in ((0.75, 0.16, STONE, 0.6), (0.52, 0.12, WINDOW, 0.7)):
    m = Matrix.Translation(at(0, d, TOP + 1.25)) @ Matrix.Rotation(ANGLE, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
    tag(faces_of(bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=radius, radius2=radius, depth=depth, matrix=m)['verts']), mat, CROWN)
CROWN_ANCHOR = at(0, 0.0, TOP)

# --- 4. Clutter on the roof, each piece standing upright and set a little into the roof ----------
anchors = {}
def on_roof(da, do):
    p = CENTRE + ALONG * da + OUT * do
    return Vector((p.x, p.y, ROOF_Z))
def roof_box(spot, size, mat, part, lift=0.0, shear=0.0):
    sink = 0.4
    box(spot + Vector((0, 0, lift + (size[2] - sink) / 2)), (size[0], size[1], size[2] + sink), mat, part, shear=shear)
def fan(centre, radius, part):
    m = Matrix.Translation(centre) @ Matrix.Rotation(ANGLE, 4, 'Z')
    tag(faces_of(bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=radius, radius2=radius * 0.9, depth=0.16, matrix=m)['verts']), TRIM, part)
# A brick chimney, leaning, with a stone cap.
spot = on_roof(HALF_ALONG - 5.0, -HALF_OUT + 4.0); part = new_part(); anchors[part] = spot
roof_box(spot, (1.7, 1.7, 3.8), BRICK, part, shear=0.1)
box(spot + ALONG.to_3d() * 0.38 + Vector((0, 0, 3.95)), (2.2, 2.2, 0.35), STONE, part)
# Air-conditioners: chunky boxes with a fan on top, and a little vent.
for da, do, sx, sy, sz in ((-6.0, 4.0, 4.2, 2.8, 1.9), (4.5, -6.0, 3.2, 3.2, 1.6)):
    spot = on_roof(da, do); part = new_part(); anchors[part] = spot
    roof_box(spot, (sx, sy, sz), HVAC, part)
    fan(spot + Vector((0, 0, sz + 0.08)), min(sx, sy) * 0.34, part)
spot = on_roof(8.0, 7.0); part = new_part(); anchors[part] = spot
roof_box(spot, (0.9, 0.9, 1.1), HVAC, part)
box(spot + Vector((0, 0, 1.18)), (1.3, 1.3, 0.16), HVAC, part)
# Skylights over the auditorium: glass pyramids that glow at night.
for da, do in ((-4.0, -6.0), (5.0, 3.5)):
    spot = on_roof(da, do); part = new_part(); anchors[part] = spot
    roof_box(spot, (3.3, 2.5, 0.4), TRIM, part)
    m = Matrix.Translation(spot + Vector((0, 0, 0.7))) @ Matrix.Rotation(ANGLE, 4, 'Z') @ Matrix.Diagonal((3.0 / 1.414, 2.2 / 1.414, 1, 1)) @ Matrix.Rotation(math.pi / 4, 4, 'Z')
    tag(faces_of(bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=1.0, radius2=0.0, depth=0.6, matrix=m)['verts']), WINDOW, part)
anchors[MARQUEE] = MARQUEE_ANCHOR
anchors[CROWN] = CROWN_ANCHOR

# --- 5. The hand-made bend ---------------------------------------------------------------------
# Cut the body's walls and roof finely enough to curve smoothly (the solid pieces are left whole).
def cut(no, at_):
    region = [f for f in bm.faces if f[PART] == BODY and f.material_index in (BRICK, STONE, ROOF)]
    geom = list({v for f in region for v in f.verts}) + list({e for f in region for e in f.edges}) + region
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=at_, plane_no=no)
for z in (1.6, 4.0, 4.6, 5.2, 5.8, 6.4, 7.0):
    cut(Z, Vector((0, 0, z)))
for k in range(1, 12):
    cut(ALONG.to_3d(), (CENTRE + ALONG * (-HALF_ALONG + 2 * HALF_ALONG * k / 12)).to_3d())
    cut(OUT.to_3d(), (CENTRE + OUT * (-HALF_OUT + 2 * HALF_OUT * k / 12)).to_3d())

SAG, SWELL, TAPER, LEAN, DOME = 0.38, 0.4, 0.03, 0.05, 1.2
def swell_at(z):
    """The walls puff out between the shopfronts and the cornice, most in the middle."""
    return math.sin(math.pi * min(max((z - 4.0) / (7.2 - 4.0), 0.0), 1.0))
def bend(p, sag=True, roof=False, wobble=0.0):
    """How far the storybook bend moves a point: lean, taper, puffed walls, sagging top, cushioned roof."""
    t_z = min(max(p.z / TOP, 0.0), 1.15)
    d = Vector((-TAPER * (p.x - CX) * t_z + LEAN * max(p.z, 0.0), -TAPER * (p.y - CY) * t_z, 0.0))
    t, n, dist = nearest_wall(p.xy)
    near = min(1.0, max(0.0, 3.0 - dist))
    d.xy += n * (SWELL * math.sin(math.pi * t) * swell_at(p.z) * near)
    if sag and p.z > TOP - 1.3:
        d.z += min(1.0, (p.z - (TOP - 1.3)) / 0.5) * (-SAG * math.sin(math.pi * t) + wobble)
    if roof:
        u = (p.xy - CENTRE).dot(ALONG) / HALF_ALONG; w = (p.xy - CENTRE).dot(OUT) / HALF_OUT
        d.z += DOME * max(0.0, 1 - u * u) * max(0.0, 1 - w * w) * min(1.0, dist / 1.5)
    return d

roof_verts = {v for f in bm.faces if f[PART] == BODY and f.material_index == ROOF for v in f.verts}
part_of = {}
for f in bm.faces:
    for v in f.verts: part_of[v] = f[PART]
moves = {part: bend(anchor, sag=part == CROWN, roof=part > CROWN) for part, anchor in anchors.items()}
wobble = {}
new_co = {}
for v in bm.verts:
    part = part_of.get(v, BODY)
    if part != BODY:
        new_co[v] = v.co + moves[part]
        continue
    key = (round(v.co.x, 1), round(v.co.y, 1))
    wobble.setdefault(key, rand.uniform(-0.02, 0.02))
    new_co[v] = v.co + bend(v.co, sag=v not in roof_verts, roof=v in roof_verts, wobble=wobble[key])
for v, co in new_co.items(): v.co = co
bm.faces.layers.int.remove(PART)
bm.to_mesh(me); bm.free()

# Soft, bevelled big edges, rounded in two steps, so light catches them like a painted highlight.
bm = bmesh.new(); bm.from_mesh(me)
weight = bm.edges.layers.float.new('bevel_weight_edge')
for e in bm.edges:
    sharp = len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50)
    small = any(f.material_index in (LETTER, LAMP, BOARD) for f in e.link_faces)
    e[weight] = 1.0 if sharp and e.calc_length() > 0.5 and not small else 0.0
bm.to_mesh(me); bm.free()
bev = body.modifiers.new('soft_edges', 'BEVEL')
bev.width = 0.1; bev.segments = 2; bev.limit_method = 'WEIGHT'; bev.harden_normals = False
bpy.ops.object.modifier_apply(modifier=bev.name)

# --- 4. Painted materials (baked to one texture) --------------------------------------------
def painter(nt):
    L = nt.links.new
    def put(sock, val):
        if isinstance(val, bpy.types.NodeSocket): L(val, sock)
        else: sock.default_value = val
    def n(kind, **kw):
        node = nt.nodes.new(kind)
        for k, val in kw.items(): put(node.inputs[k], val)
        return node
    def mix(a, b, fac, blend='MIX'):
        m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend; m.clamp_result = False
        put(m.inputs['Factor'], fac); put(m.inputs[6], a); put(m.inputs[7], b)
        return m.outputs[2]
    def rng(val, a, b, c=0.0, d=1.0, smooth=False):
        m = nt.nodes.new('ShaderNodeMapRange'); m.clamp = True
        if smooth: m.interpolation_type = 'SMOOTHSTEP'
        put(m.inputs['Value'], val)
        for k, x in zip(('From Min', 'From Max', 'To Min', 'To Max'), (a, b, c, d)): m.inputs[k].default_value = x
        return m.outputs[0]
    def math_(op, a, b=0.0):
        m = nt.nodes.new('ShaderNodeMath'); m.operation = op; put(m.inputs[0], a); put(m.inputs[1], b)
        return m.outputs[0]
    def vmul(vec, s):
        m = nt.nodes.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY'; put(m.inputs[0], vec); m.inputs[1].default_value = s
        return m.outputs[0]
    def noise(vec, scale, detail=2.0, rough=0.5, distortion=0.0):
        return n('ShaderNodeTexNoise', Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=distortion).outputs['Fac']
    return L, put, n, mix, rng, math_, vmul, noise

def paint(mat, kind):
    base = mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value[:]
    nt = mat.node_tree; nt.nodes.clear()
    L, put, n, mix, rng, math_, vmul, noise = painter(nt)
    outp = nt.nodes.new('ShaderNodeOutputMaterial')
    emit = nt.nodes.new('ShaderNodeEmission'); L(emit.outputs[0], outp.inputs[0])
    co = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    sep = n('ShaderNodeSeparateXYZ', Vector=co)
    x, y, z = sep.outputs['X'], sep.outputs['Y'], sep.outputs['Z']
    normal = nt.nodes.new('ShaderNodeNewGeometry').outputs['Normal']
    nsep = n('ShaderNodeSeparateXYZ', Vector=normal)
    anx, any_ = math_('ABSOLUTE', nsep.outputs['X']), math_('ABSOLUTE', nsep.outputs['Y'])
    # Distance along each wall, so courses and cracks run along it.
    along = math_('ADD', math_('MULTIPLY', x, any_), math_('MULTIPLY', y, anx))
    wall = n('ShaderNodeCombineXYZ', X=along, Y=z).outputs[0]
    c = base
    if kind == 'brick':
        warm = (min(1, base[0] * 1.14), base[1] * 1.08, base[2], 1)
        cool = (base[0] * 0.82, base[1] * 0.86, base[2] * 1.15, 1)
        bricks = n('ShaderNodeTexBrick', Vector=wall, Scale=1.0, Color1=warm, Color2=cool, Mortar=(0.44, 0.29, 0.22, 1))
        for k, val in (('Brick Width', 0.9), ('Row Height', 0.36), ('Mortar Size', 0.05), ('Mortar Smooth', 0.6)):
            bricks.inputs[k].default_value = val
        patches = rng(noise(co, 0.16), 0.40, 0.58)
        c = mix((base[0] * 1.05, base[1] * 1.02, base[2], 1), bricks.outputs['Color'], patches)
    if kind == 'roof':
        # Roofing sheets in a loose patchwork, tar patches and damp stains.
        plan = n('ShaderNodeCombineXYZ', X=x, Y=y).outputs[0]
        sheets = n('ShaderNodeTexBrick', Vector=plan, Scale=1.0, Color1=(base[0] * 1.07, base[1] * 1.05, base[2] * 1.0, 1),
                   Color2=(base[0] * 0.9, base[1] * 0.9, base[2] * 0.94, 1), Mortar=(base[0] * 0.62, base[1] * 0.6, base[2] * 0.6, 1))
        for k, val in (('Brick Width', 3.4), ('Row Height', 1.7), ('Mortar Size', 0.03), ('Mortar Smooth', 0.3)):
            sheets.inputs[k].default_value = val
        c = sheets.outputs['Color']
        tar = rng(noise(co, 0.32, 3.0), 0.6, 0.64)
        c = mix(c, (base[0] * 0.62, base[1] * 0.6, base[2] * 0.62, 1), math_('MULTIPLY', tar, 0.85))
        damp = rng(noise(vmul(co, (1, 1, 1)), 0.55, 4.0, 0.6), 0.64, 0.72)
        c = mix(c, (0.75, 0.75, 0.8, 1), math_('MULTIPLY', damp, 0.6), 'MULTIPLY')
    # Brush strokes: long sideways, short up and down, in two sizes.
    stretch = (0.35, 0.35, 2.4) if kind != 'roof' else (0.25, 0.9, 0.5)
    strokes = rng(noise(vmul(co, stretch), 1.6, 3.0, 0.55, 0.6), 0.3, 0.7, 0.82, 1.16)
    c = mix(c, n('ShaderNodeCombineColor', Red=strokes, Green=strokes, Blue=strokes).outputs[0], 1.0, 'MULTIPLY')
    if kind in ('brick', 'stone', 'white', 'hvac'):
        # Rain streaks running down from the top, and rust from the air-conditioners.
        streak = rng(noise(vmul(co, (2.4, 2.4, 0.16)), 1.0, 2.0), 0.5, 0.72)
        from_top = rng(z, 8.6, 4.6) if kind != 'hvac' else 1.0
        stain = (0.64, 0.6, 0.66, 1) if kind != 'hvac' else (0.78, 0.55, 0.4, 1)
        c = mix(c, stain, math_('MULTIPLY', math_('MULTIPLY', streak, from_top), 0.8), 'MULTIPLY')
    if kind in ('brick', 'stone', 'white'):
        # Damp and dirt at the foot of the walls, with moss in spots.
        low = rng(z, 1.2, 0.0, smooth=True)
        c = mix(c, (0.66, 0.63, 0.56, 1), math_('MULTIPLY', low, 0.75), 'MULTIPLY')
        moss = math_('MULTIPLY', rng(noise(co, 0.9, 3.0), 0.6, 0.68), rng(z, 0.6, 0.05))
        c = mix(c, (0.13, 0.19, 0.03, 1), math_('MULTIPLY', moss, 0.6))
    if kind == 'brick':
        # Cracks in the brickwork, here and there: the edges of big cells, only where a patch says so.
        cells = n('ShaderNodeTexVoronoi', Vector=wall, Scale=0.75)
        cells.feature = 'DISTANCE_TO_EDGE'
        line = rng(cells.outputs['Distance'], 0.055, 0.0)
        where = rng(noise(co, 0.28, 2.0), 0.6, 0.67)
        c = mix(c, (0.26, 0.17, 0.16, 1), math_('MULTIPLY', math_('MULTIPLY', line, where), 0.85))
        # Ivy climbing the side and back walls from the ground, in clumps, with leafy edges.
        sides = math_('MAXIMUM', anx, math_('MULTIPLY', nsep.outputs['Y'], -1.0))
        side = rng(sides, 0.5, 0.8)
        # (Leafy noise on the clump's edge too, so no patch has a straight side.)
        ragged = math_('MULTIPLY', math_('SUBTRACT', noise(co, 3.5, 2.0), 0.5), 0.12)
        clump = rng(math_('ADD', noise(vmul(co, (1, 1, 0.3)), 0.11, 1.0), ragged), 0.535, 0.56)
        reach = math_('ADD', 1.2, math_('MULTIPLY', noise(vmul(co, (1, 1, 0.0)), 0.3), 6.0))
        leafy = math_('MULTIPLY', noise(co, 5.0, 2.0), 0.9)
        climb = rng(math_('SUBTRACT', math_('ADD', z, leafy), reach), -0.2, 0.2, 1.0, 0.0)
        leaves = mix((0.06, 0.13, 0.012, 1), (0.26, 0.42, 0.035, 1), rng(noise(co, 9.0, 2.0), 0.35, 0.68))
        c = mix(c, leaves, math_('MULTIPLY', math_('MULTIPLY', side, clump), climb))
    if kind != 'lamp':
        # Painted light: warm and lighter towards the top, cool and darker near the ground.
        light = mix((0.72, 0.76, 0.95, 1), (1.12, 1.04, 0.9, 1), rng(z, 0.0, 9.5, smooth=True))
        c = mix(c, light, 1.0, 'MULTIPLY')
        # Corners and crevices go cool blue-violet, never black.
        ao = n('ShaderNodeAmbientOcclusion', Distance=1.8); ao.samples = 16
        c = mix(c, mix((0.52, 0.52, 0.8, 1), (1, 1, 1, 1), ao.outputs['AO']), 1.0, 'MULTIPLY')
        # Edges catch the light: where the bevelled normal turns away from the flat one.
        bevel = n('ShaderNodeBevel', Radius=0.12); bevel.samples = 8
        dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        L(bevel.outputs[0], dot.inputs[0]); L(normal, dot.inputs[1])
        c = mix(c, (1.0, 0.9, 0.68, 1), rng(dot.outputs['Value'], 0.985, 0.88, 0.0, 0.7), 'SCREEN')
    if kind == 'glass':
        # A painted shine: a soft diagonal streak across each pane.
        wave = math_('SINE', math_('MULTIPLY', math_('ADD', x, z), 1.1))
        c = mix(c, (0.75, 0.9, 1.0, 1), rng(wave, 0.75, 1.0, 0.0, 0.5), 'SCREEN')
    if kind != 'lamp':
        # Broad washes of warmer and cooler colour, the way a painter varies a wall.
        tint = mix((0.88, 0.9, 1.1, 1), (1.12, 1.0, 0.84, 1), noise(co, 0.07, 1.0))
        c = mix(c, tint, 1.0, 'MULTIPLY')
    put(emit.inputs['Color'], c)

GLASS_TEAL = (0.06, 0.16, 0.2, 1)
COLOURS = {  # richer storybook colours
    '_brick': (0.42, 0.085, 0.04, 1), '_stone': (0.8, 0.7, 0.5, 1), '_white': (0.92, 0.86, 0.72, 1),
    '_roof': (0.36, 0.33, 0.33, 1), '_window': GLASS_TEAL, '_door': (0.2, 0.1, 0.06, 1),
    '_black': (0.075, 0.07, 0.085, 1), '_letter': (0.07, 0.04, 0.06, 1), '_trim': (0.16, 0.1, 0.07, 1),
    '_silver': (0.86, 0.8, 0.66, 1),
}
for m in me.materials:
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    for suffix, colour in COLOURS.items():
        if m.name.endswith(suffix): bsdf.inputs['Base Color'].default_value = colour
    kind = next((k for k in ('brick', 'stone', 'white', 'roof', 'hvac', 'lamp') if m.name.endswith('_' + k)), None)
    kind = kind or ('glass' if m.name.endswith('_window') else 'white' if m.name.endswith('_silver') else 'plain')
    paint(m, kind)

# --- 5. Unwrap and bake (not the lamps: they keep a plain colour) -----------------------------
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.mode_set(mode='EDIT')
ebm = bmesh.from_edit_mesh(me)
for f in ebm.faces: f.select = f.material_index not in (LAMP, BOARD)
bmesh.update_edit_mesh(me)
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006, area_weight=0.0, scale_to_bounds=False)
ebm = bmesh.from_edit_mesh(me); uvl = ebm.loops.layers.uv.active
# The flat roof is seen from far above: paint it at about half the detail, so the walls get more room.
roof_loops = [l for f in ebm.faces if f.select and f.material_index == ROOF and f.normal.z > 0.9 for l in f.loops]
mid = sum((l[uvl].uv for l in roof_loops), Vector((0, 0))) / len(roof_loops)
for l in roof_loops: l[uvl].uv = mid + (l[uvl].uv - mid) * 0.55
bmesh.update_edit_mesh(me)
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', shape_method='CONCAVE', margin=0.006)
bpy.ops.object.mode_set(mode='OBJECT')
image = bpy.data.images.new('audian_theater_painted', SIZE, SIZE)
for m in me.materials:
    tex = m.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = image
    m.node_tree.nodes.active = tex
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
sc.render.bake.margin = 10
lamp_faces = [p.index for p in me.polygons if p.material_index == LAMP]
bpy.ops.object.bake(type='EMIT')
image.filepath_raw = out_glb.replace('.glb', '.png'); image.file_format = 'PNG'; image.save(); image.pack()

# --- 6. Two materials: the painted picture, and the plain lamps --------------------------------
painted = bpy.data.materials.new('audian_theater_painted')
nt = painted.node_tree
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = image
bsdf = nt.nodes.get('Principled BSDF')
nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 1.0
# The lamps (glow at night) and the letter board (plain dark, no made-up lit windows) keep plain colours.
plain = []
for name, colour in (('audian_theater_lamp', (1.0, 0.72, 0.22, 1)), ('audian_theater_board_windowless', (0.09, 0.05, 0.08, 1))):
    bpy.data.materials[name].name = name + '_paint'
    m = bpy.data.materials.new(name)
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = colour
    m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = 1.0
    plain.append(m)
slot = {LAMP: 1, BOARD: 2}
which = [slot.get(p.material_index, 0) for p in me.polygons]
me.materials.clear(); me.materials.append(painted); me.materials.append(plain[0]); me.materials.append(plain[1])
for p, k in zip(me.polygons, which): p.material_index = k
for o in list(bpy.data.objects):
    if o.name.startswith('audian_theater_guide'):
        o.hide_render = True
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True)
bpy.ops.export_scene.gltf(filepath=out_glb, use_selection=True, export_format='GLB', export_yup=True,
                          export_image_format='JPEG', export_image_quality=88, export_apply=True)
bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
print('FACES', len(me.polygons), 'TRIS', sum(len(p.vertices) - 2 for p in me.polygons), 'LAMPS', len(lamp_faces))
