# Builds the map's five storybook trees (decision 0014) and saves them as one .blend and one glTF.
#
# usage: python -I storybook_trees.py <out.blend> <out.glb>      (Blender as a Python module)
#    or: blender -b --python storybook_trees.py -- <out.blend> <out.glb>
# then:  gltf-transform meshopt <out.glb> public/models/trees/trees.glb
#
# Each tree is one object named for its kind (maple, poplar, cottonwood, spruce, pine), standing on
# its origin, 1 unit = 1 m. Crown faces use a material whose name contains `_leaf` or `_needles`
# (so the map can recolour them for the seasons); everything else is bark. The crown's materials
# are white: its light and shade is painted into the `Col` colours, a touch warmer on top and
# cooler underneath. The map tints it with the season's leaf colour.
#
# Crowns are clumps of rounded leaf masses (low-poly balls), not one shape; faces buried inside
# another mass are left out. Trunks flare into roots at the ground and fork into limbs that
# disappear into the crown.
import math
import random
import sys

import bpy
import bmesh  # (after bpy, which sets it up)
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT_BLEND, OUT_GLB = ARGS[:2]

bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb(hex_colour):
    """A #rrggbb colour as Blender's linear RGBA."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_colour[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def material(name, colour):
    m = bpy.data.materials.new(name)
    m.diffuse_color = colour
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = colour
    bsdf.inputs['Roughness'].default_value = 0.95
    return m


# The twelve corners and twenty faces of an icosahedron: one leaf mass before it's squashed.
_T = (1 + 5 ** 0.5) / 2
ICO_V = [Vector(v).normalized() for v in [
    (-1, _T, 0), (1, _T, 0), (-1, -_T, 0), (1, -_T, 0), (0, -1, _T), (0, 1, _T),
    (0, -1, -_T), (0, 1, -_T), (_T, 0, -1), (_T, 0, 1), (-_T, 0, -1), (-_T, 0, 1)]]
ICO_F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2),
         (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5),
         (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
# A point this far into a mass (as a share of its size) is surely inside it, whatever its wobble.
INSIDE = 0.72


class Tree:
    """Triangles for one tree: crown masses, trunk and limbs, each with its own painted light."""

    def __init__(self, name, seed):
        self.name = name
        self.rand = random.Random(seed)
        self.tris = []      # (a, b, c, part, owner)  part: 'crown' or 'bark'; owner: mass index or None
        self.masses = []    # (centre, radii, rotation, squash_below)

    # --- crown -------------------------------------------------------------------------------
    def mass(self, centre, radii, squash_below=0.75, wobble=0.1):
        """A rounded leaf mass: an icosahedron, a little lumpy, flatter underneath like a cloud."""
        centre, radii = Vector(centre), Vector(radii)
        rot = Matrix.Rotation(self.rand.uniform(0, math.tau), 3, 'Z') @ Matrix.Rotation(self.rand.uniform(-0.3, 0.3), 3, 'X')
        index = len(self.masses)
        self.masses.append((centre, radii, rot, squash_below))
        pts = []
        for v in ICO_V:
            p = v * (1 + self.rand.uniform(-wobble, wobble))
            if p.z < 0:
                p.z *= squash_below
            p = rot @ p
            pts.append(centre + Vector((p.x * radii.x, p.y * radii.y, p.z * radii.z)))
        for f in ICO_F:
            self.tris.append((pts[f[0]], pts[f[1]], pts[f[2]], 'crown', index))

    def inside_mass(self, p, but=None):
        for i, (c, r, rot, squash) in enumerate(self.masses):
            if i == but:
                continue
            d = p - c
            local = rot.transposed() @ Vector((d.x / r.x, d.y / r.y, d.z / r.z))
            if local.z < 0:
                local.z /= squash
            if local.length < INSIDE:
                return True
        return False

    # --- spruce tiers -------------------------------------------------------------------------
    def tier(self, z, radius, height, points=8, droop=0.4, turn=0.0):
        """One skirt of a spruce: a low cone whose rim droops into branch tips, closed underneath."""
        apex = Vector((0, 0, z + height))
        under = Vector((0, 0, z + droop * 0.6))
        rim = []
        for k in range(points):
            a = turn + k / points * math.tau + self.rand.uniform(-0.08, 0.08)
            tip = k % 2 == 0
            r = radius * (1.0 if tip else 0.78) * self.rand.uniform(0.94, 1.06)
            rim.append(Vector((math.cos(a) * r, math.sin(a) * r, z - (droop if tip else 0.0))))
        index = len(self.masses)
        # (A tier hides nothing inside itself, so it's no mass for the culling.)
        for k in range(points):
            a, b = rim[k], rim[(k + 1) % points]
            self.tris.append((a, b, apex, 'crown', index))
            self.tris.append((b, a, under, 'crown', index))

    # --- trunk and limbs ----------------------------------------------------------------------
    def tube(self, rings, sides, turn=0.0):
        """A tapering tube through (point, radius) rings, open at both ends."""
        loops = []
        for i, (p, r) in enumerate(rings):
            p = Vector(p)
            ahead = Vector(rings[min(i + 1, len(rings) - 1)][0]) - Vector(rings[max(i - 1, 0)][0])
            axis = ahead.normalized()
            side = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.99 else Vector((1, 0, 0))).normalized()
            up = side.cross(axis)
            radii = r if isinstance(r, (list, tuple)) else [r] * sides
            loops.append([p + (side * math.cos(turn + k / sides * math.tau) + up * math.sin(turn + k / sides * math.tau)) * radii[k] for k in range(sides)])
        for lower, upper in zip(loops, loops[1:]):
            for k in range(sides):
                a, b, c, d = lower[k], lower[(k + 1) % sides], upper[(k + 1) % sides], upper[k]
                self.tris.append((a, b, c, 'bark', None))
                self.tris.append((a, c, d, 'bark', None))

    def trunk(self, top, base_radius, sides=5, flare=1.9, fork_radius=None):
        """A trunk from the ground to `top`, flaring into roots at its foot."""
        top = Vector(top)
        fork_radius = fork_radius or base_radius * 0.75
        roots = [base_radius * flare * (1.0 if k % 2 == 0 else 0.72) for k in range(sides)]
        self.tube([((0, 0, -0.3), roots), ((0, 0, 0.45), base_radius * 1.2), (top * 0.5 + Vector((0, 0, 0.2)), base_radius * 0.92), (top, fork_radius)], sides)

    def limb(self, start, end, r0, r1, sides=4):
        self.tube([(start, r0), (end, r1)], sides, turn=self.rand.uniform(0, 1))

    # --- finishing ----------------------------------------------------------------------------
    def build(self, leaf_material, bark_material):
        # Leave out what's buried: crown faces inside another mass, bark inside any mass.
        kept = []
        for a, b, c, part, owner in self.tris:
            centre = (a + b + c) / 3
            if all(self.inside_mass(p, owner) for p in (a, b, c, centre)):
                continue
            kept.append((a, b, c, part, owner))
        crown_pts = [p for t in kept if t[3] == 'crown' for p in t[:3]]
        zmin = min(p.z for p in crown_pts)
        zmax = max(p.z for p in crown_pts)
        middle = Vector((0, 0, (zmin + zmax) / 2))
        light = {i: self.rand.uniform(-0.05, 0.05) for i in range(len(self.masses) + 64)}

        bm = bmesh.new()
        col = bm.loops.layers.float_color.new('Col')
        for a, b, c, part, owner in kept:
            verts = [bm.verts.new(p) for p in (a, b, c)]
            face = bm.faces.new(verts)
            face.material_index = 0 if part == 'crown' else 1
            normal = (b - a).cross(c - a).normalized()
            centre = (a + b + c) / 3
            if part == 'crown':
                colour = crown_light(normal, centre, middle, zmin, zmax, light.get(owner, 0.0))
            else:
                colour = bark_light(normal, centre.z)
            for loop in face.loops:
                loop[col] = (*colour, 1.0)
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(leaf_material)
        me.materials.append(bark_material)
        for poly in me.polygons:
            poly.use_smooth = False
        me.color_attributes.active_color = me.color_attributes['Col']
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        print('TREE', self.name, 'triangles', len(kept), 'of', len(self.tris), 'crown %.1f..%.1f m' % (zmin, zmax),
              'reach %.1f m' % max(math.hypot(p.x, p.y) for p in crown_pts))
        return obj


def crown_light(normal, centre, middle, zmin, zmax, own):
    """Painted light on a leaf mass: brighter on top and on the outside, cool and darker beneath."""
    up = (centre.z - zmin) / max(zmax - zmin, 1e-6)
    outward = normal.dot((centre - middle).normalized())
    v = 0.66 + 0.2 * up + 0.12 * max(normal.z, 0) - 0.14 * max(-normal.z, 0) + 0.08 * outward + own
    warm = min(max(0.5 + 0.5 * normal.z + 0.3 * (up - 0.5), 0.0), 1.0)
    tint = [cool * (1 - warm) + hot * warm for cool, hot in zip((0.88, 0.94, 1.1), (1.06, 1.0, 0.86))]
    return tuple(min(1.0, v * t) for t in tint)


def bark_light(normal, z):
    """Bark: a little darker at the foot and underneath limbs, lighter where it faces up."""
    v = 0.8 + 0.1 * min(z / 4, 1) + 0.1 * max(normal.z, 0) - 0.12 * max(-normal.z, 0)
    return (v, v * 0.98, v * 0.97)


def ring(rand, count, distance, z, radius, spread=0.25, z_spread=0.4, start=None):
    """`count` masses around the trunk at about `distance` out and height `z`."""
    start = rand.uniform(0, math.tau) if start is None else start
    out = []
    for k in range(count):
        a = start + k / count * math.tau + rand.uniform(-spread, spread)
        d = distance * rand.uniform(0.85, 1.1)
        out.append(((math.cos(a) * d, math.sin(a) * d, z + rand.uniform(-z_spread, z_spread)), radius))
    return out


# --- the five kinds ---------------------------------------------------------------------------
def maple():
    """Round street and yard tree (maples, lindens and the like): a full dome of leaf masses."""
    t = Tree('maple', 11)
    t.trunk((0.1, 0, 3.2), 0.24)
    for a in (0.3, 2.4, 4.4):
        t.limb((0.1, 0, 3.1), (math.cos(a) * 1.7, math.sin(a) * 1.7, 6.0), 0.16, 0.08)
    t.mass((0, 0, 7.2), (3.1, 3.1, 2.8))
    for c, r in ring(t.rand, 4, 2.5, 5.6, 1.0):
        t.mass(c, (2.2, 2.2, 1.9))
    for c, r in ring(t.rand, 2, 1.3, 9.1, 1.0):
        t.mass(c, (2.0, 2.0, 1.8))
    return t


def cottonwood():
    """Black cottonwood along the creeks: a thick forked trunk under a broad, lumpy, open crown."""
    t = Tree('cottonwood', 23)
    t.trunk((0, 0, 4.2), 0.55, sides=6, fork_radius=0.42)
    tips = []
    for k, a in enumerate((0.4, 2.5, 4.5)):
        end = (math.cos(a) * 3.2, math.sin(a) * 3.2, 9.0 + k * 0.6)
        t.limb((0, 0, 4.0), end, 0.32, 0.16, sides=5)
        tips.append(end)
    t.mass((0, 0, 12.6), (4.0, 4.0, 3.2))
    for c, r in ring(t.rand, 5, 4.4, 10.8, 1.0, spread=0.35, z_spread=0.9):
        t.mass(c, (2.9, 2.9, 2.4))
    for c, r in ring(t.rand, 2, 2.0, 15.0, 1.0):
        t.mass(c, (2.5, 2.5, 2.0))
    return t


def poplar():
    """Lombardy poplar of the farm windbreaks: a tall narrow column of leaf masses."""
    t = Tree('poplar', 37)
    t.trunk((0, 0, 3.0), 0.22, fork_radius=0.18)
    t.limb((0, 0, 2.9), (0, 0, 13.0), 0.17, 0.06)
    for k, (z, r) in enumerate(((4.4, 1.85), (7.4, 2.0), (10.4, 1.8), (13.3, 1.45))):
        dx, dy = t.rand.uniform(-0.25, 0.25), t.rand.uniform(-0.25, 0.25)
        t.mass((dx, dy, z), (r, r, 2.6 if k < 3 else 2.4), wobble=0.08)
    return t


def spruce():
    """Colorado blue spruce of Pullman's yards: drooping skirts of branches in a tall cone."""
    t = Tree('spruce', 41)
    t.trunk((0, 0, 2.4), 0.26, fork_radius=0.2)
    tiers = [(1.8, 3.0, 3.4), (4.4, 2.6, 3.2), (6.9, 2.1, 3.0), (9.3, 1.6, 2.8), (11.6, 1.05, 3.4)]
    for k, (z, r, h) in enumerate(tiers):
        t.tier(z, r, h, points=8, droop=0.45 if k < 4 else 0.3, turn=k * 0.4)
    return t


