# The parts shared by Pullman's big shops (decision 0218): walls with openings and colour bands,
# windows, doors, canopies, letters, roofs, and the last steps that turn it all into a painted
# model. zeppoz.py and its neighbours import it, so each script holds only what is true of its shop.
#
# 1 unit = 1 m, origin at the outline's centre, +X east, +Y north, Z = 0 at the lowest ground under
# the outline's corners (where the map seats it). Colours are given as they look in the photos
# (0-255) and turned into the linear colours the model file keeps.
import bpy, bmesh, sys, math, json, os
from mathutils import Vector, noise, geometry
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
GROUND, OUT_BLEND, OUT_GLB = ARGS[:3]
UP = Vector((0, 0, 1))
ZB = -3.0          # the walls' foot, under the lowest ground round the building

bpy.ops.wm.read_factory_settings(use_empty=True)
G = json.load(open(GROUND))


def rgb(r, g, b):
    """A colour as seen (0-255), as the linear colour the model keeps."""
    return tuple((c / 255 / 12.92) if c <= 10 else ((c / 255 + 0.055) / 1.055) ** 2.4 for c in (r, g, b))


def ground(x, y):
    """The lidar survey's ground, metres above Z = 0."""
    s, rows = G['step'], G['rows']
    fx = min(max((x - G['x0']) / s, 0), len(rows[0]) - 1.001)
    fy = min(max((y - G['y0']) / s, 0), len(rows) - 1.001)
    c, r = int(fx), int(fy)
    tx, ty = fx - c, fy - r
    return (rows[r][c] * (1 - tx) + rows[r][c + 1] * tx) * (1 - ty) + (rows[r + 1][c] * (1 - tx) + rows[r + 1][c + 1] * tx) * ty


FOOT = [0.0]  # where the walls come out of the ground (each script sets it)
FACES = []   # (points, material)


def poly(pts, mat):
    FACES.append(([Vector(p) for p in pts], mat))


def quad(a, b, c, d, mat):
    poly([a, b, c, d], mat)


class Side:
    """One side, from a to b (anticlockwise round the building, so the outside is on the right)."""
    def __init__(self, a, b):
        self.a, self.b = Vector(a).to_2d(), Vector(b).to_2d()
        self.L = (self.b - self.a).length
        self.t = (self.b - self.a).normalized()
        self.n = Vector((self.t.y, -self.t.x))

    def at(self, s, out=0.0):
        return self.a + self.t * s + self.n * out

    def part(self, s0, s1, out=0.0):
        return Side(self.at(s0, out), self.at(s1, out))

    def flip(self):
        return Side(self.b, self.a)


def face(side, s0, s1, z0, z1, mat, out=0.0):
    """An upright rectangle on a side, `out` metres proud of it."""
    a, b = side.at(s0, out), side.at(s1, out)
    quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)


def box(side, s0, s1, o0, o1, z0, z1, mat, skip=''):
    """A box set along a side, from o0 to o1 metres out. `skip` leaves out faces: T(op), B(ottom),
    F(ront, the outer one), K (the back), L, R (its ends, as seen from outside)."""
    p, q, P, Q = side.at(s0, o0), side.at(s1, o0), side.at(s0, o1), side.at(s1, o1)
    if 'F' not in skip: quad((*P, z0), (*Q, z0), (*Q, z1), (*P, z1), mat)
    if 'K' not in skip: quad((*q, z0), (*p, z0), (*p, z1), (*q, z1), mat)
    if 'L' not in skip: quad((*p, z0), (*P, z0), (*P, z1), (*p, z1), mat)
    if 'R' not in skip: quad((*Q, z0), (*q, z0), (*q, z1), (*Q, z1), mat)
    if 'T' not in skip: quad((*P, z1), (*Q, z1), (*q, z1), (*p, z1), mat)
    if 'B' not in skip: quad((*p, z0), (*q, z0), (*Q, z0), (*P, z0), mat)


def tube(c, r, z0, z1, mat, n=8, r1=None, top=True, turn=0.0):
    """An upright round post (or a cone, with r1), open underneath."""
    r1 = r if r1 is None else r1
    ring_ = lambda rr, z: [(c[0] + rr * math.cos(turn + 2 * math.pi * k / n), c[1] + rr * math.sin(turn + 2 * math.pi * k / n), z) for k in range(n)]
    lo, hi = ring_(r, z0), ring_(max(r1, 0.001), z1)
    for k in range(n):
        j = (k + 1) % n
        if r1 <= 0.001:
            poly([lo[k], lo[j], hi[k]], mat)
        else:
            quad(lo[k], lo[j], hi[j], hi[k], mat)
    if top and r1 > 0.001:
        poly(hi, mat)


