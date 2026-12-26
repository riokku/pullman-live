import * as THREE from 'three';

/**
 * Works out the ball round a shape, just as three.js does before first drawing it, but on the bare
 * numbers: the town has millions of corners, and three.js's own way holds the first pictures up by a second.
 */
export function measure(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  if (geometry.boundingSphere || !position?.count) return;
  if (!(position instanceof THREE.BufferAttribute) || position.normalized || position.itemSize !== 3 || geometry.morphAttributes.position) {
    geometry.computeBoundingSphere();
    return;
  }
  const at = position.array, end = position.count * 3;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < end; i += 3) {
    const x = at[i], y = at[i + 1], z = at[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
  let most = 0;
  for (let i = 0; i < end; i += 3) {
    const x = at[i] - cx, y = at[i + 1] - cy, z = at[i + 2] - cz;
    most = Math.max(most, x * x + y * y + z * z);
  }
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(most));
}

/** Works out the balls round everything under `root`. */
export function measureAll(root: THREE.Object3D): void {
  root.traverse((o) => { if ((o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) && o.frustumCulled) measure(o.geometry as THREE.BufferGeometry); });
}
