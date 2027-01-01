import { describe, expect, it } from 'vitest';
import { BAND, BANDSTAND, festivalAfternoon, festivalGoers, festivalStalls, inThePark, lawnPicnics, listeners, parkPreview, VAT } from '../src/lentilFest';

/** A time in Pullman in summer, 7 hours behind UTC. */
const at = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`);
const open = () => true;

describe('when Reaney Park is busy', () => {
  it('holds the festival on the third Saturday of August, noon to ten, as in past years', () => {
    for (const day of ['2023-08-19', '2024-08-17', '2025-08-16']) expect(inThePark(at(day, '15:00'))).toBe('festival');
    expect(inThePark(at('2025-08-16', '11:59'))).toBeNull();
    expect(inThePark(at('2025-08-16', '21:59'))).toBe('festival');
    expect(inThePark(at('2025-08-16', '22:00'))).toBeNull();
    for (const day of ['2025-08-09', '2025-08-23', '2025-08-15', '2025-07-19']) expect(inThePark(at(day, '15:00'))).toBeNull();
  });

  it('has a band on Wednesday evenings from July to mid-August', () => {
    expect(inThePark(at('2025-07-09', '18:00'))).toBe('concert');
    expect(inThePark(at('2025-08-13', '19:59'))).toBe('concert');
    for (const [day, time] of [['2025-07-09', '17:59'], ['2025-07-09', '20:00'], ['2025-07-10', '18:30'], ['2025-07-02', '18:30'], ['2025-08-20', '18:30']]) expect(inThePark(at(day, time))).toBeNull();
  });

  it('shows the button\'s afternoon on a festival day, any year', () => {
    for (let year = 2024; year < 2040; year++) expect(inThePark(festivalAfternoon(new Date(Date.UTC(year, 2, 1))))).toBe('festival');
  });

  it('can be asked for in the address', () => {
    expect(['?reaney=festival', '?reaney=concert', '?reaney=off', '', '?reaney=x'].map(parkPreview)).toEqual(['festival', 'concert', null, undefined, undefined]);
  });
});

describe('everyone on the lawn', () => {
  const from = (p: { x: number; z: number }) => Math.hypot(p.x - BANDSTAND.x, p.z - BANDSTAND.z);

  it('puts the band on the bandstand and nobody else', () => {
    const all = listeners(lawnPicnics(open, false), false);
    expect(all.slice(0, BAND).every((v) => from(v) < BANDSTAND.reach - 0.6)).toBe(true);
    expect(all.slice(BAND).every((v) => from(v) > BANDSTAND.reach + 2)).toBe(true);
  });

  it('keeps the blankets off the vat, the stalls and the line, and apart', () => {
    const spots = lawnPicnics(open, false), goers = festivalGoers(festivalStalls(open), false).filter((v) => v.act !== 'stroll');
    expect(spots.length).toBeGreaterThan(12);
    for (const s of spots) {
      expect(Math.hypot(s.x - VAT.x, s.z - VAT.z)).toBeGreaterThan(VAT.r + 2);
      for (const g of goers) expect(Math.hypot(s.x - g.x, s.z - g.z), `${s.x},${s.z} and ${g.x},${g.z}`).toBeGreaterThan(1.4);
      for (const o of spots) if (o !== s) expect(Math.hypot(s.x - o.x, s.z - o.z)).toBeGreaterThan(2.9);
    }
  });

  it('leaves room round what\'s already there, and sends fewer to phones', () => {
    expect(lawnPicnics(() => false, false)).toEqual([]);
    expect(listeners(lawnPicnics(open, true), true).length).toBeLessThan(listeners(lawnPicnics(open, false), false).length);
    expect(festivalGoers(festivalStalls(open), true).length).toBeLessThan(festivalGoers(festivalStalls(open), false).length);
  });
});
