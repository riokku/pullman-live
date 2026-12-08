import { describe, expect, it } from 'vitest';
import { friendlyHours, isOpenAt } from '../src/hours';

describe('friendlyHours', () => {
  it.each([
    ['Mo-Su 11:00-21:00', 'Every day 11am–9pm'],
    ['Mo-Sa 09:00-21:00; Su 10:00-18:00', 'Mon–Sat 9am–9pm\nSun 10am–6pm'],
    ['08:00-21:00', 'Every day 8am–9pm'],
    ['Mo-Fr 07:30-17:00; Sa,Su off', 'Mon–Fri 7:30am–5pm\nSat,Sun closed'],
    ['24/7', 'Open 24 hours'],
    ['Tu-Th 16:00-02:00', 'Tue–Thu 4pm–2am'],
  ])('%s', (input, expected) => {
    expect(friendlyHours(input)).toBe(expected);
  });
});

describe('isOpenAt', () => {
  const MON = 1, FRI = 5, SAT = 6, SUN = 0;
  const at = (h: number, m = 0) => h * 60 + m;

  it('reads day ranges and times', () => {
    const hours = 'Mo-Sa 09:00-21:00; Su 10:00-18:00';
    expect(isOpenAt(hours, MON, at(9))).toBe(true);
    expect(isOpenAt(hours, MON, at(8, 59))).toBe(false);
    expect(isOpenAt(hours, MON, at(21))).toBe(false);
    expect(isOpenAt(hours, SUN, at(9, 30))).toBe(false);
    expect(isOpenAt(hours, SUN, at(17))).toBe(true);
  });

  it('handles late nights that run past midnight', () => {
    const hours = 'Mo-Sa 16:00-02:00';
    expect(isOpenAt(hours, FRI, at(23))).toBe(true);
    expect(isOpenAt(hours, SAT, at(1, 30))).toBe(true);
    expect(isOpenAt(hours, MON, at(1, 30))).toBe(false); // Sunday night it's closed
  });

  it('handles rules split by commas, every-day times and 24/7', () => {
    expect(isOpenAt('Tu-Fr 07:00-18:00, Sa 09:00-18:00, Su 09:00-16:00', SAT, at(8))).toBe(false);
    expect(isOpenAt('Tu-Fr 07:00-18:00, Sa 09:00-18:00, Su 09:00-16:00', MON, at(12))).toBe(false);
    expect(isOpenAt('08:00-21:00', SUN, at(12))).toBe(true);
    expect(isOpenAt('24/7', SAT, at(3))).toBe(true);
    expect(isOpenAt('Mo-Fr 08:00-12:00,13:00-17:00', MON, at(12, 30))).toBe(false);
  });

  it("says it doesn't know for hours it can't read", () => {
    expect(isOpenAt('sunrise-sunset', MON, at(12))).toBeUndefined();
  });
});
