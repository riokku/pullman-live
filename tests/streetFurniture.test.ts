import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { BENCH_LENGTH, benchPlaces } from '../src/benches';
import { hoopPlaces } from '../src/bikeRacks';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { binPlaces } from '../src/litterBins';
import { lampPlaces } from '../src/lampPosts';
import { MAIN, streetTreePlaces } from '../src/streetTrees';
import { FurnitureIndex, LAMP_RADIUS, furnitureCircles } from '../src/drive/streetFurniture';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = streetTreePlaces(map.roads);
const lamps = lampPlaces(map.roads, trees);
const benches = benchPlaces(sidewalkStretches(map.roads, map.buildings), trees, lamps);
const hoops = hoopPlaces(benches, map.buildings, trees, lamps);
const bins = binPlaces(lamps, [...trees, ...benches]);
const circles = furnitureCircles(lamps, benches, hoops, bins);
const index = new FurnitureIndex(circles);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');

/** How far a point is from a road's middle line. */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

/** The car's body, as one of its circles (about a taxi's). */
const CAR = 1;

describe("downtown's street furniture in drive mode", () => {
  it('covers every lamp post, bench, bike rack and bin', () => {
    expect(lamps.length).toBeGreaterThan(10);
    expect(circles.length).toBeGreaterThanOrEqual(lamps.length + benches.length * 3 + hoops.length + bins.length);
  });

  it('pushes the car back out of a lamp post, away from it', () => {
    const { x, z } = lamps[0];
    const push = index.push(x + 0.5, z, CAR);
    expect(push).not.toBeNull();
    expect(push!.nx).toBeCloseTo(1);
    expect(x + 0.5 + push!.dx - x).toBeCloseTo(CAR + LAMP_RADIUS);
  });

  it('runs the whole length of a bench, and no further', () => {
    const { x, z, heading } = benches[0];
    const ux = Math.cos(heading), uz = -Math.sin(heading);
    for (const t of [-BENCH_LENGTH / 2 + 0.1, 0, BENCH_LENGTH / 2 - 0.1]) expect(index.push(x + ux * t, z + uz * t, 0.05)).not.toBeNull();
    expect(index.push(x + ux * (BENCH_LENGTH / 2 + 0.2), z + uz * (BENCH_LENGTH / 2 + 0.2), 0.05)).toBeNull();
  });

  it("stays on the sidewalk, out of Main's roadway", () => {
    for (const c of circles) {
      const near = main.filter((r) => Math.abs(r.p[0] - c.x) < 400);
      const gap = Math.min(...near.map((r) => fromLine(r.p, c.x, c.z) - r.w / 2));
      expect(gap).toBeGreaterThanOrEqual(c.r);
    }
  });

  it('leaves the rest of town clear', () => {
    expect(index.push(0, 480, CAR)).toBeNull();
    expect(index.push(lamps[0].x, lamps[0].z + 40, CAR)).toBeNull();
  });
});
