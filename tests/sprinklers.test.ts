import { describe, expect, it } from 'vitest';
import { lawnSprinklers, running, splashing, watering } from '../src/sprinklers';

const [SUN, MON, TUE, WED] = [0, 1, 2, 3];

describe('the lawn sprinklers', () => {
  it("keeps to the city's days: even numbers Tuesday, Thursday and Saturday, odd ones Wednesday, Friday and Sunday", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((day) => watering('summer', false, day, 8).side)).toEqual(['odd', null, 'even', 'odd', 'even', 'odd', 'even']);
  });

  it("keeps to the city's hours: before 10 am and after 6 pm", () => {
    for (const hour of [6, 9.9, 18, 20]) expect(watering('summer', false, TUE, hour).side).toBe('even');
    for (const hour of [2, 10, 13, 17.9, 23]) expect(watering('summer', false, TUE, hour).side).toBeNull();
  });

  it('is only on dry summer days', () => {
    for (const season of ['spring', 'fall', 'winter'] as const) expect(watering(season, false, WED, 8).side).toBeNull();
    expect(watering('summer', true, WED, 8)).toEqual({ side: null, play: false });
  });

  it('lets children play in it any afternoon, even on a Monday', () => {
    expect(watering('summer', false, MON, 14)).toEqual({ side: null, play: true });
    expect(watering('summer', false, SUN, 20).play).toBe(false);
    expect(running({ x: 0, z: 0, side: 'odd', play: true }, { side: null, play: true })).toBe(true);
    expect(running({ x: 0, z: 0, side: 'odd' }, { side: null, play: true })).toBe(false);
  });

  // A street of houses on both sides, running east.
  const doors = Array.from({ length: 200 }, (_, i) => ({ x: (i >> 1) * 20, z: i % 2 ? 24 : 0, nx: 0, nz: i % 2 ? -1 : 1 }));
  const all = lawnSprinklers(doors, (_, z) => z > 0.5 && z < 23.5 && Math.abs(z - 12) > 2);

  it('puts them on about a third of the lawns, off the street, in the same places every time', () => {
    expect(all.length).toBeGreaterThan(40);
    expect(all.length).toBeLessThan(90);
    for (const { z } of all) expect(Math.abs(z - 12)).toBeGreaterThan(2);
    expect(lawnSprinklers(doors, (_, z) => z > 0.5 && z < 23.5 && Math.abs(z - 12) > 2)).toEqual(all);
  });

  it('gives the two sides of a street different days', () => {
    for (const { z, side } of all) expect(side).toBe(z < 12 ? 'even' : 'odd');
  });

  it('has children at a few of them', () => {
    expect(all.filter((s) => s.play).length).toBe(18);
    expect(splashing(all).length).toBe(54);
    expect(splashing(all).every((v) => v.young)).toBe(true);
  });
});
