# Gives downtown models made earlier their real backs (decision 0237). Their fronts stay exactly as
# they are: the old model is opened, the bare walls at the back are taken off or covered, and the new
# ones added. Which building it works on follows from the model file's name:
#
#   bridgeway_centre_west    The stepped back over the alley. After two photos from the footbridge
#   bridgeway_centre_corner  (Waymarking, 2021, and the Downtown Pullman Association): cream lap siding
#                            with green caps, windows in white frames, a balcony, and the ground floor
#                            open for parking, with concrete at the plaza end.
#   plasma_center            Cream-painted, after the Clio's 2018 photo past Porchlight's corner: a
#                            steel door under a white awning, conduits and grey meter boxes.
#   main_tan_medallion       An estimate: no photo that we may use shows it.
#
# Roof units stand where the aerial photo shows them. It can be run again on its own result: what it
# added before is taken off first.
#
# usage: blender -b -P downtown_backs.py -- <ground.json> <model.blend> <out.glb>
#   the .blend is read, changed and saved again; ground.json from node tools/landmark-footprint.mjs
#   --at <the building's x>,<z> --grid 5 --json
# then: npx @gltf-transform/cli meshopt <out.glb> public/models/landmarks/<name>.glb
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shop_kit as K
from shop_kit import rgb, Side, face, box, holed, glazing, solid_door, roll_door, unit, tube, quad, poly, ground, spread, sweep, fence, opening
import bpy, bmesh

STEM = os.path.basename(K.OUT_BLEND)[:-6]
MATS = {
    'siding': ('siding', rgb(255, 243, 214)), 'white': ('trim', rgb(244, 242, 234)), 'cap': ('trim', rgb(44, 104, 78)),
    'concrete': ('stone', rgb(176, 170, 158)), 'inside': ('stone', rgb(120, 114, 106)), 'ceiling': ('trim', rgb(150, 144, 132)),
    'rail': ('iron', rgb(62, 66, 66)), 'glass': ('glass', (0.06, 0.16, 0.2)), 'lamp': ('lamp', (1.0, 0.9, 0.65)),
    'cream': ('trim', rgb(250, 240, 216)), 'creamline': ('trim', rgb(196, 184, 156)), 'door': ('iron', rgb(196, 188, 168)), 'frame': ('iron', rgb(96, 98, 98)),
    'meter': ('iron', rgb(142, 150, 156)), 'line': ('iron', rgb(84, 88, 90)), 'kit': ('iron', rgb(186, 188, 186)),
    'tan': ('trim', rgb(226, 190, 138)), 'brown': ('trim', rgb(122, 88, 58)), 'dock': ('trim', rgb(150, 122, 88)), 'pipe': ('iron', rgb(170, 140, 100))}


def meters(side, s, z, boxes=((0, .55, .9), (.7, .42, .62))):
    """Electric meter boxes with their conduits up the wall."""
    for ds, w, h in boxes:
        box(side, s + ds, s + ds + w, 0, .22, z + 1.0, z + 1.0 + h, 'meter', 'K')
        face(side, s + ds + .06, s + ds + w - .06, z + 1.06, z + 1.0 + h - .3, 'line', .225)
    a, _, h = boxes[0]
    for ds, top in ((.18, 5.2), (.34, 4.6)):
        box(side, s + a + ds, s + a + ds + .07, 0, .09, z + 1.0 + h, z + top, 'line', 'KB')
        box(side, s + a + ds, s + a + ds + .07, 0, .09, z - .3, z + 1.0, 'line', 'KTB')
    box(side, s + .52, s + .8, 0, .06, z + 1.35, z + 1.42, 'line', 'KLR')


def downpipe(side, s, z0, z1, mat='line'):
    box(side, s - .05, s + .05, 0, .11, z0, z1, mat, 'KB')
    box(side, s - .13, s + .13, 0, .17, z1, z1 + .28, mat, 'K')


def white_window(side, s0, s1, z0, z1, wall='siding'):
    """A window in a broad white surround."""
    glazing(side, s0, s1, z0, z1, 1, 2, 'white', wall_mat=wall)
    for a, b, c, d in ((s0 - .13, s1 + .13, z1, z1 + .16), (s0 - .13, s1 + .13, z0 - .13, z0), (s0 - .13, s0, z0, z1), (s1, s1 + .13, z0, z1)):
        box(side, a, b, 0, .05, c, d, 'white', 'K')