def pine():
    """Ponderosa pine of the hills and woods: a tall cinnamon trunk, bare limbs, and clumped tufts of needles up top."""
    t = Tree('pine', 53)
    t.tube([((0, 0, -0.3), [0.85, 0.62, 0.85, 0.62, 0.85, 0.62]), ((0, 0, 0.5), 0.52), ((0.15, 0, 9.0), 0.4), ((0.1, 0.1, 18.5), 0.2)], 6)
    tufts = [((2.3, 0.5, 11.6), (1.8, 1.8, 1.5)), ((-2.1, 1.2, 12.6), (1.8, 1.8, 1.5)), ((0.4, -2.3, 13.6), (1.7, 1.7, 1.5)),
             ((1.6, 1.4, 15.2), (1.7, 1.7, 1.6)), ((-1.5, -1.2, 16.0), (1.8, 1.8, 1.6)), ((0.6, -0.4, 18.2), (1.9, 1.9, 1.8)),
             ((-0.2, 0.5, 20.0), (1.4, 1.4, 1.5))]
    for c, r in tufts[:3]:
        t.limb((0.12, 0.05, c[2] - 1.4), c, 0.14, 0.07)
    for c, r in tufts:
        t.mass(c, r, squash_below=0.8)
    return t


# --- far versions: the same trees with fewer, bigger masses, drawn beyond about 650 m --------------
def maple_far():
    t = Tree('maple_far', 11)
    t.trunk((0.1, 0, 3.4), 0.24, sides=4, flare=1.4)
    t.mass((0, 0, 7.3), (3.6, 3.6, 3.2))
    for c, r in ring(t.rand, 2, 2.0, 5.8, 1.0):
        t.mass(c, (2.4, 2.4, 2.0))
    return t


