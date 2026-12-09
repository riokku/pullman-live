import { describe, expect, it } from 'vitest';
import { SLOW_ENOUGH, Shift, WAITING, type Spot } from '../src/drive/passengers';
import { seededRandom } from '../src/random';

// Places every 100 m along a long street.
const spots: Spot[] = Array.from({ length: 40 }, (_, i) => ({ name: `Place ${i}`, x: i * 100, z: 0 }));

describe('passengers', () => {
  it('has a few people waiting around the car, not right on top of it', () => {
    const shift = new Shift(spots, seededRandom(1));
    shift.fill(0, 0);
    expect(shift.waiting).toHaveLength(WAITING);
    expect(new Set(shift.waiting).size).toBe(WAITING);
    for (const s of shift.waiting) expect(s.x).toBeGreaterThanOrEqual(120);
  });

  it('picks someone up when you pull up next to them, and gives them somewhere real to go', () => {
    const shift = new Shift(spots, seededRandom(2));
    shift.fill(0, 0);
    const who = shift.waiting[0];
    expect(shift.update(who.x + 3, 2, SLOW_ENOUGH + 5)).toBeNull(); // flying past doesn't count
    const event = shift.update(who.x + 3, 2, 2);
    expect(event?.kind).toBe('picked-up');
    if (event?.kind !== 'picked-up') return;
    expect(event.from).toBe(who);
    expect(event.to.name).not.toBe(who.name);
    expect(Math.abs(event.to.x - who.x)).toBeGreaterThanOrEqual(350);
    expect(shift.waiting).toHaveLength(0); // one at a time
    expect(shift.target(0, 0)).toBe(event.to);
  });

  it('drops them off at the right place, then more people are waiting', () => {
    const shift = new Shift(spots, seededRandom(3));
    shift.fill(0, 0);
    const who = shift.waiting[0];
    const ride = shift.update(who.x, 0, 0);
    if (ride?.kind !== 'picked-up') throw new Error('expected a pick-up');
    expect(shift.update(who.x, 0, 0)).toBeNull(); // still at the pick-up: not there yet
    const done = shift.update(ride.to.x, 4, 1);
    expect(done).toEqual({ kind: 'dropped-off', from: who, at: ride.to, delivered: 1, hurry: ride.hurry });
    expect(shift.riding).toBeNull();
    expect(shift.waiting).toHaveLength(WAITING);
  });

  it('heads for the nearest waiting passenger when nobody is riding', () => {
    const shift = new Shift(spots, seededRandom(4));
    shift.waiting = [spots[9], spots[3], spots[6]];
    expect(shift.target(0, 0)).toBe(spots[3]);
  });
});

describe('passengers in a hurry', () => {
  it('has some passengers in a hurry, and says so when they get in and out', () => {
    let hurried = 0, total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const shift = new Shift(spots, seededRandom(seed));
      shift.fill(0, 0);
      total += shift.waiting.length;
      hurried += shift.waiting.filter((s) => shift.hurried.has(s)).length;
      const who = shift.waiting[0];
      const ride = shift.update(who.x, 0, 0);
      if (ride?.kind !== 'picked-up') throw new Error('expected a pick-up');
      expect(ride.hurry).toBe(shift.riding!.hurry);
      expect(shift.hurried.size).toBe(0); // the others have gone
      const done = shift.update(ride.to.x, 0, 0);
      expect(done?.kind === 'dropped-off' && done.hurry).toBe(ride.hurry);
    }
    // About a quarter of them.
    expect(hurried / total).toBeGreaterThan(0.1);
    expect(hurried / total).toBeLessThan(0.45);
  });
});
