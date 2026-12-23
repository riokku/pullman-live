import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapArea, MapData, MapRoad } from '../src/data';
import { buildLotCurbs, lotCurbLines, lotEdge } from '../src/lotCurbs';
import { lotGeometry, LOT_SURFACES, lotSurface, SPACE_LENGTH, SPACE_WIDTH, segmentsNear, spaceLineGeometry, spaceLines } from '../src/parkingLots';
import { SLANTED_ROWS } from '../src/parkingSlants';
import { parkingSpaces } from '../src/parkedCars';
import type { Terrain } from '../src/terrain';
// @ts-expect-error: plain JavaScript build tool, no type declarations
import { lotSurface as tagSurface } from '../tools/parking.mjs';

const flat = { step: 2, minX: -200, minZ: -200, heightAt: () => 10 } as unknown as Terrain;
const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];
const lot = (p: number[], m?: 'g' | 'c'): MapArea => ({ k: 'parking', p, ...(m && { m }) }) as MapArea;
const aisle = (p: number[]): MapRoad => ({ k: 'service', w: 6, p, a: 1 }) as MapRoad;
const map = (roads: MapRoad[], areas: MapArea[]) => ({ roads, areas }) as Pick<MapData, 'roads' | 'areas'>;

describe('what a parking lot is made of (from OpenStreetMap)', () => {
  it('is gravel or concrete when tagged so, and otherwise asphalt', () => {
    expect(tagSurface({ amenity: 'parking', surface: 'gravel' })).toBe('g');
    expect(tagSurface({ amenity: 'parking', surface: 'unpaved' })).toBe('g');
    expect(tagSurface({ amenity: 'parking', surface: 'concrete' })).toBe('c');
    expect(tagSurface({ amenity: 'parking', surface: 'asphalt' })).toBeUndefined();
    expect(tagSurface({ amenity: 'parking' })).toBeUndefined();
    expect(lotSurface(lot([], 'g'))).toBe('gravel');
    expect(lotSurface(lot([], 'c'))).toBe('concrete');
    expect(lotSurface(lot([]))).toBe('asphalt');
  });
});

