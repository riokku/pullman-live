import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { footprint, isStorybookHouse } from '../src/buildings';
import { streetSides } from '../src/curbs';
import type { MapBuilding, MapRoad } from '../src/data';
import { type Driveway, drivewayPlaces, drivewayStretches, fromSurvey } from '../src/driveways';
import { flightSteps, type FrontWalk, frontWalkPlaces, stepsFoot } from '../src/frontWalks';
import { garageDoorPlaces, garageSpan } from '../src/garageDoors';
import { distanceToRing, frontDoor, houseSlots, pointInRing, streetFinder } from '../src/houseKit';
import { distanceToSegment } from '../src/lines';
import { REAL_YARDS, bedShrubs, bushesOffPaving, doorTraced, joinRealWalks, middle, plantsOffDriveways, realDriveways, wallOrDoorAt, withRealPools, yardTraced } from '../src/realYards';
import { SITE_FIXES } from '../src/siteFixes';
import { bulbPlaces } from '../src/turningCircles';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const map = read('map.json') as { roads: MapRoad[]; buildings: MapBuilding[]; turns: number[] };
const treeNumbers = read('trees.json').trees as number[];
const trees = fromSurvey(treeNumbers);
const bushes = fromSurvey(read('bushes.json').bushes as number[]);
const houses = map.buildings.flatMap((b) => {
  const ring = footprint(b.p);
  return isStorybookHouse(b, ring) ? [ring] : [];
});
const rings = map.buildings.map((b) => footprint(b.p)).filter((r) => r.length > 2);
const traced = yardTraced(REAL_YARDS);
map.turns = [...map.turns, ...SITE_FIXES.flatMap((f) => f.turns ?? []).flat()];
const bulbs = bulbPlaces(map, streetSides(map));
const real = realDriveways(REAL_YARDS, map.buildings, map.roads, bulbs);
const wallOrDoor = wallOrDoorAt(map.buildings, REAL_YARDS, map.roads);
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
    expect(houses.filter((r) => !traced(r)).length).toBeGreaterThan(1000);
  });
});

describe('Sunnyside Hill', () => {
  const hill = REAL_YARDS.filter((y) => y.name.startsWith('Sunnyside Hill'));

  it('has both halves traced, split along z = 1100', () => {
    expect(hill).toHaveLength(2);
    const [north, south] = hill.map((y) => houses.filter(yardTraced([y])).map(middle));
    expect(north.length).toBeGreaterThan(700);
    expect(Math.max(...north.map(([, z]) => z))).toBeLessThanOrEqual(1100);
    expect(south.length).toBeGreaterThan(400);
    expect(Math.min(...south.map(([, z]) => z))).toBeGreaterThanOrEqual(1100);
  });
});

describe('the swimming pools seen in the photos', () => {
  const pools = withRealPools([{ p: [0, 0, 1, 0, 1, 1] }]);

  it('are added after the map\'s own', () => {
    expect(pools).toHaveLength(1 + REAL_YARDS.flatMap((y) => y.pools ?? []).length);
    expect(pools.length).toBeGreaterThan(7);
    expect(pools[0].p).toEqual([0, 0, 1, 0, 1, 1]);
  });

  it('lie clear of every building and driveway', () => {
    for (const { p } of pools.slice(1)) {
      for (let i = 0; i < p.length; i += 2) {
        expect(rings.some((r) => near(r, p[i], p[i + 1]) && pointInRing([p[i], p[i + 1]], r))).toBe(false);
        expect([...real, ...rule].some((w) => onWay(w, p[i], p[i + 1]))).toBe(false);
      }
    }
  });
});

