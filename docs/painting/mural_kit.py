# The parts shared by the painted walls downtown (decision 0237): a mural is a list of flat shapes,
# each laid over the ones before, turned into one sheet of triangles that share their edges. So
# nothing lies on top of anything else, and nothing flickers from far away.
#
# A wall is measured as you face it: s metres from its left end, z metres up. Every shape is drawn
# here from simple curves. They follow a real mural's colours and subjects, not the artist's drawing.
import bpy, bmesh, math, os
from mathutils import Vector, geometry

FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'fonts', 'alegreya-sans-800.woff2')


def rgb(r, g, b):
    """A colour as seen (0-255), as the linear colour the model keeps."""
    return tuple((c / 255 / 12.92) if c <= 10 else ((c / 255 + 0.055) / 1.055) ** 2.4 for c in (r, g, b))


def paints(colours):
    """Mural colours as materials: {name: (tile, colour)}, on the smooth painted-wall tile."""
    return {k: ('trim', rgb(*c)) for k, c in colours.items()}


def curve(pts, steps=3, closed=False):
    """A smooth line through points."""
    n, out = len(pts), []
    at = (lambda i: pts[i % n]) if closed else (lambda i: pts[min(max(i, 0), n - 1)])
    for i in range(n if closed else n - 1):
        a, b, c, d = (Vector(at(i + k)) for k in (-1, 0, 1, 2))
        for k in range(steps):
            t = k / steps
            p = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            out.append((p.x, p.y))
    return out if closed else out + [tuple(pts[-1])]


def hill(pts, foot, steps=3):
    """The land under a smooth skyline, down to `foot`."""
    top = curve(pts, steps)
    return top + [(top[-1][0], foot), (top[0][0], foot)]


def round_(s, z, rx, rz=None, n=8, turn=0.0):
    rz = rx if rz is None else rz
    c, d = math.cos(turn), math.sin(turn)
    ring = [(rx * math.cos(2 * math.pi * k / n), rz * math.sin(2 * math.pi * k / n)) for k in range(n)]
    return [(s + x * c - y * d, z + x * d + y * c) for x, y in ring]


def leaf(s, z, length, width, angle, bend=0.0):
    """A pointed leaf growing from (s, z) at `angle` degrees from straight up (to the right)."""
    a = math.radians(angle)
    u, v = Vector((math.sin(a), math.cos(a))), Vector((math.cos(a), -math.sin(a)))
    p = Vector((s, z))
    side = lambda k, w: p + u * length * k + v * (w * width + bend * length * k * k)
    if width < 0.25:                     # a thin blade needs only its foot, belly and tip
        return [tuple(q) for q in (p, side(0.45, -0.5), side(1, 0), side(0.45, 0.5))]
    return [tuple(q) for q in (p, side(0.35, -0.5), side(0.7, -0.38), side(1, 0), side(0.7, 0.38), side(0.35, 0.5))]


def line(pts, w, w1=None, steps=2):
    """A brush stroke along a smooth line, `w` wide at its start and `w1` at its end."""
    mid = [Vector(p) for p in (curve(pts, steps) if len(pts) > 2 else pts)]
    w1 = w if w1 is None else w1
    left, right = [], []
    for i, p in enumerate(mid):
        t = (mid[min(i + 1, len(mid) - 1)] - mid[max(i - 1, 0)]).normalized()
        n = Vector((-t.y, t.x)) * (w + (w1 - w) * i / (len(mid) - 1)) / 2
        left.append(tuple(p + n))
        right.append(tuple(p - n))
    return left + right[::-1]


def box(s0, s1, z0, z1):
    return [(s0, z0), (s1, z0), (s1, z1), (s0, z1)]


def words(text, s, z, height, width=None, turn=0.0, weight=0.02):
    """Plain letters centred on (s, z), as triangles; `turn` in degrees, anticlockwise."""
    cu = bpy.data.curves.new('words', 'FONT')
    cu.body, cu.size, cu.resolution_u, cu.offset = text, 1.0, 1, weight
    cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    cu.align_x, cu.align_y = 'CENTER', 'BOTTOM_BASELINE'
    ob = bpy.data.objects.new('words', cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    me.calc_loop_triangles()
    xs = [v.co.x for v in me.vertices]
    k = height / 0.471
    kx = k if width is None else width / (max(xs) - min(xs))
    mid, c, d = (min(xs) + max(xs)) / 2, math.cos(math.radians(turn)), math.sin(math.radians(turn))
    out = []
    for t in me.loop_triangles:
        pts = [((me.vertices[i].co.x - mid) * kx, me.vertices[i].co.y * k - height / 2) for i in t.vertices]
        out.append([(s + x * c - y * d, z + x * d + y * c) for x, y in pts])
    bpy.data.objects.remove(ob)
    return out


def inside(p, poly):
    hit = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > p[1]) != (y1 > p[1]) and p[0] < x0 + (p[1] - y0) * (x1 - x0) / (y1 - y0):
            hit = not hit
    return hit


def paint(wall, layers, holes=(), step=3.0):
    """The wall (s0, s1, z0, z1) as triangles [(three points, colour)]: at each spot the last layer
    [(shape, colour)] over it shows. `holes` (s0, s1, z0, z1) are left open for windows and doors.
    `step` is the most wall between points along its edges, so the painted light can change."""
    s0, s1, z0, z1 = wall
    n = max(1, math.ceil((s1 - s0) / step))
    along = [s0 + (s1 - s0) * k / n for k in range(n + 1)]
    rim = [(s, z0) for s in along] + [(s1, (z0 + z1) / 2)] + [(s, z1) for s in along[::-1]] + [(s0, (z0 + z1) / 2)]
    points, edges = [], []
    for loop in [rim] + [box(*h) for h in holes] + [p for p, _ in layers]:
        i = len(points)
        points += [Vector(p) for p in loop]
        edges += [(i + k, i + (k + 1) % len(loop)) for k in range(len(loop))]
    verts, _, faces, *_ = geometry.delaunay_2d_cdt(points, edges, [], 0, 0.004, False)
    bounds = [(min(x for x, _ in p), max(x for x, _ in p), min(y for _, y in p), max(y for _, y in p)) for p, _ in layers]
    out = []
    for f in faces:
        pts = [tuple(verts[i]) for i in f]
        c = (sum(p[0] for p in pts) / 3, sum(p[1] for p in pts) / 3)
        if not (s0 < c[0] < s1 and z0 < c[1] < z1) or any(h[0] < c[0] < h[1] and h[2] < c[1] < h[3] for h in holes):
            continue
        for (shape, colour), b in zip(reversed(layers), reversed(bounds)):
            if b[0] <= c[0] <= b[1] and b[2] <= c[1] <= b[3] and inside(c, shape):
                area = (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[2][0] - pts[0][0]) * (pts[1][1] - pts[0][1])
                if abs(area) > 1e-5:
                    out.append((pts if area > 0 else pts[::-1], colour))
                break
    return tidy(out)


def tidy(painted):
    """The same picture in fewer triangles: edges hidden under later shapes are taken out."""
    colours = sorted({c for _, c in painted})
    bm = bmesh.new()
    for pts, colour in painted:
        bm.faces.new([bm.verts.new((*p, 0)) for p in pts]).material_index = colours.index(colour)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(7), use_dissolve_boundaries=False, verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
    bmesh.ops.triangulate(bm, faces=bm.faces)
    out = []
    for f in bm.faces:
        pts = [(v.co.x, v.co.y) for v in f.verts]
        out.append((pts if f.normal.z > 0 else pts[::-1], colours[f.material_index]))
    bm.free()
    return out
