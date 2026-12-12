# Renders a .blend from a few angles in Cycles, to look at a painted model before it goes on the map.
# Set TARGET=x,y,z (Blender coordinates, Z up) to the point the camera looks at.
# usage: python render.py file.blend outprefix [views...]   view = name:azimuthDeg:elevDeg:dist
import bpy, sys, math, mathutils
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
blend, out, *views = args
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.name.endswith('_guide_outline'): o.hide_render = True
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 900, 600
sc.view_settings.view_transform = 'Standard'
world = bpy.data.worlds.new('w') if not sc.world else sc.world
sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes.get('Background'); bg.inputs[0].default_value = (0.62, 0.75, 0.9, 1); bg.inputs[1].default_value = 0.6
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.5; sun.data.color = (1, 0.92, 0.78); sun.rotation_euler = (math.radians(50), 0, math.radians(-135))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 35
target = mathutils.Vector(tuple(float(x) for x in __import__("os").environ.get("TARGET","0,0,4").split(",")))
for v in views:
    name, az, el, dist = v.split(':'); az, el, dist = math.radians(float(az)), math.radians(float(el)), float(dist)
    cam.location = target + mathutils.Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el))) * dist
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}-{name}.png'
    bpy.ops.render.render(write_still=True)