def holed(side, z0, z1, holes, mat, s0=0.0, s1=None, step=9.0, out=0.0, lifts=True):
    """A wall from z0 to z1 round its openings (s0, s1, z0, z1), in pieces no longer than `step`
    so the painted light can change along it."""
    s1 = side.L if s1 is None else s1
    if z0 <= ZB and z1 > FOOT[0]:        # the part under the ground apart, so its dark doesn't creep up the wall
        holed(side, z0, FOOT[0], holes, mat, s0, s1, step, out)
        z0 = FOOT[0]
    if lifts and z1 - z0 > 3:                    # tall walls in three lifts, so the shade at the foot and eaves stays there
        for lo, hi in ((z0, z0 + 1.4), (z0 + 1.4, z1 - 0.8), (z1 - 0.8, z1)):
            holed(side, lo, hi, holes, mat, s0, s1, step, out, False)
        return
    n = max(1, math.ceil((s1 - s0) / step))
    cuts = {s0 + (s1 - s0) * k / n for k in range(n + 1)}
    cuts |= {min(max(v, s0), s1) for h in holes if h[3] > z0 and h[2] < z1 for v in h[:2]}
    edges = sorted(cuts)
    for a, b in zip(edges, edges[1:]):
        if b - a < 1e-4:
            continue
        spans = [(z0, z1)]
        for h in holes:
            if h[0] <= a + 1e-6 and h[1] >= b - 1e-6:
                new = []
                for p, q in spans:
                    if h[3] <= p or h[2] >= q:
                        new.append((p, q))
                        continue
                    if h[2] > p: new.append((p, h[2]))
                    if h[3] < q: new.append((h[3], q))
                spans = new
        for p, q in spans:
            face(side, a, b, p, q, mat, out)


def banded(side, bands, holes=(), s0=0.0, s1=None):
    """A wall painted in level bands: [(top, material), ...] from the foot up."""
    z = ZB
    for top, mat in bands:
        holed(side, z, top, holes, mat, s0, s1)
        z = top


def opening(side, s0, s1, z0, z1, depth, mat, sill=None):
    """The four sides of a hole in a wall, back to `depth`."""
    p, q, P, Q = side.at(s0, -depth), side.at(s1, -depth), side.at(s0), side.at(s1)
    quad((*P, z0), (*p, z0), (*p, z1), (*P, z1), mat)
    quad((*q, z0), (*Q, z0), (*Q, z1), (*q, z1), mat)
    quad((*P, z0), (*Q, z0), (*q, z0), (*p, z0), sill or mat)
    quad((*p, z1), (*q, z1), (*Q, z1), (*P, z1), mat)


def glazing(side, s0, s1, z0, z1, cols, rows, frame='frame', glass='glass', depth=0.12, wall_mat='wall', bar=0.07, sill=None, reveal=True):
    """A window or glass wall set back in its hole, between its frame's bars. `rows` is a count, or
    the heights (0 to 1) of the bars across it."""
    if reveal:
        opening(side, s0, s1, z0, z1, depth, wall_mat, sill)
    w = (s1 - s0) / cols
    for k in range(cols):
        face(side, s0 + k * w, s0 + (k + 1) * w, z0, z1, glass if isinstance(glass, str) else glass[k % len(glass)], -depth)
    for k in range(cols + 1):
        s = min(max(s0 + k * w, s0 + bar / 2), s1 - bar / 2)
        face(side, s - bar / 2, s + bar / 2, z0, z1, frame, -depth + 0.03)
    marks = [k / rows for k in range(rows + 1)] if isinstance(rows, int) else [0, *rows, 1]
    for m in marks:
        z = min(max(z0 + (z1 - z0) * m, z0 + bar / 2), z1 - bar / 2)
        face(side, s0, s1, z - bar / 2, z + bar / 2, frame, -depth + 0.035)


