import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoadBarrier } from '../src/data';
import { buildGatesAndBollards, clearOfBarriers } from '../src/gatesAndBollards';

const flat = () => 0;
const one = (barrier: MapRoadBarrier) => buildGatesAndBollards({ roadBarriers: [barrier] }, flat);

describe('buildGatesAndBollards', () => {
  it('stands a gate across its road, open against the road edge so the way stays clear', () => {
    // A road running north–south through (10, 20), so across it is +x (a = 0).
    const { circles } = one({ k: 'gate', x: 10, z: 20, a: 0, w: 4.5 });
    expect(circles.length).toBeGreaterThan(2);
    for (const c of circles) expect(Math.abs(c.x - 10)).toBeGreaterThan(2.25);
  });

  it('turns with the road: a road running east–west puts the gateposts north and south of it', () => {
    const { circles } = one({ k: 'gate', x: 0, z: 0, a: Math.PI / 2, w: 4.5 });
    for (const c of circles) expect(Math.abs(c.z)).toBeGreaterThan(2.25);
  });

  it('opens a wide gate as a pair, one from each side', () => {
    const { circles } = one({ k: 'gate', x: 0, z: 0, a: 0, w: 7 });
    expect(circles.some((c) => c.x > 3.5)).toBe(true);
    expect(circles.some((c) => c.x < -3.5)).toBe(true);
    for (const c of circles) expect(Math.abs(c.x)).toBeGreaterThan(3.5);
  });

  it('shuts a gate mapped as a line across an opening, end to end', () => {
    const { circles } = one({ k: 'gate', x: 0, z: 0, a: 0, w: 12, l: 1 });
    const xs = circles.map((c) => c.x);
    expect(Math.min(...xs)).toBeCloseTo(-6, 0);
    expect(Math.max(...xs)).toBeGreaterThan(5);
    for (const c of circles) expect(c.z).toBeCloseTo(0);
  });

  it('plants a bollard where it is mapped', () => {
    const { circles, mesh } = one({ k: 'bollard', x: 3, z: 4, a: 1, w: 2 });
    expect(circles).toEqual([{ x: 3, z: 4, r: 0.12 }]);
    mesh!.geometry.computeBoundingBox();
    const box = mesh!.geometry.boundingBox!;
    expect(box.max.y).toBeGreaterThan(0.9);
    expect(box.max.y).toBeLessThan(1.1);
  });

  it('lays concrete road barriers end to end across the way', () => {
    const { circles } = one({ k: 'jersey', x: 0, z: 0, a: 0, w: 5 });
    const xs = circles.map((c) => c.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5);
  });

  it('builds nothing when there is nothing mapped', () => {
    expect(buildGatesAndBollards({}, flat).mesh).toBeNull();
  });
});

describe('clearOfBarriers', () => {
  it('keeps bushes off a bollard', () => {
    const clear = clearOfBarriers([{ x: 0, z: 0, r: 0.12 }]);
    expect(clear(0.5, 0, 0.3)).toBe(false);
    expect(clear(2, 0, 0.3)).toBe(true);
  });
});

describe("Pullman's gates and bollards", () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

  it('builds every one OpenStreetMap marks on a road or path', () => {
    const barriers = map.roadBarriers ?? [];
    expect(barriers.length).toBeGreaterThanOrEqual(30);
    expect(new Set(barriers.map((b) => b.k))).toEqual(new Set(['gate', 'lift', 'bollard', 'jersey', 'chain', 'block']));
    const { mesh, circles } = buildGatesAndBollards(map, flat);
    expect(mesh).not.toBeNull();
    expect(circles.length).toBeGreaterThan(barriers.length);
  });
});
