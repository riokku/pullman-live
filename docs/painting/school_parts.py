# What the school models share (decision 0215): walls that follow the ground, brick with its courses
# picked out, windows with their bars, flat roofs, letters, and the painted finish. Used by
# pullman_high_school.py, sunnyside_elementary.py and jefferson_elementary.py; not run by itself.
#
# 1 unit = 1 m, +X east, +Y north, Z = 0 at the lowest ground under the outline's corners.
import bpy, bmesh, math, json, random
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

Z = Vector((0, 0, 1))
# How many metres one tile of the shared painted sheet covers, across and up.
TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4), 'flat_roof': (6.0, 6.0),
        'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4), 'shingle': (2.4, 2.4)}

# Seven rows of five squares a letter.
FONT = {
    'A': ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'C': ['.XXXX', 'X....', 'X....', 'X....', 'X....', 'X....', '.XXXX'],
    'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    'E': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    'F': ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    'G': ['.XXXX', 'X....', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    'H': ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    'I': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
    'J': ['....X', '....X', '....X', '....X', 'X...X', 'X...X', '.XXX.'],
    'L': ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    'M': ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    'N': ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
    'O': ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'P': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    'R': ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    'S': ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    'T': ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    'U': ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    'Y': ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
}


def glyph_rects(ch):
    """A letter as few boxes: runs of squares, joined where rows repeat."""
    merged = []
    for r, line in enumerate(FONT[ch]):
        c = 0
        while c < 5:
            if line[c] != 'X':
                c += 1
                continue
            c0 = c
            while c < 5 and line[c] == 'X':
                c += 1
            for m in merged:
                if m[0] == c0 and m[1] == c and m[3] == r:
                    m[3] = r + 1
                    break
            else:
                merged.append([c0, c, r, r + 1])
    return merged