def bridgeway_west():
    # From the plaza end round the steps to Plasma Center's side, a hand's width outside the old walls.
    line = K.inset([(-10.28, -25.34), (5.82, -26.24), (7.22, -2.04), (7.42, 1.26), (4.42, 1.26), (4.72, 3.26), (1.42, 3.26), (1.42, 5.26),
                    (-1.78, 5.36), (-1.78, 7.46), (-4.78, 7.46), (-4.88, 9.46), (-8.88, 9.56)], -.12)[2:]
    sides = [Side(a, b) for a, b in zip(line, line[1:])]
    G, FLOOR, TOP = .15, 3.35, 9.0
    for i, s in enumerate(sides):
        back = i % 2 == 1                                        # the walls facing the river; the others are the steps' short ends
        c = s.L / 2
        if i == 1:
            hole = (c - .95, c + .95, FLOOR + .12, FLOOR + 2.4)       # the balcony's glass doors
        elif back:
            hole = (c - .62, c + .62, FLOOR + 1.3, FLOOR + 3.1)
        elif i in (0, 4, 8):
            hole = (c - .5, c + .5, FLOOR + 1.3, FLOOR + 3.1)
        else:
            hole = None
        holed(s, FLOOR, TOP - .1, [hole] if hole else [], 'siding')
        if i == 1:
            glazing(s, *hole, 2, 1, 'white', wall_mat='siding')
        elif hole:
            white_window(s, *hole)
        face(s, 0, s.L, FLOOR - .02, FLOOR + .26, 'white', .02)
    a, b = sides[-1].b, sides[-1].b - sides[-1].n * .7   # closes the end against the old side wall
    quad((*a, K.ZB), (*b, K.ZB), (*b, TOP - .1), (*a, TOP - .1), 'siding')
    # the balcony, on the step nearest the footbridge
    s = sides[1]
    box(s, .2, s.L - .1, 0, 1.15, FLOOR - .16, FLOOR + .04, 'white', 'K')
    fence([tuple(s.at(.25)), tuple(s.at(.25, 1.08)), tuple(s.at(s.L - .15, 1.08)), tuple(s.at(s.L - .15))], FLOOR + .04, 1.0, 'rail', .3)
    sweep(line, [(-.45, TOP + .06), (-.45, TOP + .2), (.16, TOP + .2), (.16, TOP - .16), (0, TOP - .16)][::-1], ['cap'] * 4, ends='cap')
    # the ground floor: concrete by the plaza, then open for parking under the flats
    holed(sides[0], K.ZB, FLOOR, [], 'concrete')
    nw = (-8.5, 9.6)                                             # just clear of Plasma Center's wall
    room = [line[1], *line[2:-1], nw, (-8.5, -1.9), (7.1, -1.9)]
    spread(room, FLOOR - .05, 'ceiling')
    K.FACES[:] = [([p for p in reversed(pts)], m) if m == 'ceiling' else (pts, m) for pts, m in K.FACES]   # its underside is what shows
    spread(room, G + .33, 'concrete')
    for a, b in ((nw, (-8.5, -1.9)), ((-8.5, -1.9), (7.1, -1.9)), ((7.1, -1.9), line[1])):
        quad((*b, K.ZB), (*a, K.ZB), (*a, FLOOR), (*b, FLOOR), 'inside')
    for i, s in enumerate(sides[1:], 1):                             # the beam over the openings, and a post at each corner
        box(s, 0, s.L, -.3, 0, FLOOR - .5, FLOOR, 'white', 'TLR')
        if i % 2 == 0:
            box(Side(s.b, s.b + s.t), -.42, 0, -.42, 0, K.ZB, FLOOR - .5, 'concrete', 'TB')
    solid = Side((6.9, -1.86), (-8.6, -1.86))
    face(solid, 3.0, 4.0, G + .28, G + 2.4, 'door', .02)
    face(solid, 2.9, 4.1, G + .28, G + 2.5, 'frame', .01)
    for x, y in ((5.6, .3), (-.4, 1.8), (-6.6, 3.4)):                 # lamps on the ceiling
        poly([(x - .35, y - .18, FLOOR - .07), (x - .35, y + .18, FLOOR - .07), (x + .35, y + .18, FLOOR - .07), (x + .35, y - .18, FLOOR - .07)], 'lamp')
    roof = Side((-9, -12), (6, -12))
    for s, o, w, d, h in ((3.4, -3.5, 1.7, 1.5, 1.0), (8.6, -3.7, 1.7, 1.5, 1.0), (4.0, 1.2, 1.1, 1.1, .7), (9.0, 1.0, 1.1, 1.1, .7), (3.2, -14.5, 1.2, .9, .6)):
        unit(roof, s, o, w, d, 8.6, h)


