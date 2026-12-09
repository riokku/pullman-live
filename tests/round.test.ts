import { describe, expect, it } from 'vitest';
import { clockWords, LOW_TIME, parTime, payFor, Round, START_TIME } from '../src/drive/round';
import type { Spot } from '../src/drive/passengers';

const home: Spot = { name: 'Home', x: 0, z: 0 };
const near: Spot = { name: 'Near', x: 400, z: 0 };
const far: Spot = { name: 'Far', x: 1500, z: 0 };

describe('drive clock and fares', () => {
  it("doesn't start the clock until the first passenger is in", () => {
    const round = new Round();
    round.tick(30);
    expect(round.timeLeft).toBe(START_TIME);
    round.pickedUp();
    round.tick(30);
    expect(round.timeLeft).toBe(START_TIME - 30);
  });

  it('pays more for longer trips and gives more time for them', () => {
    const short = payFor(home, near, parTime(home, near));
    const long = payFor(home, far, parTime(home, far));
    expect(long.fare).toBeGreaterThan(short.fare);
    expect(long.bonus).toBeGreaterThan(short.bonus);
  });

  it('tips for a quick trip and not for a slow one', () => {
    const par = parTime(home, far);
    const slow = payFor(home, far, par * 1.5);
    const steady = payFor(home, far, par);
    const quick = payFor(home, far, par * 0.75);
    const flying = payFor(home, far, par * 0.3);
    expect(slow.tip).toBe(0);
    expect(steady.tip).toBe(0);
    expect(quick.tip).toBeGreaterThan(0);
    expect(quick.tip).toBeLessThan(quick.fare);
    expect(flying.tip).toBe(flying.fare); // the tip never beats the fare
  });

  it('adds time and money on each drop-off', () => {
    const round = new Round();
    round.pickedUp();
    round.tick(40);
    const pay = round.droppedOff(home, far)!;
    expect(round.earned).toBe(pay.fare + pay.tip);
    expect(round.timeLeft).toBe(START_TIME - 40 + pay.bonus);
    expect(round.delivered).toBe(1);
  });

  it('ends when time runs out, once, and pays nothing after', () => {
    const round = new Round();
    round.pickedUp();
    expect(round.tick(START_TIME - 1)).toBe(false);
    expect(round.tick(5)).toBe(true);
    expect(round.timeLeft).toBe(0);
    expect(round.over).toBe(true);
    expect(round.tick(1)).toBe(false);
    expect(round.droppedOff(home, near)).toBeNull();
    expect(round.earned).toBe(0);
  });

  it('shows the clock as minutes and seconds', () => {
    expect(clockWords(START_TIME)).toBe('2:00');
    expect(clockWords(65)).toBe('1:05');
    expect(clockWords(0.2)).toBe('0:01');
    expect(clockWords(0)).toBe('0:00');
    expect(LOW_TIME).toBeLessThan(START_TIME);
  });
});

describe('passengers in a hurry', () => {
  it('pays a rush bonus when you get them there in time', () => {
    const round = new Round();
    round.timeLeft = 1000; // plenty, so the round doesn't end first
    round.pickedUp(home, far, true);
    const limit = round.hurryLeft!;
    expect(limit).toBeCloseTo(parTime(home, far) * 0.8, 0);
    round.tick(limit - 5);
    expect(round.hurryLeft).toBeCloseTo(5, 5);
    const pay = round.droppedOff(home, far)!;
    expect(pay.rush).toBe(pay.fare);
    expect(round.earned).toBe(pay.fare + pay.tip + pay.rush);
  });

  it('just pays the fare when you are too late, with no penalty', () => {
    const round = new Round();
    round.timeLeft = 1000;
    round.pickedUp(home, far, true);
    round.tick(round.hurryLeft! + 1);
    expect(round.hurryLeft).toBe(0);
    const pay = round.droppedOff(home, far)!;
    expect(pay.rush).toBe(0);
    expect(pay.fare).toBeGreaterThan(0);
  });

  it('has no rush for passengers who are not in a hurry', () => {
    const round = new Round();
    round.pickedUp(home, far);
    expect(round.hurryLeft).toBeNull();
    round.tick(5);
    expect(round.droppedOff(home, far)!.rush).toBe(0);
  });
});
