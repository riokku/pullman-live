import { readFileSync, existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { busesAtStops, shelterSpots } from '../src/transit/shelters';
import { STOP_MODELS_URL, stopShapes } from '../src/transit/stopModels';

// A road running north (x = 0, z from 0 to -1000), with one busy stop and one quiet one beside it.
const data = {
  stops: [{ id: 'a', name: 'Busy', x: 8, z: -500 }, { id: 'b', name: 'Quiet', x: 8, z: -800 }],
  shapes: { s: { p: [0, 0, 0, -1000], d: [0, 1000] } },
  trips: [
    ...Array.from({ length: 3 }, (_, i) => ({ id: `t${i}`, route: 'r', service: 'x', shape: 's', headsign: '', block: '', times: [[0, 0, 500, 1]] as [number, number, number, number][] })),
    { id: 'q', route: 'r', service: 'x', shape: 's', headsign: '', block: '', times: [[1, 0, 800, 1]] as [number, number, number, number][] },
  ],
};

describe('bus shelters', () => {
  it('counts the buses calling at each stop', () => {
    expect(busesAtStops(data)).toEqual([3, 1]);
  });

  it('puts shelters only at the busiest stops, on the kerb side, open towards the road', () => {
    const spots = shelterSpots(data, 2);
    expect(spots).toHaveLength(1);
    const [spot] = spots;
    expect(spot.stop).toBe(0);
    // Heading north, the kerb side is east (+x), past the sign and a little behind it (south, +z).
    expect(spot.x).toBeGreaterThan(8);
    expect(spot.z).toBeGreaterThan(-500);
    // Its open side (+z before turning) faces west, back towards the road.
    const open = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), spot.facing);
    expect(open.x).toBeCloseTo(-1);
    expect(open.z).toBeCloseTo(0);
  });

  it('gives about a dozen of the real stops a shelter', () => {
    const transit = JSON.parse(readFileSync('public/data/transit.json', 'utf8')) as TransitData;
    const spots = shelterSpots(transit);
    expect(spots.length).toBeGreaterThanOrEqual(8);
    expect(spots.length).toBeLessThanOrEqual(20);
  });
});

describe('stop models', () => {
  it('has one small file', () => {
    const file = `public/${STOP_MODELS_URL}`;
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(30_000);
  });

  it('splits the sign into its painted panel and the rest', () => {
    const root = new THREE.Group();
    const sign = new THREE.Group();
    sign.name = 'sign';
    sign.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.05), new THREE.MeshStandardMaterial({ name: 'stop_sign_panel' })));
    sign.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), new THREE.MeshStandardMaterial({ name: 'sign_pole', color: '#8d9399' })));
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 1), new THREE.MeshStandardMaterial({ name: 'shelter_frame' }));
    shelter.name = 'shelter';
    root.add(sign, shelter);

    const shapes = stopShapes(root);
    expect(shapes.panel.getAttribute('position').count).toBe(36);
    expect(shapes.sign.getAttribute('position').count).toBe(36);
    expect(shapes.shelter.getAttribute('position').count).toBe(36);
    expect(shapes.sign.getAttribute('color')).toBeDefined();
  });

  it("keeps each object's own size and height (the packed files store them on the object)", () => {
    const root = new THREE.Group();
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial({ name: 'shelter_frame' }));
    shelter.name = 'shelter';
    shelter.scale.setScalar(1.95);
    shelter.position.set(0, 1.26, 0);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: 'stop_sign_panel' }));
    sign.name = 'sign';
    // Where the objects sit in the file is left out.
    root.position.set(100, 0, 0);
    root.add(shelter, sign);
    const box = new THREE.Box3().setFromBufferAttribute(stopShapes(root).shelter.getAttribute('position') as THREE.BufferAttribute);
    expect(box.max.y).toBeCloseTo(1.26 + 1.95);
    expect(box.max.x).toBeCloseTo(1.95);
  });
});
