# Preview a painted model the way the map paints it: colour x (2 x sheet tile) x vertex colours.
# usage: python -I preview.py model.blend tiles_dir outprefix name:az:el:dist ...   env TARGET=x,y,z
import bpy, sys, math, mathutils, os
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
blend, tiles, out, *views = ARGS
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
images = {}
HAS_COL = any(m.color_attributes.get('Col') for m in bpy.data.meshes)
for o in list(bpy.data.objects):
    if o.type != 'MESH' or 'guide' in o.name: bpy.data.objects.remove(o)
for m in bpy.data.materials:
    nt = m.node_tree
    if 'Principled BSDF' not in nt.nodes: continue
    base = nt.nodes['Principled BSDF'].inputs['Base Color'].default_value[:]
    nt.nodes.clear()
    outn = nt.nodes.new('ShaderNodeOutputMaterial')
    diff = nt.nodes.new('ShaderNodeBsdfDiffuse')
    nt.links.new(diff.outputs[0], outn.inputs[0])
    va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Col'
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
    mul.inputs[6].default_value = (*base[:3], 1)
    if HAS_COL: nt.links.new(va.outputs[0], mul.inputs[7])
    else: mul.inputs[7].default_value = (1, 1, 1, 1)
    if '_paint_' in m.name:
        tile = m.name.split('_paint_')[1]
        if tile not in images:
            images[tile] = bpy.data.images.load(os.path.join(tiles, f'tile_{tile}.png'))
            images[tile].colorspace_settings.name = 'Non-Color'
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = images[tile]
        two = nt.nodes.new('ShaderNodeMix'); two.data_type = 'RGBA'; two.blend_type = 'MULTIPLY'; two.inputs[0].default_value = 1
        two.inputs[7].default_value = (2, 2, 2, 1)
        nt.links.new(tex.outputs[0], two.inputs[6])
        m2 = nt.nodes.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1
        nt.links.new(mul.outputs[2], m2.inputs[6]); nt.links.new(two.outputs[2], m2.inputs[7])
        nt.links.new(m2.outputs[2], diff.inputs[0])
    else:
        nt.links.new(mul.outputs[2], diff.inputs[0])
ground = bpy.data.objects.new('ground', bpy.data.meshes.new('g'))
ground.data.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)])
gm = bpy.data.materials.new('gm'); gm.diffuse_color = (0.25, 0.4, 0.12, 1); ground.data.materials.append(gm)
gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.33, 0.1, 1)
sc.collection.objects.link(ground)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1200, 800
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.55, 0.7, 0.95, 1); bg.inputs[1].default_value = 0.7
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.2; sun.data.color = (1, 0.88, 0.68); sun.rotation_euler = (math.radians(48), 0, math.radians(-140))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 35
target = mathutils.Vector(tuple(float(x) for x in os.environ.get('TARGET', '0,0,8').split(',')))
for v in views:
    name, az, el, dist = v.split(':'); az, el, dist = math.radians(float(az)), math.radians(float(el)), float(dist)
    cam.location = target + mathutils.Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{name}.png'
    bpy.ops.render.render(write_still=True)
