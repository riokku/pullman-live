import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { broadFlight, buildCampusGrounds, campusCircles, campusGlobes, campusTrees, campusWalks, plantCampus } from '../src/campusGrounds';
import { onCampusPaving, pathsOffPaving, pavingGeometry } from '../src/campusPaving';
import type { MapData, MapRoad } from '../src/data';
import { insideRing } from '../src/parkingLots';
import { addSiteFixes, campusPlaces, SITE_FIXES } from '../src/siteFixes';
import type { Terrain } from '../src/terrain';

const square = [0, 0, 20, 0, 20, 20, 0, 20];
const paved = onCampusPaving([{ m: 'brick', p: square }]);
const road = (p: number[], more: Partial<MapRoad> = {}) => ({ k: 'path', w: 2, p, ...more }) as MapRoad;
const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as MapData;
const places = SITE_FIXES.filter((f) => f.campus);
const corners = (p: readonly number[]) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);

describe('paths over the campus paving', () => {
  it('are drawn only up to just over its edge', () => {
    const [before, after, ...rest] = pathsOffPaving([road([-10, 10, 30, 10])], paved);
    expect(rest).toEqual([]);
    expect(before.p.at(-2)).toBeGreaterThan(-0.01);
    expect(before.p.at(-2)).toBeLessThan(0.6);
    expect(after.p[0]).toBeGreaterThan(19.4);
    expect(after.p[0]).toBeLessThan(20.01);
  });

  it('are left as they were when they miss it, and so are streets and bridges', () => {
    const roads = [road([-10, 30, 30, 30]), road([-10, 10, 30, 10], { k: 'minor' }), road([-10, 10, 30, 10], { b: 1 } as Partial<MapRoad>)];
    expect(pathsOffPaving(roads, paved)).toEqual(roads);
  });

  it('keep a flight of steps whole, or leave it out', () => {
    const off = road([-10, 10, 2, 10], { st: 1 } as Partial<MapRoad>), on = road([-2, 10, 10, 10], { st: 1 } as Partial<MapRoad>);
    expect(pathsOffPaving([off, on], paved)).toEqual([off]);
  });
});

describe('the paving', () => {
  const slope = { step: 8, minX: -40, minZ: -40, heightAt: (x: number) => x * 0.1 } as unknown as Terrain;

  it('covers its outline and floats just over the ground', () => {
    const notched = [0, 0, 20, 0, 20, 20, 10, 6, 0, 20], geometry = pavingGeometry([{ m: 'hex', p: notched }], 0, slope)!;
    const at = geometry.getAttribute('position'), index = geometry.getIndex()!;
    for (let i = 0; i < at.count; i++) expect(at.getY(i) - at.getX(i) * 0.1).toBeCloseTo(0.05, 5);
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k));
      const twice = (at.getZ(b) - at.getZ(a)) * (at.getX(c) - at.getX(a)) - (at.getX(b) - at.getX(a)) * (at.getZ(c) - at.getZ(a));
      expect(twice).toBeGreaterThanOrEqual(-1e-6); // facing up
      area += twice / 2;
    }
    expect(area).toBeCloseTo(400 - 140, 1);
  });

  it('puts each piece in its own layer', () => {
    expect(pavingGeometry([{ m: 'band', p: square, over: 1 }], 0, slope)).toBeNull();
    expect(pavingGeometry([{ m: 'band', p: square, over: 1 }], 1, slope)).not.toBeNull();
  });
});

describe('the paved landings', () => {
  const place = { flights: [{ p: [0, 0, 9, 0] as [number, number, number, number], w: 5, top: 'band' as const }] }, hill = (x: number) => x * 0.1;

  it('lie level at the top of their steps, clear of the ground', () => {
    const [landing] = campusWalks([place], hill), xs = corners(landing.p).map(([x]) => x);
    expect(landing.m).toBe('band');
    expect(Math.max(...xs)).toBeCloseTo(9, 5);
    expect(Math.min(...xs)).toBeGreaterThan(1);
    expect(landing.level).toBeGreaterThan(hill(9));
    const at = pavingGeometry([landing], 0, { step: 8, minX: -40, minZ: -40, heightAt: hill } as unknown as Terrain)!;
    for (let i = 0; i < 3; i++) expect(at.getAttribute('position').getY(i)).toBeCloseTo(landing.level!, 5);
    expect(campusWalks([place])).toEqual([]);
  });
});

describe('a path a place moves', () => {
  const between: [number, number, number, number] = [0, 0, 10, 0];

  it('goes by its new points, whichever way it was drawn, and keeps its joins', () => {
    const there = road([0, 0, 10, 0, 20, 0]), back = road([10, 0, 0, 0]), street = road([0, 0, 10, 0], { k: 'minor' });
    addSiteFixes({ areas: [], roads: [there, back, street] }, [{ name: '', ways: { via: [{ between, p: [3, 1, 6, 1] }], points: [[10, 0, 10, 2]] } }]);
    expect(there.p).toEqual([0, 0, 3, 1, 6, 1, 10, 2, 20, 0]);
    expect(back.p).toEqual([10, 2, 6, 1, 3, 1, 0, 0]);
    expect(street.p).toEqual([0, 0, 10, 0]);
  });

  it('loses a stretch no walk is laid on, and keeps what is on both sides of it', () => {
    const lines = () => [road([0, 0, 10, 0, 20, 0, 30, 0]), road([20, 0, 10, 0]), road([10, 0, 20, 0], { k: 'minor' }), road([20, 0, 20, 9])];
    const cut = lines(), same = lines();
    addSiteFixes({ areas: [], roads: cut }, [{ name: '', ways: { cuts: [[10, 0, 20, 0]] } }]);
    expect(cut.map((r) => r.p)).toEqual([[0, 0, 10, 0], [20, 0, 30, 0], [10, 0, 20, 0], [20, 0, 20, 9]]);
    addSiteFixes({ areas: [], roads: same }, [{ name: '' }, { name: '', ways: {} }]);
    expect(same).toEqual(lines());
  });

  it('is found on the map by every place that moves one', () => {
    const joined = (a: number[]) => map.roads.some((r) => r.k === 'path' && corners(r.p).some(([x, z], i, all) => i > 0 && [[...all[i - 1], x, z], [x, z, ...all[i - 1]]].some((s) => s.every((v, k) => v === a[k]))));
    for (const f of SITE_FIXES) for (const s of [...(f.ways?.via ?? []).map((v) => v.between), ...(f.ways?.cuts ?? [])]) expect(joined(s), s.join()).toBe(true);
  });
});