describe('parking space lines', () => {
  // A 60 m × 24 m lot with one aisle down its middle.
  const plain = map([aisle([0, 12, 60, 12])], [lot(rectangle(0, 0, 60, 24))]);

  it('line both sides of an aisle, a space apart, square to it and a space long', () => {
    const lines = spaceLines(plain);
    const north = lines.filter((l) => l.z0 < 12), south = lines.filter((l) => l.z0 > 12);
    expect(north.length).toBeGreaterThan(15);
    expect(south.length).toBe(north.length);
    for (const l of lines) {
      expect(l.x1).toBeCloseTo(l.x0);
      expect(Math.abs(l.z1 - l.z0)).toBeCloseTo(SPACE_LENGTH);
      // Starting just past the aisle's edge and running away from it.
      expect(Math.abs(l.z0 - 12)).toBeGreaterThan(3);
      expect(Math.abs(l.z1 - 12)).toBeGreaterThan(Math.abs(l.z0 - 12));
    }
    const xs = north.map((l) => l.x0).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeCloseTo(SPACE_WIDTH);
  });

  it('shortens or leaves out a line that would run out of the lot', () => {
    // Only 7.5 m from the aisle's middle to the north edge: room for a 4 m line, not 5 m; none to the south past 13 m.
    const tight = spaceLines(map([aisle([0, 7.5, 60, 7.5])], [lot(rectangle(0, 0, 60, 13))]));
    expect(tight.length).toBeGreaterThan(0);
    for (const l of tight) {
      expect(l.z1).toBeLessThan(l.z0);
      expect(Math.abs(l.z1 - l.z0)).toBeCloseTo(SPACE_LENGTH * 0.8);
    }
  });

  it('draws nothing where an aisle runs outside every lot', () => {
    expect(spaceLines(map([aisle([0, 100, 60, 100])], [lot(rectangle(0, 0, 60, 24))]))).toEqual([]);
  });

  it('keeps lines off a street that crosses the lot', () => {
    const street = { k: 'minor', w: 8, p: [30, -20, 30, 50] } as MapRoad;
    const lines = spaceLines(map([aisle([0, 12, 60, 12]), street], [lot(rectangle(0, 0, 60, 24))]));
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(Math.abs((l.x0 + l.x1) / 2 - 30)).toBeGreaterThan(4);
  });

  it('never lets two rows cross where aisles meet', () => {
    // An L of two aisles meeting at (40, 12).
    const lines = spaceLines(map([aisle([0, 12, 40, 12]), aisle([40, 12, 40, 60])], [lot(rectangle(0, 0, 60, 60))]));
    expect(lines.length).toBeGreaterThan(20);
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) expect(segmentsNear(lines[i], lines[j], 0.4)).toBe(false);
    }
  });

  it('tells crossing and touching lines from apart ones', () => {
    const across = { x0: 0, z0: 0, x1: 4, z1: 0 };
    expect(segmentsNear(across, { x0: 2, z0: -1, x1: 2, z1: 1 }, 0.1)).toBe(true);
    expect(segmentsNear(across, { x0: 2, z0: 0.3, x1: 2, z1: 3 }, 0.5)).toBe(true);
    expect(segmentsNear(across, { x0: 2, z0: 1, x1: 2, z1: 3 }, 0.5)).toBe(false);
  });

  it('builds thin strips that face up, just above the ground', () => {
    const geometry = spaceLineGeometry(spaceLines(plain), flat);
    const pos = geometry.getAttribute('position'), index = geometry.getIndex()!;
    expect(index.count).toBeGreaterThan(0);
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeGreaterThan(10);
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      const ux = pos.getX(b) - pos.getX(a), uz = pos.getZ(b) - pos.getZ(a);
      const vx = pos.getX(c) - pos.getX(a), vz = pos.getZ(c) - pos.getZ(a);
      // y of (b − a) × (c − a): positive when the triangle faces up.
      expect(uz * vx - ux * vz).toBeGreaterThan(0);
    }
  });
});

describe('slanted spaces', () => {
  const plain = map([aisle([0, 12, 60, 12])], [lot(rectangle(0, 0, 60, 24))]);
  // The row north of the aisle leans to the right as it leaves it; the south one isn't listed.
  const lines = spaceLines(plain, [], [], [{ lot: 'test', row: [0, 6, 60, 6], line: [1, -1.5] }]);
  const north = lines.filter((l) => l.z0 < 12).sort((a, b) => a.x0 - b.x0), south = lines.filter((l) => l.z0 > 12);

  it('run the way the photo shows, whichever end of the line is given first', () => {
    expect(north.length).toBeGreaterThan(10);
    for (const l of north) {
      expect((l.x1 - l.x0) / (l.z1 - l.z0)).toBeCloseTo(-1 / 1.5);
      expect(l.z1).toBeLessThan(l.z0);
    }
    expect(spaceLines(plain, [], [], [{ lot: 'test', row: [0, 6, 60, 6], line: [-1, 1.5] }])).toEqual(lines);
  });

  it('are as wide as square ones, measured across the car, and long enough for it', () => {
    for (let i = 1; i < north.length; i++) {
      const a = north[i - 1], length = Math.hypot(a.x1 - a.x0, a.z1 - a.z0);
      expect(((north[i].x0 - a.x0) * -(a.z1 - a.z0)) / length).toBeCloseTo(SPACE_WIDTH);
      expect(length).toBeGreaterThan(SPACE_LENGTH);
    }
  });

  it('leave the other rows square', () => {
    expect(south).toEqual(spaceLines(plain).filter((l) => l.z0 > 12));
  });

  it('have cars stand along them, one between each pair of lines', () => {
    const spaces = parkingSpaces(north);
    expect(spaces).toHaveLength(north.length - 1);
    for (const s of spaces) expect(s.inX / s.inZ).toBeCloseTo(-1 / 1.5);
  });

  it('are measured rows: a real length, and a slant that is not nonsense', () => {
    for (const { row, line } of SLANTED_ROWS) {
      expect(Math.hypot(row[2] - row[0], row[3] - row[1])).toBeGreaterThan(10);
      expect(Math.hypot(...line)).toBeGreaterThan(0.9);
    }
  });
});

