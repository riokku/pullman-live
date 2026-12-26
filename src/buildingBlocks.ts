import * as THREE from 'three';
import type { BuildingLayer } from './buildings';

/** Size of a block of buildings (m). */
const BLOCK = 250;

/**
 * Draws the town's buildings a block at a time (decision 0180), so three.js can skip those out of
 * view, for the picture and for the shadows. The buildings' one mesh stays for tapping and
 * highlighting, but isn't drawn any more: each block draws its own triangles from that mesh's
 * numbers, without a copy. Whole buildings go in the block their first corner is in.
 *
 * Call it once the landmarks are in, as they change the mesh.
 */
export function drawInBlocks(layer: Pick<BuildingLayer, 'mesh' | 'triangleOwner'>): THREE.Group {
  return blockMeshes(layer.mesh, sortIntoBlocks(layer.mesh.geometry, layer.triangleOwner));
}

/** A block: its triangles' corners in the buildings' mesh, and the box they fill. */
export interface BuildingBlock { corners: Uint32Array; low: number[]; high: number[] }

/** Sorts the buildings' triangles into blocks. */
export function sortIntoBlocks(geometry: THREE.BufferGeometry, triangleOwner: Uint32Array): BuildingBlock[] {
  // There are two million triangles, so this works on the plain numbers, to be done before anyone notices.
  const at = geometry.getAttribute('position').array, order = geometry.index?.array;
  /** Each building's block, by its number in `sizes`, or -1 until its first triangle. */
  const blockOf = new Int32Array(triangleOwner.reduce((most, owner) => Math.max(most, owner), 0) + 1).fill(-1);
  const numbers = new Map<string, number>(), sizes: number[] = [];
  for (let t = 0; t < triangleOwner.length; t++) {
    const owner = triangleOwner[t];
    if (blockOf[owner] < 0) {
      const place = `${Math.floor(at[t * 9] / BLOCK)},${Math.floor(at[t * 9 + 2] / BLOCK)}`;
      if (!numbers.has(place)) numbers.set(place, sizes.push(0) - 1);
      blockOf[owner] = numbers.get(place)!;
    }
    sizes[blockOf[owner]] += 3;
  }
  const blocks = sizes.map((corners) => ({ corners: new Uint32Array(corners), filled: 0, low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] }));
  // (The boxes first, going straight through the numbers: hopping about in them, as below, is several times slower.)
  for (let t = 0, i = 0; t < triangleOwner.length; t++) {
    const { low, high } = blocks[blockOf[triangleOwner[t]]];
    for (let corner = 0; corner < 3; corner++) {
      for (let k = 0; k < 3; k++) {
        const v = at[i++];
        if (v < low[k]) low[k] = v;
        if (v > high[k]) high[k] = v;
      }
    }
  }
  // In the order the whole mesh draws them: far off, where two surfaces nearly touch, the first drawn is the one that shows.
  for (let i = 0; i < triangleOwner.length * 3; i += 3) {
    // (Tapping puts whole triangles in another order, but keeps their corners together.)
    const corner = order ? order[i] : i, block = blocks[blockOf[triangleOwner[Math.floor(corner / 3)]]], { corners } = block;
    corners[block.filled++] = corner;
    corners[block.filled++] = order ? order[i + 1] : i + 1;
    corners[block.filled++] = order ? order[i + 2] : i + 2;
  }

  return blocks.map(({ corners, low, high }) => ({ corners, low, high }));
}

/** Draws the blocks in place of the whole mesh. */
export function blockMeshes(mesh: THREE.Mesh, blocks: readonly BuildingBlock[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'building-blocks';
  for (const { corners, low, high } of blocks) {
    const box = new THREE.Box3(new THREE.Vector3().fromArray(low), new THREE.Vector3().fromArray(high));
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(new THREE.BufferAttribute(corners, 1));
    geometry.boundingBox = box;
    geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const block = new THREE.Mesh(geometry, mesh.material);
    block.name = 'building-block';
    block.castShadow = mesh.castShadow;
    block.receiveShadow = mesh.receiveShadow;
    block.raycast = () => {}; // taps land on the whole mesh
    group.add(block);
  }
  mesh.visible = false;
  return group;
}
