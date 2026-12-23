import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import {
  BULB_GAP, BULBS, HOUSES_LIT, SNOWMAN_RADIUS, crossing, eavesBulbs, snowmenHit, holidayFor, holidayPreview, litBuildings, snowmanSpots, treeBulbs, treeSpot,
} from '../src/holidays';

const flat = { heightAt: () => 100 };

/** A square house `size` metres across with its corner at (x, z), anticlockwise from above as the map has them. */
function house(x: number, z: number, size = 10, k = 'house', n?: string): MapBuilding {
  return { k, h: 6, n, p: [x, z, x, z + size, x + size, z + size, x + size, z, x, z] };
}

describe('which holiday it is', () => {
  it('is December from 1 December to 6 January in Pullman', () => {
    expect(holidayFor(new Date('2026-12-01T09:00:00Z'))).toBe('december'); // 1 am on 1 Dec in Pullman
    expect(holidayFor(new Date('2026-12-25T20:00:00Z'))).toBe('december');
    expect(holidayFor(new Date('2027-01-06T20:00:00Z'))).toBe('december');
    expect(holidayFor(new Date('2027-01-07T20:00:00Z'))).toBeNull();
    expect(holidayFor(new Date('2026-07-04T20:00:00Z'))).toBeNull();
  });

  it("goes by Pullman's clock, not the computer's", () => {
    // 5 am on 1 December in London is still 30 November in Pullman.
    expect(holidayFor(new Date('2026-12-01T05:00:00Z'))).toBeNull();
  });

  it('can be previewed from the address', () => {
    expect(holidayPreview('?holiday=december')).toBe('december');
    expect(holidayPreview('?holiday=none')).toBeNull();
    expect(holidayPreview('')).toBeUndefined();
    expect(holidayPreview('?drive=1')).toBeUndefined();
  });
});

describe('string lights', () => {
  const street = Array.from({ length: 400 }, (_, i) => house((i % 20) * 30, Math.floor(i / 20) * 30));

  it('go up on about half the houses, the same ones every time', () => {
    const lit = litBuildings(street, flat);
    expect(lit.length / street.length).toBeGreaterThan(HOUSES_LIT - 0.1);
    expect(lit.length / street.length).toBeLessThan(HOUSES_LIT + 0.1);
    expect(litBuildings(street, flat)).toEqual(lit);
  });

  it('skip garages, campus buildings and landmark models', () => {
    expect(litBuildings([house(0, 0, 10, 'garage'), house(50, 0, 10, 'university')], flat)).toEqual([]);
    const all = Array.from({ length: 40 }, (_, i) => house(i * 30, 0));
    expect(litBuildings(all, flat, new Set(all.map((_, i) => i)))).toEqual([]);
  });

  it('go on landmark models too once their roof is measured, at the roof edge of the model', () => {
    const all = Array.from({ length: 40 }, (_, i) => house(i * 30, 0));
    const roofs = new Map(all.map((_, i) => [i, 111.5]));
    const lit = litBuildings(all, flat, new Set(all.map((_, i) => i)), roofs);
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.every((b) => b.eaves === 111.5)).toBe(true);
    // The same houses light up as if they were plain blocks: a model doesn't change who decorates.
    expect(lit.map((b) => b.ring)).toEqual(litBuildings(all, flat).map((b) => b.ring));
  });

  it('hang along the eaves, just outside the walls, sagging a little between hooks', () => {
    const lit = { ring: [[0, 0], [0, 10], [10, 10], [10, 0]] as [number, number][], eaves: 106 };
    const bulbs = eavesBulbs([lit]);
    const count = bulbs.positions.length / 3;
    expect(count).toBeGreaterThan((40 / BULB_GAP) * 0.9);
    for (let i = 0; i < count; i++) {
      const x = bulbs.positions[i * 3], y = bulbs.positions[i * 3 + 1], z = bulbs.positions[i * 3 + 2];
      expect(y).toBeLessThanOrEqual(lit.eaves);
      expect(y).toBeGreaterThan(lit.eaves - 0.4);
      // On the outline, a hand's width out, never inside the house.
      const inside = x > 0.01 && x < 9.99 && z > 0.01 && z < 9.99;
      expect(inside).toBe(false);
    }
    expect(bulbs.colours.length).toBe(count * 3);
    expect(bulbs.phases.length).toBe(count);
  });

  it("drop to a landmark model's lower roofs, and stay off where it has none", () => {
    // A model 30 m long: 8 m tall to x = 10, a 5 m wing to x = 20, then only a paved yard.
    const model = { ring: [[0, 0], [0, 10], [30, 10], [30, 0]] as [number, number][], eaves: 108, model: true as const };
    const bulbs = eavesBulbs([model], undefined, (x) => (x < 10 ? 108 : x < 20 ? 105 : null));
    const at = Array.from({ length: bulbs.positions.length / 3 }, (_, i) => ({ x: bulbs.positions[i * 3], y: bulbs.positions[i * 3 + 1] }));
    expect(at.some(({ x }) => x > 11 && x < 19)).toBe(true);
    for (const { x, y } of at) {
      // Every other bulb goes by the one before it, so one may hang a bulb's gap past where the roof changes.
      expect(x).toBeLessThan(20 + BULB_GAP);
      if (Math.abs(x - 10) < BULB_GAP) continue;
      const roof = x < 10 ? 108 : 105;
      expect(y).toBeLessThanOrEqual(roof);
      expect(y).toBeGreaterThan(roof - 0.4);
    }
  });

  it('come in all five colours across a street', () => {
    const bulbs = eavesBulbs(litBuildings(street, flat));
    const seen = new Set<string>();
    for (let i = 0; i < bulbs.colours.length; i += 3) seen.add(bulbs.colours.slice(i, i + 3).join(','));
    expect(seen.size).toBe(BULBS.length);
  });
});

