import { describe, expect, it } from 'vitest';
import { leaveAdvice, leaveFor, tooSoon, walkMinutes } from '../src/transit/catchBus';

describe('leaveFor', () => {
  it('picks the first bus you can walk to, with a minute to spare', () => {
    // A 5-minute walk: the bus in 3 min is too soon, the one in 10 min leaves 4 min to set off.
    expect(leaveFor([180, 600, 1200], 300)).toEqual({ bus: 1, leaveIn: 240 });
  });

  it('says to leave now when it is tight', () => {
    expect(leaveFor([360], 300)).toEqual({ bus: 0, leaveIn: 0 });
    // Due in 6 min, a 6-minute walk (a few seconds over): go now.
    expect(leaveFor([370], 380)).toEqual({ bus: 0, leaveIn: 0 });
  });

  it('gives nothing when every bus comes too soon, or there are none', () => {
    expect(leaveFor([120, 200], 300)).toBeNull();
    expect(leaveFor([], 300)).toBeNull();
  });
});

describe('tooSoon', () => {
  it('marks buses that arrive before you could get there, in whole minutes', () => {
    expect(tooSoon(120, 300)).toBe(true);
    expect(tooSoon(240, 300)).toBe(true);
    expect(tooSoon(370, 380)).toBe(false);
  });
});

describe('leaveAdvice', () => {
  const noon = 12 * 3600;
  it('says when to leave for the first bus you can catch', () => {
    // 5-minute walk: the Blue in 3 min is too soon; the Silver in 10 min means leaving in 4.
    const buses = [{ secondsAway: 180, route: 'Blue' }, { secondsAway: 600, route: 'Silver' }];
    expect(leaveAdvice(buses, 300, noon)).toEqual({ text: 'Leave in 4 min for the Silver, due in 10 min', now: false });
  });

  it('says to leave now when it is tight', () => {
    expect(leaveAdvice([{ secondsAway: 360, route: 'Blue' }], 300, noon)).toEqual({ text: 'Leave now for the Blue, due in 6 min', now: true });
  });

  it('gives a clock time for a bus over an hour away, and nothing past the hour or when none can be caught', () => {
    expect(leaveAdvice([{ secondsAway: 3900, route: 'Wheat' }], 600, noon)?.text).toBe('Leave in 54 min for the Wheat, due at 1:05 pm');
    expect(leaveAdvice([{ secondsAway: 7200, route: 'Wheat' }], 300, noon)).toBeNull();
    expect(leaveAdvice([{ secondsAway: 60, route: 'Blue' }], 300, noon)).toBeNull();
  });
});

describe('walkMinutes', () => {
  it('rounds to whole minutes, never under one', () => {
    expect(walkMinutes(20)).toBe(1);
    expect(walkMinutes(250)).toBe(4);
  });
});
