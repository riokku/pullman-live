import { describe, expect, it } from 'vitest';
import { beingWashed, bushesOffCarWash, CAR_WASH, FILTHY, Grime, inWash, washSpot, washWalls } from '../src/drive/grime';
import { DRY, surfaceFor } from '../src/drive/roadSurface';

const RAIN = surfaceFor('rain', 1, false), SNOW = surfaceFor(null, 0, true);
/** How long a clean car takes to get filthy (seconds), up to ten minutes. */
const filthyAfter = (speed: number, onRoad: boolean, surface = DRY): number => {
  const grime = new Grime();
  for (let t = 0; t < 600; t += 0.5) if (grime.drive(0.5, speed, onRoad, surface)) return t;
  return Infinity;
};

describe('how a car gets dirty', () => {
  it('gets filthy soon in the fields, sooner in the wet, and hardly at all on a dry road', () => {
    expect(filthyAfter(15, false)).toBeLessThan(25);
    expect(filthyAfter(15, false, RAIN)).toBeLessThan(filthyAfter(15, false));
    expect(filthyAfter(15, true)).toBeGreaterThan(300);
    expect(filthyAfter(15, true, SNOW)).toBeLessThan(90);
    expect(filthyAfter(0, false, RAIN)).toBe(Infinity);
  });

  it('shows the dirt it picked up last the most, and always adds up', () => {
    const grime = new Grime();
    for (let i = 0; i < 20; i++) grime.drive(0.5, 15, false, DRY);
    expect(grime.mix.dust).toBeCloseTo(1);
    for (let i = 0; i < 40; i++) grime.drive(0.5, 15, false, RAIN);
    expect(grime.mix.mud).toBeGreaterThan(grime.mix.dust);
    expect(grime.mix.dust + grime.mix.mud + grime.mix.grit).toBeCloseTo(1);
    expect(grime.amount).toBe(1);
    expect(grime.amount).toBeGreaterThan(FILTHY);
  });

  it('comes clean in a couple of seconds, and says so once', () => {
    const grime = new Grime();
    for (let i = 0; i < 40; i++) grime.drive(0.5, 15, false, RAIN);
    let cheers = 0;
    for (let i = 0; i < 60; i++) if (grime.wash(0.05)) cheers++;
    expect(grime.amount).toBe(0);
    expect(cheers).toBe(1);
  });
});

describe('the car wash', () => {
  it('washes a car inside it or poking out, and nobody beside it', () => {
    expect(beingWashed(CAR_WASH.x, CAR_WASH.z)).toBe(true);
    const at = (along: number, side: number) => { const p = washSpot(along, side); return beingWashed(p.x, p.z); };
    expect(at(5, 0)).toBe(true);
    expect(at(7, 0)).toBe(false);
    expect(at(0, 3)).toBe(false);
    const there = washSpot(2, -1), back = inWash(there.x, there.z);
    expect(back.along).toBeCloseTo(2);
    expect(back.side).toBeCloseTo(-1);
  });

  it('leaves room between its walls for a car, and clears the bushes out of the way through', () => {
    for (const w of washWalls()) expect(Math.abs(inWash(w.x, w.z).side) - w.r).toBeGreaterThan(1.6);
    const inTheWay = washSpot(5, 0), beside = washSpot(0, 6);
    const bushes = [inTheWay.x, inTheWay.z, 1, 1, 1, beside.x, beside.z, 1, 1, 1];
    bushesOffCarWash(bushes);
    expect(bushes).toEqual([beside.x, beside.z, 1, 1, 1]);
  });
});
