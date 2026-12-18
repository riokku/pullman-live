import { describe, expect, it } from 'vitest';
import { DriftPops, exhaustRate, SpeedStreaks, streakStrength, STREAKS, tailpipe } from '../src/drive/exhaust';

describe('exhaust puffs, backfires and wind streaks', () => {
  it('puffs hard pulling away, less once the car gets going, and a trickle ticking over', () => {
    const launch = exhaustRate(1, 0.6, 25);
    expect(launch).toBeGreaterThan(8);
    expect(exhaustRate(1, 12, 25)).toBeLessThan(launch / 2);
    expect(exhaustRate(1, 20, 25)).toBe(0);
    expect(exhaustRate(0, 10, 25)).toBe(0);
    expect(exhaustRate(0, 0, 25)).toBeGreaterThan(0);
    expect(exhaustRate(0, 0, 25)).toBeLessThan(3);
    expect(exhaustRate(1, 0.6, 11, true)).toBeGreaterThan(exhaustRate(1, 0.6, 11));
  });

  it('puffs from under the back bumper, or out of the top of the tractor\'s stack', () => {
    const [x, y, z] = tailpipe('taxi', 2.6);
    expect(z).toBeLessThan(-2.3);
    expect(y).toBeLessThan(0.5);
    expect(x).toBeLessThan(0);
    expect(tailpipe('tractor', 1.6)[1]).toBeGreaterThan(2);
    expect(tailpipe('tractor', 1.6)[2]).toBeGreaterThan(0);
  });

  it('pops now and then through a big held drift, and twice coming out of it', () => {
    const pops = new DriftPops();
    let during = 0;
    for (let t = 0; t < 3; t += 1 / 60) during += pops.update(0.6, 15, 1 / 60);
    expect(during).toBeGreaterThanOrEqual(2);
    expect(during).toBeLessThanOrEqual(4);
    // Easing out through a middling slide doesn't pop yet; straightening up does, twice, once.
    expect(pops.update(0.3, 15, 1 / 60)).toBe(0);
    expect(pops.update(0.05, 15, 1 / 60)).toBe(2);
    expect(pops.update(0.05, 15, 1 / 60)).toBe(0);
  });

  it('never pops for a short flick or a slow slide', () => {
    const pops = new DriftPops();
    let total = 0;
    for (let t = 0; t < 0.3; t += 1 / 60) total += pops.update(0.6, 15, 1 / 60);
    total += pops.update(0, 15, 1 / 60);
    for (let t = 0; t < 3; t += 1 / 60) total += pops.update(0.6, 5, 1 / 60);
    total += pops.update(0, 5, 1 / 60);
    expect(total).toBe(0);
  });

  it('shows the wind streaks only near top speed, going forwards', () => {
    expect(streakStrength(15, 25)).toBe(0);
    expect(streakStrength(-25, 25)).toBe(0);
    expect(streakStrength(21, 25)).toBeGreaterThan(0);
    expect(streakStrength(25, 25)).toBe(1);
  });

  it('keeps the streaks clear of the car and hides them when slow', () => {
    const streaks = new SpeedStreaks();
    streaks.update(0, 0, 0, 0, 10, 25, 1 / 60);
    expect(streaks.mesh.visible).toBe(false);
    for (let f = 0; f < 120; f++) streaks.update(0, 0, 0, 0, 25, 25, 1 / 60);
    expect(streaks.mesh.visible).toBe(true);
    const m = streaks.mesh.instanceMatrix.array;
    for (let i = 0; i < STREAKS; i++) {
      const x = m[i * 16 + 12], y = m[i * 16 + 13];
      expect(Math.abs(x) > 1.3 || y > 2.1).toBe(true);
    }
  });
});
