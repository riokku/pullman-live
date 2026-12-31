import { describe, expect, it } from 'vitest';
import { besideCar, BODY, keepOut, walk, type Walker } from '../src/drive/onFoot';
import { BuildingIndex } from '../src/drive/obstacles';

const DT = 1 / 60, RUN = 6;
const START: Walker = { x: 0, z: 0, heading: 0, speed: 0, up: 0, vy: 0, landed: 1 };
const STILL = { ahead: 0, turn: 0, jump: false };
const going = (steps: Partial<typeof STILL>, seconds: number, from = START) => {
  let w = from;
  for (let t = 0; t < seconds; t += DT) w = walk(w, { ...STILL, ...steps }, DT, RUN);
  return w;
};

describe('on foot', () => {
  it('runs the way you face, soon at full speed, and stops when you let go', () => {
    const ran = going({ ahead: 1 }, 2);
    expect(ran.speed).toBeCloseTo(RUN, 1);
    expect(ran.z).toBeGreaterThan(RUN * 1.7);
    expect(ran.x).toBeCloseTo(0);
    expect(going({}, 1, ran).speed).toBeLessThan(0.1);
  });

  it('backs away slowly', () => {
    const back = going({ ahead: -1 }, 2);
    expect(back.z).toBeLessThan(-1);
    expect(back.speed).toBeGreaterThan(-RUN / 2);
  });

  it('turns right the same way the car does, even standing still', () => {
    // Facing +z (south), right is west: -x.
    const turned = going({ turn: 1, ahead: 1 }, 0.3);
    expect(turned.x).toBeLessThan(0);
    const spot = going({ turn: 1 }, 0.5);
    expect(spot.heading).toBeLessThan(-1);
    expect([spot.x, spot.z]).toEqual([0, 0]);
  });

  it('jumps as high as a fence and comes down again, however long you hold it', () => {
    let w = START, highest = 0, landings = 0;
    for (let t = 0; t < 3; t += DT) {
      const next = walk(w, { ...STILL, jump: t < 0.1 }, DT, RUN);
      if (w.up > 0 && next.up === 0) landings++;
      w = next;
      highest = Math.max(highest, w.up);
    }
    expect(highest).toBeGreaterThan(0.9);
    expect(highest).toBeLessThan(1.6);
    expect([w.up, landings]).toEqual([0, 1]);
  });

  it('covers the same ground however many frames are drawn', () => {
    const far = (fps: number) => { let w = START; for (let i = 0; i < 2 * fps; i++) w = walk(w, { ...STILL, ahead: 1 }, 1 / fps, RUN); return w.z; };
    expect(Math.abs(far(30) - far(120))).toBeLessThan(0.3);
  });
});

describe('getting out of the car', () => {
  const half = { width: 1, length: 2.2 }, car = { x: 10, z: 20, heading: 0 };

  it("is on the driver's side, else the other, else behind, else not at all", () => {
    // Facing +z, the car's left is +x.
    expect(besideCar(car, half, () => false)!.x).toBeGreaterThan(car.x + half.width + BODY);
    expect(besideCar(car, half, (x) => x > car.x)!.x).toBeLessThan(car.x - half.width - BODY);
    const behind = besideCar(car, half, (x) => x !== car.x)!;
    expect(behind.z).toBeLessThan(car.z - half.length - BODY);
    expect(besideCar(car, half, () => true)).toBeNull();
  });

  it('turns with the car', () => {
    // Facing +x, the car's left is -z.
    expect(besideCar({ ...car, heading: Math.PI / 2 }, half, () => false)!.z).toBeLessThan(car.z - half.width);
  });
});

describe('walls and cars', () => {
  const wall = new BuildingIndex([{ p: [-20, 5, 20, 5, 20, 15, -20, 15, -20, 5] }]);
  const solid = (x: number, z: number) => wall.push(x, z, BODY);

  it('stop you walking through, and let you slide along', () => {
    let w: Walker = { ...START, heading: 0.6 };
    for (let t = 0; t < 2; t += DT) w = keepOut(walk(w, { ...STILL, ahead: 1 }, DT, RUN), [], solid);
    expect(w.z).toBeLessThanOrEqual(5 - BODY + 1e-6);
    expect(w.x).toBeGreaterThan(4);
  });

  it('leave you alone when nothing is in the way', () => {
    expect(keepOut(START, [{ x: 5, z: 0, r: 1 }], solid)).toBe(START);
    expect(keepOut(START, [{ x: 0.5, z: 0, r: 1 }], solid).x).toBeLessThan(-BODY);
  });
});
