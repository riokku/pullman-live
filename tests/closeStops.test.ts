import { describe, expect, it } from 'vitest';
import { closeStops } from '../src/transit/closeStops';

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
