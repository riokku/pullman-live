import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { tiltOnGround } from '../src/groundTilt';
import { fenceGround } from '../src/drive/scenery';

const nose = (q: THREE.Quaternion, facesMinusZ = false) => new THREE.Vector3(0, 0, facesMinusZ ? -1 : 1).applyQuaternion(q);
const left = (q: THREE.Quaternion) => new THREE.Vector3(1, 0, 0).applyQuaternion(q);

describe('sitting vehicles on sloping ground', () => {
  it('keeps a car level on flat ground, facing its way, at the ground\'s height', () => {
    const q = new THREE.Quaternion();
    const y = tiltOnGround(() => 5, 0, 0, 1, 0, 1.8, 0.8, q);
    expect(y).toBe(5);
    expect(nose(q).x).toBeCloseTo(1);
    expect(nose(q).y).toBeCloseTo(0);
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(q).y).toBeCloseTo(1);
  });

  it('leans a car nose-up driving up a hill, as steep as the hill', () => {
    // The land rises 1 m for every 5 m south (+z).
    const hill = (_x: number, z: number) => z / 5;
    const q = new THREE.Quaternion();
    tiltOnGround(hill, 0, 0, 0, 1, 1.8, 0.8, q);
    const n = nose(q);
    expect(n.y / Math.hypot(n.x, n.z)).toBeCloseTo(0.2);
    // Facing downhill instead: nose down.
    tiltOnGround(hill, 0, 0, 0, -1, 1.8, 0.8, q);
    expect(nose(q).y).toBeLessThan(0);
  });

  it('tips a car to the side driving across a slope, uphill side up', () => {
    // Facing east (+x), the land rising to the south (+z), which is on its right.
    const q = new THREE.Quaternion();
    tiltOnGround((_x, z) => z / 5, 0, 0, 1, 0, 1.8, 0.8, q);
    expect(left(q).y).toBeLessThan(0);
    expect(nose(q).y).toBeCloseTo(0);
  });

  it('does the same for a model that faces -z (the buses)', () => {
    const q = new THREE.Quaternion();
    tiltOnGround((_x, z) => z / 5, 0, 0, 0, 1, 4.5, 1.1, q, true);
    const n = nose(q, true);
    expect(n.z).toBeGreaterThan(0);
    expect(n.y).toBeGreaterThan(0);
  });
});

describe('fence panels on a slope', () => {
  it('follows the ground from one end of a panel to the other, with its middle between them', () => {
    const fence = { kind: 'fence' as const, shade: 0, x: 0, z: 0, heading: 0 };
    const { y, slope } = fenceGround(fence, (_x, z) => 10 + z / 4);
    expect(slope).toBeCloseTo(0.25);
    expect(y).toBeCloseTo(10);
  });

  it('stands other street things flat on the ground under them', () => {
    const bin = { kind: 'bin' as const, shade: 0, x: 0, z: 2, heading: 0 };
    expect(fenceGround(bin, (_x, z) => 10 + z / 4)).toEqual({ y: 10.5, slope: 0 });
  });
});
