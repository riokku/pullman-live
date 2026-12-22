import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BED_DEPTH, BLOOMS, clearOfCircles, clumpShape, HouseFlowers, planBed, SLICE, sliceShape, spireShape } from '../src/houseFlowers';
import { buildHouse, planRoof, type Point } from '../src/houseKit';
import { HouseTrimLayer, type HouseTrim } from '../src/houseTrim';
import { PavedGround } from '../src/pavedGround';

const flat = () => 0, anywhere = () => true;

/** 12 × 8 m houses in a row, their front doors on the south wall (z = 8). */
function row(count: number): HouseTrim[] {
  return Array.from({ length: count }, (_, i) => {
    const x = i * 20, ring: Point[] = [[x, 0], [x, 8], [x + 12, 8], [x + 12, 0]];
    return buildHouse({ ring, plan: planRoof(ring), base: -0.6, floor: 0.25, eaves: 2.85, seed: i * 977, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: [x + 6, 30] }).trim!;
  });
}
const houses = row(60);
const planted = houses.filter((h) => planBed(h, anywhere, flat).length);

describe('where the flower beds go', () => {
  it('is along the front of a good share of the houses, the same ones on every visit', () => {
    expect(planted.length).toBeGreaterThan(25);
    expect(planted.length).toBeLessThan(47);
    expect(planBed(planted[0], anywhere, flat)).toEqual(planBed(planted[0], anywhere, flat));
  });

  it('is outside the front wall, clear of the door and the corners', () => {
    for (const house of planted) for (const s of planBed(house, anywhere, flat)) {
      expect(s.z).toBeCloseTo(8);
      expect(s.nz).toBeCloseTo(1);
      expect(Math.abs(s.x - house.doors[0].x) - SLICE / 2).toBeGreaterThanOrEqual(1.05 - 1e-6);
      expect(s.x - SLICE / 2).toBeGreaterThan(house.centre[0] - 6 + 0.2);
      expect(s.x + SLICE / 2).toBeLessThan(house.centre[0] + 6 - 0.2);
    }
  });

  it('keeps off walks, bushes and garage doors, and leaves out scraps', () => {
    const [house] = planted, x = house.centre[0] + 4;
    const free = clearOfCircles([{ x, z: 8.6, r: 0.5 }]);
    const bed = planBed(house, free, flat);
    expect(bed.length).toBeLessThan(planBed(house, anywhere, flat).length);
    for (const s of bed) expect(Math.abs(s.x - x) + SLICE / 2).toBeGreaterThan(0.5);
    const garage = { x, z: 8, heading: 0, width: 2.5, bottom: 0, top: 2.5 };
    for (const s of planBed(house, anywhere, flat, [garage])) expect(Math.abs(s.x - x) - SLICE / 2).toBeGreaterThanOrEqual(1.45 - 1e-6);
    expect(planBed(house, () => false, flat)).toEqual([]);
  });

  it('follows the slope of the ground', () => {
    for (const s of planBed(planted[0], anywhere, (x) => x * 0.1)) {
      expect(s.y).toBeCloseTo(s.x * 0.1);
      expect(s.dy).toBeCloseTo(s.dx * 0.1);
    }
  });
});

describe('the flowers', () => {
  function garden() {
    const layer = new HouseTrimLayer(houses, flat, { reach: 60, boards: 9000 });
    const flowers = new HouseFlowers(layer, flat, { plants: 3000, slices: 1500 });
    const paved = new PavedGround({ minX: -20, minZ: -20, maxX: 1300, maxZ: 40 });
    const count = (name: string) => (flowers.group.getObjectByName(name) as THREE.InstancedMesh).count;
    const look = () => { layer.update(new THREE.Vector3(planted[2].centre[0], 2, 20)); flowers.update(); };
    return { layer, flowers, paved, count, look };
  }

  it('are planned a little at a time, and clear the grass from under the beds', () => {
    const { flowers, paved } = garden();
    let frames = 0;
    while (!flowers.planned && frames++ < 1000) flowers.plan(0, anywhere, paved, []);
    expect(frames).toBeGreaterThan(10);
    expect(paved.version).toBe(1);
    const [s] = planBed(planted[0], anywhere, flat);
    expect(paved.covers(s.x, s.z + BED_DEPTH / 2)).toBe(true);
    expect(paved.covers(s.x, s.z + 5)).toBe(false);
  });

  it('grow near the camera, die back in winter and are buried by snow, but the window boxes stay', () => {
    const { flowers, paved, count, look } = garden();
    flowers.plan(1e6, anywhere, paved, []);
    look();
    const summer = count('flower-clumps');
    expect(summer).toBeGreaterThan(0);
    expect(count('flower-beds')).toBeGreaterThan(0);
    flowers.setSeason('winter', false);
    look();
    expect(count('flower-clumps')).toBe(summer);
    const blooms = (flowers.group.getObjectByName('flower-spires') as THREE.InstancedMesh).geometry.getAttribute('aBloom');
    expect(blooms.getX(0)).toBeLessThan(0); // no petals
    flowers.setSeason('winter', true);
    look();
    expect(count('flower-spires')).toBe(0);
    expect(count('flower-clumps')).toBeGreaterThan(0);
    expect(count('flower-clumps')).toBeLessThan(summer);
  });

  it('go when the camera leaves', () => {
    const { layer, flowers, paved, count } = garden();
    flowers.plan(1e6, anywhere, paved, []);
    layer.update(new THREE.Vector3(0, 2, 900));
    flowers.update();
    for (const name of ['flower-clumps', 'flower-spires', 'flower-beds']) expect(count(name)).toBe(0);
  });

  it('are light shapes, with something in bloom from spring to fall', () => {
    for (const shape of [clumpShape(), spireShape(), sliceShape()]) {
      expect(shape.getAttribute('position').count / 3).toBeLessThan(260);
      expect(shape.getAttribute('normal').count).toBe(shape.getAttribute('position').count);
    }
    for (const season of ['spring', 'summer', 'fall'] as const) expect(BLOOMS[season].length).toBeGreaterThan(4);
    expect(BLOOMS.winter).toEqual([]);
  });
});
