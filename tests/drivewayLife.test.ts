import { describe, expect, it } from 'vitest';
import { drivewayLife } from '../src/drivewayLife';
import type { Driveway } from '../src/driveways';
import { PARKED_LENGTH } from '../src/parkedCars';

/** Driveways 12 m long down to a street at z = 12, a house apart. */
const row = (more: Partial<Driveway> = {}, long = 12): Driveway[] => Array.from({ length: 300 }, (_, i) => ({ x0: i * 20, z0: 0, x1: i * 20, z1: long, ...more }));
const free = () => true;
const life = drivewayLife(row(), free, 500);

describe("what's on the driveways", () => {
  it('parks cars by the house, clear of the sidewalk, and leaves some empty', () => {
    const homes = new Set(life.cars.map((c) => Math.round(c.x / 20)));
    expect(homes.size).toBeGreaterThan(130);
    expect(homes.size).toBeLessThan(220);
    for (const c of life.cars) {
      expect(c.z - PARKED_LENGTH / 2).toBeGreaterThan(0.5);
      expect(c.z + PARKED_LENGTH / 2).toBeLessThan(12 - 2.5);
      expect(c.within).toBe(500);
    }
  });

  it('puts two cars side by side only on wide driveways', () => {
    const wide = drivewayLife(row({ width: 6 }, 8), free, 500).cars;
    expect(drivewayLife(row({}, 8), free, 500).cars.every((c) => Math.abs(c.x % 20) < 0.01)).toBe(true);
    const pairs = wide.filter((c, i) => i && Math.abs(c.x - wide[i - 1].x) < 4);
    expect(pairs.length).toBeGreaterThan(30);
    for (const c of wide) expect(Math.abs(c.x - Math.round(c.x / 20) * 20)).toBeCloseTo(1.5);
  });

  it('never stands a car on another, a boat or the chalk', () => {
    const boats = life.things.filter((t) => t.kind === 'boat'), chalk = life.things.filter((t) => t.kind === 'chalk');
    expect(boats.length).toBeGreaterThan(3);
    expect(chalk.length).toBeGreaterThan(20);
    life.cars.forEach((c, i) => {
      for (const o of life.cars.slice(i + 1)) expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeGreaterThan(PARKED_LENGTH);
      for (const t of boats) expect(Math.hypot(c.x - t.x, c.z - t.z)).toBeGreaterThan(5);
      for (const t of chalk) expect(Math.hypot(c.x - t.x, c.z - t.z)).toBeGreaterThan(PARKED_LENGTH / 2 + 1.5);
    });
  });

  it('keeps hoops and heaps of snow beside the driveway, and both off gravel and short ones', () => {
    for (const t of life.things) if (t.kind === 'hoop' || t.kind === 'shovel') expect(Math.abs(t.x - Math.round(t.x / 20) * 20)).toBeGreaterThan(1.9);
    expect(drivewayLife(row({ surface: 'gravel' }), free, 500).things.some((t) => t.kind === 'hoop' || t.kind === 'chalk')).toBe(false);
    expect(drivewayLife(row({}, 5), free, 500).cars).toEqual([]);
  });

  it('parks nowhere that isn\'t clear, and fewer on phones, in the same places', () => {
    expect(drivewayLife(row(), () => false, 500).cars).toEqual([]);
    const some = drivewayLife(row(), free, 500, 0.5).cars;
    expect(some.length).toBeLessThan(life.cars.length * 0.65);
    for (const c of some) expect(life.cars).toContainEqual(c);
  });

  it('is the same on every visit', () => expect(drivewayLife(row(), free, 500)).toEqual(life));
});