describe('a broad flight of steps', () => {
  const bank = (x: number) => (x < 0 ? 0 : x > 6 ? 0.96 : (0.96 * x) / 6);
  const { flight, steps } = broadFlight([0, 0, 6, 0], 10, bank);

  it('climbs at once in even steps, then runs level to the top', () => {
    expect(flight.tops.at(-1)).toBeCloseTo(0.96 + 0.08, 5);
    expect(flight.tops[steps]).toBeCloseTo(0.96 + 0.08, 5);
    expect(flight.xs[steps]).toBeLessThan(3);
    for (let i = 1; i < flight.tops.length; i++) expect(flight.tops[i] - flight.tops[i - 1]).toBeLessThan(0.2);
  });

  it('never dips under the ground', () => {
    flight.tops.forEach((y, i) => expect(y).toBeGreaterThan(bank(flight.xs[i])));
  });
});

describe('the trees on the campus paving', () => {
  const place = { walks: [{ m: 'brick' as const, p: square }], trees: { p: [5, 5, 15, 15], turn: 0 }, shrubs: [3, 9] };
  const bed = [16, 0, 20, 0, 20, 4, 16, 4];

  it('move to where the photos show them, and no others are left on bare paving', () => {
    const trees = [6, 6, 9, 3, 0, 10, 2, 8, 3, 1, 18, 2, 5, 2, 0, 40, 40, 5, 2, 0], bushes = [10, 10, 1, 1, 0, 18, 2, 1, 1, 0];
    plantCampus([place], trees, bushes, [bed]);
    const at = Array.from({ length: trees.length / 5 }, (_, i) => trees.slice(i * 5, i * 5 + 5));
    // In its bed; off the paving; moved, keeping its size; and a young one where none was near.
    expect(at).toEqual([[18, 2, 5, 2, 0], [40, 40, 5, 2, 0], [5, 5, 9, 3, 0], [15, 15, 7.5, 2.6, 0]]);
    expect(bushes).toEqual([18, 2, 1, 1, 0, 3, 9, 1, 1.05, 1]);
    expect(campusTrees([place])).toEqual(new Set(['5,5', '15,15']));
  });
});

describe('the traced campus places', () => {
  it('are paved in simple outlines, clear of the streets', () => {
    const side = (p: readonly number[], a: number, b: number, c: number) => Math.sign((p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[c] - p[a]));
    const crossed: string[] = [];
    for (const { name, campus } of places) for (const { p } of campus!.walks ?? []) {
      expect(p.length % 2).toBe(0);
      const n = p.length;
      for (let i = 0; i < n; i += 2) for (let j = i + 4; j < n; j += 2) {
        if (i === 0 && j === n - 2) continue;
        const i2 = (i + 2) % n, j2 = (j + 2) % n;
        if (side(p, i, i2, j) * side(p, i, i2, j2) < 0 && side(p, j, j2, i) * side(p, j, j2, i2) < 0) crossed.push(`${name}: ${p[i]},${p[i + 1]} and ${p[j]},${p[j + 1]}`);
      }
    }
    expect(crossed).toEqual([]);
    const on = onCampusPaving(places.flatMap((f) => f.campus!.walks ?? []));
    const inStreet = map.roads.filter((r) => r.k !== 'path' && r.k !== 'service').flatMap((r) => corners(r.p).filter(([x, z]) => on(x, z)));
    expect(inStreet).toEqual([]);
  });

  it('stand their lamps, benches, bins, trees and walls outside the buildings', () => {
    const inside: string[] = [];
    for (const { name, campus } of places) {
      const g = campus!, spots = [...corners([...(g.lamps ?? []), ...(g.bannered?.p ?? []), ...(g.poles ?? []), ...(g.bins ?? []), ...(g.trees?.p ?? [])]), ...[...(g.benches ?? []), ...(g.boulders ?? [])].map(({ x, z }) => [x, z]), ...(g.seatWalls ?? []).flatMap((s) => corners(s.p))];
      for (const [x, z] of spots) if (map.buildings.some((b) => insideRing(x, z, b.p))) inside.push(`${name}: ${x}, ${z}`);
    }
    expect(inside).toEqual([]);
  });

  it('build into meshes with every number sound, and a globe for every lamp', () => {
    const group = buildCampusGrounds(campusPlaces(), () => 5);
    group.traverse((o) => {
      const at = (o as { geometry?: { getAttribute(name: string): { array: ArrayLike<number> } } }).geometry?.getAttribute('position');
      if (at) expect(Array.from(at.array).every(Number.isFinite), o.name).toBe(true);
    });
    const lamps = campusPlaces().reduce((n, g) => n + ((g.lamps?.length ?? 0) + (g.bannered?.p.length ?? 0) + (g.poles?.length ?? 0)) / 2, 0);
    expect(campusGlobes(campusPlaces(), () => 5)).toHaveLength(lamps);
    expect(campusCircles(campusPlaces()).length).toBeGreaterThan(lamps);
  });
});
