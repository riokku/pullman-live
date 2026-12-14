import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapBuilding, MapRoad } from '../src/data';
import { BENCH_LENGTH, benchPlaces } from '../src/benches';
import { BIKE_COLOURS, BIKE_REACH, CLEAR_OF_THINGS, HOOP_HEIGHT, HOOP_LENGTH, bikeShape, buildBikeRacks, hoopPlaces, hoopShape } from '../src/bikeRacks';
import { sidewalkStretches } from '../src/downtownSidewalks';
import { lampPlaces } from '../src/lampPosts';
import { streetTreePlaces } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const trees = streetTreePlaces(map.roads);
const lamps = lampPlaces(map.roads, trees);
const benches = benchPlaces(sidewalkStretches(map.roads, map.buildings), trees, lamps);
const hoops = hoopPlaces(benches, map.buildings, trees, lamps);

function inside(p: readonly number[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}
const inABuilding = (x: number, z: number) => map.buildings.some(({ p }) => inside(p, x, z));

describe("downtown Main's bike racks", () => {
  it('stand in pairs on both sides of the street', () => {
    expect(hoops.length % 2).toBe(0);
    expect(hoops.length).toBeGreaterThanOrEqual(10);
    const north = hoops.filter((h) => Math.abs(h.heading) < Math.PI / 2).length;
    expect(north).toBeGreaterThanOrEqual(4);
    expect(hoops.length - north).toBeGreaterThanOrEqual(4);
  });

  it('stand beside a bench, clear of the bench itself', () => {
    for (const h of hoops) {
      const near = Math.min(...benches.map((b) => Math.hypot(b.x - h.x, b.z - h.z)));
      expect(near).toBeGreaterThan(BENCH_LENGTH / 2 + 0.5);
      expect(near).toBeLessThan(4);
    }
  });

  it('stand out from a shop wall, with room for a bike, not inside a building', () => {
    for (const h of hoops) {
      const nx = Math.sin(h.heading), nz = Math.cos(h.heading);
      expect(inABuilding(h.x - nx * 1.4, h.z - nz * 1.4), `behind hoop at x ${h.x.toFixed(1)}`).toBe(true);
      // The whole bike, from the wall end to the street end, is out on the sidewalk.
      for (const out of [-BIKE_REACH, 0, BIKE_REACH]) expect(inABuilding(h.x + nx * out, h.z + nz * out), `hoop at x ${h.x.toFixed(1)}`).toBe(false);
    }
  });

  it('keep clear of the street trees and lamp posts', () => {
    for (const h of hoops) for (const t of [...trees, ...lamps]) expect(Math.hypot(t.x - h.x, t.z - h.z)).toBeGreaterThanOrEqual(CLEAR_OF_THINGS);
  });

  it('have bikes on most of them, in several colours', () => {
    const bikes = hoops.filter((h) => h.bike);
    expect(bikes.length).toBeGreaterThan(hoops.length / 2);
    expect(bikes.length).toBeLessThan(hoops.length);
    expect(new Set(bikes.map((h) => h.colour)).size).toBeGreaterThanOrEqual(3);
  });

  it('are hoop- and bike-sized, standing on the ground, within the props budget', () => {
    for (const [shape, length, tall] of [
      [hoopShape(), HOOP_LENGTH, HOOP_HEIGHT],
      [bikeShape(BIKE_COLOURS[0]), 1.7, 1],
    ] as const) {
      shape.computeBoundingBox();
      const size = shape.boundingBox!.getSize(new THREE.Vector3());
      expect(size.z).toBeGreaterThan(length - 0.1);
      expect(size.z).toBeLessThan(length + 0.2);
      expect(size.y).toBeGreaterThan(tall - 0.1);
      expect(size.y).toBeLessThan(tall + 0.1);
      expect(size.x).toBeLessThan(0.6);
      expect(shape.boundingBox!.min.y).toBeGreaterThan(-0.05);
      expect(shape.boundingBox!.min.y).toBeLessThan(0.02);
      expect(shape.getAttribute('position').count / 3).toBeLessThan(2000);
    }
  });

  it('are instanced: one mesh of hoops, and one of bikes per colour', () => {
    const group = buildBikeRacks(hoops, () => 10);
    const hoopMesh = group.getObjectByName('bike-rack-hoops') as THREE.InstancedMesh;
    expect(hoopMesh.count).toBe(hoops.length);
    let bikes = 0;
    group.traverse((o) => {
      if (o.name.startsWith('bikes-')) bikes += (o as THREE.InstancedMesh).count;
    });
    expect(bikes).toBe(hoops.filter((h) => h.bike).length);
    const m = new THREE.Matrix4();
    hoopMesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).y).toBeCloseTo(10.015);
  });
});
