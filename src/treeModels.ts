import * as THREE from 'three';
import { TREE_KINDS, type TreeKind } from './treeKinds';
import type { TreeShape } from './trees';

/** The five trees modelled in Blender (`assets/trees/trees.blend`), one object per kind. */
export const TREE_MODELS_URL = 'models/trees/trees.glb';

/** Materials that are the crown (named `<kind>_leaf…` or `<kind>_needles…`); everything else is trunk and limbs. */
const CROWN = /_(leaf|needles)/;

/**
 * Downloads the tree models (with the model loader, after the map shows) and
 * turns each kind into a `TreeShape`.
 */
export async function loadTreeModels(): Promise<Partial<Record<TreeKind, TreeShape>>> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(TREE_MODELS_URL);
  return treeShapes(gltf.scene);
}

/** Each kind's object in the model file as a `TreeShape`. */
export function treeShapes(root: THREE.Object3D): Partial<Record<TreeKind, TreeShape>> {
  root.updateMatrixWorld(true);
  const shapes: Partial<Record<TreeKind, TreeShape>> = {};
  for (const kind of TREE_KINDS) {
    const object = root.getObjectByName(kind);
    if (object) shapes[kind] = treeShape(object);
  }
  return shapes;
}

/**
 * Splits one tree into its crown and its trunk, each a flat-shaded geometry
 * coloured by its materials. The crown's colours are kept only as light and
 * shade (its brightest colour becomes white), so the seasons can colour it.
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
    // Groups only say which material goes where when there are several.
    const groups = Array.isArray(mesh.material) && geometry.groups.length ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      const part = CROWN.test(material.name) ? parts.crown : parts.trunk;
      for (let i = group.start; i < group.start + group.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(toTree);
        part.positions.push(v.x, v.y, v.z);
        part.colours.push(material.color);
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
  return { crown, trunk, height, radius, crownMiddle };
}

/** Each colour as a grey: how bright it is next to the brightest. */
function lightAndShade(colours: THREE.Color[]): THREE.Color[] {
  const brightness = (c: THREE.Color) => 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  const brightest = Math.max(...colours.map(brightness), 1e-6);
  return colours.map((c) => new THREE.Color().setScalar(brightness(c) / brightest));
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
