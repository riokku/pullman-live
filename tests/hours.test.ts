import { describe, expect, it } from 'vitest';
import { friendlyHours, isOpenAt, openingLine } from '../src/hours';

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

describe('openingLine', () => {
  const at = (h: number, m = 0) => h * 60 + m;
  it('says when an open place closes', () => {
    expect(openingLine('Mo-Sa 09:00-21:00; Su 10:00-18:00', 1, at(12))).toEqual({ open: true, text: 'Open now · closes 9 pm' });
    expect(openingLine('Mo-Sa 16:00-02:00', 5, at(23))?.text).toBe('Open now · closes 2 am');
    expect(openingLine('Mo-Sa 16:00-02:00', 6, at(0, 30))?.text).toBe('Open now · closes 2 am');
  });
  it('says when a closed place opens next', () => {
    expect(openingLine('Mo-Sa 09:00-21:00; Su 10:00-18:00', 1, at(7, 30))?.text).toBe('Closed · opens 9 am');
    expect(openingLine('Mo-Sa 09:00-21:00; Su 10:00-18:00', 6, at(22))?.text).toBe('Closed · opens tomorrow 10 am');
    expect(openingLine('Tu-Fr 07:00-18:00', 5, at(19))?.text).toBe('Closed · opens Tuesday 7 am');
    expect(openingLine('Mo-Fr 08:00-12:30', 1, at(13))?.text).toBe('Closed · opens tomorrow 8 am');
  });
  it('warns in the last hour before closing', () => {
    expect(openingLine('Mo-Sa 09:00-21:00', 1, at(20, 35))).toEqual({ open: true, soon: true, text: 'Closing soon · closes 9 pm (in 25 min)' });
    expect(openingLine('Mo-Sa 09:00-21:00', 1, at(20))?.text).toBe('Closing soon · closes 9 pm (in 60 min)');
    expect(openingLine('Mo-Sa 09:00-21:00', 1, at(19, 59))?.soon).toBeUndefined();
    // Past midnight, closing at 2 am.
    expect(openingLine('Mo-Sa 16:00-02:00', 6, at(1, 30))?.text).toBe('Closing soon · closes 2 am (in 30 min)');
  });
  it('says when a closed place opens within the hour', () => {
    expect(openingLine('Mo-Sa 09:00-21:00', 1, at(8, 40))).toEqual({ open: false, soon: true, text: 'Opening soon · opens 9 am (in 20 min)' });
    expect(openingLine('Mo-Su 00:30-02:00', 1, at(23, 50))?.text).toBe('Opening soon · opens 12:30 am (in 40 min)');
    expect(openingLine('Mo-Sa 09:00-21:00', 1, at(7, 59))?.soon).toBeUndefined();
  });
  it('never warns about places that are always open', () => {
    expect(openingLine('24/7', 3, at(23, 50))?.text).toBe('Open now · 24 hours');
    expect(openingLine('Mo-Su 00:00-24:00', 3, at(23, 50))?.soon).toBeUndefined();
  });
  it('handles all-day places and missing hours', () => {
    expect(openingLine('24/7', 3, at(3))?.text).toBe('Open now · 24 hours');
    expect(openingLine(undefined, 3, at(3))).toBeUndefined();
  });
});