describe('real driveways', () => {
  it('give 1110 Indiana its curved drive and no garage door', () => {
    const at1110 = [...real, ...rule].filter((w) => drivewayStretches(w).some((s) => Math.hypot(s.x0 - 465, s.z0 + 720) < 9));
    expect(at1110).toHaveLength(1);
    // One line from curb to curb, no bend sharper than 40 degrees: two halves meeting in a point leave a notch.
    const turns = drivewayStretches(at1110[0]).map((s) => Math.atan2(s.z1 - s.z0, s.x1 - s.x0));
    for (let i = 1; i < turns.length; i++) expect(Math.abs(Math.sin((turns[i] - turns[i - 1]) / 2))).toBeLessThan(Math.sin(Math.PI / 9));
    expect(garageDoorPlaces(at1110, doors, () => 0)).toEqual([]);
  });

  it('reach the curb of the round end of a street, and stop there', () => {
    const near = real.flatMap((w) => bulbs.map((b) => ({ gap: Math.hypot(w.x1 - b.x, w.z1 - b.z) - b.r, w, b })))
      .filter(({ gap, w, b }) => gap < 6 && Math.hypot(w.x0 - b.x, w.z0 - b.z) > b.r);
    expect(near.length).toBeGreaterThan(30);
    // Tucked a touch under the curb; one running in at a slant goes on until its further corner is there too.
    const poking = near.filter(({ gap, w }) => gap < -(w.width ?? 0) / 2);
    expect(poking).toEqual([]);
  });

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
    expect(garages.length).toBeGreaterThan(250);
    // The rest are mostly narrow garage wings where our own front door already stands.
    expect(bare.length).toBeLessThan(garages.length * 0.07);
  });

  it('move trees standing on them to just beside them, and leave nearly all where they were', () => {
    const moved = [...treeNumbers];
    plantsOffDriveways(moved, real, wallOrDoor);
    expect(moved.length).toBe(treeNumbers.length);
    const after = fromSurvey(moved);
    const onOne = (t: { x: number; z: number }) => real.some((w) => Math.hypot(w.x1 - t.x, w.z1 - t.z) < 90 && onWay(w, t.x, t.z));
    expect(after.filter(onOne)).toEqual([]);
    const shifts = trees.map((t, i) => Math.hypot(after[i].x - t.x, after[i].z - t.z)).filter((d) => d > 0);
    expect(shifts.length).toBeLessThan(trees.length * 0.01);
    expect(Math.max(...shifts)).toBeLessThan(7);
  });

  it('never move a tree or bush into a wall or onto a doorstep', () => {
    const inWall: string[] = [];
    for (const [plants, areBushes] of [[treeNumbers, false], [read('bushes.json').bushes as number[], true]] as const) {
      const moved = [...plants];
      plantsOffDriveways(moved, real, wallOrDoor, areBushes);
      const after = fromSurvey(moved);
      fromSurvey([...plants]).forEach((was, i) => {
        const { x, z } = after[i];
        if (x === was.x && z === was.z) return;
        if (rings.some((r) => near(r, x, z) && pointInRing([x, z], r)) || wallOrDoor(x, z)) inWall.push(`${x.toFixed(1)},${z.toFixed(1)}`);
      });
    }
    expect(inWall).toEqual([]);
  });
});

describe('the survey\'s bushes', () => {
  it('go from traced paving, but stay in gravel and on the grass', () => {
    const square = (x: number) => [x, 0, x + 10, 0, x + 10, 10, x, 10];
    const yards = [{ ...REAL_YARDS[0], ground: [{ p: square(0), s: 'asphalt' as const }, { p: square(20), s: 'gravel' as const }] }];
    const [onAsphalt, inGravel, onGrass] = [5, 25, 45].map((x) => [x, 5, 1, 0.8, 0]);
    const left = [...onAsphalt, ...inGravel, ...onGrass];
    bushesOffPaving(left, yards);
    expect(left).toEqual([...inGravel, ...onGrass]);
  });

  it('are nearly all kept', () => {
    const before = read('bushes.json').bushes as number[], left = [...before];
    bushesOffPaving(left, REAL_YARDS);
    expect(left.length).toBeLessThan(before.length);
    expect(left.length).toBeGreaterThan(before.length * 0.98);
  });
});

