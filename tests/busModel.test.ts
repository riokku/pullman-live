import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildBus, busLight } from '../src/transit/busModel';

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
    // Its roof covers the map's heading arrow (at 3.2 m), as the old model's did.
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
});
