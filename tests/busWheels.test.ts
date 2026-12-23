import { describe, expect, it } from 'vitest';
import { buildBus, WHEEL } from '../src/transit/busModel';
import { rolled } from '../src/transit/busWheels';

describe('bus wheels', () => {
  it('turn once for every wheel-round of road, forwards or back, whichever way the bus faces', () => {
    const round = 2 * Math.PI * WHEEL;
    // Heading 0 is north (-z), a quarter turn is east (+x).
    expect(rolled(0, 0, -round / 4, 0, WHEEL)).toBeCloseTo(Math.PI / 2, 6);
    expect(rolled(0, round / 4, 0, Math.PI / 2, WHEEL)).toBeCloseTo(Math.PI / 2, 6);
    expect(rolled(0, 0, round / 4, 0, WHEEL)).toBeCloseTo(-Math.PI / 2, 6);
  });

  it("don't turn when the bus slides sideways or is moved across town", () => {
    expect(rolled(1, 0.5, 0, 0, WHEEL)).toBeCloseTo(1, 6);
    expect(rolled(1, 0, -300, 0, WHEEL)).toBe(1);
  });

  it('carry their axles, with every corner of a wheel within its radius of one, and nothing else marked', () => {
    const { rest } = buildBus();
    const axle = rest.getAttribute('axle'), position = rest.getAttribute('position');
    const middles = new Set<string>();
    for (let i = 0; i < axle.count; i++) {
      const away = Math.hypot(position.getY(i) - axle.getX(i), position.getZ(i) - axle.getY(i));
      if (axle.getZ(i) === 0) continue;
      middles.add(axle.getY(i).toFixed(2));
      expect(away).toBeLessThan(WHEEL + 0.001);
      // Out at the sides, where the wheels are.
      expect(Math.abs(position.getX(i))).toBeGreaterThan(0.9);
    }
    expect([...middles].sort()).toEqual(['-2.55', '2.90']);
  });
});
