import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUS_MODEL_URL, busShape } from '../src/transit/busModel';

describe('bus model', () => {
  it('has a small file', () => {
    const file = `public/${BUS_MODEL_URL}`;
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(40_000);
  });

  it('splits the bus into the route-coloured livery and the rest, turned to face north', () => {
    const root = new THREE.Group();
    const livery = new THREE.MeshStandardMaterial({ color: '#ffffff', name: 'bus_livery' });
    const glass = new THREE.MeshStandardMaterial({ color: '#2b3440', name: 'bus_glass' });
    // Modelled facing +z: the windscreen is at the front.
    root.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 3, 11).translate(0, 1.5, 0), livery));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.2, 0.1).translate(0, 2, 5.5), glass));

    const shape = busShape(root);
    expect(shape.livery.getAttribute('position').count).toBe(36);
    expect(shape.livery.getAttribute('color')).toBeUndefined();
    const rest = shape.rest.getAttribute('position');
    expect(rest.count).toBe(36);
    expect(shape.rest.getAttribute('color').getX(0)).toBeCloseTo(glass.color.r);
    // The windscreen ends up at the north (-z) end.
    expect(rest.getZ(0)).toBeLessThan(-5);
  });
});
