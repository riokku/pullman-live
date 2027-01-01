import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { bump, mph, OFF_ROAD_TOP_SPEED, REVERSE_TOP_SPEED, stepCar, TOP_SPEED, type CarInput, type CarState } from '../src/drive/car';
import { RoadIndex } from '../src/drive/roads';
import { BuildingIndex, pushOutOfCircle } from '../src/drive/obstacles';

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
    // On the gas but held still (nosed into a wall), it can still turn away.
    expect(stepCar(still, { pedal: 1, steer: 1 }, 0.1, true).heading).toBeLessThan(0);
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
    // Its walks, 3 m beyond the street's edge, are on the deck too, a kerb higher.
    const walks = new RoadIndex([{ k: 'major', w: 10, p: [0, 0, 100, 0], b: 1 }], (x) => ground(x), undefined, () => 3, 0.4);
    expect(walks.bridgeDeckAt(50, 7.5)! - walks.bridgeDeckAt(50, 0)!).toBeCloseTo(0.4);
    expect(walks.bridgeDeckAt(50, 8.5)).toBeNull();
    const bridged = new RoadIndex([{ k: 'major', w: 10, p: [0, 0, 100, 0], b: 1 }], (x) => ground(x));
    expect(bridged.bridgeDeckAt(50, 0)).toBeCloseTo(15);
    expect(bridged.bridgeDeckAt(50, 30)).toBeNull();
    // A road down by the river passes under it, not up onto it.
    expect(bridged.bridgeDeckAt(50, 0, 0.5)).toBeNull();
    expect(index.bridgeDeckAt(50, 0)).toBeNull();
  });
});

describe('bumping into things', () => {
  // A 20 m square building from (0,0) to (20,20).
  const square = [0, 0, 20, 0, 20, 20, 0, 20, 0, 0];
  const buildings = new BuildingIndex([{ p: square }]);

  it('leaves a car alone when it is clear of the building', () => {
    expect(buildings.push(-5, 10, 1.2)).toBeNull();
    expect(buildings.push(40, 40, 1.2)).toBeNull();
  });

  it('pushes a car touching a wall back out to just touching it', () => {
    const push = buildings.push(-0.5, 10, 1.2)!;
    expect(push.nx).toBeCloseTo(-1);
    expect(-0.5 + push.dx).toBeCloseTo(-1.2);
  });

  it('gets a car out even when it ends up inside, by the nearest wall', () => {
    const push = buildings.push(18, 10, 1.2)!; // 2 m in from the east wall
    expect(push.nx).toBeCloseTo(1);
    expect(18 + push.dx).toBeCloseTo(21.2);
  });

  it('lets a car along a street that runs under a building, between its sides', () => {
    const under = new BuildingIndex([{ p: square }], [{ k: 'minor', w: 7, p: [-50, 10, 50, 10] }]);
    for (let x = -10; x <= 30; x++) expect(under.push(x, 10, 1.2)).toBeNull();
    // Too near the side: back towards the middle of the street, not out through the far wall.
    const push = under.push(10, 13, 1.2)!;
    expect([push.dx, push.dz]).toEqual([expect.closeTo(0), expect.closeTo(-0.7)]);
    // The rest of the building is as solid as ever, and so is one with only a service lane drawn under it.
    expect(under.push(18, 4, 1.2)).not.toBeNull();
    expect(new BuildingIndex([{ p: square }], [{ k: 'service', w: 7, p: [-50, 10, 50, 10] }]).push(10, 10, 1.2)).not.toBeNull();
  });

  it('sees along under a building, but not through its floor', () => {
    const under = new BuildingIndex([{ p: square, h: 12 }], [{ k: 'minor', w: 7, p: [-50, 10, 50, 10] }]);
    const sight = (y: number) => under.clearSight({ x: 15, y: 2, z: 10 }, { x: 2, y, z: 10 }, () => 0);
    expect(sight(3)).toBe(1);
    expect(sight(6)).toBeLessThan(0.6);
    expect(sight(6)).toBeGreaterThan(0.3);
  });

  it('keeps cars apart', () => {
    expect(pushOutOfCircle(0, 0, 1, { x: 5, z: 0, r: 2 })).toBeNull();
    const push = pushOutOfCircle(0, 0, 1, { x: 2, z: 0, r: 2 })!;
    expect(push.nx).toBeCloseTo(-1);
    expect(push.dx).toBeCloseTo(-1);
  });

  it('bounces back from a head-on hit, and keeps going when it only scrapes', () => {
    const fast: CarState = { x: 0, z: 0, heading: 0, speed: 20 }; // heading +z
    const headOn = bump(fast, 0, -1); // a wall facing back at the car
    expect(headOn.speed).toBeLessThan(0);
    expect(headOn.speed).toBeGreaterThan(-10);
    const scrape = bump({ ...fast, heading: Math.PI / 2 - 0.2 }, 0, -1); // nearly along the wall
    expect(scrape.speed).toBeGreaterThan(10);
    expect(scrape.speed).toBeLessThan(20);
    expect(bump(fast, 0, 1).speed).toBe(20); // the wall is behind: driving away is fine
  });
});

