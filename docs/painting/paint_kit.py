# Shared parts for the painting scripts of decision 0216 (Pullman Building Supply, its lumber shed,
# Lincoln Middle School and the former Rite Aid): the mesh builder, walls with openings, block
# lettering, and the last step that paints the light and saves the model. The older scripts each
# carry their own copy of these; new ones can import this file instead (it sits beside them).
#
# 1 unit = 1 m. A script builds in its own square frame (u along the front, v back from it) and
# gives the kit the frame's origin and turn, so nothing has to be worked out on the slant.
#
# Materials: MATS maps a key to (tile, linear colour) or (tile, colour, 'turn') or (tile, colour, 0.5).
# 'turn' lays the tile on its side: the siding tile's boards then stand upright, as ribbed metal walls
# do. A number shrinks the tile, for small block.
import bpy, bmesh, sys, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

Z = Vector((0, 0, 1))
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}


def arguments():
    """<ground.json> <out.blend> <out.glb>, whether run by Blender or by Python."""
    return (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])[:3]


class Ground:
    """The lidar ground round the building, in metres above the model's Z = 0."""
    def __init__(self, path):
        self.g = json.load(open(path))

    def __call__(self, x, y):
        s, rows = self.g['step'], self.g['rows']
        fx = min(max((x - self.g['x0']) / s, 0), len(rows[0]) - 1.001)
        fy = min(max((y - self.g['y0']) / s, 0), len(rows) - 1.001)
        c, r = int(fx), int(fy)
        tx, ty = fx - c, fy - r
        low = rows[r][c] * (1 - tx) + rows[r][c + 1] * tx
        high = rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx
        return low * (1 - ty) + high * ty


