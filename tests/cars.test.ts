import { describe, expect, it } from 'vitest';
import { BestScore, bestKeyFor } from '../src/drive/best';
import { scrubbing, stepCar, type CarInput, type CarState } from '../src/drive/car';
import { carOf, CARS, TAXI, type CarInfo } from '../src/drive/cars';
import { carShape } from '../src/drive/carShapes';
import { keptAfter, meet, TREE_BREAK_SPEED, treeSmashable, type Smashable } from '../src/drive/smashables';

const car = (kind: string): CarInfo => carOf(kind);
const still: CarState = { x: 0, z: 0, heading: 0, speed: 0 };
const gas: CarInput = { pedal: 1, steer: 0 };

/** Holds the gas for `seconds` at 60 frames a second, on the road or off it. */
function floorIt(info: CarInfo, seconds: number, onRoad = true): CarState {
  let state = still;
  for (let t = 0; t < seconds; t += 1 / 60) state = stepCar(state, gas, 1 / 60, onRoad, info.handling);
  return state;
}

/** How far round (radians) the car turns in a second at full lock, starting at `speed`. */
function turnIn(info: CarInfo, speed: number): number {
  let state: CarState = { ...still, speed };
  for (let t = 0; t < 1; t += 1 / 60) state = stepCar(state, { pedal: 1, steer: 1 }, 1 / 60, true, info.handling);
  return -state.heading;
}

/**
 * The sideways pull (in g) the car turns with at full lock, held at `speed` for a second
 * (the speed is put back each frame, as if the gas just held it there).
 */
function pullAt(info: CarInfo, speed: number, grip = 1): number {
  let state: CarState = { ...still, speed };
  let yaw = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    const next = stepCar({ ...state, speed }, { pedal: 0, steer: 1 }, 1 / 60, true, info.handling, grip);
    yaw = (state.heading - next.heading) * 60;
    state = next;
  }
  return (yaw * speed) / 9.81;
}

/** How far (m) the car takes to stop from `speed` with the brake down. */
function stoppingFrom(info: CarInfo, speed: number, grip = 1): number {
  let state: CarState = { ...still, speed };
  while (state.speed > 0.3) state = stepCar(state, { pedal: -1, steer: 0 }, 1 / 60, true, info.handling, grip);
  return state.z;
}

/** 30 mph, in m/s. */
const MPH_30 = 13.41;

const smallTree = (): Smashable => ({ x: 0, z: 0, r: 0.5, breakAt: TREE_BREAK_SPEED, keep: 0.72, standing: true });
const bigTree = (): Smashable => treeSmashable({ x: 0, z: 0, y: 0, height: 16, radius: 4, conifer: false, shade: 0.5 });

describe('the cars to pick from', () => {
  it('has the four cars Chris chose, the taxi first', () => {
    expect(CARS.map((c) => c.kind)).toEqual(['taxi', 'hatchback', 'pickup', 'tractor']);
    expect(TAXI.kind).toBe('taxi');
  });

  it('falls back to the taxi for an unknown or missing saved choice', () => {
    expect(carOf('tractor').kind).toBe('tractor');
    expect(carOf('spaceship')).toBe(TAXI);
    expect(carOf(null)).toBe(TAXI);
  });

  it('drives the taxi exactly like the original car', () => {
    const a = stepCar({ ...still, speed: 10 }, { pedal: 1, steer: 0.5 }, 0.1, true);
    const b = stepCar({ ...still, speed: 10 }, { pedal: 1, steer: 0.5 }, 0.1, true, TAXI.handling);
    expect(b).toEqual(a);
  });
});

