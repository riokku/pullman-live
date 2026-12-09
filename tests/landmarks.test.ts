import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { BuildingLayer } from '../src/buildings';
import { appendTriangles, lowestGround } from '../src/landmarkModels';
import { isLandmark, LANDMARKS } from '../src/landmarks';

/** A buildings layer with one triangle for building 0 and nothing yet for building 1 (a landmark). */
function smallTown(): BuildingLayer {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  geometry.computeVertexNormals();
  return {
    mesh: new THREE.Mesh(geometry),
    triangleOwner: new Uint32Array([0]),
    ranges: [{ start: 0, count: 1 }, { start: 1, count: 0 }, { start: 1, count: 0 }],
  };
}

describe('landmarks', () => {
  it('replaces the generated block for buildings named in the landmark table', () => {
    expect(isLandmark({ p: [], h: 14.6, k: 'university', n: 'Bryan Hall' })).toBe(true);
    expect(isLandmark({ p: [], h: 14.6, k: 'university', n: 'Example Hall' })).toBe(false);
    expect(isLandmark({ p: [], h: 5, k: 'house' })).toBe(false);
    expect(LANDMARKS.map((l) => l.name)).toContain('Bryan Hall');
  });

  it('adds a model to the buildings mesh as that building, so tapping and highlighting find it', () => {
    const town = smallTown();
    const model = [5, 0, 5, 6, 0, 5, 5, 1, 5, 7, 0, 7, 8, 0, 7, 7, 1, 7];
    appendTriangles(town, [{ index: 1, positions: model, colours: new Array(model.length).fill(0.5) }]);

    expect(Array.from(town.triangleOwner)).toEqual([0, 1, 1]);
    expect(town.ranges.slice(0, 2)).toEqual([{ start: 0, count: 1 }, { start: 1, count: 2 }]);
    const positions = town.mesh.geometry.getAttribute('position');
    expect(positions.count).toBe(9);
    expect(Array.from(positions.array as Float32Array).slice(9)).toEqual(model);
    expect(town.mesh.geometry.getAttribute('normal').count).toBe(9);
  });

  it('adds several models in one go, each lit as it faces, keeping the town as it was', () => {
    const town = smallTown();
    const before = Array.from(town.mesh.geometry.getAttribute('normal').array as Float32Array);
    const facingUp = [0, 5, 0, 0, 5, 1, 1, 5, 0];
    const facingSouth = [0, 0, 3, 1, 0, 3, 0, 1, 3];
    appendTriangles(town, [
      { index: 2, positions: facingUp, colours: new Array(9).fill(0.2) },
      { index: 1, positions: facingSouth, colours: new Array(9).fill(0.8) },
    ]);

    expect(Array.from(town.triangleOwner)).toEqual([0, 2, 1]);
    expect(town.ranges).toEqual([{ start: 0, count: 1 }, { start: 2, count: 1 }, { start: 1, count: 1 }]);
    const normals = Array.from(town.mesh.geometry.getAttribute('normal').array as Float32Array);
    expect(normals.slice(0, 9)).toEqual(before);
    expect(normals.slice(9, 12)).toEqual([0, 1, 0]);
    expect(normals.slice(18, 21)).toEqual([0, 0, 1]);
  });

  it('keeps which surfaces have no windows (tanks, smokestacks), so no lit windows are drawn on them at night', () => {
    const town = smallTown();
    const tank = [0, 0, 3, 1, 0, 3, 0, 1, 3];
    const hall = [0, 5, 0, 0, 5, 1, 1, 5, 0];
    appendTriangles(town, [
      { index: 1, positions: tank, colours: new Array(9).fill(0.8), windowless: [1, 1, 1] },
      { index: 2, positions: hall, colours: new Array(9).fill(0.2) },
    ]);
    const tankless = Array.from(town.mesh.geometry.getAttribute('windowless').array as Float32Array);
    expect(tankless).toEqual([0, 0, 0, 1, 1, 1, 0, 0, 0]);

    // A later addition keeps the earlier marks.
    appendTriangles(town, [{ index: 2, positions: hall, colours: new Array(9).fill(0.2), windowless: [1, 1, 1] }]);
    expect(Array.from(town.mesh.geometry.getAttribute('windowless').array as Float32Array)).toEqual([0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1]);
  });

  it('seats a model on the lowest ground under its footprint', () => {
    const slope = { heightAt: (x: number, z: number) => 100 + x * 0.1 - z * 0.05 };
    expect(lowestGround([0, 0, 10, 0, 10, 20, 0, 20], slope)).toBeCloseTo(99);
  });

  it('names each landmark exactly as one building in the map data, and has its model file', () => {
    const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: { n?: string }[] };
    for (const landmark of LANDMARKS) {
      expect(map.buildings.filter((b) => b.n === landmark.name).length, landmark.name).toBe(1);
      expect(existsSync(new URL(`../public/${landmark.model}`, import.meta.url)), landmark.model).toBe(true);
    }
  });
});
