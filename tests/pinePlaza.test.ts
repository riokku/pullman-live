import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import { CROSSING, CROSSING_LIFT, PLAZA, crossingGeometry, plazaGeometry } from '../src/pinePlaza';
import { MAIN, mainAt } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const flat = () => 0;

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const inABuilding = (x: number, z: number) => map.buildings.some(({ p }) => inside(p, x, z));

/** Every triangle of a geometry faces up. */
function facesUp(geometry: THREE.BufferGeometry): boolean {
  const pos = geometry.getAttribute('position');
  const index = geometry.getIndex()!;
  const v = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < index.count; i += 3) {
    v.forEach((p, k) => p.fromBufferAttribute(pos, index.getX(i + k)));
    const n = new THREE.Vector3().subVectors(v[1], v[0]).cross(new THREE.Vector3().subVectors(v[2], v[0]));
    if (n.y <= 0) return false;
  }
  return true;
}

describe('Pine Street Plaza', () => {
  it('fills the gap between its two buildings, from the creek to Main', () => {
    const [nw, ne, se, sw] = PLAZA;
    for (const t of [0.2, 0.5, 0.8]) {
      const z = nw[1] + (sw[1] - nw[1]) * t;
      const left = nw[0] + (sw[0] - nw[0]) * t, right = ne[0] + (se[0] - ne[0]) * t;
      // Its middle is open, and a step beyond each side is a building wall.
      expect(inABuilding((left + right) / 2, z)).toBe(false);
      expect(inABuilding(left - 0.5, z), `west wall at z ${z}`).toBe(true);
      expect(inABuilding(right + 0.5, z), `east wall at z ${z}`).toBe(true);
    }
    // It reaches Main's north sidewalk, a few metres short of the curb.
    const at = mainAt(main, -143)!;
    expect(at.z - at.width / 2 - sw[1]).toBeGreaterThan(1);
    expect(at.z - at.width / 2 - sw[1]).toBeLessThan(8);
  });

  it('is a surface facing up', () => {
    const geometry = plazaGeometry(flat);
    expect(facesUp(geometry)).toBe(true);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.z).toBeCloseTo(PLAZA[0][1]);
    expect(geometry.boundingBox!.max.z).toBeCloseTo(PLAZA[2][1]);
  });
});

describe("Pine Street's crossing of Main", () => {
  const geometry = crossingGeometry(map.roads, flat);

  it('runs from curb to curb, from just west of the plaza to the far side of Pine Street', () => {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(CROSSING.fromX, 0);
    expect(box.max.x).toBeCloseTo(CROSSING.toX, 0);
    const at = mainAt(main, (CROSSING.fromX + CROSSING.toX) / 2)!;
    expect(box.max.z - box.min.z).toBeGreaterThan(at.width - 0.5);
    expect(box.max.z - box.min.z).toBeLessThan(at.width + 1.5);
    // It covers the plaza's mouth and Pine Street's.
    expect(CROSSING.fromX).toBeLessThan(PLAZA[3][0]);
    const pine = map.roads.find((r) => r.n === 'Southeast Pine Street')!;
    expect(CROSSING.toX).toBeGreaterThanOrEqual(pine.p[0] + pine.w / 2 - 0.5);
  });

  it('lies on the asphalt, facing up', () => {
    expect(facesUp(geometry)).toBe(true);
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo(CROSSING_LIFT);
  });
});
