import { describe, expect, it } from 'vitest';
import { BestScore, bestKeyFor } from '../src/drive/best';
import { stepCar, type CarInput, type CarState } from '../src/drive/car';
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
