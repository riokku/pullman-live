import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CAR_MODELS, flattenCar } from '../src/drive/carModels';
import { buildCar, DRIVE_CARS, TRAFFIC_CARS } from '../src/carKit';
import { CARS } from '../src/drive/cars';

describe('car models', () => {
  it('builds a storybook model for every car you can pick, within the triangle budget', () => {
    for (const car of CARS) {
      const { build, parts } = CAR_MODELS[car.kind];
      expect(parts.panes.map((p) => p.side).sort(), car.kind).toEqual(['back', 'front', 'left', 'right']);
      const model = flattenCar(build());
      const triangles = model.getAttribute('position').count / 3;
      expect(triangles, car.kind).toBeGreaterThan(300);
      expect(triangles, car.kind).toBeLessThan(4400);
      // It stands on the ground, about as big as the stand-in it replaces, with a pair of lamps at each end.
      model.computeBoundingBox();
      const size = model.boundingBox!.getSize(new THREE.Vector3());
      expect(model.boundingBox!.min.y, car.kind).toBeCloseTo(0, 1);
      expect(size.z, car.kind).toBeGreaterThan(3.4);
      expect(size.z, car.kind).toBeLessThan(6.2);
      expect(size.x, car.kind).toBeLessThan(2.6);
      expect(model.userData.lamps, car.kind).toBeDefined();
    }
  });

  it('puts each car\'s windows where its glass is, so cracks show on the glass', () => {
    for (const car of CARS) {
      const glass: THREE.Vector3[] = [];
      CAR_MODELS[car.kind].build().traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !(o.material as THREE.Material).name.endsWith('_glass')) return;
        const box = new THREE.Box3().setFromObject(o);
        glass.push(box.min, box.max);
      });
      const all = new THREE.Box3().setFromPoints(glass);
      for (const pane of CAR_MODELS[car.kind].parts.panes) {
        expect(all.containsPoint(new THREE.Vector3(pane.x, pane.y, pane.z)), `${car.kind} ${pane.side}`).toBe(true);
      }
    }
  });

  it('keeps every car the size it was, bumper to bumper, so it bumps into things where it looks like it does', () => {
    for (const spec of [...TRAFFIC_CARS, ...Object.values(DRIVE_CARS)]) {
      for (const distance of ['near', 'far'] as const) {
        const box = new THREE.Box3().setFromObject(buildCar(spec, distance));
        expect(box.max.z, spec.name).toBeCloseTo(spec.length / 2 + 0.12, 2);
        expect(box.min.z, spec.name).toBeCloseTo(-spec.length / 2 - 0.12, 2);
        expect(box.max.x, spec.name).toBeCloseTo(-box.min.x, 2);
        expect(box.max.x, spec.name).toBeLessThan(spec.width / 2 + 0.11);
      }
    }
  });

  it('shades curves smoothly: many corners face a way their own flat triangle does not', () => {
    const taxi = flattenCar(CAR_MODELS.taxi.build());
    const flat = taxi.clone();
    flat.computeVertexNormals();
    const smooth = taxi.getAttribute('normal'), faceted = flat.getAttribute('normal');
    let bent = 0;
    for (let i = 0; i < smooth.count; i++) {
      const along = smooth.getX(i) * faceted.getX(i) + smooth.getY(i) * faceted.getY(i) + smooth.getZ(i) * faceted.getZ(i);
      expect(along).toBeGreaterThan(0);
      if (along < 0.999) bent++;
    }
    expect(bent).toBeGreaterThan(smooth.count * 0.3);
  });

  it('paints the cars warm on top and cool underneath', () => {
    const taxi = flattenCar(CAR_MODELS.taxi.build());
    const position = taxi.getAttribute('position'), colour = taxi.getAttribute('color');
    let low = 0, high = 0;
    for (let i = 0; i < position.count; i++) {
      // The yellow paint: warmer (redder than it is blue) the higher it is.
      if (colour.getX(i) < 0.6 || colour.getZ(i) > 0.4) continue;
      const warmth = colour.getX(i) - colour.getZ(i);
      if (position.getY(i) < 0.5) low = Math.max(low, warmth);
      if (position.getY(i) > 1.4) high = Math.max(high, warmth);
    }
    expect(high).toBeGreaterThan(low);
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
