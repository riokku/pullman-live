import * as THREE from 'three';
import boards from '../ui/board.webp';

/**
 * The timber of the driving game's signs: the arrow over the car and the time trial's gates. It's
 * cut from the same three boards as the menus' signs (decision 0182). It keeps its own brightness, day
 * and night, because a sign you steer by has to be easy to see.
 */
export function timber(): THREE.MeshBasicMaterial {
  const map = new THREE.TextureLoader().load(boards);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.7, 1.6, 1.5) });
}

/** Dark iron, for straps and lantern caps. */
export const IRON = '#23262e';

/** Lays the boards' picture over a shape, their grain running along the given direction, leaving out the iron straps at the ends. */
export function grainAlong(geometry: THREE.BufferGeometry, along: 'x' | 'y' | 'z', across: 'x' | 'y' | 'z'): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const at = geometry.attributes.position;
  const uv = new Float32Array(at.count * 2);
  const point = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    point.fromBufferAttribute(at, i);
    uv[i * 2] = 0.16 + (0.68 * (point[along] - min[along])) / (max[along] - min[along]);
    uv[i * 2 + 1] = 0.04 + (0.92 * (point[across] - min[across])) / (max[across] - min[across]);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}