def glass_doors(side, s0, s1, z0, h, pairs=1, frame='frame', depth=0.12, wall_mat='wall', reveal=True):
    """Pairs of glass doors with their frames, push bars and pulls."""
    if reveal:
        opening(side, s0, s1, z0, z0 + h, depth, wall_mat)
    face(side, s0, s1, z0, z0 + h, 'glass', -depth)
    n = pairs * 2
    w = (s1 - s0) / n
    for k in range(n):
        a, b, o = s0 + k * w + 0.015, s0 + (k + 1) * w - 0.015, -depth + 0.04
        for x0, x1 in ((a, a + 0.08), (b - 0.08, b)):
            face(side, x0, x1, z0, z0 + h, frame, o)
        for y0, y1 in ((z0, z0 + 0.22), (z0 + 0.98, z0 + 1.05), (z0 + h - 0.09, z0 + h)):
            face(side, a, b, y0, y1, frame, o)


def solid_door(side, s0, s1, z0, h, mat='door', frame='frame', depth=0.08, wall_mat='wall'):
    """A plain steel door in its frame."""
    opening(side, s0, s1, z0, z0 + h, depth, wall_mat)
    face(side, s0, s1, z0, z0 + h, frame, -depth)
    face(side, s0 + 0.07, s1 - 0.07, z0, z0 + h - 0.07, mat, -depth + 0.02)
    face(side, s1 - 0.24, s1 - 0.14, z0 + 0.95, z0 + 1.1, frame, -depth + 0.04)


def roll_door(side, s0, s1, z0, z1, mat='dock', line='line', depth=0.15, wall_mat='wall'):
    """A roll-up or loading door with the lines between its panels."""
    opening(side, s0, s1, z0, z1, depth, wall_mat)
    face(side, s0, s1, z0, z1, mat, -depth)
    n = max(3, round((z1 - z0) / 0.6))
    for k in range(1, n):
        z = z0 + (z1 - z0) * k / n
        face(side, s0, s1, z - 0.02, z + 0.02, line, -depth + 0.02)


def ribs(side, s0, s1, z0, z1, mat, step=1.2, w=0.07, out=0.03):
    """The upright ribs of a metal-clad wall."""
    n = max(1, round((s1 - s0) / step))
    for k in range(n):
        s = s0 + (k + 0.5) * (s1 - s0) / n
        face(side, s - w / 2, s + w / 2, z0, z1, mat, out)


# The map's own menu lettering, bold enough for a sign and free to use (src/fonts/LICENSE-AlegreyaSans.txt).
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'fonts', 'alegreya-sans-800.woff2')
CAPITALS = 0.471        # how tall its capitals are, of the letter size


def text(side, s_mid, out, z_mid, words, height, mat, weight=0.0, width=None, edge=None, edge_mat=None, turn=None, res=1, font=None):
    """Words in plain letters, centred at s_mid and z_mid, their capitals `height` metres tall.
    `width` squeezes or spreads them to fit; `edge` draws the same letters a little fatter behind."""
    for grow, m, o in ([(edge, edge_mat, out - 0.02)] if edge else []) + [(0.0, mat, out)]:
        cu = bpy.data.curves.new('words', 'FONT')
        cu.body, cu.size, cu.resolution_u = words, 1.0, res
        cu.font = bpy.data.fonts.load(font or FONT, check_existing=True)
        cu.align_x, cu.align_y = 'CENTER', 'BOTTOM_BASELINE'
        cap = CAPITALS
        k = height / cap
        cu.offset = weight + (grow / k if grow else 0)
        ob = bpy.data.objects.new('words', cu)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.update()
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        if res == 1:                     # small words: fewer corners round their curves
            b = bmesh.new()
            b.from_mesh(me)
            bmesh.ops.remove_doubles(b, verts=b.verts, dist=0.0005)
            bmesh.ops.dissolve_limit(b, angle_limit=0.02, use_dissolve_boundaries=False, verts=b.verts, edges=b.edges)
            thin = [v for v in b.verts if len(v.link_edges) == 2 and math.pi - v.calc_edge_angle(0) > math.pi - 0.36]
            bmesh.ops.dissolve_verts(b, verts=thin)
            bmesh.ops.triangulate(b, faces=b.faces)
            me = bpy.data.meshes.new('words')
            b.to_mesh(me)
            b.free()
        xs = [v.co.x for v in me.vertices]
        mid, span = (min(xs) + max(xs)) / 2, max(xs) - min(xs)
        kx = k if width is None else width / span
        if grow and width is not None:
            kx = (width + 2 * grow) / span
        pts = [((v.co.x - mid) * kx, (v.co.y - cap / 2) * k) for v in me.vertices]
        for p in me.polygons:
            corners = []
            for i in p.vertices:
                x, y = pts[i]
                if turn:
                    x, y = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)
                corners.append((*side.at(s_mid + x, o), z_mid + y))
            poly(corners if p.normal.z > 0 else corners[::-1], m)
        bpy.data.objects.remove(ob)


