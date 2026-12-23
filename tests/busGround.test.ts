import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { standOnRoad, WHEELS_ACROSS, WHEELS_ALONG } from '../src/transit/busGround';

const flat = () => 10;
const turn = new THREE.Quaternion();
/** Where a wheel's foot ends up: `side` east, `along` south of the middle, for a bus facing north at (0, 0). */
const foot = (y: number, side: number, along: number) => new THREE.Vector3(side * WHEELS_ACROSS, 0, along * WHEELS_ALONG).applyQuaternion(turn).setY(new THREE.Vector3(side * WHEELS_ACROSS, 0, along * WHEELS_ALONG).applyQuaternion(turn).y + y);

describe('a bus standing on the street', () => {
  it('has its wheels on the street as drawn, not on the land under it', () => {
    const y = standOnRoad({ at: () => 10.29 }, flat, 0, 0, 0, -1, 10, turn);
    expect(y).toBeCloseTo(10.29);
  });

  it('puts every wheel on a street that climbs', () => {
    const street = (_x: number, z: number) => 10.3 - z * 0.1;
    const y = standOnRoad({ at: street }, (x, z) => street(x, z) - 0.3, 0, 0, 0, -1, 10, turn);
    for (const side of [-1, 1]) for (const along of [-1, 1]) {
      const at = foot(y, side, along);
      expect(at.y).toBeCloseTo(street(at.x, at.z), 3);
    }
  });

  it("doesn't tip when the wheels on one side are past the street's edge", () => {
    // The street ends just east of the bus's middle.
    const y = standOnRoad({ at: (x) => (x < 0.5 ? 10.29 : null) }, flat, 0, 0, 0, -1, 10, turn);
    expect(y).toBeCloseTo(10.29);
    expect(turn.angleTo(new THREE.Quaternion())).toBeLessThan(0.001);
  });

  it('stands on the land where there is no street, and until the streets are ready', () => {
    expect(standOnRoad({ at: () => null }, flat, 0, 0, 0, -1, 10, turn)).toBeCloseTo(10);
    expect(standOnRoad(null, flat, 0, 0, 0, -1, 10, turn)).toBeCloseTo(10);
  });
});
