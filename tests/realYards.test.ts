import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footprint, isStorybookHouse } from '../src/buildings';
import type { MapBuilding, MapRoad } from '../src/data';
import { type Driveway, drivewayPlaces, drivewayStretches, fromSurvey } from '../src/driveways';
import { type FrontWalk, frontWalkPlaces } from '../src/frontWalks';
import { garageDoorPlaces, garageSpan } from '../src/garageDoors';
import { distanceToRing, frontDoor, pointInRing, streetFinder } from '../src/houseKit';
import { distanceToSegment } from '../src/lines';
import { REAL_YARDS, bedShrubs, doorTraced, joinRealWalks, middle, plantsOffDriveways, realDriveways, yardTraced } from '../src/realYards';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const map = read('map.json') as { roads: MapRoad[]; buildings: MapBuilding[] };
const treeNumbers = read('trees.json').trees as number[];
const trees = fromSurvey(treeNumbers);
const bushes = fromSurvey(read('bushes.json').bushes as number[]);
const houses = map.buildings.flatMap((b) => {
  const ring = footprint(b.p);
  return isStorybookHouse(b, ring) ? [ring] : [];
});
const rings = map.buildings.map((b) => footprint(b.p)).filter((r) => r.length > 2);
const traced = yardTraced(REAL_YARDS);
const real = realDriveways(REAL_YARDS, map.buildings, map.roads);
const rule = drivewayPlaces(map.buildings, map.roads, trees, bushes, [], { ways: real, traced });
const streets = map.roads.filter((r) => r.k === 'minor' || r.k === 'major');
const doors = (() => {
  const find = streetFinder(streets.map((r) => r.p));
  return houses.flatMap((ring) => {
    const door = frontDoor(ring, find(middle(ring)));
    return door ? [{ ...door, floor: 0.6 }] : [];
  });
})();

/** Whether a spot is on a driveway, or within `pad` metres of its edge. */
function onWay(way: Driveway, x: number, z: number, pad = 0): boolean {
  return drivewayStretches(way).some((s) => {
    const length = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), ux = (s.x1 - s.x0) / length, uz = (s.z1 - s.z0) / length;
    const along = (x - s.x0) * ux + (z - s.z0) * uz;
    return along > 0 && along < length && Math.abs((x - s.x0) * uz - (z - s.z0) * ux) < s.width / 2 + pad;
  });
}
const near = (ring: readonly (readonly [number, number])[], x: number, z: number) => Math.hypot(ring[0][0] - x, ring[0][1] - z) < 90;

describe('the traced yards', () => {
  it('has every way, walk, patch and hedge made of real points, inside or beside its area', () => {
    for (const y of REAL_YARDS) {
      const area = Array.from({ length: y.area.length / 2 }, (_, i): [number, number] => [y.area[i * 2], y.area[i * 2 + 1]]);
      for (const { p, least } of [...y.ways.map((w) => ({ p: w.p, least: 4 })), ...y.walks.map((w) => ({ p: w.p, least: 4 })), ...y.ground.map((g) => ({ p: g.p, least: 6 }))]) {
        expect(p.length % 2).toBe(0);
        expect(p.length).toBeGreaterThanOrEqual(least);
        expect(p.every(Number.isFinite)).toBe(true);
        expect(pointInRing([p[0], p[1]], area) || distanceToRing([p[0], p[1]], area) < 15).toBe(true);
      }
      for (const w of y.ways) {
        expect(w.w).toBeGreaterThanOrEqual(2);
        expect(w.w).toBeLessThanOrEqual(16);
      }
    }
  });

  it('points every "can\'t tell" mark at a house', () => {
    const stray = REAL_YARDS.flatMap((y) => y.unsure).filter(([x, z]) => !rings.some((r) => near(r, x, z) && pointInRing([x, z], r)));
    expect(stray).toEqual([]);
  });

  it('keeps the rule for houses we cannot see, and for houses outside the traced areas', () => {
    for (const [x, z] of REAL_YARDS.flatMap((y) => y.unsure)) {
      const house = houses.find((r) => pointInRing([x, z], r));
      if (house) expect(traced(house)).toBe(false);
    }
    expect(houses.filter(traced).length).toBeGreaterThan(400);
    expect(houses.filter((r) => !traced(r)).length).toBeGreaterThan(3000);
  });
});

