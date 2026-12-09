import { describe, expect, it } from 'vitest';
import { AIR_GRAVITY, grounded, stepAir, type Air } from '../src/drive/air';
import { glide } from '../src/drive/car';

/** Drives along +z at `speed` over ground shaped `groundAt`, for `seconds`; returns what happened. */
function run(groundAt: (x: number, z: number) => number, speed: number, seconds: number, z0 = 0) {
  let air: Air = grounded(groundAt(0, z0));
  let z = z0, launches = 0, highest = -Infinity, flown = 0;
  let landing: { impact: number; airtime: number } | null = null;
  for (let t = 0; t < seconds; t += 1 / 60) {
    z += speed / 60;
    const step = stepAir(air, 0, z, 0, 1, speed, 1 / 60, groundAt);
    air = step.air;
    if (step.launched) launches++;
    if (step.landed) landing = step.landed;
    if (air.flying) { flown += 1 / 60; highest = Math.max(highest, air.y - groundAt(0, z)); }
  }
  return { air, launches, landing, highest, flown, z };
}

const flat = () => 0;
/** A hill: up a 20% slope to a crest at z = 50, then down a 20% slope. */
const hill = (_x: number, z: number) => 10 - 0.2 * Math.abs(z - 50);
/** A gentle rise and fall, like most streets. */
const gentle = (_x: number, z: number) => 3 * Math.cos((z - 50) / 40);
/** A flat road that ends at a 6 m drop. */
const ledge = (_x: number, z: number) => (z < 50 ? 6 : 0);

describe('jumps', () => {
  it('never leaves flat ground', () => {
    expect(run(flat, 24, 3).launches).toBe(0);
  });

  it('stays on a gentle rise and fall', () => {
    expect(run(gentle, 24, 4).launches).toBe(0);
  });

  it('takes off over a sharp crest at speed, flies, and lands with a thump', () => {
    const r = run(hill, 22, 4);
    expect(r.launches).toBe(1);
    expect(r.highest).toBeGreaterThan(0.5);
    expect(r.landing!.airtime).toBeGreaterThan(0.4);
    expect(r.landing!.impact).toBeGreaterThan(2);
    expect(r.air.flying).toBe(false);
  });

  it('stays on the ground over the same crest when slow', () => {
    expect(run(hill, 6, 15).launches).toBe(0);
  });

  it('jumps over a crest in reverse too', () => {
    let air: Air = grounded(hill(0, 80));
    let z = 80, launched = false;
    for (let t = 0; t < 4; t += 1 / 60) {
      z -= 10 / 60;
      const step = stepAir(air, 0, z, 0, 1, -10, 1 / 60, hill);
      air = step.air;
      launched ||= step.launched;
    }
    expect(launched).toBe(true);
  });

  it('drops off a ledge and falls under gravity', () => {
    const r = run(ledge, 15, 2, 40);
    expect(r.launches).toBe(1);
    // Fell 6 m: about sqrt(2 × 6 / g) seconds.
    expect(r.landing!.airtime).toBeCloseTo(Math.sqrt((2 * 6) / AIR_GRAVITY), 1);
  });

  it('is never thrown up too fast, even off a steep bank', () => {
    const cliff = (_x: number, z: number) => (z < 50 ? z * 1.5 : 75);
    let air: Air = grounded(cliff(0, 40));
    let z = 40;
    for (let t = 0; t < 1 && !air.flying; t += 1 / 60) {
      z += 24 / 60;
      air = stepAir(air, 0, z, 0, 1, 24, 1 / 60, cliff).air;
    }
    expect(air.flying).toBe(true);
    expect(air.vy).toBeLessThanOrEqual(7);
  });
});

describe('gliding through the air', () => {
  it('keeps its speed and line, whatever the pedals', () => {
    const car = glide({ x: 0, z: 0, heading: 0, speed: 20 }, 0, 0.5);
    expect(car.speed).toBe(20);
    expect(car.z).toBeCloseTo(10);
    expect(car.x).toBeCloseTo(0);
  });

  it('twists the nose when steering, but keeps flying the same way', () => {
    const car = glide({ x: 0, z: 0, heading: 0, speed: 20 }, 1, 0.5);
    expect(car.heading).toBeLessThan(-0.2);
    expect(car.x).toBeCloseTo(0);
    expect(car.drift).toBeCloseTo(car.heading);
  });
});
