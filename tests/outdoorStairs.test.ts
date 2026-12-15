import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { Sweep } from '../src/extrude';
import { RISE, addFlight, addHandrails, flightOf, stairWays } from '../src/outdoorStairs';
import { trailsOf } from '../src/trails';

const steps = (p: number[], st: 1 | 2 = 1): MapRoad => ({ k: 'path', w: 2, p, st }) as MapRoad;
/** A hillside climbing 0.3 m a metre to the east, with a flat shelf from x = 4 to 6. */
const hill = (x: number) => 10 + 0.3 * Math.min(x, 4) + 0.3 * Math.max(0, x - 6);

describe('flightOf', () => {
  it('steps up the ground a riser at a time, always just clear of it', () => {
    const flight = flightOf(steps([0, 0, 10, 0]), (x) => hill(x));
    for (let i = 0; i < flight.tops.length; i++) {
      expect(flight.tops[i]).toBeGreaterThanOrEqual(flight.ground[i]);
      expect(flight.tops[i] - flight.ground[i]).toBeLessThan(RISE + 0.05);
      // A whole number of risers up from the bottom.
      const risers = (flight.tops[i] - flight.tops[0]) / RISE;
      expect(Math.abs(risers - Math.round(risers))).toBeLessThan(1e-6);
    }
    // Never back down on the way up, and a landing where the ground levels off.
    for (let i = 1; i < flight.tops.length; i++) expect(flight.tops[i]).toBeGreaterThanOrEqual(flight.tops[i - 1]);
    const onShelf = flight.tops.filter((_, i) => flight.xs[i] > 4.3 && flight.xs[i] < 5.9);
    expect(new Set(onShelf).size).toBe(1);
  });

  it('works up from the bottom whichever way the flight was mapped', () => {
    const down = flightOf(steps([10, 0, 0, 0]), (x) => hill(x));
    for (let i = 1; i < down.tops.length; i++) expect(down.tops[i]).toBeLessThanOrEqual(down.tops[i - 1]);
    expect(down.tops[down.tops.length - 1]).toBeGreaterThanOrEqual(hill(0));
  });

  it('reads the ground across the flight, standing clear of its highest side', () => {
    const flight = flightOf(steps([0, 0, 4, 0]), (_x, z) => 5 + 0.5 * z);
    // 1 m to the south (+z) of the middle the ground is 0.5 m higher.
    for (const top of flight.tops) expect(top).toBeGreaterThanOrEqual(5.5);
  });

  it('knows which flights have handrails', () => {
    expect(flightOf(steps([0, 0, 4, 0], 2), hill).handrails).toBe(true);
    expect(flightOf(steps([0, 0, 4, 0], 1), hill).handrails).toBe(false);
  });
});

describe('the stairs', () => {
  it('make a solid flight, and handrails where there are some', () => {
    const concrete = new Sweep(), rails = new Sweep();
    const flight = flightOf(steps([0, 0, 10, 0], 2), (x) => hill(x));
    addFlight(concrete, flight);
    addHandrails(rails, flight);
    expect(concrete.empty).toBe(false);
    expect(rails.empty).toBe(false);
    const mesh = concrete.build(undefined as never, 'stairs');
    const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!);
    expect(box.min.x).toBeCloseTo(0);
    expect(box.max.x).toBeCloseTo(10);
    expect(box.max.y).toBeGreaterThanOrEqual(hill(10));
  });

  it('are built instead of laying the steps as a flat trail', () => {
    const map = { roads: [steps([0, 0, 10, 0]), { k: 'path', w: 2, p: [0, 5, 10, 5] } as MapRoad] };
    expect(stairWays(map)).toHaveLength(1);
    expect(trailsOf(map)).toHaveLength(1);
    expect(trailsOf(map)[0].p).toEqual([0, 5, 10, 5]);
  });
});
