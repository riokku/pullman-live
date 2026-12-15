import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { stopSignShape, stopSignSpots } from '../src/stopSigns';

const road = (n: string, p: number[], w: number, k: MapRoad['k'] = 'minor'): MapRoad => ({ k, w, p, n }) as MapRoad;
/** A T junction: Oak Street runs north (−z) into Main Street, which runs east–west along z = 0. */
const junction = (stops: number[], buildings: MapData['buildings'] = []) => ({
  roads: [road('East Main Street', [-100, 0, 100, 0], 10, 'major'), road('Northeast Oak Street', [0, 60, 0, 0], 8)],
  buildings,
  stops,
});

describe('stopSignSpots', () => {
  it('stands the sign at the right of the way into the junction, just short of the stop line, facing the traffic', () => {
    const [sign] = stopSignSpots(junction([0, 8]));
    // Heading north into Main Street, the right is east: just past Oak Street's edge (4 m from its middle).
    expect(sign.x).toBeGreaterThan(4.3);
    expect(sign.x).toBeLessThan(5.5);
    // South of the stop line (8 m from the junction), clear of Main Street.
    expect(sign.z).toBeGreaterThan(8);
    expect(sign.z).toBeLessThan(10);
    // Its face (+z turned by heading) looks south, at the traffic coming up Oak Street.
    expect(Math.cos(sign.heading)).toBeCloseTo(1);
    expect(Math.sin(sign.heading)).toBeCloseTo(0);
  });

  it("names the street it's on and the street it meets, the way signs write them", () => {
    const [sign] = stopSignSpots(junction([0, 8]));
    expect(sign.street).toBe('NE Oak St');
    expect(sign.cross).toBe('E Main St');
    // Each blade runs along its own street.
    expect(Math.abs(sign.streetDir[1])).toBeCloseTo(1);
    expect(Math.abs(sign.crossDir[0])).toBeCloseTo(1);
  });

  it('leaves out a sign that would stand inside a building', () => {
    const building = { p: [3, 5, 20, 5, 20, 20, 3, 20] } as MapData['buildings'][number];
    expect(stopSignSpots(junction([0, 8], [building]))).toEqual([]);
  });

  it('places nothing when no stop signs are mapped', () => {
    expect(stopSignSpots(junction([]))).toEqual([]);
  });
});

describe('stopSignShape', () => {
  it('is a post about 3 m tall with the sign at about 2 m', () => {
    const shape = stopSignShape();
    shape.computeBoundingBox();
    const box = shape.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 1);
    expect(box.max.y).toBeGreaterThan(2.9);
    expect(box.max.y).toBeLessThan(3.3);
    // The octagon is about 0.8 m across.
    expect(box.max.x - box.min.x).toBeGreaterThan(0.75);
    expect(box.max.x - box.min.x).toBeLessThan(0.95);
  });
});