def inset(outline, d):
    """The outline moved d metres inwards (mitred corners)."""
    n, out = len(outline), []
    for i in range(n):
        p0, p1, p2 = Vector(outline[i - 1]), Vector(outline[i]), Vector(outline[(i + 1) % n])
        t0, t1 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n0, n1 = Vector((-t0.y, t0.x)), Vector((-t1.y, t1.x))
        m = (n0 + n1).normalized()
        out.append(p1 + m * d / max(0.3, m.dot(n0)))
    return [(p.x, p.y) for p in out]


def spread(outline, height, mat):
    """A face over a (possibly concave) outline, facing up; `height` is a level, or a rule giving it."""
    z = height if callable(height) else lambda x, y: height
    ov, _, fs, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in outline], [], [list(range(len(outline)))], 1, 1e-4, True)
    for f in fs:
        pts = [(ov[i].x, ov[i].y) for i in f]
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1]))
        poly([(x, y, z(x, y)) for x, y in (pts if area > 0 else pts[::-1])], mat)


def clip(outline, p, n):
    """The part of an outline on the side of the line through p that n points to."""
    p, n, out = Vector(p), Vector(n), []
    for a, b in zip(outline, outline[1:] + outline[:1]):
        a, b = Vector(a), Vector(b)
        da, db = (a - p).dot(n), (b - p).dot(n)
        if da >= 0: out.append(tuple(a))
        if da * db < 0: out.append(tuple(a + (b - a) * da / (da - db)))
    return out


def parapet(outline, top, roof, cap, back, w=0.35, over=0.06, lip=0.28, roof_mat='flat'):
    """A flat roof behind a parapet: its cap (a lip proud of the wall), inner face and the roof."""
    IN, OUT = inset(outline, w), inset(outline, -over)
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        A, B, c, d = OUT[i], OUT[j], IN[j], IN[i]
        quad((*A, top - lip), (*B, top - lip), (*B, top), (*A, top), cap)
        quad((*A, top), (*B, top), (*c, top), (*d, top), cap)
        quad((*d, top), (*c, top), (*c, roof), (*d, roof), back)
    if roof_mat:
        spread(IN, roof, roof_mat)


def meet(a, b):
    """Where the lines of two sides cross."""
    k = (b.a - a.a).dot(b.n) / a.t.dot(b.n)
    return a.a + a.t * k


def strip(points, z0, z1, mat, out0=0.0, out1=0.0, top=None, under=None):
    """A band along a line of points (outside on the right), mitred at the corners."""
    def moved(d):
        sides = [Side(p, q) for p, q in zip(points, points[1:])]
        off = [s.part(0, s.L, d) for s in sides]
        return [off[0].a] + [meet(p, q) for p, q in zip(off, off[1:])] + [off[-1].b]
    outer, inner = moved(out1), moved(out0)
    for i in range(len(points) - 1):
        a, b, c, d = outer[i], outer[i + 1], inner[i + 1], inner[i]
        quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat)
        if out1 != out0:
            quad((*a, z1), (*b, z1), (*c, z1), (*d, z1), top or mat)
            quad((*d, z0), (*c, z0), (*b, z0), (*a, z0), under or mat)
    return outer, inner


def shape(side, s_mid, out, pts, mat):
    """A flat cut-out standing on a wall: its outline as (along, height) points."""
    ov, _, fs, *_ = geometry.delaunay_2d_cdt([Vector(p) for p in pts], [], [list(range(len(pts)))], 1, 1e-4, True)
    for f in fs:
        c = [(ov[i].x, ov[i].y) for i in f]
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(c, c[1:] + c[:1]))
        poly([(*side.at(s_mid + x, out), z) for x, z in (c if area > 0 else c[::-1])], mat)


