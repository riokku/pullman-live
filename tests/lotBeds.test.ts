import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapArea, MapData, MapRoad } from '../src/data';
import { bedBushes, bedRing, buildLotBeds, onLotBed, planLotBeds } from '../src/lotBeds';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];
const lot = (p: number[], more: Partial<MapArea> = {}): MapArea => ({ k: 'parking', p, ...more }) as MapArea;
const aisle = (p: number[]): MapRoad => ({ k: 'service', w: 6, p, a: 1 }) as MapRoad;
const map = (areas: MapArea[], buildings: number[][] = []) => ({ roads: [aisle([0, 12, 60, 12])], areas, buildings: buildings.map((p) => ({ p })) }) as unknown as Pick<MapData, 'roads' | 'areas' | 'buildings'>;
// A 60 m × 24 m lot with one aisle down its middle, running east.
const plain = map([lot(rectangle(0, 0, 60, 24))]);

describe('planting beds in the parking lots', () => {
  it('put a tree in the spaces in a bed about a space long, square to the aisle', () => {
    const [bed, ...rest] = planLotBeds(plain, [{ x: 30, z: 5 }]);
    expect(rest).toHaveLength(0);
    expect(bed).toMatchObject({ x: 30, z: 5, long: 1.95 });
    expect(Math.abs(bed.az)).toBeCloseTo(1);
    // Every corner is in the lot and clear of the aisle, whose edge is at z 9.
    for (const [x, z] of bedRing(bed)) {
      expect(x).toBeGreaterThan(0);
      expect(z).toBeGreaterThan(0);
      expect(z).toBeLessThan(9 - 0.39);
    }
  });

  it('are smaller where there is less room, and left out where there is none', () => {
    expect(planLotBeds(plain, [{ x: 30, z: 7.3 }])[0].long).toBeLessThan(1.3);
    expect(planLotBeds(plain, [{ x: 30, z: 11 }, { x: 30, z: 0.3 }, { x: 80, z: 5 }])).toHaveLength(0);
    expect(planLotBeds(map([lot(rectangle(0, 0, 60, 24))], [rectangle(25, 0, 35, 8)]), [{ x: 30, z: 5 }])).toHaveLength(0);
  });

  it('never overlap: trees close together share one, or go without', () => {
    const trees = Array.from({ length: 40 }, (_, i) => ({ x: 5 + i * 1.2, z: 4 + (i % 3) }));
    const beds = planLotBeds(plain, trees);
    expect(beds.length).toBeGreaterThan(5);
    for (const a of beds) for (const b of beds) if (a !== b) for (const [x, z] of bedRing(a)) expect(onLotBed(b, x, z)).toBe(false);
  });

  it('are left out of gravel lots and lots traced by hand', () => {
    expect(planLotBeds(map([lot(rectangle(0, 0, 60, 24), { m: 'g' })]), [{ x: 30, z: 5 }])).toHaveLength(0);
    expect(planLotBeds(map([lot(rectangle(0, 0, 60, 24), { t: 1 })]), [{ x: 30, z: 5 }])).toHaveLength(0);
  });

  it('have their soil facing up, just under the curb, and their bushes inside', () => {
    const beds = planLotBeds(plain, [{ x: 30, z: 5 }]);
    const group = buildLotBeds(beds, () => 10);
    const soil = group.getObjectByName('lot-bed-soil') as THREE.Mesh, curbs = group.getObjectByName('lot-bed-curbs') as THREE.Mesh;
    const up = soil.geometry.getAttribute('normal');
    for (let i = 0; i < up.count; i++) expect(up.getY(i)).toBeCloseTo(1);
    curbs.geometry.computeBoundingBox();
    expect(curbs.geometry.boundingBox!.max.y).toBeCloseTo(10.18);
    const bushes = bedBushes(beds, () => 10);
    expect(bushes).toHaveLength(2);
    for (const b of bushes) expect(onLotBed(beds[0], b.x, b.z, -0.4)).toBe(true);
  });
});
