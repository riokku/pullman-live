import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import { BENCH_FROM_WALL, BENCH_LENGTH, CLEAR_OF_THINGS, benchPlaces, benchShape, buildBenches } from '../src/benches';
import { SIDEWALK_SPAN, sidewalkStretches } from '../src/downtownSidewalks';
import { lampPlaces } from '../src/lampPosts';
import { MAIN, mainAt, streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = streetTreePlaces(map.roads);
const lamps = lampPlaces(map.roads, trees);
const places = benchPlaces(sidewalkStretches(map.roads, map.buildings), trees, lamps);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const downtown = map.buildings.filter(({ p }) => p.some((v, i) => i % 2 === 0 && v > SIDEWALK_SPAN.fromX - 20 && v < SIDEWALK_SPAN.toX + 20));

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const inABuilding = (x: number, z: number) => downtown.some(({ p }) => inside(p, x, z));

/** Which way the bench's seat faces, from its heading. */
const facing = (heading: number) => [Math.sin(heading), Math.cos(heading)] as const;

describe("downtown Main's benches", () => {
  it('stand along both sidewalks', () => {
    expect(places.length).toBeGreaterThanOrEqual(8);
    expect(places.length).toBeLessThanOrEqual(30);
    const north = places.filter((b) => b.z < mainAt(main, b.x)!.z).length;
    expect(north).toBeGreaterThanOrEqual(3);
    expect(places.length - north).toBeGreaterThanOrEqual(3);
  });

  it('have their backs to a shop wall and face the street', () => {
    for (const b of places) {
      const [fx, fz] = facing(b.heading);
      // Just behind the bench is a building, the length of the bench; where it stands is not.
      for (const along of [-BENCH_LENGTH / 2, 0, BENCH_LENGTH / 2]) {
        const sx = b.x + fz * along, sz = b.z - fx * along;
        expect(inABuilding(sx - fx * (BENCH_FROM_WALL + 0.3), sz - fz * (BENCH_FROM_WALL + 0.3)), `behind bench at x ${b.x.toFixed(1)}`).toBe(true);
        expect(inABuilding(sx, sz), `bench at x ${b.x.toFixed(1)}`).toBe(false);
      }
      // Facing Main: a step forward brings it nearer the street's middle.
      const at = mainAt(main, b.x)!;
      const ahead = mainAt(main, b.x + fx)!;
      expect(Math.hypot(b.x + fx - ahead.x, b.z + fz - ahead.z)).toBeLessThan(Math.hypot(b.x - at.x, b.z - at.z));
    }
  });

  it('keep clear of the street trees, lamp posts and each other', () => {
    for (const b of places) {
      for (const t of [...trees, ...lamps]) expect(Math.hypot(t.x - b.x, t.z - b.z)).toBeGreaterThanOrEqual(CLEAR_OF_THINGS);
      for (const o of places) if (o !== b) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeGreaterThan(12);
    }
  });

  it('stay off the crossing streets', () => {
    const crossing = map.roads.filter((r) => r.n !== MAIN && (r.k === 'major' || r.k === 'minor'));
    for (const b of places) {
      for (const r of crossing) {
        let best = Infinity;
        for (let i = 0; i + 3 < r.p.length; i += 2) {
          const [ax, az, bx, bz] = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]];
          const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
          const t = l2 ? Math.max(0, Math.min(1, ((b.x - ax) * (bx - ax) + (b.z - az) * (bz - az)) / l2)) : 0;
          best = Math.min(best, Math.hypot(b.x - (ax + (bx - ax) * t), b.z - (az + (bz - az) * t)));
        }
        expect(best).toBeGreaterThan(r.w / 2 + 3);
      }
    }
  });

  it('are bench-sized, seat towards +z, standing on the ground', () => {
    const shape = benchShape();
    shape.computeBoundingBox();
    const size = shape.boundingBox!.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(BENCH_LENGTH, 1);
    expect(size.y).toBeGreaterThan(0.8);
    expect(size.y).toBeLessThan(1);
    expect(size.z).toBeLessThan(0.75);
    expect(shape.boundingBox!.min.y).toBeCloseTo(0, 5);
    // The back leans away from the seat's front edge.
    expect(shape.boundingBox!.min.z).toBeLessThan(-0.3);
    expect(shape.boundingBox!.max.z).toBeGreaterThan(0.2);
    // Well within the props budget.
    expect(shape.getAttribute('position').count / 3).toBeLessThan(1000);
  });

  it('are one instanced mesh, one per bench', () => {
    const mesh = buildBenches(places, () => 10);
    expect(mesh.count).toBe(places.length);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).y).toBeCloseTo(10.015);
  });
});
