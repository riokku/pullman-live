import { describe, expect, it } from 'vitest';
import { bump, easeSteer, stepCar, type CarState } from '../src/drive/car';
import { BuildingIndex } from '../src/drive/obstacles';
import { BUS, CARS, TAXI, type CarInfo } from '../src/drive/cars';
import { along, DOWNTOWN, DOWNTOWN_PATH, TimeTrial } from '../src/drive/timeTrial';

/**
 * Drives the taxi with the gas down along a long straight wall (its face at
 * z = 10, facing -z), starting `angle` degrees into it, for `seconds`. Keeps
 * the car out of the wall the way drive mode does: two round ends pushed
 * clear, then a bump.
 */
function alongWall(angle: number, seconds: number): CarState {
  const wall = new BuildingIndex([{ p: [-500, 10, 500, 10, 500, 40, -500, 40, -500, 10] }]);
  let car: CarState = { x: 0, z: 7, heading: Math.PI / 2 - (angle * Math.PI) / 180, speed: 20 };
  for (let t = 0; t < seconds; t += 1 / 60) {
    let next = stepCar(car, { pedal: 1, steer: 0 }, 1 / 60, true, TAXI.handling);
    let hit = null;
    for (let pass = 0; pass < 2; pass++) {
      for (const along of [TAXI.bodyOffset, -TAXI.bodyOffset]) {
        const push = wall.push(next.x + Math.sin(next.heading) * along, next.z + Math.cos(next.heading) * along, TAXI.bodyRadius);
        if (!push) continue;
        next = { ...next, x: next.x + push.dx, z: next.z + push.dz };
        hit = push;
      }
    }
    car = hit ? bump(next, hit.nx, hit.nz) : next;
  }
  return car;
}

describe('hitting walls', () => {
  it('slides along a wall it only grazes, rather than grinding to a stop', () => {
    for (const angle of [5, 10, 20]) {
      const car = alongWall(angle, 1.5);
      expect(car.speed).toBeGreaterThan(15);
      // Turned to run along the wall.
      expect(car.heading).toBeCloseTo(Math.PI / 2, 1);
    }
  });

  it('loses more speed the more squarely it hits, but still slides on', () => {
    const graze = alongWall(10, 0.5).speed;
    const knock = alongWall(35, 0.5).speed;
    expect(knock).toBeLessThan(graze);
    expect(knock).toBeGreaterThan(8);
  });

  it('turns along the wall the way it was going, when reversing too', () => {
    // Reversing at -x, tail first into a wall facing -z, heading turned a little.
    const backing: CarState = { x: 0, z: 0, heading: Math.PI / 2 + 0.3, speed: -6 };
    const after = bump(backing, 0, -1);
    expect(after.speed).toBeLessThan(0);
    expect(Math.abs(after.heading - Math.PI / 2)).toBeLessThan(0.3);
  });

  it('still bounces back from a head-on hit', () => {
    expect(alongWall(80, 0.3).speed).toBeLessThan(5);
    expect(bump({ x: 0, z: 0, heading: 0, speed: 20 }, 0, -1).speed).toBeLessThan(0);
  });
});

