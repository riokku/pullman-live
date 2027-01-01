import { describe, expect, it } from 'vitest';
import { grounded, stepAir } from '../src/drive/air';
import { COUNTS, JumpBook, RAMP, RAMPS, pushOffRamp, rampAt, rise } from '../src/drive/jumpRamps';

const ramp = RAMPS[0], fx = Math.sin(ramp.heading), fz = Math.cos(ramp.heading);
const at = (along: number, side = 0) => ({ x: ramp.x + fx * along + fz * side, z: ramp.z + fz * along - fx * side });
const keeps = () => {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};

/** Drives up the ramp on level ground and says how long the car flew and how far past the end it came down. */
function jump(speed: number): { airtime: number; far: number } {
  let air = grounded(0), along = -20;
  for (let i = 0; i < 2000; i++) {
    along += speed / 60;
    const { x, z } = at(along), step = stepAir(air, x, z, fx, fz, speed, 1 / 60, (gx, gz) => rampAt(gx, gz)?.rise ?? 0);
    air = step.air;
    if (step.landed) return { airtime: step.landed.airtime, far: along - RAMP.long };
  }
  return { airtime: 0, far: 0 };
}

describe('the hay-bale jumps', () => {
  it('rises from the ground to the top of the bales', () => {
    expect(rise(0)).toBe(0);
    expect(rampAt(at(4).x, at(4).z)?.rise).toBeCloseTo(RAMP.high / 2);
    expect(rampAt(at(-1).x, at(-1).z)).toBeNull();
    expect(rampAt(at(4, 3).x, at(4, 3).z)).toBeNull();
  });

  it('throws a fast car a good way, and never further than the open ground ahead', () => {
    const quick = jump(18), flatOut = jump(38);
    expect(quick.airtime).toBeGreaterThan(COUNTS);
    expect(flatOut.airtime).toBeGreaterThan(quick.airtime);
    expect(flatOut.far).toBeLessThan(55);
  });

  it('lets a car up the planks, and stops one at the sides and the tall end', () => {
    const heading = ramp.heading;
    expect(pushOffRamp(at(1.5).x, at(1.5).z, 1, { ...at(-0.5), heading })).toBeNull();
    expect(pushOffRamp(at(6).x, at(6).z, 1, { ...at(4), heading })).toBeNull();
    const back = pushOffRamp(at(8.5).x, at(8.5).z, 1, { ...at(10), heading: heading + Math.PI })!;
    expect(back.nx * fx + back.nz * fz).toBeCloseTo(1);
    const side = pushOffRamp(at(5, 3).x, at(5, 3).z, 1, { ...at(5, 4.5), heading: heading - Math.PI / 2 })!;
    expect(side.nx * fz - side.nz * fx).toBeCloseTo(1);
  });

  it('remembers your longest off each, and points out the ones you have not done', () => {
    const storage = keeps(), book = new JumpBook(storage);
    expect(book.near(ramp.x + 50, ramp.z)).toBe(ramp);
    expect(book.landed(ramp, 0.3)).toBeNull();
    expect(book.landed(ramp, 1)).toContain(`1 of ${RAMPS.length}`);
    expect(book.near(ramp.x + 50, ramp.z)).toBeNull();
    expect(book.landed(ramp, 0.9)).toContain('best 1.0');
    expect(book.landed(ramp, 1.2)).toContain('best yet');
    expect(new JumpBook(storage).done).toBe(1);
    for (const each of RAMPS.slice(1)) book.landed(each, 1);
    expect(new JumpBook(storage).done).toBe(RAMPS.length);
  });
});
