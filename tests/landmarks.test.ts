import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fixBuildings } from '../src/buildingFixes';
import type { BuildingLayer } from '../src/buildings';
import { appendTriangles, lowestGround, roofEdge, surfaceMarks } from '../src/landmarkModels';
import { LAMP, PAINTED } from '../src/paintedAtlas';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';
import type { MapBuilding } from '../src/data';
import { landmarkBuildings, LANDMARKS, outlineCentre, type Landmark } from '../src/landmarks';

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
    usesSheet: false,
    frontDoors: [],
    chimneys: [],
    trims: [], railings: [],
  };
}

describe('landmarks', () => {
  it('replaces the generated block for buildings named in the landmark table', () => {
    const square = (x: number, z: number, n?: string): MapBuilding => ({ p: [x, z, x + 10, z, x + 10, z + 10, x, z + 10, x, z], h: 10, k: 'yes', n });
    const town = [square(0, 0, 'Bryan Hall'), square(50, 0, 'Example Hall'), square(100, 0)];
    const bryan: Landmark = { name: 'Bryan Hall', model: 'bryan.glb', x: 5, z: 5, rotationDegrees: 0 };
    expect(landmarkBuildings(town, [bryan])).toEqual([0]);
    expect(LANDMARKS.map((l) => l.name)).toContain('Bryan Hall');
  });

  it('tells buildings that share a name apart by where the landmark stands', () => {
    const square = (x: number, z: number): MapBuilding => ({ p: [x, z, x + 10, z, x + 10, z + 10, x, z + 10, x, z], h: 10, k: 'apartments', n: 'Building B' });
    const town = [square(0, 0), square(200, 0), square(400, 0)];
    const at = (x: number, z: number): Landmark => ({ name: 'Building B', model: 'b.glb', x, z, rotationDegrees: 0 });
    expect(landmarkBuildings(town, [at(205, 5), at(5, 5)])).toEqual([1, 0]);
    // Nowhere near any of them (the map data moved or reshaped it): the plain block stays.
    expect(landmarkBuildings(town, [at(100, 5)])).toEqual([-1]);
  });

  it('finds a building with no name by where the landmark stands, never a named one there', () => {
    const square = (x: number) => [x, 0, x + 10, 0, x + 10, 10, x, 10];
    const town: MapBuilding[] = [{ p: square(0), h: 8, k: 'yes', n: 'Subway' }, { p: square(0), h: 8, k: 'yes' }, { p: square(20), h: 8, k: 'yes' }];
    const unnamed = (x: number): Landmark => ({ model: 'shop.glb', x, z: 5, rotationDegrees: 0 });
    expect(landmarkBuildings(town, [unnamed(25), unnamed(5)])).toEqual([2, 1]);
    expect(landmarkBuildings(town, [unnamed(50)])).toEqual([-1]);
  });

  it("finds an outline's centre the way the footprint tool does, with or without the closing corner", () => {
    expect(outlineCentre([0, 0, 10, 0, 10, 20, 0, 20, 0, 0])).toEqual([5, 10]);
    expect(outlineCentre([0, 0, 10, 0, 10, 20, 0, 20])).toEqual([5, 10]);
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

  it('marks hand-painted surfaces with where they are in the painted atlas, and leaves the rest of the town unpainted', () => {
    const town = smallTown();
    const painted = [0, 0, 3, 1, 0, 3, 0, 1, 3];
    const plain = [0, 5, 0, 0, 5, 1, 1, 5, 0];
    appendTriangles(town, [
      { index: 1, positions: painted, colours: new Array(9).fill(1), painted: [1, 1, 1], paintedUv: [0, 0.5, 1, 0.5, 0, 1] },
      { index: 2, positions: plain, colours: new Array(9).fill(0.2) },
    ]);
    const geometry = town.mesh.geometry;
    expect(Array.from(geometry.getAttribute('painted').array as Float32Array)).toEqual([0, 0, 0, 1, 1, 1, 0, 0, 0]);
    expect(Array.from(geometry.getAttribute('paintedUv').array as Float32Array)).toEqual([0, 0, 0, 0, 0, 0, 0, 0.5, 1, 0.5, 0, 1, 0, 0, 0, 0, 0, 0]);

    // A later addition keeps the earlier marks.
    appendTriangles(town, [{ index: 2, positions: plain, colours: new Array(9).fill(0.2) }]);
    expect(Array.from(town.mesh.geometry.getAttribute('painted').array as Float32Array).slice(3, 6)).toEqual([1, 1, 1]);
    expect(Array.from(town.mesh.geometry.getAttribute('paintedUv').array as Float32Array).slice(6, 12)).toEqual([0, 0.5, 1, 0.5, 0, 1]);
  });

  it('marks lamps (light bulbs, lanterns) to glow at night, and keeps made-up lit windows off them and off painted surfaces', () => {
    expect(surfaceMarks('audian_theater_lamp', false)).toEqual({ surface: LAMP, windowless: 1 });
    expect(surfaceMarks('audian_theater_painted', true)).toEqual({ surface: PAINTED, windowless: 1 });
    expect(surfaceMarks('silo_windowless', false)).toEqual({ surface: 0, windowless: 1 });
    expect(surfaceMarks('city_hall_brick', false)).toEqual({ surface: 0, windowless: 0 });
  });

  it('marks surfaces painted with a tile of the shared sheet, with no made-up lit windows on them', () => {
    expect(surfaceMarks('thompson_hall_wall_paint_brick', false)).toEqual({ surface: SWATCH_BASE + SWATCHES.indexOf('brick'), windowless: 1 });
    expect(surfaceMarks('thompson_hall_window_paint_glass', false)).toEqual({ surface: SWATCH_BASE + SWATCHES.indexOf('glass'), windowless: 1 });
    // An unknown tile name is an ordinary material.
    expect(surfaceMarks('thompson_hall_wall_paint_marble', false)).toEqual({ surface: 0, windowless: 0 });
  });

  it('seats a model on the lowest ground under its footprint', () => {
    const slope = { heightAt: (x: number, z: number) => 100 + x * 0.1 - z * 0.05 };
    expect(lowestGround([0, 0, 10, 0, 10, 20, 0, 20], slope)).toBeCloseTo(99);
  });

  it("finds each landmark's building in the map data, no two the same, and has its model file", () => {
    const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { buildings: MapBuilding[] };
    fixBuildings(map.buildings); // as the map does first: it names a building the map data leaves unnamed
    const replaced = landmarkBuildings(map.buildings);
    LANDMARKS.forEach((landmark, i) => {
      expect(replaced[i], landmark.name).toBeGreaterThanOrEqual(0);
      expect(existsSync(new URL(`../public/${landmark.model}`, import.meta.url)), landmark.model).toBe(true);
    });
    expect(new Set(replaced).size).toBe(LANDMARKS.length);
  });
});

describe("a landmark model's roof edge", () => {
  const square: [number, number][] = [[0, 0], [0, 10], [10, 10], [10, 0]];
  /** A box model over the square, its top at `top`, as corner points. */
  const box = (top: number) => [0, 0, 0, 10, 0, 0, 10, 0, 10, 0, 0, 10, 0, top, 0, 10, top, 0, 10, top, 10, 0, top, 10];

  it('is the top of the walls', () => {
    expect(roofEdge(box(8), square)).toBe(8);
  });

  it('is not lifted by a tower on one corner', () => {
    const long: [number, number][] = [[0, 0], [0, 10], [30, 10], [30, 0]];
    const body = [0, 8, 0, 0, 8, 10, 30, 8, 10, 30, 8, 0];
    const tower = [0, 14, 0, 3, 14, 0, 0, 14, 3];
    expect(roofEdge([...body, ...tower], long)).toBe(8);
  });

  it('leaves out roof units in the middle, away from the walls', () => {
    expect(roofEdge([...box(8), 5, 12, 5], square)).toBe(8);
  });

  it('is unknown when no part of the model reaches the outline', () => {
    expect(roofEdge([50, 3, 50], square)).toBeNull();
  });
});
