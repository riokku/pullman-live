import { describe, expect, it } from 'vitest';
import { headlightStrength, tailGlow } from '../src/drive/headlights';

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
});
