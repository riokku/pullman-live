import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import type { MapData } from '../src/data';
import type { Terrain } from '../src/terrain';
import { buildWalls } from '../src/walls';

const flat = { heightAt: () => 5, step: 4 } as unknown as Terrain;
const highest = (mesh: THREE.Object3D | undefined) => {
  const p = (mesh as THREE.Mesh).geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  return top;
};

describe('buildWalls', () => {
  it('builds a chain-link fence with posts about every 3 m, a top rail and see-through mesh', () => {
    const group = buildWalls({ barriers: [{ k: 'chain', p: [0, 0, 30, 0] }] }, flat);
    const posts = group.getObjectByName('fence-posts') as THREE.InstancedMesh;
    expect(posts.count).toBe(11);
    expect(highest(group.getObjectByName('fence-rails'))).toBeCloseTo(5 + 1.8, 5);
    const mesh = group.getObjectByName('fence-mesh') as THREE.Mesh;
    expect((mesh.material as THREE.Material).transparent).toBe(true);
  });

  it('uses a tagged height', () => {
    const group = buildWalls({ barriers: [{ k: 'chain', p: [0, 0, 10, 0], h: 4 }] }, flat);
    expect(highest(group.getObjectByName('fence-rails'))).toBeCloseTo(9, 5);
  });

  it('builds solid retaining walls and hedges', () => {
    const map: Pick<MapData, 'barriers'> = { barriers: [{ k: 'retaining', p: [0, 0, 20, 0] }, { k: 'hedge', p: [0, 10, 8, 10] }] };
    const group = buildWalls(map, flat);
    expect(highest(group.getObjectByName('retaining-walls'))).toBeCloseTo(6.2, 5);
    expect(highest(group.getObjectByName('hedge-walls'))).toBeCloseTo(6.4, 5);
  });

  it('builds nothing from a map without barriers', () => {
    expect(buildWalls({}, flat).children).toEqual([]);
  });
});
