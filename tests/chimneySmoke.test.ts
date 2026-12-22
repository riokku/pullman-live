import { describe, expect, it } from 'vitest';
import { smokeDrift, smokingShare } from '../src/chimneySmoke';
import { buildHouse, planRoof, type HouseSite, type Point } from '../src/houseKit';

const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
const site = (seed: number, over: Partial<HouseSite> = {}): HouseSite => ({
  ring: BOX, plan: planRoof(BOX), base: -0.6, floor: 0.25, eaves: 3.4, seed, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: null, ...over,
});

describe('chimney smoke', () => {
  it('is for the cold months: most in winter, none in summer', () => {
    const at = (season: Parameters<typeof smokingShare>[0]) => smokingShare(season, false, 19);
    expect(at('winter')).toBeGreaterThan(at('fall'));
    expect(at('fall')).toBeGreaterThan(at('spring'));
    expect(at('spring')).toBeGreaterThan(0);
    expect(at('summer')).toBe(0);
    expect(smokingShare('winter', true, 19)).toBeGreaterThan(at('winter'));
  });

  it('is thickest in the morning and evening', () => {
    expect(smokingShare('winter', false, 8)).toBe(smokingShare('winter', false, 19));
    expect(smokingShare('winter', false, 13)).toBeLessThan(smokingShare('winter', false, 19));
    expect(smokingShare('winter', false, 3)).toBeLessThan(smokingShare('winter', false, 19));
  });

  it('blows the way the wind does, further in a stronger one', () => {
    // From the north: carried south (z grows). From the west: carried east (x grows).
    expect(smokeDrift(20, 0)[1]).toBeGreaterThan(0);
    expect(smokeDrift(20, 270)[0]).toBeGreaterThan(0);
    expect(Math.hypot(...smokeDrift(30, 0))).toBeGreaterThan(Math.hypot(...smokeDrift(5, 0)));
    expect(Math.hypot(...smokeDrift(100, 0))).toBeCloseTo(Math.hypot(...smokeDrift(40, 0)));
  });

  it('rises from the very top of the chimneys that houses have, and from no others', () => {
    let some = 0;
    for (let seed = 0; seed < 40; seed++) {
      const house = buildHouse(site(seed));
      const highest = Math.max(...house.positions.filter((_, i) => i % 3 === 1));
      if (!house.chimney) continue;
      some++;
      const [x, y, z] = house.chimney;
      expect(y).toBeLessThanOrEqual(highest + 1e-6);
      expect(house.positions.some((v, i) => i % 3 === 1 && Math.abs(v - y) < 1e-6)).toBe(true);
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(12);
      expect(z).toBeGreaterThan(0); expect(z).toBeLessThan(8);
    }
    expect(some).toBeGreaterThan(8);
    expect(some).toBeLessThan(32);
    // Apartment buildings have none.
    expect(buildHouse(site(3, { storeys: 3, eaves: 9 })).chimney).toBeUndefined();
  });
});