def bridgeway_corner():
    s = Side((4.12, 11.98), (-2.4, 12.42)).part(0, 6.5, .12)
    holes = [(1.0, 2.2, 4.65, 6.45), (4.0, 5.2, 4.65, 6.45)]
    holed(s, K.ZB, 3.35, [(4.2, 5.2, .32, 2.5)], 'concrete')
    solid_door(s, 4.2, 5.2, .32, 2.18, wall_mat='concrete')
    holed(s, 3.35, 9.0, holes, 'siding')
    for h in holes:
        white_window(s, *h)
    face(s, 0, s.L, 3.33, 3.61, 'white', .02)
    # it wraps a narrow strip of the plaza side, as the photo from the footbridge shows
    e = Side(s.at(0) + (s.n * -1.1), s.at(0))
    holed(e, 3.35, 9.0, [], 'siding')
    holed(e, K.ZB, 3.35, [], 'concrete')
    quad((*e.at(0, -.4), K.ZB), (*e.at(0), K.ZB), (*e.at(0), 9.0), (*e.at(0, -.4), 9.0), 'white')
    sweep([tuple(e.a), tuple(s.a), tuple(s.b)], [(0, 8.86), (.16, 8.86), (.16, 9.2), (-.45, 9.2)], ['cap'] * 3, ends='cap')
    box(s, 3.9, 5.5, 0, .9, 2.75, 2.87, 'white', 'K')
    face(s, 3.45, 3.7, 2.3, 2.55, 'lamp', .03)
    b = s.b - s.n * .6                                             # closes the end against the old side wall
    quad((*s.b, 3.35), (*b, 3.35), (*b, 9.0), (*s.b, 9.0), 'siding')


def plasma():
    s = Side((8.25, 12.42), (-7.0, 13.34)).part(0, 15.25, .2)
    G = .3
    holed(s, K.ZB, 6.85, [(4.2, 5.25, G, G + 2.15)], 'cream')
    holed(s, 6.85, 7.75, [], 'cream')
    face(s, 0, s.L, 6.82, 6.9, 'creamline', .02)
    for a, b in ((s.a, s.a - s.n * .5), (s.b, s.b - s.n * .5)):
        w = Side(b, a) if a is s.a else Side(a, b)
        quad((*w.a, K.ZB), (*w.b, K.ZB), (*w.b, 7.75), (*w.a, 7.75), 'cream')
    box(s, 0, s.L, -.45, .06, 7.7, 7.88, 'white', '')
    box(s, 0, s.L, -.45, -.4, 6.5, 7.72, 'cream', 'TB')                    # the parapet's inner side
    solid_door(s, 4.2, 5.25, G, 2.15, wall_mat='cream')
    # the little white awning over it
    a, b, z = 3.95, 5.5, G + 2.3
    P, Q, p, q = s.at(a, .95), s.at(b, .95), s.at(a), s.at(b)
    quad((*P, z), (*Q, z), (*q, z + .75), (*p, z + .75), 'white')
    quad((*p, z + .7), (*q, z + .7), (*Q, z - .05), (*P, z - .05), 'white')
    for x, y in ((p, P), (Q, q)):
        t = [(*x, z), (*y, z), (*(p if x is p else q), z + .75)]
        poly(t, 'white'), poly(t[::-1], 'white')
    box(s, 3.6, 5.9, 0, 1.2, -1.0, G, 'concrete', 'KB')
    meters(s, 7.1, G)
    box(s, 5.95, 6.15, 0, .16, G + 1.2, G + 1.5, 'line', 'K')
    face(s, 3.2, 3.45, G + 2.6, G + 2.85, 'lamp', .03)
    downpipe(s, 14.6, -.6, 7.2)
    downpipe(s, .5, -.6, 7.2)
    for a, b in ((10.2, 11.2), (12.2, 13.2)):                            # two small blocked-up windows
        face(s, a, b, G + 2.5, G + 3.3, 'creamline', .015)
        box(s, a - .08, b + .08, 0, .07, G + 2.4, G + 2.5, 'concrete', 'K')
    roof = Side((-6, 7), (6, 7))
    unit(roof, 2.0, 1.5, 1.9, 1.7, 7.4, 1.0)
    unit(roof, 7.2, 1.0, 1.9, 1.7, 7.4, 1.0)
    tube(roof.at(4.6, 9), .14, 7.3, 8.1, 'kit', 7)


