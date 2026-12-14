import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import { benchPlaces } from '../src/benches';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { BIN_FROM_LAMP, BIN_HEIGHT, BIN_RADIUS, CLEAR_OF_THINGS, binPlaces, binShape, buildLitterBins } from '../src/litterBins';
import { LAMP_BEHIND_CURB, lampPlaces } from '../src/lampPosts';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = streetTreePlaces(map.roads);
const lamps = lampPlaces(map.roads, trees);
const benches = benchPlaces(sidewalkStretches(map.roads, map.buildings), trees, lamps);
const bins = binPlaces(lamps, [...trees, ...benches]);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

/** How far a point is from a road's middle line. */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

describe("downtown Main's litter bins", () => {
  it('stand beside about every other lamp post, on both sides of the street', () => {
    expect(bins.length).toBeGreaterThanOrEqual(lamps.length / 2 - 2);
    expect(bins.length).toBeLessThanOrEqual(Math.ceil(lamps.length / 2));
    const north = bins.filter((b) => b.z < mainAt(main, b.x)!.z).length;
    expect(north).toBeGreaterThanOrEqual(3);
    expect(bins.length - north).toBeGreaterThanOrEqual(3);
    for (const b of bins) expect(Math.min(...lamps.map((l) => Math.hypot(l.x - b.x, l.z - b.z)))).toBeCloseTo(BIN_FROM_LAMP, 1);
  });

  it('stand on the sidewalk behind the curb, not in the street or a building', () => {
    for (const b of bins) {
      const at = mainAt(main, b.x)!;
      expect(Math.hypot(b.x - at.x, b.z - at.z)).toBeGreaterThan(at.width / 2 + LAMP_BEHIND_CURB - 0.2);
      expect(map.buildings.some(({ p }) => inside(p, b.x, b.z))).toBe(false);
      for (const r of map.roads) if (r.n !== MAIN && (r.k === 'major' || r.k === 'minor')) expect(fromLine(r.p, b.x, b.z)).toBeGreaterThan(r.w / 2 + BIN_RADIUS);
    }
  });

  it('keep clear of the street trees and benches', () => {
    for (const b of bins) for (const t of [...trees, ...benches]) expect(Math.hypot(t.x - b.x, t.z - b.z)).toBeGreaterThanOrEqual(CLEAR_OF_THINGS);
  });

  it('are bin-sized, standing on the ground, within the props budget', () => {
    const shape = binShape();
    shape.computeBoundingBox();
    const size = shape.boundingBox!.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(BIN_HEIGHT - 0.08);
    expect(size.y).toBeLessThan(BIN_HEIGHT + 0.05);
    expect(size.x).toBeGreaterThan(BIN_RADIUS * 2);
    expect(size.x).toBeLessThan(BIN_RADIUS * 2 + 0.1);
    expect(shape.boundingBox!.min.y).toBeCloseTo(0, 5);
    expect(shape.getAttribute('position').count / 3).toBeLessThan(1000);
  });

  it('are one instanced mesh, one per bin', () => {
    const mesh = buildLitterBins(bins, () => 10);
    expect(mesh.count).toBe(bins.length);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).y).toBeCloseTo(10.015);
  });
});
