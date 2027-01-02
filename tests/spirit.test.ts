import { describe, expect, it } from 'vitest';
import { CHEERS, Spirit } from '../src/drive/spirit';

const DT = 1 / 30, STILL = { side: 0, along: 0, knock: 0 };
/** Drives for `seconds`; says how many cheers it cost. */
const ride = (fans: Spirit, seconds: number, { speed = 9, side = 0, toGo = 2000, honkEvery = Infinity } = {}) => {
  const before = fans.left;
  for (let t = 0, honk = honkEvery; t < seconds; t += DT, honk -= DT) {
    if (honk <= 0) { fans.honk(); honk = honkEvery; }
    fans.update(DT, { ...STILL, side }, { progress: 0, across: 0, speed, length: toGo });
  }
  return before - fans.left;
};

describe('the fans in the taxi', () => {
  it('go quiet on a dull drive', () => {
    expect(ride(new Spirit(), 5)).toBe(0);
    expect(ride(new Spirit(), 60)).toBeGreaterThanOrEqual(5);
  });

  it('stay lively for speed and for a honk now and then', () => {
    expect(ride(new Spirit(), 60, { speed: 18 })).toBeLessThan(2);
    expect(ride(new Spirit(), 60, { speed: 14, honkEvery: 5.1 })).toBe(0);
    expect(ride(new Spirit(), 60, { honkEvery: 5.1 })).toBeLessThan(ride(new Spirit(), 60));
  });

  it('whoop round a hard corner', () => {
    const fans = new Spirit();
    fans.remark();
    fans.lively = 0.2;
    ride(fans, 2, { side: -7 });
    expect(fans.lively).toBeGreaterThan(0.6);
    expect(fans.remark()).toBeTruthy();
  });

  it('get nothing from leaning on the horn', () => {
    const fans = new Spirit();
    expect([fans.honk(), fans.honk(), fans.honk()]).toEqual([true, false, false]);
  });

  it('lose a cheer for a bump, but only one for each', () => {
    const fans = new Spirit(), at = { progress: 0, across: 0, speed: 9, length: 2000 };
    expect(fans.update(DT, { ...STILL, knock: 0.6 }, at)).toBe(true);
    expect(fans.update(DT, { ...STILL, knock: 0.6 }, at)).toBe(false);
    expect(fans.left).toBe(CHEERS - 1);
  });

  it('do not mind you slowing down at the stadium', () => {
    expect(ride(new Spirit(), 60, { speed: 2, toGo: 50 })).toBe(0);
  });

  it('never go below none', () => {
    const fans = new Spirit();
    ride(fans, 400);
    expect(fans.left).toBe(0);
  });
});
