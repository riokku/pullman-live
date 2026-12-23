# The parts the Bishop Boulevard models share (the hospital and the hotel, decision 0214): a small mesh
# builder in the map's own directions, walls that follow the ground, windows, hipped roofs of
# standing-seam metal or shingle, letters, and the painted light in the vertex colours.
#
# Points are given as map metres (x east, z south) and heights above Z = 0, the lowest ground under the
# outline's corners, where the map seats a model. The model's origin is the outline's centre.
import json
import math
import os
import random

import bmesh
import bpy
from mathutils import Vector, geometry, noise
from mathutils.bvhtree import BVHTree

Z = Vector((0, 0, 1))
# Each tile's real size in metres (across, up). 'seam' is the siding tile turned to run down the slope.
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4), 'flat_roof': (6.0, 6.0),
        'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4), 'shingle': (2.4, 2.4)}


class Kit:
    def __init__(self, stem, ground_file, centre, mats, seed, seams=(), high=12.0, low=0.35, dark=0.3):
        """`mats`: key -> (tile, colour); tile 'lamp' glows at night. `seams`: keys whose siding boards run down the slope.
        `high`: how far up the walls are in full light; `low`: how much of it reaches their feet, 0 to 1. `dark`: the share of windows left dark at night."""
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.stem, self.mats, self.seams, self.high, self.low, self.dark = stem, mats, set(seams), high, low, dark
        self.cx, self.cz = centre
        self.g = json.load(open(ground_file))
        self.rng = random.Random(seed)
        self.faces = []

    # ---- the ground and places --------------------------------------------------------------------
    def ground_xy(self, x, y):
        g = self.g
        s, rows = g['step'], g['rows']
        fx = min(max((x - g['x0']) / s, 0), len(rows[0]) - 1.001)
        fy = min(max((y - g['y0']) / s, 0), len(rows) - 1.001)
        c, r = int(fx), int(fy)
        tx, ty = fx - c, fy - r
        return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty

    def ground(self, x, z):
        return self.ground_xy(x - self.cx, self.cz - z)

    def p(self, x, z, h):
        return Vector((x - self.cx, self.cz - z, h))

    # ---- faces ------------------------------------------------------------------------------------
    def poly(self, pts, mat, out=None):
        """A flat face through (x, z, h) points. `out` (x, z, h) says which way it faces, whatever order the points come in."""
        vs = [self.p(*q) for q in pts]
        if out is not None:
            n = Vector((0, 0, 0))
            for a, b in zip(vs, vs[1:] + vs[:1]):
                n += a.cross(b)
            if n.dot(Vector((out[0], -out[1], out[2]))) < 0:
                vs.reverse()
        self.faces.append((vs, mat))

    def up(self, pts, mat):
        self.poly(pts, mat, (0, 0, 1))

    def down(self, pts, mat):
        self.poly(pts, mat, (0, 0, -1))

    def flat(self, outline, h, mat, up=True):
        """A level roof or ceiling over any outline of (x, z) points."""
        vs = [Vector(q) for q in outline]
        res = geometry.delaunay_2d_cdt(vs, [], [list(range(len(vs)))], 1, 1e-4, True)
        for tri in res[2]:
            self.poly([(res[0][k].x, res[0][k].y, h) for k in tri], mat, (0, 0, 1 if up else -1))

    def box(self, ring, h0, h1, mat, top=None, bottom=False):
        """An upright box on a ring of (x, z) corners. h0 = None stands it in the ground."""
        c = centre_of(ring)
        for p, q in zip(ring, ring[1:] + ring[:1]):
            s = Side(self, p, q, c)
            s.wall(h0, h1, mat)
        if top is not False:
            self.up([(*q, h1) for q in ring], top or mat)
        if bottom:
            self.down([(*q, h0) for q in ring], mat)

    def bar(self, a, b, w, t, mat):
        """A square-cut beam from a to b (x, z, h), w wide and t deep, its top on the line."""
        A, B = Vector(a), Vector(b)
        d = (B - A)
        f = Vector((d.x, d.y, 0)).normalized()
        n = Vector((-f.y, f.x, 0)) * (w / 2)
        dn = Vector((0, 0, -t))
        q = [A - n, B - n, B + n, A + n]
        self.poly(q, mat, (0, 0, 1))
        self.poly([v + dn for v in q], mat, (0, 0, -1))
        for i in range(4):
            u, v = q[i], q[(i + 1) % 4]
            m = (u + v) / 2 - (A + B) / 2
            self.poly([u, v, v + dn, u + dn], mat, (m.x, m.y, 0))

    def ridge(self, a, b, mat, w=0.36):
        """A cap along a roof's hip or ridge: a thin light line, as a painter would pick it out."""
        A, B = Vector(a), Vector(b)
        d = Vector((B.x - A.x, B.y - A.y, 0)).normalized()
        n = Vector((-d.y, d.x, 0)) * (w / 2)
        lift = Vector((0, 0, 0.05))
        mid = Vector((0, 0, 0.12))
        for sgn in (1, -1):
            self.up([A + mid, B + mid, B + n * sgn + lift - Vector((0, 0, 0.05)), A + n * sgn + lift - Vector((0, 0, 0.05))], mat)

    def eaves(self, ring, h, depth, fascia, soffit, skip=()):
        """The edge board and the underside of a roof whose eaves run round `ring` at height h."""
        c = centre_of(ring)
        for i, (p, q) in enumerate(zip(ring, ring[1:] + ring[:1])):
            if i not in skip:
                Side(self, p, q, c).wall(h - depth, h, fascia)
        self.flat(ring, h - depth, soffit, up=False)

    def pyramid(self, ring, h, top, rise, mat, cap, depth=0.35, fascia='gutter', soffit='soffit', skip=()):
        """A hipped roof over a four-cornered ring, rising to the ridge `top` (two (x, z) points, nearest
        ring[0]/ring[3] first, or one point twice): sides 0-1 and 2-3 slope to the ridge, 1-2 and 3-0 are the hips' ends."""
        a, b, c, d = ring
        r0, r1 = (*top[0], h + rise), (*top[1], h + rise)
        self.up([(*a, h), (*b, h), r1, r0], mat)
        self.up([(*c, h), (*d, h), r0, r1], mat)
        self.up([(*b, h), (*c, h), r1], mat)
        self.up([(*d, h), (*a, h), r0], mat)
        for p, r in ((a, r0), (d, r0), (b, r1), (c, r1)):
            self.ridge((*p, h), r, cap)
        if (Vector(top[0]) - Vector(top[1])).length > 0.1:
            self.ridge(r0, r1, cap)
        self.eaves(ring, h, depth, fascia, soffit, skip)

    def lit(self):
        return 'glass_dark' if self.rng.random() < self.dark else 'glass'

    def ball(self, x, z, h, r, mat, segs=6, rings=4, squash=1.0):
        def at(i, j):
            t, f = math.pi * i / rings, 2 * math.pi * j / segs
            return (x + r * math.sin(t) * math.cos(f), z + r * math.sin(t) * math.sin(f), h - r * squash * math.cos(t))
        for i in range(rings):
            for j in range(segs):
                pts = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]
                if i == 0:
                    pts = [pts[0], pts[2], pts[3]]
                elif i == rings - 1:
                    pts = pts[:3]
                m = [sum(q[k] for q in pts) / len(pts) for k in range(3)]
                self.poly(pts, mat, (m[0] - x, m[1] - z, m[2] - h))

    # ---- out --------------------------------------------------------------------------------------
    def save(self, script, out_blend, out_glb):
        keys = list(self.mats)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        for vs, mat in self.faces:
            try:
                f = bm.faces.new([bm.verts.new(v) for v in vs])
            except ValueError:
                continue
            f.material_index = keys.index(mat)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
        bm.normal_update()
        for f in bm.faces:
            key = keys[f.material_index]
            tile = self.mats[key][0]
            if tile not in TILE:
                for l in f.loops:
                    l[uvl].uv = (0.5, 0.5)
                continue
            tw, th = TILE[tile]
            n = f.normal
            if abs(n.z) > 0.985 and key not in self.seams:
                tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
            elif abs(n.z) > 0.9999:
                tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
            else:
                tx = Z.cross(n).normalized()
                ty = n.cross(tx).normalized()
            # The map draws shingles itself (src/roofTiles.ts): it needs metres down from the ridge, never above it.
            top = max(l.vert.co.dot(ty) for l in f.loops) if tile == 'shingle' else 0
            for l in f.loops:
                p = l.vert.co
                if tile == 'shingle':
                    l[uvl].uv = (p.dot(tx) / tw + 60, 1 - (top - p.dot(ty)) / th)
                    continue
                l[uvl].uv = (p.dot(ty) / 3.4, p.dot(tx) / 3.4) if key in self.seams else (p.dot(tx) / tw, p.dot(ty) / th)
        self.paint(bm, keys)
        me = bpy.data.meshes.new(self.stem)
        bm.to_mesh(me)
        bm.free()
        for i, k in enumerate(keys):
            tile, colour = self.mats[k]
            m = bpy.data.materials.new(f'{self.stem}_{i}_lamp' if tile == 'lamp' else f'{self.stem}_{i}_paint_{tile}')
            m.use_nodes = True
            bsdf = m.node_tree.nodes['Principled BSDF']
            bsdf.inputs['Base Color'].default_value = (*colour, 1)
            bsdf.inputs['Roughness'].default_value = 0.9
            me.materials.append(m)
        obj = bpy.data.objects.new(self.stem, me)
        bpy.context.scene.collection.objects.link(obj)
        me.color_attributes.active_color = me.color_attributes['Col']
        me.calc_loop_triangles()
        by = {}
        for t in me.loop_triangles:
            by[keys[t.material_index]] = by.get(keys[t.material_index], 0) + 1
        print('BY MATERIAL', by)
        print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))
        for path in (script, __file__):   # keep the build scripts inside the .blend, as the other landmarks do
            bpy.data.texts.new(os.path.basename(path)).write(open(path, encoding='utf8').read())
        bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True,
                                  export_apply=True, export_normals=False, export_texcoords=True,
                                  export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                                  export_materials='EXPORT')

    def paint(self, bm, keys):
        """The painted light: warm tops, cool shade in the corners and under eaves, damp at the walls' feet."""
        tree = BVHTree.FromBMesh(bm)
        col = bm.loops.layers.float_color.new('Col')
        dirs = []
        for i in range(24):
            zc = 1 - (i + 0.5) / 24
            r = math.sqrt(1 - zc * zc)
            dirs.append(Vector((r * math.cos(i * 2.39996), r * math.sin(i * 2.39996), zc)))

        def open_sky(p, n):
            t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
            t2 = n.cross(t1)
            hits = 0
            for d in dirs:
                w = t1 * d.x + t2 * d.y + n * d.z
                if w.z < -0.2 and p.z < self.ground_xy(p.x, p.y) + 0.5:
                    hits += 1
                elif tree.ray_cast(p + n * 0.09, w, 5.0)[0] is not None:
                    hits += 1
            return 1 - hits / len(dirs)

        cache = {}
        for f in bm.faces:
            tile = self.mats[keys[f.material_index]][0]
            mid = f.calc_center_median()
            for l in f.loops:
                p = l.vert.co
                if tile == 'lamp':
                    l[col] = (1, 1, 1, 1)
                    continue
                q = p.lerp(mid, 0.04)   # just inside the face, so a corner isn't lost in the wall beside it
                key = (l.vert.index, f.index)
                ao = cache.setdefault(key, open_sky(q, f.normal))
                above = p.z - self.ground_xy(p.x, p.y)
                h = min(max(above / self.high, 0), 1)
                s = h * h * (3 - 2 * h)
                if f.normal.z > 0.6:      # open to the sky: the roofs
                    s = max(s, 0.8)
                light = Vector((0.68, 0.68, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), max(s, self.low))
                shade = Vector((0.42, 0.44, 0.64)).lerp(Vector((1, 1, 1)), ao ** 0.9)
                c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
                wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
                tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
                c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
                if tile in ('brick', 'stone', 'siding') and above < 1.2 and f.normal.z < 0.5:
                    d = min(max(1 - above / 1.2, 0), 1)
                    c = Vector((c.x * (1 - 0.2 * d), c.y * (1 - 0.12 * d), c.z * (1 - 0.2 * d)))
                if tile == 'glass':
                    c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
                l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)


