import { describe, expect, it } from 'vitest';
import { glide, MOST_SPIN, slideAt, spinFromKnock, stepCar, type CarState } from '../src/drive/car';
import { crashInto } from '../src/drive/traffic';

const coast = { pedal: 0, steer: 0 };

describe('crash spins', () => {
  it('a knock straight on the nose does not spin the car', () => {
    // Facing +z (heading 0), a wall in front pushes straight back (0, -1).
    expect(spinFromKnock(0, 0, -1, 15, 1.3)).toBeCloseTo(0);
  });

  it('a knock on a front corner swings the nose away from it', () => {
    // A push towards the car's left (+x at heading 0) on the nose swings the nose left (+).
    const left = spinFromKnock(0, 0.7, -0.7, 12, 1.3);
    expect(left).toBeGreaterThan(1);
    // The same push on the tail swings the tail left, so the nose goes right (-).
    expect(spinFromKnock(0, 0.7, -0.7, 12, -1.3)).toBeLessThan(-1);
    // From the other side, the other way.
    expect(spinFromKnock(0, -0.7, -0.7, 12, 1.3)).toBeCloseTo(-left);
  });

  it('works whichever way the car faces', () => {
    // Facing east (+x, heading π/2), its left is -z: a push towards -z on the nose swings it left.
    expect(spinFromKnock(Math.PI / 2, -0.7, -0.7, 12, 1.3)).toBeGreaterThan(1);
  });

  it('a soft knock does not spin it, and a huge one spins it at most so fast', () => {
    expect(spinFromKnock(0, 0.7, -0.7, 1, 1.3)).toBe(0);
    expect(spinFromKnock(0, 1, 0, 200, 1.5)).toBe(MOST_SPIN);
  });

  it('the spin turns the nose, slides the car on the way it was going, and fades out', () => {
    let car: CarState = { x: 0, z: 0, heading: 0, speed: 12, spin: 4 };
    let turned = 0;
    for (let i = 0; i < 60; i++) {
      const next = stepCar(car, coast, 1 / 60, true);
      turned += next.heading - car.heading;
      car = next;
    }
    // After a second it has swung well round, and is still mostly going the way it was.
    expect(turned).toBeGreaterThan(1);
    expect(car.z).toBeGreaterThan(5);
    expect(Math.abs(car.x)).toBeLessThan(car.z);
    for (let i = 0; i < 240; i++) car = stepCar(car, coast, 1 / 60, true);
    expect(car.spin).toBeUndefined();
  });

  it('spins for longer on a slippery road', () => {
    const spinAfter = (grip: number) => {
      let car: CarState = { x: 0, z: 0, heading: 0, speed: 12, spin: 4 };
      for (let i = 0; i < 30; i++) car = stepCar(car, coast, 1 / 60, true, undefined, grip);
      return car.spin ?? 0;
    };
    expect(spinAfter(0.5)).toBeGreaterThan(spinAfter(1));
  });

  it('keeps spinning through the air', () => {
    const flying = glide({ x: 0, z: 0, heading: 0, speed: 15, spin: 3 }, 0, 0.1);
    expect(flying.spin).toBe(3);
    expect(flying.heading).toBeCloseTo(0.3);
  });
});

describe('two-way car crashes', () => {
  it('hitting a traffic car at an angle shoves you aside as well as slowing you', () => {
    // Driving north (+z) at 15 m/s into a car whose push points back and to your left.
    const you = { x: 0, z: 0, heading: 0, speed: 15 };
    const crash = crashInto(you, 1, 0.6, -0.8, -1, 2);
    expect(crash.you).toBeDefined();
    const after = slideAt(you, crash.you!.vx, crash.you!.vz);
    // Slower, and sliding towards the left (+x) rather than straight on.
    expect(after.speed).toBeGreaterThan(0);
    expect(after.speed).toBeLessThan(15);
    expect(after.drift ?? 0).toBeLessThan(0);
    expect(Math.atan2(crash.you!.vx, crash.you!.vz)).toBeGreaterThan(0);
  });

  it('a heavier car is pushed about less', () => {
    const you = { x: 0, z: 0, heading: 0, speed: 15 };
    const pushedAside = (weight: number) => Math.abs(crashInto(you, weight, 0.6, -0.8, -1, 2).you!.vx);
    expect(pushedAside(2)).toBeLessThan(pushedAside(0.8));
  });

  it('a slide straight on is no slide at all', () => {
    const after = slideAt({ x: 0, z: 0, heading: 0, speed: 15 }, 0, 10);
    expect(after.speed).toBeCloseTo(10);
    expect(after.drift).toBeUndefined();
  });

  it('shoved backwards, the car rolls backwards', () => {
    const after = slideAt({ x: 0, z: 0, heading: 0, speed: 5 }, 0, -3);
    expect(after.speed).toBeCloseTo(-3);
    expect(after.drift).toBeUndefined();
  });
});
