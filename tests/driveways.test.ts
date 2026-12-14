import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { footprint, isStorybookHouse } from '../src/buildings';
import { CURB_WIDTH } from '../src/curbs';
import { CLEAR_OF_TRUNKS, DRIVEWAY_WIDTH, FROM_HOUSE, FURTHEST_BACK, LONGEST, drivewayGeometry, drivewayPlaces, fromSurvey, type Driveway } from '../src/driveways';
import { distanceToRing, pointInRing } from '../src/houseKit';
import { distanceToSegment } from '../src/lines';
import type { Terrain } from '../src/terrain';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const map = read('map.json') as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = fromSurvey(read('trees.json').trees as number[]);
const bushes = fromSurvey(read('bushes.json').bushes as number[]);
const driveways = drivewayPlaces(map.buildings, map.roads, trees, bushes);
const rings = map.buildings.map((b) => footprint(b.p));
const houses = map.buildings.flatMap((b, i) => (isStorybookHouse(b, rings[i]) ? [rings[i]] : []));
const streets = map.roads.filter((r) => r.k === 'minor' || r.k === 'major');
const HALF = DRIVEWAY_WIDTH / 2;

/** Points down a driveway (every half metre), across it at its middle and both edges. */
function pointsOn(way: Driveway): [number, number][] {
  const length = Math.hypot(way.x1 - way.x0, way.z1 - way.z0);
  const fx = (way.x1 - way.x0) / length, fz = (way.z1 - way.z0) / length;
  const points: [number, number][] = [];
  for (let t = 0; t <= length; t += 0.5) {
    for (const s of [-HALF + 0.05, 0, HALF - 0.05]) points.push([way.x0 + fx * t - fz * s, way.z0 + fz * t + fx * s]);
  }
  return points;
}

/** A spot as how far along a driveway it is (from the house end) and how far out from its middle line. */
function onDriveway(way: Driveway, x: number, z: number): { along: number; across: number; length: number } {
  const length = Math.hypot(way.x1 - way.x0, way.z1 - way.z0);
  const fx = (way.x1 - way.x0) / length, fz = (way.z1 - way.z0) / length;
  return { along: (x - way.x0) * fx + (z - way.z0) * fz, across: Math.abs((x - way.x0) * fz - (z - way.z0) * fx), length };
}

/** The things within `reach` of a driveway's middle line and `beyond` past its ends (a driveway is square-ended). */
function near<T extends { x: number; z: number }>(things: readonly T[], way: Driveway, reach: (t: T) => number, beyond: (t: T) => number): T[] {
  return things.filter((t) => {
    if (Math.abs(t.x - way.x0) > 40 || Math.abs(t.z - way.z0) > 40) return false;
    const { along, across, length } = onDriveway(way, t.x, t.z);
    return across < reach(t) && along > -beyond(t) && along < length + beyond(t);
  });
}