class Side:
    """One side of a building, from a to b (anticlockwise, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a), Vector(b)
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out


class School:
    def __init__(self, stem, ground_file, materials, seed):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.stem, self.mats, self.faces = stem, materials, []
        self.G, self.rng = json.load(open(ground_file)), random.Random(seed)

    # ---- the ground (the lidar survey, metres above Z = 0) ----
    def ground(self, x, y):
        G = self.G
        s, rows = G['step'], G['rows']
        fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
        fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
        c, r = int(fx), int(fy)
        tx, ty = fx - c, fy - r
        return ((rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty)
                + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty)

    def highest(self, side, s0, s1):
        return max(self.ground(*side.at(s, 0.3)) for s in (s0, (s0 + s1) / 2, s1))

    # ---- shapes ----
    def poly(self, pts, mat):
        self.faces.append(([Vector(p) for p in pts], mat))

    def panel(self, side, s0, s1, z0, z1, out, mat):
        """A flat piece on a wall, `out` metres proud of it."""
        a, b = side.at(s0, out), side.at(s1, out)
        self.poly([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], mat)

    def slab(self, side, s0, s1, o0, o1, z0, z1, mat, under=None, skip=''):
        """A box on a wall, from o0 to o1 metres out. `skip` leaves out T(op), U(nder), F(ront), L(eft), R(ight), K (back)."""
        A, B, C, D = side.at(s0, o1), side.at(s1, o1), side.at(s1, o0), side.at(s0, o0)
        up = lambda p, q: [(*p, z0), (*q, z0), (*q, z1), (*p, z1)]
        if 'F' not in skip: self.poly(up(A, B), mat)
        if 'R' not in skip: self.poly(up(B, C), mat)
        if 'L' not in skip: self.poly(up(D, A), mat)
        if 'K' not in skip and o0 > 0.2: self.poly(up(C, D), mat)
        if 'T' not in skip: self.poly([(*A, z1), (*B, z1), (*C, z1), (*D, z1)], mat)
        if 'U' not in skip: self.poly([(*D, z0), (*C, z0), (*B, z0), (*A, z0)], under or mat)

    def box(self, x0, x1, y0, y1, z0, z1, mat, skip='U'):
        self.slab(Side((x0, y0), (x1, y0)), 0, x1 - x0, -(y1 - y0), 0, z0, z1, mat, skip=skip + 'K')
        self.poly([(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)], mat)

    def turned_box(self, c, t, w, d, z0, z1, mat):
        """An upright box centred at c, w long along t and d deep."""
        t = Vector(t).normalized()
        s = Side(Vector(c) - t * w / 2, Vector(c) + t * w / 2)
        s.a, s.b = s.a + s.n * d / 2, s.b + s.n * d / 2
        self.slab(s, 0, w, -d, 0, z0, z1, mat, skip='UK')
        self.poly([(*s.at(w, -d), z0), (*s.at(0, -d), z0), (*s.at(0, -d), z1), (*s.at(w, -d), z1)], mat)

    def flat(self, pts, z, mat):
        """A flat outline of any shape; z may be a height or a function of (x, y)."""
        vs = [Vector(p) for p in pts]
        res = geometry.delaunay_2d_cdt(vs, [], [list(range(len(vs)))], 1, 1e-4, True)
        for tri in res[2]:
            self.poly([(*res[0][k], z(*res[0][k]) if callable(z) else z) for k in tri], mat)

    # ---- walls ----
    def wall(self, side, z1, mat, s0=0.0, s1=None, base=None, base_top=0.0, out=0.0, every=8.0):
        """A wall from under the ground up to z1, with a base of another material up to base_top."""
        s1 = side.L if s1 is None else s1
        n = max(1, math.ceil((s1 - s0) / every))
        for i in range(n):
            a, b = s0 + (s1 - s0) * i / n, s0 + (s1 - s0) * (i + 1) / n
            p, q = side.at(a, out), side.at(b, out)
            zp, zq = self.ground(*side.at(a)) - 0.9, self.ground(*side.at(b)) - 0.9
            m = base_top if base and base_top > min(zp, zq) + 0.9 else None
            if m is not None:
                self.poly([(*p, min(zp, m)), (*q, min(zq, m)), (*q, m), (*p, m)], base)
                zp = zq = m
            self.poly([(*p, zp), (*q, zq), (*q, z1), (*p, z1)], mat)

    def coping(self, side, z, mat, h=0.35, back=0.4, inside=None):
        """The metal cap along the top of a wall, and the parapet's inner face down to the roof."""
        a, b = side.at(-0.08, 0.08), side.at(side.L + 0.08, 0.08)
        ai, bi = side.at(0, -back), side.at(side.L, -back)
        self.poly([(*a, z - h), (*b, z - h), (*b, z), (*a, z)], mat)
        self.poly([(*a, z), (*b, z), (*bi, z), (*ai, z)], mat)
        if inside is not None:
            self.poly([(*bi, inside), (*ai, inside), (*ai, z), (*bi, z)], mat)

    def courses(self, side, z0, z1, mats, s0=0.0, s1=None, count=6, clear=()):
        """Short runs of darker or paler brick, as real mixed brickwork shows. `clear`: (s0, s1, z0, z1) boxes to keep off."""
        s1 = side.L if s1 is None else s1
        placed = 0
        for _ in range(count * 6):
            if placed >= count or s1 - s0 < 2.5:
                break
            w = min(self.rng.uniform(1.6, 6.5), s1 - s0 - 0.6)
            a, h = self.rng.uniform(s0 + 0.3, s1 - w - 0.3), self.rng.choice([0.22, 0.22, 0.44])
            z = z0 + round(self.rng.uniform(0, z1 - z0 - h) / 0.36) * 0.36
            if z + h > z1 or any(a < c[1] + 0.25 and a + w > c[0] - 0.25 and z < c[3] + 0.25 and z + h > c[2] - 0.25 for c in clear):
                continue
            if z < self.highest(side, a, a + w):
                continue
            self.panel(side, a, a + w, z, z + h, 0.015, self.rng.choice(mats))
            placed += 1

    # ---- pitched roofs ----
    def hip(self, ring, eave, pitch, rise, out, mat, fascia, soffit, thick=0.35):
        """A hipped roof with a flat top over an anticlockwise outline with no inward corners: slopes, edge board and underside."""
        sides = [Side(p, q) for p, q in zip(ring, ring[1:] + ring[:1])]
        base, flat = eave - out * pitch, out + rise / pitch

        def inward(p, s):
            """How far in from the eaves of side s the point p is."""
            return out - (p - s.a).dot(s.n)

        def clip(pts, over):
            """The part of an outline where over(point) is at most 0."""
            kept = []
            for p, q in zip(pts, pts[1:] + pts[:1]):
                a, b = over(p), over(q)
                if a <= 1e-6:
                    kept.append(p)
                if (a < -1e-6 and b > 1e-6) or (a > 1e-6 and b < -1e-6):
                    kept.append(p.lerp(q, a / (a - b)))
            return kept
        low = []
        for r, s in zip(sides[-1:] + sides[:-1], sides):    # the eaves' corners
            p, q = r.at(0, out), s.at(0, out)
            low.append(p + r.t * (((q - p).x * s.t.y - (q - p).y * s.t.x) / (r.t.x * s.t.y - r.t.y * s.t.x)))
        for k, s in enumerate(sides):
            # Each slope covers the ground nearer its own eaves than any other's, up to the flat top.
            slope = clip(low, lambda p: inward(p, s) - flat)
            for o in sides:
                if o is not s:
                    slope = clip(slope, lambda p: inward(p, s) - inward(p, o))
            if len(slope) > 2:
                self.poly([(*p, base + pitch * inward(p, s)) for p in slope], mat)
            a, b = low[k], low[(k + 1) % len(low)]
            self.poly([(*a, base - thick), (*b, base - thick), (*b, base), (*a, base)], fascia)
            self.poly([(*a, base - thick), (*s.a, base - thick), (*s.b, base - thick), (*b, base - thick)], soffit)
        top = low
        for s in sides:
            top = clip(top, lambda p: flat - inward(p, s))
        if len(top) > 2:
            self.poly([(*p, eave + rise) for p in top], mat)

    def gable(self, a, b, half, eave, ridge, mat, fascia, soffit, wall=None, out=0.9, ends=(True, True), over=0.7, thick=0.35):
        """A gable roof whose ridge runs from a to b over a block `half` wide each side. `ends`: which ends show a gable wall;
        a hidden end runs into another roof."""
        r = Side(a, b)
        pitch = (ridge - eave) / half
        low = eave - out * pitch
        s0, s1 = -over if ends[0] else 0, r.L + over if ends[1] else r.L
        n = max(1, round((s1 - s0) / 24))
        for sgn in (1, -1):
            e = sgn * (half + out)
            for k in range(n):
                u, v = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n
                pts = [(*r.at(u, e), low), (*r.at(v, e), low), (*r.at(v), ridge), (*r.at(u), ridge)]
                self.poly(pts[::sgn], mat)
            self.poly([(*r.at(s0, e), low - thick), (*r.at(s1, e), low - thick), (*r.at(s1, e), low), (*r.at(s0, e), low)][::sgn], fascia)
            w = sgn * half
            self.poly([(*r.at(s0, w), low - thick), (*r.at(s1, w), low - thick), (*r.at(s1, e), low - thick), (*r.at(s0, e), low - thick)][::-sgn], soffit)
            for end, s, back in ((ends[0], s0, -1), (ends[1], s1, 1)):
                if end:    # the sloping edge board
                    self.poly([(*r.at(s, e), low - thick), (*r.at(s), ridge - thick), (*r.at(s), ridge), (*r.at(s, e), low)][::sgn * -back], fascia)
        for end, s, back in ((ends[0], 0, -1), (ends[1], r.L, 1)):
            if end and wall:
                self.poly([(*r.at(s, half), low - 0.4), (*r.at(s, -half), low - 0.4), (*r.at(s, -half), eave), (*r.at(s), ridge), (*r.at(s, half), eave)][::back], wall)

    # ---- openings ----
    def lit(self, glass='glass'):
        return 'glass_dark' if self.rng.random() < 0.28 else glass

    def window(self, side, s0, s1, z0, z1, lights=3, rows=(), frame='frame', glass=None, sill=None, bar=0.1, out=0.0):
        """A window: its frame, one sheet of glass, upright bars between `lights` panes and level bars at heights `rows`."""
        self.panel(side, s0 - 0.14, s1 + 0.14, z0 - 0.14, z1 + 0.14, out + 0.03, frame)
        self.panel(side, s0, s1, z0, z1, out + 0.055, glass or self.lit())
        for k in range(1, lights):
            m = s0 + (s1 - s0) * k / lights
            self.panel(side, m - bar / 2, m + bar / 2, z0, z1, out + 0.075, frame)
        for z in rows:
            self.panel(side, s0, s1, z - bar / 2, z + bar / 2, out + 0.08, frame)
        if sill:
            self.slab(side, s0 - 0.2, s1 + 0.2, 0, out + 0.14, z0 - 0.3, z0 - 0.12, sill, skip='U')

    def door(self, side, s0, s1, z0, z1, leaves=2, frame='frame', glass='door'):
        """A pair of doors in a frame, with a rail across each and a pull handle's bar."""
        self.panel(side, s0 - 0.12, s1 + 0.12, z0 - 0.4, z1 + 0.12, 0.09, frame)
        w = (s1 - s0) / leaves
        for k in range(leaves):
            a, b = s0 + k * w + 0.1, s0 + (k + 1) * w - 0.1
            self.panel(side, a, b, z0 + 0.25, z1 - 0.12, 0.11, glass)
            self.panel(side, a, b, z0 + 1.0, z0 + 1.1, 0.13, frame)

    def letters(self, side, s_mid, out, z_mid, text, mat, unit=0.09):
        """Block letters on a face, centred at s_mid."""
        s, top = s_mid - (len(text) * 6 - 1) * unit / 2, z_mid + 3.5 * unit
        for ch in text:
            for q0, q1, r0, r1 in glyph_rects(ch) if ch != ' ' else ():
                self.panel(side, s + q0 * unit, s + q1 * unit, top - r1 * unit, top - r0 * unit, out, mat)
            s += 6 * unit

    def flag(self, pole, z, red, white, blue):
        """The stars and stripes flying from a pole, its foot at z, seen from both sides."""
        x, y = pole.x + 0.1, pole.y
        stripes = [(x + (1.25 if k > 2 else 0), x + 2.8, k * 0.27, (k + 1) * 0.27, white if k % 2 else red) for k in range(7)]
        for x0, x1, h0, h1, mat in (*stripes, (x, x + 1.25, 0.81, 1.89, blue)):
            blow = 0.35 if x1 > x + 2 else 0      # the free end swings a little and droops
            pts = [(x0, y, z + h0), (x1, y + blow, z + h0 - blow / 3), (x1, y + blow, z + h1 - blow / 3), (x0, y, z + h1)]
            self.poly(pts, mat)
            self.poly([(a, b + 0.02, c) for a, b, c in pts[::-1]], mat)

    # ---- the finish: texture places, painted light, and the files ----
    def finish(self, out_blend, out_glb, high):
        """`high`: the height (metres above the ground) where the painted light is at its warmest."""
        keys = list(self.mats)
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new('UVMap')
        for pts, mat in self.faces:
            try:
                f = bm.faces.new([bm.verts.new(p) for p in pts])
            except ValueError:
                continue
            f.material_index = keys.index(mat)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.001)
        bm.normal_update()
        for f in bm.faces:
            tile = self.mats[keys[f.material_index]][0]
            tw, th = TILE.get(tile, (1, 1))
            flat = abs(f.normal.z) > 0.97
            tx = Vector((1, 0, 0)) if flat else Z.cross(f.normal).normalized()
            ty = Vector((0, 1, 0)) if flat else f.normal.cross(tx).normalized()
            # Shingles are drawn from how far down the roof they are, with the ridge's caps at the top: measured from the slope's own top edge.
            top = max(v.co.dot(ty) for v in f.verts) - th if tile == 'shingle' else 0
            for l in f.loops:
                l[uvl].uv = (l.vert.co.dot(tx) / tw, (l.vert.co.dot(ty) - top) / th) if tile in TILE else (0.5, 0.5)
        self._paint(bm, keys, high)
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
        for tri in me.loop_triangles:
            by[keys[tri.material_index]] = by.get(keys[tri.material_index], 0) + 1
        print('BY MATERIAL', by)
        print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))
        bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                                  export_normals=False, export_texcoords=True, export_vertex_color='NAME',
                                  export_vertex_color_name='Col', export_all_vertex_colors=False, export_materials='EXPORT')

    def _paint(self, bm, keys, high):
        """The painted light: warm and bright high up, cool and blue low down and in corners, damp at the foot of the walls."""
        tree = BVHTree.FromBMesh(bm)
        col = bm.loops.layers.float_color.new('Col')
        dirs = []
        for i in range(24):
            zc = 1 - (i + 0.5) / 24
            r, ang = math.sqrt(1 - zc * zc), i * 2.39996
            dirs.append(Vector((r * math.cos(ang), r * math.sin(ang), zc)))

        def openness(p, n):
            t1 = (Z if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
            t2, hits = n.cross(t1), 0
            for d in dirs:
                w = t1 * d.x + t2 * d.y + n * d.z
                if (w.z < -0.2 and p.z < self.ground(p.x, p.y) + 0.5) or tree.ray_cast(p + n * 0.05, w, 6.0)[0] is not None:
                    hits += 1
            return 1 - hits / len(dirs)

        cache = {}
        for f in bm.faces:
            tile = self.mats[keys[f.material_index]][0]
            for l in f.loops:
                p = l.vert.co
                if tile == 'lamp':
                    l[col] = (1, 1, 1, 1)
                    continue
                key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
                if key not in cache:
                    cache[key] = openness(p, f.normal)
                ao, up = max(cache[key], 0.9 if tile == 'flat_roof' else 0), p.z - self.ground(p.x, p.y)
                h = min(max(up / high, 0), 1)
                s = h * h * (3 - 2 * h)
                if f.normal.z > 0.6:   # roofs, open to the sky
                    s = max(s, 0.8)
                light = Vector((0.7, 0.69, 0.84)).lerp(Vector((1.0, 0.95, 0.84)), s)
                shade = Vector((0.42, 0.44, 0.66)).lerp(Vector((1, 1, 1)), ao ** 0.9)
                wash = 0.1 * noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
                tone = 1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0)))
                c = [light.x * shade.x * (1 + wash) * tone, light.y * shade.y * tone, light.z * shade.z * (1 - wash) * tone]
                if tile in ('brick', 'stone', 'siding') and f.normal.z < 0.5 and up < 1.2:
                    damp = min(1 - up / 1.2, 1)
                    c = [c[0] * (1 - 0.2 * damp), c[1] * (1 - 0.12 * damp), c[2] * (1 - 0.2 * damp)]
                if tile == 'glass':
                    c = [0.75 + 0.25 * ao] * 3
                l[col] = (*(min(v, 1) for v in c), 1)