describe('steering', () => {
  const MPH = 0.447;
  const DT = 1 / 60;

  /** Seconds to go from `from` to `to` at `speed` m/s. */
  const wheelTime = (info: CarInfo, from: number, to: number, speed: number, sliding = false) => {
    let steer = from, frames = 0;
    while (steer !== to) { steer = easeSteer(steer, to, DT, speed, info.handling, sliding); frames++; }
    return frames * DT;
  };

  /** How far (degrees) a tap on a key this long turns the car, holding `speed` m/s. */
  const tapped = (info: CarInfo, speed: number, seconds: number) => {
    let car: CarState = { x: 0, z: 0, heading: 0, speed };
    let steer = 0;
    for (let i = 0; i < 180; i++) {
      steer = easeSteer(steer, i < Math.round(seconds / DT) ? 1 : 0, DT, speed, info.handling);
      car = { ...stepCar(car, { pedal: 1, steer }, DT, true, info.handling), speed };
    }
    return (Math.abs(car.heading) * 180) / Math.PI;
  };

  /** The radius (metres) of the circle the car drives with the wheel hard over, holding `speed` m/s. */
  const radius = (info: CarInfo, speed: number) => {
    let car: CarState = { x: 0, z: 0, heading: 0, speed }, was = 0;
    for (let i = 0; i < 240; i++) {
      was = car.heading;
      car = { ...stepCar(car, { pedal: 0, steer: 1 }, DT, true, info.handling), speed };
    }
    return (speed * DT) / Math.abs(car.heading - was);
  };

  it('eases the wheel over in about a quarter to a third of a second in town, and more gently flat out', () => {
    for (const info of CARS) {
      const town = wheelTime(info, 0, 1, 25 * MPH);
      expect(town).toBeGreaterThan(0.2);
      expect(town).toBeLessThan(0.35);
      expect(wheelTime(info, 0, 1, info.handling.topSpeed)).toBeLessThan(0.45);
    }
    expect(wheelTime(TAXI, 0, 1, 24)).toBeGreaterThan(wheelTime(TAXI, 0, 1, 11) + 0.05);
  });

  it('comes back to straight quicker, at any speed, and swings across through the middle', () => {
    for (const info of CARS) expect(wheelTime(info, 1, 0, 11)).toBeLessThan(0.15);
    expect(wheelTime(TAXI, 1, 0, 24)).toBe(wheelTime(TAXI, 1, 0, 3));
    const steer = easeSteer(1, -1, DT, 11, TAXI.handling);
    expect(steer).toBeLessThan(1);
    expect(steer).toBeGreaterThan(0);
  });

  it('is flung over as quickly as ever in a handbrake drift', () => {
    for (const info of CARS) expect(wheelTime(info, 0, 1, 15, true)).toBeCloseTo(1 / 7, 1);
  });

  it('means a quick tap only nudges the car, and less the faster it goes', () => {
    for (const info of [...CARS, BUS]) {
      expect(tapped(info, 25 * MPH > info.handling.topSpeed ? info.handling.topSpeed : 25 * MPH, 0.1)).toBeLessThan(2.5);
    }
    // It still does something.
    expect(tapped(TAXI, 25 * MPH, 0.1)).toBeGreaterThan(1);
    expect(tapped(TAXI, 24, 0.1)).toBeLessThan(tapped(TAXI, 25 * MPH, 0.1) * 0.6);
  });

  it('turns tightly when crawling and swings wide at speed', () => {
    // Tight enough to park, and to get round a street corner at 15 mph.
    for (const info of CARS) {
      expect(radius(info, 5 * MPH)).toBeLessThan(3.5);
      expect(radius(info, 15 * MPH)).toBeLessThan(8.5);
    }
    expect(radius(BUS, 5 * MPH)).toBeLessThan(6);
    // The taxi took 11.5 m at 25 mph and 37 m at 45 mph before its steering was loosened.
    expect(radius(TAXI, 25 * MPH)).toBeGreaterThan(13);
    expect(radius(TAXI, 45 * MPH)).toBeGreaterThan(43);
    const [taxi, hatchback, pickup] = CARS.map((info) => radius(info, 25 * MPH));
    expect(hatchback).toBeLessThan(taxi);
    expect(pickup).toBeGreaterThan(taxi);
  });

  it('lets every car round the time trial on the keys alone, close to the middle of the street', () => {
    for (const info of CARS) {
      let car: CarState = { ...DOWNTOWN.start, speed: 0 };
      const trial = new TimeTrial(DOWNTOWN);
      trial.countdown = 0;
      let steer = 0, d = 23, furthest = 0;
      // The key pressed a sixth of a second ago: nobody reacts at once.
      const pressed: number[] = Array(10).fill(0);
      for (let t = 0; t < 150 && !trial.finished; t += DT) {
        while (Math.hypot(along(DOWNTOWN_PATH, d).x - car.x, along(DOWNTOWN_PATH, d).z - car.z) < 8) d += 0.5;
        const aim = along(DOWNTOWN_PATH, d);
        const want = Math.atan2(aim.x - car.x, aim.z - car.z);
        const off = Math.atan2(Math.sin(car.heading - want), Math.cos(car.heading - want));
        pressed.push(Math.abs(off) > 0.07 ? Math.sign(off) : 0);
        steer = easeSteer(steer, pressed.shift()!, DT, car.speed, info.handling);
        // Main Street at 17 mph, easing off to 13 for the corners.
        const next = stepCar(car, { pedal: car.speed < (Math.abs(off) > 0.3 ? 6 : 7.5) ? 1 : 0, steer }, DT, true, info.handling);
        trial.update(DT, car.x, car.z, next.x, next.z);
        car = next;
        let away = Infinity;
        for (let near = d - 16; near < d + 2; near += 0.5) {
          const p = along(DOWNTOWN_PATH, near);
          away = Math.min(away, Math.hypot(p.x - car.x, p.z - car.z));
        }
        furthest = Math.max(furthest, away);
      }
      expect(trial.finished, info.name).toBe(true);
      expect(furthest, info.name).toBeLessThan(4);
    }
  });
});
