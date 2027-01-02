import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILDING_FIXES, fixBuildings } from '../src/buildingFixes';
import { footprint } from '../src/buildings';
import type { FlatPoints, MapBuilding } from '../src/data';
import { buildParts } from '../src/measuredParts';

const mapped = (): MapBuilding[] => JSON.parse(readFileSync('public/data/map.json', 'utf8')).buildings;
const middle = (p: FlatPoints): [number, number] => {
  const ring = footprint(p);
  return [ring.reduce((s, c) => s + c[0], 0) / ring.length, ring.reduce((s, c) => s + c[1], 0) / ring.length];
};
const apart = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('buildings the map data has wrong', () => {
  it('finds each one once in the map data', () => {
    const middles = mapped().map((b) => middle(b.p));
    for (const { was } of BUILDING_FIXES) {
      if (was) expect(middles.filter((m) => apart(m, was) < 2), was.join()).toHaveLength(1);
    }
  });

  it('corrects outlines, adds what is missing and takes away what is gone', () => {
    const before = mapped(), after = mapped();
    fixBuildings(after);
    const added = BUILDING_FIXES.filter((f) => !f.was).length, gone = BUILDING_FIXES.filter((f) => f.gone).length;
    expect(after).toHaveLength(before.length + added - gone);
    for (const fix of BUILDING_FIXES) {
      if (fix.p) expect(after.filter((b) => b.p.slice(0, -2).join() === fix.p!.join()), fix.p.join()).toHaveLength(1);
      if (fix.gone) expect(after.some((b) => apart(middle(b.p), fix.was!) < 1)).toBe(false);
    }
  });

  it('names only buildings the map data leaves unnamed', () => {
    const before = mapped(), after = mapped();
    fixBuildings(after);
    for (const { was, n } of BUILDING_FIXES) {
      if (!was || !n) continue;
      expect(before.find((b) => apart(middle(b.p), was) < 2)?.n, n).toBeUndefined();
      expect(after.filter((b) => b.n === n), n).toHaveLength(1);
    }
  });

  it('leaves a building alone once someone has redrawn it on the map', () => {
    const redrawn: MapBuilding = { p: [0, 0, 10, 0, 10, 10, 0, 10], h: 4, k: 'yes' };
    const list = [redrawn];
    fixBuildings(list, [{ was: [50, 50], p: [45, 45, 55, 45, 55, 55, 45, 55], h: 9 }, { p: [1, 1, 9, 1, 9, 9, 1, 9], k: 'shed', h: 3 }]);
    expect(list).toEqual([{ p: [0, 0, 10, 0, 10, 10, 0, 10], h: 4, k: 'yes' }]);
  });

  it("stops an apartment building's walls below its ridge, and builds it with the apartment kit", () => {
    for (const { was, k, h = 0, look } of BUILDING_FIXES) {
      if (look?.eaves === undefined) continue;
      expect(k, was?.join()).toBe('apartments');
      expect(h - look.eaves, was?.join()).toBeGreaterThan(0.6);
      expect(h - look.eaves, was?.join()).toBeLessThan(4);
    }
  });

  it('keeps the measured parts on their building, under its height, and builds them', () => {
    const site = { floor: 20, seed: 1, groundAt: () => 20 };
    for (const { look, h = Infinity } of BUILDING_FIXES) {
      for (const part of look?.parts ?? []) {
        expect(part.at.length % 2).toBe(0);
        if (part.ridge !== undefined) expect(part.at).toHaveLength(8);
        expect(Math.max(...part.eaves, part.ridge ?? 0)).toBeLessThanOrEqual(h + 0.06);
        const mesh = { positions: [] as number[], colours: [] as number[], painted: [] as number[], paintedUv: [] as number[] };
        buildParts(mesh, [part], site);
        const all = [...mesh.positions, ...mesh.painted];
        expect(all.length).toBeGreaterThan(0);
        expect(all.every(Number.isFinite)).toBe(true);
      }
    }
  });
});
