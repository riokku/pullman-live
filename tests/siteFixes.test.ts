import { describe, expect, it } from 'vitest';
import type { MapArea, MapBuilding, MapData, MapRoad } from '../src/data';
import { insideRing, spaceLines } from '../src/parkingLots';
import type { Terrain } from '../src/terrain';
import { addSiteFixes, buildSiteFixes, bushesOffSpaces, ISLAND_CURB_HEIGHT, plantedIslands, SITE_FIXES, siteAisles, siteIslands, type SiteFix, treesOntoIslands } from '../src/siteFixes';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1];

describe('the hand-traced fixes round the shops', () => {
  it('are found in src/sites, each with a name and well-formed outlines and lines', () => {
    expect(SITE_FIXES.length).toBeGreaterThanOrEqual(10);
    for (const fix of SITE_FIXES) {
      expect(fix.name.length).toBeGreaterThan(0);
      const outlines = [...(fix.paved ?? []), ...(fix.islands ?? [])].map((o) => o.p);
      for (const p of outlines) {
        expect(p.length % 2).toBe(0);
        expect(p.length).toBeGreaterThanOrEqual(6);
        for (const v of p) expect(Number.isFinite(v)).toBe(true);
      }
      for (const line of [...(fix.curbs ?? []), ...(fix.aisles ?? []).map((a) => a.p)]) {
        expect(line.length % 2).toBe(0);
        expect(line.length).toBeGreaterThanOrEqual(4);
      }
      for (const a of fix.aisles ?? []) expect(a.w).toBeGreaterThan(0);
    }
  });

  it('stay within Pullman, near the shops they are for', () => {
    for (const fix of SITE_FIXES) {
      for (const lot of fix.paved ?? []) {
        for (const v of lot.p) expect(Math.abs(v)).toBeLessThan(3000);
      }
    }
  });

  it('add their paved ground to the map as closed parking lots, keeping gravel and concrete', () => {
    const map = { areas: [] as MapArea[] };
    const fixes: SiteFix[] = [{ name: 'test', paved: [{ p: rectangle(0, 0, 10, 10) }, { p: rectangle(20, 0, 30, 10), m: 'g' }] }];
    addSiteFixes(map, fixes);
    expect(map.areas).toHaveLength(2);
    expect(map.areas[0].k).toBe('parking');
    expect(map.areas[0].p.slice(-2)).toEqual([0, 0]);
    expect(map.areas[0].p).toHaveLength(10);
    expect(map.areas[1].m).toBe('g');
  });

  it('paint spaces along their aisles inside the lot, with no road drawn and none under a building', () => {
    const fixes: SiteFix[] = [{ name: 'test', paved: [{ p: rectangle(0, 0, 60, 24) }], aisles: [{ p: [0, 12, 60, 12], w: 6 }] }];
    const map = { roads: [] as MapRoad[], areas: [] as MapArea[], buildings: [] as MapBuilding[] };
    addSiteFixes(map, fixes);
    const open = spaceLines(map, siteAisles(fixes));
    expect(open.length).toBeGreaterThan(30);
    expect(map.roads).toHaveLength(0);
    // A building over the east half of the lot takes the spaces there away.
    const built = spaceLines({ ...map, buildings: [{ p: rectangle(30, -5, 70, 30) } as MapBuilding] } as Pick<MapData, 'roads' | 'areas' | 'buildings'>, siteAisles(fixes));
    expect(built.length).toBeLessThan(open.length * 0.6);
    for (const l of built) expect(Math.max(l.x0, l.x1)).toBeLessThan(30);
  });

  it('build islands that stand a curb high over the lot, and curbs along lines', () => {
    const fixes: SiteFix[] = [{ name: 'test', islands: [{ p: rectangle(0, 0, 4, 10), top: 'bark' }], curbs: [[0, 20, 10, 20, 10, 30]] }];
    const group = buildSiteFixes(() => 5, fixes);
    const islands = group.getObjectByName('site-islands') as import('three').Mesh;
    const curbs = group.getObjectByName('site-curbs') as import('three').Mesh;
    const ys = Array.from(islands.geometry.getAttribute('position').array).filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeCloseTo(5 + 0.03 + ISLAND_CURB_HEIGHT);
    expect(Math.min(...ys)).toBeLessThan(5.03);
    expect(curbs.geometry.getAttribute('position').count).toBeGreaterThan(0);
  });
});

