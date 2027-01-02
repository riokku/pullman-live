import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { AmbientLife } from '../src/ambient';
import type { MapData } from '../src/data';
import { waysDriven } from '../src/oneWayTraffic';
import type { Terrain } from '../src/terrain';

vi.stubGlobal('innerHeight', 720);

/** A square of two-way streets, and what's joined to it. */
const SQUARE = [[0, 0, 10, 0], [10, 0, 10, 10], [10, 10, 0, 10], [0, 10, 0, 0]];

describe('one-way traffic', () => {
  it('drives a one-way street the right way', () => {
    expect(waysDriven([...SQUARE, [0, 0, 10, 10], [10, 0, 0, 10]], [undefined, undefined, undefined, undefined, 1, -1])).toEqual([0, 0, 0, 0, 1, -1]);
  });

  it('keeps a street two-way where one way would strand cars', () => {
    // Out to a dead end, and in from one.
    expect(waysDriven([...SQUARE, [10, 10, 20, 20]], [undefined, undefined, undefined, undefined, 1])[4]).toBe(0);
    expect(waysDriven([...SQUARE, [20, 20, 10, 10]], [undefined, undefined, undefined, undefined, 1])[4]).toBe(0);
  });

  it('works on nearly all the town’s one-way streets, College Hill’s among them', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const streets = map.roads.filter((r) => r.k === 'major' || r.k === 'minor');
    const ways = waysDriven(streets.map((r) => r.p), streets.map((r) => r.o));
    const oneWay = streets.flatMap((r, i) => (r.o ? [{ r, driven: ways[i] }] : []));
    const opened = oneWay.filter(({ driven }) => driven === 0).map(({ r }) => r.n ?? 'unnamed');
    expect(opened.length, opened.join(', ')).toBeLessThan(oneWay.length * 0.2);
    for (const name of ['Oak', 'Linden', 'California', 'Ash']) expect(opened).not.toContain(`Northeast ${name} Street`);
  });

  it('sends the cars along Oak Street one way only', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const oak = map.roads.find((r) => r.n === 'Northeast Oak Street' && r.o)!.p;
    const life = new AmbientLife(map, { heightAt: () => 0, step: 8 } as unknown as Terrain, false);
    const [x0, z0, x1, z1] = [oak[0], oak[1], oak[oak.length - 2], oak[oak.length - 1]], long = Math.hypot(x1 - x0, z1 - z0);
    let right = 0, wrong = 0;
    for (let frame = 0; frame < 1500; frame++) {
      life.update(1 / 10, 17, new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), 60, 0);
      const s = life.carSpots;
      for (let o = 0; o < s.length; o += 5) {
        // Well along it, away from the corners.
        const along = ((s[o] - x0) * (x1 - x0) + (s[o + 2] - z0) * (z1 - z0)) / long, off = ((s[o] - x0) * (z1 - z0) - (s[o + 2] - z0) * (x1 - x0)) / long;
        if (s[o + 4] === 0 || along < long * 0.3 || along > long * 0.7 || Math.abs(off) > 5) continue;
        if (Math.sin(s[o + 3]) * (x1 - x0) + Math.cos(s[o + 3]) * (z1 - z0) > 0) right++; else wrong++;
      }
    }
    expect(right).toBeGreaterThan(20);
    expect(wrong).toBe(0);
  });
});
