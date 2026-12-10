# The map's five kinds of tree: a round leafy maple, a tall narrow poplar, a broad lumpy cottonwood,
# a tiered spruce and a ponderosa pine with its crown high on a long bare trunk. Run inside Blender
# (through the Blender MCP) after car_helpers.py. Each is modelled at a typical size, standing at
# the origin; the map resizes each tree to the height and crown the lidar measured, and colours
# its crown for the season (the crown's own colours only add light and shade).
# Tens of thousands are drawn at once, so each stays well under 100 triangles.
# Blender axes: X = right, -Y = front, Z = up.
import math, os, random
import bpy

_here = os.path.dirname(__file__)
_taxi = os.path.join(_here, 'car_taxi.py')
exec(compile(open(_taxi).read(), _taxi, 'exec'), globals())

KINDS = ('maple', 'poplar', 'cottonwood', 'spruce', 'pine')
COLOURS = {
    'maple': {'leaf': '#7fb05a', 'leaf_shade': '#66924a', 'bark': '#6b4e3a'},
    'poplar': {'leaf': '#8bb862', 'leaf_shade': '#6f9a50', 'bark': '#7a6a58'},
    'cottonwood': {'leaf': '#86ad5e', 'leaf_shade': '#6a8f4c', 'bark': '#8a8276'},
    'spruce': {'needles': '#4f7f52', 'needles_shade': '#3f6a44', 'bark': '#5a4434'},
    'pine': {'needles': '#5a8a5a', 'needles_shade': '#47724a', 'bark': '#9a5a3a'},
}


def ring(n, r, z, start=0.0, x=0.0, y=0.0, wobble=None):
    pts = []
    for k in range(n):
        a = start + 2 * math.pi * k / n
        rr = r * (wobble[k] if wobble else 1)
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a), z))
    return pts


def out_from(p, centre):
    """Adds faces turned away from `centre`."""
    def add(pts, mat):
        m = [sum(c) / len(pts) for c in zip(*pts)]
        p.face(pts, mat, outward=tuple(a - b for a, b in zip(m, centre)))
    return add


def blob(p, cx, cy, cz, rx, rz, leaf, rng, sides=6):
    """A lumpy ball: a ring round the middle and one above, a point on top, and a shaded underside
    (seen from above on the map, so it needs no more than a shallow point below)."""
    lumps = lambda: [0.85 + 0.3 * rng.random() for _ in range(sides)]
    mid = ring(sides, rx, cz, x=cx, y=cy, wobble=lumps())
    up = ring(sides, rx * 0.62, cz + rz * 0.62, start=math.pi / sides, x=cx, y=cy, wobble=lumps())
    top, bottom = (cx, cy, cz + rz), (cx, cy, cz - rz * 0.35)
    shade = leaf + '_shade'
    face = out_from(p, (cx, cy, cz))
    for i in range(sides):
        j = (i + 1) % sides
        face([top, up[i], up[j]], leaf)
        face([up[i], mid[i], mid[j]], leaf)
        face([up[i], mid[j], up[j]], leaf)
        # The underside is in shade.
        face([mid[i], bottom, mid[j]], shade)


def trunk(p, h, r0, r1, lean=(0, 0)):
    p.loft([ring(5, r0, 0.0), ring(5, r1, h, x=lean[0], y=lean[1])], 'bark', caps=False)


def limb(p, a, b, r):
    """A thin branch from a to b."""
    def tri(c, rr):
        return [(c[0] + rr * math.cos(t), c[1] + rr * math.sin(t), c[2]) for t in (0, 2.1, 4.2)]
    p.loft([tri(a, r), tri(b, r * 0.6)], 'bark', caps=False)


def maple(rng):
    p = Parts()
    trunk(p, 5.2, 0.24, 0.16)
    blob(p, 0, 0, 7.8, 4.4, 3.6, 'leaf', rng, sides=8)
    return p