def centre_of(ring):
    return (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))


class Side:
    """One straight wall from p to q (map x, z), facing away from the point `inside`. Lengths run from p."""
    def __init__(self, kit, p, q, inside):
        self.k, self.a, self.b = kit, Vector(p), Vector(q)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        n = Vector((-self.t.y, self.t.x))
        self.n = n if (self.a - Vector(inside)).dot(n) > 0 else -n

    def at(self, s, out=0.0):
        v = self.a + self.t * s + self.n * out
        return (v.x, v.y)

    def quad(self, s0, s1, h0, h1, out, mat):
        """An upright panel `out` metres proud of the wall."""
        p, q = self.at(s0, out), self.at(s1, out)
        self.k.poly([(*p, h0), (*q, h0), (*q, h1), (*p, h1)], mat, (self.n.x, self.n.y, 0))

    def wall(self, h0, h1, mat, s0=0.0, s1=None, out=0.0):
        """The wall itself. h0 = None carries it into the ground; h1 may be a pair of heights (a sloping top)."""
        s1 = self.L if s1 is None else s1
        n = max(1, math.ceil((s1 - s0) / 5)) if h0 is None else 1
        ta, tb = h1 if isinstance(h1, tuple) else (h1, h1)
        for i in range(n):
            u, v = i / n, (i + 1) / n
            p, q = self.at(s0 + (s1 - s0) * u, out), self.at(s0 + (s1 - s0) * v, out)
            f0, f1 = (self.k.ground(*p) - 0.6, self.k.ground(*q) - 0.6) if h0 is None else (h0, h0)
            self.k.poly([(*p, f0), (*q, f1), (*q, ta + (tb - ta) * v), (*p, ta + (tb - ta) * u)], mat, (self.n.x, self.n.y, 0))

    def foot(self, rise, out, mat, s0=0.0, s1=None):
        """A base course following the ground, `rise` metres up the wall, with a ledge on top."""
        s1 = self.L if s1 is None else s1
        n = max(1, math.ceil((s1 - s0) / 8))
        for i in range(n):
            sa, sb = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
            p, q = self.at(sa, out), self.at(sb, out)
            ga, gb = self.k.ground(*p), self.k.ground(*q)
            self.k.poly([(*p, ga - 0.6), (*q, gb - 0.6), (*q, gb + rise), (*p, ga + rise)], mat, (self.n.x, self.n.y, 0))
            self.k.up([(*p, ga + rise), (*q, gb + rise), (*self.at(sb), gb + rise), (*self.at(sa), ga + rise)], mat)

    def band(self, h0, h1, out, mat, s0=0.0, s1=None, ends=True, top=True, bottom=True):
        """A course standing proud of the wall: a sill, a cornice, a fascia."""
        s1 = self.L if s1 is None else s1
        self.quad(s0, s1, h0, h1, out, mat)
        p, q, P, Q = self.at(s0), self.at(s1), self.at(s0, out), self.at(s1, out)
        if top:
            self.k.up([(*p, h1), (*q, h1), (*Q, h1), (*P, h1)], mat)
        if bottom:
            self.k.down([(*p, h0), (*q, h0), (*Q, h0), (*P, h0)], mat)
        if ends:
            for a, b, s in ((p, P, -1), (q, Q, 1)):
                self.k.poly([(*a, h0), (*b, h0), (*b, h1), (*a, h1)], mat, (self.t.x * s, self.t.y * s, 0))

    def window(self, s0, s1, h0, h1, cols=1, rows=1, frame='frame', sill=None, glass=None, bar=0.08, trim=0.12):
        """A window: a frame, its glass, glazing bars between the panes and, if named, a sill."""
        k = self.k
        self.quad(s0 - trim, s1 + trim, h0 - trim, h1 + trim, 0.04, frame)
        self.quad(s0, s1, h0, h1, 0.07, glass or k.lit())
        for i in range(1, cols):
            s = s0 + (s1 - s0) * i / cols
            self.quad(s - bar / 2, s + bar / 2, h0, h1, 0.1, frame)
        for i in range(1, rows):
            h = h0 + (h1 - h0) * i / rows
            self.quad(s0, s1, h - bar / 2, h + bar / 2, 0.1, frame)
        if sill:
            self.band(h0 - trim - 0.14, h0 - trim, 0.14, sill, s0 - trim - 0.08, s1 + trim + 0.08, bottom=False)

    def letters(self, text, s_mid, h, size, out, mat, back=False, font=None, shear=0.0, width=None):
        """Plain letters standing on height h, reading left to right from outside, centred at s_mid."""
        cu = bpy.data.curves.new('letters', 'FONT')
        cu.body, cu.size, cu.resolution_u, cu.align_x, cu.shear = text, size, 1, 'CENTER', shear
        if font:
            cu.font = bpy.data.fonts.load(font)
        ob = bpy.data.objects.new('letters', cu)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.update()
        me = ob.to_mesh()
        across = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
        scale = width / across if width else 1.0
        # Reading direction: to the right when facing the wall from outside.
        right = Vector((-self.n.y, self.n.x))
        sgn = -1 if self.t.dot(right) > 0 else 1
        faces = [[me.vertices[i].co.copy() for i in p.vertices] for p in me.polygons]
        for f in faces:
            pts = [(*self.at(s_mid + sgn * v.x * scale, out), h + v.y * (scale if width else 1)) for v in f]
            self.k.poly(pts, mat, (self.n.x, self.n.y, 0))
            if back:
                self.k.poly(pts, mat, (-self.n.x, -self.n.y, 0))
        ob.to_mesh_clear()
        bpy.data.objects.remove(ob)
