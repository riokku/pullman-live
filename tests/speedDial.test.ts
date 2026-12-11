import { describe, expect, it } from 'vitest';
import { mph } from '../src/drive/car';
import { carOf, CARS } from '../src/drive/cars';
import { ENGINES, gearAt } from '../src/drive/sound';
import { dialTop, gearLabel, needleAngle } from '../src/drive/speedDial';

describe('the speed dial', () => {
  it('reads to the next ten above each car\'s top speed', () => {
    const top = Object.fromEntries(CARS.map((c) => [c.kind, dialTop(mph(c.handling.topSpeed))]));
    expect(top).toEqual({ taxi: 60, hatchback: 70, pickup: 60, tractor: 30 });
    // Always a little room above the top speed, so the needle never sits at the very end.
    for (const c of CARS) expect(top[c.kind]).toBeGreaterThan(mph(c.handling.topSpeed) + 1);
  });

  it('sweeps the needle round from 0 to the top of the scale, and pins it there', () => {
    expect(needleAngle(0, 60)).toBe(0);
    expect(needleAngle(30, 60)).toBe(135);
    expect(needleAngle(60, 60)).toBe(270);
    expect(needleAngle(90, 60)).toBe(270);
  });

  it('shows R while reversing, otherwise the gear', () => {
    expect(gearLabel(-3, { gear: 1, revs: 0.2 })).toBe('R');
    expect(gearLabel(0, { gear: 1, revs: 0 })).toBe('1');
    expect(gearLabel(20, { gear: 3, revs: 0.5 })).toBe('3');
  });
});

describe('the gears', () => {
  const gears = (kind: string) => {
    const info = carOf(kind);
    const seen = new Set<number>();
    for (let v = 0; v <= info.handling.topSpeed; v += 0.1) seen.add(gearAt(v, ENGINES[info.kind], info.handling.topSpeed).gear);
    return [...seen];
  };

  it('match the engine sound: four in the hatchback, two in the taxi and pickup, one in the tractor', () => {
    expect(gears('hatchback')).toEqual([1, 2, 3, 4]);
    expect(gears('taxi')).toEqual([1, 2]);
    expect(gears('pickup')).toEqual([1, 2]);
    expect(gears('tractor')).toEqual([1]);
  });

  it('rev up through each gear and drop back at each change', () => {
    const taxi = carOf('taxi');
    const at = (v: number) => gearAt(v, ENGINES.taxi, taxi.handling.topSpeed);
    const change = taxi.handling.topSpeed * ENGINES.taxi.shifts[0];
    expect(at(0)).toEqual({ gear: 1, revs: 0 });
    expect(at(change - 0.01).revs).toBeGreaterThan(0.99);
    expect(at(change + 0.3).gear).toBe(2);
    expect(at(change + 0.3).revs).toBeLessThan(0.1);
    expect(at(taxi.handling.topSpeed)).toEqual({ gear: 2, revs: 1 });
    // Reversing counts as first gear, revving the same way.
    expect(at(-3)).toEqual(at(3));
  });
});