class Side:
    """One side, from a to b with the outside on the right (as round an anticlockwise outline)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


class Kit:
    def __init__(self, stem, mats, ground, origin=(0.0, 0.0), turn=0.0, foot=-1.5, dark_share=0.25):
        """`turn` is the frame's turn in degrees, anticlockwise from above; `foot` is where walls start, below the ground."""
        self.stem, self.mats, self.ground = stem, mats, ground
        self.origin, self.c, self.s = origin, math.cos(math.radians(turn)), math.sin(math.radians(turn))
        self.foot, self.dark_share = foot, dark_share
        self.faces = []
        self.rng = random.Random(37)   # which windows stay dark at night

    def world(self, u, v):
        return self.origin[0] + u * self.c - v * self.s, self.origin[1] + u * self.s + v * self.c

    def ground_at(self, u, v):
        return self.ground(*self.world(u, v))

    # ---- plain shapes ------------------------------------------------------------------------
    def poly(self, pts, mat):
        self.faces.append(([Vector(p) for p in pts], mat))

    def quad(self, a, b, c, d, mat):
        self.poly([a, b, c, d], mat)

    def both(self, pts, mat):
        """A thin sheet seen from both sides."""
        pts = [Vector(p) for p in pts]
        n = (pts[1] - pts[0]).cross(pts[2] - pts[0]).normalized() * 0.003
        self.poly([p + n for p in pts], mat)            # a little apart, or welding the corners would drop one of them
        self.poly([p - n for p in reversed(pts)], mat)

    def box(self, u0, u1, v0, v1, z0, z1, mat, skip='B', top=None):
        """An upright box; `skip` leaves out sides: T(op), B(ottom), S, E, N, W."""
        b = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        if 'T' not in skip: self.poly([(*p, z1) for p in b], top or mat)
        if 'B' not in skip: self.poly([(*p, z0) for p in reversed(b)], mat)
        for k, s in enumerate('SENW'):
            if s not in skip:
                a, c = b[k], b[(k + 1) % 4]
                self.quad((*a, z0), (*c, z0), (*c, z1), (*a, z1), mat)

    def post(self, u, v, r, z0, z1, mat, sides=6, top=None):
        """A round post."""
        ring = [(u + r * math.cos(2 * math.pi * k / sides), v + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
        for k in range(sides):
            a, b = ring[k], ring[(k + 1) % sides]
            self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
        self.poly([(*p, z1) for p in ring], top or mat)

    def bar(self, a, b, w, mat, up=Z):
        """A thin bar from a to b, `w` wide across `up`: a flat strip seen from both sides."""
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        side = up.cross(d)
        across = d.cross(side).normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        h = across * (w / 2)
        self.both([a - h, b - h, b + h, a + h], mat)

    def flat(self, outline, z, mat, up=True):
        """A level face over a (possibly concave) outline; `z` is a height or a function of (u, v)."""
        height = z if callable(z) else (lambda u, v: z)
        verts, _, faces, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in outline], [], [list(range(len(outline)))], 1, 1e-4, True)
        for f in faces:
            pts = [(verts[i].x, verts[i].y, height(verts[i].x, verts[i].y)) for i in f]
            area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
            self.poly(pts if (area > 0) == up else list(reversed(pts)), mat)

    # ---- walls -------------------------------------------------------------------------------
    def wall(self, a, b, z0, z1, mat):
        """A wall from a to b; its foot and top are heights, or pairs of heights (at a, at b)."""
        lo = z0 if isinstance(z0, tuple) else (z0, z0)
        hi = z1 if isinstance(z1, tuple) else (z1, z1)
        self.quad((*a, lo[0]), (*b, lo[1]), (*b, hi[1]), (*a, hi[0]), mat)

    def holed(self, side, z0, z1, holes, mat):
        """A level-topped wall round its openings (s0, s1, z0, z1)."""
        edges = sorted({0.0, side.L} | {min(max(s, 0.0), side.L) for h in holes for s in h[:2]})
        for s0, s1 in zip(edges, edges[1:]):
            spans = [(z0, z1)]
            for h in holes:
                if h[0] <= s0 + 1e-6 and h[1] >= s1 - 1e-6:
                    spans = [p for a, b in spans for p in ((a, min(b, h[2])), (max(a, h[3]), b)) if p[1] - p[0] > 1e-4]
            for a, b in spans:
                self.wall(side.at(s0), side.at(s1), a, b, mat)

    def panel(self, side, s0, s1, z0, z1, mat, out=0.1, back=0.0, skip=''):
        """A slab standing `out` metres proud of a wall: its face, ends (L, R), top (T) and underside (B)."""
        a, b, A, B = side.at(s0, back), side.at(s1, back), side.at(s0, out), side.at(s1, out)
        self.quad((*A, z0), (*B, z0), (*B, z1), (*A, z1), mat)
        if 'L' not in skip: self.quad((*a, z0), (*A, z0), (*A, z1), (*a, z1), mat)
        if 'R' not in skip: self.quad((*B, z0), (*b, z0), (*b, z1), (*B, z1), mat)
        if 'T' not in skip: self.quad((*A, z1), (*B, z1), (*b, z1), (*a, z1), mat)
        if 'B' not in skip: self.quad((*a, z0), (*b, z0), (*B, z0), (*A, z0), mat)

    def on(self, side, s0, s1, z0, z1, mat, out=0.02):
        """A flat patch lying on a wall."""
        a, b = side.at(s0, out), side.at(s1, out)
        self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)

    def reveal(self, side, s0, s1, z0, z1, deep, mat, sill=None):
        """The sides, head and sill of an opening, back to `deep` metres inside the wall."""
        for s, left in ((s0, True), (s1, False)):
            a, b = side.at(s), side.at(s, -deep)
            if left: self.quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
            else: self.quad((*b, z0), (*a, z0), (*a, z1), (*b, z1), mat)
        a, b, c, d = side.at(s0), side.at(s1), side.at(s1, -deep), side.at(s0, -deep)
        self.quad((*d, z1), (*c, z1), (*b, z1), (*a, z1), mat)
        self.quad((*a, z0), (*b, z0), (*c, z0), (*d, z0), sill or mat)

    def lit(self):
        return 'glass_dark' if self.rng.random() < self.dark_share else 'glass'

    def glazing(self, side, s0, s1, z0, z1, cols, rows, frame='frame', deep=0.12, bar=0.09, reveal='frame', glass=None):
        """Glass set into a wall behind bars. `cols` is a number of panes or the places of the bars between (metres from s0); `rows` lists the heights of the cross bars."""
        cuts = [(s1 - s0) * k / cols for k in range(1, cols)] if isinstance(cols, int) else list(cols)
        edges = [0.0, *cuts, s1 - s0]
        levels = [z0, *rows, z1]
        if (len(edges) - 1) * (len(levels) - 1) + 1 < 2 * len(edges) + len(rows) + 1:   # few panes: one sheet of frame with them laid on it
            self.on(side, s0, s1, z0, z1, frame, out=-deep)
            for a, b in zip(edges, edges[1:]):
                mat = glass or self.lit()
                for c, d in zip(levels, levels[1:]):
                    self.on(side, s0 + a + (bar if a == 0 else bar / 2), s0 + b - (bar if b == edges[-1] else bar / 2),
                            c + (bar if c == z0 else bar / 2), d - (bar if d == z1 else bar / 2), mat, out=-deep + 0.03)
            self.reveal(side, s0, s1, z0, z1, deep, reveal)
            return
        for a, b in zip(edges, edges[1:]):
            self.on(side, s0 + a, s0 + b, z0, z1, glass or self.lit(), out=-deep)
        for e in edges:
            m = min(max(s0 + e, s0 + bar / 2), s1 - bar / 2)
            self.on(side, m - bar / 2, m + bar / 2, z0, z1, frame, out=-deep + 0.05)
        for h in [z0 + bar / 2, *rows, z1 - bar / 2]:
            self.on(side, s0, s1, h - bar / 2, h + bar / 2, frame, out=-deep + 0.06)
        self.reveal(side, s0, s1, z0, z1, deep, reveal)

    def rollup(self, side, s0, s1, z0, z1, mat, frame, seam, lights=True, deep=0.15):
        """A roll-up door: its slats, a strip of lights and the trim round it."""
        self.on(side, s0, s1, z0, z1, mat, out=-deep)
        self.reveal(side, s0, s1, z0, z1, deep, frame)
        n = 4
        for k in range(1, n):
            z = z0 + (z1 - z0) * k / n
            self.on(side, s0, s1, z - 0.02, z + 0.02, seam, out=-deep + 0.02)
        if lights:
            w = (s1 - s0) / 4
            for k in range(4):
                self.on(side, s0 + w * k + 0.15, s0 + w * (k + 1) - 0.15, z0 + (z1 - z0) * 0.54, z0 + (z1 - z0) * 0.7, self.lit(), out=-deep + 0.03)
        for a, b, c, d in ((s0 - 0.18, s0, z0, z1 + 0.18), (s1, s1 + 0.18, z0, z1 + 0.18), (s0, s1, z1, z1 + 0.18)):
            self.on(side, a, b, c, d, frame, out=0.03)

    # ---- lettering: plain capitals drawn with one brush width -----------------------------------
    def letters(self, side, s_mid, out, z_mid, text, high, mat, width=None, chunky=0.2, tip=0.0, round_=False):
        """A line of plain capitals centred at s_mid, z_mid; `width` squeezes or stretches it to fit."""
        gap = 0.2
        shapes = [LETTERS[ch] if ch != ' ' else (0.3, []) for ch in text]
        long = sum(w for w, _ in shapes) + gap * (len(text) - 1)
        kx = (width / (long * high)) if width else 1.0
        st = -long / 2
        rng = random.Random(text)
        for w, lines in shapes:
            lean, bob = (rng.random() - 0.5) * tip, (rng.random() - 0.5) * tip * 0.6
            for line in lines:
                for piece in stroke(rounded(line) if round_ else line, chunky / kx if kx < 1 else chunky, chunky * 0.9):
                    pts = []
                    for x, y in piece:
                        dx, dy = (x - w / 2), (y - 0.5)
                        dx, dy = dx - dy * lean, dy + dx * lean + bob
                        pts.append((*side.at(s_mid + (st + w / 2 + dx) * high * kx, out), z_mid + dy * high))
                    self.poly(pts, mat)
            st += w + gap

    # ---- into Blender: texture positions, painted light, and the files -------------------------
    def finish(self, out_blend, out_glb, script, high=8.0):
        keys = list(self.mats)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        for pts, mat in self.faces:
            try:
                f = bm.faces.new([bm.verts.new((*self.world(p.x, p.y), p.z)) for p in pts])
            except ValueError:
                continue
            f.material_index = keys.index(mat)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.001)
        bm.normal_update()
        along = Vector((self.c, self.s, 0))
        for f in bm.faces:
            tile, _, *how = self.mats[keys[f.material_index]]
            if tile not in TILE:
                for l in f.loops: l[uvl].uv = (0.5, 0.5)
                continue
            shrink = next((h for h in how if h != 'turn'), 1)
            tw, th = (t * shrink for t in TILE[tile])
            n = f.normal
            tx = along if abs(n.z) > 0.9 else Z.cross(n).normalized()
            ty = n.cross(tx).normalized()
            if 'turn' in how: tx, ty = ty, tx
            for l in f.loops:
                l[uvl].uv = (l.vert.co.dot(tx) / tw, l.vert.co.dot(ty) / th)
        self._light(bm, keys, high)
        self._save(bm, keys, out_blend, out_glb, script)

    def _light(self, bm, keys, high):
        """Warm tops, cool shade in the corners and damp at the foot of the walls, in the vertex colours."""
        tree = BVHTree.FromBMesh(bm)
        col = bm.loops.layers.float_color.new('Col')
        dirs = []
        for i in range(24):
            zc = 1 - (i + 0.5) / 24
            r, ang = math.sqrt(1 - zc * zc), i * 2.39996
            dirs.append(Vector((r * math.cos(ang), r * math.sin(ang), zc)))

        def open_sky(p, n):
            t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
            t2 = n.cross(t1)
            low = p.z < self.ground(p.x, p.y) + 0.5
            hits = 0
            for d in dirs:
                w = t1 * d.x + t2 * d.y + n * d.z
                if (w.z < -0.2 and low) or tree.ray_cast(p + n * 0.25, w, 6.0)[0] is not None: hits += 1
            return 1 - hits / len(dirs)

        cache = {}
        for f in bm.faces:
            tile = self.mats[keys[f.material_index]][0]
            middle = f.calc_center_median()
            for l in f.loops:
                if tile == 'lamp':
                    l[col] = (1, 1, 1, 1)
                    continue
                p = l.vert.co
                key = (l.vert.index, tuple(round(x, 2) for x in f.normal), tuple(round(x) for x in middle))
                if key not in cache:   # looked from a little inside the face and off it, so a thin trim or a corner shared with another wall isn't all shade
                    cache[key] = open_sky(p.lerp(middle, min(0.5, 0.6 / max((middle - p).length, 0.01))), f.normal)
                ao, above = cache[key], p.z - self.ground(p.x, p.y)
                h = min(max(above / high, 0), 1)
                s = h * h * (3 - 2 * h)
                if f.normal.z > 0.6: s = max(s, 0.8)
                light = Vector((0.66, 0.66, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
                shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
                c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
                wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
                tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
                c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * tone
                if tile in ('brick', 'stone') and above < 1.2 and f.normal.z < 0.5:
                    d = min(max(1 - above / 1.2, 0), 1)
                    c = Vector((c.x * (1 - 0.2 * d), c.y * (1 - 0.12 * d), c.z * (1 - 0.2 * d)))
                if tile == 'glass': c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
                l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)

    def _save(self, bm, keys, out_blend, out_glb, script):
        me = bpy.data.meshes.new(self.stem)
        bm.to_mesh(me)
        bm.free()
        for i, k in enumerate(keys):
            tile, colour, *_ = self.mats[k]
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
        for tri in me.loop_triangles: by[keys[tri.material_index]] = by.get(keys[tri.material_index], 0) + 1
        print('BY MATERIAL', dict(sorted(by.items(), key=lambda x: -x[1])))
        print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))
        # Keep the build scripts inside the .blend, as the other landmarks do.
        for path in (script, __file__):
            bpy.data.texts.new(path.replace('\\', '/').split('/')[-1]).write(open(path, encoding='utf8').read())
        bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True,
                                  export_apply=True, export_normals=False, export_texcoords=True,
                                  export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                                  export_image_format='JPEG', export_image_quality=86, export_materials='EXPORT')