describe('two aisles too close for a row each', () => {
  it('share one, rather than painting half-width spaces', () => {
    // 11 m apart: a row from either would lie over the other's, half a space along.
    const lines = spaceLines(map([aisle([0, 8, 60, 8]), aisle([1.4, 19, 61.4, 19])], [lot(rectangle(-5, 0, 70, 30))]));
    const between = lines.filter((l) => l.z0 > 8 && l.z0 < 19).map((l) => l.x0).sort((a, b) => a - b);
    expect(between.length).toBeGreaterThan(15);
    for (let i = 1; i < between.length; i++) expect(between[i] - between[i - 1]).toBeGreaterThan(SPACE_WIDTH * 0.8);
  });
});

describe('lot surfaces', () => {
  it('lays each lot on the ground, grouped by what it is made of', () => {
    const areas = [lot(rectangle(0, 0, 20, 20)), lot(rectangle(40, 0, 60, 20), 'g'), lot(rectangle(80, 0, 100, 20), 'g')];
    const geometry = lotGeometry({ areas }, flat);
    expect(geometry.groups.map((g) => LOT_SURFACES[g.materialIndex!])).toEqual(['asphalt', 'gravel']);
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo(10.03);
    expect(geometry.getAttribute('uv').count).toBe(pos.count);
  });
});

describe('lot curbs', () => {
  const length = (runs: { x: number; z: number }[][]) => runs.reduce((sum, run) => sum + run.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - run[i].x, q.z - run[i].z), 0), 0);
  const square = rectangle(0, 0, 30, 30);

  it('point out of the lot whichever way round it was mapped, and keep their width at corners', () => {
    const backwards = [0, 0, 0, 30, 30, 30, 30, 0, 0, 0];
    for (const ring of [square, backwards]) {
      for (const q of lotEdge(ring)) {
        const x = q.x + q.ox * 0.2, z = q.z + q.oz * 0.2;
        expect(x < 0 || x > 30 || z < 0 || z > 30).toBe(true);
      }
      const corner = lotEdge(ring).find((q) => q.x === 30 && q.z === 30)!;
      expect(corner.ox).toBeCloseTo(1);
      expect(corner.oz).toBeCloseTo(1);
    }
  });

  it('go all the way round a lot in the grass', () => {
    const runs = lotCurbLines(map([], [lot(square)]));
    expect(runs).toHaveLength(1);
    expect(length(runs)).toBeCloseTo(120);
  });

  it('open for an aisle, a building and the lot next door', () => {
    const open = lotCurbLines(map([aisle([15, 15, 15, 60])], [lot(square)]));
    expect(length(open)).toBeLessThan(120 - 6);
    for (const q of open.flat()) if (q.z > 29) expect(Math.abs(q.x - 15)).toBeGreaterThan(3);
    const shop = { p: rectangle(30, 0, 40, 30) } as MapData['buildings'][number];
    expect(length(lotCurbLines({ ...map([], [lot(square)]), buildings: [shop] }))).toBeLessThan(95);
    expect(length(lotCurbLines(map([], [lot(square), lot(rectangle(30, 0, 60, 30))])))).toBeLessThan(185);
  });

  it('are left off gravel lots, lots traced by hand, and beside curbs traced by hand', () => {
    expect(lotCurbLines(map([], [lot(square, 'g')]))).toEqual([]);
    expect(lotCurbLines(map([], [{ ...lot(square), t: 1 } as MapArea]))).toEqual([]);
    for (const q of lotCurbLines(map([], [lot(square)]), [[0, 0, 30, 0]]).flat()) expect(q.z).toBeGreaterThan(0.9);
  });

  it('stand above the lot', () => {
    const curbs = buildLotCurbs(map([], [lot(square)]), flat);
    curbs.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(curbs);
    expect(box.max.y).toBeCloseTo(10.18);
    expect(box.min.y).toBeLessThan(10);
  });
});
