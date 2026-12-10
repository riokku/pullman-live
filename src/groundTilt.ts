import * as THREE from 'three';

/**
 * Sits a vehicle on sloping ground: it leans nose-up or nose-down along a hill
 * and tips to the side across one, following the land under its four ends
 * (front, back and each side), as the car you drive does. 1 unit = 1 m.
 */

const forward = new THREE.Vector3();
const across = new THREE.Vector3();
const up = new THREE.Vector3();
const basis = new THREE.Matrix4();

/**
 * Turns `out` to face along (fx, fz) on the ground at (x, z), tilted to the land
 * `halfLength` metres ahead and behind and `halfWidth` metres to each side, and
 * gives the height to stand it at (the average of those four). A model that
 * faces -z rather than +z (the buses) passes `facesMinusZ`.
 */
export function tiltOnGround(
  heightAt: (x: number, z: number) => number,
  x: number, z: number, fx: number, fz: number,
  halfLength: number, halfWidth: number,
  out: THREE.Quaternion, facesMinusZ = false,
): number {
  const length = Math.hypot(fx, fz) || 1;
  fx /= length; fz /= length;
  // Its left, looking along (fx, fz) with x east and z south, is (fz, -fx).
  const front = heightAt(x + fx * halfLength, z + fz * halfLength);
  const back = heightAt(x - fx * halfLength, z - fz * halfLength);
  const left = heightAt(x + fz * halfWidth, z - fx * halfWidth);
  const right = heightAt(x - fz * halfWidth, z + fx * halfWidth);
  forward.set(fx * 2 * halfLength, front - back, fz * 2 * halfLength).normalize();
  across.set(fz * 2 * halfWidth, left - right, -fx * 2 * halfWidth).normalize();
  // The model's own +z and +x: forward and its left, or backward and its right if it faces -z.
  if (facesMinusZ) { forward.negate(); across.negate(); }
  up.crossVectors(forward, across).normalize();
  across.crossVectors(up, forward);
  out.setFromRotationMatrix(basis.makeBasis(across, up, forward));
  return (front + back + left + right) / 4;
}