def sweep(points, profile, mats, closed=False, ends=None):
    """A moulding along a line of points (outside on the right), mitred at its corners: `profile` is
    its section from the bottom up, as (metres out, height), and `mats` one material for each piece."""
    pts = [Vector(p) for p in points]
    sides = [Side(p, q) for p, q in zip(pts, pts[1:] + (pts[:1] if closed else []))]
    lines = []
    for o, z in profile:
        off = [s.part(0, s.L, o) for s in sides]
        if closed:
            line = [meet(off[i - 1], off[i]) for i in range(len(off))]
            line.append(line[0])
        else:
            line = [off[0].a] + [meet(p, q) for p, q in zip(off, off[1:])] + [off[-1].b]
        lines.append([(p.x, p.y, z) for p in line])
    for lo, hi, mat in zip(lines, lines[1:], mats):
        for i in range(len(lo) - 1):
            quad(lo[i], lo[i + 1], hi[i + 1], hi[i], mat)
    if ends and not closed:
        poly([l[0] for l in lines][::-1], ends)
        poly([l[-1] for l in lines], ends)


def rect(side, s0, s1, o0, o1):
    """The corners of a rectangle set along a side, anticlockwise from its front left."""
    return [tuple(side.at(s0, o1)), tuple(side.at(s1, o1)), tuple(side.at(s1, o0)), tuple(side.at(s0, o0))]


def unit(side, s, o, w, d, z, h, mat='kit', dark='line', curb=0.2):
    """An air-conditioning unit on the roof: a kerb, the box and its dark grille and fan."""
    box(side, s - w / 2 + 0.1, s + w / 2 - 0.1, o - d / 2 + 0.1, o + d / 2 - 0.1, z - 0.3, z + curb, dark, skip='TB')
    box(side, s - w / 2, s + w / 2, o - d / 2, o + d / 2, z + curb, z + curb + h, mat, skip='B')
    face(side, s - w * 0.36, s + w * 0.12, z + curb + h * 0.25, z + curb + h * 0.8, dark, o + d / 2 + 0.02)
    c = side.at(s + w * 0.18, o)
    r = min(w, d) * 0.28
    poly([(c.x + r * math.cos(a * math.pi / 4), c.y + r * math.sin(a * math.pi / 4), z + curb + h + 0.02) for a in range(8)], dark)


def fence(points, z, h, mat, step=0.75):
    """A railing of thin upright bars between two rails, along points on the ground."""
    for a, b in zip(points, points[1:]):
        s = Side(a, b)
        for zz in (z + 0.12, z + h):
            box(s, 0, s.L, -0.025, 0.025, zz - 0.03, zz + 0.03, mat, skip='BLR')
        n = max(1, round(s.L / step))
        for k in range(n + 1):
            r = 0.04 if k % 4 == 0 else 0.015
            c = s.L * k / n
            face(s, c - r, c + r, z, z + h, mat, 0.012)
            face(s.flip(), s.L - c - r, s.L - c + r, z, z + h, mat, 0.012)


def bush(c, r, z, h, mat, seed=0.0):
    """A clipped, slightly lumpy evergreen, narrower at the top."""
    rings_, n = [(0.0, 0.75), (0.3, 1.0), (0.65, 0.72), (0.9, 0.3)], 7
    pts = [[(c[0] + r * k * (1 + 0.18 * math.sin(seed + 2.3 * j + i)) * math.cos(2 * math.pi * j / n + 0.3 * i),
             c[1] + r * k * (1 + 0.18 * math.sin(seed + 2.3 * j + i)) * math.sin(2 * math.pi * j / n + 0.3 * i), z + h * f) for j in range(n)] for i, (f, k) in enumerate(rings_)]
    for lo, hi in zip(pts, pts[1:]):
        for j in range(n):
            quad(lo[j], lo[(j + 1) % n], hi[(j + 1) % n], hi[j], mat)
    for j in range(n):
        poly([pts[-1][j], pts[-1][(j + 1) % n], (c[0], c[1], z + h)], mat)


TILE = {'brick': (2.7, 2.88), 'stone': (3.0, 1.5), 'trim': (3.0, 3.0), 'slate': (2.4, 2.4),
        'flat_roof': (6.0, 6.0), 'glass': (2.0, 2.0), 'iron': (2.0, 2.0), 'wood': (1.6, 1.6), 'siding': (2.4, 2.4)}


