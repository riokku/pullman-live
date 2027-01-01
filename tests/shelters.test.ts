import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { TransitData } from '../src/data';
import { busesAtStops, shelterSpots } from '../src/transit/shelters';
import { buildStopShapes } from '../src/transit/stopKit';

// A road running north (x = 0, z from 0 to -1000), with one busy stop and one quiet one beside it.
const data = {
  stops: [{ id: 'a', name: 'Busy', x: 8, z: -500 }, { id: 'b', name: 'Quiet', x: 8, z: -800 }],
  shapes: { s: { p: [0, 0, 0, -1000], d: [0, 1000] } },
  services: [{ id: 'x', days: [], start: '20260101', end: '20260531' }, { id: 'y', days: [], start: '20260601', end: '20260831' }],
  trips: [
    ...Array.from({ length: 3 }, (_, i) => ({ id: `t${i}`, route: 'r', service: 'x', shape: 's', headsign: '', block: '', times: [[0, 0, 500, 1]] as [number, number, number, number][] })),
    { id: 'q', route: 'r', service: 'x', shape: 's', headsign: '', block: '', times: [[1, 0, 800, 1]] as [number, number, number, number][] },
  ],
};

describe('bus shelters', () => {
  it('counts the buses calling at each stop', () => {
    expect(busesAtStops(data)).toEqual([3, 1]);
  });

  it('takes the busiest timetable when several follow each other, rather than adding them up', () => {
    const summer = { ...data.trips[0], id: 'summer', service: 'y' };
    expect(busesAtStops({ ...data, trips: [...data.trips, summer, { ...summer, id: 'summer2' }] })).toEqual([3, 1]);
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

describe('the storybook stop', () => {
  const shapes = buildStopShapes();
  const bounds = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);

  it('puts the sign panel up on its pole, facing south, with no colours of its own (the map paints it)', () => {
    const panel = bounds(shapes.panel);
    expect(panel.min.y).toBeGreaterThan(2.4);
    expect(panel.max.y).toBeLessThan(3.55);
    expect(panel.max.x).toBeCloseTo(0.48, 2);
    expect(panel.max.z).toBeGreaterThan(0.05);
    expect(shapes.panel.getAttribute('color')).toBeUndefined();
    const sign = bounds(shapes.sign);
    expect(sign.min.y).toBeCloseTo(0);
    // The white bus stands proud of the panel, so it shows.
    expect(sign.max.z).toBeGreaterThan(panel.max.z);
    expect(shapes.sign.getAttribute('color')).toBeDefined();
  });

  it('builds the shelter about 3.9 m wide and 2.5 m tall, standing on the ground, open to the south', () => {
    const shelter = bounds(shapes.shelter);
    expect(shelter.min.y).toBeCloseTo(0);
    expect(shelter.max.y).toBeGreaterThan(2.4);
    expect(shelter.max.y).toBeLessThan(2.7);
    expect(shelter.max.x).toBeCloseTo(1.95, 1);
    // The roof reaches out over the front (towards the road), the glass is at the back.
    expect(shelter.max.z).toBeGreaterThan(1);
    expect(shelter.min.z).toBeGreaterThan(-1);
  });

  it('keeps the sign small (one at every stop) and the shelter modest', () => {
    const triangles = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
    expect(triangles(shapes.panel) + triangles(shapes.sign)).toBeLessThan(300);
    expect(triangles(shapes.shelter)).toBeLessThan(600);
  });
});
