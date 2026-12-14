import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { streetSides } from '../src/curbs';
import type { MapBuilding, MapRoad } from '../src/data';
import { SURFACES, SURFACE_SHARES, drivewayGeometry, drivewayPlaces, drivewaySurface, fromSurvey, type Driveway, type DrivewaySurface } from '../src/driveways';
import type { Terrain } from '../src/terrain';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8'));
const map = read('map.json') as { roads: MapRoad[]; buildings: MapBuilding[] };

/** How often each surface turns up among `n` made-up driveway ends. */
function tally(country: boolean, n = 4000): Record<DrivewaySurface, number> {
  const counts = { concrete: 0, asphalt: 0, gravel: 0 };
  for (let i = 0; i < n; i++) counts[drivewaySurface({ x1: (i % 97) * 13, z1: Math.floor(i / 97) * 17 }, country)]++;
  return counts;
}

describe('what driveways are made of', () => {
  it('is the same every time for the same driveway', () => {
    const way = { x1: 123.4, z1: -56.7 };
    expect(drivewaySurface(way, false)).toBe(drivewaySurface(way, false));
    expect(drivewaySurface(way, true)).toBe(drivewaySurface(way, true));
  });

  it('is mostly concrete in town, with some asphalt and no gravel', () => {
    const counts = tally(false);
    expect(counts.gravel).toBe(0);
    expect(counts.concrete / 4000).toBeCloseTo(SURFACE_SHARES.town.concrete, 1);
    expect(counts.asphalt / 4000).toBeCloseTo(SURFACE_SHARES.town.asphalt, 1);
  });

  it('is mostly gravel out in the country', () => {
    const counts = tally(true);
    expect(counts.gravel / 4000).toBeCloseTo(SURFACE_SHARES.country.gravel, 1);
    expect(counts.gravel).toBeGreaterThan(counts.concrete + counts.asphalt);
  });

  it('gives the town a mix: mostly concrete, a good share of asphalt, and gravel off the country roads', () => {
    const ways = drivewayPlaces(map.buildings, map.roads, fromSurvey(read('trees.json').trees), fromSurvey(read('bushes.json').bushes), streetSides(map));
    const count = (s: DrivewaySurface) => ways.filter((w) => w.surface === s).length;
    expect(count('concrete')).toBeGreaterThan(ways.length * 0.6);
    expect(count('asphalt')).toBeGreaterThan(ways.length * 0.15);
    expect(count('gravel')).toBeGreaterThan(50);
    expect(count('gravel')).toBeLessThan(ways.length * 0.1);
    // Without the streets' sides, every driveway counts as in town.
    expect(drivewayPlaces(map.buildings, map.roads, [], []).some((w) => w.surface === 'gravel')).toBe(false);
  });
});

describe("the driveways' surface", () => {
  const flat: Pick<Terrain, 'step' | 'heightAt'> = { step: 2, heightAt: () => 0 };
  const way = (x: number, surface?: DrivewaySurface): Driveway => ({ x0: x, z0: 0, x1: x, z1: 8, ...(surface ? { surface } : {}) });

  it('draws each surface with its own material, concrete first, then asphalt, then gravel', () => {
    const geometry = drivewayGeometry([way(0, 'gravel'), way(10, 'concrete'), way(20, 'asphalt'), way(30, 'gravel'), way(40)], flat as Terrain);
    expect(geometry.groups.map((g) => SURFACES[g.materialIndex!])).toEqual(['concrete', 'asphalt', 'gravel']);
    // Together the groups cover every triangle, once.
    const total = geometry.getIndex()!.count;
    expect(geometry.groups.reduce((sum, g) => sum + g.count, 0)).toBe(total);
    expect(geometry.groups[0].start).toBe(0);
    for (let i = 1; i < geometry.groups.length; i++) expect(geometry.groups[i].start).toBe(geometry.groups[i - 1].start + geometry.groups[i - 1].count);
    // Two concrete (one said, one by default) take twice the triangles of the one asphalt.
    expect(geometry.groups[0].count).toBe(2 * geometry.groups[1].count);
  });

  it('has nothing to draw with no driveways', () => {
    expect(drivewayGeometry([], flat as Terrain).groups).toEqual([]);
  });
});