describe('the chase camera seeing past buildings', () => {
  // A 10 m tall building from x 10 to 20, across the line of sight, on flat ground.
  const wall = [10, -50, 20, -50, 20, 50, 10, 50, 10, -50];
  const buildings = new BuildingIndex([{ p: wall, h: 10 }]);
  const flat = () => 0;
  const car = { x: 0, y: 2, z: 0 };

  it('knows how tall the building at a spot is, roof included', () => {
    expect(buildings.tallestAt(15, 0)).toBe(12);
    expect(buildings.tallestAt(5, 0)).toBe(0);
  });

  it('sees all the way when nothing is in the way', () => {
    expect(buildings.clearSight(car, { x: -14, y: 6, z: 0 }, flat)).toBe(1);
  });

  it('stops at the wall when a building is between the car and the camera', () => {
    const clear = buildings.clearSight(car, { x: 14, y: 6, z: 0 }, flat);
    expect(clear * 14).toBeGreaterThan(9);
    expect(clear * 14).toBeLessThanOrEqual(10);
  });

  it('sees over a building lower than the line of sight', () => {
    const low = new BuildingIndex([{ p: wall, h: 2 }]);
    expect(low.clearSight({ x: 0, y: 5, z: 0 }, { x: 14, y: 8, z: 0 }, flat)).toBe(1);
  });
});

describe('drifting', () => {
  const fast: CarState = { x: 0, z: 0, heading: 0, speed: 18 };
  const steps = (car: CarState, input: CarInput, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) car = stepCar(car, input, 1 / 60, true);
    return car;
  };

  it('never slides without the handbrake', () => {
    let car = fast;
    for (let t = 0; t < 2; t += 1 / 60) {
      car = stepCar(car, { pedal: 1, steer: 1 }, 1 / 60, true);
      expect(car.drift).toBeUndefined();
    }
  });

  it('swings the nose round faster with the handbrake, while the car slides on', () => {
    const gripping = steps(fast, { pedal: 0, steer: 1 }, 0.6);
    const drifting = steps(fast, { pedal: 0, steer: 1, handbrake: true }, 0.6);
    expect(Math.abs(drifting.heading)).toBeGreaterThan(Math.abs(gripping.heading) * 1.4);
    // Nose turned right (heading down) but still sliding the old way: the drift is the gap between them.
    expect(drifting.drift!).toBeLessThan(-0.2);
  });

  it('slows the car steadily, not with a hard stop, and slides it sideways', () => {
    const braked = steps(fast, { pedal: -1, steer: 0 }, 0.5);
    const drifted = steps(fast, { pedal: 0, steer: 1, handbrake: true }, 0.5);
    expect(drifted.speed).toBeGreaterThan(braked.speed + 2);
    expect(drifted.speed).toBeGreaterThan(13);
    expect(drifted.speed).toBeLessThan(fast.speed);
  });

  it('keeps a drift within about 70 degrees', () => {
    const car = steps(fast, { pedal: 1, steer: 1, handbrake: true }, 3);
    expect(Math.abs(car.drift ?? 0)).toBeLessThanOrEqual(1.2);
  });

  it('grips again and straightens out once the handbrake is let go', () => {
    const sliding = steps(fast, { pedal: 0, steer: 1, handbrake: true }, 0.6);
    const after = steps(sliding, { pedal: 1, steer: 0 }, 2);
    expect(after.drift).toBeUndefined();
  });

  it('is just a brake at a crawl', () => {
    const slow = steps({ x: 0, z: 0, heading: 0, speed: 3 }, { pedal: 0, steer: 1, handbrake: true }, 0.5);
    expect(slow.speed).toBe(0);
    expect(slow.drift).toBeUndefined();
  });

  it('straightens out after a bump', () => {
    expect(bump({ ...fast, drift: 0.5 }, 0, -1).drift).toBeUndefined();
  });
});
