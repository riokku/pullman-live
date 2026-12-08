import { describe, expect, it } from 'vitest';
import { closeStops, stopsNear } from '../src/transit/closeStops';

describe('closeStops', () => {
  const stops = [
    { x: 0, z: 0 }, // the stop itself
    { x: 30, z: 40 }, // across the street, 50 m
    { x: 0, z: 20 }, // 20 m
    { x: 300, z: 0 }, // too far
    { x: 0, z: 0 }, // same spot, a different stop
  ];

  it('lists other stops nearby, nearest first, but not the stop itself', () => {
    expect(closeStops(stops, 0)).toEqual([
      { index: 4, metres: 0 },
      { index: 2, metres: 20 },
      { index: 1, metres: 50 },
    ]);
  });

  it('keeps to the distance and the count asked for', () => {
    expect(closeStops(stops, 0, 30, 5).map((s) => s.index)).toEqual([4, 2]);
    expect(closeStops(stops, 0, 100, 1)).toEqual([{ index: 4, metres: 0 }]);
    expect(closeStops(stops, 3)).toEqual([]);
  });
});

describe('stopsNear', () => {
  const stops = [
    { x: 0, z: 0 },
    { x: 100, z: 0 },
    { x: 0, z: 250 },
    { x: 400, z: 0 },
  ];

  it('lists the stops within a short walk of a spot, nearest first', () => {
    expect(stopsNear(stops, 90, 0)).toEqual([
      { index: 1, metres: 10 },
      { index: 0, metres: 90 },
      { index: 2, metres: Math.hypot(90, 250) },
    ]);
  });

  it('keeps to the distance and the count asked for', () => {
    expect(stopsNear(stops, 90, 0, 100).map((s) => s.index)).toEqual([1, 0]);
    expect(stopsNear(stops, 90, 0, 300, 1).map((s) => s.index)).toEqual([1]);
    expect(stopsNear(stops, 2000, 0)).toEqual([]);
  });
});
