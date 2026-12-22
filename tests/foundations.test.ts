import { describe, expect, it } from 'vitest';
import { Basement, BASEMENT_FROM, FOUNDATION_MARK, FOUNDATION_PARS, foundationFinish, groundBends, type FootWall } from '../src/foundations';
import { buildHouse, planRoof, type HouseMesh, type HouseSite, type Point } from '../src/houseKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';

/** A 12 × 8 m house, anticlockwise seen from above (x east, z south), its street to the north. */
const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
/** Ground falling away to the south, 3 m down at the house's south wall. */
const HILL = (_x: number, z: number) => -Math.min(3, Math.max(0, (z / 8) * 3));
const site = (over: Partial<HouseSite> = {}): HouseSite => ({
  ring: BOX, plan: planRoof(BOX), base: -3.6, floor: 0.25, eaves: 3.05, seed: 7, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: [6, -20], groundAt: HILL, ...over,
});
const wall = (groundAt: FootWall['groundAt'], length = 12): FootWall => ({ start: [0, 8], dir: [1, 0], outward: [0, 1], length, floor: 0.25, groundAt });
const houses = Array.from({ length: 60 }, (_, k) => buildHouse(site({ seed: k * 977 })));

/** The base's corners: height, and what they tell the shader. */
function baseCorners(house: HouseMesh): { y: number; z: number; down: number; up: number }[] {
  return house.painted.flatMap((mark, i) => (mark < FOUNDATION_MARK ? [] : [{
    y: house.positions[i * 3 + 1], z: house.positions[i * 3 + 2], down: house.paintedUv[i * 2], up: house.paintedUv[i * 2 + 1],
  }]));
}

describe('the masonry bases', () => {
  it('are stone, block or brick, but never brick under a red wall', () => {
    const marks = (colour: [number, number, number]) => new Set(Array.from({ length: 200 }, (_, seed) => foundationFinish(colour, seed * 31).mark - FOUNDATION_MARK));
    expect(marks([0.8, 0.7, 0.5])).toEqual(new Set([0, 1, 2]));
    expect(marks([0.55, 0.21, 0.17])).toEqual(new Set([0, 1]));
  });

  it('carry how far each corner is below the floor and above the ground outside', () => {
    const corners = baseCorners(buildHouse(site()));
    expect(corners.length).toBeGreaterThanOrEqual(24);
    for (const { y, z, down, up } of corners) {
      expect(down).toBeCloseTo(0.25 - y);
      expect(Math.abs(y - HILL(0, z) - up)).toBeLessThan(0.15); // the ground is read 0.3 m out
    }
  });

  it('are split only where the ground bends', () => {
    expect(groundBends(wall((x) => x * 0.3))).toEqual([0, 12]);
    const bends = groundBends(wall((x) => (x < 6 ? 0 : (x - 6) * 0.4)));
    expect(bends).toHaveLength(3);
    expect(bends[1]).toBeCloseTo(6);
  });

  it('have whole numbers written as decimals in their shader, and no stray backticks', () => {
    const code = FOUNDATION_PARS.replace(/\/\/.*$/gm, '').replace(/vec[23]|1e-4/g, '');
    expect(code).not.toMatch(/(?<![\w.])\d+(?![\w.])/);
    expect(FOUNDATION_PARS).not.toContain('`');
  });
});

describe('daylight basements', () => {
  const windowsOf = (house: HouseMesh) => house.trim!.windows.filter((w) => w.bottom < 0.25);

  it('are only on some houses, on the walls that show enough, between the ground and the floor', () => {
    const withWindows = houses.filter((h) => windowsOf(h).length > 0);
    expect(withWindows.length).toBeGreaterThan(20);
    expect(withWindows.length).toBeLessThan(55);
    for (const w of houses.flatMap(windowsOf)) {
      expect(0.25 - HILL(w.x, w.z)).toBeGreaterThan(BASEMENT_FROM - 0.2);
      expect(w.bottom - HILL(w.x, w.z)).toBeGreaterThan(0.75);
      expect(w.bottom + w.height).toBeLessThan(0.25 - 0.5);
    }
    const flat = Array.from({ length: 30 }, (_, k) => buildHouse(site({ seed: k * 977, base: -0.6, groundAt: () => 0 })));
    expect(flat.every((h) => windowsOf(h).length === 0 && !h.trim!.backDoor)).toBe(true);
  });

  it('have at most one back door, at the ground, away from the front', () => {
    const doors = houses.flatMap((h) => h.trim!.backDoor ?? []);
    expect(doors.length).toBeGreaterThan(5);
    for (const d of doors) {
      expect(d.nz).toBeCloseTo(1); // the south wall: the street is north
      expect(d.bottom).toBeCloseTo(-2.97);
    }
    for (const h of houses) expect(h.trim!.doors).toHaveLength(1); // so the flower beds still find the front door
  });

  it('leave steep ground without a door, and keep clear of the front doors', () => {
    const steep = wall((x) => -3 - x * 0.5), level = wall(() => -3);
    for (let seed = 0; seed < 40; seed++) {
      expect(new Basement(seed, false).openings(steep, 3, null).door).toBeNull();
      const front = new Basement(seed, false).openings(level, 3, [6]);
      expect(front.door).toBeNull();
      expect(front.windows.every((w) => Math.abs(w.at - 6) > 1.6)).toBe(true);
    }
  });

  it("change nothing above the floor, and use the houses' own windows", () => {
    const glass = SWATCH_BASE + SWATCHES.indexOf('glass');
    const above = (h: HouseMesh) => h.painted.flatMap((mark, i) => (mark === glass && h.positions[i * 3 + 1] > 0.25 ? [h.positions[i * 3], h.positions[i * 3 + 1], h.colours[i * 3 + 2]] : []));
    houses.forEach((house, k) => expect(above(house)).toEqual(above(buildHouse(site({ seed: k * 977, base: -0.6, groundAt: () => 0 })))));
  });
});
