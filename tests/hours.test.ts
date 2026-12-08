import { describe, expect, it } from 'vitest';
import { friendlyHours } from '../src/hours';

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
