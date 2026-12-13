import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { bankBrush, boulderShape, brushShape, evenlyThinned, pondLevel, riverwalkBoulders, WATER_SHARE } from '../src/water';

const straightRiver = { w: 9, p: [0, 0, 200, 0] };
const road = (p: number[], w = 8, n?: string): MapRoad => ({ k: 'minor', w, p, ...(n && { n }) }) as MapRoad;

describe('bankBrush', () => {
  it('grows on both banks, back from the water', () => {
    const spots = bankBrush({ waterways: [straightRiver], roads: [], buildings: [] });
    expect(spots.length).toBeGreaterThan(40);
    expect(spots.some((s) => s.z > 0)).toBe(true);
    expect(spots.some((s) => s.z < 0)).toBe(true);
    const waterEdge = (9 * WATER_SHARE) / 2;
    for (const s of spots) {
      expect(Math.abs(s.z) - s.size * 0.35).toBeGreaterThanOrEqual(waterEdge - 1e-6);
      expect(Math.abs(s.z)).toBeLessThan(16);
    }
  });

  it('keeps off roads that cross the river and off buildings beside it', () => {
    const bridge = road([100, -40, 100, 40]);
    const shed = { p: [20, 4, 40, 4, 40, 20, 20, 20], h: 4, k: 'shed' };
    const spots = bankBrush({ waterways: [straightRiver], roads: [bridge], buildings: [shed] } as Pick<MapData, 'waterways' | 'roads' | 'buildings'>);
    for (const s of spots) {
      expect(Math.abs(s.x - 100)).toBeGreaterThan(4 + s.size / 2);
      expect(s.x > 18 && s.x < 42 && s.z > 2 && s.z < 22).toBe(false);
    }
  });

  it('leaves seasonal creeks grassy', () => {
    expect(bankBrush({ waterways: [{ w: 3, p: [0, 0, 200, 0], d: 1 }], roads: [], buildings: [] })).toEqual([]);
  });

  it('is the same on every visit', () => {
    const map = { waterways: [straightRiver], roads: [], buildings: [] };
    expect(bankBrush(map)).toEqual(bankBrush(map));
  });
});

describe('riverwalkBoulders', () => {
  it('lines the river only where the Riverwalk follows it', () => {
    const walk = road([0, 15, 60, 15], 2.5, 'Downtown Riverwalk');
    const spots = riverwalkBoulders({ waterways: [{ w: 9, p: [0, 0, 400, 0] }], roads: [walk], buildings: [] });
    expect(spots.length).toBeGreaterThan(10);
    for (const s of spots) expect(s.x).toBeLessThan(60 + 35 + 3);
  });

  it('puts none by creeks, or anywhere without a Riverwalk', () => {
    const walk = road([0, 8, 60, 8], 2.5, 'Downtown Riverwalk');
    expect(riverwalkBoulders({ waterways: [{ w: 3, p: [0, 0, 100, 0] }], roads: [walk], buildings: [] })).toEqual([]);
    expect(riverwalkBoulders({ waterways: [straightRiver], roads: [], buildings: [] })).toEqual([]);
  });
});

describe('evenlyThinned', () => {
  it('keeps exactly as many as allowed, spread through the list', () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const kept = evenlyThinned(items, 70);
    expect(kept.length).toBe(70);
    expect(kept[kept.length - 1]).toBe(99);
    expect(Math.max(...kept.slice(1).map((v, i) => v - kept[i]))).toBeLessThanOrEqual(2);
    expect(evenlyThinned(items, 200)).toEqual(items);
  });
});

describe('pondLevel', () => {
  it('sits near the lowest part of the shore', () => {
    const shore = [700, 700.2, 700.5, 701, 703, 704, 702, 700.1, 700.3, 700.4];
    const level = pondLevel(shore);
    expect(level).toBeGreaterThanOrEqual(700);
    expect(level).toBeLessThan(700.3);
  });
});

describe('the map data', () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;

  it('has the river and the creeks that run all year', () => {
    expect(map.waterways.some((w) => w.w === 9 && !w.d)).toBe(true);
    expect(map.waterways.filter((w) => w.w === 3 && !w.d).length).toBeGreaterThan(3);
  });

  it('marks some small creeks as seasonal, never the river', () => {
    expect(map.waterways.some((w) => w.d === 1)).toBe(true);
    expect(map.waterways.some((w) => w.w === 9 && w.d)).toBe(false);
  });

  it('grows a sensible amount of brush, and boulders by the Riverwalk', () => {
    const brush = bankBrush(map), boulders = riverwalkBoulders(map);
    expect(brush.length).toBeGreaterThan(1000);
    expect(boulders.length).toBeGreaterThan(50);
    expect(boulders.length).toBeLessThan(1500);
  });
});

describe('painted brush and boulders', () => {
  /** The average painted brightness of faces looking up, and of faces looking down. */
  function topAndUnder(geometry: THREE.BufferGeometry): { top: number; under: number; blueUnder: number } {
    const p = geometry.getAttribute('position'), c = geometry.getAttribute('color');
    let top = 0, topN = 0, under = 0, underN = 0, blueUnder = 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
      const up = b.sub(a).cross(d.sub(a)).normalize().y;
      const grey = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3;
      if (up > 0.7) { top += grey; topN++; }
      if (up < -0.7) { under += grey; underN++; blueUnder += c.getZ(i) - c.getX(i); }
    }
    return { top: top / topN, under: under / underN, blueUnder: blueUnder / underN };
  }

  it('builds a clump of brush from three rounded masses', () => {
    expect(brushShape().getAttribute('position').count / 3).toBe(60);
  });

  it('paints brush and boulders lighter on top and cooler underneath', () => {
    for (const shape of [brushShape(), boulderShape()]) {
      const { top, under, blueUnder } = topAndUnder(shape);
      expect(top).toBeGreaterThan(under + 0.25);
      expect(blueUnder).toBeGreaterThan(0.1);
    }
  });
});
