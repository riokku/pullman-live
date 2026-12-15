import { describe, expect, it } from 'vitest';
import { countrysideGeometry, countrysideHeight, countrysideHeightAt, type EdgeSide, palouseRise, RINGS } from '../src/countryside';

/** A 100 m square map, level at 20 m, its edge sampled every 10 m, as `Terrain.buildApron` lists it. */
function squareEdge(): EdgeSide[] {
  const n = 11, at = (i: number) => i * 10;
  return [
    { points: Array.from({ length: n }, (_, i) => [at(i), 20, 0] as [number, number, number]), dir: [0, -1] },
    { points: Array.from({ length: n }, (_, i) => [100, 20, at(i)] as [number, number, number]), dir: [1, 0] },
    { points: Array.from({ length: n }, (_, i) => [100 - at(i), 20, 100] as [number, number, number]), dir: [0, 1] },
    { points: Array.from({ length: n }, (_, i) => [0, 20, 100 - at(i)] as [number, number, number]), dir: [-1, 0] },
  ];
}

describe('palouseRise', () => {
  it('is the same every time, and no more than about 58 m up or down', () => {
    let low = Infinity, high = -Infinity;
    for (let x = -5000; x <= 5000; x += 37) {
      for (let z = -5000; z <= 5000; z += 211) {
        const r = palouseRise(x, z);
        expect(r).toBe(palouseRise(x, z));
        low = Math.min(low, r);
        high = Math.max(high, r);
      }
    }
    expect(high).toBeLessThanOrEqual(58);
    expect(low).toBeGreaterThanOrEqual(-58);
    // Real hills and hollows, not a flat plain.
    expect(high - low).toBeGreaterThan(60);
  });
});

describe('countrysideHeight', () => {
  it("starts at the edge's own height and rolls further out", () => {
    expect(countrysideHeight(300, 400, 0, 55, 70, 7000)).toBeCloseTo(55);
    const far = [0, 500, 1000, 1500, 2000].map((x) => countrysideHeight(x, -2000, 2000, 55, 55, 7000));
    expect(Math.max(...far) - Math.min(...far)).toBeGreaterThan(5);
  });
});

describe('countrysideGeometry', () => {
  it('meets the map at its edge and rings it all the way round', () => {
    const geometry = countrysideGeometry(squareEdge());
    const position = geometry.getAttribute('position');
    let atEdge = 0, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      expect(Number.isFinite(y)).toBe(true);
      const onEdge = x >= 0 && x <= 100 && z >= 0 && z <= 100;
      if (onEdge) {
        // Only the edge itself lies inside the map's square, a hair below the ground.
        expect(y).toBeCloseTo(19.95);
        atEdge++;
      }
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    expect(atEdge).toBe(40);
    const reach = RINGS[RINGS.length - 1];
    expect(minX).toBeCloseTo(-reach);
    expect(maxX).toBeCloseTo(100 + reach);
    expect(minZ).toBeCloseTo(-reach);
    expect(maxZ).toBeCloseTo(100 + reach);
    expect(geometry.index!.count / 3).toBeGreaterThan(4 * 10 * (RINGS.length - 1));
  });
});

describe('countrysideHeightAt', () => {
  /** The height of the countryside mesh straight below (x, z), found by checking every triangle. */
  function meshHeight(geometry: ReturnType<typeof countrysideGeometry>, x: number, z: number): number | null {
    const p = geometry.getAttribute('position');
    const index = geometry.getIndex()!;
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => {
        const i = index.getX(t + k);
        return [p.getX(i), p.getY(i), p.getZ(i)];
      });
      const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(det) < 1e-9) continue;
      const wa = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
      const wb = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
      const wc = 1 - wa - wb;
      if (wa >= -1e-6 && wb >= -1e-6 && wc >= -1e-6) return wa * a[1] + wb * b[1] + wc * c[1];
    }
    return null;
  }

  it('matches the countryside mesh exactly, out from the sides and round the corners', () => {
    const sides = squareEdge();
    const geometry = countrysideGeometry(sides, 2000);
    const heightAt = countrysideHeightAt(sides, 2000);
    const spots = [
      [37, -5], [52, -140], [100.5, 63], [260, 18], [41, 830], [-75, 51], // out from each side
      [130, -40], [700, -260], [450, 900], [-30, 260], [-600, -620], [-12, -480], // in the corners
    ];
    for (const [x, z] of spots) {
      const mesh = meshHeight(geometry, x, z);
      expect(mesh).not.toBeNull();
      expect(heightAt(x, z)).toBeCloseTo(mesh!, 3);
    }
  });
});
