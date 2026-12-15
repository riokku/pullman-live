import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { fountainCircles, fountainsOf, RIM, RIM_HEIGHT, RUNNING, SMALL_BASIN, sprayGeometry, stoneGeometry, waterGeometry } from '../src/fountains';

const flat = () => 100;
const noStreets: Pick<MapData, 'roads' | 'buildings'> = { roads: [], buildings: [] };
const octagon = [946.7, 256.7, 946.6, 258.4, 947.6, 259.5, 949.4, 259.6, 950.5, 258.5, 950.6, 256.8, 949.5, 255.6, 947.8, 255.6, 946.7, 256.7];

describe('fountains', () => {
  it('builds a mapped basin to its outline, with the rim just inside it', () => {
    const [f] = fountainsOf({ ...noStreets, fountains: [{ x: 948.6, z: 257.6, p: octagon }] }, flat);
    expect(f.ring).toHaveLength(8);
    expect(f.x).toBeCloseTo(948.6, 0);
    expect(f.z).toBeCloseTo(257.6, 0);
    // The rim's outside edge is the mapped outline: about 4 m across.
    const [circle] = fountainCircles([f]);
    expect(circle.r).toBeGreaterThan(1.8);
    expect(circle.r).toBeLessThan(2.3);
    expect(f.reach).toBeGreaterThan(1.3);
  });

  it('gives a fountain mapped as a point a small round basin', () => {
    const [f] = fountainsOf({ ...noStreets, fountains: [{ x: 0, z: 0 }] }, flat);
    const [circle] = fountainCircles([f]);
    expect(circle.r).toBeCloseTo(SMALL_BASIN / 2, 1);
    expect(f.reach).toBeCloseTo(SMALL_BASIN / 2 - RIM, 1);
  });

  it('stands its rim above the highest ground round it', () => {
    const slope = (x: number) => 100 + x * 0.1;
    const [f] = fountainsOf({ ...noStreets, fountains: [{ x: 0, z: 0 }] }, slope);
    expect(f.level).toBeCloseTo(100 + (SMALL_BASIN / 2) * 0.1 + RIM_HEIGHT, 2);
  });

  it('moves a fountain off a street, or leaves it out if it can\'t', () => {
    const street = { k: 'minor', w: 8, p: [-50, 0, 50, 0] } as MapData['roads'][number];
    const [moved] = fountainsOf({ roads: [street], buildings: [], fountains: [{ x: 0, z: 3 }] }, flat);
    expect(Math.abs(moved.z)).toBeGreaterThan(4 + SMALL_BASIN / 2);
    const wide = { k: 'major', w: 40, p: [-50, 0, 50, 0] } as MapData['roads'][number];
    expect(fountainsOf({ roads: [wide], buildings: [], fountains: [{ x: 0, z: 0 }] }, flat)).toHaveLength(0);
  });

  it('keeps a fountain out of buildings', () => {
    const building = { p: [-5, -5, 5, -5, 5, 5, -5, 5, -5, -5], h: 6 } as MapData['buildings'][number];
    const [f] = fountainsOf({ roads: [], buildings: [building], fountains: [{ x: 4, z: 0 }] }, flat);
    expect(f.x - SMALL_BASIN / 2).toBeGreaterThanOrEqual(5 - 1e-6);
  });

  it('builds stone, water and spray for each fountain', () => {
    const fountains = fountainsOf({ ...noStreets, fountains: [{ x: 0, z: 0 }, { x: 948.6, z: 257.6, p: octagon }] }, flat);
    expect(stoneGeometry(fountains, flat).getAttribute('position').count).toBeGreaterThan(0);
    const water = waterGeometry(fountains);
    // The water lies below the rim's top, and above the ground.
    const y = water.getAttribute('position');
    for (let i = 0; i < y.count; i++) {
      expect(y.getY(i)).toBeLessThan(fountains[0].level + 0.75);
      expect(y.getY(i)).toBeGreaterThan(100);
    }
    expect(sprayGeometry(fountains).getAttribute('fall').count).toBeGreaterThan(0);
  });

  it('turns the water off in winter only', () => {
    expect([...RUNNING].sort()).toEqual(['fall', 'spring', 'summer']);
  });
});