# ---- the capitals: each a width and the brush's paths, in a box one unit high --------------------
def _i(w, *lines): return (w, [[(x, y) for x, y in line] for line in lines])


_A, _B = 0.1, 0.9          # the middle of a stroke along the bottom and the top
_W = 0.66
_L, _R, _M = 0.1, _W - 0.1, 0.5
LETTERS = {
    'A': _i(0.74, [(0.1, 0), (0.37, 1), (0.64, 0)], [(0.2, 0.3), (0.54, 0.3)]),
    'B': _i(_W, [(_L, 0), (_L, 1)], [(_L, _B), (_R - 0.03, _B), (_R - 0.03, _M)], [(_L, _M), (_R, _M), (_R, _A), (_L, _A)]),
    'C': _i(_W, [(_R + 0.1, _B), (_L, _B), (_L, _A), (_R + 0.1, _A)]),
    'D': _i(_W, [(_L, 0), (_L, 1)], [(_L, _B), (_R, _B - 0.08), (_R, _A + 0.08), (_L, _A)]),
    'E': _i(0.58, [(0.58, _B), (_L, _B), (_L, _A), (0.58, _A)], [(_L, _M), (0.52, _M)]),
    'F': _i(0.56, [(0.56, _B), (_L, _B), (_L, 0)], [(_L, _M), (0.5, _M)]),
    'G': _i(0.7, [(0.68, _B), (_L, _B), (_L, _A), (0.6, _A), (0.6, 0.46), (0.36, 0.46)]),
    'H': _i(_W, [(_L, 0), (_L, 1)], [(_R, 0), (_R, 1)], [(_L, _M), (_R, _M)]),
    'I': _i(0.2, [(0.1, 0), (0.1, 1)]),
    'K': _i(0.68, [(_L, 0), (_L, 1)], [(0.58, 1), (0.14, 0.45)], [(0.28, 0.6), (0.6, 0)]),
    'L': _i(0.54, [(_L, 1), (_L, _A), (0.54, _A)]),
    'M': _i(0.82, [(_L, 0), (_L, 1)], [(0.14, 0.95), (0.41, 0.25), (0.68, 0.95)], [(0.72, 0), (0.72, 1)]),
    'N': _i(0.7, [(_L, 0), (_L, 1)], [(0.12, 0.92), (0.58, 0.08)], [(0.6, 0), (0.6, 1)]),
    'O': _i(0.72, [(_L, _A), (_L, _B), (0.62, _B), (0.62, _A), (_L, _A)]),
    'P': _i(0.64, [(_L, 0), (_L, 1)], [(_L, _B), (0.54, _B), (0.54, 0.42), (_L, 0.42)]),
    'R': _i(0.68, [(_L, 0), (_L, 1)], [(_L, _B), (0.56, _B), (0.56, 0.44), (_L, 0.44)], [(0.34, 0.44), (0.58, 0)]),
    'S': _i(0.64, [(0.6, _B), (_L, _B), (_L, 0.52), (0.54, 0.48), (0.54, _A), (0.04, _A)]),
    'T': _i(0.64, [(0, _B), (0.64, _B)], [(0.32, 0), (0.32, _B)]),
    'U': _i(0.68, [(_L, 1), (_L, _A), (0.58, _A), (0.58, 1)]),
    'V': _i(0.72, [(0.08, 1), (0.36, 0.05), (0.64, 1)]),
    'W': _i(0.98, [(0.08, 1), (0.28, 0.05), (0.49, 0.9), (0.7, 0.05), (0.9, 1)]),
    'X': _i(0.7, [(0.08, 0), (0.62, 1)], [(0.08, 1), (0.62, 0)]),
    'Y': _i(0.7, [(0.06, 1), (0.35, 0.45), (0.64, 1)], [(0.35, 0), (0.35, 0.5)]),
    '&': _i(0.74, [(0.7, 0.0), (0.2, 0.72), (0.2, _B), (0.46, _B), (0.46, 0.68), (_L, 0.4), (_L, _A), (0.44, _A), (0.66, 0.4)]),
    '-': _i(0.36, [(0.02, 0.44), (0.34, 0.44)]),
    '0': _i(0.62, [(_L, _A), (_L, _B), (0.52, _B), (0.52, _A), (_L, _A)]),
    '1': _i(0.34, [(0.02, 0.76), (0.2, 0.92)], [(0.22, 0), (0.22, 1)]),
    '2': _i(0.62, [(0.04, _B), (0.52, _B), (0.52, 0.54), (_L, 0.42), (_L, _A), (0.58, _A)]),
    '3': _i(0.62, [(0.04, _B), (0.52, _B), (0.52, _A), (0.04, _A)], [(0.16, _M), (0.52, _M)]),
    '4': _i(0.66, [(0.2, 1), (_L, 0.36), (0.64, 0.36)], [(0.48, 0), (0.48, 0.8)]),
    '5': _i(0.62, [(0.56, _B), (_L, _B), (_L, 0.55), (0.52, 0.55), (0.52, _A), (0.04, _A)]),
    '6': _i(0.62, [(0.54, _B), (_L, _B), (_L, _A), (0.52, _A), (0.52, 0.52), (_L, 0.52)]),
}


