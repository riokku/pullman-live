import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { bedOutline, BULB_DEPTH, BULB_LENGTH, bulbOutline, bulbOutPlaces, hatchStripes, HATCH_LENGTH, onMap } from '../src/bulbOuts';
import { distanceToSegment } from '../src/lines';
import { MAIN } from '../src/streetTrees';

const map = JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')) as { roads: MapRoad[]; buildings: MapBuilding[] };
const places = bulbOutPlaces(map.roads, map.buildings);
const main = map.roads.filter((r) => r.n === MAIN && r.k !== 'path');
const crossing = map.roads.filter((r) => r.n !== MAIN && (r.k === 'major' || r.k === 'minor'));

function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) best = Math.min(best, distanceToSegment(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]));
  return best;
}
/** How far a spot is from Main's middle line. */
const fromMain = (x: number, z: number) => Math.min(...main.map((r) => fromLine(r.p, x, z)));

describe("downtown Main's bulb-outs", () => {
  it('stand at the corners on both sides of Main', () => {
    expect(places.length).toBeGreaterThanOrEqual(6);
    expect(places.length).toBeLessThanOrEqual(14);
    expect(places.some((b) => b.oz > 0)).toBe(true);
    expect(places.some((b) => b.oz < 0)).toBe(true);
    for (const b of places) {
      const near = Math.min(...crossing.map((r) => fromLine(r.p, b.x, b.z) - r.w / 2));
      expect(near, `bulb-out at x ${b.x.toFixed(0)}`).toBeLessThan(8);
    }
  });

  it('reach across the parking lane, clear of the traffic', () => {
    for (const b of places) {
      // Its back is the curb, and its front is still on Main...
      expect(fromMain(b.x, b.z)).toBeCloseTo(6, 0);
      const [fx, fz] = onMap(b, BULB_LENGTH / 2, BULB_DEPTH);
      expect(fromMain(fx, fz)).toBeCloseTo(6 - BULB_DEPTH, 0);
      // ...out of the way of cars, which keep 2.2 m right of the middle and are under 2 m wide.
      expect(fromMain(fx, fz)).toBeGreaterThan(2.2 + 1);
    }
  });

  it('stay off the crossing streets', () => {
    for (const b of places) {
      for (const [u, v] of bulbOutline()) {
        const [x, z] = onMap(b, u, v);
        for (const r of crossing) expect(fromLine(r.p, x, z), `bulb-out at x ${b.x.toFixed(0)} on ${r.n ?? 'a street'}`).toBeGreaterThan(r.w / 2 - 0.5);
      }
    }
  });

  it("don't overlap each other", () => {
    for (const a of places) {
      for (const b of places) {
        if (a === b) continue;
        const [ax, az] = onMap(a, BULB_LENGTH / 2, BULB_DEPTH / 2), [bx, bz] = onMap(b, BULB_LENGTH / 2, BULB_DEPTH / 2);
        expect(Math.hypot(ax - bx, az - bz)).toBeGreaterThan(BULB_LENGTH);
      }
    }
  });
});

describe('their shape', () => {
  it('runs from the curb at the corner, out across the parking lane, and back to the curb', () => {
    const edge = bulbOutline();
    expect(edge[0]).toEqual([0, 0]);
    expect(edge[edge.length - 1][0]).toBeCloseTo(BULB_LENGTH);
    expect(edge[edge.length - 1][1]).toBeCloseTo(0);
    expect(Math.max(...edge.map(([, v]) => v))).toBeCloseTo(BULB_DEPTH);
  });

  it('keeps its planting bed inside, clear of the corner people cross at', () => {
    for (const [u, v] of bedOutline()) {
      expect(u).toBeGreaterThan(2);
      expect(v).toBeGreaterThan(0);
      // Inside the rounded nose.
      if (u > BULB_LENGTH - BULB_DEPTH) expect(Math.hypot(u - (BULB_LENGTH - BULB_DEPTH), v)).toBeLessThan(BULB_DEPTH);
    }
  });

  it('paints its stripes in the parking lane past its nose', () => {
    for (const quad of hatchStripes()) {
      for (const [u, v] of quad) {
        expect(u).toBeGreaterThanOrEqual(BULB_LENGTH - BULB_DEPTH);
        expect(u).toBeLessThanOrEqual(BULB_LENGTH + HATCH_LENGTH + 1e-9);
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThanOrEqual(BULB_DEPTH);
      }
    }
  });
});
