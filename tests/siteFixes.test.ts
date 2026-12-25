import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BridgeDecks, bridgeLayout, bridgeSpans } from '../src/bridges';
import type { MapArea, MapBuilding, MapData, MapRoad } from '../src/data';
import { insideRing, spaceLines } from '../src/parkingLots';
import { streetSides } from '../src/curbs';
import { bulbPlaces } from '../src/turningCircles';
import type { Terrain } from '../src/terrain';
import { addSiteFixes, buildSiteFixes, bushesOffSpaces, dropFalseTrees, folded, ISLAND_CURB_HEIGHT, markEvergreens, offConcrete, plantedIslands, SITE_FIXES, siteAisles, siteIslands, type SiteFix, treesOffNewRoofs, treesOntoIslands } from '../src/siteFixes';

const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1];

describe('a bridge that ends sooner than the map has it', () => {
  it('is cut back, and the street leading onto it runs on through the old end', () => {
    const roads = [{ k: 'minor', w: 8, b: 1, p: [0, 0, 20, 0, 40, 0] }, { k: 'minor', w: 8, p: [40, 0, 60, 0] }] as MapRoad[];
    addSiteFixes({ areas: [], roads }, [{ name: 'test', bridgeEnds: [[40, 0, 32, 0]] }]);
    expect(roads.map((r) => r.p)).toEqual([[0, 0, 20, 0, 32, 0], [32, 0, 40, 0, 60, 0]]);
  });

  it('is really on the map', () => {
    const { roads } = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    for (const [x, z] of SITE_FIXES.flatMap((f) => f.bridgeEnds ?? [])) {
      expect(roads.some((r) => r.b === 1 && [0, r.p.length - 2].some((i) => r.p[i] === x && r.p[i + 1] === z))).toBe(true);
    }
  });
});

describe('a round street end the map leaves out', () => {
  it('is drawn like the others, at the end of its street', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addSiteFixes(map);
    const bulbs = bulbPlaces(map, streetSides(map));
    for (const [x, z] of SITE_FIXES.flatMap((f) => f.turns ?? [])) {
      expect(bulbs.some((b) => b.x === x && b.z === z && b.r > 9), `${x}, ${z}`).toBe(true);
    }
  });
});

