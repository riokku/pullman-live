import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { CROSSING_ISLANDS, inPavedGap, islandShapes, PAVED_GAPS } from '../src/crossingIslands';
import { buildCurbs, streetSides } from '../src/curbs';
import { distanceToSegment } from '../src/lines';
import { joinStreets } from '../src/streetJoins';
import { bulbPlaces } from '../src/turningCircles';
import { asphalt, bittenBends, closedGaps, curbsAcross, FLAT } from './roadScraps';

const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
const sides = streetSides(map), bulbs = bulbPlaces(map, sides);
const drawn = joinStreets(map.roads), onAsphalt = asphalt(drawn);

/** Gaps this small are only the hair between two streets' edges (m²); past the largest they're blocks of town. */
const HAIR = 0.4, LARGEST = 45;
/** Gaps seen in the aerial photos to hold something other than road, and left as grass. */
const REALLY_GREEN = [
  // The planted island in front of a house off Terre View Drive.
  { x: -145.8, z: -2152.5 },
  // Under the canopy at a building's door, off to the side of any crossing: really paved, but too long and thin for a round patch.
  { x: -1172.6, z: -156.5 },
];

describe('scraps at crossings, through the whole town', () => {
  it('has no gap between streets that nobody has checked against a photo', () => {
    const left = closedGaps(drawn, bulbs, PAVED_GAPS, LARGEST).filter((g) => g.size > HAIR && !REALLY_GREEN.some((k) => Math.hypot(k.x - g.x, k.z - g.z) < 2));
    expect(left).toEqual([]);
  });

  it('has hardly any curb running across a street', () => {
    // (What's left is the point of a thin strip between two halves of a street, and short stubs at odd angles.)
    const curbs = buildCurbs({ roads: drawn }, FLAT, sides, bulbs, inPavedGap);
    expect(curbsAcross(curbs, onAsphalt, 1.5).length).toBeLessThanOrEqual(5);
  });

  it('rounds the outside of nearly every bend where one stretch of street meets the next', () => {
    const before = bittenBends(map.roads, asphalt(map.roads), 0.3).length, after = bittenBends(map.roads, onAsphalt, 0.3).length;
    expect(before).toBeGreaterThan(200);
    expect(after).toBeLessThanOrEqual(25);
  });
});

describe('crossing islands', () => {
  it('stand clear of the middle of every street', () => {
    const streets = map.roads.filter((r) => r.k !== 'path').map((r) => r.p);
    for (const { p } of CROSSING_ISLANDS) {
      let nearest = Infinity;
      for (let i = 0; i < p.length; i += 2) {
        for (const s of streets) for (let k = 2; k < s.length; k += 2) nearest = Math.min(nearest, distanceToSegment(p[i], p[i + 1], s[k - 2], s[k - 1], s[k], s[k + 1]));
      }
      expect(nearest).toBeGreaterThan(1);
    }
  });

  it('have a curb round them and a top facing up, a little below the curb', () => {
    const { position, normal } = islandShapes(CROSSING_ISLANDS, () => 5).top.attributes;
    for (let i = 0; i < position.count; i++) {
      expect(normal.getY(i)).toBeGreaterThan(0.9);
      expect(position.getY(i)).toBeGreaterThan(5.1); // on a street 5 m up
      expect(position.getY(i)).toBeLessThan(5.15);
    }
  });
});
