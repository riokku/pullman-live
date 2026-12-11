import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { CAR_MODELS, flattenCar } from '../src/drive/carModels';
import { carShape } from '../src/drive/carShapes';
import { CARS, type CarKind } from '../src/drive/cars';
import { settleOnWheels, STILL_WHEELS, takeWheels, turnWheels, type Contact, type WheelDriving } from '../src/drive/wheels';

async function model(kind: CarKind): Promise<THREE.BufferGeometry> {
  await MeshoptDecoder.ready;
  const file = readFileSync(`public/${CAR_MODELS[kind]!.url}`);
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) =>
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(data, '', resolve, reject));
  return flattenCar(gltf.scene);
}

/** Four wheels, two each side and two at each end, sitting on the ground, and none of them left in the body. */
function expectFourWheels(shape: THREE.BufferGeometry, name: string): void {
  const before = shape.getAttribute('position').count;
  const lamps = shape.userData.lamps as unknown;
  const { body, wheels } = takeWheels(shape);
  expect(wheels, name).toHaveLength(4);
  expect(wheels.filter((w) => w.front), name).toHaveLength(2);
  expect(wheels.filter((w) => w.x > 0), name).toHaveLength(2);
  for (const wheel of wheels) {
    // Each sits on the ground: its axle is its radius up.
    expect(wheel.y, name).toBeCloseTo(wheel.radius, 1);
    expect(wheel.radius, name).toBeGreaterThan(0.25);
    expect(wheel.radius, name).toBeLessThan(0.9);
    // Its shape is centred on its axle, so it can spin in place.
    wheel.geometry.computeBoundingBox();
    const middle = wheel.geometry.boundingBox!.getCenter(new THREE.Vector3());
    expect(middle.length(), name).toBeLessThan(0.01);
  }
  // Front and back pairs line up across the car.
  const [a, b] = wheels.filter((w) => w.front);
  expect(a.z, name).toBeCloseTo(b.z, 1);
  // Nothing lost: the body and wheels together have every triangle, and the body has no tyres left.
  const after = body.getAttribute('position').count + wheels.reduce((n, w) => n + w.geometry.getAttribute('position').count, 0);
  expect(after, name).toBe(before);
  expect(Array.from(body.getAttribute('give').array as ArrayLike<number>).every((g) => g > 0), name).toBe(true);
  // The lamps, for the headlights, stay with the body.
  expect(body.userData.lamps, name).toEqual(lamps);
}

describe('taking the wheels off a car', () => {
  it('finds four wheels on every stand-in shape', () => {
    for (const car of CARS) expectFourWheels(carShape(car.kind), `${car.kind} stand-in`);
  });

  it('finds four wheels on every Blender model, hubcaps in their tyres', async () => {
    for (const car of CARS) expectFourWheels(await model(car.kind), car.kind);
  });

  it('gives the tractor big back wheels and small front ones', async () => {
    const { wheels } = takeWheels(await model('tractor'));
    const front = wheels.find((w) => w.front)!, back = wheels.find((w) => !w.front)!;
    expect(back.radius).toBeGreaterThan(front.radius * 1.4);
    expect(back.z).toBeLessThan(0);
    expect(front.z).toBeGreaterThan(0);
  });

  it('leaves a car with no tyres marked whole', () => {
    const box = new THREE.BoxGeometry(2, 1, 4).toNonIndexed();
    box.setAttribute('give', new THREE.BufferAttribute(new Float32Array(box.getAttribute('position').count).fill(1), 1));
    const { body, wheels } = takeWheels(box);
    expect(wheels).toHaveLength(0);
    expect(body).toBe(box);
  });
});