describe('how each car drives', () => {
  it('makes the hatchback quickest and the tractor slowest', () => {
    const top = Object.fromEntries(CARS.map((c) => [c.kind, floorIt(c, 30).speed]));
    expect(top.hatchback).toBeGreaterThan(top.taxi);
    expect(top.taxi).toBeGreaterThan(top.pickup);
    expect(top.tractor).toBeLessThan(12);
    expect(top.tractor).toBeGreaterThan(8);
  });

  it('gets the hatchback off the line fastest', () => {
    expect(floorIt(car('hatchback'), 2).speed).toBeGreaterThan(floorIt(car('taxi'), 2).speed);
    expect(floorIt(car('taxi'), 2).speed).toBeGreaterThan(floorIt(car('pickup'), 2).speed);
  });

  it('turns the hatchback tightest and the pickup widest', () => {
    expect(turnIn(car('hatchback'), 6)).toBeGreaterThan(turnIn(car('taxi'), 6));
    expect(turnIn(car('taxi'), 6)).toBeGreaterThan(turnIn(car('pickup'), 6));
  });

  it('holds each car to its own grip in a fast corner: the hatchback most, the tractor least', () => {
    const grip = { taxi: 0.92, hatchback: 1.06, pickup: 0.82, tractor: 0.55 };
    for (const info of CARS) {
      const speed = info.kind === 'tractor' ? 10 : 20;
      expect(pullAt(info, speed)).toBeCloseTo(grip[info.kind as keyof typeof grip], 1);
    }
  });

  it('runs wide, scrubbing off speed, when steered harder than its grip, and says so', () => {
    const fast = stepCar({ ...still, speed: 20 }, { pedal: 0, steer: 1 }, 1 / 60, true, TAXI.handling);
    expect(fast.pushing).toBeGreaterThan(0.3);
    const coasting = stepCar({ ...still, speed: 20 }, { pedal: 0, steer: 0 }, 1 / 60, true, TAXI.handling);
    expect(fast.speed).toBeLessThan(coasting.speed);
    // A gentle bend at the same speed is well within the grip.
    expect(stepCar({ ...still, speed: 20 }, { pedal: 0, steer: 0.1 }, 1 / 60, true, TAXI.handling).pushing).toBeUndefined();
  });

  it('scrubs the front tyres (marks, smoke, more lean) only when well past the grip', () => {
    const at = (speed: number, steer: number) => scrubbing(stepCar({ ...still, speed }, { pedal: 0, steer }, 1 / 60, true, TAXI.handling));
    // Full lock at 45 mph: well past it.
    expect(at(20, 1)).toBeGreaterThan(0.5);
    // A bend taken with a little too much steering hardly shows.
    expect(at(20, 0.5)).toBeLessThan(at(20, 1));
    // A gentle bend, or full lock at parking speeds: nothing.
    expect(at(20, 0.1)).toBe(0);
    expect(at(3, 1)).toBe(0);
    // It never goes past 1.
    expect(scrubbing({ ...still, speed: 20, pushing: 0.99 })).toBe(1);
  });

  it('scrubs sooner on snow, where the grip is half', () => {
    const at = (grip: number) => scrubbing(stepCar({ ...still, speed: 12 }, { pedal: 0, steer: 0.6 }, 1 / 60, true, TAXI.handling, grip));
    expect(at(1)).toBe(0);
    expect(at(0.5)).toBeGreaterThan(0);
  });

  it('swings the hatchback into a turn at once, and the heavy pickup and tractor only after a moment', () => {
    /** Seconds from full lock at 9 mph until the car turns at 90% of its steady rate. */
    const respond = (info: CarInfo) => {
      let state: CarState = { ...still, speed: 4 };
      const steady = pullAt(info, 4);
      for (let t = 0; t < 3; t += 1 / 60) {
        const next = stepCar({ ...state, speed: 4 }, { pedal: 0, steer: 1 }, 1 / 60, true, info.handling);
        if (((state.heading - next.heading) * 60 * 4) / 9.81 >= steady * 0.9) return t;
        state = next;
      }
      return Infinity;
    };
    const time = Object.fromEntries(CARS.map((c) => [c.kind, respond(c)]));
    expect(time.hatchback).toBe(0);
    expect(time.taxi).toBeLessThan(0.15);
    expect(time.pickup).toBeGreaterThan(0.3);
    expect(time.tractor).toBeGreaterThan(time.pickup);
    expect(time.tractor).toBeLessThan(0.6);
  });

  it('keeps a heavy car swinging round a moment after you straighten the wheel', () => {
    const afterLettingGo = (info: CarInfo) => {
      let state: CarState = { ...still, speed: 8 };
      for (let t = 0; t < 1; t += 1 / 60) state = stepCar(state, { pedal: 0, steer: 1 }, 1 / 60, true, info.handling);
      const next = stepCar(state, { pedal: 0, steer: 0 }, 0.1, true, info.handling);
      return state.heading - next.heading;
    };
    expect(afterLettingGo(car('hatchback'))).toBe(0);
    expect(afterLettingGo(car('pickup'))).toBeGreaterThan(0.02);
  });

  it('still turns as tightly once it gets going, and drifts just the same', () => {
    const pickup = car('pickup');
    const light = { ...pickup, handling: { ...pickup.handling, steerLag: 0 } };
    expect(pullAt(pickup, 10)).toBeCloseTo(pullAt(light, 10), 2);
    const drift = (info: CarInfo) => {
      let state: CarState = { ...still, speed: 13 };
      for (let t = 0; t < 1; t += 1 / 60) state = stepCar(state, { pedal: 0, steer: 1, handbrake: true }, 1 / 60, true, info.handling);
      return state.heading;
    };
    expect(drift(pickup)).toBeCloseTo(drift(light), 6);
  });

  it('steers just as nimbly as before at parking speeds', () => {
    const creep = (info: CarInfo) => stepCar({ ...still, speed: 3 }, { pedal: 0, steer: 1 }, 1 / 60, true, info.handling);
    for (const info of CARS) {
      const loose = { ...info, handling: { ...info.handling, cornering: 100 } };
      expect(creep(info)).toEqual(creep(loose));
    }
  });

  it('halves the grip on snow, so the same corner needs to be taken slower', () => {
    expect(pullAt(TAXI, 20, 0.5)).toBeCloseTo(0.46, 2);
    expect(pullAt(car('hatchback'), 20, 0.5)).toBeCloseTo(0.53, 2);
  });

  it('stops the hatchback shortest and the pickup longest, from 30 mph', () => {
    expect(stoppingFrom(car('hatchback'), MPH_30)).toBeCloseTo(6, 0);
    expect(stoppingFrom(TAXI, MPH_30)).toBeCloseTo(7, 0);
    expect(stoppingFrom(car('pickup'), MPH_30)).toBeCloseTo(8.5, 0);
  });

  it('gives the tractor the softest brakes, from a speed it can reach', () => {
    const metres = Object.fromEntries(CARS.map((c) => [c.kind, stoppingFrom(c, 10)]));
    expect(metres.hatchback).toBeLessThan(metres.taxi);
    expect(metres.taxi).toBeLessThan(metres.pickup);
    expect(metres.pickup).toBeLessThan(metres.tractor);
  });

  it('takes about twice as far to stop on snow', () => {
    expect(stoppingFrom(TAXI, MPH_30, 0.5)).toBeGreaterThan(stoppingFrom(TAXI, MPH_30) * 1.7);
  });

  it('lets the pickup and tractor keep going on grass, where the others bog down', () => {
    const offRoad = (kind: string) => floorIt(car(kind), 20, false).speed;
    expect(offRoad('pickup')).toBeGreaterThan(offRoad('taxi') + 2);
    expect(offRoad('tractor')).toBeGreaterThan(offRoad('taxi'));
    expect(offRoad('hatchback')).toBeLessThan(offRoad('taxi'));
  });
});

