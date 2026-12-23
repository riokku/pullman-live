import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapData, MapRoad } from '../src/data';
import { buildCurbs, CURB_HEIGHT, streetSides } from '../src/curbs';
import { offsetLine } from '../src/lines';
import type { Terrain } from '../src/terrain';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { sidewalkSides } from '../tools/sidewalks.mjs';

const street = (p: number[], extra: Partial<MapRoad> = {}): MapRoad => ({ k: 'minor', w: 8, p, ...extra });
const house = (x: number, z: number): MapBuilding => ({ p: [x - 4, z - 4, x + 4, z - 4, x + 4, z + 4, x - 4, z + 4], h: 5, k: 'house' });
const flat = { heightAt: () => 10, step: 4 } as unknown as Terrain;

describe('sidewalkSides (reading OpenStreetMap tags)', () => {
  it('reads both, one side, none and separate', () => {
    expect(sidewalkSides({ sidewalk: 'both' })).toBe('yy');
    expect(sidewalkSides({ sidewalk: 'left' })).toBe('yn');
    expect(sidewalkSides({ sidewalk: 'right' })).toBe('ny');
    expect(sidewalkSides({ sidewalk: 'no' })).toBe('nn');
    expect(sidewalkSides({ sidewalk: 'separate' })).toBe('ss');
    expect(sidewalkSides({ 'sidewalk:both': 'separate' })).toBe('ss');
  });

  it('lets a side tag override, and marks untagged sides unknown', () => {
    expect(sidewalkSides({ sidewalk: 'both', 'sidewalk:right': 'no' })).toBe('yn');
    expect(sidewalkSides({ 'sidewalk:left': 'separate' })).toBe('s?');
    expect(sidewalkSides({ highway: 'residential' })).toBeUndefined();
  });
});

describe('streetSides', () => {
  it('follows the tags where there are some', () => {
    const [sides] = streetSides({ roads: [street([0, 0, 100, 0], { sw: 'yn' })], buildings: [] });
    expect(sides).toEqual({ left: 'y', right: 'n' });
  });

  it('gives paths and service roads none', () => {
    expect(streetSides({ roads: [street([0, 0, 100, 0], { k: 'path', w: 2 }), street([0, 0, 50, 0], { k: 'service', w: 4.5 })], buildings: [] })).toEqual([null, null]);
  });

  it('finds a sidewalk mapped as its own path alongside', () => {
    // Looking east along +x, left is north (-z).
    const sidewalk = street([0, -9, 100, -9], { k: 'path', w: 2, f: 1 });
    const [sides] = streetSides({ roads: [street([0, 0, 100, 0]), sidewalk], buildings: [] });
    expect(sides!.left).toBe('s');
    expect(sides!.right).toBe('n');
  });

  it('gives a side lined with houses a sidewalk, and an empty country side none', () => {
    const homes = [10, 35, 60, 85].map((x) => house(x, 20));
    const [sides] = streetSides({ roads: [street([0, 0, 100, 0])], buildings: homes });
    expect(sides).toEqual({ left: 'n', right: 'y' });
  });
});

describe('buildCurbs', () => {
  const curbHeights = (map: Pick<MapData, 'roads'>, sides = streetSides({ ...map, buildings: [] })) => {
    const positions = buildCurbs(map, flat, sides).geometry.getAttribute('position');
    const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    for (let i = 0; i < positions.count; i++) { xs.push(positions.getX(i)); ys.push(positions.getY(i)); zs.push(positions.getZ(i)); }
    return { xs, ys, zs };
  };

  it('stands a curb above the street on each side with a sidewalk', () => {
    const { ys } = curbHeights({ roads: [street([0, 0, 40, 0], { sw: 'yy' })] });
    expect(ys.length).toBeGreaterThan(0);
    expect(Math.max(...ys)).toBeCloseTo(10 + 0.29 + CURB_HEIGHT, 5);
  });

  it('leaves a gap where a side street meets it, on that side only', () => {
    // The side street runs south (+z) from the main street: the main street's right side.
    const { xs, zs } = curbHeights({ roads: [street([0, 0, 100, 0], { sw: 'yy' }), street([50, 0, 50, 60], { sw: 'nn' })] });
    const right = xs.filter((_, i) => zs[i] > 0), left = xs.filter((_, i) => zs[i] < 0);
    expect(right.some((x) => x > 47 && x < 53)).toBe(false);
    expect(right.some((x) => x < 40) && right.some((x) => x > 60)).toBe(true);
    expect(left.some((x) => x > 47 && x < 53)).toBe(true);
  });

  it('puts none on bridges, or where there is no sidewalk', () => {
    expect(curbHeights({ roads: [street([0, 0, 40, 0], { sw: 'yy', b: 1 })] }).ys).toEqual([]);
    expect(curbHeights({ roads: [street([0, 0, 40, 0], { sw: 'nn' })] }).ys).toEqual([]);
  });
});

describe('offsetLine', () => {
  it('moves a line to its left and right', () => {
    expect(offsetLine([0, 0, 10, 0], 2, -1)).toEqual([0, -2, 10, -2]);
    expect(offsetLine([0, 0, 10, 0], 2, 1)).toEqual([0, 2, 10, 2]);
  });
});

describe('where a curb is broken', () => {
  const both = { left: 'y', right: 'y' } as const;
  const tops = (roads: MapRoad[], paved?: (x: number, z: number) => boolean) => {
    const at = buildCurbs({ roads }, { heightAt: () => 10, step: 60 } as unknown as Terrain, [both, null], [], paved).geometry.getAttribute('position');
    return Array.from({ length: at.count }, (_, i) => ({ x: at.getX(i), z: at.getZ(i) }));
  };

  it('stops right at the edges of a street that crosses between two of its points', () => {
    const curb = tops([street([0, 0, 30, 0]), street([15, -20, 15, 20])]);
    expect(curb.filter((p) => p.x > 11.1 && p.x < 18.9)).toEqual([]);
    expect(Math.max(...curb.filter((p) => p.x < 15).map((p) => p.x))).toBeCloseTo(11, 0);
    expect(Math.min(...curb.filter((p) => p.x > 15).map((p) => p.x))).toBeCloseTo(19, 0);
  });

  it('leaves out a gap that is really road', () => {
    const curb = tops([street([0, 0, 30, 0])], (x, z) => z > 0 && Math.abs(x - 15) < 5);
    expect(curb.some((p) => p.z > 0 && Math.abs(p.x - 15) < 4.8)).toBe(false);
    expect(curb.some((p) => p.z < 0 && Math.abs(p.x) < 31)).toBe(true);
  });
});
