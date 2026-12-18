import * as THREE from 'three';
import { swayFrom } from './treeSway';
import { TREE_KINDS, type TreeKind } from './treeKinds';
import type { TreeShape } from './trees';

/**
 * The five storybook trees modelled in Blender (`assets/trees/trees.blend`, built by
 * `docs/painting/storybook_trees.py`), one object per kind, plus a simpler `<kind>_far`
 * version of each for trees far from the camera (decision 0014).
 */
export const TREE_MODELS_URL = 'models/trees/trees.glb';

/** Materials that are the crown (named `<kind>_leaf…` or `<kind>_needles…`); everything else is trunk and limbs. */
const CROWN = /_(leaf|needles)/;

/**
 * Downloads the tree models (with the model loader, after the map shows) and
 * turns each kind into a `TreeShape`.
 */
export async function loadTreeModels(): Promise<TreeModels> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(TREE_MODELS_URL);
  return treeShapes(gltf.scene);
}

/** Each kind's shape near the camera, and the simpler one drawn further off. */
export interface TreeModels {
  near: Partial<Record<TreeKind, TreeShape>>;
  far: Partial<Record<TreeKind, TreeShape>>;
}

/**
 * Each kind's objects in the model file as `TreeShape`s. A far version is stretched to the
 * near one's size, so a tree stays the same size when it changes from one to the other.
 */
export function treeShapes(root: THREE.Object3D): TreeModels {
  root.updateMatrixWorld(true);
  const models: TreeModels = { near: {}, far: {} };
  for (const kind of TREE_KINDS) {
    const near = root.getObjectByName(kind);
    if (!near) continue;
    models.near[kind] = treeShape(near);
    const far = root.getObjectByName(`${kind}_far`);
    if (far) models.far[kind] = fitShape(treeShape(far), models.near[kind]);
  }
  return models;
}

/** Stretches a shape's crown to another's height and reach, and its trunk to the other's height. */
export function fitShape(shape: TreeShape, to: TreeShape): TreeShape {
  shape.crown.computeBoundingBox();
  to.crown.computeBoundingBox();
  const from = shape.crown.boundingBox!, target = to.crown.boundingBox!;
  const wide = to.radius / shape.radius;
  const tall = (target.max.y - target.min.y) / (from.max.y - from.min.y);
  const crown = shape.crown.clone().translate(0, -(from.min.y + from.max.y) / 2, 0).scale(wide, tall, wide).translate(0, (target.min.y + target.max.y) / 2, 0);
  const trunk = shape.trunk.clone().scale(1, to.height / shape.height, 1);
  crown.computeVertexNormals();
  trunk.computeVertexNormals();
  return { crown: swayFrom(crown, to.crownMiddle), trunk, height: to.height, radius: to.radius, crownMiddle: to.crownMiddle };
}

/**
 * Splits one tree into its crown and its trunk, each a flat-shaded geometry
 * coloured by its materials and the light painted into its colours. The
 * crown's colours are kept only as light and shade (its brightest colour
 * becomes white, its warmer and cooler hints stay), so the seasons can colour it.
 */
export function treeShape(object: THREE.Object3D): TreeShape {
  const parts = { crown: { positions: [] as number[], colours: [] as THREE.Color[] }, trunk: { positions: [] as number[], colours: [] as THREE.Color[] } };
  const v = new THREE.Vector3();
  // The object's own transform is part of its shape: the packed file keeps each tree's size and
  // height there. Only where the tree sits in the file is left out.
  const base = object.parent ? new THREE.Matrix4().copy(object.parent.matrixWorld).invert() : new THREE.Matrix4();
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const toTree = new THREE.Matrix4().multiplyMatrices(base, mesh.matrixWorld);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const position = geometry.getAttribute('position');
    // The light and shade painted in Blender, if any.
    const painted = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    // Groups only say which material goes where when there are several.
    const groups = Array.isArray(mesh.material) && geometry.groups.length ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      const part = CROWN.test(material.name) ? parts.crown : parts.trunk;
      for (let i = group.start; i < group.start + group.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(toTree);
        part.positions.push(v.x, v.y, v.z);
        part.colours.push(painted ? new THREE.Color(painted.getX(i), painted.getY(i), painted.getZ(i)).multiply(material.color) : material.color);
      }
    }
  });
  const crown = geometryOf(parts.crown.positions, lightAndShade(parts.crown.colours));
  const trunk = geometryOf(parts.trunk.positions, parts.trunk.colours);
  crown.computeBoundingBox();
  const { min, max } = crown.boundingBox!;
  const crownMiddle = (min.y + max.y) / 2, height = max.y;
  crown.translate(0, -crownMiddle, 0);
  const p = crown.getAttribute('position');
  let radius = 0;
  for (let i = 0; i < p.count; i++) radius = Math.max(radius, Math.hypot(p.getX(i), p.getZ(i)));
  return { crown: swayFrom(crown, crownMiddle), trunk, height, radius, crownMiddle };
}

/**
 * Each colour as light and shade, next to the brightest. A coloured model (the
 * older trees had green leaves) becomes grey; the painted trees' white leaves
 * keep their warm tops and cool undersides.
 */
function lightAndShade(colours: THREE.Color[]): THREE.Color[] {
  const brightness = (c: THREE.Color) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const brightest = Math.max(...colours.map(brightness), 1e-6);
  return colours.map((c) => {
    const grey = brightness(c);
    const hue = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    // Only a faint tint is light; anything stronger is the model's own colour, which the seasons replace.
    return hue < 0.4 * grey ? c.clone().multiplyScalar(1 / brightest) : new THREE.Color().setScalar(grey / brightest);
  });
}

function geometryOf(positions: number[], colours: THREE.Color[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const rgb = new Float32Array(colours.length * 3);
  colours.forEach((c, i) => c.toArray(rgb, i * 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  return geometry;
}
