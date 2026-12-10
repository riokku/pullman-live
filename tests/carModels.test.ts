import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CAR_MODELS, flattenCar } from '../src/drive/carModels';
import { CARS } from '../src/drive/cars';

describe('car models', () => {
  it('has a small model file for every car that lists one', () => {
    expect(CAR_MODELS.taxi).toBeDefined();
    for (const { url, parts } of Object.values(CAR_MODELS)) {
      expect(parts.panes.map((p) => p.side).sort()).toEqual(['back', 'front', 'left', 'right']);
      const file = `public/${url}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(100_000);
    }
  });

  it('has a model for every car you can pick', () => {
    for (const car of CARS) expect(CAR_MODELS[car.kind], car.kind).toBeDefined();
  });

  it('flattens a model into one geometry coloured by material, in the model\'s own place', () => {
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshStandardMaterial({ color: '#f2b632' }));
    const wheel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: '#262626', name: 'taxi_tyre' }));
    wheel.position.set(1, 0.35, 1.5);
    root.add(body, wheel);

    const car = flattenCar(root);
    const positions = car.getAttribute('position');
    const colours = car.getAttribute('color');
    expect(positions.count).toBe(72); // two boxes, 12 triangles each
    expect(car.index).toBeNull();
    expect(car.getAttribute('normal').count).toBe(72);

    const yellow = new THREE.Color('#f2b632');
    const black = new THREE.Color('#262626');
    expect(colours.getX(0)).toBeCloseTo(yellow.r);
    expect(colours.getX(71)).toBeCloseTo(black.r);
    // The body can dent; the tyre keeps its shape.
    const give = car.getAttribute('give');
    expect(give.getX(0)).toBe(1);
    expect(give.getX(71)).toBe(0);
    // The wheel keeps its position from the model.
    car.computeBoundingBox();
    expect(car.boundingBox!.max.x).toBeCloseTo(1.15);
    expect(car.boundingBox!.max.z).toBeCloseTo(2);
    // It has no lamps, so the stand-in lamp spots are used instead.
    expect(car.userData.lamps).toBeUndefined();
  });

  it('notes where the model\'s own lamps are, so their glow sits on them, and keeps that in copies', () => {
    const root = new THREE.Group();
    const lamp = (name: string, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), new THREE.MeshStandardMaterial({ name }));
      mesh.position.set(x, y, z);
      root.add(mesh);
    };
    lamp('taxi_lamp', 0.6, 0.65, 2.45);
    lamp('taxi_lamp', -0.6, 0.65, 2.45);
    lamp('taxi_tail', 0.7, 0.7, -2.45);
    lamp('taxi_tail', -0.7, 0.7, -2.45);
    const car = flattenCar(root).clone();
    const { front, back } = car.userData.lamps;
    expect(front[0][0]).toBeCloseTo(0.6);
    expect(front[0][1]).toBeCloseTo(0.65);
    expect(front[0][2]).toBeGreaterThan(2.5);
    expect(back[1][0]).toBeCloseTo(-0.7);
    expect(back[1][1]).toBeCloseTo(0.7);
    expect(back[1][2]).toBeLessThan(-2.5);
  });
});
