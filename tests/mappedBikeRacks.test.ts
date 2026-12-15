import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import { BIKE_REACH, HOOP_FROM_WALL, HOOP_GAP, alongWhat, mappedHoops } from '../src/bikeRacks';

/** A building 20 m square, its south wall along z = 0 from x = 0 to 20. */
const block: MapBuilding = { p: [0, -20, 20, -20, 20, 0, 0, 0], h: 10, k: 'university' };
const path = (p: number[], w = 2): MapRoad => ({ k: 'path', w, p }) as MapRoad;
// Well away from downtown's blocks, which keep their own racks.
const at = (x: number, z: number) => ({ x: x + 2000, z: z + 2000 });
const shift = (b: MapBuilding): MapBuilding => ({ ...b, p: b.p.map((v) => v + 2000) });
const shiftPath = (r: MapRoad): MapRoad => ({ ...r, p: r.p.map((v) => v + 2000) });

describe('mappedHoops', () => {
  it('lines the hoops up along the nearest wall, each running out from it, two bikes to a hoop', () => {
    const hoops = mappedHoops({ bikeParking: [{ ...at(10, 2), c: 8 }], buildings: [shift(block)], roads: [] });
    expect(hoops).toHaveLength(4);
    for (const h of hoops) {
      // Out from the south wall (z = 0) to the south (+z), clear of it.
      expect(h.z - 2000).toBeCloseTo(2);
      expect(Math.sin(h.heading)).toBeCloseTo(0);
      expect(Math.cos(h.heading)).toBeCloseTo(1);
    }
    const xs = hoops.map((h) => h.x - 2000).sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeCloseTo(HOOP_GAP);
    expect((xs[0] + xs[3]) / 2).toBeCloseTo(10);
  });

  it('steps a rack mapped right against the wall, or just inside it, out to stand clear', () => {
    for (const z of [0.3, -1]) {
      const [hoop] = mappedHoops({ bikeParking: [{ ...at(10, z), c: 2 }], buildings: [shift(block)], roads: [] });
      expect(hoop.z - 2000).toBeCloseTo(HOOP_FROM_WALL);
    }
  });

  it('puts four bikes where the capacity is not mapped, and no more than ten hoops', () => {
    expect(mappedHoops({ bikeParking: [at(10, 3)], buildings: [shift(block)], roads: [] })).toHaveLength(2);
    expect(mappedHoops({ bikeParking: [{ ...at(10, 3), c: 50 }], buildings: [shift(block)], roads: [] })).toHaveLength(10);
  });

  it('keeps the bikes off a path the rack runs along', () => {
    const walk = path([-50, 30, 50, 30], 2);
    const [hoop] = mappedHoops({ bikeParking: [{ ...at(0, 31), c: 2 }], buildings: [], roads: [shiftPath(walk)] });
    expect(hoop.z - 2000 - 30).toBeCloseTo(1 + BIKE_REACH + 0.2);
  });

  it("leaves downtown's blocks to their own racks", () => {
    expect(mappedHoops({ bikeParking: [{ x: -200, z: 150, c: 4 }], buildings: [], roads: [] })).toEqual([]);
  });
});

describe('alongWhat', () => {
  it('prefers a wall to a nearer path', () => {
    const along = alongWhat(10, 4, [block], [path([-50, 5, 50, 5])]);
    expect(along?.clear).toBe(HOOP_FROM_WALL);
    expect(along?.distance).toBeCloseTo(4);
  });

  it('finds nothing more than 8 m away', () => {
    expect(alongWhat(10, 20, [block], [])).toBeNull();
  });
});
