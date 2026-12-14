import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { BULB_DEPTH, HATCH_LENGTH, bulbOutline, hatchStripes, onMap } from '../src/bulbOuts';
import { benchPlaces } from '../src/benches';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { lampPlaces } from '../src/lampPosts';
import { BED_BACK, BED_DEPTH, NORTH_STRIP, SOUTH_BEDS, bedRectangle, plantingStripPlaces, southBedPlaces } from '../src/plantingStrips';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const trees = streetTreePlaces(map.roads);
const lamps = lampPlaces(map.roads, trees);

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

/** How far a point is from Main's middle line. */
const fromMiddle = (x: number, z: number) => Math.abs(z - mainAt(main, x)!.z);

describe('the planting strip in the north parking lane', () => {
  const [strip] = plantingStripPlaces(map.roads);

  it('runs from its nose in the west to its square end in the east, along the north curb', () => {
    expect(plantingStripPlaces(map.roads)).toHaveLength(1);
    // Measured along the curb, which runs a little off east-west here.
    expect(Math.abs(strip.length! - (NORTH_STRIP.toX - NORTH_STRIP.fromX))).toBeLessThan(0.5);
    const [nx] = onMap(strip, strip.length!, 0);
    expect(nx).toBeCloseTo(NORTH_STRIP.fromX, 0);
    expect(strip.x).toBeCloseTo(NORTH_STRIP.toX, 0);
    // North of Main's middle, reaching into the street.
    expect(strip.z).toBeLessThan(mainAt(main, strip.x)!.z);
    expect(strip.oz).toBeGreaterThan(0.9);
  });

  it('stays in the parking lane, clear of the traffic', () => {
    for (const [u, v] of bulbOutline(strip.length)) {
      const [x, z] = onMap(strip, u, v);
      // Laid straight along a curb that bends a little, so within a few centimetres of a corner bulb-out's reach;
      // passing cars keep 2.2 m from the middle, so their sides stay a good half metre clear.
      expect(fromMiddle(x, z)).toBeGreaterThan(6 - BULB_DEPTH - 0.15);
      expect(fromMiddle(x, z)).toBeLessThanOrEqual(6.05);
    }
  });

  it('has its stripes on the street past its nose', () => {
    for (const quad of hatchStripes(strip.length)) {
      for (const [u] of quad) {
        expect(u).toBeGreaterThanOrEqual(strip.length! - BULB_DEPTH);
        expect(u).toBeLessThanOrEqual(strip.length! + HATCH_LENGTH + 1e-9);
      }
    }
  });
});

describe('the raised beds along the south curb', () => {
  const beds = southBedPlaces(map.roads);
  const corners = beds.map((b) => bedRectangle(b.length!).map(([u, v]) => onMap(b, u, v)));

  it('run along the south curb where the aerial photo shows them', () => {
    expect(beds).toHaveLength(SOUTH_BEDS.length);
    beds.forEach((b, i) => {
      expect(b.x).toBeCloseTo(SOUTH_BEDS[i].fromX, 0);
      expect(b.z).toBeGreaterThan(mainAt(main, b.x)!.z);
      expect(b.oz).toBeLessThan(-0.9);
    });
  });

  it('lie in the sidewalk, behind the curb and clear of the buildings', () => {
    const south = sidewalkStretches(map.roads, map.buildings).flat().filter((p) => p.curb[1] > mainAt(main, p.curb[0])!.z);
    for (const bed of corners) {
      for (const [x, z] of bed) {
        expect(fromMiddle(x, z)).toBeGreaterThanOrEqual(6 + BED_BACK - 0.05);
        expect(map.buildings.some(({ p }) => inside(p, x, z))).toBe(false);
        // Inside the paved sidewalk there.
        const walk = south.reduce((best, p) => (Math.abs(p.curb[0] - x) < Math.abs(best.curb[0] - x) ? p : best));
        expect(BED_BACK + BED_DEPTH).toBeLessThan(walk.width);
      }
    }
  });

  it('keep clear of the lamp posts, street trees and benches', () => {
    const benches = benchPlaces(sidewalkStretches(map.roads, map.buildings), trees, lamps);
    for (const bed of corners) {
      const xs = bed.map(([x]) => x), zs = bed.map(([, z]) => z);
      const [x0, x1, z0, z1] = [Math.min(...xs) - 0.5, Math.max(...xs) + 0.5, Math.min(...zs) - 0.5, Math.max(...zs) + 0.5];
      for (const t of [...lamps, ...trees, ...benches]) expect(t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1, `at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`).toBe(false);
    }
  });
});
