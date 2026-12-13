import { describe, expect, it } from 'vitest';
import { pinnedBuildings } from '../src/buildings';
import type { MapBuilding, MapPlace } from '../src/data';

describe('buildings with a shop pin', () => {
  const square = (x: number, z: number): MapBuilding => ({ p: [x, z, x, z + 10, x + 10, z + 10, x + 10, z], h: 6.5, k: 'yes' });
  const pin = (x: number, z: number): MapPlace => ({ n: 'Corner Cafe', k: 'cafe', x, z });

  it('finds the buildings a pin stands inside, so they stay shops rather than storybook houses', () => {
    const buildings = [square(0, 0), square(20, 0), square(40, 0)];
    expect(pinnedBuildings(buildings, [pin(25, 5)])).toEqual(new Set([1]));
  });

  it('ignores a pin just outside a building', () => {
    expect(pinnedBuildings([square(0, 0)], [pin(12, 5)]).size).toBe(0);
  });
});
