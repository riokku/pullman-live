import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CURB_WIDTH, streetSides, type StreetSides } from '../src/curbs';
import type { MapData, MapRoad } from '../src/data';
import { BEHIND_CURB_WIDTH, PATH_WIDTH } from '../src/neighbourhoodSidewalks';
import { addSiteFixes, plantedIslands } from '../src/siteFixes';
import { bushesOffStreets, treesOffStreets, TRUNK_BEHIND } from '../src/streetTrunks';
import { bulbPlaces } from '../src/turningCircles';

/** A street running east along z = 0, 8 m wide: a sidewalk behind its north (left) curb, a bare curb on the south. */
const STREET = { k: 'minor', w: 8, p: [500, 0, 700, 0] } as MapRoad;
const SIDES: StreetSides = { left: 'y', right: 's' };
const tree = (x: number, z: number) => [x, z, 9, 3, 0];

describe('trees standing in the street', () => {
  it('step straight back behind the curb, or behind the sidewalk where there is one', () => {
    const trees = [...tree(550, -3.5), ...tree(560, 3.5), ...tree(570, -12), ...tree(580, 12)];
    expect(treesOffStreets(trees, { roads: [STREET], buildings: [] }, [SIDES])).toBe(2);
    expect(trees[0]).toBe(550);
    expect(trees[1]).toBeCloseTo(-(4 + CURB_WIDTH + BEHIND_CURB_WIDTH + TRUNK_BEHIND));
    expect(trees[6]).toBeCloseTo(4 + CURB_WIDTH + TRUNK_BEHIND);
    expect(trees.slice(10)).toEqual([...tree(570, -12), ...tree(580, 12)]);
  });

  it('stay where they are on a planted island, and where a house is in the way', () => {
    const house = { p: [540, -20, 560, -20, 560, -5, 540, -5], h: 6, k: 'house' } as MapData['buildings'][number];
    const trees = [...tree(550, -3.5), ...tree(600, 3)], before = [...trees];
    expect(treesOffStreets(trees, { roads: [STREET], buildings: [house] }, [SIDES], [], (x) => x === 600)).toBe(0);
    expect(trees).toEqual(before);
  });

  it('are nearly all cleared from the real streets, by a short step each', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addSiteFixes(map);
    const sides = streetSides(map), bulbs = bulbPlaces(map, sides), kept = plantedIslands();
    const before = (JSON.parse(readFileSync('public/data/trees.json', 'utf8')) as { trees: number[] }).trees, trees = [...before];
    const moved = treesOffStreets(trees, map, sides, bulbs, kept);
    expect(moved).toBeGreaterThan(1200);
    // Few enough that the town's trees are still where the survey found them.
    expect(moved).toBeLessThan((before.length / 5) * 0.03);
    // Once is enough: none that moved has to move again.
    expect(treesOffStreets(trees, map, sides, bulbs, kept)).toBe(0);
  });
});

describe('bushes on the sidewalks and curbs', () => {
  const bush = (x: number, z: number) => [x, z, 1.2, 0.8, 0];

  it('step back clear of the sidewalk by their own spread, off a mapped sidewalk too', () => {
    const walk = { k: 'path', f: 1, w: 2, p: [500, 40, 700, 40] } as MapRoad;
    const bushes = [...bush(550, -5), ...bush(560, 4.2), ...bush(570, 40.5), ...bush(580, 20)];
    expect(bushesOffStreets(bushes, { roads: [STREET, walk], buildings: [] }, [SIDES, null])).toEqual({ moved: 3, gone: 0 });
    expect(bushes[1]).toBeCloseTo(-(4 + CURB_WIDTH + BEHIND_CURB_WIDTH + 0.8));
    expect(bushes[6]).toBeCloseTo(4 + CURB_WIDTH + 0.8);
    expect(bushes[11]).toBeCloseTo(40 + PATH_WIDTH / 2 + 0.8);
    expect(bushes.slice(15)).toEqual(bush(580, 20));
  });

  it('are taken away out on the asphalt, where the survey saw a parked car', () => {
    const bushes = [...bush(550, 2.5), ...bush(560, 12)];
    expect(bushesOffStreets(bushes, { roads: [STREET], buildings: [] }, [SIDES])).toEqual({ moved: 0, gone: 1 });
    expect(bushes).toEqual(bush(560, 12));
  });

  it('are cleared all over town, and few are lost', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addSiteFixes(map);
    const sides = streetSides(map), bulbs = bulbPlaces(map, sides), kept = plantedIslands();
    const { bushes } = JSON.parse(readFileSync('public/data/bushes.json', 'utf8')) as { bushes: number[] }, count = bushes.length / 5;
    const { moved, gone } = bushesOffStreets(bushes, map, sides, bulbs, kept);
    expect(moved).toBeGreaterThan(1000);
    expect(moved).toBeLessThan(count * 0.02);
    expect(gone).toBeLessThan(60);
    expect(bushesOffStreets(bushes, map, sides, bulbs, kept)).toEqual({ moved: 0, gone: 0 });
  });
});
