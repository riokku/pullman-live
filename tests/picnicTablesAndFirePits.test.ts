import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { firePitShape, firePitsOf, picnicCircles, SMALL_PIT, TABLE_LENGTH, tableShape, tableSpots } from '../src/picnicTablesAndFirePits';

const path = (p: number[]) => ({ k: 'path', w: 2, p }) as MapData['roads'][number];

describe('picnic tables', () => {
  it('lines a table up with the nearest path', () => {
    const [t] = tableSpots({ roads: [path([0, 5, 10, 15])], buildings: [], picnicTables: [{ x: 0, z: 0 }] });
    // The path runs south-east (x and z both growing): the table's length, (cos h, -sin h), runs the same way.
    expect(Math.cos(t.heading)).toBeCloseTo(Math.SQRT1_2, 5);
    expect(-Math.sin(t.heading)).toBeCloseTo(Math.SQRT1_2, 5);
  });

  it('keeps tables out of buildings, and notes metal ones', () => {
    const building = { p: [-3, -3, 3, -3, 3, 3, -3, 3, -3, -3], h: 5 } as MapData['buildings'][number];
    const street = { k: 'minor', w: 8, p: [-50, 30, 50, 30] } as MapData['roads'][number];
    const [t] = tableSpots({ roads: [street], buildings: [building], picnicTables: [{ x: 0, z: 0, m: 'm' }] });
    expect(Math.max(Math.abs(t.x), Math.abs(t.z))).toBeGreaterThanOrEqual(3);
    expect(t.metal).toBe(true);
  });

  it('builds a table about as long and as tall as a real one', () => {
    const shape = tableShape(false);
    shape.computeBoundingBox();
    expect(shape.boundingBox!.max.x - shape.boundingBox!.min.x).toBeCloseTo(TABLE_LENGTH, 1);
    expect(shape.boundingBox!.max.y).toBeGreaterThan(0.7);
    expect(shape.boundingBox!.max.y).toBeLessThan(0.8);
  });
});

describe('fire pits', () => {
  it('rings a mapped fire pit along its outline, and a point with a small circle', () => {
    const square = [0, 0, 3, 0, 3, 3, 0, 3, 0, 0];
    const [mapped, point] = firePitsOf({ firePits: [{ x: 1.5, z: 1.5, p: square }, { x: 10, z: 10 }] });
    expect(mapped.ring).toHaveLength(4);
    expect(mapped.x).toBeCloseTo(1.5);
    for (const [x, z] of point.ring) expect(Math.hypot(x - 10, z - 10)).toBeCloseTo(SMALL_PIT / 2);
  });

  it('gives the car something to bump: two circles per table and one per pit', () => {
    const pits = firePitsOf({ firePits: [{ x: 0, z: 0 }] });
    const circles = picnicCircles([{ x: 5, z: 5, heading: 0, metal: false }], pits);
    expect(circles).toHaveLength(3);
    expect(circles[2].r).toBeGreaterThan(SMALL_PIT / 2);
  });

  it('lays the ash just over sloping ground, never under it', () => {
    const slope = (x: number) => x * 0.2;
    const [pit] = firePitsOf({ firePits: [{ x: 0, z: 0 }] });
    const shape = firePitShape(pit, slope, 1);
    const p = shape.getAttribute('position');
    // The first triangles are the ash: every corner sits above the ground beneath it.
    for (let i = 0; i < pit.ring.length * 3; i++) expect(p.getY(i)).toBeGreaterThan(slope(p.getX(i)));
  });
});