def medallion():
    s = Side((5.5, 13.9), (-2.7, 14.32)).part(0, 8.2, .2)
    G = .45
    holes = [(1.1, 2.1, G, G + 2.15), (3.5, 6.1, G + .5, G + 3.2), (1.2, 2.6, G + 4.6, G + 5.8), (5.2, 6.6, G + 4.6, G + 5.8)]
    holed(s, K.ZB, G + .5, holes, 'concrete')
    holed(s, G + .5, 8.45, holes, 'tan')
    for a, b in ((s.a, s.a - s.n * .5), (s.b, s.b - s.n * .5)):
        w = Side(b, a) if a is s.a else Side(a, b)
        quad((*w.a, K.ZB), (*w.b, K.ZB), (*w.b, 8.45), (*w.a, 8.45), 'tan')
    box(s, 0, s.L, -.45, .07, 8.4, 8.6, 'brown', '')
    box(s, 0, s.L, -.45, -.4, 7.8, 8.42, 'tan', 'TB')                     # the parapet's inner side
    solid_door(s, 1.1, 2.1, G, 2.15, 'brown', wall_mat='tan')
    roll_door(s, *holes[1], wall_mat='tan')
    box(s, 3.2, 6.4, 0, 1.3, -1.0, G + .45, 'concrete', 'KB')             # the loading step, with its rubber bumpers
    for x in (3.5, 5.9):
        box(s, x, x + .22, 1.3, 1.42, G + .1, G + .42, 'line', 'K')
    for h in holes[2:]:
        glazing(s, *h, 2, 2, 'frame', wall_mat='tan')
        box(s, h[0] - .12, h[1] + .12, 0, .1, h[2] - .14, h[2], 'concrete', 'K')
    face(s, 2.35, 2.6, G + 2.3, G + 2.55, 'lamp', .03)
    meters(s, 6.75, G)
    downpipe(s, .35, -.6, 7.9, 'pipe')
    roof = Side((-3, 6), (4, 6))
    unit(roof, 3.6, 0, 1.5, 1.3, 8.0, .8)
    tube(roof.at(5.2, 4.5), .13, 7.9, 8.7, 'kit', 7)


# What of the old model goes, by where a face's middle is, which way it looks and its material.
IVY = lambda m: 'ivy' in m
JOBS = {
    'bridgeway_centre_west': (bridgeway_west, lambda c, n, m: IVY(m) or (c.y > -2.1 and abs(n.z) < .3 and c.z < 8.6 and n.x > -.7 and n.x + n.y > 0)),
    'bridgeway_centre_corner': (bridgeway_corner, lambda c, n, m: IVY(m)),
    'plasma_center': (plasma, lambda c, n, m: c.y > 11.5 and '_0_' not in m and 'roof' not in m),
    'main_tan_medallion': (medallion, lambda c, n, m: c.y > 13.2 and '_0_' not in m and '_1_' not in m and 'roof' not in m),
}


def keep_old(drop):
    """The model as it was, without the parts `drop` picks out and without an earlier run's work."""
    with bpy.data.libraries.load(K.OUT_BLEND) as (src, dst):
        dst.objects = [STEM]
    ob = dst.objects[0]
    for lib in list(bpy.data.libraries):       # or the file couldn't be saved over
        bpy.data.libraries.remove(lib)
    me = ob.data
    names = [m.name for m in me.materials]
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    gone = [f for f in bm.faces if '_back_' in names[f.material_index] or drop(f.calc_center_median(), f.normal, names[f.material_index])]
    print('TRIS kept', len(bm.faces) - len(gone), 'dropped', len(gone))
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    bm.to_mesh(me)
    bm.free()
    for m in me.materials:                     # or the new ones would be numbered .001, which the map doesn't know
        if '_back_' in m.name:
            m.name = 'gone'
    return ob


def finish(old):
    keys = [k for k in MATS if k in {m for _, m in K.FACES}]
    bm = K.build_mesh(keys, MATS)
    K.paint_light(bm, keys, MATS, 7.0, 0.0)
    me = bpy.data.meshes.new(STEM + '_back')
    bm.to_mesh(me)
    bm.free()
    for i, k in enumerate(keys):
        tile, colour = MATS[k]
        m = bpy.data.materials.new(f'{STEM}_back_{i}_lamp' if tile == 'lamp' else f'{STEM}_back_{i}_paint_{tile}')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*colour, 1)
        me.materials.append(m)
    new = bpy.data.objects.new(STEM + '_back', me)
    for o in (old, new):
        bpy.context.scene.collection.objects.link(o)
        o.select_set(True)
    bpy.context.view_layer.objects.active = old
    bpy.ops.object.join()
    old.name = STEM
    slots = old.material_slots
    used = {p.material_index for p in old.data.polygons}
    for i in reversed(range(len(slots))):
        if i not in used:
            old.active_material_index = i
            bpy.ops.object.material_slot_remove()
    old.data.calc_loop_triangles()
    print('TRIS', len(old.data.loop_triangles), 'SIZE', tuple(round(v, 1) for v in old.dimensions))
    bpy.ops.wm.save_as_mainfile(filepath=K.OUT_BLEND, compress=True)
    bpy.ops.export_scene.gltf(filepath=K.OUT_GLB, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_normals=False, export_texcoords=True,
                              export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                              export_materials='EXPORT')


K.FOOT[0] = 0.0
build, drop = JOBS[STEM]
old = keep_old(drop)
build()
finish(old)
