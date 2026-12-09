import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { mph, OFF_ROAD_TOP_SPEED, REVERSE_TOP_SPEED, stepCar, TOP_SPEED, type CarInput, type CarState } from '../src/drive/car';
import { RoadIndex } from '../src/drive/roads';

const still: CarState = { x: 0, z: 0, heading: 0, speed: 0 };

/** Runs the car for `seconds` with the same controls held, at 60 frames a second. */
function drive(car: CarState, input: CarInput, seconds: number, onRoad = true): CarState {
  for (let t = 0; t < seconds; t += 1 / 60) car = stepCar(car, input, 1 / 60, onRoad);
  return car;
}

describe('car handling', () => {
  it('pulls away forwards (+z at heading 0) and levels off at top speed', () => {
    const after2 = drive(still, { pedal: 1, steer: 0 }, 2);
    expect(after2.speed).toBeGreaterThan(10);
    expect(after2.z).toBeGreaterThan(5);
    expect(Math.abs(after2.x)).toBeLessThan(1e-9);
    const flatOut = drive(still, { pedal: 1, steer: 0 }, 30);
    expect(flatOut.speed).toBeLessThanOrEqual(TOP_SPEED);
    expect(flatOut.speed).toBeGreaterThan(TOP_SPEED * 0.9);
    expect(mph(flatOut.speed)).toBeGreaterThan(45);
  });

  it('coasts to a stop, and brakes before it reverses', () => {
    const moving = { ...still, speed: 15 };
    expect(drive(moving, { pedal: 0, steer: 0 }, 30).speed).toBe(0);
    const braked = drive(moving, { pedal: -1, steer: 0 }, 0.5);
    expect(braked.speed).toBeGreaterThanOrEqual(0);
    expect(braked.speed).toBeLessThan(15);
    const reversing = drive(still, { pedal: -1, steer: 0 }, 10);
    expect(reversing.speed).toBeLessThan(0);
    expect(reversing.speed).toBeGreaterThanOrEqual(-REVERSE_TOP_SPEED);
    expect(reversing.z).toBeLessThan(0);
  });

  it('only turns when moving, right towards -x and left towards +x', () => {
    expect(drive(still, { pedal: 0, steer: 1 }, 1).heading).toBe(0);
    const right = drive({ ...still, speed: 10 }, { pedal: 0.5, steer: 1 }, 1);
    const left = drive({ ...still, speed: 10 }, { pedal: 0.5, steer: -1 }, 1);
    expect(right.x).toBeLessThan(-1);
    expect(left.x).toBeGreaterThan(1);
  });

  it('bogs down off the road', () => {
    const offRoad = drive({ ...still, speed: TOP_SPEED }, { pedal: 1, steer: 0 }, 5, false);
    expect(offRoad.speed).toBeLessThanOrEqual(OFF_ROAD_TOP_SPEED + 0.5);
  });
});

describe('RoadIndex', () => {
  // A 10 m wide street running 200 m along +x, and a footpath crossing it.
  const roads: MapRoad[] = [
    { k: 'minor', w: 10, p: [0, 0, 200, 0] },
    { k: 'path', w: 2, p: [100, -100, 100, 100] },
  ];
  const index = new RoadIndex(roads);

  it('knows when you are on the street, and that footpaths are not streets', () => {
    expect(index.onRoad(50, 0)).toBe(true);
    expect(index.onRoad(150, 6)).toBe(true); // within the width plus a little verge
    expect(index.onRoad(150, 12)).toBe(false);
    expect(index.onRoad(100, 60)).toBe(false); // on the footpath
  });

  it('finds the nearest street and which way it runs', () => {
    const near = index.nearestRoad(120, 40)!;
    expect(near.x).toBeCloseTo(120);
    expect(near.z).toBeCloseTo(0);
    expect(near.heading).toBeCloseTo(Math.PI / 2); // along +x
    expect(index.nearestRoad(120, 500, 100)).toBeNull();
  });

  it('puts cars on top of bridge decks, which run straight from bank to bank', () => {
    // A bridge from x=0 (ground 10 m) to x=100 (ground 20 m) over a river bed at 0 m.
    const ground = (x: number) => (x <= 0 ? 10 : x >= 100 ? 20 : 0);
    const bridged = new RoadIndex([{ k: 'major', w: 10, p: [0, 0, 100, 0], b: 1 }], (x) => ground(x));
    expect(bridged.bridgeDeckAt(50, 0)).toBeCloseTo(15);
    expect(bridged.bridgeDeckAt(50, 30)).toBeNull();
    // A road down by the river passes under it, not up onto it.
    expect(bridged.bridgeDeckAt(50, 0, 0.5)).toBeNull();
    expect(index.bridgeDeckAt(50, 0)).toBeNull();
  });
});