describe('a footbridge out of an upper floor', () => {
  it('starts that high above the ground, meets the ground at its other end, and stands on no piers of its own', () => {
    const roads = [{ k: 'path', w: 2, b: 1, p: [0, 0, 40, 0] }] as MapRoad[];
    addSiteFixes({ areas: [], roads }, [{ name: 'test', bridgeRises: [[0, 0, 8]] }]);
    const [span] = bridgeSpans({ roads, areas: [], buildings: [] } as unknown as MapData, () => 5);
    expect([span.h0, span.h1]).toEqual([13, 5]);
    const pieces = bridgeLayout(span, () => 5);
    expect(pieces.filter((p) => p.piece === 'pier')).toEqual([]);
    expect(pieces.filter((p) => p.piece === 'abutment').map((p) => p.x)).toEqual([40]);
    // Someone setting out from the building's end is up on the deck, not on the ground under it.
    expect(new BridgeDecks([span], 0).at(0, 0, 5)).toBeCloseTo(13 + span.lift);
  });

  it('is really on the map', () => {
    const { roads } = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    for (const [x, z] of SITE_FIXES.flatMap((f) => f.bridgeRises ?? [])) {
      expect(roads.some((r) => r.b === 1 && [0, r.p.length - 2].some((i) => r.p[i] === x && r.p[i + 1] === z))).toBe(true);
    }
  });
});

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

  it('trace islands that keep off the streets, never cross themselves and all run the same way round', () => {
    const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
    const side = (p: readonly number[], a: number, b: number, c: number) => Math.sign((p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]));
    // The big lots, traced point by point: the shops' own small islands came first, by other means.
    const lots = SITE_FIXES.filter((f) => /\blots?\b/i.test(f.name) && (f.islands?.length ?? 0) >= 8);
    expect(lots.length).toBeGreaterThanOrEqual(6);
    for (const { name, islands = [] } of lots) {
      for (const { p } of islands) {
        const at = `${name}, island at ${p[0]}, ${p[1]}`;
        const n = p.length;
        let area = 0;
        for (let i = 0; i < n; i += 2) area += p[i] * p[(i + 3) % n] - p[(i + 2) % n] * p[i + 1];
        expect(area, at).toBeGreaterThan(0);
        for (let i = 0; i < n; i += 2) {
          for (let j = i + 4; j < n; j += 2) {
            const i2 = (i + 2) % n, j2 = (j + 2) % n;
            if (j2 === i) continue;
            expect(side(p, i, i2, j) * side(p, i, i2, j2) < 0 && side(p, j, j2, i) * side(p, j, j2, i2) < 0, at).toBe(false);
          }
        }
        for (const road of map.roads) {
          if (road.k === 'path') continue;
          for (let r = 2; r < road.p.length; r += 2) {
            const [ax, az, bx, bz] = road.p.slice(r - 2, r + 2);
            if (Math.min(ax, bx) > p[0] + 90 || Math.max(ax, bx) < p[0] - 90 || Math.min(az, bz) > p[1] + 90 || Math.max(az, bz) < p[1] - 90) continue;
            for (let i = 0; i < n; i += 2) {
              const t = Math.max(0, Math.min(1, ((p[i] - ax) * (bx - ax) + (p[i + 1] - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
              const clear = Math.hypot(p[i] - ax - t * (bx - ax), p[i + 1] - az - t * (bz - az)) - road.w / 2;
              if (clear < 0) expect.fail(`${at} stands ${-clear} m into a street`);
            }
          }
        }
      }
    }
  });

  it('take away the trees the survey found on roofs newer than the map, and no others', () => {
    const trees = [5, 5, 9, 3, 0, 15, 5, 9, 3, 1, 9, 9, 4, 2, 0];
    treesOffNewRoofs(trees, [{ name: 'test', newRoofs: [rectangle(0, 0, 10, 10)] }]);
    expect(trees).toEqual([15, 5, 9, 3, 1]);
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

  it('paint no spaces on a yard, however well a lane runs through it', () => {
    const aisles = [{ p: [0, 12, 60, 12], w: 6 }];
    const count = (yard?: true) => {
      const fixes: SiteFix[] = [{ name: 'test', paved: [{ p: rectangle(0, 0, 60, 24), m: 'c', yard }], aisles }];
      const map = { roads: [] as MapRoad[], areas: [] as MapArea[] };
      addSiteFixes(map, fixes);
      return spaceLines(map, siteAisles(fixes)).length;
    };
    expect(count()).toBeGreaterThan(30);
    expect(count(true)).toBe(0);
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

  it('leave no line or two on their own past their ends, but keep a proper row there', () => {
    const past = (from: number) => spaceLines(map, siteAisles(fixes), [rectangle(from, 11, 55, 29)]).filter((l) => l.x0 < from && l.z0 < 20);
    // Room for a line or two: not a row of spaces, so none are painted.
    expect(past(7).filter((l) => l.z1 > l.z0)).toEqual([]);
    // Room for a whole row: it stays.
    expect(past(25).filter((l) => l.z1 > l.z0).length).toBeGreaterThan(5);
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

  it('clear the bushes off paved ground the photos show bare, and leave the rest', () => {
    const paved = [{ p: rectangle(0, 0, 10, 10) }];
    const bushes = [5, 5, 1, 1, 0, 15, 5, 1, 1, 0];
    bushesOffSpaces(bushes, { areas: [] }, [{ name: 'yard', paved }]);
    expect(bushes.length).toBe(10);
    bushesOffSpaces(bushes, { areas: [] }, [{ name: 'yard', paved, bare: true }]);
    expect(bushes).toEqual([15, 5, 1, 1, 0]);
    // A concrete walk beside it is bare too.
    bushesOffSpaces(bushes, { areas: [] }, [{ name: 'yard', paved, bare: true, islands: [{ p: rectangle(12, 0, 18, 10), top: 'concrete' }] }]);
    expect(bushes).toEqual([]);
  });

  it('lose the trees the photos show to be something else', () => {
    const trees = [30, 15, 8, 3, 0, 33, 15, 8, 3, 0];
    dropFalseTrees(trees, [{ name: 'sign', notTrees: [[30.4, 14.8]] }]);
    expect(trees).toEqual([33, 15, 8, 3, 0]);
  });

  it('are evergreens where the photos show them so', () => {
    const trees = [30, 15, 8, 3, 0, 33, 15, 8, 3, 0];
    markEvergreens(trees, [{ name: 'firs', evergreens: [[30.4, 14.8]] }]);
    expect(trees).toEqual([30, 15, 8, 3, 1, 33, 15, 8, 3, 0]);
    markEvergreens(trees, [{ name: 'spruces', spruces: [[33, 15]] }]);
    expect(trees).toEqual([30, 15, 8, 3, 1, 33, 15, 8, 3, 2]);
    markEvergreens(trees, [{ name: 'birches', leafy: [[30, 15]] }]);
    expect(trees).toEqual([30, 15, 8, 3, 0, 33, 15, 8, 3, 2]);
  });

  it('leave a drive bare of asphalt where its lot is all concrete, and nowhere else', () => {
    const lot = rectangle(9.5, -5, 20.5, 5);
    expect(offConcrete([0, 0, 30, 0], [])).toEqual([[0, 0, 30, 0]]);
    expect(offConcrete([0, 20, 30, 20], [lot])).toEqual([[0, 20, 30, 20]]);
    const [before, after, ...more] = offConcrete([0, 0, 15, 0, 30, 0], [lot]);
    expect([before[0], before.at(-2), after[0], after.at(-2), more.length]).toEqual([0, 9, 21, 30, 0]);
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

  it('have curbs that bend at every fold of the ground, and nowhere else', () => {
    const ground = { minX: 0, minZ: 0, step: 10 };
    const curb = (p: number[]) => folded(p, ground).map((v) => Math.round(v * 1000) / 1000);
    // Along one square and into the next: over its slanting fold, its edge, then the next one's slanting fold.
    expect(curb([2, 4, 18, 4])).toEqual([2, 4, 6, 4, 10, 4, 16, 4, 18, 4]);
    // Running along a grid line or stopping on one adds no doubled points.
    expect(curb([0, 0, 10, 0])).toEqual([0, 0, 10, 0]);
    // Corners stay just where they were traced.
    expect(curb([1, 1, 3, 1, 3, 3])).toEqual([1, 1, 3, 1, 3, 3]);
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

  it('never reach across the middle of a street or lane, which would leave a scrap on its far side', () => {
    const { roads } = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const points = (p: ArrayLike<number>) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
    const side = ([ax, az]: number[], [bx, bz]: number[], [cx, cz]: number[]) => Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax));
    const cross = (a: number[], b: number[], c: number[], d: number[]) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
    const reach = (line: number[][]) => [0, 1].flatMap((k) => [Math.min(...line.map((v) => v[k])), Math.max(...line.map((v) => v[k]))]);
    const lanes = roads.filter((r) => r.k !== 'path').map((r) => points(r.p)).map((line) => ({ line, box: reach(line) }));
    const across: string[] = [];
    for (const fix of SITE_FIXES) for (const island of fix.islands ?? []) {
      // (One in a turning circle stands right where its street ends.)
      if (island.street) continue;
      const edge = points(island.p), [x0, x1, z0, z1] = reach(edge);
      for (const { line, box } of lanes) {
        if (box[0] > x1 || box[1] < x0 || box[2] > z1 || box[3] < z0) continue;
        if (line.some((b, i) => i > 0 && edge.some((c, j) => cross(line[i - 1], b, c, edge[(j + 1) % edge.length])))) across.push(`${fix.name}: ${edge[0]}`);
      }
    }
    expect(across).toEqual([]);
  });
});
