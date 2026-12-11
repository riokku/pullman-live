import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RoadTops } from '../src/drive/roadTops';

/** A flat square of road from (x0, z0) to (x1, z1) at height y, as two triangles. */
function square(x0: number, z0: number, x1: number, z1: number, y: number): number[] {
  return [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1];
}

function road(points: number[], indexed = false): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  if (indexed) geometry.setIndex(points.map((_, i) => i).slice(0, points.length / 3));
  return geometry;
}

describe('the top of the drawn road', () => {
  it('reads the road\'s own height, and nothing off it', () => {
    const tops = new RoadTops(road(square(0, 0, 20, 10, 5.3)));
    expect(tops.at(5, 5)).toBeCloseTo(5.3);
    expect(tops.at(19.9, 0.1)).toBeCloseTo(5.3);
    expect(tops.at(25, 5)).toBeNull();
    expect(tops.at(5, -1)).toBeNull();
  });

  it('follows a slope between the corners, across grid squares', () => {
    // 40 m long, rising 4 m from x=0 to x=40.
    const tops = new RoadTops(road([0, 0, 0, 40, 4, 0, 40, 4, 10, 0, 0, 0, 40, 4, 10, 0, 0, 10], true));
    expect(tops.at(10, 5)).toBeCloseTo(1);
    expect(tops.at(30, 2)).toBeCloseTo(3);
  });

  it('keeps a car on the road it\'s on where a bridge crosses over it', () => {
    const tops = new RoadTops(road([...square(0, 0, 40, 10, 2), ...square(15, -20, 25, 30, 8)]));
    // From nowhere in particular: the bridge on top.
    expect(tops.at(20, 5)).toBeCloseTo(8);
    // A car down on the street stays there; one up on the bridge stays up there.
    expect(tops.at(20, 5, 2.1)).toBeCloseTo(2);
    expect(tops.at(20, 5, 7.9)).toBeCloseTo(8);
  });
});