def rounded(line, r=0.15):
    """A path with its square corners cut off, for big letters."""
    loop = line[0] == line[-1] and len(line) > 3
    pts = [Vector(p) for p in (line[:-1] if loop else line)]
    out = []
    for i, p in enumerate(pts):
        if not loop and i in (0, len(pts) - 1):
            out.append(p)
            continue
        a, b = pts[i - 1] - p, pts[(i + 1) % len(pts)] - p
        if abs(a.normalized().dot(b.normalized())) > 0.4:
            out.append(p)
            continue
        out += [p + a.normalized() * min(r, a.length / 2), p + b.normalized() * min(r, b.length / 2)]
    return [tuple(p) for p in (out + out[:1] if loop else out)]


def stroke(line, wx, wy):
    """The four-cornered pieces of a brush stroke along a path, mitred at its bends: `wx` wide where it runs up, `wy` where it runs across."""
    pts = [Vector(p) for p in line]
    loop = line[0] == line[-1]
    dirs = [(b - a).normalized() for a, b in zip(pts, pts[1:])]

    def edge(i, own):
        before = dirs[i - 1] if i > 0 else (dirs[-1] if loop else dirs[0])
        after = dirs[i] if i < len(dirs) else (dirs[0] if loop else dirs[-1])
        if before.dot(after) < -0.2: before = after = own   # a sharp turn (V, W) would pinch the stroke
        n0, n1 = Vector((-before.y, before.x)), Vector((-after.y, after.x))
        m = n0 + n1
        m = m.normalized() if m.length > 1e-4 else n1
        return m / max(0.45, m.dot(n1))

    pieces = []
    for i in range(len(dirs)):
        a, b = edge(i, dirs[i]), edge(i + 1, dirs[i])
        half = lambda m: Vector((m.x * wx / 2, m.y * wy / 2))
        quad = [pts[i] - half(a), pts[i + 1] - half(b), pts[i + 1] + half(b), pts[i] + half(a)]
        pieces.append([(q.x, min(max(q.y, 0.0), 1.0)) for q in quad])
    return pieces
