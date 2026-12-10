import { describe, expect, it } from 'vitest';
import { Busyness, crowdShare, drawsOf, pickWeighted } from '../src/busyness';

describe('drawsOf', () => {
  it('counts places, busy kinds of building and car parks, but not houses', () => {
    const square = (x: number, z: number) => [x - 5, z - 5, x + 5, z - 5, x + 5, z + 5, x - 5, z + 5];
    const draws = drawsOf({
      places: [{ x: 1, z: 2 }] as never,
      buildings: [{ k: 'retail', p: square(100, 0) }, { k: 'house', p: square(0, 100) }] as never,
      areas: [{ k: 'parking', p: square(-50, -50) }, { k: 'park', p: square(50, 50) }] as never,
    });
    expect(draws).toEqual([
      { x: 1, z: 2, pull: 1 },
      { x: 100, z: 0, pull: 0.6 },
      { x: -50, z: -50, pull: 0.3 },
    ]);
  });
});

describe('Busyness', () => {
  const town = new Busyness([
    ...Array.from({ length: 10 }, (_, i) => ({ x: i * 10, z: 0, pull: 1 })),
    { x: 1000, z: 1000, pull: 0.3 },
  ]);

  it('is busy among the shops and quiet far from anything', () => {
    expect(town.at(45, 0)).toBeGreaterThan(0.6);
    expect(town.at(1000, 1000)).toBeLessThan(0.1);
    expect(town.at(-3000, 500)).toBe(0);
  });

  it('fades with distance', () => {
    expect(town.at(45, 50)).toBeLessThan(town.at(45, 0));
    expect(town.at(45, 150)).toBeLessThan(town.at(45, 50));
    expect(town.at(45, 250)).toBe(0);
  });

  it('never goes past 1', () => {
    const packed = new Busyness(Array.from({ length: 500 }, () => ({ x: 0, z: 0, pull: 1 })));
    expect(packed.at(0, 0)).toBeLessThanOrEqual(1);
  });
});

describe('crowdShare', () => {
  it('keeps some traffic in quiet areas and all of it in busy ones', () => {
    expect(crowdShare(0)).toBeCloseTo(0.35);
    expect(crowdShare(0.2)).toBeGreaterThan(0.35);
    expect(crowdShare(0.2)).toBeLessThan(1);
    expect(crowdShare(0.4)).toBe(1);
    expect(crowdShare(0.9)).toBe(1);
  });
});

describe('pickWeighted', () => {
  it('picks in proportion to the weights', () => {
    expect(pickWeighted([1, 3], 0.2)).toBe(0);
    expect(pickWeighted([1, 3], 0.3)).toBe(1);
    expect(pickWeighted([0, 0, 5], 0)).toBe(2);
    expect(pickWeighted([1, 1], 0.9999)).toBe(1);
  });

  it('picks evenly when every weight is zero, and nothing from an empty list', () => {
    expect(pickWeighted([0, 0], 0.7)).toBe(1);
    expect(pickWeighted([], 0.5)).toBe(-1);
  });
});
