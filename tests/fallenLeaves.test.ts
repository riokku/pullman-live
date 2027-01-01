import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { FallenLeaves, leafPiles, leafScatter } from '../src/fallenLeaves';
import { leafColour } from '../src/seasons';

const road = (p: number[], more: Partial<MapRoad> = {}): MapRoad => ({ k: 'minor', w: 8, p, n: 'Maple Street', ...more }) as MapRoad;
const row = Array.from({ length: 40 }, (_, i) => ({ x: 7, z: i * 8, radius: 3, shade: (i * 0.137) % 1 }));
const street = road([0, 0, 0, 320]);

describe('heaps of leaves', () => {
  const piles = leafPiles([street], row, () => true);

  it('lie along the edge of the street by the trees, and away from its ends', () => {
    expect(piles.length).toBeGreaterThan(6);
    for (const { x, z } of piles) {
      expect(x).toBeCloseTo(3.25);
      expect(z).toBeGreaterThan(15);
      expect(z).toBeLessThan(305);
    }
    expect(leafPiles([street], row, () => true)).toEqual(piles);
  });

  it('keep off main roads, unnamed lanes and anything in the way', () => {
    expect(leafPiles([road(street.p, { k: 'major' })], row, () => true)).toEqual([]);
    expect(leafPiles([road(street.p, { n: undefined })], row, () => true)).toEqual([]);
    expect(leafPiles([street], row, () => false)).toEqual([]);
    expect(leafPiles([street], [], () => true)).toEqual([]);
  });
});

describe('fallen leaves', () => {
  const make = () => new FallenLeaves(row, leafPiles([street], row, () => true), () => 0, () => 0.3, 20, false);
  const tall = (leaves: FallenLeaves, i: number) => { const m = new THREE.Matrix4(); leaves.heaps.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixColumn(m, 1).length(); };

  it('come in fall and go with the snow', () => {
    const leaves = make(), { x, z } = leaves.piles[0];
    for (const season of ['spring', 'summer', 'winter'] as const) { leaves.setSeason(season, false); expect(leaves.at(x, z, 1)).toEqual([]); }
    leaves.setSeason('fall', true);
    expect(leaves.out).toBe(false);
    leaves.setSeason('fall', false);
    expect(leaves.at(x, z, 1)).toEqual([0]);
  });

  it('burst once, then are raked up again', () => {
    const leaves = make(), { x, z, shade } = leaves.piles[0];
    leaves.setSeason('fall', false);
    const before = tall(leaves, 0), at = leaves.burst(0);
    expect(at).toMatchObject({ x, y: 0.3, z });
    if (leafColour('fall', shade) !== '#9aa55a') expect(at.colour).toBe(leafColour('fall', shade));
    expect(leaves.at(x, z, 1)).toEqual([]);
    expect(tall(leaves, 0)).toBeLessThan(before * 0.3);
    leaves.putBack();
    expect(leaves.at(x, z, 1)).toEqual([0]);
    expect(tall(leaves, 0)).toBeCloseTo(before);
  });

  it('stay light enough for a phone', () => {
    expect(leafScatter(45).getAttribute('position').count / 3).toBe(90);
  });
});
