import { describe, expect, it } from 'vitest';
import { DRIFT_EVERY, driftLasts, driftOffset, driftTurn, newDrift, startsDrift, type Drift } from '../src/drive/wander';

const at = (d: Drift, age: number) => driftOffset({ ...d, age });

describe('traffic drivers wandering in their lane', () => {
  it('drift towards the middle of the road more often than towards the kerb, and further', () => {
    const middle = newDrift(0.1, 1, 0.5), kerb = newDrift(0.9, 1, 0.5);
    expect(middle.size).toBeLessThan(0);
    expect(kerb.size).toBeGreaterThan(0);
    expect(-middle.size).toBeGreaterThan(kerb.size);
    // Towards the middle, its side crosses the centre line by a few tens of centimetres at most.
    expect(-middle.size).toBeLessThanOrEqual(1.6);
  });

  it('drift out slowly, hold a moment, then steer back past the middle and settle', () => {
    const d = newDrift(0.1, 0.5, 0.5);
    expect(at(d, 0)).toBe(0);
    expect(Math.abs(at(d, d.out / 2))).toBeLessThan(Math.abs(d.size));
    expect(at(d, d.out)).toBeCloseTo(d.size);
    expect(at(d, d.out + d.hold)).toBeCloseTo(d.size);
    // Past the lane's middle, the other way, a little.
    const past = at(d, d.out + d.hold + d.back);
    expect(Math.sign(past)).toBe(-Math.sign(d.size));
    expect(Math.abs(past)).toBeLessThan(Math.abs(d.size) * 0.25);
    expect(at(d, driftLasts(d))).toBe(0);
    expect(at(d, driftLasts(d) + 5)).toBe(0);
  });

  it('move smoothly, coming back quicker than they went out', () => {
    const d = newDrift(0.2, 1, 0);
    let fastestOut = 0, fastestBack = 0;
    for (let t = 0; t < driftLasts(d); t += 0.01) {
      const step = Math.abs(at(d, t + 0.01) - at(d, t)) / 0.01;
      expect(step).toBeLessThan(4);
      if (t < d.out) fastestOut = Math.max(fastestOut, step);
      else if (t > d.out + d.hold && t < d.out + d.hold + d.back) fastestBack = Math.max(fastestBack, step);
    }
    expect(fastestBack).toBeGreaterThan(fastestOut);
  });

  it('turn gently towards where they drift', () => {
    // Drifting right (towards the kerb) turns it right: its heading goes down.
    expect(driftTurn(1, 10)).toBeLessThan(0);
    expect(driftTurn(-1, 10)).toBeGreaterThan(0);
    expect(Math.abs(driftTurn(2.5, 10))).toBeLessThan(0.25);
    // Barely moving, it doesn't swing round.
    expect(Math.abs(driftTurn(0.5, 0))).toBeLessThan(0.5);
  });

  it('start now and then', () => {
    let starts = 0;
    for (let k = 0; k < 100000; k++) if (startsDrift(1 / 60, (k + 0.5) / 100000)) starts++;
    // About once every DRIFT_EVERY seconds: in 100,000 frames at 60 a second, about 1667 s.
    expect(starts / 100000).toBeCloseTo(1 / 60 / DRIFT_EVERY, 5);
  });
});
