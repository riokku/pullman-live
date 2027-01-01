import { describe, expect, it } from 'vitest';
import { KeepUp } from '../src/keepUp';

/** Runs for `seconds` on a device whose frames take `cost(share)` seconds. Gives back every share it went through. */
function run(keepUp: KeepUp, seconds: number, cost: (share: number) => number): number[] {
  const seen = [keepUp.share];
  for (let t = 0; t < seconds;) {
    const real = Math.max(1 / 60, cost(keepUp.share));
    t += real;
    if (keepUp.tick(real)) seen.push(keepUp.share);
  }
  return seen;
}
/** Most of a frame is the town itself, and the rest goes with how many dots there are. */
const device = (town: number, dots: number) => (share: number) => town + dots * share * share;

describe('keeping up', () => {
  it('leaves a quick device alone', () => {
    expect(run(new KeepUp(), 120, () => 1 / 60)).toEqual([1]);
  });

  it('softens only as far as it takes to be smooth', () => {
    expect(run(new KeepUp(), 60, device(0.004, 0.022))).toEqual([1, 0.85]);
    expect(run(new KeepUp(), 60, device(0.008, 0.03)).at(-1)).toBe(0.6);
  });

  it('goes back to sharp, and stays there, if softening makes no difference', () => {
    // A phone saving its battery: 30 pictures a second whatever's in them.
    expect(run(new KeepUp(), 120, () => 1 / 30)).toEqual([1, 0.85, 0.72, 0.6, 1]);
  });

  it('stays soft where that helps a lot, even if it never gets smooth', () => {
    expect(run(new KeepUp(), 120, device(0.02, 0.04)).at(-1)).toBe(0.6);
  });

  it('sharpens again once the slow patch has passed', () => {
    const keepUp = new KeepUp();
    run(keepUp, 20, device(0.008, 0.03));
    expect(keepUp.share).toBe(0.6);
    run(keepUp, 90, () => 1 / 60);
    expect(keepUp.share).toBe(1);
  });

  it('never goes back and forth between soft and sharp', () => {
    // Smooth at 0.85 and with time to spare, but not at 1.
    expect(run(new KeepUp(), 300, device(0.002, 0.021)).length).toBeLessThanOrEqual(4);
  });

  it('shrugs off a hiccup', () => {
    const keepUp = new KeepUp();
    run(keepUp, 10, () => 1 / 60);
    for (const hiccup of [0.4, 0.3]) {
      expect(keepUp.tick(hiccup)).toBe(false);
      expect(run(keepUp, 10, () => 1 / 60)).toEqual([1]);
    }
  });

  it('ignores the tab being away, and the first moments of something new', () => {
    const keepUp = new KeepUp();
    for (let i = 0; i < 20; i++) expect(keepUp.tick(4)).toBe(false);
    keepUp.rest(3);
    for (let t = 0; t < 2.9; t += 0.1) expect(keepUp.tick(0.1)).toBe(false);
  });
});
