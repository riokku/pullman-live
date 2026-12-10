import { describe, expect, it } from 'vitest';
import { headlightStrength, LampFinder, standInLamps, tailGlow } from '../src/drive/headlights';

describe('the car\'s lights', () => {
  it('keeps the headlights off by day and full on at night', () => {
    expect(headlightStrength(0)).toBe(0);
    expect(headlightStrength(0.1)).toBe(0);
    expect(headlightStrength(1)).toBe(1);
  });

  it('brings the headlights up gradually through dusk', () => {
    const early = headlightStrength(0.25), later = headlightStrength(0.4);
    expect(early).toBeGreaterThan(0);
    expect(later).toBeGreaterThan(early);
    expect(later).toBeLessThan(1);
  });

  it('lights the red lamps dimly with the headlights, and brightly when braking, day or night', () => {
    expect(tailGlow(0, false)).toBe(0);
    expect(tailGlow(1, false)).toBeGreaterThan(0);
    expect(tailGlow(1, false)).toBeLessThan(1);
    expect(tailGlow(0, true)).toBe(1);
    expect(tailGlow(1, true)).toBe(1);
  });

  it('puts a stand-in car\'s lamps at its nose and tail, a pair at each end', () => {
    const { front, back } = standInLamps(2.2, 2);
    expect(front.map((l) => l[2])).toEqual([2.2, 2.2]);
    expect(back.map((l) => l[2])).toEqual([-2, -2]);
    expect(front[0][0]).toBe(-front[1][0]);
  });

  it('finds the middle of each lamp on a model, just out from its face', () => {
    const finder = new LampFinder();
    // A tail lamp on each side: corners of two little blocks.
    for (const side of [1, -1]) {
      finder.add('back', side * 0.6, 1.0, -2.7);
      finder.add('back', side * 1.0, 1.3, -2.8);
      finder.add('front', side * 0.5, 0.9, 2.7);
      finder.add('front', side * 0.9, 1.1, 2.8);
    }
    const spots = finder.spots()!;
    expect(spots.back[0][0]).toBeCloseTo(0.8);
    expect(spots.back[0][1]).toBeCloseTo(1.15);
    expect(spots.back[0][2]).toBeLessThan(-2.8);
    expect(spots.back[1][0]).toBeCloseTo(-0.8);
    expect(spots.front[0][2]).toBeGreaterThan(2.8);
  });

  it('gives up on a model without a pair of lamps at each end', () => {
    const finder = new LampFinder();
    finder.add('back', 0.8, 1, -2.7);
    finder.add('back', -0.8, 1, -2.7);
    expect(finder.spots()).toBeNull();
  });
});