describe('planted strips between the rows', () => {
  // A 60 m × 40 m lot with an aisle either side of a strip from z = 17 to z = 23, and spaces on both.
  const fixes: SiteFix[] = [{
    name: 'test',
    paved: [{ p: rectangle(0, 0, 60, 40) }],
    aisles: [{ p: [0, 8, 60, 8], w: 4.5 }, { p: [0, 32, 60, 32], w: 4.5 }],
    islands: [{ p: rectangle(5, 17, 55, 23) }],
  }];
  const map = { roads: [] as MapRoad[], areas: [] as MapArea[], buildings: [] as MapBuilding[] };
  addSiteFixes(map, fixes);
  const lines = spaceLines(map, siteAisles(fixes), siteIslands(fixes));

  it('have the spaces beside them end at the curb, a whole space long', () => {
    const beside = lines.filter((l) => l.x1 > 6 && l.x1 < 54 && l.z1 > 10 && l.z1 < 30);
    expect(beside.length).toBeGreaterThan(30);
    for (const l of beside) {
      expect(Math.min(Math.abs(l.z1 - 17), Math.abs(l.z1 - 23))).toBeLessThan(0.15);
      expect(Math.abs(l.z1 - l.z0)).toBeCloseTo(5, 1);
    }
  });

  it('never have a space line across them', () => {
    for (const l of lines) {
      for (const t of [0, 0.25, 0.5, 0.75, 0.95]) {
        expect(insideRing(l.x0 + (l.x1 - l.x0) * t, l.z0 + (l.z1 - l.z0) * t, siteIslands(fixes)[0])).toBe(false);
      }
    }
  });

  it('take the trees that would stand in the spaces beside them, and leave the others be', () => {
    const trees = [30, 15, 8, 3, 0, 30, 20, 8, 3, 0, 30, 4, 8, 3, 0, 30, 60, 8, 3, 0];
    expect(treesOntoIslands(trees, map, fixes)).toBe(1);
    expect(trees.slice(0, 5)).toEqual([30, 17.9, 8, 3, 0]);
    expect(trees.slice(5)).toEqual([30, 20, 8, 3, 0, 30, 4, 8, 3, 0, 30, 60, 8, 3, 0]);
    expect(plantedIslands(fixes)(30, 17.9)).toBe(true);
  });

  it('take the bushes too, and those left out on the asphalt go', () => {
    const bushes = [30, 15, 1, 1, 0, 30, 4, 1, 1, 0, 30, 60, 1, 1, 0];
    bushesOffSpaces(bushes, map, fixes);
    expect(bushes).toEqual([30, 17.9, 1, 1, 0, 30, 60, 1, 1, 0]);
  });

  it('are sorted out quickly, for all the trees in a town', () => {
    // Every loading of the page does this, so it mustn't go through every island for every tree.
    const trees = Array.from({ length: 50000 }, (_, i) => [(i % 250) * 20 - 2500, Math.floor(i / 250) * 20 - 2000, 8, 3, 0]).flat();
    const started = performance.now();
    treesOntoIslands(trees, map);
    bushesOffSpaces(trees, map);
    // It takes a few hundredths of a second; before, it was over ten seconds.
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('are drawn over exactly their own ground, however their outline bends', () => {
    const terrain = { step: 2, minX: -200, minZ: -200, heightAt: () => 5 } as unknown as Terrain;
    const bent = [0, 0, 20, 0, 20, 10, 16, 10, 16, 4, 4, 4, 4, 10, 0, 10];
    const group = buildSiteFixes(() => 5, [{ name: 'test', islands: [{ p: bent }] }], terrain);
    const at = (group.getObjectByName('site-islands') as import('three').Mesh).geometry.getAttribute('position');
    for (let i = 0; i < at.count; i += 3) {
      const x = (at.getX(i) + at.getX(i + 1) + at.getX(i + 2)) / 3, z = (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / 3;
      expect(x > 4.3 && x < 15.7 && z > 4.3).toBe(false);
    }
  });
});
