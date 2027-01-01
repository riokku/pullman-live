import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { streetSides } from '../src/curbs';
import type { MapData, MapRoad } from '../src/data';
import { distanceToSegment } from '../src/lines';
import { laidOver, openRoadsides, reflectorPosts, vergeTufts } from '../src/roadsides';
import { ironworkSpots } from '../src/streetIronwork';

const road = { k: 'major', w: 10, p: [0, 0, 400, 0] } as MapRoad;
const house = (x: number, z: number) => ({ k: 'house', h: 5, p: [x - 5, z - 5, x + 5, z - 5, x + 5, z + 5, x - 5, z + 5] });
const nothing = () => false, flat = () => 0;
const both = { left: 'n', right: 'n' } as const;

describe('country roadsides', () => {
  it('runs down both sides of a road with no curbs, with the road on its left', () => {
    const open = openRoadsides({ roads: [road], buildings: [] }, [both], nothing);
    expect(open).toHaveLength(2);
    for (const { p } of open) {
      const way = Math.sign(p[p.length - 2] - p[0]);
      // Heading east with the road on the left is the south side (+z), and the other way about.
      expect(Math.sign(p[1])).toBe(way);
      expect(Math.abs(p[1])).toBeCloseTo(7);
    }
  });

  it('stops for curbs, homes, other streets and whatever else is laid there', () => {
    const along = (roads: MapRoad[], buildings: ReturnType<typeof house>[], taken = nothing as (x: number, z: number) => boolean) =>
      openRoadsides({ roads, buildings } as Pick<MapData, 'roads' | 'buildings'>, [{ left: 'y', right: 'n' }, null], taken).map(({ p }) => p);
    expect(along([road], [])).toHaveLength(1);
    const byHouse = along([road], [house(200, 25)]);
    expect(byHouse).toHaveLength(2);
    for (const p of byHouse) for (let i = 0; i < p.length; i += 2) expect(Math.hypot(p[i] - 200, p[i + 1] - 25)).toBeGreaterThan(42);
    const lane = { k: 'service', w: 8, p: [100, 0, 100, 80] } as MapRoad;
    for (const p of along([road, lane], [])) for (let i = 0; i < p.length; i += 2) expect(Math.abs(p[i] - 100)).toBeGreaterThan(5);
    expect(along([road], [], (x) => x > 90)[0].filter((_, i) => i % 2 === 0).every((x) => x <= 90)).toBe(true);
    expect(openRoadsides({ roads: [{ ...road, b: 1 }], buildings: [] }, [both], nothing)).toEqual([]);
  });

  it('keeps the tall grass off the gravel and the posts just past it', () => {
    const open = openRoadsides({ roads: [road], buildings: [] }, [both], nothing);
    const tufts = vergeTufts(open, flat), posts = reflectorPosts(open, flat);
    expect(tufts.length).toBeGreaterThan(200);
    for (const { z } of tufts) { expect(Math.abs(z)).toBeGreaterThan(6.5); expect(Math.abs(z)).toBeLessThan(9.6); }
    expect(vergeTufts(open, flat, 0.5).length).toBeLessThan(tufts.length * 0.7);
    expect(posts.length).toBeGreaterThan(10);
    for (const { z } of posts) expect(Math.abs(z)).toBeCloseTo(6.75);
    expect(reflectorPosts(open.map((o) => ({ ...o, major: false })), flat)).toEqual([]);
  });

  it("puts drains and manholes only where there's a curb", () => {
    const kinds = (sides: Parameters<typeof ironworkSpots>[2]) => ironworkSpots([road], flat, sides).map((s) => `${s.kind}${s.kind === 'drain' ? Math.sign(s.z) : ''}`);
    expect(new Set(kinds([both]))).toEqual(new Set(['patch']));
    expect(new Set(kinds([{ left: 'n', right: 'y' }]))).toEqual(new Set(['patch', 'manhole', 'drain1']));
  });

  it("stays off every street and lane on Pullman's own map", () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const open = openRoadsides(map, streetSides(map), laidOver(map.areas)), streets = map.roads.filter((r) => r.k !== 'path');
    expect(open.length).toBeGreaterThan(200);
    const on: string[] = [];
    for (const { p } of open.filter((_, i) => i % 9 === 0)) for (let i = 0; i < p.length; i += 8) {
      const x = p[i], z = p[i + 1];
      for (const r of streets) for (let k = 2; k < r.p.length; k += 2) if (distanceToSegment(x, z, r.p[k - 2], r.p[k - 1], r.p[k], r.p[k + 1]) < r.w / 2 + 0.5) on.push(`${x}, ${z}: ${r.n}`);
    }
    expect(on).toEqual([]);
  });
});