describe('turning the wheels', () => {
  const driving: WheelDriving = { speed: 10, steer: 0, pedal: 1, locked: false, flying: false, grip: 1 };

  it('rolls them at the car\'s speed, small wheels faster than big ones', () => {
    const turn = turnWheels(STILL_WHEELS, driving, 0.5, 1, 0.1);
    // 10 m/s for 0.1 s is 1 m: two radians on a half-metre wheel, one on a metre wheel.
    expect(turn.front).toBeCloseTo(2);
    expect(turn.back).toBeCloseTo(1);
  });

  it('rolls them backwards when reversing, and not at all standing still', () => {
    expect(turnWheels(STILL_WHEELS, { ...driving, speed: -3 }, 0.5, 0.5, 0.1).frontRate).toBeLessThan(0);
    const still = turnWheels(STILL_WHEELS, { ...driving, speed: 0, pedal: 0 }, 0.5, 0.5, 0.1);
    expect(still.front).toBe(0);
    expect(still.back).toBe(0);
  });

  it('locks the back wheels in a handbrake drift while the front ones roll on', () => {
    const turn = turnWheels(STILL_WHEELS, { ...driving, locked: true }, 0.4, 0.4, 0.1);
    expect(turn.backRate).toBe(0);
    expect(turn.frontRate).toBeCloseTo(25);
  });

  it('keeps them spinning in a jump, slowing gently', () => {
    const rolling = turnWheels(STILL_WHEELS, driving, 0.4, 0.4, 0.1);
    const flying = turnWheels(rolling, { ...driving, speed: 0, flying: true }, 0.4, 0.4, 0.5);
    expect(flying.frontRate).toBeGreaterThan(rolling.frontRate * 0.6);
    expect(flying.frontRate).toBeLessThan(rolling.frontRate);
  });

  it('spins the back wheels faster than the car goes, pulling away on snow', () => {
    const pulling = { ...driving, speed: 2 };
    const dry = turnWheels(STILL_WHEELS, pulling, 0.4, 0.4, 0.1);
    const snow = turnWheels(STILL_WHEELS, { ...pulling, grip: 0.5 }, 0.4, 0.4, 0.1);
    expect(dry.backRate).toBeCloseTo(dry.frontRate);
    expect(snow.backRate).toBeGreaterThan(snow.frontRate * 2);
    // Once moving, the tyres bite and the spin stops.
    const quick = turnWheels(STILL_WHEELS, { ...pulling, speed: 12, grip: 0.5 }, 0.4, 0.4, 0.1);
    expect(quick.backRate).toBeCloseTo(quick.frontRate);
  });

  it('steers the front wheels the way you turn, less at speed', () => {
    const slow = turnWheels(STILL_WHEELS, { ...driving, speed: 1, steer: 1 }, 0.4, 0.4, 0.1);
    const fast = turnWheels(STILL_WHEELS, { ...driving, speed: 25, steer: 1 }, 0.4, 0.4, 0.1);
    // Steering right turns the wheels towards the car's right side (-x), a negative turn about the up axis.
    expect(slow.steer).toBeLessThan(-0.4);
    expect(fast.steer).toBeCloseTo(slow.steer * (1 + 1 / 25) / 2, 2);
    expect(turnWheels(STILL_WHEELS, { ...driving, steer: -1 }, 0.4, 0.4, 0.1).steer).toBeGreaterThan(0);
  });
});

describe('sitting the car on its wheels', () => {
  // A taxi's wheels: 0.9 m either side, 1.55 m in front of and behind its middle.
  const taxi: Contact[] = [
    { x: 0.9, z: 1.55, front: true }, { x: -0.9, z: 1.55, front: true },
    { x: 0.9, z: -1.55, front: false }, { x: -0.9, z: -1.55, front: false },
  ];
  /** Where a wheel at `c` touches the ground, if the car sits as `s` says (small tilts). */
  const wheelBottom = (s: ReturnType<typeof settleOnWheels>, c: Contact, i: number) =>
    s.height - c.z * Math.tan(s.pitch) + c.x * Math.tan(s.roll) + s.springs[i];

  it('sits level on level ground, at the ground\'s height', () => {
    const s = settleOnWheels(() => 3.3, 10, 20, 0.7, taxi);
    expect(s.height).toBeCloseTo(3.3);
    expect(s.pitch).toBeCloseTo(0);
    expect(s.roll).toBeCloseTo(0);
    for (const spring of s.springs) expect(spring).toBeCloseTo(0);
  });

  it('tilts nose up on a hill with every wheel on the ground', () => {
    // Facing +z, up a 10% slope.
    const s = settleOnWheels((_, z) => z * 0.1, 0, 0, 0, taxi);
    expect(s.height).toBeCloseTo(0);
    expect(s.pitch).toBeCloseTo(-Math.atan(0.1));
    taxi.forEach((c, i) => expect(wheelBottom(s, c, i)).toBeCloseTo(c.z * 0.1, 2));
  });

  it('sits its wheels on the ground over a crest, rather than sinking its middle to an average', () => {
    // A ridge across the road: the middle is 0.3 m higher than where the wheels are.
    const crest = (_: number, z: number) => -0.3 * (z / 1.55) ** 2;
    const s = settleOnWheels(crest, 0, 0, 0, taxi);
    expect(s.height).toBeCloseTo(-0.3);
    for (const spring of s.springs) expect(spring).toBeCloseTo(0);
  });

  it('lets each wheel\'s spring reach a bump under it', () => {
    // A 10 cm kerb under the front left wheel only.
    const kerb = (x: number, z: number) => (x > 0.5 && z > 1 ? 0.1 : 0);
    const s = settleOnWheels(kerb, 0, 0, 0, taxi);
    taxi.forEach((c, i) => expect(wheelBottom(s, c, i)).toBeCloseTo(kerb(c.x, c.z), 2));
  });

  it('turns with the car: a wheel\'s spot follows the heading', () => {
    // Facing +x (heading 90°), a slope rising towards +x lifts the nose.
    const s = settleOnWheels((x) => x * 0.2, 0, 0, Math.PI / 2, taxi);
    expect(s.pitch).toBeCloseTo(-Math.atan(0.2));
    expect(s.roll).toBeCloseTo(0);
  });
});
