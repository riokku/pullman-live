import { describe, expect, it } from 'vitest';
import { buildHouse, planRoof, TILE_METRES, type HouseMesh, type HouseSite, type Point } from '../src/houseKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';
import { ROOF_TILE, roofTileShift } from '../src/roofTiles';

const BOX: Point[] = [[0, 0], [0, 8], [12, 8], [12, 0]];
const KITE: Point[] = [[0, 0], [-3, 6], [4, 10], [9, 3]];
const site = (ring: Point[], over: Partial<HouseSite> = {}): HouseSite => ({
  ring, plan: planRoof(ring), base: -0.6, floor: 0.25, eaves: 3.4, seed: 7, wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: null, ...over,
});

/** The roof's corners: how high each is, and its place in the tile pattern (metres along, and down from the ridge). */
function roofCorners(house: HouseMesh): { y: number; along: number; down: number }[] {
  const mark = SWATCH_BASE + SWATCHES.indexOf('shingle');
  return house.painted.flatMap((m, i) => (m !== mark ? [] : [{
    y: house.positions[i * 3 + 1],
    along: house.paintedUv[i * 2] * TILE_METRES.shingle[0],
    down: house.paintedUv[i * 2 + 1] * TILE_METRES.shingle[1],
  }]));
}

describe('roof tiles', () => {
  it.each([['gabled', site(BOX)], ['hipped', site(BOX, { plan: planRoof(BOX, true) })], ['pyramid', site(KITE)]])(
    'lie in rows counted down from the ridge on a %s roof, so their round ends point down the slope', (_, house) => {
      const corners = roofCorners(buildHouse(house));
      expect(corners.length).toBeGreaterThan(5);
      const high = Math.max(...corners.map((c) => c.y)), low = Math.min(...corners.map((c) => c.y));
      // The ridge is a little crooked, so its corners are only near the top.
      for (const c of corners) {
        if (c.y > high - 0.2) expect(Math.abs(c.down)).toBeLessThan(0.4);
        if (c.y < low + 0.05) expect(c.down).toBeGreaterThan(2);
      }
    });

  it('start somewhere different on each house, a whole number of tiles along', () => {
    const shifts = Array.from({ length: 60 }, (_, seed) => roofTileShift(seed));
    expect(new Set(shifts).size).toBe(60);
    for (const shift of [...shifts, roofTileShift(-3), roofTileShift(4e9)]) {
      const pairs = shift / (ROOF_TILE.width * 2);
      expect(pairs).toBeCloseTo(Math.round(pairs));
      expect(shift).toBeGreaterThanOrEqual(0);
      expect(shift).toBeLessThan(200); // small, so the pattern stays exact on phones
    }
    const start = (seed: number) => Math.min(...roofCorners(buildHouse(site(BOX, { seed }))).map((c) => c.along));
    expect(start(8) - start(7)).toBeCloseTo(ROOF_TILE.width * 2);
  });
});
