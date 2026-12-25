import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIRCLE_ISLANDS, plantCircleIslands, roundIslands } from '../src/circleIslands';
import { streetSides } from '../src/curbs';
import type { MapData } from '../src/data';
import { BULB_RADIUS, bulbPlaces, nearestBuilding } from '../src/turningCircles';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const bulbs = bulbPlaces(map, streetSides(map));

describe('the islands in turning circles', () => {
  it('each stand in a circle on the map, with room to drive round and the houses clear of it', () => {
    for (const { name, turn, island, paved } of CIRCLE_ISLANDS) {
      const bulb = bulbs.find((b) => Math.hypot(b.x - turn[0], b.z - turn[1]) < 4);
      expect(bulb, name).toBeDefined();
      expect(bulb!.r).toBe(paved?.r ?? BULB_RADIUS);
      // From the island's edge to the curb, at the narrowest.
      expect(bulb!.r - island.r - Math.hypot(bulb!.x - island.x, bulb!.z - island.z)).toBeGreaterThan(5.5);
      expect(nearestBuilding(map.buildings, bulb!.x, bulb!.z)).toBeGreaterThan(bulb!.r + 3);
    }
  });

  it('grow the tree the photo shows, and only that one', () => {
    const trees = (JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] }).trees;
    const bushes = (JSON.parse(readFileSync('public/data/bushes.json', 'utf8')) as { bushes: number[] }).bushes;
    plantCircleIslands(trees, bushes);
    for (const { island, tree } of CIRCLE_ISLANDS) {
      const on: number[] = [];
      for (let i = 0; i < trees.length; i += 5) if (Math.hypot(trees[i] - island.x, trees[i + 1] - island.z) < island.r) on.push(trees[i], trees[i + 1]);
      expect(on).toEqual(tree ? [tree.x, tree.z] : []);
    }
  });

  it('are driven round, to the right, and never across', () => {
    const streets = map.roads.filter((r) => r.k === 'major' || r.k === 'minor').map((r) => r.p);
    const { streets: cut, loops } = roundIslands(streets, 2.2, BULB_RADIUS);
    expect(loops).toHaveLength(CIRCLE_ISLANDS.length);
    expect(cut).toHaveLength(streets.length);
    expect(cut.every((p) => p.length >= 4)).toBe(true);
    for (const p of loops) {
      const { island, paved } = CIRCLE_ISLANDS.find((c) => Math.hypot(c.island.x - p[6], c.island.z - p[7]) < 12)!;
      let turned = 0;
      for (let i = 4; i + 5 < p.length; i += 2) {
        const [ax, az, bx, bz] = [p[i] - island.x, p[i + 1] - island.z, p[i + 2] - island.x, p[i + 3] - island.z];
        turned += Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
        // Where the car itself runs, to the right of its line.
        const out = Math.hypot((ax + bx) / 2, (az + bz) / 2) + 2.2;
        expect(out).toBeGreaterThan(island.r + 1.5);
        expect(out).toBeLessThan((paved?.r ?? BULB_RADIUS) - 1.5);
      }
      // Anticlockwise from above: from east towards north, which is -z.
      expect(turned).toBeLessThan(-4);
      expect([p[p.length - 2], p[p.length - 1]]).toEqual([p[0], p[1]]);
    }
  });
});
