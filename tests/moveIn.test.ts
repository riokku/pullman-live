import { describe, expect, it } from 'vitest';
import { inZone, LONG, movers, moveInMorning, moveInOn, moveInPreview, pilesIn, ZONES } from '../src/moveIn';

describe('move-in weekend', () => {
  it('is August 15 and 16 in 2026, as WSU says, from 8 to 5', () => {
    for (const day of [15, 16]) expect(moveInOn(new Date(`2026-08-${day}T18:00:00Z`))).toBe(true);
    for (const time of ['2026-08-14T18:00:00Z', '2026-08-17T18:00:00Z', '2026-08-15T14:00:00Z', '2026-08-16T00:30:00Z', '2026-05-16T18:00:00Z', '2026-08-22T18:00:00Z']) expect(moveInOn(new Date(time))).toBe(false);
  });

  it('was August 10 in 2024, and August 15 in 2015', () => {
    expect(moveInOn(new Date('2024-08-10T18:00:00Z'))).toBe(true);
    expect(moveInOn(new Date('2015-08-15T18:00:00Z'))).toBe(true);
  });

  it("is on at the time its button shows, in any year", () => {
    for (let year = 2024; year < 2036; year++) expect(moveInOn(moveInMorning(new Date(Date.UTC(year, 2, 1))))).toBe(true);
  });

  it('can be asked for in the address', () => {
    expect([moveInPreview('?movein=on'), moveInPreview('?movein=off'), moveInPreview('')]).toEqual([true, false, undefined]);
  });

  it('keeps the vehicles in each row clear of each other', () => {
    for (const { rides } of ZONES) for (let i = 1; i < rides.length; i++) expect(rides[i][1] - rides[i - 1][1]).toBeGreaterThan((LONG[rides[i][0]] + LONG[rides[i - 1][0]]) / 2 + 1.5);
  });

  it('keeps people and their things out of the vehicles and out of each other', () => {
    const cars = ZONES.flatMap((zone) => zone.rides.flatMap(([ride, along]) => [-0.35, 0, 0.35].map((share) => inZone(zone, along + share * LONG[ride], 0))));
    const standing = movers(false).filter((v) => v.act !== 'carry');
    for (const at of [...standing, ...ZONES.flatMap(pilesIn)]) for (const car of cars) expect(Math.hypot(at.x - car.x, at.z - car.z)).toBeGreaterThan(1.2);
    standing.forEach((a, i) => standing.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5)));
  });

  it('has fewer people on phones', () => {
    expect(movers(true).length).toBeLessThan(movers(false).length * 0.7);
  });
});
