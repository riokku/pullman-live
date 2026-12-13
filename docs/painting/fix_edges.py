# fix_edges.py -- <painted .blend> <out.blend> <out.glb> [dry]
# Repaints only the thin softened-edge strips whose colour matches neither wall beside them:
# each takes the colour of its bigger neighbour (as the fixed painter does). Nothing else changes.
import bpy, bmesh, sys, math
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
src, out_blend, out_glb = A[:3]; DRY = len(A) > 3
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6)}
Z = Vector((0, 0, 1))
bpy.ops.wm.open_mainfile(filepath=src)
obs = [o for o in bpy.data.objects if o.type == 'MESH']
assert len(obs) == 1, [o.name for o in obs]
obj = obs[0]; me = obj.data
tiles = [m.name.rsplit('_paint_', 1)[1] if '_paint_' in m.name else None for m in me.materials]
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
strips = {}
for f in bm.faces:
    if len(f.edges) != 4: continue
    ls = sorted(f.edges, key=lambda e: e.calc_length())
    s0, s1, l0, l1 = [e.calc_length() for e in ls]
    if not (0.01 < s0 and s1 < 0.16 and l0 > 0.6): continue
    nb = []
    for e in ls[2:]:
        o = [g for g in e.link_faces if g is not f]
        if len(o) != 1: break
        nb.append(o[0])
    if len(nb) != 2 or nb[0] is nb[1]: continue
    a, b = nb
    if a.normal.angle(b.normal, 0) < math.radians(35): continue
    strips[f] = (a, b)
changed = []
for f, (a, b) in strips.items():
    if f.material_index in (a.material_index, b.material_index): continue
    big = max((a, b), key=lambda g: g.calc_area())
    changed.append((f, big.material_index))
for f, mi in changed: f.material_index = mi
moved = {f for f, _ in changed}
# little corner patches where strips meet: take the colour of the strip or face they touch most
corners = 0
for f in bm.faces:
    if f in strips or f.calc_area() > 0.03: continue
    nb = [g for e in f.edges for g in e.link_faces if g is not f]
    if not any(g in moved for g in nb): continue
    mats = [g.material_index for g in nb]
    if f.material_index in mats: continue
    f.material_index = max(nb, key=lambda g: g.calc_area()).material_index
    changed.append((f, f.material_index)); corners += 1
# texture positions for the repainted faces, by their new tile (as the painter's step 6)
uv = bm.loops.layers.uv['UVMap']
for f, mi in changed:
    t_name = tiles[mi]
    if t_name not in TILE: continue
    tw, th = TILE[t_name]
    n = f.normal
    if abs(n.z) > 0.97: t, bb = Vector((1, 0, 0)), Vector((0, 1, 0))
    else:
        t = Z.cross(n).normalized(); bb = n.cross(t).normalized()
    for l in f.loops:
        p = l.vert.co; l[uv].uv = (p.dot(t) / tw, p.dot(bb) / th)
print('FIX', src.split('/')[-1], 'strips', len(strips), 'repainted', len(changed) - corners, 'corners', corners)
if DRY: sys.exit(0)
bm.to_mesh(me); bm.free()
bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_normals=False, export_texcoords=True,
                          export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False, export_image_format='NONE', export_materials='EXPORT')
