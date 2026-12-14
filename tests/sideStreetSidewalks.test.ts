import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { fromLine, inside, sidewalkStretches } from '../src/downtownSidewalks';
import { SIDE_STREETS, SIDE_WIDTH, sideStreetStretches } from '../src/sideStreetSidewalks';
import { MAIN } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const stretches = sideStreetStretches(map.roads, map.buildings);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const streets = map.roads.filter((r) => r.k === 'major' || r.k === 'minor');
const quads = (all: ReturnType<typeof sidewalkStretches>) =>
  all.flatMap((s) => s.slice(1).map((b, i) => [...s[i].curb, ...s[i].outer, ...b.outer, ...b.curb]));
const mainQuads = quads(sidewalkStretches(map.roads, map.buildings));
/** The street each stretch runs along: the one whose middle line is nearest its curb. */
const streetOf = (x: number, z: number) => streets.reduce((best, r) => (fromLine(r.p, x, z) < fromLine(best.p, x, z) ? r : best));

describe('the sidewalks along the streets crossing downtown Main', () => {
  it('run along both sides of Kamiaken, both sides of Pine south of Main, and Grand', () => {
    const along = (name: string) => stretches.filter((s) => streetOf(...s[Math.floor(s.length / 2)].curb).n === name);
    expect(along('Southeast Kamiaken Street')).toHaveLength(2);
    expect(along('Northeast Kamiaken Street')).toHaveLength(2);
    expect(along('Southeast Pine Street')).toHaveLength(2);
    expect(along('Grand Avenue')).toHaveLength(2);
    expect(along('North Grand Avenue').length).toBeGreaterThanOrEqual(1);
    for (const s of stretches) expect(SIDE_STREETS.map((t) => t.name)).toContain(streetOf(...s[Math.floor(s.length / 2)].curb).n);
  });

  it('run for about a block from Main', () => {
    for (const s of stretches) {
      const length = s[s.length - 1].along;
      expect(length).toBeGreaterThan(25);
      expect(length).toBeLessThanOrEqual(76);
    }
  });

  it('start at the curb and reach the shopfronts, or are a plain width where there are none', () => {
    for (const s of stretches) {
      const road = streetOf(...s[Math.floor(s.length / 2)].curb);
      for (const p of s) {
        expect(fromLine(road.p, ...p.curb)).toBeCloseTo(road.w / 2, 0);
        if (!p.shop) expect(p.width).toBeGreaterThanOrEqual(SIDE_WIDTH - 0.01);
        expect(p.width).toBeLessThan(9);
        // Just short of the shop wall (the paving runs 0.3 m in under it, measured every 0.25 m), not yet in a shop.
        const [cx, cz] = p.curb, [ox, oz] = p.outer;
        const t = (p.width - 0.6) / p.width;
        expect(map.buildings.some(({ p: b }) => inside(b, cx + (ox - cx) * t, cz + (oz - cz) * t))).toBe(false);
      }
    }
  });

  it("stay off Main, Main's sidewalks and the other streets", () => {
    for (const s of stretches) {
      const road = streetOf(...s[Math.floor(s.length / 2)].curb);
      for (const p of s) {
        for (const t of [0.1, 0.5, 0.95]) {
          const x = p.curb[0] + (p.outer[0] - p.curb[0]) * t, z = p.curb[1] + (p.outer[1] - p.curb[1]) * t;
          for (const r of main) expect(fromLine(r.p, x, z)).toBeGreaterThan(r.w / 2);
          expect(mainQuads.some((q) => inside(q, x, z))).toBe(false);
          for (const r of streets) if (r.n !== road.n && r.n !== MAIN) expect(fromLine(r.p, x, z)).toBeGreaterThan(r.w / 2 - 0.01);
        }
      }
    }
  });
});
