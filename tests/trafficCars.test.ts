import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TRAFFIC_CARS, buildCar } from '../src/carKit';
import { TRAFFIC_LENGTH, loadTrafficLooks, trafficLook } from '../src/trafficCars';

/** A model of a body, a roof sign and a tyre, 5 m long, its tail at z = -2 (off-centre). */
function model(): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 5).translate(0, 0.8, 0.5), new THREE.MeshStandardMaterial({ color: '#f2b632', name: 'taxi_paint' }));
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.3).translate(0, 1.4, 0), new THREE.MeshStandardMaterial({ color: '#fff6dc', name: 'taxi_sign' }));
  const tyre = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.6).translate(1, 0.3, 2), new THREE.MeshStandardMaterial({ color: '#262626', name: 'taxi_tyre' }));
  root.add(body, sign, tyre);
  return root;
}

describe('traffic cars', () => {
  it('draws the traffic with the storybook cars built in code', async () => {
    const looks = await loadTrafficLooks();
    expect(looks).toHaveLength(TRAFFIC_CARS.length);
    expect(looks.length).toBeGreaterThan(1);
    for (const look of looks) {
      expect(look.getAttribute('position').count / 3).toBeLessThan(2000);
      // The painted light reaches the body too: its corners are tinted, darker low down than up top.
      const colour = look.getAttribute('color'), paint = look.getAttribute('paint'), position = look.getAttribute('position');
      let low = 0, high = 0;
      for (let v = 0; v < colour.count; v++) {
        if (!paint.getX(v)) continue;
        if (position.getY(v) < 0.5) low = Math.max(low, colour.getX(v));
        if (position.getY(v) > 1.2) high = Math.max(high, colour.getX(v));
      }
      expect(high).toBeGreaterThan(low);
    }
  });

  it('paints the body with each car\'s colour and keeps the rest the model\'s own', () => {
    const look = trafficLook(model());
    const paint = look.getAttribute('paint');
    const colour = look.getAttribute('color');
    expect(look.getAttribute('position').count).toBe(36 * 3); // body, sign and tyre: 12 triangles each
    // The body is white (so the car's colour shows true) and marked to take it.
    expect(paint.getX(0)).toBe(1);
    expect([colour.getX(0), colour.getY(0), colour.getZ(0)]).toEqual([1, 1, 1]);
    // The tyre keeps its dark colour whatever colour the car is.
    const last = look.getAttribute('position').count - 1;
    expect(paint.getX(last)).toBe(0);
    expect(colour.getX(last)).toBeCloseTo(new THREE.Color('#262626').r);
  });

  it('leaves out the parts asked, and fits every look to the length the drive mode bumps into', () => {
    const look = trafficLook(model(), /_sign$/);
    expect(look.getAttribute('position').count).toBe(24 * 3);
    const box = look.boundingBox!;
    expect(box.max.z - box.min.z).toBeCloseTo(TRAFFIC_LENGTH);
    expect(box.max.z + box.min.z).toBeCloseTo(0); // centred front to back
    expect(box.min.y).toBeCloseTo(0); // wheels still on the ground
  });

  it('marks each wheel\'s axle on every traffic model, so its wheels can turn', () => {
    for (const spec of TRAFFIC_CARS) {
      const url = spec.name;
      const look = trafficLook(buildCar(spec));
      const axles = look.getAttribute('wheelAxle');
      const position = look.getAttribute('position');
      // Four different axles, each a wheel's radius up, and every wheel corner within a wheel of its axle.
      const found = new Set<string>();
      let wheelCorners = 0;
      for (let v = 0; v < axles.count; v++) {
        if (axles.getW(v) === 0) continue;
        wheelCorners++;
        found.add(`${axles.getX(v).toFixed(3)},${axles.getY(v).toFixed(3)},${axles.getZ(v).toFixed(3)}`);
        const away = Math.hypot(position.getY(v) - axles.getY(v), position.getZ(v) - axles.getZ(v));
        expect(away, url).toBeLessThanOrEqual(look.userData.wheelRadius * 1.15);
      }
      expect(found.size, url).toBe(4);
      expect(wheelCorners, url).toBeGreaterThan(100);
      expect(wheelCorners, url).toBeLessThan(axles.count / 2);
      for (const axle of found) expect(Number(axle.split(',')[1]), url).toBeCloseTo(look.userData.wheelRadius, 1);
      expect(look.userData.wheelRadius, url).toBeGreaterThan(0.25);
      expect(look.userData.wheelRadius, url).toBeLessThan(0.5);
      // The marking used to find them isn't kept.
      expect(look.getAttribute('give'), url).toBeUndefined();
    }
  });

  it('gives a model with no tyres no wheels to turn', () => {
    const plain = new THREE.Group();
    plain.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 5), new THREE.MeshStandardMaterial({ name: 'van_paint' })));
    const look = trafficLook(plain);
    expect(look.userData.wheelRadius).toBe(0);
    expect(Array.from(look.getAttribute('wheelAxle').array as ArrayLike<number>).every((a) => a === 0)).toBe(true);
  });
});
