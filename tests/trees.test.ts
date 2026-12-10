import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { treeSpots, type TreeData } from '../src/trees';

describe('trees from the lidar', () => {
  it('reads five numbers per tree and stands each on the ground', () => {
    const data: TreeData = { source: 'test', trees: [10, -20, 12.5, 3.2, 0, -5, 7, 18, 2.6, 1] };
    const spots = treeSpots(data, (x, z) => x + z);
    expect(spots).toHaveLength(2);
    expect(spots[0]).toMatchObject({ x: 10, z: -20, y: -10, height: 12.5, radius: 3.2, conifer: false });
    expect(spots[1]).toMatchObject({ x: -5, z: 7, y: 2, height: 18, radius: 2.6, conifer: true });
  });

  it('gives every visitor the same shades', () => {
    const data: TreeData = { source: 'test', trees: [0, 0, 8, 3, 0, 5, 5, 9, 3, 1] };
    const shades = () => treeSpots(data, () => 0).map((t) => t.shade);
    expect(shades()).toEqual(shades());
  });

  it('has a plausible town of trees in the data file', () => {
    const data = JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as TreeData;
    expect(data.trees.length % 5).toBe(0);
    const spots = treeSpots(data, () => 0);
    expect(spots.length).toBeGreaterThan(2000);
    for (const t of spots) {
      expect(t.height).toBeGreaterThanOrEqual(3);
      expect(t.height).toBeLessThanOrEqual(60);
      expect(t.radius).toBeGreaterThan(0);
    }
    const evergreens = spots.filter((t) => t.conifer).length;
    expect(evergreens).toBeGreaterThan(0);
    expect(evergreens).toBeLessThan(spots.length);
  });
});
