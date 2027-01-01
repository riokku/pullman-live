import { describe, expect, it } from 'vitest';
import { FurnitureIndex } from '../src/drive/streetFurniture';
import { fanSeats, gameAfternoon, gameDayPreview, HOME_GAMES, homeGameOn, STADIUM, tailgateSpots, TAILGATES_APART } from '../src/gameDay';
import { seededRandom } from '../src/random';

describe('which days are game days', () => {
  it('goes by the date in Pullman, from 8 in the morning till midnight', () => {
    expect(homeGameOn(new Date('2027-08-28T19:00:00Z'))?.against).toBe('Washington'); // noon
    expect(homeGameOn(new Date('2027-08-28T14:30:00Z'))).toBeNull(); // 7:30 am
    expect(homeGameOn(new Date('2027-08-29T06:30:00Z'))?.against).toBe('Washington'); // 11:30 pm
    expect(homeGameOn(new Date('2027-08-29T19:00:00Z'))).toBeNull();
    expect(homeGameOn(new Date('2027-09-18T19:00:00Z'))).toBeNull();
  });

  it('lists real dates, in order, once each', () => {
    const dates = HOME_GAMES.map((game) => game.date);
    for (const date of dates) expect(new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10)).toBe(date);
    expect(dates).toEqual([...new Set(dates)].sort());
  });

  it('can be previewed from the address', () => {
    expect(gameDayPreview('?gameday=on')).toBe(true);
    expect(gameDayPreview('?gameday=off')).toBe(false);
    expect(gameDayPreview('?holiday=none')).toBeUndefined();
  });
});

describe('the stands', () => {
  /** A bowl half a metre up for each metre out from the seats' box, with a flat walkway part way up. */
  const { x0, x1, z0, z1 } = STADIUM.box;
  const out = (x: number, z: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  const bowl = (x: number, z: number) => { const d = out(x, z); return d < 2 || d > 45 ? null : 100 + (d < 18 ? d * 0.5 : d < 22 ? 9 : 9 + (d - 22) * 0.5); };

  it('are filled in rows, everyone facing the field, nobody on the walkway or off the edge', () => {
    const seats = fanSeats(bowl, 100, seededRandom(1), 5000);
    expect(seats.length).toBeGreaterThan(4000);
    expect(seats.length).toBeLessThan(5400);
    for (const s of seats) {
      const d = out(s.x, s.z);
      expect(d < 18.6 || d > 21.4).toBe(true);
      expect(d).toBeLessThan(45);
      expect(out(s.x + Math.sin(s.heading), s.z + Math.cos(s.heading))).toBeLessThan(d);
    }
  });

  it('are the same every time, and empty where nothing slopes', () => {
    expect(fanSeats(bowl, 100, seededRandom(1), 900)).toEqual(fanSeats(bowl, 100, seededRandom(1), 900));
    expect(fanSeats(() => 110, 100, seededRandom(1), 900)).toEqual([]);
  });
});

describe('tailgates', () => {
  const row = Array.from({ length: 60 }, (_, i) => ({ x: STADIUM.x + i * 2.7, z: STADIUM.z + 150, inX: 0, inZ: 1, length: 5 }));

  it('take empty spaces, nearest first, with room between', () => {
    const cars = [{ x: STADIUM.x, z: STADIUM.z + 150.2 }], spots = tailgateSpots(row, cars, 8);
    expect(spots).toHaveLength(8);
    expect(spots[0].x).toBeGreaterThan(STADIUM.x + 2);
    for (let i = 1; i < spots.length; i++) expect(spots[i].x - spots[i - 1].x).toBeGreaterThanOrEqual(TAILGATES_APART);
  });

  it('stay near the stadium', () => {
    expect(tailgateSpots([{ ...row[0], x: STADIUM.x + 900 }], [], 8)).toEqual([]);
  });

  it('are only solid while they’re there', () => {
    let up = false;
    const things = new FurnitureIndex();
    things.add([{ x: 0, z: 0, r: 1 }], () => up);
    expect(things.push(0.5, 0, 0.5)).toBeNull();
    up = true;
    expect(things.push(0.5, 0, 0.5)).not.toBeNull();
  });
});

it('is shown on a Saturday afternoon in October when its button is pressed on any other day', () => {
  for (let year = 2026; year < 2040; year++) {
    const shown = gameAfternoon(new Date(Date.UTC(year, 0, 1, 11)));
    expect(shown.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', hour: 'numeric' })).toMatch(/Oct.*Sat.*1|Sat.*Oct.*1|Oct.*1.*Sat/);
  }
});