describe('snowmen and the big tree', () => {
  const street = Array.from({ length: 200 }, (_, i) => house((i % 20) * 30, Math.floor(i / 20) * 30));

  it('put snowmen out front of a few lit houses, only on clear ground', () => {
    const lit = litBuildings(street, flat);
    const all = snowmanSpots(lit, () => true);
    expect(all.length).toBeGreaterThan(5);
    expect(all.length).toBeLessThan(lit.length / 4);
    expect(snowmanSpots(lit, () => false)).toEqual([]);
    for (const s of all) {
      // Outside every house (they're 10 m squares on a 30 m grid).
      const gx = ((s.x % 30) + 30) % 30, gz = ((s.z % 30) + 30) % 30;
      expect(gx > 10 || gz > 10).toBe(true);
    }
  });

  it('stand the tree in the first clear spot near Main Street and Grand Avenue', () => {
    const roads: MapRoad[] = [
      { k: 'major', w: 12, n: 'East Main Street', p: [-200, 0, 0, 0, 200, 0] },
      { k: 'major', w: 12, n: 'North Grand Avenue', p: [100, -200, 100, 0] },
      { k: 'major', w: 12, n: 'South Grand Avenue', p: [100, 0, 100, 200] },
    ];
    expect(crossing(roads, /Main Street$/, /Grand Avenue$/)).toEqual({ x: 100, z: 0 });
    const spot = treeSpot(roads, (x, z) => Math.abs(z) > 8 && Math.abs(x - 100) > 8)!;
    expect(Math.hypot(spot.x - 100, spot.z)).toBeLessThan(30);
    expect(treeSpot(roads, () => false)).toBeNull();
    expect(treeSpot(roads.slice(0, 1), () => true)).toBeNull();
  });

  it('wind the tree lights round from the top down, widening as they go', () => {
    const bulbs = treeBulbs(0, 0, 0);
    const n = bulbs.positions.length / 3;
    const top = bulbs.positions[1], bottom = bulbs.positions[(n - 1) * 3 + 1];
    expect(top).toBeGreaterThan(bottom);
    expect(Math.hypot(bulbs.positions[0], bulbs.positions[2])).toBeLessThan(Math.hypot(bulbs.positions[(n - 1) * 3], bulbs.positions[(n - 1) * 3 + 2]));
  });
});

describe('smashing snowmen in drive mode', () => {
  const spots = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 0.5, z: 0.5 }];

  it('finds the snowmen a car touches', () => {
    expect(snowmenHit(spots, new Set(), 0, 1, 1)).toEqual([0, 2]);
    expect(snowmenHit(spots, new Set(), 10, 1 + SNOWMAN_RADIUS - 0.01, 1)).toEqual([1]);
    expect(snowmenHit(spots, new Set(), 5, 5, 1)).toEqual([]);
  });

  it('never hits one that is already knocked over', () => {
    expect(snowmenHit(spots, new Set([0, 2]), 0, 1, 1)).toEqual([]);
  });
});