describe('how hard each car smashes', () => {
  it('needs more speed in the hatchback and less in the pickup to knock a small tree over', () => {
    const at = (kind: string, speed: number) => meet(0, 0, 1, speed, smallTree(), car(kind).strength);
    expect(at('taxi', 5.5)).toBe('smash');
    expect(at('hatchback', 5.5)).not.toBe('smash');
    expect(at('hatchback', 7.5)).toBe('smash');
    expect(at('pickup', 3.5)).toBe('smash');
    expect(at('taxi', 3.5)).not.toBe('smash');
  });

  it('lets only the tractor flatten a big tree, even slowly', () => {
    for (const c of CARS) {
      const met = meet(0, 0, 1, c.kind === 'tractor' ? 5 : 40, bigTree(), c.strength);
      expect(met === 'smash').toBe(c.kind === 'tractor');
    }
  });

  it('slows the hatchback most and the tractor hardly at all', () => {
    const kept = (kind: string) => keptAfter(smallTree(), car(kind).strength);
    expect(kept('taxi')).toBeCloseTo(0.72);
    expect(kept('hatchback')).toBeLessThan(kept('taxi'));
    expect(kept('pickup')).toBeGreaterThan(kept('taxi'));
    expect(kept('tractor')).toBeGreaterThan(0.95);
  });
});

describe('best scores', () => {
  const memory = () => {
    const saved = new Map<string, string>();
    return { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
  };

  it('keeps one best round per car, the taxi in the original place', () => {
    expect(bestKeyFor('taxi')).toBe('pullman-live:drive-best');
    expect(new Set(CARS.map((c) => bestKeyFor(c.kind))).size).toBe(CARS.length);
    const storage = memory();
    new BestScore(storage, bestKeyFor('tractor')).record({ earned: 12, delivered: 1 });
    new BestScore(storage, bestKeyFor('hatchback')).record({ earned: 40, delivered: 3 });
    expect(new BestScore(storage, bestKeyFor('tractor')).best).toEqual({ earned: 12, delivered: 1 });
    expect(new BestScore(storage, bestKeyFor('taxi')).best).toBeNull();
  });
});

describe('the stand-in shapes', () => {
  it('builds each car on the ground, nose to +z, within a few hundred triangles', () => {
    for (const c of CARS) {
      const shape = carShape(c.kind);
      shape.computeBoundingBox();
      const box = shape.boundingBox!;
      expect(box.min.y).toBeCloseTo(0, 5);
      expect(box.max.y).toBeLessThan(3);
      expect(shape.getAttribute('position').count / 3).toBeLessThan(600);
      // The bumping body roughly covers the car's length.
      expect(c.bodyOffset + c.bodyRadius).toBeGreaterThan(box.max.z * 0.8);
    }
  });
});