def cottonwood_far():
    t = Tree('cottonwood_far', 23)
    t.trunk((0, 0, 6.0), 0.55, sides=4, flare=1.4, fork_radius=0.4)
    t.mass((0, 0, 12.8), (5.2, 5.2, 3.6))
    for c, r in ring(t.rand, 2, 3.4, 10.6, 1.0, z_spread=0.6):
        t.mass(c, (3.4, 3.4, 2.6))
    return t


def poplar_far():
    t = Tree('poplar_far', 37)
    t.trunk((0, 0, 3.0), 0.22, sides=4, flare=1.4, fork_radius=0.18)
    t.mass((0, 0, 6.2), (2.0, 2.0, 3.9), wobble=0.06)
    t.mass((0, 0, 11.4), (1.75, 1.75, 4.0), wobble=0.06)
    return t


def spruce_far():
    t = Tree('spruce_far', 41)
    t.trunk((0, 0, 2.4), 0.26, sides=4, flare=1.4, fork_radius=0.2)
    for k, (z, r, h) in enumerate([(1.8, 3.0, 4.6), (5.6, 2.3, 4.4), (9.4, 1.5, 5.6)]):
        t.tier(z, r, h, points=6, droop=0.45, turn=k * 0.5)
    return t


def pine_far():
    t = Tree('pine_far', 53)
    t.tube([((0, 0, -0.3), 0.7), ((0, 0, 0.5), 0.5), ((0.1, 0.1, 18.5), 0.2)], 4)
    t.mass((0.6, 0.2, 13.0), (3.4, 3.4, 2.0), squash_below=0.6)
    t.mass((-0.4, -0.2, 17.8), (2.5, 2.5, 2.6), squash_below=0.6)
    return t


leaf = {}
bark = {
    'maple': '#6e5646', 'cottonwood': '#7d7366', 'poplar': '#8a7f6e', 'spruce': '#5f4a3a', 'pine': '#a2603a',
}
objects = []
materials = {}
for kind in bark:
    word = 'needles' if kind in ('spruce', 'pine') else 'leaf'
    materials[kind] = (material(f'{kind}_{word}', (1, 1, 1, 1)), material(f'{kind}_bark', srgb(bark[kind])))
# All at the origin: the map reads each object's own transform as part of its shape.
for build in (maple, poplar, cottonwood, spruce, pine, maple_far, poplar_far, cottonwood_far, spruce_far, pine_far):
    tree = build()
    obj = tree.build(*materials[tree.name.removesuffix('_far')])
    objects.append(obj)

bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
for o in objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_yup=True,
                          export_apply=True, export_normals=False, export_texcoords=False,
                          export_vertex_color='NAME', export_vertex_color_name='Col', export_all_vertex_colors=False,
                          export_image_format='NONE', export_materials='EXPORT')
