import { describe, expect, it } from 'vitest';
import { leaveFor, tooSoon } from '../src/transit/catchBus';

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