describe('real driveways', () => {
  it('run no more than a step into any building', () => {
    const deep: string[] = [];
    for (const way of real) for (const s of drivewayStretches(way)) {
      const length = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), ux = (s.x1 - s.x0) / length, uz = (s.z1 - s.z0) / length;
      const close = rings.filter((r) => near(r, s.x0, s.z0));
      for (let a = 0.3; a < length; a += 0.5) for (const o of [-s.width / 2 + 0.1, 0, s.width / 2 - 0.1]) {
        const at: [number, number] = [s.x0 + ux * a - uz * o, s.z0 + uz * a + ux * o];
        if (close.some((r) => pointInRing(at, r) && distanceToRing(at, r) > 0.8)) deep.push(at.map((v) => v.toFixed(1)).join(','));
      }
    }
    expect(deep).toEqual([]);
  });

  it('leave no rule driveway at a traced house, and none lying across a traced one', () => {
    const wrong = rule.filter((way) => {
      const house = houses.find((r) => near(r, way.x0, way.z0) && distanceToRing([way.x0, way.z0], r) < 0.3);
      return house && traced(house);
    });
    expect(wrong).toEqual([]);
    const crossed = rule.filter((way) => real.some((r) => Math.hypot(r.x1 - way.x1, r.z1 - way.z1) < 90
      && [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => onWay(r, way.x0 + (way.x1 - way.x0) * t, way.z0 + (way.z1 - way.z0) * t))));
    expect(crossed).toEqual([]);
  });

  it('get a garage door wherever the photo shows a garage, on nearly all of them', () => {
    const garages = real.filter((w) => w.garageWall);
    const bare = garages.filter((w) => garageDoorPlaces([w], doors, () => 0).length === 0);
    expect(garages.length).toBeGreaterThan(80);
    expect(bare.length).toBeLessThanOrEqual(3);
  });

  it('move plants standing on them to beside them, and leave the rest alone', () => {
    const moved = [...treeNumbers];
    plantsOffDriveways(moved, real);
    expect(moved.length).toBe(treeNumbers.length);
    expect(fromSurvey(moved).filter((t) => real.some((w) => onWay(w, t.x, t.z)))).toEqual([]);
    const changed = trees.filter((t, i) => t.x !== fromSurvey(moved)[i]?.x).slice(0, 60);
    expect(changed.length).toBeLessThan(60);
  }, 60_000);
});

describe('real front walks', () => {
  const isTraced = doorTraced(REAL_YARDS, map.buildings);
  const ruled: FrontWalk[] = frontWalkPlaces(doors, map.buildings, map.roads, trees, bushes, [...real, ...rule], isTraced);
  const { walks, others } = joinRealWalks(ruled, REAL_YARDS, map.roads, isTraced);

  it('are each laid once: joined to a front door, or drawn by themselves', () => {
    const count = REAL_YARDS.flatMap((y) => y.walks).length;
    expect(walks.filter((w) => w.onward).length + others.length).toBe(count);
    expect(walks.filter((w) => w.onward).length).toBeGreaterThan(count / 2);
  });

  it('end near a street, a driveway or a yard surface', () => {
    const far = others.filter(({ p }) => {
      const x = p[p.length - 2], z = p[p.length - 1];
      const street = streets.some((r) => r.p.some((_, i) => i % 2 === 0 && i + 3 < r.p.length && distanceToSegment(x, z, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]) < 12));
      return !street && !real.some((w) => onWay(w, x, z, 4));
    });
    expect(far.length).toBeLessThanOrEqual(3);
  });
});

describe('garage doors on traced driveways', () => {
  it('may use the whole wall of a garage with no front door in it', () => {
    expect(garageSpan(3.6, 1.8, false)).not.toBeNull();
    expect(garageSpan(1.5, 0.75, false)).toBeNull();
  });
});

describe('the planted beds', () => {
  it('get the same shrubs every time, all inside a bed', () => {
    const shrubs = bedShrubs(REAL_YARDS);
    expect(shrubs.length).toBeGreaterThan(0);
    expect(bedShrubs(REAL_YARDS)).toEqual(shrubs);
    const beds = REAL_YARDS.flatMap((y) => y.ground).filter((g) => g.s === 'bark').map((g) => Array.from({ length: g.p.length / 2 }, (_, i): [number, number] => [g.p[i * 2], g.p[i * 2 + 1]]));
    expect(shrubs.every((s) => beds.some((b) => pointInRing([s.x, s.z], b)))).toBe(true);
  });
});
