import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { DOWNHILL, flight, JUMP, runClear, RUN_LENGTH, RUN_TOPS, type Sledder, sleddingWeather, stepSledder, WALK_BESIDE } from '../src/sledding';
import { Terrain } from '../src/terrain';
import { decodeHeights, readGreyscalePng } from '../src/terrainCodec';

const read = (name: string) => readFileSync(new URL(`../public/data/${name}`, import.meta.url));
const atTop = (): Sledder => ({ phase: 'waiting', age: 0, s: 0, speed: 0, wait: 2 });

describe('sledding at Sunnyside Park', async () => {
  const info = JSON.parse(read('terrain.json').toString()), heights = decodeHeights(await readGreyscalePng(new Uint8Array(read('terrain.png')).buffer), info.cols);
  // The real ground, made here from the files as Terrain.load makes it in the browser.
  const terrain = new (Terrain as unknown as new (...given: unknown[]) => Terrain)(info, heights, 1);
  const map = JSON.parse(read('map.json').toString()) as MapData, trees = JSON.parse(read('trees.json').toString()).trees as number[];
  const dx = Math.sin(DOWNHILL), dz = Math.cos(DOWNHILL);
  const spots = RUN_TOPS.flatMap(([x, z], run) => Array.from({ length: RUN_LENGTH / 2 + 1 }, (_, i) => ({ run, s: i * 2, x: x + dx * i * 2, z: z + dz * i * 2 })));
  const slopeAt = (run: number, s: number) => {
    const x = RUN_TOPS[run][0] + dx * s, z = RUN_TOPS[run][1] + dz * s;
    return (terrain.heightAt(x, z) - terrain.heightAt(x + dx * 2, z + dz * 2)) / 2;
  };

  it('runs downhill all the way, steep enough to slide', () => {
    for (const { run, s } of spots) if (s < RUN_LENGTH) expect(slopeAt(run, s), `run ${run} at ${s} m`).toBeGreaterThan(0.02);
    for (const [run] of RUN_TOPS.entries()) expect((terrain.heightAt(...RUN_TOPS[run]) - terrain.heightAt(RUN_TOPS[run][0] + dx * RUN_LENGTH, RUN_TOPS[run][1] + dz * RUN_LENGTH)) / RUN_LENGTH).toBeGreaterThan(0.12);
  });

  it('keeps clear of trees, paths, water and buildings', () => {
    const inside = (p: number[], x: number, z: number) => { let odd = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd; return odd; };
    const near = (p: number[]) => { const [x, z] = RUN_TOPS[2]; return p.some((v, i) => i % 2 === 0 && Math.hypot(v - x, p[i + 1] - z) < 150); };
    const shut = [...map.buildings.map((b) => b.p), ...map.areas.filter((a) => ['water', 'pitch', 'parking', 'farm'].includes(a.k)).map((a) => a.p)].filter(near);
    const paths = map.roads.flatMap((r) => Array.from({ length: r.p.length / 2 - 1 }, (_, i) => r.p.slice(i * 2, i * 2 + 4))).filter(near);
    const wood: number[][] = [];
    for (let i = 0; i < trees.length; i += 5) if (near(trees.slice(i, i + 2))) wood.push(trees.slice(i, i + 2));
    for (const { x, z, run } of spots) {
      for (const [tx, tz] of wood) expect(Math.hypot(tx - x, tz - z), `run ${run}: a tree at ${tx}, ${tz}`).toBeGreaterThan(2);
      expect(shut.some((p) => inside(p, x, z))).toBe(false);
      for (const [ax, az, bx, bz] of paths) {
        const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, k = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
        if (Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k) < 2) throw new Error(`run ${run} crosses a path near ${x}, ${z}`);
      }
    }
    for (let i = 1; i < RUN_TOPS.length; i++) expect(Math.abs(RUN_TOPS[i][0] - RUN_TOPS[i - 1][0])).toBeGreaterThan(WALK_BESIDE + 2);
  });

  it('slides, stops at the bottom, cheers, climbs back and goes again', () => {
    RUN_TOPS.forEach((_, run) => {
      const k = atTop(), seen: string[] = [];
      let fastest = 0, slid = 0;
      for (let t = 0; t < 90; t += 1 / 30) {
        if (seen[seen.length - 1] !== k.phase) seen.push(k.phase);
        if (k.phase === 'sliding') { fastest = Math.max(fastest, k.speed); slid += 1 / 30; }
        stepSledder(k, 1 / 30, slopeAt(run, k.s), 0.5);
        expect(k.s).toBeGreaterThanOrEqual(0);
        expect(k.s).toBeLessThanOrEqual(RUN_LENGTH);
      }
      expect(seen.slice(0, 5)).toEqual(['waiting', 'sliding', 'cheering', 'climbing', 'waiting']);
      // Quick enough to squeal, never frightening.
      expect(fastest).toBeGreaterThan(4);
      expect(fastest).toBeLessThan(9);
      expect(slid).toBeGreaterThan(5);
    });
  });

  it('waits for the run to clear before setting off', () => {
    const k = atTop();
    for (let t = 0; t < 5; t += 0.1) stepSledder(k, 0.1, 0.2, 0.5, false);
    expect(k.phase).toBe('waiting');
    stepSledder(k, 0.1, 0.2, 0.5, true);
    expect(k.phase).toBe('sliding');
    expect(runClear([{ phase: 'sliding', s: 8 }])).toBe(false);
    expect(runClear([{ phase: 'sliding', s: 30 }, { phase: 'climbing', s: 5 }, { phase: 'waiting', s: 0 }])).toBe(true);
  });

  it('flies a little way off the jump and lands well before the bottom', () => {
    expect(flight(0, 6)).toBe(0);
    expect(flight(1, 6)).toBeGreaterThan(JUMP.high);
    expect(flight(8, 6)).toBe(0);
    for (let past = 0; past < 10; past += 0.1) expect(flight(past, 7)).toBeLessThan(1.1);
  });

  it('only happens in the snow, by day', () => {
    expect(sleddingWeather(true, 13)).toBe(true);
    expect(sleddingWeather(false, 13)).toBe(false);
    expect(sleddingWeather(true, 20)).toBe(false);
  });
});
