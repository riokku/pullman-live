import { describe, expect, it } from 'vitest';
import { apartmentStoreys, isStorybookApartments } from '../src/buildings';
import type { MapBuilding } from '../src/data';
import { buildHouse, planRoof, type HouseSite, type Point } from '../src/houseKit';
import { SWATCH_BASE, SWATCHES } from '../src/paintedSheet';

/** A 40 × 14 m apartment building, anticlockwise seen from above (x east, z south). */
const BLOCK: Point[] = [[0, 0], [0, 14], [40, 14], [40, 0]];

function site(over: Partial<HouseSite> = {}): HouseSite {
  return {
    ring: BLOCK, plan: planRoof(BLOCK), base: -0.6, floor: 0.25, eaves: 0.25 + 3 * 2.9, seed: 11,
    wall: [0.8, 0.7, 0.5], roof: [0.3, 0.2, 0.2], street: [20, 40], storeys: 3, ...over,
  };
}

/** The heights (rounded to 0.1 m) of the bottom edges of every glass pane. */
function glassSills(mesh: ReturnType<typeof buildHouse>): Set<number> {
  const glass = SWATCH_BASE + SWATCHES.indexOf('glass');
  const lows = new Set<number>();
  for (let t = 0; t < mesh.painted.length; t += 3) {
    if (mesh.painted[t] !== glass) continue;
    const ys = [0, 1, 2].map((k) => mesh.positions[(t + k) * 3 + 1]);
    lows.add(Math.round(Math.min(...ys) * 10) / 10);
  }
  return lows;
}

describe('storybook apartment buildings', () => {
  it('counts floors from the height in the map data', () => {
    expect(apartmentStoreys(11)).toBe(3); // most of Pullman's apartment buildings
    expect(apartmentStoreys(7.8)).toBe(2);
    expect(apartmentStoreys(14.6)).toBe(4);
    expect(apartmentStoreys(3)).toBe(2);
    expect(apartmentStoreys(40)).toBe(6);
  });

  it('is only for buildings tagged as apartments, below tower height and without a shop pin', () => {
    const building = (k: string, h = 11): MapBuilding => ({ p: [0, 0, 0, 14, 40, 14, 40, 0], h, k });
    expect(isStorybookApartments(building('apartments'))).toBe(true);
    expect(isStorybookApartments(building('dormitory'))).toBe(false);
    expect(isStorybookApartments(building('hotel'))).toBe(false);
    expect(isStorybookApartments(building('apartments', 30))).toBe(false);
    expect(isStorybookApartments(building('apartments'), true)).toBe(false);
  });

  it('has a row of windows on every floor', () => {
    const sills = glassSills(buildHouse(site()));
    for (const floor of [0, 1, 2]) expect(sills.has(Math.round((0.25 + floor * 2.9 + 0.8) * 10) / 10)).toBe(true);
  });

  it('has several entry doors along a long front wall facing the street', () => {
    const door = SWATCH_BASE + SWATCHES.indexOf('wood');
    const mesh = buildHouse(site());
    const doorX: number[] = [];
    for (let v = 0; v < mesh.painted.length; v++) {
      if (mesh.painted[v] === door && mesh.positions[v * 3 + 1] < 0.3) {
        expect(mesh.positions[v * 3 + 2]).toBeGreaterThan(14); // on the south wall, facing the street
        doorX.push(mesh.positions[v * 3]);
      }
    }
    // Doors are about a metre wide, so corners more than 3 m apart belong to different doors.
    const sorted = doorX.sort((a, b) => a - b);
    const doors = 1 + sorted.filter((x, i) => i > 0 && x - sorted[i - 1] > 3).length;
    expect(doors).toBeGreaterThanOrEqual(2); // a 40 m front: an entry every 16 metres or so
  });

  it('keeps a sensible triangle budget and is the same on every visit', () => {
    const mesh = buildHouse(site());
    expect(mesh.positions.length / 9).toBeLessThan(700);
    expect(buildHouse(site())).toEqual(mesh);
  });

  it('builds an ordinary house exactly as before when it has one floor', () => {
    expect(buildHouse(site({ storeys: 1 }))).toEqual(buildHouse(site({ storeys: undefined })));
  });
});
