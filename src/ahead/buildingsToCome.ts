import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { buildingMaterial, type BuildingLayer } from '../buildings';
import type { Results } from './jobs';
import { unpack } from './packing';

/** The buildings before their shapes have come: a stand-in with nothing to see, that the graphics card can be got ready with. */
export function buildingsToCome(homes: Results['homes']): BuildingLayer {
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['color', 3], ['normal', 3], ['windowless', 1], ['painted', 1], ['paintedUv', 2]] as const) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  }
  const mesh = new THREE.Mesh(geometry, buildingMaterial());
  mesh.name = 'buildings';
  return { mesh, triangleOwner: new Uint32Array(1), ranges: [], usesSheet: false, ...homes };
}

/** Gives the buildings their shape. */
export function theirShape(layer: BuildingLayer, { shape, tree, owners, ranges }: Results['buildings']): void {
  layer.mesh.geometry.dispose();
  const geometry = layer.mesh.geometry = unpack(shape);
  geometry.boundsTree = MeshBVH.deserialize(tree, geometry, { setIndex: false });
  layer.triangleOwner = owners;
  layer.ranges = ranges;
}