def build_mesh(keys, mats):
    """The faces as one mesh, with where each lies on the painted sheet."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    for pts, mat in FACES:
        try:
            bm.faces.new([bm.verts.new(p) for p in pts]).material_index = keys.index(mat)
        except ValueError:
            continue
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.0005)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.normal_update()
    for f in bm.faces:
        tile = mats[keys[f.material_index]][0]
        if tile not in TILE:
            for l in f.loops:
                l[uvl].uv = (0.5, 0.5)
            continue
        tw, th = TILE[tile]
        n = f.normal
        if abs(n.z) > 0.97:
            tx, ty = Vector((1, 0, 0)), Vector((0, 1, 0))
        else:
            tx = UP.cross(n).normalized()
            ty = n.cross(tx).normalized()
        for l in f.loops:
            l[uvl].uv = (l.vert.co.dot(tx) / tw, l.vert.co.dot(ty) / th)
    return bm


def paint_light(bm, keys, mats, high, floor):
    """The painted light and shade, in the vertex colours: warm above, cool and dimmer below and in corners."""
    tree = BVHTree.FromBMesh(bm)
    col = bm.loops.layers.float_color.new('Col')
    dirs = []
    for i in range(24):
        zc = 1 - (i + 0.5) / 24
        r = math.sqrt(1 - zc * zc)
        dirs.append(Vector((r * math.cos(i * 2.39996), r * math.sin(i * 2.39996), zc)))

    def open_sky(p, n):
        t1 = (UP if abs(n.z) < 0.9 else Vector((1, 0, 0))).cross(n).normalized()
        t2 = n.cross(t1)
        hits = 0
        for d in dirs:
            w = t1 * d.x + t2 * d.y + n * d.z
            if tree.ray_cast(p + n * 0.05, w, 6.0)[0] is not None:
                hits += 1
            elif w.z < -0.2 and p.z < ground(p.x, p.y) + 0.5:
                hits += 0.45               # the ground, which gives some light back
        return 1 - hits / len(dirs)

    cache = {}
    for f in bm.faces:
        tile = mats[keys[f.material_index]][0]
        for l in f.loops:
            p = l.vert.co
            if tile == 'lamp':
                l[col] = (1, 1, 1, 1)
                continue
            key = (l.vert.index, tuple(round(x, 2) for x in f.normal))
            if key not in cache:
                q = p.lerp(f.calc_center_median(), 0.04)   # just inside the face, not in the corner itself
                cache[key] = open_sky(q, f.normal)
            ao = cache[key]
            h = min(max((p.z - max(ground(p.x, p.y), floor - 1)) / high, 0), 1)
            s = h * h * (3 - 2 * h)
            if f.normal.z > 0.6:
                s = max(s, 0.8)
            light = Vector((0.86, 0.83, 0.86)).lerp(Vector((1.0, 0.95, 0.84)), s)
            shade = Vector((0.52, 0.51, 0.62)).lerp(Vector((1, 1, 1)), ao ** 0.9)
            c = Vector((light.x * shade.x, light.y * shade.y, light.z * shade.z))
            wash = noise.noise(p / 9.0 + Vector((3.1, 0, 0)))
            c = Vector((c.x * (1 + 0.1 * wash), c.y, c.z * (1 - 0.1 * wash))) * (1 + 0.06 * noise.noise(p / 5.0 + Vector((0, 9.7, 0))))
            if tile == 'glass':
                c = Vector((1, 1, 1)) * (0.75 + 0.25 * ao)
            l[col] = (min(c.x, 1), min(c.y, 1), min(c.z, 1), 1)


def finish(stem, mats, script, high=7.0, floor=0.0):
    """Turns the faces into the painted model and saves it, with its scripts inside the .blend."""
    used = {m for _, m in FACES}
    keys = [k for k in mats if k in used]
    bm = build_mesh(keys, mats)
    paint_light(bm, keys, mats, high, floor)
    me = bpy.data.meshes.new(stem)
    bm.to_mesh(me)
    bm.free()
    for i, k in enumerate(keys):
        tile, colour = mats[k]
        m = bpy.data.materials.new(f'{stem}_{i}_lamp' if tile == 'lamp' else f'{stem}_{i}_paint_{tile}')
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*colour, 1)
        bsdf.inputs['Roughness'].default_value = 0.9
        me.materials.append(m)
    obj = bpy.data.objects.new(stem, me)
    bpy.context.scene.collection.objects.link(obj)
    me.color_attributes.active_color = me.color_attributes['Col']
    me.calc_loop_triangles()
    by = {}
    for tri in me.loop_triangles:
        by[keys[tri.material_index]] = by.get(keys[tri.material_index], 0) + 1
    print('BY MATERIAL', by)
    print('TRIS', len(me.loop_triangles), 'SIZE', tuple(round(v, 1) for v in obj.dimensions))
    for path in (script, __file__):
        bpy.data.texts.new(os.path.basename(path)).write(open(path, encoding='utf8').read())
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_normals=False, export_texcoords=True,
                              export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                              export_materials='EXPORT')