describe('real front walks', () => {
  const isTraced = doorTraced(REAL_YARDS, map.buildings);
  const ruled: FrontWalk[] = frontWalkPlaces(doors, map.buildings, map.roads, trees, bushes, [...real, ...rule], isTraced);
  const { walks, others } = joinRealWalks(ruled, REAL_YARDS, map.roads, bulbs, isTraced, () => 0);

  it('leave room for a flight of steps down from a high door, and start from its foot', () => {
    const high = ruled.map((w) => ({ ...w, floor: 1.8 }));
    const joinedUp = joinRealWalks(high, REAL_YARDS, map.roads, bulbs, isTraced, () => 0).walks.filter((w) => isTraced(w.x, w.z));
    const flights = joinedUp.filter((w) => flightSteps(w, () => 0) > 0);
    expect(flights.length).toBeGreaterThan(joinedUp.length / 2);
    for (const w of joinedUp) if (w.onward) expect(w.out).toBeGreaterThan(stepsFoot(w, () => 0));
  });

  it('leave high doors their steps where a traced driveway runs right under them', () => {
    const over = ruled.filter((w) => isTraced(w.x, w.z) && real.some((d) => Math.hypot(d.x0 - w.x, d.z0 - w.z) < 40 && onWay(d, w.x + w.nx, w.z + w.nz)));
    expect(over.length).toBeGreaterThan(50);
    const flights = over.filter((w) => flightSteps({ ...w, floor: 1.8 }, () => 0) > 0);
    expect(flights.length).toBeGreaterThan(over.length * 0.7);
  });

  it('are each laid once: joined to a front door, or drawn by themselves', () => {
    const count = REAL_YARDS.flatMap((y) => y.walks).length;
    expect(walks.filter((w) => w.onward).length + others.length).toBe(count);
    expect(walks.filter((w) => w.onward).length).toBeGreaterThan(count / 2);
  });

  it('end near a street or lane, a driveway, a yard surface or another building', () => {
    const far = others.filter(({ p }) => {
      const x = p[p.length - 2], z = p[p.length - 1];
      const patch = REAL_YARDS.some((y) => y.ground.some((g) => g.p.some((_, i) => i % 2 === 0 && Math.hypot(g.p[i] - x, g.p[i + 1] - z) < 6)));
      const street = map.roads.filter((r) => r.k !== 'path').some((r) => r.p.some((_, i) => i % 2 === 0 && i + 3 < r.p.length && distanceToSegment(x, z, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]) < 12))
        || bulbs.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 2);
      return !street && !patch && !rings.some((r) => near(r, x, z) && distanceToRing([x, z], r) < 3) && !real.some((w) => onWay(w, x, z, 4));
    });
    expect(far.map((o) => o.p)).toEqual([]);
  });
});

describe('garage doors on traced driveways', () => {
  it('may use the whole wall of a garage with no front door in it', () => {
    expect(garageSpan(3.6, 1.8, false)).not.toBeNull();
    expect(garageSpan(1.5, 0.75, false)).toBeNull();
  });

  it('stands square over a window it would touch, so no shutter is left beside it', () => {
    // A 10.2 m wall facing south has three places: a window at 1.7 m, the front door at 5.1 m and a window at 8.5 m.
    const { slots, door } = houseSlots(10.2);
    expect([slots, door]).toEqual([3, 1]);
    const ring: [number, number][] = [[0, 0], [10.2, 0], [10.2, -8], [0, -8]];
    const house = { x: 5.1, z: 0, nx: 0, nz: 1, floor: 0.6 };
    const way: Driveway = { x0: 8.1, z0: 0.5, x1: 8.1, z1: 9, width: 3, garageWall: [0, 0, 10.2, 0], garageHouse: ring };
    expect(garageDoorPlaces([way], [house], () => 0).map((g) => g.x)).toEqual([expect.closeTo(8.5)]);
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
