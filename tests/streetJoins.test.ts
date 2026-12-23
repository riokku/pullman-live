import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { directionAt, offsetLine } from '../src/lines';
import { joinStreets } from '../src/streetJoins';

const street = (p: number[], extra: Partial<MapRoad> = {}): MapRoad => ({ k: 'minor', w: 8, p, ...extra });
const last = (p: readonly number[]) => p.slice(-2);

describe('joinStreets', () => {
  it('turns both ends half way round the bend, so their edges meet', () => {
    // East to (50, 0), then south.
    const [a, b] = joinStreets([street([0, 0, 50, 0]), street([50, 0, 50, 50])]);
    const out = directionAt(a.p, a.p.length / 2 - 1), on = directionAt(b.p, 0);
    expect(out.dx).toBeCloseTo(Math.SQRT1_2, 1);
    expect(out.dz).toBeCloseTo(Math.SQRT1_2, 1);
    expect(on.dx).toBeCloseTo(out.dx, 1);
    for (const side of [-1, 1] as const) {
      const [x, z] = last(offsetLine(a.p, 4, side)), [u, v] = offsetLine(b.p, 4, side);
      expect(Math.hypot(x - u, z - v)).toBeLessThan(0.2);
    }
    // They still meet where they did.
    expect(Math.hypot(last(a.p)[0] - 50, last(a.p)[1])).toBeLessThan(0.1);
  });

  it('works whichever way round the stretches are drawn', () => {
    const [a, b] = joinStreets([street([50, 0, 0, 0]), street([50, 50, 50, 0])]);
    const [x, z] = offsetLine(a.p, 4, 1), [u, v] = last(offsetLine(b.p, 4, 1));
    expect(Math.hypot(x - u, z - v)).toBeLessThan(0.2);
  });

  it('joins the two that run on most nearly straight where three meet, and leaves the third', () => {
    const roads = [street([0, 0, 50, 0]), street([50, 0, 100, 10]), street([50, 0, 50, 50])];
    const joined = joinStreets(roads);
    expect(joined[0]).not.toBe(roads[0]);
    expect(joined[1]).not.toBe(roads[1]);
    expect(joined[2]).toBe(roads[2]);
  });

  it('leaves straight runs, hairpins, paths, bridges and the map itself alone', () => {
    const straight = [street([0, 0, 50, 0]), street([50, 0, 100, 0])];
    const hairpin = [street([0, 0, 50, 0]), street([50, 0, 0, 5])];
    const path = [street([0, 0, 50, 0]), street([50, 0, 50, 50], { k: 'path' })];
    const bridge = [street([0, 0, 50, 0]), street([50, 0, 50, 50], { b: 1 })];
    for (const roads of [straight, hairpin, path, bridge]) joinStreets(roads).forEach((r, i) => expect(r).toBe(roads[i]));
    const bent = [street([0, 0, 50, 0]), street([50, 0, 50, 50])];
    joinStreets(bent);
    expect(bent[0].p).toEqual([0, 0, 50, 0]);
  });
});
