import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TRAFFIC_CARS, buildCar } from '../src/carKit';
import { CAR_CLOSE_UP, NearAndFarCars } from '../src/carDetail';
import { TRAFFIC_LENGTH, blinkSignals, carFinish, lightBrakes, loadTrafficLooks, paintByInstance, rollWheels, trafficLook } from '../src/trafficCars';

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
      expect(look.getAttribute('position').count / 3).toBeLessThan(3200);
      const far = look.userData.far as THREE.BufferGeometry;
      expect(far.getAttribute('position').count * 3.5).toBeLessThan(look.getAttribute('position').count);
      expect(far.boundingBox!.max.y).toBeCloseTo(look.boundingBox!.max.y, 1);
      expect(far.userData.wheelRadius).toBeCloseTo(look.userData.wheelRadius as number, 1);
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

  it('draws near cars close up and far ones simply, each with its own colour, wheels and lamps, and hidden ones not at all', async () => {
    const [look] = await loadTrafficLooks();
    const material = new THREE.MeshLambertMaterial();
    const everyone = new THREE.InstancedMesh(look, material, 3);
    const m = new THREE.Matrix4();
    everyone.setMatrixAt(0, m.makeTranslation(0, 0, CAR_CLOSE_UP + 10));
    everyone.setMatrixAt(1, m.makeScale(0, 0, 0));
    everyone.setMatrixAt(2, m.makeTranslation(0, 0, 10));
    ['#ff0000', '#00ff00', '#0000ff'].forEach((c, i) => everyone.setColorAt(i, new THREE.Color(c)));
    for (const name of ['wheelSpin', 'braking', 'indicate']) look.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array([1, 2, 3]), 1));
    const cars = new NearAndFarCars([everyone], [look.userData.far as THREE.BufferGeometry]);
    const [near, far] = cars.group.children as THREE.InstancedMesh[];
    // Before anything's drawn there's no knowing where the camera is: all close up.
    cars.update();
    expect([near.count, far.count]).toEqual([2, 0]);
    near.onBeforeRender(null!, null!, new THREE.PerspectiveCamera(), null!, null!, null!);
    cars.update();
    expect([near.count, far.count]).toEqual([1, 1]);
    expect(near.geometry.getAttribute('wheelSpin').getX(0)).toBe(3);
    expect(far.geometry.getAttribute('indicate').getX(0)).toBe(1);
    const colour = new THREE.Color();
    near.getColorAt(0, colour);
    expect(colour.b).toBe(1);
    far.getColorAt(0, colour);
    expect(colour.r).toBe(1);
    expect(near.geometry.getAttribute('position')).toBe(look.getAttribute('position'));
  });

  it('finds its place in the built-in shader for every change it makes', () => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(material);
    carFinish(material);
    rollWheels(material);
    lightBrakes(material);
    blinkSignals(material);
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = { vertexShader, fragmentShader, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader, null!);
    for (const words of ['vOnCar = position', 'attribute vec4 wheelAxle', 'objectNormal = vec3(objectNormal.x', 'transformed = wheelAxle.xyz', 'vBrake = tail', 'vBlink = step', 'instanceColor.rgb, paint']) {
      expect(shader.vertexShader).toContain(words);
    }
    for (const words of ['carNoise(vec2(vOnCar.z', 'vBrake;', 'vBlink;']) expect(shader.fragmentShader).toContain(words);
    expect(material.flatShading).toBe(false);
  });

  it('gives a model with no tyres no wheels to turn', () => {
    const plain = new THREE.Group();
    plain.add(new THREE.Mesh(new THREE.BoxGeometry(2, 1, 5), new THREE.MeshStandardMaterial({ name: 'van_paint' })));
    const look = trafficLook(plain);
    expect(look.userData.wheelRadius).toBe(0);
    expect(Array.from(look.getAttribute('wheelAxle').array as ArrayLike<number>).every((a) => a === 0)).toBe(true);
  });
});
