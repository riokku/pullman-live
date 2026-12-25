import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapArea, MapData, MapRoad } from '../src/data';
import { lanesOnLots, walkOffLanes } from '../src/lanesOnLots';
import { insideRing } from '../src/parkingLots';

const square = (x: number, z: number, m?: 'g' | 'c') => ({ k: 'parking', p: [x, z, x + 40, z, x + 40, z + 40, x, z + 40, x, z], ...(m && { m }) }) as MapArea;
const lane = (p: number[], k: MapRoad['k'] = 'service', b?: 1) => ({ k, w: 4, p, ...(b && { b }) }) as MapRoad;

describe('lanes across a parking lot', () => {
  it('are laid as part of it, and drawn as a road beyond it', () => {
    const across = lane([-50, 20, 90, 20]);
    const { left, covers, paving } = lanesOnLots([across], [square(0, 0)]);
    expect(left.get(across)).toEqual([[-50, 20, 0, 20], [40, 20, 90, 20]]);
    expect([covers(20, 21.9), covers(20, 22.1), covers(-10, 20)]).toEqual([true, false, false]);
    expect(paving.some((ring) => insideRing(20, 21, ring))).toBe(true);
  });

  it('keep every bend', () => {
    const bent = lane([-30, 10, 20, 10, 20, 70]);
    const { left, covers } = lanesOnLots([bent], [square(0, 0)]);
    expect(left.get(bent)).toEqual([[-30, 10, 0, 10], [20, 40, 20, 70]]);
    expect(covers(20, 30)).toBe(true);
  });

  it('take the short way out to the street with them, even when the map has it as a lane of its own', () => {
    const inside = lane([20, 20, 48, 20]), out = lane([48, 20, 56, 20]), long = lane([48, 20, 80, 20]);
    const { left } = lanesOnLots([inside, out, long], [square(0, 0)]);
    expect([left.get(inside), left.get(out), left.has(long)]).toEqual([[], [], false]);
  });

  it('stay as they are on gravel and concrete, and streets and bridges always do', () => {
    const roads = [lane([5, 20, 35, 20]), lane([105, 20, 135, 20]), lane([205, 5, 235, 5], 'minor'), lane([205, 30, 235, 30], 'service', 1)];
    expect(lanesOnLots(roads, [square(0, 0, 'g'), square(100, 0, 'c'), square(200, 0)]).left.size).toBe(0);
  });

  it('stop the walks at their edges, and only there', () => {
    const { covers } = lanesOnLots([lane([20, 0, 20, 40])], [square(0, 0)]);
    const [west, east, ...more] = walkOffLanes([0, 10, 40, 10], covers, 1);
    expect(more).toEqual([]);
    expect([west[0], east.at(-2)]).toEqual([0, 40]);
    expect(west.at(-2)).toBeCloseTo(17, 0);
    expect(east[0]).toBeCloseTo(23, 0);
    expect(walkOffLanes([0, 50, 40, 50], covers, 1)).toEqual([[0, 50, 40, 50]]);
  });

  it('are found all over town', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    expect(lanesOnLots(map.roads, map.areas).left.size).toBeGreaterThan(400);
  });
});
