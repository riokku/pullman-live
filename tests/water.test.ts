import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData, MapRoad } from '../src/data';
import { setBare } from '../src/bareTrees';
import type { Terrain } from '../src/terrain';
import { bankBrush, bareBrushShape, BOULDER_SHAPES, boulderShape, brushShape, buildWaterways, evenlyThinned, riverwalkBoulders, farBareBrush } from '../src/water';
import { pondLevel, WATER_SHARE, WaterSurface } from '../src/waterSurface';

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

  it('paints brush lighter on top and cooler underneath', () => {
    const { top, under, blueUnder } = topAndUnder(brushShape());
    expect(top).toBeGreaterThan(under + 0.25);
    expect(blueUnder).toBeGreaterThan(0.1);
  });

  it('breaks each boulder a different way, in few triangles, facing outward, light on top and dark at its foot', () => {
    const seen = new Set<string>();
    for (let variant = 0; variant < BOULDER_SHAPES; variant++) {
      const shape = boulderShape(variant), p = shape.getAttribute('position'), c = shape.getAttribute('color'), n = shape.getAttribute('normal');
      seen.add(Array.from(p.array).join());
      expect(p.count / 3).toBeLessThanOrEqual(60);
      expect(Array.from(p.array)).toEqual(Array.from(boulderShape(variant).getAttribute('position').array));
      let top = 0, tops = 0, foot = 0, feet = 0, reach = 0;
      for (let i = 0; i < p.count; i++) {
        // Nothing looks down: a face turned inside out would.
        expect(n.getY(i)).toBeGreaterThan(-0.5);
        reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
        if (n.getY(i) > 0.8) { top += c.getY(i); tops++; }
        if (p.getY(i) < 0) { foot += c.getY(i); feet++; }
      }
      expect(tops).toBeGreaterThan(0);
      expect(top / tops).toBeGreaterThan(foot / feet + 0.3);
      expect(reach).toBeGreaterThan(0.45);
      expect(reach).toBeLessThan(0.75);
    }
    expect(seen.size).toBe(BOULDER_SHAPES);
    // The single block: every side faces away from its middle.
    const p = boulderShape(1).getAttribute('position'), n = boulderShape(1).getAttribute('normal');
    for (let i = 0; i < p.count; i += 3) {
      if (n.getY(i) > 0.8) continue;
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      expect(x * n.getX(i) + z * n.getZ(i)).toBeGreaterThan(0);
    }
  });

  it('gives the brush bare stems in winter, about as big as the leafy clump', () => {
    const size = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.getSize(new THREE.Vector3()); };
    const leafy = size(brushShape()), bare = size(bareBrushShape());
    expect(bare.x / leafy.x).toBeGreaterThan(0.75);
    expect(bare.x / leafy.x).toBeLessThan(1.25);
    expect(bare.y / leafy.y).toBeGreaterThan(0.75);
    expect(bare.y / leafy.y).toBeLessThan(1.25);

    const map = { waterways: [straightRiver], roads: [], buildings: [], areas: [] } as unknown as MapData;
    const { brush, brushSprays } = buildWaterways(map, { heightAt: () => 0 } as unknown as Terrain, 100);
    const summer = brush.crowns.geometry;
    setBare(true);
    const winter = brush.crowns.geometry;
    setBare(false);
    expect(winter).not.toBe(summer);
    expect(brush.crowns.geometry).toBe(summer);
    // Every attribute the shaders read is there, on both shapes and on the sprays.
    for (const shape of [summer, winter, brushSprays.shape]) for (const name of ['normal', 'color', 'spray', 'sprayOut']) expect(shape.getAttribute(name), name).toBeDefined();
    for (const shape of [summer, winter]) for (const name of ['bareHaze', 'bareGirth']) expect(shape.getAttribute(name), name).toBeDefined();
  });
});

describe('bare brush a long way off', () => {
  it('is only the haze, in a third of the triangles, about as big as the stems', () => {
    const far = farBareBrush(), near = bareBrushShape();
    expect(far.getAttribute('position').count / 3).toBe(20);
    expect([...far.getAttribute('bareHaze').array].every((h) => h === 1)).toBe(true);
    // Everything the shader reads.
    for (const name of ['normal', 'color', 'spray', 'sprayOut', 'bareGirth']) expect(far.getAttribute(name).count).toBe(60);
    far.computeBoundingBox();
    near.computeBoundingBox();
    expect(far.boundingBox!.max.y / near.boundingBox!.max.y).toBeGreaterThan(0.8);
    expect(far.boundingBox!.max.y / near.boundingBox!.max.y).toBeLessThan(1.2);
  });
});

describe('the water of a stream', () => {
  /** How far the water at each of its points stands over the ground, and how many there are. */
  const over = (heightAt: (x: number, z: number) => number) => {
    const surface = new WaterSurface({ heightAt, step: 2 } as unknown as Terrain);
    surface.addStream([0, 0, 40, 0], 6);
    const at = surface.build(true).geometry.getAttribute('position');
    return Array.from({ length: at.count }, (_, i) => ({ x: at.getX(i), z: at.getZ(i), clear: at.getY(i) - heightAt(at.getX(i), at.getZ(i)) }));
  };

  it('lies in the channel between its banks, with no more points than it needs', () => {
    const points = over((_, z) => (Math.abs(z) < 2 ? 0 : 1));
    expect(points).toHaveLength(41 * 2);
    expect(points.every((p) => p.clear > 0)).toBe(true);
  });

  it('goes over a hump in the channel, not under it', () => {
    // Narrow enough to stand between two of the stream's own points along it.
    const points = over((x, z) => Math.max(0, 0.4 - Math.abs(x - 20.5)) * (Math.abs(z) < 2 ? 2 : 0));
    const onHump = points.filter((p) => Math.abs(p.x - 20.5) < 0.3 && Math.abs(p.z) < 2);
    expect(onHump.length).toBeGreaterThan(3);
    expect(points.every((p) => p.clear > 0)).toBe(true);
    expect(points.length).toBeLessThan(41 * 2 + 60);
  });

  /** The largest value of one of the numbers its points carry. */
  const most = (surface: WaterSurface, name: string) => Math.max(...surface.build(true).geometry.getAttribute(name).array as Float32Array);

  it('knows how steeply it runs, and which way', () => {
    const lay = (heightAt: (x: number) => number) => {
      const surface = new WaterSurface({ heightAt, step: 2 });
      surface.addStream([0, 0, 100, 0], 6);
      return surface;
    };
    expect(most(lay((x) => 10 - x * 0.05), 'aFall')).toBeCloseTo(0.05);
    expect(most(lay((x) => x * 0.05), 'aFall')).toBe(0); // the survey's small rises aren't rapids
    const down = lay(() => 0).build(true).geometry.getAttribute('aDown');
    expect([down.getX(0), down.getY(0)]).toEqual([1, expect.closeTo(0)]);
  });

  it('gets deeper towards the middle of a pond, which stays level', () => {
    const surface = new WaterSurface({ heightAt: () => 5, step: 2 });
    surface.addPond([0, 0, 40, 0, 40, 40, 0, 40, 0, 0]);
    expect(most(surface, 'aFlow')).toBeGreaterThan(17);
    const at = surface.build(true).geometry.getAttribute('position');
    expect(new Set(Array.from({ length: at.count }, (_, i) => at.getY(i).toFixed(3))).size).toBe(1);
  });
});
