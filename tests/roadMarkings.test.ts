import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { allMarkings, crosswalkMarkings, dashed, DASH, GAP, laneMarkings, stopLine, StreetFinder } from '../src/roadMarkings';

const street = (over: Partial<MapRoad> = {}): MapRoad => ({ k: 'major', w: 12, p: [0, 0, 200, 0], ...over });
/** How far right of the line (0,0)→(200,0) a marking runs (+z is to the right looking along +x). */
const offsetOf = (p: number[]) => p[1];

describe('lane lines', () => {
  it('gives a two-way main road a double yellow line down the middle', () => {
    const lines = laneMarkings(street());
    const yellow = lines.filter((m) => m.colour === 'yellow');
    expect(yellow).toHaveLength(2);
    expect(yellow.map((m) => offsetOf(m.p)).sort((a, b) => a - b)).toEqual([expect.closeTo(-0.19, 2), expect.closeTo(0.19, 2)]);
    expect(lines.filter((m) => m.colour === 'white')).toHaveLength(0);
  });

  it('paints white dashes between the lanes going the same way on a four-lane road', () => {
    const lines = laneMarkings(street({ w: 14, l: 4 }));
    const white = lines.filter((m) => m.colour === 'white');
    expect(new Set(white.map((m) => offsetOf(m.p)))).toEqual(new Set([-3.5, 3.5]));
    // Dashes, not a solid line.
    for (const m of white) expect(Math.abs(m.p[m.p.length - 2] - m.p[0])).toBeCloseTo(DASH);
  });

  it('gives a five-lane road a shared turning lane down the middle', () => {
    const lines = laneMarkings(street({ w: 17, l: 5 }));
    const yellow = lines.filter((m) => m.colour === 'yellow');
    const solidYellow = yellow.filter((m) => m.p[2] === 200);
    expect(solidYellow.map((m) => Math.abs(offsetOf(m.p)))).toEqual([expect.closeTo(1.85), expect.closeTo(1.85)]);
    expect(yellow.length).toBeGreaterThan(2);
  });

  it('gives a one-way street white lane lines and no yellow', () => {
    const lines = laneMarkings(street({ o: 1, l: 3, w: 10.2 }));
    expect(lines.every((m) => m.colour === 'white')).toBe(true);
    expect(new Set(lines.map((m) => offsetOf(m.p)))).toEqual(new Set([expect.closeTo(-1.7), expect.closeTo(1.7)]));
  });

  it('leaves quiet streets of houses unpainted', () => {
    expect(laneMarkings(street({ k: 'minor', w: 7 }))).toEqual([]);
    expect(laneMarkings(street({ k: 'service', w: 4.5 }))).toEqual([]);
  });

  it('paints white edge lines on country roads', () => {
    const white = laneMarkings(street({ sw: 'nn' })).filter((m) => m.colour === 'white');
    expect(white.map((m) => offsetOf(m.p)).sort((a, b) => a - b)).toEqual([expect.closeTo(-5.55), expect.closeTo(5.55)]);
  });

  it('puts only whole-length lines on bridges', () => {
    const lines = laneMarkings(street({ b: 1, l: 4, w: 14 }));
    expect(lines.length).toBe(2);
    expect(lines.every((m) => m.bridge && m.colour === 'yellow')).toBe(true);
  });
});

describe('dashes', () => {
  it('cuts a line into 3 m dashes with 9 m gaps, round corners too', () => {
    const pieces = dashed([0, 0, 10, 0, 10, 20], DASH, GAP);
    expect(pieces[0]).toEqual([0, 0, 3, 0]);
    // The second dash starts 12 m along: 2 m past the corner.
    expect(pieces[1][0]).toBeCloseTo(10);
    expect(pieces[1][1]).toBeCloseTo(2);
    expect(pieces).toHaveLength(3);
  });
});

describe('crosswalks and stop lines', () => {
  const roads = [street({ w: 12, p: [0, 0, 200, 0] }), street({ k: 'minor', w: 7, p: [100, 0, 100, 150] })];
  const streets = new StreetFinder(roads);

  it('paints bars across the street a crossing is on', () => {
    const bars = crosswalkMarkings({ x: 50, z: 1, s: 'z' }, streets);
    expect(bars.length).toBe(10);
    for (const bar of bars) {
      // Each bar runs along the street, 3 m long, 0.6 m wide.
      expect(bar.p[2] - bar.p[0]).toBeCloseTo(3);
      expect(bar.w).toBe(0.6);
      expect(Math.abs(bar.p[1])).toBeLessThan(6);
    }
  });

  it('paints two lines for a crossing marked with lines', () => {
    const lines = crosswalkMarkings({ x: 50, z: 1, s: 'l' }, streets);
    expect(lines).toHaveLength(2);
    expect(lines.map((m) => m.p[0])).toEqual([48.5, 51.5]);
  });

  it('paints nothing for a crossing that is not on a street', () => {
    expect(crosswalkMarkings({ x: 50, z: 40, s: 'z' }, streets)).toEqual([]);
  });

  it('puts a stop line across the lane heading into the junction, short of the street it meets', () => {
    // A stop sign on the side street, at the junction with the main road.
    const line = stopLine(100, 1, streets)!;
    expect(line).not.toBeNull();
    // Heading north towards the main road (-z), the right-hand lane is to the east (+x).
    expect(Math.min(line.p[0], line.p[2])).toBeGreaterThan(100);
    expect(Math.max(line.p[0], line.p[2])).toBeLessThan(104);
    // Back from the main road's edge (6 m) by 1.5 m.
    expect(line.p[1]).toBeCloseTo(7.5);
  });
});

describe("Pullman's paint", () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

  it('has the crosswalks and stop signs from OpenStreetMap', () => {
    expect(map.crossings!.length).toBeGreaterThan(150);
    expect(map.stops!.length / 2).toBeGreaterThan(40);
  });

  it('paints most of the mapped crosswalks and stop lines', () => {
    const streets = new StreetFinder(map.roads);
    const painted = map.crossings!.filter((c) => crosswalkMarkings(c, streets).length > 0).length;
    expect(painted / map.crossings!.length).toBeGreaterThan(0.7);
    expect(allMarkings(map.roads, map.crossings!, map.stops!).length).toBeGreaterThan(5000);
  });
});
