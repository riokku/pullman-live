import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { widenStreets } from '../src/curbParking';
import type { MapData, MapRoad } from '../src/data';
import { DASH, hasLaneLines, laneMarkings } from '../src/roadMarkings';
import { paintOf, STREET_PAINT, type StreetPaint } from '../src/roadPaint';

const street = (over: Partial<MapRoad> = {}): MapRoad => ({ k: 'major', w: 12, p: [0, 0, 200, 0], ...over });
const offsets = (lines: { p: number[] }[]) => lines.map((m) => m.p[1]).sort((a, b) => a - b);

describe('the paint survey', () => {
  const table: StreetPaint[] = [
    { street: 'Test Road', x: [500, Infinity], edges: 'fog' },
    { street: 'Test Road', centre: 'dashed' },
  ];

  it('keeps a double yellow line on streets it has no entry for', () => {
    expect(paintOf(street({ n: 'Somewhere Else' }), table)).toEqual({ centre: 'double', edges: null });
    expect(paintOf(street({ sw: 'nn' }), table)).toEqual({ centre: 'double', edges: 'fog' });
  });

  it('picks the first entry whose stretch the street is in', () => {
    expect(paintOf(street({ n: 'Test Road', p: [600, 0, 800, 0] }), table)).toEqual({ centre: 'double', edges: 'fog' });
    expect(paintOf(street({ n: 'Test Road' }), table)).toEqual({ centre: 'dashed', edges: null });
  });

  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
  // (As the map is when it's painted.)
  widenStreets(map.roads);

  it('only names painted streets that are on the map, and each entry covers some of one', () => {
    for (const entry of STREET_PAINT) {
      const ways = map.roads.filter((r) => r.n === entry.street && hasLaneLines(r));
      expect(ways.length, entry.street).toBeGreaterThan(0);
      const covered = ways.some((r) => matches(r, entry));
      expect(covered, `${entry.street} ${JSON.stringify(entry.x ?? entry.z ?? '')}`).toBe(true);
    }
  });

  it('paints the streets as surveyed', () => {
    const of = (name: string) => map.roads.filter((r) => r.n === name && hasLaneLines(r)).map((r) => paintOf(r));
    expect(of('Southeast Bishop Boulevard').every((p) => p.edges === 'bike')).toBe(true);
    expect(of('Southeast Spring Street').every((p) => p.centre === 'none')).toBe(true);
    expect(of('Northwest Hall Drive').every((p) => p.centre === 'dashed')).toBe(true);
    // Main Street keeps its plain one-way paint downtown, and gets fog lines out east.
    const main = map.roads.filter((r) => r.n === 'East Main Street');
    expect(main.filter((r) => r.p[0] < 0).every((r) => paintOf(r).edges === null)).toBe(true);
    expect(main.filter((r) => r.p[0] > 900).every((r) => paintOf(r).edges === 'fog')).toBe(true);
  });
});

/** Whether the entry, on its own, applies to the street (its stretch check). */
function matches(road: MapRoad, entry: StreetPaint): boolean {
  const probe = { ...entry, centre: 'none' as const, edges: undefined };
  return paintOf(road, [probe]).centre === 'none';
}

describe('lane lines from the survey', () => {
  it('draws a dashed yellow line down a quiet street', () => {
    const lines = laneMarkings(street({ k: 'minor', w: 9, n: 'Northwest Hall Drive' }));
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.every((m) => m.colour === 'yellow' && m.p[1] === 0)).toBe(true);
  });

  it('leaves a street with no paint bare', () => {
    expect(laneMarkings(street({ k: 'minor', w: 9, n: 'Southeast Spring Street' }))).toEqual([]);
  });

  it('paints bike lane lines 1.5 m in from each edge', () => {
    const white = laneMarkings(street({ k: 'minor', w: 9, n: 'Southeast Bishop Boulevard' })).filter((m) => m.colour === 'white');
    expect(offsets(white)).toEqual([expect.closeTo(-3), expect.closeTo(3)]);
  });

  it('paints four lanes on Davis Way coming into town', () => {
    const davis = laneMarkings(street({ n: 'Northwest Davis Way', p: [-1200, -250, -500, -100] }));
    expect(davis.filter((m) => m.colour === 'white' && m.p.length === 4 && Math.hypot(m.p[2] - m.p[0], m.p[3] - m.p[1]) < DASH + 0.01).length).toBeGreaterThan(50);
  });

  it('paints fog lines on surveyed roads in town too', () => {
    const white = laneMarkings(street({ w: 11, n: 'Northeast Terre View Drive', sw: 'yy' })).filter((m) => m.colour === 'white');
    expect(offsets(white)).toEqual([expect.closeTo(-5.05), expect.closeTo(5.05)]);
  });
});
