import { describe, expect, it } from 'vitest';
import { stepCar, type CarState } from '../src/drive/car';
import { DRY, SNOW_GRIP, surfaceFor, surfaceTip } from '../src/drive/roadSurface';

describe('what the weather does to the road', () => {
  it('is dry with no rain or snow', () => {
    expect(surfaceFor(null, 0, false)).toEqual(DRY);
    expect(surfaceTip(DRY)).toBe('');
  });

  it('is a little slippery and wet in rain, more so in heavy rain', () => {
    const light = surfaceFor('rain', 0.35, false), heavy = surfaceFor('rain', 1, false);
    expect(light.grip).toBeLessThan(1);
    expect(heavy.grip).toBeLessThan(light.grip);
    expect(heavy.grip).toBeGreaterThan(SNOW_GRIP);
    expect(heavy.wet).toBe(1);
    expect(light.snowy).toBe(false);
    expect(surfaceTip(light)).toContain('Wet');
  });

  it('is snowy and slippery while it snows, or with snow on the ground, even if it rains', () => {
    for (const road of [surfaceFor('snow', 0.35, false), surfaceFor(null, 0, true), surfaceFor('rain', 1, true)]) {
      expect(road.snowy).toBe(true);
      expect(road.grip).toBe(SNOW_GRIP);
      expect(road.wet).toBe(0);
      expect(surfaceTip(road)).toContain('Snowy');
    }
  });
});

describe('driving on a slippery road', () => {
  const run = (car: CarState, pedal: number, steer: number, seconds: number, grip: number): CarState => {
    for (let t = 0; t < seconds; t += 1 / 60) car = stepCar(car, { pedal, steer }, 1 / 60, true, undefined, grip);
    return car;
  };
  const moving: CarState = { x: 0, z: 0, heading: 0, speed: 20 };

  it('takes longer to stop', () => {
    const dry = run(moving, -1, 0, 0.6, 1), snow = run(moving, -1, 0, 0.6, SNOW_GRIP);
    expect(dry.speed).toBeLessThan(snow.speed);
    expect(snow.speed).toBeGreaterThan(0);
  });

  it('pulls away more slowly', () => {
    const still: CarState = { x: 0, z: 0, heading: 0, speed: 0 };
    expect(run(still, 1, 0, 2, SNOW_GRIP).speed).toBeLessThan(run(still, 1, 0, 2, 1).speed);
  });

  it('slides wide when you steer at speed, where a dry road grips', () => {
    const dry = run(moving, 1, 1, 0.8, 1), snow = run(moving, 1, 1, 0.8, SNOW_GRIP);
    expect(dry.drift ?? 0).toBe(0);
    // Past the snow's grip the nose turns less, and the car slides on a little the way it was going.
    expect(snow.pushing).toBeGreaterThan(0);
    expect(Math.abs(snow.drift ?? 0)).toBeGreaterThan(0.05);
    expect(Math.abs(snow.heading)).toBeLessThan(Math.abs(dry.heading));
    // A wider turn.
    expect(Math.abs(snow.x)).toBeLessThan(Math.abs(dry.x));
  });

  it('grips again once you straighten up', () => {
    const sliding = run(moving, 1, 1, 0.8, SNOW_GRIP);
    expect(run(sliding, 1, 0, 3, SNOW_GRIP).drift ?? 0).toBe(0);
  });

  it('hardly slides at parking speeds', () => {
    const slow = run({ x: 0, z: 0, heading: 0, speed: 3 }, 0, 1, 0.5, SNOW_GRIP);
    expect(Math.abs(slow.drift ?? 0)).toBeLessThan(0.05);
  });

  it('drives exactly as before on a dry road', () => {
    expect(stepCar(moving, { pedal: 1, steer: 1 }, 1 / 60, true)).toEqual(stepCar(moving, { pedal: 1, steer: 1 }, 1 / 60, true, undefined, 1));
  });
});
