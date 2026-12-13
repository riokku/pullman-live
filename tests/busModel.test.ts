import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARROW_HEIGHT, buildBus, busLight } from '../src/transit/busModel';

describe('storybook bus', () => {
  const bus = buildBus();
  const box = (g: THREE.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!);

  it('splits into the route-coloured livery and the rest, both carrying the painted light', () => {
    for (const part of [bus.livery, bus.rest]) {
      expect(part.index).toBeNull();
      expect(part.getAttribute('color').count).toBe(part.getAttribute('position').count);
    }
    // The livery's colours are only the light (a tint), so the route's colour shows through.
    const livery = bus.livery.getAttribute('color');
    for (let i = 0; i < livery.count; i += 97) expect(Math.abs(livery.getX(i) - livery.getZ(i))).toBeLessThan(0.2);
  });

  it('is a toy-sized city bus standing on the ground, facing north', () => {
    const all = box(bus.livery).clone().union(box(bus.rest));
    expect(all.min.y).toBeCloseTo(0, 2);
    expect(all.max.z - all.min.z).toBeGreaterThan(10);
    expect(all.max.z - all.min.z).toBeLessThan(11);
    // Its roof stands about 3.3 m tall.
    expect(box(bus.rest).max.y).toBeGreaterThan(3.25);
    // The windscreen and destination sign are at the north (-z) end: the amber sign is the most orange colour.
    const colour = bus.rest.getAttribute('color'), position = bus.rest.getAttribute('position');
    let best = 0, signZ = 0;
    for (let i = 0; i < colour.count; i++) {
      const orange = colour.getX(i) - colour.getZ(i);
      if (orange > best && position.getY(i) > 2.5) { best = orange; signZ = position.getZ(i); }
    }
    expect(signZ).toBeLessThan(-4.9);
  });

  it('paints the light warm on top and cool underneath', () => {
    const low = busLight(0.2), high = busLight(3.2);
    expect(high.r).toBeGreaterThan(low.r);
    expect(low.b).toBeGreaterThan(low.r);
    expect(high.r).toBeGreaterThan(high.b);
  });

  it('stays within a small triangle budget, as every bus on the map shares it', () => {
    const triangles = (bus.livery.getAttribute('position').count + bus.rest.getAttribute('position').count) / 3;
    expect(triangles).toBeLessThan(2500);
  });

  it("leaves the map's heading arrow showing on top of the roof", () => {
    // The arrow lies over the front half of the roof, from 1.4 m to 4.2 m ahead of the middle (-z), 1.05 m either side.
    const meshes = [bus.livery, bus.rest].map((g) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    const ray = new THREE.Raycaster();
    for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) {
      for (const z of [-4.2, -3.5, -2.8, -2.1, -1.4]) {
        ray.set(new THREE.Vector3(x, 10, z), new THREE.Vector3(0, -1, 0));
        const top = ray.intersectObjects(meshes)[0]?.point.y ?? 0;
        // The roof is right under the arrow, and nothing on it stands in the way.
        expect(top).toBeGreaterThan(3.25);
        expect(top).toBeLessThan(ARROW_HEIGHT);
      }
    }
  });
});
