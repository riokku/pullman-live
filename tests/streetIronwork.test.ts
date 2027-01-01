import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { ironworkSpots, StreetIronwork } from '../src/streetIronwork';

const street: MapRoad = { k: 'minor', w: 8, p: [0, 0, 600, 0] } as MapRoad;
const slope = (x: number, z: number) => (Math.abs(z) <= 4 && x >= 0 && x <= 600 ? x * 0.1 : null);
const spots = ironworkSpots([street], slope);
const of = (kind: string) => spots.filter((s) => s.kind === kind);

describe("what's set into the streets", () => {
  it('has all three kinds, clear of the ends of the street', () => {
    for (const kind of ['manhole', 'drain', 'patch']) expect(of(kind).length, kind).toBeGreaterThan(3);
    for (const { x } of spots) { expect(x).toBeGreaterThan(12); expect(x).toBeLessThan(588); }
  });

  it('puts drains against both curbs and manholes in the lanes', () => {
    expect(new Set(of('drain').map((d) => Math.sign(d.z))).size).toBe(2);
    for (const { z } of of('drain')) { expect(Math.abs(z)).toBeGreaterThan(3.4); expect(Math.abs(z)).toBeLessThan(3.8); }
    for (const { z } of of('manhole')) { expect(Math.abs(z)).toBeGreaterThan(1); expect(Math.abs(z)).toBeLessThan(2.5); }
  });

  it('lies on the street, tilted with it', () => {
    for (const { x, y, up } of spots) {
      expect(y).toBeCloseTo(x * 0.1);
      expect(up.y).toBeGreaterThan(0.99);
      expect(up.x / up.y).toBeCloseTo(-0.1);
    }
  });

  it('leaves out bridges, lanes and paths, and sharp creases', () => {
    expect(ironworkSpots([{ ...street, b: 1 }, { ...street, k: 'service' }, { ...street, k: 'path' }], slope)).toEqual([]);
    expect(ironworkSpots([street], (x) => x * x * 0.5)).toEqual([]);
  });

  it('is covered by snow', () => {
    const ironwork = new StreetIronwork(spots, false), corners = () => ironwork.kinds.map(({ mesh }) => mesh.geometry.getAttribute('position').count);
    expect(corners().every((n) => n > 6)).toBe(true);
    ironwork.setSeason(true);
    expect(corners()).toEqual([3, 3, 3]);
  });
});
