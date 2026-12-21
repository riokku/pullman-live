import { describe, expect, it } from 'vitest';
import type { MapArea, MapBuilding, MapData, MapRoad } from '../src/data';
import { spaceLines } from '../src/parkingLots';
import { addSiteFixes, buildSiteFixes, ISLAND_CURB_HEIGHT, SITE_FIXES, siteAisles, type SiteFix } from '../src/siteFixes';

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