def poplar(rng):
    p = Parts()
    trunk(p, 3.0, 0.22, 0.16)
    sides = 6
    prof = [(2.2, 0.45), (6.0, 1.0), (10.5, 0.85), (14.0, 0.45)]
    rings = [ring(sides, 1.9 * k * (0.9 + 0.2 * rng.random()), z, start=i * 0.4) for i, (z, k) in enumerate(prof)]
    tip, foot = (0, 0, 16.5), (0, 0, 1.6)
    for a, b in zip(rings, rings[1:]):
        face = out_from(p, (0, 0, (a[0][2] + b[0][2]) / 2))
        for i in range(sides):
            j = (i + 1) % sides
            face([a[i], a[j], b[j], b[i]], 'leaf')
    face = out_from(p, (0, 0, 8.5))
    for i in range(sides):
        j = (i + 1) % sides
        face([rings[-1][i], rings[-1][j], tip], 'leaf')
        face([rings[0][j], rings[0][i], foot], 'leaf_shade')
    return p


def cottonwood(rng):
    p = Parts()
    trunk(p, 9.0, 0.45, 0.3)
    # Three big lumps on spreading limbs: broader and more ragged than a maple.
    lumps = ((-2.6, 0.8, 10.2, 3.6, 3.0), (2.8, -0.6, 10.8, 3.8, 3.2), (0.2, 0.3, 13.6, 3.4, 3.0))
    for (x, y, z, rx, rz) in lumps[:2]:
        limb(p, (0, 0, 6.0), (x * 0.7, y * 0.7, z - 0.5), 0.22)
    for (x, y, z, rx, rz) in lumps:
        blob(p, x, y, z, rx, rz, 'leaf', rng)
    return p


def spruce(rng):
    p = Parts()
    trunk(p, 2.2, 0.26, 0.2)
    sides = 8
    # Three skirts, each overlapping the one below, up to a point.
    for (z0, z1, r) in ((1.6, 8.0, 3.0), (5.6, 11.6, 2.2), (9.2, 15.0, 1.4)):
        base = ring(sides, r, z0, start=rng.random())
        tip = (0, 0, z1)
        face = out_from(p, (0, 0, z0 + (z1 - z0) * 0.25))
        for i in range(sides):
            j = (i + 1) % sides
            face([base[i], base[j], tip], 'needles')
        p.face(list(reversed(base)), 'needles_shade', outward=(0, 0, -1))
    return p


def pine(rng):
    p = Parts()
    trunk(p, 15.5, 0.34, 0.2, lean=(0.3, -0.1))
    # A ragged crown high on the trunk: a few flat clumps.
    clumps = ((0.2, 0.0, 19.0, 3.4, 2.4), (-1.6, 0.8, 15.6, 2.6, 1.8), (1.9, -0.7, 14.6, 2.4, 1.6))
    for (x, y, z, rx, rz) in clumps[1:]:
        limb(p, (0.2, -0.05, z - 2.0), (x, y, z - 0.2), 0.14)
    for (x, y, z, rx, rz) in clumps:
        blob(p, x, y, z, rx, rz, 'needles', rng, sides=5)
    return p


BUILDERS = {'maple': maple, 'poplar': poplar, 'cottonwood': cottonwood, 'spruce': spruce, 'pine': pine}


def build():
    global NAME
    lm['reset_scene']()
    obs = {}
    for kind in KINDS:
        NAME = kind
        coll = bpy.data.collections.new(kind)
        bpy.context.scene.collection.children.link(coll)
        mats = {k: material(kind + '_' + k, v) for k, v in COLOURS[kind].items()}
        obs[kind] = BUILDERS[kind](random.Random(KINDS.index(kind) + 7)).build(coll, mats)
    return {k: sum(len(q.vertices) - 2 for q in o.data.polygons) for k, o in obs.items()}


def line_up(gap=11):
    for i, kind in enumerate(KINDS):
        bpy.data.objects[kind].location = ((i - 2) * gap, 0, 0)


def export():
    """All five in one file, each at the origin, as an object named for its kind."""
    out = os.path.join(REPO, 'public', 'models', 'trees')
    os.makedirs(out, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for kind in KINDS:
        ob = bpy.data.objects[kind]
        ob.location = (0, 0, 0)
        ob.select_set(True)
    bpy.context.view_layer.objects.active = bpy.data.objects[KINDS[0]]
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'trees.raw.glb'), export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_materials='EXPORT')
    blend = os.path.join(REPO, 'assets', 'trees', 'trees.blend')
    os.makedirs(os.path.dirname(blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True, copy=True)
    line_up()
    return list(KINDS)