describe('driveways', () => {
  it('go to about half of the storybook houses or more', () => {
    expect(houses.length).toBeGreaterThan(4000);
    expect(driveways.length).toBeGreaterThan(houses.length * 0.45);
    expect(driveways.length).toBeLessThanOrEqual(houses.length);
  });

  it('are the same every time', () => {
    expect(drivewayPlaces(map.buildings, map.roads, trees, bushes)).toEqual(driveways);
  });

  it('run from beside a house to the back of a curb, no longer than they should be', () => {
    for (const way of driveways) {
      const length = Math.hypot(way.x1 - way.x0, way.z1 - way.z0);
      expect(length).toBeLessThanOrEqual(LONGEST + FURTHEST_BACK + 0.01);
      const gap = Math.min(...streets.filter((r) => Math.abs(r.p[0] - way.x1) < 2000).map((r) => {
        let best = Infinity;
        for (let i = 2; i < r.p.length; i += 2) best = Math.min(best, distanceToSegment(way.x1, way.z1, r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]) - r.w / 2);
        return best;
      }));
      expect(gap).toBeLessThan(CURB_WIDTH + 0.01);
      const home = Math.min(...houses.filter((h) => h.some(([x, z]) => Math.abs(x - way.x0) < 60 && Math.abs(z - way.z0) < 60)).map((h) => distanceToRing([way.x0, way.z0], h)));
      expect(home).toBeLessThan(FROM_HOUSE + HALF + 3);
    }
  });

  it('stay out of buildings', () => {
    const boxes = rings.map((ring) => ({ ring, minX: Math.min(...ring.map((p) => p[0])), maxX: Math.max(...ring.map((p) => p[0])), minZ: Math.min(...ring.map((p) => p[1])), maxZ: Math.max(...ring.map((p) => p[1])) }));
    for (const way of driveways) {
      const nearby = boxes.filter((b) => b.maxX > Math.min(way.x0, way.x1) - 5 && b.minX < Math.max(way.x0, way.x1) + 5 && b.maxZ > Math.min(way.z0, way.z1) - 5 && b.minZ < Math.max(way.z0, way.z1) + 5);
      for (const p of pointsOn(way)) expect(nearby.some((b) => pointInRing(p, b.ring))).toBe(false);
    }
  });

  it("keep clear of the survey's tree trunks and off its bushes", () => {
    for (const way of driveways) {
      expect(near(trees, way, () => HALF + CLEAR_OF_TRUNKS - 0.01, () => CLEAR_OF_TRUNKS - 0.01)).toEqual([]);
      expect(near(bushes, way, (b) => HALF + b.radius * 0.5 - 0.01, (b) => b.radius - 0.01)).toEqual([]);
    }
  });

  it("don't lie on top of each other", () => {
    for (let i = 0; i < driveways.length; i++) {
      const a = driveways[i];
      for (let j = i + 1; j < driveways.length; j++) {
        const b = driveways[j];
        if (Math.abs(a.x0 - b.x0) > 40 || Math.abs(a.z0 - b.z0) > 40) continue;
        // Middles at least a driveway's width apart, give or take the metre they're checked at.
        const gap = Math.min(distanceToSegment(a.x0, a.z0, b.x0, b.z0, b.x1, b.z1), distanceToSegment(a.x1, a.z1, b.x0, b.z0, b.x1, b.z1),
          distanceToSegment(b.x0, b.z0, a.x0, a.z0, a.x1, a.z1), distanceToSegment(b.x1, b.z1, a.x0, a.z0, a.x1, a.z1));
        expect(gap).toBeGreaterThan(DRIVEWAY_WIDTH - 1);
      }
    }
  });

  it('are a surface that faces up and follows the ground', () => {
    const some = driveways.slice(0, 50);
    const slope = { step: 2, heightAt: (x: number, z: number) => 100 + x * 0.01 + z * 0.002 } as unknown as Terrain;
    const geometry = drivewayGeometry(some, slope);
    const normal = geometry.getAttribute('normal'), position = geometry.getAttribute('position');
    for (let i = 0; i < normal.count; i++) {
      expect(normal.getY(i)).toBeGreaterThan(0.9);
      expect(position.getY(i)).toBeCloseTo(100 + position.getX(i) * 0.01 + position.getZ(i) * 0.002 + 0.05, 2);
    }
  });

  it('stay over a ridge in the ground between their edges', () => {
    // A driveway running north along x = 0, over a ground that rises 0.4 m to a ridge along its middle.
    const ridge = { step: 2, heightAt: (x: number) => 10 + Math.max(0, 0.4 - Math.abs(x) * 0.4) } as unknown as Terrain;
    const position = drivewayGeometry([{ x0: 0, z0: 0, x1: 0, z1: 10 }], ridge).getAttribute('position');
    // The surface over the middle of the driveway clears the ridge.
    const middle = Array.from({ length: position.count }, (_, i) => i).filter((i) => Math.abs(position.getX(i)) < 0.01);
    expect(middle.length).toBeGreaterThan(0);
    for (const i of middle) expect(position.getY(i)).toBeGreaterThan(10.4);
  });
});

describe('driveways up to a garage', () => {
  it('carry the front wall they run up to, and start just out from it', () => {
    const garages = driveways.filter((way) => way.garageWall);
    expect(garages.length).toBeGreaterThan(100);
    for (const way of garages) {
      const [ax, az, bx, bz] = way.garageWall!;
      expect(distanceToSegment(way.x0, way.z0, ax, az, bx, bz)).toBeLessThan(0.6);
    }
  });
});
