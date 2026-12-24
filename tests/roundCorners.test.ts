import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bulbOutPlaces } from '../src/bulbOuts';
import { cornerSurface } from '../src/cornerPaving';
import { inPavedGap } from '../src/crossingIslands';
import { buildCurbs, streetSides } from '../src/curbs';
import type { MapData, MapRoad } from '../src/data';
import { distanceToSegment, SpatialGrid } from '../src/lines';
import { sidewalkLines } from '../src/neighbourhoodSidewalks';
import { plantingStripPlaces } from '../src/plantingStrips';
import { allMarkings, crosswalkMarkings, StreetFinder } from '../src/roadMarkings';
import { arc, CornerFinder, oldCorner, RADIUS, roundCorners } from '../src/roundCorners';
import { joinStreets } from '../src/streetJoins';
import { trunksOf } from '../src/streetLightPoles';
import { streetTreePlaces } from '../src/streetTrees';
import { lightBehindCorner, signalBehindCorner, townCorners } from '../src/townCorners';
import { signalPoles } from '../src/trafficLights';
import { bulbPlaces } from '../src/turningCircles';
import { asphalt, curbsAcross, FLAT } from './roadScraps';

const road = (p: number[], more: Partial<MapRoad> = {}): MapRoad => ({ k: 'minor', w: 7, p, ...more }) as MapRoad;
const CURBED = { left: 'y', right: 'y' } as const;
const nothing = { buildings: [] };
/** A street running east, met half way along by one from the south (far from downtown). */
const T = [road([1000, 0, 1050, 0, 1100, 0]), road([1050, 0, 1050, 60])];

describe('rounded corners', () => {
  it('rounds both corners of a T, touching both streets, and not the far side', () => {
    const { corners, square } = roundCorners(T, [CURBED, CURBED], nothing);
    expect(corners).toHaveLength(2);
    expect(square).toBe(0);
    for (const c of corners) {
      expect(c.r).toBe(RADIUS.homes);
      expect(c.z).toBeCloseTo(3.5 + c.r);
      expect(Math.abs(c.x - 1050)).toBeCloseTo(3.5 + c.r);
      expect(c.curb && c.walk).toBe(true);
    }
  });

  it('rounds all four corners of a skewed crossing, each circle just touching both edges', () => {
    const streets = [road([1000, 0, 1050, 0, 1100, 0]), road([1020, -40, 1050, 0, 1080, 40], { k: 'major', w: 12 })];
    const { corners } = roundCorners(streets, [CURBED, CURBED], nothing);
    expect(corners).toHaveLength(4);
    for (const c of corners) streets.forEach(({ p, w }) => {
      const away = Math.min(...[2, 4].map((i) => distanceToSegment(c.x, c.z, p[i - 2], p[i - 1], p[i], p[i + 1])));
      expect(away - w / 2).toBeCloseTo(c.r, 1);
    });
  });

  it('leaves a street that only carries on alone, and bridges', () => {
    expect(roundCorners([road([1000, 0, 1050, 0]), road([1050, 0, 1100, 3])], [CURBED, CURBED], nothing).corners).toHaveLength(0);
    expect(roundCorners([T[0], { ...T[1], b: 1 }], [CURBED, CURBED], nothing).corners).toHaveLength(0);
  });

  it('draws a smaller curve where a house or a tree is close, and none where there is no room', () => {
    const house = (from: number) => ({ p: [1050 + from, from, 1080, from, 1080, 40, 1050 + from, 40] }) as MapData['buildings'][number];
    const right = (c: { x: number }) => c.x > 1050;
    const tight = roundCorners(T, [CURBED, CURBED], { buildings: [house(6)] }).corners.find(right);
    expect(tight === undefined || tight.r < RADIUS.homes).toBe(true);
    expect(roundCorners(T, [CURBED, CURBED], { buildings: [house(3.6)] }).corners.some(right)).toBe(false);
    const tree = { x: 1054.3, z: 4.3 }, byTree = roundCorners(T, [CURBED, CURBED], { buildings: [], posts: [tree] }).corners.find(right);
    if (byTree) expect(Math.hypot(tree.x - byTree.x, tree.z - byTree.z)).toBeLessThan(byTree.r - 0.25);
  });

  it('has no curb or sidewalk on a country road', () => {
    const none = { left: 'n', right: 'n' } as const, { corners } = roundCorners(T, [none, none], nothing);
    expect(corners).toHaveLength(2);
    expect(corners.some((c) => c.curb || c.walk)).toBe(false);
  });

  it('moves what stood on the new asphalt back behind the curb, and nothing else', () => {
    const finder = new CornerFinder(roundCorners(T, [CURBED, CURBED], nothing).corners);
    const moved = finder.stepBack({ x: 1054.5, z: 4.5, heading: 1 }, 0.75), c = finder.at(1054.5, 4.5)!;
    expect(Math.hypot(moved.x - c.x, moved.z - c.z)).toBeCloseTo(c.r - 0.75);
    expect(moved.heading).toBe(1);
    const far = { x: 1075, z: 4.5 };
    expect(finder.stepBack(far, 0.75)).toBe(far);
  });

  it('carries a crosswalk on to the curve', () => {
    const finder = new CornerFinder(roundCorners(T, [CURBED, CURBED], nothing).corners);
    // Two lines across the side street, 5.5 m from the middle of the main one.
    const across = (corners?: CornerFinder) => crosswalkMarkings({ x: 1050, z: 7, s: 'l' } as never, new StreetFinder(T), corners).map(({ p }) => Math.hypot(p[2] - p[0], p[3] - p[1]));
    const before = across(), after = across(finder);
    expect(before[0]).toBeCloseTo(6.4);
    expect(Math.max(...after)).toBeGreaterThan(8);
    expect(Math.max(...after)).toBeLessThan(6.4 + 2 * RADIUS.homes);
  });
});

