import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { RoadTops } from '../src/drive/roadTops';
import { buildRoads } from '../src/roads';
import type { Terrain } from '../src/terrain';

describe('the paint on the streets', () => {
  it('lies on top of the asphalt, even where the asphalt is lifted over a fold in the ground', () => {
    // A sharp ridge running along just beside the middle of a wide street.
    const ridged = { heightAt: (_x: number, z: number) => 10 + Math.max(0, 1 - Math.abs(z - 2) / 2), step: 8 } as unknown as Terrain;
    const map = { roads: [{ k: 'major', w: 14, p: [0, 0, 60, 0], l: 4 }], crossings: [{ x: 30, z: 0, s: 'z' }], stops: [] } as unknown as MapData;
    const roads = buildRoads(map, ridged);
    const mesh = (name: string) => (roads.getObjectByName(name) as THREE.Mesh).geometry;
    const tops = new RoadTops(mesh('asphalt')), paint = mesh('road-markings').getAttribute('position');
    for (let i = 0; i < paint.count; i++) expect(paint.getY(i)).toBeGreaterThan(tops.at(paint.getX(i), paint.getZ(i))! + 0.04);
  });
});
