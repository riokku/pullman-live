import { describe, expect, it } from 'vitest';
import { bump, easeSteer, stepCar, type CarState } from '../src/drive/car';
import { BuildingIndex } from '../src/drive/obstacles';
import { TAXI } from '../src/drive/cars';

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
  it('eases in to full lock over about a seventh of a second', () => {
    let steer = 0;
    steer = easeSteer(steer, 1, 1 / 60);
    expect(steer).toBeGreaterThan(0);
    expect(steer).toBeLessThan(0.2);
    for (let i = 0; i < 9; i++) steer = easeSteer(steer, 1, 1 / 60);
    expect(steer).toBe(1);
  });

  it('eases back to straight a little faster, and swings across through the middle', () => {
    let steer = 1;
    for (let i = 0; i < 6; i++) steer = easeSteer(steer, 0, 1 / 60);
    expect(steer).toBe(0);
    steer = 1;
    steer = easeSteer(steer, -1, 1 / 60);
    expect(steer).toBeLessThan(1);
    expect(steer).toBeGreaterThan(0);
  });

  it('means a quick tap only nudges the car', () => {
    let tapped: CarState = { x: 0, z: 0, heading: 0, speed: 20 };
    let held: CarState = { ...tapped };
    let steer = 0;
    for (let i = 0; i < 3; i++) {
      steer = easeSteer(steer, 1, 1 / 60);
      tapped = stepCar(tapped, { pedal: 0, steer }, 1 / 60, true);
      held = stepCar(held, { pedal: 0, steer: 1 }, 1 / 60, true);
    }
    expect(Math.abs(tapped.heading)).toBeLessThan(Math.abs(held.heading) * 0.6);
  });
});