describe('rounded corners through the whole town', () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
  const trees = JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] };
  const sides = streetSides(map), bulbs = bulbPlaces(map, sides), drawn = joinStreets(map.roads);
  const trunks = [...trunksOf(trees.trees), ...streetTreePlaces(map.roads)];
  const { corners, square } = townCorners(map, sides, bulbs, [...bulbOutPlaces(map.roads, map.buildings), ...plantingStripPlaces(map.roads)], trunks);

  it('rounds nearly all of them, and counts those it leaves square', () => {
    expect(corners.corners.length).toBeGreaterThan(1250);
    expect(square).toBeLessThan(220);
  });

  it('keeps every corner off the buildings and tree trunks', () => {
    const walls = new SpatialGrid<readonly number[]>(50);
    for (const { p } of map.buildings) walls.add(Math.min(...p.filter((_, i) => i % 2 === 0)), Math.min(...p.filter((_, i) => i % 2)), Math.max(...p.filter((_, i) => i % 2 === 0)), Math.max(...p.filter((_, i) => i % 2)), p);
    for (const c of corners.corners) {
      for (const { x, z } of [oldCorner(c), ...arc(c, c.r), ...arc(c, c.r - 0.25)]) {
        for (const p of walls.at(x, z)) expect(inside(p, x, z)).toBe(false);
      }
    }
    expect(trunks.filter((t) => corners.at(t.x, t.z, 0.25))).toEqual([]);
  });

  it('has no curb across the asphalt, straight or curved', () => {
    const round = { corners, streetTop: () => 0.3 };
    const curbs = buildCurbs({ roads: drawn }, FLAT, sides, bulbs, inPavedGap, round);
    const streets = asphalt(drawn), onAsphalt = (x: number, z: number) => streets(x, z) || !!corners.at(x, z, -0.02);
    // (No more than before: thin points of strips and short stubs at odd angles.)
    expect(curbsAcross(curbs, onAsphalt, 1.5).length).toBeLessThanOrEqual(5);
  }, 30_000);

  it('leaves no sliver of the old corner out in the street', () => {
    const streets = asphalt(drawn);
    const slivers = corners.corners.filter((c) => {
      const old = oldCorner(c), away = Math.hypot(old.x - c.x, old.z - c.z), ux = (old.x - c.x) / away, uz = (old.z - c.z) / away;
      let land = 0;
      for (let along = c.r - away; along <= 3; along += 0.15) for (let aside = -2; aside <= 2; aside += 0.15) {
        const x = old.x + ux * along - uz * aside, z = old.z + uz * along + ux * aside;
        if (Math.hypot(x - c.x, z - c.z) > c.r + 0.05 && !corners.at(x, z) && !streets(x, z)) land++;
      }
      return land > 3;
    });
    // (Two are by thin notches the streets' own strips have where they bend sharply, corner or not.)
    expect(slivers.length).toBeLessThanOrEqual(2);
  }, 30_000);

  it('joins the curved sidewalks to the straight ones without a gap', () => {
    const lines = sidewalkLines(drawn, sides, bulbs, corners).map((l) => l.p);
    const ends = lines.flatMap((p) => [[p[0], p[1]], [p[p.length - 2], p[p.length - 1]]]);
    const loose = corners.walks().flatMap((p) => [[p[0], p[1]], [p[p.length - 2], p[p.length - 1]]]).filter(([x, z]) => ends.filter(([a, b]) => Math.hypot(a - x, b - z) < 0.3).length < 2);
    expect(loose.length).toBeLessThan(corners.walks().length * 0.03);
  });

  it('faces every corner up, lying on the streets it joins', () => {
    const drawnStreet = (i: number) => ({ road: map.roads[i], colour: new THREE.Color(), seed: 0, lift: 0.3 });
    for (const c of corners.corners) {
      const { points, triangles } = cornerSurface(c, drawnStreet(c.a.road), drawnStreet(c.b.road), { at: () => 0.3 }, FLAT);
      // (Twice `OVER` at most: these streets go on under the whole corner, so its outer edge is raised too.)
      for (const p of points) expect(Math.abs(p.y - 0.3)).toBeLessThan(0.031);
      for (let t = 0; t < triangles.length; t += 3) {
        const [a, b, d] = [0, 1, 2].map((k) => points[triangles[t + k]]);
        expect((b.x - a.x) * (d.z - a.z) - (b.z - a.z) * (d.x - a.x)).toBeLessThan(0);
      }
    }
  });

  it('leaves no paint or signal pole off its street', () => {
    const streets = asphalt(drawn), markings = allMarkings(drawn, map.crossings ?? [], map.stops ?? [], corners);
    const before = allMarkings(drawn, map.crossings ?? [], map.stops ?? []);
    const off = (all: typeof markings) => all.filter(({ p }) => [0, p.length - 2].some((i) => !streets(p[i], p[i + 1]) && !corners.at(p[i], p[i + 1], 0.05))).length;
    expect(off(markings)).toBeLessThanOrEqual(off(before));
    for (const pole of signalPoles(map)) {
      const moved = signalBehindCorner(pole, corners);
      expect(corners.at(moved.x, moved.z)).toBeNull();
      expect(moved.reach).toBeGreaterThanOrEqual(pole.reach - 1);
    }
  });

  it('moves a street light with its pole', () => {
    const c = corners.corners[0], { x, z } = oldCorner(c, -0.1);
    const light = lightBehindCorner({ x: x + 1, z, pole: { x, z, heading: 0 } }, corners);
    expect(light.x - light.pole!.x).toBeCloseTo(1);
    expect(corners.at(light.pole!.x, light.pole!.z)).toBeNull();
  });
});

function inside(p: readonly number[], x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
  return odd;
}
