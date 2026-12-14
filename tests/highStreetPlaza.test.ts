import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { PLAZA, highStreetPlazaGeometry } from '../src/highStreetPlaza';
import { MAIN, mainAt } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[]; areas: { k: string; p: number[] }[] };
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const inABuilding = (x: number, z: number) => map.buildings.some(({ p }) => inside(p, x, z));
const [nw, ne, se, sw] = PLAZA;
/** A point across the plaza (s from west to east) and down it (t from Main to the far end). */
const at = (s: number, t: number): [number, number] => {
  const left = [nw[0] + (sw[0] - nw[0]) * t, nw[1] + (sw[1] - nw[1]) * t], right = [ne[0] + (se[0] - ne[0]) * t, ne[1] + (se[1] - ne[1]) * t];
  return [left[0] + (right[0] - left[0]) * s, left[1] + (right[1] - left[1]) * s];
};

describe('the plaza at the end of High Street', () => {
  it('fills the gap between its two buildings', () => {
    for (const t of [0.2, 0.5, 0.8]) {
      expect(inABuilding(...at(0.5, t))).toBe(false);
      const [lx, lz] = at(0, t), [rx, rz] = at(1, t);
      expect(inABuilding(lx - 0.5, lz), `west wall at z ${lz.toFixed(1)}`).toBe(true);
      expect(inABuilding(rx + 0.5, rz), `east wall at z ${rz.toFixed(1)}`).toBe(true);
    }
  });

  it("covers the map's little park there", () => {
    const park = map.areas.find((a) => a.k === 'park' && inside(a.p, ...at(0.5, 0.5)))!;
    expect(park).toBeDefined();
    for (let i = 0; i < park.p.length; i += 2) {
      // Each corner of the park is within the plaza, or within a metre of its edge.
      const [x, z] = [park.p[i], park.p[i + 1]];
      const near = [-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => inside(PLAZA.flat(), x + dx, z + dz)));
      expect(near, `park corner ${x}, ${z}`).toBe(true);
    }
  });

  it("starts under Main's south sidewalk, clear of the street", () => {
    const m = mainAt(main, (nw[0] + ne[0]) / 2)!;
    expect(Math.min(nw[1], ne[1])).toBeGreaterThan(m.z + m.width / 2);
    const walks = sidewalkStretches(map.roads, map.buildings).flatMap((s) => s.slice(1).map((b, i) => [...s[i].curb, ...s[i].outer, ...b.outer, ...b.curb]));
    for (const s of [0.2, 0.5, 0.8]) expect(walks.some((q) => inside(q, ...at(s, 0.01))), `north edge at ${s}`).toBe(true);
  });

  it('is a surface facing up, its paving squares on the diagonal', () => {
    const geometry = highStreetPlazaGeometry(() => 0);
    const pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    const index = geometry.getIndex()!;
    const v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < index.count; i += 3) {
      v.forEach((p, k) => p.fromBufferAttribute(pos, index.getX(i + k)));
      expect(new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0])).y).toBeGreaterThan(0);
    }
    // Walking due east, both tile coordinates change: the squares are turned 45 degrees.
    const a = 0, b = 1;
    const du = uv.getX(b) - uv.getX(a), dv = uv.getY(b) - uv.getY(a);
    expect(Math.abs(Math.abs(du) - Math.abs(dv))).toBeLessThan(0.15 * Math.hypot(du, dv));
  });
});
